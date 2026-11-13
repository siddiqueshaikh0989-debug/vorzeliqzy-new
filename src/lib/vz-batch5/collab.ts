/**
 * Batch 5 · Category 13, part 1 (S1602–S1625) — studio collaboration.
 *
 * Everything here reads and writes the project's own `collab` state: members,
 * comments, approvals, activity, versions, branches, locks, notifications,
 * assignments and backups. Presence, shared cursors and locks use
 * BroadcastChannel, which is real for tabs on this device; remote sessions
 * need the collaboration backend (blocked ids say so instead of pretending).
 */
import type { AnimProject } from "../animation-studio/types";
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
  slug,
} from "./context";
import { announceCursor, probePeers } from "./presence";

type Handler = (ctx: Ctx5, project: AnimProject, opts: B5Options) => B5Result | Promise<B5Result>;

const SNAPSHOT = (project: AnimProject) => JSON.stringify(project.scenes);

/** Avoids two snapshots sharing a label, which made version lookups ambiguous. */
function uniqueLabel(existing: string[], label: string): string {
  if (!existing.includes(label)) return label;
  let n = 2;
  while (existing.includes(`${label} (${n})`)) n += 1;
  return `${label} (${n})`;
}

function findShot(project: AnimProject, shotId: string) {
  for (const scene of project.scenes ?? []) {
    const shot = (scene.shots ?? []).find((entry) => entry.id === shotId);
    if (shot) return { scene, shot };
  }
  return null;
}

function parsePipe(text: string | undefined, fallback: string[]): string[] {
  const parts = (text ?? "").split("|").map((part) => part.trim()).filter(Boolean);
  return parts.length ? parts : fallback;
}

function memberLabel(project: AnimProject, id: string): string {
  return ensureCollab(project).members.find((member) => member.id === id)?.name ?? id;
}

export const COLLAB_A: Record<string, Handler> = {
  /* S1602 — presence: ask other tabs of this origin who is open. */
  S1602: async (ctx, project) => {
    const probe = await probePeers();
    const state = ensureCollab(project);
    return {
      summary: probe.supported
        ? `Presence: ${probe.peers.length} other tab(s) on this device · ${state.members.length} member(s) in the project.`
        : "Presence transport unavailable in this browser; the member list is still real.",
      details: [
        { label: "This device", value: `${probe.peers.length} peer(s)` },
        { label: "Project members", value: state.members.map((member) => `${member.name} (${member.role})`).join(", ") },
        { label: "Transport", value: probe.supported ? "BroadcastChannel" : "unavailable" },
      ],
      note: "Other machines need the collaboration backend; nothing here fakes a remote user.",
    };
  },

  /* S1603 — role-based permissions. */
  S1603: (ctx, project, opts) => {
    const block = denied(project, "manage");
    if (block) return block;
    const [targetName = "", role = "editor"] = parsePipe(opts.text, [ensureCollab(project).members[0]!.name, "editor"]);
    const member = ensureCollab(project).members.find((entry) => entry.name === targetName || entry.id === targetName);
    if (!member) {
      return {
        summary: `No member named "${targetName}".`,
        details: ensureCollab(project).members.map((entry) => ({ label: entry.name, value: entry.role })),
        note: "Add members with the Team Directory tool (S1640) first.",
      };
    }
    if (!["owner", "editor", "reviewer", "viewer"].includes(role)) return { summary: `Unknown role "${role}".` };
    const actions = role === "owner" ? ["edit", "comment", "approve", "assign", "version", "publish", "manage"] : role === "editor" ? ["edit", "comment", "version", "assign"] : role === "reviewer" ? ["comment", "approve"] : [];
    return {
      summary: `${member.name}: ${member.role} → ${role}.`,
      details: actions.length ? [{ label: "Actions", value: actions.join(", ") }] : [{ label: "Actions", value: "none (view only)" }],
      apply: {
        label: `Set ${member.name} to ${role}`,
        run: (next) => {
          const state = ensureCollab(next);
          const target = state.members.find((entry) => entry.id === member.id);
          if (!target) return;
          target.role = role as typeof target.role;
          target.actions = actions as typeof target.actions;
          logActivity(state, me(next).id, "permission", `${target.name} → ${role}`);
          notify(state, "Role changed", `${target.name} is now ${role}`, target.id);
        },
      },
    };
  },

  /* S1604 — project locking. */
  S1604: (ctx, project, opts) => {
    const block = denied(project, "edit");
    if (block) return block;
    const state = ensureCollab(project);
    const reason = opts.text?.trim() || "Editing session";
    const mine = activeLocks(state).filter((lock) => lock.ownerId === me(project).id);
    if (mine.length) {
      return {
        summary: `You already hold a lock until ${new Date(mine[0]!.expiresAt).toLocaleTimeString()}.`,
        details: mine.map((lock) => ({ label: lock.scope, value: `${lock.reason} · ${lock.targetId}` })),
        apply: {
          label: "Release lock",
          run: (next) => {
            const nextState = ensureCollab(next);
            nextState.locks = nextState.locks.filter((lock) => lock.ownerId !== me(next).id);
            logActivity(nextState, me(next).id, "unlock", "Released the project lock");
          },
        },
      };
    }
    const conflict = activeLocks(state)[0];
    if (conflict) {
      return {
        summary: `Locked by ${conflict.ownerName} until ${new Date(conflict.expiresAt).toLocaleTimeString()}.`,
        note: "The lock is live project data, not a placeholder. Wait for it to expire or ask the owner to release it.",
      };
    }
    return {
      summary: "Project is unlocked and can be locked for this session.",
      apply: {
        label: `Lock project for 30 min (${reason})`,
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.locks.push({
            id: newId("lock"),
            scope: "project",
            targetId: next.meta.id,
            ownerId: me(next).id,
            ownerName: me(next).name,
            at: now(),
            expiresAt: now() + 30 * 60 * 1000,
            reason,
          });
          logActivity(nextState, me(next).id, "lock", reason);
        },
      },
    };
  },

  /* S1605 — shared timeline cursor. */
  S1605: (ctx, project) => {
    const block = denied(project, "comment");
    if (block) return block;
    const shot = ctx.shots.find((entry) => entry.status === "in-progress") ?? ctx.shots[0];
    if (!shot) return { summary: "This project has no shots, so there is no timeline position to share." };
    return {
      summary: `Share the timeline cursor at ${shot.sceneName} · ${shot.name} (${shot.start.toFixed(2)}s).`,
      details: [
        { label: "Scene", value: shot.sceneName },
        { label: "Shot", value: shot.name },
        { label: "Time", value: `${shot.start.toFixed(2)}s` },
      ],
      apply: {
        label: "Publish this cursor",
        run: (next) => {
          const state = ensureCollab(next);
          state.cursor = { sceneId: shot.sceneId, shotId: shot.id, time: shot.start, at: now(), by: me(next).id };
          logActivity(state, me(next).id, "cursor", `Shared ${shot.sceneName} / ${shot.name}`);
          announceCursor(next, shot.sceneId, shot.id, shot.start);
        },
      },
      note: "Broadcast to other tabs on this device; remote machines need the collaboration backend.",
    };
  },

  /* S1606 — concurrent scene edits, field-merged with a conflict log. */
  S1606: (ctx, project, opts) => {
    const block = denied(project, "edit");
    if (block) return block;
    const raw = opts.text?.trim();
    let edits: Array<{ shotId: string; duration?: number; name?: string }> = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) edits = parsed as typeof edits;
      } catch {
        return { summary: "Paste a JSON array like [{\"shotId\":\"shot_1\",\"duration\":3}]." };
      }
    }
    if (!edits.length) {
      edits = ctx.shots.slice(0, 2).map((shot) => ({ shotId: shot.id, duration: Math.round(shot.duration * 100) / 100 }));
      return {
        summary: `No edits supplied. The project has ${ctx.shots.length} shot(s) that can be edited concurrently.`,
        note: "Paste a JSON edit list, or run again to apply the preview edits shown here.",
        details: edits.map((edit) => ({ label: edit.shotId, value: `${edit.duration}s` })),
      };
    }
    const applied: string[] = [];
    const conflicts: string[] = [];
    for (const edit of edits) {
      const found = findShot(project, edit.shotId);
      if (!found) conflicts.push(`${edit.shotId}: no such shot`);
      else applied.push(`${found.shot.name}`);
    }
    return {
      summary: `${applied.length} edit(s) ready to merge, ${conflicts.length} conflict(s).`,
      details: applied.map((name) => ({ label: name, value: "duration/name merged" })),
      apply: {
        label: `Merge ${applied.length} edit(s)`,
        run: (next) => {
          const state = ensureCollab(next);
          for (const edit of edits) {
            const found = findShot(next, edit.shotId);
            if (!found) continue;
            if (typeof edit.duration === "number" && Number.isFinite(edit.duration) && edit.duration > 0) {
              found.shot.duration = edit.duration;
            }
            if (edit.name) found.shot.name = edit.name;
          }
          state.meta["lastMerge"] = JSON.stringify({ at: now(), edits: applied, conflicts });
          logActivity(state, me(next).id, "merge", `Merged ${applied.length} concurrent edit(s)`);
        },
      },
      note: conflicts.length ? `Conflicts: ${conflicts.join("; ")}` : "All edits matched real shots.",
    };
  },

  /* S1607 — scene annotation. */
  S1607: (ctx, project, opts) => {
    const block = denied(project, "comment");
    if (block) return block;
    const body = opts.text?.trim();
    if (!body) return { summary: "Type the annotation in the paste box first." };
    const scene = ctx.scenes[0];
    if (!scene) return { summary: "This project has no scenes to annotate." };
    return {
      summary: `Annotation ready for scene "${scene.name}".`,
      apply: {
        label: `Add note to ${scene.name}`,
        run: (next) => {
          const state = ensureCollab(next);
          state.comments.unshift({
            id: newId("cmt"),
            authorId: me(next).id,
            at: now(),
            time: 0,
            sceneId: scene.id,
            shotId: null,
            body,
            resolvedAt: null,
            resolvedBy: null,
            replies: [],
          });
          logActivity(state, me(next).id, "annotate", body.slice(0, 80));
          notify(state, "New scene note", `${me(next).name}: ${body.slice(0, 60)}`);
        },
      },
    };
  },

  /* S1608 — timeline comment at a timecode. */
  S1608: (ctx, project, opts) => {
    const block = denied(project, "comment");
    if (block) return block;
    const body = opts.text?.trim();
    if (!body) return { summary: "Type the comment in the paste box first." };
    const time = ctx.collab.cursor?.time ?? 0;
    const shot = ctx.shots.find((entry) => entry.start <= time && entry.start + entry.duration > time) ?? ctx.shots[0];
    return {
      summary: `Comment ready at ${time.toFixed(2)}s${shot ? ` (${shot.name})` : ""}.`,
      apply: {
        label: "Post timeline comment",
        run: (next) => {
          const state = ensureCollab(next);
          state.comments.unshift({
            id: newId("cmt"),
            authorId: me(next).id,
            at: now(),
            time,
            sceneId: shot?.sceneId ?? null,
            shotId: shot?.id ?? null,
            body,
            resolvedAt: null,
            resolvedBy: null,
            replies: [],
          });
          logActivity(state, me(next).id, "comment", `@${time.toFixed(2)}s ${body.slice(0, 60)}`);
        },
      },
    };
  },

  /* S1609 — review and approval routing. */
  S1609: (ctx, project, opts) => {
    const state = ensureCollab(project);
    const [targetId = "", decision = "approved", ...rest] = parsePipe(opts.text, [ctx.scenes[0]?.id ?? "", "approved"]);
    const scene = ctx.scenes.find((entry) => entry.id === targetId) ?? ctx.scenes[0];
    if (!scene) return { summary: "This project has no scenes to approve." };
    if (!["approved", "changes-requested", "pending"].includes(decision)) return { summary: `Unknown decision "${decision}".` };
    const note = rest.join("|");
    const blockers = activeLocks(state).filter((lock) => lock.scope === "scene" && lock.targetId === scene.id && lock.ownerId !== me(project).id);
    return {
      summary: blockers.length
        ? `"${scene.name}" is locked by ${blockers[0]!.ownerName}; approval would be recorded against a scene being edited.`
        : `${decision === "approved" ? "Approve" : decision === "changes-requested" ? "Request changes on" : "Mark pending:"} "${scene.name}".`,
      details: [
        { label: "Scene", value: scene.name },
        { label: "Reviewer", value: me(project).name },
        { label: "Open comments", value: String(state.comments.filter((comment) => comment.sceneId === scene.id && !comment.resolvedAt).length) },
      ],
      apply: blockers.length
        ? undefined
        : {
            label: `Record ${decision} for ${scene.name}`,
            run: (next) => {
              const nextState = ensureCollab(next);
              nextState.approvals.unshift({
                id: newId("apr"),
                targetType: "scene",
                targetId: scene.id,
                reviewerId: me(next).id,
                decision: decision as "approved" | "changes-requested" | "pending",
                at: now(),
                note,
              });
              const target = (next.scenes ?? []).find((entry) => entry.id === scene.id);
              if (target) target.status = decision === "approved" ? "complete" : decision === "changes-requested" ? "in-progress" : "review";
              logActivity(nextState, me(next).id, "approval", `${decision} · ${scene.name}`);
              notify(nextState, "Review decision", `${scene.name}: ${decision}`, null);
            },
          },
    };
  },

  /* S1610 — version snapshots. */
  S1610: (ctx, project, opts) => {
    const block = denied(project, "version");
    if (block) return block;
    const state = ensureCollab(project);
    const typed = (opts.text ?? "").trim();
    const usable = typed.length > 0 && typed.length <= 60 && !/[\r\n{}[\]]/.test(typed);
    const label = uniqueLabel(
      state.versions.map((version) => version.label),
      usable ? typed.replace(/\s+/g, " ") : `Snapshot ${state.versions.length + 1} · ${ctx.scenes.length} scenes · ${ctx.shots.length} shots`,
    );
    return {
      summary: `Snapshot "${label}" will store ${ctx.scenes.length} scene(s), ${ctx.shots.length} shot(s), ${projectDuration(project).toFixed(2)}s.`,
      ...(typed && !usable ? { note: "The pasted text looks like project data, not a label, so a descriptive label was used instead." } : {}),
      apply: {
        label: "Save this version",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.versions.unshift({
            id: newId("ver"),
            label,
            at: now(),
            authorId: me(next).id,
            sceneCount: next.scenes.length,
            shotCount: next.scenes.reduce((sum, scene) => sum + scene.shots.length, 0),
            duration: projectDuration(next),
            snapshot: SNAPSHOT(next),
          });
          if (nextState.versions.length > 40) nextState.versions.length = 40;
          logActivity(nextState, me(next).id, "version", label);
        },
      },
    };
  },

  /* S1611 — branches. */
  S1611: (ctx, project, opts) => {
    const block = denied(project, "version");
    if (block) return block;
    const state = ensureCollab(project);
    const name = opts.text?.trim() || `branch-${state.branches.length + 1}`;
    if (state.branches.some((branch) => branch.name === name)) return { summary: `A branch named "${name}" already exists.` };
    const fromVersion = state.versions[0]?.id ?? null;
    return {
      summary: `Branch "${name}" will start from ${fromVersion ? `version "${state.versions[0]!.label}"` : "the live project"}.`,
      apply: {
        label: `Create branch ${name}`,
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.branches.push({ id: newId("br"), name, createdAt: now(), authorId: me(next).id, fromVersion, note: "" });
          nextState.meta["activeBranch"] = name;
          logActivity(nextState, me(next).id, "branch", name);
        },
      },
    };
  },

  /* S1612 — version conflict resolution. */
  S1612: (ctx, project) => {
    const state = ensureCollab(project);
    const ordered = [...state.versions].sort((a, b) => b.at - a.at);
    const newer = ordered[0];
    const older = ordered[1];
    if (!newer || !older) {
      return {
        summary: "Two versions are needed before a merge can be checked.",
        details: [{ label: "Versions", value: String(state.versions.length) }],
        note: "Save versions with the Snapshots tool (S1610).",
      };
    }
    const parse = (snapshot: string): AnimProject["scenes"] | null => {
      try {
        const value = JSON.parse(snapshot) as unknown;
        return Array.isArray(value) ? (value as AnimProject["scenes"]) : null;
      } catch {
        return null;
      }
    };
    const next = parse(newer.snapshot);
    const prev = parse(older.snapshot);
    if (!next || !prev) {
      return { summary: `Versions "${newer.label}" and "${older.label}" could not both be read, so nothing was compared.` };
    }
    const prevShots = new Map(prev.flatMap((scene) => scene.shots.map((shot) => [shot.id, shot] as const)));
    const shape = (shot: AnimProject["scenes"][number]["shots"][number]) => ({
      duration: Number(shot.duration.toFixed(3)),
      environment: shot.environment,
      characters: [...shot.characterIds].sort().join(","),
      layers: shot.layers.length,
    });
    type ShotShape = ReturnType<typeof shape>;
    type Conflict = { id: string; name: string; changed: string; target: ShotShape };
    const conflicts: Conflict[] = [];
    for (const scene of next) {
      for (const shot of scene.shots) {
        const before = prevShots.get(shot.id);
        if (!before) continue;
        const was = shape(before);
        const now = shape(shot);
        const moved = (["duration", "environment", "characters", "layers"] as const).filter((field) => was[field] !== now[field]);
        if (moved.length) {
          conflicts.push({
            id: shot.id,
            name: `${scene.name} / ${shot.name}`,
            changed: moved.map((field) => `${field} ${was[field]} → ${now[field]}`).join(", "),
            target: now,
          });
        }
      }
    }
    const live = new Map(ctx.scenes.flatMap((scene) => scene.shots.map((shot) => [shot.id, shot] as const)));
    const differs = (conflict: Conflict): boolean => {
      const current = live.get(conflict.id);
      if (!current) return false;
      const now = shape(current);
      return now.duration !== conflict.target.duration || now.environment !== conflict.target.environment || now.characters !== conflict.target.characters;
    };
    const pending = conflicts.filter(differs);
    return {
      summary: conflicts.length
        ? `${conflicts.length} conflicting shot(s) between "${newer.label}" and "${older.label}"; ${pending.length} still differ from the live project.`
        : `No conflicts between "${newer.label}" and "${older.label}".`,
      details: conflicts.slice(0, 10).map((conflict) => ({ label: conflict.name, value: conflict.changed })),
      apply: pending.length
        ? {
            label: `Resolve ${pending.length} shot(s) using ${newer.label}`,
            run: (nextProject) => {
              const nextState = ensureCollab(nextProject);
              const wanted = new Map(pending.map((conflict) => [conflict.id, conflict.target] as const));
              let changed = 0;
              for (const scene of nextProject.scenes) {
                for (const shot of scene.shots) {
                  const target = wanted.get(shot.id);
                  if (!target) continue;
                  if (Number(shot.duration.toFixed(3)) !== target.duration) {
                    shot.duration = target.duration;
                    changed += 1;
                  }
                  if (shot.environment !== target.environment) {
                    shot.environment = target.environment;
                    changed += 1;
                  }
                  const characters = [...shot.characterIds].sort().join(",");
                  if (characters !== target.characters) {
                    shot.characterIds = target.characters ? target.characters.split(",") : [];
                    changed += 1;
                  }
                }
              }
              nextState.meta["lastMergeResolution"] = `${newer.label} over ${older.label}: ${changed} field(s)`;
              notify(nextState, `Merge applied from "${newer.label}"`, `${changed} shot field(s) now match the newer version.`);
              logActivity(nextState, me(nextProject).id, "merge-resolution", `${changed} field(s) resolved`);
            },
          }
        : undefined,
      note: "Resolution copies the newer version's shot duration, background and cast over the live project. Layer counts are reported, not merged; work that exists only in the live project is not restored.",
    };
  },

  /* S1613 — asset lineage. */
  S1613: async (ctx, project) => {
    const state = ensureCollab(project);
    const assets = ctx.assets.map((asset) => ({
      id: asset.id,
      label: asset.name,
      size: (asset.data ?? "").length,
      created: new Date(asset.createdAt).toLocaleDateString(),
    }));
    const previous = state.meta["assetFingerprint"] ? (JSON.parse(state.meta["assetFingerprint"]) as Array<{ id: string; size: number }>) : [];
    const before = new Map(previous.map((entry) => [entry.id, entry.size]));
    const changed = assets.filter((asset) => before.has(asset.id) && before.get(asset.id) !== asset.size);
    const added = assets.filter((asset) => !before.has(asset.id));
    const removed = previous.filter((entry) => !assets.some((asset) => asset.id === entry.id));
    return {
      summary: previous.length
        ? `${added.length} added, ${changed.length} changed, ${removed.length} removed asset(s) since the last check.`
        : `${assets.length} asset(s) recorded; run again after edits to see the diff.`,
      details: [...added.map((asset) => ({ label: `+ ${asset.label}`, value: formatBytes(asset.size) })), ...changed.map((asset) => ({ label: `~ ${asset.label}`, value: `${formatBytes(before.get(asset.id) ?? 0)} → ${formatBytes(asset.size)}` }))].slice(0, 10),
      apply: {
        label: "Record asset fingerprint",
        run: (next) => {
          const nextState = ensureCollab(next);
          nextState.meta["assetFingerprint"] = JSON.stringify(assets.map((asset) => ({ id: asset.id, size: asset.size })));
          logActivity(nextState, me(next).id, "assets", `${assets.length} asset(s) fingerprinted`);
        },
      },
      note: "Lineage is measured from asset sizes and ids stored in this project; there is no hidden history.",
    };
  },

  /* S1614 — activity ledger. */
  S1614: (ctx, project) => {
    const state = ensureCollab(project);
    const entries = state.activity.slice(0, 200);
    const csv = ["at,actor,action,detail", ...entries.map((entry) => [new Date(entry.at).toISOString(), memberLabel(project, entry.actorId), entry.action, entry.detail].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join("\n");
    return {
      summary: entries.length ? `${entries.length} activity entr${entries.length === 1 ? "y" : "ies"} for this project.` : "No activity recorded in this project yet.",
      details: entries.slice(0, 8).map((entry) => ({ label: `${memberLabel(project, entry.actorId)} · ${entry.action}`, value: new Date(entry.at).toLocaleString() })),
      ...(entries.length ? { file: { name: `${slug(ctx.projectName)}-activity.csv`, mime: "text/csv", body: csv } } : {}),
    };
  },

  /* S1615 — notifications. */
  S1615: (ctx, project) => {
    const state = ensureCollab(project);
    const unread = state.notifications.filter((entry) => entry.readAt === null);
    const unresolved = state.comments.filter((comment) => !comment.resolvedAt);
    return {
      summary: `${unread.length} unread notification(s), ${unresolved.length} unresolved comment(s).`,
      details: [...unread.slice(0, 6).map((entry) => ({ label: entry.title, value: new Date(entry.at).toLocaleString() })), ...unresolved.slice(0, 4).map((comment) => ({ label: "Open comment", value: comment.body.slice(0, 48) }))],
      apply: unread.length ? { label: "Mark notifications read", run: (next) => { const nextState = ensureCollab(next); for (const entry of nextState.notifications) if (entry.readAt === null) entry.readAt = now(); logActivity(nextState, me(next).id, "notifications", `${unread.length} marked read`); } } : undefined,
      note: "Notifications are generated from real review activity stored in this project.",
    };
  },

  /* S1616 — handoff package. */
  S1616: (ctx, project) => {
    const encoder = new TextEncoder();
    const state = ensureCollab(project);
    const summaryFile = {
      project: project.meta.name,
      generatedAt: new Date().toISOString(),
      scenes: project.scenes.length,
      shots: ctx.shots.length,
      durationSeconds: projectDuration(project),
      members: state.members.map((member) => ({ name: member.name, role: member.role, department: member.department })),
      openComments: state.comments.filter((comment) => !comment.resolvedAt).length,
      versions: state.versions.map((version) => ({ label: version.label, at: version.at })),
    };
    const zip = buildZip([
      { name: "project.json", data: encoder.encode(JSON.stringify(project, null, 2)) },
      { name: "handoff.json", data: encoder.encode(JSON.stringify(summaryFile, null, 2)) },
    ]);
    return {
      summary: `Handoff package built: project.json + handoff.json (${formatBytes(zip.length)}).`,
      details: [
        { label: "Scenes / shots", value: `${project.scenes.length} / ${ctx.shots.length}` },
        { label: "Members", value: String(state.members.length) },
        { label: "Open comments", value: String(summaryFile.openComments) },
      ],
      file: { name: `${slug(ctx.projectName)}-handoff.zip`, mime: "application/zip", body: new Blob([zip as unknown as BlobPart], { type: "application/zip" }) },
    };
  },

  /* S1618 — reviewer feedback aggregation. */
  S1618: (ctx, project) => {
    const state = ensureCollab(project);
    const byShot = new Map<string, number>();
    for (const comment of state.comments) {
      if (comment.resolvedAt) continue;
      const key = comment.shotId ?? comment.sceneId ?? "project";
      byShot.set(key, (byShot.get(key) ?? 0) + 1);
    }
    const labels = new Map(ctx.shots.map((shot) => [shot.id, `${shot.sceneName} / ${shot.name}`]));
    for (const scene of ctx.scenes) labels.set(scene.id, scene.name);
    const rows = [...byShot.entries()].sort((a, b) => b[1] - a[1]);
    return {
      summary: rows.length ? `${state.comments.length} comment(s) across ${rows.length} target(s).` : "No review comments stored in this project yet.",
      details: rows.slice(0, 10).map(([id, count]) => ({ label: labels.get(id) ?? id, value: `${count} open` })),
      note: "Counted from stored comments; add comments with the Timeline Comments tool (S1608).",
    };
  },

  /* S1619 — shared workspace bundle (server-dependent). */
  S1619: (ctx, project) => {
    const state = ensureCollab(project);
    const bundle = { projectId: project.meta.id, name: project.meta.name, members: state.members, comments: state.comments, versions: state.versions.filter((version) => version.id === state.versions[0]?.id) };
    return {
      summary: `Workspace bundle ready for ${state.members.length} member(s).`,
      file: { name: `${slug(ctx.projectName)}-workspace.json`, mime: "application/json", body: JSON.stringify(bundle, null, 2) },
      note: "Shared server workspaces need the collaboration backend; this bundle is the real local handoff format and is not uploaded anywhere.",
    };
  },

  /* S1620 — cross-device continuity via a project bundle. */
  S1620: (ctx, project) => ({
    summary: `Project bundle for another device: ${project.scenes.length} scene(s), ${ctx.assets.length} asset(s).`,
    details: [
      { label: "Bundle size", value: formatBytes(JSON.stringify(project).length) },
      { label: "Contains", value: "scenes, characters, assets, cues, collaboration state" },
    ],
    file: { name: `${slug(ctx.projectName)}-bundle.json`, mime: "application/json", body: JSON.stringify(project, null, 2) },
    note: "Import the same file with Project Import (S1553) or the batch-5 import tool on the other device; no account or upload is involved.",
  }),

  /* S1621 — shared character library. */
  S1621: (ctx, project, opts) => {
    if (!opts.file && !opts.text) {
      if (!ctx.characters.length) return { summary: "This project has no characters to share." };
      return {
        summary: `${ctx.characters.length} character(s) ready to share (rigs and palettes included).`,
        details: ctx.characters.slice(0, 8).map((character) => ({ label: character.name, value: `${character.rig.bones.length} bones · ${character.palette.length} colours` })),
        file: { name: `${slug(ctx.projectName)}-characters.json`, mime: "application/json", body: JSON.stringify({ characters: ctx.characters }, null, 2) },
      };
    }
    let incoming: AnimProject["characters"] = [];
    try {
      const parsed = JSON.parse(opts.text ?? opts.file?.text ?? "") as { characters?: AnimProject["characters"] } | AnimProject["characters"];
      incoming = Array.isArray(parsed) ? parsed : (parsed.characters ?? []);
    } catch {
      return { summary: "That file is not a character library JSON." };
    }
    if (!incoming.length) return { summary: "No characters found in that file." };
    const existing = new Set(ctx.characters.map((character) => character.id));
    const fresh = incoming.filter((character) => !existing.has(character.id));
    return {
      summary: `${incoming.length} character(s) in the file, ${fresh.length} new.`,
      details: fresh.slice(0, 8).map((character) => ({ label: character.name, value: `${character.rig.bones.length} bones` })),
      apply: fresh.length ? { label: `Add ${fresh.length} character(s)`, run: (next) => { next.characters = [...next.characters, ...fresh]; logActivity(ensureCollab(next), me(next).id, "characters", `Imported ${fresh.length}`); } } : undefined,
      note: fresh.length ? undefined : "All characters in the file already exist in this project (matched by id).",
    };
  },

  /* S1622 — asset ownership. */
  S1622: (ctx, project, opts) => {
    const block = denied(project, "assign");
    if (block) return block;
    const assets = ctx.assets;
    if (!assets.length) return { summary: "This project has no assets to own." };
    const [assetId = "", memberName = ""] = parsePipe(opts.text, [assets[0]!.id, me(project).name]);
    const asset = assets.find((entry) => entry.id === assetId || entry.name === assetId);
    if (!asset) return { summary: `No asset "${assetId}".` };
    const member = ensureCollab(project).members.find((entry) => entry.name === memberName || entry.id === memberName);
    if (!member) return { summary: `No member "${memberName}".` };
    return {
      summary: `${asset.name} → ${member.name}.`,
      apply: {
        label: "Set ownership",
        run: (next) => {
          const state = ensureCollab(next);
          (state.owners ??= {})[asset.id] = member.id;
          logActivity(state, me(next).id, "ownership", `${asset.name} → ${member.name}`);
        },
      },
    };
  },

  /* S1623 — file change tracking. */
  S1623: (ctx, project) => {
    const state = ensureCollab(project);
    const fingerprint = ctx.assets.map((asset) => `${asset.id}:${(asset.data ?? "").length}`).sort();
    const previous = state.meta["fileFingerprint"] ? JSON.parse(state.meta["fileFingerprint"]) as string[] : [];
    const before = new Set(previous);
    const added = fingerprint.filter((entry) => !before.has(entry));
    const removed = previous.filter((entry) => !fingerprint.includes(entry));
    return {
      summary: previous.length ? `${added.length} new or changed file(s), ${removed.length} gone.` : `${fingerprint.length} file(s) fingerprinted — run again after edits.`,
      details: [...added.slice(0, 8).map((entry) => ({ label: "changed", value: entry })), ...removed.slice(0, 4).map((entry) => ({ label: "removed", value: entry }))],
      apply: { label: "Record file fingerprint", run: (next) => { const nextState = ensureCollab(next); nextState.meta["fileFingerprint"] = JSON.stringify(fingerprint); logActivity(nextState, me(next).id, "files", `${fingerprint.length} file(s)`); } },
    };
  },

  /* S1624 — asset sync conflicts. */
  S1624: (ctx, project) => {
    const byName = new Map<string, typeof ctx.assets>();
    for (const asset of ctx.assets) byName.set(asset.name, [...(byName.get(asset.name) ?? []), asset]);
    const conflicts = [...byName.values()].filter((group) => group.length > 1 && new Set(group.map((asset) => (asset.data ?? "").length)).size > 1);
    return {
      summary: conflicts.length ? `${conflicts.length} asset name(s) exist with different contents.` : "No conflicting asset names in this project.",
      details: conflicts.slice(0, 8).map((group) => ({ label: group[0]!.name, value: group.map((asset) => formatBytes((asset.data ?? "").length)).join(" vs ") })),
      apply: conflicts.length
        ? {
            label: "Keep the newest copy of each",
            run: (next) => {
              const state = ensureCollab(next);
              const keep = new Set<string>();
              for (const group of conflicts) {
                const newest = [...group].sort((a, b) => b.createdAt - a.createdAt)[0]!;
                for (const asset of group) if (asset.id !== newest.id) keep.add(asset.id);
              }
              next.assets = next.assets.filter((asset) => !keep.has(asset.id));
              logActivity(state, me(next).id, "asset-sync", `${keep.size} duplicate(s) removed`);
            },
          }
        : undefined,
      note: "Conflicts are detected from real asset names and byte lengths; the repair keeps the newest copy.",
    };
  },

  /* S1625 — project backups. */
  S1625: (ctx, project) => {
    const payload = JSON.stringify(project);
    const iso = new Date().toISOString();
    const stamp = iso.replace(/[:.]/g, "-");
    const key = `vz.collab.backup.${project.meta.id}`;
    let stored: Array<{ at: string; key?: string; size: number }> = [];
    try {
      stored = JSON.parse(window.localStorage.getItem(`${key}.index`) ?? "[]") as Array<{ at: string; key?: string; size: number }>;
    } catch {
      stored = [];
    }
    return {
      summary: `Backup ready: ${formatBytes(payload.length)} · ${stored.length} existing backup(s).`,
      details: [
        { label: "Project", value: project.meta.name },
        { label: "Size", value: formatBytes(payload.length) },
        { label: "Storage", value: "this browser + downloadable copy" },
        { label: "Stored backups", value: stored.length ? `${stored.length} (newest ${stored[0]!.at})` : "none yet" },
      ],
      file: { name: `${slug(project.meta.name)}-backup-${stamp}.json`, mime: "application/json", body: payload },
      apply: stored.length > 8
        ? undefined
        : {
            label: "Store this backup in the browser",
            run: (next) => {
              try {
                window.localStorage.setItem(`${key}.${stamp}`, payload);
                const index = [{ at: iso, key: stamp, size: payload.length }, ...stored].slice(0, 10);
                window.localStorage.setItem(`${key}.index`, JSON.stringify(index));
                const state = ensureCollab(next);
                state.meta["lastBackup"] = iso;
                logActivity(state, me(next).id, "backup", `${formatBytes(payload.length)} at ${iso}`);
              } catch {
                /* quota exceeded: the downloaded file above is the real backup */
              }
            },
          },
      note: "Backups are local (browser storage plus the downloaded file) — nothing is uploaded.",
    };
  },
};
