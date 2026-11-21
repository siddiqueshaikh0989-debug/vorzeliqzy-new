/**
 * Vorzeliqzy Animation Studio — Context Provider
 * ──────────────────────────────────────────────
 * Dedicated animation-production state: projects, scenes/shots, characters,
 * poses, assets, X-sheets, camera paths, audio cues, generation jobs.
 * Includes undo/redo, debounced autosave, and honest AI job lifecycle.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AnimProjectMeta } from "./types";
import { applyBoneEdit } from "./rig";
import {
  clampKeyTime,
  defaultRigState,
  defaultFace,
  transcriptToMouthCues,
  type MouthCue,
  type CharacterRigState,
  type CharKeyframe,
} from "./types";
import {
  cloneLayer,
  cloneShot,
  defaultScene,
  defaultShot,
  defaultShotNotes,
  defaultStage,
  defaultStageLayer,
  defaultXSheet,
  defaultGuides,
  sceneDuration,
  type LayerKind,
  type LayerProp,
  type LayerKeyframe,
  type StageLayer,
  type AnimProject,
  type AnimScene,
  type AnimShot,
  type AnimCharacter,
  type AnimPose,
  type AnimAsset,
  type AnimAudioCue,
  type CharAnimTrack,
  type ShotPreset,
  type XSheet,
  type XSheetCell,
  type StoryBibleEntry,
  lockedBibleSubjects,
  type CameraPath,
  type PerspectiveGuides,
  type MultiplaneLayer,
  type LensSettings,
  type BlockedItem,
  type ProductionNote,
  type AnimTurnaroundJob,
  type AnimPaletteJob,
  type AnimVectorizerJob,
  type AnimLipsyncJob,
  type AnimStoryboardGeneration,
  type ShotStage,
  type DrawingDoc,
  type VecShape,
  type VecShapeSpec,
  type VecShapeUpdates,
  type MotionPath,
  type IKChain,
  type RigBone,
  type RigPoseData,
  type RigPresetKind,
  type FaceControls,
  type CharacterTemplate,
  type ShotTransition,
  type EnvPreset,
} from "./types";
import {
  createAnimProject,
  getAnimProject,
  saveAnimProject,
  getAllAnimProjects,
  deleteAnimProject,
  migrateProject,
  parseProjectBundle,
} from "./store";
import { getAIStatus } from "./ai-availability";
import { buildPresetRig } from "./rig-presets";
import { retargetRigPose } from "./retarget";

/* ─── Helpers ─── */

function uid(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/* ─── Context Interface ─── */

export type SaveStatus = "saved" | "saving" | "dirty" | "error";

interface AnimStudioContextValue {
  // Project lifecycle
  projects: AnimProjectMeta[];
  project: AnimProject | null;
  createProject: (name: string, fps?: number, aspect?: "16:9" | "9:16" | "1:1") => void;
  openProject: (id: string) => void;
  closeProject: () => void;
  deleteProject: (id: string) => void;
  /** Final completion (AF-209): register a parsed backup bundle as a NEW project. */
  importProject: (json: string) => boolean;
  renameProject: (id: string, name: string) => void;
  saveNow: () => void;
  saveStatus: SaveStatus;
  lastSavedAt: number | null;

  // Script
  setScript: (text: string) => void;

  // Scenes & shots
  addScene: () => void;
  /** Production speed (section F): full-scene duplicate via cloneShot deep copy. */
  duplicateScene: (sceneId: string) => void;
  removeScene: (sceneId: string) => void;
  /** Section H — lockable Story Bible CRUD (all through the commit funnel). */
  addBibleEntry: (entry: {
    category: StoryBibleEntry["category"];
    subject: string;
    fact: string;
  }) => void;
  updateBibleEntry: (
    id: string,
    updates: Partial<Pick<StoryBibleEntry, "subject" | "fact">>,
  ) => void;
  removeBibleEntry: (id: string) => void;
  setBibleEntryLocked: (id: string, locked: boolean) => void;
  /** Section H: locked subjects gate edits in AI/production flows. */
  bibleLockedSubjects: Set<string>;
  /** Reusable shot setups (production speed), newest last. */
  shotPresets: ShotPreset[];
  renameScene: (sceneId: string, name: string) => void;
  updateScene: (sceneId: string, updates: Partial<AnimScene>) => void;
  /* ── Production speed + episode workflow (this batch) ── */
  copyShotAnimation: (
    fromSceneId: string,
    fromShotId: string,
    toSceneId: string,
    toShotId: string,
    characterId: string,
    opts?: { withLayerKeys?: boolean; withMotionPath?: boolean },
  ) => boolean;
  saveShotPreset: (name: string, fromSceneId: string, fromShotId: string) => void;
  applyShotPreset: (
    presetId: string,
    sceneId: string,
    shotId: string,
    opts?: { withAnimation?: boolean },
  ) => void;
  removeShotPreset: (presetId: string) => void;
  batchUpdateShots: (
    sceneId: string,
    shotIds: string[],
    updates:
      | Partial<Pick<AnimShot, "status" | "duration" | "framing" | "name">>
      | Array<Partial<Pick<AnimShot, "name">>>,
  ) => void;
  moveScene: (from: number, to: number) => void;
  addShot: (sceneId: string) => void;
  /** Deterministic script → editable storyboard shot drafts (local, no AI; #1) */
  draftStoryboardShots: (script: string) => void;
  removeShot: (sceneId: string, shotId: string) => void;
  updateShot: (sceneId: string, shotId: string, updates: Partial<AnimShot>) => void;
  updateShotStage: (sceneId: string, shotId: string, updates: Partial<ShotStage>) => void;
  /** Reorder a shot within its scene (#1) */
  moveShot: (sceneId: string, from: number, to: number) => void;
  /** Duplicate a shot with fresh ids, inserted after the original (#1) */
  duplicateShot: (sceneId: string, shotId: string) => void;
  /** Duplicate a stage layer with fresh ids, inserted after the original (Drawing chunk AF-200). Returns the clone id. */
  duplicateLayer: (sceneId: string, shotId: string, layerId: string) => string | null;
  /** Split a shot at t seconds into two consecutive shots sharing the stage (#1) */
  splitShot: (sceneId: string, shotId: string, t: number) => void;
  /** Replace a shot's stage with a copy from another shot (reuse camera/scene setups, #9) */
  applyShotTemplate: (
    targetSceneId: string,
    targetShotId: string,
    sourceSceneId: string,
    sourceShotId: string,
  ) => void;

  // Characters & poses
  addCharacter: (c: Omit<AnimCharacter, "id">) => string;
  updateCharacter: (id: string, updates: Partial<AnimCharacter>) => void;
  removeCharacter: (id: string) => void;
  /** Reorder characters on the height chart (Batch 1) */
  moveCharacter: (from: number, to: number) => void;
  addPose: (p: Omit<AnimPose, "id" | "createdAt">) => void;
  updatePose: (id: string, updates: Partial<AnimPose>) => void;
  removePose: (id: string) => void;
  duplicatePose: (id: string) => void;
  /** AF-169: retarget a saved rig pose onto another character's rig (new pose; source untouched). */
  retargetPose: (
    sourcePoseId: string,
    targetCharacterId: string,
  ) => { ok: true; mapped: number; dropped: string[] } | { ok: false; error: string };
  /** AF-169 UI feedback for the last retargeting attempt (null = idle). */
  retargetFeedback: { ok: boolean; message: string } | null;

  // Assets
  addAsset: (a: Omit<AnimAsset, "id" | "createdAt">) => string;
  /** Media bridge: relink an existing asset's data payload (AF-188). */
  updateAsset: (id: string, updates: Partial<Pick<AnimAsset, "data" | "name" | "tags">>) => void;
  removeAsset: (id: string) => void;

  // Audio cues
  addAudioCue: (c: Omit<AnimAudioCue, "id">) => void;
  updateAudioCue: (id: string, updates: Partial<AnimAudioCue>) => void;
  removeAudioCue: (id: string) => void;
  /** Production speed: deep-copy a cue (fresh id, fresh mouthTrack copies). Undoable. */
  duplicateAudioCue: (id: string) => void;

  // X-sheet
  createXSheet: (sceneId: string, shotId: string, name?: string) => string | null;
  updateXSheetCell: (
    sceneId: string,
    shotId: string,
    xsheetId: string,
    frame: number,
    updates: Partial<XSheetCell>,
  ) => void;
  setXSheetExposure: (
    sceneId: string,
    shotId: string,
    xsheetId: string,
    startFrame: number,
    endFrame: number,
    exposure: number,
  ) => void;
  /** AF-186: extend a drawing cel across N frames (copies the source bitmap). */
  holdDrawingFrame: (sceneId: string, shotId: string, sourceFrame: number, count: number) => void;
  addXSheetFrames: (sceneId: string, shotId: string, xsheetId: string, count: number) => void;

  // Stage layers (animation layers with keyframes)
  addStageLayer: (
    sceneId: string,
    shotId: string,
    kind: LayerKind,
    refId?: string | null,
  ) => string | null;
  updateStageLayer: (
    sceneId: string,
    shotId: string,
    layerId: string,
    updates: Partial<StageLayer>,
  ) => void;
  removeStageLayer: (sceneId: string, shotId: string, layerId: string) => void;
  reorderStageLayer: (sceneId: string, shotId: string, layerId: string, dir: -1 | 1) => void;
  addLayerKeyframe: (
    sceneId: string,
    shotId: string,
    layerId: string,
    t: number,
    prop: LayerProp,
    value: number,
  ) => void;
  updateLayerKeyframe: (
    sceneId: string,
    shotId: string,
    layerId: string,
    kfId: string,
    updates: Partial<Omit<LayerKeyframe, "cubic">> & { cubic?: LayerKeyframe["cubic"] | undefined },
  ) => void;
  removeLayerKeyframe: (sceneId: string, shotId: string, layerId: string, kfId: string) => void;

  /* Batch 2: character rig / pose / face / mouth / templates */
  addRigBone: (characterId: string, parentId: string | null) => string | null;
  updateRigBone: (characterId: string, boneId: string, updates: Partial<RigBone>) => void;
  removeRigBone: (characterId: string, boneId: string) => void;
  reParentRigBone: (characterId: string, boneId: string, newParentId: string | null) => void;
  addIKChain: (characterId: string, endBoneId: string, length: number) => string | null;
  updateIKChain: (characterId: string, chainId: string, updates: Partial<IKChain>) => void;
  removeIKChain: (characterId: string, chainId: string) => void;
  updateRigEnabled: (characterId: string, enabled: boolean) => void;
  /** AF-165: generate a full preset rig for a character (single undoable commit). */
  applyRigPreset: (characterId: string, kind: RigPresetKind) => void;
  /** Apply per-bone pose overrides + face to the character's rig. */
  applyRigPose: (characterId: string, pose: RigPoseData) => void;
  setCharacterFace: (characterId: string, face: FaceControls) => void;
  saveExpression: (characterId: string, name: string, face: FaceControls) => void;
  removeExpression: (characterId: string, expressionId: string) => void;
  setMouthCues: (characterId: string, cues: MouthCue[]) => void;
  saveCharacterTemplate: (characterId: string, name: string) => string | null;
  removeCharacterTemplate: (templateId: string) => void;
  /** Create a real character from a stored template snapshot. */
  createCharacterFromTemplate: (templateId: string) => string | null;
  /** Pose-to-pose: upsert the character's keyframe track on the shot. */
  upsertCharKey: (sceneId: string, shotId: string, characterId: string, key: CharKeyframe) => void;
  removeCharKey: (sceneId: string, shotId: string, characterId: string, frame: number) => void;

  /* Batch 1: drawing & path foundation */
  /** Upsert the PNG data-URL for one drawing frame of the shot. */
  setDrawingFrame: (sceneId: string, shotId: string, frame: number, dataUrl: string) => void;
  removeDrawingFrame: (sceneId: string, shotId: string, frame: number) => void;
  /** Reorder a cel: move it from one frame slot to another. */
  moveDrawingFrame: (sceneId: string, shotId: string, from: number, to: number) => void;
  updateDrawingDoc: (sceneId: string, shotId: string, updates: Partial<DrawingDoc>) => void;
  /** Create/extend/delete a vector shape on a layer (Batch 1 #6/#7). */
  addVecShape: (
    sceneId: string,
    shotId: string,
    layerId: string,
    shape: VecShapeSpec,
  ) => string | null;
  /** Batch-update several vector shapes on one layer in a single undoable commit (Drawing chunk AF-182). */
  updateVecShapes: (
    sceneId: string,
    shotId: string,
    layerId: string,
    updates: Array<{ shapeId: string; updates: VecShapeUpdates }>,
  ) => void;
  updateVecShape: (
    sceneId: string,
    shotId: string,
    layerId: string,
    shapeId: string,
    updates: VecShapeUpdates,
  ) => void;
  removeVecShape: (sceneId: string, shotId: string, layerId: string, shapeId: string) => void;
  updateMotionPath: (sceneId: string, shotId: string, updates: Partial<MotionPath>) => void;

  // Camera / guides / multiplane / lens
  updateCameraPath: (sceneId: string, shotId: string, updates: Partial<CameraPath>) => void;
  addCameraKey: (sceneId: string, shotId: string, t: number) => void;
  updateCameraKey: (
    sceneId: string,
    shotId: string,
    keyId: string,
    updates: Partial<CameraPath["keys"][number]>,
  ) => void;
  removeCameraKey: (sceneId: string, shotId: string, keyId: string) => void;
  updateGuides: (sceneId: string, shotId: string, updates: Partial<PerspectiveGuides>) => void;
  addMultiplaneLayer: (sceneId: string, shotId: string, depth: MultiplaneLayer["depth"]) => void;
  updateMultiplaneLayer: (
    sceneId: string,
    shotId: string,
    layerId: string,
    updates: Partial<MultiplaneLayer>,
  ) => void;
  removeMultiplaneLayer: (sceneId: string, shotId: string, layerId: string) => void;
  updateLens: (sceneId: string, shotId: string, updates: Partial<LensSettings>) => void;
  /* Batch 3: multi-camera setups, transitions, focus, environments */
  /** Save the shot's current camera path as a named setup and make it active. */
  saveCameraSetup: (sceneId: string, shotId: string, name: string) => string | null;
  /** Activate a saved setup: its path becomes the live camera path. */
  activateCameraSetup: (sceneId: string, shotId: string, setupId: string) => void;
  removeCameraSetup: (sceneId: string, shotId: string, setupId: string) => void;
  /** Set the transition INTO this shot (basic + advanced kinds). */
  updateTransition: (sceneId: string, shotId: string, updates: Partial<ShotTransition>) => void;
  /** Depth-of-field focus plane over layer depth. */
  updateFocus: (
    sceneId: string,
    shotId: string,
    updates: Partial<{ enabled: boolean; z: number; range: number }>,
  ) => void;
  /** Apply (or clear with null) a generated environment preset on the shot. */
  setShotEnvPreset: (sceneId: string, shotId: string, preset: EnvPreset | null) => void;
  addBlockedItem: (sceneId: string, shotId: string, item: Omit<BlockedItem, "id">) => void;
  updateBlockedItem: (
    sceneId: string,
    shotId: string,
    itemId: string,
    updates: Partial<BlockedItem>,
  ) => void;
  removeBlockedItem: (sceneId: string, shotId: string, itemId: string) => void;

  // Production notes (#13) — project, scene, and shot scopes
  addProjectNote: (text: string, priority: ProductionNote["priority"], t: number | null) => void;
  updateProjectNote: (noteId: string, updates: Partial<ProductionNote>) => void;
  removeProjectNote: (noteId: string) => void;
  addSceneNote: (sceneId: string, text: string, priority: ProductionNote["priority"]) => void;
  updateSceneNote: (sceneId: string, noteId: string, updates: Partial<ProductionNote>) => void;
  removeSceneNote: (sceneId: string, noteId: string) => void;
  addShotNote: (
    sceneId: string,
    shotId: string,
    text: string,
    priority: ProductionNote["priority"],
    t: number | null,
  ) => void;
  updateShotNote: (
    sceneId: string,
    shotId: string,
    noteId: string,
    updates: Partial<ProductionNote>,
  ) => void;
  removeShotNote: (sceneId: string, shotId: string, noteId: string) => void;

  // Undo / redo
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;

  // AI jobs (honest lifecycle)
  requestStoryboardGeneration: (script: string) => void;
  requestTurnaround: (sourceUrl: string, views: string[]) => void;
  requestPaletteExtraction: (characterId: string | null, sourceUrl: string) => void;
  requestVectorization: (sourceUrl: string) => void;
  requestLipsync: (audioAssetId: string | null, transcript: string) => void;

  // AI availability
  aiAvailable: boolean;
  aiText: boolean;
  aiVision: boolean;
  aiAudio: boolean;
  ai3D: boolean;
}

const AnimStudioContext = createContext<AnimStudioContextValue | null>(null);

export function useAnimStudio() {
  const ctx = useContext(AnimStudioContext);
  if (!ctx) throw new Error("useAnimStudio must be used within <AnimStudioProvider>");
  return ctx;
}

/* ─── Deep scene/shot helpers (immutable updates) ─── */

function mutateScene(
  project: AnimProject,
  sceneId: string,
  fn: (s: AnimScene) => AnimScene,
): AnimProject {
  return { ...project, scenes: project.scenes.map((s) => (s.id === sceneId ? fn(clone(s)) : s)) };
}

function mutateShot(
  project: AnimProject,
  sceneId: string,
  shotId: string,
  fn: (sh: AnimShot) => AnimShot,
): AnimProject {
  return mutateScene(project, sceneId, (s) => ({
    ...s,
    shots: s.shots.map((sh) => (sh.id === shotId ? fn(sh) : sh)),
  }));
}

/* ─── Provider ─── */

const UNDO_LIMIT = 50;

export function AnimStudioProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<AnimProjectMeta[]>([]);
  const [project, setProject] = useState<AnimProject | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);

  // Load project index on mount (client-only)
  useEffect(() => {
    setProjects(getAllAnimProjects());
  }, []);

  const commit = useCallback((updater: (p: AnimProject) => AnimProject) => {
    setProject((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      // Push undo snapshot
      setPast((p) =>
        [...p.slice(-UNDO_LIMIT + 1), clone(prev) as unknown as string].slice(-UNDO_LIMIT),
      );
      setFuture([]);
      dirtyRef.current = true;
      setSaveStatus("dirty");
      return next;
    });
  }, []);

  // Debounced autosave (800ms)
  useEffect(() => {
    if (!project || !dirtyRef.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        saveAnimProject(project);
        dirtyRef.current = false;
        setSaveStatus("saved");
        setLastSavedAt(Date.now());
        setProjects((list) => list.map((m) => (m.id === project.meta.id ? project.meta : m)));
      } catch {
        setSaveStatus("error");
      }
    }, 800);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [project]);

  // Periodic recovery autosave every 30s if dirty
  useEffect(() => {
    const interval = setInterval(() => {
      if (project && dirtyRef.current) {
        try {
          saveAnimProject(project);
          dirtyRef.current = false;
          setSaveStatus("saved");
          setLastSavedAt(Date.now());
        } catch {
          /* ignore */
        }
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [project]);

  const saveNow = useCallback(() => {
    if (!project) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try {
      saveAnimProject(project);
      dirtyRef.current = false;
      setSaveStatus("saved");
      setLastSavedAt(Date.now());
    } catch {
      setSaveStatus("error");
    }
  }, [project]);

  /* ─── Project lifecycle ─── */

  const createProject = useCallback(
    (name: string, fps = 24, aspect: "16:9" | "9:16" | "1:1" = "16:9") => {
      const p = createAnimProject(name, fps, aspect);
      p.aiConfigured = getAIStatus().configured;
      saveAnimProject(p);
      setProjects((list) => [p.meta, ...list]);
      setPast([]);
      setFuture([]);
      setProject(p);
    },
    [],
  );

  const openProject = useCallback((id: string) => {
    const p = getAnimProject(id);
    if (!p) return;
    p.aiConfigured = getAIStatus().configured;
    setPast([]);
    setFuture([]);
    setProject(p);
  }, []);

  const closeProject = useCallback(() => {
    saveNow();
    setProject(null);
  }, [saveNow]);

  /* Final completion (AF-209): backup import. The bundle is validated and
     given a fresh identity in parseProjectBundle, then flows through the
     SAME migrateProject repair + index refresh as every other open. Returns
     whether a valid project was registered (false = caller shows honest
     "not a project file" feedback). The imported project is NOT auto-opened —
     the user stays in their current work. */
  const importProject = useCallback((json: string): boolean => {
    const imported = parseProjectBundle(json);
    if (!imported) return false;
    const repaired = migrateProject(imported);
    saveAnimProject(repaired);
    setProjects((list) => [repaired.meta, ...list]);
    return true;
  }, []);

  const deleteProject = useCallback((id: string) => {
    deleteAnimProject(id);
    setProjects((list) => list.filter((m) => m.id !== id));
    setProject((p) => (p?.meta.id === id ? null : p));
  }, []);

  const renameProject = useCallback((id: string, name: string) => {
    setProjects((list) =>
      list.map((m) => (m.id === id ? { ...m, name, updatedAt: Date.now() } : m)),
    );
    setProject((p) => {
      if (!p || p.meta.id !== id) return p;
      const next = { ...p, meta: { ...p.meta, name } };
      saveAnimProject(next);
      return next;
    });
  }, []);

  const setScript = useCallback(
    (text: string) => {
      commit((p) => ({ ...p, script: text }));
    },
    [commit],
  );

  /* ─── Scenes & shots ─── */

  const addScene = useCallback(() => {
    commit((p) => ({ ...p, scenes: [...p.scenes, defaultScene(`Scene ${p.scenes.length + 1}`)] }));
  }, [commit]);

  /**
   * Production speed (section F): duplicate a scene with ALL shots (deep
   * cloneShot per shot), re-identifying shots/frames; one undoable commit.
   */
  const duplicateScene = useCallback(
    (sceneId: string) => {
      commit((p) => {
        const idx = p.scenes.findIndex((s) => s.id === sceneId);
        const original = p.scenes[idx];
        if (idx < 0 || !original) return p;
        const copy: AnimScene = {
          ...original,
          id: `scene_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          name: `${original.name} copy`,
          shots: original.shots.map((sh) =>
            cloneShot(sh, sh.name.endsWith(" copy") ? sh.name : `${sh.name} copy`),
          ),
        };
        const scenes = [...p.scenes];
        scenes.splice(idx + 1, 0, copy);
        return { ...p, scenes };
      });
    },
    [commit],
  );

  const removeScene = useCallback(
    (sceneId: string) => {
      commit((p) => ({ ...p, scenes: p.scenes.filter((s) => s.id !== sceneId) }));
    },
    [commit],
  );

  const renameScene = useCallback(
    (sceneId: string, name: string) => {
      commit((p) => mutateScene(p, sceneId, (s) => ({ ...s, name })));
    },
    [commit],
  );

  const moveScene = useCallback(
    (from: number, to: number) => {
      commit((p) => {
        const scenes = [...p.scenes];
        const moved = scenes[from];
        if (!moved) return p;
        scenes.splice(from, 1);
        scenes.splice(to, 0, moved);
        return { ...p, scenes };
      });
    },
    [commit],
  );

  const addShot = useCallback(
    (sceneId: string) => {
      commit((p) =>
        mutateScene(p, sceneId, (s) => ({
          ...s,
          shots: [...s.shots, defaultShot(`Shot ${s.shots.length + 1}`)],
        })),
      );
    },
    [commit],
  );

  /* Deterministic script → storyboard drafts (#1). Local heuristic: each script
     paragraph becomes one editable shot with action text and an estimated
     duration — real, undoable project data the user can refine. NOT AI; the
     provider path stays separate and inert without a configured backend. */
  const draftStoryboardShots = useCallback(
    (script: string) => {
      const paragraphs = script
        .split(/\n\s*\n|\n/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      if (paragraphs.length === 0) return;
      commit((p) => {
        const firstScene = p.scenes[0];
        if (!firstScene) return p;
        return mutateScene(p, firstScene.id, (sc) => {
          const shots = paragraphs.map((text, i) => {
            const words = text.split(/\s+/).filter(Boolean);
            const est = Math.max(2, Math.min(8, Math.round(words.length / 4)));
            const shot = defaultShot(`Shot ${sc.shots.length + i + 1}`);
            shot.action = text;
            shot.duration = est;
            return shot;
          });
          return { ...sc, shots: [...sc.shots, ...shots] };
        });
      });
    },
    [commit],
  );

  const removeShot = useCallback(
    (sceneId: string, shotId: string) => {
      commit((p) =>
        mutateScene(p, sceneId, (s) => ({ ...s, shots: s.shots.filter((sh) => sh.id !== shotId) })),
      );
    },
    [commit],
  );

  const updateShot = useCallback(
    (sceneId: string, shotId: string, updates: Partial<AnimShot>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const next = { ...sh, ...updates };
          // Onion-skin sync: the stage-level toggle and the drawing onion are one
          // state. `drawing.onion` is the source of truth; this legacy boolean
          // mirrors it so both controls (and stored projects) stay consistent.
          if (updates.onionSkin !== undefined) {
            next.drawing = {
              ...next.drawing,
              onion: { ...next.drawing.onion, enabled: updates.onionSkin },
            };
          }
          return next;
        }),
      );
    },
    [commit],
  );

  const updateShotStage = useCallback(
    (sceneId: string, shotId: string, updates: Partial<ShotStage>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({ ...sh, stage: { ...sh.stage, ...updates } })),
      );
    },
    [commit],
  );

  const moveShot = useCallback(
    (sceneId: string, from: number, to: number) => {
      commit((p) =>
        mutateScene(p, sceneId, (s) => {
          if (from < 0 || to < 0 || from >= s.shots.length || to >= s.shots.length) return s;
          const shots = [...s.shots];
          const moved = shots[from];
          if (!moved) return s;
          shots.splice(from, 1);
          shots.splice(to, 0, moved);
          return { ...s, shots };
        }),
      );
    },
    [commit],
  );

  const duplicateShot = useCallback(
    (sceneId: string, shotId: string) => {
      commit((p) =>
        mutateScene(p, sceneId, (s) => {
          const idx = s.shots.findIndex((sh) => sh.id === shotId);
          const original = s.shots[idx];
          if (idx < 0 || !original) return s;
          const copy = cloneShot(original, `${original.name} copy`);
          const shots = [...s.shots];
          shots.splice(idx + 1, 0, copy);
          return { ...s, shots };
        }),
      );
    },
    [commit],
  );

  const duplicateLayer = useCallback(
    (sceneId: string, shotId: string, layerId: string) => {
      if (!project) return null;
      const original = project.scenes
        .find((sc) => sc.id === sceneId)
        ?.shots.find((sh) => sh.id === shotId)
        ?.layers.find((l) => l.id === layerId);
      if (!original) return null;
      const copy = cloneLayer(original, `${original.name} copy`);
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const idx = sh.layers.findIndex((l) => l.id === layerId);
          if (idx < 0) return sh;
          const layers = [...sh.layers];
          layers.splice(idx + 1, 0, copy);
          return { ...sh, layers };
        }),
      );
      return copy.id;
    },
    [commit, project],
  );

  const splitShot = useCallback(
    (sceneId: string, shotId: string, t: number) => {
      commit((p) =>
        mutateScene(p, sceneId, (s) => {
          const idx = s.shots.findIndex((sh) => sh.id === shotId);
          const original = s.shots[idx];
          if (idx < 0 || !original) return s;
          const cut = Math.min(Math.max(0.2, t), original.duration - 0.2);
          if (original.duration <= 0.4) return s;
          const first = cloneShot(original, `${original.name}A`);
          const second = cloneShot(original, `${original.name}B`);
          first.duration = cut;
          second.duration = original.duration - cut;
          // Trim second shot's time-based data to start at 0
          second.stage.camera.keys = second.stage.camera.keys
            .filter((k) => k.t >= cut)
            .map((k) => ({ ...k, t: k.t - cut }));
          second.layers = second.layers.map((l) => ({
            ...l,
            keyframes: l.keyframes.filter((k) => k.t >= cut).map((k) => ({ ...k, t: k.t - cut })),
          }));
          const shots = [...s.shots];
          shots.splice(idx, 1, first, second);
          return { ...s, shots };
        }),
      );
    },
    [commit],
  );

  const applyShotTemplate = useCallback(
    (targetSceneId: string, targetShotId: string, sourceSceneId: string, sourceShotId: string) => {
      commit((p) => {
        const source = p.scenes
          .find((s) => s.id === sourceSceneId)
          ?.shots.find((sh) => sh.id === sourceShotId);
        if (!source) return p;
        return mutateShot(p, targetSceneId, targetShotId, (sh) => ({
          ...sh,
          stage: cloneShot(source, sh.name).stage,
          layers: cloneShot(source, sh.name).layers,
        }));
      });
    },
    [commit],
  );

  const updateScene = useCallback(
    (sceneId: string, updates: Partial<AnimScene>) => {
      commit((p) => mutateScene(p, sceneId, (s) => ({ ...s, ...updates })));
    },
    [commit],
  );

  /* ═══ Production speed + episode workflow ops (all → commit → autosave) ═══ */

  /**
   * Copy a character's animation track between shots (fresh keyframe ids).
   * Motion & timing core: `opts` can also copy stage-layer keyframes and the
   * shot's motion path (fresh ids, no shared references) so full motion
   * setups travel between shots — using the SAME op, not a new system.
   */
  const copyShotAnimation = useCallback(
    (
      fromSceneId: string,
      fromShotId: string,
      toSceneId: string,
      toShotId: string,
      characterId: string,
      opts?: { withLayerKeys?: boolean; withMotionPath?: boolean },
    ): boolean => {
      let ok = false;
      commit((p) => {
        const srcShot = p.scenes
          .find((s) => s.id === fromSceneId)
          ?.shots.find((sh) => sh.id === fromShotId);
        if (!srcShot) return p;
        const track = srcShot.charTracks?.find((t) => t.characterId === characterId);
        const hasTrack = !!track && track.keyframes.length > 0;
        const copyLayers =
          opts?.withLayerKeys === true && srcShot.layers.some((l) => l.keyframes.length > 0);
        const copyMp = opts?.withMotionPath === true && srcShot.motionPath.points.length > 0;
        if (!hasTrack && !copyLayers && !copyMp) return p;
        ok = true;
        const trackCopy: CharAnimTrack | null =
          track && hasTrack
            ? {
                characterId,
                keyframes: track.keyframes.map((k) => ({ ...k })),
              }
            : null;
        return mutateShot(p, toSceneId, toShotId, (sh) => {
          const next: AnimShot = {
            ...sh,
            ...(trackCopy
              ? {
                  charTracks: [
                    ...(sh.charTracks ?? []).filter((t) => t.characterId !== characterId),
                    trackCopy,
                  ],
                }
              : {}),
          };
          if (copyLayers) {
            // Fresh per-key ids; times clamped to the target shot duration.
            next.layers = sh.layers.map((l) => {
              const srcLayer = srcShot.layers.find((sl) => sl.id === l.id);
              if (!srcLayer || srcLayer.keyframes.length === 0) return l;
              return {
                ...l,
                keyframes: srcLayer.keyframes
                  .filter((k) => Number.isFinite(k.t) && Number.isFinite(k.value))
                  .map((k) => ({
                    ...k,
                    id: uid(),
                    t: clampKeyTime(k.t, sh.duration),
                  })),
              };
            });
          }
          if (copyMp) {
            const src = srcShot.motionPath;
            next.motionPath = {
              ...src,
              points: src.points.map((pt) => ({
                ...pt,
                id: uid(),
                ...(pt.h1 ? { h1: { ...pt.h1 } } : {}),
                ...(pt.h2 ? { h2: { ...pt.h2 } } : {}),
              })),
              keys: src.keys.map((k) => ({ ...k, id: uid() })),
              // Keep the target's attachment (layer ids differ per shot).
              attachedLayerId: sh.motionPath.attachedLayerId,
            };
          }
          return next;
        });
      });
      return ok;
    },
    [commit],
  );

  /** Save a shot's timing/framing/cast/stage/motion as a reusable preset. */
  const saveShotPreset = useCallback(
    (name: string, fromSceneId: string, fromShotId: string) => {
      commit((p) => {
        const shot = p.scenes
          .find((s) => s.id === fromSceneId)
          ?.shots.find((sh) => sh.id === fromShotId);
        if (!shot) return p;
        const preset: ShotPreset = {
          id: uid(),
          name: name.trim() || `Setup ${p.shotPresets?.length ?? 0 + 1}`,
          createdAt: Date.now(),
          data: {
            duration: shot.duration,
            framing: shot.framing,
            characterIds: [...shot.characterIds],
            stage: JSON.parse(JSON.stringify(shot.stage)) as ShotStage,
            ...(shot.charTracks
              ? {
                  charTracks: JSON.parse(JSON.stringify(shot.charTracks)) as AnimShot["charTracks"],
                }
              : {}),
            /* Motion & timing core: layer keyframes + the motion path ride
               along (deep-cloned — no shared references into the source). */
            ...(shot.layers.some((l) => l.keyframes.length > 0)
              ? {
                  layers: JSON.parse(JSON.stringify(shot.layers)) as AnimShot["layers"],
                }
              : {}),
            ...(shot.motionPath.points.length > 0
              ? {
                  motionPath: JSON.parse(JSON.stringify(shot.motionPath)) as AnimShot["motionPath"],
                }
              : {}),
          },
        };
        return { ...p, shotPresets: [...(p.shotPresets ?? []), preset] };
      });
    },
    [commit],
  );

  /** Apply a saved shot setup (timing/framing/stage; animation optional). */
  const applyShotPreset = useCallback(
    (presetId: string, sceneId: string, shotId: string, opts?: { withAnimation?: boolean }) => {
      commit((p) => {
        const preset = p.shotPresets?.find((x) => x.id === presetId);
        if (!preset) return p;
        return mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          ...(preset.data.duration != null ? { duration: preset.data.duration } : {}),
          ...(preset.data.framing != null ? { framing: preset.data.framing } : {}),
          ...(preset.data.characterIds ? { characterIds: [...preset.data.characterIds] } : {}),
          ...(preset.data.stage ? { stage: JSON.parse(JSON.stringify(preset.data.stage)) } : {}),
          ...(opts?.withAnimation && preset.data.charTracks
            ? { charTracks: JSON.parse(JSON.stringify(preset.data.charTracks)) }
            : {}),
          /* Motion & timing core: apply saved layer keyframes + motion path
             with fresh ids; attachment stays on the target's own layers. */
          ...(opts?.withAnimation && preset.data.layers
            ? {
                layers: (JSON.parse(JSON.stringify(preset.data.layers)) as AnimShot["layers"]).map(
                  (l) => ({
                    ...l,
                    keyframes: (l.keyframes ?? [])
                      .filter((k) => Number.isFinite(k.t) && Number.isFinite(k.value))
                      .map((k) => ({
                        ...k,
                        id: uid(),
                        t: clampKeyTime(k.t, preset.data.duration ?? sh.duration),
                      })),
                  }),
                ),
              }
            : {}),
          ...(opts?.withAnimation && preset.data.motionPath
            ? {
                motionPath: (() => {
                  const mp = JSON.parse(
                    JSON.stringify(preset.data.motionPath),
                  ) as AnimShot["motionPath"];
                  return {
                    ...mp,
                    points: mp.points.map((pt) => ({
                      ...pt,
                      id: uid(),
                      ...(pt.h1 ? { h1: { ...pt.h1 } } : {}),
                      ...(pt.h2 ? { h2: { ...pt.h2 } } : {}),
                    })),
                    keys: mp.keys.map((k) => ({ ...k, id: uid() })),
                    attachedLayerId: sh.motionPath.attachedLayerId,
                  };
                })(),
              }
            : {}),
        }));
      });
    },
    [commit],
  );

  const removeShotPreset = useCallback(
    (presetId: string) => {
      commit((p) => ({
        ...p,
        shotPresets: (p.shotPresets ?? []).filter((x) => x.id !== presetId),
      }));
    },
    [commit],
  );

  /** Batch-edit shots in one undoable action (status/duration/framing). */
  const batchUpdateShots = useCallback(
    (
      sceneId: string,
      shotIds: string[],
      updates:
        | Partial<Pick<AnimShot, "status" | "duration" | "framing" | "name">>
        | Array<Partial<Pick<AnimShot, "name">>>,
    ) => {
      /* AF-187: when an array of per-shot updates is passed it is applied
         index-aligned to shotIds; the object form applies one update to every
         selected shot. Both shapes commit through the same single funnel. */
      const perShot = Array.isArray(updates) ? updates : null;
      const shared = perShot
        ? null
        : (updates as Partial<Pick<AnimShot, "status" | "duration" | "framing" | "name">>);
      commit((p) =>
        mutateScene(p, sceneId, (s) => ({
          ...s,
          shots: s.shots.map((sh) => {
            const idx = shotIds.indexOf(sh.id);
            if (idx < 0) return sh;
            const u: Partial<Pick<AnimShot, "status" | "duration" | "framing" | "name">> = perShot
              ? (perShot[idx] ?? {})
              : (shared ?? {});
            return {
              ...sh,
              ...(u.status != null ? { status: u.status } : {}),
              ...(u.duration != null ? { duration: Math.max(0.2, u.duration) } : {}),
              ...(u.framing != null ? { framing: u.framing } : {}),
              ...(u.name != null && u.name.trim() !== "" ? { name: u.name } : {}),
            };
          }),
        })),
      );
    },
    [commit],
  );

  /* ─── Stage layers (animation layers with keyframes) ─── */

  const addStageLayer = useCallback(
    (sceneId: string, shotId: string, kind: LayerKind, refId?: string | null) => {
      let newId: string | null = null;
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const layer = defaultStageLayer(kind, `${kind[0]?.toUpperCase()}${kind.slice(1)} layer`);
          if (refId !== undefined) layer.refId = refId;
          if (kind === "character" && refId) {
            const ch = p.characters.find((c) => c.id === refId);
            if (ch) layer.name = ch.name;
          }
          newId = layer.id;
          return { ...sh, layers: [...sh.layers, layer] };
        }),
      );
      return newId;
    },
    [commit],
  );

  const updateStageLayer = useCallback(
    (sceneId: string, shotId: string, layerId: string, updates: Partial<StageLayer>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) => (l.id === layerId ? { ...l, ...updates } : l)),
        })),
      );
    },
    [commit],
  );

  const removeStageLayer = useCallback(
    (sceneId: string, shotId: string, layerId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.filter((l) => l.id !== layerId),
        })),
      );
    },
    [commit],
  );

  const reorderStageLayer = useCallback(
    (sceneId: string, shotId: string, layerId: string, dir: -1 | 1) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const idx = sh.layers.findIndex((l) => l.id === layerId);
          const to = idx + dir;
          if (idx < 0 || to < 0 || to >= sh.layers.length) return sh;
          const layers = [...sh.layers];
          const moved = layers[idx]!;
          layers.splice(idx, 1);
          layers.splice(to, 0, moved);
          return { ...sh, layers };
        }),
      );
    },
    [commit],
  );

  const addLayerKeyframe = useCallback(
    (
      sceneId: string,
      shotId: string,
      layerId: string,
      t: number,
      prop: LayerProp,
      value: number,
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) => {
            if (l.id !== layerId) return l;
            // Motion & timing core: clamp into the shot + drop invalid input,
            // replace an existing key at (≈) the same time for this prop.
            const tc = clampKeyTime(t, sh.duration);
            const val = Number.isFinite(value) ? value : 0;
            const others = l.keyframes.filter(
              (k) => !(k.prop === prop && Math.abs(k.t - tc) < 0.02),
            );
            return {
              ...l,
              keyframes: [
                ...others,
                { id: uid(), t: tc, prop, value: val, ease: "ease-in-out" as const },
              ].sort((a, b) => a.t - b.t),
            };
          }),
        })),
      );
    },
    [commit],
  );

  const updateLayerKeyframe = useCallback(
    (
      sceneId: string,
      shotId: string,
      layerId: string,
      kfId: string,
      updates: Partial<Omit<LayerKeyframe, "cubic">> & {
        cubic?: LayerKeyframe["cubic"] | undefined;
      },
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) =>
            l.id !== layerId
              ? l
              : {
                  ...l,
                  keyframes: l.keyframes
                    .map((k) => {
                      if (k.id !== kfId) return k;
                      const { cubic: _c, ...rest } = updates;
                      const merged: LayerKeyframe = { ...k, ...rest };
                      // Motion & timing core: clamp moved keys into the shot
                      // and reject non-finite times/values (NaN never stored).
                      if (rest.t != null) merged.t = clampKeyTime(rest.t, sh.duration);
                      if (rest.value != null && !Number.isFinite(rest.value)) return k;
                      if ("cubic" in updates && updates.cubic !== undefined)
                        merged.cubic = updates.cubic;
                      if ("cubic" in updates && updates.cubic === undefined) delete merged.cubic;
                      return merged;
                    })
                    .sort((a, b) => a.t - b.t),
                },
          ),
        })),
      );
    },
    [commit],
  );

  const removeLayerKeyframe = useCallback(
    (sceneId: string, shotId: string, layerId: string, kfId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) =>
            l.id !== layerId ? l : { ...l, keyframes: l.keyframes.filter((k) => k.id !== kfId) },
          ),
        })),
      );
    },
    [commit],
  );

  /* ─── Batch 1: drawing & path foundation ─── */

  const setDrawingFrame = useCallback(
    (sceneId: string, shotId: string, frame: number, dataUrl: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          drawing: {
            ...sh.drawing,
            frames: sh.drawing.frames.some((f) => f.frame === frame)
              ? sh.drawing.frames.map((f) => (f.frame === frame ? { ...f, dataUrl } : f))
              : [...sh.drawing.frames, { frame, dataUrl, createdAt: Date.now() }].sort(
                  (a, b) => a.frame - b.frame,
                ),
          },
        })),
      );
    },
    [commit],
  );

  /**
   * AF-186: hold/extend a drawing cel across N frames — the target frames
   * receive a copy of the source frame's bitmap (single undoable commit).
   */
  const holdDrawingFrame = useCallback(
    (sceneId: string, shotId: string, sourceFrame: number, count: number) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const src = sh.drawing.frames.find((f) => f.frame === sourceFrame);
          if (!src || count < 1) return sh;
          const added = new Map<number, { frame: number; dataUrl: string; createdAt: number }>();
          for (let f = sourceFrame + 1; f <= sourceFrame + count; f++) {
            added.set(f, { frame: f, dataUrl: src.dataUrl, createdAt: Date.now() });
          }
          return {
            ...sh,
            drawing: {
              ...sh.drawing,
              frames: sh.drawing.frames
                .filter((f) => !added.has(f.frame))
                .concat([...added.values()])
                .sort((a, b) => a.frame - b.frame),
            },
          };
        }),
      );
    },
    [commit],
  );

  const removeDrawingFrame = useCallback(
    (sceneId: string, shotId: string, frame: number) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          drawing: {
            ...sh.drawing,
            frames: sh.drawing.frames.filter((f) => f.frame !== frame),
          },
        })),
      );
    },
    [commit],
  );

  const moveDrawingFrame = useCallback(
    (sceneId: string, shotId: string, from: number, to: number) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          drawing: {
            ...sh.drawing,
            frames: sh.drawing.frames.map((f) =>
              f.frame === from ? { ...f, frame: to } : f.frame === to ? { ...f, frame: from } : f,
            ),
          },
        })),
      );
    },
    [commit],
  );

  const updateDrawingDoc = useCallback(
    (sceneId: string, shotId: string, updates: Partial<DrawingDoc>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const drawing = { ...sh.drawing, ...updates };
          // Onion-skin sync: keep the legacy stage-level boolean mirroring the
          // drawing onion (single source of truth) so both controls agree.
          const next = { ...sh, drawing, onionSkin: drawing.onion.enabled };
          return next;
        }),
      );
    },
    [commit],
  );

  const addVecShape = useCallback(
    (sceneId: string, shotId: string, layerId: string, shape: VecShapeSpec) => {
      const id = uid();
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) =>
            l.id !== layerId ? l : { ...l, paths: [...l.paths, { ...shape, id }] },
          ),
        })),
      );
      return id;
    },
    [commit],
  );

  const updateVecShape = useCallback(
    (
      sceneId: string,
      shotId: string,
      layerId: string,
      shapeId: string,
      updates: VecShapeUpdates,
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) => {
            if (l.id !== layerId) return l;
            return {
              ...l,
              paths: l.paths.map((v) => {
                if (v.id !== shapeId) return v;
                // explicit undefined REMOVES the optional key (exactOptionalPropertyTypes)
                const next = { ...v } as VecShape & Record<string, unknown>;
                for (const [k, val] of Object.entries(updates)) {
                  if (val === undefined) delete next[k];
                  else next[k] = val;
                }
                return next as VecShape;
              }),
            };
          }),
        })),
      );
    },
    [commit],
  );

  const updateVecShapes = useCallback(
    (
      sceneId: string,
      shotId: string,
      layerId: string,
      updates: Array<{ shapeId: string; updates: VecShapeUpdates }>,
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) => {
            if (l.id !== layerId) return l;
            const byId = new Map(updates.map((u) => [u.shapeId, u.updates] as const));
            return {
              ...l,
              paths: l.paths.map((v) => {
                const u = byId.get(v.id);
                if (!u) return v;
                // explicit undefined REMOVES the key (gradient off), else merge
                const next = { ...v } as VecShape & Record<string, unknown>;
                for (const [k, val] of Object.entries(u)) {
                  if (val === undefined) delete next[k];
                  else next[k] = val;
                }
                return next as VecShape;
              }),
            };
          }),
        })),
      );
    },
    [commit],
  );

  const removeVecShape = useCallback(
    (sceneId: string, shotId: string, layerId: string, shapeId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          layers: sh.layers.map((l) =>
            l.id !== layerId ? l : { ...l, paths: l.paths.filter((v) => v.id !== shapeId) },
          ),
        })),
      );
    },
    [commit],
  );

  const updateMotionPath = useCallback(
    (sceneId: string, shotId: string, updates: Partial<MotionPath>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          motionPath: { ...sh.motionPath, ...updates },
        })),
      );
    },
    [commit],
  );

  /* ─── Batch 2: character rig / pose / face / mouth / templates ─── */

  const getCharacter = (id: string) => project?.characters.find((c) => c.id === id) ?? null;

  /** Merge a patch into one character's rig state (immutable, via commit). */
  const patchRig = useCallback(
    (characterId: string, fn: (rig: CharacterRigState) => CharacterRigState) => {
      commit((p) => ({
        ...p,
        characters: p.characters.map((c) =>
          c.id === characterId ? { ...c, rig: fn(c.rig ?? defaultRigState()) } : c,
        ),
      }));
    },
    [commit],
  );

  const addRigBone = useCallback(
    (characterId: string, parentId: string | null) => {
      const ch = getCharacter(characterId);
      if (!ch) return null;
      // New bone spawns at its parent's tail (or above the rig origin for roots).
      const rig = ch.rig ?? defaultRigState();
      const parent = parentId ? rig.bones.find((b) => b.id === parentId) : null;
      let id: string | null = null;
      patchRig(characterId, (r) => {
        id = `bn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const bone: RigBone = {
          id,
          name: parent ? `${parent.name} child` : "Root",
          parentId,
          x: 0,
          y: 0,
          rotation: 0,
          length: parent ? Math.max(6, parent.length * 0.6) : 14,
        };
        return { ...r, bones: [...r.bones, bone] };
      });
      return id;
    },
    [project, patchRig],
  );

  const updateRigBone = useCallback(
    (characterId: string, boneId: string, updates: Partial<RigBone>) => {
      patchRig(characterId, (r) => {
        if (!r.bones.some((b) => b.id === boneId)) return r;
        // S300: a locked bone refuses transform edits from any rig editor.
        const bones = r.bones.map((b) => (b.id === boneId ? { ...b } : b));
        if (!applyBoneEdit({ ...r, bones }, boneId, updates)) return r;
        return { ...r, bones };
      });
    },
    [patchRig],
  );

  const removeRigBone = useCallback(
    (characterId: string, boneId: string) => {
      patchRig(characterId, (r) => {
        const doomed = new Set<string>([boneId]);
        let grew = true;
        while (grew) {
          grew = false;
          for (const b of r.bones) {
            if (b.parentId && doomed.has(b.parentId) && !doomed.has(b.id)) {
              doomed.add(b.id);
              grew = true;
            }
          }
        }
        return {
          ...r,
          bones: r.bones.filter((b) => !doomed.has(b.id)),
          chains: r.chains.filter((c) => !doomed.has(c.endBoneId)),
        };
      });
    },
    [patchRig],
  );

  const reParentRigBone = useCallback(
    (characterId: string, boneId: string, newParentId: string | null) => {
      patchRig(characterId, (r) => {
        // Walk up from the new parent; if we reach boneId the move would cycle.
        const byId = new Map(r.bones.map((b) => [b.id, b]));
        let cur = newParentId ? byId.get(newParentId) : undefined;
        let guard = 0;
        while (cur && guard++ < 64) {
          if (cur.id === boneId) return r;
          cur = cur.parentId ? byId.get(cur.parentId) : undefined;
        }
        return {
          ...r,
          bones: r.bones.map((b) => (b.id === boneId ? { ...b, parentId: newParentId } : b)),
        };
      });
    },
    [patchRig],
  );

  const addIKChain = useCallback(
    (characterId: string, endBoneId: string, length: number) => {
      const ch = getCharacter(characterId);
      if (!ch) return null;
      const rig = ch.rig ?? defaultRigState();
      if (!rig.bones.some((b) => b.id === endBoneId)) return null;
      const id = `ik_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      patchRig(characterId, (r) => ({
        ...r,
        chains: [...r.chains, { id, endBoneId, length, tx: 0, ty: 0, enabled: true }],
      }));
      return id;
    },
    [project, patchRig],
  );

  const updateIKChain = useCallback(
    (characterId: string, chainId: string, updates: Partial<IKChain>) => {
      patchRig(characterId, (r) => ({
        ...r,
        chains: r.chains.map((c) => (c.id === chainId ? { ...c, ...updates } : c)),
      }));
    },
    [patchRig],
  );

  const removeIKChain = useCallback(
    (characterId: string, chainId: string) => {
      patchRig(characterId, (r) => ({ ...r, chains: r.chains.filter((c) => c.id !== chainId) }));
    },
    [patchRig],
  );

  const updateRigEnabled = useCallback(
    (characterId: string, enabled: boolean) => {
      patchRig(characterId, (r) => ({ ...r, rigEnabled: enabled }));
    },
    [patchRig],
  );

  /** AF-165: build a full preset rig for one character in a single undoable commit. */
  const applyRigPreset = useCallback(
    (characterId: string, kind: RigPresetKind) => {
      const ch = getCharacter(characterId);
      if (!ch) return;
      const { bones, chains } = buildPresetRig(kind, ch.heightUnits);
      // Assign project-convention ids at application time (the generator uses
      // placeholder ids) and remap parents + chain end bones through the map.
      const idMap = new Map<string, string>();
      for (const b of bones) {
        idMap.set(b.id, `bn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);
      }
      const chainIds = new Map<string, string>();
      for (const c of chains) {
        chainIds.set(
          c.id,
          `ik_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        );
      }
      patchRig(characterId, () => ({
        ...defaultRigState(),
        rigEnabled: ch.rig?.rigEnabled ?? true,
        bones: bones.map((b) => ({
          ...b,
          id: idMap.get(b.id)!,
          parentId: b.parentId ? (idMap.get(b.parentId) ?? null) : null,
        })),
        chains: chains.map((c) => ({
          ...c,
          id: chainIds.get(c.id)!,
          endBoneId: idMap.get(c.endBoneId)!,
        })),
      }));
    },
    [patchRig, project],
  );

  const applyRigPose = useCallback(
    (characterId: string, pose: RigPoseData) => {
      patchRig(characterId, (r) => ({
        ...r,
        bones: r.bones.map((b) => {
          const ov = pose.bones[b.id];
          return ov ? { ...b, x: ov.x, y: ov.y, rotation: ov.rotation } : b;
        }),
        face: pose.face ?? r.face,
      }));
    },
    [patchRig],
  );

  const setCharacterFace = useCallback(
    (characterId: string, face: FaceControls) => {
      patchRig(characterId, (r) => ({ ...r, face }));
    },
    [patchRig],
  );

  const saveExpression = useCallback(
    (characterId: string, name: string, face: FaceControls) => {
      patchRig(characterId, (r) => ({
        ...r,
        expressions: [
          ...r.expressions.filter((e) => e.name !== name),
          {
            id: `fx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            name,
            face,
          },
        ],
      }));
    },
    [patchRig],
  );

  const removeExpression = useCallback(
    (characterId: string, expressionId: string) => {
      patchRig(characterId, (r) => ({
        ...r,
        expressions: r.expressions.filter((e) => e.id !== expressionId),
      }));
    },
    [patchRig],
  );

  const setMouthCues = useCallback(
    (characterId: string, cues: MouthCue[]) => {
      patchRig(characterId, (r) => ({ ...r, mouthCues: cues }));
    },
    [patchRig],
  );

  const saveCharacterTemplate = useCallback(
    (characterId: string, name: string) => {
      const ch = getCharacter(characterId);
      if (!ch) return null;
      const template: CharacterTemplate = {
        id: `tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim() || `${ch.name} template`,
        payload: JSON.stringify({ character: ch, rig: ch.rig ?? defaultRigState() }),
        createdAt: Date.now(),
      };
      commit((p) => ({ ...p, templates: [...(p.templates ?? []), template] }));
      return template.id;
    },
    [project, commit],
  );

  const removeCharacterTemplate = useCallback(
    (templateId: string) => {
      commit((p) => ({ ...p, templates: (p.templates ?? []).filter((t) => t.id !== templateId) }));
    },
    [commit],
  );

  const createCharacterFromTemplate = useCallback(
    (templateId: string) => {
      const tpl = project?.templates?.find((t) => t.id === templateId);
      if (!tpl) return null;
      try {
        const parsed = JSON.parse(tpl.payload) as {
          character: AnimCharacter;
          rig: CharacterRigState;
        };
        const id = uid();
        commit((p) => ({
          ...p,
          characters: [
            ...p.characters,
            {
              ...parsed.character,
              id,
              name: `${parsed.character.name} (from ${tpl.name})`,
              rig: { ...(parsed.rig ?? defaultRigState()), face: defaultFace() },
            },
          ],
        }));
        return id;
      } catch {
        return null;
      }
    },
    [project, commit],
  );

  /** Upsert one pose-to-pose keyframe for the character on the shot. */
  const upsertCharKey = useCallback(
    (sceneId: string, shotId: string, characterId: string, key: CharKeyframe) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          charTracks: (() => {
            const tracks = sh.charTracks ?? [];
            const existing = tracks.find((t) => t.characterId === characterId);
            const key2 = { ...key };
            if (existing) {
              return tracks.map((t) =>
                t.characterId === characterId
                  ? {
                      ...t,
                      keyframes: [...t.keyframes.filter((k) => k.frame !== key2.frame), key2].sort(
                        (a, b) => a.frame - b.frame,
                      ),
                    }
                  : t,
              );
            }
            return [...tracks, { characterId, keyframes: [key2] }];
          })(),
        })),
      );
    },
    [commit],
  );

  const removeCharKey = useCallback(
    (sceneId: string, shotId: string, characterId: string, frame: number) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          charTracks: (sh.charTracks ?? []).map((t) =>
            t.characterId === characterId
              ? { ...t, keyframes: t.keyframes.filter((k) => k.frame !== frame) }
              : t,
          ),
        })),
      );
    },
    [commit],
  );

  /* ─── Characters & poses ─── */

  const addCharacter = useCallback(
    (c: Omit<AnimCharacter, "id">) => {
      const id = uid();
      commit((p) => ({ ...p, characters: [...p.characters, { ...c, id }] }));
      return id;
    },
    [commit],
  );

  const updateCharacter = useCallback(
    (id: string, updates: Partial<AnimCharacter>) => {
      commit((p) => ({
        ...p,
        characters: p.characters.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
    },
    [commit],
  );

  const removeCharacter = useCallback(
    (id: string) => {
      commit((p) => ({ ...p, characters: p.characters.filter((c) => c.id !== id) }));
    },
    [commit],
  );

  const moveCharacter = useCallback(
    (from: number, to: number) => {
      commit((p) => {
        const chars = [...p.characters];
        if (from === to || from < 0 || to < 0 || from >= chars.length || to >= chars.length)
          return p;
        const [moved] = chars.splice(from, 1);
        chars.splice(to, 0, moved!);
        return { ...p, characters: chars };
      });
    },
    [commit],
  );

  const addPose = useCallback(
    (pose: Omit<AnimPose, "id" | "createdAt">) => {
      commit((p) => ({ ...p, poses: [...p.poses, { ...pose, id: uid(), createdAt: Date.now() }] }));
    },
    [commit],
  );

  const removePose = useCallback(
    (id: string) => {
      commit((p) => ({ ...p, poses: p.poses.filter((x) => x.id !== id) }));
    },
    [commit],
  );

  const updatePose = useCallback(
    (id: string, updates: Partial<AnimPose>) => {
      commit((p) => ({
        ...p,
        poses: p.poses.map((x) => (x.id === id ? { ...x, ...updates } : x)),
      }));
    },
    [commit],
  );

  const duplicatePose = useCallback(
    (id: string) => {
      commit((p) => {
        const original = p.poses.find((x) => x.id === id);
        if (!original) return p;
        return {
          ...p,
          poses: [
            ...p.poses,
            { ...original, id: uid(), name: `${original.name} copy`, createdAt: Date.now() },
          ],
        };
      });
    },
    [commit],
  );

  /**
   * AF-169: retarget a saved rig pose from its owning character onto another
   * character's rig. Pure mapping (retarget.ts) over the existing pose format;
   * the result is stored as a NEW pose owned by the target — the source pose
   * is never modified. Incompatible rigs are rejected before any commit.
   */
  /* ─── AF-169: last retargeting attempt (UI feedback strip) ─── */
  const [retargetFeedback, setRetargetFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const retargetPose = useCallback(
    (
      sourcePoseId: string,
      targetCharacterId: string,
    ): { ok: true; mapped: number; dropped: string[] } | { ok: false; error: string } => {
      const fail = (error: string): { ok: false; error: string } => {
        setRetargetFeedback({ ok: false, message: error });
        return { ok: false, error };
      };
      const source = project?.poses.find((x) => x.id === sourcePoseId);
      if (!source) return fail("Source pose not found.");
      if (!source.rigPose)
        return fail("Source pose has no rig data (image-only poses cannot be retargeted).");
      const target = project?.characters.find((c) => c.id === targetCharacterId);
      if (!target) return fail("Target character not found.");
      if (!target.rig || target.rig.bones.length === 0)
        return fail(`${target.name} has no rig — apply an auto-rig preset or build bones first.`);
      // Poses store bone overrides, not rig geometry — the source rig must
      // still exist to resolve what each override means.
      const sourceChar = source.characterId
        ? project?.characters.find((c) => c.id === source.characterId)
        : null;
      if (!sourceChar || !sourceChar.rig || sourceChar.rig.bones.length === 0)
        return fail(
          "The source character no longer exists or has no rig, so this pose cannot be retargeted.",
        );
      const res = retargetRigPose(sourceChar.rig.bones, target.rig.bones, source.rigPose);
      if (!res.ok || !res.pose) return fail(res.error ?? "Retargeting failed.");
      addPose({
        characterId: target.id,
        name: `${source.name} → ${target.name}`,
        view: "custom",
        imageUrl: null,
        category: "rig pose",
        tags: source.tags,
        favorite: false,
        rigPose: res.pose,
      });
      const note =
        res.dropped.length > 0
          ? ` · unmapped: ${res.dropped.slice(0, 2).join("; ")}${res.dropped.length > 2 ? ` +${res.dropped.length - 2} more` : ""}`
          : "";
      setRetargetFeedback({
        ok: true,
        message: `Retargeted ${res.mapped} bone${res.mapped === 1 ? "" : "s"} onto ${target.name}${note}`,
      });
      return { ok: true, mapped: res.mapped, dropped: res.dropped };
    },
    [project, addPose, setRetargetFeedback],
  );

  /* ─── Production notes (#13) ─── */

  const makeNote = (
    text: string,
    priority: ProductionNote["priority"],
    t: number | null,
  ): ProductionNote => ({
    id: uid(),
    text,
    priority,
    status: "open",
    t,
    createdAt: Date.now(),
  });

  const addProjectNote = useCallback(
    (text: string, priority: ProductionNote["priority"], t: number | null) => {
      const note = makeNote(text, priority, t);
      commit((p) => ({ ...p, productionNotes: [...p.productionNotes, note] }));
    },
    [commit],
  );

  const updateProjectNote = useCallback(
    (noteId: string, updates: Partial<ProductionNote>) => {
      commit((p) => ({
        ...p,
        productionNotes: p.productionNotes.map((n) => (n.id === noteId ? { ...n, ...updates } : n)),
      }));
    },
    [commit],
  );

  const removeProjectNote = useCallback(
    (noteId: string) => {
      commit((p) => ({ ...p, productionNotes: p.productionNotes.filter((n) => n.id !== noteId) }));
    },
    [commit],
  );

  const addSceneNote = useCallback(
    (sceneId: string, text: string, priority: ProductionNote["priority"]) => {
      const note = makeNote(text, priority, null);
      commit((p) =>
        mutateScene(p, sceneId, (s) => ({ ...s, productionNotes: [...s.productionNotes, note] })),
      );
    },
    [commit],
  );

  const updateSceneNote = useCallback(
    (sceneId: string, noteId: string, updates: Partial<ProductionNote>) => {
      commit((p) =>
        mutateScene(p, sceneId, (s) => ({
          ...s,
          productionNotes: s.productionNotes.map((n) =>
            n.id === noteId ? { ...n, ...updates } : n,
          ),
        })),
      );
    },
    [commit],
  );

  const removeSceneNote = useCallback(
    (sceneId: string, noteId: string) => {
      commit((p) =>
        mutateScene(p, sceneId, (s) => ({
          ...s,
          productionNotes: s.productionNotes.filter((n) => n.id !== noteId),
        })),
      );
    },
    [commit],
  );

  const addShotNote = useCallback(
    (
      sceneId: string,
      shotId: string,
      text: string,
      priority: ProductionNote["priority"],
      t: number | null,
    ) => {
      const note = makeNote(text, priority, t);
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          productionNotes: [...sh.productionNotes, note],
        })),
      );
    },
    [commit],
  );

  const updateShotNote = useCallback(
    (sceneId: string, shotId: string, noteId: string, updates: Partial<ProductionNote>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          productionNotes: sh.productionNotes.map((n) =>
            n.id === noteId ? { ...n, ...updates } : n,
          ),
        })),
      );
    },
    [commit],
  );

  const removeShotNote = useCallback(
    (sceneId: string, shotId: string, noteId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          productionNotes: sh.productionNotes.filter((n) => n.id !== noteId),
        })),
      );
    },
    [commit],
  );

  /* ─── Assets ─── */

  const addAsset = useCallback(
    (a: Omit<AnimAsset, "id" | "createdAt">) => {
      const id = uid();
      commit((p) => ({ ...p, assets: [...p.assets, { ...a, id, createdAt: Date.now() }] }));
      return id;
    },
    [commit],
  );

  /* Media bridge (AF-188): relink an asset to real media data. One undoable
     commit; a canonical no-op (same data) still commits — harmless — but the
     UI only offers the action when data actually changes. */
  const updateAsset = useCallback(
    (id: string, updates: Partial<Pick<AnimAsset, "data" | "name" | "tags">>) => {
      commit((p) => ({
        ...p,
        assets: p.assets.map((a) => (a.id === id ? { ...a, ...updates } : a)),
      }));
    },
    [commit],
  );

  const removeAsset = useCallback(
    (id: string) => {
      commit((p) => ({ ...p, assets: p.assets.filter((a) => a.id !== id) }));
    },
    [commit],
  );

  /* ─── Audio cues ─── */

  const addAudioCue = useCallback(
    (c: Omit<AnimAudioCue, "id">) => {
      commit((p) => ({ ...p, audioCues: [...p.audioCues, { ...c, id: uid() }] }));
    },
    [commit],
  );

  const updateAudioCue = useCallback(
    (id: string, updates: Partial<AnimAudioCue>) => {
      commit((p) => ({
        ...p,
        audioCues: p.audioCues.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
    },
    [commit],
  );

  const removeAudioCue = useCallback(
    (id: string) => {
      commit((p) => ({ ...p, audioCues: p.audioCues.filter((c) => c.id !== id) }));
    },
    [commit],
  );

  /** Production speed: deep-copy a cue with a fresh id and fresh mouthTrack
   *  copies (no shared references), placed right after the source end. */
  const duplicateAudioCue = useCallback(
    (id: string) => {
      commit((p) => {
        const src = p.audioCues.find((c) => c.id === id);
        if (!src) return p;
        const copy: AnimAudioCue = {
          ...src,
          id: uid(),
          name: `${src.name} copy`,
          start: src.start + Math.max(0.1, src.duration),
          mouthTrack: src.mouthTrack.map((m) => ({ ...m })),
        };
        return { ...p, audioCues: [...p.audioCues, copy] };
      });
    },
    [commit],
  );

  /* ─── X-sheet ─── */

  const createXSheet = useCallback(
    (sceneId: string, shotId: string, name?: string) => {
      let newId: string | null = null;
      commit((p) => {
        const shot = p.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
        if (!shot) return p;
        const fps = p.meta.fps;
        const sheet = defaultXSheet(
          sceneId,
          name ?? `X-Sheet ${shot.xsheets.length + 1}`,
          fps,
          shot.duration,
        );
        newId = sheet.id;
        return mutateShot(p, sceneId, shotId, (sh) => ({ ...sh, xsheets: [...sh.xsheets, sheet] }));
      });
      return newId;
    },
    [commit],
  );

  const updateXSheetCell = useCallback(
    (
      sceneId: string,
      shotId: string,
      xsheetId: string,
      frame: number,
      updates: Partial<XSheetCell>,
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          xsheets: sh.xsheets.map((xs) =>
            xs.id === xsheetId
              ? {
                  ...xs,
                  cells: xs.cells.map((c) => (c.frame === frame ? { ...c, ...updates } : c)),
                }
              : xs,
          ),
        })),
      );
    },
    [commit],
  );

  const setXSheetExposure = useCallback(
    (
      sceneId: string,
      shotId: string,
      xsheetId: string,
      startFrame: number,
      endFrame: number,
      exposure: number,
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          xsheets: sh.xsheets.map((xs) =>
            xs.id === xsheetId
              ? {
                  ...xs,
                  cells: xs.cells.map((c) =>
                    c.frame >= startFrame && c.frame <= endFrame ? { ...c, exposure } : c,
                  ),
                }
              : xs,
          ),
        })),
      );
    },
    [commit],
  );

  const addXSheetFrames = useCallback(
    (sceneId: string, shotId: string, xsheetId: string, count: number) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          xsheets: sh.xsheets.map((xs) => {
            if (xs.id !== xsheetId) return xs;
            const start = xs.cells.length;
            const cells = [...xs.cells];
            for (let i = 0; i < count; i++) {
              cells.push({
                frame: start + i,
                label: "",
                kind: "blank",
                exposure: 1,
                dialogue: "",
                cameraNote: "",
              });
            }
            return { ...xs, cells };
          }),
        })),
      );
    },
    [commit],
  );

  /* ─── Camera / guides / multiplane / lens / blocking ─── */

  const updateCameraPath = useCallback(
    (sceneId: string, shotId: string, updates: Partial<CameraPath>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: { ...sh.stage, camera: { ...sh.stage.camera, ...updates } },
        })),
      );
    },
    [commit],
  );

  const addCameraKey = useCallback(
    (sceneId: string, shotId: string, t: number) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            camera: {
              ...sh.stage.camera,
              keys: [
                ...sh.stage.camera.keys,
                { id: uid(), t, x: 50, y: 50, zoom: 1, rotation: 0 },
              ].sort((a, b) => a.t - b.t),
            },
          },
        })),
      );
    },
    [commit],
  );

  const updateCameraKey = useCallback(
    (
      sceneId: string,
      shotId: string,
      keyId: string,
      updates: Partial<CameraPath["keys"][number]>,
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            camera: {
              ...sh.stage.camera,
              keys: sh.stage.camera.keys
                .map((k) => (k.id === keyId ? { ...k, ...updates } : k))
                .sort((a, b) => a.t - b.t),
            },
          },
        })),
      );
    },
    [commit],
  );

  const removeCameraKey = useCallback(
    (sceneId: string, shotId: string, keyId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            camera: {
              ...sh.stage.camera,
              keys: sh.stage.camera.keys.filter((k) => k.id !== keyId),
            },
          },
        })),
      );
    },
    [commit],
  );

  const updateGuides = useCallback(
    (sceneId: string, shotId: string, updates: Partial<PerspectiveGuides>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: { ...sh.stage, guides: { ...sh.stage.guides, ...updates } },
        })),
      );
    },
    [commit],
  );

  const addMultiplaneLayer = useCallback(
    (sceneId: string, shotId: string, depth: MultiplaneLayer["depth"]) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            multiplane: [
              ...sh.stage.multiplane,
              {
                id: uid(),
                name: `${depth[0]?.toUpperCase()}${depth.slice(1)} layer`,
                depth,
                depthValue:
                  depth === "background"
                    ? 3
                    : depth === "midground"
                      ? 2
                      : depth === "characters"
                        ? 1
                        : 0,
                parallax: 50,
                imageUrl: null,
                visible: true,
                locked: false,
              },
            ],
          },
        })),
      );
    },
    [commit],
  );

  const updateMultiplaneLayer = useCallback(
    (sceneId: string, shotId: string, layerId: string, updates: Partial<MultiplaneLayer>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            multiplane: sh.stage.multiplane.map((l) =>
              l.id === layerId ? { ...l, ...updates } : l,
            ),
          },
        })),
      );
    },
    [commit],
  );

  const removeMultiplaneLayer = useCallback(
    (sceneId: string, shotId: string, layerId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: { ...sh.stage, multiplane: sh.stage.multiplane.filter((l) => l.id !== layerId) },
        })),
      );
    },
    [commit],
  );

  const updateLens = useCallback(
    (sceneId: string, shotId: string, updates: Partial<LensSettings>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: { ...sh.stage, lens: { ...sh.stage.lens, ...updates } },
        })),
      );
    },
    [commit],
  );

  /* ─── Batch 3: camera setups / transitions / focus / environments ─── */

  /** Save the live camera path as a named setup (multi-camera switching). */
  const saveCameraSetup = useCallback(
    (sceneId: string, shotId: string, name: string) => {
      let newId: string | null = null;
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          newId = `setup_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          const setups = sh.stage.cameraSetups ?? [];
          const label = name.trim() || `Camera ${String.fromCharCode(65 + setups.length)}`;
          return {
            ...sh,
            stage: {
              ...sh.stage,
              cameraSetups: [
                ...setups,
                { id: newId, name: label, path: JSON.parse(JSON.stringify(sh.stage.camera)) },
              ],
              activeSetupId: newId,
            },
          };
        }),
      );
      return newId;
    },
    [commit],
  );

  const activateCameraSetup = useCallback(
    (sceneId: string, shotId: string, setupId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const setup = (sh.stage.cameraSetups ?? []).find((s) => s.id === setupId);
          if (!setup) return sh;
          return {
            ...sh,
            stage: {
              ...sh.stage,
              camera: JSON.parse(JSON.stringify(setup.path)),
              activeSetupId: setupId,
            },
          };
        }),
      );
    },
    [commit],
  );

  const removeCameraSetup = useCallback(
    (sceneId: string, shotId: string, setupId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          const setups = (sh.stage.cameraSetups ?? []).filter((s) => s.id !== setupId);
          // If the active setup was removed, fall back to the first remaining
          // setup — or the pre-Batch-3 sentinel id (path falls back to stage.camera).
          const active =
            sh.stage.activeSetupId === setupId
              ? (setups[0]?.id ?? "cam_setup_a")
              : sh.stage.activeSetupId;
          return { ...sh, stage: { ...sh.stage, cameraSetups: setups, activeSetupId: active } };
        }),
      );
    },
    [commit],
  );

  const updateTransition = useCallback(
    (sceneId: string, shotId: string, updates: Partial<ShotTransition>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            transition: { ...sh.stage.transition, ...updates },
          },
        })),
      );
    },
    [commit],
  );

  const updateFocus = useCallback(
    (
      sceneId: string,
      shotId: string,
      updates: Partial<{ enabled: boolean; z: number; range: number }>,
    ) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            focus: { ...sh.stage.focus, ...updates },
          },
        })),
      );
    },
    [commit],
  );

  const setShotEnvPreset = useCallback(
    (sceneId: string, shotId: string, preset: EnvPreset | null) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => {
          // null explicitly REMOVES the preset (deselect in the picker).
          if (!preset) {
            if (sh.envPreset == null) return sh;
            const { envPreset: _removed, ...rest } = sh;
            return rest;
          }
          return {
            ...sh,
            envPreset: { ...preset },
          };
        }),
      );
    },
    [commit],
  );

  const addBlockedItem = useCallback(
    (sceneId: string, shotId: string, item: Omit<BlockedItem, "id">) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: { ...sh.stage, items: [...sh.stage.items, { ...item, id: uid() }] },
        })),
      );
    },
    [commit],
  );

  const updateBlockedItem = useCallback(
    (sceneId: string, shotId: string, itemId: string, updates: Partial<BlockedItem>) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: {
            ...sh.stage,
            items: sh.stage.items.map((it) => (it.id === itemId ? { ...it, ...updates } : it)),
          },
        })),
      );
    },
    [commit],
  );

  const removeBlockedItem = useCallback(
    (sceneId: string, shotId: string, itemId: string) => {
      commit((p) =>
        mutateShot(p, sceneId, shotId, (sh) => ({
          ...sh,
          stage: { ...sh.stage, items: sh.stage.items.filter((it) => it.id !== itemId) },
        })),
      );
    },
    [commit],
  );

  /* ─── Undo / redo ─── */

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const prev = p[p.length - 1] as unknown as AnimProject;
      setProject((cur) => {
        if (cur) setFuture((f) => [...f, clone(cur) as unknown as string].slice(-UNDO_LIMIT));
        return prev;
      });
      return p.slice(0, -1);
    });
    setSaveStatus("dirty");
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[f.length - 1] as unknown as AnimProject;
      setProject((cur) => {
        if (cur) setPast((p) => [...p, clone(cur) as unknown as string].slice(-UNDO_LIMIT));
        return next;
      });
      return f.slice(0, -1);
    });
    setSaveStatus("dirty");
  }, []);

  /* ─── AI jobs — honest lifecycle ─── */

  const requestStoryboardGeneration = useCallback(
    (script: string) => {
      const status = getAIStatus();
      const job: AnimStoryboardGeneration = {
        id: uid(),
        scriptText: script,
        status: "unavailable",
        message: status.text
          ? "AI key detected, but no generation client is wired in this build — real generation needs a backend implementation. Nothing was simulated. Use the local draft-shots button instead."
          : "AI provider not connected. Add VITE_AI_API_KEY in Settings → Environment to enable script-to-storyboard.",
        createdAt: Date.now(),
      };
      commit((p) => ({ ...p, jobs: { ...p.jobs, storyboards: [...p.jobs.storyboards, job] } }));
      // No provider configured → the job stays in an honest "unavailable"
      // state. Never fabricate results or simulate a provider response.
      if (!status.text) return;
      // NOTE: actual provider call is intentionally not stubbed. When a real
      // backend is connected, implement it in this branch and transition the job
      // to "complete" only after real results exist.
    },
    [commit],
  );

  const requestTurnaround = useCallback(
    (sourceUrl: string, views: string[]) => {
      const status = getAIStatus();
      const job: AnimTurnaroundJob = {
        id: uid(),
        sourceUrl,
        status: "unavailable",
        message: status.threeD
          ? "3D key detected, but no generation client is wired in this build — real turnaround synthesis needs a backend implementation. Nothing was simulated."
          : "3D generation backend not connected. Add VITE_AI_3D_KEY in Settings → Environment to enable turnaround synthesis.",
        progress: 0,
        meshUrl: null,
        views,
        createdAt: Date.now(),
      };
      // No 3D provider configured → no client is wired, so anything other
      // than an honest failed state would be a fabricated response.
      if (!status.threeD) return;
      commit((p) => ({ ...p, jobs: { ...p.jobs, turnarounds: [...p.jobs.turnarounds, job] } }));
    },
    [commit],
  );

  const requestPaletteExtraction = useCallback(
    (characterId: string | null, sourceUrl: string) => {
      const status = getAIStatus();
      // Manual palette editing is FREE and always available — but *AI extraction*
      // requires the vision backend. Without it we mark the job honestly.
      const job: AnimPaletteJob = {
        id: uid(),
        characterId,
        sourceUrl,
        status: "unavailable",
        message: status.vision
          ? "Vision key detected, but no analysis client is wired in this build — real extraction needs a backend implementation. Nothing was simulated. Manual palette editing below works fully."
          : "AI vision provider not connected. Add VITE_AI_API_KEY in Settings → Environment. You can still build palettes manually below.",
        swatches: [],
        createdAt: Date.now(),
      };
      // No vision provider configured → stop honestly; manual palette editing
      // below remains fully functional without any provider.
      if (!status.vision) return;
      commit((p) => ({ ...p, jobs: { ...p.jobs, palettes: [...p.jobs.palettes, job] } }));
    },
    [commit],
  );

  const requestVectorization = useCallback(
    (sourceUrl: string) => {
      const status = getAIStatus();
      const job: AnimVectorizerJob = {
        id: uid(),
        sourceUrl,
        status: "unavailable",
        message: status.vectorize
          ? "Vectorizer key detected, but no clean-up client is wired in this build — real vectorization needs a backend implementation. Nothing was simulated."
          : "Vectorizer backend not connected. Add VITE_AI_VECTORIZER_KEY in Settings → Environment to enable line-art clean-up.",
        resultUrl: null,
        createdAt: Date.now(),
      };
      // No vectorizer provider configured → stop honestly, no simulated run.
      if (!status.vectorize) return;
      commit((p) => ({ ...p, jobs: { ...p.jobs, vectorizer: [...p.jobs.vectorizer, job] } }));
    },
    [commit],
  );

  const requestLipsync = useCallback(
    (audioAssetId: string | null, transcript: string) => {
      const status = getAIStatus();
      const job: AnimLipsyncJob = {
        id: uid(),
        audioAssetId,
        transcript,
        status: "unavailable",
        message: status.audio
          ? "Audio key detected, but no analysis client is wired in this build — real phoneme/viseme generation needs a backend implementation. Nothing was simulated. Local transcript and audio-energy tools live in the character view."
          : "Audio analysis backend not connected. Add VITE_AI_AUDIO_KEY in Settings → Environment to enable phoneme/viseme generation. Local transcript and audio-energy tools work now in the character view.",
        mouthMap: [],
        createdAt: Date.now(),
      };
      // No audio provider configured → stop honestly. The local transcript and
      // audio-analysis paths in the character panels remain fully functional.
      if (!status.audio) return;
      commit((p) => ({ ...p, jobs: { ...p.jobs, lipsync: [...p.jobs.lipsync, job] } }));
    },
    [commit],
  );

  /* ─── Story Bible (section H): lockable continuity facts ─── */

  const addBibleEntry = useCallback(
    (entry: { category: StoryBibleEntry["category"]; subject: string; fact: string }) => {
      commit((p) => ({
        ...p,
        storyBible: {
          entries: [
            ...(p.storyBible?.entries ?? []),
            {
              id: uid(),
              category: entry.category,
              subject: entry.subject.trim(),
              fact: entry.fact.trim(),
              locked: false,
              createdAt: Date.now(),
            },
          ],
        },
      }));
    },
    [commit],
  );

  const updateBibleEntry = useCallback(
    (id: string, updates: Partial<Pick<StoryBibleEntry, "subject" | "fact">>) => {
      commit((p) => ({
        ...p,
        storyBible: {
          entries: (p.storyBible?.entries ?? []).map((e) =>
            e.id === id && !e.locked ? { ...e, ...updates } : e,
          ),
        },
      }));
    },
    [commit],
  );

  const removeBibleEntry = useCallback(
    (id: string) => {
      commit((p) => ({
        ...p,
        storyBible: {
          entries: (p.storyBible?.entries ?? []).filter((e) => e.id === id || e.locked),
        },
      }));
    },
    [commit],
  );

  const setBibleEntryLocked = useCallback(
    (id: string, locked: boolean) => {
      commit((p) => ({
        ...p,
        storyBible: {
          entries: (p.storyBible?.entries ?? []).map((e) => (e.id === id ? { ...e, locked } : e)),
        },
      }));
    },
    [commit],
  );

  const bibleLockedSubjects = useMemo(
    () => lockedBibleSubjects(project?.storyBible),
    [project?.storyBible],
  );

  /* ─── AI availability snapshot ─── */

  const aiStatus = useMemo(() => getAIStatus(), []);

  const value = useMemo<AnimStudioContextValue>(
    () => ({
      projects,
      project,
      createProject,
      openProject,
      closeProject,
      deleteProject,
      importProject,
      renameProject,
      saveNow,
      saveStatus,
      addStageLayer,
      updateStageLayer,
      removeStageLayer,
      reorderStageLayer,
      addLayerKeyframe,
      updateLayerKeyframe,
      removeLayerKeyframe,
      setDrawingFrame,
      removeDrawingFrame,
      moveDrawingFrame,
      updateDrawingDoc,
      addRigBone,
      updateRigBone,
      removeRigBone,
      reParentRigBone,
      addIKChain,
      updateIKChain,
      removeIKChain,
      updateRigEnabled,
      applyRigPreset,
      applyRigPose,
      setCharacterFace,
      saveExpression,
      removeExpression,
      setMouthCues,
      saveCharacterTemplate,
      removeCharacterTemplate,
      createCharacterFromTemplate,
      upsertCharKey,
      removeCharKey,
      shotPresets: project?.shotPresets ?? [],
      addVecShape,
      updateVecShape,
      updateVecShapes,
      removeVecShape,
      updateMotionPath,
      lastSavedAt,
      setScript,
      addScene,
      duplicateScene,
      removeScene,
      renameScene,
      updateScene,
      copyShotAnimation,
      saveShotPreset,
      applyShotPreset,
      removeShotPreset,
      batchUpdateShots,
      moveScene,
      addShot,
      removeShot,
      updateShot,
      updateShotStage,
      moveShot,
      duplicateShot,
      duplicateLayer,
      splitShot,
      applyShotTemplate,
      addCharacter,
      updateCharacter,
      removeCharacter,
      moveCharacter,
      addPose,
      updatePose,
      removePose,
      duplicatePose,
      retargetPose,
      retargetFeedback,
      addAsset,
      updateAsset,
      removeAsset,
      addProjectNote,
      updateProjectNote,
      removeProjectNote,
      addBibleEntry,
      updateBibleEntry,
      removeBibleEntry,
      setBibleEntryLocked,
      bibleLockedSubjects,
      addSceneNote,
      updateSceneNote,
      removeSceneNote,
      addShotNote,
      updateShotNote,
      removeShotNote,
      addAudioCue,
      updateAudioCue,
      removeAudioCue,
      duplicateAudioCue,
      createXSheet,
      updateXSheetCell,
      setXSheetExposure,
      holdDrawingFrame,
      addXSheetFrames,
      updateCameraPath,
      addCameraKey,
      updateCameraKey,
      removeCameraKey,
      updateGuides,
      addMultiplaneLayer,
      updateMultiplaneLayer,
      removeMultiplaneLayer,
      updateLens,
      saveCameraSetup,
      activateCameraSetup,
      removeCameraSetup,
      updateTransition,
      updateFocus,
      setShotEnvPreset,
      addBlockedItem,
      updateBlockedItem,
      removeBlockedItem,
      undo,
      redo,
      canUndo: past.length > 0,
      canRedo: future.length > 0,
      requestStoryboardGeneration,
      draftStoryboardShots,
      requestTurnaround,
      requestPaletteExtraction,
      requestVectorization,
      requestLipsync,
      aiAvailable: aiStatus.configured,
      aiText: aiStatus.text,
      aiVision: aiStatus.vision,
      aiAudio: aiStatus.audio,
      ai3D: aiStatus.threeD,
    }),
    [
      projects,
      project,
      createProject,
      openProject,
      closeProject,
      deleteProject,
      importProject,
      renameProject,
      saveNow,
      saveStatus,
      lastSavedAt,
      setScript,
      addScene,
      duplicateScene,
      removeScene,
      renameScene,
      updateScene,
      copyShotAnimation,
      saveShotPreset,
      applyShotPreset,
      removeShotPreset,
      batchUpdateShots,
      moveScene,
      addShot,
      removeShot,
      updateShot,
      updateShotStage,
      moveShot,
      duplicateShot,
      duplicateLayer,
      splitShot,
      applyShotTemplate,
      addCharacter,
      updateCharacter,
      removeCharacter,
      moveCharacter,
      addPose,
      updatePose,
      removePose,
      duplicatePose,
      retargetPose,
      retargetFeedback,
      addAsset,
      updateAsset,
      removeAsset,
      addProjectNote,
      updateProjectNote,
      removeProjectNote,
      addBibleEntry,
      updateBibleEntry,
      removeBibleEntry,
      setBibleEntryLocked,
      bibleLockedSubjects,
      addSceneNote,
      updateSceneNote,
      removeSceneNote,
      addShotNote,
      updateShotNote,
      removeShotNote,
      addAudioCue,
      updateAudioCue,
      removeAudioCue,
      duplicateAudioCue,
      createXSheet,
      updateXSheetCell,
      setXSheetExposure,
      holdDrawingFrame,
      addXSheetFrames,
      updateCameraPath,
      addCameraKey,
      updateCameraKey,
      removeCameraKey,
      updateGuides,
      addMultiplaneLayer,
      updateMultiplaneLayer,
      removeMultiplaneLayer,
      updateLens,
      saveCameraSetup,
      activateCameraSetup,
      removeCameraSetup,
      updateTransition,
      updateFocus,
      setShotEnvPreset,
      addBlockedItem,
      updateBlockedItem,
      removeBlockedItem,
      undo,
      redo,
      past.length,
      future.length,
      requestStoryboardGeneration,
      draftStoryboardShots,
      requestTurnaround,
      requestPaletteExtraction,
      requestVectorization,
      requestLipsync,
      aiStatus,
      addStageLayer,
      updateStageLayer,
      removeStageLayer,
      reorderStageLayer,
      addLayerKeyframe,
      updateLayerKeyframe,
      removeLayerKeyframe,
      setDrawingFrame,
      removeDrawingFrame,
      moveDrawingFrame,
      updateDrawingDoc,
      addVecShape,
      updateVecShape,
      updateVecShapes,
      removeVecShape,
      updateMotionPath,
      addRigBone,
      updateRigBone,
      removeRigBone,
      reParentRigBone,
      addIKChain,
      updateIKChain,
      removeIKChain,
      updateRigEnabled,
      applyRigPreset,
      applyRigPose,
      setCharacterFace,
      saveExpression,
      removeExpression,
      setMouthCues,
      saveCharacterTemplate,
      removeCharacterTemplate,
      createCharacterFromTemplate,
      upsertCharKey,
      removeCharKey,
    ],
  );

  return <AnimStudioContext.Provider value={value}>{children}</AnimStudioContext.Provider>;
}
