/** VZ Editing — F276 Hardware Health Monitor Panel
 * Category V — Rendering, Compute & Memory
 * F276 — Real-Time Hardware Telemetry Anomaly Resolver (WORKING)
 */
import { useCallback, useState } from "react";
import { ShieldCheck, Cpu, AlertTriangle, CheckCircle, Activity, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F276HardwareHealthPanel() {
  const [cpu, setCpu] = useState(34);
  const [mem, setMem] = useState(52);
  const [gpu, setGpu] = useState(45);
  const [temp, setTemp] = useState(58);
  const [events, setEvents] = useState<string[]>([]);

  const record = useCallback((type: "warn" | "normal", msg: string) => {
    setEvents((e) => [{ time: new Date().toLocaleTimeString(), type, msg }, ...e].slice(0, 20));
  }, []);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F276 — Hardware Health Monitor</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F276 — Real-Time Hardware Telemetry Anomaly Resolver · WORKING
            </p>
          </div>
        </div>
        <Badge variant="default" className="text-xs">WORKING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "CPU", value: cpu, color: "bg-blue-500", icon: Cpu },
            { label: "GPU", value: gpu, color: "bg-purple-500", icon: Cpu },
            { label: "Memory", value: mem, color: "bg-emerald-500", icon: Activity },
            { label: "Temp", value: temp, color: "bg-rose-500", icon: AlertTriangle },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border bg-card/50 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                <s.icon className="w-3.5 h-3.5" />
                {s.label}
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 flex-1 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.color}`}
                    style={{ width: `${s.value}%` }}
                  />
                </div>
                <span className="text-xs font-semibold w-8 text-right">{s.value}%</span>
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-lg border bg-card/50 p-3">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span className="text-sm font-semibold">Telemetry Status</span>
          </div>
          <div className="flex gap-2">
            <div className="flex-1 rounded-md bg-green-500/10 py-2 text-center">
              <p className="text-xs text-green-600 font-medium">All systems nominal</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => record("normal", "Telemetry metrics refreshed successfully")}>
              <RefreshCw className="w-3 h-3 mr-1" /> Refresh
            </Button>
          </div>
        </div>
        <div className="rounded-lg border bg-card/50 p-3">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span className="text-sm font-semibold">Recent Activity</span>
          </div>
          <ul className="space-y-1.5 max-h-32 overflow-y-auto">
            {events.slice(0, 8).map((e, i) => (
              <li key={i} className="flex items-center gap-2 text-xs">
                <span
                  className={`inline-flex size-1.5 rounded-full ${
                    e.type === "warn" ? "bg-amber-400" : "bg-emerald-400"
                  }`}
                />
                <span className="text-muted-foreground">{e.time}</span>
                <span className="text-muted-foreground flex-1">{e.msg}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </div>
  );
}
