/**
 * Vorzeliqzy — Account + Cloud Data Foundation: local → account migration
 * ─────────────────────────────────────────────────────────────────────────
 * Moves device-local user data to account-scoped cloud records ONCE a real
 * authenticated session exists. Safety rules (brief §9, §10, §22):
 *
 *  - IDEMPOTENT: record IDs are deterministic (`dataset:localId`), so a
 *    retried or partially-completed migration skips already-migrated records
 *    instead of duplicating them. Duplicate migration protection is verified
 *    by tests.
 *  - NO INVENTED DATA: only records that exist locally are pushed. Purchases,
 *    sales, earnings and transactions are never fabricated.
 *  - NO DUPLICATES: existing cloud records with the same recordId are skipped
 *    when content matches; divergent content is reported as a CONFLICT and
 *    both copies are preserved — the cloud copy is never silently overwritten.
 *  - MARKETPLACE-SAFE (brief §9, §18): listings, ownership, purchase requests
 *    and transaction history are preserved verbatim. The 0.7% platform fee
 *    and all fee math are untouched — this module copies records, never
 *    recomputes money.
 *  - LOCAL DATA IS NEVER DELETED. Migration is additive.
 *
 * The legacy `usr_*` device identity is the MIGRATION KEY linking local
 * records to the destination account; it is not itself an account.
 */

import type { CloudBackend } from "./backend";
import {
  loadListings,
  loadOwnership,
  loadTransactions,
} from "@/lib/marketplace/store";
import type { CloudDataset, CloudRecord, MigrationResult, SyncConflict } from "./types";
import { ACCOUNT_STORAGE_KEYS } from "./types";
import { readDeviceIdentity } from "./identity";
import { recordConflict } from "./sync";

/* ─── Migration state persistence ───────────────────────────────────────── */

export interface StoredMigrationState {
  status: "idle" | "available" | "in_progress" | "complete" | "failed" | "conflict";
  lastRunAt: number | null;
  migrated: Record<string, number>;
  error: string | null;
}

export function loadMigrationState(): StoredMigrationState {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEYS.migration);
    if (raw) return JSON.parse(raw) as StoredMigrationState;
  } catch {
    /* corrupted state → treat as fresh */
  }
  return { status: "idle", lastRunAt: null, migrated: {}, error: null };
}

export function saveMigrationState(state: StoredMigrationState): boolean {
  try {
    window.localStorage.setItem(ACCOUNT_STORAGE_KEYS.migration, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/* ─── Assessment (what could be migrated, before any backend exists) ────── */

export interface MigrationAssessment {
  hasLocalData: boolean;
  datasets: CloudDataset[];
  recordCounts: Record<string, number>;
}

export function assessLocalMigrationData(): MigrationAssessment {
  const identity = readDeviceIdentity();
  const counts: Record<string, number> = {};
  const datasets: CloudDataset[] = [];

  if (identity) {
    counts["profile"] = 1;
    datasets.push("profile");
  }
  const listings = loadListings().filter((l) => identity && l.sellerId === identity.userId);
  if (listings.length > 0) {
    counts["marketplace-listings"] = listings.length;
    datasets.push("marketplace-listings");
  }
  const ownership = loadOwnership().filter((o) => identity && o.userId === identity.userId);
  if (ownership.length > 0) {
    counts["marketplace-ownership"] = ownership.length;
    datasets.push("marketplace-ownership");
  }
  const txns = loadTransactions().filter(
    (t) => identity && (t.buyerId === identity.userId || t.sellerId === identity.userId),
  );
  if (txns.length > 0) {
    counts["marketplace-transactions"] = txns.length;
    datasets.push("marketplace-transactions");
  }

  return { hasLocalData: datasets.length > 0, datasets, recordCounts: counts };
}

/* ─── The migration engine ──────────────────────────────────────────────── */

export interface MigrationRunOptions {
  now?: () => number;
}

function deterministicRecordId(dataset: string, localId: string): string {
  return `${dataset}:${localId}`;
}

/**
 * Runs the local → account migration for a signed-in account.
 * MUST be called only with a verified session (accountId comes from the
 * session, never from client-declared state).
 */
export async function migrateLocalDataToAccount(
  backend: CloudBackend,
  session: { status: string; accountId: string | null },
  options: MigrationRunOptions = {},
): Promise<MigrationResult> {
  const now = options.now ?? Date.now;

  const finish = (result: MigrationResult): MigrationResult => {
    saveMigrationState({
      status: result.status === "complete" ? "complete" : result.status,
      lastRunAt: now(),
      migrated: result.migrated,
      error: result.error,
    });
    return result;
  };

  if (!backend.isConfigured) {
    return finish({
      status: "failed",
      migrated: {},
      skipped: {},
      conflicts: [],
      error: "Cloud accounts aren't connected yet — nothing was migrated and no local data was changed.",
    });
  }
  if (session.status !== "signed_in" || !session.accountId) {
    return finish({
      status: "failed",
      migrated: {},
      skipped: {},
      conflicts: [],
      error: "Sign in first — migration runs only for a verified signed-in account.",
    });
  }

  const assessment = assessLocalMigrationData();
  if (!assessment.hasLocalData) {
    return finish({ status: "complete", migrated: {}, skipped: {}, conflicts: [], error: null });
  }

  saveMigrationState({
    status: "in_progress",
    lastRunAt: loadMigrationState().lastRunAt,
    migrated: {},
    error: null,
  });

  const identity = readDeviceIdentity();
  if (!identity) {
    return finish({ status: "complete", migrated: {}, skipped: {}, conflicts: [], error: null });
  }
  const accountId = session.accountId;

  const migrated: Record<string, number> = {};
  const skipped: Record<string, number> = {};
  const conflicts: SyncConflict[] = [];

  /** Existing cloud records, fetched once per dataset (idempotency check). */
  const cloudIndex = new Map<string, CloudRecord>();
  const loadCloudIndex = async (dataset: CloudDataset): Promise<void> => {
    try {
      const remote = await backend.pull(dataset);
      for (const rec of remote) {
        // Only records owned by THIS account are considered (defense in depth;
        // the backend is the real boundary).
        if (rec.accountId === accountId) cloudIndex.set(rec.recordId, rec);
      }
    } catch {
      /* pull failure → cloud index stays empty; push still guarded by backend */
    }
  };

  // Load what already exists in the cloud BEFORE pushing anything, so a
  // retried/partially-completed migration skips instead of duplicating.
  for (const ds of assessment.datasets) {
    await loadCloudIndex(ds);
  }

  /** Push one record with full idempotency + conflict preservation. */
  const pushRecord = async (
    dataset: CloudDataset,
    localId: string,
    data: unknown,
    updatedAt: number,
  ): Promise<"migrated" | "skipped" | "conflict" | "error"> => {
    const recordId = deterministicRecordId(dataset, localId);
    const existing = cloudIndex.get(recordId);
    if (existing) {
      if (JSON.stringify(existing.data) === JSON.stringify(data)) {
        skipped[dataset] = (skipped[dataset] ?? 0) + 1;
        return "skipped"; // already migrated — no duplicates
      }
      // Divergent content: NEVER silently overwrite the cloud copy.
      conflicts.push(
        recordConflict({
          dataset,
          recordId,
          localUpdated: updatedAt > existing.updatedAt,
          cloudUpdatedAt: existing.updatedAt,
          localUpdatedAt: updatedAt,
          status: "pending",
        }),
      );
      return "conflict";
    }
    const res = await backend.push({ dataset, recordId, data, updatedAt });
    if (!res.ok) return "error";
    cloudIndex.set(recordId, {
      recordId,
      accountId,
      dataset,
      updatedAt,
      rev: 1,
      data,
    });
    migrated[dataset] = (migrated[dataset] ?? 0) + 1;
    return "migrated";
  };

  // 1. Profile (seeded from the legacy identity's seller name)
  if (assessment.datasets.includes("profile")) {
    // Profile data is deterministic (no timestamps inside) so that a retried
    // migration compares equal and skips instead of conflicting.
    const outcome = await pushRecord(
      "profile",
      "main",
      {
        displayName: identity.sellerName,
        bio: null,
        migratedFromDeviceIdentity: identity.userId,
      },
      now(),
    );
    if (outcome === "error") {
      return finish({
        status: "failed",
        migrated,
        skipped,
        conflicts,
        error: "The cloud service rejected the migration — retry when connected.",
      });
    }
  }

  // 2. Marketplace listings owned by the legacy seller identity
  if (assessment.datasets.includes("marketplace-listings")) {
    const listings = loadListings().filter((l) => l.sellerId === identity.userId);
    for (const listing of listings) {
      const outcome = await pushRecord(
        "marketplace-listings",
        listing.id,
        listing,
        listing.updatedAt,
      );
      if (outcome === "error") {
        return finish({
          status: "failed",
          migrated,
          skipped,
          conflicts,
          error: "The cloud service rejected the migration — retry when connected.",
        });
      }
    }
  }

  // 3. Marketplace ownership records (preserved verbatim — no duplicates)
  if (assessment.datasets.includes("marketplace-ownership")) {
    const ownership = loadOwnership().filter((o) => o.userId === identity.userId);
    for (const own of ownership) {
      const outcome = await pushRecord("marketplace-ownership", own.id, own, own.purchasedAt);
      if (outcome === "error") {
        return finish({
          status: "failed",
          migrated,
          skipped,
          conflicts,
          error: "The cloud service rejected the migration — retry when connected.",
        });
      }
    }
  }

  // 4. Transaction history (preserved verbatim — fees are never recomputed)
  if (assessment.datasets.includes("marketplace-transactions")) {
    const txns = loadTransactions().filter(
      (t) => t.buyerId === identity.userId || t.sellerId === identity.userId,
    );
    for (const txn of txns) {
      const outcome = await pushRecord(
        "marketplace-transactions",
        txn.id,
        txn,
        txn.timestamp,
      );
      if (outcome === "error") {
        return finish({
          status: "failed",
          migrated,
          skipped,
          conflicts,
          error: "The cloud service rejected the migration — retry when connected.",
        });
      }
    }
  }

  const conflictCount = conflicts.length;
  return finish({
    status: conflictCount > 0 ? "conflict" : "complete",
    migrated,
    skipped,
    conflicts,
    error: null,
  });
}
