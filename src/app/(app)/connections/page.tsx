import { headers } from "next/headers";
import { Card, PageHeader, Pill } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";
import { BRANCH_COLOR, ago } from "@/lib/format";
import { KeyMaker } from "./KeyMaker";
import { revokeKey } from "./actions";

export default async function Connections() {
  const db = await supabaseServer();
  const h = await headers();
  const endpoint = `https://${h.get("host")}/api/v1/ingest`;
  const [{ data: ventures }, { data: keys }] = await Promise.all([
    db.from("ventures").select("id, slug, name, kind, branch_id, last_seen_at").neq("status", "archived").order("name"),
    db.from("api_keys").select("id, venture_id, created_at, last_used_at, revoked_at").order("created_at", { ascending: false }),
  ]);
  const connected = (ventures ?? []).filter((v) => (keys ?? []).some((k) => k.venture_id === v.id && !k.revoked_at)).length;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Reporting API" title="Connections" sub={`${connected} of ${ventures?.length ?? 0} ventures connected`} />

      <Card>
        <div className="grid gap-6 md:grid-cols-3">
          {[
            ["1 · Make a key", "Click New key on a venture. The secret is shown once and stored encrypted in Supabase Vault."],
            ["2 · Add it to the app", "Paste the three lines into the venture's server environment, then copy reporter/vantar.ts from the repo."],
            ["3 · Report", "Call vantar.revenue(), vantar.metric() or vantar.blocker() where things happen. They land here within seconds."],
          ].map(([t, b]) => <div key={t}><p className="text-sm font-medium">{t}</p><p className="mt-1 text-xs text-muted">{b}</p></div>)}
        </div>
        <p className="mt-5 rounded-lg border border-line bg-background px-3 py-2 font-mono text-xs text-muted">POST {endpoint}</p>
      </Card>

      <div className="space-y-3">
        {(ventures ?? []).map((v) => {
          const vk = (keys ?? []).filter((k) => k.venture_id === v.id);
          const active = vk.filter((k) => !k.revoked_at);
          return (
            <section key={v.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold" style={{ background: `color-mix(in srgb, ${BRANCH_COLOR[v.branch_id]} 18%, transparent)`, color: BRANCH_COLOR[v.branch_id] }}>{v.name[0]}</span>
                  <div>
                    <h3 className="font-medium">{v.name}</h3>
                    <p className="text-xs text-muted">Last report {ago(v.last_seen_at)}</p>
                  </div>
                  {active.length ? <Pill tone="good">Connected</Pill> : <Pill>Not connected</Pill>}
                </div>
                <KeyMaker slug={v.slug} endpoint={endpoint} />
              </div>
              {vk.length > 0 && (
                <ul className="mt-4 divide-y divide-line border-t border-line text-xs">
                  {vk.map((k) => (
                    <li key={k.id} className="flex items-center justify-between py-2">
                      <span className={`font-mono ${k.revoked_at ? "text-faint line-through" : ""}`}>{k.id}</span>
                      <span className="flex items-center gap-4 text-muted">
                        {k.revoked_at ? `revoked ${ago(k.revoked_at)}` : `used ${ago(k.last_used_at)}`}
                        {!k.revoked_at && (
                          <form action={revokeKey}><input type="hidden" name="id" value={k.id} /><button className="hover:text-bad">Revoke</button></form>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
