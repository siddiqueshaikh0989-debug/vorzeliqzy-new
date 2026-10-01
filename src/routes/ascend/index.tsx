import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Flame,
  TrendingUp,
  Sparkles,
  ChevronRight,
  Zap,
  Target,
  Star,
  Crown,
  Award,
  Calendar,
  Camera,
} from "lucide-react";
import { AscendAppShell } from "@/components/ascend/AppShell";

export const Route = createFileRoute("/ascend/")({
  head: () => ({
    meta: [
      { title: "Ascend — Home" },
      { name: "description", content: "Your personal AI self-improvement dashboard." },
    ],
  }),
  component: HomeScreen,
});

function StreakBadge() {
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1.5">
      <Flame className="size-4 text-gold streak-glow" />
      <span className="text-sm font-bold text-gold">12</span>
      <span className="text-xs text-gold/70">day streak</span>
    </div>
  );
}

function LevelBadge() {
  return (
    <div className="flex items-center gap-1 rounded-full bg-purple/15 px-3 py-1.5">
      <Crown className="size-3.5 text-purple" />
      <span className="text-xs font-bold text-purple">Lv. 14</span>
    </div>
  );
}

function XpBar() {
  const xp = 2450;
  const maxXp = 3000;
  const pct = (xp / maxXp) * 100;
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="size-4 text-gold" />
          <span className="text-sm font-semibold">XP Progress</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {xp} / {maxXp}
        </span>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full xp-bar" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {maxXp - xp} XP to Level 15
      </p>
    </div>
  );
}

function FaceProfileCard() {
  return (
    <Link
      to="/ascend/face-scan"
      className="block overflow-hidden rounded-2xl border border-border bg-surface shadow-card transition-all active:scale-[0.98]"
    >
      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-cyan/20 via-surface to-purple/20">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative">
            <div className="scan-ring size-24 rounded-full" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="size-16 rounded-full bg-gradient-to-br from-teal/40 to-purple/40 flex items-center justify-center">
                <Camera className="size-6 text-white/80" />
              </div>
            </div>
          </div>
        </div>
        <div className="absolute top-3 right-3 rounded-full bg-black/40 px-2.5 py-1 backdrop-blur-sm">
          <span className="text-[10px] font-medium text-cyan">AI Analysis</span>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Latest Face Profile</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Scanned 2 hours ago</p>
          </div>
          <ChevronRight className="size-4 text-muted-foreground" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { label: "Skin Health", value: "92%", color: "text-teal" },
            { label: "Style Score", value: "87%", color: "text-gold" },
            { label: "Growth", value: "+5%", color: "text-lime" },
          ].map((s) => (
            <div key={s.label} className="rounded-xl bg-muted/50 px-2 py-2 text-center">
              <p className={`text-sm font-bold ${s.color}`}>{s.value}</p>
              <p className="text-[10px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </Link>
  );
}

function DailyChallengeCard() {
  return (
    <Link
      to="/ascend/challenges"
      className="block rounded-2xl border border-primary/20 bg-surface p-4 shadow-card transition-all active:scale-[0.98]"
    >
      <div className="flex items-center gap-2">
        <div className="grid size-9 place-items-center rounded-xl bg-gold/15">
          <Target className="size-4.5 text-gold" />
        </div>
        <div className="flex-1">
          <p className="text-xs font-medium text-gold">Daily Challenge</p>
          <p className="text-sm font-semibold">Try a new hairstyle today</p>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-gold/10 px-2 py-1">
          <Zap className="size-3 text-gold" />
          <span className="text-[10px] font-bold text-gold">+50 XP</span>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-0 rounded-full bg-gold" />
        </div>
        <span className="text-[10px] text-muted-foreground">0%</span>
      </div>
    </Link>
  );
}

function AiCoachCard() {
  return (
    <Link
      to="/ascend/ai-coach"
      className="block overflow-hidden rounded-2xl border border-border bg-surface shadow-card transition-all active:scale-[0.98]"
    >
      <div className="flex gap-4 p-4">
        <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-teal/30 to-purple/30">
          <Sparkles className="size-6 text-teal" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-teal">AI Coach</p>
          <p className="mt-1 text-sm font-semibold leading-snug">
            Your posture has improved 12% this week. Keep going with daily stretching.
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="size-3" />
            <span>Updated today</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function RecentAchievements() {
  const achievements = [
    { icon: Star, label: "7-Day Streak", color: "text-gold bg-gold/15" },
    { icon: Award, label: "First Scan", color: "text-teal bg-teal/15" },
    { icon: Target, label: "Challenge Master", color: "text-purple bg-purple/15" },
    { icon: TrendingUp, label: "Level 14", color: "text-lime bg-lime/15" },
  ];
  return (
    <div>
      <div className="flex items-center justify-between px-4">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Achievements
        </h2>
        <span className="text-xs text-muted-foreground">12 total</span>
      </div>
      <div className="mt-3 flex gap-2 px-4 no-scrollbar overflow-x-auto">
        {achievements.map((a) => (
          <div
            key={a.label}
            className="glass-card shrink-0 rounded-xl px-3 py-3 text-center"
          >
            <div className={`mx-auto grid size-10 place-items-center rounded-xl ${a.color}`}>
              <a.icon className="size-5" />
            </div>
            <p className="mt-2 text-[10px] font-medium text-muted-foreground">{a.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ImprovementCards() {
  const cards = [
    {
      icon: Camera,
      title: "Photography Challenge",
      desc: "Master the golden hour lighting technique",
      xp: "+75 XP",
      color: "from-cyan/20 to-teal/10",
    },
    {
      icon: Crown,
      title: "Style Upgrade",
      desc: "Build a capsule wardrobe for this season",
      xp: "+100 XP",
      color: "from-gold/20 to-primary/10",
    },
    {
      icon: Sparkles,
      title: "Grooming Routine",
      desc: "Complete your 5-step skincare plan",
      xp: "+60 XP",
      color: "from-purple/20 to-pink-500/10",
    },
  ];
  return (
    <div>
      <div className="flex items-center justify-between px-4">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          For You
        </h2>
        <Link to="/ascend/discover" className="flex items-center text-xs text-gold">
          See all <ChevronRight className="size-3" />
        </Link>
      </div>
      <div className="mt-3 space-y-2 px-4">
        {cards.map((c) => (
          <div
            key={c.title}
            className="glass-card flex items-center gap-3 rounded-xl p-3 transition-all active:scale-[0.98]"
          >
            <div
              className={`grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${c.color}`}
            >
              <c.icon className="size-5 text-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{c.title}</p>
              <p className="text-xs text-muted-foreground">{c.desc}</p>
            </div>
            <span className="shrink-0 text-[10px] font-bold text-lime">{c.xp}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProgressSummary() {
  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <h3 className="text-sm font-semibold">This Week</h3>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[
            { label: "Scans", value: "3", icon: Camera },
            { label: "Challenges", value: "5", icon: Target },
            { label: "XP Earned", value: "340", icon: Zap },
            { label: "Followers", value: "47", icon: Star },
          ].map((s) => (
            <div key={s.label} className="rounded-xl bg-muted/40 px-2 py-2.5 text-center">
              <s.icon className="mx-auto size-4 text-muted-foreground" />
              <p className="mt-1.5 text-sm font-bold">{s.value}</p>
              <p className="text-[9px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function HomeScreen() {
  return (
    <AscendAppShell>
      <header className="px-4 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Welcome back</p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight">Ascend</h1>
          </div>
          <div className="flex items-center gap-2">
            <LevelBadge />
            <StreakBadge />
          </div>
        </div>
      </header>

      <section className="px-4 pt-4">
        <FaceProfileCard />
      </section>

      <section className="px-4 pt-4">
        <XpBar />
      </section>

      <section className="px-4 pt-4">
        <DailyChallengeCard />
      </section>

      <section className="px-4 pt-4">
        <AiCoachCard />
      </section>

      <section className="pt-5">
        <ProgressSummary />
      </section>

      <section className="pt-5">
        <RecentAchievements />
      </section>

      <section className="pt-5 pb-4">
        <ImprovementCards />
      </section>
    </AscendAppShell>
  );
}
