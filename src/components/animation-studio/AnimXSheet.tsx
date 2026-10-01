/**
 * Vorzeliqzy Animation Studio — X-Sheet (Exposure Sheet)
 * ──────────────────────────────────────────────────────
 * Frame-accurate exposure sheet: frame numbers, exposure blocks, holds,
 * key poses, in-betweens, dialogue/audio timing, editable ranges, zoom,
 * playhead sync and FPS awareness (FREE feature #4 + #14).
 */

import { useCallback, useMemo, useState } from "react";
import { Plus, Minus, ZoomIn, ZoomOut, RefreshCw, Music, Rewind } from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import {
  defaultShotTiming,
  TIMING_RAMPS,
  type ShotTiming,
  type TimingRampPreset,
  type XSheetCell,
} from "@/lib/animation-studio/types";

const KIND_COLORS: Record<XSheetCell["kind"], string> = {
  key: "oklch(0.82 0.16 72)",
  inbetween: "oklch(0.79 0.13 190)",
  hold: "oklch(0.60 0.018 260)",
  blank: "transparent",
};

export function AnimXSheet({
  sceneId,
  shotId,
  sheetId,
  fps,
}: {
  sceneId: string;
  shotId: string;
  sheetId: string;
  fps: number;
}) {
  const {
    project,
    updateXSheetCell,
    setXSheetExposure,
    addXSheetFrames,
    updateAudioCue,
    updateShotStage,
  } = useAnimStudio();
  const [zoom, setZoom] = useState(24); // px per frame
  const [rowH, setRowH] = useState(22); // AF-185 px per track row
  const [playheadFrame, setPlayheadFrame] = useState(0);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [selectedExposure, setSelectedExposure] = useState(2);

  const shotScene = project?.scenes.find((s) => s.id === sceneId);
  const shot = shotScene?.shots.find((sh) => sh.id === shotId);
  const sheet = shot?.xsheets.find((x) => x.id === sheetId);
  const cells = useMemo(() => sheet?.cells ?? [], [sheet?.cells]);

  const sceneNumber = project ? project.scenes.findIndex((s) => s.id === sceneId) + 1 : 0;
  const shotNumber = shotScene ? shotScene.shots.findIndex((s) => s.id === shotId) + 1 : 0;

  // Audio cues overlapping this shot's frame range (#3 dialogue/audio rows)
  const shotStartGlobal = useMemo(() => {
    if (!project || !shotScene || !shot) return 0;
    let t = 0;
    for (const s of project.scenes) {
      if (s.id === shotScene.id) break;
      t += s.shots.reduce((a, x) => a + x.duration, 0);
    }
    return (
      t +
      shotScene.shots
        .slice(0, Math.max(0, shotScene.shots.indexOf(shot)))
        .reduce((a, x) => a + x.duration, 0)
    );
  }, [project, shotScene, shot]);
  const shotCues = useMemo(() => {
    if (!shot) return [];
    const shotEnd = shotStartGlobal + shot.duration;
    return (project?.audioCues ?? []).filter(
      (c) => c.start < shotEnd && c.start + c.duration > shotStartGlobal,
    );
  }, [project?.audioCues, shot, shotStartGlobal]);

  const applyCueToSelection = () => {
    if (!selection || shotCues.length === 0) return;
    const cue = shotCues[0]!;
    for (let f = selection.start; f <= selection.end; f++) {
      updateXSheetCell(sceneId, shotId, sheetId, f, {
        dialogue: cue.transcript || `${cue.kind}: ${cue.name}`,
      });
    }
  };

  const totalFrames = cells.length;
  const shotFrameTarget = shot ? Math.max(1, Math.round(shot.duration * fps)) : 1;

  const cellAt = useCallback(
    (frame: number): XSheetCell | undefined => cells.find((c) => c.frame === frame),
    [cells],
  );

  /* ── Frame selection (drag range) ── */
  const dragStart = useMemo(() => ({ current: null as number | null }), []);
  const handleCellDown = (frame: number) => {
    dragStart.current = frame;
    setSelection({ start: frame, end: frame });
  };
  const handleCellEnter = (frame: number) => {
    if (dragStart.current == null) return;
    setSelection({
      start: Math.min(dragStart.current, frame),
      end: Math.max(dragStart.current, frame),
    });
  };
  const handleCellUp = () => {
    dragStart.current = null;
  };

  const inSelection = (frame: number) =>
    selection != null && frame >= selection.start && frame <= selection.end;

  const applyKind = (kind: XSheetCell["kind"]) => {
    if (!selection) return;
    for (let f = selection.start; f <= selection.end; f++) {
      updateXSheetCell(sceneId, shotId, sheetId, f, { kind });
    }
  };

  const applyExposure = () => {
    if (!selection) return;
    setXSheetExposure(sceneId, shotId, sheetId, selection.start, selection.end, selectedExposure);
  };

  /* ── AF-004/175 shot timing (speed/reverse/ramp) via the shot stage ── */
  const timing = shot?.stage.timing ?? defaultShotTiming();
  const patchTiming = (u: Partial<ShotTiming>) => {
    if (!shot) return;
    updateShotStage(sceneId, shotId, { timing: { ...timing, ...u } });
  };

  /* ── Ruler: seconds every fps frames ── */
  const ruler = useMemo(() => {
    const marks: Array<{ frame: number; label: string }> = [];
    for (let f = 0; f < totalFrames; f += fps) {
      marks.push({ frame: f, label: `${Math.floor(f / fps)}s` });
    }
    return marks;
  }, [totalFrames, fps]);

  if (!sheet) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* ── Toolbar ── */}
      <div className="flex flex-wrap items-center gap-1.5 px-3 py-2">
        <span className="mr-1 font-display text-[10px] font-bold text-gold">
          {sheet.name} · SC{String(sceneNumber).padStart(2, "0")}/
          {String(shotNumber).padStart(2, "0")} {shot?.name}
        </span>
        <div className="flex items-center gap-1 rounded-lg border border-border/40 bg-surface px-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(14, z - 4))}
            className="p-1 text-muted-foreground"
            aria-label="Zoom out"
          >
            <ZoomOut className="size-3.5" />
          </button>
          <span className="text-[9px] tabular-nums text-muted-foreground">{zoom}px</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(48, z + 4))}
            className="p-1 text-muted-foreground"
            aria-label="Zoom in"
          >
            <ZoomIn className="size-3.5" />
          </button>
        </div>
        {/* AF-185 track height */}
        <div className="flex items-center gap-1 rounded-lg border border-border/40 bg-surface px-1">
          <button
            type="button"
            onClick={() => setRowH((h) => Math.max(14, h - 4))}
            className="p-1 text-muted-foreground"
            aria-label="Decrease track height"
          >
            <Minus className="size-3.5" />
          </button>
          <span className="text-[9px] tabular-nums text-muted-foreground">{rowH}px</span>
          <button
            type="button"
            onClick={() => setRowH((h) => Math.min(46, h + 4))}
            className="p-1 text-muted-foreground"
            aria-label="Increase track height"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
        <div className="mx-1 h-4 w-px bg-border/40" />
        {/* Kind stamps */}
        {(["key", "inbetween", "hold", "blank"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => applyKind(k)}
            disabled={!selection}
            className="flex items-center gap-1 rounded-lg border border-border/40 bg-surface px-2 py-1 text-[9px] font-semibold capitalize text-foreground/70 disabled:opacity-40"
          >
            <span
              className="size-2 rounded-sm"
              style={{
                background: KIND_COLORS[k],
                border: k === "blank" ? "1px solid oklch(0.4 0.01 260)" : undefined,
              }}
            />
            {k}
          </button>
        ))}
        <div className="mx-1 h-4 w-px bg-border/40" />
        {/* Exposure (FREE #14: 1s/2s/3s/4s) */}
        <div className="flex items-center gap-1 rounded-lg border border-border/40 bg-surface px-1 py-0.5">
          <span className="px-1 text-[9px] text-muted-foreground">Exposure</span>
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setSelectedExposure(n);
                if (selection)
                  setXSheetExposure(sceneId, shotId, sheetId, selection.start, selection.end, n);
              }}
              className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${selectedExposure === n ? "bg-gold text-black" : "text-muted-foreground hover:text-foreground"}`}
              aria-pressed={selectedExposure === n}
            >
              {n}s
            </button>
          ))}
          <button
            type="button"
            onClick={applyExposure}
            disabled={!selection}
            className="rounded px-1.5 py-0.5 text-[9px] font-semibold text-teal disabled:opacity-40"
          >
            Apply
          </button>
        </div>
        <div className="ml-auto flex items-center gap-1">
          {/* Sync sheet length to the shot duration in frames (#3) */}
          {totalFrames !== shotFrameTarget && (
            <button
              type="button"
              onClick={() =>
                addXSheetFrames(sceneId, shotId, sheetId, shotFrameTarget - totalFrames)
              }
              className="flex items-center gap-1 rounded-lg border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal"
              title={`Shot is ${shotFrameTarget}f @ ${fps}fps — sync sheet length`}
            >
              <RefreshCw className="size-3" /> sync to {shotFrameTarget}f
            </button>
          )}
          {/* Fill selection from an overlapping audio cue (#3 dialogue timing) */}
          {shotCues.length > 0 && (
            <button
              type="button"
              onClick={applyCueToSelection}
              disabled={!selection}
              className="flex items-center gap-1 rounded-lg border border-border/40 bg-surface px-2 py-1 text-[9px] font-semibold text-foreground/70 disabled:opacity-40"
              title={`Fill selection with cue: ${shotCues[0]!.name}`}
            >
              <Music className="size-3" /> fill cue
            </button>
          )}
          <button
            type="button"
            onClick={() => addXSheetFrames(sceneId, shotId, sheetId, fps)}
            className="flex items-center gap-1 rounded-lg border border-border/40 bg-surface px-2 py-1 text-[9px] font-semibold text-foreground/70"
          >
            <Plus className="size-3" /> {fps} frames
          </button>
          <span className="text-[9px] tabular-nums text-muted-foreground">{totalFrames}f</span>
        </div>
        {/* ── AF-004/175 timing: speed · reverse · ramp (via shot stage) ── */}
        <div className="flex items-center gap-1 rounded-lg border border-teal/25 bg-teal/[0.04] px-1 py-0.5">
          <Rewind className="size-3 text-teal" />
          <span className="px-1 text-[9px] text-muted-foreground">Timing</span>
          {[0.25, 0.5, 1, 2, 4].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => patchTiming({ speed: s })}
              className={`rounded px-1.5 py-0.5 text-[9px] font-bold tabular-nums ${
                timing.speed === s
                  ? "bg-teal text-black"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              aria-pressed={timing.speed === s}
            >
              {s}×
            </button>
          ))}
          <button
            type="button"
            onClick={() => patchTiming({ reverse: !timing.reverse })}
            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
              timing.reverse ? "bg-gold text-black" : "text-muted-foreground hover:text-foreground"
            }`}
            aria-pressed={timing.reverse}
            title="Play the shot content backwards"
          >
            rev
          </button>
          <select
            value={timing.ramp ?? "linear"}
            onChange={(e) =>
              patchTiming({
                ramp: e.target.value === "linear" ? null : (e.target.value as TimingRampPreset),
              })
            }
            className="rounded border border-border/30 bg-surface px-1 py-0.5 text-[9px]"
            aria-label="Speed ramp curve"
          >
            {(Object.keys(TIMING_RAMPS) as TimingRampPreset[]).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Frame grid ── */}
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-3">
        <div className="inline-block min-w-full">
          {/* Header row */}
          <div className="sticky top-0 z-10 flex border-b border-border/40 bg-[oklch(0.09_0.01_265)] pb-1">
            <div className="w-14 shrink-0 text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
              Frame
            </div>
            <div className="w-14 shrink-0 text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
              Exp
            </div>
            <div className="w-14 shrink-0 text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
              Kind
            </div>
            <div className="flex-1 text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
              Pose / drawing
            </div>
            <div className="flex-1 text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
              Dialogue / sound
            </div>
            <div className="flex-1 text-[8px] font-bold uppercase tracking-wider text-muted-foreground/50">
              Camera note
            </div>
          </div>
          {/* Seconds ruler */}
          <div className="flex items-center py-1">
            <div className="relative h-4 flex-1">
              {ruler.map((m) => (
                <span
                  key={m.frame}
                  className="absolute top-0 text-[8px] tabular-nums text-muted-foreground/40"
                  style={{ left: (m.frame * zoom) / 2 }}
                  hidden={m.frame * zoom < 0}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>
          {/* Cells */}
          <div className="flex flex-col gap-px">
            {cells.map((c) => {
              const isSel = inSelection(c.frame);
              const isPlayhead = c.frame === playheadFrame;
              return (
                <div
                  key={c.frame}
                  onPointerDown={() => handleCellDown(c.frame)}
                  onPointerEnter={() => handleCellEnter(c.frame)}
                  onPointerUp={handleCellUp}
                  className={`flex cursor-pointer items-center gap-1 rounded-sm px-1 py-0.5 ${isSel ? "bg-gold/10" : isPlayhead ? "bg-teal/5" : ""}`}
                  style={{ height: rowH }}
                >
                  <span
                    className={`w-12 shrink-0 text-right font-mono text-[9px] tabular-nums ${c.frame % fps === 0 ? "font-bold text-gold/80" : "text-muted-foreground/60"}`}
                  >
                    {c.frame + 1}
                  </span>
                  <span className="w-12 shrink-0 text-center font-mono text-[9px] font-bold tabular-nums text-teal">
                    {c.exposure}s
                  </span>
                  <span className="flex w-14 shrink-0 justify-center">
                    <span
                      className="size-2.5 rounded-sm"
                      style={{
                        background: KIND_COLORS[c.kind],
                        border: c.kind === "blank" ? "1px solid oklch(0.35 0.01 260)" : undefined,
                      }}
                      aria-label={c.kind}
                    />
                  </span>
                  <input
                    value={c.label}
                    onChange={(e) =>
                      updateXSheetCell(sceneId, shotId, sheetId, c.frame, { label: e.target.value })
                    }
                    placeholder="—"
                    className="min-w-0 flex-1 rounded bg-transparent px-1 py-0.5 text-[10px] outline-none placeholder:text-muted-foreground/25 focus:bg-surface"
                  />
                  <input
                    value={c.dialogue}
                    onChange={(e) =>
                      updateXSheetCell(sceneId, shotId, sheetId, c.frame, {
                        dialogue: e.target.value,
                      })
                    }
                    placeholder="—"
                    className="min-w-0 flex-1 rounded bg-transparent px-1 py-0.5 text-[10px] outline-none placeholder:text-muted-foreground/25 focus:bg-surface"
                  />
                  <input
                    value={c.cameraNote}
                    onChange={(e) =>
                      updateXSheetCell(sceneId, shotId, sheetId, c.frame, {
                        cameraNote: e.target.value,
                      })
                    }
                    placeholder="—"
                    className="hidden min-w-0 flex-1 rounded bg-transparent px-1 py-0.5 text-[10px] outline-none placeholder:text-muted-foreground/25 focus:bg-surface sm:block"
                  />
                </div>
              );
            })}
          </div>
          {cells.length === 0 && (
            <p className="py-6 text-center text-[11px] text-muted-foreground">
              No frames yet — add {fps} frames to start the exposure sheet.
            </p>
          )}
        </div>
      </div>

      {/* ── Selection footer ── */}
      <div className="flex items-center justify-between border-t border-border/40 px-3 py-1.5">
        <span className="text-[9px] text-muted-foreground">
          {selection
            ? `Selected F${selection.start + 1}–F${selection.end + 1} (${selection.end - selection.start + 1} frames)`
            : "Drag across frames to select a range"}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPlayheadFrame((f) => Math.max(0, f - 1))}
            className="rounded p-1 text-muted-foreground hover:text-foreground"
            aria-label="Previous frame"
          >
            <Minus className="size-3" />
          </button>
          <span className="w-12 text-center font-mono text-[10px] tabular-nums text-foreground/70">
            F{playheadFrame + 1}
          </span>
          <button
            type="button"
            onClick={() => setPlayheadFrame((f) => Math.min(totalFrames - 1, f + 1))}
            className="rounded p-1 text-muted-foreground hover:text-foreground"
            aria-label="Next frame"
          >
            <Plus className="size-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
