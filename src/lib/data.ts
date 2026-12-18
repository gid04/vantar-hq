import { supabaseServer } from "@/lib/supabase/server";

export type Branch = { id: string; name: string; sort: number };
export type Venture = {
  id: string; slug: string; name: string; branch_id: string; kind: "own" | "client";
  status: string; default_currency: string; url: string | null; last_seen_at: string | null;
};
export type Event = {
  id: string; venture_id: string; type: string; occurred_at: string; amount_minor: number | null;
  currency: string | null; metric_name: string | null; metric_value: number | null;
  title: string | null; detail: string | null; meta: Record<string, unknown>;
};
export type Item = {
  id: string; venture_id: string | null; scope: "business" | "personal"; kind: string; title: string;
  status: string; priority: number; due_on: string | null; created_at: string;
};

export async function loadOverview() {
  const db = await supabaseServer();
  const since = new Date(Date.now() - 90 * 86400_000).toISOString();
  const [b, v, e, i] = await Promise.all([
    db.from("branches").select("*").order("sort"),
    db.from("ventures").select("*").neq("status", "archived").order("name"),
    db.from("events").select("*").gte("occurred_at", since).order("occurred_at", { ascending: false }).limit(5000),
    db.from("items").select("*").in("status", ["open", "doing"]).order("priority").order("created_at"),
  ]);
  return {
    branches: (b.data ?? []) as Branch[],
    ventures: (v.data ?? []) as Venture[],
    events: (e.data ?? []) as Event[],
    items: (i.data ?? []) as Item[],
  };
}

export function sumBy(events: Event[], type: "revenue" | "expense", sinceMs: number) {
  const out: Record<string, number> = {};
  for (const e of events) {
    if (e.type !== type || !e.currency || e.amount_minor == null) continue;
    if (new Date(e.occurred_at).getTime() < sinceMs) continue;
    out[e.currency] = (out[e.currency] ?? 0) + e.amount_minor;
  }
  return out;
}

export function net(rev: Record<string, number>, exp: Record<string, number>) {
  const out: Record<string, number> = { ...rev };
  for (const [c, v] of Object.entries(exp)) out[c] = (out[c] ?? 0) - v;
  return out;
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

/** Latest value per metric name for a venture. */
export function latestMetrics(events: Event[], ventureId: string, max = 3) {
  const out = new Map<string, number>();
  for (const e of events) {
    if (e.venture_id !== ventureId || e.type !== "metric" || !e.metric_name || e.metric_value == null) continue;
    if (!out.has(e.metric_name)) out.set(e.metric_name, e.metric_value);
    if (out.size >= max) break;
  }
  return [...out.entries()];
}
