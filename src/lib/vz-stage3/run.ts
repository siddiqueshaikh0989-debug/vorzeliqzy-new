/**
 * Batch 3 runner. Stage 1 (S501–S525) reuses the batch-2 rig dispatcher,
 * which owns the shared rig engines (FK/IK, weights, constraints, export,
 * blueprints), so there is no second rigging implementation.
 */
import type { AnimProject } from "../animation-studio/types";
import { runStage2 } from "../vz-stage2/run";
import { hasTimelineFeature, runTimelineFeature } from "./timeline";
import { hasShapeRow } from "../vz-shapekey/rows";
import { hasAudioRow, runAudioRow } from "../vz-audio/rows";
import { hasSkinRow, runSkinRow } from "../vz-skin/rows";
import { hasMocapRow, runMocapRow } from "../vz-mocap/rows";
import { hasOverlayRow, runOverlayRow } from "../vz-overlay/rows";
import type { Stage2Result } from "../vz-stage2/run";

export interface Stage3Options {
  text?: string | undefined;
  character?: string | undefined;
}

export const STAGE3_RANGE: [number, number] = [501, 625];
export const TIMELINE_RANGE: [number, number] = [626, 750];

export function hasStage3(id: string): boolean {
  /* Group K viewport-overlay and profiler rows own their ids. */
  if (hasOverlayRow(id)) return true;
  /* Group D skinned-mesh rows own their ids. */
  if (hasSkinRow(id)) return true;
  /* Group J motion-capture rows own their ids. */
  if (hasMocapRow(id)) return true;
  /* Group E rows run through the vector shape-key engine in ./rows. */
  if (hasShapeRow(id)) return true;
  /* Group G audio rows own their ids across the batch-2/3 ranges. */
  if (hasAudioRow(id)) return true;
  const number = Number(id.slice(1));
  return (number >= STAGE3_RANGE[0] && number <= STAGE3_RANGE[1]) || hasTimelineFeature(id);
}

export function runStage3(
  id: string,
  project: AnimProject,
  opts: Stage3Options = {},
): Stage2Result | null {
  if (!hasStage3(id)) return null;
  /* Group K — viewport overlays, sub-frame sampling and the CPU profiler. */
  if (hasOverlayRow(id)) {
    const overlay = runOverlayRow(id, project, opts.text, opts.character);
    if (overlay) {
      return {
        summary: overlay.summary,
        details: overlay.details,
        ...(overlay.apply ? { apply: overlay.apply } : {}),
        ...(overlay.note ? { note: overlay.note } : {}),
      };
    }
  }
  /* Group J — capture import, cleanup, mapping and retargeting. */
  if (hasMocapRow(id)) {
    const mocap = runMocapRow(id, project, opts.text, opts.character);
    if (mocap) {
      return {
        summary: mocap.summary,
        details: mocap.details,
        ...(mocap.apply ? { apply: mocap.apply } : {}),
        ...(mocap.note ? { note: mocap.note } : {}),
      };
    }
  }
  /* Group D — mesh deformer and vertex-weight rows. */
  if (hasSkinRow(id)) {
    const skin = runSkinRow(id, project, opts.text, opts.character);
    if (skin) {
      return {
        summary: skin.summary,
        details: skin.details,
        ...(skin.apply ? { apply: skin.apply } : {}),
        ...(skin.note ? { note: skin.note } : {}),
      };
    }
  }
  if (hasAudioRow(id)) {
    const audio = runAudioRow(id, project);
    if (audio) {
      return {
        summary: audio.summary,
        details: audio.details.map((value) => ({ label: "Audio", value })),
        ...(audio.apply ? { apply: audio.apply } : {}),
        ...(audio.note ? { note: audio.note } : {}),
      };
    }
  }
  const number = Number(id.slice(1));
  if (number >= TIMELINE_RANGE[0]) return runTimelineFeature(id, project, opts);
  return runStage2(id, project, opts);
}
