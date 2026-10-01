/**
 * Vorzeliqzy Marketplace — React context
 * ──────────────────────────────────────
 * Thin reactive layer over the store. Follows the pattern of other lib
 * providers in this app (entitlements.tsx, activity.tsx): state loaded from
 * persistence in a mount effect, re-read after mutations.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  MarketplaceListing,
  MarketplaceOwnership,
  MarketplaceTransaction,
  PurchaseRequest,
  PurchaseStatus,
} from "./types";
import {
  loadIdentity,
  saveIdentity,
  loadListings,
  loadOwnership,
  loadTransactions,
  loadPurchases,
  sellerAccounting,
  isOwned as storeIsOwned,
  type PurchaseOutcome,
} from "./store";

export interface MarketplaceContextValue {
  identity: { userId: string; sellerName: string };
  listings: MarketplaceListing[];
  ownership: MarketplaceOwnership[];
  transactions: MarketplaceTransaction[];
  purchases: Pick<PurchaseRequest, "requestId" | "status">[];
  refresh: () => void;
  isOwned: (productId: string) => boolean;
  sellerStats: {
    salesCount: number;
    grossMinor: number;
    feeMinor: number;
    netMinor: number;
    transactions: MarketplaceTransaction[];
  };
  /** Re-reads persisted state; call after store mutations. */
  reload: () => void;
  updateSellerName: (name: string) => void;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState({ userId: "", sellerName: "My Studio" });
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [ownership, setOwnership] = useState<MarketplaceOwnership[]>([]);
  const [transactions, setTransactions] = useState<MarketplaceTransaction[]>([]);
  const [purchases, setPurchases] = useState<Pick<PurchaseRequest, "requestId" | "status">[]>([]);
  const [ready, setReady] = useState(false);

  const reload = useCallback(() => {
    const id = loadIdentity();
    setIdentity({ userId: id.userId, sellerName: id.sellerName });
    setListings(loadListings());
    setOwnership(loadOwnership());
    setTransactions(loadTransactions());
    setPurchases(loadPurchases().map((p) => ({ requestId: p.requestId, status: p.status })));
  }, []);

  useEffect(() => {
    reload();
    setReady(true);
  }, [reload]);

  const isOwned = useCallback((productId: string) => storeIsOwned(identity.userId, productId), [identity.userId]);

  const sellerStats = useMemo(
    () => sellerAccounting(identity.userId, transactions),
    [identity.userId, transactions],
  );

  const updateSellerName = useCallback(
    (name: string) => {
      const current = loadIdentity();
      saveIdentity({ ...current, sellerName: name.trim() || "My Studio" });
      setIdentity((s) => ({ ...s, sellerName: name.trim() || "My Studio" }));
    },
    [],
  );

  const value = useMemo<MarketplaceContextValue>(
    () => ({
      identity,
      listings,
      ownership,
      transactions,
      purchases,
      refresh: reload,
      isOwned,
      sellerStats,
      reload,
      updateSellerName,
    }),
    [identity, listings, ownership, transactions, purchases, isOwned, sellerStats, reload, updateSellerName],
  );

  void ready;
  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplace(): MarketplaceContextValue {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error("useMarketplace must be used inside <MarketplaceProvider>");
  return ctx;
}

export type { PurchaseOutcome };
