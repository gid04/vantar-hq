import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { payloadSchema } from "@/lib/events";


const MAX_BODY = 256 * 1024;

function deny(status: number, error: string, extra?: object) {
  return NextResponse.json({ ok: false, error, ...extra }, { status });
}

/**
 * POST /api/v1/ingest
 * Headers:
 *   x-vantar-key:       public key id (vk_...)
 *   x-vantar-timestamp: unix seconds (must be within 5 minutes)
 *   x-vantar-signature: hex HMAC-SHA256(secret, `${timestamp}.${rawBody}`)
 * Body: one event, or { "events": [...] } (1-100)
 *
 * The signature is verified inside Postgres against a secret held in Supabase
 * Vault, so this server never sees key secrets and needs no service-role key.
 */
export async function POST(req: NextRequest) {
  const keyId = req.headers.get("x-vantar-key");
  const ts = req.headers.get("x-vantar-timestamp");
  const sig = req.headers.get("x-vantar-signature");
  if (!keyId || !ts || !sig) return deny(401, "missing auth headers");
  if (!/^vk_[a-z0-9_]{4,40}$/.test(keyId) || !/^\d{9,11}$/.test(ts) || !/^[a-f0-9]{64}$/i.test(sig))
    return deny(401, "invalid credentials");

  const raw = await req.text();
  if (raw.length > MAX_BODY) return deny(413, "payload too large");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return deny(400, "invalid JSON");
  }
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) return deny(422, "invalid payload", { issues: parsed.error.issues });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await db.rpc("ingest", { p_key_id: keyId, p_ts: Number(ts), p_sig: sig, p_body: raw });
  if (error) {
    if (error.code === "VA401") return deny(401, error.message);
    if (error.code === "VA400") return deny(400, error.message);
    console.error("ingest failed", error.code);
    return deny(500, "store failed");
  }
  return NextResponse.json({ ok: true, ...(data as object) });
}
