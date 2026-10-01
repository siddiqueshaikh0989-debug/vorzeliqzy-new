/**
 * Vorzeliqzy — Payments & Payouts Foundation: data models
 * ────────────────────────────────────────────────────────
 * ONE shared, provider-neutral payment foundation for every future money
 * flow (marketplace purchases, job payments, creator earnings, payouts).
 * There are NO source-specific payment systems — adapters live ON TOP of
 * this single layer.
 *
 * ARCHITECTURE-FIRST HONESTY (brief §1, §26):
 *  - No real payment provider is configured. Creating a PaymentIntent is
 *    NOT a charge. Nothing here fabricates a transaction, balance, earning,
 *    refund or payout.
 *  - Only a REAL provider confirmation (a trusted-backend webhook/provider
 *    event) may move a record into "succeeded". The client can never
 *    self-declare success (brief §15, §17).
 *
 * MONEY MODEL (brief §6): integer PAISE only, INR only. Never floating-
 * point arithmetic on persisted amounts, never formatted strings as the
 * source of truth. Safe-integer range enforced (no NaN/Infinity possible
 * through zod).
 *
 * LOCAL-FIRST HONESTY (brief §18): localStorage under `vz_payments.*` holds
 * local intent/status metadata only. It is NOT a ledger of record. A real
 * financial ledger of record requires the trusted provider/backend seam.
 */

import { z } from "zod";

/* ─── Money: integer paise, INR (extensible, but only INR supported) ─────── */

export const SUPPORTED_CURRENCIES = ["INR"] as const;
export type Currency = (typeof SUPPORTED_CURRENCIES)[number];

/** Inclusive paise bounds: ₹0 → ₹10,00,000 (mirrors jobs budget ceiling). */
export const MIN_AMOUNT_PAISE = 0;
export const MAX_AMOUNT_PAISE = 1_000_000_00;

/**
 * zod money schema: integer, non-negative, safe range. NaN fails `.int()`,
 * Infinity fails `.int()`, and the int() guard keeps all values within
 * Number.MAX_SAFE_INTEGER by construction.
 */
export const amountPaiseSchema = z
  .number()
  .int("Amount must be whole paise")
  .min(MIN_AMOUNT_PAISE, "Amount cannot be negative")
  .max(MAX_AMOUNT_PAISE, "Amount exceeds the maximum");

export const currencySchema = z.enum(SUPPORTED_CURRENCIES);

/** A validated monetary amount with its currency (amount + currency travel together). */
export interface Money {
  /** Integer paise. Never negative, never fractional. */
  amount: number;
  currency: Currency;
}

export const moneySchema = z
  .object({ amount: amountPaiseSchema, currency: currencySchema })
  .refine((m) => Number.isSafeInteger(m.amount), "Amount must be a safe integer");

/* ─── Payment source types (one foundation, source-specific adapters) ────── */

export const PAYMENT_SOURCE_TYPES = ["marketplace_purchase", "job_payment"] as const;
export type PaymentSourceType = (typeof PAYMENT_SOURCE_TYPES)[number];

export const paymentSourceSchema = z.enum(PAYMENT_SOURCE_TYPES);

/* ─── Statuses ───────────────────────────────────────────────────────────── */

/**
 * Intent lifecycle. `created` ≠ charged; only a real provider confirmation
 * transitions an intent to `succeeded`.
 */
export type PaymentIntentStatus = "created" | "pending" | "succeeded" | "failed" | "cancelled";

/**
 * Payout lifecycle. `requested` ≠ paid; only a real provider confirmation
 * transitions a payout to `succeeded`.
 */
export type PayoutStatus = "requested" | "pending" | "succeeded" | "failed" | "cancelled";

/* ─── Provider identity ──────────────────────────────────────────────────── */

/** The application's built-in honest "no provider configured" state. */
export const NO_PROVIDER_ID = "not-configured";

/* ─── PaymentIntent ──────────────────────────────────────────────────────── */

export interface PaymentIntent {
  paymentIntentId: string; // pi_<base32>
  /** Owning account — always resolved via the existing acting-identity boundary. */
  accountId: string; // acc_* session or usr_* legacy device identity
  sourceType: PaymentSourceType;
  /** Source record reference (e.g. marketplace listing id or job id). */
  sourceId: string;
  amount: number; // integer paise
  currency: Currency;
  status: PaymentIntentStatus;
  /** Provider id ("not-configured" while no real provider exists). */
  provider: string;
  /** Provider's own reference (charge/intent id) once a real provider replies. */
  providerReference: string | null;
  /** Deterministic idempotency key; replay never duplicates financial effects. */
  idempotencyKey: string;
  /** local = device-only intent metadata; cloud = acknowledged by a real backend. */
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const paymentIntentSchema = z.object({
  paymentIntentId: z
    .string()
    .min(3)
    .max(64)
    .regex(/^pi_[A-Za-z0-9]+$/, "pi_ prefixed ID required"),
  accountId: z.string().min(3).max(64),
  sourceType: paymentSourceSchema,
  sourceId: z.string().min(1).max(120),
  amount: amountPaiseSchema,
  currency: currencySchema,
  status: z.enum(["created", "pending", "succeeded", "failed", "cancelled"]),
  provider: z.string().min(1).max(64),
  providerReference: z.string().min(1).max(200).nullable(),
  idempotencyKey: z.string().min(8).max(200),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/* ─── Payout ─────────────────────────────────────────────────────────────── */

export interface Payout {
  payoutId: string; // po_<base32>
  beneficiaryAccountId: string;
  amount: number; // integer paise
  currency: Currency;
  status: PayoutStatus;
  provider: string;
  providerReference: string | null;
  idempotencyKey: string;
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const payoutSchema = z.object({
  payoutId: z
    .string()
    .min(3)
    .max(64)
    .regex(/^po_[A-Za-z0-9]+$/, "po_ prefixed ID required"),
  beneficiaryAccountId: z.string().min(3).max(64),
  amount: amountPaiseSchema,
  currency: currencySchema,
  status: z.enum(["requested", "pending", "succeeded", "failed", "cancelled"]),
  provider: z.string().min(1).max(64),
  providerReference: z.string().min(1).max(200).nullable(),
  idempotencyKey: z.string().min(8).max(200),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/* ─── Ledger (append-only, provider-confirmed events only) ───────────────── */

/**
 * Ledger entry types. Every entry must reference an event that ACTUALLY
 * happened (provider-confirmed). With no real provider configured, the app
 * can never produce payment/payout/seller_credit entries — by construction.
 */
export const LEDGER_ENTRY_TYPES = [
  "payment",
  "refund",
  "platform_fee",
  "seller_credit",
  "payout",
  "payout_reversal",
] as const;
export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number];

export interface LedgerEntry {
  ledgerEntryId: string; // led_<base32>
  /** The financial event this entry records (intent id, payout id, provider ref). */
  sourceId: string;
  /** Owning account this entry is attributed to. */
  accountId: string;
  type: LedgerEntryType;
  amount: number; // integer paise, always >= 0 (direction comes from type)
  currency: Currency;
  /** The provider that confirmed the underlying event (never "not-configured"). */
  provider: string;
  providerReference: string | null;
  /** Deterministic event key — one provider event may produce ONE entry ever. */
  eventKey: string;
  scope: "local" | "cloud";
  timestamp: number;
  /** Immutable extra facts (no secrets, no credentials — brief §27). */
  metadata: Record<string, string | number | boolean | null>;
}

export const ledgerEntrySchema = z.object({
  ledgerEntryId: z
    .string()
    .min(3)
    .max(64)
    .regex(/^led_[A-Za-z0-9]+$/, "led_ prefixed ID required"),
  sourceId: z.string().min(1).max(200),
  accountId: z.string().min(3).max(64),
  type: z.enum(LEDGER_ENTRY_TYPES),
  amount: amountPaiseSchema,
  currency: currencySchema,
  provider: z.string().min(1).max(64),
  providerReference: z.string().min(1).max(200).nullable(),
  eventKey: z.string().min(1).max(200),
  scope: z.enum(["local", "cloud"]),
  timestamp: z.number().int().positive(),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
});

/* ─── Provider event seam (trusted backend / webhook contract) ───────────── */

/**
 * The shape a REAL payment provider's webhook/provider event must take when
 * it arrives through the TRUSTED BACKEND. Signature/verification metadata is
 * carried as opaque metadata — verification happens server-side, never in
 * this client code, and no fake verification is implemented (brief §8).
 *
 * TODAY: no secure webhook backend exists. Nothing in this app produces
 * these events; the seam exists so a future provider integration has a
 * well-defined, provider-confirmed entry point.
 */
export const PROVIDER_EVENT_TYPES = [
  "payment.succeeded",
  "payment.failed",
  "payout.succeeded",
  "payout.failed",
] as const;
export type ProviderEventType = (typeof PROVIDER_EVENT_TYPES)[number];

export interface ProviderEvent {
  providerEventId: string;
  type: ProviderEventType;
  /** The provider's reference to the intent/payout this event concerns. */
  providerReference: string;
  status: string;
  amount: number; // integer paise
  currency: Currency;
  timestamp: number;
  /** Opaque signature/verification metadata — validated only by the trusted backend. */
  signatureMetadata: Record<string, string>;
}

export const providerEventSchema = z.object({
  providerEventId: z.string().min(3).max(200),
  type: z.enum(PROVIDER_EVENT_TYPES),
  providerReference: z.string().min(1).max(200),
  status: z.string().min(1).max(64),
  amount: amountPaiseSchema,
  currency: currencySchema,
  timestamp: z.number().int().positive(),
  signatureMetadata: z.record(z.string(), z.string()),
});

/* ─── Storage keys (vz_ convention, versioned) ───────────────────────────── */

export const PAYMENTS_STORAGE_KEYS = {
  intents: "vz_payments.intents.v1",
  payouts: "vz_payments.payouts.v1",
  ledger: "vz_payments.ledger.v1",
  /** Processed provider-event IDs (idempotency guard for event replay). */
  processedEvents: "vz_payments.processed-events.v1",
} as const;

/* ─── Safe parsers (malformed records never crash the UI) ────────────────── */

export function parseIntentSafe(raw: unknown): PaymentIntent | null {
  const r = paymentIntentSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parsePayoutSafe(raw: unknown): Payout | null {
  const r = payoutSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseLedgerEntrySafe(raw: unknown): LedgerEntry | null {
  const r = ledgerEntrySchema.safeParse(raw);
  return r.success ? r.data : null;
}
