/**
 * Batch 4 dispatcher.
 *
 * `runVz4` routes a feature id to its real handler. Ids without a handler
 * return the honest reason from the catalogue instead of a fake result.
 */
import type { AnimProject, RenderQueueJob } from "../animation-studio/types";
import { readProject, writeProject } from "./context";
import { BLOCK_REASON, DONE_IDS, vz4Status, type Vz4Status } from "./catalog";
import type { B4Context, Vz4Options, Vz4Result } from "./context";
import { EDITING } from "./editing";
import {
  FARM,
  JOB_BLOBS,
  cacheJobBlob,
  markDeadlockedJobs,
  nextRunnableJob,
  recoverInterruptedJobs,
  runQueueJob,
  verifyVideoBlob,
} from "./farm";

export { recoverInterruptedJobs } from "./farm";

import { loadRenderBlob, saveRenderBlob } from "./render-store";
import { INTEROP } from "./interop";

type Handler = (ctx: B4Context, project: AnimProject, opts: Vz4Options) => Vz4Result | Promise<Vz4Result>;

export const VZ4_HANDLERS: Record<string, Handler> = { ...EDITING, ...FARM, ...INTEROP };

export function hasVz4Handler(id: string): boolean {
  return typeof VZ4_HANDLERS[id] === "function";
}

export function implementedIds(): string[] {
  return Object.keys(VZ4_HANDLERS).sort();
}

export async function runVz4(
  id: string,
  ctx: B4Context,
  project: AnimProject,
  options: Vz4Options = {},
): Promise<Vz4Result> {
  if (!DONE_IDS.has(id)) {
    const status: Vz4Status = vz4Status(id);
    return {
      summary:
        status === "config"
          ? "This tool is not available in this build — it needs an external application or native library."
          : "This tool is not available in this build — it needs infrastructure VZ Animation does not have here.",
      note: BLOCK_REASON[status === "done" ? "blocked" : status],
    };
  }
  const handler = VZ4_HANDLERS[id];
  if (!handler) {
    return { summary: `No implementation is registered for ${id}.`, note: "This is a catalogue/implementation mismatch — report it." };
  }
  try {
    return await handler(ctx, project, options);
  } catch (error) {
    return { summary: `${id} failed: ${(error as Error).message}`, note: "The tool stopped instead of producing a partial result." };
  }
}

export interface QueueRunResult {
  job: RenderQueueJob;
  verified: boolean;
  reason: string;
}

/**
 * Encode the next runnable job of a project and persist its real metadata.
 * Returns null when the queue has nothing runnable.
 */
/** Write one job back onto the newest stored project, never a stale snapshot. */
function patchJob(projectId: string, jobId: string, mutate: (job: RenderQueueJob) => void): RenderQueueJob | null {
  const latest = readProject(projectId);
  if (!latest) return null;
  const job = (latest.renderQueue ?? []).find((entry) => entry.id === jobId);
  if (!job) return null;
  mutate(job);
  writeProject(latest);
  return job;
}

export async function runNextQueueJob(
  projectId: string,
  onProgress?: (job: RenderQueueJob, progress: number) => void,
): Promise<QueueRunResult | null> {
  const project = readProject(projectId);
  if (!project) return null;

  /* Requeue jobs orphaned by a reload, and fail jobs whose dependency died. */
  if (recoverInterruptedJobs(project)) writeProject(project);

  const job = nextRunnableJob(project);
  if (!job) return null;

  const live = patchJob(projectId, job.id, (entry) => {
    entry.status = "running";
    entry.progress = 0;
    entry.startedAt = Date.now();
    entry.error = null;
    entry.attempts += 1;
    entry.log.push(`run #${entry.attempts} started`);
  });
  if (!live) return null;

  let lastWritten = -1;
  try {
    const outcome = await runQueueJob(project, live, (progress) => {
      live.progress = Math.round(progress * 100);
      onProgress?.(live, progress);
      /* Heartbeat so a reload shows near-real progress and stale runs are visible. */
      if (live.progress >= lastWritten + 25) {
        lastWritten = live.progress - (live.progress % 25);
        patchJob(projectId, live.id, (entry) => {
          entry.progress = live.progress;
          entry.startedAt = live.startedAt;
        });
      }
    });
    cacheJobBlob(live.id, outcome.blob);
    const check = verifyVideoBlob(outcome.blob);
    const finished = patchJob(projectId, live.id, (entry) => {
      entry.status = "done";
      entry.progress = 100;
      entry.finishedAt = Date.now();
      entry.bytes = outcome.blob.size;
      entry.frames = outcome.frames;
      entry.audioCues = outcome.audioCues;
      entry.log.push(
        `encoded ${outcome.frames} frames · ${outcome.blob.size} bytes`,
        outcome.audioCues ? `${outcome.audioCues} audio cue(s) mixed` : "no audio cues in this scene",
        check.ok ? "verified" : `verification failed: ${check.reason}`,
      );
    });
    if (finished) Object.assign(live, finished);
    /* Bytes go to IndexedDB so the render survives a reload. */
    const stored = await saveRenderBlob(live.id, outcome.blob);
    if (!stored) {
      patchJob(projectId, live.id, (entry) => {
        entry.log.push("file kept in memory only (IndexedDB unavailable)");
      });
    }
  } catch (error) {
    const message = (error as Error).message;
    patchJob(projectId, live.id, (entry) => {
      entry.status = "failed";
      entry.progress = 0;
      entry.finishedAt = Date.now();
      entry.error = message;
      entry.log.push(`failed: ${message}`);
    });
    live.status = "failed";
    live.error = message;
    /* Anything waiting on this job can never run now. */
    patchJob(projectId, live.id, () => {});
    const after = readProject(projectId);
    if (after && markDeadlockedJobs(after)) writeProject(after);
  }

  return { job: live, verified: live.status === "done", reason: live.error ?? `${live.frames ?? 0} frames` };
}

/** Output blob for a finished job, when it is still in this session. */
export function jobBlob(jobId: string): Blob | null {
  return JOB_BLOBS.get(jobId) ?? null;
}

/** Output blob for a finished job, from memory or from IndexedDB after a reload. */
export async function loadJobBlob(jobId: string): Promise<Blob | null> {
  const cached = JOB_BLOBS.get(jobId);
  if (cached) return cached;
  const stored = await loadRenderBlob(jobId);
  if (stored) cacheJobBlob(jobId, stored);
  return stored;
}

export type { Vz4Result, Vz4Options, B4Context };
