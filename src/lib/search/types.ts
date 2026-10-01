/**
 * Vorzeliqzy — Universal Search: models
 * ─────────────────────────────────────
 * ONE search architecture over REAL records from existing systems. Results
 * hold REFERENCES (ids/routes), never copies of source records — no second
 * source of truth for any entity. zod validates data crossing from persisted
 * stores; pure in-memory registry data is typed already.
 *
 * CLOUD HONESTY: search is local-first. With the CloudBackend unconfigured,
 * this searches THIS DEVICE's records. The seam for future remote search is
 * `RemoteSearchFn` — no fake remote results, ever.
 *
 * PRIVACY: private/hidden/removed Creator Hub posts never enter the index
 * (enforced in search.ts adapters, verified by tests).
 */

import { z } from "zod";

/* ─── Result categories (only entities that really exist) ────────────────── */

export const SEARCH_CATEGORIES = [
  "creator",
  "creator_post",
  "marketplace_listing",
  "template",
  "effect",
  "job",
  "workspace",
] as const;
export type SearchCategory = (typeof SEARCH_CATEGORIES)[number];

export const SEARCH_CATEGORY_LABELS: Record<SearchCategory, string> = {
  creator: "Creators",
  creator_post: "Posts",
  marketplace_listing: "Marketplace",
  template: "Templates",
  effect: "Effects",
  job: "Jobs",
  workspace: "Workspaces",
};

/* ─── The result shape ───────────────────────────────────────────────────── */

export interface SearchResult {
  category: SearchCategory;
  /** Stable identifier in the SOURCE system (not a search-namespace ID). */
  id: string;
  title: string;
  description: string | null;
  /** Owner/creator display name when legitimately known. */
  ownerName: string | null;
  /** Thumbnail reference (CSS gradient / icon) when available. */
  thumb: { gradient: string; icon: string } | null;
  /** Route that EXISTS in the app (validated in search.ts). */
  route: string;
  /** Matching metadata, e.g. free/paid, post type, registry category. */
  meta: string | null;
  /** Deterministic relevance score (higher = better, brief §11). */
  score: number;
}

/* ─── Query model ────────────────────────────────────────────────────────── */

export interface SearchQuery {
  text: string;
  categories?: readonly SearchCategory[] | undefined;
}

/* ─── Validation for persisted source records (brief §16.15) ────────────── */

/** Marketplace listings come from localStorage — validate before indexing. */
export const searchListingSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(1),
  description: z.string(),
  sellerId: z.string().min(3),
  state: z.enum(["draft", "published", "unpublished"]),
  price: z.number(),
  preview: z.object({ gradient: z.string(), icon: z.string() }),
});

/** Creator Hub posts come from localStorage — validate before indexing. */
export const searchPostSchema = z.object({
  id: z.string().min(3),
  creatorAccountId: z.string().min(3),
  creatorName: z.string().min(1),
  title: z.string().min(1),
  caption: z.string(),
  contentType: z.enum(["template", "effect", "project"]),
  visibility: z.enum(["public", "private"]),
  status: z.enum(["active", "hidden", "removed"]),
});

export type SearchableListing = z.infer<typeof searchListingSchema>;
export type SearchablePost = z.infer<typeof searchPostSchema>;

/**
 * Extension point for a future real backend (brief §12). Never faked: until a
 * CloudBackend is configured this stays null and search is device-local.
 */
export type RemoteSearchFn = ((query: SearchQuery) => Promise<SearchResult[]>) | null;

/* ─── Engine response ───────────────────────────────────────── */

export interface SearchResponse {
  results: SearchResult[];
  counts: Record<SearchCategory, number>;
  total: number;
  /** Always "local" until a real CloudBackend search exists. */
  scope: "local" | "cloud";
}
