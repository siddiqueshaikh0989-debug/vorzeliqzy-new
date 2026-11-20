import { useEffect, useMemo, useState } from "react";
import {
  DONE_IDS,
  VZ2_CATEGORIES,
  VZ2_FEATURES,
  STATUS_LABEL,
  searchVz2,
  vz2Status,
  vz2StatusCounts,
  type Vz2CategoryId,
  type Vz2Feature,
  type Vz2Status,
} from "@/lib/vz-batch2/catalog";
import { runVz2, type Vz2RunResult } from "@/lib/vz-batch2/run";
import { contextFromProject, sampleContext, type Vz2Context } from "@/lib/vz-batch2/project-source";
import { getAllAnimProjects, getAnimProject } from "@/lib/animation-studio/store";
import { readProject, writeProject } from "@/lib/vz-batch4/context";
import { usePersistedState } from "@/lib/persist";

/** Download href for a tool artifact (data URLs pass through unchanged). */
const fileHref = (file: { mime: string; body: string }) =>
  file.body.startsWith("data:") ? file.body : `data:${file.mime};charset=utf-8,${encodeURIComponent(file.body)}`;

type ProjectOption = { id: string; name: string; updatedAt: number };

const STATUS_STYLE: Record<Vz2Status, string> = {
  done: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  partial: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  config: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  planned: "border-white/15 bg-white/5 text-white/50",
};

const TABS: Array<{ id: Vz2CategoryId; short: string }> = [
  { id: 4, short: "Director" },
  { id: 5, short: "Motion Capture" },
  { id: 6, short: "Facial" },
];

export function VzBatch2Panel() {
  const [category, setCategory] = useState<Vz2CategoryId>(4);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | Vz2Status>("all");
  const [selectedId, setSelectedId] = useState<string | null>("S1152");
  const [results, setResults] = useState<Record<string, Vz2RunResult>>({});
  const [commitNotes, setCommitNotes] = useState<Record<string, string>>({});
  const [projectId, setProjectId] = usePersistedState<string>("vz.batch2.project", "");
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [ctx, setCtx] = useState<Vz2Context>(() => sampleContext("Loading project…"));

  useEffect(() => {
    const metas = getAllAnimProjects();
    setProjects(metas.map((m) => ({ id: m.id, name: m.name, updatedAt: m.updatedAt })));
    // The persisted choice hydrates in an effect, so on the first pass
    // `projectId` is still "". Read storage directly instead of falling back to
    // "most recently updated", which would silently switch the user's project.
    let storedId = "";
    try {
      const raw = window.localStorage.getItem("vz.batch2.project");
      if (raw) storedId = String(JSON.parse(raw));
    } catch {
      /* unreadable preference — fall through to most recent */
    }
    const wanted = projectId || storedId;
    const chosen =
      metas.find((m) => m.id === wanted) ??
      [...metas].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!chosen) {
      setCtx(sampleContext("No animation project found — create one in Animation Studio"));
      return;
    }
    const project = getAnimProject(chosen.id);
    if (!project) {
      setCtx(sampleContext("That project could not be loaded"));
      return;
    }
    setCtx(contextFromProject(project));
    if (projectId !== chosen.id) setProjectId(chosen.id);
  }, [projectId, setProjectId]);

  /** Tools whose run would use the sample set for this project, with the reason. */
  const sampleTools = useMemo(() => {
    const map = new Map<string, string>();
    for (const id of DONE_IDS) {
      const out = runVz2(id, ctx);
      if (out?.source === "sample") map.set(id, out.note ?? "No project data for this tool");
    }
    return map;
  }, [ctx]);
  const sampleIds = useMemo(() => [...sampleTools.keys()], [sampleTools]);

  const categoryFeatures = useMemo(() => VZ2_FEATURES.filter((f) => f.category === category), [category]);
  const counts = useMemo(() => vz2StatusCounts(categoryFeatures), [categoryFeatures]);
  const visible = useMemo(() => {
    const searched = searchVz2(categoryFeatures, query);
    return status === "all" ? searched : searched.filter((f) => vz2Status(f.id) === status);
  }, [categoryFeatures, query, status]);

  const selected = VZ2_FEATURES.find((f) => f.id === selectedId) ?? null;
  const result = selectedId ? results[selectedId] : undefined;
  const meta = VZ2_CATEGORIES.find((c) => c.id === category)!;

  const run = (feature: Vz2Feature) => {
    const out = runVz2(feature.id, ctx);
    if (!out) return;
    setResults((prev) => ({ ...prev, [feature.id]: out }));
    setSelectedId(feature.id);
  };

  /** Commits the measured result into the project and saves it. */
  const commitResult = (feature: Vz2Feature, out: Vz2RunResult) => {
    if (!out.apply || !ctx.projectId) return;
    const fresh = readProject(ctx.projectId);
    if (!fresh) {
      setCommitNotes((prev) => ({ ...prev, [feature.id]: "That project could not be loaded." }));
      return;
    }
    try {
      const message = out.apply.run(fresh);
      writeProject(fresh);
      setCtx(contextFromProject(fresh));
      setCommitNotes((prev) => ({ ...prev, [feature.id]: `Saved: ${message}.` }));
    } catch (error) {
      setCommitNotes((prev) => ({
        ...prev,
        [feature.id]: `Could not save: ${error instanceof Error ? error.message : String(error)}`,
      }));
    }
  };

  return (
    <div className="min-h-screen bg-[#080611] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(139,92,246,0.18),transparent_70%)]" />

      <div className="relative mx-auto w-full max-w-6xl px-3 pb-16 pt-6 sm:px-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-violet-300/80">
              VZ Animation · Batch 2 · S1151–S1300
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Production Director</h1>
            <p className="mt-1 max-w-2xl text-sm text-white/60">{meta.blurb}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-white/45">
              <span
                className={`rounded border px-1.5 py-0.5 ${
                  ctx.source === "project"
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-amber-400/40 bg-amber-400/10 text-amber-300"
                }`}
              >
                {ctx.source === "project" ? "Project data" : "Sample data"}
              </span>
              {ctx.source === "project" ? (
                <span>
                  {ctx.projectName} · {ctx.scenes.length} scene(s) · {ctx.shotCount} shot(s) · {ctx.clips.length} clip(s) · {ctx.faces.length} character(s)
                </span>
              ) : (
                <span>{ctx.note ?? "No project loaded"}</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs">
            <span className="text-emerald-300">{counts.done} ready</span>
            <span className="text-white/20">|</span>
            <span className="text-amber-300">{counts.partial} partial</span>
            <span className="text-white/20">|</span>
            <span className="text-sky-300">{counts.config} need AI</span>
            <span className="text-white/20">|</span>
            <span className="text-white/45">{counts.planned} planned</span>
          </div>
        </header>

        <nav className="mt-5 flex gap-2 overflow-x-auto pb-1" aria-label="Feature categories">
          {TABS.map((tab) => {
            const active = tab.id === category;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setStatus("all");
                }}
                className={`shrink-0 rounded-lg border px-3 py-2 text-sm transition ${
                  active
                    ? "border-violet-400/60 bg-violet-500/20 text-white shadow-[0_0_18px_-6px_rgba(139,92,246,0.9)]"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white"
                }`}
                aria-current={active ? "page" : undefined}
              >
                {tab.short}
                <span className="ml-2 text-[11px] text-white/40">50</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {projects.length > 0 && (
            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-xs text-white/50">
              <span className="shrink-0">Project</span>
              <select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setResults({});
                }}
                className="max-w-[190px] bg-transparent py-2 text-white/85 focus:outline-none"
                aria-label="Current animation project"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0b0714]">
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="relative flex-1">
            <span className="sr-only">Search features</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or ID (e.g. clean motion, S1241)"
              className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-violet-400/60 focus:outline-none"
            />
          </label>
          <div className="flex gap-1.5 overflow-x-auto">
            {(["all", "done", "partial", "config", "planned"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`shrink-0 rounded-lg border px-2.5 py-2 text-xs transition ${
                  status === s ? "border-violet-400/60 bg-violet-500/20 text-white" : "border-white/10 bg-white/[0.03] text-white/55"
                }`}
              >
                {s === "all" ? "All" : STATUS_LABEL[s]}
                {s !== "all" && <span className="ml-1.5 text-white/35">{counts[s]}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_360px]">
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
            {visible.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-white/45">No features match that search.</li>
            )}
            {visible.map((feature) => {
              const state = vz2Status(feature.id);
              const active = feature.id === selectedId;
              return (
                <li key={feature.id}>
                  <div
                    className={`flex items-center gap-2 px-3 py-2.5 transition sm:gap-3 ${
                      active ? "bg-violet-500/10" : "hover:bg-white/[0.03]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(feature.id)}
                      className="min-w-0 flex-1 text-left"
                      title={`${feature.professional} — ${feature.original}`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] text-white/35">{feature.id}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] ${STATUS_STYLE[state]}`}>
                          {STATUS_LABEL[state]}
                        </span>
                        {sampleTools.has(feature.id) && (
                          <span
                            title={`Runs on sample data — ${sampleTools.get(feature.id)}`}
                            className="rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-300"
                          >
                            Sample
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-white/90">{feature.easy}</p>
                      <p className="truncate text-[11px] text-white/40">{feature.professional}</p>
                    </button>
                    <button
                      type="button"
                      disabled={state !== "done" && state !== "partial"}
                      onClick={() => run(feature)}
                      className="shrink-0 rounded-md border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-xs text-violet-100 transition enabled:hover:bg-violet-500/30 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.03] disabled:text-white/25"
                    >
                      Run
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="rounded-xl border border-white/10 bg-white/[0.03] p-4 lg:sticky lg:top-4 lg:self-start">
            {!selected ? (
              <p className="text-sm text-white/50">Select a feature to see its details.</p>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="font-mono text-[11px] text-white/35">{selected.id}</p>
                  <h2 className="text-base font-semibold">{selected.easy}</h2>
                  <p className="text-xs text-violet-200/70">{selected.professional}</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-black/20 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-white/35">Original name</p>
                  <p className="mt-0.5 text-xs text-white/65">{selected.original}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] ${STATUS_STYLE[vz2Status(selected.id)]}`}>
                    {STATUS_LABEL[vz2Status(selected.id)]}
                  </span>
                  <button
                    type="button"
                    disabled={vz2Status(selected.id) !== "done" && vz2Status(selected.id) !== "partial"}
                    onClick={() => run(selected)}
                    className="rounded-md border border-violet-400/40 bg-violet-500/15 px-2.5 py-1 text-xs text-violet-100 disabled:border-white/10 disabled:bg-white/[0.03] disabled:text-white/25"
                  >
                    Run tool
                  </button>
                </div>
                {sampleTools.has(selected.id) && (
                  <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 p-2.5 text-[11px] leading-relaxed text-amber-200">
                    This run uses sample data — {sampleTools.get(selected.id)}.
                  </p>
                )}

                {vz2Status(selected.id) === "config" && (
                  <p className="rounded-lg border border-sky-400/25 bg-sky-400/10 p-2.5 text-[11px] leading-relaxed text-sky-200">
                    Needs an AI provider key or capture hardware. It is not simulated — the tool stays disabled
                    until that dependency is configured.
                  </p>
                )}
                {vz2Status(selected.id) === "planned" && (
                  <p className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-[11px] leading-relaxed text-white/55">
                    Registered with all three names, but no engine is wired yet. Not counted as implemented.
                  </p>
                )}
                {vz2Status(selected.id) === "partial" && (
                  <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 p-2.5 text-[11px] leading-relaxed text-amber-200">
                    The maths runs, but this feature is not yet committed to the project timeline or an export
                    path.
                  </p>
                )}
                {vz2Status(selected.id) === "done" && (
                  <p className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.06] p-2.5 text-[11px] leading-relaxed text-emerald-200/90">
                    Runs on this project's own scenes, clips and rigs. Commit writes the result into the project;
                    export rows produce a real CSV, JSON or Markdown file.
                  </p>
                )}

                {result ? (
                  <div
                    className={`rounded-lg border p-2.5 ${
                      result.source === "project"
                        ? "border-emerald-400/25 bg-emerald-400/[0.07]"
                        : "border-amber-400/25 bg-amber-400/[0.07]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] uppercase tracking-wider text-white/45">Measured result</p>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] ${
                          result.source === "project"
                            ? "border-emerald-400/40 text-emerald-300"
                            : "border-amber-400/40 text-amber-300"
                        }`}
                      >
                        {result.source === "project" ? "Project data" : "Sample data"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-white/85">{result.summary}</p>
                    {result.note && (
                      <p className="mt-1 text-[10px] leading-relaxed text-amber-200/80">{result.note}</p>
                    )}
                    {result.data !== undefined && (
                      <pre className="mt-2 max-h-44 overflow-auto rounded bg-black/30 p-2 text-[10px] leading-relaxed text-white/55">
                        {JSON.stringify(result.data, null, 2)}
                      </pre>
                    )}
                    {result.file && (
                      <a
                        href={fileHref(result.file)}
                        download={result.file.name}
                        className="mt-2 inline-flex items-center rounded border border-emerald-400/40 bg-emerald-400/10 px-2 py-1 text-[10px] text-emerald-200"
                      >
                        Download {result.file.name}
                      </a>
                    )}
                    {result.apply && (
                      <button
                        type="button"
                        disabled={!ctx.projectId}
                        onClick={() => commitResult(selected, result)}
                        title={ctx.projectId ? "Write the result into this project and save it" : "Open a project first"}
                        className="mt-2 block w-full rounded border border-violet-400/40 bg-violet-500/20 px-2 py-1 text-[10px] text-violet-100 disabled:border-white/10 disabled:bg-white/[0.03] disabled:text-white/25"
                      >
                        {result.apply.label}
                      </button>
                    )}
                    {commitNotes[selected.id] && (
                      <p className="mt-1 text-[10px] leading-relaxed text-emerald-200/90">{commitNotes[selected.id]}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-white/35">
                    Run the tool to see a measured result from the local engine.
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>

        <p className="mt-6 text-center text-[11px] text-white/30">
          {visible.length} of {categoryFeatures.length} shown · Easy name is the interface label, professional and
          original names are preserved in the registry.
        </p>
        <p className="mt-2 text-center text-[11px] text-white/40">
          <span className="mr-1.5 rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-300">
            Sample
          </span>
          marks tools whose run would use sample data for this project.{" "}
          {ctx.source !== "project"
            ? "No project loaded: tools run on the sample set until an animation project exists."
            : sampleIds.length === 0
              ? `All ${DONE_IDS.size} runnable tools are reading this project's scenes, clips and characters.`
              : `${sampleIds.length} of ${DONE_IDS.size} runnable tools still need data this project does not store: ${sampleIds
                  .map((id) => VZ2_FEATURES.find((f) => f.id === id)?.easy ?? id)
                  .join(", ")}`}
        </p>
      </div>
    </div>
  );
}

export default VzBatch2Panel;
