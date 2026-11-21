/**
 * Vorzeliqzy Animation Studio — Stage (shared viewport)
 * ─────────────────────────────────────────────────────
 * The live compositor every workspace view renders on. One renderer for all
 * shot content — no duplicate stage. It composes the existing engines rather
 * than reimplementing them:
 *  - camera setups / z / shake / parallax / DoF / transitions → scene-craft.ts
 *  - rig FK/IK solve, pose-to-pose sampling, mouth cues → rig.ts (Batch 2)
 *  - layer keyframes / vector shapes / motion paths → types.ts (Batch 1)
 *  - onion skin → DrawingDoc.onion (single source of truth; the legacy
 *    stage-level boolean mirrors it through the context ops)
 *
 * Sub-components live at module scope (stable identity across frames) so the
 * rAF playback loop never remounts the layer tree.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ghost, Pause, Play, Plus, SkipBack, SkipForward } from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import type { AnimShot, ParticleEmitter, StageLayer, VfxLayer } from "@/lib/animation-studio/types";
import {
  defaultFace,
  emitterParticles,
  layerMotionAt,
  layerValueAt,
  motionUAt,
  mouthToFace,
  lineTaperD,
  pathD,
  pathPosAt,
  shapeD,
  imageLutFilter,
  colorKeyFilter,
  crowdAgentAt,
  layerJiggleAt,
  shotContentTime,
  stageChannelValueAt,
} from "@/lib/animation-studio/types";
import { charSampleAt, mouthAtFrame, solvePlaybackPose } from "@/lib/animation-studio/rig";
import {
  activeCameraPath,
  cameraAt,
  dofBlurPx,
  parallaxAt,
  transitionAt,
  transitionProgressAt,
  type CameraSample,
} from "@/lib/animation-studio/scene-craft";
import { FaceSvg } from "./CharacterPanels";
import { impactEnvelope, vfxOriginAt, vfxSampleAt } from "@/lib/animation-studio/vfx-engine";
import { layerShapesAt } from "@/lib/vz-shapekey/engine";
import { evaluateCel } from "@/lib/vz-cel/engine";

/* ─── Types ─── */

interface StageProps {
  sceneId: string;
  shot: AnimShot;
  fps: number;
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  /** Optional toggle-signal from the shell's global Space shortcut. The
   *  stage keeps owning its play state; each new non-zero value toggles it.
   *  Pure UI coordination — never mutates project data. */
  playToggleSignal?: number | undefined;
  /** Media bridge (AF-215): project asset id of a real reference video to
   *  ghost under the animation. The asset must carry real playable data —
   *  no placeholder is ever rendered. */
  referenceAssetId?: string | null;
  /**
   * Final completion (AF-205): reduced-motion render mode. Authored
   * keyframe/curve animation stays EXACTLY as animated; only the three
   * non-authored movement generators (camera shake, procedural motion,
   * jiggle secondary motion) are silenced. Workspace-level accessibility
   * state — never project data.
   */
  reducedMotion?: boolean;
}

type Cel = { frame: number; dataUrl: string } | null;
type CelLookup = (f: number) => Cel;

/* Deterministic pseudo-random from an index (no RNG, matches types.ts style) */
function hashFrac(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/* ═══════════════ Batch 3 (#35) deterministic environment backdrop ═══════════════ */

function EnvBackdrop({ shot }: { shot: AnimShot }) {
  const env = shot.envPreset;
  if (!env) return null;
  return (
    <div
      className="absolute inset-0 z-0 overflow-hidden"
      style={{ background: `linear-gradient(to bottom, ${env.skyTop}, ${env.skyBottom})` }}
    >
      {env.stars &&
        Array.from({ length: 40 }, (_, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              left: `${hashFrac(i * 3.1) * 96 + 2}%`,
              top: `${hashFrac(i * 7.7) * Math.max(4, env.horizonY - 4)}%`,
              width: i % 5 === 0 ? 2 : 1,
              height: i % 5 === 0 ? 2 : 1,
              opacity: 0.3 + hashFrac(i * 11.3) * 0.5,
            }}
          />
        ))}
      {env.orb.show && (
        <div
          className="absolute rounded-full"
          style={{
            left: `${env.orb.x}%`,
            top: `${env.orb.y}%`,
            width: env.orb.r * 2,
            height: env.orb.r * 2,
            transform: "translate(-50%,-50%)",
            background: env.orb.color,
            boxShadow: `0 0 ${env.orb.r * 4}px ${env.orb.color}`,
            opacity: 0.9,
          }}
        />
      )}
      <div className="absolute inset-x-0" style={{ top: `${env.horizonY}%` }}>
        {env.ridges.map((c, i) => (
          <div
            key={i}
            className="absolute inset-x-0"
            style={{
              top: `${i * (26 / Math.max(1, env.ridges.length))}%`,
              height: `${12 + ((i * 17 + env.detail) % 22)}%`,
              background: c,
              borderRadius: "50% 40% 0 0 / 60% 55% 0 0",
              opacity: 0.75 + i * 0.08,
            }}
          />
        ))}
      </div>
      {env.fog > 0 && (
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            height: `${env.fog * 0.7}%`,
            background: `linear-gradient(to top, ${env.skyBottom}, transparent)`,
            opacity: 0.55,
          }}
        />
      )}
    </div>
  );
}

/* ═══════════════ Perspective guide overlay (GuidesPanel's model) ═══════════════ */

function GuideOverlay({ shot }: { shot: AnimShot }) {
  const g = shot.stage.guides;
  if (!g.enabled) return null;
  const cells = Math.max(0, Math.floor(100 / Math.max(1, g.gridSize ?? 5)));
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
    >
      {/* AF-184: rectangular grid overlay (independent of the perspective ray grid) */}
      {g.showGridRect && (
        <g opacity={0.5}>
          {Array.from({ length: cells }, (_, i) => (
            <line
              key={"rv" + i}
              x1={(i + 1) * (g.gridSize ?? 5)}
              y1={0}
              x2={(i + 1) * (g.gridSize ?? 5)}
              y2={100}
              stroke="oklch(0.79 0.13 190 / 0.3)"
              strokeWidth={0.25}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {Array.from({ length: cells }, (_, i) => (
            <line
              key={"rh" + i}
              x1={0}
              y1={(i + 1) * (g.gridSize ?? 5)}
              x2={100}
              y2={(i + 1) * (g.gridSize ?? 5)}
              stroke="oklch(0.79 0.13 190 / 0.3)"
              strokeWidth={0.25}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      )}
      <line
        x1={0}
        y1={g.horizonY}
        x2={100}
        y2={g.horizonY}
        stroke="oklch(0.82 0.16 72 / 0.5)"
        strokeWidth={0.5}
        vectorEffect="non-scaling-stroke"
      />
      {g.showGrid &&
        g.points.map((vp) =>
          [0, 25, 50, 75, 100].map((edgeX) => (
            <line
              key={`${vp.id}-${edgeX}`}
              x1={vp.x}
              y1={vp.y}
              x2={edgeX}
              y2={100}
              stroke="oklch(0.79 0.13 190 / 0.18)"
              strokeWidth={0.35}
              vectorEffect="non-scaling-stroke"
            />
          )),
        )}
      {g.points.map((vp) => (
        <circle key={vp.id} cx={vp.x} cy={vp.y} r={1.4} fill="oklch(0.82 0.16 72)" opacity={0.85} />
      ))}
    </svg>
  );
}

/* ═══════════════ Lighting pass (StageLight gradients + atmosphere) ═══════════════ */

function LightingPass({ shot, time }: { shot: AnimShot; time: number }) {
  const L = shot.stage.lighting;
  if (!L?.enabled) return null;
  /* Group G (S485): the audio channel moves the intensity through the shot;
     a shot without the channel falls back to each light's stored value. */
  const levels = L.lights.map((light) => ({
    light,
    intensity: stageChannelValueAt(shot.stage.automation?.lightIntensity, time, light.intensity),
  }));
  return (
    <>
      {L.atmosphere > 0 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            zIndex: 25,
            background: "linear-gradient(to top, oklch(0.75 0.02 260 / 0.5), transparent 60%)",
            opacity: L.atmosphere / 200,
          }}
        />
      )}
      {levels
        .filter(({ light, intensity }) => light.visible && intensity > 0)
        .map(({ light: li, intensity }) => (
          <div
            key={li.id}
            className="pointer-events-none absolute"
            style={{
              zIndex: 24,
              left: `${li.x}%`,
              top: `${li.y}%`,
              width: `${li.radius * 2}%`,
              aspectRatio: "1",
              transform: "translate(-50%,-50%)",
              background: `radial-gradient(circle, color-mix(in oklab, ${li.color} ${Math.round(intensity / 2)}%, transparent), transparent 70%)`,
              mixBlendMode: "screen",
            }}
          />
        ))}
    </>
  );
}

/* ═══════════════ VFX layers (deterministic per-frame particles) ═══════════════ */

const FALLING = new Set(["rain", "snow", "confetti", "embers"]);

/* Effects core: opacity fast-path — a layer with opacity keyframes may be
   invisible at t=0 and fade in, so static opacity alone can't cull it. */
function vfxMaybeVisible(v: VfxLayer): boolean {
  if (!v.visible) return false;
  if (v.opacity > 0) return true;
  return Array.isArray(v.keys) && v.keys.some((k) => k.prop === "opacity" && k.value > 0);
}

function VfxPass({ shot, time, cam }: { shot: AnimShot; time: number; cam: CameraSample }) {
  const { project } = useAnimStudio(); // AF-195 sprite image lookup
  const active = shot.stage.vfx.filter(
    (v) =>
      vfxMaybeVisible(v) && v.kind !== "crowd" && v.kind !== "speedlines" && v.kind !== "impact", // dedicated passes
  );
  if (active.length === 0) return null;
  return (
    <>
      {active.map((v) => {
        /* Effects core: ONE parameter sample path (keyframed → static fallback) */
        const s = vfxSampleAt(v, time);
        const count = Math.round((s.density / 100) * 60);
        const speed = 0.15 + (s.speed / 100) * 1.1;
        /* Effects core: motion-linked field center (no-op for follow="none") */
        const origin = vfxOriginAt(v.follow, v.followLayerId, shot, cam, time);
        return (
          <div
            key={v.id}
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              zIndex: 26,
              transform:
                v.follow && v.follow !== "none"
                  ? `translate(${(origin.x - 50).toFixed(2)}%, ${(origin.y - 50).toFixed(2)}%)`
                  : undefined,
            }}
          >
            {Array.from({ length: count }, (_, i) => {
              const seedX = hashFrac(i * 5.3 + v.seed * 97);
              const phase = hashFrac(i * 9.1 + v.seed * 57);
              if (v.kind === "sprite") {
                // AF-195 image particles: project asset sprites drifting with
                // per-particle phase; fall back to colored dots without one.
                const spriteData =
                  v.imageId != null
                    ? (project?.assets.find((a) => a.id === v.imageId)?.data ?? null)
                    : null;
                const py = (phase * 100 + time * speed * 10) % 110;
                const px = seedX * 100 + (s.wind / 100) * (py / 100) * 40;
                if (!spriteData) {
                  return (
                    <span
                      key={i}
                      className="absolute rounded-full"
                      style={{
                        left: `${px}%`,
                        top: `${py}%`,
                        width: 2 + (s.size / 100) * 5,
                        height: 2 + (s.size / 100) * 5,
                        background: v.color,
                        opacity: s.opacity / 100,
                      }}
                    />
                  );
                }
                return (
                  <img
                    key={i}
                    src={spriteData}
                    alt=""
                    className="pointer-events-none absolute"
                    style={{
                      left: `${px}%`,
                      top: `${py}%`,
                      width: `${(2 + (s.size / 100) * 10).toFixed(1)}%`,
                      height: "auto",
                      opacity: s.opacity / 100,
                      transform: `rotate(${((phase - 0.5) * 40).toFixed(1)}deg)`,
                    }}
                  />
                );
              }
              if (v.kind === "ripple") {
                // AF-194 displacement-look: expanding concentric rings from
                // shot center; frequency = speed, ring count = density.
                const rings = Math.max(1, Math.round((s.density / 100) * 4));
                if (i >= rings) return null;
                const u = (time * speed + i / rings) % 1;
                return (
                  <span
                    key={i}
                    className="absolute rounded-full"
                    style={{
                      left: "50%",
                      top: "50%",
                      width: "40%",
                      aspectRatio: "1",
                      transform: `translate(-50%,-50%) scale(${(0.2 + u * 1.4).toFixed(3)})`,
                      border: `2px solid ${v.color}`,
                      opacity: (s.opacity / 100) * (1 - u),
                    }}
                  />
                );
              }
              if (v.kind === "glow") {
                // One soft pulsing wash — deterministic pulse from time.
                const pulse = 0.6 + 0.4 * Math.sin(time * speed * 4 + phase * 6.28);
                return (
                  <div
                    key={i}
                    className="absolute rounded-full"
                    style={{
                      left: `${10 + seedX * 80}%`,
                      top: `${10 + hashFrac(i * 3.7 + v.seed * 31) * 80}%`,
                      width: `${s.size}%`,
                      aspectRatio: "1",
                      transform: "translate(-50%,-50%)",
                      background: `radial-gradient(circle, ${v.color}, transparent 70%)`,
                      opacity: (s.opacity / 100) * pulse * 0.6,
                      mixBlendMode: "screen",
                    }}
                  />
                );
              }
              if (v.kind === "fog") {
                const drift = ((time * speed * 6 + phase * 100 + s.wind) % 140) - 20;
                return (
                  <div
                    key={i}
                    className="absolute rounded-full"
                    style={{
                      left: `${drift}%`,
                      top: `${55 + hashFrac(i * 7.9) * 45}%`,
                      width: `${s.size * 2}%`,
                      height: `${s.size}%`,
                      background: v.color,
                      opacity: (s.opacity / 100) * 0.25,
                      filter: "blur(6px)",
                    }}
                  />
                );
              }
              if (v.kind === "sparkle") {
                const tw = Math.sin(time * speed * 8 + phase * 6.28);
                if (tw < 0.4) return null;
                return (
                  <span
                    key={i}
                    className="absolute rounded-full"
                    style={{
                      left: `${seedX * 100}%`,
                      top: `${(phase * 100 + time * speed * 8) % 100}%`,
                      width: 2 + (s.size / 100) * 4,
                      height: 2 + (s.size / 100) * 4,
                      background: v.color,
                      opacity: (s.opacity / 100) * tw,
                      boxShadow: `0 0 4px ${v.color}`,
                    }}
                  />
                );
              }
              /* falling kinds: rain / snow / confetti / embers */
              const p = (phase + time * speed) % 1;
              const x =
                seedX * 100 +
                (s.wind / 100) * p * 40 +
                Math.sin(time * 2 + i) * (v.kind === "snow" ? 1.5 : 0.4);
              const y = p * 100;
              const sz = v.kind === "rain" ? 1 : 2 + (s.size / 100) * 5;
              return (
                <span
                  key={i}
                  className="absolute rounded-full"
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    width: sz,
                    height: v.kind === "rain" ? sz * 6 : sz,
                    background: v.color,
                    opacity: s.opacity / 100,
                    transform: v.kind === "rain" ? "rotate(8deg)" : undefined,
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </>
  );
}

/* ═══════════════ Character rig layer (FK/IK + pose-to-pose + lip-sync) ═══════════════ */

function CharacterLayerView({
  layer,
  shot,
  frame,
}: {
  layer: StageLayer;
  shot: AnimShot;
  frame: number;
}) {
  const { project } = useAnimStudio();
  const ch = project?.characters.find((c) => c.id === layer.refId) ?? null;
  const rig = ch?.rig ?? null;
  const track = shot.charTracks?.find((t) => t.characterId === layer.refId) ?? null;

  const sampled = useMemo(() => charSampleAt(track, frame), [track, frame]);

  const manualPose = useMemo(() => {
    const o: Record<string, { x: number; y: number; rotation: number }> = {};
    for (const b of rig?.bones ?? []) {
      const ov = sampled?.bones[b.id];
      o[b.id] = ov
        ? { x: ov.x, y: ov.y, rotation: ov.rotation }
        : { x: b.x, y: b.y, rotation: b.rotation };
    }
    return o;
  }, [rig, sampled]);

  const poses = useMemo(
    () =>
      rig && rig.rigEnabled && rig.bones.length > 0
        ? solvePlaybackPose(rig, manualPose, sampled?.chainBlends ?? null).poses
        : null,
    [rig, manualPose, sampled],
  );

  /* Lip-sync: mouth cue at this frame → facial controls (shared viseme map) */
  const face = useMemo(() => {
    const base = sampled?.face ?? rig?.face ?? defaultFace();
    const cue = mouthAtFrame(rig?.mouthCues ?? [], frame);
    return cue ? mouthToFace(cue.shape, base) : base;
  }, [sampled, rig, frame]);

  if (!ch) {
    return (
      <div className="rounded border border-dashed border-border/30 px-2 py-1 text-[8px] text-muted-foreground/40">
        missing character
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center gap-0.5" title={ch.name}>
      {poses && poses.size > 0 && (
        <svg
          viewBox="-60 -78 120 150"
          className="block h-28 w-auto"
          aria-label={`${ch.name} rig on stage`}
        >
          {rig?.chains
            .filter((c) => c.enabled)
            .map((c) => (
              <g key={c.id}>
                <circle cx={c.tx} cy={-c.ty} r={2} fill="oklch(0.79 0.13 190 / 0.7)" />
                <circle
                  cx={c.tx}
                  cy={-c.ty}
                  r={3.6}
                  fill="none"
                  stroke="oklch(0.79 0.13 190 / 0.3)"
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
              stroke="oklch(0.79 0.13 190 / 0.85)"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          ))}
        </svg>
      )}
      {!poses && (
        <div className="rounded-lg border border-border/30 bg-surface/60 px-2 py-1 text-[9px] font-semibold text-muted-foreground">
          {ch.name}
        </div>
      )}
      {/* Live facial state — same FaceSvg the Face panel uses */}
      <FaceSvg face={face} size={22} />
    </div>
  );
}

/* ═══════════════ Per-kind layer content ═══════════════ */

function LayerContent({
  layer,
  shot,
  frame,
  celAt,
}: {
  layer: StageLayer;
  shot: AnimShot;
  frame: number;
  celAt: CelLookup;
}) {
  /* Character rig layer — the same solve the Rig panel previews */
  if (layer.kind === "character" && layer.refId) {
    return <CharacterLayerView layer={layer} shot={shot} frame={frame} />;
  }

  /* Drawing cel layer — onion ghosts under the current cel (same DrawingDoc) */
  if (layer.kind === "drawing") {
    const onion = shot.drawing.onion;
    const cur = celAt(frame);
    return (
      <div className="relative">
        {onion.enabled &&
          Array.from({ length: onion.range * 2 }, (_, i) => {
            const d = Math.floor(i / 2) + 1;
            const f = i % 2 === 0 ? frame - d : frame + d;
            if (f < 0 || f === frame) return null;
            const ghost = celAt(f);
            if (!ghost) return null;
            return (
              <img
                key={f}
                src={ghost.dataUrl}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full"
                style={{
                  opacity: (onion.opacity / 100) * (1 - (d - 1) / (onion.range + 1)) * 0.9,
                  filter:
                    f < frame ? "hue-rotate(160deg) saturate(2)" : "hue-rotate(-60deg) saturate(2)",
                }}
              />
            );
          })}
        {cur ? (
          <img src={cur.dataUrl} alt={layer.name} className="h-full w-full object-contain" />
        ) : (
          <div className="grid h-16 w-28 place-items-center rounded border border-dashed border-border/30 text-[8px] text-muted-foreground/40">
            empty cel · f{frame}
          </div>
        )}
      </div>
    );
  }

  /* Text layer */
  if (layer.kind === "text") {
    return (
      <span
        className="whitespace-pre px-1 font-display font-bold"
        style={{ color: layer.color, fontSize: Math.max(9, 14 * layer.scale) }}
      >
        {layer.text || layer.name}
      </span>
    );
  }

  /* Prop / background — vector shapes, or a color plate for backgrounds */
  /* Group E: draw the evaluated geometry — stored vector frame, blended shape
     keys, then the deformer stack — instead of the raw stored anchors. */
  const paths = layerShapesAt(layer, frame);
  return (
    <div className="relative">
      {paths.length > 0 && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="block h-24 w-40 overflow-visible"
        >
          <defs>
            {paths
              .filter((v) => v.filled && v.gradient)
              .map((v) =>
                v.gradient!.kind === "linear" ? (
                  <linearGradient
                    key={v.id}
                    id={`sgrad_${v.id}`}
                    x1="0%"
                    y1="0%"
                    x2={`${Math.round(Math.cos((v.gradient!.angle * Math.PI) / 180) * 100)}%`}
                    y2={`${Math.round(Math.sin((v.gradient!.angle * Math.PI) / 180) * 100)}%`}
                  >
                    <stop offset="0%" stopColor={v.color} />
                    <stop offset="100%" stopColor={v.gradient!.to} />
                  </linearGradient>
                ) : (
                  <radialGradient key={v.id} id={`sgrad_${v.id}`}>
                    <stop offset="0%" stopColor={v.color} />
                    <stop offset="100%" stopColor={v.gradient!.to} />
                  </radialGradient>
                ),
              )}
          </defs>
          {paths.map((v) => (
            <g key={v.id}>
              {v.kind === "line" &&
              v.points.length >= 2 &&
              v.points.some((p) => (p.pressure ?? 1) !== 1) ? (
                <path d={lineTaperD(v.points[0]!, v.points[1]!, v.strokeWidth)} fill={v.color} />
              ) : null}
              <path
                d={shapeD(v)}
                fill={v.filled && v.gradient ? `url(#sgrad_${v.id})` : v.filled ? v.color : "none"}
                fillOpacity={v.filled ? 0.25 : 0}
                stroke={v.color}
                strokeWidth={v.strokeWidth / 10}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ))}
        </svg>
      )}
      {paths.length === 0 && layer.kind === "background" && (
        <div
          className="h-16 w-28 rounded-md border border-border/30"
          style={{ background: `color-mix(in oklab, ${layer.color} 22%, transparent)` }}
        />
      )}
    </div>
  );
}

/* ═══════════════ One animated layer (transform + parallax + DoF) ═══════════════ */

function LayerView({
  layer,
  shot,
  time,
  frame,
  selected,
  onSelect,
  cam,
  celAt,
  reducedMotion = false,
}: {
  layer: StageLayer;
  shot: AnimShot;
  time: number;
  frame: number;
  selected: boolean;
  onSelect: () => void;
  cam: CameraSample;
  celAt: CelLookup;
  /** AF-205: suppress the non-authored generators (motion/jiggle). */
  reducedMotion?: boolean;
}) {
  /* Keyframe-sampled transform (Batch 1 curve model incl. cubic) */
  const x = layerValueAt(layer, "x", time);
  const y = layerValueAt(layer, "y", time);
  const rot = layerValueAt(layer, "rotation", time);
  const scale = layerValueAt(layer, "scale", time);
  const opacity = layerValueAt(layer, "opacity", time) / 100;

  /* Batch 3 (#30) parallax + (#33) DoF from layer depth */
  const par = parallaxAt(layer, cam);
  /* Group G (S947): the audio channel moves the focal length per frame. */
  const focal = stageChannelValueAt(
    shot.stage.automation?.lensFocal,
    time,
    shot.stage.lens.focalLength,
  );
  const blur = dofBlurPx(
    layer,
    shot.stage.focus,
    focal === shot.stage.lens.focalLength ? shot.stage.lens : { ...shot.stage.lens, focalLength: focal },
  );

  /* Batch 4 (#36) layer FX + procedural motion (deterministic presets) */
  const fx = layer.fx;
  /* AF-205: under reduced motion the procedural driver + jiggle read as zero —
     keyframed transforms above are untouched. */
  const mo = reducedMotion ? { dx: 0, dy: 0, rot: 0, scale: 1 } : layerMotionAt(layer.motion, time);
  const jg = reducedMotion
    ? { dx: 0, dy: 0, rot: 0 }
    : layerJiggleAt(layer.jiggle, layer.motion, time); // AF-172 secondary motion

  /* Motion-path offset (Batch 1 #8/#9): overrides x/y when enabled+attached */
  const mp = shot.motionPath;
  const mpActive = mp.enabled && mp.attachedLayerId === layer.id && mp.points.length > 1;
  const mpU = motionUAt(mp, time);
  const mpPos = mpActive ? pathPosAt(mp.points, mpU) : null;
  const mpTangent = useMemo(() => {
    if (!mpActive) return null;
    const u1 = pathPosAt(mp.points, Math.max(0, mpU - 0.01));
    const u2 = pathPosAt(mp.points, Math.min(1, mpU + 0.01));
    return u1 && u2 ? (Math.atan2(u2.y - u1.y, u2.x - u1.x) * 180) / Math.PI : null;
  }, [mpActive, mp.points, mpU]);

  const steerRot = mpTangent != null && mp.orient ? mpTangent : rot;

  const layerLut =
    shot.stage.lut?.preset && shot.stage.lut.preset !== "none"
      ? imageLutFilter(shot.stage.lut.preset, shot.stage.lut.strength)
      : undefined;
  const layerKey = colorKeyFilter(shot.drawing.colorKey); // AF-009/010
  const contentFilter =
    [blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "", layerLut ?? "", layerKey ?? ""]
      .filter(Boolean)
      .join(" ") || undefined;

  const style: React.CSSProperties = {
    left: `${mpPos ? mpPos.x : x + par.dx}%`,
    top: `${mpPos ? mpPos.y : y + par.dy}%`,
    opacity,
    transform: `translate(calc(-50% + ${(mo.dx + jg.dx).toFixed(3)}%), calc(-50% + ${(mo.dy + jg.dy).toFixed(3)}%)) rotate(${(steerRot + mo.rot + jg.rot).toFixed(3)}deg) scale(${(scale * mo.scale).toFixed(4)})`,
    filter:
      blur > 0.05 || (fx?.glow ?? 0) > 0
        ? [
            contentFilter ?? "",
            (fx?.glow ?? 0) > 0
              ? `drop-shadow(0 0 ${(((fx?.glow ?? 0) / 100) * 18 + 2).toFixed(1)}px ${fx?.glowColor ?? "transparent"})`
              : "",
          ]
            .filter(Boolean)
            .join(" ") || undefined
        : contentFilter,
    mixBlendMode:
      layer.blendMode === "normal"
        ? undefined
        : (layer.blendMode as React.CSSProperties["mixBlendMode"]),
    zIndex: 10 + (layer.z ?? 0),
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => e.key === "Enter" && onSelect()}
      className={`absolute cursor-pointer rounded-sm ${selected ? "ring-1 ring-gold/70" : ""}`}
      style={style}
    >
      <LayerContent layer={layer} shot={shot} frame={frame} celAt={celAt} />
      {/* Batch 4 (#36) motion-blur ghosts — basic: 2 (free), advanced: 4 (premium) */}
      {fx && fx.motionBlur > 0
        ? Array.from({ length: fx.quality === "advanced" ? 4 : 2 }, (_, g) => {
            const k = g + 1;
            const gm = layerMotionAt(layer.motion, time - k * 0.04);
            return (
              <div
                key={`mb_${k}`}
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  transform: `translate(${(gm.dx - mo.dx).toFixed(3)}%, ${(gm.dy - mo.dy).toFixed(3)}%) rotate(${(gm.rot - mo.rot).toFixed(3)}deg)`,
                  opacity: (fx.motionBlur / 100) * (0.45 / k),
                  filter: "blur(1.5px)",
                }}
              >
                <LayerContent layer={layer} shot={shot} frame={frame} celAt={celAt} />
              </div>
            );
          })
        : null}
    </div>
  );
}

/* ════════════════════════════════ Main stage ═══════════════════════════════ */

/* ═══════ Batch 4 (#36) particle emitters (deterministic; gravity/wind/floor) ═══════ */

function EmitterPass({ shot, time, cam }: { shot: AnimShot; time: number; cam: CameraSample }) {
  const active = shot.stage.emitters.filter((e) => e.visible);
  const { project } = useAnimStudio(); // AF-195 sprite image lookup
  return (
    <>
      {active.map((e) => {
        const sprite =
          e.imageId != null
            ? (project?.assets.find((a) => a.id === e.imageId)?.data ?? null)
            : null;
        /* Effects core: motion-linked emission origin (shifts the emitter field;
           particle math itself stays seeded + deterministic in emitterParticles). */
        const origin = vfxOriginAt(e.follow, e.followLayerId, shot, cam, time);
        const live: ParticleEmitter = {
          ...e,
          x: origin.x,
          y: origin.y,
          /* Group G (S938): sampled audio emitter rate per frame. */
          rate: stageChannelValueAt(shot.stage.automation?.emitterRate, time, e.rate),
        };
        return (
          <div
            key={e.id}
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{ zIndex: 27 }}
          >
            {emitterParticles(live, time).map((p, i) =>
              sprite ? (
                <img
                  key={i}
                  src={sprite}
                  alt=""
                  className="pointer-events-none absolute"
                  style={{
                    left: `${p.x.toFixed(2)}%`,
                    top: `${p.y.toFixed(2)}%`,
                    width: `${(p.s * 3).toFixed(1)}px`,
                    height: "auto",
                    opacity: p.o,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ) : (
                <span
                  key={i}
                  className="absolute rounded-full"
                  style={{
                    left: `${p.x.toFixed(2)}%`,
                    top: `${p.y.toFixed(2)}%`,
                    width: p.s,
                    height: p.s,
                    background: e.color,
                    opacity: p.o,
                    boxShadow: `0 0 ${Math.max(2, p.s)}px ${e.color}`,
                    transform: "translate(-50%, -50%)",
                  }}
                />
              ),
            )}
          </div>
        );
      })}
    </>
  );
}

/* ═══════ AF-173 crowd simulation — deterministic walking agents ═══════ */

/* ═══════ Effects core: impact flash (directional action emphasis) ═══════ */

function ImpactPass({ shot, time, cam }: { shot: AnimShot; time: number; cam: CameraSample }) {
  const active = shot.stage.vfx.filter((v) => v.kind === "impact" && v.visible);
  if (active.length === 0) return null;
  return (
    <>
      {active.map((v) => {
        /* ONE parameter sample path; the flash envelopes opacity + scale. */
        const s = vfxSampleAt(v, time);
        const period = Math.max(0.1, 2.6 - (s.speed / 100) * 2.3); // 0.3s fast … 2.6s slow
        const e = impactEnvelope(time, period);
        if (e <= 0.001) return null;
        const origin = vfxOriginAt(v.follow, v.followLayerId, shot, cam, time);
        const rings = Math.max(1, Math.round((s.density / 100) * 5));
        return (
          <div
            key={v.id}
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              zIndex: 29,
              transform:
                v.follow && v.follow !== "none"
                  ? `translate(${(origin.x - 50).toFixed(2)}%, ${(origin.y - 50).toFixed(2)}%)`
                  : undefined,
            }}
          >
            {Array.from({ length: rings }, (_, i) => {
              const phase = i / rings; // staggered ring decay
              const ringE = Math.max(0, e - phase * 0.35);
              if (ringE <= 0.001) return null;
              const grow = 0.2 + (1 - ringE) * (1 + (s.size / 100) * 1.6);
              return (
                <span
                  key={i}
                  className="absolute rounded-full"
                  style={{
                    left: "50%",
                    top: "50%",
                    width: "30%",
                    aspectRatio: "1",
                    transform: `translate(-50%,-50%) scale(${grow.toFixed(3)})`,
                    background: `radial-gradient(circle, ${v.color} 0%, transparent 65%)`,
                    opacity: (s.opacity / 100) * ringE,
                    mixBlendMode: "screen",
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </>
  );
}

/* ═══════ Anime speed lines (radial/action lines, workflow section O) ═══════ */

function SpeedLinesPass({ shot, time, cam }: { shot: AnimShot; time: number; cam: CameraSample }) {
  const active = shot.stage.vfx.filter((v) => v.kind === "speedlines" && vfxMaybeVisible(v));
  if (active.length === 0) return null;
  return (
    <>
      {active.map((v) => {
        /* Effects core: ONE parameter sample path */
        const s = vfxSampleAt(v, time);
        const origin = vfxOriginAt(v.follow, v.followLayerId, shot, cam, time);
        const n = Math.max(12, Math.round((s.density / 100) * 90));
        const spin = time * (0.15 + (s.speed / 100) * 0.9); // slow dramatic rotation
        return (
          <div
            key={v.id}
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{
              zIndex: 28,
              transform:
                v.follow && v.follow !== "none"
                  ? `translate(${(origin.x - 50).toFixed(2)}%, ${(origin.y - 50).toFixed(2)}%)`
                  : undefined,
            }}
          >
            {Array.from({ length: n }, (_, i) => {
              const ang = (i / n) * 360 + spin;
              const jitter = hashFrac(i * 7.7 + v.seed * 331);
              const long = i % 3 === 0; // varied line lengths = manga taper
              return (
                <div
                  key={i}
                  className="absolute left-1/2 top-1/2 origin-left"
                  style={{
                    height: `${long ? 0.7 : 0.35}vmax`,
                    width: `${(0.15 + (s.size / 100) * 0.5).toFixed(2)}vmax`,
                    transform: `rotate(${ang.toFixed(2)}deg) translateX(${(28 + jitter * 14).toFixed(1)}vmax)`,
                    background: `linear-gradient(90deg, ${v.color}, transparent)`,
                    opacity: (s.opacity / 100) * (0.35 + jitter * 0.65),
                    clipPath: "polygon(0 0, 100% 40%, 100% 60%, 0 100%)", // tapered spike
                  }}
                />
              );
            })}
          </div>
        );
      })}
    </>
  );
}

function CrowdPass({ shot, time, cam }: { shot: AnimShot; time: number; cam: CameraSample }) {
  const active = shot.stage.vfx.filter((v) => v.kind === "crowd" && vfxMaybeVisible(v));
  if (active.length === 0) return null;
  return (
    <>
      {active.map((v) => {
        /* Effects core: ONE parameter sample path + motion-linked lane center */
        const s = vfxSampleAt(v, time);
        const origin = vfxOriginAt(v.follow, v.followLayerId, shot, cam, time);
        const agents = crowdAgentAt(
          {
            count: Math.round((s.density / 100) * 24),
            speed: s.speed,
            spread: Math.max(6, s.size * 0.5),
            cx: origin.x,
            cy: Math.min(92, origin.y + 28),
            seed: v.seed,
          },
          time,
        );
        return (
          <div
            key={v.id}
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{ zIndex: 25 }}
          >
            {agents.map((a, i) => (
              <div
                key={i}
                className="absolute"
                style={{
                  left: `${a.x.toFixed(2)}%`,
                  top: `${a.y.toFixed(2)}%`,
                  width: `${(a.h * 0.42).toFixed(2)}%`,
                  height: `${a.h.toFixed(2)}%`,
                  background: v.color,
                  opacity: (s.opacity / 100) * 0.9,
                  borderRadius: "45% 45% 18% 18%",
                  transform: `translate(-50%, -100%) scaleX(${a.dir})`,
                  boxShadow: "inset 0 -12% 0 rgba(0,0,0,0.35)",
                }}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}

export function AnimStage({
  sceneId,
  shot,
  fps,
  selectedLayerId,
  onSelectLayer,
  playToggleSignal,
  referenceAssetId,
  reducedMotion = false,
}: StageProps) {
  const { updateDrawingDoc, addStageLayer, project } = useAnimStudio();

  /* ── Media bridge (AF-215): real reference-video ghost ──
     Resolves the workspace-selected asset's genuine data-URL; renders
     muted+looping under the animation at 35% opacity (overlay, not content).
     Nothing renders without real, resolvable media. */
  const referenceSrc = useMemo(() => {
    if (!referenceAssetId) return null;
    const asset = project?.assets.find((a) => a.id === referenceAssetId);
    const data = asset?.data;
    if (typeof data !== "string") return null;
    const isVideo =
      data.startsWith("data:video/") ||
      (/^https?:\/\//.test(data) && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(data));
    return isVideo ? data : null;
  }, [referenceAssetId, project?.assets]);

  /* ── Playback (rAF loop; same pattern as the panels' previews) ── */
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);
  const duration = Math.max(0.1, shot.duration);
  const totalFrames = Math.max(1, Math.round(duration * fps));
  // AF-004/175: every content sampler renders the REMAPPED content time —
  // speed ×, reverse, and speed-ramp curves — while the transport stays wall-clock.
  const contentTime = useMemo(
    () => shotContentTime(shot.stage.timing, time, duration),
    [shot.stage.timing, time, duration],
  );
  const frame = Math.floor(contentTime * fps);
  /* Group K (S626): an opt-in sub-frame step, written by the 1000 fps row. */
  const subframeRate = Math.max(0, Math.round(project?.viewport?.subframe?.rate ?? 0));

  const step = useCallback(
    (now: number) => {
      if (lastRef.current == null) lastRef.current = now;
      const dt = (now - lastRef.current) / 1000;
      lastRef.current = now;
      setTime((t) => (t + dt >= duration ? 0 : t + dt));
      rafRef.current = requestAnimationFrame(step);
    },
    [duration],
  );

  useEffect(() => {
    if (!playing) return;
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastRef.current = null;
    };
  }, [playing, step]);

  /* Reset playhead when switching shots */
  useEffect(() => {
    setTime(0);
    setPlaying(false);
  }, [shot.id]);

  /* Workspace transport bridge: the shell's Space shortcut sends a toggle
     signal; each NEW non-zero value flips play state. Mount-safe (the
     initial value never triggers) — and UI-only. */
  const lastSignalRef = useRef(playToggleSignal ?? 0);
  useEffect(() => {
    const s = playToggleSignal ?? 0;
    if (s > 0 && s !== lastSignalRef.current) setPlaying((p) => !p);
    lastSignalRef.current = s;
  }, [playToggleSignal]);

  /* ── Onion skin: DrawingDoc.onion is the single source of truth.
        Writing through updateDrawingDoc mirrors the legacy stage-level
        boolean (shot.onionSkin) — one system, two entry points. ── */
  const onion = shot.drawing.onion;
  const toggleOnion = () => {
    updateDrawingDoc(sceneId, shot.id, {
      onion: { ...onion, enabled: !onion.enabled },
    });
  };

  /* ── Camera sample (setups → z → shake) ── */
  const cam = useMemo(
    () =>
      cameraAt(
        activeCameraPath(shot.stage),
        contentTime,
        // AF-205: authored camera keys still run; only the shake generator is silenced.
        reducedMotion ? undefined : shot.stage.shake,
      ),
    [shot.stage, contentTime, reducedMotion],
  );
  const camCss = useMemo(
    () => ({
      transform: `scale(${Math.max(0.2, cam.zoom)}) rotate(${cam.rotation}deg) translate(${(50 - cam.x) * 0.4}%, ${(50 - cam.y) * 0.4}%)`,
      transformOrigin: "50% 50%",
    }),
    [cam],
  );

  /* ── Transition INTO this shot (applied to the whole camera plane) ── */
  const trProgress = transitionProgressAt(shot.stage.transition, duration, time);
  const tr = useMemo(
    () => transitionAt(shot.stage.transition.kind, trProgress),
    [shot.stage.transition.kind, trProgress],
  );
  const trStyle: React.CSSProperties = useMemo(() => {
    const s: React.CSSProperties = {};
    if (tr.opacity < 1) s.opacity = tr.opacity;
    if (tr.blur > 0) s.filter = `blur(${tr.blur.toFixed(1)}px)`;
    if (tr.tx !== 0 || tr.ty !== 0) s.translate = `${tr.tx}% ${tr.ty}%`;
    if (tr.clipMode === "left") s.clipPath = `inset(0 ${100 - tr.clip * 100}% 0 0)`;
    if (tr.clipMode === "right") s.clipPath = `inset(0 0 0 ${100 - tr.clip * 100}%)`;
    if (tr.clipMode === "circle") s.clipPath = `circle(${Math.round(tr.clip * 75)}% at 50% 50%)`;
    return s;
  }, [tr]);

  /* ── Layers bottom→top + drawing cel lookup ── */
  const layers = shot.layers.filter((l) => l.visible);
  /* Group F: the cel the stage shows is the one the export and the thumbnails
     use — stored pixels with this frame's mask channels and puppet pins
     evaluated. Without pins/masks it is the stored cel, untouched. */
  const celAt = useCallback<CelLookup>(
    (f) => (shot.drawing ? evaluateCel(shot.drawing, f) : null),
    [shot.drawing],
  );

  /* Cinematic framing mask from the lens simulator */
  const mask = shot.stage.lens.aspectMask;
  const maskBar =
    mask === "2.39:1" ? "12.5%" : mask === "4:3" ? "9.8%" : mask === "1:1" ? "21.9%" : "0%";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* ── Stage surface (container queries size the frame to fit both axes) ── */}
      <div className="flex min-h-0 flex-1 items-center justify-center p-2 [container-type:size]">
        <div
          className="relative max-h-full overflow-hidden rounded-xl border border-border/40 bg-[oklch(0.06_0.01_265)] shadow-panel"
          style={{
            aspectRatio: "16 / 9",
            width: "min(100cqw, calc(100cqh * 16 / 9))",
          }}
        >
          {/* Camera plane — shot-owned content lives under this transform and
              carries the transition-in state (fade/blur/slide/wipe/iris) */}
          <div className="absolute inset-0 will-change-transform" style={{ ...camCss, ...trStyle }}>
            {shot.envPreset && <EnvBackdrop shot={shot} />}
            {/* Media bridge (AF-215): real reference-video ghost — under the
                guides, above the backdrop. Silent looping; hidden when the
                shot's onion-skin ghost video would double-draw is NOT a
                concern: reference footage is workspace context, never content. */}
            {referenceSrc && (
              <video
                src={referenceSrc}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-35"
                autoPlay
                loop
                muted
                playsInline
                aria-label="Reference video (muted ghost)"
              />
            )}
            <GuideOverlay shot={shot} />

            {/* Motion & timing core: motion-path ghost trail — samples the same
                pathPosAt/motionUAt the attached layer uses (deterministic, no
                second sampler). Hidden unless the path is enabled + attached. */}
            {shot.motionPath.enabled &&
              shot.motionPath.attachedLayerId != null &&
              shot.motionPath.points.length > 1 &&
              shot.motionPath.ghost !== false && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 z-[15] h-full w-full"
                >
                  <path
                    d={pathD(shot.motionPath.points, false)}
                    fill="none"
                    stroke="oklch(0.79 0.13 190 / 0.5)"
                    strokeWidth={0.4}
                    strokeDasharray="2 1.4"
                    vectorEffect="non-scaling-stroke"
                  />
                  {Array.from({ length: 9 }, (_, i) => {
                    const u = (i + 1) / 10;
                    const p = pathPosAt(shot.motionPath.points, u);
                    if (!p) return null;
                    return (
                      <circle
                        key={u}
                        cx={p.x}
                        cy={p.y}
                        r={0.5}
                        fill="oklch(0.79 0.13 190 / 0.45)"
                      />
                    );
                  })}
                </svg>
              )}

            {[...layers].reverse().map((layer) => (
              <LayerView
                key={layer.id}
                layer={layer}
                shot={shot}
                time={contentTime}
                frame={frame}
                selected={layer.id === selectedLayerId}
                onSelect={() => onSelectLayer(layer.id)}
                cam={cam}
                celAt={celAt}
                reducedMotion={reducedMotion}
              />
            ))}

            <VfxPass shot={shot} time={contentTime} cam={cam} />
            <SpeedLinesPass shot={shot} time={contentTime} cam={cam} />
            <CrowdPass shot={shot} time={contentTime} cam={cam} />
            <EmitterPass shot={shot} time={contentTime} cam={cam} />
            <ImpactPass shot={shot} time={contentTime} cam={cam} />
            <LightingPass shot={shot} time={contentTime} />

            {/* Blocking markers (shared with the Blocking panel) */}
            {shot.stage.items.map((it) => (
              <div
                key={it.id}
                className="pointer-events-none absolute"
                style={{
                  left: `${it.x}%`,
                  top: `${it.y}%`,
                  zIndex: 30,
                  transform: "translate(-50%,-50%)",
                }}
              >
                <span
                  className="block size-2.5 rounded-full border-2 border-background/70"
                  style={{ background: it.color }}
                />
                <span className="mt-0.5 block whitespace-nowrap text-center text-[7px] font-bold text-foreground/80">
                  {it.label}
                </span>
              </div>
            ))}
          </div>

          {/* Dip-to-black/white tint sits above everything during the dip */}
          {tr.tint && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{ zIndex: 40, background: tr.tint, opacity: tr.tintOpacity }}
            />
          )}

          {/* Cinematic mask bars (lens simulator framing) */}
          {maskBar !== "0%" && (
            <>
              <div
                className="pointer-events-none absolute inset-x-0 top-0 bg-black"
                style={{ height: maskBar, zIndex: 41 }}
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-black"
                style={{ height: maskBar, zIndex: 41 }}
              />
            </>
          )}
        </div>
      </div>

      {/* ── Transport bar ── */}
      <div className="flex shrink-0 items-center gap-1.5 border-t border-border/20 bg-[oklch(0.075_0.01_265)] px-3 py-1.5">
        {/* Group K (S626): sub-frame stepping once a rate is configured. */}
        {subframeRate > 0 && (
          <>
            <button
              type="button"
              onClick={() => { setPlaying(false); setTime((t) => Math.max(0, t - 1 / subframeRate)); }}
              className="grid size-6 place-items-center rounded font-mono text-[9px] text-muted-foreground/70 hover:text-gold"
              aria-label={`Step one sub-frame back (1/${subframeRate}s)`}
              title={`Step one sub-frame back (1/${subframeRate}s)`}
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => { setPlaying(false); setTime((t) => Math.min(duration, t + 1 / subframeRate)); }}
              className="grid size-6 place-items-center rounded font-mono text-[9px] text-muted-foreground/70 hover:text-gold"
              aria-label={`Step one sub-frame forward (1/${subframeRate}s)`}
              title={`Step one sub-frame forward (1/${subframeRate}s)`}
            >
              ›
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setTime(0)}
          className="grid size-6 place-items-center rounded text-muted-foreground/70 hover:text-gold"
          aria-label="Go to start"
        >
          <SkipBack className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="grid size-7 place-items-center rounded-full bg-foreground/90 text-background"
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="ml-0.5 size-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => setTime(duration)}
          className="grid size-6 place-items-center rounded text-muted-foreground/70 hover:text-gold"
          aria-label="Go to end"
        >
          <SkipForward className="size-3.5" />
        </button>
        <input
          type="range"
          min={0}
          max={duration}
          step={1 / fps}
          value={time}
          onChange={(e) => {
            setPlaying(false);
            setTime(Number(e.target.value));
          }}
          className="ml-1 min-w-0 flex-1 accent-gold"
          aria-label="Stage playhead"
        />
        <span className="w-24 text-right font-mono text-[9px] tabular-nums text-muted-foreground">
          f{frame}/{totalFrames} · {time.toFixed(2)}s
        </span>

        {/* AF-205 reduced-motion notice (workspace accessibility state) */}
        {reducedMotion && (
          <span
            className="shrink-0 rounded-full bg-surface-raised px-2 py-0.5 text-[9px] font-bold text-muted-foreground"
            title="Reduced motion: camera shake, procedural motion and jiggle are silenced. Authored keyframes still play exactly as animated."
          >
            reduced motion
          </span>
        )}

        {/* Onion-skin quick toggle — same DrawingDoc.onion state as the Draw panel */}
        <button
          type="button"
          onClick={toggleOnion}
          className={`ml-2 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold transition-colors ${
            onion.enabled ? "bg-gold/15 text-gold" : "bg-surface-raised text-muted-foreground"
          }`}
          aria-pressed={onion.enabled}
          title="Onion skin (synced with the Draw panel)"
        >
          <Ghost className="size-3" /> onion
        </button>
        <button
          type="button"
          onClick={() => {
            const id = addStageLayer(sceneId, shot.id, "drawing");
            if (id) onSelectLayer(id);
          }}
          className="shrink-0 rounded-md border border-border/30 px-1.5 py-0.5 text-[9px] font-semibold text-muted-foreground hover:text-gold"
          title="Add a drawing layer to this shot"
        >
          <Plus className="mr-0.5 inline size-3" /> layer
        </button>
      </div>

      {/* Onion legend while cels + onion are active */}
      {onion.enabled && shot.drawing.frames.length > 0 && (
        <div className="flex shrink-0 items-center gap-2 border-t border-border/10 px-3 py-1 text-[8px] text-muted-foreground/60">
          <Ghost className="size-2.5 text-gold/60" />
          onion skin: {onion.range} cel{onion.range === 1 ? "" : "s"} each side · {onion.opacity}%
          opacity · f{frame}
        </div>
      )}
    </div>
  );
}
