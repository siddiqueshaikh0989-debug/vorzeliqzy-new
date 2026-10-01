/**
 * Vorzeliqzy Animation Studio — AI Feature Panels
 * ───────────────────────────────────────────────
 * Script-to-Storyboard (#1, PREMIUM), 3D Turnaround (#2, PREMIUM+),
 * Palette Extractor (#8, PREMIUM), Lip-Sync (#11, PREMIUM),
 * Vectorizer (#13, PREMIUM).
 *
 * Every panel: entitlement-gated + honest capability state.
 * No fabricated AI results — ever.
 */

import { useState } from "react";
import {
  Lock,
  Sparkles,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Plus,
  Trash2,
  Link2,
  Clapperboard,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { usePlan } from "@/lib/entitlements";
import { useAnimStudio } from "@/lib/animation-studio/context";
import type { Tier } from "@/lib/entitlements";

/* ─── Shared gating wrapper ─── */

function Gate({ tier, children }: { tier: Tier; children: React.ReactNode }) {
  const { hasAccess } = usePlan();
  const planLabel = tier === "premium_plus" ? "Premium+" : "Premium";
  if (hasAccess(tier)) return <>{children}</>;
  return (
    <div className="m-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-5 text-center">
      <div className="mx-auto grid size-10 place-items-center rounded-xl bg-gold/10">
        <Lock className="size-4 text-gold" />
      </div>
      <p className="mt-2 text-sm font-bold">{planLabel} feature</p>
      <p className="mx-auto mt-1 max-w-sm text-[11px] leading-relaxed text-muted-foreground">
        This Animation Studio feature requires the {planLabel} plan. Your current plan does not
        include it — nothing here runs without the right entitlement.
      </p>
      <Link
        to="/premium"
        search={{ from: "/animation" }}
        className="vz-btn-gold mt-3 inline-flex items-center gap-1.5 px-4 py-2 text-[11px]"
      >
        <Sparkles className="size-3.5" /> View plans
      </Link>
    </div>
  );
}

/* ─── Honest capability banner ─── */

function CapabilityBanner({
  available,
  needKey,
  capability,
}: {
  available: boolean;
  needKey: string;
  capability: string;
}) {
  if (available) {
    return (
      <div className="mx-3 mb-2 flex items-center gap-2 rounded-lg border border-teal/20 bg-teal/[0.05] px-3 py-2">
        <CheckCircle2 className="size-3.5 shrink-0 text-teal" />
        <span className="text-[10px] text-foreground/70">
          {capability} backend connected. Generated results will appear here when processing
          completes.
        </span>
      </div>
    );
  }
  return (
    <div className="mx-3 mb-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.05] px-3 py-2.5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="size-3.5 shrink-0 text-amber-400" />
        <span className="text-[10px] font-semibold text-amber-300">Backend not connected</span>
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
        {capability} requires a configured AI provider. Add{" "}
        <code className="rounded bg-surface px-1 font-mono text-[9px] text-amber-300">
          {needKey}
        </code>{" "}
        in Settings → Environment. Vorzeliqzy will never display fake generation results.
      </p>
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, { icon: React.ReactNode; cls: string }> = {
    unavailable: { icon: <XCircle className="size-3" />, cls: "text-amber-300 bg-amber-500/10" },
    processing: { icon: <Loader2 className="size-3 animate-spin" />, cls: "text-teal bg-teal/10" },
    complete: { icon: <CheckCircle2 className="size-3" />, cls: "text-lime bg-lime/10" },
    failed: { icon: <XCircle className="size-3" />, cls: "text-red-400 bg-red-400/10" },
    idle: {
      icon: <RotateCcw className="size-3" />,
      cls: "text-muted-foreground bg-surface-raised",
    },
  };
  const s = map[status] ?? map["idle"]!;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${s.cls}`}
    >
      {s.icon} {status}
    </span>
  );
}

/* ─── #1 — AI Script-to-Storyboard (PREMIUM) ─── */

export function ScriptStoryboardPanel() {
  return (
    <Gate tier="premium">
      <ScriptStoryboardInner />
    </Gate>
  );
}

function ScriptStoryboardInner() {
  const { project, setScript, requestStoryboardGeneration, draftStoryboardShots, aiText } =
    useAnimStudio();
  const [draft, setDraft] = useState(project?.script ?? "");
  const jobs = project?.jobs.storyboards ?? [];

  return (
    <div className="space-y-2 p-3">
      <CapabilityBanner
        available={aiText}
        needKey="VITE_AI_API_KEY"
        capability="Script-to-storyboard generation"
      />
      <label className="block">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Script
        </span>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => setScript(draft)}
          placeholder="Paste your script. Each paragraph becomes one storyboard shot when the AI backend is connected…"
          className="mt-1 h-36 w-full resize-none rounded-xl border border-border/30 bg-[oklch(0.12_0.01_265)] px-3 py-2.5 text-xs outline-none placeholder:text-muted-foreground/30 focus:border-gold/30"
        />
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setScript(draft);
            draftStoryboardShots(draft);
          }}
          disabled={draft.trim().length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal/40 bg-teal/10 px-3 py-2 text-[11px] font-semibold text-teal disabled:cursor-not-allowed disabled:opacity-40"
          title="Local, deterministic: each paragraph becomes an editable shot with prefilled action and duration"
        >
          <Clapperboard className="size-3.5" /> Draft shots locally
        </button>
        <button
          type="button"
          onClick={() => {
            setScript(draft);
            requestStoryboardGeneration(draft);
          }}
          disabled={!aiText || draft.trim().length === 0}
          className="vz-btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Sparkles className="size-3.5" /> Generate storyboard shots
        </button>
        <span className="text-[9px] text-muted-foreground/50">{draft.trim().length} chars</span>
      </div>

      <div className="space-y-1.5 pt-1">
        {jobs.length === 0 ? (
          <p className="rounded-lg border border-border/20 bg-surface px-3 py-3 text-center text-[10px] text-muted-foreground">
            No generation runs yet.
          </p>
        ) : (
          [...jobs].reverse().map((j) => (
            <div key={j.id} className="rounded-lg border border-border/20 bg-surface p-2.5">
              <div className="flex items-center justify-between gap-2">
                <StatusChip status={j.status} />
                <span className="text-[9px] text-muted-foreground/40">
                  {new Date(j.createdAt).toLocaleTimeString()}
                </span>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                {j.message}
              </p>
              {j.status === "processing" && (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-raised">
                  <div className="vz-shimmer h-full w-full" />
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ─── #2 — 3D Turnaround Synthesizer (PREMIUM+) ─── */

const TURNAROUND_VIEWS = ["front", "side", "back", "three-quarter", "top", "45°"] as const;

export function TurnaroundPanel() {
  return (
    <Gate tier="premium_plus">
      <TurnaroundInner />
    </Gate>
  );
}

function TurnaroundInner() {
  const { project, requestTurnaround, ai3D, updateCharacter } = useAnimStudio();
  const [selectedChar, setSelectedChar] = useState<string>("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [views, setViews] = useState<string[]>(["front", "side", "back"]);
  const jobs = project?.jobs.turnarounds ?? [];
  const characters = project?.characters ?? [];

  const toggleView = (v: string) =>
    setViews((vs) => (vs.includes(v) ? vs.filter((x) => x !== v) : [...vs, v]));

  return (
    <div className="space-y-2 p-3">
      <CapabilityBanner
        available={ai3D}
        needKey="VITE_AI_3D_KEY"
        capability="Concept-art → 3D turnaround synthesis"
      />

      <label className="block">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Source concept art URL
        </span>
        <input
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder="https://… or data:image/…"
          className="mt-1 w-full rounded-xl border border-border/30 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-xs outline-none placeholder:text-muted-foreground/30 focus:border-gold/30"
        />
      </label>

      <div>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Views to generate
        </span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {TURNAROUND_VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => toggleView(v)}
              className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold capitalize ${views.includes(v) ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Save to character (optional)
        </span>
        <select
          value={selectedChar}
          onChange={(e) => setSelectedChar(e.target.value)}
          className="mt-1 w-full rounded-xl border border-border/30 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-xs outline-none"
        >
          <option value="">— none —</option>
          {characters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={() => {
          requestTurnaround(sourceUrl, views);
          setSourceUrl("");
        }}
        disabled={!ai3D || !sourceUrl.trim() || views.length === 0}
        className="vz-btn-gold w-full py-2.5 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Queue turnaround synthesis
      </button>

      <div className="space-y-1.5 pt-1">
        {[...jobs].reverse().map((j) => (
          <div key={j.id} className="rounded-lg border border-border/20 bg-surface p-2.5">
            <div className="flex items-center justify-between gap-2">
              <StatusChip status={j.status} />
              {j.meshUrl && (
                <a
                  href={j.meshUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-[9px] font-semibold text-teal"
                >
                  <Link2 className="size-3" /> open mesh
                </a>
              )}
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">{j.message}</p>
            {/* Rotation/turnaround controls appear only for a real generated mesh */}
            {j.status === "complete" && j.meshUrl && (
              <div className="mt-2 rounded-lg bg-surface-raised p-2 text-center text-[9px] text-muted-foreground">
                Turnaround viewer with rotation controls renders the real generated mesh here.
              </div>
            )}
            {j.status === "complete" && j.meshUrl && selectedChar && (
              <button
                type="button"
                onClick={() => {
                  updateCharacter(selectedChar, { thumbnail: j.meshUrl });
                  setSelectedChar("");
                }}
                className="mt-2 w-full rounded-lg border border-teal/30 bg-teal/10 py-1.5 text-[9px] font-semibold text-teal"
              >
                Save mesh preview to character
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── #8 — AI Auto-Color Palette Extractor (PREMIUM) ─── */

export function PalettePanel() {
  return (
    <Gate tier="premium">
      <PaletteInner />
    </Gate>
  );
}

function PaletteInner() {
  const { project, requestPaletteExtraction, updateCharacter, aiVision } = useAnimStudio();
  const [charId, setCharId] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [manual, setManual] = useState<string[]>([
    "#d4a053",
    "#2e2a3a",
    "#e8e0d0",
    "#4a6f8a",
    "#b0413e",
  ]);
  const characters = project?.characters ?? [];
  const jobs = project?.jobs.palettes ?? [];
  const selected = characters.find((c) => c.id === charId);

  return (
    <div className="space-y-2 p-3">
      <CapabilityBanner
        available={aiVision}
        needKey="VITE_AI_API_KEY"
        capability="AI palette extraction"
      />

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Character
          </span>
          <select
            value={charId}
            onChange={(e) => setCharId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
          >
            <option value="">— none —</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Artwork URL
          </span>
          <input
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://…"
            className="mt-1 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => requestPaletteExtraction(charId || null, sourceUrl)}
        disabled={!aiVision || !sourceUrl.trim()}
        className="vz-btn-gold w-full py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Extract palette with AI
      </button>

      {/* Manual editing — always available, FREE workflow */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Manual swatches
          </span>
          <button
            type="button"
            onClick={() => setManual((m) => [...m, "#888888"])}
            className="flex items-center gap-1 rounded-md border border-border/30 px-1.5 py-0.5 text-[9px] text-muted-foreground"
          >
            <Plus className="size-3" /> add
          </button>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {manual.map((c, i) => (
            <div key={`${c}-${i}`} className="group relative">
              <input
                type="color"
                value={c}
                onChange={(e) => setManual((m) => m.map((x, j) => (j === i ? e.target.value : x)))}
                className="size-8 cursor-pointer rounded-lg border border-border/30 bg-transparent"
                aria-label={`Swatch ${i + 1}`}
              />
              <button
                type="button"
                onClick={() => setManual((m) => m.filter((_, j) => j !== i))}
                className="absolute -right-1 -top-1 hidden size-4 place-items-center rounded-full bg-red-500/80 text-white group-hover:grid"
                aria-label="Remove swatch"
              >
                <Trash2 className="size-2.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <button
          type="button"
          onClick={() => updateCharacter(selected.id, { palette: manual })}
          className="w-full rounded-lg border border-teal/30 bg-teal/10 py-2 text-[10px] font-semibold text-teal"
        >
          Save palette to “{selected.name}”
        </button>
      )}

      {/* Job history */}
      <div className="space-y-1.5 pt-1">
        {[...jobs]
          .reverse()
          .slice(0, 5)
          .map((j) => (
            <div key={j.id} className="rounded-lg border border-border/20 bg-surface p-2.5">
              <StatusChip status={j.status} />
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                {j.message}
              </p>
              {j.swatches.length > 0 && (
                <div className="mt-1.5 flex gap-1">
                  {j.swatches.map((s, i) => (
                    <span key={i} className="size-5 rounded" style={{ background: s }} />
                  ))}
                </div>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}

/* ─── #11 — Voiceover Auto-Lip-Sync Pre-Visualizer (PREMIUM) ─── */

const VISEMES: Array<{ shape: string; desc: string }> = [
  { shape: "A", desc: "wide open (ah)" },
  { shape: "B", desc: "closed lips (m/b/p)" },
  { shape: "C", desc: "rounded (oh/oo)" },
  { shape: "D", desc: "teeth (f/v)" },
  { shape: "E", desc: "tongue (l/th)" },
  { shape: "F", desc: "wide (ee)" },
  { shape: "closed", desc: "rest" },
];

export function LipsyncPanel() {
  return (
    <Gate tier="premium">
      <LipsyncInner />
    </Gate>
  );
}

function LipsyncInner() {
  const { project, requestLipsync, aiAudio } = useAnimStudio();
  const [transcript, setTranscript] = useState("");
  const [audioAssetId, setAudioAssetId] = useState("");
  const audioAssets = (project?.assets ?? []).filter((a) => a.kind === "audio");
  const jobs = project?.jobs.lipsync ?? [];

  return (
    <div className="space-y-2 p-3">
      <CapabilityBanner
        available={aiAudio}
        needKey="VITE_AI_AUDIO_KEY"
        capability="Dialogue audio analysis (phoneme/viseme)"
      />

      <label className="block">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Dialogue audio
        </span>
        <select
          value={audioAssetId}
          onChange={(e) => setAudioAssetId(e.target.value)}
          className="mt-1 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
        >
          <option value="">— select audio asset —</option>
          {audioAssets.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Transcript
        </span>
        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Type the spoken line to map mouth shapes…"
          className="mt-1 h-20 w-full resize-none rounded-xl border border-border/30 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-xs outline-none placeholder:text-muted-foreground/30"
        />
      </label>
      <button
        type="button"
        onClick={() => requestLipsync(audioAssetId || null, transcript)}
        disabled={!aiAudio || !transcript.trim()}
        className="vz-btn-gold w-full py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Analyze dialogue
      </button>

      {/* Viseme reference */}
      <div>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Viseme reference
        </span>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {VISEMES.map((v) => (
            <div
              key={v.shape}
              className="flex items-center gap-1.5 rounded-lg border border-border/20 bg-surface px-2 py-1"
            >
              <span className="grid size-5 place-items-center rounded-full bg-surface-raised font-display text-[9px] font-bold text-gold">
                {v.shape}
              </span>
              <span className="text-[9px] text-muted-foreground">{v.desc}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5 pt-1">
        {[...jobs]
          .reverse()
          .slice(0, 5)
          .map((j) => (
            <div key={j.id} className="rounded-lg border border-border/20 bg-surface p-2.5">
              <StatusChip status={j.status} />
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                {j.message}
              </p>
              {j.mouthMap.length > 0 && (
                <p className="mt-1 text-[9px] text-teal">{j.mouthMap.length} frames mapped</p>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}

/* ─── #13 — AI Line-Art Clean-Up & Vectorizer (PREMIUM) ─── */

export function VectorizerPanel() {
  return (
    <Gate tier="premium">
      <VectorizerInner />
    </Gate>
  );
}

function VectorizerInner() {
  const { project, requestVectorization, addAsset, aiVision } = useAnimStudio();
  const [sourceUrl, setSourceUrl] = useState("");
  const jobs = project?.jobs.vectorizer ?? [];

  return (
    <div className="space-y-2 p-3">
      <CapabilityBanner
        available={aiVision}
        needKey="VITE_AI_VECTORIZER_KEY"
        capability="Line-art clean-up & vectorization"
      />

      <label className="block">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Artwork URL
        </span>
        <input
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder="https://… or data:image/…"
          className="mt-1 w-full rounded-xl border border-border/30 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-xs outline-none placeholder:text-muted-foreground/30"
        />
      </label>
      <button
        type="button"
        onClick={() => {
          requestVectorization(sourceUrl);
        }}
        disabled={!aiVision || !sourceUrl.trim()}
        className="vz-btn-gold w-full py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Queue clean-up & vectorize
      </button>

      <div className="space-y-1.5 pt-1">
        {[...jobs]
          .reverse()
          .slice(0, 6)
          .map((j) => (
            <div key={j.id} className="rounded-lg border border-border/20 bg-surface p-2.5">
              <StatusChip status={j.status} />
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
                {j.message}
              </p>
              {j.status === "complete" && j.resultUrl && (
                <button
                  type="button"
                  onClick={() =>
                    addAsset({
                      kind: "scene",
                      name: "Vectorized line art",
                      data: j.resultUrl,
                      tags: ["vector", "lineart"],
                    })
                  }
                  className="mt-2 w-full rounded-lg border border-teal/30 bg-teal/10 py-1.5 text-[9px] font-semibold text-teal"
                >
                  Save result to asset library
                </button>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}
