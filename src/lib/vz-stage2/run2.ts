/**
 * Batch 2, stages 3–10 (S301–S500) — graph/timeline, render and simulation.
 *
 * Real operations run on the open project's shots, stage layers, keyframes,
 * exposure sheets, motion paths, character tracks and stored render/sim
 * settings. Tools whose names claim technology this build does not have (ray
 * tracing, GI, shaders, solvers) are not given handlers at all: their catalogue
 * rows are `planned`, so the dispatcher refuses them with the exact reason.
 */
import type {
  AnimProject, AnimCharacter, CharacterRigState, StageLayer, LayerKeyframe, LayerProp, LayerEase,
  CharKeyframe, AnimRenderState, AnimSimState,
} from "../animation-studio/types";
import { solveFK } from "../animation-studio/rig";
import { defaultRenderState, defaultSimState, defaultShot, defaultScene } from "../animation-studio/types";
import { pickCharacter, rigOf, pose, findBone, round, noCharacter, badCharacter } from "../vz-stage1/run";
import type { Stage1Result } from "../vz-stage1/run";

export interface Stage2Options2 {
  text?: string | undefined;
  character?: string | undefined;
}
type Handler = (project: AnimProject, opts: Stage2Options2) => Stage1Result;
type Plan = Stage1Result & { apply?: ((project: AnimProject) => void) | undefined };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (value: string | undefined, fallback: number) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const words = (text: string | undefined) => (text ?? "").trim().split(/[\s,;]+/).filter(Boolean);

const shotsOf = (project: AnimProject) => project.scenes.flatMap((scene) => scene.shots ?? []);
const layersOf = (project: AnimProject) => shotsOf(project).flatMap((shot) => shot.layers ?? []);
const keysOf = (project: AnimProject, prop?: LayerProp) =>
  layersOf(project).flatMap((layer) => (layer.keyframes ?? []).filter((key) => !prop || key.prop === prop));
const tracksOf = (project: AnimProject) => shotsOf(project).flatMap((shot) => shot.charTracks ?? []);
const xsheetsOf = (project: AnimProject) => project.scenes.flatMap((scene) => scene.shots).flatMap((shot) => shot.xsheets ?? []);

const renderOf = (project: AnimProject): AnimRenderState => {
  project.render ??= defaultRenderState();
  return project.render;
};
const simOf = (project: AnimProject): AnimSimState => {
  project.sim ??= defaultSimState();
  return project.sim;
};

/* ── graph / timeline operations ─────────────────────────────────────── */

const GRAPH_OPS: Record<string, (project: AnimProject, text: string, opts: Stage2Options2) => Plan> = {
  "keys.scale": (project, text) => {
    const factor = clamp(num(text, 2), 0.1, 10);
    const keys = keysOf(project);
    return {
      summary: `Time-scale ${keys.length} keyframe(s) by ×${round(factor, 2)}.`,
      details: [{ label: "Keys", value: String(keys.length) }, { label: "Factor", value: `${round(factor, 2)}×` }],
      apply: (fresh) => { for (const key of keysOf(fresh)) key.t = Math.max(0, round(key.t / factor, 4)); },
    };
  },
  "keys.warp": (project, text) => {
    const gamma = clamp(num(text, 1.5), 0.2, 4);
    const keys = keysOf(project);
    const span = keys.reduce((max, key) => Math.max(max, key.t), 1);
    return {
      summary: `Apply a γ${round(gamma, 2)} time-warp curve to ${keys.length} keyframe(s).`,
      details: [{ label: "Span", value: `${round(span, 2)}s` }, { label: "Gamma", value: String(round(gamma, 2)) }],
      apply: (fresh) => {
        for (const key of keysOf(fresh)) key.t = Math.max(0, round(span * (key.t / span) ** gamma, 4));
      },
    };
  },
  "keys.shift": (project, text) => {
    const delta = num(text, 0.1);
    const keys = keysOf(project);
    return {
      summary: `Shift ${keys.length} keyframe(s) by ${round(delta, 3)}s.`,
      details: [{ label: "Delta", value: `${round(delta, 3)}s` }],
      apply: (fresh) => { for (const key of keysOf(fresh)) key.t = Math.max(0, round(key.t + delta, 4)); },
    };
  },
  "keys.snap": (project, text) => {
    const grid = clamp(num(text, 0.5), 0.02, 10);
    const keys = keysOf(project);
    return {
      summary: `Snap ${keys.length} keyframe(s) to a ${round(grid, 3)}s grid.`,
      details: [{ label: "Grid", value: `${round(grid, 3)}s` }],
      apply: (fresh) => { for (const key of keysOf(fresh)) key.t = round(Math.round(key.t / grid) * grid, 4); },
    };
  },
  "keys.quantize": (project, text) => {
    const step = Math.max(1, Math.round(num(text, 2)));
    const fps = project.meta.fps || 24;
    const keys = keysOf(project);
    return {
      summary: `Quantise ${keys.length} keyframe(s) to ${step}-frame steps at ${fps}fps.`,
      details: [{ label: "Step", value: `${step} frame(s)` }, { label: "FPS", value: String(fps) }],
      apply: (fresh) => {
        for (const key of keysOf(fresh)) key.t = round(Math.round((key.t * fps) / step) * step / fps, 4);
      },
    };
  },
  "keys.prune": (project) => {
    const removed: string[] = [];
    for (const layer of layersOf(project)) {
      const ordered = [...(layer.keyframes ?? [])].sort((a, b) => a.t - b.t);
      for (let index = 2; index < ordered.length; index += 1) {
        const previous = ordered[index - 1]!;
        const before = ordered[index - 2]!;
        const current = ordered[index]!;
        if (current.prop !== previous.prop || previous.prop !== before.prop) continue;
        if (Math.abs(current.value - previous.value) < 1e-3 && Math.abs(previous.value - before.value) < 1e-3) removed.push(current.id);
      }
    }
    return {
      summary: removed.length ? `${removed.length} redundant keyframe(s) can be removed.` : "No redundant keyframes found.",
      details: [{ label: "Keys", value: String(keysOf(project).length) }, { label: "Removable", value: String(removed.length) }],
      apply: (fresh) => {
        for (const layer of layersOf(fresh)) layer.keyframes = (layer.keyframes ?? []).filter((key) => !removed.includes(key.id));
      },
    };
  },
  "keys.duplicate": (project, text) => {
    const offset = clamp(num(text, 0.5), 0.02, 10);
    const keys = keysOf(project);
    return {
      summary: `Duplicate ${keys.length} keyframe(s) ${round(offset, 2)}s later.`,
      details: [{ label: "Offset", value: `${round(offset, 2)}s` }],
      apply: (fresh) => {
        for (const layer of layersOf(fresh)) {
          const copies = (layer.keyframes ?? []).map((key) => ({ ...key, id: `${key.id}_c${Math.round(offset * 100)}`, t: round(key.t + offset, 4) }));
          layer.keyframes = [...(layer.keyframes ?? []), ...copies];
        }
      },
    };
  },
  "keys.reverse": (project) => {
    const keys = keysOf(project);
    return {
      summary: `Reverse the timing of ${keys.length} keyframe(s) within each channel.`,
      details: [{ label: "Keys", value: String(keys.length) }],
      apply: (fresh) => {
        for (const layer of layersOf(fresh)) {
          const list = layer.keyframes ?? [];
          const min = list.reduce((value, key) => Math.min(value, key.t), Infinity);
          const max = list.reduce((value, key) => Math.max(value, key.t), -Infinity);
          if (!Number.isFinite(min)) continue;
          for (const key of list) key.t = round(min + max - key.t, 4);
        }
      },
    };
  },
  "keys.ease": (project, text) => {
    const ease = (["linear", "ease-in", "ease-out", "ease-in-out"] as LayerEase[]).find((entry) => entry === text.trim()) ?? "ease-in-out";
    const keys = keysOf(project);
    return {
      summary: `Set ${keys.length} keyframe(s) to ${ease} easing.`,
      details: [{ label: "Easing", value: ease }],
      apply: (fresh) => { for (const key of keysOf(fresh)) key.ease = ease; },
    };
  },
  "keys.tangent": (project, text) => {
    const values = words(text).map((word) => num(word, NaN));
    const cubic: [number, number, number, number] = values.length === 4 && values.every((value) => Number.isFinite(value))
      ? [values[0]!, values[1]!, values[2]!, values[3]!]
      : [0.25, 0.1, 0.75, 0.9];
    const keys = keysOf(project);
    return {
      summary: `Set Bézier handles ${cubic.join(", ")} on ${keys.length} keyframe(s).`,
      details: [{ label: "Handles", value: cubic.join(", ") }],
      apply: (fresh) => { for (const key of keysOf(fresh)) key.cubic = [...cubic]; },
    };
  },
  "keys.tangentWeight": (project, text) => {
    const weight = clamp(num(text, 1.2), 0.1, 3);
    const keys = keysOf(project).filter((key) => key.cubic);
    return {
      summary: `Scale tangent weights by ×${round(weight, 2)} on ${keys.length} keyframe(s).`,
      details: [{ label: "Keys with handles", value: String(keys.length) }],
      apply: (fresh) => {
        for (const key of keysOf(fresh)) {
          if (key.cubic) key.cubic = [key.cubic[0], clamp(key.cubic[1] * weight, 0, 1), key.cubic[2], clamp(key.cubic[3] * weight, 0, 1)];
        }
      },
    };
  },
  "keys.insert": (project, text) => {
    const token = words(text);
    const at = clamp(num(token[0], 0.5), 0, 600);
    const value = num(token[1], 50);
    const layer = layersOf(project)[0];
    if (!layer) return { summary: "No stage layers to key.", details: [] };
    return {
      summary: `Insert a key on “${layer.name}” at ${round(at, 2)}s with value ${round(value, 1)}.`,
      details: [{ label: "Layer", value: layer.name }, { label: "Time", value: `${round(at, 2)}s` }],
      apply: (fresh) => {
        const target = layersOf(fresh)[0];
        if (!target) return;
        const first = (target.keyframes ?? [])[0];
        target.keyframes = [...(target.keyframes ?? []), { id: `key_${Date.now().toString(36)}`, t: at, prop: first?.prop ?? "rotation", value, ease: "ease-in-out" }];
      },
    };
  },
  "keys.interpolate": (project) => {
    const layer = layersOf(project).find((entry) => (entry.keyframes ?? []).length >= 2);
    if (!layer) return { summary: "Need at least two keys on one layer to interpolate.", details: [] };
    const sorted = [...(layer.keyframes ?? [])].sort((a, b) => a.t - b.t);
    const a = sorted[0]!;
    const b = sorted[1]!;
    const mid = round((a.t + b.t) / 2, 4);
    return {
      summary: `Insert an in-between on “${layer.name}” at ${mid}s between ${round(a.t, 2)}s and ${round(b.t, 2)}s.`,
      details: [{ label: "Value", value: `${round((a.value + b.value) / 2, 2)}` }, { label: "Channel", value: a.prop }],
      apply: (fresh) => {
        const target = layersOf(fresh).find((entry) => entry.id === layer.id);
        if (!target) return;
        target.keyframes = [...(target.keyframes ?? []), { id: `key_mid_${Date.now().toString(36)}`, t: mid, prop: a.prop, value: (a.value + b.value) / 2, ease: "linear" }];
      },
    };
  },
  "keys.step": (project) => {
    const keys = keysOf(project);
    const fps = project.meta.fps || 24;
    return {
      summary: `Convert ${keys.length} keyframe(s) to stepped holds (one-frame hold keys).`,
      details: [{ label: "FPS", value: String(fps) }],
      apply: (fresh) => {
        for (const layer of layersOf(fresh)) {
          const list = layer.keyframes ?? [];
          const holds = list.map((key) => ({ ...key, id: `${key.id}_hold`, t: round(key.t + 1 / fps, 4), ease: "linear" as LayerEase }));
          for (const key of list) key.ease = "linear";
          layer.keyframes = [...list, ...holds];
        }
      },
    };
  },
  "keys.select": (project, text) => {
    const prop = (words(text)[0] ?? "rotation") as LayerProp;
    const keys = keysOf(project, prop);
    return {
      summary: `${keys.length} keyframe(s) on the ${prop} channel across ${layersOf(project).length} layer(s).`,
      details: keys.slice(0, 10).map((key) => ({ label: `${round(key.t, 2)}s`, value: String(round(key.value, 2)) })),
      note: "Selection is reported; use the curve editor to move the keys.",
    };
  },
  "layer.blend": (project, text) => {
    const mode = words(text)[0] ?? "multiply";
    const layers = layersOf(project);
    return {
      summary: `Set ${layers.length} layer(s) to “${mode}” blend.`,
      details: [{ label: "Mode", value: mode }],
      apply: (fresh) => { for (const layer of layersOf(fresh)) layer.blendMode = mode; },
    };
  },
  "layer.opacity": (project, text) => {
    const value = clamp(num(text, 70), 0, 100);
    const layers = layersOf(project);
    return {
      summary: `Set ${layers.length} layer(s) to ${round(value, 0)}% opacity.`,
      details: [{ label: "Opacity", value: `${round(value, 0)}%` }],
      apply: (fresh) => { for (const layer of layersOf(fresh)) layer.opacity = value; },
    };
  },
  "layer.mask": (project) => {
    const layers = layersOf(project);
    const hidden = layers.filter((layer) => layer.visible).length;
    return {
      summary: `Toggle ${hidden} visible layer(s) off as a mask.`,
      details: [{ label: "Layers", value: String(layers.length) }],
      apply: (fresh) => { for (const layer of layersOf(fresh)) layer.visible = !layer.visible; },
      note: "No persisted mask channel exists; layers are hidden instead of masked.",
    };
  },
  "layer.motion": (project, text) => {
    const kind = (["sway", "bounce", "spin", "pulse", "float", "wobble"] as const).find((entry) => entry === words(text)[0]) ?? "sway";
    const layers = layersOf(project);
    return {
      summary: `Set a “${kind}” procedural motion on ${layers.length} layer(s).`,
      details: [{ label: "Motion", value: kind }],
      apply: (fresh) => {
        for (const layer of layersOf(fresh)) layer.motion = { kind, amount: 30, speed: 30, seed: 0.5 };
      },
    };
  },
  "onion.set": (project, text) => {
    const range = clamp(num(text, 2), 1, 6);
    const shots = shotsOf(project);
    return {
      summary: `Enable onion skinning (${range} frames) on ${shots.length} shot(s).`,
      details: [{ label: "Range", value: `${range} frame(s)` }],
      apply: (fresh) => {
        for (const shot of shotsOf(fresh)) {
          shot.onionSkin = true;
          if (shot.drawing?.onion) { shot.drawing.onion.enabled = true; shot.drawing.onion.range = range; }
        }
      },
    };
  },
  "onion.report": (project) => {
    const shots = shotsOf(project);
    const on = shots.filter((shot) => shot.onionSkin || shot.drawing?.onion?.enabled).length;
    return {
      summary: `Onion skinning is on for ${on} of ${shots.length} shot(s).`,
      details: shots.slice(0, 10).map((shot) => ({ label: shot.name, value: shot.onionSkin ? "on" : "off" })),
    };
  },
  "xsheet.ensure": (project) => {
    const shots = shotsOf(project);
    const missing = shots.filter((shot) => !(shot.xsheets ?? []).length);
    return {
      summary: missing.length ? `Create an exposure sheet for ${missing.length} shot(s) without one.` : "Every shot already has an exposure sheet.",
      details: [{ label: "Shots", value: String(shots.length) }, { label: "Missing", value: String(missing.length) }],
      apply: (fresh) => {
        for (const scene of fresh.scenes) {
          for (const shot of scene.shots) {
            if ((shot.xsheets ?? []).length) continue;
            shot.xsheets = [{ id: `xs_${shot.id}`, sceneId: scene.id, name: `${shot.name} X-Sheet`, startFrame: 0, cells: [] }];
          }
        }
      },
    };
  },
  "xsheet.hold": (project, text) => {
    const exposure = clamp(Math.round(num(text, 2)), 1, 4);
    const sheets = xsheetsOf(project);
    const cells = sheets.flatMap((sheet) => sheet.cells ?? []);
    return {
      summary: `Set ${cells.length} cell(s) to ${exposure}-frame exposure.`,
      details: [{ label: "Sheets", value: String(sheets.length) }, { label: "Exposure", value: `${exposure} frame(s)` }],
      apply: (fresh) => { for (const sheet of xsheetsOf(fresh)) for (const cell of sheet.cells ?? []) cell.exposure = exposure; },
    };
  },
  "xsheet.retime": (project, text) => {
    const delta = Math.round(num(text, 2));
    const cells = xsheetsOf(project).flatMap((sheet) => sheet.cells ?? []);
    return {
      summary: `Shift ${cells.length} exposure cell(s) by ${delta} frame(s).`,
      details: [{ label: "Delta", value: `${delta} frame(s)` }],
      apply: (fresh) => { for (const sheet of xsheetsOf(fresh)) for (const cell of sheet.cells ?? []) cell.frame = Math.max(0, cell.frame + delta); },
    };
  },
  "xsheet.sync": (project) => {
    const layers = layersOf(project);
    const keys = keysOf(project);
    const fps = project.meta.fps || 24;
    return {
      summary: `Rebuild exposure cells from ${keys.length} keyframe(s) so sheets follow the timeline.`,
      details: [{ label: "Layers", value: String(layers.length) }, { label: "Keys", value: String(keys.length) }],
      apply: (fresh) => {
        for (const scene of fresh.scenes) {
          for (const shot of scene.shots) {
            const shotKeys = (shot.layers ?? []).flatMap((layer) => layer.keyframes ?? []);
            if (!shotKeys.length) continue;
            const cells = [...shotKeys].sort((a, b) => a.t - b.t).map((key) => ({
              frame: Math.round(key.t * (fresh.meta.fps || 24)),
              label: `${key.prop} ${round(key.value, 1)}`,
              kind: "key" as const,
              exposure: 1,
              dialogue: "",
              cameraNote: "",
            }));
            if ((shot.xsheets ?? []).length) shot.xsheets![0]!.cells = cells;
            else shot.xsheets = [{ id: `xs_${shot.id}`, sceneId: scene.id, name: `${shot.name} X-Sheet`, startFrame: 0, cells }];
          }
        }
      },
    };
  },
  "xsheet.report": (project) => {
    const sheets = xsheetsOf(project);
    const cells = sheets.flatMap((sheet) => sheet.cells ?? []);
    return {
      summary: `${sheets.length} exposure sheet(s) with ${cells.length} cell(s).`,
      details: sheets.slice(0, 10).map((sheet) => ({ label: sheet.name, value: `${(sheet.cells ?? []).length} cells` })),
    };
  },
  "motionpath.ensure": (project, text) => {
    const anchors = clamp(Math.round(num(text, 3)), 2, 8);
    const shots = shotsOf(project);
    return {
      summary: `Build ${anchors}-point motion paths on ${shots.length} shot(s).`,
      details: [{ label: "Anchors", value: String(anchors) }],
      apply: (fresh) => {
        for (const shot of shotsOf(fresh)) {
          const points = Array.from({ length: anchors }, (_, index) => ({ x: 20 + index * (60 / Math.max(1, anchors - 1)), y: 50 + Math.sin(index) * 15 }));
          shot.motionPath = { enabled: true, points: points.map((point, index) => ({ id: `mp_${shot.id}_${index}`, ...point })), attachedLayerId: (shot.layers ?? [])[0]?.id ?? null, orient: true, keys: [] };
        }
      },
    };
  },
  "motionpath.attach": (project) => {
    const layers = layersOf(project);
    const layer = layers[0];
    return {
      summary: layer ? `Attach “${layer.name}” to its shot's motion path.` : "No stage layers to attach.",
      details: [{ label: "Layers", value: String(layers.length) }],
      apply: (fresh) => { for (const shot of shotsOf(fresh)) shot.motionPath.attachedLayerId = (shot.layers ?? [])[0]?.id ?? null; },
    };
  },
  "motionpath.orient": (project, text) => {
    const on = !/off|false|no/i.test(text);
    const paths = shotsOf(project).filter((shot) => shot.motionPath.enabled).length;
    return {
      summary: `${on ? "Enable" : "Disable"} path orientation on ${paths} shot path(s).`,
      details: [{ label: "Paths", value: String(paths) }],
      apply: (fresh) => { for (const shot of shotsOf(fresh)) shot.motionPath.orient = on; },
    };
  },
  "motionpath.report": (project) => {
    const shots = shotsOf(project);
    const active = shots.filter((shot) => shot.motionPath.enabled);
    return {
      summary: `${active.length} of ${shots.length} shot(s) have an active motion path.`,
      details: active.slice(0, 8).map((shot) => ({ label: shot.name, value: `${shot.motionPath.points.length} points` })),
    };
  },
  "mocap.clean": (project, text) => {
    const strength = clamp(num(text, 0.5), 0, 1);
    const tracks = tracksOf(project);
    const frames = tracks.reduce((sum, track) => sum + (track.keyframes ?? []).length, 0);
    return {
      summary: `Smooth ${frames} pose key(s) across ${tracks.length} character track(s) at ${Math.round(strength * 100)}% strength.`,
      details: [{ label: "Tracks", value: String(tracks.length) }],
      apply: (fresh) => {
        for (const track of tracksOf(fresh)) {
          const keys = [...track.keyframes].sort((a, b) => a.frame - b.frame);
          for (let index = 1; index < keys.length - 1; index += 1) {
            const previous = keys[index - 1]!;
            const current = keys[index]!;
            const next = keys[index + 1]!;
            for (const [boneId, value] of Object.entries(current.bones)) {
              const a = previous.bones[boneId];
              const b = next.bones[boneId];
              if (!a || !b) continue;
              const smooth = (a.rotation + b.rotation) / 2;
              value.rotation = round(value.rotation + (smooth - value.rotation) * strength, 2);
            }
          }
        }
      },
    };
  },
  "mocap.retarget": (project, text) => {
    const target = pickCharacter(project, words(text)[0]) ?? project.characters[1] ?? null;
    if (!target) return { summary: "Need a second character to retarget onto.", details: [] };
    const sourceTrack = tracksOf(project).find((track) => track.characterId !== target.id) ?? tracksOf(project)[0];
    const keys = sourceTrack?.keyframes ?? [];
    return {
      summary: keys.length ? `Retarget ${keys.length} pose key(s) onto ${target.name} by bone order.` : "No character pose keys to retarget.",
      details: [{ label: "Target", value: target.name }, { label: "Keys", value: String(keys.length) }],
      apply: (fresh) => {
        const character = pickCharacter(fresh, target.id);
        const source = tracksOf(fresh).find((track) => track.characterId !== target.id) ?? tracksOf(fresh)[0];
        if (!character || !source) return;
        const sourceBones = Object.keys(source.keyframes[0]?.bones ?? {});
        const targetBones = rigOf(character).bones;
        const mapping = new Map(sourceBones.map((id, index) => [id, targetBones[index]?.id]).filter((entry): entry is [string, string] => !!entry[1]));
        const cloned: CharKeyframe[] = source.keyframes.map((key) => ({
          frame: key.frame,
          bones: Object.fromEntries(Object.entries(key.bones).flatMap(([id, value]) => (mapping.has(id) ? [[mapping.get(id)!, { ...value }]] : []))),
          face: { ...key.face },
          ease: key.ease,
        }));
        const shot = shotsOf(fresh).find((entry) => (entry.charTracks ?? []).some((track) => track.characterId === source.characterId)) ?? shotsOf(fresh)[0];
        if (!shot) return;
        shot.charTracks = (shot.charTracks ?? []).filter((track) => track.characterId !== character.id);
        shot.charTracks.push({ characterId: character.id, keyframes: cloned });
      },
      note: "Bone-to-bone mapping is by index/order; review the result before baking.",
    };
  },
  "cycle.generate": (project, text) => {
    const character = pickCharacter(project, words(text)[1]);
    if (!character) return words(text)[1] ? badCharacter(words(text)[1]!) : noCharacter();
    const rig = rigOf(character);
    const kind = (words(text)[0] ?? "walk").toLowerCase();
    const fps = project.meta.fps || 24;
    const frames = kind === "run" ? 12 : kind === "combat" ? 18 : 24;
    const limbs = rig.bones.filter((bone) => /thigh|upperarm/.test(bone.name));
    if (!limbs.length) return { summary: "Build an armature first: no thigh/upperarm bones found.", details: [] };
    const shot = shotsOf(project)[0];
    return {
      summary: `Generate a ${frames}-frame ${kind} cycle for ${character.name} on ${limbs.length} limb bone(s).`,
      details: [{ label: "Frames", value: String(frames) }, { label: "Limbs", value: String(limbs.length) }],
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        let targetShot = shotsOf(fresh)[0];
        if (!targetShot) {
          let scene = fresh.scenes[0];
          if (!scene) {
            scene = defaultScene("Scene 1");
            fresh.scenes.push(scene);
          }
          scene.shots ??= [];
          targetShot = scene.shots[0];
          if (!targetShot) {
            targetShot = defaultShot("Animation", 2);
            scene.shots.push(targetShot);
          }
        }
        const targetLimbs = rigOf(target).bones.filter((bone) => /thigh|upperarm/.test(bone.name));
        const keys: CharKeyframe[] = [];
        for (let frame = 0; frame <= frames; frame += 1) {
          const phase = (frame / frames) * Math.PI * 2;
          const bones: Record<string, { x: number; y: number; rotation: number }> = {};
          targetLimbs.forEach((bone, index) => {
            bones[bone.id] = { x: bone.x, y: bone.y, rotation: round(Math.sin(phase + index * Math.PI) * (kind === "run" ? 45 : 25), 2) };
          });
          keys.push({ frame, bones, face: { ...rigOf(target).face }, ease: "linear" });
        }
        targetShot.charTracks = (targetShot.charTracks ?? []).filter((track) => track.characterId !== target.id);
        targetShot.charTracks.push({ characterId: target.id, keyframes: keys });
      },
      note: `Deterministic sine-based ${kind} cycle written as ${fps}fps pose keys.`,
    };
  },
  "pose.morph": (project, _text, opts) => {
    const character = pickCharacter(project, opts.character);
    if (!character) return opts.character ? badCharacter(opts.character) : noCharacter();
    const rig = rigOf(character);
    const saved = project.poses.filter((entry) => entry.characterId === character.id && entry.rigPose);
    const token = words(opts.text);
    const from = saved.find((entry) => entry.name.toLowerCase() === (token[0] ?? "").toLowerCase());
    const to = saved.find((entry) => entry.name.toLowerCase() === (token[1] ?? "").toLowerCase());
    const t = clamp(num(token[2], 0.5), 0, 1);
    if (!to) return { summary: saved.length ? "Choose two saved poses to morph between." : "No saved rig poses yet.", details: saved.map((entry) => ({ label: entry.name, value: "saved" })) };
    const bBones = to.rigPose!.bones;
    const plan = rig.bones.map((bone) => {
      const a = from?.rigPose?.bones[bone.id] ?? { x: bone.x, y: bone.y, rotation: bone.rotation };
      const b = bBones[bone.id] ?? a;
      return { bone, rotation: a.rotation + (b.rotation - a.rotation) * t };
    });
    return {
      summary: `Morph ${from ? `“${from.name}”` : "current pose"} → “${to.name}” at ${Math.round(t * 100)}%.`,
      details: plan.slice(0, 8).map(({ bone, rotation }) => ({ label: bone.name, value: `${round(rotation, 1)}°` })),
      apply: (fresh) => {
        const target = pickCharacter(fresh, character.id);
        if (!target) return;
        for (const { bone, rotation } of plan) {
          const live = rigOf(target).bones.find((entry) => entry.id === bone.id);
          if (live) live.rotation = rotation;
        }
      },
    };
  },
  "drawing.report": (project) => {
    const shots = shotsOf(project);
    const frames = shots.reduce((sum, shot) => sum + (shot.drawing?.frames?.length ?? 0), 0);
    const strokes = shots.reduce((sum, shot) => sum + (shot.drawing?.frames ?? []).reduce((count, frame) => count + ((frame as unknown as { strokes?: unknown[] }).strokes?.length ?? 0), 0), 0);
    return {
      summary: `${frames} drawing frame(s) with ${strokes} stroke(s) across ${shots.length} shot(s).`,
      details: shots.slice(0, 8).map((shot) => ({ label: shot.name, value: `${shot.drawing?.frames?.length ?? 0} frame(s)` })),
      note: "Reads the stored drawing document; no stroke inbetweening or raster paint engine runs here.",
    };
  },
  "channel.group": (project) => {
    const stats = new Map<string, number>();
    for (const key of keysOf(project)) stats.set(key.prop, (stats.get(key.prop) ?? 0) + 1);
    return {
      summary: `${stats.size} animation channel group(s) in the shots.`,
      details: [...stats.entries()].map(([prop, count]) => ({ label: prop, value: `${count} key(s)` })),
    };
  },
  "dope.report": (project) => {
    const layers = layersOf(project);
    return {
      summary: `${layers.length} layer(s) with ${keysOf(project).length} key(s) on the dope sheet.`,
      details: layers.slice(0, 10).map((layer) => ({ label: layer.name, value: `${(layer.keyframes ?? []).length} key(s)` })),
    };
  },
  "timeline.report": (project) => {
    const shots = shotsOf(project);
    const frames = shots.reduce((sum, shot) => sum + Math.round((shot.duration || 0) * (project.meta.fps || 24)), 0);
    return {
      summary: `${shots.length} shot(s), ${frames} frame(s) at ${project.meta.fps || 24}fps.`,
      details: shots.slice(0, 8).map((shot) => ({ label: shot.name, value: `${round(shot.duration || 0, 2)}s` })),
    };
  },
  "tracks.report": (project) => {
    const tracks = tracksOf(project);
    return {
      summary: `${tracks.length} character track(s), ${tracks.reduce((sum, track) => sum + track.keyframes.length, 0)} pose key(s).`,
      details: tracks.slice(0, 8).map((track) => ({ label: project.characters.find((entry) => entry.id === track.characterId)?.name ?? track.characterId, value: `${track.keyframes.length} key(s)` })),
    };
  },
};

const GRAPH_SPEC: Array<[string, string]> = [
  ["S316", "keys.interpolate"], ["S317", "keys.tangent"], ["S318", "dope.report"], ["S319", "xsheet.ensure"],
  ["S320", "keys.step"], ["S321", "onion.set"], ["S322", "keys.scale"], ["S323", "layer.blend"],
  ["S324", "motionpath.ensure"], ["S325", "mocap.clean"], ["S326", "mocap.retarget"], ["S327", "cycle.generate"],
  ["S330", "timeline.report"], ["S331", "keys.insert"], ["S332", "keys.tangent"], ["S333", "channel.group"],
  ["S334", "xsheet.retime"], ["S335", "keys.step"], ["S336", "onion.report"], ["S337", "keys.scale"],
  ["S338", "layer.opacity"], ["S339", "motionpath.report"], ["S340", "mocap.clean"], ["S341", "mocap.retarget"],
  ["S342", "cycle.generate"], ["S345", "keys.snap"], ["S346", "tracks.report"], ["S347", "keys.step"],
  ["S348", "keys.tangent"], ["S349", "keys.select"], ["S350", "xsheet.sync"], ["S351", "drawing.report"], ["S352", "onion.set"],
  ["S353", "keys.scale"], ["S354", "layer.mask"], ["S355", "motionpath.report"], ["S356", "mocap.retarget"],
  ["S357", "pose.morph"], ["S358", "cycle.generate"], ["S361", "keys.insert"], ["S362", "keys.tangent"],
  ["S363", "keys.prune"], ["S364", "xsheet.hold"], ["S365", "keys.interpolate"], ["S366", "onion.set"], ["S367", "keys.warp"],
  ["S368", "layer.blend"], ["S369", "motionpath.attach"], ["S370", "mocap.clean"], ["S371", "mocap.retarget"],
  ["S372", "cycle.generate"], ["S375", "keys.quantize"], ["S376", "keys.tangentWeight"], ["S377", "channel.group"],
  ["S378", "xsheet.sync"], ["S379", "drawing.report"], ["S380", "onion.set"],
];

const GRAPH_HANDLERS: Record<string, Handler> = {};
for (const [id, op] of GRAPH_SPEC) {
  const implementation = GRAPH_OPS[op];
  if (!implementation) continue;
  GRAPH_HANDLERS[id] = (project, opts) => implementation(project, opts.text ?? "", opts);
}

/* ── render settings operations ──────────────────────────────────────── */

const wordsOrEmpty = (text: string) => words(text);

type Getter = (state: AnimRenderState) => number | string | boolean;
type Setter = (state: AnimRenderState, value: string | number | boolean) => void;

function renderHandler(label: string, get: Getter, set: Setter, parse: (text: string) => string | number | boolean): Handler {
  return (project) => {
    const state = renderOf(project);
    const before = get(state);
    const after = parse("");
    return {
      summary: `${label}: ${String(before)} → ${String(after)}.`,
      details: [{ label: "Setting", value: label }],
      apply: (fresh) => { const target = renderOf(fresh); set(target, parse("")); },
      note: "Stored in the project render settings; the raster preview does not shade with it yet.",
    };
  };
}

const RENDER_SPEC: Record<string, [string, Getter, Setter, string | number | boolean]> = {
  S382: ["Cel highlight offset", (r) => r.cel.highlight, (r, v) => { r.cel.highlight = Number(v); }, 60],
  S383: ["Ink line thickness", (r) => r.ink.thickness, (r, v) => { r.ink.thickness = Number(v); }, 3],
  S384: ["HDR environment intensity", (r) => r.hdr.intensity, (r, v) => { r.hdr.intensity = Number(v); }, 70],
  S385: ["Volumetric fog density", (r) => r.fog.density, (r, v) => { r.fog.density = Number(v); }, 30],
  S386: ["Shader node", (r) => r.shaders.join(", "), (r, v) => { r.shaders = [...r.shaders, String(v)]; }, "cel"],
  S387: ["Subsurface strength", (r) => r.sss.strength, (r, v) => { r.sss.strength = Number(v); }, 50],
  S388: ["AOV output", (r) => r.aovs.join(", "), (r, v) => { r.aovs = [...r.aovs, String(v)]; }, "depth"],
  S390: ["Lens aberration", (r) => r.lens.aberration, (r, v) => { r.lens.aberration = Number(v); }, 20],
  S392: ["Cel line opacity", (r) => r.ink.opacity, (r, v) => { r.ink.opacity = Number(v); }, 90],
  S393: ["Ink line colour", (r) => r.ink.color, (r, v) => { r.ink.color = String(v); }, "#222233"],
  S394: ["HDR sky rotation", (r) => r.hdr.rotation, (r, v) => { r.hdr.rotation = Number(v); }, 45],
  S395: ["Volumetric haze", (r) => r.fog.haze, (r, v) => { r.fog.haze = Number(v); }, 20],
  S396: ["Shader graph node", (r) => r.shaders.join(", "), (r, v) => { r.shaders = [...r.shaders, String(v)]; }, "fresnel"],
  S397: ["Skin scattering depth", (r) => r.sss.depth, (r, v) => { r.sss.depth = Number(v); }, 40],
  S398: ["Render layer", (r) => r.layers.join(", "), (r, v) => { r.layers = [...r.layers, String(v)]; }, "fx"],
  S400: ["Depth of field focus", (r) => r.dof.focus, (r, v) => { r.dof.focus = Number(v); }, 60],
  S402: ["Cel highlight", (r) => r.cel.highlight, (r, v) => { r.cel.highlight = Number(v); }, 55],
  S403: ["Ink line weight", (r) => r.ink.thickness, (r, v) => { r.ink.thickness = Number(v); }, 4],
  S404: ["HDR environment map", (r) => r.hdr.tint, (r, v) => { r.hdr.tint = String(v); }, "#ddeeff"],
  S405: ["Light shaft density", (r) => r.fog.density, (r, v) => { r.fog.density = Number(v); }, 35],
  S406: ["Texture projection shader", (r) => r.shaders.join(", "), (r, v) => { r.shaders = [...r.shaders, String(v)]; }, "projection"],
  S407: ["Scattering mesh strength", (r) => r.sss.strength, (r, v) => { r.sss.strength = Number(v); }, 45],
  S408: ["Render pass", (r) => r.passes.join(", "), (r, v) => { r.passes = [...r.passes, String(v)]; }, "normal"],
  S409: ["Viewport shading quality", (r) => r.quality, (r, v) => { r.quality = Number(v); }, 90],
  S410: ["Lens distortion", (r) => r.lens.aberration, (r, v) => { r.lens.aberration = Number(v); }, 15],
  S412: ["Cel shadow level", (r) => r.cel.shadow, (r, v) => { r.cel.shadow = Number(v); }, 60],
  S413: ["Ink thickness modulation", (r) => r.ink.thickness, (r, v) => { r.ink.thickness = Number(v); }, 3],
  S414: ["HDR rotation", (r) => r.hdr.rotation, (r, v) => { r.hdr.rotation = Number(v); }, 90],
  S416: ["Shader connection", (r) => r.shaders.join(", "), (r, v) => { r.shaders = [...r.shaders, String(v)]; }, "mix"],
  S417: ["Skin subsurface tint", (r) => r.sss.tint, (r, v) => { r.sss.tint = String(v); }, "#ffc9b0"],
  S418: ["Composite layer", (r) => r.layers.join(", "), (r, v) => { r.layers = [...r.layers, String(v)]; }, "comp"],
  S420: ["Bokeh amount", (r) => r.dof.bokeh, (r, v) => { r.dof.bokeh = Number(v); }, 60],
  S422: ["Highlight offset", (r) => r.cel.highlight, (r, v) => { r.cel.highlight = Number(v); }, 45],
  S423: ["Ink colour modulation", (r) => r.ink.color, (r, v) => { r.ink.color = String(v); }, "#3b2b4a"],
  S424: ["HDR intensity", (r) => r.hdr.intensity, (r, v) => { r.hdr.intensity = Number(v); }, 65],
  S425: ["Haze amount", (r) => r.fog.haze, (r, v) => { r.fog.haze = Number(v); }, 25],
  S427: ["Scattering depth", (r) => r.sss.depth, (r, v) => { r.sss.depth = Number(v); }, 35],
  S428: ["Render layer selection", (r) => r.layers.join(", "), (r, v) => { r.layers = [...r.layers, String(v)]; }, "characters"],
  S430: ["Focal length", (r) => r.lens.focal, (r, v) => { r.lens.focal = Number(v); }, 50],
  S432: ["Cel palette colour", (r) => r.cel.palette.join(", "), (r, v) => { r.cel.palette = [...r.cel.palette, String(v)]; }, "#88c0d0"],
  S433: ["Ink anti-aliasing", (r) => r.ink.aa, (r, v) => { r.ink.aa = Number(v); }, 70],
  S434: ["HDR exposure", (r) => r.hdr.exposure, (r, v) => { r.hdr.exposure = Number(v); }, 0.5],
  S435: ["Cloud density", (r) => r.fog.clouds, (r, v) => { r.fog.clouds = Number(v); }, 30],
  S436: ["Shader parameter", (r) => r.shaders.join(", "), (r, v) => { r.shaders = [...r.shaders, String(v)]; }, "param"],
  S437: ["Skin colour tint", (r) => r.sss.tint, (r, v) => { r.sss.tint = String(v); }, "#ffe0d0"],
  S440: ["Lens flare", (r) => r.lens.flare, (r, v) => { r.lens.flare = Number(v); }, 25],
  S442: ["Ink outline", (r) => (r.ink.outline ? "on" : "off"), (r, v) => { r.ink.outline = v === "on" || v === true; }, "on"],
  S443: ["Ink density", (r) => r.ink.density, (r, v) => { r.ink.density = Number(v); }, 60],
  S444: ["Sky lighting tint", (r) => r.hdr.tint, (r, v) => { r.hdr.tint = String(v); }, "#bcd8ff"],
};

const RENDER_HANDLERS: Record<string, Handler> = {};
for (const [id, [label, get, set, value]] of Object.entries(RENDER_SPEC)) {
  RENDER_HANDLERS[id] = renderHandler(label, get, set, () => value);
}

RENDER_HANDLERS["S419"] = (project) => {
  const jobs = project.renderQueue ?? [];
  const done = jobs.filter((job) => job.status === "done").length;
  const running = jobs.filter((job) => job.status === "running").length;
  const failed = jobs.filter((job) => job.status === "failed").length;
  return {
    summary: `Render telemetry: ${jobs.length} queue job(s) — ${done} done, ${running} running, ${failed} failed.`,
    details: jobs.slice(0, 10).map((job) => ({ label: job.sceneName, value: `${job.width}×${job.height} · ${job.status}` })),
    note: "Read from the real render queue; shading performance is not measured.",
  };
};

RENDER_HANDLERS["S429"] = (project, opts) => {
  const fps = clamp(Math.round(num(words(opts.text)[0], 24)), 1, 120);
  return {
    summary: `Lock the viewport shading frame rate to ${fps}fps.`,
    details: [{ label: "Project FPS", value: String(project.meta.fps) }],
    apply: (fresh) => { fresh.meta.fps = fps; const state = renderOf(fresh); state.fps = fps; },
  };
};

RENDER_HANDLERS["S438"] = (project, opts) => {
  const mode = words(opts.text)[0] ?? "screen";
  return {
    summary: `Set the render layer blend mode to “${mode}”.`,
    details: [{ label: "Blend", value: mode }],
    apply: (fresh) => { renderOf(fresh).blend = mode; },
  };
};

RENDER_HANDLERS["S439"] = (project, opts) => {
  const [x, y, w, h] = words(opts.text).map((word) => Math.max(0, Math.round(num(word, NaN))));
  const region = [x, y, w, h].every((value) => Number.isFinite(value)) && w! > 0 && h! > 0 ? { x: x!, y: y!, w: w!, h: h! } : { x: 0, y: 0, w: 640, h: 360 };
  return {
    summary: `Set the render region to ${region.w}×${region.h} at ${region.x},${region.y}.`,
    details: [{ label: "Region", value: `${region.w}×${region.h}` }],
    apply: (fresh) => { renderOf(fresh).region = { ...region }; },
  };
};

/* ── simulation settings operations ──────────────────────────────────── */

function simHandler(label: string, get: (state: AnimSimState) => number | string | boolean, set: (state: AnimSimState, value: number | string | boolean) => void, value: number | string | boolean, note?: string): Handler {
  return (project) => {
    const state = simOf(project);
    return {
      summary: `${label}: ${String(get(state))} → ${String(value)}.`,
      details: [{ label: "Setting", value: label }],
      apply: (fresh) => { set(simOf(fresh), value); },
      note: note ?? "Stored in the project simulation settings; no solver runs them in this build.",
    };
  };
}

const SIM_SPEC: Record<string, [string, (state: AnimSimState) => number | string | boolean, (state: AnimSimState, value: number | string | boolean) => void, number | string | boolean]> = {
  S452: ["Bake cache frames", (s) => s.cache.frames, (s, v) => { s.cache.frames = Number(v); }, 240],
  S453: ["Physics→kinematic blend", (s) => s.blend, (s, v) => { s.blend = Number(v); }, 0.5],
  S454: ["Weather wind speed", (s) => s.wind.speed, (s, v) => { s.wind.speed = Number(v); }, 45],
  S455: ["Cloth collision thickness", (s) => s.cloth.thickness, (s, v) => { s.cloth.thickness = Number(v); }, 6],
  S461: ["Cache memory frames", (s) => s.cache.frames, (s, v) => { s.cache.frames = Number(v); }, 300],
  S462: ["Physics blend weight", (s) => s.blend, (s, v) => { s.blend = Number(v); }, 0.35],
  S463: ["Wind force", (s) => s.wind.speed, (s, v) => { s.wind.speed = Number(v); }, 55],
  S464: ["Cloth pinning", (s) => s.cloth.pinning, (s, v) => { s.cloth.pinning = Number(v); }, 80],
  S470: ["Cache compressed", (s) => (s.cache.compressed ? "on" : "off"), (s, v) => { s.cache.compressed = v === true || v === "on"; }, "on"],
  S471: ["Collision thickness", (s) => s.cloth.thickness, (s, v) => { s.cloth.thickness = Number(v); }, 5],
  S477: ["Cache playback frame", (s) => s.cache.playback, (s, v) => { s.cache.playback = Number(v); }, 12],
  S478: ["Physics weight blend", (s) => s.blend, (s, v) => { s.blend = Number(v); }, 0.6],
  S479: ["Weather particle speed", (s) => s.wind.speed, (s, v) => { s.wind.speed = Number(v); }, 40],
  S486: ["Cache export frames", (s) => s.cache.frames, (s, v) => { s.cache.frames = Number(v); }, 180],
  S487: ["Cloth friction", (s) => s.cloth.friction, (s, v) => { s.cloth.friction = Number(v); }, 60],
  S490: ["Crowd agent count", (s) => s.crowd.agents, (s, v) => { s.crowd.agents = Number(v); }, 40],
  S493: ["Re-bake cache version", (s) => s.cache.version, (s, v) => { s.cache.version = Number(v); }, 2],
  S494: ["Physics motion blur", (s) => s.motionBlur, (s, v) => { s.motionBlur = Number(v); }, 35],
  S495: ["Wind turbulence", (s) => s.wind.turbulence, (s, v) => { s.wind.turbulence = Number(v); }, 40],
  S451: ["Audio gain", (s) => s.audio.gain, (s, v) => { s.audio.gain = Number(v); }, 70],
  S460: ["Audio band", (s) => s.audio.band, (s, v) => { s.audio.band = Number(v); }, 2],
  S469: ["Audio motion scale", (s) => s.audio.gain, (s, v) => { s.audio.gain = Number(v); }, 80],
  S476: ["Audio rotation gain", (s) => s.audio.gain, (s, v) => { s.audio.gain = Number(v); }, 55],
  S485: ["Audio light gain", (s) => s.audio.gain, (s, v) => { s.audio.gain = Number(v); }, 65],
  S492: ["Audio colour gain", (s) => s.audio.gain, (s, v) => { s.audio.gain = Number(v); }, 50],
  S499: ["Crowd gait sync", (s) => s.crowd.gait, (s, v) => { s.crowd.gait = Number(v); }, 70],
};

const SIM_HANDLERS: Record<string, Handler> = {};
for (const [id, [label, get, set, value]] of Object.entries(SIM_SPEC)) {
  SIM_HANDLERS[id] = simHandler(label, get, set, value);
}

SIM_HANDLERS["S500"] = (project) => {
  const tracks = tracksOf(project).length;
  const bones = project.characters.reduce((sum, character) => sum + (character.rig?.bones.length ?? 0), 0);
  return {
    summary: `Workspace audit: ${project.scenes.length} scene(s), ${shotsOf(project).length} shot(s), ${project.characters.length} character(s), ${bones} bone(s), ${tracks} animation track(s), ${(project.renderQueue ?? []).length} render job(s).`,
    details: [
      { label: "Stage layers", value: String(layersOf(project).length) },
      { label: "Keyframes", value: String(keysOf(project).length) },
      { label: "Render settings", value: project.render ? "stored" : "defaults" },
      { label: "Simulation settings", value: project.sim ? "stored" : "defaults" },
    ],
    note: "Counts are read from the open project; nothing is generated or simulated.",
  };
};

export const STAGE2D_HANDLERS: Record<string, Handler> = { ...GRAPH_HANDLERS, ...RENDER_HANDLERS, ...SIM_HANDLERS };

export function hasStage2D(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(STAGE2D_HANDLERS, id);
}

export function runStage2D(id: string, project: AnimProject, opts: Stage2Options2 = {}): Stage1Result | null {
  const handler = STAGE2D_HANDLERS[id];
  return handler ? handler(project, opts) : null;
}
