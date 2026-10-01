/**
 * Vorzeliqzy — Universal Search engine
 * ────────────────────────────────────
 * ONE deterministic, local-first engine. Adapters read REAL records through
 * the existing public store APIs (creator-hub, marketplace) and the real
 * TEMPLATE_REGISTRY / EFFECT_REGISTRY. No duplicated data, no fake entries,
 * no external/AI providers (brief §11, §15).
 *
 * DETERMINISM (brief §11): scoring is a pure function — exact title/prefix
 * matches rank above substring matches, which rank above description/tag
 * matches; ties break by newest first. Same input → same result order.
 *
 * PRIVACY (brief §13): private/hidden/removed posts are never indexed;
 * unpublished/draft listings never appear. Acting identity only affects what
 * the searcher's own private content COULD do in future — today public-only.
 */

import { EFFECT_REGISTRY } from "@/components/editor/effect-registry";
import { TEMPLATE_REGISTRY } from "@/components/editor/template-registry";
import { loadCreatorPosts, listCreators } from "@/lib/creator-hub/store";
import { loadListings } from "@/lib/marketplace/store";
import { listPublicJobs } from "@/lib/jobs/store";
import { loadMemberships, loadWorkspaces } from "@/lib/collaboration/store";
import {
  SEARCH_CATEGORIES,
  searchListingSchema,
  searchPostSchema,
  type RemoteSearchFn,
  type SearchCategory,
  type SearchResponse,
  type SearchResult,
} from "./types";

/* ─── Normalization + scoring (pure functions) ──────────────────────────── */

/** Case-insensitive, whitespace-collapsed matching key. */
export function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface Scored {
  score: number;
  where: "title" | "name" | "description" | "tags";
}

/**
 * Deterministic relevance scoring. Higher is better.
 *  title/name exact=100, startsWith=80, word-boundary=60, includes=40,
 *  description=20, tags=15.
 */
export function scoreMatch(query: string, fields: {
  title?: string;
  name?: string;
  description?: string;
  tags?: string[];
}): Scored {
  const q = normalize(query);
  if (!q) return { score: 0, where: "description" };
  const title = fields.title !== undefined ? normalize(fields.title) : undefined;
  const name = fields.name !== undefined ? normalize(fields.name) : undefined;
  const primary = title ?? name;
  const primaryLabel: Scored["where"] = title !== undefined ? "title" : "name";

  if (primary) {
    if (primary === q) return { score: 100, where: primaryLabel };
    if (primary.startsWith(q)) return { score: 80, where: primaryLabel };
    const words = primary.split(" ");
    if (words.some((w) => w === q)) return { score: 60, where: primaryLabel };
    if (primary.includes(q)) return { score: 40, where: primaryLabel };
  }
  if (fields.description && normalize(fields.description).includes(q)) {
    return { score: 20, where: "description" };
  }
  if (fields.tags?.some((t) => normalize(t).includes(q))) {
    return { score: 15, where: "tags" };
  }
  return { score: 0, where: "description" };
}

/* ─── Route safety (only routes that actually exist) ────────────────────── */

/** In-app route prefixes that exist today (validated against the route tree). */
const EXISTING_ROUTE_PREFIXES = [
  "/creator/",
  "/marketplace/$productId",
  "/marketplace/",
  "/edit",
  "/effects",
  "/jobs/",
  "/collaborate/",
];

function safeRoute(route: string): string | null {
  if (typeof route !== "string" || route.length === 0 || route.length > 200) return null;
  if (!route.startsWith("/")) return null;
  if (route.startsWith("/creator/")) return route.startsWith("/creator/$") ? null : route;
  return EXISTING_ROUTE_PREFIXES.some(
    (p) => route === p || route.startsWith(p),
  )
    ? route
    : null;
}

/* ─── Adapters (read-only, over real sources) ───────────────────────────── */

interface Adapter {
  category: SearchCategory;
  /** `actingAccountId` scopes identity-dependent adapters (null = signed out). */
  search: (text: string, actingAccountId: string | null) => SearchResult[];
}

/** Marketplace listings: only published listings are publicly searchable. */
const listingAdapter: Adapter = {
  category: "marketplace_listing",
  search: (text) => {
    const results: SearchResult[] = [];
    for (const raw of loadListings()) {
      const parsed = searchListingSchema.safeParse(raw);
      if (!parsed.success) continue; // malformed records never enter search
      const l = parsed.data;
      if (l.state !== "published") continue; // drafts/unpublished excluded
      const m = scoreMatch(text, { title: l.title, description: l.description });
      if (m.score === 0) continue;
      results.push({
        category: "marketplace_listing",
        id: l.id,
        title: l.title,
        description: l.description || null,
        ownerName: null, // seller display name isn't public data in v1
        thumb: { gradient: l.preview.gradient, icon: l.preview.icon },
        route: `/marketplace/$productId`.replace("$productId", l.id),
        meta: l.price === 0 ? "Free" : "Marketplace",
        score: m.score,
      });
    }
    return results;
  },
};

/** Creator Hub creators: derived from real public posts (no fake profiles). */
const creatorAdapter: Adapter = {
  category: "creator",
  search: (text) => {
    const results: SearchResult[] = [];
    for (const c of listCreators()) {
      const m = scoreMatch(text, { name: c.displayName });
      if (m.score === 0) continue;
      results.push({
        category: "creator",
        id: c.accountId,
        title: c.displayName,
        description: `${c.postCount} post${c.postCount === 1 ? "" : "s"} · ${c.followerCount} follower${c.followerCount === 1 ? "" : "s"}`,
        ownerName: null,
        thumb: { gradient: "", icon: "👤" },
        route: `/creator/${encodeURIComponent(c.accountId)}`,
        meta: "Creator",
        score: m.score,
      });
    }
    return results;
  },
};

/** Creator Hub posts: public + active ONLY (privacy enforced here). */
const postAdapter: Adapter = {
  category: "creator_post",
  search: (text) => {
    const results: SearchResult[] = [];
    for (const raw of loadCreatorPosts()) {
      const parsed = searchPostSchema.safeParse(raw);
      if (!parsed.success) continue;
      const p = parsed.data;
      if (p.visibility !== "public" || p.status !== "active") continue;
      const m = scoreMatch(text, { title: p.title, description: p.caption });
      if (m.score === 0) continue;
      results.push({
        category: "creator_post",
        id: p.id,
        title: p.title,
        description: p.caption || null,
        ownerName: p.creatorName,
        thumb: { gradient: "", icon: "✨" },
        route: `/creator/${encodeURIComponent(p.creatorAccountId)}`,
        meta: p.contentType,
        score: m.score,
      });
    }
    return results;
  },
};

/** Templates: real registered entries only. */
const templateAdapter: Adapter = {
  category: "template",
  search: (text) => {
    const results: SearchResult[] = [];
    for (const t of TEMPLATE_REGISTRY) {
      const m = scoreMatch(text, {
        title: t.name,
        description: t.description,
        tags: t.tags,
      });
      if (m.score === 0) continue;
      results.push({
        category: "template",
        id: t.id,
        title: t.name,
        description: t.description || null,
        ownerName: null,
        thumb: { gradient: t.thumbnailGradient, icon: t.icon || "🎬" },
        route: `/edit?template=${encodeURIComponent(t.id)}`,
        meta: `${t.category} · ${t.duration}`,
        score: m.score,
      });
    }
    return results;
  },
};

/** Effects: real registered entries only. */
const effectAdapter: Adapter = {
  category: "effect",
  search: (text) => {
    const results: SearchResult[] = [];
    for (const e of EFFECT_REGISTRY) {
      const m = scoreMatch(text, {
        title: e.name,
        ...(e.description !== undefined ? { description: e.description } : {}),
      });
      if (m.score === 0) continue;
      results.push({
        category: "effect",
        id: e.id,
        title: e.name,
        description: e.description ?? null,
        ownerName: null,
        thumb: { gradient: "", icon: e.icon || "⚡" },
        // Effects live inside the editor's EffectsLibrary — /edit exists.
        route: "/edit",
        meta: `${e.category} effect · ${e.entitlement}`,
        score: m.score,
      });
    }
    return results;
  },
};

/**
 * Team workspaces: the searcher's OWN workspaces only — collaborative
 * navigation, not a public directory. No membership data is indexed; a
 * workspace result deep-links to its detail route. Workspaces of other
 * identities never appear (brief: respect existing privacy rules).
 */
const workspaceAdapter: Adapter = {
  category: "workspace",
  search: (text, actingAccountId) => {
    const results: SearchResult[] = [];
    if (!actingAccountId) return results;
    const memberWorkspaceIds = new Set(
      loadMemberships()
        .filter(
          (m) => m.accountId === actingAccountId && m.status === "active",
        )
        .map((m) => m.workspaceId),
    );
    for (const ws of loadWorkspaces()) {
      if (!memberWorkspaceIds.has(ws.workspaceId)) continue;
      const m = scoreMatch(text, { title: ws.name, description: ws.description });
      if (m.score === 0) continue;
      results.push({
        category: "workspace",
        id: ws.workspaceId,
        title: ws.name,
        description: ws.description || null,
        ownerName: null,
        thumb: { gradient: "", icon: ws.avatar ?? "👥" },
        route: `/collaborate/${ws.workspaceId}`,
        meta: ws.status === "archived" ? "Archived workspace" : "Team workspace",
        score: m.score,
      });
    }
    return results;
  },
};

/** Jobs & Gigs: only published public active jobs (read-only). */
const jobAdapter: Adapter = {
  category: "job",
  search: (text) => {
    const results: SearchResult[] = [];
    for (const j of listPublicJobs()) {
      const m = scoreMatch(text, {
        title: j.title,
        description: j.description,
        tags: j.skills,
      });
      // Category names are also searchable text for jobs.
      const categoryHit =
        m.score === 0 && normalize(j.category).includes(text) ? 25 : m.score;
      if (categoryHit === 0) continue;
      results.push({
        category: "job",
        id: j.id,
        title: j.title,
        description: j.description || null,
        ownerName: null,
        thumb: { gradient: "", icon: "💼" },
        route: `/jobs/${j.id}`,
        meta: `${j.category} · ${j.budget.type === "negotiable" ? "Negotiable" : `${Math.round(j.budget.amountMinor / 100)}₹`}`,
        score: categoryHit,
      });
    }
    return results;
  },
};

const ADAPTERS: Adapter[] = [
  creatorAdapter,
  postAdapter,
  listingAdapter,
  templateAdapter,
  effectAdapter,
  jobAdapter,
  workspaceAdapter,
];

/* ─── The engine ────────────────────────────────────────────────────────── */

export interface SearchOptions {
  categories?: readonly SearchCategory[] | undefined;
  /** Future remote search seam; null today (no fake remote results). */
  remoteSearch?: RemoteSearchFn;
  /**
   * Acting account id, resolved by callers through the EXISTING identity
   * boundary. Scopes identity-dependent adapters (e.g. own workspaces);
   * null keeps those adapters silent.
   */
  actingAccountId?: string | null | undefined;
}

/**
 * Universal search over real data. Empty/whitespace query → zero results
 * (the UI shows the no-query state; nothing is fabricated).
 */
export function universalSearch(
  query: string,
  options: SearchOptions = {},
): SearchResponse {
  const text = normalize(query);
  const active = text.length > 0;
  const wanted = options.categories ?? SEARCH_CATEGORIES;

  const counts = Object.fromEntries(
    SEARCH_CATEGORIES.map((c) => [c, 0]),
  ) as Record<SearchCategory, number>;

  if (!active) {
    return { results: [], counts, total: 0, scope: "local" };
  }

  const actingAccountId = options.actingAccountId ?? null;
  const results: SearchResult[] = [];
  for (const adapter of ADAPTERS) {
    if (!wanted.includes(adapter.category)) continue;
    for (const r of adapter.search(text, actingAccountId)) {
      if (safeRoute(r.route) === null) continue; // deep-link safety gate
      counts[adapter.category] += 1;
      results.push(r);
    }
  }

  results.sort(
    (a, b) => b.score - a.score || (a.id < b.id ? 1 : -1),
  );

  return { results, counts, total: results.length, scope: "local" };
}
