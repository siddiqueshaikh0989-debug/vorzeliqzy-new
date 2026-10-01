import { useState } from "react";
import { Cloud, Smartphone, Monitor, Laptop, Download, Upload, RefreshCw, Check, Clock, Wifi, WifiOff, ChevronDown, ChevronRight, HardDrive, ArrowRight } from "lucide-react";

interface SyncDevice { id: string; name: string; type: "phone" | "tablet" | "desktop" | "laptop"; lastSync: string; online: boolean; }

const SYNC_DEVICES: SyncDevice[] = [
  { id: "d1", name: "iPhone 15 Pro", type: "phone", lastSync: "2 min ago", online: true },
  { id: "d2", name: "iPad Pro", type: "tablet", lastSync: "15 min ago", online: true },
  { id: "d3", name: "MacBook Pro", type: "laptop", lastSync: "1 hour ago", online: false },
  { id: "d4", name: "Desktop Studio", type: "desktop", lastSync: "3 days ago", online: false },
];

const DeviceIcon = ({ type }: { type: string }) => {
  switch (type) {
    case "phone": return <Smartphone className="size-4" />;
    case "tablet": return <Smartphone className="size-4 rotate-45" />;
    case "laptop": return <Laptop className="size-4" />;
    case "desktop": return <Monitor className="size-4" />;
    default: return <Monitor className="size-4" />;
  }
};

export function CloudSyncTool({ onClose }: { onClose: () => void }) {
  const [cloudEnabled, setCloudEnabled] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [storageUsed] = useState(2.4);
  const [storageTotal] = useState(10);
  const [exporting, setExporting] = useState(false);
  const [exportComplete, setExportComplete] = useState(false);

  const triggerSync = () => {
    setSyncing(true);
    setTimeout(() => setSyncing(false), 2000);
  };

  const triggerExport = () => {
    setExporting(true);
    setTimeout(() => { setExporting(false); setExportComplete(true); }, 1500);
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* Cloud Status */}
      <div className="px-4 pt-4 pb-3 border-b border-border/15 shrink-0">
        <div className="flex items-center gap-3">
          <div className={`size-10 rounded-xl grid place-items-center ${cloudEnabled ? "bg-gold/10 border border-gold/20" : "bg-foreground/5 border border-border/15"}`}>
            <Cloud className={`size-5 ${cloudEnabled ? "text-gold" : "text-muted-foreground/30"}`} />
          </div>
          <div className="flex-1">
            <h3 className="text-[11px] font-bold text-foreground/80">Cloud Projects</h3>
            <p className="text-[9px] text-muted-foreground/40">{cloudEnabled ? "Syncing across devices" : "Cloud sync disabled"}</p>
          </div>
          <button type="button" onClick={() => setCloudEnabled(!cloudEnabled)}
            className={`w-10 h-5.5 rounded-full transition-all relative ${cloudEnabled ? "bg-gold/30" : "bg-foreground/10"}`}>
            <div className={`absolute top-0.5 size-4.5 rounded-full transition-all ${cloudEnabled ? "left-5 bg-gold" : "left-0.5 bg-foreground/30"}`} />
          </button>
        </div>

        {/* Storage */}
        <div className="mt-3">
          <div className="flex items-center justify-between">
            <span className="text-[9px] text-muted-foreground/50 font-bold">Storage</span>
            <span className="text-[9px] text-muted-foreground/40">{storageUsed} GB / {storageTotal} GB</span>
          </div>
          <div className="h-1.5 rounded-full bg-foreground/10 mt-1 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-gold/50 to-gold" style={{ width: `${(storageUsed / storageTotal) * 100}%` }} />
          </div>
        </div>
      </div>

      {/* Sync Settings */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 py-3 space-y-2">
          <ToggleRow label="Auto Sync" desc="Sync changes automatically" value={autoSync} onChange={setAutoSync} />
          <ToggleRow label="Wi-Fi Only" desc="Only sync on Wi-Fi connections" value={false} onChange={() => {}} />

          <button type="button" onClick={triggerSync} disabled={syncing || !cloudEnabled}
            className="w-full rounded-xl bg-gold/10 border border-gold/20 px-3 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all flex items-center justify-center gap-2 disabled:opacity-40">
            {syncing ? (
              <><RefreshCw className="size-3 animate-spin" /> Syncing...</>
            ) : (
              <><RefreshCw className="size-3" /> Sync Now</>
            )}
          </button>
        </div>

        {/* Connected Devices */}
        <div className="px-4 pb-3">
          <h4 className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold mb-2">Connected Devices</h4>
          <div className="space-y-1.5">
            {SYNC_DEVICES.map((device) => (
              <div key={device.id} className="flex items-center gap-2.5 rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/10 px-3 py-2">
                <DeviceIcon type={device.type} />
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-bold text-foreground/70 block truncate">{device.name}</span>
                  <span className="text-[8px] text-muted-foreground/30 flex items-center gap-1">
                    <Clock className="size-2" />{device.lastSync}
                  </span>
                </div>
                <div className={`size-2 rounded-full ${device.online ? "bg-lime" : "bg-foreground/20"}`} />
              </div>
            ))}
          </div>
        </div>

        {/* Export/Import */}
        <div className="px-4 pb-3">
          <h4 className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold mb-2">Project Packages</h4>
          <div className="space-y-1.5">
            <button type="button" onClick={triggerExport} disabled={exporting}
              className="w-full flex items-center gap-2.5 rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/10 px-3 py-2.5 hover:bg-[oklch(0.13_0.01_265)] transition-all">
              <div className="size-8 rounded-lg bg-gold/10 grid place-items-center border border-gold/15">
                <Download className="size-3.5 text-gold" />
              </div>
              <div className="text-left">
                <span className="text-[10px] font-bold text-foreground/70 block">
                  {exportComplete ? "Export Complete ✓" : exporting ? "Exporting..." : "Export Project"}
                </span>
                <span className="text-[8px] text-muted-foreground/30">Save as .vorzeli project package</span>
              </div>
              <ArrowRight className="size-3 text-muted-foreground/20 ml-auto" />
            </button>

            <button type="button" className="w-full flex items-center gap-2.5 rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/10 px-3 py-2.5 hover:bg-[oklch(0.13_0.01_265)] transition-all">
              <div className="size-8 rounded-lg bg-foreground/5 grid place-items-center border border-border/15">
                <Upload className="size-3.5 text-muted-foreground/50" />
              </div>
              <div className="text-left">
                <span className="text-[10px] font-bold text-foreground/70 block">Import Project</span>
                <span className="text-[8px] text-muted-foreground/30">Open a .vorzeli project package</span>
              </div>
              <ArrowRight className="size-3 text-muted-foreground/20 ml-auto" />
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-border/20 px-4 py-2.5 bg-[oklch(0.08_0.01_265)] shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/40">{SYNC_DEVICES.filter((d) => d.online).length} devices online</span>
          <button type="button" onClick={onClose} className="rounded-xl bg-gold/10 border border-gold/20 px-3 py-1.5 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className="flex items-center justify-between w-full rounded-xl bg-[oklch(0.10_0.01_265)] border border-border/10 px-3 py-2 hover:bg-[oklch(0.13_0.01_265)] transition-all">
      <div>
        <span className="text-[10px] font-bold text-foreground/70 block">{label}</span>
        <span className="text-[8px] text-muted-foreground/40">{desc}</span>
      </div>
      <div className={`w-8 h-4.5 rounded-full transition-all relative ${value ? "bg-gold/30" : "bg-foreground/10"}`}>
        <div className={`absolute top-0.5 size-3.5 rounded-full transition-all ${value ? "left-3.5 bg-gold" : "left-0.5 bg-foreground/30"}`} />
      </div>
    </button>
  );
}
