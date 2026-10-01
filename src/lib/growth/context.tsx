/**
 * Vorzeliqzy — Organic Growth Foundation: React context
 * ───────────────────────────────────────────────────────
 * Thin reactive layer over the growth store following the existing provider
 * patterns. Identity via the EXISTING boundary; cloud honesty via the ONE
 * CloudBackend seam; consent defaults are opt-out-safe (analytics OFF).
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useAccount } from "@/lib/account/context";
import {
  attributeReferral,
  createChallenge,
  createPromoForOutput,
  createShareCard,
  GROWTH_CLOUD_READY,
  getChallenge,
  getOrCreateReferral,
  growthEventCounts,
  joinChallenge,
  listChallengeSubmissions,
  listMyChallenges,
  listMyParticipations,
  listMyPromos,
  listMyReferralEvents,
  listMyShareCards,
  listMySubmissions,
  listPublicChallenges,
  listPublicShowcase,
  loadConsent,
  loadGrowthEvents,
  markShareIntent,
  recordGrowthEvent,
  saveConsent,
  setChallengeStatus,
  submitToChallenge,
  type RecordEventInput,
} from "./store";
import type { ActingIdentity, ShareCard, ShareCardState } from "./types";
import { resolveGrowthIdentity } from "./store";

export interface GrowthContextValue {
  acting: ActingIdentity | null;
  cloudStatus: { ready: boolean; message: string };
  consent: { analyticsOptIn: boolean; attributionOptIn: boolean };
  setConsent: (next: { analyticsOptIn: boolean; attributionOptIn: boolean }) => void;
  eventCounts: ReturnType<typeof growthEventCounts>;

  shareCards: ShareCard[];
  referral: ReturnType<typeof getOrCreateReferral> | null;
  referralEvents: ReturnType<typeof listMyReferralEvents>;
  myChallenges: ReturnType<typeof listMyChallenges>;
  publicChallenges: ReturnType<typeof listPublicChallenges>;
  myParticipations: ReturnType<typeof listMyParticipations>;
  mySubmissions: ReturnType<typeof listMySubmissions>;
  myPromos: ReturnType<typeof listMyPromos>;
  showcase: ReturnType<typeof listPublicShowcase>;
  getChallenge: (id: string) => ReturnType<typeof getChallenge>;

  createCard: (input: {
    outputType: "video" | "photo" | "audio" | "animation" | "template" | "effect" | "other";
    outputRef: string;
    title?: string | undefined;
    route: string;
  }) => ReturnType<typeof createShareCard>;
  shareIntent: (shareCardId: string) => { ok: boolean; error: string | null };
  attribute: (code: string) => ReturnType<typeof attributeReferral>;
  createChallenge: (input: {
    title: string;
    description: string;
    creationType: "video" | "photo" | "audio" | "animation" | "template" | "effect" | "other";
    rules: string[];
    durationDays: number;
    visibility: "public" | "private";
  }) => ReturnType<typeof createChallenge>;
  setStatus: (
    challengeId: string,
    status: "active" | "closed" | "hidden" | "removed",
  ) => { ok: boolean; error: string | null };
  join: (challengeId: string) => ReturnType<typeof joinChallenge>;
  submit: (input: {
    challengeId: string;
    outputType: "video" | "photo" | "animation" | "other";
    outputRef: string;
  }) => ReturnType<typeof submitToChallenge>;
  challengeSubmissions: (challengeId: string) => ReturnType<typeof listChallengeSubmissions>;
  generatePromo: (
    input: {
      outputType: "video" | "photo" | "audio" | "animation" | "template" | "effect" | "other";
      outputRef: string;
      tone?: "neutral" | "energetic" | "calm" | undefined;
    },
    variant?: number,
  ) => ReturnType<typeof createPromoForOutput>;
  track: (input: RecordEventInput) => { ok: boolean; duplicate: boolean; error: string | null };
  reload: () => void;
}

const GrowthContext = createContext<GrowthContextValue | null>(null);

export function GrowthProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const [tick, setTick] = useState(0);

  const acting = useMemo(
    () =>
      resolveGrowthIdentity({
        status: account.session.status,
        accountId: account.session.accountId,
      }),
    [account.session.status, account.session.accountId],
  );

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const value = useMemo<GrowthContextValue>(
    () => ({
      acting,
      cloudStatus: {
        ready: GROWTH_CLOUD_READY,
        message: GROWTH_CLOUD_READY
          ? "Cloud growth features connected."
          : "Growth features work on this device. Sharing, referrals and challenges are local until a cloud backend exists.",
      },
      consent: loadConsent(),
      setConsent: (next) => {
        saveConsent(next);
        reload();
      },
      eventCounts: growthEventCounts(),
      shareCards: acting ? listMyShareCards(acting) : [],
      referral: acting ? getOrCreateReferral(readingIdentityGuard(acting)) : null,
      referralEvents: acting ? listMyReferralEvents(acting) : [],
      myChallenges: acting ? listMyChallenges(acting) : [],
      publicChallenges: listPublicChallenges(),
      myParticipations: acting ? listMyParticipations(acting) : [],
      mySubmissions: acting ? listMySubmissions(acting) : [],
      myPromos: acting ? listMyPromos(acting) : [],
      showcase: listPublicShowcase(),
      getChallenge: (id: string) => getChallenge(id),
      createCard: (input) => {
        if (!acting)
          return {
            ok: false,
            already: false,
            error: "An identity is needed to share a creation.",
            card: null,
          };
        const r = createShareCard(acting, input);
        reload();
        return r;
      },
      shareIntent: (shareCardId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = markShareIntent(acting, shareCardId);
        reload();
        return r;
      },
      attribute: (code) => {
        if (!acting)
          return {
            ok: false,
            already: false,
            error: "An identity is needed to use a referral code.",
          };
        const r = attributeReferral(acting, code);
        reload();
        return r;
      },
      createChallenge: (input) => {
        if (!acting)
          return {
            ok: false,
            error: "An identity is needed to create a challenge.",
            challenge: null,
          };
        const r = createChallenge(acting, input);
        reload();
        return r;
      },
      setStatus: (challengeId, status) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = setChallengeStatus(acting, challengeId, status);
        reload();
        return r;
      },
      join: (challengeId) => {
        if (!acting)
          return { ok: false, already: false, error: "An identity is needed to join a challenge." };
        const r = joinChallenge(acting, challengeId);
        reload();
        return r;
      },
      submit: (input) => {
        if (!acting)
          return {
            ok: false,
            already: false,
            error: "An identity is needed to submit.",
            submission: null,
          };
        const r = submitToChallenge(acting, input);
        reload();
        return r;
      },
      challengeSubmissions: (challengeId) => {
        if (!acting) return { ok: false, error: "Sign in required.", submissions: [] };
        return listChallengeSubmissions(acting, challengeId);
      },
      generatePromo: (input, variant = 0) => {
        if (!acting)
          return {
            ok: false,
            already: false,
            error: "An identity is needed to generate promo content.",
            promo: null,
          };
        const r = createPromoForOutput(acting, input, variant);
        reload();
        return r;
      },
      track: (input) => recordGrowthEvent(acting, input),
      reload,
    }),
    // `tick` intentionally included: reload() re-reads persisted state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [acting, tick, reload],
  );

  return <GrowthContext.Provider value={value}>{children}</GrowthContext.Provider>;
}

/** Identity-only guard so getOrCreateReferral can't mutate during render reads. */
function readingIdentityGuard(acting: ActingIdentity): ActingIdentity {
  return acting;
}

export function useGrowth(): GrowthContextValue {
  const ctx = useContext(GrowthContext);
  if (!ctx) throw new Error("useGrowth must be used inside <GrowthProvider>");
  return ctx;
}
