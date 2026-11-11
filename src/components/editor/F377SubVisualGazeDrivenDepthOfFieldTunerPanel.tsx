/** VZ Editing — F377 Sub-Visual Gaze-Driven Depth-of-Field Tuner Panel
 * Category VII — Interactive, Branching & Post-Media Synthesis
 * F377 — Eye-Controlled Depth of Field
 * Note: MISSING — Gaze-driven DoF requires eye-tracking hardware.
 */
import { useState } from "react";
import { Eye, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Badge } from "./Badge";

export function F377SubVisualGazeDrivenDepthOfFieldTunerPanel() {
  const [focus, setFocus] = useState(45);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F377 — Eye-Controlled Depth of Field</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F377 — Sub-Visual Gaze-Driven Depth-of-Field Tuner
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="text-xs">MISSING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border bg-card/50 p-3 text-sm">
          <p className="text-xs text-muted-foreground mb-2">Focus Distance</p>
          <div className="h-2 rounded-full bg-card overflow-hidden">
            <div className="h-full rounded-full bg-purple-400" style={{ width: `${focus}%` }} />
          </div>
          <span className="text-xs font-mono mt-1">{focus}%</span>
        </div>
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2 text-xs text-amber-600">
          <AlertTriangle className="w-3 h-3 inline mr-1" />
          Gaze-driven depth-of-field requires eye-tracking hardware.
        </div>
      </CardContent>
    </div>
  );
}
