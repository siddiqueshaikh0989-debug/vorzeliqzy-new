/**
 * Vorzeliqzy — Payments & Payouts Foundation: React context
 * ──────────────────────────────────────────────────────────
 * Thin reactive layer over the payments service/ledger following the
 * existing provider patterns (jobs/context.tsx, marketplace/context.tsx).
 *
 * The acting identity is resolved through the EXISTING
 * resolveActingAccount boundary (session acc_* else legacy device usr_*) —
 * payments ownership is never client-asserted (brief §16).
 *
 * Every value is honest: with no real provider configured the context
 * reports `providerConfigured: false` and the UI shows the honest states.
 * Balances/earnings are derived from real ledger entries only; with none,
 * the context surfaces "No earnings available yet." instead of fabricating
 * a balance.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useAccount } from "@/lib/account/context";
import { resolveActingAccount } from "@/lib/creator-hub/store";
import {
  createPaymentIntent,
  loadIntents,
  requestPayout,
  PAYMENTS_UI,
  type ActingIdentity,
  type CreateIntentRequest,
  type CreateIntentResult,
  type RequestPayoutResult,
} from "./service";
import { deriveEarnings, loadLedger, loadPayouts, type DerivedEarnings } from "./ledger";
import { paymentProvider } from "./provider";
import type { PaymentIntent, Payout } from "./types";

export interface PaymentsContextValue {
  acting: ActingIdentity | null;
  /** Honest provider state for the UI. */
  providerConfigured: boolean;
  providerName: string;
  /** Cloud honesty: always "local" until a real financial backend exists. */
  scope: "local";
  /** Honest copy for UI (single source — brief §10). */
  ui: typeof PAYMENTS_UI;

  intents: PaymentIntent[];
  payouts: Payout[];
  /** Earnings derived from real ledger entries; hasRealRecords=false ⇒ show the honest empty state. */
  earnings: DerivedEarnings;
  /** True when ANY ledger entry exists for the acting account. */
  hasLedgerRecords: boolean;

  /** Creates a payment intent (NOT a charge). Honest unavailable result without a provider. */
  createIntent: (req: CreateIntentRequest) => Promise<CreateIntentResult>;
  /** Requests a payout (NOT a payout execution). Honest unavailable result without a provider. */
  requestPayout: (amount: number, currency: "INR") => Promise<RequestPayoutResult>;
  reload: () => void;
}

const PaymentsContext = createContext<PaymentsContextValue | null>(null);

export function PaymentsProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const [tick, setTick] = useState(0);

  const acting = useMemo(
    () =>
      resolveActingAccount({
        status: account.session.status,
        accountId: account.session.accountId,
      }),
    [account.session.status, account.session.accountId],
  );

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const createIntent = useCallback(
    async (req: CreateIntentRequest): Promise<CreateIntentResult> => {
      if (!acting) {
        return {
          ok: false,
          unavailable: false,
          message: "Sign in required to start a payment.",
          intent: null,
          replayed: false,
        };
      }
      const result = await createPaymentIntent(acting, req);
      reload();
      return result;
    },
    [acting, reload],
  );

  const requestPayoutFor = useCallback(
    async (amount: number, currency: "INR"): Promise<RequestPayoutResult> => {
      if (!acting) {
        return {
          ok: false,
          unavailable: true,
          message: "Sign in required to request a payout.",
          payout: null,
          replayed: false,
        };
      }
      const result = await requestPayout(acting, { amount, currency });
      reload();
      return result;
    },
    [acting, reload],
  );

  const value = useMemo<PaymentsContextValue>(
    () => ({
      acting,
      providerConfigured: paymentProvider.isConfigured,
      providerName: paymentProvider.providerName,
      scope: "local",
      ui: PAYMENTS_UI,
      intents: loadIntents(),
      payouts: loadPayouts(),
      earnings: acting ? deriveEarnings(acting.accountId) : deriveEarnings(""),
      hasLedgerRecords: loadLedger().some(
        (e) => e.accountId === (acting?.accountId ?? "\u0000none"),
      ),
      createIntent,
      requestPayout: requestPayoutFor,
      reload,
    }),
    // `tick` intentionally included: reload() re-reads persisted state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [acting, tick, createIntent, requestPayoutFor, reload],
  );

  return <PaymentsContext.Provider value={value}>{children}</PaymentsContext.Provider>;
}

export function usePayments(): PaymentsContextValue {
  const ctx = useContext(PaymentsContext);
  if (!ctx) throw new Error("usePayments must be used inside <PaymentsProvider>");
  return ctx;
}
