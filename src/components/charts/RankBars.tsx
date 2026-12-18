"use client";
import { useState } from "react";

export type RankRow = { label: string; value: number; display: string; color?: string; sub?: string };

/** Horizontal ranked bars, one measure, sorted. Hover highlights a row and shows its exact value. */
export function RankBars({ rows, empty = "Nothing to show yet" }: { rows: RankRow[]; empty?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.some((r) => r.value > 0)) return <p className="py-6 text-center text-xs text-muted">{empty}</p>;
  return (
    <ul className="space-y-3" onMouseLeave={() => setHover(null)}>
      {rows.map((r, i) => (
        <li key={r.label} onMouseEnter={() => setHover(i)} className={`transition-opacity ${hover !== null && hover !== i ? "opacity-50" : ""}`}>
          <div className="mb-1 flex items-baseline justify-between text-sm">
            <span>{r.label}{r.sub && <span className="ml-2 text-xs text-muted">{r.sub}</span>}</span>
            <span className="tabular text-muted">{r.display}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? "var(--series-1)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
