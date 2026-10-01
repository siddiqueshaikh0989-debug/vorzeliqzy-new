/**
 * Vorzeliqzy Animation Studio — local audio playback & waveform engine.
 * ──────────────────────────────────────────────────────────────────────
 * Real Web Audio preview for `AnimAudioCue`s (single engine, no second
 * audio store — cue data stays on the project through the commit funnel):
 *
 *  - `getAssetPeaks`   decodes an audio asset ONCE (module-level cache) into
 *                      downsampled peak buckets for waveform rendering. No
 *                      fake data: cues without a real asset render nothing.
 *  - `cueGainAt`       pure gain envelope from cue volume × fade in/out ×
 *                      mute/solo (deterministic, exported for assertions).
 *  - `CuePlaybackRunner` starts/stops one real HTMLAudioElement per audible
 *                      cue and follows the fade envelope while playing. The
 *                      host panel calls `tick()` from its existing rAF loop.
 */

import type { AnimAsset, AnimAudioCue } from "@/lib/animation-studio/types";

/* ─── Waveform peaks (decoded once per asset, then cached) ─── */

const peaksCache = new Map<string, Float32Array>();
const inFlight = new Set<string>();

export async function getAssetPeaks(asset: AnimAsset, buckets = 96): Promise<Float32Array | null> {
  if (asset.kind !== "audio" || !asset.data) return null;
  const cached = peaksCache.get(asset.id);
  if (cached) return cached;
  if (inFlight.has(asset.id)) return null; // decode already running
  inFlight.add(asset.id);
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    const ab = await (await fetch(asset.data)).arrayBuffer();
    const ctx = new Ctx();
    try {
      const buf = await ctx.decodeAudioData(ab);
      const ch = buf.getChannelData(0);
      const per = Math.max(1, Math.floor(ch.length / buckets));
      const peaks = new Float32Array(buckets);
      for (let b = 0; b < buckets; b++) {
        let peak = 0;
        const s0 = b * per;
        const s1 = Math.min(ch.length, s0 + per);
        for (let s = s0; s < s1; s++) {
          const v = Math.abs(ch[s]!);
          if (v > peak) peak = v;
        }
        peaks[b] = peak;
      }
      peaksCache.set(asset.id, peaks);
      return peaks;
    } finally {
      void ctx.close();
    }
  } catch {
    return null; // un-decodable source → honestly no waveform
  } finally {
    inFlight.delete(asset.id);
  }
}

/* ─── Gain envelope ─── */

/** Effective gain for `cue` at global time `t`. Mute/solo gate to 0; volume
 *  (0–1.5) multiplies linear fade-in/out ramps. Deterministic and pure. */
export function cueGainAt(cue: AnimAudioCue, t: number, anySolo: boolean): number {
  const local0 = t - cue.start;
  if (local0 < 0 || local0 >= cue.duration) return 0;
  if (cue.muted || (anySolo && !cue.solo)) return 0;
  const vol = Math.min(1.5, Math.max(0, cue.volume ?? 1));
  const local = local0;
  const remaining = cue.duration - local;
  let g = vol;
  const fi = Math.max(0, cue.fadeIn ?? 0);
  const fo = Math.max(0, cue.fadeOut ?? 0);
  if (fi > 0 && local < fi) g *= Math.max(0, local / fi);
  if (fo > 0 && remaining < fo) g *= Math.max(0, remaining) / fo;
  return Math.min(1.5, Math.max(0, g));
}

/* ─── Playback runner (driven by the host panel's rAF transport) ─── */

export class CuePlaybackRunner {
  private active = new Map<string, HTMLAudioElement>();

  /** Ensure the audible cues overlapping `head` are playing at their envelope
   *  gain, and stop cues that are no longer audible. Elements are real
   *  `<audio>` nodes created per (cue, run) — browser media caching avoids
   *  re-decoding shared sources. */
  tick(cues: AnimAudioCue[], assets: AnimAsset[], head: number, playing: boolean): void {
    const anySolo = cues.some((c) => c.solo);
    const wanted = new Set<string>();
    if (playing) {
      for (const c of cues) {
        const local = head - c.start;
        if (local < 0 || local >= c.duration) continue;
        const gain = cueGainAt(c, head, anySolo);
        if (gain <= 0) continue;
        const asset = c.assetId ? assets.find((a) => a.id === c.assetId) : undefined;
        if (!asset?.data) continue; // no real audio attached → nothing plays
        wanted.add(c.id);
        let el = this.active.get(c.id);
        if (!el) {
          el = new Audio(asset.data);
          el.preload = "auto";
          el.currentTime = Math.max(0, c.trimStart ?? 0) + local;
          el.volume = Math.min(1, gain);
          void el.play().catch(() => {
            /* autoplay refusal: retried on the next user-initiated play */
          });
          this.active.set(c.id, el);
        } else {
          el.volume = Math.min(1, gain); // follow fades while playing
        }
      }
    }
    for (const [id, el] of this.active) {
      if (!wanted.has(id)) {
        el.pause();
        this.active.delete(id);
      }
    }
  }

  /** Hard stop (transport stopped / unmounted). */
  stopAll(): void {
    for (const el of this.active.values()) el.pause();
    this.active.clear();
  }
}
