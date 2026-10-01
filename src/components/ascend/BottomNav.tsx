import { Link } from "@tanstack/react-router";
import {
  Home,
  Scan,
  Compass,
  Trophy,
  TrendingUp,
  Sparkles,
  User,
} from "lucide-react";

const items = [
  { to: "/ascend" as const, label: "Home", icon: Home, exact: true },
  { to: "/ascend/face-scan" as const, label: "Scan", icon: Scan, exact: true },
  { to: "/ascend/discover" as const, label: "Discover", icon: Compass, exact: true },
  { to: "/ascend/challenges" as const, label: "Challenges", icon: Trophy, exact: true },
  { to: "/ascend/progress" as const, label: "Progress", icon: TrendingUp, exact: true },
  { to: "/ascend/ai-coach" as const, label: "Coach", icon: Sparkles, exact: true },
  { to: "/ascend/profile" as const, label: "Profile", icon: User, exact: true },
];

export function AscendBottomNav() {
  return (
    <nav
      aria-label="Ascend Navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#1a1a2e]/80 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-1 py-1.5">
        {items.map(({ to, label, icon: Icon, exact }) => (
          <li key={to} className="flex-1">
            <Link
              to={to}
              activeOptions={{ exact }}
              className="flex flex-col items-center gap-1 rounded-xl px-0.5 py-2 text-[10px] font-medium text-white/40 transition-colors active:bg-white/10"
              activeProps={{ className: "!text-[#c9a84c]" }}
            >
              <Icon className="size-5" strokeWidth={2} aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
