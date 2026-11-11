/**
 * Stage — the preview stage
 * ─────────────────────────
 * Resizable preview canvas (fits the panel, keeps the project aspect), aspect
 * chip, fullscreen, real transport, timecode, master volume, zoom presets.
 *
 * Wired: setPlaying / setCurrentTime / setRatio / toggleTimelineFullscreen /
 * toggleSafeArea / toggleGrid, plus direct volume control over the compositor
 * media elements (the same elements that play the preview).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Expand,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Gauge,
  Volume2,
  VolumeX,
  SlidersHorizontal,
} from "lucide-react";
import { useEditor } from "../EditorContext";
import { PreviewCompositor } from "../PreviewCompositor";
import { PreviewSelectionOverlay } from "../PreviewSelectionOverlay";
import { MenuDropdown } from "./ui";

const RATIOS = ["16:9", "9:16", "1:1", "4:5"] as const;

function timecode(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const f = Math.floor((safe % 1) * 30);
  const parts = [m, s, f].map((n) => String(n).padStart(2, "0"));
  return h > 0 ? `${String(h).padStart(2, "0")}:${parts.join(":")}` : parts.join(":");
}

function Chip({
  children,
  onClick,
  title,
  active,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  title?: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold backdrop-blur-md transition-colors ${
        active
          ? "border-primary/50 bg-primary/25 text-white"
          : "border-white/10 bg-black/55 text-white/80 hover:border-white/25 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

export function Stage({ onOpenInspector }: { onOpenInspector?: () => void }) {
  const editor = useEditor();
  const wrapRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [previewScale, setPreviewScale] = useState<"fit" | "75" | "100">("fit");

  /* fit the canvas inside the available area, preserving the project ratio */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setBox({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const [rw, rh] = (() => {
    switch (editor.ratio) {
      case "9:16":
        return [9, 16];
      case "1:1":
        return [1, 1];
      case "4:5":
        return [4, 5];
      default:
        return [16, 9];
    }
  })();

  const pad = 24;
  const availW = Math.max(0, box.w - pad);
  const availH = Math.max(0, box.h - pad);
  const fitScale = Math.min(availW / (rw * 100), availH / (rh * 100));
  const scale =
    previewScale === "fit" ? Math.min(1, fitScale) : previewScale === "75" ? 0.75 : 1;
  const canvasW = rw * 100 * scale;
  const canvasH = rh * 100 * scale;

  /* master volume over the real preview media elements */
  const applyVolume = useCallback(
    (v: number, m: boolean) => {
      const root = mediaRef.current;
      if (!root) return;
      root.querySelectorAll<HTMLMediaElement>("video, audio").forEach((el) => {
        el.volume = v;
        el.muted = m;
      });
    },
    [],
  );

  useEffect(() => {
    applyVolume(volume, muted);
  }, [volume, muted, applyVolume, editor.currentTime, editor.tracks]);

  return (
    <section
      aria-label="Preview stage"
      className="vz-card flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {/* canvas */}
      <div
        ref={wrapRef}
        className="vz-stage-grid relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-[oklch(0.08_0.012_280)] p-2"
      >
        <div
          ref={mediaRef}
          className="relative overflow-hidden rounded-[12px] bg-black shadow-[0_20px_70px_-30px_black] border border-white/[0.05]"
          style={{ width: canvasW || "100%", height: canvasH || "100%" }}
        >
          <PreviewCompositor className="size-full" />
          <PreviewSelectionOverlay />

          {/* ratio chip + future mode badges */}
          <div className="absolute left-2 top-2 z-30 flex flex-col gap-1">
            <MenuDropdown
              label={`${editor.ratio} ▾`}
              items={RATIOS.map((r) => ({
                kind: "item" as const,
                label: r === editor.ratio ? `✓ ${r}` : r,
                onSelect: () => editor.setRatio(r),
              }))}
            />
            {editor.playing && (
              <div className="vz-chip vz-chip-cyan absolute right-2 top-2 flex items-center gap-1.5 px-2 py-1 rounded-lg text-[9px] font-bold">
                <span className="grid size-1.5 place-items-center rounded-full bg-current">
                  <Play className="size-1.5 fill-current" />
                </span>
                Live
              </div>
            )}
            <div className="vz-chip vz-chip-purple absolute left-2 bottom-2">
              <span className="grid size-1.5 place-items-center rounded-full bg-current opacity-60">
                <span className="absolute inset-0 rounded-full bg-current blur-sm" />
              </span>
              {editor.selectedClipId ? "Selected" : "Ready"}
            </div>
          </div>

          {/* fullscreen + feature kickers */}
          <div className="absolute right-2 top-2 z-30 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => editor.toggleTimelineFullscreen()}
              aria-label={editor.timelineFullscreen ? "Exit focus mode" : "Focus mode"}
              className="grid size-7 place-items-center rounded-lg border border-white/10 bg-black/55 text-white/80 backdrop-blur-md transition-colors hover:text-white hover:border-vz-cyan/30"
            >
              <Expand className="size-3.5" />
            </button>
            {editor.playing && (
              <div className="vz-chip vz-chip-cyan absolute right-2 top-9">
                <span className="grid size-1.5 place-items-center rounded-full bg-current">
                  <Play className="size-1.5 fill-current" />
                </span>
                PLAYING
              </div>
            )}
          </div>
        </div>

        {/* overlay toggles */}
        <div className="absolute bottom-2 left-2 z-30 flex items-center gap-1">
          <Chip active={editor.showSafeArea} onClick={editor.toggleSafeArea} title="Safe area">
            <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <rect x="7" y="7" width="10" height="10" rx="1" />
            </svg>
            Safe
          </Chip>
          <Chip active={editor.showGrid} onClick={editor.toggleGrid} title="Grid">
            <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
            </svg>
            Grid
          </Chip>
        </div>
      </div>        {/* transport */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-t border-white/[0.06] px-2.5 sm:h-12 sm:gap-3 sm:px-4">
        {/* timecode + sync state */}
        <div className="flex shrink-0 items-baseline gap-2 whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-white">{timecode(editor.currentTime)}</span>
            <span className="text-[9px] font-bold uppercase tracking-wider text-white/30">
              {editor.playing ? "PLAYING" : "STOP"}
            </span>
          </div>
          <span className="hidden text-white/30 sm:inline tabular-nums">
            / {timecode(editor.totalDuration)}
          </span>
        </div>

        <div className="mx-auto flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => editor.setCurrentTime(Math.max(0, editor.currentTime - 1 / 30))}
            aria-label="Previous frame"
            title="Previous frame"
            className="grid size-8 place-items-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.setPlaying(!editor.playing)}
            aria-label={editor.playing ? "Pause" : "Play"}
            title={editor.playing ? "Pause (Space)" : "Play (Space)"}
            className={`grid size-9 place-items-center rounded-full transition-transform active:scale-95 sm:size-10 ${editor.playing ? "bg-gradient-to-br from-vz-purple to-vz-cyan text-black shadow-[0_0_20px_-6px_var(--vz-purple)]" : "bg-white text-black"}`}
          >
            {editor.playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current pl-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => editor.setCurrentTime(Math.min(editor.totalDuration, editor.currentTime + 1 / 30))}
            aria-label="Next frame"
            title="Next frame"
            className="grid size-8 place-items-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <SkipForward className="size-4" />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1">
          {/* sync indicator dots (opticalsync) */}
          <div className={"sync-indicator flex items-center gap-1.5"}>
            <div className={`sync-indicator-dot ${editor.playing ? "active" : ""}`} />
            <div className={"text-[9px] font-bold tracking-wider " + (editor.playing ? "text-vz-cyan" : "text-white/40")}>
              {editor.playing ? "SYNC" : "IDLE"}
            </div>
          </div>

          <div className="group flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute preview" : "Mute preview"}
              className="grid size-8 place-items-center rounded-lg text-white/60 hover:bg-white/[0.07] hover:text-white"
            >
              {muted || volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              aria-label="Preview volume"
              className="vz-slider hidden w-16 sm:block"
              style={{ ["--vz-pct" as string]: `${Math.round((muted ? 0 : volume) * 100)}%` }}
            />
          </div>

          <div className="hidden sm:block">
            <MenuDropdown
              label={`${previewScale === "fit" ? "Fit" : `${previewScale}%`} ▾`}
              align="right"
              items={[
                { kind: "item", label: previewScale === "fit" ? "✓ Fit" : "Fit", onSelect: () => setPreviewScale("fit") },
                { kind: "item", label: previewScale === "75" ? "✓ 75%" : "75%", onSelect: () => setPreviewScale("75") },
                { kind: "item", label: previewScale === "100" ? "✓ 100%" : "100%", onSelect: () => setPreviewScale("100") },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={() => editor.toggleTimelineFullscreen()}
            aria-label="Fullscreen preview"
            title="Focus mode (F)"
            className="grid size-8 place-items-center rounded-lg text-white/60 hover:bg-white/[0.07] hover:text-white"
          >
            <Gauge className="hidden" />
            <Expand className="size-4" />
          </button>

          {onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              aria-label="Open inspector"
              title="Inspector"
              className="grid size-8 place-items-center rounded-lg bg-primary/20 text-primary lg:hidden"
            >
              <SlidersHorizontal className="size-4" />
            </button>
          )}
        </div>
      </div>

      <ChevronDown className="hidden" aria-hidden />
    </section>
  );
}
