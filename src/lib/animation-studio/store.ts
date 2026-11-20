/**
 * Vorzeliqzy Animation Studio — Persistence
 * ─────────────────────────────────────────
 * localStorage-backed animation project storage following the existing
 * project-store conventions (vz_ prefix, JSON serialization).
 */

import type {
  AnimProject,
  AnimProjectMeta,
  AnimScene,
  AnimShot,
  AnimCharacter,
  LensSettings,
  StageLayer,
  DrawingDoc,
  RasterSelection,
  CharacterRigState,
  ParticleEmitter,
  VfxFollow,
  VfxKeyframe,
  VfxLayer,
} from "./types";
import {
  defaultShotNotes,
  defaultLens,
  defaultScene,
  defaultShot,
  defaultDrawingDoc,
  defaultMotionPath,
  defaultRigState,
  defaultCameraPath,
  defaultGuides,
  defaultLighting,
} from "./types";

const INDEX_KEY = "vz_anim_projects";
const DATA_PREFIX = "vz_anim_proj_";
const LAST_KEY = "vz_anim_last";

/** Ensure fields added after initial release exist (idempotent migration). */
/**
 * Structural repair applied to every loaded project (exported for the
 * assertion suites — pure function, no storage access).
 */
export /** Motion & timing core: rebuild a motion path with only valid, canonical
 * fields — non-finite points, out-of-range key progress and malformed timing
 * flags are dropped so corrupt data can never poison playback evaluation. */
function sanitizeMotionPath(raw: Partial<AnimShot["motionPath"]> | undefined) {
  const mp = raw ?? defaultMotionPath();
  const pts = Array.isArray(mp.points)
    ? mp.points.filter((pt) => pt && Number.isFinite(pt.x) && Number.isFinite(pt.y))
    : [];
  const ks = Array.isArray(mp.keys)
    ? mp.keys.filter(
        (k) => k && Number.isFinite(k.t) && Number.isFinite(k.u) && k.u >= 0 && k.u <= 1,
      )
    : [];
  return {
    enabled: mp.enabled === true,
    points: pts,
    attachedLayerId: typeof mp.attachedLayerId === "string" ? mp.attachedLayerId : null,
    orient: mp.orient === true,
    keys: ks,
    ...(mp.reverse === true ? { reverse: true } : {}),
    ...(typeof mp.offset === "number" && Number.isFinite(mp.offset) && mp.offset > 0
      ? { offset: mp.offset }
      : {}),
    ...(mp.ghost === false ? { ghost: false } : {}),
  };
}

/**
 * Structural repair applied to every loaded project (exported for the
 * assertion suites — pure function, no storage access).
 */
export function migrateProject(p: AnimProject): AnimProject {
  let changed = false;

  /* ── Project-level field guards (corrupt/hand-edited storage) ── */
  if (!Array.isArray(p.scenes)) {
    p.scenes = [defaultScene("Scene 1")];
    changed = true;
  }
  if (!Array.isArray(p.characters)) {
    p.characters = [];
    changed = true;
  }
  if (!Array.isArray(p.poses)) {
    p.poses = [];
    changed = true;
  }
  if (!Array.isArray(p.assets)) {
    p.assets = [];
    changed = true;
  }
  if (!Array.isArray(p.audioCues)) {
    p.audioCues = [];
    changed = true;
  }
  if (!p.jobs || typeof p.jobs !== "object") {
    p.jobs = { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] };
    changed = true;
  }

  const scenes = p.scenes.map((s) => {
    const sceneChanged =
      !Array.isArray((s as Partial<AnimScene>).productionNotes) || !Array.isArray(s.shots);
    const shots = (Array.isArray(s.shots) ? s.shots : [defaultShot("Shot 1")]).map((sh) => {
      const shRec = sh as Partial<AnimShot>;
      // Structural guards: these fields are load-bearing for rendering
      // (duration → toFixed, stage.camera → .keys, stage.lens → aperture math).
      // A partially-written shot must be repaired, not crashed on.
      const stage = shRec.stage;
      const stageNeeds =
        !stage ||
        !Array.isArray(stage.items) ||
        !stage.camera ||
        !Array.isArray(stage.camera.keys) ||
        !stage.guides ||
        !Array.isArray(stage.multiplane) ||
        !stage.lens ||
        typeof stage.lens.apertureX10 !== "number" ||
        !stage.lighting ||
        !Array.isArray(stage.vfx) ||
        !stage.emitters ||
        !Array.isArray(stage.emitters) ||
        /* Batch 3 camera/scene fields */
        !Array.isArray(stage.cameraSetups) ||
        stage.cameraSetups.length === 0 ||
        !stage.transition ||
        typeof stage.transition.kind !== "string" ||
        !stage.focus ||
        typeof stage.focus.enabled !== "boolean";
      const shotNeeds =
        typeof shRec.duration !== "number" ||
        !Array.isArray(shRec.xsheets) ||
        !Array.isArray(shRec.characterIds) ||
        stageNeeds;
      if (
        !shotNeeds &&
        shRec.layers &&
        typeof shRec.onionSkin === "boolean" &&
        shRec.notes &&
        Array.isArray(shRec.productionNotes)
      )
        return sh;
      changed = true;
      return {
        ...sh,
        description: shRec.description ?? "",
        characterIds: Array.isArray(shRec.characterIds) ? shRec.characterIds : [],
        duration: typeof shRec.duration === "number" && shRec.duration > 0 ? shRec.duration : 4,
        framing: shRec.framing ?? "Medium",
        environment: shRec.environment ?? "",
        action: shRec.action ?? "",
        stage: stageNeeds
          ? {
              items: Array.isArray(stage?.items) ? stage.items : [],
              camera:
                stage?.camera && Array.isArray(stage.camera.keys)
                  ? stage.camera
                  : defaultCameraPath(),
              /* Batch 3: default camera setup carries a repaired path so the
                 active camera always resolves. */
              cameraSetups: [
                {
                  id: "cam_setup_a",
                  name: "Camera A",
                  path:
                    stage?.camera && Array.isArray(stage.camera.keys)
                      ? stage.camera
                      : defaultCameraPath(),
                },
              ],
              activeSetupId: "cam_setup_a",
              guides: stage?.guides ?? defaultGuides(),
              multiplane: Array.isArray(stage?.multiplane) ? stage.multiplane : [],
              lens: stage?.lens
                ? ({ ...defaultLens(), ...stage.lens } as LensSettings)
                : defaultLens(),
              transition: stage?.transition ?? { kind: "cut", duration: 0.5 },
              focus:
                stage?.focus && typeof stage.focus.enabled === "boolean"
                  ? stage.focus
                  : { enabled: false, z: 0, range: 2 },
              lighting: stage?.lighting ?? defaultLighting(),
              vfx: Array.isArray(stage?.vfx) ? stage.vfx : [],
              emitters: Array.isArray(stage?.emitters) ? stage.emitters : [],
            }
          : stage,
        layers: shRec.layers ?? [],
        onionSkin: shRec.onionSkin ?? false,
        notes: shRec.notes ?? defaultShotNotes(),
        productionNotes: shRec.productionNotes ?? [],
        xsheets: Array.isArray(shRec.xsheets) ? shRec.xsheets : [],
      } as AnimShot;
    });
    if (!sceneChanged && shots.every((sh, i) => sh === s.shots[i])) return s;
    changed = true;
    return { ...s, shots, productionNotes: s.productionNotes ?? [] } as AnimScene;
  });
  const poses = (p.poses ?? []).map((po) => {
    const poseRec = po as Partial<typeof po>;
    const needsPose =
      po.category == null ||
      typeof po.favorite !== "boolean" ||
      !("rigPose" in po) ||
      typeof po.createdAt !== "number" ||
      !Array.isArray(po.tags);
    if (!needsPose) return po;
    changed = true;
    return {
      ...po,
      category: po.category ?? "general",
      tags: Array.isArray(po.tags) ? po.tags : [],
      favorite: po.favorite ?? false,
      createdAt: typeof po.createdAt === "number" ? po.createdAt : Date.now(),
      rigPose: poseRec.rigPose ?? null,
    };
  });
  /* Batch 2 character animation: every character needs rig/face/mouth state;
     every dialogue cue needs a mouth track; every shot needs charTracks. */
  const characters: AnimCharacter[] = (p.characters ?? []).map((c) => {
    if (c && typeof c === "object" && c.rig) {
      // Partial rig (e.g. written before a later field was added) — repair
      // rather than replace so user bones/face survive.
      const rig = c.rig as Partial<CharacterRigState>;
      if (
        Array.isArray(rig.bones) &&
        Array.isArray(rig.chains) &&
        Array.isArray(rig.expressions) &&
        Array.isArray(rig.mouthCues) &&
        rig.face &&
        typeof rig.face.eyeL === "number"
      )
        return c;
      changed = true;
      const base = defaultRigState();
      return {
        ...c,
        rig: {
          bones: Array.isArray(rig.bones) ? rig.bones : base.bones,
          chains: Array.isArray(rig.chains) ? rig.chains : base.chains,
          face: rig.face && typeof rig.face.eyeL === "number" ? rig.face : base.face,
          expressions: Array.isArray(rig.expressions) ? rig.expressions : base.expressions,
          mouthCues: Array.isArray(rig.mouthCues) ? rig.mouthCues : base.mouthCues,
          rigEnabled: typeof rig.rigEnabled === "boolean" ? rig.rigEnabled : base.rigEnabled,
        },
      } as AnimCharacter;
    }
    changed = true;
    return { ...c, rig: defaultRigState() };
  });
  if (characters.length !== (p.characters ?? []).length) changed = true;
  /* Media bridge: cue timing/volume fields feed the delivery window math —
     non-finite values there would poison every downstream clip. Sanitized
     here, idempotently, without touching valid legacy data. */
  const audioCues = (p.audioCues ?? []).map((c) => {
    const rec = c as Partial<typeof c>;
    const fixes: Partial<typeof c> = {};
    if (!Array.isArray(rec.mouthTrack)) fixes.mouthTrack = [];
    if (!(typeof rec.start === "number" && Number.isFinite(rec.start))) {
      fixes["start"] = 0;
    }
    if (!(typeof rec.duration === "number" && Number.isFinite(rec.duration) && rec.duration > 0)) {
      fixes["duration"] = 2;
    }
    if (!(typeof rec.volume === "number" && Number.isFinite(rec.volume))) {
      fixes["volume"] = 1;
    }
    if (typeof rec.trimStart === "number" && !Number.isFinite(rec.trimStart)) {
      fixes["trimStart"] = 0;
    }
    /* AF-108: strip non-finite or non-positive trim ends; null/undefined stays
       legal (play to end of source). */
    if (typeof rec.trimEnd === "number" && (!Number.isFinite(rec.trimEnd) || rec.trimEnd <= 0)) {
      fixes["trimEnd"] = null;
    }
    if (Object.keys(fixes).length === 0) return c;
    changed = true;
    return { ...c, ...fixes };
  });
  if (!Array.isArray((p as Partial<AnimProject>).templates)) {
    (p as AnimProject).templates = [];
    changed = true;
  }
  if (!Array.isArray((p as Partial<AnimProject>).productionNotes)) {
    (p as AnimProject).productionNotes = [];
    changed = true;
  }
  const lensFixedScenes = changed;
  const scenesWithLens = lensFixedScenes
    ? scenes
    : p.scenes.map((s) => {
        let sceneTouched = false;
        const shots = s.shots.map((sh) => {
          const lens = sh.stage?.lens as Partial<LensSettings> | undefined;
          if (lens && typeof lens.apertureX10 === "number") return sh;
          sceneTouched = true;
          return {
            ...sh,
            stage: { ...sh.stage, lens: { ...defaultLens(), ...lens } },
          } as typeof sh;
        });
        if (!sceneTouched) return s;
        changed = true;
        return { ...s, shots };
      });
  /* Batch 1 drawing/path foundation: ensure drawing doc, motion path and
     layer vector shapes exist on every shot + layer (idempotent). Applied
     after the lens pass so both migrations compose. */
  const needsDrawingFields = scenesWithLens.some((s) =>
    s.shots.some(
      (sh) =>
        (sh as Partial<AnimShot>).drawing == null ||
        (sh as Partial<AnimShot>).drawing?.onion == null ||
        (sh as Partial<AnimShot>).motionPath == null ||
        (sh as Partial<AnimShot>).charTracks == null ||
        (sh.layers ?? []).some((l) => (l as Partial<StageLayer>).paths == null) ||
        // Onion-skin sync: mirror must equal the drawing onion in both directions.
        (sh as Partial<AnimShot>).onionSkin !==
          ((sh as Partial<AnimShot>).drawing?.onion?.enabled ??
            (sh as Partial<AnimShot>).onionSkin),
    ),
  );
  const scenesOut = needsDrawingFields
    ? scenesWithLens.map((s) => ({
        ...s,
        shots: s.shots.map((sh) => {
          // Repair a partially-written drawing doc (frames/onion/stabilization).
          const dRec = sh.drawing as Partial<DrawingDoc> | undefined;
          const drawing: DrawingDoc =
            dRec == null
              ? defaultDrawingDoc()
              : {
                  /* Carry every other doc field (masks, pins, symmetry, color
                     key, selection) through the repair instead of dropping it. */
                  ...dRec,
                  frames: Array.isArray(dRec.frames) ? dRec.frames : [],
                  onion:
                    dRec.onion && typeof dRec.onion.enabled === "boolean"
                      ? dRec.onion
                      : defaultDrawingDoc().onion,
                  stabilization: typeof dRec.stabilization === "number" ? dRec.stabilization : 45,
                  ...(Array.isArray(dRec.masks) ? { masks: dRec.masks } : {}),
                  ...(Array.isArray(dRec.pins) ? { pins: dRec.pins } : {}),
                };
          // Onion-skin unification: `drawing.onion` is the source of truth.
          // Legacy shots without a drawing doc carry their stage boolean into
          // it; every shot's stage boolean then mirrors the onion state.
          const onion =
            !sh.drawing && sh.onionSkin ? { ...drawing.onion, enabled: true } : drawing.onion;
          return {
            ...sh,
            drawing: { ...drawing, onion },
            onionSkin: onion.enabled,
            /* Motion & timing core: sanitize the motion path (see helper). */
            motionPath: sanitizeMotionPath(sh.motionPath),
            // Batch 2: pose-to-pose tracks per shot
            charTracks: sh.charTracks ?? [],
            // Layer structural repair: keyframes are load-bearing for
            // layerValueAt (.filter), refId/blendMode for LayerBox rendering.
            layers: (sh.layers ?? []).map((l) => ({
              ...l,
              refId: (l as Partial<StageLayer>).refId ?? null,
              rotation: (l as Partial<StageLayer>).rotation ?? 0,
              scale: (l as Partial<StageLayer>).scale ?? 1,
              opacity: (l as Partial<StageLayer>).opacity ?? 100,
              blendMode: (l as Partial<StageLayer>).blendMode ?? "normal",
              color: (l as Partial<StageLayer>).color ?? "oklch(0.79 0.13 190)",
              text: (l as Partial<StageLayer>).text ?? "",
              keyframes: Array.isArray((l as Partial<StageLayer>).keyframes) ? l.keyframes : [],
              paths: Array.isArray((l as Partial<StageLayer>).paths) ? l.paths : [],
              visible: (l as Partial<StageLayer>).visible ?? true,
              locked: (l as Partial<StageLayer>).locked ?? false,
            })),
          };
        }),
      }))
    : scenesWithLens;
  if (needsDrawingFields) changed = true;
  /* Batch 6 drawing foundation: validate the optional raster-selection field
     on every drawing doc (idempotent). Strips malformed/partial selections
     instead of trusting them; legacy docs without a selection pass through
     untouched. Runs after the Batch-1 repair so the doc is already canonical. */
  let selTouched = false;
  const scenesSelOk = scenesOut.map((s) => {
    let sceneTouched = false;
    const shots = s.shots.map((sh) => {
      const d = sh.drawing as Partial<DrawingDoc> | undefined;
      if (d == null) return sh;
      const raw = d.selection;
      let sel: RasterSelection | undefined;
      if (
        raw &&
        typeof raw === "object" &&
        typeof raw.frame === "number" &&
        Array.isArray(raw.indices) &&
        raw.indices.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) &&
        (raw.kind === "rect" || raw.kind === "flood")
      ) {
        sel = { frame: raw.frame, indices: raw.indices, kind: raw.kind };
      }
      if (sel === raw) return sh; // already valid (or both undefined)
      selTouched = true;
      sceneTouched = true;
      // Rebuild the doc explicitly (exactOptionalPropertyTypes-safe): a
      // stripped selection is simply absent from the object literal, while
      // every other doc field (masks, pins, symmetry, color key) is kept.
      const { selection: _dropped, ...docRest } = d;
      return {
        ...sh,
        drawing: {
          ...docRest,
          frames: Array.isArray(d.frames) ? d.frames : [],
          onion: d.onion ?? defaultDrawingDoc().onion,
          stabilization: typeof d.stabilization === "number" ? d.stabilization : 45,
          ...(Array.isArray(d.masks) ? { masks: d.masks } : {}),
          ...(Array.isArray(d.pins) ? { pins: d.pins } : {}),
          ...(sel ? { selection: sel } : {}),
        },
      };
    });
    if (!sceneTouched) return s;
    return { ...s, shots };
  });
  const finalScenes = selTouched ? scenesSelOk : scenesOut;
  if (selTouched) changed = true;
  /* Motion & timing core: unconditional motion-path sanitization over every
     shot (independent of the drawing-doc repair branch, so corrupt paths are
     always cleaned on load). A fully canonical path compares equal and leaves
     the project untouched. */
  let mpTouched = false;
  const scenesMpOk = finalScenes.map((s) => {
    let sceneTouched = false;
    const shots = s.shots.map((sh) => {
      const raw = sh.motionPath;
      const clean = sanitizeMotionPath(raw);
      const same =
        raw != null &&
        raw.enabled === clean.enabled &&
        raw.orient === clean.orient &&
        raw.points.length === clean.points.length &&
        raw.keys.length === clean.keys.length &&
        (raw.reverse ?? false) === (clean.reverse ?? false) &&
        (raw.offset ?? 0) === (clean.offset ?? 0) &&
        (raw.ghost ?? true) === (clean.ghost ?? true);
      if (same) return sh;
      mpTouched = true;
      sceneTouched = true;
      return { ...sh, motionPath: clean };
    });
    if (!sceneTouched) return s;
    return { ...s, shots };
  });
  const outScenes = mpTouched ? scenesMpOk : finalScenes;
  if (mpTouched) changed = true;
  /* Effects core: unconditional VFX/emitter sanitization over every shot —
     independent of the structural repair branch, so corrupt effect data is
     always cleaned on load. Canonical data compares equal → no-op. */
  let vfxTouched = false;
  const scenesVfxOk = outScenes.map((s) => {
    let sceneTouched = false;
    const shots = s.shots.map((sh) => {
      const stage = sh.stage;
      if (!stage) return sh;
      const vfxIn = Array.isArray(stage.vfx) ? stage.vfx : [];
      const vfxClean = vfxIn.map(sanitizeVfxLayer).filter((v): v is VfxLayer => v != null);
      const emIn = Array.isArray(stage.emitters) ? stage.emitters : [];
      const emClean = emIn.map(sanitizeEmitter).filter((e): e is ParticleEmitter => e != null);
      const sameVfx = vfxClean.length === vfxIn.length && vfxClean.every((v, i) => v === vfxIn[i]);
      const sameEm = emClean.length === emIn.length && emClean.every((e, i) => e === emIn[i]);
      if (sameVfx && sameEm) return sh;
      vfxTouched = true;
      sceneTouched = true;
      return { ...sh, stage: { ...stage, vfx: vfxClean, emitters: emClean } };
    });
    if (!sceneTouched) return s;
    return { ...s, shots };
  });
  if (vfxTouched) changed = true;
  return changed ? { ...p, scenes: scenesVfxOk, poses, characters, audioCues } : p;
}

/* Effects core: sanitize VFX layers + emitters so malformed numeric data,
   bad follow links, or corrupt keyframes can never crash the stage. A fully
   canonical layer compares equal and leaves the project untouched. */
function sanitizeVfxLayer(v: unknown): VfxLayer | null {
  if (v == null || typeof v !== "object") return null;
  const r = v as Partial<VfxLayer>;
  if (typeof r.id !== "string" || r.id.length === 0) return null;
  const keys = Array.isArray(r.keys)
    ? r.keys.filter(
        (k): k is VfxKeyframe =>
          k != null &&
          typeof k.id === "string" &&
          typeof k.t === "number" &&
          Number.isFinite(k.t) &&
          typeof k.value === "number" &&
          Number.isFinite(k.value) &&
          typeof k.prop === "string" &&
          ["density", "speed", "wind", "size", "opacity"].includes(k.prop),
      )
    : undefined;
  const follow =
    r.follow != null && ["none", "camera", "layer", "motion-path"].includes(r.follow)
      ? (r.follow as VfxFollow)
      : undefined;
  const layer: VfxLayer = {
    id: r.id,
    kind: (typeof r.kind === "string" && VFX_KINDS.includes(r.kind as VfxLayer["kind"])
      ? r.kind
      : "sparkle") as VfxLayer["kind"],
    name: typeof r.name === "string" ? r.name : "VFX",
    density: clampPctField(r.density, 40),
    speed: clampPctField(r.speed, 40),
    wind: clampPctField(r.wind, 0, -100, 100),
    size: clampPctField(r.size, 10),
    color: typeof r.color === "string" ? r.color : "oklch(0.9 0.1 90)",
    opacity: clampPctField(r.opacity, 60),
    visible: r.visible !== false,
    seed: typeof r.seed === "number" && Number.isFinite(r.seed) ? r.seed : 0.5,
    ...(typeof r.dynamics === "string" ? { dynamics: r.dynamics } : {}),
    ...(follow != null ? { follow } : {}),
    ...(follow === "layer"
      ? { followLayerId: typeof r.followLayerId === "string" ? r.followLayerId : null }
      : {}),
    ...(keys ? { keys } : {}),
    ...(r.imageId != null ? { imageId: r.imageId } : {}),
  };
  return layer;
}

function sanitizeEmitter(e: unknown): ParticleEmitter | null {
  if (e == null || typeof e !== "object") return null;
  const r = e as Partial<ParticleEmitter>;
  if (typeof r.id !== "string" || r.id.length === 0) return null;
  const follow =
    r.follow != null && ["none", "camera", "layer", "motion-path"].includes(r.follow)
      ? (r.follow as VfxFollow)
      : undefined;
  return {
    id: r.id,
    name: typeof r.name === "string" ? r.name : "Emitter",
    x: clampPctField(r.x, 50),
    y: clampPctField(r.y, 70),
    angle: clampPctField(r.angle, 0, -180, 180),
    spread: clampPctField(r.spread, 25, 0, 90),
    rate: clampPctField(r.rate, 40),
    speed: clampPctField(r.speed, 45),
    gravity: clampPctField(r.gravity, 30),
    wind: clampPctField(r.wind, 0, -100, 100),
    life: clampPctField(r.life, 50),
    size: clampPctField(r.size, 12),
    color: typeof r.color === "string" ? r.color : "oklch(0.9 0.12 90)",
    opacity: clampPctField(r.opacity, 70),
    visible: r.visible !== false,
    heavy: r.heavy === true,
    seed: typeof r.seed === "number" && Number.isFinite(r.seed) ? r.seed : 0.5,
    ...(follow != null ? { follow } : {}),
    ...(follow === "layer"
      ? { followLayerId: typeof r.followLayerId === "string" ? r.followLayerId : null }
      : {}),
    ...(r.imageId != null ? { imageId: r.imageId } : {}),
  };
}

/** Finite clamp with fallback (NaN/±∞/wrong type → fallback). */
function clampPctField(n: unknown, fallback: number, min = 0, max = 100): number {
  const v = typeof n === "number" ? n : Number.NaN;
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

const VFX_KINDS: Array<VfxLayer["kind"]> = [
  "rain",
  "snow",
  "sparkle",
  "fog",
  "glow",
  "confetti",
  "embers",
  "sprite",
  "ripple",
  "crowd",
  "speedlines",
  "impact",
];

function loadRaw<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function persist(key: string, data: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // quota — silently degrade like project-store
  }
}

export function getAllAnimProjects(): AnimProjectMeta[] {
  return loadRaw<AnimProjectMeta[]>(INDEX_KEY, []);
}

export function getAnimProject(id: string): AnimProject | null {
  const raw = loadRaw<AnimProject | null>(DATA_PREFIX + id, null);
  if (!raw || typeof raw !== "object" || !raw.meta || typeof raw.meta.id !== "string") return null;
  try {
    return migrateProject(raw);
  } catch {
    // Unrecoverable/corrupt record — never crash the studio; drop it.
    return null;
  }
}

export function saveAnimProject(project: AnimProject) {
  project.meta.updatedAt = Date.now();
  persist(DATA_PREFIX + project.meta.id, project);
  const metas = getAllAnimProjects();
  const idx = metas.findIndex((m) => m.id === project.meta.id);
  if (idx >= 0) metas[idx] = project.meta;
  else metas.push(project.meta);
  persist(INDEX_KEY, metas);
}

export function createAnimProject(
  name: string,
  fps = 24,
  aspect: "16:9" | "9:16" | "1:1" = "16:9",
): AnimProject {
  const id = `anim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = Date.now();
  const project: AnimProject = {
    meta: {
      id,
      name,
      createdAt: now,
      updatedAt: now,
      fps: Number.isFinite(fps) ? fps : 24,
      aspect: aspect === "9:16" || aspect === "1:1" ? aspect : "16:9",
      favorite: false,
      archived: false,
      thumbnail: null,
    },
    // Seed one scene/shot so the workspace opens with usable timeline data
    // (matches defaultScene() and the addScene() convention in context.tsx).
    scenes: [defaultScene("Scene 1")],
    characters: [],
    poses: [],
    templates: [],
    assets: [],
    audioCues: [],
    script: "",
    jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
    aiConfigured: false,
    productionNotes: [],
  };
  saveAnimProject(project);
  return project;
}

export function deleteAnimProject(id: string) {
  try {
    window.localStorage.removeItem(DATA_PREFIX + id);
  } catch {
    /* ignore */
  }
  persist(
    INDEX_KEY,
    getAllAnimProjects().filter((m) => m.id !== id),
  );
}

export function duplicateAnimProject(id: string): AnimProject | null {
  const src = getAnimProject(id);
  if (!src) return null;
  const copy: AnimProject = JSON.parse(JSON.stringify(src));
  copy.meta.id = `anim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  copy.meta.name = `${src.meta.name} (Copy)`;
  copy.meta.createdAt = Date.now();
  copy.meta.updatedAt = Date.now();
  saveAnimProject(copy);
  return copy;
}

export function toggleAnimFavorite(id: string) {
  const metas = getAllAnimProjects();
  const m = metas.find((x) => x.id === id);
  if (m) {
    m.favorite = !m.favorite;
    persist(INDEX_KEY, metas);
  }
}

export function getAnimProjectSummary(p: AnimProject): {
  shots: number;
  characters: number;
  frames: number;
} {
  const shots = p.scenes.reduce((acc, s) => acc + s.shots.length, 0);
  const characters = p.characters.length;
  const frames = p.scenes.reduce(
    (acc, s) => acc + s.shots.reduce((a, sh) => a + Math.round(sh.duration * p.meta.fps), 0),
    0,
  );
  return { shots, characters, frames };
}

/* Final completion (AF-209): project backup / restore helpers.
   Pure functions over the EXISTING persistence model — serialize a project to
   a portable JSON string and rebuild a storeable project from such a string.
   No second persistence layer: import goes through the same migrateProject +
   saveAnimProject path as every load, so imported data gets identical
   structural repair, sanitization and idempotence guarantees. */

export interface AnimProjectBundle {
  format: "vorzeliqzy-animation-project";
  version: 1;
  exportedAt: number;
  project: AnimProject;
}

export function exportProjectJSON(project: AnimProject): string {
  const bundle: AnimProjectBundle = {
    format: "vorzeliqzy-animation-project",
    version: 1,
    exportedAt: Date.now(),
    project: JSON.parse(JSON.stringify(project)) as AnimProject,
  };
  return JSON.stringify(bundle);
}

/**
 * Parse + validate an exported bundle. Returns null for anything that is not
 * recognizably an animation project (wrong envelope, missing meta id, wrong
 * format tag). The full structural repair runs on open — validation here only
 * gates what can enter the store at all.
 */
export function parseProjectBundle(json: string): AnimProject | null {
  try {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== "object" || parsed == null) return null;
    const env = parsed as Partial<AnimProjectBundle>;
    if (
      env.format !== "vorzeliqzy-animation-project" ||
      typeof env.project !== "object" ||
      env.project == null
    )
      return null;
    const meta = (env.project as Partial<AnimProject>).meta;
    if (!meta || typeof meta.id !== "string" || meta.id.length === 0) return null;
    // Fresh id + name: an import NEVER silently overwrites the original.
    const imported: AnimProject = JSON.parse(JSON.stringify(env.project)) as AnimProject;
    imported.meta.id = `anim_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    imported.meta.name = `${imported.meta.name || "Imported project"} (imported)`;
    imported.meta.createdAt = Date.now();
    imported.meta.updatedAt = Date.now();
    return imported;
  } catch {
    return null; // malformed JSON → honestly not a project
  }
}
