/**
 * LibraryPanel — the media library column
 * ───────────────────────────────────────
 * Local / Stock / AI Generated sources.
 *
 *  • Local        — real file import (drag & drop or picker) plus every asset
 *                   that already lives in the project timeline.
 *  • Stock        — the bundled VZ demo clips; clicking one adds it to the
 *                   timeline at the playhead.
 *  • AI Generated — opens the real AI tool panels that live in the registry.
 *
 * Every tile performs a real engine action (addMediaClip / setActivePanel).
 */
import { useMemo, useRef, useState } from "react";
import {
  Film,
  Image as ImageIcon,
  Music,
  Plus,
  Search,
  Sparkles,
  Maximize2,
  Clock,
} from "lucide-react";
import { useEditor } from "../EditorContext";
import { FileImporter } from "../MediaPanel";
import type { ClipKind } from "../editor-types";
import { SAMPLE_VIDEO_POSTER, SAMPLE_VIDEO_URLS } from "@/lib/thumbnail-resolver";

type Source = "local" | "stock" | "ai";

const SOURCES: { id: Source; label: string }[] = [
  { id: "local", label: "Local" },
  { id: "stock", label: "Stock" },
  { id: "ai", label: "AI Generated" },
];

const AI_TOOLS: { id: string; label: string; hint: string }[] = [
  { id: "ai", label: "AI Tools", hint: "Assistant, command centre" },
  { id: "ai-command-center", label: "Command Centre", hint: "Natural-language edits" },
  { id: "auto-edit", label: "Auto Edit", hint: "Rough cut from footage" },
  { id: "ai-director", label: "AI Director", hint: "Creative direction" },
];

function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function kindIcon(kind: ClipKind) {
  if (kind === "audio") return Music;
  if (kind === "text") return ImageIcon;
  return Film;
}

export function LibraryPanel({ onOpenAi }: { onOpenAi: () => void }) {
  const editor = useEditor();
  const [source, setSource] = useState<Source>("local");
  const [query, setQuery] = useState("");
  const importRef = useRef<HTMLDivElement>(null);

  /* every real asset already present in the project */
  const assets = useMemo(() => {
    const seen = new Set<string>();
    const out: {
      id: string;
      label: string;
      kind: ClipKind;
      duration: number;
      thumbnail: string;
      srcUrl?: string;
    }[] = [];
    for (const track of editor.tracks) {
      for (const clip of track.clips) {
        if (!clip.srcUrl || seen.has(clip.srcUrl)) continue;
        seen.add(clip.srcUrl);
        out.push({
          id: clip.id,
          label: clip.label,
          kind: clip.kind,
          duration: clip.durationSec,
          thumbnail: clip.thumbnailUrl ?? (clip.kind === "audio" ? "" : SAMPLE_VIDEO_POSTER),
          srcUrl: clip.srcUrl,
        });
      }
    }
    return out;
  }, [editor.tracks]);

  const filteredAssets = useMemo(
    () =>
      query.trim()
        ? assets.filter((a) => a.label.toLowerCase().includes(query.trim().toLowerCase()))
        : assets,
    [assets, query],
  );

  const addSample = (index: number) => {
    editor.addMediaClip(
      "video",
      ["City Nights.mp4", "Studio Portrait.mp4", "Golden Hour.mp4"][index] ?? "VZ Clip",
      editor.currentTime,
      undefined,
      SAMPLE_VIDEO_URLS[index] ?? SAMPLE_VIDEO_URLS[0],
      10,
      "video/webm",
      SAMPLE_VIDEO_POSTER,
      720,
      1280,
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* source tabs */}
      <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.06] px-2">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSource(s.id)}
            className={`vz-tab-underline px-2.5 py-2.5 text-[11px] font-semibold transition-colors ${
              source === s.id ? "text-white" : "text-white/40 hover:text-white/70"
            }`}
            data-active={source === s.id}
            aria-pressed={source === s.id}
          >
            {s.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => importRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
          aria-label="Import media"
          className="ml-auto grid size-7 place-items-center rounded-md text-white/35 hover:bg-white/[0.06] hover:text-white"
        >
          <Plus className="size-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5">
        {source === "local" && (
          <>
            <div ref={importRef}>
              <FileImporter
                compact
                onImport={(results) => {
                  for (const r of results.filter((x) => x.success)) {
                    const kind: ClipKind =
                      r.mediaKind ?? (r.mimeType?.startsWith("audio") ? "audio" : "video");
                    editor.addMediaClip(
                      kind,
                      r.name,
                      editor.currentTime,
                      undefined,
                      r.srcUrl,
                      r.mediaDuration,
                      r.mimeType,
                      r.thumbnailUrl,
                      r.naturalWidth,
                      r.naturalHeight,
                      r.fileSize,
                    );
                  }
                }}
              />
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1.5">
              <Search className="size-3 shrink-0 text-white/30" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search project media"
                className="w-full bg-transparent text-[11px] text-white/75 outline-none placeholder:text-white/25"
                aria-label="Search media"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {filteredAssets.map((a) => {
                const Icon = kindIcon(a.kind);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      if (a.srcUrl) {
                        editor.addMediaClip(
                          a.kind,
                          a.label,
                          editor.currentTime,
                          undefined,
                          a.srcUrl,
                          a.duration,
                        );
                      }
                    }}
                    title={`Add ${a.label} to timeline`}
                    className="group overflow-hidden rounded-lg border border-white/[0.06] bg-black/40 text-left transition-colors hover:border-primary/50"
                  >
                    <span className="relative block aspect-[4/3] overflow-hidden bg-black/60">
                      {a.thumbnail ? (
                        <img src={a.thumbnail} alt="" className="size-full object-cover opacity-90" />
                      ) : (
                        <span className="grid size-full place-items-center text-white/25">
                          <Icon className="size-4" />
                        </span>
                      )}
                      <span className="absolute bottom-0.5 right-0.5 rounded bg-black/75 px-1 text-[8px] font-bold tabular-nums text-white/80">
                        {fmtDuration(a.duration)}
                      </span>
                    </span>
                    <span className="block truncate px-1.5 py-1 text-[9px] font-medium text-white/60 group-hover:text-white">
                      {a.label}
                    </span>
                  </button>
                );
              })}

              {filteredAssets.length === 0 && (
                <div className="col-span-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-4 text-center text-[10px] text-white/30">
                  Nothing imported yet — drop a file above.
                </div>
              )}

              <button
                type="button"
                onClick={() => importRef.current?.querySelector<HTMLElement>("[role=button]")?.click()}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-white/12 bg-white/[0.02] px-2 py-3 text-white/35 transition-colors hover:border-primary/40 hover:text-white"
              >
                <Plus className="size-4" />
                <span className="text-[9px] font-semibold">Add More</span>
              </button>
            </div>
          </>
        )}

        {source === "stock" && (
          <div className="grid grid-cols-2 gap-2">
            {["City Nights", "Studio Portrait", "Golden Hour"].map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => addSample(i)}
                title={`Add ${label} to the timeline`}
                className="group overflow-hidden rounded-lg border border-white/[0.06] bg-black/40 text-left hover:border-primary/50"
              >
                <span className="relative block aspect-[4/5] overflow-hidden">
                  <img src={SAMPLE_VIDEO_POSTER} alt="" className="size-full object-cover" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <span className="absolute bottom-1 left-1.5 text-[9px] font-bold text-white/90">
                    {label}
                  </span>
                  <span className="absolute right-1 top-1 rounded bg-black/70 px-1 text-[8px] font-bold text-white/80">
                    00:10
                  </span>
                </span>
              </button>
            ))}
            <p className="col-span-2 text-[9.5px] leading-relaxed text-white/30">
              Bundled VZ stock clips. Click a tile to place it at the playhead on the timeline.
            </p>
          </div>
        )}

        {source === "ai" && (
          <div className="space-y-1.5">
            <p className="px-0.5 text-[9.5px] text-white/30">
              Generated media comes from the AI panels below — each opens the real VZ tool.
            </p>
            {AI_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  editor.setActivePanel(tool.id as never);
                  onOpenAi();
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-left transition-colors hover:border-primary/45 hover:bg-primary/[0.08]"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
                  <Sparkles className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-semibold text-white/85">
                    {tool.label}
                  </span>
                  <span className="block truncate text-[9px] text-white/35">{tool.hint}</span>
                </span>
                <Maximize2 className="size-3 shrink-0 text-white/25" />
              </button>
            ))}
            <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-[9.5px] text-white/30">
              <Clock className="size-3" /> Renders appear on the timeline when a run finishes.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
