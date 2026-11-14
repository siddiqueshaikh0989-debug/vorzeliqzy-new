import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link, useMatchRoute } from "@tanstack/react-router";
import {
  Home,
  Scissors,
  Sparkles,
  Music4,
  FolderOpen,
  Settings,
  Crown,
  Sun,
  Moon,
  Clapperboard,
  MonitorPlay,
  Palette,
  Plus,
  Layers,
  Film,
} from "lucide-react";
import { CommandPaletteLauncher } from "./CommandPalette";
import { AICommandDock } from "./AICommandDock";
import { initTheme, getStoredTheme, toggleTheme, type VzTheme } from "@/lib/theme";

/* ─── Shared nav model (HOME · CREATE · STUDIOS · PROJECTS · AI · MARKETPLACE) ─── */

const studioLinks = [
  {
    to: "/edit",
    label: "Video Studio",
    desc: "Multi-track editor & timeline",
    icon: MonitorPlay,
    color: "text-amber-400",
  },
  {
    to: "/photo-edit",
    label: "Photo Studio",
    desc: "Layers, curves & retouching",
    icon: Palette,
    color: "text-pink-400",
  },
  {
    to: "/animation",
    label: "Animation Studio",
    desc: "X-sheets, characters & camera",
    icon: Clapperboard,
    color: "text-gold",
  },
  {
    to: "/audio",
    label: "Audio Studio",
    desc: "Mixer, EQ & voice tools",
    icon: Music4,
    color: "text-teal",
  },
  {
    to: "/vz-animation-studio",
    label: "VZ Animation",
    desc: "Scene studio, timeline & AI tools",
    icon: Clapperboard,
    color: "text-violet-400",
  },
  {
    to: "/vz-batch4",
    label: "VZ Film & Render",
    desc: "Editing, render queue & pipeline",
    icon: Film,
    color: "text-cyan-300",
  },
  {
    to: "/vz-features",
    label: "VZ Feature Index",
    desc: "All 1,700 features by category",
    icon: Film,
    color: "text-fuchsia-300",
  },
  {
    to: "/vz-batch5",
    label: "VZ Team & QA",
    desc: "Editing, render queue & pipeline",
    icon: Film,
    color: "text-cyan-300",
  },
  {
    to: "/vz-studio",
    label: "VZ Studio",
    desc: "Rigging, drawing, modelling & UV",
    icon: Layers,
    color: "text-violet-400",
  },
] as const;

const createLinks = [
  { to: "/edit", label: "New Video", icon: Scissors },
  { to: "/ai-editor", label: "AI Edit", icon: Sparkles },
  { to: "/record", label: "Record", icon: Clapperboard },
  { to: "/present", label: "AI Present", icon: MonitorPlay },
  { to: "/templates", label: "Template", icon: Layers },
] as const;

/* ─── Desktop Sidebar ─── */

const sidebarItems = [
  { to: "/", label: "Home", icon: Home },
  { to: "/templates", label: "Create", icon: Plus },
  { to: "/studios", label: "Studios", icon: MonitorPlay, studio: true },
  { to: "/projects", label: "Projects", icon: FolderOpen },
  { to: "/ai-editor", label: "AI", icon: Sparkles },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const matchRoute = useMatchRoute();
  const isStudiosActive = !!matchRoute({ to: "/studios", fuzzy: true });
  const [studiosOpen, setStudiosOpen] = useState(false);
  const [theme, setThemeState] = useState<VzTheme>("dark");

  useEffect(() => {
    initTheme();
    setThemeState(getStoredTheme());
  }, []);

  const switchTheme = () => {
    setThemeState(toggleTheme());
  };

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-0">
        {/* Desktop sidebar */}
        <nav aria-label="Desktop navigation" className="desktop-sidebar hidden lg:flex">
          {/* Logo */}
          <div className="mb-3 flex flex-col items-center gap-0.5 px-2">
            <div className="grid size-10 place-items-center rounded-xl bg-gold font-display text-sm font-bold text-primary-foreground shadow-glow">
              V
            </div>
          </div>

          {/* Nav items */}
          <div className="flex w-full flex-col gap-1 px-2">
            {sidebarItems.map(({ to, label, icon: Icon, ...rest }) => {
              const isStudioItem = "studio" in rest;
              const isAI = to === "/ai-editor";
              const active =
                to === "/"
                  ? !!matchRoute({ to: "/" })
                  : isStudioItem
                    ? isStudiosActive
                    : !!matchRoute({ to, fuzzy: true });
              return (
                <Link
                  key={to}
                  to={to}
                  activeOptions={{ exact: to === "/" }}
                  className={`group relative flex flex-col items-center gap-0.5 rounded-xl px-2 py-2.5 text-[9px] font-semibold uppercase tracking-wide transition-all duration-150 hover:bg-surface hover:text-foreground active:bg-surface-raised w-full ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}
                  onMouseEnter={isStudioItem ? () => setStudiosOpen(true) : undefined}
                  onMouseLeave={isStudioItem ? () => setStudiosOpen(false) : undefined}
                  aria-expanded={isStudioItem ? studiosOpen : undefined}
                >
                  <Icon
                    className={`size-5 transition-transform duration-150 group-hover:scale-110 ${active ? "text-primary" : ""}`}
                    strokeWidth={1.8}
                    aria-hidden
                  />
                  <span className={active ? "text-primary" : ""}>{label}</span>
                </Link>
              );
            })}
          </div>

          {/* Studios flyout (desktop hover) */}
          {studiosOpen && (
            <div
              className="fixed left-[68px] top-16 z-50 w-64 rounded-2xl border border-border/40 bg-[oklch(0.12_0.01_265)] p-2 shadow-panel"
              onMouseEnter={() => setStudiosOpen(true)}
              onMouseLeave={() => setStudiosOpen(false)}
            >
              <p className="px-2 pb-1 pt-0.5 text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground/50">
                Studios
              </p>
              {studioLinks.map(({ to, label, desc, icon: Icon, color }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setStudiosOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-surface"
                >
                  <span className="grid size-8 place-items-center rounded-lg bg-surface-raised">
                    <Icon className={`size-4 ${color}`} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold">{label}</span>
                    <span className="block truncate text-[9px] text-muted-foreground">{desc}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}

          {/* Bottom items */}
          <div className="mt-auto flex w-full flex-col gap-1 px-2">
            <Link
              to="/premium"
              className="group flex flex-col items-center gap-0.5 rounded-xl px-2 py-2.5 text-[9px] font-semibold uppercase tracking-wide text-gold transition-all duration-150 hover:bg-surface w-full"
            >
              <Crown
                className="size-5 transition-transform duration-150 group-hover:scale-110"
                strokeWidth={1.8}
                aria-hidden
              />
              <span>Plans</span>
            </Link>{" "}
            <button
              type="button"
              onClick={switchTheme}
              className="group flex flex-col items-center gap-0.5 rounded-xl px-2 py-2.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground transition-all duration-150 hover:bg-surface hover:text-foreground w-full"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? (
                <Sun
                  className="size-5 transition-transform duration-150 group-hover:scale-110"
                  strokeWidth={1.8}
                  aria-hidden
                />
              ) : (
                <Moon
                  className="size-5 transition-transform duration-150 group-hover:scale-110"
                  strokeWidth={1.8}
                  aria-hidden
                />
              )}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
            <Link
              to="/settings"
              className="group flex flex-col items-center gap-0.5 rounded-xl px-2 py-2.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground transition-all duration-150 hover:bg-surface hover:text-foreground w-full"
            >
              <Settings
                className="size-5 transition-transform duration-150 group-hover:scale-110"
                strokeWidth={1.8}
                aria-hidden
              />
              <span>Settings</span>
            </Link>
          </div>
        </nav>

        {/* Main content area */}
        <div className="lg:ml-[68px]">
          <div className="mx-auto max-w-lg vz-ambient lg:max-w-none">{children}</div>
        </div>

        <CommandPaletteLauncher />

        {/* Global AI dock (hidden inside editor routes that have their own AI surfaces) */}
        <AICommandDock />

      {/* Mobile Bottom Nav */}
      <BottomNavMobile />
    </div>
  );
}

/* ─── Mobile Bottom Nav (compact + swipeable studios tray) ─── */

const mobileNavItems = [
  { to: "/", label: "Home", icon: Home },
  { to: "/templates", label: "Create", icon: Plus },
  { to: "/studios", label: "Studios", icon: MonitorPlay },
  { to: "/projects", label: "Projects", icon: FolderOpen },
  { to: "/ai-editor", label: "AI", icon: Sparkles },
] as const;

function BottomNavMobile() {
  return (
    <nav aria-label="Primary" className="glass-dark fixed inset-x-0 bottom-0 z-40 lg:hidden">
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-2 py-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+6px)]">
        {mobileNavItems.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <Link
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold tracking-wide text-muted-foreground transition-all duration-150 active:scale-95"
              activeProps={{ className: "!text-primary" }}
            >
              {({ isActive }) => (
                <>
                  <div className="relative">
                    <Icon
                      className={`size-5 transition-colors duration-150 ${isActive ? "text-primary" : ""}`}
                      strokeWidth={1.8}
                      aria-hidden
                    />
                    {isActive && (
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 size-1 rounded-full bg-primary" />
                    )}
                  </div>
                  <span className={isActive ? "text-primary" : ""}>{label}</span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ─── Screen Header ─── */

export function ScreenHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-3 px-4 pt-6 pb-4 safe-top">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function FreeBadge({ children = "FREE" }: { children?: ReactNode }) {
  return <span className="vz-badge-free">{children}</span>;
}
