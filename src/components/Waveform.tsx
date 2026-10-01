import { useEffect, useRef, useState, useMemo } from "react";

/** Extract waveform data from an AudioBuffer */
function extractFromBuffer(buffer: AudioBuffer, numBars: number): Float32Array {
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
  return waveform;
}

/** Seeded fallback waveform for when no AudioBuffer is available */
function seedBars(count: number, seed = 7) {
  let s = seed;
  return Array.from({ length: count }, () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    const noise = (s / 2147483648) * 0.55;
    const wave = 0.45 + 0.35 * Math.sin(s / 100000000 / 3.2) * Math.cos(s / 100000000 / 11);
    return Math.min(1, Math.max(0.12, wave + noise * 0.6));
  });
}

/** Animated stereo waveform with a moving playhead.
 *  Accepts an optional AudioBuffer for real waveform data. */
export function Waveform({
  bars = 64,
  playing = false,
  progress = 0.34,
  tone = "audio",
  label,
  audioBuffer,
}: {
  bars?: number;
  playing?: boolean;
  progress?: number;
  tone?: "audio" | "vocal" | "beat";
  label?: string;
  audioBuffer?: AudioBuffer | null;
}) {
  const fallbackData = useMemo(() => seedBars(bars, tone === "vocal" ? 19 : tone === "beat" ? 31 : 7), [bars, tone]);
  const realData = useMemo(() => {
    if (!audioBuffer) return null;
    return extractFromBuffer(audioBuffer, bars);
  }, [audioBuffer, bars]);
  const data = realData ?? fallbackData;
  const [tick, setTick] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    let alive = true;
    const loop = () => {
      if (!alive) return;
      setTick((t) => t + 1);
      raf.current = window.setTimeout(loop, 90) as unknown as number;
    };
    loop();
    return () => {
      alive = false;
      if (raf.current) clearTimeout(raf.current);
    };
  }, [playing]);

  const color =
    tone === "vocal" ? "bg-track-text" : tone === "beat" ? "bg-primary" : "bg-track-audio";

  return (
    <div className="relative overflow-hidden rounded-xl bg-background p-3">
      {label ? (
        <p className="mb-2 text-[10px] tracking-wide text-muted-foreground uppercase">{label}</p>
      ) : null}
      <div className="flex h-16 items-center gap-[2px]">
        {Array.from(data).map((v, i) => {
          const pulse = playing ? 0.82 + 0.18 * Math.sin((i + tick) / 2.4) : 1;
          const past = i / data.length < progress;
          return (
            <span
              key={i}
              style={{ height: `${Math.round(v * pulse * 100)}%` }}
              className={`flex-1 rounded-full transition-[height] duration-100 ${color} ${
                past ? "opacity-100" : "opacity-35"
              }`}
            />
          );
        })}
      </div>
      <div
        className="pointer-events-none absolute inset-y-3 w-px bg-foreground/70"
        style={{ left: `${12 + progress * 84}%` }}
      />
    </div>
  );
}
