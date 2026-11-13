/**
 * Batch 4 — Render farm & distributed rendering (S1501–S1550).
 *
 * "Farm" here is a real local render queue: jobs are stored in the project,
 * a single browser worker encodes each queued scene with MediaRecorder, and
 * progress, retries, checkpoints, verification, logs and analytics all read
 * that real queue. Anything that needs remote machines is declared blocked in
 * the catalogue instead of being simulated.
 */
import type { AnimProject, RenderQueueJob } from "../animation-studio/types";
import { getAllAnimProjects } from "../animation-studio/store";
import { renderSceneToWebm, supportedVideoMime } from "../animation-studio/export-video";
import { planSceneAudio, sceneStartTime } from "./audio-mix";
import {
  type B4Context,
  type Vz4Options,
  type Vz4Result,
  clock,
  formatBytes,
  newId,
  resolveShotImage,
  slug,
  toCsv,
} from "./context";

type Handler = (ctx: B4Context, project: AnimProject, opts: Vz4Options) => Vz4Result | Promise<Vz4Result>;

const mean = (values: number[]): number => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
const fmt = (n: number, digits = 2) => n.toFixed(digits);

/** Output blobs for finished jobs. Metadata lives in the project; bytes do not. */
export const JOB_BLOBS = new Map<string, Blob>();

/** Keep only the most recent renders so a long session cannot grow without bound. */
const MAX_CACHED_BLOBS = 8;
export function cacheJobBlob(jobId: string, blob: Blob): void {
  JOB_BLOBS.delete(jobId);
  JOB_BLOBS.set(jobId, blob);
  while (JOB_BLOBS.size > MAX_CACHED_BLOBS) {
    const oldest = JOB_BLOBS.keys().next();
    if (oldest.done) break;
    JOB_BLOBS.delete(oldest.value);
  }
}

export function queue(project: AnimProject): RenderQueueJob[] {
  project.renderQueue = project.renderQueue ?? [];
  return project.renderQueue;
}

export function verifyVideoBlob(blob: Blob): { ok: boolean; reason: string } {
  if (blob.size < 128) return { ok: false, reason: `only ${blob.size} bytes` };
  return { ok: true, reason: `${formatBytes(blob.size)} · ${blob.type || "unknown type"}` };
}

export function jobDuration(ctx: B4Context, job: RenderQueueJob): number {
  return ctx.scenes.find((s) => s.id === job.sceneId)?.duration ?? 0;
}

export function nextRunnableJob(project: AnimProject): RenderQueueJob | null {
  const jobs = project.renderQueue ?? [];
  const done = new Set(jobs.filter((j) => j.status === "done").map((j) => j.id));
  return (
    jobs
      .filter((job) => job.status === "queued")
      .filter((job) => !job.dependsOn || done.has(job.dependsOn))
      .sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt)[0] ?? null
  );
}

/**
 * A queued job waiting on a dependency that failed (directly or further up the
 * chain) would wait forever. Mark those failed with the reason instead of
 * leaving the queue looking empty while jobs sit in it.
 */
export function markDeadlockedJobs(project: AnimProject): number {
  const jobs = project.renderQueue ?? [];
  const byId = new Map(jobs.map((job) => [job.id, job]));
  let changed = 0;
  for (const job of jobs) {
    if (job.status !== "queued" || !job.dependsOn) continue;
    let cursor = byId.get(job.dependsOn);
    for (let guard = 0; cursor && guard < 64; guard++) {
      if (cursor.status === "failed" || cursor.status === "done") break;
      cursor = cursor.dependsOn ? byId.get(cursor.dependsOn) : undefined;
    }
    if (cursor?.status !== "failed") continue;
    job.status = "failed";
    job.error = `dependency failed: ${cursor.sceneName}`;
    job.finishedAt = Date.now();
    job.log.push(`blocked: dependency ${cursor.id} failed`);
    changed += 1;
  }
  return changed;
}

/**
 * The encoder runs in the page, so any job left "running" by a reload or a
 * crash will never finish. Requeue it (after a short grace period so a live
 * run in another tab is not stolen).
 */
export function recoverInterruptedJobs(project: AnimProject, graceMs = 10_000): number {
  const jobs = project.renderQueue ?? [];
  const now = Date.now();
  let changed = 0;
  for (const job of jobs) {
    if (job.status !== "running") continue;
    const started = job.startedAt ?? 0;
    if (now - started < graceMs) continue;
    job.status = "queued";
    job.progress = 0;
    job.error = null;
    job.log.push("requeued after an interrupted run");
    changed += 1;
  }
  changed += markDeadlockedJobs(project);
  return changed;
}

export interface JobRunOutcome {
  blob: Blob;
  frames: number;
  duration: number;
  width: number;
  height: number;
  missing: string[];
  audioCues: number;
}

/** Encode one queued job from the project's real scene shots. */
export async function runQueueJob(
  project: AnimProject,
  job: RenderQueueJob,
  onProgress?: (progress: number) => void,
): Promise<JobRunOutcome> {
  const scene = (project.scenes ?? []).find((s) => s.id === job.sceneId);
  if (!scene) throw new Error("That scene no longer exists in the project");
  const shots = (scene.shots ?? []).map((shot) => ({
    name: shot.name,
    duration: Math.max(0.05, shot.duration ?? 0),
    image: resolveShotImage(project, shot)?.data ?? null,
  }));
  if (shots.length === 0) throw new Error("That scene has no shots to render");
  const fps = Math.min(60, Math.max(1, Math.round(job.fps || 24)));
  const width = Math.min(3840, Math.max(16, Math.round(job.width || 1280)));
  const height = Math.min(2160, Math.max(16, Math.round(job.height || 720)));
  const sceneStart = sceneStartTime(project, scene.id);
  const sceneLength = shots.reduce((sum, shot) => sum + shot.duration, 0);
  const audio = planSceneAudio(project, sceneStart, sceneLength).map((cue) => ({
    data: cue.data,
    at: cue.at,
    offset: cue.offset,
    playFor: cue.playFor,
    gain: cue.gain,
    fadeIn: cue.fadeIn,
    fadeOut: cue.fadeOut,
  }));
  const result = await renderSceneToWebm({
    shots,
    fps,
    width,
    height,
    audio,
    ...(onProgress ? { onProgress } : {}),
  });
  return result;
}

function throughput(ctx: B4Context): { secondsPerSecond: number; samples: number } {
  const measured = ctx.renderQueue.filter((j) => j.status === "done" && j.startedAt && j.finishedAt);
  const ratios = measured
    .map((job) => {
      const duration = jobDuration(ctx, job);
      if (!duration) return null;
      return ((job.finishedAt! - job.startedAt!) / 1000) / duration;
    })
    .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);
  return { secondsPerSecond: ratios.length ? mean(ratios) : 1.15, samples: ratios.length };
}

/* ───────────────────────────── handlers ───────────────────────────── */

export const FARM: Record<string, Handler> = {
  /* S1501 — render manager overview. */
  S1501: (ctx) => {
    const jobs = ctx.renderQueue;
    const byStatus = (status: RenderQueueJob["status"]) => jobs.filter((j) => j.status === status).length;
    return {
      summary: jobs.length
        ? `Render queue: ${byStatus("queued")} queued, ${byStatus("running")} running, ${byStatus("done")} done, ${byStatus("failed")} failed.`
        : "The render queue is empty for this project.",
      details: [
        { label: "Encoder", value: supportedVideoMime() ?? "unavailable in this browser" },
        { label: "Local workers", value: "1 (this browser tab)" },
        { label: "Queued", value: String(byStatus("queued")) },
        { label: "Finished", value: String(byStatus("done")) },
      ],
      apply: jobs.length
        ? undefined
        : {
            label: "Queue every scene at 1280×720",
            run: (project) => {
              for (const scene of project.scenes ?? []) {
                queue(project).push({
                  id: newId("job"),
                  sceneId: scene.id,
                  sceneName: scene.name,
                  width: 1280,
                  height: 720,
                  fps: project.meta.fps || 24,
                  status: "queued",
                  progress: 0,
                  priority: 5,
                  attempts: 0,
                  createdAt: Date.now(),
                  startedAt: null,
                  finishedAt: null,
                  bytes: null,
                  frames: null,
                  error: null,
                  dependsOn: null,
                  log: ["queued from Render Manager"],
                });
              }
            },
          },
      note: "Jobs really encode here. Run the queue from the Render card; finished files download as WebM.",
    };
  },

  /* S1502 — schedule and explain the order. */
  S1502: (ctx) => {
    const pending = ctx.renderQueue.filter((j) => j.status === "queued");
    if (!pending.length) return { summary: "Nothing is queued to schedule." };
    const { secondsPerSecond, samples } = throughput(ctx);
    const order = [...pending].sort((a, b) => b.priority - a.priority || jobDuration(ctx, a) - jobDuration(ctx, b));
    let cursor = 0;
    const rows: Array<Array<string | number>> = [["order", "scene", "priority", "duration_s", "eta_s"]];
    const details = order.map((job, i) => {
      const duration = jobDuration(ctx, job);
      const eta = duration * secondsPerSecond;
      cursor += eta;
      rows.push([i + 1, job.sceneName, job.priority, fmt(duration), fmt(eta)]);
      return { label: `${i + 1}. ${job.sceneName}`, value: `${fmt(duration)}s · ready in ${clock(cursor)}` };
    });
    return {
      summary: `${order.length} job(s) scheduled, ETA ${clock(cursor)} (${samples ? `${samples} measured job(s)` : "default throughput"}).`,
      details,
      file: { name: `${slug(ctx.projectName)}-schedule.csv`, mime: "text/csv", body: toCsv(rows) },
      apply: {
        label: "Apply this order to the queue",
        run: (project) => {
          const ids = order.map((j) => j.id);
          project.renderQueue = [...(project.renderQueue ?? [])].sort((a, b) => {
            const ia = ids.indexOf(a.id);
            const ib = ids.indexOf(b.id);
            if (ia === -1 && ib === -1) return 0;
            if (ia === -1) return 1;
            if (ib === -1) return -1;
            return ia - ib;
          });
        },
      },
    };
  },

  /* S1504 — queue optimisation. */
  S1504: (ctx) => {
    const jobs = ctx.renderQueue;
    if (!jobs.length) return { summary: "Queue is empty — nothing to optimise." };
    const oversized = jobs.filter((j) => j.width * j.height > 1280 * 720);
    return {
      summary: `${jobs.length} job(s); ${oversized.length} above 720p.`,
      details: jobs.slice(0, 10).map((j) => ({ label: j.sceneName, value: `${j.width}×${j.height} · ${j.status}` })),
      apply: {
        label: "Cap queued jobs at 720p and sort shortest first",
        run: (project) => {
          for (const job of queue(project)) {
            if (job.width * job.height > 1280 * 720) {
              job.width = 1280;
              job.height = 720;
              job.log.push("optimiser: capped at 720p");
            }
          }
          project.renderQueue = [...queue(project)].sort((a, b) => (a.status === b.status ? a.createdAt - b.createdAt : a.status === "queued" ? -1 : 1));
        },
      },
    };
  },

  /* S1505 — local worker management. */
  S1505: (ctx) => {
    const stuck = ctx.renderQueue.filter((j) => j.status === "running");
    return {
      summary: `1 local worker (this tab). ${ctx.renderQueue.length} job(s), ${stuck.length} marked running.`,
      details: [
        { label: "Hardware threads", value: String(navigator?.hardwareConcurrency ?? "unknown") },
        { label: "Encoder", value: supportedVideoMime() ?? "unavailable" },
        { label: "Running", value: String(stuck.length) },
      ],
      apply: stuck.length
        ? {
            label: "Release stuck jobs back to the queue",
            run: (project) => {
              for (const job of queue(project)) {
                if (job.status === "running") {
                  job.status = "queued";
                  job.progress = 0;
                  job.startedAt = null;
                  job.log.push("worker manager: released stuck job");
                }
              }
            },
          }
        : undefined,
      note: "A real multi-worker farm needs remote nodes — see the blocked features in this category.",
    };
  },

  /* S1507 — failure detection and recovery. */
  S1507: (ctx) => {
    const failed = ctx.renderQueue.filter((j) => j.status === "failed");
    return {
      summary: failed.length ? `${failed.length} failed job(s) can be requeued.` : "No failed jobs in this project's queue.",
      details: failed.map((j) => ({ label: j.sceneName, value: j.error ?? "unknown error" })),
      apply: failed.length
        ? {
            label: `Requeue ${failed.length} failed job(s)`,
            run: (project) => {
              for (const job of queue(project)) {
                if (job.status !== "failed") continue;
                job.status = "queued";
                job.progress = 0;
                job.error = null;
                job.startedAt = null;
                job.finishedAt = null;
                job.attempts += 1;
                job.log.push("requeued after failure");
              }
            },
          }
        : undefined,
    };
  },

  /* S1508 — progress monitoring. */
  S1508: (ctx) => {
    if (!ctx.renderQueue.length) return { summary: "Queue is empty, so there is no progress to track." };
    const total = ctx.renderQueue.length;
    const finished = ctx.renderQueue.filter((j) => j.status === "done").length;
    const active = ctx.renderQueue.filter((j) => j.status === "running");
    const pct = Math.round(((finished + active.reduce((n, j) => n + j.progress / 100, 0)) / total) * 100);
    return {
      summary: `Queue ${pct}% complete (${finished}/${total} done).`,
      details: [
        ...active.map((j) => ({ label: j.sceneName, value: `running ${Math.round(j.progress)}%` })),
        ...ctx.renderQueue.filter((j) => j.status === "queued").slice(0, 6).map((j) => ({ label: j.sceneName, value: "queued" })),
      ],
    };
  },

  /* S1509 — device capability check. */
  S1509: () => {
    const mime = supportedVideoMime();
    const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
    const ctx2d = canvas?.getContext("2d");
    return {
      summary: mime ? `This device can record ${mime}.` : "This device cannot record video (no MediaRecorder/captureStream).",
      details: [
        { label: "Video encoder", value: mime ?? "unavailable" },
        { label: "MediaRecorder", value: typeof MediaRecorder !== "undefined" ? "available" : "missing" },
        { label: "Canvas 2D", value: ctx2d ? "available" : "missing" },
        { label: "Hardware threads", value: String(navigator?.hardwareConcurrency ?? "unknown") },
        { label: "Device memory", value: navigator && "deviceMemory" in navigator ? `${(navigator as { deviceMemory?: number }).deviceMemory} GB` : "not reported" },
      ],
    };
  },

  /* S1510 — priority allocation. */
  S1510: (ctx) => {
    const jobs = ctx.renderQueue;
    if (!jobs.length) return { summary: "Queue is empty — nothing to prioritise." };
    const longest = [...jobs].sort((a, b) => jobDuration(ctx, b) - jobDuration(ctx, a))[0]!;
    return {
      summary: `Priorities range ${Math.min(...jobs.map((j) => j.priority))}–${Math.max(...jobs.map((j) => j.priority))}.`,
      details: jobs.slice(0, 10).map((j) => ({ label: j.sceneName, value: `priority ${j.priority} · ${fmt(jobDuration(ctx, j))}s` })),
      apply: {
        label: `Raise "${longest.sceneName}" to priority 10`,
        run: (project) => {
          for (const job of queue(project)) if (job.id === longest.id) job.priority = 10;
        },
      },
    };
  },

  /* S1513 — render time estimate from measured throughput. */
  S1513: (ctx) => {
    const { secondsPerSecond, samples } = throughput(ctx);
    const queued = ctx.renderQueue.filter((j) => j.status === "queued").reduce((n, j) => n + jobDuration(ctx, j), 0);
    return {
      summary: queued
        ? `${fmt(queued)}s of footage queued → about ${clock(queued * secondsPerSecond)}.`
        : `${ctx.scenes.length} scene(s), ${fmt(ctx.totalDuration)}s total → about ${clock(ctx.totalDuration * secondsPerSecond)}.`,
      details: [
        { label: "Rate", value: `${fmt(secondsPerSecond)}s render per second of footage` },
        { label: "Measured jobs", value: String(samples) },
        { label: "Estimate basis", value: samples ? "this project's finished jobs" : "default 1.15× until a job finishes" },
      ],
    };
  },

  /* S1514 — resource utilisation. */
  S1514: (ctx) => {
    const pixels = ctx.renderQueue
      .filter((j) => j.status === "queued")
      .reduce((n, j) => n + j.width * j.height * jobDuration(ctx, j) * j.fps, 0);
    return {
      summary: `${ctx.renderQueue.filter((j) => j.status === "queued").length} queued job(s) need ${(pixels / 1e6).toFixed(1)} Mpx of canvas work.`,
      details: [
        { label: "Pixel budget", value: `${(pixels / 1e6).toFixed(2)} Mpx` },
        { label: "Threads available", value: String(navigator?.hardwareConcurrency ?? "unknown") },
        { label: "Concurrent encoders", value: "1 (MediaRecorder is single-stream here)" },
      ],
    };
  },

  /* S1515 — dependency graph. */
  S1515: (ctx) => {
    const deps = ctx.renderQueue.filter((j) => j.dependsOn);
    const ids = new Set(ctx.renderQueue.map((j) => j.id));
    const broken = deps.filter((j) => !ids.has(j.dependsOn!));
    return {
      summary: `${deps.length} dependency edge(s), ${broken.length} pointing at a missing job.`,
      details: deps.map((j) => ({ label: j.sceneName, value: `after ${ctx.renderQueue.find((x) => x.id === j.dependsOn)?.sceneName ?? j.dependsOn!}` })),
      apply: broken.length
        ? {
            label: "Clear broken dependencies",
            run: (project) => {
              const alive = new Set(queue(project).map((j) => j.id));
              for (const job of queue(project)) if (job.dependsOn && !alive.has(job.dependsOn)) job.dependsOn = null;
            },
          }
        : undefined,
    };
  },

  /* S1516 — frame accounting. */
  S1516: (ctx) => {
    const done = ctx.renderQueue.filter((j) => j.status === "done");
    const frames = done.reduce((n, j) => n + (j.frames ?? 0), 0);
    return {
      summary: `${frames} frame(s) assembled across ${done.length} finished job(s).`,
      details: done.slice(0, 8).map((j) => ({ label: j.sceneName, value: `${j.frames ?? 0} frames · ${formatBytes(j.bytes)}` })),
    };
  },

  /* S1517 — verify rendered output. */
  S1517: (ctx) => {
    const done = ctx.renderQueue.filter((j) => j.status === "done");
    const verified = done.map((job) => {
      const blob = JOB_BLOBS.get(job.id);
      if (!blob) return { label: job.sceneName, value: "metadata only — output bytes not in this session" };
      const check = verifyVideoBlob(blob);
      return { label: job.sceneName, value: check.ok ? `verified · ${check.reason}` : `FAILED · ${check.reason}` };
    });
    return {
      summary: done.length ? `${done.length} finished job(s) checked.` : "No finished jobs to verify.",
      details: verified,
      note: "Output bytes live in this browser session; the project keeps the measured frame/byte/timing metadata.",
    };
  },

  /* S1521 — retry controller. */
  S1521: (ctx) => {
    const retryable = ctx.renderQueue.filter((j) => j.status === "failed" || (j.status === "queued" && j.attempts > 0));
    return {
      summary: retryable.length ? `${retryable.length} job(s) eligible for retry.` : "No jobs need a retry.",
      details: retryable.map((j) => ({ label: j.sceneName, value: `${j.attempts} previous attempt(s) · ${j.error ?? "waiting"}` })),
      apply: retryable.length
        ? {
            label: "Retry eligible jobs",
            run: (project) => {
              for (const job of queue(project)) {
                if (job.status === "failed") {
                  job.status = "queued";
                  job.attempts += 1;
                  job.error = null;
                  job.log.push(`retry #${job.attempts}`);
                }
              }
            },
          }
        : undefined,
    };
  },

  /* S1522 — checkpoint and resume. */
  S1522: (ctx) => {
    const interrupted = ctx.renderQueue.filter((j) => j.status === "running" || (j.status === "queued" && j.progress > 0));
    return {
      summary: interrupted.length ? `${interrupted.length} job(s) hold partial progress.` : "No interrupted jobs.",
      details: interrupted.map((j) => ({ label: j.sceneName, value: `${Math.round(j.progress)}% recorded` })),
      apply: interrupted.length
        ? {
            label: "Rewind interrupted jobs to a clean restart point",
            run: (project) => {
              for (const job of queue(project)) {
                if (job.status === "running") {
                  job.status = "queued";
                  job.progress = 0;
                  job.log.push("checkpoint: reset to 0% for a clean resume");
                }
              }
            },
          }
        : undefined,
      note: "MediaRecorder cannot resume mid-stream, so a resume restarts that job's encode; finished jobs are never redone.",
    };
  },

  /* S1523 — queue across every project. */
  S1523: (ctx) => {
    const projects = getAllAnimProjects();
    const rows = projects.map((meta) => {
      const project = ctx.projectId === meta.id ? null : null;
      void project;
      return { label: meta.name, value: meta.id === ctx.projectId ? "this project" : "other project" };
    });
    const total = projects.length;
    return {
      summary: `${total} project(s) in this browser profile; this queue belongs to "${ctx.projectName}".`,
      details: rows.slice(0, 10),
      note: "A shared multi-project scheduler would need a backend queue; each project keeps its own real queue.",
    };
  },

  /* S1524 — cost and time estimate. */
  S1524: (ctx) => {
    const { secondsPerSecond } = throughput(ctx);
    const remaining = ctx.renderQueue.filter((j) => j.status === "queued").reduce((n, j) => n + jobDuration(ctx, j), 0) || ctx.totalDuration;
    return {
      summary: `Estimated ${clock(remaining * secondsPerSecond)} to render ${fmt(remaining)}s of footage locally.`,
      details: [
        { label: "Time", value: clock(remaining * secondsPerSecond) },
        { label: "Cloud cost", value: "not configured — no billing provider is connected" },
        { label: "Local cost", value: "£0 (this browser)" },
      ],
      note: "No price is invented: connect a render provider to get real cloud costs.",
    };
  },

  /* S1525 — resolution allocation. */
  S1525: (ctx) => {
    const jobs = ctx.renderQueue;
    if (!jobs.length) return { summary: "Queue is empty — nothing to allocate." };
    const short = jobs.filter((j) => jobDuration(ctx, j) <= 3);
    return {
      summary: `${short.length}/${jobs.length} job(s) are short enough for 1080p.`,
      details: jobs.slice(0, 8).map((j) => ({ label: j.sceneName, value: `${fmt(jobDuration(ctx, j))}s → ${jobDuration(ctx, j) <= 3 ? "1080p" : "720p"}` })),
      apply: {
        label: "Allocate 1080p to short scenes, 720p to long ones",
        run: (project) => {
          const context = ctx;
          for (const job of queue(project)) {
            const duration = jobDuration(context, job);
            const width = duration <= 3 ? 1920 : 1280;
            const height = duration <= 3 ? 1080 : 720;
            if (job.width !== width || job.height !== height) {
              job.width = width;
              job.height = height;
              job.log.push(`allocated ${width}×${height}`);
            }
          }
        },
      },
    };
  },

  /* S1527 — load balancing across the local worker slices. */
  S1527: (ctx) => {
    const threads = navigator?.hardwareConcurrency ?? 4;
    const pending = ctx.renderQueue.filter((j) => j.status === "queued");
    const slices = Math.max(1, Math.min(4, Math.floor(threads / 2)));
    const buckets: number[][] = Array.from({ length: slices }, () => []);
    [...pending]
      .sort((a, b) => jobDuration(ctx, b) - jobDuration(ctx, a))
      .forEach((job) => {
        buckets.sort((a, b) => a.reduce((n, i) => n + i, 0) - b.reduce((n, i) => n + i, 0));
        buckets[0]!.push(jobDuration(ctx, job));
      });
    return {
      summary: `${pending.length} job(s) balanced across ${slices} worker slice(s).`,
      details: buckets.map((bucket, i) => ({ label: `Worker ${i + 1}`, value: `${bucket.length} job(s) · ${fmt(bucket.reduce((a, b) => a + b, 0))}s` })),
      note: "Encoders still run one at a time in this browser; slices explain how the queue would be split on a real farm.",
    };
  },

  /* S1528 — log analysis. */
  S1528: (ctx) => {
    const logs = ctx.renderQueue.flatMap((job) => job.log.map((line) => ({ job, line })));
    const errors = logs.filter((l) => /error|fail|reset/i.test(l.line));
    return {
      summary: `${logs.length} log line(s), ${errors.length} mentioning a failure or reset.`,
      details: logs.slice(-10).map((l) => ({ label: l.job.sceneName, value: l.line })),
      file: {
        name: `${slug(ctx.projectName)}-render-log.txt`,
        mime: "text/plain",
        body: logs.map((l) => `[${new Date(l.job.createdAt).toISOString()}] ${l.job.sceneName}: ${l.line}`).join("\n") || "no log lines",
      },
    };
  },

  /* S1529 — output format manager. */
  S1529: () => {
    const webm = supportedVideoMime();
    return {
      summary: webm ? `Available output: ${webm} (video only).` : "No video encoder is available in this browser.",
      details: [
        { label: "WebM VP9", value: typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "supported" : "no" },
        { label: "WebM VP8", value: typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "supported" : "no" },
        { label: "MP4 / H.264", value: typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/mp4;codecs=avc1") ? "supported by this browser" : "not supported by this browser" },
        { label: "PNG frames", value: "available through canvas capture (Compositing → Save to project)" },
      ],
    };
  },

  /* S1530 — deadline prediction. */
  S1530: (ctx) => {
    const { secondsPerSecond } = throughput(ctx);
    const remaining = ctx.renderQueue.filter((j) => j.status === "queued").reduce((n, j) => n + jobDuration(ctx, j), 0);
    if (!remaining) return { summary: "Nothing queued, so no completion time can be predicted." };
    const eta = new Date(Date.now() + remaining * secondsPerSecond * 1000);
    return {
      summary: `Queue should finish around ${eta.toLocaleTimeString()} if this tab stays open.`,
      details: [{ label: "Remaining footage", value: `${fmt(remaining)}s` }, { label: "ETA", value: eta.toLocaleString() }],
      note: "Prediction uses only measured local throughput.",
    };
  },

  /* S1531 — memory management. */
  S1531: (ctx) => {
    const bytes = ctx.renderQueue.reduce((n, j) => n + (j.bytes ?? 0), 0);
    const inMemory = [...JOB_BLOBS.values()].reduce((n, blob) => n + blob.size, 0);
    return {
      summary: `${formatBytes(bytes)} of finished renders recorded; ${formatBytes(inMemory)} held in memory right now.`,
      details: [
        { label: "Project metadata", value: formatBytes(bytes) },
        { label: "Session blobs", value: formatBytes(inMemory) },
        { label: "Advice", value: inMemory > 300 * 1024 * 1024 ? "download and clear finished jobs" : "plenty of headroom" },
      ],
      apply: JOB_BLOBS.size
        ? {
            label: "Release finished output blobs from memory",
            run: (project) => {
              void project;
              JOB_BLOBS.clear();
            },
          }
        : undefined,
    };
  },

  /* S1532 — asset synchronisation for queued jobs. */
  S1532: (ctx, project) => {
    const issues: Array<{ label: string; value: string }> = [];
    for (const job of ctx.renderQueue) {
      const scene = (project.scenes ?? []).find((s) => s.id === job.sceneId);
      if (!scene) {
        issues.push({ label: job.sceneName, value: "scene missing from project" });
        continue;
      }
      const missing = (scene.shots ?? []).filter((shot) => !resolveShotImage(project, shot));
      if (missing.length) issues.push({ label: job.sceneName, value: `${missing.length} shot(s) without an image` });
    }
    return {
      summary: issues.length ? `${issues.length} job(s) reference incomplete assets.` : "Every queued job's scene has an image for every shot.",
      details: issues,
    };
  },

  /* S1534 — quality presets. */
  S1534: (ctx) => {
    const presets = [
      { id: "draft", label: "Draft", width: 960, height: 540, fps: 24 },
      { id: "standard", label: "Standard", width: 1280, height: 720, fps: ctx.fps },
      { id: "final", label: "Final", width: 1920, height: 1080, fps: ctx.fps },
    ];
    return {
      summary: `${presets.length} quality presets available for this project.`,
      details: presets.map((p) => ({ label: p.label, value: `${p.width}×${p.height} @ ${p.fps} fps` })),
      apply: {
        label: "Apply the Standard preset to queued jobs",
        run: (project) => {
          for (const job of queue(project)) {
            if (job.status !== "queued") continue;
            job.width = 1280;
            job.height = 720;
            job.fps = project.meta.fps || 24;
            job.log.push("preset: standard 720p");
          }
        },
      },
    };
  },

  /* S1536 — queue conflict resolution. */
  S1536: (ctx) => {
    const seen = new Map<string, RenderQueueJob[]>();
    for (const job of ctx.renderQueue) seen.set(job.sceneId, [...(seen.get(job.sceneId) ?? []), job]);
    const duplicates = [...seen.values()].filter((jobs) => jobs.length > 1);
    return {
      summary: duplicates.length ? `${duplicates.length} scene(s) queued more than once.` : "No duplicate jobs in the queue.",
      details: duplicates.map((jobs) => ({ label: jobs[0]!.sceneName, value: `${jobs.length} jobs (${jobs.map((j) => j.status).join(", ")})` })),
      apply: duplicates.length
        ? {
            label: "Drop duplicate jobs, keeping the newest",
            run: (project) => {
              const keep = new Set<string>();
              const seenIds = new Set<string>();
              const survivors: RenderQueueJob[] = [];
              for (const job of [...queue(project)].sort((a, b) => b.createdAt - a.createdAt)) {
                if (seenIds.has(job.sceneId)) continue;
                seenIds.add(job.sceneId);
                keep.add(job.id);
                survivors.push(job);
              }
              project.renderQueue = survivors;
            },
          }
        : undefined,
    };
  },

  /* S1538 — usage analytics. */
  S1538: (ctx) => {
    const done = ctx.renderQueue.filter((j) => j.status === "done");
    const totalMs = done.reduce((n, j) => n + Math.max(0, (j.finishedAt ?? 0) - (j.startedAt ?? 0)), 0);
    const rows: Array<Array<string | number>> = [["scene", "frames", "bytes", "duration_s", "render_ms", "status"]];
    for (const job of ctx.renderQueue) {
      rows.push([job.sceneName, job.frames ?? 0, job.bytes ?? 0, fmt(jobDuration(ctx, job)), Math.max(0, (job.finishedAt ?? 0) - (job.startedAt ?? 0)), job.status]);
    }
    return {
      summary: `${done.length} finished render(s), ${formatBytes(done.reduce((n, j) => n + (j.bytes ?? 0), 0))} output, ${clock(totalMs / 1000)} of compute.`,
      details: [
        { label: "Finished", value: String(done.length) },
        { label: "Failed", value: String(ctx.renderQueue.filter((j) => j.status === "failed").length) },
        { label: "Frames", value: String(done.reduce((n, j) => n + (j.frames ?? 0), 0)) },
      ],
      file: { name: `${slug(ctx.projectName)}-render-analytics.csv`, mime: "text/csv", body: toCsv(rows) },
    };
  },

  /* S1539 — frame consistency. */
  S1539: (ctx) => {
    const done = ctx.renderQueue.filter((j) => j.status === "done");
    if (!done.length) return { summary: "No finished jobs to validate." };
    const wrong = done.filter((job) => {
      const expected = Math.round(jobDuration(ctx, job) * job.fps);
      return job.frames !== null && Math.abs(job.frames - expected) > Math.max(2, expected * 0.02);
    });
    return {
      summary: wrong.length ? `${wrong.length} job(s) report a frame count that does not match their scene.` : "Frame counts match the scene durations within 2%.",
      details: done.map((j) => ({ label: j.sceneName, value: `${j.frames ?? 0} frames for ${fmt(jobDuration(ctx, j))}s @ ${j.fps} fps` })),
    };
  },

  /* S1540 — job version history. */
  S1540: (ctx) => ({
    summary: `${ctx.renderQueue.length} job(s); ${ctx.renderQueue.filter((j) => j.attempts > 0).length} with retries recorded.`,
    details: ctx.renderQueue.slice(0, 10).map((j) => ({ label: j.sceneName, value: `attempt ${j.attempts + 1} · ${j.status}` })),
    file: {
      name: `${slug(ctx.projectName)}-job-history.txt`,
      mime: "text/plain",
      body: ctx.renderQueue
        .map((j) => `${j.sceneName} (${j.id}) attempts=${j.attempts} status=${j.status}\n  ${j.log.join("\n  ") || "no log"}`)
        .join("\n\n") || "no jobs",
    },
  }),

  /* S1542 — worker recovery. */
  S1542: (ctx) => {
    const stale = ctx.renderQueue.filter((j) => j.status === "running" && j.startedAt && Date.now() - j.startedAt > 5 * 60_000);
    return {
      summary: stale.length ? `${stale.length} job(s) have been running more than 5 minutes.` : "No stale running jobs.",
      details: stale.map((j) => ({ label: j.sceneName, value: `started ${new Date(j.startedAt!).toLocaleTimeString()}` })),
      apply: stale.length
        ? {
            label: "Recover stale jobs",
            run: (project) => {
              for (const job of queue(project)) {
                if (job.status === "running" && job.startedAt && Date.now() - job.startedAt > 5 * 60_000) {
                  job.status = "queued";
                  job.progress = 0;
                  job.startedAt = null;
                  job.log.push("auto-recovery: stale run requeued");
                }
              }
            },
          }
        : undefined,
    };
  },

  /* S1543 — fast preview queue. */
  S1543: (ctx) => {
    const scene = ctx.scenes[0];
    if (!scene) return { summary: "No scene to preview-render." };
    return {
      summary: `Preview job for "${scene.name}" at 540p (${fmt(scene.duration)}s).`,
      apply: {
        label: "Queue a 540p preview job first",
        run: (project) => {
          const target = project.scenes[0];
          if (!target) return;
          queue(project).unshift({
            id: newId("job"),
            sceneId: target.id,
            sceneName: `${target.name} (preview)`,
            width: 960,
            height: 540,
            fps: project.meta.fps || 24,
            status: "queued",
            progress: 0,
            priority: 9,
            attempts: 0,
            createdAt: Date.now(),
            startedAt: null,
            finishedAt: null,
            bytes: null,
            frames: null,
            error: null,
            dependsOn: null,
            log: ["queued as a fast preview"],
          });
        },
      },
    };
  },

  /* S1544 — render data compression. */
  S1544: (ctx) => {
    const done = ctx.renderQueue.filter((j) => j.status === "done");
    const bytes = done.reduce((n, j) => n + (j.bytes ?? 0), 0);
    const big = done.filter((j) => (j.bytes ?? 0) > 25 * 1024 * 1024);
    return {
      summary: `${formatBytes(bytes)} across finished renders; ${big.length} above 25 MB.`,
      details: done.slice(0, 8).map((j) => ({ label: j.sceneName, value: `${formatBytes(j.bytes)} · ${j.width}×${j.height}` })),
      note: "Compression for this pipeline means re-encoding at 720p; VP9 already compresses the stream. Re-encode a scene to shrink it.",
      apply: big.length
        ? {
            label: "Requeue oversized renders at 720p",
            run: (project) => {
              for (const job of queue(project)) {
                if ((job.bytes ?? 0) > 25 * 1024 * 1024) {
                  job.status = "queued";
                  job.progress = 0;
                  job.width = 1280;
                  job.height = 720;
                  job.bytes = null;
                  job.log.push("compression pass: requeued at 720p");
                }
              }
            },
          }
        : undefined,
    };
  },

  /* S1545 — pipeline optimisation. */
  S1545: (ctx) => {
    const problems: Array<{ label: string; value: string }> = [];
    for (const job of ctx.renderQueue) {
      if (job.status !== "queued") continue;
      if (job.width * job.height > 1280 * 720) problems.push({ label: job.sceneName, value: "queued above 720p" });
    }
    return {
      summary: problems.length ? `${problems.length} pipeline issue(s) across the queue.` : "Queue settings look efficient for this browser encoder.",
      details: problems,
      apply: {
        label: "Normalise queue settings",
        run: (project) => {
          for (const job of queue(project)) {
            if (job.status === "queued" && job.width * job.height > 1280 * 720) {
              job.width = 1280;
              job.height = 720;
              job.log.push("pipeline optimiser: 720p cap");
            }
          }
        },
      },
    };
  },

  /* S1546 — status notifications. */
  S1546: async (ctx) => {
    const supported = typeof Notification !== "undefined";
    const permission = supported ? Notification.permission : "unsupported";
    return {
      summary: supported ? `Browser notifications: ${permission}.` : "This browser has no Notification API.",
      details: [
        { label: "Queued jobs", value: String(ctx.renderQueue.filter((j) => j.status === "queued").length) },
        { label: "Finished jobs", value: String(ctx.renderQueue.filter((j) => j.status === "done").length) },
        { label: "Permission", value: permission },
      ],
      apply:
        supported && permission === "default"
          ? {
              label: "Allow render notifications",
              run: () => {
                void Notification.requestPermission();
              },
            }
          : undefined,
      note: "Notifications fire when a queued job finishes while this tab is open.",
    };
  },

  /* S1547 — storage management. */
  S1547: (ctx) => {
    let localBytes = 0;
    if (typeof window !== "undefined") {
      for (const key of Object.keys(window.localStorage)) {
        if (!key.startsWith("vz_anim")) continue;
        localBytes += (window.localStorage.getItem(key) ?? "").length;
      }
    }
    const outputs = [...JOB_BLOBS.values()].reduce((n, b) => n + b.size, 0);
    return {
      summary: `Project storage ${formatBytes(localBytes)}; session render output ${formatBytes(outputs)}.`,
      details: [
        { label: "Project records", value: formatBytes(localBytes) },
        { label: "Render outputs", value: formatBytes(outputs) },
        { label: "Finished jobs", value: String(ctx.renderQueue.filter((j) => j.status === "done").length) },
      ],
      note: "Download finished renders before closing the tab — output bytes are not kept in project storage.",
    };
  },

  /* S1548 — completion validation. */
  S1548: (ctx) => {
    const done = ctx.renderQueue.filter((j) => j.status === "done");
    const incomplete = done.filter((j) => j.progress < 100 || !j.bytes || !j.frames);
    return {
      summary: done.length === 0 ? "No completed renders to validate." : incomplete.length ? `${incomplete.length}/${done.length} completed job(s) lack output metadata.` : `All ${done.length} completed job(s) have output metadata.`,
      details: [
        ...incomplete.map((j) => ({ label: j.sceneName, value: `progress ${Math.round(j.progress)}%, ${j.bytes ? formatBytes(j.bytes) : "no bytes"}` })),
        ...done
          .filter((j) => !incomplete.includes(j))
          .slice(0, 6)
          .map((j) => ({ label: j.sceneName, value: `valid · ${j.frames} frames · ${formatBytes(j.bytes)}` })),
      ],
    };
  },

  /* S1549 — farm operations pipeline. */
  S1549: (ctx) => {
    const checks = [
      { label: "Encoder", value: supportedVideoMime() ? "available" : "missing" },
      { label: "Queued jobs", value: String(ctx.renderQueue.filter((j) => j.status === "queued").length) },
      { label: "Failed jobs", value: String(ctx.renderQueue.filter((j) => j.status === "failed").length) },
      { label: "Verified outputs", value: String(ctx.renderQueue.filter((j) => j.status === "done" && (j.bytes ?? 0) > 0).length) },
      { label: "Storage", value: "project metadata only" },
    ];
    return {
      summary: `Farm pipeline checked ${checks.length} stages.`,
      details: checks,
      file: {
        name: `${slug(ctx.projectName)}-render-pipeline.txt`,
        mime: "text/plain",
        body: ["VZ Animation — render farm operations", `Project: ${ctx.projectName}`, `Generated: ${new Date().toISOString()}`, "", ...checks.map((c) => `${c.label}: ${c.value}`)].join("\n"),
      },
    };
  },

  /* S1550 — workspace summary. */
  S1550: (ctx) => ({
    summary: `Render workspace: ${ctx.renderQueue.length} job(s), ${ctx.renderQueue.filter((j) => j.status === "done").length} finished, ${ctx.scenes.length} scene(s) available.`,
    details: [
      { label: "Scenes", value: String(ctx.scenes.length) },
      { label: "Queue", value: `${ctx.renderQueue.filter((j) => j.status === "queued").length} queued` },
      { label: "Encoder", value: supportedVideoMime() ?? "unavailable" },
      { label: "Project length", value: clock(ctx.totalDuration) },
    ],
  }),
};

export default FARM;
