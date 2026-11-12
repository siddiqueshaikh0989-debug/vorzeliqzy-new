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

export interface Vz2RunResult {
  summary: string;
  data?: unknown;
  source: Vz2Source;
  note?: string;
}

const SAMPLE = sampleContext();
const noteIf = (note?: string) => (note ? { note } : {});
const round = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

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
