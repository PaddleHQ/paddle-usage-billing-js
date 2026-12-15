import { describe, expect, it } from "vitest";
import { formatUsageCount, formatUsageDate, usageTone } from "./format.ts";
import type { WalletBalance } from "./types.ts";
import { DEFAULT_NOTIFICATION_THRESHOLDS, getUsageNotification, summarizeBalance } from "./usage.ts";

function balance(id: string, used: number, remaining: number, overage = 0): WalletBalance {
  const amount = (n: number) => ({ total: String(n), subscription: String(n) });
  return {
    id,
    customerId: "ctm_1",
    usageBalanceUnitId: `ubu_${id}`,
    balance: { used: amount(used), remaining: amount(remaining), overage: { total: String(overage), startedAt: null } },
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    unit: { id: `ubu_${id}`, name: "Tokens", unitName: "tokens", status: "active", createdAt: "", updatedAt: "" },
  };
}

describe("summarizeBalance", () => {
  it("works out the allowance and percent used", () => {
    expect(summarizeBalance(balance("a", 25, 75))).toEqual({
      used: 25,
      remaining: 75,
      overage: 0,
      allowance: 100,
      usedPercent: 25,
      unitName: "tokens",
    });
  });

  it("counts an overage with no allowance as fully used", () => {
    expect(summarizeBalance(balance("a", 0, 0, 5)).usedPercent).toBe(100);
  });

  it("treats amounts that aren't numbers as zero", () => {
    const b = balance("a", 0, 0);
    b.balance.used.total = "lots";
    expect(summarizeBalance(b).used).toBe(0);
  });
});

describe("getUsageNotification", () => {
  it("is null below every threshold", () => {
    expect(getUsageNotification([balance("a", 50, 50)])).toBeNull();
  });

  it("warns at 80% and names the highest threshold crossed", () => {
    expect(getUsageNotification([balance("a", 96, 4)])).toMatchObject({ id: "a:95", level: "warning" });
  });

  it("is critical once the allowance is gone", () => {
    expect(getUsageNotification([balance("a", 100, 0)])).toMatchObject({ id: "a:100", level: "critical" });
  });

  it("picks the most used balance", () => {
    expect(getUsageNotification([balance("a", 85, 15), balance("b", 97, 3)])?.usageBalanceId).toBe("b");
  });

  it("takes custom thresholds", () => {
    expect(getUsageNotification([balance("a", 50, 50)], [50])).toMatchObject({ id: "a:50" });
  });

  it("can't have its default thresholds changed by a caller", () => {
    expect(Object.isFrozen(DEFAULT_NOTIFICATION_THRESHOLDS)).toBe(true);
  });
});

describe("formatting", () => {
  it("formats counts and dates in a fixed locale", () => {
    expect(formatUsageCount(12345.6)).toBe("12,346");
    expect(formatUsageDate("2026-11-03T12:00:00Z")).toBe("Nov 3, 2026");
    expect(formatUsageDate("soon")).toBe("soon");
  });

  it("picks a tone from how much is used", () => {
    expect(usageTone(10, 100)).toBe("default");
    expect(usageTone(80, 100)).toBe("warning");
    expect(usageTone(100, 100)).toBe("critical");
    expect(usageTone(5, 0)).toBe("default");
    expect(usageTone(10, 100, 1)).toBe("critical");
  });
});
