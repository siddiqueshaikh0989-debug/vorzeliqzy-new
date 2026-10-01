/* ═══════ Media Bridge — shared real-file ingest helpers ═══════
   Used by the asset panel (AF-001/AF-189) and the storyboard import
   (AF-214). Pure helpers + one promise wrapper; no fake media, no
   placeholder payloads — a file becomes a real data-URL or an honest
   error. Size is guarded against the localStorage-backed persistence
   limit (a multi-MB asset can break saving for the WHOLE project, so
   oversized files are rejected up front with a clear message). */

import type { AnimAsset } from "./types";

/**
 * Persistence-safe ceiling for one ingested file. The project store is
 * JSON in localStorage (≈5 MB per origin in practice) — one huge file
 * can break saving for the whole project, so we refuse up front.
 */
export const MAX_INGEST_BYTES = 2 * 1024 * 1024; // 2 MB

export type IngestKind = "image" | "video" | "audio";

const IMAGE_TYPES = /^image\//;
const VIDEO_TYPES = /^video\//;
const AUDIO_TYPES = /^audio\//;

/** Infer the bridge kind from a real File's MIME type. Null = unsupported. */
export function ingestKindOf(file: { type: string }): IngestKind | null {
  if (IMAGE_TYPES.test(file.type)) return "image";
  if (VIDEO_TYPES.test(file.type)) return "video";
  if (AUDIO_TYPES.test(file.type)) return "audio";
  return null;
}

/** AnimAsset kind for a bridge kind (real, existing kinds only). */
export function assetKindFor(kind: IngestKind): AnimAsset["kind"] {
  switch (kind) {
    case "image":
      return "background";
    case "video":
      return "prop";
    case "audio":
      return "audio";
  }
}

/**
 * Read a real File as a data-URL with an up-front size guard.
 * Rejects with an Error message safe to show in the UI — never resolves
 * with placeholder data.
 */
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_INGEST_BYTES) {
      const mb = (MAX_INGEST_BYTES / (1024 * 1024)).toFixed(0);
      reject(
        new Error(
          `"${file.name}" is too large — keep files under ${mb} MB so the project can save.`,
        ),
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string" && result.startsWith("data:")) {
        resolve(result);
      } else {
        reject(new Error(`"${file.name}" could not be read as media data.`));
      }
    };
    reader.onerror = () => reject(new Error(`"${file.name}" could not be read.`));
    reader.readAsDataURL(file);
  });
}

/**
 * AF-188 classification for one asset row's data payload.
 * - "empty": never populated (honest import target for relink)
 * - "offline": non-data payload that is not an absolute URL (relative path
 *   from another machine → will not resolve here)
 * - "online": data-URL or absolute URL → resolvable
 */
export function classifyAssetData(data: string | null | undefined): "empty" | "offline" | "online" {
  if (data == null || data.length === 0) return "empty";
  if (data.startsWith("data:")) return "online";
  if (/^(https?:)?\/\//.test(data)) return "online";
  if (/^\//.test(data) || !/^[a-z]+:/i.test(data)) return "offline";
  return "offline";
}
