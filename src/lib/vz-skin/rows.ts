/**
 * Group D — one handler for each of the 40 deformer / vertex-weight rows.
 *
 * Every row works on stored project data: a real 3D mesh in `project.models3d`
 * and the open character's rig. A row refuses (no Apply) when the project has no
 * mesh or no rig instead of inventing a result. The skinning maths live in
 * `./engine`; this module only decides what each catalogue title does.
 */
import type { AnimProject, CharacterRigState, RigBone } from "../animation-studio/types";
import type { Model3DObject } from "../animation-studio/model3d";
import type { Stage1Result } from "../vz-stage1/run";
import {
  addFaceBones,
  addFingerBones,
  addObject,
  addToeBones,
  balanceColumns,
  bindMesh,
  booleanMesh,
  correctFlips,
  ensureBound,
  extrudeBoundary,
  faceDeform,
  insetFaces,
  limitInfluences,
  meshDiagonal,
  muscleDeform,
  nearestBone,
  normalizeWeights,
  paintWeight,
  pickObject,
  projectReference,
  pruneWeights,
  rigOfCharacter,
  sceneOf,
  selectComponents,
  setInfluence,
  skeletonMesh,
  skinReport,
  smoothWeights,
  transformSelection,
} from "./engine";

interface Info {
  summary: string;
  details: Array<{ label: string; value: string }>;
  note?: string | undefined;
}

interface Outcome {
  info: Info;
  ok: boolean;
}

interface SkinContext {
  object: Model3DObject;
  rig: CharacterRigState;
  characterId: string;
  text: string | undefined;
}

const clone = (project: AnimProject): AnimProject =>
  JSON.parse(JSON.stringify(project)) as AnimProject;

const num = (text: string | undefined, key: string, fallback: number) => {
  const match = new RegExp(`${key}\\s*[:=]?\\s*(-?\\d+(?:\\.\\d+)?)`, "i").exec(text ?? "");
  const value = match ? Number(match[1]) : NaN;
  return Number.isFinite(value) ? value : fallback;
};

const tokens = (text?: string) => (text ?? "").trim().split(/[\s,;]+/).filter(Boolean);

const round = (n: number, digits = 3) => Number(n.toFixed(digits));

const boneNamed = (rig: CharacterRigState, token: string | undefined): RigBone | null => {
  if (!token) return null;
  const wanted = token.toLowerCase();
  return (
    rig.bones.find((bone) => bone.id.toLowerCase() === wanted) ??
    rig.bones.find((bone) => bone.name.toLowerCase() === wanted) ??
    rig.bones.find((bone) => bone.name.toLowerCase().includes(wanted)) ??
    null
  );
};

const meshIn = (project: AnimProject, text?: string): Model3DObject | null => {
  const name = /object\s*[:=]?\s*"?([\w .()-]+?)"?(?:\s+[a-z]+\s*[:=]|$)/im.exec(text ?? "");
  return pickObject(project, name ? name[1]!.trim() : undefined);
};

const posedRig = (rig: CharacterRigState, boneId: string | null, delta: number): CharacterRigState => {
  const next = JSON.parse(JSON.stringify(rig)) as CharacterRigState;
  const bone = boneId ? next.bones.find((entry) => entry.id === boneId) : next.bones[next.bones.length - 1];
  if (bone) bone.rotation = round(bone.rotation + delta, 3);
  return next;
};

/** Mesh-only precondition: editing rows do not need a rig. */
function withMesh(project: AnimProject, text: string | undefined, run: (ctx: { object: Model3DObject; text: string | undefined }) => Info): Outcome {
  const object = meshIn(project, text);
  if (!object) {
    return {
      ok: false,
      info: {
        summary: "This project has no 3D mesh object yet: run “3D Shape Builder” in the modelling workspace first.",
        details: [{ label: "Meshes", value: "0" }],
      },
    };
  }
  return { ok: true, info: run({ object, text }) };
}

/** Shared precondition: a mesh, a rig and (unless the row is a generator) a binding. */
function withSkin(project: AnimProject, text: string | undefined, run: (ctx: SkinContext) => Info): Outcome {
  const object = meshIn(project, text);
  if (!object) {
    return {
      ok: false,
      info: {
        summary: "This project has no 3D mesh object yet: run “3D Shape Builder” in the modelling workspace first.",
        details: [{ label: "Meshes", value: "0" }],
        note: "Rows in this family deform a real mesh; none is created behind your back.",
      },
    };
  }
  const wanted = /character\s*[:=]?\s*"?([\w .-]+?)"?(?:\s|$)/im.exec(text ?? "")?.[1]?.trim();
  if (wanted) {
    const named = (project.characters ?? []).find((entry) => entry.id === wanted || entry.name === wanted);
    if (!named) {
      return {
        ok: false,
        info: {
          summary: `No character named “${wanted}” in this project.`,
          details: [{ label: "Characters", value: String((project.characters ?? []).length) }],
        },
      };
    }
  }
  if ((project.characters ?? []).length === 0) {
    return {
      ok: false,
      info: {
        summary: "This project has no characters yet: create a character and rig it before binding skin weights.",
        details: [{ label: "Characters", value: "0" }],
      },
    };
  }
  const rigged = rigOfCharacter(project, wanted);
  if (!rigged) {
    return {
      ok: false,
      info: {
        summary: "This project has no rigged character yet: add bones in the rig tools before binding skin weights.",
        details: [{ label: "Bones", value: "0" }],
        note: "Skin weights need a character rig; no placeholder skeleton is generated.",
      },
    };
  }
  return { ok: true, info: run({ object, rig: rigged.rig, characterId: rigged.characterId, text }) };
}

/** Wraps an outcome in the preview/apply contract every stage-1 row uses. */
function tool(project: AnimProject, run: (p: AnimProject) => Outcome): Stage1Result {
  const preview = run(clone(project));
  const result: Stage1Result = { summary: preview.info.summary, details: preview.info.details };
  if (preview.info.note) result.note = preview.info.note;
  if (preview.ok) {
    result.apply = (fresh: AnimProject) => {
      run(fresh);
    };
  }
  return result;
}

const bind = (ctx: SkinContext) =>
  ensureBound(ctx.object, ctx.rig, ctx.characterId, { maxInfluences: 4, radius: meshDiagonal(ctx.object.positions) * 0.4 });

const paintBrush = (ctx: SkinContext, text: string | undefined) => {
  const values = tokens(text).map((token) => Number(token)).filter((value) => Number.isFinite(value));
  const diagonal = meshDiagonal(ctx.object.positions);
  const centre = ctx.object.positions[0] ?? { x: 0, y: 0, z: 0 };
  return {
    boneId: boneNamed(ctx.rig, tokens(text)[0])?.id ?? nearestBone(ctx.object, ctx.rig)?.id,
    x: values[0] ?? centre.x,
    y: values[1] ?? centre.y,
    z: values[2] ?? centre.z,
    radius: values[3] ?? diagonal * 0.25,
    strength: values[4] ?? 0.6,
  };
};

const weightDetails = (object: Model3DObject): Array<{ label: string; value: string }> => {
  const entries = object.skin?.influences ?? [];
  const counts = entries.map((entry) => entry.length);
  return [
    { label: "Vertices", value: String(entries.length) },
    { label: "Weighted", value: String(counts.filter((count) => count > 0).length) },
    { label: "Mean influences", value: round(counts.length ? counts.reduce((sum, count) => sum + count, 0) / counts.length : 0, 2).toString() },
    { label: "Max influences", value: String(counts.length ? Math.max(...counts) : 0) },
  ];
};

const posePair = (rig: CharacterRigState) => {
  const last = rig.bones[rig.bones.length - 1];
  const mid = rig.bones[Math.floor(rig.bones.length / 2)] ?? last;
  return [last, mid].filter((bone): bone is RigBone => Boolean(bone));
};

/* ── rows ─────────────────────────────────────────────────────────────── */

function s002(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      const report = bind(ctx);
      return {
        summary: `Bound “${report.object}” to ${report.bones} bone(s) of ${report.characterId}: ${report.weighted}/${report.vertices} vertices carry ${report.influences} weighted influences (max ${report.maxInfluences} per vertex).`,
        details: [
          { label: "Mesh", value: report.object },
          { label: "Bones", value: String(report.bones) },
          ...weightDetails(ctx.object),
        ],
        note: "Weights are full 3D vertex weights; the rig bones themselves stay planar (x, y and rotation), which is what this 2D rig model stores.",
      };
    }),
  );
}

function s009(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const brush = paintBrush(ctx, text);
      const painted = paintWeight(ctx.object, brush, "add", brush.boneId);
      return {
        summary: `Painted ${painted.painted} vertex weight(s) toward “${brush.boneId ?? painted.bone}” in a ${round(brush.radius, 2)}u brush.`,
        details: [{ label: "Bone", value: painted.bone }, { label: "Painted", value: String(painted.painted) }, ...weightDetails(ctx.object)],
      };
    }),
  );
}

function s010(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      const radius = num(text, "radius", meshDiagonal(ctx.object.positions) * 0.4);
      const report = bindMesh(ctx.object, ctx.rig, ctx.characterId, { maxInfluences: 4, radius });
      return {
        summary: `Auto-weighted “${report.object}”: ${report.vertices} vertices against ${report.bones} bones, ${report.influences} influences (mean ${round(report.meanInfluences, 2)}).`,
        details: [
          { label: "Radius", value: `${round(report.radius, 2)}u` },
          ...weightDetails(ctx.object),
        ],
        note: "Deterministic distance-to-bone weighting, not a neural model; the row's “Neural” wording is the product name, not a claim.",
      };
    }),
  );
}

function s011(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const values = tokens(text);
      const vertex = Math.max(0, Math.round(Number(values[0]) || 0));
      const bone = boneNamed(ctx.rig, values[1]) ?? nearestBone(ctx.object, ctx.rig) ?? ctx.rig.bones[ctx.rig.bones.length - 1]!;
      const weight = Math.min(1, Math.max(0, Number(values[2]) || 1));
      setInfluence(ctx.object, vertex, bone.id, weight);
      return {
        summary: `Vertex ${vertex} on “${ctx.object.name}” set to ${round(weight, 3)} on “${bone.name}”; the row now holds ${ctx.object.skin!.influences[vertex]!.length} influence(s).`,
        details: [
          { label: "Vertex", value: String(vertex) },
          { label: "Bone", value: bone.name },
          { label: "Stored weight", value: String(round(ctx.object.skin!.influences[vertex]![0]?.weight ?? 0, 3)) },
        ],
      };
    }),
  );
}

function posePreview(project: AnimProject, text: string | undefined, delta: number, what: string): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const target = boneNamed(ctx.rig, tokens(text)[0]) ?? nearestBone(ctx.object, ctx.rig) ?? ctx.rig.bones[ctx.rig.bones.length - 1]!;
      const posed = posedRig(ctx.rig, target.id, delta);
      const report = skinReport(ctx.object, posed);
      return {
        summary: `${what}: rotating “${target.name}” by ${delta}° moved ${report.moved}/${report.vertices} vertices (max ${round(report.maxDisplacement, 3)}u).`,
        details: [
          { label: "Bone", value: target.name },
          { label: "Rotation", value: `${delta}°` },
          { label: "Moved", value: `${report.moved}/${report.vertices}` },
          { label: "Max displacement", value: `${round(report.maxDisplacement, 3)}u` },
          { label: "Edge stretch / squash", value: `${round(report.maxStretch * 100, 2)}% / ${round(report.maxCompression * 100, 2)}%` },
        ],
        note: "The mesh stays at its bind geometry; the viewport evaluates the posed skin, so no deformation is baked twice.",
      };
    }),
  );
}

const s014 = (project: AnimProject, text: string | undefined) => posePreview(project, text, num(text, "angle", 35), "Deformation preview");
const s268 = (project: AnimProject, text: string | undefined) => posePreview(project, text, num(text, "angle", 20), "Rig deformation preview");
const s516 = (project: AnimProject, text: string | undefined) => posePreview(project, text, num(text, "angle", 45), "Surface deformation preview");
const s603 = (project: AnimProject, text: string | undefined) => posePreview(project, text, num(text, "angle", 30), "Mesh deformation preview");

function muscle(project: AnimProject, text: string | undefined, what: string): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const amount = num(text, "amount", num(text, "strength", 35));
      const radius = num(text, "radius", meshDiagonal(ctx.object.positions) * 0.3);
      const report = muscleDeform(ctx.object, ctx.rig, tokens(text)[0], amount, radius);
      const change = report.volumeBefore > 1e-9 ? (report.volumeAfter / report.volumeBefore - 1) * 100 : 0;
      return {
        summary: `${what}: ${report.affected} vertices bulged around “${report.bone}”, max ${round(report.maxDisplacement, 3)}u, volume ${round(report.volumeBefore, 3)} → ${round(report.volumeAfter, 3)} (${round(change, 2)}%).`,
        details: [
          { label: "Bone", value: report.bone },
          { label: "Affected vertices", value: String(report.affected) },
          { label: "Max displacement", value: `${round(report.maxDisplacement, 3)}u` },
          { label: "Volume change", value: `${round(change, 2)}%` },
        ],
        note: "Bone-length squash with a volume-compensating lateral bulge on real vertices; no muscle solver or soft-tissue simulation runs.",
      };
    }),
  );
}

const s252 = (project: AnimProject, text: string | undefined) => muscle(project, text, "Muscle squash");
const s503 = (project: AnimProject, text: string | undefined) => muscle(project, text, "Volumetric muscle deformer");
const s305 = (project: AnimProject, text: string | undefined) => muscle(project, text, "Muscle deformation");

function s590(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const amount = num(text, "amount", 25);
      const radius = num(text, "radius", meshDiagonal(ctx.object.positions) * 0.22);
      let affected = 0;
      let max = 0;
      let bones = 0;
      for (const bone of ctx.rig.bones.slice(0, 8)) {
        const report = muscleDeform(ctx.object, ctx.rig, bone.id, amount, radius);
        affected += report.affected;
        max = Math.max(max, report.maxDisplacement);
        bones += 1;
      }
      return {
        summary: `Muscle deformation suite: ${bones} bone region(s) bulged, ${affected} vertex hits, max ${round(max, 3)}u.`,
        details: [
          { label: "Regions", value: String(bones) },
          { label: "Vertex hits", value: String(affected) },
          { label: "Max displacement", value: `${round(max, 3)}u` },
        ],
        note: "Sequential volume-preserving bulges on the mesh; there is no anatomical muscle model.",
      };
    }),
  );
}

const smoothRow = (iterations: number, factor: number) => (project: AnimProject, text: string | undefined) =>
  tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const passes = Math.max(1, Math.round(num(text, "iterations", iterations)));
      const changed = smoothWeights(ctx.object, passes, factor);
      return {
        summary: `Smoothed weights on “${ctx.object.name}” over ${changed} Laplacian pass(es); ${(ctx.object.skin!.influences.filter((entry) => entry.length > 0)).length} vertices remain weighted.`,
        details: [...weightDetails(ctx.object), { label: "Passes", value: String(passes) }],
      };
    }),
  );

const s253 = smoothRow(2, 0.5);
const s505 = smoothRow(3, 0.6);
const s592 = smoothRow(2, 0.7);

function s271(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      const radius = num(text, "radius", meshDiagonal(ctx.object.positions) * 0.3);
      const falloff = num(text, "falloff", 3);
      const report = bindMesh(ctx.object, ctx.rig, ctx.characterId, { maxInfluences: 2, radius, falloff });
      return {
        summary: `Synthesised joint bindings for “${report.object}”: ${report.bones} bones, ${report.weighted} weighted vertices, mean ${round(report.meanInfluences, 2)} influences.`,
        details: [{ label: "Radius", value: `${round(report.radius, 2)}u` }, ...weightDetails(ctx.object)],
        note: "Deterministic segment-distance bindings; “sub-atomic” is the product name, not a physics claim.",
      };
    }),
  );
}

function s556(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      const report = bindMesh(ctx.object, ctx.rig, ctx.characterId, {
        maxInfluences: 3,
        radius: num(text, "radius", meshDiagonal(ctx.object.positions) * 0.35),
      });
      return {
        summary: `Joint binding system bound “${report.object}” to ${report.bones} bones with ${report.influences} influences across ${report.vertices} vertices.`,
        details: weightDetails(ctx.object),
      };
    }),
  );
}

function s273(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const target = boneNamed(ctx.rig, tokens(text)[0]) ?? nearestBone(ctx.object, ctx.rig) ?? ctx.rig.bones[ctx.rig.bones.length - 1]!;
      const posed = posedRig(ctx.rig, target.id, num(text, "angle", 30));
      const report = skinReport(ctx.object, posed);
      return {
        summary: `Skin tension after ${num(text, "angle", 30)}° on “${target.name}”: max stretch ${round(report.maxStretch * 100, 2)}%, max compression ${round(report.maxCompression * 100, 2)}%, ${report.moved} vertices moved.`,
        details: [
          { label: "Bone", value: target.name },
          { label: "Max stretch", value: `${round(report.maxStretch * 100, 2)}%` },
          { label: "Max compression", value: `${round(report.maxCompression * 100, 2)}%` },
          { label: "Max displacement", value: `${round(report.maxDisplacement, 3)}u` },
        ],
        note: "Tension is measured from real skinned edge lengths, not from an elasticity solver.",
      };
    }),
  );
}

const s558 = s273;

function s275(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const brush = paintBrush(ctx, text);
      const bones = ctx.rig.bones
        .slice(-3)
        .reverse();
      let painted = 0;
      const rows: Array<{ label: string; value: string }> = [];
      for (const bone of bones) {
        const run = paintWeight(ctx.object, brush, "add", bone.id);
        painted += run.painted;
        rows.push({ label: bone.name, value: `${run.painted} vertex(s)` });
      }
      return {
        summary: `Weight brush array painted ${bones.length} bone column(s) in one pass, ${painted} vertex touches total.`,
        details: [...rows, ...weightDetails(ctx.object)],
      };
    }),
  );
}

function s560(project: AnimProject, text: string | undefined): Stage1Result {
  return s275(project, text);
}

function s501(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      const report = bindMesh(ctx.object, ctx.rig, ctx.characterId, {
        maxInfluences: 4,
        radius: num(text, "radius", meshDiagonal(ctx.object.positions) * 0.4),
      });
      const cells = report.vertices * report.bones;
      const density = cells > 0 ? report.influences / cells : 0;
      return {
        summary: `Binding matrix for “${report.object}”: ${report.vertices}×${report.bones} cells, ${report.influences} non-zero (${round(density * 100, 2)}% dense).`,
        details: [
          { label: "Cells", value: String(cells) },
          { label: "Non-zero", value: String(report.influences) },
          { label: "Density", value: `${round(density * 100, 2)}%` },
        ],
        note: "The matrix is stored per mesh vertex; “Sub-Planckian” is the product name, not a physical claim.",
      };
    }),
  );
}

function s549(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const values = tokens(text);
      const vertex = Math.max(0, Math.round(Number(values[0]) || 0));
      const bone = boneNamed(ctx.rig, values[1]) ?? nearestBone(ctx.object, ctx.rig) ?? ctx.rig.bones[ctx.rig.bones.length - 1]!;
      const weight = Math.min(1, Math.max(0, Number(values[2]) || 0.75));
      const table = ctx.object.skin!.influences;
      setInfluence(ctx.object, vertex, bone.id, weight);
      return {
        summary: `Influence matrix row ${vertex} updated: “${bone.name}” = ${round(weight, 3)} (row renormalised to ${table[vertex]!.length} influence(s)).`,
        details: [
          { label: "Vertex", value: String(vertex) },
          { label: "Bone", value: bone.name },
          { label: "Row", value: table[vertex]!.map((influence) => `${influence.boneId}:${influence.weight}`).join(", ") },
        ],
      };
    }),
  );
}

function s522(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const changed = normalizeWeights(ctx.object);
      return {
        summary: `Normalised ${changed} vertex row(s) on “${ctx.object.name}” to sum 1.`,
        details: weightDetails(ctx.object),
      };
    }),
  );
}

function s609(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const changed = balanceColumns(ctx.object, ctx.rig);
      return {
        summary: `Balanced ${changed} vertex row(s) across ${ctx.object.skin!.boneIds.length} bone column(s) on “${ctx.object.name}”.`,
        details: weightDetails(ctx.object),
      };
    }),
  );
}

function s580(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const posed = posedRig(ctx.rig, null, num(text, "angle", 80));
      const fixed = correctFlips(ctx.object, posed);
      return {
        summary: `Joint flip mitigation: ${fixed} flipped vertex weight row(s) reassigned to the neighbouring bone.`,
        details: [
          { label: "Pose", value: `${num(text, "angle", 80)}° on the last bone` },
          { label: "Rows corrected", value: String(fixed) },
          ...weightDetails(ctx.object),
        ],
        note: "Flips are detected from the sign change of a vertex against its two dominant bone axes; there is no mitigation mesh.",
      };
    }),
  );
}

function s581(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const pruned = pruneWeights(ctx.object, num(text, "threshold", 0.02));
      const limited = limitInfluences(ctx.object, num(text, "max", 4));
      return {
        summary: `Weight table cleaned on “${ctx.object.name}”: ${pruned} row(s) pruned, ${limited} row(s) limited to ${num(text, "max", 4)} influences.`,
        details: [...weightDetails(ctx.object), { label: "Rows", value: String(ctx.object.skin!.influences.length) }],
      };
    }),
  );
}

function s588(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) => {
    const rigged = rigOfCharacter(p, /character\s*[:=]?\s*"?([\w .-]+?)"?(?:\s|$)/im.exec(text ?? "")?.[1]?.trim());
    if (!rigged) {
      return {
        ok: false,
        info: {
          summary: "This project has no rigged character yet: add bones before generating a skeleton mesh.",
          details: [{ label: "Bones", value: "0" }],
        },
      };
    }
    const object = skeletonMesh(rigged.rig, rigged.characterId);
    /* Regenerating replaces the previous generated skeleton instead of stacking. */
    const scene = sceneOf(p);
    scene.objects = scene.objects.filter((entry) => !entry.name.startsWith("Skeleton ("));
    addObject(p, object);
    return {
      ok: true,
      info: {
        summary: `Generated a skeleton mesh for ${rigged.name}: ${object.positions.length} vertices and ${Math.floor(object.indices.length / 3)} triangles over ${rigged.rig.bones.length} bones, weighted 1:1 to their bones.`,
        details: [
          { label: "Object", value: object.name },
          { label: "Vertices", value: String(object.positions.length) },
          { label: "Triangles", value: String(Math.floor(object.indices.length / 3)) },
        ],
        note: "Octahedral bone geometry generated from the real bone rest transforms; “Sub-Planckian” is the product name.",
      },
    };
  });
}

function attachBones(
  project: AnimProject,
  text: string | undefined,
  add: (rig: CharacterRigState) => RigBone[],
  what: string,
): Stage1Result {
  return tool(project, (p) => {
    const rigged = rigOfCharacter(p);
    if (!rigged) {
      return {
        ok: false,
        info: {
          summary: "This project has no rigged character yet: add bones before adding this chain.",
          details: [{ label: "Bones", value: "0" }],
        },
      };
    }
    const created = add(rigged.rig);
    const object = meshIn(p, text);
    if (!object) {
      return {
        ok: false,
        info: {
          summary: "This project has no 3D mesh object yet: run “3D Shape Builder” first.",
          details: [{ label: "Meshes", value: "0" }],
        },
      };
    }
    const report = bindMesh(object, rigged.rig, rigged.characterId, {
      maxInfluences: 3,
      radius: num(text, "radius", meshDiagonal(object.positions) * 0.3),
    });
    return {
      ok: true,
      info: {
        summary: `${what}: ${created.length} new bone(s) (${created.map((bone) => bone.name).join(", ") || "already present"}), mesh rebound to ${report.bones} bones over ${report.vertices} vertices.`,
        details: [
          { label: "New bones", value: String(created.length) },
          { label: "Bindings", value: String(report.influences) },
          ...weightDetails(object),
        ],
      },
    };
  });
}

const s520 = (project: AnimProject, text: string | undefined) =>
  attachBones(project, text, (rig) => addFingerBones(rig, "L"), "Finger joint sculptor");

const s607 = (project: AnimProject, text: string | undefined) =>
  attachBones(project, text, (rig) => addFingerBones(rig, "R"), "Finger joint rig");

const s528 = (project: AnimProject, text: string | undefined) =>
  attachBones(project, text, (rig) => [...addToeBones(rig, "L"), ...addToeBones(rig, "R")], "Toe rig and weight balancer");

const s615 = (project: AnimProject, text: string | undefined) =>
  attachBones(project, text, (rig) => [...addToeBones(rig, "L"), ...addToeBones(rig, "R")], "Toe weight balancer");

function facialRig(project: AnimProject, text: string | undefined, what: string, channel: "jaw" | "brow"): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      const created = addFaceBones(ctx.rig);
      const amount = Math.min(100, Math.max(0, num(text, "amount", Number(tokens(text)[0]) || 70)));
      if (channel === "jaw") ctx.rig.face.jaw = amount;
      else {
        ctx.rig.face.browL = amount;
        ctx.rig.face.browR = amount;
      }
      const report = bindMesh(ctx.object, ctx.rig, ctx.characterId, {
        maxInfluences: 3,
        radius: num(text, "radius", meshDiagonal(ctx.object.positions) * 0.3),
      });
      return {
        summary: `${what}: ${created.length} facial bone(s) (${created.map((bone) => bone.name).join(", ")}), mesh rebound to ${report.bones} bones over ${report.vertices} vertices.`,
        details: [
          { label: "New bones", value: String(created.length) },
          { label: "Face bone(s)", value: ctx.rig.bones.filter((bone) => /jaw|brow|cheek|eye/i.test(bone.name)).map((bone) => bone.name).join(", ") },
          { label: "Bindings", value: String(report.influences) },
        ],
      };
    }),
  );
}

const s529 = (project: AnimProject, text: string | undefined) =>
  facialRig(project, text, "Facial bone sculpting rig", "brow");

const s616 = (project: AnimProject, text: string | undefined) =>
  facialRig(project, text, "Facial bone sculpting tool", "jaw");

function faceRow(project: AnimProject, text: string | undefined, what: string, channel: "jaw" | "brow"): Stage1Result {
  return tool(project, (p) =>
    withSkin(p, text, (ctx) => {
      bind(ctx);
      const face = { ...(ctx.rig.face ?? { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 50, mouthWide: 50, jaw: 50 }) };
      const amount = Math.min(100, Math.max(0, num(text, "amount", Number(tokens(text)[0]) || 35)));
      if (channel === "jaw") face.jaw = amount;
      else {
        face.browL = amount;
        face.browR = amount;
      }
      const report = faceDeform(ctx.object, ctx.rig, face, num(text, "radius", meshDiagonal(ctx.object.positions) * 0.2));
      ctx.rig.face = face;
      return {
        summary: `${what}: ${report.affected} facial vertices deformed (max ${round(report.maxDisplacement, 3)}u) from the ${report.channels.join(" + ") || "neutral"} channel(s).`,
        details: [
          { label: "Bones", value: report.bones.join(", ") || "head" },
          { label: "Affected", value: String(report.affected) },
          { label: "Max displacement", value: `${round(report.maxDisplacement, 3)}u` },
        ],
        note: "Displacement follows the stored face controls around the head bone; it is a deform proxy, not muscle or wrinkle simulation.",
      };
    }),
  );
}

const s531 = (project: AnimProject, text: string | undefined) => faceRow(project, text, "Eyebrow deformation", "brow");
const s618 = (project: AnimProject, text: string | undefined) => faceRow(project, text, "Eyebrow deformation suite", "brow");

function s779(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withMesh(p, text, (ctx) => {
      const values = tokens(text);
      const hasMode = values[0] === "edge" || values[0] === "face" || values[0] === "vertex";
      const mode = (hasMode ? values[0] : "vertex") as "vertex" | "edge" | "face";
      const offset = hasMode ? 1 : 0;
      const start = Math.max(0, Math.round(Number(values[offset]) || 0));
      const count = Math.max(1, Math.round(Number(values[offset + 1]) || 3));
      const selected = selectComponents(
        ctx.object,
        mode,
        Array.from({ length: count }, (_, index) => start + index),
      );
      const moved = transformSelection(ctx.object, {
        x: num(text, "dx", 0.05),
        y: num(text, "dy", 0.05),
        z: num(text, "dz", 0),
      });
      return {
        summary: `Component mode ${mode}: selected ${selected.selected} of ${selected.vertices} vertices / ${selected.edges} edges / ${selected.faces} faces, moved ${moved} vertex/vertices.`,
        details: [
          { label: "Mode", value: mode },
          { label: "Selected", value: String(selected.selected) },
          { label: "Moved", value: String(moved) },
        ],
        note: "Selection is stored on the object (S779) and drives the transform; there is no box/lasso picking in the canvas.",
      };
    }),
  );
}

function s781(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withMesh(p, text, (ctx) => {
      const mode = (tokens(text)[0] ?? "inset").toLowerCase();
      if (mode === "extrude") {
        const report = extrudeBoundary(ctx.object, num(text, "amount", 0.25));
        return {
          summary: `Extruded the boundary of “${report.object}”: ${report.boundaryEdges} edge(s), ${report.trianglesBefore} → ${report.trianglesAfter} triangles.`,
          details: [
            { label: "Boundary edges", value: String(report.boundaryEdges) },
            { label: "New vertices", value: String(report.addedVertices) },
            { label: "Triangles", value: `${report.trianglesBefore} → ${report.trianglesAfter}` },
          ],
          note: "Extrudes the real boundary loop along its vertex normals; a closed surface is refused instead of invented.",
        };
      }
      const report = insetFaces(ctx.object, num(text, "amount", 0.3));
      return {
        summary: `Inset ${report.faces} face(s) on “${report.object}”: ${report.trianglesBefore} → ${report.trianglesAfter} triangles, +${report.addedFaces} faces.`,
        details: [
          { label: "Faces inset", value: String(report.faces) },
          { label: "Triangles", value: `${report.trianglesBefore} → ${report.trianglesAfter}` },
        ],
        note: "Each selected triangle gains an inner triangle and a three-quad ring; region selection on n-gons is not available.",
      };
    }),
  );
}

function s789(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) => {
    const scene = sceneOf(p);
    if (scene.objects.length < 2) {
      return {
        ok: false,
        info: {
          summary: "Boolean needs two mesh objects: run “3D Shape Builder” twice first.",
          details: [{ label: "Objects", value: String(scene.objects.length) }],
        },
      };
    }
    return withMesh(p, text, () => {
      const values = tokens(text);
      const op = (values[0] === "subtract" || values[0] === "difference" || values[0] === "intersect" ? values[0] : "union") as
        | "union"
        | "subtract"
        | "intersect";
      const [a, b] = [scene.objects[0]!, scene.objects[1]!];
      const report = booleanMesh(a, b, op);
      return {
        summary: `Boolean ${report.op} of “${a.name}” and “${b.name}”: ${report.triangles} triangles in the result, bounds ${round(report.bounds.min.x, 2)}…${round(report.bounds.max.x, 2)} on x.`,
        details: [
          { label: "Operation", value: report.op },
          { label: "Result triangles", value: String(report.triangles) },
          { label: "Faces added", value: String(report.addedFaces) },
        ],
        note: "Triangle BSP CSG on closed meshes; open or self-intersecting meshes can produce seams, and the result replaces the first object's geometry.",
      };
    });
  });
}

function s796(project: AnimProject, text: string | undefined): Stage1Result {
  return tool(project, (p) =>
    withMesh(p, text, (ctx) => {
      const asset = (p.assets ?? []).find((entry) => /image|reference|background/i.test(entry.kind ?? ""));
      const image = asset?.data ?? "stored-reference";
      const camera = {
        x: num(text, "camx", 0),
        y: num(text, "camy", 0),
        z: num(text, "camz", Math.max(2, meshDiagonal(ctx.object.positions) * 1.6)),
        yaw: num(text, "yaw", 0),
        pitch: num(text, "pitch", 0),
        fov: num(text, "fov", 40),
      };
      const report = projectReference(ctx.object, camera, image);
      return {
        summary: `Projected the reference onto “${report.object}”: ${report.projected}/${report.vertices} vertices inside the camera frame (${report.outsideFrame} outside, ${report.behindCamera} behind).`,
        details: [
          { label: "Vertices", value: String(report.vertices) },
          { label: "Projected", value: String(report.projected) },
          { label: "Image", value: asset?.name ?? "none (UV frame only)" },
        ],
        note: "Per-vertex planar projection with the image stored on the object; there is no per-pixel texture bake.",
      };
    }),
  );
}

const s273Tension = s273;

/* ── registry ─────────────────────────────────────────────────────────── */

const ROWS: Record<string, (project: AnimProject, text: string | undefined) => Stage1Result> = {
  S002: s002,
  S009: s009,
  S010: s010,
  S011: s011,
  S014: s014,
  S252: s252,
  S253: s253,
  S268: s268,
  S271: s271,
  S273: s273Tension,
  S275: s275,
  S501: s501,
  S503: s503,
  S505: s505,
  S516: s516,
  S520: s520,
  S522: s522,
  S528: s528,
  S529: s529,
  S531: s531,
  S549: s549,
  S556: s556,
  S558: s558,
  S560: s560,
  S580: s580,
  S581: s581,
  S588: s588,
  S590: s590,
  S592: s592,
  S603: s603,
  S607: s607,
  S609: s609,
  S615: s615,
  S616: s616,
  S618: s618,
  S779: s779,
  S781: s781,
  S789: s789,
  S796: s796,
};

/**
 * S305 is the volumetric muscle row in the batch-2 catalogue; the face proxy is
 * only used by S531/S618, so keep S305 on the mesh deformer it names.
 */
ROWS["S305"] = (project, text) => muscle(project, text, "Volumetric muscle deformation");

export const SKIN_ROW_IDS = Object.keys(ROWS);

export const SKIN_NOTES: Record<string, string> = {
  S002: "Binds a real 3D mesh to the character rig with per-vertex weights and a stored bind pose; the rig itself stays a planar 2D skeleton.",
  S009: "Paints real per-vertex bone weights with a spherical brush and renormalises each row; no weight-paint canvas overlay yet.",
  S010: "Deterministic distance-to-bone skin weighting on real vertices; the “Neural” wording is the product name and no model runs.",
  S011: "Sets one vertex's influence from a stored weight table and renormalises the row.",
  S014: "Evaluates linear blend skinning on the real mesh for a posed bone and reports measured displacement; the mesh is not baked.",
  S252: "Volume-preserving squash/bulge on real vertices around a bone; no soft-tissue simulation.",
  S253: "Laplacian vertex-weight smoothing over the mesh's real edge graph.",
  S268: "Previews the skinned surface for a posed bone on real vertices, with edge strain reported.",
  S271: "Distance-based joint binding with a tight radius and sharp falloff; “sub-atomic” is the product name only.",
  S273: "Measures skinned edge stretch and compression from the posed mesh; no elasticity solver.",
  S275: "Paints several bone weight columns in one brush pass.",
  S305: "Volume-preserving muscle bulge around a bone region on real vertices.",
  S501: "Builds the full vertex×bone influence matrix from distance weights and reports its density.",
  S503: "Bulges vertices around a muscle bone with a volume-compensating lateral scale.",
  S505: "Smooths the weighted skin rows over several Laplacian passes.",
  S516: "Poses a bone and reports the resulting surface deformation from the real skin.",
  S520: "Adds real finger bones and rebinds nearby mesh vertices to them.",
  S522: "Renormalises every vertex row so its influences sum to 1.",
  S528: "Adds toe bones and rebalances the rebound vertex weights.",
  S529: "Adds jaw, brow, cheek and eye bones and binds the mesh to them.",
  S531: "Deforms mesh vertices around the head from the stored brow controls.",
  S549: "Edits one vertex's influence row in the stored weight matrix.",
  S556: "Binds the mesh with a multi-influence distance falloff.",
  S558: "Reports measured skin tension from the posed skinned mesh.",
  S560: "Multi-brush weight painting across several bone columns.",
  S580: "Detects vertices that flip across their two dominant bone axes and reassigns them.",
  S581: "Prunes small influences and limits each vertex row to N influences.",
  S588: "Generates real octahedral skeleton geometry from the bone rest transforms and binds it 1:1.",
  S590: "Stacks volume-preserving muscle bulges across the rig's bone regions.",
  S592: "Smooths the stored skin weight rows over the mesh edge graph.",
  S603: "Evaluates and reports the skinned deformation core for a posed bone.",
  S607: "Adds the right-hand finger chain as real bones and rebinds the mesh.",
  S609: "Balances the bone weight columns and renormalises the vertex rows.",
  S615: "Adds right-foot toe bones and balances the rebound weights.",
  S616: "Adds the facial bone set and binds the mesh; no sculpt brushes are involved.",
  S618: "Deforms the brow region of the mesh from the stored face controls.",
  S779: "Stores vertex/edge/face component selection and transforms the selected vertices.",
  S781: "Insets selected triangles with an inner triangle and ring of quads on the real mesh.",
  S789: "Triangle BSP CSG for union, difference and intersection on two closed meshes.",
  S796: "Projects the stored reference image onto mesh vertices as per-vertex UVs from a real camera transform.",
};

export function hasSkinRow(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(ROWS, id);
}

export function runSkinRow(
  id: string,
  project: AnimProject,
  text?: string,
  character?: string,
): Stage1Result | null {
  const row = ROWS[id];
  if (!row) return null;
  const effective = character ? `${text ?? ""} character=${character}`.trim() : text;
  try {
    return row(project, effective);
  } catch (error) {
    return {
      summary: `${id} could not deform this project: ${(error as Error).message}`,
      details: [],
    };
  }
}

export function vzSkinNote(id: string): string | undefined {
  return SKIN_NOTES[id];
}
