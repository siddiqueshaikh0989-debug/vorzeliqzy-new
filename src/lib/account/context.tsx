/**
 * Vorzeliqzy — Account + Cloud Data Foundation: React context
 * ───────────────────────────────────────────────────────────
 * Thin reactive layer over the account modules, following the existing
 * provider patterns (entitlements.tsx, marketplace/context.tsx). The UI
 * receives only NON-SENSITIVE session display state — never tokens, never
 * credentials, never provider internals (brief §5, §16).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { cloudBackend } from "./backend";
import { readDeviceIdentity } from "./identity";
import {
  loadSyncStatus,
  loadConflicts,
  runSync as runSyncEngine,
  type SyncRunResult,
} from "./sync";
import {
  assessLocalMigrationData,
  loadMigrationState,
  migrateLocalDataToAccount,
  type StoredMigrationState,
} from "./migration";
import type {
  AccountProfile,
  AuthResult,
  SessionInfo,
  SyncConflict,
  SyncStatusDetail,
} from "./types";
import { ACCOUNT_STORAGE_KEYS } from "./types";

export interface AccountContextValue {
  /** Session display state (never contains tokens or credentials). */
  session: SessionInfo;
  /** Honest answer to "is this a real authenticated session?". */
  isSignedIn: boolean;
  /** True only when a real auth provider is configured. */
  authAvailable: boolean;
  /** Local cached profile (cloud-backed once a provider exists). */
  profile: AccountProfile | null;
  deviceIdentity: { userId: string; sellerName: string } | null;
  /** Honest sync state machine value. */
  syncStatus: SyncStatusDetail;
  conflicts: SyncConflict[];
  migrationState: StoredMigrationState;
  /** True when local data exists that could migrate to an account. */
  migrationAvailable: boolean;
  /** Browser online/offline, reflected truthfully. */
  isOnline: boolean;
  providerName: string;

  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  runSync: () => Promise<SyncRunResult>;
  retryMigration: () => Promise<void>;
  refresh: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

function readCachedProfile(): AccountProfile | null {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEYS.profile);
    return raw ? (JSON.parse(raw) as AccountProfile) : null;
  } catch {
    return null;
  }
}

function readSessionState(): SessionInfo {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEYS.session);
    if (raw) return JSON.parse(raw) as SessionInfo;
  } catch {
    /* corrupted → default */
  }
  // Honest default: auth availability is unknown until the backend is asked.
  return { accountId: null, status: "signed_out", expiresAt: null };
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo>(() => readSessionState());
  const [profile, setProfile] = useState<AccountProfile | null>(() => readCachedProfile());
  const [syncStatus, setSyncStatus] = useState<SyncStatusDetail>(() => loadSyncStatus());
  const [conflicts, setConflicts] = useState<SyncConflict[]>(() => loadConflicts());
  const [migrationState, setMigrationState] = useState<StoredMigrationState>(() =>
    loadMigrationState(),
  );
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  const refresh = useCallback(() => {
    setSession(readSessionState());
    setProfile(readCachedProfile());
    setSyncStatus(loadSyncStatus());
    setConflicts(loadConflicts());
    setMigrationState(loadMigrationState());
  }, []);

  // Restore a session on mount — asks the BACKEND, never trusts local state.
  // With the not-configured backend this resolves to the honest
  // "unavailable" state and the app keeps working exactly as before.
  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      setSession((s) => ({ ...s, status: "loading" }));
      try {
        const info = await cloudBackend.restoreSession();
        if (cancelled) return;
        setSession(info);
        try {
          window.localStorage.setItem(ACCOUNT_STORAGE_KEYS.session, JSON.stringify(info));
        } catch {
          /* ignore */
        }
      } catch {
        if (!cancelled)
          setSession({ accountId: null, status: "error", expiresAt: null });
      }
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  // Track online/offline truthfully.
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const persistSession = useCallback((info: SessionInfo) => {
    setSession(info);
    try {
      window.localStorage.setItem(ACCOUNT_STORAGE_KEYS.session, JSON.stringify(info));
    } catch {
      /* ignore */
    }
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const result = await cloudBackend.signIn(email, password);
      persistSession(result.session);
      if (result.ok) refresh();
      return result;
    },
    [persistSession, refresh],
  );

  const signUp = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const result = await cloudBackend.signUp(email, password);
      persistSession(result.session);
      if (result.ok) refresh();
      return result;
    },
    [persistSession, refresh],
  );

  const signOut = useCallback(async () => {
    await cloudBackend.signOut();
    persistSession({ accountId: null, status: "signed_out", expiresAt: null });
    refresh();
  }, [persistSession, refresh]);

  const handleRunSync = useCallback(async (): Promise<SyncRunResult> => {
    const current = readSessionState();
    const result = await runSyncEngine(cloudBackend, current);
    refresh();
    return result;
  }, [refresh]);

  const retryMigration = useCallback(async () => {
    const current = readSessionState();
    await migrateLocalDataToAccount(cloudBackend, current);
    refresh();
  }, [refresh]);

  const migrationAvailable = useMemo(() => {
    // Re-assess whenever the session changes (sign-in/out affects migration).
    void session;
    return assessLocalMigrationData().hasLocalData;
  }, [session]);

  const value = useMemo<AccountContextValue>(
    () => ({
      session,
      isSignedIn: session.status === "signed_in" && session.accountId !== null,
      authAvailable: cloudBackend.isConfigured,
      profile,
      deviceIdentity: readDeviceIdentity(),
      syncStatus,
      conflicts,
      migrationState,
      migrationAvailable,
      isOnline,
      providerName: cloudBackend.providerName,
      signIn,
      signUp,
      signOut,
      runSync: handleRunSync,
      retryMigration,
      refresh,
    }),
    [
      session,
      profile,
      syncStatus,
      conflicts,
      migrationState,
      migrationAvailable,
      isOnline,
      signIn,
      signUp,
      signOut,
      handleRunSync,
      retryMigration,
      refresh,
    ],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error("useAccount must be used inside <AccountProvider>");
  return ctx;
}
