import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import {
  Archive,
  Check,
  CloudOff,
  Inbox,
  Plus,
  Settings,
  Share2,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useCollaboration } from "@/lib/collaboration/context";
import { WORKSPACE_AVATARS, type InvitationStatus } from "@/lib/collaboration/types";

export const Route = createFileRoute("/collaborate")({
  head: () => ({
    meta: [
      { title: "Collaboration — Team Workspaces | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Your local-first team workspaces: members, invitations and shared project access.",
      },
    ],
  }),
  component: CollaborateHome,
});

const invitationStatusStyles: Record<InvitationStatus, string> = {
  pending: "bg-amber-500/15 text-amber-400",
  accepted: "bg-teal/15 text-teal",
  declined: "bg-surface-raised text-muted-foreground",
  revoked: "bg-surface-raised text-muted-foreground",
  expired: "bg-surface-raised text-muted-foreground",
};

function CollaborateHome() {
  const collab = useCollaboration();
  // The detail route (/collaborate/$workspaceId) is a CHILD of this route in
  // the generated route tree. When it matches, render it in place of the home
  // screen (the child owns its own AppShell) — otherwise the parent body
  // would shadow the detail page entirely.
  const isDetailMatched = useRouterState({
    select: (s) => s.matches.some((m) => m.routeId === "/collaborate/$workspaceId"),
  });
  const [tab, setTab] = useState<"workspaces" | "invitations" | "shared">("workspaces");
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = () => {
    setError(null);
    const r = collab.create({ name: name.trim(), description: description.trim(), avatar });
    if (!r.ok) {
      setError(r.error ?? "Could not create the workspace.");
      return;
    }
    setName("");
    setDescription("");
    setAvatar(null);
    setShowCreate(false);
  };

  const pendingInvites = collab.myInvitations.filter(
    (i) => i.status === "pending" && i.expiresAt > Date.now(),
  );

  if (isDetailMatched) return <Outlet />;

  return (
    <AppShell>
      <ScreenHeader
        title="Collaboration"
        subtitle="Team workspaces & shared projects"
        action={<Users className="mt-2 size-5 text-teal" aria-hidden />}
      />

      {/* Honest local-first banner (brief §12) */}
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
        <CloudOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="text-[10px] leading-snug text-muted-foreground">
          {collab.cloudStatus.message}
        </p>
      </div>

      {!collab.acting && (
        <div className="vz-card mx-4 mb-3 p-4 text-center">
          <p className="text-sm font-semibold">An identity is needed</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Workspaces belong to your account or device identity. Sign in or use the app once to
            establish yours.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div
        className="no-scrollbar mb-3 flex gap-2 overflow-x-auto px-4"
        role="group"
        aria-label="Collaboration sections"
      >
        {(["workspaces", "invitations", "shared"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? "bg-forge shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                : "shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted-foreground"
            }
          >
            {t === "workspaces"
              ? `My workspaces (${collab.myWorkspaces.length})`
              : t === "invitations"
                ? `Invitations (${pendingInvites.length})`
                : `Shared with me (${collab.myProjectAccess.length})`}
          </button>
        ))}
      </div>

      {tab === "workspaces" && (
        <section className="px-4">
          {!showCreate ? (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              disabled={!collab.acting}
              className="vz-btn-gold mb-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              <Plus className="size-3.5" aria-hidden /> Create a workspace
            </button>
          ) : (
            <div className="vz-card mb-3 space-y-2 p-3.5">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Workspace name (min 3 characters)"
                maxLength={60}
                aria-label="Workspace name"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this workspace for? (optional)"
                maxLength={300}
                aria-label="Workspace description"
                className="min-h-16 w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs outline-none placeholder:text-muted-foreground"
              />
              {error && <p className="text-[11px] font-semibold text-rose-400">{error}</p>}
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Workspace avatar">
                {WORKSPACE_AVATARS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={avatar === a}
                    aria-label={`Avatar ${a}`}
                    onClick={() => setAvatar((cur) => (cur === a ? null : a))}
                    className={
                      avatar === a
                        ? "grid size-9 place-items-center rounded-xl border border-teal/40 bg-teal/10 text-lg"
                        : "grid size-9 place-items-center rounded-xl border border-border bg-surface text-lg"
                    }
                  >
                    {a}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCreate}
                  className="vz-btn-gold flex-1 rounded-xl px-4 py-2.5 text-xs font-bold"
                >
                  Create workspace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setError(null);
                  }}
                  className="rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold"
                >
                  Cancel
                </button>
              </div>
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                You become the workspace owner. Workspaces live on this device; team members can be
                added once they are known identities in the app.
              </p>
            </div>
          )}

          {collab.myWorkspaces.length === 0 ? (
            <div className="vz-card p-8 text-center">
              <UsersRound className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No workspaces yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Create your first workspace to organize members and shared project access. Nothing
                is shown until a real workspace exists.
              </p>
            </div>
          ) : (
            <ul className="space-y-2 pb-6" aria-label="Your workspaces">
              {collab.myWorkspaces.map((ws) => (
                <li key={ws.workspaceId}>
                  <Link
                    to="/collaborate/$workspaceId"
                    params={{ workspaceId: ws.workspaceId }}
                    className="vz-card block p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-base">
                          {ws.avatar ?? "👥"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold">{ws.name}</p>
                        {ws.description && (
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                            {ws.description}
                          </p>
                        )}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${ws.status === "active" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
                      >
                        {ws.status}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
                      {ws.ownerAccountId === collab.acting?.accountId ? (
                        <span className="font-semibold text-gold">You own this</span>
                      ) : (
                        <span>Member</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Settings className="size-3" aria-hidden /> Manage
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tab === "invitations" && (
        <section className="px-4 pb-6">
          {collab.myInvitations.length === 0 ? (
            <div className="vz-card p-8 text-center">
              <Inbox className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">No invitations</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Invitations appear here when a workspace on this device invites one of your known
                identities. No invitations are delivered from the internet.
              </p>
            </div>
          ) : (
            <ul className="space-y-2" aria-label="Your invitations">
              {collab.myInvitations.map((inv) => {
                const status: InvitationStatus =
                  inv.status === "pending" && inv.expiresAt <= Date.now() ? "expired" : inv.status;
                const ws = collab.getWorkspace(inv.workspaceId);
                const actionable = status === "pending";
                return (
                  <li key={inv.invitationId} className="vz-card p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{ws?.name ?? "Workspace"}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Invited as {inv.role} · {new Date(inv.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${invitationStatusStyles[status]}`}
                      >
                        {status}
                      </span>
                    </div>
                    {actionable && (
                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => collab.accept(inv.invitationId)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal/15 px-3 py-2 text-xs font-bold text-teal"
                        >
                          <Check className="size-3.5" aria-hidden /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => collab.decline(inv.invitationId)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold"
                        >
                          <X className="size-3.5" aria-hidden /> Decline
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === "shared" && (
        <section className="px-4 pb-6">
          {collab.myProjectAccess.length === 0 ? (
            <div className="vz-card p-8 text-center">
              <Share2 className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
              <p className="text-sm font-semibold">Nothing shared with you yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                When a workspace owner or admin shares a project with your identity, it appears here
                with its access level.
              </p>
            </div>
          ) : (
            <ul className="space-y-2" aria-label="Projects shared with you">
              {collab.myProjectAccess.map((access) => {
                const ws = collab.getWorkspace(access.workspaceId);
                return (
                  <li
                    key={access.projectAccessId}
                    className="vz-card flex items-center gap-3 p-3.5"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-raised">
                      <Share2 className="size-4 text-primary" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{access.projectId}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {ws?.name ?? "Workspace"} · {access.accessRole}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${access.status === "active" ? "bg-teal/15 text-teal" : "bg-surface-raised text-muted-foreground"}`}
                    >
                      {access.status}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Honest scope note */}
      <div className="mx-4 pb-6">
        <div className="vz-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Archive className="size-4 text-teal" aria-hidden /> What collaboration is today
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            Workspaces, memberships, invitations and project sharing are organized locally with real
            permission checks. There is no chat, no comments, no realtime co-editing and no fake
            teammates — those require a real backend. Invitations only reach identities that already
            exist on this device.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
