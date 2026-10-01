import { createFileRoute } from "@tanstack/react-router";
import {
  Trophy,
  Zap,
  Flame,
  Target,
  Camera,
  Shirt,
  Scissors,
  Dumbbell,
  Clock,
  Star,
  CheckCircle2,
  Lock,
  Crown,
  Sparkles,
} from "lucide-react";
import { AscendAppShell as AppShell, AscendScreenHeader as ScreenHeader } from "@/components/ascend/AppShell";
import { useState } from "react";

export const Route = createFileRoute("/ascend/challenges")({
  head: () => ({ meta: [{ title: "Challenges — Ascend" }] }),
  component: ChallengesScreen,
});

interface Challenge {
  icon: typeof Trophy;
  title: string;
  desc: string;
  xp: number;
  difficulty: "Easy" | "Medium" | "Hard";
  progress: number;
  timeLeft: string;
  category: string;
  color: string;
  completed?: boolean;
  locked?: boolean;
}

const dailyChallenges: Challenge[] = [
  {
    icon: Camera,
    title: "Improve your photo composition",
    desc: "Take 3 photos using the rule of thirds",
    xp: 50,
    difficulty: "Easy",
    progress: 66,
    timeLeft: "18h left",
    category: "Photography",
    color: "text-cyan bg-cyan/15",
  },
  {
    icon: Shirt,
    title: "Try a new hairstyle",
    desc: "Experiment with a style you haven't tried before",
    xp: 75,
    difficulty: "Medium",
    progress: 0,
    timeLeft: "18h left",
    category: "Style",
    color: "text-gold bg-gold/15",
  },
  {
    icon: Dumbbell,
    title: "Improve your posture",
    desc: "Complete 3 sets of wall angels today",
    xp: 40,
    difficulty: "Easy",
    progress: 100,
    timeLeft: "Completed!",
    category: "Fitness",
    color: "text-lime bg-lime/15",
    completed: true,
  },
  {
    icon: Sparkles,
    title: "Build a grooming routine",
    desc: "Follow all 5 steps of your morning skincare plan",
    xp: 60,
    difficulty: "Medium",
    progress: 40,
    timeLeft: "18h left",
    category: "Grooming",
    color: "text-teal bg-teal/15",
  },
];

const weeklyChallenges: Challenge[] = [
  {
    icon: Scissors,
    title: "7-day consistency challenge",
    desc: "Complete at least one challenge every day this week",
    xp: 200,
    difficulty: "Hard",
    progress: 57,
    timeLeft: "4 days left",
    category: "Lifestyle",
    color: "text-purple bg-purple/15",
  },
  {
    icon: Target,
    title: "Create a better outfit combination",
    desc: "Post 3 different outfit combos and get community feedback",
    xp: 120,
    difficulty: "Medium",
    progress: 33,
    timeLeft: "4 days left",
    category: "Style",
    color: "text-gold bg-gold/15",
  },
  {
    icon: Camera,
    title: "Photography lighting challenge",
    desc: "Master natural, artificial, and golden hour lighting",
    xp: 150,
    difficulty: "Hard",
    progress: 0,
    timeLeft: "4 days left",
    category: "Photography",
    color: "text-cyan bg-cyan/15",
    locked: true,
  },
  {
    icon: Trophy,
    title: "Complete 10 challenges this week",
    desc: "Hit the weekly challenge goal for bonus XP",
    xp: 300,
    difficulty: "Hard",
    progress: 40,
    timeLeft: "4 days left",
    category: "Achievement",
    color: "text-amber-400 bg-amber-400/15",
  },
];

function WeeklyRewards() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center gap-2">
        <Crown className="size-4.5 text-gold" />
        <h3 className="text-sm font-semibold">Weekly Rewards</h3>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          { label: "3 Challenges", badge: "Bronze", color: "from-amber-600 to-amber-800" },
          { label: "7 Challenges", badge: "Silver", badgeColor: "text-gray-300", color: "from-gray-400 to-gray-600" },
          { label: "10 Challenges", badge: "Gold", badgeColor: "text-gold", color: "from-gold to-amber-500" },
        ].map((r) => (
          <div key={r.label} className="rounded-xl bg-muted/40 p-2.5 text-center">
            <div className={`mx-auto size-8 rounded-full bg-gradient-to-br ${r.color} opacity-40`} />
            <p className="mt-2 text-[10px] font-medium text-muted-foreground">{r.label}</p>
            <p className={`text-[10px] font-bold ${r.badgeColor || "text-foreground"}`}>{r.badge}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChallengeCard({ challenge }: { challenge: Challenge }) {
  const [completed, setCompleted] = useState(challenge.completed);

  return (
    <div
      className={`glass-card rounded-2xl p-4 transition-all ${
        challenge.locked ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${challenge.color}`}>
          {challenge.locked ? (
            <Lock className="size-5 text-muted-foreground" />
          ) : (
            <challenge.icon className="size-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold leading-snug">{challenge.title}</p>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{challenge.desc}</p>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                challenge.difficulty === "Easy"
                  ? "text-lime bg-lime/15"
                  : challenge.difficulty === "Medium"
                  ? "text-gold bg-gold/15"
                  : "text-purple bg-purple/15"
              }`}
            >
              {challenge.difficulty}
            </span>
            <span className="text-[10px] text-muted-foreground">{challenge.category}</span>
            <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock className="size-3" />
              {challenge.timeLeft}
            </span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Zap className="size-3 text-gold" />
            <span className="text-[10px] font-bold text-gold">+{challenge.xp} XP</span>
          </div>
          <span className="text-[10px] text-muted-foreground">{challenge.progress}%</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full transition-all ${
              completed ? "bg-lime" : "bg-primary"
            }`}
            style={{ width: `${completed ? 100 : challenge.progress}%` }}
          />
        </div>
      </div>

      {/* Action button */}
      {!challenge.locked && !completed && (
        <button
          onClick={() => setCompleted(true)}
          className="mt-3 w-full rounded-xl border border-border bg-surface-raised py-2.5 text-xs font-semibold transition-all active:scale-[0.98] hover:bg-accent"
        >
          {challenge.progress > 0 ? "Continue Challenge" : "Start Challenge"}
        </button>
      )}
      {completed && (
        <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-lime/10 py-2.5">
          <CheckCircle2 className="size-4 text-lime" />
          <span className="text-xs font-semibold text-lime">Completed! +{challenge.xp} XP</span>
        </div>
      )}
    </div>
  );
}

function ChallengeStats() {
  return (
    <div className="grid grid-cols-3 gap-2 px-4">
      {[
        { label: "Today", value: "2/4", icon: Flame, color: "text-gold" },
        { label: "This Week", value: "7/12", icon: Target, color: "text-teal" },
        { label: "Total XP", value: "3,420", icon: Zap, color: "text-lime" },
      ].map((s) => (
        <div key={s.label} className="glass-card rounded-xl p-3 text-center">
          <s.icon className={`mx-auto size-4 ${s.color}`} />
          <p className="mt-1.5 text-sm font-bold">{s.value}</p>
          <p className="text-[9px] text-muted-foreground">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

function ChallengesScreen() {
  return (
    <AppShell>
      <ScreenHeader
        title="Challenges"
        subtitle="Level up through action"
      />

      <section className="px-4">
        <ChallengeStats />
      </section>

      <section className="px-4 pt-5">
        <WeeklyRewards />
      </section>

      <section className="pt-5">
        <div className="flex items-center justify-between px-4 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="size-4 text-gold" />
            <h2 className="text-sm font-semibold text-muted-foreground uppercase">
              Daily Challenges
            </h2>
          </div>
          <span className="text-[10px] text-muted-foreground">Resets in 18h</span>
        </div>
        <div className="space-y-3 px-4">
          {dailyChallenges.map((c, i) => (
            <ChallengeCard key={i} challenge={c} />
          ))}
        </div>
      </section>

      <section className="pt-6 pb-4">
        <div className="flex items-center justify-between px-4 pb-3">
          <div className="flex items-center gap-2">
            <Star className="size-4 text-purple" />
            <h2 className="text-sm font-semibold text-muted-foreground uppercase">
              Weekly Challenges
            </h2>
          </div>
          <span className="text-[10px] text-muted-foreground">4 days left</span>
        </div>
        <div className="space-y-3 px-4">
          {weeklyChallenges.map((c, i) => (
            <ChallengeCard key={i} challenge={c} />
          ))}
        </div>
      </section>
    </AppShell>
  );
}
