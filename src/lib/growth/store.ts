/**
 * Vorzeliqzy — Organic Growth Foundation: store
 * ──────────────────────────────────────────────
 * Local-first data layer for share cards, referrals, challenges, promo
 * content, consent and analytics. Authorization/privacy enforced here:
 *
 * PRIVACY (brief §3, §10):
 *  - Private outputs can never be turned into public artifacts; share-card
 *    creation is an explicit user action on a REAL existing output.
 *  - Creator Hub showcase reads public+active posts ONLY.
 *  - Private challenges are visible to their owner only.
 *  - Analytics is consent-gated, local-only, non-PII.
 *
 * HONESTY (brief §3, §4, §5, §9, §11):
 *  - "published" share state and "referral_completed" are UNREACHABLE
 *    (no public hosting / no cloud verification exists). Both are kept in
 *    the model as provider-ready seams; nothing in this app can set them.
 *  - No fabricated metrics anywhere; event counts derive from real records.
 */

import type {
  ActingIdentity,
  Challenge,
  ChallengeInput,
  ChallengeParticipation,
  ChallengeSubmission,
  GrowthEvent,
  GrowthEventType,
  PromoContent,
  Referral,
  ReferralEvent,
  ShareCard,
} from "./types";
import {
  challengeInputSchema,
  GROWTH_STORAGE_KEYS,
  growthEventIdOf,
  parseChallengeSafe,
  parseGrowthEventSafe,
  parseParticipationSafe,
  parsePromoSafe,
  parseReferralEventSafe,
  parseReferralSafe,
  parseShareCardSafe,
  parseSubmissionSafe,
  participationIdOf,
  referralCodeFor,
  referralEventIdOf,
  referralIdOf,
  shareCardIdOf,
  submissionIdOf,
} from "./types";
import { loadCreatorPosts } from "@/lib/creator-hub/store";
import { resolveActingAccount } from "@/lib/creator-hub/store";
import { cloudBackend } from "@/lib/account/backend";
import { recordNotification } from "@/lib/notifications/store";
import { getAllProjects } from "@/lib/project-store";
import { generatePromoContent, promoGenerator } from "./promo";

/** Honest cloud scope — always "local" until the ONE backend is configured. */
export const GROWTH_CLOUD_READY = cloudBackend.isConfigured;

/* ─── Safe storage (same guards as every other vz_ store) ───────────────── */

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

function randomId(prefix: string): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("");
}

/* ─── Consent (brief §10) ────────────────────────────────────────────────── */

const DEFAULT_CONSENT = { analyticsOptIn: false, attributionOptIn: true, updatedAt: 0 };

/** Loads consent (defaults: analytics OFF until the user opts in). */
export function loadConsent(): {
  analyticsOptIn: boolean;
  attributionOptIn: boolean;
  updatedAt: number;
} {
  const raw = readJSON<{
    analyticsOptIn?: boolean;
    attributionOptIn?: boolean;
    updatedAt?: number;
  }>(GROWTH_STORAGE_KEYS.consent, DEFAULT_CONSENT);
  return {
    analyticsOptIn: raw.analyticsOptIn === true,
    attributionOptIn: raw.attributionOptIn !== false,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
  };
}

export function saveConsent(next: { analyticsOptIn: boolean; attributionOptIn: boolean }): boolean {
  return writeJSON(GROWTH_STORAGE_KEYS.consent, { ...next, updatedAt: Date.now() });
}

/* ─── Growth analytics (ONE taxonomy; consent-gated; non-PII) ────────────── */

export interface RecordEventInput {
  type: GrowthEventType;
  /** Deterministic dedupe key (e.g. output ref, challenge id). Empty = unique event. */
  dedupeKey?: string | undefined;
  metadata?: Record<string, string | number | boolean | null> | undefined;
}

/**
 * Records ONE growth event from a real user action. Consent-gated: without
 * analytics consent nothing is written. Deterministic eventId (replays are
 * idempotent); capped store (hygiene); local scope while cloud is absent.
 */
export function recordGrowthEvent(
  acting: ActingIdentity | null,
  input: RecordEventInput,
): { ok: boolean; duplicate: boolean; error: string | null } {
  const consent = loadConsent();
  if (!consent.analyticsOptIn) {
    return {
      ok: false,
      duplicate: false,
      error: "Growth analytics is opt-in and currently disabled.",
    };
  }
  const eventId = growthEventIdOf(
    input.type,
    input.dedupeKey || `${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
  );
  const list = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.events, []);
  if (list.some((e) => (e as GrowthEvent).eventId === eventId)) {
    return { ok: true, duplicate: true, error: null }; // idempotent
  }
  const event: GrowthEvent = {
    eventId,
    type: input.type,
    accountId: acting?.accountId ?? null,
    accountKind: acting?.kind ?? null,
    timestamp: Date.now(),
    metadata: input.metadata ?? {},
    scope: GROWTH_CLOUD_READY ? "cloud" : "local",
  };
  if (!parseGrowthEventSafe(event)) {
    return { ok: false, duplicate: false, error: "Invalid growth event record." };
  }
  // Cap for hygiene (same pattern as notifications' 100 cap).
  const next = [event, ...list].slice(0, 500);
  if (!writeJSON(GROWTH_STORAGE_KEYS.events, next)) {
    return { ok: false, duplicate: false, error: "Storage unavailable." };
  }
  return { ok: true, duplicate: false, error: null };
}

/** Zod-validated event reads; counts always derive from real records. */
export function loadGrowthEvents(): GrowthEvent[] {
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.events, [])
    .map(parseGrowthEventSafe)
    .filter((e): e is GrowthEvent => e !== null);
}

/** Derived counts (never fabricated — zero means zero). */
export function growthEventCounts(): Record<GrowthEventType, number> {
  const counts = Object.fromEntries(
    (Object.keys(growthEventTypeKeys) as GrowthEventType[]).map((t) => [t, 0]),
  ) as Record<GrowthEventType, number>;
  for (const e of loadGrowthEvents()) counts[e.type] += 1;
  return counts;
}

const growthEventTypeKeys = {
  creation_started: true,
  creation_completed: true,
  share_intent_created: true,
  share_completed: true,
  referral_created: true,
  referral_attributed: true,
  challenge_viewed: true,
  challenge_joined: true,
  challenge_submission_created: true,
  showcase_viewed: true,
  creator_profile_opened: true,
  promo_content_generated: true,
  launch_page_viewed: true,
  cta_clicked: true,
} as const;

/* ─── Share cards (explicit user action; privacy-gated) ──────────────────── */

/** Safe in-app routes a share card may deep-link to (allowlist). */
const SHARE_ROUTE_ALLOWLIST = [
  "/edit",
  "/animation",
  "/audio",
  "/photo-edit",
  "/projects",
  "/marketplace/",
  "/creator/",
  "/templates",
];

function safeShareRoute(route: string): string | null {
  if (typeof route !== "string" || route.length === 0 || route.length > 200) return null;
  if (!route.startsWith("/")) return null;
  return SHARE_ROUTE_ALLOWLIST.some((p) => route === p || route.startsWith(p)) ? route : null;
}

/** Reads one REAL video/animation/photo project from the existing system. */
function readRealProject(
  projectId: string,
): { id: string; name: string; archived: boolean } | null {
  const meta = getAllProjects().find((p) => p.id === projectId);
  return meta ? { id: meta.id, name: meta.name, archived: meta.archived } : null;
}

export interface CreateShareCardInput {
  outputType: "video" | "photo" | "audio" | "animation" | "template" | "effect" | "other";
  outputRef: string;
  title?: string | undefined;
  route: string;
}

export interface CreateShareCardResult {
  ok: boolean;
  already: boolean;
  error: string | null;
  card: ShareCard | null;
}

/**
 * Creates a share card for a REAL existing output. Explicit user action —
 * nothing shares automatically. The card starts in "local" state; promoting
 * it to "share_intent" is a separate explicit user action. "published" is
 * unreachable (no public hosting exists).
 */
export function createShareCard(
  acting: ActingIdentity,
  input: CreateShareCardInput,
): CreateShareCardResult {
  const route = safeShareRoute(input.route);
  if (!route) return { ok: false, already: false, error: "Invalid share route.", card: null };

  let title = input.title?.trim() ?? "";
  if (
    input.outputType === "video" ||
    input.outputType === "animation" ||
    input.outputType === "photo"
  ) {
    const project = readRealProject(input.outputRef);
    if (!project)
      return {
        ok: false,
        already: false,
        error: "Project not found in your projects.",
        card: null,
      };
    if (project.archived) {
      return {
        ok: false,
        already: false,
        error: "Archived projects can't be shared. Restore it first.",
        card: null,
      };
    }
    title = title || project.name;
  }

  const id = shareCardIdOf(input.outputType, input.outputRef);
  const existing = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.shareCards, [])
    .map(parseShareCardSafe)
    .find((c) => c?.shareCardId === id);
  if (existing) {
    return { ok: true, already: true, error: null, card: existing }; // idempotent
  }

  const card: ShareCard = {
    shareCardId: id,
    accountId: acting.accountId,
    accountKind: acting.kind,
    outputType: input.outputType,
    outputRef: input.outputRef,
    title: title || "Untitled creation",
    route,
    previewGradient: "", // real previews come from the output's own system
    attribution: "Made with Vorzeliqzy",
    state: "local",
    scope: GROWTH_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (!parseShareCardSafe(card)) {
    return { ok: false, already: false, error: "Invalid share card record.", card: null };
  }
  if (
    !writeJSON(GROWTH_STORAGE_KEYS.shareCards, [
      card,
      ...readJSON<unknown[]>(GROWTH_STORAGE_KEYS.shareCards, []),
    ])
  ) {
    return { ok: false, already: false, error: "Storage unavailable.", card: null };
  }
  return { ok: true, already: false, error: null, card };
}

/** All share cards owned by the acting identity. */
export function listMyShareCards(acting: ActingIdentity): ShareCard[] {
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.shareCards, [])
    .map(parseShareCardSafe)
    .filter((c): c is ShareCard => c !== null && c.accountId === acting.accountId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Promotes a card to "share_intent" (explicit user action) and records the
 * intent event. "published" is intentionally NOT exposed — no external
 * share provider exists, so nothing may claim a completed external share.
 */
export function markShareIntent(
  acting: ActingIdentity,
  shareCardId: string,
): { ok: boolean; error: string | null } {
  const cards = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.shareCards, []).map(parseShareCardSafe);
  const card = cards.find((c) => c?.shareCardId === shareCardId);
  if (!card) return { ok: false, error: "Share card not found." };
  if (card.accountId !== acting.accountId)
    return { ok: false, error: "You can only share your own creations." };
  if (card.state === "share_intent" || card.state === "published") return { ok: true, error: null }; // idempotent
  const next = cards.map((c) =>
    c?.shareCardId === shareCardId
      ? { ...c!, state: "share_intent" as const, updatedAt: Date.now() }
      : c,
  );
  if (!writeJSON(GROWTH_STORAGE_KEYS.shareCards, next))
    return { ok: false, error: "Storage unavailable." };
  recordGrowthEvent(acting, {
    type: "share_intent_created",
    dedupeKey: shareCardId,
    metadata: { outputType: card.outputType },
  });
  return { ok: true, error: null };
}

/* ─── Referrals (deterministic, no rewards, no payouts) ──────────────────── */

/** Gets-or-creates the acting identity's deterministic referral code. */
export function getOrCreateReferral(acting: ActingIdentity): Referral {
  const id = referralIdOf(acting.accountId);
  const existing = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.referrals, [])
    .map(parseReferralSafe)
    .find((r) => r?.referralId === id);
  if (existing) return existing;
  const referral: Referral = {
    referralId: id,
    accountId: acting.accountId,
    accountKind: acting.kind,
    code: referralCodeFor(acting.accountId),
    scope: GROWTH_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
  };
  writeJSON(GROWTH_STORAGE_KEYS.referrals, [
    referral,
    ...readJSON<unknown[]>(GROWTH_STORAGE_KEYS.referrals, []),
  ]);
  recordGrowthEvent(acting, { type: "referral_created", dedupeKey: id });
  return referral;
}

/**
 * Attributes a referral code to an identity. HONEST LIMITS (brief §4):
 *  - attribution is explicit and consent-gated;
 *  - self-referral is blocked;
 *  - one identity can be attributed to at most one code (dupe protection);
 *  - "completed" is unreachable without a real cloud verification backend.
 */
export function attributeReferral(
  acting: ActingIdentity,
  code: string,
): { ok: boolean; already: boolean; error: string | null } {
  if (!loadConsent().attributionOptIn) {
    return {
      ok: false,
      already: false,
      error: "Referral attribution is opt-in and currently disabled.",
    };
  }
  const normalized = code.trim().toUpperCase();
  if (!/^VZ-[A-Z0-9]{8}$/.test(normalized)) {
    return { ok: false, already: false, error: "Enter a valid referral code (VZ-XXXXXXXX)." };
  }
  const referrals = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.referrals, []).map(parseReferralSafe);
  const referral = referrals.find((r) => r?.code === normalized);
  if (!referral) {
    // Honest: codes are device-local; an unknown code is unknown HERE.
    return {
      ok: false,
      already: false,
      error:
        "That code isn't recognized on this device. Global referral verification needs the cloud backend.",
    };
  }
  if (referral.accountId === acting.accountId) {
    return { ok: false, already: false, error: "You can't use your own referral code." };
  }
  const alreadyAttr = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.referralEvents, [])
    .map(parseReferralEventSafe)
    .some((e) => e?.type === "referral_attributed" && e.referredAccountId === acting.accountId);
  if (alreadyAttr) {
    return {
      ok: false,
      already: true,
      error: "A referral is already attributed to this identity.",
    };
  }
  const event: ReferralEvent = {
    referralEventId: referralEventIdOf("referral_attributed", normalized, acting.accountId),
    type: "referral_attributed",
    code: normalized,
    referrerAccountId: referral.accountId,
    referredAccountId: acting.accountId,
    status: "recorded",
    scope: GROWTH_CLOUD_READY ? "cloud" : "local",
    timestamp: Date.now(),
  };
  if (!parseReferralEventSafe(event)) {
    return { ok: false, already: false, error: "Invalid referral event record." };
  }
  const events = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.referralEvents, []).map(
    parseReferralEventSafe,
  );
  if (!writeJSON(GROWTH_STORAGE_KEYS.referralEvents, [event, ...events])) {
    return { ok: false, already: false, error: "Storage unavailable." };
  }
  recordGrowthEvent(acting, { type: "referral_attributed", dedupeKey: event.referralEventId });
  // Real event → notification to the referrer (legitimate recipient).
  recordNotification({
    type: "system.account",
    recipientAccountId: referral.accountId,
    recipientKind: referral.accountKind,
    eventKey: `growth:referral_attributed:${normalized}:${acting.accountId}`,
    title: "Referral attributed",
    body: `${acting.accountId.slice(0, 12)} used your code ${normalized}. Attribution is device-local until cloud verification exists.`,
    targetName: null,
    route: "/growth",
  });
  return { ok: true, already: false, error: null };
}

/** Referral events owned/generated by the acting identity. */
export function listMyReferralEvents(acting: ActingIdentity): ReferralEvent[] {
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.referralEvents, [])
    .map(parseReferralEventSafe)
    .filter((e): e is ReferralEvent => e !== null && e.referrerAccountId === acting.accountId)
    .sort((a, b) => b.timestamp - a.timestamp);
}

/* ─── Challenges ─────────────────────────────────────────────────────────── */

/** Creates a challenge owned by the acting identity (input validated in the data layer). */
export function createChallenge(
  acting: ActingIdentity,
  input: ChallengeInput,
): { ok: boolean; error: string | null; challenge: Challenge | null } {
  const parsed = challengeInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid challenge.",
      challenge: null,
    };
  }
  const startsAt = Date.now();
  const challenge: Challenge = {
    challengeId: randomId("ch_"),
    ownerAccountId: acting.accountId,
    ownerKind: acting.kind,
    title: input.title,
    description: input.description,
    creationType: input.creationType,
    rules: input.rules,
    startsAt,
    endsAt: startsAt + input.durationDays * 24 * 60 * 60 * 1000,
    visibility: input.visibility,
    status: "active",
    contentStatus: "active",
    scope: GROWTH_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (!parseChallengeSafe(challenge)) {
    return { ok: false, error: "Invalid challenge record.", challenge: null };
  }
  if (
    !writeJSON(GROWTH_STORAGE_KEYS.challenges, [
      challenge,
      ...readJSON<unknown[]>(GROWTH_STORAGE_KEYS.challenges, []),
    ])
  ) {
    return { ok: false, error: "Storage unavailable.", challenge: null };
  }
  return { ok: true, error: null, challenge };
}

/** Publicly visible challenges: public + active + not hidden/removed + within window. */
export function listPublicChallenges(): Challenge[] {
  const now = Date.now();
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.challenges, [])
    .map(parseChallengeSafe)
    .filter(
      (c): c is Challenge =>
        c !== null &&
        c.visibility === "public" &&
        c.status === "active" &&
        c.contentStatus === "active" &&
        c.endsAt > now,
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Challenges the acting identity owns (all states). */
export function listMyChallenges(acting: ActingIdentity): Challenge[] {
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.challenges, [])
    .map(parseChallengeSafe)
    .filter((c): c is Challenge => c !== null && c.ownerAccountId === acting.accountId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function getChallenge(id: string): Challenge | null {
  return (
    readJSON<unknown[]>(GROWTH_STORAGE_KEYS.challenges, [])
      .map(parseChallengeSafe)
      .find((c) => c?.challengeId === id) ?? null
  );
}

/** Owner-only lifecycle + moderation-ready status change. */
export function setChallengeStatus(
  acting: ActingIdentity,
  challengeId: string,
  status: "active" | "closed" | "hidden" | "removed",
): { ok: boolean; error: string | null } {
  const challenge = getChallenge(challengeId);
  if (!challenge) return { ok: false, error: "Challenge not found." };
  if (challenge.ownerAccountId !== acting.accountId)
    return { ok: false, error: "Only the challenge owner can do that." };
  const list = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.challenges, [])
    .map(parseChallengeSafe)
    .map((c) =>
      c?.challengeId === challengeId
        ? {
            ...c!,
            status: status === "hidden" || status === "removed" ? c!.status : status,
            contentStatus:
              status === "active"
                ? ("active" as const)
                : status === "hidden"
                  ? ("hidden" as const)
                  : status === "removed"
                    ? ("removed" as const)
                    : c!.contentStatus,
            updatedAt: Date.now(),
          }
        : c,
    );
  if (!writeJSON(GROWTH_STORAGE_KEYS.challenges, list))
    return { ok: false, error: "Storage unavailable." };
  return { ok: true, error: null };
}

/** Joins a challenge (deterministic, idempotent). Owner may join own challenge. */
export function joinChallenge(
  acting: ActingIdentity,
  challengeId: string,
): { ok: boolean; already: boolean; error: string | null } {
  const challenge = getChallenge(challengeId);
  if (!challenge) return { ok: false, already: false, error: "Challenge not found." };
  if (challenge.visibility === "private" && challenge.ownerAccountId !== acting.accountId) {
    return { ok: false, already: false, error: "This challenge is private." };
  }
  if (
    challenge.status !== "active" ||
    challenge.contentStatus !== "active" ||
    challenge.endsAt <= Date.now()
  ) {
    return { ok: false, already: false, error: "This challenge is not accepting participants." };
  }
  const id = participationIdOf(challengeId, acting.accountId);
  const existing = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.participations, [])
    .map(parseParticipationSafe)
    .find((p) => p?.participationId === id);
  if (existing) return { ok: true, already: true, error: null }; // idempotent
  const participation: ChallengeParticipation = {
    participationId: id,
    challengeId,
    accountId: acting.accountId,
    accountKind: acting.kind,
    scope: GROWTH_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
  };
  if (!parseParticipationSafe(participation))
    return { ok: false, already: false, error: "Invalid participation record." };
  if (
    !writeJSON(GROWTH_STORAGE_KEYS.participations, [
      participation,
      ...readJSON<unknown[]>(GROWTH_STORAGE_KEYS.participations, []),
    ])
  ) {
    return { ok: false, already: false, error: "Storage unavailable." };
  }
  recordGrowthEvent(acting, { type: "challenge_joined", dedupeKey: id, metadata: { challengeId } });
  return { ok: true, already: false, error: null };
}

/** Participations + submissions by the acting identity. */
export function listMyParticipations(acting: ActingIdentity): ChallengeParticipation[] {
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.participations, [])
    .map(parseParticipationSafe)
    .filter((p): p is ChallengeParticipation => p !== null && p.accountId === acting.accountId);
}

export function listMySubmissions(acting: ActingIdentity): ChallengeSubmission[] {
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.submissions, [])
    .map(parseSubmissionSafe)
    .filter((s): s is ChallengeSubmission => s !== null && s.accountId === acting.accountId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Submits a REAL existing output to a challenge. Requires participation;
 * output must exist in the real project system for project-backed types.
 */
export function submitToChallenge(
  acting: ActingIdentity,
  input: {
    challengeId: string;
    outputType: "video" | "photo" | "animation" | "other";
    outputRef: string;
  },
): { ok: boolean; already: boolean; error: string | null; submission: ChallengeSubmission | null } {
  const challenge = getChallenge(input.challengeId);
  if (!challenge)
    return { ok: false, already: false, error: "Challenge not found.", submission: null };
  if (challenge.visibility === "private" && challenge.ownerAccountId !== acting.accountId) {
    return { ok: false, already: false, error: "This challenge is private.", submission: null };
  }
  if (
    challenge.status !== "active" ||
    challenge.contentStatus !== "active" ||
    challenge.endsAt <= Date.now()
  ) {
    return {
      ok: false,
      already: false,
      error: "This challenge is closed to submissions.",
      submission: null,
    };
  }
  const participation = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.participations, [])
    .map(parseParticipationSafe)
    .find((p) => p?.challengeId === input.challengeId && p.accountId === acting.accountId);
  if (!participation) {
    return {
      ok: false,
      already: false,
      error: "Join the challenge before submitting.",
      submission: null,
    };
  }
  // Output must be REAL (project-backed types validate against project-store).
  let title = "";
  if (input.outputType !== "other") {
    const project = readRealProject(input.outputRef);
    if (!project)
      return {
        ok: false,
        already: false,
        error: "Project not found in your projects.",
        submission: null,
      };
    if (project.archived)
      return {
        ok: false,
        already: false,
        error: "Archived projects can't be submitted.",
        submission: null,
      };
    title = project.name;
  }
  const id = submissionIdOf(input.challengeId, acting.accountId, input.outputRef);
  const existing = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.submissions, [])
    .map(parseSubmissionSafe)
    .find((s) => s?.submissionId === id);
  if (existing) return { ok: true, already: true, error: null, submission: existing }; // idempotent
  const submission: ChallengeSubmission = {
    submissionId: id,
    challengeId: input.challengeId,
    accountId: acting.accountId,
    accountKind: acting.kind,
    outputType: input.outputType,
    outputRef: input.outputRef,
    title: title || "Untitled creation",
    scope: GROWTH_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
  };
  if (!parseSubmissionSafe(submission)) {
    return { ok: false, already: false, error: "Invalid submission record.", submission: null };
  }
  if (
    !writeJSON(GROWTH_STORAGE_KEYS.submissions, [
      submission,
      ...readJSON<unknown[]>(GROWTH_STORAGE_KEYS.submissions, []),
    ])
  ) {
    return {
      ok: false,
      already: false,
      error: "Storage submissions unavailable.",
      submission: null,
    };
  }
  recordGrowthEvent(acting, {
    type: "challenge_submission_created",
    dedupeKey: id,
    metadata: { challengeId: input.challengeId, outputType: input.outputType },
  });
  // Real event → notification to the challenge owner (legitimate recipient).
  recordNotification({
    type: "system.account",
    recipientAccountId: challenge.ownerAccountId,
    recipientKind: challenge.ownerKind,
    eventKey: `growth:submission:${input.challengeId}:${acting.accountId}:${input.outputRef}`,
    title: "New challenge submission",
    body: `${acting.accountId.slice(0, 12)} submitted "${submission.title}" to "${challenge.title}".`,
    targetName: challenge.title,
    route: "/growth",
  });
  return { ok: true, already: false, error: null, submission };
}

/** Submissions for one challenge (owner view; private submissions stay owner-only). */
export function listChallengeSubmissions(
  acting: ActingIdentity,
  challengeId: string,
): { ok: boolean; error: string | null; submissions: ChallengeSubmission[] } {
  const challenge = getChallenge(challengeId);
  if (!challenge) return { ok: false, error: "Challenge not found.", submissions: [] };
  if (challenge.ownerAccountId !== acting.accountId) {
    return { ok: false, error: "Only the challenge owner can view submissions.", submissions: [] };
  }
  return {
    ok: true,
    error: null,
    submissions: readJSON<unknown[]>(GROWTH_STORAGE_KEYS.submissions, [])
      .map(parseSubmissionSafe)
      .filter((s): s is ChallengeSubmission => s !== null && s.challengeId === challengeId)
      .sort((a, b) => b.createdAt - a.createdAt),
  };
}

/* ─── Promo content ─────────────────────────────────────────────────────── */

/** Generates + persists promo content for a real creation (deterministic). */
export function createPromoForOutput(
  acting: ActingIdentity,
  source: {
    outputType: "video" | "photo" | "audio" | "animation" | "template" | "effect" | "other";
    outputRef: string;
    tone?: "neutral" | "energetic" | "calm" | undefined;
  },
  variant = 0,
): { ok: boolean; already: boolean; error: string | null; promo: PromoContent | null } {
  let title = "";
  if (source.outputType !== "template" && source.outputType !== "effect") {
    const project = readRealProject(source.outputRef);
    if (!project)
      return {
        ok: false,
        already: false,
        error: "Project not found in your projects.",
        promo: null,
      };
    title = project.name;
  }
  if (!title)
    return { ok: false, already: false, error: "The creation needs a real title.", promo: null };
  const gen = generatePromoContent(
    acting,
    { outputType: source.outputType, outputRef: source.outputRef, title, tone: source.tone },
    variant,
  );
  if (!gen.ok || !gen.promo) return { ok: false, already: false, error: gen.error, promo: null };
  const list = readJSON<unknown[]>(GROWTH_STORAGE_KEYS.promos, []).map(parsePromoSafe);
  const existing = list.find((p) => p?.promoId === gen.promo!.promoId);
  if (existing) return { ok: true, already: true, error: null, promo: existing }; // idempotent
  if (!writeJSON(GROWTH_STORAGE_KEYS.promos, [gen.promo, ...list])) {
    return { ok: false, already: false, error: "Storage unavailable.", promo: null };
  }
  recordGrowthEvent(acting, {
    type: "promo_content_generated",
    dedupeKey: gen.promo.promoId,
    metadata: { outputType: source.outputType, generator: "template-v1" },
  });
  return { ok: true, already: false, error: null, promo: gen.promo };
}

/** All promo content owned by the acting identity. */
export function listMyPromos(acting: ActingIdentity): PromoContent[] {
  return readJSON<unknown[]>(GROWTH_STORAGE_KEYS.promos, [])
    .map(parsePromoSafe)
    .filter((p): p is PromoContent => p !== null && p.accountId === acting.accountId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/* ─── Creator Hub showcase (read-only over the EXISTING system) ─────────── */

export interface ShowcaseEntry {
  postId: string;
  creatorAccountId: string;
  creatorName: string;
  title: string;
  caption: string | null;
  contentType: string;
  createdAt: number;
}

/**
 * Surfaces eligible PUBLIC Creator Hub posts through the growth layer.
 * Read-only; respects existing visibility/moderation/ownership rules
 * (public + active only). Private/hidden posts never enter the showcase.
 */
export function listPublicShowcase(): ShowcaseEntry[] {
  // Reads the EXISTING creator-hub store (public + active only).
  return loadCreatorPosts()
    .filter((p) => p.visibility === "public" && p.status === "active")
    .map((p) => ({
      postId: p.id,
      creatorAccountId: p.creatorAccountId,
      creatorName: p.creatorName,
      title: p.title,
      caption: p.caption,
      contentType: p.contentType,
      createdAt: p.createdAt,
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/* ─── Identity helper ───────────────────────────────────────────────────── */

/** Resolves the acting identity via the EXISTING boundary. */
export function resolveGrowthIdentity(session: {
  status: string;
  accountId: string | null;
}): ActingIdentity | null {
  return resolveActingAccount(session);
}
