import type { UsageNotificationData, WalletBalance } from "./types.ts";

export interface BalanceSummary {
  used: number;
  remaining: number;
  overage: number;
  /** Assumed to be `used + remaining`; revisit if the API exposes the period allowance directly. */
  allowance: number;
  usedPercent: number;
  unitName: string;
}

export const DEFAULT_NOTIFICATION_THRESHOLDS: readonly number[] = Object.freeze([80, 95, 100]);

export function summarizeBalance(b: WalletBalance): BalanceSummary {
  const used = toNumber(b.balance.used.total);
  const remaining = toNumber(b.balance.remaining.total);
  const overage = toNumber(b.balance.overage.total);
  const allowance = used + remaining;
  const usedPercent = allowance > 0 ? Math.min(100, (used / allowance) * 100) : overage > 0 ? 100 : 0;
  return { used, remaining, overage, allowance, usedPercent, unitName: b.unit?.unitName ?? "units" };
}

/** The most urgent threshold crossed across all balances, or `null`. */
export function getUsageNotification(
  balances: WalletBalance[],
  thresholds: readonly number[] = DEFAULT_NOTIFICATION_THRESHOLDS,
): UsageNotificationData | null {
  let worst: UsageNotificationData | null = null;
  for (const b of balances) {
    const s = summarizeBalance(b);
    const crossed = thresholds.filter((t) => s.usedPercent >= t);
    if (!crossed.length) continue;
    if (worst && worst.usedPercent >= s.usedPercent) continue;
    worst = {
      id: `${b.id}:${Math.max(...crossed)}`,
      level: s.usedPercent >= 100 || s.overage > 0 ? "critical" : "warning",
      usageBalanceId: b.id,
      usageBalanceUnitId: b.usageBalanceUnitId,
      usedPercent: s.usedPercent,
      used: s.used,
      remaining: s.remaining,
      allowance: s.allowance,
      unitName: s.unitName,
    };
  }
  return worst;
}

function toNumber(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
