/**
 * Dispatcher for S066–S250.
 *
 * These ids were naming rows only. Each one now runs a real computation over
 * the open project (timeline/keyframe data, stored render state or the project's
 * simulation settings) and is reported as "partial": the maths is real and reads
 * live project data, but these groups do not have a dedicated panel yet.
 */
import type { AnimProject } from "../animation-studio/types";
import { buildAnimCtx } from "./context";
import { CAMERA_RUNNERS } from "./camera";
import { PROC_RUNNERS } from "./proc";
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
  return RIG_CONTROLS[id] || TIMELINE_CONTROLS[id] ? "done" : "partial";
}

const NOTE: Record<string, string> = {
  rig: "Real FK, limit, constraint and influence maths on the open character's rig; Apply writes the operation back into the stored rig bones, limits, constraints, weights, locks or face channels.",
  timeline:
    "Real keyframe, clip and deformation maths on the open project; Apply writes the operation back into the stored keys, layers, clips, x-sheet cells, motion path, pose library or 3D vertices; no dedicated timeline panel yet.",
  camera:
    "Real optics, lighting and render-state maths on the stored settings; no dedicated camera panel yet.",
  proc: "Real deterministic solver steps on the project's simulation settings; previsualisation only, no GPU solver.",
};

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
  /** Rig ids write their operation back into the character rig. */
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
    const rigApply = rig !== undefined && hasRig(project);
    const timelineApply = timeline !== undefined && hasTimeline(project);
    const intent = rigApply ? rig.intent : timelineApply ? timeline!.intent : null;
    return {
      ok: true,
      summary: intent ? `${summary} Apply: ${intent}.` : summary,
      note: NOTE[familyOf(id)],
      ...(rigApply
        ? { apply: (target: AnimProject) => void applyRigControl(id, target) }
        : timelineApply
          ? { apply: (target: AnimProject) => void applyTimelineControl(id, target) }
          : {}),
    };
  } catch (error) {
    return {
      ok: false,
      summary: `${id} could not run: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
