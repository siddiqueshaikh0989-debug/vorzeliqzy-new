/**
 * Vorzeliqzy — Notifications Center: data models
 * ─────────────────────────────────────────────
 * ONE notifications layer on the existing foundation:
 *  - Identity: the EXISTING acting-identity boundary (session acc_* else
 *    legacy device usr_*). No second identity system.
 *  - Cloud: the ONE CloudBackend seam from Account Foundation. With no
 *    backend configured, notifications are honestly DEVICE-LOCAL — never
 *    "delivered", never cross-device, no fake sockets/servers.
 *  - Extends (does not replace) Creator Hub's contract-only event model
 *    (creator.followed / post.liked / post.published) and reads REAL
 *    marketplace/creator-hub records for legitimate recipients.
 *
 * PRIVACY (brief §10): private posts never leak. Notification content is
 * derived only from records the recipient is allowed to see; safe parsers
 * drop malformed records instead of crashing.
 */

import { z } from "zod";

/* ─── Notification types — ONLY currently existing ecosystem events ──────── */

export type NotificationType =
  // Creator Hub (real follow/like/publish events on local records)
  | "creator.followed"
  | "post.liked"
  | "post.published"
  // Marketplace (real listing state changes performed by the seller)
  | "marketplace.listing_published"
  | "marketplace.listing_unpublished"
  // System (real account/sync state changes only)
  | "system.account";

export const NOTIFICATION_TYPES: NotificationType[] = [
  "creator.followed",
  "post.liked",
  "post.published",
  "marketplace.listing_published",
  "marketplace.listing_unpublished",
  "system.account",
];

/* ─── Identity kind (mirrors the existing boundary, no new semantics) ────── */

export type ActingIdentityKind = "session-account" | "local-identity";

/* ─── The notification record ───────────────────────────────────────────── */

export interface Notification {
  /** Deterministic for idempotency: ntf:<type>:<eventKey> (brief §5). */
  id: string;
  /** Recipient = acting identity at event time (never client-asserted). */
  recipientAccountId: string;
  recipientKind: ActingIdentityKind;
  type: NotificationType;
  title: string;
  body: string | null;
  /** Actor display name when legitimately known (never fabricated). */
  actorName: string | null;
  actorAccountId: string | null;
  /** Target display name when legitimately known (never fabricated). */
  targetName: string | null;
  /** Deep-link route (only existing routes; null when none applies). */
  route: string | null;
  /** local = created on this device; cloud = acknowledged by a real backend. */
  scope: "local" | "cloud";
  read: boolean;
  createdAt: number;
}

/* ─── Zod schemas (persisted records validated before use, brief §11) ───── */

export const notificationSchema = z.object({
  id: z
    .string()
    .min(5)
    .max(120)
    .regex(/^ntf:[A-Za-z0-9._-]+:[A-Za-z0-9._:-]+$/, "Deterministic ntf:<type>:<eventKey> ID required"),
  recipientAccountId: z.string().min(3).max(64),
  recipientKind: z.enum(["session-account", "local-identity"]),
  type: z.enum([
    "creator.followed",
    "post.liked",
    "post.published",
    "marketplace.listing_published",
    "marketplace.listing_unpublished",
    "system.account",
  ]),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().max(400).nullable(),
  actorName: z.string().trim().max(40).nullable(),
  actorAccountId: z.string().min(3).max(64).nullable(),
  targetName: z.string().trim().max(80).nullable(),
  /** Only existing in-app routes are permitted. */
  route: z
    .string()
    .max(200)
    .regex(/^\/[A-Za-z0-9/_$.-]*$/, "Route must be an in-app absolute path")
    .nullable(),
  scope: z.enum(["local", "cloud"]),
  read: z.boolean(),
  createdAt: z.number().int().positive(),
});

/** Malformed persisted records are dropped safely (never crash the UI). */
export function parseNotificationSafe(raw: unknown): Notification | null {
  const r = notificationSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/* ─── Storage (vz_ convention, versioned) ───────────────────────────────── */

export const NOTIFICATION_STORAGE_KEYS = {
  notifications: "vz_notifications.items.v1",
} as const;

/* ─── Event → notification input contracts ──────────────────────────────── */

export interface NotificationInput {
  type: NotificationType;
  /** Recipient (resolved via the acting-identity boundary by the caller). */
  recipientAccountId: string;
  recipientKind: ActingIdentityKind;
  /** Deterministic event key; the same underlying event maps to one record. */
  eventKey: string;
  title: string;
  body?: string | null | undefined;
  actorName?: string | null | undefined;
  actorAccountId?: string | null | undefined;
  targetName?: string | null | undefined;
  route?: string | null | undefined;
}

/** Builds the deterministic id used for idempotent creation (brief §5). */
export function notificationId(type: NotificationType, eventKey: string): string {
  return `ntf:${type}:${eventKey}`;
}
