import { useState, useCallback, useRef, useEffect } from "react";
import {
  Download, ChevronDown, ChevronRight, Zap, Settings2, FileVideo, Music, HardDrive,
  Monitor, Smartphone, Globe, Clock, CheckCircle, XCircle, Pause, Play,
  List, Plus, RotateCcw, Trash2, Copy, ArrowDownToLine, Camera,
  AlertTriangle,
} from "lucide-react";
import { useEditor } from "./EditorContext";
import { usePlan } from "@/lib/entitlements";
import { ExportRenderer, createAudioMixer } from "./ExportRenderer";

function Section({ title, icon: Icon, defaultOpen = true, children }: {
  title: string; icon?: typeof Download; defaultOpen?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border/15">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 px-4 py-2 hover:bg-[oklch(0.11_0.01_265)] transition-colors">
        {open ? <ChevronDown className="size-3 text-gold/50" /> : <ChevronRight className="size-3 text-muted-foreground/50" />}
        {Icon && <Icon className="size-3 text-muted-foreground/40" />}
        <span className="text-[9px] font-bold tracking-[0.12em] uppercase text-foreground/50">{title}</span>
      </button>
      {open && <div className="px-4 pb-3 space-y-2">{children}</div>}
    </div>
  );
}

function Chip({ label, active, onClick }: { label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-full border px-2.5 py-1 text-[8px] font-medium transition-all active:scale-95 ${active ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 bg-[oklch(0.13_0.01_265)] text-muted-foreground/60 hover:bg-[oklch(0.16_0.01_265)]"}`}>
      {label}
    </button>
  );
}

const PLATFORM_PRESETS = [
  { id: "youtube", label: "YouTube", desc: "16:9 · 1080p · 30fps", icon: Monitor, color: "text-red-400", resolution: "1080p", fps: "30", ratio: "16:9" },
  { id: "youtube-short", label: "YouTube Shorts", desc: "9:16 · 1080p · 60fps", icon: Smartphone, color: "text-red-400", resolution: "1080p", fps: "60", ratio: "9:16" },
  { id: "tiktok", label: "TikTok", desc: "9:16 · 1080p · 30fps", icon: Smartphone, color: "text-foreground/70", resolution: "1080p", fps: "30", ratio: "9:16" },
  { id: "reels", label: "Instagram Reels", desc: "9:16 · 1080p · 30fps", icon: Smartphone, color: "text-pink-400", resolution: "1080p", fps: "30", ratio: "9:16" },
  { id: "stories", label: "Instagram Stories", desc: "9:16 · 1080p · 30fps", icon: Smartphone, color: "text-purple-400", resolution: "1080p", fps: "30", ratio: "9:16" },
  { id: "twitter", label: "X / Twitter", desc: "16:9 · 1080p · 30fps", icon: Globe, color: "text-blue-400", resolution: "1080p", fps: "30", ratio: "16:9" },
  { id: "custom", label: "Custom", desc: "Your own settings", icon: Settings2, color: "text-gold", resolution: "1080p", fps: "30", ratio: "16:9" },
];

const RESOLUTION_MAP: Record<string, { w: number; h: number; tier: "free" | "premium" | "premium_plus" }> = {
  "720p": { w: 1280, h: 720, tier: "free" },
  "1080p": { w: 1920, h: 1080, tier: "free" },
  "2K": { w: 2560, h: 1440, tier: "premium" },
  "4K": { w: 3840, h: 2160, tier: "premium_plus" },
};

const FPS_OPTIONS = [
  { fps: "24", label: "24 FPS", desc: "Cinematic" },
  { fps: "25", label: "25 FPS", desc: "PAL" },
  { fps: "30", label: "30 FPS", desc: "Standard" },
  { fps: "50", label: "50 FPS", desc: "PAL HFR" },
  { fps: "60", label: "60 FPS", desc: "Smooth" },
];

const QUALITY_PRESETS = [
  { id: "standard", label: "Standard", bitrate: 5, desc: "Smaller file, good quality" },
  { id: "high", label: "High", bitrate: 10, desc: "Recommended balance" },
  { id: "very-high", label: "Very High", bitrate: 18, desc: "Great quality, larger file" },
  { id: "maximum", label: "Maximum", bitrate: 30, desc: "Best quality, largest file" },
];

const FORMAT_OPTIONS = [
  { id: "mp4", label: "MP4", desc: "Universal compatibility", icon: FileVideo },
  { id: "webm", label: "WebM", desc: "Web-optimized", icon: Globe },
  { id: "mp3", label: "MP3", desc: "Audio only", icon: Music },
  { id: "wav", label: "WAV", desc: "Lossless audio", icon: Music },
  { id: "png", label: "PNG", desc: "Frame screenshot", icon: FileVideo },
];

interface QueueEntry {
  id: string;
  name: string;
  preset: string;
  status: "pending" | "exporting" | "done" | "error";
  progress: number;
  resolution: string;
  fps: string;
  estimatedSize: number;
  blob?: Blob;
}

export function ExportPanel({ onClose }: { onClose: () => void }) {
  const { tracks, totalDuration, projectName, ratio } = useEditor();
  const { hasAccess } = usePlan();
  const [activeTab, setActiveTab] = useState<"settings" | "queue">("settings");
  const [platformPreset, setPlatformPreset] = useState("youtube");
  const [resolution, setResolution] = useState("1080p");
  const [fps, setFps] = useState("30");
  const [codec, setCodec] = useState("H.264");
  const [format, setFormat] = useState("mp4");
  const [quality, setQuality] = useState(80);
  const [audioQuality, setAudioQuality] = useState("320");
  const [audioFormat, setAudioFormat] = useState("AAC");
  const [customWidth, setCustomWidth] = useState(1920);
  const [customHeight, setCustomHeight] = useState(1080);
  const [bitrate, setBitrate] = useState("auto");
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportStage, setExportStage] = useState<string>("");

  const selectedPreset = PLATFORM_PRESETS.find((p) => p.id === platformPreset);

  /* ─── Codec/format detection ─── */
  const supportedCodecs = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const codecs: Record<string, boolean> = {};
    if (typeof MediaRecorder !== "undefined") {
      codecs["H.264"] = MediaRecorder.isTypeSupported("video/mp4;codecs=avc1");
      codecs["H.265"] = MediaRecorder.isTypeSupported("video/mp4;codecs=hev1");
      codecs["VP9"] = MediaRecorder.isTypeSupported("video/webm;codecs=vp9");
      codecs["AV1"] = MediaRecorder.isTypeSupported("video/webm;codecs=av1");
    }
    supportedCodecs.current = codecs;
  }, []);

  /* ─── Export validation ─── */
  const validateExport = useCallback((): string | null => {
    const hasMedia = tracks.some((t) => t.clips.some((c) => c.srcUrl));
    if (!hasMedia) return "No media imported. Import video, image, or audio files before exporting.";
    if (totalDuration <= 0) return "Project has no content. Add clips to the timeline before exporting.";
    if (tracks.every((t) => !t.visible)) return "All tracks are hidden. Make at least one track visible.";
    const res = RESOLUTION_MAP[resolution];
    if (res && res.tier === "premium" && !hasAccess("premium"))
      return `${resolution} requires a Premium subscription.`;
    if (res && res.tier === "premium_plus" && !hasAccess("premium_plus"))
      return `${resolution} requires a Premium+ subscription.`;
    if (!supportedCodecs.current[codec] && format !== "png")
      return `${codec} is not supported in this browser. Try VP9 or H.264.`;
    return null;
  }, [tracks, totalDuration, resolution, codec, format, hasAccess]);

  const applyPreset = useCallback((presetId: string) => {
    setPlatformPreset(presetId);
    const preset = PLATFORM_PRESETS.find((p) => p.id === presetId);
    if (preset && presetId !== "custom") {
      setResolution(preset.resolution);
      setFps(preset.fps);
    }
  }, []);

  const estimatedSize = (() => {
    const resMultiplier: Record<string, number> = { "480p": 0.2, "720p": 0.5, "1080p": 1, "2K": 1.5, "4K": 4 };
    const codecMultiplier = codec === "H.265" ? 0.7 : 1;
    const fpsMultiplier = Number(fps) / 30;
    const baseMB = 50;
    const duration = totalDuration || 21;
    return Math.round(baseMB * (resMultiplier[resolution] ?? 1) * codecMultiplier * fpsMultiplier * (quality / 100) * (duration / 60));
  })();

  /* ─── Real Export via ExportRenderer ─── */

  const startExport = useCallback(async () => {
    // Validate first
    const validationError = validateExport();
    if (validationError) {
      setExportError(validationError);
      return;
    }
    setExportError(null);

    const canvas = canvasRef.current ?? document.createElement("canvas");
    if (!canvasRef.current) canvasRef.current = canvas;

    const res = RESOLUTION_MAP[resolution] ?? RESOLUTION_MAP["1080p"]!;
    canvas.width = res.w;
    canvas.height = res.h;

    const entryId = `q_${Date.now()}`;
    const newEntry: QueueEntry = {
      id: entryId,
      name: `${projectName} — ${new Date().toLocaleTimeString()}`,
      preset: selectedPreset?.label ?? "Custom",
      status: "exporting",
      progress: 0,
      resolution,
      fps,
      estimatedSize,
    };
    setQueue((prev) => [newEntry, ...prev]);
    setIsExporting(true);
    setExportStage("Loading media...");

    const controller = new AbortController();
    abortRef.current = controller;
    let audioMixerRef: ReturnType<typeof createAudioMixer> | null = null;

    try {
      // 1. Create the real renderer
      const renderer = new ExportRenderer(canvas, {
        width: res.w,
        height: res.h,
        fps: Number(fps),
        tracks,
        totalDuration,
      });

      // 2. Load all media assets
      setExportStage("Loading media assets...");
      await renderer.loadMedia();

      // 3. Determine output format and MIME type
      const outputFormat = format === "mp4" ? "mp4" : "webm";
      const preferredMime = outputFormat === "mp4"
        ? "video/mp4;codecs=avc1"
        : "video/webm;codecs=vp9,opus";
      const mimeType = ExportRenderer.getSupportedMimeType(preferredMime);

      if (!mimeType && format !== "png") {
        throw new Error("No supported video codec found in this browser.");
      }

      // 4. Screenshot mode
      if (format === "png") {
        setExportStage("Rendering screenshot...");
        await renderer.renderFrame(totalDuration > 0 ? totalDuration / 2 : 1);
        canvas.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${projectName.replace(/\s+/g, "_")}_${resolution}.png`;
            a.click();
            URL.revokeObjectURL(url);
          }
          setQueue((prev) => prev.map((e) => e.id === entryId ? { ...e, status: "done", progress: 100 } : e));
          setIsExporting(false);
          setExportStage("");
        }, "image/png");
        return;
      }

      // 5. Set up audio mixing through Web Audio API → MediaStreamDestination
      setExportStage("Setting up audio...");
      const videoStream = canvas.captureStream(Number(fps));
      let combinedStream: MediaStream;

      const hasAudioClips = tracks.some((t) =>
        t.clips.some((c) => c.kind === "audio" && c.srcUrl && !c.muted),
      );

      if (hasAudioClips) {
        try {
          const audioCtx = new AudioContext();
          const dest = audioCtx.createMediaStreamDestination();
          audioMixerRef = createAudioMixer({
            tracks,
            totalDuration,
            destination: dest,
          });
          combinedStream = new MediaStream([
            ...videoStream.getVideoTracks(),
            ...dest.stream.getAudioTracks(),
          ]);
          // Close the temporary context — the mixer creates its own
          audioCtx.close().catch(() => {});
        } catch {
          combinedStream = videoStream;
        }
      } else {
        combinedStream = videoStream;
      }

      // 6. Create MediaRecorder with detected codec
      setExportStage("Recording...");
      const bitsPerSecond = quality * 50000;
      const recorderOptions: MediaRecorderOptions = {};
      if (mimeType) recorderOptions.mimeType = mimeType;
      if (bitsPerSecond > 0) recorderOptions.videoBitsPerSecond = bitsPerSecond;

      const mediaRecorder = new MediaRecorder(combinedStream!, recorderOptions);
      const chunks: Blob[] = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      // 7. Start audio playback
      if (audioMixerRef) {
        audioMixerRef.start().catch(() => {
          // Audio decode failed — export will proceed without audio
        });
      }

      // 8. Run the real render loop
      await renderer.startExport(
        mediaRecorder,
        (progress, frame, total) => {
          setQueue((prev) =>
            prev.map((e) =>
              e.id === entryId ? { ...e, progress } : e,
            ),
          );
          if (frame % 30 === 0) {
            setExportStage(`Rendering frame ${frame}/${total}...`);
          }
        },
        controller.signal,
      );

      // 9. Build output blob
      const ext = outputFormat === "mp4" ? "mp4" : "webm";
      const blobType = outputFormat === "mp4" ? "video/mp4" : "video/webm";
      const blob = new Blob(chunks, { type: blobType });

      // 10. Validate output
      if (blob.size < 100) {
        throw new Error("Export produced an empty or near-empty file.");
      }

      // 11. Trigger download
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${projectName.replace(/\s+/g, "_")}_${resolution}_${fps}fps.${ext}`;
      a.click();
      URL.revokeObjectURL(url);

      setQueue((prev) =>
        prev.map((e) =>
          e.id === entryId ? { ...e, status: "done", progress: 100, blob } : e,
        ),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Export failed";
      setQueue((prev) =>
        prev.map((e) =>
          e.id === entryId ? { ...e, status: "error", progress: 0 } : e,
        ),
      );
      setExportError(msg);
    } finally {
      // Cleanup
      audioMixerRef?.cleanup();
      abortRef.current = null;
      setIsExporting(false);
      setExportStage("");
    }
  }, [tracks, totalDuration, projectName, resolution, fps, quality, format, selectedPreset, estimatedSize, validateExport]);

  const exportScreenshot = useCallback(() => {
    // Use ExportRenderer for real media screenshot
    const canvas = canvasRef.current ?? document.createElement("canvas");
    if (!canvasRef.current) canvasRef.current = canvas;
    const res = RESOLUTION_MAP[resolution] ?? RESOLUTION_MAP["1080p"]!;
    canvas.width = res.w;
    canvas.height = res.h;

    const renderer = new ExportRenderer(canvas, {
      width: res.w,
      height: res.h,
      fps: Number(fps),
      tracks,
      totalDuration,
    });

    renderer.loadMedia().then(() => {
      const targetTime = totalDuration > 0 ? Math.min(totalDuration / 2, totalDuration - 0.01) : 1;
      return renderer.renderFrame(targetTime);
    }).then(() => {
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${projectName.replace(/\s+/g, "_")}_screenshot.png`;
          a.click();
          URL.revokeObjectURL(url);
        }
      }, "image/png");
    }).catch(() => {
      // Fallback: blank canvas screenshot
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0a0a0f";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.font = "16px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("No media to capture", canvas.width / 2, canvas.height / 2);
      }
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${projectName.replace(/\s+/g, "_")}_screenshot.png`;
          a.click();
          URL.revokeObjectURL(url);
        }
      }, "image/png");
    });
  }, [tracks, totalDuration, projectName, resolution, fps]);

  return (
    <div className="h-full flex flex-col bg-[oklch(0.07_0.01_265)]">
      <canvas ref={canvasRef} className="hidden" />

      {/* Tabs */}
      <div className="flex border-b border-border/20 shrink-0">
        <button type="button" onClick={() => setActiveTab("settings")} className={`flex-1 py-2.5 text-[10px] font-bold transition-all ${activeTab === "settings" ? "text-gold border-b-2 border-gold" : "text-muted-foreground/40"}`}>
          Settings
        </button>
        <button type="button" onClick={() => setActiveTab("queue")} className={`flex-1 py-2.5 text-[10px] font-bold transition-all relative ${activeTab === "queue" ? "text-gold border-b-2 border-gold" : "text-muted-foreground/40"}`}>
          Queue
          {queue.filter((q) => q.status === "pending" || q.status === "exporting").length > 0 && (
            <span className="ml-1 size-4 inline-flex items-center justify-center rounded-full bg-gold text-[8px] font-bold text-black">{queue.filter((q) => q.status === "pending" || q.status === "exporting").length}</span>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {activeTab === "settings" && (
          <div className="pb-6">
            {/* Estimated size */}
            <div className="mx-4 my-3 p-3 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="size-4 text-muted-foreground/40" />
                <div>
                  <p className="text-[9px] text-muted-foreground/50">Estimated size</p>
                  <p className="text-sm font-display font-bold text-foreground/80">~{estimatedSize} MB</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[8px] text-muted-foreground/40">{resolution} · {fps}fps · {format.toUpperCase()}</p>
                <p className="text-[8px] text-muted-foreground/30">~{Math.round(totalDuration || 21)}s duration</p>
              </div>
            </div>

            {/* Platform Presets */}
            <Section title="Platform Preset" icon={Globe}>
              <div className="grid grid-cols-2 gap-1.5">
                {PLATFORM_PRESETS.map((preset) => (
                  <button key={preset.id} type="button" onClick={() => applyPreset(preset.id)}
                    className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition-all active:scale-95 ${platformPreset === preset.id ? "border-gold/40 bg-gold/[0.06]" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
                    <preset.icon className={`size-3.5 shrink-0 ${platformPreset === preset.id ? "text-gold" : preset.color}`} />
                    <div>
                      <p className={`text-[9px] font-bold ${platformPreset === preset.id ? "text-gold" : "text-foreground/70"}`}>{preset.label}</p>
                      <p className="text-[7px] text-muted-foreground/40">{preset.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </Section>

            {/* Resolution */}
            <Section title="Resolution" icon={FileVideo} defaultOpen={platformPreset === "custom"}>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.entries(RESOLUTION_MAP).map(([res, info]) => {
                  const locked = info.tier === "premium" && !hasAccess("premium") || info.tier === "premium_plus" && !hasAccess("premium_plus");
                  return (
                    <button key={res} type="button" onClick={() => !locked && setResolution(res)}
                      disabled={locked}
                      className={`rounded-xl border py-2.5 px-2 text-left transition-all active:scale-95 ${locked ? "border-border/10 bg-[oklch(0.09_0.01_265)] opacity-50 cursor-not-allowed" : resolution === res ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] hover:bg-[oklch(0.15_0.01_265)]"}`}>
                      <div className="flex items-center justify-between">
                        <p className={`text-[11px] font-bold ${resolution === res && !locked ? "text-gold" : "text-foreground/70"}`}>{res}</p>
                        {locked && <span className="text-[6px] font-bold px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400">{info.tier === "premium" ? "PRO" : "PRO+"}</span>}
                      </div>
                      <p className="text-[8px] text-muted-foreground/30 mt-0.5">{info.w}×{info.h}</p>
                    </button>
                  );
                })}
              </div>
            </Section>

            {/* Frame Rate */}
            <Section title="Frame Rate" icon={Zap} defaultOpen={false}>
              <div className="grid grid-cols-5 gap-1.5">
                {FPS_OPTIONS.map((opt) => (
                  <button key={opt.fps} type="button" onClick={() => setFps(opt.fps)}
                    className={`rounded-xl border py-2.5 text-center transition-all active:scale-95 ${fps === opt.fps ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                    <p className="text-[10px] font-bold">{opt.fps}</p>
                    <p className="text-[7px] text-muted-foreground/30 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </Section>

            {/* Quality Presets */}
            <Section title="Quality" icon={Zap} defaultOpen={false}>
              <div className="grid grid-cols-4 gap-1.5">
                {QUALITY_PRESETS.map((qp) => (
                  <button key={qp.id} type="button" onClick={() => setQuality(qp.bitrate * 3.3)}
                    className={`rounded-xl border py-2.5 px-1.5 text-center transition-all active:scale-95 ${Math.abs(quality - qp.bitrate * 3.3) < 5 ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                    <p className="text-[9px] font-bold">{qp.label}</p>
                    <p className="text-[6px] text-muted-foreground/30 mt-0.5">{qp.desc}</p>
                  </button>
                ))}
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] text-muted-foreground/60">Manual Adjustment</span>
                  <span className="text-[9px] tabular-nums text-gold/70">{Math.round(quality)}%</span>
                </div>
                <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full h-1 appearance-none rounded-full bg-[oklch(0.18_0.01_265)] accent-gold cursor-pointer" />
              </div>
            </Section>

            {/* Format */}
            <Section title="Format" icon={FileVideo} defaultOpen={false}>
              <div className="grid grid-cols-3 gap-1.5">
                {FORMAT_OPTIONS.map((fmt) => (
                  <button key={fmt.id} type="button" onClick={() => setFormat(fmt.id)}
                    className={`rounded-xl border py-2.5 text-center transition-all active:scale-95 ${format === fmt.id ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)]"}`}>
                    <fmt.icon className="size-3 mx-auto mb-1" />
                    <p className="text-[9px] font-bold">{fmt.label}</p>
                    <p className="text-[6px] text-muted-foreground/30 mt-0.5">{fmt.desc}</p>
                  </button>
                ))}
              </div>
            </Section>

            {/* Advanced Settings */}
            <Section title="Advanced" icon={Settings2} defaultOpen={false}>
              <div className="space-y-3">
                <div>
                  <label className="text-[9px] text-muted-foreground/60 block mb-1">Codec</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {["H.264", "H.265", "VP9", "AV1"].map((c) => (
                      <button key={c} type="button" onClick={() => setCodec(c)}
                        className={`rounded-lg border py-1.5 text-[9px] font-medium transition-all ${codec === c ? "border-gold/40 bg-gold/10 text-gold" : "border-border/20 bg-[oklch(0.12_0.01_265)] text-muted-foreground/50"}`}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[9px] text-muted-foreground/60 block mb-1">Audio Format</label>
                    <select value={audioFormat} onChange={(e) => setAudioFormat(e.target.value)} className="w-full rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] text-[9px] text-foreground/60 px-2 py-1.5">
                      <option value="AAC">AAC</option>
                      <option value="MP3">MP3</option>
                      <option value="WAV">WAV</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] text-muted-foreground/60 block mb-1">Audio Bitrate</label>
                    <select value={audioQuality} onChange={(e) => setAudioQuality(e.target.value)} className="w-full rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] text-[9px] text-foreground/60 px-2 py-1.5">
                      <option value="128">128 kbps</option>
                      <option value="192">192 kbps</option>
                      <option value="256">256 kbps</option>
                      <option value="320">320 kbps</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-[9px] text-muted-foreground/60 block mb-1">Bitrate</label>
                  <select value={bitrate} onChange={(e) => setBitrate(e.target.value)} className="w-full rounded-lg border border-border/20 bg-[oklch(0.12_0.01_265)] text-[9px] text-foreground/60 px-2 py-1.5">
                    <option value="auto">Auto</option>
                    <option value="5">5 Mbps</option>
                    <option value="10">10 Mbps</option>
                    <option value="20">20 Mbps</option>
                    <option value="40">40 Mbps</option>
                    <option value="60">60 Mbps</option>
                  </select>
                </div>
              </div>
            </Section>

            {/* Export Error */}
            {exportError && (
              <div className="mx-4 mt-3 p-3 rounded-xl border border-red-500/30 bg-red-500/10 flex items-start gap-2">
                <AlertTriangle className="size-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[9px] font-bold text-red-400">Export Error</p>
                  <p className="text-[8px] text-red-300/70 mt-0.5">{exportError}</p>
                </div>
                <button type="button" onClick={() => setExportError(null)} className="ml-auto text-red-400/50 hover:text-red-400">
                  <XCircle className="size-3" />
                </button>
              </div>
            )}

            {/* Export Stage */}
            {isExporting && exportStage && (
              <div className="mx-4 mt-3 p-2.5 rounded-xl border border-gold/20 bg-gold/[0.04] flex items-center gap-2">
                <RotateCcw className="size-3 text-gold animate-spin shrink-0" />
                <p className="text-[8px] text-gold/70">{exportStage}</p>
              </div>
            )}

            {/* Export Buttons */}
            <div className="px-4 pt-4 space-y-2">
              {isExporting ? (
                <button type="button" onClick={() => abortRef.current?.abort()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold bg-red-500/20 text-red-400 border border-red-500/30 active:scale-[0.98] transition-all">
                  <XCircle className="size-4" /> Cancel Export
                </button>
              ) : (
                <button type="button" onClick={startExport}
                  className="w-full flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold shadow-forge bg-forge text-primary-foreground active:scale-[0.98] transition-all">
                  <Download className="size-4" /> Export Video
                </button>
              )}
              <button type="button" onClick={exportScreenshot} disabled={isExporting}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-border/25 py-2.5 text-[10px] font-medium text-muted-foreground/50 hover:bg-[oklch(0.14_0.01_265)] transition-all disabled:opacity-40">
                <Camera className="size-3" /> Export Screenshot (PNG)
              </button>
            </div>
          </div>
        )}

        {activeTab === "queue" && (
          <div className="p-4 space-y-2">
            {queue.length === 0 ? (
              <div className="text-center py-8">
                <Clock className="size-6 text-muted-foreground/20 mx-auto mb-2" />
                <p className="text-[10px] text-muted-foreground/30">No exports yet</p>
              </div>
            ) : (
              queue.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`size-2 rounded-full ${entry.status === "done" ? "bg-lime" : entry.status === "exporting" ? "bg-gold animate-pulse" : entry.status === "error" ? "bg-red-400" : "bg-muted-foreground/30"}`} />
                      <div>
                        <p className="text-[10px] font-bold text-foreground/70">{entry.name}</p>
                        <p className="text-[8px] text-muted-foreground/40">{entry.preset} · {entry.resolution} · {entry.fps}fps</p>
                      </div>
                    </div>
                  </div>
                  {entry.status === "exporting" && (
                    <div className="h-1.5 rounded-full bg-[oklch(0.18_0.01_265)] overflow-hidden mb-1">
                      <div className="h-full rounded-full bg-gold transition-all duration-300" style={{ width: `${entry.progress}%` }} />
                    </div>
                  )}
                  {entry.status === "done" && entry.blob && (
                    <button type="button" onClick={() => {
                      const url = URL.createObjectURL(entry.blob!);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `${entry.name.replace(/\s+/g, "_")}.webm`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }} className="mt-1 w-full flex items-center justify-center gap-1 rounded-lg bg-lime/10 border border-lime/20 py-1.5 text-[9px] font-bold text-lime hover:bg-lime/15 transition-all">
                      <Download className="size-3" /> Download
                    </button>
                  )}
                  <div className="flex items-center justify-between text-[8px] text-muted-foreground/30 mt-1">
                    <span>~{entry.estimatedSize} MB</span>
                    <span>{entry.status === "done" ? "Complete" : entry.status === "exporting" ? `${entry.progress}%` : "Queued"}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Filter overlay helper ─── */

function getFilterOverlay(filterName: string, intensity: number): { blendMode: string; color: string } | null {
  const opacity = intensity / 100;
  const overlays: Record<string, { blendMode: string; color: string }> = {
    "Blockbuster": { blendMode: "overlay", color: `rgba(44, 24, 16, ${0.3 * opacity})` },
    "B&W": { blendMode: "saturation", color: `rgba(0, 0, 0, ${opacity})` },
    "Kodak Gold": { blendMode: "color", color: `rgba(192, 144, 64, ${0.2 * opacity})` },
    "Vintage": { blendMode: "multiply", color: `rgba(212, 163, 115, ${0.15 * opacity})` },
    "Moody": { blendMode: "overlay", color: `rgba(26, 26, 46, ${0.25 * opacity})` },
  };
  return overlays[filterName] ?? null;
}
