/**
 * Vorzeliqzy — Organic Growth & Viral Loop Foundation: data models
 * ─────────────────────────────────────────────────────────────────
 * ONE local-first growth layer (share cards, referrals, challenges, promo
 * generation, analytics) on the EXISTING infrastructure:
 *  - Identity: the existing acting-identity boundary (acc_* / usr_*).
 *  - Projects: references into the existing project system — never copies.
 *  - Showcase: read-only surfacing of EXISTING Creator Hub public posts.
 *  - Cloud: additive datasets on the ONE CloudBackend seam; with no backend
 *    everything is honestly DEVICE-LOCAL.
 *
 * HONESTY RULES (brief §3, §5, §9, §15):
 *  - No fabricated previews, views, creators, likes, engagement or virality.
 *  - No external share is ever claimed successful without a real provider;
 *    the share-card model distinguishes local / share-intent / published and
 *    NOTHING in this app can set "published" (no public hosting exists).
 *  - Referrals carry no rewards and no payouts (monetization untouched).
 *  - Analytics records only real user actions, is consent-gated, and is
 *    labeled device-only while no cloud analytics backend exists.
 */

import { z } from "zod";

/* ─── Identity (mirrors the existing boundary; no new semantics) ─────────── */

export type ActingIdentityKind = "session-account" | "local-identity";

export interface ActingIdentity {
  accountId: string; // acc_* (session) or usr_* (legacy device identity)
  kind: ActingIdentityKind;
}

/* ─── Output types (genuine creator outputs this system can reference) ───── */

export const GROWTH_OUTPUT_TYPES = [
  "video",
  "photo",
  "audio",
  "animation",
  "template",
  "effect",
  "other",
] as const;
export type GrowthOutputType = (typeof GROWTH_OUTPUT_TYPES)[number];

export const growthOutputTypeSchema = z.enum(GROWTH_OUTPUT_TYPES);

/* ─── Share cards ────────────────────────────────────────────────────────── */

/**
 * Share-card state machine. `published` is part of the model for the future
 * real-hosting seam but is UNREACHABLE in this app: no public hosting or
 * external share provider exists, so nothing may set it (brief §3).
 */
export const SHARE_CARD_STATES = ["local", "share_intent", "published"] as const;
export type ShareCardState = (typeof SHARE_CARD_STATES)[number];

export interface ShareCard {
  /** Deterministic: sc:<outputType>:<outputRef> (idempotent per output). */
  shareCardId: string;
  accountId: string;
  accountKind: ActingIdentityKind;
  outputType: GrowthOutputType;
  /** Reference into the EXISTING output system (e.g. project-store proj_* id). */
  outputRef: string;
  /** Title copied from the real output at card-creation time. */
  title: string;
  /** Safe in-app deep link (allowlist-validated; never an invented URL). */
  route: string;
  /** Optional CSS-gradient preview consistent with app thumb conventions. */
  previewGradient: string;
  /** Fixed deterministic attribution. */
  attribution: "Made with Vorzeliqzy";
  state: ShareCardState;
  /** local = device-only; cloud = acknowledged by a real backend (never today). */
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const shareCardSchema = z.object({
  shareCardId: z
    .string()
    .min(5)
    .max(200)
    .regex(/^sc:[A-Za-z0-9._:-]+$/, "Deterministic sc:<outputType>:<outputRef> ID required"),
  accountId: z.string().min(3).max(64),
  accountKind: z.enum(["session-account", "local-identity"]),
  outputType: growthOutputTypeSchema,
  outputRef: z.string().min(1).max(120),
  title: z.string().trim().min(1).max(120),
  route: z.string().min(1).max(200),
  previewGradient: z.string().max(300),
  attribution: z.literal("Made with Vorzeliqzy"),
  state: z.enum(["local", "share_intent", "published"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/* ─── Referrals ──────────────────────────────────────────────────────────── */

export interface Referral {
  /** Deterministic per identity: ref:<accountId>. */
  referralId: string;
  accountId: string;
  accountKind: ActingIdentityKind;
  /** Deterministic human-sharable code derived from the identity. */
  code: string;
  scope: "local" | "cloud";
  createdAt: number;
}

export const referralSchema = z.object({
  referralId: z
    .string()
    .min(5)
    .max(120)
    .regex(/^ref:[A-Za-z0-9._:-]+$/, "Deterministic ref:<accountId> ID required"),
  accountId: z.string().min(3).max(64),
  accountKind: z.enum(["session-account", "local-identity"]),
  code: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .regex(/^VZ-[A-Za-z0-9]+$/, "VZ- prefixed referral code required"),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
});

/** Referral lifecycle: created → attributed → completed (provider-dependent). */
export const REFERRAL_EVENT_TYPES = [
  "referral_created",
  "referral_attributed",
  "referral_completed",
] as const;
export type ReferralEventType = (typeof REFERRAL_EVENT_TYPES)[number];

export interface ReferralEvent {
  /** Deterministic: grev:<type>:<code>:<subjectAccountId|self>. */
  referralEventId: string;
  type: ReferralEventType;
  code: string;
  /** The referrer (owner of the code) — derived from the stored referral. */
  referrerAccountId: string;
  /** The new identity attributed to the code; null for created events. */
  referredAccountId: string | null;
  /**
   * `completed` requires global verification (a real backend confirming the
   * referred identity) and is UNREACHABLE while cloud is unconfigured.
   */
  status: "recorded";
  scope: "local" | "cloud";
  timestamp: number;
}

export const referralEventSchema = z.object({
  referralEventId: z
    .string()
    .min(5)
    .max(220)
    .regex(/^grev:[A-Za-z0-9._:-]+$/, "Deterministic grev: ID required"),
  type: z.enum(REFERRAL_EVENT_TYPES),
  code: z.string().min(4).max(32),
  referrerAccountId: z.string().min(3).max(64),
  referredAccountId: z.string().min(3).max(64).nullable(),
  status: z.literal("recorded"),
  scope: z.enum(["local", "cloud"]),
  timestamp: z.number().int().positive(),
});

/* ─── Challenges ─────────────────────────────────────────────────────────── */

export const CHALLENGE_STATUSES = ["active", "closed"] as const;
export type ChallengeStatus = (typeof CHALLENGE_STATUSES)[number];

export interface Challenge {
  challengeId: string; // ch_<base32>
  /** Owner = acting identity at creation time (never client-asserted). */
  ownerAccountId: string;
  ownerKind: ActingIdentityKind;
  title: string;
  description: string;
  creationType: GrowthOutputType;
  /** Human-readable rules (no automated enforcement is claimed). */
  rules: string[];
  startsAt: number;
  endsAt: number;
  visibility: "public" | "private";
  status: ChallengeStatus;
  /** Moderation-ready state (same shape as jobs; nothing auto-moderates). */
  contentStatus: "active" | "hidden" | "removed";
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const challengeSchema = z.object({
  challengeId: z
    .string()
    .min(3)
    .max(64)
    .regex(/^ch_[A-Za-z0-9]+$/, "ch_ prefixed ID required"),
  ownerAccountId: z.string().min(3).max(64),
  ownerKind: z.enum(["session-account", "local-identity"]),
  title: z.string().trim().min(6, "Challenge title must be at least 6 characters").max(90),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(2000),
  creationType: growthOutputTypeSchema,
  rules: z.array(z.string().trim().min(1).max(200)).max(10),
  startsAt: z.number().int().positive(),
  endsAt: z.number().int().positive(),
  visibility: z.enum(["public", "private"]),
  status: z.enum(["active", "closed"]),
  contentStatus: z.enum(["active", "hidden", "removed"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

export const challengeInputSchema = z.object({
  title: z.string().trim().min(6, "Challenge title must be at least 6 characters").max(90),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(2000),
  creationType: growthOutputTypeSchema,
  rules: z.array(z.string().trim().min(1).max(200)).max(10, "Maximum 10 rules"),
  durationDays: z.number().int().min(1).max(90),
  visibility: z.enum(["public", "private"]),
});

export type ChallengeInput = z.infer<typeof challengeInputSchema>;

/** Deterministic participation: part:<challengeId>:<accountId>. */
export interface ChallengeParticipation {
  participationId: string;
  challengeId: string;
  accountId: string;
  accountKind: ActingIdentityKind;
  scope: "local" | "cloud";
  createdAt: number;
}

export const challengeParticipationSchema = z.object({
  participationId: z
    .string()
    .min(5)
    .max(220)
    .regex(/^part:[A-Za-z0-9._:-]+$/, "Deterministic part: ID required"),
  challengeId: z.string().min(3).max(64),
  accountId: z.string().min(3).max(64),
  accountKind: z.enum(["session-account", "local-identity"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
});

/** Deterministic submission: sub:<challengeId>:<accountId>:<outputRef>. */
export interface ChallengeSubmission {
  submissionId: string;
  challengeId: string;
  accountId: string;
  accountKind: ActingIdentityKind;
  outputType: GrowthOutputType;
  /** Reference into the existing output system — never a copy. */
  outputRef: string;
  title: string;
  scope: "local" | "cloud";
  createdAt: number;
}

export const challengeSubmissionSchema = z.object({
  submissionId: z
    .string()
    .min(5)
    .max(250)
    .regex(/^sub:[A-Za-z0-9._:-]+$/, "Deterministic sub: ID required"),
  challengeId: z.string().min(3).max(64),
  accountId: z.string().min(3).max(64),
  accountKind: z.enum(["session-account", "local-identity"]),
  outputType: growthOutputTypeSchema,
  outputRef: z.string().min(1).max(120),
  title: z.string().trim().min(1).max(120),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
});

/* ─── Promo content (deterministic template generation — NOT AI) ─────────── */

export interface PromoContent {
  /** Deterministic: promo:<outputType>:<outputRef>:<variant>. */
  promoId: string;
  accountId: string;
  accountKind: ActingIdentityKind;
  outputType: GrowthOutputType;
  outputRef: string;
  /** The REAL title of the referenced output. */
  sourceTitle: string;
  title: string;
  shortDescription: string;
  caption: string;
  callToAction: string;
  attributionText: string;
  /** Deterministic template generator id — no AI engine is claimed. */
  generator: "template-v1";
  variant: number;
  scope: "local" | "cloud";
  createdAt: number;
}

export const promoContentSchema = z.object({
  promoId: z
    .string()
    .min(5)
    .max(250)
    .regex(/^promo:[A-Za-z0-9._:-]+$/, "Deterministic promo: ID required"),
  accountId: z.string().min(3).max(64),
  accountKind: z.enum(["session-account", "local-identity"]),
  outputType: growthOutputTypeSchema,
  outputRef: z.string().min(1).max(120),
  sourceTitle: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(140),
  shortDescription: z.string().trim().min(1).max(300),
  caption: z.string().trim().min(1).max(600),
  callToAction: z.string().trim().min(1).max(160),
  attributionText: z.string().trim().min(1).max(160),
  generator: z.literal("template-v1"),
  variant: z.number().int().min(0).max(9),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
});

/* ─── Growth analytics (ONE taxonomy; real actions only) ─────────────────── */

export const GROWTH_EVENT_TYPES = [
  "creation_started",
  "creation_completed",
  "share_intent_created",
  "share_completed",
  "referral_created",
  "referral_attributed",
  "challenge_viewed",
  "challenge_joined",
  "challenge_submission_created",
  "showcase_viewed",
  "creator_profile_opened",
  "promo_content_generated",
  "launch_page_viewed",
  "cta_clicked",
] as const;
export type GrowthEventType = (typeof GROWTH_EVENT_TYPES)[number];

export interface GrowthEvent {
  /** Deterministic where dedupe matters: gev:<type>:<dedupeKey>. */
  eventId: string;
  type: GrowthEventType;
  /** Acting identity at event time (never a fabricated user). */
  accountId: string | null;
  accountKind: ActingIdentityKind | null;
  timestamp: number;
  /** Non-PII facts only (no credentials, no content bodies). */
  metadata: Record<string, string | number | boolean | null>;
  scope: "local" | "cloud";
}

export const growthEventSchema = z.object({
  eventId: z
    .string()
    .min(5)
    .max(250)
    .regex(/^gev:[A-Za-z0-9._:-]+$/, "Deterministic gev: ID required"),
  type: z.enum(GROWTH_EVENT_TYPES),
  accountId: z.string().min(3).max(64).nullable(),
  accountKind: z.enum(["session-account", "local-identity"]).nullable(),
  timestamp: z.number().int().positive(),
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  scope: z.enum(["local", "cloud"]),
});

/* ─── Consent / opt-out (brief §10) ──────────────────────────────────────── */

export interface GrowthConsent {
  /** Local-only, non-PII growth events. Opt-out any time. */
  analyticsOptIn: boolean;
  /** Optional referral attribution participation. Opt-out any time. */
  attributionOptIn: boolean;
  updatedAt: number;
}

export const growthConsentSchema = z.object({
  analyticsOptIn: z.boolean(),
  attributionOptIn: z.boolean(),
  updatedAt: z.number().int().positive(),
});

/* ─── Storage keys (vz_ convention, versioned) ───────────────────────────── */

export const GROWTH_STORAGE_KEYS = {
  shareCards: "vz_growth.share-cards.v1",
  referrals: "vz_growth.referrals.v1",
  referralEvents: "vz_growth.referral-events.v1",
  challenges: "vz_growth.challenges.v1",
  participations: "vz_growth.challenge-participations.v1",
  submissions: "vz_growth.challenge-submissions.v1",
  promos: "vz_growth.promo-content.v1",
  events: "vz_growth.analytics-events.v1",
  consent: "vz_growth.consent.v1",
} as const;

/* ─── Safe parsers (malformed records never crash the UI) ────────────────── */

export function parseShareCardSafe(raw: unknown): ShareCard | null {
  const r = shareCardSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseReferralSafe(raw: unknown): Referral | null {
  const r = referralSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseReferralEventSafe(raw: unknown): ReferralEvent | null {
  const r = referralEventSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseChallengeSafe(raw: unknown): Challenge | null {
  const r = challengeSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseParticipationSafe(raw: unknown): ChallengeParticipation | null {
  const r = challengeParticipationSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseSubmissionSafe(raw: unknown): ChallengeSubmission | null {
  const r = challengeSubmissionSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parsePromoSafe(raw: unknown): PromoContent | null {
  const r = promoContentSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseGrowthEventSafe(raw: unknown): GrowthEvent | null {
  const r = growthEventSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/* ─── Deterministic ID helpers ───────────────────────────────────────────── */

export function shareCardIdOf(outputType: string, outputRef: string): string {
  return `sc:${outputType}:${outputRef}`;
}

export function referralIdOf(accountId: string): string {
  return `ref:${accountId}`;
}

export function referralEventIdOf(type: string, code: string, subject: string): string {
  return `grev:${type}:${code}:${subject}`;
}

export function participationIdOf(challengeId: string, accountId: string): string {
  return `part:${challengeId}:${accountId}`;
}

export function submissionIdOf(challengeId: string, accountId: string, outputRef: string): string {
  return `sub:${challengeId}:${accountId}:${outputRef}`;
}

export function promoIdOf(outputType: string, outputRef: string, variant: number): string {
  return `promo:${outputType}:${outputRef}:${variant}`;
}

export function growthEventIdOf(type: string, dedupeKey: string): string {
  return `gev:${type}:${dedupeKey}`;
}

/**
 * Deterministic referral code from an identity: VZ- + base32 of a hash of
 * the accountId. Stable for the same identity on the same device; a truly
 * global unique code requires the cloud identity backend (stated honestly).
 */
export function referralCodeFor(accountId: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < accountId.length; i++) {
    h1 = (h1 ^ accountId.charCodeAt(i)) >>> 0;
    h1 = (h1 * 0x01000193) >>> 0;
    h2 = (h2 + accountId.charCodeAt(i) * (i + 7)) >>> 0;
  }
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  let code = "";
  let n = (h1 ^ h2) >>> 0;
  for (let i = 0; i < 8; i++) {
    code += alphabet[n % alphabet.length];
    n = Math.floor(n / alphabet.length) + (h1 % 7);
  }
  return `VZ-${code}`;
}

/** Small deterministic string hash (for template variant selection). */
export function stableHash(text: string): number {
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h;
}
