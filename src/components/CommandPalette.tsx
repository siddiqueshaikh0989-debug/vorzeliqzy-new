import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Command,
  Search,
  Plus,
  ImagePlus,
  Layers,
  Music4,
  Sparkles,
  LayoutTemplate,
  FolderOpen,
  Download,
  Save,
  Settings,
  Bell,
  Crown,
  Scissors,
} from "lucide-react";
import { Sheet } from "./Sheet";
import { emitAppEvent } from "@/lib/app-events";
import { useWorkspace } from "@/lib/workspace";

type Command = {
  label: string;
  hint: string;
  icon: typeof Search;
  run: () => void;
};

/** Global palette. Every command triggers an action that already exists. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { buzz } = useWorkspace();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const commands = useMemo<Command[]>(() => {
    const go = (to: string) => () => {
      void navigate({ to: to as "/" });
    };
    return [
      { label: "New Project", hint: "Open the editor", icon: Plus, run: go("/edit") },
      { label: "Import Media", hint: "Smart media library", icon: ImagePlus, run: go("/library") },
      { label: "Search Media", hint: "Find a clip, photo or take", icon: Search, run: () => { void navigate({ to: "/library" }); setTimeout(() => emitAppEvent("library:search"), 120); } },
      { label: "Open Editor", hint: "Timeline and tools", icon: Scissors, run: go("/edit") },
      { label: "Open Studio", hint: "Pro Studio tools", icon: Layers, run: go("/studio") },
      { label: "Open Audio", hint: "Audio Lab", icon: Music4, run: go("/audio") },
      { label: "Open AI", hint: "AI creator tools", icon: Sparkles, run: go("/ai") },
      { label: "Open Templates", hint: "Template library", icon: LayoutTemplate, run: go("/templates") },
      { label: "Open Projects", hint: "All your projects", icon: FolderOpen, run: go("/projects") },
      {
        label: "Export",
        hint: "Open export settings",
        icon: Download,
        run: () => {
          void navigate({ to: "/edit" });
          setTimeout(() => emitAppEvent("export:open"), 120);
        },
      },
      {
        label: "Save",
        hint: "Autosave the current edit now",
        icon: Save,
        run: () => {
          void navigate({ to: "/edit" });
          setTimeout(() => emitAppEvent("editor:save"), 120);
        },
      },
      { label: "Activity Center", hint: "Queue and notifications", icon: Bell, run: go("/activity") },
      { label: "Settings", hint: "Workspace, gestures, storage", icon: Settings, run: go("/settings") },
      { label: "Vorzeliqzy Premium", hint: "Plans and pricing", icon: Crown, run: go("/premium") },
    ];
  }, [navigate]);

  const results = commands.filter((c) =>
    `${c.label} ${c.hint}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Command palette"
      subtitle="Jump to any Vorzeliqzy action"
      labelledBy="palette-title"
    >
      <label className="flex items-center gap-2 rounded-xl border border-border bg-surface-raised px-3 py-2.5">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">Search commands</span>
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search commands…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </label>

      <ul className="mt-3 space-y-1.5">
        {results.map(({ label, hint, icon: Icon, run }) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => {
                buzz(8);
                onClose();
                run();
              }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-border bg-surface-raised px-3 py-2.5 text-left active:bg-secondary"
            >
              <Icon className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold">{label}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{hint}</span>
              </span>
            </button>
          </li>
        ))}
        {results.length === 0 ? (
          <li className="py-8 text-center text-xs text-muted-foreground">No matching command.</li>
        ) : null}
      </ul>
    </Sheet>
  );
}

/** Discoverable launcher: floating button plus Ctrl/Cmd+K. */
export function CommandPaletteLauncher() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open command palette"
        className="bg-forge fixed right-4 bottom-24 z-40 grid size-12 place-items-center rounded-full text-primary-foreground shadow-forge active:scale-95"
      >
        <Command className="size-5" aria-hidden />
      </button>
      <CommandPalette open={open} onClose={() => setOpen(false)} />
    </>
  );
}
