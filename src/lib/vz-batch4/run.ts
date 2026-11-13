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
import { FARM, JOB_BLOBS, nextRunnableJob, runQueueJob, verifyVideoBlob } from "./farm";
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
export async function runNextQueueJob(
  projectId: string,
  onProgress?: (job: RenderQueueJob, progress: number) => void,
): Promise<QueueRunResult | null> {
  const project = readProject(projectId);
  if (!project) return null;
  const job = nextRunnableJob(project);
  if (!job) return null;

  const live = project.renderQueue?.find((entry) => entry.id === job.id);
  if (!live) return null;
  live.status = "running";
  live.progress = 0;
  live.startedAt = Date.now();
  live.error = null;
  live.attempts += 1;
  live.log.push(`run #${live.attempts} started`);
  writeProject(project);

  try {
    const outcome = await runQueueJob(project, live, (progress) => {
      live.progress = Math.round(progress * 100);
      onProgress?.(live, progress);
    });
    JOB_BLOBS.set(live.id, outcome.blob);
    const check = verifyVideoBlob(outcome.blob);
    live.status = "done";
    live.progress = 100;
    live.finishedAt = Date.now();
    live.bytes = outcome.blob.size;
    live.frames = outcome.frames;
    live.log.push(`encoded ${outcome.frames} frames · ${outcome.blob.size} bytes`, check.ok ? "verified" : `verification failed: ${check.reason}`);
  } catch (error) {
    live.status = "failed";
    live.progress = 0;
    live.finishedAt = Date.now();
    live.error = (error as Error).message;
    live.log.push(`failed: ${live.error}`);
  }

  const latest = readProject(projectId);
  if (latest) {
    const idx = (latest.renderQueue ?? []).findIndex((entry) => entry.id === live.id);
    if (idx >= 0) latest.renderQueue![idx] = live;
    writeProject(latest);
  }
  return { job: live, verified: live.status === "done", reason: live.error ?? `${live.frames ?? 0} frames` };
}

/** Output blob for a finished job, when it is still in this session. */
export function jobBlob(jobId: string): Blob | null {
  return JOB_BLOBS.get(jobId) ?? null;
}

export type { Vz4Result, Vz4Options, B4Context };
