import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Camera,
  ScanFace,
  Sparkles,
  ChevronRight,
  Clock,
  TrendingUp,
  Shield,
  Zap,
} from "lucide-react";
import { AscendAppShell as AppShell, AscendScreenHeader as ScreenHeader } from "@/components/ascend/AppShell";
import { useState } from "react";

export const Route = createFileRoute("/ascend/face-scan")({
  head: () => ({ meta: [{ title: "Face Scan — Ascend" }] }),
  component: FaceScanScreen,
});

function ScanArea() {
  const [scanning, setScanning] = useState(false);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-border bg-surface">
      <div className="relative h-72 overflow-hidden bg-gradient-to-br from-cyan/10 via-surface to-purple/10">
        {/* Scanning visual */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative">
            {scanning && <div className="scan-ring absolute -inset-8 rounded-full" />}
            {scanning && (
              <div
                className="scan-ring absolute -inset-4 rounded-full"
                style={{ animationDelay: "0.5s" }}
              />
            )}
            <div
              className={`size-32 rounded-full bg-gradient-to-br from-teal/30 to-purple/30 flex items-center justify-center transition-all duration-500 ${scanning ? "scale-110" : ""}`}
            >
              <ScanFace className={`size-14 text-white/60 transition-all ${scanning ? "text-teal" : ""}`} />
            </div>
          </div>
        </div>

        {/* Corner markers */}
        {[
          "top-4 left-4",
          "top-4 right-4 rotate-90",
          "bottom-4 right-4 rotate-180",
          "bottom-4 left-4 -rotate-90",
        ].map((pos, i) => (
          <div key={i} className={`absolute ${pos}`}>
            <div className="h-6 w-6 border-t-2 border-l-2 border-teal/60 rounded-tl-lg" />
          </div>
        ))}

        {scanning && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4">
            <div className="flex items-center gap-2">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
                <div className="h-full w-2/3 rounded-full bg-teal animate-pulse" />
              </div>
              <span className="text-xs text-white/80">Analyzing...</span>
            </div>
          </div>
        )}
      </div>

      <div className="p-4">
        <button
          onClick={() => {
            setScanning(true);
            setTimeout(() => setScanning(false), 3000);
          }}
          className="w-full rounded-xl bg-gradient-to-r from-teal to-purple py-3.5 text-sm font-semibold text-white shadow-lg transition-all active:scale-[0.98]"
        >
          <div className="flex items-center justify-center gap-2">
            <Camera className="size-4" />
            {scanning ? "Scanning..." : "Start AI Face Scan"}
          </div>
        </button>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <Shield className="size-3" />
          <span>Your scan data stays private and encrypted</span>
        </div>
      </div>
    </div>
  );
}

function LatestResults() {
  const scores = [
    { label: "Skin Health", score: 92, change: "+3%", color: "bg-teal" },
    { label: "Symmetry", score: 88, change: "+1%", color: "bg-gold" },
    { label: "Style Score", score: 87, change: "+5%", color: "bg-purple" },
    { label: "Grooming", score: 78, change: "+8%", color: "bg-lime" },
  ];

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Latest Analysis</h3>
        <span className="text-[10px] text-muted-foreground">2 hours ago</span>
      </div>
      <div className="mt-3 space-y-3">
        {scores.map((s) => (
          <div key={s.label}>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{s.label}</span>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold">{s.score}%</span>
                <span className="text-[10px] text-lime">{s.change}</span>
              </div>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${s.color}`}
                style={{ width: `${s.score}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AiInsights() {
  const insights = [
    {
      icon: Sparkles,
      title: "Skincare Tip",
      desc: "Your skin hydration has improved. Keep using SPF 30 daily for best results.",
      tag: "AI Recommended",
      tagColor: "text-teal bg-teal/15",
    },
    {
      icon: TrendingUp,
      title: "Posture Improvement",
      desc: "Jawline definition has improved 8% over 3 weeks. Continue your exercises.",
      tag: "Progress",
      tagColor: "text-lime bg-lime/15",
    },
    {
      icon: Zap,
      title: "Style Insight",
      desc: "Warm-toned outfits scored 15% higher in your last 3 scans. Try more earth tones.",
      tag: "Style Tip",
      tagColor: "text-gold bg-gold/15",
    },
  ];

  return (
    <div>
      <h3 className="text-sm font-semibold text-muted-foreground uppercase px-4">
        AI Insights
      </h3>
      <div className="mt-3 space-y-2 px-4">
        {insights.map((ins) => (
          <div key={ins.title} className="glass-card rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-raised">
                <ins.icon className="size-4 text-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">{ins.title}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${ins.tagColor}`}>
                    {ins.tag}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{ins.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScanHistory() {
  const scans = [
    { date: "Today", scores: "92 · 88 · 87", trend: "+5%" },
    { date: "Yesterday", scores: "89 · 87 · 82", trend: "+3%" },
    { date: "3 days ago", scores: "86 · 86 · 79", trend: "+2%" },
    { date: "1 week ago", scores: "82 · 84 · 75", trend: "—" },
  ];

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Scan History</h3>
          <Link to="/ascend/profile" className="text-[11px] text-gold">
            View all <ChevronRight className="inline size-3" />
          </Link>
        </div>
        <div className="mt-3 space-y-2">
          {scans.map((s) => (
            <div key={s.date} className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <Clock className="size-3.5 text-muted-foreground" />
                <span className="text-xs font-medium">{s.date}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-muted-foreground">{s.scores}</span>
                <span className="text-[10px] font-bold text-lime">{s.trend}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FaceScanScreen() {
  return (
    <AppShell>
      <ScreenHeader
        title="Face Scan"
        subtitle="AI-powered facial analysis"
      />

      <section className="px-4">
        <ScanArea />
      </section>

      <section className="px-4 pt-5">
        <LatestResults />
      </section>

      <section className="pt-5">
        <AiInsights />
      </section>

      <section className="pt-5 pb-4">
        <ScanHistory />
      </section>
    </AppShell>
  );
}
