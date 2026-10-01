import { useMemo, useState } from "react";
import { X, Search as SearchIcon, Check } from "lucide-react";

type Sticker = {
  id: string;
  name: string;
  tags: string[];
  render: (props: { className?: string }) => React.ReactNode;
};

const g = (id: string, from: string, to: string) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stopColor={from} />
    <stop offset="100%" stopColor={to} />
  </linearGradient>
);

/** Original vector stickers drawn in-house — no third-party artwork. */
const stickers: Sticker[] = [
  {
    id: "flame-burst",
    name: "Flame Burst",
    tags: ["gaming", "hype", "fire"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-flame", "#ffb020", "#ff2f6d")}</defs>
        <path
          d="M32 4c6 10 16 14 16 27a16 16 0 1 1-32 0C16 20 26 16 32 4Z"
          fill="url(#sg-flame)"
        />
        <path d="M32 24c3 5 7 7 7 13a7 7 0 1 1-14 0c0-6 4-8 7-13Z" fill="#fff4d6" />
      </svg>
    ),
  },
  {
    id: "combo-bolt",
    name: "Combo Bolt",
    tags: ["gaming", "energy", "fast"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-bolt", "#7cf6ff", "#3b6bff")}</defs>
        <path d="M36 3 14 36h13l-5 25 26-36H34l4-22Z" fill="url(#sg-bolt)" />
      </svg>
    ),
  },
  {
    id: "meme-shock",
    name: "Shock Face",
    tags: ["meme", "funny", "reaction"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-shock", "#ffe066", "#ff9a3c")}</defs>
        <circle cx="32" cy="32" r="26" fill="url(#sg-shock)" />
        <ellipse cx="23" cy="26" rx="5" ry="7" fill="#241a12" />
        <ellipse cx="41" cy="26" rx="5" ry="7" fill="#241a12" />
        <ellipse cx="32" cy="45" rx="9" ry="7" fill="#241a12" />
      </svg>
    ),
  },
  {
    id: "sub-badge",
    name: "Sub Badge",
    tags: ["youtube", "shorts", "cta"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-sub", "#ff4d4d", "#b1003e")}</defs>
        <rect x="6" y="16" width="52" height="32" rx="10" fill="url(#sg-sub)" />
        <path d="M27 25l14 7-14 7V25Z" fill="#fff" />
      </svg>
    ),
  },
  {
    id: "heart-pulse",
    name: "Heart Pulse",
    tags: ["reels", "love", "tiktok"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-heart", "#ff7ac6", "#ff2d6f")}</defs>
        <path
          d="M32 54S8 39 8 24a13 13 0 0 1 24-6 13 13 0 0 1 24 6c0 15-24 30-24 30Z"
          fill="url(#sg-heart)"
        />
        <path d="M16 30h9l4-7 5 13 4-6h10" stroke="#fff" strokeWidth="3" fill="none" />
      </svg>
    ),
  },
  {
    id: "star-pop",
    name: "Star Pop",
    tags: ["cinematic", "sparkle", "travel"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-star", "#fff3a6", "#ffb703")}</defs>
        <path
          d="M32 5l8 17 19 3-14 13 4 19-17-9-17 9 4-19L5 25l19-3 8-17Z"
          fill="url(#sg-star)"
        />
      </svg>
    ),
  },
  {
    id: "speed-lines",
    name: "Speed Lines",
    tags: ["sports", "fast", "gaming"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-speed", "#9dff6e", "#0ea5a5")}</defs>
        <g fill="url(#sg-speed)">
          <rect x="6" y="16" width="46" height="6" rx="3" />
          <rect x="14" y="29" width="44" height="6" rx="3" />
          <rect x="4" y="42" width="38" height="6" rx="3" />
        </g>
      </svg>
    ),
  },
  {
    id: "trophy",
    name: "Trophy",
    tags: ["sports", "win", "motivational"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-cup", "#ffd166", "#f0872b")}</defs>
        <path d="M18 10h28v14a14 14 0 0 1-28 0V10Z" fill="url(#sg-cup)" />
        <path d="M28 38h8v8h-8z" fill="#c96a12" />
        <rect x="20" y="46" width="24" height="7" rx="3.5" fill="url(#sg-cup)" />
        <path d="M18 14H10v5a9 9 0 0 0 8 8M46 14h8v5a9 9 0 0 1-8 8" stroke="#f0872b" strokeWidth="3" fill="none" />
      </svg>
    ),
  },
  {
    id: "pin-globe",
    name: "Travel Pin",
    tags: ["travel", "map", "vlog"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-pin", "#6ee7ff", "#3b82f6")}</defs>
        <path d="M32 4c11 0 20 9 20 20 0 15-20 36-20 36S12 39 12 24C12 13 21 4 32 4Z" fill="url(#sg-pin)" />
        <circle cx="32" cy="24" r="8" fill="#04121f" />
      </svg>
    ),
  },
  {
    id: "cloud-boom",
    name: "Boom Cloud",
    tags: ["meme", "comic", "impact"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-boom", "#ffffff", "#ffd6f2")}</defs>
        <path
          d="M32 6l6 8 10-4-1 11 11 3-8 8 8 8-11 3 1 11-10-4-6 8-6-8-10 4 1-11-11-3 8-8-8-8 11-3-1-11 10 4 6-8Z"
          fill="url(#sg-boom)"
        />
        <text x="32" y="38" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ff2d6f">
          BOOM
        </text>
      </svg>
    ),
  },
  {
    id: "wave-tag",
    name: "Wave Tag",
    tags: ["reels", "music", "beat"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-wave", "#a78bfa", "#22d3ee")}</defs>
        <rect x="4" y="18" width="56" height="28" rx="14" fill="url(#sg-wave)" />
        <g stroke="#0b1020" strokeWidth="3" strokeLinecap="round">
          <path d="M16 32v0M16 27v10M24 23v18M32 26v12M40 21v22M48 27v10" />
        </g>
      </svg>
    ),
  },
  {
    id: "arrow-swipe",
    name: "Swipe Arrow",
    tags: ["cta", "shorts", "tiktok"],
    render: ({ className }) => (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <defs>{g("sg-arrow", "#fef08a", "#f97316")}</defs>
        <path d="M8 26h30V14l18 18-18 18V38H8V26Z" fill="url(#sg-arrow)" />
      </svg>
    ),
  },
];

const emojiPacks: { name: string; items: string[] }[] = [
  {
    name: "Reactions",
    items: ["😂", "😱", "🤯", "😍", "😎", "🥲", "🤔", "😤", "🫡", "🤫", "🥳", "😴"],
  },
  { name: "Hype", items: ["🔥", "⚡", "💥", "✨", "🚀", "💯", "🏆", "👑", "🎯", "🧨", "🪩", "🥇"] },
  { name: "Creator", items: ["🎬", "🎧", "🎤", "📸", "🎮", "🕹️", "💡", "📈", "🔔", "❤️", "👀", "🖤"] },
  { name: "Travel", items: ["🌍", "✈️", "🏝️", "🗺️", "🌄", "🏔️", "🚐", "🌊", "🌴", "📍", "🎒", "🌇"] },
];

export function StickerPicker({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (label: string) => void;
}) {
  const [tab, setTab] = useState<"stickers" | "emoji">("stickers");
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stickers;
    return stickers.filter(
      (s) => s.name.toLowerCase().includes(q) || s.tags.some((t) => t.includes(q)),
    );
  }, [query]);

  if (!open) return null;

  const add = (label: string) => {
    onAdd(label);
    setAdded(label);
    window.setTimeout(() => setAdded(null), 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end" role="dialog" aria-label="Emoji and stickers">
      <button
        type="button"
        aria-label="Close sticker picker"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <div className="relative max-h-[82vh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-surface pb-6 shadow-2xl">
        <div className="sticky top-0 z-10 bg-surface/95 px-4 pt-3 pb-2 backdrop-blur">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold">Emoji &amp; Stickers</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="rounded-lg bg-surface-raised p-1.5 text-muted-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            {(["stickers", "emoji"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                aria-pressed={tab === t}
                className={
                  tab === t
                    ? "rounded-full bg-secondary px-3.5 py-1.5 text-xs font-semibold capitalize"
                    : "rounded-full px-3.5 py-1.5 text-xs font-medium capitalize text-muted-foreground"
                }
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "stickers" && (
            <label className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-surface-raised px-3 py-2">
              <SearchIcon className="size-4 text-muted-foreground" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stickers — fire, meme, travel…"
                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
            </label>
          )}
        </div>

        {tab === "stickers" ? (
          <ul className="grid grid-cols-3 gap-2 px-4 pt-2">
            {filtered.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => add(s.name)}
                  className="group flex w-full flex-col items-center gap-1.5 rounded-2xl border border-border bg-surface-raised p-3 active:scale-95 transition"
                >
                  <span className="grid size-14 place-items-center drop-shadow-[0_6px_18px_rgba(255,120,40,0.25)]">
                    {s.render({ className: "size-14" })}
                  </span>
                  <span className="text-[10px] leading-tight text-muted-foreground">{s.name}</span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="col-span-3 py-8 text-center text-xs text-muted-foreground">
                No stickers match “{query}”.
              </li>
            )}
          </ul>
        ) : (
          <div className="px-4 pt-2">
            {emojiPacks.map((pack) => (
              <section key={pack.name} className="mb-4">
                <h3 className="mb-2 text-[11px] font-semibold text-muted-foreground">
                  {pack.name}
                </h3>
                <ul className="grid grid-cols-6 gap-2">
                  {pack.items.map((e) => (
                    <li key={e}>
                      <button
                        type="button"
                        onClick={() => add(e)}
                        aria-label={`Add ${e}`}
                        className="grid aspect-square w-full place-items-center rounded-xl border border-border bg-surface-raised text-2xl active:scale-95 transition"
                      >
                        {e}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        <p className="px-4 pt-1 text-[10px] text-muted-foreground">
          All stickers are original Vorzeliqzy artwork — free, no watermark. Tap to drop on the
          timeline, then drag on the preview to place it.
        </p>

        {added && (
          <div className="pointer-events-none fixed bottom-24 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-3 py-1.5 text-[11px] font-semibold text-background shadow-lg">
            <Check className="mr-1 inline size-3" aria-hidden />
            {added} added
          </div>
        )}
      </div>
    </div>
  );
}
