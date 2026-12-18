import type { Event } from "@/lib/data";
import { money } from "@/lib/format";

export function describe(e: Event) {
  switch (e.type) {
    case "revenue": return <><span className="tabular">+{money(e.amount_minor ?? 0, e.currency ?? "XOF")}</span> <span className="text-muted">{e.title ?? "revenue"}</span></>;
    case "expense": return <><span className="tabular">−{money(e.amount_minor ?? 0, e.currency ?? "XOF")}</span> <span className="text-muted">{e.title ?? "expense"}</span></>;
    case "metric": return <>{e.metric_name?.replace(/_/g, " ")} <span className="tabular text-muted">→ {e.metric_value?.toLocaleString("en")}</span></>;
    case "blocker": return <><span className="text-bad">Blocked:</span> {e.title}</>;
    case "blocker_resolved": return <><span className="text-good">Unblocked:</span> {e.title}</>;
    case "milestone": return <><span className="text-accent">Milestone:</span> {e.title}</>;
    case "deploy": return <>Shipped {e.title ?? "a release"}</>;
    case "heartbeat": return <span className="text-muted">Checked in</span>;
    default: return <>{e.title ?? e.type}</>;
  }
}
