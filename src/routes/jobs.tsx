import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Briefcase, CloudOff, Plus, Search, SearchX } from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { JobCard, formatBudget } from "@/components/jobs/JobShared";
import { useJobs } from "@/lib/jobs/context";
import { JOB_CATEGORIES, type JobCategory } from "@/lib/jobs/types";

export const Route = createFileRoute("/jobs")({
  head: () => ({
    meta: [
      { title: "Jobs & Gigs — Vorzeliqzy" },
      { name: "description", content: "Find creator jobs and gigs, or post your own on Vorzeliqzy." },
    ],
  }),
  component: JobsHome,
});

export function filterJobs(
  jobs: ReturnType<typeof useJobs>["publicJobs"],
  query: string,
  category: JobCategory | "all",
  maxRupees: string,
) {
  const q = query.trim().toLowerCase();
  const max = maxRupees.trim() ? parseFloat(maxRupees) * 100 : null;
  return jobs
    .filter((j) => (category === "all" ? true : j.category === category))
    .filter((j) => (max !== null && Number.isFinite(max) ? j.budget.amountMinor <= max : true))
    .filter((j) =>
      q
        ? j.title.toLowerCase().includes(q) ||
          j.description.toLowerCase().includes(q) ||
          j.category.toLowerCase().includes(q) ||
          j.skills.some((s) => s.toLowerCase().includes(q))
        : true,
    )
    .sort((a, b) => (b.publishedAt ?? b.createdAt) - (a.publishedAt ?? a.createdAt));
}

function JobsHome() {
  const jobs = useJobs();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<JobCategory | "all">("all");
  const [maxRupees, setMaxRupees] = useState("");

  const shown = useMemo(
    () => filterJobs(jobs.publicJobs, query, category, maxRupees),
    [jobs.publicJobs, query, category, maxRupees],
  );

  return (
    <AppShell>
      <ScreenHeader title="Jobs & Gigs" subtitle="Find work · post opportunities" />

      {/* Honest device-local banner */}
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
        <CloudOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="text-[10px] leading-snug text-muted-foreground">{jobs.cloudStatus.message}</p>
      </div>

      <div className="mx-4 mb-3 grid grid-cols-2 gap-2">
        <Link to="/jobs/create" className="vz-btn-gold inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold">
          <Plus className="size-3.5" aria-hidden /> Post a job
        </Link>
        <Link to="/jobs/mine" className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs font-semibold">
          <Briefcase className="size-3.5" aria-hidden /> My jobs
        </Link>
      </div>

      {/* Search */}
      <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search jobs by title, skill, category…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          aria-label="Search jobs"
        />
      </div>

      {/* Category chips */}
      <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Job categories">
        {(["all", ...JOB_CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={
              category === c
                ? "bg-forge shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-muted-foreground"
            }
          >
            {c === "all" ? "All" : c}
          </button>
        ))}
      </div>

      {/* Budget filter */}
      <div className="mb-3 flex items-center gap-2 px-4">
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
          Max budget ₹
          <input
            value={maxRupees}
            onChange={(e) => setMaxRupees(e.target.value.replace(/[^0-9.]/g, ""))}
            inputMode="decimal"
            placeholder="any"
            className="w-20 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] outline-none"
            aria-label="Maximum budget in rupees"
          />
        </label>
        <span className="text-[10px] text-muted-foreground/60">{shown.length} listing{shown.length === 1 ? "" : "s"}</span>
      </div>

      {/* Results */}
      {shown.length === 0 ? (
        <div className="vz-card mx-4 p-8 text-center">
          <SearchX className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
          <p className="text-sm font-semibold">
            {jobs.publicJobs.length === 0 ? "No jobs posted yet" : "No matching jobs"}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {jobs.publicJobs.length === 0
              ? "Be the first to post a real opportunity for creators. Nothing is shown until a real job exists."
              : "Try different keywords or filters."}
          </p>
        </div>
      ) : (
        <ul className="mx-4 space-y-2.5 pb-6" aria-label="Job listings">
          {shown.map((j) => (
            <li key={j.id}>
              <JobCard job={j} />
            </li>
          ))}
        </ul>
      )}

      {/* My applications shortcut */}
      <div className="mx-4 pb-6">
        <Link to="/jobs/applications" className="vz-card flex items-center gap-3 p-3.5">
          <span className="grid size-9 place-items-center rounded-xl bg-surface-raised">
            <Briefcase className="size-4 text-primary" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">My applications</p>
            <p className="text-[11px] text-muted-foreground">
              {jobs.myApplications.length} application{jobs.myApplications.length === 1 ? "" : "s"} ·{" "}
              {jobs.myApplications.filter((a) => a.status === "submitted").length} awaiting response
            </p>
          </div>
        </Link>
      </div>
    </AppShell>
  );
}

export { formatBudget };
