import { useCallback, useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { X, Lock, ArrowRight } from "lucide-react";
import { PLANS, TIER_LABEL, usePlan, type Tier } from "@/lib/entitlements";
import { PlanBadge } from "./PlanBadge";

type GatedFeature = { name: string; detail: string; tier: Tier };

/**
 * Keeps premium features visible: tapping one opens a short explainer sheet
 * with an upgrade path, and closing it returns the user exactly where they were.
 */
export function usePremiumGate() {
  const { hasAccess } = usePlan();
  const [locked, setLocked] = useState<GatedFeature | null>(null);

  const gate = useCallback(
    (tier: Tier, feature: { name: string; detail: string }) => {
      if (hasAccess(tier)) return true;
      setLocked({ ...feature, tier });
      return false;
    },
    [hasAccess],
  );

  const sheet: ReactNode = locked ? (
    <UpgradeSheet feature={locked} onClose={() => setLocked(null)} />
  ) : null;

  return { gate, sheet, hasAccess };
}

function UpgradeSheet({ feature, onClose }: { feature: GatedFeature; onClose: () => void }) {
  const location = useLocation();
  const plan = feature.tier === "premium_plus" ? PLANS.premium_plus : PLANS.premium;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" className="absolute inset-0" onClick={onClose} />
      <div className="glass-panel relative mx-auto w-full max-w-lg rounded-t-2xl border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-raised">
              <Lock className="size-4 text-primary" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{feature.name}</p>
              <PlanBadge tier={feature.tier} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade"
            className="rounded-lg bg-surface p-1.5 text-muted-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{feature.detail}</p>

        <div className="mt-3 flex flex-wrap items-baseline gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
          <span className="text-sm font-semibold">{TIER_LABEL[feature.tier]}</span>
          {feature.tier === "premium_plus" ? (
            <span className="text-xs text-muted-foreground line-through">
              {PLANS.premium_plus.originalPriceLabel}
            </span>
          ) : null}

          <span className="font-display text-lg font-bold text-primary">{plan.priceLabel}</span>
          <span className="text-[10px] text-muted-foreground">one-time plan price</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border bg-surface py-3 text-sm font-medium"
          >
            Not now
          </button>
          <Link
            to="/premium"
            search={{ from: location.pathname, feature: feature.name }}
            onClick={onClose}
            className="bg-forge inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground shadow-forge"
          >
            See plans <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          Everything else in Vorzeliqzy stays free and unlocked.
        </p>
      </div>
    </div>
  );
}
