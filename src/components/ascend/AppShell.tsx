import type { ReactNode } from "react";
import { AscendBottomNav } from "./BottomNav";

export function AscendAppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen pb-24">
      <div className="mx-auto max-w-lg">{children}</div>
      <AscendBottomNav />
    </div>
  );
}

export function AscendScreenHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-3 px-4 pt-6 pb-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle ? (
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </header>
  );
}
