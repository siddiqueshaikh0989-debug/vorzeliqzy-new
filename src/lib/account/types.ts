/**
 * Vorzeliqzy — Account + Cloud Data Foundation: data models
 * ─────────────────────────────────────────────────────────
 * SECURITY MODEL:
 *  - Account IDs are minted by the BACKEND at signup. The client never
 *    fabricates an account ID and never trusts a client-provided one.
 *  - The local device identity (`usr_*` from Marketplace Foundation) is a
 *    LEGACY/MIGRATION key only — it is never a permanent account identity.
 *  - Session IDs are opaque backend-minted tokens with expiry; the browser
 *    token is an httpOnly cookie managed by the backend, never client data.
 *
 * STORAGE (vz_ convention, matching marketplace + persist.ts):
 *  - vz_account.* keys live in localStorage and are honest CLIENT-SIDE
 *    caches/state, never proof of authentication.
 */

/* ─── Account & identity ─────────────────────────────────────────────────── */

/** Backend-minted stable account ID. Never generated client-side. */
export interface AccountId {
  value: string; // acc_<base32>
}

export interface AccountProfile {
  accountId: string; // acc_*
  displayName: string;
  /** Reserved for future uniqueness enforcement; null until a backend supports usernames. */
  username: string | null;
  avatarRef: string | null; // backend storage reference, not a data URL
  bio: string | null;
  createdAt: number;
  updatedAt: number;
}

/**
 * The pre-existing device-local marketplace identity. Kept ONLY as a
 * migration key; never treated as an account.
 */
export interface LegacyLocalIdentity {
  userId: string; // usr_* (device-local, marketplace)
  sellerName: string;
  createdAt: number;
}

/* ─── Session ────────────────────────────────────────────────────────────── */

export type SessionStatus =
  | "signed_out" // no session exists
  | "loading" // restore in progress
  | "signed_in" // backend confirmed a valid session
  | "expired" // backend said the token expired
  | "unavailable" // no auth provider configured (honest state)
  | "error"; // restore/sign-in failed (network/config)

export interface SessionInfo {
  accountId: string | null; // authoritative accountId from backend validation
  status: SessionStatus;
  /** Backend-provided expiry (epoch ms) for honest UI; not a security control. */
  expiresAt: number | null;
}

/* ─── Auth operations result contracts ───────────────────────────────────── */

export type AuthErrorCode =
  | "not_configured"
  | "invalid_credentials"
  | "email_in_use"
  | "email_taken"
  | "weak_password"
  | "network_error"
  | "storage_unavailable"
  | "unknown";

export interface AuthResult {
  ok: boolean;
  errorCode: AuthErrorCode | null;
  message: string;
  session: SessionInfo;
}

export interface SignOutResult {
  ok: boolean;
  message: string;
}

/* ─── Cloud-data records (ownership boundary: accountId + recordId) ─────── */

/**
 * Envelope for every cloud-backed user-owned record. The backend attaches
 * accountId server-side (from the authenticated session); the client never
 * supplies the owning accountId — it only reads what the backend returns.
 */
export interface CloudRecord<T = unknown> {
  /** Globally unique record ID (backend-minted or deterministic content ID). */
  recordId: string;
  /** Owning account — attached by the backend, derived from the session. */
  accountId: string;
  /** Logical dataset name ("profile", "marketplace-ownership", …). */
  dataset: string;
  updatedAt: number;
  /** Monotonic revision for safe optimistic concurrency. */
  rev: number;
  data: T;
}

export const CLOUD_DATASETS = [
  "profile",
  "marketplace-listings",
  "marketplace-ownership",
  "marketplace-transactions",
  // Creator Hub datasets (Account + Cloud Foundation extension; same ONE
  // cloud layer — no second sync system).
  "creator-posts",
  "creator-follows",
  "creator-post-likes",
  // Jobs & Gigs datasets (additive; same ONE cloud layer).
  "jobs",
  "job-applications",
  // Collaboration & Team Workspace datasets (additive; same ONE cloud layer).
  "collaboration-workspaces",
  "collaboration-memberships",
  "collaboration-invitations",
  "collaboration-project-access",
  // Organic Growth datasets (additive; same ONE cloud layer).
  "growth-share-events",
  "growth-referrals",
  "growth-challenges",
  "growth-challenge-submissions",
  "growth-analytics",
] as const;
export type CloudDataset = (typeof CLOUD_DATASETS)[number];

/* ─── Synchronization ────────────────────────────────────────────────────── */

export type SyncState =
  | "disabled" // no backend configured — honest, not an error
  | "offline" // browser is offline
  | "pending" // local changes awaiting sync
  | "syncing" // push/pull in flight
  | "synced" // last sync succeeded
  | "failed"; // last sync attempt failed

export type SyncFailureStage = "offline" | "not_configured" | "backend_error" | "unknown";

export interface SyncStatusDetail {
  state: SyncState;
  /** Why sync can't run, when state is disabled/offline/failed. */
  reason: string | null;
  lastSyncedAt: number | null;
}

export type ConflictStatus = "pending" | "resolved";

/** A detected divergence between local and cloud copies of one record. */
export interface SyncConflict {
  id: string;
  dataset: CloudDataset | string;
  recordId: string;
  /** True when the local copy carries real edits worth keeping. */
  localUpdated: boolean;
  cloudUpdatedAt: number;
  localUpdatedAt: number;
  status: ConflictStatus;
  detectedAt: number;
}

/* ─── Local → account migration ──────────────────────────────────────────── */

export type MigrationStatus =
  | "idle" // never attempted (no local data worth migrating, or not signed in)
  | "available" // local data exists and can be migrated
  | "in_progress"
  | "complete"
  | "failed"
  | "conflict"; // unresolved conflicts block completion

export interface MigrationManifest {
  datasets: CloudDataset[];
  recordCounts: Record<string, number>;
  startedAt: number;
}

export interface MigrationResult {
  status: Extract<MigrationStatus, "complete" | "failed" | "conflict">;
  migrated: Record<string, number>;
  skipped: Record<string, number>;
  conflicts: SyncConflict[];
  error: string | null;
}

/* ─── Storage keys ───────────────────────────────────────────────────────── */

export const ACCOUNT_STORAGE_KEYS = {
  profile: "vz_account.profile.v1",
  session: "vz_account.session.v1", // NON-SENSITIVE session display state only
  sync: "vz_account.sync.v1",
  conflicts: "vz_account.conflicts.v1",
  migration: "vz_account.migration.v1",
} as const;
