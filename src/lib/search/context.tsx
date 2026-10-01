/**
 * Vorzeliqzy — Universal Search: React context
 * ────────────────────────────────────────────
 * ONE source of search behavior. Home's search bar and the /search route both
 * render through this provider — there is no second engine, no per-page
 * search systems. Local-first: scope is "local" until a real CloudBackend
 * search exists (no fake remote results).
 */

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAccount } from "@/lib/account/context";
import { resolveActingAccount } from "@/lib/creator-hub/store";
import { universalSearch } from "./search";
import { SEARCH_CATEGORIES, type SearchCategory, type SearchResponse } from "./types";

export interface SearchContextValue {
  /** The shared query — Home's input and the /search page stay in sync. */
  query: string;
  setQuery: (q: string) => void;
  /** Categories currently excluded from results (empty = all included). */
  excluded: ReadonlySet<SearchCategory>;
  toggleCategory: (c: SearchCategory) => void;
  clearFilters: () => void;
  /** Last response for the current query (deterministic). */
  response: SearchResponse;
  search: (text: string, categories?: readonly SearchCategory[]) => SearchResponse;
  clear: () => void;
}

const SearchContext = createContext<SearchContextValue | null>(null);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [excluded, setExcluded] = useState<ReadonlySet<SearchCategory>>(new Set());

  // Resolved through the EXISTING identity boundary (same as the collaboration
  // context) — the workspace adapter is scoped to the searcher's own teams.
  const account = useAccount();
  const actingAccountId = useMemo(
    () =>
      resolveActingAccount({
        status: account.session.status,
        accountId: account.session.accountId,
      })?.accountId ?? null,
    [account.session.status, account.session.accountId],
  );

  const toggleCategory = useCallback((c: SearchCategory) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  }, []);

  const clearFilters = useCallback(() => setExcluded(new Set()), []);

  const search = useCallback(
    (text: string, categories?: readonly SearchCategory[]): SearchResponse =>
      universalSearch(text, { categories, actingAccountId }),
    [actingAccountId],
  );

  const response = useMemo(
    () =>
      universalSearch(query, {
        categories: excluded.size === 0 ? SEARCH_CATEGORIES : SEARCH_CATEGORIES.filter((c) => !excluded.has(c)),
        actingAccountId,
      }),
    [query, excluded, actingAccountId],
  );

  const clear = useCallback(() => {
    setQuery("");
    setExcluded(new Set());
  }, []);

  const value = useMemo<SearchContextValue>(
    () => ({ query, setQuery, excluded, toggleCategory, clearFilters, response, search, clear }),
    [query, excluded, toggleCategory, clearFilters, response, search, clear],
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearch must be used inside <SearchProvider>");
  return ctx;
}
