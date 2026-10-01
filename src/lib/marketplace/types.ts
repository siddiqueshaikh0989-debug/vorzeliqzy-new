/**
 * Vorzeliqzy Marketplace — data models
 * ────────────────────────────────────
 * Foundation for creator commerce. Ownership of marketplace products is a
 * SEPARATE concept from Premium/Premium+ subscription entitlements (see
 * src/lib/entitlements.tsx — never grant one from the other automatically).
 *
 * Persistence: localStorage under the `vz_marketplace.*` namespace, mirroring
 * the existing `vz_` prefix convention (project-store.ts).
 */

/* ─── Product types & categories ────────────────────────────────────────── */

export const MARKETPLACE_PRODUCT_TYPES = ["templates", "effects", "presets", "assets"] as const;
export type MarketplaceProductType = (typeof MARKETPLACE_PRODUCT_TYPES)[number];

export const MARKETPLACE_CATEGORIES = [
  "Templates",
  "Effects",
  "Presets",
  "Assets",
] as const;
export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number];

/** Maps a product type to its category label (1:1 by design for v1). */
export function categoryForProductType(t: MarketplaceProductType): MarketplaceCategory {
  const map: Record<MarketplaceProductType, MarketplaceCategory> = {
    templates: "Templates",
    effects: "Effects",
    presets: "Presets",
    assets: "Assets",
  };
  return map[t];
}

/* ─── Publish & availability ────────────────────────────────────────────── */

export type ListingState = "draft" | "published" | "unpublished";
/** Snapshot taken at publish time; listings revert to draft when unpublished. */
export type ListingAvailability = "available" | "unavailable" | "invalid";

/* ─── Listing ───────────────────────────────────────────────────────────── */

/** Payload kinds this foundation understands, each validated separately. */
export type ListingPayload =
  | { kind: "template"; templateId: string }
  | { kind: "effect"; effectId: string }
  | { kind: "preset"; name: string; presetKind: string }
  | { kind: "asset"; name: string; mimeType: string };

export interface MarketplaceListing {
  id: string; // stable product ID: mkt_<base32>
  sellerId: string;
  type: MarketplaceProductType;
  title: string;
  description: string;
  category: MarketplaceCategory;
  tags: string[];
  price: number; // in currency minor units (paise for INR); 0 = free
  currency: "INR";
  payload: ListingPayload;
  preview: {
    /** CSS gradient (template-registry convention) or empty string */
    gradient: string;
    icon: string;
  };
  state: ListingState;
  availability: ListingAvailability;
  version: number; // bumped on every content-affecting update
  createdAt: number;
  updatedAt: number;
  /** Non-null once the listing has been published at least once. */
  publishedAt: number | null;
}

/* ─── Purchase architecture (state machine, no real payments) ───────────── */

export type PurchaseStatus =
  | "pending"
  | "purchased"
  | "failed"
  | "cancelled"
  | "already_owned"
  | "unavailable";

export interface PurchaseRequest {
  productId: string;
  buyerId: string;
  priceMinor: number; // snapshot at request time
  currency: "INR";
  /** Client-generated request ID for idempotency; never presented as a transaction ID. */
  requestId: string;
  status: PurchaseStatus;
  createdAt: number;
  resolvedAt: number | null;
  /** Set only when status === "purchased"; references the real record. */
  transactionId: string | null;
  failureReason: string | null;
}

/* ─── Ownership ─────────────────────────────────────────────────────────── */

export interface MarketplaceOwnership {
  /** Ownership record ID (own id-space, not the transaction ID). */
  id: string;
  userId: string;
  productId: string;
  transactionId: string;
  purchasedAt: number;
  /** Product version captured at purchase time — survives product updates. */
  productVersion: number;
  productTitle: string; // denormalized copy; survives title edits/unpublish
  accessStatus: "active";
}

/* ─── Seller accounting ─────────────────────────────────────────────────── */

export type TransactionStatus = "completed" | "pending" | "failed" | "refunded";

export interface MarketplaceTransaction {
  id: string; // txn_<base32>
  productId: string;
  buyerId: string;
  sellerId: string;
  grossMinor: number;
  platformFeeMinor: number; // exactly 0.7% of gross, deterministic rounding
  sellerNetMinor: number;
  currency: "INR";
  timestamp: number;
  status: TransactionStatus;
  /** Product version at transaction time. */
  productVersion: number;
}

/* ─── Local identity ────────────────────────────────────────────────────── */

/**
 * The app has no account system. Marketplace identity is a device-local
 * seller/buyer ID, honestly labeled as such everywhere in the UI. When a real
 * account layer lands (future phase), this ID becomes a migration key.
 */
export interface MarketplaceIdentity {
  userId: string;
  sellerName: string;
  createdAt: number;
}

/* ─── Storage keys ──────────────────────────────────────────────────────── */

export const MARKETPLACE_STORAGE_KEYS = {
  identity: "vz_marketplace.identity.v1",
  listings: "vz_marketplace.listings.v1",
  ownership: "vz_marketplace.ownership.v1",
  transactions: "vz_marketplace.transactions.v1",
  purchases: "vz_marketplace.purchases.v1",
} as const;
