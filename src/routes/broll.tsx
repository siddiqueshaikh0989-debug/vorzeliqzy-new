import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Film,
  Plus,
  RefreshCw,
  SkipForward,
  Wand2,
  Clock,
  Sparkles,
  Check,
  Loader2,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { AiProcessing } from "@/components/AiProcessing";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

export const Route = createFileRoute("/broll")({
  head: () => ({
    meta: [
      { title: "AI B-Roll Studio — Smart Visual Suggestions | Vorzeliqzy" },
      { name: "description", content: "AI identifies moments where additional footage could improve your edit, suggests B-roll, and helps you insert it." },
    ],
  }),
  component: BrollScreen,
});

type BrollSuggestion = {
  id: string;
  opportunity: string;
  duration: string;
  reason: string;
  suggestedVisual: string;
  timestamp: string;
};

const mockSuggestions: BrollSuggestion[] = [
  { id: "b1", opportunity: "Visual break during monologue", duration: "0:03", reason: "Speaker talks for 20+ seconds without visual change", suggestedVisual: "Wide city skyline or relevant establishing shot", timestamp: "0:12" },
  { id: "b2", opportunity: "Transition improvement", duration: "0:02", reason: "Hard cut between two similar scenes", suggestedVisual: "Nature detail or close-up texture", timestamp: "0:24" },
  { id: "b3", opportunity: "Energy boost needed", duration: "0:04", reason: "Pacing slows noticeably at this point", suggestedVisual: "Dynamic movement shot, crowd or motion", timestamp: "0:38" },
  { id: "b4", opportunity: "Context for dialogue", duration: "0:03", reason: "Speaker references a location but no visual shown", suggestedVisual: "Location-specific establishing or detail shot", timestamp: "0:52" },
];

type Phase = "idle" | "scanning" | "results";

function BrollScreen() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [suggestions, setSuggestions] = useState<BrollSuggestion[]>([]);
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const { gate, sheet } = usePremiumGate();

  useEffect(() => {
    if (phase !== "scanning") return;
    if (progress >= 100) {
      const done = setTimeout(() => { setPhase("results"); setSuggestions(mockSuggestions); setProgress(0); }, 500);
      return () => clearTimeout(done);
    }
    const id = setTimeout(() => setProgress((p) => Math.min(100, p + 10)), 350);
    return () => clearTimeout(id);
  }, [phase, progress]);

  const handleScan = () => {
    if (!gate("free", { name: "AI B-Roll", detail: "AI analyzes your video and identifies moments where additional footage would improve the edit." })) return;
    setPhase("scanning");
  };

  const handleInsert = (id: string) => {
    setApplied((prev) => new Set(prev).add(id));
  };

  const handleSkip = (id: string) => {
    setSkipped((prev) => new Set(prev).add(id));
  };

  return (
    <AppShell>
      <ScreenHeader
        title="AI B-Roll"
        subtitle="Smart visual suggestions for your edit"
        action={<Film className="mt-2 size-5 text-teal" aria-hidden />}
      />

      {phase === "idle" && (
        <section className="space-y-4 px-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2 mb-2">
              <h2 className="text-base font-bold">B-Roll Opportunities</h2>
              <FreeBadge />
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              AI scans your timeline for moments that would benefit from additional visual footage.
            </p>
            <button type="button" onClick={handleScan} className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground shadow-forge active:scale-[0.99]">
              <Wand2 className="size-4" /> Scan for B-Roll
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <Film className="mx-auto size-5 text-primary" />
              <p className="mt-1 text-[11px] font-semibold">B-Roll</p>
              <PlanBadge tier="free" size="xs" />
            </div>
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <RefreshCw className="mx-auto size-5 text-primary" />
              <p className="mt-1 text-[11px] font-semibold">Expanded</p>
              <PlanBadge tier="premium" size="xs" />
            </div>
            <div className="rounded-xl border border-border bg-surface p-3 text-center">
              <Sparkles className="mx-auto size-5 text-teal" />
              <p className="mt-1 text-[11px] font-semibold">AI Generate</p>
              <PlanBadge tier="premium_plus" size="xs" />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4">
            <h2 className="text-sm font-bold mb-2">How B-Roll suggestions work</h2>
            <ul className="space-y-1.5 text-[11px] text-muted-foreground">
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> AI analyzes visual pacing and content gaps</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> Shows opportunity, duration, reason and suggested visual</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> Insert, generate or skip each suggestion</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-3 shrink-0 text-lime" /> Generated clips become editable timeline clips</li>
            </ul>
          </div>
        </section>
      )}

      {phase === "scanning" && (
        <div className="px-4">
          <AiProcessing label="Scanning for B-Roll opportunities" progress={progress} />
        </div>
      )}

      {phase === "results" && (
        <section className="space-y-3 px-4">
          <div className="rounded-2xl border border-border bg-surface p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">{suggestions.length - applied.size - skipped.size} opportunities found</span>
              <span className="text-[11px] text-muted-foreground">{applied.size} inserted · {skipped.size} skipped</span>
            </div>
          </div>

          <ul className="space-y-2">
            {suggestions.map((s) => {
              const isApplied = applied.has(s.id);
              const isSkipped = skipped.has(s.id);
              if (isSkipped) return null;
              return (
                <li key={s.id} className={`rounded-2xl border p-3 ${isApplied ? "border-lime/40 bg-lime/10" : "border-border bg-surface"}`}>
                  <div className="flex items-start gap-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-raised">
                      <Film className="size-4 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">{s.opportunity}</p>
                        {isApplied && <Check className="size-3.5 text-lime" />}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                        <Clock className="size-3" /> {s.duration}
                        <span>· at {s.timestamp}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">{s.reason}</p>
                      <p className="mt-1 text-[11px] text-primary italic">Suggested: {s.suggestedVisual}</p>
                    </div>
                  </div>
                  {!isApplied && (
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => handleInsert(s.id)} className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-surface-raised py-2 text-[11px] font-semibold">
                        <Plus className="size-3" /> Insert
                      </button>
                      <button type="button" onClick={() => gate("premium_plus", { name: "AI B-Roll Generation", detail: "Let AI generate B-roll footage and insert it automatically." })} className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-surface-raised py-2 text-[11px] font-semibold">
                        <Sparkles className="size-3 text-teal" /> Generate
                      </button>
                      <button type="button" onClick={() => handleSkip(s.id)} className="flex items-center justify-center gap-1 rounded-lg bg-surface-raised py-2 px-3 text-[11px]">
                        <SkipForward className="size-3" /> Skip
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <Link to="/edit" className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground">
            Open in Editor
          </Link>
        </section>
      )}

      {sheet}
    </AppShell>
  );
}
