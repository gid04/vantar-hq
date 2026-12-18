import Link from "next/link";
import { Card, PageHeader, Pill } from "@/components/ui";
import { ItemForm } from "@/components/forms";
import { deleteItem, setItemProgress, setItemStatus } from "@/app/actions";
import { DAY, loadAll, openBlockers, type Item, type Venture } from "@/lib/data";
import { BRANCH_COLOR, ago } from "@/lib/format";

const PRIORITY = { 1: { l: "High", t: "bad" as const }, 2: { l: "Normal", t: "default" as const }, 3: { l: "Low", t: "default" as const } };

export default async function Progress({ searchParams }: PageProps<"/progress">) {
  const sp = await searchParams;
  const scope = sp.scope === "personal" ? "personal" : sp.scope === "business" ? "business" : "all";
  const { ventures, events, items: all } = await loadAll({ doneItems: true });
  const items = all.filter((i) => scope === "all" || i.scope === scope);
  const vById = new Map(ventures.map((v) => [v.id, v]));
  const work = items.filter((i) => i.kind !== "goal");
  const cols = [
    { key: "open", title: "To do", list: work.filter((i) => i.status === "open") },
    { key: "doing", title: "In progress", list: work.filter((i) => i.status === "doing") },
    { key: "done", title: "Done", list: work.filter((i) => i.status === "done" && i.done_at && Date.now() - +new Date(i.done_at) < 14 * DAY) },
  ];
  const goals = items.filter((i) => i.kind === "goal" && i.status !== "dropped");
  const milestones = events.filter((e) => e.type === "milestone").slice(0, 12);
  const blockers = openBlockers(events);
  const doneWeek = all.filter((i) => i.status === "done" && i.done_at && Date.now() - +new Date(i.done_at) < 7 * DAY).length;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Execution" title="Progress" sub={`${doneWeek} finished this week · ${work.filter((i) => i.status !== "done" && i.status !== "dropped").length} open · ${blockers.length + work.filter((i) => i.kind === "blocker" && i.status !== "done").length} blockers`}
        actions={<div className="flex rounded-lg border border-line p-0.5 text-xs">
          {(["all", "business", "personal"] as const).map((s) => <Link key={s} href={`/progress?scope=${s}`} className={`rounded-md px-2.5 py-1 capitalize ${scope === s ? "bg-panel-2 text-foreground" : "text-muted"}`}>{s}</Link>)}
        </div>} />

      <details open={!!sp.new} className="card p-0">
        <summary className="px-5 py-4 text-sm font-medium">+ Add a task, goal or blocker</summary>
        <div className="border-t border-line p-5"><ItemForm ventures={ventures} defaultKind={typeof sp.kind === "string" ? sp.kind : "task"} /></div>
      </details>

      <div className="grid gap-4 lg:grid-cols-3">
        {cols.map((c) => (
          <section key={c.key} className="rounded-2xl border border-line bg-panel/60 p-3">
            <div className="mb-3 flex items-center justify-between px-2 pt-1">
              <h2 className="text-sm font-medium">{c.title}</h2>
              <span className="rounded-full bg-panel-2 px-2 py-0.5 text-xs text-muted tabular">{c.list.length}</span>
            </div>
            <div className="space-y-2">
              {c.list.length === 0 && <p className="px-2 py-6 text-center text-xs text-faint">Empty</p>}
              {c.list.map((i) => <TaskCard key={i.id} i={i} v={i.venture_id ? vById.get(i.venture_id) : undefined} />)}
            </div>
          </section>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Goals">
          {goals.length === 0 ? <p className="py-6 text-center text-xs text-muted">No goals yet. Add one above and choose “Goal”.</p> : (
            <ul className="space-y-5">
              {goals.map((g) => {
                const v = g.venture_id ? vById.get(g.venture_id) : undefined;
                const color = v ? BRANCH_COLOR[v.branch_id] : "var(--accent)";
                return (
                  <li key={g.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm">{g.title}</p>
                      <span className="text-sm font-semibold tabular">{g.progress}%</span>
                    </div>
                    <p className="text-xs text-muted">{v?.name ?? (g.scope === "personal" ? "Personal" : "Holding")}{g.due_on && ` · by ${g.due_on}`}</p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full" style={{ width: `${g.progress}%`, background: color }} /></div>
                    <form action={setItemProgress} className="mt-2 flex items-center gap-2">
                      <input type="hidden" name="id" value={g.id} />
                      <input type="range" name="progress" min={0} max={100} step={5} defaultValue={g.progress} className="flex-1 accent-[var(--accent)]" aria-label="Progress" />
                      <button className="rounded-md border border-line px-2 py-0.5 text-xs text-muted hover:text-foreground">Update</button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title="Milestones">
          {milestones.length === 0 ? <p className="py-6 text-center text-xs text-muted">Milestones your ventures report, or that you log, build a timeline here.</p> : (
            <ol className="relative ml-2 border-l border-line">
              {milestones.map((m) => {
                const v = vById.get(m.venture_id);
                return (
                  <li key={m.id} className="mb-5 ml-5 last:mb-0">
                    <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-background" style={{ background: v ? BRANCH_COLOR[v.branch_id] : "var(--accent)" }} />
                    <p className="text-sm">{m.title}</p>
                    <p className="text-xs text-muted">{v?.name} · {ago(m.occurred_at)}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}

function TaskCard({ i, v }: { i: Item; v?: Venture }) {
  const overdue = i.due_on && i.status !== "done" && i.due_on < new Date().toISOString().slice(0, 10);
  const next = i.status === "open" ? "doing" : i.status === "doing" ? "done" : null;
  return (
    <article className="group rounded-xl border border-line bg-background p-3">
      <div className="flex items-start justify-between gap-2">
        <p className={`text-sm ${i.status === "done" ? "text-muted line-through" : ""}`}>{i.kind === "blocker" && <span className="text-bad">● </span>}{i.title}</p>
        <form action={deleteItem} className="opacity-0 transition-opacity group-hover:opacity-100"><input type="hidden" name="id" value={i.id} /><button className="text-xs text-faint hover:text-bad" aria-label="Delete">✕</button></form>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {v && <span className="inline-flex items-center gap-1 text-[11px] text-muted"><i className="h-1.5 w-1.5 rounded-full" style={{ background: BRANCH_COLOR[v.branch_id] }} />{v.name}</span>}
        {i.scope === "personal" && <Pill tone="accent">Personal</Pill>}
        {i.priority === 1 && <Pill tone={PRIORITY[1].t}>{PRIORITY[1].l}</Pill>}
        {i.due_on && <span className={`text-[11px] ${overdue ? "text-bad" : "text-muted"}`}>{overdue ? "Overdue · " : "Due "}{i.due_on}</span>}
      </div>
      {next && (
        <form action={setItemStatus} className="mt-2.5">
          <input type="hidden" name="id" value={i.id} /><input type="hidden" name="status" value={next} />
          <button className="w-full rounded-lg border border-line py-1 text-xs text-muted hover:border-accent/50 hover:text-accent">{next === "doing" ? "Start →" : "Mark done ✓"}</button>
        </form>
      )}
    </article>
  );
}
