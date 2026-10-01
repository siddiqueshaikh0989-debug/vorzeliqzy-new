import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Briefcase, Clock, Wallet } from "lucide-react";
import { JOB_BUDGET_TYPES, JOB_CATEGORIES, type Job, type JobBudgetType } from "@/lib/jobs/types";

/** Formats paise → "₹1,234" style; no fees are ever computed (brief §22). */
export function formatBudget(budget: { type: JobBudgetType; amountMinor: number }): string {
  if (budget.type === "negotiable") return "Negotiable";
  const rupees = budget.amountMinor / 100;
  const formatted = rupees.toLocaleString("en-IN", { maximumFractionDigits: 0 });
  return `${budget.type === "hourly" ? "₹" + formatted + "/hr" : "₹" + formatted}`;
}

export function formatDeadline(deadline: number | null): string | null {
  if (!deadline) return null;
  return new Date(deadline).toLocaleDateString();
}

const statusStyles: Record<Job["status"], string> = {
  draft: "bg-amber-500/15 text-amber-400",
  published: "bg-teal/15 text-teal",
  closed: "bg-surface-raised text-muted-foreground",
  archived: "bg-surface-raised text-muted-foreground",
};

export function JobCard({ job }: { job: Job }) {
  return (
    <Link to="/jobs/$jobId" params={{ jobId: job.id }} className="vz-card block p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{job.title}</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {job.category} · {job.skills.slice(0, 3).join(", ")}
            {job.skills.length > 3 ? ` +${job.skills.length - 3}` : ""}
          </p>
        </div>
        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusStyles[job.status]}`}>
          {job.status}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 font-semibold text-gold">
          <Wallet className="size-3" aria-hidden /> {formatBudget(job.budget)}
        </span>
        {job.deadline && (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" aria-hidden /> {formatDeadline(job.deadline)}
          </span>
        )}
      </div>
    </Link>
  );
}

export interface JobFormValues {
  title: string;
  description: string;
  category: (typeof JOB_CATEGORIES)[number];
  skillsRaw: string;
  budgetType: JobBudgetType;
  budgetRupees: string;
  deadline: string;
  visibility: "public" | "private";
}

export const emptyJobForm: JobFormValues = {
  title: "",
  description: "",
  category: "Video Editing",
  skillsRaw: "",
  budgetType: "fixed",
  budgetRupees: "",
  deadline: "",
  visibility: "public",
};

export function toInput(values: JobFormValues): import("@/lib/jobs/types").JobInput {
  const amountMinor =
    values.budgetType === "negotiable"
      ? 0
      : Math.round(parseFloat(values.budgetRupees || "0") * 100);
  return {
    title: values.title,
    description: values.description,
    category: values.category,
    skills: values.skillsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10),
    budget: { type: values.budgetType, amountMinor: Number.isFinite(amountMinor) ? amountMinor : 0 },
    deadline: values.deadline ? new Date(values.deadline).getTime() : null,
    visibility: values.visibility,
  };
}

const inputCls =
  "w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground";

export function JobForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: JobFormValues;
  submitLabel: string;
  onSubmit: (values: JobFormValues) => { ok: boolean; error: string | null };
  onCancel?: () => void;
}) {
  const [v, setV] = useState<JobFormValues>(initial ?? emptyJobForm);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof JobFormValues>(k: K, val: JobFormValues[K]) =>
    setV((prev) => ({ ...prev, [k]: val }));

  const deadlineMin = useMemo(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10), []);

  return (
    <div className="vz-card space-y-2.5 p-3.5">
      <input className={inputCls} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Title (min 6 characters)" maxLength={90} aria-label="Job title" />
      <textarea className={`${inputCls} min-h-24`} value={v.description} onChange={(e) => set("description", e.target.value)} placeholder="Describe the work, deliverables and requirements (min 30 characters)" maxLength={3000} aria-label="Job description" />

      <label className="block text-[11px] font-semibold text-muted-foreground">
        Category
        <select className={`mt-1 ${inputCls}`} value={v.category} onChange={(e) => set("category", e.target.value as JobFormValues["category"])}>
          {JOB_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </label>

      <input className={inputCls} value={v.skillsRaw} onChange={(e) => set("skillsRaw", e.target.value)} placeholder="Skills (comma-separated, max 10)" aria-label="Skills" />

      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Budget type">
        {JOB_BUDGET_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={v.budgetType === t}
            onClick={() => set("budgetType", t)}
            className={
              v.budgetType === t
                ? "rounded-xl border border-gold/40 bg-gold/10 px-2 py-2 text-[10px] font-bold capitalize text-gold"
                : "rounded-xl border border-border bg-surface px-2 py-2 text-[10px] capitalize text-muted-foreground"
            }
          >
            {t}
          </button>
        ))}
      </div>
      {v.budgetType !== "negotiable" && (
        <label className="block text-[11px] font-semibold text-muted-foreground">
          Budget (₹) — your stated budget only, no payments are processed
          <input className={`mt-1 ${inputCls}`} value={v.budgetRupees} onChange={(e) => set("budgetRupees", e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="e.g. 2500" aria-label="Budget amount in rupees" />
        </label>
      )}

      <label className="block text-[11px] font-semibold text-muted-foreground">
        Deadline (optional)
        <input type="date" min={deadlineMin} className={`mt-1 ${inputCls}`} value={v.deadline} onChange={(e) => set("deadline", e.target.value)} aria-label="Deadline" />
      </label>

      <div className="flex gap-1.5">
        {(["public", "private"] as const).map((vis) => (
          <button
            key={vis}
            type="button"
            aria-pressed={v.visibility === vis}
            onClick={() => set("visibility", vis)}
            className={
              v.visibility === vis
                ? "flex-1 rounded-xl border border-teal/40 bg-teal/10 px-2 py-2 text-[10px] font-bold capitalize text-teal"
                : "flex-1 rounded-xl border border-border bg-surface px-2 py-2 text-[10px] capitalize text-muted-foreground"
            }
          >
            {vis}
          </button>
        ))}
      </div>

      {error && <p className="text-[11px] font-semibold text-rose-400">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setError(null);
            const r = onSubmit(v);
            if (!r.ok) setError(r.error ?? "Could not save.");
          }}
          className="vz-btn-gold flex-1 rounded-xl px-4 py-2.5 text-xs font-bold"
        >
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold">
            Cancel
          </button>
        )}
      </div>
      <p className="flex items-center gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
        <Briefcase className="size-3 shrink-0" aria-hidden />
        Listings stay on this device. No payments, fees or messaging — applicants are selected by
        the job owner only.
      </p>
    </div>
  );
}
