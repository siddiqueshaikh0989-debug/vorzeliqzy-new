import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Layout, Save, RotateCcw, Maximize2, Minimize2, Eye, EyeOff, GripVertical } from "lucide-react";

interface PanelLayout {
  id: string;
  name: string;
  icon: string;
  visible: boolean;
  position: "left" | "right" | "bottom" | "top";
  size: number;
}

const DEFAULT_LAYOUTS: { id: string; name: string; description: string }[] = [
  { id: "editing", name: "Editing", description: "Optimized for general editing" },
  { id: "color", name: "Color Grade", description: "Maximized scopes and color panels" },
  { id: "audio", name: "Audio Mix", description: "Expanded audio workspace" },
  { id: "captions", name: "Captions", description: "Focused caption editing" },
  { id: "motion-graphics", name: "Motion Graphics", description: "Motion and text design" },
];

const DEFAULT_PANELS: PanelLayout[] = [
  { id: "timeline", name: "Timeline", icon: "🎬", visible: true, position: "bottom", size: 30 },
  { id: "preview", name: "Preview", icon: "👁️", visible: true, position: "right", size: 50 },
  { id: "media-bin", name: "Media Bin", icon: "📁", visible: true, position: "left", size: 25 },
  { id: "inspector", name: "Inspector", icon: "🔍", visible: true, position: "right", size: 25 },
  { id: "audio-mixer", name: "Audio Mixer", icon: "🎚️", visible: false, position: "bottom", size: 20 },
  { id: "scopes", name: "Video Scopes", icon: "📊", visible: false, position: "right", size: 30 },
  { id: "effects", name: "Effects", icon: "✨", visible: false, position: "left", size: 25 },
  { id: "captions-panel", name: "Captions", icon: "📝", visible: false, position: "bottom", size: 25 },
];

export default function WorkspaceCustomizer() {
  const { setActivePanel } = useEditor();
  const [panels, setPanels] = useState<PanelLayout[]>(DEFAULT_PANELS);
  const [activeLayout, setActiveLayout] = useState("editing");
  const [saved, setSaved] = useState(false);

  const togglePanel = (id: string) => {
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, visible: !p.visible } : p)));
  };

  const updatePanelSize = (id: string, size: number) => {
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, size } : p)));
  };

  const updatePanelPosition = (id: string, position: PanelLayout["position"]) => {
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, position } : p)));
  };

  const saveLayout = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const resetLayout = () => {
    setPanels(DEFAULT_PANELS);
    setActiveLayout("editing");
  };

  const positions: PanelLayout["position"][] = ["left", "right", "top", "bottom"];

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/20 to-purple-600/20 flex items-center justify-center">
            <Layout size={16} className="text-violet-400" />
          </div>
          <span className="text-white font-semibold text-sm">Workspace</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">FREE</span>
      </div>

      {/* Saved Layouts */}
      <div className="px-3 py-3 border-b border-[#1a1a1a]">
        <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Saved Layouts</p>
        <div className="flex gap-1.5 overflow-x-auto">
          {DEFAULT_LAYOUTS.map((layout) => (
            <button
              key={layout.id}
              onClick={() => setActiveLayout(layout.id)}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl border text-center min-w-[80px] transition-all ${
                activeLayout === layout.id
                  ? "border-violet-500/50 bg-violet-500/10"
                  : "border-[#222] bg-[#111] hover:border-[#333]"
              }`}
            >
              <span className="text-[10px] text-white font-medium">{layout.name}</span>
              <span className="text-[9px] text-gray-500">{layout.description}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Panel List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Panel Visibility & Position</p>
        {panels.map((panel) => (
          <div key={panel.id} className="bg-[#111] rounded-xl border border-[#222] p-3">
            <div className="flex items-center gap-2">
              <GripVertical size={12} className="text-gray-600" />
              <span className="text-sm">{panel.icon}</span>
              <span className="text-xs text-white font-medium flex-1">{panel.name}</span>
              <button
                onClick={() => togglePanel(panel.id)}
                className={`p-1.5 rounded-lg transition-all ${panel.visible ? "bg-violet-500/15 text-violet-400" : "bg-[#1a1a1a] text-gray-500"}`}
              >
                {panel.visible ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
            </div>
            {panel.visible && (
              <div className="mt-2 pt-2 border-t border-[#1a1a1a] flex items-center gap-2">
                <div className="flex gap-1">
                  {positions.map((pos) => (
                    <button
                      key={pos}
                      onClick={() => updatePanelPosition(panel.id, pos)}
                      className={`px-2 py-0.5 rounded text-[9px] font-medium transition-all ${
                        panel.position === pos
                          ? "bg-violet-500/20 text-violet-400 border border-violet-500/30"
                          : "bg-[#1a1a1a] text-gray-500 hover:text-gray-300 border border-transparent"
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
                <div className="flex-1 flex items-center gap-2">
                  <span className="text-[9px] text-gray-500">Size:</span>
                  <input
                    type="range"
                    min={15}
                    max={60}
                    value={panel.size}
                    onChange={(e) => updatePanelSize(panel.id, Number(e.target.value))}
                    className="flex-1 h-1 accent-violet-500"
                  />
                  <span className="text-[9px] text-gray-400 w-8 text-right">{panel.size}%</span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="p-3 border-t border-[#222] flex gap-2">
        <button
          onClick={saveLayout}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium transition-all ${
            saved
              ? "bg-green-500/20 text-green-400 border border-green-500/30"
              : "bg-violet-500/20 text-violet-400 border border-violet-500/30 hover:bg-violet-500/30"
          }`}
        >
          {saved ? <><RotateCcw size={12} /> Saved!</> : <><Save size={12} /> Save Layout</>}
        </button>
        <button
          onClick={resetLayout}
          className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border border-[#333] text-gray-400 hover:text-white hover:border-[#444] transition-all"
        >
          <RotateCcw size={12} />
          Reset
        </button>
      </div>
    </div>
  );
}
