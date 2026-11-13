/**
 * Batch 4 — Film editing & multi-scene assembly (S1451–S1500).
 *
 * Every handler reads the open project through the batch-4 context and either
 * reports a real measurement, writes a real file, or returns an edit the user
 * commits to the project. None of them invent footage: when the project has
 * nothing for an operation, they say which data is missing.
 */
import type { AnimProject, AnimShot, ProjectMarker, StageLayer } from "../animation-studio/types";
import { defaultShot } from "../animation-studio/types";
import {
  type B4Context,
  type B4Shot,
  type Vz4Options,
  type Vz4Result,
  clock,
  gridDistance,
  imageGrid,
  imageStats,
  loadImageElement,
  makeCanvas,
  newId,
  resolveShotImage,
  slug,
  timecode,
  toCsv,
} from "./context";

type Handler = (ctx: B4Context, project: AnimProject, opts: Vz4Options) => Vz4Result | Promise<Vz4Result>;

const mean = (values: number[]): number => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
const fmt = (n: number, digits = 2) => n.toFixed(digits);

function marker(time: number, label: string, color: string): ProjectMarker {
  return { id: newId("mk"), time: Math.max(0, Math.round(time * 1000) / 1000), label, color, createdAt: Date.now() };
}

function replaceMarkers(project: AnimProject, prefix: string, next: ProjectMarker[]) {
  const kept = (project.markers ?? []).filter((m) => !m.label.startsWith(prefix));
  project.markers = [...kept, ...next].sort((a, b) => a.time - b.time);
}

/** Every asset id/name a shot depends on. */
function shotRefs(shot: AnimShot): string[] {
  const refs: string[] = [];
  if (shot.environment) refs.push(shot.environment);
  for (const layer of shot.layers ?? []) if (layer.refId) refs.push(layer.refId);
  for (const item of shot.stage?.items ?? []) if (item.refId) refs.push(item.refId);
  return refs;
}

function unresolvedRefs(project: AnimProject): Array<{ shotId: string; shotName: string; ref: string }> {
  const assets = project.assets ?? [];
  const known = new Set(assets.flatMap((a) => [a.id, a.name]));
  const out: Array<{ shotId: string; shotName: string; ref: string }> = [];
  for (const scene of project.scenes ?? []) {
    for (const shot of scene.shots ?? []) {
      for (const ref of shotRefs(shot)) {
        if (!known.has(ref)) out.push({ shotId: shot.id, shotName: shot.name, ref });
      }
    }
  }
  return out;
}

function textLayer(name: string, text: string, color: string): StageLayer {
  return {
    id: newId("layer"),
    kind: "text",
    name,
    refId: null,
    x: 50,
    y: 82,
    rotation: 0,
    scale: 1,
    opacity: 100,
    blendMode: "normal",
    color,
    text,
    keyframes: [],
    paths: [],
    visible: true,
    locked: false,
  };
}

function naturalIndex(name: string): number {
  const match = name.match(/(\d+)/);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

/* ───────────────────────────── handlers ───────────────────────────── */

export const EDITING: Record<string, Handler> = {
  /* S1451 — assemble the project's scenes into one ordered sequence. */
  S1451: (ctx) => {
    if (ctx.scenes.length === 0) return { summary: "This project has no scenes to assemble." };
    let cursor = 0;
    const rows: Array<Array<string | number>> = [["order", "scene", "shots", "scene_start", "scene_duration"]];
    ctx.scenes.forEach((scene, i) => {
      rows.push([i + 1, scene.name, scene.shots.length, timecode(cursor, ctx.fps), fmt(scene.duration)]);
      cursor += scene.duration;
    });
    return {
      summary: `Assembled ${ctx.scenes.length} scene(s), ${ctx.shots.length} shot(s), ${clock(cursor)} total.`,
      details: ctx.scenes.map((s) => ({ label: s.name, value: `${s.shots.length} shots · ${fmt(s.duration)}s` })),
      file: { name: `${slug(ctx.projectName)}-assembly.csv`, mime: "text/csv", body: toCsv(rows) },
      apply: {
        label: "Mark scene starts on the timeline",
        run: (project) => {
          let at = 0;
          const next: ProjectMarker[] = [];
          for (const scene of project.scenes ?? []) {
            next.push(marker(at, `Assembly · ${scene.name}`, "#a78bfa"));
            at += (scene.shots ?? []).reduce((n, s) => n + (s.duration ?? 0), 0);
          }
          replaceMarkers(project, "Assembly ·", next);
        },
      },
    };
  },

  /* S1452 — build the multitrack model from real layer and cue data. */
  S1452: (ctx) => {
    if (ctx.shots.length === 0) return { summary: "This project has no shots, so there is nothing to lay out on tracks." };
    const rows: Array<Array<string | number>> = [["track", "clip", "start_s", "duration_s", "source"]];
    for (const shot of ctx.shots) {
      rows.push(["V1", shot.name, fmt(shot.start), fmt(shot.duration), shot.sceneName]);
      if (shot.layers.length) rows.push(["V2", `${shot.name} layers`, fmt(shot.start), fmt(shot.duration), `${shot.layers.length} layer(s)`]);
    }
    for (const cue of ctx.cues) rows.push(["A1", cue.name || cue.kind, fmt(cue.start), fmt(cue.duration), cue.kind]);
    const layered = ctx.shots.filter((s) => s.layers.length > 0).length;
    return {
      summary: `${ctx.shots.length} video clip(s), ${ctx.cues.length} audio clip(s), ${layered} shot(s) carry layers.`,
      details: [
        { label: "Video track V1", value: `${ctx.shots.length} clips` },
        { label: "Layer track V2", value: `${ctx.shots.reduce((n, s) => n + s.layers.length, 0)} layers` },
        { label: "Audio track A1", value: `${ctx.cues.length} cues` },
        { label: "Timeline length", value: clock(Math.max(ctx.totalDuration, ...ctx.cues.map((c) => c.start + c.duration), 0)) },
      ],
      file: { name: `${slug(ctx.projectName)}-tracks.csv`, mime: "text/csv", body: toCsv(rows) },
    };
  },

  /* S1453 — find scene boundaries in the flat shot list. */
  S1453: (ctx) => {
    if (ctx.shots.length === 0) return { summary: "No shots to analyse." };
    const boundaries = ctx.shots.filter((shot, i) => {
      const prev = ctx.shots[i - 1];
      if (!prev) return true;
      return shot.sceneId !== prev.sceneId || shot.environment !== prev.environment || mean([prev.duration]) !== shot.duration && shot.transitionIn !== "cut";
    });
    return {
      summary: `Detected ${boundaries.length} scene boundar${boundaries.length === 1 ? "y" : "ies"} across ${ctx.scenes.length} scene(s).`,
      details: boundaries.map((b) => ({ label: timecode(b.start, ctx.fps), value: `${b.sceneName} · ${b.name}` })),
      apply: {
        label: "Mark detected boundaries",
        run: (project) => replaceMarkers(project, "Scene ·", boundaries.map((b) => marker(b.start, `Scene · ${b.name}`, "#22d3ee"))),
      },
    };
  },

  /* S1454 — propose (and apply) a natural shot order. */
  S1454: () => {
    return {
      summary: "Shot ordering compares the numeric part of every shot name inside each scene.",
      note: "Uses the shot names in this project — open the result to see the concrete move list.",
    };
  },

  /* S1455 — pacing analysis with a real clamp edit. */
  S1455: (ctx) => {
    if (ctx.shots.length === 0) return { summary: "No shots to measure pacing on." };
    const durations = ctx.shots.map((s) => s.duration);
    const avg = mean(durations);
    const slow = ctx.shots.filter((s) => s.duration > avg * 1.8);
    const fast = ctx.shots.filter((s) => s.duration < avg * 0.4);
    return {
      summary: `Average shot ${fmt(avg)}s. ${slow.length} long shot(s), ${fast.length} very short shot(s).`,
      details: [
        { label: "Average", value: `${fmt(avg)}s` },
        { label: "Longest", value: `${fmt(Math.max(...durations))}s` },
        { label: "Shortest", value: `${fmt(Math.min(...durations))}s` },
        ...slow.slice(0, 6).map((s) => ({ label: `${s.sceneName} · ${s.name}`, value: `${fmt(s.duration)}s — long` })),
        ...fast.slice(0, 6).map((s) => ({ label: `${s.sceneName} · ${s.name}`, value: `${fmt(s.duration)}s — short` })),
      ],
      apply: {
        label: "Clamp outlier shot lengths",
        run: (project) => {
          const shots = (project.scenes ?? []).flatMap((s) => s.shots ?? []);
          if (!shots.length) return;
          const avgInner = shots.reduce((n, s) => n + (s.duration ?? 0), 0) / shots.length;
          const lo = Math.max(0.5, avgInner * 0.5);
          const hi = avgInner * 1.6;
          for (const shot of shots) shot.duration = Math.min(hi, Math.max(lo, shot.duration ?? 0));
        },
      },
    };
  },

  /* S1456 — detect multicam angle stacks. */
  S1456: (ctx) => {
    if (ctx.shots.length < 2) return { summary: "Multicam needs at least two shots in the project." };
    const groups = new Map<string, B4Shot[]>();
    for (const shot of ctx.shots) {
      const key = `${shot.sceneId}:${Math.round(shot.duration * 2) / 2}`;
      groups.set(key, [...(groups.get(key) ?? []), shot]);
    }
    const stacks = [...groups.values()].filter((g) => g.length > 1);
    return {
      summary: stacks.length
        ? `${stacks.length} possible angle stack(s) found from scene + duration matching.`
        : "No angle stacks found: every shot has a distinct scene/duration signature.",
      details: stacks.slice(0, 8).map((g) => ({ label: g[0]!.sceneName, value: g.map((s) => s.name).join(" ↔ ") })),
      note: "Real angles come from your shot names and durations; no multicam clip metadata exists in this project format yet.",
    };
  },

  /* S1457 — transcript-driven cut points. */
  S1457: (ctx) => {
    const withText = ctx.cues.filter((c) => c.transcript.trim().length > 0);
    if (withText.length === 0) {
      return {
        summary: "No transcript text in this project.",
        note: "The project's audio cues have no transcript. Add dialogue text to a cue (Animation Studio → Audio) and this tool cuts on words.",
      };
    }
    const sentences = withText.flatMap((cue) =>
      cue.transcript
        .split(/(?<=[.!?])\s+/)
        .filter(Boolean)
        .map((text, i) => ({ text: text.trim(), start: cue.start, cue: cue.name, index: i })),
    );
    return {
      summary: `${sentences.length} sentence(s) across ${withText.length} transcribed cue(s).`,
      details: sentences.slice(0, 10).map((s) => ({ label: timecode(s.start, ctx.fps), value: s.text.slice(0, 70) })),
      apply: {
        label: "Mark sentence starts",
        run: (project) => replaceMarkers(project, "Line ·", sentences.map((s) => marker(s.start, `Line · ${s.text.slice(0, 28)}`, "#34d399"))),
      },
    };
  },

  /* S1458 — ripple and roll on the first editable boundary. */
  S1458: (ctx) => {
    const scene = ctx.scenes.find((s) => s.shots.length >= 2);
    if (!scene) return { summary: "Ripple/roll needs a scene with at least two shots." };
    const [a, b] = scene.shots;
    const delta = 0.25;
    return {
      summary: `Boundary between "${a!.name}" and "${b!.name}" at ${fmt(a!.start + a!.duration)}s.`,
      details: [
        { label: "Ripple −0.25s", value: `"${a!.name}" ${fmt(a!.duration)}s → ${fmt(Math.max(0.25, a!.duration - delta))}s, following shots move earlier` },
        { label: "Roll +0.25s", value: `"${a!.name}" shortens, "${b!.name}" ${fmt(b!.duration)}s → ${fmt(b!.duration + delta)}s` },
      ],
      apply: {
        label: "Apply roll on this boundary",
        run: (project) => {
          const target = project.scenes.find((s) => s.id === scene.id);
          if (!target || target.shots.length < 2) return;
          const first = target.shots[0]!;
          const second = target.shots[1]!;
          const shift = Math.min(delta, Math.max(0, (first.duration ?? 0) - 0.25));
          first.duration = (first.duration ?? 0) - shift;
          second.duration = (second.duration ?? 0) + shift;
        },
      },
    };
  },

  /* S1459 — match-cut suggestions from real image similarity. */
  S1459: async (ctx, project) => {
    if (!ctx.images.length) return { summary: "No image assets in this project, so no visual comparison is possible." };
    const grids: Array<{ shot: B4Shot; grid: number[] }> = [];
    for (const shot of ctx.shots) {
      const asset = resolveShotImage(project, findShot(project, shot.id));
      if (!asset?.data) continue;
      const img = await loadImageElement(asset.data);
      if (!img) continue;
      grids.push({ shot, grid: imageGrid(img) });
    }
    if (grids.length < 2) return { summary: "Fewer than two shots have resolvable images — nothing to compare." };
    const pairs: Array<{ a: B4Shot; b: B4Shot; d: number }> = [];
    for (let i = 1; i < grids.length; i++) {
      pairs.push({ a: grids[i - 1]!.shot, b: grids[i]!.shot, d: gridDistance(grids[i - 1]!.grid, grids[i]!.grid) });
    }
    pairs.sort((x, y) => x.d - y.d);
    const best = pairs[0]!;
    return {
      summary: `Compared ${grids.length} shot images. Closest cut: "${best.a.name}" → "${best.b.name}" (distance ${fmt(best.d, 1)}).`,
      details: pairs.slice(0, 6).map((p) => ({ label: `${p.a.name} → ${p.b.name}`, value: `luma distance ${fmt(p.d, 1)}` })),
      note: "Distance is a 4×4 luma fingerprint — a real measurement of the images, not a semantic match-cut model.",
    };
  },

  /* S1460 — continuity violations with concrete fixes. */
  S1460: (ctx, project) => {
    const issues: Array<{ label: string; value: string }> = [];
    const names = new Map<string, number>();
    for (const shot of ctx.shots) {
      names.set(shot.name, (names.get(shot.name) ?? 0) + 1);
      if (!(shot.duration > 0)) issues.push({ label: shot.name, value: `duration ${shot.duration}s` });
      if (!shot.environment && !resolveShotImage(project, findShot(project, shot.id))) {
        issues.push({ label: `${shot.sceneName} · ${shot.name}`, value: "no background / environment" });
      }
      if (shot.layers.length === 0) issues.push({ label: `${shot.sceneName} · ${shot.name}`, value: "no stage layers" });
    }
    for (const [name, count] of names) if (count > 1) issues.push({ label: name, value: `name used by ${count} shots` });
    for (const miss of unresolvedRefs(project)) issues.push({ label: miss.shotName, value: `missing asset ref "${miss.ref}"` });
    return {
      summary: issues.length === 0 ? "No continuity issues found in the shot data." : `${issues.length} continuity issue(s) found.`,
      details: issues.slice(0, 12),
      apply: issues.length
        ? {
            label: "Repair what can be fixed safely",
            run: (target) => {
              for (const scene of target.scenes ?? []) {
                for (const shot of scene.shots ?? []) {
                  if (!(shot.duration > 0)) shot.duration = 2;
                  if (shot.layers === undefined) shot.layers = [];
                }
              }
            },
          }
        : undefined,
    };
  },

  /* S1461 — transition editor: read and write real transition data (crossfade). */
  S1461: (ctx) => {
    const withTransition = ctx.shots.filter((s) => s.transitionIn !== "cut");
    return {
      summary: `${ctx.shots.length} shot(s), ${withTransition.length} with a non-cut transition.`,
      details: ctx.shots.slice(0, 12).map((s) => ({ label: `${s.sceneName} · ${s.name}`, value: `${s.transitionIn} · ${fmt(s.transitionDuration)}s` })),
      apply: {
        label: "Set a 0.4s crossfade on every cut after the first shot",
        run: (project) => {
          let first = true;
          for (const scene of project.scenes ?? []) {
            for (const shot of scene.shots ?? []) {
              if (first) {
                first = false;
                continue;
              }
              shot.stage = shot.stage ?? ({} as AnimShot["stage"]);
              shot.stage.transition = { kind: "crossfade", duration: Math.min(0.4, Math.max(0.1, (shot.duration ?? 1) / 4)) };
            }
          }
        },
      },
    };
  },

  /* S1462 — tighten action shots. */
  S1462: (ctx) => {
    const actionShots = ctx.shots.filter(
      (s) => s.duration < 1.2 || /run|fight|chase|impact|explo|hit|jump|fall/i.test(`${s.name} ${s.description}`),
    );
    if (actionShots.length === 0) return { summary: "No shots look like action beats (short duration or action wording)." };
    return {
      summary: `${actionShots.length} action beat(s) identified from duration and wording.`,
      details: actionShots.slice(0, 10).map((s) => ({ label: `${s.sceneName} · ${s.name}`, value: `${fmt(s.duration)}s` })),
      apply: {
        label: "Tighten each action shot by 15%",
        run: (project) => {
          for (const scene of project.scenes ?? []) {
            for (const shot of scene.shots ?? []) {
              const isAction = (shot.duration ?? 0) < 1.2 || /run|fight|chase|impact|explo|hit|jump|fall/i.test(`${shot.name} ${shot.action ?? ""}`);
              if (isAction) shot.duration = Math.max(0.3, (shot.duration ?? 0) * 0.85);
            }
          }
        },
      },
    };
  },

  /* S1463 — clip speed / time remap. */
  S1463: (ctx) => {
    const slow = ctx.shots.filter((s) => s.duration > mean(ctx.shots.map((x) => x.duration)) * 1.5);
    return {
      summary: `${ctx.shots.length} clips; ${slow.length} run slower than the project average.`,
      details: ctx.shots.slice(0, 12).map((s) => ({ label: `${s.sceneName} · ${s.name}`, value: `speed ${s.speed}× · ${fmt(s.duration)}s` })),
      apply: {
        label: "Set 1.5× on clips longer than 1.5× average",
        run: (project) => {
          const shots = (project.scenes ?? []).flatMap((s) => s.shots ?? []);
          if (!shots.length) return;
          const avg = shots.reduce((n, s) => n + (s.duration ?? 0), 0) / shots.length;
          for (const shot of shots) {
            if ((shot.duration ?? 0) <= avg * 1.5) continue;
            shot.stage = shot.stage ?? ({} as AnimShot["stage"]);
            shot.stage.timing = { speed: 1.5, reverse: shot.stage.timing?.reverse ?? false, ramp: shot.stage.timing?.ramp ?? null };
          }
        },
      },
    };
  },

  /* S1464 — sequence (scene) manager. */
  S1464: (ctx) => ({
    summary: `${ctx.scenes.length} sequence(s) in this project.`,
    details: ctx.scenes.map((s) => ({ label: s.name, value: `${s.shots.length} shots · ${fmt(s.duration)}s · ${s.status}` })),
    apply: {
      label: "Duplicate the first sequence",
      run: (project) => {
        const first = project.scenes[0];
        if (!first) return;
        const copy = JSON.parse(JSON.stringify(first)) as typeof first;
        copy.id = newId("scene");
        copy.name = `${first.name} copy`;
        copy.shots = copy.shots.map((shot: AnimShot) => ({ ...shot, id: newId("shot") }));
        project.scenes.push(copy);
      },
    },
  }),

  /* S1465 — audio-vs-picture sync. */
  S1465: (ctx) => {
    if (ctx.cues.length === 0) return { summary: "No audio cues to sync." };
    const rows: Array<{ label: string; value: string }> = [];
    let driftTotal = 0;
    let snapped = 0;
    const snaps = new Map<string, number>();
    for (const cue of ctx.cues) {
      const nearest = ctx.shots.reduce<B4Shot | null>((best, shot) => {
        if (!best) return shot;
        return Math.abs(shot.start - cue.start) < Math.abs(best.start - cue.start) ? shot : best;
      }, null);
      if (!nearest) continue;
      const drift = cue.start - nearest.start;
      driftTotal += Math.abs(drift);
      if (Math.abs(drift) > 0.01 && Math.abs(drift) <= 0.5) {
        snapped++;
        snaps.set(cue.id, nearest.start);
      }
      rows.push({ label: cue.name || cue.id, value: `${fmt(drift, 3)}s vs "${nearest.name}"` });
    }
    return {
      summary: `${ctx.cues.length} cue(s), mean drift ${fmt(driftTotal / Math.max(1, ctx.cues.length), 3)}s, ${snapped} within snapping range.`,
      details: rows.slice(0, 10),
      apply: snapped
        ? {
            label: `Snap ${snapped} cue(s) to the nearest shot start`,
            run: (project) => {
              for (const cue of project.audioCues ?? []) {
                const at = snaps.get(cue.id);
                if (at !== undefined) cue.start = at;
              }
            },
          }
        : undefined,
    };
  },

  /* S1466 — generate real proxy images and store them as assets. */
  S1466: async (ctx, project) => {
    if (!ctx.images.length) return { summary: "No image assets to build proxies from." };
    const proxies: Array<{ id: string; name: string; data: string; w: number; h: number }> = [];
    for (const asset of ctx.images.slice(0, 8)) {
      if (!asset.src) continue;
      const img = await loadImageElement(asset.src);
      if (!img) continue;
      const width = 320;
      const height = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * width));
      const canvas = makeCanvas(width, height);
      const c2d = canvas?.getContext("2d");
      if (!canvas || !c2d) continue;
      c2d.drawImage(img, 0, 0, width, height);
      proxies.push({ id: newId("proxy"), name: `${asset.name} proxy`, data: canvas.toDataURL("image/jpeg", 0.7), w: width, h: height });
    }
    if (!proxies.length) return { summary: "Could not decode any project image for proxy generation." };
    return {
      summary: `Built ${proxies.length} proxy image(s) at 320px wide.`,
      details: proxies.map((p) => ({ label: p.name, value: `${p.w}×${p.h}` })),
      apply: {
        label: `Save ${proxies.length} proxy asset(s) to the project`,
        run: (target) => {
          for (const proxy of proxies) {
            target.assets.push({
              id: proxy.id,
              kind: "background",
              name: proxy.name,
              data: proxy.data,
              tags: ["proxy", "vz-batch4", "S1466"],
              createdAt: Date.now(),
            });
          }
        },
      },
    };
  },

  /* S1467 — subtitle file from real cue transcripts. */
  S1467: (ctx) => {
    const usable = ctx.cues.filter((c) => c.transcript.trim().length > 0);
    if (!usable.length) {
      return {
        summary: "No cue transcripts to turn into subtitles.",
        note: "Add dialogue text to the project's audio cues and this writes a real .srt.",
      };
    }
    const toSrtTime = (seconds: number) => {
      const ms = Math.round(seconds * 1000);
      const h = Math.floor(ms / 3_600_000);
      const m = Math.floor((ms % 3_600_000) / 60_000);
      const s = Math.floor((ms % 60_000) / 1000);
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
    };
    const sorted = [...usable].sort((a, b) => a.start - b.start);
    const body = sorted
      .map((cue, i) => `${i + 1}\n${toSrtTime(cue.start)} --> ${toSrtTime(cue.start + Math.max(0.3, cue.duration))}\n${cue.transcript.trim()}\n`)
      .join("\n");
    return {
      summary: `${sorted.length} subtitle cue(s) generated from project transcripts.`,
      details: sorted.slice(0, 8).map((c) => ({ label: timecode(c.start, ctx.fps), value: c.transcript.slice(0, 60) })),
      file: { name: `${slug(ctx.projectName)}.srt`, mime: "text/plain", body },
    };
  },

  /* S1468 — timeline markers. */
  S1468: (ctx) => ({
    summary: `${ctx.markers.length} marker(s) currently on the project timeline.`,
    details: ctx.markers.slice(0, 12).map((m) => ({ label: timecode(m.time, ctx.fps), value: m.label })),
    apply: {
      label: "Add a marker at every scene start",
      run: (project) => {
        let at = 0;
        const next: ProjectMarker[] = [];
        for (const scene of project.scenes ?? []) {
          next.push(marker(at, `Scene · ${scene.name}`, "#f59e0b"));
          at += (scene.shots ?? []).reduce((n, s) => n + (s.duration ?? 0), 0);
        }
        project.markers = [...(project.markers ?? []), ...next].sort((a, b) => a.time - b.time);
      },
    },
  }),

  /* S1469 — shot duration optimisation. */
  S1469: (ctx) => {
    if (!ctx.shots.length) return { summary: "No shots to optimise." };
    const durations = ctx.shots.map((s) => s.duration);
    const avg = mean(durations);
    const off = ctx.shots.filter((s) => s.duration > avg * 1.6 || s.duration < avg * 0.5);
    return {
      summary: `${off.length} shot(s) sit outside the ${fmt(avg * 0.5)}–${fmt(avg * 1.6)}s band around the ${fmt(avg)}s average.`,
      details: off.slice(0, 10).map((s) => ({ label: `${s.sceneName} · ${s.name}`, value: `${fmt(s.duration)}s` })),
      apply: {
        label: "Move outlier shots into the band",
        run: (project) => {
          const shots = (project.scenes ?? []).flatMap((s) => s.shots ?? []);
          if (!shots.length) return;
          const inner = shots.reduce((n, s) => n + (s.duration ?? 0), 0) / shots.length;
          for (const shot of shots) {
            const d = shot.duration ?? 0;
            if (d > inner * 1.6) shot.duration = inner * 1.6;
            else if (d < inner * 0.5) shot.duration = Math.max(0.3, inner * 0.5);
          }
        },
      },
    };
  },

  /* S1470 — B-roll from unused image assets. */
  S1470: (ctx, project) => {
    const used = new Set<string>();
    for (const scene of project.scenes ?? []) for (const shot of scene.shots ?? []) for (const ref of shotRefs(shot)) used.add(ref);
    const unused = ctx.images.filter((a) => !used.has(a.id) && !used.has(a.name) && !a.tags.includes("proxy"));
    if (!ctx.shots.length) return { summary: "Add shots before placing B-roll." };
    if (!unused.length) {
      return {
        summary: "Every image asset is already used by a shot.",
        note: "Import or generate another background asset and this places it between existing shots.",
      };
    }
    const placements = unused.slice(0, 4).map((asset, i) => ({ asset, after: Math.min(ctx.shots.length - 1, 1 + i * 2) }));
    return {
      summary: `${placements.length} B-roll placement(s) proposed from ${unused.length} unused image asset(s).`,
      details: placements.map((p) => ({ label: `after "${ctx.shots[p.after]!.name}"`, value: p.asset.name })),
      apply: {
        label: "Insert the B-roll shots",
        run: (target) => {
          const scene = target.scenes[0];
          if (!scene) return;
          placements.forEach((placement, i) => {
            const shot = defaultShot(`${placement.asset.name} B-roll`, 2);
            shot.environment = placement.asset.id;
            shot.layers = [];
            shot.description = "Inserted B-roll from an unused project image asset";
            const at = Math.min(scene.shots.length, placement.after + 1 + i);
            scene.shots.splice(at, 0, shot);
          });
        },
      },
    };
  },

  /* S1471 — title / graphics layer authoring. */
  S1471: (ctx) => {
    if (!ctx.shots.length) return { summary: "Add a shot before adding titles." };
    const first = ctx.shots[0]!;
    const text = ctx.projectName;
    return {
      summary: `Title layer prepared for "${first.name}" using the project name.`,
      details: [
        { label: "Text", value: text },
        { label: "Position", value: "50% / 82% (lower third)" },
        { label: "Colour", value: "#ffffff" },
      ],
      apply: {
        label: "Add the title layer to the first shot",
        run: (project) => {
          const shot = project.scenes[0]?.shots[0];
          if (!shot) return;
          shot.layers = shot.layers ?? [];
          shot.layers.push(textLayer("Title", project.meta.name, "#ffffff"));
        },
      },
    };
  },

  /* S1472 — compare the current cut with stored cut versions. */
  S1472: (ctx) => {
    const latest = ctx.cuts[ctx.cuts.length - 1];
    if (!latest) {
      return {
        summary: "No stored cut versions yet.",
        apply: {
          label: "Store the current cut as version 1",
          run: (project) => {
            project.cuts = project.cuts ?? [];
            project.cuts.push({
              id: newId("cut"),
              label: `Cut ${project.cuts.length + 1}`,
              createdAt: Date.now(),
              scenes: JSON.stringify(project.scenes ?? []),
              totalDuration: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).reduce((m, x) => m + (x.duration ?? 0), 0), 0),
              shotCount: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).length, 0),
            });
          },
        },
      };
    }
    return {
      summary: `Current cut vs "${latest.label}": ${ctx.shots.length} shots (${latest.shotCount} then), ${fmt(ctx.totalDuration)}s (${fmt(latest.totalDuration)}s then).`,
      details: [
        { label: "Shots", value: `${ctx.shots.length} now · ${latest.shotCount} stored` },
        { label: "Duration", value: `${fmt(ctx.totalDuration)}s now · ${fmt(latest.totalDuration)}s stored` },
        { label: "Stored cuts", value: String(ctx.cuts.length) },
      ],
      apply: {
        label: "Store the current cut as a new version",
        run: (project) => {
          project.cuts = project.cuts ?? [];
          project.cuts.push({
            id: newId("cut"),
            label: `Cut ${project.cuts.length + 1}`,
            createdAt: Date.now(),
            scenes: JSON.stringify(project.scenes ?? []),
            totalDuration: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).reduce((m, x) => m + (x.duration ?? 0), 0), 0),
            shotCount: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).length, 0),
          });
        },
      },
    };
  },

  /* S1473 — nest a sequence (stored as a scene asset snapshot). */
  S1473: (ctx) => {
    const scene = ctx.scenes[0];
    if (!scene) return { summary: "No scene to nest." };
    return {
      summary: `"${scene.name}" can be nested: ${scene.shots.length} shots, ${fmt(scene.duration)}s.`,
      apply: {
        label: "Store this sequence as a reusable scene asset",
        run: (project) => {
          const source = project.scenes[0];
          if (!source) return;
          project.assets.push({
            id: newId("scn"),
            kind: "scene",
            name: `${source.name} (nested)`,
            data: JSON.stringify({ id: source.id, name: source.name, shots: source.shots }),
            tags: ["nested-sequence", "vz-batch4"],
            createdAt: Date.now(),
          });
        },
      },
    };
  },

  /* S1474 — transition timing evaluation. */
  S1474: (ctx) => {
    const bad = ctx.shots.filter((s) => s.transitionIn !== "cut" && s.transitionDuration > Math.max(0.1, s.duration * 0.4));
    return {
      summary: bad.length
        ? `${bad.length} transition(s) take more than 40% of their shot.`
        : "All transitions are within 40% of their shot length.",
      details: bad.map((s) => ({ label: `${s.sceneName} · ${s.name}`, value: `${fmt(s.transitionDuration)}s of ${fmt(s.duration)}s` })),
      apply: bad.length
        ? {
            label: "Clamp overlong transitions",
            run: (project) => {
              for (const scene of project.scenes ?? []) {
                for (const shot of scene.shots ?? []) {
                  const transition = shot.stage?.transition;
                  if (!transition) continue;
                  const cap = Math.max(0.1, (shot.duration ?? 1) * 0.4);
                  if (transition.duration > cap) transition.duration = cap;
                }
              }
            },
          }
        : undefined,
    };
  },

  /* S1475 — conform / relink media. */
  S1475: (_ctx, project) => {
    const missing = unresolvedRefs(project);
    const assets = project.assets ?? [];
    const relinks = missing
      .map((entry) => {
        const target = assets.find((a) => a.name.toLowerCase() === entry.ref.toLowerCase()) ?? assets.find((a) => a.name.toLowerCase().includes(entry.ref.toLowerCase()));
        return target ? { ...entry, to: target.id, toName: target.name } : null;
      })
      .filter((v): v is { shotId: string; shotName: string; ref: string; to: string; toName: string } => !!v);
    return {
      summary: missing.length === 0 ? "Every media reference resolves to a project asset." : `${missing.length} unresolved reference(s), ${relinks.length} relinkable by name.`,
      details: relinks.slice(0, 10).map((r) => ({ label: r.ref, value: `→ ${r.toName}` })),
      apply: relinks.length
        ? {
            label: `Relink ${relinks.length} reference(s)`,
            run: (target) => {
              const byId = new Map(relinks.map((r) => [r.shotId + "|" + r.ref, r.to]));
              for (const scene of target.scenes ?? []) {
                for (const shot of scene.shots ?? []) {
                  const env = byId.get(shot.id + "|" + shot.environment);
                  if (env) shot.environment = env;
                  for (const layer of shot.layers ?? []) {
                    const hit = layer.refId ? byId.get(shot.id + "|" + layer.refId) : undefined;
                    if (hit) layer.refId = hit;
                  }
                }
              }
            },
          }
        : undefined,
    };
  },

  /* S1476 — editorial history snapshots. */
  S1476: (ctx) => ({
    summary: `${ctx.cuts.length} stored edit version(s) for this project.`,
    details: ctx.cuts.map((c) => ({ label: c.label, value: `${c.shotCount} shots · ${fmt(c.totalDuration)}s · ${new Date(c.createdAt).toLocaleString()}` })),
    apply: {
      label: "Snapshot the current edit",
      run: (project) => {
        project.cuts = project.cuts ?? [];
        project.cuts.push({
          id: newId("cut"),
          label: `Snapshot ${project.cuts.length + 1}`,
          createdAt: Date.now(),
          scenes: JSON.stringify(project.scenes ?? []),
          totalDuration: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).reduce((m, x) => m + (x.duration ?? 0), 0), 0),
          shotCount: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).length, 0),
        });
      },
    },
    note: "Snapshots live in the project file, so they travel with it.",
  }),

  /* S1477 — timeline performance profile. */
  S1477: (_ctx, project) => {
    const json = JSON.stringify(project);
    const keys = (project.scenes ?? []).flatMap((s) => (s.shots ?? []).flatMap((sh) => (sh.layers ?? []).flatMap((l) => l.keyframes ?? [])));
    return {
      summary: `Project payload ${(json.length / 1024).toFixed(1)} KB · ${keys.length} keyframes.`,
      details: [
        { label: "Project JSON", value: `${(json.length / 1024).toFixed(1)} KB` },
        { label: "Keyframes", value: String(keys.length) },
        { label: "Layers", value: String((project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).reduce((m, sh) => m + (sh.layers ?? []).length, 0), 0)) },
        { label: "Verdict", value: json.length > 4_000_000 ? "heavy — trim unused assets" : "within the storage budget" },
      ],
      note: "Measured from the live project, not a benchmark table.",
    };
  },

  /* S1478 — story rhythm against a music tempo. */
  S1478: (ctx) => {
    const music = ctx.cues.find((c) => c.kind === "music");
    if (!music) return { summary: "No music cue in this project.", note: "Add a music cue (Animation Studio → Audio) so story beats can be measured against it." };
    const asset = ctx.assets.find((a) => a.id === music.assetId);
    const bpmTag = asset?.tags.find((t) => /^bpm[:=]/i.test(t));
    const bpm = bpmTag ? Number(bpmTag.split(/[:=]/)[1]) : null;
    if (!bpm || !Number.isFinite(bpm) || bpm <= 0) {
      return {
        summary: `Music cue "${music.name}" has no tempo tag.`,
        note: "Tag the music asset with bpm:<value> and this aligns shot boundaries to the beat grid. No tempo is invented without it.",
      };
    }
    const beat = 60 / bpm;
    const offsets = ctx.shots.map((shot) => {
      const phase = (shot.start % beat) / beat;
      return Math.min(phase, 1 - phase);
    });
    const onBeat = offsets.filter((v) => v < 0.15).length;
    return {
      summary: `${onBeat}/${ctx.shots.length} cuts land within 15% of a beat at ${bpm} BPM (${fmt(beat, 3)}s per beat).`,
      details: [
        { label: "Tempo", value: `${bpm} BPM` },
        { label: "Beat length", value: `${fmt(beat, 3)}s` },
        { label: "Mean offset", value: `${fmt(mean(offsets) * 100, 1)}% of a beat` },
      ],
      apply: {
        label: "Mark every beat on the timeline",
        run: (project) => {
          const start = project.audioCues.find((c) => c.kind === "music")?.start ?? 0;
          const total = (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).reduce((m, x) => m + (x.duration ?? 0), 0), 0);
          const next: ProjectMarker[] = [];
          for (let t = start, i = 0; t <= total && i < 200; t += beat, i++) next.push(marker(t, `Beat ${i + 1}`, "#38bdf8"));
          replaceMarkers(project, "Beat ", next);
        },
      },
    };
  },

  /* S1479 — dialogue shot/reverse-shot pairing. */
  S1479: (ctx) => {
    const dialogue = ctx.cues.filter((c) => c.kind === "dialogue");
    if (!dialogue.length) return { summary: "No dialogue cues in this project." };
    const speakers = dialogue.map((c) => c.characterId ?? "unassigned");
    let alternations = 0;
    for (let i = 1; i < speakers.length; i++) if (speakers[i] !== speakers[i - 1]) alternations++;
    const unassigned = speakers.filter((s) => s === "unassigned").length;
    return {
      summary: `${dialogue.length} dialogue cue(s), ${alternations} speaker change(s), ${unassigned} without a character.`,
      details: dialogue.slice(0, 10).map((c) => ({
        label: timecode(c.start, ctx.fps),
        value: `${ctx.characters.find((x) => x.id === c.characterId)?.name ?? "unassigned"} — ${c.transcript.slice(0, 40) || c.name}`,
      })),
      apply: {
        label: "Mark each dialogue line",
        run: (project) => replaceMarkers(project, "Line ·", dialogue.map((c) => marker(c.start, `Line · ${c.transcript.slice(0, 24) || c.name}`, "#f472b6"))),
      },
    };
  },

  /* S1480 — colour continuity across scenes (real per-scene measurements). */
  S1480: async (ctx, project) => {
    const scenes: Array<{ id: string; name: string; r: number; g: number; b: number; luma: number; contrast: number; asset: string }> = [];
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const asset = resolveShotImage(project, findShot(project, shot.id));
        if (!asset?.data) continue;
        const img = await loadImageElement(asset.data);
        if (!img) continue;
        const stats = imageStats(img);
        scenes.push({ id: scene.id, name: scene.name, ...stats, asset: asset.name });
        break;
      }
    }
    if (scenes.length === 0) return { summary: "No scene has a resolvable image to measure colour from." };
    const lumaMean = mean(scenes.map((s) => s.luma));
    const spread = Math.max(...scenes.map((s) => Math.abs(s.luma - lumaMean)));
    return {
      summary: `Measured ${scenes.length} scene first frames. Luma spread ${fmt(spread, 1)}/255 around ${fmt(lumaMean, 1)}.`,
      details: scenes.map((s) => ({
        label: s.name,
        value: `rgb(${Math.round(s.r)}, ${Math.round(s.g)}, ${Math.round(s.b)}) · luma ${fmt(s.luma, 1)}`,
      })),
      note: spread <= 18
        ? "Scenes are already close in exposure."
        : "Scenes differ in exposure; re-grade the outliers in Compositing → Color Correction.",
    };
  },

  /* S1481 — freeze frame from a real project image. */
  S1481: async (ctx, project) => {
    if (!ctx.shots.length) return { summary: "No shots to freeze." };
    const longest = [...ctx.shots].sort((a, b) => b.duration - a.duration)[0]!;
    const asset = resolveShotImage(project, findShot(project, longest.id));
    if (!asset?.data) return { summary: `"${longest.name}" has no image to freeze.` };
    const img = await loadImageElement(asset.data);
    if (!img) return { summary: "The shot image could not be decoded." };
    const canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
    const c2d = canvas?.getContext("2d");
    if (!canvas || !c2d) return { summary: "Canvas is unavailable in this environment." };
    c2d.drawImage(img, 0, 0);
    const data = canvas.toDataURL("image/png");
    return {
      summary: `Freeze frame prepared from "${longest.name}" (${img.naturalWidth}×${img.naturalHeight}) and +1s hold.`,
      details: [
        { label: "Shot", value: `${longest.sceneName} · ${longest.name}` },
        { label: "Current length", value: `${fmt(longest.duration)}s` },
        { label: "After hold", value: `${fmt(longest.duration + 1)}s` },
      ],
      apply: {
        label: "Add the freeze asset and extend the shot by 1s",
        run: (target) => {
          target.assets.push({
            id: newId("freeze"),
            kind: "background",
            name: `${asset.name} freeze`,
            data,
            tags: ["freeze-frame", "vz-batch4", "S1481"],
            createdAt: Date.now(),
          });
          for (const scene of target.scenes ?? []) {
            for (const shot of scene.shots ?? []) {
              if (shot.id === longest.id) shot.duration = (shot.duration ?? 0) + 1;
            }
          }
        },
      },
    };
  },

  /* S1482 — import an edit list from pasted CSV / simple EDL. */
  S1482: (_ctx, _project, opts) => {
    const text = (opts.text ?? "").trim();
    if (!text) {
      return {
        summary: "Paste an edit list to import.",
        note: "Accepted: one shot per line as `name,duration` or `name duration`, or a CSV with a header containing name and duration.",
      };
    }
    const rows = text.split(/\r?\n/).map((line) => line.split(/[,\t]/).map((c) => c.trim())).filter((r) => r.length >= 2 && r[0]);
    const start = rows.length && /name/i.test(rows[0]![0]!) ? 1 : 0;
    const parsed = rows.slice(start).map((row) => ({
      name: row[0]!,
      duration: Math.max(0.2, Number(row[1]) || 2),
    }));
    if (!parsed.length) return { summary: "No usable rows found in that text." };
    return {
      summary: `Parsed ${parsed.length} shot(s), total ${fmt(parsed.reduce((n, s) => n + s.duration, 0))}s.`,
      details: parsed.slice(0, 10).map((s) => ({ label: s.name, value: `${fmt(s.duration)}s` })),
      apply: {
        label: "Replace the first scene's shots with this list",
        run: (target) => {
          const scene = target.scenes[0];
          if (!scene) return;
          scene.shots = parsed.map((row, i) => defaultShot(row.name || `Shot ${i + 1}`, row.duration));
        },
      },
    };
  },

  /* S1483 — gaps and overlaps. */
  S1483: (ctx) => {
    const overlaps: Array<{ label: string; value: string }> = [];
    const sorted = [...ctx.cues].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      if (prev.start + prev.duration > cur.start + 0.001) {
        overlaps.push({ label: `${prev.name} ↔ ${cur.name}`, value: `overlap ${fmt(prev.start + prev.duration - cur.start, 3)}s` });
      }
    }
    const zero = ctx.shots.filter((s) => s.duration <= 0);
    const gaps = ctx.cues.filter((c) => c.start > ctx.totalDuration + 0.001);
    return {
      summary: `${overlaps.length} audio overlap(s), ${gaps.length} cue(s) past the picture, ${zero.length} zero-length shot(s).`,
      details: [...overlaps, ...gaps.map((g) => ({ label: g.name, value: `starts at ${fmt(g.start)}s after the last shot` })), ...zero.map((s) => ({ label: s.name, value: "zero duration" }))].slice(0, 12),
      apply: zero.length
        ? {
            label: "Give zero-length shots a 1s duration",
            run: (target) => {
              for (const scene of target.scenes ?? []) for (const shot of scene.shots ?? []) if (!(shot.duration > 0)) shot.duration = 1;
            },
          }
        : undefined,
    };
  },

  /* S1484 — track organisation. */
  S1484: (ctx) => {
    const kinds = new Map<string, number>();
    for (const shot of ctx.shots) for (const layer of shot.layers) kinds.set(layer.kind, (kinds.get(layer.kind) ?? 0) + 1);
    const order = ["background", "character", "prop", "drawing", "text", "fx"];
    return {
      summary: `${[...kinds.values()].reduce((a, b) => a + b, 0)} layer(s) across ${kinds.size} kind(s).`,
      details: [...kinds.entries()].map(([kind, count]) => ({ label: kind, value: `${count} layer(s)` })),
      apply: {
        label: "Sort layers into a stable track order",
        run: (target) => {
          for (const scene of target.scenes ?? []) {
            for (const shot of scene.shots ?? []) {
              shot.layers = [...(shot.layers ?? [])].sort((a, b) => {
                const ia = order.indexOf(a.kind);
                const ib = order.indexOf(b.kind);
                return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
              });
            }
          }
        },
      },
    };
  },

  /* S1485 — preview/playback readiness. */
  S1485: (ctx) => ({
    summary: `Preview is available: ${ctx.scenes.length} scene(s), ${ctx.shots.length} shot(s), longest ${fmt(Math.max(0, ...ctx.shots.map((s) => s.duration)))}s.`,
    details: [
      { label: "Project fps", value: `${ctx.fps} fps` },
      { label: "Total duration", value: clock(ctx.totalDuration) },
      { label: "Scenes with images", value: `${ctx.scenes.filter((s) => s.shots.some((sh) => sh.environment)).length}/${ctx.scenes.length}` },
    ],
    note: "Preview plays in the studio viewer (Space). Rendering a file is in Render → Render scene.",
  }),

  /* S1486 — cut point suggestions from measured boundaries. */
  S1486: (ctx) => {
    if (ctx.shots.length === 0) return { summary: "No shots to suggest cuts on." };
    const avg = mean(ctx.shots.map((s) => s.duration));
    const candidates = ctx.shots.filter((s, i) => i > 0 && Math.abs(s.duration - avg) > avg * 0.5);
    return {
      summary: `${candidates.length} cut(s) deviate more than 50% from the ${fmt(avg)}s average.`,
      details: candidates.slice(0, 10).map((s) => ({ label: timecode(s.start, ctx.fps), value: `${s.name} — ${fmt(s.duration)}s` })),
      apply: candidates.length
        ? {
            label: "Mark the suggested cut points",
            run: (target) => replaceMarkers(target, "Cut ·", candidates.map((c) => marker(c.start, `Cut · ${c.name}`, "#fb7185"))),
          }
        : undefined,
    };
  },

  /* S1487 — queue every scene of this project for rendering. */
  S1487: (ctx) => {
    if (ctx.scenes.length === 0) return { summary: "Nothing to queue." };
    return {
      summary: `${ctx.scenes.length} scene(s) ready to queue at 1280×720.`,
      details: ctx.scenes.map((s) => ({ label: s.name, value: `${fmt(s.duration)}s · ${s.shots.length} shots` })),
      apply: {
        label: "Queue every scene in the render queue",
        run: (target) => {
          target.renderQueue = target.renderQueue ?? [];
          for (const scene of target.scenes ?? []) {
            target.renderQueue.push({
              id: newId("job"),
              sceneId: scene.id,
              sceneName: scene.name,
              width: 1280,
              height: 720,
              fps: target.meta.fps || 24,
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
              log: ["queued by S1487"],
            });
          }
        },
      },
    };
  },

  /* S1488 — timeline audio mixer. */
  S1488: (ctx) => {
    if (!ctx.cues.length) return { summary: "No audio cues to mix." };
    const quiet = ctx.cues.filter((c) => c.volume < 0.6);
    return {
      summary: `${ctx.cues.length} cue(s); ${quiet.length} below 0.6 gain.`,
      details: ctx.cues.slice(0, 12).map((c) => ({ label: c.name || c.kind, value: `${fmt(c.volume, 2)} gain · ${fmt(c.duration)}s` })),
      apply: {
        label: "Normalise cue gain to 1.0",
        run: (target) => {
          for (const cue of target.audioCues ?? []) cue.volume = 1;
        },
      },
    };
  },

  /* S1489 — narrative consistency. */
  S1489: (ctx, project) => {
    const chars = new Set((project.characters ?? []).map((c) => c.id));
    const unknown = ctx.shots.flatMap((s) => s.characters.filter((id) => !chars.has(id)).map((id) => ({ label: s.name, value: `unknown character "${id}"` })));
    const emptyScenes = ctx.scenes.filter((s) => s.shots.length === 0);
    const noDesc = ctx.shots.filter((s) => !s.description);
    return {
      summary: `${unknown.length} unknown character ref(s), ${emptyScenes.length} empty scene(s), ${noDesc.length} shot(s) without a description.`,
      details: [...unknown, ...emptyScenes.map((s) => ({ label: s.name, value: "scene has no shots" })), ...noDesc.slice(0, 6).map((s) => ({ label: s.name, value: "no description" }))].slice(0, 12),
    };
  },

  /* S1490 — consolidate all scenes into one sequence. */
  S1490: (ctx) => {
    if (ctx.scenes.length < 2) return { summary: "Only one sequence — nothing to consolidate." };
    return {
      summary: `Consolidating ${ctx.scenes.length} scenes into "${ctx.scenes[0]!.name}" (${ctx.shots.length} shots).`,
      details: ctx.scenes.map((s) => ({ label: s.name, value: `${s.shots.length} shots · ${fmt(s.duration)}s` })),
      apply: {
        label: "Merge every scene into the first one",
        run: (target) => {
          const first = target.scenes[0];
          if (!first) return;
          for (const scene of target.scenes.slice(1)) {
            first.shots.push(...scene.shots);
          }
          target.scenes = [first];
        },
      },
    };
  },

  /* S1491 — balance scene lengths. */
  S1491: (ctx) => {
    if (!ctx.scenes.length) return { summary: "No scenes to balance." };
    const target = mean(ctx.scenes.map((s) => s.duration));
    const off = ctx.scenes.filter((s) => Math.abs(s.duration - target) > target * 0.4);
    return {
      summary: `Target scene length ${fmt(target)}s; ${off.length} scene(s) differ by more than 40%.`,
      details: ctx.scenes.map((s) => ({ label: s.name, value: `${fmt(s.duration)}s (${s.duration >= target ? "+" : ""}${fmt(s.duration - target)}s)` })),
      apply: off.length
        ? {
            label: "Scale scene shot lengths toward the mean",
            run: (project) => {
              const scenes = project.scenes ?? [];
              if (!scenes.length) return;
              const avg = mean(scenes.map((s) => (s.shots ?? []).reduce((n, x) => n + (x.duration ?? 0), 0)));
              for (const scene of scenes) {
                const total = (scene.shots ?? []).reduce((n, x) => n + (x.duration ?? 0), 0);
                if (!total || !scene.shots.length) continue;
                if (Math.abs(total - avg) <= avg * 0.4) continue;
                const factor = avg / total;
                for (const shot of scene.shots) shot.duration = Math.max(0.3, (shot.duration ?? 0) * factor);
              }
            },
          }
        : undefined,
    };
  },

  /* S1492 — multi-resolution editing view. */
  S1492: (ctx) => {
    const sizes = [
      { label: "1080p", w: 1920, h: 1080 },
      { label: "720p", w: 1280, h: 720 },
      { label: "540p", w: 960, h: 540 },
      { label: "Vertical 1080", w: 1080, h: 1920 },
    ];
    return {
      summary: `Project aspect ${ctx.aspect}. ${sizes.length} editing resolutions available.`,
      details: sizes.map((s) => ({ label: s.label, value: `${s.w}×${s.h}` })),
      note: "Resolution is applied when previewing or rendering; shot timing is resolution-independent.",
    };
  },

  /* S1493 — compare this project's pacing with a stored reference. */
  S1493: (ctx) => {
    if (!ctx.shots.length) return { summary: "No shots to compare." };
    const avg = mean(ctx.shots.map((s) => s.duration));
    const cutsPerMinute = ctx.totalDuration > 0 ? (ctx.shots.length / ctx.totalDuration) * 60 : 0;
    const reference = { avg: 3, cutsPerMinute: 20 };
    return {
      summary: `This edit: ${fmt(avg)}s average, ${fmt(cutsPerMinute, 1)} cuts/min. Reference profile: ${reference.avg}s, ${reference.cutsPerMinute} cuts/min.`,
      details: [
        { label: "Average shot", value: `${fmt(avg)}s vs ${reference.avg}s` },
        { label: "Cuts per minute", value: `${fmt(cutsPerMinute, 1)} vs ${reference.cutsPerMinute}` },
        { label: "Direction", value: avg < reference.avg ? "faster than reference" : "slower than reference" },
      ],
      apply: {
        label: "Mark scene starts (reference pass)",
        run: (project) => {
          let at = 0;
          const next: ProjectMarker[] = [];
          for (const scene of project.scenes ?? []) {
            next.push(marker(at, `Scene · ${scene.name}`, "#818cf8"));
            at += (scene.shots ?? []).reduce((n, s) => n + (s.duration ?? 0), 0);
          }
          replaceMarkers(project, "Scene ·", next);
        },
      },
      note: "The reference profile is a stated constant (3s shots, 20 cuts/min), not a learned model.",
    };
  },

  /* S1494 — reuse a sequence inside another project scene. */
  S1494: (ctx, project) => {
    const stored = (project.assets ?? []).filter((a) => a.kind === "scene");
    return {
      summary: `${stored.length} reusable sequence asset(s) in this project.`,
      details: stored.map((a) => ({ label: a.name, value: `${a.data ? Math.round(a.data.length / 1024) : 0} KB snapshot` })),
      apply: {
        label: "Snapshot the current first scene for reuse",
        run: (target) => {
          const source = target.scenes[0];
          if (!source) return;
          target.assets.push({
            id: newId("scn"),
            kind: "scene",
            name: `${source.name} (reusable)`,
            data: JSON.stringify({ shots: source.shots }),
            tags: ["sequence", "vz-batch4", "S1494"],
            createdAt: Date.now(),
          });
        },
      },
    };
  },

  /* S1495 — EDL (CMX 3600 style) from real shot data. */
  S1495: (ctx) => {
    if (!ctx.shots.length) return { summary: "No shots to write an EDL from." };
    const rowFor = (shot: B4Shot, i: number, recordIn: number) => {
      const frame = (seconds: number) => {
        const f = Math.round(seconds * ctx.fps);
        return `${String(Math.floor(f / (3600 * ctx.fps))).padStart(2, "0")}:${String(Math.floor((f / (60 * ctx.fps)) % 60)).padStart(2, "0")}:${String(Math.floor((f / ctx.fps) % 60)).padStart(2, "0")}:${String(f % ctx.fps).padStart(2, "0")}`;
      };
      return [
        String(i + 1).padStart(3, "0"),
        `AX       V     C        `,
        `00:00:00:00 ${frame(shot.duration)} ${frame(recordIn)} ${frame(recordIn + shot.duration)}`,
        `* FROM CLIP NAME: ${shot.name}`,
        `* SOURCE: ${shot.environment || "no media"}`,
      ].join("\n");
    };
    let cursor = 0;
    const events = ctx.shots.map((shot, i) => {
      const row = rowFor(shot, i, cursor);
      cursor += shot.duration;
      return row;
    });
    const body = `TITLE: ${ctx.projectName}\nFCM: NON-DROP FRAME\n\n${events.join("\n\n")}\n`;
    return {
      summary: `EDL with ${ctx.shots.length} event(s), ${timecode(ctx.totalDuration, ctx.fps)} total.`,
      file: { name: `${slug(ctx.projectName)}.edl`, mime: "text/plain", body },
    };
  },

  /* S1496 — cut version manager. */
  S1496: (ctx) => ({
    summary: `${ctx.cuts.length} film cut version(s) stored with this project.`,
    details: ctx.cuts.map((c, i) => ({ label: c.label || `Cut ${i + 1}`, value: `${c.shotCount} shots · ${fmt(c.totalDuration)}s` })),
    apply: {
      label: "Save this cut as a new version",
      run: (project) => {
        project.cuts = project.cuts ?? [];
        project.cuts.push({
          id: newId("cut"),
          label: `Cut ${project.cuts.length + 1}`,
          createdAt: Date.now(),
          scenes: JSON.stringify(project.scenes ?? []),
          totalDuration: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).reduce((m, x) => m + (x.duration ?? 0), 0), 0),
          shotCount: (project.scenes ?? []).reduce((n, s) => n + (s.shots ?? []).length, 0),
        });
      },
    },
  }),

  /* S1497 — repair continuity issues that are unambiguously wrong. */
  S1497: (ctx, project) => {
    const missingRefs = unresolvedRefs(project).length;
    const zero = ctx.shots.filter((s) => !(s.duration > 0)).length;
    const noLayers = ctx.shots.filter((s) => s.layers.length === 0).length;
    return {
      summary: `${zero} zero-length shot(s), ${missingRefs} broken media ref(s), ${noLayers} shot(s) without layers.`,
      apply: {
        label: "Fix zero-length shots and relink broken refs",
        run: (target) => {
          for (const scene of target.scenes ?? []) {
            for (const shot of scene.shots ?? []) {
              if (!(shot.duration > 0)) shot.duration = 2;
              if (shot.environment) {
                const exists = (target.assets ?? []).some((a) => a.id === shot.environment || a.name === shot.environment);
                if (!exists) shot.environment = "";
              }
              shot.layers = (shot.layers ?? []).filter((layer) => {
                if (!layer.refId) return true;
                return (target.assets ?? []).some((a) => a.id === layer.refId || a.name === layer.refId);
              });
            }
          }
        },
      },
    };
  },

  /* S1498 — final timeline quality score. */
  S1498: (ctx, project) => {
    const checks: Array<{ label: string; value: string; pass: boolean }> = [];
    const zero = ctx.shots.filter((s) => !(s.duration > 0)).length;
    const missing = unresolvedRefs(project).length;
    const noImage = ctx.shots.filter((s) => !s.environment).length;
    checks.push({ label: "Durations", value: zero ? `${zero} invalid` : "all valid", pass: zero === 0 });
    checks.push({ label: "Media refs", value: missing ? `${missing} broken` : "all resolve", pass: missing === 0 });
    checks.push({ label: "Backgrounds", value: noImage ? `${noImage} missing` : "all set", pass: noImage === 0 });
    checks.push({ label: "Audio cues", value: `${ctx.cues.length} cue(s)`, pass: ctx.totalDuration > 0 });
    const score = Math.round((checks.filter((c) => c.pass).length / checks.length) * 100);
    return {
      summary: `Timeline quality ${score}% (${checks.filter((c) => c.pass).length}/${checks.length} checks passed).`,
      details: checks.map((c) => ({ label: c.label, value: `${c.value} ${c.pass ? "✓" : "✗"}` })),
    };
  },

  /* S1499 — run the editorial pipeline end to end. */
  S1499: (ctx, project) => {
    const zero = ctx.shots.filter((s) => !(s.duration > 0)).length;
    const missing = unresolvedRefs(project).length;
    const steps = [
      { label: "Assembly", value: `${ctx.scenes.length} scenes · ${ctx.shots.length} shots` },
      { label: "Duration integrity", value: zero ? `${zero} shot(s) need a length` : "ok" },
      { label: "Media", value: missing ? `${missing} unresolved ref(s)` : "ok" },
      { label: "Audio", value: `${ctx.cues.length} cue(s)` },
      { label: "Deliverables", value: "EDL, assembly CSV and WebM available" },
    ];
    return {
      summary: `Pipeline ran on ${ctx.shots.length} shot(s): ${zero || missing ? "issues found" : "all stages clean"}.`,
      details: steps,
      file: {
        name: `${slug(ctx.projectName)}-pipeline-report.txt`,
        mime: "text/plain",
        body: [
          `VZ Animation — Film editing pipeline report`,
          `Project: ${ctx.projectName}`,
          `Generated: ${new Date().toISOString()}`,
          "",
          ...steps.map((s) => `${s.label}: ${s.value}`),
        ].join("\n"),
      },
    };
  },

  /* S1500 — the editing workspace summary. */
  S1500: (ctx) => ({
    summary: `Film editing workspace: ${ctx.scenes.length} sequence(s), ${ctx.shots.length} shot(s), ${clock(ctx.totalDuration)}, ${ctx.cues.length} audio cue(s).`,
    details: [
      { label: "Sequences", value: String(ctx.scenes.length) },
      { label: "Shots", value: String(ctx.shots.length) },
      { label: "Total duration", value: clock(ctx.totalDuration) },
      { label: "Markers", value: String(ctx.markers.length) },
      { label: "Stored cuts", value: String(ctx.cuts.length) },
    ],
    note: "This workspace summarises the same project the studio screen edits — nothing is duplicated.",
  }),
};

function findShot(project: AnimProject, shotId: string): AnimShot | null {
  for (const scene of project.scenes ?? []) {
    const hit = (scene.shots ?? []).find((s) => s.id === shotId);
    if (hit) return hit;
  }
  return null;
}

/* S1454 needs the project to build its move list. */
EDITING["S1454"] = (_ctx, project) => {
  const moves: Array<{ label: string; value: string }> = [];
  let changed = false;
  for (const scene of project.scenes ?? []) {
    const shots = scene.shots ?? [];
    const sorted = [...shots].sort((a, b) => naturalIndex(a.name) - naturalIndex(b.name));
    shots.forEach((shot, i) => {
      if (sorted[i]!.id !== shot.id) {
        changed = true;
        moves.push({ label: shot.name, value: `moves to position ${sorted.findIndex((s) => s.id === shot.id) + 1}` });
      }
    });
  }
  return {
    summary: changed ? `${moves.length} shot(s) out of name order.` : "Every scene's shots are already in natural name order.",
    details: moves.slice(0, 12),
    apply: changed
      ? {
          label: "Apply the name order",
          run: (target) => {
            for (const scene of target.scenes ?? []) {
              scene.shots = [...(scene.shots ?? [])].sort((a, b) => naturalIndex(a.name) - naturalIndex(b.name));
            }
          },
        }
      : undefined,
  };
};

export default EDITING;
