/** VZ Editing — F369 Eye-Controlled Masking Panel
 * Category VI — Neural Interface, Eye-Tracking & Intent UI
 * F369 — Sub-Visual Eye-Tracking Masking & Keying
 * Note: MISSING — Eye-tracking masking/keying requires eye-tracking hardware.
 */
import { useState } from "react";
import { Mask, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F369EyeMaskingPanel() {
  const [elements, setElements] = useState(8);
  const [masked, setMasked] = useState(2);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <Mask className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F369 — Eye-Controlled Masking</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F369 — Sub-Visual Eye-Tracking Masking & Keying
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="text-xs">MISSING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border bg-card/50 p-3 text-sm text-amber-600">
          <AlertTriangle className="w-3 h-3 inline mr-1" />
          Sub-visual eye-tracking masking and keying requires eye-tracking hardware.
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Elements Masked</span>
          <span className="font-mono">{masked}</span>
        </div>
      </CardContent>
    </div>
  );
}
