import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import {
  Camera,
  Mic,
  Monitor,
  CameraIcon,
  Pause,
  Play,
  Square,
  Settings,
  Maximize2,
  Circle,
  Mic2,
  Timer,
  Sparkles,
  Volume2,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import { PlanBadge } from "@/components/premium/PlanBadge";
import { usePremiumGate } from "@/components/premium/usePremiumGate";

export const Route = createFileRoute("/record")({
  head: () => ({
    meta: [
      { title: "Creator Recording Studio — Camera, Mic & Screen Record | Vorzeliqzy" },
      { name: "description", content: "Record camera, microphone, screen, or both. After recording, automatically send footage into the editor." },
    ],
  }),
  component: RecordScreen,
});

type RecordMode = "camera" | "mic" | "screen" | "camera_screen";

const modes: { mode: RecordMode; label: string; icon: typeof Camera; desc: string; tier: "free" | "premium" }[] = [
  { mode: "camera", label: "Camera", icon: Camera, desc: "Record with front or back camera", tier: "free" },
  { mode: "mic", label: "Microphone", icon: Mic, desc: "Record audio only", tier: "free" },
  { mode: "screen", label: "Screen", icon: Monitor, desc: "Capture your full screen", tier: "free" },
  { mode: "camera_screen", label: "Screen + Camera", icon: CameraIcon, desc: "Screen with camera bubble overlay", tier: "premium" },
];

function RecordScreen() {
  const [mode, setMode] = useState<RecordMode>("camera");
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [quality, setQuality] = useState<"720p" | "1080p" | "4K">("1080p");
  const [tab, setTab] = useState<"record" | "screen">("record");
  const { gate, sheet } = usePremiumGate();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!recording || paused) return;
    intervalRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [recording, paused]);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setMicLevel(Math.random() * 80 + 20), 150);
    return () => clearInterval(id);
  }, [recording]);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const handleStart = () => {
    if (!gate("free", { name: "Recording", detail: "Record camera, microphone, or screen footage and send it directly to the editor." })) return;
    setRecording(true);
    setSeconds(0);
    setPaused(false);
  };

  const handleStop = () => {
    setRecording(false);
    setPaused(false);
  };

  return (
    <AppShell>
      <ScreenHeader
        title="Record"
        subtitle="Creator recording studio"
        action={<Camera className="mt-2 size-5 text-teal" aria-hidden />}
      />

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
        {(["record", "screen"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={tab === t ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary-foreground" : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted-foreground"}
          >
            {t === "record" ? "Record" : "Screen Record"}
          </button>
        ))}
      </div>

      {tab === "record" && (
        <section className="space-y-4 px-4">
          <div className="rounded-2xl border border-border bg-black overflow-hidden">
            <div className="aspect-[9/16] flex flex-col items-center justify-center bg-gradient-to-b from-zinc-900 to-black">
              {recording ? (
                <>
                  <div className="flex items-center gap-2 mb-4">
                    <Circle className="size-3 fill-red-500 text-red-500 animate-pulse" />
                    <span className="font-display text-sm font-bold text-white">{formatTime(seconds)}</span>
                    {paused && <span className="text-xs text-yellow-400">PAUSED</span>}
                  </div>
                  <Camera className="size-16 text-white/30" />
                  <p className="mt-2 text-xs text-white/40">{mode === "camera" ? "Camera preview" : mode === "mic" ? "Audio recording" : "Recording"}</p>
                  <div className="mt-6 flex items-center gap-4">
                    <button type="button" onClick={() => setPaused(!paused)} className="grid size-12 place-items-center rounded-full bg-white/20 text-white">
                      {paused ? <Play className="size-5" /> : <Pause className="size-5" />}
                    </button>
                    <button type="button" onClick={handleStop} className="grid size-14 place-items-center rounded-full bg-red-500 text-white">
                      <Square className="size-5" />
                    </button>
                    <button type="button" className="grid size-12 place-items-center rounded-full bg-white/20 text-white">
                      <Maximize2 className="size-5" />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Camera className="size-20 text-white/20" />
                  <p className="mt-2 text-xs text-white/40">Camera preview</p>
                </>
              )}
            </div>
          </div>

          {!recording && (
            <div className="grid grid-cols-2 gap-2">
              {modes.map((m) => (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => {
                    if (m.tier !== "free" && !gate(m.tier, { name: m.label, detail: m.desc })) return;
                    setMode(m.mode);
                  }}
                  className={`flex h-20 flex-col items-center justify-center gap-1 rounded-xl border text-center ${
                    mode === m.mode ? "border-primary bg-primary/15" : "border-border bg-surface"
                  }`}
                >
                  <m.icon className="size-5 text-primary" />
                  <span className="text-[10px] font-semibold">{m.label}</span>
                  {m.tier !== "free" && <PlanBadge tier={m.tier} size="xs" />}
                </button>
              ))}
            </div>
          )}

          {!recording && (
            <>
              <div className="rounded-2xl border border-border bg-surface p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Quality</span>
                  <div className="flex gap-1.5">
                    {(["720p", "1080p", "4K"] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => {
                          if (q === "4K" && !gate("premium_plus", { name: "4K Recording", detail: "Record in 4K resolution for the highest quality." })) return;
                          setQuality(q);
                        }}
                        className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${quality === q ? "bg-primary/15 text-primary" : "bg-surface-raised text-muted-foreground"}`}
                      >
                        {q}
                        {q === "4K" && <PlanBadge tier="premium_plus" size="xs" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-3">
                <div className="flex items-center gap-2">
                  <Mic2 className="size-4 text-primary" />
                  <span className="text-[11px] font-semibold">Microphone Level</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${micLevel}%` }} />
                </div>
              </div>

              <button type="button" onClick={handleStart} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 py-4 text-sm font-bold text-white shadow-lg active:scale-[0.99]">
                <Circle className="size-4 fill-white" /> Start Recording
              </button>
            </>
          )}

          {recording && (
            <div className="rounded-2xl border border-border bg-surface p-3">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold">Mic Level</span>
                <div className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${micLevel}%` }} />
                </div>
              </div>
            </div>
          )}

          {!recording && seconds > 0 && (
            <Link to="/edit" className="bg-forge flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-primary-foreground">
              Open in Editor
            </Link>
          )}
        </section>
      )}

      {tab === "screen" && (
        <section className="space-y-4 px-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2 mb-3">
              <Monitor className="size-5 text-primary" />
              <h2 className="text-base font-bold">Screen Recording</h2>
              <FreeBadge />
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Capture your screen with optional camera bubble and microphone.
            </p>

            {recording ? (
              <div className="text-center">
                <p className="font-display text-2xl font-bold text-red-500">{formatTime(seconds)}</p>
                <p className="text-[11px] text-muted-foreground mt-1">Recording in progress…</p>
                <div className="mt-4 flex gap-2 justify-center">
                  <button type="button" onClick={() => setPaused(!paused)} className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium">
                    {paused ? "Resume" : "Pause"}
                  </button>
                  <button type="button" onClick={handleStop} className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white">
                    Stop
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {["Full Screen", "Window", "Custom Area", "Screen + Camera"].map((opt) => (
                    <button key={opt} type="button" className="rounded-xl border border-border bg-surface-raised p-2 text-[11px] font-medium text-center">
                      {opt}
                      {opt === "Custom Area" && <PlanBadge tier="premium" size="xs" />}
                      {opt === "Screen + Camera" && <PlanBadge tier="premium" size="xs" />}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={handleStart} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-500 py-3 text-sm font-bold text-white">
                  <Circle className="size-4 fill-white" /> Start Screen Record
                </button>
              </>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-surface p-3">
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <Volume2 className="size-3.5" />
              <span>Microphone monitoring</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-secondary overflow-hidden">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${micLevel}%` }} />
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground px-1">
            After recording, your footage is sent directly to the editor for further editing.
          </p>
        </section>
      )}

      {sheet}
    </AppShell>
  );
}
