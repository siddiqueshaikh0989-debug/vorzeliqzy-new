import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Trophy,
  Crown,
  Flame,
  Zap,
  Target,
  Camera,
  Shirt,
  Users,
  TrendingUp,
  ChevronLeft,
  Star,
  Award,
} from "lucide-react";
import { AscendAppShell as AppShell, AscendScreenHeader as ScreenHeader } from "@/components/ascend/AppShell";
import { useState } from "react";

export const Route = createFileRoute("/ascend/leaderboards")({
  head: () => ({ meta: [{ title: "Leaderboards — Ascend" }] }),
  component: LeaderboardsScreen,
});

interface LeaderboardUser {
  rank: number;
  name: string;
  handle: string;
  xp: string;
  level: number;
  badges: number;
  streak?: number;
  change?: number;
  color: string;
}

const tabs = [
  { id: "improved", label: "Most Improved", icon: TrendingUp },
  { id: "xp", label: "Challenge XP", icon: Zap },
  { id: "streak", label: "Longest Streak", icon: Flame },
  { id: "weekly", label: "Weekly", icon: Target },
  { id: "community", label: "Community", icon: Users },
  { id: "photo", label: "Photography", icon: Camera },
  { id: "style", label: "Style", icon: Shirt },
] as const;

const topThree: LeaderboardUser[] = [
  { rank: 2, name: "Maya Rivera", handle: "@mayar", xp: "9.8K", level: 19, badges: 18, streak: 21, change: 3, color: "from-teal to-cyan-500" },
  { rank: 1, name: "Alex Chen", handle: "@alexc", xp: "12.4K", level: 22, badges: 23, streak: 34, change: 0, color: "from-gold to-amber-500" },
  { rank: 3, name: "Sam Patel", handle: "@samp", xp: "8.2K", level: 17, badges: 15, streak: 18, change: -1, color: "from-purple to-pink-500" },
];

const restUsers: LeaderboardUser[] = [
  { rank: 4, name: "Jordan Lee", handle: "@jlee", xp: "7.5K", level: 16, badges: 14, streak: 15, change: 2, color: "from-lime to-emerald-500" },
  { rank: 5, name: "Kai Morgan", handle: "@kaim", xp: "6.8K", level: 15, badges: 12, streak: 12, change: -1, color: "from-rose-400 to-pink-500" },
  { rank: 6, name: "Riley Tan", handle: "@rileyt", xp: "5.9K", level: 13, badges: 10, streak: 9, change: 1, color: "from-amber-400 to-orange-500" },
  { rank: 7, name: "Quinn Park", handle: "@quinnp", xp: "5.2K", level: 12, badges: 9, streak: 7, change: -2, color: "from-blue-400 to-indigo-500" },
  { rank: 8, name: "Morgan Blake", handle: "@morganb", xp: "4.8K", level: 11, badges: 8, streak: 5, change: 0, color: "from-cyan-400 to-blue-500" },
  { rank: 9, name: "Sage Williams", handle: "@sagew", xp: "4.1K", level: 10, badges: 7, streak: 4, change: 3, color: "from-fuchsia-400 to-purple-500" },
  { rank: 10, name: "Avery Kim", handle: "@averyk", xp: "3.5K", level: 9, badges: 6, streak: 3, change: -1, color: "from-yellow-400 to-amber-500" },
];

function Podium() {
  const second = topThree[0]!;
  const first = topThree[1]!;
  const third = topThree[2]!;

  return (
    <div className="flex items-end justify-center gap-3 px-4">
      {/* 2nd place */}
      <div className="flex flex-1 flex-col items-center">
        <div className="relative">
          <div className={`size-16 rounded-full bg-gradient-to-br ${second.color} flex items-center justify-center text-lg font-bold text-white border-2 border-gray-300`}>
            {second.name.charAt(0)}
          </div>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 grid size-5 place-items-center rounded-full bg-gray-300 text-[10px] font-bold text-gray-800">
            2
          </div>
        </div>
        <p className="mt-3 text-[11px] font-semibold text-center truncate w-full">{second.name}</p>
        <p className="text-[9px] text-muted-foreground">{second.level} · {second.xp}</p>
      </div>

      {/* 1st place */}
      <div className="flex flex-1 flex-col items-center">
        <div className="relative">
          <Crown className="absolute -top-5 left-1/2 -translate-x-1/2 size-5 text-gold streak-glow" />
          <div className={`size-20 rounded-full bg-gradient-to-br ${first.color} flex items-center justify-center text-xl font-bold text-white border-2 border-gold glow-gold`}>
            {first.name.charAt(0)}
          </div>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 grid size-5 place-items-center rounded-full bg-gold text-[10px] font-bold text-gold-foreground">
            1
          </div>
        </div>
        <p className="mt-3 text-xs font-bold text-center truncate w-full">{first.name}</p>
        <p className="text-[10px] text-gold">{first.level} · {first.xp}</p>
      </div>

      {/* 3rd place */}
      <div className="flex flex-1 flex-col items-center">
        <div className="relative">
          <div className={`size-16 rounded-full bg-gradient-to-br ${third.color} flex items-center justify-center text-lg font-bold text-white border-2 border-amber-600`}>
            {third.name.charAt(0)}
          </div>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 grid size-5 place-items-center rounded-full bg-amber-600 text-[10px] font-bold text-white">
            3
          </div>
        </div>
        <p className="mt-3 text-[11px] font-semibold text-center truncate w-full">{third.name}</p>
        <p className="text-[9px] text-muted-foreground">{third.level} · {third.xp}</p>
      </div>
    </div>
  );
}

function UserRow({ user }: { user: LeaderboardUser }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-muted/20 px-3 py-3">
      <span className="w-6 text-center text-xs font-bold text-muted-foreground">{user.rank}</span>
      <div className={`size-9 shrink-0 rounded-full bg-gradient-to-br ${user.color} flex items-center justify-center text-xs font-bold text-white`}>
        {user.name.charAt(0)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold truncate">{user.name}</p>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground">Lv.{user.level}</span>
          <div className="flex items-center gap-0.5">
            <Award className="size-2.5 text-teal" />
            <span className="text-[10px] text-muted-foreground">{user.badges}</span>
          </div>
          {user.streak && (
            <div className="flex items-center gap-0.5">
              <Flame className="size-2.5 text-orange-400" />
              <span className="text-[10px] text-muted-foreground">{user.streak}d</span>
            </div>
          )}
        </div>
      </div>
      <div className="text-right">
        <div className="flex items-center gap-1">
          <Zap className="size-2.5 text-gold" />
          <span className="text-[10px] font-bold text-gold">{user.xp}</span>
        </div>
        {user.change !== undefined && user.change !== 0 && (
          <span className={`text-[10px] font-bold ${user.change > 0 ? "text-lime" : "text-red-400"}`}>
            {user.change > 0 ? `↑${user.change}` : `↓${Math.abs(user.change)}`}
          </span>
        )}
      </div>
    </div>
  );
}

function YourRank() {
  return (
    <div className="mx-4 rounded-2xl border border-primary/30 bg-surface p-4 glow-gold">
      <div className="flex items-center gap-3">
        <div className="size-9 rounded-full bg-gradient-to-br from-gold to-amber-500 flex items-center justify-center text-xs font-bold text-white border border-gold">
          A
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">Your Rank</p>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground">#47</span>
            <span className="text-[10px] text-muted-foreground">Lv. 14</span>
            <span className="text-[10px] text-lime">↑3 this week</span>
          </div>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1">
            <Zap className="size-3 text-gold" />
            <span className="text-sm font-bold text-gold">2,450</span>
          </div>
          <span className="text-[10px] text-muted-foreground">XP</span>
        </div>
      </div>
    </div>
  );
}

function LeaderboardsScreen() {
  const [activeTab, setActiveTab] = useState<string>("improved");

  return (
    <AppShell>
      <ScreenHeader
        title="Leaderboards"
        subtitle="Rise to the top"
        action={
          <Link
            to="/ascend/profile"
            className="grid size-9 place-items-center rounded-xl bg-surface border border-border"
          >
            <ChevronLeft className="size-4 text-muted-foreground" />
          </Link>
        }
      />

      {/* Tab pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-medium transition-all ${
              activeTab === tab.id
                ? "bg-primary text-primary-foreground"
                : "bg-surface text-muted-foreground"
            }`}
          >
            <tab.icon className="size-3" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Podium */}
      <section className="px-4">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <Podium />
        </div>
      </section>

      {/* Your rank */}
      <section className="pt-4">
        <YourRank />
      </section>

      {/* Rest of rankings */}
      <section className="pt-4 px-4">
        <div className="space-y-2">
          {restUsers.map((u) => (
            <UserRow key={u.rank} user={u} />
          ))}
        </div>
      </section>
    </AppShell>
  );
}
