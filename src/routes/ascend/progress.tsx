import { createFileRoute } from "@tanstack/react-router";
import {
  TrendingUp,
  Zap,
  Flame,
  Award,
  Target,
  Calendar,
  Camera,
  Star,
  ChevronRight,
  Crown,
} from "lucide-react";
import { AscendAppShell as AppShell, AscendScreenHeader as ScreenHeader } from "@/components/ascend/AppShell";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";

export const Route = createFileRoute("/ascend/progress")({
  head: () => ({ meta: [{ title: "Progress — Ascend" }] }),
  component: ProgressScreen,
});

const weeklyXp = [
  { day: "Mon", xp: 120 },
  { day: "Tue", xp: 200 },
  { day: "Wed", xp: 80 },
  { day: "Thu", xp: 310 },
  { day: "Fri", xp: 180 },
  { day: "Sat", xp: 250 },
  { day: "Sun", xp: 160 },
];

const monthlyProgress = [
  { week: "W1", score: 72 },
  { week: "W2", score: 76 },
  { week: "W3", score: 81 },
  { week: "W4", score: 87 },
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="glass-card rounded-lg px-3 py-2 text-xs">
        <p className="font-semibold">{label}</p>
        <p className="text-gold">{payload[0].value} XP</p>
      </div>
    );
  }
  return null;
};

function OverallStats() {
  const stats = [
    { label: "Total XP", value: "12,450", icon: Zap, color: "text-gold" },
    { label: "Level", value: "14", icon: Crown, color: "text-purple" },
    { label: "Streak", value: "12", icon: Flame, color: "text-orange-400" },
    { label: "Badges", value: "23", icon: Award, color: "text-teal" },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 px-4">
      {stats.map((s) => (
        <div key={s.label} className="glass-card rounded-xl p-3">
          <div className="flex items-center gap-2">
            <div className={`grid size-8 place-items-center rounded-lg bg-surface-raised`}>
              <s.icon className={`size-4 ${s.color}`} />
            </div>
            <span className="text-[11px] text-muted-foreground">{s.label}</span>
          </div>
          <p className="mt-2 text-xl font-bold">{s.value}</p>
        </div>
      ))}
    </div>
  );
}

function WeeklyChart() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Weekly XP</h3>
        <div className="flex items-center gap-1 rounded-full bg-gold/10 px-2 py-1">
          <Zap className="size-3 text-gold" />
          <span className="text-[10px] font-bold text-gold">1,300 XP this week</span>
        </div>
      </div>
      <div className="mt-4 h-40">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weeklyXp} barSize={24}>
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "oklch(0.55 0.015 270)" }}
            />
            <YAxis hide />
            <Tooltip content={<CustomTooltip />} cursor={false} />
            <Bar
              dataKey="xp"
              radius={[6, 6, 0, 0]}
              fill="oklch(0.82 0.15 82)"
              fillOpacity={0.8}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ImprovementChart() {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Overall Score Trend</h3>
        <span className="text-[10px] text-lime">+15% this month</span>
      </div>
      <div className="mt-4 h-36">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={monthlyProgress}>
            <defs>
              <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="oklch(0.78 0.13 190)" stopOpacity={0.3} />
                <stop offset="100%" stopColor="oklch(0.78 0.13 190)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="week"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "oklch(0.55 0.015 270)" }}
            />
            <YAxis hide domain={[60, 100]} />
            <Tooltip
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="glass-card rounded-lg px-3 py-2 text-xs">
                    <p className="font-semibold">{label}</p>
                    <p className="text-teal">{payload[0]?.value}%</p>
                  </div>
                ) : null
              }
              cursor={false}
            />
            <Area
              type="monotone"
              dataKey="score"
              stroke="oklch(0.78 0.13 190)"
              strokeWidth={2}
              fill="url(#scoreGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Milestones() {
  const milestones = [
    {
      icon: Camera,
      title: "10 Scans Completed",
      desc: "You've analyzed your face 10 times",
      xp: 100,
      achieved: true,
    },
    {
      icon: Target,
      title: "50 Challenges Done",
      desc: "Half a century of self-improvement",
      xp: 500,
      achieved: false,
      progress: 74,
    },
    {
      icon: Flame,
      title: "30-Day Streak",
      desc: "A full month of consistency",
      xp: 1000,
      achieved: false,
      progress: 40,
    },
    {
      icon: Star,
      title: "1000 XP Earned",
      desc: "Collect a thousand experience points",
      xp: 200,
      achieved: true,
    },
  ];

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Milestones</h3>
          <span className="text-xs text-gold">4 / 8 unlocked</span>
        </div>
        <div className="mt-3 space-y-2">
          {milestones.map((m) => (
            <div
              key={m.title}
              className={`flex items-center gap-3 rounded-xl p-3 transition-all ${
                m.achieved ? "bg-lime/5 border border-lime/20" : "bg-muted/30"
              }`}
            >
              <div
                className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                  m.achieved ? "bg-lime/15" : "bg-surface-raised"
                }`}
              >
                <m.icon className={`size-4 ${m.achieved ? "text-lime" : "text-muted-foreground"}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">{m.title}</p>
                <p className="text-[10px] text-muted-foreground">{m.desc}</p>
                {!m.achieved && m.progress !== undefined && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${m.progress}%` }}
                    />
                  </div>
                )}
              </div>
              <div className="shrink-0 text-right">
                {m.achieved ? (
                  <span className="text-[10px] font-bold text-lime">Done ✓</span>
                ) : (
                  <div className="flex items-center gap-1">
                    <Zap className="size-2.5 text-gold" />
                    <span className="text-[10px] text-gold">+{m.xp}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DailyMissions() {
  const missions = [
    { title: "Complete morning skincare", xp: 20, done: true },
    { title: "Take a face scan", xp: 30, done: true },
    { title: "Complete one challenge", xp: 40, done: false },
    { title: "Read an AI tip", xp: 10, done: false },
  ];

  const completed = missions.filter((m) => m.done).length;

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-teal" />
            <h3 className="text-sm font-semibold">Daily Missions</h3>
          </div>
          <span className="text-[10px] text-muted-foreground">
            {completed}/{missions.length}
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {missions.map((m, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl bg-muted/30 px-3 py-2.5">
              <div
                className={`size-5 rounded-full border-2 flex items-center justify-center ${
                  m.done ? "border-lime bg-lime/20" : "border-muted-foreground/30"
                }`}
              >
                {m.done && (
                  <svg className="size-3 text-lime" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M2 6l3 3 5-5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
              <span
                className={`flex-1 text-xs font-medium ${
                  m.done ? "text-muted-foreground line-through" : ""
                }`}
              >
                {m.title}
              </span>
              <span className="text-[10px] text-gold">+{m.xp}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ProgressScreen() {
  return (
    <AppShell>
      <ScreenHeader title="Progress" subtitle="Track your growth" />

      <section>
        <OverallStats />
      </section>

      <section className="px-4 pt-5">
        <WeeklyChart />
      </section>

      <section className="px-4 pt-4">
        <ImprovementChart />
      </section>

      <section className="pt-5">
        <DailyMissions />
      </section>

      <section className="pt-5 pb-4">
        <Milestones />
      </section>
    </AppShell>
  );
}
