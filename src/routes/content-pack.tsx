import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Package,
  Copy,
  Check,
  Sparkles,
  Hash,
  Image,
  Type,
  Film,
  Loader2,
  Wand2,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { AiProcessing } from "@/components/AiProcessing";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

export const Route = createFileRoute("/content-pack")({
  head: () => ({
    meta: [
      { title: "AI Content Pack — Social Media Package | Vorzeliqzy" },
      { name: "description", content: "After finishing a video, generate a content package with short-form versions, title ideas, descriptions, hashtags, thumbnails and captions." },
    ],
  }),
  component: ContentPackScreen,
});

type PackItem = {
  id: string;
  type: "title" | "description" | "hashtags" | "thumbnail" | "caption" | "short";
  label: string;
  content: string;
  tier: "free" | "premium" | "premium_plus";
};

const mockPack: PackItem[] = [
  { id: "cp1", type: "title", label: "Title Idea 1", content: "🔥 This Changed Everything — Night Market Adventures", tier: "free" },
  { id: "cp2", type: "title", label: "Title Idea 2", content: "You Won't Believe What Happened at the Night Market", tier: "free" },
  { id: "cp3", type: "description", label: "Description", content: "Exploring the vibrant night market scene — street food, local culture and amazing energy. Shot and edited on Vorzeliqzy.", tier: "free" },
  { id: "cp4", type: "hashtags", label: "Hashtags", content: "#NightMarket #StreetFood #TravelVlog #Cinematic #ExploreMore #FoodTour #VlogLife", tier: "premium" },
  { id: "cp5", type: "thumbnail", label: "Thumbnail Concept", content: "Split-frame: vendor cooking + reaction face. Bold text overlay 'NIGHT MARKET'. High contrast warm tones.", tier: "premium" },
  { id: "cp6", type: "caption", label: "Caption Variations", content: "3 versions: casual / professional / hype — each optimized for different platforms", tier: "premium" },
  { id: "cp7", type: "short", label: "Short-form Version", content: "15-second vertical highlight: best 3 moments with beat-synced cuts and hook text", tier: "premium_plus" },
  { id: "cp8", type: "short", label: "Reel Version", content: "30-second landscape-to-vertical auto-reframe with captions and trending audio suggestion", tier: "premium_plus" },
];

type Phase = "idle" | "generating" | "ready";

function ContentPackScreen() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [pack, setPack] = useState<PackItem[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const { gate, sheet } = usePremiumGate();

  useEffect(() => {
    if (phase !== "generating") return;
    if (progress >= 100) {
      const done = setTimeout(() => { setPhase("ready"); setPack(mockPack); setProgress(0); }, 500);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setProgress((p) => Math.min(100, p + 10)), 350);
    return () => clearTimeout(id);
  }, [phase, progress]);

  const handleGenerate = () => {
    if (!gate("free", { name: "AI Content Pack", detail: "Generate title ideas, descriptions and content suggestions after exporting your video." })) return;
    setPhase("generating");
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  const typeIcons: Record<PackItem["type"], typeof Type> = {
    title: Type,
    description: Type,
    hashtags: Hash,
    thumbnail: Image,
    caption: Type,
    short: Film,
  };

  return (
    <AppShell>
      <ScreenHeader
        title="Content Pack"
        subtitle="Social media package for your video"
        action={<Package className="mt-2 size-5 text-teal" aria-hidden />}
      />

      {phase === "idle" && (
        <section className="space-y-4 px-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-base font-bold">Generate content package</h2>
              <FreeBadge />
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              After finishing a video, generate titles, descriptions, hashtags, thumbnail concepts, captions and short-form versions.
            </p>
            <button type="button" onClick={handleGenerate} className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground shadow-forge active:scale-[0.99]">
              <Wand2 className="size-4" /> Generate content pack
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <Type className="mx-auto size-5 text-primary" />
              <p className="mt-1 text-[10px] font-semibold">Titles</p>
              <PlanBadge tier="free" size="xs" />
            </div>
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <Hash className="mx-auto size-5 text-primary" />
              <p className="mt-1 text-[10px] font-semibold">Hashtags</p>
              <PlanBadge tier="premium" size="xs" />
            </div>
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <Film className="mx-auto size-5 text-teal" />
              <p className="mt-1 text-[10px] font-semibold">Short-form</p>
              <PlanBadge tier="premium_plus" size="xs" />
            </div>
          </div>
        </section>
      )}

      {phase === "generating" && (
        <div className="px-4">
          <AiProcessing label="Generating content pack" progress={progress} />
        </div>
      )}

      {phase === "ready" && (
        <section className="space-y-3 px-4">
          <div className="rounded-2xl border border-lime/40 bg-lime/10 p-3 text-center">
            <Check className="mx-auto size-6 text-lime" />
            <p className="mt-1 text-sm font-bold">Content pack ready!</p>
            <p className="text-[11px] text-muted-foreground">{pack.length} items generated</p>
          </div>

          <ul className="space-y-2">
            {pack.map((item) => {
              const Icon = typeIcons[item.type];
              return (
                <li key={item.id} className="rounded-2xl border border-border bg-surface p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Icon className="size-4 text-primary shrink-0" />
                    <span className="text-sm font-semibold flex-1">{item.label}</span>
                    <PlanBadge tier={item.tier} size="xs" />
                    <button type="button" onClick={() => handleCopy(item.id, item.content)} className="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-raised">
                      {copied === item.id ? <Check className="size-3 text-lime" /> : <Copy className="size-3" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">{item.content}</p>
                </li>
              );
            })}
          </ul>

          <button type="button" onClick={() => { setPhase("idle"); setPack([]); }} className="w-full rounded-xl border border-border bg-surface py-3 text-sm font-medium">
            Generate another pack
          </button>
        </section>
      )}

      {sheet}
    </AppShell>
  );
}
