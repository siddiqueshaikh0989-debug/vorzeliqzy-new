import { Link } from "@tanstack/react-router";
import { Home, Scissors, Sparkles, Music4, MoreHorizontal } from "lucide-react";

const items = [
  { to: "/", label: "Home", icon: Home },
  { to: "/edit", label: "Edit", icon: Scissors },
  { to: "/ai-editor", label: "AI", icon: Sparkles },
  { to: "/audio", label: "Audio", icon: Music4 },
  { to: "/more", label: "More", icon: MoreHorizontal },
] as const;

export function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="glass-dark fixed inset-x-0 bottom-0 z-40 border-t border-border/50 pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-2 py-1.5">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <Link
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold tracking-wide text-muted-foreground transition-all duration-150 active:bg-secondary"
              activeProps={{ className: "text-primary" }}
            >
              <Icon className="size-5" strokeWidth={1.8} aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
