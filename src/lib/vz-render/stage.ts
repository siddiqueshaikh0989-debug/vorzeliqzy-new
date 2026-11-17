/**
 * S381–S445 render and viewport tool runners.
 *
 * Each id performs a real CPU render pass over the open project's mesh (see
 * `engine.ts`) and reports the measured result. These tools are read-only: they
 * render and measure, they do not rewrite the project. Parameters come from the
 * optional text field (`resolution`, `samples`, `steps`, `nodes`, `graph`).
 */
import type { AnimProject } from "../animation-studio/types";
import type { Stage1Options, Stage1Result } from "../vz-stage1/run";
import { RENDER_IDS, renderOutcome, type RenderOptions } from "./engine";

export { RENDER_IDS };

const num = (text: string | undefined, key: string): number | undefined => {
  const match = new RegExp(`${key}\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)`, "i").exec(text ?? "");
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : undefined;
};

const nodesFrom = (text: string | undefined): string[] => {
  const list = /nodes?\s*[:=]?\s*([a-z0-9_, -]+)/i.exec(text ?? "");
  if (!list) return [];
  return list[1]!
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
};

const graphFrom = (text: string | undefined): string[] => {
  const graph = /(?:graph|expr)\s*:?\s*(.+)$/i.exec(text ?? "");
  if (!graph) return [];
  return graph[1]!
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean);
};

export const renderOptions = (text: string | undefined): RenderOptions => {
  const nodes = [...nodesFrom(text), ...graphFrom(text)];
  const options: RenderOptions = {};
  const resolution = num(text, "resolution");
  if (resolution !== undefined) options.resolution = resolution;
  const samples = num(text, "samples");
  if (samples !== undefined) options.samples = samples;
  const steps = num(text, "steps");
  if (steps !== undefined) options.steps = steps;
  if (nodes.length) options.nodes = nodes;
  return options;
};

const NOTE =
  "CPU render pass at preview resolution; there is no GPU, hardware ray-tracing or spectral-light device in this build.";

const NO_GEOMETRY: Stage1Result = {
  summary: "No 3D geometry yet: add an object to the scene before rendering it.",
  details: [{ label: "Triangles", value: "0" }],
  note: NOTE,
};

export function runRenderId(
  id: string,
  project: AnimProject,
  opts: Stage1Options = {},
): Stage1Result | null {
  if (!(RENDER_IDS as readonly string[]).includes(id)) return null;
  const report = renderOutcome(id, project, renderOptions(opts.text));
  if (!report) return NO_GEOMETRY;
  return { summary: report.summary, details: report.details, note: NOTE };
}

export const hasRenderHandler = (id: string): boolean =>
  (RENDER_IDS as readonly string[]).includes(id);

export const RENDER_HANDLERS: Record<
  string,
  (project: AnimProject, opts: Stage1Options) => Stage1Result
> = Object.fromEntries(
  RENDER_IDS.map((id) => [
    id,
    (project: AnimProject, opts: Stage1Options) => runRenderId(id, project, opts) as Stage1Result,
  ]),
);
