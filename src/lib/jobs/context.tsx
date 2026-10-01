/**
 * Vorzeliqzy — Jobs & Gigs: React context
 * ───────────────────────────────────────
 * Thin reactive layer over the jobs store using the EXISTING acting-identity
 * boundary. Emits REAL job events to the EXISTING notifications system via
 * recordNotification (no second notification engine, no fake activity).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAccount } from "@/lib/account/context";
import { resolveActingAccount } from "@/lib/creator-hub/store";
import { recordNotification } from "@/lib/notifications/store";
import type { NotificationInput } from "@/lib/notifications/types";
import {
  applyToJob,
  createJob,
  decideApplication,
  deleteJob,
  getJob,
  JOBS_CLOUD_READY,
  listApplicationsForMyJob,
  listMyApplications,
  listMyJobs,
  listPublicJobs,
  loadJobs,
  setJobStatus,
  updateJob,
  withdrawApplication,
  type ActingIdentity,
  type ApplyResult,
  type JobMutationResult,
} from "./store";
import type { Job, JobApplication, JobInput, JobStatus } from "./types";

export interface JobsContextValue {
  acting: ActingIdentity | null;
  cloudStatus: { ready: boolean; message: string };
  publicJobs: Job[];
  myJobs: Job[];
  myApplications: JobApplication[];
  getJob: (id: string) => Job | null;
  applicationsForMyJob: (jobId: string) => { ok: boolean; error: string | null; applications: JobApplication[] };
  create: (input: JobInput & { status?: JobStatus }) => JobMutationResult;
  update: (jobId: string, patch: Partial<JobInput>) => JobMutationResult;
  setStatus: (jobId: string, status: JobStatus) => JobMutationResult;
  remove: (jobId: string) => { ok: boolean; error: string | null };
  apply: (jobId: string, input: { proposal?: string | null; portfolioRef?: string | null }) => ApplyResult;
  withdraw: (jobId: string) => { ok: boolean; error: string | null };
  decide: (applicationId: string, decision: "accepted" | "rejected") => { ok: boolean; error: string | null };
  reload: () => void;
}

const JobsContext = createContext<JobsContextValue | null>(null);

export function JobsProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const [tick, setTick] = useState(0);

  const acting = useMemo(
    () =>
      resolveActingAccount({
        status: account.session.status,
        accountId: account.session.accountId,
      }),
    [account.session.status, account.session.accountId],
  );

  const reload = useCallback(() => setTick((t) => t + 1), []);

  /**
   * Emits notifications for REAL application events the owner can see.
   * Deterministic event keys keep replays idempotent in the notifications
   * store. No payment implication anywhere.
   */
  const emitApplicationEvent = useCallback(
    (
      kind: "application.received" | "application.accepted" | "application.rejected" | "application.withdrawn",
      job: Job,
      applicantName: string,
      status: "submitted" | "accepted" | "rejected" | "withdrawn",
    ) => {
      if (!acting) return;
      const recipient = kind === "application.received" ? job.ownerAccountId : acting.accountId;
      const titles: Record<typeof kind, string> = {
        "application.received": "New application",
        "application.accepted": "Application accepted",
        "application.rejected": "Application not selected",
        "application.withdrawn": "Application withdrawn",
      };
      const input: NotificationInput = {
        // Reuse the existing system.account channel for job events; the type
        // list stays unchanged (no new notification machinery invented).
        type: "system.account",
        recipientAccountId: recipient,
        recipientKind: kind === "application.received" ? job.ownerKind : acting.kind,
        eventKey: `jobs:${kind}:${job.id}:${applicantName}`,
        title: titles[kind],
        body: `"${job.title}" — ${applicantName} (${status}). Selection is not a payment.`,
        targetName: job.title,
        route: kind === "application.received" ? "/jobs/mine" : "/jobs/applications",
      };
      recordNotification(input);
    },
    [acting],
  );

  const wrappedCreate = useCallback(
    (input: JobInput & { status?: JobStatus }) => {
      if (!acting) return { ok: false, error: "Sign in required.", job: null };
      return createJob(acting, input);
    },
    [acting],
  );

  const wrappedUpdate = useCallback(
    (jobId: string, patch: Partial<JobInput>) => {
      if (!acting) return { ok: false, error: "Sign in required.", job: null };
      return updateJob(acting, jobId, patch);
    },
    [acting],
  );

  const wrappedSetStatus = useCallback(
    (jobId: string, status: JobStatus) => {
      if (!acting) return { ok: false, error: "Sign in required.", job: null };
      return setJobStatus(acting, jobId, status);
    },
    [acting],
  );

  const wrappedApply = useCallback(
    (jobId: string, input: { proposal?: string | null; portfolioRef?: string | null }) => {
      if (!acting) return { ok: false, already: false, error: "Sign in required.", application: null };
      const job = getJob(jobId);
      const result = applyToJob(acting, jobId, input);
      if (result.ok && !result.already && job) {
        emitApplicationEvent("application.received", job, acting.accountId.slice(0, 12), "submitted");
      }
      reload();
      return result;
    },
    [acting, emitApplicationEvent, reload],
  );

  const wrappedWithdraw = useCallback(
    (jobId: string) => {
      if (!acting) return { ok: false, error: "Sign in required." };
      const job = getJob(jobId);
      const result = withdrawApplication(acting, jobId);
      if (result.ok && job) {
        emitApplicationEvent("application.withdrawn", job, acting.accountId.slice(0, 12), "withdrawn");
      }
      reload();
      return result;
    },
    [acting, emitApplicationEvent, reload],
  );

  const wrappedDecide = useCallback(
    (applicationId: string, decision: "accepted" | "rejected") => {
      if (!acting) return { ok: false, error: "Sign in required." };
      const before = loadJobs();
      const result = decideApplication(acting, applicationId, decision);
      if (result.ok) {
        // Find the job whose application this was (owner notification).
        const app = listMyApplications(acting).find((a) => a.id === applicationId);
        const job = app ? before.find((j) => j.id === app.jobId) : undefined;
        if (job) {
          emitApplicationEvent(
            decision === "accepted" ? "application.accepted" : "application.rejected",
            job,
            app!.applicantName,
            decision,
          );
        }
      }
      reload();
      return result;
    },
    [acting, emitApplicationEvent, reload],
  );

  const value = useMemo<JobsContextValue>(
    () => ({
      acting,
      cloudStatus: {
        ready: JOBS_CLOUD_READY,
        message: JOBS_CLOUD_READY
          ? "Cloud jobs connected."
          : "Jobs & applications are available on this device.",
      },
      publicJobs: listPublicJobs(),
      myJobs: acting ? listMyJobs(acting) : [],
      myApplications: acting ? listMyApplications(acting) : [],
      getJob: (id: string) => getJob(id),
      applicationsForMyJob: (jobId: string) =>
        acting ? listApplicationsForMyJob(acting, jobId) : { ok: false, error: "Sign in required.", applications: [] },
      create: wrappedCreate,
      update: wrappedUpdate,
      setStatus: wrappedSetStatus,
      remove: (jobId: string) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = deleteJob(acting, jobId);
        reload();
        return r;
      },
      apply: wrappedApply,
      withdraw: wrappedWithdraw,
      decide: wrappedDecide,
      reload,
    }),
    [
      acting,
      tick,
      wrappedCreate,
      wrappedUpdate,
      wrappedSetStatus,
      wrappedApply,
      wrappedWithdraw,
      wrappedDecide,
      reload,
    ],
  );

  return <JobsContext.Provider value={value}>{children}</JobsContext.Provider>;
}

export function useJobs(): JobsContextValue {
  const ctx = useContext(JobsContext);
  if (!ctx) throw new Error("useJobs must be used inside <JobsProvider>");
  return ctx;
}
