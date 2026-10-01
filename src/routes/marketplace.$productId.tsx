import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  ShieldCheck,
  Tag,
  TriangleAlert,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useMarketplace } from "@/lib/marketplace/context";
import { formatINR } from "@/lib/marketplace/fees";
import { attemptPurchase, resolveImportTarget } from "@/lib/marketplace/store";
import type { MarketplaceListing } from "@/lib/marketplace/types";

export const Route = createFileRoute("/marketplace/$productId")({
  head: () => ({
    meta: [{ title: "Product — Vorzeliqzy Marketplace" }],
  }),
  component: ProductDetail,
});

const typeLabels = {
  templates: "Template",
  effects: "Effect",
  presets: "Preset",
  assets: "Asset",
} as const;

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="shrink-0 text-[11px] text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-right text-xs font-medium">{value}</span>
    </div>
  );
}

function ProductDetail() {
  const { productId } = Route.useParams();
  const { listings, isOwned, identity, reload } = useMarketplace();
  const listing = useMemo(() => listings.find((l) => l.id === productId), [listings, productId]);

  const [purchaseState, setPurchaseState] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "error"; message: string } | { kind: "done"; message: string }
  >({ kind: "idle" });

  const owned = listing ? isOwned(listing.id) : false;
  const isSeller = listing ? listing.sellerId === identity.userId : false;

  const importTarget = useMemo(
    () => (listing && owned ? resolveImportTarget(listing) : null),
    [listing, owned],
  );

  /* ── Product not found / invalid ── */
  if (!listing) {
    return (
      <AppShell>
        <div className="vz-card mx-4 mt-6 px-6 py-10 text-center">
          <TriangleAlert className="mx-auto mb-2 size-8 text-amber-400/50" aria-hidden />
          <p className="text-sm font-semibold">Product unavailable</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            This listing doesn't exist, was removed, or the link is invalid.
          </p>
          <Link to="/marketplace" className="vz-btn-gold mt-4 inline-flex px-4 py-2 text-[11px]">
            <ArrowLeft className="mr-1 size-3" /> Back to Marketplace
          </Link>
        </div>
      </AppShell>
    );
  }

  const stateLabel =
    listing.state === "published"
      ? "Published"
      : listing.state === "draft"
        ? "Draft"
        : "Unpublished";

  const available = listing.state === "published" && listing.availability === "available";

  const startPurchase = () => {
    setPurchaseState({ kind: "busy" });
    // Defer so the busy state paints before the synchronous store call
    setTimeout(() => {
      const outcome = attemptPurchase(identity.userId, listing.id);
      reload();
      if (outcome.status === "purchased") {
        setPurchaseState({ kind: "done", message: outcome.message });
      } else if (outcome.status === "already_owned") {
        setPurchaseState({ kind: "done", message: outcome.message });
      } else {
        setPurchaseState({ kind: "error", message: outcome.message });
      }
    }, 30);
  };

  return (
    <AppShell>
      <div className="px-4 pt-6">
        <Link
          to="/marketplace"
          className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Marketplace
        </Link>

        {/* Preview */}
        <div
          className="relative h-44 w-full overflow-hidden rounded-2xl border border-border/40"
          style={{ background: listing.preview.gradient || "linear-gradient(135deg, oklch(0.25 0.03 265), oklch(0.18 0.02 265))" }}
        >
          <span className="absolute inset-0 grid place-items-center text-6xl" aria-hidden>
            {listing.preview.icon || "📦"}
          </span>
          <span className="absolute top-3 right-3 rounded-md bg-background/80 px-2 py-1 text-xs font-bold backdrop-blur-sm">
            {listing.price === 0 ? "FREE" : formatINR(listing.price)}
          </span>
          {owned && (
            <span className="absolute top-3 left-3 rounded-md bg-teal/90 px-2 py-1 text-[10px] font-bold text-white">
              OWNED
            </span>
          )}
          {!available && !owned && (
            <span className="absolute top-3 left-3 rounded-md bg-amber-500/90 px-2 py-1 text-[10px] font-bold text-white">
              {listing.state === "draft" ? "DRAFT" : "UNAVAILABLE"}
            </span>
          )}
        </div>

        {/* Title block */}
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl font-bold tracking-tight">{listing.title}</h1>
            <span className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {typeLabels[listing.type]}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <BadgeCheck className="size-3.5 text-teal" aria-hidden />
            Seller <span className="font-semibold text-foreground">{listing.sellerId === identity.userId ? "You" : listing.sellerId.slice(0, 12) + "…"}</span>
            · v{listing.version}
          </p>
        </div>

        {/* Description */}
        <p className="mt-3 text-[13px] leading-relaxed text-foreground/90">{listing.description}</p>

        {/* Tags */}
        {listing.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {listing.tags.map((t) => (
              <span key={t} className="flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] text-muted-foreground">
                <Tag className="size-2.5" aria-hidden /> {t}
              </span>
            ))}
          </div>
        )}

        {/* Meta */}
        <div className="vz-card mt-4 divide-y divide-border/40 p-3">
          <DetailRow label="Category" value={listing.category} />
          <DetailRow label="Type" value={typeLabels[listing.type]} />
          <DetailRow label="Status" value={stateLabel} />
          <DetailRow label="Availability" value={listing.availability} />
          <DetailRow label="Version" value={`v${listing.version}`} />
          <DetailRow label="Updated" value={new Date(listing.updatedAt).toLocaleDateString()} />
          <DetailRow label="Price" value={listing.price === 0 ? "Free" : formatINR(listing.price)} />
        </div>

        {/* ── Ownership / purchase / use section ── */}
        <section className="vz-card mt-4 p-4">
          {owned ? (
            <>
              <p className="flex items-center gap-2 text-sm font-bold text-teal">
                <CheckCircle2 className="size-4" aria-hidden /> You own this product
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Purchase recorded and saved on this device. It will still be here after you reload.
              </p>

              {importTarget?.kind === "editor-template" && (
                <>
                  <Link to="/edit" search={{ template: importTarget.templateId }} className="vz-btn-gold mt-3 flex items-center justify-center gap-2 px-4 py-2.5 text-xs">
                    <ExternalLink className="size-3.5" aria-hidden /> Use in Video Studio
                  </Link>
                  <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                    Opens the editor with this template pre-selected. You'll assign your own media
                    to its slots there.
                  </p>
                </>
              )}
              {importTarget?.kind === "editor-effect" && (
                <>
                  <Link to="/edit" className="vz-btn-gold mt-3 flex items-center justify-center gap-2 px-4 py-2.5 text-xs">
                    <ExternalLink className="size-3.5" aria-hidden /> Use in Video Studio
                  </Link>
                  <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                    Apply it from the editor's Effects library (registered effect:{" "}
                    <code className="text-foreground/70">{importTarget.effectId}</code>).
                  </p>
                </>
              )}
              {importTarget?.kind === "unavailable" && (
                <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400/90">
                    <Ban className="size-3.5" aria-hidden /> Import not available yet
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{importTarget.reason}</p>
                </div>
              )}
            </>
          ) : isSeller ? (
            <>
              <p className="text-sm font-bold">This is your listing</p>
              <Link to="/marketplace/sell" className="vz-btn-gold mt-3 inline-flex px-4 py-2 text-[11px]">
                Manage in Seller Dashboard
              </Link>
            </>
          ) : available ? (
            <>
              <p className="text-sm font-bold">
                {listing.price === 0 ? "Get it free" : `Buy for ${formatINR(listing.price)}`}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                One-time purchase. Marketplace products are separate from Premium/Premium+
                subscription features.
              </p>

              {purchaseState.kind === "done" ? (
                <p className="mt-3 flex items-center gap-2 rounded-xl border border-teal/30 bg-teal/10 p-3 text-[11px] font-semibold text-teal">
                  <CheckCircle2 className="size-4" aria-hidden /> {purchaseState.message}
                </p>
              ) : purchaseState.kind === "error" ? (
                <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-rose-400">
                    <TriangleAlert className="size-3.5" aria-hidden /> Purchase couldn't complete
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    {purchaseState.message}
                  </p>
                </div>
              ) : null}

              <button
                type="button"
                onClick={startPurchase}
                disabled={purchaseState.kind === "busy"}
                className="vz-btn-gold mt-3 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs disabled:opacity-50"
              >
                {purchaseState.kind === "busy" ? "Processing…" : "Buy now"}
              </button>
              <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground/70">
                <ShieldCheck className="mt-0.5 size-3 shrink-0" aria-hidden />
                Checkout isn't connected in this version — you won't be charged, and the button
                will say so rather than pretend otherwise.
              </p>
            </>
          ) : (
            /* Unpublished / unavailable / draft states */
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <p className="text-[11px] font-bold text-amber-400/90">
                {listing.state === "draft" ? "This product is a draft" : "This product is currently unavailable"}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {listing.state === "draft"
                  ? "The seller hasn't published it yet. It can't be purchased in this state."
                  : "The seller has unpublished it or it's temporarily unavailable. Ownership records for previous buyers are unaffected."}
              </p>
            </div>
          )}
        </section>

        {/* Trust note */}
        <section className="px-0 pb-6 pt-4">
          <div className="vz-card p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Download className="size-4 text-teal" aria-hidden /> Own it forever
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              Buying a marketplace product grants a permanent license recorded with the product
              version you purchased. Even if the seller later updates or unlists the product, your
              ownership record and the version you bought are preserved.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
