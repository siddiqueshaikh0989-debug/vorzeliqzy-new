import * as I from "../src/lib/vz-batch3/imaging";
import * as T from "../src/lib/vz-batch3/tracking";
import * as A from "../src/lib/vz-batch3/audio";
import { runVz3, hasVz3Runner, VZ3_RUNNER_IDS } from "../src/lib/vz-batch3/run";
import { contextFromProject, demoFrame, demoTone, emptyContext } from "../src/lib/vz-batch3/project-source";
import {
  VZ3_FEATURES,
  DONE_IDS,
  PARTIAL_IDS,
  CONFIG_IDS,
  vz3Status,
  vz3StatusCounts,
  searchVz3,
} from "../src/lib/vz-batch3/catalog";
import type { AnimProject } from "../src/lib/animation-studio/types";
import * as AI from "../src/lib/vz-batch3/advanced-image";
import * as AA from "../src/lib/vz-batch3/advanced-audio";

let pass = 0;
let fail = 0;
const check = (name: string, cond: boolean, detail: string) => {
  if (cond) {
    pass++;
    console.log(`PASS  ${name}  ${detail}`);
  } else {
    fail++;
    console.log(`FAIL  ${name}  ${detail}`);
  }
};

/* ── catalogue integrity ─────────────────────────────────────────────── */

check("feature count", VZ3_FEATURES.length === 150, `${VZ3_FEATURES.length} features`);
const ids = new Set(VZ3_FEATURES.map((f) => f.id));
check("unique ids", ids.size === 150, `${ids.size} unique`);
const missing = Array.from({ length: 150 }, (_, i) => `S${1301 + i}`).filter((id) => !ids.has(id));
check("ids contiguous S1301–S1450", missing.length === 0, missing.length ? `missing ${missing.join(",")}` : "all present");
check(
  "three names on every feature",
  VZ3_FEATURES.every((f) => f.original.length > 3 && f.professional.length > 3 && f.easy.length > 1),
  "original / professional / easy populated",
);
const longEasy = VZ3_FEATURES.filter((f) => f.easy.split(/\s+/).length > 5);
check("easy names ≤ 5 words", longEasy.length === 0, longEasy.map((f) => `${f.id}:${f.easy}`).join(", ") || "all short");
check(
  "categories split 50/50/50",
  [7, 8, 9].every((c) => VZ3_FEATURES.filter((f) => f.category === c).length === 50),
  "50 each",
);
check("ids do not collide with batch 2", VZ3_FEATURES.every((f) => Number(f.id.slice(1)) >= 1301), "S1301+ only");

for (const [name, set] of [["done", DONE_IDS], ["partial", PARTIAL_IDS], ["config", CONFIG_IDS]] as const) {
  const bad = [...set].filter((id) => !ids.has(id));
  check(`${name} set references real ids`, bad.length === 0, bad.join(",") || "ok");
}
const overlap = [
  ...[...DONE_IDS].filter((id) => PARTIAL_IDS.has(id) || CONFIG_IDS.has(id)),
  ...[...PARTIAL_IDS].filter((id) => CONFIG_IDS.has(id)),
];
check("status sets disjoint", overlap.length === 0, overlap.join(",") || "ok");
const counts = vz3StatusCounts(VZ3_FEATURES);
check("counts total 150", counts.done + counts.partial + counts.config + counts.planned === 150, JSON.stringify(counts));

const noRunner = [...DONE_IDS].filter((id) => !hasVz3Runner(id));
check("every done id has a runner", noRunner.length === 0, noRunner.join(",") || `${DONE_IDS.size}/${DONE_IDS.size} wired`);
const stray = VZ3_RUNNER_IDS.filter((id) => !DONE_IDS.has(id) && !PARTIAL_IDS.has(id));
check("runners are labelled done or partial", stray.length === 0, stray.join(",") || "no unlabelled runners");

check("search finds by easy name", searchVz3(VZ3_FEATURES, "node compositor").some((f) => f.id === "S1301"), "Node Compositor");
check("search finds by pro name", searchVz3(VZ3_FEATURES, "rotoscoping").length > 0, `${searchVz3(VZ3_FEATURES, "rotoscoping").length} hits`);
check("search finds by id", searchVz3(VZ3_FEATURES, "S1450").length === 1, "S1450");

/* ── runners produce measured results ────────────────────────────────── */

const EMPTY = emptyContext("test");
const broken = [...DONE_IDS].filter((id) => {
  const out = runVz3(id, EMPTY);
  return !out || out.summary.length < 8 || !out.source;
});
check("every done runner returns a measured result", broken.length === 0, broken.join(",") || `${DONE_IDS.size} runners`);

const silent = [...DONE_IDS].filter((id) => {
  const out = runVz3(id, EMPTY);
  return out?.source === "sample" && !out.note;
});
check("no silent sample fallback", silent.length === 0, silent.join(",") || "every sample result carries a reason");

const projectish = contextFromProject({
  meta: { id: "p1", name: "Check Project", createdAt: 0, updatedAt: 0, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [
    {
      id: "s1",
      name: "Rooftop",
      shots: [
        { id: "sh1", name: "Shot A1", duration: 4, characterIds: ["c1"], layers: [{ id: "l1", name: "Ren", type: "character" }] },
        { id: "sh2", name: "Shot A2", duration: 2, layers: [{ id: "l2", name: "BG", type: "background" }] },
      ],
    },
  ],
  characters: [{ id: "c1", name: "Ren" }],
  poses: [],
  templates: [],
  assets: [
    { id: "a1", kind: "background", name: "rooftop.png", data: "data:image/png;base64,AA", tags: [], createdAt: 0 },
    { id: "a2", kind: "audio", name: "vo.wav", data: "data:audio/wav;base64,AA", duration: 3, tags: [], createdAt: 0 },
  ],
  audioCues: [],
  script: "",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
} as unknown as AnimProject);
check("project adapter reads scenes", projectish.scenes.length === 1 && projectish.scenes[0]!.name === "Rooftop", "1 scene");
check("project adapter counts shots/layers", projectish.shots === 2 && projectish.layers === 2, `${projectish.shots} shots / ${projectish.layers} layers`);
check("project adapter finds image assets", projectish.images.length === 1, projectish.images[0]?.name ?? "none");
check("project adapter finds audio assets", projectish.sounds.length === 1, projectish.sounds[0]?.name ?? "none");
check("frames start empty (no invented footage)", projectish.frames.length === 0, "0 frames");

// Real decoded-style media attached: runners must switch to project source.
const realFrame = demoFrame(48, 27) as unknown as I.Img;
const withMedia = { ...projectish, frames: [realFrame], audio: demoTone(22050, 1) };
const wrongSource = [...DONE_IDS].filter((id) => runVz3(id, withMedia)?.source !== "project");
check("all runners use project media when present", wrongSource.length === 0, wrongSource.join(",") || "all project");

/* ── compositing maths ───────────────────────────────────────────────── */

const img = demoFrame(32, 18) as unknown as I.Img;
const blurred = I.blurImage(img, 2);
check("blur changes pixels", I.psnr(img, blurred) < 60 && I.psnr(img, blurred) > 0, `PSNR ${I.psnr(img, blurred).toFixed(2)} dB`);
const identity = I.blurImage(img, 0);
check("zero-radius blur is lossless", I.psnr(img, identity) > 90, `PSNR ${I.psnr(img, identity).toFixed(1)} dB`);
const brighter = I.grade(img, { exposure: 1 });
const meanBefore = I.colorStats(img).mean[0];
const meanAfter = I.colorStats(brighter).mean[0];
check("grade raises exposure", meanAfter > meanBefore, `${meanBefore.toFixed(3)} → ${meanAfter.toFixed(3)}`);
const keyed = I.chromaKey(img, [img.data[0]!, img.data[1]!, img.data[2]!], 0.2, 0.1);
let transparent = 0;
for (let p = 3; p < keyed.data.length; p += 4) if (keyed.data[p]! < 0.05) transparent++;
check("chroma key removes the key colour", transparent > 0, `${transparent} px removed`);
const grown = I.dilateAlpha(keyed, 1);
let grownCount = 0;
for (let p = 3; p < grown.data.length; p += 4) if (grown.data[p]! > 0.5) grownCount++;
let keyedCount = 0;
for (let p = 3; p < keyed.data.length; p += 4) if (keyed.data[p]! > 0.5) grownCount === 0 ? 0 : 0;
for (let p = 3; p < keyed.data.length; p += 4) if (keyed.data[p]! > 0.5) keyedCount++;
check("matte grow expands coverage", grownCount >= keyedCount, `${keyedCount} → ${grownCount}`);
const glowImg = I.glow(img, 0.4, 3, 0.8);
check("glow adds energy", I.colorStats(glowImg).mean[0] >= meanBefore, `mean ${I.colorStats(glowImg).mean[0].toFixed(3)}`);
const up = I.upscale(img, 2);
check("upscale doubles dimensions", up.w === img.w * 2 && up.h === img.h * 2, `${img.w}×${img.h} → ${up.w}×${up.h}`);
const preview = I.downscale(img, 4);
check("preview downscale shrinks", preview.w === Math.floor(img.w / 4), `${preview.w}×${preview.h}`);
const rotated = I.rotateImage(img, 0);
check("zero-degree rotate is lossless", I.psnr(img, rotated) > 90, `PSNR ${I.psnr(img, rotated).toFixed(1)} dB`);
const matched = I.matchColor(img, brighter);
check("colour match moves the mean", Math.abs(I.colorStats(matched).mean[0] - I.colorStats(brighter).mean[0]) < 0.05, "matches reference mean");
const stats = I.colorStats(img);
check("colour stats are finite", stats.mean.every((v) => Number.isFinite(v)) && stats.std.every((v) => Number.isFinite(v)), "finite");

const graph = I.evaluateGraph(
  [
    { id: "in", op: "input" },
    { id: "g", op: "grade", params: { exposure: 0.2 } },
    { id: "b", op: "blur", params: { radius: 1 } },
    { id: "out", op: "output" },
  ],
  [
    { from: "g", to: "b" },
    { from: "in", to: "g" },
    { from: "b", to: "out" },
  ],
  img,
);
check("node graph orders inputs first", graph.order.indexOf("in") < graph.order.indexOf("g"), graph.order.join(" → "));
check("node graph yields an image", !!graph.output && graph.output.w === img.w, `${graph.output?.w}×${graph.output?.h}`);
const cyclic = I.evaluateGraph(
  [
    { id: "a", op: "input" },
    { id: "b", op: "grade" },
    { id: "out", op: "output" },
  ],
  [
    { from: "a", to: "b" },
    { from: "b", to: "a" },
    { from: "b", to: "out" },
  ],
  img,
);
check("node graph reports cycles", cyclic.errors.some((e) => e.includes("cycle")), cyclic.errors.join("; ") || "no error");

/* ── tracking maths ──────────────────────────────────────────────────── */

const frameA = demoFrame(64, 36) as unknown as Parameters<typeof T.cameraPan>[0];
const shiftedData = new Float32Array(frameA.data.length);
for (let y = 0; y < frameA.h; y++) {
  for (let x = 0; x < frameA.w; x++) {
    const src = (y * frameA.w + Math.max(0, x - 3)) * 4;
    const dst = (y * frameA.w + x) * 4;
    shiftedData[dst] = frameA.data[src]!;
    shiftedData[dst + 1] = frameA.data[src + 1]!;
    shiftedData[dst + 2] = frameA.data[src + 2]!;
    shiftedData[dst + 3] = frameA.data[src + 3]!;
  }
}
const frameB = { w: frameA.w, h: frameA.h, data: shiftedData };
const pan = T.cameraPan(frameA, frameB);
check("camera pan measures the 3px shift", pan.dx === 3, `dx=${pan.dx}, confidence ${pan.confidence}`);
const track = T.trackBox([frameA, frameB], { x: 12, y: 8, w: 16, h: 12 }, 4);
check("tracker produces one sample per frame", track.length === 2, `${track.length}`);
check("tracker reports a correlation score", track.every((t) => t.score <= 1 && t.score >= -1), track.map((t) => t.score).join(", "));

const hom = T.homography(
  [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
  [
    [5, 3],
    [15, 3],
    [15, 13],
    [5, 13],
  ],
);
check("homography solves a known translation", !!hom && Math.abs(hom[2]! - 5) < 1e-6 && Math.abs(hom[5]! - 3) < 1e-6, hom ? `[${hom.slice(0, 8).map((v) => v.toFixed(2)).join(",")}]` : "null");
check(
  "homography error is zero for exact points",
  !!hom && T.homographyError(hom, [[0, 0], [10, 0], [10, 10], [0, 10]], [[5, 3], [15, 3], [15, 13], [5, 13]]) < 1e-6,
  "0 px",
);

const maskA = T.rasteriseMask({ closed: true, points: [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 24 }, { x: 10, y: 24 }] }, 64, 36);
check("mask rasterises real coverage", T.maskCoverage(maskA) > 0.05, `coverage ${T.maskCoverage(maskA)}`);
const feathered = T.featherMask(maskA, 64, 36, 2);
const hardEdge = maskA.filter((v) => v > 0 && v < 1).length;
const softEdge = feathered.filter((v) => v > 0 && v < 1).length;
check("feather creates soft edge pixels", softEdge > hardEdge, `${hardEdge} → ${softEdge} partial px`);
const grownMask = T.growMask(maskA, 64, 36, 2);
check("grow expands the matte", T.maskCoverage(grownMask) > T.maskCoverage(maskA), `${T.maskCoverage(maskA)} → ${T.maskCoverage(grownMask)}`);
const moved = T.propagateMask(maskA, 64, 36, { dx: 4, dy: 0 });
check("propagate shifts the matte", T.maskCoverage(T.intersectionMasks(maskA, moved)) < T.maskCoverage(maskA), "less overlap after a shift");
const jitter = [0, 2, 0, -2, 0, 2, 0].map((x, i) => ({ frame: i, x, y: 0, score: 1, occlusion: false }));
const smoothed = T.smoothTrack(jitter, 1);
const jitterSum = jitter.reduce((n, p) => n + Math.abs(p.x), 0);
const smoothedSum = smoothed.reduce((n, p) => n + Math.abs(p.x), 0);
check("smoothing reduces jitter", smoothedSum <= jitterSum, `${jitterSum} → ${smoothedSum.toFixed(2)}`);
const vectors = T.motionVectors(frameA, frameB, 8, 4);
check("motion vectors are produced", vectors.length > 0, `${vectors.length} blocks`);
const rs = T.rollingShutterSkew(frameA, frameB, 4);
check("rolling shutter returns a numeric skew", Number.isFinite(rs.skew), `skew ${rs.skew}`);

/* ── audio DSP ───────────────────────────────────────────────────────── */

const tone = demoTone(22050, 1);
const compressed = A.compress(tone, { thresholdDb: -24, ratio: 6, attackMs: 2, releaseMs: 80 });
check("compressor lowers peaks", A.peak(compressed) <= A.peak(tone) + 1e-6, `${A.peak(tone)} → ${A.peak(compressed)}`);
const limited = A.limit(tone, -6);
check("limiter respects the ceiling", A.truePeakDb(limited) <= -5.9, `${A.truePeakDb(limited)} dBTP`);
const eq = A.equalize(tone, { lowGainDb: -6, highGainDb: 6 });
check("EQ changes the signal", A.rms(eq) !== A.rms(tone), `${A.rms(tone)} → ${A.rms(eq)}`);
const rev = A.reverb(tone, 0.8, 0.3, 0.4);
check("reverb keeps length", rev.left.length === tone.left.length, `${rev.left.length} samples`);
const stretched = A.timeStretch(tone, 2);
check("time stretch lengthens audio", stretched.left.length > tone.left.length, `${tone.left.length} → ${stretched.left.length}`);
const shiftedPitch = A.pitchShift(tone, 3);
check("pitch shift returns audio", shiftedPitch.left.length > 0 && Number.isFinite(A.rms(shiftedPitch)), `${shiftedPitch.left.length} samples`);
check("loudness is finite", Number.isFinite(A.loudnessLufs(tone)), `${A.loudnessLufs(tone)} LUFS`);
check("true peak is measured", A.truePeakDb(tone) > -20, `${A.truePeakDb(tone)} dBTP`);

// 4 onsets per second → 120 BPM.
const clickRate = 22050;
const clicks = new Float32Array(clickRate);
for (let b = 0; b < 4; b++) {
  const start = Math.round((b / 4) * clickRate);
  for (let i = 0; i < 200 && start + i < clicks.length; i++) clicks[i + start] = Math.sin(i * 0.5) * 0.8;
}
const clickAudio = { sampleRate: clickRate, left: clicks, right: new Float32Array(clicks) };
const onsets = A.detectOnsets(clickAudio);
check("onset detection finds the clicks", onsets.length >= 3, `${onsets.length} onsets`);
const tempo = A.detectTempo(clickAudio);
check("tempo lands near 120 BPM", tempo.bpm > 100 && tempo.bpm < 150, `${tempo.bpm} BPM`);
const vad = A.voiceActivity(tone);
check("VAD reports speech windows", vad.length > 0 && vad.some((v) => v.speech), `${vad.filter((v) => v.speech).length}/${vad.length}`);

const spiky = new Float32Array(tone.left);
spiky[1000] = 1;
const restored = A.declick({ sampleRate: tone.sampleRate, left: spiky, right: new Float32Array(spiky) }, 5);
check("declick finds the spike", restored.clicks >= 1, `${restored.clicks} click(s)`);
check("declick removes the spike", Math.abs(restored.audio.left[1000]!) < 1, `sample ${restored.audio.left[1000]!.toFixed(3)}`);

const looped = A.seamlessLoop(tone, 0.1);
check("seamless loop shortens by the overlap", looped.left.length === tone.left.length - Math.round(0.1 * tone.sampleRate), `${looped.left.length}`);
const faded = A.crossfade(A.fade(tone, 0.01, 0.01), A.fade(tone, 0.01, 0.01), 0.1);
check("crossfade length is correct", faded.left.length === tone.left.length * 2 - Math.round(0.1 * tone.sampleRate), `${faded.left.length}`);
const mastered = A.autoMaster(tone, -14);
check("master targets -14 LUFS", Math.abs(mastered.after - -14) < 2, `${mastered.before} → ${mastered.after} LUFS`);
const wav = A.toWavDataUrl(tone);
check("WAV export builds a real file", wav.startsWith("data:audio/wav;base64,UklGR"), `${Math.round(wav.length / 1024)} KB`);
const consistency = A.consistency(tone, A.compress(tone, { ratio: 2 }));
check("consistency compares two tracks", Number.isFinite(consistency.levelDeltaDb) && consistency.verdict.length > 0, `${consistency.verdict}`);
const spec = A.spectrogram(tone, 256, 128, 8);
check("spectrogram has frames and bins", spec.length > 0 && spec[0]!.length === 8, `${spec.length} frames × ${spec[0]?.length} bins`);

/* ── advanced image engines ──────────────────────────────────────────── */

const softMatte = AI.smartMatte(img);
check("smart matte produces soft alpha", softMatte.partial > 0 && softMatte.mean >= 0 && softMatte.mean <= 1, `${softMatte.partial} soft px, edge ${softMatte.edgeWidth}`);
const seg = AI.kmeansSegments(img, 4);
check(
  "k-means labels every pixel",
  seg.labels.length === img.w * img.h && seg.sizes.reduce((a, b) => a + b, 0) === img.w * img.h,
  seg.sizes.join("/"),
);
const objectMask = AI.maskFromCluster(seg, AI.pickObjectCluster(seg, img.w, img.h));
const removed = AI.inpaint(img, objectMask, 3);
check("exemplar inpainting fills masked pixels", removed.filled > 0 && I.psnr(img, removed.out) > 0, `${removed.filled} px filled`);
let grownCount2 = 0;
const grownRegion = AI.regionGrow(img, img.w >> 1, img.h >> 1, 0.25);
for (const v of grownRegion) if (v) grownCount2++;
check("region grow covers the seed", grownCount2 > 0, `${grownCount2} px`);
const guided = AI.guidedFilter(Float32Array.from(objectMask), I.toGray(img), img.w, img.h, 2);
let guidedSoft = 0;
for (const v of guided) if (v > 0.02 && v < 0.98) guidedSoft++;
check("guided filter softens mask edges", guidedSoft > 0, `${guidedSoft} soft px`);
const corners = AI.harrisCorners(I.toGray(img), img.w, img.h, 20);
check("Harris finds corners", corners.length > 0, `${corners.length} corners`);
const srcQuad: Array<[number, number]> = [
  [0, 0],
  [20, 0],
  [20, 12],
  [0, 12],
];
const dstQuad = srcQuad.map(([x, y]) => [x + 5, y - 3] as [number, number]);
const homography = AI.solveHomography(srcQuad, dstQuad);
check("homography solves a known translation", !!homography && AI.homographyError(homography, srcQuad, dstQuad) < 0.5, homography ? `${AI.homographyError(homography, srcQuad, dstQuad)} px` : "no solve");
const pose = homography ? AI.decomposeHomography(homography, srcQuad, dstQuad) : null;
check("homography decomposes to focal + rotation", !!pose && Number.isFinite(pose.focal) && Number.isFinite(pose.rotationDeg), pose ? `focal ${pose.focal}, rot ${pose.rotationDeg}°` : "no pose");
const radial = AI.estimateRadialK(img);
check("lens distortion estimate is finite", Number.isFinite(radial.k) && Math.abs(radial.k) <= 0.3, `k=${radial.k}`);
const shiftedFrame = I.makeImage(img.w, img.h, (x, y) => {
  const p = (y * img.w + Math.max(0, x - 2)) * 4;
  return [img.data[p]!, img.data[p + 1]!, img.data[p + 2]!, img.data[p + 3]!];
});
const energy = AI.motionEnergy(img, shiftedFrame, { x: 0, y: 0, w: img.w, h: img.h });
check("motion energy reacts to change", energy > 0, energy);
const medianPlate = AI.temporalMedian([img, blurred, brighter]);
check("temporal median returns the plate", medianPlate.w === img.w && medianPlate.data.length === img.data.length, `${medianPlate.w}×${medianPlate.h}`);
check("relight changes pixels", I.psnr(img, AI.relight(img)) < 80, `PSNR ${I.psnr(img, AI.relight(img)).toFixed(2)} dB`);
const wire = AI.liveWire(I.toGray(img), img.w, img.h, [1, 1], [img.w - 2, img.h - 2]);
check("live wire returns a path", wire.length > 2, `${wire.length} px`);
const snapped = AI.snapContour(Float32Array.from(objectMask), img);
check("contour snapping reports alignment", Number.isFinite(snapped.alignment) && snapped.contourPixels >= 0, `${snapped.contourPixels} px, ${snapped.alignment}`);

/* ── advanced audio engines ──────────────────────────────────────────── */

const parts = AA.hpss(tone.left, 512, 128, 2);
check(
  "HPSS splits harmonic and percussive energy",
  parts.harmonic.length === tone.left.length && parts.harmonic.some((v) => v !== 0) && parts.percussive.some((v) => v !== 0),
  `${parts.harmonic.length} samples each`,
);
const stems = AA.centerExtract(tone);
check("centre extraction produces a mid stem", stems.mid.left.length === tone.left.length && Math.abs(stems.mid.left[100]! - (tone.left[100]! + tone.right[100]!) / 2) < 1e-5, `sample ${stems.mid.left[100]!.toFixed(4)}`);
const enhanced = AA.enhanceVoice(tone);
check("voice enhancement preserves length", enhanced.left.length === tone.left.length && Number.isFinite(A.rms(enhanced)), `${A.rms(enhanced)} RMS`);
const effect = AA.synthesizeEffect("impact", 22050, 0.5);
check("synthesised SFX is audible", A.peak(effect) > 0.05, `peak ${A.peak(effect)}`);
const foley = AA.foleyFromOnsets(clickAudio);
check("foley fires on detected onsets", foley.hits === onsets.length, `${foley.hits} hits`);
const arrangement = AA.arrangeMusic(clickAudio, 2);
check("arrangement follows the detected tempo", arrangement.bpm > 80 && arrangement.out.left.length > 0, `${arrangement.bpm} BPM, ${arrangement.bars} bars`);
const withSilence = { sampleRate: tone.sampleRate, left: new Float32Array(tone.left.length + Math.round(0.25 * tone.sampleRate)), right: new Float32Array(tone.left.length + Math.round(0.25 * tone.sampleRate)) };
withSilence.left.set(tone.left, Math.round(0.25 * tone.sampleRate));
withSilence.right.set(tone.right, Math.round(0.25 * tone.sampleRate));
const alignedDialogue = AA.alignDialogue(withSilence, 24);
check("dialogue alignment measures the lead-in", alignedDialogue.trimmedMs >= 240 && alignedDialogue.trimmedMs <= 260, `${alignedDialogue.trimmedMs} ms trimmed`);
const loopResult = AA.extractLoop(clickAudio, 2);
check("loop extraction lands on the bar grid", loopResult.loopSeconds > 0.1 && loopResult.bpm > 80, `${loopResult.loopSeconds} s at ${loopResult.bpm} BPM`);
const descriptor = AA.mfcc(tone);
check("MFCC descriptor is normalised", Math.abs(Math.hypot(...descriptor) - 1) < 1e-3, `|v| ${Math.hypot(...descriptor).toFixed(4)}`);
check("similarity of a segment with itself is exact", AA.descriptorDistance(descriptor, descriptor) === 0, "0");
const matches = AA.similarSegments({ sampleRate: clickAudio.sampleRate, left: new Float32Array([...clickAudio.left, ...clickAudio.left]), right: new Float32Array([...clickAudio.right, ...clickAudio.right]) }, 2);
check("similar segments are ranked", matches.length === 2 && matches[1]!.distance >= 0, matches.map((m) => m.distance).join("/"));

/* ── second-pass runners ─────────────────────────────────────────────── */

const secondPass = [
  "S1306", "S1307", "S1315", "S1320", "S1329", "S1344", "S1345", "S1351", "S1353", "S1357",
  "S1360", "S1363", "S1367", "S1369", "S1375", "S1376", "S1377", "S1378", "S1379", "S1381",
  "S1382", "S1386", "S1388", "S1390", "S1391", "S1398", "S1405", "S1408", "S1409", "S1410",
  "S1411", "S1416", "S1417", "S1421", "S1422", "S1428", "S1435", "S1442", "S1443",
];
const stillMissing = secondPass.filter((id) => !hasVz3Runner(id));
check("second-pass tools all have runners", stillMissing.length === 0, stillMissing.join(",") || `${secondPass.length}/${secondPass.length} wired`);
check("counts after the second pass", counts.done === 149 && counts.partial === 0 && counts.config === 1, JSON.stringify(counts));
check("only transcription still needs a model", vz3Status("S1427") === "config" && !hasVz3Runner("S1427"), "S1427 config");
const matteRun = runVz3("S1306", withMedia);
const matteOut = (matteRun?.data as { out?: I.Img } | undefined)?.out;
check("smart matte runner returns a matte image", !!matteOut && matteOut.data.some((v, i) => i % 4 === 3 && v < 1), matteRun?.summary.slice(0, 48));
const removalRun = runVz3("S1329", withMedia);
const removalOut = (removalRun?.data as { out?: I.Img } | undefined)?.out;
check("object removal changes the frame", !!removalOut && I.psnr(realFrame, removalOut) < 90, removalRun?.summary.slice(0, 48));
check("camera rebuild reports a focal length", /focal/.test(runVz3("S1363", withMedia)?.summary ?? ""), runVz3("S1363", withMedia)?.summary.slice(0, 56));
const separation = runVz3("S1416", withMedia);
check("vocal separation returns audio", !!separation?.data && !!(separation.data as { out?: unknown }).out, separation?.summary.slice(0, 48));

/* ── endpoint checks ─────────────────────────────────────────────────── */

console.log("");
console.log(`${pass} passed, ${fail} failed`);
console.log(`status: ${JSON.stringify(counts)}`);
if (fail > 0) process.exitCode = 1;
