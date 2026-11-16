/**
 * S901–S925 catalogue — corrected master names (authoritative originals).
 * Rows come from `vz-sim/catalogue9`; the Stage 18 panel renders them directly.
 */
import { SIM901_925 } from "../vz-sim/catalogue9";

export interface Stage8Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string | undefined;
}

export const STAGE8_FEATURES: Stage8Feature[] = SIM901_925.map((row) => ({
  id: row.id,
  original: row.original,
  professional: row.professional,
  easy: row.easy,
  status: row.status,
  note: row.note,
}));
