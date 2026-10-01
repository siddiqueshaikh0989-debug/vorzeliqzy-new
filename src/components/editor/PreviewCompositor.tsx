import { useEffect, useRef, useMemo, useCallback } from "react";
import { useEditor } from "./EditorContext";
import type { Clip, ClipKeyframe, ClipAdjustments } from "./editor-types";
import { renderEffectCSS } from "./effect-registry";

/* ─── Keyframe Interpolation ─── */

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

  // Before first keyframe
  if (normalizedTime <= relevant[0]!.time) return relevant[0]!.value;
  // After last keyframe
  if (normalizedTime >= relevant[relevant.length - 1]!.time)
    return relevant[relevant.length - 1]!.value;

  // Find surrounding keyframes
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

/* ─── Build CSS adjustments from clip ─── */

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

/* ─── Compositing Layer ─── */

interface CompositeLayer {
  clip: Clip;
  trackId: string;
  trackVisible: boolean;
  trackIndex: number;
  adjustedTime: number; // time relative to clip start
}

function CompositingLayer({
  layer,
  containerStyle,
  currentTime,
  isPlaying,
  onVideoReady,
}: {
  layer: CompositeLayer;
  containerStyle: React.CSSProperties;
  currentTime: number;
  isPlaying: boolean;
  onVideoReady?: (el: HTMLVideoElement) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const { clip, adjustedTime } = layer;

  // Build effective transform with keyframe interpolation
  const effectiveTransform = useMemo(() => {
    const t = { ...clip.transform };
    if (clip.keyframeData && clip.keyframeData.length > 0) {
      const normalizedTime = clip.durationSec > 0 ? adjustedTime / clip.durationSec : 0;
      const posXP = interpolateKeyframes(clip.keyframeData, "x", normalizedTime);
      const posYP = interpolateKeyframes(clip.keyframeData, "y", normalizedTime);
      const scaleP = interpolateKeyframes(clip.keyframeData, "scale", normalizedTime);
      const rotP = interpolateKeyframes(clip.keyframeData, "rotation", normalizedTime);
      const opP = interpolateKeyframes(clip.keyframeData, "opacity", normalizedTime);
      if (posXP !== null) t.x = posXP;
      if (posYP !== null) t.y = posYP;
      if (scaleP !== null) t.scale = scaleP;
      if (rotP !== null) t.rotation = rotP;
      if (opP !== null) t.opacity = opP;
    }
    return t;
  }, [clip.transform, clip.keyframeData, adjustedTime, clip.durationSec]);

  // Build CSS filter string
  const filterCSS = useMemo(() => {
    const parts: string[] = [];

    // Apply adjustments
    const adjCSS = buildAdjustmentCSS(clip.adjustments);
    if (adjCSS) parts.push(adjCSS);

    // Apply effects via registry
    for (const effectName of clip.effects) {
      const css = renderEffectCSS(effectName, clip.effectParams[effectName] ?? {});
      if (css) parts.push(css);
    }

    return parts.join(" ");
  }, [clip.adjustments, clip.effects, clip.effectParams]);

  // Build CSS transform
  const transformCSS = useMemo(() => {
    const transforms: string[] = [];
    if (effectiveTransform.scale !== 100) transforms.push(`scale(${effectiveTransform.scale / 100})`);
    if (effectiveTransform.rotation !== 0) transforms.push(`rotate(${effectiveTransform.rotation}deg)`);
    if (effectiveTransform.flipH) transforms.push("scaleX(-1)");
    if (effectiveTransform.flipV) transforms.push("scaleY(-1)");
    return transforms.join(" ");
  }, [effectiveTransform]);

  // Compute volume from keyframes
  const effectiveVolume = useMemo(() => {
    if (clip.keyframeData && clip.keyframeData.length > 0) {
      const normalizedTime = clip.durationSec > 0 ? adjustedTime / clip.durationSec : 0;
      const volP = interpolateKeyframes(clip.keyframeData, "volume", normalizedTime);
      if (volP !== null) return volP;
    }
    return clip.volume;
  }, [clip.keyframeData, clip.volume, adjustedTime, clip.durationSec]);

  // Sync video element with timeline
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !clip.srcUrl) return;

    const targetTime = adjustedTime;

    // Seek to the correct position if not playing or if out of sync
    if (!isPlaying) {
      if (Math.abs(video.currentTime - targetTime) > 0.05) {
        video.currentTime = targetTime;
      }
    }
  }, [adjustedTime, isPlaying, clip.srcUrl]);

  // Handle video play/pause
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !clip.srcUrl) return;

    if (isPlaying) {
      video.play().catch(() => {
        // Autoplay blocked — this is normal in some browsers
      });
    } else {
      video.pause();
    }
  }, [isPlaying, clip.srcUrl]);

  // Handle video seeking on clip entry
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !clip.srcUrl) return;

    const handleSeeked = () => {
      if (!isPlaying) return;
      // If we're not playing at the right time, seek
      const targetTime = adjustedTime;
      if (Math.abs(video.currentTime - targetTime) > 0.1) {
        video.currentTime = targetTime;
      }
    };

    video.addEventListener("seeked", handleSeeked);
    return () => video.removeEventListener("seeked", handleSeeked);
  }, [isPlaying, adjustedTime, clip.srcUrl]);

  // Compute transition fade-in opacity
  const transitionOpacity = useMemo(() => {
    if (!clip.transitionIn) return 1;
    const transDur = clip.transitionIn.duration;
    const transType = clip.transitionIn.type;
    if (transType === "fade" || transType === "crossfade" || transType === "dissolve") {
      if (adjustedTime < transDur) {
        return adjustedTime / transDur;
      }
    } else if (transType === "flash") {
      if (adjustedTime < transDur * 0.3) {
        return 1 - (adjustedTime / (transDur * 0.3));
      }
      if (adjustedTime < transDur) {
        return (adjustedTime - transDur * 0.3) / (transDur * 0.7);
      }
    }
    return 1;
  }, [clip.transitionIn, adjustedTime]);

  // Layer opacity combining transform + transition + track
  const layerOpacity = useMemo(() => {
    const base = effectiveTransform.opacity / 100;
    return base * transitionOpacity;
  }, [effectiveTransform.opacity, transitionOpacity]);

  // Build CSS clip-path from mask
  const maskClipPath = useMemo(() => {
    if (!clip.mask) return undefined;
    const m = clip.mask;
    const xPct = `${m.x}%`;
    const yPct = `${m.y}%`;
    const wPct = `${m.width / 2}%`;
    const hPct = `${m.height / 2}%`;
    const rot = m.rotation ?? 0;
    let path: string;
    if (m.shape === "rectangle" || m.shape === "linear" || m.shape === "mirror") {
      const insetTop = `${m.y - m.height / 2}%`;
      const insetRight = `${100 - m.x - m.width / 2}%`;
      const insetBottom = `${100 - m.y - m.height / 2}%`;
      const insetLeft = `${m.x - m.width / 2}%`;
      path = `inset(${insetTop} ${insetRight} ${insetBottom} ${insetLeft})`;
    } else {
      // ellipse
      path = `ellipse(${wPct} ${hPct} at ${xPct} ${yPct})`;
    }
    if (m.inverted) {
      return `path("")`;
    }
    return rot !== 0 ? `${path} rotate(${rot}deg)` : path;
  }, [clip.mask]);

  // Chroma key — CSS approximation for preview (reduces key color saturation)
  const chromaKeyFilter = useMemo(() => {
    if (!clip.chromaKey?.enabled) return "";
    const tolerance = clip.chromaKey.tolerance / 100;
    const strength = tolerance;
    return `saturate(${1 - strength * 0.9})`;
  }, [clip.chromaKey]);

  // Build the layer style
  const layerStyle: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    opacity: layerOpacity,
    zIndex: (layer.trackIndex + 1) * 10,
    ...containerStyle,
    ...(transformCSS ? { transform: transformCSS } : {}),
    ...(filterCSS ? { filter: `${filterCSS} ${chromaKeyFilter}`.trim() } : chromaKeyFilter ? { filter: chromaKeyFilter } : {}),
    ...(maskClipPath ? { clipPath: maskClipPath } : {}),
    overflow: "hidden",
  };

  const isVideo = clip.mimeType?.startsWith("video") || (!clip.mimeType && clip.srcUrl?.includes("blob:"));
  const isImage = clip.mimeType?.startsWith("image") || (!clip.mimeType && /\.(jpg|jpeg|png|webp|gif)$/i.test(clip.label));

  if (clip.kind === "text") {
    // Render text overlay
    return (
      <div style={layerStyle} className="pointer-events-none">
        <div
          style={{
            fontFamily: clip.text.fontFamily,
            fontSize: clip.text.fontSize,
            fontWeight: clip.text.fontWeight,
            color: clip.text.color,
            textAlign: clip.text.alignment as "center" | "left" | "right",
            lineHeight: `${clip.text.lineHeight}%`,
            letterSpacing: clip.text.letterSpacing,
            textShadow: clip.text.shadow > 0
              ? `0 ${clip.text.shadow}px ${clip.text.shadow * 2}px rgba(0,0,0,0.5)`
              : undefined,
            WebkitTextStroke: clip.text.stroke > 0
              ? `${clip.text.stroke}px ${clip.text.strokeColor}`
              : undefined,
          }}
        >
          {clip.label}
        </div>
      </div>
    );
  }

  if (clip.srcUrl && isImage && !isVideo) {
    return (
      <div style={layerStyle} className="pointer-events-none">
        <img
          ref={imageRef}
          src={clip.srcUrl}
          alt={clip.label}
          className="w-full h-full object-cover"
          draggable={false}
        />
      </div>
    );
  }

  if (clip.srcUrl && (isVideo || !isImage)) {
    return (
      <div style={layerStyle} className="pointer-events-none">
        <video
          ref={(el) => {
            videoRef.current = el;
            if (el && onVideoReady) onVideoReady(el);
            if (el && clip.srcUrl && el.src !== clip.srcUrl) {
              el.src = clip.srcUrl;
              el.load();
            }
          }}
          className="w-full h-full object-cover"
          muted={clip.muted || effectiveVolume === 0}
          playsInline
          preload="auto"
          loop={clip.kind === "overlay"}
          onLoadedMetadata={(e) => {
            const video = e.currentTarget;
            video.currentTime = adjustedTime;
          }}
          style={{
            opacity: effectiveVolume > 0 && !clip.muted ? undefined : undefined,
          }}
        />
        {/* Volume overlay for audio-visual clips */}
        {!clip.muted && effectiveVolume > 0 && clip.kind === "video" && (
          <video
            className="sr-only"
            style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 }}
            src={clip.srcUrl}
            muted
            ref={(el) => {
              if (el) {
                el.currentTime = adjustedTime;
                if (isPlaying) el.play().catch(() => {});
                else el.pause();
              }
            }}
          />
        )}
      </div>
    );
  }

  // No media source — render a subtle placeholder
  return (
    <div style={layerStyle} className="pointer-events-none">
      <div className="w-full h-full bg-gradient-to-br from-[oklch(0.2_0.04_260)] to-[oklch(0.15_0.03_200)] flex items-center justify-center">
        <span className="text-[10px] text-foreground/20 font-medium">{clip.label}</span>
      </div>
    </div>
  );
}

/* ─── Main Compositor ─── */

export function PreviewCompositor({ className }: { className?: string }) {
  const {
    tracks,
    currentTime,
    playing,
    totalDuration,
    ratio,
  } = useEditor();

  const containerRef = useRef<HTMLDivElement>(null);

  // Find all active clips at current time, sorted by track order (bottom-to-top for compositing)
  const activeLayers = useMemo(() => {
    const layers: CompositeLayer[] = [];

    for (let trackIdx = 0; trackIdx < tracks.length; trackIdx++) {
      const track = tracks[trackIdx]!;
      if (!track.visible) continue;

      for (const clip of track.clips) {
        const clipEnd = clip.startSec + clip.durationSec;
        // Check if clip is active at current time
        if (currentTime >= clip.startSec && currentTime < clipEnd) {
          const adjustedTime = (currentTime - clip.startSec) / (clip.speed || 1);
          layers.push({
            clip,
            trackId: track.id,
            trackVisible: track.visible,
            trackIndex: trackIdx,
            adjustedTime: Math.max(0, Math.min(adjustedTime, clip.durationSec)),
          });
        }
      }
    }

    // Sort by track index (lower tracks render first = behind)
    layers.sort((a, b) => a.trackIndex - b.trackIndex);
    return layers;
  }, [tracks, currentTime]);

  // Compute the aspect ratio style
  const aspectStyle = useMemo(() => {
    switch (ratio) {
      case "9:16":
        return { aspectRatio: "9/16" };
      case "16:9":
        return { aspectRatio: "16/9" };
      case "1:1":
        return { aspectRatio: "1/1" };
      default:
        return { aspectRatio: "9/16" };
    }
  }, [ratio]);

  // Empty state — no clips at current time
  if (activeLayers.length === 0) {
    return (
      <div
        ref={containerRef}
        className={`relative bg-black flex items-center justify-center ${className ?? ""}`}
        style={aspectStyle}
      >
        <div className="flex flex-col items-center gap-2">
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
            <span className="text-lg text-white/20">▶</span>
          </div>
          <p className="text-[10px] text-white/30 font-medium">
            {totalDuration === 0 ? "Import media to begin" : "No media at current time"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative bg-black overflow-hidden ${className ?? ""}`}
      style={aspectStyle}
    >
      {/* Render all active layers composited on top of each other */}
      {activeLayers.map((layer) => (
        <CompositingLayer
          key={layer.clip.id}
          layer={layer}
          containerStyle={{}}
          currentTime={currentTime}
          isPlaying={playing}
        />
      ))}
    </div>
  );
}
