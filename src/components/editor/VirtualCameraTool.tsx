import { useState, useCallback } from "react";
import {
  Camera,
  RotateCcw,
  Check,
  Move,
  ZoomIn,
  RotateCw,
} from "lucide-react";
import { useEditor } from "./EditorContext";

interface CameraPreset {
  id: string;
  name: string;
  description: string;
  icon: string;
  camera: { x: number; y: number; scale: number; rotation: number };
  tier: "free" | "premium" | "premium_plus";
}

const CAMERA_PRESETS: CameraPreset[] = [
  // FREE
  { id: "static", name: "Static", description: "No camera movement", icon: "Camera", camera: { x: 0, y: 0, scale: 100, rotation: 0 }, tier: "free" },
  { id: "zoom-in", name: "Zoom In", description: "Slow zoom into center", icon: "ZoomIn", camera: { x: 0, y: 0, scale: 130, rotation: 0 }, tier: "free" },
  { id: "zoom-out", name: "Zoom Out", description: "Slow zoom out from center", icon: "ZoomIn", camera: { x: 0, y: 0, scale: 80, rotation: 0 }, tier: "free" },
  { id: "pan-right", name: "Pan Right", description: "Smooth pan to the right", icon: "Move", camera: { x: 30, y: 0, scale: 100, rotation: 0 }, tier: "free" },
  { id: "pan-left", name: "Pan Left", description: "Smooth pan to the left", icon: "Move", camera: { x: -30, y: 0, scale: 100, rotation: 0 }, tier: "free" },
  { id: "pan-up", name: "Pan Up", description: "Smooth pan upward", icon: "Move", camera: { x: 0, y: -20, scale: 100, rotation: 0 }, tier: "free" },
  { id: "pan-down", name: "Pan Down", description: "Smooth pan downward", icon: "Move", camera: { x: 0, y: 20, scale: 100, rotation: 0 }, tier: "free" },
  { id: "rotate-cw", name: "Rotate CW", description: "Clockwise rotation", icon: "RotateCw", camera: { x: 0, y: 0, scale: 100, rotation: 15 }, tier: "free" },
  // PREMIUM
  { id: "dramatic-zoom", name: "Dramatic Zoom", description: "Fast zoom for impact", icon: "ZoomIn", camera: { x: 0, y: 0, scale: 160, rotation: 0 }, tier: "premium" },
  { id: "ken-burns", name: "Ken Burns", description: "Classic documentary movement", icon: "Move", camera: { x: 15, y: -10, scale: 120, rotation: 0 }, tier: "premium" },
  { id: "orbit", name: "Orbit", description: "Circular camera orbit", icon: "RotateCw", camera: { x: 0, y: 0, scale: 110, rotation: 360 }, tier: "premium" },
  { id: "shake", name: "Camera Shake", description: "Handheld camera effect", icon: "Camera", camera: { x: 2, y: 1, scale: 102, rotation: 1 }, tier: "premium" },
  { id: "dolly-in", name: "Dolly In", description: "Push in with perspective", icon: "ZoomIn", camera: { x: 0, y: -5, scale: 140, rotation: 0 }, tier: "premium" },
  { id: "dolly-out", name: "Dolly Out", description: "Pull out with perspective", icon: "ZoomIn", camera: { x: 0, y: 5, scale: 85, rotation: 0 }, tier: "premium" },
  // PREMIUM+
  { id: "multi-cam", name: "Multi-Camera", description: "Switch between angles", icon: "Camera", camera: { x: 0, y: 0, scale: 100, rotation: 0 }, tier: "premium_plus" },
  { id: "ai-camera", name: "AI Camera", description: "Intelligent auto-framing", icon: "Camera", camera: { x: 0, y: 0, scale: 115, rotation: 0 }, tier: "premium_plus" },
];

export function VirtualCameraTool({ onClose }: { onClose: () => void }) {
  const { selectedClipId, getSelectedClip, updateClipTransform, setKeyframeData } = useEditor();
  const clip = getSelectedClip();

  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [cameraX, setCameraX] = useState(0);
  const [cameraY, setCameraY] = useState(0);
  const [cameraScale, setCameraScale] = useState(100);
  const [cameraRotation, setCameraRotation] = useState(0);
  const [duration, setDuration] = useState(2);

  const selectedPreset = CAMERA_PRESETS.find((p) => p.id === selectedPresetId);

  const selectPreset = useCallback((preset: CameraPreset) => {
    setSelectedPresetId(preset.id);
    setCameraX(preset.camera.x);
    setCameraY(preset.camera.y);
    setCameraScale(preset.camera.scale);
    setCameraRotation(preset.camera.rotation);
  }, []);

  const resetCamera = useCallback(() => {
    setSelectedPresetId(null);
    setCameraX(0);
    setCameraY(0);
    setCameraScale(100);
    setCameraRotation(0);
    setDuration(2);
  }, []);

  const applyCamera = useCallback(() => {
    if (!clip) return;
    const dur = clip.durationSec;
    const keyframes = [
      {
        id: `cam_x_${Date.now()}_0`, time: 0, property: "x", value: 0, ease: "smooth" as const,
      },
      {
        id: `cam_x_${Date.now()}_1`, time: dur, property: "x", value: cameraX, ease: "smooth" as const,
      },
      {
        id: `cam_y_${Date.now()}_0`, time: 0, property: "y", value: 0, ease: "smooth" as const,
      },
      {
        id: `cam_y_${Date.now()}_1`, time: dur, property: "y", value: cameraY, ease: "smooth" as const,
      },
      {
        id: `cam_s_${Date.now()}_0`, time: 0, property: "scale", value: 100, ease: "smooth" as const,
      },
      {
        id: `cam_s_${Date.now()}_1`, time: dur, property: "scale", value: cameraScale, ease: "smooth" as const,
      },
      {
        id: `cam_r_${Date.now()}_0`, time: 0, property: "rotation", value: 0, ease: "smooth" as const,
      },
      {
        id: `cam_r_${Date.now()}_1`, time: dur, property: "rotation", value: cameraRotation, ease: "smooth" as const,
      },
    ];
    setKeyframeData(clip.id, [...(clip.keyframeData ?? []), ...keyframes]);
    onClose();
  }, [clip, cameraX, cameraY, cameraScale, cameraRotation, setKeyframeData, onClose]);

  return (
    <div className="flex flex-col max-h-[70vh] overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <Camera className="size-4 text-gold" />
        <span className="text-[11px] font-bold text-foreground/70">Virtual Camera</span>
        <div className="flex-1" />
        <button type="button" onClick={resetCamera} className="flex items-center gap-1 rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[8px] font-bold text-muted-foreground/50">
          <RotateCcw className="size-2.5" /> Reset
        </button>
      </div>

      {/* Presets grid */}
      <div className="grid grid-cols-3 gap-1.5 px-3 pb-2">
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => selectPreset(preset)}
            className={`flex flex-col items-center rounded-xl border p-2 transition-all active:scale-95 ${
              selectedPresetId === preset.id
                ? "border-gold/40 bg-gold/10"
                : "border-border/15 hover:border-border/30"
            }`}
          >
            <Camera className="size-4 text-foreground/30 mb-1" />
            <span className="text-[8px] font-bold text-foreground/60">{preset.name}</span>
            <span className="text-[6px] text-muted-foreground/35 mt-0.5">{preset.description}</span>
            {preset.tier !== "free" && (
              <span className="text-[6px] text-gold/60 mt-0.5 uppercase">{preset.tier === "premium" ? "PRO" : "PRO+"}</span>
            )}
          </button>
        ))}
      </div>

      {/* Manual controls */}
      <div className="space-y-0 border-t border-border/15">
        {/* Position */}
        <div className="px-4 py-2">
          <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50 mb-2">Camera Position</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "X", value: cameraX, set: setCameraX, min: -100, max: 100 },
              { label: "Y", value: cameraY, set: setCameraY, min: -100, max: 100 },
            ].map(({ label, value, set, min, max }) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] text-muted-foreground/60">{label} Position</span>
                  <span className="text-[9px] tabular-nums text-muted-foreground/50">{value > 0 ? "+" : ""}{value}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={value}
                  onChange={(e) => set(Number(e.target.value))}
                  className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Scale */}
        <div className="px-4 py-2 border-t border-border/15">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] text-muted-foreground/60">Zoom</span>
            <span className="text-[9px] tabular-nums text-muted-foreground/50">{cameraScale}%</span>
          </div>
          <input
            type="range"
            min={20}
            max={300}
            value={cameraScale}
            onChange={(e) => setCameraScale(Number(e.target.value))}
            className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
          />
        </div>

        {/* Rotation */}
        <div className="px-4 py-2 border-t border-border/15">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] text-muted-foreground/60">Rotation</span>
            <span className="text-[9px] tabular-nums text-muted-foreground/50">{cameraRotation}°</span>
          </div>
          <input
            type="range"
            min={-360}
            max={360}
            value={cameraRotation}
            onChange={(e) => setCameraRotation(Number(e.target.value))}
            className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer"
          />
          <div className="flex gap-1 mt-1.5">
            {[-180, -90, -45, 0, 45, 90, 180].map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => setCameraRotation(deg)}
                className={`flex-1 rounded-lg border py-1 text-[7px] font-medium transition-all ${
                  cameraRotation === deg
                    ? "border-gold/30 bg-gold/10 text-gold"
                    : "border-border/15 text-muted-foreground/40"
                }`}
              >
                {deg}°
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Apply */}
      <div className="px-3 pb-3 pt-2">
        <button
          type="button"
          onClick={applyCamera}
          disabled={!clip}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gold/15 border border-gold/25 py-2.5 text-[10px] font-bold text-gold disabled:opacity-30 active:scale-98 transition-all"
        >
          <Check className="size-3.5" />
          Apply Camera Movement
        </button>
      </div>
    </div>
  );
}
