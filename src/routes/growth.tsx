import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  BarChart3,
  Check,
  CloudOff,
  Gift,
  Megaphone,
  Share2,
  Sparkles,
  Trophy,
  UsersRound,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useGrowth } from "@/lib/growth/context";
import { getAllProjects } from "@/lib/project-store";
import type { GrowthOutputType } from "@/lib/growth/types";

export const Route = createFileRoute("/growth")({
  head: () => ({
    meta: [
      { title: "Growth — Share, Refer, Challenge | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Share your creations, refer friends, join creation challenges and generate promo copy — honest, local-first growth tools.",
      },
    ],
  }),
  component: GrowthHub,
});

const tabs = ["share", "referrals", "challenges", "promo", "showcase", "insights"] as const;
type Tab = (typeof tabs)[number];

const outputTypeOptions: { value: GrowthOutputType; label: string }[] = [
  { value: "video", label: "Video project" },
  { value: "animation", label: "Animation project" },
  { value: "photo", label: "Photo project" },
  { value: "audio", label: "Audio project" },
];

const inputCls =
  "w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground";

function GrowthHub() {
  const growth = useGrowth();
  const [tab, setTab] = useState<Tab>("share");

  // Share form state
  const [shareType, setShareType] = useState<GrowthOutputType>("video");
  const [shareRef, setShareRef] = useState("");
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  // Referral state
  const [codeInput, setCodeInput] = useState("");
  const [refMsg, setRefMsg] = useState<string | null>(null);

  // Challenge form state
  const [chTitle, setChTitle] = useState("");
  const [chDesc, setChDesc] = useState("");
  const [chDays, setChDays] = useState("7");
  const [chType, setChType] = useState<GrowthOutputType>("video");
  const [chVis, setChVis] = useState<"public" | "private">("public");
  const [chMsg, setChMsg] = useState<string | null>(null);

  // Submission state
  const [subChallengeId, setSubChallengeId] = useState("");
  const [subRef, setSubRef] = useState("");
  const [subMsg, setSubMsg] = useState<string | null>(null);

  // Promo state
  const [promoRef, setPromoRef] = useState("");
  const [promoVariant, setPromoVariant] = useState(0);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);

  const myProjects = getAllProjects().filter((p) => !p.archived);
  const joinedIds = new Set(growth.myParticipations.map((p) => p.challengeId));

  const handleCreateCard = () => {
    setShareMsg(null);
    const r = growth.createCard({
      outputType: shareType,
      outputRef: shareRef,
      route: "/projects",
    });
    setShareMsg(
      r.error ??
        (r.already
          ? "Card already exists."
          : "Share card created. Use “Share intent” to mark a share attempt."),
    );
    if (r.ok) setShareRef("");
  };

  const handleCreateChallenge = () => {
    setChMsg(null);
    const r = growth.createChallenge({
      title: chTitle.trim(),
      description: chDesc.trim(),
      creationType: chType,
      rules: [],
      durationDays: Math.max(1, Math.min(90, parseInt(chDays || "7", 10) || 7)),
      visibility: chVis,
    });
    setChMsg(r.error ?? "Challenge created.");
    if (r.ok) {
      setChTitle("");
      setChDesc("");
    }
  };

  const handleSubmit = () => {
    setSubMsg(null);
    const r = growth.submit({
      challengeId: subChallengeId,
      outputType:
        shareType === "audio" || shareType === "template" || shareType === "effect"
          ? "other"
          : (shareType as "video" | "photo" | "animation" | "other"),
      outputRef: subRef,
    });
    setSubMsg(r.error ?? (r.already ? "Already submitted." : "Submission recorded."));
    if (r.ok) setSubRef("");
  };

  const handleGeneratePromo = () => {
    setPromoMsg(null);
    const r = growth.generatePromo(
      { outputType: shareType, outputRef: promoRef },
      promoVariant % 3,
    );
    setPromoMsg(r.error ?? (r.already ? "That variant already exists." : "Promo copy generated."));
    if (r.ok) setPromoRef("");
  };

  return (
    <AppShell>
      <ScreenHeader
        title="Growth"
        subtitle="Share · refer · challenge"
        action={<Sparkles className="mt-2 size-5 text-gold" aria-hidden />}
      />

      {/* Honest local-first banner */}
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
        <CloudOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="text-[10px] leading-snug text-muted-foreground">
          {growth.cloudStatus.message}
        </p>
      </div>

      {/* Tabs */}
      <div
        className="no-scrollbar mb-3 flex gap-2 overflow-x-auto px-4"
        role="group"
        aria-label="Growth sections"
      >
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium capitalize text-muted-foreground"
            }
          >
            {t}
          </button>
        ))}
      </div>

      {!growth.acting && (
        <div className="vz-card mx-4 mb-3 p-4 text-center">
          <p className="text-sm font-semibold">An identity is needed</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Sharing, referrals and challenges belong to your account or device identity.
          </p>
        </div>
      )}

      {/* ── SHARE ── */}
      {tab === "share" && (
        <section className="px-4 pb-6">
          <div className="vz-card space-y-2 p-3.5">
            <p className="text-sm font-bold">Made with Vorzeliqzy — share card</p>
            <select
              value={shareType}
              onChange={(e) => setShareType(e.target.value as GrowthOutputType)}
              aria-label="Creation type"
              className={inputCls}
            >
              {outputTypeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              value={shareRef}
              onChange={(e) => setShareRef(e.target.value)}
              aria-label="Creation to share"
              className={inputCls}
            >
              <option value="">Choose one of your projects…</option>
              {myProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCreateCard}
              disabled={!growth.acting || !shareRef}
              className="vz-btn-gold w-full rounded-xl px-3 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              Create share card
            </button>
            {shareMsg && (
              <p className="text-[11px] font-semibold text-amber-400" role="status">
                {shareMsg}
              </p>
            )}
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Sharing is always your explicit action. Nothing is published anywhere — no public
              hosting exists yet, so cards stay local or mark your own share intent.
            </p>
          </div>

          {growth.shareCards.length === 0 ? (
            <div className="vz-card mt-3 p-8 text-center">
              <Share2 className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No share cards yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Create a card for a real project to prepare a “Made with Vorzeliqzy” share.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2" aria-label="Your share cards">
              {growth.shareCards.map((c) => (
                <li key={c.shareCardId} className="vz-card p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{c.title}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {c.outputType} · Made with Vorzeliqzy ·{" "}
                        {new Date(c.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${c.state === "local" ? "bg-surface-raised text-muted-foreground" : "bg-amber-500/15 text-amber-400"}`}
                    >
                      {c.state === "share_intent" ? "share intent" : c.state}
                    </span>
                  </div>
                  {c.state === "local" && (
                    <button
                      type="button"
                      onClick={() => growth.shareIntent(c.shareCardId)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold"
                    >
                      <Share2 className="size-3.5" aria-hidden /> Mark share intent
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ── REFERRALS ── */}
      {tab === "referrals" && (
        <section className="px-4 pb-6">
          <div className="vz-card p-4">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Gift className="size-4 text-gold" aria-hidden /> Your referral code
            </p>
            {growth.referral ? (
              <>
                <p className="mt-2 rounded-xl bg-surface px-3 py-2.5 font-mono text-base font-bold tracking-wider text-gold">
                  {growth.referral.code}
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                  Codes are device-local: a friend can redeem one only on a device where your code
                  is known. Global referral verification requires the cloud backend — nothing is
                  faked, and no rewards or payouts exist.
                </p>
              </>
            ) : (
              <p className="mt-2 text-[11px] text-muted-foreground">
                An identity is needed to generate a code.
              </p>
            )}
          </div>

          <div className="vz-card mt-3 space-y-2 p-4">
            <p className="text-sm font-bold">Have a code?</p>
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="VZ-XXXXXXXX"
              aria-label="Referral code"
              className={`${inputCls} font-mono uppercase`}
            />
            <button
              type="button"
              onClick={() => {
                const r = growth.attribute(codeInput);
                setRefMsg(
                  r.error ??
                    (r.already ? "Already attributed." : "Referral attributed on this device."),
                );
              }}
              disabled={!growth.acting}
              className="vz-btn-gold w-full rounded-xl px-3 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              Apply code
            </button>
            {refMsg && (
              <p className="text-[11px] font-semibold text-amber-400" role="status">
                {refMsg}
              </p>
            )}
          </div>

          {growth.referralEvents.length > 0 && (
            <div className="vz-card mt-3 p-4">
              <p className="text-sm font-bold">
                Attributions to your code ({growth.referralEvents.length})
              </p>
              <ul className="mt-2 space-y-1.5">
                {growth.referralEvents.map((e) => (
                  <li
                    key={e.referralEventId}
                    className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-[11px]"
                  >
                    <span className="truncate">{e.referredAccountId?.slice(0, 16)}</span>
                    <span className="text-[9px] uppercase text-muted-foreground">
                      {e.type.replace("referral_", "")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* ── CHALLENGES ── */}
      {tab === "challenges" && (
        <section className="px-4 pb-6">
          <div className="vz-card space-y-2 p-3.5">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Trophy className="size-4 text-gold" aria-hidden /> Create a challenge
            </p>
            <input
              value={chTitle}
              onChange={(e) => setChTitle(e.target.value)}
              placeholder="Challenge title (min 6 characters)"
              maxLength={90}
              aria-label="Challenge title"
              className={inputCls}
            />
            <textarea
              value={chDesc}
              onChange={(e) => setChDesc(e.target.value)}
              placeholder="Describe the challenge and what to create (min 20 characters)"
              maxLength={2000}
              aria-label="Challenge description"
              className={`${inputCls} min-h-16`}
            />
            <div className="flex gap-2">
              <select
                value={chType}
                onChange={(e) => setChType(e.target.value as GrowthOutputType)}
                aria-label="Creation type"
                className={inputCls}
              >
                {outputTypeOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                value={chDays}
                onChange={(e) => setChDays(e.target.value.replace(/[^0-9]/g, ""))}
                inputMode="numeric"
                placeholder="Days"
                aria-label="Duration in days"
                className="w-20 rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none"
              />
            </div>
            <div className="flex gap-1.5">
              {(["public", "private"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={chVis === v}
                  onClick={() => setChVis(v)}
                  className={
                    chVis === v
                      ? "flex-1 rounded-xl border border-teal/40 bg-teal/10 px-2 py-2 text-[10px] font-bold capitalize text-teal"
                      : "flex-1 rounded-xl border border-border bg-surface px-2 py-2 text-[10px] capitalize text-muted-foreground"
                  }
                >
                  {v}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCreateChallenge}
              disabled={!growth.acting}
              className="vz-btn-gold w-full rounded-xl px-3 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              Create challenge
            </button>
            {chMsg && (
              <p className="text-[11px] font-semibold text-amber-400" role="status">
                {chMsg}
              </p>
            )}
          </div>

          <h3 className="mb-2 mt-4 px-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Open challenges ({growth.publicChallenges.length})
          </h3>
          {growth.publicChallenges.length === 0 ? (
            <div className="vz-card p-8 text-center">
              <Trophy className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No open challenges</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Challenges on this device are real and local — none are simulated. Create one to get
                started.
              </p>
            </div>
          ) : (
            <ul className="space-y-2" aria-label="Open challenges">
              {growth.publicChallenges.map((ch) => {
                const joined = joinedIds.has(ch.challengeId);
                const isOwner = ch.ownerAccountId === growth.acting?.accountId;
                const submissions = isOwner
                  ? growth.challengeSubmissions(ch.challengeId).submissions
                  : [];
                return (
                  <li key={ch.challengeId} className="vz-card p-3.5">
                    <p className="text-sm font-bold">{ch.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                      {ch.description}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {ch.creationType} · ends {new Date(ch.endsAt).toLocaleDateString()}
                      {isOwner ? " · you own this" : ""}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {!joined && !isOwner && (
                        <button
                          type="button"
                          onClick={() => growth.join(ch.challengeId)}
                          className="rounded-xl bg-teal/15 px-3 py-2 text-xs font-bold text-teal"
                        >
                          Join
                        </button>
                      )}
                      {joined && (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-teal/10 px-3 py-2 text-xs font-semibold text-teal">
                          <Check className="size-3.5" aria-hidden /> Joined
                        </span>
                      )}
                      {joined && (
                        <select
                          value={subChallengeId === ch.challengeId ? subRef : ""}
                          onChange={(e) => {
                            setSubChallengeId(ch.challengeId);
                            setSubRef(e.target.value);
                          }}
                          aria-label={`Submit to ${ch.title}`}
                          className={`${inputCls} max-w-[55%]`}
                        >
                          <option value="">Submit a project…</option>
                          {myProjects.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {joined && subChallengeId === ch.challengeId && subRef && (
                        <button
                          type="button"
                          onClick={handleSubmit}
                          className="vz-btn-gold rounded-xl px-3 py-2 text-xs font-bold"
                        >
                          Submit
                        </button>
                      )}
                    </div>
                    {isOwner && submissions.length > 0 && (
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        {submissions.length} submission{submissions.length === 1 ? "" : "s"} (owner
                        view)
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* ── PROMO ── */}
      {tab === "promo" && (
        <section className="px-4 pb-6">
          <div className="vz-card space-y-2 p-3.5">
            <p className="flex items-center gap-2 text-sm font-bold">
              <Megaphone className="size-4 text-teal" aria-hidden /> Promo copy generator
            </p>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Deterministic template-based copy for a real project — no AI claims, no performance
              promises. Generated copy is separate from your creation.
            </p>
            <select
              value={promoRef}
              onChange={(e) => setPromoRef(e.target.value)}
              aria-label="Project to promote"
              className={inputCls}
            >
              <option value="">Choose one of your projects…</option>
              {myProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleGeneratePromo}
              disabled={!growth.acting || !promoRef}
              className="vz-btn-gold w-full rounded-xl px-3 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              Generate promo copy
            </button>
            <button
              type="button"
              onClick={() => setPromoVariant((v) => v + 1)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold"
            >
              Try another variant
            </button>
            {promoMsg && (
              <p className="text-[11px] font-semibold text-amber-400" role="status">
                {promoMsg}
              </p>
            )}
          </div>

          {growth.myPromos.length === 0 ? (
            <div className="vz-card mt-3 p-8 text-center">
              <Megaphone className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No promo content yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Pick a real project above to generate your first promotional copy.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2" aria-label="Your promo content">
              {growth.myPromos.slice(0, 10).map((p) => (
                <li key={p.promoId} className="vz-card p-3.5">
                  <p className="text-sm font-bold">{p.title}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{p.shortDescription}</p>
                  <p className="mt-2 rounded-xl bg-surface p-2.5 text-[11px] leading-relaxed">
                    {p.caption}
                  </p>
                  <p className="mt-1.5 text-[10px] font-semibold text-gold">
                    {p.callToAction} · {p.attributionText}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ── SHOWCASE ── */}
      {tab === "showcase" && (
        <section className="px-4 pb-6">
          <div className="vz-card p-4">
            <p className="flex items-center gap-2 text-sm font-bold">
              <UsersRound className="size-4 text-purple-400" aria-hidden /> Creator showcase
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Public posts from the existing Creator Hub — read-only. Private or hidden posts never
              appear here.
            </p>
          </div>
          {growth.showcase.length === 0 ? (
            <div className="vz-card mt-3 p-8 text-center">
              <UsersRound className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No public creator posts yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Publish a public post in Creator Hub and it can appear here.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2" aria-label="Public creator posts">
              {growth.showcase.slice(0, 20).map((s) => (
                <li key={s.postId}>
                  <Link
                    to="/creator/$username"
                    params={{ username: encodeURIComponent(s.creatorAccountId) }}
                    className="vz-card block p-3.5"
                  >
                    <p className="truncate text-sm font-bold">{s.title}</p>
                    {s.caption && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                        {s.caption}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {s.creatorName} · {s.contentType}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ── INSIGHTS ── */}
      {tab === "insights" && (
        <section className="px-4 pb-6">
          <div className="vz-card p-4">
            <p className="flex items-center gap-2 text-sm font-bold">
              <BarChart3 className="size-4 text-teal" aria-hidden /> Your growth activity
            </p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Counts derive ONLY from real recorded actions on this device. Nothing is invented — no
              users, views, followers or conversion rates. Analytics is opt-in.
            </p>
            <div className="mt-3 space-y-2">
              <label className="flex items-center justify-between rounded-xl bg-surface px-3 py-2.5">
                <span className="text-[11px] font-semibold">Local growth analytics</span>
                <input
                  type="checkbox"
                  checked={growth.consent.analyticsOptIn}
                  onChange={(e) =>
                    growth.setConsent({ ...growth.consent, analyticsOptIn: e.target.checked })
                  }
                  className="size-4 accent-[oklch(0.78_0.16_72)]"
                  aria-label="Opt in to local growth analytics"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl bg-surface px-3 py-2.5">
                <span className="text-[11px] font-semibold">Referral attribution</span>
                <input
                  type="checkbox"
                  checked={growth.consent.attributionOptIn}
                  onChange={(e) =>
                    growth.setConsent({ ...growth.consent, attributionOptIn: e.target.checked })
                  }
                  className="size-4 accent-[oklch(0.78_0.16_72)]"
                  aria-label="Opt in to referral attribution"
                />
              </label>
            </div>
            {growth.consent.analyticsOptIn && (
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                {(
                  [
                    "share_intent_created",
                    "referral_created",
                    "referral_attributed",
                    "challenge_joined",
                    "challenge_submission_created",
                    "promo_content_generated",
                    "launch_page_viewed",
                    "cta_clicked",
                  ] as const
                ).map((k) => (
                  <div key={k} className="rounded-xl bg-surface px-3 py-2">
                    <dt className="text-muted-foreground">{k.replace(/_/g, " ")}</dt>
                    <dd className="mt-0.5 font-bold">{growth.eventCounts[k]}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>
      )}
    </AppShell>
  );
}
