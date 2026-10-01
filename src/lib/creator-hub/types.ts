/**
 * Vorzeliqzy — Creator Hub domain layer
 * ─────────────────────────────────────
 * ONE ecosystem layer on top of the existing Account + Cloud Foundation and
 * the ONE Marketplace. This module introduces:
 *
 *  - NO second identity: creators are existing accounts (acc_* from the
 *    Account Foundation; the legacy device usr_* identity is used ONLY as a
 *    local-first session source, exactly as Account Foundation does).
 *  - NO second cloud layer: persistence goes through the same CloudBackend
 *    seam and the SAME cloud sync engine (`runSync`). Datasets were added to
 *    `CLOUD_DATASETS`, not to a new system.
 *  - NO second marketplace: listings/ownership/transactions are read through
 *    the existing marketplace store API. The 0.7% platform fee is untouched.
 *
 * HONESTY: the app has no configured backend (Account Foundation reality).
 * All Creator Hub data below is LOCAL-FIRST by design and labeled as such in
 * the UI. Nothing here implies other users can see local posts, and no fake
 * users/posts/likes/follows are ever created.
 */

import { z } from "zod";
import type { CloudDataset } from "@/lib/account/types";

/* ─── Creator profile (extends the EXISTING account profile model) ──────── */

/** Public creator-specific metadata layered on the account profile. */
export interface CreatorPublicMeta {
  accountId: string;
  /** Creator flag is status, not a second identity. */
  creatorStatus: "active" | "hidden";
  /** Public bio shown on the creator profile page. */
  creatorBio: string | null;
  /** Portfolio links (references, not media blobs). */
  portfolioRefs: string[];
  updatedAt: number;
}

/* ─── Posts ──────────────────────────────────────────────────────────────── */

/**
 * Content types the existing app can genuinely represent. Media is a
 * REFERENCE to an existing system (template/effect/project), never a blob.
 */
export const CREATOR_CONTENT_TYPES = [
  "template",
  "effect",
  "project",
] as const;
export type CreatorContentType = (typeof CREATOR_CONTENT_TYPES)[number];

/** Content-status model with room for future moderation (brief §19). */
export type CreatorContentStatus = "active" | "hidden" | "removed";
/** Visibility model (brief §18): public feeds discovery; private never does. */
export type CreatorVisibility = "public" | "private";

export interface CreatorPost {
  id: string; // cpost_<base32>
  creatorAccountId: string; // acc_* — set from the active identity boundary
  creatorName: string; // cached display metadata (survives profile edits)
  title: string;
  caption: string;
  contentType: CreatorContentType;
  /** Reference into an existing system (template id / effect id / project id). */
  mediaRef: string | null;
  /** Marketplace listing id when this post showcases a real listing. */
  listingId: string | null;
  visibility: CreatorVisibility;
  status: CreatorContentStatus;
  createdAt: number;
  updatedAt: number;
}

/* ─── Follows & likes (relationship records, never counters) ─────────────── */

export interface CreatorFollow {
  id: string; // deterministic: follow:<follower>:<followed>
  followerAccountId: string;
  followedAccountId: string;
  createdAt: number;
}

export interface CreatorPostLike {
  id: string; // deterministic: like:<accountId>:<postId>
  accountId: string;
  postId: string;
  createdAt: number;
}

/* ─── Creator Hub storage (vz_ convention) ───────────────────────────────── */

export const CREATOR_HUB_STORAGE_KEYS = {
  posts: "vz_creator_hub.posts.v1",
  follows: "vz_creator_hub.follows.v1",
  likes: "vz_creator_hub.likes.v1",
  publicMeta: "vz_creator_hub.public-meta.v1",
} as const;

/** Cloud datasets used by Creator Hub — added to the ONE CLOUD_DATASETS list. */
export const CREATOR_HUB_DATASETS: CloudDataset[] = [
  "creator-posts",
  "creator-follows",
  "creator-post-likes",
];

/* ─── Notification event contracts (foundation only — NO notification feed) ── */

export type CreatorHubEventType = "creator.followed" | "post.liked" | "post.published";

export interface CreatorHubEvent {
  type: CreatorHubEventType;
  /** Account that generated the event. */
  actorAccountId: string;
  /** Account the event is about/for. */
  subjectAccountId: string;
  postId?: string;
  createdAt: number;
  /** Contracts only — this foundation does NOT deliver notifications. */
  readonly __contractOnly: true;
}

/**
 * Builds a notification event CONTRACT. Nothing is delivered, stored as a
 * feed, or displayed — the Notification Center is explicitly out of scope.
 */
export function buildCreatorHubEvent(
  type: CreatorHubEventType,
  actorAccountId: string,
  subjectAccountId: string,
  postId?: string,
): CreatorHubEvent {
  return {
    type,
    actorAccountId,
    subjectAccountId,
    ...(postId !== undefined ? { postId } : {}),
    createdAt: Date.now(),
    __contractOnly: true,
  };
}

/* ─── Zod validation (brief §22) ─────────────────────────────────────────── */

export const creatorIdSchema = z
  .string()
  .min(3)
  .max(64)
  .regex(/^[A-Za-z0-9_:.-]+$/, "Invalid id characters");

export const creatorAccountIdSchema = z
  .string()
  .min(5)
  .max(64)
  // acc_ prefix required (backend-minted); alphanumeric/underscore/hyphen
  // tolerated so real provider ID formats (UUID, base32, uid) all validate.
  .regex(/^acc_[A-Za-z0-9_-]+$/, "Account IDs are backend-minted acc_* values");

export const creatorUsernameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9_]+$/, "Usernames are 3–24 chars: lowercase letters, digits, underscore");

export const creatorPostSchema = z.object({
  id: creatorIdSchema,
  creatorAccountId: creatorAccountIdSchema,
  creatorName: z.string().trim().min(1).max(40),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(80),
  caption: z.string().trim().max(600),
  contentType: z.enum(CREATOR_CONTENT_TYPES),
  mediaRef: creatorIdSchema.nullable(),
  listingId: creatorIdSchema.nullable(),
  visibility: z.enum(["public", "private"]),
  status: z.enum(["active", "hidden", "removed"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

export const creatorFollowSchema = z.object({
  id: creatorIdSchema,
  followerAccountId: creatorAccountIdSchema,
  followedAccountId: creatorAccountIdSchema,
  createdAt: z.number().int().positive(),
});

export const creatorPostLikeSchema = z.object({
  id: creatorIdSchema,
  accountId: creatorAccountIdSchema,
  postId: creatorIdSchema,
  createdAt: z.number().int().positive(),
});

export const creatorPublicMetaSchema = z.object({
  accountId: creatorAccountIdSchema,
  creatorStatus: z.enum(["active", "hidden"]),
  creatorBio: z.string().trim().max(280).nullable(),
  portfolioRefs: z.array(z.string().max(120)).max(10),
  updatedAt: z.number().int().positive(),
});

export type CreatorPostInput = Pick<
  CreatorPost,
  "title" | "caption" | "contentType" | "mediaRef" | "listingId" | "visibility"
>;

/** Malformed/foreign records are ignored safely rather than crashing. */
export function parseCreatorPostSafe(raw: unknown): CreatorPost | null {
  const r = creatorPostSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseCreatorFollowSafe(raw: unknown): CreatorFollow | null {
  const r = creatorFollowSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseCreatorPostLikeSafe(raw: unknown): CreatorPostLike | null {
  const r = creatorPostLikeSchema.safeParse(raw);
  return r.success ? r.data : null;
}
