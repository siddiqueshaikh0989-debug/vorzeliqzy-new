import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, FolderOpen, ImageIcon, Loader2, Music4, Play, Save, Search, Sparkles } from "lucide-react";
import {
  STATUS_LABEL,
  VZ3_CATEGORIES,
  VZ3_FEATURES,
  searchVz3,
  vz3Status,
  vz3StatusCounts,
  type Vz3CategoryId,
  type Vz3Feature,
  type Vz3Status,
} from "@/lib/vz-batch3/catalog";
import { hasVz3Runner, runVz3, type Vz3RunResult } from "@/lib/vz-batch3/run";
import { contextFromProject, emptyContext, withMedia, type Vz3Context } from "@/lib/vz-batch3/project-source";
import { imageFromImageData, toDataURL, type Img } from "@/lib/vz-batch3/imaging";
import { toWavDataUrl, duration as audioDuration, type Stereo } from "@/lib/vz-batch3/audio";
import type { Frame } from "@/lib/vz-batch3/tracking-frames";
import { getAllAnimProjects, getAnimProject } from "@/lib/animation-studio/store";
import { saveResultAsset } from "@/lib/vz-batch3/persist";

const STATUS_STYLE: Record<Vz3Status, string> = {
  done: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  partial: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  config: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  planned: "border-white/15 bg-white/5 text-white/50",
};

/** Image and audio results are distinguished by their real shape, not by category. */
function asImage(value: unknown): Img | undefined {
  const img = value as Img | undefined;
  return img && typeof img === "object" && typeof img.w === "number" && typeof img.h === "number" && img.data instanceof Float32Array
    ? img
    : undefined;
}

function asAudio(value: unknown): Stereo | undefined {
  const audio = value as Stereo | undefined;
  return audio && typeof audio === "object" && typeof audio.sampleRate === "number" && audio.left instanceof Float32Array && audio.right instanceof Float32Array
    ? audio
    : undefined;
}

/**
 * Load an image element for a data URL. `img.decode()` can stay pending for
 * detached images in some browsers, so this settles on onload/onerror with a
 * timeout and treats an already-complete image as loaded.
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = window.setTimeout(() => reject(new Error("image load timed out")), 5000);
    const done = (ok: boolean) => {
      window.clearTimeout(timer);
      if (ok) resolve(img);
      else reject(new Error("image could not be decoded"));
    };
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = src;
    if (img.complete && img.naturalWidth > 0) done(true);
  });
}

const TABS: Array<{ id: Vz3CategoryId; short: string }> = [
  { id: 7, short: "Compositing" },
  { id: 8, short: "Roto & Tracking" },
  { id: 9, short: "Sound" },
];

type ProjectOption = { id: string; name: string; updatedAt: number };

export function VzBatch3Panel({ initialFeatureId }: { initialFeatureId?: string | undefined } = {}) {
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [ctx, setCtx] = useState<Vz3Context>(() => emptyContext("Loading project…"));
  const [category, setCategory] = useState<Vz3CategoryId>(7);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Vz3Status>("all");
  const [selectedId, setSelectedId] = useState<string | null>("S1301");
  const [result, setResult] = useState<Vz3RunResult | null>(null);
  const [imageId, setImageId] = useState("");
  const [soundId, setSoundId] = useState("");
  const [busy, setBusy] = useState<"image" | "audio" | null>(null);
  const [mediaNote, setMediaNote] = useState<string | null>(null);
  const [query_audio, setAudioUrl] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const metas = getAllAnimProjects();
    setProjects(metas.map((m) => ({ id: m.id, name: m.name, updatedAt: m.updatedAt })));
    let stored = "";
    try {
      const raw = window.localStorage.getItem("vz.batch3.project");
      if (raw) stored = String(JSON.parse(raw));
    } catch {
      /* unreadable preference */
    }
    const chosen = metas.find((m) => m.id === stored) ?? [...metas].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!chosen) {
      setCtx(emptyContext("No animation project found — create one in Animation Studio"));
      return;
    }
    const project = getAnimProject(chosen.id);
    if (!project) {
      setCtx(emptyContext("That project could not be loaded"));
      return;
    }
    const next = contextFromProject(project);
    setCtx(next);
    setProjectId(chosen.id);
    window.localStorage.setItem("vz.batch3.project", JSON.stringify(chosen.id));
    setImageId(next.images[0]?.id ?? "");
    setSoundId(next.sounds[0]?.id ?? "");
  }, []);

  /* Jump straight to a tool picked from the studio's Quick Tools / AI cards. */
  useEffect(() => {
    if (!initialFeatureId) return;
    const feature = VZ3_FEATURES.find((f) => f.id === initialFeatureId);
    if (!feature) return;
    setCategory(feature.category);
    setSelectedId(feature.id);
  }, [initialFeatureId]);

  const categoryFeatures = useMemo(() => VZ3_FEATURES.filter((f) => f.category === category), [category]);
  const counts = useMemo(() => vz3StatusCounts(categoryFeatures), [categoryFeatures]);
  const visible = useMemo(() => {
    const searched = searchVz3(categoryFeatures, query);
    return status === "all" ? searched : searched.filter((f) => vz3Status(f.id) === status);
  }, [categoryFeatures, query, status]);

  const selected = VZ3_FEATURES.find((f) => f.id === selectedId) ?? null;
  const meta = VZ3_CATEGORIES.find((c) => c.id === category)!;
  const selectedImage = ctx.images.find((a) => a.id === imageId);
  const selectedSound = ctx.sounds.find((a) => a.id === soundId);
  const rawOut = (result?.data as { out?: unknown } | undefined)?.out;
  const outImage = asImage(rawOut);
  const outAudio = asAudio(rawOut);

  const decodeImage = async (id: string) => {
    const asset = ctx.images.find((a) => a.id === id);
    if (!asset?.src) return;
    setBusy("image");
    setMediaNote(null);
    try {
      const img = await loadImage(asset.src);
      const scale = Math.min(1, 320 / Math.max(1, img.width));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const g = canvas.getContext("2d");
      if (!g) throw new Error("2D canvas unavailable");
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      const frame = imageFromImageData(g.getImageData(0, 0, canvas.width, canvas.height));
      setCtx((prev) => withMedia(prev, { frames: [frame as unknown as Frame] }));
      setMediaNote(`${asset.name} decoded at ${canvas.width}×${canvas.height}`);
    } catch {
      setMediaNote(`Could not decode ${asset.name} — the image data is not readable in this browser`);
    } finally {
      setBusy(null);
    }
  };

  const decodeAudio = async (id: string) => {
    const asset = ctx.sounds.find((a) => a.id === id);
    if (!asset?.src) return;
    setBusy("audio");
    setMediaNote(null);
    try {
      const response = await fetch(asset.src);
      const buffer = await response.arrayBuffer();
      const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) throw new Error("Web Audio unavailable");
      const audioCtx = new AudioCtor();
      const decoded = await audioCtx.decodeAudioData(buffer);
      const maxSamples = Math.min(decoded.length, Math.round(audioCtx.sampleRate * 20));
      const left = decoded.getChannelData(0).slice(0, maxSamples);
      const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1).slice(0, maxSamples) : new Float32Array(left);
      setCtx((prev) => withMedia(prev, { audio: { sampleRate: audioCtx.sampleRate, left, right } }));
      setMediaNote(`${asset.name} decoded — ${Math.round((maxSamples / audioCtx.sampleRate) * 100) / 100} s at ${Math.round(audioCtx.sampleRate / 1000)} kHz`);
      void audioCtx.close();
    } catch {
      setMediaNote(`Could not decode ${asset.name} — the audio data is not readable in this browser`);
    } finally {
      setBusy(null);
    }
  };

  const run = (feature: Vz3Feature) => {
    setSelectedId(feature.id);
    setSaveState(null);
    setAudioUrl(null);
    const out = runVz3(feature.id, ctx);
    setResult(out);
    const audioOut = asAudio((out?.data as { out?: unknown } | undefined)?.out);
    if (audioOut) {
      // Keep previews short; the full file is what "Save to project" exports.
      const cap = Math.min(audioOut.left.length, audioOut.sampleRate * 8);
      setAudioUrl(toWavDataUrl({ sampleRate: audioOut.sampleRate, left: audioOut.left.slice(0, cap), right: audioOut.right.slice(0, cap) }));
    }
  };

  const saveResult = () => {
    if (!projectId || !selected) return;
    if (outImage) {
      const saved = saveResultAsset({
        projectId,
        name: `${selected.easy} — ${new Date().toLocaleTimeString()}.png`,
        kind: "background",
        data: toDataURL(outImage),
        featureId: selected.id,
      });
      setSaveState(saved.ok ? "Saved as a project asset" : saved.reason);
      return;
    }
    if (outAudio) {
      const saved = saveResultAsset({
        projectId,
        name: `${selected.easy} — ${new Date().toLocaleTimeString()}.wav`,
        kind: "audio",
        data: toWavDataUrl(outAudio),
        featureId: selected.id,
        duration: audioDuration(outAudio),
      });
      setSaveState(saved.ok ? "Saved as a project audio asset" : saved.reason);
    }
  };

  return (
    <div className="min-h-screen bg-[#080611] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(139,92,246,0.18),transparent_70%)]" />
      <div className="relative mx-auto w-full max-w-6xl px-3 pb-16 pt-6 sm:px-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-violet-300/80">
              VZ Animation · Batch 3 · S1301–S1450
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Compositing, Roto & Sound</h1>
            <p className="mt-1 max-w-2xl text-sm text-white/60">{meta.blurb}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-white/45">
              <span
                className={`rounded border px-1.5 py-0.5 ${
                  ctx.source === "project"
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                }`}
              >
                {ctx.source === "project" ? "Project data" : "No project"}
              </span>
              <span className="text-white/70">{ctx.projectName}</span>
              {ctx.note ? <span className="text-amber-300/80">{ctx.note}</span> : null}
            </p>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-white/50">
            Project
            <select
              value={projectId}
              onChange={(event) => {
                const id = event.target.value;
                setProjectId(id);
                window.localStorage.setItem("vz.batch3.project", JSON.stringify(id));
                const project = getAnimProject(id);
                if (project) {
                  const next = contextFromProject(project);
                  setCtx(next);
                  setResult(null);
                  setImageId(next.images[0]?.id ?? "");
                  setSoundId(next.sounds[0]?.id ?? "");
                }
              }}
              className="rounded-lg border border-white/15 bg-[#120a20] px-2 py-1.5 text-[11px] text-white"
            >
              {projects.length === 0 ? <option value="">No projects</option> : null}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </header>

        {/* media bar */}
        <section className="mt-4 rounded-xl border border-violet-500/20 bg-[#0d0719] p-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="flex items-center gap-1.5 text-white/55">
              <ImageIcon className="h-3.5 w-3.5 text-violet-300" /> Frame source
            </span>
            <select
              value={imageId}
              onChange={(event) => setImageId(event.target.value)}
              className="max-w-[220px] rounded-lg border border-white/15 bg-[#120a20] px-2 py-1 text-[11px]"
            >
              {ctx.images.length === 0 ? <option value="">No image assets</option> : null}
              {ctx.images.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => decodeImage(imageId)}
              disabled={!imageId || busy !== null}
              className="rounded-lg border border-violet-400/40 bg-violet-500/15 px-2 py-1 text-[11px] text-violet-100 disabled:opacity-40"
            >
              {busy === "image" ? "Decoding…" : "Decode frame"}
            </button>

            <span className="ml-2 flex items-center gap-1.5 text-white/55">
              <Music4 className="h-3.5 w-3.5 text-violet-300" /> Audio source
            </span>
            <select
              value={soundId}
              onChange={(event) => setSoundId(event.target.value)}
              className="max-w-[220px] rounded-lg border border-white/15 bg-[#120a20] px-2 py-1 text-[11px]"
            >
              {ctx.sounds.length === 0 ? <option value="">No audio assets</option> : null}
              {ctx.sounds.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => decodeAudio(soundId)}
              disabled={!soundId || busy !== null}
              className="rounded-lg border border-violet-400/40 bg-violet-500/15 px-2 py-1 text-[11px] text-violet-100 disabled:opacity-40"
            >
              {busy === "audio" ? "Decoding…" : "Decode audio"}
            </button>
            <span className="ml-auto flex items-center gap-2 text-[10px] text-white/40">
              {ctx.frames.length > 0 ? <span className="text-emerald-300/80">{ctx.frames.length} frame(s) loaded</span> : <span>No frame loaded</span>}
              {ctx.audio ? <span className="text-emerald-300/80">Audio loaded</span> : <span>No audio loaded</span>}
            </span>
          </div>
          {mediaNote ? <p className="mt-1.5 text-[10px] text-white/45">{mediaNote}</p> : null}
        </section>

        {/* categories */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {TABS.map((tab) => {
            const active = tab.id === category;
            const c = vz3StatusCounts(VZ3_FEATURES.filter((f) => f.category === tab.id));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                  active ? "border-violet-400/50 bg-violet-500/20 text-white" : "border-white/10 bg-white/5 text-white/55 hover:text-white"
                }`}
              >
                {tab.short}
                <span className="ml-1.5 text-[9px] text-white/40">{VZ3_FEATURES.filter((f) => f.category === tab.id).length}</span>
                <span className="ml-1 text-[9px] text-emerald-300/70">{c.done}</span>
              </button>
            );
          })}
          <div className="ml-auto flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2">
              <Search className="h-3 w-3 text-white/40" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search any of the three names…"
                className="w-[190px] bg-transparent py-1 text-[11px] outline-none placeholder:text-white/30"
              />
            </div>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as "all" | Vz3Status)}
              className="rounded-lg border border-white/10 bg-[#120a20] px-2 py-1 text-[11px]"
            >
              <option value="all">All {counts.done + counts.partial + counts.config + counts.planned}</option>
              <option value="done">Ready {counts.done}</option>
              <option value="partial">Partial {counts.partial}</option>
              <option value="config">Needs AI {counts.config}</option>
            </select>
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-[300px_1fr]">
          {/* feature list */}
          <div className="max-h-[560px] space-y-1 overflow-y-auto rounded-xl border border-violet-500/15 bg-[#0b0616] p-1.5">
            {visible.map((feature) => {
              const st = vz3Status(feature.id);
              return (
                <button
                  key={feature.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(feature.id);
                    setResult(null);
                    setSaveState(null);
                  }}
                  className={`w-full rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
                    feature.id === selectedId ? "border-violet-400/40 bg-violet-600/20" : "border-transparent hover:bg-white/5"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-white/35">{feature.id}</span>
                    <span className={`rounded border px-1 py-0.5 text-[8px] ${STATUS_STYLE[st]}`}>{STATUS_LABEL[st]}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-white/85">{feature.easy}</span>
                </button>
              );
            })}
            {visible.length === 0 ? <p className="p-3 text-[11px] text-white/40">No features match.</p> : null}
          </div>

          {/* detail */}
          <div className="rounded-xl border border-violet-500/15 bg-[#0b0616] p-3">
            {selected ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] text-white/35">{selected.id}</p>
                    <h2 className="text-lg font-semibold">{selected.easy}</h2>
                    <p className="text-[11px] text-white/45">{selected.professional}</p>
                    <p className="text-[10px] text-white/30">{selected.original}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => run(selected)}
                    disabled={!hasVz3Runner(selected.id) || vz3Status(selected.id) === "config" || vz3Status(selected.id) === "planned"}
                    className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-[11px] font-medium disabled:from-white/10 disabled:to-white/10 disabled:text-white/40"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Run
                  </button>
                </div>

                {!hasVz3Runner(selected.id) ? (
                  <p className="mt-3 rounded-lg border border-sky-400/30 bg-sky-400/10 p-2 text-[11px] text-sky-200/90">
                    {vz3Status(selected.id) === "config"
                      ? "Requires an AI provider or ML model that is not installed — no mock result is generated."
                      : "Not implemented yet. No button here pretends otherwise."}
                  </p>
                ) : null}

                {result ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-[12px] text-white/80">{result.summary}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      <span
                        className={`rounded border px-1.5 py-0.5 ${
                          result.source === "project"
                            ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                            : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                        }`}
                      >
                        {result.source === "project" ? "Project data" : "Sample preview"}
                      </span>
                      {result.note ? <span className="text-amber-300/80">{result.note}</span> : null}
                    </div>

                    {outImage ? (
                      <div className="overflow-hidden rounded-lg border border-white/10">
                        <img src={toDataURL(outImage)} alt={`${selected.easy} result`} className="max-h-[300px] w-full object-contain" />
                      </div>
                    ) : null}

                    {outAudio ? (
                      <div className="rounded-lg border border-white/10 bg-black/30 p-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => audioRef.current?.play()}
                            className="grid h-7 w-7 place-items-center rounded-full bg-white text-black"
                          >
                            <Play className="h-3 w-3" />
                          </button>
                          <span className="text-[10px] text-white/50">{Math.round(audioDuration(outAudio) * 100) / 100} s</span>
                          {query_audio ? <audio ref={audioRef} src={query_audio} controls className="ml-auto h-7 max-w-[240px]" /> : null}
                        </div>
                      </div>
                    ) : null}

                    {(outImage || outAudio) && projectId ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={saveResult}
                          className="flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200"
                        >
                          <Save className="h-3.5 w-3.5" /> Save to project
                        </button>
                        {saveState ? <span className="text-[10px] text-white/50">{saveState}</span> : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <p className="mt-4 flex items-center gap-1 text-[10px] text-white/30">
                  <FolderOpen className="h-3 w-3" />
                  {ctx.scenes.length} scenes · {ctx.shots} shots · {ctx.layers} layers · {ctx.characters} characters ·{" "}
                  <Link to="/animation" className="text-violet-300 hover:underline">
                    open in Animation Studio
                  </Link>
                </p>
              </>
            ) : (
              <p className="text-[11px] text-white/40">Pick a feature.</p>
            )}
          </div>
        </div>

        <p className="mt-4 flex items-center gap-1.5 text-[10px] text-white/30">
          <ChevronDown className="h-3 w-3" />
          Status is derived from what actually runs: Ready tools compute on your decoded frame/audio, Partial tools need an extra
          capability, and AI-dependent tools are listed without a fake result.
          {busy ? <Loader2 className="ml-2 h-3 w-3 animate-spin" /> : null}
        </p>
      </div>
    </div>
  );
}
