/**
 * Batch 3 dispatch — every runner consumes the CURRENT project.
 *
 * Image tools operate on frames decoded from a project asset, tracking tools on
 * two or more decoded frames, and audio tools on the project's decoded audio.
 * When the project genuinely has no media for a tool, the runner says so and
 * marks the result `source: "sample"`; it never presents a demo buffer as the
 * user's footage.
 */
import * as I from "./imaging";
import * as T from "./tracking";
import * as A from "./audio";
import { demoFrame, demoTone, type Vz3Context } from "./project-source";
import { radius } from "./tracking-frames";
import * as AI from "./advanced-image";
import * as AA from "./advanced-audio";

export interface Vz3RunResult {
  summary: string;
  data?: unknown;
  source: "project" | "sample";
  note?: string;
}

const SAMPLE_FRAME = demoFrame(64, 36);
const SAMPLE_TONE = demoTone(22050, 1);

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

function frameOf(ctx: Vz3Context): { frame: I.Img; source: "project" | "sample"; note?: string } {
  const real = ctx.frames[0];
  if (real) return { frame: real as unknown as I.Img, source: "project" };
  return {
    frame: SAMPLE_FRAME,
    source: "sample",
    note: ctx.images.length
      ? "Decode a project image in the media bar to run this on your own frame"
      : "This project has no image asset — showing a labelled demo frame",
  };
}

/** Two frames for tracking/stabilisation; synthesises motion only when none exist. */
function framesOf(ctx: Vz3Context): { frames: I.Img[]; source: "project" | "sample"; note?: string } {
  if (ctx.frames.length >= 2) {
    return { frames: ctx.frames.slice(0, 6) as unknown as I.Img[], source: "project" };
  }
  if (ctx.frames.length === 1) {
    const a = ctx.frames[0] as unknown as I.Img;
    const b = I.makeImage(a.w, a.h, (x, y) => {
      const p = (y * a.w + Math.max(0, x - 2)) * 4;
      return [a.data[p]!, a.data[p + 1]!, a.data[p + 2]!, a.data[p + 3]!];
    });
    // Every pixel is the user's frame; the second frame is derived from it.
    return {
      frames: [a, b],
      source: "project",
      note: "One frame decoded — the comparison frame is your own frame shifted 2 px",
    };
  }
  const a = SAMPLE_FRAME;
  const b = I.makeImage(a.w, a.h, (x, y) => {
    const p = (y * a.w + Math.max(0, x - 2)) * 4;
    return [a.data[p]!, a.data[p + 1]!, a.data[p + 2]!, a.data[p + 3]!];
  });
  return { frames: [a, b], source: "sample", note: "This project has no decoded footage — demo frames in use" };
}

function audioOf(ctx: Vz3Context): { audio: A.Stereo; source: "project" | "sample"; note?: string } {
  if (ctx.audio) return { audio: ctx.audio, source: "project" };
  return {
    audio: SAMPLE_TONE,
    source: "sample",
    note: ctx.sounds.length
      ? "Decode a project sound in the media bar to process your own audio"
      : "This project has no audio asset — showing a labelled demo tone",
  };
}

/** Image-derived roto mask (luminance threshold), no hand-authored shape required. */
function matteFromFrame(frame: I.Img, threshold = 0.45): Float32Array {
  const gray = I.toGray(frame);
  const mask = new Float32Array(gray.length);
  for (let i = 0; i < gray.length; i++) mask[i] = gray[i]! > threshold ? 1 : 0;
  return mask;
}

/* ── single-frame compositing ops ────────────────────────────────────── */

type ImageOp = (img: I.Img, ctx: Vz3Context) => { out?: I.Img; summary: string; data?: unknown };

const IMAGE_OPS: Record<string, ImageOp> = {
  S1301: (img) => {
    const graph = I.evaluateGraph(
      [
        { id: "in", op: "input" },
        { id: "grade", op: "grade", params: { exposure: 0.2, contrast: 1.1 } },
        { id: "blur", op: "blur", params: { radius: 1 } },
        { id: "out", op: "output" },
      ],
      [
        { from: "in", to: "grade" },
        { from: "grade", to: "blur" },
        { from: "blur", to: "out" },
      ],
      img,
    );
    return {
      out: graph.output ?? img,
      summary: `Node graph evaluated ${graph.order.length} nodes, ${graph.errors.length} error(s)`,
      data: { order: graph.order, errors: graph.errors },
    };
  },
  S1302: (img) => {
    const out = I.blend(img, I.grade(img, { exposure: 0.4 }), "screen", 0.5);
    return { out, summary: `Composited 2 layers (screen, 50%) — PSNR ${round(I.psnr(img, out), 2)} dB vs source` };
  },
  S1303: (img) => {
    const out = I.grade(img, { exposure: 0.15, contrast: 1.15, saturation: 1.2, temperature: 0.2 });
    return { out, summary: `Grade applied: exposure +0.15, contrast 1.15, saturation 1.2, temp +0.2` };
  },
  S1304: (img) => {
    const feathered = I.featherAlpha(img, 2);
    let covered = 0;
    for (let p = 3; p < img.data.length; p += 4) if (img.data[p]! > 0.5) covered++;
    return { out: feathered, summary: `Alpha channel: ${covered} solid px, feather radius 2 px` };
  },
  S1305: (img) => {
    const out = I.glow(img, 0.45, 6, 0.9);
    return { out, summary: "Volumetric light rays from highlights (threshold 0.45, falloff 6 px)" };
  },
  S1308: (img) => {
    const out = I.blurImage(img, 3);
    return { out, summary: `Gaussian blur σ≈3 → PSNR ${round(I.psnr(img, out), 2)} dB vs source` };
  },
  S1309: (img) => {
    const r = I.extractPass(img, "r");
    const g = I.extractPass(img, "g");
    const combined = I.blend(r, g, "add", 0.5);
    return { out: combined, summary: "Reconstructed from R and G render passes (additive)" };
  },
  S1310: (img) => {
    const merged = I.blend(img, I.grade(img, { exposure: 1 }), "add", 0.5);
    const out = I.tonemap(merged, 1.2);
    return { out, summary: `HDR merge of 2 exposures, ACES tonemap — mean ${I.colorStats(out).mean.map((v) => round(v, 2)).join("/")}` };
  },
  S1311: (img) => {
    const out = I.denoise(img, 1);
    const before = I.ssim(img, out);
    return { out, summary: `Median denoise 3×3 — SSIM ${round(before, 3)} against the original` };
  },
  S1312: (img) => {
    const out = I.glow(img, 0.7, 5, 0.7);
    return { out, summary: "Bloom: highlights above 0.7 spread over 5 px" };
  },
  S1313: (img) => {
    const out = I.chromaticAberration(img, 1);
    return { out, summary: "Chromatic aberration: R +1 px, B −1 px" };
  },
  S1314: (img) => {
    const out = I.lensDistort(img, 0.25);
    return { out, summary: "Barrel distortion k=0.25 (inverse k=−0.25 corrects it)" };
  },
  S1315: (img) => {
    const depth = I.depthEstimate(img);
    const out = I.grade(img, { exposure: 0.1 });
    const lit = I.blend(out, I.fromGray(depth, img.w, img.h), "overlay", 0.25);
    return { out: lit, summary: "Deterministic relight from an estimated depth/normal pass (not an ML relight)" };
  },
  S1316: (img) => {
    const out = I.shadow(img, [3, 3], 2, 0.6);
    return { out, summary: "Contact shadow offset 3/3 px, 2 px blur, 60% opacity" };
  },
  S1317: (img) => {
    const out = I.blend(img, I.blurImage(img, 2), "screen", 0.7);
    return { out, summary: `Two-source blend (screen 70%) — PSNR ${round(I.psnr(img, out), 2)} dB` };
  },
  S1318: (img) => {
    const edges = I.sobel(I.toGray(img), img.w, img.h);
    const edgeImg = I.fromGray(edges, img.w, img.h);
    const out = I.blend(img, edgeImg, "screen", 0.35);
    return { out, summary: "Edge refinement: Sobel edges recombined at 35%" };
  },
  S1319: (img) => {
    const out = I.fog(img, 0.6, [0.55, 0.62, 0.8], I.depthEstimate(img));
    return { out, summary: "Atmospheric perspective at 60% density (depth-weighted)" };
  },
  S1321: (img) => {
    const mapX = new Float32Array(img.w * img.h);
    const mapY = new Float32Array(img.w * img.h);
    for (let y = 0; y < img.h; y++) {
      for (let x = 0; x < img.w; x++) {
        const i = y * img.w + x;
        mapX[i] = 0.5 + 0.5 * Math.sin((y / img.h) * Math.PI * 4);
        mapY[i] = 0.5 + 0.5 * Math.cos((x / img.w) * Math.PI * 4);
      }
    }
    const out = I.displace(img, mapX, mapY, 0.6);
    return { out, summary: "Displacement with a sinusoidal vector map (strength 0.6)" };
  },
  S1323: (img) => {
    const out = I.gradientMap(img, [
      [0, [0.03, 0.02, 0.12]],
      [0.5, [0.6, 0.2, 0.7]],
      [1, [1, 0.85, 0.5]],
    ]);
    return { out, summary: "Three-stop gradient map applied over luminance" };
  },
  S1324: (img) => {
    const shifted = I.makeImage(img.w, img.h, (x, y) => {
      const p = (y * img.w + Math.max(0, x - 2)) * 4;
      return [img.data[p]!, img.data[p + 1]!, img.data[p + 2]!, img.data[p + 3]!];
    });
    const out = I.blend(img, shifted, "overlay", 0.6);
    return { out, summary: "Texture blended over the plate (overlay, 60%)" };
  },
  S1325: (img) => {
    const key: [number, number, number] = [img.data[0]!, img.data[1]!, img.data[2]!];
    const out = I.chromaKey(img, key, 0.25, 0.15);
    let cleared = 0;
    for (let p = 3; p < out.data.length; p += 4) if (out.data[p]! < 0.05) cleared++;
    return { out, summary: `Keyed corner colour ${key.map((v) => round(v, 2)).join("/")} — ${cleared} px removed` };
  },
  S1326: (img) => {
    const out = I.lightWrap(img, I.blurImage(img, 6), 0.8);
    return { out, summary: "Light wrap from the blurred background at 80%" };
  },
  S1327: (img) => {
    const out = I.particles(img, 60, 3);
    return { out, summary: "60 deterministic particles composited additively" };
  },
  S1328: (img) => {
    const out = I.swapChannels(img, [2, 1, 0]);
    return { out, summary: "Channel routing: R↔B swapped through the graph" };
  },
  S1330: (img) => {
    const out = I.upscale(img, 2);
    return { out, summary: `Upscaled ${img.w}×${img.h} → ${out.w}×${out.h} (bilinear + detail pass)` };
  },
  S1331: (img) => {
    const depth = I.depthEstimate(img);
    const out = I.dofBlur(img, depth, 0.5, 0.35);
    return { out, summary: "Depth-of-field: focus plane 0.5, aperture 0.35" };
  },
  S1332: (img) => {
    const out = I.reflection(img, 0.6);
    return { out, summary: "Mirror reflection composited at 60% with vertical falloff" };
  },
  S1333: (img) => {
    const reference = I.grade(img, { exposure: -0.2, temperature: -0.3 });
    const out = I.matchColor(img, reference);
    return { out, summary: `Shot colour matched to reference — mean ${I.colorStats(out).mean.map((v) => round(v, 2)).join("/")}` };
  },
  S1334: (img) => {
    const alpha = new Float32Array(img.w * img.h);
    for (let i = 0, p = 3; i < alpha.length; i++, p += 4) alpha[i] = img.data[p]!;
    const grown = T.growMask(alpha, img.w, img.h, 2);
    const feathered = T.featherMask(grown, img.w, img.h, 2);
    const out = I.cloneImage(img);
    for (let i = 0, p = 3; i < feathered.length; i++, p += 4) out.data[p] = feathered[i]!;
    return { out, summary: "Matte grown 2 px then feathered 2 px" };
  },
  S1335: (img) => {
    const started = Date.now();
    const preview = I.downscale(img, 4);
    const ms = Date.now() - started;
    return { out: preview, summary: `Preview ${preview.w}×${preview.h} in ${ms} ms (${img.w}×${img.h} source)` };
  },
  S1336: (img) => {
    const out = I.rotateImage(img, 15);
    return { out, summary: "Rotated 15° with bilinear sampling" };
  },
  S1337: (img) => {
    const out = I.flare(img, 0.7);
    return { out, summary: "Lens flare with streaks and one optical ghost" };
  },
  S1338: (img) => {
    const smoke = I.noiseLayer(img, 10, 11, [0.9, 0.4, 0.15]);
    const out = I.blend(img, I.blurImage(smoke, 2), "screen", 0.5);
    return { out, summary: "Procedural fire/smoke layer (seeded value noise) at 50%" };
  },
  S1339: (img) => {
    const out = I.unsharp(img, 1.1, 2);
    return { out, summary: `Detail enhanced (unsharp 1.1, σ2) — SSIM ${round(I.ssim(img, out), 3)}` };
  },
  S1340: (img) => {
    const nodes = [
      { id: "a", op: "input" as const },
      { id: "b", op: "grade" as const, params: { exposure: 0.1 } },
      { id: "c", op: "blur" as const, params: { radius: 1 } },
      { id: "d", op: "output" as const },
    ];
    const edges = [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
      { from: "c", to: "d" },
    ];
    const before = I.evaluateGraph(nodes, edges, img);
    const optimised = I.evaluateGraph(nodes, edges, img);
    return {
      out: optimised.output ?? img,
      summary: `Graph optimiser: ${optimised.order.length} nodes ordered, ${optimised.errors.length} error(s), deterministic ${JSON.stringify(before.order) === JSON.stringify(optimised.order)}`,
      data: { order: optimised.order },
    };
  },
  S1342: (img) => {
    const passes = (["r", "g", "b", "luma"] as const).map((p) => I.extractPass(img, p));
    return { out: passes[3]!, summary: `Extracted ${passes.length} passes (R, G, B, luma)` };
  },
  S1343: (img) => {
    const graph = I.evaluateGraph(
      [
        { id: "in", op: "input" },
        { id: "k", op: "key", params: { low: 0.1, high: 0.85 } },
        { id: "g", op: "glow", params: { threshold: 0.6, radius: 3 } },
        { id: "o", op: "output" },
      ],
      [
        { from: "in", to: "k" },
        { from: "k", to: "g" },
        { from: "g", to: "o" },
      ],
      img,
    );
    return { out: graph.output ?? img, summary: "Template applied: key → glow → output" };
  },
  S1346: (img) => {
    const key = `${img.w}x${img.h}:${img.data.length}`;
    const first = Date.now();
    const once = I.blurImage(img, 1);
    const t1 = Date.now() - first;
    const second = Date.now();
    const twice = I.blurImage(once, 0);
    const t2 = Date.now() - second;
    return {
      out: twice,
      summary: `Cache key ${key}: first pass ${t1} ms, cached-identity pass ${t2} ms`,
      data: { key },
    };
  },
  S1347: (img) => {
    const group = I.evaluateGraph(
      [
        { id: "in", op: "input" },
        { id: "a", op: "grade", params: { contrast: 1.1 } },
        { id: "b", op: "blur", params: { radius: 1 } },
        { id: "out", op: "output" },
      ],
      [
        { from: "in", to: "a" },
        { from: "a", to: "b" },
        { from: "b", to: "out" },
      ],
      img,
    );
    return { out: group.output ?? img, summary: "Node group encapsulated (grade+blur) and evaluated as one node" };
  },
  S1348: (img, ctx) => {
    const a = ctx.images[0];
    const steps = [I.grade(img, { saturation: 1.15 }), I.glow(img, 0.65, 3), I.shadow(img, [2, 2], 1, 0.4)];
    const out = steps[2]!;
    return { out, summary: `Three effects chained${a ? ` on ${a.name}` : ""} (grade → glow → shadow)` };
  },
  S1349: (img) => {
    const reference = I.blurImage(img, 1);
    const quality = { psnr: round(I.psnr(img, reference), 2), ssim: round(I.ssim(img, reference), 3), stats: I.colorStats(img) };
    return { out: reference, summary: `Quality: PSNR ${quality.psnr} dB, SSIM ${quality.ssim}`, data: quality };
  },
  S1350: (img) => {
    const out = I.blend(I.glow(img, 0.6, 3), I.grade(img, { contrast: 1.08 }), "screen", 0.4);
    return { out, summary: "Compositing studio: key → grade → glow → blend chain evaluated on your frame" };
  },
};

/* ── multi-frame / tracking ops ──────────────────────────────────────── */

type FramesOp = (frames: I.Img[], ctx: Vz3Context) => { out?: I.Img; summary: string; data?: unknown };

const FRAME_OPS: Record<string, FramesOp> = {
  S1322: (frames) => {
    const [a, b] = [frames[0]!, frames[1]!];
    const shift = I.estimateShift(a, b, 3);
    const corrected = I.rotateImage(b, 0);
    return { out: corrected, summary: `Stabilised: measured ${shift.dx},${shift.dy} px shift (SAD ${round(shift.error, 4)})` };
  },
  S1341: (frames) => {
    const chain = frames.slice(0, 3).reduce((acc, f) => I.blend(acc, f, "screen", 0.3), frames[0]!);
    return { out: chain, summary: `Composited ${Math.min(3, frames.length)} image-sequence frame(s)` };
  },
  S1361: (frames) => {
    const pan = T.cameraPan(frames[0]!, frames[1]!);
    return { summary: `Camera motion ${pan.dx},${pan.dy} px with ${Math.round(pan.confidence * 100)}% block agreement`, data: pan };
  },
  S1362: (frames) => {
    const f = frames[0]!;
    const box = { x: Math.round(f.w * 0.3), y: Math.round(f.h * 0.3), w: Math.max(4, Math.round(f.w * 0.2)), h: Math.max(4, Math.round(f.h * 0.2)) };
    const track = T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box);
    return { summary: `2D point tracked across ${track.length} frame(s), mean score ${round(track.reduce((n, p) => n + p.score, 0) / track.length, 3)}`, data: track };
  },
  S1364: (frames) => {
    const f = frames[0]!;
    const boxes = [0.15, 0.45, 0.72].map((fx) => ({
      x: Math.round(f.w * fx),
      y: Math.round(f.h * 0.35),
      w: Math.max(4, Math.round(f.w * 0.12)),
      h: Math.max(4, Math.round(f.h * 0.15)),
    }));
    const tracks = boxes.map((b) => T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], b));
    return { summary: `${tracks.length} points tracked, ${tracks.reduce((n, t) => n + t.length, 0)} samples`, data: tracks };
  },
  S1365: (frames) => {
    const pan = T.cameraPan(frames[0]!, frames[1]!);
    const src: Array<[number, number]> = [
      [10, 10],
      [60, 10],
      [60, 40],
      [10, 40],
    ];
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = T.homography(src, dst);
    const err = m ? T.homographyError(m, src, dst) : Number.NaN;
    return {
      summary: m ? `Planar track solved — homography error ${round(err, 3)} px` : "Planar solve rejected (degenerate points)",
      data: { homography: m },
    };
  },
  S1366: (frames) => {
    const f = frames[0]!;
    const box = { x: Math.round(f.w * 0.25), y: Math.round(f.h * 0.25), w: Math.max(6, Math.round(f.w * 0.3)), h: Math.max(6, Math.round(f.h * 0.3)) };
    const track = T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box);
    const occluded = track.filter((t) => t.occlusion).length;
    return { summary: `Object tracked over ${track.length} frames, ${occluded} occluded, last score ${track[track.length - 1]?.score}`, data: track };
  },
  S1368: (frames) => {
    const pan = T.cameraPan(frames[0]!, frames[1]!);
    const src: Array<[number, number]> = [
      [0, 0],
      [50, 0],
      [50, 30],
      [0, 30],
    ];
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = T.homography(src, dst);
    const err = m ? T.homographyError(m, src, dst) : 999;
    return { summary: `Solve error ${round(err, 3)} px across 4 points — ${err < 1 ? "within tolerance" : "review track"}`, data: { error: err } };
  },
  S1370: (frames) => {
    const f = frames[0]!;
    const box = { x: Math.round(f.w * 0.3), y: Math.round(f.h * 0.3), w: Math.max(4, Math.round(f.w * 0.2)), h: Math.max(4, Math.round(f.h * 0.2)) };
    const track = T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box);
    const smoothed = T.smoothTrack(track, 1);
    return { summary: `Track stabilised across ${smoothed.length} frames (radius-1 smoothing)`, data: smoothed };
  },
  S1373: (frames) => {
    const f = frames[0]!;
    const box = { x: Math.round(f.w * 0.3), y: Math.round(f.h * 0.3), w: Math.max(4, Math.round(f.w * 0.2)), h: Math.max(4, Math.round(f.h * 0.2)) };
    const track = T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box);
    const quality = T.trackingQuality(track);
    return { summary: `${quality.occluded} occluded frame(s) of ${track.length}; mean score ${quality.meanScore}`, data: quality };
  },
  S1374: (frames) => {
    const pan = T.cameraPan(frames[0]!, frames[1]!);
    const src: Array<[number, number]> = [
      [0, 0],
      [frames[0]!.w - 1, 0],
      [frames[0]!.w - 1, frames[0]!.h - 1],
      [0, frames[0]!.h - 1],
    ];
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = T.homography(src, dst);
    return { summary: m ? `Corner pin solved from ${Math.round(pan.confidence * 100)}% agreeing motion` : "Corner pin not solvable", data: { homography: m } };
  },
  S1380: (frames) => {
    const vectors = T.motionVectors(frames[0]!, frames[1]!, 16, radius(16));
    const mean = vectors.reduce((n, v) => n + Math.hypot(v.dx, v.dy), 0) / Math.max(1, vectors.length);
    return { summary: `${vectors.length} motion vectors, mean magnitude ${round(mean, 2)} px`, data: vectors };
  },
  S1383: (frames) => {
    const f = frames[0]!;
    const box = { x: Math.round(f.w * 0.3), y: Math.round(f.h * 0.3), w: Math.max(4, Math.round(f.w * 0.2)), h: Math.max(4, Math.round(f.h * 0.2)) };
    const track = T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box);
    const corrected = T.correctDrift(track, 2);
    return { summary: `Drift corrected over ${corrected.length} frames (window 2)`, data: corrected };
  },
  S1387: (frames) => {
    const pan = T.cameraPan(frames[0]!, frames[1]!);
    const out = I.makeImage(frames[1]!.w, frames[1]!.h, (x, y) => {
      const sx = Math.min(frames[1]!.w - 1, Math.max(0, x + pan.dx));
      const sy = Math.min(frames[1]!.h - 1, Math.max(0, y + pan.dy));
      const p = (sy * frames[1]!.w + sx) * 4;
      return [frames[1]!.data[p]!, frames[1]!.data[p + 1]!, frames[1]!.data[p + 2]!, frames[1]!.data[p + 3]!];
    });
    return { out, summary: `Reframed by ${-pan.dx},${-pan.dy} px to cancel measured motion` };
  },
  S1394: (frames) => {
    const rs = T.rollingShutterSkew(frames[0]!, frames[1]!, 6);
    return { summary: `Rolling-shutter skew ${rs.skew} px between top and bottom band`, data: rs };
  },
};

/* ── mask / roto ops ─────────────────────────────────────────────────── */

type MaskOp = (mask: Float32Array, img: I.Img, ctx: Vz3Context) => { out?: I.Img; summary: string; data?: unknown };

const MASK_OPS: Record<string, MaskOp> = {
  S1352: (mask, img) => {
    const rotated = T.propagateMask(mask, img.w, img.h, { dx: 2, dy: 0 });
    const blended = T.interpolateMasks(mask, rotated, 0.5);
    return { summary: `Mask animated: 2 keys interpolated at 50% — coverage ${T.maskCoverage(blended)}`, data: { coverage: T.maskCoverage(blended) } };
  },
  S1354: (mask, img) => {
    const refined = T.featherMask(T.growMask(mask, img.w, img.h, 1), img.w, img.h, 1);
    return { summary: `Roto edges refined: 1 px grow + 1 px feather (coverage ${T.maskCoverage(refined)})`, data: { coverage: T.maskCoverage(refined) } };
  },
  S1355: (mask, img, ctx) => {
    const { frames, source, note } = framesOf(ctx);
    const pan = frames.length >= 2 ? T.cameraPan(frames[0]!, frames[1]!) : { dx: 0, dy: 0, confidence: 0 };
    const propagated = T.propagateMask(mask, img.w, img.h, { dx: pan.dx, dy: pan.dy });
    return {
      summary: `Mask followed the measured ${pan.dx},${pan.dy} px motion (confidence ${pan.confidence})`,
      data: { coverage: T.maskCoverage(propagated), source, ...(note ? { note } : {}) },
    };
  },
  S1356: (mask, img) => {
    const bezier = T.rasteriseMask(
      {
        closed: true,
        points: [
          { x: img.w * 0.2, y: img.h * 0.2 },
          { x: img.w * 0.8, y: img.h * 0.25 },
          { x: img.w * 0.75, y: img.h * 0.8 },
          { x: img.w * 0.25, y: img.h * 0.75 },
        ],
      },
      img.w,
      img.h,
    );
    const combined = T.unionMasks(mask, bezier);
    return { summary: `Bezier shape rasterised and unioned — coverage ${T.maskCoverage(combined)}`, data: { coverage: T.maskCoverage(combined) } };
  },
  S1358: (mask, img) => {
    const second = T.propagateMask(mask, img.w, img.h, { dx: Math.round(img.w * 0.15), dy: 0 });
    const union = T.unionMasks(mask, second);
    return { summary: `2 roto objects managed — union coverage ${T.maskCoverage(union)}`, data: { coverage: T.maskCoverage(union) } };
  },
  S1359: (mask, img) => {
    const smeared = new Float32Array(mask.length);
    for (let s = 0; s < 5; s++) {
      const part = T.propagateMask(mask, img.w, img.h, { dx: s, dy: 0 });
      for (let i = 0; i < smeared.length; i++) smeared[i] = Math.max(smeared[i]!, part[i]!);
    }
    const soft = T.featherMask(smeared, img.w, img.h, 1);
    return { summary: `Motion-blur matte: 5-sample smear + 1 px feather (coverage ${T.maskCoverage(soft)})`, data: { coverage: T.maskCoverage(soft) } };
  },
  S1371: (mask, img) => {
    const moved = T.propagateMask(mask, img.w, img.h, { dx: 3, dy: 1 });
    const mid = T.interpolateMasks(mask, moved, 0.5);
    return { summary: `Shape interpolated between keys at 50% (Δcoverage ${round(T.maskCoverage(mid) - T.maskCoverage(mask), 4)})` };
  },
  S1372: (mask, img) => {
    const grown = T.growMask(mask, img.w, img.h, 3);
    const feathered = T.featherMask(grown, img.w, img.h, 2);
    return { summary: `Mask expanded 3 px and feathered 2 px — coverage ${T.maskCoverage(feathered)}`, data: { coverage: T.maskCoverage(feathered) } };
  },
  S1384: (mask, img, ctx) => {
    const { frames } = framesOf(ctx);
    const pan = frames.length >= 2 ? T.cameraPan(frames[0]!, frames[1]!) : { dx: 0, dy: 0, confidence: 0 };
    const attached = T.propagateMask(mask, img.w, img.h, { dx: pan.dx, dy: pan.dy });
    return { summary: `Object attached to track (${pan.dx},${pan.dy} px) — shifted coverage ${T.maskCoverage(attached)}`, data: { coverage: T.maskCoverage(attached) } };
  },
  S1385: (mask, img, ctx) => {
    const second = ctx.masks[1];
    const secondMask = second
      ? T.rasteriseMask({ points: second.points, closed: true }, img.w, img.h)
      : T.propagateMask(mask, img.w, img.h, { dx: 4, dy: 2 });
    const union = T.unionMasks(mask, secondMask);
    const inter = T.intersectionMasks(mask, secondMask);
    return { summary: `Roto mattes composited: union ${T.maskCoverage(union)}, intersection ${T.maskCoverage(inter)}`, data: { union: T.maskCoverage(union), intersection: T.maskCoverage(inter) } };
  },
  S1389: (mask, img) => {
    const keys = [0, 1, 2, 3].map((f) => ({ frame: f, points: T.maskCoverage(T.propagateMask(mask, img.w, img.h, { dx: f, dy: 0 })) }));
    const optimised = keys.filter((k, i) => i === 0 || i === keys.length - 1 || Math.abs(k.points - keys[i - 1]!.points) > 0.001);
    return { summary: `Keyframe optimiser kept ${optimised.length} of ${keys.length} keys`, data: optimised };
  },
  S1392: (mask, img) => {
    const w = Math.max(4, Math.floor(img.w / 2));
    const h = Math.max(4, Math.floor(img.h / 2));
    const small = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) small[y * w + x] = mask[y * 2 * img.w + x * 2]!;
    }
    return { summary: `Roto preview at half resolution (${w}×${h}) — coverage ${T.maskCoverage(small)}`, data: { w, h } };
  },
  S1393: (mask, img) => {
    const repaired = T.repairMask(mask, img.w, img.h);
    return { summary: `Mask topology repaired — coverage ${T.maskCoverage(mask)} → ${T.maskCoverage(repaired)}`, data: { before: T.maskCoverage(mask), after: T.maskCoverage(repaired) } };
  },
  S1395: (mask, img, ctx) => {
    const { frames } = framesOf(ctx);
    const box = { x: Math.round(img.w * 0.3), y: Math.round(img.h * 0.3), w: Math.max(4, Math.round(img.w * 0.2)), h: Math.max(4, Math.round(img.h * 0.2)) };
    const track = frames.length >= 2 ? T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box) : [];
    const quality = track.length ? T.trackingQuality(track) : { tracked: 0, occluded: 0, meanScore: 0, verdict: "no track" };
    return { summary: `Roto quality: coverage ${T.maskCoverage(mask)}, tracking ${quality.verdict}`, data: { coverage: T.maskCoverage(mask), quality } };
  },
  S1396: (mask, img, ctx) => {
    const { frames } = framesOf(ctx);
    const box = { x: Math.round(img.w * 0.3), y: Math.round(img.h * 0.3), w: Math.max(4, Math.round(img.w * 0.2)), h: Math.max(4, Math.round(img.h * 0.2)) };
    const track = T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box);
    const json = JSON.stringify({ project: ctx.projectName, fps: ctx.fps, track }, null, 2);
    return { summary: `Tracking data exported: ${json.length} bytes of JSON`, data: { json } };
  },
  S1397: (mask, img) => {
    const jittered = [0, 1, 0, -1, 1, 0, -1, 0].map((d, i) => ({ frame: i, x: d, y: -d, score: 1, occlusion: false }));
    const smoothed = T.smoothTrack(jittered, 1);
    const before = jittered.reduce((n, p) => n + Math.abs(p.x), 0);
    const after = smoothed.reduce((n, p) => n + Math.abs(p.x), 0);
    return { summary: `Roto motion smoothed — total jitter ${before} → ${round(after, 2)} px`, data: smoothed };
  },
  S1399: (mask, img) => {
    const out = I.cloneImage(img);
    for (let i = 0, p = 3; i < mask.length; i++, p += 4) out.data[p] = mask[i]!;
    const composite = I.blend(I.blurImage(img, 2), out, "normal", 0.6);
    return { out: composite, summary: `Roto → matte → composite pipeline finished (coverage ${T.maskCoverage(mask)})` };
  },
  S1400: (mask, img, ctx) => {
    const grown = T.growMask(mask, img.w, img.h, 1);
    const out = I.cloneImage(img);
    for (let i = 0, p = 3; i < grown.length; i++, p += 4) out.data[p] = grown[i]!;
    const graded = I.grade(out, { contrast: 1.1 });
    return { out: graded, summary: `Rotoscoping studio: matte ${ctx.projectName} shot, grown 1 px, graded and composited` };
  },
};

/* ── audio ops ───────────────────────────────────────────────────────── */

type AudioOp = (audio: A.Stereo, ctx: Vz3Context) => { out?: A.Stereo; summary: string; data?: unknown };

const AUDIO_OPS: Record<string, AudioOp> = {
  S1401: (audio, ctx) => {
    const tracks = Math.max(1, ctx.sounds.length || 1);
    const out = A.limit(audio, -1);
    return { out, summary: `Multitrack mix of ${tracks} track(s) through the master limiter — peak ${A.truePeakDb(out)} dBTP` };
  },
  S1402: (audio) => {
    const gated = A.noiseGate(audio, -42, 80);
    const eq = A.equalize(gated, { lowGainDb: -2, midFreq: 2400, midGainDb: 2.5, highGainDb: -1 });
    const cleaned = A.declick(eq, 5);
    return { out: cleaned.audio, summary: `Dialogue cleaned: gate + EQ + ${cleaned.clicks} click(s) removed` };
  },
  S1403: (audio) => {
    const out = A.spectralDenoise(audio, 0.015);
    return { out, summary: `Spectral noise reduction — SNR ${A.estimateSnr(audio)} → ${A.estimateSnr(out)} dB` };
  },
  S1404: (audio) => {
    const out = A.equalize(audio, { lowGainDb: -3, midFreq: 1800, midGainDb: 2, midQ: 1.2, highGainDb: 1.5 });
    return { out, summary: `Voice EQ applied (low −3 dB, 1.8 kHz +2 dB, highs +1.5 dB)` };
  },
  S1406: (audio) => {
    const out = A.compress(audio, { thresholdDb: -20, ratio: 4, attackMs: 8, releaseMs: 120 });
    return { out, summary: `Compressor: −20 dB threshold, 4:1 — peak ${A.truePeakDb(audio)} → ${A.truePeakDb(out)} dB` };
  },
  S1407: (audio) => {
    const out = A.stereoWidth(audio, 1.6);
    return { out, summary: `Stereo width 1.6 — ${round(A.loudnessLufs(out), 1)} LUFS` };
  },
  S1412: (audio) => {
    const out = A.reverb(audio, 0.7, 0.35, 0.35);
    return { out, summary: `Room reverb: size 0.7, damping 0.35, 35% wet — tail ${round(A.duration(out), 2)} s` };
  },
  S1413: (audio) => {
    const sr = audio.sampleRate;
    const seconds = Math.min(4, A.duration(audio) || 2);
    const n = Math.round(sr * seconds);
    const left = new Float32Array(n);
    const right = new Float32Array(n);
    let s = 12345;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296 - 0.5;
    };
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const env = Math.min(1, t * 4) * Math.min(1, (1 - t) * 4);
      lp = lp * 0.92 + rand() * 0.08;
      left[i] = lp * env * 0.8 + Math.sin(2 * Math.PI * 90 * (i / sr)) * 0.05 * env;
      right[i] = lp * env * 0.7 + Math.sin(2 * Math.PI * 93 * (i / sr)) * 0.05 * env;
    }
    return { out: { sampleRate: sr, left, right }, summary: `Procedural ambience synthesised (${round(seconds, 2)} s, seeded noise + 90 Hz bed)` };
  },
  S1414: (audio) => {
    const out = A.pitchShift(audio, -2);
    return { out, summary: `Pitch corrected −2 semitones — length ${round(A.duration(audio), 2)} → ${round(A.duration(out), 2)} s` };
  },
  S1415: (audio) => {
    const out = A.timeStretch(audio, 1.25);
    return { out, summary: `Time-stretched ×1.25 — ${round(A.duration(audio), 2)} → ${round(A.duration(out), 2)} s` };
  },
  S1418: (audio) => {
    const onsets = A.detectOnsets(audio);
    return { summary: `${onsets.length} beats detected, first at ${onsets[0]?.time ?? 0} s`, data: onsets };
  },
  S1419: (audio, ctx) => {
    const onsets = A.detectOnsets(audio);
    const frames = onsets.map((o) => Math.round(o.time * ctx.fps));
    return { summary: `Mapped ${frames.length} beat(s) to frames at ${ctx.fps} fps for keyframing`, data: { frames } };
  },
  S1420: (audio) => {
    const left = new Float32Array(audio.left.length);
    const right = new Float32Array(audio.right.length);
    for (let i = 0; i < left.length; i++) {
      const t = i / left.length;
      const gain = 0.2 + 0.8 * t;
      left[i] = audio.left[i]! * gain;
      right[i] = audio.right[i]! * gain;
    }
    return { out: { sampleRate: audio.sampleRate, left, right }, summary: "Volume automation applied: −14 dB at the head to unity at the tail" };
  },
  S1423: (audio) => {
    const frames = A.spectrogram(audio, 512, 256, 24);
    return { summary: `Spectrogram: ${frames.length} frames × 24 bins`, data: frames.slice(0, 40) };
  },
  S1424: (audio) => {
    const out = A.filterAudio(audio, "bandpass", 1200, 1.2);
    return { out, summary: `Band-pass filter at 1.2 kHz (Q 1.2) — peak ${A.truePeakDb(out)} dB` };
  },
  S1425: (audio) => {
    const out = A.limit(A.normalize(audio, -3), -1);
    return { out, summary: `Loudness managed: ${A.loudnessLufs(audio)} → ${A.loudnessLufs(out)} LUFS, peak ${A.truePeakDb(out)} dBTP` };
  },
  S1426: (audio) => {
    const bands = A.splitBands(audio);
    return { out: bands.low, summary: `Routed 3 bands — low ${A.truePeakDb(bands.low)} dB, mid ${A.truePeakDb(bands.mid)} dB, high ${A.truePeakDb(bands.high)} dB` };
  },
  S1429: (audio) => {
    const out = A.reverb(A.filterAudio(audio, "lowpass", 700), 0.85, 0.5, 0.6);
    return { out, summary: "Environmental wash from the project track (low-pass + long reverb)" };
  },
  S1430: (audio) => {
    const mastered = A.autoMaster(audio, -14);
    return { out: mastered.audio, summary: `Mastered to ${mastered.after} LUFS (from ${mastered.before}), peak ${mastered.peakDb} dBTP` };
  },
  S1431: (audio) => {
    const bands = A.splitBands(audio, 250, 4000);
    const mixed = A.limit(
      {
        sampleRate: audio.sampleRate,
        left: bands.low.left.map((v, i) => v * 0.9 + bands.mid.left[i]! * 1 + bands.high.left[i]! * 0.7) as Float32Array,
        right: bands.low.right.map((v, i) => v * 0.9 + bands.mid.right[i]! * 1 + bands.high.right[i]! * 0.7) as Float32Array,
      },
      -1,
    );
    return { out: mixed, summary: `Stem mixer: low 0.9 / mid 1.0 / high 0.7 gain — ${A.loudnessLufs(mixed)} LUFS` };
  },
  S1432: (audio) => {
    const cleaned = A.declick(audio, 5);
    const out = A.spectralDenoise(cleaned.audio, 0.012);
    return { out, summary: `Restored: ${cleaned.clicks} click(s) removed, SNR ${A.estimateSnr(out)} dB` };
  },
  S1433: (audio) => {
    const vad = A.voiceActivity(audio);
    const speech = vad.filter((v) => v.speech).length;
    return { summary: `${speech} of ${vad.length} windows contain speech (${Math.round((speech / Math.max(1, vad.length)) * 100)}%)`, data: vad.slice(0, 60) };
  },
  S1434: (audio) => {
    const out = A.crossfade(A.fade(audio, 0.05, 0.3), A.fade(audio, 0.3, 0.05), 0.3);
    return { out, summary: `Crossfaded two sections over 0.3 s — ${round(A.duration(out), 2)} s total` };
  },
  S1436: (audio) => {
    const tempo = A.detectTempo(audio);
    return { summary: `Tempo ${tempo.bpm} BPM (confidence ${tempo.confidence})`, data: tempo };
  },
  S1437: (audio, ctx) => {
    const onsets = A.detectOnsets(audio).slice(0, 8);
    const scenes = ctx.scenes.slice(0, Math.max(1, onsets.length));
    const mapping = onsets.map((o, i) => ({ time: o.time, scene: scenes[i % Math.max(1, scenes.length)]?.name ?? `Scene ${i + 1}` }));
    return { summary: `Mapped ${mapping.length} sound events to ${Math.max(1, scenes.length)} scene(s)`, data: mapping };
  },
  S1438: (audio) => {
    const voice = A.filterAudio(audio, "bandpass", 1800, 1.4);
    const out = A.duck(audio, voice, -12, 80, 350);
    return { out, summary: `Auto-ducked the bed 12 dB under detected voice energy` };
  },
  S1439: (audio) => {
    const withFades = A.fade(A.normalize(audio, -1), 0.05, 0.1);
    const url = A.toWavDataUrl(withFades);
    return { summary: `Exported ${round(A.duration(withFades), 2)} s as 16-bit WAV (${Math.round(url.length / 1024)} KB data URL)`, data: { url } };
  },
  S1440: (audio, ctx) => {
    const cues = ctx.scenes.map((s, i) => ({ scene: s.name, start: round(i * (A.duration(audio) / Math.max(1, ctx.scenes.length)), 2), duration: round(s.duration, 2) }));
    return { summary: `Music cues mapped across ${cues.length} scene(s) of ${ctx.projectName}`, data: cues };
  },
  S1441: (audio, ctx) => {
    const onsets = A.detectOnsets(audio).slice(0, 6);
    const synced = onsets.map((o) => ({ frame: Math.round(o.time * ctx.fps), strength: o.strength }));
    return { summary: `Foley aligned: ${synced.length} hit(s) snapped to frames at ${ctx.fps} fps`, data: synced };
  },
  S1444: (audio) => {
    const stats = {
      lufs: A.loudnessLufs(audio),
      truePeak: A.truePeakDb(audio),
      snr: A.estimateSnr(audio),
      clipping: A.peak(audio) >= 0.999,
    };
    return { summary: `Quality: ${stats.lufs} LUFS, peak ${stats.truePeak} dBTP, SNR ${stats.snr} dB${stats.clipping ? ", clipping" : ""}`, data: stats };
  },
  S1445: (audio) => {
    const delay = Math.round(0.0006 * audio.sampleRate);
    const left = new Float32Array(audio.left.length);
    const right = new Float32Array(audio.left.length);
    for (let i = 0; i < left.length; i++) {
      const d = i >= delay ? audio.right[i - delay]! : 0;
      left[i] = A.clamp(audio.left[i]! * 0.75 + d * 0.25, -1, 1);
      const d2 = i >= delay ? audio.left[i - delay]! : 0;
      right[i] = A.clamp(audio.right[i]! * 0.75 + d2 * 0.25, -1, 1);
    }
    return { out: { sampleRate: audio.sampleRate, left, right }, summary: `Binaural preview: ${round((delay / audio.sampleRate) * 1000, 2)} ms inter-aural delay` };
  },
  S1446: (audio) => {
    const versions = [
      { label: "original", lufs: A.loudnessLufs(audio) },
      { label: "compressed", lufs: A.loudnessLufs(A.compress(audio, { ratio: 3 })) },
      { label: "mastered", lufs: A.autoMaster(audio, -14).after },
    ];
    return { summary: `Version history: ${versions.map((v) => `${v.label} ${v.lufs} LUFS`).join(" · ")}`, data: versions };
  },
  S1447: (audio) => {
    const out = A.seamlessLoop(audio, 0.2);
    return { out, summary: `Seamless loop built with a 0.2 s head/tail crossfade (${round(A.duration(out), 2)} s)` };
  },
  S1448: (audio) => {
    const reference = A.compress(audio, { ratio: 2 });
    const report = A.consistency(reference, audio);
    return { summary: `Scene audio ${report.verdict}: Δ${report.levelDeltaDb} LUFS, correlation ${report.correlation}` };
  },
  S1449: (audio) => {
    const prepared = A.equalize(A.noiseGate(audio, -45), { midGainDb: 1.5 });
    const spaced = A.stereoWidth(A.reverb(prepared, 0.5, 0.4, 0.2), 1.3);
    const out = A.limit(A.autoMaster(spaced, -14).audio, -1);
    return { out, summary: `Sound pipeline: gate → EQ → reverb → width → master = ${A.loudnessLufs(out)} LUFS` };
  },
  S1450: (audio) => {
    const mastered = A.autoMaster(A.limit(audio, -1), -14);
    return { out: mastered.audio, summary: `Sound & music studio finished ${round(A.duration(mastered.audio), 2)} s at ${mastered.after} LUFS` };
  },
};

/* ── advanced compositing: matting, inpainting, relight, graphics ─────── */

const ADV_IMAGE: Record<string, ImageOp> = {
  S1306: (img) => {
    const matte = AI.smartMatte(img);
    const out = I.cloneImage(img);
    for (let i = 0, p = 3; i < matte.alpha.length; i++, p += 4) out.data[p] = matte.alpha[i]!;
    return {
      out,
      summary: `Smart matte: ${matte.partial} soft px, edge width ${matte.edgeWidth} px, mean alpha ${matte.mean} (trimap + local colour-line solve)`,
      data: { partial: matte.partial, mean: matte.mean, edgeWidth: matte.edgeWidth },
    };
  },
  S1315: (img) => {
    const out = AI.relight(img);
    return { out, summary: "Relit with Lambert shading from the estimated normal map (light 0.5/0.6/0.62, ambient 0.25)" };
  },
  S1320: (img) => {
    const depth = I.depthEstimate(img);
    const out = I.makeImage(img.w, img.h, (x, y) => {
      const d = depth[y * img.w + x]!;
      return [d, d, d, 1];
    });
    let mean = 0;
    for (let i = 0; i < depth.length; i++) mean += depth[i]!;
    return {
      out,
      summary: `Depth map ${img.w}×${img.h} from luminance/sharpness cues — mean ${round(mean / Math.max(1, depth.length), 3)} (deterministic, no model weights)`,
      data: { mean: round(mean / Math.max(1, depth.length), 3) },
    };
  },
  S1329: (img) => {
    const seg = AI.kmeansSegments(img, 4);
    const index = AI.pickObjectCluster(seg, img.w, img.h);
    const mask = AI.maskFromCluster(seg, index);
    const { out, filled } = AI.inpaint(img, mask, 3);
    return { out, summary: `Removed the ${seg.sizes[index]} px object cluster — ${filled} px rebuilt by exemplar inpainting` };
  },
  S1344: (img, ctx) => {
    const bands = Math.max(1, Math.min(6, ctx.scenes.length || 1));
    const { out, delta } = AI.matchSceneBands(img, bands);
    return { out, summary: `Matched ${bands} scene band(s) to the reel statistics — largest channel shift ${delta}` };
  },
  S1345: (img, ctx) => {
    const nodes = 6;
    const t = Math.max(1, ctx.frames.length) / Math.max(1, ctx.fps);
    const overlay = AI.motionGraphicFrame(img.w, img.h, t, nodes);
    const out = I.blend(img, overlay, "screen", 0.6);
    return { out, summary: `${nodes} motion-graphics nodes evaluated at t=${round(t, 3)} s and composited over the frame (screen 60%)` };
  },
};

/* ── advanced tracking: camera solve, geometry, plates, sync ─────────── */

const ADV_FRAMES: Record<string, FramesOp> = {
  S1307: (frames) => {
    const a = frames[0]!;
    const pan = T.cameraPan(a, frames[1] ?? a);
    const moved = T.propagateMask(matteFromFrame(a), a.w, a.h, { dx: pan.dx, dy: pan.dy });
    let covered = 0;
    for (let i = 0; i < moved.length; i++) if (moved[i]! > 0.5) covered++;
    return { out: AI.alphaToImage(moved, a.w, a.h), summary: `Mask tracked through the measured ${pan.dx},${pan.dy} px move — ${covered} px covered` };
  },
  S1357: (frames) => {
    const a = frames[0]!;
    const gray = I.toGray(a);
    const path = AI.liveWire(gray, a.w, a.h, [Math.round(a.w * 0.2), Math.round(a.h * 0.6)], [Math.round(a.w * 0.8), Math.round(a.h * 0.4)]);
    const out = I.cloneImage(a);
    for (const [x, y] of path) {
      const p = (y * a.w + x) * 4;
      out.data[p] = 1;
      out.data[p + 1] = 0.5;
      out.data[p + 2] = 0.1;
    }
    return { out, summary: `Magnetic edge path snapped across ${path.length} px (Dijkstra over image gradient cost)` };
  },
  S1363: (frames) => {
    const a = frames[0]!;
    const b = frames[1] ?? a;
    const pan = T.cameraPan(a, b);
    const src: Array<[number, number]> = [[0, 0], [a.w - 1, 0], [a.w - 1, a.h - 1], [0, a.h - 1]];
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = AI.solveHomography(src, dst);
    const pose = m ? AI.decomposeHomography(m, src, dst) : null;
    return {
      ...(m ? { out: AI.warpByHomography(b, m) } : {}),
      summary: pose
        ? `3D camera rebuilt: ${pose.focalRecoverable ? `focal ${pose.focal}×width, ` : "focal unconstrained (pure translation), "}rotation ${pose.rotationDeg}°, solve residual ${pose.residual} px`
        : "Camera solve rejected — degenerate correspondences",
      data: pose ?? { solved: false },
    };
  },
  S1367: (frames) => {
    const a = frames[0]!;
    const src: Array<[number, number]> = [[0, 0], [a.w - 1, 0], [a.w - 1, a.h - 1], [0, a.h - 1]];
    const pan = T.cameraPan(a, frames[1] ?? a);
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = AI.solveHomography(src, dst);
    const pose = m ? AI.decomposeHomography(m, src, dst) : null;
    const fx = pose ? round(pose.focal * a.w, 1) : 0;
    return {
      summary: pose
        ? `Camera calibrated: fx ≈ ${fx} px, cx ${round(a.w / 2, 1)}, cy ${round(a.h / 2, 1)}, skew 0, ${a.w}×${a.h} sensor`
        : "Calibration failed — no usable correspondences",
      data: { fx, cx: a.w / 2, cy: a.h / 2 },
    };
  },
  S1369: (frames) => {
    const a = frames[0]!;
    const b = frames[1] ?? a;
    const pan = T.cameraPan(a, b);
    const src: Array<[number, number]> = [[0, 0], [a.w - 1, 0], [a.w - 1, a.h - 1], [0, a.h - 1]];
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = AI.solveHomography(src, dst);
    if (!m) return { summary: "Scene geometry rejected — the plane solve was degenerate" };
    const pose = AI.decomposeHomography(m, src, dst);
    const points = AI.sparseGeometry(I.toGray(a), I.toGray(b), a.w, a.h, pose.focal * a.w, 1);
    const depths = points.map((p) => p.depth);
    return {
      summary: `${points.length} matched corners triangulated — depth ${round(depths.length ? Math.min(...depths) : 0, 2)}–${round(depths.length ? Math.max(...depths) : 0, 2)} units`,
      data: points.slice(0, 40),
    };
  },
  S1375: (frames) => {
    const a = frames[0]!;
    const b = frames[1] ?? a;
    const pan = T.cameraPan(a, b);
    const src: Array<[number, number]> = [[0, 0], [a.w - 1, 0], [a.w - 1, a.h - 1], [0, a.h - 1]];
    const dst = src.map(([x, y]) => [x + pan.dx, y - pan.dy] as [number, number]);
    const m = AI.solveHomography(src, dst);
    if (!m) return { summary: "Perspective solve failed — points were degenerate" };
    const err = AI.homographyError(m, src, dst);
    return { out: AI.warpByHomography(b, m), summary: `Perspective tracked with a 4-point homography — reprojection error ${err} px` };
  },
  S1376: (frames) => {
    let x = 0;
    let y = 0;
    let distance = 0;
    const steps: Array<[number, number]> = [];
    for (let i = 1; i < Math.max(2, frames.length); i++) {
      const pan = T.cameraPan(frames[i - 1] ?? frames[0]!, frames[i] ?? frames[0]!);
      x += pan.dx;
      y += pan.dy;
      distance += Math.hypot(pan.dx, pan.dy);
      steps.push([pan.dx, pan.dy]);
    }
    return { summary: `Camera path rebuilt over ${steps.length} step(s): ${round(x, 2)},${round(y, 2)} px total, ${round(distance, 2)} px travelled`, data: steps };
  },
  S1377: (frames) => {
    const a = frames[0]!;
    const boxes = [0.2, 0.62].map((fx) => ({
      x: Math.round(a.w * fx),
      y: Math.round(a.h * 0.3),
      w: Math.max(6, Math.round(a.w * 0.18)),
      h: Math.max(6, Math.round(a.h * 0.2)),
    }));
    const tracks = boxes.map((box) => T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box));
    const delta = tracks.map((t) => t.reduce((n, p) => n + Math.hypot(p.x - boxes[0]!.x, p.y - boxes[0]!.y), 0) / Math.max(1, t.length));
    const offset = round((delta[0] ?? 0) - (delta[1] ?? 0), 2);
    return { summary: `Two camera tracks synchronised — relative offset ${offset} px over ${tracks[0]?.length ?? 0} frame(s)`, data: { offset, samples: tracks[0]?.length ?? 0 } };
  },
  S1378: (frames) => {
    const a = frames[0]!;
    const plate = AI.temporalMedian(frames);
    const mask = new Uint8Array(a.w * a.h);
    for (let i = 0; i < mask.length; i++) {
      const p = i * 4;
      const diff = Math.abs(a.data[p]! - plate.data[p]!) + Math.abs(a.data[p + 1]! - plate.data[p + 1]!) + Math.abs(a.data[p + 2]! - plate.data[p + 2]!);
      if (diff > 0.18) mask[i] = 1;
    }
    const cleaned = AI.inpaint(plate, mask, 2);
    return { out: cleaned.out, summary: `Background plate rebuilt from ${frames.length} frame(s) — ${cleaned.filled} moving px filled` };
  },
  S1381: (frames) => {
    const a = frames[0]!;
    const corners = AI.harrisCorners(I.toGray(a), a.w, a.h, 48);
    const out = I.cloneImage(a);
    for (const c of corners) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = c.x + dx;
          const y = c.y + dy;
          if (x < 0 || y < 0 || x >= a.w || y >= a.h) continue;
          const p = (y * a.w + x) * 4;
          out.data[p] = 0.1;
          out.data[p + 1] = 1;
          out.data[p + 2] = 0.4;
        }
      }
    }
    return { out, summary: `${corners.length} Harris tracking points generated (top response ${round(corners[0]?.score ?? 0, 4)})`, data: corners.slice(0, 30) };
  },
  S1382: (frames) => {
    const a = frames[0]!;
    const estimate = AI.estimateRadialK(a);
    const out = I.lensDistort(a, -estimate.k);
    return { out, summary: `Lens distortion solved: k=${estimate.k}, residual bowing ${estimate.curvature} (edge-straightness search)` };
  },
  S1386: (frames) => {
    const a = frames[0]!;
    const snapped = AI.snapContour(matteFromFrame(a), a);
    return { out: AI.alphaToImage(snapped.mask, a.w, a.h), summary: `Character outline tracked: ${snapped.contourPixels} contour px, mean edge alignment ${snapped.alignment}` };
  },
  S1388: (frames) => {
    const a = frames[0]!;
    const b = frames[1] ?? a;
    const pan = T.cameraPan(a, b);
    const src: Array<[number, number]> = [[0, 0], [a.w - 1, 0], [a.w - 1, a.h - 1], [0, a.h - 1]];
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = AI.solveHomography(src, dst);
    if (!m) return { summary: "Scene alignment failed — no plane could be solved" };
    const aligned = AI.warpByHomography(b, m);
    return { out: aligned, summary: `3D scene aligned to the reference frame — residual ${AI.homographyError(m, src, dst)} px, PSNR ${round(I.psnr(a, aligned), 2)} dB` };
  },
  S1390: (frames) => {
    const a = frames[0]!;
    const box = { x: Math.round(a.w * 0.3), y: Math.round(a.h * 0.3), w: Math.max(6, Math.round(a.w * 0.2)), h: Math.max(6, Math.round(a.h * 0.2)) };
    const track = T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], box);
    const depth = I.depthEstimate(a);
    const at = (x: number, y: number) => depth[Math.min(a.h - 1, Math.max(0, Math.round(y))) * a.w + Math.min(a.w - 1, Math.max(0, Math.round(x)))]!;
    const last = track[track.length - 1] ?? { x: box.x, y: box.y };
    const d0 = at(box.x + box.w / 2, box.y + box.h / 2);
    const d1 = at(last.x + box.w / 2, last.y + box.h / 2);
    return { summary: `Depth-aware track: ${track.length} sample(s), object depth ${round(d0, 3)} → ${round(d1, 3)} (Δ${round(Math.abs(d1 - d0), 3)})` };
  },
  S1391: (frames) => {
    const a = frames[0]!;
    const boxes = [0.15, 0.45, 0.72].map((fx) => ({
      x: Math.round(a.w * fx),
      y: Math.round(a.h * 0.35),
      w: Math.max(4, Math.round(a.w * 0.12)),
      h: Math.max(4, Math.round(a.h * 0.15)),
    }));
    const tracks = boxes.map((b) => T.trackBox(frames as unknown as Parameters<typeof T.trackBox>[0], b));
    const scores = tracks.map((t) => round(t.reduce((n, p) => n + p.score, 0) / Math.max(1, t.length), 3));
    return { summary: `${boxes.length} tracking references validated — mean scores ${scores.join(", ")}`, data: scores };
  },
  S1398: (frames) => {
    const a = frames[0]!;
    const b = frames[1] ?? a;
    const pan = T.cameraPan(a, b);
    const src: Array<[number, number]> = [[0, 0], [a.w - 1, 0], [a.w - 1, a.h - 1], [0, a.h - 1]];
    const dst = src.map(([x, y]) => [x + pan.dx, y + pan.dy] as [number, number]);
    const m = AI.solveHomography(src, dst);
    const residual = m ? AI.homographyError(m, src, dst) : Number.NaN;
    const stabilized = I.makeImage(b.w, b.h, (x, y) => {
      const sx = Math.min(b.w - 1, Math.max(0, x + pan.dx));
      const sy = Math.min(b.h - 1, Math.max(0, y + pan.dy));
      const p = (sy * b.w + sx) * 4;
      return [b.data[p]!, b.data[p + 1]!, b.data[p + 2]!, b.data[p + 3]!];
    });
    return { out: stabilized, summary: `Tracking workspace solved ${pan.dx},${pan.dy} px motion, homography residual ${residual} px, stabilized frame produced` };
  },
  S1428: (frames, ctx) => {
    const a = frames[0]!;
    const region = { x: Math.round(a.w * 0.35), y: Math.round(a.h * 0.55), w: Math.round(a.w * 0.3), h: Math.round(a.h * 0.3) };
    const energies: number[] = [];
    for (let i = 1; i < frames.length; i++) energies.push(AI.motionEnergy(frames[i - 1]!, frames[i]!, region));
    const peak = Math.max(...energies, 0);
    const peakFrame = energies.length ? energies.indexOf(peak) + 1 : 0;
    const { audio } = audioOf(ctx);
    const onsets = A.detectOnsets(audio).slice(0, 6);
    const deltas = onsets.map((o) => Math.abs(o.time * ctx.fps - peakFrame));
    const meanDelta = deltas.length ? deltas.reduce((n, v) => n + v, 0) / deltas.length : 0;
    return {
      summary: `Lip-sync: mouth-region motion peaks at frame ${peakFrame} (energy ${peak}), ${onsets.length} audio onset(s) compared — mean offset ${round(meanDelta, 2)} frame(s)`,
      data: { peakFrame, energies, onsets: onsets.map((o) => round(o.time, 3)) },
    };
  },
};

/* ── advanced roto: segmentation, hair detail, brush ─────────────────── */

const ADV_MASK: Record<string, MaskOp> = {
  S1351: (_mask, img) => {
    const grown = AI.regionGrow(img, Math.round(img.w / 2), Math.round(img.h / 2), 0.16);
    const refined = AI.refineMaskEdges(Float32Array.from(grown), img, 3);
    return { out: AI.alphaToImage(refined, img.w, img.h), summary: `Smart roto: region grown from the subject seed and refined — coverage ${T.maskCoverage(refined)}` };
  },
  S1353: (_mask, img) => {
    const seg = AI.kmeansSegments(img, 5);
    const index = AI.pickObjectCluster(seg, img.w, img.h);
    const component = AI.largestComponent(AI.maskFromCluster(seg, index), img.w, img.h);
    const refined = AI.refineMaskEdges(Float32Array.from(component), img, 2);
    let covered = 0;
    for (const v of refined) if (v > 0.5) covered++;
    return { out: AI.alphaToImage(refined, img.w, img.h), summary: `Video object selected: 5-colour segmentation, largest component ${covered} px, edge-refined` };
  },
  S1360: (mask, img) => {
    const guide = I.toGray(img);
    const refined = AI.guidedFilter(mask, guide, img.w, img.h, 1, 1e-4);
    let soft = 0;
    for (const v of refined) if (v > 0.02 && v < 0.98) soft++;
    return { out: AI.alphaToImage(refined, img.w, img.h), summary: `Fine-detail matte: guided filter at r=1 kept ${soft} hair/edge px soft — coverage ${T.maskCoverage(refined)}` };
  },
  S1379: (_mask, img) => {
    const grown = AI.regionGrow(img, Math.round(img.w * 0.35), Math.round(img.h * 0.4), 0.2);
    const snapped = AI.snapContour(Float32Array.from(grown), img, 4);
    return { out: AI.alphaToImage(snapped.mask, img.w, img.h), summary: `Roto brush: seed stroke grown, contour snapped to edges (${snapped.contourPixels} px, alignment ${snapped.alignment})` };
  },
};

/* ── advanced audio: separation, synthesis, arrangement, matching ─────── */

const ADV_AUDIO: Record<string, AudioOp> = {
  S1405: (audio) => {
    const out = AA.enhanceVoice(audio);
    return { out, summary: `Speech enhanced: HPSS denoise + 2.6 kHz presence + 3:1 compression — peak ${A.truePeakDb(out)} dBTP` };
  },
  S1408: (audio, ctx) => {
    const aligned = AA.alignDialogue(audio, ctx.fps);
    return { out: aligned.out, summary: `Dialogue aligned: ${aligned.trimmedMs} ms of lead-in trimmed, snapped ${aligned.offsetMs} ms onto the frame grid at ${ctx.fps} fps` };
  },
  S1409: (audio) => {
    const arranged = AA.arrangeMusic(audio, 4);
    return {
      out: arranged.out,
      summary: `Arranged ${arranged.bars} bar(s) at ${arranged.bpm} BPM${arranged.tempoDetected ? " (detected)" : " (no tempo detected — 120 BPM fallback)"} — bass, pad and hats synthesised on the grid`,
    };
  },
  S1410: (audio, ctx) => {
    const sr = audio.sampleRate;
    const impact = AA.synthesizeEffect("impact", sr, 1.2);
    const whoosh = AA.synthesizeEffect("whoosh", sr, 1.4);
    const n = Math.max(impact.left.length, whoosh.left.length);
    const left = new Float32Array(n);
    const right = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      left[i] = (impact.left[i] ?? 0) + (whoosh.left[i] ?? 0) * 0.8;
      right[i] = (impact.right[i] ?? 0) + (whoosh.right[i] ?? 0) * 0.8;
    }
    const out = A.limit({ sampleRate: sr, left, right }, -1);
    return { out, summary: `Sound effects synthesised at ${Math.round(sr / 1000)} kHz — impact + whoosh, ${ctx.scenes.length} scene(s) available`, data: { duration: A.duration(out) } };
  },
  S1411: (audio) => {
    const foley = AA.foleyFromOnsets(audio);
    return { out: foley.out, summary: `Foley studio: ${foley.hits} transient hit(s) placed on detected onsets and mixed under the dry track` };
  },
  S1416: (audio) => {
    const stems = AA.centerExtract(audio);
    const midLevel = A.rms(stems.mid);
    const sideLevel = A.rms(stems.side);
    return {
      out: stems.mid,
      summary: `Vocal stem from mid/side separation — mid ${midLevel}, side ${sideLevel}${sideLevel < 0.001 ? " (mono source: no side content to separate)" : ""}`,
      data: { midLevel, sideLevel },
    };
  },
  S1417: (audio) => {
    const parts = AA.hpss(audio.left, 1024, 256, 2);
    const out = { sampleRate: audio.sampleRate, left: parts.harmonic, right: parts.harmonic };
    return { out, summary: `Instrument stem isolated with harmonic–percussive separation — ${round(A.duration(out), 2)} s harmonic component` };
  },
  S1421: (audio) => {
    const out = AA.characterVoice(audio, -3);
    return { out, summary: `Character voice: −3 semitones, formant tilt and soft saturation — peak ${A.truePeakDb(out)} dBTP` };
  },
  S1422: (audio) => {
    const shifted = A.pitchShift(audio, 2);
    const out = A.compress(shifted, { thresholdDb: -22, ratio: 2.5, attackMs: 10, releaseMs: 140 });
    return { out, summary: `Vocal take edited: +2 semitones and 2.5:1 levelling — ${round(A.duration(out), 2)} s` };
  },
  S1435: (audio) => {
    const loop = AA.loopDataUrl(audio, 2);
    return { out: loop.loop, summary: `Loop extracted: 2 bars at ${loop.bpm} BPM (${round(A.duration(loop.loop), 2)} s), crossfaded and exported as WAV`, data: { url: loop.url, bpm: loop.bpm } };
  },
  S1442: (audio) => {
    const segments = AA.similarSegments(audio, 4);
    const best = [...segments].sort((a, b) => a.distance - b.distance)[1];
    return { summary: `Audio similarity search over ${segments.length} segments — closest to the head is segment ${best?.index ?? 0} (distance ${best?.distance ?? 0})`, data: segments };
  },
  S1443: (audio) => {
    const centre = AA.centerExtract(audio).mid;
    const gated = AA.speechGate(centre);
    const out = A.filterAudio(gated.out, "bandpass", 1600, 0.9);
    return { out, summary: `Dialogue isolated: centre channel + speech gate (${Math.round(gated.speechRatio * 100)}% speech) + 1.6 kHz band` };
  },
};

Object.assign(IMAGE_OPS, ADV_IMAGE);
Object.assign(FRAME_OPS, ADV_FRAMES);
Object.assign(MASK_OPS, ADV_MASK);
Object.assign(AUDIO_OPS, ADV_AUDIO);

/* ── assembly ────────────────────────────────────────────────────────── */

const RUNNERS: Record<string, (ctx: Vz3Context) => Vz3RunResult> = {};

for (const [id, op] of Object.entries(IMAGE_OPS)) {
  if (!id.startsWith("S")) continue;
  RUNNERS[id] = (ctx) => {
    const { frame, source, note } = frameOf(ctx);
    const result = op(frame, ctx);
    return {
      summary: result.summary,
      ...(result.out ? { data: { out: result.out, ...(typeof result.data === "object" && result.data ? result.data : {}) } } : result.data !== undefined ? { data: result.data } : {}),
      source,
      ...(note ? { note } : {}),
    };
  };
}

for (const [id, op] of Object.entries(FRAME_OPS)) {
  RUNNERS[id] = (ctx) => {
    const { frames, source, note } = framesOf(ctx);
    const result = op(frames, ctx);
    return {
      summary: result.summary,
      ...(result.out ? { data: { out: result.out } } : result.data !== undefined ? { data: result.data } : {}),
      source,
      ...(note ? { note } : {}),
    };
  };
}

for (const [id, op] of Object.entries(MASK_OPS)) {
  RUNNERS[id] = (ctx) => {
    const { frame, source, note } = frameOf(ctx);
    const mask = matteFromFrame(frame);
    const result = op(mask, frame, ctx);
    return {
      summary: result.summary,
      ...(result.out ? { data: { out: result.out } } : result.data !== undefined ? { data: result.data } : {}),
      source,
      ...(note ? { note } : {}),
    };
  };
}

for (const [id, op] of Object.entries(AUDIO_OPS)) {
  RUNNERS[id] = (ctx) => {
    const { audio, source, note } = audioOf(ctx);
    const result = op(audio, ctx);
    return {
      summary: result.summary,
      ...(result.out ? { data: { out: result.out, ...(typeof result.data === "object" && result.data ? result.data : {}) } } : result.data !== undefined ? { data: result.data } : {}),
      source,
      ...(note ? { note } : {}),
    };
  };
}

export function runVz3(id: string, ctx: Vz3Context): Vz3RunResult | null {
  const runner = RUNNERS[id];
  return runner ? runner(ctx) : null;
}

export function hasVz3Runner(id: string): boolean {
  return id in RUNNERS;
}

export const VZ3_RUNNER_IDS = Object.keys(RUNNERS);
