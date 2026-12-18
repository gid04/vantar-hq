export function minorDigits(currency: string) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

export function toMajor(amountMinor: number, currency: string) {
  return amountMinor / 10 ** minorDigits(currency);
}

export function money(amountMinor: number, currency: string, compact = false) {
  const value = toMajor(amountMinor, currency);
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 1 : minorDigits(currency),
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en")}`;
  }
}

export function moneyMap(m: Record<string, number>, compact = true) {
  const parts = Object.entries(m)
    .filter(([, v]) => v !== 0)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .map(([c, v]) => money(v, c, compact));
  return parts.length ? parts.join(" · ") : null;
}

export function num(v: number) {
  return new Intl.NumberFormat("en", { notation: Math.abs(v) >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(v);
}

export function ago(iso: string | null) {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short" });
}

export function pctChange(now: number, before: number) {
  if (!before) return null;
  return ((now - before) / Math.abs(before)) * 100;
}

export const BRANCH_COLOR: Record<string, string> = {
  studios: "var(--series-1)",
  construction: "var(--series-2)",
  sports: "var(--series-3)",
  funding: "var(--series-4)",
};

export const STATUS_LABEL: Record<string, string> = {
  idea: "Idea", building: "Building", active: "Active", paused: "Paused", archived: "Archived",
};
