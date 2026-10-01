import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Star,
  Info,
  Copy,
  Trash2,
  ArrowDownUp,
  Film,
  Image as ImageIcon,
  Music4,
  Mic,
  MonitorSmartphone,
  Clock,
  ShieldAlert,
  Replace,
  ScanSearch,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { MediaInfoSheet } from "@/components/MediaInfoSheet";
import { Sheet } from "@/components/Sheet";
import { usePersistedState } from "@/lib/persist";
import { useActivity } from "@/lib/activity";
import { useWorkspace } from "@/lib/workspace";
import { onAppEvent } from "@/lib/app-events";
import {
  findDuplicateGroups,
  formatBytes,
  formatDuration,
  projectMedia,
  type MediaItem,
  type MediaKind,
} from "@/lib/media-library";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "Smart Media Library — Organise Project Assets | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Search, sort, favorite and inspect every clip, photo, voice take and screen recording in your Vorzeliqzy project, and review duplicate media before removing anything.",
      },
      { property: "og:title", content: "Vorzeliqzy smart media library" },
      {
        property: "og:description",
        content: "Fast media organisation with duplicate detection, metadata and quick preview.",
      },
    ],
  }),
  component: LibraryScreen,
});

type TabKey = MediaKind | "recent" | "favorites";

const TABS: { key: TabKey; label: string; icon: typeof Film }[] = [
  { key: "video", label: "Videos", icon: Film },
  { key: "photo", label: "Photos", icon: ImageIcon },
  { key: "audio", label: "Audio", icon: Music4 },
  { key: "voice", label: "Voice", icon: Mic },
  { key: "screen", label: "Screen", icon: MonitorSmartphone },
  { key: "recent", label: "Recent", icon: Clock },
  { key: "favorites", label: "Favorites", icon: Star },
];

const SORTS = ["Newest", "Oldest", "Name", "Largest", "Longest"] as const;

function LibraryScreen() {
  const { enqueue, notify } = useActivity();
  const { buzz } = useWorkspace();
  const [tab, setTab] = useState<TabKey>("video");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]>("Newest");
  const [withAudioOnly, setWithAudioOnly] = useState(false);
  const [favorites, setFavorites] = usePersistedState<string[]>("vz.media.favorites", []);
  const [recent, setRecent] = usePersistedState<string[]>("vz.media.recent", ["m1", "m10"]);
  const [removed, setRemoved] = usePersistedState<string[]>("vz.media.removed", []);
  const [info, setInfo] = useState<MediaItem | null>(null);
  const [dupesOpen, setDupesOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<MediaItem | null>(null);
  const [replaceFor, setReplaceFor] = useState<MediaItem | null>(null);
  const [replaced, setReplaced] = usePersistedState<Record<string, string>>("vz.media.replaced", {});
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => onAppEvent("library:search", () => searchRef.current?.focus()), []);

  const items = useMemo(
    () => projectMedia.filter((m) => !removed.includes(m.id)),
    [removed],
  );

  const visible = useMemo(() => {
    let list = items;
    if (tab === "favorites") list = list.filter((m) => favorites.includes(m.id));
    else if (tab === "recent") list = list.filter((m) => recent.includes(m.id));
    else list = list.filter((m) => m.kind === tab);

    if (withAudioOnly) list = list.filter((m) => m.hasAudio);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((m) => m.name.toLowerCase().includes(q));

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sort) {
        case "Oldest":
          return a.createdAt.localeCompare(b.createdAt);
        case "Name":
          return a.name.localeCompare(b.name);
        case "Largest":
          return b.bytes - a.bytes;
        case "Longest":
          return (b.durationSec ?? 0) - (a.durationSec ?? 0);
        default:
          return b.createdAt.localeCompare(a.createdAt);
      }
    });
    return sorted;
  }, [items, tab, favorites, recent, withAudioOnly, query, sort]);

  const duplicateGroups = useMemo(() => findDuplicateGroups(items), [items]);
  const duplicateCount = duplicateGroups.reduce((n, g) => n + g.length - 1, 0);

  const toggleFavorite = (id: string) => {
    buzz(8);
    setFavorites((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [id, ...prev]));
  };

  const markUsed = (id: string) =>
    setRecent((prev) => [id, ...prev.filter((r) => r !== id)].slice(0, 12));

  const scanDuplicates = () => {
    enqueue({
      label: "Duplicate media scan",
      detail: `${items.length} files`,
      run: async (report) => {
        for (let i = 0; i < items.length; i += 1) {
          report(Math.round(((i + 1) / items.length) * 100));
          await new Promise((r) => setTimeout(r, 25));
        }
        const groups = findDuplicateGroups(items);
        const dupes = groups.reduce((n, g) => n + g.length - 1, 0);
        return dupes === 0 ? "No duplicates found" : `${dupes} duplicate file(s) found`;
      },
    });
    setDupesOpen(true);
  };

  return (
    <AppShell>
      <ScreenHeader
        title="Media library"
        subtitle={`${items.length} assets on this device`}
        action={
          <Link
            to="/activity"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold"
          >
            <ScanSearch className="size-4" aria-hidden /> Queue
          </Link>
        }
      />

      <div className="px-4">
        <label className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">Search media</span>
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search media by name…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={
              tab === key
                ? "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-secondary px-3 py-2 text-xs font-semibold"
                : "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-muted-foreground"
            }
          >
            <Icon className="size-3.5" aria-hidden /> {label}
          </button>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 px-4">
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px] text-muted-foreground">
          <ArrowDownUp className="size-3.5" aria-hidden />
          <span className="sr-only">Sort media</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as (typeof SORTS)[number])}
            className="bg-transparent text-[11px] outline-none"
          >
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setWithAudioOnly((v) => !v)}
          aria-pressed={withAudioOnly}
          className={
            withAudioOnly
              ? "rounded-lg border border-primary bg-primary/15 px-2.5 py-2 text-[11px] font-semibold text-primary"
              : "rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px] text-muted-foreground"
          }
        >
          Has audio
        </button>
        <button
          type="button"
          onClick={scanDuplicates}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-2 text-[11px] font-semibold"
        >
          <Copy className="size-3.5" aria-hidden /> Duplicates
          {duplicateCount > 0 ? (
            <span className="rounded-full bg-primary/20 px-1.5 text-[10px] text-primary">
              {duplicateCount}
            </span>
          ) : null}
        </button>
      </div>

      <ul className="mt-4 space-y-2 px-4">
        {visible.map((m) => (
          <li key={m.id} className="flex gap-3 rounded-2xl border border-border bg-surface p-2.5">
            {m.thumb ? (
              <img
                src={m.thumb}
                alt={`Preview of ${m.name}`}
                loading="lazy"
                className="size-16 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <span className="grid size-16 shrink-0 place-items-center rounded-lg bg-surface-raised text-muted-foreground">
                <Music4 className="size-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{m.name}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {formatDuration(m.durationSec)} · {formatBytes(m.bytes)} · {m.format}
              </p>
              {replaced[m.id] ? (
                <p className="mt-0.5 text-[11px] text-teal">Source replaced with {replaced[m.id]}</p>
              ) : null}
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    markUsed(m.id);
                    setInfo(m);
                  }}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-surface-raised px-2.5 text-[11px] font-medium"
                >
                  <Info className="size-3.5" aria-hidden /> Info
                </button>
                <button
                  type="button"
                  onClick={() => setReplaceFor(m)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-surface-raised px-2.5 text-[11px] font-medium"
                >
                  <Replace className="size-3.5" aria-hidden /> Replace
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(m.id)}
                  aria-label={
                    favorites.includes(m.id)
                      ? `Remove ${m.name} from favorites`
                      : `Add ${m.name} to favorites`
                  }
                  aria-pressed={favorites.includes(m.id)}
                  className="ml-auto grid size-11 place-items-center rounded-lg bg-surface-raised"
                >
                  <Star
                    className={
                      favorites.includes(m.id)
                        ? "size-4 fill-current text-primary"
                        : "size-4 text-muted-foreground"
                    }
                    aria-hidden
                  />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {visible.length === 0 ? (
        <p className="px-4 py-12 text-center text-sm text-muted-foreground">
          Nothing here yet. Try another category or clear the search.
        </p>
      ) : null}

      <p className="px-4 pt-6 text-[11px] leading-relaxed text-muted-foreground">
        Your media stays on this device. Vorzeliqzy never deletes files without your confirmation.
      </p>

      <MediaInfoSheet
        item={info}
        onClose={() => setInfo(null)}
        favorite={info ? favorites.includes(info.id) : false}
        onToggleFavorite={() => info && toggleFavorite(info.id)}
        onReplace={() => {
          setReplaceFor(info);
          setInfo(null);
        }}
      />

      <Sheet
        open={dupesOpen}
        onClose={() => setDupesOpen(false)}
        title="Duplicate media"
        subtitle={
          duplicateCount === 0
            ? "No duplicates detected"
            : `${duplicateCount} duplicate file(s) across ${duplicateGroups.length} group(s)`
        }
        labelledBy="dupes-title"
      >
        {duplicateGroups.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            Every file in this project looks unique.
          </p>
        ) : (
          <ul className="space-y-4">
            {duplicateGroups.map((group) => (
              <li key={group[0]!.id} className="rounded-2xl border border-border bg-surface-raised p-3">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  {group.length} similar files · keep the one you want
                </p>
                <ul className="mt-2 space-y-2">
                  {group.map((m, index) => (
                    <li key={m.id} className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{m.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatBytes(m.bytes)} · {formatDuration(m.durationSec)} ·{" "}
                          {m.width && m.height ? `${m.width}×${m.height}` : m.format}
                          {index === 0 ? " · oldest" : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(m)}
                        aria-label={`Delete ${m.name}`}
                        className="grid size-11 place-items-center rounded-lg bg-destructive/15 text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-border p-3 text-[11px] text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          Vorzeliqzy never removes duplicates automatically. Nothing is deleted until you confirm
          each file.
        </p>
      </Sheet>

      {confirmDelete ? (
        <Sheet
          open
          onClose={() => setConfirmDelete(null)}
          title={`Delete ${confirmDelete.name}?`}
          subtitle="This removes the file from this device permanently"
          labelledBy="confirm-delete-title"
        >
          <p className="text-xs text-muted-foreground">
            {formatBytes(confirmDelete.bytes)} will be freed. Clips already placed on a timeline
            keep their edits but will need a replacement source.
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="min-h-11 flex-1 rounded-xl border border-border bg-surface-raised text-xs font-semibold"
            >
              Keep file
            </button>
            <button
              type="button"
              onClick={() => {
                const target = confirmDelete;
                setRemoved((prev) => [...prev, target.id]);
                setConfirmDelete(null);
                notify({
                  title: "Media deleted",
                  body: `${target.name} was removed from this device.`,
                  kind: "info",
                });
              }}
              className="min-h-11 flex-1 rounded-xl bg-destructive text-xs font-semibold text-destructive-foreground"
            >
              Delete permanently
            </button>
          </div>
        </Sheet>
      ) : null}

      {replaceFor ? (
        <Sheet
          open
          onClose={() => setReplaceFor(null)}
          title={`Replace ${replaceFor.name}`}
          subtitle="Only the source file changes"
          labelledBy="replace-title"
        >
          <p className="text-xs text-muted-foreground">
            Timeline position, duration, crop, transformations, effects, overlays and animation
            settings are all kept.
          </p>
          <ul className="mt-3 space-y-2">
            {items
              .filter((m) => m.id !== replaceFor.id && m.kind === replaceFor.kind)
              .map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setReplaced((prev) => ({ ...prev, [replaceFor.id]: m.name }));
                      setReplaceFor(null);
                      notify({
                        title: "Source replaced",
                        body: `${replaceFor.name} now uses ${m.name}. Edits were preserved.`,
                        kind: "success",
                      });
                    }}
                    className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border bg-surface-raised px-3 py-2.5 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">{m.name}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {formatDuration(m.durationSec)} · {formatBytes(m.bytes)}
                      </span>
                    </span>
                    <Replace className="size-4 text-primary" aria-hidden />
                  </button>
                </li>
              ))}
          </ul>
        </Sheet>
      ) : null}
    </AppShell>
  );
}
