/**
 * Dispatcher for the 2D/3D tools whose engines live in ./engine.
 */
import {
  brushStrainBalance,
  displayCalibration,
  hybridCanvas,
  impastoPaint,
  meshAmbientOcclusion,
  microTexture,
  recoverSymmetry,
  repairTopology,
  spectralMix,
  symmetricalSculpt,
  wrinkleSculpt,
  type Vz23Result,
} from "./engine";

export const VZ_23_IDS = [
  "S1001",
  "S1016",
  "S1019",
  "S1049",
  "S1058",
  "S1061",
  "S1067",
  "S1071",
  "S1081",
  "S1083",
  "S1088",
] as const;

export function has2d3dRunner(id: string): boolean {
  return (VZ_23_IDS as readonly string[]).includes(id);
}

export function run2d3dId(id: string): Vz23Result | null {
  switch (id) {
    case "S1001":
      return hybridCanvas();
    case "S1016":
      return impastoPaint();
    case "S1019":
      return spectralMix();
    case "S1049":
      return displayCalibration();
    case "S1058":
      return repairTopology();
    case "S1061":
      return symmetricalSculpt();
    case "S1067":
      return brushStrainBalance();
    case "S1071":
      return microTexture();
    case "S1081":
      return recoverSymmetry();
    case "S1083":
      return meshAmbientOcclusion();
    case "S1088":
      return wrinkleSculpt();
    default:
      return null;
  }
}
