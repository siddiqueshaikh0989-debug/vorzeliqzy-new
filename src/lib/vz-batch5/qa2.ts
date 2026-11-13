/**
 * Batch 5 · Category 14, part 2 (S1676–S1700) — scoring, classification,
 * repair, batch checking, monitoring and the delivery gates.
 */
import type { AnimProject, QaIssue } from "../animation-studio/types";
import { buildZip } from "../vz-batch4/interop";
import { loadJobBlob } from "../vz-batch4/run";
import { readProject, imageStats, loadImageElement } from "../vz-batch4/context";
import {
  type B5Options,
  type B5Result,
  type Ctx5,
  buildCtx5,
  ensureCollab,
  formatBytes,
  latestRuns,
  logActivity,
  me,
  newId,
  now,
  projectDuration,
  qaIssue,
  runRecord,
  scoreIssues,
  slug,
  storeRun,
} from "./context";
import type { Finding } from "./qa-scan";
import {
  fullScan,
  scanCharacters,
  scanCollisions,
  scanCurves,
  scanDependencies,
  scanKeys,
  scanMaterials,
  scanRenders,
  scanScenes,
  wavPeak,
} from "./qa-scan";

type Handler = (ctx: Ctx5, project: AnimProject, opts: B5Options) => B5Result | Promise<B5Result>;

const SEVERITY_WEIGHT: Record<QaIssue["severity"], number> = { error: 3, warning: 2, info: 1 };

function saveRun(checkId: string, title: string, finding: Finding): B5Result["apply"] {
  const run = runRecord(checkId, title, finding.issues, finding.stats);
  return {
    label: "Save this QA run",
    run: (next) => {
      storeRun(next, run);
      logActivity(ensureCollab(next), me(next).id, "qa", `${title}: ${run.summary}`);
    },
  };
}

function findShotByName(project: AnimProject, subject: string) {
  const [sceneName, shotName] = subject.split(" / ");
  for (const scene of project.scenes ?? []) {
    if (sceneName && scene.name !== sceneName) continue;
    const shot = (scene.shots ?? []).find((entry) => entry.name === shotName || entry.name === subject);
    if (shot) return shot;
  }
  return null;
}

/** Apply only the fixes whose consequences are known and local. */
function applySafeFixes(project: AnimProject, issues: QaIssue[]): string[] {
  const done: string[] = [];
  for (const issue of issues) {
    if (!issue.fixable || !issue.fixKey) continue;
    if (issue.fixKey === "scene-name") {
      const scene = (project.scenes ?? []).find((entry) => entry.id === issue.subject);
      if (scene) {
        scene.name = `Scene ${project.scenes.indexOf(scene) + 1}`;
        done.push(`Named ${scene.name}`);
      }
    } else if (issue.fixKey === "shot-duration") {
      const shot = findShotByName(project, issue.subject);
      if (shot) {
        shot.duration = 1 / (project.meta.fps || 24);
        done.push(`Gave ${shot.name} one frame of duration`);
      }
    } else if (issue.fixKey === "layer-opacity") {
      const [shotName, layerName] = issue.subject.split(" / ");
      const shot = findShotByName(project, shotName ?? "");
      const layer = (shot?.layers ?? []).find((entry) => entry.name === layerName);
      if (layer) {
        layer.opacity = Math.max(0, Math.min(100, layer.opacity));
        done.push(`Clamped ${layer.name} opacity`);
      }
    } else if (issue.fixKey === "cue-duration") {
      const cue = (project.audioCues ?? []).find((entry) => entry.name === issue.subject);
      if (cue) {
        cue.duration = Math.max(0.05, cue.duration || 0.5);
        done.push(`Gave cue ${cue.name} a duration`);
      }
    }
  }
  return done;
}

export const QA_B: Record<string, Handler> = {
  /* S1676 — quality score from the checks that ran. */
  S1676: (ctx) => {
    const finding = fullScan(ctx);
    const errors = finding.issues.filter((issue) => issue.severity === "error").length;
    const warnings = finding.issues.filter((issue) => issue.severity === "warning").length;
    const infos = finding.issues.filter((issue) => issue.severity === "info").length;
    const score = scoreIssues(finding.issues);
    return {
      summary: `Quality score ${score}/100 from ${finding.issues.length} finding(s): ${errors} error(s), ${warnings} warning(s), ${infos} info.`,
      details: [
        { label: "Score", value: `${score}/100` },
        { label: "Errors", value: String(errors) },
        { label: "Warnings", value: String(warnings) },
        { label: "Checks", value: "scenes, assets, rigs, curves, keys, frames, audio, renders, materials, characters, collisions, images, performance, dependencies" },
      ],
      apply: saveRun("S1676", "Animation quality score", finding),
      note: "The score is the deduction total from the findings above; it is not an opinion and it is not comparable across projects with different content.",
    };
  },

  /* S1677 — classify findings by area. */
  S1677: (ctx) => {
    const finding = fullScan(ctx);
    const groups = new Map<string, number>();
    for (const issue of finding.issues) {
      const key = issue.fixKey ?? issue.checkId;
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    return {
      summary: `${finding.issues.length} finding(s) in ${groups.size} group(s).`,
      details: [...groups.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([key, count]) => ({ label: key, value: `${count} finding(s)` })),
      apply: saveRun("S1677", "Scene issue classification", finding),
    };
  },

  /* S1678 — severity ranking. */
  S1678: (ctx) => {
    const finding = fullScan(ctx);
    const ranked = [...finding.issues].sort((a, b) => SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity]);
    return {
      summary: `${ranked.length} finding(s), worse first: ${ranked.slice(0, 3).map((issue) => issue.detail).join(" · ") || "none"}.`,
      details: ranked.slice(0, 10).map((issue) => ({ label: issue.severity.toUpperCase(), value: `${issue.subject}: ${issue.detail}` })),
      apply: saveRun("S1678", "Issue severity ranking", finding),
    };
  },

  /* S1679 — repair recommendations. */
  S1679: (ctx) => {
    const finding = fullScan(ctx);
    const actionable = finding.issues.filter((issue) => issue.fixable);
    const advice = actionable.map((issue) => ({
      label: issue.subject,
      value:
        issue.fixKey === "scene-name"
          ? "Give the scene a name (safe automatic fix)"
          : issue.fixKey === "shot-duration"
            ? "Give the shot at least one frame (safe automatic fix)"
            : issue.fixKey === "layer-opacity"
              ? "Clamp the layer opacity into 0–100 (safe automatic fix)"
              : issue.fixKey === "cue-duration"
                ? "Give the audio cue a duration (safe automatic fix)"
                : "Review this item manually",
    }));
    return {
      summary: actionable.length ? `${actionable.length} issue(s) have a known safe repair.` : "No automatically repairable issues found by the checks.",
      details: advice.slice(0, 12),
      apply: saveRun("S1679", "Repair suggestions", finding),
      note: "Suggestions map to the repair tools; medium-risk issues are left for a human.",
    };
  },

  /* S1680 — apply safe repairs. */
  S1680: (ctx, project) => {
    const finding = fullScan(ctx);
    const fixable = finding.issues.filter((issue) => issue.fixable);
    if (!fixable.length) return { summary: "No safe repairs are needed for this project.", details: [{ label: "Findings", value: String(finding.issues.length) }] };
    const preview = applySafeFixes((JSON.parse(JSON.stringify(project)) as AnimProject), fixable);
    return {
      summary: `${preview.length} safe repair(s) can be applied: ${preview.join("; ")}.`,
      details: preview.slice(0, 10).map((line) => ({ label: "Fix", value: line })),
      apply: {
        label: `Apply ${preview.length} safe repair(s)`,
        run: (next) => {
          const applied = applySafeFixes(next, fixable);
          const after = fullScan(buildCtx5(next));
          storeRun(next, runRecord("S1680", "Safe repairs", after.issues, { applied: applied.length }));
          logActivity(ensureCollab(next), me(next).id, "qa-repair", `${applied.length} fix(es)`);
        },
      },
      note: "Only naming, one-frame durations, opacity clamping and cue durations are changed; nothing else is touched.",
    };
  },

  /* S1681 — non-destructive fixes with a restore point. */
  S1681: (ctx, project) => {
    const finding = fullScan(ctx);
    const fixable = finding.issues.filter((issue) => issue.fixable);
    if (!fixable.length) return { summary: "Nothing to correct without losing work — no safe fixes were found." };
    const label = `pre-repair ${new Date().toLocaleTimeString()}`;
    return {
      summary: `${fixable.length} fix(es) will be applied after saving a restore point.`,
      details: fixable.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
      apply: {
        label: "Save restore point and fix",
        run: (next) => {
          const state = ensureCollab(next);
          state.versions.unshift({
            id: newId("ver"),
            label,
            at: now(),
            authorId: me(next).id,
            sceneCount: next.scenes.length,
            shotCount: next.scenes.reduce((sum, scene) => sum + scene.shots.length, 0),
            duration: projectDuration(next),
            snapshot: JSON.stringify(next.scenes),
          });
          const applied = applySafeFixes(next, fixable);
          state.meta["lastRestorePoint"] = label;
          logActivity(me(next).id ? state : state, me(next).id, "qa-repair", `${applied.length} fix(es); restore point ${label}`);
        },
      },
      note: `Restore point "${label}" is saved as a version you can compare against or restore.`,
    };
  },

  /* S1682 — batch scene checking. */
  S1682: (ctx) => {
    const issues: QaIssue[] = [];
    const rows: Array<{ label: string; value: string }> = [];
    for (const scene of ctx.scenes) {
      const sub: Ctx5 = {
        ...ctx,
        scenes: [scene],
        shots: ctx.shots.filter((shot) => shot.sceneId === scene.id),
      };
      const finding = scanScenes(sub, "S1682");
      const extra = scanKeys(sub, "S1682");
      const all = [...finding.issues, ...extra.issues];
      issues.push(...all);
      rows.push({ label: scene.name, value: `${scene.shots.length} shot(s) · ${all.length} finding(s)` });
    }
    return {
      summary: `Checked ${ctx.scenes.length} scene(s): ${issues.length} finding(s).`,
      details: rows.slice(0, 12),
      apply: saveRun("S1682", "Batch scene check", { issues, stats: { scenes: ctx.scenes.length } }),
    };
  },

  /* S1683 — preview quality from the real shot images. */
  S1683: async (ctx) => {
    if (typeof document === "undefined") return { summary: "Preview quality needs the browser image pipeline and did not run here." };
    const issues: QaIssue[] = [];
    let measured = 0;
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const asset = ctx.assets.find((entry) => entry.id === shot.environment && entry.data);
        if (!asset?.data) continue;
        const img = await loadImageElement(asset.data);
        if (!img) {
          issues.push(qaIssue("S1683", "error", `${scene.name} / ${shot.name}`, "Background image failed to decode"));
          continue;
        }
        measured += 1;
        if (img.width < 320 || img.height < 180) issues.push(qaIssue("S1683", "warning", `${scene.name} / ${shot.name}`, `Background is only ${img.width}×${img.height}`));
        const stats = imageStats(img);
        if (stats.contrast < 3) issues.push(qaIssue("S1683", "info", `${scene.name} / ${shot.name}`, "Background is nearly flat (low contrast)"));
      }
    }
    return {
      summary: measured ? `Measured ${measured} background image(s): ${issues.length} finding(s).` : "No shot had a decodable background image.",
      details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
      apply: saveRun("S1683", "Preview quality", { issues, stats: { measured } }),
    };
  },

  S1684: (ctx) => {
    const finding = scanMaterials(ctx);
    return { summary: `${finding.issues.length} material finding(s) across ${finding.stats["layers"] ?? 0} layer(s).`, details: finding.issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })), apply: saveRun("S1684", "Materials", finding) };
  },

  S1685: (ctx) => {
    const issues: QaIssue[] = [];
    let withLighting = 0;
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const lighting = shot.stage?.lighting ?? {};
        if (Object.keys(lighting).length) withLighting += 1;
        if (!Object.keys(lighting).length && (shot.layers ?? []).some((layer) => layer.kind === "character")) {
          issues.push(qaIssue("S1685", "info", `${scene.name} / ${shot.name}`, "Character shot has no lighting settings"));
        }
      }
    }
    return {
      summary: `${withLighting}/${ctx.shots.length} shot(s) define lighting; ${issues.length} note(s).`,
      details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
      apply: saveRun("S1685", "Lighting consistency", { issues, stats: { withLighting, shots: ctx.shots.length } }),
    };
  },

  S1686: (ctx) => {
    const finding = scanCharacters(ctx);
    return { summary: `${finding.issues.length} character finding(s) across ${finding.stats["characters"] ?? 0} character(s).`, details: finding.issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })), apply: saveRun("S1686", "Character consistency", finding) };
  },

  S1687: (ctx) => {
    const issues: QaIssue[] = [];
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const points = shot.motionPath?.points ?? [];
        for (let i = 1; i < points.length; i++) {
          if (!Number.isFinite(points[i]!.x) || !Number.isFinite(points[i]!.y)) issues.push(qaIssue("S1687", "error", `${scene.name} / ${shot.name}`, "Motion path point is not numeric"));
        }
      }
    }
    return { summary: `${issues.length} motion path finding(s).`, details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })), apply: saveRun("S1687", "Retargeting accuracy", { issues, stats: { shots: ctx.shots.length } }) };
  },

  S1688: (ctx) => {
    const issues: QaIssue[] = [];
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const frames = shot.duration * ctx.fps;
        for (const id of shot.characterIds ?? []) {
          for (const cue of ctx.characters.find((character) => character.id === id)?.rig?.mouthCues ?? []) {
            if (cue.frame < 0 || cue.frame > frames) issues.push(qaIssue("S1688", "warning", `${scene.name} / ${shot.name}`, `Mouth cue at frame ${cue.frame} is outside the shot`));
          }
        }
      }
    }
    for (const character of ctx.characters) {
      for (const [key, value] of Object.entries(character.rig?.face ?? {})) {
        if (value < 0 || value > 100) issues.push(qaIssue("S1688", "warning", character.name, `Face control ${key} is ${value} (expected 0–100)`));
      }
    }
    return { summary: `${issues.length} facial finding(s).`, details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })), apply: saveRun("S1688", "Facial animation", { issues, stats: { characters: ctx.characters.length } }) };
  },

  S1689: (ctx) => {
    const issues: QaIssue[] = [];
    let analysed = 0;
    for (const asset of ctx.assets) {
      if (asset.kind !== "audio" || !asset.data) continue;
      const info = wavPeak(asset.data);
      if (!info) continue;
      analysed += 1;
      if (info.peak >= 0.999) issues.push(qaIssue("S1689", "error", asset.name, `Signal clips (peak ${(info.peak * 100).toFixed(1)}%)`));
      else if (info.peak > 0.95) issues.push(qaIssue("S1689", "warning", asset.name, `Peak ${(info.peak * 100).toFixed(1)}% is close to clipping`));
    }
    return {
      summary: analysed ? `${analysed} WAV asset(s) analysed; ${issues.length} clipping finding(s).` : "No PCM WAV assets in this project, so peak levels could not be measured.",
      details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
      apply: saveRun("S1689", "Audio clipping", { issues, stats: { analysed } }),
    };
  },

  S1690: (ctx) => {
    const issues: QaIssue[] = [];
    const rows: Array<{ label: string; value: string }> = [];
    for (const asset of ctx.assets) {
      if (asset.kind !== "audio" || !asset.data) continue;
      const info = wavPeak(asset.data);
      if (!info) continue;
      rows.push({ label: asset.name, value: `${info.channels === 1 ? "mono" : "stereo"} · ${info.sampleRate} Hz · ${info.seconds.toFixed(2)}s` });
      if (info.sampleRate < 22050) issues.push(qaIssue("S1690", "info", asset.name, `Low sample rate ${info.sampleRate} Hz`));
      if (info.channels < 1) issues.push(qaIssue("S1690", "error", asset.name, "Invalid channel count"));
    }
    return {
      summary: rows.length ? `${rows.length} audio asset(s) inspected.` : "No decodable WAV assets to inspect.",
      details: rows.slice(0, 8),
      apply: saveRun("S1690", "Audio channels", { issues, stats: { assets: rows.length } }),
    };
  },

  S1691: (ctx) => {
    const issues: QaIssue[] = [];
    const expected = 16 / 9;
    for (const job of ctx.renderQueue) {
      if (job.status !== "done") continue;
      const ratio = job.width / job.height;
      if (Math.abs(ratio - expected) > 0.02) issues.push(qaIssue("S1691", "warning", job.sceneName, `${job.width}×${job.height} is ${ratio.toFixed(2)}:1, project is 16:9`));
      if (job.width !== 1280 && job.width !== 1920 && job.width !== 640) issues.push(qaIssue("S1691", "info", job.sceneName, `Unusual width ${job.width}`));
    }
    return { summary: `${issues.length} resolution finding(s) across ${ctx.renderQueue.length} job(s).`, details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })), apply: saveRun("S1691", "Output resolution", { issues, stats: { jobs: ctx.renderQueue.length } }) };
  },

  S1692: (ctx) => {
    const issues: QaIssue[] = [];
    for (const job of ctx.renderQueue) {
      if (Math.round(job.fps) !== Math.round(ctx.fps)) issues.push(qaIssue("S1692", "warning", job.sceneName, `Job at ${job.fps}fps vs project ${ctx.fps}fps`));
    }
    if (!Number.isFinite(ctx.fps) || ctx.fps <= 0) issues.push(qaIssue("S1692", "error", "Project", "Project frame rate is invalid"));
    return { summary: `${issues.length} frame rate finding(s).`, details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })), apply: saveRun("S1692", "Frame rate", { issues, stats: { fps: ctx.fps, jobs: ctx.renderQueue.length } }) };
  },

  S1693: (ctx) => {
    const issues: QaIssue[] = [];
    let checked = 0;
    for (const asset of ctx.assets) {
      const data = asset.data ?? "";
      if (!data.startsWith("data:image/png")) continue;
      checked += 1;
      try {
        const binary = atob(data.slice(data.indexOf(",") + 1));
        if (!binary.includes("sRGB")) issues.push(qaIssue("S1693", "info", asset.name, "PNG has no sRGB chunk; colour interpretation may vary"));
      } catch {
        issues.push(qaIssue("S1693", "error", asset.name, "PNG data does not decode"));
      }
    }
    return {
      summary: checked ? `${checked} PNG asset(s) checked for sRGB tags: ${issues.length} note(s).` : "No PNG assets to check for colour-space tags.",
      details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
      apply: saveRun("S1693", "Colour space", { issues, stats: { pngs: checked } }),
    };
  },

  S1694: (ctx, project) => {
    const stored = readProject(project.meta.id);
    const issues: QaIssue[] = [];
    if (!stored) issues.push(qaIssue("S1694", "error", ctx.projectName, "The project could not be read back from storage"));
    else {
      if (stored.scenes.length !== project.scenes.length) issues.push(qaIssue("S1694", "warning", "Storage", `${stored.scenes.length} scene(s) stored vs ${project.scenes.length} open`));
      if (JSON.stringify(stored.meta.id) !== JSON.stringify(project.meta.id)) issues.push(qaIssue("S1694", "error", "Storage", "Stored project id does not match the open project"));
    }
    return {
      summary: stored ? `Save integrity: project re-read from storage (${formatBytes(JSON.stringify(stored).length)}).` : "Save integrity: project missing from storage.",
      details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
      apply: saveRun("S1694", "Save integrity", { issues, stats: { scenes: stored?.scenes.length ?? 0 } }),
    };
  },

  S1695: (ctx, project) => {
    const issues: QaIssue[] = [];
    const required = ["meta", "scenes", "characters", "assets", "audioCues"] as const;
    for (const key of required) {
      if (!(key in project)) issues.push(qaIssue("S1695", "error", "Schema", `Required field "${key}" is missing`));
    }
    const unknown = Object.keys(project).filter((key) => !["meta", "scenes", "characters", "poses", "templates", "assets", "audioCues", "script", "jobs", "aiConfigured", "productionNotes", "storyBible", "shotPresets", "markers", "renderQueue", "cuts", "collab", "qaRuns"].includes(key));
    if (unknown.length) issues.push(qaIssue("S1695", "info", "Schema", `Fields this build does not read: ${unknown.join(", ")}`));
    return {
      summary: issues.length ? `${issues.length} compatibility note(s).` : "Project schema matches what this build reads.",
      details: issues.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
      apply: saveRun("S1695", "Version compatibility", { issues, stats: { scenes: ctx.scenes.length, unknown: unknown.length } }),
    };
  },

  /* S1696 — QA report from stored runs. */
  S1696: (ctx, project) => {
    const runs = latestRuns(project, 20);
    if (!runs.length) return { summary: "No QA runs stored yet.", note: "Run any quality check first; the report is built from stored runs only." };
    const latestByCheck = new Map<string, (typeof runs)[number]>();
    for (const run of runs) if (!latestByCheck.has(run.checkId)) latestByCheck.set(run.checkId, run);
    const lines = [
      `# Quality report — ${ctx.projectName}`,
      "",
      `Generated: ${new Date().toISOString()}`,
      `Scenes: ${ctx.scenes.length} · Shots: ${ctx.shots.length} · Duration: ${projectDuration(project).toFixed(2)}s`,
      "",
      "| Check | Score | Findings |",
      "| --- | --- | --- |",
      ...[...latestByCheck.values()].map((run) => `| ${run.title} | ${run.score}/100 | ${run.summary.replace(/\|/g, "/")} |`),
      "",
      "## Findings",
      ...runs.flatMap((run) => run.issues.slice(0, 20).map((issue) => `- **${issue.severity.toUpperCase()}** ${issue.subject}: ${issue.detail}`)),
    ];
    return {
      summary: `Report built from ${runs.length} stored QA run(s).`,
      details: [...latestByCheck.values()].slice(0, 8).map((run) => ({ label: run.title, value: `${run.score}/100` })),
      file: { name: `${slug(ctx.projectName)}-qa-report.md`, mime: "text/markdown", body: lines.join("\n") },
      note: "Only checks that actually ran appear in the report.",
    };
  },

  /* S1697 — continuous monitoring: run and compare with the previous run. */
  S1697: (ctx, project) => {
    const previous = (project.qaRuns ?? []).find((run) => run.checkId === "S1697");
    const finding = fullScan(ctx);
    const score = scoreIssues(finding.issues);
    const delta = previous ? score - previous.score : null;
    return {
      summary: previous
        ? `Quality ${score}/100 (${delta! >= 0 ? "+" : ""}${delta} since the last monitor run at ${new Date(previous.at).toLocaleString()}).`
        : `First monitor run: quality ${score}/100.`,
      details: [
        { label: "Findings", value: String(finding.issues.length) },
        { label: "Errors", value: String(finding.issues.filter((issue) => issue.severity === "error").length) },
        { label: "Previous score", value: previous ? `${previous.score}/100` : "none" },
      ],
      apply: saveRun("S1697", "Continuous quality monitor", finding),
      note: "Each run is stored, so the next run reports a real delta.",
    };
  },

  /* S1698 — pre-render gate. */
  S1698: (ctx) => {
    const finding = fullScan(ctx);
    const errors = finding.issues.filter((issue) => issue.severity === "error");
    const blocked = errors.length > 0;
    return {
      summary: blocked ? `Not ready to render: ${errors.length} error(s).` : `Ready to render: no errors in ${finding.issues.length} finding(s).`,
      details: [
        ...errors.slice(0, 8).map((issue) => ({ label: issue.subject, value: issue.detail })),
        { label: "Warnings", value: String(finding.issues.filter((issue) => issue.severity === "warning").length) },
      ],
      apply: saveRun("S1698", "Pre-render gate", finding),
      note: blocked ? "Fix the errors above (or run the safe repairs) before queueing renders." : "This gate only clears the checks it ran; it is not a guarantee about unrendered content.",
    };
  },

  /* S1699 — final delivery gate. */
  S1699: async (ctx) => {
    const finding = fullScan(ctx);
    const errors = finding.issues.filter((issue) => issue.severity === "error");
    const done = ctx.renderQueue.filter((job) => job.status === "done");
    let storedFiles = 0;
    for (const job of done) if (await loadJobBlob(job.id)) storedFiles += 1;
    const unresolved = ctx.collab.comments.filter((comment) => !comment.resolvedAt).length;
    const issues: QaIssue[] = [...finding.issues];
    if (done.length === 0) issues.push(qaIssue("S1699", "warning", "Delivery", "No finished render exists for this project"));
    if (ctx.renderQueue.some((job) => job.status === "failed")) issues.push(qaIssue("S1699", "error", "Delivery", "The render queue has failed jobs"));
    if (unresolved) issues.push(qaIssue("S1699", "info", "Delivery", `${unresolved} unresolved review comment(s)`));
    const encoder = new TextEncoder();
    const manifest = { project: ctx.projectName, scenes: ctx.scenes.length, shots: ctx.shots.length, renders: done.length, storedFiles, generatedAt: new Date().toISOString() };
    const zip = buildZip([
      { name: "delivery.json", data: encoder.encode(JSON.stringify(manifest, null, 2)) },
      { name: "qa.json", data: encoder.encode(JSON.stringify({ errors: errors.length, findings: finding.issues.length, score: scoreIssues(issues) }, null, 2)) },
    ]);
    return {
      summary: errors.length ? `Delivery blocked: ${errors.length} error(s) in the checks.` : `Delivery checks ran: ${issues.length} finding(s), ${storedFiles} stored render(s).`,
      details: [...issues.slice(0, 8).map((issue) => ({ label: issue.severity, value: `${issue.subject}: ${issue.detail}` })), { label: "Manifest", value: `${formatBytes(zip.length)} ZIP` }],
      file: { name: `${slug(ctx.projectName)}-delivery-check.zip`, mime: "application/zip", body: new Blob([zip as unknown as BlobPart], { type: "application/zip" }) },
      apply: saveRun("S1699", "Final delivery gate", { issues, stats: { assigned: 0, ...finding.stats, storedFiles } }),
      note: errors.length ? "The ZIP records the blocking findings; nothing is certified." : "Passing means these checks passed on this data, not that the animation is finished.",
    };
  },

  /* S1700 — QA dashboard. */
  S1700: (ctx, project) => {
    const runs = latestRuns(project, 40);
    const latest = new Map<string, (typeof runs)[number]>();
    for (const run of runs) if (!latest.has(run.checkId)) latest.set(run.checkId, run);
    const scores = [...latest.values()].map((run) => run.score);
    const average = scores.length ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length) : null;
    const finding = fullScan(ctx);
    return {
      summary: latest.size
        ? `${latest.size} check(s) stored · average ${average}/100 · ${finding.issues.length} current finding(s).`
        : `No stored runs yet; the live scan finds ${finding.issues.length} issue(s).`,
      details: [...latest.values()].slice(0, 10).map((run) => ({ label: run.title, value: `${run.score}/100 · ${new Date(run.at).toLocaleDateString()}` })),
      apply: saveRun("S1700", "Quality dashboard", finding),
      note: "Averages come from the stored runs above; run the checks to refresh them.",
    };
  },
};

export { scanCollisions, scanCurves, scanDependencies, scanRenders, fullScan };
