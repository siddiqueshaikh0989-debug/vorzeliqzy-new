import { useState, useMemo, useRef, useCallback } from "react";
import {
  Film, Music, Type, Sparkles, Blend, Wand2, LayoutTemplate, Upload,
  Scissors, Gauge, Crop, SlidersHorizontal, MoveRight, Shapes, Diamond,
  Volume2, Mic2, Mic, AudioLines, Music4, Waves, ArrowDownToLine,
  Palette, BookOpen, Captions, Sun, Contrast, Lightbulb, Aperture,
  Box, Droplets, Hand, Focus, Ruler, Camera, Columns2, Search,
  Zap, Smile, CopyPlus, Sticker, Snowflake, Rewind, Star,
  Circle, Eye, Hash, BarChart3, Layers, Image, AlertCircle, CheckCircle2,
} from "lucide-react";
import { useEditor, type ToolPanel, type ClipKind } from "./EditorContext";

/* ─── File Import ─── */

const ACCEPTED_VIDEO = ["video/mp4", "video/webm", "video/quicktime", "video/x-msvideo"];
const ACCEPTED_AUDIO = ["audio/mpeg", "audio/wav", "audio/ogg", "audio/aac", "audio/flac"];
const ACCEPTED_IMAGE = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"];
const ALL_ACCEPTED = [...ACCEPTED_VIDEO, ...ACCEPTED_AUDIO, ...ACCEPTED_IMAGE];

interface ImportResult {
  id: string;
  name: string;
  type: string;
  size: string;
  success: boolean;
  error?: string;
  srcUrl?: string;
  mediaDuration?: number;
  mimeType?: string;
  thumbnailUrl?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  fileSize?: number;
  mediaKind?: ClipKind;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileImporter({ onImport }: { onImport: (results: ImportResult[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importResults, setImportResults] = useState<ImportResult[]>([]);

  /** Extract real metadata from a file using browser-native APIs */
  const extractMetadata = useCallback(async (file: File): Promise<Partial<ImportResult>> => {
    const isVideo = ACCEPTED_VIDEO.includes(file.type);
    const isAudio = ACCEPTED_AUDIO.includes(file.type);
    const isImage = ACCEPTED_IMAGE.includes(file.type);

    const srcUrl = URL.createObjectURL(file);
    const base: Partial<ImportResult> = {
      srcUrl,
      mimeType: file.type,
      fileSize: file.size,
    };

    try {
      if (isVideo) {
        base.mediaKind = "video";
        base.thumbnailUrl = srcUrl;
        // Extract video duration and dimensions
        const duration = await new Promise<number>((resolve) => {
          const video = document.createElement("video");
          video.preload = "metadata";
          video.onloadedmetadata = () => {
            base.mediaDuration = video.duration;
            base.naturalWidth = video.videoWidth;
            base.naturalHeight = video.videoHeight;
            video.src = "";
            resolve(video.duration);
          };
          video.onerror = () => { video.src = ""; resolve(5); };
          video.src = srcUrl;
        });
        base.mediaDuration = duration || 5;

        // Generate thumbnail
        const thumbUrl = await new Promise<string | undefined>((resolve) => {
          const video = document.createElement("video");
          video.preload = "auto";
          video.muted = true;
          video.onloadeddata = () => {
            video.currentTime = Math.min(0.5, duration * 0.1);
          };
          video.onseeked = () => {
            try {
              const canvas = document.createElement("canvas");
              canvas.width = video.videoWidth || 320;
              canvas.height = video.videoHeight || 180;
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.6));
              } else {
                resolve(undefined);
              }
            } catch {
              resolve(undefined);
            }
            video.src = "";
          };
          video.onerror = () => { video.src = ""; resolve(undefined); };
          video.src = srcUrl;
        });
        if (thumbUrl) base.thumbnailUrl = thumbUrl;
      } else if (isAudio) {
        base.mediaKind = "audio";
        const duration = await new Promise<number>((resolve) => {
          const audio = document.createElement("audio");
          audio.preload = "metadata";
          audio.onloadedmetadata = () => {
            audio.src = "";
            resolve(audio.duration);
          };
          audio.onerror = () => { audio.src = ""; resolve(5); };
          audio.src = srcUrl;
        });
        base.mediaDuration = duration || 5;
      } else if (isImage) {
        base.mediaKind = "video"; // Images go on video tracks
        base.thumbnailUrl = srcUrl;
        const dimensions = await new Promise<{ w: number; h: number }>((resolve) => {
          const imgEl = document.createElement("img");
          imgEl.onload = () => {
            base.naturalWidth = imgEl.naturalWidth;
            base.naturalHeight = imgEl.naturalHeight;
            resolve({ w: imgEl.naturalWidth, h: imgEl.naturalHeight });
            imgEl.src = "";
          };
          imgEl.onerror = () => { imgEl.src = ""; resolve({ w: 1920, h: 1080 }); };
          imgEl.src = srcUrl;
        });
        base.mediaDuration = 5; // Default duration for images
        base.naturalWidth = dimensions.w;
        base.naturalHeight = dimensions.h;
      }
    } catch {
      // If metadata extraction fails, provide reasonable defaults
      base.mediaDuration = 5;
      base.mediaKind = isVideo ? "video" : isAudio ? "audio" : "video";
    }

    return base;
  }, []);

  const processFiles = useCallback(async (files: FileList | File[]) => {
    const results: ImportResult[] = [];
    const fileArray = Array.from(files);

    for (const file of fileArray) {
      const isValid = ALL_ACCEPTED.includes(file.type);
      const isLargeVideo = ACCEPTED_VIDEO.includes(file.type) && file.size > 2 * 1024 * 1024 * 1024;
      const isLargeAudio = ACCEPTED_AUDIO.includes(file.type) && file.size > 500 * 1024 * 1024;

      const baseResult: ImportResult = {
        id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        type: file.type,
        size: formatFileSize(file.size),
        success: false,
      };

      if (!isValid) {
        results.push({ ...baseResult, error: `Unsupported format: ${file.type || "unknown"}` });
      } else if (isLargeVideo || isLargeAudio) {
        results.push({ ...baseResult, error: `File too large (${formatFileSize(file.size)}). Max: 2 GB for video, 500 MB for audio.` });
      } else {
        try {
          const meta = await extractMetadata(file);
          results.push({ ...baseResult, success: true, ...meta });
        } catch {
          results.push({ ...baseResult, success: true });
        }
      }
    }

    setImportResults(results);
    onImport(results);
  }, [onImport, extractMetadata]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) processFiles(e.dataTransfer.files);
  }, [processFiles]);

  return (
    <div className="space-y-2">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 cursor-pointer transition-all ${
          isDragging
            ? "border-primary/50 bg-primary/5"
            : "border-border/30 hover:border-border/50 hover:bg-surface-raised/30"
        }`}
      >
        <Upload className={`size-6 ${isDragging ? "text-primary" : "text-muted-foreground/30"}`} />
        <div className="text-center">
          <p className="text-[11px] font-semibold">
            {isDragging ? "Drop files here" : "Click or drag to import"}
          </p>
          <p className="text-[9px] text-muted-foreground/50 mt-0.5">
            MP4, WebM, MOV, MP3, WAV, OGG, JPG, PNG, WebP
          </p>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ALL_ACCEPTED.join(",")}
        onChange={(e) => e.target.files && processFiles(e.target.files)}
        className="hidden"
      />

      {/* Import results */}
      {importResults.length > 0 && (
        <div className="space-y-1">
          {importResults.map((r) => (
            <div key={r.id} className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[10px] ${r.success ? "bg-teal/10" : "bg-destructive/10"}`}>
              {r.success ? (
                <CheckCircle2 className="size-3 text-teal shrink-0" />
              ) : (
                <AlertCircle className="size-3 text-destructive shrink-0" />
              )}
              <span className="truncate flex-1 font-medium">{r.name}</span>
              <span className="text-muted-foreground/50 shrink-0">{r.size}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Types ─── */

interface ToolItem {
  label: string;
  icon: typeof Scissors;
  panel?: ToolPanel;
  premium?: boolean;
  ai?: boolean;
  category?: string;
}

/* ─── Tool Categories ─── */

const toolCategories: { name: string; icon: typeof Film; tools: ToolItem[] }[] = [
  {
    name: "Media",
    icon: Film,
    tools: [
      { label: "Import", icon: Upload },
      { label: "Stock", icon: Image },
      { label: "Camera", icon: Camera },
      { label: "Photos", icon: Image },
    ],
  },
  {
    name: "Edit",
    icon: Scissors,
    tools: [
      { label: "Split", icon: Scissors },
      { label: "Trim", icon: Crop },
      { label: "Speed", icon: Gauge },
      { label: "Crop", icon: Crop },
      { label: "Rotate", icon: Focus },
      { label: "Reverse", icon: Rewind },
      { label: "Freeze", icon: Snowflake },
      { label: "Gestures", icon: Hand },
    ],
  },
  {
    name: "Audio",
    icon: Music,
    tools: [
      { label: "Volume", icon: Volume2 },
      { label: "Fade", icon: ArrowDownToLine },
      { label: "Music", icon: Music4, panel: "audio" },
      { label: "SFX", icon: Waves },
      { label: "Record", icon: Mic2 },
      { label: "Extract", icon: AudioLines },
      { label: "Isolate", icon: Mic, premium: true },
      { label: "Mix", icon: BarChart3 },
    ],
  },
  {
    name: "Text",
    icon: Type,
    tools: [
      { label: "Title", icon: Type, panel: "text" },
      { label: "Caption", icon: Captions },
      { label: "Subtitle", icon: Hash },
      { label: "Style", icon: Palette },
      { label: "Font", icon: BookOpen },
      { label: "Animate", icon: MoveRight, panel: "text" },
    ],
  },
  {
    name: "Effects",
    icon: Sparkles,
    tools: [
      { label: "Filters", icon: Wand2, panel: "effects" },
      { label: "Transitions", icon: Blend, panel: "transitions" },
      { label: "Adjust", icon: SlidersHorizontal, panel: "adjust" },
      { label: "Motion", icon: Aperture },
      { label: "Blur", icon: Droplets },
      { label: "Mask", icon: Shapes },
      { label: "Chroma", icon: Layers },
      { label: "PIP", icon: Box },
    ],
  },
  {
    name: "Color",
    icon: Palette,
    tools: [
      { label: "Grading", icon: Palette },
      { label: "Match", icon: Contrast },
      { label: "HDR", icon: Sun },
      { label: "Relight", icon: Lightbulb },
      { label: "Flash", icon: Zap },
      { label: "Auto", icon: Sparkles },
    ],
  },
  {
    name: "AI",
    icon: Sparkles,
    tools: [
      { label: "Edit Copilot", icon: Sparkles, ai: true, panel: "ai" },
      { label: "Captions", icon: Captions, ai: true },
      { label: "BG Remove", icon: Wand2, ai: true },
      { label: "Reframe", icon: Focus, ai: true, premium: true },
      { label: "Highlights", icon: Star, ai: true, premium: true },
      { label: "Silence Cut", icon: Scissors, ai: true },
      { label: "Beat Sync", icon: Music4, ai: true },
      { label: "Voice AI", icon: Mic2, ai: true },
      { label: "Image Gen", icon: Image, ai: true, premium: true },
      { label: "Script", icon: BookOpen, ai: true, premium: true },
    ],
  },
  {
    name: "Motion",
    icon: MoveRight,
    tools: [
      { label: "Animate", icon: MoveRight },
      { label: "Velocity", icon: Gauge, premium: true },
      { label: "Stabilize", icon: Focus, premium: true },
      { label: "Keyframes", icon: Diamond },
      { label: "Guides", icon: Ruler },
      { label: "Multicam", icon: Camera, premium: true },
      { label: "Duet", icon: Columns2 },
    ],
  },
  {
    name: "Stickers",
    icon: Sticker,
    tools: [
      { label: "Emoji", icon: Smile },
      { label: "GIF", icon: Image },
      { label: "Overlay", icon: Layers },
      { label: "Reaction", icon: Smile },
    ],
  },
];

const templateCategories = [
  { label: "Gaming", color: "from-purple-500/20 to-blue-500/20" },
  { label: "Travel", color: "from-green-500/20 to-teal-500/20" },
  { label: "Cinematic", color: "from-amber-500/20 to-orange-500/20" },
  { label: "Shorts", color: "from-red-500/20 to-pink-500/20" },
  { label: "Sports", color: "from-blue-500/20 to-cyan-500/20" },
  { label: "Vlog", color: "from-rose-500/20 to-violet-500/20" },
];

/* ─── Main Panel ─── */

export function MediaPanel() {
  const { activePanel, setActivePanel, addStickerClip, addMediaClip } = useEditor();
  const [selectedCategory, setSelectedCategory] = useState(0);
  const [search, setSearch] = useState("");
  const currentCategory = toolCategories[selectedCategory]!;

  /* Filter tools by search */
  const filteredTools = useMemo(() => {
    if (!search.trim()) return currentCategory.tools;
    const q = search.toLowerCase();
    return currentCategory.tools.filter((t) => t.label.toLowerCase().includes(q));
  }, [currentCategory, search]);

  /* Search across all categories */
  const globalResults = useMemo(() => {
    if (!search.trim()) return null;
    const q = search.toLowerCase();
    return toolCategories.flatMap((cat) =>
      cat.tools.filter((t) => t.label.toLowerCase().includes(q)).map((t) => ({ ...t, category: cat.name } as ToolItem))
    );
  }, [search]);

  return (
    <div className="flex h-full flex-col bg-[oklch(0.09_0.01_265)]">
      {/* Search */}
      <div className="px-2 pt-2 pb-1.5 shrink-0">
        <div className="flex items-center gap-1.5 rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 px-2.5 py-1.5 focus-within:border-gold/30 transition-colors">
          <Search className="size-3 text-muted-foreground/40" />
          <input
            type="text"
            placeholder="Search tools..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-[10px] text-foreground/70 placeholder:text-muted-foreground/30 outline-none"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="text-muted-foreground/40 hover:text-foreground/60 text-[9px]">
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Category tabs */}
      <div className="no-scrollbar flex gap-0.5 overflow-x-auto border-b border-border/30 px-2 pt-0.5 pb-0 shrink-0">
        {toolCategories.map((cat, i) => {
          const GI = cat.icon;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => { setSelectedCategory(i); if (cat.tools[0]?.panel) setActivePanel(cat.tools[0].panel); }}
              className={`flex shrink-0 flex-col items-center gap-0.5 rounded-t-lg px-2 py-1.5 text-[8px] font-bold transition-all ${
                selectedCategory === i && !search
                  ? "bg-[oklch(0.13_0.01_265)] text-gold border-b-2 border-gold"
                  : "text-muted-foreground/50 hover:text-foreground/60"
              }`}
            >
              <GI className="size-3.5" />
              <span className="hidden xl:inline">{cat.name}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setActivePanel("templates")}
          className={`flex shrink-0 flex-col items-center gap-0.5 rounded-t-lg px-2 py-1.5 text-[8px] font-bold transition-all ${
            activePanel === "templates" && !search
              ? "bg-[oklch(0.13_0.01_265)] text-gold border-b-2 border-gold"
              : "text-muted-foreground/50 hover:text-foreground/60"
          }`}
        >
          <LayoutTemplate className="size-3.5" />
          <span className="hidden xl:inline">Templates</span>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-2">
        {activePanel === "templates" && !search ? (
          <TemplateGrid />
        ) : (
          <>
            {/* Section header */}
            <div className="flex items-center justify-between mb-2 px-1">
              <div className="flex items-center gap-1.5">
                <div className="w-1 h-4 rounded-full bg-gold/30" />
                <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">
                  {search ? `Results (${globalResults?.length ?? 0})` : currentCategory.name}
                </span>
              </div>
              {globalResults && (
                <button type="button" onClick={() => setSearch("")} className="text-[8px] text-gold/50 hover:text-gold transition-colors">
                  Clear
                </button>
              )}
            </div>

            {/* Tools grid */}
            <div className="grid grid-cols-2 gap-1.5">
              {(search ? globalResults : filteredTools)?.map((tool) => {
                const GI = tool.icon;
                const isImport = tool.label === "Import" && currentCategory.name === "Media";
                return (
                  <button
                    key={`${tool.label}-${tool.category}`}
                    type="button"
                    className="flex flex-col items-center gap-1 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-3 hover:bg-[oklch(0.16_0.01_265)] hover:border-border/30 active:scale-95 transition-all group relative"
                    onClick={() => { if (tool.panel) setActivePanel(tool.panel); }}
                  >
                    <div className="relative">
                      <GI className={`size-4 ${tool.ai ? "text-gold/60" : "text-foreground/30 group-hover:text-foreground/50"} transition-colors`} />
                      {tool.ai && (
                        <div className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-gold" />
                      )}
                    </div>
                    <span className="text-[8px] text-muted-foreground/50 font-medium">{tool.label}</span>
                    {tool.premium && (
                      <span className="absolute top-1 right-1 text-[6px] rounded bg-gold/10 text-gold/50 px-1 py-px font-bold">
                        PRO
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Import section when Import tool is selected */}
            {!search && currentCategory.name === "Media" && (
              <div className="mt-2">
                <FileImporter onImport={(results) => {
                  const successResults = results.filter((r) => r.success);
                  // Add each successful import to the timeline
                  for (const r of successResults) {
                    const kind: ClipKind = r.mediaKind ?? (ACCEPTED_AUDIO.includes(r.type) ? "audio" : "video");
                    addMediaClip(
                      kind,
                      r.name,
                      0, // Will be placed at playhead by the context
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
                }} />
              </div>
            )}

            {search && globalResults && globalResults.length === 0 && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Search className="size-5 text-muted-foreground/20 mb-2" />
                <p className="text-[10px] text-muted-foreground/30">No tools match "{search}"</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Template Grid ─── */

function TemplateGrid() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 px-1">
        <LayoutTemplate className="size-3 text-gold/50" />
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">Templates</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {templateCategories.map(({ label, color }) => (
          <button
            key={label}
            type="button"
            className={`relative overflow-hidden rounded-xl border border-border/20 bg-gradient-to-br ${color} p-3 text-left hover:border-border/40 active:scale-95 transition-all`}
          >
            <span className="text-[10px] font-bold text-foreground/60">{label}</span>
            <div className="mt-1 flex gap-0.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-1 flex-1 rounded-full bg-white/10" />
              ))}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
