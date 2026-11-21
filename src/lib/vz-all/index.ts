/**
 * The whole VZ Animation feature catalogue, S001–S1700, in one list.
 *
 * Every id is present exactly once and belongs to exactly one category. Status
 * is per-batch honest metadata, never a claim:
 *  - "naming"   : S001–S1000, naming rows only, no dispatcher in this build
 *  - "done"     : a dispatcher answers and the tool works on real data
 *  - "partial"  : the computation runs but part of the workflow is not wired
 *  - "config"   : needs an AI key, capture device or service that is not set up
 *  - "blocked"  : needs infrastructure this build cannot provide
 *  - "planned"  : catalogue entry only, no implementation yet
 */
import type { AnimProject } from "../animation-studio/types";
import { VZ_FEATURES } from "../vz/registry";
import { runFeature } from "../vz/run";
import { VZ2_FEATURES, vz2Status } from "../vz-batch2/catalog";
import { contextFromProject as ctxVz2, sampleContext } from "../vz-batch2/project-source";
import { runVz2 } from "../vz-batch2/run";
import { runRenderId, RENDER_IDS } from "../vz-render/stage";
import { runSculptId, SCULPT_IDS } from "../vz-sculpt/stage";
import { VZ3_FEATURES, vz3Status } from "../vz-batch3/catalog";
import { contextFromProject as ctxVz3, emptyContext } from "../vz-batch3/project-source";
import { runVz3 } from "../vz-batch3/run";
import { BLOCK_REASON, VZ4_FEATURES, vz4Status } from "../vz-batch4/catalog";
import { buildContext as buildCtx4 } from "../vz-batch4/context";
import { runVz4 } from "../vz-batch4/run";
import {
  BLOCK_REASON as BLOCK_REASON5,
  FEATURE_NOTE,
  VZ5_FEATURES,
  vz5Status,
} from "../vz-batch5/catalog";
import { buildCtx5 } from "../vz-batch5/context";
import { runVz5 } from "../vz-batch5/run";
import { CATALOGUE_A } from "./catalog-a";
import { runVzAnim, vzAnimNote, vzAnimStatus } from "../vz-anim/run";
import { vzAudioNote } from "../vz-audio/rows";
import { vzSkinNote } from "../vz-skin/rows";
import { runVzShade, vzShadeStatus } from "../vz-shade/run";
import { runShade2, SHADE2_IDS, SHADE2_STATUS } from "../vz-shade/stage2";
import { runShade3, SHADE3_IDS, SHADE3_STATUS } from "../vz-light/stage3";
import { runVfx4, VFX4_IDS, VFX4_STATUS } from "../vz-vfx/stage4";
import { runPhys5, PHYS5_IDS, PHYS5_STATUS } from "../vz-phys/stage5";
import { runSim19Id } from "../vz-sim/stage19";
import { SIM19_IDS, SIM19_STATUS } from "../vz-sim/catalogue19";
import { runSim20Id } from "../vz-sim/stage20";
import { runSim2Id, SIM2_IDS } from "../vz-sim2/stage";
import { SIM20_IDS, SIM20_STATUS } from "../vz-sim/catalogue20";
import { STAGE1_FEATURES } from "../vz-stage1/catalog";
import { runStage1 } from "../vz-stage1/run";
import { STAGE2_ALL_FEATURES } from "../vz-stage2/catalog";
import { STAGE3_ALL_FEATURES } from "../vz-stage3/catalog";
import { runStage3 } from "../vz-stage3/run";
import { STAGE4A_FEATURES } from "../vz-stage4/catalog-1";
import { STAGE4B_FEATURES } from "../vz-stage4/catalog-2";
import { runStage4 } from "../vz-stage4/run";
import { runStage2 } from "../vz-stage2/run";

export type AllStatus = "done" | "partial" | "config" | "blocked" | "planned" | "naming";

export interface AllCategory {
  id: string;
  label: string;
  range: string;
  blurb: string;
  /** Verified categories have a dispatcher; naming categories do not. */
  verified: boolean;
}

export interface AllFeature {
  id: string;
  number: number;
  original: string;
  professional: string;
  easy: string;
  category: string;
  status: AllStatus;
  note?: string;
}

export const ALL_CATEGORIES: AllCategory[] = [
  {
    id: "rig",
    label: "Character Rigging & Inverse Kinematics",
    range: "S001–S065",
    blurb:
      "Stage 1: bones, hierarchy, FK/IK chains, skin weights and rig validation on the open character.",
    verified: true,
  },
  {
    id: "anim",
    label: "Keyframes, Retargeting & Deformation",
    range: "S066–S130",
    blurb: "Keyframe, clip, retarget and deformation maths on the open project's layers and rigs.",
    verified: true,
  },
  {
    id: "camera",
    label: "Cameras, Lighting & Rendering",
    range: "S131–S195",
    blurb: "Camera optics, lighting, shading and render-state maths over the stored settings.",
    verified: true,
  },
  {
    id: "proc",
    label: "Procedural Animation & Simulation",
    range: "S196–S250",
    blurb: "Deterministic CPU solvers for cloth, hair, fluid, particles, crowds and terrain.",
    verified: true,
  },
  {
    id: "rig2",
    label: "Neural Hands-On Rigging & Kinematics",
    range: "S251–S315",
    blurb:
      "Batch 2 stages 1–2: auto-rig, mirroring, constraints, blueprints, pose vault and rig health on the open character.",
    verified: true,
  },
  {
    id: "graph",
    label: "Advanced Graph Editing & Timeline Mastery",
    range: "S316–S380",
    blurb: "Naming catalogue only so far — later stages of batch 2 implement it.",
    verified: false,
  },
  {
    id: "render2",
    label: "Photonic Rendering & Ray-Traced Cinematics",
    range: "S381–S445",
    blurb:
      "CPU ray tracing, shadow rays, one-bounce GI, volume marching and a material compiler; the other render ids still store settings only.",
    verified: true,
  },
  {
    id: "sim2",
    label: "Real-Time Simulation & Multi-Agent Swarms",
    range: "S446–S500",
    blurb:
      "CPU cloth, hair, fur, wave, smoke, fire, crowd, fracture, debris and shockwave solvers with measured output.",
    verified: true,
  },
  {
    id: "b3",
    label: "Catalogue B · Batch 3",
    range: "S501–S750",
    blurb: "Batch 3 complete: rigging (S501–S625) and the timeline/keyframe toolkit (S626–S750).",
    verified: true,
  },
  {
    id: "b4",
    label: "Catalogue B · Batch 4",
    range: "S751–S1000",
    blurb:
      "Batch 4 stages 1–4: 2D drawing (S751–S775), the 3D modeling scene (S776–S800), the CPU shading core (S801–S825) and the shading workspace (S826–S850).",
    verified: true,
  },
  {
    id: "2d",
    label: "2D Drawing & Painting",
    range: "S1001–S1050",
    blurb: "Raster, vector, colour and brush engines with a real Run per tool.",
    verified: true,
  },
  {
    id: "3d",
    label: "3D Modelling & Sculpting",
    range: "S1051–S1100",
    blurb: "Mesh, brush, sculpt and deformation engines with a real Run per tool.",
    verified: true,
  },
  {
    id: "uv",
    label: "UV Mapping & Retopology",
    range: "S1101–S1150",
    blurb:
      "Quad remeshing, projection, pole reduction, unwrapping, packing, baking and texel-density maths.",
    verified: true,
  },
  {
    id: "director",
    label: "AI Anime Production Director",
    range: "S1151–S1200",
    blurb: "Script breakdown, continuity and planning over project data.",
    verified: true,
  },
  {
    id: "mocap",
    label: "Motion Capture & Performance",
    range: "S1201–S1250",
    blurb: "Keyframe, retargeting and cleanup maths on real clips.",
    verified: true,
  },
  {
    id: "face",
    label: "Facial Animation & Expression",
    range: "S1251–S1300",
    blurb: "Blendshape, viseme and gaze curves on project data.",
    verified: true,
  },
  {
    id: "comp",
    label: "Node Compositing",
    range: "S1301–S1350",
    blurb: "Pixel operators on frames decoded from the project.",
    verified: true,
  },
  {
    id: "track",
    label: "Rotoscoping & Camera Tracking",
    range: "S1351–S1400",
    blurb: "NCC tracking, mask propagation and homography.",
    verified: true,
  },
  {
    id: "sound",
    label: "Sound & Music Production",
    range: "S1401–S1450",
    blurb: "Biquad EQ, dynamics, reverb and loudness analysis.",
    verified: true,
  },
  {
    id: "edit",
    label: "Film Editing & Assembly",
    range: "S1451–S1500",
    blurb: "Scene, shot, timeline, cue and marker operations.",
    verified: true,
  },
  {
    id: "farm",
    label: "Render Farm & Distributed Rendering",
    range: "S1501–S1550",
    blurb: "Local render queue that really encodes; remote nodes need infrastructure.",
    verified: true,
  },
  {
    id: "pipe",
    label: "Industry Pipeline & Interoperability",
    range: "S1551–S1600",
    blurb: "File detection, conversion, packaging and validation.",
    verified: true,
  },
  {
    id: "collab",
    label: "Studio Collaboration",
    range: "S1601–S1650",
    blurb: "Local collaboration state in the project; servers are declared blocked.",
    verified: true,
  },
  {
    id: "qa",
    label: "Automated Animation QA",
    range: "S1651–S1700",
    blurb: "Real scanners over project data, stored runs and honest scores.",
    verified: true,
  },
];

const CATEGORY_BY_NUMBER = (n: number): string =>
  n <= 65
    ? "rig"
    : n <= 130
      ? "anim"
      : n <= 195
        ? "camera"
        : n <= 250
          ? "proc"
          : n <= 315
            ? "rig2"
            : n <= 380
              ? "graph"
              : n <= 445
                ? "render2"
                : n <= 500
                  ? "sim2"
                  : n <= 750
                    ? "b3"
                    : n <= 1000
                      ? "b4"
                      : n <= 1050
                        ? "2d"
                        : n <= 1100
                          ? "3d"
                          : n <= 1150
                            ? "uv"
                            : n <= 1200
                              ? "director"
                              : n <= 1250
                                ? "mocap"
                                : n <= 1300
                                  ? "face"
                                  : n <= 1350
                                    ? "comp"
                                    : n <= 1400
                                      ? "track"
                                      : n <= 1450
                                        ? "sound"
                                        : n <= 1500
                                          ? "edit"
                                          : n <= 1550
                                            ? "farm"
                                            : n <= 1600
                                              ? "pipe"
                                              : n <= 1650
                                                ? "collab"
                                                : "qa";

function build(): AllFeature[] {
  const list: AllFeature[] = [];
  const stage1 = new Map(STAGE1_FEATURES.map((feature) => [feature.id, feature]));
  const stage2 = new Map(STAGE2_ALL_FEATURES.map((feature) => [feature.id, feature]));
  const stage3 = new Map(STAGE3_ALL_FEATURES.map((feature) => [feature.id, feature]));
  const stage4 = new Map(
    [...STAGE4A_FEATURES, ...STAGE4B_FEATURES].map((feature) => [feature.id, feature]),
  );
  for (const row of CATALOGUE_A) {
    const number = Number(row.id.slice(1));
    const implemented =
      stage1.get(row.id) ?? stage2.get(row.id) ?? stage3.get(row.id) ?? stage4.get(row.id);
    if (implemented) {
      list.push({
        id: row.id,
        number,
        original: implemented.original,
        professional: implemented.professional,
        easy: implemented.easy,
        category: CATEGORY_BY_NUMBER(number),
        status: implemented.status,
        ...(vzSkinNote(row.id) ?? implemented.note
          ? { note: vzSkinNote(row.id) ?? implemented.note! }
          : {}),
      });
      continue;
    }
    const animStatus =
      vzAnimStatus(row.id) ??
      vzShadeStatus(row.id) ??
      (SHADE2_IDS.includes(row.id) ? SHADE2_STATUS[row.id] : undefined) ??
      (SHADE3_IDS.includes(row.id) ? SHADE3_STATUS[row.id] : undefined) ??
      (VFX4_IDS.includes(row.id) ? VFX4_STATUS[row.id] : undefined) ??
      (PHYS5_IDS.includes(row.id) ? PHYS5_STATUS[row.id] : undefined) ??
      (SIM19_IDS.includes(row.id) ? SIM19_STATUS[row.id] : undefined) ??
      (SIM20_IDS.includes(row.id) ? SIM20_STATUS[row.id] : undefined);
    list.push({
      ...row,
      number,
      category: CATEGORY_BY_NUMBER(number),
      status: animStatus ?? "naming",
      note:
        vzAnimNote(row.id) ??
        vzAudioNote(row.id) ??
        (animStatus === "done"
          ? SIM20_IDS.includes(row.id)
            ? "Runs in the Stage 20 workspace: measured solver output or orchestrator report over the open project."
            : SIM19_IDS.includes(row.id)
              ? "Runs in the Stage 19 simulation workspace with measured CPU solver output on the open project."
              : "Runs in the shading workspace: real render, shader graph or composite output over the open project."
          : animStatus
            ? SIM20_IDS.includes(row.id)
              ? "Real CPU implementation; the GPU, volumetric, exact-Voronoi or autonomy part of the title is not implemented."
              : SIM19_IDS.includes(row.id)
                ? "Real CPU simulation output; the GPU, compiled-shader or mesh part of the title is not implemented."
                : "Real CPU shading maths on the open project; the ray-tracing and wavefront paths have no GPU backend yet."
            : "Naming row only: this build has no engine, dispatcher or workspace for this id yet."),
    });
  }
  for (const feature of VZ_FEATURES) {
    const number = Number(feature.id.slice(1));
    list.push({
      id: feature.id,
      number,
      original: feature.original,
      professional: feature.professional,
      easy: feature.easy,
      category: CATEGORY_BY_NUMBER(number),
      status: feature.status,
      ...(feature.note ? { note: feature.note } : {}),
    });
  }
  for (const feature of VZ2_FEATURES) {
    list.push({
      id: feature.id,
      number: Number(feature.id.slice(1)),
      original: feature.original,
      professional: feature.professional,
      easy: feature.easy,
      category: CATEGORY_BY_NUMBER(Number(feature.id.slice(1))),
      status: vz2Status(feature.id),
    });
  }
  for (const feature of VZ3_FEATURES) {
    list.push({
      id: feature.id,
      number: Number(feature.id.slice(1)),
      original: feature.original,
      professional: feature.professional,
      easy: feature.easy,
      category: CATEGORY_BY_NUMBER(Number(feature.id.slice(1))),
      status: vz3Status(feature.id),
    });
  }
  for (const feature of VZ4_FEATURES) {
    const status = vz4Status(feature.id);
    const reason = BLOCK_REASON[feature.id];
    list.push({
      id: feature.id,
      number: Number(feature.id.slice(1)),
      original: feature.original,
      professional: feature.professional,
      easy: feature.easy,
      category: CATEGORY_BY_NUMBER(Number(feature.id.slice(1))),
      status,
      ...(reason ? { note: reason } : {}),
    });
  }
  for (const feature of VZ5_FEATURES) {
    const status = vz5Status(feature.id);
    const note = BLOCK_REASON5[feature.id] ?? FEATURE_NOTE[feature.id];
    list.push({
      id: feature.id,
      number: Number(feature.id.slice(1)),
      original: feature.advanced,
      professional: feature.professional,
      easy: feature.easy,
      category: CATEGORY_BY_NUMBER(Number(feature.id.slice(1))),
      status,
      ...(note ? { note } : {}),
    });
  }
  return list.sort((a, b) => a.number - b.number);
}

export const ALL_FEATURES: AllFeature[] = build();
export const ALL_BY_ID = new Map(ALL_FEATURES.map((feature) => [feature.id, feature]));

export const STATUS_LABEL: Record<AllStatus, string> = {
  done: "Ready",
  partial: "Partial",
  config: "Needs service",
  blocked: "Blocked",
  planned: "Planned",
  naming: "Naming only",
};

export function allStatusCounts(features: AllFeature[] = ALL_FEATURES): Record<AllStatus, number> {
  const counts: Record<AllStatus, number> = {
    done: 0,
    partial: 0,
    config: 0,
    blocked: 0,
    planned: 0,
    naming: 0,
  };
  for (const feature of features) counts[feature.status] += 1;
  return counts;
}

export function categoryFeatures(categoryId: string): AllFeature[] {
  return ALL_FEATURES.filter((feature) => feature.category === categoryId);
}

export function categoryCounts(categoryId: string): Record<AllStatus, number> {
  return allStatusCounts(categoryFeatures(categoryId));
}

export function searchAll(features: AllFeature[], query: string): AllFeature[] {
  const q = query.trim().toLowerCase();
  if (!q) return features;
  return features.filter((feature) =>
    [feature.id, feature.easy, feature.professional, feature.original].some((value) =>
      value.toLowerCase().includes(q),
    ),
  );
}

export interface AnyRun {
  ok: boolean;
  message: string;
  note?: string | undefined;
  source: "engine" | "project" | "sample" | "none";
  /** Stage 1 mutations: apply to the project and save it. */
  apply?: ((project: AnimProject) => void) | undefined;
  /** A downloadable artifact a tool produced (CSV / JSON / PNG data URL). */
  file?: { name: string; mime: string; body: string } | undefined;
  /** Several artifacts, e.g. one PNG per exported render channel. */
  files?: Array<{ name: string; mime: string; body: string }> | undefined;
}

/** Download href for a tool artifact, whether it is text or a data URL. */
export function fileHref(file: { mime: string; body: string }): string {
  if (file.body.startsWith("data:")) return file.body;
  return `data:${file.mime};charset=utf-8,${encodeURIComponent(file.body)}`;
}

const missing = (id: string): AnyRun => ({
  ok: false,
  message: `No handler answers ${id} in this build.`,
  source: "none",
});
const needProject = (id: string): AnyRun => ({
  ok: false,
  message: `${id} needs an open project: it reads the scenes, shots, cues or files you have.`,
  source: "none",
});

/** Runs one tool through its real dispatcher; never fabricates a result. */
export async function runAnyFeature(
  id: string,
  project: AnimProject | null,
  opts: { text?: string; character?: string } = {},
): Promise<AnyRun> {
  const feature = ALL_BY_ID.get(id);
  if (!feature) return { ok: false, message: `Unknown feature id ${id}.`, source: "none" };
  const n = feature.number;
  try {
    if (n <= 25) {
      if (!project) return needProject(id);
      const out = runStage1(id, project, opts);
      if (!out) return missing(id);
      return {
        ok: true,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: "project",
        ...(out.apply ? { apply: out.apply } : {}),
      };
    }
    if (n >= 381 && n <= 445 && (RENDER_IDS as readonly string[]).includes(id)) {
      if (!project) return needProject(id);
      const out = runRenderId(id, project, opts);
      if (!out) return missing(id);
      const details = out.details.map((detail) => `${detail.label}: ${detail.value}`).join(" · ");
      return {
        ok: true,
        message: out.summary,
        ...(details || out.note ? { note: [out.note, details].filter(Boolean).join(" — ") } : {}),
        source: "engine",
      };
    }
    if (n >= 446 && n <= 500 && (SIM2_IDS as readonly string[]).includes(id)) {
      if (!project) return needProject(id);
      const sim2 = runSim2Id(id);
      if (!sim2) return missing(id);
      return { ok: sim2.ok, message: sim2.message, source: "engine" };
    }
    if (n >= 251 && n <= 750) {
      if (!project) return needProject(id);
      if (feature.status === "planned")
        return {
          ok: false,
          message: `${feature.easy} is planned: ${feature.note ?? "no implementation yet."}`,
          source: "none",
        };
      const out = n >= 501 ? runStage3(id, project, opts) : runStage2(id, project, opts);
      if (!out) return missing(id);
      return {
        ok: true,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: "project",
        ...(out.apply ? { apply: out.apply } : {}),
        ...(out.files?.length ? { files: out.files } : {}),
      };
    }
    if (n >= 751 && n <= 800) {
      if (!project) return needProject(id);
      const out = runStage4(id, project, opts);
      if (!out) return missing(id);
      return {
        ok: true,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: "project",
        ...(out.apply ? { apply: out.apply } : {}),
        ...(out.files?.length ? { files: out.files } : {}),
      };
    }
    if (n >= 26 && n <= 250) {
      if (!project) return needProject(id);
      const out = runVzAnim(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: out.ok,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: "project",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n >= 801 && n <= 825) {
      if (!project) return needProject(id);
      const out = runVzShade(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: out.ok,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: "engine",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n >= 826 && n <= 850) {
      if (!project) return needProject(id);
      const out = runShade2(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: true,
        message: out.summary,
        ...(out.details.length ? { note: out.details.join(" · ") } : {}),
        source: "engine",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n >= 851 && n <= 875) {
      if (!project) return needProject(id);
      const out = runShade3(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: true,
        message: out.summary,
        ...(out.details.length ? { note: out.details.join(" · ") } : {}),
        source: "engine",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n >= 876 && n <= 900) {
      if (!project) return needProject(id);
      const out = runVfx4(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: true,
        message: out.summary,
        ...(out.details.length ? { note: out.details.join(" · ") } : {}),
        source: "engine",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n >= 901 && n <= 925) {
      if (!project) return needProject(id);
      const out = runPhys5(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: true,
        message: out.summary,
        ...(out.details.length ? { note: out.details.join(" · ") } : {}),
        source: "engine",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n >= 926 && n <= 975) {
      if (!project) return needProject(id);
      const out = runSim19Id(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: true,
        message: out.summary,
        ...(out.details.length ? { note: out.details.join(" · ") } : {}),
        source: "engine",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n >= 976 && n <= 1000) {
      if (!project) return needProject(id);
      const out = runSim20Id(id, project);
      if (!out) return missing(id);
      const apply = out.apply;
      return {
        ok: true,
        message: out.summary,
        ...(out.details.length ? { note: out.details.join(" · ") } : {}),
        source: "engine",
        ...(apply ? { apply: (fresh: AnimProject) => apply(fresh) } : {}),
      };
    }
    if (n <= 1000)
      return {
        ok: false,
        message: `S${n} is outside the implemented range of the original 1,000-feature catalogue.`,
        note: feature.note,
        source: "none",
      };
    if (n >= 1051 && n <= 1100 && SCULPT_IDS.includes(id)) {
      if (!project) return needProject(id);
      const out = runSculptId(id, project, opts);
      if (!out) return missing(id);
      return {
        ok: true,
        message: out.summary,
        ...(out.apply ? { apply: out.apply } : {}),
        source: "project",
      };
    }
    if (n <= 1150) {
      const out = runFeature(id);
      return { ok: out.ok, message: out.message, source: "engine" };
    }
    if (n <= 1300) {
      if (feature.status === "planned")
        return {
          ok: false,
          message: `${feature.easy} is planned: no implementation yet.`,
          source: "none",
        };
      const out = runVz2(
        id,
        project
          ? ctxVz2(project as unknown as Parameters<typeof ctxVz2>[0])
          : sampleContext("No project open"),
      );
      if (!out) return missing(id);
      return {
        ok: true,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: out.source,
        ...(out.apply ? { apply: (fresh: AnimProject) => void out.apply!.run(fresh) } : {}),
        ...(out.file
          ? { file: { name: out.file.name, mime: out.file.mime, body: out.file.body } }
          : {}),
      };
    }
    if (n <= 1450) {
      if (feature.status === "planned")
        return {
          ok: false,
          message: `${feature.easy} is planned: no implementation yet.`,
          source: "none",
        };
      const out = runVz3(id, project ? ctxVz3(project) : emptyContext("No project open"));
      if (!out) return missing(id);
      return {
        ok: true,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: out.source,
      };
    }
    if (n <= 1600) {
      if (!project) return needProject(id);
      if (feature.status === "blocked")
        return {
          ok: false,
          message: `${feature.easy} is blocked in this build.`,
          note: feature.note,
          source: "none",
        };
      const out = await runVz4(id, buildCtx4(project), project, {});
      if (!out) return missing(id);
      return {
        ok: true,
        message: out.summary,
        ...(out.note ? { note: out.note } : {}),
        source: "project",
      };
    }
    if (!project) return needProject(id);
    if (feature.status === "blocked")
      return {
        ok: false,
        message: `${feature.easy} is blocked in this build.`,
        note: feature.note,
        source: "none",
      };
    const out = await runVz5(id, buildCtx5(project), project, {});
    return {
      ok: true,
      message: out.summary,
      ...(out.note ? { note: out.note } : {}),
      source: "project",
    };
  } catch (error) {
    return {
      ok: false,
      message: `${id} threw: ${error instanceof Error ? error.message : String(error)}`,
      source: "none",
    };
  }
}
