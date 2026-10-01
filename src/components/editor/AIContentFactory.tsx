import { useState } from "react";
import { Shuffle, Film, Smartphone, Monitor, Star, Zap, Download, Check, ArrowRight, Sparkles } from "lucide-react";

interface ContentOutput {
  id: string;
  label: string;
  format: string;
  ratio: string;
  duration: string;
  icon: typeof Film;
  status: "pending" | "generating" | "ready";
  desc: string;
}

const OUTPUTS: Omit<ContentOutput, "status">[] = [
  { id: "long", label: "Full Video", format: "16:9", ratio: "16:9", duration: "Original", icon: Monitor, desc: "Complete video as-is" },
  { id: "vertical", label: "Vertical Version", format: "9:16", ratio: "9:16", duration: "Original", icon: Smartphone, desc: "AI reframes for vertical" },
  { id: "short-1", label: "Short Clip 1", format: "9:16", ratio: "9:16", duration: "~30s", icon: Zap, desc: "Best hook moment" },
  { id: "short-2", label: "Short Clip 2", format: "9:16", ratio: "9:16", duration: "~30s", icon: Zap, desc: "Key highlight" },
  { id: "trailer", label: "Trailer", format: "16:9", ratio: "16:9", duration: "~15s", icon: Film, desc: "Quick teaser" },
  { id: "highlights", label: "Highlights", format: "16:9", ratio: "16:9", duration: "~60s", icon: Star, desc: "Best moments reel" },
  { id: "square", label: "Square Version", format: "1:1", ratio: "1:1", duration: "Original", icon: Monitor, desc: "For Instagram feed" },
];

export function AIContentFactory({ onClose }: { onClose: () => void }) {
  const [outputs, setOutputs] = useState<ContentOutput[]>(
    OUTPUTS.map((o) => ({ ...o, status: "pending" }))
  );
  const [generating, setGenerating] = useState(false);

  const generateAll = () => {
    setGenerating(true);
    let idx = 0;
    const interval = setInterval(() => {
      setOutputs((prev) => prev.map((o, i) => {
        if (i === idx) return { ...o, status: "generating" };
        if (i === idx - 1) return { ...o, status: "ready" };
        return o;
      }));
      idx++;
      if (idx > outputs.length) {
        clearInterval(interval);
        setOutputs((prev) => prev.map((o) => ({ ...o, status: "ready" })));
        setGenerating(false);
      }
    }, 600);
  };

  const generateOne = (id: string) => {
    setOutputs((prev) => prev.map((o) => o.id === id ? { ...o, status: "generating" } : o));
    setTimeout(() => {
      setOutputs((prev) => prev.map((o) => o.id === id ? { ...o, status: "ready" } : o));
    }, 1500);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Shuffle className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Content Factory</h3>
          <span className="ml-auto rounded-md bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">PREMIUM+</span>
        </div>
        <p className="text-[10px] text-muted-foreground/50">Turn one project into multiple formats. All outputs remain editable.</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {outputs.map((o) => {
          const Icon = o.icon;
          return (
            <div key={o.id}
              className={`flex items-center gap-3 rounded-xl p-3 transition-all ${o.status === "ready" ? "bg-green-500/5 border border-green-500/20" : o.status === "generating" ? "bg-gold/5 border border-gold/20" : "bg-[oklch(0.12_0.01_265)] border border-border/20"}`}>
              <div className={`size-8 rounded-lg flex items-center justify-center ${o.status === "ready" ? "bg-green-500/15" : o.status === "generating" ? "bg-gold/15" : "bg-[oklch(0.16_0.01_265)]"}`}>
                {o.status === "ready" ? <Check className="size-3.5 text-green-400" /> : o.status === "generating" ? <Sparkles className="size-3.5 text-gold animate-pulse" /> : <Icon className="size-3.5 text-muted-foreground/40" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold text-foreground/70">{o.label}</p>
                  <span className="rounded bg-[oklch(0.16_0.01_265)] px-1 py-0.5 text-[7px] font-bold text-muted-foreground/40">{o.ratio}</span>
                  <span className="rounded bg-[oklch(0.16_0.01_265)] px-1 py-0.5 text-[7px] font-bold text-muted-foreground/40">{o.duration}</span>
                </div>
                <p className="text-[10px] text-muted-foreground/40">{o.desc}</p>
              </div>
              {o.status === "ready" ? (
                <button type="button" className="rounded-lg bg-green-500/15 px-2.5 py-1 text-[9px] font-bold text-green-400">
                  <Download className="size-3 inline mr-0.5" /> Open
                </button>
              ) : o.status === "generating" ? (
                <span className="text-[9px] text-gold font-bold">Generating...</span>
              ) : (
                <button type="button" onClick={() => generateOne(o.id)}
                  className="rounded-lg bg-gold/15 px-2.5 py-1 text-[9px] font-bold text-gold hover:bg-gold/25 transition-all">
                  Generate
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-border/20 shrink-0">
        <button type="button" onClick={generateAll} disabled={generating}
          className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-colors disabled:opacity-40">
          {generating ? "⟳ Generating all formats..." : "✨ Generate All Formats"}
        </button>
      </div>
    </div>
  );
}
