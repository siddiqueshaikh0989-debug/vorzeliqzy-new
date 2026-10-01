import { useState, useEffect, useRef } from "react";
import { Type, Play, Pause, RotateCcw, FlipHorizontal, Mic, ChevronDown, ChevronRight, Settings } from "lucide-react";

export function TeleprompterTool({ onClose }: { onClose: () => void }) {
  const [script, setScript] = useState(
    "Welcome to my video! Today we're going to explore something amazing. " +
    "Let's get started with the first topic. " +
    "Make sure to like and subscribe for more content like this. " +
    "Thanks for watching, and I'll see you in the next one!"
  );
  const [speed, setSpeed] = useState(1);
  const [fontSize, setFontSize] = useState(18);
  const [transparency, setTransparency] = useState(80);
  const [mirror, setMirror] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const [recording, setRecording] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (scrolling && scrollRef.current) {
      intervalRef.current = setInterval(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop += speed * 2;
          if (scrollRef.current.scrollTop >= scrollRef.current.scrollHeight - scrollRef.current.clientHeight) {
            setScrolling(false);
          }
        }
      }, 50);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [scrolling, speed]);

  const reset = () => {
    setScrolling(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* Script Editor */}
      <div className="px-4 pt-3 shrink-0">
        <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Script</label>
        <textarea
          value={script}
          onChange={(e) => setScript(e.target.value)}
          className="mt-1.5 w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-3 py-2.5 text-[11px] text-foreground/70 resize-none h-20 focus:outline-none focus:border-gold/30 leading-relaxed"
          placeholder="Enter your script..."
        />
      </div>

      {/* Preview Area */}
      <div className="mx-4 mt-3 rounded-xl bg-black/80 border border-border/20 h-32 relative overflow-hidden">
        <div
          ref={scrollRef}
          className="absolute inset-0 p-4 overflow-y-auto"
          style={{
            opacity: transparency / 100,
            transform: mirror ? "scaleX(-1)" : "none",
          }}
        >
          <p style={{ fontSize: `${fontSize}px`, lineHeight: 1.6 }} className="text-white/90 font-display">
            {script}
          </p>
        </div>
        {/* Scroll indicator */}
        {scrolling && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-t from-black to-transparent">
            <div className="h-full bg-gold/60 transition-all" style={{ width: scrollRef.current ? `${(scrollRef.current.scrollTop / (scrollRef.current.scrollHeight - scrollRef.current.clientHeight || 1)) * 100}%` : "0%" }} />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="px-4 py-3 space-y-3 flex-1 overflow-y-auto">
        {/* Playback Controls */}
        <div className="flex items-center justify-center gap-3">
          <button type="button" onClick={reset}
            className="rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 p-3 text-muted-foreground/50 hover:text-foreground hover:bg-[oklch(0.15_0.01_265)] active:scale-90 transition-all">
            <RotateCcw className="size-4" />
          </button>
          <button type="button" onClick={() => setScrolling(!scrolling)}
            className="rounded-full bg-gradient-to-br from-gold/20 to-primary/10 border border-gold/25 p-4 text-gold hover:from-gold/30 hover:to-primary/15 active:scale-95 transition-all">
            {scrolling ? <Pause className="size-5" /> : <Play className="size-5 ml-0.5" />}
          </button>
          <button type="button" onClick={() => setRecording(!recording)}
            className={`rounded-xl border p-3 transition-all ${recording ? "bg-red-500/20 border-red-500/30 text-red-400 animate-pulse" : "bg-[oklch(0.12_0.01_265)] border-border/20 text-muted-foreground/50 hover:text-foreground hover:bg-[oklch(0.15_0.01_265)]"}`}>
            <Mic className="size-4" />
          </button>
        </div>

        {/* Speed */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Speed</label>
            <span className="text-[10px] font-display text-gold tabular-nums">{speed.toFixed(1)}×</span>
          </div>
          <input type="range" min={0.3} max={5} step={0.1} value={speed} onChange={(e) => setSpeed(Number(e.target.value))}
            className="slider-gold mt-1 w-full" />
          <div className="flex justify-between text-[7px] text-muted-foreground/30 mt-0.5">
            <span>Slow</span><span>Normal</span><span>Fast</span>
          </div>
        </div>

        {/* Font Size */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Text Size</label>
            <span className="text-[10px] font-display text-gold tabular-nums">{fontSize}px</span>
          </div>
          <input type="range" min={12} max={36} step={2} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))}
            className="slider-gold mt-1 w-full" />
        </div>

        {/* Transparency */}
        <div>
          <div className="flex items-center justify-between">
            <label className="text-[9px] text-muted-foreground/50 uppercase tracking-wider font-bold">Transparency</label>
            <span className="text-[10px] font-display text-gold tabular-nums">{transparency}%</span>
          </div>
          <input type="range" min={20} max={100} step={5} value={transparency} onChange={(e) => setTransparency(Number(e.target.value))}
            className="slider-gold mt-1 w-full" />
        </div>

        {/* Mirror */}
        <button type="button" onClick={() => setMirror(!mirror)}
          className={`flex items-center justify-between w-full rounded-xl border px-3 py-2 transition-all ${mirror ? "border-gold/20 bg-gold/[0.04]" : "border-border/15 bg-[oklch(0.10_0.01_265)] hover:bg-[oklch(0.13_0.01_265)]"}`}>
          <span className="text-[10px] font-bold text-foreground/70">Mirror Mode</span>
          <FlipHorizontal className={`size-3.5 ${mirror ? "text-gold" : "text-muted-foreground/30"}`} />
        </button>
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-border/20 px-4 py-2.5 bg-[oklch(0.08_0.01_265)] shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/40">{script.split(" ").length} words · {speed.toFixed(1)}×</span>
          <button type="button" onClick={onClose} className="rounded-xl bg-gold/10 border border-gold/20 px-3 py-1.5 text-[10px] font-bold text-gold hover:bg-gold/20 transition-all">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
