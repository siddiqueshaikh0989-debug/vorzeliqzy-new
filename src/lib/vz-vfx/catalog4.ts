/**
 * S876–S900 catalogue — corrected master names (authoritative originals).
 * Rows come from `vz-sim/catalogue9`; the Stage 17 panel renders them directly.
 */
import { SIM876_900 } from "../vz-sim/catalogue9";

export interface Stage7Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string | undefined;
}

export const STAGE7_FEATURES: Stage7Feature[] = SIM876_900.map((row) => ({
  id: row.id,
  original: row.original,
  professional: row.professional,
  easy: row.easy,
  status: row.status,
  note: row.note,
}));
