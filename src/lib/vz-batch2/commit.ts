/**
 * Batch 2 (S1151–S1300) — commit and export for the deterministic director,
 * motion-capture and facial rows.
 *
 * These rows always computed a real result (scene breakdowns, retimed clips,
 * expression curves) but there was nowhere to put it: the batch-2 runner
 * returned a summary only. Every helper here writes the computed result into
 * data the studio already stores — stage-layer keyframes, shot blocking, shot
 * transitions, face controls, saved expressions, mouth cues, project markers —
 * or turns it into a real downloadable file (CSV / JSON / Markdown).
 *
 * Absolute writes only: each operation replaces the values it owns, so running
 * a row twice lands on the same project state.
 */
import type {
  AnimCharacter,
  AnimProject,
  AnimScene,
  AnimShot,
  CharacterRigState,
  FaceControls,
  LayerKeyframe,
  LayerProp,
  MouthCue,
  MouthShape,
  StageLayer,
} from "../animation-studio/types";
import { defaultFace, defaultRigState, defaultScene, defaultShot } from "../animation-studio/types";

export interface Vz2File {
  name: string;
  mime: string;
  body: string;
}

export interface Vz2Commit {
  /** Button label, e.g. "Save the 4 sequence markers". */
  label: string;
  /** Mutates the project in place and reports what it wrote. */
  run: (project: AnimProject) => string;
}

export const commit = (label: string, run: (project: AnimProject) => string): Vz2Commit => ({
  label,
  run,
});

/* ── files ────────────────────────────────────────────────────────────── */

const csvEscape = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (rows: Array<Array<string | number>>) =>
  rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");

const fileSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "project";

export const jsonFile = (projectName: string, suffix: string, data: unknown): Vz2File => ({
  name: `${fileSlug(projectName)}-${suffix}.json`,
  mime: "application/json",
  body: JSON.stringify(data, null, 2),
});

export const csvFile = (
  projectName: string,
  suffix: string,
  rows: Array<Array<string | number>>,
): Vz2File => ({
  name: `${fileSlug(projectName)}-${suffix}.csv`,
  mime: "text/csv",
  body: toCsv(rows),
});

export const markdownFile = (projectName: string, suffix: string, body: string): Vz2File => ({
  name: `${fileSlug(projectName)}-${suffix}.md`,
  mime: "text/markdown",
  body,
});

/* ── lookups ──────────────────────────────────────────────────────────── */

export const shotsOf = (project: AnimProject): Array<{ scene: AnimScene; shot: AnimShot }> =>
  (project.scenes ?? []).flatMap((scene) => (scene.shots ?? []).map((shot) => ({ scene, shot })));

/** Finds the shot+layer behind a clip path ("Scene / Shot / Layer"). */
export function layerAtPath(
  project: AnimProject,
  path: string,
): { scene: AnimScene; shot: AnimShot; layer: StageLayer } | null {
  for (const { scene, shot } of shotsOf(project)) {
    for (const layer of shot.layers ?? []) {
      if (`${scene.name} / ${shot.name ?? shot.id} / ${layer.name}` === path)
        return { scene, shot, layer };
    }
  }
  return null;
}

export function characterNamed(project: AnimProject, name: string): AnimCharacter | null {
  const key = name.trim().toLowerCase();
  return (
    (project.characters ?? []).find(
      (c) => c.name.toLowerCase() === key || c.id.toLowerCase() === key,
    ) ?? null
  );
}

export function rigOf(character: AnimCharacter): CharacterRigState {
  character.rig ??= defaultRigState();
  character.rig.face ??= defaultFace();
  character.rig.expressions ??= [];
  character.rig.mouthCues ??= [];
  return character.rig;
}

const nextId = (prefix: string, used: number) => `${prefix}_${used + 1}`;

/* ── keyframe writes ──────────────────────────────────────────────────── */

export interface Point {
  t: number;
  v: number;
}

/**
 * Replaces every key of `prop` with `points` (sorted, clamped at t >= 0).
 * Absolute: applying twice produces the same keyframes.
 */
export function writeProp(
  layer: StageLayer,
  prop: LayerProp,
  points: Point[],
  ease: LayerKeyframe["ease"] = "linear",
): number {
  const kept = (layer.keyframes ?? []).filter((key) => key.prop !== prop);
  const added: LayerKeyframe[] = points
    .map((point, index) => ({ point, index }))
    .sort((a, b) => a.point.t - b.point.t || a.index - b.index)
    .map(({ point }, index) => ({
      id: `${layer.id}_${prop}_${index}`,
      t: Math.max(0, Math.round(point.t * 1000) / 1000),
      prop,
      value: Math.round(point.v * 1000) / 1000,
      ease,
    }));
  layer.keyframes = [...kept, ...added].sort((a, b) => a.t - b.t || a.prop.localeCompare(b.prop));
  return added.length;
}

/** Copies a 3D clip onto a layer as x / y / rotation keys. */
export function writeClipKeys(
  layer: StageLayer,
  keys: Array<{ t: number; v: [number, number, number] }>,
  scale = 1,
): number {
  const x = writeProp(
    layer,
    "x",
    keys.map((key) => ({ t: key.t, v: key.v[0] * scale })),
  );
  writeProp(
    layer,
    "y",
    keys.map((key) => ({ t: key.t, v: key.v[1] * scale })),
  );
  writeProp(
    layer,
    "rotation",
    keys.map((key) => ({ t: key.t, v: key.v[2] * scale })),
  );
  return x;
}

export function makeLayer(
  shot: AnimShot,
  name: string,
  kind: StageLayer["kind"],
  refId: string | null = null,
): StageLayer {
  const layer: StageLayer = {
    id: nextId("vz2l", shot.layers?.length ?? 0),
    kind,
    name,
    refId,
    x: 50,
    y: 50,
    rotation: 0,
    scale: 100,
    opacity: 100,
    blendMode: "normal",
    color: "#ffffff",
    text: "",
    keyframes: [],
    paths: [],
    visible: true,
    locked: false,
  };
  shot.layers.push(layer);
  return layer;
}

/** Finds an existing layer by name in a shot, else adds one. */
export function ensureLayer(
  shot: AnimShot,
  name: string,
  kind: StageLayer["kind"],
  refId: string | null = null,
) {
  return (
    (shot.layers ?? []).find((layer) => layer.name === name) ?? makeLayer(shot, name, kind, refId)
  );
}

/* ── director writes ──────────────────────────────────────────────────── */

export interface ScenePlan {
  name: string;
  location: string;
  beats: number;
  characters: string[];
}

/**
 * Writes one scene per breakdown entry, each with one shot per beat. Scenes this
 * tool generated before are replaced, so a second run does not duplicate them.
 */
export function writeScenes(
  project: AnimProject,
  plans: ScenePlan[],
  secondsPerBeat = 2.5,
): { scenes: number; shots: number } {
  project.scenes = (project.scenes ?? []).filter((scene) => !scene.id.startsWith("SC_VZ2"));
  let shots = 0;
  for (const plan of plans) {
    const scene = defaultScene(plan.name);
    scene.id = nextId("SC_VZ2", project.scenes.length);
    scene.notes = `VZ2 storyboard · ${plan.location} · cast: ${plan.characters.join(", ") || "none"}`;
    scene.shots = [];
    const beats = Math.max(1, plan.beats);
    for (let beat = 0; beat < beats; beat++) {
      const shot = defaultShot(`Shot ${beat + 1}`, Math.max(1, secondsPerBeat));
      shot.id = nextId(`${scene.id}_SH`, beat);
      shot.description = `${plan.name} — beat ${beat + 1}`;
      scene.shots.push(shot);
      shots += 1;
    }
    project.scenes.push(scene);
  }
  return { scenes: plans.length, shots };
}

/** Writes the transition kind into the first shot of each assembled scene. */
export function writeTransitions(
  project: AnimProject,
  plan: Array<{ sceneId: string; incoming: string }>,
): number {
  let written = 0;
  for (const step of plan) {
    const shot = (project.scenes ?? []).find((scene) => scene.id === step.sceneId)?.shots?.[0];
    if (!shot) continue;
    if (!shot.stage) shot.stage = defaultShot("stage").stage;
    const kind = step.incoming === "dissolve" ? "crossfade" : "cut";
    shot.stage.transition = { kind, duration: kind === "cut" ? 0 : 0.5 };
    written += 1;
  }
  return written;
}

/** Places each character on the first shot's real blocking list for each scene. */
export function writeBlocking(
  project: AnimProject,
  layouts: Array<{ scene: string; blocking: Array<{ name: string; x: number; depth: string }> }>,
): number {
  let placed = 0;
  for (const layout of layouts) {
    const shot = project.scenes.find(
      (scene) => scene.name === layout.scene || scene.id === layout.scene,
    )?.shots?.[0];
    if (!shot) continue;
    if (!shot.stage) shot.stage = defaultShot("stage").stage;
    const characters = layout.blocking
      .map((entry) => ({ entry, character: characterNamed(project, entry.name) }))
      .filter((pair) => pair.character !== null);
    if (!characters.length) continue;
    const kept = (shot.stage.items ?? []).filter((item) => item.kind !== "character");
    shot.stage.items = [
      ...kept,
      ...characters.map(({ entry, character }, index) => ({
        id: `${shot.id}_block_${index}`,
        kind: "character" as const,
        refId: character!.id,
        x: Math.max(0, Math.min(100, entry.x)),
        y: entry.depth === "foreground" ? 78 : 62,
        label: character!.name,
        color: "#8b5cf6",
      })),
    ];
    placed += characters.length;
  }
  return placed;
}

/** Appends one project marker per sequence start. */
export function writeSequenceMarkers(
  project: AnimProject,
  sequences: Array<{ index: number; seconds: number }>,
): number {
  project.markers ??= [];
  const kept = project.markers.filter((marker) => !marker.id.startsWith("vz2_seq_"));
  let offset = 0;
  const added = sequences.map((sequence) => {
    const marker = {
      id: `vz2_seq_${sequence.index}`,
      time: Math.round(offset * 1000) / 1000,
      label: `Sequence ${sequence.index}`,
      color: "#f472b6",
      createdAt: 0,
    };
    offset += sequence.seconds;
    return marker;
  });
  project.markers = [...kept, ...added];
  return added.length;
}

/* ── face / motion writes ─────────────────────────────────────────────── */

const clamp100 = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

export function writeFace(character: AnimCharacter, patch: Partial<FaceControls>): FaceControls {
  const rig = rigOf(character);
  const face = { ...rig.face };
  for (const key of Object.keys(patch) as Array<keyof FaceControls>) {
    const value = patch[key];
    if (typeof value === "number") face[key] = clamp100(value);
  }
  rig.face = face;
  return face;
}

/** Saves (or replaces by name) an expression preset on the character. */
export function saveExpression(
  character: AnimCharacter,
  name: string,
  face: FaceControls,
): boolean {
  const rig = rigOf(character);
  const existing = rig.expressions.find((expression) => expression.name === name);
  if (existing) {
    existing.face = { ...face };
    return false;
  }
  rig.expressions.push({ id: nextId("expr_vz2", rig.expressions.length), name, face: { ...face } });
  return true;
}

const SHAPES: MouthShape[] = ["A", "B", "C", "D", "E", "F", "closed"];
const asShape = (value: string): MouthShape =>
  (SHAPES as string[]).includes(value) ? (value as MouthShape) : "closed";

/**
 * Replaces the character's mouth cues with `cues`, converted from seconds to
 * frames. Cues are sorted by frame so the lip-sync reader sees a timeline.
 */
export function writeMouthCues(
  character: AnimCharacter,
  cues: Array<{ frame?: number; start?: number; end?: number; shape: string }>,
  fps: number,
): number {
  const rig = rigOf(character);
  const converted: MouthCue[] = cues
    .map((cue) => {
      const frame =
        typeof cue.frame === "number" ? cue.frame : Math.round((cue.start ?? 0) * Math.max(1, fps));
      return { frame: Math.max(0, Math.round(frame)), shape: asShape(cue.shape), generated: true };
    })
    .sort((a, b) => a.frame - b.frame);
  const deduped: MouthCue[] = [];
  for (const cue of converted) {
    if (deduped.length && deduped[deduped.length - 1]!.frame === cue.frame) {
      deduped[deduped.length - 1] = cue;
      continue;
    }
    deduped.push(cue);
  }
  rig.mouthCues = deduped;
  return deduped.length;
}

/**
 * Bakes a face-control curve onto the shot's pose track: one keyframe per
 * sample, with the named control set and the rest left at neutral.
 */
export function writeFaceCurve(
  shot: AnimShot,
  characterId: string,
  control: keyof FaceControls,
  curve: Array<{ t: number; v: number }>,
  fps: number,
): number {
  shot.charTracks ??= [];
  let track = shot.charTracks.find((entry) => entry.characterId === characterId);
  if (!track) {
    track = { characterId, keyframes: [] };
    shot.charTracks.push(track);
  }
  track.keyframes = curve
    .map((sample) => {
      const face = defaultFace();
      face[control] = clamp100(sample.v);
      return {
        frame: Math.max(0, Math.round(sample.t * Math.max(1, fps))),
        bones: {},
        face,
        ease: "linear" as const,
      };
    })
    .sort((a, b) => a.frame - b.frame);
  return track.keyframes.length;
}
