/**
 * Persist batch-3 results into the project that produced them.
 * A rendered frame or a processed audio file becomes a real project asset, so
 * it survives closing and reopening the project.
 */
import { getAnimProject, saveAnimProject } from "../animation-studio/store";
import type { AnimAsset } from "../animation-studio/types";

export interface SaveResultInput {
  projectId: string;
  name: string;
  kind: "background" | "audio";
  data: string;
  featureId: string;
  duration?: number;
}

export const MAX_SAVED_BYTES = 4 * 1024 * 1024;

/**
 * Fired after a result is written into a project, so other screens showing
 * that project (the studio's asset panel and scene list) can re-read it
 * instead of rendering stale data until a reload.
 */
export const PROJECT_UPDATED_EVENT = "vz:project-updated";

export function saveResultAsset(input: SaveResultInput): { ok: true; assetId: string } | { ok: false; reason: string } {
  const project = getAnimProject(input.projectId);
  if (!project) return { ok: false, reason: "That project is no longer available" };
  if (input.data.length > MAX_SAVED_BYTES) {
    return { ok: false, reason: `Result is ${Math.round(input.data.length / 1024)} KB — over the 4 MB asset limit` };
  }
  const asset: AnimAsset = {
    id: `vz3_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind: input.kind,
    name: input.name,
    data: input.data,
    ...(input.duration !== undefined ? { duration: input.duration } : {}),
    tags: ["vz-batch3", input.featureId],
    createdAt: Date.now(),
  };
  const updated = { ...project, assets: [...project.assets, asset] };
  saveAnimProject(updated);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROJECT_UPDATED_EVENT, { detail: { projectId: input.projectId } }));
  }
  return { ok: true, assetId: asset.id };
}

export function countSavedFor(projectId: string, featureId: string): number {
  const project = getAnimProject(projectId);
  if (!project) return 0;
  return project.assets.filter((a) => a.tags.includes("vz-batch3") && a.tags.includes(featureId)).length;
}
