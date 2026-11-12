/**
 * Batch 2 — current-project adapter
 * ─────────────────────────────────
 * Turns the active Animation Studio project into the shapes the batch-2
 * engines consume: scenes, dialogue lines, motion clips (stage-layer
 * keyframes) and facial sources (rig face controls, saved expressions and
 * character face curves). Nothing here invents project data — a runner that
 * cannot find real data says so and falls back to the labelled sample set.
 */

import type { AnimProject, FaceControls, StageLayer } from "../animation-studio/types";
import { layerValueAt } from "../animation-studio/types";
import type { Keyframe, Vec3 } from "./motion";
import { sampleTrack } from "./motion";
import type { Weights } from "./face";

export type Vz2Source = "project" | "sample";

export interface Vz2Scene {
  id: string;
  name: string;
  location: string;
  characters: string[];
  timeOfDay?: string;
  text: string;
  beats: number;
  duration: number;
}

export interface Vz2DialogueLine {
  start: number;
  end: number;
  text: string;
  speaker?: string;
}

export interface Vz2Clip {
  id: string;
  name: string;
  /** Where the clip lives, e.g. "Scene 1 / Shot 2 / Ren". */
  path: string;
  keys: Keyframe[];
}

export interface Vz2FaceExpression {
  name: string;
  weights: Weights;
}

export interface Vz2FaceSource {
  id: string;
  name: string;
  heightUnits: number;
  bones: Array<{ id: string; name: string; parentId: string | null }>;
  weights: Weights;
  expressions: Vz2FaceExpression[];
  /** Real face-control curves sampled from the character's pose-to-pose keys. */
  curves: Record<string, Array<{ t: number; v: number }>>;
  mouthCues: Array<{ frame: number; shape: string }>;
}

export interface Vz2Context {
  source: Vz2Source;
  projectId: string | null;
  projectName: string;
  fps: number;
  scenes: Vz2Scene[];
  dialogue: Vz2DialogueLine[];
  clips: Vz2Clip[];
  faces: Vz2FaceSource[];
  script: string;
  shotCount: number;
  characterCount: number;
  /** Human-readable reason the sample set is in use, when it is. */
  note?: string;
}

/* ── Minimal structural input: an AnimProject satisfies this ─────────────── */

interface ShotLike {
  id: string;
  name?: string;
  description?: string;
  action?: string;
  environment?: string;
  duration?: number;
  characterIds?: string[];
  notes?: { dialogue?: string; action?: string };
  layers?: StageLayer[];
  xsheets?: Array<{ cells?: Array<{ dialogue?: string; frame?: number }> }>;
}

interface SceneLike {
  id: string;
  name: string;
  shots: ShotLike[];
  notes?: string;
}

interface CharacterLike {
  id: string;
  name: string;
  rig?: {
    bones?: Array<{ id: string; name: string; parentId?: string | null }>;
    face?: FaceControls;
    expressions?: Array<{ name: string; face: FaceControls }>;
  };
  face?: FaceControls;
  heightUnits?: number;
}

interface ProjectLike {
  meta: { id: string; name: string; fps?: number };
  scenes: SceneLike[];
  characters?: CharacterLike[];
  script?: string;
  audioCues?: Array<{
    start: number;
    duration: number;
    transcript?: string;
    characterId?: string | null;
    name?: string;
    kind?: string;
  }>;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Project FaceControls (0–100, 50 = neutral) → blendshape-style weights. */
export function faceWeights(face: FaceControls | undefined): Weights {
  const f = face ?? { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 };
  const side = (v: number) => clamp01(Math.abs(v - 50) / 50);
  return {
    eyeBlink_L: clamp01((100 - f.eyeL) / 100),
    eyeBlink_R: clamp01((100 - f.eyeR) / 100),
    browInnerUp: clamp01((f.browL - 50) / 50),
    browInnerUp_R: clamp01((f.browR - 50) / 50),
    browDown_L: side(f.browL),
    mouthOpen: clamp01(f.mouthOpen / 100),
    mouthWide: clamp01(f.mouthWide / 100),
    jawOpen: clamp01(f.jaw / 100),
    mouthSmile_L: clamp01(f.mouthWide / 100),
    mouthSmile_R: clamp01(f.mouthWide / 100),
  };
}

/** Sample a real stage layer's keyframes into a positional track. */
function layerTrack(layer: StageLayer): Keyframe[] {
  const times = [...new Set((layer.keyframes ?? []).map((k) => k.t))].filter(Number.isFinite).sort((a, b) => a - b);
  if (times.length < 2) return [];
  return times.map((t) => {
    const v: Vec3 = [
      round(layerValueAt(layer, "x", t)),
      round(layerValueAt(layer, "y", t)),
      round(layerValueAt(layer, "rotation", t)),
    ];
    return { t: round(t), v };
  });
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

const TIME_OF_DAY = /\b(NIGHT|DAY|DAWN|DUSK|MORNING|EVENING|SUNSET|SUNRISE)\b/i;

/** Build the batch-2 context out of a real project. */
export function contextFromProject(project: ProjectLike): Vz2Context {
  const characters = project.characters ?? [];
  const nameById = new Map(characters.map((c) => [c.id, c.name]));

  const scenes: Vz2Scene[] = (project.scenes ?? []).map((scene) => {
    const shots = scene.shots ?? [];
    const text = [
      scene.notes ?? "",
      ...shots.map((s) =>
        [s.description, s.action, s.notes?.action, s.notes?.dialogue, s.environment].filter(Boolean).join(" "),
      ),
    ]
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    const cast = new Set<string>();
    for (const shot of shots) for (const id of shot.characterIds ?? []) cast.add(nameById.get(id) ?? id);
    const tod = TIME_OF_DAY.exec(`${scene.name} ${shots.map((s) => `${s.environment ?? ""} ${s.description ?? ""}`).join(" ")}`)?.[1];
    return {
      id: scene.id,
      name: scene.name,
      location: shots.find((s) => s.environment)?.environment || scene.name,
      characters: [...cast],
      ...(tod ? { timeOfDay: tod.toUpperCase() } : {}),
      text,
      beats: Math.max(1, shots.length),
      duration: round(shots.reduce((n, s) => n + Math.max(0, s.duration ?? 0), 0)),
    };
  });

  const clips: Vz2Clip[] = [];
  for (const scene of project.scenes ?? []) {
    for (const shot of scene.shots ?? []) {
      for (const layer of shot.layers ?? []) {
        const keys = layerTrack(layer);
        if (keys.length < 2) continue;
        clips.push({
          id: `clip_${shot.id}_${layer.id}`,
          name: layer.name,
          path: `${scene.name} / ${shot.name ?? shot.id} / ${layer.name}`,
          keys,
        });
      }
    }
  }

  const faces: Vz2FaceSource[] = characters.map((character) => {
    const curves: Record<string, Array<{ t: number; v: number }>> = {};
    for (const scene of project.scenes ?? []) {
      for (const shot of scene.shots ?? []) {
        const track = (shot as unknown as { charTracks?: Array<{ characterId: string; keyframes: Array<{ frame: number; face: FaceControls }> }> }).charTracks?.find(
          (t) => t.characterId === character.id,
        );
        if (!track) continue;
        const fps = project.meta.fps || 24;
        for (const key of track.keyframes ?? []) {
          const t = round(key.frame / Math.max(1, fps));
          for (const [k, v] of Object.entries(faceWeights(key.face))) {
            (curves[k] ??= []).push({ t, v });
          }
        }
      }
    }
    for (const key of Object.keys(curves)) curves[key]!.sort((a, b) => a.t - b.t);
    return {
      id: character.id,
      name: character.name,
      heightUnits: character.heightUnits && character.heightUnits > 0 ? character.heightUnits : 170,
      bones: (character.rig?.bones ?? []).map((b) => ({ id: b.id, name: b.name, parentId: b.parentId ?? null })),
      weights: faceWeights(character.rig?.face ?? character.face),
      expressions: (character.rig?.expressions ?? []).map((e) => ({
        name: e.name,
        weights: faceWeights(e.face),
      })),
      curves,
      mouthCues: [],
    };
  });

  const dialogue: Vz2DialogueLine[] = (project.audioCues ?? [])
    .filter((cue) => (cue.transcript ?? "").trim().length > 0)
    .map((cue) => ({
      start: round(cue.start),
      end: round(cue.start + Math.max(0.1, cue.duration)),
      text: cue.transcript!.trim(),
      ...(cue.characterId && nameById.has(cue.characterId) ? { speaker: nameById.get(cue.characterId)! } : {}),
    }));

  const shotCount = (project.scenes ?? []).reduce((n, s) => n + (s.shots?.length ?? 0), 0);

  return {
    source: "project",
    projectId: project.meta.id,
    projectName: project.meta.name,
    fps: project.meta.fps || 24,
    scenes,
    dialogue,
    clips,
    faces,
    script: project.script ?? "",
    shotCount,
    characterCount: characters.length,
  };
}

export const SAMPLE_SCRIPT = [
  "INT. ROOFTOP - NIGHT",
  "Ren stands at the edge of the rooftop, rain cutting across the skyline. Kira runs through the door and shouts his name. He does not turn.",
  "KIRA: You cannot keep doing this alone.",
  "REN: I am not alone. I have the city.",
  "Kira grabs his arm. He finally turns, and for a moment the rain is the only sound between them.",
  "EXT. STREET - DAWN",
  "The city is quiet. Ren walks with Kira beside him. They pass the shuttered ramen shop where they first met. Kira laughs, and Ren finally smiles.",
  "INT. ARCADE - DAY",
  "Neon flickers over empty machines. Ren feeds a coin into the cabinet and the screen wakes. Kira watches him play, then takes the second controller.",
].join("\n");

/** Labelled fallback used only when a project has no data for a tool. */
export function sampleContext(note?: string): Vz2Context {
  const scenes: Vz2Scene[] = [
    {
      id: "SC001",
      name: "Sample rooftop",
      location: "ROOFTOP",
      characters: ["Ren", "Kira"],
      timeOfDay: "NIGHT",
      text: "Ren stands at the edge of the rooftop, rain cutting across the skyline. Kira runs through the door and shouts his name.",
      beats: 3,
      duration: 8,
    },
    {
      id: "SC002",
      name: "Sample street",
      location: "STREET",
      characters: ["Ren", "Kira"],
      timeOfDay: "DAWN",
      text: "The city is quiet. Ren walks with Kira beside him. Kira laughs, and Ren finally smiles.",
      beats: 2,
      duration: 6,
    },
    {
      id: "SC003",
      name: "Sample arcade",
      location: "ARCADE",
      characters: ["Ren"],
      timeOfDay: "DAY",
      text: "Neon flickers over empty machines. Ren feeds a coin into the cabinet and the screen wakes.",
      beats: 2,
      duration: 5,
    },
  ];
  const track = sampleTrack(1, 24);
  return {
    source: "sample",
    projectId: null,
    projectName: "Sample data",
    fps: 24,
    scenes,
    dialogue: [
      { start: 2, end: 4, text: "You cannot keep doing this alone." },
      { start: 4.5, end: 6.8, text: "I am not alone. I have the city." },
    ],
    clips: [{ id: "sample_clip", name: "Sample walk cycle", path: "Sample / Shot 1 / Walk", keys: track }],
    faces: [
      {
        id: "sample_face",
        name: "Sample character",
        heightUnits: 170,
        bones: [],
        weights: faceWeights(undefined),
        expressions: [
          { name: "Happy", weights: faceWeights({ eyeL: 70, eyeR: 70, browL: 62, browR: 62, mouthOpen: 68, mouthWide: 82, jaw: 62 }) },
          { name: "Angry", weights: faceWeights({ eyeL: 36, eyeR: 36, browL: 16, browR: 16, mouthOpen: 58, mouthWide: 36, jaw: 66 }) },
        ],
        curves: {},
        mouthCues: [],
      },
    ],
    script: SAMPLE_SCRIPT,
    shotCount: 3,
    characterCount: 1,
    ...(note ? { note } : {}),
  };
}

/** True when the project actually carries data for this tool family. */
export function projectHas(ctx: Vz2Context): { scenes: boolean; clips: boolean; faces: boolean; dialogue: boolean; script: boolean } {
  return {
    scenes: ctx.source === "project" && ctx.scenes.length > 0,
    clips: ctx.source === "project" && ctx.clips.length > 0,
    faces: ctx.source === "project" && ctx.faces.length > 0,
    dialogue: ctx.source === "project" && ctx.dialogue.length > 0,
    script: ctx.source === "project" && ctx.script.trim().length > 0,
  };
}

/** Structural view used by the panel; keeps the UI independent of the store. */
export type { ProjectLike };
export type AnimProjectLike = AnimProject;
