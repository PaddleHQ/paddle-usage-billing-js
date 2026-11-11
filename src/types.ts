// Plain mirrors of the SDK entities: SDK class instances can't cross the
// server/client boundary, and the SDK must not reach the browser bundle.

export interface UsageBalanceAmount {
  total: string;
  subscription: string;
}

export interface UsageBalanceOverage {
  total: string;
  startedAt: string | null;
}

export interface UsageBalance {
  id: string;
  customerId: string;
  usageBalanceUnitId: string;
  balance: {
    used: UsageBalanceAmount;
    remaining: UsageBalanceAmount;
    overage: UsageBalanceOverage;
  };
  createdAt: string;
  updatedAt: string;
}

export interface UsageBalanceUnit {
  id: string;
  name: string;
  unitName: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface WalletBalance extends UsageBalance {
  /** `null` if the unit couldn't be loaded. */
  unit: UsageBalanceUnit | null;
}

export interface Wallet {
  customerId: string;
  balances: WalletBalance[];
  fetchedAt: string;
}

export type UsageNotificationLevel = "warning" | "critical";

export interface UsageNotificationData {
  /** Stable per balance and threshold, so a dismissal holds until the next threshold is crossed. */
  id: string;
  level: UsageNotificationLevel;
  usageBalanceId: string;
  usageBalanceUnitId: string;
  usedPercent: number;
  used: number;
  remaining: number;
  allowance: number;
  unitName: string;
  title?: string;
  message?: string;
}
