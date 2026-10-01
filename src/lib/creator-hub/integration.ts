/**
 * Vorzeliqzy — Creator Hub ↔ Marketplace integration (READ-ONLY)
 * ──────────────────────────────────────────────────────────────
 * Creator Hub CONSUMES the one Marketplace through its existing public store
 * API. It never duplicates listing creation, publishing, purchasing,
 * ownership, transactions, or accounting, and it NEVER touches the 0.7%
 * platform fee (formatINR is re-exported read-only for display).
 *
 * Integration points (brief §13):
 *  - "Creator Store": the signed-in creator's own published listings, read
 *    through `loadListings()` filtered by the SAME identity boundary the
 *    marketplace uses.
 *  - Post → listing references are validated against real listings; a post
 *    may only reference a listing that genuinely exists.
 */

import { loadListings } from "@/lib/marketplace/store";
import { formatINR } from "@/lib/marketplace/fees"; // read-only display helper
import type { MarketplaceListing } from "@/lib/marketplace/types";

export { formatINR }; // display-only re-export (fee logic stays in marketplace/fees.ts)

/** The creator's own marketplace listings (Creator Store section). */
export function listCreatorStoreListings(sellerId: string): MarketplaceListing[] {
  if (!sellerId) return [];
  return loadListings().filter((l) => l.sellerId === sellerId);
}

export interface ListingReferenceCheck {
  ok: boolean;
  error: string | null;
  listing: MarketplaceListing | null;
}

/**
 * Validates a post→listing reference against real marketplace data.
 * Any existing listing may be referenced for showcase purposes; the ownership
 * boundary that matters for posts is enforced on the post itself (creatorAccountId).
 */
export function validateListingReference(
  listingId: string | null,
): ListingReferenceCheck {
  if (listingId === null || listingId === "") {
    return { ok: true, error: null, listing: null };
  }
  const listing = loadListings().find((l) => l.id === listingId);
  if (!listing) {
    return { ok: false, error: "That marketplace listing no longer exists.", listing: null };
  }
  return { ok: true, error: null, listing };
}

/** Resolve a listing id (post reference or Creator Store item) to real data. */
export function getListingById(listingId: string): MarketplaceListing | null {
  return loadListings().find((l) => l.id === listingId) ?? null;
}
