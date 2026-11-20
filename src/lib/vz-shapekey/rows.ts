/**
 * Group E rows — the 24 catalogue entries that need a 2D vector shape-key and
 * deformation engine.
 *
 * Every handler here edits data the studio already stores on a stage layer:
 * vector paths (`paths`), shape keys (`shapeKeys`), the non-destructive
 * deformer stack (`deformers`) and vector drawings per frame (`vecFrames`).
 * A mutating row also renders the geometry the canvas will draw and returns it
 * as a PNG, so the run reports measured ink instead of a stored setting.
 *
 * Honest scope for the whole group: this is 2D vector geometry (anchors,
 * handles, control lattices). It is not a 3D surface mesh deformer, there is no
 * GPU or real-time playback loop, and the rasteriser is the CPU one below.
 */
import type {
  AnimCharacter,
  AnimProject,
  AnimShot,
  StageLayer,
  VecDeformer,
  VecDeformKind,
  VecLattice,
  VecShape,
  VecShapeKey,
} from "../animation-studio/types";
import {
  SHAPE_FRAME_SIZE,
  blendShapes,
  latticeOffsets,
  layerShapesAt,
  meanShift,
  renderLayerFrame,
} from "./engine";

export interface ShapeRowOptions {
  text?: string | undefined;
  character?: string | undefined;
}

export interface ShapeRowResult {
  summary: string;
  details: Array<{ label: string; value: string }>;
  apply?: ((project: AnimProject) => void) | undefined;
  note?: string | undefined;
  files?: Array<{ name: string; mime: string; body: string }> | undefined;
}

type Handler = (project: AnimProject, opts: ShapeRowOptions) => ShapeRowResult;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
const tokens = (text?: string) =>
  (text ?? "")
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean);
const num = (value: string | undefined, fallback: number) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

const FRAME = { ...SHAPE_FRAME_SIZE, background: "#12161c" };

/* ── project navigation ─────────────────────────────────────────────── */

interface Target {
  shot: AnimShot;
  layer: StageLayer;
}

function shotsOf(project: AnimProject): AnimShot[] {
  return (project.scenes ?? []).flatMap((scene) => scene.shots ?? []);
}

/**
 * The layer the row edits: the first drawing with vector paths, else the first
 * layer of the first shot (the frame and brush tools can start an empty layer).
 */
function pickTarget(project: AnimProject): Target | null {
  const shots = shotsOf(project);
  for (const shot of shots) {
    const withPaths = (shot.layers ?? []).find((layer) => (layer.paths ?? []).length > 0);
    if (withPaths) return { shot, layer: withPaths };
  }
  for (const shot of shots) {
    const any = (shot.layers ?? [])[0];
    if (any) return { shot, layer: any };
  }
  return null;
}

function findTarget(project: AnimProject, layerId: string): Target | null {
  for (const shot of shotsOf(project)) {
    const layer = (shot.layers ?? []).find((entry) => entry.id === layerId);
    if (layer) return { shot, layer };
  }
  return null;
}

function pickCharacter(project: AnimProject, wanted?: string | undefined): AnimCharacter | null {
  const list = project.characters ?? [];
  if (!list.length) return null;
  if (!wanted) return list[0]!;
  const key = wanted.trim().toLowerCase();
  return (
    list.find(
      (character) => character.id.toLowerCase() === key || character.name.toLowerCase() === key,
    ) ?? null
  );
}

const noVector = (): ShapeRowResult => ({
  summary: "This project has no vector drawing to work on.",
  details: [],
  note: "Group E edits vector paths on a stage layer. Add a layer with a drawn path in the stage editor, then run the tool again; nothing was written.",
});

const png = (name: string, body: string): Array<{ name: string; mime: string; body: string }> => [
  { name, mime: "image/png", body },
];

function anchorsOf(layer: StageLayer): number {
  return (layer.paths ?? []).reduce((sum, shape) => sum + shape.points.length, 0);
}

/* ── deformers ──────────────────────────────────────────────────────── */

interface DeformSpec {
  kind: VecDeformKind;
  /** Overrides the run's amount when a stack needs different strengths. */
  amount?: number;
  lattice?: VecLattice;
}

interface DeformRecipe {
  slug: string;
  /** What the deformer stack does, used in the summary. */
  label: string;
  defaultAmount: number;
  specs: (amount: number) => DeformSpec[];
  note: string;
}

/** Absolute write: the row owns its deformer kinds and replaces them in place. */
function writeDeformers(layer: StageLayer, specs: DeformSpec[], amount: number): void {
  const owned = new Set(specs.map((spec) => spec.kind));
  const keep = (layer.deformers ?? []).filter((deformer) => !owned.has(deformer.kind));
  const written: VecDeformer[] = specs.map((spec) => ({
    id: `vd_${spec.kind}`,
    kind: spec.kind,
    amount: spec.amount ?? amount,
    ...(spec.lattice ? { lattice: spec.lattice } : {}),
  }));
  layer.deformers = [...keep, ...written];
}

/**
 * Sculpt one control point of a lattice: the offsets are edited, not the
 * drawing, so the sculpted cage can be re-evaluated or removed later.
 */
function sculptLattice(cols: number, rows: number, amount: number): VecLattice {
  const offsets = latticeOffsets(cols, rows, amount);
  const middle = Math.floor(rows / 2) * (cols + 1) + Math.floor(cols / 2);
  offsets[middle] = { x: amount / 3, y: -amount / 3 };
  return { cols, rows, offsets };
}

function deformRow(id: string, recipe: DeformRecipe): Handler {
  return (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    if (!layer.paths.length) return noVector();
    const amount = clamp(num(tokens(opts.text)[0], recipe.defaultAmount), -100, 100);
    const before = layerShapesAt(layer, 0);
    writeDeformers(layer, recipe.specs(amount), amount);
    const after = layerShapesAt(layer, 0);
    const shift = meanShift(before, after);
    const render = renderLayerFrame(layer, 0, FRAME);
    return {
      summary: `${recipe.label} deformed ${layer.paths.length} path(s) on “${layer.name}”: ${round(shift)}% mean anchor shift, ${render.coverage} px of ink.`,
      details: [
        { label: "Paths", value: String(layer.paths.length) },
        { label: "Anchors", value: String(anchorsOf(layer)) },
        { label: "Shift", value: `${round(shift)}%` },
        { label: "Ink", value: `${render.coverage} px` },
        {
          label: "Stack",
          value: (layer.deformers ?? [])
            .map((entry) => `${entry.kind} ${Math.round(entry.amount)}`)
            .join(" · "),
        },
      ],
      files: png(`${id}-${recipe.slug}.png`, render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        if (found) writeDeformers(found.layer, recipe.specs(amount), amount);
      },
      note: recipe.note,
    };
  };
}

const LATTICE_NOTE =
  "Deforms the layer's vector anchors through a stored control lattice evaluated at draw time; the original path data is untouched, and this is 2D vector geometry rather than a 3D surface mesh.";

/* ── shape keys / inbetweens ────────────────────────────────────────── */

/** Two drawings on one layer are enough to build a real inbetween. */
function pairOf(layer: StageLayer): [VecShape, VecShape] | null {
  const shapes = layer.paths ?? [];
  if (shapes.length < 2) return null;
  return [shapes[0]!, shapes[1]!];
}

function setShapeKey(layer: StageLayer, key: VecShapeKey): void {
  layer.shapeKeys = [...(layer.shapeKeys ?? []).filter((entry) => entry.id !== key.id), key];
}

const INBETWEEN_NOTE =
  "Blends the layer's two drawings by resampling both strokes to a common anchor count, then stores the result as a shape key the canvas evaluates; no raster frame is traced.";

/* ── frames ─────────────────────────────────────────────────────────── */

function setVecFrame(layer: StageLayer, frame: number, shapes: VecShape[]): void {
  const entry = { frame: Math.max(0, Math.round(frame)), shapes };
  layer.vecFrames = [
    ...(layer.vecFrames ?? []).filter((item) => item.frame !== entry.frame),
    entry,
  ].sort((a, b) => a.frame - b.frame);
}

/* ── visemes ────────────────────────────────────────────────────────── */

const VISEMES: Record<string, { open: number; wide: number }> = {
  A: { open: 0.45, wide: 0.16 },
  E: { open: 0.22, wide: 0.3 },
  I: { open: 0.14, wide: 0.34 },
  O: { open: 0.38, wide: -0.12 },
  U: { open: 0.2, wide: -0.24 },
  MBP: { open: 0.02, wide: -0.02 },
  FV: { open: 0.09, wide: 0.04 },
};

/** Mouth geometry for one viseme, scaled about the drawing's top centre. */
function visemeShape(base: VecShape, open: number, wide: number): VecShape {
  const bounds = {
    x0: Math.min(...base.points.map((p) => p.x)),
    x1: Math.max(...base.points.map((p) => p.x)),
    y0: Math.min(...base.points.map((p) => p.y)),
  };
  const cx = (bounds.x0 + bounds.x1) / 2;
  return {
    ...base,
    points: base.points.map((point) => ({
      ...point,
      x: cx + (point.x - cx) * (1 + wide),
      y: bounds.y0 + (point.y - bounds.y0) * (1 + open),
    })),
  };
}

function writeVisemeKeys(layer: StageLayer, active: string): number {
  const base = layer.paths[0];
  if (!base) return 0;
  let written = 0;
  for (const [name, shape] of Object.entries(VISEMES)) {
    const keyed = visemeShape(base, shape.open, shape.wide);
    setShapeKey(layer, {
      id: `sk_${name}`,
      name: `Viseme ${name}`,
      points: keyed.points.map((point, index) => ({
        id: `sk_${name}_${index}`,
        x: point.x,
        y: point.y,
      })),
      weight: name === active ? 1 : 0,
    });
    written += 1;
  }
  return written;
}

/* ── the 24 rows ────────────────────────────────────────────────────── */

const ROWS: Record<string, Handler> = {
  /* frame-by-frame vector drawing engine (S320) */
  S320: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    const start = Math.max(0, Math.round(num(tokens(opts.text)[0], 0)));
    const stored = layer.vecFrames ?? [];
    /* Draw the stored frames plus a three-frame range, so the engine always
       produces a sequence even when only one drawing has been stored. */
    const wanted = new Set<number>([start, start + 1, start + 2]);
    for (const entry of stored) {
      if (wanted.size >= 4) break;
      wanted.add(entry.frame);
    }
    const frames = [...wanted].sort((a, b) => a - b).slice(0, 4);
    const written = frames.map((frame) => {
      if (!stored.some((entry) => entry.frame === frame)) {
        setVecFrame(
          layer,
          frame,
          layer.paths.map((shape) => ({ ...shape, points: shape.points.map((p) => ({ ...p })) })),
        );
      }
      const render = renderLayerFrame(layer, frame, FRAME);
      return { frame, coverage: render.coverage, url: render.url };
    });
    const render = renderLayerFrame(layer, frames[0] ?? 0, FRAME);
    return {
      summary: `Frame-by-frame vector engine drew ${written.length} frame(s) on “${layer.name}” (${written.map((entry) => `f${entry.frame}: ${entry.coverage} px`).join(", ")}).`,
      details: [
        { label: "Frames", value: written.map((entry) => String(entry.frame)).join(", ") },
        { label: "Stored", value: String((layer.vecFrames ?? []).length) },
        { label: "Ink", value: `${render.coverage} px` },
      ],
      files: written.map((entry, index) => ({
        name: `S320-frame-${entry.frame}${index === 0 ? "" : `-${index}`}.png`,
        mime: "image/png",
        body: entry.url,
      })),
      note: "Frames are evaluated from the layer's stored vector drawings on demand in CPU; there is no GPU or real-time playback loop behind this engine.",
    };
  },

  /* vector stroke inbetweening (S365) */
  S365: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    const pair = pairOf(layer);
    if (!pair) {
      return {
        summary: `“${layer.name}” has ${layer.paths.length} vector drawing(s); inbetweening needs two.`,
        details: [{ label: "Paths", value: String(layer.paths.length) }],
        note: INBETWEEN_NOTE,
      };
    }
    const t = clamp(num(tokens(opts.text)[0], 0.5), 0, 1);
    const blended = blendShapes(pair[0], pair[1], t, `skb_${pair[0].id}`);
    setShapeKey(layer, {
      id: `sk_inbetween_${pair[0].id}`,
      name: `Inbetween ${Math.round(t * 100)}%`,
      points: blended.points.map((point, index) => ({
        id: `skb_${index}`,
        x: point.x,
        y: point.y,
      })),
      weight: 1,
    });
    const after = layerShapesAt(layer, 0);
    const shift = meanShift([pair[0]], after);
    const render = renderLayerFrame(layer, 0, FRAME);
    return {
      summary: `Inbetween at ${Math.round(t * 100)}% stored on “${layer.name}”: ${blended.points.length} matched anchor(s), ${round(shift)}% from the first drawing.`,
      details: [
        { label: "Blend", value: `${Math.round(t * 100)}%` },
        { label: "Anchors", value: String(blended.points.length) },
        { label: "Shift", value: `${round(shift)}%` },
        { label: "Ink", value: `${render.coverage} px` },
      ],
      files: png("S365-inbetween.png", render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        const freshPair = found ? pairOf(found.layer) : null;
        if (!found || !freshPair) return;
        const result = blendShapes(freshPair[0], freshPair[1], t, `skb_${freshPair[0].id}`);
        setShapeKey(found.layer, {
          id: `sk_inbetween_${freshPair[0].id}`,
          name: `Inbetween ${Math.round(t * 100)}%`,
          points: result.points.map((point, index) => ({
            id: `skb_${index}`,
            x: point.x,
            y: point.y,
          })),
          weight: 1,
        });
      },
      note: INBETWEEN_NOTE,
    };
  },

  /* vector drawing frame engine (S379) */
  S379: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    const frame = Math.max(0, Math.round(num(tokens(opts.text)[0], 0)));
    setVecFrame(
      layer,
      frame,
      layer.paths.map((shape) => ({
        ...shape,
        points: shape.points.map((point) => ({ ...point })),
      })),
    );
    const render = renderLayerFrame(layer, frame, FRAME);
    return {
      summary: `Stored the drawing of “${layer.name}” on vector frame ${frame}; ${(layer.vecFrames ?? []).length} frame(s) held, ${render.coverage} px of ink.`,
      details: [
        { label: "Frame", value: String(frame) },
        { label: "Frames", value: String((layer.vecFrames ?? []).length) },
        { label: "Paths", value: String(layer.paths.length) },
        { label: "Ink", value: `${render.coverage} px` },
      ],
      files: png(`S379-frame-${frame}.png`, render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        if (!found) return;
        setVecFrame(
          found.layer,
          frame,
          found.layer.paths.map((shape) => ({
            ...shape,
            points: shape.points.map((point) => ({ ...point })),
          })),
        );
      },
      note: "Holds one vector drawing per frame on the layer and renders the requested frame in CPU; it is not a raster cel engine.",
    };
  },

  /* viseme shape key vector editor (S532) */
  S532: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    if (!layer.paths.length) return noVector();
    const parts = tokens(opts.text);
    const viseme = (parts[0] ?? "A").toUpperCase();
    if (!VISEMES[viseme]) {
      return {
        summary: `“${viseme}” is not a stored viseme; choose one of ${Object.keys(VISEMES).join(", ")}.`,
        details: Object.entries(VISEMES).map(([name, value]) => ({
          label: name,
          value: `open ${Math.round(value.open * 100)}`,
        })),
        note: "Visemes are heuristic mouth shapes this editor stores as shape keys; there is no audio-driven lip-sync solver.",
      };
    }
    const frame = Math.max(0, Math.round(num(parts[1], 0)));
    const written = writeVisemeKeys(layer, viseme);
    const character = pickCharacter(project, opts.character);
    const shape = VISEMES[viseme]!;
    const mouthOpen = Math.round(clamp(shape.open * 180, 5, 95));
    const mouthWide = Math.round(clamp(50 + shape.wide * 100, 25, 85));
    const writeFace = (fresh: AnimProject) => {
      const hero = pickCharacter(fresh, opts.character);
      if (!hero) return;
      const rig = hero.rig;
      if (!rig) return;
      rig.face = { ...rig.face, mouthOpen, mouthWide };
      rig.mouthCues = [
        ...(rig.mouthCues ?? []).filter((cue) => cue.frame !== frame),
        { id: `cue_${frame}_${viseme}`, frame, shape: viseme as never, text: "" } as never,
      ];
    };
    if (character?.rig) writeFace(project);
    const render = renderLayerFrame(layer, 0, FRAME);
    return {
      summary: `Stored ${written} viseme shape key(s) on “${layer.name}”, “${viseme}” at full weight${character?.rig ? `; ${character.name} mouth ${mouthOpen}/${mouthWide}, cue at frame ${frame}` : ""}.`,
      details: [
        { label: "Keys", value: String(written) },
        { label: "Active", value: viseme },
        { label: "Mouth", value: `${mouthOpen} open · ${mouthWide} wide` },
        { label: "Ink", value: `${render.coverage} px` },
      ],
      files: png(`S532-viseme-${viseme}.png`, render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        if (found) writeVisemeKeys(found.layer, viseme);
        writeFace(fresh);
      },
      note: "Mouth shapes are proportional heuristics stored as vector shape keys and written to the mouth controls; there is no phoneme model or audio analysis here.",
    };
  },

  /* viseme vector editor (S619) */
  S619: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    if (!layer.paths.length) return noVector();
    const parts = tokens(opts.text);
    const viseme = (parts[0] ?? "O").toUpperCase();
    if (!VISEMES[viseme]) {
      return {
        summary: `“${viseme}” is not a stored viseme; choose one of ${Object.keys(VISEMES).join(", ")}.`,
        details: [],
        note: "Visemes are heuristic mouth shapes this editor stores as shape keys; nothing was written.",
      };
    }
    const written = writeVisemeKeys(layer, viseme);
    const before = layer.paths[0];
    const after = layerShapesAt(layer, 0)[0];
    const shift = before && after ? meanShift([before], [after]) : 0;
    const render = renderLayerFrame(layer, 0, FRAME);
    return {
      summary: `Viseme vector editor blended “${viseme}” onto “${layer.name}”: ${written} keys, ${round(shift)}% anchor shift, ${render.coverage} px of ink.`,
      details: [
        { label: "Keys", value: String(written) },
        { label: "Blend", value: `${Math.round(shift > 0 ? 100 : 0)}%` },
        { label: "Shift", value: `${round(shift)}%` },
        { label: "Ink", value: `${render.coverage} px` },
      ],
      files: png(`S619-viseme-${viseme}.png`, render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        if (found) writeVisemeKeys(found.layer, viseme);
      },
      note: "Blends a stored viseme shape key onto the mouth path and draws the result; the rig's mouth controls are left to S532, and there is no audio solver.",
    };
  },

  /* S638 — spatial deformation cage */
  S638: deformRow("S638", {
    slug: "cage",
    label: "Deformation cage (3×3)",
    defaultAmount: 30,
    specs: (amount) => [
      { kind: "cage", lattice: { cols: 3, rows: 3, offsets: latticeOffsets(3, 3, amount) } },
    ],
    note: LATTICE_NOTE,
  }),

  /* S639 — bend, twist and stretch */
  S639: deformRow("S639", {
    slug: "bend-twist-stretch",
    label: "Bend + twist + stretch",
    defaultAmount: 25,
    specs: (amount) => [
      { kind: "bend", amount },
      { kind: "twist", amount: amount / 2 },
      { kind: "stretch", amount: amount / 2 },
    ],
    note: "Runs three stored deformers over the layer's vector anchors; there is no volumetric mesh behind the bend, twist or stretch.",
  }),

  /* S652 — lattice builder */
  S652: deformRow("S652", {
    slug: "lattice-builder",
    label: "Lattice builder (4×3)",
    defaultAmount: 35,
    specs: (amount) => [
      { kind: "lattice", lattice: { cols: 4, rows: 3, offsets: latticeOffsets(4, 3, amount) } },
    ],
    note: LATTICE_NOTE,
  }),

  /* S653 — deformer suite */
  S653: deformRow("S653", {
    slug: "deformer-suite",
    label: "Deformer suite",
    defaultAmount: 22,
    specs: (amount) => [
      { kind: "bend", amount },
      { kind: "twist", amount: amount / 2 },
      { kind: "stretch", amount: amount / 3 },
      { kind: "taper", amount: amount / 2 },
      { kind: "flare", amount: amount / 3 },
    ],
    note: "Stacks five stored deformers on the layer's vector geometry; each one is evaluated when the canvas draws, and none edits the drawing.",
  }),

  /* S668 — cage sculptor */
  S668: deformRow("S668", {
    slug: "cage-sculpt",
    label: "Sculpted deformation cage",
    defaultAmount: 40,
    specs: (amount) => [{ kind: "cage", lattice: sculptLattice(3, 3, amount) }],
    note: "Sculpts one control point of the stored 3×3 cage and re-evaluates it over the vector anchors; the drawing itself is not rewritten.",
  }),

  /* S669 — bend and twist */
  S669: deformRow("S669", {
    slug: "bend-twist",
    label: "Bend + twist",
    defaultAmount: 30,
    specs: (amount) => [
      { kind: "bend", amount },
      { kind: "twist", amount: amount / 2 },
    ],
    note: "Two stored vector deformers evaluated at draw time; no 3D mesh is bent or twisted.",
  }),

  /* S682 — mesh warp core */
  S682: deformRow("S682", {
    slug: "warp",
    label: "Wave warp",
    defaultAmount: 25,
    specs: (amount) => [{ kind: "warp", amount }],
    note: "Waves the layer's vector anchors with a stored deformer; “mesh warp” is the product name, and the geometry deformed is 2D vector paths.",
  }),

  /* S683 — stretch and taper */
  S683: deformRow("S683", {
    slug: "stretch-taper",
    label: "Stretch + taper",
    defaultAmount: 28,
    specs: (amount) => [
      { kind: "stretch", amount },
      { kind: "taper", amount },
    ],
    note: "Scales and tapers the layer's vector anchors through the stored deformer stack; the underlying drawing stays editable.",
  }),

  /* S696 — free-form deformation */
  S696: deformRow("S696", {
    slug: "ffd",
    label: "Free-form lattice (3×3, smooth)",
    defaultAmount: 32,
    specs: (amount) => [
      { kind: "ffd", lattice: { cols: 3, rows: 3, offsets: latticeOffsets(3, 3, amount) } },
    ],
    note: LATTICE_NOTE,
  }),

  /* S697 — taper and flare */
  S697: deformRow("S697", {
    slug: "taper-flare",
    label: "Taper + flare",
    defaultAmount: 30,
    specs: (amount) => [
      { kind: "taper", amount },
      { kind: "flare", amount },
    ],
    note: "Tapers and flares the layer's vector anchors through stored deformers; no surface mesh is involved.",
  }),

  /* S702 — line inbetweening core */
  S702: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    const pair = pairOf(layer);
    if (!pair) {
      return {
        summary: `“${layer.name}” has ${layer.paths.length} vector drawing(s); line inbetweening needs two.`,
        details: [{ label: "Paths", value: String(layer.paths.length) }],
        note: INBETWEEN_NOTE,
      };
    }
    const count = Math.max(2, Math.round(num(tokens(opts.text)[0], 5)));
    const start = Math.max(0, Math.round(num(tokens(opts.text)[1], 0)));
    const frames: Array<{ frame: number; coverage: number }> = [];
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const blended = blendShapes(pair[0], pair[1], t, `skb_${pair[0].id}`);
      setVecFrame(layer, start + i, [blended]);
      frames.push({
        frame: start + i,
        coverage: renderLayerFrame(layer, start + i, FRAME).coverage,
      });
    }
    const render = renderLayerFrame(layer, start + Math.max(0, Math.floor((count - 1) / 2)), FRAME);
    return {
      summary: `Built ${count} inbetween line drawing(s) from ${start} on “${layer.name}”; ${pair[0].points.length} anchors matched per stroke.`,
      details: [
        { label: "Frames", value: frames.map((entry) => `f${entry.frame}`).join(", ") },
        { label: "Ink", value: frames.map((entry) => `${entry.coverage}px`).join(" · ") },
      ],
      files: png("S702-line-inbetweens.png", render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        const freshPair = found ? pairOf(found.layer) : null;
        if (!found || !freshPair) return;
        for (let i = 0; i < count; i += 1) {
          const t = i / (count - 1);
          setVecFrame(found.layer, start + i, [
            blendShapes(freshPair[0], freshPair[1], t, `skb_${freshPair[0].id}`),
          ]);
        }
      },
      note: "Resamples both strokes to a common anchor count and stores each inbetween as its own vector frame; raster cels are not traced.",
    };
  },

  /* S710 — deformation grid sculptor */
  S710: deformRow("S710", {
    slug: "grid-sculpt",
    label: "Sculpted deformation grid (4×4)",
    defaultAmount: 36,
    specs: (amount) => [{ kind: "grid", lattice: sculptLattice(4, 4, amount) }],
    note: "Sculpts a control point of the stored 4×4 grid and re-evaluates it over the layer's vector anchors; nothing is baked into the drawing.",
  }),

  /* S711 — volumetric deformer */
  S711: deformRow("S711", {
    slug: "inflate",
    label: "Volume inflate",
    defaultAmount: 35,
    specs: (amount) => [{ kind: "inflate", amount }],
    note: "Pushes the vector anchors outward from the drawing's centre by a stored inflate amount — a 2D volume proxy, not a 3D volumetric mesh solver.",
  }),

  /* S716 — vector canvas brush */
  S716: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    const points = Math.max(6, Math.round(num(tokens(opts.text)[0], 24)));
    const curvePoints = layer.paths.flatMap((shape) => shape.points);
    const bounds = {
      x0: curvePoints.length ? Math.min(...curvePoints.map((p) => p.x)) : 20,
      x1: curvePoints.length ? Math.max(...curvePoints.map((p) => p.x)) : 80,
      y0: curvePoints.length ? Math.min(...curvePoints.map((p) => p.y)) : 20,
      y1: curvePoints.length ? Math.max(...curvePoints.map((p) => p.y)) : 80,
    };
    const from = { x: bounds.x0, y: bounds.y1 };
    const to = { x: bounds.x1, y: bounds.y0 };
    const c1 = { x: bounds.x0 + (bounds.x1 - bounds.x0) * 0.2, y: bounds.y0 };
    const c2 = { x: bounds.x0 + (bounds.x1 - bounds.x0) * 0.8, y: bounds.y1 };
    const stroke = Array.from({ length: points }, (_, index) => {
      const t = index / (points - 1);
      const u = 1 - t;
      const x = u * u * u * from.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * to.x;
      const y = u * u * u * from.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * to.y;
      return { id: `brush_${index}`, x, y, pressure: round(1 - t * 0.75, 3) };
    });
    const path: VecShape = {
      id: "vec_brush_stroke",
      kind: "freeform",
      points: stroke,
      closed: false,
      color: layer.color || "#e0b060",
      strokeWidth: 6,
      filled: false,
    };
    layer.paths = [...layer.paths.filter((shape) => shape.id !== path.id), path];
    const render = renderLayerFrame(layer, 0, FRAME);
    const lengths = stroke
      .slice(1)
      .map((point, index) => Math.hypot(point.x - stroke[index]!.x, point.y - stroke[index]!.y));
    return {
      summary: `Vector brush drew a ${points}-anchor stroke on “${layer.name}” (${round(
        lengths.reduce((a, b) => a + b, 0),
        1,
      )}% long, pressure 1 → 0.25).`,
      details: [
        { label: "Anchors", value: String(points) },
        { label: "Paths", value: String(layer.paths.length) },
        { label: "Pressure", value: "1.00 → 0.25" },
        { label: "Ink", value: `${render.coverage} px` },
      ],
      files: png("S716-brush-stroke.png", render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        if (!found) return;
        found.layer.paths = [
          ...found.layer.paths.filter((shape) => shape.id !== path.id),
          { ...path, points: stroke.map((point) => ({ ...point })) },
        ];
      },
      note: "Writes real vector stroke geometry with per-anchor pressure into the layer; cels are not painted, and there is no raster brush engine here.",
    };
  },

  /* S724 — lattice deformer core */
  S724: deformRow("S724", {
    slug: "lattice-5x4",
    label: "Lattice deformer (5×4)",
    defaultAmount: 28,
    specs: (amount) => [
      { kind: "lattice", lattice: { cols: 5, rows: 4, offsets: latticeOffsets(5, 4, amount) } },
    ],
    note: LATTICE_NOTE,
  }),

  /* S725 — twist deformer */
  S725: deformRow("S725", {
    slug: "twist",
    label: "Twist",
    defaultAmount: 45,
    specs: (amount) => [{ kind: "twist", amount }],
    note: "Rotates the layer's vector anchors around the drawing centre with a stored twist angle; no 3D mesh is twisted.",
  }),

  /* S730 — stroke inbetweening */
  S730: (project, opts) => {
    const target = pickTarget(project);
    if (!target) return noVector();
    const { layer } = target;
    const pair = pairOf(layer);
    if (!pair) {
      return {
        summary: `“${layer.name}” has ${layer.paths.length} vector drawing(s); stroke inbetweening needs two.`,
        details: [{ label: "Paths", value: String(layer.paths.length) }],
        note: INBETWEEN_NOTE,
      };
    }
    const parts = tokens(opts.text);
    const t = clamp(num(parts[0], 0.5), 0, 1);
    const frame = Math.max(0, Math.round(num(parts[1], 0)));
    const blended = blendShapes(pair[0], pair[1], t, `skb_${pair[0].id}`);
    const pressure = pair[0].points.map((point, index) => {
      const other = pair[1].points[index]?.pressure ?? 1;
      return round((point.pressure ?? 1) + (other - (point.pressure ?? 1)) * t, 3);
    });
    const withPressure: VecShape = {
      ...blended,
      points: blended.points.map((point, index) => ({ ...point, pressure: pressure[index] ?? 1 })),
      strokeWidth: round(pair[0].strokeWidth + (pair[1].strokeWidth - pair[0].strokeWidth) * t, 2),
    };
    setVecFrame(layer, frame, [withPressure]);
    const render = renderLayerFrame(layer, frame, FRAME);
    return {
      summary: `Stroke inbetween at ${Math.round(t * 100)}% stored on frame ${frame} of “${layer.name}”: ${withPressure.points.length} anchors, width ${withPressure.strokeWidth}.`,
      details: [
        { label: "Blend", value: `${Math.round(t * 100)}%` },
        { label: "Frame", value: String(frame) },
        { label: "Anchors", value: String(withPressure.points.length) },
        { label: "Ink", value: `${render.coverage} px` },
      ],
      files: png(`S730-stroke-${frame}.png`, render.url),
      apply: (fresh) => {
        const found = findTarget(fresh, layer.id);
        const freshPair = found ? pairOf(found.layer) : null;
        if (!found || !freshPair) return;
        const result = blendShapes(freshPair[0], freshPair[1], t, `skb_${freshPair[0].id}`);
        setVecFrame(found.layer, frame, [
          {
            ...result,
            strokeWidth: round(
              freshPair[0].strokeWidth + (freshPair[1].strokeWidth - freshPair[0].strokeWidth) * t,
              2,
            ),
          },
        ]);
      },
      note: "Blends stroke position, pressure and width between the two drawings and stores the inbetween as a vector frame; raster strokes are not traced.",
    };
  },

  /* S738 — mesh warp engine */
  S738: deformRow("S738", {
    slug: "grid-warp",
    label: "Grid warp (4×4)",
    defaultAmount: 26,
    specs: (amount) => [
      { kind: "grid", lattice: { cols: 4, rows: 4, offsets: latticeOffsets(4, 4, amount) } },
    ],
    note: "Warps the layer's vector anchors through a stored 4×4 grid; “mesh warp” names the tool, and the geometry is 2D vector paths.",
  }),

  /* S739 — stretch and taper (batch-3 repeat) */
  S739: deformRow("S739", {
    slug: "stretch-taper",
    label: "Stretch + taper",
    defaultAmount: 26,
    specs: (amount) => [
      { kind: "stretch", amount },
      { kind: "taper", amount },
    ],
    note: "Scales and tapers the layer's vector anchors through the same stored deformer stack as S683; the drawing stays editable.",
  }),
};

export const SHAPE_ROW_IDS: string[] = Object.keys(ROWS);

export function hasShapeRow(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(ROWS, id);
}

export function runShapeRow(
  id: string,
  project: AnimProject,
  opts: ShapeRowOptions = {},
): ShapeRowResult | null {
  const handler = ROWS[id];
  if (!handler) return null;
  return handler(project, opts);
}

export const SHAPE_HANDLERS: Record<string, Handler> = ROWS;
