import { useState } from "react";
import {
  Palette, Plus, Trash2, Check, Upload, Type, Film, Image,
  Droplets, Star, ChevronRight, Edit3, Download, Copy,
} from "lucide-react";

/* ─── Types ─── */

interface BrandAsset {
  id: string;
  name: string;
  type: "color" | "font" | "logo" | "intro" | "outro" | "watermark" | "caption-style";
  value: string;
  preview?: string;
  isDefault?: boolean;
}

const DEFAULT_ASSETS: BrandAsset[] = [
  { id: "c1", name: "Primary Gold", type: "color", value: "#d4a053", isDefault: true },
  { id: "c2", name: "Deep Black", type: "color", value: "#0a0a0a", isDefault: true },
  { id: "c3", name: "Accent Teal", type: "color", value: "#2dd4bf", isDefault: true },
  { id: "f1", name: "Space Grotesk", type: "font", value: "Display heading", isDefault: true },
  { id: "f2", name: "DM Sans", type: "font", value: "Body text", isDefault: true },
  { id: "w1", name: "Default Watermark", type: "watermark", value: "Vorzeliqzy", isDefault: true },
];

const BRAND_SECTIONS = [
  { id: "colors", label: "Brand Colors", icon: Droplets, desc: "Save your palette" },
  { id: "fonts", label: "Brand Fonts", icon: Type, desc: "Typography choices" },
  { id: "logos", label: "Logos", icon: Image, desc: "Upload logo files" },
  { id: "intro", label: "Intro", icon: Film, desc: "Opening sequence" },
  { id: "outro", label: "Outro", icon: Film, desc: "Closing sequence" },
  { id: "watermark", label: "Watermark", icon: Droplets, desc: "Overlay branding" },
  { id: "caption-styles", label: "Caption Styles", icon: Type, desc: "Saved text presets" },
];

const SAMPLE_INTROS = [
  { name: "Logo Reveal", desc: "Clean logo animation with fade" },
  { name: "Kinetic Text", desc: "Animated text entrance" },
  { name: "Particle Burst", desc: "Dynamic particle entrance" },
  { name: "Glitch Reveal", desc: "Digital glitch entrance" },
  { name: "Cinematic Open", desc: "Slow cinematic reveal" },
];

const SAMPLE_OUTROS = [
  { name: "Subscribe CTA", desc: "Standard end screen" },
  { name: "Fade to Black", desc: "Classic fade ending" },
  { name: "Loop End", desc: "Smooth loop back to start" },
  { name: "Social Links", desc: "Social media handles" },
];

const CAPTION_STYLES = [
  { name: "Bold & Punchy", desc: "Large text, word highlight, fast animation", tier: "free" as const },
  { name: "Cinematic", desc: "Subtle fade, serif font, low position", tier: "free" as const },
  { name: "Modern Minimal", desc: "Sans-serif, centered, smooth reveal", tier: "free" as const },
  { name: "Social Media", desc: "Large centered, bounce-in, color emphasis", tier: "free" as const },
  { name: "Documentary", desc: "Lower-third, small text, neutral", tier: "free" as const },
  { name: "Neon Glow", desc: "Animated neon text with glow effect", tier: "premium" as const },
  { name: "Kinetic Typography", desc: "Per-word animated text", tier: "premium" as const },
];

/* ─── Main Component ─── */

export function BrandKitPanel({ onClose }: { onClose: () => void }) {
  const [activeSection, setActiveSection] = useState<string | null>("colors");
  const [assets, setAssets] = useState<BrandAsset[]>(DEFAULT_ASSETS);
  const [newColorName, setNewColorName] = useState("");
  const [newColorValue, setNewColorValue] = useState("#d4a053");

  const addColor = () => {
    if (!newColorName.trim()) return;
    setAssets((prev) => [...prev, {
      id: `c_${Date.now()}`, name: newColorName, type: "color", value: newColorValue,
    }]);
    setNewColorName("");
  };

  const removeAsset = (id: string) => setAssets((prev) => prev.filter((a) => a.id !== id));

  const colorAssets = assets.filter((a) => a.type === "color");
  const fontAssets = assets.filter((a) => a.type === "font");

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-border/20">
        <div className="flex items-center gap-2 mb-2">
          <Palette className="size-4 text-gold" />
          <h3 className="text-sm font-bold">Brand Kit</h3>
          <span className="ml-auto rounded-md bg-green-500/15 px-1.5 py-0.5 text-[9px] font-bold text-green-400">FREE</span>
        </div>
      </div>

      {/* Sections */}
      <div className="flex-1 overflow-y-auto no-scrollbar">
        {BRAND_SECTIONS.map(({ id, label, icon: Icon, desc }) => {
          const isActive = activeSection === id;
          return (
            <div key={id}>
              <button type="button" onClick={() => setActiveSection(isActive ? null : id)}
                className={`w-full flex items-center gap-3 px-4 py-3 border-b border-border/15 transition-all ${isActive ? "bg-gold/[0.04]" : "hover:bg-[oklch(0.09_0.01_265)]"}`}>
                <div className={`size-8 rounded-lg flex items-center justify-center ${isActive ? "bg-gold/15" : "bg-[oklch(0.12_0.01_265)]"}`}>
                  <Icon className={`size-3.5 ${isActive ? "text-gold" : "text-muted-foreground/40"}`} />
                </div>
                <div className="flex-1 text-left">
                  <p className={`text-xs font-bold ${isActive ? "text-gold" : "text-foreground/70"}`}>{label}</p>
                  <p className="text-[10px] text-muted-foreground/40">{desc}</p>
                </div>
                <ChevronRight className={`size-3 transition-transform ${isActive ? "rotate-90 text-gold" : "text-muted-foreground/20"}`} />
              </button>

              {isActive && (
                <div className="px-4 py-3 space-y-2 bg-[oklch(0.07_0.005_265)]">
                  {/* Colors */}
                  {id === "colors" && (
                    <>
                      <div className="flex items-center gap-2">
                        <input type="color" value={newColorValue} onChange={(e) => setNewColorValue(e.target.value)} className="size-7 cursor-pointer bg-transparent" />
                        <input type="text" value={newColorName} onChange={(e) => setNewColorName(e.target.value)} placeholder="Color name"
                          className="flex-1 rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] text-foreground outline-none focus:border-gold/40" />
                        <button type="button" onClick={addColor}
                          className="rounded-lg bg-gold/15 px-2 py-1.5 text-[9px] font-bold text-gold hover:bg-gold/25 transition-all">
                          <Plus className="size-3" />
                        </button>
                      </div>
                      {colorAssets.map((c) => (
                        <div key={c.id} className="flex items-center gap-2 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 p-2">
                          <div className="size-6 rounded-md border border-border/20" style={{ backgroundColor: c.value }} />
                          <div className="flex-1">
                            <p className="text-[10px] font-bold text-foreground/70">{c.name}</p>
                            <p className="text-[9px] text-muted-foreground/40 font-mono">{c.value}</p>
                          </div>
                          <Copy className="size-3 text-muted-foreground/30 cursor-pointer hover:text-foreground/50" />
                          {!c.isDefault && <button type="button" onClick={() => removeAsset(c.id)} className="text-muted-foreground/30 hover:text-red-400"><Trash2 className="size-3" /></button>}
                        </div>
                      ))}
                    </>
                  )}

                  {/* Fonts */}
                  {id === "fonts" && (
                    <>
                      {fontAssets.map((f) => (
                        <div key={f.id} className="flex items-center gap-3 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 p-3">
                          <div className="size-8 rounded-lg bg-[oklch(0.16_0.01_265)] flex items-center justify-center">
                            <Type className="size-3.5 text-muted-foreground/40" />
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-bold text-foreground/70">{f.name}</p>
                            <p className="text-[10px] text-muted-foreground/40">{f.value}</p>
                          </div>
                          {!f.isDefault && <button type="button" onClick={() => removeAsset(f.id)} className="text-muted-foreground/30 hover:text-red-400"><Trash2 className="size-3" /></button>}
                        </div>
                      ))}
                      <button type="button" className="w-full rounded-lg border border-dashed border-border/30 p-3 text-center text-[10px] font-bold text-muted-foreground/40 hover:text-gold hover:border-gold/30 transition-all">
                        <Upload className="size-3 inline mr-1" /> Import custom font
                      </button>
                    </>
                  )}

                  {/* Logos */}
                  {id === "logos" && (
                    <div className="text-center py-4">
                      <div className="size-16 mx-auto rounded-xl border-2 border-dashed border-border/30 flex items-center justify-center mb-3">
                        <Upload className="size-5 text-muted-foreground/20" />
                      </div>
                      <p className="text-[10px] text-muted-foreground/50">Drop logo files here or click to upload</p>
                      <p className="text-[9px] text-muted-foreground/30 mt-1">Supports PNG, SVG, WebP</p>
                    </div>
                  )}

                  {/* Intro / Outro */}
                  {(id === "intro" || id === "outro") && (
                    <div className="space-y-1.5">
                      {(id === "intro" ? SAMPLE_INTROS : SAMPLE_OUTROS).map((item) => (
                        <button key={item.name} type="button"
                          className="w-full flex items-center gap-3 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 p-2.5 text-left hover:bg-[oklch(0.15_0.01_265)] transition-all">
                          <div className="size-7 rounded-lg bg-[oklch(0.16_0.01_265)] flex items-center justify-center">
                            <Film className="size-3 text-muted-foreground/30" />
                          </div>
                          <div className="flex-1">
                            <p className="text-[10px] font-bold text-foreground/70">{item.name}</p>
                            <p className="text-[9px] text-muted-foreground/40">{item.desc}</p>
                          </div>
                          <ChevronRight className="size-3 text-muted-foreground/20" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Watermark */}
                  {id === "watermark" && (
                    <div className="space-y-2">
                      {assets.filter((a) => a.type === "watermark").map((w) => (
                        <div key={w.id} className="flex items-center gap-2 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 p-2">
                          <Droplets className="size-4 text-muted-foreground/40" />
                          <div className="flex-1">
                            <p className="text-[10px] font-bold text-foreground/70">{w.name}</p>
                            <p className="text-[9px] text-muted-foreground/40">{w.value}</p>
                          </div>
                        </div>
                      ))}
                      <div className="grid grid-cols-2 gap-1.5 mt-2">
                        {["Top Left", "Top Right", "Center", "Bottom Left", "Bottom Right", "Custom"].map((pos) => (
                          <button key={pos} type="button"
                            className="rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] p-2 text-center text-[9px] font-bold text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] transition-all">
                            {pos}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Caption Styles */}
                  {id === "caption-styles" && (
                    <div className="space-y-1.5">
                      {CAPTION_STYLES.map((cs) => (
                        <div key={cs.name} className="flex items-center gap-3 rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/20 p-2.5">
                          <div className="size-7 rounded-lg bg-[oklch(0.16_0.01_265)] flex items-center justify-center">
                            <Type className="size-3 text-muted-foreground/30" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-1">
                              <p className="text-[10px] font-bold text-foreground/70">{cs.name}</p>
                              {cs.tier === "premium" && <span className="rounded bg-gold/15 px-1 py-0.5 text-[7px] font-bold text-gold">PRO</span>}
                            </div>
                            <p className="text-[9px] text-muted-foreground/40">{cs.desc}</p>
                          </div>
                          <button type="button" className="text-[8px] rounded-lg bg-gold/10 px-2 py-1 text-gold font-bold">Apply</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Apply Brand to Project */}
        <div className="p-4">
          <button type="button" className="w-full rounded-xl bg-gold/15 py-3 text-xs font-bold text-gold hover:bg-gold/25 transition-all">
            Apply Brand Kit to Project
          </button>
        </div>
      </div>
    </div>
  );
}
