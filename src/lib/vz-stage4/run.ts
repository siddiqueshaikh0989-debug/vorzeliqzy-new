/**
 * Batch 4 runner. Stage 1 (S751–S775) is the 2D drawing/animation engine and
 * stage 2 (S776–S800) the 3D modeling engine; later batch-4 stages register
 * their own engines here as they land.
 */
import type { AnimProject } from "../animation-studio/types";
import { hasDrawingFeature, runDrawingFeature } from "./drawing";
import type { DrawingOptions } from "./drawing";
import { hasModelingFeature, runModelingFeature } from "./modeling";
import { hasSkinRow, runSkinRow } from "../vz-skin/rows";
import { hasOverlayRow, runOverlayRow } from "../vz-overlay/rows";
import type { Stage1Result } from "../vz-stage1/run";

export const STAGE4A_RANGE: [number, number] = [751, 775];
export const STAGE4B_RANGE: [number, number] = [776, 800];

export function hasStage4(id: string): boolean {
  /* Group K viewport-overlay rows own their ids across the batch-4 range. */
  if (hasOverlayRow(id)) return true;
  if (hasSkinRow(id)) return true;
  return hasDrawingFeature(id) || hasModelingFeature(id);
}

export function runStage4(id: string, project: AnimProject, opts: DrawingOptions = {}): Stage1Result | null {
  if (!hasStage4(id)) return null;
  /* Group K — viewport overlays, sub-frame sampling and the CPU profiler. */
  if (hasOverlayRow(id)) {
    const overlay = runOverlayRow(id, project, opts.text, opts.character);
    if (overlay) return overlay;
  }
  /* Group D — mesh editing, boolean and projection rows own their ids. */
  if (hasSkinRow(id)) {
    const skin = runSkinRow(id, project, opts.text, opts.character);
    if (skin) return skin;
  }
  return hasDrawingFeature(id) ? runDrawingFeature(id, project, opts) : runModelingFeature(id, project, opts);
}
