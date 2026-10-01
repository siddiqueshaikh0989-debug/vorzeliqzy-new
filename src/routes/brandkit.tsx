import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Palette,
  Upload,
  Type,
  Film,
  SunDim,
  Image,
  Sparkles,
  Check,
  Plus,
  Lock,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

export const Route = createFileRoute("/brandkit")({
  head: () => ({
    meta: [
      { title: "Brand Kit — Save Logo, Colors, Fonts & Styles | Vorzeliqzy" },
      { name: "description", content: "Save your brand logo, colors, fonts, intro, outro, watermark and caption style for reuse across projects." },
    ],
  }),
  component: BrandKitScreen,
});

const brandColors = [
  { name: "Primary", hex: "#D4A853" },
  { name: "Secondary", hex: "#1A1C24" },
  { name: "Accent", hex: "#E8D5B0" },
  { name: "Background", hex: "#0F1117" },
];

function BrandKitScreen() {
  const [brandName, setBrandName] = useState("My Brand");
  const { gate, sheet } = usePremiumGate();

  return (
    <AppShell>
      <ScreenHeader
        title="Brand Kit"
        subtitle="Save and reuse your brand identity"
        action={<Palette className="mt-2 size-5 text-teal" aria-hidden />}
      />

      <section className="space-y-4 px-4">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-base font-bold">{brandName}</h2>
            <FreeBadge />
          </div>
          <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary" />
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 mb-3">
            <Image className="size-4 text-primary" />
            <h3 className="text-sm font-bold">Logo</h3>
          </div>
          <button type="button" className="flex h-24 w-full items-center justify-center rounded-xl border-2 border-dashed border-border text-[11px] text-muted-foreground">
            <div className="text-center"><Upload className="mx-auto size-6 mb-1" /> Upload logo</div>
          </button>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 mb-3">
            <Palette className="size-4 text-primary" />
            <h3 className="text-sm font-bold">Brand Colors</h3>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {brandColors.map((c) => (
              <div key={c.name} className="text-center">
                <div className="mx-auto size-12 rounded-xl border border-border" style={{ backgroundColor: c.hex }} />
                <p className="mt-1 text-[9px] text-muted-foreground">{c.name}</p>
                <p className="text-[9px] font-mono text-muted-foreground">{c.hex}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 mb-3">
            <Type className="size-4 text-primary" />
            <h3 className="text-sm font-bold">Fonts</h3>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-xl bg-surface-raised p-2.5">
              <span className="text-sm font-bold font-display">Space Grotesk</span>
              <span className="text-[10px] text-muted-foreground">Headings</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-surface-raised p-2.5">
              <span className="text-sm">DM Sans</span>
              <span className="text-[10px] text-muted-foreground">Body</span>
            </div>
          </div>
          <button type="button" className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border py-2 text-[11px] text-muted-foreground">
            <Plus className="size-3" /> Add font
          </button>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 mb-3">
            <Film className="size-4 text-primary" />
            <h3 className="text-sm font-bold">Intro & Outro</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-6 text-[11px] text-muted-foreground">
              <Film className="size-5 mb-1" /> Upload Intro
            </button>
            <button type="button" className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-6 text-[11px] text-muted-foreground">
              <Film className="size-5 mb-1" /> Upload Outro
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 mb-2">
            <SunDim className="size-4 text-primary" />
            <h3 className="text-sm font-bold">Watermark</h3>
            <PlanBadge tier="premium_plus" size="xs" />
          </div>
          <p className="text-[11px] text-muted-foreground mb-2">Add a custom watermark to all exports.</p>
          <button type="button" onClick={() => gate("premium_plus", { name: "Brand Watermark", detail: "Add a custom watermark overlay to all video exports." })} className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border py-3 text-[11px] text-muted-foreground">
            <Upload className="size-3" /> Upload watermark
          </button>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="size-4 text-primary" />
            <h3 className="text-sm font-bold">Caption Style</h3>
          </div>
          <p className="text-[11px] text-muted-foreground mb-2">Set a default caption style for all projects.</p>
          <div className="rounded-xl bg-background p-3">
            <p className="font-display text-base font-bold text-primary">Brand caption style</p>
            <p className="text-[10px] text-muted-foreground">Space Grotesk · White · Centered</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-border bg-surface p-3 text-center">
            <PlanBadge tier="free" size="xs" />
            <p className="mt-1 text-[10px] font-semibold">Basic brand kit</p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3 text-center">
            <PlanBadge tier="premium_plus" size="xs" />
            <p className="mt-1 text-[10px] font-semibold">Advanced brand systems</p>
          </div>
        </div>
      </section>

      {sheet}
    </AppShell>
  );
}
