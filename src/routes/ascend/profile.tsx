import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Camera,
  Edit3,
  Star,
  Crown,
  Flame,
  Target,
  Shield,
  ChevronRight,
  Eye,
  EyeOff,
  LogOut,
  Settings,
  Zap,
  Award,
  Heart,
  Shirt,
  TrendingUp,
} from "lucide-react";
import { AscendAppShell as AppShell, AscendScreenHeader as ScreenHeader } from "@/components/ascend/AppShell";
import { useState } from "react";

export const Route = createFileRoute("/ascend/profile")({
  head: () => ({ meta: [{ title: "Profile — Ascend" }] }),
  component: ProfileScreen,
});

function ProfileHeader() {
  return (
    <div className="px-4">
      <div className="glass-card overflow-hidden rounded-2xl">
        {/* Cover gradient */}
        <div className="h-24 bg-gradient-to-r from-teal/20 via-purple/15 to-gold/20" />

        <div className="-mt-10 px-4 pb-4">
          {/* Avatar */}
          <div className="relative inline-block">
            <div className="size-20 rounded-full bg-gradient-to-br from-primary/30 to-purple/30 border-4 border-surface flex items-center justify-center text-2xl font-bold">
              A
            </div>
            <button className="absolute bottom-0 right-0 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
              <Edit3 className="size-3" />
            </button>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <h2 className="text-xl font-bold">Alex Morgan</h2>
            <div className="flex items-center gap-1 rounded-full bg-purple/15 px-2 py-0.5">
              <Crown className="size-3 text-purple" />
              <span className="text-[10px] font-bold text-purple">Lv. 14</span>
            </div>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">@alexmorgan</p>
          <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
            Self-improvement enthusiast. Photography nerd. Building better habits one day at a time. 📸
          </p>

          {/* Stats row */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {[
              { label: "Followers", value: "247" },
              { label: "Following", value: "89" },
              { label: "Scans", value: "34" },
              { label: "Challenges", value: "52" },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-sm font-bold">{s.value}</p>
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function GamificationCard() {
  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Level Progress</h3>
          <span className="text-[10px] text-muted-foreground">Lv. 14 → 15</span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex-1 h-3 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full xp-bar" style={{ width: "82%" }} />
          </div>
          <span className="text-xs font-bold text-gold">2,450 / 3,000</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { icon: Zap, label: "Total XP", value: "12,450", color: "text-gold" },
            { icon: Flame, label: "Streak", value: "12 days", color: "text-orange-400" },
            { icon: Award, label: "Badges", value: "23", color: "text-teal" },
          ].map((s) => (
            <div key={s.label} className="rounded-xl bg-muted/30 p-2.5 text-center">
              <s.icon className={`mx-auto size-4 ${s.color}`} />
              <p className="mt-1 text-xs font-bold">{s.value}</p>
              <p className="text-[9px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AchievementBadges() {
  const badges = [
    { icon: Flame, label: "7-Day Streak", color: "text-gold bg-gold/15" },
    { icon: Star, label: "First Scan", color: "text-teal bg-teal/15" },
    { icon: Target, label: "Challenge Pro", color: "text-purple bg-purple/15" },
    { icon: TrendingUp, label: "Rising Star", color: "text-lime bg-lime/15" },
    { icon: Heart, label: "Community Love", color: "text-pink-400 bg-pink-400/15" },
    { icon: Shirt, label: "Style Guru", color: "text-gold bg-gold/15" },
  ];

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Achievement Badges</h3>
          <Link to="/ascend/leaderboards" className="text-[10px] text-gold">
            View all <ChevronRight className="inline size-3" />
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {badges.map((b) => (
            <div key={b.label} className="glass-card flex flex-col items-center rounded-xl p-3">
              <div className={`grid size-10 place-items-center rounded-xl ${b.color}`}>
                <b.icon className="size-5" />
              </div>
              <p className="mt-2 text-[10px] font-medium text-center text-muted-foreground">{b.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FavoriteStyles() {
  const styles = [
    "Minimalist",
    "Streetwear",
    "Smart Casual",
    "Vintage",
  ];

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <h3 className="text-sm font-semibold">Favorite Styles</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {styles.map((s) => (
            <span key={s} className="rounded-full bg-gold/10 px-3 py-1.5 text-xs font-medium text-gold">
              {s}
            </span>
          ))}
          <button className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
            + Add
          </button>
        </div>
      </div>
    </div>
  );
}

function ScanHistoryList() {
  const scans = [
    { date: "Today", scores: "92 · 88 · 87", trend: "+5%" },
    { date: "Yesterday", scores: "89 · 87 · 82", trend: "+3%" },
    { date: "3 days ago", scores: "86 · 86 · 79", trend: "+2%" },
    { date: "1 week ago", scores: "82 · 84 · 75", trend: "—" },
    { date: "2 weeks ago", scores: "79 · 82 · 72", trend: "+1%" },
  ];

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Scan History</h3>
          <Link to="/ascend/face-scan" className="text-[10px] text-gold">
            New scan <ChevronRight className="inline size-3" />
          </Link>
        </div>
        <div className="mt-3 space-y-2">
          {scans.map((s, i) => (
            <div key={i} className="flex items-center justify-between rounded-xl bg-muted/30 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <Camera className="size-3.5 text-muted-foreground" />
                <span className="text-xs font-medium">{s.date}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-muted-foreground font-mono">{s.scores}</span>
                <span className="text-[10px] font-bold text-lime">{s.trend}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PrivacyControls() {
  const [publicProfile, setPublicProfile] = useState(true);
  const [showScans, setShowScans] = useState(false);
  const [showProgress, setShowProgress] = useState(true);

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2">
          <Shield className="size-4 text-teal" />
          <h3 className="text-sm font-semibold">Privacy Controls</h3>
        </div>
        <div className="mt-3 space-y-3">
          {[
            { label: "Public profile", value: publicProfile, setter: setPublicProfile, desc: "Others can find your profile" },
            { label: "Show scan history", value: showScans, setter: setShowScans, desc: "Display scans on your profile" },
            { label: "Show progress", value: showProgress, setter: setShowProgress, desc: "Share your XP and streaks" },
          ].map((p) => (
            <div key={p.label} className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium">{p.label}</p>
                <p className="text-[10px] text-muted-foreground">{p.desc}</p>
              </div>
              <button
                onClick={() => p.setter(!p.value)}
                className={`relative h-5 w-9 rounded-full transition-colors ${
                  p.value ? "bg-teal" : "bg-muted"
                }`}
              >
                <div
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                    p.value ? "left-[18px]" : "left-0.5"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function UpgradeCard() {
  return (
    <Link
      to="/premium"
      className="block mx-4 mb-4 overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-br from-gold/[0.08] to-surface shadow-card transition-all active:scale-[0.98]"
    >
      <div className="flex items-center gap-3 p-4">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold/15">
          <Crown className="size-5 text-gold" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold">Upgrade to Premium</p>
          <p className="text-xs text-muted-foreground">Unlock advanced AI coaching & more</p>
        </div>
        <ChevronRight className="size-4 text-gold/60 shrink-0" />
      </div>
    </Link>
  );
}

function ProfileActions() {
  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4 space-y-2">
        {[
          { icon: Settings, label: "Account Settings", color: "text-muted-foreground" },
          { icon: LogOut, label: "Sign Out", color: "text-red-400" },
        ].map((a) => (
          <button
            key={a.label}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-all hover:bg-muted/30"
          >
            <a.icon className={`size-4 ${a.color}`} />
            <span className={`text-sm font-medium ${a.color}`}>{a.label}</span>
            <ChevronRight className="ml-auto size-4 text-muted-foreground" />
          </button>
        ))}
      </div>
    </div>
  );
}

function ProfileScreen() {
  return (
    <AppShell>
      <ScreenHeader
        title="Profile"
        action={
          <button className="grid size-9 place-items-center rounded-xl bg-surface border border-border">
            <Edit3 className="size-4 text-muted-foreground" />
          </button>
        }
      />

      <ProfileHeader />

      <section className="pt-4">
        <GamificationCard />
      </section>

      <section className="pt-4">
        <AchievementBadges />
      </section>

      <section className="pt-4">
        <FavoriteStyles />
      </section>

      <section className="pt-4">
        <ScanHistoryList />
      </section>

      <section className="pt-4">
        <PrivacyControls />
      </section>

      <UpgradeCard />

      <section className="pt-4 pb-4">
        <ProfileActions />
      </section>
    </AppShell>
  );
}
