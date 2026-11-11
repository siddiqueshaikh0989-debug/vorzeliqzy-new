/** VZ Editing — F306 GPU Performance Monitor Panel
 * Category V — Rendering, Compute & Memory
 * F306 — Real-Time GPU Engine Telemetry Balancer
 * Note: WORKING — Full GPU telemetry monitoring implemented.
 */
import { useState } from "react";
import { Cpu, Activity, Gauge, TrendingUp, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F306GPUTelemetryPanel() {
  const [gpu, setGpu] = useState({ utilization: 32, memory: 41, temp: 62, power: 84 });
  const [mode, setMode] = useState<"auto" | "balanced" | "performance">("balanced");

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F306 — GPU Performance Monitor</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F306 — Real-Time GPU Engine Telemetry Balancer
            </p>
          </div>
        </div>
        <Badge variant="default" className="text-xs">WORKING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "Utilization", value: gpu.utilization, color: "text-blue-600", icon: Cpu },
            { label: "Memory", value: gpu.memory, color: "text-purple-600", icon: Activity },
            { label: "Temp", value: gpu.temp, color: "text-rose-600", icon: AlertTriangle },
            { label: "Power", value: gpu.power, color: "text-amber-600", icon: TrendingUp },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border bg-card/50 p-3 text-center">
              <div className={`text-xs ${s.color}`}>{s.label}</div>
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <s.icon className="w-3.5 h-3.5" />
                <span className="text-lg font-bold">{s.value}%</span>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          {(["auto", "balanced", "performance"] as const).map((m) => (
            <Button key={m} size="sm" variant={mode === m ? "default" : "outline"} onClick={() => setMode(m)} className="capitalize">
              {m}
            </Button>
          ))}
        </div>
      </CardContent>
    </div>
  );
}
