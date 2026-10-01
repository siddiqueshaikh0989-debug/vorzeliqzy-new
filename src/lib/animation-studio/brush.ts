/**
 * Vorzeliqzy Animation Studio — Brush Settings & Presets
 * ──────────────────────────────────────────────────────
 * Batch 1 (#4/#5): shared brush-engine state and custom preset library.
 * Persists through the existing usePersistedState architecture (vz_ keys),
 * exactly like other tool preferences. No new storage system.
 */

import { useCallback, useMemo } from "react";
import type { BrushPreset } from "./types";
import { DEFAULT_BRUSH_PRESETS } from "./types";
import { usePersistedState } from "@/lib/persist";

const PRESETS_KEY = "vz_anim_brush_presets";
const BRUSH_KEY = "vz_anim_brush";

/** Current brush-engine settings (per user, not per project). */
export interface BrushSettings {
  size: number;
  opacity: number;
  softness: number;
  spacing: number;
  color: string;
  pressure: boolean;
  stabilization: number;
}

export const DEFAULT_BRUSH: BrushSettings = {
  size: 6,
  opacity: 100,
  softness: 0,
  spacing: 10,
  color: "oklch(0.96 0.005 250)",
  pressure: true,
  stabilization: 45,
};

/**
 * Batch 6 — the ONE pressure→radius mapping used by the raster stamp funnel
 * (single source; component reads this, never re-derives it). Real
 * PointerEvent.pressure only: `pressure` is the raw e.pressure value 0..1,
 * `pressureOn` is the brush's pressure switch. When pressure is unavailable
 * (mouse reports 0) callers pass `null` and get the full-size round brush —
 * the pre-existing normal mouse behavior, unchanged.
 */
export function pressureRadius(size: number, pressure: number | null, pressureOn: boolean): number {
  const half = Math.max(0.5, size) / 2;
  if (!pressureOn || pressure == null) return half;
  const p = Math.min(1, Math.max(0, pressure));
  return Math.max(0.25, half * (0.35 + 0.65 * p));
}

export function useBrushStore() {
  const [presets, setPresets] = usePersistedState<BrushPreset[]>(
    PRESETS_KEY,
    DEFAULT_BRUSH_PRESETS,
  );
  const [brush, setBrush] = usePersistedState<BrushSettings>(BRUSH_KEY, DEFAULT_BRUSH);

  const savePreset = useCallback(
    (name: string, from: BrushSettings) => {
      const id = `bp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      setPresets((list) => [
        ...list,
        {
          id,
          name: name.trim() || `Brush ${list.length + 1}`,
          size: from.size,
          opacity: from.opacity,
          softness: from.softness,
          spacing: from.spacing,
          color: from.color,
          pressure: from.pressure,
        },
      ]);
      return id;
    },
    [setPresets],
  );

  const renamePreset = useCallback(
    (id: string, name: string) => {
      setPresets((list) =>
        list.map((p) => (p.id === id && !p.builtin ? { ...p, name: name.trim() || p.name } : p)),
      );
    },
    [setPresets],
  );

  const deletePreset = useCallback(
    (id: string) => {
      setPresets((list) => list.filter((p) => p.id !== id || p.builtin));
    },
    [setPresets],
  );

  const applyPreset = useCallback(
    (preset: BrushPreset) => {
      setBrush((b) => ({
        ...b,
        size: preset.size,
        opacity: preset.opacity,
        softness: preset.softness,
        spacing: preset.spacing,
        color: preset.color,
        pressure: preset.pressure,
      }));
    },
    [setBrush],
  );

  const sortedPresets = useMemo(() => presets ?? DEFAULT_BRUSH_PRESETS, [presets]);

  return {
    brush,
    setBrush,
    presets: sortedPresets,
    savePreset,
    renamePreset,
    deletePreset,
    applyPreset,
  };
}

export type BrushStore = ReturnType<typeof useBrushStore>;
