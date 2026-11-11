/**
 * Vorzeliqzy Project Store — localStorage-backed project management.
 * Handles projects, folders, favorites, duplication, snapshots, and search.
 */

import type { Track, Marker } from "@/components/editor/EditorContext";

/* ─── Types ─── */

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  duration: number;
  ratio: "9:16" | "16:9" | "1:1" | "4:5";
  folderId: string | null;
  favorite: boolean;
  archived: boolean;
  thumbnail: string | null;
  mediaSize: number; // estimated MB
  tags: string[];
  approvalState: "draft" | "review" | "changes-requested" | "approved" | "final";
}

export interface ProjectData {
  meta: ProjectMeta;
  tracks: Track[];
  markers: Marker[];
  clipNotes: Record<string, string>; // clipId → note
  clipColors: Record<string, string>; // clipId → color label
  versionHistory: ProjectVersion[];
  snapshots: ProjectSnapshot[];
  timelineComments: TimelineComment[];
  brandKit: BrandKit;
  exportPresets: ExportPreset[];
  reviewChecklist: ReviewCheckItem[];
  macros: EditingMacro[];
}

export interface ProjectVersion {
  id: string;
  label: string;
  timestamp: number;
  tracks: Track[];
  markers: Marker[];
}

export interface ProjectSnapshot {
  id: string;
  name: string;
  timestamp: number;
  tracks: Track[];
  markers: Marker[];
}

export interface TimelineComment {
  id: string;
  time: number;
  text: string;
  author: string;
  resolved: boolean;
  timestamp: number;
}

export interface BrandKit {
  logoUrl: string | null;
  colors: string[];
  fonts: string[];
  introStyle: string | null;
  outroStyle: string | null;
  watermarkText: string;
  watermarkPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center";
  captionFont: string;
  captionColor: string;
}

export interface ExportPreset {
  id: string;
  name: string;
  resolution: string;
  fps: string;
  codec: string;
  quality: number;
  audioQuality: string;
  audioFormat: string;
  platform: string;
}

export interface ReviewCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

export interface EditingMacro {
  id: string;
  name: string;
  actions: MacroAction[];
  createdAt: number;
}

export interface MacroAction {
  type: string;
  params: Record<string, unknown>;
}

export interface ProjectFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: number;
  color: string;
}

/* ─── Storage Keys ─── */

const STORAGE_PREFIX = "vz_";
const PROJECTS_KEY = `${STORAGE_PREFIX}projects`;
const FOLDERS_KEY = `${STORAGE_PREFIX}folders`;
const CURRENT_PROJECT_KEY = `${STORAGE_PREFIX}current_project`;
const TRIAL_KEY = `${STORAGE_PREFIX}trial`;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Storage full — silently degrade
  }
}

/* ─── Project CRUD ─── */

export function getAllProjects(): ProjectMeta[] {
  return load<ProjectMeta[]>(PROJECTS_KEY, []);
}

export function getProject(id: string): ProjectData | null {
  const projects = load<Record<string, ProjectData>>(`${STORAGE_PREFIX}project_data`, {});
  return projects[id] ?? null;
}

export function saveProject(data: ProjectData) {
  const projects = load<Record<string, ProjectData>>(`${STORAGE_PREFIX}project_data`, {});
  projects[data.meta.id] = data;
  save(`${STORAGE_PREFIX}project_data`, projects);

  // Update meta index
  const metas = getAllProjects();
  const idx = metas.findIndex((m) => m.id === data.meta.id);
  if (idx >= 0) {
    metas[idx] = data.meta;
  } else {
    metas.push(data.meta);
  }
  save(PROJECTS_KEY, metas);
}

export function deleteProject(id: string) {
  const projects = load<Record<string, ProjectData>>(`${STORAGE_PREFIX}project_data`, {});
  delete projects[id];
  save(`${STORAGE_PREFIX}project_data`, projects);

  const metas = getAllProjects().filter((m) => m.id !== id);
  save(PROJECTS_KEY, metas);
}

export function createProject(name: string, tracks: Track[], markers: Marker[], ratio: "9:16" | "16:9" | "1:1" | "4:5"): ProjectData {
  const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = Date.now();
  const data: ProjectData = {
    meta: { id, name, createdAt: now, updatedAt: now, duration: 0, ratio, folderId: null, favorite: false, archived: false, thumbnail: null, mediaSize: 0, tags: [], approvalState: "draft" },
    tracks, markers,
    clipNotes: {}, clipColors: {},
    versionHistory: [], snapshots: [],
    timelineComments: [],
    brandKit: { logoUrl: null, colors: ["#d4a053", "#ffffff"], fonts: ["Space Grotesk"], introStyle: null, outroStyle: null, watermarkText: "", watermarkPosition: "bottom-right", captionFont: "Space Grotesk", captionColor: "#ffffff" },
    exportPresets: [],
    reviewChecklist: [
      { id: "chk_1", label: "Audio checked", checked: false },
      { id: "chk_2", label: "Captions checked", checked: false },
      { id: "chk_3", label: "Color checked", checked: false },
      { id: "chk_4", label: "Branding checked", checked: false },
      { id: "chk_5", label: "Export checked", checked: false },
    ],
    macros: [],
  };
  saveProject(data);
  return data;
}

/* ─── Project Operations ─── */

export function duplicateProject(id: string): ProjectData | null {
  const original = getProject(id);
  if (!original) return null;
  const now = Date.now();
  const newId = `proj_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const dup: ProjectData = {
    ...JSON.parse(JSON.stringify(original)),
    meta: {
      ...original.meta,
      id: newId,
      name: `${original.meta.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
      favorite: false,
      archived: false,
    },
  };
  saveProject(dup);
  return dup;
}

export function toggleFavorite(id: string) {
  const metas = getAllProjects();
  const meta = metas.find((m) => m.id === id);
  if (meta) {
    meta.favorite = !meta.favorite;
    save(PROJECTS_KEY, metas);
  }
}

export function archiveProject(id: string) {
  const metas = getAllProjects();
  const meta = metas.find((m) => m.id === id);
  if (meta) {
    meta.archived = true;
    save(PROJECTS_KEY, metas);
  }
}

export function restoreProject(id: string) {
  const metas = getAllProjects();
  const meta = metas.find((m) => m.id === id);
  if (meta) {
    meta.archived = false;
    save(PROJECTS_KEY, metas);
  }
}

export function renameProject(id: string, name: string) {
  const metas = getAllProjects();
  const meta = metas.find((m) => m.id === id);
  if (meta) {
    meta.name = name;
    meta.updatedAt = Date.now();
    save(PROJECTS_KEY, metas);
  }
}

export function setApprovalState(id: string, state: ProjectMeta["approvalState"]) {
  const metas = getAllProjects();
  const meta = metas.find((m) => m.id === id);
  if (meta) {
    meta.approvalState = state;
    meta.updatedAt = Date.now();
    save(PROJECTS_KEY, metas);
  }
}

/* ─── Snapshots ─── */

export function saveSnapshot(projectId: string, name: string, tracks: Track[], markers: Marker[]) {
  const data = getProject(projectId);
  if (!data) return;
  data.snapshots.push({ id: `snap_${Date.now()}`, name, timestamp: Date.now(), tracks: JSON.parse(JSON.stringify(tracks)), markers: JSON.parse(JSON.stringify(markers)) });
  saveProject(data);
}

export function restoreSnapshot(projectId: string, snapshotId: string): { tracks: Track[]; markers: Marker[] } | null {
  const data = getProject(projectId);
  if (!data) return null;
  const snap = data.snapshots.find((s) => s.id === snapshotId);
  if (!snap) return null;
  return { tracks: JSON.parse(JSON.stringify(snap.tracks)), markers: JSON.parse(JSON.stringify(snap.markers)) };
}

export function deleteSnapshot(projectId: string, snapshotId: string) {
  const data = getProject(projectId);
  if (!data) return;
  data.snapshots = data.snapshots.filter((s) => s.id !== snapshotId);
  saveProject(data);
}

/* ─── Version History ─── */

export function saveVersion(projectId: string, label: string, tracks: Track[], markers: Marker[]) {
  const data = getProject(projectId);
  if (!data) return;
  data.versionHistory.push({ id: `ver_${Date.now()}`, label, timestamp: Date.now(), tracks: JSON.parse(JSON.stringify(tracks)), markers: JSON.parse(JSON.stringify(markers)) });
  // Keep only last 30 versions
  if (data.versionHistory.length > 30) data.versionHistory = data.versionHistory.slice(-30);
  saveProject(data);
}

/* ─── Timeline Comments ─── */

export function addTimelineComment(projectId: string, time: number, text: string, author: string) {
  const data = getProject(projectId);
  if (!data) return;
  data.timelineComments.push({ id: `cmt_${Date.now()}`, time, text, author, resolved: false, timestamp: Date.now() });
  saveProject(data);
}

export function resolveTimelineComment(projectId: string, commentId: string) {
  const data = getProject(projectId);
  if (!data) return;
  const cmt = data.timelineComments.find((c) => c.id === commentId);
  if (cmt) cmt.resolved = true;
  saveProject(data);
}

/* ─── Review Checklist ─── */

export function toggleCheckItem(projectId: string, itemId: string) {
  const data = getProject(projectId);
  if (!data) return;
  const item = data.reviewChecklist.find((c) => c.id === itemId);
  if (item) item.checked = !item.checked;
  saveProject(data);
}

/* ─── Brand Kit ─── */

export function updateBrandKit(projectId: string, updates: Partial<BrandKit>) {
  const data = getProject(projectId);
  if (!data) return;
  data.brandKit = { ...data.brandKit, ...updates };
  saveProject(data);
}

/* ─── Clip Notes & Colors ─── */

export function setClipNote(projectId: string, clipId: string, note: string) {
  const data = getProject(projectId);
  if (!data) return;
  data.clipNotes[clipId] = note;
  saveProject(data);
}

export function setClipColor(projectId: string, clipId: string, color: string) {
  const data = getProject(projectId);
  if (!data) return;
  data.clipColors[clipId] = color;
  saveProject(data);
}

/* ─── Search & Sort ─── */

export type SortField = "updatedAt" | "createdAt" | "name" | "duration";
export type SortDir = "asc" | "desc";

export function searchProjects(query: string, sortField: SortField = "updatedAt", sortDir: SortDir = "desc", includeArchived = false): ProjectMeta[] {
  let projects = getAllProjects();
  if (!includeArchived) projects = projects.filter((p) => !p.archived);
  if (query.trim()) {
    const q = query.toLowerCase();
    projects = projects.filter((p) => p.name.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)));
  }
  projects.sort((a, b) => {
    const av = a[sortField] ?? 0;
    const bv = b[sortField] ?? 0;
    if (typeof av === "string" && typeof bv === "string") return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
  });
  return projects;
}

/* ─── Folders ─── */

export function getAllFolders(): ProjectFolder[] {
  return load<ProjectFolder[]>(FOLDERS_KEY, []);
}

export function createFolder(name: string, parentId: string | null = null): ProjectFolder {
  const folders = getAllFolders();
  const folder: ProjectFolder = { id: `folder_${Date.now()}`, name, parentId, createdAt: Date.now(), color: "#d4a053" };
  folders.push(folder);
  save(FOLDERS_KEY, folders);
  return folder;
}

export function deleteFolder(id: string) {
  const folders = getAllFolders().filter((f) => f.id !== id);
  save(FOLDERS_KEY, folders);
  // Move projects in this folder to root
  const metas = getAllProjects();
  for (const m of metas) {
    if (m.folderId === id) m.folderId = null;
  }
  save(PROJECTS_KEY, metas);
}

export function renameFolder(id: string, name: string) {
  const folders = getAllFolders();
  const f = folders.find((f) => f.id === id);
  if (f) f.name = name;
  save(FOLDERS_KEY, folders);
}

export function moveToFolder(projectId: string, folderId: string | null) {
  const metas = getAllProjects();
  const meta = metas.find((m) => m.id === projectId);
  if (meta) {
    meta.folderId = folderId;
    save(PROJECTS_KEY, metas);
  }
}

/* ─── Trial System ─── */

interface TrialState {
  startDate: number;
  tier: "premium" | "premium_plus";
}

export function startTrial(tier: "premium" | "premium_plus" = "premium_plus") {
  const trial: TrialState = { startDate: Date.now(), tier };
  save(TRIAL_KEY, trial);
}

export function getTrialStatus(): { active: boolean; tier: "premium" | "premium_plus"; daysLeft: number } | null {
  const trial = load<TrialState | null>(TRIAL_KEY, null);
  if (!trial) return null;
  const elapsed = Date.now() - trial.startDate;
  const threeDays = 3 * 24 * 60 * 60 * 1000;
  const remaining = threeDays - elapsed;
  if (remaining <= 0) return null;
  return { active: true, tier: trial.tier, daysLeft: Math.ceil(remaining / (24 * 60 * 60 * 1000)) };
}

/* ─── Current Project ─── */

export function setCurrentProject(id: string | null) {
  if (id) save(CURRENT_PROJECT_KEY, id);
  else localStorage.removeItem(CURRENT_PROJECT_KEY);
}

export function getCurrentProjectId(): string | null {
  return load<string | null>(CURRENT_PROJECT_KEY, null);
}

/* ─── Media Library (per-project) ─── */

export interface MediaItem {
  id: string;
  name: string;
  type: "video" | "audio" | "image" | "font" | "sticker";
  url: string;
  size: number;
  duration?: number;
  tags: string[];
  addedAt: number;
}

const MEDIA_KEY = `${STORAGE_PREFIX}media`;

export function getMediaItems(projectId: string): MediaItem[] {
  const all = load<Record<string, MediaItem[]>>(MEDIA_KEY, {});
  return all[projectId] ?? [];
}

export function addMediaItem(projectId: string, item: MediaItem) {
  const all = load<Record<string, MediaItem[]>>(MEDIA_KEY, {});
  if (!all[projectId]) all[projectId] = [];
  all[projectId].push(item);
  save(MEDIA_KEY, all);
}

export function removeMediaItem(projectId: string, itemId: string) {
  const all = load<Record<string, MediaItem[]>>(MEDIA_KEY, {});
  if (all[projectId]) {
    all[projectId] = all[projectId].filter((m) => m.id !== itemId);
    save(MEDIA_KEY, all);
  }
}

export function tagMediaItem(projectId: string, itemId: string, tags: string[]) {
  const all = load<Record<string, MediaItem[]>>(MEDIA_KEY, {});
  const item = all[projectId]?.find((m) => m.id === itemId);
  if (item) {
    item.tags = tags;
    save(MEDIA_KEY, all);
  }
}

export function detectDuplicateMedia(projectId: string): MediaItem[][] {
  const items = getMediaItems(projectId);
  const groups: MediaItem[][] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) continue;
    const dupes = items.filter((other) => other.id !== item.id && other.name === item.name && other.size === item.size);
    if (dupes.length > 0) {
      groups.push([item, ...dupes]);
      seen.add(item.id);
      dupes.forEach((d) => seen.add(d.id));
    }
  }
  return groups;
}

export function detectUnusedMedia(projectId: string, usedClipLabels: Set<string>): MediaItem[] {
  const items = getMediaItems(projectId);
  return items.filter((item) => !usedClipLabels.has(item.name));
}
