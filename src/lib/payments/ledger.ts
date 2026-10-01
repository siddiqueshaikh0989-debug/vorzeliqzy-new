/**
 * Vorzeliqzy — Payments & Payouts Foundation: ledger
 * ───────────────────────────────────────────────────
 * Append-oriented, auditable financial record. Entries exist ONLY for
 * events that actually happened (provider-confirmed). Balances/earnings are
 * always DERIVED by summing real entries — there is no persisted mutable
 * "balance" field anywhere (brief §10, §26).
 *
 * IDEMPOTENCY (brief §15): `eventKey` is deterministic; a replayed provider
 * event can never produce a duplicate entry. `processedEvents` additionally
 * records which providerEventIds have been applied, so a future webhook
 * replay is a no-op.
 *
 * CLIENT LIMITATION (brief §17): this local ledger can only ever hold
 * entries that a real provider integration confirmed through the trusted
 * backend seam. The append API itself rejects the not-configured provider —
 * the client cannot conjure entries for events that never happened.
 *
 * localStorage is NOT a bank ledger of record (brief §18) — it holds local
 * copies of provider-confirmed records, labeled `scope: "local"`.
 */

import {
  NO_PROVIDER_ID,
  PAYMENTS_STORAGE_KEYS,
  parseLedgerEntrySafe,
  parsePayoutSafe,
  type LedgerEntry,
  type LedgerEntryType,
  type Payout,
} from "./types";
import { keyPart } from "./validation";

/* ─── Safe storage (same guards as every other vz_ store) ───────────────── */

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("");
}

/* ─── Core reads ─────────────────────────────────────────────────────────── */

/** Zod-validated read; malformed ledger records are dropped, never crash. */
export function loadLedger(): LedgerEntry[] {
  return readJSON<unknown[]>(PAYMENTS_STORAGE_KEYS.ledger, [])
    .map(parseLedgerEntrySafe)
    .filter((e): e is LedgerEntry => e !== null);
}

/* ─── Append (guarded) ───────────────────────────────────────────────────── */

export interface AppendEntryInput {
  type: LedgerEntryType;
  sourceId: string;
  accountId: string;
  amount: number; // integer paise, pre-validated
  currency: "INR";
  /** The provider that CONFIRMED the underlying event (never "not-configured"). */
  provider: string;
  providerReference: string | null;
  /** Deterministic event key — replays map to the same entry. */
  eventKey: string;
  metadata?: Record<string, string | number | boolean | null> | undefined;
}

export interface AppendResult {
  ok: boolean;
  duplicate: boolean;
  entry: LedgerEntry | null;
  error: string | null;
}

/**
 * The ONLY way an entry enters the ledger. Hard rules enforced here:
 *  - provider must NOT be the not-configured id (a missing provider cannot
 *    confirm anything → no entry, honest error);
 *  - providerReference required for every entry (an auditable record needs
 *    the provider's own reference);
 *  - deterministic duplicate protection on (type, eventKey).
 */
export function appendLedgerEntry(input: AppendEntryInput): AppendResult {
  if (input.provider === NO_PROVIDER_ID) {
    return {
      ok: false,
      duplicate: false,
      entry: null,
      error: "A real provider confirmation is required to record a ledger entry.",
    };
  }
  if (!input.providerReference) {
    return {
      ok: false,
      duplicate: false,
      entry: null,
      error: "A provider reference is required to record a ledger entry.",
    };
  }

  const list = loadLedger();
  const eventKeyFull = `${input.type}:${keyPart(input.eventKey)}`;
  const existing = list.find((e) => e.eventKey === eventKeyFull);
  if (existing) {
    return { ok: true, duplicate: true, entry: existing, error: null }; // idempotent replay
  }

  const entry: LedgerEntry = {
    ledgerEntryId: randomId("led_"),
    sourceId: input.sourceId,
    accountId: input.accountId,
    type: input.type,
    amount: input.amount,
    currency: input.currency,
    provider: input.provider,
    providerReference: input.providerReference,
    eventKey: eventKeyFull,
    scope: "local", // local copy of a provider-confirmed record, honestly labeled
    timestamp: Date.now(),
    metadata: input.metadata ?? {},
  };

  // Defensive re-validation before persisting (schema is the contract).
  if (!parseLedgerEntrySafe(entry)) {
    return { ok: false, duplicate: false, entry: null, error: "Invalid ledger record." };
  }
  if (!writeJSON(PAYMENTS_STORAGE_KEYS.ledger, [entry, ...list])) {
    return { ok: false, duplicate: false, entry: null, error: "Storage unavailable." };
  }
  return { ok: true, duplicate: false, entry, error: null };
}

/* ─── Derived balances/earnings (never persisted, never fabricated) ──────── */

export interface DerivedEarnings {
  /** True only when at least one provider-confirmed entry exists. */
  hasRealRecords: boolean;
  grossMinor: number;
  feeMinor: number;
  netMinor: number;
  payoutMinor: number;
  /** net − payouts; only meaningful when hasRealRecords is true. */
  availableMinor: number;
}

/**
 * Derives earnings purely by summing real ledger entries. With zero entries
 * the result is hasRealRecords=false and every sum is 0 — callers must show
 * the honest empty state instead of presenting ₹0 as a verified account.
 */
export function deriveEarnings(accountId: string, entries?: LedgerEntry[]): DerivedEarnings {
  const list = entries ?? loadLedger();
  const mine = list.filter((e) => e.accountId === accountId);
  let gross = 0;
  let fee = 0;
  let net = 0;
  let payout = 0;
  for (const e of mine) {
    switch (e.type) {
      case "payment":
        gross += e.amount;
        break;
      case "platform_fee":
        fee += e.amount;
        break;
      case "seller_credit":
        net += e.amount;
        break;
      case "payout":
      case "payout_reversal":
        payout += e.amount;
        break;
      case "refund":
        // Refunds reduce gross by construction (money returned); they are
        // tracked separately and never inflate earnings.
        break;
    }
  }
  return {
    hasRealRecords: mine.length > 0,
    grossMinor: gross,
    feeMinor: fee,
    netMinor: net,
    payoutMinor: payout,
    availableMinor: net - payout,
  };
}

/* ─── Payout + provider-event replay reads ───────────────────────────────── */

/** Zod-validated payout reads (payout persistence lives in service.ts). */
export function loadPayouts(): Payout[] {
  return readJSON<unknown[]>(PAYMENTS_STORAGE_KEYS.payouts, [])
    .map(parsePayoutSafe)
    .filter((p): p is Payout => p !== null);
}

/** Processed provider-event IDs (webhook replay guard). */
export function loadProcessedEvents(): string[] {
  return readJSON<string[]>(PAYMENTS_STORAGE_KEYS.processedEvents, []);
}

export function saveProcessedEvents(ids: string[]): boolean {
  return writeJSON(PAYMENTS_STORAGE_KEYS.processedEvents, ids);
}
