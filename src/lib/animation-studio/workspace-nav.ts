/**
 * Vorzeliqzy Animation Studio — workspace navigation helpers.
 * ──────────────────────────────────────────────────────────────
 * Pure functions over the EXISTING project → scenes → shots ordering
 * (no second ordering model, no stores, no project mutations). Callers
 * apply a returned target to the shell's existing selection state — so
 * navigation itself never creates undo history or triggers autosave.
 *
 * Every function returns `null` at a safe boundary (first/last) or when
 * the project/selection is unusable — no undefined selections, no throws.
 */

import type { AnimProject } from "@/lib/animation-studio/types";

export interface NavTarget {
  sceneId: string;
  shotId: string;
}

/**
 * Resolve a valid target for an id pair: exact pair → scene's first shot →
 * null. This is the selection-safety rule used whenever ids may be stale
 * (deleted shot/scene, malformed legacy state).
 */
export function resolveSelection(
  project: AnimProject | null | undefined,
  sceneId: string | null,
  shotId: string | null,
): NavTarget | null {
  if (!project) return null;
  const scene = project.scenes.find((s) => s.id === sceneId) ?? null;
  if (!scene) return null;
  const shot = scene.shots.find((sh) => sh.id === shotId) ?? null;
  if (shot) return { sceneId: scene.id, shotId: shot.id };
  return scene.shots[0] ? { sceneId: scene.id, shotId: scene.shots[0].id } : null;
}

/** Previous shot in scene order, walking back into earlier scenes. */
export function prevShotTarget(
  project: AnimProject | null | undefined,
  sceneId: string | null,
  shotId: string | null,
): NavTarget | null {
  if (!project) return null;
  const si = project.scenes.findIndex((s) => s.id === sceneId);
  if (si < 0) return null;
  const scene = project.scenes[si]!;
  const hi = scene.shots.findIndex((sh) => sh.id === shotId);
  if (hi > 0) return { sceneId: scene.id, shotId: scene.shots[hi - 1]!.id };
  // First shot of this scene → last shot of the nearest earlier scene.
  for (let i = si - 1; i >= 0; i--) {
    const s = project.scenes[i]!;
    const last = s.shots[s.shots.length - 1];
    if (last) return { sceneId: s.id, shotId: last.id };
  }
  return null; // boundary: first shot of the first scene
}

/** Next shot in scene order, walking forward into later scenes. */
export function nextShotTarget(
  project: AnimProject | null | undefined,
  sceneId: string | null,
  shotId: string | null,
): NavTarget | null {
  if (!project) return null;
  const si = project.scenes.findIndex((s) => s.id === sceneId);
  if (si < 0) return null;
  const scene = project.scenes[si]!;
  const hi = scene.shots.findIndex((sh) => sh.id === shotId);
  if (hi >= 0 && hi < scene.shots.length - 1) {
    return { sceneId: scene.id, shotId: scene.shots[hi + 1]!.id };
  }
  for (let i = si + 1; i < project.scenes.length; i++) {
    const s = project.scenes[i]!;
    if (s.shots[0]) return { sceneId: s.id, shotId: s.shots[0].id };
  }
  return null; // boundary: last shot of the last scene
}

/** Previous scene that actually has shots (keeps navigation usable). */
export function prevSceneTarget(
  project: AnimProject | null | undefined,
  sceneId: string | null,
): NavTarget | null {
  if (!project) return null;
  const si = project.scenes.findIndex((s) => s.id === sceneId);
  for (let i = (si < 0 ? 0 : si) - 1; i >= 0; i--) {
    const s = project.scenes[i]!;
    if (s.shots[0]) return { sceneId: s.id, shotId: s.shots[0].id };
  }
  return null;
}

/** Next scene that actually has shots. */
export function nextSceneTarget(
  project: AnimProject | null | undefined,
  sceneId: string | null,
): NavTarget | null {
  if (!project) return null;
  const si = project.scenes.findIndex((s) => s.id === sceneId);
  for (let i = si + 1; i < project.scenes.length; i++) {
    const s = project.scenes[i]!;
    if (s.shots[0]) return { sceneId: s.id, shotId: s.shots[0].id };
  }
  return null;
}

/**
 * True when a keyboard event's target is a text-entry control — global
 * shortcuts must never fire while the user is typing. Exported so the
 * guard behavior is assertable and shared by every shell listener.
 */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable === true
  );
}

/**
 * Production workflow: the first shot (in episode order) whose status is not
 * "complete" — the honest "what still needs work" jump. Uses the existing
 * production-status model; scenes marked complete at scene level are not
 * consulted (shot statuses are the source of truth for shot work).
 */
export function nextUnfinishedShotTarget(
  project: AnimProject | null | undefined,
): NavTarget | null {
  if (!project) return null;
  for (const s of project.scenes) {
    for (const sh of s.shots) {
      if (sh.status !== "complete") return { sceneId: s.id, shotId: sh.id };
    }
  }
  return null;
}
