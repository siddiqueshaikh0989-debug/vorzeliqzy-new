/**
 * S1051–S1100 dispatcher: preview on a clone, apply on the live project.
 */
import type { AnimProject } from "../animation-studio/types";
import { model3dScene } from "../animation-studio/model3d";
import { sculptOutcome, SCULPT_IDS, type SculptOptions } from "./engine";

export interface SculptResult {
  summary: string;
  details: Array<{ label: string; value: string }>;
  apply?: ((project: AnimProject) => void) | undefined;
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

const num = (text: string | undefined, key: string, fallback: number) => {
  const match = new RegExp(`${key}\\s*[:=]?\\s*(-?\\d+(?:\\.\\d+)?)`, "i").exec(text ?? "");
  const value = match ? Number(match[1]) : NaN;
  return Number.isFinite(value) ? value : fallback;
};

const objectName = (text: string | undefined): string | undefined => {
  const match = /object\s*[:=]?\s*"?([\w .-]+?)"?$/im.exec(text ?? "");
  return match ? match[1]!.trim() : undefined;
};

export function sculptOptions(text: string | undefined, radius = 1.4): SculptOptions {
  return {
    object: objectName(text),
    radius: clamp(num(text, "radius", radius), 0.05, 50),
    strength: clamp(num(text, "strength", 0.35), 0.01, 1),
    iterations: Math.round(clamp(num(text, "iterations", 2), 1, 12)),
    frequency: clamp(num(text, "freq", 4), 0.25, 40),
  };
}

const clone = (project: AnimProject): AnimProject =>
  JSON.parse(JSON.stringify(project)) as AnimProject;

export function runSculptId(
  id: string,
  project: AnimProject,
  opts: { text?: string } = {},
): SculptResult | null {
  if (!SCULPT_IDS.includes(id)) return null;
  const options = sculptOptions(opts.text);
  model3dScene(project as never);
  const preview = clone(project);
  const outcome = sculptOutcome(id, preview as never, options);
  if (!outcome) {
    return {
      summary: "Add a mesh object in the 3D workspace before sculpting.",
      details: [{ label: "Meshes", value: "0" }],
    };
  }
  const changedGeometry =
    outcome.verticesAfter !== outcome.verticesBefore ||
    outcome.trianglesAfter !== outcome.trianglesBefore;
  return {
    summary: `${outcome.tool} on “${outcome.object}”: ${outcome.detail}.`,
    details: [
      { label: "Object", value: outcome.object },
      { label: "Vertices", value: `${outcome.verticesBefore} → ${outcome.verticesAfter}` },
      { label: "Triangles", value: `${outcome.trianglesBefore} → ${outcome.trianglesAfter}` },
      {
        label: "Result",
        value: changedGeometry
          ? "topology changed and was measured"
          : "vertex data changed and was measured",
      },
    ],
    apply: (target) => {
      const live = clone(target);
      if (sculptOutcome(id, live as never, options)) {
        const scene = (live as unknown as { models3d: unknown }).models3d;
        (target as unknown as { models3d: unknown }).models3d = scene;
      }
    },
  };
}

export { SCULPT_IDS };
