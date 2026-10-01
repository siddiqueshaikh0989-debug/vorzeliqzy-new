import { Crown, Sparkles, Gem } from "lucide-react";
import type { Tier } from "@/lib/entitlements";

const TIER_CONFIG: Record<Tier, { label: string; icon: typeof Crown; colors: string }> = {
  free: {
    label: "FREE",
    icon: Gem,
    colors: "bg-muted/50 text-muted-foreground border-border/50",
  },
  premium: {
    label: "PREMIUM",
    icon: Crown,
    colors: "bg-gold/15 text-gold border-gold/30",
  },
  premium_plus: {
    label: "PREMIUM+",
    icon: Sparkles,
    colors: "bg-gradient-to-r from-gold/20 to-purple/20 text-gold border-gold/40",
  },
};

export function PlanBadge({ tier, size = "sm" }: { tier: Tier; size?: "xs" | "sm" | "md" }) {
  const config = TIER_CONFIG[tier];
  const Icon = config.icon;

  const sizeClasses = {
    xs: "text-[7px] px-1 py-px gap-0.5",
    sm: "text-[9px] px-1.5 py-0.5 gap-1",
    md: "text-[10px] px-2 py-1 gap-1",
  };

  const iconSizes = { xs: "size-2", sm: "size-2.5", md: "size-3" };

  return (
    <span className={`inline-flex items-center rounded-full border font-bold tracking-wider uppercase ${config.colors} ${sizeClasses[size]}`}>
      <Icon className={iconSizes[size]} />
      {config.label}
    </span>
  );
}
