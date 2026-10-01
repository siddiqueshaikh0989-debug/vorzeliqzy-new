import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string | undefined;
  children: React.ReactNode;
  height?: string;
}

export function BottomSheet({ open, onClose, title, subtitle, children, height = "70vh" }: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const startY = useRef(0);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);

  if (!open) return null;

  const handleTouchStart = (e: React.TouchEvent) => { startY.current = e.touches[0]!.clientY; };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const diff = e.changedTouches[0]!.clientY - startY.current;
    if (diff > 80) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet — mobile bottom, desktop center */}
      <div
        ref={sheetRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full max-w-lg bg-[oklch(0.09_0.01_265)] border-t border-border/40 rounded-t-2xl lg:rounded-2xl shadow-[0_-8px_40px_-12px_rgba(0,0,0,0.6)] overflow-hidden animate-fade-up"
        style={{ maxHeight: height }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-2 lg:hidden">
          <div className="w-10 h-1 rounded-full bg-border/40" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/30 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-foreground/90 font-display">{title}</h3>
            {subtitle && <p className="text-[10px] text-muted-foreground/50 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[oklch(0.13_0.01_265)] border border-border/20 p-2 text-muted-foreground hover:text-foreground hover:bg-[oklch(0.16_0.01_265)] active:scale-90 transition-all"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto overscroll-contain" style={{ maxHeight: `calc(${height} - 100px)` }}>
          {children}
        </div>
      </div>
    </div>
  );
}
