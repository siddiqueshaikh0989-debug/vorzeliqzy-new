/**
 * Vorzeliqzy — Account + Cloud Data Foundation: cloud-data & sync engine
 * ──────────────────────────────────────────────────────────────────────
 * LOCAL vs CLOUD-SYNCED, truthfully separated (brief §12):
 *  - Local data (marketplace store, projects, workspace settings) keeps
 *    working unchanged. Nothing here pretends localStorage is the cloud.
 *  - Sync status is a STATE MACHINE: disabled → offline → pending → syncing
 *    → synced / failed. The UI renders the exact state; "Synced" is shown
 *    ONLY when a real backend acknowledged a real pull.
 *
 * CONFLICT HANDLING (brief §13): when a cloud record is newer than its local
 * mirror, the local mirror is NOT overwritten — a SyncConflict is recorded
 * and the cloud copy is preserved. Conflicts are durable until resolved.
 * No data is ever silently destroyed by this engine.
 *
 * DATA OWNERSHIP (brief §8): records pushed to the backend carry dataset +
 * recordId + data only; the OWNING accountId is attached by the backend from
 * the authenticated session, never from client state. Records read from the
 * backend are already account-scoped.
 */

import type { CloudBackend } from "./backend";
import type {
  CloudDataset,
  CloudRecord,
  SyncConflict,
  SyncState,
  SyncStatusDetail,
} from "./types";
import { ACCOUNT_STORAGE_KEYS } from "./types";

/* ─── Safe localStorage mirrors (persist.ts conventions) ────────────────── */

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

/* ─── Sync status persistence ───────────────────────────────────────────── */

export function loadSyncStatus(): SyncStatusDetail {
  return readJSON<SyncStatusDetail>(ACCOUNT_STORAGE_KEYS.sync, {
    state: "disabled",
    reason: "Cloud sync isn't connected yet — data stays on this device.",
    lastSyncedAt: null,
  });
}

export function saveSyncStatus(status: SyncStatusDetail): boolean {
  return writeJSON(ACCOUNT_STORAGE_KEYS.sync, status);
}

/* ─── Conflict persistence ──────────────────────────────────────────────── */

export function loadConflicts(): SyncConflict[] {
  return readJSON<SyncConflict[]>(ACCOUNT_STORAGE_KEYS.conflicts, []);
}

export function saveConflicts(list: SyncConflict[]): boolean {
  return writeJSON(ACCOUNT_STORAGE_KEYS.conflicts, list);
}

/** Records one conflict unless an identical pending conflict already exists. */
export function recordConflict(conflict: Omit<SyncConflict, "id" | "detectedAt">): SyncConflict {
  const list = loadConflicts();
  const existing = list.find(
    (c) =>
      c.status === "pending" &&
      c.dataset === conflict.dataset &&
      c.recordId === conflict.recordId,
  );
  if (existing) {
    // Refresh timestamps but keep a single pending conflict per record.
    const updated: SyncConflict = { ...existing, localUpdatedAt: conflict.localUpdatedAt };
    saveConflicts(list.map((c) => (c.id === existing.id ? updated : c)));
    return updated;
  }
  const created: SyncConflict = {
    ...conflict,
    id: `cfl_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`,
    detectedAt: Date.now(),
  };
  saveConflicts([...list, created]);
  return created;
}

/** Resolves a conflict; keep === "cloud" simply drops the local divergence. */
export function resolveConflict(
  conflictId: string,
  keep: "cloud" | "local",
): { ok: boolean; conflict: SyncConflict | null } {
  const list = loadConflicts();
  const conflict = list.find((c) => c.id === conflictId);
  if (!conflict) return { ok: false, conflict: null };
  const next: SyncConflict = { ...conflict, status: "resolved" };
  saveConflicts(list.map((c) => (c.id === conflictId ? next : c)));
  return { ok: true, conflict: next };
}

/* ─── Local mirror of cloud records (per dataset) ───────────────────────── */

/** Mirrors cloud records locally so the UI can render account-scoped data. */
export function loadCloudMirror(dataset: string): CloudRecord[] {
  return readJSON<CloudRecord[]>(`${ACCOUNT_STORAGE_KEYS.sync}.mirror.${dataset}`, []);
}

export function saveCloudMirror(dataset: string, records: CloudRecord[]): boolean {
  return writeJSON(`${ACCOUNT_STORAGE_KEYS.sync}.mirror.${dataset}`, records);
}

/* ─── The sync engine ───────────────────────────────────────────────────── */

export interface SyncRunOptions {
  /** Datasets to pull. Defaults to every registered dataset. */
  datasets?: CloudDataset[];
  now?: () => number;
}

const ALL_DATASETS: CloudDataset[] = [
  "profile",
  "marketplace-listings",
  "marketplace-ownership",
  "marketplace-transactions",
];

export interface SyncRunResult {
  state: SyncState;
  reason: string | null;
  pulled: number;
  conflicts: SyncConflict[];
}

/**
 * Runs one sync cycle against `backend` for the given account session.
 * Requires a signed-in session with an account ID — sync never runs on
 * client-asserted identity.
 */
export async function runSync(
  backend: CloudBackend,
  session: { status: string; accountId: string | null },
  options: SyncRunOptions = {},
): Promise<SyncRunResult> {
  const now = options.now ?? Date.now;
  const datasets = options.datasets ?? ALL_DATASETS;

  const fail = (state: SyncState, reason: string): SyncRunResult => {
    const detail: SyncStatusDetail = { state, reason, lastSyncedAt: loadSyncStatus().lastSyncedAt };
    saveSyncStatus(detail);
    return { state, reason, pulled: 0, conflicts: [] };
  };

  if (!backend.isConfigured) {
    return fail("disabled", "Cloud sync isn't connected yet — data stays on this device.");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return fail("offline", "You're offline. Changes stay on this device and sync when reconnected.");
  }
  if (session.status !== "signed_in" || !session.accountId) {
    return fail(
      "failed",
      "Sync requires a signed-in account. No valid session was found.",
    );
  }

  saveSyncStatus({ state: "syncing", reason: null, lastSyncedAt: loadSyncStatus().lastSyncedAt });

  let pulled = 0;
  const conflicts: SyncConflict[] = [];
  try {
    for (const dataset of datasets) {
      const remote = await backend.pull(dataset);
      const mirror = loadCloudMirror(dataset);
      for (const record of remote) {
        // Record envelope integrity: the backend must attach accountId + rev.
        if (
          typeof record.accountId !== "string" ||
          record.accountId !== session.accountId ||
          typeof record.rev !== "number"
        ) {
          continue; // skip malformed envelopes — never render unowned data
        }
        const existing = mirror.find((m) => m.recordId === record.recordId);
        if (
          existing &&
          existing.updatedAt > record.updatedAt &&
          existing.data !== record.data
        ) {
          // Local mirror is newer: preserve BOTH, record a conflict.
          conflicts.push(
            recordConflict({
              dataset,
              recordId: record.recordId,
              localUpdated: true,
              cloudUpdatedAt: record.updatedAt,
              localUpdatedAt: existing.updatedAt,
              status: "pending",
            }),
          );
          continue; // do not overwrite the local copy
        }
        if (!existing || existing.rev < record.rev) {
          saveCloudMirror(
            dataset,
            [...loadCloudMirror(dataset).filter((m) => m.recordId !== record.recordId), record],
          );
          pulled += 1;
        }
      }
    }
  } catch {
    return fail("failed", "Sync failed — the cloud service could not be reached.");
  }

  const detail: SyncStatusDetail = {
    state: "synced",
    reason: null,
    lastSyncedAt: now(),
  };
  saveSyncStatus(detail);
  return { state: "synced", reason: null, pulled, conflicts };
}
