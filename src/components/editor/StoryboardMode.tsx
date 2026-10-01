import { useState } from "react";
import { GripVertical, Plus, Trash2, MessageSquare, ArrowRight, Film, Clock, ChevronDown, ChevronRight, Play } from "lucide-react";

interface Scene { id: string; name: string; duration: number; thumbnail: string; notes: string; selected: boolean; }

const DEFAULT_SCENES: Scene[] = [
  { id: "s1", name: "Opening Shot", duration: 3.5, thumbnail: "linear-gradient(135deg, oklch(0.25 0.08 260), oklch(0.20 0.06 300))", notes: "Wide establishing shot of city skyline", selected: false },
  { id: "s2", name: "Walking Scene", duration: 5.2, thumbnail: "linear-gradient(135deg, oklch(0.22 0.06 140), oklch(0.18 0.04 180))", notes: "Subject walking through market", selected: false },
  { id: "s3", name: "Close-up Details", duration: 2.8, thumbnail: "linear-gradient(135deg, oklch(0.25 0.10 72), oklch(0.20 0.08 100))", notes: "Close-up of food and colors", selected: false },
  { id: "s4", name: "Dialogue Clip", duration: 4.1, thumbnail: "linear-gradient(135deg, oklch(0.20 0.05 300), oklch(0.16 0.04 340))", notes: "Interview segment", selected: false },
  { id: "s5", name: "B-Roll Sunset", duration: 6.0, thumbnail: "linear-gradient(135deg, oklch(0.22 0.08 30), oklch(0.18 0.06 60))", notes: "Golden hour landscape", selected: false },
];

export function StoryboardMode({ onClose }: { onClose: () => void }) {
  const [scenes, setScenes] = useState<Scene[]>(DEFAULT_SCENES);
  const [dragId, setDragId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const [totalDuration] = useState(() => DEFAULT_SCENES.reduce((sum, s) => sum + s.duration, 0));

  const addScene = () => {
    const newScene: Scene = {
      id: `scene_${Date.now()}`,
      name: `Scene ${scenes.length + 1}`,
      duration: 3,
      thumbnail: `linear-gradient(135deg, oklch(0.22 ${0.04 + Math.random() * 0.06} ${(scenes.length * 60) % 360}), oklch(0.18 0.03 ${(scenes.length * 60 + 30) % 360}))`,
      notes: "",
      selected: false,
    };
    setScenes((prev) => [...prev, newScene]);
  };

  const removeScene = (id: string) => {
    setScenes((prev) => prev.filter((s) => s.id !== id));
  };

  const toggleSelect = (id: string) => {
    setScenes((prev) => prev.map((s) => s.id === id ? { ...s, selected: !s.selected } : s));
  };

  const updateNotes = (id: string, notes: string) => {
    setScenes((prev) => prev.map((s) => s.id === id ? { ...s, notes } : s));
  };

  const moveScene = (fromIndex: number, direction: "up" | "down") => {
    const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= scenes.length) return;
    const newScenes = [...scenes];
    [newScenes[fromIndex], newScenes[toIndex]] = [newScenes[toIndex]!, newScenes[fromIndex]!];
    setScenes(newScenes);
  };

  const totalDur = scenes.reduce((sum, s) => sum + s.duration, 0);

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/15 shrink-0">
        <div className="flex items-center gap-2">
          <Film className="size-4 text-gold/60" />
          <div>
            <span className="text-[11px] font-bold text-foreground/80">Storyboard</span>
            <span className="text-[9px] text-muted-foreground/40 ml-2">{scenes.length} scenes · {totalDur.toFixed(1)}s</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={addScene}
            className="rounded-lg bg-gold/10 border border-gold/20 px-2.5 py-1.5 text-[9px] font-bold text-gold hover:bg-gold/20 transition-all">
            <Plus className="size-2.5 inline mr-1" />Add Scene
          </button>
        </div>
      </div>

      {/* Scenes List */}
      <div className="flex-1 overflow-y-auto px-4 py-2">
        <div className="space-y-2">
          {scenes.map((scene, index) => (
            <div key={scene.id}
              className={`group relative rounded-xl border overflow-hidden transition-all ${scene.selected ? "border-gold/30 bg-gold/[0.04]" : "border-border/15 bg-[oklch(0.10_0.01_265)] hover:border-border/25"}`}
              draggable
              onDragStart={() => setDragId(scene.id)}
              onDragOver={(e) => { e.preventDefault(); }}
              onDrop={() => setDragId(null)}>
              <div className="flex items-stretch">
                {/* Drag Handle */}
                <div className="flex items-center px-1.5 border-r border-border/10 cursor-grab">
                  <GripVertical className="size-3 text-muted-foreground/20 group-hover:text-muted-foreground/40" />
                </div>

                {/* Thumbnail */}
                <div className="w-16 h-16 shrink-0 relative" style={{ background: scene.thumbnail }}>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent to-black/20" />
                  <span className="absolute bottom-1 left-1 text-[8px] font-bold text-white/70 bg-black/40 px-1 rounded">{scene.duration}s</span>
                  <span className="absolute top-1 left-1 text-[7px] font-bold text-white/50">#{index + 1}</span>
                </div>

                {/* Info */}
                <div className="flex-1 px-3 py-2 min-w-0">
                  <div className="flex items-center gap-2">
                    <input type="text" value={scene.name} onChange={(e) => setScenes((prev) => prev.map((s) => s.id === scene.id ? { ...s, name: e.target.value } : s))}
                      className="flex-1 text-[11px] font-bold text-foreground/80 bg-transparent border-none outline-none focus:text-gold/80 truncate" />
                    <button type="button" onClick={() => setEditingNotes(editingNotes === scene.id ? null : scene.id)}
                      className={`rounded p-0.5 transition-all ${editingNotes === scene.id ? "text-gold" : "text-muted-foreground/30 hover:text-muted-foreground/50"}`}>
                      <MessageSquare className="size-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 mt-0.5">
                    <Clock className="size-2 text-muted-foreground/30" />
                    <span className="text-[9px] text-muted-foreground/40">{scene.duration}s</span>
                    <span className="text-muted-foreground/15">·</span>
                    <span className="text-[9px] text-muted-foreground/30 truncate">{scene.notes || "No notes"}</span>
                  </div>

                  {editingNotes === scene.id && (
                    <div className="mt-2">
                      <textarea value={scene.notes} onChange={(e) => updateNotes(scene.id, e.target.value)}
                        placeholder="Add scene notes..."
                        className="w-full rounded-lg bg-[oklch(0.08_0.01_265)] border border-border/15 px-2 py-1.5 text-[10px] text-foreground/60 placeholder:text-muted-foreground/20 resize-none h-12 focus:outline-none focus:border-gold/20" />
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col items-center justify-center gap-0.5 px-2 border-l border-border/10">
                  <button type="button" onClick={() => moveScene(index, "up")} disabled={index === 0}
                    className="rounded p-0.5 text-muted-foreground/20 hover:text-foreground/60 disabled:opacity-20 transition-all text-[8px]">▲</button>
                  <button type="button" onClick={() => moveScene(index, "down")} disabled={index === scenes.length - 1}
                    className="rounded p-0.5 text-muted-foreground/20 hover:text-foreground/60 disabled:opacity-20 transition-all text-[8px]">▼</button>
                  <button type="button" onClick={() => removeScene(scene.id)}
                    className="rounded p-0.5 text-muted-foreground/20 hover:text-red-400/60 transition-all">
                    <Trash2 className="size-2.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-border/20 px-4 py-2.5 bg-[oklch(0.08_0.01_265)] shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/40">{scenes.length} scenes · {totalDur.toFixed(1)}s total</span>
          <button type="button" onClick={onClose}
            className="rounded-xl bg-gold/15 border border-gold/20 px-4 py-2 text-[10px] font-bold text-gold hover:bg-gold/25 active:scale-95 transition-all flex items-center gap-1.5">
            <ArrowRight className="size-3" />Convert to Timeline
          </button>
        </div>
      </div>
    </div>
  );
}
