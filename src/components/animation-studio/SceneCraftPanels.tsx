/**
 * Vorzeliqzy Animation Studio — Batch 3: Camera & Scene panels
 * ────────────────────────────────────────────────────────────
 * UI for the 9 Batch 3 capabilities (#27-#35). Every control mutates real
 * project state through the existing store (context.tsx) and the live stage
 * renders the results via scene-craft.ts. Free features are always available;
 * premium ones are gated with the shared Gate pattern (usePlan) — no new
 * gating system, no fake controls.
 *
 *  #27 camera_keyframes   FREE      — dolly/zoom keys + shake presets
 *  #28 scene_duration_manager FREE  — batch duration edits/scaling
 *  #29 basic_scene_transitions FREE — cut/fade/dip/crossfade
 *  #30 parallax_depth_layers FREE   — per-layer z driving stage parallax
 *  #31 multi_camera_switching PREMIUM — named camera setups
 *  #32 advanced_scene_transitions PREMIUM — wipes/slides/blur/iris/whip
 *  #33 depth_of_field      PREMIUM  — focus plane over layer depth
 *  #34 camera_3d_movement  PREMIUM  — camera z on keyframes
 *  #35 environment_generation PREMIUM+ — deterministic local presets
 */

import { useState } from "react";
import {
  Camera,
  Trash2,
  Plus,
  Timer,
  ArrowLeftRight,
  Layers,
  Video,
  Blend,
  Focus,
  Boxes,
  Mountain,
  Zap,
  RotateCcw,
} from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import { usePlan } from "@/lib/entitlements";
import {
  ADVANCED_TRANSITIONS,
  BASIC_TRANSITIONS,
  generateEnvPreset,
  type CameraKeyPosition,
  type ShotTransitionKind,
  type StageLayer,
} from "@/lib/animation-studio/types";
import { SHAKE_PRESETS } from "@/lib/animation-studio/scene-craft";

/* ═════════ Shared bits ═════════ */

function Gate({ tier, children }: { tier: "premium" | "premium_plus"; children: React.ReactNode }) {
  const { hasAccess } = usePlan();
  const planLabel = tier === "premium_plus" ? "Premium+" : "Premium";
  if (hasAccess(tier)) return <>{children}</>;
  return (
    <div className="m-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-5 text-center">
      <p className="text-sm font-bold">{planLabel} feature</p>
      <p className="mx-auto mt-1 max-w-sm text-[11px] text-muted-foreground">
        This camera/scene capability requires the {planLabel} plan — nothing here runs without the
        right entitlement.
      </p>
    </div>
  );
}

function Num({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="w-14 shrink-0 text-[9px] text-muted-foreground">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1 accent-gold"
      />
      <span className="w-9 shrink-0 text-right font-mono text-[9px] tabular-nums text-muted-foreground">
        {value}
      </span>
    </label>
  );
}

function Row({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border/20 bg-surface p-2.5">
      <div className="mb-2 flex items-center gap-1.5">
        <Icon className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {title}
        </span>
      </div>
      {children}
    </div>
  );
}

/* ═════════ #27 FREE — Camera keys, dolly/zoom + shake ═════════ */

function CameraKeysInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const {
    project,
    updateShotStage,
    addCameraKey,
    updateCameraKey,
    removeCameraKey,
    updateLens,
  } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!project || !shot) return null;
  const stage = shot.stage;
  const path = stage.camera;
  const shake = stage.shake ?? { amp: 0, presetId: "handheld", seed: 1 };
  const lens = stage.lens;

  const patchKey = (id: string, updates: Partial<CameraKeyPosition>) =>
    updateCameraKey(sceneId, shotId, id, updates);

  const patchShake = (updates: Partial<{ amp: number; presetId: string; seed: number }>) =>
    updateShotStage(sceneId, shotId, {
      shake: { ...shake, ...updates },
    });

  return (
    <div className="space-y-2.5">
      {/* Dolly / zoom keyframes */}
      <Row icon={Camera} title={`Camera keys · ${path.keys.length}`}>
        <div className="space-y-1">
          {path.keys.map((k) => (
            <div
              key={k.id}
              className="flex items-center gap-1.5 rounded-lg border border-border/20 bg-surface-raised/60 px-1.5 py-1"
            >
              <span className="w-9 shrink-0 font-mono text-[9px] tabular-nums text-gold">
                {k.t.toFixed(2)}s
              </span>
              <input
                type="number"
                min={0}
                max={shot.duration}
                step={0.05}
                value={k.t}
                onChange={(e) => patchKey(k.id, { t: Number(e.target.value) })}
                className="w-12 rounded bg-surface px-1 text-center text-[9px] tabular-nums outline-none"
                aria-label="Key time (s)"
              />
              <input
                type="number"
                min={-50}
                max={150}
                value={k.x}
                onChange={(e) => patchKey(k.id, { x: Number(e.target.value) })}
                className="w-12 rounded bg-surface px-1 text-center text-[9px] tabular-nums outline-none"
                aria-label="Key X %"
              />
              <input
                type="number"
                min={-50}
                max={150}
                value={k.y}
                onChange={(e) => patchKey(k.id, { y: Number(e.target.value) })}
                className="w-12 rounded bg-surface px-1 text-center text-[9px] tabular-nums outline-none"
                aria-label="Key Y %"
              />
              <input
                type="number"
                min={0.3}
                max={5}
                step={0.05}
                value={k.zoom}
                onChange={(e) => patchKey(k.id, { zoom: Number(e.target.value) })}
                className="w-12 rounded bg-surface px-1 text-center text-[9px] tabular-nums outline-none"
                aria-label="Key zoom"
              />
              <button
                type="button"
                onClick={() => removeCameraKey(sceneId, shotId, k.id)}
                disabled={path.keys.length <= 1}
                className="ml-auto rounded p-0.5 text-muted-foreground/40 hover:text-red-400 disabled:opacity-20"
                aria-label="Remove key"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => addCameraKey(sceneId, shotId, Math.round(shot.duration * 50) / 100)}
          className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg border border-border/30 py-1 text-[10px] font-semibold text-muted-foreground hover:border-teal/40 hover:text-teal"
        >
          <Plus className="size-3" /> Add key
        </button>
        {/* Interpolation + shake amplitude from the existing lens model */}
        <Num
          label="Shake"
          value={lens.shake}
          onChange={(v) => updateLens(sceneId, shotId, { shake: v })}
          min={0}
          max={100}
        />
      </Row>

      {/* Shake presets — deterministic, rendered live by shakeAt() */}
      <Row icon={Zap} title="Camera shake preset">
        <div className="grid grid-cols-2 gap-1">
          {SHAKE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => patchShake({ presetId: p.id, amp: shake.amp > 0 ? shake.amp : 40 })}
              className={`rounded-lg border px-2 py-1.5 text-left text-[9px] font-semibold ${
                shake.presetId === p.id && shake.amp > 0
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : "border-border/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => patchShake({ amp: 0 })}
            className={`rounded-lg border px-2 py-1.5 text-left text-[9px] font-semibold ${
              shake.amp === 0 ? "border-teal/40 bg-teal/10 text-teal" : "border-border/30 text-muted-foreground"
            }`}
          >
            Off
          </button>
        </div>
        {shake.amp > 0 && (
          <>
            <Num
              label="Amplitude"
              value={shake.amp}
              onChange={(v) => patchShake({ amp: v })}
              min={0}
              max={100}
            />
            <button
              type="button"
              onClick={() => patchShake({ seed: Math.random() })}
              className="mt-1 flex w-full items-center justify-center gap-1 rounded-lg border border-border/30 py-1 text-[9px] font-semibold text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" /> Re-seed pattern
            </button>
          </>
        )}
        <p className="mt-1 text-[8px] leading-snug text-muted-foreground/50">
          Deterministic shake — same seed always renders the same motion on the stage.
        </p>
      </Row>
    </div>
  );
}

/* ═════════ #28 FREE — Scene duration manager ═════════ */

function DurationManagerInner({ sceneId }: { sceneId: string }) {
  const { project, updateShot } = useAnimStudio();
  const scene = project?.scenes.find((s) => s.id === sceneId);
  if (!project || !scene) return null;
  const total = scene.shots.reduce((a, s) => a + s.duration, 0);

  const scale = (factor: number) =>
    scene.shots.forEach((s) =>
      updateShot(scene.id, s.id, { duration: Math.max(0.2, Math.round(s.duration * factor * 10) / 10) }),
    );

  const snapAll = () =>
    scene.shots.forEach((s) =>
      updateShot(scene.id, s.id, { duration: Math.max(0.2, Math.round(s.duration)) }),
    );

  return (
    <div className="space-y-2.5">
      <Row icon={Timer} title={`Scene duration · ${total.toFixed(1)}s total`}>
        <div className="space-y-1">
          {scene.shots.map((s, i) => (
            <div
              key={s.id}
              className="flex items-center gap-1.5 rounded-lg border border-border/20 bg-surface-raised/60 px-1.5 py-1"
            >
              <span className="w-14 shrink-0 truncate text-[9px] font-bold">{s.name}</span>
              <input
                type="number"
                min={0.2}
                step={0.1}
                value={s.duration}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (v >= 0.2) updateShot(scene.id, s.id, { duration: v });
                }}
                className="w-14 rounded bg-surface px-1 text-center text-[9px] tabular-nums outline-none"
                aria-label={`${s.name} duration`}
              />
              <span className="shrink-0 text-[8px] text-muted-foreground/50">
                {Math.round(s.duration * project.meta.fps)}f
              </span>
              {i === 0 && <span className="shrink-0 text-[7px] font-bold text-teal">ACTIVE</span>}
            </div>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => scale(0.5)}
            className="rounded-lg border border-border/30 py-1 text-[9px] font-semibold text-muted-foreground hover:text-foreground"
          >
            × 0.5
          </button>
          <button
            type="button"
            onClick={() => scale(2)}
            className="rounded-lg border border-border/30 py-1 text-[9px] font-semibold text-muted-foreground hover:text-foreground"
          >
            × 2
          </button>
          <button
            type="button"
            onClick={snapAll}
            className="rounded-lg border border-border/30 py-1 text-[9px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Snap 1s
          </button>
        </div>
      </Row>
    </div>
  );
}

/* ═════════ #29 FREE / #32 PREMIUM — transitions (one picker, tiered list) ═════════ */

function TransitionInner({
  sceneId,
  shotId,
  advanced,
}: {
  sceneId: string;
  shotId: string;
  advanced: boolean;
}) {
  const { project, updateTransition } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!project || !shot) return null;
  const tr = shot.stage.transition;
  const kinds: ShotTransitionKind[] = advanced
    ? [...BASIC_TRANSITIONS, ...ADVANCED_TRANSITIONS]
    : BASIC_TRANSITIONS;

  const label: Record<ShotTransitionKind, string> = {
    cut: "Cut",
    fade: "Fade in",
    dip_to_black: "Dip to black",
    dip_to_white: "Dip to white",
    crossfade: "Crossfade",
    wipe_left: "Wipe ←",
    wipe_right: "Wipe →",
    slide_left: "Slide ←",
    slide_right: "Slide →",
    blur_dissolve: "Blur dissolve",
    iris: "Iris",
    whip_pan: "Whip pan",
  };

  return (
    <div className="space-y-2.5">
      <Row
        icon={advanced ? Blend : ArrowLeftRight}
        title={`Transition into ${shot.name}`}
      >
        <div className="grid grid-cols-3 gap-1">
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => updateTransition(sceneId, shotId, { kind: k })}
              className={`rounded-lg border px-1 py-1.5 text-[9px] font-semibold ${
                tr.kind === k
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : "border-border/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              {label[k]}
            </button>
          ))}
        </div>
        {tr.kind !== "cut" && (
          <Num
            label="Duration"
            value={tr.duration}
            onChange={(v) => updateTransition(sceneId, shotId, { duration: v })}
            min={0.1}
            max={Math.max(0.5, shot.duration)}
            step={0.05}
          />
        )}
        <p className="mt-1 text-[8px] leading-snug text-muted-foreground/50">
          Renders live on the stage over the first {tr.duration.toFixed(2)}s of the shot (clamped to
          shot length).
        </p>
      </Row>
    </div>
  );
}

/* ═════════ #30 FREE — Parallax depth layers ═════════ */

function DepthLayersInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateStageLayer } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!project || !shot) return null;
  const layers = shot.layers;

  const setZ = (layer: StageLayer, z: number) =>
    updateStageLayer(sceneId, shotId, layer.id, { z });

  return (
    <div className="space-y-2.5">
      <Row icon={Layers} title={`Layer depth · ${layers.length} layer${layers.length === 1 ? "" : "s"}`}>
        {layers.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border/30 py-3 text-center text-[10px] text-muted-foreground">
            No layers yet — add layers in the Layers tab first.
          </p>
        ) : (
          <div className="space-y-1">
            {layers.map((l) => (
              <div
                key={l.id}
                className="rounded-lg border border-border/20 bg-surface-raised/60 px-1.5 py-1.5"
              >
                <div className="mb-1 flex items-center justify-between gap-1">
                  <span className="min-w-0 flex-1 truncate text-[9px] font-bold">{l.name}</span>
                  <span className="shrink-0 text-[8px] tabular-nums text-muted-foreground">
                    z = {(l.z ?? 0).toFixed(1)}
                  </span>
                </div>
                <Num
                  label="Depth"
                  value={l.z ?? 0}
                  onChange={(v) => setZ(l, v)}
                  min={0}
                  max={10}
                  step={0.5}
                />
              </div>
            ))}
          </div>
        )}
        <p className="mt-1 text-[8px] leading-snug text-muted-foreground/50">
          Deeper layers (higher z) drift less and scale smaller as the camera moves — visible in the
          live stage.
        </p>
      </Row>
    </div>
  );
}

/* ═════════ #31 PREMIUM — Multi-camera switching ═════════ */

function MulticamInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, saveCameraSetup, activateCameraSetup, removeCameraSetup } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const [name, setName] = useState("");
  if (!project || !shot) return null;
  const setups = shot.stage.cameraSetups ?? [];
  const activeId = shot.stage.activeSetupId;

  return (
    <div className="space-y-2.5">
      <Row icon={Video} title={`Camera setups · ${setups.length}`}>
        <div className="space-y-1">
          {setups.map((s) => (
            <div
              key={s.id}
              className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-1 ${
                s.id === activeId
                  ? "border-gold/40 bg-gold/10"
                  : "border-border/20 bg-surface-raised/60"
              }`}
            >
              <button
                type="button"
                onClick={() => activateCameraSetup(sceneId, shotId, s.id)}
                className="min-w-0 flex-1 truncate text-left text-[10px] font-bold"
                title={`Activate ${s.name}`}
              >
                {s.name}
                {s.id === activeId && <span className="ml-1 text-[7px] text-gold">LIVE</span>}
              </button>
              <span className="shrink-0 text-[8px] tabular-nums text-muted-foreground">
                {s.path.keys.length} key{s.path.keys.length === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                onClick={() => removeCameraSetup(sceneId, shotId, s.id)}
                disabled={setups.length <= 1}
                className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400 disabled:opacity-20"
                aria-label={`Remove ${s.name}`}
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`Camera ${String.fromCharCode(65 + setups.length)}`}
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none"
            aria-label="New camera setup name"
          />
          <button
            type="button"
            onClick={() => {
              saveCameraSetup(sceneId, shotId, name);
              setName("");
            }}
            className="shrink-0 rounded-lg border border-teal/40 px-2 py-1 text-[10px] font-bold text-teal hover:bg-teal/10"
          >
            <Plus className="mr-0.5 inline size-3" />
            Save current
          </button>
        </div>
        <p className="mt-1 text-[8px] leading-snug text-muted-foreground/50">
          Saving captures the live camera path; activating it swaps the stage camera instantly. The
          live path also keeps editing through Cam Keys.
        </p>
      </Row>
    </div>
  );
}

/* ═════════ #33 PREMIUM — Depth of field ═════════ */

function DofInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateFocus, updateStageLayer } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!project || !shot) return null;
  const focus = shot.stage.focus;
  const lens = shot.stage.lens;
  const fnum = (lens.apertureX10 / 10).toFixed(1);

  return (
    <div className="space-y-2.5">
      <Row icon={Focus} title="Depth of field">
        <label className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold">Enable DoF preview</span>
          <input
            type="checkbox"
            checked={focus.enabled}
            onChange={(e) => updateFocus(sceneId, shotId, { enabled: e.target.checked })}
            className="size-3.5 accent-gold"
            aria-label="Enable depth of field"
          />
        </label>
        <Num
          label="Focus z"
          value={focus.z}
          onChange={(v) => updateFocus(sceneId, shotId, { z: v })}
          min={0}
          max={10}
          step={0.5}
        />
        <Num
          label="Range"
          value={focus.range}
          onChange={(v) => updateFocus(sceneId, shotId, { range: v })}
          min={0.5}
          max={6}
          step={0.5}
        />
        <p className="mt-1 text-[8px] leading-snug text-muted-foreground/50">
          Aperture f/{fnum} (Lens tab) sets the falloff. Layers away from the focus plane blur in
          proportion to their depth (z) — honest approximation, not optical simulation.
        </p>
        {shot.layers.length > 0 && focus.enabled && (
          <div className="mt-1 space-y-0.5">
            {shot.layers.map((l) => (
              <div key={l.id} className="flex items-center gap-1.5">
                <span className="w-16 shrink-0 truncate text-[8px] text-muted-foreground">
                  {l.name}
                </span>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.5}
                  value={l.z ?? 0}
                  onChange={(e) =>
                    updateStageLayer(sceneId, shotId, l.id, { z: Number(e.target.value) })
                  }
                  className="min-w-0 flex-1 accent-teal"
                  aria-label={`${l.name} depth for focus`}
                />
              </div>
            ))}
          </div>
        )}
      </Row>
    </div>
  );
}

/* ═════════ #34 PREMIUM — 3D camera movement ═════════ */

function Camera3dInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateCameraKey } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!project || !shot) return null;
  const keys = shot.stage.camera.keys;

  return (
    <div className="space-y-2.5">
      <Row icon={Boxes} title="3D camera depth (z)">
        <div className="space-y-1">
          {keys.map((k) => (
            <div
              key={k.id}
              className="flex items-center gap-1.5 rounded-lg border border-border/20 bg-surface-raised/60 px-1.5 py-1"
            >
              <span className="w-9 shrink-0 font-mono text-[9px] tabular-nums text-gold">
                {k.t.toFixed(2)}s
              </span>
              <input
                type="range"
                min={0.2}
                max={3}
                step={0.05}
                value={k.z ?? 1}
                onChange={(e) => updateCameraKey(sceneId, shotId, k.id, { z: Number(e.target.value) })}
                className="min-w-0 flex-1 accent-teal"
                aria-label={`Camera z at ${k.t.toFixed(2)}s`}
              />
              <span className="w-9 shrink-0 text-right font-mono text-[9px] tabular-nums text-teal">
                {(k.z ?? 1).toFixed(2)}×
              </span>
            </div>
          ))}
        </div>
        <p className="mt-1 text-[8px] leading-snug text-muted-foreground/50">
          z &gt; 1 pushes the camera closer (stage scales up with perspective); z &lt; 1 pulls back.
          Interpolated between keys — scrub the stage to see depth move.
        </p>
      </Row>
    </div>
  );
}

/* ═════════ #35 PREMIUM+ — Environment generation ═════════ */

function EnvironmentsInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, setShotEnvPreset } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const [seed, setSeed] = useState(() => Math.floor(Date.now() % 997));
  if (!project || !shot) return null;
  const current = shot.envPreset ?? null;

  return (
    <div className="space-y-2.5">
      <Row icon={Mountain} title="Environment generation (local)">
        <div className="grid grid-cols-3 gap-1">
          {(["dawn", "day", "dusk", "night", "storm"] as const).map((base) => (
            <button
              key={base}
              type="button"
              onClick={() => setShotEnvPreset(sceneId, shotId, generateEnvPreset(base, seed))}
              className="rounded-lg border border-border/30 py-1.5 text-[9px] font-semibold capitalize text-muted-foreground hover:border-gold/40 hover:text-gold"
            >
              {base}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSeed((s) => (s * 31 + 17) % 997)}
            className="rounded-lg border border-teal/40 py-1.5 text-[9px] font-bold text-teal hover:bg-teal/10"
          >
            Re-seed
          </button>
        </div>
        {current && (
          <>
            <div
              className="mt-1.5 h-14 overflow-hidden rounded-lg border border-border/30"
              style={{
                background: `linear-gradient(to bottom, ${current.skyTop}, ${current.skyBottom})`,
              }}
            >
              <div className="relative h-full w-full">
                <div
                  className="absolute rounded-full"
                  style={{
                    left: `${current.orb.x}%`,
                    top: `${current.orb.y}%`,
                    width: `${current.orb.r * 2}%`,
                    aspectRatio: "1",
                    background: current.orb.color,
                  }}
                />
                <div className="absolute inset-x-0" style={{ top: `${current.horizonY}%` }}>
                  {current.ridges.map((c, i) => (
                    <div
                      key={i}
                      style={{
                        height: `${6 + i * 3}%`,
                        background: c,
                        opacity: 0.85,
                        marginTop: i === 0 ? 0 : -2,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[9px] font-bold text-gold">{current.name}</span>
              <button
                type="button"
                onClick={() => setShotEnvPreset(sceneId, shotId, null)}
                className="rounded px-1.5 py-0.5 text-[9px] font-semibold text-muted-foreground hover:text-red-400"
              >
                Remove
              </button>
            </div>
          </>
        )}
        <p className="mt-1 text-[8px] leading-snug text-muted-foreground/50">
          Generated on-device from a seeded recipe — fully deterministic, not AI. Tweak sky, fog,
          ridges and atmosphere per shot; the stage renders it behind all layers.
        </p>
      </Row>
    </div>
  );
}

/* ═════════ Public panels (registry ids) ═════════ */

export function CameraKeysPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return <CameraKeysInner sceneId={sceneId} shotId={shotId} />;
}

export function SceneDurationPanel({ sceneId }: { sceneId: string }) {
  return <DurationManagerInner sceneId={sceneId} />;
}

export function BasicTransitionsPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return <TransitionInner sceneId={sceneId} shotId={shotId} advanced={false} />;
}

export function ParallaxDepthPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return <DepthLayersInner sceneId={sceneId} shotId={shotId} />;
}

export function MulticamPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return (
    <Gate tier="premium">
      <MulticamInner sceneId={sceneId} shotId={shotId} />
    </Gate>
  );
}

export function AdvancedTransitionsPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return (
    <Gate tier="premium">
      <TransitionInner sceneId={sceneId} shotId={shotId} advanced />
    </Gate>
  );
}

export function DepthOfFieldPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return (
    <Gate tier="premium">
      <DofInner sceneId={sceneId} shotId={shotId} />
    </Gate>
  );
}

export function Camera3dPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return (
    <Gate tier="premium">
      <Camera3dInner sceneId={sceneId} shotId={shotId} />
    </Gate>
  );
}

export function EnvironmentsPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  return (
    <Gate tier="premium_plus">
      <EnvironmentsInner sceneId={sceneId} shotId={shotId} />
    </Gate>
  );
}
