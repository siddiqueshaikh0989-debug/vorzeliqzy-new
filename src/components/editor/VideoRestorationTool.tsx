import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Wand2, RotateCcw, Play, Pause } from "lucide-react";

type Tab = "denoise" | "flicker" | "deinterlace" | "sharpen" | "lens" | "chromatic";

interface SliderSetting {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
}

const TABS: { key: Tab; label: string }[] = [
  { key: "denoise", label: "Denoise" },
  { key: "flicker", label: "Flicker" },
  { key: "deinterlace", label: "Deinterlace" },
  { key: "sharpen", label: "Sharpen" },
  { key: "lens", label: "Lens Fix" },
  { key: "chromatic", label: "Chromatic" },
];

const DEFAULT_SETTINGS: Record<Tab, SliderSetting[]> = {
  denoise: [
    { label: "Strength", value: 50, min: 0, max: 100 },
    { label: "Detail Preservation", value: 70, min: 0, max: 100 },
    { label: "Temporal Smoothing", value: 40, min: 0, max: 100 },
    { label: "Luminance", value: 60, min: 0, max: 100 },
    { label: "Chrominance", value: 80, min: 0, max: 100 },
  ],
  flicker: [
    { label: "Detection Strength", value: 60, min: 0, max: 100 },
    { label: "Correction Amount", value: 70, min: 0, max: 100 },
    { label: "Smoothing", value: 50, min: 0, max: 100 },
    { label: "Frame Averaging", value: 30, min: 0, max: 100 },
  ],
  deinterlace: [
    { label: "Mode", value: 2, min: 1, max: 3, step: 1 },
    { label: "Field Detection", value: 80, min: 0, max: 100 },
    { label: "Motion Compensation", value: 60, min: 0, max: 100 },
    { label: "Edge Smoothing", value: 40, min: 0, max: 100 },
  ],
  sharpen: [
    { label: "Amount", value: 50, min: 0, max: 100 },
    { label: "Radius", value: 40, min: 0, max: 100 },
    { label: "Threshold", value: 20, min: 0, max: 100 },
    { label: "Edge Only", value: 0, min: 0, max: 100 },
    { label: "Detail Enhancement", value: 60, min: 0, max: 100 },
  ],
  lens: [
    { label: "Barrel Correction", value: 30, min: 0, max: 100 },
    { label: "Pincushion", value: 10, min: 0, max: 100 },
    { label: "Vignette Removal", value: 40, min: 0, max: 100 },
    { label: "Edge Rolloff", value: 50, min: 0, max: 100 },
    { label: "Geometric Distortion", value: 20, min: 0, max: 100 },
  ],
  chromatic: [
    { label: "Red/Cyan Offset", value: 15, min: 0, max: 100 },
    { label: "Blue/Yellow Offset", value: 12, min: 0, max: 100 },
    { label: "Edge Correction", value: 70, min: 0, max: 100 },
    { label: "Purple Fringe", value: 30, min: 0, max: 100 },
    { label: "Auto Detect", value: 80, min: 0, max: 100 },
  ],
};

const MODE_LABELS: Record<string, string> = { "1": "Simple", "2": "Advanced", "3": "Motion Adaptive" };

export default function VideoRestorationTool() {
  const { setActivePanel } = useEditor();
  const [tab, setTab] = useState<Tab>("denoise");
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [processing, setProcessing] = useState(false);
  const [applied, setApplied] = useState<Record<Tab, boolean>>({
    denoise: false, flicker: false, deinterlace: false, sharpen: false, lens: false, chromatic: false,
  });

  const updateSetting = (tabKey: Tab, idx: number, val: number) => {
    setSettings((prev) => ({
      ...prev,
      [tabKey]: prev[tabKey].map((s, i) => (i === idx ? { ...s, value: val } : s)),
    }));
  };

  const resetTab = () => setSettings((prev) => ({ ...prev, [tab]: DEFAULT_SETTINGS[tab] }));

  const apply = () => {
    setProcessing(true);
    setTimeout(() => {
      setProcessing(false);
      setApplied((prev) => ({ ...prev, [tab]: true }));
    }, 1500);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500/20 to-pink-600/20 flex items-center justify-center">
            <Wand2 size={16} className="text-rose-400" />
          </div>
          <span className="text-white font-semibold text-sm">Video Restoration</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-medium">PREMIUM</span>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1 border-b border-[#1a1a1a]">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              tab === t.key
                ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5"
            }`}
          >
            {t.label}
            {applied[t.key] && <span className="w-1.5 h-1.5 rounded-full bg-green-400 ml-1" />}
          </button>
        ))}
      </div>

      {/* Settings */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {settings[tab].map((s, idx) => (
          <div key={s.label}>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] text-gray-400">{s.label}</label>
              <span className="text-[10px] text-gray-300 font-mono">
                {tab === "deinterlace" && s.label === "Mode" ? MODE_LABELS[String(s.value)] || s.value : s.value}
              </span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step || 1}
              value={s.value}
              onChange={(e) => updateSetting(tab, idx, Number(e.target.value))}
              className="w-full h-1 accent-rose-500"
            />
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="p-3 border-t border-[#222] space-y-2">
        <div className="flex gap-2">
          <button
            onClick={apply}
            disabled={processing}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
              processing
                ? "bg-rose-500/10 text-rose-400/50"
                : "bg-gradient-to-r from-rose-500 to-pink-600 text-white hover:brightness-110"
            }`}
          >
            {processing ? (
              <><RotateCcw size={14} className="animate-spin" /> Processing...</>
            ) : (
              <><Play size={14} /> Apply Restoration</>
            )}
          </button>
          <button onClick={resetTab} className="px-4 py-2 rounded-xl text-xs font-medium border border-[#333] text-gray-400 hover:text-white hover:border-[#444] transition-all">
            Reset
          </button>
        </div>
        <button
          onClick={() => {
            setSettings(DEFAULT_SETTINGS);
            setApplied({ denoise: false, flicker: false, deinterlace: false, sharpen: false, lens: false, chromatic: false });
          }}
          className="w-full py-1.5 text-[10px] text-gray-500 hover:text-gray-300 transition-all"
        >
          Reset All
        </button>
      </div>
    </div>
  );
}
