import { useState } from "react";
import {
  Play, Pause, Plus, Trash2, Copy, Settings, ChevronDown, ChevronRight,
  Zap, ArrowRight, CheckCircle, RotateCcw, Workflow, Save, Edit,
} from "lucide-react";
import { useEditor } from "./EditorContext";

interface MacroStep {
  id: string;
  action: string;
  label: string;
  params: Record<string, string>;
}

interface Macro {
  id: string;
  name: string;
  steps: MacroStep[];
  createdAt: number;
  runCount: number;
  lastRun?: number;
}

const AVAILABLE_ACTIONS = [
  { action: "add-effect", label: "Add Effect", params: ["effectName"] },
  { action: "set-filter", label: "Apply Filter", params: ["filterName"] },
  { action: "adjust-color", label: "Color Adjust", params: ["property", "value"] },
  { action: "set-speed", label: "Set Speed", params: ["speed"] },
  { action: "add-text", label: "Add Text Layer", params: ["text", "position"] },
  { action: "set-volume", label: "Set Volume", params: ["volume"] },
  { action: "add-transition", label: "Add Transition", params: ["type"] },
  { action: "add-captions", label: "Generate Captions", params: ["language"] },
  { action: "crop", label: "Crop to Ratio", params: ["ratio"] },
  { action: "export", label: "Export Project", params: ["resolution", "format"] },
];

const PRESET_MACROS: Macro[] = [
  {
    id: "preset_vlog",
    name: "Vlog Pipeline",
    steps: [
      { id: "s1", action: "add-captions", label: "Generate Captions", params: { language: "en" } },
      { id: "s2", action: "set-filter", label: "Apply Warm Filter", params: { filterName: "Warm" } },
      { id: "s3", action: "adjust-color", label: "Boost Saturation", params: { property: "saturation", value: "15" } },
      { id: "s4", action: "add-text", label: "Add Title", params: { text: "Episode Title", position: "top" } },
      { id: "s5", action: "export", label: "Export 1080p", params: { resolution: "1080p", format: "mp4" } },
    ],
    createdAt: Date.now() - 86400000,
    runCount: 0,
  },
  {
    id: "preset_gaming",
    name: "Gaming Montage",
    steps: [
      { id: "s1", action: "add-effect", label: "Add Shake Effect", params: { effectName: "Shake" } },
      { id: "s2", action: "add-effect", label: "Add Flash on Cuts", params: { effectName: "Flash" } },
      { id: "s3", action: "set-speed", label: "Set Speed 1.5x", params: { speed: "1.5" } },
      { id: "s4", action: "add-text", label: "Add Kill Counter", params: { text: "0", position: "top-right" } },
      { id: "s5", action: "export", label: "Export 1080p 60fps", params: { resolution: "1080p", format: "mp4" } },
    ],
    createdAt: Date.now() - 172800000,
    runCount: 0,
  },
  {
    id: "preset_clean",
    name: "Clean Tutorial",
    steps: [
      { id: "s1", action: "add-captions", label: "Generate Captions", params: { language: "en" } },
      { id: "s2", action: "adjust-color", label: "Balance Exposure", params: { property: "brightness", value: "5" } },
      { id: "s3", action: "set-volume", label: "Normalize Audio", params: { volume: "85" } },
      { id: "s4", action: "export", label: "Export 1080p", params: { resolution: "1080p", format: "mp4" } },
    ],
    createdAt: Date.now() - 259200000,
    runCount: 0,
  },
];

export function EditingMacrosTool({ onClose }: { onClose: () => void }) {
  const { tracks } = useEditor();
  const [macros, setMacros] = useState<Macro[]>(PRESET_MACROS);
  const [selectedMacro, setSelectedMacro] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newMacroName, setNewMacroName] = useState("");
  const [newMacroSteps, setNewMacroSteps] = useState<MacroStep[]>([]);
  const [expandedMacro, setExpandedMacro] = useState<string | null>(null);
  const [runningMacro, setRunningMacro] = useState<string | null>(null);

  const runMacro = (macro: Macro) => {
    setRunningMacro(macro.id);
    // Simulate sequential execution of each step
    let stepIndex = 0;
    const interval = setInterval(() => {
      stepIndex++;
      if (stepIndex >= macro.steps.length) {
        clearInterval(interval);
        setRunningMacro(null);
        setMacros((prev) =>
          prev.map((m) =>
            m.id === macro.id ? { ...m, runCount: m.runCount + 1, lastRun: Date.now() } : m
          )
        );
      }
    }, 600);
  };

  const deleteMacro = (id: string) => {
    setMacros((prev) => prev.filter((m) => m.id !== id));
    if (selectedMacro === id) setSelectedMacro(null);
  };

  const duplicateMacro = (macro: Macro) => {
    const dup: Macro = {
      ...JSON.parse(JSON.stringify(macro)),
      id: `macro_${Date.now()}`,
      name: `${macro.name} (Copy)`,
      createdAt: Date.now(),
      runCount: 0,
    };
    setMacros((prev) => [...prev, dup]);
  };

  const createMacro = () => {
    if (!newMacroName.trim()) return;
    const newMacro: Macro = {
      id: `macro_${Date.now()}`,
      name: newMacroName.trim(),
      steps: newMacroSteps,
      createdAt: Date.now(),
      runCount: 0,
    };
    setMacros((prev) => [...prev, newMacro]);
    setNewMacroName("");
    setNewMacroSteps([]);
    setIsCreating(false);
  };

  const addStepToNew = (action: string, label: string) => {
    setNewMacroSteps((prev) => [
      ...prev,
      { id: `step_${Date.now()}`, action, label, params: {} },
    ]);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/15 flex items-center justify-between">
        <div>
          <h4 className="text-[11px] font-bold">Editing Macros</h4>
          <p className="text-[9px] text-muted-foreground">{macros.length} saved workflows</p>
        </div>
        <button
          type="button"
          onClick={() => setIsCreating(!isCreating)}
          className="flex items-center gap-1 rounded-lg bg-primary/10 border border-primary/20 px-2.5 py-1.5 text-[10px] font-semibold text-primary"
        >
          <Plus className="size-3" /> New Macro
        </button>
      </div>

      {/* Create mode */}
      {isCreating && (
        <div className="px-4 py-3 border-b border-border/15 bg-surface/50">
          <input
            autoFocus
            value={newMacroName}
            onChange={(e) => setNewMacroName(e.target.value)}
            placeholder="Macro name..."
            className="w-full vz-input px-3 py-2 text-sm mb-2"
          />
          <h5 className="text-[9px] font-bold uppercase text-muted-foreground mb-1.5">Add Steps</h5>
          <div className="flex flex-wrap gap-1 mb-2">
            {AVAILABLE_ACTIONS.map((a) => (
              <button
                key={a.action}
                type="button"
                onClick={() => addStepToNew(a.action, a.label)}
                className="rounded-full bg-surface border border-border/15 px-2 py-1 text-[8px] font-medium text-muted-foreground hover:text-foreground hover:bg-surface-raised transition-all"
              >
                + {a.label}
              </button>
            ))}
          </div>
          {newMacroSteps.length > 0 && (
            <div className="space-y-1 mb-2">
              {newMacroSteps.map((step, i) => (
                <div key={step.id} className="flex items-center gap-2 bg-surface rounded-lg px-2 py-1.5">
                  <span className="text-[8px] text-muted-foreground w-4">{i + 1}</span>
                  <ArrowRight className="size-2.5 text-primary" />
                  <span className="text-[10px] font-medium flex-1">{step.label}</span>
                  <button type="button" onClick={() => setNewMacroSteps((prev) => prev.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-400">
                    <Trash2 className="size-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={createMacro} disabled={!newMacroName.trim() || newMacroSteps.length === 0} className="flex-1 vz-btn-gold py-2 text-[10px] disabled:opacity-40">Save Macro</button>
            <button type="button" onClick={() => { setIsCreating(false); setNewMacroSteps([]); setNewMacroName(""); }} className="px-3 py-2 rounded-xl bg-surface border border-border text-[10px] text-muted-foreground">Cancel</button>
          </div>
        </div>
      )}

      {/* Macros List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {macros.length === 0 ? (
          <div className="text-center py-8">
            <Workflow className="size-8 text-muted-foreground/20 mx-auto mb-2" />
            <p className="text-[11px] text-muted-foreground/40">No macros yet</p>
          </div>
        ) : (
          macros.map((macro) => (
            <div key={macro.id} className="vz-card overflow-hidden">
              <div className="flex items-center gap-2.5 p-3">
                <div className="grid size-8 place-items-center rounded-lg bg-primary/10">
                  <Workflow className="size-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold truncate">{macro.name}</p>
                  <p className="text-[8px] text-muted-foreground">{macro.steps.length} steps · Run {macro.runCount}×</p>
                </div>
                <div className="flex items-center gap-1">
                  {runningMacro === macro.id ? (
                    <div className="size-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => runMacro(macro)}
                      className="size-6 grid place-items-center rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                      title="Run macro"
                    >
                      <Play className="size-3" fill="currentColor" />
                    </button>
                  )}
                  <button type="button" onClick={() => setExpandedMacro(expandedMacro === macro.id ? null : macro.id)} className="size-6 grid place-items-center rounded-lg hover:bg-surface-raised text-muted-foreground">
                    {expandedMacro === macro.id ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                  </button>
                </div>
              </div>
              {/* Expanded steps */}
              {expandedMacro === macro.id && (
                <div className="border-t border-border/15 px-3 py-2 space-y-1 bg-surface/30">
                  {macro.steps.map((step, i) => (
                    <div key={step.id} className="flex items-center gap-2 py-1">
                      <span className="text-[8px] text-muted-foreground w-3">{i + 1}.</span>
                      <ArrowRight className="size-2.5 text-primary/50" />
                      <span className="text-[10px]">{step.label}</span>
                    </div>
                  ))}
                  <div className="flex gap-1 pt-1.5">
                    <button type="button" onClick={() => duplicateMacro(macro)} className="flex items-center gap-1 rounded-lg bg-surface border border-border px-2 py-1 text-[8px] text-muted-foreground hover:text-foreground">
                      <Copy className="size-2.5" /> Duplicate
                    </button>
                    <button type="button" onClick={() => deleteMacro(macro.id)} className="flex items-center gap-1 rounded-lg bg-surface border border-border px-2 py-1 text-[8px] text-red-400 hover:bg-red-500/10">
                      <Trash2 className="size-2.5" /> Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
