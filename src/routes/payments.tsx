import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  Banknote,
  CloudOff,
  IndianRupee,
  Landmark,
  Lock,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { usePayments } from "@/lib/payments/context";
import { formatPaiseINR, isValidAmountPaise } from "@/lib/payments/validation";

export const Route = createFileRoute("/payments")({
  head: () => ({
    meta: [
      { title: "Payments & Payouts — Vorzeliqzy" },
      {
        name: "description",
        content:
          "Payment status, earnings and payout status for your Vorzeliqzy account. Honest states only.",
      },
    ],
  }),
  component: PaymentsScreen,
});

const statusStyles: Record<string, string> = {
  created: "bg-amber-500/15 text-amber-400",
  requested: "bg-amber-500/15 text-amber-400",
  pending: "bg-blue-500/15 text-blue-400",
  succeeded: "bg-teal/15 text-teal",
  failed: "bg-rose-500/15 text-rose-400",
  cancelled: "bg-surface-raised text-muted-foreground",
};

function PaymentsScreen() {
  const payments = usePayments();
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMessage, setPayoutMessage] = useState<string | null>(null);
  const [payoutOk, setPayoutOk] = useState(false);

  const { earnings } = payments;

  const myIntents = payments.intents
    .filter((i) => i.accountId === payments.acting?.accountId)
    .slice(0, 10);
  const myPayouts = payments.payouts
    .filter((p) => p.beneficiaryAccountId === payments.acting?.accountId)
    .slice(0, 10);

  const handlePayoutRequest = async () => {
    setPayoutMessage(null);
    const rupees = parseFloat(payoutAmount || "0");
    const paise = Math.round(rupees * 100);
    if (
      !payoutAmount.trim() ||
      !Number.isFinite(rupees) ||
      !isValidAmountPaise(paise) ||
      paise <= 0
    ) {
      setPayoutOk(false);
      setPayoutMessage("Enter a valid amount greater than zero.");
      return;
    }
    const r = await payments.requestPayout(paise, "INR");
    setPayoutOk(r.ok);
    setPayoutMessage(r.message);
  };

  return (
    <AppShell>
      <div className="vz-page-enter px-4 pb-8 pt-6">
        <Link
          to="/more"
          className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Back
        </Link>
        <h1 className="font-display text-2xl font-bold tracking-tight">Payments & Payouts</h1>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Status of money moves tied to your account — honest states only.
        </p>

        {/* Honest provider state banner */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
          <CloudOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-[10px] leading-snug text-muted-foreground">
            {payments.ui.notConnected}
          </p>
        </div>

        {/* Earnings — derived from real ledger entries only */}
        <section className="vz-card mt-4 p-4" aria-label="Earnings status">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-surface-raised">
              <Wallet className="size-4 text-gold" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Earnings</p>
              <p className="text-[10px] text-muted-foreground">
                Derived only from provider-confirmed records.
              </p>
            </div>
          </div>

          {earnings.hasRealRecords ? (
            <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-surface px-3 py-2">
                <dt className="text-muted-foreground">Gross received</dt>
                <dd className="mt-0.5 font-bold">{formatPaiseINR(earnings.grossMinor)}</dd>
              </div>
              <div className="rounded-xl bg-surface px-3 py-2">
                <dt className="text-muted-foreground">Platform fees</dt>
                <dd className="mt-0.5 font-bold">{formatPaiseINR(earnings.feeMinor)}</dd>
              </div>
              <div className="rounded-xl bg-surface px-3 py-2">
                <dt className="text-muted-foreground">Net credited</dt>
                <dd className="mt-0.5 font-bold">{formatPaiseINR(earnings.netMinor)}</dd>
              </div>
              <div className="rounded-xl bg-surface px-3 py-2">
                <dt className="text-muted-foreground">Paid out</dt>
                <dd className="mt-0.5 font-bold">{formatPaiseINR(earnings.payoutMinor)}</dd>
              </div>
            </dl>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-border bg-surface/50 p-4 text-center">
              <p className="text-sm font-semibold">{payments.ui.noEarnings}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
                No ₹0 balance is shown as a figure because no verified financial account exists yet
                — a balance appears only when real provider-confirmed records do.
              </p>
            </div>
          )}
        </section>

        {/* Payout request — honest unavailable flow */}
        <section className="vz-card mt-4 p-4" aria-label="Payouts">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-surface-raised">
              <Landmark className="size-4 text-teal" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Payouts</p>
              <p className="text-[10px] text-muted-foreground">
                Requests are recorded as attempts only; no money moves.
              </p>
            </div>
          </div>

          {!payments.acting ? (
            <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-[11px] text-muted-foreground">
              An identity is needed before a payout can be requested.
            </p>
          ) : (
            <>
              <div className="mt-3 flex gap-2">
                <label className="flex flex-1 items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
                  <IndianRupee className="size-3.5 text-muted-foreground" aria-hidden />
                  <input
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                    inputMode="decimal"
                    placeholder="Amount in ₹"
                    aria-label="Payout amount in rupees"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void handlePayoutRequest()}
                  className="vz-btn-gold rounded-xl px-4 py-2 text-xs font-bold"
                >
                  Request payout
                </button>
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
                <Banknote className="mt-0.5 size-3 shrink-0" aria-hidden />
                {payments.ui.payoutsNotConnected} Bank details are never entered or stored here — a
                trusted provider collects them at payout time.
              </p>
              {payoutMessage && (
                <p
                  className={`mt-2 text-[11px] font-semibold ${payoutOk ? "text-teal" : "text-amber-400"}`}
                  role="status"
                >
                  {payoutMessage}
                </p>
              )}
              {myPayouts.length > 0 && (
                <ul className="mt-3 space-y-1.5" aria-label="Payout requests">
                  {myPayouts.map((p) => (
                    <li
                      key={p.payoutId}
                      className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-[11px]"
                    >
                      <span className="font-bold">{formatPaiseINR(p.amount)}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusStyles[p.status] ?? statusStyles["created"]}`}
                      >
                        {p.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* Payment attempts (intents) — honest records of requests, not charges */}
        <section className="vz-card mt-4 p-4" aria-label="Payment history">
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-surface-raised">
              <ShieldCheck className="size-4 text-primary" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Payment requests</p>
              <p className="text-[10px] text-muted-foreground">
                Requests you started. A request is not a charge.
              </p>
            </div>
          </div>

          {!payments.acting ? (
            <p className="mt-3 rounded-xl bg-surface px-3 py-2 text-[11px] text-muted-foreground">
              An identity is needed before a payment can be requested.
            </p>
          ) : myIntents.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-border bg-surface/50 p-4 text-center">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                No payment requests yet. When you try to buy a marketplace product, the request will
                appear here with its honest status — it will not charge anything while payments are
                unconnected.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-1.5" aria-label="Payment requests">
              {myIntents.map((i) => (
                <li
                  key={i.paymentIntentId}
                  className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold">
                      {formatPaiseINR(i.amount)} ·{" "}
                      {i.sourceType === "job_payment" ? "Job" : "Marketplace"}
                    </p>
                    <p className="text-[9px] text-muted-foreground/70">
                      {new Date(i.createdAt).toLocaleString()} · on this device
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusStyles[i.status] ?? statusStyles["created"]}`}
                  >
                    {i.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Local-first honesty + security boundary */}
        <section className="vz-card mt-4 p-4" aria-label="Security and data notes">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="size-4 text-teal" aria-hidden /> Local, private, honest
          </div>
          <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
            <li>· {payments.ui.localLabel}</li>
            <li>
              · No card numbers, CVVs, UPI PINs, bank credentials or provider secrets can be entered
              or stored in this app.
            </li>
            <li>
              · Payment confirmations, webhook verification and payout execution require a trusted
              backend + provider integration that isn't connected yet.
            </li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
