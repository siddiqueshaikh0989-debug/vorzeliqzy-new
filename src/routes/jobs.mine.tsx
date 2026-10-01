import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Briefcase, Pencil, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { JobCard, JobForm, toInput } from "@/components/jobs/JobShared";
import { useJobs } from "@/lib/jobs/context";

export const Route = createFileRoute("/jobs/mine")({
  head: () => ({ meta: [{ title: "My Jobs — Vorzeliqzy Jobs & Gigs" }] }),
  component: MyJobs,
});

function MyJobs() {
  const jobs = useJobs();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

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

  const editing = editingId ? jobs.myJobs.find((j) => j.id === editingId) ?? null : null;

  return (
    <AppShell>
      <div className="vz-page-enter px-4 pb-8 pt-6">
        <Link to="/jobs" className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
          <ArrowLeft className="size-3.5" aria-hidden /> Back to Jobs
        </Link>
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-display text-xl font-bold tracking-tight">My Jobs</h1>
          <Link to="/jobs/create" className="vz-btn-gold inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold">
            <Plus className="size-3.5" aria-hidden /> New
          </Link>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">Only your listings, all statuses. Owner-only view.</p>

        {msg && <p className="mt-3 rounded-xl border border-teal/30 bg-teal/10 px-3 py-2 text-[11px] font-semibold text-teal">{msg}</p>}

        {editing ? (
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Editing: {editing.title}</p>
            <JobForm
              initial={{
                title: editing.title,
                description: editing.description,
                category: editing.category,
                skillsRaw: editing.skills.join(", "),
                budgetType: editing.budget.type,
                budgetRupees: editing.budget.type === "negotiable" ? "" : String(editing.budget.amountMinor / 100),
                deadline: editing.deadline ? new Date(editing.deadline).toISOString().slice(0, 10) : "",
                visibility: editing.visibility,
              }}
              submitLabel="Save changes"
              onCancel={() => setEditingId(null)}
              onSubmit={(values) => {
                const r = jobs.update(editing.id, toInput(values));
                if (r.ok) {
                  setEditingId(null);
                  setMsg("Changes saved.");
                }
                return r;
              }}
            />
          </div>
        ) : jobs.myJobs.length === 0 ? (
          <div className="vz-card mt-4 p-8 text-center">
            <Briefcase className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
            <p className="text-sm font-semibold">You haven't posted any jobs</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Post a real opportunity — nothing is seeded or fabricated.</p>
            <Link to="/jobs/create" className="vz-btn-gold mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[11px]">
              <Plus className="size-3.5" aria-hidden /> Post your first job
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-2.5" aria-label="My jobs">
            {jobs.myJobs.map((j) => (
              <li key={j.id} className="vz-card p-3.5">
                <JobCard job={j} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setEditingId(j.id)} className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[10px] font-semibold">
                    <Pencil className="size-3" aria-hidden /> Edit
                  </button>
                  {j.status !== "published" && (
                    <button type="button" onClick={() => { const r = jobs.setStatus(j.id, "published"); setMsg(r.ok ? "Published." : r.error); }} className="rounded-lg border border-teal/40 bg-teal/10 px-2.5 py-1.5 text-[10px] font-bold text-teal">
                      Publish
                    </button>
                  )}
                  {j.status === "published" && (
                    <button type="button" onClick={() => { const r = jobs.setStatus(j.id, "closed"); setMsg(r.ok ? "Closed." : r.error); }} className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-bold text-amber-400">
                      Close
                    </button>
                  )}
                  {j.status !== "archived" && (
                    <button type="button" onClick={() => { const r = jobs.setStatus(j.id, "archived"); setMsg(r.ok ? "Archived." : r.error); }} className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[10px] font-semibold">
                      Archive
                    </button>
                  )}
                  <button type="button" onClick={() => { const r = jobs.remove(j.id); setMsg(r.ok ? "Deleted." : r.error); }} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-[10px] font-semibold text-rose-400">
                    <Trash2 className="size-3" aria-hidden /> Delete
                  </button>
                  <Link to="/jobs/$jobId" params={{ jobId: j.id }} className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[10px] font-semibold">
                    View ({j.status})
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
