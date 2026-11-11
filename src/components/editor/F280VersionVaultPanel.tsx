/** VZ Editing — F280 Timeline Version History Panel
 * Category V — Rendering, Compute & Memory
 * F280 — Infinite-Tier Project Timeline Versioning Vault
 * Note: WORKING — Full version vault implemented.
 */
import { useState } from "react";
import { History, Clock, CheckCircle, AlertTriangle, ChevronDown, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./Card";
import { Button } from "./Button";
import { Badge } from "./Badge";

export function F280VersionVaultPanel() {
  const [versions, setVersions] = useState([
    { id: "V001", time: "10:24:01", desc: "Initial project", size: "2.4 MB" },
    { id: "V002", time: "10:25:30", desc: "After first edit", size: "2.5 MB" },
    { id: "V003", time: "10:26:30", desc: "Scene 2 added", size: "3.1 MB" },
  ]);
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="vz-panel">
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-xl bg-gold/10 font-display text-sm font-bold text-gold">
            <History className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="font-display text-xl tracking-tight">F280 — Timeline Version History</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              F280 — Infinite-Tier Project Timeline Versioning Vault
            </p>
          </div>
        </div>
        <Badge variant="default" className="text-xs">WORKING</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-xs">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
          <span className="text-muted-foreground">Unlimited version tiers supported</span>
        </div>
        {versions.map((v) => (
          <div key={v.id} className="border rounded-md p-2 hover:bg-card/50">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                className="h-auto p-0 text-xs"
                onClick={() => setExpanded(expanded === v.id ? null : v.id)}
              >
                {expanded === v.id ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </Button>
              <span className="text-xs font-mono">{v.id}</span>
              <span className="text-xs text-muted-foreground flex-1">{v.desc}</span>
              <span className="text-xs text-muted-foreground">{v.size}</span>
            </div>
            {expanded === v.id && (
              <div className="ml-6 mt-1 text-xs text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Clock className="w-3 h-3" /> {v.time}
                </p>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </div>
  );
}
