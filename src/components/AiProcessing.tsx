import { Cpu } from "lucide-react";

/** Clear on-device indicator shown whenever AI processing is running. */
export function AiProcessing({ label, progress }: { label: string; progress: number }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-teal/30 bg-teal/10 p-3"
    >
      <div className="flex items-center gap-2 text-sm font-medium text-teal">
        <Cpu className="size-4 animate-pulse" aria-hidden />
        AI processing · {label}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-ai transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Your media stays private on your device. Nothing is sold or shared.
      </p>
    </div>
  );
}
