import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Crown,
  Sparkles,
  Check,
  Minus,
  ShieldCheck,
  RefreshCw,
  Settings2,
  Loader2,
  AlertCircle,
  Info,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { FEATURE_MATRIX } from "@/lib/premium-features";
import { PLANS, STATUS_LABEL, TIER_LABEL, usePlan, type Tier } from "@/lib/entitlements";

type PremiumSearch = { from?: string | undefined; feature?: string | undefined };

export const Route = createFileRoute("/premium")({
  validateSearch: (search: Record<string, unknown>): PremiumSearch => ({
    from: typeof search["from"] === "string" ? search["from"] : undefined,
    feature: typeof search["feature"] === "string" ? search["feature"] : undefined,
  }),

  head: () => ({
    meta: [
      { title: "Vorzeliqzy Premium — ₹129 & Premium+ ₹379 | Plans" },
      {
        name: "description",
        content:
          "Compare Vorzeliqzy Free, Premium at ₹129 and Premium+ at ₹379 (was ₹499). Core editing, captions, voices and 1080p watermark-free export stay free.",
      },
      { property: "og:title", content: "Vorzeliqzy Premium & Premium+ plans" },
      {
        property: "og:description",
        content:
          "Premium ₹129 and Premium+ ₹379 unlock heavy AI processing, 4K export and cloud workflow. Everything essential stays free.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PremiumScreen,
});

const PREMIUM_HIGHLIGHTS: string[] = [
      "Advanced HSL, curves, color wheels & grading",
      "Larger effects library, advanced VFX & transitions",
      "Vocal isolation, advanced noise reduction & audio",
      "2K / 60fps export, batch editing & multicam sync",
];

const PLUS_HIGHLIGHTS: string[] = [
      "Complete VFX system with stacks & motion graphs",
      "Advanced AI editing, enhancement & relighting",
      "4K export, cloud sync & version history",
      "Priority AI processing & professional color workspace",
];

function PremiumScreen() {
  const { from, feature } = Route.useSearch();
  const router = useRouter();
  const {
    tier,
    status,
    message,
    paymentsConnected,
    startUpgrade,
    restorePurchase,
    cancelSubscription,
    resumeSubscription,
    previewTier,
    clearMessage,
  } = usePlan();
  const [tab, setTab] = useState<"plans" | "compare">("plans");

  useEffect(() => clearMessage, [clearMessage]);

  const goBack = () => {
    if (from) router.navigate({ to: from as "/" });
    else router.navigate({ to: "/" });
  };

  return (
    <AppShell>
      <header className="px-4 pt-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back
          </button>
          <PlanBadge tier={tier} />
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span className="bg-forge grid size-9 place-items-center rounded-xl font-display text-lg font-bold text-primary-foreground">
            V
          </span>
          <div>
            <h1 className="font-display text-2xl leading-none font-bold">Vorzeliqzy Premium</h1>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Free = complete editor. Premium = professional tools. Premium+ = ultimate studio.
            </p>
          </div>
        </div>

        {feature ? (
          <p className="mt-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-[11px] text-primary">
            Unlock <span className="font-semibold">{feature}</span> — close this screen to return to
            where you were.
          </p>
        ) : null}
      </header>

      <StatusStrip />

      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4">
        {(
          [
            ["plans", "Plans"],
            ["compare", "Compare"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={
              tab === key
                ? "bg-forge shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-medium text-muted-foreground"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "plans" ? (
        <section className="mt-3 space-y-3 px-4">
          {/* Free */}
          <article className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Free</h2>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl font-bold">₹0</span>
                {tier === "free" ? <CurrentPill /> : null}
              </div>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              Full multi-track timeline, split/trim/crop, 130+ effects, text, captions, audio, beat detection,
              background removal, AI captions, smart cut, 1080p export — no watermark. A complete editor.
            </p>
          </article>

          {/* Premium */}
          <article className="relative overflow-hidden rounded-2xl border border-primary/40 bg-surface p-4 shadow-forge">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold">
                <Crown className="size-4 text-primary" aria-hidden /> Premium
              </h2>
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-bold text-primary">
                  {PLANS.premium.priceLabel}
                </span>
                {tier === "premium" ? <CurrentPill /> : null}
              </div>
            </div>
            <ul className="mt-3 space-y-1.5">
              {PREMIUM_HIGHLIGHTS.map((i) => (
                <li key={i} className="flex gap-2 text-[11px] text-muted-foreground">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                  {i}
                </li>
              ))}
            </ul>
            <UpgradeButton target="premium" />
          </article>

          {/* Premium+ */}
          <article className="relative overflow-hidden rounded-2xl border border-teal/45 bg-surface p-4">
            <div className="bg-ai absolute inset-x-0 top-0 h-0.5" aria-hidden />
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-sm font-bold">
                <Sparkles className="size-4 text-teal" aria-hidden /> Premium+
                <span className="rounded-full bg-teal/15 px-2 py-0.5 text-[9px] font-bold text-teal">
                  BEST VALUE
                </span>
              </h2>
              {tier === "premium_plus" ? <CurrentPill /> : null}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-2">
              <span className="text-sm text-muted-foreground line-through">
                {PLANS.premium_plus.originalPriceLabel}
              </span>
              <span className="font-display text-3xl leading-none font-bold text-teal">
                {PLANS.premium_plus.priceLabel}
              </span>
              <span className="rounded-full bg-lime/15 px-2 py-0.5 text-[10px] font-bold text-lime">
                SAVE ₹120
              </span>
            </div>
            <ul className="mt-3 space-y-1.5">
              {PLUS_HIGHLIGHTS.map((i) => (
                <li key={i} className="flex gap-2 text-[11px] text-muted-foreground">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-teal" aria-hidden />
                  {i}
                </li>
              ))}
            </ul>
            <UpgradeButton target="premium_plus" />
            <p className="mt-2 text-[10px] text-muted-foreground">
              Premium keeps every one of its features — Premium+ only adds the highest-cost tools.
            </p>
          </article>

          <PlanArea />

          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-teal" aria-hidden /> Nothing is charged here
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              A payment provider isn't connected to Vorzeliqzy yet, so no plan can be purchased or
              confirmed in the app. Prices shown are the planned Premium (₹129) and Premium+ (₹379,
              originally ₹499) tiers.
            </p>
          </div>
        </section>
      ) : (
        <section className="mt-3 space-y-3 px-4">
          <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-2 rounded-xl border border-border bg-surface px-3 py-2 text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
            <span>Feature</span>
            <span className="w-9 text-center">Free</span>
            <span className="w-9 text-center text-primary">Prem</span>
            <span className="w-9 text-center text-teal">Prem+</span>
          </div>
          {FEATURE_MATRIX.map((cat) => (
            <div key={cat.category} className="overflow-hidden rounded-2xl border border-border bg-surface">
              <p className="border-b border-border px-3 py-2 text-[11px] font-bold tracking-wide uppercase">
                {cat.category}
              </p>
              <ul className="divide-y divide-border">
                {cat.rows.map((row) => (
                  <li
                    key={row.name}
                    className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-2 px-3 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block text-[12px] leading-tight font-semibold">
                        {row.name}
                      </span>
                      <span className="block text-[10px] leading-tight text-muted-foreground">
                        {row.detail}
                      </span>
                    </span>
                    <Cell on={row.tier === "free"} />
                    <Cell on={row.tier !== "premium_plus"} accent="primary" />
                    <Cell on accent="teal" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="pb-2 text-center text-[10px] text-muted-foreground">
            Only features that exist in Vorzeliqzy today are listed.
          </p>
        </section>
      )}

      {message ? (
        <div className="px-4 pt-4">
          <p className="flex items-start gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-[11px] text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0 text-teal" aria-hidden />
            {message}
          </p>
        </div>
      ) : null}
    </AppShell>
  );

  function UpgradeButton({ target }: { target: Exclude<Tier, "free"> }) {
    const isCurrent = tier === target;
    const busy = status === "upgrading";
    if (isCurrent) {
      return (
        <p className="mt-3 rounded-xl border border-border bg-surface-raised py-2.5 text-center text-xs font-semibold text-muted-foreground">
          Your current plan
        </p>
      );
    }
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => startUpgrade(target)}
        className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold disabled:opacity-70 ${
          target === "premium_plus"
            ? "bg-ai text-background"
            : "bg-forge text-primary-foreground shadow-forge"
        }`}
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {busy
          ? "Starting checkout…"
          : `Upgrade to ${TIER_LABEL[target]} · ${
              target === "premium" ? PLANS.premium.priceLabel : PLANS.premium_plus.priceLabel
            }`}
      </button>
    );
  }

  function StatusStrip() {
    if (status === "none") return null;
    const tone =
      status === "failed"
        ? "border-destructive/40 text-destructive"
        : status === "upgrading"
          ? "border-primary/40 text-primary"
          : "border-border text-muted-foreground";
    return (
      <div className="px-4 pt-3">
        <p className={`flex items-center gap-2 rounded-xl border bg-surface px-3 py-2 text-[11px] ${tone}`}>
          {status === "upgrading" ? (
            <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
          ) : status === "failed" ? (
            <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          ) : (
            <Info className="size-3.5 shrink-0" aria-hidden />
          )}
          {STATUS_LABEL[status]}
        </p>
      </div>
    );
  }

  function PlanArea() {
    return (
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2">
          <Settings2 className="size-4 text-primary" aria-hidden />
          <h2 className="text-sm font-bold">Your plan</h2>
        </div>
        <dl className="mt-3 space-y-2 text-[11px]">
          <Row label="Current plan" value={TIER_LABEL[tier]} />
          <Row
            label="Plan price"
            value={
              tier === "free"
                ? "₹0"
                : tier === "premium"
                  ? PLANS.premium.priceLabel
                  : `${PLANS.premium_plus.priceLabel} (was ${PLANS.premium_plus.originalPriceLabel})`
            }
          />
          <Row label="Status" value={STATUS_LABEL[status]} />
          <Row
            label="Available upgrade"
            value={
              tier === "premium_plus"
                ? "You're on the top tier"
                : tier === "premium"
                  ? `Premium+ · ${PLANS.premium_plus.priceLabel}`
                  : `Premium ₹129 or Premium+ ₹379`
            }
          />
          <Row
            label="Billing"
            value={paymentsConnected ? "Managed by your store account" : "Not connected yet"}
          />
        </dl>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={restorePurchase}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-raised py-2.5 text-[11px] font-semibold"
          >
            <RefreshCw className="size-3.5" aria-hidden /> Restore purchase
          </button>
          <button
            type="button"
            onClick={status === "cancelled" ? resumeSubscription : cancelSubscription}
            className="rounded-xl border border-border bg-surface-raised py-2.5 text-[11px] font-semibold"
          >
            {status === "cancelled" ? "Resume subscription" : "Manage / cancel"}
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-dashed border-border p-3">
          <p className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
            Preview tiers (local only, no purchase)
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["free", "premium", "premium_plus"] as Tier[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => previewTier(t)}
                aria-pressed={tier === t}
                className={`rounded-lg px-2 py-2 text-[10px] font-semibold ${
                  tier === t
                    ? "border border-primary bg-primary/15 text-primary"
                    : "border border-border bg-surface text-muted-foreground"
                }`}
              >
                {TIER_LABEL[t]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            Use this to check how the Premium and Premium+ interface looks. It never counts as a
            confirmed subscription.
          </p>
        </div>

        <Link to="/projects" className="mt-3 block text-[11px] text-primary">
          Manage your projects and media →
        </Link>
      </div>
    );
  }
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

function CurrentPill() {
  return (
    <span className="rounded-full bg-lime/15 px-2 py-0.5 text-[10px] font-bold text-lime">
      CURRENT
    </span>
  );
}

function Cell({ on, accent }: { on: boolean; accent?: "primary" | "teal" }) {
  return (
    <span className="grid w-9 place-items-center">
      {on ? (
        <Check
          className={`size-4 ${accent === "teal" ? "text-teal" : accent === "primary" ? "text-primary" : "text-lime"}`}
          aria-label="Included"
        />
      ) : (
        <Minus className="size-3.5 text-muted-foreground/60" aria-label="Not included" />
      )}
    </span>
  );
}
