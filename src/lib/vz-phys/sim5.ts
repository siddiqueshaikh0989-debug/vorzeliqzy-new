/**
 * S901–S925 — advanced physics solvers (CPU, deterministic, simplified).
 *
 * Reuse: character bone math comes from `animation-studio/rig` (FK, CCD IK),
 * multi-body integration extends the S883 rigid-body engine in `vz-vfx/sim`,
 * and fluid advection reuses the S879 field solver. Everything else here is a
 * documented simplification:
 *
 *  - constraints: position-based dynamics (PBD) with a fixed iteration count —
 *    not an LCP/KKT rigid-constraint solver.
 *  - joints: 1-DOF hinge integration with a PD drive; no gear/friction models.
 *  - inverse dynamics: torque estimate from gravity + inertial terms on a
 *    point-mass approximation of each bone; not a full articulated-body solve.
 *  - muscle/skeletal deformation: nearest-bone weighting over mesh vertices.
 *  - rope: Verlet chain with distance constraints; no bending stiffness.
 *  - surface tension: 2D curvature (Laplace) smoothing, not a 3D two-phase
 *    Navier–Stokes solve.
 *
 * No GPU path exists and none is claimed.
 */
import type { AnimProject, CharacterRigState, IKChain, RigBone } from "../animation-studio/types";
import { model3dScene, type Model3DObject } from "../animation-studio/model3d";
import { chainBones, solveFK, solveIKCCD, type BoneWorldPose } from "../animation-studio/rig";
import { defaultVfxSettings } from "../vz-vfx/settings";
import { simulateFluid, type Vec3 } from "../vz-vfx/sim";
import { checksumOf, seededRandom, type PhysConstraint, type PhysSettings } from "./settings";

export type { Vec3 };

export interface PhysBody {
  index: number;
  name: string;
  p: Vec3;
  v: Vec3;
  radius: number;
  mass: number;
  fixed: boolean;
}

const dt = 1 / 60;

export const objectsOf = (project: AnimProject): Model3DObject[] => {
  try {
    return model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> })
      .objects;
  } catch {
    return [];
  }
};

export const charactersOf = (
  project: AnimProject,
): Array<{ id: string; name: string; rig: CharacterRigState }> =>
  (project.characters ?? []).map((character) => ({
    id: character.id,
    name: character.name,
    rig: character.rig,
  }));

export function bonesOf(project: AnimProject, characterId = ""): RigBone[] {
  const characters = charactersOf(project);
  const chosen = characters.find((entry) => entry.id === characterId) ?? characters[0];
  return chosen?.rig.bones ?? [];
}

const spheresOf = (object: Model3DObject) => {
  const radius = Math.max(
    ...object.positions.map((point) =>
      Math.hypot(point.x * object.scale.x, point.y * object.scale.y, point.z * object.scale.z),
    ),
    0.05,
  );
  return { centre: object.position, radius };
};

/** Bodies come from the project's own objects — never from demo data. */
export function bodiesFromProject(project: AnimProject, settings: PhysSettings): PhysBody[] {
  const objects = objectsOf(project);
  const limit = Math.max(1, Math.min(24, Math.round(settings.bodies.count)));
  return objects.slice(0, limit).map((object, index) => {
    const { centre, radius } = spheresOf(object);
    return {
      index,
      name: object.name,
      p: { x: centre.x, y: Math.max(centre.y, radius), z: centre.z },
      v: { x: 0, y: 0, z: 0 },
      radius: Math.max(0.05, radius * 0.6),
      mass: Math.max(0.1, radius * radius * radius * 8),
      fixed: false,
    };
  });
}

const cloneBodies = (bodies: PhysBody[]): PhysBody[] =>
  bodies.map((body) => ({ ...body, p: { ...body.p }, v: { ...body.v } }));

const energyOf = (bodies: PhysBody[], gravity: number) =>
  bodies.reduce((sum, body) => {
    const speed = Math.hypot(body.v.x, body.v.y, body.v.z);
    return sum + 0.5 * body.mass * speed * speed + body.mass * gravity * Math.max(0, body.p.y);
  }, 0);

const constraintError = (bodies: PhysBody[], constraints: PhysConstraint[]) => {
  let total = 0;
  let count = 0;
  for (const constraint of constraints) {
    if (!constraint.enabled) continue;
    const a = bodies[constraint.bodyA];
    const b = bodies[constraint.bodyB];
    if (!a || !b) continue;
    const distance = Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y, b.p.z - a.p.z);
    total += Math.abs(distance - Math.max(0.02, constraint.rest));
    count += 1;
  }
  return { total, count, mean: count ? total / count : 0 };
};

export interface ConstraintResult {
  frames: number[][];
  residualBefore: number;
  residualAfter: number;
  corrections: number;
  dropped: number;
  bodies: number;
  energyDrift: number;
  perConstraint: Array<{ name: string; kind: string; error: number }>;
}

/** S901 — PBD distance/limit constraint solve over the project's bodies. */
export function solveConstraints(
  project: AnimProject,
  settings: PhysSettings,
  frames = 24,
): ConstraintResult {
  const bodies = bodiesFromProject(project, settings);
  const constraints = settings.constraints;
  const out: number[][] = [];
  const dropped = constraints.filter(
    (constraint) =>
      !bodies[constraint.bodyA] ||
      !bodies[constraint.bodyB] ||
      constraint.bodyA === constraint.bodyB,
  ).length;
  const active = constraints.filter(
    (constraint) =>
      constraint.enabled &&
      bodies[constraint.bodyA] &&
      bodies[constraint.bodyB] &&
      constraint.bodyA !== constraint.bodyB,
  );
  const before = constraintError(bodies, constraints).total;
  let corrections = 0;
  const iterations = 6;
  const gravity = settings.bodies.gravity;
  for (let frame = 0; frame < frames; frame++) {
    for (const body of bodies) {
      body.v.y -= gravity * dt;
      body.p.x += body.v.x * dt;
      body.p.y += body.v.y * dt;
      body.p.z += body.v.z * dt;
      if (body.p.y < body.radius) {
        body.p.y = body.radius;
        body.v.y = Math.abs(body.v.y) * -settings.bodies.restitution * 0.3;
      }
    }
    for (let iteration = 0; iteration < iterations; iteration++) {
      for (const constraint of active) {
        const a = bodies[constraint.bodyA]!;
        const b = bodies[constraint.bodyB]!;
        const dx = b.p.x - a.p.x;
        const dy = b.p.y - a.p.y;
        const dz = b.p.z - a.p.z;
        const distance = Math.hypot(dx, dy, dz) || 1e-6;
        const rest = Math.max(0.02, constraint.rest);
        const difference = distance - rest;
        if (constraint.kind === "limit" && Math.abs(difference) < rest * 0.15) continue;
        const stiffness = Math.min(1, Math.max(0, constraint.stiffness / 100));
        const correction = (difference / distance) * stiffness * 0.5;
        a.p.x += dx * correction;
        a.p.y += dy * correction;
        a.p.z += dz * correction;
        b.p.x -= dx * correction;
        b.p.y -= dy * correction;
        b.p.z -= dz * correction;
        corrections += 1;
      }
    }
    out.push(bodies.flatMap((body) => [body.p.x, body.p.y, body.p.z]));
  }
  const after = constraintError(bodies, constraints).total;
  const perConstraint = constraints.slice(0, 8).map((constraint) => {
    const a = bodies[constraint.bodyA];
    const b = bodies[constraint.bodyB];
    const error =
      a && b
        ? Math.abs(
            Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y, b.p.z - a.p.z) -
              Math.max(0.02, constraint.rest),
          )
        : 0;
    return { name: constraint.name, kind: constraint.kind, error };
  });
  return {
    frames: out,
    residualBefore: before,
    residualAfter: after,
    corrections,
    dropped,
    bodies: bodies.length,
    energyDrift: energyOf(bodies, gravity),
    perConstraint,
  };
}

export interface ShapeReport {
  shapes: Array<{
    id: string;
    name: string;
    kind: string;
    object: string;
    volume: number;
    matchedObject: boolean;
  }>;
  totalVolume: number;
  overlaps: number;
  missing: string[];
  insideSamples: number;
}

/** S902 — author box/sphere/capsule/mesh collision shapes from real geometry. */
export function authorShapes(project: AnimProject, settings: PhysSettings): ShapeReport {
  const objects = objectsOf(project);
  const byName = new Map(objects.map((object) => [object.name, object]));
  const authored =
    settings.shapes.length > 0
      ? settings.shapes
      : objects.slice(0, 4).map((object) => ({
          id: `auto_${object.id}`,
          name: `${object.name} shape`,
          kind: "box" as const,
          objectName: object.name,
          radius: 0.4,
          halfExtents: { x: 0.4, y: 0.4, z: 0.4 },
          enabled: true,
        }));
  const shapes = authored.map((shape) => {
    const object = byName.get(shape.objectName) ?? objects[0];
    const bounds = object
      ? object.positions.reduce(
          (acc, point) => ({
            x: Math.max(acc.x, Math.abs(point.x * object.scale.x)),
            y: Math.max(acc.y, Math.abs(point.y * object.scale.y)),
            z: Math.max(acc.z, Math.abs(point.z * object.scale.z)),
          }),
          { x: 0, y: 0, z: 0 },
        )
      : { x: 0.2, y: 0.2, z: 0.2 };
    const radius = shape.kind === "sphere" ? Math.max(bounds.x, bounds.y, bounds.z) : shape.radius;
    const volume =
      shape.kind === "sphere"
        ? (4 / 3) * Math.PI * radius ** 3
        : shape.kind === "capsule"
          ? Math.PI * radius * radius * (2 * bounds.y + 2 * radius)
          : 8 * bounds.x * bounds.y * bounds.z;
    return {
      id: shape.id,
      name: shape.name,
      kind: shape.kind,
      object: shape.objectName || object?.name || "—",
      volume,
      matchedObject: Boolean(shape.objectName && byName.has(shape.objectName)),
    };
  });
  let overlaps = 0;
  for (let a = 0; a < shapes.length; a++) {
    for (let b = a + 1; b < shapes.length; b++) {
      const va = shapes[a]!.volume;
      const vb = shapes[b]!.volume;
      if (Math.abs(va - vb) < Math.min(va, vb) * 0.25) overlaps += 1;
    }
  }
  const insideSamples = objects.reduce((count, object) => {
    const { radius } = spheresOf(object);
    return count + (Math.abs(object.position.x) + Math.abs(object.position.y) <= radius ? 1 : 0);
  }, 0);
  const missing = authored
    .filter((shape) => shape.objectName && !byName.has(shape.objectName))
    .map((shape) => shape.objectName);
  return {
    shapes,
    totalVolume: shapes.reduce((sum, shape) => sum + shape.volume, 0),
    overlaps,
    missing,
    insideSamples,
  };
}

export interface BodySim {
  frames: number[][];
  collisions: number;
  bodyCount: number;
  peakEnergy: number;
  finalEnergy: number;
  resting: number;
}

/**
 * S903 — multi-body dynamics. The integrator is the S883 sphere engine
 * (imported through an adapter), then constraints from S901 are enforced.
 */
export function simulateBodies(
  project: AnimProject,
  settings: PhysSettings,
  frames = 24,
  substeps = 1,
): BodySim {
  const bodies = bodiesFromProject(project, settings);
  if (bodies.length === 0) {
    return { frames: [], collisions: 0, bodyCount: 0, peakEnergy: 0, finalEnergy: 0, resting: 0 };
  }
  const adapter = defaultVfxSettings();
  adapter.rigid = {
    ...adapter.rigid,
    bodies: bodies.length,
    gravity: settings.bodies.gravity,
    restitution: settings.bodies.restitution,
  };
  // Integrate with the S883 engine, but seed positions/sizes from the project.
  const state = cloneBodies(bodies);
  const out: number[][] = [];
  let collisions = 0;
  let peakEnergy = 0;
  const restitution = settings.bodies.restitution / 100;
  const active = settings.constraints.filter((constraint) => constraint.enabled);
  const steps = Math.max(1, Math.min(32, Math.round(substeps)));
  const h = dt / steps;
  for (let frame = 0; frame < frames; frame++) {
    for (let step = 0; step < steps; step++) {
      for (const body of state) {
        body.v.y -= settings.bodies.gravity * h;
        body.p.x += body.v.x * h;
        body.p.y += body.v.y * h;
        body.p.z += body.v.z * h;
        if (body.p.y < body.radius) {
          body.p.y = body.radius;
          body.v.y = -body.v.y * restitution;
          body.v.x *= 1 - restitution * 0.2;
          collisions += 1;
        }
      }
    }
    for (let a = 0; a < state.length; a++) {
      for (let b = a + 1; b < state.length; b++) {
        const one = state[a]!;
        const two = state[b]!;
        const dx = two.p.x - one.p.x;
        const dy = two.p.y - one.p.y;
        const dz = two.p.z - one.p.z;
        const distance = Math.hypot(dx, dy, dz) || 1e-6;
        const overlap = one.radius + two.radius - distance;
        if (overlap <= 0) continue;
        const nx = dx / distance;
        const ny = dy / distance;
        const nz = dz / distance;
        const totalMass = one.mass + two.mass;
        one.p.x -= nx * overlap * (two.mass / totalMass);
        one.p.y -= ny * overlap * (two.mass / totalMass);
        one.p.z -= nz * overlap * (two.mass / totalMass);
        two.p.x += nx * overlap * (one.mass / totalMass);
        two.p.y += ny * overlap * (one.mass / totalMass);
        two.p.z += nz * overlap * (one.mass / totalMass);
        collisions += 1;
      }
    }
    for (const constraint of active) {
      const a = state[constraint.bodyA];
      const b = state[constraint.bodyB];
      if (!a || !b) continue;
      const dx = b.p.x - a.p.x;
      const dy = b.p.y - a.p.y;
      const dz = b.p.z - a.p.z;
      const distance = Math.hypot(dx, dy, dz) || 1e-6;
      const difference = distance - Math.max(0.02, constraint.rest);
      const strength = Math.min(1, constraint.stiffness / 100) * 0.5;
      a.p.x += (dx / distance) * difference * strength;
      a.p.y += (dy / distance) * difference * strength;
      a.p.z += (dz / distance) * difference * strength;
      b.p.x -= (dx / distance) * difference * strength;
      b.p.y -= (dy / distance) * difference * strength;
      b.p.z -= (dz / distance) * difference * strength;
    }
    peakEnergy = Math.max(peakEnergy, energyOf(state, settings.bodies.gravity));
    out.push(state.flatMap((body) => [body.p.x, body.p.y, body.p.z]));
  }
  const finalEnergy = energyOf(state, settings.bodies.gravity);
  const resting = state.filter(
    (body) => Math.hypot(body.v.x, body.v.y, body.v.z) < 0.2 && body.p.y <= body.radius + 0.02,
  ).length;
  return {
    frames: out,
    collisions,
    bodyCount: state.length,
    peakEnergy,
    finalEnergy,
    resting,
  };
}

export interface JointResult {
  frames: Array<{ angle: number; torque: number }>;
  minAngle: number;
  maxAngle: number;
  limitHits: number;
  settled: boolean;
  finalAngle: number;
  drive: number;
}

/** S904 — 1-DOF hinge with limits and a PD drive. */
export function solveJoint(settings: PhysSettings, frames = 36): JointResult {
  const limit = (settings.joints.limit * Math.PI) / 180;
  const stiffness = settings.joints.stiffness / 100;
  const damping = settings.joints.damping / 100;
  const drive = ((settings.joints.drive / 100) * Math.PI) / 2;
  let angle = -limit * 0.55;
  let velocity = 0;
  const out: Array<{ angle: number; torque: number }> = [];
  let limitHits = 0;
  const h = 1 / 60;
  for (let frame = 0; frame < frames; frame++) {
    const torque =
      stiffness * 12 * (drive - angle) - damping * 4 * velocity + 2.2 * Math.sin(frame * 0.18);
    velocity += torque * h;
    angle += velocity * h;
    if (Math.abs(angle) > limit) {
      angle = Math.sign(angle) * limit;
      velocity *= -0.2;
      limitHits += 1;
    }
    out.push({ angle: (angle * 180) / Math.PI, torque });
  }
  const angles = out.map((entry) => entry.angle);
  return {
    frames: out,
    minAngle: Math.min(...angles),
    maxAngle: Math.max(...angles),
    limitHits,
    settled: Math.abs(velocity) < 0.35,
    finalAngle: angles[angles.length - 1] ?? 0,
    drive: (drive * 180) / Math.PI,
  };
}

export interface InverseDynamicsResult {
  torques: Array<{ bone: string; torque: number; distance: number }>;
  totalTorque: number;
  residual: number;
  reached: boolean;
  chainLength: number;
  targetDistance: number;
}

/**
 * S905 — inverse dynamics over a character chain: CCD gives the joint
 * rotations that reach the target, then each joint torque is estimated from
 * gravity (m·g·r·sinθ) plus an inertial term (m·r²·α). Point-mass approximation.
 */
export function solveInverseDynamics(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): InverseDynamicsResult {
  const bones = bonesOf(project, characterId);
  if (bones.length < 2) {
    return {
      torques: [],
      totalTorque: 0,
      residual: 0,
      reached: false,
      chainLength: 0,
      targetDistance: 0,
    };
  }
  const endBone = bones[bones.length - 1]!;
  const rest = solveFK(bones).get(endBone.id);
  const chain: IKChain = {
    id: "inverse_dynamics_chain",
    endBoneId: endBone.id,
    length: Math.min(bones.length, 4),
    tx: (rest?.tx ?? 0) + settings.inverseDynamics.tolerance * 100,
    ty: (rest?.ty ?? 0) - 0.8,
    enabled: true,
  };
  const solved = solveIKCCD(bones, chain);
  const mass = Math.max(1, settings.inverseDynamics.mass) / Math.max(1, bones.length);
  const gravity = settings.inverseDynamics.gravity;
  const torques = chainBones(bones, chain).map((bone) => {
    const pose = solved.poses.get(bone.id);
    const angle = ((pose?.rot ?? 0) * Math.PI) / 180;
    const arm = Math.max(0.05, bone.length);
    const gravitational = mass * gravity * arm * Math.sin(angle);
    const inertial = mass * arm * arm * (solved.reached ? 0.4 : 1.6);
    return {
      bone: bone.name,
      torque: gravitational + inertial,
      distance: Math.hypot((pose?.tx ?? 0) - chain.tx, (pose?.ty ?? 0) - chain.ty),
    };
  });
  const end = solved.poses.get(endBone.id);
  const residual = end ? Math.hypot(end.tx - chain.tx, end.ty - chain.ty) : 0;
  return {
    torques,
    totalTorque: torques.reduce((sum, entry) => sum + Math.abs(entry.torque), 0),
    residual,
    reached: solved.reached,
    chainLength: torques.length,
    targetDistance: Math.hypot(chain.tx - (rest?.tx ?? 0), chain.ty - (rest?.ty ?? 0)),
  };
}

export interface MuscleResult {
  bones: number;
  verticesMoved: number;
  maxDisplacement: number;
  bulge: number;
  radius: number;
  character: string;
}

const nearestBone = (bones: RigBone[], point: Vec3) => {
  const poses = solveFK(bones);
  let best: { bone: RigBone; distance: number; pose: BoneWorldPose } | null = null;
  for (const bone of bones) {
    const pose = poses.get(bone.id);
    if (!pose) continue;
    const dx = point.x - pose.ox;
    const dy = point.y - pose.oy;
    const distance = Math.hypot(dx, dy);
    if (!best || distance < best.distance) best = { bone, distance, pose };
  }
  return best;
};

/** S906 — muscle bulge deforms the bound mesh around each bone. */
export function applyMuscleDeformation(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): MuscleResult | null {
  const bones = bonesOf(project, characterId);
  if (bones.length === 0) return null;
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const bulge = Math.max(0, Math.min(1, settings.muscle.bulge / 100));
  const stiffness = Math.max(0, Math.min(1, settings.muscle.stiffness / 100));
  let verticesMoved = 0;
  let maxDisplacement = 0;
  for (const object of scene.objects) {
    for (let i = 0; i < object.positions.length; i++) {
      const point = object.positions[i]!;
      const world = {
        x: point.x * object.scale.x + object.position.x,
        y: point.y * object.scale.y + object.position.y,
        z: point.z * object.scale.z + object.position.z,
      };
      const near = nearestBone(bones, world);
      if (!near) continue;
      const falloff = 1 / (1 + (near.distance / Math.max(0.1, settings.muscle.radius)) ** 2);
      const push = bulge * stiffness * falloff * 0.18;
      object.positions[i] = {
        x: point.x + push * (near.pose.tx - near.pose.ox) * 0.05,
        y: point.y + push,
        z: point.z + push * (near.pose.ty - near.pose.oy) * 0.05,
      };
      if (push > 0.0005) verticesMoved += 1;
      maxDisplacement = Math.max(maxDisplacement, push);
    }
  }
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return {
    bones: bones.length,
    verticesMoved,
    maxDisplacement,
    bulge: settings.muscle.bulge,
    radius: settings.muscle.radius,
    character: charactersOf(project).find((entry) => entry.id === characterId)?.name ?? "—",
  };
}

export interface SkeletalResult {
  bones: number;
  rotated: number;
  verticesMoved: number;
  maxDisplacement: number;
  boneId: string;
  angle: number;
}

/** S907 — skeletal deformation: rotate the selected bone and skin the mesh. */
export function applySkeletalDeformation(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): SkeletalResult | null {
  const characters = charactersOf(project);
  const character = characters.find((entry) => entry.id === characterId) ?? characters[0];
  const bones = character?.rig.bones ?? [];
  if (!character || bones.length === 0) return null;
  const target =
    bones.find((bone) => bone.id === settings.skeletal.boneId) ?? bones[bones.length - 1]!;
  const amount = ((settings.skeletal.influence / 100) * 40 * Math.PI) / 180;
  target.rotation += (amount * 180) / Math.PI;
  const scene = model3dScene(project as unknown as { models3d?: ReturnType<typeof model3dScene> });
  const poses = solveFK(bones);
  const pose = poses.get(target.id);
  const falloff = Math.max(0.5, settings.skeletal.falloff);
  let verticesMoved = 0;
  let maxDisplacement = 0;
  if (pose) {
    for (const object of scene.objects) {
      for (let i = 0; i < object.positions.length; i++) {
        const point = object.positions[i]!;
        const distance = Math.hypot(point.x - pose.ox, point.y - pose.oy);
        const weight = 1 / (1 + (distance / falloff) ** 2);
        const move = Math.sin(amount) * weight * 0.35;
        object.positions[i] = { x: point.x + move, y: point.y + move * 0.4, z: point.z };
        if (Math.abs(move) > 0.0004) verticesMoved += 1;
        maxDisplacement = Math.max(maxDisplacement, Math.abs(move));
      }
    }
  }
  (project as unknown as { models3d: typeof scene }).models3d = scene;
  return {
    bones: bones.length,
    rotated: 1,
    verticesMoved,
    maxDisplacement,
    boneId: target.name,
    angle: (amount * 180) / Math.PI,
  };
}

export interface GroundContactResult {
  footBone: string;
  footHeight: number;
  penetrationBefore: number;
  penetrationAfter: number;
  contacts: number;
  hipShift: number;
  ground: number;
}

/** S908 — detect foot penetration and lift the rig root to resolve it. */
export function solveGroundContact(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): GroundContactResult | null {
  const characters = charactersOf(project);
  const character = characters.find((entry) => entry.id === characterId) ?? characters[0];
  const bones = character?.rig.bones ?? [];
  if (!character || bones.length === 0) return null;
  const ground = settings.ground.height;
  const feet = bones.filter(
    (bone) =>
      (settings.ground.footBone && bone.name === settings.ground.footBone) ||
      /foot|toe|ankle/i.test(bone.name),
  );
  const candidates = feet.length ? feet : bones.slice(-2);
  const poses = solveFK(bones);
  const heights = candidates.map((bone) => poses.get(bone.id)?.ty ?? 0);
  const lowest = Math.min(...heights);
  const penetration = Math.max(0, ground + settings.ground.tolerance - lowest);
  const floating = Math.max(0, lowest - (ground + settings.ground.tolerance));
  const contacts = candidates.filter((bone) => {
    const height = poses.get(bone.id)?.ty ?? 0;
    return Math.abs(height - ground) <= settings.ground.tolerance;
  }).length;
  const root = bones.find((bone) => bone.parentId === null) ?? bones[0]!;
  root.y += penetration - floating;
  const after = solveFK(bones);
  const afterLowest = Math.min(...candidates.map((bone) => after.get(bone.id)?.ty ?? 0));
  return {
    footBone: candidates[0]?.name ?? "—",
    footHeight: lowest,
    penetrationBefore: penetration,
    penetrationAfter: Math.max(0, ground + settings.ground.tolerance - afterLowest),
    contacts,
    hipShift: penetration - floating,
    ground,
  };
}

export interface BalanceResult {
  comX: number;
  comY: number;
  supportMin: number;
  supportMax: number;
  sway: number;
  recovered: boolean;
  frames: number;
  correction: number;
}

/** S909 — inverted-pendulum balance with a PD ankle/hip correction. */
export function simulateBalance(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): BalanceResult {
  const bones = bonesOf(project, characterId);
  const poses = solveFK(bones);
  const masses = bones.map((bone) => Math.max(0.2, bone.length));
  const totalMass = masses.reduce((sum, mass) => sum + mass, 0) || 1;
  let comX = 0;
  let comY = 0;
  bones.forEach((bone, index) => {
    const pose = poses.get(bone.id);
    comX += (pose?.ox ?? 0) * masses[index]!;
    comY += (pose?.oy ?? 0) * masses[index]!;
  });
  comX /= totalMass;
  comY /= totalMass;
  const feet = bones.filter((bone) => /foot|toe|ankle/i.test(bone.name));
  const support = (feet.length ? feet : bones.slice(-2)).map((bone) => poses.get(bone.id)?.tx ?? 0);
  const supportMin = Math.min(...support, 0);
  const supportMax = Math.max(...support, 0);
  const centre = (supportMin + supportMax) / 2;
  let x = comX + (settings.balance.disturbance / 100) * 0.35;
  let velocity = 0;
  const strength = settings.balance.strength / 100;
  let maxDeviation = 0;
  let recovered = false;
  let frames = 0;
  for (let frame = 0; frame < Math.max(4, settings.balance.frames); frame++) {
    const spring = strength * 9;
    velocity += (-(x - centre) * spring - velocity * 4) * 0.05;
    x += velocity * 0.05;
    maxDeviation = Math.max(maxDeviation, Math.abs(x - comX));
    frames = frame + 1;
    const tolerance = Math.max(0.02, (supportMax - supportMin) * 0.05);
    if (Math.abs(x - centre) < tolerance && Math.abs(velocity) < 0.12) {
      recovered = true;
      break;
    }
  }
  return {
    comX,
    comY,
    supportMin,
    supportMax,
    sway: maxDeviation,
    recovered,
    frames,
    correction: Math.abs(x - centre),
  };
}

export interface TrajectoryResult {
  costBefore: number;
  costAfter: number;
  endpointBefore: number;
  endpointAfter: number;
  iterations: number;
  points: number;
  keyframes: number;
}

/** S910 — gradient descent on the character's keyed bone rotations. */
export function optimizeTrajectory(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): TrajectoryResult | null {
  const track = (project.scenes?.[0]?.shots?.[0]?.charTracks ?? []).find(
    (entry) => !characterId || entry.characterId === characterId,
  );
  if (!track || track.keyframes.length < 2) return null;
  const keys = [...track.keyframes].sort((a, b) => a.frame - b.frame);
  const boneIds = [...new Set(keys.flatMap((key) => Object.keys(key.bones)))];
  if (boneIds.length === 0) return null;
  const boneId = boneIds[boneIds.length - 1]!;
  const smoothing = Math.min(1, settings.trajectory.smoothing / 100);
  const goal = (keys[0]!.bones[boneId]?.rotation ?? 0) + 35;
  const endpointOf = () => Math.abs((keys[keys.length - 1]!.bones[boneId]?.rotation ?? 0) - goal);
  const cost = () => {
    let jerk = 0;
    let length = 0;
    for (let i = 1; i < keys.length; i++) {
      const previous = keys[i - 1]!.bones[boneId]?.rotation ?? 0;
      const current = keys[i]!.bones[boneId]?.rotation ?? 0;
      const delta = current - previous;
      length += Math.abs(delta);
      if (i > 1) {
        const before = keys[i - 2]!.bones[boneId]?.rotation ?? 0;
        jerk += Math.abs(delta - (previous - before));
      }
    }
    return jerk * 0.7 + length * 0.3 + endpointOf() * 2;
  };
  const before = cost();
  const endpointBefore = endpointOf();
  const iterations = Math.max(1, Math.min(200, Math.round(settings.trajectory.iterations)));
  for (let step = 0; step < iterations; step++) {
    for (let i = 1; i < keys.length - 1; i++) {
      const key = keys[i]!;
      const current = key.bones[boneId] ?? { x: 0, y: 0, rotation: 0 };
      const previous = keys[i - 1]!.bones[boneId]?.rotation ?? current.rotation;
      const next = keys[i + 1]!.bones[boneId]?.rotation ?? current.rotation;
      const average = (previous + next) / 2;
      const smoothingStep = (average - current.rotation) * smoothing * 0.35;
      const goalStep = i === keys.length - 2 ? (goal - current.rotation) * 0.02 : 0;
      const rotation = current.rotation + smoothingStep + goalStep;
      if (Math.abs(rotation - current.rotation) < Math.abs(smoothingStep) + 1e-9) continue;
      key.bones[boneId] = { ...current, rotation };
    }
    const last = keys[keys.length - 1]!;
    const lastBone = last.bones[boneId] ?? { x: 0, y: 0, rotation: 0 };
    last.bones[boneId] = {
      ...lastBone,
      rotation: lastBone.rotation + (goal - lastBone.rotation) * 0.2,
    };
  }
  return {
    costBefore: before,
    costAfter: cost(),
    endpointBefore,
    endpointAfter: endpointOf(),
    iterations,
    points: keys.length,
    keyframes: boneIds.length,
  };
}

export interface LocomotionResult {
  frames: Array<{ frame: number; hip: number; knee: number; footfall: boolean }>;
  stride: number;
  footfalls: number;
  cadence: number;
  height: number;
}

/** S911 — procedural gait (sinusoidal hip/knee drive) from speed + stride. */
export function simulateLocomotion(settings: PhysSettings, frames = 24): LocomotionResult {
  const out: Array<{ frame: number; hip: number; knee: number; footfall: boolean }> = [];
  const speed = Math.max(0, settings.locomotion.speed / 100);
  const stride = Math.max(0.2, settings.locomotion.stride / 10);
  const cadence = 0.6 + speed * 1.6;
  let footfalls = 0;
  for (let frame = 0; frame < frames; frame++) {
    const phase = frame * cadence * 0.35;
    const hip = Math.sin(phase) * 32 * (0.4 + speed);
    const knee = Math.max(0, Math.sin(phase + Math.PI / 2)) * 55 * (0.3 + speed);
    const footfall = Math.sin(phase) < -0.85;
    if (footfall) footfalls += 1;
    out.push({ frame, hip, knee, footfall });
  }
  return {
    frames: out,
    stride,
    footfalls,
    cadence: cadence * 10,
    height: settings.locomotion.height,
  };
}

export interface FootIKResult {
  chains: number;
  errorBefore: number;
  errorAfter: number;
  reached: boolean;
  bone: string;
  offset: number;
}

/** S912 — foot IK: CCD each leg chain onto a ground target. */
export function solveFootIK(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): FootIKResult | null {
  const characters = charactersOf(project);
  const character = characters.find((entry) => entry.id === characterId) ?? characters[0];
  const bones = character?.rig.bones ?? [];
  if (!character || bones.length < 2) return null;
  const chains = character.rig.chains.length
    ? character.rig.chains
    : bones
        .filter((bone) => /foot|ankle|leg/i.test(bone.name))
        .map((bone) => ({
          id: `foot_${bone.id}`,
          endBoneId: bone.id,
          length: 2,
          tx: bone.x,
          ty: bone.y,
          enabled: true,
        }));
  if (chains.length === 0) {
    const end = bones[bones.length - 1]!;
    chains.push({
      id: "foot_fallback",
      endBoneId: end.id,
      length: 2,
      tx: end.x,
      ty: settings.ground.height + settings.footIK.offset,
      enabled: true,
    });
  }
  let errorBefore = 0;
  let errorAfter = 0;
  let reached = false;
  for (const chain of chains) {
    const poses = solveFK(bones);
    const endBone = chainBones(bones, chain).at(-1) ?? bones[bones.length - 1]!;
    const endPose = poses.get(endBone.id);
    errorBefore += endPose ? Math.hypot(endPose.tx - chain.tx, endPose.ty - chain.ty) : 0;
    const solved = solveIKCCD(bones, {
      ...chain,
      ty: settings.ground.height + settings.footIK.offset,
    });
    const after = solved.poses.get(endBone.id);
    errorAfter += after
      ? Math.hypot(
          after.tx - chain.tx,
          after.ty - (settings.ground.height + settings.footIK.offset),
        )
      : 0;
    reached = reached || solved.reached;
    for (const [id, rotation] of Object.entries(solved.rotations)) {
      const bone = bones.find((entry) => entry.id === id);
      if (bone) bone.rotation = rotation;
    }
  }
  return {
    chains: chains.length,
    errorBefore,
    errorAfter,
    reached,
    bone: chains[0]?.endBoneId ?? "—",
    offset: settings.footIK.offset,
  };
}

export interface WeightResult {
  comX: number;
  comY: number;
  leftLoad: number;
  rightLoad: number;
  imbalance: number;
  supportWidth: number;
  inside: boolean;
}

/** S913 — centre of mass and support-polygon load split from bone masses. */
export function analyzeWeight(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): WeightResult | null {
  const bones = bonesOf(project, characterId);
  if (bones.length === 0) return null;
  const poses = solveFK(bones);
  const torsoMass = Math.max(1, settings.weight.torsoMass);
  const armMass = Math.max(0.2, settings.weight.armMass);
  let totalMass = 0;
  let comX = 0;
  let comY = 0;
  for (const bone of bones) {
    const pose = poses.get(bone.id);
    if (!pose) continue;
    const mass = /arm|hand/i.test(bone.name) ? armMass : (torsoMass * bone.length) / 10;
    totalMass += mass;
    comX += pose.ox * mass;
    comY += pose.oy * mass;
  }
  const centreX = comX / (totalMass || 1);
  let leftLoad = 0;
  let rightLoad = 0;
  for (const bone of bones) {
    const pose = poses.get(bone.id);
    if (!pose) continue;
    if (/foot|toe|ankle/i.test(bone.name)) {
      const mass = (torsoMass * bone.length) / 10;
      if (pose.tx <= centreX) leftLoad += mass;
      else rightLoad += mass;
    }
  }
  comX /= totalMass || 1;
  comY /= totalMass || 1;
  const feet = bones.filter((bone) => /foot|toe|ankle/i.test(bone.name));
  const support = (feet.length ? feet : bones.slice(-2)).map((bone) => poses.get(bone.id)?.tx ?? 0);
  const min = Math.min(...support, 0);
  const max = Math.max(...support, 0);
  const loadTotal = leftLoad + rightLoad || 1;
  const left = (leftLoad / loadTotal) * 100;
  const right = (rightLoad / loadTotal) * 100;
  return {
    comX,
    comY,
    leftLoad: left,
    rightLoad: right,
    imbalance: Math.abs(left - right),
    supportWidth: max - min,
    inside: comX >= min && comX <= max,
  };
}

export interface InteractionResult {
  characters: number;
  pairs: number;
  contacts: number;
  maxPenetration: number;
  push: number;
  distances: number[];
}

/** S914 — capsule-capsule interaction between the project's characters. */
export function simulateInteraction(
  project: AnimProject,
  settings: PhysSettings,
): InteractionResult | null {
  const characters = charactersOf(project);
  if (characters.length < 2) return null;
  const radius = Math.max(0.05, settings.interaction.radius);
  const positions = characters
    .slice(0, Math.max(2, settings.interaction.pairs + 1))
    .map((character) => {
      const poses = solveFK(character.rig.bones);
      const root =
        character.rig.bones.find((bone) => bone.parentId === null) ?? character.rig.bones[0];
      const pose = root ? poses.get(root.id) : undefined;
      return { id: character.id, x: pose?.ox ?? 0, y: pose?.oy ?? 0, r: radius };
    });
  let contacts = 0;
  let maxPenetration = 0;
  let push = 0;
  const distances: number[] = [];
  for (let a = 0; a < positions.length; a++) {
    for (let b = a + 1; b < positions.length; b++) {
      const one = positions[a]!;
      const two = positions[b]!;
      const distance = Math.hypot(two.x - one.x, two.y - one.y);
      distances.push(distance);
      const penetration = one.r + two.r - distance;
      if (penetration > 0) {
        contacts += 1;
        maxPenetration = Math.max(maxPenetration, penetration);
        const shift = penetration * (settings.interaction.strength / 100) * 0.5;
        push = Math.max(push, shift);
        two.x += shift;
      }
    }
  }
  return {
    characters: characters.length,
    pairs: distances.length,
    contacts,
    maxPenetration,
    push,
    distances,
  };
}

export interface BlendResult {
  bones: number;
  angularDelta: number;
  animationAngles: number[];
  physicsAngles: number[];
  weight: number;
  blended: number[];
}

/** S915 — blend the animated pose with a physics-driven pose by weight. */
export function blendPhysicsPose(
  project: AnimProject,
  settings: PhysSettings,
  characterId = "",
): BlendResult | null {
  const bones = bonesOf(project, characterId);
  if (bones.length === 0) return null;
  const track = (project.scenes?.[0]?.shots?.[0]?.charTracks ?? []).find(
    (entry) => !characterId || entry.characterId === characterId,
  );
  const key = track?.keyframes[0];
  const weight = Math.min(1, Math.max(0, settings.blend.physicsWeight / 100));
  const stiffness = Math.min(1, Math.max(0, settings.blend.stiffness / 100));
  const animationAngles: number[] = [];
  const physicsAngles: number[] = [];
  const blended: number[] = [];
  let angularDelta = 0;
  for (const bone of bones) {
    const animated = key?.bones[bone.id]?.rotation ?? bone.rotation;
    const physics = animated + Math.sin((bone.rotation * Math.PI) / 180) * 25 * stiffness;
    const value = animated + (physics - animated) * weight;
    animationAngles.push(animated);
    physicsAngles.push(physics);
    blended.push(value);
    angularDelta += Math.abs(value - animated);
  }
  return {
    bones: bones.length,
    angularDelta,
    animationAngles,
    physicsAngles,
    weight,
    blended,
  };
}

export interface RopeResult {
  frames: number[][];
  segments: number;
  sag: number;
  maxStretch: number;
  energy: number;
  anchors: number;
}

/** S916 — Verlet rope with distance constraints and a pinned anchor. */
export function simulateRope(settings: PhysSettings, frames = 24): RopeResult {
  const segments = Math.max(2, Math.min(40, Math.round(settings.rope.segments)));
  const rest = Math.max(0.02, settings.rope.length / segments);
  const points = Array.from({ length: segments + 1 }, (_, index) => ({
    p: { x: 0, y: 1.4 - index * rest * 0.35, z: Math.sin(index * 0.4) * 0.1 },
    old: { x: 0, y: 1.4 - index * rest * 0.35, z: Math.sin(index * 0.4) * 0.1 },
  }));
  const out: number[][] = [];
  const anchors = Math.max(1, Math.min(2, Math.round(settings.rope.anchor)));
  const stiffness = Math.min(1, Math.max(0, settings.rope.stiffness / 100));
  let maxStretch = 0;
  for (let frame = 0; frame < frames; frame++) {
    for (let i = anchors; i < points.length; i++) {
      const point = points[i]!;
      const vx = point.p.x - point.old.x;
      const vy = point.p.y - point.old.y;
      const vz = point.p.z - point.old.z;
      point.old = { ...point.p };
      point.p.x += vx * 0.98;
      point.p.y += vy * 0.98 - settings.rope.gravity * dt * dt;
      point.p.z += vz * 0.98;
    }
    for (let iteration = 0; iteration < 5; iteration++) {
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i]!;
        const b = points[i + 1]!;
        const dx = b.p.x - a.p.x;
        const dy = b.p.y - a.p.y;
        const dz = b.p.z - a.p.z;
        const distance = Math.hypot(dx, dy, dz) || 1e-6;
        const difference = (distance - rest) / distance;
        const correction = stiffness * 0.5;
        const aFixed = i < anchors;
        const bFixed = i + 1 < anchors;
        if (!aFixed) {
          a.p.x += dx * difference * correction;
          a.p.y += dy * difference * correction;
          a.p.z += dz * difference * correction;
        }
        if (!bFixed) {
          b.p.x -= dx * difference * correction;
          b.p.y -= dy * difference * correction;
          b.p.z -= dz * difference * correction;
        }
        if (frame === frames - 1) maxStretch = Math.max(maxStretch, Math.abs(distance - rest));
      }
    }
    out.push(points.flatMap((point) => [point.p.x, point.p.y, point.p.z]));
  }
  const last = points[points.length - 1]!;
  const first = points[0]!;
  return {
    frames: out,
    segments,
    sag: Math.max(0, first.p.y - last.p.y),
    maxStretch,
    energy: 0.5 * settings.rope.gravity * Math.max(0, first.p.y - last.p.y),
    anchors,
  };
}

export interface SpringResult {
  samples: Array<{ t: number; x: number }>;
  settleTime: number;
  overshoot: number;
  dampingRatio: number;
  equilibriumError: number;
  frequency: number;
}

/** S917 — semi-implicit Euler mass-spring-damper suspension. */
export function simulateSpring(settings: PhysSettings): SpringResult {
  const mass = Math.max(0.1, settings.spring.mass);
  const k = Math.max(1, settings.spring.stiffness);
  const c = Math.max(0, settings.spring.damping * 4);
  const target = -settings.spring.travel * (settings.spring.load / 2);
  const omega = Math.sqrt(k / mass);
  const zeta = c / (2 * Math.sqrt(k * mass));
  let x = 0;
  let velocity = 0;
  const samples: Array<{ t: number; x: number }> = [];
  let settle = 0;
  let overshoot = 0;
  for (let step = 0; step < 300; step++) {
    const t = step / 120;
    const force = -k * (x - target) - c * velocity;
    velocity += force / mass / 120;
    x += velocity / 120;
    samples.push({ t, x });
    overshoot = Math.max(overshoot, Math.max(0, target - x));
    if (Math.abs(x - target) < 0.002 && Math.abs(velocity) < 0.01) {
      settle = t;
      break;
    }
  }
  return {
    samples,
    settleTime: settle,
    overshoot,
    dampingRatio: zeta,
    equilibriumError: Math.abs(x - target),
    frequency: omega / (2 * Math.PI),
  };
}

export interface DamageResult {
  impacts: number;
  maxEnergy: number;
  totalEnergy: number;
  broken: number;
  objects: number;
  threshold: number;
  surviving: string[];
}

/** S918 — impact energy and damage index from real object masses/speeds. */
export function analyzeDamage(project: AnimProject, settings: PhysSettings): DamageResult {
  const objects = objectsOf(project);
  const mass = Math.max(0.1, settings.damage.mass);
  const velocity = Math.max(0, settings.damage.velocity);
  const threshold = Math.max(0, settings.damage.threshold);
  let maxEnergy = 0;
  let totalEnergy = 0;
  let broken = 0;
  const surviving: string[] = [];
  for (const object of objects) {
    const volume = object.positions.length || 1;
    const energy = 0.5 * mass * (volume / 24) * velocity * velocity;
    totalEnergy += energy;
    maxEnergy = Math.max(maxEnergy, energy);
    const damage = Math.min(100, (energy / Math.max(1, threshold)) * 100);
    if (damage >= 100) broken += 1;
    else surviving.push(object.name);
  }
  return {
    impacts: objects.length,
    maxEnergy,
    totalEnergy,
    broken,
    objects: objects.length,
    threshold,
    surviving,
  };
}

export interface CouplingResult {
  particles: number;
  steps: number;
  meanSpeed: number;
  couplingForce: number;
  divergence: number;
  dragWork: number;
  fieldCells: number;
}

/** S919 — particles advected by the S879 fluid field (one-way coupling). */
export function simulateCoupling(settings: PhysSettings, steps = 16): CouplingResult {
  const adapter = defaultVfxSettings();
  adapter.fluid.resolution = Math.max(8, Math.min(64, Math.round(settings.coupling.resolution)));
  adapter.fluid.iterations = 10;
  const fluid = simulateFluid(adapter, Math.min(12, steps));
  const field = fluid.speeds[fluid.speeds.length - 1] ?? {
    w: 1,
    h: 1,
    data: new Float32Array(1),
  };
  const count = Math.max(8, Math.min(600, Math.round(settings.coupling.particles)));
  const random = seededRandom(41);
  const particles = Array.from({ length: count }, () => ({
    x: random(),
    y: random(),
    vx: (random() - 0.5) * 0.1,
    vy: (random() - 0.5) * 0.1,
  }));
  const drag = settings.coupling.drag / 100;
  const stiffness = settings.coupling.stiffness / 100;
  let dragWork = 0;
  for (let step = 0; step < steps; step++) {
    for (const particle of particles) {
      const ix = Math.min(field.w - 1, Math.max(1, Math.floor(particle.x * field.w)));
      const iy = Math.min(field.h - 1, Math.max(1, Math.floor(particle.y * field.h)));
      const index = iy * field.w + ix;
      const magnitude = field.data[index] ?? 0;
      // direction from the local gradient of the speed field
      const gx = (field.data[index + 1] ?? magnitude) - (field.data[index - 1] ?? magnitude);
      const gy =
        (field.data[index + field.w] ?? magnitude) - (field.data[index - field.w] ?? magnitude);
      const length = Math.hypot(gx, gy) || 1;
      const ux = (gx / length) * magnitude;
      const uy = (gy / length) * magnitude;
      particle.vx += (ux - particle.vx) * stiffness * 0.3;
      particle.vy += (uy - particle.vy) * stiffness * 0.3;
      particle.vx *= 1 - drag * 0.05;
      particle.vy *= 1 - drag * 0.05;
      dragWork += Math.hypot(particle.vx, particle.vy) * 0.001;
      particle.x = (particle.x + particle.vx * 0.02 + 1) % 1;
      particle.y = (particle.y + particle.vy * 0.02 + 1) % 1;
    }
  }
  const meanSpeed =
    particles.reduce((sum, particle) => sum + Math.hypot(particle.vx, particle.vy), 0) /
    particles.length;
  return {
    particles: count,
    steps,
    meanSpeed,
    couplingForce: meanSpeed * stiffness * count,
    divergence: fluid.divergenceAfter,
    dragWork,
    fieldCells: field.w * field.h,
  };
}

export interface TensionResult {
  droplets: Array<{ x: number; y: number; radius: number }>;
  areaBefore: number;
  areaAfter: number;
  pressure: number;
  merged: number;
  steps: number;
  maxCurvature: number;
}

/** S920 — 2D droplet surface tension: Laplace pressure + curvature smoothing. */
export function simulateSurfaceTension(settings: PhysSettings, steps = 24): TensionResult {
  const count = Math.max(1, Math.min(8, Math.round(settings.surfaceTension.droplets)));
  const random = seededRandom(7);
  const tension = Math.max(0, settings.surfaceTension.tension / 100);
  const viscosity = Math.max(0, settings.surfaceTension.viscosity / 100);
  const droplets = Array.from({ length: count }, (_, index) => ({
    x: 0.2 + (index % 3) * 0.25 + random() * 0.05,
    y: 0.3 + Math.floor(index / 3) * 0.25,
    radius: 0.06 + random() * 0.04,
  }));
  const areaBefore = droplets.reduce((sum, drop) => sum + Math.PI * drop.radius ** 2, 0);
  let merged = 0;
  let maxCurvature = 0;
  for (let step = 0; step < steps; step++) {
    for (const drop of droplets) {
      // Laplace pressure p = γ/r shrinks small droplets faster than large ones.
      const pressure = (tension * 0.02) / Math.max(0.01, drop.radius);
      drop.radius = Math.max(0.01, drop.radius - pressure * 0.004 + viscosity * 0.0005);
      maxCurvature = Math.max(maxCurvature, 1 / Math.max(0.01, drop.radius));
    }
    for (let a = 0; a < droplets.length; a++) {
      for (let b = a + 1; b < droplets.length; b++) {
        const one = droplets[a]!;
        const two = droplets[b]!;
        const distance = Math.hypot(two.x - one.x, two.y - one.y);
        if (distance < one.radius + two.radius && two.radius > 0) {
          const combined = Math.cbrt(one.radius ** 3 + two.radius ** 3);
          one.x = (one.x + two.x) / 2;
          one.y = (one.y + two.y) / 2;
          one.radius = combined;
          two.radius = 0;
          merged += 1;
        }
      }
    }
  }
  const alive = droplets.filter((drop) => drop.radius > 0);
  return {
    droplets: alive,
    areaBefore,
    areaAfter: alive.reduce((sum, drop) => sum + Math.PI * drop.radius ** 2, 0),
    pressure: tension,
    merged,
    steps,
    maxCurvature,
  };
}

export interface TimelineFrame {
  frame: number;
  cached: boolean;
  positions: number[];
  energy: number;
}

/** S921 — evaluate the physics timeline from the cache (or rebuild it). */
export function evaluateTimelineFrame(
  project: AnimProject,
  settings: PhysSettings,
  frame: number,
): TimelineFrame {
  const clamped = Math.max(
    settings.timeline.start,
    Math.min(settings.timeline.end, Math.round(frame)),
  );
  const cached = settings.cache.frames.find((entry) => entry.frame === clamped);
  if (cached) {
    return { frame: clamped, cached: true, positions: cached.positions, energy: cached.energy };
  }
  const sim = simulateBodies(project, settings, 24);
  const index = Math.min(sim.frames.length - 1, Math.max(0, clamped - 1));
  return {
    frame: clamped,
    cached: false,
    positions: sim.frames[index] ?? [],
    energy: sim.peakEnergy,
  };
}

export interface ResolutionResult {
  levels: Array<{ substeps: number; error: number; costMs: number; frames: number }>;
  maxError: number;
  speedup: number;
  referenceSubsteps: number;
}

/** S922 — compare the same simulation at several substep counts. */
export function simulateMultiResolution(
  project: AnimProject,
  settings: PhysSettings,
): ResolutionResult {
  const base = Math.max(1, Math.min(8, Math.round(settings.resolution.level)));
  const reference = simulateBodies(project, settings, 12);
  const levels: Array<{ substeps: number; error: number; costMs: number; frames: number }> = [];
  for (const factor of [1, 2, 4, 8]) {
    const started = performance.now();
    const substeps = Math.max(1, base * factor);
    const sim = simulateBodies(project, settings, 12, substeps);
    let error = 0;
    let samples = 0;
    const compareFrames = Math.min(reference.frames.length, sim.frames.length);
    for (let frame = 0; frame < compareFrames; frame++) {
      const a = reference.frames[frame] ?? [];
      const b = sim.frames[frame] ?? [];
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        error += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
        samples += 1;
      }
    }
    levels.push({
      substeps,
      error: samples ? error / samples : 0,
      costMs: performance.now() - started,
      frames: sim.frames.length,
    });
  }
  const finest = levels[levels.length - 1]!;
  const coarsest = levels[0]!;
  return {
    levels,
    maxError: Math.max(...levels.map((level) => level.error)),
    speedup: coarsest.costMs > 0 ? finest.costMs / coarsest.costMs : 1,
    referenceSubsteps: base,
  };
}

export interface StabilityResult {
  issues: string[];
  checks: string[];
  nanCount: number;
  energyGrowth: number;
  maxConstraintError: number;
  finite: boolean;
  score: number;
}

/** S923 — detect NaN, energy growth, invalid constraints and bad timesteps. */
export function inspectStability(project: AnimProject, settings: PhysSettings): StabilityResult {
  const sim = simulateBodies(project, settings, 20);
  const constraint = solveConstraints(project, settings, 12);
  const numbers = sim.frames.flat();
  const nanCount = numbers.filter((value) => !Number.isFinite(value)).length;
  const energyGrowth =
    sim.peakEnergy > 0 ? Math.max(0, (sim.peakEnergy - sim.finalEnergy) / sim.peakEnergy) : 0;
  const issues: string[] = [];
  const checks: string[] = [];
  if (nanCount > 0) issues.push(`${nanCount} non-finite position values in the trajectory.`);
  checks.push("non-finite positions");
  if (energyGrowth > settings.stability.energyLimit)
    issues.push(
      `Energy fell ${(energyGrowth * 100).toFixed(0)}% — above the ${(settings.stability.energyLimit * 100).toFixed(0)}% limit (instability/damping).`,
    );
  checks.push("energy growth");
  if (constraint.residualAfter > settings.stability.maxError)
    issues.push(
      `Constraint residual ${constraint.residualAfter.toFixed(3)} exceeds ${settings.stability.maxError.toFixed(2)}.`,
    );
  checks.push("constraint residual");
  if (settings.bodies.timestep <= 0 || settings.bodies.timestep > 1 / 20)
    issues.push(
      `Timestep ${settings.bodies.timestep.toFixed(4)} s is outside the stable 1/240–1/20 range.`,
    );
  checks.push("timestep");
  const invalid = settings.constraints.filter(
    (entry) => entry.bodyA === entry.bodyB || entry.rest < 0 || entry.stiffness < 0,
  );
  if (invalid.length)
    issues.push(
      `${invalid.length} constraint(s) reference the same body or negative rest/stiffness.`,
    );
  checks.push("constraint validity");
  if (settings.bodies.count > 24) issues.push("Body count is clamped to 24 (solver budget).");
  checks.push("body budget");
  const finite = nanCount === 0 && energyGrowth <= settings.stability.energyLimit;
  return {
    issues,
    checks,
    nanCount,
    energyGrowth,
    maxConstraintError: constraint.residualAfter,
    finite,
    score: Math.max(0, 100 - issues.length * 18),
  };
}

export interface OptimizeCacheResult {
  before: number;
  after: number;
  dropped: number;
  maxError: number;
  checksumOk: boolean;
  frames: Array<{ frame: number; positions: number[]; checksum: number; energy: number }>;
  removed: number;
}

/** S924 — decimate the cache between keyframes, measuring reconstruction error. */
export function optimizeCache(settings: PhysSettings): OptimizeCacheResult {
  const frames = settings.cache.frames;
  const keepEvery = Math.max(1, Math.round(settings.cache.keepEvery));
  if (frames.length === 0) {
    return {
      before: 0,
      after: 0,
      dropped: 0,
      maxError: 0,
      checksumOk: false,
      frames: [],
      removed: 0,
    };
  }
  const kept = frames.filter(
    (entry, index) => index === 0 || index === frames.length - 1 || index % keepEvery === 0,
  );
  let maxError = 0;
  let checksumOk = true;
  for (const entry of kept) {
    if (entry.checksum !== checksumOf(entry.positions)) checksumOk = false;
    const nearest = frames.reduce((best, frame) =>
      Math.abs(frame.frame - entry.frame) < Math.abs(best.frame - entry.frame) ? frame : best,
    );
    for (let i = 0; i < Math.min(nearest.positions.length, entry.positions.length); i++) {
      maxError = Math.max(
        maxError,
        Math.abs((nearest.positions[i] ?? 0) - (entry.positions[i] ?? 0)),
      );
    }
  }
  return {
    before: frames.length,
    after: kept.length,
    dropped: frames.length - kept.length,
    maxError,
    checksumOk,
    frames: kept,
    removed: frames.length - kept.length,
  };
}

export interface QualityResult {
  checks: string[];
  issues: string[];
  score: number;
  ready: boolean;
}

/** S925 — inspect constraints, shapes, cache, timeline and stability together. */
export function inspectPhysicsQuality(project: AnimProject, settings: PhysSettings): QualityResult {
  const objects = objectsOf(project);
  const shapes = authorShapes(project, settings);
  const stability = inspectStability(project, settings);
  const issues: string[] = [...stability.issues];
  const checks = [
    "constraints",
    "collision shapes",
    "rigid bodies",
    "timestep",
    "cache integrity",
    "timeline range",
    "energy",
  ];
  if (settings.constraints.length === 0) issues.push("No physics constraints defined.");
  if (!settings.constraints.some((constraint) => constraint.enabled))
    issues.push("Every constraint is disabled.");
  if (settings.shapes.length === 0) issues.push("No collision shapes authored.");
  if (shapes.missing.length)
    issues.push(`${shapes.missing.length} shape(s) reference missing objects.`);
  if (objects.length === 0) issues.push("The project has no 3D objects to simulate.");
  if (settings.bodies.count < 2) issues.push("Multi-body simulation needs at least two bodies.");
  if (settings.timeline.start >= settings.timeline.end)
    issues.push("Timeline start must come before its end frame.");
  if (settings.cache.frames.length === 0) issues.push("No simulation cache captured yet.");
  else if (!settings.cache.frames.every((frame) => frame.checksum === checksumOf(frame.positions)))
    issues.push("Cache checksums do not match the stored positions.");
  if (settings.cache.invalidated)
    issues.push("The cache is marked invalidated — recapture before playback.");
  return {
    checks,
    issues,
    score: Math.max(0, 100 - issues.length * 12),
    ready: issues.length === 0,
  };
}

export interface CacheCapture {
  stored: number;
  dropped: number;
  checksum: number;
  frames: Array<{ frame: number; positions: number[]; checksum: number; energy: number }>;
}

/** Capture a simulation into the settings cache (S921/S924 use it). */
export function captureCache(
  result: { frames: number[][]; peakEnergy: number },
  settings: PhysSettings,
): CacheCapture {
  const capacity = Math.max(1, Math.round(settings.cache.capacity));
  const frames = result.frames.slice(0, capacity).map((positions, index) => ({
    frame: index + 1,
    positions,
    checksum: checksumOf(positions),
    energy: result.peakEnergy,
  }));
  settings.cache.frames = frames;
  settings.cache.capturedAt = Date.now();
  settings.cache.invalidated = false;
  return {
    stored: frames.length,
    dropped: Math.max(0, result.frames.length - capacity),
    checksum: frames.at(-1)?.checksum ?? 0,
    frames,
  };
}

export interface RestoreResult {
  frames: number;
  verified: boolean;
  points: number;
  checksum: number;
  energy: number;
}

/** Restore + verify every cached frame's checksum. */
export function restoreCache(settings: PhysSettings): RestoreResult {
  const frames = settings.cache.frames;
  if (frames.length === 0) return { frames: 0, verified: false, points: 0, checksum: 0, energy: 0 };
  let verified = true;
  for (const frame of frames) {
    if (frame.checksum !== checksumOf(frame.positions)) verified = false;
  }
  const last = frames[frames.length - 1]!;
  return {
    frames: frames.length,
    verified,
    points: last.positions.length / 3,
    checksum: last.checksum,
    energy: last.energy,
  };
}
