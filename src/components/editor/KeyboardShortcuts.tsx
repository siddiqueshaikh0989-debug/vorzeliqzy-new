import { useState } from "react";
import { Keyboard, Command, Search, ChevronDown, ChevronRight, RotateCcw, Maximize2, Eye, Grid3X3, Ruler, Monitor } from "lucide-react";

function Section({ title, icon: Icon, defaultOpen = true, children }: { title: string; icon: typeof Keyboard; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-3 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        <Icon className="size-3 text-muted-foreground/40" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-3 pb-3 space-y-1">{children}</div>}
    </div>
  );
}

const shortcuts = {
  "Playback": [
    { action: "Play / Pause", keys: "Space" },
    { action: "Previous frame", keys: "←" },
    { action: "Next frame", keys: "→" },
    { action: "Go to start", keys: "Home" },
    { action: "Go to end", keys: "End" },
  ],
  "Editing": [
    { action: "Split at playhead", keys: "Ctrl+K" },
    { action: "Delete clip", keys: "Delete / Backspace" },
    { action: "Copy", keys: "Ctrl+C" },
    { action: "Paste", keys: "Ctrl+V" },
    { action: "Duplicate", keys: "Ctrl+D" },
    { action: "Undo", keys: "Ctrl+Z" },
    { action: "Redo", keys: "Ctrl+Shift+Z" },
    { action: "Select all", keys: "Ctrl+A" },
    { action: "Zoom in timeline", keys: "Ctrl++" },
    { action: "Zoom out timeline", keys: "Ctrl+-" },
    { action: "Fit timeline", keys: "Ctrl+0" },
  ],
  "Navigation": [
    { action: "Add marker", keys: "M" },
    { action: "Jump to next marker", keys: "Shift+→" },
    { action: "Jump to previous marker", keys: "Shift+←" },
    { action: "Toggle snapping", keys: "S" },
    { action: "Toggle mute", keys: "Shift+M" },
  ],
  "Timeline": [
    { action: "Ripple delete", keys: "Shift+Delete" },
    { action: "Trim start", keys: "Alt+←" },
    { action: "Trim end", keys: "Alt+→" },
    { action: "Nudge left", keys: "Ctrl+←" },
    { action: "Nudge right", keys: "Ctrl+→" },
    { action: "Multi-select", keys: "Shift+Click" },
  ],
};

export function KeyboardShortcuts({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState("");

  const allShortcuts = Object.entries(shortcuts).flatMap(([category, items]) =>
    items.map((s) => ({ ...s, category }))
  );

  const filtered = search
    ? allShortcuts.filter((s) => s.action.toLowerCase().includes(search.toLowerCase()) || s.keys.toLowerCase().includes(search.toLowerCase()))
    : null;

  return (
    <div className="flex flex-col max-h-[70vh] overflow-y-auto">
      {/* Search */}
      <div className="px-3 py-2 border-b border-border/20 shrink-0">
        <div className="flex items-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5">
          <Search className="size-3 text-muted-foreground/40" />
          <input type="text" placeholder="Search shortcuts..." value={search} onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered ? (
          <div className="p-2 space-y-0.5">
            {filtered.length === 0 && <p className="text-center text-[10px] text-muted-foreground/30 py-4">No shortcuts found</p>}
            {filtered.map((s, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-[oklch(0.11_0.01_265)]">
                <span className="text-[9px] text-foreground/50">{s.action}</span>
                <kbd className="text-[8px] font-mono bg-[oklch(0.14_0.01_265)] border border-border/20 rounded px-1.5 py-0.5 text-gold/70">{s.keys}</kbd>
              </div>
            ))}
          </div>
        ) : (
          Object.entries(shortcuts).map(([category, items]) => (
            <Section key={category} title={category} icon={Keyboard} defaultOpen={true}>
              {items.map((s) => (
                <div key={s.action} className="flex items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-[oklch(0.11_0.01_265)]">
                  <span className="text-[9px] text-foreground/50">{s.action}</span>
                  <kbd className="text-[8px] font-mono bg-[oklch(0.14_0.01_265)] border border-border/20 rounded px-1.5 py-0.5 text-gold/70">{s.keys}</kbd>
                </div>
              ))}
            </Section>
          ))
        )}
      </div>

      {/* Custom Shortcuts */}
      <Section title="Custom Shortcuts" icon={Command} defaultOpen={false}>
        <div className="space-y-2">
          {[
            { action: "Toggle fullscreen", defaultKey: "F", customKey: "F" },
            { action: "Export video", defaultKey: "Ctrl+E", customKey: "Ctrl+E" },
            { action: "Save project", defaultKey: "Ctrl+S", customKey: "Ctrl+S" },
            { action: "Quick edit mode", defaultKey: "Ctrl+Q", customKey: "Ctrl+Q" },
          ].map((s) => (
            <div key={s.action} className="flex items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-[oklch(0.11_0.01_265)]">
              <span className="text-[9px] text-foreground/50">{s.action}</span>
              <kbd className="text-[8px] font-mono bg-[oklch(0.14_0.01_265)] border border-border/20 rounded px-1.5 py-0.5 text-gold/70 cursor-pointer hover:bg-gold/10 transition-all" title="Click to customize">{s.customKey}</kbd>
            </div>
          ))}
          <button type="button" className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border/25 px-3 py-1.5 text-[8px] text-muted-foreground/40 hover:border-gold/30 hover:text-gold/50 active:scale-95 transition-all">
            + Add Custom Shortcut
          </button>
        </div>
      </Section>

      {/* Editor View Controls */}
      <Section title="Editor View" icon={Monitor} defaultOpen={false}>
        <div className="space-y-2">
          <ToggleRow label="Fullscreen editor" desc="Maximize the editing workspace" />
          <ToggleRow label="Show safe zones" desc="Display title-safe and action-safe areas" />
          <ToggleRow label="Show rulers" desc="Display horizontal and vertical rulers" />
          <ToggleRow label="Show guides" desc="Display alignment guides" />
          <ToggleRow label="Snap to guides" desc="Automatically snap elements to guides" />
          <ToggleRow label="Show grid overlay" desc="Display a grid on the preview" />
          <ToggleRow label="Show frame counter" desc="Display frame number on preview" />
          <ToggleRow label="High contrast mode" desc="Increase contrast for visibility" />
        </div>
      </Section>

      <div className="px-3 py-2 border-t border-border/20 shrink-0">
        <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2 text-[9px] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
          <RotateCcw className="size-3" /> Reset to Default
        </button>
      </div>
    </div>
  );
}

function ToggleRow({ label, desc }: { label: string; desc: string }) {
  const [active, setActive] = useState(false);
  return (
    <button type="button" onClick={() => setActive(!active)} className="flex items-center justify-between w-full rounded-lg px-2.5 py-1.5 hover:bg-[oklch(0.11_0.01_265)] transition-all">
      <div className="flex-1 text-left">
        <p className="text-[9px] text-foreground/50">{label}</p>
        <p className="text-[7px] text-muted-foreground/30">{desc}</p>
      </div>
      <div className={`w-7 h-3.5 rounded-full transition-all relative shrink-0 ${active ? "bg-gold" : "bg-[oklch(0.22_0.01_265)]"}`}>
        <div className={`absolute top-0.5 size-2.5 rounded-full bg-white shadow transition-all ${active ? "left-3.5" : "left-0.5"}`} />
      </div>
    </button>
  );
}
