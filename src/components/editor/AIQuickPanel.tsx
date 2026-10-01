/**
 * AIQuickPanel — Dedicated AI entry point with all AI tools organized.
 * Opens as an overlay with all AI capabilities in one view.
 */
import {
  Sparkles, Captions, Volume2, Mic2, Eye, Grid3X3, Sun, Film,
  Image, Wand2, Star, Zap, Music, Scissors, Type, Smartphone,
  Globe, Crosshair, Layers, BarChart3,
} from "lucide-react";
import { useEditor, type ToolPanel } from "./EditorContext";

interface AITool {
  label: string;
  desc: string;
  icon: typeof Sparkles;
  panel: ToolPanel;
  category: string;
  premium?: boolean;
  premiumPlus?: boolean;
}

const aiTools: AITool[] = [
  // Core AI
  { label: "AI Edit", desc: "Describe your edit in natural language", icon: Sparkles, panel: "ai-command-center", category: "Core AI" },
  { label: "Edit Copilot", desc: "AI editing suggestions", icon: Sparkles, panel: "auto-edit", category: "Core AI" },
  { label: "Quick Edit", desc: "One-click AI editing", icon: Zap, panel: "quick-edit", category: "Core AI" },
  { label: "Style Profile", desc: "Define your editing style", icon: Star, panel: "ai-style-profiles", category: "Core AI", premiumPlus: true },

  // Captions & Speech
  { label: "Auto Captions", desc: "AI speech-to-text captions", icon: Captions, panel: "captions", category: "Captions & Speech" },
  { label: "AI Voice", desc: "Text-to-speech narration", icon: Mic2, panel: "voice-recorder", category: "Captions & Speech" },
  { label: "Voice Changer", desc: "Transform voice with AI", icon: Volume2, panel: "voice-changer", category: "Captions & Speech", premium: true },
  { label: "Translate", desc: "Translate captions to any language", icon: Globe, panel: "subtitle-translator", category: "Captions & Speech" },

  // Visual AI
  { label: "Background Remove", desc: "AI cutout & background removal", icon: Eye, panel: "cutout", category: "Visual AI" },
  { label: "Smart Reframe", desc: "AI subject-aware cropping", icon: Grid3X3, panel: "aspect-converter", category: "Visual AI", premium: true },
  { label: "AI Relight", desc: "Intelligent relighting", icon: Sun, panel: "background", category: "Visual AI", premium: true },
  { label: "AI Image Generator", desc: "Generate images from text", icon: Image, panel: "ai-generative", category: "Visual AI", premiumPlus: true },

  // Production AI
  { label: "AI Director", desc: "AI editing plan & blueprint", icon: Star, panel: "ai-director", category: "Production", premiumPlus: true },
  { label: "Script → Video", desc: "Turn scripts into video", icon: Film, panel: "ai-director", category: "Production", premiumPlus: true },
  { label: "AI Shorts", desc: "Auto-generate short clips", icon: Smartphone, panel: "ai-long-to-short", category: "Production", premiumPlus: true },
  { label: "Podcast AI", desc: "AI podcast editing", icon: Music, panel: "ai-podcast", category: "Production", premiumPlus: true },
  { label: "Content Factory", desc: "Multi-format from one project", icon: Layers, panel: "ai-content-factory", category: "Production", premiumPlus: true },

  // Audio AI
  { label: "Beat Detection", desc: "Find beats in music", icon: Music, panel: "beat-workflow", category: "Audio AI" },
  { label: "Audio Enhance", desc: "Clean up audio", icon: Volume2, panel: "audio-controls", category: "Audio AI" },
  { label: "Mix Engineer", desc: "AI audio mixing", icon: BarChart3, panel: "ai-mix-engineer", category: "Audio AI", premiumPlus: true },
  { label: "Score Director", desc: "AI music structure", icon: Music, panel: "ai-score-director", category: "Audio AI", premiumPlus: true },

  // Analysis AI
  { label: "Smart Cut", desc: "Scene & silence detection", icon: Scissors, panel: "smart-cut", category: "Analysis" },
  { label: "Motion Tracking", desc: "Track objects & faces", icon: Crosshair, panel: "motion-tracking", category: "Analysis" },
  { label: "Edit Critique", desc: "AI analyzes your edit", icon: Sparkles, panel: "ai-edit-critique", category: "Analysis", premiumPlus: true },
  { label: "Quality Check", desc: "Pre-export quality analysis", icon: Wand2, panel: "edit-check", category: "Analysis" },
];

export function AIQuickPanel({ onClose }: { onClose: () => void }) {
  const { setActivePanel } = useEditor();

  const categories = [...new Set(aiTools.map((t) => t.category))];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0" />
      <div className="relative w-full max-w-2xl max-h-[85vh] rounded-2xl border border-gold/20 bg-[oklch(0.09_0.01_265)] shadow-panel overflow-hidden animate-[vz-scale-in_200ms_ease-out]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/30">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-gold/20 to-primary/20 border border-gold/15">
              <Sparkles className="size-5 text-gold" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">AI Core</h2>
              <p className="text-[11px] text-muted-foreground">All AI tools in one place</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-surface p-2 text-muted-foreground hover:text-foreground hover:bg-surface-raised transition-all"
          >
            ✕
          </button>
        </div>

        {/* Tools by category */}
        <div className="overflow-y-auto max-h-[calc(85vh-72px)] p-5 space-y-5">
          {categories.map((cat) => (
            <div key={cat}>
              <h3 className="text-[10px] font-bold tracking-[0.12em] uppercase text-muted-foreground/40 mb-2">
                {cat}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {aiTools
                  .filter((t) => t.category === cat)
                  .map((tool) => {
                    const ToolIcon = tool.icon;
                    return (
                      <button
                        key={tool.label}
                        type="button"
                        onClick={() => {
                          setActivePanel(tool.panel);
                          onClose();
                        }}
                        className="flex flex-col items-start gap-1.5 rounded-xl border border-border/30 bg-surface p-3 text-left transition-all hover:bg-surface-raised hover:border-border/50 active:scale-[0.97] group"
                      >
                        <div className="flex items-center gap-2 w-full">
                          <div className="grid size-7 place-items-center rounded-lg bg-surface-raised group-hover:bg-primary/10 transition-colors">
                            <ToolIcon className="size-3.5 text-muted-foreground/50 group-hover:text-primary transition-colors" />
                          </div>
                          {tool.premium && (
                            <span className="text-[7px] font-bold px-1.5 py-0.5 rounded-full bg-gold/10 text-gold/70">PRO</span>
                          )}
                          {tool.premiumPlus && (
                            <span className="text-[7px] font-bold px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400/70">PRO+</span>
                          )}
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-foreground/80">{tool.label}</p>
                          <p className="text-[9px] text-muted-foreground/40 mt-0.5 leading-relaxed">{tool.desc}</p>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
