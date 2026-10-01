import { useState } from "react";
import {
  Download, Upload, HardDrive, Clock, Check, Trash2, Shield,
  RefreshCw, Folder, Plus, AlertTriangle,
} from "lucide-react";

interface BackupEntry {
  id: string;
  name: string;
  date: string;
  size: string;
  type: "auto" | "manual";
  clips: number;
}

const sampleBackups: BackupEntry[] = [
  { id: "b1", name: "Auto-backup — Today 3:24 PM", date: "2 min ago", size: "2.4 MB", type: "auto", clips: 18 },
  { id: "b2", name: "Manual save — Before color grade", date: "1 hour ago", size: "2.3 MB", type: "manual", clips: 15 },
  { id: "b3", name: "Auto-backup — Today 2:15 PM", date: "2 hours ago", size: "2.2 MB", type: "auto", clips: 14 },
  { id: "b4", name: "Version 1.0 — Initial import", date: "Yesterday", size: "1.8 MB", type: "manual", clips: 8 },
];

export function ProjectBackup({ onClose }: { onClose: () => void }) {
  const [backups] = useState(sampleBackups);
  const [exporting, setExporting] = useState(false);

  return (
    <div className="pb-6">
      {/* Export/Import */}
      <div className="px-4 my-3 space-y-2">
        <button type="button" onClick={() => { setExporting(true); setTimeout(() => setExporting(false), 1500); }}
          className="w-full flex items-center gap-2.5 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-3 hover:bg-[oklch(0.14_0.01_265)] active:scale-95 transition-all">
          <Download className="size-4 text-gold/60" />
          <div className="flex-1 text-left">
            <p className="text-[10px] font-bold text-foreground/70">Export Project Backup</p>
            <p className="text-[8px] text-muted-foreground/40">Download a .vbak file with all project data</p>
          </div>
          {exporting && <RefreshCw className="size-3 text-gold animate-spin" />}
        </button>
        <button type="button" className="w-full flex items-center gap-2.5 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-3 hover:bg-[oklch(0.14_0.01_265)] active:scale-95 transition-all">
          <Upload className="size-4 text-muted-foreground/40" />
          <div className="flex-1 text-left">
            <p className="text-[10px] font-bold text-foreground/70">Import Backup</p>
            <p className="text-[8px] text-muted-foreground/40">Restore from a .vbak backup file</p>
          </div>
        </button>
      </div>

      {/* Storage */}
      <div className="px-4 mb-3">
        <div className="rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <HardDrive className="size-3.5 text-muted-foreground/40" />
              <span className="text-[9px] font-bold text-foreground/60">Local Storage</span>
            </div>
            <span className="text-[8px] text-muted-foreground/40">4 backups · 8.7 MB</span>
          </div>
          <div className="h-2 rounded-full bg-[oklch(0.18_0.01_265)] overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-gold/60 to-gold" style={{ width: "17%" }} />
          </div>
          <div className="flex justify-between text-[7px] text-muted-foreground/30 mt-1">
            <span>8.7 MB used</span>
            <span>50 MB available</span>
          </div>
        </div>
      </div>

      {/* Backup History */}
      <div className="px-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[9px] font-bold text-foreground/60">Backup History</p>
          <button type="button" className="text-[8px] text-gold/60 hover:text-gold">Create Now</button>
        </div>
        <div className="space-y-1.5">
          {backups.map((backup) => (
            <div key={backup.id} className="flex items-center gap-2.5 rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] px-2.5 py-2">
              <div className={`size-2 rounded-full ${backup.type === "auto" ? "bg-teal/40" : "bg-gold/40"}`} />
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-bold text-foreground/60 truncate">{backup.name}</p>
                <p className="text-[7px] text-muted-foreground/30">{backup.date} · {backup.size} · {backup.clips} clips</p>
              </div>
              <button type="button" className="rounded-lg bg-gold/10 px-2 py-1 text-[7px] font-bold text-gold/60 border border-gold/15 hover:bg-gold/20 active:scale-95 transition-all">Restore</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
