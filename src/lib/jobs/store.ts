/**
 * Vorzeliqzy — Jobs & Gigs Foundation: store
 * ──────────────────────────────────────────
 * Ownership & authorization (brief §8) — enforced here, the single boundary:
 *  - acting identity comes from resolveActingAccount (session acc_* else
 *    device usr_*); client-supplied IDs are never trusted for authorization.
 *  - only the OWNER may edit/publish/unpublish/close/archive or view an
 *    application list for their jobs;
 *  - only the APPLICANT may withdraw their own application;
 *  - self-application is rejected; duplicate ACTIVE applications per
 *    (applicant, job) are prevented; repeated withdrawal is idempotent.
 *
 * NO payments, NO fees, NO messaging. Application status changes are owner
 * selection only and never imply money moved (brief §22).
 */

import { JOBS_STORAGE_KEYS, parseApplicationSafe, parseJobSafe, type Job, type JobApplication, type JobInput, type JobStatus } from "./types";
import { resolveActingAccount } from "@/lib/creator-hub/store";
import { cloudBackend } from "@/lib/account/backend";

/** Honest cloud scope — always "local" until the ONE backend is configured. */
export const JOBS_CLOUD_READY = cloudBackend.isConfigured;

/* ─── Safe storage (same guards as every other vz_ store) ───────────────── */

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("");
}

export type ActingIdentity = NonNullable<ReturnType<typeof resolveActingAccount>>;

/* ─── Jobs: CRUD + lifecycle ────────────────────────────────────────────── */

export function loadJobs(): Job[] {
  return readJSON<unknown[]>(JOBS_STORAGE_KEYS.jobs, [])
    .map(parseJobSafe)
    .filter((j): j is Job => j !== null);
}

function saveJobs(list: Job[]): boolean {
  return writeJSON(JOBS_STORAGE_KEYS.jobs, list);
}

export function getJob(id: string): Job | null {
  return loadJobs().find((j) => j.id === id) ?? null;
}

export interface JobMutationResult {
  ok: boolean;
  error: string | null;
  job: Job | null;
}

/** Creates a job (draft by default). Persistence-ready validation up front. */
export function createJob(
  acting: ActingIdentity,
  input: JobInput & { status?: JobStatus },
): JobMutationResult {
  const job: Job = {
    id: randomId("job_"),
    ownerAccountId: acting.accountId,
    ownerKind: acting.kind,
    ownerName: acting.accountId.slice(0, 12),
    title: input.title,
    description: input.description,
    category: input.category,
    skills: input.skills,
    budget: input.budget,
    deadline: input.deadline,
    status: input.status ?? "draft",
    visibility: input.visibility,
    contentStatus: "active",
    scope: JOBS_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    publishedAt: null,
  };
  if (!saveJobs([job, ...loadJobs()])) {
    return { ok: false, error: "Storage unavailable — job not saved.", job: null };
  }
  return { ok: true, error: null, job };
}

const OWNER_ONLY = "Only the job owner can do that.";

/** Owner-only edit. Content edits never destroy history (updatedAt bumped). */
export function updateJob(
  acting: ActingIdentity,
  jobId: string,
  patch: Partial<JobInput>,
): JobMutationResult {
  const jobs = loadJobs();
  const idx = jobs.findIndex((j) => j.id === jobId);
  if (idx === -1) return { ok: false, error: "Job not found.", job: null };
  const job = jobs[idx]!;
  if (job.ownerAccountId !== acting.accountId) return { ok: false, error: OWNER_ONLY, job: null };
  const next: Job = {
    ...job,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.category !== undefined ? { category: patch.category } : {}),
    ...(patch.skills !== undefined ? { skills: patch.skills } : {}),
    ...(patch.budget !== undefined ? { budget: patch.budget } : {}),
    ...(patch.deadline !== undefined ? { deadline: patch.deadline } : {}),
    ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
    updatedAt: Date.now(),
  };
  const copy = [...jobs];
  copy[idx] = next;
  if (!saveJobs(copy)) return { ok: false, error: "Storage unavailable.", job: null };
  return { ok: true, error: null, job: next };
}

/** Owner-only lifecycle transitions. Repeated publish is a no-op (idempotent). */
export function setJobStatus(
  acting: ActingIdentity,
  jobId: string,
  status: JobStatus,
): JobMutationResult {
  const jobs = loadJobs();
  const idx = jobs.findIndex((j) => j.id === jobId);
  if (idx === -1) return { ok: false, error: "Job not found.", job: null };
  const job = jobs[idx]!;
  if (job.ownerAccountId !== acting.accountId) return { ok: false, error: OWNER_ONLY, job: null };
  if (job.status === status) {
    return { ok: true, error: null, job }; // idempotent
  }
  const next: Job = {
    ...job,
    status,
    publishedAt: status === "published" ? (job.publishedAt ?? Date.now()) : job.publishedAt,
    updatedAt: Date.now(),
  };
  const copy = [...jobs];
  copy[idx] = next;
  if (!saveJobs(copy)) return { ok: false, error: "Storage unavailable.", job: null };
  return { ok: true, error: null, job: next };
}

export function deleteJob(acting: ActingIdentity, jobId: string): { ok: boolean; error: string | null } {
  const jobs = loadJobs();
  const job = jobs.find((j) => j.id === jobId);
  if (!job) return { ok: false, error: "Job not found." };
  if (job.ownerAccountId !== acting.accountId) return { ok: false, error: OWNER_ONLY };
  if (!saveJobs(jobs.filter((j) => j.id !== jobId))) return { ok: false, error: "Storage unavailable." };
  return { ok: true, error: null };
}

/* ─── Discovery (public = published + public + active only) ─────────────── */

export function isPubliclyVisible(job: Job): boolean {
  return (
    job.status === "published" &&
    job.visibility === "public" &&
    job.contentStatus === "active"
  );
}

export function listPublicJobs(): Job[] {
  return loadJobs().filter(isPubliclyVisible);
}

/** Owner's own jobs (all statuses — drafts included, owner-only view). */
export function listMyJobs(acting: ActingIdentity): Job[] {
  return loadJobs()
    .filter((j) => j.ownerAccountId === acting.accountId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/* ─── Applications ──────────────────────────────────────────────────────── */

export function loadApplications(): JobApplication[] {
  return readJSON<unknown[]>(JOBS_STORAGE_KEYS.applications, [])
    .map(parseApplicationSafe)
    .filter((a): a is JobApplication => a !== null);
}

function saveApplications(list: JobApplication[]): boolean {
  return writeJSON(JOBS_STORAGE_KEYS.applications, list);
}

export interface ApplyResult {
  ok: boolean;
  already: boolean;
  error: string | null;
  application: JobApplication | null;
}

/** Applies/expresses interest. Self-application and duplicates are blocked. */
export function applyToJob(
  acting: ActingIdentity,
  jobId: string,
  input: { proposal?: string | null | undefined; portfolioRef?: string | null | undefined },
): ApplyResult {
  const job = getJob(jobId);
  if (!job) return { ok: false, already: false, error: "Job not found.", application: null };
  if (job.ownerAccountId === acting.accountId) {
    return { ok: false, already: false, error: "You cannot apply to your own job.", application: null };
  }
  if (!isPubliclyVisible(job)) {
    return { ok: false, already: false, error: "This job is not accepting applications.", application: null };
  }
  const id = `app:${jobId}:${acting.accountId}`;
  const existing = loadApplications().find((a) => a.id === id);
  if (existing && existing.status !== "withdrawn") {
    return { ok: true, already: true, error: null, application: existing }; // idempotent
  }
  const application: JobApplication = {
    id,
    jobId,
    applicantAccountId: acting.accountId,
    applicantKind: acting.kind,
    applicantName: acting.accountId.slice(0, 12),
    proposal: input.proposal?.trim() || null,
    portfolioRef: input.portfolioRef?.trim() || null,
    status: "submitted",
    scope: JOBS_CLOUD_READY ? "cloud" : "local",
    createdAt: existing?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
  };
  const list = loadApplications();
  const next = existing
    ? list.map((a) => (a.id === id ? application : a)) // resubmit after withdrawal
    : [...list, application];
  if (!saveApplications(next)) return { ok: false, already: false, error: "Storage unavailable.", application: null };
  return { ok: true, already: false, error: null, application };
}

/** Applicant-only withdrawal; idempotent on repeats. */
export function withdrawApplication(
  acting: ActingIdentity,
  jobId: string,
): { ok: boolean; error: string | null } {
  const id = `app:${jobId}:${acting.accountId}`;
  const list = loadApplications();
  const existing = list.find((a) => a.id === id);
  if (!existing || existing.status === "withdrawn") return { ok: true, error: null }; // idempotent
  if (existing.applicantAccountId !== acting.accountId) {
    return { ok: false, error: "Only the applicant can withdraw." };
  }
  const next = list.map((a) => (a.id === id ? { ...a, status: "withdrawn" as const, updatedAt: Date.now() } : a));
  if (!saveApplications(next)) return { ok: false, error: "Storage unavailable." };
  return { ok: true, error: null };
}

/** Owner-only application decision (accepted/rejected). NEVER a payment event. */
export function decideApplication(
  acting: ActingIdentity,
  applicationId: string,
  decision: "accepted" | "rejected",
): { ok: boolean; error: string | null } {
  const list = loadApplications();
  const existing = list.find((a) => a.id === applicationId);
  if (!existing) return { ok: false, error: "Application not found." };
  const job = getJob(existing.jobId);
  if (!job) return { ok: false, error: "Job not found." };
  if (job.ownerAccountId !== acting.accountId) return { ok: false, error: OWNER_ONLY };
  if (existing.status === decision) return { ok: true, error: null }; // idempotent
  const next = list.map((a) => (a.id === applicationId ? { ...a, status: decision, updatedAt: Date.now() } : a));
  if (!saveApplications(next)) return { ok: false, error: "Storage unavailable." };
  return { ok: true, error: null };
}

/** Applicant's own applications (all statuses). */
export function listMyApplications(acting: ActingIdentity): JobApplication[] {
  return loadApplications()
    .filter((a) => a.applicantAccountId === acting.accountId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Owner-only: applications for one of MY jobs. */
export function listApplicationsForMyJob(acting: ActingIdentity, jobId: string): { ok: boolean; error: string | null; applications: JobApplication[] } {
  const job = getJob(jobId);
  if (!job) return { ok: false, error: "Job not found.", applications: [] };
  if (job.ownerAccountId !== acting.accountId) return { ok: false, error: OWNER_ONLY, applications: [] };
  return {
    ok: true,
    error: null,
    applications: loadApplications()
      .filter((a) => a.jobId === jobId)
      .sort((a, b) => b.createdAt - a.createdAt),
  };
}

/** Deterministic event key for the notifications layer (real event only). */
export function applicationEventKey(application: JobApplication): string {
  return `${application.jobId}:${application.applicantAccountId}:${application.status}`;
}
