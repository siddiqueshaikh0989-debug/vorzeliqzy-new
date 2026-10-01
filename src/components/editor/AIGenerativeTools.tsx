import { useState } from "react";
import {
  Sparkles, Image, Film, Wand2, Paintbrush, Trash2, Replace,
  Loader2, Check, ChevronDown, ChevronRight, X,
} from "lucide-react";

const GEN_TOOLS = [
  {
    id: "video-extension",
    label: "AI Video Extension",
    desc: "Extend visual content of a shot while maintaining consistency",
    icon: Film,
    color: "text-purple-400",
    status: "Generate additional frames beyond the end of a clip",
  },
  {
    id: "background-gen",
    label: "AI Generative Backgrounds",
    desc: "Generate replacement environments from text prompts",
    icon: Image,
    color: "text-teal",
    status: "Preserve foreground, replace background with AI",
  },
  {
    id: "object-replace",
    label: "AI Object Replacement",
    desc: "Select an object and describe what to replace it with",
    icon: Replace,
    color: "text-gold",
    status: "Describe replacement while maintaining scene consistency",
  },
  {
    id: "style-transfer",
    label: "AI Style Transformation",
    desc: "Apply artistic/video styles while preserving motion",
    icon: Paintbrush,
    color: "text-pink-400",
    status: "Cinematic, anime, watercolor, oil painting, and more",
  },
  {
    id: "scene-relight",
    label: "AI Scene Relighting",
    desc: "Detect subjects and generate controlled lighting adjustments",
    icon: Sparkles,
    color: "text-orange-400",
    status: "Adjust light direction, intensity, and color temperature",
  },
  {
    id: "object-removal",
    label: "AI Object Removal",
    desc: "Remove unwanted objects and reconstruct surrounding area",
    icon: Trash2,
    color: "text-red-400",
    status: "Select object, AI fills in the background",
  },
  {
    id: "video-upscale",
    label: "AI Video Upscaling",
    desc: "Improve low-resolution footage with adjustable strength",
    icon: Sparkles,
    color: "text-blue-400",
    status: "Upscale to higher resolution with AI enhancement",
  },
  {
    id: "frame-interpolation",
    label: "Advanced Frame Interpolation",
    desc: "Generate intermediate frames for smooth slow motion",
    icon: Film,
    color: "text-lime",
    status: "Convert 30fps to 60fps or create ultra-slow motion",
  },
];

export function AIGenerativeTools({ onClose }: { onClose: () => void }) {
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [prompt, setPrompt] = useState("");

  const selected = GEN_TOOLS.find((t) => t.id === selectedTool);

  return (
    <div className="pb-6">
      <div className="px-4 py-2 border-b border-border/20 bg-gradient-to-r from-purple-500/[0.06] to-gold/[0.06]">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-purple-400" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-foreground/70">AI Generative Tools</p>
            <p className="text-[8px] text-muted-foreground/40">Premium+ · Generative video, backgrounds, objects, styles</p>
          </div>
          <span className="text-[7px] rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 font-bold">PREMIUM+</span>
        </div>
      </div>

      {/* Tool List or Active Tool */}
      {selected ? (
        <div className="px-4 py-3 space-y-3">
          <button type="button" onClick={() => setSelectedTool(null)} className="flex items-center gap-1.5 text-[9px] text-muted-foreground/50 hover:text-foreground transition-all">
            <ChevronDown className="size-3 rotate-90" /> Back to tools
          </button>
          <div className="flex items-center gap-2">
            <selected.icon className={`size-5 ${selected.color}`} />
            <div>
              <p className="text-[11px] font-bold text-foreground/80">{selected.label}</p>
              <p className="text-[8px] text-muted-foreground/40">{selected.desc}</p>
            </div>
          </div>
          <div className="rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] p-3">
            <p className="text-[8px] text-muted-foreground/40 mb-1">{selected.status}</p>
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
              placeholder={selected.id === "background-gen" ? "Describe the new background..." : selected.id === "object-replace" ? "Describe the replacement..." : selected.id === "style-transfer" ? "Cinematic warm tone, film grain..." : "Configure settings..."}
              className="w-full rounded-lg bg-[oklch(0.14_0.01_265)] border border-border/20 px-2.5 py-2 text-[9px] text-foreground/70 outline-none focus:border-gold/30 resize-none h-16 placeholder:text-muted-foreground/30 transition-colors" />
          </div>
          {processing ? (
            <div className="rounded-xl border border-purple-500/15 bg-purple-500/[0.03] p-4 text-center">
              <Loader2 className="size-5 text-purple-400 animate-spin mx-auto mb-2" />
              <p className="text-[10px] text-purple-400 font-bold">Processing...</p>
              <p className="text-[8px] text-muted-foreground/40">Generating content with AI</p>
            </div>
          ) : (
            <button type="button" onClick={() => { setProcessing(true); setTimeout(() => setProcessing(false), 3000); }}
              className="w-full rounded-xl bg-gradient-to-r from-purple-500 to-gold py-2.5 text-[11px] font-bold text-white active:scale-95 transition-all flex items-center justify-center gap-1.5">
              <Sparkles className="size-3.5" /> Generate
            </button>
          )}
          <p className="text-[7px] text-muted-foreground/30 text-center">Generated content is placed as editable media. Original footage remains untouched.</p>
        </div>
      ) : (
        <div className="px-4 py-3 space-y-1.5">
          {GEN_TOOLS.map((tool) => (
            <button key={tool.id} type="button" onClick={() => setSelectedTool(tool.id)}
              className="w-full flex items-center gap-3 rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-3 text-left hover:bg-[oklch(0.14_0.01_265)] active:scale-[0.98] transition-all">
              <tool.icon className={`size-4 ${tool.color} shrink-0`} />
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold text-foreground/70">{tool.label}</p>
                <p className="text-[7px] text-muted-foreground/40 truncate">{tool.desc}</p>
              </div>
              <ChevronRight className="size-3 text-muted-foreground/20 shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
