/**
 * VZ Animation — the whole S001–S1700 catalogue, grouped by category.
 *
 * Rows are real catalogue entries from each batch. Status is per-batch honest
 * metadata, and "Run" goes through the same dispatcher the batch workspaces
 * use, so the result shown is what the tool actually returned. S001–S1000 are
 * naming rows only in this build and say so instead of pretending to run.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Loader2, Play, Search } from "lucide-react";
import {
  ALL_CATEGORIES,
  ALL_FEATURES,
  STATUS_LABEL,
  allStatusCounts,
  categoryCounts,
  categoryFeatures,
  fileHref,
  runAnyFeature,
  searchAll,
  type AllFeature,
  type AllStatus,
  type AnyRun,
} from "@/lib/vz-all";
import { getAllAnimProjects, getAnimProject } from "@/lib/animation-studio/store";
import { readProject, writeProject } from "@/lib/vz-batch4/context";

const STATUS_STYLE: Record<AllStatus, string> = {
  done: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  partial: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  config: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  blocked: "border-white/15 bg-white/5 text-white/45",
  planned: "border-white/10 bg-white/5 text-white/35",
  naming: "border-fuchsia-400/25 bg-fuchsia-400/10 text-fuchsia-200/80",
};

const PAGE = 25;

type ProjectOption = { id: string; name: string };

export function VzAllFeaturesPanel() {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | AllStatus>("all");
  const [category, setCategory] = useState<string>("all");
  const [showAll, setShowAll] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<Record<string, AnyRun>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [toolInput, setToolInput] = useState("");

  useEffect(() => {
    const metas = getAllAnimProjects().map((meta) => ({ id: meta.id, name: meta.name }));
    setProjects(metas);
    setProjectId((current) => current || metas[0]?.id || "");
  }, []);

  const totals = useMemo(() => allStatusCounts(ALL_FEATURES), []);
  const verified = useMemo(() => ALL_FEATURES.filter((feature) => feature.number > 1000), []);

  const filter = useCallback(
    (features: AllFeature[]) => {
      const searched = searchAll(features, query);
      return status === "all" ? searched : searched.filter((feature) => feature.status === status);
    },
    [query, status],
  );

  const sections = useMemo(() => {
    const chosen = category === "all" ? ALL_CATEGORIES : ALL_CATEGORIES.filter((entry) => entry.id === category);
    return chosen
      .map((entry) => ({ entry, rows: filter(categoryFeatures(entry.id)) }))
      .filter((section) => section.rows.length > 0);
  }, [category, filter]);

  const run = useCallback(
    async (feature: AllFeature) => {
      setBusy(feature.id);
      const fresh = projectId ? readProject(projectId) : null;
      const working = fresh ? (JSON.parse(JSON.stringify(fresh)) as typeof fresh) : null;
      const outcome = await runAnyFeature(feature.id, working, toolInput ? { text: toolInput } : {});
      if (working && outcome.apply) {
        try {
          outcome.apply(working);
          writeProject(working);
          setResults((current) => ({ ...current, [feature.id]: { ...outcome, message: `${outcome.message} · saved to project` } }));
        } catch (error) {
          setResults((current) => ({ ...current, [feature.id]: { ok: false, message: `Could not save: ${error instanceof Error ? error.message : String(error)}`, source: "none" } }));
        }
      } else {
        setResults((current) => ({ ...current, [feature.id]: outcome }));
      }
      setBusy(null);
    },
    [projectId, toolInput],
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#06030d] text-white">
      <header className="shrink-0 border-b border-white/10 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-fuchsia-300/70">VZ Animation · feature index · S001–S1700</p>
            <h1 className="text-xl font-semibold">All 1,700 features by category</h1>
            <p className="mt-1 text-xs text-white/50">
              {ALL_FEATURES.length.toLocaleString()} catalogue rows · {verified.length.toLocaleString()} in verified categories ·{" "}
              {totals.done} ready · {totals.partial} partial · {totals.config} need a service · {totals.blocked} blocked · {totals.planned} planned ·{" "}
              {totals.naming} naming-only
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-white/60">
            Project
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-white"
            >
              {projects.length === 0 && <option value="">No project</option>}
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-white/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search id or any of the three names…"
              className="w-full rounded-lg border border-white/12 bg-white/5 py-2 pl-8 pr-3 text-xs text-white placeholder:text-white/30 focus:border-fuchsia-400/50 focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="rounded-lg border border-white/12 bg-white/5 px-2 py-2 text-xs text-white"
          >
            <option value="all">All categories</option>
            {ALL_CATEGORIES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label} ({entry.range})
              </option>
            ))}
          </select>
          <input
            value={toolInput}
            onChange={(event) => setToolInput(event.target.value)}
            placeholder="Tool input for S001–S025 (e.g. spine, 4)"
            className="min-w-[200px] rounded-lg border border-white/12 bg-white/5 px-2 py-2 text-xs text-white placeholder:text-white/25"
          />
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as "all" | AllStatus)}
            className="rounded-lg border border-white/12 bg-white/5 px-2 py-2 text-xs text-white"
          >
            <option value="all">Any status</option>
            {(["done", "partial", "config", "blocked", "planned", "naming"] as AllStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]} ({totals[value]})
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {sections.length === 0 && <p className="p-6 text-sm text-white/50">No feature matches that filter.</p>}
        {sections.map(({ entry, rows }) => {
          const counts = categoryCounts(entry.id);
          const expanded = showAll[entry.id] === true;
          const visible = expanded ? rows : rows.slice(0, PAGE);
          return (
            <section key={entry.id} className="mb-5 rounded-xl border border-white/10 bg-white/[0.02]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 px-3 py-2">
                <div>
                  <h2 className="text-sm font-semibold text-white/90">
                    {entry.label} <span className="ml-1 font-mono text-[10px] text-white/40">{entry.range}</span>
                  </h2>
                  <p className="text-[11px] text-white/40">{entry.blurb}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                  <span className="text-white/35">{rows.length} shown</span>
                  {counts.done > 0 && <span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 text-emerald-300">{counts.done} ready</span>}
                  {counts.partial > 0 && <span className="rounded border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-amber-300">{counts.partial} partial</span>}
                  {counts.config > 0 && <span className="rounded border border-sky-400/30 bg-sky-400/10 px-1.5 py-0.5 text-sky-300">{counts.config} service</span>}
                  {counts.blocked > 0 && <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-white/50">{counts.blocked} blocked</span>}
                  {counts.planned > 0 && <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-white/40">{counts.planned} planned</span>}
                  {counts.naming > 0 && <span className="rounded border border-fuchsia-400/25 bg-fuchsia-400/10 px-1.5 py-0.5 text-fuchsia-200/80">{counts.naming} naming only</span>}
                </div>
              </div>

              <ul className="divide-y divide-white/5">
                {visible.map((feature) => {
                  const result = results[feature.id];
                  const runnable = feature.status !== "naming";
                  return (
                    <li key={feature.id} className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="w-14 shrink-0 font-mono text-[11px] text-white/40">{feature.id}</span>
                        <span className="min-w-[180px] flex-1 text-[13px] text-white/85">{feature.easy}</span>
                        <span className="hidden min-w-[200px] flex-[1.4] truncate text-[11px] text-white/35 sm:block">{feature.professional}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-mono ${STATUS_STYLE[feature.status]}`}>{STATUS_LABEL[feature.status]}</span>
                        {runnable ? (
                          <button
                            type="button"
                            onClick={() => void run(feature)}
                            disabled={busy === feature.id}
                            className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-white/80 hover:border-fuchsia-400/40 hover:text-white disabled:opacity-50"
                          >
                            {busy === feature.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                            Run
                          </button>
                        ) : (
                          <span className="text-[10px] text-white/25">no runner</span>
                        )}
                      </div>
                      {feature.note && <p className="mt-1 pl-16 text-[11px] text-white/35">{feature.note}</p>}
                      {result && (
                        <div className="mt-1 pl-16">
                          <p className={`text-[11px] ${result.ok ? "text-emerald-300/90" : "text-amber-300/90"}`}>
                            {result.ok ? "Returned" : "Did not run"}: {result.message}
                            {result.note ? ` · ${result.note}` : ""}
                          </p>
                          {result.file && (
                            <a
                              href={fileHref(result.file)}
                              download={result.file.name}
                              className="mt-1 inline-flex rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 text-[10px] text-emerald-200"
                            >
                              Download {result.file.name}
                            </a>
                          )}
                          {result.files?.length ? (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {result.files.map((file) => (
                                <a
                                  key={file.name}
                                  href={fileHref(file)}
                                  download={file.name}
                                  className="inline-flex rounded border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 text-[10px] text-emerald-200"
                                >
                                  {file.name}
                                </a>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              {rows.length > PAGE && (
                <button
                  type="button"
                  onClick={() => setShowAll((current) => ({ ...current, [entry.id]: !expanded }))}
                  className="flex w-full items-center justify-center gap-1 border-t border-white/10 py-2 text-[11px] text-white/50 hover:text-white"
                >
                  {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  {expanded ? "Show fewer" : `Show all ${rows.length}`}
                </button>
              )}
            </section>
          );
        })}
        <p className="pb-6 text-center text-[11px] text-white/30">
          Status comes from each batch catalogue. Run calls the same dispatcher the batch workspace uses; nothing is simulated.
        </p>
      </div>
    </div>
  );
}
