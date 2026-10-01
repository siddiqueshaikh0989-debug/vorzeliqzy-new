/**
 * Vorzeliqzy — Collaboration & Team Workspace Foundation: data models
 * ────────────────────────────────────────────────────────────────────
 * ONE local-first collaboration layer (workspaces, membership, invitations,
 * project access) on the EXISTING infrastructure:
 *  - Identity: the existing acting-identity boundary (session acc_* else
 *    legacy device usr_*). NO second account/profile/identity system.
 *  - Projects: references only. The actual projects stay in project-store;
 *    collaboration NEVER copies project data (brief §11, §21).
 *  - Cloud: the ONE CloudBackend seam (additive datasets only); with no
 *    backend configured everything is honestly DEVICE-LOCAL (brief §12).
 *  - NO messaging, NO realtime, NO payments (brief §2, §28, §29, §18).
 */

import { z } from "zod";

/* ─── Identity (mirrors the existing boundary; no new semantics) ─────────── */

export type ActingIdentityKind = "session-account" | "local-identity";

/** Structurally identical to resolveActingAccount's result. */
export interface ActingIdentity {
  accountId: string; // acc_* (session) or usr_* (legacy device identity)
  kind: ActingIdentityKind;
}

/* ─── Workspace ──────────────────────────────────────────────────────────── */

export const WORKSPACE_STATUSES = ["active", "archived"] as const;
export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];

export interface Workspace {
  workspaceId: string; // ws_<base32>
  /** Owner derived from the acting identity at creation time — never client-asserted. */
  ownerAccountId: string;
  ownerKind: ActingIdentityKind;
  name: string;
  description: string;
  /** Optional single-emoji avatar; null → initials fallback in the UI. */
  avatar: string | null;
  status: WorkspaceStatus;
  /** local = device-only; cloud = acknowledged by a real backend (never today). */
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const workspaceSchema = z.object({
  workspaceId: z
    .string()
    .min(3)
    .max(64)
    .regex(/^ws_[A-Za-z0-9]+$/, "ws_ prefixed ID required"),
  ownerAccountId: z.string().min(3).max(64),
  ownerKind: z.enum(["session-account", "local-identity"]),
  name: z.string().trim().min(3, "Workspace name must be at least 3 characters").max(60),
  description: z.string().trim().max(300),
  avatar: z.string().max(8).nullable().default(null),
  status: z.enum(["active", "archived"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/* ─── Membership ─────────────────────────────────────────────────────────── */

export const WORKSPACE_ROLES = ["owner", "admin", "member"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export type MembershipStatus = "active" | "removed";

export interface WorkspaceMembership {
  membershipId: string; // mem:<workspaceId>:<accountId> (deterministic, idempotent)
  workspaceId: string;
  accountId: string;
  accountKind: ActingIdentityKind;
  role: WorkspaceRole;
  status: MembershipStatus;
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const membershipSchema = z.object({
  membershipId: z
    .string()
    .min(5)
    .max(200)
    .regex(
      /^mem:[A-Za-z0-9._-]+:[A-Za-z0-9._-]+$/,
      "Deterministic mem:<workspaceId>:<accountId> ID required",
    ),
  workspaceId: z.string().min(3).max(64),
  accountId: z.string().min(3).max(64),
  accountKind: z.enum(["session-account", "local-identity"]),
  role: z.enum(["owner", "admin", "member"]),
  status: z.enum(["active", "removed"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/* ─── Invitations ────────────────────────────────────────────────────────── */

export const INVITATION_STATUSES = [
  "pending",
  "accepted",
  "declined",
  "revoked",
  "expired",
] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export interface WorkspaceInvitation {
  invitationId: string; // inv_<base32>
  workspaceId: string;
  /** Inviter = the acting identity that created the invitation. */
  inviterAccountId: string;
  inviterKind: ActingIdentityKind;
  /**
   * Invitee reference. LOCAL-ONLY today: only identities already known to
   * this device can be invited. There is NO email/push/global delivery —
   * a real invitee account requires the future cloud identity backend.
   */
  inviteeAccountId: string;
  inviteeKind: ActingIdentityKind;
  role: WorkspaceRole;
  status: InvitationStatus;
  /** Epoch ms after which the invitation auto-expires. */
  expiresAt: number;
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const invitationSchema = z.object({
  invitationId: z
    .string()
    .min(3)
    .max(64)
    .regex(/^inv_[A-Za-z0-9]+$/, "inv_ prefixed ID required"),
  workspaceId: z.string().min(3).max(64),
  inviterAccountId: z.string().min(3).max(64),
  inviterKind: z.enum(["session-account", "local-identity"]),
  inviteeAccountId: z.string().min(3).max(64),
  inviteeKind: z.enum(["session-account", "local-identity"]),
  role: z.enum(["admin", "member"]), // invitations never mint owners
  status: z.enum(["pending", "accepted", "declined", "revoked", "expired"]),
  expiresAt: z.number().int().positive(),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/* ─── Project access (references only — never project data) ─────────────── */

export const PROJECT_ACCESS_ROLES = ["viewer", "editor"] as const;
export type ProjectAccessRole = (typeof PROJECT_ACCESS_ROLES)[number];

export type ProjectAccessStatus = "active" | "revoked";

export interface ProjectAccess {
  /** Deterministic: pacc:<projectId>:<workspaceId>:<accountId>. */
  projectAccessId: string;
  /** Reference into the EXISTING project system (project-store proj_* id). */
  projectId: string;
  workspaceId: string;
  /** Subject identity the access is granted to. */
  accountId: string;
  accountKind: ActingIdentityKind;
  accessRole: ProjectAccessRole;
  status: ProjectAccessStatus;
  scope: "local" | "cloud";
  createdAt: number;
  updatedAt: number;
}

export const projectAccessSchema = z.object({
  projectAccessId: z
    .string()
    .min(5)
    .max(250)
    .regex(
      /^pacc:[A-Za-z0-9._:-]+$/,
      "Deterministic pacc:<projectId>:<workspaceId>:<accountId> ID required",
    ),
  projectId: z.string().min(1).max(120),
  workspaceId: z.string().min(3).max(64),
  accountId: z.string().min(3).max(64),
  accountKind: z.enum(["session-account", "local-identity"]),
  accessRole: z.enum(["viewer", "editor"]),
  status: z.enum(["active", "revoked"]),
  scope: z.enum(["local", "cloud"]),
  createdAt: z.number().int().positive(),
  updatedAt: z.number().int().positive(),
});

/* ─── Zod input validation (create/share flows) ──────────────────────────── */

export const workspaceInputSchema = z.object({
  name: z.string().trim().min(3, "Workspace name must be at least 3 characters").max(60),
  description: z.string().trim().max(300),
  avatar: z.string().trim().max(8).nullable().optional(),
});

/** The only avatars the create flow offers (real UI choices, nothing generated). */
export const WORKSPACE_AVATARS = ["🚀", "🎬", "🎨", "⚡", "🌟", "🧩", "🛠️", "🌊"] as const;

export type WorkspaceInput = z.infer<typeof workspaceInputSchema>;

export const inviteInputSchema = z.object({
  inviteeAccountId: z.string().trim().min(3).max(64),
  role: z.enum(["admin", "member"]),
  /** Days until expiry; clamped by the store. */
  expiresInDays: z.number().int().min(1).max(30),
});

export type InviteInput = z.infer<typeof inviteInputSchema>;

/* ─── Storage keys (vz_ convention, versioned) ───────────────────────────── */

export const COLLABORATION_STORAGE_KEYS = {
  workspaces: "vz_collaboration.workspaces.v1",
  memberships: "vz_collaboration.memberships.v1",
  invitations: "vz_collaboration.invitations.v1",
  projectAccess: "vz_collaboration.project-access.v1",
} as const;

/* ─── Safe parsers (malformed records never crash the UI) ────────────────── */

export function parseWorkspaceSafe(raw: unknown): Workspace | null {
  const r = workspaceSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseMembershipSafe(raw: unknown): WorkspaceMembership | null {
  const r = membershipSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseInvitationSafe(raw: unknown): WorkspaceInvitation | null {
  const r = invitationSchema.safeParse(raw);
  return r.success ? r.data : null;
}

export function parseProjectAccessSafe(raw: unknown): ProjectAccess | null {
  const r = projectAccessSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** Membership ID (deterministic → duplicate-proof). */
export function membershipId(workspaceId: string, accountId: string): string {
  return `mem:${workspaceId}:${accountId}`;
}

/** Project-access ID (deterministic → duplicate-proof). */
export function projectAccessId(projectId: string, workspaceId: string, accountId: string): string {
  return `pacc:${projectId}:${workspaceId}:${accountId}`;
}
