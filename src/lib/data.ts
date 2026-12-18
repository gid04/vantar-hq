import "server-only";
import { supabaseServer } from "@/lib/supabase/server";

export type Branch = { id: string; name: string; sort: number };
export type Venture = {
  id: string; slug: string; name: string; branch_id: string; kind: "own" | "client";
  status: "idea" | "building" | "active" | "paused" | "archived"; default_currency: string;
  url: string | null; description: string | null; repos: string[]; last_seen_at: string | null; created_at: string;
};
export type Event = {
  id: string; venture_id: string; key_id: string | null; type: string; occurred_at: string;
  amount_minor: number | null; currency: string | null; metric_name: string | null; metric_value: number | null;
  title: string | null; detail: string | null; meta: Record<string, unknown>;
};
export type Item = {
  id: string; venture_id: string | null; scope: "business" | "personal"; kind: "task" | "blocker" | "goal" | "budget";
  title: string; notes: string | null; status: "open" | "doing" | "done" | "dropped"; priority: number;
  due_on: string | null; progress: number; amount_minor: number | null; currency: string | null;
  created_at: string; done_at: string | null;
};

export const DAY = 86400_000;

export async function loadAll(opts: { days?: number; includeArchived?: boolean; doneItems?: boolean } = {}) {
  const db = await supabaseServer();
  const since = new Date(Date.now() - (opts.days ?? 400) * DAY).toISOString();
  let vq = db.from("ventures").select("*").order("name");
  if (!opts.includeArchived) vq = vq.neq("status", "archived");
  let iq = db.from("items").select("*").order("priority").order("created_at", { ascending: false });
  if (!opts.doneItems) iq = iq.in("status", ["open", "doing"]);
  const [b, v, e, i] = await Promise.all([
    db.from("branches").select("*").order("sort"),
    vq,
    db.from("events").select("*").gte("occurred_at", since).order("occurred_at", { ascending: false }).limit(10000),
    iq,
  ]);
  return {
    branches: (b.data ?? []) as Branch[],
    ventures: (v.data ?? []) as Venture[],
    events: (e.data ?? []) as Event[],
    items: (i.data ?? []) as Item[],
  };
}

type Money = Record<string, number>;

export function sumBy(events: Event[], type: "revenue" | "expense", sinceMs = 0, untilMs = Infinity): Money {
  const out: Money = {};
  for (const e of events) {
    if (e.type !== type || !e.currency || e.amount_minor == null) continue;
    const t = +new Date(e.occurred_at);
    if (t < sinceMs || t >= untilMs) continue;
    out[e.currency] = (out[e.currency] ?? 0) + e.amount_minor;
  }
  return out;
}

export function net(rev: Money, exp: Money): Money {
  const out: Money = { ...rev };
  for (const [c, v] of Object.entries(exp)) out[c] = (out[c] ?? 0) - v;
  return out;
}

/** The currency with the most money moving through it; falls back to the most common venture currency. */
export function primaryCurrency(events: Event[], ventures: Venture[]) {
  const vol: Money = {};
  for (const e of events) if (e.currency && e.amount_minor) vol[e.currency] = (vol[e.currency] ?? 0) + e.amount_minor;
  const top = Object.entries(vol).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) return top;
  const count: Record<string, number> = {};
  for (const v of ventures) count[v.default_currency] = (count[v.default_currency] ?? 0) + 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "XOF";
}

export function currencies(events: Event[]) {
  return [...new Set(events.filter((e) => e.currency).map((e) => e.currency!))].sort();
}

export type MonthPoint = { key: string; label: string; revenue: number; expense: number };

/** Last `n` calendar months of revenue/expense in one currency. */
export function monthly(events: Event[], currency: string, n = 12, ventureIds?: Set<string>): MonthPoint[] {
  const now = new Date();
  const months: MonthPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push({
      key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleString("en", { month: "short", timeZone: "UTC" }),
      revenue: 0,
      expense: 0,
    });
  }
  const idx = new Map(months.map((m, i) => [m.key, i]));
  for (const e of events) {
    if (e.currency !== currency || e.amount_minor == null) continue;
    if (e.type !== "revenue" && e.type !== "expense") continue;
    if (ventureIds && !ventureIds.has(e.venture_id)) continue;
    const i = idx.get(e.occurred_at.slice(0, 7));
    if (i === undefined) continue;
    months[i][e.type] += e.amount_minor;
  }
  return months;
}

/** Blocker events with no later blocker_resolved of the same title (or meta.ref) for that venture. */
export function openBlockers(events: Event[]) {
  const ref = (e: Event) => `${e.venture_id}:${(e.meta?.ref as string) ?? e.title}`;
  const resolved = new Map<string, number>();
  for (const e of events)
    if (e.type === "blocker_resolved") resolved.set(ref(e), Math.max(resolved.get(ref(e)) ?? 0, +new Date(e.occurred_at)));
  const seen = new Set<string>();
  return events.filter((e) => {
    if (e.type !== "blocker") return false;
    const k = ref(e);
    if (seen.has(k) || (resolved.get(k) ?? 0) >= +new Date(e.occurred_at)) return false;
    seen.add(k);
    return true;
  });
}

/** Latest value per metric name for a venture, plus a short history for a sparkline. */
export function metricsFor(events: Event[], ventureId: string) {
  const out = new Map<string, number[]>();
  for (const e of events) {
    if (e.venture_id !== ventureId || e.type !== "metric" || !e.metric_name || e.metric_value == null) continue;
    const arr = out.get(e.metric_name) ?? [];
    if (arr.length < 30) arr.push(e.metric_value);
    out.set(e.metric_name, arr);
  }
  return [...out.entries()].map(([name, vals]) => ({ name, latest: vals[0], history: [...vals].reverse() }));
}

export function isLive(v: Venture) {
  return !!v.last_seen_at && Date.now() - +new Date(v.last_seen_at) < DAY;
}
