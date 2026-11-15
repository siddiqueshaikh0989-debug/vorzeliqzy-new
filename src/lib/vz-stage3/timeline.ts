/**
 * Batch 3, stages 6–10 (S626–S750) — timeline, keyframe, X-sheet, layer,
 * motion-path, mocap, cycle and deformation tools.
 *
 * Everything operates on the project's real animation data: StageLayer
 * keyframes, drawing onion settings, XSheet cells, motion paths, audio cues
 * and character rig poses. Operations that need a mesh/skin solver are
 * reported as partial instead of pretending.
 */
import type {
  AnimProject, AnimShot, StageLayer, LayerProp, LayerEase, XSheetCell, MotionPath, VecShape,
} from "../animation-studio/types";
import { defaultStageLayer } from "../animation-studio/types";
import { pickCharacter, rigOf } from "../vz-stage1/run";
import type { Stage1Result } from "../vz-stage1/run";

export interface TimelineOptions { text?: string | undefined; character?: string | undefined }
type Info = { summary: string; details: Array<{ label: string; value: string }>; note?: string | undefined };
type Handler = (project: AnimProject, opts: TimelineOptions) => Stage1Result;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (value: string | undefined, fallback: number) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const round = (n: number, digits = 1) => Number(n.toFixed(digits));
const tokens = (text?: string) => (text ?? "").trim().split(/[\s,]+/).filter(Boolean);
const PROPS: LayerProp[] = ["x", "y", "rotation", "scale", "opacity"];
const propOf = (value: string | undefined): LayerProp | null => {
  const lower = (value ?? "").toLowerCase();
  return (PROPS as string[]).includes(lower) ? (lower as LayerProp) : null;
};
const fpsOf = (project: AnimProject) => (project.meta.fps > 0 ? project.meta.fps : 24);
const keyId = () => `k_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function allShots(project: AnimProject): AnimShot[] {
  return project.scenes.flatMap((scene) => scene.shots);
}

function shotOf(project: AnimProject, index = 0): AnimShot {
  const shots = allShots(project);
  const existing = shots[index] ?? shots[0];
  if (existing) return existing;
  const id = `shot_${Date.now().toString(36)}`;
  const scene = project.scenes[0];
  const shot = {
    id, name: "Shot 1", description: "", characterIds: [], environment: "", framing: "", action: "",
    notes: {}, duration: 2, stage: {}, layers: [], drawing: { frames: [], onion: { enabled: false, range: 2, opacity: 40 } },
    charTracks: [], motionPath: { enabled: false, points: [], attachedLayerId: null, orient: false, keys: [] },
    onionSkin: false, xsheets: [], productionNotes: [], markers: [],
  } as unknown as AnimShot;
  if (scene) scene.shots.push(shot);
  else project.scenes.push({ id: `scene_${id}`, name: "Scene 1", shots: [shot], notes: "", productionNotes: [] } as never);
  return shot;
}

function layerOf(project: AnimProject, shot: AnimShot, name?: string): StageLayer {
  const wanted = (name ?? "").trim();
  const found = wanted
    ? shot.layers.find((layer) => layer.name.toLowerCase() === wanted.toLowerCase()) ?? shot.layers.find((layer) => layer.name.toLowerCase().includes(wanted.toLowerCase()))
    : shot.layers[0];
  if (found) return found;
  const created = defaultStageLayer("drawing", wanted || "Body", null);
  shot.layers.push(created);
  return created;
}

function addKey(layer: StageLayer, prop: LayerProp, t: number, value: number, ease: LayerEase = "linear"): void {
  layer.keyframes.push({ id: keyId(), t: round(t, 4), prop, value, ease });
  layer.keyframes.sort((a, b) => a.t - b.t);
}

function layerKeys(layer: StageLayer, prop?: LayerProp | null) {
  return layer.keyframes.filter((key) => !prop || key.prop === prop);
}

/** Previews on a clone; `apply` performs the same mutation on the real project. */
function op(project: AnimProject, opts: TimelineOptions, run: (p: AnimProject) => Info): Stage1Result {
  const info = run(JSON.parse(JSON.stringify(project)) as AnimProject);
  const result: Stage1Result = {
    summary: info.summary,
    details: info.details,
    apply: (fresh) => { run(fresh); },
  };
  if (info.note) result.note = info.note;
  return result;
}

/* ── keyframes ─────────────────────────────────────────────────────── */

function addKeyOp(project: AnimProject, opts: TimelineOptions, prop: LayerProp, label: string): Stage1Result {
  return op(project, opts, (p) => {
    const t = tokens(opts.text);
    const layer = layerOf(p, shotOf(p), t[0] && !num(t[0], NaN) ? t[0] : undefined);
    const time = num(t[1], 0.5);
    const value = num(t[2], prop === "scale" ? 1 : prop === "opacity" ? 100 : prop === "rotation" ? 0 : 50);
    addKey(layer, prop, time, value);
    return {
      summary: `${label}: ${layer.name} ${prop} = ${round(value, 2)} at ${round(time, 2)}s (${(time * fpsOf(p)).toFixed(1)}f).`,
      details: [{ label: "Layer", value: layer.name }, { label: "Keys", value: String(layer.keyframes.length) }, { label: "Property", value: prop }],
    };
  });
}

function subframeKeyOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const t = tokens(opts.text);
    const layer = layerOf(p, shotOf(p));
    const frame = num(t[0], 6);
    const number = Math.round(frame);
    const sub = clamp(num(t[1], 0.5), 0, 0.999);
    const prop = propOf(t[2]) ?? "x";
    const time = (number + sub) / fpsOf(p);
    addKey(layer, prop, time, num(t[3], 50));
    return {
      summary: `Sub-frame key on ${layer.name}: ${prop} at frame ${number}.${Math.round(sub * 100)} (${round(time, 4)}s).`,
      details: [{ label: "Frame", value: `${number}.${Math.round(sub * 100)}` }, { label: "Seconds", value: String(round(time, 4)) }],
    };
  });
}

function moveKeysOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const t = tokens(opts.text);
    const layer = layerOf(p, shotOf(p));
    const prop = propOf(t[0]);
    const delta = num(t[1], 0.1);
    const dx = num(t[2], 0);
    const keys = layerKeys(layer, prop);
    for (const key of keys) { key.t = round(Math.max(0, key.t + delta), 4); key.value += dx; }
    layer.keyframes.sort((a, b) => a.t - b.t);
    return {
      summary: `Moved ${keys.length} keyframe(s) by ${round(delta, 2)}s${dx ? ` / value ${round(dx, 2)}` : ""}.`,
      details: [{ label: "Property", value: prop ?? "all" }, { label: "Layer", value: layer.name }],
    };
  });
}

function deleteKeysOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const t = tokens(opts.text);
    const layer = layerOf(p, shotOf(p));
    const prop = propOf(t[0]);
    const before = layer.keyframes.length;
    layer.keyframes = layer.keyframes.filter((key) => (prop ? key.prop !== prop : false));
    return {
      summary: `Removed ${before - layer.keyframes.length} keyframe(s)${prop ? ` on ${prop}` : " (all channels)"}.`,
      details: [{ label: "Remaining", value: String(layer.keyframes.length) }],
    };
  });
}

function pruneKeysOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const epsilon = num(tokens(opts.text)[0], 0.02);
    const kept: typeof layer.keyframes = [];
    let removed = 0;
    for (const key of layer.keyframes) {
      const duplicate = kept.find((entry) => entry.prop === key.prop && Math.abs(entry.t - key.t) <= epsilon);
      if (duplicate) { removed += 1; continue; }
      kept.push(key);
    }
    layer.keyframes = kept;
    return {
      summary: `Pruned ${removed} duplicate keyframe(s) within ${round(epsilon, 3)}s; ${kept.length} remain.`,
      details: [{ label: "Removed", value: String(removed) }],
    };
  });
}

function quantizeKeysOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const step = Math.max(1, Math.round(num(tokens(opts.text)[0], 2))) / fpsOf(p);
    for (const key of layer.keyframes) key.t = round(Math.round(key.t / step) * step, 4);
    layer.keyframes.sort((a, b) => a.t - b.t);
    return {
      summary: `Quantised ${layer.keyframes.length} keyframe(s) to ${Math.round(step * fpsOf(p))}-frame steps.`,
      details: [{ label: "Step", value: `${Math.round(step * fpsOf(p))}f` }],
    };
  });
}

function shiftKeysOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const offset = num(tokens(opts.text)[0], 1) / fpsOf(p);
    for (const key of layer.keyframes) key.t = round(Math.max(0, key.t + offset), 4);
    return {
      summary: `Shifted ${layer.keyframes.length} keyframe(s) by ${round(offset * fpsOf(p), 0)} frame(s).`,
      details: [{ label: "Offset", value: `${round(offset, 3)}s` }],
    };
  });
}

function easeOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const raw = (tokens(opts.text)[0] ?? "ease-in-out").toLowerCase();
    const ease: LayerEase = raw === "linear" || raw === "ease-in" || raw === "ease-out" || raw === "ease-in-out" ? raw : "ease-in-out";
    for (const key of layer.keyframes) key.ease = ease;
    return {
      summary: `Applied ${ease} to ${layer.keyframes.length} keyframe(s).`,
      details: [{ label: "Ease", value: ease }],
    };
  });
}

function tangentOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const t = tokens(opts.text);
    const cubic: [number, number, number, number] = [
      clamp(num(t[0], 0.42), 0, 1), clamp(num(t[1], 0), -2, 2), clamp(num(t[2], 0.58), 0, 1), clamp(num(t[3], 1), -2, 2),
    ];
    for (const key of layer.keyframes) key.cubic = cubic;
    return {
      summary: `Set Bézier tangents [${cubic.join(", ")}] on ${layer.keyframes.length} keyframe(s).`,
      details: [{ label: "Handles", value: cubic.join(" / ") }],
    };
  });
}

function smoothTangentsOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const keys = [...layer.keyframes].sort((a, b) => a.t - b.t);
    keys.forEach((key, index) => {
      const prev = keys[index - 1];
      const next = keys[index + 1];
      key.ease = "ease-in-out";
      const inSpan = prev ? key.t - prev.t : 0.1;
      const outSpan = next ? next.t - key.t : 0.1;
      const tension = clamp(inSpan / (inSpan + outSpan || 1), 0.1, 0.9);
      key.cubic = [round(tension, 3), 0, round(1 - tension, 3), 1];
    });
    return {
      summary: `Smoothed tangents across ${keys.length} keyframe(s) with automatic handle lengths.`,
      details: [{ label: "Keys", value: String(keys.length) }],
    };
  });
}

function retimeCurveOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const factor = clamp(num(tokens(opts.text)[0], 1.5), 0.1, 5);
    if (!layer.keyframes.length) return { summary: "No keyframes to retime.", details: [] };
    const times = layer.keyframes.map((key) => key.t);
    const pivot = (Math.min(...times) + Math.max(...times)) / 2;
    for (const key of layer.keyframes) key.t = round(Math.max(0, pivot + (key.t - pivot) * factor), 4);
    layer.keyframes.sort((a, b) => a.t - b.t);
    return {
      summary: `Retimed ${layer.keyframes.length} keyframe(s) ×${round(factor, 2)} around ${round(pivot, 2)}s.`,
      details: [{ label: "Factor", value: `×${round(factor, 2)}` }],
    };
  });
}

function dopeSheetOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const rows = shot.layers.map((layer) => {
      const byProp = PROPS.map((prop) => `${prop}:${layerKeys(layer, prop).length}`).filter((entry) => !entry.endsWith(":0"));
      return { label: layer.name, value: byProp.join(" ") || "no keys" };
    });
    const total = shot.layers.reduce((sum, layer) => sum + layer.keyframes.length, 0);
    return {
      summary: `Dope sheet: ${shot.layers.length} layer(s), ${total} keyframe(s) in “${shot.name}”.`,
      details: rows.slice(0, 10),
    };
  });
}

function channelFilterOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const prop = propOf(tokens(opts.text)[0]);
    const rows = shot.layers.flatMap((layer) => layer.keyframes.filter((key) => !prop || key.prop === prop).map((key) => ({ label: `${layer.name} · ${key.prop}`, value: `${round(key.t, 2)}s` })));
    return {
      summary: `${rows.length} channel key(s)${prop ? ` for ${prop}` : ""} across ${shot.layers.length} layer(s).`,
      details: rows.slice(0, 12),
    };
  });
}

function layerGroupOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const name = tokens(opts.text)[0] ?? "Group 1";
    layer.group = name;
    return {
      summary: `${layer.name} assigned to layer group “${name}”.`,
      details: [{ label: "Group", value: name }],
    };
  });
}

function markerOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const t = tokens(opts.text);
    const label = t[0] ?? "Marker";
    const time = num(t[1], 0);
    shot.markers = [...(shot.markers ?? []), { id: `marker_${Date.now().toString(36)}`, t: time, label }];
    return {
      summary: `Marker “${label}” at ${round(time, 2)}s (${shot.markers?.length ?? 1} total).`,
      details: shot.markers.slice(0, 10).map((marker) => ({ label: marker.label, value: `${round(marker.t, 2)}s` })),
    };
  });
}

function xsheetOp(project: AnimProject, opts: TimelineOptions, mode: "list" | "hold" | "cell" | "sync" | "timing"): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const t = tokens(opts.text);
    if (!shot.xsheets.length) {
      shot.xsheets.push({ id: `xs_${Date.now().toString(36)}`, sceneId: p.scenes[0]?.id ?? "", name: "X-Sheet A", startFrame: 0, cells: [] });
    }
    const sheet = shot.xsheets[0]!;
    if (mode === "cell") {
      const frame = Math.max(0, Math.round(num(t[0], sheet.cells.length)));
      const cell: XSheetCell = { frame, label: t[1] ?? "A1", kind: t[2] === "hold" ? "hold" : t[2] === "inbetween" ? "inbetween" : "key", exposure: Math.max(1, Math.round(num(t[3], 1))), dialogue: "", cameraNote: "" };
      sheet.cells = [...sheet.cells.filter((entry) => entry.frame !== frame), cell].sort((a, b) => a.frame - b.frame);
      return {
        summary: `X-sheet cell ${cell.label} at frame ${frame}, ${cell.exposure}-frame exposure (${cell.kind}).`,
        details: [{ label: "Cells", value: String(sheet.cells.length) }],
      };
    }
    if (mode === "hold") {
      const frames = Math.max(1, Math.round(num(t[0], 2)));
      for (const cell of sheet.cells) { cell.exposure = frames; if (cell.kind === "key") cell.kind = "hold"; }
      return {
        summary: `All ${sheet.cells.length} cell(s) set to ${frames}-frame holds.`,
        details: [{ label: "Hold", value: `${frames}f` }],
      };
    }
    if (mode === "sync") {
      const cues = p.audioCues;
      if (!cues.length) return { summary: "No audio cues to synchronise the X-sheet with.", details: [] };
      const before = sheet.cells.length;
      for (const cue of cues) {
        const frame = Math.round(cue.start * fpsOf(p));
        if (sheet.cells.some((cell) => cell.frame === frame)) continue;
        sheet.cells.push({ frame, label: cue.name.slice(0, 8), kind: "key", exposure: 1, dialogue: cue.transcript.slice(0, 40), cameraNote: "" });
      }
      sheet.cells.sort((a, b) => a.frame - b.frame);
      return {
        summary: `Synced ${sheet.cells.length - before} audio cue cell(s); ${sheet.cells.length} total in “${sheet.name}”.`,
        details: cues.slice(0, 8).map((cue) => ({ label: cue.name, value: `${round(cue.start, 2)}s` })),
      };
    }
    if (mode === "timing") {
      const start = Math.max(0, Math.round(num(t[0], sheet.startFrame)));
      sheet.startFrame = start;
      const total = sheet.cells.reduce((sum, cell) => sum + cell.exposure, 0);
      return {
        summary: `X-sheet starts at frame ${start}; ${sheet.cells.length} cell(s) expose ${total} frame(s).`,
        details: [{ label: "Start", value: String(start) }, { label: "Exposure", value: `${total}f` }],
      };
    }
    return {
      summary: `“${sheet.name}”: ${sheet.cells.length} cell(s), start frame ${sheet.startFrame}.`,
      details: sheet.cells.slice(0, 12).map((cell) => ({ label: `${cell.frame} · ${cell.label}`, value: `${cell.kind} ×${cell.exposure}` })),
    };
  });
}

function onionOp(project: AnimProject, opts: TimelineOptions, mode: "set" | "tint" | "range" | "opacity"): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const t = tokens(opts.text);
    const onion = shot.drawing.onion;
    if (mode === "tint") {
      onion.tintPast = num(t[0], 160);
      onion.tintFuture = num(t[1], -60);
      return { summary: `Onion tints: past ${round(onion.tintPast, 0)}°, future ${round(onion.tintFuture, 0)}°.`, details: [{ label: "Past", value: `${round(onion.tintPast, 0)}°` }, { label: "Future", value: `${round(onion.tintFuture, 0)}°` }] };
    }
    if (mode === "range") {
      onion.range = clamp(Math.round(num(t[0], 2)), 1, 12);
      shot.onionSkin = true;
      return { summary: `Onion range ${onion.range} frame(s), enabled.`, details: [{ label: "Range", value: `${onion.range}f` }] };
    }
    if (mode === "opacity") {
      onion.opacity = clamp(num(t[0], 40), 0, 100);
      return { summary: `Onion opacity ${round(onion.opacity, 0)}%.`, details: [{ label: "Opacity", value: `${round(onion.opacity, 0)}%` }] };
    }
    onion.enabled = true;
    shot.onionSkin = true;
    return { summary: `Onion skin enabled (${onion.range}f, ${round(onion.opacity, 0)}%).`, details: [{ label: "Range", value: `${onion.range}f` }, { label: "Opacity", value: `${round(onion.opacity, 0)}%` }] };
  });
}

function blendOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const mode = tokens(opts.text)[0] ?? "multiply";
    layer.blendMode = mode;
    return { summary: `${layer.name} blend mode → ${mode}.`, details: [{ label: "Blend", value: mode }] };
  });
}

function opacityOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const value = clamp(num(tokens(opts.text)[0], 70), 0, 100);
    layer.opacity = value;
    return { summary: `${layer.name} opacity → ${round(value, 0)}%.`, details: [{ label: "Opacity", value: `${round(value, 0)}%` }] };
  });
}

function motionPathOp(project: AnimProject, opts: TimelineOptions, mode: "point" | "key" | "target" | "trail"): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const t = tokens(opts.text);
    const path: MotionPath = shot.motionPath;
    if (mode === "point") {
      path.points.push({ x: clamp(num(t[0], 50), 0, 100), y: clamp(num(t[1], 50), 0, 100) } as never);
      path.enabled = true;
      return { summary: `Motion path now has ${path.points.length} anchor(s).`, details: path.points.slice(-5).map((point) => ({ label: "Anchor", value: `${round(point.x, 1)}, ${round(point.y, 1)}` })) };
    }
    if (mode === "key") {
      path.keys.push({ id: keyId(), t: num(t[0], 0.5), u: clamp(num(t[1], 1), 0, 1), ease: "linear" });
      return { summary: `Motion path timing key at ${round(num(t[0], 0.5), 2)}s (u=${round(num(t[1], 1), 2)}), ${path.keys.length} key(s).`, details: path.keys.slice(-5).map((key) => ({ label: `${round(key.t, 2)}s`, value: `u ${round(key.u, 2)}` })) };
    }
    if (mode === "target") {
      const layer = layerOf(p, shot);
      path.attachedLayerId = layer.id;
      path.enabled = true;
      return { summary: `Motion path targets ${layer.name}; orientation ${path.orient ? "on" : "off"}.`, details: [{ label: "Layer", value: layer.name }] };
    }
    let length = 0;
    for (let index = 1; index < path.points.length; index += 1) {
      const a = path.points[index - 1]!;
      const b = path.points[index]!;
      length += Math.hypot(b.x - a.x, b.y - a.y);
    }
    return { summary: `Motion trail: ${path.points.length} anchor(s), ${round(length, 1)}% stage length, ${path.keys.length} timing key(s).`, details: [{ label: "Anchors", value: String(path.points.length) }, { label: "Length", value: `${round(length, 1)}%` }] };
  });
}

function mocapOp(project: AnimProject, opts: TimelineOptions, mode: "import" | "smooth" | "noise" | "retarget"): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const t = tokens(opts.text);
    if (mode === "import") {
      const values = t.slice(1).map((value) => num(value, 0));
      if (values.length < 2) return { summary: "Pass at least two motion samples: import/t,value…", details: [] };
      values.forEach((value, index) => addKey(layer, "x", index / fpsOf(p), value));
      return { summary: `Imported ${values.length} motion sample(s) onto ${layer.name}.x.`, details: [{ label: "Samples", value: String(values.length) }] };
    }
    if (mode === "retarget") {
      const character = pickCharacter(p, opts.character);
      if (!character) return { summary: "No character to retarget the motion onto.", details: [] };
      const rig = rigOf(character);
      const keys = layerKeys(layer, "x");
      if (!keys.length) return { summary: "No layer keys to retarget.", details: [] };
      const rotation = keys[keys.length - 1]!.value;
      const bone = rig.bones.find((entry) => /upperarm|thigh|spine/i.test(entry.name));
      if (bone) bone.rotation = clamp(rotation, -120, 120);
      return { summary: `Retargeted the last motion sample (${round(rotation, 1)}) onto ${bone?.name ?? "no bone"}.`, details: [{ label: "Bone", value: bone?.name ?? "none" }] };
    }
    const keys = layerKeys(layer).filter((key) => key.prop === "x").sort((a, b) => a.t - b.t);
    if (keys.length < 2) return { summary: "Need at least two motion keys to clean.", details: [] };
    if (mode === "smooth") {
      const window = Math.max(1, Math.round(num(t[0], 2)));
      for (let index = 0; index < keys.length; index += 1) {
        const slice = keys.slice(Math.max(0, index - window), index + window + 1);
        keys[index]!.value = slice.reduce((sum, key) => sum + key.value, 0) / slice.length;
      }
      return { summary: `Smoothed ${keys.length} motion sample(s) with a ${window}-sample window.`, details: [{ label: "Samples", value: String(keys.length) }] };
    }
    const threshold = num(t[0], 8);
    let spikes = 0;
    for (let index = 1; index < keys.length - 1; index += 1) {
      const prev = keys[index - 1]!.value;
      const next = keys[index + 1]!.value;
      const value = keys[index]!.value;
      if (Math.abs(value - (prev + next) / 2) > threshold) { keys[index]!.value = (prev + next) / 2; spikes += 1; }
    }
    return { summary: `Removed ${spikes} spike(s) beyond ${round(threshold, 1)} units.`, details: [{ label: "Spikes", value: String(spikes) }] };
  });
}

/* ── procedural cycles ─────────────────────────────────────────────── */

type CycleKind = "walk" | "run" | "dance" | "combat" | "action" | "gait";
const CYCLES: Record<CycleKind, { bob: number; swing: number; scale: number; steps: number }> = {
  walk: { bob: 6, swing: 10, scale: 1.02, steps: 4 },
  run: { bob: 12, swing: 18, scale: 1.05, steps: 3 },
  dance: { bob: 8, swing: 22, scale: 1.08, steps: 6 },
  combat: { bob: 4, swing: 14, scale: 1.04, steps: 4 },
  action: { bob: 10, swing: 20, scale: 1.06, steps: 5 },
  gait: { bob: 5, swing: 8, scale: 1.01, steps: 4 },
};

function cycleOp(project: AnimProject, opts: TimelineOptions, kind: CycleKind): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const layer = layerOf(p, shot);
    const params = CYCLES[kind];
    const length = clamp(num(tokens(opts.text)[0], 12), 4, 96);
    const amplitude = clamp(num(tokens(opts.text)[1], 1), 0.2, 2);
    const step = length / params.steps;
    for (let index = 0; index < params.steps; index += 1) {
      const t = (index * step) / fpsOf(p);
      const phase = index % 2 === 0 ? 1 : -1;
      addKey(layer, "y", t, 60 + phase * params.bob * amplitude);
      addKey(layer, "rotation", t, phase * params.swing * amplitude);
      addKey(layer, "scale", t, params.scale);
      if (index === params.steps - 1) addKey(layer, "y", ((index + 1) * step) / fpsOf(p), 60);
    }
    return {
      summary: `${kind} cycle on ${layer.name}: ${params.steps * 3} key(s) over ${length} frames.`,
      details: [{ label: "Frames", value: String(length) }, { label: "Keys", value: String(layer.keyframes.length) }],
      note: "Procedural layer-transform cycle; character bone keys are not baked.",
    };
  });
}

/* ── poses and deformation ─────────────────────────────────────────── */

function poseCompareOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const poses = p.poses.filter((pose) => pose.rigPose);
    if (poses.length < 2) return { summary: `Need two saved rig poses; ${poses.length} stored.`, details: [] };
    const [a, b] = [poses[poses.length - 2]!.rigPose!, poses[poses.length - 1]!.rigPose!];
    const ids = new Set([...Object.keys(a.bones), ...Object.keys(b.bones)]);
    let changed = 0;
    let max = 0;
    let name = "none";
    for (const id of ids) {
      const first = a.bones[id];
      const second = b.bones[id];
      if (!first || !second) continue;
      const delta = Math.abs(second.rotation - first.rotation);
      if (delta > 0.01) changed += 1;
      if (delta > max) { max = delta; name = id; }
    }
    return { summary: `Pose diff: ${changed} bone(s) differ, max ${round(max, 1)}° (${name}).`, details: [{ label: "Compared", value: `${poses[poses.length - 2]!.name} vs ${poses[poses.length - 1]!.name}` }] };
  });
}

function poseMorphOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const character = pickCharacter(p, opts.character);
    if (!character) return { summary: "No character for pose morphing.", details: [] };
    const rig = rigOf(character);
    const poses = p.poses.filter((pose) => pose.characterId === character.id && pose.rigPose);
    if (poses.length < 2) return { summary: `Need two poses for ${character.name}; ${poses.length} stored.`, details: [] };
    const t = clamp(num(tokens(opts.text)[0], 0.5), 0, 1);
    const from = poses[poses.length - 2]!.rigPose!;
    const to = poses[poses.length - 1]!.rigPose!;
    let blended = 0;
    for (const bone of rig.bones) {
      const a = from.bones[bone.id];
      const b = to.bones[bone.id];
      if (!a || !b) continue;
      bone.rotation = a.rotation + (b.rotation - a.rotation) * t;
      bone.x = a.x + (b.x - a.x) * t;
      bone.y = a.y + (b.y - a.y) * t;
      blended += 1;
    }
    return { summary: `Morphed ${blended} bone(s) ${Math.round(t * 100)}% between the last two poses.`, details: [{ label: "Blend", value: `${Math.round(t * 100)}%` }] };
  });
}

function poseTransferOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const character = pickCharacter(p, opts.character);
    if (!character) return { summary: "No character for pose transfer.", details: [] };
    const rig = rigOf(character);
    const pose = p.poses.filter((entry) => entry.rigPose).slice(-1)[0];
    if (!pose?.rigPose) return { summary: "Save a pose first, then transfer it.", details: [] };
    let copied = 0;
    for (const bone of rig.bones) {
      const saved = pose.rigPose.bones[bone.id];
      if (!saved) continue;
      bone.rotation = saved.rotation;
      copied += 1;
    }
    return { summary: `Transferred “${pose.name}” onto ${character.name}: ${copied} bone(s).`, details: [{ label: "Pose", value: pose.name }] };
  });
}

/** S682/S683/S696/S697/S710/S711/S724/S725 — warp vector paths on the layer. */
function deformOp(project: AnimProject, opts: TimelineOptions, kind: "warp" | "bend" | "twist" | "stretch" | "taper" | "flare" | "lattice" | "grid"): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const amount = clamp(num(tokens(opts.text)[0], 20), -100, 100);
    const shapes: VecShape[] = layer.paths;
    let points = 0;
    for (const shape of shapes) {
      const vectors = (shape as unknown as { points?: Array<{ x: number; y: number }> }).points ?? [];
      for (const point of vectors) {
        const nx = (point.x - 50) / 50;
        const ny = (point.y - 50) / 50;
        if (kind === "bend") point.x += Math.sin(ny * Math.PI) * (amount / 10);
        else if (kind === "twist") {
          const angle = (ny * amount * Math.PI) / 180;
          point.x = 50 + nx * Math.cos(angle) * 50 - ny * Math.sin(angle) * 50;
          point.y = 50 + nx * Math.sin(angle) * 50 + ny * Math.cos(angle) * 50;
        } else if (kind === "stretch") point.y = 50 + ny * (1 + amount / 100) * 50;
        else if (kind === "taper") point.x = 50 + nx * (1 + (ny * amount) / 200) * 50;
        else if (kind === "flare") point.y = 50 + ny * (1 + (Math.abs(nx) * amount) / 200) * 50;
        else if (kind === "grid" || kind === "lattice") {
          point.x += Math.sin((ny + 1) * Math.PI) * (amount / 12);
          point.y += Math.sin((nx + 1) * Math.PI) * (amount / 12);
        } else point.y += Math.sin(nx * Math.PI * 2) * (amount / 10);
        points += 1;
      }
    }
    return {
      summary: shapes.length
        ? `${kind} deformation applied to ${shapes.length} path(s), ${points} point(s), amount ${round(amount, 0)}.`
        : `${layer.name} has no vector paths to deform; add a drawn path first.`,
      details: [{ label: "Paths", value: String(shapes.length) }, { label: "Points", value: String(points) }],
      note: shapes.length ? "Vector-path deformation; there is no raster/mesh lattice solver." : "No vector geometry on this layer.",
    };
  });
}

function vectorInbetweenOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const layer = layerOf(p, shotOf(p));
    const shapes = layer.paths;
    if (shapes.length < 2) return { summary: "Need at least two vector shapes to inbetween.", details: [], note: "Raster drawing frames cannot be inbetweened." };
    const t = clamp(num(tokens(opts.text)[0], 0.5), 0, 1);
    const a = shapes[shapes.length - 2] as unknown as { points?: Array<{ x: number; y: number }> };
    const b = shapes[shapes.length - 1] as unknown as { points?: Array<{ x: number; y: number }> };
    const pa = a.points ?? [];
    const pb = b.points ?? [];
    const count = Math.min(pa.length, pb.length);
    if (!count) return { summary: "Those shapes have no comparable points.", details: [] };
    const merged = Array.from({ length: count }, (_, index) => ({
      x: (pa[index]!.x + (pb[index]!.x - pa[index]!.x) * t),
      y: (pa[index]!.y + (pb[index]!.y - pa[index]!.y) * t),
    }));
    layer.paths = [...shapes, { ...(shapes[shapes.length - 1] as object), id: `shape_${Date.now().toString(36)}`, points: merged } as unknown as VecShape];
    return { summary: `Created an inbetween shape at ${Math.round(t * 100)}% (${count} point(s)).`, details: [{ label: "Blend", value: `${Math.round(t * 100)}%` }], note: "Vector shape inbetweening only; raster frames are not traced." };
  });
}

/* ── read-only inspection ──────────────────────────────────────────── */

function motionGraphOp(project: AnimProject, opts: TimelineOptions): Stage1Result {
  return op(project, opts, (p) => {
    const shot = shotOf(p);
    const channels = shot.layers.length * PROPS.length;
    const keys = shot.layers.reduce((sum, layer) => sum + layer.keyframes.length, 0);
    const sub = shot.layers.reduce((sum, layer) => sum + layer.keyframes.filter((key) => Math.abs(key.t * fpsOf(p) - Math.round(key.t * fpsOf(p))) > 0.001).length, 0);
    return {
      summary: `Motion graph: ${channels} channel(s), ${keys} key(s), ${sub} sub-frame key(s) at ${fpsOf(p)} fps.`,
      details: [{ label: "Channels", value: String(channels) }, { label: "Keys", value: String(keys) }],
      note: "Sub-frame times are stored exactly; the viewport still renders whole frames.",
    };
  });
}

/* ── handler table ─────────────────────────────────────────────────── */

const K = {
  addX: (p: AnimProject, o: TimelineOptions) => addKeyOp(p, o, "x", "Position key"),
  addY: (p: AnimProject, o: TimelineOptions) => addKeyOp(p, o, "y", "Position key"),
  addRot: (p: AnimProject, o: TimelineOptions) => addKeyOp(p, o, "rotation", "Rotation key"),
  addScale: (p: AnimProject, o: TimelineOptions) => addKeyOp(p, o, "scale", "Scale key"),
  addOpacity: (p: AnimProject, o: TimelineOptions) => addKeyOp(p, o, "opacity", "Opacity key"),
  sub: subframeKeyOp,
  move: moveKeysOp,
  del: deleteKeysOp,
  prune: pruneKeysOp,
  quant: quantizeKeysOp,
  shift: shiftKeysOp,
  ease: easeOp,
  tangent: tangentOp,
  smooth: smoothTangentsOp,
  retime: retimeCurveOp,
  dope: dopeSheetOp,
  filter: channelFilterOp,
  group: layerGroupOp,
  marker: markerOp,
  xsList: (p: AnimProject, o: TimelineOptions) => xsheetOp(p, o, "list"),
  xsHold: (p: AnimProject, o: TimelineOptions) => xsheetOp(p, o, "hold"),
  xsCell: (p: AnimProject, o: TimelineOptions) => xsheetOp(p, o, "cell"),
  xsSync: (p: AnimProject, o: TimelineOptions) => xsheetOp(p, o, "sync"),
  xsTiming: (p: AnimProject, o: TimelineOptions) => xsheetOp(p, o, "timing"),
  onion: (p: AnimProject, o: TimelineOptions) => onionOp(p, o, "set"),
  onionRange: (p: AnimProject, o: TimelineOptions) => onionOp(p, o, "range"),
  onionOpacity: (p: AnimProject, o: TimelineOptions) => onionOp(p, o, "opacity"),
  onionTint: (p: AnimProject, o: TimelineOptions) => onionOp(p, o, "tint"),
  blend: blendOp,
  opacity: opacityOp,
  pathPoint: (p: AnimProject, o: TimelineOptions) => motionPathOp(p, o, "point"),
  pathKey: (p: AnimProject, o: TimelineOptions) => motionPathOp(p, o, "key"),
  pathTarget: (p: AnimProject, o: TimelineOptions) => motionPathOp(p, o, "target"),
  trail: (p: AnimProject, o: TimelineOptions) => motionPathOp(p, o, "trail"),
  mocapImport: (p: AnimProject, o: TimelineOptions) => mocapOp(p, o, "import"),
  mocapSmooth: (p: AnimProject, o: TimelineOptions) => mocapOp(p, o, "smooth"),
  mocapNoise: (p: AnimProject, o: TimelineOptions) => mocapOp(p, o, "noise"),
  mocapRetarget: (p: AnimProject, o: TimelineOptions) => mocapOp(p, o, "retarget"),
  walk: (p: AnimProject, o: TimelineOptions) => cycleOp(p, o, "walk"),
  run: (p: AnimProject, o: TimelineOptions) => cycleOp(p, o, "run"),
  dance: (p: AnimProject, o: TimelineOptions) => cycleOp(p, o, "dance"),
  combat: (p: AnimProject, o: TimelineOptions) => cycleOp(p, o, "combat"),
  action: (p: AnimProject, o: TimelineOptions) => cycleOp(p, o, "action"),
  gait: (p: AnimProject, o: TimelineOptions) => cycleOp(p, o, "gait"),
  poseDiff: poseCompareOp,
  poseMorph: poseMorphOp,
  poseTransfer: poseTransferOp,
  warp: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "warp"),
  bend: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "bend"),
  twist: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "twist"),
  stretch: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "stretch"),
  taper: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "taper"),
  flare: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "flare"),
  lattice: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "lattice"),
  grid: (p: AnimProject, o: TimelineOptions) => deformOp(p, o, "grid"),
  inbetween: vectorInbetweenOp,
  graph: motionGraphOp,
} satisfies Record<string, Handler>;

export type TimelineOp = keyof typeof K;

const HANDLER_IDS: Record<string, TimelineOp> = {
  S626: "graph", S627: "tangent", S628: "dope", S629: "xsList", S630: "sub",
  S631: "onionTint", S632: "retime", S633: "blend", S634: "pathPoint", S635: "mocapSmooth",
  S636: "poseTransfer", S637: "walk", S638: "warp", S639: "bend", S640: "sub",
  S641: "tangent", S642: "group", S643: "xsCell", S644: "inbetween", S645: "onion",
  S646: "retime", S647: "opacity", S648: "trail", S649: "mocapNoise", S650: "poseTransfer",
  S651: "walk", S652: "lattice", S653: "bend", S654: "quant", S655: "xsTiming",
  S656: "ease", S657: "tangent", S658: "filter", S659: "xsSync", S660: "sub",
  S661: "onion", S662: "retime", S663: "opacity", S664: "trail", S665: "mocapRetarget",
  S666: "poseMorph", S667: "run", S668: "grid", S669: "twist", S670: "sub",
  S671: "tangent", S672: "prune", S673: "xsHold", S674: "inbetween", S675: "onionTint",
  S676: "retime", S677: "blend", S678: "pathTarget", S679: "mocapNoise", S680: "poseTransfer",
  S681: "action", S682: "warp", S683: "stretch", S684: "quant", S685: "tangent",
  S686: "group", S687: "xsSync", S688: "sub", S689: "onion", S690: "retime",
  S691: "opacity", S692: "trail", S693: "mocapImport", S694: "poseDiff", S695: "combat",
  S696: "lattice", S697: "taper", S698: "sub", S699: "tangent", S700: "filter",
  S701: "xsTiming", S702: "inbetween", S703: "onionRange", S704: "retime", S705: "opacity",
  S706: "pathTarget", S707: "mocapRetarget", S708: "poseMorph", S709: "gait", S710: "grid",
  S711: "twist", S712: "shift", S713: "smooth", S714: "marker", S715: "xsSync",
  S716: "inbetween", S717: "onionOpacity", S718: "retime", S719: "group", S720: "trail",
  S721: "mocapSmooth", S722: "poseTransfer", S723: "dance", S724: "lattice", S725: "twist",
  S726: "sub", S727: "tangent", S728: "prune", S729: "xsHold", S730: "inbetween",
  S731: "onionTint", S732: "retime", S733: "blend", S734: "pathPoint", S735: "mocapNoise",
  S736: "poseTransfer", S737: "action", S738: "warp", S739: "stretch", S740: "quant",
  S741: "tangent", S742: "group", S743: "xsSync", S744: "sub", S745: "onion",
  S746: "retime", S747: "opacity", S748: "trail", S749: "mocapImport", S750: "poseDiff",
};

export function hasTimelineFeature(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(HANDLER_IDS, id);
}

export function runTimelineFeature(id: string, project: AnimProject, opts: TimelineOptions = {}): Stage1Result | null {
  const key = HANDLER_IDS[id];
  if (!key) return null;
  return K[key](project, opts);
}
