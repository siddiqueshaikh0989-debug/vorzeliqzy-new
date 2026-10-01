/**
 * Vorzeliqzy — Collaboration & Team Workspace Foundation: permissions
 * ─────────────────────────────────────────────────────────────────────
 * ONE centralized, deterministic permission engine. Every authorization
 * decision in the app must route through these helpers — UI visibility is
 * NEVER authorization (brief §10, §22, §31).
 *
 * BASELINE (brief §10):
 *  OWNER : everything in the workspace.
 *  ADMIN : manage members/invitations/project access; view/edit shared
 *          projects where granted; cannot remove the owner or other admins,
 *          cannot archive/delete the workspace, cannot transfer ownership.
 *  MEMBER: access only projects explicitly shared with them; cannot manage
 *          workspace membership; can view members; cannot invite.
 *  (VIEWER as a workspace-wide role is deliberately NOT minted — project
 *  access has its own viewer/editor roles; workspaces have owner/admin/member.)
 */

import type { ActingIdentity, ProjectAccessRole, Workspace, WorkspaceRole } from "./types";
import { effectiveRole, getWorkspace, loadMemberships, loadProjectAccess } from "./store";

/* ─── Derived context ────────────────────────────────────────────────────── */

export interface CollabContext {
  workspace: Workspace | null;
  /** Live effective role; null when not an active member of an active workspace. */
  role: WorkspaceRole | null;
  /** Project-access role granted to this account, if any. */
  projectAccessRole: ProjectAccessRole | null;
}

/**
 * Builds the authorization context for an account in one workspace.
 * Deterministic: derived purely from persisted records.
 */
export function collabContextFor(workspaceId: string, accountId: string): CollabContext {
  const workspace = getWorkspace(workspaceId);
  const role = effectiveRole(workspaceId, accountId);
  const access = loadProjectAccess().find(
    (p) => p.workspaceId === workspaceId && p.accountId === accountId && p.status === "active",
  );
  return {
    workspace,
    role,
    projectAccessRole: access?.accessRole ?? null,
  };
}

/* ─── Workspace management ───────────────────────────────────────────────── */

export function canManageWorkspace(workspaceId: string, accountId: string): boolean {
  const { role } = collabContextFor(workspaceId, accountId);
  return role === "owner" || role === "admin";
}

export function canArchiveWorkspace(workspaceId: string, accountId: string): boolean {
  const { workspace, role } = collabContextFor(workspaceId, accountId);
  return !!workspace && role === "owner";
}

export function canDeleteWorkspace(workspaceId: string, accountId: string): boolean {
  return canArchiveWorkspace(workspaceId, accountId);
}

export function canManageMembers(workspaceId: string, accountId: string): boolean {
  const { role } = collabContextFor(workspaceId, accountId);
  return role === "owner" || role === "admin";
}

export function canInviteMembers(workspaceId: string, accountId: string): boolean {
  return canManageMembers(workspaceId, accountId);
}

/**
 * Removes a member. Owner: anyone but themselves. Admin: members only.
 * The owner can never be removed and self-removal is blocked (no transfer).
 */
export function canRemoveMember(
  workspaceId: string,
  actorAccountId: string,
  targetAccountId: string,
): boolean {
  if (actorAccountId === targetAccountId) return false; // no self-removal (no transfer)
  const actor = collabContextFor(workspaceId, actorAccountId);
  if (actor.role !== "owner" && actor.role !== "admin") return false;
  const target = loadMemberships().find(
    (m) =>
      m.workspaceId === workspaceId && m.accountId === targetAccountId && m.status === "active",
  );
  if (!target) return false;
  if (target.role === "owner") return false;
  if (actor.role === "admin" && target.role === "admin") return false;
  return true;
}

/** Grants the admin role: owner only. */
export function canGrantAdmin(workspaceId: string, accountId: string): boolean {
  const { role } = collabContextFor(workspaceId, accountId);
  return role === "owner";
}

/** Role changes (member ⇄ admin): owner only. */
export function canChangeMemberRole(workspaceId: string, accountId: string): boolean {
  const { role } = collabContextFor(workspaceId, accountId);
  return role === "owner";
}

/**
 * Voluntary leave: any active member except the owner (no ownership
 * transfer yet — the owner archives/deletes instead).
 */
export function canLeaveWorkspace(workspaceId: string, accountId: string): boolean {
  const { workspace, role } = collabContextFor(workspaceId, accountId);
  return !!workspace && workspace.status === "active" && role !== null && role !== "owner";
}

/* ─── Projects ───────────────────────────────────────────────────────────── */

/**
 * The project OWNER (per the existing project system: the device that owns
 * the record) plus workspace owner/admins may manage sharing. Project
 * ownership itself remains with the existing project model (brief §9, §11).
 */
export function canShareProjects(workspaceId: string, accountId: string): boolean {
  return canManageWorkspace(workspaceId, accountId);
}

/** Deterministic project view decision: member role OR explicit active access. */
export function canViewProject(workspaceId: string, accountId: string): boolean {
  const { role, projectAccessRole } = collabContextFor(workspaceId, accountId);
  if (role === "owner" || role === "admin") return true;
  return projectAccessRole !== null;
}

/** Editors (and owner/admin) may edit projects shared with them. */
export function canEditProject(workspaceId: string, accountId: string): boolean {
  const { role, projectAccessRole } = collabContextFor(workspaceId, accountId);
  if (role === "owner" || role === "admin") return true;
  return projectAccessRole === "editor";
}
