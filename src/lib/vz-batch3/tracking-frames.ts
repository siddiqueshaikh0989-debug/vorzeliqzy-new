/**
 * Frame access for the tracking engines. Frames are real pixel buffers —
 * the panel decodes project media into these; tests build them directly.
 */
export interface Frame {
  w: number;
  h: number;
  /** RGBA 0..1 */
  data: Float32Array;
}

export function grayFromFrame(frame: Frame): Float32Array {
  const out = new Float32Array(frame.w * frame.h);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.2126 * frame.data[p]! + 0.7152 * frame.data[p + 1]! + 0.0722 * frame.data[p + 2]!;
  }
  return out;
}

/** Search radius helper shared by the trackers (kept as a real export for tests). */
export function radius(block: number): number {
  return Math.max(2, Math.round(block / 4));
}
