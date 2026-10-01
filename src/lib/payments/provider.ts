/**
 * Vorzeliqzy — Payments & Payouts Foundation: provider seam
 * ──────────────────────────────────────────────────────────
 * ONE provider contract for every money flow. The DEFAULT application
 * provider is an honest "not configured" implementation (mirrors
 * NotConfiguredCloudBackend):
 *
 *   payment attempt → provider unavailable → NO charge, NO succeeded
 *   transaction, NO ownership, NO earnings, NO ledger entry — and a clear,
 *   provider-dependent result the UI shows verbatim.
 *
 * Never silently converts unavailability into success. No fake provider
 * ships in the runtime: test doubles live only in the test environment.
 *
 * SECURITY BOUNDARY (brief §17): this client seam may create intents and
 * read status. Payment CONFIRMATION, webhook verification, ledger
 * confirmation and payout EXECUTION belong to a trusted backend + provider
 * integration that does not exist yet — stated honestly here and in the UI.
 */

import {
  NO_PROVIDER_ID,
  type Currency,
  type PaymentIntentStatus,
  type PayoutStatus,
} from "./types";

export const PAYMENTS_NOT_CONFIGURED_MESSAGE =
  "Payments aren't connected yet. Nothing was charged — a real payment provider isn't configured.";

export const PAYOUTS_NOT_CONFIGURED_MESSAGE =
  "Payouts aren't connected yet. Nothing was sent — a real payment provider isn't configured.";

/** Inputs are validated at the service layer; the provider sees plain data. */
export interface CreateIntentInput {
  amount: number; // integer paise, pre-validated
  currency: Currency;
  sourceType: "marketplace_purchase" | "job_payment";
  sourceId: string;
  idempotencyKey: string;
  accountId: string;
}

export interface CreatePayoutInput {
  amount: number; // integer paise, pre-validated
  currency: Currency;
  beneficiaryAccountId: string;
  idempotencyKey: string;
}

/** PaymentProvider: the minimum operations a real gateway must supply. */
export interface PaymentProvider {
  readonly id: string;
  /** Honest flag for UI; false ⇒ callers must expect unavailability results. */
  readonly isConfigured: boolean;
  /** Human-readable provider name (e.g. "None (payments not connected)"). */
  readonly providerName: string;

  createPaymentIntent(input: CreateIntentInput): Promise<PaymentIntentResult>;
  getPaymentStatus(providerReference: string): Promise<PaymentStatusResult>;
  /** Optional capability: cancel where the provider supports it. */
  cancelPaymentIntent?(providerReference: string): Promise<PaymentStatusResult>;

  createPayout(input: CreatePayoutInput): Promise<PayoutResult>;
  getPayoutStatus(providerReference: string): Promise<PayoutStatusResult>;
}

/* ─── Provider results (provider-dependent, never fabricated) ────────────── */

export type ProviderUnavailableReason = "not_configured";

export interface PaymentIntentResult {
  ok: boolean;
  /** True when the failure is environmental (provider missing/unreachable). */
  unavailable: boolean;
  reason: ProviderUnavailableReason | null;
  message: string;
  /** Provider-minted reference; null when the provider was never reached. */
  providerReference: string | null;
  /** Status reported BY the provider; null when it was never reached. */
  status: PaymentIntentStatus | null;
}

export interface PaymentStatusResult {
  ok: boolean;
  unavailable: boolean;
  reason: ProviderUnavailableReason | null;
  message: string;
  status: PaymentIntentStatus | null;
}

export interface PayoutResult {
  ok: boolean;
  unavailable: boolean;
  reason: ProviderUnavailableReason | null;
  message: string;
  providerReference: string | null;
  status: PayoutStatus | null;
}

export interface PayoutStatusResult {
  ok: boolean;
  unavailable: boolean;
  reason: ProviderUnavailableReason | null;
  message: string;
  status: PayoutStatus | null;
}

/* ─── Default implementation: honest not-configured provider ─────────────── */

const UNAVAILABLE_INTENT: PaymentIntentResult = {
  ok: false,
  unavailable: true,
  reason: "not_configured",
  message: PAYMENTS_NOT_CONFIGURED_MESSAGE,
  providerReference: null,
  status: null,
};

const UNAVAILABLE_STATUS: PaymentStatusResult = {
  ok: false,
  unavailable: true,
  reason: "not_configured",
  message: PAYMENTS_NOT_CONFIGURED_MESSAGE,
  status: null,
};

const UNAVAILABLE_PAYOUT: PayoutResult = {
  ok: false,
  unavailable: true,
  reason: "not_configured",
  message: PAYOUTS_NOT_CONFIGURED_MESSAGE,
  providerReference: null,
  status: null,
};

const UNAVAILABLE_PAYOUT_STATUS: PayoutStatusResult = {
  ok: false,
  unavailable: true,
  reason: "not_configured",
  message: PAYOUTS_NOT_CONFIGURED_MESSAGE,
  status: null,
};

/**
 * The honest default. Swap point for a real provider integration: callers
 * and the service layer require NO changes when a real gateway lands.
 */
export class NotConfiguredPaymentProvider implements PaymentProvider {
  readonly id = NO_PROVIDER_ID;
  readonly isConfigured = false;
  readonly providerName = "None (payments not connected)";

  async createPaymentIntent(): Promise<PaymentIntentResult> {
    return UNAVAILABLE_INTENT;
  }
  async getPaymentStatus(): Promise<PaymentStatusResult> {
    return UNAVAILABLE_STATUS;
  }
  async cancelPaymentIntent(): Promise<PaymentStatusResult> {
    return UNAVAILABLE_STATUS;
  }
  async createPayout(): Promise<PayoutResult> {
    return UNAVAILABLE_PAYOUT;
  }
  async getPayoutStatus(): Promise<PayoutStatusResult> {
    return UNAVAILABLE_PAYOUT_STATUS;
  }
}

/**
 * The single provider instance the app uses (runtime). Test environments may
 * construct their own PaymentProvider doubles locally — never ship one here.
 */
export const paymentProvider: PaymentProvider = new NotConfiguredPaymentProvider();
