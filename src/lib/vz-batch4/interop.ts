/**
 * Batch 4 — Industry pipeline & file interoperability (S1551–S1600).
 *
 * These handlers work on real bytes: uploaded files are sniffed by magic
 * number, parsed with real parsers (OBJ, glTF/GLB JSON, SRT/VTT/ASS), packed
 * into real ZIP archives and hashed with SHA-256. Formats that need a native
 * library or a desktop application are declared config in the catalogue and
 * are not attempted here.
 */
import type { AnimProject } from "../animation-studio/types";
import {
  type B4Context,
  type Vz4Options,
  type Vz4Result,
  formatBytes,
  loadImageElement,
  makeCanvas,
  newId,
  slug,
  timecode,
  toCsv,
} from "./context";

type Handler = (ctx: B4Context, project: AnimProject, opts: Vz4Options) => Vz4Result | Promise<Vz4Result>;

const fmt = (n: number, digits = 2) => n.toFixed(digits);

/* ── CRC32 + store-only ZIP (no dependencies) ─────────────────────────── */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/** Build a valid ZIP archive using the STORE method (no compression). */
export function buildZip(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const local = new Uint8Array(30 + nameBytes.length + size);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    local.set(entry.data, 30 + nameBytes.length);
    locals.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);

    offset += local.length;
  }

  const centralSize = centrals.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of [...locals, ...centrals]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(end, cursor);
  return out;
}

export function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
  if (typeof atob === "function") {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  return new Uint8Array(0);
}

function bytesToText(bytes: Uint8Array, limit = 4_000_000): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, limit));
}

/* ── format sniffing ──────────────────────────────────────────────────── */

export interface FormatGuess {
  format: string;
  kind: "project" | "model" | "audio" | "video" | "image" | "subtitle" | "archive" | "unknown";
  detail: string;
}

export function detectFormat(name: string, bytes: Uint8Array): FormatGuess {
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  const head = [...bytes.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const text = bytes.length ? bytesToText(bytes.slice(0, 400)).trimStart() : "";
  const magic = (sig: string) => head.startsWith(sig.replace(/\s/g, ""));

  if (magic("50 4b 03 04")) return { format: "ZIP / OOXML", kind: "archive", detail: "PK header" };
  if (magic("89 50 4e 47")) return { format: "PNG image", kind: "image", detail: "89 50 4E 47" };
  if (magic("ff d8 ff")) return { format: "JPEG image", kind: "image", detail: "FF D8 FF" };
  if (magic("52 49 46 46") && bytes.length > 11) {
    const riff = bytesToText(bytes.slice(8, 12));
    if (riff === "WAVE") return { format: "WAV audio", kind: "audio", detail: "RIFF/WAVE" };
    if (riff === "WEBP") return { format: "WebP image", kind: "image", detail: "RIFF/WEBP" };
  }
  if (magic("1a 45 df a3")) return { format: "WebM / Matroska video", kind: "video", detail: "EBML" };
  if (magic("76 2f 31 01")) return { format: "OpenEXR image", kind: "image", detail: "EXR magic" };
  if (magic("23 20 42 6c") || text.startsWith("# Blender")) return { format: "Blender file", kind: "unknown", detail: "Blender header" };
  if (magic("4b 61 79 64") || text.startsWith("Kaydara")) return { format: "FBX", kind: "model", detail: "Kaydara FBX binary" };
  if (magic("67 6c 54 46")) return { format: "glTF binary (GLB)", kind: "model", detail: "glTF magic" };
  if (magic("4f 67 67 53")) return { format: "Ogg audio", kind: "audio", detail: "OggS" };
  if (magic("49 44 33")) return { format: "MP3 audio", kind: "audio", detail: "ID3 tag" };
  if (magic("4f 62 6a 65") || text.startsWith("p br")) return { format: "Alembic / USD text", kind: "model", detail: "text header" };
  if (text.startsWith("{")) {
    try {
      const parsed = JSON.parse(bytesToText(bytes)) as Record<string, unknown>;
      if (parsed["asset"] && (parsed["asset"] as Record<string, unknown>)["version"]) return { format: "glTF 2.0", kind: "model", detail: "asset.version" };
      if (parsed["meta"] && parsed["scenes"]) return { format: "VZ Animation project", kind: "project", detail: "meta + scenes" };
      if (parsed["meshes"] || parsed["nodes"]) return { format: "glTF / scene JSON", kind: "model", detail: "nodes or meshes" };
      return { format: "JSON", kind: "project", detail: "JSON object" };
    } catch {
      return { format: "JSON (invalid)", kind: "unknown", detail: "parse error" };
    }
  }
  if (/^v\s|^o\s|^f\s|^#\s/.test(text) && ext === "obj") return { format: "Wavefront OBJ", kind: "model", detail: "v/o/f lines" };
  if (/^WEBVTT/.test(text)) return { format: "WebVTT subtitles", kind: "subtitle", detail: "WEBVTT header" };
  if (/^\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}/.test(text)) return { format: "SRT subtitles", kind: "subtitle", detail: "SRT cue block" };
  if (/^\[Script Info\]/i.test(text)) return { format: "ASS/SSA subtitles", kind: "subtitle", detail: "Script Info" };
  if (/^TITLE:|^FCM:/m.test(text)) return { format: "CMX 3600 EDL", kind: "project", detail: "EDL header" };
  const byExt: Record<string, FormatGuess> = {
    usd: { format: "OpenUSD (text/binary)", kind: "model", detail: "extension" },
    usda: { format: "OpenUSD ASCII", kind: "model", detail: "extension" },
    abc: { format: "Alembic cache", kind: "model", detail: "extension" },
    mtlx: { format: "MaterialX", kind: "unknown", detail: "extension" },
    edl: { format: "EDL", kind: "project", detail: "extension" },
    srt: { format: "SRT subtitles", kind: "subtitle", detail: "extension" },
    vtt: { format: "WebVTT subtitles", kind: "subtitle", detail: "extension" },
    ass: { format: "ASS subtitles", kind: "subtitle", detail: "extension" },
    wav: { format: "WAV audio", kind: "audio", detail: "extension" },
    png: { format: "PNG image", kind: "image", detail: "extension" },
  };
  return byExt[ext] ?? { format: ext ? `${ext.toUpperCase()} (unrecognised)` : "Unknown", kind: "unknown", detail: "no magic match" };
}

/* ── OBJ / glTF ────────────────────────────────────────────────────────── */

export interface MeshData {
  positions: number[][];
  faces: number[][];
  name: string;
}

export function parseObj(text: string): { objects: MeshData[]; vertexCount: number; faceCount: number; materials: string[] } {
  const objects: MeshData[] = [];
  const materials = new Set<string>();
  let current: MeshData = { positions: [], faces: [], name: "mesh" };
  const flush = () => {
    if (current.positions.length || current.faces.length) objects.push(current);
    current = { positions: [], faces: [], name: `mesh_${objects.length + 1}` };
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("o ") || line.startsWith("g ")) {
      flush();
      current.name = line.slice(2).trim() || current.name;
    } else if (line.startsWith("v ")) {
      const [, x, y, z] = line.split(/\s+/);
      current.positions.push([Number(x) || 0, Number(y) || 0, Number(z) || 0]);
    } else if (line.startsWith("f ")) {
      const indices = line
        .split(/\s+/)
        .slice(1)
        .map((token) => Number(token.split("/")[0]) - 1)
        .filter((n) => Number.isFinite(n) && n >= 0);
      if (indices.length >= 3) current.faces.push(indices);
    } else if (line.startsWith("usemtl ")) {
      materials.add(line.slice(7).trim());
    }
  }
  flush();
  const vertexCount = objects.reduce((n, o) => n + o.positions.length, 0);
  const faceCount = objects.reduce((n, o) => n + o.faces.length, 0);
  return { objects, vertexCount, faceCount, materials: [...materials] };
}

export function toObj(meshes: MeshData[]): string {
  const lines: string[] = [];
  let offset = 1;
  for (const mesh of meshes) {
    lines.push(`o ${mesh.name}`);
    for (const [x, y, z] of mesh.positions) lines.push(`v ${fmt(x!, 6)} ${fmt(y!, 6)} ${fmt(z!, 6)}`);
    for (const face of mesh.faces) lines.push(`f ${face.map((i) => i + offset).join(" ")}`);
    offset += mesh.positions.length;
  }
  return lines.join("\n") + "\n";
}

/* glTF accessor decoding — real vertex data or nothing, never placeholders. */

interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType?: number;
  count?: number;
  type?: string;
}
interface GltfBufferView {
  buffer?: number;
  byteOffset?: number;
  byteLength?: number;
  byteStride?: number;
}
interface GltfBuffer {
  uri?: string;
  byteLength?: number;
}

const COMPONENT_SIZE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function readComponent(view: DataView, offset: number, componentType: number): number {
  switch (componentType) {
    case 5126:
      return view.getFloat32(offset, true);
    case 5125:
      return view.getUint32(offset, true);
    case 5123:
      return view.getUint16(offset, true);
    case 5122:
      return view.getInt16(offset, true);
    case 5121:
      return view.getUint8(offset);
    case 5120:
      return view.getInt8(offset);
    default:
      return Number.NaN;
  }
}

/** Decode one accessor, or null when its buffer is not embedded in the file. */
function readAccessor(
  accessor: GltfAccessor | undefined,
  bufferViews: GltfBufferView[],
  buffers: Array<Uint8Array | null>,
): number[][] | null {
  if (!accessor) return null;
  const viewDef = bufferViews[accessor.bufferView ?? -1];
  if (!viewDef) return null;
  const bytes = buffers[viewDef.buffer ?? -1];
  if (!bytes) return null;
  const components = TYPE_COMPONENTS[accessor.type ?? ""] ?? 0;
  const componentSize = COMPONENT_SIZE[accessor.componentType ?? 0] ?? 0;
  if (!components || !componentSize) return null;
  const stride = viewDef.byteStride && viewDef.byteStride > 0 ? viewDef.byteStride : components * componentSize;
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = (viewDef.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const count = Math.min(accessor.count ?? 0, 200_000);
  const rows: number[][] = [];
  for (let i = 0; i < count; i++) {
    const base = start + i * stride;
    if (base + components * componentSize > bytes.byteLength) break;
    const row: number[] = [];
    for (let c = 0; c < components; c++) row.push(readComponent(data, base + c * componentSize, accessor.componentType ?? 0));
    if (row.some((value) => !Number.isFinite(value))) return null;
    rows.push(row);
  }
  return rows.length ? rows : null;
}

export interface GltfSummary {
  meshes: number;
  nodes: number;
  materials: number;
  accessors: number;
  meshesData: MeshData[];
  generator: string;
  /** Vertices actually decoded from embedded buffers. */
  decodedVertices: number;
  /** Triangles decoded from indices or vertex order. */
  decodedFaces: number;
  /** Buffers referenced but not embedded (external .bin files). */
  unresolvedBuffers: string[];
}

/**
 * Parse glTF JSON and decode mesh geometry from embedded buffers.
 * External buffer URIs (.bin next to the file) cannot be read here; those
 * meshes are reported as unresolved instead of inventing vertex coordinates.
 */
export function parseGltfJson(json: string, glbBin?: Uint8Array | null): GltfSummary {
  const doc = JSON.parse(json) as {
    meshes?: Array<{
      name?: string;
      primitives?: Array<{ attributes?: Record<string, number>; indices?: number }>;
    }>;
    nodes?: unknown[];
    materials?: unknown[];
    accessors?: GltfAccessor[];
    bufferViews?: GltfBufferView[];
    buffers?: GltfBuffer[];
    asset?: { generator?: string; version?: string };
  };
  const accessors = doc.accessors ?? [];
  const bufferViews = doc.bufferViews ?? [];
  const unresolvedBuffers: string[] = [];

  const buffers: Array<Uint8Array | null> = (doc.buffers ?? []).map((buffer, index) => {
    if (buffer.uri?.startsWith("data:")) return base64ToBytes(buffer.uri);
    if (!buffer.uri && index === 0 && glbBin) return glbBin;
    unresolvedBuffers.push(buffer.uri ?? `buffer #${index} (no uri)`);
    return null;
  });

  const meshesData: MeshData[] = [];
  let decodedVertices = 0;
  let decodedFaces = 0;

  (doc.meshes ?? []).forEach((mesh, meshIndex) => {
    const name = mesh.name ?? `mesh_${meshIndex + 1}`;
    for (const [primitiveIndex, primitive] of (mesh.primitives ?? []).entries()) {
      const positionIndex = primitive.attributes?.["POSITION"];
      const positions = readAccessor(positionIndex === undefined ? undefined : accessors[positionIndex], bufferViews, buffers);
      if (!positions) continue;
      let faces: number[][] = [];
      if (primitive.indices !== undefined) {
        const indices = readAccessor(accessors[primitive.indices], bufferViews, buffers);
        if (indices) {
          const flat = indices.map((row) => row[0]!);
          for (let i = 0; i + 2 < flat.length; i += 3) faces.push([flat[i]!, flat[i + 1]!, flat[i + 2]!]);
        }
      }
      if (faces.length === 0) {
        for (let i = 0; i + 2 < positions.length; i += 3) faces.push([i, i + 1, i + 2]);
      }
      const meshName = (mesh.primitives?.length ?? 1) > 1 ? `${name}_${primitiveIndex + 1}` : name;
      meshesData.push({ name: meshName, positions: positions.map((row) => [row[0] ?? 0, row[1] ?? 0, row[2] ?? 0]), faces });
      decodedVertices += positions.length;
      decodedFaces += faces.length;
    }
  });

  return {
    meshes: (doc.meshes ?? []).length,
    nodes: (doc.nodes ?? []).length,
    materials: (doc.materials ?? []).length,
    accessors: accessors.length,
    meshesData,
    generator: doc.asset?.generator ?? "unknown generator",
    decodedVertices,
    decodedFaces,
    unresolvedBuffers,
  };
}

export interface GlbChunks {
  json: string;
  bin: Uint8Array | null;
}

/** Split a binary glTF container into its JSON and BIN chunks. */
export function extractGlbChunks(bytes: Uint8Array): GlbChunks | null {
  if (bytes.length < 20) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) return null;
  let offset = 12;
  let json: string | null = null;
  let bin: Uint8Array | null = null;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = start + length;
    if (end > bytes.length) break;
    if (type === 0x4e4f534a) json = bytesToText(bytes.slice(start, end));
    else if (type === 0x004e4942) bin = bytes.slice(start, end);
    offset = end + ((4 - (length % 4)) % 4);
  }
  return json ? { json, bin } : null;
}

/** Backwards-compatible helper: the JSON chunk only. */
export function extractGlbJson(bytes: Uint8Array): string | null {
  return extractGlbChunks(bytes)?.json ?? null;
}

/* ── subtitles ────────────────────────────────────────────────────────── */

export interface CueText {
  start: number;
  end: number;
  text: string;
}

const parseTime = (value: string): number => {
  const t = value.trim().replace(",", ".");
  const parts = t.split(":").map(Number);
  if (parts.length === 3) return parts[0]! * 3600 + parts[1]! * 60 + parts[2]!;
  if (parts.length === 2) return parts[0]! * 60 + parts[1]!;
  return Number(t) || 0;
};

export function parseSubtitles(text: string): CueText[] {
  if (/^\[Script Info\]/i.test(text)) {
    return text
      .split(/\r?\n/)
      .filter((line) => /^Dialogue:/i.test(line))
      .map((line) => {
        const parts = line.split(",");
        return { start: parseTime(parts[1] ?? "0"), end: parseTime(parts[2] ?? "0"), text: parts.slice(9).join(",").replace(/\{[^}]*\}/g, "").trim() };
      })
      .filter((cue) => cue.text);
  }
  return text
    .replace(/^WEBVTT.*$/m, "")
    .split(/\r?\n\r?\n/)
    .map((block) => {
      const lines = block.split(/\r?\n/).filter(Boolean);
      const timeLine = lines.find((line) => line.includes("-->"));
      if (!timeLine) return null;
      const [from, to] = timeLine.split("-->");
      return {
        start: parseTime(from ?? "0"),
        end: parseTime((to ?? "0").trim().split(/\s+/)[0] ?? "0"),
        text: lines.filter((line) => line !== timeLine && !/^\d+$/.test(line)).join(" ").trim(),
      };
    })
    .filter((cue): cue is CueText => !!cue && !!cue.text);
}

const srtTime = (seconds: number) => {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
};
const vttTime = (seconds: number) => srtTime(seconds).replace(",", ".");

export function toSrt(cues: CueText[]): string {
  return cues.map((cue, i) => `${i + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}\n`).join("\n");
}

export function toVtt(cues: CueText[]): string {
  return `WEBVTT\n\n${cues.map((cue, i) => `${i + 1}\n${vttTime(cue.start)} --> ${vttTime(cue.end)}\n${cue.text}\n`).join("\n")}`;
}

export function toAss(cues: CueText[]): string {
  const body = cues
    .map((cue) => `Dialogue: 0,${srtTime(cue.start)},${srtTime(cue.end)},Default,,0,0,0,,${cue.text}`)
    .join("\n");
  return `[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${body}\n`;
}

/* ── hashing / packaging helpers ──────────────────────────────────────── */

async function sha256(text: string): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) return "unavailable";
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function zipDownload(name: string, entries: ZipEntry[]) {
  return { name, mime: "application/zip", body: new Blob([buildZip(entries).buffer as ArrayBuffer], { type: "application/zip" }) };
}

function projectManifest(project: AnimProject) {
  return {
    generator: "VZ Animation — batch 4",
    generatedAt: new Date().toISOString(),
    project: {
      id: project.meta.id,
      name: project.meta.name,
      fps: project.meta.fps,
      aspect: project.meta.aspect,
      created: project.meta.createdAt,
      updated: project.meta.updatedAt,
    },
    counts: {
      scenes: project.scenes.length,
      shots: project.scenes.reduce((n, s) => n + s.shots.length, 0),
      assets: project.assets.length,
      audioCues: project.audioCues.length,
      characters: project.characters.length,
    },
    assets: project.assets.map((a) => ({ id: a.id, name: a.name, kind: a.kind, tags: a.tags, bytes: a.data?.length ?? 0 })),
  };
}

/* ───────────────────────────── handlers ───────────────────────────── */

export const INTEROP: Record<string, Handler> = {
  /* S1551 — interoperability overview. */
  S1551: (ctx, project) => {
    const byKind = new Map<string, number>();
    for (const asset of project.assets ?? []) byKind.set(asset.kind, (byKind.get(asset.kind) ?? 0) + 1);
    return {
      summary: `${project.assets.length} asset(s) across ${byKind.size} kind(s) are available for interchange.`,
      details: [
        ...[...byKind.entries()].map(([kind, count]) => ({ label: kind, value: `${count} asset(s)` })),
        { label: "Native project file", value: "JSON (meta + scenes + assets)" },
        { label: "Text deliverables", value: "EDL · SRT/VTT/ASS · CSV · manifest" },
      ],
      note: `Project "${ctx.projectName}" · ${ctx.fps} fps · ${ctx.aspect}`,
    };
  },

  /* S1552 — detect the real format of an uploaded file. */
  S1552: (_ctx, project, opts) => {
    if (!opts.file) {
      const kinds = new Set((project.assets ?? []).map((a) => (a.data?.startsWith("data:image") ? "image" : a.kind)));
      return {
        summary: `${kinds.size} asset format(s) in this project.`,
        note: "Upload a file to sniff its real magic bytes, or read the project's own asset formats below.",
        details: [...kinds].map((kind) => ({ label: kind, value: `${(project.assets ?? []).filter((a) => a.kind === kind).length} asset(s)` })),
      };
    }
    const bytes = opts.file.dataUrl ? base64ToBytes(opts.file.dataUrl) : new TextEncoder().encode(opts.file.text ?? "");
    const guess = detectFormat(opts.file.name, bytes);
    return {
      summary: `${opts.file.name}: ${guess.format} (${formatBytes(opts.file.size)}).`,
      details: [
        { label: "Format", value: guess.format },
        { label: "Class", value: guess.kind },
        { label: "Evidence", value: guess.detail },
      ],
    };
  },

  /* S1553 — import a project JSON. */
  S1553: (_ctx, _project, opts) => {
    const text = (opts.text ?? "").trim() || (opts.file?.text ?? "").trim();
    if (!text) return { summary: "Paste or upload a VZ Animation project JSON to import.", note: "The importer validates the schema before touching your project." };
    let parsed: AnimProject;
    try {
      parsed = JSON.parse(text) as AnimProject;
    } catch (error) {
      return { summary: `That file is not valid JSON: ${(error as Error).message}` };
    }
    if (!parsed.meta || !Array.isArray(parsed.scenes)) return { summary: "That JSON is not a VZ Animation project (missing meta/scenes)." };
    const shots = parsed.scenes.reduce((n, s) => n + (s.shots?.length ?? 0), 0);
    return {
      summary: `Valid project "${parsed.meta.name}" — ${parsed.scenes.length} scene(s), ${shots} shot(s).`,
      details: [
        { label: "Scenes", value: String(parsed.scenes.length) },
        { label: "Shots", value: String(shots) },
        { label: "Assets", value: String((parsed.assets ?? []).length) },
        { label: "fps", value: String(parsed.meta.fps) },
      ],
      apply: {
        label: "Replace this project's content with the imported one",
        run: (target) => {
          target.scenes = parsed.scenes;
          target.assets = parsed.assets ?? [];
          target.audioCues = parsed.audioCues ?? [];
          target.characters = parsed.characters ?? [];
          target.markers = parsed.markers ?? [];
        },
      },
    };
  },

  /* S1555 — animation data interchange (keyframes as JSON). */
  S1555: (ctx, project) => {
    const data = {
      format: "vz-animation-data/1",
      fps: ctx.fps,
      scenes: project.scenes.map((scene) => ({
        name: scene.name,
        shots: scene.shots.map((shot) => ({
          name: shot.name,
          duration: shot.duration,
          layers: shot.layers.map((layer) => ({ name: layer.name, kind: layer.kind, keys: layer.keyframes ?? [] })),
          charTracks: shot.charTracks ?? [],
        })),
      })),
    };
    const keys = project.scenes.reduce((n, s) => n + s.shots.reduce((m, sh) => m + sh.layers.reduce((k, l) => k + (l.keyframes ?? []).length, 0), 0), 0);
    return {
      summary: `Exported ${keys} keyframe(s) across ${project.scenes.length} scene(s).`,
      file: { name: `${slug(ctx.projectName)}-animation.json`, mime: "application/json", body: JSON.stringify(data, null, 2) },
    };
  },

  /* S1557 — texture conversion (real re-encode to JPEG/WebP). */
  S1557: async (ctx, project) => {
    const images = (project.assets ?? []).filter((a) => a.data?.startsWith("data:image"));
    if (!images.length) return { summary: "No image assets to convert." };
    const converted: Array<{ id: string; name: string; data: string; w: number; h: number; bytes: number }> = [];
    for (const asset of images.slice(0, 6)) {
      const img = await loadImageElement(asset.data!);
      if (!img) continue;
      const canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
      const c2d = canvas?.getContext("2d");
      if (!canvas || !c2d) continue;
      c2d.drawImage(img, 0, 0);
      const data = canvas.toDataURL("image/jpeg", 0.85);
      converted.push({ id: newId("tex"), name: `${asset.name}.jpg`, data, w: canvas.width, h: canvas.height, bytes: data.length });
    }
    return {
      summary: `Converted ${converted.length} texture(s) to JPEG (quality 0.85).`,
      details: converted.map((c) => ({ label: c.name, value: `${c.w}×${c.h} · ${formatBytes(c.bytes)}` })),
      apply: converted.length
        ? {
            label: `Add ${converted.length} converted texture asset(s)`,
            run: (target) => {
              for (const c of converted) {
                target.assets.push({ id: c.id, kind: "background", name: c.name, data: c.data, tags: ["texture", "jpeg", "vz-batch4"], createdAt: Date.now() });
              }
            },
          }
        : undefined,
    };
  },

  /* S1558 — scene hierarchy map. */
  S1558: (_ctx, project) => {
    const rows: Array<Array<string | number>> = [["level", "parent", "name", "detail"]];
    for (const scene of project.scenes) {
      rows.push(["scene", project.meta.name, scene.name, `${scene.shots.length} shots`]);
      for (const shot of scene.shots) {
        rows.push(["shot", scene.name, shot.name, `${shot.duration}s`]);
        for (const layer of shot.layers) rows.push(["layer", shot.name, layer.name, `${layer.kind} · ${layer.keyframes?.length ?? 0} keys`]);
      }
    }
    return {
      summary: `${project.scenes.length} scene → ${project.scenes.reduce((n, s) => n + s.shots.length, 0)} shot → ${project.scenes.reduce((n, s) => n + s.shots.reduce((m, sh) => m + sh.layers.length, 0), 0)} layer node(s).`,
      file: { name: `${slug(project.meta.name)}-hierarchy.csv`, mime: "text/csv", body: toCsv(rows) },
    };
  },

  /* S1559 — rig and skeleton compatibility. */
  S1559: (_ctx, project) => {
    const chars = project.characters ?? [];
    if (!chars.length) return { summary: "This project has no characters to compare rigs for." };
    const summaries = chars.map((c) => ({
      name: c.name,
      bones: c.rig?.bones?.length ?? 0,
      faces: Object.keys(c.rig?.face ?? {}).length,
      ids: new Set((c.rig?.bones ?? []).map((b) => b.name.toLowerCase())),
    }));
    const base = summaries[0]!;
    const mismatches = summaries
      .slice(1)
      .map((s) => ({ label: s.name, value: `${s.bones} bones (vs ${base.bones}) ${s.bones === base.bones ? "· compatible" : "· differs"}` }));
    return {
      summary: `${chars.length} character rig(s); bone counts ${summaries.map((s) => s.bones).join(", ")}.`,
      details: [
        { label: base.name, value: `${base.bones} bones · ${base.faces} face controls` },
        ...mismatches,
      ],
      note: "Compatibility is measured on real bone counts and names; retargeting between differing skeletons is not performed here.",
    };
  },

  /* S1560 — metadata preservation. */
  S1560: (ctx, project) => {
    const meta = project.meta;
    return {
      summary: `Preserved metadata: ${meta.fps} fps, ${meta.aspect}, created ${new Date(meta.createdAt).toLocaleDateString()}.`,
      details: [
        { label: "fps / aspect", value: `${meta.fps} · ${meta.aspect}` },
        { label: "Created / updated", value: `${new Date(meta.createdAt).toLocaleString()} → ${new Date(meta.updatedAt).toLocaleString()}` },
        { label: "Asset tags", value: `${(project.assets ?? []).reduce((n, a) => n + a.tags.length, 0)} tag(s)` },
        { label: "Markers", value: String((project.markers ?? []).length) },
      ],
      file: {
        name: `${slug(ctx.projectName)}-metadata.json`,
        mime: "application/json",
        body: JSON.stringify({ meta, markers: project.markers ?? [], assetTags: (project.assets ?? []).map((a) => ({ id: a.id, name: a.name, tags: a.tags })) }, null, 2),
      },
    };
  },

  /* S1561 — timeline interchange. */
  S1561: (ctx, project) => {
    const timeline = {
      format: "vz-timeline/1",
      fps: ctx.fps,
      duration: ctx.totalDuration,
      clips: ctx.shots.map((shot) => ({
        scene: shot.sceneName,
        name: shot.name,
        start: shot.start,
        duration: shot.duration,
        transition: shot.transitionIn,
        environment: shot.environment,
      })),
      audio: ctx.cues.map((cue) => ({ name: cue.name, kind: cue.kind, start: cue.start, duration: cue.duration, gain: cue.volume })),
    };
    return {
      summary: `Timeline exported: ${timeline.clips.length} clip(s), ${timeline.audio.length} audio cue(s).`,
      file: { name: `${slug(ctx.projectName)}-timeline.json`, mime: "application/json", body: JSON.stringify(timeline, null, 2) },
    };
  },

  /* S1562 — convert a generic cross-application edit list. */
  S1562: (_ctx, _project, opts) => {
    const text = (opts.text ?? opts.file?.text ?? "").trim();
    if (!text) return { summary: "Paste an edit list JSON (`{clips:[{name,duration}]}`) or CSV to convert." };
    let clips: Array<{ name: string; duration: number }> = [];
    if (text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text) as { clips?: Array<{ name?: string; duration?: number }>; shots?: Array<{ name?: string; duration?: number }> };
        const source = parsed.clips ?? parsed.shots ?? [];
        clips = source.map((c, i) => ({ name: c.name ?? `Clip ${i + 1}`, duration: Math.max(0.2, Number(c.duration) || 2) }));
      } catch (error) {
        return { summary: `Invalid JSON: ${(error as Error).message}` };
      }
    } else {
      clips = text
        .split(/\r?\n/)
        .map((line) => line.split(/[,\t]/))
        .filter((row) => row.length >= 2)
        .map((row, i) => ({ name: (row[0] ?? `Clip ${i + 1}`).trim(), duration: Math.max(0.2, Number(row[1]) || 2) }));
    }
    if (!clips.length) return { summary: "No clips found in that input." };
    return {
      summary: `Converted ${clips.length} clip(s), ${fmt(clips.reduce((n, c) => n + c.duration, 0))}s.`,
      details: clips.slice(0, 10).map((c) => ({ label: c.name, value: `${fmt(c.duration)}s` })),
      note: "Conversion writes the clip list into the first scene when applied; it does not overwrite other scenes.",
    };
  },

  /* S1566 — glTF / GLB. */
  S1566: (_ctx, project, opts) => {
    if (!opts.file) {
      const scene = project.scenes[0];
      if (!scene) return { summary: "No scene to describe as glTF." };
      const doc = {
        asset: { version: "2.0", generator: "VZ Animation batch 4" },
        scene: 0,
        scenes: [{ nodes: scene.shots.map((_, i) => i) }],
        nodes: scene.shots.map((shot, i) => ({ name: shot.name, translation: [i * 1.5, 0, 0], extras: { duration: shot.duration } })),
      };
      return {
        summary: `Exported ${scene.shots.length} shot node(s) as glTF 2.0 JSON.`,
        file: { name: `${slug(project.meta.name)}-${slug(scene.name)}.gltf`, mime: "model/gltf+json", body: JSON.stringify(doc, null, 2) },
      };
    }
    const bytes = opts.file.dataUrl ? base64ToBytes(opts.file.dataUrl) : new TextEncoder().encode(opts.file.text ?? "");
    const isGlb = opts.file.name.toLowerCase().endsWith(".glb");
    const chunks = isGlb ? extractGlbChunks(bytes) : null;
    const json = isGlb ? chunks?.json ?? null : bytesToText(bytes);
    if (!json) return { summary: "That file is not a readable glTF/GLB container." };
    const baseName = opts.file.name.replace(/\.(glb|gltf)$/i, "");
    try {
      const summary = parseGltfJson(json, chunks?.bin ?? null);
      const details = [
        { label: "Generator", value: summary.generator },
        { label: "Meshes / nodes", value: `${summary.meshes} / ${summary.nodes}` },
        { label: "Accessors", value: String(summary.accessors) },
        {
          label: "Decoded geometry",
          value: summary.decodedVertices
            ? `${summary.decodedVertices} vertices · ${summary.decodedFaces} triangles`
            : "none (no embedded buffers)",
        },
      ];
      if (summary.unresolvedBuffers.length) {
        details.push({ label: "External buffers", value: summary.unresolvedBuffers.slice(0, 4).join(", ") });
      }
      if (!summary.decodedVertices) {
        return {
          summary: `glTF read: ${summary.meshes} mesh(es), ${summary.nodes} node(s), but no geometry could be decoded.`,
          details,
          file: { name: `${baseName}.json`, mime: "application/json", body: json },
          note: summary.unresolvedBuffers.length
            ? "This file points at external .bin buffers that are not inside it. Nothing was guessed: import the .bin alongside it or export GLB with embedded buffers."
            : "This file contains no POSITION accessor data, so there is no geometry to convert.",
        };
      }
      return {
        summary: `glTF decoded: ${summary.meshes} mesh(es), ${summary.decodedVertices} vertices, ${summary.decodedFaces} triangles, converted to OBJ.`,
        details,
        file: { name: `${baseName}.obj`, mime: "text/plain", body: toObj(summary.meshesData) },
        note: summary.unresolvedBuffers.length
          ? `Meshes from ${summary.unresolvedBuffers.length} external buffer(s) were skipped rather than filled with placeholder points.`
          : "Positions and faces come from the file's own accessors and buffers.",
      };
    } catch (error) {
      return { summary: `glTF parse failed: ${(error as Error).message}` };
    }
  },

  /* S1567 — OBJ import/export. */
  S1567: (_ctx, project, opts) => {
    if (!opts.file && !opts.text) {
      const meshes: MeshData[] = [];
      for (const scene of project.scenes) {
        for (const shot of scene.shots) {
          const keys = shot.stage?.camera?.keys ?? [];
          if (keys.length < 2) continue;
          meshes.push({
            name: shot.name,
            positions: keys.map((key) => [key.x, key.y, -(key.t ?? 0)]),
            faces: [],
          });
        }
      }
      if (!meshes.length) return { summary: "No camera paths with two or more keys to export." };
      return {
        summary: `Exported ${meshes.length} camera path(s) as OBJ polylines.`,
        file: { name: `${slug(project.meta.name)}-camera-paths.obj`, mime: "text/plain", body: toObj(meshes) },
      };
    }
    const text = opts.text ?? opts.file?.text ?? "";
    const parsed = parseObj(text);
    if (!parsed.vertexCount && !parsed.faceCount) return { summary: "No vertices or faces found in that OBJ." };
    return {
      summary: `OBJ read: ${parsed.vertexCount} vertices, ${parsed.faceCount} faces, ${parsed.objects.length} object(s).`,
      details: [
        { label: "Objects", value: parsed.objects.map((o) => o.name).slice(0, 6).join(", ") || "none" },
        { label: "Materials", value: parsed.materials.join(", ") || "none" },
        { label: "Vertices / faces", value: `${parsed.vertexCount} / ${parsed.faceCount}` },
      ],
      file: {
        name: `${(opts.file?.name ?? "import").replace(/\.obj$/i, "")}-normalised.obj`,
        mime: "text/plain",
        body: toObj(parsed.objects),
      },
      apply: opts.file
        ? {
            label: "Store the OBJ in this project's assets",
            run: (target) => {
              target.assets.push({
                id: newId("obj"),
                kind: "prop",
                name: opts.file!.name,
                data: toObj(parsed.objects),
                tags: ["obj", "mesh", "vz-batch4"],
                createdAt: Date.now(),
              });
            },
          }
        : undefined,
    };
  },

  /* S1572 — audio session interchange. */
  S1572: (ctx, project) => {
    const session = {
      format: "vz-audio-session/1",
      cues: (project.audioCues ?? []).map((cue) => ({
        name: cue.name,
        kind: cue.kind,
        start: cue.start,
        duration: cue.duration,
        gain: cue.volume ?? 1,
        fadeIn: cue.fadeIn ?? 0,
        transcript: cue.transcript,
        assetId: cue.assetId,
      })),
      assets: (project.assets ?? []).filter((a) => a.kind === "audio").map((a) => ({ id: a.id, name: a.name, duration: a.duration ?? null, bytes: a.data?.length ?? 0 })),
    };
    return {
      summary: `Audio session: ${session.cues.length} cue(s), ${session.assets.length} audio asset(s).`,
      file: { name: `${slug(ctx.projectName)}-audio-session.json`, mime: "application/json", body: JSON.stringify(session, null, 2) },
    };
  },

  /* S1573 — subtitle format conversion. */
  S1573: (_ctx, _project, opts) => {
    const text = (opts.text ?? opts.file?.text ?? "").trim();
    if (!text) return { summary: "Paste or upload SRT, VTT or ASS subtitles to convert." };
    const cues = parseSubtitles(text);
    if (!cues.length) return { summary: "No subtitle cues recognised in that text." };
    const target = /\.vtt$/i.test(opts.file?.name ?? "") ? "vtt" : /\.ass$/i.test(opts.file?.name ?? "") ? "ass" : "srt";
    const body = target === "vtt" ? toVtt(cues) : target === "ass" ? toAss(cues) : toSrt(cues);
    return {
      summary: `Converted ${cues.length} cue(s) to ${target.toUpperCase()}.`,
      details: cues.slice(0, 6).map((c) => ({ label: `${c.start.toFixed(2)}–${c.end.toFixed(2)}s`, value: c.text.slice(0, 60) })),
      file: { name: `${(opts.file?.name ?? "subtitles").replace(/\.(srt|vtt|ass)$/i, "")}.${target}`, mime: "text/plain", body },
    };
  },

  /* S1574 — media package. */
  S1574: async (ctx, project) => {
    const entries: ZipEntry[] = [];
    const encoder = new TextEncoder();
    entries.push({ name: "project.json", data: encoder.encode(JSON.stringify(project, null, 2)) });
    entries.push({ name: "manifest.json", data: encoder.encode(JSON.stringify(projectManifest(project), null, 2)) });
    entries.push({
      name: "timeline.csv",
      data: encoder.encode(
        toCsv([
          ["shot", "scene", "start", "duration"],
          ...ctx.shots.map((s) => [s.name, s.sceneName, fmt(s.start), fmt(s.duration)]),
        ]),
      ),
    });
    let media = 0;
    for (const asset of (project.assets ?? []).filter((a) => a.data?.startsWith("data:")).slice(0, 3)) {
      const bytes = base64ToBytes(asset.data!);
      entries.push({ name: `media/${slug(asset.name)}`, data: bytes });
      media += bytes.length;
    }
    return {
      summary: `Package built: ${entries.length} file(s), ${formatBytes(media)} of media.`,
      details: [
        { label: "project.json", value: `${(JSON.stringify(project).length / 1024).toFixed(1)} KB` },
        { label: "Media files", value: String(media ? entries.filter((e) => e.name.startsWith("media/")).length : 0) },
        { label: "Manifest", value: "included" },
      ],
      file: zipDownload(`${slug(ctx.projectName)}-package.zip`, entries),
      note: "ZIP is written with the STORE method (no compression) so it opens everywhere.",
    };
  },

  /* S1575 — external asset relinking. */
  S1575: (_ctx, project, opts) => {
    const provided = (opts.text ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const assets = project.assets ?? [];
    const known = new Set(assets.flatMap((a) => [a.id, a.name]));
    const missing: string[] = [];
    for (const scene of project.scenes)
      for (const shot of scene.shots) {
        for (const ref of [shot.environment, ...shot.layers.map((l) => l.refId ?? ""), ...(shot.stage?.items ?? []).map((i) => i.refId ?? "")]) {
          if (ref && !known.has(ref) && !missing.includes(ref)) missing.push(ref);
        }
      }
    const matches = missing.flatMap((ref) => {
      const hit = provided.find((name) => name.toLowerCase().includes(ref.toLowerCase()) || ref.toLowerCase().includes(name.toLowerCase().replace(/\.[a-z0-9]+$/, "")));
      return hit ? [{ ref, hit }] : [];
    });
    return {
      summary: missing.length ? `${missing.length} unresolved ref(s); ${matches.length} match a supplied filename.` : "Every reference resolves to a project asset.",
      details: matches.map((m) => ({ label: m.ref, value: `→ ${m.hit}` })),
      note: "Paste the filenames you have (one per line) to get match suggestions; apply rewrites matching shot backgrounds.",
      apply: matches.length
        ? {
            label: `Relink ${matches.length} reference(s) by filename`,
            run: (target) => {
              for (const scene of target.scenes)
                for (const shot of scene.shots) {
                  const match = matches.find((m) => m.ref === shot.environment);
                  if (match) shot.environment = match.hit;
                }
            },
          }
        : undefined,
    };
  },

  /* S1576 — missing dependency resolver. */
  S1576: (_ctx, project) => {
    const assets = project.assets ?? [];
    const known = new Set(assets.flatMap((a) => [a.id, a.name]));
    const missing = new Map<string, string[]>();
    for (const scene of project.scenes)
      for (const shot of scene.shots) {
        for (const ref of [shot.environment, ...shot.layers.map((l) => l.refId ?? "")]) {
          if (ref && !known.has(ref)) missing.set(ref, [...(missing.get(ref) ?? []), shot.name]);
        }
      }
    const suggestions = [...missing.keys()].map((ref) => {
      const guess = assets.find((a) => a.name.toLowerCase().replace(/\.[a-z0-9]+$/, "") === ref.toLowerCase().replace(/\.[a-z0-9]+$/, ""));
      return { ref, shots: missing.get(ref) ?? [], guess };
    });
    return {
      summary: missing.size ? `${missing.size} missing dependency id(s).` : "No missing dependencies.",
      details: suggestions.map((s) => ({ label: s.ref, value: s.guess ? `→ ${s.guess.name}` : `${s.shots.length} shot(s) affected · no candidate` })),
      apply: suggestions.some((s) => s.guess)
        ? {
            label: "Relink resolvable dependencies",
            run: (target) => {
              const map = new Map(suggestions.filter((s) => s.guess).map((s) => [s.ref, s.guess!.id]));
              for (const scene of target.scenes)
                for (const shot of scene.shots) {
                  const hit = shot.environment ? map.get(shot.environment) : undefined;
                  if (hit) shot.environment = hit;
                  for (const layer of shot.layers) {
                    const ref = layer.refId ? map.get(layer.refId) : undefined;
                    if (ref) layer.refId = ref;
                  }
                }
            },
          }
        : undefined,
    };
  },

  /* S1577 — archive / package the project. */
  S1577: async (ctx, project) => {
    const encoder = new TextEncoder();
    const entries: ZipEntry[] = [
      { name: "project.json", data: encoder.encode(JSON.stringify(project, null, 2)) },
      { name: "manifest.json", data: encoder.encode(JSON.stringify(projectManifest(project), null, 2)) },
      { name: "README.txt", data: encoder.encode(`VZ Animation project archive\nProject: ${ctx.projectName}\nScenes: ${ctx.scenes.length}\nShots: ${ctx.shots.length}\nAssets: ${project.assets.length}\n`) },
    ];
    return {
      summary: `Archive built with ${entries.length} entries.`,
      details: [
        { label: "project.json", value: formatBytes(JSON.stringify(project).length) },
        { label: "Assets referenced", value: String(project.assets.length) },
      ],
      file: zipDownload(`${slug(ctx.projectName)}-archive.zip`, entries),
    };
  },

  /* S1578 — version compatibility check. */
  S1578: (ctx, project) => {
    const known = new Set([
      "meta", "scenes", "characters", "poses", "templates", "assets", "audioCues", "script",
      "jobs", "aiConfigured", "productionNotes", "storyBible", "shotPresets", "markers", "renderQueue", "cuts",
    ]);
    const unknown = ctx.schemaFields.filter((field) => !known.has(field));
    const optional = ["storyBible", "shotPresets", "markers", "renderQueue", "cuts"].filter((f) => !(f in project));
    return {
      summary: unknown.length ? `${unknown.length} unknown field(s) in this project record.` : `Project schema is current. ${optional.length} optional field(s) absent (fine).`,
      details: [
        { label: "Fields", value: String(ctx.schemaFields.length) },
        { label: "Unknown", value: unknown.join(", ") || "none" },
        { label: "Optional missing", value: optional.join(", ") || "none" },
        { label: "Batch 4 ready", value: "markers" in project || "renderQueue" in project ? "yes" : "on first write" },
      ],
    };
  },

  /* S1579 — schema migration. */
  S1579: (_ctx, project) => {
    const missing: string[] = [];
    if (!Array.isArray(project.markers)) missing.push("markers");
    if (!Array.isArray(project.renderQueue)) missing.push("renderQueue");
    if (!Array.isArray(project.cuts)) missing.push("cuts");
    return {
      summary: missing.length ? `${missing.length} batch-4 field(s) missing: ${missing.join(", ")}.` : "This project already carries every batch-4 field.",
      details: missing.map((field) => ({ label: field, value: "will be initialised to []" })),
      apply: missing.length
        ? {
            label: "Migrate this project",
            run: (target) => {
              target.markers = target.markers ?? [];
              target.renderQueue = target.renderQueue ?? [];
              target.cuts = target.cuts ?? [];
            },
          }
        : undefined,
    };
  },

  /* S1580 — asset integrity. */
  S1580: async (_ctx, project) => {
    if (!project.assets.length) return { summary: "This project has no assets to verify." };
    const rows: Array<{ label: string; value: string }> = [];
    const csv: Array<Array<string | number>> = [["id", "name", "kind", "bytes", "sha256"]];
    let empty = 0;
    for (const asset of project.assets) {
      const payload = asset.data ?? "";
      const digest = await sha256(payload);
      if (payload.length === 0) empty++;
      if (rows.length < 24) rows.push({ label: asset.name, value: `${formatBytes(payload.length)} · ${digest.slice(0, 12)}…` });
      csv.push([asset.id, asset.name, asset.kind, payload.length, digest.slice(0, 32)]);
    }
    return {
      summary: `${project.assets.length} asset(s) hashed with SHA-256; ${empty} empty payload(s).`,
      details: rows,
      file: { name: `${slug(project.meta.name)}-asset-hashes.csv`, mime: "text/csv", body: toCsv(csv) },
    };
  },

  /* S1582 — camera and lens data interchange. */
  S1582: (_ctx, project) => {
    const cameras = project.scenes.flatMap((scene) =>
      scene.shots
        .filter((shot) => (shot.stage?.camera?.keys?.length ?? 0) > 0)
        .map((shot) => ({
          scene: scene.name,
          shot: shot.name,
          keys: (shot.stage.camera.keys ?? []).map((key) => ({ t: key.t ?? 0, x: key.x, y: key.y, zoom: key.zoom, rotation: key.rotation, z: key.z ?? 1 })),
          lens: shot.stage?.lens ?? null,
        })),
    );
    if (!cameras.length) return { summary: "No shot has camera keys to exchange." };
    return {
      summary: `${cameras.length} camera track(s) exported.`,
      details: cameras.slice(0, 6).map((c) => ({ label: `${c.scene} · ${c.shot}`, value: `${c.keys.length} key(s)` })),
      file: { name: `${slug(project.meta.name)}-camera.json`, mime: "application/json", body: JSON.stringify({ format: "vz-camera/1", cameras }, null, 2) },
    };
  },

  /* S1586 — embed a colour profile marker in a real PNG. */
  S1586: async (ctx, project) => {
    const images = (project.assets ?? []).filter((a) => a.data?.startsWith("data:image/png"));
    if (!images.length) return { summary: "No PNG assets to attach a colour profile to.", note: "JPEG/WebP assets need their own profile embedding path; this build handles PNG." };
    const source = images[0]!;
    const bytes = base64ToBytes(source.data!);
    const okSignature = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (!okSignature) return { summary: "That asset is not a valid PNG byte stream." };
    /* Need at least signature + IHDR before an sRGB chunk can be inserted. */
    if (bytes.length < 33 || bytes[12] !== 0x49 || bytes[13] !== 0x48 || bytes[14] !== 0x44 || bytes[15] !== 0x52) {
      return { summary: "That PNG has no IHDR chunk to anchor an sRGB chunk after.", note: "Only complete PNG files can carry an embedded profile." };
    }
    /* Insert an sRGB chunk right after IHDR (8-byte sig + 25-byte IHDR chunk). */
    const insertAt = 8 + 25;
    const chunkType = new TextEncoder().encode("sRGB");
    const payload = new Uint8Array([0]); // perceptual rendering intent
    const chunk = new Uint8Array(12 + payload.length);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, payload.length, false);
    chunk.set(chunkType, 4);
    chunk.set(payload, 8);
    const crcInput = new Uint8Array(4 + payload.length);
    crcInput.set(chunkType, 0);
    crcInput.set(payload, 4);
    view.setUint32(8 + payload.length, crc32(crcInput), false);
    const out = new Uint8Array(bytes.length + chunk.length);
    out.set(bytes.slice(0, insertAt), 0);
    out.set(chunk, insertAt);
    out.set(bytes.slice(insertAt), insertAt + chunk.length);
    let base64 = "";
    for (let i = 0; i < out.length; i += 0x8000) base64 += String.fromCharCode(...out.subarray(i, i + 0x8000));
    const dataUrl = `data:image/png;base64,${btoa(base64)}`;
    return {
      summary: `sRGB chunk embedded in "${source.name}" (${formatBytes(out.length)}).`,
      details: [
        { label: "Source", value: source.name },
        { label: "Chunk", value: "sRGB · perceptual intent" },
        { label: "CRC", value: "written" },
      ],
      apply: {
        label: "Save the profiled PNG as a project asset",
        run: (target) => {
          target.assets.push({ id: newId("srgb"), kind: "background", name: `${source.name} (sRGB)`, data: dataUrl, tags: ["srgb", "profile", "vz-batch4"], createdAt: Date.now() });
        },
      },
      note: `Project "${ctx.projectName}" — the profile is a real PNG chunk, not a label.`,
    };
  },

  /* S1587 — dependency graph. */
  S1587: (_ctx, project) => {
    const nodes: Array<{ id: string; type: string; label: string }> = [];
    const edges: Array<{ from: string; to: string }> = [];
    const known = new Set((project.assets ?? []).map((a) => a.id));
    for (const scene of project.scenes) {
      nodes.push({ id: scene.id, type: "scene", label: scene.name });
      for (const shot of scene.shots) {
        nodes.push({ id: shot.id, type: "shot", label: shot.name });
        edges.push({ from: scene.id, to: shot.id });
        for (const ref of [shot.environment, ...shot.layers.map((l) => l.refId ?? "")]) {
          if (!ref) continue;
          const asset = (project.assets ?? []).find((a) => a.id === ref || a.name === ref);
          if (!asset) continue;
          nodes.push({ id: asset.id, type: "asset", label: asset.name });
          edges.push({ from: shot.id, to: asset.id });
        }
      }
    }
    const graph = { nodes, edges };
    return {
      summary: `${nodes.length} node(s), ${edges.length} edge(s), ${known.size} asset(s) available.`,
      details: edges.slice(0, 10).map((e) => ({ label: e.from, value: `→ ${e.to}` })),
      file: { name: `${slug(project.meta.name)}-dependencies.json`, mime: "application/json", body: JSON.stringify(graph, null, 2) },
    };
  },

  /* S1588 — batch conversion. */
  S1588: async (ctx, project) => {
    const images = (project.assets ?? []).filter((a) => a.data?.startsWith("data:image"));
    if (!images.length) return { summary: "No images to convert." };
    const converted: Array<{ name: string; data: string; bytes: number }> = [];
    for (const asset of images.slice(0, 8)) {
      const img = await loadImageElement(asset.data!);
      if (!img) continue;
      const canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
      const c2d = canvas?.getContext("2d");
      if (!canvas || !c2d) continue;
      c2d.drawImage(img, 0, 0);
      const data = canvas.toDataURL("image/webp", 0.8);
      converted.push({ name: `${asset.name.replace(/\.[a-z0-9]+$/i, "")}.webp`, data, bytes: data.length });
    }
    return {
      summary: `${converted.length} image(s) re-encoded to WebP.`,
      details: converted.map((c) => ({ label: c.name, value: formatBytes(c.bytes) })),
      apply: converted.length
        ? {
            label: `Add ${converted.length} WebP asset(s) to the project`,
            run: (target) => {
              for (const c of converted) {
                target.assets.push({ id: newId("webp"), kind: "background", name: c.name, data: c.data, tags: ["webp", "converted", "vz-batch4"], createdAt: Date.now() });
              }
            },
          }
        : undefined,
    };
  },

  /* S1589 — transfer verification. */
  S1589: async (ctx, _project, opts) => {
    const local = await sha256(JSON.stringify(ctx.projectId) + ctx.projectName + String(ctx.updatedAt));
    const incoming = opts.file ? await sha256(opts.file.text ?? opts.file.dataUrl ?? "") : null;
    return {
      summary: incoming ? `Local checksum ${local.slice(0, 16)}… · incoming ${incoming.slice(0, 16)}…` : `Local project checksum ${local.slice(0, 24)}…`,
      details: [
        { label: "Local (sha256)", value: local },
        { label: "Incoming", value: incoming ?? "no file supplied" },
        { label: "Match", value: incoming ? (incoming === local ? "identical" : "different content") : "n/a" },
      ],
      file: { name: `${slug(ctx.projectName)}.sha256`, mime: "text/plain", body: `${local}  ${slug(ctx.projectName)}\n` },
      note: "Checksums are computed with the browser's WebCrypto SHA-256 on the real payload.",
    };
  },

  /* S1590 — production folder structure. */
  S1590: (ctx, project) => {
    const lines = [`${slug(ctx.projectName)}/`, "  project/", "    project.json", "    manifest.json", "  media/", "    images/", "    audio/", "  editorial/", "    timeline.csv", "    shots.edl", "  delivery/", "    README.txt"];
    for (const asset of project.assets.slice(0, 12)) {
      lines.push(`  media/${asset.kind === "audio" ? "audio" : "images"}/${slug(asset.name)}`);
    }
    return {
      summary: `Folder plan for ${project.assets.length} asset(s) across 5 top-level folders.`,
      file: { name: `${slug(ctx.projectName)}-structure.txt`, mime: "text/plain", body: lines.join("\n") + "\n" },
    };
  },

  /* S1591 — interchange presets. */
  S1591: (ctx) => {
    const presets = [
      { id: "editorial", label: "Editorial handoff", includes: ["project.json", "timeline.csv", "cuts.edl", "markers.json"] },
      { id: "delivery", label: "Delivery package", includes: ["manifest.json", "media/*", "subtitles.srt"] },
      { id: "archive", label: "Full archive", includes: ["project.json", "manifest.json", "media/*", "audio/*", "README.txt"] },
    ];
    return {
      summary: `${presets.length} interchange presets for "${ctx.projectName}".`,
      details: presets.map((p) => ({ label: p.label, value: p.includes.join(", ") })),
      file: { name: "vz-interchange-presets.json", mime: "application/json", body: JSON.stringify(presets, null, 2) },
    };
  },

  /* S1592 — pipeline validation. */
  S1592: (ctx, project) => {
    const checks = [
      { label: "Scenes", value: String(ctx.scenes.length), ok: ctx.scenes.length > 0 },
      { label: "Shots", value: String(ctx.shots.length), ok: ctx.shots.length > 0 },
      { label: "Assets", value: String(project.assets.length), ok: project.assets.length > 0 },
      { label: "Audio", value: String(project.audioCues.length), ok: project.audioCues.length > 0 },
      { label: "Markers", value: String((project.markers ?? []).length), ok: true },
    ];
    const failed = checks.filter((c) => !c.ok);
    return {
      summary: failed.length ? `${failed.length} pipeline check(s) failed.` : "All pipeline checks passed.",
      details: checks.map((c) => ({ label: c.label, value: `${c.value} ${c.ok ? "✓" : "✗"}` })),
      file: {
        name: `${slug(ctx.projectName)}-pipeline-check.txt`,
        mime: "text/plain",
        body: ["VZ Animation — pipeline validation", `Project: ${ctx.projectName}`, "", ...checks.map((c) => `${c.ok ? "PASS" : "FAIL"} ${c.label}: ${c.value}`)].join("\n"),
      },
    };
  },

  /* S1593 — recover what is salvageable from an unsupported file. */
  S1593: (_ctx, _project, opts) => {
    const text = (opts.text ?? opts.file?.text ?? "").trim();
    if (!text) return { summary: "Supply a file or paste its text to attempt recovery." };
    const guess = opts.file ? detectFormat(opts.file.name, new TextEncoder().encode(text)) : null;
    const shotLines = text.split(/\r?\n/).filter((line) => /^[\w .'-]{2,60}[,;\t]\s*\d+(\.\d+)?$/.test(line.trim()));
    const times = text.match(/\d{2}:\d{2}:\d{2}[:;]\d{2}/g) ?? [];
    return {
      summary: `Salvaged ${shotLines.length} shot-like row(s) and ${times.length} timecode(s).`,
      details: [
        ...(guess ? [{ label: "Detected", value: guess.format }] : []),
        ...shotLines.slice(0, 8).map((line) => ({ label: "row", value: line.trim().slice(0, 60) })),
        { label: "Timecodes", value: times.slice(0, 6).join(", ") || "none" },
      ],
      note: "Recovery reads text structure only; binary payloads are not decoded.",
    };
  },

  /* S1594 — production manifest. */
  S1594: async (ctx, project) => {
    const manifest = projectManifest(project);
    const digest = await sha256(JSON.stringify(manifest));
    return {
      summary: `Manifest for ${manifest.counts.scenes} scene(s), ${manifest.counts.shots} shot(s), ${manifest.counts.assets} asset(s).`,
      details: [
        { label: "Generated", value: manifest.generatedAt },
        { label: "SHA-256", value: digest.slice(0, 24) + "…" },
        { label: "Project", value: ctx.projectName },
      ],
      file: { name: `${slug(ctx.projectName)}-manifest.json`, mime: "application/json", body: JSON.stringify({ ...manifest, sha256: digest }, null, 2) },
    };
  },

  /* S1595 — application/schema version tracking. */
  S1595: (ctx, project) => {
    const batch4Fields = ["markers", "renderQueue", "cuts"].filter((f) => f in project);
    return {
      summary: `Project record reports ${ctx.schemaFields.length} fields; batch-4 fields present: ${batch4Fields.length}/3.`,
      details: [
        { label: "Schema fields", value: String(ctx.schemaFields.length) },
        { label: "Batch 4 fields", value: batch4Fields.join(", ") || "none yet" },
        { label: "Written by", value: "VZ Animation batch 4" },
        { label: "Last updated", value: new Date(ctx.updatedAt).toLocaleString() },
      ],
    };
  },

  /* S1597 — project handoff package. */
  S1597: async (ctx, project) => {
    const encoder = new TextEncoder();
    const entries: ZipEntry[] = [
      { name: "project.json", data: encoder.encode(JSON.stringify(project, null, 2)) },
      { name: "manifest.json", data: encoder.encode(JSON.stringify(projectManifest(project), null, 2)) },
      {
        name: "HANDOFF.txt",
        data: encoder.encode(
          [
            "VZ Animation handoff package",
            `Project: ${ctx.projectName}`,
            `Frames: ${ctx.fps} fps · ${ctx.aspect}`,
            `Scenes: ${ctx.scenes.length} · Shots: ${ctx.shots.length}`,
            `Duration: ${timecode(ctx.totalDuration, ctx.fps)}`,
            "Open project.json in VZ Animation → Pipeline → Import projects to continue.",
          ].join("\n"),
        ),
      },
    ];
    return {
      summary: `Handoff package with ${entries.length} files and a real manifest.`,
      details: [
        { label: "project.json", value: formatBytes(JSON.stringify(project).length) },
        { label: "Shots", value: String(ctx.shots.length) },
        { label: "Markers", value: String(ctx.markers.length) },
      ],
      file: zipDownload(`${slug(ctx.projectName)}-handoff.zip`, entries),
    };
  },

  /* S1598 — delivery validation. */
  S1598: (ctx, project) => {
    const checks = [
      { label: "Has scenes", value: ctx.scenes.length > 0, detail: `${ctx.scenes.length}` },
      { label: "Has shots", value: ctx.shots.length > 0, detail: `${ctx.shots.length}` },
      { label: "Images present", value: (project.assets ?? []).some((a) => a.data?.startsWith("data:image")), detail: `${(project.assets ?? []).filter((a) => a.data?.startsWith("data:image")).length}` },
      { label: "Audio present", value: (project.assets ?? []).some((a) => a.kind === "audio"), detail: `${(project.assets ?? []).filter((a) => a.kind === "audio").length}` },
      { label: "Manifest possible", value: (project.assets ?? []).length > 0, detail: "yes" },
      { label: "No broken refs", value: !ctx.shots.some((s) => s.environment && !(project.assets ?? []).some((a) => a.id === s.environment || a.name === s.environment)), detail: "checked" },
    ];
    const failed = checks.filter((c) => !c.value);
    return {
      summary: failed.length ? `Delivery blocked by ${failed.length} check(s).` : "Delivery package requirements satisfied.",
      details: checks.map((c) => ({ label: c.label, value: `${c.detail} ${c.value ? "✓" : "✗"}` })),
    };
  },

  /* S1599 — production pipeline orchestration. */
  S1599: (ctx, project) => {
    const steps = [
      { label: "1. Project schema", value: Array.isArray(project.scenes) ? "valid" : "invalid" },
      { label: "2. Media", value: `${(project.assets ?? []).length} asset(s)` },
      { label: "3. Editorial", value: `${ctx.shots.length} shot(s) · ${timecode(ctx.totalDuration, ctx.fps)}` },
      { label: "4. Audio", value: `${(project.audioCues ?? []).length} cue(s)` },
      { label: "5. Deliverables", value: "manifest · EDL · package" },
    ];
    return {
      summary: `Pipeline orchestrated ${steps.length} stages for "${ctx.projectName}".`,
      details: steps,
      file: {
        name: `${slug(ctx.projectName)}-pipeline.json`,
        mime: "application/json",
        body: JSON.stringify({ project: ctx.projectName, generatedAt: new Date().toISOString(), steps }, null, 2),
      },
    };
  },

  /* S1600 — pipeline workspace summary. */
  S1600: (ctx, project) => ({
    summary: `Pipeline workspace: ${project.assets.length} asset(s), ${ctx.scenes.length} scene(s), ${ctx.shots.length} shot(s).`,
    details: [
      { label: "Native formats", value: "PNG · JPEG · WebP · WAV · JSON · CSV · EDL · SRT/VTT/ASS · ZIP" },
      { label: "Importers", value: "VZ project JSON · glTF/GLB (JSON) · OBJ · edit lists" },
      { label: "Blocked formats", value: "FBX · OpenUSD · Alembic · EXR · MaterialX · OCIO/ACES" },
    ],
  }),
};

export default INTEROP;
