import { useState, useEffect } from "react";
import {
  GitBranch, GitCompare, Clock, CheckCircle, ChevronRight,
  RotateCcw, Trash2, Plus, ArrowRight, Diff,
} from "lucide-react";
import { useEditor } from "./EditorContext";
import {
  getProject, saveVersion, type ProjectVersion,
} from "@/lib/project-store";

interface VersionDiff {
  trackCountChange: number;
  clipCountChange: number;
  clipAdded: number;
  clipRemoved: number;
  effectsChanged: number;
  durationChange: number;
}

export function VersionComparisonTool({ onClose }: { onClose: () => void }) {
  const { tracks, markers, setProjectName } = useEditor();
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [compareA, setCompareA] = useState<string | null>(null);
  const [compareB, setCompareB] = useState<string | null>(null);
  const [diffResult, setDiffResult] = useState<VersionDiff | null>(null);
  const [newVersionName, setNewVersionName] = useState("");
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  // Load versions from project store
  useEffect(() => {
    // Get current project ID from localStorage
    const raw = localStorage.getItem("vz_current_project");
    const projectId = raw ? JSON.parse(raw) : null;
    if (projectId) {
      const project = getProject(projectId);
      if (project) {
        setVersions(project.versionHistory);
      }
    }
  }, []);

  const saveNewVersion = () => {
    const raw = localStorage.getItem("vz_current_project");
    const projectId = raw ? JSON.parse(raw) : null;
    if (projectId && newVersionName.trim()) {
      saveVersion(projectId, newVersionName.trim(), tracks, markers);
      // Reload versions
      const project = getProject(projectId);
      if (project) setVersions(project.versionHistory);
      setNewVersionName("");
      setShowSaveDialog(false);
    }
  };

  const computeDiff = (vA: ProjectVersion, vB: ProjectVersion) => {
    const tracksA = vA.tracks;
    const tracksB = vB.tracks;
    const clipsA = tracksA.flatMap((t) => t.clips);
    const clipsB = tracksB.flatMap((t) => t.clips);

    const clipIdsA = new Set(clipsA.map((c) => c.id));
    const clipIdsB = new Set(clipsB.map((c) => c.id));

    let clipAdded = 0;
    let clipRemoved = 0;
    let effectsChanged = 0;

    for (const clip of clipsB) {
      if (!clipIdsA.has(clip.id)) clipAdded++;
    }
    for (const clip of clipsA) {
      if (!clipIdsB.has(clip.id)) clipRemoved++;
    }

    // Check effects changes on shared clips
    for (const clip of clipsA) {
      const clipB = clipsB.find((c) => c.id === clip.id);
      if (clipB && JSON.stringify(clip.effects) !== JSON.stringify(clipB.effects)) {
        effectsChanged++;
      }
    }

    const durA = clipsA.reduce((max, c) => Math.max(max, c.startSec + c.durationSec), 0);
    const durB = clipsB.reduce((max, c) => Math.max(max, c.startSec + c.durationSec), 0);

    setDiffResult({
      trackCountChange: tracksB.length - tracksA.length,
      clipCountChange: clipsB.length - clipsA.length,
      clipAdded,
      clipRemoved,
      effectsChanged,
      durationChange: Math.round((durB - durA) * 10) / 10,
    });
  };

  const handleCompare = () => {
    if (!compareA || !compareB) return;
    const vA = versions.find((v) => v.id === compareA);
    const vB = versions.find((v) => v.id === compareB);
    if (vA && vB) computeDiff(vA, vB);
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " +
      d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/15 flex items-center justify-between">
        <div>
          <h4 className="text-[11px] font-bold">Version History</h4>
          <p className="text-[9px] text-muted-foreground">{versions.length} versions saved</p>
        </div>
        <button
          type="button"
          onClick={() => setShowSaveDialog(!showSaveDialog)}
          className="flex items-center gap-1 rounded-lg bg-primary/10 border border-primary/20 px-2.5 py-1.5 text-[10px] font-semibold text-primary"
        >
          <Plus className="size-3" /> Save Version
        </button>
      </div>

      {/* Save dialog */}
      {showSaveDialog && (
        <div className="px-4 py-3 border-b border-border/15 bg-surface/50">
          <input
            autoFocus
            value={newVersionName}
            onChange={(e) => setNewVersionName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveNewVersion()}
            placeholder="Version name (e.g. 'Before Color Grading')..."
            className="w-full vz-input px-3 py-2 text-sm mb-2"
          />
          <div className="flex gap-2">
            <button type="button" onClick={saveNewVersion} disabled={!newVersionName.trim()} className="flex-1 vz-btn-gold py-2 text-[10px] disabled:opacity-40">Save</button>
            <button type="button" onClick={() => setShowSaveDialog(false)} className="px-3 py-2 rounded-xl bg-surface border border-border text-[10px] text-muted-foreground">Cancel</button>
          </div>
        </div>
      )}

      {/* Version List */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {versions.length === 0 ? (
          <div className="text-center py-8">
            <GitBranch className="size-8 text-muted-foreground/20 mx-auto mb-2" />
            <p className="text-[11px] text-muted-foreground/40">No versions saved yet</p>
            <p className="text-[9px] text-muted-foreground/30 mt-0.5">Save a version before making big changes</p>
          </div>
        ) : (
          <div className="space-y-2">
            {versions.slice().reverse().map((version, idx) => {
              const clipCount = version.tracks.flatMap((t) => t.clips).length;
              const trackCount = version.tracks.length;
              const isA = compareA === version.id;
              const isB = compareB === version.id;

              return (
                <div
                  key={version.id}
                  className={`vz-card p-3 cursor-pointer transition-all ${
                    isA ? "border-primary/40 bg-primary/5" : isB ? "border-teal/40 bg-teal/5" : ""
                  }`}
                  onClick={() => {
                    if (!compareA || (compareA && compareB)) {
                      setCompareA(version.id);
                      setCompareB(null);
                      setDiffResult(null);
                    } else if (compareA !== version.id) {
                      setCompareB(version.id);
                    }
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`grid size-8 place-items-center rounded-lg ${idx === 0 ? "bg-lime/10" : "bg-surface-raised"}`}>
                      {idx === 0 ? (
                        <CheckCircle className="size-4 text-lime" />
                      ) : (
                        <GitBranch className="size-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-semibold truncate">{version.label}</p>
                      <p className="text-[8px] text-muted-foreground">
                        {formatTime(version.timestamp)} · {trackCount} tracks · {clipCount} clips
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {isA && <span className="text-[7px] rounded bg-primary/20 text-primary px-1.5 py-0.5 font-bold">A</span>}
                      {isB && <span className="text-[7px] rounded bg-teal/20 text-teal px-1.5 py-0.5 font-bold">B</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compare Bar */}
      {compareA && compareB && (
        <div className="px-4 py-3 border-t border-border/15 bg-surface/50">
          <button
            type="button"
            onClick={handleCompare}
            className="w-full vz-btn-gold flex items-center justify-center gap-2 py-2.5 text-[11px]"
          >
            <GitCompare className="size-4" />
            Compare Selected Versions
          </button>
        </div>
      )}

      {/* Diff Results */}
      {diffResult && (
        <div className="px-4 py-3 border-t border-border/15 bg-surface/80">
          <h4 className="text-[9px] font-bold tracking-wider uppercase text-muted-foreground mb-2">Differences</h4>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Tracks", value: diffResult.trackCountChange, suffix: diffResult.trackCountChange >= 0 ? "+" : "" },
              { label: "Clips", value: diffResult.clipCountChange, suffix: diffResult.clipCountChange >= 0 ? "+" : "" },
              { label: "Added", value: diffResult.clipAdded, suffix: "+" },
              { label: "Removed", value: diffResult.clipRemoved, suffix: "+" },
              { label: "Effects Changed", value: diffResult.effectsChanged, suffix: "" },
              { label: "Duration", value: diffResult.durationChange, suffix: "s" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-surface-raised p-2">
                <p className="text-[8px] text-muted-foreground">{item.label}</p>
                <p className={`text-sm font-bold ${
                  item.value > 0 ? "text-lime" : item.value < 0 ? "text-red-400" : "text-foreground/60"
                }`}>
                  {item.value > 0 ? "+" : ""}{item.value}{item.suffix}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
