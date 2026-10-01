import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Link2Off, LogOut, Pencil, Share2, Trash2, UserMinus, UserPlus, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useCollaboration } from "@/lib/collaboration/context";
import { WORKSPACE_AVATARS, type ProjectAccessRole } from "@/lib/collaboration/types";
import { getAllProjects } from "@/lib/project-store";
import {
  canArchiveWorkspace,
  canChangeMemberRole,
  canEditProject,
  canLeaveWorkspace,
  canManageMembers,
  canManageWorkspace,
  canShareProjects,
  canViewProject,
} from "@/lib/collaboration/permissions";

export const Route = createFileRoute("/collaborate/$workspaceId")({
  head: () => ({
    meta: [{ title: "Workspace — Vorzeliqzy Collaboration" }],
  }),
  component: WorkspaceDetail,
});

function WorkspaceDetail() {
  const { workspaceId } = Route.useParams();
  const navigate = useNavigate();
  const collab = useCollaboration();
  const ws = collab.getWorkspace(workspaceId);

  const [inviteId, setInviteId] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [inviteOk, setInviteOk] = useState(false);

  const [shareProjectId, setShareProjectId] = useState("");
  const [shareMemberId, setShareMemberId] = useState("");
  const [shareRole, setShareRole] = useState<ProjectAccessRole>("viewer");
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [shareOk, setShareOk] = useState(false);

  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [avatarDraft, setAvatarDraft] = useState<string | null>(null);
  const [editMsg, setEditMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [roleMsg, setRoleMsg] = useState<string | null>(null);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const [leaveMsg, setLeaveMsg] = useState<string | null>(null);

  if (!ws) {
    return (
      <AppShell>
        <div className="vz-page-enter px-4 pb-8 pt-6">
          <Link
            to="/collaborate"
            className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back
          </Link>
          <div className="vz-card p-8 text-center">
            <p className="text-sm font-semibold">Workspace not found</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              It may have been deleted on this device.
            </p>
          </div>
        </div>
      </AppShell>
    );
  }

  const membersResult = collab.members(workspaceId);
  const members = membersResult.ok && membersResult.data ? membersResult.data : [];
  const invitesResult = collab.workspaceInvitations(workspaceId);
  const invitations = invitesResult.ok && invitesResult.data ? invitesResult.data : [];
  const accessResult = collab.workspaceProjectAccess(workspaceId);
  const accessList = accessResult.ok && accessResult.data ? accessResult.data : [];

  const myRole =
    (collab.acting && members.find((m) => m.accountId === collab.acting?.accountId)?.role) ?? null;
  const canManage = canManageMembers(workspaceId, collab.acting?.accountId ?? "");
  const canShare = canShareProjects(workspaceId, collab.acting?.accountId ?? "");
  const canArchive = canArchiveWorkspace(workspaceId, collab.acting?.accountId ?? "");
  const canChangeRole =
    collab.acting && canChangeMemberRole(workspaceId, collab.acting.accountId);
  const canLeave =
    collab.acting && canLeaveWorkspace(workspaceId, collab.acting.accountId);
  const canRename =
    !!collab.acting &&
    ws.status === "active" &&
    canManageWorkspace(workspaceId, collab.acting.accountId);

  const toggleEdit = (next: boolean) => {
    setShowEdit(next);
    if (next) {
      setEditName(ws.name);
      setEditDesc(ws.description ?? "");
      setAvatarDraft(ws.avatar);
      setEditMsg(null);
    }
  };

  const handleSaveDetails = () => {
    const r = collab.update(workspaceId, {
      name: editName,
      description: editDesc,
      avatar: avatarDraft,
    });
    setEditMsg({ ok: r.ok, text: r.error ?? "Workspace updated." });
    if (r.ok) setShowEdit(false);
  };

  const handleLeave = () => {
    const r = collab.leave(workspaceId);
    if (r.ok) {
      void navigate({ to: "/collaborate" });
    } else {
      setLeaveConfirm(false);
      setLeaveMsg(r.error);
    }
  };

  // Real, existing projects from the EXISTING project system (brief §21).
  const myProjects = getAllProjects().filter((p) => !p.archived);

  const handleInvite = () => {
    setInviteMsg(null);
    const invitee = collab.knownIdentities.find((k) => k.accountId === inviteId.trim());
    if (!invitee) {
      setInviteOk(false);
      setInviteMsg("Pick a known identity — invitations can't create accounts.");
      return;
    }
    const r = collab.invite(workspaceId, invitee, { role: inviteRole, expiresInDays: 7 });
    setInviteOk(r.ok);
    setInviteMsg(
      r.error ??
        (r.already ? "Invitation already pending." : "Invitation recorded on this device."),
    );
    if (r.ok) setInviteId("");
  };

  const handleShare = () => {
    setShareMsg(null);
    const r = collab.share({
      projectId: shareProjectId,
      workspaceId,
      accountId: shareMemberId,
      accessRole: shareRole,
    });
    setShareOk(r.ok);
    setShareMsg(r.error ?? (r.already ? "Access already granted." : "Project access granted."));
    if (r.ok) {
      setShareProjectId("");
      setShareMemberId("");
    }
  };

  const inputCls =
    "w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground";

  return (
    <AppShell>
      <div className="vz-page-enter px-4 pb-8 pt-6">
        <Link
          to="/collaborate"
          className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Back to Collaboration
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-lg"
            >
              {ws.avatar ?? "👥"}
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold tracking-tight">{ws.name}</h1>
              {ws.description && (
                <p className="mt-1 text-[11px] text-muted-foreground">{ws.description}</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {canRename && (
              <button
                type="button"
                aria-label={showEdit ? "Close workspace editor" : "Edit workspace details"}
                aria-expanded={showEdit}
                onClick={() => toggleEdit(!showEdit)}
                className="rounded-lg p-1.5 text-muted-foreground/70 hover:text-gold"
              >
                <Pencil className="size-3.5" aria-hidden />
              </button>
            )}
            <span
              className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${ws.status === "active" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
            >
              {ws.status}
            </span>
          </div>
        </div>
        {collab.acting && (
          <p className="mt-1 text-[10px] text-muted-foreground">
            Your role: <span className="font-semibold text-gold">{myRole ?? "not a member"}</span>
          </p>
        )}
        {canLeave && !leaveConfirm && (
          <button
            type="button"
            onClick={() => setLeaveConfirm(true)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-[11px] font-semibold text-muted-foreground hover:border-rose-500/40 hover:text-rose-400"
          >
            <LogOut className="size-3.5" aria-hidden /> Leave workspace
          </button>
        )}
        {canLeave && leaveConfirm && (
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={handleLeave}
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] font-bold text-rose-400"
            >
              Confirm leave
            </button>
            <button
              type="button"
              onClick={() => {
                setLeaveConfirm(false);
                setLeaveMsg(null);
              }}
              className="rounded-xl border border-border bg-surface px-3 py-2 text-[11px] font-semibold text-muted-foreground"
            >
              Cancel
            </button>
          </div>
        )}
        {leaveMsg && (
          <p className="mt-1.5 text-[11px] font-semibold text-amber-400" role="alert">
            {leaveMsg}
          </p>
        )}

        {/* Members */}
        <section className="vz-card mt-4 p-4" aria-label="Members">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Members ({members.length})</h2>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {members.map((m) => (
              <li
                key={m.membershipId}
                className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                  {m.accountId.slice(3, 5).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold">{m.accountId}</p>
                  <p className="text-[9px] text-muted-foreground">{m.accountKind}</p>
                </div>
                {canChangeRole && m.role !== "owner" && m.accountId !== collab.acting?.accountId ? (
                  <select
                    value={m.role}
                    aria-label={`Change role for ${m.accountId}`}
                    onChange={(e) => {
                      const r = collab.setRole(
                        workspaceId,
                        m.accountId,
                        e.target.value as "member" | "admin",
                      );
                      setRoleMsg(r.ok ? null : r.error);
                    }}
                    className="shrink-0 rounded-lg border border-border bg-surface px-1.5 py-1 text-[9px] font-bold uppercase text-gold"
                  >
                    <option value="member">member</option>
                    <option value="admin">admin</option>
                  </select>
                ) : (
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${m.role === "owner" ? "bg-gold/15 text-gold" : m.role === "admin" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
                  >
                    {m.role}
                  </span>
                )}
                {collab.acting && m.accountId !== collab.acting.accountId && canManage && (
                  <button
                    type="button"
                    aria-label={`Remove member ${m.accountId}`}
                    onClick={() => collab.removeMember(workspaceId, m.accountId)}
                    className="shrink-0 rounded-lg p-1 text-muted-foreground/50 hover:text-rose-400"
                  >
                    <UserMinus className="size-3.5" aria-hidden />
                  </button>
                )}
              </li>
            ))}
            {members.length === 0 && (
              <li className="px-1 py-2 text-[11px] text-muted-foreground">
                {membersResult.ok ? "No members." : membersResult.error}
              </li>
            )}
          </ul>
          {roleMsg && (
            <p className="mt-2 text-[11px] font-semibold text-amber-400" role="status">
              {roleMsg}
            </p>
          )}

          {canManage && (
            <div className="mt-3 space-y-2 rounded-xl border border-dashed border-border p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold">
                <UserPlus className="size-3.5" aria-hidden /> Add a member
              </p>
              <select
                value={inviteId}
                onChange={(e) => setInviteId(e.target.value)}
                aria-label="Identity to add"
                className={inputCls}
              >
                <option value="">Choose a known identity…</option>
                {collab.knownIdentities.map((k) => (
                  <option key={k.accountId} value={k.accountId}>
                    {k.accountId} ({k.kind})
                  </option>
                ))}
              </select>
              <div className="flex gap-1.5">
                {(["member", "admin"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={inviteRole === r}
                    onClick={() => setInviteRole(r)}
                    className={
                      inviteRole === r
                        ? "flex-1 rounded-xl border border-teal/40 bg-teal/10 px-2 py-2 text-[10px] font-bold capitalize text-teal"
                        : "flex-1 rounded-xl border border-border bg-surface px-2 py-2 text-[10px] capitalize text-muted-foreground"
                    }
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleInvite}
                className="vz-btn-gold w-full rounded-xl px-3 py-2 text-xs font-bold"
              >
                Send invitation (on this device)
              </button>
              {inviteMsg && (
                <p
                  className={`text-[11px] font-semibold ${inviteOk ? "text-teal" : "text-amber-400"}`}
                  role="status"
                >
                  {inviteMsg}
                </p>
              )}
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Only identities already known on this device can be invited — no accounts are
                fabricated and nothing is delivered over the internet.
              </p>
            </div>
          )}
        </section>

        {/* Invitations (manager view) */}
        {canManage && (
          <section className="vz-card mt-4 p-4" aria-label="Invitations">
            <h2 className="text-sm font-bold">Invitations</h2>
            {invitations.length === 0 ? (
              <p className="mt-2 text-[11px] text-muted-foreground">
                No invitations for this workspace yet.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-1.5">
                {invitations.map((inv) => {
                  const expired = inv.status === "pending" && inv.expiresAt <= Date.now();
                  return (
                    <li
                      key={inv.invitationId}
                      className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-[11px]"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {inv.inviteeAccountId}
                      </span>
                      <span className="text-[9px] text-muted-foreground">{inv.role}</span>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${expired ? "bg-surface-raised text-muted-foreground" : "bg-amber-500/15 text-amber-400"}`}
                      >
                        {expired ? "expired" : inv.status}
                      </span>
                      {inv.status === "pending" && !expired && (
                        <button
                          type="button"
                          aria-label={`Revoke invitation for ${inv.inviteeAccountId}`}
                          onClick={() => collab.revokeInvite(inv.invitationId)}
                          className="shrink-0 rounded-lg p-1 text-muted-foreground/50 hover:text-rose-400"
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Shared projects */}
        <section className="vz-card mt-4 p-4" aria-label="Shared projects">
          <h2 className="text-sm font-bold">Shared projects</h2>
          {accessList.length === 0 ? (
            <p className="mt-2 text-[11px] text-muted-foreground">No project access granted yet.</p>
          ) : (
            <ul className="mt-2.5 space-y-1.5">
              {accessList.map((a) => (
                <li
                  key={a.projectAccessId}
                  className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-[11px]"
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{a.projectId}</span>
                  <span className="text-[9px] text-muted-foreground">
                    {a.accountId.slice(0, 12)}
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${a.accessRole === "editor" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
                  >
                    {a.accessRole}
                  </span>
                  {canShare && (
                    <button
                      type="button"
                      aria-label="Revoke project access"
                      onClick={() => collab.revokeAccess(a.projectAccessId)}
                      className="shrink-0 rounded-lg p-1 text-muted-foreground/50 hover:text-rose-400"
                    >
                      <Link2Off className="size-3.5" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canShare && (
            <div className="mt-3 space-y-2 rounded-xl border border-dashed border-border p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold">
                <Share2 className="size-3.5" aria-hidden /> Share one of your projects
              </p>
              <select
                value={shareProjectId}
                onChange={(e) => setShareProjectId(e.target.value)}
                aria-label="Project to share"
                className={inputCls}
              >
                <option value="">Choose an existing project…</option>
                {myProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={shareMemberId}
                onChange={(e) => setShareMemberId(e.target.value)}
                aria-label="Member to share with"
                className={inputCls}
              >
                <option value="">Choose a member…</option>
                {members
                  .filter((m) => m.accountId !== collab.acting?.accountId)
                  .map((m) => (
                    <option key={m.accountId} value={m.accountId}>
                      {m.accountId} ({m.role})
                    </option>
                  ))}
              </select>
              <div className="flex gap-1.5">
                {(["viewer", "editor"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={shareRole === r}
                    onClick={() => setShareRole(r)}
                    className={
                      shareRole === r
                        ? "flex-1 rounded-xl border border-teal/40 bg-teal/10 px-2 py-2 text-[10px] font-bold capitalize text-teal"
                        : "flex-1 rounded-xl border border-border bg-surface px-2 py-2 text-[10px] capitalize text-muted-foreground"
                    }
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleShare}
                className="vz-btn-gold w-full rounded-xl px-3 py-2 text-xs font-bold"
              >
                Grant project access
              </button>
              {shareMsg && (
                <p
                  className={`text-[11px] font-semibold ${shareOk ? "text-teal" : "text-amber-400"}`}
                  role="status"
                >
                  {shareMsg}
                </p>
              )}
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Only a reference is stored — project files stay in your Projects. The project must
                exist and the recipient must be an active member.
              </p>
            </div>
          )}
          {!canShare && collab.acting && (
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
              {canViewProject(workspaceId, collab.acting.accountId)
                ? canEditProject(workspaceId, collab.acting.accountId)
                  ? "You can view and edit projects shared with you."
                  : "You can view projects shared with you (viewer access)."
                : "Projects shared with you will appear here."}
            </p>
          )}
        </section>

        {/* Settings */}
        {(canRename || canArchive) && (
          <section className="vz-card mt-4 p-4" aria-label="Workspace settings">
            <h2 className="text-sm font-bold">Settings</h2>
            {canRename && showEdit && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-dashed border-border p-3">
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground" htmlFor="ws-name-edit">
                  Name
                </label>
                <input
                  id="ws-name-edit"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  maxLength={60}
                  className={inputCls}
                />
                <label className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground" htmlFor="ws-desc-edit">
                  Description
                </label>
                <input
                  id="ws-desc-edit"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  maxLength={160}
                  placeholder="What is this team for? (optional)"
                  className={inputCls}
                />
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Avatar
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WORKSPACE_AVATARS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={avatarDraft === a}
                      aria-label={`Set avatar ${a}`}
                      onClick={() => setAvatarDraft(a)}
                      className={`grid size-8 place-items-center rounded-lg text-sm ${
                        avatarDraft === a
                          ? "border border-teal/40 bg-teal/10"
                          : "border border-border bg-surface"
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={avatarDraft === null}
                    aria-label="Clear avatar"
                    onClick={() => setAvatarDraft(null)}
                    className={`grid size-8 place-items-center rounded-lg text-sm ${
                      avatarDraft === null
                        ? "border border-teal/40 bg-teal/10"
                        : "border border-border bg-surface"
                    }`}
                  >
                    👥
                  </button>
                </div>
                <div className="flex gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={handleSaveDetails}
                    className="vz-btn-gold flex-1 rounded-xl px-3 py-2 text-xs font-bold"
                  >
                    Save changes
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleEdit(false)}
                    className="rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-muted-foreground"
                  >
                    Cancel
                  </button>
                </div>
                {editMsg && (
                  <p
                    className={`text-[11px] font-semibold ${editMsg.ok ? "text-teal" : "text-amber-400"}`}
                    role="status"
                  >
                    {editMsg.text}
                  </p>
                )}
              </div>
            )}
            {canRename && !showEdit && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                Use the pencil button above to rename this workspace, edit its description, or
                change its avatar.
              </p>
            )}
            {canArchive && (
              <>
              <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={() =>
                  collab.setStatus(workspaceId, ws.status === "active" ? "archived" : "active")
                }
                className="flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 text-xs font-semibold"
              >
                {ws.status === "active" ? "Archive workspace" : "Restore workspace"}
              </button>
              <button
                type="button"
                aria-label="Delete workspace"
                onClick={() => {
                  const r = collab.remove(workspaceId);
                  if (r.ok) void navigate({ to: "/collaborate" });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-400"
              >
                <Trash2 className="size-3.5" aria-hidden /> Delete
              </button>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
                Deleting removes the workspace and its membership/invitation/access records on this
                device. Projects themselves are never deleted by collaboration.
              </p>
              </>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
