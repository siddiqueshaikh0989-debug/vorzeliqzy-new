import { useState } from "react";
import { Images, Upload, Download, Settings, Sparkles, Check, ChevronRight, RotateCcw, Palette } from "lucide-react";

interface BatchJob {
  id: string;
  name: string;
  status: "queued" | "processing" | "done" | "error";
  progress: number;
  fileCount: number;
}

interface BatchPreset {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: "adjust" | "resize" | "export" | "style";
}

const BATCH_PRESETS: BatchPreset[] = [
  { id: "resize-1080", name: "Resize to 1080p", icon: "📐", description: "Resize all to 1920×1080", category: "resize" },
  { id: "resize-square", name: "Square Crop", icon: "⬜", description: "Crop to 1:1 ratio", category: "resize" },
  { id: "resize-vertical", name: "Vertical (9:16)", icon: "📱", description: "Crop to 9:16 ratio", category: "resize" },
  { id: "exposure-up", name: "Boost Exposure", icon: "☀️", description: "Increase exposure +1.0", category: "adjust" },
  { id: "contrast-up", name: "Add Contrast", icon: "🌗", description: "Increase contrast +15", category: "adjust" },
  { id: "warm-tone", name: "Warm Tone", icon: "🔥", description: "Warm temperature shift", category: "style" },
  { id: "cool-tone", name: "Cool Tone", icon: "❄️", description: "Cool temperature shift", category: "style" },
  { id: "bw", name: "Black & White", icon: "🖤", description: "Convert to B&W", category: "style" },
  { id: "sharpen", name: "Sharpen All", icon: "🔍", description: "Apply sharpening filter", category: "adjust" },
  { id: "denoise", name: "Denoise All", icon: "✨", description: "Apply noise reduction", category: "adjust" },
  { id: "export-jpg", name: "Export JPG", icon: "💾", description: "Export as JPG 95% quality", category: "export" },
  { id: "export-png", name: "Export PNG", icon: "💾", description: "Export as PNG lossless", category: "export" },
  { id: "export-webp", name: "Export WebP", icon: "🌐", description: "Export as WebP 85% quality", category: "export" },
  { id: "max-2mb", name: "Max 2MB", icon: "📦", description: "Compress to under 2MB each", category: "export" },
];

export function PhotoBatchStudio({ onClose }: { onClose: () => void }) {
  const [selectedImages] = useState<string[]>(["img1", "img2", "img3", "img4", "img5"]);
  const [selectedPresets, setSelectedPresets] = useState<string[]>([]);
  const [outputFormat, setOutputFormat] = useState("jpg");
  const [quality, setQuality] = useState(90);
  const [outputFolder, setOutputFolder] = useState("Batch Export");
  const [batchJobs, setBatchJobs] = useState<BatchJob[]>([]);
  const [processing, setProcessing] = useState(false);
  const [activeCategory, setActiveCategory] = useState<"all" | "adjust" | "resize" | "style" | "export">("all");

  const togglePreset = (id: string) => {
    setSelectedPresets(prev =>
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    );
  };

  const filteredPresets = BATCH_PRESETS.filter(p => activeCategory === "all" || p.category === activeCategory);

  const startBatch = () => {
    setProcessing(true);
    const job: BatchJob = {
      id: `job-${Date.now()}`,
      name: `Batch ${selectedImages.length} photos`,
      status: "processing",
      progress: 0,
      fileCount: selectedImages.length,
    };
    setBatchJobs(prev => [job, ...prev]);

    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setProcessing(false);
        setBatchJobs(prev => prev.map(j => j.id === job.id ? { ...j, progress: 100, status: "done" } : j));
      }
      setBatchJobs(prev => prev.map(j => j.id === job.id ? { ...j, progress: Math.min(100, progress) } : j));
    }, 400);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header info */}
      <div className="px-3 py-2 border-b border-border/30">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-foreground">{selectedImages.length} photos selected</p>
            <p className="text-[9px] text-muted-foreground">{selectedPresets.length} adjustments applied</p>
          </div>
          <button
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-surface border border-border/30 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
          >
            <Upload className="size-3" /> Add More
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {/* Preset categories */}
        <div className="flex gap-1 p-2 border-b border-border/30">
          {(["all", "adjust", "resize", "style", "export"] as const).map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-2 py-1 rounded-lg text-[9px] font-semibold uppercase transition-all ${
                activeCategory === cat ? "bg-ember/20 text-ember" : "bg-surface-raised text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Batch presets */}
        <div className="p-3 space-y-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Batch Operations</p>
          <div className="grid grid-cols-2 gap-2">
            {filteredPresets.map(preset => (
              <button
                key={preset.id}
                onClick={() => togglePreset(preset.id)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  selectedPresets.includes(preset.id)
                    ? "border-ember/60 bg-ember/10"
                    : "border-border/30 bg-surface-raised hover:border-border/50"
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-lg">{preset.icon}</span>
                  {selectedPresets.includes(preset.id) && (
                    <div className="w-4 h-4 rounded-full bg-ember flex items-center justify-center">
                      <Check className="size-2.5 text-white" />
                    </div>
                  )}
                </div>
                <p className="text-[10px] font-bold text-foreground mt-1">{preset.name}</p>
                <p className="text-[8px] text-muted-foreground">{preset.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Export settings */}
        <div className="p-3 border-t border-border/30 space-y-2">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Output Settings</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[9px] text-muted-foreground">Format</label>
              <select
                value={outputFormat}
                onChange={e => setOutputFormat(e.target.value)}
                className="w-full mt-0.5 bg-surface border border-border/30 rounded-lg px-2 py-1.5 text-[10px] text-foreground"
              >
                <option value="jpg">JPG</option>
                <option value="png">PNG</option>
                <option value="webp">WebP</option>
                <option value="tiff">TIFF</option>
              </select>
            </div>
            <div>
              <label className="text-[9px] text-muted-foreground">Quality: {quality}%</label>
              <input
                type="range"
                min="10"
                max="100"
                value={quality}
                onChange={e => setQuality(parseInt(e.target.value))}
                className="w-full mt-1 accent-ember h-1"
              />
            </div>
          </div>
          <div>
            <label className="text-[9px] text-muted-foreground">Output Folder</label>
            <input
              type="text"
              value={outputFolder}
              onChange={e => setOutputFolder(e.target.value)}
              className="w-full mt-0.5 bg-surface border border-border/30 rounded-lg px-2 py-1.5 text-[10px] text-foreground focus:outline-none focus:border-ember/50"
            />
          </div>
        </div>

        {/* Preview strip */}
        <div className="p-3 border-t border-border/30">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold mb-2">Preview</p>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {selectedImages.map((img, i) => (
              <div key={img} className="w-14 h-14 rounded-lg bg-surface-raised border border-border/30 flex items-center justify-center text-[9px] text-muted-foreground shrink-0 overflow-hidden relative">
                <div className="w-full h-full bg-gradient-to-br from-ember/10 to-teal/10 flex items-center justify-center">
                  <Images className="size-4 text-muted-foreground/40" />
                </div>
                <span className="absolute bottom-0.5 right-1 text-[7px] text-muted-foreground/60">{i + 1}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Batch job history */}
        {batchJobs.length > 0 && (
          <div className="p-3 border-t border-border/30 space-y-2">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Recent Batches</p>
            {batchJobs.map(job => (
              <div key={job.id} className="p-2.5 rounded-xl border border-border/30 bg-surface-raised space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-foreground">{job.name}</span>
                  <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-bold ${
                    job.status === "done" ? "bg-emerald-500/20 text-emerald-400" :
                    job.status === "processing" ? "bg-amber-500/20 text-amber-400" :
                    job.status === "error" ? "bg-red-500/20 text-red-400" :
                    "bg-muted/30 text-muted-foreground"
                  }`}>
                    {job.status.toUpperCase()}
                  </span>
                </div>
                {job.status === "processing" && (
                  <div className="w-full h-1.5 bg-surface rounded-full overflow-hidden">
                    <div className="h-full bg-ember rounded-full transition-all" style={{ width: `${job.progress}%` }} />
                  </div>
                )}
                <p className="text-[8px] text-muted-foreground">{job.fileCount} files · {job.status === "done" ? "Complete" : `${Math.round(job.progress)}%`}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Start batch button */}
      <div className="p-3 border-t border-border/30 space-y-2">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span>{selectedPresets.length} operations · {selectedImages.length} files</span>
          <span>Est: ~{Math.round(selectedImages.length * selectedPresets.length * 0.3)}s</span>
        </div>
        <button
          onClick={startBatch}
          disabled={processing || selectedPresets.length === 0}
          className="w-full py-2.5 rounded-xl bg-ember text-[11px] font-bold text-white hover:bg-ember/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
        >
          {processing ? (
            <>
              <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Processing Batch...
            </>
          ) : (
            <>
              <Sparkles className="size-3.5" />
              Start Batch Processing
            </>
          )}
        </button>
      </div>
    </div>
  );
}
