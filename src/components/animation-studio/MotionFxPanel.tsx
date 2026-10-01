/**
 * Vorzeliqzy Animation Studio — Motion FX (Batch 4, master-spec #36)
 * ─────────────────────────────────────────────────────────────────────
 * ONE grouped panel for the planned "Effects & Motion" batch:
 *   • Layer FX (FREE)        — glow/bloom + motion blur on the selected layer
 *   • Basic particle presets (FREE) — preset VFX layers via the EXISTING
 *     stage VFX engine (no second engine; full control stays in Pro Tools)
 *   • Procedural motion (PREMIUM)   — deterministic transform presets
 *   • Particle emitters (PREMIUM)   — point emitters with gravity/wind
 *   • Heavy physics (PREMIUM+)      — larger particle budget + floor
 *     collision & settling (software approximation, honestly labeled)
 *
 * All state lives on the shot/layer through the existing AnimStudio context
 * ops (updateShotStage / updateStageLayer) — one store, undo/redo included.
 * Premium sub-capabilities gate INSIDE the free panel via usePlan, exactly
 * like the tier-roadmap planned it.
 */

import { useState } from "react";
import { Lock, Plus, Sparkles, Trash2, Wind, Zap } from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import {
  defaultEmitter,
  defaultLayerFx,
  defaultLayerJiggle,
  defaultLayerMotion,
  defaultVfxLayer,
  imageLutFilter,
  LUT_PRESETS,
  type LayerFx,
  type LayerJiggle,
  type LayerMotion,
  type LutPresetId,
  type ParticleEmitter,
  type VfxLayer,
} from "@/lib/animation-studio/types";
import { usePlan } from "@/lib/entitlements";
import type { VfxFollow } from "@/lib/animation-studio/types";

const MOTION_KINDS: Array<{ k: LayerMotion["kind"]; label: string }> = [
  { k: "none", label: "off" },
  { k: "sway", label: "Sway" },
  { k: "bounce", label: "Bounce" },
  { k: "spin", label: "Spin" },
  { k: "pulse", label: "Pulse" },
  { k: "float", label: "Float" },
  { k: "wobble", label: "Wobble" },
];

/** Free basic particle presets — the same VfxLayer engine Pro Tools edits. */
const BASIC_PRESETS: Array<{ kind: VfxLayer["kind"]; label: string }> = [
  { kind: "rain", label: "Rain" },
  { kind: "snow", label: "Snow" },
  { kind: "sparkle", label: "Sparkle" },
  { kind: "fog", label: "Fog" },
];

function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="w-16 shrink-0 text-[9px] text-muted-foreground">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-gold"
      />
      <span className="w-7 shrink-0 text-right font-mono text-[9px] tabular-nums text-muted-foreground">
        {value}
      </span>
    </label>
  );
}

function SectionHead({
  icon: Icon,
  title,
  tier,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  tier: "free" | "premium" | "premium_plus";
}) {
  const { hasAccess } = usePlan();
  const locked =
    tier === "premium_plus"
      ? !hasAccess("premium_plus")
      : tier === "premium"
        ? !hasAccess("premium")
        : false;
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="size-3.5 text-gold" />
      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
        {title}
      </span>
      {tier === "free" ? (
        <span className="rounded bg-lime/10 px-1.5 py-px text-[8px] font-bold text-lime">free</span>
      ) : locked ? (
        <span className="ml-auto flex items-center gap-0.5 rounded bg-gold/10 px-1.5 py-px text-[8px] font-bold text-gold">
          <Lock className="size-2.5" /> {tier === "premium_plus" ? "Premium+" : "Premium"}
        </span>
      ) : (
        <span className="ml-auto rounded bg-teal/10 px-1.5 py-px text-[8px] font-bold text-teal">
          active
        </span>
      )}
    </div>
  );
}

/* ═══════════ Layer FX (free) + procedural motion (premium) ═══════════ */

function LayerFxSection({
  sceneId,
  shotId,
  layerId,
}: {
  sceneId: string;
  shotId: string;
  layerId: string;
}) {
  const { project, updateStageLayer } = useAnimStudio();
  const { hasAccess } = usePlan();
  const canAdvanced = hasAccess("premium");
  const canMotion = hasAccess("premium");
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const layer = shot?.layers.find((l) => l.id === layerId);
  if (!layer) return null;

  const fx = layer.fx ?? defaultLayerFx();
  const motion = layer.motion ?? defaultLayerMotion();

  const patchFx = (u: Partial<LayerFx>) =>
    updateStageLayer(sceneId, shotId, layerId, { fx: { ...fx, ...u } });
  const patchMotion = (u: Partial<LayerMotion>) =>
    updateStageLayer(sceneId, shotId, layerId, { motion: { ...motion, ...u } });

  return (
    <>
      {/* ── Glow / bloom + motion blur (free presets; advanced quality premium) ── */}
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <SectionHead icon={Sparkles} title={`Layer FX — ${layer.name}`} tier="free" />
        <Slider label="Glow" value={fx.glow} onChange={(v) => patchFx({ glow: v })} />
        <label className="flex items-center gap-1.5">
          <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Halo color</span>
          <input
            type="color"
            value={fx.glowColor.startsWith("#") ? fx.glowColor : "#f5d78e"}
            onChange={(e) => patchFx({ glowColor: e.target.value })}
            className="size-5 shrink-0 cursor-pointer rounded border border-border/30 bg-transparent"
            aria-label="Glow halo color"
          />
        </label>
        <Slider
          label="Motion blur"
          value={fx.motionBlur}
          onChange={(v) => patchFx({ motionBlur: v })}
        />
        <div className="flex gap-1">
          {(["basic", "advanced"] as const).map((q) => {
            const locked = q === "advanced" && !canAdvanced;
            return (
              <button
                key={q}
                type="button"
                disabled={locked && fx.quality !== q}
                onClick={() => patchFx({ quality: q })}
                className={`flex-1 rounded-lg border py-1 text-[9px] font-bold capitalize ${
                  fx.quality === q
                    ? "border-gold/40 bg-gold/10 text-gold"
                    : locked
                      ? "border-border/20 text-muted-foreground/40"
                      : "border-border/30 text-muted-foreground"
                }`}
                title={locked ? "Advanced FX quality requires Premium" : undefined}
              >
                {locked && <Lock className="mr-0.5 inline size-2.5" />}
                {q}
              </button>
            );
          })}
        </div>
        <p className="text-[8px] leading-relaxed text-muted-foreground/50">
          Glow = bloom halo on the layer itself. Motion blur ghosts trail the layer's real velocity
          from its keyframes/motion path.{" "}
          {canAdvanced ? "Advanced = 4-g shutter pass." : "Advanced quality needs Premium."}
        </p>
      </div>

      {/* ── Procedural motion presets (premium) ── */}
      <div
        className={`space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5 ${canMotion ? "" : "opacity-90"}`}
      >
        <SectionHead icon={Zap} title="Procedural motion" tier="premium" />
        <div className="grid grid-cols-4 gap-1">
          {MOTION_KINDS.map(({ k, label }) => {
            const locked = k !== "none" && !canMotion;
            const active = motion.kind === k;
            return (
              <button
                key={k}
                type="button"
                disabled={locked && !active}
                onClick={() => patchMotion(k === "none" ? { kind: "none" } : { kind: k })}
                className={`rounded-lg border py-1 text-[9px] font-bold ${
                  active
                    ? "border-teal/40 bg-teal/10 text-teal"
                    : locked
                      ? "border-border/20 text-muted-foreground/40"
                      : "border-border/30 text-muted-foreground hover:border-gold/40"
                }`}
                title={locked ? "Procedural motion requires Premium" : undefined}
              >
                {locked && !active && <Lock className="mr-0.5 inline size-2.5" />}
                {label}
              </button>
            );
          })}
        </div>
        {motion.kind !== "none" && (
          <>
            <Slider
              label="Amount"
              value={motion.amount}
              onChange={(v) => patchMotion({ amount: v })}
            />
            <Slider
              label="Speed"
              value={motion.speed}
              onChange={(v) => patchMotion({ speed: v })}
            />
          </>
        )}
        <p className="text-[8px] leading-relaxed text-muted-foreground/50">
          {canMotion
            ? "Deterministic procedural drivers on top of keyframes — 'Bounce' includes floor-collision squash."
            : "Deterministic procedural drivers (sway/bounce/spin/pulse/float/wobble) — Premium."}
        </p>
      </div>

      {/* ── AF-172 jiggle / secondary motion (premium) ── */}
      <JiggleSection
        sceneId={sceneId}
        shotId={shotId}
        layerId={layerId}
        jiggle={layer.jiggle ?? defaultLayerJiggle()}
        motionOn={motion.kind !== "none"}
      />
    </>
  );
}

/** AF-172: damped-spring follow-through driven by the layer's motion preset. */
function JiggleSection({
  sceneId,
  shotId,
  layerId,
  jiggle,
  motionOn,
}: {
  sceneId: string;
  shotId: string;
  layerId: string;
  jiggle: LayerJiggle;
  motionOn: boolean;
}) {
  const { updateStageLayer } = useAnimStudio();
  const { hasAccess } = usePlan();
  const can = hasAccess("premium");
  const patch = (u: Partial<LayerJiggle>) =>
    updateStageLayer(sceneId, shotId, layerId, { jiggle: { ...jiggle, ...u } });
  return (
    <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
      <div className="flex items-center gap-1.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Jiggle · secondary motion
        </span>
        <button
          type="button"
          disabled={!can}
          onClick={() => patch({ enabled: !jiggle.enabled })}
          className={`ml-auto rounded px-1.5 py-0.5 text-[8px] font-bold disabled:opacity-40 ${
            jiggle.enabled ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"
          }`}
        >
          {jiggle.enabled ? "on" : "off"}
        </button>
      </div>
      {jiggle.enabled && (
        <>
          <Slider
            label="Stiffness"
            value={jiggle.stiffness}
            onChange={(v) => patch({ stiffness: v })}
          />
          <Slider label="Damping" value={jiggle.damping} onChange={(v) => patch({ damping: v })} />
          <Slider label="Lag" value={jiggle.lag} onChange={(v) => patch({ lag: v })} />
          <Slider label="Amount" value={jiggle.amount} onChange={(v) => patch({ amount: v })} />
          {!motionOn && (
            <p className="text-[8px] leading-relaxed text-amber-300/80">
              Pick a procedural motion preset above — jiggle follows its movement.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** AF-193 stage color grade: LUT presets composited over every layer. */
function LutSection({
  sceneId,
  shotId,
  current,
}: {
  sceneId: string;
  shotId: string;
  current: { preset: LutPresetId; strength: number } | null | undefined;
}) {
  const { updateShotStage } = useAnimStudio();
  const { hasAccess } = usePlan();
  const can = hasAccess("premium");
  const active = current?.preset ?? "none";
  const strength = current?.strength ?? 100;
  const setPreset = (id: LutPresetId) =>
    updateShotStage(sceneId, shotId, {
      lut: { preset: id, strength: id === "none" ? 0 : strength },
    });
  const setStrength = (v: number) =>
    updateShotStage(sceneId, shotId, {
      lut: { preset: active === "none" ? "warm" : active, strength: v },
    });
  return (
    <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
      <SectionHead icon={Sparkles} title="Color grade (LUT)" tier="premium" />
      <div className="grid grid-cols-5 gap-1">
        {(Object.keys(LUT_PRESETS) as LutPresetId[]).map((id) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              disabled={!can && !isActive}
              onClick={() => setPreset(id)}
              className={`rounded-lg border py-1 text-[9px] font-bold capitalize ${
                isActive
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : !can
                    ? "border-border/20 text-muted-foreground/40"
                    : "border-border/30 text-muted-foreground hover:border-gold/40"
              }`}
              title={!can && !isActive ? "Color grade requires Premium" : id}
            >
              {!can && !isActive && <Lock className="mr-0.5 inline size-2.5" />}
              {id}
            </button>
          );
        })}
      </div>
      {active !== "none" && <Slider label="Strength" value={strength} onChange={setStrength} />}
      {active !== "none" && (
        <div
          className="h-6 rounded-lg border border-border/25"
          style={{ filter: imageLutFilter(active, strength) }}
        />
      )}
    </div>
  );
}

/* ═══════════ Basic particle presets (free) + emitters (premium) ═══════════ */

function StageFxSection({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateShotStage } = useAnimStudio();
  const { hasAccess } = usePlan();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const canEmitter = hasAccess("premium");
  const canHeavy = hasAccess("premium_plus");
  const [adding, setAdding] = useState(false);
  if (!shot) return null;

  const vfx = shot.stage.vfx ?? [];
  const emitters = shot.stage.emitters ?? [];

  const addVfxPreset = (kind: VfxLayer["kind"], label: string) =>
    updateShotStage(sceneId, shotId, {
      vfx: [...vfx, defaultVfxLayer(kind, label)],
    });

  const patch = (updates: Partial<{ emitters: ParticleEmitter[] }>) =>
    updateShotStage(sceneId, shotId, updates);

  const patchEmitter = (id: string, u: Partial<ParticleEmitter>) =>
    patch({ emitters: emitters.map((e) => (e.id === id ? { ...e, ...u } : e)) });

  return (
    <>
      {/* ── Basic particle presets (free — same engine as Pro Tools VFX) ── */}
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <SectionHead icon={Wind} title="Particle presets" tier="free" />
        <div className="flex flex-wrap gap-1">
          {BASIC_PRESETS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              onClick={() => addVfxPreset(kind, label)}
              className="rounded-lg border border-border/30 px-2 py-1 text-[9px] font-semibold text-foreground/80 hover:border-gold/40"
            >
              <Plus className="mr-0.5 inline size-3" /> {label}
            </button>
          ))}
        </div>
        <p className="text-[8px] leading-relaxed text-muted-foreground/50">
          Adds a preset particle layer to this shot. Density/speed stay editable here; the full
          7-kind library with wind/gravity/size control lives in Pro Tools (Premium) — same engine,
          no duplicate system.
        </p>
        {vfx.length > 0 && (
          <p className="text-[8px] font-semibold text-teal">
            {vfx.length} particle layer{vfx.length === 1 ? "" : "s"} on this shot
          </p>
        )}
      </div>

      {/* ── AF-193 color grade / LUT presets (premium) ── */}
      <LutSection sceneId={sceneId} shotId={shotId} current={shot.stage.lut} />

      {/* ── Particle emitters (premium) ── */}
      <div
        className={`space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5 ${canEmitter ? "" : "opacity-90"}`}
      >
        <SectionHead icon={Zap} title="Particle emitters" tier="premium" />
        {emitters.map((e) => {
          const locked = !canEmitter;
          return (
            <div
              key={e.id}
              className="space-y-1 rounded-lg border border-border/20 bg-surface-raised/50 p-2"
            >
              <div className="flex items-center gap-1.5">
                <input
                  value={e.name}
                  disabled={locked}
                  onChange={(ev) => patchEmitter(e.id, { name: ev.target.value })}
                  className="min-w-0 flex-1 bg-transparent text-[10px] font-bold outline-none disabled:text-muted-foreground/50"
                  aria-label="Emitter name"
                />
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => patchEmitter(e.id, { visible: !e.visible })}
                  className={`rounded px-1 text-[8px] font-bold ${e.visible ? "text-teal" : "text-muted-foreground/40"}`}
                  aria-label="Toggle emitter visibility"
                >
                  {e.visible ? "on" : "off"}
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => patch({ emitters: emitters.filter((x) => x.id !== e.id) })}
                  className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400 disabled:opacity-40"
                  aria-label={`Delete ${e.name}`}
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
              <fieldset disabled={locked} className="space-y-1 disabled:opacity-50">
                <Slider label="X" value={e.x} onChange={(v) => patchEmitter(e.id, { x: v })} />
                <Slider label="Y" value={e.y} onChange={(v) => patchEmitter(e.id, { y: v })} />
                <Slider
                  label="Angle"
                  value={e.angle}
                  min={-180}
                  max={180}
                  onChange={(v) => patchEmitter(e.id, { angle: v })}
                />
                <Slider
                  label="Spread"
                  value={e.spread}
                  max={90}
                  onChange={(v) => patchEmitter(e.id, { spread: v })}
                />
                <Slider
                  label="Rate"
                  value={e.rate}
                  onChange={(v) => patchEmitter(e.id, { rate: v })}
                />
                <Slider
                  label="Speed"
                  value={e.speed}
                  onChange={(v) => patchEmitter(e.id, { speed: v })}
                />
                <Slider
                  label="Gravity"
                  value={e.gravity}
                  onChange={(v) => patchEmitter(e.id, { gravity: v })}
                />
                <Slider
                  label="Wind"
                  value={e.wind}
                  min={-100}
                  onChange={(v) => patchEmitter(e.id, { wind: v })}
                />
                <Slider
                  label="Lifetime"
                  value={e.life}
                  onChange={(v) => patchEmitter(e.id, { life: v })}
                />
                <Slider
                  label="Size"
                  value={e.size}
                  onChange={(v) => patchEmitter(e.id, { size: v })}
                />
                <Slider
                  label="Opacity"
                  value={e.opacity}
                  onChange={(v) => patchEmitter(e.id, { opacity: v })}
                />
                <label className="flex items-center gap-1.5">
                  <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Color</span>
                  <input
                    type="color"
                    value={e.color.startsWith("#") ? e.color : "#f5d78e"}
                    onChange={(ev) => patchEmitter(e.id, { color: ev.target.value })}
                    className="size-5 shrink-0 cursor-pointer rounded border border-border/30 bg-transparent"
                    aria-label="Emitter particle color"
                  />
                </label>

                {/* Effects core: motion-linked emission origin */}
                <label className="flex items-center gap-1.5">
                  <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Follow</span>
                  <select
                    value={e.follow ?? "none"}
                    disabled={locked}
                    onChange={(ev) =>
                      patchEmitter(e.id, {
                        follow: ev.target.value as VfxFollow,
                        ...(ev.target.value === "layer"
                          ? { followLayerId: e.followLayerId ?? shot.layers[0]?.id ?? null }
                          : {}),
                      })
                    }
                    className="min-w-0 flex-1 rounded border border-border/30 bg-surface px-1 py-0.5 text-[9px] outline-none"
                    aria-label="Emitter motion link"
                  >
                    <option value="none">Fixed origin (X/Y)</option>
                    <option value="camera">Camera focus</option>
                    <option value="layer">Layer position</option>
                    <option value="motion-path">Motion path</option>
                  </select>
                </label>
                {e.follow === "layer" && shot.layers.length > 0 && (
                  <label className="flex items-center gap-1.5">
                    <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Layer</span>
                    <select
                      value={e.followLayerId ?? ""}
                      disabled={locked}
                      onChange={(ev) =>
                        patchEmitter(e.id, { followLayerId: ev.target.value || null })
                      }
                      className="min-w-0 flex-1 rounded border border-border/30 bg-surface px-1 py-0.5 text-[9px] outline-none"
                      aria-label="Followed layer"
                    >
                      {shot.layers.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {/* ── AF-195 image sprite particles ── */}
                <label className="flex items-center gap-1.5">
                  <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Sprite</span>
                  <select
                    value={e.imageId ?? ""}
                    disabled={locked}
                    onChange={(ev) =>
                      patchEmitter(e.id, {
                        imageId: ev.target.value === "" ? null : ev.target.value,
                      })
                    }
                    className="min-w-0 flex-1 rounded border border-border/30 bg-surface px-1 py-0.5 text-[9px] disabled:opacity-50"
                    aria-label="Emitter sprite image"
                  >
                    <option value="">colored dots</option>
                    {(project?.assets ?? [])
                      .filter((a) => a.data != null)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </label>
                {/* ── Premium+ heavy physics ── */}
                <button
                  type="button"
                  disabled={!canHeavy}
                  onClick={() => patchEmitter(e.id, { heavy: !e.heavy })}
                  className={`flex w-full items-center justify-center gap-1 rounded-lg border py-1 text-[9px] font-bold ${
                    e.heavy
                      ? "border-gold/40 bg-gold/10 text-gold"
                      : canHeavy
                        ? "border-border/30 text-muted-foreground hover:border-gold/40"
                        : "border-border/20 text-muted-foreground/40"
                  }`}
                  title={canHeavy ? undefined : "Heavy physics requires Premium+"}
                >
                  {!canHeavy && <Lock className="mr-0.5 inline size-2.5" />}
                  heavy physics {e.heavy ? "on" : "off"}
                </button>
                {e.heavy && (
                  <p className="text-[8px] leading-relaxed text-amber-300/80">
                    Heavy mode: 3× particle budget with floor collision and damped settling.
                    Software approximation of a full physics solver — deterministic, but heavier on
                    CPU during playback.
                  </p>
                )}
              </fieldset>
            </div>
          );
        })}
        {canEmitter ? (
          adding ? (
            <input
              autoFocus
              placeholder="Emitter name…"
              onBlur={(ev) => {
                patch({
                  emitters: [
                    ...emitters,
                    defaultEmitter(ev.target.value.trim() || `Emitter ${emitters.length + 1}`),
                  ],
                });
                setAdding(false);
              }}
              onKeyDown={(ev) => {
                if (ev.key === "Enter") {
                  patch({
                    emitters: [
                      ...emitters,
                      defaultEmitter(
                        ev.currentTarget.value.trim() || `Emitter ${emitters.length + 1}`,
                      ),
                    ],
                  });
                  setAdding(false);
                }
                if (ev.key === "Escape") setAdding(false);
              }}
              className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none"
              aria-label="New emitter name"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="vz-btn-gold w-full py-1.5 text-[10px]"
            >
              <Plus className="mr-1 inline size-3" /> Add emitter
            </button>
          )
        ) : (
          <p className="rounded-lg border border-dashed border-gold/20 bg-gold/[0.03] p-2 text-center text-[9px] text-muted-foreground">
            Point emitters with gravity, wind and lifetime control are a Premium feature — nothing
            here runs without the entitlement.
          </p>
        )}
        {canEmitter && emitters.length === 0 && (
          <p className="text-center text-[9px] text-muted-foreground/60">
            No emitters yet — add one to emit particles from a point on the stage.
          </p>
        )}
      </div>
    </>
  );
}

/* ═══════════════════ Panel root ═══════════════════ */

export function MotionFxPanel({
  sceneId,
  shotId,
  layerId,
}: {
  sceneId: string | null;
  shotId: string | null;
  /** Stage-selected layer (flows from the workspace selection). */
  layerId?: string | null;
}) {
  const { project } = useAnimStudio();
  const [pick, setPick] = useState<string>("");
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);

  if (!sceneId || !shotId || !shot) {
    return (
      <div className="p-4 text-center text-[11px] text-muted-foreground">
        Create a scene and shot to use Motion FX.
      </div>
    );
  }

  const selectedId = layerId ?? pick;
  const hasLayer = shot.layers.some((l) => l.id === selectedId);

  return (
    <div className="space-y-2.5 p-3">
      {/* Layer picker — follows the stage selection, override here */}
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <label className="flex items-center gap-1.5">
          <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Layer</span>
          <select
            value={hasLayer ? selectedId : ""}
            onChange={(e) => setPick(e.target.value)}
            className="min-w-0 flex-1 rounded border border-border/30 bg-[oklch(0.12_0.01_265)] px-1.5 py-1 text-[10px] outline-none"
            aria-label="Layer to apply motion FX to"
          >
            <option value="">— pick a layer —</option>
            {shot.layers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        {!hasLayer && (
          <p className="text-[8px] text-muted-foreground/50">
            Select a layer on the stage (or here) to edit its glow, motion blur and procedural
            motion. Particle presets and emitters apply to the whole shot.
          </p>
        )}
      </div>

      {hasLayer && <LayerFxSection sceneId={sceneId} shotId={shotId} layerId={selectedId} />}

      <StageFxSection sceneId={sceneId} shotId={shotId} />
    </div>
  );
}
