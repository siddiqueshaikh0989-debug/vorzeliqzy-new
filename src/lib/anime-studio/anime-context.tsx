/**
 * Vorzeliqzy Anime & Cartoon Studio — Context Provider
 * ──────────────────────────────────────────────────────
 * Manages all anime studio state: characters, scenes,
 * storyboard, AI video, camera, dialogue.
 * Reuses EditorContext for timeline integration.
 */

import { createContext, useContext, useState, useCallback, useRef, useMemo, type ReactNode } from "react";
import type {
  AnimeStudioState,
  AnimeStudioCategory,
  AnimeStudioMode,
  CharacterDefinition,
  AnimeScene,
  AnimeScene as SceneType,
  Storyboard,
  StoryboardPanel,
  AnimeCamera,
  SceneLayer,
  DialogueLine,
  AIVideoResult,
  AIVideoRequest,
  AI_VIDEO_LIMITS,
} from "./types";
import { AI_VIDEO_LIMITS as LIMITS } from "./types";
import { useEditor } from "@/components/editor/EditorContext";

/* ─── Helpers ─── */

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/* ─── Context Interface ─── */

interface AnimeStudioContextValue extends AnimeStudioState {
  // UI
  setCategory: (cat: AnimeStudioCategory) => void;
  setTool: (tool: string | null) => void;
  setMode: (mode: AnimeStudioMode) => void;
  goBack: () => void;

  // Characters
  addCharacter: (char: Omit<CharacterDefinition, "id">) => string;
  removeCharacter: (id: string) => void;
  updateCharacter: (id: string, updates: Partial<CharacterDefinition>) => void;
  selectCharacter: (id: string | null) => void;
  selectedCharacterId: string | null;

  // Scenes
  addScene: (scene?: Partial<SceneType>) => string;
  removeScene: (id: string) => void;
  updateScene: (id: string, updates: Partial<SceneType>) => void;
  selectScene: (id: string | null) => void;
  duplicateScene: (id: string) => void;
  reorderScenes: (fromIndex: number, toIndex: number) => void;
  selectedSceneId: string | null;

  // Scene Layers
  addLayerToScene: (sceneId: string, layer: Omit<SceneLayer, "id">) => void;
  removeLayerFromScene: (sceneId: string, layerId: string) => void;
  updateLayerInScene: (sceneId: string, layerId: string, updates: Partial<SceneLayer>) => void;

  // Dialogue
  addDialogue: (sceneId: string, dialogue: Omit<DialogueLine, "id">) => void;
  removeDialogue: (sceneId: string, layerId: string) => void;
  updateDialogue: (sceneId: string, layerId: string, updates: Partial<DialogueLine>) => void;

  // Camera
  updateSceneCamera: (sceneId: string, camera: Partial<AnimeCamera>) => void;

  // Storyboard
  createStoryboard: () => void;
  addStoryboardPanel: (panel: Omit<StoryboardPanel, "id" | "index">) => void;
  removeStoryboardPanel: (panelId: string) => void;
  moveStoryboardPanel: (panelId: string, toIndex: number) => void;
  convertStoryboardToTimeline: () => void;

  // AI Video
  generateAIVideo: (request: Omit<AIVideoRequest, "id">) => void;
  getAIGenerationsRemaining: () => number;
  getAIMaxDuration: () => number;

  // Scene → Timeline
  addSceneToTimeline: (sceneId: string) => void;
}

const AnimeStudioContext = createContext<AnimeStudioContextValue | null>(null);

export function useAnimeStudio() {
  const ctx = useContext(AnimeStudioContext);
  if (!ctx) throw new Error("useAnimeStudio must be used within <AnimeStudioProvider>");
  return ctx;
}

/* ─── Provider ─── */

export function AnimeStudioProvider({ children }: { children: ReactNode }) {
  const editor = useEditor();

  const [state, setState] = useState<AnimeStudioState>({
    characters: [],
    scenes: [],
    storyboard: null,
    aiVideoResults: [],
    aiGenerationsUsed: 0,
    aiGenerationResetDate: new Date().toDateString(),
    mode: "simple",
    activeCategory: "scene",
    activeTool: null,
  });

  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);

  // Track which sub-panel was previously open for back navigation
  const historyRef = useRef<AnimeStudioCategory[]>([]);

  const setCategory = useCallback((cat: AnimeStudioCategory) => {
    setState((s) => {
      historyRef.current = [...historyRef.current, s.activeCategory];
      return { ...s, activeCategory: cat, activeTool: null };
    });
  }, []);

  const setTool = useCallback((tool: string | null) => {
    setState((s) => ({ ...s, activeTool: tool }));
  }, []);

  const setMode = useCallback((mode: AnimeStudioMode) => {
    setState((s) => ({ ...s, mode }));
  }, []);

  const goBack = useCallback(() => {
    setState((s) => {
      if (s.activeTool) return { ...s, activeTool: null };
      const prev = historyRef.current.pop();
      return { ...s, activeCategory: prev ?? "scene", activeTool: null };
    });
  }, []);

  /* ─── Characters ─── */

  const addCharacter = useCallback((char: Omit<CharacterDefinition, "id">) => {
    const id = uid();
    setState((s) => ({ ...s, characters: [...s.characters, { ...char, id }] }));
    return id;
  }, []);

  const removeCharacter = useCallback((id: string) => {
    setState((s) => ({ ...s, characters: s.characters.filter((c) => c.id !== id) }));
    setSelectedCharacterId((prev) => (prev === id ? null : prev));
  }, []);

  const updateCharacter = useCallback((id: string, updates: Partial<CharacterDefinition>) => {
    setState((s) => ({
      ...s,
      characters: s.characters.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
  }, []);

  /* ─── Scenes ─── */

  const addScene = useCallback((scene?: Partial<SceneType>) => {
    const id = uid();
    const newScene: AnimeScene = {
      id,
      name: scene?.name ?? `Scene ${state.scenes.length + 1}`,
      duration: scene?.duration ?? 5,
      backgroundUrl: scene?.backgroundUrl ?? null,
      backgroundColor: scene?.backgroundColor ?? "#1a1a2e",
      layers: scene?.layers ?? [],
      camera: scene?.camera ?? {
        id: uid(),
        name: "Default",
        preset: "static",
        x: 0, y: 0, scale: 1, rotation: 0,
        focusX: 50, focusY: 50,
        shakeIntensity: 0,
        duration: 5,
      },
      effects: scene?.effects ?? [],
      transition: scene?.transition ?? "fade",
      transitionDuration: scene?.transitionDuration ?? 0.5,
      thumbnail: scene?.thumbnail ?? "",
    };
    setState((s) => ({ ...s, scenes: [...s.scenes, newScene] }));
    setSelectedSceneId(id);
    return id;
  }, [state.scenes.length]);

  const removeScene = useCallback((id: string) => {
    setState((s) => ({ ...s, scenes: s.scenes.filter((sc) => sc.id !== id) }));
    setSelectedSceneId((prev) => (prev === id ? null : prev));
  }, []);

  const updateScene = useCallback((id: string, updates: Partial<SceneType>) => {
    setState((s) => ({
      ...s,
      scenes: s.scenes.map((sc) => (sc.id === id ? { ...sc, ...updates } : sc)),
    }));
  }, []);

  const duplicateScene = useCallback((id: string) => {
    const scene = state.scenes.find((s) => s.id === id);
    if (!scene) return;
    const newId = uid();
    const dup: AnimeScene = {
      ...JSON.parse(JSON.stringify(scene)),
      id: newId,
      name: `${scene.name} (copy)`,
    };
    setState((s) => ({ ...s, scenes: [...s.scenes, dup] }));
  }, [state.scenes]);

  const reorderScenes = useCallback((fromIndex: number, toIndex: number) => {
    setState((s) => {
      const scenes = [...s.scenes];
      const moved = scenes[fromIndex];
      if (!moved) return s;
      scenes.splice(fromIndex, 1);
      scenes.splice(toIndex, 0, moved);
      return { ...s, scenes };
    });
  }, []);

  /* ─── Scene Layers ─── */

  const addLayerToScene = useCallback((sceneId: string, layer: Omit<SceneLayer, "id">) => {
    const layerId = uid();
    setState((s) => ({
      ...s,
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? { ...sc, layers: [...sc.layers, { ...layer, id: layerId }] }
          : sc
      ),
    }));
  }, []);

  const removeLayerFromScene = useCallback((sceneId: string, layerId: string) => {
    setState((s) => ({
      ...s,
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? { ...sc, layers: sc.layers.filter((l) => l.id !== layerId) }
          : sc
      ),
    }));
  }, []);

  const updateLayerInScene = useCallback((sceneId: string, layerId: string, updates: Partial<SceneLayer>) => {
    setState((s) => ({
      ...s,
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? {
            ...sc,
            layers: sc.layers.map((l) =>
              l.id === layerId ? { ...l, ...updates } : l
            ),
          }
          : sc
      ),
    }));
  }, []);

  /* ─── Dialogue ─── */

  const addDialogue = useCallback((sceneId: string, dialogue: Omit<DialogueLine, "id">) => {
    const layerId = uid();
    const dialogueId = uid();
    setState((s) => ({
      ...s,
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? {
            ...sc,
            layers: [
              ...sc.layers,
              {
                id: layerId,
                type: "dialogue" as const,
                assetId: "",
                dialogue: { ...dialogue, id: dialogueId },
                x: 50, y: 85, scale: 1, rotation: 0, opacity: 100,
                duration: dialogue.duration,
                startTime: dialogue.startTime,
                zIndex: sc.layers.length + 1,
                locked: false, visible: true, keyframes: [],
              },
            ],
          }
          : sc
      ),
    }));
  }, []);

  const removeDialogue = useCallback((sceneId: string, layerId: string) => {
    removeLayerFromScene(sceneId, layerId);
  }, [removeLayerFromScene]);

  const updateDialogue = useCallback((sceneId: string, layerId: string, updates: Partial<DialogueLine>) => {
    setState((s) => ({
      ...s,
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? {
            ...sc,
            layers: sc.layers.map((l) =>
              l.id === layerId && l.dialogue
                ? { ...l, dialogue: { ...l.dialogue, ...updates } }
                : l
            ),
          }
          : sc
      ),
    }));
  }, []);

  /* ─── Camera ─── */

  const updateSceneCamera = useCallback((sceneId: string, camera: Partial<AnimeCamera>) => {
    setState((s) => ({
      ...s,
      scenes: s.scenes.map((sc) =>
        sc.id === sceneId
          ? { ...sc, camera: { ...sc.camera, ...camera } }
          : sc
      ),
    }));
  }, []);

  /* ─── Storyboard ─── */

  const createStoryboard = useCallback(() => {
    setState((s) => ({
      ...s,
      storyboard: {
        id: uid(),
        name: "Storyboard",
        panels: s.scenes.map((sc, i) => ({
          id: uid(),
          index: i,
          sceneId: sc.id,
          thumbnail: sc.thumbnail,
          duration: sc.duration,
          dialogue: "",
          cameraNotes: "",
          notes: "",
        })),
      },
    }));
  }, []);

  const addStoryboardPanel = useCallback((panel: Omit<StoryboardPanel, "id" | "index">) => {
    setState((s) => {
      if (!s.storyboard) return s;
      const newPanel: StoryboardPanel = {
        ...panel,
        id: uid(),
        index: s.storyboard.panels.length,
      };
      return {
        ...s,
        storyboard: {
          ...s.storyboard,
          panels: [...s.storyboard.panels, newPanel],
        },
      };
    });
  }, []);

  const removeStoryboardPanel = useCallback((panelId: string) => {
    setState((s) => {
      if (!s.storyboard) return s;
      return {
        ...s,
        storyboard: {
          ...s.storyboard,
          panels: s.storyboard.panels
            .filter((p) => p.id !== panelId)
            .map((p, i) => ({ ...p, index: i })),
        },
      };
    });
  }, []);

  const moveStoryboardPanel = useCallback((panelId: string, toIndex: number) => {
    setState((s) => {
      if (!s.storyboard) return s;
      const panels = [...s.storyboard.panels];
      const fromIdx = panels.findIndex((p) => p.id === panelId);
      if (fromIdx === -1) return s;
      const moved = panels[fromIdx];
      if (!moved) return s;
      panels.splice(fromIdx, 1);
      panels.splice(toIndex, 0, moved);
      return {
        ...s,
        storyboard: {
          ...s.storyboard,
          panels: panels.map((p, i) => ({ ...p, index: i })),
        },
      };
    });
  }, []);

  /* ─── AI Video ─── */

  const generateAIVideo = useCallback((request: Omit<AIVideoRequest, "id">) => {
    // Check if we've exceeded daily limit
    const today = new Date().toDateString();
    let generationsUsed = state.aiGenerationsUsed;
    if (state.aiGenerationResetDate !== today) {
      generationsUsed = 0;
    }

    const userTier = "free" as const; // TODO: get from premium context
    const limits = LIMITS[userTier];
    if (generationsUsed >= limits.dailyLimit) return;
    if (request.duration > limits.maxDuration) return;

    const resultId = uid();
    const newResult: AIVideoResult = {
      id: resultId,
      requestId: uid(),
      status: "generating",
      videoUrl: null,
      thumbnail: "",
      duration: request.duration,
      error: null,
      progress: 0,
    };

    setState((s) => ({
      ...s,
      aiVideoResults: [...s.aiVideoResults, newResult],
      aiGenerationsUsed: generationsUsed + 1,
      aiGenerationResetDate: today,
    }));

    // Simulate generation (real implementation would call AI backend)
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15 + 5;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setState((s) => ({
          ...s,
          aiVideoResults: s.aiVideoResults.map((r) =>
            r.id === resultId
              ? {
                ...r,
                status: "complete" as const,
                progress: 100,
                videoUrl: `https://picsum.photos/seed/ai_video_${resultId}/640/360`,
                thumbnail: `https://picsum.photos/seed/ai_thumb_${resultId}/320/180`,
              }
              : r
          ),
        }));
      } else {
        setState((s) => ({
          ...s,
          aiVideoResults: s.aiVideoResults.map((r) =>
            r.id === resultId ? { ...r, progress } : r
          ),
        }));
      }
    }, 800);
  }, [state.aiGenerationsUsed, state.aiGenerationResetDate]);

  const getAIGenerationsRemaining = useCallback(() => {
    const today = new Date().toDateString();
    const used = state.aiGenerationResetDate === today ? state.aiGenerationsUsed : 0;
    return Math.max(0, 1 - used); // Default to free tier
  }, [state.aiGenerationsUsed, state.aiGenerationResetDate]);

  const getAIMaxDuration = useCallback(() => {
    return LIMITS.free.maxDuration;
  }, []);

  /* ─── Scene → Timeline ─── */

  const addSceneToTimeline = useCallback((sceneId: string) => {
    const scene = state.scenes.find((s) => s.id === sceneId);
    if (!scene) return;

    // Convert scene layers to timeline clips
    for (const layer of scene.layers) {
      if (layer.type === "character") {
        const char = state.characters.find((c) => c.id === layer.assetId);
        if (char) {
          editor.addMediaClip(
            "overlay",
            char.name,
            scene.duration * layer.startTime,
            undefined,
            char.fullBodyUrl,
            scene.duration,
            "image/png",
            char.thumbnail,
          );
        }
      } else if (layer.type === "background") {
        editor.addMediaClip(
          "video",
          "Background",
          0,
          undefined,
          layer.assetId,
          scene.duration,
          "image/jpeg",
        );
      } else if (layer.type === "dialogue" && layer.dialogue) {
        editor.addMediaClip(
          "text",
          layer.dialogue.text.slice(0, 30),
          layer.dialogue.startTime,
          undefined,
          undefined,
          layer.dialogue.duration,
        );
      }
    }
  }, [state.scenes, state.characters, /* eslint-disable-line react-hooks/exhaustive-deps */ editor]);

  const convertStoryboardToTimeline = useCallback(() => {
    if (!state.storyboard) return;
    for (const panel of state.storyboard.panels) {
      if (panel.sceneId) {
        addSceneToTimeline(panel.sceneId);
      }
    }
  }, [state.storyboard, addSceneToTimeline]);

  const value = useMemo<AnimeStudioContextValue>(() => ({
    ...state,
    selectedCharacterId,
    selectedSceneId,
    setCategory,
    setTool,
    setMode,
    goBack,
    addCharacter,
    removeCharacter,
    updateCharacter,
    selectCharacter: setSelectedCharacterId,
    addScene,
    removeScene,
    updateScene,
    selectScene: setSelectedSceneId,
    duplicateScene,
    reorderScenes,
    addLayerToScene,
    removeLayerFromScene,
    updateLayerInScene,
    addDialogue,
    removeDialogue,
    updateDialogue,
    updateSceneCamera,
    createStoryboard,
    addStoryboardPanel,
    removeStoryboardPanel,
    moveStoryboardPanel,
    convertStoryboardToTimeline,
    generateAIVideo,
    getAIGenerationsRemaining,
    getAIMaxDuration,
    addSceneToTimeline,
  }), [
    state, selectedCharacterId, selectedSceneId,
    setCategory, setTool, setMode, goBack,
    addCharacter, removeCharacter, updateCharacter,
    addScene, removeScene, updateScene, duplicateScene, reorderScenes,
    addLayerToScene, removeLayerFromScene, updateLayerInScene,
    addDialogue, removeDialogue, updateDialogue,
    updateSceneCamera,
    createStoryboard, addStoryboardPanel, removeStoryboardPanel, moveStoryboardPanel, convertStoryboardToTimeline,
    generateAIVideo, getAIGenerationsRemaining, getAIMaxDuration,
    addSceneToTimeline,
  ]);

  return (
    <AnimeStudioContext.Provider value={value}>
      {children}
    </AnimeStudioContext.Provider>
  );
}
