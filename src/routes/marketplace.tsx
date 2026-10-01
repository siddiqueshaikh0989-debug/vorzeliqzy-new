import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Store,
  Search,
  Layers,
  Sparkles,
  SlidersHorizontal,
  Package,
  ShoppingBag,
  Plus,
  ChevronRight,
  ArrowUpDown,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useMarketplace } from "@/lib/marketplace/context";
import { MARKETPLACE_PRODUCT_TYPES, type MarketplaceProductType } from "@/lib/marketplace/types";
import { formatINR } from "@/lib/marketplace/fees";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
      { title: "Marketplace — Templates, Effects, Presets & Assets | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Discover creator-made templates, effects, presets and assets for Vorzeliqzy. Buy once, own forever.",
      },
    ],
  }),
  component: MarketplaceScreen,
});

type SortKey = "newest" | "price_asc" | "price_desc" | "title";

const typeLabels: Record<MarketplaceProductType, string> = {
  templates: "Templates",
  effects: "Effects",
  presets: "Presets",
  assets: "Assets",
};

function ProductCard({
  listing,
  owned,
}: {
  listing: {
    id: string;
    title: string;
    type: MarketplaceProductType;
    price: number;
    preview: { gradient: string; icon: string };
    availability: string;
    state: string;
    sellerId: string;
  };
  owned: boolean;
}) {
  return (
    <Link
      to="/marketplace/$productId"
      params={{ productId: listing.id }}
      className="vz-card block overflow-hidden active:opacity-90"
      aria-label={`${listing.title}, ${typeLabels[listing.type]}, ${listing.price === 0 ? "Free" : formatINR(listing.price)}${owned ? ", owned" : ""}`}
    >
      <div className="relative h-28 w-full" style={{ background: listing.preview.gradient || "linear-gradient(135deg, oklch(0.25 0.03 265), oklch(0.18 0.02 265))" }}>
        <span className="absolute inset-0 grid place-items-center text-3xl" aria-hidden>
          {listing.preview.icon || "📦"}
        </span>
        <span className="absolute top-2 right-2 rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
          {listing.price === 0 ? "FREE" : formatINR(listing.price)}
        </span>
        {owned && (
          <span className="absolute top-2 left-2 rounded-md bg-teal/90 px-1.5 py-0.5 text-[10px] font-bold text-white">
            OWNED
          </span>
        )}
      </div>
      <div className="p-2.5">
        <p className="truncate text-sm font-semibold">{listing.title}</p>
        <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
          <span>{typeLabels[listing.type]}</span>
          <span className="ml-auto flex items-center gap-1">
            <Sparkles className="size-3" aria-hidden />
            Creator
          </span>
        </div>
        {listing.availability !== "available" && (
          <p className="mt-1 text-[10px] font-semibold text-amber-400/80">Unavailable</p>
        )}
      </div>
    </Link>
  );
}

function MarketplaceScreen() {
  const { listings, isOwned } = useMarketplace();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<MarketplaceProductType | "all">("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [availableOnly, setAvailableOnly] = useState(true);

  const publicListings = useMemo(() => {
    let list = listings.filter((l) => l.state === "published");
    if (availableOnly) list = list.filter((l) => l.availability === "available");
    if (type !== "all") list = list.filter((l) => l.type === type);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          l.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }
    const sorted = [...list];
    switch (sort) {
      case "price_asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "title":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    }
    return sorted;
  }, [listings, query, type, sort, availableOnly]);

  const featured = useMemo(
    () => publicListings.filter((l) => l.price === 0).slice(0, 4),
    [publicListings],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: publicListings.length };
    for (const t of MARKETPLACE_PRODUCT_TYPES) {
      c[t] = publicListings.filter((l) => l.type === t).length;
    }
    return c;
  }, [publicListings]);

  return (
    <AppShell>
      <ScreenHeader
        title="Marketplace"
        subtitle="Creator-made templates, effects & more"
        action={<Store className="mt-2 size-5 text-gold" aria-hidden />}
      />

      {/* Quick actions */}
      <div className="mb-3 grid grid-cols-2 gap-2 px-4">
        <Link
          to="/marketplace/library"
          className="vz-card flex items-center gap-2.5 p-3 active:scale-[0.98] transition-transform"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-surface-raised">
            <ShoppingBag className="size-4 text-teal" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold">Purchased</span>
            <span className="block text-[10px] text-muted-foreground">Your owned products</span>
          </span>
        </Link>
        <Link
          to="/marketplace/sell"
          className="vz-card flex items-center gap-2.5 p-3 active:scale-[0.98] transition-transform"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-surface-raised">
            <Plus className="size-4 text-gold" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold">Sell</span>
            <span className="block text-[10px] text-muted-foreground">Create a listing</span>
          </span>
        </Link>
      </div>

      {/* Search */}
      <div className="px-4 pb-2">
        <label className="flex items-center gap-2 rounded-xl border border-border/40 bg-surface px-3 py-2">
          <Search className="size-4 shrink-0 text-muted-foreground/40" aria-hidden />
          <span className="sr-only">Search marketplace</span>
          <input
            type="text"
            placeholder="Search products, tags…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/40 outline-none"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="text-[10px] text-muted-foreground/50">
              Clear
            </button>
          )}
        </label>
      </div>

      {/* Category chips */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2" role="group" aria-label="Product categories">
        <button
          type="button"
          onClick={() => setType("all")}
          aria-pressed={type === "all"}
          className={
            type === "all"
              ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
              : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted-foreground"
          }
        >
          All ({counts["all"] ?? 0})
        </button>
        {MARKETPLACE_PRODUCT_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            aria-pressed={type === t}
            className={
              type === t
                ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted-foreground"
            }
          >
            {typeLabels[t]} ({counts[t] ?? 0})
          </button>
        ))}
      </div>

      {/* Filters row */}
      <div className="mb-3 flex items-center gap-2 px-4">
        <button
          type="button"
          onClick={() => setAvailableOnly(!availableOnly)}
          aria-pressed={availableOnly}
          className={
            availableOnly
              ? "flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal/10 px-3 py-1.5 text-[11px] font-semibold text-teal"
              : "flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-muted-foreground"
          }
        >
          <SlidersHorizontal className="size-3" aria-hidden /> Available only
        </button>
        <button
          type="button"
          onClick={() => {
            const order: SortKey[] = ["newest", "price_asc", "price_desc", "title"];
            const next = order[order.indexOf(sort) + 1] ?? order[0];
            if (next) setSort(next);
          }}
          className="flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-muted-foreground"
        >
          <ArrowUpDown className="size-3" aria-hidden />
          {sort === "newest" && "Newest"}
          {sort === "price_asc" && "Price ↑"}
          {sort === "price_desc" && "Price ↓"}
          {sort === "title" && "A–Z"}
        </button>
      </div>

      {/* Featured (free products) */}
      {type === "all" && !query && featured.length > 0 && (
        <section className="px-4 pb-4">
          <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Free this week
          </h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {featured.map((l) => (
              <div key={l.id} className="w-40 shrink-0">
                <ProductCard listing={l} owned={isOwned(l.id)} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Product grid */}
      <section className="px-4 pb-6">
        {publicListings.length > 0 ? (
          <>
            <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              All products ({publicListings.length})
            </h2>
            <ul className="grid grid-cols-2 gap-3">
              {publicListings.map((l) => (
                <li key={l.id}>
                  <ProductCard listing={l} owned={isOwned(l.id)} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          /* ── Honest empty state (no fake products, brief §4/§23) ── */
          <div className="vz-card px-6 py-10 text-center">
            <Layers className="mx-auto mb-2 size-8 text-muted-foreground/20" aria-hidden />
            {listings.length === 0 ? (
              <>
                <p className="text-sm font-semibold">The marketplace is just getting started</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  No products have been published yet. Creators can publish templates, effects,
                  presets and assets from the Sell tab — listings appear here instantly.
                </p>
                <Link to="/marketplace/sell" className="vz-btn-gold mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-[11px]">
                  <Plus className="size-3" /> Create the first listing
                </Link>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold">Nothing matches your search</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Try different keywords, or clear the category filter.
                </p>
              </>
            )}
          </div>
        )}
      </section>

      {/* Platform note */}
      <section className="px-4 pb-6">
        <div className="vz-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Package className="size-4 text-teal" aria-hidden /> How selling works
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            Publishing a listing is free. When a product sells, Vorzeliqzy applies a{" "}
            <span className="font-semibold text-foreground">0.7% platform fee</span> and the rest
            goes to the creator. Checkout isn't connected yet, so no purchases can complete today.
          </p>
          <Link
            to="/marketplace/sell"
            className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-primary"
          >
            Seller dashboard <ChevronRight className="size-3" aria-hidden />
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
