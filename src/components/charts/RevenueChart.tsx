"use client";
import { useState } from "react";

type Point = { label: string; revenue: number; expense: number };

function fmt(v: number, currency: string, digits: number) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 1 }).format(v / 10 ** digits);
  } catch {
    return String(v);
  }
}

/** Grouped monthly bars: revenue (slot 1) vs expenses (slot 2), one y-axis, hover tooltip, table view. */
export function RevenueChart({ data, currency, digits, height = 220 }: { data: Point[]; currency: string; digits: number; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...data.flatMap((d) => [d.revenue, d.expense]));
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const W = 720, H = height, padL = 72, padB = 24, padT = 8;
  const innerW = W - padL, innerH = H - padB - padT;
  const slot = innerW / data.length;
  const barW = Math.min(14, (slot - 10) / 2);
  const y = (v: number) => padT + innerH - (v / max) * innerH;
  const empty = data.every((d) => !d.revenue && !d.expense);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs text-muted">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-sm bg-s1" />Revenue</span>
          <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-sm bg-s2" />Expenses</span>
        </div>
        <button onClick={() => setTable((t) => !t)} className="hover:text-foreground">{table ? "Chart" : "Table"}</button>
      </div>
      {table ? (
        <table className="w-full text-sm tabular">
          <thead className="text-xs text-muted"><tr><th className="py-1 text-left font-normal">Month</th><th className="text-right font-normal">Revenue</th><th className="text-right font-normal">Expenses</th><th className="text-right font-normal">Net</th></tr></thead>
          <tbody>{data.map((d) => (
            <tr key={d.label} className="border-t border-line"><td className="py-1.5">{d.label}</td><td className="text-right">{fmt(d.revenue, currency, digits)}</td><td className="text-right">{fmt(d.expense, currency, digits)}</td><td className="text-right">{fmt(d.revenue - d.expense, currency, digits)}</td></tr>
          ))}</tbody>
        </table>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Monthly revenue and expenses in ${currency}`} onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t ? "2 4" : undefined} />
                <text x={padL - 8} y={y(t)} textAnchor="end" dominantBaseline="central" fontSize={10} fill="var(--faint)">{empty ? "" : fmt(t, currency, digits)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = padL + slot * i + slot / 2;
              const bars = [
                { v: d.revenue, x: cx - barW - 1, c: "var(--series-1)" },
                { v: d.expense, x: cx + 1, c: "var(--series-2)" },
              ];
              return (
                <g key={d.label} onMouseEnter={() => setHover(i)}>
                  <rect x={padL + slot * i} y={padT} width={slot} height={innerH} fill={hover === i ? "rgba(255,255,255,0.03)" : "transparent"} />
                  {bars.map((b, j) => {
                    const h = Math.max(0, padT + innerH - y(b.v));
                    return h > 0 ? (
                      <path key={j} fill={b.c} opacity={hover === null || hover === i ? 1 : 0.45}
                        d={`M${b.x},${padT + innerH} v${-(h - Math.min(4, h))} q0,${-Math.min(4, h)} ${Math.min(4, barW / 2)},${-Math.min(4, h)} h${barW - 2 * Math.min(4, barW / 2)} q${Math.min(4, barW / 2)},0 ${Math.min(4, barW / 2)},${Math.min(4, h)} v${h - Math.min(4, h)} z`} />
                    ) : null;
                  })}
                  <text x={cx} y={H - 6} textAnchor="middle" fontSize={10} fill={hover === i ? "var(--foreground)" : "var(--faint)"}>{d.label}</text>
                </g>
              );
            })}
          </svg>
          {empty && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-muted">No revenue or expenses reported yet</p>}
          {hover !== null && !empty && (
            <div className="pointer-events-none absolute top-0 rounded-lg border border-line bg-panel-2 px-3 py-2 text-xs shadow-xl"
              style={{ left: `${Math.min(78, ((padL + slot * hover + slot) / W) * 100)}%` }}>
              <p className="mb-1 font-medium">{data[hover].label}</p>
              <p className="flex justify-between gap-6"><span className="flex items-center gap-1.5 text-muted"><i className="h-2 w-2 rounded-sm bg-s1" />Revenue</span><span className="tabular">{fmt(data[hover].revenue, currency, digits)}</span></p>
              <p className="flex justify-between gap-6"><span className="flex items-center gap-1.5 text-muted"><i className="h-2 w-2 rounded-sm bg-s2" />Expenses</span><span className="tabular">{fmt(data[hover].expense, currency, digits)}</span></p>
              <p className="mt-1 flex justify-between gap-6 border-t border-line pt-1"><span className="text-muted">Net</span><span className="tabular">{fmt(data[hover].revenue - data[hover].expense, currency, digits)}</span></p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
