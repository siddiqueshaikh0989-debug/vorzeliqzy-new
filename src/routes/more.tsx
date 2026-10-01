import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Sparkles, Film, Camera, Presentation, Users, FolderOpen,
  Palette, Package, LayoutGrid, Music4, Wand2, Monitor, Scissors,
  ChevronRight, Crown, LayoutDashboard, Settings, ShieldCheck, Brain, Store, UsersRound, Bell, Briefcase, Wallet, Rocket, Share2,
} from "lucide-react";
// Film icon already imported for Animation Studio entry
import { AppShell } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePlan } from "@/lib/entitlements";

export const Route = createFileRoute("/more")({
  head: () => ({
    meta: [
      { title: "Workspaces & Tools — Vorzeliqzy" },
      { name: "description", content: "Access all Vorzeliqzy workspaces, tools and settings from one place." },
    ],
  }),
  component: MoreScreen,
});

type WorkspaceItem = {
  label: string;
  desc: string;
  icon: typeof Sparkles;
  to: string;
  tier?: "premium" | "premium_plus";
  color: string;
};

const workspaces: { section: string; items: WorkspaceItem[] }[] = [
  {
    section: "AI",
    items: [
      { label: "AI Core", desc: "Intelligent editing command center", icon: Brain, to: "/ai-editor", color: "text-purple-400" },
      { label: "AI Editor", desc: "Natural language video editing", icon: Sparkles, to: "/ai-editor", color: "text-amber-400" },
      { label: "AI B-Roll", desc: "Smart visual suggestions", icon: Film, to: "/broll", color: "text-blue-400" },
      { label: "AI Present", desc: "Presentation maker", icon: Presentation, to: "/present", color: "text-green-400" },
      { label: "Content Pack", desc: "Social media package", icon: Package, to: "/content-pack", color: "text-pink-400" },
    ],
  },
  {
    section: "Create",
    items: [
      { label: "Animation Studio", desc: "X-sheets, camera paths, characters & animatics", icon: Film, to: "/animation", color: "text-amber-400" },
      { label: "Storyboards", desc: "Visual scene planning", icon: LayoutGrid, to: "/storyboard", color: "text-cyan-400" },
      { label: "Record", desc: "Camera & mic recording", icon: Camera, to: "/record", color: "text-red-400" },
      { label: "Screen Record", desc: "Capture your screen", icon: Monitor, to: "/record", color: "text-orange-400" },
      { label: "Pro Studio", desc: "Pro effects & enhancements", icon: Wand2, to: "/studio", color: "text-amber-400" },
    ],
  },
  {
    section: "Marketplace",
    items: [
      { label: "Marketplace", desc: "Creator templates, effects, presets & assets", icon: Store, to: "/marketplace", color: "text-gold" },
      { label: "Creator Hub", desc: "Showcase work & follow creators", icon: UsersRound, to: "/creator-hub", color: "text-purple-400" },
      { label: "Jobs & Gigs", desc: "Find work or post creator opportunities", icon: Briefcase, to: "/jobs", color: "text-teal" },
    ],
  },
  {
    section: "Money",
    items: [
      { label: "Payments & Payouts", desc: "Earnings & payout status (honest states)", icon: Wallet, to: "/payments", color: "text-gold" },
    ],
  },
  {
    section: "Grow",
    items: [
      { label: "Growth & Challenges", desc: "Share creations, refer friends, join challenges", icon: Share2, to: "/growth", color: "text-gold" },
      { label: "Launch Page", desc: "Public “Made with Vorzeliqzy” page", icon: Rocket, to: "/launch", color: "text-teal" },
    ],
  },
  {
    section: "Collaborate",
    items: [
      { label: "Collaborate", desc: "Team workspaces & shared projects", icon: Users, to: "/collaborate", color: "text-teal" },
      { label: "Asset Library", desc: "All your media organized", icon: FolderOpen, to: "/assets", color: "text-blue-400" },
      { label: "Brand Kit", desc: "Logo, colors & fonts", icon: Palette, to: "/brandkit", color: "text-purple-400" },
      { label: "Templates", desc: "38 templates across 19 categories", icon: LayoutGrid, to: "/templates", color: "text-pink-400" },
    ],
  },
];

export default function MoreScreen() {
  const { tier } = usePlan();

  return (
    <AppShell>
      <div className="vz-page-enter">
        {/* ── Header ── */}
        <header className="px-4 pt-6 pb-2">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">Workspaces</h1>
              <p className="mt-1 text-[11px] text-muted-foreground">All tools and workspaces</p>
            </div>
            <Link
              to="/premium"
              search={{ from: "/more" }}
              className="flex items-center gap-1.5 rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 transition-all hover:bg-gold/15"
            >
              <PlanBadge tier={tier} size="xs" />
              <ChevronRight className="size-3 text-gold" />
            </Link>
          </div>
        </header>

        {/* ── Dashboard Link ── */}
        <section className="px-4 pt-3">
          <Link
            to="/"
            className="vz-card flex items-center gap-3 p-3.5 vz-card-enter"
          >
            <div className="grid size-10 place-items-center rounded-xl bg-surface-raised">
              <LayoutDashboard className="size-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold">Creator Dashboard</p>
              <p className="text-[11px] text-muted-foreground">Projects, AI jobs, quick create</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        </section>

        {/* ── Workspace Sections ── */}
        <div className="mt-4 space-y-5 px-4 vz-stagger">
          {workspaces.map((group) => (
            <div key={group.section} className="vz-card-enter">
              <h2 className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase mb-2.5 px-1">
                {group.section}
              </h2>
              <div className="space-y-1.5">
                {group.items.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    className="vz-card flex items-center gap-3 p-3 vz-card-enter"
                  >
                    <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-raised">
                      <item.icon className={`size-4 ${item.color}`} strokeWidth={1.8} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold">{item.label}</p>
                        {item.tier && <PlanBadge tier={item.tier} size="xs" />}
                      </div>
                      <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* ── Settings & Plans ── */}
        <section className="mt-5 px-4 space-y-2 vz-stagger">
          <Link
            to="/premium"
            search={{ from: "/more" }}
            className="vz-card flex items-center gap-3 p-3.5 vz-card-enter"
          >
            <div className="grid size-9 place-items-center rounded-xl bg-primary/10">
              <Crown className="size-4 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold">Upgrade Plan</p>
              <p className="text-[11px] text-muted-foreground">Compare Free, Premium & Premium+</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>

          <Link
            to="/notifications"
            className="vz-card flex items-center gap-3 p-3.5 vz-card-enter"
          >
            <div className="grid size-9 place-items-center rounded-xl bg-surface-raised">
              <Bell className="size-4 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold">Notifications</p>
              <p className="text-[11px] text-muted-foreground">Creator & marketplace activity</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>

          <Link
            to="/settings"
            className="vz-card flex items-center gap-3 p-3.5 vz-card-enter"
          >
            <div className="grid size-9 place-items-center rounded-xl bg-surface-raised">
              <Settings className="size-4 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold">Settings</p>
              <p className="text-[11px] text-muted-foreground">Preferences, storage & account</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>

          <Link
            to="/projects"
            className="vz-card flex items-center gap-3 p-3.5 vz-card-enter"
          >
            <div className="grid size-9 place-items-center rounded-xl bg-surface-raised">
              <FolderOpen className="size-4 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold">Projects</p>
              <p className="text-[11px] text-muted-foreground">All your saved edits</p>
            </div>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        </section>

        {/* ── Privacy ── */}
        <section className="mt-5 px-4 pb-6">
          <div className="vz-card p-4 vz-card-enter">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-teal" /> Private by default
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              Your videos stay yours. We never sell your media or personal data, AI steps are always
              labelled, and you can delete any project or uploaded file at any time.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}


