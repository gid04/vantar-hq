import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Delta, Empty, PageHeader, Pill, Ring } from "@/components/ui";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { Sparkline } from "@/components/charts/Sparkline";
import { ItemForm, LogEntryForm } from "@/components/forms";
import { describe } from "@/components/describe";
import { deleteEntry, deleteVenture, setItemProgress, setItemStatus, updateVenture } from "@/app/actions";
import { supabaseServer } from "@/lib/supabase/server";
import { DAY, isLive, loadAll, metricsFor, monthly, openBlockers, sumBy } from "@/lib/data";
import { BRANCH_COLOR, STATUS_LABEL, ago, minorDigits, money, num, pctChange } from "@/lib/format";

export default async function VenturePage({ params }: PageProps<"/ventures/[slug]">) {
  const { slug } = await params;
  const { branches, ventures, events: all, items: allItems } = await loadAll({ includeArchived: true, doneItems: true });
  const v = ventures.find((x) => x.slug === slug);
  if (!v) notFound();
  const db = await supabaseServer();
  const { data: keys } = await db.from("api_keys").select("id, last_used_at, revoked_at").eq("venture_id", v.id);

  const events = all.filter((e) => e.venture_id === v.id);
  const items = allItems.filter((i) => i.venture_id === v.id);
  const cur = v.default_currency;
  const now = Date.now();
  const r30 = sumBy(events, "revenue", now - 30 * DAY)[cur] ?? 0;
  const r60 = sumBy(events, "revenue", now - 60 * DAY, now - 30 * DAY)[cur] ?? 0;
  const e30 = sumBy(events, "expense", now - 30 * DAY)[cur] ?? 0;
  const lifetime = sumBy(events, "revenue")[cur] ?? 0;
  const metrics = metricsFor(all, v.id);
  const blockers = openBlockers(events);
  const open = items.filter((i) => i.status === "open" || i.status === "doing");
  const goals = open.filter((i) => i.kind === "goal");
  const tasks = open.filter((i) => i.kind !== "goal");
  const done = items.filter((i) => i.status === "done");
  const completion = items.length ? Math.round((done.length / items.filter((i) => i.status !== "dropped").length) * 100) : 0;
  const branch = branches.find((b) => b.id === v.branch_id);
  const activeKeys = (keys ?? []).filter((k) => !k.revoked_at);

  return (
    <div className="space-y-6">
      <Link href="/ventures" className="text-xs text-muted hover:text-foreground">← Ventures</Link>
      <PageHeader eyebrow={branch?.name} title={v.name}
        sub={<span className="inline-flex flex-wrap items-center gap-2">
          <Pill tone={v.status === "active" ? "good" : v.status === "paused" ? "warn" : "default"}>{STATUS_LABEL[v.status]}</Pill>
          <Pill>{v.kind === "client" ? "Client" : "Own venture"}</Pill>
          <span className="flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${isLive(v) ? "bg-good" : "bg-faint"}`} />{v.last_seen_at ? `Last report ${ago(v.last_seen_at)}` : "Not reporting yet"}</span>
          {v.url && <a href={v.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">{v.url.replace(/^https?:\/\//, "")}</a>}
        </span>}
        actions={<Link href="/connections" className="btn">{activeKeys.length ? `${activeKeys.length} active key${activeKeys.length > 1 ? "s" : ""}` : "Connect"}</Link>} />
      {v.description && <p className="max-w-2xl text-sm text-muted">{v.description}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <section className="card p-5"><p className="text-xs text-muted">Revenue · 30 days</p><p className="mt-2 text-2xl font-semibold tabular">{money(r30, cur, true)}</p><div className="mt-2"><Delta value={pctChange(r30, r60)} /></div></section>
        <section className="card p-5"><p className="text-xs text-muted">Expenses · 30 days</p><p className="mt-2 text-2xl font-semibold tabular">{money(e30, cur, true)}</p><p className="mt-2 text-xs text-muted">Net {money(r30 - e30, cur, true)}</p></section>
        <section className="card p-5"><p className="text-xs text-muted">Revenue · last 13 months</p><p className="mt-2 text-2xl font-semibold tabular">{money(lifetime, cur, true)}</p><p className="mt-2 text-xs text-muted">{events.filter((e) => e.type === "revenue").length} payments recorded</p></section>
        <section className="card flex items-center justify-between p-5">
          <div><p className="text-xs text-muted">Execution</p><p className="mt-2 text-sm">{done.length} done · {open.length} open</p><p className="mt-1 text-xs text-muted">{blockers.length + open.filter((i) => i.kind === "blocker").length} blockers</p></div>
          <Ring value={completion} size={56} color={BRANCH_COLOR[v.branch_id]} />
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={`Cashflow · 12 months (${cur})`} className="lg:col-span-2">
          <RevenueChart data={monthly(events, cur, 12)} currency={cur} digits={minorDigits(cur)} height={200} />
        </Card>
        <Card title="Key metrics">
          {metrics.length === 0 ? <Empty title="No metrics yet" body={`Report them from the app, e.g. vantar.metric("active_users", 1834).`} /> : (
            <ul className="space-y-4">
              {metrics.slice(0, 6).map((m, i) => (
                <li key={m.name} className="flex items-center justify-between gap-3">
                  <div><p className="text-xs text-muted">{m.name.replace(/_/g, " ")}</p><p className="text-lg font-semibold tabular">{num(m.latest)}</p></div>
                  <Sparkline values={m.history} color={`var(--series-${(i % 4) + 1})`} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Log money or a milestone">
        <LogEntryForm ventures={ventures} ventureId={v.id} defaultCurrency={cur} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Goals">
          {goals.length === 0 ? <p className="text-xs text-muted">No goals for {v.name} yet.</p> : (
            <ul className="space-y-4">
              {goals.map((g) => (
                <li key={g.id}>
                  <div className="flex items-center justify-between text-sm"><span>{g.title}</span><span className="tabular text-muted">{g.progress}%</span></div>
                  <form action={setItemProgress} className="mt-2 flex items-center gap-2">
                    <input type="hidden" name="id" value={g.id} />
                    <input type="range" name="progress" min={0} max={100} step={5} defaultValue={g.progress} className="flex-1 accent-[var(--accent)]" />
                    <button className="rounded-md border border-line px-2 py-0.5 text-xs text-muted hover:text-foreground">Update</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Tasks & blockers">
          {blockers.map((b) => <p key={b.id} className="mb-2 text-sm"><span className="text-bad">● Blocked:</span> {b.title} <span className="text-xs text-muted">· {ago(b.occurred_at)}</span></p>)}
          {tasks.length === 0 && blockers.length === 0 ? <p className="text-xs text-muted">Nothing open.</p> : (
            <ul className="divide-y divide-line">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-sm">{t.kind === "blocker" && <span className="text-bad">● </span>}{t.title}{t.due_on && <span className="ml-2 text-xs text-muted">due {t.due_on}</span>}</span>
                  <form action={setItemStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value="done" />
                    <button className="rounded-md border border-line px-2 py-0.5 text-xs text-muted hover:border-good hover:text-good">Done</button></form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Card title="Add a task, goal or blocker"><ItemForm ventures={ventures} ventureId={v.id} /></Card>

      <Card title="Activity">
        {events.length === 0 ? <p className="text-xs text-muted">Nothing yet.</p> : (
          <ul className="divide-y divide-line">
            {events.filter((e) => e.type !== "metric" && e.type !== "heartbeat").slice(0, 25).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="truncate">{describe(e)}{!e.key_id && <span className="ml-2 text-[10px] text-faint uppercase">manual</span>}</span>
                <span className="flex shrink-0 items-center gap-3 text-xs text-faint">{ago(e.occurred_at)}
                  {!e.key_id && <form action={deleteEntry}><input type="hidden" name="id" value={e.id} /><button className="hover:text-bad" aria-label="Delete entry">✕</button></form>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <details className="card p-0">
        <summary className="px-5 py-4 text-sm font-medium">Settings</summary>
        <form action={updateVenture} className="grid gap-3 border-t border-line p-5 sm:grid-cols-6">
          <input type="hidden" name="id" value={v.id} />
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">Name</span><input name="name" defaultValue={v.name} className="field w-full" /></label>
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">Branch</span>
            <select name="branch_id" defaultValue={v.branch_id} className="field w-full">{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label className="sm:col-span-2"><span className="mb-1 block text-xs text-muted">Type</span>
            <select name="kind" defaultValue={v.kind} className="field w-full"><option value="own">Own venture</option><option value="client">Client</option></select></label>
          <label className="sm:col-span-2"><span className="mb-1 block text-xs text-muted">Stage</span>
            <select name="status" defaultValue={v.status} className="field w-full">{Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="sm:col-span-2"><span className="mb-1 block text-xs text-muted">Main currency</span><input name="currency" defaultValue={v.default_currency} maxLength={3} className="field w-full uppercase" /></label>
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">Website</span><input name="url" defaultValue={v.url ?? ""} className="field w-full" /></label>
          <label className="sm:col-span-3"><span className="mb-1 block text-xs text-muted">Description</span><input name="description" defaultValue={v.description ?? ""} className="field w-full" /></label>
          <div className="flex justify-end sm:col-span-6"><button className="btn btn-primary">Save changes</button></div>
        </form>
        <div className="border-t border-line p-5">
          <p className="text-sm font-medium text-bad">Delete venture</p>
          <p className="mt-1 text-xs text-muted">This permanently removes {v.name}, its reports, logged money and keys. To keep the history, set the stage to Archived instead. Type the name to confirm.</p>
          <form action={deleteVenture} className="mt-3 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={v.id} />
            <input name="confirm" placeholder={v.name} className="field" autoComplete="off" />
            <button className="btn btn-danger">Delete permanently</button>
          </form>
        </div>
      </details>
    </div>
  );
}
