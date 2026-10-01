import { useState, useCallback } from "react";
import {
  GitBranch, Plus, Trash2, Copy, Check, X, Play,
  RotateCcw, ChevronDown, ChevronRight, Eye, Split,
  ArrowLeftRight, Layers, Clock, Star,
} from "lucide-react";

/* ─── Types ─── */

interface ABVersion {
  id: string;
  name: string;
  description: string;
  label: "A" | "B" | "C" | string;
  color: string;
  active: boolean;
  createdAt: number;
  changes: string[];
  locked: boolean;
}

/* ─── Component ─── */

export function ABVersionTool({ onClose }: { onClose: () => void }) {
  const [versions, setVersions] = useState<ABVersion[]>([
    {
      id: "main", name: "Main Version", description: "Original project",
      label: "A", color: "bg-blue-500", active: true,
      createdAt: Date.now() - 3600000, changes: ["Original edits", "Standard transitions", "Default color grade"],
      locked: true,
    },
    {
      id: "v2", name: "Cinematic Cut", description: "More dramatic pacing and grading",
      label: "B", color: "bg-amber-500", active: false,
      createdAt: Date.now() - 1800000, changes: ["Slower pacing", "Cinematic color grade", "Film grain added", "Cross-dissolve transitions"],
      locked: false,
    },
  ]);
  const [compareMode, setCompareMode] = useState(false);
  const [compareA, setCompareA] = useState<string>("main");
  const [compareB, setCompareB] = useState<string>("v2");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const createVersion = useCallback(() => {
    if (!newName.trim()) return;
    const labels = ["A", "B", "C", "D", "E", "F"];
    const newVersion: ABVersion = {
      id: `v-${Date.now()}`,
      name: newName,
      description: "New version",
      label: labels[versions.length % labels.length] ?? "A",
      color: ["bg-blue-500", "bg-amber-500", "bg-emerald-500", "bg-purple-500", "bg-pink-500", "bg-cyan-500"][versions.length % 6] ?? "bg-blue-500",
      active: false,
      createdAt: Date.now(),
      changes: ["Created from current state"],
      locked: false,
    };
    setVersions((prev) => [...prev, newVersion]);
    setNewName("");
    setCreating(false);
  }, [newName, versions.length]);

  const duplicateVersion = useCallback((id: string) => {
    const source = versions.find((v) => v.id === id);
    if (!source) return;
    const labels = ["A", "B", "C", "D", "E", "F"];
    const dup: ABVersion = {
      ...source,
      id: `v-${Date.now()}`,
      name: `${source.name} (Copy)`,
      label: labels[versions.length % labels.length] ?? "B",
      active: false,
      createdAt: Date.now(),
      locked: false,
    };
    setVersions((prev) => [...prev, dup]);
  }, [versions]);

  const deleteVersion = useCallback((id: string) => {
    setVersions((prev) => {
      const filtered = prev.filter((v) => v.id !== id);
      if (filtered.length > 0 && filtered[0] && !filtered.some((v) => v.active)) {
        filtered[0] = { ...filtered[0], active: true };
      }
      return filtered;
    });
  }, []);

  const setActive = useCallback((id: string) => {
    setVersions((prev) => prev.map((v) => ({ ...v, active: v.id === id })));
  }, []);

  const activeVersion = versions.find((v) => v.active);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
            <GitBranch className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white/90">A/B Versions</h3>
            <p className="text-[10px] text-white/40">Compare and manage edit versions</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white/70 hover:bg-white/5 transition-colors">×</button>
      </div>

      {/* Actions bar */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-white/5">
        <button
          onClick={() => setCompareMode(!compareMode)}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
            compareMode ? "bg-indigo-500/15 text-indigo-400" : "bg-white/5 text-white/40 hover:bg-white/10"
          }`}
        >
          <ArrowLeftRight className="w-3 h-3" />
          Compare
        </button>
        <div className="flex-1" />
        <button
          onClick={() => setCreating(true)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-white/5 text-white/40 hover:bg-white/10 transition-colors"
        >
          <Plus className="w-3 h-3" />
          New Version
        </button>
      </div>

      {/* Create new */}
      {creating && (
        <div className="px-4 py-3 border-b border-white/5 bg-white/[0.02]">
          <div className="flex items-center gap-2">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createVersion()}
              placeholder="Version name..."
              className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white/80 placeholder-white/30 outline-none focus:border-indigo-500/50"
            />
            <button onClick={createVersion} className="px-3 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 text-xs font-medium hover:bg-indigo-500/30 transition-colors">
              Create
            </button>
            <button onClick={() => setCreating(false)} className="px-2 py-1.5 rounded-lg text-white/30 hover:text-white/50 transition-colors">×</button>
          </div>
        </div>
      )}

      {/* Compare mode */}
      {compareMode && (
        <div className="px-4 py-3 border-b border-white/5 bg-indigo-500/5">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <label className="text-[10px] text-white/40 block mb-1">Version A</label>
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white/80 outline-none"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[oklch(0.16_0.012_265)]">[{v.label}] {v.name}</option>
                ))}
              </select>
            </div>
            <Split className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-4" />
            <div className="flex-1">
              <label className="text-[10px] text-white/40 block mb-1">Version B</label>
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white/80 outline-none"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[oklch(0.16_0.012_265)]">[{v.label}] {v.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-2 flex gap-1">
            <button className="flex-1 py-2 rounded-lg bg-indigo-500/20 text-indigo-400 text-xs font-medium hover:bg-indigo-500/30 transition-colors flex items-center justify-center gap-1">
              <Play className="w-3 h-3" /> Synchronized Preview
            </button>
          </div>
        </div>
      )}

      {/* Version list */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
        {versions.map((v) => (
          <div
            key={v.id}
            className={`rounded-xl border transition-all ${
              v.active ? "border-indigo-500/30 bg-indigo-500/5" : "border-white/5 bg-white/[0.02]"
            }`}
          >
            <div className="flex items-center gap-3 px-3 py-3">
              <div className={`w-8 h-8 rounded-full ${v.color} flex items-center justify-center text-white text-xs font-bold`}>
                {v.label}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-white/80">{v.name}</span>
                  {v.locked && <span className="text-[9px] text-white/20">🔒</span>}
                  {v.active && <Check className="w-3 h-3 text-indigo-400" />}
                </div>
                <span className="text-[10px] text-white/30 block">{v.description}</span>
              </div>
              <div className="flex items-center gap-1">
                {!v.active && (
                  <button
                    onClick={() => setActive(v.id)}
                    className="px-2 py-1 rounded text-[10px] font-medium bg-white/5 text-white/40 hover:bg-white/10 transition-colors"
                  >
                    Switch
                  </button>
                )}
                <button
                  onClick={() => duplicateVersion(v.id)}
                  className="p-1 rounded hover:bg-white/10 transition-colors"
                >
                  <Copy className="w-3 h-3 text-white/30" />
                </button>
                {!v.locked && (
                  <button
                    onClick={() => deleteVersion(v.id)}
                    className="p-1 rounded hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="w-3 h-3 text-white/20 hover:text-red-400" />
                  </button>
                )}
              </div>
            </div>

            {/* Changes list */}
            <div className="px-3 pb-3">
              <div className="space-y-0.5">
                {v.changes.map((change, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[10px] text-white/30">
                    <span className="w-1 h-1 rounded-full bg-white/15" />
                    {change}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-white/5 text-[10px] text-white/25">
        Active: [{activeVersion?.label}] {activeVersion?.name} · {versions.length} versions total
      </div>
    </div>
  );
}
