import { useState } from "react";
import {
  Camera, Video, Link2, Scissors, Play, Pause, SkipBack, SkipForward,
  ChevronDown, ChevronRight, Check, Eye, Grid3X3, Columns2, Monitor,
  Smartphone, Settings, Copy, Trash2, Plus,
} from "lucide-react";

/* ─── Types ─── */

interface CameraAngle {
  id: string;
  label: string;
  source: string;
  duration: number;
  synced: boolean;
  thumbnail: string;
  color: string;
}

interface SyncPoint {
  id: string;
  time: number;
  label: string;
}

/* ─── Sample Data ─── */

const defaultAngles: CameraAngle[] = [
  { id: "a1", label: "Camera A — Wide", source: "cam_a_wide.mp4", duration: 185, synced: true, thumbnail: "linear-gradient(135deg, oklch(0.3 0.08 260), oklch(0.2 0.06 280))", color: "text-purple-400" },
  { id: "a2", label: "Camera B — Close", source: "cam_b_close.mp4", duration: 182, synced: true, thumbnail: "linear-gradient(135deg, oklch(0.3 0.06 140), oklch(0.2 0.05 160))", color: "text-teal" },
  { id: "a3", label: "Camera C — Side", source: "cam_c_side.mp4", duration: 188, synced: false, thumbnail: "linear-gradient(135deg, oklch(0.3 0.07 47), oklch(0.2 0.05 60))", color: "text-gold" },
];

export function MulticamTool({ onClose }: { onClose: () => void }) {
  const [angles, setAngles] = useState<CameraAngle[]>(defaultAngles);
  const [activeAngle, setActiveAngle] = useState("a1");
  const [syncPoints] = useState<SyncPoint[]>([
    { id: "s1", time: 12.5, label: "Clap sync" },
    { id: "s2", time: 45.0, label: "Audio sync" },
  ]);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [viewMode, setViewMode] = useState<"grid" | "switcher">("switcher");
  const [autoSwitch, setAutoSwitch] = useState(false);

  const maxDuration = Math.max(...angles.map((a) => a.duration));

  return (
    <div className="h-full flex flex-col">
      {/* View Mode Toggle */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-border/20 shrink-0">
        <button type="button" onClick={() => setViewMode("switcher")} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[9px] font-bold transition-all ${viewMode === "switcher" ? "bg-gold/10 text-gold border border-gold/20" : "text-muted-foreground/40 border border-transparent"}`}>
          <Monitor className="size-3" /> Switcher
        </button>
        <button type="button" onClick={() => setViewMode("grid")} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[9px] font-bold transition-all ${viewMode === "grid" ? "bg-gold/10 text-gold border border-gold/20" : "text-muted-foreground/40 border border-transparent"}`}>
          <Grid3X3 className="size-3" /> Grid View
        </button>
        <div className="flex-1" />
        <button type="button" onClick={() => setAutoSwitch(!autoSwitch)} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[8px] font-medium transition-all ${autoSwitch ? "bg-teal/10 text-teal border border-teal/20" : "text-muted-foreground/40 border border-border/20"}`}>
          <Link2 className="size-2.5" /> Auto-switch
        </button>
      </div>

      {/* Camera Angles */}
      <div className={`flex-1 overflow-y-auto p-3 ${viewMode === "grid" ? "" : "space-y-2"}`}>
        {viewMode === "grid" ? (
          <div className="grid grid-cols-2 gap-2">
            {angles.map((angle) => (
              <button key={angle.id} type="button" onClick={() => setActiveAngle(angle.id)}
                className={`rounded-xl border overflow-hidden transition-all active:scale-95 ${activeAngle === angle.id ? "border-gold/40 ring-1 ring-gold/20" : "border-border/20 hover:border-border/40"}`}>
                <div className="aspect-video relative" style={{ background: angle.thumbnail }}>
                  {activeAngle === angle.id && (
                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1 rounded bg-gold/80 text-black px-1.5 py-0.5 text-[7px] font-bold">
                      <Eye className="size-2" /> LIVE
                    </div>
                  )}
                  <div className="absolute bottom-1.5 right-1.5 text-[7px] bg-black/60 text-white/70 px-1 py-0.5 rounded">
                    {Math.floor(angle.duration / 60)}:{String(angle.duration % 60).padStart(2, "0")}
                  </div>
                </div>
                <div className="p-2 flex items-center gap-2">
                  <div className={`size-2 rounded-full ${angle.synced ? "bg-lime" : "bg-red-400"}`} />
                  <div className="flex-1 text-left">
                    <p className="text-[9px] font-bold text-foreground/70">{angle.label}</p>
                    <p className="text-[7px] text-muted-foreground/40">{angle.source}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          angles.map((angle) => (
            <div key={angle.id} onClick={() => setActiveAngle(angle.id)}
              className={`flex items-center gap-3 rounded-xl border p-2.5 cursor-pointer transition-all ${activeAngle === angle.id ? "border-gold/40 bg-gold/[0.04]" : "border-border/15 hover:bg-[oklch(0.11_0.01_265)]"}`}>
              <div className="w-20 h-12 rounded-lg shrink-0 relative" style={{ background: angle.thumbnail }}>
                {activeAngle === angle.id && (
                  <div className="absolute top-0.5 left-0.5 flex items-center gap-0.5 rounded bg-gold/80 text-black px-1 py-px text-[6px] font-bold">
                    <Eye className="size-1.5" /> LIVE
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold text-foreground/70">{angle.label}</p>
                <p className="text-[8px] text-muted-foreground/40">{angle.source} · {Math.floor(angle.duration / 60)}:{String(angle.duration % 60).padStart(2, "0")}</p>
                <div className="flex items-center gap-1 mt-1">
                  <div className={`size-1.5 rounded-full ${angle.synced ? "bg-lime" : "bg-red-400"}`} />
                  <span className="text-[7px] text-muted-foreground/30">{angle.synced ? "Synced" : "Not synced"}</span>
                </div>
              </div>
              {activeAngle === angle.id && <Columns2 className="size-3.5 text-gold shrink-0" />}
            </div>
          ))
        )}

        {/* Sync Points */}
        <div className="mt-3 rounded-xl border border-border/20 p-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[9px] font-bold text-foreground/60">Sync Points</p>
            <button type="button" className="flex items-center gap-1 text-[8px] text-gold/60 hover:text-gold transition-all">
              <Plus className="size-2.5" /> Add
            </button>
          </div>
          {syncPoints.map((sp) => (
            <div key={sp.id} className="flex items-center gap-2 py-1.5 border-b border-border/10 last:border-0">
              <Link2 className="size-2.5 text-gold/40" />
              <span className="text-[9px] text-foreground/60 flex-1">{sp.label}</span>
              <span className="text-[8px] text-muted-foreground/40 tabular-nums">{sp.time.toFixed(1)}s</span>
            </div>
          ))}
        </div>

        {/* Add Angle */}
        <button type="button" className="w-full mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/25 py-3 text-[9px] text-muted-foreground/40 hover:border-gold/30 hover:text-gold/50 active:scale-95 transition-all">
          <Plus className="size-3" /> Add Camera Angle
        </button>
      </div>

      {/* Playback Controls */}
      <div className="px-4 py-3 border-t border-border/20 shrink-0">
        <div className="flex items-center justify-center gap-3 mb-2">
          <button type="button" onClick={() => setCurrentTime(Math.max(0, currentTime - 5))} className="rounded-full p-1.5 text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)] active:scale-90 transition-all">
            <SkipBack className="size-3" />
          </button>
          <button type="button" onClick={() => setPlaying(!playing)} className="grid size-8 place-items-center rounded-full bg-gold text-black active:scale-90 transition-all">
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5 ml-0.5" />}
          </button>
          <button type="button" onClick={() => setCurrentTime(Math.min(maxDuration, currentTime + 5))} className="rounded-full p-1.5 text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)] active:scale-90 transition-all">
            <SkipForward className="size-3" />
          </button>
        </div>
        <div className="h-1 rounded-full bg-[oklch(0.18_0.01_265)] overflow-hidden">
          <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${maxDuration > 0 ? (currentTime / maxDuration) * 100 : 0}%` }} />
        </div>
        <p className="text-[8px] text-center text-muted-foreground/30 mt-1 tabular-nums">{Math.floor(currentTime / 60)}:{String(Math.floor(currentTime % 60)).padStart(2, "0")}</p>
      </div>
    </div>
  );
}
