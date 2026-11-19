/**
 * Dispatcher for S066–S250.
 *
 * Each id runs a real computation over the open project and offers an Apply
 * that writes the operation back into the stored project — see `RIG_CONTROLS`,
 * `TIMELINE_CONTROLS`, `PROC_CONTROLS` and `CAMERA_CONTROLS`.
 */
import type { AnimProject } from "../animation-studio/types";
import { buildAnimCtx } from "./context";
import { CAMERA_RUNNERS } from "./camera";
import { CAMERA_CONTROLS, applyCameraControl } from "./camera-apply";
import { PROC_RUNNERS } from "./proc";
import { PROC_CONTROLS, applyProcControl } from "./proc-apply";
import { RIG_RUNNERS } from "./rig";
import { RIG_CONTROLS, applyRigControl, hasRig } from "./rig-apply";
import { TIMELINE_RUNNERS } from "./timeline";
import { TIMELINE_CONTROLS, applyTimelineControl, hasTimeline } from "./timeline-apply";

const ALL: Record<string, (ctx: ReturnType<typeof buildAnimCtx>) => string> = {
  ...RIG_RUNNERS,
  ...TIMELINE_RUNNERS,
  ...CAMERA_RUNNERS,
  ...PROC_RUNNERS,
};

export const VZ_ANIM_FEATURES = Object.keys(ALL).sort();

export const VZ_ANIM_IDS = new Set(VZ_ANIM_FEATURES);

export function vzAnimStatus(id: string): "partial" | "done" | undefined {
  if (!VZ_ANIM_IDS.has(id)) return undefined;
  return RIG_CONTROLS[id] || TIMELINE_CONTROLS[id] || PROC_CONTROLS[id] || CAMERA_CONTROLS[id]
    ? "done"
    : "partial";
}

const NOTE: Record<string, string> = {
  rig: "Real FK, limit, constraint and influence maths on the open character's rig; Apply writes the operation back into the stored rig bones, limits, constraints, weights, locks or face channels.",
  timeline:
    "Real keyframe, clip and deformation maths on the open project; Apply writes the operation back into the stored keys, layers, clips, x-sheet cells, motion path, pose library or 3D vertices; no dedicated timeline panel yet.",
  camera:
    "Real optics, lighting and shading maths on the stored settings; Apply writes the operation into the shot's camera path, lens, guides, lighting (with light linking), the shading graph or the render state that the CPU preview reads. No dedicated camera panel yet.",
  proc: "Real deterministic CPU solver steps on the project's simulation settings; Apply stores the solved parameters, cached frames, per-shot effects or generated cycles back into the project. Previsualisation only, no GPU solver.",
};

/**
 * Honest per-row notes for the ids that stay partial inside an apply family.
 * These five catalogue rows name a live runtime or an import pipeline that this
 * build does not have, so no data-level Apply is offered for them.
 */
const ID_NOTE: Record<string, string> = {
  S085: "Frame-by-frame raster/vector drawing is the drawing canvas: per-frame raster cels plus the pure pixel/brush engine. Rasterising strokes needs that canvas, so the dispatcher measures the stored cels and shapes and offers no Apply.",
  S093: "A zero-latency viewport preview is a UI runtime (canvas paint loop over the open stage); it is not project data, so this row keeps partial and this dispatcher only reports what the viewport would draw at frame 0.",
  S094: "Non-destructive animation layers are already how the studio stores motion: keyframes override the base transform, `lockedProps` guards individual channels and undo snapshots precede every commit. There is no second layer-compositing runtime to write into, so the row keeps partial instead of claiming a clean-up.",
  S108: "Importing MoCap files needs a file picker plus a maintained BVH/FBX parser; this build reads no external capture files (and does not hand-roll FBX), so the row keeps partial and the dispatcher only reports the tracks already in the project.",
  S130: "The master workspace is the panel layout that arranges the timeline, deformation and simulation tools; it is UI state rather than project data, so the row keeps partial and the dispatcher reports the stored scene, layers and keys the workspace opens on.",
};

/** Honest note for a specific anim id, when the family note would mislead. */
export const vzAnimNote = (id: string): string | undefined => ID_NOTE[id];

const familyOf = (id: string) =>
  RIG_RUNNERS[id]
    ? "rig"
    : TIMELINE_RUNNERS[id]
      ? "timeline"
      : CAMERA_RUNNERS[id]
        ? "camera"
        : "proc";

export interface AnimRun {
  ok: boolean;
  summary: string;
  note?: string | undefined;
  /** Apply writes the operation back into the stored project. */
  apply?: ((project: AnimProject) => void) | undefined;
}

export function runVzAnim(id: string, project: AnimProject): AnimRun | null {
  const runner = ALL[id];
  if (!runner) return null;
  try {
    const ctx = buildAnimCtx(project);
    const summary = runner(ctx);
    const rig = RIG_CONTROLS[id];
    const timeline = TIMELINE_CONTROLS[id];
    const proc = PROC_CONTROLS[id];
    const camera = CAMERA_CONTROLS[id];
    const rigApply = rig !== undefined && hasRig(project);
    const timelineApply = timeline !== undefined && hasTimeline(project);
    const procApply = proc !== undefined;
    const cameraApply = camera !== undefined;
    const intent = rigApply
      ? rig.intent
      : timelineApply
        ? timeline!.intent
        : procApply
          ? proc!.intent
          : cameraApply
            ? camera!.intent
            : null;
    return {
      ok: true,
      summary: intent ? `${summary} Apply: ${intent}.` : summary,
      note: ID_NOTE[id] ?? NOTE[familyOf(id)],
      ...(rigApply
        ? { apply: (target: AnimProject) => void applyRigControl(id, target) }
        : timelineApply
          ? { apply: (target: AnimProject) => void applyTimelineControl(id, target) }
          : procApply
            ? { apply: (target: AnimProject) => void applyProcControl(id, target) }
            : cameraApply
              ? { apply: (target: AnimProject) => void applyCameraControl(id, target) }
              : {}),
    };
  } catch (error) {
    return {
      ok: false,
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
