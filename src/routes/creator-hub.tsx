import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Users,
  Search,
  CloudOff,
  Sparkles,
  Store,
  Heart,
  UserPlus,
  UserCheck,
  Lock,
  Globe,
  Pencil,
  Trash2,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useCreatorHub } from "@/lib/creator-hub/context";
import { formatINR } from "@/lib/creator-hub/integration";
import { CREATOR_CONTENT_TYPES, type CreatorContentType } from "@/lib/creator-hub/types";

export const Route = createFileRoute("/creator-hub")({
  head: () => ({
    meta: [
      { title: "Creator Hub — Vorzeliqzy" },
      {
        name: "description",
        content: "Discover creators, showcase your work and follow creators you love on Vorzeliqzy.",
      },
    ],
  }),
  component: CreatorHubHome,
});

const typeLabels: Record<CreatorContentType, string> = {
  template: "Template",
  effect: "Effect",
  project: "Project",
};

function CreatorHubHome() {
  const hub = useCreatorHub();
  const { discover, listCreatorStore } = hub;
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<CreatorContentType | "all">("all");
  const [tab, setTab] = useState<"discover" | "following" | "showcase">("discover");
  const [showComposer, setShowComposer] = useState(false);
  const [publishMsg, setPublishMsg] = useState<string | null>(null);

  const publicPosts = useMemo(
    () => {
      // discover() reads the store; hub.posts is the reactive recompute signal.
      void hub.posts;
      return discover({ text: query, contentType: typeFilter });
    },
    [query, typeFilter, discover, hub.posts],
  );

  const followingPosts = useMemo(() => {
    // discover() reads the store; hub.posts is the reactive recompute signal.
    void hub.posts;
    if (!hub.actingAccount) return [];
    const followedSet = new Set(hub.follows);
    return discover({ visibility: "all" })
      .filter((p) => followedSet.has(p.creatorAccountId))
      .filter((p) => p.creatorAccountId !== hub.actingAccount!.accountId);
  }, [hub.follows, hub.posts, hub.actingAccount, discover]);

  const myPosts = useMemo(
    () =>
      hub.actingAccount
        ? hub.posts.filter((p) => p.creatorAccountId === hub.actingAccount!.accountId)
        : [],
    [hub.posts, hub.actingAccount],
  );

  const myStore = useMemo(
    () => (hub.actingAccount ? listCreatorStore(hub.actingAccount.accountId) : []),
    [hub.actingAccount, listCreatorStore],
  );

  const creators = useMemo(() => {
    const list = hub.creators.filter((c) => !hub.actingAccount || c.accountId !== hub.actingAccount.accountId);
    if (!query.trim()) return list;
    const q = query.trim().toLowerCase();
    return list.filter(
      (c) => c.displayName.toLowerCase().includes(q) || c.accountId.toLowerCase().includes(q),
    );
  }, [hub.creators, hub.actingAccount, query]);

  return (
    <AppShell>
      <ScreenHeader
        title="Creator Hub"
        subtitle="Showcase your work · discover creators"
      />

      {/* Honest cloud/local status — never fake sync */}
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
        <CloudOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="text-[10px] leading-snug text-muted-foreground">
          {hub.isSignedInToCloud
            ? "Signed in — cloud features available"
            : "Local mode: posts are saved on this device only and aren't visible to others. Cloud publishing isn't connected yet."}
        </p>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3" role="tablist" aria-label="Creator Hub sections">
        {(
          [
            ["discover", "Discover"],
            ["following", "Following"],
            ["showcase", "Your showcase"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={
              tab === key
                ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted-foreground"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "discover" && (
        <>
          {/* Search + filters */}
          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 mx-4 mb-2">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search creators, posts, work…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              aria-label="Search creators and posts"
            />
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
            {(["all", ...CREATOR_CONTENT_TYPES] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={typeFilter === t}
                onClick={() => setTypeFilter(t)}
                className={
                  typeFilter === t
                    ? "shrink-0 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold"
                    : "shrink-0 rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-muted-foreground"
                }
              >
                {t === "all" ? "All types" : typeLabels[t]}
              </button>
            ))}
          </div>

          {/* Creators (real records only) */}
          {creators.length > 0 && (
            <section className="px-4 pb-3">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Creators</h2>
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                {creators.map((c) => (
                  <button
                    key={c.accountId}
                    type="button"
                    onClick={() => hub.toggleFollow(c.accountId)}
                    className="vz-card w-36 shrink-0 p-3 text-left"
                  >
                    <div className="grid size-9 place-items-center rounded-xl bg-gold/15">
                      <Users className="size-4 text-gold" aria-hidden />
                    </div>
                    <p className="mt-1.5 truncate text-xs font-semibold">{c.displayName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {c.postCount} post{c.postCount === 1 ? "" : "s"} · {c.followerCount} follower{c.followerCount === 1 ? "" : "s"}
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-teal">
                      {hub.isFollowing(c.accountId) ? <UserCheck className="size-3" aria-hidden /> : <UserPlus className="size-3" aria-hidden />}
                      {hub.isFollowing(c.accountId) ? "Following" : "Follow"}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Posts */}
          {publicPosts.length > 0 ? (
            <section className="space-y-3 px-4 pb-4">
              {publicPosts.map((p) => (
                <PostCard key={p.id} postId={p.id} />
              ))}
            </section>
          ) : (
            <div className="vz-card mx-4 p-6 text-center">
              <Sparkles className="mx-auto mb-2 size-7 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No creator content yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {query || typeFilter !== "all"
                  ? "Nothing matches your search. Try different filters."
                  : "Be the first to showcase a template, effect or project. Your posts stay on this device until cloud publishing is connected."}
              </p>
            </div>
          )}
        </>
      )}

      {tab === "following" && (
        <>
          {hub.follows.length === 0 ? (
            <div className="vz-card mx-4 p-6 text-center">
              <UserPlus className="mx-auto mb-2 size-7 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">You're not following anyone yet</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Follow creators from Discover to see their work here.
              </p>
            </div>
          ) : followingPosts.length === 0 ? (
            <div className="vz-card mx-4 p-6 text-center">
              <Sparkles className="mx-auto mb-2 size-7 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No recent posts from creators you follow</p>
            </div>
          ) : (
            <section className="space-y-3 px-4 pb-4">
              {followingPosts.map((p) => (
                <PostCard key={p.id} postId={p.id} />
              ))}
            </section>
          )}
        </>
      )}

      {tab === "showcase" && (
        <>
          <div className="px-4 pb-3">
            <button
              type="button"
              onClick={() => setShowComposer((v) => !v)}
              className="vz-btn-gold w-full rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              {showComposer ? "Close composer" : "New showcase post"}
            </button>
          </div>
          {showComposer && (
            <div className="mx-4 mb-4">
              <Composer
                onPublished={(msg) => {
                  setPublishMsg(msg);
                  setShowComposer(false);
                }}
              />
            </div>
          )}
          {publishMsg && (
            <p className="mx-4 mb-3 rounded-xl border border-teal/30 bg-teal/10 px-3 py-2 text-[11px] font-semibold text-teal">
              {publishMsg}
            </p>
          )}

          {myPosts.length === 0 ? (
            <div className="vz-card mx-4 p-6 text-center">
              <Sparkles className="mx-auto mb-2 size-7 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No posts yet</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Publish your first showcase — link a marketplace listing or reference your work.
              </p>
            </div>
          ) : (
            <section className="space-y-3 px-4 pb-4">
              {myPosts.map((p) => (
                <PostCard key={p.id} postId={p.id} own />
              ))}
            </section>
          )}

          {/* Creator Store — real marketplace listings, read-only */}
          <section className="px-4 pb-6">
            <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              <Store className="size-3.5" aria-hidden /> Creator Store (Marketplace)
            </h2>
            {myStore.length === 0 ? (
              <div className="vz-card p-4 text-center">
                <p className="text-xs font-semibold">No marketplace items linked</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Publish a listing in the Marketplace and it appears here automatically.
                </p>
                <Link
                  to="/marketplace/sell"
                  className="vz-btn-gold mt-2 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px]"
                >
                  Open Seller Studio
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {myStore.map((l) => (
                  <Link
                    key={l.id}
                    to="/marketplace/$productId"
                    params={{ productId: l.id }}
                    className="vz-card flex items-center gap-3 p-3"
                  >
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-xl text-lg"
                      style={{ background: l.preview.gradient || "oklch(0.2 0.02 265)" }}
                      aria-hidden
                    >
                      {l.preview.icon || "📦"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{l.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {l.state === "published" ? "Published" : l.state} ·{" "}
                        {l.price === 0 ? "Free" : formatINR(l.price)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold ${
                        l.state === "published" ? "text-teal" : "text-muted-foreground"
                      }`}
                    >
                      {l.state === "published" ? <Globe className="size-3" aria-hidden /> : <Lock className="size-3" aria-hidden />}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}

/* ─── Post card with real like counts and owner controls ── */
function PostCard({ postId, own = false }: { postId: string; own?: boolean }) {
  const hub = useCreatorHub();
  const post = hub.posts.find((p) => p.id === postId);
  const [msg, setMsg] = useState<string | null>(null);
  if (!post) return null;
  const likes = hub.likeCount(post.id);
  const liked = hub.hasLiked(post.id);

  return (
    <article className="vz-card p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{post.title}</p>
          <p className="text-[10px] text-muted-foreground">
            {post.creatorName} · {typeLabels[post.contentType]}
            {post.visibility === "private" ? " · Private (only you)" : ""}
          </p>
        </div>
        {own && (
          <button
            type="button"
            aria-label="Delete post"
            onClick={() => {
              const r = hub.deletePost(post.id);
              setMsg(r.ok ? "Post deleted." : r.error);
            }}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:text-rose-400"
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      {post.caption && <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{post.caption}</p>}

      {post.listingId && (
        <Link
          to="/marketplace/$productId"
          params={{ productId: post.listingId }}
          className="mt-2 inline-flex items-center gap-1 rounded-lg border border-gold/30 bg-gold/10 px-2 py-1 text-[10px] font-semibold text-gold"
        >
          <Store className="size-3" aria-hidden /> View in Marketplace
        </Link>
      )}

      <div className="mt-2.5 flex items-center gap-2">
        <button
          type="button"
          aria-pressed={liked}
          onClick={() => hub.toggleLike(post.id)}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            liked ? "border-rose-400/40 bg-rose-400/10 text-rose-400" : "border-border bg-surface text-muted-foreground"
          }`}
        >
          <Heart className={`size-3 ${liked ? "fill-current" : ""}`} aria-hidden />
          {likes}
        </button>
        {own && post.visibility === "private" && (
          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
            <Lock className="size-3" aria-hidden /> Private
          </span>
        )}
        {own && (
          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
            <Pencil className="size-3" aria-hidden /> Edit in composer
          </span>
        )}
        {msg && <span className="text-[10px] text-teal">{msg}</span>}
      </div>
    </article>
  );
}

/* ─── Composer: honest publish flow ── */
function Composer({ onPublished }: { onPublished: (msg: string) => void }) {
  const hub = useCreatorHub();
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [contentType, setContentType] = useState<CreatorContentType>("project");
  const [listingId, setListingId] = useState<string>("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const myStore = hub.actingAccount ? hub.listCreatorStore(hub.actingAccount.accountId) : [];

  const submit = async () => {
    setError(null);
    setBusy(true);
    const creatorNameOpt: { creatorName?: string | undefined } =
      hub.actingAccount ? { creatorName: hub.actingAccount.accountId.slice(0, 10) } : {};
    const result = await hub.publish(
      {
        title,
        caption,
        contentType,
        mediaRef: null,
        listingId: listingId || null,
        visibility,
      },
      creatorNameOpt,
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? "Could not publish.");
      return;
    }
    onPublished(
      result.cloudPublished
        ? "Published."
        : "Saved locally — cloud publishing isn't connected yet, so only this device can see it.",
    );
  };

  return (
    <div className="vz-card space-y-2.5 p-3.5">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title (min 3 characters)"
        maxLength={80}
        className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground"
      />
      <textarea
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        placeholder="Caption (optional)"
        maxLength={600}
        className="min-h-16 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground"
      />
      <div className="grid grid-cols-3 gap-1.5">
        {CREATOR_CONTENT_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={contentType === t}
            onClick={() => setContentType(t)}
            className={
              contentType === t
                ? "rounded-xl border border-gold/40 bg-gold/10 px-2 py-2 text-[10px] font-bold text-gold"
                : "rounded-xl border border-border bg-surface px-2 py-2 text-[10px] text-muted-foreground"
            }
          >
            {typeLabels[t]}
          </button>
        ))}
      </div>
      <label className="block text-[11px] font-semibold text-muted-foreground">
        Link a marketplace listing (optional)
        <select
          value={listingId}
          onChange={(e) => setListingId(e.target.value)}
          className="mt-1 w-full rounded-xl border border-border bg-surface px-2 py-2 text-xs"
        >
          <option value="">None</option>
          {myStore.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-1.5">
        {(["public", "private"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={visibility === v}
            onClick={() => setVisibility(v)}
            className={
              visibility === v
                ? "flex-1 rounded-xl border border-teal/40 bg-teal/10 px-2 py-2 text-[10px] font-bold text-teal"
                : "flex-1 rounded-xl border border-border bg-surface px-2 py-2 text-[10px] text-muted-foreground"
            }
          >
            {v === "public" ? "Public" : "Private (only you)"}
          </button>
        ))}
      </div>
      {error && <p className="text-[11px] font-semibold text-rose-400">{error}</p>}
      <button
        type="button"
        disabled={busy || title.trim().length < 3}
        onClick={() => void submit()}
        className="vz-btn-gold w-full rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-40"
      >
        Publish (locally)
      </button>
      <p className="text-[10px] leading-relaxed text-muted-foreground">
        Posts save to this device. When Vorzeliqzy's cloud is connected, publishing will also share
        to your public creator profile.
      </p>
    </div>
  );
}
