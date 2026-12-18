import Link from "next/link";
import { Card, Delta, Empty, Pill, PageHeader } from "@/components/ui";
import { RevenueChart } from "@/components/charts/RevenueChart";
import { Sparkline } from "@/components/charts/Sparkline";
import { DAY, isLive, loadAll, metricsFor, monthly, openBlockers, primaryCurrency, sumBy, type Event, type Item, type Venture } from "@/lib/data";
import { BRANCH_COLOR, STATUS_LABEL, ago, minorDigits, money, num, pctChange } from "@/lib/format";
import { setItemStatus } from "@/app/actions";
import { describe } from "@/components/describe";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function Overview() {
  const { branches, ventures, events, items } = await loadAll();
  const now = Date.now();
  const cur = primaryCurrency(events, ventures);
  const r30 = sumBy(events, "revenue", now - 30 * DAY)[cur] ?? 0;
  const r60 = sumBy(events, "revenue", now - 60 * DAY, now - 30 * DAY)[cur] ?? 0;
  const e30 = sumBy(events, "expense", now - 30 * DAY)[cur] ?? 0;
  const e60 = sumBy(events, "expense", now - 60 * DAY, now - 30 * DAY)[cur] ?? 0;
  const months = monthly(events, cur, 12);
  const blockers = openBlockers(events);
  const manualBlockers = items.filter((i) => i.kind === "blocker");
  const live = ventures.filter(isLive).length;
  const vById = new Map(ventures.map((v) => [v.id, v]));
  const today = new Date().toISOString().slice(0, 10);
  const soon = new Date(now + 7 * DAY).toISOString().slice(0, 10);
  const dueSoon = items.filter((i) => i.kind !== "blocker" && i.due_on && i.due_on <= soon).sort((a, b) => a.due_on!.localeCompare(b.due_on!));
  const goals = items.filter((i) => i.kind === "goal");
  const noData = events.length === 0;
  const date = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" }).format(new Date());

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Vantar Holdings" title={`${greeting()}, Gideon`} sub={`${date} · ${ventures.length} ventures across ${branches.filter((b) => ventures.some((v) => v.branch_id === b.id)).length} of 4 branches`}
        actions={<><Link href="/analytics?log=1" className="btn">Log money</Link><Link href="/ventures?new=1" className="btn btn-primary">+ New venture</Link></>} />

      {noData && <GettingStarted />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Revenue · 30 days" value={money(r30, cur, true)} delta={<Delta value={pctChange(r30, r60)} />} spark={months.map((m) => m.revenue)} color="var(--series-1)" />
        <Kpi label="Expenses · 30 days" value={money(e30, cur, true)} delta={<Delta value={pctChange(e30, e60)} inverse />} spark={months.map((m) => m.expense)} color="var(--series-2)" />
        <Kpi label="Net cashflow · 30 days" value={money(r30 - e30, cur, true)} delta={<Delta value={pctChange(r30 - e30, r60 - e60)} />} spark={months.map((m) => m.revenue - m.expense)} color="var(--accent)" tone={r30 - e30 < 0 ? "bad" : undefined} />
        <section className="card p-5">
          <p className="text-xs text-muted">Portfolio pulse</p>
          <p className="mt-2 text-2xl font-semibold tabular">{live}<span className="text-base text-muted">/{ventures.length}</span></p>
          <p className="text-xs text-muted">ventures reported in the last 24h</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Pill tone={blockers.length + manualBlockers.length ? "bad" : "good"}>{blockers.length + manualBlockers.length} blockers</Pill>
            <Pill>{items.filter((i) => i.kind === "task").length} open tasks</Pill>
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={`Cashflow · last 12 months (${cur})`} action={<Link href="/analytics" className="text-xs text-muted hover:text-foreground">Analytics →</Link>} className="lg:col-span-2">
          <RevenueChart data={months} currency={cur} digits={minorDigits(cur)} />
        </Card>
        <Card title="Branches">
          <ul className="space-y-4">
            {branches.map((b) => {
              const vs = ventures.filter((v) => v.branch_id === b.id);
              const rev = sumBy(events.filter((e) => vs.some((v) => v.id === e.venture_id)), "revenue", now - 30 * DAY)[cur] ?? 0;
              const share = r30 ? Math.round((rev / r30) * 100) : 0;
              return (
                <li key={b.id}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ background: BRANCH_COLOR[b.id] }} />{b.name.replace("Vantar ", "")}</span>
                    <span className="text-xs text-muted">{vs.length ? `${vs.length} venture${vs.length > 1 ? "s" : ""}` : "Not started"}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full" style={{ width: `${share}%`, background: BRANCH_COLOR[b.id] }} /></div>
                    <span className="w-24 text-right text-xs tabular text-muted">{rev ? money(rev, cur, true) : "—"}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-[11px] text-faint">Revenue share, last 30 days</p>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium">Ventures</h2>
          <Link href="/ventures" className="text-xs text-muted hover:text-foreground">Manage →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ventures.map((v) => <VentureTile key={v.id} v={v} events={events} cur={cur} items={items} blockers={blockers.filter((b) => b.venture_id === v.id).length} />)}
          <Link href="/ventures?new=1" className="flex min-h-36 items-center justify-center rounded-2xl border border-dashed border-line text-sm text-muted hover:border-accent/50 hover:text-accent">+ Add a venture</Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Needs attention">
          {blockers.length + manualBlockers.length === 0 && dueSoon.filter((i) => i.due_on! < today).length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">All clear. No blockers or overdue work.</p>
          ) : (
            <ul className="space-y-3">
              {blockers.map((e) => <Row key={e.id} dot="var(--bad)" title={e.title ?? "Blocker"} meta={`${vById.get(e.venture_id)?.name} · reported ${ago(e.occurred_at)}`} />)}
              {manualBlockers.map((i) => <Row key={i.id} dot="var(--bad)" title={i.title} meta={`${i.venture_id ? vById.get(i.venture_id)?.name : "Holding"} · added ${ago(i.created_at)}`} />)}
              {dueSoon.filter((i) => i.due_on! < today).map((i) => <Row key={i.id} dot="var(--warn)" title={i.title} meta={`Overdue since ${i.due_on}`} />)}
            </ul>
          )}
        </Card>
        <Card title="Due this week" action={<Link href="/progress" className="text-xs text-muted hover:text-foreground">Board →</Link>}>
          {dueSoon.length === 0 ? <Empty title="Nothing due" body="Tasks with a due date in the next 7 days show up here." href="/progress?new=1" cta="Add a task" /> : (
            <ul className="space-y-2">
              {dueSoon.slice(0, 6).map((i) => <TaskRow key={i.id} i={i} venture={i.venture_id ? vById.get(i.venture_id) : undefined} />)}
            </ul>
          )}
        </Card>
        <Card title="Goals" action={<Link href="/progress" className="text-xs text-muted hover:text-foreground">All →</Link>}>
          {goals.length === 0 ? <Empty title="No goals yet" body="Set targets like “Konta: 1,000 paying sellers” and track them to 100%." href="/progress?new=1&kind=goal" cta="Set a goal" /> : (
            <ul className="space-y-4">
              {goals.slice(0, 5).map((g) => (
                <li key={g.id}>
                  <div className="flex justify-between text-sm"><span className="truncate">{g.title}</span><span className="tabular text-muted">{g.progress}%</span></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent" style={{ width: `${g.progress}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Recent activity">
        {events.length === 0 ? <p className="py-6 text-center text-xs text-muted">Reports from your ventures and anything you log by hand appear here.</p> : (
          <ul className="divide-y divide-line">
            {events.filter((e) => e.type !== "metric" && e.type !== "heartbeat").slice(0, 12).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-3">
                  <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: BRANCH_COLOR[vById.get(e.venture_id)?.branch_id ?? "studios"] }} />
                  <span className="w-28 shrink-0 truncate text-xs text-muted">{vById.get(e.venture_id)?.name}</span>
                  <span className="truncate">{describe(e)}</span>
                </span>
                <span className="shrink-0 text-xs text-faint">{ago(e.occurred_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function GettingStarted() {
  const steps = [
    { n: 1, t: "Connect a venture", b: "Create a key under Connections and drop the reporter into the app.", href: "/connections" },
    { n: 2, t: "Log what you already know", b: "Record this month's revenue and expenses by hand, e.g. Mabat Media invoices.", href: "/analytics?log=1" },
    { n: 3, t: "Set your goals", b: "Add targets and tasks per venture, plus personal ones.", href: "/progress?new=1&kind=goal" },
  ];
  return (
    <section className="card relative overflow-hidden p-6">
      <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl" aria-hidden />
      <p className="text-sm font-medium">Let&apos;s bring the holding to life</p>
      <p className="mt-1 text-xs text-muted">No numbers have come in yet. Three steps and this page fills itself.</p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {steps.map((s) => (
          <Link key={s.n} href={s.href} className="group rounded-xl border border-line bg-background/60 p-4 hover:border-accent/50">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-accent/40 text-xs text-accent">{s.n}</span>
            <p className="mt-3 text-sm font-medium group-hover:text-accent">{s.t}</p>
            <p className="mt-1 text-xs text-muted">{s.b}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Kpi({ label, value, delta, spark, color, tone }: { label: string; value: string; delta: React.ReactNode; spark: number[]; color: string; tone?: "bad" }) {
  return (
    <section className="card p-5">
      <p className="text-xs text-muted">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className={`text-2xl font-semibold tracking-tight tabular ${tone === "bad" ? "text-bad" : ""}`}>{value}</p>
        {spark.some((v) => v) && <Sparkline values={spark} color={color} />}
      </div>
      <div className="mt-2">{delta}</div>
    </section>
  );
}

function VentureTile({ v, events, cur, items, blockers }: { v: Venture; events: Event[]; cur: string; items: Item[]; blockers: number }) {
  const mine = events.filter((e) => e.venture_id === v.id);
  const rev = sumBy(mine, "revenue", Date.now() - 30 * DAY);
  const c = rev[v.default_currency] !== undefined ? v.default_currency : rev[cur] !== undefined ? cur : Object.keys(rev)[0];
  const metrics = metricsFor(events, v.id).slice(0, 2);
  const open = items.filter((i) => i.venture_id === v.id && i.kind !== "goal").length;
  const live = isLive(v);
  return (
    <Link href={`/ventures/${v.slug}`} className="card group relative overflow-hidden p-5 transition-colors hover:border-[#34343c]">
      <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: BRANCH_COLOR[v.branch_id] }} />
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-semibold" style={{ background: `color-mix(in srgb, ${BRANCH_COLOR[v.branch_id]} 18%, transparent)`, color: BRANCH_COLOR[v.branch_id] }}>{v.name[0]?.toUpperCase()}</span>
          <div>
            <h3 className="font-medium group-hover:text-accent">{v.name}</h3>
            <p className="text-xs text-muted">{v.kind === "client" ? "Client" : "Own venture"}</p>
          </div>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] text-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-good" : v.last_seen_at ? "bg-warn" : "bg-faint"}`} />
          {live ? "Live" : v.last_seen_at ? ago(v.last_seen_at) : "Not connected"}
        </span>
      </div>
      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-xl font-semibold tabular">{c ? money(rev[c], c, true) : "—"}</p>
          <p className="text-[11px] text-muted">revenue · 30d</p>
        </div>
        <Pill tone={v.status === "active" ? "good" : v.status === "paused" ? "warn" : "default"}>{STATUS_LABEL[v.status]}</Pill>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[11px] text-muted">
        {metrics.map((m) => <span key={m.name}>{m.name.replace(/_/g, " ")} <span className="text-foreground tabular">{num(m.latest)}</span></span>)}
        <span>{open} open item{open === 1 ? "" : "s"}</span>
        {blockers > 0 && <span className="text-bad">{blockers} blocked</span>}
      </div>
    </Link>
  );
}

function Row({ dot, title, meta }: { dot: string; title: string; meta: string }) {
  return (
    <li className="flex gap-3">
      <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />
      <div><p className="text-sm">{title}</p><p className="text-xs text-muted">{meta}</p></div>
    </li>
  );
}

function TaskRow({ i, venture }: { i: Item; venture?: Venture }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm">{i.title}</p>
        <p className="text-xs text-muted">{venture?.name ?? (i.scope === "personal" ? "Personal" : "Holding")} · due {i.due_on}</p>
      </div>
      <form action={setItemStatus}>
        <input type="hidden" name="id" value={i.id} /><input type="hidden" name="status" value="done" />
        <button className="rounded-md border border-line px-2 py-1 text-xs text-muted hover:border-good hover:text-good" aria-label="Mark done">✓</button>
      </form>
    </li>
  );
}
