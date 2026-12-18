# Vantar HQ

Private command center for FTK · Vantar Holdings. Every venture reports revenue, expenses,
metrics, milestones and blockers to one signed API; the dashboard rolls it up by branch.

## Stack
- Next.js (App Router) on Vercel, team **Vantar**
- Supabase project **Vantar HQ** (`achlnuttkeetqyqfwygw`): Postgres, Auth (magic link), Vault
- Migrations in `supabase/migrations`

## Security model
- Each venture gets its own key pair: a public id (`vk_…`) and a secret (`vs_…`).
- Secrets are created inside Postgres and stored in **Supabase Vault**. They are shown once in
  the dashboard and never stored by the web app. The app only holds the publishable key.
- Requests are signed: `HMAC-SHA256(secret, "<unix_ts>.<raw body>")`, hex encoded.
  The signature is checked inside the database. Requests older than 5 minutes are rejected.
- Each event carries an id; a replayed or retried event is stored once.
- Keys are revoked one by one from **Connections**.
- The dashboard is protected by Supabase Auth plus row-level security: only the owner account
  (`app_config.owner_email`) can read anything. Sign-in links are only sent to `OWNER_EMAIL`.

## Reporting from a venture
Copy `reporter/vantar.ts` into the venture's **server** code and set:

```
VANTAR_ENDPOINT=https://<your-hq-domain>/api/v1/ingest
VANTAR_KEY_ID=vk_...
VANTAR_KEY_SECRET=vs_...
```

```ts
import { vantar } from "./vantar";

await vantar.revenue(250000, "XOF", { id: `order_${order.id}`, title: "Pro plan" });
await vantar.expense(1500, "USD", { title: "Vercel Pro", id: "vercel-2026-12" });
await vantar.metric("active_users", 1834);
await vantar.milestone("1,000 paying sellers");
await vantar.blocker("Payment provider KYC pending");
await vantar.resolved("Payment provider KYC pending");
```

Never ship the secret to a browser or mobile app. For mobile-only products, report from a
Supabase Edge Function or a database webhook.

### Raw HTTP
```bash
BODY='{"type":"metric","metric":{"name":"signups","value":12}}'
TS=$(date +%s)
SIG=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$VANTAR_KEY_SECRET" | awk '{print $2}')
curl -sS "$VANTAR_ENDPOINT" -H 'content-type: application/json' \
  -H "x-vantar-key: $VANTAR_KEY_ID" -H "x-vantar-timestamp: $TS" -H "x-vantar-signature: $SIG" \
  -d "$BODY"
```

### Event types
| type | required |
|---|---|
| `revenue`, `expense` | `amount_minor` (integer, minor units), `currency` (ISO, e.g. `XOF`, `NGN`, `USD`) |
| `metric` | `metric: { name, value }` |
| `milestone`, `blocker`, `blocker_resolved` | `title` |
| `deploy`, `heartbeat`, `note` | — |

All accept `id`, `occurred_at` (ISO 8601), `title`, `detail`, `meta`. Batch up to 100 with `{ "events": [...] }`.
