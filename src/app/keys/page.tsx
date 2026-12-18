import { Suspense } from "react";
import { headers } from "next/headers";
import { Header } from "@/components/Header";
import { supabaseServer } from "@/lib/supabase/server";
import { ago } from "@/lib/format";
import { KeyMaker } from "./KeyMaker";
import { revokeKey } from "./actions";

export default function KeysPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <Header active="keys" />
      <p className="mt-8 max-w-2xl text-sm text-muted">
        Each venture reports to Vantar HQ with its own signed key. Secrets live encrypted in Supabase Vault and are shown once.
        Revoke a key the moment you suspect it leaked, then make a new one.
      </p>
      <Suspense fallback={<p className="py-16 text-muted">Loading…</p>}>
        <Keys />
      </Suspense>
    </main>
  );
}

async function Keys() {
  const db = await supabaseServer();
  const h = await headers();
  const endpoint = `https://${h.get("host")}/api/v1/ingest`;
  const [{ data: ventures }, { data: keys }] = await Promise.all([
    db.from("ventures").select("id, slug, name, kind, last_seen_at").order("name"),
    db.from("api_keys").select("id, venture_id, created_at, last_used_at, revoked_at").order("created_at", { ascending: false }),
  ]);
  return (
    <ul className="mt-8 space-y-3">
      {(ventures ?? []).map((v) => {
        const vk = (keys ?? []).filter((k) => k.venture_id === v.id);
        return (
          <li key={v.id} className="rounded-xl border border-line bg-panel p-5">
            <div className="flex items-start justify-between gap-6">
              <div>
                <h3 className="font-medium">{v.name}</h3>
                <p className="mt-0.5 text-xs text-muted">{v.kind === "client" ? "Client" : "Own venture"} · last report {ago(v.last_seen_at)}</p>
              </div>
              <KeyMaker slug={v.slug} endpoint={endpoint} />
            </div>
            {vk.length > 0 && (
              <ul className="mt-4 divide-y divide-line border-t border-line text-xs">
                {vk.map((k) => (
                  <li key={k.id} className="flex items-center justify-between py-2">
                    <span className={`font-mono ${k.revoked_at ? "text-muted line-through" : ""}`}>{k.id}</span>
                    <span className="flex items-center gap-4 text-muted">
                      {k.revoked_at ? `revoked ${ago(k.revoked_at)}` : `used ${ago(k.last_used_at)}`}
                      {!k.revoked_at && (
                        <form action={revokeKey}>
                          <input type="hidden" name="id" value={k.id} />
                          <button className="hover:text-bad">Revoke</button>
                        </form>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
