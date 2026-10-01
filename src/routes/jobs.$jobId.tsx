import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, Ban, CheckCircle2, Clock, CloudOff, Send, Users, Wallet, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatBudget, formatDeadline } from "@/components/jobs/JobShared";
import { useJobs } from "@/lib/jobs/context";
import type { JobApplication } from "@/lib/jobs/types";

export const Route = createFileRoute("/jobs/$jobId")({
  head: () => ({ meta: [{ title: "Job — Vorzeliqzy Jobs & Gigs" }] }),
  component: JobDetail,
});

function JobDetail() {
  const { jobId } = Route.useParams();
  const jobs = useJobs();
  const job = jobs.getJob(jobId);
  const isOwner = !!job && !!jobs.acting && job.ownerAccountId === jobs.acting.accountId;
  const [proposal, setProposal] = useState("");
  const [portfolio, setPortfolio] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [showApply, setShowApply] = useState(false);

  const myApplication = useMemo(
    () => jobs.myApplications.find((a) => a.jobId === jobId && a.status !== "withdrawn") ?? null,
    [jobs.myApplications, jobId],
  );
  const ownerApps = useMemo(
    () => (isOwner ? jobs.applicationsForMyJob(jobId) : { ok: false, error: null, applications: [] as JobApplication[] }),
    [isOwner, jobs, jobId],
  );

  if (!job) {
    return (
      <AppShell>
        <div className="vz-page-enter px-4 pb-8 pt-6">
          <BackLink />
          <div className="vz-card p-8 text-center">
            <Ban className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
            <p className="text-sm font-semibold">Job not found</p>
            <p className="mt-1 text-[11px] text-muted-foreground">It may have been removed or is not visible on this device.</p>
          </div>
        </div>
      </AppShell>
    );
  }

  const canApply = !isOwner && job.status === "published" && job.contentStatus === "active" && !myApplication;

  return (
    <AppShell>
      <div className="vz-page-enter px-4 pb-8 pt-6">
        <BackLink />

        <div className="flex items-start justify-between gap-2">
          <h1 className="min-w-0 flex-1 font-display text-xl font-bold leading-tight tracking-tight">{job.title}</h1>
          <span className="shrink-0 rounded-md bg-surface-raised px-2 py-0.5 text-[9px] font-bold uppercase text-muted-foreground">
            {job.status}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {job.category} · posted {new Date(job.publishedAt ?? job.createdAt).toLocaleDateString()}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="vz-card p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Budget</p>
            <p className="mt-0.5 font-display text-lg font-bold text-gold">{formatBudget(job.budget)}</p>
            <p className="text-[9px] text-muted-foreground/60">Poster's stated budget — no payments processed</p>
          </div>
          <div className="vz-card p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Deadline</p>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold">
              <Clock className="size-3.5" aria-hidden /> {formatDeadline(job.deadline) ?? "Flexible"}
            </p>
          </div>
        </div>

        <div className="vz-card mt-3 p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Description</p>
          <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed">{job.description}</p>
          {job.skills.length > 0 && (
            <>
              <p className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Skills</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {job.skills.map((s) => (
                  <span key={s} className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px]">{s}</span>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Owner controls */}
        {isOwner ? (
          <section className="mt-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              <Users className="size-3.5" aria-hidden /> Owner controls
            </h2>
            <div className="vz-card space-y-2 p-3.5">
              <div className="flex flex-wrap gap-1.5">
                {job.status !== "published" && (
                  <button type="button" onClick={() => { const r = jobs.setStatus(job.id, "published"); setMsg(r.ok ? "Job published." : r.error); }} className="rounded-xl border border-teal/40 bg-teal/10 px-3 py-1.5 text-[11px] font-bold text-teal">
                    Publish
                  </button>
                )}
                {job.status === "published" && (
                  <button type="button" onClick={() => { const r = jobs.setStatus(job.id, "closed"); setMsg(r.ok ? "Job closed." : r.error); }} className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold text-amber-400">
                    Close
                  </button>
                )}
                {job.status !== "archived" && (
                  <button type="button" onClick={() => { const r = jobs.setStatus(job.id, "archived"); setMsg(r.ok ? "Job archived." : r.error); }} className="rounded-xl border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold">
                    Archive
                  </button>
                )}
                <Link to="/jobs/mine" className="rounded-xl border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold">Edit in My Jobs</Link>
              </div>

              <div>
                <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Applications ({ownerApps.applications.length}) — owner-only
                </p>
                {!ownerApps.ok ? (
                  <p className="mt-1 text-[11px] text-rose-400">{ownerApps.error}</p>
                ) : ownerApps.applications.length === 0 ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">No applications yet. None are fabricated — real interest appears here.</p>
                ) : (
                  <ul className="mt-1.5 space-y-2">
                    {ownerApps.applications.map((a) => (
                      <li key={a.id} className="rounded-xl border border-border bg-surface p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-xs font-semibold">{a.applicantName}</p>
                          <span className="shrink-0 text-[9px] font-bold uppercase text-muted-foreground">{a.status}</span>
                        </div>
                        {a.proposal && <p className="mt-1 line-clamp-3 text-[11px] text-muted-foreground">{a.proposal}</p>}
                        <div className="mt-1.5 flex gap-1.5">
                          {a.status === "submitted" && (
                            <>
                              <button type="button" onClick={() => { const r = jobs.decide(a.id, "accepted"); setMsg(r.ok ? "Applicant accepted (no payment involved)." : r.error); }} className="inline-flex items-center gap-1 rounded-lg border border-teal/40 bg-teal/10 px-2 py-1 text-[10px] font-bold text-teal">
                                <CheckCircle2 className="size-3" aria-hidden /> Accept
                              </button>
                              <button type="button" onClick={() => { const r = jobs.decide(a.id, "rejected"); setMsg(r.ok ? "Applicant not selected." : r.error); }} className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[10px] font-semibold">
                                <XCircle className="size-3" aria-hidden /> Not selected
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        ) : (
          /* Applicant flow */
          <section className="mt-4">
            {myApplication ? (
              <div className="vz-card p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-teal">
                  <CheckCircle2 className="size-4" aria-hidden /> You applied — status: {myApplication.status}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Acceptance means the owner selected you. It is not a payment or contract.
                </p>
                {myApplication.status === "submitted" && (
                  <button type="button" onClick={() => { const r = jobs.withdraw(job.id); setMsg(r.ok ? "Application withdrawn." : r.error); }} className="mt-2 w-full rounded-xl border border-rose-500/30 px-4 py-2 text-[11px] font-semibold text-rose-400">
                    Withdraw application
                  </button>
                )}
              </div>
            ) : canApply ? (
              showApply ? (
                <div className="vz-card space-y-2.5 p-3.5">
                  <textarea className="min-h-20 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground" value={proposal} onChange={(e) => setProposal(e.target.value)} maxLength={1500} placeholder="Your proposal (optional) — why you're a fit" aria-label="Proposal" />
                  <input className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground" value={portfolio} onChange={(e) => setPortfolio(e.target.value)} maxLength={200} placeholder="Portfolio link or reference (optional)" aria-label="Portfolio reference" />
                  <button type="button" onClick={() => { const r = jobs.apply(job.id, { proposal, portfolioRef: portfolio }); if (r.ok) { setShowApply(false); setMsg(r.already ? "You already applied." : "Application sent (saved on this device)."); } else setMsg(r.error); }} className="vz-btn-gold flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold">
                    <Send className="size-3.5" aria-hidden /> Send application
                  </button>
                  <p className="text-[10px] leading-relaxed text-muted-foreground">No payments or messaging — the owner reviews applications in their own view.</p>
                </div>
              ) : (
                <button type="button" onClick={() => setShowApply(true)} className="vz-btn-gold w-full rounded-xl px-4 py-2.5 text-xs font-bold">
                  Express interest / Apply
                </button>
              )
            ) : (
              <div className="vz-card p-3.5 text-center">
                <p className="text-xs font-semibold text-muted-foreground">
                  {job.status !== "published" ? "This job is not accepting applications." : "Application already recorded."}
                </p>
              </div>
            )}
          </section>
        )}

        {msg && <p className="mx-0 mt-3 rounded-xl border border-teal/30 bg-teal/10 px-3 py-2 text-[11px] font-semibold text-teal">{msg}</p>}

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
          <CloudOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-[10px] leading-snug text-muted-foreground">{jobs.cloudStatus.message}</p>
        </div>
      </div>
    </AppShell>
  );
}

function BackLink() {
  return (
    <Link to="/jobs" className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
      <ArrowLeft className="size-3.5" aria-hidden /> Back to Jobs
    </Link>
  );
}
