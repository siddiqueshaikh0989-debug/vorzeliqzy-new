/**
 * Group G — audio analysis engine.
 *
 * The project already stored PCM WAV assets and a one-pole envelope sampler.
 * What was missing is a real spectral analysis: a radix-2 FFT per timeline
 * frame, three band energies, a spectral centroid and onset flux, plus a
 * heuristic viseme estimator derived from those bands.
 *
 * Everything here is CPU and deterministic. The viseme mapping is a band /
 * centroid heuristic — it is not speech recognition and does not claim a
 * phoneme model. Only local PCM WAV assets are read; compressed audio and live
 * microphone input remain unsupported and are reported as such by the rows.
 */
import type { AnimProject, MouthCue, MouthShape } from "../animation-studio/types";

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeBase64(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, "");
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (const char of clean) {
    const value = BASE64.indexOf(char);
    if (value < 0) continue;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[index++] = (buffer >> bits) & 0xff;
    }
  }
  return out.subarray(0, index);
}

export interface PcmAudio {
  name: string;
  sampleRate: number;
  channels: number;
  /** Mono mixdown, -1..1. */
  samples: Float32Array;
}

/** Decode a base64 (or data URL) RIFF/PCM WAV into mono float samples. */
export function decodeWavBase64(input: string): PcmAudio | null {
  if (!input || input.length < 64) return null;
  const payload = input.includes(",") ? input.slice(input.indexOf(",") + 1) : input;
  const bytes = decodeBase64(payload);
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (offset: number) =>
    String.fromCharCode(
      bytes[offset] ?? 0,
      bytes[offset + 1] ?? 0,
      bytes[offset + 2] ?? 0,
      bytes[offset + 3] ?? 0,
    );
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let offset = 12;
  let sampleRate = 44100;
  let channels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataLength = 0;
  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    if (id === "fmt ") {
      channels = view.getUint16(offset + 10, true) || 1;
      sampleRate = view.getUint32(offset + 12, true) || 44100;
      bitsPerSample = view.getUint16(offset + 22, true) || 16;
    } else if (id === "data") {
      dataStart = offset + 8;
      dataLength = Math.min(size, bytes.length - dataStart);
      break;
    }
    offset += 8 + size + (size % 2);
  }
  if (dataStart < 0 || dataLength <= 0) return null;
  if (bitsPerSample !== 8 && bitsPerSample !== 16) return null;
  const bytesPerSample = bitsPerSample / 8;
  const sampleCount = Math.floor(dataLength / bytesPerSample / channels);
  if (sampleCount < 8) return null;
  const samples = new Float32Array(sampleCount);
  for (let index = 0; index < sampleCount; index++) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel++) {
      const at = dataStart + (index * channels + channel) * bytesPerSample;
      sum +=
        bitsPerSample === 8 ? ((bytes[at] ?? 128) - 128) / 128 : view.getInt16(at, true) / 32768;
    }
    samples[index] = sum / channels;
  }
  return { name: "audio", sampleRate, channels, samples };
}

/** The first local PCM WAV asset on the project, or null. */
export function projectAudio(project: AnimProject): PcmAudio | null {
  const asset = (project.assets ?? []).find(
    (entry) => entry.kind === "audio" && typeof entry.data === "string" && entry.data.length > 64,
  );
  if (!asset || !asset.data) return null;
  const decoded = decodeWavBase64(asset.data);
  if (!decoded) return null;
  return { ...decoded, name: asset.name };
}

/** In-place iterative radix-2 Cooley–Tukey FFT. `re`/`im` must be power-of-two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      re[i] = re[j]!;
      re[j] = tr;
      const ti = im[i]!;
      im[i] = im[j]!;
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wr = Math.cos(angle);
    const wi = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k]!;
        const ai = im[i + k]!;
        const br = re[i + k + len / 2]!;
        const bi = im[i + k + len / 2]!;
        const tr = br * cr - bi * ci;
        const ti = br * ci + bi * cr;
        re[i + k] = ar + tr;
        im[i + k] = ai + ti;
        re[i + k + len / 2] = ar - tr;
        im[i + k + len / 2] = ai - ti;
        const nextCr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nextCr;
      }
    }
  }
}

/** Hann-windowed magnitude spectrum of one power-of-two block. */
export function magnitudeSpectrum(block: Float32Array): Float64Array {
  const size = block.length;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
    re[i] = (block[i] ?? 0) * window;
  }
  fft(re, im);
  const half = size / 2;
  const out = new Float64Array(half);
  for (let bin = 0; bin < half; bin++) {
    out[bin] = Math.hypot(re[bin]!, im[bin]!) / half;
  }
  return out;
}

export type AudioBand = "low" | "mid" | "high";

export interface BandLevels {
  low: number;
  mid: number;
  high: number;
}

const BAND_RANGES: Record<AudioBand, [number, number]> = {
  low: [20, 250],
  mid: [250, 2000],
  high: [2000, 8000],
};

/** Mean magnitude inside a frequency band, plus the spectral centroid. */
export function bandLevels(
  magnitudes: Float64Array,
  sampleRate: number,
  blockSize: number,
): BandLevels & { centroid: number; peakHz: number } {
  const binHz = sampleRate / blockSize;
  const energy = (band: AudioBand) => {
    const [from, to] = BAND_RANGES[band];
    const first = Math.max(1, Math.floor(from / binHz));
    const last = Math.min(magnitudes.length - 1, Math.ceil(to / binHz));
    let sum = 0;
    let count = 0;
    for (let bin = first; bin <= last; bin++) {
      sum += magnitudes[bin] ?? 0;
      count += 1;
    }
    return count ? sum / count : 0;
  };
  let weighted = 0;
  let total = 0;
  let peakBin = 1;
  let peak = 0;
  for (let bin = 1; bin < magnitudes.length; bin++) {
    const value = magnitudes[bin] ?? 0;
    weighted += value * bin * binHz;
    total += value;
    if (value > peak) {
      peak = value;
      peakBin = bin;
    }
  }
  return {
    low: energy("low"),
    mid: energy("mid"),
    high: energy("high"),
    centroid: total > 0 ? weighted / total : 0,
    peakHz: peakBin * binHz,
  };
}

export interface AudioFrame {
  frame: number;
  /** 0..1, normalised across the analysed clip. */
  rms: number;
  low: number;
  mid: number;
  high: number;
  /** Hz — energy-weighted mean frequency. */
  centroid: number;
  /** Hz — strongest bin. */
  peakHz: number;
  /** 0..1 spectral flux against the previous frame. */
  flux: number;
}

export interface AudioSpectrum {
  asset: string;
  sampleRate: number;
  duration: number;
  fps: number;
  blockSize: number;
  frames: AudioFrame[];
}

const BLOCK = 1024;

/** Analyse every timeline frame of the project's WAV asset. */
export function analyseProjectAudio(project: AnimProject, fps = 24): AudioSpectrum | null {
  const audio = projectAudio(project);
  if (!audio) return null;
  const rate = Math.max(1, Math.round(fps));
  const perFrame = Math.max(BLOCK, Math.round(audio.sampleRate / rate));
  const total = Math.max(1, Math.ceil(audio.samples.length / perFrame));
  const block = new Float32Array(BLOCK);
  const raw: Array<{ rms: number } & BandLevels & { centroid: number; peakHz: number }> = [];
  let previous: Float64Array | null = null;
  const flux: number[] = [];
  for (let index = 0; index < total; index++) {
    /* The block is the centred window of this frame's samples, so a tone that
       starts mid-frame is still measured inside the frame it belongs to. */
    const start = index * perFrame;
    const centre = Math.min(
      audio.samples.length - BLOCK,
      start + Math.floor(perFrame / 2) - BLOCK / 2,
    );
    const from = Math.max(0, centre);
    let sum = 0;
    for (let i = 0; i < BLOCK; i++) {
      const sample = audio.samples[from + i] ?? 0;
      block[i] = sample;
      sum += sample * sample;
    }
    const rms = Math.sqrt(sum / BLOCK);
    const magnitudes = magnitudeSpectrum(block);
    const bands = bandLevels(magnitudes, audio.sampleRate, BLOCK);
    let delta = 0;
    if (previous) {
      for (let bin = 1; bin < magnitudes.length; bin++) {
        const diff = (magnitudes[bin] ?? 0) - (previous[bin] ?? 0);
        if (diff > 0) delta += diff;
      }
    }
    previous = magnitudes;
    flux.push(delta);
    raw.push({ rms, ...bands });
  }
  const peakRms = Math.max(1e-6, ...raw.map((entry) => entry.rms));
  const peakLow = Math.max(1e-6, ...raw.map((entry) => entry.low));
  const peakMid = Math.max(1e-6, ...raw.map((entry) => entry.mid));
  const peakHigh = Math.max(1e-6, ...raw.map((entry) => entry.high));
  const peakFlux = Math.max(1e-6, ...flux);
  return {
    asset: audio.name,
    sampleRate: audio.sampleRate,
    duration: audio.samples.length / audio.sampleRate,
    fps: rate,
    blockSize: BLOCK,
    frames: raw.map((entry, frame) => ({
      frame,
      rms: entry.rms / peakRms,
      low: entry.low / peakLow,
      mid: entry.mid / peakMid,
      high: entry.high / peakHigh,
      centroid: entry.centroid,
      peakHz: entry.peakHz,
      flux: (flux[frame] ?? 0) / peakFlux,
    })),
  };
}

export type AudioValue = "rms" | AudioBand | "flux";

/** Smoothed audio value (0..1) at a shot frame, optionally smoothed. */
export function audioValueAt(
  spectrum: AudioSpectrum,
  frame: number,
  value: AudioValue = "rms",
  smoothing = 0,
): number {
  const index = Math.max(0, Math.min(spectrum.frames.length - 1, Math.round(frame)));
  const window = Math.max(0, Math.round((smoothing / 100) * 6));
  let sum = 0;
  let count = 0;
  for (let offset = -window; offset <= window; offset++) {
    const entry = spectrum.frames[index + offset];
    if (entry) {
      sum += entry[value];
      count += 1;
    }
  }
  return count ? sum / count : 0;
}

/** Mean level of each band across the clip, for band selection. */
export function meanBands(spectrum: AudioSpectrum): BandLevels {
  const frames = Math.max(1, spectrum.frames.length);
  let low = 0;
  let mid = 0;
  let high = 0;
  for (const frame of spectrum.frames) {
    low += frame.low;
    mid += frame.mid;
    high += frame.high;
  }
  return { low: low / frames, mid: mid / frames, high: high / frames };
}

export function dominantBand(spectrum: AudioSpectrum): AudioBand {
  const means = meanBands(spectrum);
  if (means.low >= means.mid && means.low >= means.high) return "low";
  if (means.mid >= means.high) return "mid";
  return "high";
}

export interface VisemeValue {
  shape: MouthShape;
  /** 0..100 mouth opening. */
  open: number;
  /** 0..100 width. */
  wide: number;
  /** 0..100 jaw drop. */
  jaw: number;
}

/**
 * Heuristic viseme from band energy and spectral centroid. Closed when the
 * frame is near-silent; wide shapes for bright frames, open shapes for
 * low-band-heavy frames. This is a band heuristic, not phoneme recognition.
 */
export function visemeAt(spectrum: AudioSpectrum, frame: number): VisemeValue {
  const entry =
    spectrum.frames[Math.max(0, Math.min(spectrum.frames.length - 1, Math.round(frame)))] ??
    spectrum.frames[0]!;
  const open = clamp(entry.rms * 1.4, 0, 1);
  const wide = clamp((entry.centroid - 500) / 2500, 0, 1);
  const jaw = clamp(open * 0.9, 0, 1);
  let shape: MouthShape = "closed";
  if (entry.rms >= 0.08) {
    if (entry.centroid >= 1700) shape = "B";
    else if (entry.centroid >= 1100) shape = "C";
    else if (entry.low >= 0.55) shape = "A";
    else if (entry.mid >= entry.low) shape = "D";
    else shape = "E";
  }
  return {
    shape,
    open: Math.round(open * 100),
    wide: Math.round(wide * 100),
    jaw: Math.round(jaw * 100),
  };
}

const SHAPE_OPEN: Record<MouthShape, number> = {
  A: 90,
  B: 45,
  C: 60,
  D: 70,
  E: 55,
  F: 35,
  closed: 0,
};

/** One mouth cue per frame, collapsing runs shorter than two frames. */
export function visemeCues(spectrum: AudioSpectrum): MouthCue[] {
  const cues: MouthCue[] = [];
  for (let frame = 0; frame < spectrum.frames.length; frame++) {
    const { shape } = visemeAt(spectrum, frame);
    const previous = cues[cues.length - 1];
    if (previous && previous.shape === shape) continue;
    if (previous && frame - previous.frame < 2) {
      cues[cues.length - 1] = { frame: previous.frame, shape, generated: true };
      continue;
    }
    cues.push({ frame, shape, generated: true });
  }
  return cues;
}

/** Openness of a mouth shape, 0..100 — shared by the face and jaw writes. */
export function shapeOpenness(shape: MouthShape): number {
  return SHAPE_OPEN[shape] ?? 50;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
