/**
 * Vorzeliqzy Photo Editor — Non-destructive editing state.
 *
 * Pipeline:
 *   Source → Crop → Transform → Adjustments → Filters → Retouch → Mask → Layers → Text → Background → Final
 *
 * Every operation is stored parametrically; the original source is never destroyed.
 */

import { createContext, useContext, useReducer, useCallback, type ReactNode } from "react";

/* ════════════════════════════════════════════════════════════════
   Types
   ════════════════════════════════════════════════════════════════ */

export interface CropState {
  x: number;      // 0-1 normalized
  y: number;
  width: number;
  height: number;
  rotation: number;   // degrees
  aspectRatio: string | null; // "1:1", "9:16", "16:9", "4:3", "3:4", null = free
}

export interface TransformState {
  rotate: number;     // degrees
  flipH: boolean;
  flipV: boolean;
  perspective: number; // -100 to 100
  straighten: number; // -45 to 45
}

export interface Adjustments {
  brightness: number;   // -100 to 100
  contrast: number;
  exposure: number;
  saturation: number;
  vibrance: number;
  temperature: number;
  tint: number;
  highlights: number;
  shadows: number;
  fade: number;
  sharpen: number;
  vignette: number;
  clarity: number;
  blacks: number;
  whites: number;
  // HSL
  hueRed: number;
  hueOrange: number;
  hueYellow: number;
  hueGreen: number;
  hueCyan: number;
  hueBlue: number;
  huePurple: number;
  hueMagenta: number;
}

export interface FilterState {
  name: string | null;
  intensity: number; // 0-100
}

export interface TextLayer {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  backgroundColor: string;
  backgroundPadding: number;
  opacity: number;
  rotation: number;
  alignment: "left" | "center" | "right";
  letterSpacing: number;
  lineHeight: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

export interface StickerLayer {
  id: string;
  type: "sticker" | "shape";
  emoji?: string;
  shape?: "circle" | "rect" | "triangle" | "star" | "heart";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  color: string;
  strokeWidth: number;
  strokeColor: string;
}

export interface MaskState {
  enabled: boolean;
  type: "none" | "rect" | "circle" | "freeform";
  x: number;
  y: number;
  width: number;
  height: number;
  feather: number;
  invert: boolean;
}

export interface RetouchState {
  spots: RetouchSpot[];
}

export interface RetouchSpot {
  id: string;
  x: number;
  y: number;
  radius: number;
  strength: number;
}

export interface BackgroundState {
  type: "none" | "solid" | "gradient" | "blur";
  color: string;
  gradientStart: string;
  gradientEnd: string;
  gradientAngle: number;
  blurAmount: number;
}

export interface AnimationKeyframe {
  id: string;
  time: number;      // 0-1 normalized
  property: "x" | "y" | "scale" | "rotation" | "opacity";
  value: number;
  easing: "linear" | "ease-in" | "ease-out" | "ease-in-out";
}

export interface PhotoProjectState {
  id: string;
  name: string;
  sourceUrl: string;
  sourceWidth: number;
  sourceHeight: number;
  createdAt: number;
  updatedAt: number;
  // Pipeline
  crop: CropState;
  transform: TransformState;
  adjustments: Adjustments;
  filter: FilterState;
  mask: MaskState;
  retouch: RetouchState;
  background: BackgroundState;
  textLayers: TextLayer[];
  stickerLayers: StickerLayer[];
  animationKeyframes: AnimationKeyframe[];
  // Meta
  exportFormat: "png" | "jpg" | "webp";
  exportQuality: number;
  exportWidth: number;
  exportHeight: number;
}

export interface PhotoEditorAction {
  type: string;
  payload?: unknown;
}

/* ════════════════════════════════════════════════════════════════
   Defaults
   ════════════════════════════════════════════════════════════════ */

const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 0, contrast: 0, exposure: 0, saturation: 0, vibrance: 0,
  temperature: 0, tint: 0, highlights: 0, shadows: 0, fade: 0,
  sharpen: 0, vignette: 0, clarity: 0, blacks: 0, whites: 0,
  hueRed: 0, hueOrange: 0, hueYellow: 0, hueGreen: 0,
  hueCyan: 0, hueBlue: 0, huePurple: 0, hueMagenta: 0,
};

const DEFAULT_CROP: CropState = { x: 0, y: 0, width: 1, height: 1, rotation: 0, aspectRatio: null };
const DEFAULT_TRANSFORM: TransformState = { rotate: 0, flipH: false, flipV: false, perspective: 0, straighten: 0 };
const DEFAULT_FILTER: FilterState = { name: null, intensity: 80 };
const DEFAULT_MASK: MaskState = { enabled: false, type: "none", x: 0.5, y: 0.5, width: 0.8, height: 0.8, feather: 20, invert: false };
const DEFAULT_RETUCH: RetouchState = { spots: [] };
const DEFAULT_BACKGROUND: BackgroundState = { type: "none", color: "#000000", gradientStart: "#000000", gradientEnd: "#ffffff", gradientAngle: 180, blurAmount: 10 };

export function createDefaultPhotoState(
  id: string, name: string, sourceUrl: string, sourceWidth: number, sourceHeight: number,
): PhotoProjectState {
  return {
    id, name, sourceUrl, sourceWidth, sourceHeight,
    createdAt: Date.now(), updatedAt: Date.now(),
    crop: { ...DEFAULT_CROP },
    transform: { ...DEFAULT_TRANSFORM },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    filter: { ...DEFAULT_FILTER },
    mask: { ...DEFAULT_MASK },
    retouch: { ...DEFAULT_RETUCH },
    background: { ...DEFAULT_BACKGROUND },
    textLayers: [],
    stickerLayers: [],
    animationKeyframes: [],
    exportFormat: "jpg",
    exportQuality: 92,
    exportWidth: sourceWidth,
    exportHeight: sourceHeight,
  };
}

/* ════════════════════════════════════════════════════════════════
   Reducer
   ════════════════════════════════════════════════════════════════ */

export function photoReducer(state: PhotoProjectState, action: PhotoEditorAction): PhotoProjectState {
  const now = Date.now();
  switch (action.type) {
    /* ── Crop ── */
    case "SET_CROP":
      return { ...state, crop: { ...state.crop, ...(action.payload as Partial<CropState>) }, updatedAt: now };
    case "SET_CROP_ASPECT": {
      const ar = action.payload as string | null;
      if (!ar) return { ...state, crop: { ...state.crop, aspectRatio: null }, updatedAt: now };
      const [w, h] = ar.split(":").map(Number);
      let cw = 1, ch = 1;
      if (w && h) { cw = w / Math.max(w, h); ch = h / Math.max(w, h); }
      return { ...state, crop: { ...state.crop, aspectRatio: ar, width: cw, height: ch, x: (1 - cw) / 2, y: (1 - ch) / 2 }, updatedAt: now };
    }

    /* ── Transform ── */
    case "SET_TRANSFORM":
      return { ...state, transform: { ...state.transform, ...(action.payload as Partial<TransformState>) }, updatedAt: now };
    case "ROTATE_LEFT":
      return { ...state, transform: { ...state.transform, rotate: (state.transform.rotate - 90) % 360 }, updatedAt: now };
    case "ROTATE_RIGHT":
      return { ...state, transform: { ...state.transform, rotate: (state.transform.rotate + 90) % 360 }, updatedAt: now };
    case "FLIP_H":
      return { ...state, transform: { ...state.transform, flipH: !state.transform.flipH }, updatedAt: now };
    case "FLIP_V":
      return { ...state, transform: { ...state.transform, flipV: !state.transform.flipV }, updatedAt: now };

    /* ── Adjustments ── */
    case "SET_ADJUSTMENT": {
      const { key, value } = action.payload as { key: keyof Adjustments; value: number };
      return { ...state, adjustments: { ...state.adjustments, [key]: value }, updatedAt: now };
    }
    case "RESET_ADJUSTMENTS":
      return { ...state, adjustments: { ...DEFAULT_ADJUSTMENTS }, updatedAt: now };
    case "RESET_ADJUSTMENT": {
      const k = action.payload as keyof Adjustments;
      return { ...state, adjustments: { ...state.adjustments, [k]: DEFAULT_ADJUSTMENTS[k] }, updatedAt: now };
    }

    /* ── Filter ── */
    case "SET_FILTER":
      return { ...state, filter: { ...state.filter, ...(action.payload as Partial<FilterState>) }, updatedAt: now };
    case "CLEAR_FILTER":
      return { ...state, filter: { ...DEFAULT_FILTER }, updatedAt: now };

    /* ── Mask ── */
    case "SET_MASK":
      return { ...state, mask: { ...state.mask, ...(action.payload as Partial<MaskState>) }, updatedAt: now };

    /* ── Retouch ── */
    case "ADD_RETUCH_SPOT": {
      const spot = action.payload as RetouchSpot;
      return { ...state, retouch: { ...state.retouch, spots: [...state.retouch.spots, spot] }, updatedAt: now };
    }
    case "REMOVE_RETUCH_SPOT":
      return { ...state, retouch: { ...state.retouch, spots: state.retouch.spots.filter(s => s.id !== action.payload) }, updatedAt: now };
    case "CLEAR_RETUCH":
      return { ...state, retouch: { ...DEFAULT_RETUCH }, updatedAt: now };

    /* ── Background ── */
    case "SET_BACKGROUND":
      return { ...state, background: { ...state.background, ...(action.payload as Partial<BackgroundState>) }, updatedAt: now };

    /* ── Text Layers ── */
    case "ADD_TEXT_LAYER": {
      const layer = action.payload as TextLayer;
      return { ...state, textLayers: [...state.textLayers, layer], updatedAt: now };
    }
    case "UPDATE_TEXT_LAYER": {
      const { id, updates } = action.payload as { id: string; updates: Partial<TextLayer> };
      return { ...state, textLayers: state.textLayers.map(l => l.id === id ? { ...l, ...updates } : l), updatedAt: now };
    }
    case "REMOVE_TEXT_LAYER":
      return { ...state, textLayers: state.textLayers.filter(l => l.id !== action.payload), updatedAt: now };

    /* ── Sticker Layers ── */
    case "ADD_STICKER_LAYER": {
      const layer = action.payload as StickerLayer;
      return { ...state, stickerLayers: [...state.stickerLayers, layer], updatedAt: now };
    }
    case "UPDATE_STICKER_LAYER": {
      const { id, updates } = action.payload as { id: string; updates: Partial<StickerLayer> };
      return { ...state, stickerLayers: state.stickerLayers.map(l => l.id === id ? { ...l, ...updates } : l), updatedAt: now };
    }
    case "REMOVE_STICKER_LAYER":
      return { ...state, stickerLayers: state.stickerLayers.filter(l => l.id !== action.payload), updatedAt: now };

    /* ── Animation Keyframes ── */
    case "ADD_KEYFRAME":
      return { ...state, animationKeyframes: [...state.animationKeyframes, action.payload as AnimationKeyframe], updatedAt: now };
    case "UPDATE_KEYFRAME": {
      const { id, updates } = action.payload as { id: string; updates: Partial<AnimationKeyframe> };
      return { ...state, animationKeyframes: state.animationKeyframes.map(k => k.id === id ? { ...k, ...updates } : k), updatedAt: now };
    }
    case "REMOVE_KEYFRAME":
      return { ...state, animationKeyframes: state.animationKeyframes.filter(k => k.id !== action.payload), updatedAt: now };

    /* ── Export ── */
    case "SET_EXPORT_FORMAT":
      return { ...state, exportFormat: action.payload as "png" | "jpg" | "webp", updatedAt: now };
    case "SET_EXPORT_QUALITY":
      return { ...state, exportQuality: action.payload as number, updatedAt: now };

    /* ── Undo whole state ── */
    case "RESTORE_STATE":
      return { ...(action.payload as PhotoProjectState), updatedAt: now };

    /* ── Reset ── */
    case "RESET_ALL":
      return createDefaultPhotoState(state.id, state.name, state.sourceUrl, state.sourceWidth, state.sourceHeight);

    default:
      return state;
  }
}

/* ════════════════════════════════════════════════════════════════
   Context
   ════════════════════════════════════════════════════════════════ */

interface PhotoEditorContextValue {
  state: PhotoProjectState;
  dispatch: React.Dispatch<PhotoEditorAction>;
  // Convenience
  setCrop: (crop: Partial<CropState>) => void;
  setCropAspect: (ar: string | null) => void;
  rotateLeft: () => void;
  rotateRight: () => void;
  flipH: () => void;
  flipV: () => void;
  setTransform: (t: Partial<TransformState>) => void;
  setAdjustment: (key: keyof Adjustments, value: number) => void;
  resetAdjustments: () => void;
  resetAdjustment: (key: keyof Adjustments) => void;
  setFilter: (f: Partial<FilterState>) => void;
  clearFilter: () => void;
  setMask: (m: Partial<MaskState>) => void;
  addRetouchSpot: (spot: RetouchSpot) => void;
  removeRetouchSpot: (id: string) => void;
  setBackground: (b: Partial<BackgroundState>) => void;
  addTextLayer: (layer: TextLayer) => void;
  updateTextLayer: (id: string, updates: Partial<TextLayer>) => void;
  removeTextLayer: (id: string) => void;
  addStickerLayer: (layer: StickerLayer) => void;
  updateStickerLayer: (id: string, updates: Partial<StickerLayer>) => void;
  removeStickerLayer: (id: string) => void;
  addKeyframe: (kf: AnimationKeyframe) => void;
  updateKeyframe: (id: string, updates: Partial<AnimationKeyframe>) => void;
  removeKeyframe: (id: string) => void;
  // Undo/redo
  pushUndo: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const PhotoEditorContext = createContext<PhotoEditorContextValue | null>(null);

export function usePhotoEditor(): PhotoEditorContextValue {
  const ctx = useContext(PhotoEditorContext);
  if (!ctx) throw new Error("usePhotoEditor must be inside PhotoEditorProvider");
  return ctx;
}

/* ════════════════════════════════════════════════════════════════
   Provider
   ════════════════════════════════════════════════════════════════ */

const UNDO_LIMIT = 50;

export function PhotoEditorProvider({ initialState, children }: { initialState: PhotoProjectState; children: ReactNode }) {
  const [state, dispatch] = useReducer(photoReducer, initialState);
  const undoStackRef = useRef<PhotoProjectState[]>([]);
  const redoStackRef = useRef<PhotoProjectState[]>([]);

  const pushUndo = useCallback(() => {
    undoStackRef.current.push(JSON.parse(JSON.stringify(state)));
    if (undoStackRef.current.length > UNDO_LIMIT) undoStackRef.current.shift();
    redoStackRef.current = [];
  }, [state]);

  const undo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (prev) {
      redoStackRef.current.push(JSON.parse(JSON.stringify(state)));
      dispatch({ type: "RESTORE_STATE", payload: prev });
    }
  }, [state]);

  const redo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (next) {
      undoStackRef.current.push(JSON.parse(JSON.stringify(state)));
      dispatch({ type: "RESTORE_STATE", payload: next });
    }
  }, [state]);

  const setCrop = useCallback((c: Partial<CropState>) => dispatch({ type: "SET_CROP", payload: c }), []);
  const setCropAspect = useCallback((ar: string | null) => dispatch({ type: "SET_CROP_ASPECT", payload: ar }), []);
  const rotateLeft = useCallback(() => dispatch({ type: "ROTATE_LEFT" }), []);
  const rotateRight = useCallback(() => dispatch({ type: "ROTATE_RIGHT" }), []);
  const flipH = useCallback(() => dispatch({ type: "FLIP_H" }), []);
  const flipV = useCallback(() => dispatch({ type: "FLIP_V" }), []);
  const setTransform = useCallback((t: Partial<TransformState>) => dispatch({ type: "SET_TRANSFORM", payload: t }), []);
  const setAdjustment = useCallback((key: keyof Adjustments, value: number) => dispatch({ type: "SET_ADJUSTMENT", payload: { key, value } }), []);
  const resetAdjustments = useCallback(() => dispatch({ type: "RESET_ADJUSTMENTS" }), []);
  const resetAdjustment = useCallback((key: keyof Adjustments) => dispatch({ type: "RESET_ADJUSTMENT", payload: key }), []);
  const setFilter = useCallback((f: Partial<FilterState>) => dispatch({ type: "SET_FILTER", payload: f }), []);
  const clearFilter = useCallback(() => dispatch({ type: "CLEAR_FILTER" }), []);
  const setMask = useCallback((m: Partial<MaskState>) => dispatch({ type: "SET_MASK", payload: m }), []);
  const addRetouchSpot = useCallback((spot: RetouchSpot) => dispatch({ type: "ADD_RETUCH_SPOT", payload: spot }), []);
  const removeRetouchSpot = useCallback((id: string) => dispatch({ type: "REMOVE_RETUCH_SPOT", payload: id }), []);
  const setBackground = useCallback((b: Partial<BackgroundState>) => dispatch({ type: "SET_BACKGROUND", payload: b }), []);
  const addTextLayer = useCallback((layer: TextLayer) => dispatch({ type: "ADD_TEXT_LAYER", payload: layer }), []);
  const updateTextLayer = useCallback((id: string, updates: Partial<TextLayer>) => dispatch({ type: "UPDATE_TEXT_LAYER", payload: { id, updates } }), []);
  const removeTextLayer = useCallback((id: string) => dispatch({ type: "REMOVE_TEXT_LAYER", payload: id }), []);
  const addStickerLayer = useCallback((layer: StickerLayer) => dispatch({ type: "ADD_STICKER_LAYER", payload: layer }), []);
  const updateStickerLayer = useCallback((id: string, updates: Partial<StickerLayer>) => dispatch({ type: "UPDATE_STICKER_LAYER", payload: { id, updates } }), []);
  const removeStickerLayer = useCallback((id: string) => dispatch({ type: "REMOVE_STICKER_LAYER", payload: id }), []);
  const addKeyframe = useCallback((kf: AnimationKeyframe) => dispatch({ type: "ADD_KEYFRAME", payload: kf }), []);
  const updateKeyframe = useCallback((id: string, updates: Partial<AnimationKeyframe>) => dispatch({ type: "UPDATE_KEYFRAME", payload: { id, updates } }), []);
  const removeKeyframe = useCallback((id: string) => dispatch({ type: "REMOVE_KEYFRAME", payload: id }), []);

  const value: PhotoEditorContextValue = {
    state, dispatch,
    setCrop, setCropAspect, rotateLeft, rotateRight, flipH, flipV, setTransform,
    setAdjustment, resetAdjustments, resetAdjustment,
    setFilter, clearFilter,
    setMask,
    addRetouchSpot, removeRetouchSpot,
    setBackground,
    addTextLayer, updateTextLayer, removeTextLayer,
    addStickerLayer, updateStickerLayer, removeStickerLayer,
    addKeyframe, updateKeyframe, removeKeyframe,
    pushUndo, undo, redo,
    canUndo: undoStackRef.current.length > 0,
    canRedo: redoStackRef.current.length > 0,
  };

  return <PhotoEditorContext.Provider value={value}>{children}</PhotoEditorContext.Provider>;
}

/* ── Needed for ref access ── */
import { useRef } from "react";
