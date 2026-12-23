export type CategoryId = "food" | "drink" | "travel" | "stay" | "shop" | "fun" | "other";

export const FUND = "fund" as const;
export type PayerId = string | typeof FUND;

export interface Member {
  id: string;
  name: string;
  color: string;
  /** Digits only: a 10-digit mobile number, 13-digit national ID or 15-digit e-wallet ID. */
  promptPayId?: string;
  /** Include the PromptPay ID in the view-only copy, so friends can pay by QR. Stored only when true. */
  sharePromptPay?: true;
}

export interface FundEntry {
  id: string;
  memberId: string;
  amount: number;
  ts: number;
}

/** How an expense is shared. Equal is the default (no mode stored); otherwise `weights` hold each person's part. */
export type SplitMode = "shares" | "percent" | "amount";

export interface Expense {
  id: string;
  name: string;
  category: CategoryId;
  amount: number;
  currency: string;
  rate: number;
  thb: number;
  payer: PayerId;
  split: string[];
  ts: number;
  /** Unequal split: `weights[memberId]` is a number of parts, a percent, or an amount in the expense's currency. */
  splitMode?: SplitMode;
  weights?: Record<string, number>;
  /** @deprecated Prefer putting where/what in `name`. Kept for older trips. */
  place?: string;
  /** Already settled outside the trip. Counts in the total, not in who owes whom. Stored only when true. */
  paidBack?: true;
}

/** A transfer someone made to settle up: it counts toward both people's balance. */
export interface Payment {
  id: string;
  from: string;
  to: string;
  amount: number;
  ts: number;
}

type TripStatus = "active" | "closed";

/** What you can set about a trip when creating or editing it. */
export type TripDetails = Pick<Trip, "name" | "startDate" | "endDate" | "currency" | "rates" | "ratesFetchedAt">;

export interface Trip {
  id: string;
  name: string;
  status: TripStatus;
  members: Member[];
  fund: FundEntry[];
  expenses: Expense[];
  payments: Payment[];
  createdAt: number;
  /** yyyy-mm-dd */
  startDate?: string;
  endDate?: string;
  /** Default currency for new expenses when nothing was used yet. */
  currency?: string;
  /**
   * THB per 1 unit of each currency (THB is always 1). One rate per currency for the whole trip.
   * Changing a rate recalculates every expense in that currency.
   */
  rates?: Record<string, number>;
  /** When `rates` were last filled from the market API (ms). */
  ratesFetchedAt?: number;
  /** @deprecated Legacy single default rate; migrated into `rates`. */
  rate?: number;
  /**
   * Full-edit key for this trip. Present only on the owner device (and in an owner backup).
   * Never include this in a guest/share payload.
   */
  ownerSecret?: string;
  /** SHA-256 hex of `ownerSecret`. Safe to include in a guest payload so the owner can claim it. */
  ownerSecretHash?: string;
}
