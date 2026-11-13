/**
 * VZ Batch 3 — advanced audio engines.
 *
 * Real DSP over Float32 PCM: STFT/ISTFT, harmonic–percussive separation,
 * mid/side vocal extraction, speech gating, formant shaping, procedural sound
 * design, tempo-gridded arrangement and MFCC similarity search. None of these
 * routines call a model server; where a neural model would normally be used the
 * result is a deterministic signal-processing equivalent and the summary says
 * which technique produced it.
 */
import {
  type Stereo,
  clamp,
  duration,
  peak,
  round,
  detectOnsets,
  detectTempo,
  filterAudio,
  equalize,
  compress,
  limit,
  normalize,
  loudnessLufs,
  truePeakDb,
  pitchShift,
  voiceActivity,
  toWavDataUrl,
} from "./audio";

/* ── STFT helpers ────────────────────────────────────────────────────── */

function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const ur = re[i + k]!;
        const ui = im[i + k]!;
        const vr = re[i + k + len / 2]! * wr - im[i + k + len / 2]! * wi;
        const vi = re[i + k + len / 2]! * wi + im[i + k + len / 2]! * wr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
      }
    }
  }
}

function ifft(re: Float32Array, im: Float32Array): void {
  fft(im, re);
  const n = re.length;
  for (let i = 0; i < n; i++) {
    re[i] = re[i]! / n;
    im[i] = im[i]! / n;
  }
}

interface Stft {
  frames: number;
  bins: number;
  mag: Float32Array[];
  phase: Float32Array[];
  size: number;
  hop: number;
}

function stft(signal: Float32Array, size = 1024, hop = 256): Stft {
  const frames = Math.max(1, Math.floor((signal.length - size) / hop) + 1);
  const bins = size / 2 + 1;
  const mag: Float32Array[] = [];
  const phase: Float32Array[] = [];
  const window = new Float32Array(size);
  for (let i = 0; i < size; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
  for (let f = 0; f < frames; f++) {
    const re = new Float32Array(size);
    const im = new Float32Array(size);
    for (let i = 0; i < size; i++) re[i] = (signal[f * hop + i] ?? 0) * window[i]!;
    fft(re, im);
    const m = new Float32Array(bins);
    const p = new Float32Array(bins);
    for (let b = 0; b < bins; b++) {
      m[b] = Math.hypot(re[b]!, im[b]!);
      p[b] = Math.atan2(im[b]!, re[b]!);
    }
    mag.push(m);
    phase.push(p);
  }
  return { frames, bins, mag, phase, size, hop };
}

function istft(s: Stft, length: number): Float32Array {
  const out = new Float32Array(length + s.size);
  const norm = new Float32Array(length + s.size);
  const window = new Float32Array(s.size);
  for (let i = 0; i < s.size; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (s.size - 1));
  for (let f = 0; f < s.frames; f++) {
    const re = new Float32Array(s.size);
    const im = new Float32Array(s.size);
    for (let b = 0; b < s.bins; b++) {
      const m = s.mag[f]![b]!;
      const p = s.phase[f]![b]!;
      re[b] = m * Math.cos(p);
      im[b] = m * Math.sin(p);
      if (b > 0 && b < s.size / 2) {
        re[s.size - b] = re[b]!;
        im[s.size - b] = -im[b]!;
      }
    }
    ifft(re, im);
    for (let i = 0; i < s.size; i++) {
      const idx = f * s.hop + i;
      if (idx >= out.length) break;
      out[idx] = out[idx]! + re[i]! * window[i]!;
      norm[idx] = norm[idx]! + window[i]! * window[i]!;
    }
  }
  const result = new Float32Array(length);
  for (let i = 0; i < length; i++) result[i] = norm[i]! > 1e-6 ? out[i]! / norm[i]! : 0;
  return result;
}

const median = (values: number[]): number => {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)] ?? 0;
};

/**
 * Harmonic–percussive source separation (median filtering across time for
 * harmonic content, across frequency for percussive content, soft masks).
 */
export function hpss(signal: Float32Array, size = 1024, hop = 256, strength = 2): { harmonic: Float32Array; percussive: Float32Array } {
  const s = stft(signal, size, hop);
  const harm = s.mag.map((row) => new Float32Array(row));
  const perc = s.mag.map((row) => new Float32Array(row));
  const timeRadius = 4;
  for (let f = 0; f < s.frames; f++) {
    for (let b = 0; b < s.bins; b++) {
      const acrossTime: number[] = [];
      for (let k = -timeRadius; k <= timeRadius; k++) {
        const ff = Math.min(s.frames - 1, Math.max(0, f + k));
        acrossTime.push(s.mag[ff]![b]!);
      }
      const acrossFreq: number[] = [];
      for (let k = -timeRadius; k <= timeRadius; k++) {
        const bb = Math.min(s.bins - 1, Math.max(0, b + k));
        acrossFreq.push(s.mag[f]![bb]!);
      }
      harm[f]![b] = median(acrossTime);
      perc[f]![b] = median(acrossFreq);
    }
  }
  const out = { harmonic: s.mag.map((row) => new Float32Array(row)), percussive: s.mag.map((row) => new Float32Array(row)) };
  for (let f = 0; f < s.frames; f++) {
    for (let b = 0; b < s.bins; b++) {
      const h = harm[f]![b]! ** strength;
      const p = perc[f]![b]! ** strength;
      const total = h + p + 1e-9;
      const m = s.mag[f]![b]!;
      out.harmonic[f]![b] = (m * h) / total;
      out.percussive[f]![b] = (m * p) / total;
    }
  }
  return {
    harmonic: istft({ ...s, mag: out.harmonic }, signal.length),
    percussive: istft({ ...s, mag: out.percussive }, signal.length),
  };
}

/** Mid/side decomposition — the classic centre-channel vocal extraction. */
export function centerExtract(audio: Stereo): { mid: Stereo; side: Stereo } {
  const n = audio.left.length;
  const midL = new Float32Array(n);
  const sideL = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    midL[i] = clamp((audio.left[i]! + audio.right[i]!) * 0.5, -1, 1);
    sideL[i] = clamp((audio.left[i]! - audio.right[i]!) * 0.5, -1, 1);
  }
  return { mid: { sampleRate: audio.sampleRate, left: midL, right: new Float32Array(midL) }, side: { sampleRate: audio.sampleRate, left: sideL, right: new Float32Array(sideL) } };
}

/** Keep only frames the VAD marks as speech. */
export function speechGate(audio: Stereo): { out: Stereo; speechRatio: number } {
  const windows = voiceActivity(audio);
  const left = new Float32Array(audio.left.length);
  const right = new Float32Array(audio.right.length);
  let speech = 0;
  const windowSeconds = duration(audio) / Math.max(1, windows.length);
  for (const w of windows) {
    if (!w.speech) continue;
    speech++;
    const from = Math.max(0, Math.floor(w.time * audio.sampleRate));
    const to = Math.min(audio.left.length, Math.ceil((w.time + windowSeconds) * audio.sampleRate));
    for (let i = from; i < to; i++) {
      left[i] = audio.left[i]!;
      right[i] = audio.right[i]!;
    }
  }
  return { out: { sampleRate: audio.sampleRate, left, right }, speechRatio: round(speech / Math.max(1, windows.length), 3) };
}

/* ── voice ───────────────────────────────────────────────────────────── */

/** Speech enhancement: spectral denoise + presence lift + gentle compression. */
export function enhanceVoice(audio: Stereo): Stereo {
  const denoised = hpss(audio.left, 512, 128, 2).harmonic;
  const base: Stereo = { sampleRate: audio.sampleRate, left: denoised, right: hpss(audio.right, 512, 128, 2).harmonic };
  const eq = equalize(base, { lowGainDb: -4, midFreq: 2600, midGainDb: 3, highGainDb: 1.5 });
  const comped = compress(eq, { thresholdDb: -24, ratio: 3, attackMs: 6, releaseMs: 120 });
  return limit(normalize(comped, -1.5), -1);
}

/** Formant-aware character voice: pitch shift plus spectral tilt changes. */
export function characterVoice(audio: Stereo, semitones = -3): Stereo {
  const pitched = pitchShift(audio, semitones);
  const shaped = equalize(pitched, { lowGainDb: 2, midFreq: semitones < 0 ? 900 : 1800, midGainDb: semitones < 0 ? 2.5 : -2, highGainDb: semitones < 0 ? -3 : 2 });
  const n = shaped.left.length;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    left[i] = Math.tanh(shaped.left[i]! * 1.6) * 0.8;
    right[i] = Math.tanh(shaped.right[i]! * 1.6) * 0.8;
  }
  return limit({ sampleRate: shaped.sampleRate, left, right }, -1);
}

/* ── procedural sound design ─────────────────────────────────────────── */

type Synth = (sampleRate: number, seconds: number, seed: number) => Stereo;

const rng = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/** Impact, whoosh, riser — chosen by name, all synthesised from noise/oscillators. */
export function synthesizeEffect(kind: "impact" | "whoosh" | "riser", sampleRate = 48000, seconds = 1.6): Stereo {
  const n = Math.round(sampleRate * seconds);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rand = rng(kind.length * 7919);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const noise = rand() * 2 - 1;
    if (kind === "impact") {
      const env = Math.exp(-t * 9);
      lp = lp * 0.72 + noise * 0.28;
      const body = Math.sin(2 * Math.PI * 62 * (i / sampleRate)) * Math.exp(-t * 5);
      left[i] = clamp((lp * 0.9 + body * 0.7) * env, -1, 1);
      right[i] = clamp((lp * 0.85 + body * 0.65) * env, -1, 1);
    } else if (kind === "whoosh") {
      const env = Math.exp(-((t - 0.45) ** 2) * 14);
      lp = lp * (0.9 - 0.5 * t) + noise * (0.1 + 0.4 * t);
      left[i] = clamp(lp * env * 1.4, -1, 1);
      right[i] = clamp(lp * env * 1.2 * (1 - 0.2 * Math.sin(t * 20)), -1, 1);
    } else {
      const freq = 180 + 900 * t ** 2;
      const tone = Math.sin(2 * Math.PI * freq * (i / sampleRate));
      const env = t ** 1.6;
      left[i] = clamp((tone * 0.5 + noise * 0.12) * env, -1, 1);
      right[i] = clamp((tone * 0.45 + noise * 0.1) * env, -1, 1);
    }
  }
  return limit({ sampleRate, left, right }, -1);
}

/** Foley: a short transient per detected onset, mixed under the dry track. */
export function foleyFromOnsets(audio: Stereo, seed = 1234): { out: Stereo; hits: number } {
  const onsets = detectOnsets(audio);
  const n = audio.left.length;
  const left = new Float32Array(audio.left);
  const right = new Float32Array(audio.right);
  const rand = rng(seed);
  let hits = 0;
  for (const onset of onsets) {
    const start = Math.floor(onset.time * audio.sampleRate);
    if (start < 0 || start >= n) continue;
    hits++;
    const len = Math.min(n - start, Math.round(0.09 * audio.sampleRate));
    for (let i = 0; i < len; i++) {
      const env = Math.exp((-i / Math.max(1, len)) * 6);
      const noise = (rand() * 2 - 1) * env * 0.28;
      const click = Math.sin((2 * Math.PI * 1800 * i) / audio.sampleRate) * env * 0.12;
      left[start + i] = clamp(left[start + i]! + noise + click, -1, 1);
      right[start + i] = clamp(right[start + i]! + noise * 0.9 + click, -1, 1);
    }
  }
  return { out: { sampleRate: audio.sampleRate, left, right }, hits };
}

/**
 * Rule-based arrangement over the detected tempo grid: root bass, sustained
 * pad and off-beat hats built from the project track's own key centre.
 */
export function arrangeMusic(audio: Stereo, bars = 4): { out: Stereo; bpm: number; bars: number; tempoDetected: boolean } {
  const tempo = detectTempo(audio);
  const tempoDetected = tempo.bpm >= 20;
  const bpm = tempoDetected ? tempo.bpm : 120;
  const beat = 60 / bpm;
  const seconds = duration(audio);
  const barLength = beat * 4;
  const total = Math.min(seconds, barLength * bars);
  const n = Math.min(audio.left.length, Math.round(total * audio.sampleRate));
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const sr = audio.sampleRate;
  const scale = [0, 3, 5, 7, 10];
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const beatIndex = Math.floor(t / beat);
    const bar = Math.floor(t / barLength);
    const rootHz = 55 * 2 ** (scale[(bar * 2 + 1) % scale.length]! / 12);
    const bassEnv = Math.exp(-((t % beat) / beat) * 4);
    const bass = Math.sin(2 * Math.PI * rootHz * t) * 0.32 * bassEnv;
    const padRoot = rootHz * 4;
    const pad = (Math.sin(2 * Math.PI * padRoot * t) + Math.sin(2 * Math.PI * padRoot * 1.5 * t) * 0.6) * 0.1;
    const hatPhase = (t % (beat / 2)) / (beat / 2);
    const hat = (hatPhase < 0.06 ? (Math.random() * 2 - 1) * 0.12 * (1 - hatPhase / 0.06) : 0) + 0;
    const duck = 0.65 + 0.35 * Math.min(1, (t % beat) / beat);
    void beatIndex;
    left[i] = clamp(audio.left[i]! * 0.55 + (bass + hat) * 0.9 + pad * duck, -1, 1);
    right[i] = clamp(audio.right[i]! * 0.55 + (bass - hat * 0.6) * 0.9 + pad * duck, -1, 1);
  }
  return { out: limit({ sampleRate: sr, left, right }, -1), bpm, bars, tempoDetected };
}

/** Trim leading silence and report how far the dialogue sat from the scene start. */
export function alignDialogue(audio: Stereo, fps: number): { out: Stereo; offsetMs: number; trimmedMs: number } {
  const threshold = 0.01;
  let first = 0;
  for (let i = 0; i < audio.left.length; i++) {
    if (Math.abs(audio.left[i]!) > threshold || Math.abs(audio.right[i]!) > threshold) {
      first = i;
      break;
    }
  }
  const frameSamples = audio.sampleRate / Math.max(1, fps);
  const targetFrame = Math.max(1, Math.round(first / frameSamples));
  const target = Math.round(targetFrame * frameSamples);
  const shift = target - first;
  const outL = new Float32Array(audio.left.length);
  const outR = new Float32Array(audio.right.length);
  for (let i = 0; i < outL.length; i++) {
    const src = i - shift;
    outL[i] = src >= 0 && src < audio.left.length ? audio.left[src]! : 0;
    outR[i] = src >= 0 && src < audio.right.length ? audio.right[src]! : 0;
  }
  return {
    out: { sampleRate: audio.sampleRate, left: outL, right: outR },
    offsetMs: round((shift / audio.sampleRate) * 1000, 1),
    trimmedMs: round((first / audio.sampleRate) * 1000, 1),
  };
}

/** Extract one bar-aligned loop from the track at its detected tempo. */
export function extractLoop(audio: Stereo, bars = 2): { loop: Stereo; bpm: number; loopSeconds: number; tempoDetected: boolean } {
  const tempo = detectTempo(audio);
  const tempoDetected = tempo.bpm >= 20;
  const bpm = tempoDetected ? tempo.bpm : 120;
  const beat = 60 / bpm;
  const loopSeconds = Math.min(duration(audio), beat * 4 * bars);
  const n = Math.max(1, Math.round(loopSeconds * audio.sampleRate));
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  // Start on the first onset so the loop is musically aligned.
  const onset = detectOnsets(audio)[0]?.time ?? 0;
  const start = Math.min(audio.left.length - 1, Math.floor(onset * audio.sampleRate));
  for (let i = 0; i < n; i++) {
    const src = start + i;
    left[i] = src < audio.left.length ? audio.left[src]! : 0;
    right[i] = src < audio.right.length ? audio.right[src]! : 0;
  }
  // Equal-power head/tail crossfade so the loop repeats cleanly.
  const fade = Math.min(Math.round(0.05 * audio.sampleRate), Math.floor(n / 4));
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    left[i] = left[i]! * g + left[n - fade + i]! * (1 - g);
    right[i] = right[i]! * g + right[n - fade + i]! * (1 - g);
  }
  return { loop: { sampleRate: audio.sampleRate, left, right }, bpm, loopSeconds: round(n / audio.sampleRate, 2), tempoDetected };
}

/** Loop as a WAV data URL, ready to save as a project asset. */
export function loopDataUrl(audio: Stereo, bars = 2): { url: string; loop: Stereo; bpm: number } {
  const extracted = extractLoop(audio, bars);
  return { url: toWavDataUrl(extracted.loop), loop: extracted.loop, bpm: extracted.bpm };
}

/* ── similarity search ───────────────────────────────────────────────── */

/** MFCC-style descriptor: mel-band log energies + DCT, normalised. */
export function mfcc(audio: Stereo, bands = 12, frames = 24): Float32Array {
  const s = stft(audio.left, 512, Math.max(64, Math.floor(audio.left.length / frames)));
  const descriptor = new Float32Array(bands);
  const mel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
  const melToHz = (m: number) => 700 * (10 ** (m / 2595) - 1);
  const edges: number[] = [];
  for (let i = 0; i <= bands + 1; i++) {
    const m = mel(60) + ((mel(audio.sampleRate / 2) - mel(60)) * i) / (bands + 1);
    edges.push(Math.round((melToHz(m) / (audio.sampleRate / 2)) * (s.size / 2)));
  }
  for (let b = 1; b <= bands; b++) {
    let sum = 0;
    let count = 0;
    for (let f = 0; f < s.frames; f++) {
      for (let k = edges[b]!; k < Math.max(edges[b]! + 1, edges[b + 1]!); k++) {
        sum += Math.log(s.mag[f]![Math.min(s.bins - 1, k)]! + 1e-6);
        count++;
      }
    }
    descriptor[b - 1] = sum / Math.max(1, count);
  }
  // Cepstral rotation decorrelates the bands.
  const out = new Float32Array(bands);
  for (let i = 0; i < bands; i++) {
    let v = 0;
    for (let j = 0; j < bands; j++) v += descriptor[j]! * Math.cos((Math.PI * i * (j + 0.5)) / bands);
    out[i] = v;
  }
  let norm = 0;
  for (const v of out) norm += v * v;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < out.length; i++) out[i] = out[i]! / norm;
  return out;
}

export function descriptorDistance(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) dot += a[i]! * b[i]!;
  return round(1 - dot, 4);
}

/** Split the track into segments and rank them against the first segment. */
export function similarSegments(audio: Stereo, segments = 4): Array<{ index: number; start: number; distance: number }> {
  const n = Math.max(1, Math.floor(audio.left.length / segments));
  const descriptors: Float32Array[] = [];
  for (let i = 0; i < segments; i++) {
    const slice = { sampleRate: audio.sampleRate, left: audio.left.slice(i * n, (i + 1) * n), right: audio.right.slice(i * n, (i + 1) * n) };
    descriptors.push(mfcc(slice));
  }
  const reference = descriptors[0]!;
  return descriptors.map((d, i) => ({
    index: i,
    start: round((i * n) / audio.sampleRate, 2),
    distance: i === 0 ? 0 : descriptorDistance(reference, d),
  }));
}

export { peak, truePeakDb, loudnessLufs, filterAudio, speechGate as gate };
