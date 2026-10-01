import { Star, Replace } from "lucide-react";
import { Sheet } from "./Sheet";
import {
  formatBytes,
  formatDate,
  formatDuration,
  MEDIA_KIND_LABEL,
  type MediaItem,
} from "@/lib/media-library";

/** Compact metadata panel for a selected media item. */
export function MediaInfoSheet({
  item,
  onClose,
  favorite,
  onToggleFavorite,
  onReplace,
}: {
  item: MediaItem | null;
  onClose: () => void;
  favorite: boolean;
  onToggleFavorite: () => void;
  onReplace?: () => void;
}) {
  if (!item) return null;

  const rows: [string, string][] = [
    ["Type", MEDIA_KIND_LABEL[item.kind]],
    ["Format", item.format],
    ["Resolution", item.width && item.height ? `${item.width} × ${item.height}` : "—"],
    ["Frame rate", item.fps ? `${item.fps} fps` : "—"],
    ["Duration", formatDuration(item.durationSec)],
    ["File size", formatBytes(item.bytes)],
    ["Audio", item.hasAudio ? "Available" : "No audio track"],
    ["Created", formatDate(item.createdAt)],
  ];

  return (
    <Sheet
      open
      onClose={onClose}
      title={item.name}
      subtitle="Media information"
      labelledBy="media-info-title"
    >
      {item.thumb ? (
        <img
          src={item.thumb}
          alt={`Preview of ${item.name}`}
          loading="lazy"
          className="mb-4 h-40 w-full rounded-xl border border-border object-cover"
        />
      ) : null}

      <dl className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-raised">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-3 py-2.5">
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="min-w-0 truncate text-right text-xs font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onToggleFavorite}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3 text-xs font-semibold"
        >
          <Star className={favorite ? "size-4 fill-current text-primary" : "size-4"} aria-hidden />
          {favorite ? "Favorited" : "Favorite"}
        </button>
        {onReplace ? (
          <button
            type="button"
            onClick={onReplace}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-raised px-3 text-xs font-semibold"
          >
            <Replace className="size-4" aria-hidden /> Replace media
          </button>
        ) : null}
      </div>
    </Sheet>
  );
}
