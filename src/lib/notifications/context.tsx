/**
 * Vorzeliqzy — Notifications Center: React context
 * ────────────────────────────────────────────────
 * Bridges REAL ecosystem events to notification records using the EXISTING
 * acting-identity boundary (session acc_* else legacy device usr_*) — no
 * second identity, no second provider tree. Events are derived from
 * persisted Creator Hub / Marketplace records (follows, public-post likes,
 * listing state changes), never fabricated.
 *
 * Creator Hub's contract-only events (buildCreatorHubEvent) are honored:
 * their types map 1:1 onto notification types and their semantics
 * (actor/subject/post references) are preserved — persistence is additive.
 *
 * CLOUD HONESTY: with no CloudBackend configured, notifications are
 * device-local and the UI says so. No fake delivery.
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
import {
  loadCreatorFollows,
  loadCreatorPostLikes,
  loadCreatorPosts,
  resolveActingAccount,
} from "@/lib/creator-hub/store";
import {
  deleteNotification,
  listingStateEventKeys,
  loadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATIONS_CLOUD_READY,
  recordNotification,
} from "./store";
import type { Notification } from "./types";

export interface NotificationsContextValue {
  notifications: Notification[];
  unread: number;
  /** Honest cloud status — never claims delivery that doesn't exist. */
  cloudStatus: { ready: boolean; message: string };
  markRead: (id: string) => void;
  markAllRead: () => void;
  dismiss: (id: string) => void;
  refresh: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => {
    setTick((t) => t + 1);
  }, []);

  const acting = useMemo(
    () =>
      resolveActingAccount({
        status: account.session.status,
        accountId: account.session.accountId,
      }),
    [account.session.status, account.session.accountId],
  );

  /**
   * Derives notifications from REAL events. Deterministic event keys make
   * this replay-safe: the same underlying event (follow record, like record,
   * listing state) maps to ONE persisted record.
   */
  useEffect(() => {
    if (!acting) {
      setNotifications([]);
      return;
    }
    const me = acting.accountId;

    // 1. Creator Hub: someone followed me (real follow records).
    for (const f of loadCreatorFollows()) {
      if (f.followedAccountId === me) {
        recordNotification({
          type: "creator.followed",
          recipientAccountId: me,
          recipientKind: acting.kind,
          eventKey: `${f.followerAccountId}:${f.followedAccountId}`,
          title: "New follower",
          body: `${f.followerAccountId} started following your work.`,
          actorName: f.followerAccountId,
          actorAccountId: f.followerAccountId,
          route: `/creator/${encodeURIComponent(f.followerAccountId)}`,
        });
      }
    }

    // 2. Creator Hub: my PUBLIC posts were liked (real like records; private
    //    posts never produce notifications — visibility respected, brief §10).
    const myPosts = loadCreatorPosts().filter(
      (p) => p.creatorAccountId === me && p.visibility === "public" && p.status === "active",
    );
    for (const like of loadCreatorPostLikes()) {
      const post = myPosts.find((p) => p.id === like.postId);
      if (post && like.accountId !== me) {
        recordNotification({
          type: "post.liked",
          recipientAccountId: me,
          recipientKind: acting.kind,
          eventKey: `${like.accountId}:${post.id}`,
          title: "Post liked",
          body: `${like.accountId} liked "${post.title}".`,
          actorName: like.accountId,
          actorAccountId: like.accountId,
          targetName: post.title,
          route: `/creator/${encodeURIComponent(me)}`,
        });
      }
    }

    // 3. Marketplace: my listings' real state changes (published/unpublished).
    for (const ev of listingStateEventKeys(me)) {
      recordNotification({
        type:
          ev.state === "published"
            ? "marketplace.listing_published"
            : "marketplace.listing_unpublished",
        recipientAccountId: me,
        recipientKind: acting.kind,
        eventKey: ev.key,
        title: ev.state === "published" ? "Listing published" : "Listing unpublished",
        body: `"${ev.title}" is now ${ev.state}.`,
        targetName: ev.title,
        route: "/marketplace/sell",
      });
    }

    setNotifications(loadNotifications());
    // Recompute when the acting identity changes or refresh() is requested
    // (acting is memoized on session status/accountId, so identity is stable).
  }, [acting, tick]);

  const markRead = useCallback(
    (id: string) => {
      markNotificationRead(id);
      refresh();
    },
    [refresh],
  );

  const markAllRead = useCallback(() => {
    markAllNotificationsRead();
    refresh();
  }, [refresh]);

  const dismiss = useCallback(
    (id: string) => {
      deleteNotification(id);
      refresh();
    },
    [refresh],
  );

  const myNotifications = useMemo(
    () => notifications.filter((n) => n.recipientAccountId === acting?.accountId),
    [notifications, acting?.accountId],
  );

  const unread = useMemo(() => myNotifications.filter((n) => !n.read).length, [myNotifications]);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      notifications: myNotifications,
      unread,
      cloudStatus: {
        ready: NOTIFICATIONS_CLOUD_READY,
        message: NOTIFICATIONS_CLOUD_READY
          ? "Cloud notifications connected."
          : "Notifications are currently available on this device.",
      },
      markRead,
      markAllRead,
      dismiss,
      refresh,
    }),
    [myNotifications, unread, markRead, markAllRead, dismiss, refresh],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used inside <NotificationsProvider>");
  return ctx;
}
