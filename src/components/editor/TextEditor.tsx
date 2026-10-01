import { useState, useRef, useEffect } from "react";
import {
  Type, BookOpen, Palette, MoveRight, Captions, Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
  ChevronDown, ChevronRight, Diamond, Sparkles, Play, ChevronLeft,
} from "lucide-react";
import { getAnimationThumbnail, getTextThumbnail, TIER_LABELS, type Tier } from "@/lib/thumbnail-resolver";
import {
  ALL_IN_ANIMATIONS,
  ALL_OUT_ANIMATIONS,
  ALL_COMBO_ANIMATIONS,
} from "@/lib/asset-manifest-data";
import type { AnimationAsset } from "@/lib/asset-manifest-data";

const FONTS = ["Space Grotesk", "DM Sans", "Impact", "Script", "Mono", "Playfair", "Inter", "Poppins"];

const CAPTION_STYLES = ["Classic", "Modern", "Bold", "Karaoke", "Minimal", "Neon", "Outline", "Shadow"];

/* ─── Scrollable row with fade indicators ─── */
function ScrollableRow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
    };
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", check); ro.disconnect(); };
  }, []);

  return (
    <div className={`relative ${className}`}>
      {canScrollLeft && (
        <div className="absolute left-0 top-0 bottom-0 w-8 z-10 pointer-events-none bg-gradient-to-r from-[oklch(0.11_0.015_265)] to-transparent flex items-center">
          <ChevronLeft className="size-3 text-muted-foreground/40 ml-1" />
        </div>
      )}
      <div ref={ref} className="flex gap-1.5 overflow-x-auto pb-1 scroll-smooth" style={{ scrollbarWidth: "none" }}>
        {children}
      </div>
      {canScrollRight && (
        <div className="absolute right-0 top-0 bottom-0 w-8 z-10 pointer-events-none bg-gradient-to-l from-[oklch(0.11_0.015_265)] to-transparent flex items-center justify-end">
          <ChevronRight className="size-3 text-muted-foreground/40 mr-1" />
        </div>
      )}
    </div>
  );
}

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon?: typeof Type; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        {Icon && <Icon className="size-3 text-muted-foreground/40" />}
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

function Slider({ label, value, onChange, min = 0, max = 100, step = 1, unit = "" }: {
  label: string; value: number; onChange?: (v: number) => void; min?: number; max?: number; step?: number; unit?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[9px] text-muted-foreground/60 w-20 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange?.(Number(e.target.value))} className="flex-1 h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
      <span className="text-[9px] tabular-nums text-muted-foreground/50 w-12 text-right">{value}{unit}</span>
    </div>
  );
}

function Toggle({ label, on = false, premium }: { label: string; on?: boolean; premium?: boolean }) {
  const [active, setActive] = useState(on);
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] text-foreground/50 flex items-center gap-1.5">
        {label}
        {premium && <span className="text-[7px] rounded bg-gold/10 text-gold/60 px-1 py-px font-bold">PRO</span>}
      </span>
      <button type="button" onClick={() => setActive(!active)} className={`w-8 h-4 rounded-full transition-all ${active ? "bg-gold" : "bg-[oklch(0.18_0.01_265)]"}`}>
        <div className={`size-3 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${active ? "translate-x-4" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

function Chip({ label, active, onClick }: { label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all active:scale-95 shrink-0 ${active ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60 hover:bg-[oklch(0.16_0.01_265)]"}`}>
      {label}
    </button>
  );
}

/** Tier badge color helper */
function tierColor(tier: Tier): string {
  if (tier === "free") return "oklch(0.72 0.16 160)";
  if (tier === "premium") return "oklch(0.82 0.16 72)";
  return "oklch(0.65 0.18 290)";
}

/** Visual animation chip with real thumbnail from asset manifest — accepts asset ID for reliable lookup */
function AnimationChip({ name, animId, active, onClick }: { name: string; animId: string; active?: boolean; onClick?: () => void }) {
  const thumb = getAnimationThumbnail(animId);
  const hasThumb = thumb && !thumb.url.startsWith("linear");
  const tc = thumb ? tierColor(thumb.tier) : null;

  if (hasThumb) {
    return (
      <button type="button" onClick={onClick}
        className={`group relative w-[72px] h-[56px] shrink-0 rounded-xl border overflow-hidden transition-all active:scale-95 ${active ? "border-gold/50 shadow-[0_0_12px_-4px_oklch(0.78_0.18_72_/_0.3)]" : "border-border/20 hover:border-border/40"}`}>
        <img
          src={thumb.url}
          alt={name}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
          <Play className="size-3 text-white" fill="white" />
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1 py-0.5">
          <span className="text-[6px] font-medium text-white/80 leading-none truncate block">{name}</span>
        </div>
        {tc && (
          <span className="absolute top-0.5 right-0.5 text-[5px] font-bold px-0.5 rounded bg-black/40" style={{ color: tc }}>
            {TIER_LABELS[thumb.tier]}
          </span>
        )}
        {active && <div className="absolute top-0.5 left-0.5 size-2.5 rounded-full bg-gold flex items-center justify-center"><span className="text-[5px] text-black font-bold">✓</span></div>}
      </button>
    );
  }

  // Fallback to text chip
  return (
    <button type="button" onClick={onClick}
      className={`group relative rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all active:scale-95 shrink-0 ${active ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60 hover:bg-[oklch(0.16_0.01_265)]"}`}>
      {name}
      {tc && thumb && <span className="ml-1 text-[5px] font-bold" style={{ color: tc }}>{TIER_LABELS[thumb.tier]}</span>}
    </button>
  );
}

function Swatch({ color, active }: { color: string; active?: boolean }) {
  return (
    <button type="button" className={`size-6 rounded-lg transition-all ${active ? "ring-2 ring-gold ring-offset-1 ring-offset-[oklch(0.09_0.01_265)]" : "hover:scale-110"}`} style={{ backgroundColor: color }} />
  );
}

export function TextEditor({ onClose }: { onClose: () => void }) {
  const [font, setFont] = useState("Space Grotesk");
  const [fontSize, setFontSize] = useState(36);
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [underline, setUnderline] = useState(false);
  const [align, setAlign] = useState<"left" | "center" | "right">("center");
  const [animIn, setAnimIn] = useState("Fade In");
  const [animOut, setAnimOut] = useState("Fade Out");
  const [animCombo, setAnimCombo] = useState("");
  const [captionStyle, setCaptionStyle] = useState("Classic");

  return (
    <div className="pb-6">
      {/* Text input */}
      <div className="px-4 py-3 border-b border-border/20">
        <textarea
          placeholder="Type your text..."
          defaultValue="Your text here"
          className="w-full rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] px-3 py-2.5 text-sm text-foreground/80 placeholder:text-muted-foreground/30 outline-none focus:border-gold/30 resize-none h-16"
        />
      </div>

      {/* Font */}
      <Section title="Font & Style" icon={Type}>
        <div className="grid grid-cols-2 gap-1.5 mb-2">
          {FONTS.map((f) => (
            <button key={f} type="button" onClick={() => setFont(f)} className={`rounded-lg border px-2.5 py-2 text-[9px] text-left transition-all active:scale-95 ${font === f ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
              {f}
            </button>
          ))}
        </div>
        <Slider label="Font Size" value={fontSize} onChange={setFontSize} min={8} max={200} unit="px" />
        <Slider label="Line Height" value={120} min={80} max={250} unit="%" />
        <Slider label="Letter Spacing" value={0} min={-10} max={30} unit="px" />
        <Slider label="Word Spacing" value={0} min={-10} max={30} unit="px" />
        <div className="flex gap-1 pt-1">
          <button type="button" onClick={() => setBold(!bold)} className={`rounded-lg border p-2 transition-all ${bold ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40"}`}><Bold className="size-3.5" /></button>
          <button type="button" onClick={() => setItalic(!italic)} className={`rounded-lg border p-2 transition-all ${italic ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40"}`}><Italic className="size-3.5" /></button>
          <button type="button" onClick={() => setUnderline(!underline)} className={`rounded-lg border p-2 transition-all ${underline ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40"}`}><Underline className="size-3.5" /></button>
          <div className="w-px bg-border/20 mx-0.5" />
          {(["left", "center", "right"] as const).map((a) => (
            <button key={a} type="button" onClick={() => setAlign(a)} className={`rounded-lg border p-2 transition-all ${align === a ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 text-muted-foreground/40"}`}>
              {a === "left" ? <AlignLeft className="size-3.5" /> : a === "center" ? <AlignCenter className="size-3.5" /> : <AlignRight className="size-3.5" />}
            </button>
          ))}
        </div>
      </Section>

      {/* Colors */}
      <Section title="Color & Appearance" icon={Palette}>
        <div className="flex gap-1.5 flex-wrap">
          {["#ffffff", "#000000", "#d4a053", "#e84040", "#4a90d9", "#4ad98b", "#9b59b6", "#f39c12", "#ff6b6b", "#00cec9"].map((c) => (
            <Swatch key={c} color={c} />
          ))}
        </div>
        <div className="mt-2">
          <p className="text-[9px] text-muted-foreground/60 mb-1.5">Gradient</p>
          <div className="flex gap-1.5">
            {["linear-gradient(90deg, #ff006e, #3a86ff)", "linear-gradient(90deg, #d4a053, #e8c080)", "linear-gradient(90deg, #00cec9, #0984e3)", "linear-gradient(90deg, #fd79a8, #e17055)"].map((g) => (
              <button key={g} type="button" className="w-8 h-6 rounded-md hover:scale-110 transition-all" style={{ background: g }} />
            ))}
          </div>
        </div>
        <Slider label="Stroke Width" value={0} min={0} max={10} unit="px" />
        <Slider label="Shadow" value={0} min={0} max={20} />
        <Slider label="Background Opacity" value={0} min={0} max={100} unit="%" />
      </Section>

      {/* Position & Animation */}
      <Section title="Animation" icon={MoveRight}>
        {/* ─── In Animation ─── */}
        <p className="text-[9px] font-bold text-foreground/40 mb-1">
          In Animation <span className="text-gold/50 font-normal">({ALL_IN_ANIMATIONS.length})</span>
        </p>
        <ScrollableRow className="mb-3">
          {ALL_IN_ANIMATIONS.map((a) => (
            <AnimationChip key={a.id} name={a.name} animId={a.id} active={animIn === a.name} onClick={() => setAnimIn(a.name)} />
          ))}
        </ScrollableRow>

        {/* ─── Out Animation ─── */}
        <p className="text-[9px] font-bold text-foreground/40 mb-1">
          Out Animation <span className="text-gold/50 font-normal">({ALL_OUT_ANIMATIONS.length})</span>
        </p>
        <ScrollableRow className="mb-3">
          {ALL_OUT_ANIMATIONS.map((a) => (
            <AnimationChip key={a.id} name={a.name} animId={a.id} active={animOut === a.name} onClick={() => setAnimOut(a.name)} />
          ))}
        </ScrollableRow>

        {/* ─── Combo / Continuous Loop Animation ─── */}
        <p className="text-[9px] font-bold text-foreground/40 mb-1">
          Combo Animation <span className="text-gold/50 font-normal">({ALL_COMBO_ANIMATIONS.length})</span>
        </p>
        <ScrollableRow className="mb-3">
          {ALL_COMBO_ANIMATIONS.map((a) => (
            <AnimationChip key={a.id} name={a.name} animId={a.id} active={animCombo === a.name} onClick={() => setAnimCombo(a.name)} />
          ))}
        </ScrollableRow>

        <Slider label="Animation Duration" value={0.5} min={0.1} max={3} step={0.1} unit="s" />
        <Toggle label="Word-by-Word Animation" premium />
        <Toggle label="Character-by-Character" premium />
      </Section>

      {/* Caption Settings */}
      <Section title="Captions" icon={Captions} defaultOpen={false}>
        <ScrollableRow className="mb-2">
          {CAPTION_STYLES.map((s) => {
            const thumb = getTextThumbnail(s);
            const hasThumb = thumb && !thumb.url.startsWith("linear");
            const tc = thumb ? tierColor(thumb.tier) : null;
            if (hasThumb) {
              return (
                <button key={s} type="button" onClick={() => setCaptionStyle(s)}
                  className={`group relative w-[72px] h-[56px] shrink-0 rounded-xl border overflow-hidden transition-all active:scale-95 ${captionStyle === s ? "border-gold/50 shadow-[0_0_12px_-4px_oklch(0.78_0.18_72_/_0.3)]" : "border-border/20 hover:border-border/40"}`}>
                  <img src={thumb.url} alt={s} className="w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1 py-0.5">
                    <span className="text-[6px] font-medium text-white/80 leading-none truncate block">{s}</span>
                  </div>
                  {tc && <span className="absolute top-0.5 right-0.5 text-[5px] font-bold px-0.5 rounded bg-black/40" style={{ color: tc }}>{TIER_LABELS[thumb.tier]}</span>}
                  {captionStyle === s && <div className="absolute top-0.5 left-0.5 size-2.5 rounded-full bg-gold flex items-center justify-center"><span className="text-[5px] text-black font-bold">✓</span></div>}
                </button>
              );
            }
            return <Chip key={s} label={s} active={captionStyle === s} onClick={() => setCaptionStyle(s)} />;
          })}
        </ScrollableRow>
        <Toggle label="Word-by-word Highlight" />
        <Toggle label="Auto-sync with audio" />
        <Toggle label="Auto-translate" premium />
        <Slider label="Max Characters/Line" value={42} min={10} max={80} />
        <Slider label="Font Size" value={24} min={8} max={100} unit="px" />
      </Section>
    </div>
  );
}
