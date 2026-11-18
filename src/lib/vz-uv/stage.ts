/**
 * Dispatcher for the UV/retopology finishing tools that live in ./engine.
 */
import {
  edgeFlowQuality,
  edgeFlowSeams,
  lowPolyExport,
  seamBleed,
  type VzUvResult,
} from "./engine";

export const VZ_UV_IDS = ["S1104", "S1107", "S1141", "S1142"] as const;

export function hasUvRunner(id: string): boolean {
  return (VZ_UV_IDS as readonly string[]).includes(id);
}

export function runUvId(id: string): VzUvResult | null {
  switch (id) {
    case "S1104":
      return edgeFlowSeams();
    case "S1107":
      return seamBleed();
    case "S1141":
      return lowPolyExport();
    case "S1142":
      return edgeFlowQuality();
    default:
      return null;
  }
}
