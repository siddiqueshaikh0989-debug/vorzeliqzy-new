/**
 * Batch 3 runner. Stage 1 (S501–S525) reuses the batch-2 rig dispatcher,
 * which owns the shared rig engines (FK/IK, weights, constraints, export,
 * blueprints), so there is no second rigging implementation.
 */
import type { AnimProject } from "../animation-studio/types";
import { runStage2 } from "../vz-stage2/run";
import type { Stage2Result } from "../vz-stage2/run";

export interface Stage3Options {
  text?: string | undefined;
  character?: string | undefined;
}

export const STAGE3_RANGE: [number, number] = [501, 525];

export function hasStage3(id: string): boolean {
  const number = Number(id.slice(1));
  return number >= STAGE3_RANGE[0] && number <= STAGE3_RANGE[1];
}

export function runStage3(id: string, project: AnimProject, opts: Stage3Options = {}): Stage2Result | null {
  if (!hasStage3(id)) return null;
  return runStage2(id, project, opts);
}
