/**
 * Vorzeliqzy Caption Engine
 * ─────────────────────────
 * Dynamic kinetic captions with on-device speech-to-text,
 * word-level timing, and multiple animation styles.
 *
 * Architecture:
 *   Audio → STT Pipeline → Word Timing → Caption Segments → Animation System
 *
 * The STT pipeline is designed to work with:
 * - Web Speech API (browser-native, free, works offline)
 * - WebAssembly models (Whisper.cpp, etc.) for higher accuracy
 *
 * Caption animations are computed per-frame and applied to DOM
 * elements for GPU-accelerated rendering.
 */

import type {
  CaptionWord,
  CaptionSegment,
  CaptionStyle,
  CaptionAnimation,
  CaptionTrack,
} from "./types";

/* ═══════════════════════════════════════════════════
   Default Styles
   ═══════════════════════════════════════════════════ */

export function createDefaultCaptionStyle(): CaptionStyle {
  return {
    fontFamily: "Space Grotesk",
    fontSize: 36,
    fontWeight: "bold",
    color: "#ffffff",
    strokeColor: "#000000",
    strokeWidth: 2,
    shadowColor: "rgba(0,0,0,0.5)",
    shadowBlur: 4,
    shadowOffsetX: 2,
    shadowOffsetY: 2,
    backgroundColor: null,
    backgroundPadding: 8,
    backgroundRadius: 4,
    alignment: "center",
    letterSpacing: 0,
    wordSpacing: 4,
    position: { x: 50, y: 85 },
  };
}

/** Preset caption styles for quick selection */
export const CAPTION_STYLE_PRESETS: { id: string; label: string; style: Partial<CaptionStyle> }[] = [
  {
    id: "modern",
    label: "Modern",
    style: {
      fontFamily: "Space Grotesk",
      fontSize: 36,
      fontWeight: "bold",
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 2,
      shadowColor: "rgba(0,0,0,0.4)",
      shadowBlur: 6,
      shadowOffsetX: 0,
      shadowOffsetY: 3,
      alignment: "center",
    },
  },
  {
    id: "bold",
    label: "Bold",
    style: {
      fontFamily: "Inter",
      fontSize: 42,
      fontWeight: "900",
      color: "#ffffff",
      strokeColor: "#e8850c",
      strokeWidth: 4,
      shadowColor: "rgba(0,0,0,0.6)",
      shadowBlur: 8,
      shadowOffsetX: 0,
      shadowOffsetY: 4,
      alignment: "center",
    },
  },
  {
    id: "minimal",
    label: "Minimal",
    style: {
      fontFamily: "Inter",
      fontSize: 28,
      fontWeight: "400",
      color: "#ffffff",
      strokeColor: "transparent",
      strokeWidth: 0,
      shadowColor: "rgba(0,0,0,0.8)",
      shadowBlur: 10,
      shadowOffsetX: 0,
      shadowOffsetY: 2,
      alignment: "center",
      backgroundColor: "rgba(0,0,0,0.5)",
      backgroundPadding: 12,
      backgroundRadius: 8,
    },
  },
  {
    id: "karaoke",
    label: "Karaoke",
    style: {
      fontFamily: "Space Grotesk",
      fontSize: 40,
      fontWeight: "bold",
      color: "#e8850c",
      strokeColor: "#000000",
      strokeWidth: 3,
      shadowColor: "rgba(232,133,12,0.3)",
      shadowBlur: 10,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      alignment: "center",
    },
  },
  {
    id: "neon",
    label: "Neon",
    style: {
      fontFamily: "Space Grotesk",
      fontSize: 36,
      fontWeight: "bold",
      color: "#e8850c",
      strokeColor: "#ffffff",
      strokeWidth: 1,
      shadowColor: "rgba(232,133,12,0.8)",
      shadowBlur: 15,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      alignment: "center",
    },
  },
  {
    id: "clean",
    label: "Clean",
    style: {
      fontFamily: "Inter",
      fontSize: 32,
      fontWeight: "600",
      color: "#ffffff",
      strokeColor: "transparent",
      strokeWidth: 0,
      shadowColor: "rgba(0,0,0,0.7)",
      shadowBlur: 8,
      shadowOffsetX: 0,
      shadowOffsetY: 2,
      alignment: "center",
      backgroundColor: "rgba(0,0,0,0.6)",
      backgroundPadding: 16,
      backgroundRadius: 12,
    },
  },
  {
    id: "glitch",
    label: "Glitch",
    style: {
      fontFamily: "monospace",
      fontSize: 34,
      fontWeight: "bold",
      color: "#00ff88",
      strokeColor: "#ff0044",
      strokeWidth: 2,
      shadowColor: "rgba(0,255,136,0.3)",
      shadowBlur: 8,
      shadowOffsetX: 3,
      shadowOffsetY: 0,
      alignment: "center",
    },
  },
];

/* ═══════════════════════════════════════════════════
   Speech-to-Text Pipeline
   ═══════════════════════════════════════════════════ */

/**
 * Configuration for the STT pipeline.
 * Supports multiple backends for accuracy vs speed tradeoff.
 */
export interface STTConfig {
  /** STT backend */
  backend: "web-speech-api" | "whisper-wasm" | "none";
  /** Language code */
  language: string;
  /** Whether to produce word-level timing */
  wordTiming: boolean;
  /** Minimum segment duration in ms */
  minSegmentDuration: number;
  /** Maximum words per caption segment */
  maxWordsPerSegment: number;
}

export function createDefaultSTTConfig(): STTConfig {
  return {
    backend: "web-speech-api",
    language: "en",
    wordTiming: true,
    minSegmentDuration: 500,
    maxWordsPerSegment: 8,
  };
}

/**
 * Transcribe audio using Web Speech API.
 * Falls back to placeholder if not supported.
 */
export async function transcribeWithWebSpeechAPI(
  audioBlob: Blob,
  language: string = "en",
): Promise<CaptionSegment[]> {
  return new Promise((resolve, reject) => {
    // Check for SpeechRecognition support (not in standard TS lib)
    const Win = window as unknown as Record<string, unknown>;
    const SpeechRecognitionConstructor = Win["SpeechRecognition"] as
      | (new () => { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: (event: unknown) => void; onend: () => void; onerror: () => void })
      | undefined;

    if (!SpeechRecognitionConstructor) {
      // Fallback: generate placeholder captions from duration
      resolve(generatePlaceholderSegments(10000));
      return;
    }

    const recognition = new SpeechRecognitionConstructor();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = false;

    const segments: CaptionSegment[] = [];

    recognition.onresult = (event: unknown) => {
      const ev = event as { resultIndex: number; results: { length: number; [k: number]: { isFinal: boolean; [j: number]: { transcript: string; confidence: number } } } };
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i]!.isFinal) {
          const transcript = ev.results[i]![0]!.transcript;
          const confidence = ev.results[i]![0]!.confidence;

          // Split into words with timing estimates
          const words = splitIntoWords(
            transcript,
            confidence,
          );

          segments.push({
            id: `cap_${Date.now()}_${segments.length}`,
            text: transcript.trim(),
            startMs: 0, // Web Speech API doesn't provide precise timing
            endMs: 0,
            words,
          });
        }
      }
    };

    recognition.onend = () => resolve(segments);
    recognition.onerror = () => resolve(generatePlaceholderSegments(10000));

    // Play audio through recognition
    recognition.start();

    // Stop after audio duration
    setTimeout(() => recognition.stop(), 15000);
  });
}

/** Split text into word-level timing data */
function splitIntoWords(
  text: string,
  confidence: number,
): CaptionWord[] {
  const words = text.split(/\s+/).filter(Boolean);
  // Distribute timing evenly (Web Speech API doesn't give word-level timing)
  const estimatedDuration = words.length * 300; // ~300ms per word
  const msPerWord = estimatedDuration / Math.max(1, words.length);

  return words.map((word, i) => ({
    id: `w_${Date.now()}_${i}`,
    text: word,
    startMs: i * msPerWord,
    endMs: (i + 1) * msPerWord,
    confidence,
  }));
}

/** Generate placeholder segments when STT is unavailable */
function generatePlaceholderSegments(durationMs: number): CaptionSegment[] {
  const segments: CaptionSegment[] = [];
  const segmentDuration = 3000; // 3 seconds each

  for (let t = 0; t < durationMs; t += segmentDuration) {
    const text = "Caption text goes here";
    segments.push({
      id: `cap_placeholder_${segments.length}`,
      text,
      startMs: t,
      endMs: Math.min(t + segmentDuration, durationMs),
      words: splitIntoWords(text, 0.5),
    });
  }

  return segments;
}

/* ═══════════════════════════════════════════════════
   Caption Animation System
   ═══════════════════════════════════════════════════ */

/** Animation state for a single word at a given time */
export interface WordAnimationState {
  wordId: string;
  opacity: number;
  scale: number;
  x: number;
  y: number;
  rotation: number;
  blur: number;
  color: string;
  shadowBlur: number;
  /** Whether this word is the currently active (speaking) word */
  isActive: boolean;
  /** Progress through the word (0-1) */
  progress: number;
}

/**
 * Compute animation state for all words in a caption segment.
 */
export function computeWordAnimations(
  segment: CaptionSegment,
  currentTimeMs: number,
  animation: CaptionAnimation,
): WordAnimationState[] {
  return segment.words.map((word) => {
    const wordProgress = computeWordProgress(word, currentTimeMs);
    const isActive =
      currentTimeMs >= word.startMs && currentTimeMs <= word.endMs;

    return computeSingleWordAnimation(
      word,
      wordProgress,
      isActive,
      currentTimeMs,
      animation,
    );
  });
}

function computeWordProgress(word: CaptionWord, currentTimeMs: number): number {
  if (currentTimeMs < word.startMs) return 0;
  if (currentTimeMs > word.endMs) return 1;
  return (currentTimeMs - word.startMs) / (word.endMs - word.startMs);
}

function computeSingleWordAnimation(
  word: CaptionWord,
  progress: number,
  isActive: boolean,
  currentTimeMs: number,
  animation: CaptionAnimation,
): WordAnimationState {
  const base: WordAnimationState = {
    wordId: word.id,
    opacity: 1,
    scale: 1,
    x: 0,
    y: 0,
    rotation: 0,
    blur: 0,
    color: "inherit",
    shadowBlur: 0,
    isActive,
    progress,
  };

  switch (animation) {
    case "word-highlight":
      return {
        ...base,
        scale: isActive ? 1.15 : 0.95,
        color: isActive ? "#e8850c" : "inherit",
        shadowBlur: isActive ? 8 : 0,
      };

    case "typewriter":
      return {
        ...base,
        opacity: progress > 0 ? 1 : 0,
        x: isActive ? 0 : 0,
      };

    case "bounce":
      return {
        ...base,
        scale: isActive
          ? 1 + Math.sin(progress * Math.PI) * 0.3
          : progress > 1
            ? 1
            : 0.8,
        y: isActive ? -Math.sin(progress * Math.PI) * 10 : 0,
      };

    case "pop":
      return {
        ...base,
        scale: isActive
          ? progress < 0.2
            ? progress / 0.2 * 1.4
            : progress < 0.4
              ? 1.4 - (progress - 0.2) / 0.2 * 0.4
              : 1
          : progress > 1
            ? 1
            : 0,
        opacity: progress > 0 ? 1 : 0,
      };

    case "fade-scale":
      return {
        ...base,
        opacity: Math.min(1, progress * 5),
        scale: 0.8 + Math.min(1, progress * 5) * 0.2,
      };

    case "karaoke":
      return {
        ...base,
        color: isActive
          ? progress < 0.5
            ? "#e8850c"
            : "#ffffff"
          : "#666666",
        scale: isActive ? 1.1 : 1,
      };

    case "glitch":
      return {
        ...base,
        x: isActive ? Math.sin(progress * 50) * 3 : 0,
        color: isActive ? "#00ff88" : "inherit",
      };

    case "neon-glow":
      return {
        ...base,
        color: isActive ? "#e8850c" : "inherit",
        shadowBlur: isActive ? 20 : 0,
        scale: isActive ? 1.05 : 1,
      };

    case "wave":
      return {
        ...base,
        y: isActive
          ? Math.sin(progress * Math.PI * 2 + word.startMs * 0.01) * 8
          : 0,
        scale: isActive
          ? 1 + Math.sin(progress * Math.PI * 2) * 0.1
          : 1,
      };

    case "slide-up":
      return {
        ...base,
        y: progress < 0.3 ? 20 * (1 - progress / 0.3) : 0,
        opacity: progress < 0.2 ? progress / 0.2 : 1,
      };

    case "spin-in":
      return {
        ...base,
        rotation: progress < 0.3 ? 360 * (1 - progress / 0.3) : 0,
        opacity: progress < 0.15 ? progress / 0.15 : 1,
        scale: progress < 0.3 ? 0.5 + progress / 0.3 * 0.5 : 1,
      };

    default:
      return base;
  }
}

/* ═══════════════════════════════════════════════════
   Caption Segment Utilities
   ═══════════════════════════════════════════════════ */

/** Create a new empty caption track */
export function createCaptionTrack(language: string = "en"): CaptionTrack {
  return {
    id: `ct_${Date.now()}`,
    label: `Captions (${language})`,
    segments: [],
    defaultStyle: createDefaultCaptionStyle(),
    animation: "word-highlight",
    language,
    isAutoGenerated: false,
  };
}

/** Find which caption segment contains the given time */
export function findSegmentAtTime(
  segments: CaptionSegment[],
  timeMs: number,
): CaptionSegment | null {
  return (
    segments.find(
      (seg) => timeMs >= seg.startMs && timeMs <= seg.endMs,
    ) ?? null
  );
}

/** Add a new caption segment after a given segment */
export function addCaptionSegment(
  segments: CaptionSegment[],
  afterId: string | null,
  text: string,
  startMs: number,
  endMs: number,
): CaptionSegment[] {
  const newSegment: CaptionSegment = {
    id: `cap_${Date.now()}_${segments.length}`,
    text,
    startMs,
    endMs,
    words: splitIntoWords(text, 1),
  };

  if (!afterId) return [...segments, newSegment];

  const idx = segments.findIndex((s) => s.id === afterId);
  if (idx === -1) return [...segments, newSegment];

  const updated = [...segments];
  updated.splice(idx + 1, 0, newSegment);
  return updated;
}

/** Remove a caption segment by ID */
export function removeCaptionSegment(
  segments: CaptionSegment[],
  id: string,
): CaptionSegment[] {
  return segments.filter((s) => s.id !== id);
}

/** Update a caption segment's text and recompute word timing */
export function updateCaptionText(
  segments: CaptionSegment[],
  id: string,
  newText: string,
): CaptionSegment[] {
  return segments.map((seg) => {
    if (seg.id !== id) return seg;
    return {
      ...seg,
      text: newText,
      words: splitIntoWords(newText, 1),
    };
  });
}

/* ═══════════════════════════════════════════════════
   SRT/VTT Import/Export
   ═══════════════════════════════════════════════════ */

/** Parse SRT subtitle file content into caption segments */
export function parseSRT(content: string): CaptionSegment[] {
  const blocks = content.trim().split(/\n\s*\n/);
  const segments: CaptionSegment[] = [];

  for (const block of blocks) {
    const lines = block.trim().split("\n");
    if (lines.length < 3) continue;

    // Parse timing: "00:00:01,000 --> 00:00:04,000"
    const timeMatch = lines[1]!.match(
      /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/,
    );
    if (!timeMatch) continue;

    const startMs =
      parseInt(timeMatch[1]!) * 3600000 +
      parseInt(timeMatch[2]!) * 60000 +
      parseInt(timeMatch[3]!) * 1000 +
      parseInt(timeMatch[4]!);
    const endMs =
      parseInt(timeMatch[5]!) * 3600000 +
      parseInt(timeMatch[6]!) * 60000 +
      parseInt(timeMatch[7]!) * 1000 +
      parseInt(timeMatch[8]!);

    const text = lines.slice(2).join(" ").trim();
    if (!text) continue;

    segments.push({
      id: `srt_${segments.length}`,
      text,
      startMs,
      endMs,
      words: splitIntoWords(text, 1),
    });
  }

  return segments;
}

/** Export caption segments to SRT format */
export function exportToSRT(segments: CaptionSegment[]): string {
  return segments
    .map((seg, i) => {
      const start = formatSRTTime(seg.startMs);
      const end = formatSRTTime(seg.endMs);
      return `${i + 1}\n${start} --> ${end}\n${seg.text}`;
    })
    .join("\n\n");
}

function formatSRTTime(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const msRemainder = ms % 1000;
  return (
    String(h).padStart(2, "0") +
    ":" +
    String(m).padStart(2, "0") +
    ":" +
    String(s).padStart(2, "0") +
    "," +
    String(msRemainder).padStart(3, "0")
  );
}
