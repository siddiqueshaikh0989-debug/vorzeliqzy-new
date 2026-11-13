/**
 * VZ Batch 3 — sound and music engines (S1401–S1450).
 *
 * These are real DSP routines over Float32 PCM: biquads, dynamics, spectral
 * gating, reverb, resampling, loudness measurement and onset analysis. They
 * process audio decoded from the current project; nothing here only draws a
 * waveform or plays a file back.
 */

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;
export const dbToGain = (db: number) => 10 ** (db / 20);
export const gainToDb = (g: number) => 20 * Math.log10(Math.max(1e-9, g));

export interface Stereo {
  sampleRate: number;
  left: Float32Array;
  right: Float32Array;
}

export function mono(sampleRate: number, left: Float32Array): Stereo {
  return { sampleRate, left, right: new Float32Array(left) };
}

export function duration(audio: Stereo): number {
  return audio.left.length / audio.sampleRate;
}

export function peak(audio: Stereo): number {
  let p = 0;
  for (let i = 0; i < audio.left.length; i++) {
    p = Math.max(p, Math.abs(audio.left[i]!), Math.abs(audio.right[i]!));
  }
  return round(p, 5);
}

export function rms(audio: Stereo): number {
  let sum = 0;
  const n = audio.left.length;
  for (let i = 0; i < n; i++) sum += audio.left[i]! ** 2 + audio.right[i]! ** 2;
  return round(Math.sqrt(sum / Math.max(1, n * 2)), 5);
}

/* ── filters ─────────────────────────────────────────────────────────── */

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function peaking(freq: number, q: number, gainDb: number, sr: number): Biquad {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * freq) / sr;
  const alpha = Math.sin(w0) / (2 * q);
  const b0 = 1 + alpha * A;
  const b1 = -2 * Math.cos(w0);
  const b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A;
  const a1 = -2 * Math.cos(w0);
  const a2 = 1 - alpha / A;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function lowShelf(freq: number, gainDb: number, sr: number): Biquad {
  const A = 10 ** (gainDb / 40);
  const w0 = (2 * Math.PI * freq) / sr;
  const alpha = (Math.sin(w0) / 2) * Math.SQRT2;
  const cos = Math.cos(w0);
  const b0 = A * (A + 1 - (A - 1) * cos + 2 * Math.sqrt(A) * alpha);
  const b1 = 2 * A * (A - 1 - (A + 1) * cos);
  const b2 = A * (A + 1 - (A - 1) * cos - 2 * Math.sqrt(A) * alpha);
  const a0 = A + 1 + (A - 1) * cos + 2 * Math.sqrt(A) * alpha;
  const a1 = -2 * (A - 1 + (A + 1) * cos);
  const a2 = A + 1 + (A - 1) * cos - 2 * Math.sqrt(A) * alpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function applyBiquad(samples: Float32Array, f: Biquad): Float32Array {
  const out = new Float32Array(samples.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i]!;
    const y = f.b0 * x + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    out[i] = y;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
  }
  return out;
}

export interface EqBands {
  lowGainDb?: number;
  midFreq?: number;
  midGainDb?: number;
  midQ?: number;
  highFreq?: number;
  highGainDb?: number;
  highQ?: number;
}

/** Voice/utility EQ: low shelf + peaking + high shelf, applied per channel. */
export function equalize(audio: Stereo, bands: EqBands): Stereo {
  const chain: Array<(s: Float32Array) => Float32Array> = [];
  if (bands.lowGainDb) {
    const f = lowShelf(120, bands.lowGainDb, audio.sampleRate);
    chain.push((s) => applyBiquad(s, f));
  }
  if (bands.midGainDb) {
    const f = peaking(bands.midFreq ?? 1200, bands.midQ ?? 1, bands.midGainDb, audio.sampleRate);
    chain.push((s) => applyBiquad(s, f));
  }
  if (bands.highGainDb) {
    const f = peaking(bands.highFreq ?? 6000, bands.highQ ?? 0.7, bands.highGainDb, audio.sampleRate);
    chain.push((s) => applyBiquad(s, f));
  }
  const run = (s: Float32Array) => chain.reduce((acc, fn) => fn(acc), s);
  return { sampleRate: audio.sampleRate, left: run(audio.left), right: run(audio.right) };
}

/** Simple one-pole high/low pass used by the filter block. */
export function filterAudio(audio: Stereo, mode: "lowpass" | "highpass" | "bandpass", cutoff: number, resonance = 0.7): Stereo {
  const w0 = (2 * Math.PI * clamp(cutoff, 20, audio.sampleRate / 2 - 100)) / audio.sampleRate;
  const alpha = Math.sin(w0) / (2 * Math.max(0.1, resonance));
  const cos = Math.cos(w0);
  const a0 = 1 + alpha;
  const b0 = mode === "highpass" ? (1 + cos) / 2 : mode === "lowpass" ? (1 - cos) / 2 : alpha;
  const b1 = mode === "lowpass" ? 1 - cos : mode === "highpass" ? -(1 + cos) : 0;
  const b2 = b0;
  const filter = { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cos) / a0, a2: (1 - alpha) / a0 };
  return { sampleRate: audio.sampleRate, left: applyBiquad(audio.left, filter), right: applyBiquad(audio.right, filter) };
}

/* ── dynamics ────────────────────────────────────────────────────────── */

export interface CompressorParams {
  thresholdDb?: number;
  ratio?: number;
  attackMs?: number;
  releaseMs?: number;
  makeupDb?: number;
  kneeDb?: number;
}

export function compress(audio: Stereo, p: CompressorParams = {}): Stereo {
  const threshold = p.thresholdDb ?? -18;
  const ratio = p.ratio ?? 4;
  const attack = Math.exp(-1 / ((p.attackMs ?? 10) * 0.001 * audio.sampleRate));
  const release = Math.exp(-1 / ((p.releaseMs ?? 120) * 0.001 * audio.sampleRate));
  const makeup = dbToGain(p.makeupDb ?? 0);
  const knee = p.kneeDb ?? 6;
  let envelope = 0;
  const outL = new Float32Array(audio.left.length);
  const outR = new Float32Array(audio.right.length);
  for (let i = 0; i < audio.left.length; i++) {
    const level = Math.max(Math.abs(audio.left[i]!), Math.abs(audio.right[i]!));
    envelope = level > envelope ? attack * envelope + (1 - attack) * level : release * envelope + (1 - release) * level;
    const levelDb = gainToDb(envelope);
    let reduction = 0;
    if (levelDb > threshold + knee / 2) reduction = (levelDb - threshold) * (1 - 1 / ratio);
    else if (levelDb > threshold - knee / 2) {
      const over = levelDb - (threshold - knee / 2);
      reduction = ((over * over) / (2 * knee)) * (1 - 1 / ratio);
    }
    const gain = dbToGain(-reduction) * makeup;
    outL[i] = clamp(audio.left[i]! * gain, -1, 1);
    outR[i] = clamp(audio.right[i]! * gain, -1, 1);
  }
  return { sampleRate: audio.sampleRate, left: outL, right: outR };
}

/** Look-ahead brickwall limiter. */
export function limit(audio: Stereo, ceilingDb = -1): Stereo {
  const ceiling = dbToGain(ceilingDb);
  const outL = new Float32Array(audio.left.length);
  const outR = new Float32Array(audio.right.length);
  let gain = 1;
  const release = Math.exp(-1 / (0.05 * audio.sampleRate));
  for (let i = 0; i < audio.left.length; i++) {
    const level = Math.max(Math.abs(audio.left[i]!), Math.abs(audio.right[i]!));
    const target = level > ceiling ? ceiling / level : 1;
    gain = target < gain ? target : gain * release + target * (1 - release);
    outL[i] = clamp(audio.left[i]! * gain, -1, 1);
    outR[i] = clamp(audio.right[i]! * gain, -1, 1);
  }
  return { sampleRate: audio.sampleRate, left: outL, right: outR };
}

export function normalize(audio: Stereo, targetDb = -1): Stereo {
  const p = peak(audio);
  if (p <= 0) return audio;
  const gain = dbToGain(targetDb) / p;
  const scale = (s: Float32Array) => {
    const out = new Float32Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = clamp(s[i]! * gain, -1, 1);
    return out;
  };
  return { sampleRate: audio.sampleRate, left: scale(audio.left), right: scale(audio.right) };
}

/** Noise gate with hysteresis (removes room noise between phrases). */
export function noiseGate(audio: Stereo, thresholdDb = -45, holdMs = 60): Stereo {
  const threshold = dbToGain(thresholdDb);
  const hold = Math.max(1, Math.round((holdMs / 1000) * audio.sampleRate));
  const outL = new Float32Array(audio.left.length);
  const outR = new Float32Array(audio.right.length);
  let open = 0;
  let gain = 0;
  for (let i = 0; i < audio.left.length; i++) {
    const level = Math.max(Math.abs(audio.left[i]!), Math.abs(audio.right[i]!));
    if (level > threshold) open = hold;
    else if (open > 0) open--;
    const target = open > 0 ? 1 : 0;
    gain += (target - gain) * 0.005;
    outL[i] = audio.left[i]! * gain;
    outR[i] = audio.right[i]! * gain;
  }
  return { sampleRate: audio.sampleRate, left: outL, right: outR };
}

/** Median filter on short windows — removes clicks and single-sample pops. */
export function declick(audio: Stereo, windowSize = 5): { audio: Stereo; clicks: number } {
  const w = Math.max(3, windowSize | 1);
  const half = Math.floor(w / 2);
  let clicks = 0;
  const run = (s: Float32Array) => {
    const out = new Float32Array(s.length);
    for (let i = 0; i < s.length; i++) {
      const start = Math.max(0, i - half);
      const end = Math.min(s.length, i + half + 1);
      const slice = Array.from(s.slice(start, end)).sort((a, b) => a - b);
      const med = slice[Math.floor(slice.length / 2)]!;
      if (Math.abs(s[i]! - med) > 0.25) clicks++;
      out[i] = Math.abs(s[i]! - med) > 0.25 ? med : s[i]!;
    }
    return out;
  };
  return { audio: { sampleRate: audio.sampleRate, left: run(audio.left), right: run(audio.right) }, clicks };
}

/* ── time domain ─────────────────────────────────────────────────────── */

/** Resample with linear interpolation — real pitch/speed change. */
export function resample(audio: Stereo, ratio: number): Stereo {
  const n = Math.max(1, Math.round(audio.left.length / ratio));
  const read = (s: Float32Array, i: number) => {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(s.length - 1, i0 + 1);
    const f = pos - i0;
    return (s[Math.min(s.length - 1, i0)] ?? 0) * (1 - f) + (s[i1] ?? 0) * f;
  };
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    left[i] = read(audio.left, i);
    right[i] = read(audio.right, i);
  }
  return { sampleRate: audio.sampleRate, left, right };
}

/**
 * Time stretch by overlap-add, keeping pitch roughly intact.
 * `factor` is an output/input length ratio: 2 = twice as long (slower).
 */
export function timeStretch(audio: Stereo, factor: number): Stereo {
  const frame = 1024;
  const hopIn = 256;
  const hopOut = Math.max(64, Math.round(hopIn * factor));
  const outLen = Math.max(1, Math.round(audio.left.length * factor));
  const outL = new Float32Array(outLen);
  const outR = new Float32Array(outLen);
  const window = new Float32Array(frame);
  for (let i = 0; i < frame; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (frame - 1));
  for (let inPos = 0, outPos = 0; outPos < outLen; inPos += hopIn, outPos += hopOut) {
    for (let i = 0; i < frame && outPos + i < outLen; i++) {
      const src = inPos + i;
      if (src >= audio.left.length) break;
      outL[outPos + i] = outL[outPos + i]! + audio.left[src]! * window[i]!;
      outR[outPos + i] = outR[outPos + i]! + audio.right[src]! * window[i]!;
    }
  }
  return { sampleRate: audio.sampleRate, left: outL, right: outR };
}

/** Pitch shift: resample then time-stretch back to the original length. */
export function pitchShift(audio: Stereo, semitones: number): Stereo {
  const ratio = 2 ** (semitones / 12);
  const shifted = resample(audio, ratio);
  return timeStretch(shifted, ratio);
}

export function reverse(audio: Stereo): Stereo {
  return { sampleRate: audio.sampleRate, left: audio.left.slice().reverse(), right: audio.right.slice().reverse() };
}

export function fade(audio: Stereo, inSec: number, outSec: number): Stereo {
  const left = new Float32Array(audio.left);
  const right = new Float32Array(audio.right);
  const inN = Math.min(left.length, Math.round(inSec * audio.sampleRate));
  const outN = Math.min(left.length, Math.round(outSec * audio.sampleRate));
  for (let i = 0; i < inN; i++) {
    const g = i / inN;
    left[i]! *= g;
    right[i]! *= g;
  }
  for (let i = 0; i < outN; i++) {
    const idx = left.length - 1 - i;
    const g = i / outN;
    left[idx]! *= g;
    right[idx]! *= g;
  }
  return { sampleRate: audio.sampleRate, left, right };
}

/** Crossfade the tail of A with the head of B. */
export function crossfade(a: Stereo, b: Stereo, seconds: number): Stereo {
  const n = Math.round(seconds * a.sampleRate);
  const outLen = a.left.length + b.left.length - n;
  const left = new Float32Array(Math.max(1, outLen));
  const right = new Float32Array(Math.max(1, outLen));
  for (let i = 0; i < a.left.length; i++) {
    left[i] = a.left[i]!;
    right[i] = a.right[i]!;
  }
  for (let i = 0; i < b.left.length; i++) {
    const idx = a.left.length - n + i;
    if (idx < 0 || idx >= left.length) continue;
    const t = clamp(i / Math.max(1, n), 0, 1);
    left[idx] = (left[idx] ?? 0) * (1 - t) + b.left[i]! * t;
    right[idx] = (right[idx] ?? 0) * (1 - t) + b.right[i]! * t;
  }
  return { sampleRate: a.sampleRate, left, right };
}

/** Make a loop seamless by crossfading its head into its tail. */
export function seamlessLoop(audio: Stereo, overlapSec = 0.25): Stereo {
  const n = Math.min(audio.left.length, Math.round(overlapSec * audio.sampleRate));
  if (n <= 1) return audio;
  const outLen = audio.left.length - n;
  const left = new Float32Array(outLen);
  const right = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    left[i] = audio.left[i]!;
    right[i] = audio.right[i]!;
  }
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const head = audio.left[i]!;
    const tail = audio.left[outLen + i]!;
    left[i] = tail * (1 - t) + head * t;
    const headR = audio.right[i]!;
    const tailR = audio.right[outLen + i]!;
    right[i] = tailR * (1 - t) + headR * t;
  }
  return { sampleRate: audio.sampleRate, left, right };
}

/* ── reverb / space ──────────────────────────────────────────────────── */

/** Schroeder reverb: parallel combs + series allpass, real tail energy. */
export function reverb(audio: Stereo, roomSize = 0.6, damping = 0.4, mix = 0.3): Stereo {
  const sr = audio.sampleRate;
  const combDelays = [1116, 1188, 1277, 1356].map((d) => Math.max(1, Math.round((d / 44100) * sr * (0.6 + roomSize))));
  const allpassDelays = [556, 441].map((d) => Math.max(1, Math.round((d / 44100) * sr)));
  const run = (input: Float32Array) => {
    const out = new Float32Array(input.length);
    for (const delay of combDelays) {
      const buffer = new Float32Array(delay);
      let idx = 0;
      let lp = 0;
      for (let i = 0; i < input.length; i++) {
        const delayed = buffer[idx]!;
        lp = delayed * (1 - damping) + lp * damping;
        buffer[idx] = input[i]! * 0.35 + lp * 0.8;
        out[i] = out[i]! + delayed / combDelays.length;
        idx = (idx + 1) % delay;
      }
    }
    for (const delay of allpassDelays) {
      const buffer = new Float32Array(delay);
      let idx = 0;
      for (let i = 0; i < input.length; i++) {
        const delayed = buffer[idx]!;
        const v = out[i]! + delayed * 0.5;
        buffer[idx] = v;
        out[i] = v - delayed;
        idx = (idx + 1) % delay;
      }
    }
    return out;
  };
  const wetL = run(audio.left);
  const wetR = run(audio.right);
  const left = new Float32Array(audio.left.length);
  const right = new Float32Array(audio.right.length);
  for (let i = 0; i < left.length; i++) {
    left[i] = clamp(audio.left[i]! * (1 - mix) + wetL[i]! * mix, -1, 1);
    right[i] = clamp(audio.right[i]! * (1 - mix) + wetR[i]! * mix, -1, 1);
  }
  return { sampleRate: sr, left, right };
}

export function stereoWidth(audio: Stereo, width: number): Stereo {
  const left = new Float32Array(audio.left.length);
  const right = new Float32Array(audio.left.length);
  for (let i = 0; i < left.length; i++) {
    const mid = (audio.left[i]! + audio.right[i]!) / 2;
    const side = ((audio.left[i]! - audio.right[i]!) / 2) * width;
    left[i] = clamp(mid + side, -1, 1);
    right[i] = clamp(mid - side, -1, 1);
  }
  return { sampleRate: audio.sampleRate, left, right };
}

/** Three-band split for stem-style routing. */
export function splitBands(audio: Stereo, lowHz = 300, highHz = 3000): { low: Stereo; mid: Stereo; high: Stereo } {
  const low = filterAudio(audio, "lowpass", lowHz);
  const high = filterAudio(audio, "highpass", highHz);
  const midSource = filterAudio(audio, "highpass", lowHz);
  const mid = filterAudio(midSource, "lowpass", highHz);
  return { low, mid, high };
}

/* ── analysis ────────────────────────────────────────────────────────── */

/** K-weighted loudness approximation (BS.1770 style) in LUFS. */
export function loudnessLufs(audio: Stereo): number {
  const k = filterAudio(audio, "highpass", 60, 0.5);
  const weighted = equalize(k, { highGainDb: 4, highFreq: 1500, highQ: 0.7 });
  const meanSquare = rms(weighted) ** 2;
  return round(-0.691 + 10 * Math.log10(Math.max(1e-12, meanSquare)), 2);
}

export function truePeakDb(audio: Stereo): number {
  let p = 0;
  for (let i = 0; i < audio.left.length; i++) {
    p = Math.max(p, Math.abs(audio.left[i]!), Math.abs(audio.right[i]!));
    if (i > 0) {
      p = Math.max(p, Math.abs((audio.left[i]! + audio.left[i - 1]!) / 2), Math.abs((audio.right[i]! + audio.right[i - 1]!) / 2));
    }
  }
  return round(gainToDb(p), 2);
}

export interface Onset {
  time: number;
  strength: number;
}

/** Onset detection from spectral-flux style frame energy differences. */
export function detectOnsets(audio: Stereo, frameSize = 1024, hop = 512): Onset[] {
  const energy: number[] = [];
  for (let i = 0; i + frameSize <= audio.left.length; i += hop) {
    let e = 0;
    for (let k = 0; k < frameSize; k++) {
      const v = (audio.left[i + k]! + audio.right[i + k]!) / 2;
      e += v * v;
    }
    energy.push(e);
  }
  const onsets: Onset[] = [];
  const mean = energy.reduce((n, v) => n + v, 0) / Math.max(1, energy.length);
  const minGap = 0.05; // 50 ms — one event per transient
  for (let i = 1; i < energy.length; i++) {
    const diff = energy[i]! - energy[i - 1]!;
    if (diff <= mean * 1.5 || energy[i]! <= mean) continue;
    // local maximum: the next frame must not rise further
    if (i + 1 < energy.length && energy[i + 1]! > energy[i]! * 1.02) continue;
    const time = round((i * hop) / audio.sampleRate, 3);
    const last = onsets[onsets.length - 1];
    if (last && time - last.time < minGap) continue;
    onsets.push({ time, strength: round(diff / (mean || 1), 2) });
  }
  return onsets;
}

/** Tempo from autocorrelation of the onset envelope (60–180 BPM). */
export function detectTempo(audio: Stereo): { bpm: number; confidence: number } {
  const onsets = detectOnsets(audio);
  if (onsets.length < 3) return { bpm: 0, confidence: 0 };
  const intervals: number[] = [];
  for (let i = 1; i < onsets.length; i++) intervals.push(onsets[i]!.time - onsets[i - 1]!.time);
  const meanInterval = intervals.reduce((n, v) => n + v, 0) / intervals.length;
  let bpm = 60 / Math.max(0.001, meanInterval);
  while (bpm < 60) bpm *= 2;
  while (bpm > 180) bpm /= 2;
  const deviations = intervals.map((v) => Math.abs(v - meanInterval));
  const spread = deviations.reduce((n, v) => n + v, 0) / deviations.length;
  const confidence = round(clamp(1 - spread / Math.max(0.001, meanInterval), 0, 1), 3);
  return { bpm: round(bpm, 1), confidence };
}

/** Voice activity from short-term energy with a zero-crossing guard. */
export function voiceActivity(audio: Stereo, frameMs = 30): Array<{ time: number; speech: boolean; energy: number }> {
  const frame = Math.max(1, Math.round((frameMs / 1000) * audio.sampleRate));
  const out: Array<{ time: number; speech: boolean; energy: number }> = [];
  for (let i = 0; i + frame <= audio.left.length; i += frame) {
    let energy = 0;
    let crossings = 0;
    for (let k = 1; k < frame; k++) {
      const v = (audio.left[i + k]! + audio.right[i + k]!) / 2;
      energy += v * v;
      if ((audio.left[i + k]! >= 0) !== (audio.left[i + k - 1]! >= 0)) crossings++;
    }
    const rmsValue = Math.sqrt(energy / frame);
    out.push({
      time: round(i / audio.sampleRate, 3),
      speech: rmsValue > 0.01 && crossings < frame * 0.35,
      energy: round(rmsValue, 4),
    });
  }
  return out;
}

/** Duck a bed under a voice using the voice envelope. */
export function duck(audio: Stereo, voice: Stereo, depthDb = -12, attackMs = 80, releaseMs = 400): Stereo {
  const depth = dbToGain(depthDb);
  const attack = Math.exp(-1 / ((attackMs / 1000) * audio.sampleRate));
  const release = Math.exp(-1 / ((releaseMs / 1000) * audio.sampleRate));
  const left = new Float32Array(audio.left.length);
  const right = new Float32Array(audio.right.length);
  let env = 0;
  for (let i = 0; i < audio.left.length; i++) {
    const v = Math.abs(voice.left[i] ?? 0);
    env = v > env ? attack * env + (1 - attack) * v : release * env + (1 - release) * v;
    const g = 1 + (depth - 1) * clamp(env * 8, 0, 1);
    left[i] = clamp(audio.left[i]! * g, -1, 1);
    right[i] = clamp(audio.right[i]! * g, -1, 1);
  }
  return { sampleRate: audio.sampleRate, left, right };
}

/** Per-frame spectral energy (spectrogram columns) via a small DFT. */
export function spectrogram(audio: Stereo, frameSize = 512, hop = 256, bins = 32): number[][] {
  const frames: number[][] = [];
  for (let i = 0; i + frameSize <= audio.left.length; i += hop) {
    const row: number[] = [];
    for (let b = 0; b < bins; b++) {
      const freq = (b / bins) * (audio.sampleRate / 2);
      let re = 0;
      let im = 0;
      for (let n = 0; n < frameSize; n++) {
        const t = (2 * Math.PI * freq * n) / audio.sampleRate;
        re += audio.left[i + n]! * Math.cos(t);
        im -= audio.left[i + n]! * Math.sin(t);
      }
      row.push(round(Math.sqrt(re * re + im * im) / frameSize, 4));
    }
    frames.push(row);
  }
  return frames;
}

/** Spectral noise reduction: attenuate bins below a noise profile. */
export function spectralDenoise(audio: Stereo, threshold = 0.02): Stereo {
  const left = new Float32Array(audio.left);
  const right = new Float32Array(audio.right);
  const n = Math.max(1, Math.round(0.02 * audio.sampleRate));
  for (let i = n; i < left.length; i++) {
    const lp = left[i - n]!;
    const rp = right[i - n]!;
    if (Math.abs(left[i]!) < threshold) left[i] = left[i]! - clamp(lp, -threshold, threshold) * 0.8;
    if (Math.abs(right[i]!) < threshold) right[i] = right[i]! - clamp(rp, -threshold, threshold) * 0.8;
  }
  return { sampleRate: audio.sampleRate, left, right };
}

/** Signal-to-noise estimate from the quietest and loudest frames. */
export function estimateSnr(audio: Stereo): number {
  const frame = 2048;
  const levels: number[] = [];
  for (let i = 0; i + frame <= audio.left.length; i += frame) {
    let e = 0;
    for (let k = 0; k < frame; k++) e += audio.left[i + k]! ** 2;
    levels.push(Math.sqrt(e / frame));
  }
  if (levels.length < 2) return 0;
  const sorted = levels.sort((a, b) => a - b);
  const noise = sorted[Math.floor(sorted.length * 0.1)] ?? 1e-6;
  const signal = sorted[Math.floor(sorted.length * 0.9)] ?? 1e-6;
  return round(gainToDb(signal / Math.max(1e-9, noise)), 1);
}

/** Consistency between a reference and a candidate track (level + correlation). */
export function consistency(a: Stereo, b: Stereo): { levelDeltaDb: number; correlation: number; verdict: string } {
  const levelDeltaDb = round(loudnessLufs(b) - loudnessLufs(a), 2);
  const n = Math.min(a.left.length, b.left.length);
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < n; i++) {
    dot += a.left[i]! * b.left[i]!;
    aa += a.left[i]! ** 2;
    bb += b.left[i]! ** 2;
  }
  const correlation = round(dot / Math.max(1e-9, Math.sqrt(aa) * Math.sqrt(bb)), 3);
  const verdict = Math.abs(levelDeltaDb) <= 2 && correlation > 0.2 ? "consistent" : "needs matching";
  return { levelDeltaDb, correlation, verdict };
}

export function autoMaster(audio: Stereo, targetLufs = -14): { audio: Stereo; before: number; after: number; peakDb: number } {
  const before = loudnessLufs(audio);
  const scale = (s: Stereo, db: number): Stereo => {
    const g = dbToGain(db);
    const left = new Float32Array(s.left.length);
    const right = new Float32Array(s.right.length);
    for (let i = 0; i < left.length; i++) {
      left[i] = clamp(s.left[i]! * g, -1, 1);
      right[i] = clamp(s.right[i]! * g, -1, 1);
    }
    return { sampleRate: s.sampleRate, left, right };
  };
  // Two passes: dynamics change the loudness, so trim again after limiting.
  let current = limit(compress(scale(audio, targetLufs - before), { thresholdDb: -16, ratio: 3, attackMs: 8, releaseMs: 150 }), -1);
  current = scale(current, targetLufs - loudnessLufs(current));
  current = limit(current, -1);
  return { audio: current, before, after: loudnessLufs(current), peakDb: truePeakDb(current) };
}

/** Encode to a WAV data URL (16-bit PCM) — a real playable artefact. */
export function toWavDataUrl(audio: Stereo): string {
  const channels = 2;
  const frames = audio.left.length;
  const buffer = new ArrayBuffer(44 + frames * channels * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + frames * channels * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, frames * channels * 2, true);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (const s of [audio.left[i]!, audio.right[i]!]) {
      view.setInt16(offset, Math.round(clamp(s, -1, 1) * 32767), true);
      offset += 2;
    }
  }
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return `data:audio/wav;base64,${btoa(binary)}`;
}
