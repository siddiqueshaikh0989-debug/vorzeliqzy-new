import { useState } from "react";
import { Wrench, Check, X, ChevronRight, Sparkles, AlertTriangle, AlertCircle, Info, Undo2 } from "lucide-react";

interface RepairItem {
  id: string;
  title: string;
  description: string;
  severity: "critical" | "warning" | "recommendation";
  category: string;
  applied: boolean;
  ignored: boolean;
}

const REPAIR_ITEMS: RepairItem[] = [
  { id: "r1", title: "Fix dialogue volume", description: "Audio peaks at 00:12 in voice track. Reduce by -6dB to prevent clipping.", severity: "critical", category: "audio", applied: false, ignored: false },
  { id: "r2", title: "Improve caption timing", description: "Caption at 00:08 appears too early. Delay by 0.3s for better sync.", severity: "warning", category: "captions", applied: false, ignored: false },
  { id: "r3", title: "Match scene colors", description: "Scene at 00:15 has different color temperature than surrounding clips.", severity: "warning", category: "color", applied: false, ignored: false },
  { id: "r4", title: "Remove unnecessary pause", description: "3.2s dead air detected at 00:22. Consider trimming.", severity: "recommendation", category: "pacing", applied: false, ignored: false },
  { id: "r5", title: "Improve opening hook", description: "First 3 seconds lack visual interest. Add a strong visual or motion.", severity: "recommendation", category: "story", applied: false, ignored: false },
  { id: "r6", title: "Fix audio clipping", description: "Master track exceeds 0dB at 00:35. Apply limiter.", severity: "critical", category: "audio", applied: false, ignored: false },
  { id: "r7", title: "Add transition", description: "Hard cut at 00:18 may benefit from a smooth transition.", severity: "recommendation", category: "transitions", applied: false, ignored: false },
  { id: "r8", title: "Stabilize footage", description: "Camera shake detected at 00:25-00:30. Apply stabilization.", severity: "warning", category: "video", applied: false, ignored: false },
  { id: "r9", title: "Color consistency", description: "Clips 3 and 7 have mismatched white balance.", severity: "warning", category: "color", applied: false, ignored: false },
  { id: "r10", title: "Safe zone violation", description: "Text at 00:42 is outside safe area for mobile viewing.", severity: "critical", category: "framing", applied: false, ignored: false },
];

const CATEGORY_ICONS: Record<string, string> = {
  audio: "🎵", captions: "💬", color: "🎨", pacing: "⏱️", story: "📖",
  transitions: "🔀", video: "🎥", framing: "📐",
};

const SEVERITY_CONFIG = {
  critical: { color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", icon: AlertTriangle },
  warning: { color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/30", icon: AlertCircle },
  recommendation: { color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/30", icon: Info },
};

export function AIRepairQueue({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState(REPAIR_ITEMS);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<"all" | "critical" | "warning" | "recommendation">("all");

  const filtered = items.filter(i => !i.ignored && (filterSeverity === "all" || i.severity === filterSeverity));
  const appliedCount = items.filter(i => i.applied).length;
  const criticalCount = items.filter(i => i.severity === "critical" && !i.applied && !i.ignored).length;

  const toggleApplied = (id: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, applied: !i.applied } : i));
  };

  const ignoreItem = (id: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, ignored: true } : i));
  };

  const applyAll = () => {
    setItems(prev => prev.map(i => i.ignored ? i : { ...i, applied: true }));
  };

  const undoAll = () => {
    setItems(prev => prev.map(i => ({ ...i, applied: false, ignored: false })));
  };

  return (
    <div className="flex flex-col h-full">
      {/* Summary bar */}
      <div className="px-3 py-3 border-b border-border/30 bg-surface/50">
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-[11px] font-bold text-foreground">Vorzeliqzy Quality Check</p>
            <p className="text-[9px] text-muted-foreground">{items.length} issues · {appliedCount} fixed</p>
          </div>
          {criticalCount > 0 && (
            <span className="text-[9px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 font-bold">
              {criticalCount} CRITICAL
            </span>
          )}
        </div>
        {/* Score ring */}
        <div className="flex items-center gap-3">
          <div className="relative w-12 h-12">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3" className="text-surface-raised" />
              <circle
                cx="18" cy="18" r="15" fill="none" strokeWidth="3" strokeLinecap="round"
                className={`${appliedCount / items.length > 0.7 ? "text-emerald-400" : appliedCount / items.length > 0.4 ? "text-amber-400" : "text-red-400"}`}
                strokeDasharray={`${(appliedCount / items.length) * 94} 94`}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-foreground">
              {Math.round((appliedCount / items.length) * 100)}
            </span>
          </div>
          <div className="flex-1 grid grid-cols-3 gap-1">
            {(["critical", "warning", "recommendation"] as const).map(sev => {
              const count = items.filter(i => i.severity === sev && !i.applied && !i.ignored).length;
              const Config = SEVERITY_CONFIG[sev];
              return (
                <div key={sev} className={`p-1.5 rounded-lg ${Config.bg} text-center`}>
                  <p className={`text-[10px] font-bold ${Config.color}`}>{count}</p>
                  <p className="text-[7px] text-muted-foreground capitalize">{sev}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Severity filter */}
      <div className="flex gap-1 px-3 py-2 border-b border-border/30">
        {(["all", "critical", "warning", "recommendation"] as const).map(sev => (
          <button
            key={sev}
            onClick={() => setFilterSeverity(sev)}
            className={`px-2 py-1 rounded-lg text-[9px] font-semibold capitalize transition-all ${
              filterSeverity === sev ? "bg-ember/20 text-ember" : "bg-surface-raised text-muted-foreground hover:text-foreground"
            }`}
          >
            {sev}
          </button>
        ))}
      </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-2">
        {filtered.map(item => {
          const Config = SEVERITY_CONFIG[item.severity];
          const isExpanded = expandedItem === item.id;
          return (
            <div key={item.id} className="space-y-0.5">
              <div
                className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all ${
                  item.applied
                    ? "border-emerald-500/30 bg-emerald-500/5 opacity-70"
                    : isExpanded
                    ? `${Config.border} ${Config.bg}`
                    : "border-border/30 bg-surface-raised hover:border-border/50"
                }`}
              >
                <button
                  onClick={() => toggleApplied(item.id)}
                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                    item.applied ? "bg-emerald-500 border-emerald-500" : "border-border/40 hover:border-ember/50"
                  }`}
                >
                  {item.applied && <Check className="size-3 text-white" />}
                </button>
                <button
                  onClick={() => setExpandedItem(isExpanded ? null : item.id)}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-1.5">
                    <Config.icon className={`size-3 ${Config.color}`} />
                    <p className={`text-[10px] font-bold ${item.applied ? "text-muted-foreground line-through" : "text-foreground"}`}>
                      {item.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[8px] text-muted-foreground">{CATEGORY_ICONS[item.category]} {item.category}</span>
                    <span className={`text-[7px] px-1 py-0.5 rounded font-bold uppercase ${Config.color}`}>{item.severity}</span>
                  </div>
                </button>
                <ChevronRight className={`size-3 text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`} />
              </div>

              {isExpanded && (
                <div className={`ml-7 p-2.5 rounded-xl ${Config.bg} border ${Config.border} space-y-2`}>
                  <p className="text-[10px] text-foreground/80">{item.description}</p>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => toggleApplied(item.id)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-semibold transition-colors ${
                        item.applied
                          ? "bg-emerald-500/20 text-emerald-400"
                          : "bg-ember/10 text-ember hover:bg-ember/20"
                      }`}
                    >
                      {item.applied ? <><Check className="size-2.5" /> Applied</> : <><Wrench className="size-2.5" /> Fix</>}
                    </button>
                    <button
                      onClick={() => ignoreItem(item.id)}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface border border-border/30 text-[9px] text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="size-2.5" /> Ignore
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer actions */}
      <div className="p-3 border-t border-border/30 space-y-2">
        <div className="flex gap-2">
          <button
            onClick={undoAll}
            className="flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-surface border border-border/30 text-[10px] font-semibold text-foreground hover:bg-surface-raised transition-colors"
          >
            <Undo2 className="size-3" /> Reset
          </button>
          <button
            onClick={applyAll}
            className="flex-1 py-2 rounded-xl bg-ember text-[10px] font-bold text-white hover:bg-ember/90 transition-colors flex items-center justify-center gap-1"
          >
            <Sparkles className="size-3" /> Fix All ({items.filter(i => !i.ignored).length})
          </button>
        </div>
      </div>
    </div>
  );
}
