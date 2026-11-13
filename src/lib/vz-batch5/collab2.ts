/**
 * Batch 5 · Category 13, part 2 (S1626–S1650) — recovery, comparison, teams,
 * governance, offline sync, milestones and the collaboration dashboard.
 *
 * All state lives in the project (`project.collab`) or in this browser's own
 * storage. Server-dependent tools say so and never report a fake success.
 */
import type { AnimProject, CollabAction, CollabTask } from "../animation-studio/types";
import { getAllAnimProjects, getAnimProject } from "../animation-studio/store";
import { buildZip } from "../vz-batch4/interop";
import {
  type B5Options,
  type B5Result,
  type Ctx5,
  activeLocks,
  denied,
  ensureCollab,
  formatBytes,
  logActivity,
  me,
  newId,
  notify,
  now,
  projectDuration,
  scoreIssues,
  slug,
} from "./context";
import { announceCursor, probePeers } from "./presence";

type Handler = (ctx: Ctx5, project: AnimProject, opts: B5Options) => B5Result | Promise<B5Result>;

const MEMBER_ROLES = ["owner", "editor", "reviewer", "viewer"] as const;

type BackupEntry = { at: string; key?: string; size: number };

function backups(projectId: string): BackupEntry[] {
  try {
    return JSON.parse(window.localStorage.getItem(`vz.collab.backup.${projectId}.index`) ?? "[]") as BackupEntry[];
  } catch {
    return [];
  }
}

/** Older entries were stored as a colon-free stamp, which is not a date. */
function backupLabel(at: string): string {
  /* Early backups stored "2026-11-13T21-10-21-483Z", which Date cannot read. */
  const repaired = at.replace(/^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/, "$1T$2:$3:$4.$5Z");
  const parsed = new Date(repaired);
  return Number.isNaN(parsed.getTime()) ? at : parsed.toLocaleString();
}

function backupKey(entry: BackupEntry): string {
  return entry.key ?? entry.at;
}

function parsePipe(text: string | undefined, fallback: string[]): string[] {
  const parts = (text ?? "").split("|").map((part) => part.trim()).filter(Boolean);
  return parts.length ? parts : fallback;
}

function shotName(ctx: Ctx5, shotId: string): string {
  return ctx.shots.find((shot) => shot.id === shotId)?.name ?? shotId;
}

export const COLLAB_B: Record<string, Handler> = {
  /* S1626 — restore a stored backup. */
  S1626: (ctx, project, opts) => {
    const block = denied(project, "manage");
    if (block) return block;
    const index = backups(project.meta.id);
    if (!index.length) {
      return {
        summary: "No stored backups for this project.",
        note: "Create one with the Backup tool (S1625); it also downloads a file you can import.",
      };
    }
    const wanted = opts.text?.trim() || index[0]!.at;
    const entry = index.find((item) => item.at === wanted || backupKey(item) === wanted || backupLabel(item.at) === wanted) ?? index[0]!;
    let payload = "";
    try {
      payload = window.localStorage.getItem(`vz.collab.backup.${project.meta.id}.${backupKey(entry)}`) ?? "";
    } catch {
      payload = "";
    }
    if (!payload) return { summary: `Backup ${backupLabel(entry.at)} is no longer readable from this browser.` };
    let restored: Partial<AnimProject> | null = null;
    try {
      const value = JSON.parse(payload) as Partial<AnimProject>;
      restored = value && Array.isArray(value.scenes) ? value : null;
    } catch {
      restored = null;
    }
    if (!restored) return { summary: `Backup ${backupLabel(entry.at)} is readable but not a project file, so nothing was restored.` };

    const shots = (scenes: AnimProject["scenes"] | undefined) => (scenes ?? []).reduce((sum, scene) => sum + scene.shots.length, 0);
    const changes = [
      `scenes ${project.scenes.length} → ${(restored.scenes ?? []).length}`,
      `shots ${shots(project.scenes)} → ${shots(restored.scenes)}`,
      `characters ${project.characters.length} → ${(restored.characters ?? []).length}`,
      `assets ${project.assets.length} → ${(restored.assets ?? []).length}`,
      `cues ${project.audioCues.length} → ${(restored.audioCues ?? []).length}`,
    ];

    return {
      summary: `Restore backup from ${backupLabel(entry.at)} (${formatBytes(entry.size)}).`,
      details: [
        { label: "Backups", value: index.map((item) => backupLabel(item.at)).join(", ") },
        ...changes.map((change) => ({ label: "Change", value: change })),
      ],
      apply: {
        label: "Restore this backup",
        run: (next) => {
          const state = ensureCollab(next);
          const before = next.scenes.reduce((sum, scene) => sum + scene.shots.length, 0);
          /* A restore is destructive, so keep the current state as a version first. */
          state.versions.unshift({
            id: newId("ver"),
            label: `Before restore · ${new Date().toLocaleString()}`,
            at: now(),
            authorId: me(next).id,
            sceneCount: next.scenes.length,
            shotCount: before,
            duration: projectDuration(next),
            snapshot: JSON.stringify(next.scenes),
          });
          if (state.versions.length > 40) state.versions.length = 40;

          next.scenes = restored!.scenes ?? [];
          if (Array.isArray(restored!.characters)) next.characters = restored!.characters;
          if (Array.isArray(restored!.poses)) next.poses = restored!.poses;
          if (Array.isArray(restored!.templates)) next.templates = restored!.templates;
          if (Array.isArray(restored!.assets)) next.assets = restored!.assets;
          if (Array.isArray(restored!.audioCues)) next.audioCues = restored!.audioCues;
          if (Array.isArray(restored!.renderQueue)) next.renderQueue = restored!.renderQueue;
          if (Array.isArray(restored!.productionNotes)) next.productionNotes = restored!.productionNotes;
          if (typeof restored!.script === "string") next.script = restored!.script;
          if (restored!.jobs) next.jobs = restored!.jobs;
          if (restored!.meta) {
            next.meta.name = restored!.meta.name;
            next.meta.fps = restored!.meta.fps;
            next.meta.aspect = restored!.meta.aspect;
          }

          /* Members, comments, versions and activity belong to the current
             session, so the backup's collab state is deliberately not copied. */
          const kept = ensureCollab(next);
          kept.meta["lastRestore"] = entry.at;
          notify(kept, "Project restored", `Restored ${backupLabel(entry.at)}; ${state.versions[0]!.label} keeps the previous state.`);
          logActivity(kept, me(next).id, "restore", `${backupLabel(entry.at)} · ${next.scenes.length} scene(s)`);
        },
      },
      note: "Restoring replaces project content with the backup. Members, comments and version history stay as they are, and a pre-restore version is saved so the change can be undone.",
    };
  },

  /* S1627 — compare a stored version with the live project. */
  S1627: (ctx, project, opts) => {
    const state = ensureCollab(project);
    const asked = opts.text?.trim();
    const version = asked ? state.versions.find((entry) => entry.label.toLowerCase() === asked.toLowerCase()) : state.versions[0];
    if (!version) {
      return asked
        ? { summary: `No stored version is named "${asked}".`, note: "Leave the input empty to compare against the newest version." }
        : { summary: "No stored versions to compare against.", note: "Save one with Snapshots (S1610)." };
    }
    let snapshot: AnimProject["scenes"] = [];
    try {
      snapshot = JSON.parse(version.snapshot) as AnimProject["scenes"];
    } catch {
      return { summary: `Version "${version.label}" could not be parsed.` };
    }
    const before = new Map(snapshot.map((scene) => [scene.id, scene]));
    const rows: Array<{ label: string; value: string }> = [];
    for (const scene of ctx.scenes) {
      const old = before.get(scene.id);
      const nowShots = scene.shots.length;
      if (!old) rows.push({ label: scene.name, value: `new scene (${nowShots} shots)` });
      else if (old.shots.length !== nowShots) rows.push({ label: scene.name, value: `${old.shots.length} → ${nowShots} shots` });
      else {
        const oldDur = old.shots.reduce((sum, shot) => sum + shot.duration, 0);
        const nowDur = scene.shots.reduce((sum, shot) => sum + shot.duration, 0);
        if (Math.abs(oldDur - nowDur) > 1e-6) rows.push({ label: scene.name, value: `${oldDur.toFixed(2)}s → ${nowDur.toFixed(2)}s` });
      }
    }
    for (const scene of snapshot) if (!ctx.scenes.some((live) => live.id === scene.id)) rows.push({ label: scene.name, value: "removed since that version" });
    return {
      summary: rows.length ? `${rows.length} scene difference(s) since "${version.label}".` : `No scene differences since "${version.label}".`,
      details: rows.slice(0, 12),
    };
  },

  /* S1628 — visual change comparison (shot images and layer counts). */
  S1628: (ctx, project, opts) => {
    const state = ensureCollab(project);
    const asked = opts.text?.trim();
    const version = asked ? state.versions.find((entry) => entry.label.toLowerCase() === asked.toLowerCase()) : state.versions[0];
    if (!version) return { summary: "No stored version to compare images against.", note: "Save one with Snapshots (S1610)." };
    let snapshot: AnimProject["scenes"] = [];
    try {
      snapshot = JSON.parse(version.snapshot) as AnimProject["scenes"];
    } catch {
      return { summary: `Version "${version.label}" could not be parsed.` };
    }
    const before = new Map(snapshot.flatMap((scene) => scene.shots.map((shot) => [shot.id, shot] as const)));
    const rows: Array<{ label: string; value: string }> = [];
    for (const scene of ctx.scenes) {
      for (const shot of scene.shots) {
        const old = before.get(shot.id);
        if (!old) {
          rows.push({ label: `${scene.name} / ${shot.name}`, value: "new shot" });
          continue;
        }
        const oldLayers = (old.layers ?? []).length;
        const newLayers = (shot.layers ?? []).length;
        if (old.environment !== shot.environment) rows.push({ label: `${scene.name} / ${shot.name}`, value: `background ${old.environment || "none"} → ${shot.environment || "none"}` });
        else if (oldLayers !== newLayers) rows.push({ label: `${scene.name} / ${shot.name}`, value: `${oldLayers} → ${newLayers} layers` });
      }
    }
    return {
      summary: rows.length ? `${rows.length} visual change(s) since "${version.label}".` : `No visual changes since "${version.label}".`,
      details: rows.slice(0, 12),
      note: "Compared from stored shot/background/layer data; rendered pixels are not re-analysed here.",
    };
  },

  /* S1629 — shot assignment. */
  S1629: (ctx, project, opts) => {
    const block = denied(project, "assign");
    if (block) return block;
    const state = ensureCollab(project);
    if (!ctx.shots.length) return { summary: "This project has no shots to assign." };
    const [shotId = "", memberName = "", status = "assigned"] = parsePipe(opts.text, [ctx.shots[0]!.id, state.members.find((member) => member.actions.includes("edit"))?.name ?? me(project).name, "assigned"]);
    const shot = ctx.shots.find((entry) => entry.id === shotId || entry.name === shotId);
    const member = state.members.find((entry) => entry.name === memberName || entry.id === memberName);
    if (!shot) return { summary: `No shot "${shotId}".`, details: ctx.shots.slice(0, 8).map((entry) => ({ label: entry.name, value: entry.id })) };
    if (!member) return { summary: `No member "${memberName}".` };
    return {
      summary: `${shot.sceneName} / ${shot.name} → ${member.name} (${["assigned", "in-progress", "done"].includes(status) ? status : "assigned"}).`,
      apply: {
        label: "Assign shot",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.assignments = nextState.assignments.filter((entry) => entry.shotId !== shot.id);
          nextState.assignments.push({
            shotId: shot.id,
            memberId: member.id,
            status: (["assigned", "in-progress", "done"].includes(status) ? status : "assigned") as "assigned" | "in-progress" | "done",
            dueAt: null,
          });
          logActivity(nextState, me(next).id, "assignment", `${shot.name} → ${member.name}`);
          notify(nextState, "Shot assigned", `${shot.name} → ${member.name}`, member.id);
        },
      },
    };
  },

  /* S1630 — task dependencies. */
  S1630: (ctx, project, opts) => {
    const block = denied(project, "edit");
    if (block) return block;
    const state = ensureCollab(project);
    const [title = "", dependsOn = ""] = parsePipe(opts.text, [`Finish ${ctx.shots[0]?.name ?? "shot"}`, ""]);
    const parent = dependsOn ? state.tasks.find((task) => task.id === dependsOn || task.title === dependsOn) : undefined;
    if (dependsOn && !parent) return { summary: `No task "${dependsOn}" to depend on.` };
    if (parent) {
      let cursor: CollabTask | undefined = parent;
      for (let guard = 0; cursor && guard < 50; guard++) {
        if (cursor.id === title) return { summary: "That would create a dependency cycle." };
        cursor = cursor.dependsOn ? state.tasks.find((task) => task.id === cursor!.dependsOn) : undefined;
        if (!cursor) break;
      }
    }
    return {
      summary: `Task "${title}"${parent ? ` after "${parent.title}"` : " with no dependency"}.`,
      apply: {
        label: "Add task",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.tasks.push({ id: newId("task"), title, shotId: null, dependsOn: parent?.id ?? null, status: "open", createdAt: now() });
          logActivity(nextState, me(next).id, "task", title);
        },
      },
    };
  },

  /* S1631 — workload distribution. */
  S1631: (ctx, project) => {
    const state = ensureCollab(project);
    const editors = state.members.filter((member) => member.actions.includes("edit"));
    if (!editors.length) return { summary: "No member can take edit work yet.", note: "Grant the editor role in Access Control (S1603)." };
    const load = new Map(editors.map((member) => [member.id, 0]));
    for (const assignment of state.assignments) if (load.has(assignment.memberId)) load.set(assignment.memberId, (load.get(assignment.memberId) ?? 0) + 1);
    const spread = [...load.values()];
    const balanced = Math.max(...spread) - Math.min(...spread);
    return {
      summary: `${state.assignments.length} assignment(s) across ${editors.length} editor(s); spread ${balanced}.`,
      details: editors.map((member) => ({ label: member.name, value: `${load.get(member.id) ?? 0} shot(s)` })),
      apply: balanced > 1
        ? {
            label: "Rebalance assignments",
            run: (next) => {
              const nextState = ensureCollab(next);
              const shotIds = next.scenes.flatMap((scene) => scene.shots.map((shot) => shot.id));
              nextState.assignments = shotIds.map((shotId, index) => ({
                shotId,
                memberId: editors[index % editors.length]!.id,
                status: "assigned",
                dueAt: null,
              }));
              logActivity(nextState, me(next).id, "rebalance", `${shotIds.length} shot(s) spread across ${editors.length}`);
            },
          }
        : undefined,
    };
  },

  /* S1632 — department coordination. */
  S1632: (ctx, project) => {
    const state = ensureCollab(project);
    const departments = new Map<string, { members: number; assignments: number }>();
    for (const member of state.members) {
      const entry = departments.get(member.department) ?? { members: 0, assignments: 0 };
      entry.members += 1;
      entry.assignments += state.assignments.filter((assignment) => assignment.memberId === member.id).length;
      departments.set(member.department, entry);
    }
    return {
      summary: `${departments.size} department(s) across ${state.members.length} member(s).`,
      details: [...departments.entries()].map(([name, entry]) => ({ label: name, value: `${entry.members} member(s) · ${entry.assignments} shot(s)` })),
      note: "Departments come from the member records; there is no separate team service.",
    };
  },

  /* S1634 — project access governance. */
  S1634: (ctx, project, opts) => {
    const block = denied(project, "manage");
    if (block) return block;
    const state = ensureCollab(project);
    const policy = opts.text?.trim() || state.meta["accessPolicy"] || "editors-edit";
    return {
      summary: `Access policy: ${policy}. ${state.members.length} member(s).`,
      details: state.members.map((member) => ({ label: member.name, value: `${member.role} · ${member.actions.join("/") || "view only"}` })),
      apply: {
        label: "Store this access policy",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.meta["accessPolicy"] = policy;
          logActivity(nextState, me(next).id, "governance", policy);
        },
      },
    };
  },

  /* S1635 — asset approval workflow. */
  S1635: (ctx, project, opts) => {
    const state = ensureCollab(project);
    if (!ctx.assets.length) return { summary: "This project has no assets to approve." };
    const [assetId = "", decision = "approved", ...rest] = parsePipe(opts.text, [ctx.assets[0]!.id, "approved"]);
    const asset = ctx.assets.find((entry) => entry.id === assetId || entry.name === assetId);
    if (!asset) return { summary: `No asset "${assetId}".`, details: ctx.assets.slice(0, 8).map((entry) => ({ label: entry.name, value: entry.id })) };
    const open = state.approvals.filter((entry) => entry.targetType === "asset" && entry.targetId === asset.id);
    return {
      summary: `${asset.name}: ${decision}${open.length ? ` (${open.length} earlier decision(s))` : ""}.`,
      apply: (decision === "approved" || decision === "changes-requested")
        ? {
            label: `Record ${decision}`,
            run: (next) => {
              const nextState = ensureCollab(next);
              nextState.approvals.unshift({ id: newId("apr"), targetType: "asset", targetId: asset.id, reviewerId: me(next).id, decision: decision as "approved" | "changes-requested", at: now(), note: rest.join("|") });
              logActivity(nextState, me(next).id, "asset-approval", `${asset.name}: ${decision}`);
            },
          }
        : undefined,
    };
  },

  /* S1636 — live production status. */
  S1636: (ctx, project) => {
    const state = ensureCollab(project);
    const complete = ctx.shots.filter((shot) => shot.status === "complete").length;
    const inProgress = ctx.shots.filter((shot) => shot.status === "in-progress").length;
    const doneJobs = ctx.renderQueue.filter((job) => job.status === "done").length;
    const openComments = state.comments.filter((comment) => !comment.resolvedAt).length;
    return {
      summary: `${complete}/${ctx.shots.length} shot(s) complete · ${inProgress} in progress · ${doneJobs} render(s) done · ${openComments} open comment(s).`,
      details: [
        { label: "Scenes", value: String(ctx.scenes.length) },
        { label: "Timeline", value: `${projectDuration(project).toFixed(2)}s` },
        { label: "Assignments", value: String(state.assignments.length) },
        { label: "Approvals", value: String(state.approvals.length) },
      ],
      note: "Computed from shot status, the render queue and stored comments.",
    };
  },

  /* S1637 — versioned publishing (local record). */
  S1637: (ctx, project, opts) => {
    const block = denied(project, "publish");
    if (block) return block;
    const state = ensureCollab(project);
    const version = state.versions[0];
    if (!version) return { summary: "Save a version before publishing.", note: "Publishing records a version; there is no hosting target configured." };
    const channel = opts.text?.trim() || "internal";
    return {
      summary: `Publish "${version.label}" to ${channel}.`,
      details: [{ label: "Shots", value: String(version.shotCount) }, { label: "Duration", value: `${version.duration.toFixed(2)}s` }],
      apply: {
        label: `Record publish (${channel})`,
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.published.unshift({ versionId: version.id, at: now(), channel, note: "" });
          logActivity(nextState, me(next).id, "publish", `${version.label} → ${channel}`);
        },
      },
      note: "This records the publish in the project. Uploading to a hosting service needs a configured target.",
    };
  },

  /* S1638 — render queue sharing. */
  S1638: (ctx, project, opts) => {
    const state = ensureCollab(project);
    if (!opts.file && !opts.text) {
      if (!ctx.renderQueue.length) return { summary: "The render queue is empty; nothing to share.", note: "Queue scenes with the batch-4 render tools first." };
      return {
        summary: `${ctx.renderQueue.length} render job(s) ready to share.`,
        details: ctx.renderQueue.slice(0, 8).map((job) => ({ label: job.sceneName, value: `${job.status} · ${job.width}×${job.height}` })),
        file: { name: `${slug(ctx.projectName)}-render-queue.json`, mime: "application/json", body: JSON.stringify({ jobs: ctx.renderQueue }, null, 2) },
      };
    }
    let incoming: NonNullable<AnimProject["renderQueue"]> = [];
    try {
      const parsed = JSON.parse(opts.text ?? opts.file?.text ?? "") as { jobs?: NonNullable<AnimProject["renderQueue"]> };
      incoming = parsed.jobs ?? [];
    } catch {
      return { summary: "That file is not a render queue JSON." };
    }
    const known = new Set(ctx.renderQueue.map((job) => job.id));
    const fresh = incoming.filter((job) => !known.has(job.id));
    return {
      summary: `${incoming.length} job(s) in the file, ${fresh.length} new.`,
      apply: fresh.length
        ? {
            label: `Add ${fresh.length} shared job(s)`,
            run: (next) => {
              next.renderQueue = [...(next.renderQueue ?? []), ...fresh];
              logActivity(ensureCollab(next), me(next).id, "render-share", `${fresh.length} job(s)`);
            },
          }
        : undefined,
      note: fresh.length ? "Shared jobs keep their status; output files do not travel with the queue." : "All jobs already exist in this project.",
    };
  },

  /* S1639 — project messages. */
  S1639: (ctx, project, opts) => {
    const block = denied(project, "comment");
    if (block) return block;
    const body = opts.text?.trim();
    const state = ensureCollab(project);
    if (!body) {
      return {
        summary: state.messages.length ? `${state.messages.length} message(s).` : "No project messages yet.",
        details: state.messages.slice(0, 8).map((message) => ({ label: new Date(message.at).toLocaleTimeString(), value: message.body.slice(0, 60) })),
      };
    }
    return {
      summary: "Message ready to post.",
      apply: {
        label: "Post message",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.messages.unshift({ id: newId("msg"), at: now(), authorId: me(next).id, body });
          logActivity(nextState, me(next).id, "message", body.slice(0, 60));
        },
      },
    };
  },

  /* S1640 — team directory. */
  S1640: (ctx, project, opts) => {
    const block = denied(project, "manage");
    if (block) return block;
    const state = ensureCollab(project);
    const [name = "", role = "", department = ""] = parsePipe(opts.text, []);
    if (name) {
      if (!MEMBER_ROLES.includes(role as (typeof MEMBER_ROLES)[number])) return { summary: `Role must be one of ${MEMBER_ROLES.join(", ")}.` };
      if (state.members.some((member) => member.name === name)) return { summary: `"${name}" is already on the team.` };
      const actions = role === "owner" ? ["edit", "comment", "approve", "assign", "version", "publish", "manage"] : role === "editor" ? ["edit", "comment", "version", "assign"] : role === "reviewer" ? ["comment", "approve"] : [];
      return {
        summary: `Add ${name} as ${role}${department ? ` in ${department}` : ""}.`,
        apply: {
          label: `Add ${name}`,
          run: (next) => {
            const nextState = ensureCollab(next);
            nextState.members.push({
              id: newId("user"),
              name,
              role: role as (typeof MEMBER_ROLES)[number],
              actions: actions as CollabAction[],
              addedAt: now(),
              department: department || "Production",
            });
            logActivity(nextState, me(next).id, "member", `${name} (${role})`);
          },
        },
      };
    }
    return {
      summary: `${state.members.length} member(s) in the team directory.`,
      details: state.members.map((member) => ({ label: member.name, value: `${member.role} · ${member.department} · ${member.actions.length} action(s)` })),
      note: "Add someone with the paste box: name|role|department.",
    };
  },

  /* S1641 — audit trail with filters. */
  S1641: (ctx, project, opts) => {
    const state = ensureCollab(project);
    const filter = opts.text?.trim().toLowerCase() ?? "";
    const entries = state.activity.filter((entry) => !filter || entry.action.includes(filter) || entry.detail.toLowerCase().includes(filter) || memberNameFor(project, entry.actorId).toLowerCase().includes(filter));
    const csv = ["at,action,detail", ...entries.map((entry) => [new Date(entry.at).toISOString(), entry.action, entry.detail].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join("\n");
    return {
      summary: entries.length ? `${entries.length} audit entr${entries.length === 1 ? "y" : "ies"}${filter ? ` matching "${filter}"` : ""}.` : "No audit entries match.",
      details: entries.slice(0, 10).map((entry) => ({ label: entry.action, value: `${new Date(entry.at).toLocaleString()} · ${entry.detail.slice(0, 40)}` })),
      ...(entries.length ? { file: { name: `${slug(ctx.projectName)}-audit.csv`, mime: "text/csv", body: csv } } : {}),
    };
  },

  /* S1643 — action-level permissions. */
  S1643: (ctx, project, opts) => {
    const block = denied(project, "manage");
    if (block) return block;
    const state = ensureCollab(project);
    const [memberName = "", actionList = ""] = parsePipe(opts.text, [me(project).name, "edit,comment"]);
    const member = state.members.find((entry) => entry.name === memberName || entry.id === memberName);
    if (!member) return { summary: `No member "${memberName}".` };
    const requested = actionList.split(",").map((value) => value.trim()).filter(Boolean) as CollabAction[];
    const valid: CollabAction[] = ["edit", "comment", "approve", "assign", "version", "publish", "manage"];
    const unknown = requested.filter((action) => !valid.includes(action));
    if (unknown.length) return { summary: `Unknown action(s): ${unknown.join(", ")}.`, details: [{ label: "Valid", value: valid.join(", ") }] };
    return {
      summary: `${member.name}: ${requested.length ? requested.join(", ") : "view only"}.`,
      apply: {
        label: `Set ${member.name}'s actions`,
        run: (next) => {
          const nextState = ensureCollab(next);
          const target = nextState.members.find((entry) => entry.id === member.id);
          if (!target) return;
          target.actions = requested;
          logActivity(nextState, me(next).id, "permissions", `${target.name}: ${requested.join(",") || "view only"}`);
        },
      },
    };
  },

  /* S1644 — offline change queue. */
  S1644: (ctx, project, opts) => {
    const block = denied(project, "comment");
    if (block) return block;
    const state = ensureCollab(project);
    const pending = state.offline.filter((change) => change.appliedAt === null);
    const body = opts.text?.trim() || `Note at ${ctx.shots[0]?.name ?? "project"} while offline`;
    return {
      summary: `${pending.length} change(s) waiting to sync.`,
      details: pending.slice(0, 8).map((change) => ({ label: change.kind, value: change.payload.slice(0, 60) })),
      apply: {
        label: pending.length ? "Queue another change" : "Queue this comment offline",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.offline.push({ id: newId("off"), at: now(), kind: "comment", payload: JSON.stringify({ body }), appliedAt: null });
          logActivity(nextState, me(next).id, "offline", "queued a comment");
        },
      },
      note: "Queued edits stay in the project and are applied by Reconcile Changes (S1645).",
    };
  },

  /* S1645 — reconcile queued changes. */
  S1645: (ctx, project) => {
    const state = ensureCollab(project);
    const pending = state.offline.filter((change) => change.appliedAt === null);
    if (!pending.length) return { summary: "No queued changes to reconcile." };
    return {
      summary: `${pending.length} queued change(s) will be applied and marked synced.`,
      details: pending.slice(0, 8).map((change) => ({ label: change.kind, value: new Date(change.at).toLocaleTimeString() })),
      apply: {
        label: `Apply ${pending.length} change(s)`,
        run: (next) => {
          const nextState = ensureCollab(next);
          let applied = 0;
          for (const change of nextState.offline) {
            if (change.appliedAt !== null) continue;
            try {
              const payload = JSON.parse(change.payload) as { body?: string; shotId?: string; time?: number };
              if (change.kind === "comment" && payload.body) {
                nextState.comments.unshift({
                  id: newId("cmt"),
                  authorId: me(next).id,
                  at: now(),
                  time: payload.time ?? 0,
                  sceneId: null,
                  shotId: payload.shotId ?? null,
                  body: payload.body,
                  resolvedAt: null,
                  resolvedBy: null,
                  replies: [],
                });
              }
              change.appliedAt = now();
              applied += 1;
            } catch {
              change.appliedAt = now();
            }
          }
          logActivity(nextState, me(next).id, "reconcile", `${applied} change(s) synced`);
        },
      },
    };
  },

  /* S1646 — milestones. */
  S1646: (ctx, project, opts) => {
    const block = denied(project, "manage");
    if (block) return block;
    const state = ensureCollab(project);
    const [title = "", dateText = ""] = parsePipe(opts.text, []);
    if (!title) {
      const rows = state.milestones.map((milestone) => {
        const scenes = ctx.scenes.filter((scene) => milestone.sceneIds.includes(scene.id));
        const complete = scenes.filter((scene) => scene.shots.length > 0 && scene.shots.every((shot) => shot.status === "complete")).length;
        return { label: milestone.title, value: `${complete}/${scenes.length} scene(s) · ${milestone.doneAt ? "done" : new Date(milestone.targetAt).toLocaleDateString()}` };
      });
      return { summary: rows.length ? `${rows.length} milestone(s).` : "No milestones yet.", details: rows };
    }
    const target = dateText ? Date.parse(dateText) : Number.NaN;
    if (!Number.isFinite(target)) return { summary: "Give a date, e.g. \"Rough cut|2026-12-01\"." };
    return {
      summary: `Milestone "${title}" on ${new Date(target).toLocaleDateString()} covering ${ctx.scenes.length} scene(s).`,
      apply: {
        label: "Add milestone",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.milestones.push({ id: newId("ms"), title, targetAt: target, doneAt: null, sceneIds: next.scenes.map((scene) => scene.id) });
          logActivity(nextState, me(next).id, "milestone", title);
        },
      },
    };
  },

  /* S1647 — shared review playback. */
  S1647: async (ctx, project) => {
    const block = denied(project, "comment");
    if (block) return block;
    const probe = await probePeers();
    const cursor = ctx.collab.cursor;
    return {
      summary: cursor ? `Review cursor shared at ${cursor.time.toFixed(2)}s with ${probe.peers.length} peer(s).` : `No shared cursor yet; ${probe.peers.length} peer(s) online.`,
      details: [
        { label: "Peers", value: `${probe.peers.length} tab(s) on this device` },
        { label: "Cursor", value: cursor ? `${cursor.time.toFixed(2)}s` : "not set" },
      ],
      apply: {
        label: "Start shared review",
        run: (next) => {
          const shot = ctx.shots[0];
          const state = ensureCollab(next);
          state.cursor = { sceneId: shot?.sceneId ?? null, shotId: shot?.id ?? null, time: shot?.start ?? 0, at: now(), by: me(next).id };
          logActivity(state, me(next).id, "review", "Started shared playback");
          announceCursor(next, state.cursor.sceneId, state.cursor.shotId, state.cursor.time);
        },
      },
      note: "Playback state is shared with tabs on this device; remote guests need the collaboration backend.",
    };
  },

  /* S1648 — cross-project asset dependencies. */
  S1648: (ctx, project) => {
    const others = getAllAnimProjects().filter((meta) => meta.id !== project.meta.id);
    const mine = new Set(ctx.assets.map((asset) => asset.id));
    const names = new Map(ctx.assets.map((asset) => [asset.id, asset.name]));
    const rows: Array<{ label: string; value: string }> = [];
    for (const meta of others) {
      const other = getAnimProject(meta.id);
      if (!other) continue;
      const shared = (other.assets ?? []).filter((asset) => mine.has(asset.id));
      if (shared.length) rows.push({ label: other.meta.name, value: `${shared.length} shared asset(s)` });
    }
    return {
      summary: others.length ? `${rows.length} of ${others.length} other project(s) share assets with this one.` : "There are no other projects to compare against.",
      details: rows.length ? rows : [{ label: "Assets", value: `${[...names.values()].slice(0, 6).join(", ") || "none"}` }],
      note: "Scanned from the projects stored in this browser.",
    };
  },

  /* S1649 — collaboration health. */
  S1649: (ctx, project) => {
    const state = ensureCollab(project);
    const locks = activeLocks(state);
    const openComments = state.comments.filter((comment) => !comment.resolvedAt).length;
    const backup = state.meta["lastBackup"];
    const ageHours = backup ? (now() - Date.parse(backup.replace(/(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z/, "$1-$2-$3T$4:$5:$6.$7Z"))) / 3_600_000 : Number.POSITIVE_INFINITY;
    const issues = [
      ...(state.members.length < 2 ? ["Only one member: collaboration is not exercised yet."] : []),
      ...(locks.length ? [`${locks.length} active lock(s).`] : []),
      ...(openComments > 10 ? [`${openComments} open comments.`] : []),
      ...(Number.isFinite(ageHours) && ageHours > 48 ? ["Last backup is older than 48 hours."] : []),
    ];
    return {
      summary: `${issues.length ? `${issues.length} health note(s)` : "Collaboration health looks clean"} · ${state.members.length} member(s), ${state.versions.length} version(s), ${openComments} open comment(s).`,
      details: [
        { label: "Members", value: String(state.members.length) },
        { label: "Versions", value: String(state.versions.length) },
        { label: "Locks", value: String(locks.length) },
        { label: "Last backup", value: backup ?? "never" },
      ],
      note: issues.length ? issues.join(" ") : "Checks read live project data.",
    };
  },

  /* S1650 — collaboration dashboard. */
  S1650: (ctx, project) => {
    const state = ensureCollab(project);
    const pending = state.offline.filter((change) => change.appliedAt === null).length;
    const summary = {
      members: state.members.length,
      comments: state.comments.length,
      openComments: state.comments.filter((comment) => !comment.resolvedAt).length,
      versions: state.versions.length,
      branches: state.branches.length,
      locks: activeLocks(state).length,
      assignments: state.assignments.length,
      milestones: state.milestones.length,
      pendingOffline: pending,
    };
    const zip = buildZip([
      {
        name: "collaboration.json",
        data: new TextEncoder().encode(JSON.stringify({ project: project.meta.name, summary, members: state.members, comments: state.comments, versions: state.versions.map((version) => ({ label: version.label, at: version.at })), activity: state.activity.slice(0, 100) }, null, 2)),
      },
    ]);
    return {
      summary: `${summary.members} member(s) · ${summary.openComments} open comment(s) · ${summary.versions} version(s) · ${summary.assignments} assignment(s).`,
      details: Object.entries(summary).map(([key, value]) => ({ label: key, value: String(value) })),
      file: { name: `${slug(ctx.projectName)}-collaboration.zip`, mime: "application/zip", body: new Blob([zip as unknown as BlobPart], { type: "application/zip" }) },
    };
  },
};

function memberNameFor(project: AnimProject, id: string): string {
  return ensureCollab(project).members.find((member) => member.id === id)?.name ?? id;
}
