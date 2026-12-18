import { Suspense } from "react";
import { Header } from "@/components/Header";
import { addItem, completeItem } from "./actions";
import { latestMetrics, loadOverview, net, openBlockers, sumBy, type Event, type Venture } from "@/lib/data";
import { ago, money, moneyMap } from "@/lib/format";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
      <Header active="overview" />
      <Suspense fallback={<p className="py-16 text-muted">Loading…</p>}>
        <Overview />
      </Suspense>
    </main>
  );
}

const DAY = 86400_000;

async function Overview() {
  const { branches, ventures, events, items } = await loadOverview();
  const now = Date.now();
  const rev30 = sumBy(events, "revenue", now - 30 * DAY);
  const exp30 = sumBy(events, "expense", now - 30 * DAY);
  const blockers = openBlockers(events);
  const manualBlockers = items.filter((i) => i.kind === "blocker");
  const live = ventures.filter((v) => v.last_seen_at && now - +new Date(v.last_seen_at) < DAY).length;
  const vName = new Map(ventures.map((v) => [v.id, v.name]));

  return (
    <>
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-4 mt-8">
        <Kpi label="Revenue · 30d" value={moneyMap(rev30)} />
        <Kpi label="Expenses · 30d" value={moneyMap(exp30)} />
        <Kpi label="Net cashflow · 30d" value={moneyMap(net(rev30, exp30))} />
        <Kpi
          label="Attention"
          value={`${blockers.length + manualBlockers.length} blockers`}
          sub={`${live}/${ventures.length} ventures reporting today`}
          tone={blockers.length + manualBlockers.length ? "bad" : undefined}
        />
      </section>

      <section className="mt-12 space-y-10">
        {branches.map((b) => {
          const vs = ventures.filter((v) => v.branch_id === b.id);
          return (
            <div key={b.id}>
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="text-sm font-medium tracking-wide">{b.name}</h2>
                <span className="text-xs text-muted">{vs.length ? `${vs.length} ventures` : "Nothing here yet"}</span>
              </div>
              {vs.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {vs.map((v) => <VentureCard key={v.id} v={v} events={events} blockers={blockers.filter((x) => x.venture_id === v.id).length} />)}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section className="mt-14 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="mb-4 text-sm font-medium">Needs attention</h2>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {blockers.length + manualBlockers.length === 0 && <li className="p-4 text-sm text-muted">No open blockers.</li>}
            {blockers.map((e) => (
              <li key={e.id} className="p-4">
                <p className="text-sm"><span className="text-bad">●</span> {e.title}</p>
                <p className="mt-1 text-xs text-muted">{vName.get(e.venture_id)} · reported {ago(e.occurred_at)}</p>
              </li>
            ))}
            {manualBlockers.map((i) => <ItemRow key={i.id} id={i.id} title={i.title} meta={`${i.venture_id ? vName.get(i.venture_id) : "General"} · added ${ago(i.created_at)}`} dot="bad" />)}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-medium">Tasks</h2>
          <form action={addItem} className="mb-3 flex gap-2">
            <input name="title" required placeholder="Add a task or blocker…" className="flex-1 rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent" />
            <select name="venture_id" className="rounded-lg border border-line bg-panel px-2 text-sm text-muted">
              <option value="">General</option>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <select name="scope" className="rounded-lg border border-line bg-panel px-2 text-sm text-muted">
              <option value="business">Business</option>
              <option value="personal">Personal</option>
            </select>
            <select name="kind" className="rounded-lg border border-line bg-panel px-2 text-sm text-muted">
              <option value="task">Task</option>
              <option value="blocker">Blocker</option>
            </select>
            <button className="rounded-lg bg-foreground px-3 text-sm font-medium text-background">Add</button>
          </form>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {items.filter((i) => i.kind !== "blocker").length === 0 && <li className="p-4 text-sm text-muted">Nothing open.</li>}
            {items.filter((i) => i.kind !== "blocker").map((i) => (
              <ItemRow key={i.id} id={i.id} title={i.title} meta={`${i.scope === "personal" ? "Personal" : i.venture_id ? vName.get(i.venture_id) : "General"} · ${ago(i.created_at)}`} />
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="mb-4 text-sm font-medium">Activity</h2>
        <ul className="divide-y divide-line rounded-xl border border-line">
          {events.length === 0 && <li className="p-4 text-sm text-muted">No reports yet. Connect a venture under Connections.</li>}
          {events.slice(0, 25).map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <span className="truncate"><span className="mr-3 inline-block w-28 text-xs text-muted">{vName.get(e.venture_id)}</span>{describe(e)}</span>
              <span className="shrink-0 text-xs text-muted">{ago(e.occurred_at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function describe(e: Event) {
  switch (e.type) {
    case "revenue": return <><span className="text-good">+{money(e.amount_minor ?? 0, e.currency ?? "XOF")}</span> {e.title ?? "revenue"}</>;
    case "expense": return <><span className="text-bad">−{money(e.amount_minor ?? 0, e.currency ?? "XOF")}</span> {e.title ?? "expense"}</>;
    case "metric": return <>{e.metric_name}: <span className="tabular">{e.metric_value?.toLocaleString("en")}</span></>;
    case "blocker": return <><span className="text-bad">Blocked:</span> {e.title}</>;
    case "blocker_resolved": return <><span className="text-good">Unblocked:</span> {e.title}</>;
    case "milestone": return <><span className="text-accent">Milestone:</span> {e.title}</>;
    case "deploy": return <>Deployed {e.title ?? ""}</>;
    case "heartbeat": return <span className="text-muted">Heartbeat</span>;
    default: return <>{e.title ?? e.type}</>;
  }
}

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "bad" }) {
  return (
    <div className="bg-background p-5">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-2 truncate text-xl tabular ${tone === "bad" ? "text-bad" : ""}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function VentureCard({ v, events, blockers }: { v: Venture; events: Event[]; blockers: number }) {
  const mine = events.filter((e) => e.venture_id === v.id);
  const rev = sumBy(mine, "revenue", Date.now() - 30 * DAY);
  const metrics = latestMetrics(events, v.id);
  const fresh = v.last_seen_at && Date.now() - +new Date(v.last_seen_at) < DAY;
  return (
    <article className="rounded-xl border border-line bg-panel p-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-medium">{v.name}</h3>
          <p className="mt-0.5 text-xs text-muted">{v.kind === "client" ? "Client" : "Own venture"} · {v.status}</p>
        </div>
        <span title={`Last report ${ago(v.last_seen_at)}`} className={`mt-1.5 h-2 w-2 rounded-full ${fresh ? "bg-good" : v.last_seen_at ? "bg-accent" : "bg-line"}`} />
      </div>
      <p className="mt-5 text-lg tabular">{moneyMap(rev)}</p>
      <p className="text-xs text-muted">revenue · 30d</p>
      {(metrics.length > 0 || blockers > 0) && (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs">
          {metrics.map(([k, val]) => <span key={k} className="text-muted">{k} <span className="text-foreground tabular">{val.toLocaleString("en")}</span></span>)}
          {blockers > 0 && <span className="text-bad">{blockers} blocked</span>}
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted">Last report {ago(v.last_seen_at)}</p>
    </article>
  );
}

function ItemRow({ id, title, meta, dot }: { id: string; title: string; meta: string; dot?: "bad" }) {
  return (
    <li className="flex items-center justify-between gap-4 p-4">
      <div>
        <p className="text-sm">{dot && <span className="text-bad">● </span>}{title}</p>
        <p className="mt-1 text-xs text-muted">{meta}</p>
      </div>
      <form action={completeItem}>
        <input type="hidden" name="id" value={id} />
        <button className="rounded-md border border-line px-2 py-1 text-xs text-muted hover:border-good hover:text-good">Done</button>
      </form>
    </li>
  );
}
