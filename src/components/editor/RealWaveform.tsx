/**
 * Vorzeliqzy Real Waveform
 * ────────────────────────
 * Renders actual decoded audio waveform data from an AudioBuffer.
 * Falls back to a placeholder when buffer data is unavailable.
 */

import { useEffect, useRef, useMemo, useState } from "react";
import type { Clip } from "./editor-types";

interface RealWaveformProps {
  clip: Clip;
  audioBuffer: AudioBuffer | null;
  currentTime: number;
  playing: boolean;
  height?: number;
  color?: string;
  progressColor?: string;
  barWidth?: number;
  barGap?: number;
  className?: string;
}

function extractWaveformData(buffer: AudioBuffer, numBars: number): Float32Array {
  const channelData = buffer.getChannelData(0);
  const samplesPerBar = Math.floor(channelData.length / numBars);
  const waveform = new Float32Array(numBars);

  for (let i = 0; i < numBars; i++) {
    let sum = 0;
    let max = 0;
    const start = i * samplesPerBar;
    const end = Math.min(start + samplesPerBar, channelData.length);
    for (let j = start; j < end; j++) {
      const abs = Math.abs(channelData[j]!);
      sum += abs;
      if (abs > max) max = abs;
    }
    // Use RMS for better visual representation
    waveform[i] = max;
  }

  // Normalize to 0-1
  let peak = 0;
  for (let i = 0; i < numBars; i++) {
    if (waveform[i]! > peak) peak = waveform[i]!;
  }
  if (peak > 0) {
    for (let i = 0; i < numBars; i++) {
      waveform[i]! /= peak;
    }
  }

  return waveform;
}

function PlaceholderWaveform({ bars, height, color }: { bars: number; height: number; color: string }) {
  const data = useMemo(
    () => Array.from({ length: bars }, (_, i) => {
      const wave = 0.4 + 0.3 * Math.sin(i / 3.2) * Math.cos(i / 11);
      return Math.max(0.15, Math.min(1, wave));
    }),
    [bars],
  );

  return (
    <div className="flex items-center justify-center gap-[1px]" style={{ height }}>
      {data.map((v, i) => (
        <div
          key={i}
          className="flex-1 rounded-full opacity-30"
          style={{
            height: `${Math.round(v * 100)}%`,
            backgroundColor: color,
            minWidth: 2,
          }}
        />
      ))}
    </div>
  );
}

export function RealWaveform({
  clip,
  audioBuffer,
  currentTime,
  playing,
  height = 48,
  color = "oklch(0.72 0.15 160)",
  progressColor = "oklch(0.82 0.16 72)",
  barWidth = 2,
  barGap = 1,
  className = "",
}: RealWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(300);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const numBars = Math.max(20, Math.floor(containerWidth / (barWidth + barGap)));
  const progress = clip.durationSec > 0
    ? Math.max(0, Math.min(1, (currentTime - clip.startSec) / clip.durationSec))
    : 0;

  const waveformData = useMemo(() => {
    if (!audioBuffer) return null;
    return extractWaveformData(audioBuffer, numBars);
  }, [audioBuffer, numBars]);

  if (!audioBuffer || !waveformData) {
    return (
      <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
        <PlaceholderWaveform bars={numBars} height={height} color={color} />
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
      <div className="flex items-center gap-[1px]" style={{ height }}>
        {Array.from(waveformData).map((v, i) => {
          const barProgress = i / numBars;
          const isPast = barProgress < progress;
          const minHeight = Math.max(2, v * height);
          return (
            <div
              key={i}
              className="flex-1 rounded-full transition-[height,opacity] duration-75"
              style={{
                height: `${Math.round(Math.max(3, v * 100))}%`,
                backgroundColor: isPast ? progressColor : color,
                opacity: isPast ? 1 : 0.4,
                minWidth: barWidth,
              }}
            />
          );
        })}
      </div>
      {/* Playhead */}
      <div
        className="pointer-events-none absolute inset-y-0 w-px bg-white/70"
        style={{ left: `${Math.round(progress * 100)}%` }}
      />
    </div>
  );
}
