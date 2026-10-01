import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, Ban, CheckCircle2, ExternalLink, Package, ShoppingBag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useMarketplace } from "@/lib/marketplace/context";
import { resolveImportTarget } from "@/lib/marketplace/store";

export const Route = createFileRoute("/marketplace/library")({
  head: () => ({
    meta: [
      { title: "Purchased Library — Vorzeliqzy Marketplace" },
      { name: "description", content: "Products you own on Vorzeliqzy Marketplace." },
    ],
  }),
  component: PurchasedLibrary,
});

function PurchasedLibrary() {
  const { ownership, listings } = useMarketplace();
  const [notice, setNotice] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      ownership.map((o) => {
        const listing = listings.find((l) => l.id === o.productId);
        return { ownership: o, listing };
      }),
    [ownership, listings],
  );

  return (
    <AppShell>
      <div className="vz-page-enter">
        <header className="flex items-start justify-between gap-3 px-4 pb-4 pt-6 safe-top">
          <div>
            <Link
              to="/marketplace"
              className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden /> Marketplace
            </Link>
            <h1 className="font-display text-2xl font-bold tracking-tight">Purchased</h1>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Products you own — saved on this device
            </p>
          </div>
          <span className="grid size-10 place-items-center rounded-xl bg-teal/10">
            <ShoppingBag className="size-5 text-teal" aria-hidden />
          </span>
        </header>

        {notice && (
          <div className="mx-4 mb-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400/90">
              <Ban className="size-3.5" aria-hidden /> Can't open this product
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{notice}</p>
          </div>
        )}

        {rows.length === 0 ? (
          <section className="px-4">
            <div className="vz-card px-6 py-10 text-center">
              <Package className="mx-auto mb-2 size-8 text-muted-foreground/20" aria-hidden />
              <p className="text-sm font-semibold">No purchases yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                When you buy a marketplace product, it appears here permanently — including the
                version you bought. Marketplace purchases are separate from Premium/Premium+
                subscription features.
              </p>
              <Link to="/marketplace" className="vz-btn-gold mt-4 inline-flex px-4 py-2 text-[11px]">
                Browse Marketplace
              </Link>
            </div>
          </section>
        ) : (
          <section className="space-y-2 px-4 pb-6">
            {rows.map(({ ownership: o, listing }) => {
              const target = listing ? resolveImportTarget(listing) : null;
              return (
                <div key={o.id} className="vz-card p-3">
                  <div className="flex items-start gap-3">
                    <span
                      className="grid size-11 shrink-0 place-items-center rounded-xl text-xl"
                      style={{ background: listing?.preview.gradient || "oklch(0.2 0.02 265)" }}
                      aria-hidden
                    >
                      {listing?.preview.icon || "📦"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold">
                          {listing?.title ?? o.productTitle}
                        </p>
                        <span className="rounded-md bg-surface-raised px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">
                          v{o.productVersion}
                        </span>
                        {!listing && (
                          <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-400">
                            LISTING REMOVED
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        Purchased {new Date(o.purchasedAt).toLocaleDateString()} ·{" "}
                        <CheckCircle2 className="inline size-3 text-teal" aria-hidden /> active
                        license
                      </p>
                    </div>
                  </div>

                  {listing && target?.kind === "editor-template" && (
                    <Link
                      to="/edit"
                      search={{ template: target.templateId }}
                      className="vz-btn-gold mt-2.5 flex items-center justify-center gap-1.5 px-3 py-2 text-[11px]"
                    >
                      <ExternalLink className="size-3" aria-hidden /> Use in Video Studio
                    </Link>
                  )}
                  {listing && target?.kind === "editor-effect" && (
                    <Link
                      to="/edit"
                      className="vz-btn-gold mt-2.5 flex items-center justify-center gap-1.5 px-3 py-2 text-[11px]"
                    >
                      <ExternalLink className="size-3" aria-hidden /> Use in Video Studio
                    </Link>
                  )}
                  {listing && target?.kind === "unavailable" && (
                    <button
                      type="button"
                      onClick={() => setNotice(target.reason)}
                      className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] font-semibold text-amber-400/90"
                    >
                      <Ban className="size-3" aria-hidden /> Import not available yet
                    </button>
                  )}
                  {!listing && (
                    <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                      The seller removed this listing, but your ownership record — including the
                      version you purchased — is preserved here.
                    </p>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>
    </AppShell>
  );
}
