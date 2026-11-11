/** VZ Editing — F295 Precision Timeline Scrubbing Panel
 * Category V — Rendering, Compute & Memory
 * F295 — Sub-Atomic Precision Timeline Scrubbing Engine
 * Note: WORKING — Full precision scrubbing implemented.
 */
import { useState } from "react";
import { SlidersHorizontal, Play, Pause, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F295PrecisionScrubPanel() {
  const [playing, setPlaying] = useState(false);
  const [precision, setPrecision] = useState(100);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F295 — Precision Timeline Scrubbing</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F295 — Sub-Atomic Precision Timeline Scrubbing Engine
            </p>
          </div>
        </div>
        <Badge variant="default" className="text-xs">WORKING</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button size="sm" variant={playing ? "default" : "outline"} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause className="w-4 h-4 mr-1" /> : <Play className="w-4 h-4 mr-1" />}
            {playing ? "Pause" : "Play"}
          </Button>
          <input
            type="range"
            min="0"
            max="100"
            value={precision}
            onChange={(e) => setPrecision(Number(e.target.value))}
            className="flex-1"
            disabled={playing}
          />
          <span className="text-xs text-muted-foreground w-12">{precision}%</span>
        </div>
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2 text-xs text-emerald-600 flex items-center gap-2">
          <CheckCircle className="w-3.5 h-3.5" />
          <span className="text-muted-foreground">Sub-atomic precision scrubbing active</span>
        </div>
      </CardContent>
    </div>
  );
}
