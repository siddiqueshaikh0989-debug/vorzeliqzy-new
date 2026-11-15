/**
 * S826–S850 — shader graph and composite graph engines.
 *
 * A small but real data-flow engine: nodes are validated (unknown kinds,
 * duplicate ids, cycles, dangling inputs, multiple outputs), compiled into a
 * topological order and evaluated per pixel/material. The composite engine
 * masks, blends and grades real rendered channels; nothing is a stored flag.
 */
import type { CompositeNode, ShadeLink, ShadeNode, ShadeSettings } from "./settings";
import type { Img } from "../vz-batch3/imaging";
import { blend as blendImages, makeImage, tonemap } from "../vz-batch3/imaging";

export interface GraphIssue {
  node: string;
  message: string;
}

export interface GraphCompile {
  ok: boolean;
  order: string[];
  issues: GraphIssue[];
  outputId: string | null;
}

const KNOWN: ShadeNode["kind"][] = [
  "constant",
  "param",
  "mix",
  "fresnel",
  "ramp",
  "toon",
  "group",
  "output",
];

export function validateGraph(graph: { nodes: ShadeNode[]; links: ShadeLink[] }): GraphCompile {
  const issues: GraphIssue[] = [];
  const byId = new Map<string, ShadeNode>();
  for (const node of graph.nodes) {
    if (byId.has(node.id)) issues.push({ node: node.id, message: `duplicate node id ${node.id}` });
    if (!KNOWN.includes(node.kind))
      issues.push({ node: node.id, message: `unknown node kind ${String(node.kind)}` });
    byId.set(node.id, node);
  }
  const outputs = graph.nodes.filter((node) => node.kind === "output");
  if (outputs.length === 0)
    issues.push({ node: "-", message: "no output node: add a Surface output" });
  if (outputs.length > 1)
    issues.push({ node: "-", message: `${outputs.length} output nodes: merge them into one` });

  const incoming = new Map<string, ShadeLink[]>();
  for (const link of graph.links) {
    if (!byId.has(link.from))
      issues.push({ node: link.from, message: `link from missing node ${link.from}` });
    if (!byId.has(link.to))
      issues.push({ node: link.to, message: `link to missing node ${link.to}` });
    incoming.set(link.to, [...(incoming.get(link.to) ?? []), link]);
  }
  for (const node of graph.nodes) {
    const inputs = incoming.get(node.id) ?? [];
    if (node.kind === "output" && inputs.length === 0)
      issues.push({ node: node.id, message: "output node has no input" });
    if (node.kind === "mix" && inputs.length < 2)
      issues.push({ node: node.id, message: `mix node needs 2 inputs, has ${inputs.length}` });
    if (
      (node.kind === "constant" || node.kind === "param" || node.kind === "fresnel") &&
      inputs.length > 0
    ) {
      issues.push({ node: node.id, message: `${node.kind} node must not take inputs` });
    }
  }

  /* cycle detection + topological order (Kahn) */
  const indegree = new Map<string, number>();
  const children = new Map<string, string[]>();
  for (const node of graph.nodes) indegree.set(node.id, 0);
  for (const link of graph.links) {
    if (!byId.has(link.from) || !byId.has(link.to)) continue;
    indegree.set(link.to, (indegree.get(link.to) ?? 0) + 1);
    children.set(link.from, [...(children.get(link.from) ?? []), link.to]);
  }
  const queue = [...indegree.entries()].filter(([, degree]) => degree === 0).map(([id]) => id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const child of children.get(id) ?? []) {
      const degree = (indegree.get(child) ?? 1) - 1;
      indegree.set(child, degree);
      if (degree === 0) queue.push(child);
    }
  }
  if (order.length !== graph.nodes.length) {
    const cyclic = graph.nodes.filter((node) => !order.includes(node.id));
    issues.push({
      node: cyclic[0]?.id ?? "-",
      message: `graph has a cycle through ${cyclic
        .map((node) => node.name)
        .slice(0, 3)
        .join(" → ")}`,
    });
  }
  return {
    ok: issues.length === 0 && outputs.length === 1,
    order,
    issues,
    outputId: outputs[0]?.id ?? null,
  };
}

export function compileGraph(settings: ShadeSettings): GraphCompile {
  const result = validateGraph(settings.graph);
  settings.graph.compiledAt = result.ok ? Date.now() : null;
  settings.graph.compileError = result.ok
    ? null
    : result.issues.map((issue) => issue.message).join("; ");
  return result;
}

export interface ShadeInputs {
  facing: number;
  brightness: number;
  roughness: number;
}

/** Evaluates the compiled graph for one shading sample. */
export function evalGraph(settings: ShadeSettings, input: ShadeInputs): number {
  const compiled = validateGraph(settings.graph);
  if (!compiled.ok) return 0;
  const byId = new Map(settings.graph.nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, string[]>();
  for (const link of settings.graph.links)
    incoming.set(link.to, [...(incoming.get(link.to) ?? []), link.from]);
  const values = new Map<string, number>();
  for (const id of compiled.order) {
    const node = byId.get(id);
    if (!node) continue;
    const inputs = (incoming.get(id) ?? []).map((from) => values.get(from) ?? 0);
    const mean = inputs.length ? inputs.reduce((a, b) => a + b, 0) / inputs.length : 0;
    switch (node.kind) {
      case "constant":
        values.set(id, node.value);
        break;
      case "param":
        values.set(id, node.value * (0.5 + input.brightness));
        break;
      case "fresnel":
        values.set(id, Math.pow(1 - Math.max(0, Math.min(1, input.facing)), 1.5 + node.value));
        break;
      case "ramp":
        values.set(id, node.value + input.brightness * (1 - node.value));
        break;
      case "toon": {
        const bands = Math.max(2, Math.round(1 + node.value * 7));
        values.set(id, Math.floor(input.brightness * bands) / bands);
        break;
      }
      case "mix":
        values.set(id, mean * (0.25 + node.value * 1.5));
        break;
      case "group":
        values.set(id, mean);
        break;
      case "output":
        values.set(id, inputs[0] ?? mean);
        break;
      default:
        values.set(id, 0);
    }
  }
  return compiled.outputId ? (values.get(compiled.outputId) ?? 0) : 0;
}

export interface CompositeLayers {
  beauty: Img;
  depth: Img;
  normal: Img;
  ink: Img;
  masks: Record<string, Uint8Array>;
}

export interface CompositeResult {
  img: Img;
  applied: string[];
  maskedPixels: number;
}

const grayImage = (mask: Uint8Array, w: number, h: number): Img => {
  const img: Img = { w, h, data: new Float32Array(w * h * 4) };
  for (let i = 0; i < mask.length; i++) {
    const value = mask[i] ? 1 : 0;
    img.data[i * 4] = value;
    img.data[i * 4 + 1] = value;
    img.data[i * 4 + 2] = value;
    img.data[i * 4 + 3] = 1;
  }
  return img;
};

/** Runs the stored composite node list over real channels and returns pixels. */
export function runComposite(settings: ShadeSettings, layers: CompositeLayers): CompositeResult {
  const nodes = settings.composite.nodes.filter((node) => node.enabled);
  const applied: string[] = [];
  let current: Img = layers.beauty;
  let maskedPixels = 0;
  for (const node of nodes) {
    if (node.kind === "output") {
      applied.push(node.name);
      continue;
    }
    const source = node.source.startsWith("aov:") ? node.source.slice(4) : node.source;
    if (node.kind === "render") {
      current = layers.beauty;
      applied.push(node.name);
      continue;
    }
    if (node.kind === "aov") {
      const img =
        source === "depth" ? layers.depth : source === "normal" ? layers.normal : layers.ink;
      current = blendImages(
        current,
        img,
        node.mode as Parameters<typeof blendImages>[2],
        node.opacity,
      );
      applied.push(`${node.name} (${source})`);
      continue;
    }
    if (node.kind === "mask") {
      const maskName = source.replace(/^object:/, "");
      const mask = layers.masks[maskName];
      if (!mask) continue;
      maskedPixels += mask.reduce((sum, value) => sum + value, 0);
      const m = grayImage(mask, current.w, current.h);
      current = blendImages(current, m, "multiply", node.opacity);
      applied.push(`${node.name} (${maskName})`);
      continue;
    }
    if (node.kind === "grade") {
      current = tonemap(current, 1 + node.opacity);
      applied.push(node.name);
      continue;
    }
    if (node.kind === "blend") {
      const partner =
        source === "ink" ? layers.ink : source === "normal" ? layers.normal : layers.depth;
      current = blendImages(
        current,
        partner,
        node.mode as Parameters<typeof blendImages>[2],
        node.opacity,
      );
      applied.push(`${node.name} (${node.mode})`);
    }
  }
  return { img: current, applied, maskedPixels };
}

export function addNode(settings: ShadeSettings, node: ShadeNode) {
  settings.graph.nodes.push(node);
  return node;
}

export function removeNode(settings: ShadeSettings, id: string) {
  settings.graph.nodes = settings.graph.nodes.filter((node) => node.id !== id);
  settings.graph.links = settings.graph.links.filter((link) => link.from !== id && link.to !== id);
}

export function connectNodes(
  settings: ShadeSettings,
  from: string,
  to: string,
): { ok: boolean; message: string } {
  const exists =
    settings.graph.nodes.some((node) => node.id === from) &&
    settings.graph.nodes.some((node) => node.id === to);
  if (!exists) return { ok: false, message: "Both nodes must exist before they can be connected." };
  if (from === to) return { ok: false, message: "A node cannot feed itself." };
  if (settings.graph.links.some((link) => link.from === from && link.to === to))
    return { ok: false, message: "That link already exists." };
  settings.graph.links.push({ from, to });
  const compiled = validateGraph(settings.graph);
  if (!compiled.ok) {
    settings.graph.links = settings.graph.links.filter(
      (link) => !(link.from === from && link.to === to),
    );
    return {
      ok: false,
      message: `Connection rejected: ${compiled.issues[0]?.message ?? "invalid graph"}`,
    };
  }
  return { ok: true, message: `Connected ${from} → ${to}.` };
}

export function groupNodes(settings: ShadeSettings, ids: string[], group: string): number {
  let changed = 0;
  for (const node of settings.graph.nodes) {
    if (!ids.includes(node.id)) continue;
    node.group = group;
    changed += 1;
  }
  return changed;
}

export function channelsToImages(width: number, height: number) {
  return makeImage(width, height, () => [0, 0, 0, 1]);
}

export const compositeNodeSummary = (node: CompositeNode) =>
  `${node.name} (${node.kind}${node.source ? ` ← ${node.source}` : ""})`;
