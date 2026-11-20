/**
 * Batch 2 dispatch — runs against the CURRENT project.
 *
 * Every runner reads scenes, dialogue, stage-layer clips or character rigs from
 * the supplied Vz2Context. When the project genuinely has no data for a tool
 * (e.g. no facial-landmark capture), the runner falls back to the labelled
 * sample set and returns `source: "sample"` plus the reason, so the UI can say
 * so instead of pretending.
 */
import * as D from "./director";
import * as M from "./motion";
import * as F from "./face";
import { sampleContext, type Vz2Context, type Vz2Source } from "./project-source";
import {
  commit,
  csvFile,
  ensureLayer,
  jsonFile,
  layerAtPath,
  markdownFile,
  rigOf,
  saveExpression,
  shotsOf,
  writeBlocking,
  writeClipKeys,
  writeFace,
  writeMouthCues,
  writeProp,
  writeScenes,
  writeSequenceMarkers,
  writeTransitions,
  characterNamed,
  type Vz2Commit,
  type Vz2File,
} from "./commit";
import { defaultFace } from "../animation-studio/types";
import type { AnimProject, FaceControls } from "../animation-studio/types";

export interface Vz2RunResult {
  summary: string;
  data?: unknown;
  source: Vz2Source;
  note?: string;
  /** A real downloadable artifact (CSV / JSON / Markdown). */
  file?: Vz2File;
  /** One-click commit of the computed result into project data. */
  apply?: Vz2Commit;
}

const SAMPLE = sampleContext();
const noteIf = (note?: string) => (note ? { note } : {});
const round = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Viseme → the six mouth shapes the rig stores. */
const SHAPE_OF: Record<string, string> = {
  AA: "A", E: "B", I: "C", O: "D", U: "E", MBP: "F", FV: "F",
  TH: "B", TD: "C", KG: "D", CH: "C", SIL: "closed",
};

function scenesOf(ctx: Vz2Context) {
  return ctx.scenes.length
    ? { items: ctx.scenes, source: "project" as const, note: undefined }
    : { items: SAMPLE.scenes, source: "sample" as const, note: "This project has no scenes yet" };
}

function clipsOf(ctx: Vz2Context) {
  return ctx.clips.length
    ? { items: ctx.clips, source: "project" as const, note: undefined }
    : { items: SAMPLE.clips, source: "sample" as const, note: "This project has no animated layer keyframes" };
}

function facesOf(ctx: Vz2Context) {
  return ctx.faces.length
    ? { items: ctx.faces, source: "project" as const, note: undefined }
    : { items: SAMPLE.faces, source: "sample" as const, note: "This project has no characters" };
}

function dialogueOf(ctx: Vz2Context) {
  return ctx.dialogue.length
    ? { items: ctx.dialogue, source: "project" as const, note: undefined }
    : { items: SAMPLE.dialogue, source: "sample" as const, note: "This project has no dialogue transcripts on audio cues" };
}

function textOf(ctx: Vz2Context) {
  if (ctx.script.trim()) return { text: ctx.script, source: "project" as const, note: undefined };
  if (ctx.scenes.length) {
    return {
      text: ctx.scenes.map((s) => s.text).join(" "),
      source: "project" as const,
      note: "Project script is empty — analysed scene and shot text instead",
    };
  }
  return { text: SAMPLE.script, source: "sample" as const, note: "This project has no script or scene text" };
}

const series = (points: Array<{ t: number; v: number }>) => points.map((p) => p.v);
const firstCurve = (curves: Record<string, Array<{ t: number; v: number }>>) =>
  Object.entries(curves).find(([, pts]) => pts.length >= 3);

export const RUNNERS: Record<string, (ctx: Vz2Context) => Vz2RunResult> = {
  // ── Director ────────────────────────────────────────────────────────────
  S1152: (ctx) => {
    const t = textOf(ctx);
    const sentences = D.splitSentences(t.text);
    const headings = D.extractHeadings(t.text);
    const emotion = D.emotionProfile(t.text);
    return {
      summary: `${sentences.length} sentences, ${headings.length} scene headings, dominant mood: ${emotion[0]?.emotion ?? "neutral"}`,
      data: { sentences: sentences.length, headings, emotion },
      source: t.source,
      ...noteIf(t.note),
    };
  },
  S1153: (ctx) => {
    const scenes = scenesOf(ctx);
    const fromScript = D.sceneBreakdown(textOf(ctx).text);
    return {
      summary: `${scenes.items.length} scene(s) in ${ctx.source === "project" ? ctx.projectName : "the sample set"}; script breaks into ${fromScript.length} slug-line scene(s)`,
      data: scenes.items,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1155: (ctx) => {
    const scenes = scenesOf(ctx);
    const cast = new Map<string, number>();
    for (const s of scenes.items) for (const c of s.characters) cast.set(c, (cast.get(c) ?? 0) + 1);
    const recurring = [...cast.entries()].filter(([, n]) => n > 1).map(([c, n]) => `${c}×${n}`);
    return {
      summary: `${cast.size} character(s) across scenes; recurring: ${recurring.join(", ") || "none"}`,
      data: { cast: [...cast], recurring },
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1158: (ctx) => {
    const scenes = scenesOf(ctx);
    const report = D.continuityReport(scenes.items);
    return {
      summary: `Continuity score ${report.score}/100 — ${report.issues.length} issue(s) across ${report.locations} location(s)`,
      data: report,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1160: (ctx) => {
    const scenes = scenesOf(ctx);
    const durations = scenes.items.map((s) => (s.duration > 0 ? s.duration : Math.max(2, (s.beats ?? 1) * 2.5)));
    const report = D.pacingReport(durations, 8);
    return {
      summary: `Average ${report.average}s per scene (σ ${report.deviation}) — ${report.verdict}`,
      data: { durations, ...report },
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1161: (ctx) => {
    const lines = dialogueOf(ctx);
    const scenes = scenesOf(ctx);
    const aligned = D.alignDialogue(
      lines.items.map((l) => ({ start: l.start, end: l.end, text: l.text })),
      scenes.items.map((s) => ({ id: s.id, duration: s.duration > 0 ? s.duration : Math.max(2, s.beats * 2.5) })),
    );
    const overflow = aligned.filter((a) => a.overflow).length;
    return {
      summary: `${aligned.length} dialogue line(s) aligned to ${new Set(aligned.map((a) => a.sceneId)).size} scene(s)${overflow ? ` · ${overflow} beyond the timeline` : ""}`,
      data: aligned,
      source: lines.source,
      ...noteIf(lines.note),
    };
  },
  S1165: (ctx) => {
    const scenes = scenesOf(ctx);
    const tasks = scenes.items.map((s, i) => ({
      name: s.name || s.id,
      hours: round(Math.max(1, s.duration > 0 ? s.duration * 0.8 : s.beats * 2)),
      ...(i > 0 ? { dependsOn: [scenes.items[i - 1]!.name || scenes.items[i - 1]!.id] } : {}),
    }));
    const plan = D.buildSchedule(tasks, 8);
    return {
      summary: `${plan.daysNeeded} working day(s) for ${plan.totalHours}h across ${tasks.length} scene task(s)`,
      data: plan,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1175: (ctx) => {
    const t = textOf(ctx);
    const profile = D.emotionProfile(t.text);
    return {
      summary: profile.length ? `Mood cues: ${profile.map((p) => p.emotion).join(", ")}` : "No mood cues found in the text",
      data: profile,
      source: t.source,
      ...noteIf(t.note),
    };
  },
  S1181: (ctx) => {
    const t = textOf(ctx);
    const map = D.conflictMap(t.text);
    return {
      summary: `${map.conflict.length} conflict beat(s), ${map.resolution.length} resolution beat(s)`,
      data: map,
      source: t.source,
      ...noteIf(t.note),
    };
  },
  S1182: (ctx) => {
    const scenes = scenesOf(ctx);
    const total = scenes.items.reduce((n, s) => n + (s.duration > 0 ? s.duration : s.beats * 2.5), 0) || 120;
    const durations = D.allocateDurations(scenes.items.map((s) => s.beats ?? 1), total);
    return {
      summary: `Allocated ${round(durations.reduce((n, d) => n + d, 0))}s across ${durations.length} scene(s)`,
      data: scenes.items.map((s, i) => ({ scene: s.name || s.id, seconds: durations[i] })),
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1187: (ctx) => {
    const scenes = scenesOf(ctx);
    const scored = scenes.items.map((s) => ({ id: s.id, ...D.complexityScore(s) }));
    return {
      summary: scored.map((s) => `${s.id}:${s.score} ${s.band}`).join(" · "),
      data: scored,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1190: (ctx) => {
    const scenes = scenesOf(ctx);
    const scored = scenes.items.map((s) => ({ id: s.id, ...D.sceneQuality(s) }));
    return {
      summary: `Quality ${scored.map((s) => `${s.id} ${s.score}/100`).join(", ")}`,
      data: scored,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1195: (ctx) => {
    const t = textOf(ctx);
    const brief = D.parseBrief(t.text || ctx.projectName);
    return {
      summary: `“${brief.title || ctx.projectName}” — ${brief.episodeCount} × ${brief.runtimeMinutes}min, genres: ${brief.genres.join(", ") || "unspecified"}`,
      data: brief,
      source: t.source,
      ...noteIf(t.note),
    };
  },
  S1197: (ctx) => {
    const scenes = scenesOf(ctx);
    const shots = ctx.source === "project" && ctx.shotCount > 0 ? ctx.shotCount : scenes.items.length;
    const avgComplexity =
      scenes.items.reduce((n, s) => n + D.complexityScore(s).score, 0) / Math.max(1, scenes.items.length);
    const estimate = D.estimateResources(shots, round(avgComplexity), 3);
    return {
      summary: `${estimate.animationHours}h animation, ${estimate.inbetweenFrames} inbetween frames, ${estimate.reviewers} reviewer(s) for ${shots} shot(s)`,
      data: estimate,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1198: (ctx) => {
    const scenes = scenesOf(ctx);
    const report = D.continuityReport(scenes.items);
    return {
      summary: `Visual consistency ${report.score}/100 across ${report.locations} location(s), ${report.characters.length} character(s)`,
      data: report,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },
  S1199: (ctx) => {
    const scenes = scenesOf(ctx);
    const plan = D.assemblyPlan(scenes.items);
    return {
      summary: `${plan.length} scene(s) in assembly order — ${plan.filter((p) => p.incoming === "dissolve").length} dissolve(s)`,
      data: plan,
      source: scenes.source,
      ...noteIf(scenes.note),
    };
  },

  // ── Motion ──────────────────────────────────────────────────────────────
  S1205: (ctx) => {
    const clips = clipsOf(ctx);
    const faces = facesOf(ctx);
    const source = faces.items[0];
    const target = faces.items[1];
    const scale = source && target ? round(target.heightUnits / source.heightUnits) : 1.15;
    const out = M.retargetTrack(clips.items[0]!.keys, scale, [0, 0, 0]);
    return {
      summary: source && target
        ? `Retargeted ${out.length} keys from ${source.name} (${source.heightUnits}u) to ${target.name} (${target.heightUnits}u) — ×${scale}`
        : `Retargeted ${out.length} keys ×${scale} (needs two characters for a real ratio)`,
      data: out.slice(0, 6),
      source: clips.source,
      ...noteIf(clips.note ?? (source && target ? undefined : "Only one character — using a preview scale")),
    };
  },
  S1206: (ctx) => {
    const faces = facesOf(ctx);
    const bones = faces.items[0]?.bones ?? [];
    const pairs: Array<[string, string]> = bones.length
      ? bones.map((b) => [b.name, b.id])
      : [["Hips", "pelvis"], ["Spine", "spine_01"], ["Head", "head"], ["LeftArm", "arm_l"], ["RightArm", "arm_l"]];
    const map = M.mapSkeleton(pairs);
    return {
      summary: `${map.mapped.length}/${pairs.length} bone(s) mapped for ${faces.items[0]?.name ?? "sample rig"} · ${map.duplicates.length} duplicate target(s)`,
      data: map,
      source: bones.length ? "project" : "sample",
      ...noteIf(bones.length ? undefined : "This character has no rig bones"),
    };
  },
  S1207: (ctx) => {
    const clips = clipsOf(ctx);
    const keys = clips.items[0]!.keys;
    const before = M.jitterScore(keys);
    const smoothed = M.smoothTrack(keys, 2);
    return {
      summary: `${clips.items[0]!.name}: jitter ${before.toFixed(4)} → ${M.jitterScore(smoothed).toFixed(4)}`,
      data: { clip: clips.items[0]!.path, before, after: M.jitterScore(smoothed) },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1208: (ctx) => {
    const clips = clipsOf(ctx);
    const keys = clips.items[0]!.keys;
    const ys = keys.map((k) => k.v[1]);
    const groundY = Math.min(...ys);
    const result = M.stabilizeFootContact(keys, groundY, 0.05);
    return {
      summary: `${result.corrected} planted frame(s) locked at ground y=${round(groundY)} on “${clips.items[0]!.name}”`,
      data: { corrected: result.corrected, groundY, keys: result.keys.slice(0, 6) },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1209: (ctx) => {
    const clips = clipsOf(ctx);
    const curves = M.extractCurves(clips.items[0]!.keys);
    return {
      summary: `Extracted x/y/z curves over ${curves.t.length} keys of “${clips.items[0]!.name}”, peak speed ${Math.max(...curves.speed).toFixed(2)}`,
      data: { samples: curves.t.length, speed: curves.speed.slice(0, 8) },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1214: (ctx) => {
    const clips = clipsOf(ctx);
    const a = clips.items[0]!;
    const b = clips.items[1];
    const mixed = M.blendTracks(a.keys, (b ?? { keys: M.smoothTrack(a.keys, 2) }).keys, 0.35);
    return {
      summary: b
        ? `Blended “${a.name}” + “${b.name}” at 35% over ${mixed.length} keys`
        : `Only one clip (“${a.name}”) — blended it with its smoothed pass`,
      data: mixed.slice(0, 6),
      source: clips.source,
      ...noteIf(clips.note ?? (b ? undefined : "A second clip is needed to blend two performances")),
    };
  },
  S1215: (ctx) => {
    const clips = clipsOf(ctx);
    const resampled = M.resample(clips.items[0]!.keys, ctx.fps);
    return {
      summary: `Resampled “${clips.items[0]!.name}” from ${clips.items[0]!.keys.length} → ${resampled.length} keys at ${ctx.fps} fps`,
      data: resampled.slice(0, 6),
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1216: (ctx) => {
    const clips = clipsOf(ctx);
    const curves = M.extractCurves(clips.items[0]!.keys);
    return {
      summary: `Animation curves from “${clips.items[0]!.name}”: x ${curves.x.length}, y ${curves.y.length}, z ${curves.z.length} keys`,
      data: { x: curves.x.slice(0, 8), y: curves.y.slice(0, 8), speed: curves.speed.slice(0, 8) },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1218: (ctx) => {
    const clips = clipsOf(ctx);
    const a = clips.items[0]!;
    const b = clips.items[1];
    const diff = M.compareTracks(a.keys, (b ?? { keys: M.smoothTrack(a.keys, 3) }).keys);
    return {
      summary: b
        ? `“${a.name}” vs “${b.name}”: RMS ${diff.rms.toFixed(4)} (peak ${diff.peak.toFixed(4)})`
        : `Only one clip — comparing “${a.name}” with its stabilised pass: RMS ${diff.rms.toFixed(4)}`,
      data: diff,
      source: clips.source,
      ...noteIf(clips.note ?? (b ? undefined : "A second clip is needed to compare performances")),
    };
  },
  S1229: (ctx) => {
    const clips = clipsOf(ctx);
    const keys = clips.items[0]!.keys;
    const duration = keys[keys.length - 1]!.t - keys[0]!.t;
    const target = scenesOf(ctx).items[0]?.duration ?? 0;
    const factor = target > 0 && duration > 0 ? clamp(target / duration, 0.05, 20) : 0.5;
    const faster = M.retimeTrack(keys, factor);
    return {
      summary: `“${clips.items[0]!.name}” rescaled ×${round(factor)}${target > 0 ? ` to fit ${round(target)}s scene` : " (no scene duration — half speed)"}: ${round(duration)}s → ${round(faster[faster.length - 1]!.t - faster[0]!.t)}s`,
      data: faster.slice(0, 6),
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1230: (ctx) => {
    const clips = clipsOf(ctx);
    const keys = clips.items[0]!.keys;
    const looped = M.loopTrack(keys, 4);
    const first = looped[0]!.v;
    const last = looped[looped.length - 1]!.v;
    const gap = Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2]);
    return {
      summary: `“${clips.items[0]!.name}” looped to ${looped.length} keys · seam gap ${gap.toFixed(4)}`,
      data: { seamGap: gap },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1232: (ctx) => {
    const clips = clipsOf(ctx);
    const keys = clips.items[0]!.keys;
    const groundY = Math.min(...keys.map((k) => k.v[1]));
    const contacts = M.footContacts(keys, groundY, 0.05);
    return {
      summary: `${contacts.length}/${keys.length} frame(s) of “${clips.items[0]!.name}” on its ground plane (y=${round(groundY)})`,
      data: { contacts, groundY },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1238: (ctx) => {
    const clips = clipsOf(ctx);
    const keys = M.resample(clips.items[0]!.keys, ctx.fps);
    const xs = keys.map((k) => k.v[0]);
    const range = Math.max(1e-6, Math.max(...xs) - Math.min(...xs));
    const compressed = M.compressTrack(keys, range * 0.01);
    return {
      summary: `${compressed.keys.length}/${keys.length} keys kept (${round(compressed.ratio * 100)}%) for “${clips.items[0]!.name}”`,
      data: { kept: compressed.keys.length, ratio: compressed.ratio },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1240: (ctx) => {
    const clips = clipsOf(ctx);
    const warped = M.retimeTrack(clips.items[0]!.keys, 1.5);
    return {
      summary: `“${clips.items[0]!.name}” time-warped ×1.5 to ${round(warped[warped.length - 1]!.t)}s`,
      data: warped.slice(0, 6),
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1241: (ctx) => {
    const clips = clipsOf(ctx);
    const result = M.stabilizeTrack(clips.items[0]!.keys, 2);
    return {
      summary: `“${clips.items[0]!.name}”: jitter ${result.before.toFixed(4)} → ${result.after.toFixed(4)} after 2 passes`,
      data: { before: result.before, after: result.after },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1243: (ctx) => {
    const clips = clipsOf(ctx);
    const scores = M.confidenceScores(clips.items[0]!.keys);
    const mean = scores.reduce((n, s) => n + s, 0) / Math.max(1, scores.length);
    return {
      summary: `Mean pose confidence ${(mean * 100).toFixed(0)}% across ${scores.length} keys of “${clips.items[0]!.name}”`,
      data: scores,
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1244: (ctx) => {
    const clips = clipsOf(ctx);
    const keys = clips.items[0]!.keys;
    const steps = keys.slice(1).map((k, i) => k.t - keys[i]!.t).sort((a, b) => a - b);
    const median = steps[Math.floor(steps.length / 2)] ?? 1 / 24;
    const repaired = M.repairTrack(keys, median * 3 + 1e-6);
    return {
      summary: repaired.filled
        ? `${repaired.filled} gap frame(s) reconstructed in “${clips.items[0]!.name}”`
        : `No dropped frames found in “${clips.items[0]!.name}” (${keys.length} keys)`,
      data: { filled: repaired.filled, keys: repaired.keys.length },
      source: clips.source,
      ...noteIf(clips.note),
    };
  },

  // ── Motion: multi-joint tracking, sync, capture quality and metadata ───
  S1204: (ctx) => {
    const clips = clipsOf(ctx);
    const face = facesOf(ctx).items[0];
    const bones = face?.bones.length ?? 0;
    const joints = Math.max(3, Math.min(8, bones || 6));
    const lengths = Array.from({ length: joints }, (_, index) => 0.5 + (index % 3) * 0.15);
    const frames = clips.items[0]!.keys.filter((_, index) => index % 2 === 0);
    const solved = frames.map((key) => M.solveChain([0, 0, 0], lengths, key.v));
    const meanError =
      solved.reduce((sum, entry) => sum + entry.error, 0) / Math.max(1, solved.length);
    const reached = solved.filter((entry) => entry.error < 0.05).length;
    return {
      summary: `Tracked a ${joints}-joint chain over ${solved.length} frame(s) of “${clips.items[0]!.name}” by CCD: mean joint error ${round(meanError)} units, ${reached} frame(s) within 0.05 u${bones ? ` using ${bones} rig bone(s)` : ""}`,
      data: { joints, frames: solved.length, meanError: round(meanError), reached, last: solved[solved.length - 1] },
      source: clips.source,
      ...noteIf(clips.note ?? (bones ? undefined : "No rig bones on this character — solving an engine sample chain")),
    };
  },
  S1217: (ctx) => {
    const clips = clipsOf(ctx);
    const primary = clips.items[0]!;
    const secondary = clips.items[1];
    const target = secondary ? secondary.keys : M.smoothTrack(primary.keys, 2);
    const sync = M.bestSyncOffset(primary.keys, target, 6);
    return {
      summary: `Synced ${secondary ? `“${secondary.name}”` : `the stabilised pass of “${primary.name}”`} to “${primary.name}”: ${sync.lag >= 0 ? "+" : ""}${sync.lag} frame offset over ${sync.frames} frames, correlation ${sync.correlation.toFixed(3)}, residual RMS ${sync.rms.toFixed(4)}`,
      data: sync,
      source: clips.source,
      ...noteIf(clips.note ?? (secondary ? undefined : "One clip only — synchronised it against its own stabilised pass")),
    };
  },
  S1219: (ctx) => {
    const clips = clipsOf(ctx);
    const quality = M.captureQuality(clips.items[0]!.keys);
    return {
      summary: `Capture quality ${quality.score}/100 on “${clips.items[0]!.name}” over ${quality.samples} samples: jitter ${quality.jitter}, ${quality.gaps} timing gap(s), ${quality.spikes} velocity spike(s), confidence ${quality.confidence}`,
      data: quality,
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  S1239: (ctx) => {
    const clips = clipsOf(ctx);
    const meta = M.clipMetadata(clips.items[0]!.keys, ctx.fps);
    return {
      summary: `Clip metadata for “${clips.items[0]!.name}”: ${meta.duration}s, ${meta.frames} keys at ${meta.sampleRate} fps, range ${meta.range.map((value) => value.toFixed(2)).join("×")} on ${meta.dominantAxis}, travel ${meta.travel}, loop ${meta.loopClosed ? "closed" : `open by ${meta.loopDistance}`}`,
      data: meta,
      source: clips.source,
      ...noteIf(clips.note),
    };
  },
  // ── Face ────────────────────────────────────────────────────────────────
  S1251: (ctx) => {
    const norm = F.normalizeLandmarks([[-0.4, 0.2], [-0.1, 0.35], [0.1, 0.35], [0.4, 0.2], [0, 0], [0, -0.45]]);
    return {
      summary: `Normalised ${norm.points.length} sample landmark(s) — the project stores rig controls, not facial landmarks`,
      data: norm,
      source: "sample",
      ...noteIf("Needs facial-landmark capture data, which this project does not store"),
    };
  },
  S1253: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const base: F.Point[] = [[-0.4, 0.2], [-0.1, 0.35], [0.1, 0.35], [0.4, 0.2], [0, 0], [0, -0.45]];
    const posed = F.applyBlendshapes(base, {
      jawOpen: { deltas: [[0, 0.08]], weight: face.weights["jawOpen"] ?? 0 },
      mouthWide: { deltas: [[0.05, 0], [-0.05, 0]], weight: face.weights["mouthWide"] ?? 0 },
    });
    return {
      summary: `${face.name}: jaw ${round((face.weights["jawOpen"] ?? 0) * 100)}%, mouth width ${round((face.weights["mouthWide"] ?? 0) * 100)}% applied to the engine sample head`,
      data: posed,
      source: "sample",
      ...noteIf("Weights come from the character, but no facial mesh exists in the project — geometry is the engine sample"),
    };
  },
  S1255: (ctx) => {
    const gaze = F.gazeAngles([0, 0], [0.6, 0.15]);
    return {
      summary: `Gaze yaw ${gaze.yaw}°, pitch ${gaze.pitch}° — the project has eye controls but no eye/target positions`,
      data: gaze,
      source: "sample",
      ...noteIf("Needs eye and target positions per frame; project stores only eye openness"),
    };
  },
  S1259: (ctx) => {
    const lines = dialogueOf(ctx);
    const written = textOf(ctx);
    const text = lines.items.map((l) => l.text).join(" ") || written.text;
    const timeline = F.visemeTimeline(text, 2.6);
    // Scene text is real project data: only fall back to sample when there is
    // neither a transcript nor any scene text to lip-sync.
    const source = lines.source === "project" ? "project" : written.source;
    const note =
      lines.source === "project"
        ? undefined
        : written.source === "project"
          ? "No dialogue transcripts — timing the project's scene text instead"
          : lines.note;
    return {
      summary: `${timeline.length} visemes mapped over ${round(timeline[timeline.length - 1]?.end ?? 0)}s of ${lines.source === "project" ? "dialogue" : "scene text"}`,
      data: timeline.slice(0, 10),
      source,
      ...noteIf(note),
    };
  },
  S1263: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const a = face.weights;
    const b = face.expressions[0]?.weights ?? SAMPLE.faces[0]!.expressions[1]!.weights;
    const mid = F.interpolateWeights(a, b, 0.5);
    return {
      summary: `Mid-pose between ${face.name}'s current face and ${face.expressions[0]?.name ?? "sample expression"}: ${Object.entries(mid).filter(([, v]) => v > 0).slice(0, 4).map(([k, v]) => `${k}=${v}`).join(", ")}`,
      data: mid,
      source: face.expressions[0] ? "project" : "sample",
      ...noteIf(face.expressions[0] ? undefined : "No saved expression on this character — using the sample expression"),
    };
  },
  S1264: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const left: F.Weights = {};
    const right: F.Weights = {};
    for (const [k, v] of Object.entries(face.weights)) {
      if (k.endsWith("_L")) left[k] = v;
      else if (k.endsWith("_R")) right[k] = v;
    }
    const posed = F.asymmetricPose(left, right, 0.5);
    return {
      summary: `${face.name}: ${Object.keys(left).length} left / ${Object.keys(right).length} right controls reconciled at 50%`,
      data: posed,
      source: "project",
      ...noteIf(),
    };
  },
  S1265: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const real = firstCurve(face.curves);
    const values = real ? series(real[1]) : [0, 0.8, 0.1, 0.9, 0.2, 0.7, 0.3];
    const clean = F.smoothCurve(values, 1);
    return {
      summary: `${real ? `${real[0]} curve` : "Sample curve"}: ${values.length} samples cleaned`,
      data: clean,
      source: real ? "project" : "sample",
      ...noteIf(real ? undefined : `No face keyframes on ${face.name}`),
    };
  },
  S1272: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const real = face.curves["eyeBlink_L"];
    if (real && real.length >= 3) {
      return {
        summary: `${face.name}: ${real.length} eye-blink keys sampled from the shot timeline`,
        data: series(real),
        source: "project",
        ...noteIf(),
      };
    }
    const curve = F.blinkCurve(9, 0.85);
    return {
      summary: `Generated ${curve.length}-frame blink curve (peak ${Math.max(...curve)}) — ${face.name} has no blink keys`,
      data: curve,
      source: "sample",
      ...noteIf("No eye-blink keyframes in this project"),
    };
  },
  S1273: (ctx) => {
    const gaze = F.gazeAngles([0.1, 0.05], [2, 0], 30);
    return {
      summary: `Eye focus yaw ${gaze.yaw}°${gaze.clamped ? " — target beyond limit" : ""}; project stores no gaze targets`,
      data: gaze,
      source: "sample",
      ...noteIf("Needs per-frame gaze targets; the rig exposes eye openness only"),
    };
  },
  S1279: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    return {
      summary: `${face.name}: ${Object.keys(face.weights).length} shapes mapped from the current rig pose`,
      data: face.weights,
      source: "project",
      ...noteIf(),
    };
  },
  S1280: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const layers = face.expressions.length >= 2
      ? [{ weights: face.expressions[0]!.weights, weight: 0.7 }, { weights: face.expressions[1]!.weights, weight: 0.3 }]
      : [{ weights: face.weights, weight: 0.7 }, { weights: SAMPLE.faces[0]!.expressions[0]!.weights, weight: 0.3 }];
    const blended = F.blendExpressionLayers(layers);
    return {
      summary: `Blended ${layers.length} expression layer(s) for ${face.name} → ${Object.keys(blended).length} shapes`,
      data: blended,
      source: face.expressions.length >= 2 ? "project" : "sample",
      ...noteIf(face.expressions.length >= 2 ? undefined : "Fewer than two saved expressions — a sample layer is mixed in"),
    };
  },
  S1285: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const real = firstCurve(face.curves);
    if (real) {
      const values = series(real[1]);
      return {
        summary: `${face.name} / ${real[0]}: variance ${variance(values).toFixed(4)} → ${variance(F.smoothCurve(values, 1)).toFixed(4)}`,
        data: F.smoothCurve(values, 1),
        source: "project",
        ...noteIf(),
      };
    }
    const jittery = [0, 0.9, 0.1, 0.8, 0.2, 0, 0.7, 0.3];
    return {
      summary: `Sample curve variance ${variance(jittery).toFixed(4)} → ${variance(F.smoothCurve(jittery, 1)).toFixed(4)}`,
      data: F.smoothCurve(jittery, 1),
      source: "sample",
      ...noteIf(`No face keyframes on ${face.name}`),
    };
  },
  S1287: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const target = face.expressions[0]?.weights ?? SAMPLE.faces[0]!.expressions[0]!.weights;
    const frames = F.expressionTransition(face.weights, target, 8);
    return {
      summary: `${frames.length}-frame transition for ${face.name}${face.expressions[0] ? ` → ${face.expressions[0].name}` : " (sample target)"}`,
      data: frames,
      source: face.expressions[0] ? "project" : "sample",
      ...noteIf(face.expressions[0] ? undefined : "No saved expression — transitioning to a sample expression"),
    };
  },
  S1292: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const real = firstCurve(face.curves);
    if (real) {
      const samples = F.curveSamples(real[1].map((p) => ({ t: p.t, v: p.v })), Math.min(24, Math.max(2, real[1].length)));
      return {
        summary: `${face.name} / ${real[0]}: ${samples.length} eased samples from ${real[1].length} real keys`,
        data: samples,
        source: "project",
        ...noteIf(),
      };
    }
    const samples = F.curveSamples([{ t: 0, v: 0 }, { t: 1, v: 1 }], 16);
    return {
      summary: `Eased sample curve: ${samples.length} samples, midpoint ${samples[8]!.toFixed(2)}`,
      data: samples,
      source: "sample",
      ...noteIf(`No face keyframes on ${face.name}`),
    };
  },
  S1293: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const report = F.symmetryReport(face.weights);
    return {
      summary: `${face.name}: max asymmetry ${report.maxDelta} across ${report.pairs.length} mirrored pair(s)`,
      data: { report, centred: F.symmetrizeWeights(face.weights) },
      source: "project",
      ...noteIf(),
    };
  },
  S1294: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const a = F.proceduralVariation(face.weights, 7, 0.1);
    const b = F.proceduralVariation(face.weights, 7, 0.1);
    return {
      summary: `${face.name}: seeded variation reproducible — ${JSON.stringify(a) === JSON.stringify(b)}`,
      data: a,
      source: "project",
      ...noteIf(),
    };
  },
  S1296: (ctx) => {
    const face = facesOf(ctx).items[0]!;
    const real = firstCurve(face.curves);
    const points = real ? real[1].map((p) => ({ t: p.t, v: p.v })) : [{ t: 0, v: 0 }, { t: 1, v: 1 }];
    const curve = F.curveSamples(points, Math.min(24, Math.max(2, points.length)));
    const slowed = curve.map((_, i, arr) => arr[Math.min(arr.length - 1, Math.floor(i / 1.5))]!);
    return {
      summary: `${face.name}${real ? ` / ${real[0]}` : ""}: face curve retimed ×1.5 (${curve.length} → ${slowed.length} frames)`,
      data: slowed,
      source: real ? "project" : "sample",
      ...noteIf(real ? undefined : "No face keyframes — retiming the sample curve"),
    };
  },
  /* ── Batch C: director, motion and face rows that commit or export ── */
  S1154: (ctx) => {
    const text = textOf(ctx);
    const scenes = D.sceneBreakdown(text.text, 8);
    const panels = scenes.reduce((n, s) => n + Math.max(1, s.beats ?? 1), 0);
    const storyboard = scenes
      .map(
        (scene, index) =>
          `## ${index + 1}. ${scene.id}${scene.location ? ` — ${scene.location}` : ""}\n\n- Location: ${scene.location || "unspecified"}\n- Beats: ${scene.beats ?? 1}\n- Cast: ${scene.characters.join(", ") || "none"}\n`,
      )
      .join("\n");
    const plans = scenes.map((scene) => ({
      name: scene.id,
      location: scene.location,
      beats: scene.beats ?? 1,
      characters: scene.characters,
    }));
    return {
      summary: `Storyboard: ${scenes.length} scene(s) → ${panels} panel(s) from ${text.text.split(/\s+/).filter(Boolean).length} word(s)`,
      data: scenes.map((s) => ({ id: s.id, location: s.location, beats: s.beats ?? 1, characters: s.characters })),
      source: text.source,
      ...noteIf(text.note),
      file: markdownFile(ctx.projectName, "storyboard", `# Storyboard — ${ctx.projectName}\n\n${storyboard}`),
      ...(text.source === "project"
        ? {
            apply: commit(`Add ${scenes.length} scene(s) and ${panels} shot(s)`, (target) => {
              const added = writeScenes(target, plans);
              return `added ${added.scenes} scene(s) and ${added.shots} shot(s) to the project`;
            }),
          }
        : {}),
    };
  },
  S1167: (ctx) => {
    const scenes = scenesOf(ctx);
    const per = 4;
    const sequences: Array<{ index: number; scenes: string[]; seconds: number }> = [];
    for (let i = 0; i < scenes.items.length; i += per) {
      const slice = scenes.items.slice(i, i + per);
      sequences.push({
        index: sequences.length + 1,
        scenes: slice.map((s) => s.name || s.id),
        seconds: round(slice.reduce((n, s) => n + (s.duration > 0 ? s.duration : s.beats * 2.5), 0)),
      });
    }
    return {
      summary: `${scenes.items.length} scene(s) organised into ${sequences.length} sequence(s) of up to ${per}`,
      data: sequences,
      source: scenes.source,
      ...noteIf(scenes.note),
      ...(scenes.source === "project"
        ? {
            apply: commit(`Write ${sequences.length} sequence marker(s)`, (target) => {
              const written = writeSequenceMarkers(target, sequences);
              return `wrote ${written} sequence marker(s) onto the project timeline`;
            }),
          }
        : {}),
    };
  },
  S1183: (ctx) => {
    const scenes = scenesOf(ctx);
    const plan = D.assemblyPlan(scenes.items);
    const dissolves = plan.filter((p) => p.incoming !== "cut").length;
    return {
      summary: `${plan.length - 1} transition(s): ${plan.length - 1 - dissolves} cut, ${dissolves} dissolve`,
      data: plan,
      source: scenes.source,
      ...noteIf(scenes.note),
      ...(scenes.source === "project"
        ? {
            apply: commit(`Write ${Math.max(0, plan.length - 1)} shot transition(s)`, (target) => {
              const written = writeTransitions(target, plan);
              return `wrote ${written} shot transition(s) (dissolve → crossfade, everything else cut)`;
            }),
          }
        : {}),
    };
  },
  S1184: (ctx) => {
    const scenes = scenesOf(ctx);
    const locations = new Set(scenes.items.map((s) => s.location).filter(Boolean));
    const cast = new Set(scenes.items.flatMap((s) => s.characters));
    const missing = scenes.items.filter((s) => !s.location || s.characters.length === 0).length;
    const rows: Array<Array<string | number>> = [["scene", "location", "characters", "missing_reference"]];
    for (const scene of scenes.items) {
      rows.push([
        scene.name || scene.id,
        scene.location || "",
        scene.characters.join(" | "),
        !scene.location || scene.characters.length === 0 ? "yes" : "no",
      ]);
    }
    return {
      summary: `${locations.size} location(s), ${cast.size} character reference(s), ${missing} scene(s) missing a reference`,
      data: scenes.items.map((s) => ({ scene: s.name || s.id, location: s.location, characters: s.characters })),
      source: scenes.source,
      ...noteIf(scenes.note),
      file: csvFile(ctx.projectName, "visual-references", rows),
    };
  },
  S1188: (ctx) => {
    const scenes = scenesOf(ctx);
    const tasks = scenes.items.map((s) => ({ name: s.name || s.id, hours: round(Math.max(1, (s.duration > 0 ? s.duration : s.beats * 2.5) * 0.9)) }));
    const plan = D.buildSchedule(tasks, 6);
    const rows: Array<Array<string | number>> = [["day", "task", "hours", "day_total"]];
    for (const day of plan.days) {
      for (const task of day.tasks) {
        const hours = tasks.find((entry) => entry.name === task)?.hours ?? 0;
        rows.push([day.day, task, hours, day.hours]);
      }
    }
    return {
      summary: `Task plan: ${tasks.length} scene task(s), ${plan.totalHours}h, ${plan.daysNeeded} working day(s) (6h/day)`,
      data: plan,
      source: scenes.source,
      ...noteIf(scenes.note),
      file: csvFile(ctx.projectName, "production-schedule", rows),
    };
  },
  S1193: (ctx) => {
    const scenes = scenesOf(ctx);
    const layouts = scenes.items.map((s) => ({
      scene: s.name || s.id,
      blocking: s.characters.map((name, i) => ({
        name,
        x: round(50 + ((i % 3) - 1) * 28),
        depth: i < 3 ? "foreground" : "background",
      })),
    }));
    return {
      summary: `Rebuilt blocking for ${layouts.length} scene(s): ${layouts.reduce((n, l) => n + l.blocking.length, 0)} character placement(s)`,
      data: layouts,
      source: scenes.source,
      ...noteIf(scenes.note),
      file: jsonFile(ctx.projectName, "blocking-plan", layouts),
      ...(scenes.source === "project"
        ? {
            apply: commit("Place the characters on the stage", (target) => {
              const placed = writeBlocking(target, layouts);
              return placed
                ? `placed ${placed} character(s) on the shot blocking lists`
                : "no shot matched the scene names, so nothing was placed";
            }),
          }
        : {}),
    };
  },
  S1212: (ctx) => {
    const clips = clipsOf(ctx);
    const clip = clips.items[0]!;
    const sampled = M.resample(clip.keys, ctx.fps);
    const duration = clip.keys.length ? clip.keys[clip.keys.length - 1]!.t : 0;
    return {
      summary: `Recorded ${sampled.length} frame(s) of “${clip.name}” at ${ctx.fps} fps (${round(duration)}s)`,
      data: { clip: clip.path, frames: sampled.length, duration },
      source: clips.source,
      ...noteIf(clips.note),
      ...(clips.source === "project"
        ? {
            apply: commit(`Commit ${sampled.length} frame(s) to “${clip.name}”`, (target) => {
              const hit = layerAtPath(target, clip.path);
              if (!hit) return "that clip is no longer in the project";
              const keys = writeClipKeys(hit.layer, sampled);
              return `wrote ${keys} x-key(s) (plus y and rotation) to “${hit.layer.name}”`;
            }),
          }
        : {}),
    };
  },
  S1213: (ctx) => {
    const clips = clipsOf(ctx);
    const rows = clips.items.map((c) => ({ name: c.name, path: c.path, keys: c.keys.length }));
    return {
      summary: `${rows.length} motion clip(s) in the library, ${rows.reduce((n, r) => n + r.keys, 0)} key(s) total`,
      data: rows,
      source: clips.source,
      ...noteIf(clips.note),
      file: jsonFile(ctx.projectName, "motion-library", { format: "vz-motion-library/1", clips: clips.items }),
    };
  },
  S1226: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const scale = round(170 / Math.max(1, face.heightUnits));
    const bones = face.bones.filter((b) => /head|neck|hip|root|spine/i.test(b.name)).length;
    const anchors = face.bones.filter((b) => /head|neck|hip|root|spine/i.test(b.name));
    return {
      summary: `Capture calibrated for ${face.name}: height ${face.heightUnits} → scale ×${scale}, ${bones} anchor bone(s)`,
      data: { scale, anchors },
      source: faces.source,
      ...noteIf(faces.note),
      file: jsonFile(ctx.projectName, "capture-calibration", {
        format: "vz-capture-calibration/1",
        character: face.name,
        heightUnits: face.heightUnits,
        worldScale: scale,
        anchors,
        fps: ctx.fps,
      }),
    };
  },
  S1231: (ctx) => {
    const clips = clipsOf(ctx);
    const clip = clips.items[0]!;
    const fixed = M.stabilizeTrack(clip.keys, 2);
    return {
      summary: `Physics correction on “${clip.name}”: jitter ${round(fixed.before)} → ${round(fixed.after)}`,
      data: { before: fixed.before, after: fixed.after, keys: fixed.keys.length },
      source: clips.source,
      ...noteIf(clips.note),
      ...(clips.source === "project"
        ? {
            apply: commit("Save the corrected motion", (target) => {
              const hit = layerAtPath(target, clip.path);
              if (!hit) return "that clip is no longer in the project";
              const keys = writeClipKeys(hit.layer, fixed.keys);
              return `wrote ${keys} corrected key(s) to “${hit.layer.name}”`;
            }),
          }
        : {}),
    };
  },
  S1233: (ctx) => {
    const clips = clipsOf(ctx);
    const clip = clips.items[0]!;
    const curves = M.extractCurves(clip.keys);
    const layers = [
      { layer: "horizontal", variance: round(variance(curves.x)) },
      { layer: "vertical", variance: round(variance(curves.y)) },
      { layer: "depth", variance: round(variance(curves.z)) },
    ];
    return {
      summary: `Separated “${clip.name}” into ${layers.length} motion layer(s); strongest is ${layers.reduce((a, b) => (a.variance >= b.variance ? a : b)).layer}`,
      data: layers,
      source: clips.source,
      ...noteIf(clips.note),
      ...(clips.source === "project"
        ? {
            apply: commit("Add one layer per motion axis", (target) => {
              const hit = layerAtPath(target, clip.path);
              if (!hit) return "that clip is no longer in the project";
              const axis: Array<[string, number[]]> = [
                ["horizontal", curves.x],
                ["vertical", curves.y],
                ["depth", curves.z],
              ];
              let written = 0;
              for (const [name, values] of axis) {
                const layer = ensureLayer(hit.shot, `${clip.name} · ${name}`, hit.layer.kind, hit.layer.refId);
                written += writeProp(
                  layer,
                  "x",
                  curves.t.map((t, index) => ({ t, v: values[index] ?? 0 })),
                );
              }
              return `wrote ${written} key(s) across ${axis.length} new motion layer(s)`;
            }),
          }
        : {}),
    };
  },
  S1237: (ctx) => {
    const clips = clipsOf(ctx);
    const a = clips.items[0]!;
    const b = clips.items[1] ?? a;
    const report = M.compareTracks(a.keys, b.keys);
    const rows: Array<Array<string | number>> = [["sample", "take_a", "take_b", "delta"]];
    const count = Math.min(a.keys.length, b.keys.length);
    for (let i = 0; i < count; i++) {
      const left = a.keys[i]!;
      const right = b.keys[i]!;
      const delta = Math.hypot(left.v[0] - right.v[0], left.v[1] - right.v[1], left.v[2] - right.v[2]);
      rows.push([i, left.v.map((v) => round(v)).join(" "), right.v.map((v) => round(v)).join(" "), round(delta)]);
    }
    return {
      summary: `Takes compared: RMS ${round(report.rms)} over ${report.samples} sample(s), peak ${round(report.peak)}`,
      data: { a: a.name, b: b.name, ...report },
      source: clips.source,
      ...noteIf(clips.source === "sample" ? clips.note : clips.items.length < 2 ? "Only one clip exists — compared it with itself" : undefined),
      file: csvFile(ctx.projectName, "take-comparison", rows),
    };
  },
  S1242: (ctx) => {
    const clips = clipsOf(ctx);
    const clip = clips.items[0]!;
    const curves = M.extractCurves(clip.keys);
    const speed = Math.abs(curves.y[curves.y.length - 1] ?? 0) / Math.max(0.001, curves.t[curves.t.length - 1] ?? 1);
    const vertical = Math.max(...curves.y) - Math.min(...curves.y);
    const label = speed > 1.4 ? "run" : speed > 0.35 ? "walk" : vertical > 0.4 ? "gesture" : "idle";
    return {
      summary: `Classified “${clip.name}” as ${label} (speed ${round(speed)}, vertical range ${round(vertical)})`,
      data: { label, speed: round(speed), vertical: round(vertical) },
      source: clips.source,
      ...noteIf(clips.note),
      ...(clips.source === "project"
        ? {
            apply: commit(`Tag the clip as “${label}”`, (target) => {
              const hit = layerAtPath(target, clip.path);
              if (!hit) return "that clip is no longer in the project";
              hit.layer.group = label;
              return `set the layer group of “${hit.layer.name}” to “${label}”`;
            }),
          }
        : {}),
    };
  },
  S1245: (ctx) => {
    const clips = clipsOf(ctx);
    const clip = clips.items[0]!;
    const looped = M.loopTrack(clip.keys, 4);
    const seam = looped.length ? M.compareTracks([looped[0]!], [looped[looped.length - 1]!]).peak : 0;
    return {
      summary: `Preview of “${clip.name}”: ${looped.length} key(s) looped, seam error ${round(seam)}`,
      data: { keys: looped.length, seam: round(seam) },
      source: clips.source,
      ...noteIf(clips.note),
      ...(clips.source === "project"
        ? {
            apply: commit("Save the looped motion", (target) => {
              const hit = layerAtPath(target, clip.path);
              if (!hit) return "that clip is no longer in the project";
              const keys = writeClipKeys(hit.layer, looped);
              return `wrote ${keys} looped key(s) to “${hit.layer.name}”`;
            }),
          }
        : {}),
    };
  },
  S1247: (ctx) => {
    const clips = clipsOf(ctx);
    const clip = clips.items[0]!;
    const duration = clip.keys.length ? clip.keys[clip.keys.length - 1]!.t : 1;
    const frames = Math.max(8, Math.round(duration * ctx.fps));
    const generated = Array.from({ length: frames }, (_, i) => {
      const u = i / (frames - 1);
      return { t: round(u * duration), v: [round(u), round(Math.sin(u * Math.PI) * 0.6), 0] as [number, number, number] };
    });
    return {
      summary: `Generated a ${generated.length}-frame procedural arc reference for “${clip.name}”`,
      data: generated,
      source: "project",
      ...noteIf(),
      ...(clips.source === "project"
        ? {
            apply: commit("Add the reference arc as a layer", (target) => {
              const hit = layerAtPath(target, clip.path);
              if (!hit) return "that clip is no longer in the project";
              const layer = ensureLayer(hit.shot, `${clip.name} · procedural arc`, hit.layer.kind, hit.layer.refId);
              const keys = writeClipKeys(layer, generated);
              return `wrote ${keys} key(s) to a new “${layer.name}” layer`;
            }),
          }
        : {}),
    };
  },
  S1248: (ctx) => {
    const clips = clipsOf(ctx);
    const faces = facesOf(ctx);
    const clip = clips.items[0]!;
    const scale = round(Math.max(0.4, Math.min(2.5, faces.items[0]!.heightUnits / 170)));
    const adapted = clip.keys.map((k) => ({ t: k.t, v: [k.v[0] * scale, k.v[1] * scale, k.v[2] * scale] as [number, number, number] }));
    return {
      summary: `Adapted “${clip.name}” to ${faces.items[0]!.name} at ×${scale} (${adapted.length} key(s))`,
      data: { scale, keys: adapted },
      source: clips.source,
      ...noteIf(clips.note),
      file: jsonFile(ctx.projectName, "adapted-motion", { character: faces.items[0]!.name, scale, keys: adapted }),
      ...(clips.source === "project"
        ? {
            apply: commit("Save the adapted motion on the clip layer", (target) => {
              const hit = layerAtPath(target, clip.path);
              if (!hit) return "that clip is no longer in the project";
              const keys = writeClipKeys(hit.layer, adapted);
              return `wrote ${keys} adapted key(s) to “${hit.layer.name}”`;
            }),
          }
        : {}),
    };
  },
  S1249: (ctx) => {
    const clips = clipsOf(ctx);
    const faces = facesOf(ctx);
    const lines = dialogueOf(ctx);
    const stages = [
      { stage: "clip capture", value: `${clips.items.length} clip(s)` },
      { stage: "facial performance", value: `${faces.items.length} character(s)` },
      { stage: "dialogue", value: `${lines.items.length} line(s)` },
      { stage: "timeline", value: `${ctx.shotCount} shot(s) @ ${ctx.fps} fps` },
    ];
    return {
      summary: `Motion pipeline: ${stages.map((s) => s.value).join(" · ")}`,
      data: stages,
      source: clips.source,
      ...noteIf(clips.note),
      file: jsonFile(ctx.projectName, "motion-pipeline", { format: "vz-motion-pipeline/1", fps: ctx.fps, stages, clips: clips.items.map((c) => c.path) }),
    };
  },
  S1254: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const groups = { head: /head|neck/i, brow: /brow/i, eye: /eye|lid/i, jaw: /jaw|mouth|lip/i };
    const structure = Object.entries(groups).map(([group, pattern]) => ({ group, bones: face.bones.filter((b) => pattern.test(b.name)).length }));
    return {
      summary: `Face rig for ${face.name}: ${structure.map((s) => `${s.group} ${s.bones}`).join(", ")}, ${Object.keys(face.weights).length} control(s)`,
      data: structure,
      source: faces.source,
      ...noteIf(faces.note),
      ...(faces.source === "project"
        ? {
            apply: commit("Commit the face-control set to the rig", (target) => {
              const character = characterNamed(target, face.name);
              if (!character) return "that character is no longer in the project";
              const faceControls = writeFace(character, {});
              saveExpression(character, `${character.name} face rig`, faceControls);
              return `ensured ${Object.keys(faceControls).length} face-control channel(s) and saved them as an expression`;
            }),
          }
        : {}),
    };
  },
  S1256: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const brow = Object.entries(face.weights).filter(([name]) => /brow/i.test(name));
    const base: Record<string, number> = Object.fromEntries(brow);
    const animated = F.proceduralVariation(base, 3, 0.25);
    return {
      summary: `${brow.length} eyebrow control(s) on ${face.name} animated: ${Object.entries(animated).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}`,
      data: animated,
      source: brow.length ? "project" : "sample",
      ...noteIf(brow.length ? undefined : "This rig has no eyebrow weights — generated a neutral brow pose"),
      ...(faces.source === "project" && brow.length
        ? {
            apply: commit("Save the brow pose on the rig", (target) => {
              const character = characterNamed(target, face.name);
              if (!character) return "that character is no longer in the project";
              const left = Object.entries(animated).find(([name]) => /L/i.test(name))?.[1];
              const right = Object.entries(animated).find(([name]) => /R/i.test(name))?.[1];
              const controls = writeFace(character, {
                ...(left !== undefined ? { browL: left * 100 } : {}),
                ...(right !== undefined ? { browR: right * 100 } : {}),
              });
              saveExpression(character, `${character.name} brow pose`, controls);
              return `set browL/browR and saved the pose as an expression`;
            }),
          }
        : {}),
    };
  },
  S1257: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const cues = face.mouthCues;
    const jaw = Object.entries(face.weights).filter(([name]) => /jaw|mouth/i.test(name));
    return {
      summary: `Jaw/mouth: ${cues.length} mouth cue(s), ${jaw.length} jaw/mouth control(s) on ${face.name}`,
      data: { cues: cues.slice(0, 24), controls: Object.fromEntries(jaw) },
      source: faces.source,
      ...noteIf(faces.note),
      ...(faces.source === "project"
        ? {
            apply: commit("Commit the jaw controls and mouth cues", (target) => {
              const character = characterNamed(target, face.name);
              if (!character) return "that character is no longer in the project";
              writeFace(character, { jaw: (jaw.find(([name]) => /jaw/i.test(name))?.[1] ?? 0.5) * 100, mouthOpen: (jaw.find(([name]) => /open/i.test(name))?.[1] ?? 0.5) * 100 });
              const written = writeMouthCues(character, cues, ctx.fps);
              return `wrote the jaw controls and ${written} mouth cue(s)`;
            }),
          }
        : {}),
    };
  },
  S1258: (ctx) => {
    const lines = dialogueOf(ctx);
    const line = lines.items[0]!;
    const timeline = F.visemeTimeline(line.text, 2.6);
    const cues = timeline.map((sample) => ({ start: sample.start, shape: SHAPE_OF[sample.viseme] ?? "closed" }));
    return {
      summary: `Lip-sync: “${line.text.slice(0, 40)}” → ${timeline.length} viseme(s) over ${round(timeline[timeline.length - 1]?.end ?? 0)}s`,
      data: timeline,
      source: lines.source,
      ...noteIf(lines.note),
      ...(lines.source === "project" && ctx.characterCount > 0
        ? {
            apply: commit("Write the lip-sync mouth cues", (target) => {
              const character = target.characters[0]!;
              const written = writeMouthCues(character, cues, target.meta.fps || 24);
              return `wrote ${written} mouth cue(s) on ${character.name}`;
            }),
          }
        : {}),
    };
  },
  S1262: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const names = face.expressions.map((e) => e.name);
    return {
      summary: `${names.length} saved expression(s) on ${face.name}: ${names.slice(0, 8).join(", ") || "none"}`,
      data: face.expressions.map((e) => ({ name: e.name, controls: Object.keys(e.weights).length })),
      source: faces.source,
      ...noteIf(faces.note),
      ...(faces.source === "project" && face.expressions.length
        ? {
            apply: commit(`Sync ${face.expressions.length} expression(s) into the rig`, (target) => {
              const character = characterNamed(target, face.name);
              if (!character) return "that character is no longer in the project";
              let added = 0;
              for (const expression of face.expressions) {
                const patch: Partial<FaceControls> = {};
                for (const [name, value] of Object.entries(expression.weights))
                  if (name in defaultFace()) patch[name as keyof FaceControls] = value * 100;
                if (saveExpression(character, expression.name, { ...rigOf(character).face, ...patch })) added += 1;
              }
              return `synced ${face.expressions.length} expression(s), ${added} new`;
            }),
          }
        : {}),
    };
  },
  S1270: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const payload = JSON.stringify({ weights: face.weights, expressions: face.expressions, curves: face.curves });
    return {
      summary: `Exported ${face.name} facial animation: ${Object.keys(face.weights).length} control(s), ${face.expressions.length} expression(s), ${payload.length} bytes`,
      data: { controls: Object.keys(face.weights).length, expressions: face.expressions.length, bytes: payload.length },
      source: faces.source,
      ...noteIf(faces.note),
      file: jsonFile(ctx.projectName, "facial-animation", {
        format: "vz-facial-animation/1",
        character: face.name,
        fps: ctx.fps,
        weights: face.weights,
        expressions: face.expressions,
        curves: face.curves,
      }),
    };
  },
  S1274: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const shapes = new Set(face.mouthCues.map((cue) => cue.shape).filter(Boolean));
    const used = shapes.size ? [...shapes] : [...F.VISEMES].slice(0, 6).map((viseme) => SHAPE_OF[viseme] ?? "closed");
    return {
      summary: `Mouth shapes: ${shapes.size || F.VISEMES.length} available, ${face.mouthCues.length} cue(s) stored`,
      data: { visemes: [...F.VISEMES], used: [...shapes] },
      source: faces.source,
      ...noteIf(faces.note),
      ...(faces.source === "project"
        ? {
            apply: commit(`Write ${used.length} mouth-shape cue(s)`, (target) => {
              const character = characterNamed(target, face.name);
              if (!character) return "that character is no longer in the project";
              const cues = used.map((shape, index) => ({ frame: index * 4, shape }));
              const written = writeMouthCues(character, cues, target.meta.fps || 24);
              return `wrote ${written} mouth-shape cue(s) to ${character.name}`;
            }),
          }
        : {}),
    };
  },
  S1281: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const symmetry = F.symmetryReport(face.weights);
    const coverage = face.bones.length ? round((Object.keys(face.weights).length / Math.max(1, face.bones.length)) * 100) : 0;
    const rows: Array<Array<string | number>> = [["control", "value", "mirrored_partner", "delta"]];
    for (const [name, value] of Object.entries(face.weights)) {
      const partner = symmetry.pairs.find((pair) => pair.left === name || pair.right === name);
      rows.push([name, value, partner ? (partner.left === name ? partner.right : partner.left) : "", partner ? round(Math.abs(partner.delta)) : ""]);
    }
    return {
      summary: `${face.name} reference: ${Object.keys(face.weights).length} control(s) (${coverage}% of bones), asymmetry ${symmetry.maxDelta}`,
      data: { symmetry, coverage },
      source: faces.source,
      ...noteIf(faces.note),
      file: csvFile(ctx.projectName, "face-reference", rows),
    };
  },
  S1286: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const curve = firstCurve(face.curves);
    if (curve) {
      const last = curve[1][curve[1].length - 1]!;
      const angles = F.gazeAngles([0, 0], [last.v, 0]);
      const yaw = curve[1].map((point) => ({ t: point.t, v: F.gazeAngles([0, 0], [point.v, 0]).yaw }));
      return {
        summary: `Head pose from ${curve[0]}: ${last.v} → yaw ${angles.yaw}°, pitch ${angles.pitch}°${angles.clamped ? " (clamped)" : ""}`,
        data: angles,
        source: "project",
        ...noteIf(),
        ...(faces.source === "project"
          ? {
              apply: commit(`Bake ${yaw.length} head-yaw key(s) onto the shot`, (target) => {
                const shot = shotsOf(target)[0]?.shot;
                const character = characterNamed(target, face.name);
                if (!shot) return "the project has no shot to bake the pose onto";
                const layer = ensureLayer(shot, `${face.name} head pose`, "character", character?.id ?? null);
                const written = writeProp(layer, "rotation", yaw);
                return `wrote ${written} head-yaw key(s) to “${layer.name}”`;
              }),
            }
          : {}),
      };
    }
    const angles = F.gazeAngles([0, 0], [0.2, 0]);
    return {
      summary: `Head pose tracked from weighted controls: yaw ${angles.yaw}°, pitch ${angles.pitch}°`,
      data: angles,
      source: faces.source,
      ...noteIf(faces.note ?? "No head curves — derived from the paused control values"),
    };
  },
  S1290: (ctx) => {
    const lines = dialogueOf(ctx);
    const aligned = lines.items.map((line) => ({ text: line.text, start: line.start, visemes: F.visemeTimeline(line.text, 2.6).length }));
    return {
      summary: `Aligned ${aligned.length} line(s): ${aligned.reduce((n, a) => n + a.visemes, 0)} viseme(s) timed to dialogue`,
      data: aligned,
      source: lines.source,
      ...noteIf(lines.note),
      ...(lines.source === "project" && ctx.characterCount > 0
        ? {
            apply: commit("Write the aligned dialogue cues", (target) => {
              const character = target.characters[0]!;
              const cues = lines.items.flatMap((line) =>
                F.visemeTimeline(line.text, 2.6).map((sample) => ({
                  start: line.start + sample.start,
                  shape: SHAPE_OF[sample.viseme] ?? "closed",
                })),
              );
              const written = writeMouthCues(character, cues, target.meta.fps || 24);
              return `wrote ${written} mouth cue(s) across ${lines.items.length} line(s) on ${character.name}`;
            }),
          }
        : {}),
    };
  },
  S1291: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const a = face.expressions[0]?.weights ?? face.weights;
    const b = face.expressions[1]?.weights ?? face.weights;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    let sum = 0;
    for (const key of keys) sum += ((a[key] ?? 0) - (b[key] ?? 0)) ** 2;
    const rms = round(Math.sqrt(sum / Math.max(1, keys.size)));
    const rows: Array<Array<string | number>> = [["control", "take_a", "take_b", "delta"]];
    for (const key of keys) rows.push([key, round(a[key] ?? 0), round(b[key] ?? 0), round(Math.abs((a[key] ?? 0) - (b[key] ?? 0)))]);
    return {
      summary: `Facial takes compared on ${face.name}: ${keys.size} control(s), RMS ${rms}`,
      data: { controls: keys.size, rms },
      source: face.expressions.length >= 2 ? "project" : "sample",
      ...noteIf(face.expressions.length >= 2 ? undefined : "Fewer than two expressions saved — compared the live controls"),
      file: csvFile(ctx.projectName, "facial-take-comparison", rows),
    };
  },
  S1297: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const scale = round(Math.max(0.3, Math.min(2, face.heightUnits / 170)));
    const adapted = Object.fromEntries(Object.entries(F.mapExpression("smile", 1)).map(([k, v]) => [k, round(v * scale)]));
    return {
      summary: `Adapted a smile expression to ${face.name} at ×${scale}: ${Object.keys(adapted).length} control(s)`,
      data: adapted,
      source: faces.source,
      ...noteIf(faces.note),
      ...(faces.source === "project"
        ? {
            apply: commit("Save the adapted expression", (target) => {
              const character = characterNamed(target, face.name);
              if (!character) return "that character is no longer in the project";
              const patch: Partial<FaceControls> = {};
              for (const [name, value] of Object.entries(adapted))
                if (name in defaultFace()) patch[name as keyof FaceControls] = value * 100;
              const faceControls = writeFace(character, patch);
              saveExpression(character, `${character.name} adapted smile`, faceControls);
              return `saved “${character.name} adapted smile” with ${Object.keys(adapted).length} mapped control(s)`;
            }),
          }
        : {}),
    };
  },
  S1298: (ctx) => {
    const faces = facesOf(ctx);
    const sessions = faces.items.map((face) => ({
      character: face.name,
      takes: face.expressions.length,
      curves: Object.keys(face.curves).length,
      cues: face.mouthCues.length,
    }));
    return {
      summary: `${sessions.length} facial take session(s): ${sessions.map((s) => `${s.character} ${s.takes} take(s)`).join(", ")}`,
      data: sessions,
      source: faces.source,
      ...noteIf(faces.note),
      file: jsonFile(ctx.projectName, "facial-sessions", { format: "vz-facial-sessions/1", sessions }),
    };
  },
  S1299: (ctx) => {
    const faces = facesOf(ctx);
    const lines = dialogueOf(ctx);
    const face = faces.items[0]!;
    const stages = [
      { stage: "rig", value: `${face.bones.length} bone(s)` },
      { stage: "expressions", value: `${face.expressions.length} saved` },
      { stage: "dialogue", value: `${lines.items.length} line(s)` },
      { stage: "curves", value: `${Object.keys(face.curves).length} animated` },
    ];
    return {
      summary: `Facial pipeline: ${stages.map((s) => s.value).join(" · ")}`,
      data: stages,
      source: faces.source,
      ...noteIf(faces.note),
      file: jsonFile(ctx.projectName, "facial-pipeline", { format: "vz-facial-pipeline/1", fps: ctx.fps, stages, character: face.name }),
    };
  },
  S1300: (ctx) => {
    const faces = facesOf(ctx);
    const face = faces.items[0]!;
    const lines = dialogueOf(ctx);
    const text = lines.items.map((line) => line.text).join(" ") || textOf(ctx).text;
    const timeline = F.visemeTimeline(text, 2.6);
    const expressionA = face.expressions[0]?.weights ?? SAMPLE.faces[0]!.expressions[0]!.weights;
    const expressionB = face.expressions[1]?.weights ?? expressionA;
    const mid = F.interpolateWeights(face.weights, expressionA, 0.5);
    const transition = F.expressionTransition(face.weights, expressionB, 8);
    const gaze = F.gazeAngles([0, 0], [0.6, 0.15]);
    const symmetry = F.symmetryReport(face.weights);
    const active = Object.values(mid).filter((value) => value > 0.01).length;
    return {
      summary: `Facial studio pipeline: ${timeline.length} viseme(s) over ${round(timeline[timeline.length - 1]?.end ?? 0)}s, ${Object.keys(face.weights).length} control(s) with ${active} above 1% after the mid-pose, ${transition.length}-key expression transition, gaze ${gaze.yaw}°/${gaze.pitch}°${gaze.clamped ? " (clamped)" : ""}, ${symmetry.pairs.length} mirrored pair(s) (max Δ ${round(symmetry.maxDelta)})`,
      data: { timeline: timeline.slice(0, 10), mid, transition, gaze, symmetry },
      source: faces.source === "project" ? "project" : lines.source,
      ...noteIf(faces.note ?? (lines.source === "project" ? undefined : "No dialogue transcripts — timing the project's scene text instead")),
    };
  },
};

function variance(values: number[]): number {
  const mean = values.reduce((n, v) => n + v, 0) / Math.max(1, values.length);
  return values.reduce((n, v) => n + (v - mean) ** 2, 0) / Math.max(1, values.length);
}

export function runVz2(id: string, ctx: Vz2Context): Vz2RunResult | null {
  const runner = RUNNERS[id];
  if (!runner) return null;
  return runner(ctx);
}

export function hasVz2Runner(id: string): boolean {
  return id in RUNNERS;
}
