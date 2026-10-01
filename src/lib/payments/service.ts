/**
 * Vorzeliqzy — Payments & Payouts Foundation: service layer
 * ──────────────────────────────────────────────────────────
 * ONE shared operations layer for every money flow (marketplace purchases,
 * job payments, earnings, payouts). Source-specific adapters may sit on top;
 * nothing bypasses this module.
 *
 * RESPONSIBILITIES
 *  - Identity: the acting account ALWAYS comes from the existing
 *    resolveActingAccount boundary. Client-supplied account IDs are never
 *    trusted for ownership (brief §16).
 *  - Idempotency: deterministic idempotency keys (intent/payout are keyed by
 *    account + source + amount); replays return the original record without
 *    duplicating financial effects (brief §15).
 *  - Honesty: with the default provider, createIntent/createPayout return
 *    ok:false + unavailable:true, persist an honest record of the ATTEMPT
 *    (status created/failed as appropriate, provider "not-configured"), and
 *    NEVER mark success or add a ledger entry (brief §5, §26).
 *  - Security: only provider-confirmed events (via the trusted-backend seam
 *    below) may transition a record to succeeded. The client can never
 *    self-declare success (brief §17).
 *
 * INTEGRATION INVARIANTS (brief §11, §13):
 *  - Marketplace: attemptPurchase/sellerAccounting/fees stay authoritative;
 *    this module only offers the future provider seam (marketplacePayment
 *    gate). No fee math here.
 *  - Jobs: budget/application acceptance is NOT a payment. No automatic
 *    intent is created on acceptance; the job_payment seam is explicit-only.
 */

import {
  NO_PROVIDER_ID,
  PAYMENTS_STORAGE_KEYS,
  parseIntentSafe,
  parsePayoutSafe,
  type Currency,
  type PaymentIntent,
  type PaymentSourceType,
  type Payout,
  type ProviderEvent,
} from "./types";
import { keyPart } from "./validation";
import { appendLedgerEntry, loadPayouts, loadProcessedEvents, saveProcessedEvents } from "./ledger";
import {
  PAYMENTS_NOT_CONFIGURED_MESSAGE,
  PAYOUTS_NOT_CONFIGURED_MESSAGE,
  paymentProvider,
  type PaymentProvider,
} from "./provider";

/**
 * The acting identity shape produced by the EXISTING resolveActingAccount
 * boundary (creator-hub/store) — structurally identical, resolved by the
 * PaymentsProvider below. Never fabricated here, never client-asserted.
 */
export type ActingIdentity = { accountId: string; kind: "session-account" | "local-identity" };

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

/* ─── Intent reads ───────────────────────────────────────────────────────── */

/** Zod-validated read; malformed intent records are dropped, never crash. */
export function loadIntents(): PaymentIntent[] {
  return readJSON<unknown[]>(PAYMENTS_STORAGE_KEYS.intents, [])
    .map(parseIntentSafe)
    .filter((p): p is PaymentIntent => p !== null);
}

function saveIntents(list: PaymentIntent[]): boolean {
  return writeJSON(PAYMENTS_STORAGE_KEYS.intents, list);
}

/* ─── Create payment intent (the ONE shared entry point) ─────────────────── */

export interface CreateIntentRequest {
  sourceType: PaymentSourceType;
  sourceId: string;
  amount: number; // integer paise, pre-validated by the caller via validation.ts
  currency: Currency;
  /** Optional caller idempotency component (e.g. marketplace requestId). */
  requestKey?: string | undefined;
}

export interface CreateIntentResult {
  ok: boolean;
  /** True when the failure is environmental (no real provider configured). */
  unavailable: boolean;
  message: string;
  intent: PaymentIntent | null;
  /** True when an existing intent with the same idempotency key was returned. */
  replayed: boolean;
}

/**
 * Deterministic idempotency key: account + source + amount (+ optional
 * request key). The same logical request always maps to the same key, so a
 * retry can never create a second intent.
 */
export function intentIdempotencyKey(
  accountId: string,
  req: Pick<CreateIntentRequest, "sourceType" | "sourceId" | "amount" | "currency" | "requestKey">,
): string {
  return [
    "pi-key",
    keyPart(accountId),
    keyPart(req.sourceType),
    keyPart(req.sourceId),
    String(req.amount),
    keyPart(req.currency),
    req.requestKey ? keyPart(req.requestKey) : "noreq",
  ].join(":");
}

/**
 * Creates a PaymentIntent for the acting account. Creating an intent is NOT
 * a charge. With no real provider configured the result is honestly
 * unavailable: no money moved, no success, no earnings, no ledger entry —
 * only an honest local intent record of the ATTEMPT (scope "local").
 */
export async function createPaymentIntent(
  acting: ActingIdentity,
  req: CreateIntentRequest,
  provider: PaymentProvider = paymentProvider,
): Promise<CreateIntentResult> {
  const idempotencyKey = intentIdempotencyKey(acting.accountId, req);

  // Idempotent replay: same key → return the original intent untouched.
  const existing = loadIntents().find((i) => i.idempotencyKey === idempotencyKey);
  if (existing) {
    const settled =
      existing.status === "succeeded" ||
      existing.status === "failed" ||
      existing.status === "cancelled";
    return {
      ok: settled ? existing.status === "succeeded" : true,
      unavailable: existing.provider === NO_PROVIDER_ID,
      message:
        existing.status === "succeeded"
          ? "Payment already completed."
          : existing.status === "failed"
            ? "The payment attempt failed — no money moved."
            : "Payment request already exists.",
      intent: existing,
      replayed: true,
    };
  }

  // Ask the provider. The default one honestly reports not-configured.
  const result = await provider.createPaymentIntent({
    amount: req.amount,
    currency: req.currency,
    sourceType: req.sourceType,
    sourceId: req.sourceId,
    idempotencyKey,
    accountId: acting.accountId,
  });

  const intent: PaymentIntent = {
    paymentIntentId: randomId("pi_"),
    accountId: acting.accountId,
    sourceType: req.sourceType,
    sourceId: req.sourceId,
    amount: req.amount,
    currency: req.currency,
    // No provider reply ⇒ the intent stays "created"; it can never be
    // "succeeded" without a real provider confirmation (brief §7).
    status: result.status ?? "created",
    provider: provider.id,
    providerReference: result.providerReference,
    idempotencyKey,
    scope: "local", // local intent metadata; NOT a ledger of record (brief §18)
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  if (!parseIntentSafe(intent)) {
    return {
      ok: false,
      unavailable: false,
      message: "Invalid payment intent record.",
      intent: null,
      replayed: false,
    };
  }
  const list = loadIntents();
  // Double-check under the same key (defensive; guards concurrent appends).
  if (list.some((i) => i.idempotencyKey === idempotencyKey)) {
    const prior = list.find((i) => i.idempotencyKey === idempotencyKey)!;
    return {
      ok: true,
      unavailable: prior.provider === NO_PROVIDER_ID,
      message: "Payment request already exists.",
      intent: prior,
      replayed: true,
    };
  }
  if (!saveIntents([intent, ...list])) {
    return {
      ok: false,
      unavailable: false,
      message: "Storage unavailable — intent not saved.",
      intent: null,
      replayed: false,
    };
  }

  if (!result.ok) {
    return {
      ok: false,
      unavailable: result.unavailable,
      message: result.message,
      intent,
      replayed: false,
    };
  }
  return { ok: true, unavailable: false, message: result.message, intent, replayed: false };
}

/* ─── Payouts (request-only; execution is provider/backend-dependent) ────── */

export interface RequestPayoutRequest {
  amount: number; // integer paise, pre-validated
  currency: Currency;
}

export interface RequestPayoutResult {
  ok: boolean;
  unavailable: boolean;
  message: string;
  payout: Payout | null;
  replayed: boolean;
}

export function payoutIdempotencyKey(
  accountId: string,
  amount: number,
  currency: Currency,
): string {
  return ["po-key", keyPart(accountId), String(amount), keyPart(currency)].join(":");
}

/**
 * Requests a payout for the acting account. With no real provider the
 * request is honestly unavailable: nothing is sent, status stays
 * "requested" (never "succeeded"), and no ledger entry is created.
 */
export async function requestPayout(
  acting: ActingIdentity,
  req: RequestPayoutRequest,
  provider: PaymentProvider = paymentProvider,
): Promise<RequestPayoutResult> {
  const idempotencyKey = payoutIdempotencyKey(acting.accountId, req.amount, req.currency);

  const existing = loadPayouts().find((p) => p.idempotencyKey === idempotencyKey);
  if (existing) {
    return {
      ok: existing.status === "succeeded",
      unavailable: existing.provider === NO_PROVIDER_ID,
      message:
        existing.status === "succeeded"
          ? "Payout already completed."
          : "Payout request already exists.",
      payout: existing,
      replayed: true,
    };
  }

  const result = await provider.createPayout({
    amount: req.amount,
    currency: req.currency,
    beneficiaryAccountId: acting.accountId,
    idempotencyKey,
  });

  const payout: Payout = {
    payoutId: randomId("po_"),
    beneficiaryAccountId: acting.accountId,
    amount: req.amount,
    currency: req.currency,
    status: result.status ?? "requested",
    provider: provider.id,
    providerReference: result.providerReference,
    idempotencyKey,
    scope: "local",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  if (!parsePayoutSafe(payout)) {
    return {
      ok: false,
      unavailable: false,
      message: "Invalid payout record.",
      payout: null,
      replayed: false,
    };
  }
  const list = loadPayouts();
  if (list.some((p) => p.idempotencyKey === idempotencyKey)) {
    const prior = list.find((p) => p.idempotencyKey === idempotencyKey)!;
    return {
      ok: prior.status === "succeeded",
      unavailable: prior.provider === NO_PROVIDER_ID,
      message: "Payout request already exists.",
      payout: prior,
      replayed: true,
    };
  }
  if (!writeJSON(PAYMENTS_STORAGE_KEYS.payouts, [payout, ...list])) {
    return {
      ok: false,
      unavailable: false,
      message: "Storage unavailable — payout request not saved.",
      payout: null,
      replayed: false,
    };
  }

  if (!result.ok) {
    return {
      ok: false,
      unavailable: result.unavailable,
      message: result.message,
      payout,
      replayed: false,
    };
  }
  return { ok: true, unavailable: false, message: result.message, payout, replayed: false };
}

/* ─── Provider-event seam (trusted backend contract; NOT client-invokable) ─ */

/**
 * Applies a provider-confirmed event. In production this function is the
 * trusted-backend hand-off point: a real integration's webhook receiver
 * (which verifies signatures server-side) would call it. It is deliberately
 * NOT exposed through any UI or client action — a browser user cannot
 * fabricate a confirmation.
 *
 * Replay-safe: the same providerEventId is applied once; deterministic
 * event keys keep the ledger free of duplicates (brief §15).
 *
 * TODAY: no secure webhook backend exists, so nothing calls this in the
 * runtime. It exists so the future integration has a single, auditable
 * entry point with the exact confirmation rules encoded.
 */
export interface ApplyProviderEventResult {
  ok: boolean;
  duplicate: boolean;
  message: string;
}

export async function applyProviderEvent(
  event: ProviderEvent,
  provider: PaymentProvider = paymentProvider,
): Promise<ApplyProviderEventResult> {
  // Replay guard on the provider event ID first (webhook retries).
  const processed = loadProcessedEvents();
  if (processed.includes(event.providerEventId)) {
    return { ok: true, duplicate: true, message: "Provider event already applied." };
  }

  if (event.type === "payment.succeeded") {
    const intent = loadIntents().find((i) => i.providerReference === event.providerReference);
    if (!intent) {
      return {
        ok: false,
        duplicate: false,
        message: "No matching payment intent for this provider reference.",
      };
    }
    if (intent.amount !== event.amount || intent.currency !== event.currency) {
      // Amount/currency mismatch = the provider event does not match what
      // was requested. Never apply a mismatched confirmation.
      return {
        ok: false,
        duplicate: false,
        message: "Provider event amount/currency does not match the intent.",
      };
    }
    if (intent.status === "succeeded") {
      return { ok: true, duplicate: true, message: "Payment already confirmed." };
    }
    const intents = loadIntents();
    const idx = intents.findIndex((i) => i.paymentIntentId === intent.paymentIntentId);
    intents[idx] = { ...intent, status: "succeeded", updatedAt: Date.now() };
    if (!saveIntents(intents)) {
      return {
        ok: false,
        duplicate: false,
        message: "Storage unavailable — confirmation not recorded.",
      };
    }
  } else if (event.type === "payout.succeeded") {
    const payout = loadPayouts().find((p) => p.providerReference === event.providerReference);
    if (!payout) {
      return {
        ok: false,
        duplicate: false,
        message: "No matching payout for this provider reference.",
      };
    }
    if (payout.amount !== event.amount || payout.currency !== event.currency) {
      return {
        ok: false,
        duplicate: false,
        message: "Provider event amount/currency does not match the payout.",
      };
    }
    if (payout.status === "succeeded") {
      return { ok: true, duplicate: true, message: "Payout already confirmed." };
    }
    const payouts = loadPayouts();
    const idx = payouts.findIndex((p) => p.payoutId === payout.payoutId);
    payouts[idx] = { ...payout, status: "succeeded", updatedAt: Date.now() };
    if (!writeJSON(PAYMENTS_STORAGE_KEYS.payouts, payouts)) {
      return {
        ok: false,
        duplicate: false,
        message: "Storage unavailable — confirmation not recorded.",
      };
    }
  }

  // Ledger confirmation for succeeded events (the ONLY path that writes
  // payment/payout entries). Entries carry the provider reference and a
  // deterministic event key → duplicate provider events cannot dupe the ledger.
  if (event.type === "payment.succeeded") {
    const intent = loadIntents().find((i) => i.providerReference === event.providerReference);
    if (intent && intent.sourceType === "marketplace_purchase") {
      // The marketplace fee split stays authoritative in fees.ts (brief §12);
      // ledger fee entries would be derived from calculateFeeSplit by the
      // future marketplace adapter — not invented here.
      appendLedgerEntry({
        type: "payment",
        sourceId: intent.paymentIntentId,
        accountId: intent.accountId,
        amount: intent.amount,
        currency: intent.currency,
        provider: provider.id,
        providerReference: event.providerReference,
        eventKey: `provider-event:${event.providerEventId}`,
        metadata: { sourceType: intent.sourceType, sourceId: intent.sourceId },
      });
    } else if (intent) {
      appendLedgerEntry({
        type: "payment",
        sourceId: intent.paymentIntentId,
        accountId: intent.accountId,
        amount: intent.amount,
        currency: intent.currency,
        provider: provider.id,
        providerReference: event.providerReference,
        eventKey: `provider-event:${event.providerEventId}`,
        metadata: { sourceType: intent.sourceType, sourceId: intent.sourceId },
      });
    }
  } else if (event.type === "payout.succeeded") {
    const payout = loadPayouts().find((p) => p.providerReference === event.providerReference);
    if (payout) {
      appendLedgerEntry({
        type: "payout",
        sourceId: payout.payoutId,
        accountId: payout.beneficiaryAccountId,
        amount: payout.amount,
        currency: payout.currency,
        provider: provider.id,
        providerReference: event.providerReference,
        eventKey: `provider-event:${event.providerEventId}`,
        metadata: {},
      });
    }
  }

  saveProcessedEvents([...loadProcessedEvents(), event.providerEventId]);
  return { ok: true, duplicate: false, message: "Provider event applied." };
}

/* ─── Marketplace + Jobs seams (additive; nothing replaced) ──────────────── */

/**
 * MARKETPLACE SEAM (brief §11): the future provider hand-off for a real
 * marketplace purchase. The EXISTING attemptPurchase state machine remains
 * the sole authority for ownership/transactions/seller accounting; when a
 * real provider lands, its confirmation flow would call this BEFORE asking
 * the marketplace store to complete, and the honest-gate message in
 * attemptPurchase stays in charge until then.
 *
 * Today this only creates the intent (never a charge, never ownership).
 */
export async function marketplacePurchaseIntent(
  acting: ActingIdentity,
  listing: { id: string; price: number; currency: "INR" },
  requestKey?: string | undefined,
): Promise<CreateIntentResult> {
  return createPaymentIntent(acting, {
    sourceType: "marketplace_purchase",
    sourceId: listing.id,
    amount: listing.price,
    currency: listing.currency,
    requestKey,
  });
}

/**
 * JOBS SEAM (brief §13): explicit, provider-dependent job payment intent.
 * Accepting an application NEVER calls this. A job's budget is the poster's
 * stated budget only; this seam exists so a future real flow has the right
 * shape without any automatic charging.
 */
export async function jobPaymentIntent(
  acting: ActingIdentity,
  job: { id: string; budgetAmountMinor: number },
): Promise<CreateIntentResult> {
  return createPaymentIntent(acting, {
    sourceType: "job_payment",
    sourceId: job.id,
    amount: job.budgetAmountMinor,
    currency: "INR",
  });
}

/* ─── Honest messages (single source for UI copy) ────────────────────────── */

export const PAYMENTS_UI = {
  notConnected: PAYMENTS_NOT_CONFIGURED_MESSAGE,
  payoutsNotConnected: PAYOUTS_NOT_CONFIGURED_MESSAGE,
  noEarnings: "No earnings available yet.",
  noBalance:
    "A balance will appear here only once real, provider-confirmed transactions exist. Local records are not a bank ledger.",
  localLabel: "Stored on this device only — not a bank or payment ledger of record.",
} as const;
