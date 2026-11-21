/**
 * One handler for each of the 16 group K rows (viewport overlays and
 * performance UX): weight heatmaps, controller/widget shapes, the transform
 * gizmo, sub-frame sampling, 3D motion paths, the skeleton mesh and the CPU rig
 * profiler.
 *
 * Overlay rows write project state the 3D viewport panel reads
 * (`project.viewport`, `object.colors`, `rig.boneMap`), so the result is visible
 * without a second implementation. Profiler rows report measured CPU stages and
 * explicitly list what was not measured — no GPU or draw-call numbers are
 * invented.
 */
import type { AnimProject, AnimShot, CharacterRigState, LayerProp, RigBone } from "../animation-studio/types";
import { layerValueAt } from "../animation-studio/types";
import { newObject } from "../animation-studio/model3d";
import type { Stage1Result } from "../vz-stage1/run";
import { pickCharacter, rigOf } from "../vz-stage1/run";
import {
  applyWeightHeat,
  boneByName,
  buildViewportOverlay,
  clamp,
  clearWeightHeat,
  defaultControllerShapes,
  gizmoHandles,
  heatBones,
  motionPath3D,
  parseCtrlSpec,
  perfReport,
  pickBoundObject,
  round,
  skeletonMesh,
  snapPoint,
  snapValue,
  subframeKeys,
  subframeSeries,
  weightHeat,
  widgetOverlays,
  writeControllerShapes,
} from "./engine";
import type { CtrlSpec, GizmoMode, WidgetShape } from "./engine";

export const OVERLAY_IDS = [
  "S263", "S303", "S314", "S512", "S521", "S533", "S550", "S566",
  "S582", "S599", "S608", "S620", "S626", "S634", "S774", "S792",
] as const;

const IDS = new Set<string>(OVERLAY_IDS);

export function hasOverlayRow(id: string): boolean {
  return IDS.has(id);
}

type Info = {
  summary: string;
  details: Array<{ label: string; value: string }>;
  note?: string | undefined;
  apply?: ((project: AnimProject) => void) | undefined;
};

const result = (info: Info): Stage1Result => ({
  summary: info.summary,
  details: info.details,
  ...(info.apply ? { apply: info.apply } : {}),
  ...(info.note ? { note: info.note } : {}),
});

const tokensOf = (text?: string) => (text ?? "").trim().split(/[\s;,]+/).filter(Boolean);
const noCharacter = (): Stage1Result => result({ summary: "No character selected. Pick a character first.", details: [] });
const badCharacter = (name: string): Stage1Result => result({ summary: `No character named “${name}”.`, details: [] });

function sprayStats(project: AnimProject) {
  const lines = buildViewportOverlay(project);
  return { lines: lines.lines.length, vertices: lines.lines.reduce((sum, line) => sum + line.points.length, 0) };
}

function firstShot(project: AnimProject): AnimShot | null {
  return project.scenes.flatMap((scene) => scene.shots)[0] ?? null;
}

function channelsOf(shot: AnimShot): Array<{ layerId: string; layerName: string; props: LayerProp[] }> {
  return shot.layers.map((layer) => ({
    layerId: layer.id,
    layerName: layer.name,
    props: [...new Set(layer.keyframes.map((key) => key.prop))],
  }));
}

const LAYER_PROPS: LayerProp[] = ["x", "y", "rotation", "scale", "opacity"];

/* ── profiler rows ──────────────────────────────────────────────────── */

function profilerInfo(project: AnimProject, characterArg: string | undefined): Stage1Result {
  const character = pickCharacter(project, characterArg);
  if (!character) return characterArg ? badCharacter(characterArg) : noCharacter();
  const rig = rigOf(character);
  if (!rig.bones.length) return result({ summary: "No rig to profile. Create bones first.", details: [] });
  const report = perfReport(rig, project.meta.fps);
  const viewport = sprayStats(project);
  return result({
    summary: `${report.bones}-bone rig: ${report.totalMs}ms CPU per evaluation across ${report.stages.length} stage(s); frame budget ${report.budgetMs}ms at ${report.fps} fps.`,
    details: [
      ...report.stages.map((stage) => ({ label: stage.label, value: `${stage.perEvalMs}ms · ${stage.share}%` })),
      { label: "Viewport overlay", value: `${viewport.lines} line(s) · ${viewport.vertices} point(s)` },
      { label: "Not measured", value: report.unmeasured.join(", ") },
    ],
    note: `CPU evaluation stages only (${report.measured.join(", ")}); viewport draw, GPU time, draw calls and memory are not measured.`,
  });
}

/* ── handlers ───────────────────────────────────────────────────────── */

export function runOverlayRow(
  id: string,
  project: AnimProject,
  text?: string,
  characterArg?: string,
): Stage1Result | null {
  if (!IDS.has(id)) return null;
  const tokens = tokensOf(text);

  switch (id) {
    /* Real-time viewport profiler: the viewport half cannot be measured here. */
    case "S263":
    case "S512":
    case "S582":
    case "S599":
    case "S550": {
      return profilerInfo(project, characterArg);
    }

    /* Playback performance monitor: CPU sampling against the frame budget. */
    case "S774": {
      const shot = firstShot(project);
      if (!shot || !shot.layers.length) return result({ summary: "No layers on this shot to sample.", details: [] });
      const fps = project.meta.fps;
      const frames = Math.max(1, Math.round((shot.duration || 2) * fps));
      const started = typeof performance !== "undefined" ? performance.now() : Date.now();
      let samples = 0;
      let transformSamples = 0;
      for (let frame = 0; frame < frames; frame += 1) {
        const time = frame / fps;
        for (const layer of shot.layers) {
          for (const prop of LAYER_PROPS) {
            layerValueAt(layer, prop, time);
            samples += 1;
            transformSamples += 1;
          }
        }
      }
      const elapsed = Math.max(0.001, (typeof performance !== "undefined" ? performance.now() : Date.now()) - started);
      const perFrame = elapsed / frames;
      const budget = 1000 / fps;
      return result({
        summary: `Playback monitor: ${frames} frame(s) × ${shot.layers.length} layer(s) sampled in ${round(elapsed, 2)}ms (${round(perFrame, 3)}ms/frame, budget ${round(budget, 2)}ms).`,
        details: [
          { label: "Channels", value: String(transformSamples) },
          { label: "Samples", value: String(samples) },
          { label: "Headroom", value: `${round(budget - perFrame, 3)}ms` },
          { label: "Not measured", value: "viewport draw, GPU time" },
        ],
        note: "CPU keyframe sampling only; viewport draw and GPU time are not measured.",
      });
    }

    /* Sub-Planckian skeleton mesh: real octahedral geometry from the rest pose. */
    case "S303": {
      const character = pickCharacter(project, characterArg);
      if (!character) return characterArg ? badCharacter(characterArg) : noCharacter();
      const rig = rigOf(character);
      if (!rig.bones.length) return result({ summary: "Create bones before generating a skeleton mesh.", details: [] });
      const mesh = skeletonMesh(rig, 4);
      const name = "Skeleton mesh";
      return result({
        summary: `${mesh.bones}-bone skeleton mesh: ${mesh.positions.length} vertices, ${mesh.indices.length / 3} triangles at 1e-${mesh.precision} precision.`,
        details: [
          { label: "Vertices", value: String(mesh.positions.length) },
          { label: "Triangles", value: String(mesh.indices.length / 3) },
          { label: "Precision", value: `1e-${mesh.precision} units` },
        ],
        apply: (fresh) => {
          const live = pickCharacter(fresh, character.id);
          if (!live) return;
          const geometry = skeletonMesh(rigOf(live), 4);
          const scene = fresh.models3d ?? (fresh.models3d = { objects: [], grid: { size: 10, snap: 1, space: "world" }, budget: 20000 });
          const object = newObject(name, geometry, "Rig");
          object.material.color = "#8b5cf6";
          scene.objects = [...scene.objects.filter((entry) => entry.name !== name), object];
        },
        note: "Generates real octahedral skeleton geometry from the bone rest transforms; “Sub-Planckian” is the product name, not a physical claim.",
      });
    }

    /* Rig performance suite: per-stage CPU breakdown, shares and budget. */
    case "S314": {
      const character = pickCharacter(project, characterArg);
      if (!character) return characterArg ? badCharacter(characterArg) : noCharacter();
      const rig = rigOf(character);
      if (!rig.bones.length) return result({ summary: "No rig to profile. Create bones first.", details: [] });
      const report = perfReport(rig, project.meta.fps);
      const slowest = [...report.stages].sort((a, b) => b.perEvalMs - a.perEvalMs)[0];
      return result({
        summary: `Rig suite: ${report.stages.map((stage) => `${stage.label} ${stage.perEvalMs}ms`).join(" · ")}; slowest ${slowest?.label ?? "none"} at ${slowest?.share ?? 0}% of CPU time.`,
        details: [
          ...report.stages.map((stage) => ({ label: stage.label, value: `${stage.perEvalMs}ms · ${stage.share}%` })),
          { label: "Budget", value: `${report.budgetMs}ms at ${report.fps} fps` },
          { label: "Chains / weights", value: `${report.chains} / ${report.weights}` },
        ],
        note: "CPU rig evaluation stages only; viewport draw, GPU time and memory are not measured.",
      });
    }

    /* Real-time bone heatmap influence viewer: per-bone overlay on the mesh. */
    case "S521": {
      const character = pickCharacter(project, characterArg);
      if (!character) return characterArg ? badCharacter(characterArg) : noCharacter();
      const rig = rigOf(character);
      const object = pickBoundObject(project);
      if (!object) return result({ summary: "Create a mesh before viewing bone influence.", details: [] });
      if (!object.skin) {
        return result({
          summary: `${object.name} is not bound to the rig, so there are no vertex weights to colour.`,
          details: [],
          note: "Bind the mesh to the character rig first (the skinning rows do this).",
        });
      }
      const bones = heatBones(object);
      const requested = boneByName(rig, tokens[0]);
      const strongest = bones
        .map((bone) => ({ bone, heat: weightHeat(object, bone.id) }))
        .sort((a, b) => (b.heat?.peak ?? 0) - (a.heat?.peak ?? 0))[0];
      const boneId = requested?.id ?? strongest?.bone.id ?? null;
      const heat = boneId ? applyWeightHeat(object, boneId) : null;
      if (!heat) return result({ summary: "No weighted vertices for this rig.", details: [] });
      return result({
        summary: `${object.name}: ${heat.coloured}/${heat.vertices} vertices weighted, peak ${heat.peak}, mean ${heat.mean} for “${heat.boneName ?? boneId}”.`,
        details: [
          ...heat.legend.map((stop) => ({ label: stop.label, value: stop.css })),
          { label: "Unweighted", value: String(heat.unweighted) },
          { label: "Influences", value: String(heat.influences) },
        ],
        apply: (fresh) => {
          const live = pickBoundObject(fresh);
          if (!live) return;
          if (boneId) applyWeightHeat(live, boneId);
          fresh.viewport = { ...(fresh.viewport ?? {}), heatmap: { objectId: live.id, boneId, visible: true } };
        },
        note: "Writes per-vertex influence colours the 3D viewport draws; CPU-only, no GPU shader path.",
      });
    }

    /* Bone weight heatmap viewer: influence count / weight quality ramp. */
    case "S608": {
      const object = pickBoundObject(project, tokens[0]);
      if (!object) return result({ summary: "Create and bind a mesh first.", details: [] });
      if (!object.skin) {
        return result({ summary: `${object.name} has no skin weights to view.`, details: [], note: "Bind the mesh to the rig first." });
      }
      const counts = object.skin.influences.map((entries) => entries.length);
      const peakCount = counts.reduce((max, count) => Math.max(max, count), 0);
      const heat = weightHeat(object, null);
      if (!heat) return result({ summary: "No weighted vertices to show.", details: [] });
      const overFour = counts.filter((count) => count > 4).length;
      const unweighted = counts.filter((count) => count === 0).length;
      const colored = applyWeightHeat(object, null);
      return result({
        summary: `${object.name}: heatmap over ${heat.vertices} vertices — ${overFour} above four influences, ${unweighted} unweighted, peak ${peakCount}.`,
        details: [
          ...heat.legend.map((stop) => ({ label: stop.label, value: stop.css })),
          { label: "Max influences", value: String(peakCount) },
          { label: "Mean weight", value: String(colored?.mean ?? heat.mean) },
        ],
        apply: (fresh) => {
          const live = pickBoundObject(fresh, object.name);
          if (!live) return;
          applyWeightHeat(live, null);
          fresh.viewport = { ...(fresh.viewport ?? {}), heatmap: { objectId: live.id, boneId: null, visible: true } };
        },
        note: "Per-vertex weight colours drawn by the 3D viewport; numeric influence is still listed in the panel.",
      });
    }

    /* Custom rig controller shape generator (single assignment). */
    case "S533":
    case "S620": {
      const character = pickCharacter(project, characterArg);
      if (!character) return characterArg ? badCharacter(characterArg) : noCharacter();
      const rig = rigOf(character);
      if (!rig.bones.length) return result({ summary: "Create bones before shaping controllers.", details: [] });
      if (id === "S620") {
        const entries = defaultControllerShapes(rig);
        const shapes = new Set(entries.map((entry) => entry.shape));
        return result({
          summary: `Generated ${entries.length} controller shape(s) for ${rig.bones.length} bone(s) (${[...shapes].join(", ")}).`,
          details: [
            { label: "Controllers", value: String(entries.length) },
            { label: "Shapes", value: [...shapes].join(", ") },
            { label: "Radius", value: `${Math.min(...entries.map((entry) => entry.radius))}–${Math.max(...entries.map((entry) => entry.radius))}u` },
          ],
          apply: (fresh) => {
            const live = pickCharacter(fresh, character.id);
            if (!live) return;
            const liveRig = rigOf(live);
            writeControllerShapes(liveRig, defaultControllerShapes(liveRig));
            fresh.viewport = { ...(fresh.viewport ?? {}), widgets: { visible: true, radius: 0.32 } };
          },
          note: "Writes real controller geometry from bone roles; the 3D viewport draws the shapes over the rig.",
        });
      }
      const pairs = tokens
        .flatMap((token) => token.split("|"))
        .map((token) => token.split("="))
        .filter((pair) => pair.length === 2 && pair[0]!.trim());
      const assignments: Array<{ bone: RigBone; spec: CtrlSpec }> = [];
      for (const [name, spec] of pairs.length ? pairs : [["hand.L", "circle"], ["hand.R", "circle"]] as Array<[string, string]>) {
        const bone = boneByName(rig, name!);
        if (bone) assignments.push({ bone, spec: parseCtrlSpec(spec) });
      }
      if (!assignments.length) {
        return result({ summary: "No matching bones for those controller shapes.", details: [], note: "Pass bone=shape, e.g. hand.L=circle:#22d3ee." });
      }
      return result({
        summary: `${assignments.length} control shape(s) assigned: ${assignments.map((entry) => `${entry.bone.name}=${entry.spec.shape}`).join(", ")}.`,
        details: assignments.map((entry) => ({ label: entry.bone.name, value: `${entry.spec.shape} · ${entry.spec.colour}` })),
        apply: (fresh) => {
          const live = pickCharacter(fresh, character.id);
          if (!live) return;
          const liveRig = rigOf(live);
          const entries: Array<{ boneId: string; shape: WidgetShape; colour: string; radius: number }> = [];
          for (const entry of assignments) {
            const bone = boneByName(liveRig, entry.bone.name);
            if (!bone) continue;
            entries.push({ boneId: bone.id, shape: entry.spec.shape, colour: entry.spec.colour, radius: entry.spec.radius ?? Math.max(0.08, bone.length * 0.28) });
          }
          writeControllerShapes(liveRig, entries);
          fresh.viewport = { ...(fresh.viewport ?? {}), widgets: { visible: true, radius: 0.32 } };
        },
        note: "Stores the controller shape per bone and the 3D viewport draws the outline.",
      });
    }

    /* Custom rig widget UI designer: shape, colour and viewport offset. */
    case "S566": {
      const character = pickCharacter(project, characterArg);
      if (!character) return characterArg ? badCharacter(characterArg) : noCharacter();
      const rig = rigOf(character);
      if (!rig.bones.length) return result({ summary: "Create bones before designing widgets.", details: [] });
      const pairs = tokens
        .flatMap((token) => token.split("|"))
        .map((token) => token.split("="))
        .filter((pair) => pair.length === 2 && pair[0]!.trim());
      const defaults: Array<[string, string]> = pairs.length ? (pairs as Array<[string, string]>) : [["hand.L", "rect:#22d3ee"], ["hand.R", "rect:#22d3ee"]];
      const widgets = defaults
        .map(([name, spec], index) => {
          const bone = boneByName(rig, name);
          if (!bone) return null;
          const parsed = parseCtrlSpec(spec);
          return {
            boneId: bone.id,
            name: bone.name,
            spec: `${parsed.shape}:${parsed.colour}`,
            widget: { boneId: bone.id, x: index * 6, y: 0, size: round(Math.max(0.1, bone.length * 0.32), 2), label: bone.name },
          };
        })
        .filter((entry): entry is NonNullable<typeof entry> => !!entry);
      if (!widgets.length) return result({ summary: "No matching bones for those widgets.", details: [] });
      return result({
        summary: `${widgets.length} widget(s) configured: ${widgets.map((entry) => `${entry.name}=${entry.spec}`).join(", ")}.`,
        details: widgets.map((entry) => ({ label: entry.name, value: `${entry.spec} · ${entry.widget.size}u` })),
        apply: (fresh) => {
          const live = pickCharacter(fresh, character.id);
          if (!live) return;
          const liveRig = rigOf(live);
          liveRig.boneMap = { ...(liveRig.boneMap ?? {}) };
          liveRig.widgets = [...(liveRig.widgets ?? [])];
          for (const entry of widgets) {
            liveRig.boneMap[`ctrl:${entry.boneId}`] = `${entry.spec}:${entry.widget.size}`;
            liveRig.widgets = [...liveRig.widgets.filter((widget) => widget.boneId !== entry.boneId), { ...entry.widget }];
          }
          fresh.viewport = { ...(fresh.viewport ?? {}), widgets: { visible: true, radius: 0.32 } };
        },
        note: "Stores widget shape, colour and size per bone; the 3D viewport draws the widget outline at the bone.",
      });
    }

    /* 1000 FPS sub-frame motion graph: sampling and stepping at a chosen rate. */
    case "S626": {
      const shot = firstShot(project);
      if (!shot || !shot.layers.length) return result({ summary: "No layer to sample for sub-frame motion.", details: [] });
      const layer = tokens[0] ? shot.layers.find((entry) => entry.name.toLowerCase().includes(tokens[0]!.toLowerCase())) ?? shot.layers[0]! : shot.layers[0]!;
      const prop = (tokens[1] as LayerProp | undefined) && LAYER_PROPS.includes(tokens[1] as LayerProp) ? (tokens[1] as LayerProp) : "x";
      const rate = clamp(Math.round(Number(tokens[2] ?? 1000)), 24, 1000);
      const series = subframeSeries(layer, prop, rate, shot.duration || 2);
      const keys = subframeKeys(layer, project.meta.fps);
      const offGrid = keys.filter((key) => key.offGrid).length;
      return result({
        summary: `Sub-frame graph on ${layer.name}.${prop}: ${series.samples.length} sample(s) at ${series.rate} fps, range ${series.min}–${series.max}, ${offGrid} off-grid key(s).`,
        details: [
          { label: "Samples", value: String(series.samples.length) },
          { label: "Off-grid keys", value: `${offGrid} / ${keys.length}` },
          { label: "Max sub-frame delta", value: String(series.offGridError) },
          { label: "Keys", value: keys.slice(0, 4).map((key) => `${key.prop}@${key.frame}`).join(", ") || "none" },
        ],
        apply: (fresh) => {
          fresh.viewport = { ...(fresh.viewport ?? {}), subframe: { rate: series.rate } };
        },
        note: "Sub-frame keys are stored exactly and the stage steps and samples at the chosen rate (up to 1,000 fps); the curve itself is drawn at screen resolution.",
      });
    }

    /* Viewport 3D motion path: lift anchors into 3D using the layer depth. */
    case "S634": {
      const shot = firstShot(project);
      if (!shot) return result({ summary: "No shot to carry a 3D path.", details: [] });
      const path = shot.motionPath;
      if (tokens.length >= 2) {
        const depth = Number(tokens[2]);
        const point = {
          id: `mp_${Date.now().toString(36)}_${Math.round(Math.random() * 1e4)}`,
          x: clamp(Number(tokens[0]), 0, 100),
          y: clamp(Number(tokens[1]), 0, 100),
          ...(Number.isFinite(depth) && tokens[2] !== undefined ? { z: depth } : {}),
        };
        return result({
          summary: `3D path anchor ${round(point.x, 1)}, ${round(point.y, 1)}, ${round(point.z ?? 0, 2)} added; ${path.points.length + 1} anchor(s).`,
          details: [
            { label: "Anchor", value: `${round(point.x, 1)}, ${round(point.y, 1)}, ${round(point.z ?? 0, 2)}` },
            { label: "Depth", value: point.z === undefined ? "layer depth" : String(point.z) },
          ],
          apply: (fresh) => {
            const live = firstShot(fresh);
            if (!live) return;
            live.motionPath.points = [...live.motionPath.points, point];
            live.motionPath.enabled = true;
            fresh.viewport = { ...(fresh.viewport ?? {}), motionPath3d: { visible: true, span: 1 } };
          },
          note: "The viewport draws the path in 3D; depth comes from the anchor's z or the attached layer's depth.",
        });
      }
      if (!path.points.length) {
        return result({ summary: "No path anchors yet.", details: [], note: "Add anchors with x y [z], e.g. `20 60 -4`." });
      }
      const lifted = motionPath3D(shot);
      return result({
        summary: `3D motion path for ${lifted.layerName}: ${lifted.anchors} anchor(s), ${lifted.length}u long at depth ${lifted.depth}.`,
        details: [
          { label: "Anchors", value: String(lifted.anchors) },
          { label: "Length", value: `${lifted.length}u` },
          { label: "Depth", value: String(lifted.depth) },
          { label: "Attached", value: lifted.layerName },
        ],
        apply: (fresh) => {
          fresh.viewport = { ...(fresh.viewport ?? {}), motionPath3d: { visible: true, span: 1 } };
        },
        note: "Stage anchors are lifted into 3D and drawn in the 3D viewport; the 2D stage keeps its own guide.",
      });
    }

    /* 3D transform gizmo customizer: mode, size and snapping, drawn on canvas. */
    case "S792": {
      const scene = project.models3d ?? (project.models3d = { objects: [], grid: { size: 10, snap: 1, space: "world" }, budget: 20000 });
      const grid = scene.grid;
      const modeToken = tokens.find((token) => /translate|move|rotate|scale/i.test(token))?.toLowerCase();
      const mode: GizmoMode = modeToken?.startsWith("rot") ? "rotate" : modeToken?.startsWith("sca") ? "scale" : modeToken?.length ? "translate" : ((project.viewport?.gizmo?.mode ?? "translate") as GizmoMode);
      const numbers = tokens.map((token) => Number(token)).filter((value) => Number.isFinite(value));
      const size = clamp(numbers[0] ?? grid.size, 1, 100);
      const step = clamp(numbers[1] ?? grid.snap, 0, 50);
      const handles = gizmoHandles({ size, snap: step, space: grid.space }, mode);
      const sample = snapPoint({ x: size * 0.37, y: -size * 0.21, z: size * 0.13 }, step);
      return result({
        summary: `Transform gizmo: ${mode} handles on a ${round(size)}-unit grid, snap ${round(step)}; ${handles.length} handle(s) drawn.`,
        details: [
          { label: "Mode", value: mode },
          { label: "Grid", value: String(round(size)) },
          { label: "Snap", value: String(round(step)) },
          { label: "Handle points", value: String(handles.reduce((sum, handle) => sum + handle.points.length, 0)) },
          { label: "Snapped sample", value: `${sample.x}, ${sample.y}, ${sample.z}` },
        ],
        apply: (fresh) => {
          const live = fresh.models3d ?? (fresh.models3d = { objects: [], grid: { size: 10, snap: 1, space: "world" }, budget: 20000 });
          live.grid = { ...live.grid, size: round(size), snap: round(step) };
          fresh.viewport = { ...(fresh.viewport ?? {}), gizmo: { mode, visible: true } };
        },
        note: "The 3D viewport draws the axis, ring or scale handles; snapping uses the same step as the transform tools.",
      });
    }

    default:
      return null;
  }
}

/** The honest note for each row, used by the catalogue and the harness. */
export function vzOverlayNote(id: string): string | undefined {
  switch (id) {
    case "S263":
    case "S512":
      return "CPU rig evaluation timings only; viewport rendering, draw calls and GPU time are not measured.";
    case "S550":
      return "CPU FK/IK and constraint timings only; draw calls, GPU time and memory are not measured.";
    case "S582":
    case "S599":
      return "CPU rig execution stages only; viewport draw and GPU time are not measured.";
    case "S774":
      return "CPU keyframe sampling against the frame budget; viewport draw and GPU time are not measured.";
    case "S303":
      return "Generates real octahedral skeleton geometry from the bone rest transforms; “Sub-Planckian” is the product name, not a physical claim.";
    case "S314":
      return "CPU rig evaluation stages only; viewport draw, GPU time and memory are not measured.";
    case "S521":
    case "S608":
      return "Per-vertex weight colours drawn by the 3D viewport; CPU-only, no GPU shader path.";
    case "S533":
    case "S566":
    case "S620":
      return "Controller widget shapes are stored on the rig and drawn by the 3D viewport as outlines.";
    case "S626":
      return "Sub-frame keys are stored exactly and the stage steps and samples at up to 1,000 fps; the curve editor draws at screen resolution.";
    case "S634":
      return "Path anchors carry a depth and the 3D viewport draws the lifted path; the 2D stage keeps its own motion-path guide.";
    case "S792":
      return "The 3D viewport draws the translate/rotate/scale handles and the transform tools use the same snap step.";
    default:
      return undefined;
  }
}

export { clearWeightHeat, snapValue, widgetOverlays };
export type { CharacterRigState };
