/**
 * Workspace UI primitives
 * ──────────────────────
 * Small, reusable controls shared by the rebuilt editor workspace
 * (top bar, tool dock, stage, inspector, timeline dock).
 *
 * Every primitive is controlled and stateless so callers decide what a click
 * actually does — no decorative buttons live here.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";

/* ─────────────────────────── Buttons ─────────────────────────── */

export function IconButton({
  icon,
  label,
  onClick,
  active = false,
  disabled = false,
  tone = "default",
  className = "",
}: {
  icon: ReactNode;
  label: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  tone?: "default" | "primary" | "danger";
  className?: string;
}) {
  const base =
    "inline-flex items-center justify-center rounded-md transition-colors active:scale-[0.97] disabled:opacity-35 disabled:pointer-events-none";
  const color = active
    ? tone === "danger"
      ? "bg-red-500/20 text-red-300"
      : "bg-primary/20 text-primary"
    : tone === "danger"
      ? "text-white/55 hover:bg-red-500/15 hover:text-red-300"
      : "text-white/55 hover:bg-white/[0.07] hover:text-white/90";
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`${base} ${color} size-7 ${className}`}
    >
      {icon}
    </button>
  );
}

export function TextButton({
  children,
  onClick,
  active = false,
  disabled = false,
  tone = "default",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  tone?: "default" | "primary" | "danger";
  className?: string;
}) {
  const color = active
    ? "bg-primary/18 text-primary border-primary/40"
    : tone === "danger"
      ? "border-white/10 text-white/65 hover:border-red-400/40 hover:text-red-300"
      : "border-white/10 text-white/65 hover:border-white/25 hover:text-white";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors active:scale-[0.98] disabled:opacity-35 disabled:pointer-events-none ${color} ${className}`}
    >
      {children}
    </button>
  );
}

/* ─────────────────────────── Slider row ─────────────────────────── */

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  disabled = false,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
  format?: (value: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className={`block ${disabled ? "opacity-40" : ""}`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-medium text-white/55">{label}</span>
        <span className="text-[10px] tabular-nums text-white/80">
          {format ? format(value) : `${Math.round(value * 10) / 10}${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="vz-slider w-full"
        style={{ ["--vz-pct" as string]: `${Math.max(0, Math.min(100, pct))}%` }}
        aria-label={label}
      />
    </label>
  );
}

/* ─────────────────────────── Number field ─────────────────────────── */

export function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min,
  max,
  unit = "",
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  disabled?: boolean;
}) {
  return (
    <label className={`block ${disabled ? "opacity-40" : ""}`}>
      <span className="text-[10px] font-medium text-white/55">{label}</span>
      <div className="mt-1 flex items-center rounded-md border border-white/10 bg-black/30 focus-within:border-primary/50">
        <input
          type="number"
          value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full bg-transparent px-1.5 py-1 text-[11px] tabular-nums text-white/85 outline-none"
          aria-label={label}
        />
        {unit && <span className="pr-1.5 text-[9px] text-white/35">{unit}</span>}
      </div>
    </label>
  );
}

/* ─────────────────────────── Segmented ─────────────────────────── */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = "",
}: {
  options: { value: T; label: string; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-black/25 p-0.5 ${className}`}
      role="group"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title ?? o.label}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
            value === o.value
              ? "bg-primary/25 text-primary"
              : "text-white/45 hover:text-white/80"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ─────────────────────────── Panel section ─────────────────────────── */

export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="border-b border-white/[0.06] px-3 py-2.5 last:border-b-0">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/35">
          {title}
        </h3>
        {action}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

/* ─────────────────────────── Reset chip ─────────────────────────── */

export function ResetChip({ onClick, title = "Reset" }: { onClick: () => void; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[9px] font-medium text-white/35 hover:bg-white/[0.06] hover:text-white/75"
    >
      <RotateCcw className="size-2.5" />
      Reset
    </button>
  );
}

/* ─────────────────────────── Dropdown menu ─────────────────────────── */

export type MenuItem =
  | { kind: "item"; label: string; shortcut?: string; onSelect?: () => void; disabled?: boolean }
  | { kind: "sep" }
  | { kind: "header"; label: string };

export function MenuDropdown({
  label,
  items,
  align = "left",
}: {
  label: string;
  items: MenuItem[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => (open === undefined ? v : !v))}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex items-center gap-0.5 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
          open ? "bg-white/[0.08] text-white" : "text-white/60 hover:bg-white/[0.06] hover:text-white/90"
        }`}
      >
        {label}
        <ChevronDown className="size-3 opacity-50" />
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute z-50 mt-1 min-w-[196px] overflow-hidden rounded-lg border border-white/10 bg-[oklch(0.17_0.022_275)] py-1 shadow-2xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {items.map((item, i) => {
            if (item.kind === "sep")
              return <div key={`sep-${i}`} className="my-1 h-px bg-white/[0.07]" />;
            if (item.kind === "header")
              return (
                <div
                  key={`h-${i}`}
                  className="px-2.5 pt-1.5 pb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white/30"
                >
                  {item.label}
                </div>
              );
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect?.();
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-6 px-2.5 py-1.5 text-left text-[11px] text-white/75 hover:bg-primary/15 hover:text-white disabled:opacity-30 disabled:pointer-events-none"
              >
                <span>{item.label}</span>
                {item.shortcut && (
                  <span className="text-[9px] tabular-nums text-white/30">{item.shortcut}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
