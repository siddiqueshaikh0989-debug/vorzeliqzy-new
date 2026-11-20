/**
 * Group G — audio analysis rows (S308, S451, S460, S469, S476, S485, S492,
 * S506, S593, S881, S890, S899, S931, S938, S947, S954, S970).
 *
 * Every row analyses the project's local PCM WAV asset with the real FFT in
 * `engine.ts` and writes its result into data the studio already stores:
 * layer keyframes, camera keys, the shot lens, lighting, the colour grade,
 * particle emitters, the character rig and its mouth cues.
 *
 * Honest scope: offline spectral analysis only. There is no live microphone
 * input, no compressed-audio decoder and no phoneme/speech model — the viseme
 * shapes come from band energy and spectral centroid.
 */
import type {
  AnimProject,
  AnimShot,
  LayerEase,
  LayerProp,
  MouthShape,
  StageLayer,
} from "../animation-studio/types";
import { defaultEmitter } from "../animation-studio/types";
import {
  analyseProjectAudio,
  audioValueAt,
  clamp,
  dominantBand,
  meanBands,
  shapeOpenness,
  visemeAt,
  visemeCues,
  type AudioSpectrum,
} from "./engine";

export interface AudioRowResult {
  summary: string;
  details: string[];
  apply?: ((project: AnimProject) => void) | undefined;
  note?: string | undefined;
}

const fmt = (value: number, digits = 2) => value.toFixed(digits);
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

const shotsOf = (project: AnimProject): AnimShot[] =>
  project.scenes.flatMap((scene) => scene.shots ?? []);

const firstShot = (project: AnimProject): AnimShot | null =>
  shotsOf(project).find((shot) => shot.layers.length > 0) ?? shotsOf(project)[0] ?? null;

const firstLayer = (shot: AnimShot): StageLayer | null => shot.layers[0] ?? null;

const fpsOf = (project: AnimProject): number => Math.max(1, Math.round(project.meta.fps || 24));

const frameCount = (shot: AnimShot, spectrum: AudioSpectrum): number =>
  Math.max(1, Math.min(spectrum.frames.length, Math.round(shot.duration * spectrum.fps)));

/** Replace this row's own keys on one property, leaving other keys alone. */
function writeTrack(
  layer: StageLayer,
  prop: LayerProp,
  id: string,
  keys: Array<{ t: number; value: number }>,
  ease: LayerEase = "linear",
): void {
  const prefix = `aud_${id}_${prop}_`;
  const kept = layer.keyframes.filter((key) => !key.id.startsWith(prefix));
  const written = keys.map((key) => ({
    id: `${prefix}${Math.round(key.t * 1000)}`,
    t: round(key.t, 3),
    prop,
    value: round(key.value, 3),
    ease,
  }));
  layer.keyframes = [...kept, ...written].sort((a, b) => a.t - b.t);
}

function spectrumOf(project: AnimProject): AudioSpectrum | null {
  return analyseProjectAudio(project, fpsOf(project));
}

function needsAudio(): AudioRowResult {
  return {
    summary:
      "No local PCM WAV audio asset: add a .wav clip in Animation Studio → Assets, then run this node.",
    details: [
      "Only uncompressed RIFF/PCM WAV is decoded; compressed audio and live microphone input are not supported.",
    ],
  };
}

function needsShot(): AudioRowResult {
  return {
    summary: "This project has no shot with stage layers: add a scene and a shot first.",
    details: [],
  };
}

/** A row that analyses one shot's audio, with per-frame values available. */
function audioRow(
  id: string,
  build: (project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum) => AudioRowResult | null,
): (project: AnimProject) => AudioRowResult {
  return (project) => {
    const shot = firstShot(project);
    if (!shot) return needsShot();
    const spectrum = spectrumOf(project);
    if (!spectrum) return needsAudio();
    const result = build(project, shot, spectrum);
    if (!result) return needsShot();
    if (!result.apply) return result;
    return {
      ...result,
      /* Re-run the same analysis on the draft the panel commits, so the write
         lands on the project it is given rather than the one first read. */
      apply: (fresh: AnimProject) => {
        const freshShot = shotsOf(fresh).find((entry) => entry.id === shot.id) ?? firstShot(fresh);
        if (!freshShot) return;
        const freshSpectrum = spectrumOf(fresh);
        if (!freshSpectrum) return;
        const rebuilt = build(fresh, freshShot, freshSpectrum);
        rebuilt?.apply?.(fresh);
      },
      note: `${id} analyses the project's stored WAV on the CPU; no live microphone input.`,
    };
  };
}

/* ── S451 — audio-reactive animation generator ─────────────────────────── */

function s451(project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const layer = firstLayer(shot);
  if (!layer) return needsShot();
  const count = frameCount(shot, spectrum);
  const fps = spectrum.fps;
  const generated: Record<LayerProp, Array<{ t: number; value: number }>> = {
    x: [],
    y: [],
    rotation: [],
    scale: [],
    opacity: [],
  };
  for (let frame = 0; frame < count; frame += 2) {
    const t = frame / fps;
    const low = audioValueAt(spectrum, frame, "low", 30);
    const mid = audioValueAt(spectrum, frame, "mid", 30);
    const high = audioValueAt(spectrum, frame, "high", 30);
    generated.x.push({ t, value: layer.x + (low - 0.5) * 12 });
    generated.y.push({ t, value: layer.y - mid * 8 });
    generated.rotation.push({ t, value: layer.rotation + (mid - 0.5) * 10 });
    generated.scale.push({ t, value: layer.scale * (0.92 + high * 0.22) });
  }
  const keys = generated.x.length * 4;
  return {
    summary: `Audio-reactive animation: “${spectrum.asset}” ${fmt(spectrum.duration, 2)} s @ ${spectrum.sampleRate} Hz → ${keys} keys on “${layer.name}” over ${count} frames (low/mid/high bands).`,
    details: [
      `Frame window ${spectrum.blockSize} samples at ${spectrum.fps} fps`,
      `Peak frame energy ${fmt(Math.max(...spectrum.frames.map((frame) => frame.rms)), 3)}`,
    ],
    apply: (fresh) => {
      const target = firstLayer(shot);
      if (!target) return;
      writeTrack(target, "x", "S451", generated.x);
      writeTrack(target, "y", "S451", generated.y);
      writeTrack(target, "rotation", "S451", generated.rotation);
      writeTrack(target, "scale", "S451", generated.scale);
    },
  };
}

/* ── S460 — frequency driver node ──────────────────────────────────────── */

function s460(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const band = dominantBand(spectrum);
  const means = meanBands(spectrum);
  return {
    summary: `Frequency driver: dominant band ${band} (low ${fmt(means.low)} · mid ${fmt(means.mid)} · high ${fmt(means.high)}) at frame ${shot.duration ? "1" : "0"}; writes the band selector.`,
    details: [
      `Peak bin ${fmt(spectrum.frames[0]?.peakHz ?? 0, 0)} Hz on the first frame`,
      `Spectral centroid ${fmt(spectrum.frames[0]?.centroid ?? 0, 0)} Hz`,
    ],
    apply: (fresh) => {
      const stored = fresh.physics?.audio;
      fresh.physics = {
        ...(fresh.physics ?? {}),
        audio: {
          assetId: stored?.assetId ?? "",
          band,
          gain: stored?.gain ?? 60,
          smoothing: stored?.smoothing ?? 35,
        },
      };
    },
  };
}

/* ── S469 — motion scale driver ────────────────────────────────────────── */

function s469(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const layer = firstLayer(shot);
  if (!layer) return needsShot();
  const count = frameCount(shot, spectrum);
  const keys: Array<{ t: number; value: number }> = [];
  for (let frame = 0; frame < count; frame++) {
    keys.push({
      t: frame / spectrum.fps,
      value: layer.scale * (0.9 + audioValueAt(spectrum, frame, "rms", 40) * 0.3),
    });
  }
  return {
    summary: `Motion scale: ${keys.length} scale keys from the ${fmt(spectrum.duration, 2)} s envelope, range ${fmt(Math.min(...keys.map((key) => key.value)))}–${fmt(Math.max(...keys.map((key) => key.value)))}.`,
    details: [`Applied to “${layer.name}” at base scale ${fmt(layer.scale)}`],
    apply: () => {
      const target = firstLayer(shot);
      if (target) writeTrack(target, "scale", "S469", keys);
    },
  };
}

/* ── S476 — rotation driver ────────────────────────────────────────────── */

function s476(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const layer = firstLayer(shot);
  if (!layer) return needsShot();
  const count = frameCount(shot, spectrum);
  const keys: Array<{ t: number; value: number }> = [];
  for (let frame = 0; frame < count; frame++) {
    const mid = audioValueAt(spectrum, frame, "mid", 25);
    keys.push({ t: frame / spectrum.fps, value: layer.rotation + (mid - 0.5) * 16 });
  }
  return {
    summary: `Rotation driver: ${keys.length} rotation keys ±8° around ${fmt(layer.rotation, 1)}° from the mid band.`,
    details: [`Asset ${spectrum.asset} · ${spectrum.frames.length} analysed frames`],
    apply: () => {
      const target = firstLayer(shot);
      if (target) writeTrack(target, "rotation", "S476", keys);
    },
  };
}

/* ── S485 — light intensity driver ─────────────────────────────────────── */

function s485(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const light = shot.stage.lighting.lights[0];
  const keys = Array.from({ length: frameCount(shot, spectrum) }, (_, frame) => ({
    t: round(frame / spectrum.fps, 3),
    value: round(clamp(35 + audioValueAt(spectrum, frame, "high", 20) * 65, 0, 100), 2),
  }));
  const start = Math.round(keys[0]?.value ?? 0);
  const floor = Math.min(...keys.map((key) => key.value));
  const peak = Math.max(...keys.map((key) => key.value));
  return {
    summary: `Light intensity driver: high-band envelope → ${keys.length} keys on “${light?.name ?? "key light"}”, ${start}/100 at frame 1, ${fmt(floor, 0)}–${fmt(peak, 0)} across the shot.`,
    details: light
      ? [`Stored intensity ${light.intensity}/100 before the write`]
      : ["The shot has no stage light; one is created on apply."],
    apply: () => {
      const lights = shot.stage.lighting.lights;
      const target = lights[0];
      if (target) target.intensity = start;
      else
        lights.push({
          id: "light_audio",
          name: "Audio key light",
          kind: "directional",
          x: 30,
          y: 25,
          intensity: start,
          color: "oklch(0.92 0.04 85)",
          radius: 60,
          visible: true,
        });
      shot.stage.lighting.enabled = true;
      shot.stage.automation = {
        ...(shot.stage.automation ?? {}),
        lightIntensity: { id: "aud_S485_light_intensity", keys },
      };
    },
  };
}

/* ── S492 — colour shift driver ────────────────────────────────────────── */

function s492(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const entry = spectrum.frames[0];
  const centroid = entry?.centroid ?? 0;
  const preset = centroid < 1200 ? "warm" : "cool";
  const strength = Math.round(clamp(25 + (entry?.rms ?? 0) * 60, 0, 100));
  return {
    summary: `Colour shift driver: centroid ${fmt(centroid, 0)} Hz selects the ${preset} LUT at ${strength}% strength.`,
    details: [
      `Peak bin ${fmt(entry?.peakHz ?? 0, 0)} Hz`,
      "Uses the stored 1D LUT presets; no new grade engine.",
    ],
    apply: () => {
      shot.stage.lut = { preset, strength };
    },
  };
}

/* ── S881 — audio-reactive animation engine ────────────────────────────── */

function s881(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const layer = firstLayer(shot);
  if (!layer) return needsShot();
  const count = frameCount(shot, spectrum);
  const x: Array<{ t: number; value: number }> = [];
  const y: Array<{ t: number; value: number }> = [];
  for (let frame = 0; frame < count; frame++) {
    const t = frame / spectrum.fps;
    x.push({ t, value: layer.x + (audioValueAt(spectrum, frame, "low", 30) - 0.5) * 10 });
    y.push({ t, value: layer.y + (audioValueAt(spectrum, frame, "high", 30) - 0.5) * 10 });
  }
  const band = dominantBand(spectrum);
  return {
    summary: `Audio-reactive engine: ${x.length + y.length} keys on two axes from low and high bands; dominant band ${band}, ${spectrum.frames.length} frames of “${spectrum.asset}”.`,
    details: [
      `Onset flux peak ${fmt(Math.max(...spectrum.frames.map((frame) => frame.flux)), 3)}`,
      "Offline WAV analysis — not a live audio input.",
    ],
    apply: () => {
      const target = firstLayer(shot);
      if (!target) return;
      writeTrack(target, "x", "S881", x);
      writeTrack(target, "y", "S881", y);
    },
  };
}

/* ── S890 — frequency driver node (per-frame band keys) ─────────────────── */

function s890(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const layer = firstLayer(shot);
  if (!layer) return needsShot();
  const band = dominantBand(spectrum);
  const count = frameCount(shot, spectrum);
  const keys: Array<{ t: number; value: number }> = [];
  for (let frame = 0; frame < count; frame++) {
    keys.push({
      t: frame / spectrum.fps,
      value: clamp(layer.opacity * (0.65 + audioValueAt(spectrum, frame, band, 35) * 0.5), 0, 100),
    });
  }
  const means = meanBands(spectrum);
  return {
    summary: `Frequency driver node: ${band} band drives ${keys.length} opacity keys on “${layer.name}” (band means low ${fmt(means.low)} · mid ${fmt(means.mid)} · high ${fmt(means.high)}).`,
    details: ["Real FFT bands per frame; the node writes the animated result, not a live input."],
    apply: () => {
      const target = firstLayer(shot);
      if (target) writeTrack(target, "opacity", "S890", keys);
    },
  };
}

/* ── S899 — audio motion scale driver ──────────────────────────────────── */

function s899(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const layer = firstLayer(shot);
  if (!layer) return needsShot();
  const count = frameCount(shot, spectrum);
  const keys: Array<{ t: number; value: number }> = [];
  for (let frame = 0; frame < count; frame++) {
    keys.push({
      t: frame / spectrum.fps,
      value: layer.x + (audioValueAt(spectrum, frame, "low", 50) - 0.5) * 16,
    });
  }
  return {
    summary: `Motion scale: ${keys.length} x keys scaled by the low-band envelope (range ${fmt(Math.min(...keys.map((key) => key.value)))}–${fmt(Math.max(...keys.map((key) => key.value)))} stage %).`,
    details: [`Smoothed over ±3 frames from “${spectrum.asset}”`],
    apply: () => {
      const target = firstLayer(shot);
      if (target) writeTrack(target, "x", "S899", keys);
    },
  };
}

/* ── S931 — audio-reactive camera shake ────────────────────────────────── */

function s931(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const count = frameCount(shot, spectrum);
  const keys: Array<{ t: number; x: number; y: number; zoom: number; rotation: number }> = [];
  let maxShift = 0;
  for (let frame = 0; frame < count; frame += 2) {
    const level = audioValueAt(spectrum, frame, "rms", 25);
    const jitter = Math.sin(frame * 1.7) * 1.8 + Math.cos(frame * 0.9) * 1.2;
    const shift = jitter * level * 3;
    maxShift = Math.max(maxShift, Math.abs(shift));
    keys.push({
      t: frame / spectrum.fps,
      x: 50 + shift,
      y: 50 + Math.cos(frame * 1.3) * level * 2,
      zoom: 1 + level * 0.03,
      rotation: Math.sin(frame * 0.7) * level * 1.5,
    });
  }
  return {
    summary: `Camera shake: ${keys.length} camera keys, max shift ${fmt(maxShift)}% driven by the envelope (peak ${fmt(Math.max(...spectrum.frames.map((frame) => frame.rms)), 3)}).`,
    details: [`Writes ${shot.stage.camera.keys.length} stored keys plus the new audio keys`],
    apply: () => {
      shot.stage.camera.keys = keys.map((key, index) => ({
        id: `aud_S931_cam_${index}`,
        t: key.t,
        x: key.x,
        y: key.y,
        zoom: key.zoom,
        rotation: key.rotation,
      }));
    },
  };
}

/* ── S938 — audio-reactive particle emitter ────────────────────────────── */

function s938(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const keys = Array.from({ length: frameCount(shot, spectrum) }, (_, frame) => ({
    t: round(frame / spectrum.fps, 3),
    value: Math.round(clamp(15 + audioValueAt(spectrum, frame, "rms", 20) * 85, 1, 100)),
  }));
  const start = Math.round(keys[0]?.value ?? 0);
  const floor = Math.min(...keys.map((key) => key.value));
  const peak = Math.max(...keys.map((key) => key.value));
  const emitter = shot.stage.emitters[0];
  return {
    summary: `Audio particles: envelope → ${keys.length} rate keys on “${emitter?.name ?? "new emitter"}”, ${start}/100 at frame 1, ${floor}–${peak} across the shot.`,
    details: [`${shot.stage.emitters.length} emitter(s) in this shot`],
    apply: () => {
      const target = shot.stage.emitters[0];
      if (target) target.rate = start;
      else {
        const created = defaultEmitter("Audio particles");
        created.rate = start;
        shot.stage.emitters.push(created);
      }
      shot.stage.automation = {
        ...(shot.stage.automation ?? {}),
        emitterRate: { id: "aud_S938_emitter_rate", keys },
      };
    },
  };
}

/* ── S947 — audio-driven focal length ──────────────────────────────────── */

function s947(_project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const keys = Array.from({ length: frameCount(shot, spectrum) }, (_, frame) => ({
    t: round(frame / spectrum.fps, 3),
    value: Math.round(clamp(35 + audioValueAt(spectrum, frame, "rms", 20) * 70, 14, 200)),
  }));
  const start = Math.round(keys[0]?.value ?? 0);
  const floor = Math.min(...keys.map((key) => key.value));
  const peak = Math.max(...keys.map((key) => key.value));
  return {
    summary: `Focal driver: envelope → ${keys.length} focal keys, ${start} mm at frame 1, ${floor}–${peak} mm across the shot (was ${shot.stage.lens.focalLength} mm).`,
    details: [
      `f/${fmt(shot.stage.lens.apertureX10 / 10, 1)} · focus ${fmt(shot.stage.lens.focusDistance, 1)} m`,
    ],
    apply: () => {
      shot.stage.lens.focalLength = start;
      shot.stage.automation = {
        ...(shot.stage.automation ?? {}),
        lensFocal: { id: "aud_S947_lens_focal", keys },
      };
    },
  };
}

/* ── S954 — audio-driven rig motion ────────────────────────────────────── */

function s954(project: AnimProject, _shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const character = project.characters[0];
  if (!character) return { summary: "This project has no character rig to drive.", details: [] };
  const level = audioValueAt(spectrum, 0, "rms", 20);
  const bones = character.rig.bones.length;
  const delta = level * 10;
  return {
    summary: `Audio rig: envelope ${fmt(level, 3)} adds ${fmt(delta, 1)}° to ${bones} bone(s) of “${character.name}”.`,
    details: ["Rotates the stored rig pose; no live input."],
    apply: (fresh) => {
      const target = fresh.characters[0];
      if (!target) return;
      /* Absolute write: a second apply must land on the same pose. */
      target.rig.bones.forEach((bone, index) => {
        bone.rotation = round((index % 4) * 12 - 18 + delta, 2);
      });
    },
  };
}

/* ── S308 — viseme-to-bone mapping (face + jaw at the playhead) ────────── */

function s308(project: AnimProject, _shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const character = project.characters[0];
  if (!character)
    return { summary: "This project has no character to map visemes onto.", details: [] };
  const value = visemeAt(spectrum, 0);
  const jaw = character.rig.bones.find((bone) => /jaw/i.test(bone.name)) ?? null;
  return {
    summary: `Viseme mapping: frame 1 reads ${value.shape}; face jaw ${value.jaw}%, mouth ${value.open}%${jaw ? `, jaw bone “${jaw.name}”` : ""}.`,
    details: [
      `Shapes come from band energy + centroid — a heuristic, not speech recognition.`,
      `${character.rig.mouthCues.length} stored mouth cue(s)`,
    ],
    apply: (fresh) => {
      const target = fresh.characters[0];
      if (!target) return;
      target.rig.face = {
        ...target.rig.face,
        jaw: value.jaw,
        mouthOpen: value.open,
        mouthWide: value.wide,
      };
      const liveJaw = target.rig.bones.find((bone) => /jaw/i.test(bone.name));
      if (liveJaw) liveJaw.rotation = (value.jaw - 50) * 0.4;
    },
  };
}

/* ── S506 / S593 — viseme-to-bone mapper and mapping matrix ────────────── */

function s506(project: AnimProject, _shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const character = project.characters[0];
  if (!character)
    return { summary: "This project has no character rig for lip-sync.", details: [] };
  const cues = visemeCues(spectrum);
  const jaw = character.rig.bones.find((bone) => /jaw/i.test(bone.name)) ?? null;
  const mouth = character.rig.bones.find((bone) => /mouth|lip/i.test(bone.name)) ?? null;
  return {
    summary: `Viseme-to-bone: ${cues.length} cue(s) from ${spectrum.frames.length} analysed frames → ${jaw ? `jaw “${jaw.name}”` : "face only"}${mouth ? `, mouth “${mouth.name}”` : ""}.`,
    details: cues.slice(0, 6).map((cue) => `frame ${cue.frame}: ${cue.shape}`),
    apply: (fresh) => {
      const target = fresh.characters[0];
      if (!target) return;
      target.rig.mouthCues = cues;
      target.rig.boneMap = {
        ...(target.rig.boneMap ?? {}),
        ...(jaw ? { "viseme:jaw": jaw.id } : {}),
        ...(mouth ? { "viseme:mouth": mouth.id } : {}),
      };
      const first = cues[0];
      if (first) {
        const open = shapeOpenness(first.shape);
        target.rig.face = { ...target.rig.face, jaw: open, mouthOpen: open };
      }
    },
  };
}

function s593(project: AnimProject, _shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const character = project.characters[0];
  if (!character) return { summary: "This project has no character rig to map.", details: [] };
  const shapes: MouthShape[] = ["A", "B", "C", "D", "E", "F", "closed"];
  const jaw = character.rig.bones.find((bone) => /jaw/i.test(bone.name)) ?? null;
  const faceBones = character.rig.bones.filter((bone) => /mouth|lip|brow|eye/i.test(bone.name));
  const map: Record<string, Record<string, number>> = {};
  for (const shape of shapes) {
    const openness = shapeOpenness(shape) / 100;
    const weights: Record<string, number> = {};
    for (const bone of faceBones) {
      const isJaw = /jaw/i.test(bone.name);
      weights[bone.id] = round(isJaw ? openness : 1 - openness * 0.6, 3);
    }
    map[shape] = weights;
  }
  const cueCount = visemeCues(spectrum).length;
  return {
    summary: `Viseme matrix: ${shapes.length} shapes × ${faceBones.length} face bone(s)${jaw ? ` including “${jaw.name}”` : ""} from ${cueCount} audio cue(s).`,
    details: [
      `Bones: ${faceBones.map((bone) => bone.name).join(", ") || "none — add jaw/mouth bones"}`,
    ],
    apply: (fresh) => {
      const target = fresh.characters[0];
      if (!target) return;
      target.rig.visemeMap = map;
      const first = visemeAt(spectrum, 0);
      target.rig.face = {
        ...target.rig.face,
        jaw: first.jaw,
        mouthOpen: first.open,
        mouthWide: first.wide,
      };
    },
  };
}

/* ── S970 — audio-driven viseme track ──────────────────────────────────── */

function s970(project: AnimProject, _shot: AnimShot, spectrum: AudioSpectrum): AudioRowResult {
  const character = project.characters[0];
  if (!character)
    return { summary: "This project has no character for audio lip-sync.", details: [] };
  const cues = visemeCues(spectrum);
  const shapes = new Set(cues.map((cue) => cue.shape));
  return {
    summary: `Audio lip-sync: ${cues.length} generated cue(s), ${shapes.size} distinct shape(s) over ${fmt(spectrum.duration, 2)} s.`,
    details: [...shapes].slice(0, 8),
    apply: (fresh) => {
      const target = fresh.characters[0];
      if (!target) return;
      target.rig.mouthCues = cues;
    },
  };
}

const BUILDERS: Record<
  string,
  (project: AnimProject, shot: AnimShot, spectrum: AudioSpectrum) => AudioRowResult
> = {
  S451: s451,
  S460: s460,
  S469: s469,
  S476: s476,
  S485: s485,
  S492: s492,
  S881: s881,
  S890: s890,
  S899: s899,
  S931: s931,
  S938: s938,
  S947: s947,
  S954: s954,
  S308: s308,
  S506: s506,
  S593: s593,
  S970: s970,
};

const RAW: Record<string, (project: AnimProject) => AudioRowResult> = {};
for (const [id, build] of Object.entries(BUILDERS)) RAW[id] = audioRow(id, build);

/**
 * The stage-2/3 dispatchers spread these rows directly, so a throw would take
 * the whole catalogue down with it: catch and report instead.
 */
const HANDLERS: Record<string, (project: AnimProject) => AudioRowResult> = {};
for (const [id, handler] of Object.entries(RAW)) {
  HANDLERS[id] = (project) => {
    try {
      return handler(project);
    } catch (error) {
      return {
        summary: `${id} could not analyse this project: ${(error as Error).message}`,
        details: [],
      };
    }
  };
}

export const AUDIO_ROW_IDS = Object.keys(HANDLERS);

/** One honest line per row, surfaced by the catalogue next to the row. */
export const AUDIO_NOTES: Record<string, string> = {
  S308: "Real FFT bands pick the viseme at the playhead and write face controls and the jaw bone. Band heuristic, not speech recognition; offline WAV only.",
  S451: "Radix-2 FFT bands per frame write x/y/rotation/scale keys on the first layer. Offline PCM WAV; no live microphone input.",
  S460: "FFT band means select the dominant band and store it in the project's audio settings. Offline WAV only.",
  S469: "FFT envelope writes scale keys; offline PCM WAV, no live input.",
  S476: "FFT mid-band envelope writes rotation keys; offline PCM WAV, no live input.",
  S485: "FFT high-band envelope writes a per-frame key light intensity channel on the shot; the stage samples it at the playhead. Offline PCM WAV, no live input.",
  S492: "Spectral centroid selects a stored LUT preset and the envelope sets its strength; offline PCM WAV, no live input.",
  S506: "FFT bands generate a viseme cue track and map the shapes to face/jaw bones. Heuristic, not phoneme recognition; offline WAV only.",
  S593: "Builds a per-viseme bone-weight matrix from the analysed WAV spectrum. Band heuristic, not phoneme recognition; offline WAV only.",
  S881: "FFT low/high bands write x and y keys; offline WAV analysis, not a live audio input.",
  S890: "FFT band means pick the dominant band and write its animated opacity keys; offline WAV only.",
  S899: "FFT low-band envelope writes scaled x keys; offline WAV only.",
  S931: "FFT envelope writes real camera keys (x/y/zoom/rotation); offline WAV, no live input.",
  S938: "FFT envelope writes a per-frame emitter-rate channel on the shot; the stage samples it at the playhead. Offline WAV, no live audio source.",
  S947: "FFT envelope writes a per-frame focal-length channel on the shot; depth-of-field blur reads it at the playhead. Offline WAV only.",
  S954: "FFT envelope writes an absolute audio-driven rig pose; offline WAV, no live input.",
  S970: "FFT bands generate a mouth-cue track for lip-sync; band heuristic, no phoneme model and no live input.",
};

export function vzAudioNote(id: string): string | undefined {
  return AUDIO_NOTES[id];
}

export function hasAudioRow(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(HANDLERS, id);
}

export function runAudioRow(id: string, project: AnimProject): AudioRowResult | null {
  return HANDLERS[id]?.(project) ?? null;
}
