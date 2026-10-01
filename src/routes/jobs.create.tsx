import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { JobForm } from "@/components/jobs/JobShared";
import { useJobs } from "@/lib/jobs/context";

export const Route = createFileRoute("/jobs/create")({
  head: () => ({ meta: [{ title: "Post a Job — Vorzeliqzy Jobs & Gigs" }] }),
  component: CreateJob,
});

function CreateJob() {
  const jobs = useJobs();
  const navigate = useNavigate();

  if (!jobs.acting) {
    return (
      <AppShell>
        <div className="vz-page-enter px-4 pb-8 pt-6">
          <Link to="/jobs" className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <ArrowLeft className="size-3.5" aria-hidden /> Back
          </Link>
          <div className="vz-card p-8 text-center">
            <p className="text-sm font-semibold">Sign in required</p>
            <p className="mt-1 text-[11px] text-muted-foreground">An identity is needed to post a job.</p>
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
        <h1 className="font-display text-xl font-bold tracking-tight">Post a job or gig</h1>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Real listings only. Your stated budget is informational — Vorzeliqzy processes no payments.
        </p>
        <div className="mt-4">
          <JobForm
            submitLabel="Publish job"
            onSubmit={(values) => {
              // Validate + persist via the store; form values → typed input.
              const toInput = (v: typeof values) => {
                const amountMinor = v.budgetType === "negotiable" ? 0 : Math.round(parseFloat(v.budgetRupees || "0") * 100);
                return {
                  title: v.title,
                  description: v.description,
                  category: v.category,
                  skills: v.skillsRaw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10),
                  budget: { type: v.budgetType, amountMinor: Number.isFinite(amountMinor) ? amountMinor : 0 },
                  deadline: v.deadline ? new Date(v.deadline).getTime() : null,
                  visibility: v.visibility,
                } as const;
              };
              const r = jobs.create({ ...toInput(values), status: "published" });
              if (r.ok && r.job) navigate({ to: "/jobs/$jobId", params: { jobId: r.job.id } });
              return r;
            }}
          />
        </div>
      </div>
    </AppShell>
  );
}
