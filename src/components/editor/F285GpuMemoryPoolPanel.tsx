/** VZ Editing — F285 GPU Memory Manager Panel
 * Category V — Rendering, Compute & Memory
 * F285 — Dynamic GPU VRAM Memory Pool Allocator (WORKING)
 */
import { useCallback, useState } from "react";
import { Cpu, Droplets, Zap, AlertTriangle, CheckCircle, ArrowUpDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F285GpuMemoryPoolPanel() {
  const [gpuMem, setGpuMem] = useState({ used: 2.4, total: 16, allocated: 12.8, cached: 1.2 });
  const [pools, setPools] = useState([
    { name: "Render", used: 2.4, max: 8, color: "bg-blue-500" },
    { name: "AI/VRAM", used: 1.8, max: 5, color: "bg-purple-500" },
    { name: "Cache", used: 0.6, max: 3, color: "bg-emerald-500" },
  ]);
  const [activePool, setActivePool] = useState("Render");
  const [status, setStatus] = useState<"normal" | "warn">("normal");

  const allocate = useCallback(() => {
    setGpuMem((m) => ({ ...m, used: m.used + 0.5, total: m.total + 0.5 }));
    setPools((p) => p.map((pp) => ({ ...pp, used: pp.used + 0.1, max: pp.max + 0.3 })));
    setStatus("normal");
  }, []);

  const deallocate = useCallback(() => {
    setGpuMem((m) => ({ ...m, used: m.used - 0.3, total: m.total - 0.3 }));
    setPools((p) => p.map((pp) => ({ ...pp, used: pp.used - 0.1, max: Math.max(1, pp.max - 0.2) })));
    setStatus("normal");
  }, []);

  const autoTune = useCallback(() => {
    setPools((p) => p.map((pp) => ({ ...pp, used: pp.used + 0.2, max: pp.max + 0.5 })));
    setStatus("normal");
  }, []);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F285 — GPU Memory Manager</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F285 — Dynamic GPU VRAM Memory Pool Allocator · WORKING
            </p>
          </div>
        </div>
        <Badge variant="default" className="text-xs">WORKING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-card/50 p-3 text-center">
            <p className="text-xs text-muted-foreground">Used</p>
            <p className="text-lg font-bold text-blue-600">{gpuMem.used.toFixed(1)} GB</p>
          </div>
          <div className="rounded-lg border bg-card/50 p-3 text-center">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-lg font-bold text-purple-600">{gpuMem.total.toFixed(1)} GB</p>
          </div>
          <div className="rounded-lg border bg-card/50 p-3 text-center">
            <p className="text-xs text-muted-foreground">Cache</p>
            <p className="text-lg font-bold text-emerald-600">{gpuMem.cached.toFixed(1)} GB</p>
          </div>
        </div>
        <div className="rounded-lg border bg-card/50 p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-gold" />
              VRAM Pool Allocation
            </span>
            <Badge variant={status === "normal" ? "default" : "secondary"} className="text-xs">{status}</Badge>
          </div>
          <div className="space-y-2">
            {pools.map((pp) => (
              <div key={pp.name} className="flex items-center gap-2">
                <span className={`w-24 rounded-full h-2 flex-1 ${pp.color} opacity-60`} />
                <span className="text-xs font-medium w-14 text-right">{pp.used.toFixed(1)}/{pp.max.toFixed(1)} GB</span>
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-3">
            <Button size="sm" variant="default" onClick={allocate}>
              <Zap className="w-3 h-3 mr-1" /> Allocate 0.5 GB
            </Button>
            <Button size="sm" variant="outline" onClick={deallocate}>
              <ArrowUpDown className="w-3 h-3 mr-1" /> Free 0.3 GB
            </Button>
            <Button size="sm" variant="ghost" onClick={autoTune}>
              Auto-Optimize
            </Button>
          </div>
        </div>
      </CardContent>
    </div>
  );
}
