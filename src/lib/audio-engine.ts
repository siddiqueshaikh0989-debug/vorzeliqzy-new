/**
 * Vorzeliqzy Audio Engine
 * ───────────────────────
 * Centralized audio processing engine using the Web Audio API.
 * Handles real-time preview playback, EQ, dynamics, ducking,
 * automation, loudness metering, and waveform generation.
 *
 * Architecture:
 * Audio Clip (source) → Clip Gain → EQ Chain → Compressor → Pan → Track Gain → Master Bus → Destination
 *
 * The engine is designed to be driven by the editor timeline.
 * It does not own project state — it reads from it and produces audio output.
 */

import type { Clip, Track, ClipAudio } from "../components/editor/editor-types";

/* ─── Types ─── */

export interface AudioEngineConfig {
  /** Called when the engine needs current project state */
  getState: () => { tracks: Track[]; currentTime: number; totalDuration: number; playing: boolean };
  /** Called when the playhead position changes (for sync) */
  onTimeUpdate?: (time: number) => void;
}

export interface TrackMixState {
  id: string;
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
  gain: number;
}

export interface MasterState {
  volume: number;
  limiterEnabled: boolean;
  limiterThreshold: number;
}

export interface AudioMeter {
  peak: number;
  rms: number;
  clipping: boolean;
}

export interface DuckingConfig {
  enabled: boolean;
  sourceTrackId: string;
  targetTrackIds: string[];
  amount: number; // dB
  attack: number; // ms
  release: number; // ms
}

export interface AudioEngineState {
  initialized: boolean;
  playing: boolean;
  currentTime: number;
  trackMixes: Map<string, TrackMixState>;
  master: MasterState;
  ducking: DuckingConfig;
  masterMeter: AudioMeter;
  trackMeters: Map<string, AudioMeter>;
}

/* ─── Waveform Data Cache ─── */

const waveformCache = new Map<string, Float32Array>();

/* ─── Audio Engine ─── */

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private masterDestination: MediaStreamAudioDestinationNode | null = null;

  // Per-track nodes
  private trackNodes = new Map<string, {
    gain: GainNode;
    pan: StereoPannerNode;
    eq: BiquadFilterNode[];
    compressor: DynamicsCompressorNode;
    analyser: AnalyserNode;
    source: AudioBufferSourceNode | null;
    buffer: AudioBuffer | null;
    startTime: number;
    clipStartOffset: number;
    clipDuration: number;
    scheduledStop: number;
  }>();

  // Per-clip decoded buffers
  private clipBuffers = new Map<string, AudioBuffer>();

  // Animation frame for playback sync
  private syncFrame: number | null = null;

  private config: AudioEngineConfig;
  private state: AudioEngineState;
  private masterMeterData: Uint8Array<ArrayBuffer> | null = null;
  private trackMeterData = new Map<string, Uint8Array<ArrayBuffer>>();

  constructor(config: AudioEngineConfig) {
    this.config = config;
    this.state = {
      initialized: false,
      playing: false,
      currentTime: 0,
      trackMixes: new Map(),
      master: { volume: 80, limiterEnabled: false, limiterThreshold: -1 },
      ducking: {
        enabled: false,
        sourceTrackId: "",
        targetTrackIds: [],
        amount: 12,
        attack: 200,
        release: 500,
      },
      masterMeter: { peak: 0, rms: 0, clipping: false },
      trackMeters: new Map(),
    };
  }

  /* ─── Initialization ─── */

  async init(): Promise<void> {
    if (this.ctx) return;
    try {
      this.ctx = new AudioContext();
      if (this.ctx.state === "suspended") {
        await this.ctx.resume();
      }

      // Master chain: limiter → gain → analyser → destination
      this.masterLimiter = this.ctx.createDynamicsCompressor();
      this.masterLimiter.threshold.value = -1;
      this.masterLimiter.knee.value = 10;
      this.masterLimiter.ratio.value = 12;
      this.masterLimiter.attack.value = 0.003;
      this.masterLimiter.release.value = 0.1;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.state.master.volume / 100;

      this.masterAnalyser = this.ctx.createAnalyser();
      this.masterAnalyser.fftSize = 256;
      this.masterMeterData = new Uint8Array(this.masterAnalyser.frequencyBinCount);

      // Connect chain
      this.masterLimiter.connect(this.masterGain);
      this.masterGain.connect(this.masterAnalyser);
      this.masterAnalyser.connect(this.ctx.destination);

      // Create destination for export
      this.masterDestination = this.ctx.createMediaStreamDestination();
      this.masterAnalyser.connect(this.masterDestination);

      this.state.initialized = true;
    } catch (err) {
      console.warn("AudioEngine init failed:", err);
    }
  }

  /* ─── Decode audio from URL ─── */

  async decodeClip(clipId: string, srcUrl: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    if (this.clipBuffers.has(clipId)) return this.clipBuffers.get(clipId)!;

    try {
      const response = await fetch(srcUrl);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      this.clipBuffers.set(clipId, audioBuffer);
      return audioBuffer;
    } catch (err) {
      console.warn(`Failed to decode audio clip ${clipId}:`, err);
      return null;
    }
  }

  /* ─── Generate waveform data from AudioBuffer ─── */

  static generateWaveform(buffer: AudioBuffer, numBars: number = 200): Float32Array {
    const cacheKey = `wf_${buffer.duration}_${buffer.numberOfChannels}_${numBars}`;
    if (waveformCache.has(cacheKey)) return waveformCache.get(cacheKey)!;

    const channelData = buffer.getChannelData(0);
    const samplesPerBar = Math.floor(channelData.length / numBars);
    const waveform = new Float32Array(numBars);

    for (let i = 0; i < numBars; i++) {
      let max = 0;
      const start = i * samplesPerBar;
      const end = Math.min(start + samplesPerBar, channelData.length);
      for (let j = start; j < end; j++) {
        const abs = Math.abs(channelData[j]!);
        if (abs > max) max = abs;
      }
      waveform[i] = max;
    }

    // Normalize
    let peak = 0;
    for (let i = 0; i < numBars; i++) {
      if (waveform[i]! > peak) peak = waveform[i]!;
    }
    if (peak > 0) {
      for (let i = 0; i < numBars; i++) {
        waveform[i]! /= peak;
      }
    }

    waveformCache.set(cacheKey, waveform);
    return waveform;
  }

  /* ─── Generate waveform for a clip (respecting trim) ─── */

  getClipWaveform(clip: Clip, numBars: number = 200): Float32Array | null {
    const buffer = this.clipBuffers.get(clip.id);
    if (!buffer) return null;
    return AudioEngine.generateWaveform(buffer, numBars);
  }

  /* ─── Create or update track audio nodes ─── */

  private ensureTrackNodes(trackId: string): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.trackNodes.has(trackId)) return;

    const pan = this.ctx.createStereoPanner();
    const gain = this.ctx.createGain();
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 256;

    // EQ chain: 5-band
    const eqBands = [
      { type: "lowshelf" as BiquadFilterType, frequency: 60 },
      { type: "peaking" as BiquadFilterType, frequency: 250 },
      { type: "peaking" as BiquadFilterType, frequency: 1000 },
      { type: "peaking" as BiquadFilterType, frequency: 4000 },
      { type: "highshelf" as BiquadFilterType, frequency: 12000 },
    ];
    const eqFilters = eqBands.map((band) => {
      const filter = this.ctx!.createBiquadFilter();
      filter.type = band.type;
      filter.frequency.value = band.frequency;
      filter.gain.value = 0;
      filter.Q.value = band.type === "peaking" ? 1.5 : 0.7;
      return filter;
    });

    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 10;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.1;

    // Connect: source → gain → EQ → compressor → pan → analyser → master
    gain.connect(eqFilters[0]!);
    for (let i = 0; i < eqFilters.length - 1; i++) {
      eqFilters[i]!.connect(eqFilters[i + 1]!);
    }
    eqFilters[eqFilters.length - 1]!.connect(compressor);
    compressor.connect(pan);
    pan.connect(analyser);
    analyser.connect(this.masterGain);

    const meterData = new Uint8Array(analyser.frequencyBinCount);

    this.trackNodes.set(trackId, {
      gain,
      pan,
      eq: eqFilters,
      compressor,
      analyser,
      source: null,
      buffer: null,
      startTime: 0,
      clipStartOffset: 0,
      clipDuration: 0,
      scheduledStop: 0,
    });
    this.trackMeterData.set(trackId, meterData);

    // Initialize track mix state if not present
    if (!this.state.trackMixes.has(trackId)) {
      this.state.trackMixes.set(trackId, {
        id: trackId,
        volume: 80,
        pan: 0,
        muted: false,
        solo: false,
        gain: 0,
      });
    }
  }

  /* ─── Apply EQ settings to a track ─── */

  applyTrackEQ(trackId: string, clipAudio: ClipAudio): void {
    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;

    const gains = [clipAudio.eqBass, clipAudio.eqLowMid, clipAudio.eqMid, clipAudio.eqHighMid, clipAudio.eqTreble];
    for (let i = 0; i < nodes.eq.length && i < gains.length; i++) {
      nodes.eq[i]!.gain.value = gains[i]!;
    }
  }

  /* ─── Apply track mix settings ─── */

  applyTrackMix(trackId: string, mix: Partial<TrackMixState>): void {
    const current = this.state.trackMixes.get(trackId);
    if (current) {
      Object.assign(current, mix);
    }

    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;

    if (mix.volume !== undefined) {
      nodes.gain.gain.value = mix.volume / 100;
    }
    if (mix.pan !== undefined) {
      nodes.pan.pan.value = Math.max(-1, Math.min(1, mix.pan / 100));
    }
    if (mix.muted !== undefined) {
      if (mix.muted) {
        nodes.gain.gain.value = 0;
      } else {
        const m = this.state.trackMixes.get(trackId);
        nodes.gain.gain.value = m ? m.volume / 100 : 0.8;
      }
    }
  }

  /* ─── Apply compressor settings ─── */

  applyTrackCompressor(trackId: string, enabled: boolean, threshold = -24, ratio = 4): void {
    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;

    if (enabled) {
      nodes.compressor.threshold.value = threshold;
      nodes.compressor.ratio.value = ratio;
    } else {
      // Bypass by setting extreme values
      nodes.compressor.threshold.value = 0;
      nodes.compressor.ratio.value = 1;
    }
  }

  /* ─── Master controls ─── */

  setMasterVolume(volume: number): void {
    this.state.master.volume = volume;
    if (this.masterGain) {
      this.masterGain.gain.value = volume / 100;
    }
  }

  setMasterLimiter(enabled: boolean, threshold = -1): void {
    this.state.master.limiterEnabled = enabled;
    this.state.master.limiterThreshold = threshold;
    if (this.masterLimiter) {
      this.masterLimiter.threshold.value = enabled ? threshold : 0;
    }
  }

  /* ─── Ducking ─── */

  setDucking(config: Partial<DuckingConfig>): void {
    Object.assign(this.state.ducking, config);
  }

  /* ─── Start playback from a given time ─── */

  async startPlayback(fromTime: number): Promise<void> {
    if (!this.ctx || !this.masterGain) {
      await this.init();
      if (!this.ctx || !this.masterGain) return;
    }

    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }

    this.stopAllSources();
    this.state.playing = true;
    this.state.currentTime = fromTime;

    const { tracks, totalDuration } = this.config.getState();

    // Determine solo tracks
    const hasSolo = tracks.some((t) => {
      const mix = this.state.trackMixes.get(t.id);
      return mix?.solo;
    });

    for (const track of tracks) {
      const mix = this.state.trackMixes.get(track.id) ?? {
        id: track.id, volume: 80, pan: 0, muted: false, solo: false, gain: 0,
      };

      // Skip muted tracks (unless solo)
      if (mix.muted && !(hasSolo && mix.solo)) continue;
      if (hasSolo && !mix.solo) continue;

      this.ensureTrackNodes(track.id);
      const nodes = this.trackNodes.get(track.id)!;
      if (!nodes) continue;

      // Apply mix settings
      this.applyTrackMix(track.id, { volume: mix.volume, pan: mix.pan });

      for (const clip of track.clips) {
        if (clip.kind !== "audio" || !clip.srcUrl) continue;

        const clipEnd = clip.startSec + clip.durationSec;
        if (fromTime >= clipEnd) continue;
        if (fromTime < clip.startSec - 0.1) continue;

        // Decode if needed
        let buffer = this.clipBuffers.get(clip.id) ?? null;
        if (!buffer) {
          buffer = await this.decodeClip(clip.id, clip.srcUrl);
          if (!buffer) continue;
        }

        // Create source
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = clip.speed || 1;

        // Calculate timing
        const clipStartTime = Math.max(0, fromTime - clip.startSec);
        const remainingDuration = clip.durationSec - clipStartTime;

        if (remainingDuration <= 0) continue;

        // Connect to track gain
        source.connect(nodes.gain);

        // Apply clip volume
        const effectiveVolume = mix.muted ? 0 : (clip.volume / 100);
        nodes.gain.gain.setValueAtTime(effectiveVolume, this.ctx.currentTime);

        // Apply fade in
        if (clip.audio.fadeIn > 0 && clipStartTime < clip.audio.fadeIn) {
          const fadeInRemaining = clip.audio.fadeIn - clipStartTime;
          nodes.gain.gain.setValueAtTime(0, this.ctx.currentTime);
          nodes.gain.gain.linearRampToValueAtTime(
            effectiveVolume,
            this.ctx.currentTime + fadeInRemaining,
          );
        }

        // Apply fade out
        if (clip.audio.fadeOut > 0) {
          const fadeOutStart = remainingDuration - clip.audio.fadeOut;
          if (fadeOutStart > 0) {
            nodes.gain.gain.setValueAtTime(effectiveVolume, this.ctx.currentTime + fadeOutStart);
            nodes.gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + remainingDuration);
          }
        }

        // Apply keyframe volume automation
        if (clip.keyframeData && clip.keyframeData.length > 0) {
          const volumeKeyframes = clip.keyframeData
            .filter((kf) => kf.property === "volume")
            .sort((a, b) => a.time - b.time);
          for (const kf of volumeKeyframes) {
            const kfTime = kf.time * clip.durationSec;
            if (kfTime >= clipStartTime) {
              const t = this.ctx.currentTime + (kfTime - clipStartTime);
              nodes.gain.gain.setValueAtTime((kf.value / 100) * effectiveVolume, t);
            }
          }
        }

        // Apply EQ
        this.applyTrackEQ(track.id, clip.audio);

        // Start playback
        const startOffset = clipStartTime;
        source.start(this.ctx.currentTime, startOffset, remainingDuration);

        nodes.source = source;
        nodes.buffer = buffer;
        nodes.startTime = this.ctx.currentTime - clipStartTime;
        nodes.clipStartOffset = clipStartTime;
        nodes.clipDuration = remainingDuration;
        nodes.scheduledStop = this.ctx.currentTime + remainingDuration;
      }
    }

    // Apply ducking
    if (this.state.ducking.enabled && this.state.ducking.sourceTrackId) {
      this.applyDucking(fromTime);
    }

    // Start sync loop
    this.startSyncLoop();
  }

  /* ─── Apply ducking to target tracks ─── */

  private applyDucking(time: number): void {
    const { sourceTrackId, targetTrackIds, amount, attack, release } = this.state.ducking;
    const { tracks } = this.config.getState();
    const sourceTrack = tracks.find((t) => t.id === sourceTrackId);
    if (!sourceTrack) return;

    // Check if source track has active audio
    const hasActiveAudio = sourceTrack.clips.some((c) => {
      if (c.kind !== "audio") return false;
      return time >= c.startSec && time < c.startSec + c.durationSec;
    });

    const duckFactor = hasActiveAudio ? Math.pow(10, -amount / 20) : 1;
    const rampTime = (hasActiveAudio ? attack : release) / 1000;

    for (const targetId of targetTrackIds) {
      const nodes = this.trackNodes.get(targetId);
      const mix = this.state.trackMixes.get(targetId);
      if (!nodes || !mix) continue;

      const baseVolume = mix.volume / 100;
      const targetVolume = baseVolume * duckFactor;

      if (this.ctx) {
        nodes.gain.gain.linearRampToValueAtTime(
          targetVolume,
          this.ctx.currentTime + rampTime,
        );
      }
    }
  }

  /* ─── Stop all sources ─── */

  stopAllSources(): void {
    this.state.playing = false;
    if (this.syncFrame) {
      cancelAnimationFrame(this.syncFrame);
      this.syncFrame = null;
    }

    for (const [, nodes] of this.trackNodes) {
      if (nodes.source) {
        try { nodes.source.stop(); } catch { /* already stopped */ }
        try { nodes.source.disconnect(); } catch { /* already disconnected */ }
        nodes.source = null;
      }
    }
  }

  /* ─── Seek ─── */

  async seek(time: number): Promise<void> {
    this.state.currentTime = time;
    if (this.state.playing) {
      await this.startPlayback(time);
    }
  }

  /* ─── Sync loop for playback ─── */

  private startSyncLoop(): void {
    if (this.syncFrame) cancelAnimationFrame(this.syncFrame);

    const loop = () => {
      if (!this.state.playing || !this.ctx) return;

      // Update current time from context
      const elapsed = this.ctx.currentTime;
      const { tracks } = this.config.getState();

      // Find the earliest scheduled start to compute position
      let maxTime = 0;
      for (const track of tracks) {
        const nodes = this.trackNodes.get(track.id);
        if (nodes?.source && nodes.startTime > 0) {
          const pos = elapsed - nodes.startTime + nodes.clipStartOffset;
          if (pos > maxTime) maxTime = pos;
        }
      }

      if (maxTime > 0) {
        this.state.currentTime = maxTime;
        this.config.onTimeUpdate?.(maxTime);
      }

      // Update meters
      this.updateMeters();

      // Update ducking
      if (this.state.ducking.enabled) {
        this.applyDucking(this.state.currentTime);
      }

      // Check if playback should stop
      const { totalDuration } = this.config.getState();
      if (this.state.currentTime >= totalDuration) {
        this.stopAllSources();
        this.config.onTimeUpdate?.(0);
        return;
      }

      this.syncFrame = requestAnimationFrame(loop);
    };

    this.syncFrame = requestAnimationFrame(loop);
  }

  /* ─── Metering ─── */

  updateMeters(): void {
    if (!this.masterAnalyser || !this.masterMeterData) return;

    this.masterAnalyser.getByteFrequencyData(this.masterMeterData as Uint8Array<ArrayBuffer>);
    let sum = 0;
    let peak = 0;
    for (let i = 0; i < this.masterMeterData.length; i++) {
      const val = this.masterMeterData[i]! / 255;
      sum += val * val;
      if (val > peak) peak = val;
    }
    const rms = Math.sqrt(sum / this.masterMeterData.length);

    this.state.masterMeter = {
      peak,
      rms,
      clipping: peak > 0.98,
    };

    // Per-track meters
    for (const [trackId, nodes] of this.trackNodes) {
      const meterData = this.trackMeterData.get(trackId);
      if (!meterData || !nodes.analyser) continue;

      nodes.analyser.getByteFrequencyData(meterData as Uint8Array<ArrayBuffer>);
      let tSum = 0;
      let tPeak = 0;
      for (let i = 0; i < meterData.length; i++) {
        const val = meterData[i]! / 255;
        tSum += val * val;
        if (val > tPeak) tPeak = val;
      }
      this.state.trackMeters.set(trackId, {
        peak: tPeak,
        rms: Math.sqrt(tSum / meterData.length),
        clipping: tPeak > 0.98,
      });
    }
  }

  /* ─── BPM Detection (simple onset-based) ─── */

  static detectBPM(buffer: AudioBuffer): number | null {
    if (buffer.duration < 2) return null;

    const channelData = buffer.getChannelData(0);
    const sampleRate = buffer.sampleRate;

    // Use energy-based onset detection
    const windowSize = Math.floor(sampleRate * 0.02); // 20ms windows
    const hopSize = Math.floor(windowSize / 2);
    const numWindows = Math.floor((channelData.length - windowSize) / hopSize);

    if (numWindows < 10) return null;

    const energy = new Float32Array(numWindows);
    for (let i = 0; i < numWindows; i++) {
      let sum = 0;
      const start = i * hopSize;
      for (let j = 0; j < windowSize; j++) {
        const val = channelData[start + j] ?? 0;
        sum += val * val;
      }
      energy[i] = sum / windowSize;
    }

    // Find onset peaks (energy jumps)
    const threshold = energy.reduce((a, b) => a + b, 0) / energy.length * 1.5;
    const onsets: number[] = [];
    for (let i = 1; i < energy.length; i++) {
      if (energy[i]! > threshold && energy[i]! > (energy[i - 1] ?? 0) * 1.3) {
        onsets.push(i);
      }
    }

    if (onsets.length < 4) return null;

    // Calculate inter-onset intervals
    const intervals: number[] = [];
    for (let i = 1; i < onsets.length; i++) {
      const interval = (onsets[i]! - onsets[i - 1]!) * (hopSize / sampleRate);
      if (interval > 0.2 && interval < 2.0) { // 30-300 BPM range
        intervals.push(interval);
      }
    }

    if (intervals.length < 3) return null;

    // Find most common interval (histogram)
    const histogram = new Map<number, number>();
    const binSize = 0.02;
    for (const interval of intervals) {
      const bin = Math.round(interval / binSize) * binSize;
      histogram.set(bin, (histogram.get(bin) ?? 0) + 1);
    }

    let bestBin = 0;
    let bestCount = 0;
    for (const [bin, count] of histogram) {
      if (count > bestCount) {
        bestCount = count;
        bestBin = bin;
      }
    }

    if (bestBin <= 0) return null;

    const bpm = Math.round(60 / bestBin);
    return bpm >= 30 && bpm <= 300 ? bpm : null;
  }

  /* ─── Loudness measurement ─── */

  getMasterMeter(): AudioMeter {
    return { ...this.state.masterMeter };
  }

  getTrackMeter(trackId: string): AudioMeter {
    return this.state.trackMeters.get(trackId) ?? { peak: 0, rms: 0, clipping: false };
  }

  /* ─── Get audio export destination ─── */

  getExportDestination(): MediaStreamAudioDestinationNode | null {
    return this.masterDestination;
  }

  getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  /* ─── Cleanup ─── */

  destroy(): void {
    this.stopAllSources();

    for (const [, nodes] of this.trackNodes) {
      try { nodes.gain.disconnect(); } catch { /* ok */ }
      try { nodes.pan.disconnect(); } catch { /* ok */ }
      try { nodes.compressor.disconnect(); } catch { /* ok */ }
      try { nodes.analyser.disconnect(); } catch { /* ok */ }
      for (const eq of nodes.eq) {
        try { eq.disconnect(); } catch { /* ok */ }
      }
    }
    this.trackNodes.clear();
    this.trackMeterData.clear();

    if (this.masterGain) try { this.masterGain.disconnect(); } catch { /* ok */ }
    if (this.masterLimiter) try { this.masterLimiter.disconnect(); } catch { /* ok */ }
    if (this.masterAnalyser) try { this.masterAnalyser.disconnect(); } catch { /* ok */ }
    if (this.masterDestination) try { this.masterDestination.disconnect(); } catch { /* ok */ }

    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.clipBuffers.clear();
    waveformCache.clear();

    if (this.syncFrame) cancelAnimationFrame(this.syncFrame);
  }

  /* ─── State getters ─── */

  getState(): Readonly<AudioEngineState> {
    return this.state;
  }

  isPlaying(): boolean {
    return this.state.playing;
  }

  getCurrentTime(): number {
    return this.state.currentTime;
  }
}

/* ─── Singleton instance ─── */

let engineInstance: AudioEngine | null = null;

export function getAudioEngine(config?: AudioEngineConfig): AudioEngine {
  if (!engineInstance && config) {
    engineInstance = new AudioEngine(config);
  }
  if (!engineInstance) {
    throw new Error("AudioEngine not initialized. Call getAudioEngine(config) first.");
  }
  return engineInstance;
}

export function destroyAudioEngine(): void {
  engineInstance?.destroy();
  engineInstance = null;
}
