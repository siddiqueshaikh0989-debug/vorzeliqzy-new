/**
 * Vorzeliqzy — Payments & Payouts Foundation: validation helpers
 * ──────────────────────────────────────────────────────────────
 * Pure, typed helpers over the zod schemas in types.ts. Enforces the money
 * rules everywhere: integer paise, INR only, safe range, currency
 * consistency. No float arithmetic on financial amounts; formatting is
 * derived only for display (never persisted as source of truth).
 */

import {
  MAX_AMOUNT_PAISE,
  SUPPORTED_CURRENCIES,
  amountPaiseSchema,
  currencySchema,
  moneySchema,
} from "./types";

/** Currency-aware maximum: single source for the paise ceiling. */
export function maxPaiseFor(currency: "INR"): number {
  return currency === "INR" ? MAX_AMOUNT_PAISE : MAX_AMOUNT_PAISE;
}

/** Validated money object, or null when the amount/currency pair is invalid. */
export function parseMoneySafe(raw: unknown): { amount: number; currency: "INR" } | null {
  const r = moneySchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** True when `amount` is a valid integer-paise amount (int, >= 0, safe range). */
export function isValidAmountPaise(amount: unknown): boolean {
  return amountPaiseSchema.safeParse(amount).success;
}

/** True when `currency` is one the product actually supports (INR only). */
export function isValidCurrency(currency: unknown): currency is "INR" {
  return SUPPORTED_CURRENCIES.includes(currency as never);
}

/**
 * Deterministic rupee formatting derived from paise (display only — the
 * integer paise value is always the persisted source of truth).
 */
export function formatPaiseINR(paise: number): string {
  if (!Number.isInteger(paise) || paise < 0) return "₹0";
  const rupees = paise / 100;
  const hasPaise = paise % 100 !== 0;
  return (
    "₹" +
    rupees.toLocaleString("en-IN", {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

/** Idempotency-key component sanitizer: bounded charset, deterministic. */
export function keyPart(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]/g, "").slice(0, 64) || "x";
}
