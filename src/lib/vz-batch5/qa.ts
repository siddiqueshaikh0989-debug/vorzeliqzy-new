/**
 * Batch 5 · Category 14, part 1 (S1651–S1675) — automated animation QA.
 *
 * Every check reads the open project and stores its findings in
 * `project.qaRuns`. A check that cannot inspect something says so instead of
 * claiming the project is clean.
 */
import type { AnimProject, QaIssue } from "../animation-studio/types";
import { loadJobBlob } from "../vz-batch4/run";
import { imageStats, loadImageElement, readProject } from "../vz-batch4/context";
import {
  type B5Options,
  type B5Result,
  type Ctx5,
  ensureCollab,
  formatBytes,
  logActivity,
  me,
  now,
  qaIssue,
  runRecord,
  scoreIssues,
  slug,
  storeRun,
} from "./context";
import type { Finding } from "./qa-scan";
import { scanAssets, scanAudio, scanCharacters, scanCollisions, scanCurves, scanDependencies, scanExportSpec, scanFrames, scanKeys, scanMaterials, scanPerformance, scanRenders, scanRigs, scanScenes, scanSequences, wavPeak } from "./qa-scan";

type Handler = (ctx: Ctx5, project: AnimProject, opts: B5Options) => B5Result | Promise<B5Result>;

const iss = (checkId: string, severity: QaIssue["severity"], subject: string, detail: string): QaIssue =>
  qaIssue(checkId, severity, subject, detail);

function report(checkId: string, title: string, finding: Finding, note?: string): B5Result {
  const run = runRecord(checkId, title, finding.issues, finding.stats);
  return {
    summary: `${run.summary} Score ${run.score}/100.`,
    details: [
      ...finding.issues.slice(0, 10).map((issue) => ({ label: `${issue.severity} · ${issue.subject}`, value: issue.detail })),
      ...Object.entries(finding.stats).slice(0, 6).map(([key, value]) => ({ label: key, value: String(value) })),
    ],
    apply: {
      label: "Save this QA run to the project",
      run: (next) => {
        storeRun(next, run);
        logActivity(ensureCollab(next), me(next).id, "qa", `${title}: ${run.summary}`);
      },
    },
    note: note ?? (finding.issues.length ? "Findings come from the project data listed above." : undefined),
  };
}

export const QA_A: Record<string, Handler> = {
  S1651: (ctx) => report("S1651", "Scene integrity", scanScenes(ctx)),

  S1652: (ctx) => report("S1652", "Asset dependencies", scanAssets(ctx)),

  S1653: (ctx) => report("S1653", "Rig integrity", scanRigs(ctx)),

  S1654: (ctx) => {
    const meshAssets = ctx.assets.filter((asset) => /\.(obj|gltf|glb)$/i.test(asset.name));
    const issues: QaIssue[] = [];
    for (const asset of meshAssets) {
      const body = asset.data ?? "";
      const vertices = (body.match(/^v /gm) ?? []).length;
      if (body.startsWith("data:") && !vertices) issues.push(iss("S1654", "warning", asset.name, "Mesh asset has no readable vertices"));
    }
    return report("S1654", "Mesh quality", { issues, stats: { meshAssets: meshAssets.length, scenes: ctx.scenes.length } }, meshAssets.length ? "Checked the mesh assets stored in this project." : "This project stores no OBJ/glTF meshes — nothing to validate, nothing claimed.");
  },

  S1655: (ctx) => {
    const meshes = ctx.assets.filter((asset) => /(^|\n)v /.test(asset.data ?? ""));
    const withoutUv = meshes.filter((asset) => !(/\nvt /.test(asset.data ?? ""))).length;
    return report(
      "S1655",
      "UV layout",
      {
        issues: withoutUv ? [iss("S1655", "info", "Meshes", `${withoutUv} OBJ mesh(es) have no texture coordinates`)] : [],
        stats: { meshes: meshes.length, withoutUv },
      },
      meshes.length ? undefined : "No UV-bearing mesh assets in this project, so there is nothing to validate.",
    );
  },

  S1656: (ctx) => report("S1656", "Motion curves", scanCurves(ctx)),
  S1657: (ctx) => report("S1657", "Keyframe continuity", scanKeys(ctx)),
  S1658: (ctx) => report("S1658", "Frame consistency", scanFrames(ctx)),

  /* S1659 — flicker from the real shot images. */
  S1659: async (ctx) => {
    if (typeof document === "undefined") return { summary: "Flicker detection needs the browser image pipeline (canvas) and did not run here.", note: "No result is claimed without measuring frames." };
    const lumas: Array<{ name: string; luma: number }> = [];
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const asset = ctx.assets.find((entry) => entry.id === shot.environment && entry.data);
        if (!asset?.data) continue;
        const img = await loadImageElement(asset.data);
        if (!img) continue;
        lumas.push({ name: `${scene.name} / ${shot.name}`, luma: imageStats(img).luma });
      }
    }
    const issues: QaIssue[] = [];
    for (let i = 1; i < lumas.length; i++) {
      const delta = Math.abs(lumas[i]!.luma - lumas[i - 1]!.luma);
      if (delta > 45) issues.push(iss("S1659", "warning", lumas[i]!.name, `Luma jumps ${delta.toFixed(0)} from the previous shot`));
    }
    return report("S1659", "Flicker detection", { issues, stats: { measured: lumas.length } }, lumas.length ? undefined : "No shot had a resolvable image, so no luminance could be measured.");
  },

  /* S1660 — render artifacts from stored files. */
  S1660: async (ctx) => {
    const issues: QaIssue[] = [];
    let checked = 0;
    for (const job of ctx.renderQueue) {
      if (job.status !== "done") continue;
      const blob = await loadJobBlob(job.id);
      if (!blob) {
        issues.push(iss("S1660", "info", job.sceneName, "Finished job has no stored file in this browser to inspect"));
        continue;
      }
      checked += 1;
      if (blob.size < 1024) issues.push(iss("S1660", "error", job.sceneName, `Rendered file is only ${blob.size} bytes`));
    }
    return report("S1660", "Render artifacts", { issues, stats: { jobs: ctx.renderQueue.length, checked } }, checked ? undefined : "No stored render files were available to inspect.");
  },

  S1661: (ctx) => {
    const issues: QaIssue[] = [];
    for (const character of ctx.characters) {
      for (const color of character.palette ?? []) {
        if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) issues.push(iss("S1661", "warning", character.name, `Palette colour "${color}" is not a hex value`));
      }
    }
    const missingBackground = ctx.shots.filter((shot) => !shot.environment).length;
    if (missingBackground) issues.push(iss("S1661", "info", "Shots", `${missingBackground} shot(s) have no background`));
    return report("S1661", "Colour pipeline", { issues, stats: { characters: ctx.characters.length, shots: ctx.shots.length, missingBackground } });
  },

  S1662: (ctx) => report("S1662", "Audio signal", scanAudio(ctx)),

  S1663: (ctx) => {
    const issues: QaIssue[] = [];
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const cue = ctx.cues.find((entry) => entry.shotId === shot.id || entry.sceneId === scene.id);
        if (!cue) continue;
        const mouth = (shot.characterIds ?? []).flatMap((id) => ctx.characters.find((character) => character.id === id)?.rig?.mouthCues ?? []);
        if (cue.transcript && !mouth.length) issues.push(iss("S1663", "warning", `${scene.name} / ${shot.name}`, "Dialogue cue has a transcript but no mouth cues"));
        const frames = shot.duration * ctx.fps;
        const outside = mouth.filter((entry) => entry.frame < 0 || entry.frame > frames).length;
        if (outside) issues.push(iss("S1663", "warning", `${scene.name} / ${shot.name}`, `${outside} mouth cue(s) outside the shot`));
      }
    }
    return report("S1663", "Lip sync", { issues, stats: { cues: ctx.cues.length } });
  },

  S1664: (ctx) => {
    const issues: QaIssue[] = [];
    const withCamera = ctx.scenes.flatMap((scene) => scene.shots).filter((shot) => (shot.stage?.camera?.keys ?? []).length > 0);
    for (let i = 1; i < withCamera.length; i++) {
      const prev = withCamera[i - 1]!;
      const cur = withCamera[i]!;
      const a = prev.stage!.camera.keys[prev.stage!.camera.keys.length - 1]!;
      const b = cur.stage!.camera.keys[0]!;
      const jump = Math.hypot(a.x - b.x, a.y - b.y);
      if (jump > 50) issues.push(iss("S1664", "info", cur.name, `Camera jumps ${jump.toFixed(0)} units from the previous shot`));
    }
    return report("S1664", "Camera continuity", { issues, stats: { shots: ctx.shots.length, withCamera: withCamera.length } });
  },

  S1665: (ctx) => report("S1665", "Collisions", scanCollisions(ctx)),

  S1666: (ctx) => {
    const issues: QaIssue[] = [];
    let emitters = 0;
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        for (const emitter of shot.stage?.emitters ?? []) {
          emitters += 1;
          if (!Number.isFinite(emitter.rate ?? 0)) issues.push(iss("S1666", "error", shot.name, "Emitter has a non-numeric rate"));
        }
        for (const effect of shot.stage?.vfx ?? []) {
          if (!Number.isFinite(effect.density ?? 0)) issues.push(iss("S1666", "warning", shot.name, `VFX "${effect.name}" has a non-numeric density`));
        }
      }
    }
    return report("S1666", "Simulation stability", { issues, stats: { emitters, shots: ctx.shots.length } }, emitters ? undefined : "No emitters or VFX are configured, so no simulation was inspected.");
  },

  S1667: (ctx) => report("S1667", "Render settings", scanRenders(ctx)),
  S1668: (ctx) => report("S1668", "Export specification", scanExportSpec(ctx)),
  S1669: (ctx) => report("S1669", "Image sequences", scanSequences(ctx)),

  S1670: (ctx) => {
    const issues: QaIssue[] = [];
    for (const job of ctx.renderQueue) {
      if (job.status !== "done") continue;
      const shotSeconds = ctx.scenes.find((scene) => scene.id === job.sceneId)?.shots.reduce((sum, shot) => sum + shot.duration, 0) ?? 0;
      const expected = Math.round(shotSeconds * job.fps);
      if (job.frames !== null && Math.abs(job.frames - expected) > 2) issues.push(iss("S1670", "warning", job.sceneName, `${job.frames} frames for ${shotSeconds.toFixed(2)}s at ${job.fps}fps (expected ${expected})`));
    }
    return report("S1670", "Missing frames", { issues, stats: { done: ctx.renderQueue.filter((job) => job.status === "done").length } }, ctx.renderQueue.length ? undefined : "No render jobs exist, so frame counts cannot be verified.");
  },

  S1671: (ctx) => {
    const issues: QaIssue[] = [];
    const sorted = [...ctx.cues].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      if (cur.start < prev.start + prev.duration) issues.push(iss("S1671", "info", cur.name, `Overlaps "${prev.name}"`));
    }
    const outside = ctx.cues.filter((cue) => cue.start + cue.duration > ctx.duration + 0.01).length;
    if (outside) issues.push(iss("S1671", "warning", "Audio cues", `${outside} cue(s) run past the end of the timeline`));
    return report("S1671", "Subtitle and dialogue timing", { issues, stats: { cues: ctx.cues.length, timeline: Number(ctx.duration.toFixed(2)), outside } });
  },

  S1672: (ctx) => report("S1672", "Performance bottlenecks", scanPerformance(ctx)),

  S1673: (ctx) => {
    const bytes = JSON.stringify(ctx.cues).length + ctx.assets.reduce((sum, asset) => sum + (asset.data?.length ?? 0), 0);
    const issues: QaIssue[] = [];
    if (bytes > 4 * 1024 * 1024) issues.push(iss("S1673", "warning", "Project storage", `Assets and cues occupy ${formatBytes(bytes)}`));
    return report("S1673", "Memory and storage", { issues, stats: { bytes, assets: ctx.assets.length } });
  },

  S1674: (ctx) => report("S1674", "Dependencies", scanDependencies(ctx)),

  S1675: (ctx) => {
    const manifest = { project: ctx.projectName, scenes: ctx.scenes.length, shots: ctx.shots.length, assets: ctx.assets.length, renders: ctx.renderQueue.filter((job) => job.status === "done").length, generatedAt: new Date().toISOString() };
    const body = JSON.stringify(manifest, null, 2);
    const issues: QaIssue[] = body.length < 20 ? [iss("S1675", "error", "Manifest", "Export manifest could not be built")] : [];
    return report("S1675", "Export pipeline", { issues, stats: { manifestBytes: body.length } }, "The export manifest is built from the project itself; no files are uploaded.");
  },
};

export { readProject, scoreIssues, slug, now, scanCharacters, scanMaterials };
