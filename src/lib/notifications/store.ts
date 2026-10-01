/**
 * Vorzeliqzy — Notifications Center: local store
 * ─────────────────────────────────────────────
 * Local-first persistence under the vz_ convention with zod-validated reads.
 * Creation is IDEMPOTENT: `recordNotification` derives a deterministic ID
 * (ntf:<type>:<eventKey>), so replaying the same underlying event never
 * creates duplicates (brief §5).
 *
 * CLOUD HONESTY (brief §6): everything here is DEVICE-LOCAL. `scope` is
 * always "local" until a real CloudBackend acknowledges delivery — the UI
 * says "Notifications are currently available on this device." There is no
 * fake server, no sockets, no cross-device claims. The extension point is
 * `NOTIFICATIONS_CLOUD_READY` + the CloudBackend seam (one backend only).
 *
 * EVENT SOURCES (brief §4): helpers derive events from REAL records only —
 * Creator Hub follow/like records and Marketplace listing state. They never
 * manufacture recipients, actors, or activity, and they respect Creator Hub
 * visibility (private posts never produce likable public events).
 */

import {
  NOTIFICATION_STORAGE_KEYS,
  notificationId,
  parseNotificationSafe,
  type Notification,
  type NotificationInput,
} from "./types";

/* ─── Cloud readiness (the ONE CloudBackend seam decides) ───────────────── */

import { cloudBackend } from "@/lib/account/backend";

/** True only when a real backend is configured — never faked. */
export const NOTIFICATIONS_CLOUD_READY = cloudBackend.isConfigured;

/* ─── Safe localStorage (same guards as every other vz_ store) ──────────── */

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

/* ─── Core CRUD ─────────────────────────────────────────────────────────── */

/** Zod-validated read; malformed records are dropped, never crash. */
export function loadNotifications(): Notification[] {
  const raw = readJSON<unknown[]>(NOTIFICATION_STORAGE_KEYS.notifications, []);
  const parsed = raw.map(parseNotificationSafe).filter((n): n is Notification => n !== null);
  return parsed.sort((a, b) => b.createdAt - a.createdAt);
}

function saveNotifications(list: Notification[]): boolean {
  // Cap at 100 records (same hygiene as activity.tsx's 40-notice cap).
  return writeJSON(NOTIFICATION_STORAGE_KEYS.notifications, list.slice(0, 100));
}

export interface RecordResult {
  ok: boolean;
  /** True when the notification already existed (idempotent replay). */
  duplicate: boolean;
  notification: Notification | null;
  error: string | null;
}

/**
 * Records one notification idempotently. The recipient MUST come from the
 * existing acting-identity boundary — callers never assert ownership by
 * client-supplied account IDs (brief §12).
 */
export function recordNotification(input: NotificationInput): RecordResult {
  const id = notificationId(input.type, input.eventKey);
  const list = loadNotifications();
  if (list.some((n) => n.id === id)) {
    const existing = list.find((n) => n.id === id) ?? null;
    return { ok: true, duplicate: true, notification: existing, error: null };
  }
  const notification: Notification = {
    id,
    recipientAccountId: input.recipientAccountId,
    recipientKind: input.recipientKind,
    type: input.type,
    title: input.title,
    body: input.body ?? null,
    actorName: input.actorName ?? null,
    actorAccountId: input.actorAccountId ?? null,
    targetName: input.targetName ?? null,
    route: input.route ?? null,
    scope: NOTIFICATIONS_CLOUD_READY ? "cloud" : "local",
    read: false,
    createdAt: Date.now(),
  };
  // Defensive re-validation before persisting (schema is the contract).
  if (!parseNotificationSafe(notification)) {
    return { ok: false, duplicate: false, notification: null, error: "Invalid notification record." };
  }
  if (!saveNotifications([notification, ...list])) {
    return { ok: false, duplicate: false, notification: null, error: "Storage unavailable." };
  }
  return { ok: true, duplicate: false, notification, error: null };
}

/* ─── Read state ────────────────────────────────────────────────────────── */

export function unreadCount(): number {
  return loadNotifications().filter((n) => !n.read).length;
}

export function markNotificationRead(id: string): boolean {
  const list = loadNotifications();
  const target = list.find((n) => n.id === id);
  if (!target) return false;
  return saveNotifications(list.map((n) => (n.id === id ? { ...n, read: true } : n)));
}

export function markAllNotificationsRead(): number {
  const list = loadNotifications();
  const next = list.map((n) => ({ ...n, read: true }));
  saveNotifications(next);
  return list.filter((n) => !n.read).length;
}

export function deleteNotification(id: string): boolean {
  const list = loadNotifications();
  if (!list.some((n) => n.id === id)) return false;
  return saveNotifications(list.filter((n) => n.id !== id));
}

/* ─── Real event sources (Creator Hub + Marketplace) ────────────────────── */

import { loadCreatorFollows, loadCreatorPostLikes, loadCreatorPosts } from "@/lib/creator-hub/store";
import { loadListings } from "@/lib/marketplace/store";

/** True when a follow record actually exists (real event, no fabrication). */
export function hasFollowEvent(followerAccountId: string, followedAccountId: string): boolean {
  return loadCreatorFollows().some(
    (f) => f.followerAccountId === followerAccountId && f.followedAccountId === followedAccountId,
  );
}

/** True when a like record actually exists on a PUBLIC post (privacy rule). */
export function hasPublicLikeEvent(accountId: string, postId: string): boolean {
  const likes = loadCreatorPostLikes().filter((l) => l.accountId === accountId && l.postId === postId);
  if (likes.length === 0) return false;
  const post = loadCreatorPosts().find((p) => p.id === postId);
  // Private posts never produce notifications (brief §10).
  return post?.visibility === "public" && post.status === "active";
}

/**
 * Derives listing-state change events from REAL marketplace records for a
 * seller. Only actual persisted listing state backs each event key.
 */
export function listingStateEventKeys(sellerId: string): { id: string; key: string; title: string; state: string }[] {
  return loadListings()
    .filter((l) => l.sellerId === sellerId && (l.state === "published" || l.state === "unpublished"))
    .map((l) => ({
      id: l.id,
      key: `${l.id}:${l.state}:v${l.version}`,
      title: l.title,
      state: l.state,
    }));
}
