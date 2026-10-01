import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatBudget } from "@/components/jobs/JobShared";
import { useJobs } from "@/lib/jobs/context";

export const Route = createFileRoute("/jobs/applications")({
  head: () => ({ meta: [{ title: "My Applications — Vorzeliqzy Jobs & Gigs" }] }),
  component: MyApplications,
});

const statusStyle: Record<string, string> = {
  submitted: "bg-teal/15 text-teal",
  withdrawn: "bg-surface-raised text-muted-foreground",
  accepted: "bg-lime/20 text-lime",
  rejected: "bg-rose-500/15 text-rose-400",
};

function MyApplications() {
  const jobs = useJobs();

  if (!jobs.acting) {
    return (
      <AppShell>
        <div className="vz-page-enter px-4 pb-8 pt-6">
          <Link to="/jobs" className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <ArrowLeft className="size-3.5" aria-hidden /> Back
          </Link>
          <div className="vz-card p-8 text-center">
            <p className="text-sm font-semibold">Sign in required</p>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="vz-page-enter px-4 pb-8 pt-6">
        <Link to="/jobs" className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <ArrowLeft className="size-3.5" aria-hidden /> Back to Jobs
        </Link>
        <h1 className="font-display text-xl font-bold tracking-tight">My Applications</h1>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Only your applications. Accepted means selected — never a payment.
        </p>

        {jobs.myApplications.length === 0 ? (
          <div className="vz-card mt-4 p-8 text-center">
            <Send className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
            <p className="text-sm font-semibold">No applications yet</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Apply to a real job and it appears here.</p>
            <Link to="/jobs" className="vz-btn-gold mt-3 inline-flex rounded-xl px-4 py-2 text-[11px]">Browse jobs</Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5" aria-label="My applications">
            {jobs.myApplications.map((a) => {
              const job = jobs.getJob(a.jobId);
              return (
                <li key={a.id} className="vz-card p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{job?.title ?? "Job no longer available"}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {job ? `${job.category} · ${formatBudget(job.budget)}` : ""} · applied{" "}
                        {new Date(a.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusStyle[a.status] ?? ""}`}>
                      {a.status}
                    </span>
                  </div>
                  {a.proposal && <p className="mt-1.5 line-clamp-2 text-[11px] text-muted-foreground">{a.proposal}</p>}
                  <div className="mt-2 flex gap-1.5">
                    {job && (
                      <Link to="/jobs/$jobId" params={{ jobId: job.id }} className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[10px] font-semibold">
                        View job
                      </Link>
                    )}
                    {a.status === "submitted" && job && (
                      <button type="button" onClick={() => jobs.withdraw(a.jobId)} className="rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-[10px] font-semibold text-rose-400">
                        Withdraw
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
