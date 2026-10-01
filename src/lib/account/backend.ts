/**
 * Vorzeliqzy — Account + Cloud Data Foundation: backend abstraction
 * ─────────────────────────────────────────────────────────────────
 * The application currently has NO backend configured (verified: no auth/DB
 * libraries, no server functions in use, no environment keys). This module
 * defines the ONLY seam future real infrastructure plugs into.
 *
 * HONESTY RULES (brief §2, §4, §11, §23):
 *  - The default implementation reports "not configured" — it never fakes a
 *    session, a cloud record, or a successful sync.
 *  - No passwords are stored or transmitted by this code. The interface is
 *    designed so a real provider's SDK (server-verified credentials, httpOnly
 *    session cookies) can replace `NotConfiguredCloudBackend` without any
 *    change to callers.
 *  - Sign-in with the default backend returns the truthful
 *    "authentication isn't available yet" state.
 *
 * OWNERSHIP BOUNDARY (brief §8): every record returned by `pull` is already
 * scoped to the caller's authenticated account — the backend attaches
 * accountId from the session, never from client input. `push` sends dataset +
 * recordId + data; the OWNING accountId is attached server-side.
 */

import type {
  AccountProfile,
  AuthResult,
  CloudDataset,
  CloudRecord,
  SessionInfo,
  SignOutResult,
} from "./types";

export interface CloudBackend {
  readonly id: string;
  /** Human-readable name of the configured provider (for honest UI). */
  readonly providerName: string;
  readonly isConfigured: boolean;
  /** True when the provider's secret/config check passed (server-side). */
  readonly healthCheck: () => Promise<boolean>;

  // ── Authentication ──
  signUp(email: string, password: string): Promise<AuthResult>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signOut(): Promise<SignOutResult>;
  /** Restore a session from the provider's own session cookie/storage. */
  restoreSession(): Promise<SessionInfo>;

  // ── Profile ──
  /** Backend mints the account + profile at signup; null when signed out. */
  fetchProfile(): Promise<AccountProfile | null>;
  saveProfile(displayName: string, bio: string | null): Promise<AuthResult>;

  // ── Cloud records ──
  /** All records for `dataset` owned by the authenticated account. */
  pull(dataset: CloudDataset): Promise<CloudRecord[]>;
  /** Upsert one record; owning accountId attached server-side. */
  push<T>(record: Omit<CloudRecord<T>, "accountId" | "rev">): Promise<AuthResult>;
}

export const NOT_CONFIGURED_MESSAGE =
  "Cloud accounts aren't connected yet. Sign-in will be available once Vorzeliqzy's account backend is deployed.";

/* ─── Default implementation: honest not-configured backend ─────────────── */

const UNAVAILABLE_SESSION: SessionInfo = {
  accountId: null,
  status: "unavailable",
  expiresAt: null,
};

function unavailableResult(): AuthResult {
  return {
    ok: false,
    errorCode: "not_configured",
    message: NOT_CONFIGURED_MESSAGE,
    session: UNAVAILABLE_SESSION,
  };
}

export class NotConfiguredCloudBackend implements CloudBackend {
  readonly id = "not-configured";
  readonly providerName = "None (cloud accounts not connected)";
  readonly isConfigured = false;

  async healthCheck(): Promise<boolean> {
    return false;
  }
  async signUp(): Promise<AuthResult> {
    return unavailableResult();
  }
  async signIn(): Promise<AuthResult> {
    return unavailableResult();
  }
  async signOut(): Promise<SignOutResult> {
    return { ok: true, message: "You are signed out." };
  }
  async restoreSession(): Promise<SessionInfo> {
    return UNAVAILABLE_SESSION;
  }
  async fetchProfile(): Promise<AccountProfile | null> {
    return null;
  }
  async saveProfile(): Promise<AuthResult> {
    return unavailableResult();
  }
  async pull(): Promise<CloudRecord[]> {
    return [];
  }
  async push(): Promise<AuthResult> {
    return unavailableResult();
  }
}

/** The single backend instance the app uses. Swap point for a real provider. */
export const cloudBackend: CloudBackend = new NotConfiguredCloudBackend();
