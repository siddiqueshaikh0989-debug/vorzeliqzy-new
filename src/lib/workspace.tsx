import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { usePersistedState } from "./persist";

export type Accessibility = {
  largeControls: boolean;
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  strongFocus: boolean;
  verboseLabels: boolean;
};

export const DEFAULT_ACCESSIBILITY: Accessibility = {
  largeControls: false,
  largeText: false,
  highContrast: false,
  reducedMotion: false,
  strongFocus: false,
  verboseLabels: false,
};

export type GestureKey = "doubleTap" | "longPress" | "swipe" | "pinch";

/** Only gestures the editor actually implements are exposed. */
export const GESTURE_OPTIONS: Record<GestureKey, { label: string; options: string[] }> = {
  doubleTap: { label: "Double tap", options: ["Split clip", "Play / pause", "Fit to screen"] },
  longPress: { label: "Long press", options: ["Detach audio", "Duplicate clip", "Open clip info"] },
  swipe: { label: "Swipe", options: ["Scrub timeline", "Switch tool group", "Nothing"] },
  pinch: { label: "Pinch", options: ["Zoom timeline", "Zoom preview"] },
};

export type Gestures = Record<GestureKey, string>;

export const DEFAULT_GESTURES: Gestures = {
  doubleTap: "Split clip",
  longPress: "Detach audio",
  swipe: "Scrub timeline",
  pinch: "Zoom timeline",
};

export type WorkspacePreset = {
  id: string;
  name: string;
  /** Editor tool group opened by default. */
  toolGroup: string;
  /** Default aspect ratio for the preview. */
  ratio: "9:16" | "16:9" | "1:1";
  /** Timeline height preference. */
  timeline: "compact" | "standard" | "tall";
  builtIn?: boolean;
};

export const DEFAULT_PRESETS: WorkspacePreset[] = [
  { id: "editing", name: "Editing", toolGroup: "Clip", ratio: "9:16", timeline: "tall", builtIn: true },
  { id: "audio", name: "Audio", toolGroup: "Smart", ratio: "9:16", timeline: "standard", builtIn: true },
  { id: "color", name: "Color", toolGroup: "Color", ratio: "16:9", timeline: "compact", builtIn: true },
  { id: "social", name: "Social", toolGroup: "Style", ratio: "9:16", timeline: "compact", builtIn: true },
];

type WorkspaceContextValue = {
  accessibility: Accessibility;
  setAccessibility: (patch: Partial<Accessibility>) => void;
  resetAccessibility: () => void;
  haptics: boolean;
  setHaptics: (on: boolean) => void;
  hapticsSupported: boolean;
  buzz: (pattern?: number | number[]) => void;
  gestures: Gestures;
  setGesture: (key: GestureKey, action: string) => void;
  resetGestures: () => void;
  presets: WorkspacePreset[];
  activePresetId: string;
  applyPreset: (id: string) => void;
  savePreset: (preset: Omit<WorkspacePreset, "id">) => void;
  renamePreset: (id: string, name: string) => void;
  deletePreset: (id: string) => void;
  resetPresets: () => void;
  recentColors: string[];
  savedColors: string[];
  pushRecentColor: (hex: string) => void;
  toggleSavedColor: (hex: string) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [accessibility, setAccessibilityState] = usePersistedState<Accessibility>(
    "vz.a11y",
    DEFAULT_ACCESSIBILITY,
  );
  const [haptics, setHaptics] = usePersistedState("vz.haptics", true);
  const [gestures, setGestures] = usePersistedState<Gestures>("vz.gestures", DEFAULT_GESTURES);
  const [presets, setPresets] = usePersistedState<WorkspacePreset[]>("vz.presets", DEFAULT_PRESETS);
  const [activePresetId, setActivePresetId] = usePersistedState("vz.preset.active", "editing");
  const [recentColors, setRecentColors] = usePersistedState<string[]>("vz.colors.recent", []);
  const [savedColors, setSavedColors] = usePersistedState<string[]>("vz.colors.saved", []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("a11y-controls", accessibility.largeControls);
    root.classList.toggle("a11y-text", accessibility.largeText);
    root.classList.toggle("a11y-contrast", accessibility.highContrast);
    root.classList.toggle("a11y-motion", accessibility.reducedMotion);
    root.classList.toggle("a11y-focus", accessibility.strongFocus);
  }, [accessibility]);

  const hapticsSupported =
    typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

  const buzz = useCallback(
    (pattern: number | number[] = 12) => {
      if (!haptics) return;
      if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
      try {
        navigator.vibrate(pattern);
      } catch {
        /* device refused */
      }
    },
    [haptics],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      accessibility,
      setAccessibility: (patch) => setAccessibilityState((prev) => ({ ...prev, ...patch })),
      resetAccessibility: () => setAccessibilityState(DEFAULT_ACCESSIBILITY),
      haptics,
      setHaptics,
      hapticsSupported,
      buzz,
      gestures,
      setGesture: (key, action) => setGestures((prev) => ({ ...prev, [key]: action })),
      resetGestures: () => setGestures(DEFAULT_GESTURES),
      presets,
      activePresetId,
      applyPreset: (id) => setActivePresetId(id),
      savePreset: (preset) =>
        setPresets((prev) => [...prev, { ...preset, id: `ws-${Date.now()}` }]),
      renamePreset: (id, name) =>
        setPresets((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p))),
      deletePreset: (id) => {
        setPresets((prev) => prev.filter((p) => p.id !== id));
        setActivePresetId((current) => (current === id ? "editing" : current));
      },
      resetPresets: () => {
        setPresets(DEFAULT_PRESETS);
        setActivePresetId("editing");
      },
      recentColors,
      savedColors,
      pushRecentColor: (hex) =>
        setRecentColors((prev) => [hex, ...prev.filter((c) => c !== hex)].slice(0, 12)),
      toggleSavedColor: (hex) =>
        setSavedColors((prev) =>
          prev.includes(hex) ? prev.filter((c) => c !== hex) : [hex, ...prev].slice(0, 24),
        ),
    }),
    [
      accessibility,
      setAccessibilityState,
      haptics,
      setHaptics,
      hapticsSupported,
      buzz,
      gestures,
      setGestures,
      presets,
      setPresets,
      activePresetId,
      setActivePresetId,
      recentColors,
      setRecentColors,
      savedColors,
      setSavedColors,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
