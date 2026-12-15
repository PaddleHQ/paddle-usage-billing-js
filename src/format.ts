// Fixed locale so server-rendered and hydrated markup always match.
const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export const formatUsageCount = (n: number) => integer.format(n);

export function formatUsageDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : date.format(d);
}

export type UsageTone = "default" | "warning" | "critical";

/** Warning from 80% used, critical once the allowance is gone or any overage is billed. */
export function usageTone(used: number, allowance: number, overage = 0): UsageTone {
  if (overage > 0) return "critical";
  if (allowance <= 0) return "default";
  const pct = (used / allowance) * 100;
  return pct >= 100 ? "critical" : pct >= 80 ? "warning" : "default";
}
