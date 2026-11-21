/**
 * Vorzeliqzy Animation Studio — Character Animation Panels (Batch 2)
 * ──────────────────────────────────────────────────────────────────
 * Master-spec #25 "Character Rigging & Animation": rig builder + bone
 * hierarchy + FK/IK controls (PREMIUM), advanced pose library (PREMIUM),
 * pose-to-pose animation (FREE), character templates (FREE), facial
 * expression controls (FREE), lip-sync timeline (PREMIUM, extends the
 * existing viseme system) and local mouth-shape generation (PREMIUM+,
 * real Web Audio analysis — never faked AI).
 *
 * All state flows through the existing AnimStudio context ops and the
 * project store. Gating reuses the shared Gate pattern (usePlan).
 */

import { useMemo, useRef, useState } from "react";
import {
  Bone,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Save,
  Play,
  Pause,
  Camera,
  Crosshair,
  Copy,
  Check,
  Sparkles,
  Wand2,
  FileAudio,
  AlertTriangle,
} from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import { usePlan } from "@/lib/entitlements";
import { Link } from "@tanstack/react-router";
import {
  FACE_PRESETS,
  defaultFace,
  defaultRigState,
  mouthToFace,
  distributeMouthCues,
  offsetMouthCues,
  transcriptToMouthCues,
  type AnimCharacter,
  type CharKeyframe,
  type FaceControls,
  type IKChain,
  type MouthCue,
  type MouthShape,
  type RigBone,
  type RigPresetKind,
  type RigPoseData,
} from "@/lib/animation-studio/types";
import { RIG_PRESETS } from "@/lib/animation-studio/rig-presets";
import {
  chainBones,
  charSampleAt,
  captureRigPose,
  poseToOverrides,
  solveFK,
  solvePlaybackPose,
  analyzeAudioEnergy,
  type BoneOverrides,
} from "@/lib/animation-studio/rig";

/* ─── Shared bits ─── */

function Gate({ tier, children }: { tier: "premium" | "premium_plus"; children: React.ReactNode }) {
  const { hasAccess } = usePlan();
  const planLabel = tier === "premium_plus" ? "Premium+" : "Premium";
  if (hasAccess(tier)) return <>{children}</>;
  return (
    <div className="m-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-5 text-center">
      <div className="mx-auto grid size-10 place-items-center rounded-xl bg-gold/10">
        <Lock />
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

function Lock() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4 text-gold"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect width="18" height="11" x="3" y="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

/** Character picker shared by every Batch 2 panel. */
function CharacterPicker({
  value,
  onChange,
  allowNone = false,
}: {
  value: string;
  onChange: (id: string) => void;
  allowNone?: boolean;
}) {
  const { project } = useAnimStudio();
  const characters = project?.characters ?? [];
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
      aria-label="Character"
    >
      <option value="">— {allowNone ? "none" : "select character"} —</option>
      {characters.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

const noopOverrides: BoneOverrides = {};

/** Live FK+IK solve for a character, given manual pose overrides. */
function useRigPose(
  ch: AnimCharacter | null,
  overrides: BoneOverrides | null,
  chainBlends?: Record<string, number> | null,
) {
  return useMemo(() => {
    if (!ch)
      return new Map<string, ReturnType<typeof solveFK> extends Map<string, infer V> ? V : never>();
    const rig = ch.rig ?? defaultRigState();
    if (!rig.rigEnabled || rig.bones.length === 0) return new Map();
    // Group I: scrubbed/keyed poses run through limits and stored constraints.
    return solvePlaybackPose(rig, overrides, chainBlends).poses;
  }, [ch, overrides, chainBlends]);
}

/* ═══════════════ #25a — Rig builder + bone hierarchy + FK/IK (PREMIUM) ═══════════════ */

export function RigPanel({ sceneId, shotId }: { sceneId: string | null; shotId: string | null }) {
  return (
    <Gate tier="premium">
      <RigInner sceneId={sceneId} shotId={shotId} />
    </Gate>
  );
}

function RigInner({ sceneId, shotId }: { sceneId: string | null; shotId: string | null }) {
  const {
    project,
    addRigBone,
    updateRigBone,
    removeRigBone,
    reParentRigBone,
    addIKChain,
    updateIKChain,
    removeIKChain,
    updateRigEnabled,
    applyRigPreset,
    upsertCharKey,
    removeCharKey,
  } = useAnimStudio();
  const characters = project?.characters ?? [];
  const [charId, setCharId] = useState("");
  const [selBone, setSelBone] = useState<string | null>(null);
  const [mode, setMode] = useState<"fk" | "ik">("fk");
  /** AF-165: preset currently awaiting its confirm click (replace protection). */
  const [confirmKind, setConfirmKind] = useState<RigPresetKind | null>(null);
  const ch = characters.find((c) => c.id === charId) ?? null;
  const rig = ch?.rig ?? defaultRigState();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const track = shot?.charTracks?.find((t) => t.characterId === charId) ?? null;
  const pose: BoneOverrides | null = useMemo(() => {
    const o: BoneOverrides = {};
    for (const b of rig.bones) o[b.id] = { x: b.x, y: b.y, rotation: b.rotation };
    return o;
  }, [rig.bones]);
  /* AF-167: keyed IK/FK blends at the chosen blend frame drive this preview. */
  const [blendFrame, setBlendFrame] = useState(0);
  const keyedBlend = track?.keyframes.find((k) => k.frame === blendFrame)?.chainBlends ?? null;
  const poses = useRigPose(ch, rig.rigEnabled ? pose : null, keyedBlend);
  const selected = rig.bones.find((b) => b.id === selBone) ?? null;
  const selectedLocked = !!selected && rig.locks?.[selected.id] === true;
  const selChain = rig.chains.find((c) => c.endBoneId === selBone) ?? null;
  const fps = project?.meta.fps ?? 24;

  /** Key the current pose of the selected bone (or whole rig) at the given frame. */
  const keyBoneAt = (frame: number) => {
    if (!ch || !shot || !selBone) return;
    const bones: RigPoseData["bones"] = {};
    const b = rig.bones.find((x) => x.id === selBone);
    if (b) bones[b.id] = { x: b.x, y: b.y, rotation: b.rotation };
    const prev = track?.keyframes.find((k) => k.frame === frame);
    const key: CharKeyframe = {
      frame,
      bones: { ...(prev?.bones ?? {}), ...bones },
      face: prev?.face ?? ch.rig?.face ?? defaultFace(),
      ease: "ease-in-out",
    };
    upsertCharKey(sceneId!, shotId!, ch.id, key);
  };

  /* AF-167 IK/FK blend: live slider value for the selected chain, keyed
     through the existing char-track keys at a chosen frame. The blended
     preview uses the SAME solveRig path as the stage. */
  const selBlendChain = selChain;
  const blendVal = selBlendChain ? (keyedBlend?.[selBlendChain.id] ?? selBlendChain.blend ?? 1) : 1;
  const keyBlendHere = () => {
    if (!ch || !shot || !selBlendChain) return;
    const prev = track?.keyframes.find((k) => k.frame === blendFrame);
    upsertCharKey(sceneId!, shotId!, ch.id, {
      frame: blendFrame,
      bones: prev?.bones ?? {},
      face: prev?.face ?? ch.rig?.face ?? defaultFace(),
      ease: "ease-in-out",
      chainBlends: { ...(prev?.chainBlends ?? {}), [selBlendChain.id]: blendVal },
    });
  };

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Bone className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Rig builder
        </span>
        {ch && (
          <button
            type="button"
            onClick={() => updateRigEnabled(ch.id, !rig.rigEnabled)}
            className={`ml-auto rounded-full px-2 py-0.5 text-[9px] font-bold ${rig.rigEnabled ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
          >
            rig {rig.rigEnabled ? "on" : "off"}
          </button>
        )}
      </div>
      {/* AF-165: auto-rig presets — build a complete skeleton in one undoable
            step. Replacing a non-empty rig requires an explicit second click so
            hand-built rigs are never silently destroyed. */}
      {ch && (
        <div className="space-y-1 rounded-xl border border-border/20 bg-surface p-1.5">
          <div className="flex items-center gap-1">
            <Sparkles className="size-3 text-gold" />
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Auto-rig presets
            </span>
          </div>
          {RIG_PRESETS.map((p) => {
            const fresh = rig.bones.length === 0;
            const armed = confirmKind === p.kind;
            return (
              <div key={p.kind} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!fresh && !armed) {
                      setConfirmKind(p.kind);
                      return;
                    }
                    applyRigPreset(ch.id, p.kind);
                    setConfirmKind(null);
                  }}
                  className="flex-1 rounded-lg border border-gold/30 px-2 py-1 text-left text-[10px] font-semibold text-gold hover:bg-gold/10"
                  title={p.description}
                >
                  {p.name}
                  <span className="ml-1 text-[8px] font-normal text-muted-foreground/60">
                    {fresh
                      ? "generate full rig"
                      : armed
                        ? "click again to replace"
                        : "replaces existing"}
                  </span>
                </button>
                {armed && (
                  <button
                    type="button"
                    onClick={() => setConfirmKind(null)}
                    className="rounded-lg border border-border/30 px-2 py-1 text-[9px] text-muted-foreground"
                    aria-label={`Cancel ${p.name} preset`}
                  >
                    cancel
                  </button>
                )}
              </div>
            );
          })}
          {rig.bones.length > 0 && (
            <p className="px-1 text-[8px] leading-tight text-muted-foreground/50">
              Applying a preset replaces the current {rig.bones.length}-bone rig (undo restores it).
            </p>
          )}
        </div>
      )}
      <CharacterPicker
        value={charId}
        onChange={(id) => {
          setCharId(id);
          setSelBone(null);
        }}
      />
      {characters.length === 0 && (
        <p className="rounded-xl border border-dashed border-border/30 py-4 text-center text-[10px] text-muted-foreground">
          No characters yet — create one in Height Chart or from a Template below.
        </p>
      )}

      {ch && (
        <>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => addRigBone(ch.id, selBone)}
              className="flex-1 rounded-lg bg-forge px-2 py-1.5 text-[10px] font-bold text-primary-foreground"
            >
              <Plus className="mr-1 inline size-3" />{" "}
              {selected ? `child of ${selected.name}` : "root bone"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!selBone) return;
                removeRigBone(ch.id, selBone);
                setSelBone(null);
              }}
              disabled={!selected}
              className="rounded-lg border border-border/30 px-2 py-1.5 text-muted-foreground/70 disabled:opacity-30"
              aria-label="Delete bone and children"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>

          {/* Hierarchy tree — indentation = depth, select to edit, re-parent controls */}
          <div className="space-y-0.5 rounded-xl border border-border/20 bg-surface p-1.5">
            <span className="px-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Hierarchy ({rig.bones.length})
            </span>
            {rig.bones.map((b, i) => {
              const depth = (() => {
                let d = 0;
                let cur: RigBone | undefined = b;
                const byId = new Map(rig.bones.map((x) => [x.id, x]));
                while (cur?.parentId && d < 12) {
                  cur = byId.get(cur.parentId);
                  d++;
                }
                return d;
              })();
              const chain = rig.chains.find((c) => c.endBoneId === b.id);
              return (
                <div
                  key={b.id}
                  className={`flex items-center gap-1 rounded-lg px-1.5 py-1 ${selBone === b.id ? "bg-gold/10" : ""}`}
                  style={{ paddingLeft: 6 + depth * 12 }}
                >
                  <button
                    type="button"
                    onClick={() => setSelBone(b.id)}
                    className="flex min-w-0 flex-1 items-center gap-1 text-left"
                  >
                    <span
                      className={`size-1.5 shrink-0 rounded-full ${chain ? "bg-teal" : "bg-gold/70"}`}
                    />
                    <span
                      className={`truncate text-[10px] font-semibold ${selBone === b.id ? "text-gold" : ""}`}
                    >
                      {b.name}
                    </span>
                    {chain && (
                      <span className="text-[8px] font-bold text-teal">IK{chain.length}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const parent = rig.bones[i - 1];
                      if (parent && parent.id !== b.id) reParentRigBone(ch.id, b.id, parent.id);
                    }}
                    disabled={i === 0}
                    className="rounded p-0.5 text-muted-foreground/50 hover:text-foreground disabled:opacity-20"
                    aria-label={`Re-parent ${b.name} to previous bone`}
                    title="Make child of previous bone"
                  >
                    <ChevronUp className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reParentRigBone(ch.id, b.id, null)}
                    className="rounded p-0.5 text-muted-foreground/50 hover:text-foreground"
                    aria-label={`Make ${b.name} a root bone`}
                    title="Make root"
                  >
                    <ChevronDown className="size-3" />
                  </button>
                </div>
              );
            })}
            {rig.bones.length === 0 && (
              <p className="px-1 pb-1 text-[9px] text-muted-foreground/50">
                No bones yet — add a root bone, then select it and add children.
              </p>
            )}
          </div>

          {/* Selected bone editor: rename, move, rotate, length — real rig transforms */}
          {selected && (
            <div className="space-y-1.5 rounded-xl border border-gold/25 bg-gold/[0.04] p-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-gold/80">
                  Bone
                </span>
                {selectedLocked && (
                  <span
                    className="rounded bg-amber-400/15 px-1 py-0.5 text-[8px] font-bold text-amber-300"
                    title="Locked in S300 — unlock with the rig lock tool"
                  >
                    locked
                  </span>
                )}
                <input
                  value={selected.name}
                  onChange={(e) => updateRigBone(ch.id, selected.id, { name: e.target.value })}
                  className="min-w-0 flex-1 rounded border border-border/30 bg-surface px-1.5 py-0.5 text-[10px] font-semibold outline-none"
                  aria-label="Bone name"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["x", "Offset X", -60, 60],
                    ["y", "Offset Y", -60, 60],
                    ["rotation", "Rotation", -180, 180],
                    ["length", "Length", 2, 80],
                  ] as const
                ).map(([prop, label, min, max]) => (
                  <label key={prop} className="text-[9px] font-semibold text-muted-foreground">
                    {label}: {Math.round(selected[prop] * 10) / 10}
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={prop === "rotation" ? 1 : 0.5}
                      value={selected[prop]}
                      disabled={selectedLocked}
                      onChange={(e) =>
                        updateRigBone(ch.id, selected.id, { [prop]: Number(e.target.value) })
                      }
                      className="mt-0.5 w-full accent-gold disabled:opacity-40"
                    />
                  </label>
                ))}
              </div>
              {/* FK keyframing through the existing char-track system */}
              {shot && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => keyBoneAt(0)}
                    className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-bold text-muted-foreground"
                    title="Key this bone's pose at frame 0"
                  >
                    key @ f0
                  </button>
                  {[1, 2, 3].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => keyBoneAt(f)}
                      className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-bold text-muted-foreground"
                      title={`Key this bone's pose at frame ${f} (t = ${((f / fps) as number).toFixed(2)}s)`}
                    >
                      f{f}
                    </button>
                  ))}
                  {track?.keyframes.some((k) => selBone! in k.bones) && (
                    <button
                      type="button"
                      onClick={() => {
                        for (const k of track.keyframes) {
                          if (selBone! in k.bones) removeCharKey(sceneId!, shotId!, ch.id, k.frame);
                        }
                      }}
                      className="ml-auto rounded p-0.5 text-muted-foreground/50 hover:text-red-400"
                      aria-label="Remove keys on this bone"
                      title="Remove this bone's keys"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* FK / IK mode + chain management */}
          {rig.bones.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMode("fk")}
                  className={`rounded-lg px-2 py-0.5 text-[9px] font-bold ${mode === "fk" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
                >
                  FK
                </button>
                <button
                  type="button"
                  onClick={() => setMode("ik")}
                  className={`rounded-lg px-2 py-0.5 text-[9px] font-bold ${mode === "ik" ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"}`}
                >
                  IK
                </button>
                {mode === "ik" && selected && !selChain && (
                  <button
                    type="button"
                    onClick={() => addIKChain(ch.id, selected.id, 2)}
                    className="ml-auto rounded bg-teal/15 px-2 py-0.5 text-[9px] font-bold text-teal"
                    title="Create an IK chain ending at the selected bone"
                  >
                    <Plus className="mr-0.5 inline size-3" /> IK chain @ {selected.name}
                  </button>
                )}
              </div>
              {mode === "fk" && (
                <p className="text-[9px] leading-relaxed text-muted-foreground/60">
                  FK: rotate a bone and its children follow the hierarchy. On the stage, drag a bone
                  tip to pose; rotation propagates to descendants.
                </p>
              )}
              {mode === "ik" && (
                <div className="space-y-1">
                  {rig.chains.length === 0 && (
                    <p className="text-[9px] text-muted-foreground/60">
                      No IK chains. Select a bone (e.g. Left Hand) and create a chain — then drag
                      its teal target on the stage and the chain solves toward it.
                    </p>
                  )}
                  {rig.chains.map((c: IKChain) => {
                    const end = rig.bones.find((b) => b.id === c.endBoneId);
                    return (
                      <div
                        key={c.id}
                        className="flex items-center gap-1.5 rounded-lg bg-surface-raised/60 px-2 py-1"
                      >
                        <Crosshair className="size-3 shrink-0 text-teal" />
                        <span className="min-w-0 flex-1 truncate text-[9px] font-semibold">
                          {end?.name ?? "?"} ×{c.length}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={c.blend ?? 1}
                          onChange={(e) =>
                            updateIKChain(ch.id, c.id, { blend: Number(e.target.value) })
                          }
                          className="w-10 accent-teal"
                          aria-label={`IK/FK blend for ${end?.name ?? "chain"}`}
                          title={`IK/FK blend — 0 = FK, 1 = IK (now ${(c.blend ?? 1).toFixed(2)})`}
                        />
                        <label className="flex items-center gap-0.5 text-[8px] text-muted-foreground">
                          len
                          <input
                            type="number"
                            min={1}
                            max={6}
                            value={c.length}
                            onChange={(e) =>
                              updateIKChain(ch.id, c.id, { length: Number(e.target.value) })
                            }
                            className="w-9 rounded border border-border/30 bg-surface px-0.5 text-center font-mono text-[9px]"
                            aria-label={`Chain length for ${end?.name}`}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => updateIKChain(ch.id, c.id, { enabled: !c.enabled })}
                          className={`rounded px-1 py-0.5 text-[8px] font-bold ${c.enabled ? "bg-teal/15 text-teal" : "bg-surface text-muted-foreground/50"}`}
                        >
                          {c.enabled ? "on" : "off"}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeIKChain(ch.id, c.id)}
                          className="rounded p-0.5 text-muted-foreground/50 hover:text-red-400"
                          aria-label={`Remove IK chain at ${end?.name}`}
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* AF-167 IK/FK blend keyframing — blend values live in the
              existing char-track keys; the mini-preview consumes the keyed
              value through the same solveRig path as the stage. */}
          {ch && shot && selBlendChain && (
            <div className="space-y-1.5 rounded-xl border border-teal/20 bg-surface p-2.5">
              <div className="flex items-center gap-1">
                <Wand2 className="size-3 text-teal" />
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
                  IK/FK blend ·{" "}
                  {rig.bones.find((b) => b.id === selBlendChain.endBoneId)?.name ?? "chain"}
                </span>
                <span className="ml-auto font-mono text-[9px] text-teal">
                  {blendVal.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[8px] text-muted-foreground/60">FK</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={blendVal}
                  onChange={(e) => {
                    if (!ch || !sceneId || !shotId || !selBlendChain) return;
                    const prev = track?.keyframes.find((k) => k.frame === blendFrame);
                    upsertCharKey(sceneId, shotId, ch.id, {
                      frame: blendFrame,
                      bones: prev?.bones ?? {},
                      face: prev?.face ?? ch.rig?.face ?? defaultFace(),
                      ease: "ease-in-out",
                      chainBlends: {
                        ...(prev?.chainBlends ?? {}),
                        [selBlendChain.id]: Number(e.target.value),
                      },
                    });
                  }}
                  className="min-w-0 flex-1 accent-teal"
                  aria-label={`IK/FK blend value keyed at frame ${blendFrame}`}
                />
                <span className="text-[8px] text-muted-foreground/60">IK</span>
                <input
                  type="number"
                  min={0}
                  value={blendFrame}
                  onChange={(e) =>
                    setBlendFrame(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                  }
                  className="w-12 rounded border border-border/30 bg-surface px-0.5 text-center font-mono text-[9px]"
                  aria-label="Blend keyframe frame"
                />
                <button
                  type="button"
                  onClick={keyBlendHere}
                  className="rounded bg-teal/15 px-1.5 py-0.5 text-[8px] font-bold text-teal"
                  title="Key the current whole-rig pose together with this blend value at the frame above"
                >
                  key pose + blend
                </button>
              </div>
              <p className="text-[8px] leading-tight text-muted-foreground/50">
                1 = pure IK, 0 = pure FK, between = blended solve. Values interpolate between keys
                with the key's ease; chains without a keyed value use the slider in the chain list.
              </p>
            </div>
          )}

          {/* Rig visualization mini-preview (same solve the stage uses) */}
          {rig.bones.length > 0 && (
            <div className="rounded-xl border border-border/40 bg-[oklch(0.06_0.01_265)] p-2">
              <svg viewBox="-50 -70 100 130" className="block h-36 w-full" aria-label="Rig preview">
                {rig.chains
                  .filter((c) => c.enabled)
                  .map((c) => (
                    <g key={c.id}>
                      <circle cx={c.tx} cy={-c.ty} r={2.4} fill="oklch(0.79 0.13 190)" />
                      <circle
                        cx={c.tx}
                        cy={-c.ty}
                        r={4.5}
                        fill="none"
                        stroke="oklch(0.79 0.13 190 / 0.4)"
                      />
                    </g>
                  ))}
                {[...poses.values()].map((p) => (
                  <line
                    key={p.id}
                    x1={p.ox}
                    y1={-p.oy}
                    x2={p.tx}
                    y2={-p.ty}
                    stroke={
                      selBone === p.id ? "oklch(0.82 0.16 72)" : "oklch(0.79 0.13 190 / 0.75)"
                    }
                    strokeWidth={selBone === p.id ? 3 : 2}
                    strokeLinecap="round"
                    className="cursor-pointer"
                    onClick={() => setSelBone(p.id)}
                  />
                ))}
              </svg>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ═══════════════ #25b — Advanced pose library (PREMIUM) ═══════════════ */

export function PoseLibraryPanel() {
  return (
    <Gate tier="premium">
      <PoseLibraryInner />
    </Gate>
  );
}

function PoseLibraryInner() {
  const { project, addPose, updatePose, removePose, applyRigPose, retargetPose, retargetFeedback } =
    useAnimStudio();
  const characters = project?.characters ?? [];
  const [charId, setCharId] = useState("");
  const [poseName, setPoseName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const ch = characters.find((c) => c.id === charId) ?? null;
  const poses = (project?.poses ?? []).filter((p) => p.characterId === charId && p.rigPose);
  // AF-169 retargeting: transfer one of this character's rig poses onto
  // another character's rig; the result lands in the library as a NEW pose.
  const [retargetingId, setRetargetingId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState("");
  const retargeting = (project?.poses ?? []).find((p) => p.id === retargetingId) ?? null;
  const otherChars = characters.filter((c) => c.id !== charId);
  const target = otherChars.find((c) => c.id === targetId) ?? null;
  const canRetarget = !!retargeting?.rigPose && !!target && (target.rig?.bones.length ?? 0) > 0;

  const doRetarget = () => {
    if (!retargeting || !target) return;
    retargetPose(retargeting.id, target.id);
  };

  const saveCurrent = () => {
    if (!ch || !poseName.trim()) return;
    const face = ch.rig?.face ?? defaultFace();
    addPose({
      characterId: ch.id,
      name: poseName.trim(),
      view: "custom",
      imageUrl: null,
      category: "rig pose",
      tags: [],
      favorite: false,
      rigPose: captureRigPose(ch.rig?.bones ?? [], face),
    });
    setPoseName("");
  };

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Save className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Advanced pose library
        </span>
      </div>
      <CharacterPicker value={charId} onChange={setCharId} />
      {retargetFeedback && (
        <p
          className={`flex items-start gap-1.5 rounded-xl border px-2.5 py-1.5 text-[9px] leading-snug ${
            retargetFeedback.ok
              ? "border-teal/30 bg-teal/[0.06] text-teal"
              : "border-red-400/30 bg-red-400/[0.06] text-red-300"
          }`}
        >
          {retargetFeedback.ok ? (
            <Check className="mt-px size-3 shrink-0" />
          ) : (
            <AlertTriangle className="mt-px size-3 shrink-0" />
          )}
          {retargetFeedback.message}
        </p>
      )}
      {ch && (
        <div className="flex gap-1.5">
          <input
            value={poseName}
            onChange={(e) => setPoseName(e.target.value)}
            placeholder="Save current rig + face as…"
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[11px] outline-none placeholder:text-muted-foreground/30"
          />
          <button
            type="button"
            onClick={saveCurrent}
            disabled={!poseName.trim()}
            className="vz-btn-gold px-3 text-[11px] disabled:opacity-40"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      )}
      {poses.length === 0 && ch && (
        <p className="rounded-xl border border-dashed border-border/30 py-4 text-center text-[10px] text-muted-foreground">
          No saved rig poses for {ch.name} yet. Pose the bones in the Rig panel, then save.
        </p>
      )}
      <div className="space-y-1">
        {poses.map((p) => {
          const boneCount = Object.keys(p.rigPose?.bones ?? {}).length;
          return (
            <div
              key={p.id}
              className="flex items-center gap-1.5 rounded-xl border border-border/20 bg-surface px-2.5 py-1.5"
            >
              {renaming?.id === p.id ? (
                <input
                  value={renaming.name}
                  autoFocus
                  onChange={(e) => setRenaming({ id: p.id, name: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && renaming.name.trim()) {
                      updatePose(p.id, { name: renaming.name.trim() });
                      setRenaming(null);
                    }
                    if (e.key === "Escape") setRenaming(null);
                  }}
                  className="min-w-0 flex-1 rounded border border-gold/40 bg-surface px-1.5 py-0.5 text-[10px] outline-none"
                />
              ) : (
                <button
                  type="button"
                  onDoubleClick={() => setRenaming({ id: p.id, name: p.name })}
                  onClick={() => ch && p.rigPose && applyRigPose(ch.id, p.rigPose)}
                  className="min-w-0 flex-1 text-left"
                  title="Click to apply to the character; double-click to rename"
                >
                  <span className="block truncate text-[10px] font-bold">{p.name}</span>
                  <span className="text-[8px] text-muted-foreground/60">
                    {boneCount} bone{boneCount === 1 ? "" : "s"} · face saved
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setRetargetingId((cur) => (cur === p.id ? null : p.id));
                  setTargetId("");
                }}
                className={`rounded p-1 text-[8px] font-bold ${
                  retargetingId === p.id ? "text-gold" : "text-muted-foreground/60 hover:text-gold"
                }`}
                aria-label={`Retarget pose ${p.name}`}
                aria-pressed={retargetingId === p.id}
                title="Retarget this pose onto another character's rig"
              >
                retarget
              </button>
              <button
                type="button"
                onClick={() => setRenaming({ id: p.id, name: p.name })}
                className="rounded p-1 text-[8px] font-bold text-muted-foreground/60 hover:text-gold"
                aria-label={`Rename pose ${p.name}`}
              >
                rename
              </button>
              {ch && p.rigPose && (
                <button
                  type="button"
                  onClick={() => applyRigPose(ch.id, p.rigPose!)}
                  className="rounded-lg border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal"
                >
                  apply
                </button>
              )}
              <button
                type="button"
                onClick={() => removePose(p.id)}
                className="rounded p-1 text-muted-foreground/40 hover:text-red-400"
                aria-label={`Delete pose ${p.name}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
      <p className="px-1 text-[8px] text-muted-foreground/40">
        Poses store the real bone transforms + facial controls — they apply back exactly and persist
        with the project. Compatible characters can reuse them via the same apply action.
      </p>
      {retargeting && (
        <div className="rounded-xl border border-gold/25 bg-gold/[0.04] p-2.5">
          <div className="mb-1 flex items-center gap-1.5 text-[9px] font-bold text-gold">
            <Wand2 className="size-3" /> Retarget “{retargeting.name}”
          </div>
          <p className="mb-1.5 text-[8px] leading-snug text-muted-foreground/60">
            Transfers the pose onto another character's rig by bone name — rotations, offsets
            (scaled to the target's proportions) and the face are re-expressed in the target's own
            rest space. The source pose is kept untouched.
          </p>
          <div className="flex gap-1.5">
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[11px] outline-none"
              aria-label="Retarget target character"
            >
              <option value="">Target character…</option>
              {otherChars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.rig?.bones.length ?? 0} bones
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={doRetarget}
              disabled={!canRetarget}
              className="vz-btn-gold shrink-0 px-3 text-[11px] disabled:opacity-40"
            >
              retarget
            </button>
          </div>
          {retargeting && !retargeting.rigPose && (
            <p className="mt-1.5 text-[8px] text-muted-foreground/60">
              This pose has no rig data (image-only) and cannot be retargeted.
            </p>
          )}
          {target && retargeting?.rigPose && !canRetarget && (
            <p className="mt-1.5 text-[8px] text-muted-foreground/60">
              {target.name} has no rig bones yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════ #8 — Pose-to-pose animation (FREE) ═══════════════ */

export function PoseToPosePanel({
  sceneId,
  shotId,
}: {
  sceneId: string | null;
  shotId: string | null;
}) {
  const {
    project,
    characters: _unused,
    upsertCharKey,
    removeCharKey,
  } = useAnimStudio() as ReturnType<typeof useAnimStudio> & { characters?: never };
  void _unused;
  const chars = project?.characters ?? [];
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const fps = project?.meta.fps ?? 24;
  const [charId, setCharId] = useState("");
  const ch = chars.find((c) => c.id === charId) ?? null;
  const track = shot?.charTracks?.find((t) => t.characterId === charId) ?? null;
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);
  const totalFrames = Math.round((shot?.duration ?? 4) * fps);

  const keyHere = (ease: CharKeyframe["ease"] = "ease-in-out") => {
    if (!ch || !sceneId || !shotId) return;
    const bones: RigPoseData["bones"] = {};
    for (const b of ch.rig?.bones ?? []) bones[b.id] = { x: b.x, y: b.y, rotation: b.rotation };
    const chainBlends: Record<string, number> = {};
    for (const c of ch.rig?.chains ?? []) chainBlends[c.id] = c.blend ?? 1;
    upsertCharKey(sceneId, shotId, ch.id, {
      frame,
      bones,
      face: ch.rig?.face ?? defaultFace(),
      ease,
      chainBlends,
    });
  };

  const clearPose = () => {
    if (!ch) return;
    removeCharKey(sceneId!, shotId!, ch.id, frame);
  };

  const step = (now: number) => {
    if (lastRef.current == null) lastRef.current = now;
    const dt = (now - lastRef.current) / 1000;
    lastRef.current = now;
    setFrame((f) => {
      const next = f + dt * fps;
      return next >= totalFrames ? 0 : next;
    });
    rafRef.current = requestAnimationFrame(step);
  };

  const sampled = useMemo(
    () => charSampleAt(track, Math.floor(frame) + (frame % 1)),
    [track, frame],
  );

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Camera className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Pose-to-pose
        </span>
        <span className="ml-auto rounded bg-lime/10 px-1.5 py-px text-[8px] font-bold text-lime">
          FREE
        </span>
      </div>
      <p className="text-[9px] leading-relaxed text-muted-foreground/60">
        Pose the character in the Rig panel, key it at a frame, change the pose, key again — the
        stage interpolates between poses. Keys stay editable and render during playback.
      </p>
      <CharacterPicker value={charId} onChange={setCharId} />
      {ch && shot && (
        <>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => keyHere()}
              className="flex-1 rounded-lg bg-forge px-2 py-1.5 text-[10px] font-bold text-primary-foreground"
            >
              <Plus className="mr-1 inline size-3" /> key pose @ f{Math.floor(frame)}
            </button>
            <button
              type="button"
              onClick={clearPose}
              className="rounded-lg border border-border/30 px-2 py-1.5 text-muted-foreground/70"
              aria-label="Remove key at current frame"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>

          {/* Frame scrubber + key markers */}
          <div className="rounded-xl border border-border/20 bg-surface p-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="grid size-6 place-items-center rounded-full bg-foreground/90 text-background"
                aria-label={playing ? "Pause preview" : "Play preview"}
              >
                {playing ? <Pause className="size-3" /> : <Play className="ml-0.5 size-3" />}
              </button>
              <input
                type="range"
                min={0}
                max={totalFrames}
                step={0.25}
                value={frame}
                onChange={(e) => {
                  setPlaying(false);
                  setFrame(Number(e.target.value));
                }}
                className="min-w-0 flex-1 accent-gold"
                aria-label="Playhead frame"
              />
              <span className="w-12 text-right font-mono text-[9px] tabular-nums text-muted-foreground">
                f{Math.floor(frame)}·{(frame / fps).toFixed(2)}s
              </span>
            </div>
            {/* key chips */}
            <div className="relative mt-1.5 h-5">
              {track?.keyframes.map((k) => (
                <button
                  key={k.frame}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setFrame(k.frame);
                  }}
                  className="absolute top-0 -translate-x-1/2 rounded bg-gold/15 px-1 py-px text-[8px] font-bold text-gold"
                  style={{ left: `${(k.frame / totalFrames) * 100}%` }}
                  title={`Key @ f${k.frame} — ${Object.keys(k.bones).length} bones, ease ${k.ease}`}
                >
                  {k.frame}
                </button>
              ))}
              {(!track || track.keyframes.length === 0) && (
                <span className="text-[8px] text-muted-foreground/50">
                  no keys yet — pose the rig and press “key pose”
                </span>
              )}
            </div>
          </div>

          {/* Ease editor for keys (existing easing vocabulary) */}
          {track && track.keyframes.length > 0 && (
            <div className="space-y-1">
              {track.keyframes.map((k) => (
                <div
                  key={k.frame}
                  className="flex items-center gap-1.5 text-[9px] text-muted-foreground"
                >
                  <span className="w-8 font-mono text-gold/80">f{k.frame}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {Object.keys(k.bones).length} bones keyed
                  </span>
                  <select
                    value={k.ease}
                    onChange={(e) =>
                      upsertCharKey(sceneId!, shotId!, ch.id, {
                        ...k,
                        ease: e.target.value as CharKeyframe["ease"],
                      })
                    }
                    className="rounded border border-border/30 bg-surface px-0.5 py-0.5 text-[8px]"
                    aria-label={`Easing into frame ${k.frame}`}
                  >
                    <option value="linear">linear</option>
                    <option value="ease-in">ease-in</option>
                    <option value="ease-out">ease-out</option>
                    <option value="ease-in-out">ease-in-out</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeCharKey(sceneId!, shotId!, ch.id, k.frame)}
                    className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                    aria-label={`Delete key at frame ${k.frame}`}
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Live interpolation readout — proves sampling works */}
          {sampled && (
            <div className="rounded-xl border border-teal/20 bg-teal/[0.04] px-2.5 py-1.5">
              <p className="text-[9px] text-teal">
                interpolating: {Object.keys(sampled.bones).length} bones, mouthOpen{" "}
                {Math.round(sampled.face.mouthOpen)}%
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ═══════════════ #9 — Character templates (FREE) ═══════════════ */

export function CharacterTemplatesPanel() {
  const {
    project,
    addCharacter,
    saveCharacterTemplate,
    removeCharacterTemplate,
    createCharacterFromTemplate,
  } = useAnimStudio();
  const templates = project?.templates ?? [];
  const [charId, setCharId] = useState("");
  const [tplName, setTplName] = useState("");

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Copy className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Character templates
        </span>
        <span className="ml-auto rounded bg-lime/10 px-1.5 py-px text-[8px] font-bold text-lime">
          FREE
        </span>
      </div>

      {/* Save current character (with rig) as a template */}
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Save character as template
        </span>
        <CharacterPicker value={charId} onChange={setCharId} />
        <div className="flex gap-1.5">
          <input
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            placeholder="Template name"
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[11px] outline-none placeholder:text-muted-foreground/30"
          />
          <button
            type="button"
            disabled={!charId}
            onClick={() => {
              saveCharacterTemplate(
                charId,
                tplName ||
                  `${project?.characters.find((c) => c.id === charId)?.name ?? "character"} template`,
              );
              setTplName("");
            }}
            className="vz-btn-gold px-3 text-[11px] disabled:opacity-40"
          >
            <Save className="size-3.5" />
          </button>
        </div>
        <p className="text-[8px] text-muted-foreground/50">
          Templates snapshot the full character — structure, rig, bones and face defaults.
        </p>
      </div>

      {/* Template list → create real characters */}
      {templates.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/30 py-4 text-center text-[10px] text-muted-foreground">
          No templates yet. Every saved template creates a complete, editable character.
        </p>
      ) : (
        templates.map((t) => (
          <div
            key={t.id}
            className="flex items-center gap-2 rounded-xl border border-border/20 bg-surface px-2.5 py-1.5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[10px] font-bold">{t.name}</p>
              <p className="text-[8px] text-muted-foreground/60">
                rig{" "}
                {(() => {
                  try {
                    return (JSON.parse(t.payload) as { rig: { bones: unknown[] } }).rig.bones
                      .length;
                  } catch {
                    return "?";
                  }
                })()}{" "}
                bones · {new Date(t.createdAt).toLocaleDateString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => createCharacterFromTemplate(t.id)}
              className="rounded-lg border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal"
            >
              <Plus className="mr-0.5 inline size-3" /> character
            </button>
            <button
              type="button"
              onClick={() => removeCharacterTemplate(t.id)}
              className="rounded p-1 text-muted-foreground/40 hover:text-red-400"
              aria-label={`Delete template ${t.name}`}
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        ))
      )}
      <p className="px-1 text-[8px] text-muted-foreground/40">
        New characters appear in Height Chart, Blocking, Rig and every other character tool.
      </p>
    </div>
  );
}

/* ═══════════════ #10 — Facial expression controls (FREE) ═══════════════ */

const FACE_PROPS: Array<{ key: keyof FaceControls; label: string }> = [
  { key: "eyeL", label: "Eye L" },
  { key: "eyeR", label: "Eye R" },
  { key: "browL", label: "Brow L" },
  { key: "browR", label: "Brow R" },
  { key: "mouthOpen", label: "Mouth open" },
  { key: "mouthWide", label: "Mouth wide" },
  { key: "jaw", label: "Jaw" },
];

/** FaceSvg renders the live face from FaceControls — the same draw the stage uses. */
export function FaceSvg({ face, size = 64 }: { face: FaceControls; size?: number }) {
  const open = (v: number) => Math.max(0, Math.min(1, (v - 20) / 60));
  const brow = (v: number) => (v - 50) / 50;
  const wide = (face.mouthWide - 50) / 50;
  const w = 10 + wide * 7;
  const h = 1 + open(face.mouthOpen) * 9;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-label="Face preview">
      <circle
        cx="32"
        cy="32"
        r="26"
        fill="oklch(0.2 0.02 265)"
        stroke="oklch(0.82 0.16 72 / 0.5)"
      />
      {/* eyes */}
      <ellipse
        cx="22"
        cy="27"
        rx="4.5"
        ry={1.5 + open(face.eyeL) * 3}
        fill="oklch(0.95 0.01 250)"
      />
      <ellipse
        cx="42"
        cy="27"
        rx="4.5"
        ry={1.5 + open(face.eyeR) * 3}
        fill="oklch(0.95 0.01 250)"
      />
      {/* brows */}
      <line
        x1="17"
        y1={20 - brow(face.browL) * 3}
        x2="27"
        y2={19.5 - brow(face.browL) * 4.5}
        stroke="oklch(0.82 0.16 72)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <line
        x1="37"
        y1={19.5 - brow(face.browR) * 4.5}
        x2="47"
        y2={20 - brow(face.browR) * 3}
        stroke="oklch(0.82 0.16 72)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* mouth */}
      <ellipse
        cx="32"
        cy="44"
        rx={w}
        ry={h / 2}
        fill="oklch(0.32 0.06 25)"
        stroke="oklch(0.82 0.16 72 / 0.7)"
        strokeWidth="1.2"
      />
      {/* jaw drop hint */}
      <path
        d={`M ${32 - w} ${50 + open(face.jaw) * 3} Q 32 ${52 + open(face.jaw) * 6} ${32 + w} ${50 + open(face.jaw) * 3}`}
        stroke="oklch(0.82 0.16 72 / 0.35)"
        fill="none"
        strokeWidth="1"
      />
    </svg>
  );
}

export function FacePanel() {
  const { project, setCharacterFace, saveExpression, removeExpression } = useAnimStudio();
  const characters = project?.characters ?? [];
  const [charId, setCharId] = useState("");
  const ch = characters.find((c) => c.id === charId) ?? null;
  const face = ch?.rig?.face ?? defaultFace();
  const [exprName, setExprName] = useState("");

  const set = (k: keyof FaceControls, v: number) => {
    if (!ch) return;
    setCharacterFace(ch.id, { ...face, [k]: v });
  };

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Sparkles className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Facial expressions
        </span>
        <span className="ml-auto rounded bg-lime/10 px-1.5 py-px text-[8px] font-bold text-lime">
          FREE
        </span>
      </div>
      <CharacterPicker value={charId} onChange={setCharId} />
      {ch && (
        <>
          {/* Live face — every slider below moves this face */}
          <div className="flex items-center justify-center rounded-xl border border-border/40 bg-[oklch(0.06_0.01_265)] py-3">
            <FaceSvg face={face} size={96} />
          </div>

          {/* Presets */}
          <div className="flex flex-wrap gap-1">
            {FACE_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setCharacterFace(ch.id, p.face)}
                className="rounded-full border border-border/30 px-2 py-0.5 text-[9px] font-semibold text-muted-foreground hover:border-gold/40 hover:text-gold"
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Controls */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {FACE_PROPS.map(({ key, label }) => (
              <label key={key} className="text-[9px] font-semibold text-muted-foreground">
                {label}: {Math.round(face[key])}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={face[key]}
                  onChange={(e) => set(key, Number(e.target.value))}
                  className="mt-0.5 w-full accent-gold"
                />
              </label>
            ))}
          </div>

          <div className="flex gap-1.5">
            <input
              value={exprName}
              onChange={(e) => setExprName(e.target.value)}
              placeholder="Save expression as…"
              className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[11px] outline-none placeholder:text-muted-foreground/30"
            />
            <button
              type="button"
              disabled={!exprName.trim()}
              onClick={() => {
                saveExpression(ch.id, exprName.trim(), face);
                setExprName("");
              }}
              className="vz-btn-gold px-3 text-[11px] disabled:opacity-40"
            >
              <Plus className="size-3.5" />
            </button>
          </div>

          {/* Saved expressions */}
          {(ch.rig?.expressions ?? []).map((e) => (
            <div
              key={e.id}
              className="flex items-center gap-2 rounded-xl border border-border/20 bg-surface px-2.5 py-1.5"
            >
              <FaceSvg face={e.face} size={30} />
              <span className="min-w-0 flex-1 truncate text-[10px] font-semibold">{e.name}</span>
              <button
                type="button"
                onClick={() => setCharacterFace(ch.id, e.face)}
                className="rounded-lg border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal"
              >
                apply
              </button>
              <button
                type="button"
                onClick={() => removeExpression(ch.id, e.id)}
                className="rounded p-1 text-muted-foreground/40 hover:text-red-400"
                aria-label={`Delete expression ${e.name}`}
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          ))}
          <p className="px-1 text-[8px] text-muted-foreground/40">
            The face renders on the character's stage layer and interpolates in pose-to-pose keys.
          </p>
        </>
      )}
    </div>
  );
}

/* ═══════════════ #11 — Lip-sync timeline (PREMIUM) + #12 auto mouth shapes (PREMIUM+) ═══════════════ */

const MOUTH_SHAPES: MouthShape[] = ["A", "B", "C", "D", "E", "F", "closed"];

export function LipsyncTimelinePanel({
  sceneId,
  shotId,
}: {
  sceneId: string | null;
  shotId: string | null;
}) {
  return (
    <Gate tier="premium">
      <LipsyncTimelineInner sceneId={sceneId} shotId={shotId} />
    </Gate>
  );
}

function LipsyncTimelineInner({
  sceneId,
  shotId,
}: {
  sceneId: string | null;
  shotId: string | null;
}) {
  const { project, setMouthCues, updateAudioCue, upsertCharKey } = useAnimStudio();
  const { hasAccess } = usePlan();
  const canAuto = hasAccess("premium_plus");
  const characters = project?.characters ?? [];
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const fps = project?.meta.fps ?? 24;
  const totalFrames = Math.round((shot?.duration ?? 4) * fps);
  const [charId, setCharId] = useState("");
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const ch = characters.find((c) => c.id === charId) ?? null;
  const cues = ch?.rig?.mouthCues ?? [];

  /* ── Dialogue-cue link (Audio batch): real cue ↔ character association ── */
  const dialogueCues = (project?.audioCues ?? []).filter((c) => c.kind === "dialogue");
  const [dialogueCueId, setDialogueCueId] = useState("");
  const [timingClipboard, setTimingClipboard] = useState<MouthCue[] | null>(null);
  const linkedCue = dialogueCues.find((c) => c.id === dialogueCueId) ?? null;

  /** Auto timing (deterministic, NOT AI): map the linked cue's transcript
   *  across the cue's own window, replacing generated cues (manual kept). */
  const generateTimingFromCue = () => {
    if (!ch || !linkedCue || !linkedCue.transcript.trim()) return;
    const s = Math.round(linkedCue.start * fps);
    const e = Math.max(s + 1, Math.round((linkedCue.start + linkedCue.duration) * fps));
    const manual = cues.filter((c) => !c.generated);
    const words = transcriptToMouthCues(linkedCue.transcript, 0, 1, true);
    setMouthCues(ch.id, [...manual, ...distributeMouthCues(words, s, e)]);
  };

  /** Production speed: copy this character's mouth timing for reuse. */
  const copyTiming = () => {
    if (!ch || cues.length === 0) return;
    setTimingClipboard(cues.map((c) => ({ ...c })));
  };
  const pasteTiming = () => {
    if (!ch || !timingClipboard || timingClipboard.length === 0) return;
    const minSrc = Math.min(...timingClipboard.map((c) => c.frame));
    setMouthCues(ch.id, offsetMouthCues(timingClipboard, -minSrc));
  };

  /** Generate from transcript — deterministic local phoneme-class mapping. */
  const generateFromTranscript = () => {
    if (!ch || !transcript.trim()) return;
    const startFrame = cues.length > 0 ? Math.max(...cues.map((c) => c.frame)) + 1 : 0;
    const gen = transcriptToMouthCues(transcript, startFrame, 2, true);
    setMouthCues(ch.id, [...cues, ...gen]);
    setTranscript("");
  };

  /** Generate from real audio via local RMS energy analysis (no fake AI). */
  const generateFromAudio = async (file: File) => {
    if (!ch) return;
    setBusy(true);
    setError(null);
    try {
      const buf = await file.arrayBuffer();
      const gen = await analyzeAudioEnergy(buf, fps, 0);
      setMouthCues(ch.id, [...cues, ...gen]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Audio analysis failed");
    } finally {
      setBusy(false);
    }
  };

  const setShapeAt = (frame: number, shape: MouthShape) => {
    if (!ch) return;
    const existing = cues.find((c) => c.frame === frame);
    const next = existing
      ? cues.map((c) => (c.frame === frame ? { ...c, shape, generated: false } : c))
      : [...cues, { frame, shape, generated: false }];
    setMouthCues(ch.id, next);
  };

  const clearGenerated = () => {
    if (!ch) return;
    setMouthCues(
      ch.id,
      cues.filter((c) => !c.generated),
    );
  };

  /** Bake the current cue into a pose-to-pose face key at that frame. */
  const keyFaceAtCue = (cue: MouthCue) => {
    if (!ch || !sceneId || !shotId) return;
    const face = mouthToFace(cue.shape, ch.rig?.face ?? defaultFace());
    upsertCharKey(sceneId, shotId, ch.id, {
      frame: cue.frame,
      bones: {},
      face,
      ease: "linear",
    });
  };

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <FileAudio className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Lip-sync timeline
        </span>
      </div>
      <CharacterPicker value={charId} onChange={setCharId} />
      {ch && (
        <>
          {/* Generation controls */}
          <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Mouth-shape generation
            </span>
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Type dialogue to map mouth shapes…"
              className="h-14 w-full resize-none rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[11px] outline-none placeholder:text-muted-foreground/30"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={generateFromTranscript}
                disabled={!transcript.trim()}
                className="flex-1 rounded-lg bg-forge px-2 py-1.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40"
              >
                <Wand2 className="mr-1 inline size-3" /> map transcript
              </button>
              <button
                type="button"
                disabled={!canAuto || busy}
                onClick={() => fileRef.current?.click()}
                className="flex-1 rounded-lg border border-gold/40 px-2 py-1.5 text-[10px] font-bold text-gold disabled:opacity-40"
                title={canAuto ? "Analyze audio locally (Web Audio)" : "Requires Premium+"}
              >
                {busy ? "analyzing…" : "analyze audio"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void generateFromAudio(f);
                  e.target.value = "";
                }}
              />
            </div>
            {!canAuto && (
              <p className="flex items-start gap-1 text-[8px] leading-relaxed text-amber-300/80">
                <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                Audio analysis needs Premium+. Transcript mapping is deterministic local analysis —
                no AI backend, honestly labelled. Phoneme-accurate AI analysis still requires
                VITE_AI_AUDIO_KEY (existing Lipsync panel).
              </p>
            )}
            {error && <p className="text-[9px] text-red-400">{error}</p>}
          </div>

          {/* Dialogue-cue link + honest auto timing + timing copy/paste */}
          <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Dialogue cue
            </span>
            <select
              value={dialogueCueId}
              onChange={(e) => setDialogueCueId(e.target.value)}
              className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none"
            >
              <option value="">— none —</option>
              {dialogueCues.map((c) => (
                <option key={c.id} value={c.id}>
                  {ch && c.characterId === ch.id ? "★ " : ""}
                  {c.name} · {c.start.toFixed(1)}s +{c.duration.toFixed(1)}s
                </option>
              ))}
            </select>
            {linkedCue && (
              <>
                <input
                  value={linkedCue.transcript}
                  onChange={(e) => updateAudioCue(linkedCue.id, { transcript: e.target.value })}
                  placeholder="Dialogue text (saved on the cue)…"
                  className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none placeholder:text-muted-foreground/30"
                />
                <button
                  type="button"
                  onClick={generateTimingFromCue}
                  disabled={!linkedCue.transcript.trim()}
                  className="w-full rounded-lg bg-forge px-2 py-1.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40"
                  title="Deterministic local timing from the transcript — no AI"
                >
                  <Wand2 className="mr-1 inline size-3" /> Generate timing
                </button>
              </>
            )}
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={copyTiming}
                disabled={cues.length === 0}
                className="flex-1 rounded-lg border border-border/30 px-2 py-1.5 text-[10px] font-semibold text-muted-foreground disabled:opacity-40"
              >
                <Copy className="mr-1 inline size-3" /> copy timing
              </button>
              <button
                type="button"
                onClick={pasteTiming}
                disabled={!timingClipboard}
                className="flex-1 rounded-lg border border-border/30 px-2 py-1.5 text-[10px] font-semibold text-muted-foreground disabled:opacity-40"
                title="Paste copied mouth timing at frame 0"
              >
                paste timing
              </button>
            </div>
          </div>

          {/* Mouth timeline grid — frame × shape, editable */}
          <div className="rounded-xl border border-border/20 bg-surface p-2">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
                Mouth timeline ({cues.length} cues)
              </span>
              {cues.some((c) => c.generated) && (
                <button
                  type="button"
                  onClick={clearGenerated}
                  className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-semibold text-muted-foreground"
                >
                  clear generated
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[280px]">
                {/* shape rows */}
                {MOUTH_SHAPES.map((shape) => (
                  <div key={shape} className="flex items-center gap-px">
                    <span className="w-6 shrink-0 font-display text-[8px] font-bold text-gold/80">
                      {shape}
                    </span>
                    <div className="flex flex-1 gap-px">
                      {Array.from({ length: Math.min(totalFrames, 48) }, (_, f) => {
                        const cue = cues.find((c) => c.frame === f);
                        const active = cue?.shape === shape;
                        return (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setShapeAt(f, active ? "closed" : shape)}
                            className={`h-3.5 flex-1 rounded-[2px] ${active ? (cue?.generated ? "bg-teal" : "bg-gold") : "bg-surface-raised/60 hover:bg-foreground/20"}`}
                            title={`f${f}: ${cue ? `${cue.shape}${cue.generated ? " (generated)" : ""}` : "empty"}`}
                            aria-label={`Frame ${f} shape ${shape}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="mt-0.5 flex items-center gap-px pl-6 text-[7px] text-muted-foreground/40">
                  {Array.from({ length: Math.min(totalFrames, 48) }, (_, f) => (
                    <span key={f} className="flex-1 text-center">
                      {f % 6 === 0 ? f : ""}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-1 text-[8px] text-muted-foreground/40">
              Click a cell to place/replace that shape at a frame. Teal = generated, gold = manual.
            </p>
          </div>

          {/* Cue list → key the face into pose-to-pose */}
          {cues.length > 0 && (
            <div className="space-y-0.5">
              {cues
                .slice()
                .sort((a, b) => a.frame - b.frame)
                .slice(0, 24)
                .map((c) => (
                  <div
                    key={c.frame}
                    className="flex items-center gap-1.5 text-[9px] text-muted-foreground"
                  >
                    <span className="w-10 font-mono text-gold/80">f{c.frame}</span>
                    <span className="w-8 font-display font-bold text-gold">{c.shape}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {c.generated ? "generated" : "manual"}
                    </span>
                    <button
                      type="button"
                      onClick={() => keyFaceAtCue(c)}
                      className="rounded border border-border/30 px-1.5 py-0.5 text-[8px] font-bold text-muted-foreground hover:text-gold"
                      title="Key the mouth face at this frame (pose-to-pose)"
                    >
                      key face
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMouthCues(
                          ch.id,
                          cues.filter((x) => x.frame !== c.frame),
                        )
                      }
                      className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                      aria-label={`Delete cue at frame ${c.frame}`}
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
            </div>
          )}
          <p className="px-1 text-[8px] text-muted-foreground/40">
            “key face” writes the viseme's facial controls into the character's pose-to-pose keys —
            the mouth animates on the stage through the existing keyframe system.
          </p>
        </>
      )}
    </div>
  );
}
