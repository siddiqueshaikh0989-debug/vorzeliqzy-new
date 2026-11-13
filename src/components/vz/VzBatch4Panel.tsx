/**
 * VZ Animation — Batch 4 workspace (S1451–S1600).
 *
 * One panel, three categories: film editing, the render queue and the industry
 * pipeline. Every Ready tool runs against the open project or a real file; the
 * other two statuses say exactly what they are missing.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, FileUp, Loader2, Play, Search, Sparkles, Upload } from "lucide-react";
import {
  STATUS_LABEL,
  VZ4_CATEGORIES,
  VZ4_FEATURES,
  searchVz4,
  vz4Status,
  vz4StatusCounts,
  type Vz4CategoryId,
  type Vz4Status,
} from "@/lib/vz-batch4/catalog";
import {
  PROJECT_UPDATED_EVENT,
  buildContext,
  cloneProject,
  downloadAny,
  formatBytes,
  readProject,
  writeProject,
  type B4Context,
  type Vz4Result,
} from "@/lib/vz-batch4/context";
import { hasVz4Handler, loadJobBlob, runNextQueueJob, runVz4 } from "@/lib/vz-batch4/run";
import { recoverInterruptedJobs } from "@/lib/vz-batch4/run";
import { getAllAnimProjects } from "@/lib/animation-studio/store";

const STATUS_STYLE: Record<Vz4Status, string> = {
  done: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  config: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  blocked: "border-white/15 bg-white/5 text-white/45",
};

type ProjectOption = { id: string; name: string; updatedAt: number };

export function VzBatch4Panel({ initialFeatureId, projectId }: { initialFeatureId?: string | undefined; projectId?: string | undefined } = {}) {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activeProject, setActiveProject] = useState<string>("");
  const [ctx, setCtx] = useState<B4Context | null>(null);
  const [category, setCategory] = useState<Vz4CategoryId>(10);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Vz4Status>("all");
  const [selectedId, setSelectedId] = useState<string>("S1451");
  const [result, setResult] = useState<{ id: string; result: Vz4Result } | null>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [file, setFile] = useState<{ name: string; size: number; text?: string; dataUrl?: string } | null>(null);
  const [applyNote, setApplyNote] = useState<string | null>(null);
  const [queueProgress, setQueueProgress] = useState<string | null>(null);
  const [storedBlobs, setStoredBlobs] = useState<Record<string, boolean>>({});
  const fileInput = useRef<HTMLInputElement | null>(null);
  const activeRef = useRef("");

  const refreshList = useCallback(() => {
    setProjects(getAllAnimProjects().map((m) => ({ id: m.id, name: m.name, updatedAt: m.updatedAt })));
  }, []);

  const load = useCallback((id: string) => {
    const project = id ? readProject(id) : null;
    activeRef.current = id;
    setCtx(project ? buildContext(project) : null);
    setActiveProject(id);
    if (id) {
      try {
        window.localStorage.setItem("vz.batch4.project", JSON.stringify(id));
      } catch {
        /* storage blocked */
      }
    }
  }, []);

  /* Reload the project that is open now, not the one open when the panel mounted. */
  const reloadActive = useCallback(() => {
    const current = activeRef.current;
    if (!current) return;
    const latest = readProject(current);
    setCtx(latest ? buildContext(latest) : null);
    refreshList();
  }, [refreshList]);

  useEffect(() => {
    const metas = getAllAnimProjects();
    setProjects(metas.map((m) => ({ id: m.id, name: m.name, updatedAt: m.updatedAt })));
    let stored = "";
    try {
      const raw = window.localStorage.getItem("vz.batch4.project");
      if (raw) stored = String(JSON.parse(raw));
    } catch {
      /* unreadable preference */
    }
    const chosen =
      (projectId && metas.some((m) => m.id === projectId) ? projectId : "") ||
      (metas.find((m) => m.id === stored)?.id ?? [...metas].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? "");
    if (chosen) {
      const stale = readProject(chosen);
      if (stale) {
        const recovered = recoverInterruptedJobs(stale);
        if (recovered) writeProject(stale);
      }
    }
    load(chosen);
    setLoaded(true);
    const onUpdate = () => reloadActive();
    const onStorage = (event: StorageEvent) => {
      if (event.key) reloadActive();
    };
    window.addEventListener(PROJECT_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PROJECT_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onStorage);
    };
  }, [load, projectId, reloadActive]);

  /* Renders are stored in IndexedDB, so finished jobs remain downloadable after a reload. */
  useEffect(() => {
    let cancelled = false;
    const done = (ctx?.renderQueue ?? []).filter((job) => job.status === "done");
    if (!done.length) return;
    void (async () => {
      const found: Record<string, boolean> = {};
      for (const job of done) found[job.id] = (await loadJobBlob(job.id)) !== null;
      if (!cancelled) setStoredBlobs((prev) => ({ ...prev, ...found }));
    })();
    return () => {
      cancelled = true;
    };
  }, [ctx]);

  const downloadJob = async (jobId: string, name: string) => {
    const blob = await loadJobBlob(jobId);
    if (!blob) return;
    downloadAny(blob, `${name}.webm`);
    setStoredBlobs((prev) => ({ ...prev, [jobId]: true }));
  };

  useEffect(() => {
    if (!initialFeatureId) return;
    const feature = VZ4_FEATURES.find((f) => f.id === initialFeatureId);
    if (!feature) return;
    setCategory(feature.category);
    setSelectedId(feature.id);
  }, [initialFeatureId]);

  const features = useMemo(() => VZ4_FEATURES.filter((f) => f.category === category), [category]);
  const visible = useMemo(() => {
    const searched = searchVz4(features, query);
    return status === "all" ? searched : searched.filter((f) => vz4Status(f.id) === status);
  }, [features, query, status]);
  const counts = useMemo(() => vz4StatusCounts(features), [features]);
  const selected = VZ4_FEATURES.find((f) => f.id === selectedId) ?? features[0] ?? VZ4_FEATURES[0]!;
  const selectedStatus = vz4Status(selected.id);
  const ready = hasVz4Handler(selected.id);

  const project = activeProject ? readProject(activeProject) : null;

  const onRun = async () => {
    if (!ctx || !project || !loaded) return;
    setBusy(true);
    setApplyNote(null);
    setResult(null);
    try {
      const outcome = await runVz4(selected.id, ctx, project, {
        text,
        ...(file ? { file } : {}),
      });
      setResult({ id: selected.id, result: outcome });
    } catch (error) {
      setResult({ id: selected.id, result: { summary: `Tool failed: ${(error as Error).message}` } });
    } finally {
      setBusy(false);
    }
  };

  const onApply = () => {
    if (!result?.result.apply || !activeProject) return;
    const latest = readProject(activeProject);
    if (!latest) return;
    const next = cloneProject(latest);
    try {
      result.result.apply.run(next);
      writeProject(next);
      setCtx(buildContext(next));
      setApplyNote("Applied to the project.");
    } catch (error) {
      setApplyNote(`Could not apply: ${(error as Error).message}`);
    }
  };

  const onDownload = () => {
    const target = result?.result.file;
    if (!target) return;
    if (typeof target.body === "string") {
      downloadAny(new Blob([target.body], { type: target.mime }), target.name);
    } else {
      downloadAny(target.body, target.name);
    }
  };

  const onPickFile = async (input: FileList | null) => {
    const picked = input?.[0];
    if (fileInput.current) fileInput.current.value = "";
    if (!picked) return;
    const isTextish = /\.(json|obj|gltf|srt|vtt|ass|edl|csv|txt|usda|mtlx)$/i.test(picked.name);
    if (isTextish) {
      const body = await picked.text();
      setFile({ name: picked.name, size: picked.size, text: body });
    } else {
      const buffer = await picked.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      setFile({ name: picked.name, size: picked.size, dataUrl: `data:application/octet-stream;base64,${btoa(binary)}` });
    }
  };

  const runQueue = async () => {
    if (!activeProject) return;
    const target = activeProject;
    const stored = readProject(target);
    if (stored) {
      /* A reload kills the in-page encoder, so "running" jobs from a dead tab return to the queue. */
      if (recoverInterruptedJobs(stored)) writeProject(stored);
    }
    setQueueProgress("starting…");
    let guard = 0;
    let last: string | null = null;
    let lastPct = -1;
    while (guard++ < 200) {
      const outcome = await runNextQueueJob(target, (job, progress) => {
        const pct = Math.round(progress * 100);
        if (pct === lastPct) return;
        lastPct = pct;
        setQueueProgress(`${job.sceneName}: ${pct}%`);
      });
      if (!outcome) break;
      lastPct = -1;
      last = `${outcome.job.sceneName}: ${outcome.job.status} · ${outcome.reason}`;
      setQueueProgress(last);
      if (outcome.job.status === "failed") break;
    }
    const latest = readProject(target);
    if (latest) {
      setCtx(buildContext(latest));
      const remaining = (latest.renderQueue ?? []).filter((job) => job.status === "queued").length;
      setQueueProgress(remaining ? `${last ?? "stopped"} · ${remaining} job(s) still queued` : last ?? "queue empty");
    } else {
      setQueueProgress(last ?? "queue empty");
    }
  };

  const queue = ctx?.renderQueue ?? [];
  const finishedJobs = queue.filter((job) => job.status === "done");

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-2 text-white">
      <header className="shrink-0 rounded-lg border border-violet-500/20 bg-[#120a20] p-2">
        <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-violet-300/70">VZ Animation · Batch 4 · S1451–S1600</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">Editing, Render &amp; Pipeline</h2>
          <span className="rounded border border-emerald-400/40 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] text-emerald-300">Project data</span>
          <label className="ml-auto flex items-center gap-1 text-[9px] text-white/50">
            Project
            <select
              value={activeProject}
              onChange={(e) => load(e.target.value)}
              className="max-w-[180px] rounded border border-violet-500/25 bg-[#0a0514] px-2 py-1 text-[10px] text-white"
            >
              {projects.length === 0 ? <option value="">{loaded ? "No projects" : "Loading…"}</option> : null}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-1 text-[9px] leading-snug text-white/45">
          {ctx
            ? `${ctx.scenes.length} scenes · ${ctx.shots.length} shots · ${ctx.cues.length} audio cues · ${ctx.assets.length} assets · ${ctx.fps} fps`
            : loaded
              ? "No project open — create one in Animation Studio and every tool below reads it."
              : "Loading projects…"}
        </p>
      </header>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {VZ4_CATEGORIES.map((cat) => {
          const catCounts = vz4StatusCounts(VZ4_FEATURES.filter((f) => f.category === cat.id));
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              aria-pressed={active}
              className={`rounded-full border px-2.5 py-1 text-[10px] ${
                active ? "border-violet-400/60 bg-violet-600/30 text-white" : "border-white/10 bg-[#0d0719] text-white/60"
              }`}
            >
              {cat.short} <span className="text-white/40">{catCounts.done + catCounts.config + catCounts.blocked}</span>{" "}
              <span className="text-emerald-300/80">{catCounts.done}</span>
            </button>
          );
        })}
        <span className="ml-auto rounded bg-[#0d0719] px-2 py-1 text-[9px] text-white/45">
          Ready {counts.done} · External {counts.config} · Blocked {counts.blocked}
        </span>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/35" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any of the three names…"
            className="w-full rounded-lg border border-violet-500/20 bg-[#120a20] py-1.5 pl-7 pr-2 text-[11px] outline-none placeholder:text-white/30"
          />
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as "all" | Vz4Status)}
          aria-label="Filter by status"
          className="rounded-lg border border-violet-500/20 bg-[#120a20] px-2 py-1.5 text-[10px]"
        >
          <option value="all">All</option>
          <option value="done">Ready</option>
          <option value="config">External</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 lg:flex-row">
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto rounded-lg border border-violet-500/15 bg-[#0d0719] p-1 lg:max-w-[46%]">
          {visible.length === 0 && <li className="p-2 text-[10px] text-white/40">No feature matches that filter.</li>}
          {visible.map((feature) => {
            const featureStatus = vz4Status(feature.id);
            return (
              <li key={feature.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(feature.id)}
                  aria-pressed={feature.id === selected.id}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[10px] ${
                    feature.id === selected.id ? "border-violet-400/50 bg-violet-600/20" : "border-white/5 bg-[#0a0514] hover:border-violet-400/25"
                  }`}
                >
                  <span className="w-11 shrink-0 font-mono text-[9px] text-white/40">{feature.id}</span>
                  <span className={`shrink-0 rounded border px-1 text-[8px] ${STATUS_STYLE[featureStatus]}`}>{STATUS_LABEL[featureStatus]}</span>
                  <span className="min-w-0 truncate">{feature.easy}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <section className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-lg border border-violet-500/15 bg-[#0d0719] p-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-white/40">{selected.id}</span>
              <span className={`rounded border px-1.5 text-[8px] ${STATUS_STYLE[selectedStatus]}`}>{STATUS_LABEL[selectedStatus]}</span>
            </div>
            <h3 className="mt-1 text-[15px] font-semibold leading-tight">{selected.easy}</h3>
            <p className="text-[10px] text-white/55">{selected.professional}</p>
            <p className="text-[9px] leading-snug text-white/30">{selected.original}</p>
          </div>

          <p className="rounded border border-white/10 bg-[#0a0514] px-2 py-1.5 text-[9px] leading-snug text-white/45">
            {VZ4_CATEGORIES.find((c) => c.id === selected.category)?.blurb}
          </p>

          {!ready && (
            <p className="rounded border border-sky-400/30 bg-sky-400/10 px-2 py-1.5 text-[9px] leading-snug text-sky-100">
              {selectedStatus === "config"
                ? "Not available here: needs an external application or native file library. No result is simulated."
                : "Not available here: needs infrastructure this build does not include (remote render nodes or transport)."}
            </p>
          )}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={onRun}
              disabled={busy || !ready || !ctx}
              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-[10px] font-semibold disabled:from-white/10 disabled:to-white/10 disabled:text-white/40"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
              {busy ? "Running…" : "Run"}
            </button>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-[#0a0514] px-2.5 py-1.5 text-[10px] text-white/70">
              <FileUp className="h-3 w-3" />
              {file ? file.name.slice(0, 18) : "Choose file"}
              <input
                ref={fileInput}
                type="file"
                className="hidden"
                onChange={(e) => void onPickFile(e.target.files)}
              />
            </label>
            {file && (
              <button type="button" onClick={() => setFile(null)} className="rounded-lg border border-white/10 px-2 py-1.5 text-[9px] text-white/45">
                clear file
              </button>
            )}
          </div>

          <details className="rounded-lg border border-white/10 bg-[#0a0514] px-2 py-1">
            <summary className="cursor-pointer text-[9px] text-white/50">Paste text (edit list, subtitles, project JSON, filenames)</summary>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder="Paste here…"
              className="mt-1 w-full resize-y rounded border border-white/10 bg-[#0d0719] p-1.5 font-mono text-[10px] outline-none"
            />
          </details>

          {category === 11 && (
            <div className="space-y-1 rounded-lg border border-violet-500/25 bg-[#120a20] p-2">
              <p className="text-[10px] font-medium text-white/75">Local render queue</p>
              <p className="text-[9px] text-white/45">
                {queue.length} job(s) · {finishedJobs.length} finished · encoder{" "}
                {typeof MediaRecorder !== "undefined" ? "available" : "unavailable"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => void runQueue()}
                  disabled={!activeProject || !(ctx?.renderQueue.length ?? 0)}
                  className="flex items-center gap-1 rounded bg-violet-600 px-2 py-1 text-[9px] font-medium disabled:bg-white/10 disabled:text-white/40"
                >
                  <Play className="h-3 w-3" /> Run queue
                </button>
              </div>
              {queue.length ? (
                <ul className="space-y-0.5">
                  {queue.map((job) => {
                    const blob = storedBlobs[job.id] === true;
                    const tone =
                      job.status === "done"
                        ? "text-emerald-200"
                        : job.status === "failed"
                          ? "text-rose-300"
                          : job.status === "running"
                            ? "text-violet-200"
                            : "text-white/45";
                    return (
                      <li key={job.id} className="flex items-center gap-2 text-[9px]">
                        <span className="min-w-0 flex-1 truncate text-white/65">{job.sceneName}</span>
                        <span className={`shrink-0 ${tone}`}>
                          {job.status}
                          {job.status === "done" ? ` · ${formatBytes(job.bytes)}` : null}
                          {job.status === "done" ? (job.audioCues ? ` · ${job.audioCues} cue(s)` : " · silent") : null}
                          {job.status === "running" ? ` · ${job.progress ?? 0}%` : null}
                          {job.status === "failed" ? ` · ${job.error ?? "failed"}` : null}
                        </span>
                        {job.status === "done" ? (
                          <button
                            type="button"
                            disabled={!blob}
                            title={blob ? "Download the stored WebM" : "No stored file for this job; run the queue again"}
                            onClick={() => void downloadJob(job.id, job.sceneName)}
                            className="flex shrink-0 items-center gap-1 rounded border border-emerald-400/30 px-1.5 py-0.5 text-emerald-200 disabled:border-white/10 disabled:text-white/30"
                          >
                            <Download className="h-2.5 w-2.5" /> WebM
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[9px] text-white/35">Queue is empty. Run the film editing tool that queues scenes first.</p>
              )}
              {queueProgress && <p className="text-[9px] text-violet-200/80">{queueProgress}</p>}
              <p className="text-[8px] leading-snug text-white/35">
                Each job really encodes that scene's shots to WebM in this tab. Finished files download here; queue metadata is
                saved in the project.
              </p>
            </div>
          )}

          {result?.id === selected.id && (
            <div className="space-y-1.5 rounded-lg border border-emerald-400/25 bg-emerald-400/5 p-2">
              <p className="text-[10px] font-medium leading-snug text-emerald-100">{result.result.summary}</p>
              {result.result.details?.length ? (
                <ul className="space-y-0.5">
                  {result.result.details.slice(0, 14).map((row, i) => (
                    <li key={`${row.label}-${i}`} className="flex items-start justify-between gap-2 text-[9px]">
                      <span className="min-w-0 break-words text-white/50">{row.label}</span>
                      <span className="shrink-0 text-right text-white/80">{row.value}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {result.result.note && (
                <p className="rounded bg-amber-400/10 px-1.5 py-1 text-[8px] leading-snug text-amber-200">{result.result.note}</p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {result.result.file && (
                  <button
                    type="button"
                    onClick={onDownload}
                    className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-1 text-[9px] text-emerald-100"
                  >
                    <Download className="h-3 w-3" /> Download {result.result.file.name}
                  </button>
                )}
                {result.result.apply && (
                  <button
                    type="button"
                    onClick={onApply}
                    className="flex items-center gap-1 rounded border border-violet-400/40 bg-violet-500/20 px-2 py-1 text-[9px] text-violet-100"
                  >
                    <Upload className="h-3 w-3" /> {result.result.apply.label}
                  </button>
                )}
              </div>
              {applyNote && <p className="text-[9px] text-emerald-200">{applyNote}</p>}
            </div>
          )}

          <p className="flex items-start gap-1 text-[8px] leading-snug text-white/30">
            <Sparkles className="mt-0.5 h-2.5 w-2.5 shrink-0" />
            Status is derived from what runs: Ready tools compute on this project or your files, and the other two list exactly
            what is missing instead of returning a fake result.
          </p>
        </section>
      </div>
    </div>
  );
}

export default VzBatch4Panel;
