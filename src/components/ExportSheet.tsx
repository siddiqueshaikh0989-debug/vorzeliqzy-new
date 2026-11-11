import { useState } from "react";
import { X, Download, Share2, Film, Sparkles } from "lucide-react";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";
import type { Tier } from "@/lib/entitlements";

const resolutions: { label: string; tier: Tier; detail: string }[] = [
  { label: "720p", tier: "free", detail: "Fast, light export with no watermark." },
  { label: "1080p", tier: "free", detail: "Full HD export with no watermark." },
  { label: "2K", tier: "premium", detail: "Sharper 2K delivery at up to 60fps." },
  { label: "4K", tier: "premium_plus", detail: "Maximum quality 4K export with smart codec pick." },
];
const fps = ["24", "30", "60"] as const;
const codecs = ["Smart (auto)", "H.264", "HEVC", "AV1"] as const;
const targets = ["TikTok", "Reels", "Shorts", "WhatsApp", "Gallery"] as const;

export function ExportSheet({
  open,
  onClose,
  initialResolution,
}: {
  open: boolean;
  onClose: () => void;
  initialResolution?: string;
}) {
  const [res, setRes] = useState<string>(initialResolution?.toLowerCase() ?? "1080p");
  const [rate, setRate] = useState<string>("30");
  const [codec, setCodec] = useState<string>("Smart (auto)");
  const [target, setTarget] = useState<string>("TikTok");
  const [gif, setGif] = useState(false);
  const { gate, sheet } = usePremiumGate();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close export" className="absolute inset-0" onClick={onClose} />
      <div className="glass-panel relative mx-auto w-full max-w-lg rounded-t-2xl border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Export settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg bg-surface p-1.5 text-muted-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="mt-3">
          <p className="text-[10px] tracking-wide text-muted-foreground uppercase">Resolution</p>
          <div className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto">
            {resolutions.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => {
                  if (!gate(r.tier, { name: `${r.label} export`, detail: r.detail })) return;
                  setRes(r.label);
                }}
                aria-pressed={res === r.label}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] ${
                  res === r.label
                    ? "border border-primary bg-primary/15 font-semibold text-primary"
                    : "border border-border bg-surface-raised text-muted-foreground"
                }`}
              >
                {r.label}
                {r.tier === "free" ? null : <PlanBadge tier={r.tier} size="xs" />}
              </button>
            ))}
          </div>
        </div>
        <Group label="Frame rate (fps)" items={fps} value={rate} onChange={setRate} />
        <Group label="Smart codec" items={codecs} value={codec} onChange={setCodec} />
        <Group label="Share pipeline" items={targets} value={target} onChange={setTarget} />

        <label className="mt-3 flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5">
          <span className="flex items-center gap-2 text-xs font-medium">
            <Film className="size-4 text-teal" aria-hidden /> Also export looping GIF
          </span>
          <input
            type="checkbox"
            checked={gif}
            onChange={(e) => setGif(e.target.checked)}
            className="size-4 accent-primary"
          />
        </label>

        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-lime" aria-hidden />
          No watermark on any export, including 4K. Files render on-device and stay private.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface py-3 text-sm font-semibold"
          >
            <Share2 className="size-4" aria-hidden /> Share to {target}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-forge inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground shadow-forge"
          >
            <Download className="size-4" aria-hidden /> Export {res} {rate}
          </button>
        </div>
      </div>
      {sheet}
    </div>
  );
}

function Group({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="mt-3">
      <p className="text-[10px] tracking-wide text-muted-foreground uppercase">{label}</p>
      <div className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto">
        {items.map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => onChange(i)}
            aria-pressed={value === i}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] ${
              value === i
                ? "border border-primary bg-primary/15 font-semibold text-primary"
                : "border border-border bg-surface-raised text-muted-foreground"
            }`}
          >
            {i}
          </button>
        ))}
      </div>
    </div>
  );
}
