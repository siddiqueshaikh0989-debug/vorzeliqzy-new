/**
 * Vorzeliqzy Export Renderer
 * ─────────────────────────
 * Renders the actual project timeline composition onto a canvas
 * for real video export via MediaRecorder.
 *
 * Handles:
 * - Real video frame extraction onto canvas
 * - Real image rendering
 * - Text overlay rendering
 * - Effects/adjustments as CSS filters on canvas
 * - Keyframe interpolation (position, scale, rotation, opacity)
 * - Transition fade rendering
 * - Track layer ordering
 * - Timecode overlay
 */

import type { Clip, ClipKeyframe, ClipAdjustments, Track } from "./editor-types";
import { renderEffectCSS } from "./effect-registry";

/* ─── Keyframe Interpolation (mirrors PreviewCompositor) ─── */

function interpolateKeyframes(
  keyframes: ClipKeyframe[],
  property: string,
  normalizedTime: number,
): number | null {
  const relevant = keyframes
    .filter((kf) => kf.property === property)
    .sort((a, b) => a.time - b.time);

  if (relevant.length === 0) return null;
  if (relevant.length === 1) return relevant[0]!.value;
  if (normalizedTime <= relevant[0]!.time) return relevant[0]!.value;
  if (normalizedTime >= relevant[relevant.length - 1]!.time)
    return relevant[relevant.length - 1]!.value;

  let lower = relevant[0]!;
  let upper = relevant[relevant.length - 1]!;
  for (let i = 0; i < relevant.length - 1; i++) {
    const a = relevant[i]!;
    const b = relevant[i + 1]!;
    if (normalizedTime >= a.time && normalizedTime <= b.time) {
      lower = a;
      upper = b;
      break;
    }
  }

  if (lower.time === upper.time) return lower.value;
  const t = (normalizedTime - lower.time) / (upper.time - lower.time);
  const eased = applyEasing(t, lower.ease);
  return lower.value + (upper.value - lower.value) * eased;
}

function applyEasing(t: number, ease: ClipKeyframe["ease"]): number {
  switch (ease) {
    case "ease-in": return t * t;
    case "ease-out": return 1 - (1 - t) * (1 - t);
    case "smooth": return t * t * (3 - 2 * t);
    default: return t;
  }
}

/* ─── Build CSS adjustments string ─── */

function buildAdjustmentCSS(adj: ClipAdjustments): string {
  const filters: string[] = [];
  if (adj.brightness !== 0) filters.push(`brightness(${1 + adj.brightness / 200})`);
  if (adj.exposure !== 0) filters.push(`brightness(${1 + adj.exposure / 100})`);
  if (adj.contrast !== 0) filters.push(`contrast(${1 + adj.contrast / 100})`);
  if (adj.saturation !== 0) filters.push(`saturate(${1 + adj.saturation / 100})`);
  if (adj.vibrance !== 0) filters.push(`saturate(${1 + adj.vibrance / 150})`);
  if (adj.temperature !== 0) filters.push(`hue-rotate(${adj.temperature * 0.3}deg)`);
  if (adj.highlights !== 0) filters.push(`brightness(${1 + adj.highlights / 300})`);
  if (adj.shadows !== 0) filters.push(`brightness(${1 + adj.shadows / 300})`);
  if (adj.clarity !== 0) filters.push(`contrast(${1 + adj.clarity / 200})`);
  if (adj.sharpen !== 0) filters.push(`contrast(${1 + adj.sharpen / 400})`);
  if (adj.grain !== 0) filters.push(`contrast(${1 + adj.grain / 500})`);
  if (adj.fade !== 0) filters.push(`brightness(${1 + adj.fade / 200})`);
  if (adj.vignette !== 0) filters.push(`contrast(${1 + Math.abs(adj.vignette) / 200})`);
  return filters.join(" ");
}

/* ─── Video frame seek helper ─── */

function seekVideo(
  video: HTMLVideoElement,
  time: number,
): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - time) < 0.02) {
      resolve();
      return;
    }
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      resolve();
    };
    video.addEventListener("seeked", onSeeked);
    video.currentTime = Math.max(0, time);
    // Timeout fallback in case seeked never fires
    setTimeout(() => {
      video.removeEventListener("seeked", onSeeked);
      resolve();
    }, 2000);
  });
}

/* ─── Active clip interface ─── */

interface ActiveClip {
  clip: Clip;
  trackIndex: number;
  adjustedTime: number; // time relative to clip start, accounting for speed
}

/* ─── ExportRenderer ─── */

export interface ExportRendererOptions {
  width: number;
  height: number;
  fps: number;
  tracks: Track[];
  totalDuration: number;
}

export type ExportRendererState = "idle" | "loading" | "ready" | "exporting" | "done" | "error" | "cancelled";

export type ExportRendererProgress = {
  state: ExportRendererState;
  progress: number; // 0–100
  currentFrame: number;
  totalFrames: number;
  currentTime: number;
  error?: string;
};

export class ExportRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private options: ExportRendererOptions;
  private state: ExportRendererState = "idle";
  private videoElements: Map<string, HTMLVideoElement> = new Map();
  private imageElements: Map<string, HTMLImageElement> = new Map();
  private abortController: AbortController | null = null;
  private onProgress?: (progress: ExportRendererProgress) => void;

  constructor(canvas: HTMLCanvasElement, options: ExportRendererOptions) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Failed to get 2D canvas context");
    this.ctx = ctx;
    this.options = options;

    canvas.width = options.width;
    canvas.height = options.height;
  }

  setState(state: ExportRendererState) {
    this.state = state;
  }

  setProgressCallback(cb: (progress: ExportRendererProgress) => void) {
    this.onProgress = cb;
  }

  /* ─── Pre-load all media ─── */

  async loadMedia(): Promise<void> {
    this.setState("loading");
    this.reportProgress(0, 0, 0);

    const loadPromises: Promise<void>[] = [];

    for (const track of this.options.tracks) {
      for (const clip of track.clips) {
        if (!clip.srcUrl) continue;
        if (clip.mimeType?.startsWith("video")) {
          loadPromises.push(this.loadVideo(clip));
        } else if (clip.mimeType?.startsWith("image")) {
          loadPromises.push(this.loadImage(clip));
        }
      }
    }

    // Wait for all media with timeout
    await Promise.race([
      Promise.all(loadPromises),
      new Promise<void>((_, reject) =>
        setTimeout(() => reject(new Error("Media loading timeout (10s)")), 10000)
      ),
    ]);

    this.setState("ready");
  }

  private async loadVideo(clip: Clip): Promise<void> {
    if (this.videoElements.has(clip.id)) return;
    if (!clip.srcUrl) return;

    return new Promise((resolve, reject) => {
      const video = document.createElement("video");
      video.crossOrigin = "anonymous";
      video.preload = "auto";
      video.muted = true; // We handle audio separately
      video.playsInline = true;

      const timeout = setTimeout(() => {
        reject(new Error(`Video load timeout: ${clip.label}`));
      }, 8000);

      video.onloadeddata = () => {
        clearTimeout(timeout);
        this.videoElements.set(clip.id, video);
        resolve();
      };

      video.onerror = () => {
        clearTimeout(timeout);
        // Non-fatal: clip will render as placeholder
        resolve();
      };

      video.src = clip.srcUrl ?? "";
      video.load();
    });
  }

  private async loadImage(clip: Clip): Promise<void> {
    if (this.imageElements.has(clip.id)) return;
    if (!clip.srcUrl) return;

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";

      const timeout = setTimeout(() => {
        resolve(); // Non-fatal
      }, 8000);

      img.onload = () => {
        clearTimeout(timeout);
        this.imageElements.set(clip.id, img);
        resolve();
      };

      img.onerror = () => {
        clearTimeout(timeout);
        resolve(); // Non-fatal
      };

      img.src = clip.srcUrl ?? "";
    });
  }

  /* ─── Get active clips at a given time ─── */

  private getActiveClips(time: number): ActiveClip[] {
    const layers: ActiveClip[] = [];

    for (let trackIdx = 0; trackIdx < this.options.tracks.length; trackIdx++) {
      const track = this.options.tracks[trackIdx]!;
      if (!track.visible) continue;

      for (const clip of track.clips) {
        const clipEnd = clip.startSec + clip.durationSec;
        if (time >= clip.startSec && time < clipEnd) {
          const adjustedTime = (time - clip.startSec) / (clip.speed || 1);
          layers.push({
            clip,
            trackIndex: trackIdx,
            adjustedTime: Math.max(0, Math.min(adjustedTime, clip.durationSec)),
          });
        }
      }
    }

    layers.sort((a, b) => a.trackIndex - b.trackIndex);
    return layers;
  }

  /* ─── Render a single frame ─── */

  async renderFrame(time: number): Promise<void> {
    const { width, height } = this.options;
    const ctx = this.ctx;

    // Clear
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    // Reset transform and filters
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.filter = "none";
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    const activeClips = this.getActiveClips(time);

    for (const { clip, trackIndex, adjustedTime } of activeClips) {
      ctx.save();

      // Get keyframe-interpolated transform
      const transform = { ...clip.transform };
      if (clip.keyframeData && clip.keyframeData.length > 0) {
        const normalizedTime = clip.durationSec > 0
          ? adjustedTime / clip.durationSec
          : 0;
        const posXP = interpolateKeyframes(clip.keyframeData, "x", normalizedTime);
        const posYP = interpolateKeyframes(clip.keyframeData, "y", normalizedTime);
        const scaleP = interpolateKeyframes(clip.keyframeData, "scale", normalizedTime);
        const rotP = interpolateKeyframes(clip.keyframeData, "rotation", normalizedTime);
        const opP = interpolateKeyframes(clip.keyframeData, "opacity", normalizedTime);
        if (posXP !== null) transform.x = posXP;
        if (posYP !== null) transform.y = posYP;
        if (scaleP !== null) transform.scale = scaleP;
        if (rotP !== null) transform.rotation = rotP;
        if (opP !== null) transform.opacity = opP;
      }

      // Build CSS filter string (adjustments + effects)
      const filterParts: string[] = [];
      const adjCSS = buildAdjustmentCSS(clip.adjustments);
      if (adjCSS) filterParts.push(adjCSS);
      for (const effectName of clip.effects) {
        const css = renderEffectCSS(effectName, clip.effectParams[effectName] ?? {});
        if (css) filterParts.push(css);
      }
      if (filterParts.length > 0) {
        ctx.filter = filterParts.join(" ");
      }

      // Transition opacity
      let transitionOpacity = 1;
      if (clip.transitionIn) {
        const transDur = clip.transitionIn.duration;
        const transType = clip.transitionIn.type;
        if (transType === "fade" || transType === "crossfade" || transType === "dissolve") {
          if (adjustedTime < transDur) {
            transitionOpacity = adjustedTime / transDur;
          }
        } else if (transType === "flash") {
          if (adjustedTime < transDur * 0.3) {
            transitionOpacity = 1 - (adjustedTime / (transDur * 0.3));
          } else if (adjustedTime < transDur) {
            transitionOpacity = (adjustedTime - transDur * 0.3) / (transDur * 0.7);
          }
        }
      }

      // Layer opacity
      const layerOpacity = (transform.opacity / 100) * transitionOpacity;
      ctx.globalAlpha = Math.max(0, Math.min(1, layerOpacity));

      // Compute transform
      const cx = width / 2 + (transform.x / 100) * width;
      const cy = height / 2 + (transform.y / 100) * height;
      ctx.translate(cx, cy);
      if (transform.scale !== 100) {
        const sx = (transform.flipH ? -1 : 1) * (transform.scale / 100);
        const sy = (transform.flipV ? -1 : 1) * (transform.scale / 100);
        ctx.scale(sx, sy);
      } else {
        if (transform.flipH) ctx.scale(-1, 1);
        if (transform.flipV) ctx.scale(1, -1);
      }
      if (transform.rotation !== 0) {
        ctx.rotate((transform.rotation * Math.PI) / 180);
      }

      // ── Render clip content ──

      if (clip.kind === "text") {
        this.renderTextClip(ctx, clip, width, height);
      } else if (clip.srcUrl && clip.mimeType?.startsWith("image")) {
        this.renderImageClip(ctx, clip, width, height);
      } else if (clip.srcUrl && clip.mimeType?.startsWith("video")) {
        this.renderVideoClip(ctx, clip, adjustedTime, width, height);
      } else if (clip.kind === "audio") {
        // Audio clips are not visually rendered
      } else {
        // Placeholder for clips without media source
        this.renderPlaceholderClip(ctx, clip, width, height, adjustedTime);
      }

      // Vignette overlay
      if (clip.adjustments.vignette > 0) {
        ctx.globalCompositeOperation = "source-over";
        const intensity = clip.adjustments.vignette / 100;
        const vigGrad = ctx.createRadialGradient(0, 0, width * 0.2, 0, 0, width * 0.8);
        vigGrad.addColorStop(0, "transparent");
        vigGrad.addColorStop(1, `rgba(0,0,0,${intensity * 0.6})`);
        ctx.fillStyle = vigGrad;
        ctx.fillRect(-width, -height, width * 2, height * 2);
      }

      ctx.restore();
    }

    // Timecode overlay
    this.renderTimecode(ctx, time, width, height);
  }

  /* ─── Render a video clip frame ─── */

  private renderVideoClip(
    ctx: CanvasRenderingContext2D,
    clip: Clip,
    adjustedTime: number,
    width: number,
    height: number,
  ): void {
    const video = this.videoElements.get(clip.id);
    if (!video || !video.videoWidth) {
      this.renderPlaceholderClip(ctx, clip, width, height, adjustedTime);
      return;
    }

    // Seek video to the correct time (fire-and-forget for export speed)
    const targetTime = adjustedTime;
    if (Math.abs(video.currentTime - targetTime) > 0.03) {
      try { video.currentTime = targetTime; } catch { /* ignore */ }
    }

    // Draw the video frame
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const scale = Math.max(width / vw, height / vh);
    const drawW = vw * scale;
    const drawH = vh * scale;

    ctx.drawImage(video, -drawW / 2, -drawH / 2, drawW, drawH);
  }

  /* ─── Render an image clip ─── */

  private renderImageClip(
    ctx: CanvasRenderingContext2D,
    clip: Clip,
    width: number,
    height: number,
  ): void {
    const img = this.imageElements.get(clip.id);
    if (!img || !img.naturalWidth) {
      this.renderPlaceholderClip(ctx, clip, width, height, 0);
      return;
    }

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(width / iw, height / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;

    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  }

  /* ─── Render a text clip ─── */

  private renderTextClip(
    ctx: CanvasRenderingContext2D,
    clip: Clip,
    width: number,
    height: number,
  ): void {
    const textConfig = clip.text;
    const fontSize = Math.round(width * textConfig.fontSize / 1920);
    ctx.fillStyle = textConfig.color;
    ctx.font = `${textConfig.fontWeight} ${fontSize}px "${textConfig.fontFamily}", sans-serif`;
    ctx.textAlign = textConfig.alignment as CanvasTextAlign;
    ctx.textBaseline = "middle";

    if (textConfig.shadow > 0) {
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = textConfig.shadow;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = textConfig.shadow / 2;
    }

    if (textConfig.stroke > 0) {
      ctx.strokeStyle = textConfig.strokeColor;
      ctx.lineWidth = textConfig.stroke;
      ctx.strokeText(clip.label, 0, 0);
    }

    ctx.fillText(clip.label, 0, 0);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
  }

  /* ─── Render placeholder for clips without media ─── */

  private renderPlaceholderClip(
    ctx: CanvasRenderingContext2D,
    clip: Clip,
    width: number,
    height: number,
    adjustedTime: number,
  ): void {
    const hue = (clip.id.charCodeAt(1) * 37) % 360;
    const grad = ctx.createLinearGradient(-width / 4, -height / 4, width / 4, height / 4);
    grad.addColorStop(0, `hsl(${hue}, 30%, 20%)`);
    grad.addColorStop(0.5, `hsl(${(hue + 30) % 360}, 35%, 25%)`);
    grad.addColorStop(1, `hsl(${(hue + 60) % 360}, 30%, 18%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(-width * 0.4, -height * 0.4, width * 0.8, height * 0.8);

    // Label
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = `${Math.round(width * 0.025)}px "Space Grotesk", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(clip.label, 0, -10);

    // Progress indicator
    const progress = clip.durationSec > 0
      ? Math.min(1, adjustedTime / clip.durationSec)
      : 0;
    ctx.fillStyle = "rgba(212, 160, 83, 0.5)";
    ctx.fillRect(-width * 0.3, height * 0.3, width * 0.6 * progress, 3);
  }

  /* ─── Render timecode overlay ─── */

  private renderTimecode(
    ctx: CanvasRenderingContext2D,
    time: number,
    width: number,
    height: number,
  ): void {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    const frames = Math.floor((time % 1) * (this.options.fps || 30));
    const tc = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}:${String(frames).padStart(2, "0")}`;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "rgba(212, 160, 83, 0.7)";
    ctx.font = `bold ${Math.round(width * 0.011)}px "Space Grotesk", monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(tc, 16, height - 12);
    ctx.restore();
  }

  /* ─── Export loop ─── */

  async startExport(
    mediaRecorder: MediaRecorder,
    onProgress: (progress: number, frame: number, total: number) => void,
    signal: AbortSignal,
  ): Promise<void> {
    this.setState("exporting");
    this.abortController = new AbortController();

    const { fps, totalDuration } = this.options;
    const frameInterval = 1 / fps;
    const totalFrames = Math.ceil(totalDuration * fps);
    const frameIntervalMs = 1000 / fps;

    let currentFrame = 0;
    let currentTime = 0;

    return new Promise<void>((resolve, reject) => {
      const renderNext = async () => {
        if (signal.aborted || this.abortController?.signal.aborted) {
          mediaRecorder.stop();
          this.setState("cancelled");
          reject(new Error("Export cancelled"));
          return;
        }

        if (currentTime >= totalDuration) {
          // Render one final frame
          await this.renderFrame(Math.max(0, totalDuration - 0.001));
          mediaRecorder.stop();
          this.setState("done");
          onProgress(100, totalFrames, totalFrames);
          resolve();
          return;
        }

        try {
          // Seek all video clips to the correct time before drawing
          const activeClips = this.getActiveClips(currentTime);
          const seekPromises = activeClips
            .filter(({ clip }) => clip.mimeType?.startsWith("video"))
            .map(({ clip, adjustedTime }) => {
              const video = this.videoElements.get(clip.id);
              if (video && Math.abs(video.currentTime - adjustedTime) > 0.03) {
                return seekVideo(video, adjustedTime);
              }
              return Promise.resolve();
            });

          await Promise.all(seekPromises);

          // Render the frame
          await this.renderFrame(currentTime);

          currentFrame++;
          currentTime += frameInterval;

          const progress = totalDuration > 0
            ? Math.min(100, Math.round((currentTime / totalDuration) * 100))
            : 0;
          onProgress(progress, currentFrame, totalFrames);

          // Schedule next frame
          setTimeout(renderNext, frameIntervalMs);
        } catch (err) {
          reject(err);
        }
      };

      mediaRecorder.onstop = () => {
        this.setState("done");
        resolve();
      };

      mediaRecorder.onerror = (e) => {
        reject(new Error(`MediaRecorder error: ${(e as ErrorEvent).message || "unknown"}`));
      };

      // Start recording
      if (mediaRecorder.state === "inactive") {
        mediaRecorder.start();
      }

      // Begin render loop
      renderNext();
    });
  }

  cancel(): void {
    this.abortController?.abort();
    this.setState("cancelled");
  }

  /* ─── Static helpers ─── */

  static getSupportedMimeType(preferred: string): string {
    const types = [
      preferred,
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp8",
      "video/webm",
      "video/mp4",
      "video/mp4;codecs=avc1",
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return "";
  }

  static getResolution(resolution: string): { w: number; h: number } {
    const map: Record<string, { w: number; h: number }> = {
      "720p": { w: 1280, h: 720 },
      "1080p": { w: 1920, h: 1080 },
      "2K": { w: 2560, h: 1440 },
      "4K": { w: 3840, h: 2160 },
    };
    return map[resolution] ?? { w: 1920, h: 1080 };
  }

  /* ─── Private helper for progress reporting ─── */

  private reportProgress(progress: number, frame: number, total: number): void {
    if (this.onProgress) {
      this.onProgress({
        state: this.state,
        progress,
        currentFrame: frame,
        totalFrames: total,
        currentTime: 0,
      });
    }
  }
}

/* ─── Audio Mixer for export ─── */

export interface AudioMixConfig {
  tracks: Track[];
  totalDuration: number;
  destination: AudioNode;
}

/**
 * Creates an AudioContext, decodes all audio clips, and schedules them
 * to play through the provided destination node (e.g., MediaStreamDestination).
 *
 * Returns a cleanup function and the AudioContext.
 */
export function createAudioMixer(config: AudioMixConfig): {
  ctx: AudioContext;
  cleanup: () => void;
  start: () => Promise<void>;
} {
  const ctx = new AudioContext();
  const sourceNodes: AudioBufferSourceNode[] = [];
  const gainNodes: GainNode[] = [];
  const decodePromises: Promise<{ buffer: AudioBuffer; clip: Clip } | null>[] = [];

  // Decode all audio clips
  for (const track of config.tracks) {
    if (track.kind !== "audio" && !track.clips.some((c) => c.kind === "audio")) continue;
    for (const clip of track.clips) {
      if (clip.kind !== "audio" || !clip.srcUrl) continue;
      if (clip.muted) continue;

      const promise = fetch(clip.srcUrl)
        .then((res) => res.arrayBuffer())
        .then((buf) => ctx.decodeAudioData(buf))
        .then((audioBuf) => ({ buffer: audioBuf, clip }))
        .catch(() => null);

      decodePromises.push(promise);
    }
  }

  let resolvedBuffers: { buffer: AudioBuffer; clip: Clip }[] = [];

  async function start() {
    resolvedBuffers = (await Promise.all(decodePromises)).filter(
      (r): r is { buffer: AudioBuffer; clip: Clip } => r !== null,
    );

    for (const { buffer, clip } of resolvedBuffers) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gainNode = ctx.createGain();
      gainNode.gain.value = clip.volume / 100;

      // Fade in
      if (clip.audio.fadeIn > 0) {
        gainNode.gain.setValueAtTime(0, ctx.currentTime + clip.startSec);
        gainNode.gain.linearRampToValueAtTime(
          clip.volume / 100,
          ctx.currentTime + clip.startSec + clip.audio.fadeIn,
        );
      }

      // Fade out
      if (clip.audio.fadeOut > 0) {
        const fadeOutStart = ctx.currentTime + clip.startSec + clip.durationSec - clip.audio.fadeOut;
        gainNode.gain.setValueAtTime(clip.volume / 100, fadeOutStart);
        gainNode.gain.linearRampToValueAtTime(0, fadeOutStart + clip.audio.fadeOut);
      }

      // Keyframe-animated volume
      if (clip.keyframeData && clip.keyframeData.length > 0) {
        const volumeKeyframes = clip.keyframeData
          .filter((kf) => kf.property === "volume")
          .sort((a, b) => a.time - b.time);
        if (volumeKeyframes.length > 0) {
          for (const kf of volumeKeyframes) {
            const t = ctx.currentTime + clip.startSec + kf.time * clip.durationSec;
            gainNode.gain.setValueAtTime(kf.value / 100, t);
          }
        }
      }

      source.connect(gainNode);
      gainNode.connect(config.destination);

      sourceNodes.push(source);
      gainNodes.push(gainNode);

      // Schedule playback
      source.start(ctx.currentTime + clip.startSec, 0, clip.durationSec);
    }
  }

  function cleanup() {
    for (const node of sourceNodes) {
      try { node.stop(); } catch { /* already stopped */ }
      try { node.disconnect(); } catch { /* already disconnected */ }
    }
    for (const node of gainNodes) {
      try { node.disconnect(); } catch { /* already disconnected */ }
    }
    sourceNodes.length = 0;
    gainNodes.length = 0;
    ctx.close().catch(() => {});
  }

  return { ctx, cleanup, start };
}
