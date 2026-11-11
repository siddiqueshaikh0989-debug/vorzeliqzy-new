/** VZ Editing — F320 Eye-Tracking Edit Controls Panel
 * Category VI — Neural Interface, Eye-Tracking & Intent UI
 * F320 — Sub-Visual Eye-Movement Edit Trigger Core
 * Note: MISSING — Eye-tracking hardware required.
 */
import { useState } from "react";
import { Eye, Zap, RefreshCw, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F320EyeTrackingPanel() {
  const [triggers, setTriggers] = useState(5);
  const [detected, setDetected] = useState(2);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F320 — Eye-Tracking Edit Controls</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F320 — Sub-Visual Eye-Movement Edit Trigger Core
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="text-xs">MISSING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border bg-card/50 p-3 text-sm text-amber-600">
          <AlertTriangle className="w-3 h-3 inline mr-1" />
          Sub-visual eye-movement edit trigger requires eye-tracking hardware.
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Triggers Detected</span>
          <span className="font-mono">{triggers}</span>
        </div>
      </CardContent>
    </div>
  );
}
