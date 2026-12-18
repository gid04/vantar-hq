export function minorDigits(currency: string) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

export function money(amountMinor: number, currency: string, compact = false) {
  const value = amountMinor / 10 ** minorDigits(currency);
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 1 : minorDigits(currency),
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en")}`;
  }
}

/** { XOF: 1200, USD: 30 } -> "XOF 1.2K · $30" */
export function moneyMap(m: Record<string, number>, compact = true) {
  const parts = Object.entries(m)
    .filter(([, v]) => v !== 0)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .map(([c, v]) => money(v, c, compact));
  return parts.length ? parts.join(" · ") : "—";
}

export function ago(iso: string | null) {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
