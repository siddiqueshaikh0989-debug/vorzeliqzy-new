/**
 * Vorzeliqzy — Jobs & Gigs Foundation: data models
 * ───────────────────────────────────────────────
 * Local-first creator-jobs foundation on the EXISTING infrastructure:
 *  - Identity: the existing acting-identity boundary (session acc_* else
 *    legacy device usr_*). No second identity/profile system.
 *  - Cloud: datasets added to the ONE CLOUD_DATASETS list (additive); the ONE
 *    CloudBackend seam stays unconfigured → everything is DEVICE-LOCAL.
 *  - NO payments: a budget is the poster's stated budget only — it is never a
 *    transaction, no fees are calculated, nothing is paid (brief §6, §22).
 *  - NO messaging: proposals are single texts, not conversations (brief §23).
 */

import { z } from "zod";

/* ─── Categories (only creator-relevant, supported services) ─────────────── */

export const JOB_CATEGORIES = [
  "Video Editing",
  "Photo Editing",
  "Animation",
  "Audio",
  "Graphic Design",
  "Templates",
  "Effects",
  "Thumbnails",
  "Other Creator Services",
] as const;
export type JobCategory = (typeof JOB_CATEGORIES)[number];

/* ─── Lifecycle & visibility ─────────────────────────────────────────────── */

/** Clean lifecycle: only `published` jobs appear in public discovery. */
export type JobStatus = "draft" | "published" | "closed" | "archived";

/** Moderation-ready content status (brief §18); no automated moderation. */
export type JobContentStatus = "active" | "hidden" | "removed";

export type JobVisibility = "public" | "private";

/* ─── Budget (honest representation; integer paise internally) ───────────── */

export const JOB_BUDGET_TYPES = ["fixed", "hourly", "negotiable"] as const;
export type JobBudgetType = (typeof JOB_BUDGET_TYPES)[number];

export interface JobBudget {
  type: JobBudgetType;
  /** Minor units (paise). 0 for negotiable. Never negative. */
  amountMinor: number;
}

/* ─── The job record ─────────────────────────────────────────────────────── */

export interface Job {
  /** Deterministic-friendly id: job_<base32> (stable, unique). */
  id: string;
  /** Poster = existing acting identity (acc_* session or usr_* device). */
  ownerAccountId: string;
  ownerKind: "session-account" | "local-identity";
  ownerName: string; // display cache, never a new profile system
  title: string;
  description: string;
  category: JobCategory;
  skills: string[];
  budget: JobBudget;
  /** Optional deadline (epoch ms). */
  deadline: number | null;
  status: JobStatus;
  visibility: JobVisibility;
  contentStatus: JobContentStatus;
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
  publishedAt: number | null;
}

/* ─── Applications / interest (separate records, never counters) ─────────── */

export type ApplicationStatus = "submitted" | "withdrawn" | "accepted" | "rejected";

export interface JobApplication {
  /** Deterministic: app:<jobId>:<applicantId> (idempotency, brief §17). */
  id: string;
  jobId: string;
  applicantAccountId: string;
  applicantKind: "session-account" | "local-identity";
  applicantName: string;
  /** Single proposal text — NOT a messaging thread. */
  proposal: string | null;
  /** Portfolio/reference link or existing-app reference (no upload pipeline). */
  portfolioRef: string | null;
  status: ApplicationStatus;
  /** accepted/rejected = owner selection ONLY — never implies payment. */
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

/* ─── Storage keys (vz_ convention, versioned) ───────────────────────────── */

export const JOBS_STORAGE_KEYS = {
  jobs: "vz_jobs.items.v1",
  applications: "vz_jobs.applications.v1",
} as const;

/* ─── Zod validation (brief §4, §17) ─────────────────────────────────────── */

const actingId = z.string().min(3).max(64);

export const jobBudgetSchema = z
  .object({
    type: z.enum(JOB_BUDGET_TYPES),
    amountMinor: z.number().int("Budget must be whole paise").min(0, "Budget cannot be negative").max(1_000_000_00, "Budget exceeds ₹10,00,000"),
  })
  .refine((b) => b.type === "negotiable" || b.amountMinor > 0, {
    message: "Fixed/hourly budgets need an amount greater than zero",
    path: ["amountMinor"],
  });

export const jobSchema = z.object({
  id: z.string().min(3).max(64),
  ownerAccountId: actingId,
  ownerKind: z.enum(["session-account", "local-identity"]),
  ownerName: z.string().trim().min(1).max(40),
  title: z.string().trim().min(6, "Title must be at least 6 characters").max(90),
  description: z.string().trim().min(30, "Description must be at least 30 characters").max(3000),
  category: z.enum(JOB_CATEGORIES),
  skills: z.array(z.string().trim().min(1).max(24)).max(10),
  budget: jobBudgetSchema,
  deadline: z.number().int().positive().nullable(),
  status: z.enum(["draft", "published", "closed", "archived"]),
  visibility: z.enum(["public", "private"]),
  contentStatus: z.enum(["active", "hidden", "removed"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
  publishedAt: z.number().int().positive().nullable(),
});

export const jobApplicationSchema = z.object({
  id: z.string().min(5).max(200),
  jobId: z.string().min(3),
  applicantAccountId: actingId,
  applicantKind: z.enum(["session-account", "local-identity"]),
  applicantName: z.string().trim().min(1).max(40),
  proposal: z.string().trim().max(1500).nullable(),
  portfolioRef: z.string().trim().max(200).nullable(),
  status: z.enum(["submitted", "withdrawn", "accepted", "rejected"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/** Draft-input validation used by the create/edit form (before persistence). */
export const jobInputSchema = z.object({
  title: z.string().trim().min(6, "Title must be at least 6 characters").max(90),
  description: z.string().trim().min(30, "Description must be at least 30 characters").max(3000),
  category: z.enum(JOB_CATEGORIES),
  skills: z.array(z.string().trim().min(1).max(24)).max(10, "Maximum 10 skills"),
  budget: jobBudgetSchema,
  deadline: z
    .number()
    .int()
    .positive("Deadline must be in the future")
    .nullable(),
  visibility: z.enum(["public", "private"]),
});

export type JobInput = z.infer<typeof jobInputSchema>;

export function parseJobSafe(raw: unknown): Job | null {
  const r = jobSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseApplicationSafe(raw: unknown): JobApplication | null {
  const r = jobApplicationSchema.safeParse(raw);
  return r.success ? r.data : null;
}
