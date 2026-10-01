/**
 * Vorzeliqzy Audio Processor
 * ──────────────────────────
 * Beat detection, transient analysis, auto-ducking,
 * and multi-track audio sub-mixing.
 *
 * Architecture:
 *   Audio Source → Transient Detection → Beat Analysis → Sync Markers
 *   Audio Source → Track Gain → EQ → Compressor → Ducking → Master
 *
 * Performance:
 *   - Beat detection runs on decoded AudioBuffer (off main thread where possible)
 *   - Ducking is computed in real-time via Web Audio API dynamics
 *   - Waveform data is cached per clip
 */

import type {
  DetectedBeat,
  BeatAnalysis,
  BeatSyncConfig,
  TrackAudioMix,
  EQBand,
  CompressionConfig,
  VolumePoint,
} from "./types";

/* ═══════════════════════════════════════════════════
   Beat Detection
   ═══════════════════════════════════════════════════ */

/**
 * Detect beats in an AudioBuffer using transient energy analysis.
 * This is a simplified on-device beat detector — no external API needed.
 *
 * Algorithm:
 * 1. Compute spectral flux (energy change between frames)
 * 2. Apply adaptive threshold to find onset peaks
 * 3. Estimate BPM from inter-onset intervals
 * 4. Refine beat positions to regular grid
 */
export function detectBeats(
  audioBuffer: AudioBuffer,
  sampleRate: number = 44100,
): BeatAnalysis {
  const channelData = audioBuffer.getChannelData(0);
  if (!channelData) {
    return { bpm: 120, confidence: 0, beats: [], isConsistent: true, timeSignature: "4/4" };
  }

  // Parameters
  const frameSize = 1024;
  const hopSize = 512;
  const numFrames = Math.floor((channelData.length - frameSize) / hopSize);

  // Step 1: Compute energy per frame
  const energy = new Float32Array(numFrames);
  for (let i = 0; i < numFrames; i++) {
    let sum = 0;
    const offset = i * hopSize;
    for (let j = 0; j < frameSize; j++) {
      const sample = channelData[offset + j]!;
      sum += sample * sample;
    }
    energy[i] = sum / frameSize;
  }

  // Step 2: Compute spectral flux (positive energy changes)
  const flux = new Float32Array(numFrames);
  for (let i = 1; i < numFrames; i++) {
    const diff = energy[i]! - energy[i - 1]!;
    flux[i] = diff > 0 ? diff : 0;
  }

  // Step 3: Adaptive thresholding
  const windowSize = 16;
  const thresholdMultiplier = 1.5;
  const onsets: number[] = [];

  for (let i = windowSize; i < numFrames - windowSize; i++) {
    // Local average
    let localAvg = 0;
    for (let j = i - windowSize; j <= i + windowSize; j++) {
      localAvg += flux[j]!;
    }
    localAvg /= windowSize * 2 + 1;

    // Peak detection
    if (
      flux[i]! > localAvg * thresholdMultiplier &&
      flux[i]! >= flux[i - 1]! &&
      flux[i]! >= flux[i + 1]!
    ) {
      const timeSec = (i * hopSize) / sampleRate;
      onsets.push(timeSec);
    }
  }

  // Step 4: Estimate BPM from inter-onset intervals
  const bpm = estimateBPM(onsets);
  const interval = 60 / bpm;

  // Step 5: Create regular beat grid from first onset
  const beats: DetectedBeat[] = [];
  if (onsets.length > 0) {
    const firstOnset = onsets[0]!;
    const duration = audioBuffer.duration;

    for (let t = firstOnset; t <= duration; t += interval) {
      // Find nearest onset for strength measurement
      const nearestOnset = onsets.reduce(
        (best, o) => (Math.abs(o - t) < Math.abs(best - t) ? o : best),
        onsets[0]!,
      );

      const timeDiff = Math.abs(nearestOnset - t);
      const strength = timeDiff < interval * 0.15 ? 1 - timeDiff / interval : 0.3;
      const beatIndex = Math.round((t - firstOnset) / interval);
      const isDownbeat = beatIndex % 4 === 0;

      beats.push({
        id: `beat_${beats.length}`,
        time: Math.round(t * 1000) / 1000,
        strength,
        isDownbeat,
        localBpm: bpm,
      });
    }
  }

  // Confidence based on onset count vs expected beats
  const expectedBeats = (audioBuffer.duration / 60) * bpm;
  const confidence = Math.min(1, onsets.length / Math.max(1, expectedBeats) * 0.8);

  return {
    bpm: Math.round(bpm),
    confidence: Math.round(confidence * 100) / 100,
    beats,
    isConsistent: confidence > 0.6,
    timeSignature: "4/4",
  };
}

/** Estimate BPM from a list of onset times */
function estimateBPM(onsets: number[]): number {
  if (onsets.length < 2) return 120;

  // Compute inter-onset intervals
  const intervals: number[] = [];
  for (let i = 1; i < onsets.length; i++) {
    intervals.push(onsets[i]! - onsets[i - 1]!);
  }

  // Histogram-based BPM estimation
  const bpmCounts = new Map<number, number>();
  for (const interval of intervals) {
    if (interval < 0.1 || interval > 2) continue; // Filter extreme values
    // Convert interval to BPM
    const bpm = Math.round(60 / interval);
    // Allow ±2 BPM tolerance
    for (let delta = -2; delta <= 2; delta++) {
      const candidate = bpm + delta;
      if (candidate >= 40 && candidate <= 240) {
        bpmCounts.set(candidate, (bpmCounts.get(candidate) ?? 0) + 1);
      }
    }
  }

  // Find most common BPM
  let bestBpm = 120;
  let bestCount = 0;
  for (const [bpm, count] of bpmCounts) {
    if (count > bestCount) {
      bestCount = count;
      bestBpm = bpm;
    }
  }

  return bestBpm;
}

/* ═══════════════════════════════════════════════════
   Simplified Beat Detection (No AudioBuffer Required)
   ═══════════════════════════════════════════════════ */

/**
 * Generate beats from a known BPM.
 * Used when we know the BPM but don't have the full audio data.
 */
export function generateBeatsFromBPM(
  bpm: number,
  durationSec: number,
  offset: number = 0,
): DetectedBeat[] {
  const beats: DetectedBeat[] = [];
  const interval = 60 / bpm;
  let index = 0;

  for (let t = offset; t <= durationSec + offset; t += interval) {
    const beatIndex = index % 4;
    beats.push({
      id: `beat_${index}`,
      time: Math.round(t * 1000) / 1000,
      strength: beatIndex === 0 ? 1 : 0.7,
      isDownbeat: beatIndex === 0,
      localBpm: bpm,
    });
    index++;
  }

  return beats;
}

/* ═══════════════════════════════════════════════════
   Auto-Ducking
   ═══════════════════════════════════════════════════ */

/** Compute gain reduction for auto-ducking */
export function computeDucking(
  sourceLevel: number, // RMS level of vocal/voice track (0-1)
  config: { amount: number; attack: number; release: number },
  previousGain: number,
  deltaTime: number,
): number {
  const targetGain = sourceLevel > 0.1
    ? 1 - (config.amount / 100) * sourceLevel
    : 1;

  // Smooth transition
  const rate = targetGain < previousGain
    ? config.attack / 1000  // Attack (ms → s)
    : config.release / 1000; // Release (ms → s)

  const coefficient = 1 - Math.exp(-deltaTime / Math.max(0.001, rate));
  return previousGain + (targetGain - previousGain) * coefficient;
}

/* ═══════════════════════════════════════════════════
   Audio Track Mix Utilities
   ═══════════════════════════════════════════════════ */

/** Create default EQ bands */
export function createDefaultEQBands(): EQBand[] {
  return [
    { id: "eq_low", type: "low-shelf", frequency: 100, gain: 0, q: 0.7, enabled: true },
    { id: "eq_lowmid", type: "peaking", frequency: 400, gain: 0, q: 1, enabled: true },
    { id: "eq_mid", type: "peaking", frequency: 1000, gain: 0, q: 1, enabled: true },
    { id: "eq_highmid", type: "peaking", frequency: 3000, gain: 0, q: 1, enabled: true },
    { id: "eq_high", type: "high-shelf", frequency: 8000, gain: 0, q: 0.7, enabled: true },
  ];
}

/** Create default compression config */
export function createDefaultCompression(): CompressionConfig {
  return {
    enabled: false,
    threshold: -20,
    ratio: 4,
    attack: 10,
    release: 100,
    knee: 6,
    makeupGain: 0,
  };
}

/** Create default track audio mix */
export function createDefaultTrackMix(trackId: string): TrackAudioMix {
  return {
    trackId,
    gain: 0,
    pan: 0,
    eqBands: createDefaultEQBands(),
    compression: createDefaultCompression(),
    muted: false,
    solo: false,
    volumeAutomation: [],
  };
}

/** Interpolate volume automation at a given time (ms) */
export function interpolateVolumeAutomation(
  points: VolumePoint[],
  timeMs: number,
): number {
  if (points.length === 0) return 0; // No automation = 0 dB change

  const sorted = [...points].sort((a, b) => a.timeMs - b.timeMs);

  if (timeMs <= sorted[0]!.timeMs) return sorted[0]!.value;
  if (timeMs >= sorted[sorted.length - 1]!.timeMs) return sorted[sorted.length - 1]!.value;

  let lower = sorted[0]!;
  let upper = sorted[sorted.length - 1]!;
  for (let i = 0; i < sorted.length - 1; i++) {
    if (timeMs >= sorted[i]!.timeMs && timeMs <= sorted[i + 1]!.timeMs) {
      lower = sorted[i]!;
      upper = sorted[i + 1]!;
      break;
    }
  }

  const t = (timeMs - lower.timeMs) / (upper.timeMs - lower.timeMs);
  const eased = applyEase(t, lower.ease);
  return lower.value + (upper.value - lower.value) * eased;
}

function applyEase(t: number, ease: VolumePoint["ease"]): number {
  switch (ease) {
    case "ease-in":
      return t * t;
    case "ease-out":
      return 1 - (1 - t) * (1 - t);
    case "smooth":
      return t * t * (3 - 2 * t);
    default:
      return t;
  }
}

/* ═══════════════════════════════════════════════════
   Beat-Sync Snap
   ═══════════════════════════════════════════════════ */

/** Snap a time value to the nearest beat */
export function snapToNearestBeat(
  timeSec: number,
  beats: DetectedBeat[],
  threshold: number = 0.05,
): number {
  let nearestBeat = timeSec;
  let minDist = Infinity;

  for (const beat of beats) {
    const dist = Math.abs(beat.time - timeSec);
    if (dist < minDist) {
      minDist = dist;
      nearestBeat = beat.time;
    }
  }

  return minDist < threshold ? nearestBeat : timeSec;
}

/** Snap a time value to the nearest downbeat */
export function snapToNearestDownbeat(
  timeSec: number,
  beats: DetectedBeat[],
  threshold: number = 0.1,
): number {
  let nearestDownbeat = timeSec;
  let minDist = Infinity;

  for (const beat of beats) {
    if (!beat.isDownbeat) continue;
    const dist = Math.abs(beat.time - timeSec);
    if (dist < minDist) {
      minDist = dist;
      nearestDownbeat = beat.time;
    }
  }

  return minDist < threshold ? nearestDownbeat : timeSec;
}

/* ═══════════════════════════════════════════════════
   Waveform Generation
   ═══════════════════════════════════════════════════ */

/** Generate waveform data for visualization */
export function generateWaveformData(
  audioBuffer: AudioBuffer,
  numSamples: number,
): Float32Array {
  const channelData = audioBuffer.getChannelData(0);
  if (!channelData) return new Float32Array(numSamples);

  const result = new Float32Array(numSamples);
  const samplesPerBin = Math.floor(channelData.length / numSamples);

  for (let i = 0; i < numSamples; i++) {
    let max = 0;
    const start = i * samplesPerBin;
    const end = Math.min(start + samplesPerBin, channelData.length);

    for (let j = start; j < end; j++) {
      const abs = Math.abs(channelData[j]!);
      if (abs > max) max = abs;
    }

    result[i] = max;
  }

  return result;
}
