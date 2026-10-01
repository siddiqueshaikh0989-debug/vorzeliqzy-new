import { useState } from "react";
import {
  Sparkles, Captions, Scissors, Star, Focus, Wand2, Mic2, Music4, Image, BookOpen, Play,
  ChevronRight, Zap, Eye, Sun, Volume2,
} from "lucide-react";

const AI_TOOLS = [
  { name: "Auto Captions", icon: Captions, desc: "Generate captions from speech", free: true, category: "Text" },
  { name: "Smart Cut", icon: Scissors, desc: "AI-powered intelligent editing", free: true, category: "Edit" },
  { name: "Remove Silence", icon: Volume2, desc: "Auto-detect and remove silence", free: true, category: "Edit" },
  { name: "Highlight Detection", icon: Star, desc: "Find the best moments", free: true, category: "Analysis" },
  { name: "Auto Reframe", icon: Focus, desc: "Smart aspect ratio reframing", free: true, category: "Edit" },
  { name: "Object Tracking", icon: Eye, desc: "Track objects through video", free: false, category: "Motion" },
  { name: "Face Tracking", icon: Eye, desc: "Follow faces automatically", free: false, category: "Motion" },
  { name: "Background Removal", icon: Wand2, desc: "Remove video background", free: true, category: "Effects" },
  { name: "AI Relight", icon: Sun, desc: "Adjust lighting with AI", free: false, category: "Color" },
  { name: "AI Enhancement", icon: Zap, desc: "Upscale and enhance quality", free: false, category: "Quality" },
  { name: "AI Noise Removal", icon: Volume2, desc: "Clean audio with AI", free: true, category: "Audio" },
  { name: "AI Voice", icon: Mic2, desc: "Generate voiceovers", free: false, category: "Audio" },
  { name: "Voice Changer", icon: Mic2, desc: "Transform voice characteristics", free: false, category: "Audio" },
  { name: "Beat Detection", icon: Music4, desc: "Find beats in music tracks", free: true, category: "Audio" },
  { name: "Script to Video", icon: BookOpen, desc: "Create video from text script", free: false, category: "Create" },
  { name: "AI Image Gen", icon: Image, desc: "Generate images with AI", free: false, category: "Create" },
  // New AI workflow tools
  { name: "AI Clip Finder", icon: Scissors, desc: "Search and find specific clips by content", free: false, category: "Analysis" },
  { name: "AI Highlight Maker", icon: Star, desc: "Auto-select the best highlights from footage", free: false, category: "Analysis" },
  { name: "Scene Detection", icon: Play, desc: "Detect scene changes and camera cuts", free: true, category: "Edit" },
  { name: "AI Beat Matching", icon: Music4, desc: "Sync cuts and transitions to music beats", free: false, category: "Audio" },
  { name: "AI Smart Reframe", icon: Focus, desc: "AI reframing to keep subjects centered", free: false, category: "Edit" },
  { name: "AI Audio Cleanup", icon: Volume2, desc: "Remove noise, echo, and background audio", free: true, category: "Audio" },
  { name: "AI Subject Detection", icon: Eye, desc: "Detect and track main subjects in video", free: false, category: "Analysis" },
  { name: "AI Background Detection", icon: Image, desc: "Identify and segment backgrounds", free: false, category: "Analysis" },
  { name: "AI Clip Organization", icon: Play, desc: "Auto-sort and organize clips by content", free: false, category: "Edit" },
  { name: "AI Color Match", icon: Sun, desc: "Match color grade across multiple clips", free: false, category: "Color" },
];

const CATEGORIES = ["All", "Edit", "Text", "Motion", "Effects", "Color", "Audio", "Quality", "Analysis", "Create"];

export function AIToolsPanel({ onClose }: { onClose: () => void }) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");

  const filtered = selectedCategory === "All" ? AI_TOOLS : AI_TOOLS.filter((t) => t.category === selectedCategory);

  return (
    <div className="pb-6">
      {/* AI Badge */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/20 bg-gradient-to-r from-gold/[0.04] to-purple-500/[0.04]">
        <div className="size-8 rounded-xl bg-gradient-to-br from-gold/20 to-purple-500/20 flex items-center justify-center">
          <Sparkles className="size-4 text-gold" />
        </div>
        <div>
          <p className="text-[10px] font-bold text-foreground/70">AI Editing Tools</p>
          <p className="text-[8px] text-muted-foreground/40">Powered by AI · Results are editable</p>
        </div>
      </div>

      {/* Category tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto px-4 py-2 border-b border-border/20">
        {CATEGORIES.map((cat) => (
          <button key={cat} type="button" onClick={() => { setSelectedCategory(cat); setSelectedTool(null); }}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[9px] font-bold transition-all ${selectedCategory === cat ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40 hover:text-foreground/60"}`}>
            {cat}
          </button>
        ))}
      </div>

      {/* AI Prompt */}
      <div className="px-4 py-3 border-b border-border/20">
        <p className="text-[9px] font-bold text-foreground/50 mb-1.5">Edit Copilot</p>
        <div className="flex gap-1.5">
          <input type="text" placeholder='Describe what you want... e.g. "Make this cinematic"' value={prompt} onChange={(e) => setPrompt(e.target.value)} className="flex-1 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] px-3 py-2 text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none focus:border-gold/30" />
          <button type="button" className="rounded-xl bg-gradient-to-r from-gold/20 to-purple-500/20 border border-gold/20 px-3 py-2 text-[10px] font-bold text-gold/80 hover:from-gold/30 hover:to-purple-500/30 active:scale-95 transition-all">
            <Sparkles className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Tools grid */}
      <div className="grid grid-cols-2 gap-2 p-4">
        {filtered.map((tool) => (
          <button
            key={tool.name}
            type="button"
            onClick={() => setSelectedTool(selectedTool === tool.name ? null : tool.name)}
            className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 transition-all active:scale-95 ${selectedTool === tool.name ? "border-gold/40 bg-gold/10" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)] hover:border-border/30"}`}
          >
            <div className="flex items-center gap-1.5 w-full">
              <div className="relative">
                <tool.icon className="size-4 text-gold/50" />
                <div className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-gold" />
              </div>
              <span className="text-[9px] font-bold text-foreground/60 flex-1 text-left">{tool.name}</span>
              {!tool.free && <span className="text-[6px] rounded bg-gold/10 text-gold/50 px-1 py-px font-bold">PRO</span>}
            </div>
            <span className="text-[7px] text-muted-foreground/40 leading-tight">{tool.desc}</span>
          </button>
        ))}
      </div>

      {/* Selected tool action */}
      {selectedTool && (
        <div className="mx-4 p-3 rounded-xl border border-gold/20 bg-gold/[0.03] space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-3.5 text-gold/60" />
            <span className="text-[10px] font-bold text-gold/80">{selectedTool}</span>
          </div>
          <p className="text-[8px] text-muted-foreground/40">AI will analyze your current timeline and apply changes. Results are editable and can be undone.</p>
          <button type="button" className="w-full rounded-xl bg-gradient-to-r from-gold/20 to-primary/10 border border-gold/20 py-2.5 text-[10px] font-bold text-gold/80 hover:from-gold/30 hover:to-primary/15 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5">
            <Play className="size-3" />
            Run {selectedTool}
          </button>
        </div>
      )}
    </div>
  );
}
