/**
 * Vorzeliqzy — Collaboration & Team Workspace Foundation: store
 * ──────────────────────────────────────────────────────────────
 * The single authorization boundary for workspaces, memberships,
 * invitations and project access. ALL authorization happens here in the
 * data layer — never in UI visibility alone (brief §22, §31).
 *
 * SAFETY RULES ENFORCED HERE (brief §22):
 *  - owner cannot remove themselves (no ownership transfer yet);
 *  - admin cannot remove the owner; member cannot manage members;
 *  - only the owner changes member roles; non-owner members may leave;
 *  - duplicate membership and duplicate ACTIVE invitation are prevented;
 *  - revoked/expired invitations cannot be accepted;
 *  - removed member loses access immediately (revocation is check-time).
 *
 * IDENTITY (brief §8): the acting identity ALWAYS comes from the existing
 * resolveActingAccount boundary. No fabricated accounts, no fake invitees,
 * no sample workspaces (brief §30) — empty states are kept honest.
 *
 * NOTIFICATIONS (brief §15): real persisted events are emitted through the
 * EXISTING recordNotification (type "system.account") with deterministic
 * event keys. No second notification store.
 *
 * NO PAYMENTS (brief §18): no intents, payouts, ledger entries or fees.
 * NO MESSAGING / REALTIME (brief §2, §28, §29): none of it exists here.
 */

import {
  COLLABORATION_STORAGE_KEYS,
  membershipId,
  parseInvitationSafe,
  parseMembershipSafe,
  parseProjectAccessSafe,
  parseWorkspaceSafe,
  projectAccessId,
  type ActingIdentity,
  type InvitationStatus,
  type ProjectAccess,
  type ProjectAccessRole,
  type Workspace,
  type WorkspaceInput,
  type WorkspaceInvitation,
  type WorkspaceMembership,
  type WorkspaceRole,
  type WorkspaceStatus,
} from "./types";
import { resolveActingAccount } from "@/lib/creator-hub/store";
import { cloudBackend } from "@/lib/account/backend";
import { recordNotification } from "@/lib/notifications/store";
import { getAllProjects } from "@/lib/project-store";

/** Honest cloud scope — always "local" until the ONE backend is configured. */
export const COLLABORATION_CLOUD_READY = cloudBackend.isConfigured;

/** Invitation lifetime (7 days, clamped at creation). */
export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/* ─── Safe storage (same guards as every other vz_ store) ───────────────── */

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function randomId(prefix: string): string {
  const bytes = new Uint8Array(10);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return prefix + Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("");
}

/* ─── Notifications (real events only, via the EXISTING system) ──────────── */

/**
 * Emits one notification for a REAL persisted collaboration event. The
 * recipient must be a legitimate participant of the event; if none exists
 * nothing is emitted (no fabricated recipients, brief §15).
 */
function emitCollabEvent(
  eventKey: string,
  title: string,
  body: string,
  route: string,
  recipient: ActingIdentity,
): void {
  recordNotification({
    type: "system.account",
    recipientAccountId: recipient.accountId,
    recipientKind: recipient.kind,
    eventKey: `collab:${eventKey}`,
    title,
    body,
    targetName: null,
    route,
  });
}

/* ─── Core reads ─────────────────────────────────────────────────────────── */

export function loadWorkspaces(): Workspace[] {
  return readJSON<unknown[]>(COLLABORATION_STORAGE_KEYS.workspaces, [])
    .map(parseWorkspaceSafe)
    .filter((w): w is Workspace => w !== null);
}

export function loadMemberships(): WorkspaceMembership[] {
  return readJSON<unknown[]>(COLLABORATION_STORAGE_KEYS.memberships, [])
    .map(parseMembershipSafe)
    .filter((m): m is WorkspaceMembership => m !== null);
}

export function loadInvitations(): WorkspaceInvitation[] {
  return readJSON<unknown[]>(COLLABORATION_STORAGE_KEYS.invitations, [])
    .map(parseInvitationSafe)
    .filter((i): i is WorkspaceInvitation => i !== null);
}

export function loadProjectAccess(): ProjectAccess[] {
  return readJSON<unknown[]>(COLLABORATION_STORAGE_KEYS.projectAccess, [])
    .map(parseProjectAccessSafe)
    .filter((p): p is ProjectAccess => p !== null);
}

export function getWorkspace(id: string): Workspace | null {
  return loadWorkspaces().find((w) => w.workspaceId === id) ?? null;
}

/* ─── Role resolution (derived, never trusted from the client) ──────────── */

/** Effective live role of an account in a workspace; null when not a member. */
export function effectiveRole(workspaceId: string, accountId: string): WorkspaceRole | null {
  const ws = getWorkspace(workspaceId);
  if (!ws || ws.status !== "active") return null;
  const m = loadMemberships().find(
    (x) => x.workspaceId === workspaceId && x.accountId === accountId && x.status === "active",
  );
  return m?.role ?? null;
}

/* ─── Workspaces ─────────────────────────────────────────────────────────── */

export interface CollabMutationResult<T> {
  ok: boolean;
  error: string | null;
  data: T | null;
}

/** Creates a workspace owned by the acting identity. Owner membership auto-seeded. */
export function createWorkspace(
  acting: ActingIdentity,
  input: WorkspaceInput,
): CollabMutationResult<Workspace> {
  const ws: Workspace = {
    workspaceId: randomId("ws_"),
    ownerAccountId: acting.accountId,
    ownerKind: acting.kind,
    name: input.name,
    description: input.description,
    avatar: input.avatar ?? null,
    status: "active",
    scope: COLLABORATION_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (!parseWorkspaceSafe(ws)) {
    return { ok: false, error: "Invalid workspace record.", data: null };
  }
  const ownerMembership: WorkspaceMembership = {
    membershipId: membershipId(ws.workspaceId, acting.accountId),
    workspaceId: ws.workspaceId,
    accountId: acting.accountId,
    accountKind: acting.kind,
    role: "owner",
    status: "active",
    scope: ws.scope,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.workspaces, [ws, ...loadWorkspaces()])) {
    return { ok: false, error: "Storage unavailable — workspace not saved.", data: null };
  }
  writeJSON(COLLABORATION_STORAGE_KEYS.memberships, [ownerMembership, ...loadMemberships()]);
  return { ok: true, error: null, data: ws };
}

/** Owner/admin rename + description edit. Archived workspaces are read-only. */
export function updateWorkspace(
  acting: ActingIdentity,
  workspaceId: string,
  patch: Partial<Pick<WorkspaceInput, "name" | "description" | "avatar">>,
): CollabMutationResult<Workspace> {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found.", data: null };
  const role = effectiveRole(workspaceId, acting.accountId);
  if (role !== "owner" && role !== "admin") {
    return {
      ok: false,
      error: "Only the owner or an admin can manage this workspace.",
      data: null,
    };
  }
  if (ws.status === "archived") {
    return { ok: false, error: "Archived workspaces are read-only.", data: null };
  }
  const next: Workspace = {
    ...ws,
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.avatar !== undefined ? { avatar: patch.avatar ?? null } : {}),
    updatedAt: Date.now(),
  };
  if (!parseWorkspaceSafe(next))
    return { ok: false, error: "Invalid workspace update.", data: null };
  const list = loadWorkspaces().map((w) => (w.workspaceId === workspaceId ? next : w));
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.workspaces, list)) {
    return { ok: false, error: "Storage unavailable.", data: null };
  }
  return { ok: true, error: null, data: next };
}

/** Owner-only archive. Idempotent. */
export function setWorkspaceStatus(
  acting: ActingIdentity,
  workspaceId: string,
  status: WorkspaceStatus,
): CollabMutationResult<Workspace> {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found.", data: null };
  if (ws.ownerAccountId !== acting.accountId) {
    return { ok: false, error: "Only the workspace owner can archive or restore.", data: null };
  }
  if (ws.status === status) return { ok: true, error: null, data: ws }; // idempotent
  const next: Workspace = { ...ws, status, updatedAt: Date.now() };
  const list = loadWorkspaces().map((w) => (w.workspaceId === workspaceId ? next : w));
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.workspaces, list)) {
    return { ok: false, error: "Storage unavailable.", data: null };
  }
  return { ok: true, error: null, data: next };
}

export function deleteWorkspace(
  acting: ActingIdentity,
  workspaceId: string,
): { ok: boolean; error: string | null } {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found." };
  if (ws.ownerAccountId !== acting.accountId) {
    return { ok: false, error: "Only the workspace owner can delete it." };
  }
  if (
    !writeJSON(
      COLLABORATION_STORAGE_KEYS.workspaces,
      loadWorkspaces().filter((w) => w.workspaceId !== workspaceId),
    )
  ) {
    return { ok: false, error: "Storage unavailable." };
  }
  // Cascade: membership + invitations + project-access rows for this workspace.
  writeJSON(
    COLLABORATION_STORAGE_KEYS.memberships,
    loadMemberships().filter((m) => m.workspaceId !== workspaceId),
  );
  writeJSON(
    COLLABORATION_STORAGE_KEYS.invitations,
    loadInvitations().filter((i) => i.workspaceId !== workspaceId),
  );
  writeJSON(
    COLLABORATION_STORAGE_KEYS.projectAccess,
    loadProjectAccess().filter((p) => p.workspaceId !== workspaceId),
  );
  return { ok: true, error: null };
}

export function listMyWorkspaces(acting: ActingIdentity): Workspace[] {
  const myMembershipWsIds = new Set(
    loadMemberships()
      .filter((m) => m.accountId === acting.accountId && m.status === "active")
      .map((m) => m.workspaceId),
  );
  return loadWorkspaces()
    .filter((w) => myMembershipWsIds.has(w.workspaceId))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/* ─── Members ────────────────────────────────────────────────────────────── */

const OWNER_ONLY = "Only the workspace owner can do that.";
const MANAGER_ONLY = "Only the owner or an admin can do that.";

/**
 * Changes a member's role (member ⇄ admin). OWNER-only — admins cannot mint
 * other admins (brief §10). The owner's own role is immutable (no transfer).
 * Real event → role.changed notification to the affected member.
 */
export function setMemberRole(
  acting: ActingIdentity,
  workspaceId: string,
  targetAccountId: string,
  role: Exclude<WorkspaceRole, "owner">,
): CollabMutationResult<WorkspaceMembership> {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found.", data: null };
  if (ws.status !== "active")
    return { ok: false, error: "Archived workspaces are read-only.", data: null };
  if (effectiveRole(workspaceId, acting.accountId) !== "owner") {
    return { ok: false, error: OWNER_ONLY, data: null };
  }
  if (targetAccountId === acting.accountId) {
    return {
      ok: false,
      error: "Your own role cannot change — ownership transfer isn't available yet.",
      data: null,
    };
  }
  const target = loadMemberships().find(
    (m) =>
      m.workspaceId === workspaceId && m.accountId === targetAccountId && m.status === "active",
  );
  if (!target) return { ok: false, error: "Member not found.", data: null };
  if (target.role === role) {
    return { ok: true, error: null, data: target }; // idempotent no-op
  }
  const next: WorkspaceMembership = { ...target, role, updatedAt: Date.now() };
  if (!parseMembershipSafe(next)) {
    return { ok: false, error: "Invalid membership update.", data: null };
  }
  const list = loadMemberships().map((m) =>
    m.membershipId === target.membershipId ? next : m,
  );
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.memberships, list)) {
    return { ok: false, error: "Storage unavailable.", data: null };
  }
  emitCollabEvent(
    `member.role:${workspaceId}:${targetAccountId}:${role}`,
    "Role changed",
    `Your role in "${ws.name}" is now ${role}.`,
    "/collaborate",
    { accountId: targetAccountId, kind: target.accountKind },
  );
  return { ok: true, error: null, data: next };
}

/**
 * Voluntary leave for the acting member. The owner cannot leave (ownership
 * transfer isn't available yet) — stated honestly. Leaving revokes the
 * leaver's project access in this workspace immediately (check-time rule).
 */
export function leaveWorkspace(
  acting: ActingIdentity,
  workspaceId: string,
): { ok: boolean; error: string | null } {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found." };
  const membership = loadMemberships().find(
    (m) =>
      m.workspaceId === workspaceId && m.accountId === acting.accountId && m.status === "active",
  );
  if (!membership) return { ok: false, error: "You are not a member of this workspace." };
  if (membership.role === "owner") {
    return {
      ok: false,
      error: "Owners cannot leave — transfer the workspace or delete it instead.",
    };
  }
  const list = loadMemberships().map((m) =>
    m.membershipId === membership.membershipId
      ? { ...m, status: "removed" as const, updatedAt: Date.now() }
      : m,
  );
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.memberships, list)) {
    return { ok: false, error: "Storage unavailable." };
  }
  // Immediate revocation of this workspace's project access for the leaver.
  const access = loadProjectAccess().map((p) =>
    p.workspaceId === workspaceId && p.accountId === acting.accountId && p.status === "active"
      ? { ...p, status: "revoked" as const, updatedAt: Date.now() }
      : p,
  );
  writeJSON(COLLABORATION_STORAGE_KEYS.projectAccess, access);
  emitCollabEvent(
    `member.left:${workspaceId}:${acting.accountId}`,
    "You left a workspace",
    `You left "${ws.name}".`,
    "/collaborate",
    acting,
  );
  return { ok: true, error: null };
}

/** Lists ACTIVE members of a workspace (any active member may view). */
export function listMembers(workspaceId: string): CollabMutationResult<WorkspaceMembership[]> {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found.", data: [] };
  return {
    ok: true,
    error: null,
    data: loadMemberships()
      .filter((m) => m.workspaceId === workspaceId && m.status === "active")
      .sort((a, b) =>
        a.role === "owner" ? -1 : b.role === "owner" ? 1 : a.createdAt - b.createdAt,
      ),
  };
}

/**
 * Adds a member directly. Owner/admin only; invitee must be a LOCALLY KNOWN
 * identity (session account on this device or the legacy device identity) —
 * no fabricated users (brief §8, §30). Duplicate active membership prevented.
 */
export function addMember(
  acting: ActingIdentity,
  workspaceId: string,
  invitee: ActingIdentity,
  role: Exclude<WorkspaceRole, "owner">,
): CollabMutationResult<WorkspaceMembership> {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found.", data: null };
  if (ws.status !== "active") return { ok: false, error: "Workspace is archived.", data: null };
  const actorRole = effectiveRole(workspaceId, acting.accountId);
  if (actorRole !== "owner" && actorRole !== "admin") {
    return { ok: false, error: MANAGER_ONLY, data: null };
  }
  if (role === "admin" && actorRole !== "owner") {
    return { ok: false, error: "Only the owner can grant the admin role.", data: null };
  }
  // The invitee must exist in this app's verifiable identity universe:
  //  - local identities must match the device identity record (verifiable here);
  //  - session accounts are structurally validated (acc_*) — existence beyond
  //    this device is backend-dependent and stated honestly (brief §8).
  if (invitee.kind === "local-identity" && !isKnownDeviceIdentity(invitee.accountId)) {
    return {
      ok: false,
      error: "Unknown identity — only locally known identities can be added.",
      data: null,
    };
  }
  if (invitee.kind === "session-account" && !invitee.accountId.startsWith("acc_")) {
    return {
      ok: false,
      error: "Unknown account — only existing accounts can be added.",
      data: null,
    };
  }
  const id = membershipId(workspaceId, invitee.accountId);
  const existing = loadMemberships().find((m) => m.membershipId === id);
  if (existing && existing.status === "active") {
    return { ok: true, error: null, data: existing }; // idempotent
  }
  const membership: WorkspaceMembership = {
    membershipId: id,
    workspaceId,
    accountId: invitee.accountId,
    accountKind: invitee.kind,
    role,
    status: "active",
    scope: COLLABORATION_CLOUD_READY ? "cloud" : "local",
    createdAt: existing?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
  };
  if (!parseMembershipSafe(membership)) {
    return { ok: false, error: "Invalid membership record.", data: null };
  }
  const list = existing
    ? loadMemberships().map((m) => (m.membershipId === id ? membership : m))
    : [...loadMemberships(), membership];
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.memberships, list)) {
    return { ok: false, error: "Storage unavailable.", data: null };
  }
  // Real event → real notification to the invited member (local participant).
  emitCollabEvent(
    `member.added:${workspaceId}:${invitee.accountId}:${role}`,
    "Added to workspace",
    `You were added to "${ws.name}" as ${role}.`,
    "/collaborate",
    invitee,
  );
  return { ok: true, error: null, data: membership };
}

/** Removes a member. Owner can remove anyone but themselves; admin cannot touch owner/admin. */
export function removeMember(
  acting: ActingIdentity,
  workspaceId: string,
  targetAccountId: string,
): { ok: boolean; error: string | null } {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, error: "Workspace not found." };
  const actorRole = effectiveRole(workspaceId, acting.accountId);
  if (actorRole !== "owner" && actorRole !== "admin") {
    return { ok: false, error: MANAGER_ONLY };
  }
  if (targetAccountId === acting.accountId) {
    return {
      ok: false,
      error: "Owners cannot remove themselves — ownership transfer isn't available yet.",
    };
  }
  const target = loadMemberships().find(
    (m) =>
      m.workspaceId === workspaceId && m.accountId === targetAccountId && m.status === "active",
  );
  if (!target) return { ok: false, error: "Member not found." };
  if (target.role === "owner") return { ok: false, error: "The owner cannot be removed." };
  if (actorRole === "admin" && target.role === "admin") {
    return { ok: false, error: "An admin cannot remove another admin." };
  }
  const list = loadMemberships().map((m) =>
    m.membershipId === target.membershipId
      ? { ...m, status: "removed" as const, updatedAt: Date.now() }
      : m,
  );
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.memberships, list)) {
    return { ok: false, error: "Storage unavailable." };
  }
  // Immediate revocation: strip the removed member's project access in this workspace.
  const access = loadProjectAccess().map((p) =>
    p.workspaceId === workspaceId && p.accountId === targetAccountId && p.status === "active"
      ? { ...p, status: "revoked" as const, updatedAt: Date.now() }
      : p,
  );
  writeJSON(COLLABORATION_STORAGE_KEYS.projectAccess, access);
  emitCollabEvent(
    `member.removed:${workspaceId}:${targetAccountId}`,
    "Removed from workspace",
    `You were removed from "${ws.name}".`,
    "/collaborate",
    { accountId: targetAccountId, kind: target.accountKind },
  );
  return { ok: true, error: null };
}

/* ─── Invitations ────────────────────────────────────────────────────────── */

/**
 * INVITATION DELIVERY HONESTY (brief §14): no email/push/global delivery
 * exists. An invitation is a LOCAL record for a LOCALLY KNOWN identity only.
 * It becomes actionable when that identity acts on this device. Nothing is
 * "sent" anywhere.
 */

export interface InviteResult {
  ok: boolean;
  already: boolean;
  error: string | null;
  invitation: WorkspaceInvitation | null;
}

/** Creates an invitation for a locally known identity. Owner/admin only. */
export function inviteMember(
  acting: ActingIdentity,
  workspaceId: string,
  invitee: ActingIdentity,
  input: { role: "admin" | "member"; expiresInDays: number },
): InviteResult {
  const ws = getWorkspace(workspaceId);
  if (!ws) return { ok: false, already: false, error: "Workspace not found.", invitation: null };
  if (ws.status !== "active")
    return { ok: false, already: false, error: "Workspace is archived.", invitation: null };
  const actorRole = effectiveRole(workspaceId, acting.accountId);
  if (actorRole !== "owner" && actorRole !== "admin") {
    return { ok: false, already: false, error: MANAGER_ONLY, invitation: null };
  }
  if (input.role === "admin" && actorRole !== "owner") {
    return {
      ok: false,
      already: false,
      error: "Only the owner can invite admins.",
      invitation: null,
    };
  }
  if (invitee.accountId === acting.accountId) {
    return { ok: false, already: false, error: "You cannot invite yourself.", invitation: null };
  }
  if (
    loadMemberships().some(
      (m) =>
        m.workspaceId === workspaceId && m.accountId === invitee.accountId && m.status === "active",
    )
  ) {
    return {
      ok: false,
      already: false,
      error: "That account is already a member.",
      invitation: null,
    };
  }
  // No fabricated recipients (brief §8, §30): local identities are verified
  // against the device identity record; session accounts are structurally
  // validated here, with real existence remaining backend-dependent.
  if (invitee.kind === "local-identity" && !isKnownDeviceIdentity(invitee.accountId)) {
    return {
      ok: false,
      already: false,
      error: "Unknown identity — only locally known identities can be invited.",
      invitation: null,
    };
  }
  if (invitee.kind === "session-account" && !invitee.accountId.startsWith("acc_")) {
    return {
      ok: false,
      already: false,
      error: "Unknown account — only existing accounts can be invited.",
      invitation: null,
    };
  }
  const days = Math.min(30, Math.max(1, Math.floor(input.expiresInDays)));
  const expiresAt = Date.now() + days * 24 * 60 * 60 * 1000;

  // Idempotent active invitation per (workspace, invitee): reuse the pending one.
  const pending = loadInvitations().find(
    (i) =>
      i.workspaceId === workspaceId &&
      i.inviteeAccountId === invitee.accountId &&
      i.status === "pending" &&
      i.expiresAt > Date.now(),
  );
  if (pending) {
    return { ok: true, already: true, error: null, invitation: pending };
  }
  const invitation: WorkspaceInvitation = {
    invitationId: randomId("inv_"),
    workspaceId,
    inviterAccountId: acting.accountId,
    inviterKind: acting.kind,
    inviteeAccountId: invitee.accountId,
    inviteeKind: invitee.kind,
    role: input.role,
    status: "pending",
    expiresAt,
    scope: COLLABORATION_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (!parseInvitationSafe(invitation)) {
    return { ok: false, already: false, error: "Invalid invitation record.", invitation: null };
  }
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.invitations, [invitation, ...loadInvitations()])) {
    return { ok: false, already: false, error: "Storage unavailable.", invitation: null };
  }
  emitCollabEvent(
    `invite.created:${invitation.invitationId}`,
    "Workspace invitation",
    `You were invited to join "${ws.name}" as ${input.role}. Invitations work on this device only.`,
    "/collaborate",
    invitee,
  );
  return { ok: true, already: false, error: null, invitation };
}

/** Effective status of an invitation (expiry derived at read time). */
export function effectiveInvitationStatus(
  inv: WorkspaceInvitation,
  now = Date.now(),
): InvitationStatus {
  if (inv.status === "pending" && inv.expiresAt <= now) return "expired";
  return inv.status;
}

/** Invitee-only accept. Pending + unexpired only; membership created atomically. */
export function acceptInvitation(
  acting: ActingIdentity,
  invitationId: string,
): { ok: boolean; error: string | null } {
  const inv = loadInvitations().find((i) => i.invitationId === invitationId);
  if (!inv) return { ok: false, error: "Invitation not found." };
  if (inv.inviteeAccountId !== acting.accountId) {
    return { ok: false, error: "Only the invited account can accept." };
  }
  if (effectiveInvitationStatus(inv) !== "pending") {
    return { ok: false, error: "This invitation is no longer pending." };
  }
  const ws = getWorkspace(inv.workspaceId);
  if (!ws || ws.status !== "active") {
    return { ok: false, error: "This workspace is no longer active." };
  }
  const markAccepted = () => {
    const list = loadInvitations().map((i) =>
      i.invitationId === invitationId
        ? { ...i, status: "accepted" as const, updatedAt: Date.now() }
        : i,
    );
    return writeJSON(COLLABORATION_STORAGE_KEYS.invitations, list);
  };
  // Idempotency: if membership already exists and is active, just mark accepted.
  const memId = membershipId(inv.workspaceId, acting.accountId);
  const existing = loadMemberships().find((m) => m.membershipId === memId);
  if (existing && existing.status === "active") {
    if (!markAccepted()) return { ok: false, error: "Storage unavailable." };
    return { ok: true, error: null };
  }
  const membership: WorkspaceMembership = {
    membershipId: memId,
    workspaceId: inv.workspaceId,
    accountId: acting.accountId,
    accountKind: acting.kind,
    role: inv.role,
    status: "active",
    scope: COLLABORATION_CLOUD_READY ? "cloud" : "local",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  if (!parseMembershipSafe(membership)) return { ok: false, error: "Invalid membership record." };
  const nextMemberships = existing
    ? loadMemberships().map((m) => (m.membershipId === memId ? membership : m))
    : [...loadMemberships(), membership];
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.memberships, nextMemberships)) {
    return { ok: false, error: "Storage unavailable — membership not saved." };
  }
  if (!markAccepted()) return { ok: false, error: "Storage unavailable — invitation not updated." };
  // Real event → notify the workspace owner (a legitimate recipient).
  emitCollabEvent(
    `invite.accepted:${invitationId}`,
    "Invitation accepted",
    `${acting.accountId.slice(0, 12)} joined "${ws.name}" as ${inv.role}.`,
    "/collaborate",
    { accountId: ws.ownerAccountId, kind: ws.ownerKind },
  );
  return { ok: true, error: null };
}

/** Invitee-only decline. Pending only. */
export function declineInvitation(
  acting: ActingIdentity,
  invitationId: string,
): { ok: boolean; error: string | null } {
  const inv = loadInvitations().find((i) => i.invitationId === invitationId);
  if (!inv) return { ok: false, error: "Invitation not found." };
  if (inv.inviteeAccountId !== acting.accountId) {
    return { ok: false, error: "Only the invited account can decline." };
  }
  if (effectiveInvitationStatus(inv) !== "pending") {
    return { ok: false, error: "This invitation is no longer pending." };
  }
  const list = loadInvitations().map((i) =>
    i.invitationId === invitationId
      ? { ...i, status: "declined" as const, updatedAt: Date.now() }
      : i,
  );
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.invitations, list)) {
    return { ok: false, error: "Storage unavailable." };
  }
  const ws = getWorkspace(inv.workspaceId);
  if (ws) {
    emitCollabEvent(
      `invite.declined:${invitationId}`,
      "Invitation declined",
      `${acting.accountId.slice(0, 12)} declined the invitation to "${ws.name}".`,
      "/collaborate",
      { accountId: ws.ownerAccountId, kind: ws.ownerKind },
    );
  }
  return { ok: true, error: null };
}

/** Owner/admin revoke of a pending invitation. */
export function revokeInvitation(
  acting: ActingIdentity,
  invitationId: string,
): { ok: boolean; error: string | null } {
  const inv = loadInvitations().find((i) => i.invitationId === invitationId);
  if (!inv) return { ok: false, error: "Invitation not found." };
  const actorRole = effectiveRole(inv.workspaceId, acting.accountId);
  if (actorRole !== "owner" && actorRole !== "admin") {
    return { ok: false, error: MANAGER_ONLY };
  }
  if (effectiveInvitationStatus(inv) !== "pending") {
    return { ok: false, error: "Only pending invitations can be revoked." };
  }
  const list = loadInvitations().map((i) =>
    i.invitationId === invitationId
      ? { ...i, status: "revoked" as const, updatedAt: Date.now() }
      : i,
  );
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.invitations, list)) {
    return { ok: false, error: "Storage unavailable." };
  }
  return { ok: true, error: null };
}

/** Invitations the acting identity received (all statuses, expiry-derived). */
export function listMyInvitations(acting: ActingIdentity): WorkspaceInvitation[] {
  return loadInvitations()
    .filter((i) => i.inviteeAccountId === acting.accountId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Invitations for a workspace (owner/admin management view). */
export function listWorkspaceInvitations(
  acting: ActingIdentity,
  workspaceId: string,
): CollabMutationResult<WorkspaceInvitation[]> {
  const role = effectiveRole(workspaceId, acting.accountId);
  if (role !== "owner" && role !== "admin") {
    return { ok: false, error: MANAGER_ONLY, data: [] };
  }
  return {
    ok: true,
    error: null,
    data: loadInvitations()
      .filter((i) => i.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt - a.createdAt),
  };
}

/* ─── Project access (references only — no project data copied) ─────────── */

export interface ShareResult {
  ok: boolean;
  already: boolean;
  error: string | null;
  access: ProjectAccess | null;
}

/**
 * Shares an EXISTING project with a workspace member. Safety (brief §21):
 *  - project must exist in the EXISTING project system (project-store);
 *  - the actor must be able to manage the workspace (owner/admin);
 *  - the subject must be an active workspace member;
 *  - no project data is copied — only the reference.
 */
export function shareProject(
  acting: ActingIdentity,
  input: {
    projectId: string;
    workspaceId: string;
    accountId: string;
    accessRole: ProjectAccessRole;
  },
): ShareResult {
  const ws = getWorkspace(input.workspaceId);
  if (!ws) return { ok: false, already: false, error: "Workspace not found.", access: null };
  const actorRole = effectiveRole(input.workspaceId, acting.accountId);
  if (actorRole !== "owner" && actorRole !== "admin") {
    return { ok: false, already: false, error: MANAGER_ONLY, access: null };
  }
  // Validate the project EXISTS in the real project source (brief §21).
  const project = getAllProjects().find((p) => p.id === input.projectId);
  if (!project) {
    return {
      ok: false,
      already: false,
      error: "Project not found in your projects.",
      access: null,
    };
  }
  const subject = loadMemberships().find(
    (m) =>
      m.workspaceId === input.workspaceId &&
      m.accountId === input.accountId &&
      m.status === "active",
  );
  if (!subject) {
    return {
      ok: false,
      already: false,
      error: "That account is not an active member of this workspace.",
      access: null,
    };
  }
  const id = projectAccessId(input.projectId, input.workspaceId, input.accountId);
  const existing = loadProjectAccess().find((p) => p.projectAccessId === id);
  if (existing && existing.status === "active" && existing.accessRole === input.accessRole) {
    return { ok: true, already: true, error: null, access: existing }; // idempotent
  }
  // Same (project, workspace, member) with a DIFFERENT role = a legitimate
  // role upgrade/downgrade, not a duplicate.
  const access: ProjectAccess = {
    projectAccessId: id,
    projectId: input.projectId,
    workspaceId: input.workspaceId,
    accountId: input.accountId,
    accountKind: subject.accountKind,
    accessRole: input.accessRole,
    status: "active",
    scope: COLLABORATION_CLOUD_READY ? "cloud" : "local",
    createdAt: existing?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
  };
  if (!parseProjectAccessSafe(access)) {
    return { ok: false, already: false, error: "Invalid project access record.", access: null };
  }
  const list = existing
    ? loadProjectAccess().map((p) => (p.projectAccessId === id ? access : p))
    : [...loadProjectAccess(), access];
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.projectAccess, list)) {
    return { ok: false, already: false, error: "Storage unavailable.", access: null };
  }
  emitCollabEvent(
    `project.granted:${id}:${input.accessRole}`,
    "Project shared with you",
    `"${project.name}" was shared with you (${input.accessRole}) in "${ws.name}".`,
    "/collaborate",
    { accountId: input.accountId, kind: subject.accountKind },
  );
  return { ok: true, already: false, error: null, access };
}

/** Revokes a project-access grant. Owner/admin only. Idempotent. */
export function revokeProjectAccess(
  acting: ActingIdentity,
  projectAccessIdValue: string,
): { ok: boolean; error: string | null } {
  const access = loadProjectAccess().find((p) => p.projectAccessId === projectAccessIdValue);
  if (!access) return { ok: false, error: "Access record not found." };
  const actorRole = effectiveRole(access.workspaceId, acting.accountId);
  if (actorRole !== "owner" && actorRole !== "admin") {
    return { ok: false, error: MANAGER_ONLY };
  }
  if (access.status === "revoked") return { ok: true, error: null }; // idempotent
  const list = loadProjectAccess().map((p) =>
    p.projectAccessId === projectAccessIdValue
      ? { ...p, status: "revoked" as const, updatedAt: Date.now() }
      : p,
  );
  if (!writeJSON(COLLABORATION_STORAGE_KEYS.projectAccess, list)) {
    return { ok: false, error: "Storage unavailable." };
  }
  const project = getAllProjects().find((p) => p.id === access.projectId);
  emitCollabEvent(
    `project.revoked:${projectAccessIdValue}`,
    "Project access revoked",
    `"${project?.name ?? access.projectId}" is no longer shared with you.`,
    "/collaborate",
    { accountId: access.accountId, kind: access.accountKind },
  );
  return { ok: true, error: null };
}

/** Project-access grants for one workspace (manager view). */
export function listWorkspaceProjectAccess(
  acting: ActingIdentity,
  workspaceId: string,
): CollabMutationResult<ProjectAccess[]> {
  const role = effectiveRole(workspaceId, acting.accountId);
  if (role !== "owner" && role !== "admin") {
    return { ok: false, error: MANAGER_ONLY, data: [] };
  }
  return {
    ok: true,
    error: null,
    data: loadProjectAccess()
      .filter((p) => p.workspaceId === workspaceId && p.status === "active")
      .sort((a, b) => b.updatedAt - a.updatedAt),
  };
}

/** Project-access grants the acting identity received. */
export function listMyProjectAccess(acting: ActingIdentity): ProjectAccess[] {
  return loadProjectAccess()
    .filter((p) => p.accountId === acting.accountId && p.status === "active")
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/* ─── Identity helpers (existing boundary only) ─────────────────────────── */

/** True when `accountId` matches the device's legacy identity record. */
function isKnownDeviceIdentity(accountId: string): boolean {
  try {
    const raw = window.localStorage.getItem("vz_marketplace.identity.v1");
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { userId?: unknown };
    return parsed.userId === accountId;
  } catch {
    return false;
  }
}

/**
 * Resolves the acting identity via the EXISTING boundary and lists the
 * locally known identities that can participate in collaboration. Today a
 * device knows exactly: the session account (if signed in) and the legacy
 * device identity (if present). This list is what invitations can target —
 * nothing is fabricated beyond it.
 */
export function listKnownLocalIdentities(session: {
  status: string;
  accountId: string | null;
}): ActingIdentity[] {
  const known = new Map<string, ActingIdentity>();
  const acting = resolveActingAccount(session);
  if (acting) known.set(acting.accountId, acting);
  try {
    const raw = window.localStorage.getItem("vz_marketplace.identity.v1");
    if (raw) {
      const parsed = JSON.parse(raw) as { userId?: unknown };
      if (typeof parsed.userId === "string" && parsed.userId.startsWith("usr_")) {
        const id: ActingIdentity = { accountId: parsed.userId, kind: "local-identity" };
        known.set(id.accountId, id);
      }
    }
  } catch {
    /* ignore */
  }
  return Array.from(known.values());
}
