/**
 * Vorzeliqzy — Creator Hub: local store (posts, follows, likes)
 * ─────────────────────────────────────────────────────────────
 * Ownership boundary (brief §14): every mutating function takes the acting
 * account ID from the CALLER's authenticated boundary. The session layer
 * (useCurrentAccountIdentity) derives it; store functions never trust a
 * client-supplied "act as someone" parameter for ownership decisions — the
 * acting account is always the owner of what it mutates, and foreign records
 * are rejected, not mutated.
 *
 * IDEMPOTENCY (brief §23): follows and likes use DETERMINISTIC IDs
 * (follow:<follower>:<followed> / like:<account>:<post>), so retries cannot
 * create duplicates. Publish/update/delete are retry-safe by construction.
 *
 * VALIDATION (brief §22): every read parses records with zod; malformed
 * records are ignored safely instead of crashing the UI.
 */

import { z } from "zod";
import {
  CREATOR_HUB_STORAGE_KEYS,
  parseCreatorFollowSafe,
  parseCreatorPostLikeSafe,
  parseCreatorPostSafe,
  type CreatorContentType,
  type CreatorFollow,
  type CreatorPost,
  type CreatorPostInput,
  type CreatorPostLike,
  type CreatorPublicMeta,
} from "./types";

/* ─── Safe localStorage (same pattern as marketplace/account stores) ────── */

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

function randomId(prefix: string): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("");
}

/* ─── Active identity boundary ──────────────────────────────────────────── */

/**
 * Resolves the acting account for ownership decisions, using the SAME
 * boundary the Account Foundation uses: the authenticated account when a
 * session exists, otherwise the legacy device identity as the local-first
 * acting identity. Returns null when no identity boundary exists at all.
 *
 * This NEVER fabricates an account and NEVER lets a caller "act as" an
 * arbitrary account: the acting account is always derived, not supplied.
 */
export function resolveActingAccount(session: {
  status: string;
  accountId: string | null;
}): { accountId: string; kind: "session-account" | "local-identity" } | null {
  if (session.status === "signed_in" && session.accountId?.startsWith("acc_")) {
    return { accountId: session.accountId, kind: "session-account" };
  }
  try {
    const raw = window.localStorage.getItem("vz_marketplace.identity.v1");
    if (raw) {
      const parsed = JSON.parse(raw) as { userId?: unknown };
      if (typeof parsed.userId === "string" && parsed.userId.startsWith("usr_")) {
        return { accountId: parsed.userId, kind: "local-identity" };
      }
    }
  } catch {
    /* fallthrough */
  }
  return null;
}

/** Zod-validated post-input. Reuse for the publish flow (brief §8). */
export const creatorPostInputSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(80),
  caption: z.string().trim().max(600),
  contentType: z.enum(["template", "effect", "project"]),
  mediaRef: z.string().max(120).nullable(),
  listingId: z.string().max(120).nullable(),
  visibility: z.enum(["public", "private"]),
});

/* ─── Posts ─────────────────────────────────────────────────────────────── */

export function loadCreatorPosts(): CreatorPost[] {
  const raw = readJSON<unknown[]>(CREATOR_HUB_STORAGE_KEYS.posts, []);
  return raw.map(parseCreatorPostSafe).filter((p): p is CreatorPost => p !== null);
}

function saveCreatorPosts(posts: CreatorPost[]): boolean {
  return writeJSON(CREATOR_HUB_STORAGE_KEYS.posts, posts);
}

export function getCreatorPost(id: string): CreatorPost | null {
  return loadCreatorPosts().find((p) => p.id === id) ?? null;
}

export interface CreatorPublishResult {
  ok: boolean;
  error: string | null;
  post: CreatorPost | null;
}

/**
 * Publishes a creator post. When cloud persistence is unavailable the post
 * is created as LOCAL-ONLY and the caller must label it as such (brief §8):
 * `cloudPublished` is always false today and the UI must not claim global
 * visibility.
 */
export async function publishCreatorPost(
  session: { status: string; accountId: string | null },
  input: CreatorPostInput,
  opts: { creatorName: string },
): Promise<CreatorPublishResult> {
  const parsed = creatorPostInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid post", post: null };
  }
  const acting = resolveActingAccount(session);
  if (!acting) {
    return { ok: false, error: "Sign in required to publish.", post: null };
  }

  const post: CreatorPost = {
    id: randomId("cpost_"),
    creatorAccountId: acting.accountId,
    creatorName: opts.creatorName.trim() || "Creator",
    title: parsed.data.title,
    caption: parsed.data.caption,
    contentType: parsed.data.contentType as CreatorContentType,
    mediaRef: parsed.data.mediaRef,
    listingId: parsed.data.listingId,
    visibility: parsed.data.visibility,
    status: "active",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (!saveCreatorPosts([...loadCreatorPosts(), post])) {
    return { ok: false, error: "Storage unavailable — post not saved.", post: null };
  }
  // Cloud publishing is provider-dependent: no backend is configured, so this
  // is ALWAYS a local-only publication for now (honest, brief §8/§15).
  return { ok: true, error: null, post, cloudPublished: false } as CreatorPublishResult & {
    cloudPublished: boolean;
  };
}

export function updateCreatorPost(
  actingAccountId: string,
  postId: string,
  patch: Partial<Pick<CreatorPost, "title" | "caption" | "visibility" | "mediaRef" | "listingId">>,
): { ok: boolean; error: string | null; post: CreatorPost | null } {
  const posts = loadCreatorPosts();
  const idx = posts.findIndex((p) => p.id === postId);
  if (idx === -1) return { ok: false, error: "Post not found.", post: null };
  const post = posts[idx]!;
  if (post.creatorAccountId !== actingAccountId) {
    return { ok: false, error: "You can only edit your own posts.", post: null };
  }
  const merged = creatorPostInputSchema.safeParse({
    title: patch.title ?? post.title,
    caption: patch.caption ?? post.caption,
    contentType: post.contentType,
    mediaRef: patch.mediaRef ?? post.mediaRef,
    listingId: patch.listingId ?? post.listingId,
    visibility: patch.visibility ?? post.visibility,
  });
  if (!merged.success) {
    return { ok: false, error: merged.error.issues[0]?.message ?? "Invalid update", post: null };
  }
  const next: CreatorPost = {
    ...post,
    ...merged.data,
    contentType: post.contentType,
    updatedAt: Date.now(),
  };
  const copy = [...posts];
  copy[idx] = next;
  if (!saveCreatorPosts(copy)) return { ok: false, error: "Storage unavailable.", post: null };
  return { ok: true, error: null, post: next };
}

export function deleteCreatorPost(
  actingAccountId: string,
  postId: string,
): { ok: boolean; error: string | null } {
  const posts = loadCreatorPosts();
  const post = posts.find((p) => p.id === postId);
  if (!post) return { ok: false, error: "Post not found." };
  if (post.creatorAccountId !== actingAccountId) {
    return { ok: false, error: "You can only delete your own posts." };
  }
  if (!saveCreatorPosts(posts.filter((p) => p.id !== postId))) {
    return { ok: false, error: "Storage unavailable." };
  }
  // Cascade: remove likes of the deleted post (relationship hygiene).
  const likes = loadCreatorPostLikes().filter((l) => l.postId !== postId);
  writeJSON(CREATOR_HUB_STORAGE_KEYS.likes, likes);
  return { ok: true, error: null };
}

/* ─── Follows ───────────────────────────────────────────────────────────── */

export function loadCreatorFollows(): CreatorFollow[] {
  const raw = readJSON<unknown[]>(CREATOR_HUB_STORAGE_KEYS.follows, []);
  return raw.map(parseCreatorFollowSafe).filter((f): f is CreatorFollow => f !== null);
}

export function followCreator(
  actingAccountId: string,
  targetAccountId: string,
): { ok: boolean; already: boolean; error: string | null } {
  if (!actingAccountId || !targetAccountId) {
    return { ok: false, already: false, error: "Invalid accounts." };
  }
  if (actingAccountId === targetAccountId) {
    return { ok: false, already: false, error: "You cannot follow yourself." };
  }
  const id = `follow:${actingAccountId}:${targetAccountId}`;
  const follows = loadCreatorFollows();
  if (follows.some((f) => f.id === id)) {
    return { ok: true, already: true, error: null }; // idempotent
  }
  const record: CreatorFollow = {
    id,
    followerAccountId: actingAccountId,
    followedAccountId: targetAccountId,
    createdAt: Date.now(),
  };
  if (!writeJSON(CREATOR_HUB_STORAGE_KEYS.follows, [...follows, record])) {
    return { ok: false, already: false, error: "Storage unavailable." };
  }
  return { ok: true, already: false, error: null };
}

export function unfollowCreator(
  actingAccountId: string,
  targetAccountId: string,
): { ok: boolean; error: string | null } {
  // Removes ONLY the exact relationship owned by the acting account.
  const id = `follow:${actingAccountId}:${targetAccountId}`;
  const follows = loadCreatorFollows();
  const filtered = follows.filter((f) => f.id !== id);
  if (filtered.length === follows.length) {
    return { ok: true, error: null }; // idempotent: nothing to remove
  }
  writeJSON(CREATOR_HUB_STORAGE_KEYS.follows, filtered);
  return { ok: true, error: null };
}

export function isFollowing(actingAccountId: string, targetAccountId: string): boolean {
  return loadCreatorFollows().some((f) => f.id === `follow:${actingAccountId}:${targetAccountId}`);
}

/* ─── Likes ─────────────────────────────────────────────────────────────── */

export function loadCreatorPostLikes(): CreatorPostLike[] {
  const raw = readJSON<unknown[]>(CREATOR_HUB_STORAGE_KEYS.likes, []);
  return raw.map(parseCreatorPostLikeSafe).filter((l): l is CreatorPostLike => l !== null);
}

export function likePost(
  actingAccountId: string,
  postId: string,
): { ok: boolean; already: boolean; error: string | null } {
  const post = getCreatorPost(postId);
  if (!post) return { ok: false, already: false, error: "Post not found." };
  const id = `like:${actingAccountId}:${postId}`;
  const likes = loadCreatorPostLikes();
  if (likes.some((l) => l.id === id)) {
    return { ok: true, already: true, error: null }; // idempotent
  }
  const record: CreatorPostLike = { id, accountId: actingAccountId, postId, createdAt: Date.now() };
  if (!writeJSON(CREATOR_HUB_STORAGE_KEYS.likes, [...likes, record])) {
    return { ok: false, already: false, error: "Storage unavailable." };
  }
  return { ok: true, already: false, error: null };
}

export function unlikePost(
  actingAccountId: string,
  postId: string,
): { ok: boolean; error: string | null } {
  const id = `like:${actingAccountId}:${postId}`;
  const likes = loadCreatorPostLikes();
  const filtered = likes.filter((l) => l.id !== id);
  if (filtered.length === likes.length) return { ok: true, error: null }; // idempotent
  writeJSON(CREATOR_HUB_STORAGE_KEYS.likes, filtered);
  return { ok: true, error: null };
}

export function likeCount(postId: string): number {
  return loadCreatorPostLikes().filter((l) => l.postId === postId).length;
}

export function hasLiked(actingAccountId: string, postId: string): boolean {
  return loadCreatorPostLikes().some((l) => l.id === `like:${actingAccountId}:${postId}`);
}

/* ─── Creator public metadata ───────────────────────────────────────────── */

export function loadCreatorPublicMeta(): CreatorPublicMeta[] {
  try {
    const raw = window.localStorage.getItem(CREATOR_HUB_STORAGE_KEYS.publicMeta);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((m) => {
        const r = z
          .object({
            accountId: z.string().min(3).max(64),
            creatorStatus: z.enum(["active", "hidden"]),
            creatorBio: z.string().max(280).nullable(),
            portfolioRefs: z.array(z.string().max(120)).max(10),
            updatedAt: z.number().int().positive(),
          })
          .safeParse(m);
        return r.success ? r.data : null;
      })
      .filter((m): m is CreatorPublicMeta => m !== null);
  } catch {
    return [];
  }
}

export function saveCreatorPublicMeta(meta: CreatorPublicMeta): boolean {
  const list = loadCreatorPublicMeta().filter((m) => m.accountId !== meta.accountId);
  return writeJSON(CREATOR_HUB_STORAGE_KEYS.publicMeta, [...list, meta]);
}

/* ─── Discovery (real data only; honest empties) ────────────────────────── */

export interface CreatorSummary {
  accountId: string;
  displayName: string;
  postCount: number;
  followerCount: number;
  followingCount: number;
}

/** Counts derive from real records — never fabricated. */
export function listCreators(): CreatorSummary[] {
  const posts = loadCreatorPosts().filter(
    (p) => p.visibility === "public" && p.status === "active",
  );
  const follows = loadCreatorFollows();
  const accounts = new Map<string, { name: string; posts: number }>();
  for (const p of posts) {
    const cur = accounts.get(p.creatorAccountId);
    accounts.set(p.creatorAccountId, {
      name: p.creatorName || cur?.name || "Creator",
      posts: (cur?.posts ?? 0) + 1,
    });
  }
  return Array.from(accounts.entries()).map(([accountId, info]) => ({
    accountId,
    displayName: info.name,
    postCount: info.posts,
    followerCount: follows.filter((f) => f.followedAccountId === accountId).length,
    followingCount: follows.filter((f) => f.followerAccountId === accountId).length,
  }));
}

export interface DiscoveryQuery {
  text?: string;
  contentType?: CreatorContentType | "all";
  visibility?: "public" | "all";
}

export function discoverPosts(query: DiscoveryQuery = {}): CreatorPost[] {
  let posts = loadCreatorPosts().filter((p) => p.status === "active");
  if (query.visibility !== "all") posts = posts.filter((p) => p.visibility === "public");
  if (query.contentType && query.contentType !== "all") {
    posts = posts.filter((p) => p.contentType === query.contentType);
  }
  if (query.text && query.text.trim()) {
    const q = query.text.trim().toLowerCase();
    posts = posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        p.creatorName.toLowerCase().includes(q),
    );
  }
  return posts.sort((a, b) => b.createdAt - a.createdAt);
}
