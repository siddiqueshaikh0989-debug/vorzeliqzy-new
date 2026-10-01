import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Presentation,
  Type,
  Image,
  Mic2,
  Captions,
  Blend,
  Sparkles,
  Plus,
  FileText,
  Loader2,
  Check,
  Play,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { AiProcessing } from "@/components/AiProcessing";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

export const Route = createFileRoute("/present")({
  head: () => ({
    meta: [
      { title: "AI Presentation Maker — Video Presentations | Vorzeliqzy" },
      { name: "description", content: "Turn a topic, script, images and video clips into a presentation-style video with title cards, voiceover, captions and transitions." },
    ],
  }),
  component: PresentScreen,
});

type PresentationSlide = {
  id: string;
  type: "title" | "content" | "visual" | "voiceover";
  title: string;
  detail: string;
};

const mockSlides: PresentationSlide[] = [
  { id: "p1", type: "title", title: "Introduction", detail: "Title card with brand colors" },
  { id: "p2", type: "content", title: "Key Point 1", detail: "Text card with supporting visual" },
  { id: "p3", type: "visual", title: "Visual Demo", detail: "Video clip with captions overlay" },
  { id: "p4", type: "voiceover", title: "Narration", detail: "AI voiceover with pacing control" },
  { id: "p5", type: "content", title: "Key Point 2", detail: "Summary card with transition" },
];

type Phase = "setup" | "generating" | "done";

function PresentScreen() {
  const [phase, setPhase] = useState<Phase>("setup");
  const [topic, setTopic] = useState("");
  const [script, setScript] = useState("");
  const [progress, setProgress] = useState(0);
  const [slides, setSlides] = useState<PresentationSlide[]>([]);
  const { gate, sheet } = usePremiumGate();

  useEffect(() => {
    if (phase !== "generating") return;
    if (progress >= 100) {
      const done = setTimeout(() => { setPhase("done"); setSlides(mockSlides); setProgress(0); }, 500);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setProgress((p) => Math.min(100, p + 8)), 400);
    return () => clearTimeout(id);
  }, [phase, progress]);

  const handleGenerate = () => {
    if (!topic.trim()) return;
    if (!gate("free", { name: "AI Presentation", detail: "Turn a topic into a presentation-style video with title cards, visuals and transitions." })) return;
    setPhase("generating");
  };

  const slideIcon = (type: PresentationSlide["type"]) => {
    switch (type) {
      case "title": return Type;
      case "content": return FileText;
      case "visual": return Image;
      case "voiceover": return Mic2;
    }
  };

  return (
    <AppShell>
      <ScreenHeader
        title="AI Present"
        subtitle="Turn ideas into presentation videos"
        action={<Presentation className="mt-2 size-5 text-teal" aria-hidden />}
      />

      {phase === "setup" && (
        <section className="space-y-4 px-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-base font-bold">Create a presentation</h2>
              <FreeBadge />
            </div>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic (e.g. 'Product launch overview')"
              className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
            />
            <textarea
              rows={3}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="Optional script or talking points…"
              className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary resize-none"
            />
          </div>

          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Presentation elements</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { icon: Type, label: "Title cards", free: true },
                { icon: FileText, label: "Section slides", free: true },
                { icon: Image, label: "Visuals & clips", free: true },
                { icon: Mic2, label: "Voiceover", tier: "premium" as const },
                { icon: Captions, label: "Auto captions", free: true },
                { icon: Blend, label: "Transitions", free: true },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 rounded-xl border border-border bg-surface p-2.5">
                  <item.icon className="size-4 text-primary shrink-0" />
                  <span className="text-[11px] font-medium flex-1">{item.label}</span>
                  {"tier" in item ? <PlanBadge tier={item.tier} size="xs" /> : <FreeBadge />}
                </div>
              ))}
            </div>
          </div>

          <button type="button" onClick={handleGenerate} disabled={!topic.trim()} className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-primary-foreground shadow-forge disabled:opacity-50 active:scale-[0.99]">
            <Sparkles className="size-4" /> Generate presentation
          </button>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <PlanBadge tier="free" size="xs" />
              <p className="mt-1 text-[10px] font-semibold">Basic creation</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <PlanBadge tier="premium" size="xs" />
              <p className="mt-1 text-[10px] font-semibold">Advanced layouts</p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <PlanBadge tier="premium_plus" size="xs" />
              <p className="mt-1 text-[10px] font-semibold">Full AI workflow</p>
            </div>
          </div>
        </section>
      )}

      {phase === "generating" && (
        <div className="px-4">
          <AiProcessing label="Building presentation" progress={progress} />
          <div className="mt-4 space-y-2">
            {["Creating title card", "Arranging slides", "Adding visuals", "Generating voiceover", "Applying transitions"].map((step, i) => (
              <div key={step} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] ${progress > (i + 1) * 18 ? "border-lime/40 bg-lime/10 text-lime" : "border-border bg-surface text-muted-foreground"}`}>
                {progress > (i + 1) * 18 ? <Check className="size-3 shrink-0" /> : <Loader2 className="size-3 shrink-0 animate-spin" />}
                {step}
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === "done" && (
        <section className="space-y-4 px-4">
          <div className="rounded-2xl border border-lime/40 bg-lime/10 p-4 text-center">
            <Check className="mx-auto size-8 text-lime" />
            <h2 className="mt-2 text-base font-bold">Presentation ready!</h2>
            <p className="mt-1 text-[11px] text-muted-foreground">{slides.length} slides generated</p>
          </div>

          <ul className="space-y-2">
            {slides.map((slide, i) => {
              const Icon = slideIcon(slide.type);
              return (
                <li key={slide.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-raised">
                    <Icon className="size-4 text-primary" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{slide.title}</p>
                    <p className="text-[11px] text-muted-foreground">{slide.detail}</p>
                  </div>
                  <span className="text-[10px] text-muted-foreground">{i + 1}/{slides.length}</span>
                </li>
              );
            })}
          </ul>

          <div className="flex gap-2">
            <Link to="/edit" className="flex-1 bg-forge flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground">
              <Play className="size-4" /> Open in Editor
            </Link>
            <button type="button" onClick={() => { setPhase("setup"); setSlides([]); setTopic(""); setScript(""); }} className="flex-1 rounded-xl border border-border bg-surface py-3 text-sm font-medium">
              New presentation
            </button>
          </div>
        </section>
      )}

      {sheet}
    </AppShell>
  );
}
