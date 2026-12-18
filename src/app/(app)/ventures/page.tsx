import Link from "next/link";
import { Card, PageHeader, Pill } from "@/components/ui";
import { createVenture, updateVenture } from "@/app/actions";
import { DAY, isLive, loadAll, sumBy } from "@/lib/data";
import { BRANCH_COLOR, STATUS_LABEL, ago, money } from "@/lib/format";

export default async function Ventures({ searchParams }: PageProps<"/ventures">) {
  const sp = await searchParams;
  const { branches, ventures, events, items } = await loadAll({ includeArchived: true });
  const now = Date.now();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Portfolio" title="Ventures" sub="Every business, product and client under Vantar Holdings." />

      {sp.deleted && <p className="rounded-lg border border-line bg-panel px-4 py-3 text-sm text-muted">Venture deleted.</p>}
      {sp.error === "confirm" && <p className="rounded-lg border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">Nothing was deleted: the name you typed didn&apos;t match.</p>}

      <details open={!!sp.new} className="card group p-0">
        <summary className="flex items-center justify-between px-5 py-4">
          <span className="text-sm font-medium">+ New venture</span>
          <span className="text-xs text-muted group-open:hidden">Open</span>
        </summary>
        <form action={createVenture} className="grid gap-3 border-t border-line p-5 sm:grid-cols-6">
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">Name</span><input name="name" required autoFocus={!!sp.new} placeholder="e.g. Vantar Arena" className="field w-full" /></label>
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">Branch</span>
            <select name="branch_id" className="field w-full" defaultValue="studios">{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </label>
          <label className="sm:col-span-2"><span className="mb-1 block text-xs text-muted">Type</span>
            <select name="kind" className="field w-full"><option value="own">Own venture</option><option value="client">Client</option></select>
          </label>
          <label className="sm:col-span-2"><span className="mb-1 block text-xs text-muted">Stage</span>
            <select name="status" className="field w-full" defaultValue="building">{["idea", "building", "active", "paused"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
          </label>
          <label className="sm:col-span-2"><span className="mb-1 block text-xs text-muted">Main currency</span><input name="currency" defaultValue="XOF" maxLength={3} className="field w-full uppercase" /></label>
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">Website (optional)</span><input name="url" type="url" placeholder="https://" className="field w-full" /></label>
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">One-line description (optional)</span><input name="description" className="field w-full" /></label>
          <div className="sm:col-span-6 flex justify-end"><button className="btn btn-primary">Create venture</button></div>
        </form>
      </details>

      {branches.map((b) => {
        const vs = ventures.filter((v) => v.branch_id === b.id);
        return (
          <Card key={b.id} title={b.name} action={<span className="flex items-center gap-2 text-xs text-muted"><i className="h-2 w-2 rounded-full" style={{ background: BRANCH_COLOR[b.id] }} />{vs.length} venture{vs.length === 1 ? "" : "s"}</span>}>
            {vs.length === 0 ? <p className="text-xs text-muted">No ventures in this branch yet.</p> : (
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-xs text-muted">
                    <tr className="border-b border-line"><th className="px-5 py-2 font-normal">Venture</th><th className="font-normal">Revenue · 30d</th><th className="font-normal">Open items</th><th className="font-normal">Last report</th><th className="px-5 font-normal text-right">Stage</th></tr>
                  </thead>
                  <tbody>
                    {vs.map((v) => {
                      const rev = sumBy(events.filter((e) => e.venture_id === v.id), "revenue", now - 30 * DAY);
                      const c = Object.keys(rev)[0];
                      return (
                        <tr key={v.id} className={`border-b border-line last:border-0 ${v.status === "archived" ? "opacity-50" : ""}`}>
                          <td className="px-5 py-3">
                            <Link href={`/ventures/${v.slug}`} className="font-medium hover:text-accent">{v.name}</Link>
                            <span className="ml-2"><Pill>{v.kind === "client" ? "Client" : "Own"}</Pill></span>
                          </td>
                          <td className="tabular">{c ? money(rev[c], c, true) : "—"}</td>
                          <td className="tabular">{items.filter((i) => i.venture_id === v.id).length}</td>
                          <td className="text-muted"><span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${isLive(v) ? "bg-good" : "bg-faint"}`} />{ago(v.last_seen_at)}</td>
                          <td className="px-5 text-right">
                            <form action={updateVenture} className="inline-flex">
                              <input type="hidden" name="id" value={v.id} />
                              <select name="status" defaultValue={v.status} className="field py-1 text-xs">
                                {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                              </select>
                              <button className="ml-1.5 rounded-md border border-line px-2 text-xs text-muted hover:text-foreground">Save</button>
                            </form>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
