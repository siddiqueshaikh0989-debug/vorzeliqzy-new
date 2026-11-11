/**
 * RegistryPanel
 * ─────────────
 * Loads a panel from the feature registry on demand instead of importing the
 * registry (and its 200 panel modules) into the initial client bundle.
 */
import { useEffect, useState } from "react";

const TITLES: Record<string, string> = {
  "media-bin": "Media Bin",
  "audio-controls": "Audio Controls",
  "music-library": "Music Library",
  "voice-recorder": "Voice Recorder",
  "text-editor": "Text",
  captions: "Captions",
  "kinetic-captions": "Kinetic Captions",
  "subtitle-translator": "Subtitle Translator",
  stickers: "Stickers",
  "overlay-tool": "Overlay",
  transitions: "Transitions",
  effects: "Effects",
  "vfx-stack": "VFX Stack",
  presets: "Presets",
  "before-after": "Before / After",
  filters: "Filters",
  adjust: "Adjust",
  curves: "Curves",
  templates: "Templates",
  ai: "AI Tools",
  "auto-edit": "Auto Edit",
  "ai-command-center": "AI Command Centre",
  "ai-director": "AI Director",
};

export function panelTitle(id: string): string {
  return TITLES[id] ?? id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function RegistryPanel({ id }: { id: string }) {
  const [node, setNode] = useState<React.ReactNode>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    setNode(null);
    setMissing(false);
    import("../feature-registry")
      .then((mod) => {
        if (!alive) return;
        const def = mod.getPanel(id);
        if (def) setNode(def.component);
        else setMissing(true);
      })
      .catch(() => alive && setMissing(true));
    return () => {
      alive = false;
    };
  }, [id]);

  if (missing) return <p className="p-4 text-[10px] text-white/35">Panel “{id}” is not registered.</p>;

  if (!node) {
    return (
      <div className="space-y-2 p-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded-lg bg-white/[0.04]" />
        ))}
      </div>
    );
  }

  return <>{node}</>;
}
