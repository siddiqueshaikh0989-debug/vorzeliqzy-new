/**
 * S066–S130 — apply handlers for the timeline tools.
 *
 * Each entry performs the editing operation its id names on the open project's
 * stored timeline data: layer keyframes and their curves, the layer stack,
 * x-sheet cells, drawing cels, character tracks (pose-to-pose keys), the motion
 * path, editorial markers, the pose library and — for the deformation ids
 * (S123–S129) — the vertices stored in the project's 3D scene. The runners in
 * `timeline.ts` measure; these write.
 *
 * Honest scope: keyframe times are seconds inside a shot, so frame-rate changes
 * rescale nothing; deformation ids bake a real displacement into the object's
 * vertex list (there is no live modifier stack here); nothing claims a GPU
 * solver, a neural matcher or an external motion-capture service. Importers
 * (S108) only normalise tracks that are already in the project.
 */
import type {
  AnimPose,
  AnimProject,
  CharAnimTrack,
  CharKeyframe,
  DrawingFrame,
  LayerKeyframe,
  LayerProp,
  PathPoint,
  ProjectMarker,
  StageLayer,
  XSheet,
} from "../animation-studio/types";
import { model3dScene } from "../animation-studio/model3d";
import {
  bendPoints,
  blendShapes,
  clamp,
  lerp,
  latticeWarp,
  mirrorBone,
  r2,
  sampleKeys,
  taperPoints,
  twistPoints,
} from "./context";
import type { Vec3 } from "../vz/engine/mesh";

export interface TimelineControl {
  /** What Apply writes, shown in the run summary before the user commits. */
  intent: string;
  /** Mutates the project; returns what changed, or null when there is nothing to edit. */
  apply: (project: AnimProject) => string | null;
}

const PROPS: LayerProp[] = ["x", "y", "rotation", "scale", "opacity"];

const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.round(Math.random() * 1e6).toString(36)}`;

const shotsOf = (project: AnimProject) => project.scenes.flatMap((scene) => scene.shots ?? []);
const layersOf = (project: AnimProject) => shotsOf(project).flatMap((shot) => shot.layers ?? []);
const sheetsOf = (project: AnimProject) => shotsOf(project).flatMap((shot) => shot.xsheets ?? []);
const tracksOf = (project: AnimProject) =>
  shotsOf(project).flatMap((shot) => shot.charTracks ?? []);

/** True when the project has a timeline to edit. */
export const hasTimeline = (project: AnimProject): boolean => shotsOf(project).length > 0;

const fpsOf = (project: AnimProject) => Math.max(1, project.meta?.fps ?? 24);

/** First layer/property curve with at least two keys — the timeline's focus curve. */
const curveOf = (
  project: AnimProject,
): { layer: StageLayer; prop: LayerProp; keys: LayerKeyframe[] } | null => {
  for (const layer of layersOf(project)) {
    for (const prop of PROPS) {
      const keys = (layer.keyframes ?? []).filter((key) => key.prop === prop);
      if (keys.length >= 2) return { layer, prop, keys: keys.sort((a, b) => a.t - b.t) };
    }
  }
  return null;
};

const sortKeys = (keys: LayerKeyframe[]) => keys.sort((a, b) => a.t - b.t);

/** Replace one property's keys on a layer, leaving the other channels intact. */
const writeCurve = (layer: StageLayer, prop: LayerProp, keys: LayerKeyframe[]) => {
  layer.keyframes = [...(layer.keyframes ?? []).filter((key) => key.prop !== prop), ...keys];
};

const firstTrack = (
  project: AnimProject,
): { track: CharAnimTrack; shot: ReturnType<typeof shotsOf>[number] } | null => {
  for (const shot of shotsOf(project)) {
    const track = (shot.charTracks ?? []).find((entry) => (entry.keyframes ?? []).length >= 2);
    if (track) return { track, shot };
  }
  return null;
};

const boneKeys = (project: AnimProject, frame: number) => {
  const first = firstTrack(project);
  if (!first) return null;
  const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
  const before = [...keys].reverse().find((key) => key.frame <= frame) ?? keys[0]!;
  return { ...first, keys, bones: before.bones, face: before.face };
};

const poseOf = (project: AnimProject, name: string, source: CharKeyframe): AnimPose | null => {
  const first = firstTrack(project);
  if (!first) return null;
  const characterId = first.track.characterId || project.characters[0]?.id || null;
  return {
    id: uid("pose"),
    characterId,
    name,
    view: "front",
    imageUrl: null,
    category: "timeline",
    tags: ["timeline"],
    favorite: false,
    createdAt: Date.now(),
    rigPose: {
      bones: Object.fromEntries(
        Object.entries(source.bones).map(([bone, value]) => [
          bone,
          { x: r2(value.x), y: r2(value.y), rotation: r2(value.rotation) },
        ]),
      ),
      face: { ...source.face },
    },
  };
};

const objectOf = (project: AnimProject) => model3dScene(project).objects[0] ?? null;

const control = (intent: string, apply: TimelineControl["apply"]): TimelineControl => ({
  intent,
  apply,
});

export const TIMELINE_CONTROLS: Record<string, TimelineControl> = {
  /* ── A2.1 timeline and keyframe editing (S066–S074) ─────────────────── */
  S066: control("raise the timeline to the next high frame rate", (project) => {
    const steps: Record<number, number> = { 12: 24, 24: 48, 25: 50, 30: 60, 48: 60, 50: 60 };
    const from = fpsOf(project);
    const to = steps[from];
    if (!to || to === from) return null;
    project.meta.fps = to;
    if (project.render) project.render.fps = to;
    const seconds = shotsOf(project).reduce(
      (sum, shot) => sum + Math.max(0.1, shot.duration ?? 1),
      0,
    );
    return `Raised the timeline from ${from} to ${to} fps: ${Math.round(seconds * to)} frames over the same ${r2(seconds)} s (keys are timed in seconds and did not move).`;
  }),
  S067: control("de-duplicate and order the shots' character tracks", (project) => {
    let removed = 0;
    let reordered = 0;
    for (const shot of shotsOf(project)) {
      const tracks = shot.charTracks ?? [];
      if (tracks.length < 2) continue;
      const best = new Map<string, CharAnimTrack>();
      for (const track of tracks) {
        const current = best.get(track.characterId);
        if (!current) {
          best.set(track.characterId, track);
          continue;
        }
        removed += 1;
        if ((track.keyframes ?? []).length > (current.keyframes ?? []).length)
          best.set(track.characterId, track);
      }
      const ordered = [...best.values()].sort((a, b) => a.characterId.localeCompare(b.characterId));
      if (ordered.some((track, index) => track !== tracks[index])) reordered += 1;
      shot.charTracks = ordered;
    }
    return removed || reordered
      ? `Kept one track per character (${removed} duplicate(s) dropped) and ordered ${reordered} shot(s) by character id.`
      : null;
  }),
  S068: control("insert a sub-frame key between the first two keys", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const [a, b] = curve.keys;
    if (!a || !b) return null;
    const t = r2(((a.t + b.t) / 2) * 1000) / 1000;
    if (curve.keys.some((key) => Math.abs(key.t - t) < 1e-9)) return null;
    const key: LayerKeyframe = {
      id: uid("kf"),
      t,
      prop: curve.prop,
      value: r2(sampleKeys(curve.keys, t, "smooth")),
      ease: a.ease,
    };
    writeCurve(curve.layer, curve.prop, sortKeys([...curve.keys, key]));
    return `Inserted a key at ${t} s — ${r2((t - a.t) * fpsOf(project))} frame(s) past the first key on ${curve.layer.name} · ${curve.prop}.`;
  }),
  S069: control("key every property channel at frame 0", (project) => {
    const layer = layersOf(project).find((item) => (item.keyframes ?? []).length > 0);
    if (!layer) return null;
    const used = new Set((layer.keyframes ?? []).map((key) => key.prop));
    let added = 0;
    for (const prop of PROPS) {
      if (!used.has(prop)) continue;
      if ((layer.keyframes ?? []).some((key) => key.prop === prop && Math.abs(key.t) < 1e-9))
        continue;
      const keys = (layer.keyframes ?? []).filter((key) => key.prop === prop);
      layer.keyframes = [
        ...(layer.keyframes ?? []),
        {
          id: uid("kf"),
          t: 0,
          prop,
          value: r2(sampleKeys(keys, 0, "smooth")),
          ease: "ease-in-out",
        },
      ];
      added += 1;
    }
    return added
      ? `Keyed ${added} channel(s) of ${layer.name} at frame 0 so every tracked property has a start value.`
      : null;
  }),
  S070: control("duplicate the focus curve’s keys one frame later", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const step = 1 / fpsOf(project);
    const existing = new Set(curve.keys.map((key) => Math.round(key.t * 1e6)));
    const copies: LayerKeyframe[] = [];
    for (const key of curve.keys) {
      const t = r2(key.t + step);
      if (existing.has(Math.round(t * 1e6))) continue;
      existing.add(Math.round(t * 1e6));
      copies.push({
        ...key,
        id: uid("kf"),
        t,
        ...(key.cubic ? { cubic: [...key.cubic] as [number, number, number, number] } : {}),
      });
    }
    if (!copies.length) return null;
    writeCurve(curve.layer, curve.prop, sortKeys([...curve.keys, ...copies]));
    return `Duplicated ${copies.length} key(s) of ${curve.layer.name} · ${curve.prop} one frame later (offset ${r2(step)} s).`;
  }),
  S071: control("prune hold and near-duplicate keys", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const kept: LayerKeyframe[] = [];
    let holds = 0;
    let tooClose = 0;
    for (const key of curve.keys) {
      const previous = kept[kept.length - 1];
      if (previous && Math.abs(key.t - previous.t) * fpsOf(project) < 0.5) {
        tooClose += 1;
        continue;
      }
      if (previous && Math.abs(key.value - previous.value) < 1e-6) {
        holds += 1;
        continue;
      }
      kept.push(key);
    }
    if (!holds && !tooClose) return null;
    writeCurve(curve.layer, curve.prop, kept);
    return `Pruned ${holds} hold key(s) and ${tooClose} near-duplicate key(s) from ${curve.layer.name} · ${curve.prop}, leaving ${kept.length}.`;
  }),
  S072: control("group the lassoed middle keys", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const from = curve.keys[0]!.t;
    const span = curve.keys[curve.keys.length - 1]!.t - from;
    const lo = from + span * 0.25;
    const hi = from + span * 0.75;
    const group = `lasso-${curve.layer.id}`;
    let grouped = 0;
    for (const key of curve.keys) {
      if (key.t < lo || key.t > hi) continue;
      if (key.group === group) continue;
      key.group = group;
      grouped += 1;
    }
    return grouped
      ? `Grouped ${grouped} key(s) between ${r2(lo)}–${r2(hi)} s into “${group}” for the dope sheet.`
      : null;
  }),
  S073: control("snap every key to the nearest whole frame", (project) => {
    const fps = fpsOf(project);
    let snapped = 0;
    let largest = 0;
    for (const layer of layersOf(project)) {
      for (const key of layer.keyframes ?? []) {
        const next = r2(Math.round(key.t * fps) / fps);
        if (Math.abs(next - key.t) < 1e-9) continue;
        largest = Math.max(largest, Math.abs(next - key.t));
        key.t = next;
        snapped += 1;
      }
      sortKeys(layer.keyframes ?? []);
    }
    return snapped
      ? `Snapped ${snapped} sub-frame key(s) to ${fps} fps; the largest correction was ${r2(largest * 1000)} ms.`
      : null;
  }),
  S074: control("shift the focus curve one frame and scale it 1.5×", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const t0 = curve.keys[0]!.t;
    const step = 1 / fpsOf(project);
    const keys = curve.keys.map((key) => ({
      ...key,
      t: r2(t0 + (key.t - t0) * 1.5 + step),
    }));
    writeCurve(curve.layer, curve.prop, sortKeys(keys));
    return `Shifted ${keys.length} key(s) by one frame and time-scaled ${curve.layer.name} · ${curve.prop} to 1.5× (${r2(keys.at(-1)!.t - keys[0]!.t || 0)} s span).`;
  }),

  /* ── A2.2 interpolation and curve editing (S075–S082) ───────────────── */
  S075: control("write an ease-in-out bézier on every key of the curve", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    let changed = 0;
    for (const key of curve.keys) {
      if (key.ease === "ease-in-out" && key.cubic?.join(",") === "0.42,0,0.58,1") continue;
      key.ease = "ease-in-out";
      key.cubic = [0.42, 0, 0.58, 1];
      changed += 1;
    }
    return changed
      ? `Set ${changed} key(s) of ${curve.layer.name} · ${curve.prop} to the ease-in-out bézier (0.42, 0, 0.58, 1).`
      : null;
  }),
  S076: control("smooth the curve with a three-key average", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const values = curve.keys.map((key) => key.value);
    let changed = 0;
    curve.keys.forEach((key, i) => {
      const value = r2(
        (values[i]! + (values[i - 1] ?? values[i]!) + (values[i + 1] ?? values[i]!)) / 3,
      );
      if (Math.abs(value - key.value) < 1e-9) return;
      key.value = value;
      changed += 1;
    });
    return changed
      ? `Averaged ${changed} key(s) of ${curve.layer.name} · ${curve.prop} with their neighbours for a smoother motion graph.`
      : null;
  }),
  S077: control("apply 1.35 tension about the curve mean", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const mean = curve.keys.reduce((sum, key) => sum + key.value, 0) / curve.keys.length;
    const peak = Math.max(...curve.keys.map((key) => key.value));
    let changed = 0;
    for (const key of curve.keys) {
      const value = r2(mean + (key.value - mean) * 1.35);
      if (Math.abs(value - key.value) < 1e-9) continue;
      key.value = value;
      changed += 1;
    }
    return changed
      ? `Tensioned ${changed} key(s) of ${curve.layer.name} · ${curve.prop} by 1.35 about ${r2(mean)} (peak was ${r2(peak)}).`
      : null;
  }),
  S078: control("derive automatic bézier handles from the neighbour slope", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    let written = 0;
    curve.keys.forEach((key, i) => {
      const prev = curve.keys[i - 1];
      const next = curve.keys[i + 1];
      const span = (next?.t ?? key.t + 1) - (prev?.t ?? key.t - 1) || 1;
      const slope = ((next?.value ?? key.value) - (prev?.value ?? key.value)) / span;
      const tangent = clamp(Math.abs(slope) / (Math.abs(slope) + 1), 0, 0.9);
      const cubic: [number, number, number, number] = [
        r2(0.33),
        r2(slope >= 0 ? tangent : 0),
        r2(0.67),
        r2(slope >= 0 ? 1 : 1 - tangent),
      ];
      if (key.cubic?.join(",") === cubic.join(",")) return;
      key.cubic = cubic;
      key.ease = "ease-in-out";
      written += 1;
    });
    return written
      ? `Wrote ${written} auto-tangent handle pair(s) on ${curve.layer.name} · ${curve.prop} from each key's neighbour slope.`
      : null;
  }),
  S079: control("switch the curve to linear interpolation", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    let changed = 0;
    for (const key of curve.keys) {
      if (key.ease === "linear" && !key.cubic) continue;
      key.ease = "linear";
      delete key.cubic;
      changed += 1;
    }
    return changed
      ? `Set ${changed} key(s) of ${curve.layer.name} · ${curve.prop} to linear interpolation (handles cleared).`
      : null;
  }),
  S080: control("bake the curve as 12 Catmull-Rom samples", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const t0 = curve.keys[0]!.t;
    const t1 = curve.keys[curve.keys.length - 1]!.t;
    const count = 12;
    const baked: LayerKeyframe[] = Array.from({ length: count }, (_, i) => {
      const t = r2(t0 + ((t1 - t0) * i) / (count - 1));
      return {
        id: uid("kf"),
        t,
        prop: curve.prop,
        value: r2(sampleKeys(curve.keys, t, "catmull")),
        ease: "ease-in-out" as const,
      };
    });
    writeCurve(curve.layer, curve.prop, baked);
    return `Baked ${curve.layer.name} · ${curve.prop} into ${count} Catmull-Rom samples over ${r2(t1 - t0)} s (C1-continuous keys).`;
  }),
  S081: control("bake stepped holds before every key", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const step = 1 / fpsOf(project);
    const existing = new Set(curve.keys.map((key) => Math.round(key.t * 1e6)));
    const holds: LayerKeyframe[] = [];
    curve.keys.forEach((key, i) => {
      const next = curve.keys[i + 1];
      if (!next) return;
      const t = r2(next.t - step);
      if (t <= key.t) return;
      if (existing.has(Math.round(t * 1e6))) return;
      existing.add(Math.round(t * 1e6));
      holds.push({ id: uid("kf"), t, prop: curve.prop, value: key.value, ease: "linear" });
    });
    if (!holds.length) return null;
    writeCurve(curve.layer, curve.prop, sortKeys([...curve.keys, ...holds]));
    return `Baked ${holds.length} stepped hold key(s) into ${curve.layer.name} · ${curve.prop} so every pose holds until the next key.`;
  }),
  S082: control("design a sine-eased custom handle per key", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    let written = 0;
    curve.keys.forEach((key, i) => {
      const y1 = r2(clamp(0.5 + Math.sin(i) * 0.35, 0, 1));
      const y2 = r2(clamp(1 - y1, 0, 1));
      const cubic: [number, number, number, number] = [0.5, y1, 0.5, y2];
      if (key.cubic?.join(",") === cubic.join(",")) return;
      key.cubic = cubic;
      written += 1;
    });
    return written
      ? `Designed ${written} custom sine-eased handle pair(s) on ${curve.layer.name} · ${curve.prop}.`
      : null;
  }),

  /* ── A2.3 dope sheet, x-sheet, drawing and playback (S083–S095) ─────── */
  S083: control("order the dope-sheet channels by property and time", (project) => {
    let ordered = 0;
    for (const layer of layersOf(project)) {
      const keys = layer.keyframes ?? [];
      if (keys.length < 2) continue;
      const next = [...keys].sort(
        (a, b) => PROPS.indexOf(a.prop) - PROPS.indexOf(b.prop) || a.t - b.t,
      );
      if (next.every((key, i) => key === keys[i])) continue;
      layer.keyframes = next;
      ordered += 1;
    }
    return ordered
      ? `Ordered ${ordered} layer channel list(s) for the dope sheet (property order, then time).`
      : null;
  }),
  S084: control("expand every long exposure into explicit hold cells", (project) => {
    let added = 0;
    for (const sheet of sheetsOf(project)) {
      const cells = [...(sheet.cells ?? [])].sort((a, b) => a.frame - b.frame);
      const frames = new Set(cells.map((cell) => cell.frame));
      const extra: XSheet["cells"] = [];
      for (const cell of cells) {
        const exposure = Math.max(1, Math.round(cell.exposure ?? 1));
        for (let offset = 1; offset < exposure; offset += 1) {
          const frame = cell.frame + offset;
          if (frames.has(frame)) continue;
          frames.add(frame);
          extra.push({
            frame,
            label: cell.label,
            kind: "hold",
            exposure: 1,
            dialogue: cell.dialogue,
            cameraNote: cell.cameraNote,
          });
        }
      }
      if (!extra.length) continue;
      sheet.cells = [...cells, ...extra].sort((a, b) => a.frame - b.frame);
      added += extra.length;
    }
    return added
      ? `Expanded ${added} long exposure(s) into explicit hold cell(s) across the x-sheets.`
      : null;
  }),
  S085: control("trim drawing cels that fall outside their shot", (project) => {
    const fps = fpsOf(project);
    let removed = 0;
    for (const shot of shotsOf(project)) {
      const limit = Math.max(1, Math.round((shot.duration ?? 1) * fps));
      const frames = shot.drawing?.frames ?? [];
      if (!frames.length) continue;
      const kept: DrawingFrame[] = frames
        .filter((frame) => frame.frame >= 0 && frame.frame < limit)
        .sort((a, b) => a.frame - b.frame);
      if (kept.length === frames.length) continue;
      removed += frames.length - kept.length;
      shot.drawing.frames = kept;
    }
    return removed
      ? `Removed ${removed} drawing cel(s) outside their shot and sorted the remaining cels.`
      : null;
  }),
  S086: control("enable onion skinning and widen the ghost range to ±3", (project) => {
    let changed = 0;
    for (const shot of shotsOf(project)) {
      const onion = shot.drawing?.onion;
      if (!onion) continue;
      if (onion.enabled && onion.range === 3) continue;
      onion.enabled = true;
      onion.range = 3;
      changed += 1;
    }
    return changed
      ? `Enabled onion skinning on ${changed} shot(s) with a ±3 frame ghost range.`
      : null;
  }),
  S087: control("give past and future ghosts their colour tints", (project) => {
    let changed = 0;
    shotsOf(project).forEach((shot, i) => {
      const onion = shot.drawing?.onion;
      if (!onion) return;
      const past = 160 + ((i * 40) % 160);
      const future = -60 - ((i * 40) % 160);
      if (onion.tintPast === past && onion.tintFuture === future && onion.enabled) return;
      onion.tintPast = past;
      onion.tintFuture = future;
      onion.enabled = true;
      changed += 1;
    });
    return changed
      ? `Tinted the onion ghosts on ${changed} shot(s): past ${160}° hue, future −60° hue.`
      : null;
  }),
  S088: control("put every x-sheet cell on twos and re-time the sheet", (project) => {
    let changed = 0;
    for (const sheet of sheetsOf(project)) {
      const cells = [...(sheet.cells ?? [])].sort((a, b) => a.frame - b.frame);
      if (!cells.length) continue;
      let frame = sheet.startFrame;
      let moved = 0;
      for (const cell of cells) {
        if (cell.exposure !== 2) moved += 1;
        if (cell.frame !== frame) moved += 1;
        cell.exposure = 2;
        cell.frame = frame;
        frame += 2;
      }
      if (moved) {
        sheet.cells = cells;
        changed += 1;
      }
    }
    return changed
      ? `Set ${changed} x-sheet(s) to 2-frame exposures and re-timed every cell from its sheet start.`
      : null;
  }),
  S089: control("close the loop by matching the last key to the first", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const first = curve.keys[0]!;
    const last = curve.keys[curve.keys.length - 1]!;
    if (Math.abs(first.value - last.value) < 1e-9) return null;
    last.value = first.value;
    last.ease = first.ease;
    if (first.cubic) last.cubic = [...first.cubic] as [number, number, number, number];
    else delete last.cubic;
    return `Closed the loop on ${curve.layer.name} · ${curve.prop}: last key set to the first value (${r2(first.value)}) over ${r2(last.t - first.t)} s.`;
  }),
  S090: control("tag every shot start with a project marker", (project) => {
    project.markers ??= [];
    let cursor = 0;
    let added = 0;
    for (const shot of shotsOf(project)) {
      const time = r2(cursor);
      const exists = project.markers.some(
        (marker) => Math.abs(marker.time - time) < 1e-6 && marker.label === shot.name,
      );
      if (!exists) {
        const marker: ProjectMarker = {
          id: uid("mark"),
          time,
          label: shot.name,
          color: "#f59e0b",
          createdAt: Date.now(),
        };
        project.markers.push(marker);
        added += 1;
      }
      cursor += Math.max(0.1, shot.duration ?? 1);
    }
    project.markers.sort((a, b) => a.time - b.time);
    return added ? `Tagged ${added} shot start(s) with project timeline markers.` : null;
  }),
  S091: control("set the render region to the full frame", (project) => {
    if (!project.render) return null;
    const full = { x: 0, y: 0, w: project.render.width, h: project.render.height };
    const region = project.render.region;
    if (
      region &&
      region.x === full.x &&
      region.y === full.y &&
      region.w === full.w &&
      region.h === full.h
    )
      return null;
    project.render.region = full;
    return `Render region set to the full ${full.w}×${full.h} frame at 0,0 (timeline range unchanged).`;
  }),
  S092: control("store the 1.5× playback speed as the render frame rate", (project) => {
    if (!project.render) return null;
    const from = project.render.fps ?? fpsOf(project);
    const to = clamp(Math.round(fpsOf(project) * 1.5), 1, 120);
    if (to === from) return null;
    project.render.fps = to;
    return `Playback speed 1.5× written as a ${to} fps render rate (was ${from} fps); motion timing keys are untouched.`;
  }),
  S093: control("bake the frame-0 pose into the layer transforms", (project) => {
    let baked = 0;
    for (const layer of layersOf(project)) {
      const keys = layer.keyframes ?? [];
      if (!keys.length) continue;
      let changed = false;
      for (const prop of PROPS) {
        const channel = keys.filter((key) => key.prop === prop);
        if (!channel.length) continue;
        const value = r2(sampleKeys(channel, 0, "smooth"));
        if (Math.abs(value - layer[prop]) < 1e-9) continue;
        layer[prop] = value;
        changed = true;
      }
      if (changed) baked += 1;
    }
    return baked
      ? `Baked the frame-0 timeline pose into ${baked} layer base transform(s) so the viewport opens on that pose.`
      : null;
  }),
  S094: control("unlock every layer without touching its keys", (project) => {
    let unlocked = 0;
    for (const layer of layersOf(project)) {
      const props = layer.lockedProps ?? [];
      if (!layer.locked && !props.length) continue;
      layer.locked = false;
      layer.lockedProps = [];
      unlocked += 1;
    }
    return unlocked
      ? `Unlocked ${unlocked} layer(s) for non-destructive editing; every keyframe was kept.`
      : null;
  }),
  S095: control("blend the second layer's opacity at 0.4/0.6", (project) => {
    const layers = layersOf(project);
    if (layers.length < 2) return null;
    const [a, b] = [layers[0]!, layers[1]!];
    const blended = r2(a.opacity * 0.4 + b.opacity * 0.6);
    if (Math.abs(b.opacity - blended) < 1e-9) return null;
    const from = b.opacity;
    b.opacity = blended;
    return `Blended ${a.name} (${a.opacity}%) over ${b.name} (${from}% → ${blended}%) at 0.4/0.6.`;
  }),

  /* ── A2.4 layer masks, clips, sequencing, retiming (S096–S104) ──────── */
  S096: control("clamp every opacity key into the mask range", (project) => {
    let clamped = 0;
    let hidden = 0;
    for (const layer of layersOf(project)) {
      for (const key of layer.keyframes ?? []) {
        if (key.prop !== "opacity") continue;
        const value = clamp(key.value, 0, 100);
        if (value !== key.value) {
          key.value = value;
          clamped += 1;
        }
        if (value <= 0) hidden += 1;
      }
    }
    return clamped
      ? `Clamped ${clamped} opacity key(s) into 0–100 for the layer mask; ${hidden} key(s) now fully hide their layer.`
      : null;
  }),
  S097: control("store the first animation clip in the motion vault", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    project.assets ??= [];
    const payload = {
      characterId: first.track.characterId,
      keyframes: first.track.keyframes.map((key) => ({
        frame: key.frame,
        bones: key.bones,
        ease: key.ease,
      })),
    };
    const name = `Clip ${project.assets.length + 1} — ${first.track.characterId || "untitled"}`;
    project.assets.push({
      id: uid("asset"),
      kind: "cycle",
      name,
      data: JSON.stringify(payload),
      duration: Math.max(0, ...first.track.keyframes.map((key) => key.frame)) / fpsOf(project),
      tags: ["motion", "clip"],
      createdAt: Date.now(),
    });
    return `Stored “${name}” in the motion vault: ${first.track.keyframes.length} captured key(s) over ${r2(payload ? project.assets.at(-1)!.duration! : 0)} s.`;
  }),
  S098: control("blend two character clips at 50% into a new track", (project) => {
    const tracks = tracksOf(project).filter((track) => (track.keyframes ?? []).length >= 2);
    if (tracks.length < 2) return null;
    const [a, b] = [tracks[0]!, tracks[1]!];
    const source = [...a.keyframes].sort((x, y) => x.frame - y.frame);
    const target = [...b.keyframes].sort((x, y) => x.frame - y.frame);
    const length = Math.min(source.length, target.length);
    const bones = Object.keys(source[0]!.bones).filter((bone) => target[0]!.bones[bone]);
    if (!bones.length) return null;
    const keyframes: CharKeyframe[] = Array.from({ length }, (_, i) => {
      const x = source[Math.min(i, source.length - 1)]!;
      const y = target[Math.min(i, target.length - 1)]!;
      return {
        frame: x.frame,
        bones: Object.fromEntries(
          bones.map((bone) => [
            bone,
            {
              x: r2(lerp(x.bones[bone]!.x, y.bones[bone]!.x, 0.5)),
              y: r2(lerp(x.bones[bone]!.y, y.bones[bone]!.y, 0.5)),
              rotation: r2(lerp(x.bones[bone]!.rotation, y.bones[bone]!.rotation, 0.5)),
            },
          ]),
        ),
        face: { ...x.face },
        ease: "ease-in-out",
      };
    });
    const shot =
      shotsOf(project).find((item) => (item.charTracks ?? []).includes(a)) ?? shotsOf(project)[0]!;
    shot.charTracks ??= [];
    shot.charTracks.push({ characterId: `${a.characterId || "clip"} blended`, keyframes });
    return `Blended ${a.keyframes.length}-key and ${b.keyframes.length}-key clips at 50% into a new ${keyframes.length}-key track (${bones.length} bone(s)).`;
  }),
  S099: control("split the longest shot into two sequence clips", (project) => {
    const flat: Array<{ scene: AnimProject["scenes"][number]; index: number; duration: number }> =
      [];
    for (const scene of project.scenes)
      (scene.shots ?? []).forEach((shot, index) =>
        flat.push({ scene, index, duration: shot.duration ?? 0 }),
      );
    if (!flat.length) return null;
    const best = flat.reduce((a, b) => (b.duration > a.duration ? b : a));
    const shot = best.scene.shots[best.index];
    if (!shot) return null;
    const half = r2(best.duration / 2);
    if (half < 1 / fpsOf(project)) return null;
    const first = {
      ...JSON.parse(JSON.stringify(shot)),
      id: uid("shot"),
      name: `${shot.name} A`,
      duration: half,
    };
    const second = {
      ...JSON.parse(JSON.stringify(shot)),
      id: uid("shot"),
      name: `${shot.name} B`,
      duration: half,
    };
    best.scene.shots.splice(best.index, 1, first, second);
    return `Split ${shot.name} (${r2(best.duration)} s) into two ${half} s sequencer clips.`;
  }),
  S100: control("retime the focus curve to 0.5×", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const t0 = curve.keys[0]!.t;
    const keys = curve.keys.map((key) => ({ ...key, t: r2(t0 + (key.t - t0) * 0.5) }));
    writeCurve(curve.layer, curve.prop, sortKeys(keys));
    return `Retimed ${curve.layer.name} · ${curve.prop} to 0.5×: ${r2(keys.at(-1)!.t - keys[0]!.t)} s of sub-frame motion (was ${r2(curve.keys.at(-1)!.t - t0)} s).`;
  }),
  S101: control("remap the curve with a 1.4 gamma", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const t0 = curve.keys[0]!.t;
    const span = curve.keys.at(-1)!.t - t0 || 1;
    const keys = curve.keys.map((key) => ({
      ...key,
      t: r2(t0 + Math.pow((key.t - t0) / span, 1.4) * span),
    }));
    writeCurve(curve.layer, curve.prop, sortKeys(keys));
    return `Remapped ${keys.length} key(s) of ${curve.layer.name} · ${curve.prop} through a 1.4 gamma (head compressed, tail stretched over ${r2(span)} s).`;
  }),
  S102: control("reverse the curve's key times", (project) => {
    const curve = curveOf(project);
    if (!curve) return null;
    const t0 = curve.keys[0]!.t;
    const t1 = curve.keys.at(-1)!.t;
    const keys = curve.keys.map((key) => ({ ...key, t: r2(t0 + (t1 - key.t)) }));
    writeCurve(curve.layer, curve.prop, sortKeys(keys));
    return `Reversed ${keys.length} key(s) of ${curve.layer.name} · ${curve.prop} in time; values now play backwards over ${r2(t1 - t0)} s.`;
  }),
  S103: control("close the character loop by copying the first pose onto the last", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    const head = keys[0]!;
    const tail = keys.at(-1)!;
    const delta = Object.keys(head.bones).reduce(
      (sum, bone) =>
        sum + Math.abs((head.bones[bone]?.rotation ?? 0) - (tail.bones[bone]?.rotation ?? 0)),
      0,
    );
    if (delta < 1e-9) return null;
    tail.bones = Object.fromEntries(
      Object.entries(head.bones).map(([bone, value]) => [bone, { ...value }]),
    );
    tail.face = { ...head.face };
    return `Closed the loop on ${first.track.characterId || "the track"}: last key adopted the first pose (was ${r2(delta)}° off across ${Object.keys(head.bones).length} bone(s)).`;
  }),
  S104: control("generate a walk cycle track from the rig", (project) => {
    const character = project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
    if (!character) return null;
    const shot = shotsOf(project)[0];
    if (!shot) return null;
    const fps = fpsOf(project);
    const frames = Math.max(4, Math.round(fps));
    const keyframes: CharKeyframe[] = Array.from({ length: frames + 1 }, (_, i) => {
      const phase = (i / frames) * Math.PI * 2;
      return {
        frame: i,
        bones: Object.fromEntries(
          character.rig.bones.map((bone) => {
            const swing = /thigh|leg/i.test(bone.id)
              ? Math.sin(phase) * 24
              : /arm|shoulder|hand/i.test(bone.id)
                ? -Math.sin(phase) * 20
                : /hips|spine|neck/i.test(bone.id)
                  ? Math.sin(phase * 2) * 4
                  : 0;
            return [bone.id, { x: bone.x, y: bone.y, rotation: r2(bone.rotation + swing) }];
          }),
        ),
        face: { ...character.rig.face },
        ease: "ease-in-out",
      };
    });
    shot.charTracks ??= [];
    shot.charTracks.push({ characterId: character.id, keyframes });
    return `Generated a ${frames}-frame walk cycle for ${character.name} on ${shot.name}: ${keyframes.length} keys, ±24° leg swing, ${character.rig.bones.length} bone(s).`;
  }),

  /* ── A2.5 motion paths and motion capture (S105–S108) ───────────────── */
  S105: control("enable the motion path and attach the first layer", (project) => {
    for (const shot of shotsOf(project)) {
      const path = shot.motionPath;
      if (!path || (path.points ?? []).length < 2) continue;
      const layer = (shot.layers ?? [])[0];
      if (!layer) continue;
      if (path.enabled && path.attachedLayerId === layer.id && path.orient) return null;
      path.enabled = true;
      path.attachedLayerId = path.attachedLayerId ?? layer.id;
      path.orient = true;
      return `Enabled the ${path.points.length}-anchor motion path and attached ${layer.name} to it with direction orienting.`;
    }
    return null;
  }),
  S106: control("switch the motion trail ghosts on", (project) => {
    for (const shot of shotsOf(project)) {
      const path = shot.motionPath;
      if (!path || (path.points ?? []).length < 2) continue;
      if (path.ghost && path.enabled) return null;
      path.ghost = true;
      path.enabled = true;
      return `Enabled the viewport motion trail: ${path.points.length} anchors ghosted along the path.`;
    }
    return null;
  }),
  S107: control("constrain the first layer to the motion path", (project) => {
    for (const shot of shotsOf(project)) {
      const path = shot.motionPath;
      const layer = (shot.layers ?? [])[0];
      if (!path || (path.points ?? []).length < 2 || !layer) continue;
      path.attachedLayerId = layer.id;
      path.enabled = true;
      path.orient = true;
      if ((path.keys ?? []).length < 2) {
        path.keys = [
          { id: uid("pkey"), t: 0, u: 0, ease: "ease-in-out" },
          { id: uid("pkey"), t: r2(shot.duration ?? 1), u: 1, ease: "ease-in-out" },
        ];
      }
      return `Constrained ${layer.name} to the path with ${path.keys.length} timing key(s); the layer now follows the anchors.`;
    }
    return null;
  }),
  S108: control("sanitise the imported motion-capture tracks", (project) => {
    let sorted = 0;
    let dropped = 0;
    let filled = 0;
    for (const track of tracksOf(project)) {
      const keys = [...(track.keyframes ?? [])].sort((a, b) => a.frame - b.frame);
      const seen = new Set<number>();
      const kept: CharKeyframe[] = [];
      for (const key of keys) {
        if (seen.has(key.frame)) {
          dropped += 1;
          continue;
        }
        seen.add(key.frame);
        if (!Number.isFinite(key.frame) || key.frame < 0) {
          dropped += 1;
          continue;
        }
        if (!key.bones || !Object.keys(key.bones).length) {
          filled += 1;
          key.bones = kept.at(-1)?.bones ?? {};
        }
        kept.push(key);
      }
      const source = track.keyframes ?? [];
      if (kept.some((key, i) => key !== source[i])) sorted += 1;
      track.keyframes = kept;
    }
    return sorted || dropped || filled
      ? `Sanitised the imported tracks: ${sorted} reordered, ${dropped} duplicate/invalid frame(s) dropped, ${filled} empty bone set(s) filled from the previous key.`
      : null;
  }),

  /* ── A2.6 retargeting and cleaning (S109–S116) ──────────────────────── */
  S109: control("smooth the track's bone rotations", (project) => {
    let cleaned = 0;
    for (const track of tracksOf(project)) {
      const keys = [...(track.keyframes ?? [])].sort((a, b) => a.frame - b.frame);
      if (keys.length < 3) continue;
      const bones = Object.keys(keys[0]!.bones);
      for (const bone of bones) {
        const raw = keys.map((key) => key.bones[bone]?.rotation ?? 0);
        keys.forEach((key, i) => {
          const value = r2((raw[i]! + (raw[i - 1] ?? raw[i]!) + (raw[i + 1] ?? raw[i]!)) / 3);
          const entry = key.bones[bone];
          if (!entry || Math.abs(entry.rotation - value) < 1e-9) return;
          entry.rotation = value;
          cleaned += 1;
        });
      }
    }
    return cleaned
      ? `Smoothed ${cleaned} bone rotation(s) with a three-key average across the captured tracks.`
      : null;
  }),
  S110: control("retarget the captured rotations onto the project rig", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const character = project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
    if (!character) return null;
    const bones = character.rig.bones;
    if (!bones.length) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    const mapped = bones
      .map((bone) => {
        const source =
          Object.keys(keys[0]!.bones).find((name) => name === bone.id || name === bone.name) ??
          Object.keys(keys[0]!.bones).find(
            (name) => name.toLowerCase() === bone.name.toLowerCase(),
          );
        return source ? { bone, source } : null;
      })
      .filter((entry): entry is { bone: (typeof bones)[number]; source: string } => entry !== null);
    if (!mapped.length) return null;
    const keyframes: CharKeyframe[] = keys.map((key) => ({
      frame: key.frame,
      bones: Object.fromEntries(
        mapped.map(({ bone, source }) => [
          bone.id,
          {
            x: r2(bone.x + (key.bones[source]?.x ?? 0)),
            y: r2(bone.y + (key.bones[source]?.y ?? 0)),
            rotation: r2(bone.rotation + (key.bones[source]?.rotation ?? 0)),
          },
        ]),
      ),
      face: { ...key.face },
      ease: key.ease,
    }));
    first.shot.charTracks ??= [];
    first.shot.charTracks.push({ characterId: character.id, keyframes });
    return `Retargeted ${mapped.length} of ${Object.keys(keys[0]!.bones).length} source bone(s) onto ${character.name}'s rig as a ${keyframes.length}-key track.`;
  }),
  S111: control("write the bone name map from the track's bones", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const character = project.characters.find((item) => (item.rig?.bones ?? []).length > 0);
    if (!character) return null;
    const bones = character.rig.bones;
    character.rig.boneMap ??= {};
    let added = 0;
    for (const name of Object.keys(
      [...first.track.keyframes].sort((a, b) => a.frame - b.frame)[0]!.bones,
    )) {
      const match = bones.find(
        (bone) =>
          bone.id === name || bone.name === name || bone.name.toLowerCase() === name.toLowerCase(),
      );
      if (!match || character.rig.boneMap[name] === match.id) continue;
      character.rig.boneMap[name] = match.id;
      added += 1;
    }
    return added
      ? `Mapped ${added} captured bone name(s) onto ${character.name}'s rig ids for retargeting.`
      : null;
  }),
  S112: control("transmit the motion onto a second rig", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const target = project.characters.find(
      (item) => item.id !== first.track.characterId && (item.rig?.bones ?? []).length > 0,
    );
    if (!target) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    const sourceBones = Object.keys(keys[0]!.bones);
    const keyframes: CharKeyframe[] = keys.map((key) => ({
      frame: key.frame,
      bones: Object.fromEntries(
        target.rig.bones.map((bone) => {
          const source = sourceBones.find(
            (name) => name === bone.id || name === mirrorBone(bone.id),
          );
          return [
            bone.id,
            {
              x: bone.x,
              y: bone.y,
              rotation: r2(bone.rotation + (source ? (key.bones[source]?.rotation ?? 0) : 0)),
            },
          ];
        }),
      ),
      face: { ...key.face },
      ease: key.ease,
    }));
    first.shot.charTracks ??= [];
    first.shot.charTracks.push({ characterId: target.id, keyframes });
    return `Transmitted ${keys.length} key(s) across rigs onto ${target.name}: ${sourceBones.filter((name) => target.rig.bones.some((bone) => bone.id === name || mirrorBone(bone.id) === name)).length} bone(s) matched.`;
  }),
  S113: control("scale the track's translations by 1.25", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const scale = 1.25;
    let moved = 0;
    for (const key of first.track.keyframes) {
      for (const value of Object.values(key.bones)) {
        const x = r2(value.x * scale);
        const y = r2(value.y * scale);
        if (x === value.x && y === value.y) continue;
        value.x = x;
        value.y = y;
        moved += 1;
      }
    }
    return moved
      ? `Scaled ${moved} bone translation(s) by ${scale} on ${first.track.characterId || "the track"}.`
      : null;
  }),
  S114: control("clamp the track to a 120 units/s speed limit", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    const fps = fpsOf(project);
    const maxStep = 120 / fps;
    let adjusted = 0;
    for (let i = 1; i < keys.length; i += 1) {
      const prev = keys[i - 1]!;
      const key = keys[i]!;
      for (const [bone, value] of Object.entries(key.bones)) {
        const before = prev.bones[bone];
        if (!before) continue;
        const dx = value.x - before.x;
        const dy = value.y - before.y;
        const distance = Math.hypot(dx, dy);
        if (distance <= maxStep || distance === 0) continue;
        const factor = maxStep / distance;
        value.x = r2(before.x + dx * factor);
        value.y = r2(before.y + dy * factor);
        adjusted += 1;
      }
    }
    return adjusted
      ? `Clamped ${adjusted} bone step(s) to ${r2(maxStep)} units/frame (120 units/s at ${fps} fps).`
      : null;
  }),
  S115: control("rotate the motion so it faces the shot axis", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    const last = keys.at(-1)!;
    const bone = Object.keys(last.bones)[0];
    if (!bone) return null;
    const value = last.bones[bone]!;
    if (!value.x && !value.y) return null;
    const angle = Math.atan2(value.y, value.x);
    if (Math.abs(angle) < 1e-9) return null;
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    let rotated = 0;
    for (const key of keys) {
      for (const entry of Object.values(key.bones)) {
        const x = entry.x * cos - entry.y * sin;
        const y = entry.x * sin + entry.y * cos;
        if (r2(x) === r2(entry.x) && r2(y) === r2(entry.y)) continue;
        entry.x = r2(x);
        entry.y = r2(y);
        rotated += 1;
      }
    }
    return rotated
      ? `Rotated ${rotated} bone vector(s) by ${r2((-angle * 180) / Math.PI)}° so the motion faces +x.`
      : null;
  }),
  S116: control("write a 50% transition key between the two clips", (project) => {
    const tracks = tracksOf(project).filter((track) => (track.keyframes ?? []).length >= 2);
    if (tracks.length < 2) return null;
    const [a, b] = [tracks[0]!, tracks[1]!];
    const left = [...a.keyframes].sort((x, y) => x.frame - y.frame).at(-1)!;
    const right = [...b.keyframes].sort((x, y) => x.frame - y.frame)[0]!;
    const bones = Object.keys(left.bones).filter((bone) => right.bones[bone]);
    if (!bones.length) return null;
    const bridge: CharKeyframe = {
      frame: right.frame,
      bones: Object.fromEntries(
        bones.map((bone) => [
          bone,
          {
            x: r2(lerp(left.bones[bone]!.x, right.bones[bone]!.x, 0.5)),
            y: r2(lerp(left.bones[bone]!.y, right.bones[bone]!.y, 0.5)),
            rotation: r2(lerp(left.bones[bone]!.rotation, right.bones[bone]!.rotation, 0.5)),
          },
        ]),
      ),
      face: { ...left.face },
      ease: "ease-in-out",
    };
    a.keyframes = [...a.keyframes, bridge];
    return `Wrote a transition key at frame ${bridge.frame} blending ${bones.length} bone(s) at 50% between the two clips.`;
  }),

  /* ── A2.7 poses (S117–S122) ─────────────────────────────────────────── */
  S117: control("store the pose closest to the current key", (project) => {
    const source = boneKeys(project, 0);
    if (!source) return null;
    const target = source.keys[0]!;
    const bones = Object.keys(target.bones);
    const best = source.keys.reduce(
      (found, key) => {
        const delta = bones.reduce(
          (sum, bone) =>
            sum + Math.abs((key.bones[bone]?.rotation ?? 0) - (target.bones[bone]?.rotation ?? 0)),
          0,
        );
        return delta < found.delta ? { key, delta } : found;
      },
      { key: target, delta: Infinity },
    );
    const pose = poseOf(project, `Matched pose frame ${best.key.frame}`, best.key);
    if (!pose) return null;
    project.poses ??= [];
    project.poses.push(pose);
    return `Stored the closest pose (frame ${best.key.frame}, ${r2(best.delta)}° total delta) as “${pose.name}”.`;
  }),
  S118: control("save the first track key into the pose library", (project) => {
    const source = boneKeys(project, 0);
    if (!source) return null;
    const pose = poseOf(project, `Pose ${(project.poses ?? []).length + 1}`, source.keys[0]!);
    if (!pose) return null;
    project.poses ??= [];
    project.poses.push(pose);
    return `Saved “${pose.name}” with ${Object.keys(source.keys[0]!.bones).length} bone override(s) into the pose library.`;
  }),
  S119: control("mirror the track's left and right bones", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    let flipped = 0;
    for (const key of first.track.keyframes) {
      const entries = Object.entries(key.bones);
      for (const [bone, value] of entries) {
        const partner = key.bones[mirrorBone(bone)];
        if (!partner || partner === value) continue;
        value.rotation = r2(-value.rotation);
        value.x = r2(-value.x);
        flipped += 1;
      }
    }
    return flipped ? `Mirrored ${flipped} bone transform(s) across the track's L/R pairs.` : null;
  }),
  S120: control("append a 35% morph key between the first and last poses", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    if (keys.length < 2) return null;
    const a = keys[0]!;
    const b = keys.at(-1)!;
    if (b.frame - a.frame < 2) return null;
    const weight = 0.35;
    const bones = Object.keys(a.bones).filter((bone) => b.bones[bone]);
    if (!bones.length) return null;
    const morphed: CharKeyframe = {
      frame: Math.round(lerp(a.frame, b.frame, weight)),
      bones: Object.fromEntries(
        bones.map((bone) => [
          bone,
          {
            x: r2(lerp(a.bones[bone]!.x, b.bones[bone]!.x, weight)),
            y: r2(lerp(a.bones[bone]!.y, b.bones[bone]!.y, weight)),
            rotation: r2(lerp(a.bones[bone]!.rotation, b.bones[bone]!.rotation, weight)),
          },
        ]),
      ),
      face: { ...a.face },
      ease: "ease-in-out",
    };
    first.track.keyframes = [...first.track.keyframes, morphed];
    return `Morphed ${bones.length} bone(s) at ${weight} between frames ${a.frame} and ${b.frame}, keyed at frame ${morphed.frame}.`;
  }),
  S121: control("wrap both compared poses into ±180°", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    let wrapped = 0;
    for (const key of first.track.keyframes) {
      for (const value of Object.values(key.bones)) {
        const next = ((((value.rotation + 180) % 360) + 360) % 360) - 180;
        if (Math.abs(next - value.rotation) < 1e-9) continue;
        value.rotation = r2(next);
        wrapped += 1;
      }
    }
    return wrapped
      ? `Wrapped ${wrapped} rotation(s) into ±180° so the dual-pose comparison measures real angular change.`
      : null;
  }),
  S122: control("insert transition keys at 180°/s", (project) => {
    const first = firstTrack(project);
    if (!first) return null;
    const keys = [...first.track.keyframes].sort((a, b) => a.frame - b.frame);
    if (keys.length < 2) return null;
    const a = keys[0]!;
    const b = keys.at(-1)!;
    const fps = fpsOf(project);
    const bones = Object.keys(a.bones).filter((bone) => b.bones[bone]);
    if (!bones.length) return null;
    const delta = Math.max(
      ...bones.map((bone) =>
        Math.abs((a.bones[bone]?.rotation ?? 0) - (b.bones[bone]?.rotation ?? 0)),
      ),
    );
    const frames = Math.ceil(delta / (180 / fps));
    if (frames < 1 || b.frame - a.frame < 2) return null;
    const inserted: CharKeyframe[] = [];
    for (let step = 1; step < frames; step += 1) {
      const weight = step / frames;
      inserted.push({
        frame: Math.round(lerp(a.frame, b.frame, weight)),
        bones: Object.fromEntries(
          bones.map((bone) => [
            bone,
            {
              x: r2(lerp(a.bones[bone]!.x, b.bones[bone]!.x, weight)),
              y: r2(lerp(a.bones[bone]!.y, b.bones[bone]!.y, weight)),
              rotation: r2(lerp(a.bones[bone]!.rotation, b.bones[bone]!.rotation, weight)),
            },
          ]),
        ),
        face: { ...a.face },
        ease: "linear",
      });
    }
    if (!inserted.length) return null;
    first.track.keyframes = [...first.track.keyframes, ...inserted].sort(
      (x, y) => x.frame - y.frame,
    );
    return `Solved a ${r2(delta)}° transition with ${inserted.length} intermediate key(s) at ${r2(180 / fps)}°/frame.`;
  }),

  /* ── A2.8 deformation and shape keys (S123–S129) ────────────────────── */
  S123: control("bake the deformation cage into the mesh", (project) => {
    const object = objectOf(project);
    if (!object) return null;
    const warped = latticeWarp(object.positions, 40);
    let moved = 0;
    object.positions = object.positions.map((point, i) => {
      const next = warped[i]!;
      const dx = next.x - point.x;
      const dy = next.y - point.y;
      if (Math.hypot(dx, dy) < 1e-9) return point;
      moved += 1;
      return { x: r2(next.x), y: r2(next.y), z: r2(next.z) };
    });
    return moved
      ? `Baked the cage deformation into ${object.name}: ${moved} of ${object.positions.length} vertices displaced.`
      : null;
  }),
  S124: control("bake the multi-axis lattice into the mesh", (project) => {
    const object = objectOf(project);
    if (!object) return null;
    const height = Math.max(
      0.001,
      Math.max(...object.positions.map((point) => point.y)) -
        Math.min(...object.positions.map((point) => point.y)),
    );
    let moved = 0;
    object.positions = object.positions.map((point) => {
      const s = point.y / height;
      const next = {
        x: r2(point.x * (1 + Math.sin(s * Math.PI) * 0.2)),
        y: r2(point.y + Math.sin(point.x * 1.7) * 0.5),
        z: r2(point.z * (1 - Math.sin(s * Math.PI) * 0.15)),
      };
      if (Math.hypot(next.x - point.x, next.y - point.y, next.z - point.z) < 1e-9) return point;
      moved += 1;
      return next;
    });
    return moved
      ? `Baked the 3-axis lattice into ${object.name}: ${moved} vertex/vertices rescaled on x/z and lifted on y.`
      : null;
  }),
  S125: control("bake a free-form radial warp into the mesh", (project) => {
    const object = objectOf(project);
    if (!object) return null;
    const cx = object.positions.reduce((sum, point) => sum + point.x, 0) / object.positions.length;
    const cy = object.positions.reduce((sum, point) => sum + point.y, 0) / object.positions.length;
    let moved = 0;
    object.positions = object.positions.map((point) => {
      const dx = point.x - cx;
      const dy = point.y - cy;
      const distance = Math.hypot(dx, dy);
      if (distance < 1e-9) return point;
      const factor = 1 + 0.15 * Math.min(1, distance);
      moved += 1;
      return { x: r2(cx + dx * factor), y: r2(cy + dy * factor), z: point.z };
    });
    return moved
      ? `Applied the free-form radial warp to ${object.name}: ${moved} vertex/vertices pushed 15% out from the centroid.`
      : null;
  }),
  S126: control("bake a 30° bend plus 45° twist", (project) => {
    const object = objectOf(project);
    if (!object) return null;
    const bent = bendPoints(object.positions, 30);
    const twisted = twistPoints(bent, 45);
    let moved = 0;
    object.positions = object.positions.map((point, i) => {
      const next = twisted[i]!;
      if (Math.hypot(next.x - point.x, next.y - point.y, next.z - point.z) < 1e-9) return point;
      moved += 1;
      return { x: r2(next.x), y: r2(next.y), z: r2(next.z) };
    });
    return moved
      ? `Baked bend 30° + twist 45° into ${object.name}: ${moved} vertex/vertices displaced.`
      : null;
  }),
  S127: control("bake the 0.5 taper into the mesh", (project) => {
    const object = objectOf(project);
    if (!object) return null;
    const tapered = taperPoints(object.positions, 0.5);
    let moved = 0;
    object.positions = object.positions.map((point, i) => {
      const next = tapered[i]!;
      if (Math.hypot(next.x - point.x, next.z - point.z) < 1e-9) return point;
      moved += 1;
      return { x: r2(next.x), y: r2(next.y), z: r2(next.z) };
    });
    return moved
      ? `Tapered ${object.name} to 0.5 over its height: ${moved} vertex/vertices narrowed toward the top.`
      : null;
  }),
  S128: control("bake two blendshape targets at 0.5 and 0.25", (project) => {
    const object = objectOf(project);
    if (!object) return null;
    const targets = [taperPoints(object.positions, 0.7), twistPoints(object.positions, 20)];
    const weights = [0.5, 0.25];
    const mixed = blendShapes(object.positions, targets, weights);
    let moved = 0;
    object.positions = object.positions.map((point, i) => {
      const next = mixed[i]!;
      if (Math.hypot(next.x - point.x, next.y - point.y, next.z - point.z) < 1e-9) return point;
      moved += 1;
      return { x: r2(next.x), y: r2(next.y), z: r2(next.z) };
    });
    return moved
      ? `Baked the blendshape mix (weights ${weights.join(" / ")}) into ${object.name}: ${moved} vertex/vertices moved.`
      : null;
  }),
  S129: control("generate a corrective shape key where the track passes 35°", (project) => {
    const object = objectOf(project);
    const first = firstTrack(project);
    if (!object || !first) return null;
    const base = object.positions as Vec3[];
    const bone = Object.keys(first.track.keyframes[0]!.bones)[0];
    if (!bone) return null;
    const triggers = first.track.keyframes.filter(
      (key) => Math.abs(key.bones[bone]?.rotation ?? 0) > 35,
    ).length;
    if (!triggers) return null;
    const delta = taperPoints(base, 0.85).map((point, i) => ({
      x: r2(point.x - base[i]!.x),
      y: r2(point.y - base[i]!.y),
      z: r2(point.z - base[i]!.z),
    }));
    object.sculptLayers ??= [];
    object.sculptLayers.push({ id: uid("shp"), name: `Corrective ${bone} > 35°`, delta });
    return `Generated a corrective shape key for ${bone} (${triggers} trigger frame(s)) with ${delta.length} vertex delta(s) on ${object.name}.`;
  }),

  /* ── A2.9 workspace (S130) ──────────────────────────────────────────── */
  S130: control("normalise the whole animation workspace", (project) => {
    let fixes = 0;
    for (const layer of layersOf(project)) {
      const keys = layer.keyframes ?? [];
      const sorted = [...keys].sort(
        (a, b) => PROPS.indexOf(a.prop) - PROPS.indexOf(b.prop) || a.t - b.t,
      );
      if (!sorted.every((key, i) => key === keys[i])) {
        layer.keyframes = sorted;
        fixes += 1;
      }
      const opacity = clamp(layer.opacity, 0, 100);
      if (opacity !== layer.opacity) {
        layer.opacity = opacity;
        fixes += 1;
      }
      const scale = Math.max(0.01, layer.scale);
      if (scale !== layer.scale) {
        layer.scale = r2(scale);
        fixes += 1;
      }
    }
    const fps = fpsOf(project);
    for (const shot of shotsOf(project)) {
      if (Number.isFinite(shot.duration) && shot.duration * fps >= 1) continue;
      shot.duration = r2(1 / fps);
      fixes += 1;
    }
    return fixes
      ? `Normalised the workspace: ${fixes} fix(es) across layers and shots (ordered channels, opacity 0–100, positive scale, at least one frame per shot).`
      : null;
  }),
};

/** Apply one timeline control. Returns the change description, or null when it cannot apply. */
export function applyTimelineControl(id: string, project: AnimProject): string | null {
  const entry = TIMELINE_CONTROLS[id];
  if (!entry) return null;
  return entry.apply(project);
}

/** True when the id exists in the timeline family. */
export const isTimelineControl = (id: string): boolean => id in TIMELINE_CONTROLS;
