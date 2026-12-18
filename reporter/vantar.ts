/**
 * Vantar HQ reporter. Copy this one file into any venture's server code.
 * Zero dependencies. Works in Node 18+, Next.js route handlers / server actions,
 * Supabase Edge Functions (Deno), Bun and Cloudflare Workers.
 *
 * NEVER import it in browser or mobile client code: the secret must stay server-side.
 *
 * Env: VANTAR_ENDPOINT, VANTAR_KEY_ID, VANTAR_KEY_SECRET
 *
 *   import { vantar } from "./vantar";
 *   await vantar.revenue(250000, "XOF", { title: "Pro plan · order 1042", id: "order_1042" });
 *   await vantar.metric("active_users", 1834);
 *   await vantar.blocker("Payment provider KYC pending");
 */

type EventType = "revenue" | "expense" | "metric" | "milestone" | "blocker" | "blocker_resolved" | "deploy" | "heartbeat" | "note";

export type VantarEvent = {
  type: EventType;
  /** Your own unique id (order id, invoice id…). Re-sending the same id is ignored, so retries are safe. */
  id?: string;
  occurred_at?: string;
  /** Money in minor units: cents, kobo… XOF and other zero-decimal currencies use whole units. */
  amount_minor?: number;
  currency?: string;
  metric?: { name: string; value: number };
  title?: string;
  detail?: string;
  meta?: Record<string, unknown>;
};

type Extra = Pick<VantarEvent, "id" | "occurred_at" | "title" | "detail" | "meta">;

const env = (k: string): string | undefined =>
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env?.[k] ??
  (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(k);

async function hmacHex(secret: string, msg: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Send 1-100 events. Never throws: reporting must not break your product. Returns false on failure. */
export async function report(events: VantarEvent | VantarEvent[], opts: { retries?: number } = {}): Promise<boolean> {
  const endpoint = env("VANTAR_ENDPOINT");
  const keyId = env("VANTAR_KEY_ID");
  const secret = env("VANTAR_KEY_SECRET");
  if (!endpoint || !keyId || !secret) return false;

  const list = (Array.isArray(events) ? events : [events]).map((e) => ({ id: crypto.randomUUID(), ...e }));
  const body = JSON.stringify(list.length === 1 ? list[0] : { events: list });

  for (let attempt = 0; attempt <= (opts.retries ?? 2); attempt++) {
    try {
      const ts = Math.floor(Date.now() / 1000).toString();
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vantar-key": keyId,
          "x-vantar-timestamp": ts,
          "x-vantar-signature": await hmacHex(secret, `${ts}.${body}`),
        },
        body,
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return true;
      if (res.status < 500) {
        console.warn("[vantar] rejected", res.status, await res.text().catch(() => ""));
        return false;
      }
    } catch {
      // network error: retry
    }
    await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
  }
  return false;
}

export const vantar = {
  report,
  revenue: (amount_minor: number, currency: string, x: Extra = {}) => report({ type: "revenue", amount_minor, currency, ...x }),
  expense: (amount_minor: number, currency: string, x: Extra = {}) => report({ type: "expense", amount_minor, currency, ...x }),
  metric: (name: string, value: number, x: Extra = {}) => report({ type: "metric", metric: { name, value }, ...x }),
  milestone: (title: string, x: Omit<Extra, "title"> = {}) => report({ type: "milestone", title, ...x }),
  blocker: (title: string, x: Omit<Extra, "title"> = {}) => report({ type: "blocker", title, ...x }),
  resolved: (title: string, x: Omit<Extra, "title"> = {}) => report({ type: "blocker_resolved", title, ...x }),
  deploy: (version: string, x: Omit<Extra, "title"> = {}) => report({ type: "deploy", title: version, ...x }),
  heartbeat: () => report({ type: "heartbeat" }),
};
