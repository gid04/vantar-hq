import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, sub, actions }: { eyebrow?: string; title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-[11px] font-medium tracking-[0.28em] text-accent uppercase">{eyebrow}</p>}
        <h1 className="mt-1.5 text-[28px] font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between">
          {title && <h2 className="text-sm font-medium">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Delta({ value, inverse = false }: { value: number | null; inverse?: boolean }) {
  if (value === null || !isFinite(value)) return <span className="text-xs text-faint">no prior data</span>;
  const up = value >= 0;
  const good = inverse ? !up : up;
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${good ? "text-good" : "text-bad"}`}>
      <span aria-hidden>{up ? "↑" : "↓"}</span>
      {Math.abs(value).toFixed(0)}% <span className="text-faint">vs prior 30d</span>
    </span>
  );
}

export function Pill({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "accent" | "good" | "bad" | "warn" }) {
  const tones = {
    default: "border-line text-muted",
    accent: "border-accent/30 text-accent bg-accent/10",
    good: "border-good/30 text-good bg-good/10",
    bad: "border-bad/30 text-bad bg-bad/10",
    warn: "border-warn/30 text-warn bg-warn/10",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${tones[tone]}`}>{children}</span>;
}

export function Empty({ title, body, href, cta }: { title: string; body: string; href?: string; cta?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line px-6 py-10 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-muted">{body}</p>
      {href && cta && <Link href={href} className="btn mt-4 text-xs">{cta}</Link>}
    </div>
  );
}

export function Ring({ value, size = 44, color = "var(--accent)" }: { value: number; size?: number; color?: string }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${v}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={4} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round"
        strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size / 4} fill="var(--foreground)" className="tabular">{v}</text>
    </svg>
  );
}

export function Bar({ value, color = "var(--accent)" }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}
