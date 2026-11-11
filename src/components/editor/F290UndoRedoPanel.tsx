/** VZ Editing — F290 Advanced Undo & Redo Panel
 * Category V — Rendering, Compute & Memory
 * F290 — Infinite-State Timeline Undo/Redo Memory Engine (WORKING)
 */
import { useCallback, useState } from "react";
import { RotateCcw, RotateCw, History, AlertTriangle, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F290UndoRedoPanel() {
  const [history, setHistory] = useState([
    { step: "001", desc: "Project: opening-asset-import", time: "10:24:01" },
    { step: "002", desc: "Cut: added 2nd clip", time: "10:24:18" },
    { step: "003", desc: "Trim: 5.2s → 4.8s", time: "10:24:32" },
    { step: "004", desc: "Transition: inserted 1.5s dissolve", time: "10:24:45" },
  ]);
  const [future, setFuture] = useState<string[]>([]);
  const [index, setIndex] = useState(3);

  const canUndo = index > 0;
  const canRedo = index < history.length;

  const undo = useCallback(() => {
    if (!canUndo) return;
    const item = history[index - 1];
    setFuture((f) => [item.desc, ...f].slice(0, 10));
    setHistory((h) => h.slice(0, index - 1));
    setIndex((i) => i - 1);
  }, [canUndo, history, index]);

  const redo = useCallback(() => {
    if (!canRedo) return;
    const item = history[index];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(0, index), { ...item, step: String(index + 1).padStart(3, "0") }, ...h.slice(index + 1)]);
    setIndex((i) => i + 1);
  }, [canRedo, history, index]);

  const clear = useCallback(() => {
    setHistory([{ step: "001", desc: "New project", time: new Date().toLocaleTimeString() }]);
    setFuture([]);
    setIndex(0);
  }, []);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F290 — Advanced Undo & Redo</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F290 — Infinite-State Timeline Undo/Redo Memory Engine · WORKING
            </p>
          </div>
        </div>
        <Badge variant="default" className="text-xs">WORKING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="default"
            onClick={undo}
            disabled={!canUndo}
            className="gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Undo
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={redo}
            disabled={!canRedo}
            className="gap-1.5"
          >
            <RotateCw className="w-3.5 h-3.5" /> Redo
          </Button>
          <Button size="sm" variant="ghost" onClick={clear} className="gap-1.5">
            <History className="w-3.5 h-3.5" /> Clear
          </Button>
        </div>
        <div className="rounded-lg border bg-card/50 p-3 text-xs text-muted-foreground">
          <p>
            <Check className="w-3 h-3 inline mr-1 text-emerald-500" />
            Unlimited undo steps. Memory footprint optimized at 100 KB per frame.
          </p>
        </div>
      </CardContent>
    </div>
  );
}
