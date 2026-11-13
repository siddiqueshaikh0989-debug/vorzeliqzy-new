/**
 * Batch 5 shared helpers — collaboration and QA both work on the real stored
 * project (scenes, shots, characters, rigs, assets, cues, render queue).
 *
 * Nothing here invents data: picks are filtered from what the project has, and
 * permission checks come from the project's own member list.
 */
import type {
  AnimProject,
  CollabAction,
  CollabMember,
  CollabState,
  QaIssue,
  QaSeverity,
  QaRun,
} from "../animation-studio/types";
import { readProject, writeProject, cloneProject, PROJECT_UPDATED_EVENT } from "../vz-batch4/context";

export { readProject, writeProject, cloneProject, PROJECT_UPDATED_EVENT };

export interface B5Detail {
  label: string;
  value: string;
}

export interface B5File {
  name: string;
  mime: string;
  body: string | Blob;
}

export interface B5Apply {
  label: string;
  run: (project: AnimProject) => void;
}

export interface B5Result {
  summary: string;
  details?: B5Detail[] | undefined;
  file?: B5File | undefined;
  apply?: B5Apply | undefined;
  note?: string | undefined;
}

export interface B5Options {
  text?: string;
  file?: { name: string; size: number; text?: string; dataUrl?: string };
}

/** One member/QA scan context built from the live project. */
export interface Ctx5 {
  projectId: string;
  projectName: string;
  fps: number;
  scenes: AnimProject["scenes"];
  shots: Array<{
    sceneId: string;
    sceneName: string;
    id: string;
    name: string;
    duration: number;
    start: number;
    layers: number;
    characters: string[];
    transition: string;
    status: string;
    environment: string;
  }>;
  characters: AnimProject["characters"];
  assets: AnimProject["assets"];
  cues: AnimProject["audioCues"];
  renderQueue: NonNullable<AnimProject["renderQueue"]>;
  duration: number;
  collab: CollabState;
}

export const ROLE_ACTIONS: Record<CollabMember["role"], CollabAction[]> = {
  owner: ["edit", "comment", "approve", "assign", "version", "publish", "manage"],
  editor: ["edit", "comment", "version", "assign"],
  reviewer: ["comment", "approve"],
  viewer: [],
};

export const now = (): number => Date.now();

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function emptyCollab(): CollabState {
  return {
    members: [],
    comments: [],
    approvals: [],
    activity: [],
    versions: [],
    branches: [],
    locks: [],
    notifications: [],
    assignments: [],
    tasks: [],
    milestones: [],
    messages: [],
    offline: [],
    published: [],
    cursor: null,
    owners: {},
    meta: {},
  };
}

/** Local identity for this browser session (stable across reloads of a tab). */
export function sessionId(): string {
  try {
    const existing = window.localStorage.getItem("vz.collab.session");
    if (existing) return existing;
    const id = newId("user");
    window.localStorage.setItem("vz.collab.session", id);
    return id;
  } catch {
    return "local-user";
  }
}

/**
 * Collaboration state, with the local user registered as owner the first time.
 * Every later tool acts as this member so permissions mean something.
 */
export function ensureCollab(project: AnimProject): CollabState {
  if (!project.collab) project.collab = emptyCollab();
  const state = project.collab;
  const id = sessionId();
  if (!state.members.length) {
    state.members.push({
      id,
      name: "You",
      role: "owner",
      actions: [...ROLE_ACTIONS.owner],
      addedAt: now(),
      department: "Direction",
    });
    logActivity(state, id, "session-start", "Opened the project as owner");
  } else if (!state.members.some((member) => member.id === id)) {
    const owner = state.members.find((member) => member.role === "owner") ?? state.members[0]!;
    state.members.push({
      id,
      name: "You",
      role: owner.role === "owner" ? "editor" : owner.role,
      actions: [...ROLE_ACTIONS[owner.role === "owner" ? "editor" : owner.role]],
      addedAt: now(),
      department: "Direction",
    });
  }
  return state;
}

/** The member this browser is acting as. */
export function me(project: AnimProject): CollabMember {
  const state = ensureCollab(project);
  const id = sessionId();
  return state.members.find((member) => member.id === id) ?? state.members[0]!;
}

export function canAct(project: AnimProject, action: CollabAction): { ok: boolean; member: CollabMember } {
  const member = me(project);
  return { ok: member.actions.includes(action), member };
}

/** Standard refusal for tools the acting member may not run. */
export function denied(project: AnimProject, action: CollabAction): B5Result | null {
  const check = canAct(project, action);
  if (check.ok) return null;
  return {
    summary: `${check.member.name} (${check.member.role}) is not allowed to ${action} in this project.`,
    note: "Change the role in Access Control (S1603) to grant this action. Nothing was changed.",
  };
}

export function logActivity(state: CollabState, actorId: string, action: string, detail: string): void {
  state.activity.unshift({ id: newId("act"), at: now(), actorId, action, detail });
  if (state.activity.length > 500) state.activity.length = 500;
}

export function notify(state: CollabState, title: string, body: string, memberId: string | null = null): void {
  state.notifications.unshift({
    id: newId("ntf"),
    at: now(),
    kind: "collab",
    title,
    body,
    readAt: null,
    memberId,
  });
  if (state.notifications.length > 200) state.notifications.length = 200;
}

export function activeLocks(state: CollabState): CollabState["locks"] {
  const stamp = now();
  return state.locks.filter((lock) => lock.expiresAt > stamp);
}

export function projectDuration(project: AnimProject): number {
  return (project.scenes ?? []).reduce(
    (sum, scene) => sum + (scene.shots ?? []).reduce((inner, shot) => inner + Math.max(0, shot.duration ?? 0), 0),
    0,
  );
}

export function buildCtx5(project: AnimProject): Ctx5 {
  let clock = 0;
  const shots: Ctx5["shots"] = [];
  for (const scene of project.scenes ?? []) {
    for (const shot of scene.shots ?? []) {
      shots.push({
        sceneId: scene.id,
        sceneName: scene.name,
        id: shot.id,
        name: shot.name,
        duration: shot.duration ?? 0,
        start: clock,
        layers: (shot.layers ?? []).length,
        characters: shot.characterIds ?? [],
        transition: shot.stage?.transition?.kind ?? "cut",
        status: shot.status ?? "draft",
        environment: shot.environment ?? "",
      });
      clock += Math.max(0, shot.duration ?? 0);
    }
  }
  return {
    projectId: project.meta.id,
    projectName: project.meta.name,
    fps: project.meta.fps ?? 24,
    scenes: project.scenes ?? [],
    shots,
    characters: project.characters ?? [],
    assets: project.assets ?? [],
    cues: project.audioCues ?? [],
    renderQueue: project.renderQueue ?? [],
    duration: clock,
    collab: ensureCollab(project),
  };
}

export function shotsOf(project: AnimProject): Ctx5["shots"] {
  return buildCtx5(project).shots;
}

export function qaIssue(
  checkId: string,
  severity: QaSeverity,
  subject: string,
  detail: string,
  fixKey: string | null = null,
): QaIssue {
  return {
    id: newId("qa"),
    checkId,
    severity,
    subject,
    detail,
    fixable: fixKey !== null,
    fixKey,
  };
}

/** Honest score: weighted deductions from what the checks found. */
export function scoreIssues(issues: QaIssue[]): number {
  const errors = issues.filter((issue) => issue.severity === "error").length;
  const warnings = issues.filter((issue) => issue.severity === "warning").length;
  const infos = issues.filter((issue) => issue.severity === "info").length;
  return Math.max(0, Math.min(100, 100 - errors * 12 - warnings * 4 - infos));
}

export function runRecord(checkId: string, title: string, issues: QaIssue[], stats: Record<string, number>): QaRun {
  const errors = issues.filter((issue) => issue.severity === "error").length;
  const warnings = issues.filter((issue) => issue.severity === "warning").length;
  return {
    id: newId("run"),
    at: now(),
    checkId,
    title,
    summary: issues.length
      ? `${issues.length} finding(s): ${errors} error(s), ${warnings} warning(s).`
      : "No findings from the data this check inspected.",
    score: scoreIssues(issues),
    issues,
    stats,
  };
}

export function storeRun(project: AnimProject, run: QaRun): void {
  if (!project.qaRuns) project.qaRuns = [];
  project.qaRuns.unshift(run);
  if (project.qaRuns.length > 100) project.qaRuns.length = 100;
}

export function latestRuns(project: AnimProject, limit = 8): QaRun[] {
  return (project.qaRuns ?? []).slice(0, limit);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
