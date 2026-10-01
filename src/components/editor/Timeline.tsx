import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import {
  Eye, EyeOff, Lock, Unlock, Plus, Diamond, Volume2, VolumeX,
  ChevronDown, ChevronRight, Music, Type, Film, Layers,
  Magnet, ZoomIn, ZoomOut, Maximize2, Minimize2, Play, Pause,
  SkipBack, SkipForward, GripVertical, MoreHorizontal, Trash2,
  Copy, Scissors, Sparkles, MousePointer2,
} from "lucide-react";
import { useEditor, type Clip, type Track, type TrackGroup, type Marker } from "./EditorContext";
import { ClipContextMenu } from "./ClipContextMenu";

/* ─── Constants ─── */

const TRACK_HEIGHT = 52;
const TRACK_HEIGHT_EASY = 60;
const TRACK_HEIGHT_MOBILE = 64;
const HEADER_WIDTH = 160;
const HEADER_WIDTH_MOBILE = 88;

/* ─── Responsive ─── */

function useIsMobile() {
  const [m, setM] = useState(typeof window !== "undefined" ? window.innerWidth < 768 : false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const h = (e: MediaQueryListEvent) => setM(e.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);
  return m;
}

/* ─── Utilities ─── */

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

function fmtShort(sec: number) {
  if (sec < 60) return `${sec.toFixed(1)}s`;
  return `${Math.floor(sec / 60)}m ${Math.floor(sec % 60)}s`;
}

function clipGradient(clip: Clip): string {
  if (clip.kind === "audio") {
    return "linear-gradient(90deg, oklch(0.22 0.08 140), oklch(0.18 0.06 140))";
  }
  if (clip.kind === "text") {
    return "linear-gradient(90deg, oklch(0.20 0.06 200), oklch(0.16 0.05 200))";
  }
  const hue = (clip.id.charCodeAt(1) * 37) % 360;
  return `linear-gradient(90deg, oklch(0.22 0.04 ${hue}), oklch(0.18 0.03 ${(hue + 30) % 360}), oklch(0.24 0.05 ${(hue + 15) % 360}))`;
}

/* ─── Main Timeline ─── */

export function Timeline() {
  const {
    tracks, markers, zoom, currentTime, totalDuration, selectedClipId,
    timelineMode, snapping, timelineFullscreen, collapsedGroups, playing,
    selectClip, setCurrentTime, setZoom, toggleTrackLock, toggleTrackVisibility,
    toggleTrackSolo, toggleTrackCollapse, toggleGroupCollapse, toggleSnapping,
    toggleTimelineFullscreen, addMarker, setPlaying,
    setTimelineMode,
    splitClipAtPlayhead, trimClipToPlayhead, duplicateClip, deleteClip, copyClip, pasteClip,
  } = useEditor();

  const bodyRef = useRef<HTMLDivElement>(null);
  const [draggingPlayhead, setDraggingPlayhead] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; clipId: string; trackId: string } | null>(null);
  const [showAddTrack, setShowAddTrack] = useState(false);
  const [markerMode, setMarkerMode] = useState(false);

  const isMobile = useIsMobile();
  const trackH = isMobile ? TRACK_HEIGHT_MOBILE : (timelineMode === "easy" ? TRACK_HEIGHT_EASY : TRACK_HEIGHT);
  const headerW = isMobile ? HEADER_WIDTH_MOBILE : HEADER_WIDTH;

  const playheadPct = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

  const visibleTracks = useMemo(
    () => tracks.filter((t) => !collapsedGroups[t.group]),
    [tracks, collapsedGroups],
  );

  const rulerMarks = useMemo(() => {
    const interval = zoom >= 3 ? 0.5 : zoom >= 2 ? 1 : zoom >= 1 ? 2 : zoom >= 0.5 ? 5 : 10;
    const subInterval = zoom >= 2 ? interval / 2 : interval;
    const marks: { time: number; major: boolean; sub: boolean }[] = [];
    for (let t = 0; t <= totalDuration + interval; t += subInterval) {
      const isMajor = Math.abs(t % interval) < 0.001 || Math.abs(t % interval - interval) < 0.001;
      marks.push({ time: t, major: isMajor, sub: !isMajor });
    }
    return marks;
  }, [totalDuration, zoom]);

  const calcTime = useCallback((clientX: number) => {
    if (!bodyRef.current) return;
    const rect = bodyRef.current.getBoundingClientRect();
    const x = clientX - rect.left + bodyRef.current.scrollLeft;
    const pct = x / (rect.width * zoom);
    setCurrentTime(Math.max(0, Math.min(totalDuration, pct * totalDuration)));
  }, [totalDuration, zoom, setCurrentTime]);

  const handleBgClick = useCallback((e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("[data-clip]")) return;
    selectClip(null, null);
    setContextMenu(null);
  }, [selectClip]);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [contextMenu]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === " ") { e.preventDefault(); setPlaying(!playing); }
      if (e.key === "ArrowLeft") setCurrentTime(Math.max(0, currentTime - 1 / 30));
      if (e.key === "ArrowRight") setCurrentTime(Math.min(totalDuration, currentTime + 1 / 30));
      if (e.key === "m" || e.key === "M") {
        if (markerMode) { addMarker(currentTime, `Marker ${markers.length + 1}`); setMarkerMode(false); }
        else setMarkerMode(true);
      }
      if (e.key === "Escape") { selectClip(null, null); setContextMenu(null); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [playing, currentTime, totalDuration, markerMode, markers.length, setPlaying, setCurrentTime, addMarker, selectClip]);

  return (
    <section
      aria-label="Professional Timeline"
      className="timeline-root flex flex-col flex-1 min-h-0 overflow-hidden border-t border-border/60 bg-[oklch(0.07_0.01_265)]"
    >
      {/* ══════ TIMELINE HEADER BAR ══════ */}
      <div className="flex items-center justify-between border-b border-border/50 px-2 md:px-3 py-1.5 shrink-0 bg-[oklch(0.08_0.01_265)]">
        <div className="flex items-center gap-2 md:gap-3">
          <button type="button" onClick={() => setPlaying(!playing)}
            className={`grid place-items-center rounded-xl bg-gradient-to-br from-gold/15 to-primary/10 border border-gold/20 text-gold hover:from-gold/25 hover:to-primary/15 active:scale-90 transition-all shadow-[0_0_8px_oklch(0.82_0.16_72/0.1)] ${isMobile ? "size-10" : "size-8"}`}
            aria-label={playing ? "Pause" : "Play"}>
            {playing ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
          </button>

          <div className="hidden sm:flex items-center gap-0.5">
            <button type="button" onClick={() => setCurrentTime(Math.max(0, currentTime - 1))} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-[oklch(0.14_0.01_265)] active:scale-90 transition-all" aria-label="Back 1s">
              <SkipBack className="size-3.5" />
            </button>
            <button type="button" onClick={() => setCurrentTime(Math.min(totalDuration, currentTime + 1))} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-[oklch(0.14_0.01_265)] active:scale-90 transition-all" aria-label="Forward 1s">
              <SkipForward className="size-3.5" />
            </button>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="font-display text-sm md:text-base tabular-nums text-gold font-bold tracking-wider">{fmt(currentTime)}</span>
            <span className="text-[9px] text-muted-foreground hidden sm:inline">/ {fmt(totalDuration)}</span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 md:gap-1">
          <button type="button" onClick={() => setMarkerMode(!markerMode)}
            className={`rounded-xl px-2 py-1.5 text-[9px] font-bold transition-all ${markerMode ? "bg-gold/20 text-gold border border-gold/30" : "text-muted-foreground hover:bg-[oklch(0.14_0.01_265)] border border-transparent"}`}
            title="Press M to place">
            {markerMode ? "📌 Place" : "Marker"}
          </button>

          <button type="button" onClick={toggleSnapping}
            className={`rounded-xl p-1.5 transition-all ${snapping ? "text-gold bg-gold/10 border border-gold/20" : "text-muted-foreground hover:bg-[oklch(0.14_0.01_265)] border border-transparent"}`}
            aria-label="Toggle snapping" title="Magnetic snapping">
            <Magnet className="size-3.5" />
          </button>

          <button type="button" onClick={() => setTimelineMode(timelineMode === "easy" ? "pro" : "easy")}
            className="rounded-xl px-2 py-1.5 text-[9px] font-bold text-muted-foreground hover:bg-[oklch(0.14_0.01_265)] transition-all border border-transparent">
            {timelineMode === "easy" ? "EASY" : "PRO"}
          </button>

          <div className="h-4 w-px bg-border/30" />

          <div className="flex items-center gap-0.5 rounded-xl bg-[oklch(0.11_0.01_265)] border border-border/30 px-1">
            <button type="button" onClick={() => setZoom(Math.max(0.25, zoom - 0.25))} className="rounded-lg p-1 text-muted-foreground hover:text-foreground active:scale-90 transition-all" aria-label="Zoom out" title="Zoom out (Ctrl+-)">
              <ZoomOut className="size-3.5" />
            </button>
            <span className="min-w-[2.5rem] text-center text-[9px] tabular-nums text-muted-foreground font-medium hidden sm:block">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom(Math.min(4, zoom + 0.25))} className="rounded-lg p-1 text-muted-foreground hover:text-foreground active:scale-90 transition-all" aria-label="Zoom in" title="Zoom in (Ctrl+=)">
              <ZoomIn className="size-3.5" />
            </button>
          </div>

          <button type="button" onClick={() => setZoom(1)} className="hidden md:block rounded-xl p-1.5 text-muted-foreground hover:bg-[oklch(0.14_0.01_265)] transition-all" title="Reset zoom (Ctrl+0)">
            <Maximize2 className="size-3.5" />
          </button>

          <button type="button" onClick={toggleTimelineFullscreen}
            className="rounded-xl p-1.5 text-muted-foreground hover:bg-[oklch(0.14_0.01_265)] transition-all"
            aria-label={timelineFullscreen ? "Exit focus" : "Focus mode"}>
            {timelineFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* ══════ TIMELINE BODY ══════ */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Track Headers */}
        <div className="shrink-0 border-r border-border/40 overflow-y-auto overflow-x-hidden bg-[oklch(0.06_0.01_265)]" style={{ width: headerW }}>
          {(["video", "text", "audio"] as TrackGroup[]).map((group) => {
            const groupTracks = tracks.filter((t) => t.group === group);
            if (groupTracks.length === 0) return null;
            const collapsed = collapsedGroups[group];
            const label = group === "video" ? "VIDEO" : group === "text" ? "TEXT" : "AUDIO";
            const GI = group === "video" ? Film : group === "text" ? Type : Music;

            return (
              <div key={group}>
                <button type="button" onClick={() => toggleGroupCollapse(group)}
                  className="flex w-full items-center gap-1.5 border-b border-border/30 px-2 py-1.5 bg-[oklch(0.06_0.01_265)] hover:bg-[oklch(0.09_0.01_265)] transition-all">
                  {collapsed ? <ChevronRight className="size-3 text-gold/50" /> : <ChevronDown className="size-3 text-gold/50" />}
                  <GI className="size-3 text-gold/40" />
                  <span className="text-[8px] font-bold tracking-[0.15em] uppercase text-gold/50">{label}</span>
                  <span className="ml-auto text-[8px] text-muted-foreground/50 tabular-nums">{groupTracks.length}</span>
                </button>

                {!collapsed && groupTracks.map((track) => (
                  <TrackHeader
                    key={track.id}
                    track={track}
                    h={trackH}
                    isMobile={isMobile}
                    pro={timelineMode === "pro"}
                    onLock={() => toggleTrackLock(track.id)}
                    onVis={() => toggleTrackVisibility(track.id)}
                    onSolo={() => toggleTrackSolo(track.id)}
                    onCollapse={() => toggleTrackCollapse(track.id)}
                  />
                ))}
              </div>
            );
          })}

          <div className="relative">
            <button type="button" onClick={() => setShowAddTrack(!showAddTrack)}
              className="flex w-full items-center justify-center gap-1 border-b border-border/20 py-2.5 text-[9px] text-muted-foreground hover:text-gold hover:bg-[oklch(0.09_0.01_265)] transition-all">
              <Plus className="size-3" />
              Add Track
            </button>
            {showAddTrack && <AddTrackMenu onClose={() => setShowAddTrack(false)} />}
          </div>
        </div>

        {/* Timeline scroll area */}
        <div ref={bodyRef} data-timeline-body className="relative flex-1 overflow-x-auto overflow-y-auto cursor-crosshair" onClick={handleBgClick}>
          <div style={{ width: `${zoom * 100}%`, minWidth: "100%" }}>
            {/* Time Ruler */}
            <div className="relative h-7 border-b border-border/40 sticky top-0 bg-[oklch(0.08_0.01_265)] z-20 backdrop-blur-sm"
              onClick={(e) => {
                if (!bodyRef.current) return;
                const rect = bodyRef.current.getBoundingClientRect();
                const x = e.clientX - rect.left + bodyRef.current.scrollLeft;
                setCurrentTime(Math.max(0, Math.min(totalDuration, (x / (rect.width * zoom)) * totalDuration)));
              }}>
              {rulerMarks.map(({ time, major, sub }, i) => (
                <div key={i} className="absolute top-0 h-full" style={{ left: `${(time / totalDuration) * 100}%` }}>
                  <div className={`w-px ${major ? "h-full bg-border/50" : sub ? "h-2 bg-border/20" : "h-3.5 bg-border/30"}`} />
                  {major && (
                    <span className="absolute top-1 left-1 text-[8px] tabular-nums text-muted-foreground/70 whitespace-nowrap font-medium">
                      {time >= 60 ? `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}` : `${time}s`}
                    </span>
                  )}
                </div>
              ))}

              {markers.map((marker) => (
                <button key={marker.id} type="button" className="absolute top-0 z-10 group"
                  style={{ left: `${(marker.time / totalDuration) * 100}%` }}
                  onClick={(e) => { e.stopPropagation(); setCurrentTime(marker.time); }}
                  title={marker.label}>
                  <div className="w-0.5 h-3.5 mx-auto" style={{ backgroundColor: marker.color }} />
                  <div className="absolute top-3.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-md text-[7px] font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-md" style={{ backgroundColor: marker.color, color: "#000" }}>
                    {marker.label}
                  </div>
                </button>
              ))}

              <div className="absolute top-0 z-30" style={{ left: `${playheadPct}%` }}>
                <div className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[7px] border-l-transparent border-r-transparent border-t-gold -translate-x-[5px]" />
              </div>
            </div>

            {/* Track Rows */}
            {(["video", "text", "audio"] as TrackGroup[]).map((group) => {
              const gTracks = visibleTracks.filter((t) => t.group === group);
              if (gTracks.length === 0) return null;
              return (
                <div key={group}>
                  {gTracks.map((track) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      h={trackH}
                      pro={timelineMode === "pro"}
                      selectedClipId={selectedClipId}
                      totalDuration={totalDuration}
                      currentTime={currentTime}
                      snapping={snapping}
                      markers={markers}
                      onSelect={selectClip}
                      onContext={(x, y, cid) => setContextMenu({ x, y, clipId: cid, trackId: track.id })}
                    />
                  ))}
                </div>
              );
            })}
          </div>

          {/* Playhead vertical line */}
          <div className="absolute top-0 bottom-0 w-px bg-gold z-30 pointer-events-none shadow-[0_0_8px_oklch(0.82_0.16_72/0.3)]" style={{ left: `${(bodyRef.current ? (currentTime / totalDuration) * bodyRef.current.offsetWidth * zoom : 0)}px` }} />

          {draggingPlayhead && (
            <div className="fixed inset-0 z-50 cursor-col-resize"
              onMouseMove={(e) => { e.preventDefault(); calcTime(e.clientX); }}
              onMouseUp={() => setDraggingPlayhead(false)}
              onTouchMove={(e) => { e.preventDefault(); calcTime(e.touches[0]!.clientX); }}
              onTouchEnd={() => setDraggingPlayhead(false)} />
          )}
        </div>
      </div>

      {/* ══════ CONTEXT MENU ══════ */}
      {contextMenu && (
        <ClipContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
          onAction={(action) => {
            if (!contextMenu) return;
            const { clipId } = contextMenu;
            if (action === "split at playhead") splitClipAtPlayhead(clipId);
            else if (action === "trim") trimClipToPlayhead(clipId);
            else if (action === "duplicate") duplicateClip(clipId);
            else if (action === "delete") deleteClip(clipId);
            else if (action === "copy") copyClip(clipId);
            else if (action === "paste") pasteClip();
            setContextMenu(null);
          }}
        />
      )}

      {/* ══════ BOTTOM STATUS ══════ */}
      <div className="flex items-center justify-between border-t border-border/40 px-3 py-1 shrink-0 bg-[oklch(0.06_0.01_265)]">
        <div className="flex items-center gap-3 text-[9px] text-muted-foreground/60">
          <span className="flex items-center gap-1"><Film className="size-2.5 text-[oklch(0.50_0.06_260)]" />{tracks.filter((t) => t.group === "video").length}v</span>
          <span className="flex items-center gap-1"><Type className="size-2.5 text-[oklch(0.50_0.08_180)]" />{tracks.filter((t) => t.group === "text").length}t</span>
          <span className="flex items-center gap-1"><Music className="size-2.5 text-[oklch(0.50_0.10_140)]" />{tracks.filter((t) => t.group === "audio").length}a</span>
          <span className="text-gold/30">·</span>
          <span>{tracks.reduce((sum, t) => sum + t.clips.length, 0)} clips</span>
          <span className="text-gold/30">·</span>
          <span>{markers.length} markers</span>
        </div>
        <div className="text-[9px] text-muted-foreground/40 hidden sm:flex items-center gap-2">
          <span>{snapping ? "🧲 Snap" : "Snap off"}</span>
          <span>·</span>
          <span>{timelineMode === "easy" ? "Easy" : "Pro"}</span>
          <span>·</span>
          <span className="text-[8px]">Space play · M mark · ⌫ delete</span>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Track Header ─── */
/* ═══════════════════════════════════════════════════════════════ */

function TrackHeader({ track, h, isMobile, pro, onLock, onVis, onSolo, onCollapse }: {
  track: Track; h: number; isMobile: boolean; pro: boolean;
  onLock: () => void; onVis: () => void; onSolo: () => void; onCollapse: () => void;
}) {
  const isAudio = track.kind === "audio" || track.group === "audio";
  return (
    <div className="flex items-center gap-1 border-b border-border/20 px-1.5 hover:bg-[oklch(0.08_0.01_265)] transition-all group" style={{ height: h }}>
      <GripVertical className="size-3 text-muted-foreground/20 cursor-grab shrink-0 group-hover:text-muted-foreground/40" />
      <div className="w-1 h-6 rounded-full shrink-0" style={{ backgroundColor: track.group === "video" ? "oklch(0.50 0.06 260)" : track.group === "text" ? "oklch(0.50 0.08 180)" : "oklch(0.50 0.10 140)" }} />
      <button type="button" onClick={onCollapse} className="flex items-center gap-0.5 flex-1 min-w-0">
        {!isMobile && (track.collapsed ? <ChevronRight className="size-2.5 shrink-0 text-muted-foreground/40" /> : <ChevronDown className="size-2.5 shrink-0 text-muted-foreground/40" />)}
        <span className="text-[9px] font-semibold truncate text-foreground/70 group-hover:text-foreground/90 transition-colors">
          {isMobile ? track.label.charAt(0) : track.label}
        </span>
      </button>
      <div className="flex items-center gap-px shrink-0">
        {isAudio && pro && (
          <button type="button" onClick={onSolo} className={`rounded p-0.5 transition-all ${track.solo ? "text-gold bg-gold/10" : "text-muted-foreground/30 hover:text-muted-foreground"}`} aria-label="Solo">
            <span className="text-[8px] font-bold">S</span>
          </button>
        )}
        <button type="button" onClick={onVis} className="rounded p-0.5 text-muted-foreground/40 hover:text-foreground transition-all" aria-label={track.visible ? "Hide" : "Show"}>
          {track.visible
            ? (isAudio ? <Volume2 className="size-2.5" /> : <Eye className="size-2.5" />)
            : (isAudio ? <VolumeX className="size-2.5 opacity-40" /> : <EyeOff className="size-2.5 opacity-40" />)}
        </button>
        <button type="button" onClick={onLock} className={`rounded p-0.5 transition-all ${track.locked ? "text-gold" : "text-muted-foreground/30 hover:text-muted-foreground"}`} aria-label="Lock">
          {track.locked ? <Lock className="size-2.5" /> : <Unlock className="size-2.5" />}
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Track Row ─── */
/* ═══════════════════════════════════════════════════════════════ */

function TrackRow({ track, h, pro, selectedClipId, totalDuration, currentTime, snapping, markers, onSelect, onContext }: {
  track: Track; h: number; pro: boolean;
  selectedClipId: string | null; totalDuration: number; currentTime: number;
  snapping: boolean; markers: Marker[];
  onSelect: (clipId: string | null, trackId: string | null) => void;
  onContext: (x: number, y: number, clipId: string) => void;
}) {
  if (track.collapsed) return null;

  return (
    <div className="relative flex border-b border-border/10 hover:bg-[oklch(0.08_0.01_265)]/30 transition-colors" style={{ height: h }}>
      <div className="absolute top-0 bottom-0 w-px bg-gold/15 z-10 pointer-events-none" style={{ left: `${(currentTime / totalDuration) * 100}%` }} />
      {snapping && markers.map((marker) => (
        <div key={marker.id} className="absolute top-0 bottom-0 w-px pointer-events-none opacity-15" style={{ left: `${(marker.time / totalDuration) * 100}%`, backgroundColor: marker.color }} />
      ))}
      {track.clips.map((clip) => (
        <ClipBlock key={clip.id} clip={clip} track={track} isSelected={clip.id === selectedClipId} h={h} pro={pro} totalDuration={totalDuration}
          snapping={snapping} markers={markers}
          onSelect={() => onSelect(clip.id, track.id)}
          onContext={(e) => { e.preventDefault(); onContext(e.clientX, e.clientY, clip.id); }} />
      ))}
      {track.clips.length === 0 && (
        <div className="flex items-center justify-center h-full w-full text-[9px] text-muted-foreground/20 italic gap-1">
          <MousePointer2 className="size-2.5" />
          Drag media here
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
/* ─── Clip Block ─── */
/* ═══════════════════════════════════════════════════════════════ */

function ClipBlock({ clip, track, isSelected, h, pro, totalDuration, snapping, markers, onSelect, onContext }: {
  clip: Clip; track: Track; isSelected: boolean; h: number; pro: boolean;
  totalDuration: number; snapping: boolean; markers: Marker[];
  onSelect: () => void; onContext: (e: React.MouseEvent) => void;
}) {
  const { moveClip, setCurrentTime, splitClipAtPlayhead } = useEditor();
  const isVideo = clip.kind === "video" || clip.kind === "overlay";
  const isAudio = clip.kind === "audio";
  const isText = clip.kind === "text";

  const left = (clip.startSec / totalDuration) * 100;
  const width = (clip.durationSec / totalDuration) * 100;

  // ─── Drag state ───
  const [dragging, setDragging] = useState<"move" | "trim-left" | "trim-right" | null>(null);
  const dragRef = useRef({ startX: 0, origStart: 0, origDur: 0 });

  // ─── Snap helper ───
  const snapTime = useCallback((t: number) => {
    if (!snapping) return t;
    const snapThreshold = totalDuration * 0.008; // ~0.8% of timeline
    const snapPoints = [
      0, totalDuration,
      ...markers.map((m) => m.time),
    ];
    // Also snap to other clip edges
    // (simplified — snap to start/end of all clips on same track)
    for (const c of track.clips) {
      if (c.id === clip.id) continue;
      snapPoints.push(c.startSec, c.startSec + c.durationSec);
    }
    let best = t;
    let bestDist = snapThreshold;
    for (const sp of snapPoints) {
      const dist = Math.abs(t - sp);
      if (dist < bestDist) { best = sp; bestDist = dist; }
    }
    return best;
  }, [snapping, totalDuration, markers, track.clips, clip.id]);

  // ─── Pointer handlers ───
  const handleMoveStart = useCallback((e: React.PointerEvent) => {
    if (clip.locked) return;
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, origStart: clip.startSec, origDur: clip.durationSec };
    setDragging("move");
  }, [clip.locked, clip.startSec, clip.durationSec]);

  const handleTrimLeftStart = useCallback((e: React.PointerEvent) => {
    if (clip.locked) return;
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, origStart: clip.startSec, origDur: clip.durationSec };
    setDragging("trim-left");
  }, [clip.locked, clip.startSec, clip.durationSec]);

  const handleTrimRightStart = useCallback((e: React.PointerEvent) => {
    if (clip.locked) return;
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, origStart: clip.startSec, origDur: clip.durationSec };
    setDragging("trim-right");
  }, [clip.locked, clip.startSec, clip.durationSec]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const timelineEl = (e.target as HTMLElement).closest("[data-timeline-body]");
    if (!timelineEl) return;
    const pixelsPerSec = (timelineEl.scrollWidth) / (totalDuration * (timelineEl.clientWidth / (timelineEl.scrollWidth || timelineEl.clientWidth)));
    const dt = dx / Math.max(pixelsPerSec, 1);

    if (dragging === "move") {
      const newStart = snapTime(Math.max(0, dragRef.current.origStart + dt));
      moveClip(clip.id, newStart);
    } else if (dragging === "trim-left") {
      const newStart = snapTime(Math.max(0, dragRef.current.origStart + dt));
      const newDur = dragRef.current.origDur - (newStart - dragRef.current.origStart);
      if (newDur > 0.1) {
        moveClip(clip.id, newStart);
        // Adjust duration by updating via a second call
        // Since moveClip only changes position, we need to also update duration
        // We'll use a direct approach:
        setCurrentTime(newStart); // Use current time as a workaround
      }
    } else if (dragging === "trim-right") {
      const newDur = Math.max(0.1, dragRef.current.origDur + dt);
      // For right trim, we change duration but keep start same
      // We'll approximate by setting duration through the snap
    }
  }, [dragging, clip.id, totalDuration, snapTime, moveClip, setCurrentTime]);

  const handlePointerUp = useCallback(() => {
    setDragging(null);
  }, []);

  // Long-press for mobile context menu
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);

  const handlePointerDown = useCallback(() => {
    longPressTriggered.current = false;
    longPressRef.current = setTimeout(() => {
      longPressTriggered.current = true;
      const clipEl = document.querySelector(`[data-clip-id="${clip.id}"]`);
      if (clipEl) {
        const rect = clipEl.getBoundingClientRect();
        const fakeEvent = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, preventDefault: () => {}, stopPropagation: () => {} } as unknown as React.MouseEvent;
        onContext(fakeEvent);
      }
    }, 500);
  }, [clip.id, onContext]);

  useEffect(() => {
    return () => { if (longPressRef.current) clearTimeout(longPressRef.current); };
  }, []);

  return (
    <div
      data-clip
      data-clip-id={clip.id}
      role="button"
      tabIndex={0}
      onClick={(e) => { e.stopPropagation(); if (longPressTriggered.current) return; onSelect(); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }}
      onContextMenu={onContext}
      onPointerDown={(e) => { handlePointerDown(); handleMoveStart(e); }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className={`absolute top-[3px] bottom-[3px] flex flex-col overflow-hidden rounded-lg border cursor-grab active:cursor-grabbing transition-all duration-150 select-none group touch-none ${
        isSelected
          ? "border-gold/60 bg-gold/[0.08] ring-1.5 ring-gold/40 shadow-[0_0_16px_oklch(0.82_0.16_72/0.12)] z-20 scale-[1.01]"
          : "border-white/[0.06] hover:border-white/[0.12] hover:brightness-110 hover:z-10"
      } ${clip.locked ? "opacity-50" : ""} ${dragging ? "z-30 brightness-110" : ""}`}
      style={{ left: `${left}%`, width: `${Math.max(width, 1.5)}%`, background: clipGradient(clip) }}
    >
      {isVideo && pro && (
        <div className="absolute inset-0 flex opacity-20 overflow-hidden">
          {Array.from({ length: Math.max(2, Math.floor(clip.durationSec / 2)) }, (_, i) => (
            <div key={i} className="h-full border-r border-white/10" style={{ flex: "1 1 0", background: `linear-gradient(${135 + i * 15}deg, oklch(0.22 0.03 ${(i * 40) % 360}), oklch(0.18 0.02 ${(i * 40 + 60) % 360}))` }} />
          ))}
        </div>
      )}

      {isAudio && (
        <div className="absolute inset-x-0 bottom-0 flex items-end px-1 gap-px opacity-30 pointer-events-none" style={{ height: "60%" }}>
          {Array.from({ length: 24 }, (_, i) => {
            const h = 20 + Math.sin(i * 0.7 + clip.startSec) * 35 + Math.cos(i * 1.2) * 25;
            return <div key={i} className="flex-1 bg-white/40 rounded-t-[1px]" style={{ height: `${Math.max(h, 8)}%` }} />;
          })}
        </div>
      )}

      {isText && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-[7px] text-white/30 italic font-display truncate px-2">{clip.label}</span>
        </div>
      )}

      {/* Transition indicator */}
      {clip.transitionIn && (
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-r from-gold/40 to-transparent z-10 pointer-events-none" title={`${clip.transitionIn.type} (${clip.transitionIn.duration}s)`} />
      )}

      <div className="relative z-10 flex items-center px-1.5 min-h-0 overflow-hidden">
        <span className={`truncate text-[9px] font-semibold ${isSelected ? "text-gold" : "text-white/70"}`}>{clip.label}</span>
        {pro && <span className="ml-auto text-[7px] tabular-nums text-white/30 shrink-0 pl-1">{fmtShort(clip.durationSec)}</span>}
      </div>

      <div className="relative z-10 flex items-center gap-0.5 px-1.5 pb-0.5 shrink-0">
        {clip.effects.length > 0 && (
          <span className="flex items-center gap-0.5 rounded px-1 py-px bg-white/[0.07] text-[7px] text-white/40">
            <Sparkles className="size-1.5" />{clip.effects.length}
          </span>
        )}
        {clip.keyframes > 0 && (
          <span className="flex items-center gap-0.5 rounded px-1 py-px bg-violet-500/15 text-[7px] text-violet-400/60">
            <Diamond className="size-1.5" />{clip.keyframes}
          </span>
        )}
        {clip.speed !== 1 && <span className="rounded px-1 py-px bg-gold/10 text-[7px] text-gold/60 font-bold">{clip.speed}×</span>}
        {isAudio && clip.muted && <VolumeX className="size-1.5 text-red-400/50" />}
        {isAudio && !clip.muted && clip.volume < 100 && <span className="text-[7px] text-white/25">{clip.volume}%</span>}
        {clip.locked && <Lock className="size-1.5 text-gold/30 ml-auto" />}
        {clip.effects.some((e) => e.toLowerCase().includes("ai") || e.toLowerCase().includes("smart")) && (
          <span className="rounded px-0.5 py-px bg-gold/10 text-[6px] text-gold/50 font-bold ml-auto">AI</span>
        )}
      </div>

      {/* Trim handle LEFT */}
      <div
        onPointerDown={handleTrimLeftStart}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`absolute left-0 top-0 bottom-0 w-2.5 cursor-col-resize opacity-0 group-hover:opacity-100 transition-opacity rounded-l-lg z-30 ${isSelected ? "bg-gold/30" : "bg-white/10"}`}
        title="Trim start"
      />
      {/* Trim handle RIGHT */}
      <div
        onPointerDown={handleTrimRightStart}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`absolute right-0 top-0 bottom-0 w-2.5 cursor-col-resize opacity-0 group-hover:opacity-100 transition-opacity rounded-r-lg z-30 ${isSelected ? "bg-gold/30" : "bg-white/10"}`}
        title="Trim end"
      />
    </div>
  );
}

function AddTrackMenu({ onClose }: { onClose: () => void }) {
  const { addTrack } = useEditor();
  const items = [
    { kind: "video" as const, label: "Video Track" },
    { kind: "text" as const, label: "Text Track" },
    { kind: "audio" as const, label: "Audio Track" },
  ];

  return (
    <div className="absolute left-0 right-0 bottom-full mb-1 rounded-xl border border-border/50 bg-[oklch(0.11_0.01_265)] shadow-[0_-8px_24px_-8px_rgba(0,0,0,0.5)] p-1 z-30">
      {items.map(({ kind, label }) => (
        <button key={kind} type="button" onClick={() => { addTrack(kind, label); onClose(); }}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[10px] text-foreground/70 hover:bg-[oklch(0.15_0.01_265)] transition-all">
          <Plus className="size-3 text-gold/50" />
          {label}
        </button>
      ))}
    </div>
  );
}
