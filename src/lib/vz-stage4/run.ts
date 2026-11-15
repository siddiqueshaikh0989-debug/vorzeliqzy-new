/**
 * Batch 4 runner. Stage 1 (S751–S775) is the 2D drawing/animation engine;
 * later batch-4 stages register their own engines here as they land.
 */
import type { AnimProject } from "../animation-studio/types";
import { hasDrawingFeature, runDrawingFeature } from "./drawing";
import type { DrawingOptions } from "./drawing";
import type { Stage1Result } from "../vz-stage1/run";

export const STAGE4A_RANGE: [number, number] = [751, 775];

export function hasStage4(id: string): boolean {
  return hasDrawingFeature(id);
}

export function runStage4(id: string, project: AnimProject, opts: DrawingOptions = {}): Stage1Result | null {
  if (!hasStage4(id)) return null;
  return runDrawingFeature(id, project, opts);
}
