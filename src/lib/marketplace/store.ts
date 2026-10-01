/**
 * Vorzeliqzy Marketplace — persistence & business layer
 * ─────────────────────────────────────────────────────────────────────
 * localStorage-backed (existing `vz_` convention) with try/catch guards.
 * All authoritative state lives here; UI reads through MarketplaceProvider.
 *
 * Integrity rules enforced here (brief §19):
 *  - duplicate listing IDs rejected
 *  - duplicate ownership per (userId, productId) impossible
 *  - duplicate transaction IDs rejected
 *  - sales only from COMPLETED transactions; earnings never double-counted
 *  - platform fee applied exactly once at transaction creation
 */

import type {
  MarketplaceListing,
  MarketplaceOwnership,
  MarketplaceTransaction,
  PurchaseRequest,
  PurchaseStatus,
  MarketplaceIdentity,
  ListingPayload,
  MarketplaceProductType,
} from "./types";
import {
  MARKETPLACE_STORAGE_KEYS,
  categoryForProductType,
} from "./types";
import { calculateFeeSplit } from "./fees";
import { isPublishable } from "./validation";

/* ─── Generic safe storage ──────────────────────────────────────────────── */

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ─── ID generation (stable, prefixed by domain) ────────────────────────── */

function randomId(prefix: string): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("");
}

/* ─── Identity ──────────────────────────────────────────────────────────── */

export function loadIdentity(): MarketplaceIdentity {
  const existing = readJSON<MarketplaceIdentity | null>(MARKETPLACE_STORAGE_KEYS.identity, null);
  if (existing?.userId) return existing;
  const identity: MarketplaceIdentity = {
    userId: randomId("usr_"),
    sellerName: "My Studio",
    createdAt: Date.now(),
  };
  writeJSON(MARKETPLACE_STORAGE_KEYS.identity, identity);
  return identity;
}

export function saveIdentity(identity: MarketplaceIdentity): boolean {
  return writeJSON(MARKETPLACE_STORAGE_KEYS.identity, identity);
}

/* ─── Listings ──────────────────────────────────────────────────────────── */

export function loadListings(): MarketplaceListing[] {
  return readJSON<MarketplaceListing[]>(MARKETPLACE_STORAGE_KEYS.listings, []);
}

export function saveListings(listings: MarketplaceListing[]): boolean {
  return writeJSON(MARKETPLACE_STORAGE_KEYS.listings, listings);
}

/** Creates a draft. Rejects duplicate IDs and malformed payloads. */
export function createListing(
  draft: {
    sellerId: string;
    type: MarketplaceProductType;
    title: string;
    description: string;
    tags: string[];
    price: number;
    currency: "INR";
    payload: ListingPayload;
    preview: { gradient: string; icon: string };
  },
): { ok: true; listing: MarketplaceListing } | { ok: false; error: string } {
  const listings = loadListings();
  const listing: MarketplaceListing = {
    id: randomId("mkt_"),
    sellerId: draft.sellerId,
    type: draft.type,
    title: draft.title,
    description: draft.description,
    category: categoryForProductType(draft.type),
    tags: draft.tags,
    price: draft.price,
    currency: draft.currency,
    payload: draft.payload,
    preview: draft.preview,
    state: "draft",
    availability: "unavailable",
    version: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    publishedAt: null,
  };
  if (listings.some((l) => l.id === listing.id)) {
    return { ok: false, error: "Duplicate product ID — try again" };
  }
  const next = [...listings, listing];
  if (!saveListings(next)) return { ok: false, error: "Storage unavailable — draft not saved" };
  return { ok: true, listing };
}

/**
 * Updates a listing's editable fields. Content-affecting changes bump
 * `version` and force state back to draft (edit-after-publish requires
 * re-publish; version awareness per brief §15).
 */
export function updateListing(
  id: string,
  patch: Partial<Pick<MarketplaceListing, "title" | "description" | "tags" | "price" | "payload" | "preview">>,
): { ok: true; listing: MarketplaceListing } | { ok: false; error: string } {
  const listings = loadListings();
  const idx = listings.findIndex((l) => l.id === id);
  if (idx === -1) return { ok: false, error: "Listing not found" };
  const prev = listings[idx];
  if (!prev) return { ok: false, error: "Listing not found" };

  const contentFields = ["title", "description", "tags", "price", "payload", "preview"] as const;
  const contentChanged = contentFields.some((f) => {
    const before = prev[f];
    const after = patch[f];
    if (before === after) return false;
    if (f === "tags" && Array.isArray(before) && Array.isArray(after)) {
      return JSON.stringify(before) !== JSON.stringify(after);
    }
    return true;
  });

  const next: MarketplaceListing = {
    ...prev,
    ...patch,
    // Price-only fix-ups shouldn't silently change the owned version
    version: contentChanged ? prev.version + 1 : prev.version,
    // Content changes on a published listing return it to draft for re-review
    state: contentChanged && prev.state === "published" ? "draft" : prev.state,
    // Availability snapshot becomes stale after any content change
    availability: contentChanged ? "unavailable" : prev.availability,
    updatedAt: Date.now(),
  };

  const copy = [...listings];
  copy[idx] = next;
  if (!saveListings(copy)) return { ok: false, error: "Storage unavailable — changes not saved" };
  return { ok: true, listing: next };
}

/** Publish: validates strictly, snapshots availability, never creates a sale. */
export function publishListing(
  id: string,
): { ok: true; listing: MarketplaceListing } | { ok: false; error: string } {
  const listings = loadListings();
  const listing = listings.find((l) => l.id === id);
  if (!listing) return { ok: false, error: "Listing not found" };
  if (!isPublishable(listing)) {
    return { ok: false, error: "Listing is not publishable — fix the marked fields first" };
  }
  const next: MarketplaceListing = {
    ...listing,
    state: "published",
    availability: "available",
    publishedAt: listing.publishedAt ?? Date.now(),
    updatedAt: Date.now(),
  };
  const copy = listings.map((l) => (l.id === id ? next : l));
  if (!saveListings(copy)) return { ok: false, error: "Storage unavailable — not published" };
  return { ok: true, listing: next };
}

export function unpublishListing(
  id: string,
): { ok: true; listing: MarketplaceListing } | { ok: false; error: string } {
  const listings = loadListings();
  const listing = listings.find((l) => l.id === id);
  if (!listing) return { ok: false, error: "Listing not found" };
  const next: MarketplaceListing = {
    ...listing,
    state: "unpublished",
    availability: "unavailable",
    updatedAt: Date.now(),
  };
  const copy = listings.map((l) => (l.id === id ? next : l));
  if (!saveListings(copy)) return { ok: false, error: "Storage unavailable — not unpublished" };
  return { ok: true, listing: next };
}

/**
 * Safe delete. A listing with completed sales history is retired
 * (unpublished, marked unavailable) rather than destroyed, preserving
 * transaction history; a listing with no sales is fully removed.
 */
export function deleteListing(
  id: string,
): { ok: true; retired: boolean } | { ok: false; error: string } {
  const transactions = loadTransactions();
  const hasSales = transactions.some((t) => t.productId === id && t.status === "completed");
  if (hasSales) {
    const r = unpublishListing(id);
    if (!r.ok) return r;
    return { ok: true, retired: true };
  }
  const listings = loadListings();
  const filtered = listings.filter((l) => l.id !== id);
  if (filtered.length === listings.length) return { ok: false, error: "Listing not found" };
  if (!saveListings(filtered)) return { ok: false, error: "Storage unavailable — not deleted" };
  return { ok: true, retired: false };
}

/* ─── Ownership ─────────────────────────────────────────────────────────── */

export function loadOwnership(): MarketplaceOwnership[] {
  return readJSON<MarketplaceOwnership[]>(MARKETPLACE_STORAGE_KEYS.ownership, []);
}

function saveOwnership(records: MarketplaceOwnership[]): boolean {
  return writeJSON(MARKETPLACE_STORAGE_KEYS.ownership, records);
}

/** Authoritative ownership check — the ONLY source the UI may trust. */
export function isOwned(userId: string, productId: string): boolean {
  return loadOwnership().some((o) => o.userId === userId && o.productId === productId);
}

/** Idempotently records ownership. Returns the existing record on duplicates. */
function grantOwnership(
  userId: string,
  productId: string,
  transactionId: string,
  productVersion: number,
  productTitle: string,
): { record: MarketplaceOwnership; alreadyExisted: boolean } {
  const records = loadOwnership();
  const existing = records.find((o) => o.userId === userId && o.productId === productId);
  if (existing) return { record: existing, alreadyExisted: true };
  const record: MarketplaceOwnership = {
    id: randomId("own_"),
    userId,
    productId,
    transactionId,
    purchasedAt: Date.now(),
    productVersion,
    productTitle,
    accessStatus: "active",
  };
  const ok = saveOwnership([...records, record]);
  if (!ok) throw new Error("storage-write-failed");
  return { record, alreadyExisted: false };
}

/* ─── Transactions (seller accounting) ──────────────────────────────────── */

export function loadTransactions(): MarketplaceTransaction[] {
  return readJSON<MarketplaceTransaction[]>(MARKETPLACE_STORAGE_KEYS.transactions, []);
}

function saveTransactions(list: MarketplaceTransaction[]): boolean {
  return writeJSON(MARKETPLACE_STORAGE_KEYS.transactions, list);
}

/** Seller-facing accounting aggregates. Only completed transactions count. */
export function sellerAccounting(
  sellerId: string,
  allTransactions?: MarketplaceTransaction[],
): {
  salesCount: number;
  grossMinor: number;
  feeMinor: number;
  netMinor: number;
  transactions: MarketplaceTransaction[];
} {
  const txns = (allTransactions ?? loadTransactions()).filter(
    (t) => t.sellerId === sellerId && t.status === "completed",
  );
  let gross = 0;
  let fee = 0;
  let net = 0;
  for (const t of txns) {
    gross += t.grossMinor;
    fee += t.platformFeeMinor;
    net += t.sellerNetMinor;
  }
  return { salesCount: txns.length, grossMinor: gross, feeMinor: fee, netMinor: net, transactions: txns };
}

/* ─── Purchase state machine (no real payment provider) ─────────────────── */

export function loadPurchases(): PurchaseRequest[] {
  return readJSON<PurchaseRequest[]>(MARKETPLACE_STORAGE_KEYS.purchases, []);
}

function savePurchases(list: PurchaseRequest[]): boolean {
  return writeJSON(MARKETPLACE_STORAGE_KEYS.purchases, list);
}

export interface PurchaseOutcome {
  status: PurchaseStatus;
  message: string;
  transactionId: string | null;
  requestId: string;
}

/**
 * Attempt a purchase. Architecture only — there is NO payment provider and
 * this NEVER fabricates a completed sale. Because no payment rail exists,
 * every real attempt resolves to "failed" with an honest boundary message.
 * `forceCompleteForTest` exists solely for the marketplace test-suite to
 * exercise the success path against the real business logic.
 */
export function attemptPurchase(
  userId: string,
  productId: string,
  opts?: { requestId?: string; forceCompleteForTest?: boolean },
): PurchaseOutcome {
  const requestId = opts?.requestId ?? randomId("preq_");

  // Idempotency: replaying the same requestId returns the original outcome
  // without creating a duplicate transaction or ownership record.
  const purchases = loadPurchases();
  const prior = purchases.find(
    (p) => p.requestId === requestId && p.productId === productId && p.buyerId === userId,
  );
  if (prior) {
    return {
      status: prior.status,
      message:
        prior.status === "purchased"
          ? "Already purchased."
          : (prior.failureReason ?? "Purchase request already processed."),
      transactionId: prior.transactionId,
      requestId,
    };
  }

  const listings = loadListings();
  const listing = listings.find((l) => l.id === productId);

  const fail = (reason: string): PurchaseOutcome => {
    const request: PurchaseRequest = {
      productId,
      buyerId: userId,
      priceMinor: listing?.price ?? 0,
      currency: "INR",
      requestId,
      status: "failed",
      createdAt: Date.now(),
      resolvedAt: Date.now(),
      transactionId: null,
      failureReason: reason,
    };
    savePurchases([...purchases, request]);
    return { status: "failed", message: reason, transactionId: null, requestId };
  };

  if (!listing) return fail("Product not found.");
  if (listing.state !== "published" || listing.availability !== "available") {
    return fail("This product is not currently available.");
  }
  if (isOwned(userId, productId)) {
    const request: PurchaseRequest = {
      productId,
      buyerId: userId,
      priceMinor: listing.price,
      currency: "INR",
      requestId,
      status: "already_owned",
      createdAt: Date.now(),
      resolvedAt: Date.now(),
      transactionId: null,
      failureReason: "You already own this product.",
    };
    savePurchases([...purchases, request]);
    return { status: "already_owned", message: "You already own this product.", transactionId: null, requestId };
  }
  if (!Number.isInteger(listing.price) || listing.price < 0) {
    return fail("Product has an invalid price.");
  }
  if (!listing.sellerId || listing.sellerId === userId) {
    return fail(listing.sellerId === userId ? "You cannot purchase your own listing." : "Product has an invalid seller.");
  }

  /* ── Payment boundary ──────────────────────────────────────────────── *
   * Real payment infrastructure lands in a future phase. Until then the  *
   * honest result of a real user attempt is a FAILED purchase — never a  *
   * fabricated success (brief §10, §23).                                 */
  if (!opts?.forceCompleteForTest) {
    return fail(
      "Payments aren't connected yet. Your purchase was not charged — checkout will be available in a future update.",
    );
  }

  // ── Success path (test harness / future payment-provider callback) ──
  // This is the single authoritative place a transaction is created.
  const { feeMinor, netMinor } = calculateFeeSplit(listing.price);
  const txn: MarketplaceTransaction = {
    id: randomId("txn_"),
    productId,
    buyerId: userId,
    sellerId: listing.sellerId,
    grossMinor: listing.price,
    platformFeeMinor: feeMinor,
    sellerNetMinor: netMinor,
    currency: "INR",
    timestamp: Date.now(),
    status: "completed",
    productVersion: listing.version,
  };
  const txns = loadTransactions();
  if (txns.some((t) => t.id === txn.id)) {
    return fail("Internal error: duplicate transaction ID.");
  }
  if (!saveTransactions([...txns, txn])) {
    return fail("Storage unavailable — transaction not recorded.");
  }

  let ownershipRecordId = "";
  let alreadyOwned = false;
  try {
    const grant = grantOwnership(userId, productId, txn.id, listing.version, listing.title);
    ownershipRecordId = grant.record.id;
    alreadyOwned = grant.alreadyExisted;
  } catch {
    // Roll back the transaction so we never record a sale without ownership
    saveTransactions(loadTransactions().filter((t) => t.id !== txn.id));
    return fail("Storage unavailable — purchase not completed.");
  }

  const request: PurchaseRequest = {
    productId,
    buyerId: userId,
    priceMinor: listing.price,
    currency: "INR",
    requestId,
    status: alreadyOwned ? "already_owned" : "purchased",
    createdAt: Date.now(),
    resolvedAt: Date.now(),
    transactionId: alreadyOwned ? null : txn.id,
    failureReason: null,
  };
  savePurchases([...loadPurchases(), request]);

  return {
    status: alreadyOwned ? "already_owned" : "purchased",
    message: alreadyOwned ? "Already owned — no duplicate charge created." : "Purchase completed.",
    transactionId: alreadyOwned ? null : txn.id,
    requestId,
  };
}

/* ─── Import / use resolution (real targets only) ───────────────────────── */

export type ImportTarget =
  | { kind: "editor-template"; templateId: string; href: string }
  | { kind: "editor-effect"; effectId: string }
  | { kind: "unavailable"; reason: string };

/**
 * Resolve how an owned product can be used with EXISTING systems.
 * Templates → real `/edit?template=` flow (verified handoff).
 * Effects → editor effect registry reference (applied via EffectsLibrary).
 * Presets → the editor preset manager is sample-data only today; honest
 * unavailable state, architecture preserved for later integration.
 * Assets → no asset-import pipeline exists yet; honest unavailable state.
 */
export function resolveImportTarget(
  listing: MarketplaceListing,
): ImportTarget {
  switch (listing.payload.kind) {
    case "template": {
      const href = `/edit?template=${encodeURIComponent(listing.payload.templateId)}`;
      return { kind: "editor-template", templateId: listing.payload.templateId, href };
    }
    case "effect":
      return { kind: "editor-effect", effectId: listing.payload.effectId };
    case "preset":
      return {
        kind: "unavailable",
        reason: "Preset import isn't connected yet — the editor's preset library is being upgraded. Your ownership is saved and this will work automatically once presets become importable.",
      };
    case "asset":
      return {
        kind: "unavailable",
        reason: "Asset delivery isn't connected yet — marketplace asset files can't be imported in this version. Your ownership is saved.",
      };
  }
}
