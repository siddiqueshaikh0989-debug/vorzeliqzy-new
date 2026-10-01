import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Package,
  PlusCircle,
  Store,
  Trash2,
  TrendingUp,
  TriangleAlert,
  UploadCloud,
  Undo2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useMarketplace } from "@/lib/marketplace/context";
import { formatINR, PLATFORM_FEE_RATE } from "@/lib/marketplace/fees";
import {
  createListing,
  deleteListing,
  publishListing,
  unpublishListing,
  updateListing,
} from "@/lib/marketplace/store";
import { validateForPublish } from "@/lib/marketplace/validation";
import {
  MARKETPLACE_PRODUCT_TYPES,
  type MarketplaceListing,
  type MarketplaceProductType,
  type ListingPayload,
} from "@/lib/marketplace/types";
import { TEMPLATE_REGISTRY, getTemplate } from "@/components/editor/template-registry";
import { EFFECT_REGISTRY, getEffect } from "@/components/editor/effect-registry";

export const Route = createFileRoute("/marketplace/sell")({
  head: () => ({
    meta: [
      { title: "Seller Dashboard — Vorzeliqzy Marketplace" },
      { name: "description", content: "Create, publish and manage your marketplace listings." },
    ],
  }),
  component: SellerDashboard,
});

type Mode = { kind: "list" } | { kind: "edit"; listing: MarketplaceListing | null };

const priceOptions = [
  { label: "Free", minor: 0 },
  { label: "₹49", minor: 4900 },
  { label: "₹99", minor: 9900 },
  { label: "₹149", minor: 14900 },
  { label: "₹299", minor: 29900 },
  { label: "₹499", minor: 49900 },
];

const iconOptions = ["🎬", "✨", "🎨", "🎵", "📦", "🖼️", "⚡", "🌈"];

function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: ReactNode;
  error?: string | null | undefined;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-semibold text-muted-foreground">{label}</label>
      {children}
      {error && <p className="text-[10px] font-semibold text-rose-400">{error}</p>}
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary/50";

function ListingEditor({
  listing,
  onDone,
}: {
  listing: MarketplaceListing | null;
  onDone: () => void;
}) {
  const { identity, reload } = useMarketplace();
  const [type, setType] = useState<MarketplaceProductType>(listing?.type ?? "templates");
  const [title, setTitle] = useState(listing?.title ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [tagsRaw, setTagsRaw] = useState(listing?.tags.join(", ") ?? "");
  const [priceMinor, setPriceMinor] = useState(listing?.price ?? 0);
  const [icon, setIcon] = useState(listing?.preview.icon || "🎬");
  const [templateId, setTemplateId] = useState(
    listing?.payload.kind === "template" ? listing.payload.templateId : "",
  );
  const [effectId, setEffectId] = useState(
    listing?.payload.kind === "effect" ? listing.payload.effectId : "",
  );
  const [presetName, setPresetName] = useState(
    listing?.payload.kind === "preset" ? listing.payload.name : "",
  );
  const [presetKind, setPresetKind] = useState(
    listing?.payload.kind === "preset" ? listing.payload.presetKind : "color",
  );
  const [assetName, setAssetName] = useState(
    listing?.payload.kind === "asset" ? listing.payload.name : "",
  );
  const [assetMime, setAssetMime] = useState(
    listing?.payload.kind === "asset" ? listing.payload.mimeType : "image/png",
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const payload: ListingPayload = useMemo(() => {
    switch (type) {
      case "templates":
        return { kind: "template", templateId: templateId.trim() };
      case "effects":
        return { kind: "effect", effectId: effectId.trim() };
      case "presets":
        return { kind: "preset", name: presetName.trim(), presetKind: presetKind.trim() || "custom" };
      case "assets":
        return { kind: "asset", name: assetName.trim(), mimeType: assetMime.trim() };
    }
  }, [type, templateId, effectId, presetName, presetKind, assetName, assetMime]);

  const preview = useMemo(
    () => ({
      gradient:
        type === "templates" && getTemplate(templateId.trim())
          ? (getTemplate(templateId.trim())?.thumbnailGradient ?? "")
          : "linear-gradient(135deg, oklch(0.30 0.06 72), oklch(0.22 0.04 265))",
      icon,
    }),
    [type, templateId, icon],
  );

  const draft = useMemo(() => {
    const categoryMap: Record<MarketplaceProductType, string> = {
      templates: "Templates",
      effects: "Effects",
      presets: "Presets",
      assets: "Assets",
    };
    return {
      type,
      title: title.trim(),
      description: description.trim(),
      category: categoryMap[type],
      tags: tagsRaw
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 10),
      price: priceMinor,
      currency: "INR" as const,
      payload,
      preview,
    };
  }, [type, title, description, tagsRaw, priceMinor, payload, preview]);

  const checks = useMemo(
    () =>
      validateForPublish({
        type: draft.type,
        title: draft.title,
        description: draft.description,
        category: draft.category,
        tags: draft.tags,
        price: draft.price,
        currency: draft.currency,
        payload: draft.payload,
        preview: draft.preview,
      }),
    [draft],
  );
  const failedChecks = checks.filter((c) => !c.ok);

  const save = (publish: boolean) => {
    setError(null);
    setSaved(null);

    if (listing) {
      const r = updateListing(listing.id, {
        title: draft.title,
        description: draft.description,
        tags: draft.tags,
        price: draft.price,
        payload: draft.payload,
        preview: draft.preview,
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      if (publish) {
        const p = publishListing(listing.id);
        if (!p.ok) {
          setError(p.error);
          reload();
          return;
        }
        setSaved("Saved and published.");
      } else {
        setSaved("Draft saved. Content changes mark the listing as draft again.");
      }
      reload();
      return;
    }

    const r = createListing({
      sellerId: identity.userId,
      type: draft.type,
      title: draft.title,
      description: draft.description,
      tags: draft.tags,
      price: draft.price,
      currency: draft.currency,
      payload: draft.payload,
      preview: draft.preview,
    });
    if (!r.ok) {
      setError(r.error);
      return;
    }
    if (publish) {
      const p = publishListing(r.listing.id);
      if (!p.ok) {
        setSaved("Draft created — publish it from the dashboard once the marked fields are fixed.");
        reload();
        onDone();
        return;
      }
      setSaved("Created and published.");
    } else {
      setSaved("Draft created.");
    }
    reload();
    // Stay on the editor for brand-new listings? No — return to the list, the
    // banner confirms the save. (Per spec, publish errors surface inline.)
    onDone();
  };

  const del = () => {
    if (!listing) return;
    const r = deleteListing(listing.id);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    reload();
    onDone();
  };

  return (
    <div className="px-4">
      <button
        type="button"
        onClick={onDone}
        className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden /> Back to dashboard
      </button>

      <h2 className="font-display text-lg font-bold">
        {listing ? `Edit: ${listing.title}` : "New listing"}
      </h2>
      {listing && (
        <p className="mt-0.5 text-[10px] text-muted-foreground">
          Content edits save the listing back to draft for re-publishing. v{listing.version} →
          v{listing.version + 1} on save.
        </p>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-rose-400">
            <TriangleAlert className="size-3.5" aria-hidden /> {error}
          </p>
        </div>
      )}
      {saved && (
        <div className="mt-3 rounded-xl border border-teal/30 bg-teal/10 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-teal">
            <CheckCircle2 className="size-3.5" aria-hidden /> {saved}
          </p>
        </div>
      )}

      <div className="mt-4 space-y-3">
        <Field label="Product type" error={failedChecks.find((c) => c.field === "type")?.message}>
          <div className="grid grid-cols-4 gap-1.5">
            {MARKETPLACE_PRODUCT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                disabled={!!listing && listing.type !== t}
                onClick={() => setType(t)}
                aria-pressed={type === t}
                className={
                  type === t
                    ? "rounded-xl border border-gold/40 bg-gold/10 px-2 py-2 text-[10px] font-bold text-gold disabled:opacity-40"
                    : "rounded-xl border border-border bg-surface px-2 py-2 text-[10px] font-medium text-muted-foreground disabled:opacity-40"
                }
              >
                {t.slice(0, 1).toUpperCase() + t.slice(1, -1)}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Title" error={failedChecks.find((c) => c.field === "title")?.message}>
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Neon Nights Grade Pack" maxLength={80} />
        </Field>

        <Field label="Description" error={failedChecks.find((c) => c.field === "description")?.message}>
          <textarea className={`${inputCls} min-h-20`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this product include? What is it good for?" maxLength={2000} />
        </Field>

        <Field label="Tags (comma-separated, max 10)">
          <input className={inputCls} value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} placeholder="cinematic, neon, night" />
        </Field>

        <Field label="Price" error={failedChecks.find((c) => c.field === "price")?.message}>
          <div className="flex flex-wrap gap-1.5">
            {priceOptions.map((p) => (
              <button
                key={p.minor}
                type="button"
                onClick={() => setPriceMinor(p.minor)}
                aria-pressed={priceMinor === p.minor}
                className={
                  priceMinor === p.minor
                    ? "rounded-full border border-gold/40 bg-gold/10 px-3 py-1.5 text-[11px] font-bold text-gold"
                    : "rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-muted-foreground"
                }
              >
                {p.label}
              </button>
            ))}
          </div>
        </Field>

        {/* Payload reference — REAL registry picker for templates/effects */}
        {type === "templates" && (
          <Field label="Template reference (from the template registry)" error={failedChecks.find((c) => c.field === "payload.templateId")?.message}>
            <select className={inputCls} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              <option value="">— Choose a template —</option>
              {TEMPLATE_REGISTRY.map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({t.id})</option>
              ))}
            </select>
          </Field>
        )}
        {type === "effects" && (
          <Field label="Effect reference (from the effect registry)" error={failedChecks.find((c) => c.field === "payload.effectId")?.message}>
            <select className={inputCls} value={effectId} onChange={(e) => setEffectId(e.target.value)}>
              <option value="">— Choose an effect —</option>
              {EFFECT_REGISTRY.map((e) => (
                <option key={e.id} value={e.id}>{e.name} ({e.id})</option>
              ))}
            </select>
          </Field>
        )}
        {type === "presets" && (
          <>
            <Field label="Preset name">
              <input className={inputCls} value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="e.g. Warm Film Look" maxLength={80} />
            </Field>
            <Field label="Preset kind" error={failedChecks.find((c) => c.field === "payload.presetKind")?.message}>
              <select className={inputCls} value={presetKind} onChange={(e) => setPresetKind(e.target.value)}>
                {["color", "effect", "text", "transition", "audio", "animation", "adjustment"].map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </Field>
          </>
        )}
        {type === "assets" && (
          <>
            <Field label="Asset name">
              <input className={inputCls} value={assetName} onChange={(e) => setAssetName(e.target.value)} placeholder="e.g. Grain Overlay Pack" maxLength={120} />
            </Field>
            <Field label="MIME type" error={failedChecks.find((c) => c.field === "payload.mimeType")?.message}>
              <select className={inputCls} value={assetMime} onChange={(e) => setAssetMime(e.target.value)}>
                {["image/png", "image/jpeg", "image/webp", "video/mp4", "audio/mpeg", "audio/wav", "font/ttf"].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </Field>
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-2.5 text-[10px] leading-relaxed text-muted-foreground">
              Asset file delivery isn't wired up in this version — buyers will see an honest
              "import not available" state. List only when you're ready for that.
            </p>
          </>
        )}

        <Field label="Preview icon">
          <div className="flex flex-wrap gap-1.5">
            {iconOptions.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIcon(i)}
                aria-pressed={icon === i}
                aria-label={`Preview icon ${i}`}
                className={
                  icon === i
                    ? "grid size-9 place-items-center rounded-xl border border-gold/40 bg-gold/10 text-lg"
                    : "grid size-9 place-items-center rounded-xl border border-border bg-surface text-lg"
                }
              >
                {i}
              </button>
            ))}
          </div>
        </Field>

        {/* Live preview card */}
        <div>
          <p className="mb-1.5 text-[11px] font-semibold text-muted-foreground">Preview</p>
          <div className="vz-card overflow-hidden">
            <div className="relative h-24" style={{ background: preview.gradient }}>
              <span className="absolute inset-0 grid place-items-center text-3xl" aria-hidden>{icon}</span>
              <span className="absolute top-2 right-2 rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold">
                {priceMinor === 0 ? "FREE" : formatINR(priceMinor)}
              </span>
            </div>
            <div className="p-2.5">
              <p className="truncate text-sm font-semibold">{title || "Untitled product"}</p>
              <p className="text-[10px] text-muted-foreground">{type.slice(0, -1)}</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={() => save(false)} className="flex-1 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-bold">
            Save {listing ? "draft" : "as draft"}
          </button>
          <button
            type="button"
            onClick={() => save(true)}
            disabled={failedChecks.length > 0}
            className="vz-btn-gold flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-40"
          >
            <UploadCloud className="size-3.5" aria-hidden />
            {listing?.state === "published" && !failedChecks.length ? "Update & republish" : "Publish"}
          </button>
        </div>
        {failedChecks.length > 0 && (
          <p className="text-[10px] text-muted-foreground">
            Publishing is disabled until all required fields are valid (listed above in red).
          </p>
        )}

        {listing && (
          <button
            type="button"
            onClick={del}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 px-4 py-2 text-[11px] font-semibold text-rose-400"
          >
            <Trash2 className="size-3.5" aria-hidden />
            {hasCompletedSales(listing.id)
              ? "Retire listing (has sales history)"
              : "Delete listing"}
          </button>
        )}
      </div>
    </div>
  );
}

function hasCompletedSales(productId: string): boolean {
  // Cheap local read; the authoritative check is in store.deleteListing
  try {
    const raw = localStorage.getItem("vz_marketplace.transactions.v1");
    const list = raw ? (JSON.parse(raw) as { productId: string; status: string }[]) : [];
    return list.some((t) => t.productId === productId && t.status === "completed");
  } catch {
    return false;
  }
}

function SellerDashboard() {
  const { identity, listings, sellerStats, reload, updateSellerName } = useMarketplace();
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [tab, setTab] = useState<"all" | "draft" | "published" | "unpublished">("all");

  const myListings = useMemo(
    () => listings.filter((l) => l.sellerId === identity.userId),
    [listings, identity.userId],
  );
  const shown = tab === "all" ? myListings : myListings.filter((l) => l.state === tab);

  if (mode.kind === "edit") {
    return (
      <AppShell>
        <div className="vz-page-enter pb-8 pt-4">
          <ListingEditor listing={mode.listing} onDone={() => setMode({ kind: "list" })} />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="vz-page-enter">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 px-4 pb-4 pt-6 safe-top">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Seller Studio</h1>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Listings, publishing & earnings on this device
            </p>
          </div>
          <span className="grid size-10 place-items-center rounded-xl bg-gold/10">
            <Store className="size-5 text-gold" aria-hidden />
          </span>
        </header>

        {/* Seller identity */}
        <section className="px-4">
          <div className="vz-card p-3.5">
            <label className="text-[11px] font-semibold text-muted-foreground" htmlFor="seller-name">
              Seller name
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="seller-name"
                className={inputCls}
                value={identity.sellerName}
                onChange={(e) => updateSellerName(e.target.value)}
                maxLength={40}
              />
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground/70">
              <TriangleAlert className="mt-0.5 size-3 shrink-0 text-amber-400/70" aria-hidden />
              This identity is stored on this device only. The app has no account system yet —
              when accounts arrive, this ID migrates under your real profile.
            </p>
          </div>
        </section>

        {/* Earnings */}
        <section className="px-4 pt-3">
          <div className="grid grid-cols-3 gap-2">
            <div className="vz-card p-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Sales</p>
              <p className="mt-1 font-display text-xl font-bold">{sellerStats.salesCount}</p>
            </div>
            <div className="vz-card p-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Gross</p>
              <p className="mt-1 font-display text-xl font-bold">{formatINR(sellerStats.grossMinor)}</p>
            </div>
            <div className="vz-card p-3 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Net</p>
              <p className="mt-1 font-display text-xl font-bold text-teal">{formatINR(sellerStats.netMinor)}</p>
            </div>
          </div>
          <p className="mt-2 px-1 text-[10px] leading-relaxed text-muted-foreground">
            Vorzeliqzy keeps a {PLATFORM_FEE_RATE * 100}% platform fee
            {sellerStats.feeMinor > 0 ? ` (${formatINR(sellerStats.feeMinor)} so far)` : ""}. Net =
            gross − fee. Only completed transactions are counted.
          </p>
        </section>

        {/* New listing */}
        <section className="px-4 pt-4">
          <button
            type="button"
            onClick={() => setMode({ kind: "edit", listing: null })}
            className="vz-btn-gold flex w-full items-center justify-center gap-2 px-4 py-3 text-xs font-bold"
          >
            <PlusCircle className="size-4" aria-hidden /> Create new listing
          </button>
        </section>

        {/* Tabs */}
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4 pb-2" role="group" aria-label="Listing states">
          {(["all", "draft", "published", "unpublished"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={
                tab === t
                  ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-semibold capitalize text-primary-foreground"
                  : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-[11px] font-medium capitalize text-muted-foreground"
              }
            >
              {t} ({t === "all" ? myListings.length : myListings.filter((l) => l.state === t).length})
            </button>
          ))}
        </div>

        {/* Listings */}
        <section className="space-y-2 px-4 pb-4">
          {shown.length === 0 ? (
            <div className="vz-card px-6 py-8 text-center">
              <Package className="mx-auto mb-2 size-7 text-muted-foreground/20" aria-hidden />
              {myListings.length === 0 ? (
                <>
                  <p className="text-sm font-semibold">No listings yet</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Create your first draft — it stays private until you publish it.
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Nothing in this state.</p>
              )}
            </div>
          ) : (
            shown.map((l) => {
              const checks = validateForPublish(l);
              const blockers = checks.filter((c) => !c.ok);
              return (
                <div key={l.id} className="vz-card p-3">
                  <div className="flex items-start gap-3">
                    <span
                      className="grid size-11 shrink-0 place-items-center rounded-xl text-xl"
                      style={{ background: l.preview.gradient || "oklch(0.2 0.02 265)" }}
                      aria-hidden
                    >
                      {l.preview.icon || "📦"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold">{l.title}</p>
                        <span
                          className={
                            l.state === "published"
                              ? "rounded-md bg-teal/15 px-1.5 py-0.5 text-[9px] font-bold text-teal"
                              : l.state === "draft"
                                ? "rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-400"
                                : "rounded-md bg-surface-raised px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground"
                          }
                        >
                          {l.state.toUpperCase()}
                        </span>
                        <span className="text-[9px] text-muted-foreground/60">v{l.version}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {l.type.slice(0, -1)} · {l.price === 0 ? "Free" : formatINR(l.price)} ·{" "}
                        {blockers.length > 0
                          ? `${blockers.length} field${blockers.length > 1 ? "s" : ""} need fixing`
                          : "Ready to publish"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMode({ kind: "edit", listing: l })}
                      className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[10px] font-semibold"
                    >
                      Edit
                    </button>
                    {l.state !== "published" && (
                      <button
                        type="button"
                        disabled={blockers.length > 0}
                        onClick={() => {
                          const r = publishListing(l.id);
                          if (!r.ok) return;
                          void reload();
                        }}
                        className="flex items-center gap-1 rounded-lg border border-teal/40 bg-teal/10 px-2.5 py-1.5 text-[10px] font-bold text-teal disabled:opacity-40"
                      >
                        <UploadCloud className="size-3" aria-hidden /> Publish
                      </button>
                    )}
                    {l.state === "published" && (
                      <button
                        type="button"
                        onClick={() => {
                          const r = unpublishListing(l.id);
                          if (!r.ok) return;
                          void reload();
                        }}
                        className="flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-bold text-amber-400"
                      >
                        <Undo2 className="size-3" aria-hidden /> Unpublish
                      </button>
                    )}
                    <Link
                      to="/marketplace/$productId"
                      params={{ productId: l.id }}
                      className="flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[10px] font-semibold"
                    >
                      <Eye className="size-3" aria-hidden /> View
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Transaction history */}
        <section className="px-4 pb-6">
          <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            <TrendingUp className="size-3.5" aria-hidden /> Transaction history
          </h2>
          {sellerStats.transactions.length === 0 ? (
            <div className="vz-card px-6 py-8 text-center">
              <Package className="mx-auto mb-2 size-7 text-muted-foreground/20" aria-hidden />
              <p className="text-sm font-semibold">No sales yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                When someone completes a purchase of one of your products, the gross amount, the
                0.7% platform fee and your net earnings will appear here. Nothing is shown until a
                real completed transaction exists.
              </p>
            </div>
          ) : (
            <div className="vz-card divide-y divide-border/40">
              {sellerStats.transactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      {listings.find((l) => l.id === t.productId)?.title ?? t.productId}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(t.timestamp).toLocaleDateString()} · {t.id}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-bold text-teal">{formatINR(t.sellerNetMinor)}</p>
                    <p className="text-[9px] text-muted-foreground">
                      gross {formatINR(t.grossMinor)} · fee {formatINR(t.platformFeeMinor)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
