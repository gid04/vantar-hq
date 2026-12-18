import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { RankBars } from "@/components/charts/RankBars";
import { LogEntryForm } from "@/components/forms";
import { currencies, loadAll, monthly, primaryCurrency } from "@/lib/data";
import { BRANCH_COLOR, minorDigits, money } from "@/lib/format";

export default async function Analytics({ searchParams }: PageProps<"/analytics">) {
  const sp = await searchParams;
  const { branches, ventures, events } = await loadAll();
  const curs = currencies(events);
  const cur = typeof sp.cur === "string" && /^[A-Z]{3}$/.test(sp.cur) ? sp.cur : primaryCurrency(events, ventures);
  const range = sp.range === "6" ? 6 : 12;
  const months = monthly(events, cur, range);
  const fromKey = months[0].key;
  const inRange = events.filter((e) => e.currency === cur && e.occurred_at.slice(0, 7) >= fromKey);
  const total = (type: string, pred: (vId: string) => boolean = () => true) =>
    inRange.filter((e) => e.type === type && pred(e.venture_id)).reduce((s, e) => s + (e.amount_minor ?? 0), 0);
  const rev = total("revenue"), exp = total("expense");
  const margin = rev ? Math.round(((rev - exp) / rev) * 100) : null;
  const best = [...months].sort((a, b) => b.revenue - a.revenue)[0];
  const vBranch = new Map(ventures.map((v) => [v.id, v]));

  const byBranch = branches.map((b) => {
    const val = total("revenue", (id) => vBranch.get(id)?.branch_id === b.id);
    return { label: b.name.replace("Vantar ", ""), value: val, display: money(val, cur, true), color: BRANCH_COLOR[b.id] };
  }).sort((a, b) => b.value - a.value);
  const byVenture = ventures.map((v) => {
    const val = total("revenue", (id) => id === v.id);
    return { label: v.name, value: val, display: money(val, cur, true), color: BRANCH_COLOR[v.branch_id], sub: v.kind === "client" ? "client" : undefined };
  }).sort((a, b) => b.value - a.value);
  const expByVenture = ventures.map((v) => {
    const val = total("expense", (id) => id === v.id);
    return { label: v.name, value: val, display: money(val, cur, true), color: "var(--series-2)" };
  }).sort((a, b) => b.value - a.value);
  const own = total("revenue", (id) => vBranch.get(id)?.kind === "own");
  const client = total("revenue", (id) => vBranch.get(id)?.kind === "client");

  const q = (o: Record<string, string>) => `/analytics?${new URLSearchParams({ cur, range: String(range), ...o })}`;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Numbers" title="Analytics" sub="Revenue, spending and where the money comes from."
        actions={<>
          <div className="flex rounded-lg border border-line p-0.5 text-xs">
            {[6, 12].map((r) => <Link key={r} href={q({ range: String(r) })} className={`rounded-md px-2.5 py-1 ${range === r ? "bg-panel-2 text-foreground" : "text-muted"}`}>{r}M</Link>)}
          </div>
          {curs.length > 1 && (
            <div className="flex rounded-lg border border-line p-0.5 text-xs">
              {curs.map((c) => <Link key={c} href={q({ cur: c })} className={`rounded-md px-2.5 py-1 ${cur === c ? "bg-panel-2 text-foreground" : "text-muted"}`}>{c}</Link>)}
            </div>
          )}
        </>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={`Revenue · ${range} months`} value={money(rev, cur, true)} />
        <Stat label={`Expenses · ${range} months`} value={money(exp, cur, true)} />
        <Stat label="Net margin" value={margin === null ? "—" : `${margin}%`} sub={money(rev - exp, cur, true) + " net"} />
        <Stat label="Best month" value={best.revenue ? best.label : "—"} sub={best.revenue ? money(best.revenue, cur, true) : "No revenue yet"} />
      </div>

      <Card title={`Revenue vs expenses (${cur})`}>
        <RevenueChart data={months} currency={cur} digits={minorDigits(cur)} height={260} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Revenue by branch"><RankBars rows={byBranch} empty="No revenue in this period" /></Card>
        <Card title="Revenue by venture"><RankBars rows={byVenture} empty="No revenue in this period" /></Card>
        <Card title="Spending by venture"><RankBars rows={expByVenture} empty="No expenses in this period" /></Card>
        <Card title="Own ventures vs client work">
          {own + client === 0 ? <p className="py-6 text-center text-xs text-muted">No revenue in this period</p> : (
            <>
              <div className="flex h-3 overflow-hidden rounded-full">
                <div style={{ width: `${(own / (own + client)) * 100}%`, background: "var(--series-1)" }} />
                <div className="ml-0.5" style={{ width: `${(client / (own + client)) * 100}%`, background: "var(--series-3)" }} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div><p className="flex items-center gap-1.5 text-xs text-muted"><i className="h-2 w-2 rounded-sm bg-s1" />Own ventures</p><p className="mt-1 text-lg font-semibold tabular">{money(own, cur, true)}</p><p className="text-xs text-muted">{Math.round((own / (own + client)) * 100)}%</p></div>
                <div><p className="flex items-center gap-1.5 text-xs text-muted"><i className="h-2 w-2 rounded-sm bg-s3" />Client work</p><p className="mt-1 text-lg font-semibold tabular">{money(client, cur, true)}</p><p className="text-xs text-muted">{Math.round((client / (own + client)) * 100)}%</p></div>
              </div>
            </>
          )}
        </Card>
      </div>

      <details open={!!sp.log} id="log" className="card p-0">
        <summary className="px-5 py-4 text-sm font-medium">+ Log revenue, an expense or a milestone</summary>
        <div className="border-t border-line p-5"><LogEntryForm ventures={ventures} defaultCurrency={cur} /></div>
      </details>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <section className="card p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </section>
  );
}
