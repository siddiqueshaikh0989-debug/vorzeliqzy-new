/**
 * Vorzeliqzy — Creator Hub: React context
 * ───────────────────────────────────────
 * Thin reactive layer over the Creator Hub store. Reuses the ONE Account
 * Foundation (session, device identity, sync state machine) — it creates no
 * identity and no sync system of its own.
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
import { useAccount } from "@/lib/account/context";
import { usePlan } from "@/lib/entitlements";
import { loadSyncStatus } from "@/lib/account/sync";
import type { SyncStatusDetail } from "@/lib/account/types";
import {
  discoverPosts,
  followCreator,
  hasLiked as storeHasLiked,
  isFollowing as storeIsFollowing,
  likeCount as storeLikeCount,
  likePost,
  listCreators as listCreatorsSafe,
  loadCreatorFollows as loadCreatorFollowsLocal,
  loadCreatorPosts,
  publishCreatorPost,
  resolveActingAccount,
  unfollowCreator,
  unlikePost,
  updateCreatorPost,
  deleteCreatorPost,
  type CreatorSummary,
  type DiscoveryQuery,
} from "./store";
import { listCreatorStoreListings } from "./integration";
import { buildCreatorHubEvent, type CreatorHubEvent, type CreatorPostInput } from "./types";
import type { CreatorPost } from "./types";

export interface PublishOutcome {
  ok: boolean;
  error: string | null;
  post: CreatorPost | null;
  /** Always false until a real backend exists — UI must label posts LOCAL. */
  cloudPublished: boolean;
}

export interface CreatorHubContextValue {
  /** Derived acting account (session account, else legacy local identity). */
  actingAccount: { accountId: string; kind: "session-account" | "local-identity" } | null;
  isSignedInToCloud: boolean;
  /** Real account-session sync state, surfaced for honest badges. */
  syncStatus: SyncStatusDetail;
  posts: CreatorPost[];
  follows: string[]; // account IDs this acting account follows
  /** Creators derived from real posts/follows — empty when none exist. */
  creators: CreatorSummary[];
  listCreatorStore: (sellerId: string) => ReturnType<typeof listCreatorStoreListings>;
  publish: (
    input: CreatorPostInput,
    opts?: { creatorName?: string | undefined },
  ) => Promise<PublishOutcome>;
  updatePost: (
    postId: string,
    patch: Partial<Pick<CreatorPost, "title" | "caption" | "visibility" | "mediaRef" | "listingId">>,
  ) => { ok: boolean; error: string | null };
  deletePost: (postId: string) => { ok: boolean; error: string | null };
  toggleFollow: (targetAccountId: string) => { ok: boolean; following: boolean; error: string | null };
  isFollowing: (targetAccountId: string) => boolean;
  toggleLike: (postId: string) => { ok: boolean; liked: boolean; error: string | null };
  likeCount: (postId: string) => number;
  hasLiked: (postId: string) => boolean;
  discover: (query: DiscoveryQuery) => CreatorPost[];
  /** Notification event CONTRACTS only (no delivery, no feed). */
  buildEvent: CreatorHubContextBuildEvent;
  reload: () => void;
}

type CreatorHubContextBuildEvent = (
  type: "creator.followed" | "post.liked" | "post.published",
  targetAccountId?: string,
  postId?: string,
) => CreatorHubEvent;

const CreatorHubContext = createContext<CreatorHubContextValue | null>(null);

export function CreatorHubProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const { tier } = usePlan();
  const [posts, setPosts] = useState<CreatorPost[]>([]);
  const [followIds, setFollowIds] = useState<string[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatusDetail>(() => loadSyncStatus());

  const actingAccount = useMemo(
    () =>
      resolveActingAccount({
        status: account.session.status,
        accountId: account.session.accountId,
      }),
    [account.session.status, account.session.accountId],
  );

  const reload = useCallback(() => {
    setPosts(loadCreatorPosts());
    const acting = resolveActingAccount({
      status: account.session.status,
      accountId: account.session.accountId,
    });
    setFollowIds(
      acting
        ? loadCreatorFollowsLocal().filter((f) => f.followerAccountId === acting.accountId).map((f) => f.followedAccountId)
        : [],
    );
    setSyncStatus(loadSyncStatus());
  }, [account.session.status, account.session.accountId]);

  /** Stable reference (read-only passthrough to the marketplace store API). */
  const listCreatorStore = useCallback(
    (sellerId: string) => listCreatorStoreListings(sellerId),
    [],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const publish = useCallback(
    async (
      input: CreatorPostInput,
      opts?: { creatorName?: string | undefined },
    ): Promise<PublishOutcome> => {
      const result = await publishCreatorPost(
        { status: account.session.status, accountId: account.session.accountId },
        input,
        {
          creatorName:
            opts?.creatorName ??
            account.profile?.displayName ??
            account.deviceIdentity?.sellerName ??
            "Creator",
        },
      );
      reload();
      return {
        ok: result.ok,
        error: result.error,
        post: result.post,
        cloudPublished: false,
      };
    },
    [account.session.status, account.session.accountId, account.profile, account.deviceIdentity, reload],
  );

  const updatePost = useCallback(
    (postId: string, patch: Parameters<typeof updateCreatorPost>[2]) => {
      if (!actingAccount) return { ok: false, error: "Sign in required." };
      const r = updateCreatorPost(actingAccount.accountId, postId, patch);
      reload();
      return r;
    },
    [actingAccount, reload],
  );

  const deletePost = useCallback(
    (postId: string) => {
      if (!actingAccount) return { ok: false, error: "Sign in required." };
      const r = deleteCreatorPost(actingAccount.accountId, postId);
      reload();
      return r;
    },
    [actingAccount, reload],
  );

  const toggleFollow = useCallback(
    (targetAccountId: string) => {
      if (!actingAccount) return { ok: false, following: false, error: "Sign in required." };
      const currently = storeIsFollowing(actingAccount.accountId, targetAccountId);
      const r = currently
        ? unfollowCreator(actingAccount.accountId, targetAccountId)
        : followCreator(actingAccount.accountId, targetAccountId);
      reload();
      return {
        ok: r.ok,
        following: !currently && r.ok,
        error: r.error,
      };
    },
    [actingAccount, reload],
  );

  const toggleLike = useCallback(
    (postId: string) => {
      if (!actingAccount) return { ok: false, liked: false, error: "Sign in required." };
      const currently = storeHasLiked(actingAccount.accountId, postId);
      const r = currently ? unlikePost(actingAccount.accountId, postId) : likePost(actingAccount.accountId, postId);
      reload();
      return { ok: r.ok, liked: !currently && r.ok, error: r.error };
    },
    [actingAccount, reload],
  );

  const value = useMemo<CreatorHubContextValue>(
    () => ({
      actingAccount,
      isSignedInToCloud: account.isSignedIn,
      syncStatus,
      posts,
      follows: followIds,
      creators: listCreatorsSafe(),
      listCreatorStore,
      publish,
      updatePost,
      deletePost,
      toggleFollow,
      isFollowing: (targetAccountId: string) =>
        actingAccount ? storeIsFollowing(actingAccount.accountId, targetAccountId) : false,
      toggleLike,
      likeCount: (postId: string) => storeLikeCount(postId),
      hasLiked: (postId: string) =>
        actingAccount ? storeHasLiked(actingAccount.accountId, postId) : false,
      discover: discoverPosts,
      buildEvent: (type, targetAccountId, postId) =>
        buildCreatorHubEvent(
          type,
          actingAccount?.accountId ?? "unknown",
          targetAccountId ?? actingAccount?.accountId ?? "unknown",
          postId,
        ),
      reload,
    }),
    [
      actingAccount,
      account.isSignedIn,
      syncStatus,
      posts,
      followIds,
      listCreatorStore,
      publish,
      updatePost,
      deletePost,
      toggleFollow,
      toggleLike,
      reload,
    ],
  );

  // Tier is read to keep the provider consistent with the entitlement system;
  // Creator Hub adds NO new entitlement rules and changes NO tier gating.
  void tier;
  return <CreatorHubContext.Provider value={value}>{children}</CreatorHubContext.Provider>;
}

export function useCreatorHub(): CreatorHubContextValue {
  const ctx = useContext(CreatorHubContext);
  if (!ctx) throw new Error("useCreatorHub must be used inside <CreatorHubProvider>");
  return ctx;
}
