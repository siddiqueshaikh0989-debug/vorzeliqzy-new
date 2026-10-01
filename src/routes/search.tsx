import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  ArrowLeft,
  Briefcase,
  Search,
  SearchX,
  Sparkles,
  Store,
  User as UserIcon,
  Users,
  X,
  Zap,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useSearch } from "@/lib/search/context";
import { SEARCH_CATEGORIES, SEARCH_CATEGORY_LABELS, type SearchCategory } from "@/lib/search/types";
import type { SearchResult } from "@/lib/search/types";

export const Route = createFileRoute("/search")({
  head: () => ({
    meta: [
      { title: "Search — Vorzeliqzy" },
      { name: "description", content: "Search creators, posts, marketplace listings, templates and effects." },
    ],
  }),
  component: SearchScreen,
});

const categoryIcon: Record<SearchCategory, typeof Store> = {
  creator: UserIcon,
  creator_post: Sparkles,
  marketplace_listing: Store,
  template: Sparkles,
  effect: Zap,
  job: Briefcase,
  workspace: Users,
};

function SearchScreen() {
  const navigate = useNavigate();
  const { query, setQuery, response, excluded, toggleCategory, clearFilters, clear } = useSearch();

  // Autofocus the shared input when landing from Home.
  useEffect(() => {
    const el = document.getElementById("universal-search-input");
    el?.focus();
  }, []);

  const hasQuery = query.trim().length > 0;

  return (
    <AppShell>
      <ScreenHeader title="Search" subtitle="Creators · posts · marketplace · templates · effects · teams" />

      {/* Search input — the SAME shared query as Home */}
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          id="universal-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search creators, posts, listings, templates, effects…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          aria-label="Universal search"
        />
        {hasQuery && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      {/* Category filters with REAL counts */}
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Filter by category">
        {SEARCH_CATEGORIES.map((c) => {
          const count = response.counts[c];
          const active = !excluded.has(c);
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              onClick={() => toggleCategory(c)}
              className={
                active
                  ? "bg-forge shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold text-primary-foreground"
                  : "shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-muted-foreground"
              }
            >
              {SEARCH_CATEGORY_LABELS[c]} ({count})
            </button>
          );
        })}
        {excluded.size > 0 && (
          <button
            type="button"
            onClick={clearFilters}
            className="shrink-0 rounded-full border border-teal/40 bg-teal/10 px-3 py-1.5 text-[11px] font-semibold text-teal"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Results */}
      {!hasQuery ? (
        <div className="vz-card mx-4 p-8 text-center">
          <Search className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
          <p className="text-sm font-semibold">Search Vorzeliqzy</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Find creators, public posts, marketplace listings, templates and effects — real data
            from this device. Start typing above.
          </p>
        </div>
      ) : response.total === 0 ? (
        <div className="vz-card mx-4 p-8 text-center">
          <SearchX className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
          <p className="text-sm font-semibold">No results for “{query.trim()}”</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Nothing matched in creators, public posts, marketplace listings, templates or effects.
          </p>
          <button
            type="button"
            onClick={() => navigate({ to: "/" })}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold"
          >
            <ArrowLeft className="size-3" aria-hidden /> Back to home
          </button>
        </div>
      ) : (
        <>
          <p className="px-4 pb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {response.total} result{response.total === 1 ? "" : "s"} · on this device
          </p>
          <ul className="mx-4 space-y-2 pb-6" aria-label="Search results">
            {response.results.map((r) => (
              <ResultRow key={`${r.category}:${r.id}`} result={r} />
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}

function ResultRow({ result }: { result: SearchResult }) {
  const Icon = categoryIcon[result.category] ?? Sparkles;
  const label = SEARCH_CATEGORY_LABELS[result.category];

  // Deep links are type-mapped to EXISTING routes only (typed router).
  const templateMatch = result.route.startsWith("/edit?template=")
    ? decodeURIComponent(result.route.replace("/edit?template=", ""))
    : null;
  const creatorMatch = result.route.startsWith("/creator/")
    ? decodeURIComponent(result.route.replace("/creator/", ""))
    : null;

  const body = (
    <>
      <span
        className="grid size-10 shrink-0 place-items-center rounded-xl text-lg"
        style={{ background: result.thumb?.gradient || "oklch(0.2 0.02 265)" }}
        aria-hidden
      >
        {result.thumb?.icon || <Icon className="size-4 text-muted-foreground" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold">{result.title}</p>
        {result.description && (
          <p className="line-clamp-1 text-[11px] text-muted-foreground">{result.description}</p>
        )}
        <p className="mt-0.5 text-[10px] text-muted-foreground/60">
          {label}
          {result.meta ? ` · ${result.meta}` : ""}
          {result.ownerName ? ` · by ${result.ownerName}` : ""}
        </p>
      </div>
    </>
  );

  if (templateMatch) {
    return (
      <li>
        <Link
          to="/edit"
          search={{ template: templateMatch }}
          className="vz-card flex items-center gap-3 p-3 transition-colors hover:bg-surface-raised/60"
        >
          {body}
        </Link>
      </li>
    );
  }
  if (creatorMatch) {
    return (
      <li>
        <Link
          to="/creator/$username"
          params={{ username: creatorMatch }}
          className="vz-card flex items-center gap-3 p-3 transition-colors hover:bg-surface-raised/60"
        >
          {body}
        </Link>
      </li>
    );
  }
  return (
    <li>
      <Link to={result.route} className="vz-card flex items-center gap-3 p-3 transition-colors hover:bg-surface-raised/60">
        {body}
      </Link>
    </li>
  );
}
