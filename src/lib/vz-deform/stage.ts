/**
 * S328–S374 lattice, cage and space-warp tool runners.
 *
 * Every runner previews on a copy of the project (read-only result) and hands
 * back `apply`, which the caller runs on a freshly read project before saving.
 */
import type { AnimProject } from "../animation-studio/types";
import type { Stage1Result, Stage1Options } from "../vz-stage1/run";
import {
  applyBend,
  applyCage,
  applyLattice,
  applyStretch,
  applyTaper,
  applyTwist,
  applyVolumetric,
  applyWarp,
  type DeformOptions,
  type DeformReport,
} from "./engine";

const num = (text: string | undefined, key: string, fallback: number) => {
  const match = new RegExp(`${key}\\s*[:=]?\\s*(-?\\d+(?:\\.\\d+)?)`, "i").exec(text ?? "");
  const value = match ? Number(match[1]) : NaN;
  return Number.isFinite(value) ? value : fallback;
};

const objectName = (text: string | undefined): string | undefined => {
  const match = /object\s*[:=]?\s*"?([\w .-]+?)"?$/im.exec(text ?? "");
  return match ? match[1]!.trim() : undefined;
};

const optionsFor = (
  text: string | undefined,
  strength: number,
  angle: number,
  frequency: number,
): DeformOptions => ({
  object: objectName(text),
  strength: num(text, "strength", strength),
  angle: num(text, "angle", angle),
  frequency: num(text, "freq", frequency),
});

const describe = (report: DeformReport, what: string): Stage1Result => ({
  summary: `${what}: ${report.moved}/${report.vertices} vertices moved on “${report.object}”, max ${report.maxDisplacement.toFixed(2)} units.`,
  details: [
    { label: "Object", value: report.object },
    { label: "Vertices", value: String(report.vertices) },
    { label: "Moved", value: String(report.moved) },
    { label: "Max displacement", value: `${report.maxDisplacement.toFixed(3)} units` },
    { label: "Mean displacement", value: `${report.meanDisplacement.toFixed(3)} units` },
    {
      label: "Bounding volume",
      value: `${report.bboxBefore.toFixed(2)} → ${report.bboxAfter.toFixed(2)}`,
    },
  ],
});

const empty = (): Stage1Result => ({
  summary: "Add a mesh object in the 3D workspace before deforming.",
  details: [{ label: "Meshes", value: "0" }],
});

const clone = (project: AnimProject): AnimProject =>
  JSON.parse(JSON.stringify(project)) as AnimProject;

const runWith = (
  project: AnimProject,
  make: (target: AnimProject, persist: boolean) => DeformReport | null,
  what: string,
): Stage1Result => {
  const preview = make(clone(project), false);
  if (!preview) return empty();
  if (preview.moved === 0) {
    return {
      summary: `${what}: the mesh is already at this deformation's neutral state.`,
      details: [
        { label: "Object", value: preview.object },
        { label: "Moved", value: "0" },
      ],
    };
  }
  return {
    ...describe(preview, what),
    apply: (target) => {
      make(target, true);
    },
  };
};

export function runDeformId(
  id: string,
  project: AnimProject,
  opts: Stage1Options = {},
): Stage1Result | null {
  switch (id) {
    case "S328": {
      const text = opts.text;
      const corner = Math.round(num(text, "corner", 1));
      return runWith(
        project,
        (target, persist) => applyCage(target, optionsFor(text, 55, 0, 3), corner, persist),
        "Non-Euclidean cage",
      );
    }
    case "S329": {
      const text = opts.text;
      const options = optionsFor(text, 40, 25, 3);
      return runWith(
        project,
        (target, persist) => {
          const bent = applyBend(target, options, "y", persist);
          const twisted = applyTwist(target, options, "y", persist);
          const tapered = applyTaper(target, options, persist);
          return applyStretch(target, options, persist) ?? tapered ?? twisted ?? bent;
        },
        "Volume bend/twist/taper/stretch",
      );
    }
    case "S343": {
      const text = opts.text;
      return runWith(
        project,
        (target, persist) => applyLattice(target, optionsFor(text, 35, 0, 3), persist),
        "Deformation lattice",
      );
    }
    case "S344": {
      const text = opts.text;
      return runWith(
        project,
        (target, persist) => applyVolumetric(target, optionsFor(text, 30, 0, 3), persist),
        "Volumetric deformer",
      );
    }
    case "S359": {
      const text = opts.text;
      const corner = Math.round(num(text, "corner", 5));
      return runWith(
        project,
        (target, persist) => applyCage(target, optionsFor(text, 70, 0, 3), corner, persist),
        "Cage sculptor",
      );
    }
    case "S360": {
      const text = opts.text;
      const options = optionsFor(text, 45, 35, 3);
      return runWith(
        project,
        (target, persist) =>
          applyTwist(target, options, "y", persist) ?? applyBend(target, options, "y", persist),
        "Bend & twist",
      );
    }
    case "S373": {
      const text = opts.text;
      return runWith(
        project,
        (target, persist) => applyWarp(target, optionsFor(text, 45, 0, 2), persist),
        "Mesh warp",
      );
    }
    case "S374": {
      const text = opts.text;
      const options = optionsFor(text, 35, 0, 3);
      return runWith(
        project,
        (target, persist) =>
          applyTaper(target, options, persist) ?? applyStretch(target, options, persist),
        "Stretch & taper",
      );
    }
    default:
      return null;
  }
}

export const DEFORM_HANDLERS: Record<
  string,
  (project: AnimProject, opts: Stage1Options) => Stage1Result
> = Object.fromEntries(
  ["S328", "S329", "S343", "S344", "S359", "S360", "S373", "S374"].map((id) => [
    id,
    (project: AnimProject, opts: Stage1Options) => runDeformId(id, project, opts) as Stage1Result,
  ]),
);
