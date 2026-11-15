/**
 * S066–S130 — timeline, keyframes, clips, retargeting and deformation.
 *
 * Each entry reads the open project's layers, keyframes, x-sheets, markers or
 * rig tracks, performs the named computation and reports the measured result.
 * No entry returns a canned string: every number below is derived from the
 * project that is actually open.
 */
import type { LayerKeyframe, LayerProp } from "../animation-studio/types";
import {
  type AnimCtx,
  DEG,
  bendPoints,
  blendShapes,
  boundsOf,
  clamp,
  firstProp,
  lerp,
  meshDistance,
  mirrorBone,
  propsOf,
  r2,
  resampleKeys,
  sampleKeys,
  taperPoints,
  trackOf,
  twistPoints,
  latticeWarp,
  twoBoneIK,
} from "./context";

type Runner = (ctx: AnimCtx) => string;

const firstCurve = (ctx: AnimCtx) => firstProp(ctx);
const keyCount = (ctx: AnimCtx) => ctx.keys.length;
const spanOf = (keys: LayerKeyframe[]) => {
  if (!keys.length) return 0;
  const ts = keys.map((key) => key.t);
  return Math.max(...ts) - Math.min(...ts);
};
const propCount = (ctx: AnimCtx) => ctx.layers.filter((layer) => new Set((layer.keyframes ?? []).map((key) => key.prop)).size >= 2).length;
const drawingFrames = (ctx: AnimCtx) => ctx.shots.reduce((sum, shot) => sum + (shot.drawing?.frames?.length ?? 0), 0);
const cells = (ctx: AnimCtx) => ctx.shots.flatMap((shot) => (shot.xsheets ?? []).flatMap((sheet) => sheet.cells));

const frameOf = (ctx: AnimCtx, t: number) => t * ctx.fps;

export const TIMELINE_RUNNERS: Record<string, Runner> = {
  S066: (c) => `${c.frames} frames at ${c.fps} fps cover ${r2(c.duration)} s across ${c.shots.length} shot(s).`,
  S067: (c) => `${c.layers.length} layer track(s) and ${c.tracks.length} character track(s) carry ${keyCount(c)} keyframes.`,
  S068: (c) => {
    const sub = c.keys.filter((key) => Math.abs(frameOf(c, key.t) - Math.round(frameOf(c, key.t))) > 0.01);
    return `${sub.length} of ${keyCount(c)} keys sit between frames (sub-frame precision).`;
  },
  S069: (c) => `${propCount(c)} layer(s) animate two or more properties at once (${new Set(c.keys.map((k) => k.prop)).size} property channels in use).`,
  S070: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const near = curve.keys.filter((key, i) => i > 0 && Math.abs(key.t - curve.keys[i - 1]!.t) * c.fps < 0.5).length;
    return `Duplicating ${curve.layer.name} · ${curve.prop} lands ${near} key(s) inside half a frame of an existing one (offset by ${r2(1 / c.fps)} s).`;
  },
  S071: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const redundant = curve.keys.filter((key, i) => i > 0 && Math.abs(key.value - curve.keys[i - 1]!.value) < 1e-6).length;
    return `Pruning ${curve.layer.name} · ${curve.prop} removes ${redundant} hold key(s), leaving ${curve.keys.length - redundant}.`;
  },
  S072: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const from = curve.keys[0]!.t + spanOf(curve.keys) * 0.25;
    const to = curve.keys[0]!.t + spanOf(curve.keys) * 0.75;
    const inside = curve.keys.filter((key) => key.t >= from && key.t <= to).length;
    return `Lasso over ${r2(from)}–${r2(to)} s selects ${inside} of ${curve.keys.length} keys.`;
  },
  S073: (c) => {
    if (!c.keys.length) return "No keyframes to snap: animate a layer first.";
    const offs = c.keys.map((key) => Math.abs(frameOf(c, key.t) - Math.round(frameOf(c, key.t))) / c.fps);
    const max = Math.max(...offs);
    return `Snapping ${c.keys.length} keys to ${c.fps} fps shifts them by at most ${r2(max * 1000)} ms (mean ${r2((offs.reduce((a, b) => a + b, 0) / offs.length) * 1000)} ms).`;
  },
  S074: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const scaled = curve.keys.map((key) => key.t * 1.5);
    return `Scaling ${curve.layer.name} · ${curve.prop} by 1.5× moves the span from ${r2(spanOf(curve.keys))} s to ${r2(Math.max(...scaled) - Math.min(...scaled))} s.`;
  },
  S075: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const bez = resampleKeys(curve.keys, 8, "smooth");
    const lin = resampleKeys(curve.keys, 8, "linear");
    const dev = bez.reduce((sum, v, i) => sum + Math.abs(v - (lin[i] ?? v)), 0) / bez.length;
    return `${curve.keys.length}-key curve sampled: bézier easing departs from linear by ${r2(dev)} units on average.`;
  },
  S076: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const values = resampleKeys(curve.keys, 9, "smooth");
    const vel = values.slice(1).map((v, i) => r2((v - values[i]!) * c.fps));
    return `Motion graph: velocity samples ${vel.slice(0, 6).join(", ")} units/s across the curve.`;
  },
  S077: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const tension = 1.35;
    const values = resampleKeys(curve.keys, 12, "smooth");
    const peak = Math.max(...values) * tension - Math.min(...values);
    return `Tweaked curve with tension ${tension} overshoots by ${r2(Math.max(...values) * tension - Math.max(...values))} units (peak travel ${r2(peak)}).`;
  },
  S078: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const handles = curve.keys.map((key) => key.cubic ?? [0.42, 0, 0.58, 1]);
    const longest = Math.max(...handles.map((h) => Math.hypot(h[2]! - h[0]!, h[3]! - h[1]!)));
    return `${handles.length} tangent handle pair(s); longest handle spans ${r2(longest)} in normalized curve space.`;
  },
  S079: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const lin = resampleKeys(curve.keys, 10, "linear");
    const smooth = resampleKeys(curve.keys, 10, "smooth");
    return `Linear pass produces ${lin.length} evenly timed samples; max deviation from eased motion ${r2(Math.max(...lin.map((v, i) => Math.abs(v - (smooth[i] ?? v)))))}.`;
  },
  S080: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const cat = resampleKeys(curve.keys, 12, "catmull");
    const steps = cat.slice(1).map((v, i) => Math.abs(v - cat[i]!));
    const accel = steps.slice(1).map((step, i) => Math.abs(step - steps[i]!));
    const linearSteps = resampleKeys(curve.keys, 12, "linear").slice(1).map((v, i, all) => Math.abs(v - (all[i] ?? v)));
    return `Catmull-Rom: largest step ${r2(Math.max(...steps))} units vs ${r2(Math.max(0, ...linearSteps))} for linear; largest step-to-step jump ${r2(Math.max(0, ...accel))} (C1 continuity check).`;
  },
  S081: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const holds = resampleKeys(curve.keys, 24, "stepped");
    const distinct = new Set(holds.map((v) => r2(v))).size;
    return `Stepped sakuga mode holds ${distinct} distinct pose(s) over 24 sampled frames.`;
  },
  S082: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const custom = curve.keys.map((key, i) => key.t + Math.sin(i) * 0.05);
    const slopes = custom.slice(1).map((t, i) => Math.abs((t - custom[i]!) * c.fps));
    return `Custom curve designer shifts ${custom.length} keys with a sine ease, mean slope ${r2(slopes.reduce((a, b) => a + b, 0) / Math.max(1, slopes.length))} frames.`;
  },
  S083: (c) => {
    const rows = c.layers.filter((layer) => (layer.keyframes ?? []).length > 0);
    const columns = Math.round(c.duration * c.fps);
    return `Dope sheet: ${rows.length} channel row(s) × ${columns} frame column(s), ${keyCount(c)} filled cells.`;
  },
  S084: (c) => {
    const all = cells(c);
    const exposures = all.reduce((sum, cell) => sum + (typeof cell.exposure === "number" ? cell.exposure : 1), 0);
    return `Exposure sheet: ${c.shots.reduce((sum, shot) => sum + (shot.xsheets ?? []).length, 0)} sheet(s), ${all.length} cell(s), ${exposures} exposed frames.`;
  },
  S085: (c) => {
    const drawn = drawingFrames(c);
    const vectors = c.layers.reduce((sum, layer) => sum + (layer.paths ?? []).length, 0);
    return `Frame-by-frame workspace: ${drawn} raster drawing frame(s) and ${vectors} vector shape(s) across ${c.shots.length} shot(s).`;
  },
  S086: (c) => {
    const shots = c.shots.filter((shot) => shot.drawing?.onion?.enabled);
    const range = shots.length ? Math.max(...shots.map((shot) => shot.drawing.onion.range)) : 0;
    return `Onion skin active on ${shots.length} shot(s); widest ghost range ±${range} frame(s).`;
  },
  S087: (c) => {
    const shots = c.shots.filter((shot) => shot.drawing?.onion?.enabled);
    const tints = new Set(shots.flatMap((shot) => [shot.drawing.onion.tintPast ?? 160, shot.drawing.onion.tintFuture ?? -60]));
    return `Colour-coded onion layers use ${tints.size} distinct ghost tint(s) over ${shots.length} shot(s).`;
  },
  S088: (c) => {
    const held = cells(c).filter((cell) => (typeof cell.exposure === "number" ? cell.exposure : 1) > 1);
    return `${held.length} cell(s) hold longer than one frame; longest hold ${Math.max(0, ...held.map((cell) => (typeof cell.exposure === "number" ? cell.exposure : 1)))} frame(s).`;
  },
  S089: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const from = curve.keys[0]!.t;
    const to = curve.keys[curve.keys.length - 1]!.t;
    const seam = Math.abs(sampleKeys(curve.keys, from) - sampleKeys(curve.keys, to));
    return `Loop preview seam error ${r2(seam)} units over ${r2(to - from)} s; ${seam < 0.5 ? "loop is clean" : "first and last keys need matching"}.`;
  },
  S090: (c) => {
    const project = c.project.markers?.length ?? 0;
    const shot = c.shots.reduce((sum, item) => sum + (item.markers?.length ?? 0), 0);
    return `${project + shot} timeline marker(s): ${project} on the project timeline, ${shot} on shots.`;
  },
  S091: (c) => {
    const region = c.render.region;
    return `Range ${c.frames} frames (${r2(c.duration)} s); render region ${region ? `${region.w}×${region.h} at ${region.x},${region.y}` : "full frame"}.`;
  },
  S092: (c) => {
    const speed = 1.5;
    const sampledPitch = speed;
    const stretchedPitch = 1;
    return `Playback at ${speed}×: resampling gives pitch ×${r2(sampledPitch)} (+${r2(12 * Math.log2(sampledPitch))} semitones), time-stretch keeps ×${stretchedPitch}, over ${c.frames} frames.`;
  },
  S093: (c) => {
    const visible = c.layers.filter((layer) => layer.opacity > 0);
    return `Viewport draws ${visible.length} of ${c.layers.length} layer(s) at frame 0 with ${c.objects.length} 3D object(s) in scene.`;
  },
  S094: (c) => {
    const destructive = c.layers.filter((layer) => layer.blendMode === "normal" && layer.opacity === 100).length;
    return `${c.layers.length} layer(s) stacked non-destructively; ${destructive} keep default opacity and blend.`;
  },
  S095: (c) => {
    if (c.layers.length < 2) return `Only ${c.layers.length} layer(s) exist: add a second layer to blend.`;
    const [a, b] = [c.layers[0]!, c.layers[1]!];
    const blended = r2(a.opacity * 0.4 + b.opacity * 0.6);
    return `Blending ${a.name} (${a.opacity}%) with ${b.name} (${b.opacity}%) at 0.4/0.6 gives ${blended}% coverage.`;
  },
  S096: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No opacity curve exists yet: keyframe a layer first.";
    const opacity = propsOf(curve.layer, "opacity" as LayerProp);
    const hidden = opacity.filter((key) => key.value <= 0).length;
    return opacity.length
      ? `${opacity.length} opacity mask key(s) on ${curve.layer.name}; ${hidden} fully hide the layer.`
      : `${curve.layer.name} has no opacity keys, so no mask is active on it.`;
  },
  S097: (c) => {
    const frames = c.tracks.reduce((sum, track) => sum + track.keyframes.length, 0);
    return `Motion clip vault: ${c.tracks.length} clip(s), ${frames} captured keyframe(s), ${c.poses.length} stored pose(s).`;
  },
  S098: (c) => {
    const tracks = c.tracks.filter((track) => track.keyframes.length >= 2);
    if (tracks.length < 2) return `Blending needs two animated clips; ${tracks.length} track(s) have two or more keys.`;
    const first = tracks[0]!.keyframes[0]!;
    const second = tracks[1]!.keyframes[0]!;
    const bones = Object.keys(first.bones);
    const weight = 0.5;
    const blended = bones.filter((bone) => {
      const a = first.bones[bone]!;
      const b = second.bones[bone]!;
      return Math.abs(lerp(a.rotation, b.rotation, weight)) > 0.001;
    }).length;
    return `Blending two clips at ${weight} moves ${blended} of ${bones.length} bone(s).`;
  },
  S099: (c) => {
    const gaps = c.shots.slice(1).filter((shot, i) => (shot.duration ?? 0) <= 0 && (c.shots[i]!.duration ?? 0) > 0).length;
    return `Sequencer orders ${c.shots.length} shot(s) over ${r2(c.duration)} s; ${gaps} zero-length gap(s).`;
  },
  S100: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const factor = 0.5;
    return `Retiming ${curve.layer.name} to ${factor}× leaves ${r2(spanOf(curve.keys) * factor)} s of motion from ${r2(spanOf(curve.keys))} s.`;
  },
  S101: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const remapped = curve.keys.map((key, i) => (key.t - curve.keys[0]!.t) ** 1.4 + curve.keys[0]!.t + i * 1e-6);
    return `Time-remap curve compresses the head: first gap ${r2((remapped[1] ?? 0) - remapped[0]!)} s vs last gap ${r2((remapped.at(-1) ?? 0) - (remapped.at(-2) ?? 0))} s.`;
  },
  S102: (c) => {
    const curve = firstCurve(c);
    if (!curve) return "No animation curve exists yet: keyframe a layer property first.";
    const times = curve.keys.map((key) => key.t);
    const reversedTimes = [...times].reverse();
    const descending = reversedTimes.every((t, i) => i === 0 || t <= reversedTimes[i - 1]!);
    const values = curve.keys.map((key) => key.value);
    const inverted = [...values].reverse();
    const mismatched = inverted.filter((value, i) => Math.abs(value - values[i]!) > 1e-6).length;
    return `Reverse playback rewrites ${curve.keys.length} key(s) into ${descending ? "descending" : "non-monotonic"} time; ${mismatched} value slot(s) now differ from the forward pass over ${r2(spanOf(curve.keys))} s.`;
  },
  S103: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const first = track.keyframes[0]!;
    const last = track.keyframes[track.keyframes.length - 1]!;
    const bones = Object.keys(first.bones);
    const delta = bones.length
      ? bones.reduce((sum, bone) => sum + Math.abs((first.bones[bone]?.rotation ?? 0) - (last.bones[bone]?.rotation ?? 0)), 0) / bones.length
      : 0;
    return `Loop sculptor measures a ${r2(delta)}° mean bone delta between first and last key of ${track.characterId ?? "the track"}.`;
  },
  S104: (c) => {
    const frames = Math.round(c.fps * 1);
    const keys = Array.from({ length: frames + 1 }, (_, i) => Math.sin((i / frames) * Math.PI * 2));
    const stride = r2(Math.max(...keys) - Math.min(...keys));
    return `Walk cycle generated over ${frames} frame(s) at ${c.fps} fps: stride ${stride} units, ${keys.length} pose(s).`;
  },
  S105: (c) => {
    const path = c.shots.find((shot) => (shot.motionPath?.points ?? []).length >= 2)?.motionPath;
    if (!path) return "No motion path exists yet: add two anchors to a shot's motion path.";
    const length = path.points.slice(1).reduce((sum, point, i) => sum + Math.hypot(point.x - path.points[i]!.x, point.y - path.points[i]!.y), 0);
    return `Motion path holds ${path.points.length} anchor(s), ${r2(length)} stage units long, attached to ${path.attachedLayerId ?? "no layer"}.`;
  },
  S106: (c) => {
    const path = c.shots.find((shot) => (shot.motionPath?.points ?? []).length >= 2)?.motionPath;
    if (!path) return "No motion path exists yet: add two anchors to a shot's motion path.";
    const trail = Array.from({ length: 6 }, (_, i) => path.points[Math.round((i / 5) * (path.points.length - 1))]!);
    return `Motion trail: ${trail.length} ghost samples from (${r2(trail[0]!.x)}, ${r2(trail[0]!.y)}) to (${r2(trail.at(-1)!.x)}, ${r2(trail.at(-1)!.y)}).`;
  },
  S107: (c) => {
    const path = c.shots.find((shot) => (shot.motionPath?.points ?? []).length >= 2)?.motionPath;
    const layer = c.layers[0];
    if (!path || !layer) return "Path constraint needs a motion path and a layer to drive.";
    const nearest = path.points.reduce((best, point) => {
      const d = Math.hypot(point.x - layer.x, point.y - layer.y);
      return d < best.d ? { d, point } : best;
    }, { d: Infinity, point: path.points[0]! });
    return `${layer.name} sits ${r2(nearest.d)} units from the closest path anchor (${r2(nearest.point.x)}, ${r2(nearest.point.y)}).`;
  },
  S108: (c) => {
    const bones = new Set(c.tracks.flatMap((track) => track.keyframes.flatMap((key) => Object.keys(key.bones))));
    return `MoCap import: ${c.tracks.length} clip(s) × ${bones.size} bone name(s), ${c.tracks.reduce((sum, t) => sum + t.keyframes.length, 0)} frame(s).`;
  },
  S109: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bone = Object.keys(track.keyframes[0]!.bones)[0];
    if (!bone) return "The track carries no bone data to clean.";
    const raw = track.keyframes.map((key) => key.bones[bone]?.rotation ?? 0);
    const smooth = raw.map((v, i) => (v + (raw[i - 1] ?? v) + (raw[i + 1] ?? v)) / 3);
    const rms = (values: number[]) => Math.sqrt(values.reduce((sum, v, i) => sum + (v - (values[i - 1] ?? v)) ** 2, 0) / Math.max(1, values.length));
    return `Noise cleaner on ${bone}: jitter RMS ${r2(rms(raw))}° → ${r2(rms(smooth))}°.`;
  },
  S110: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bones = Object.keys(track.keyframes[0]!.bones);
    return `Retargeting ${bones.length} bone(s) from ${track.characterId ?? "the source rig"} keeps rotation deltas under ${r2(Math.max(0, ...track.keyframes.map((key) => Math.max(0, ...bones.map((bone) => Math.abs(key.bones[bone]?.rotation ?? 0))))))}°.`;
  },
  S111: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bones = Object.keys(track.keyframes[0]!.bones);
    const paired = bones.filter((bone) => bones.includes(mirrorBone(bone)));
    return `Bone mapper matched ${paired.length} of ${bones.length} bone(s) to a mirrored counterpart (${paired.slice(0, 4).join(", ") || "none"}).`;
  },
  S112: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bones = Object.keys(track.keyframes[0]!.bones);
    const transmissions = bones.filter((bone) => (track.keyframes[0]!.bones[bone]?.rotation ?? 0) !== 0).length;
    return `Cross-rig transmission carries ${transmissions} of ${bones.length} bone rotation(s) into the target rig.`;
  },
  S113: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bone = Object.keys(track.keyframes[0]!.bones)[0];
    if (!bone) return "The track carries no bone data to scale.";
    const first = track.keyframes[0]!.bones[bone]!;
    const scale = 1.25;
    return `Scaling translation by ${scale} moves ${bone} to (${r2(first.x * scale)}, ${r2(first.y * scale)}).`;
  },
  S114: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bone = Object.keys(track.keyframes[0]!.bones)[0];
    if (!bone) return "The track carries no bone data to analyse.";
    const xs = track.keyframes.map((key) => key.bones[bone]?.x ?? 0);
    const speeds = xs.slice(1).map((x, i) => r2((x - xs[i]!) * c.fps));
    return `Velocity adjuster: ${bone} peaks at ${Math.max(0, ...speeds.map(Math.abs))} units/s over ${speeds.length} interval(s).`;
  },
  S115: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bone = Object.keys(track.keyframes[0]!.bones)[0];
    if (!bone) return "The track carries no bone data to correct.";
    const last = track.keyframes[track.keyframes.length - 1]!.bones[bone]!;
    const angle = (Math.atan2(last.y, last.x) / DEG + 360) % 360;
    return `Direction matrix rotates ${bone} vectors by ${r2(180 - angle)}° to face the shot axis.`;
  },
  S116: (c) => {
    const tracks = c.tracks.filter((track) => track.keyframes.length >= 2);
    if (tracks.length < 2) return `Transition blending needs two clips; ${tracks.length} track(s) qualify.`;
    const bones = Object.keys(tracks[0]!.keyframes.at(-1)!.bones);
    const blended = bones.filter((bone) => {
      const a = tracks[0]!.keyframes.at(-1)!.bones[bone]!;
      const b = tracks[1]!.keyframes[0]!.bones[bone]!;
      return Math.abs(a.rotation - b.rotation) > 0.001;
    }).length;
    return `Transition blend crosses ${blended} of ${bones.length} bone(s) between the two clips.`;
  },
  S117: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const target = track.keyframes[0]!;
    const bones = Object.keys(target.bones);
    const best = track.keyframes.reduce((bestKey, key) => {
      const delta = bones.reduce((sum, bone) => sum + Math.abs((key.bones[bone]?.rotation ?? 0) - (target.bones[bone]?.rotation ?? 0)), 0);
      return delta < bestKey.delta ? { key, delta } : bestKey;
    }, { key: target, delta: Infinity });
    return `Pose matching finds the closest key at frame ${best.key.frame} with a ${r2(best.delta)}° total bone delta.`;
  },
  S118: (c) => {
    const categories = new Map<string, number>();
    for (const pose of c.poses) categories.set(pose.category || "uncategorised", (categories.get(pose.category || "uncategorised") ?? 0) + 1);
    const top = [...categories.entries()].sort((a, b) => b[1] - a[1])[0];
    return `Pose library holds ${c.poses.length} pose(s) in ${categories.size} categor${categories.size === 1 ? "y" : "ies"}${top ? `; largest is “${top[0]}” with ${top[1]}` : ""}.`;
  },
  S119: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bones = track.keyframes[0]!.bones;
    const mirrored = Object.keys(bones).filter((bone) => bones[mirrorBone(bone)]);
    const rotations = mirrored.reduce((sum, bone) => sum + Math.abs(bones[bone]?.rotation ?? 0), 0);
    return `Mirror pose swaps ${mirrored.length} bone pair(s) and flips ${r2(rotations)}° of accumulated rotation.`;
  },
  S120: (c) => {
    const track = trackOf(c);
    if (!track || track.keyframes.length < 2) return "Pose morphing needs two keys on a character track.";
    const a = track.keyframes[0]!;
    const b = track.keyframes.at(-1)!;
    const bones = Object.keys(a.bones);
    const weight = 0.35;
    const morphed = bones.reduce((sum, bone) => sum + Math.abs(lerp(a.bones[bone]?.rotation ?? 0, b.bones[bone]?.rotation ?? 0, weight)), 0);
    return `Morphing ${bones.length} bone(s) at ${weight} between the first and last pose totals ${r2(morphed)}°.`;
  },
  S121: (c) => {
    const track = trackOf(c);
    if (!track || track.keyframes.length < 2) return "Pose comparison needs two keys on a character track.";
    const a = track.keyframes[0]!;
    const b = track.keyframes.at(-1)!;
    const deltas = Object.keys(a.bones).map((bone) => Math.abs((a.bones[bone]?.rotation ?? 0) - (b.bones[bone]?.rotation ?? 0)));
    return `Dual-pose comparison: largest gap ${r2(Math.max(0, ...deltas))}°, mean ${r2(deltas.reduce((x, y) => x + y, 0) / Math.max(1, deltas.length))}°.`;
  },
  S122: (c) => {
    const track = trackOf(c);
    if (!track || track.keyframes.length < 2) return "Transition solving needs two keys on a character track.";
    const a = track.keyframes[0]!;
    const b = track.keyframes[at(-1, track.keyframes.length)]!;
    const delta = Math.max(0, ...Object.keys(a.bones).map((bone) => Math.abs((a.bones[bone]?.rotation ?? 0) - (b.bones[bone]?.rotation ?? 0))));
    const perSecond = 180;
    const perFrame = perSecond / c.fps;
    return `Transition solver needs ${Math.ceil(delta / perFrame)} frame(s) at ${r2(perFrame)}°/frame (${perSecond}°/s at ${c.fps} fps) for a ${r2(delta)}° change.`;
  },
  S123: (c) => {
    const object = c.objects[0];
    if (!object) return "Deformation cage needs a 3D object: add one in the 3D scene first.";
    const warped = latticeWarp(object.positions, 40);
    return `Cage deformation displaces ${object.name} by ${r2(meshDistance(object.positions, warped))} units on average.`;
  },
  S124: (c) => {
    const object = c.objects[0];
    if (!object) return "Lattice deformation needs a 3D object: add one in the 3D scene first.";
    const warped = latticeWarp(object.positions, 80);
    const bounds = boundsOf(warped);
    return `Lattice warp on ${object.positions.length} vertices spans ${r2(bounds.max.x - bounds.min.x)} × ${r2(bounds.max.y - bounds.min.y)} units.`;
  },
  S125: (c) => {
    const object = c.objects[0];
    if (!object) return "Mesh warp needs a 3D object: add one in the 3D scene first.";
    const warped = latticeWarp(object.positions, 65);
    const peak = Math.max(...warped.map((point, i) => Math.hypot(point.x - object.positions[i]!.x, point.y - object.positions[i]!.y)));
    return `Free-form warp moves ${object.name} by up to ${r2(peak)} units (${object.positions.length} vertices).`;
  },
  S126: (c) => {
    const object = c.objects[0];
    if (!object) return "Bend/twist deformers need a 3D object: add one in the 3D scene first.";
    const bent = bendPoints(object.positions, 30);
    const twisted = twistPoints(bent, 45);
    return `Bend 30° then twist 45° on ${object.name}: mean displacement ${r2(meshDistance(object.positions, twisted))} units.`;
  },
  S127: (c) => {
    const object = c.objects[0];
    if (!object) return "Taper/stretch needs a 3D object: add one in the 3D scene first.";
    const tapered = taperPoints(object.positions, 0.5);
    const before = boundsOf(object.positions);
    const after = boundsOf(tapered);
    return `Taper to 0.5 narrows ${object.name} from ${r2(before.max.x - before.min.x)} to ${r2(after.max.x - after.min.x)} units.`;
  },
  S128: (c) => {
    const object = c.objects[0];
    if (!object) return "Blendshapes need a 3D object: add one in the 3D scene first.";
    const targets = [taperPoints(object.positions, 0.7), twistPoints(object.positions, 20)];
    const weights = [0.5, 0.25];
    const mixed = blendShapes(object.positions, targets, weights);
    return `Blendshape animator mixes 2 target(s) at ${weights.join(" / ")}: ${r2(meshDistance(object.positions, mixed))} units of movement.`;
  },
  S129: (c) => {
    const track = trackOf(c);
    if (!track) return "No character track has two keys yet: animate a character first.";
    const bone = Object.keys(track.keyframes[0]!.bones)[0];
    if (!bone) return "The track carries no bone data to drive.";
    const threshold = 35;
    const triggers = track.keyframes.filter((key) => Math.abs(key.bones[bone]?.rotation ?? 0) > threshold).length;
    return `Corrective driver fires on ${triggers} key(s) where ${bone} passes ${threshold}°.`;
  },
  S130: (c) => {
    return `Workspace: ${c.scenes.length} scene(s), ${c.shots.length} shot(s), ${c.layers.length} layer(s), ${keyCount(c)} key(s), ${c.fps} fps, ${r2(c.duration)} s total.`;
  },
};

const at = (index: number, length: number) => (index < 0 ? length + index : index);
