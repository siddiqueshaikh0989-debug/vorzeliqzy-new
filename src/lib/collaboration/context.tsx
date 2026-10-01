/**
 * Vorzeliqzy — Collaboration & Team Workspace Foundation: React context
 * ──────────────────────────────────────────────────────────────────────
 * Thin reactive layer over the collaboration store following the existing
 * provider patterns (jobs/context.tsx, payments/context.tsx).
 *
 * The acting identity is resolved through the EXISTING
 * resolveActingAccount boundary; cloud honesty comes from the ONE
 * CloudBackend seam. All mutations delegate to the store, where
 * authorization is enforced.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useAccount } from "@/lib/account/context";
import { resolveActingAccount } from "@/lib/creator-hub/store";
import {
  acceptInvitation,
  addMember,
  COLLABORATION_CLOUD_READY,
  createWorkspace,
  declineInvitation,
  deleteWorkspace,
  getWorkspace,
  inviteMember,
  listKnownLocalIdentities,
  listMembers,
  listMyInvitations,
  listMyProjectAccess,
  listMyWorkspaces,
  listWorkspaceInvitations,
  listWorkspaceProjectAccess,
  leaveWorkspace,
  removeMember,
  revokeInvitation,
  revokeProjectAccess,
  setMemberRole,
  setWorkspaceStatus,
  shareProject,
  updateWorkspace,
  type CollabMutationResult,
} from "./store";
import type {
  ActingIdentity,
  ProjectAccess,
  ProjectAccessRole,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMembership,
  WorkspaceStatus,
} from "./types";

export interface CollaborationContextValue {
  acting: ActingIdentity | null;
  cloudStatus: { ready: boolean; message: string };
  /** Locally known identities — the ONLY inviteable participants (honest limit). */
  knownIdentities: ActingIdentity[];
  myWorkspaces: Workspace[];
  myInvitations: WorkspaceInvitation[];
  myProjectAccess: ProjectAccess[];
  getWorkspace: (id: string) => Workspace | null;
  members: (workspaceId: string) => CollabMutationResult<WorkspaceMembership[]>;
  workspaceInvitations: (workspaceId: string) => CollabMutationResult<WorkspaceInvitation[]>;
  workspaceProjectAccess: (workspaceId: string) => CollabMutationResult<ProjectAccess[]>;
  create: (input: {
    name: string;
    description: string;
    avatar?: string | null | undefined;
  }) => CollabMutationResult<Workspace>;
  update: (
    workspaceId: string,
    patch: Partial<{ name: string; description: string; avatar: string | null }>,
  ) => CollabMutationResult<Workspace>;
  setStatus: (workspaceId: string, status: WorkspaceStatus) => CollabMutationResult<Workspace>;
  remove: (workspaceId: string) => { ok: boolean; error: string | null };
  invite: (
    workspaceId: string,
    invitee: ActingIdentity,
    input: { role: "admin" | "member"; expiresInDays: number },
  ) => ReturnType<typeof inviteMember>;
  addMember: (
    workspaceId: string,
    invitee: ActingIdentity,
    role: "admin" | "member",
  ) => CollabMutationResult<WorkspaceMembership>;
  removeMember: (workspaceId: string, accountId: string) => { ok: boolean; error: string | null };
  /** Owner-only role change (member ⇄ admin). */
  setRole: (
    workspaceId: string,
    accountId: string,
    role: "member" | "admin",
  ) => CollabMutationResult<WorkspaceMembership>;
  /** Voluntary leave (owner cannot leave — honest error instead). */
  leave: (workspaceId: string) => { ok: boolean; error: string | null };
  accept: (invitationId: string) => { ok: boolean; error: string | null };
  decline: (invitationId: string) => { ok: boolean; error: string | null };
  revokeInvite: (invitationId: string) => { ok: boolean; error: string | null };
  share: (input: {
    projectId: string;
    workspaceId: string;
    accountId: string;
    accessRole: ProjectAccessRole;
  }) => ReturnType<typeof shareProject>;
  revokeAccess: (projectAccessId: string) => { ok: boolean; error: string | null };
  reload: () => void;
}

const CollaborationContext = createContext<CollaborationContextValue | null>(null);

export function CollaborationProvider({ children }: { children: ReactNode }) {
  const account = useAccount();
  const [tick, setTick] = useState(0);

  const acting = useMemo(
    () =>
      resolveActingAccount({
        status: account.session.status,
        accountId: account.session.accountId,
      }),
    [account.session.status, account.session.accountId],
  );

  const reload = useCallback(() => setTick((t) => t + 1), []);

  /** Gate: every mutation requires an acting identity (no anonymous ownership). */
  const requireActing = useCallback(
    <T,>(fallback: T): { acting: ActingIdentity } | { fail: T } => {
      return acting ? { acting } : { fail: fallback };
    },
    [acting],
  );

  const value = useMemo<CollaborationContextValue>(
    () => ({
      acting,
      cloudStatus: {
        ready: COLLABORATION_CLOUD_READY,
        message: COLLABORATION_CLOUD_READY
          ? "Cloud collaboration connected."
          : "Collaboration is currently available on this device.",
      },
      knownIdentities: listKnownLocalIdentities({
        status: account.session.status,
        accountId: account.session.accountId,
      }),
      myWorkspaces: acting ? listMyWorkspaces(acting) : [],
      myInvitations: acting ? listMyInvitations(acting) : [],
      myProjectAccess: acting ? listMyProjectAccess(acting) : [],
      getWorkspace: (id: string) => getWorkspace(id),
      members: (workspaceId: string) => listMembers(workspaceId),
      workspaceInvitations: (workspaceId: string) =>
        acting
          ? listWorkspaceInvitations(acting, workspaceId)
          : { ok: false, error: "Sign in required.", data: [] },
      workspaceProjectAccess: (workspaceId: string) =>
        acting
          ? listWorkspaceProjectAccess(acting, workspaceId)
          : { ok: false, error: "Sign in required.", data: [] },
      create: (input) => {
        if (!acting)
          return { ok: false, error: "An identity is needed to create a workspace.", data: null };
        const r = createWorkspace(acting, input);
        reload();
        return r;
      },
      setRole: (workspaceId, accountId, role) => {
        if (!acting) return { ok: false, error: "Sign in required.", data: null };
        const r = setMemberRole(acting, workspaceId, accountId, role);
        reload();
        return r;
      },
      leave: (workspaceId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = leaveWorkspace(acting, workspaceId);
        reload();
        return r;
      },
      update: (workspaceId, patch) => {
        if (!acting) return { ok: false, error: "Sign in required.", data: null };
        const r = updateWorkspace(acting, workspaceId, patch);
        reload();
        return r;
      },
      setStatus: (workspaceId, status) => {
        if (!acting) return { ok: false, error: "Sign in required.", data: null };
        const r = setWorkspaceStatus(acting, workspaceId, status);
        reload();
        return r;
      },
      remove: (workspaceId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = deleteWorkspace(acting, workspaceId);
        reload();
        return r;
      },
      invite: (workspaceId, invitee, input) => {
        if (!acting)
          return { ok: false, already: false, error: "Sign in required.", invitation: null };
        const r = inviteMember(acting, workspaceId, invitee, input);
        reload();
        return r;
      },
      addMember: (workspaceId, invitee, role) => {
        if (!acting) return { ok: false, error: "Sign in required.", data: null };
        const r = addMember(acting, workspaceId, invitee, role);
        reload();
        return r;
      },
      removeMember: (workspaceId, accountId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = removeMember(acting, workspaceId, accountId);
        reload();
        return r;
      },
      accept: (invitationId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = acceptInvitation(acting, invitationId);
        reload();
        return r;
      },
      decline: (invitationId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = declineInvitation(acting, invitationId);
        reload();
        return r;
      },
      revokeInvite: (invitationId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = revokeInvitation(acting, invitationId);
        reload();
        return r;
      },
      share: (input) => {
        if (!acting) return { ok: false, already: false, error: "Sign in required.", access: null };
        const r = shareProject(acting, input);
        reload();
        return r;
      },
      revokeAccess: (projectAccessId) => {
        if (!acting) return { ok: false, error: "Sign in required." };
        const r = revokeProjectAccess(acting, projectAccessId);
        reload();
        return r;
      },
      reload,
    }),
    // `tick` intentionally included: reload() re-reads persisted state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [acting, tick, account.session.status, account.session.accountId, reload, requireActing],
  );

  return <CollaborationContext.Provider value={value}>{children}</CollaborationContext.Provider>;
}

export function useCollaboration(): CollaborationContextValue {
  const ctx = useContext(CollaborationContext);
  if (!ctx) throw new Error("useCollaboration must be used inside <CollaborationProvider>");
  return ctx;
}
