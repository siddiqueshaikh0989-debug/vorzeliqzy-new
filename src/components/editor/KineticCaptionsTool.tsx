/**
 * Vorzeliqzy Kinetic Captions Tool
 * ──────────────────────────────────
 * Dynamic animated captions with word-by-word highlighting,
 * multiple animation styles, and speech-to-text integration.
 *
 * Layout:
 *   ┌─────────────────────────────────┐
 *   │ Generate / Import               │
 *   │ Animation style selector        │
 *   │ Preview area                    │
 *   │ Caption list (editable)         │
 *   │ Style settings                  │
 *   └─────────────────────────────────┘
 */

import { useState, useCallback } from "react";
import {
  Captions,
  Type,
  Palette,
  Clock,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Mic2,
  Upload,
  Download,
  Sparkles,
  Play,
  Pause,
} from "lucide-react";
import { useEditor } from "./EditorContext";
import {
  createDefaultCaptionStyle,
  createCaptionTrack,
  addCaptionSegment,
  removeCaptionSegment,
  updateCaptionText,
  findSegmentAtTime,
  computeWordAnimations,
  CAPTION_STYLE_PRESETS,
  parseSRT,
  exportToSRT,
} from "@/lib/engine/caption-engine";
import type {
  CaptionTrack,
  CaptionSegment,
  CaptionStyle,
  CaptionAnimation,
} from "@/lib/engine/types";
import type { WordAnimationState } from "@/lib/engine/caption-engine";

/* ═══════════════════════════════════════════════════
   Section Component
   ═══════════════════════════════════════════════════ */

function Section({
  title,
  icon: Icon,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: typeof Captions;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors"
      >
        {open ? (
          <ChevronDown className="size-3 text-gold/50" />
        ) : (
          <ChevronRight className="size-3 text-muted-foreground/50" />
        )}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">
          {title}
        </span>
      </button>
      {open && <div className="px-3 pb-3 space-y-2.5">{children}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Toggle Component
   ═══════════════════════════════════════════════════ */

function Toggle({
  label,
  on = false,
  premium,
  onChange,
}: {
  label: string;
  on?: boolean;
  premium?: boolean;
  onChange?: (v: boolean) => void;
}) {
  const [active, setActive] = useState(on);
  const toggle = () => {
    const next = !active;
    setActive(next);
    onChange?.(next);
  };
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-foreground/50 flex items-center gap-1.5">
        {label}
        {premium && (
          <span className="text-[7px] rounded bg-gold/10 text-gold/60 px-1 py-px font-bold">
            PRO
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={toggle}
        className={`w-8 h-4 rounded-full transition-all ${
          active ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"
        }`}
      >
        <div
          className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${
            active ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Word Animation Preview
   ═══════════════════════════════════════════════════ */

function CaptionPreview({
  segment,
  style,
  animation,
}: {
  segment: CaptionSegment | null;
  style: CaptionStyle;
  animation: CaptionAnimation;
}) {
  if (!segment) {
    return (
      <div className="rounded-xl border border-border/15 bg-[oklch(0.08_0.01_265)] p-4 text-center">
        <p className="text-[10px] text-muted-foreground/30">
          No caption at current time
        </p>
      </div>
    );
  }

  const words = computeWordAnimations(segment, (segment.startMs + segment.endMs) / 2, animation);

  return (
    <div className="rounded-xl border border-border/15 bg-[oklch(0.08_0.01_265)] p-4">
      <div
        className="flex flex-wrap justify-center gap-1"
        style={{
          fontFamily: style.fontFamily,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          textShadow: `${style.shadowOffsetX}px ${style.shadowOffsetY}px ${style.shadowBlur}px ${style.shadowColor}`,
          WebkitTextStroke: style.strokeWidth > 0 ? `${style.strokeWidth}px ${style.strokeColor}` : "" as unknown as undefined,
          letterSpacing: style.letterSpacing,
        }}
      >
        {words.map((wordState) => {
          const word = segment.words.find((w) => w.id === wordState.wordId);
          return (
            <span
              key={wordState.wordId}
              className="transition-all duration-200"
              style={{
                opacity: wordState.opacity,
                transform: `scale(${wordState.scale}) translateY(${wordState.y}px) rotate(${wordState.rotation}deg)`,
                color: wordState.color,
                filter: wordState.blur > 0 ? `blur(${wordState.blur}px)` : undefined,
              }}
            >
              {word?.text ?? ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Animation Styles
   ═══════════════════════════════════════════════════ */

const ANIMATION_OPTIONS: { id: CaptionAnimation; label: string; icon: string }[] = [
  { id: "none", label: "None", icon: "Type" },
  { id: "word-highlight", label: "Word Highlight", icon: "Sparkles" },
  { id: "typewriter", label: "Typewriter", icon: "Clock" },
  { id: "bounce", label: "Bounce", icon: "Zap" },
  { id: "pop", label: "Pop", icon: "Play" },
  { id: "fade-scale", label: "Fade Scale", icon: "Eye" },
  { id: "karaoke", label: "Karaoke", icon: "Music" },
  { id: "slide-up", label: "Slide Up", icon: "ArrowUp" },
  { id: "wave", label: "Wave", icon: "Activity" },
  { id: "glitch", label: "Glitch", icon: "Zap" },
  { id: "neon-glow", label: "Neon Glow", icon: "Sparkles" },
  { id: "spin-in", label: "Spin In", icon: "RotateCcw" },
];

/* ═══════════════════════════════════════════════════
   Main Component
   ═══════════════════════════════════════════════════ */

export function KineticCaptionsTool({ onClose }: { onClose: () => void }) {
  const { currentTime, totalDuration } = useEditor();

  const [track, setTrack] = useState<CaptionTrack>(() =>
    createCaptionTrack("en"),
  );
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [selectedStylePreset, setSelectedStylePreset] = useState("modern");

  const currentTimeMs = currentTime * 1000;
  const activeSegment = findSegmentAtTime(track.segments, currentTimeMs);

  const handleAddSegment = useCallback(() => {
    const startMs = currentTimeMs;
    const endMs = Math.min(startMs + 3000, totalDuration * 1000);
    const newTrack = {
      ...track,
      segments: addCaptionSegment(
        track.segments,
        null,
        "New caption",
        startMs,
        endMs,
      ),
    };
    setTrack(newTrack);
  }, [track, currentTimeMs, totalDuration]);

  const handleDeleteSegment = useCallback(
    (id: string) => {
      setTrack({
        ...track,
        segments: removeCaptionSegment(track.segments, id),
      });
      if (selectedSegmentId === id) setSelectedSegmentId(null);
    },
    [track, selectedSegmentId],
  );

  const handleUpdateText = useCallback(
    (id: string, text: string) => {
      setTrack({
        ...track,
        segments: updateCaptionText(track.segments, id, text),
      });
    },
    [track],
  );

  const handleStylePreset = useCallback(
    (presetId: string) => {
      setSelectedStylePreset(presetId);
      const preset = CAPTION_STYLE_PRESETS.find((p) => p.id === presetId);
      if (preset) {
        setTrack({
          ...track,
          defaultStyle: { ...track.defaultStyle, ...preset.style },
        });
      }
    },
    [track],
  );

  const handleAnimationChange = useCallback(
    (animation: CaptionAnimation) => {
      setTrack({ ...track, animation });
    },
    [track],
  );

  const handleExportSRT = useCallback(() => {
    const srt = exportToSRT(track.segments);
    const blob = new Blob([srt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${track.label}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [track]);

  const handleImportSRT = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".srt,.vtt";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const content = ev.target?.result as string;
        const segments = parseSRT(content);
        setTrack((prev) => ({
          ...prev,
          segments: [...prev.segments, ...segments],
          isAutoGenerated: false,
        }));
      };
      reader.readAsText(file);
    };
    input.click();
  }, []);

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      {/* Generate / Import */}
      <Section title="Generate Captions" icon={Mic2}>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="flex flex-col items-center gap-1.5 rounded-xl border border-gold/20 bg-gold/5 p-3 hover:bg-gold/10 active:scale-95 transition-all"
          >
            <Mic2 className="size-4 text-gold/60" />
            <span className="text-[9px] font-bold text-gold/70">Auto Captions</span>
            <span className="text-[7px] text-muted-foreground/40">Speech-to-text</span>
          </button>
          <button
            type="button"
            onClick={handleImportSRT}
            className="flex flex-col items-center gap-1.5 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-3 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"
          >
            <Upload className="size-4 text-foreground/30" />
            <span className="text-[9px] font-bold text-foreground/60">Import SRT</span>
            <span className="text-[7px] text-muted-foreground/40">SRT / VTT</span>
          </button>
        </div>
        <Toggle label="Word-by-word highlight" on={true} />
        <Toggle label="Auto-sync with audio" on={true} />
      </Section>

      {/* Animation style */}
      <Section title="Animation" icon={Sparkles}>
        <div className="grid grid-cols-4 gap-1.5">
          {ANIMATION_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleAnimationChange(opt.id)}
              className={`rounded-lg border py-2 text-[8px] font-bold transition-all active:scale-95 ${
                track.animation === opt.id
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Section>

      {/* Style presets */}
      <Section title="Style" icon={Palette}>
        <div className="grid grid-cols-4 gap-1.5">
          {CAPTION_STYLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleStylePreset(preset.id)}
              className={`rounded-lg border py-2 text-[8px] font-bold transition-all active:scale-95 ${
                selectedStylePreset === preset.id
                  ? "border-gold/40 bg-gold/10 text-gold"
                  : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </Section>

      {/* Preview */}
      <Section title="Preview" icon={Play} defaultOpen={true}>
        <CaptionPreview
          segment={activeSegment}
          style={track.defaultStyle}
          animation={track.animation}
        />
      </Section>

      {/* Caption list */}
      <Section title="Captions" icon={Captions}>
        <div className="flex items-center gap-2 mb-2">
          <button
            type="button"
            onClick={handleAddSegment}
            className="flex items-center gap-1 rounded-lg bg-gold/10 border border-gold/20 px-2.5 py-1.5 text-[9px] font-bold text-gold/70 hover:bg-gold/15 active:scale-95 transition-all"
          >
            <Plus className="size-3" />
            Add Caption
          </button>
          <button
            type="button"
            onClick={handleExportSRT}
            className="flex items-center gap-1 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5 text-[9px] font-bold text-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all"
          >
            <Download className="size-3" />
            Export
          </button>
        </div>

        <div className="space-y-1 max-h-48 overflow-y-auto">
          {track.segments.length === 0 && (
            <p className="text-[9px] text-muted-foreground/40 text-center py-3">
              No captions yet. Add a caption or import an SRT file.
            </p>
          )}
          {track.segments.map((seg) => (
            <div
              key={seg.id}
              className={`rounded-lg px-2.5 py-2 transition-all ${
                seg.id === selectedSegmentId
                  ? "bg-gold/10 border border-gold/20"
                  : seg.id === activeSegment?.id
                    ? "bg-gold/5 border border-gold/10"
                    : "bg-[oklch(0.12_0.01_265)] border border-border/10"
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="w-1 h-5 rounded-full bg-gold/30 shrink-0" />
                <div className="flex-1 min-w-0">
                  {isEditing && selectedSegmentId === seg.id ? (
                    <input
                      type="text"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      onBlur={() => {
                        handleUpdateText(seg.id, editingText);
                        setIsEditing(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleUpdateText(seg.id, editingText);
                          setIsEditing(false);
                        }
                      }}
                      className="w-full bg-transparent text-[10px] text-foreground/80 outline-none"
                      autoFocus
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSegmentId(seg.id);
                        setEditingText(seg.text);
                        setIsEditing(true);
                      }}
                      className="text-left text-[10px] text-foreground/80 truncate block w-full"
                    >
                      {seg.text}
                    </button>
                  )}
                  <p className="text-[8px] text-muted-foreground/40 font-mono">
                    {formatMs(seg.startMs)} → {formatMs(seg.endMs)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteSegment(seg.id)}
                  className="text-red-400/40 hover:text-red-400 shrink-0"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Utilities
   ═══════════════════════════════════════════════════ */

function formatMs(ms: number): string {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${m}:${String(s).padStart(2, "0")}`;
}
