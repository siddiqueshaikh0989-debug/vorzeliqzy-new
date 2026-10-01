import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, Ban, CloudOff, Globe, Lock, Store, UserCheck, UserPlus, Heart, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useCreatorHub } from "@/lib/creator-hub/context";
import { formatINR } from "@/lib/creator-hub/integration";
import { CREATOR_CONTENT_TYPES, type CreatorContentType } from "@/lib/creator-hub/types";

export const Route = createFileRoute("/creator/$username")({
  head: () => ({ meta: [{ title: "Creator — Vorzeliqzy" }] }),
  component: CreatorProfile,
});

const typeLabels: Record<CreatorContentType, string> = {
  template: "Template",
  effect: "Effect",
  project: "Project",
};

function CreatorProfile() {
  const { username } = Route.useParams();
  const hub = useCreatorHub();
  const { discover, listCreatorStore } = hub;
  const [filter, setFilter] = useState<CreatorContentType | "all">("all");

  // Resolve the creator from REAL posts only (no fabricated profiles).
  const creator = useMemo(() => {
    const list = hub.creators.find(
      (c) => c.accountId === username || c.accountId.endsWith(`:${username}`) || c.displayName.toLowerCase() === decodeURIComponent(username).toLowerCase(),
    );
    return list ?? null;
  }, [hub.creators, username]);

  const creatorPosts = useMemo(() => {
    // discover() reads the store; hub.posts is the reactive recompute signal.
    void hub.posts;
    if (!creator) return [];
    return discover({ visibility: "all" })
      .filter((p) => p.creatorAccountId === creator.accountId)
      .filter((p) => filter === "all" || p.contentType === filter)
      .filter((p) => p.visibility === "public" || p.creatorAccountId === hub.actingAccount?.accountId);
  }, [creator, hub.posts, filter, hub.actingAccount, discover]);

  const store = useMemo(
    () => (creator ? listCreatorStore(creator.accountId) : []),
    [creator, listCreatorStore],
  );

  if (!creator) {
    return (
      <AppShell>
        <div className="vz-page-enter px-4 pb-8 pt-6">
          <button
            type="button"
            onClick={() => window.history.back()}
            className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back
          </button>
          <div className="vz-card p-8 text-center">
            <Ban className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
            <p className="text-sm font-semibold">Creator not found</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              No creator with that handle exists yet. Creator profiles appear once they publish work.
            </p>
          </div>
        </div>
      </AppShell>
    );
  }

  const following = hub.isFollowing(creator.accountId);
  const isSelf = hub.actingAccount?.accountId === creator.accountId;

  return (
    <AppShell>
      <div className="vz-page-enter px-4 pb-8 pt-6">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Back
        </button>

        {/* Header */}
        <div className="flex items-start gap-3">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gold/15">
            <Users className="size-6 text-gold" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-xl font-bold tracking-tight">{creator.displayName}</h1>
            <p className="font-mono text-[11px] text-muted-foreground">
              {creator.accountId.startsWith("acc_") ? creator.accountId.slice(0, 14) + "…" : creator.accountId}
            </p>
          </div>
        </div>

        {(
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-border bg-surface px-3 py-2">
            <CloudOff className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <p className="text-[10px] leading-snug text-muted-foreground">
              {isSelf
                ? "This is your local creator profile. Cloud profiles aren't connected yet."
                : "Cloud creator profiles aren't connected yet — showing local data where available."}
            </p>
          </div>
        )}

        {/* Real counts */}
        <div className="mt-3 flex gap-2">
          {[
            ["Posts", creator.postCount],
            ["Followers", creator.followerCount],
            ["Following", creator.followingCount],
          ].map(([label, count]) => (
            <div key={String(label)} className="vz-card flex-1 p-2.5 text-center">
              <p className="font-display text-lg font-bold">{count as number}</p>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">{label as string}</p>
            </div>
          ))}
        </div>

        {/* Follow (self → no button; never follow yourself) */}
        <div className="mt-3">
          {isSelf ? (
            <Link to="/creator-hub" className="vz-btn-gold inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold">
              Your showcase
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => hub.toggleFollow(creator.accountId)}
              className={
                following
                  ? "flex w-full items-center justify-center gap-1.5 rounded-xl border border-teal/40 bg-teal/10 px-4 py-2.5 text-xs font-bold text-teal"
                  : "vz-btn-gold flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
              }
            >
              {following ? <UserCheck className="size-3.5" aria-hidden /> : <UserPlus className="size-3.5" aria-hidden />}
              {following ? "Following" : "Follow"}
            </button>
          )}
        </div>

        {/* Posts */}
        <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-2">
          {(["all", ...CREATOR_CONTENT_TYPES] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={filter === t}
              onClick={() => setFilter(t)}
              className={
                filter === t
                  ? "shrink-0 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold"
                  : "shrink-0 rounded-full border border-border bg-surface px-3 py-1 text-[11px] text-muted-foreground"
              }
            >
              {t === "all" ? "All" : typeLabels[t]}
            </button>
          ))}
        </div>

        {creatorPosts.length === 0 ? (
          <div className="vz-card p-6 text-center">
            <p className="text-sm font-semibold">No posts yet</p>
            <p className="mt-1 text-[11px] text-muted-foreground">This creator hasn't published any visible posts.</p>
          </div>
        ) : (
          <section className="space-y-3">
            {creatorPosts.map((p) => (
              <article key={p.id} className="vz-card p-3.5">
                <p className="truncate text-sm font-semibold">{p.title}</p>
                <p className="text-[10px] text-muted-foreground">
                  {typeLabels[p.contentType]} ·{" "}
                  {p.visibility === "public" ? (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="inline size-3" aria-hidden /> Public
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Lock className="inline size-3" aria-hidden /> Private
                    </span>
                  )}
                </p>
                {p.caption && <p className="mt-1 text-[11px] text-muted-foreground">{p.caption}</p>}
                <div className="mt-2 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Heart className="size-3" aria-hidden /> {hub.likeCount(p.id)}
                  </span>
                  {p.listingId && (
                    <Link
                      to="/marketplace/$productId"
                      params={{ productId: p.listingId }}
                      className="inline-flex items-center gap-1 rounded-lg border border-gold/30 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold"
                    >
                      <Store className="size-3" aria-hidden /> Marketplace
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}

        {/* Creator Store (real marketplace data, read-only) */}
        <section className="mt-6">
          <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            <Store className="size-3.5" aria-hidden /> Creator Store
          </h2>
          {store.length === 0 ? (
            <div className="vz-card p-4 text-center">
              <p className="text-xs font-semibold">No marketplace items linked</p>
            </div>
          ) : (
            <div className="space-y-2">
              {store
                .filter((l) => l.state === "published")
                .map((l) => (
                  <Link key={l.id} to="/marketplace/$productId" params={{ productId: l.id }} className="vz-card flex items-center gap-3 p-3">
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-xl text-lg"
                      style={{ background: l.preview.gradient || "oklch(0.2 0.02 265)" }}
                      aria-hidden
                    >
                      {l.preview.icon || "📦"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{l.title}</p>
                      <p className="text-[10px] text-muted-foreground">{l.price === 0 ? "Free" : formatINR(l.price)}</p>
                    </div>
                  </Link>
                ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
