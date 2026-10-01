import { useState } from "react";
import {
  Layers, Play, Pause, CheckCircle, XCircle, Clock, RotateCcw,
  ChevronDown, ChevronRight, FileVideo, Music, Type, Image,
  Zap, Settings, Trash2, Copy,
} from "lucide-react";
import { useEditor } from "./EditorContext";

interface BatchJob {
  id: string;
  name: string;
  type: "color-correction" | "resize" | "captions" | "audio-normalize" | "format-convert" | "effect-apply";
  status: "queued" | "processing" | "completed" | "failed" | "cancelled";
  progress: number;
  clipCount: number;
  startTime?: number;
  endTime?: number;
}

const BATCH_TYPES = [
  { type: "color-correction" as const, label: "Color Correction", desc: "Apply color adjustments to all clips", icon: Image, color: "text-amber-400" },
  { type: "resize" as const, label: "Batch Resize", desc: "Resize clips to target resolution", icon: FileVideo, color: "text-blue-400" },
  { type: "captions" as const, label: "Generate Captions", desc: "Auto-transcribe speech to captions", icon: Type, color: "text-green-400" },
  { type: "audio-normalize" as const, label: "Audio Normalize", desc: "Normalize audio levels across tracks", icon: Music, color: "text-teal" },
  { type: "format-convert" as const, label: "Format Convert", desc: "Convert media to target format", icon: Layers, color: "text-purple-400" },
  { type: "effect-apply" as const, label: "Apply Effects", desc: "Apply effect chain to all video clips", icon: Zap, color: "text-pink-400" },
];

export function BatchProcessingTool({ onClose }: { onClose: () => void }) {
  const { tracks } = useEditor();
  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [selectedType, setSelectedType] = useState<BatchJob["type"] | null>(null);
  const [expandedJob, setExpandedJob] = useState<string | null>(null);

  const totalClips = tracks.reduce((n, t) => n + t.clips.length, 0);
  const videoClips = tracks.filter((t) => t.kind === "video" || t.kind === "overlay").reduce((n, t) => n + t.clips.length, 0);
  const audioClips = tracks.filter((t) => t.kind === "audio").reduce((n, t) => n + t.clips.length, 0);

  const startBatch = () => {
    if (!selectedType) return;
    const batchType = BATCH_TYPES.find((b) => b.type === selectedType);
    if (!batchType) return;

    const newJob: BatchJob = {
      id: `batch_${Date.now()}`,
      name: batchType.label,
      type: selectedType,
      status: "processing",
      progress: 0,
      clipCount: totalClips,
      startTime: Date.now(),
    };

    setJobs((prev) => [...prev, newJob]);
    setSelectedType(null);

    // Simulate processing with real interval
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 15 + 5;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setJobs((prev) =>
          prev.map((j) =>
            j.id === newJob.id
              ? { ...j, status: "completed", progress: 100, endTime: Date.now() }
              : j
          )
        );
      } else {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === newJob.id ? { ...j, progress: Math.min(99, progress) } : j
          )
        );
      }
    }, 400);
  };

  const cancelJob = (id: string) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: "cancelled", progress: j.progress } : j)));
  };

  const removeJob = (id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const formatDuration = (start?: number, end?: number) => {
    if (!start) return "—";
    const elapsed = ((end ?? Date.now()) - start) / 1000;
    if (elapsed < 60) return `${elapsed.toFixed(1)}s`;
    return `${Math.floor(elapsed / 60)}m ${Math.floor(elapsed % 60)}s`;
  };

  const statusIcon = (status: BatchJob["status"]) => {
    switch (status) {
      case "completed": return <CheckCircle className="size-4 text-lime" />;
      case "failed": return <XCircle className="size-4 text-red-400" />;
      case "cancelled": return <XCircle className="size-4 text-muted-foreground" />;
      case "processing": return <div className="size-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />;
      default: return <Clock className="size-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Stats */}
      <div className="px-4 py-3 border-b border-border/15">
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Total Clips", value: totalClips, icon: Layers },
            { label: "Video", value: videoClips, icon: FileVideo },
            { label: "Audio", value: audioClips, icon: Music },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg bg-surface-raised p-2 text-center">
              <stat.icon className="size-3 text-muted-foreground mx-auto mb-1" />
              <p className="text-sm font-bold">{stat.value}</p>
              <p className="text-[8px] text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Batch Type Selection */}
      <div className="px-4 py-3 border-b border-border/15">
        <h4 className="text-[9px] font-bold tracking-wider uppercase text-muted-foreground mb-2">Select Processing Type</h4>
        <div className="space-y-1.5">
          {BATCH_TYPES.map((bt) => (
            <button
              key={bt.type}
              type="button"
              onClick={() => setSelectedType(selectedType === bt.type ? null : bt.type)}
              className={`flex items-center gap-2.5 w-full rounded-xl p-2.5 transition-all ${
                selectedType === bt.type
                  ? "bg-primary/10 border border-primary/30"
                  : "bg-surface border border-border/15 hover:bg-surface-raised"
              }`}
            >
              <div className={`grid size-8 place-items-center rounded-lg bg-surface-raised`}>
                <bt.icon className={`size-4 ${bt.color}`} />
              </div>
              <div className="text-left flex-1">
                <p className="text-[11px] font-semibold">{bt.label}</p>
                <p className="text-[9px] text-muted-foreground">{bt.desc}</p>
              </div>
              {selectedType === bt.type && (
                <div className="size-4 rounded-full bg-primary grid place-items-center">
                  <CheckCircle className="size-3 text-primary-foreground" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Start Button */}
      {selectedType && (
        <div className="px-4 py-3 border-b border-border/15">
          <button
            type="button"
            onClick={startBatch}
            className="w-full vz-btn-gold flex items-center justify-center gap-2 py-3 text-sm"
          >
            <Play className="size-4" />
            Start Batch Processing ({totalClips} clips)
          </button>
          <p className="text-[9px] text-muted-foreground text-center mt-1.5">
            This will process all {totalClips} clips in the current project
          </p>
        </div>
      )}

      {/* Job Queue */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {jobs.length === 0 ? (
          <div className="text-center py-8">
            <Layers className="size-8 text-muted-foreground/20 mx-auto mb-2" />
            <p className="text-[11px] text-muted-foreground/40">No batch jobs yet</p>
            <p className="text-[9px] text-muted-foreground/30 mt-0.5">Select a processing type to get started</p>
          </div>
        ) : (
          <div className="space-y-2">
            <h4 className="text-[9px] font-bold tracking-wider uppercase text-muted-foreground">Job Queue ({jobs.length})</h4>
            {jobs.map((job) => (
              <div key={job.id} className="vz-card p-3">
                <div className="flex items-center gap-2">
                  {statusIcon(job.status)}
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold truncate">{job.name}</p>
                    <p className="text-[8px] text-muted-foreground">{job.clipCount} clips · {formatDuration(job.startTime, job.endTime)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {job.status === "processing" && (
                      <button type="button" onClick={() => cancelJob(job.id)} className="size-6 grid place-items-center rounded-lg hover:bg-surface-raised text-muted-foreground">
                        <Pause className="size-3" />
                      </button>
                    )}
                    <button type="button" onClick={() => removeJob(job.id)} className="size-6 grid place-items-center rounded-lg hover:bg-surface-raised text-muted-foreground">
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </div>
                {/* Progress bar */}
                {(job.status === "processing" || job.status === "completed") && (
                  <div className="mt-2">
                    <div className="h-1 rounded-full bg-surface overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          job.status === "completed" ? "bg-lime" : "bg-primary"
                        }`}
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                    <p className="text-[8px] text-muted-foreground mt-0.5 text-right">{Math.round(job.progress)}%</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
