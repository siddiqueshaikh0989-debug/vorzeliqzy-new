/**
 * Batch 5 dispatcher (S1601–S1700).
 *
 * Routes a feature id to its real handler. Blocked ids return the catalogue's
 * dependency explanation; ids with no handler are reported as a mismatch rather
 * than being silently treated as working.
 */
import type { AnimProject } from "../animation-studio/types";
import { BLOCK_REASON, STATUS_LABEL, vz5Status } from "./catalog";
import { type B5Options, type B5Result, type Ctx5 } from "./context";
import { COLLAB_A } from "./collab";
import { COLLAB_B } from "./collab2";
import { QA_A } from "./qa";
import { QA_B } from "./qa2";

type Handler = (ctx: Ctx5, project: AnimProject, opts: B5Options) => B5Result | Promise<B5Result>;

export const VZ5_HANDLERS: Record<string, Handler> = { ...COLLAB_A, ...COLLAB_B, ...QA_A, ...QA_B };

export function hasVz5Handler(id: string): boolean {
  return typeof VZ5_HANDLERS[id] === "function";
}

export function implementedIds(): string[] {
  return Object.keys(VZ5_HANDLERS).sort();
}

export async function runVz5(
  id: string,
  ctx: Ctx5,
  project: AnimProject,
  options: B5Options = {},
): Promise<B5Result> {
  const status = vz5Status(id);
  if (status === "blocked") {
    return {
      summary: `${id} is blocked in this build — ${STATUS_LABEL[status].toLowerCase()}.`,
      note: BLOCK_REASON["blocked"],
    };
  }
  const handler = VZ5_HANDLERS[id];
  if (!handler) {
    return {
      summary: `No implementation is registered for ${id}.`,
      note: "Catalogue/implementation mismatch — report it instead of trusting this tool.",
    };
  }
  try {
    const result = await handler(ctx, project, options);
    if (status === "config" && !result.note) {
      return { ...result, note: BLOCK_REASON["config"] };
    }
    return result;
  } catch (error) {
    return {
      summary: `${id} failed: ${(error as Error).message}`,
      note: "The tool stopped instead of returning a partial result.",
    };
  }
}

export type { B5Result, B5Options, Ctx5 };
