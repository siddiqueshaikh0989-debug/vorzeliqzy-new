/**
 * Vorzeliqzy Animation Studio — Pro Tools: Lighting, VFX & Physics
 * ────────────────────────────────────────────────────────────────
 * Master Build (#26): shot lighting (ambient/directional/point/rim +
 * occlusion, atmosphere, shadow strength) and animated VFX layers
 * (rain, snow, sparkle, fog, glow, confetti, embers) with density /
 * speed / wind / gravity controls.
 *
 * All state lives on the shot (stage.lighting / stage.vfx) through the
 * existing AnimStudio context ops (updateShotStage) — no second store.
 * Gating reuses the shared Gate pattern (usePlan).
 */

import { useMemo, useState } from "react";
import { Plus, Sun, Trash2, Sparkles, Wind, CloudRain } from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import {
  defaultLighting,
  defaultVfxLayer,
  type StageLight,
  type VfxLayer,
} from "@/lib/animation-studio/types";
import { usePlan } from "@/lib/entitlements";
import { vfxDynamicsPreset, type VfxDynamicsPreset } from "@/lib/animation-studio/vfx-engine";
import type { VfxFollow, VfxKeyframe, VfxProp } from "@/lib/animation-studio/types";

const VFX_KINDS: Array<VfxLayer["kind"]> = [
  "rain",
  "snow",
  "sparkle",
  "fog",
  "glow",
  "confetti",
  "embers",
  "sprite",
  "ripple",
  "crowd",
  "speedlines",
];

function Gate({ tier, children }: { tier: "premium" | "premium_plus"; children: React.ReactNode }) {
  const { hasAccess } = usePlan();
  const planLabel = tier === "premium_plus" ? "Premium+" : "Premium";
  if (hasAccess(tier)) return <>{children}</>;
  return (
    <div className="m-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-5 text-center">
      <p className="text-sm font-bold">{planLabel} feature</p>
      <p className="mx-auto mt-1 max-w-sm text-[11px] text-muted-foreground">
        Pro Tools lighting and VFX require the {planLabel} plan — nothing here runs without the
        right entitlement.
      </p>
    </div>
  );
}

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

/* ═══════════ Lighting ═══════════ */

function LightingInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateShotStage } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!shot) return null;
  const lighting = shot.stage.lighting ?? defaultLighting();

  const patch = (updates: Partial<typeof lighting>) =>
    updateShotStage(sceneId, shotId, { lighting: { ...lighting, ...updates } });

  const patchLight = (id: string, updates: Partial<StageLight>) =>
    patch({ lights: lighting.lights.map((l) => (l.id === id ? { ...l, ...updates } : l)) });

  const addLight = () =>
    patch({
      lights: [
        ...lighting.lights,
        {
          id: `light_${Date.now().toString(36)}`,
          name: `Light ${lighting.lights.length + 1}`,
          kind: "point",
          x: 60,
          y: 35,
          intensity: 50,
          color: "oklch(0.9 0.08 200)",
          radius: 40,
          visible: true,
        },
      ],
    });

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Sun className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Lighting
        </span>
        <button
          type="button"
          onClick={() => patch({ enabled: !lighting.enabled })}
          className={`ml-auto rounded-md border px-2 py-0.5 text-[9px] font-bold ${
            lighting.enabled
              ? "border-teal/40 bg-teal/10 text-teal"
              : "border-border/30 text-muted-foreground"
          }`}
        >
          {lighting.enabled ? "on" : "off"}
        </button>
      </div>

      {lighting.enabled && (
        <>
          <div className="space-y-1 rounded-xl border border-border/20 bg-surface p-2.5">
            <Slider
              label="Occlusion"
              value={lighting.occlusion}
              onChange={(v) => patch({ occlusion: v })}
            />
            <Slider
              label="Atmosphere"
              value={lighting.atmosphere}
              onChange={(v) => patch({ atmosphere: v })}
            />
            <Slider
              label="Shadows"
              value={lighting.shadowStrength}
              onChange={(v) => patch({ shadowStrength: v })}
            />
          </div>

          {lighting.lights.map((l) => (
            <div
              key={l.id}
              className="space-y-1 rounded-xl border border-border/20 bg-surface p-2.5"
            >
              <div className="flex items-center gap-1.5">
                <input
                  value={l.name}
                  onChange={(e) => patchLight(l.id, { name: e.target.value })}
                  className="min-w-0 flex-1 bg-transparent text-[10px] font-bold outline-none"
                  aria-label="Light name"
                />
                <select
                  value={l.kind}
                  onChange={(e) => patchLight(l.id, { kind: e.target.value as StageLight["kind"] })}
                  className="rounded border border-border/30 bg-[oklch(0.12_0.01_265)] px-1 py-0.5 text-[9px]"
                  aria-label="Light kind"
                >
                  {(["ambient", "directional", "point", "rim"] as const).map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <input
                  type="color"
                  value={l.color.startsWith("#") ? l.color : "#f5d78e"}
                  onChange={(e) => patchLight(l.id, { color: e.target.value })}
                  className="size-5 shrink-0 cursor-pointer rounded border border-border/30 bg-transparent"
                  aria-label="Light color"
                />
                <button
                  type="button"
                  onClick={() => patchLight(l.id, { visible: !l.visible })}
                  className={`rounded px-1 text-[8px] font-bold ${l.visible ? "text-teal" : "text-muted-foreground/40"}`}
                  aria-label="Toggle light visibility"
                >
                  {l.visible ? "on" : "off"}
                </button>
                <button
                  type="button"
                  onClick={() => patch({ lights: lighting.lights.filter((x) => x.id !== l.id) })}
                  className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                  aria-label={`Delete ${l.name}`}
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
              <Slider
                label="Intensity"
                value={l.intensity}
                onChange={(v) => patchLight(l.id, { intensity: v })}
              />
              <Slider label="X" value={l.x} onChange={(v) => patchLight(l.id, { x: v })} />
              <Slider label="Y" value={l.y} onChange={(v) => patchLight(l.id, { y: v })} />
              <Slider
                label="Radius"
                value={l.radius}
                onChange={(v) => patchLight(l.id, { radius: v })}
              />
            </div>
          ))}

          <button
            type="button"
            onClick={addLight}
            className="vz-btn-gold w-full py-1.5 text-[10px]"
          >
            <Plus className="mr-1 inline size-3" /> Add light
          </button>
          <p className="text-[8px] leading-relaxed text-muted-foreground/50">
            Lights render as real stage gradients and affect layer shadows — position, color,
            intensity and radius are editable per light.
          </p>
        </>
      )}
    </div>
  );
}

/* ═══════════ VFX & physics ═══════════ */

const VFX_DYNAMICS = { burst: 1, drift: 1, storm: 1, ambience: 1 } as const;
const VFX_KEY_PROPS: VfxProp[] = ["density", "speed", "wind", "size", "opacity"];

/** Effects core: parameter keyframe editor for one VFX layer (real project data). */
function VfxKeyEditor({
  keys,
  onChange,
}: {
  keys: VfxKeyframe[];
  onChange: (keys: VfxKeyframe[]) => void;
}) {
  const [prop, setProp] = useState<VfxProp>("opacity");
  const [t, setT] = useState("0");
  const [value, setValue] = useState("60");
  const addKey = () => {
    const tv = Number(t);
    const vv = Number(value);
    if (!Number.isFinite(tv) || tv < 0 || !Number.isFinite(vv)) return;
    onChange([
      ...keys,
      {
        id: `vfxk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        t: tv,
        prop,
        value: Math.max(-100, Math.min(100, vv)),
        ease: "ease-in-out",
      },
    ]);
  };
  return (
    <div className="space-y-1 rounded-lg border border-border/20 p-1.5">
      <div className="flex items-center gap-1">
        <select
          value={prop}
          onChange={(ev) => setProp(ev.target.value as VfxProp)}
          className="min-w-0 flex-1 rounded border border-border/30 bg-surface px-1 py-0.5 text-[9px] outline-none"
          aria-label="Keyframed VFX parameter"
        >
          {VFX_KEY_PROPS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <input
          value={t}
          onChange={(ev) => setT(ev.target.value)}
          className="w-10 rounded border border-border/30 bg-surface px-1 py-0.5 text-right text-[9px] outline-none"
          aria-label="Key time (s)"
          inputMode="decimal"
        />
        <input
          value={value}
          onChange={(ev) => setValue(ev.target.value)}
          className="w-10 rounded border border-border/30 bg-surface px-1 py-0.5 text-right text-[9px] outline-none"
          aria-label="Key value"
          inputMode="decimal"
        />
        <button
          type="button"
          onClick={addKey}
          className="rounded border border-gold/40 px-1.5 py-0.5 text-[8px] font-bold text-gold"
        >
          + key
        </button>
      </div>
      {keys
        .filter((k) => k.prop === prop)
        .sort((a, b) => a.t - b.t)
        .map((k) => (
          <div key={k.id} className="flex items-center gap-1 text-[9px]">
            <span className="w-8 text-right font-mono text-muted-foreground">
              {k.t.toFixed(2)}s
            </span>
            <input
              value={String(k.value)}
              onChange={(ev) => {
                const nv = Number(ev.target.value);
                if (!Number.isFinite(nv)) return;
                onChange(keys.map((x) => (x.id === k.id ? { ...x, value: nv } : x)));
              }}
              className="w-10 rounded border border-border/20 bg-transparent px-1 py-px text-right outline-none"
              aria-label="Key value"
              inputMode="decimal"
            />
            <select
              value={k.ease}
              onChange={(ev) =>
                onChange(
                  keys.map((x) =>
                    x.id === k.id ? { ...x, ease: ev.target.value as VfxKeyframe["ease"] } : x,
                  ),
                )
              }
              className="min-w-0 flex-1 rounded border border-border/20 bg-transparent px-1 py-px text-[8px] outline-none"
              aria-label="Key easing"
            >
              <option value="linear">linear</option>
              <option value="ease-in">ease-in</option>
              <option value="ease-out">ease-out</option>
              <option value="ease-in-out">ease-in-out</option>
            </select>
            <button
              type="button"
              onClick={() => onChange(keys.filter((x) => x.id !== k.id))}
              className="text-muted-foreground/40 hover:text-red-400"
              aria-label={`Delete key at ${k.t}s`}
            >
              <Trash2 className="size-2.5" />
            </button>
          </div>
        ))}
      {keys.length === 0 && (
        <p className="text-[8px] text-muted-foreground/50">
          No parameter keys — values above are static.
        </p>
      )}
    </div>
  );
}

function VfxInner({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateShotStage } = useAnimStudio();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  const [adding, setAdding] = useState(false);
  if (!shot) return null;
  const vfx = shot.stage.vfx ?? [];

  const patch = (updates: Partial<{ vfx: VfxLayer[] }>) =>
    updateShotStage(sceneId, shotId, updates);

  const patchLayer = (id: string, updates: Partial<VfxLayer>) =>
    patch({ vfx: vfx.map((v) => (v.id === id ? { ...v, ...updates } : v)) });

  const addLayer = (kind: VfxLayer["kind"]) => {
    const presets: Record<VfxLayer["kind"], string> = {
      rain: "Rain",
      snow: "Snow",
      sparkle: "Sparkles",
      fog: "Fog",
      glow: "Glow",
      confetti: "Confetti",
      embers: "Embers",
      sprite: "Sprite particles",
      ripple: "Ripple",
      crowd: "Crowd",
      speedlines: "Speed lines",
      impact: "Impact flash",
    };
    patch({ vfx: [...vfx, defaultVfxLayer(kind, presets[kind])] });
    setAdding(false);
  };

  const hasGravity = (kind: VfxLayer["kind"]) =>
    kind === "rain" || kind === "snow" || kind === "confetti" || kind === "embers";

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-center gap-2">
        <Sparkles className="size-3.5 text-gold" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
          VFX &amp; particles
        </span>
        <span className="ml-auto rounded bg-lime/10 px-1.5 py-px text-[8px] font-bold text-lime">
          {vfx.length} layers
        </span>
      </div>

      {adding && (
        <div className="flex flex-wrap gap-1 rounded-xl border border-border/20 bg-surface p-2">
          {VFX_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => addLayer(k)}
              className="rounded-lg border border-border/30 px-2 py-1 text-[9px] font-semibold capitalize text-foreground/80 hover:border-gold/40"
            >
              <CloudRain className="mr-0.5 inline size-3" /> {k}
            </button>
          ))}
        </div>
      )}
      {!adding && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="vz-btn-gold w-full py-1.5 text-[10px]"
        >
          <Plus className="mr-1 inline size-3" /> Add VFX layer
        </button>
      )}

      {vfx.map((v) => (
        <div key={v.id} className="space-y-1 rounded-xl border border-border/20 bg-surface p-2.5">
          <div className="flex items-center gap-1.5">
            <input
              value={v.name}
              onChange={(e) => patchLayer(v.id, { name: e.target.value })}
              className="min-w-0 flex-1 bg-transparent text-[10px] font-bold capitalize outline-none"
              aria-label="VFX layer name"
            />
            <input
              type="color"
              value={v.color.startsWith("#") ? v.color : "#8ec5f5"}
              onChange={(e) => patchLayer(v.id, { color: e.target.value })}
              className="size-5 shrink-0 cursor-pointer rounded border border-border/30 bg-transparent"
              aria-label="VFX color"
            />
            <button
              type="button"
              onClick={() => patchLayer(v.id, { visible: !v.visible })}
              className={`rounded px-1 text-[8px] font-bold ${v.visible ? "text-teal" : "text-muted-foreground/40"}`}
              aria-label="Toggle VFX visibility"
            >
              {v.visible ? "on" : "off"}
            </button>
            <button
              type="button"
              onClick={() => patch({ vfx: vfx.filter((x) => x.id !== v.id) })}
              className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
              aria-label={`Delete ${v.name}`}
            >
              <Trash2 className="size-3" />
            </button>
          </div>
          <Slider
            label="Density"
            value={v.density}
            onChange={(n) => patchLayer(v.id, { density: n })}
          />
          <Slider
            label={hasGravity(v.kind) ? "Gravity" : "Speed"}
            value={v.speed}
            onChange={(n) => patchLayer(v.id, { speed: n })}
          />
          <Slider
            label="Wind"
            value={v.wind}
            onChange={(n) => patchLayer(v.id, { wind: n })}
            min={-100}
          />
          <Slider label="Size" value={v.size} onChange={(n) => patchLayer(v.id, { size: n })} />
          <Slider
            label="Opacity"
            value={v.opacity}
            onChange={(n) => patchLayer(v.id, { opacity: n })}
          />

          {/* Effects core: dynamics presets (one undoable commit per apply) */}
          <div className="flex flex-wrap gap-1 pt-0.5">
            {(Object.keys(VFX_DYNAMICS) as VfxDynamicsPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => patchLayer(v.id, { dynamics: p, ...vfxDynamicsPreset(p) })}
                className={`rounded-lg border px-1.5 py-0.5 text-[8px] font-bold capitalize ${
                  v.dynamics === p
                    ? "border-gold/40 bg-gold/10 text-gold"
                    : "border-border/30 text-muted-foreground hover:border-gold/40"
                }`}
                title={`Apply ${p} dynamics`}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Effects core: motion link — where the effect radiates/emits from */}
          <label className="flex items-center gap-1.5 pt-0.5">
            <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Follow</span>
            <select
              value={v.follow ?? "none"}
              onChange={(ev) =>
                patchLayer(v.id, {
                  follow: ev.target.value as VfxFollow,
                  ...(ev.target.value === "layer"
                    ? { followLayerId: v.followLayerId ?? shot.layers[0]?.id ?? null }
                    : {}),
                })
              }
              className="min-w-0 flex-1 rounded border border-border/30 bg-surface px-1 py-0.5 text-[9px] outline-none"
              aria-label="Effect motion link"
            >
              <option value="none">Center (static)</option>
              <option value="camera">Camera focus</option>
              <option value="layer">Layer position</option>
              <option value="motion-path">Motion path</option>
            </select>
          </label>
          {v.follow === "layer" && shot.layers.length > 0 && (
            <label className="flex items-center gap-1.5">
              <span className="w-16 shrink-0 text-[9px] text-muted-foreground">Layer</span>
              <select
                value={v.followLayerId ?? ""}
                onChange={(ev) => patchLayer(v.id, { followLayerId: ev.target.value || null })}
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

          {/* Effects core: parameter keyframes (same easing model as layer keys) */}
          <VfxKeyEditor keys={v.keys ?? []} onChange={(keys) => patchLayer(v.id, { keys })} />

          <p className="flex items-center gap-1 text-[8px] text-muted-foreground/50">
            <Wind className="size-2.5" /> deterministic seeded motion — previews and exports match
          </p>
        </div>
      ))}

      {vfx.length === 0 && !adding && (
        <p className="rounded-xl border border-dashed border-border/30 py-4 text-center text-[10px] text-muted-foreground">
          No VFX layers — add rain, snow, sparkle, fog, glow, confetti or embers.
        </p>
      )}
    </div>
  );
}

const useStableTime = (playing: boolean) => {
  // t derives from the playhead via re-render; memo keeps particle math cheap
  return useMemo(() => Math.random, []);
};
void useStableTime;

export function ProToolsPanel({
  sceneId,
  shotId,
}: {
  sceneId: string | null;
  shotId: string | null;
}) {
  return (
    <Gate tier="premium">
      {sceneId && shotId ? (
        <div className="space-y-0.5">
          <LightingInner sceneId={sceneId} shotId={shotId} />
          <VfxInner sceneId={sceneId} shotId={shotId} />
        </div>
      ) : (
        <div className="p-4 text-center text-[11px] text-muted-foreground">
          Create a scene and shot to use Pro Tools.
        </div>
      )}
    </Gate>
  );
}
