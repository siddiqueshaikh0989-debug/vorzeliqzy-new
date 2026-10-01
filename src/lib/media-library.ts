import { THUMB_PREVIEW_CLIP, THUMB_TPL_GAMING, THUMB_TPL_TRAVEL, THUMB_TPL_CINEMATIC } from "@/lib/thumb-placeholders";

export type MediaKind = "video" | "photo" | "audio" | "voice" | "screen";

export type MediaItem = {
  id: string;
  name: string;
  kind: MediaKind;
  bytes: number;
  durationSec?: number;
  width?: number;
  height?: number;
  fps?: number;
  format: string;
  hasAudio: boolean;
  createdAt: string;
  thumb?: string;
  /** Perceptual signature used for duplicate/similarity grouping. */
  signature: string;
};

export const MEDIA_KIND_LABEL: Record<MediaKind, string> = {
  video: "Videos",
  photo: "Photos",
  audio: "Audio",
  voice: "Voice recordings",
  screen: "Screen recordings",
};

export const projectMedia: MediaItem[] = [
  {
    id: "m1",
    name: "market_01.mp4",
    kind: "video",
    bytes: 184_320_000,
    durationSec: 22,
    width: 1080,
    height: 1920,
    fps: 30,
    format: "MP4 / H.264",
    hasAudio: true,
    createdAt: "2026-08-18T18:24:00Z",
    thumb: THUMB_PREVIEW_CLIP,
    signature: "night-market-a",
  },
  {
    id: "m2",
    name: "market_01 (copy).mp4",
    kind: "video",
    bytes: 184_320_000,
    durationSec: 22,
    width: 1080,
    height: 1920,
    fps: 30,
    format: "MP4 / H.264",
    hasAudio: true,
    createdAt: "2026-08-18T19:02:00Z",
    thumb: THUMB_PREVIEW_CLIP,
    signature: "night-market-a",
  },
  {
    id: "m3",
    name: "market_02.mp4",
    kind: "video",
    bytes: 96_400_000,
    durationSec: 12,
    width: 1080,
    height: 1920,
    fps: 60,
    format: "MP4 / HEVC",
    hasAudio: true,
    createdAt: "2026-08-18T18:31:00Z",
    thumb: THUMB_PREVIEW_CLIP,
    signature: "night-market-b",
  },
  {
    id: "m4",
    name: "ranked_clutch.mp4",
    kind: "screen",
    bytes: 412_000_000,
    durationSec: 47,
    width: 1080,
    height: 2400,
    fps: 60,
    format: "MP4 / H.264",
    hasAudio: true,
    createdAt: "2026-08-17T21:10:00Z",
    thumb: THUMB_TPL_GAMING,
    signature: "ranked-clutch",
  },
  {
    id: "m5",
    name: "ranked_clutch_1.mp4",
    kind: "screen",
    bytes: 409_800_000,
    durationSec: 47,
    width: 1080,
    height: 2400,
    fps: 60,
    format: "MP4 / H.264",
    hasAudio: true,
    createdAt: "2026-08-17T21:44:00Z",
    thumb: THUMB_TPL_GAMING,
    signature: "ranked-clutch",
  },
  {
    id: "m6",
    name: "hill_pass_sunrise.mp4",
    kind: "video",
    bytes: 312_000_000,
    durationSec: 72,
    width: 2160,
    height: 3840,
    fps: 30,
    format: "MP4 / HEVC",
    hasAudio: true,
    createdAt: "2026-08-16T05:41:00Z",
    thumb: THUMB_TPL_TRAVEL,
    signature: "hill-pass",
  },
  {
    id: "m7",
    name: "skyline_dusk.jpg",
    kind: "photo",
    bytes: 5_240_000,
    width: 4032,
    height: 3024,
    format: "JPEG",
    hasAudio: false,
    createdAt: "2026-08-15T17:12:00Z",
    thumb: THUMB_TPL_CINEMATIC,
    signature: "skyline-dusk",
  },
  {
    id: "m8",
    name: "skyline_dusk~2.jpg",
    kind: "photo",
    bytes: 5_190_000,
    width: 4032,
    height: 3024,
    format: "JPEG",
    hasAudio: false,
    createdAt: "2026-08-15T17:12:00Z",
    thumb: THUMB_TPL_CINEMATIC,
    signature: "skyline-dusk",
  },
  {
    id: "m9",
    name: "stall_04.mp4",
    kind: "video",
    bytes: 74_100_000,
    durationSec: 9,
    width: 1080,
    height: 1920,
    fps: 30,
    format: "MP4 / H.264",
    hasAudio: false,
    createdAt: "2026-08-18T18:47:00Z",
    thumb: THUMB_PREVIEW_CLIP,
    signature: "stall-04",
  },
  {
    id: "m10",
    name: "lofi_bed.wav",
    kind: "audio",
    bytes: 38_400_000,
    durationSec: 128,
    format: "WAV 48kHz",
    hasAudio: true,
    createdAt: "2026-08-14T11:02:00Z",
    signature: "lofi-bed",
  },
  {
    id: "m11",
    name: "impact_hit_03.wav",
    kind: "audio",
    bytes: 1_240_000,
    durationSec: 2,
    format: "WAV 48kHz",
    hasAudio: true,
    createdAt: "2026-08-14T11:04:00Z",
    signature: "impact-03",
  },
  {
    id: "m12",
    name: "vo_take_01.m4a",
    kind: "voice",
    bytes: 6_800_000,
    durationSec: 34,
    format: "M4A / AAC",
    hasAudio: true,
    createdAt: "2026-08-19T09:20:00Z",
    signature: "vo-take-1",
  },
  {
    id: "m13",
    name: "vo_take_01 (1).m4a",
    kind: "voice",
    bytes: 6_800_000,
    durationSec: 34,
    format: "M4A / AAC",
    hasAudio: true,
    createdAt: "2026-08-19T09:26:00Z",
    signature: "vo-take-1",
  },
  {
    id: "m14",
    name: "vo_take_02.m4a",
    kind: "voice",
    bytes: 7_400_000,
    durationSec: 41,
    format: "M4A / AAC",
    hasAudio: true,
    createdAt: "2026-08-19T09:33:00Z",
    signature: "vo-take-2",
  },
  {
    id: "m15",
    name: "tutorial_capture.mp4",
    kind: "screen",
    bytes: 128_000_000,
    durationSec: 96,
    width: 1080,
    height: 2340,
    fps: 30,
    format: "MP4 / H.264",
    hasAudio: true,
    createdAt: "2026-08-13T14:52:00Z",
    signature: "tutorial-capture",
  },
];

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

export function formatDuration(seconds?: number) {
  if (seconds == null) return "—";
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Groups media that share a signature — i.e. duplicate or near-identical files. */
export function findDuplicateGroups(items: MediaItem[]) {
  const map = new Map<string, MediaItem[]>();
  for (const item of items) {
    const list = map.get(item.signature) ?? [];
    list.push(item);
    map.set(item.signature, list);
  }
  return [...map.values()]
    .filter((group) => group.length > 1)
    .map((group) => [...group].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
}
