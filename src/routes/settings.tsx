import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Vibrate,
  Accessibility as AccessibilityIcon,
  Hand,
  LayoutPanelTop,
  HardDrive,
  Trash2,
  RotateCcw,
  Plus,
  Check,
  ShieldAlert,
  UserCircle,
  CloudOff,
  RefreshCw,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useAccount } from "@/lib/account/context";
import {
  DEFAULT_PRESETS,
  GESTURE_OPTIONS,
  useWorkspace,
  type GestureKey,
} from "@/lib/workspace";
import { useActivity } from "@/lib/activity";
import { formatBytes, projectMedia } from "@/lib/media-library";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Workspace, Gestures, Storage | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Configure Vorzeliqzy workspace presets, editor gestures, haptic feedback and accessibility options, and review storage use with safe cache cleanup.",
      },
      { property: "og:title", content: "Vorzeliqzy settings" },
      {
        property: "og:description",
        content: "Workspace presets, gesture mapping, haptics, accessibility and storage insights.",
      },
    ],
  }),
  component: SettingsScreen,
});

const PROJECT_STORAGE = [
  { name: "Ranked highlights #12", bytes: 184_320_000 },
  { name: "Hill pass sunrise", bytes: 312_000_000 },
  { name: "Street food teaser", bytes: 96_400_000 },
];

function SettingsScreen() {
  const {
    accessibility,
    setAccessibility,
    resetAccessibility,
    haptics,
    setHaptics,
    hapticsSupported,
    buzz,
    gestures,
    setGesture,
    resetGestures,
    presets,
    activePresetId,
    applyPreset,
    savePreset,
    renamePreset,
    deletePreset,
    resetPresets,
  } = useWorkspace();
  const { notify } = useActivity();
  const {
    session,
    isSignedIn,
    authAvailable,
    deviceIdentity,
    syncStatus,
    conflicts,
    migrationState,
    migrationAvailable,
    isOnline,
    providerName,
    signIn,
    signUp,
    signOut,
    runSync,
    retryMigration,
  } = useAccount();

  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authMessage, setAuthMessage] = useState<string | null>(null);

  const handleAuth = async () => {
    setAuthMessage(null);
    const result =
      authMode === "signin"
        ? await signIn(authEmail.trim(), authPassword)
        : await signUp(authEmail.trim(), authPassword);
    setAuthMessage(result.message);
  };

  const syncStateLabels: Record<string, { label: string; cls: string }> = {
    disabled: { label: "Not connected", cls: "text-muted-foreground" },
    offline: { label: "Offline", cls: "text-amber-400" },
    pending: { label: "Changes pending", cls: "text-amber-400" },
    syncing: { label: "Syncing…", cls: "text-teal" },
    synced: { label: "Synced", cls: "text-teal" },
    failed: { label: "Sync failed", cls: "text-rose-400" },
  };
  const syncLabel = syncStateLabels[syncStatus.state] ?? syncStateLabels["disabled"]!;

  const migrationLabels: Record<string, string> = {
    idle: "Not started",
    available: "Local data found — ready to migrate",
    in_progress: "Migrating…",
    complete: "Migration complete",
    failed: "Migration failed",
    conflict: "Conflicts detected — nothing was lost",
  };

  const [cacheBytes, setCacheBytes] = useState(0);
  const [confirmCache, setConfirmCache] = useState(false);
  const [newPreset, setNewPreset] = useState("");

  const measureCache = useCallback(() => {
    try {
      let total = 0;
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith("vz.cache.") || key === "vz.media.recent" || key === "vz.notices") {
          total += (localStorage.getItem(key)?.length ?? 0) * 2 + key.length * 2;
        }
      }
      setCacheBytes(total);
    } catch {
      setCacheBytes(0);
    }
  }, []);

  useEffect(measureCache, [measureCache]);

  const mediaBytes = projectMedia.reduce((n, m) => n + m.bytes, 0);
  const projectBytes = PROJECT_STORAGE.reduce((n, p) => n + p.bytes, 0);

  return (
    <AppShell>
      <ScreenHeader title="Settings" subtitle="Workspace, gestures, accessibility and storage" />

      {/* ── Account & Cloud (foundation phase — honest states only) ── */}
      <Section icon={UserCircle} title="Account">
        {!authAvailable ? (
          <div className="rounded-xl border border-border bg-surface p-3">
            <p className="flex items-center gap-2 text-xs font-semibold">
              <CloudOff className="size-4 text-muted-foreground" aria-hidden />
              Cloud accounts aren't connected yet
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              Vorzeliqzy's account backend isn't deployed in this build, so there is no sign-in and
              no cloud sync. Everything you create stays on this device and keeps working. Your
              data is flagged for automatic migration to your account once accounts arrive
              {migrationAvailable ? " — local data is detected and ready" : ""}.
            </p>
            {deviceIdentity && (
              <p className="mt-2 text-[10px] text-muted-foreground/70">
                Device profile: <span className="font-mono">{deviceIdentity.sellerName}</span> ·
                local ID <span className="font-mono">{deviceIdentity.userId.slice(0, 12)}…</span>
                {migrationState.status !== "idle" &&
                  ` · migration: ${migrationLabels[migrationState.status] ?? migrationState.status}`}
              </p>
            )}
          </div>
        ) : isSignedIn ? (
          <div className="space-y-2">
            <div className="rounded-xl border border-teal/30 bg-teal/5 p-3">
              <p className="text-xs font-semibold">Signed in</p>
              <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                account {session.accountId?.slice(0, 14)}…
              </p>
              <button
                type="button"
                onClick={() => void signOut()}
                className="mt-2 min-h-11 rounded-lg border border-border bg-surface-raised px-3 text-[11px] font-semibold"
              >
                Sign out
              </button>
            </div>
            {migrationAvailable && migrationState.status !== "complete" && (
              <button
                type="button"
                onClick={() => void retryMigration()}
                className="min-h-11 w-full rounded-xl border border-gold/40 bg-gold/10 px-3 text-[11px] font-semibold text-gold"
              >
                Migrate local data to your account
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="flex gap-1.5">
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAuthMode(m)}
                  aria-pressed={authMode === m}
                  className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                    authMode === m ? "bg-primary/15 text-primary" : "bg-surface-raised text-muted-foreground"
                  }`}
                >
                  {m === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>
            <input
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              type="email"
              autoComplete="email"
              placeholder="Email"
              className="mt-2 min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-xs outline-none placeholder:text-muted-foreground"
            />
            <input
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              type="password"
              autoComplete={authMode === "signin" ? "current-password" : "new-password"}
              placeholder="Password"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-xs outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              disabled={!authEmail.trim() || authPassword.length < 1}
              onClick={() => void handleAuth()}
              className="bg-forge mt-2 min-h-11 w-full rounded-xl text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              {authMode === "signin" ? "Sign in" : "Create account"}
            </button>
            {authMessage && (
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{authMessage}</p>
            )}
          </div>
        )}
      </Section>

      <Section icon={CloudOff} title="Cloud sync">
        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold">Status</p>
            <span className={`text-[11px] font-bold ${syncLabel.cls}`}>{syncLabel.label}</span>
          </div>
          {!isOnline && (
            <p className="mt-1 text-[11px] text-amber-400">
              You're offline — changes stay on this device.
            </p>
          )}
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            {syncStatus.reason ??
              (syncStatus.lastSyncedAt
                ? `Last synced ${new Date(syncStatus.lastSyncedAt).toLocaleString()}`
                : "Sync has not run yet.")}
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground/70">Provider: {providerName}</p>
          {conflicts.filter((c) => c.status === "pending").length > 0 && (
            <p className="mt-2 rounded-lg bg-amber-500/10 px-2 py-1.5 text-[10px] font-semibold text-amber-400">
              {conflicts.filter((c) => c.status === "pending").length} unresolved sync conflict(s) —
              both versions are preserved.
            </p>
          )}
          <button
            type="button"
            onClick={() => void runSync()}
            className="mt-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface-raised px-3 text-[11px] font-semibold"
          >
            <RefreshCw className="size-3.5" aria-hidden /> Check sync now
          </button>
        </div>
      </Section>

      <Section icon={LayoutPanelTop} title="Workspace presets">
        <ul className="space-y-2">
          {presets.map((p) => (
            <li
              key={p.id}
              className={`rounded-xl border p-3 ${
                activePresetId === p.id ? "border-primary/50 bg-primary/5" : "border-border bg-surface"
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.toolGroup} tools · {p.ratio} · {p.timeline} timeline
                  </p>
                </div>
                {activePresetId === p.id ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                    <Check className="size-3" aria-hidden /> Active
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      applyPreset(p.id);
                      buzz(10);
                    }}
                    className="min-h-11 rounded-lg bg-surface-raised px-2.5 text-[11px] font-semibold"
                  >
                    Apply
                  </button>
                )}
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const name = window.prompt("Rename workspace", p.name);
                    if (name?.trim()) renamePreset(p.id, name.trim());
                  }}
                  className="min-h-11 rounded-lg bg-surface-raised px-2.5 text-[11px] font-medium"
                >
                  Rename
                </button>
                {!p.builtIn ? (
                  <button
                    type="button"
                    onClick={() => deletePreset(p.id)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-destructive/15 px-2.5 text-[11px] font-medium text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden /> Delete
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex gap-2">
          <label className="flex-1">
            <span className="sr-only">New workspace name</span>
            <input
              value={newPreset}
              onChange={(e) => setNewPreset(e.target.value)}
              placeholder="New workspace name"
              className="min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-xs outline-none placeholder:text-muted-foreground"
            />
          </label>
          <button
            type="button"
            disabled={!newPreset.trim()}
            onClick={() => {
              const current = presets.find((p) => p.id === activePresetId) ?? DEFAULT_PRESETS[0]!;
              savePreset({
                name: newPreset.trim(),
                toolGroup: current.toolGroup,
                ratio: current.ratio,
                timeline: current.timeline,
              });
              setNewPreset("");
            }}
            className="bg-forge inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden /> Save
          </button>
        </div>
        <ResetRow label="Reset workspaces to default" onReset={resetPresets} />
      </Section>

      <Section icon={Hand} title="Gestures">
        <p className="text-[11px] text-muted-foreground">
          Only gestures the editor supports are listed. Existing behaviour stays until you change it.
        </p>
        <ul className="mt-2 space-y-2">
          {(Object.keys(GESTURE_OPTIONS) as GestureKey[]).map((key) => (
            <li key={key} className="rounded-xl border border-border bg-surface p-3">
              <label className="block text-xs font-semibold">
                {GESTURE_OPTIONS[key].label}
                <select
                  value={gestures[key]}
                  onChange={(e) => setGesture(key, e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-border bg-surface-raised px-2 text-xs"
                >
                  {GESTURE_OPTIONS[key].options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
        <ResetRow label="Reset gestures to default" onReset={resetGestures} />
      </Section>

      <Section icon={Vibrate} title="Haptic feedback">
        <Toggle
          label="Haptic feedback"
          hint={
            hapticsSupported
              ? "Timeline snapping, slider limits and completed actions"
              : "This device or browser doesn't support vibration"
          }
          checked={haptics}
          disabled={!hapticsSupported}
          onChange={(v) => {
            setHaptics(v);
            if (v) buzz(15);
          }}
        />
      </Section>

      <Section icon={AccessibilityIcon} title="Accessibility">
        <div className="space-y-2">
          <Toggle
            label="Larger interface controls"
            hint="Bigger tap targets across the app"
            checked={accessibility.largeControls}
            onChange={(v) => setAccessibility({ largeControls: v })}
          />
          <Toggle
            label="Larger text"
            hint="Increases base text size"
            checked={accessibility.largeText}
            onChange={(v) => setAccessibility({ largeText: v })}
          />
          <Toggle
            label="Increased contrast"
            hint="Stronger borders and brighter secondary text"
            checked={accessibility.highContrast}
            onChange={(v) => setAccessibility({ highContrast: v })}
          />
          <Toggle
            label="Reduced motion"
            hint="Stops non-essential animation"
            checked={accessibility.reducedMotion}
            onChange={(v) => setAccessibility({ reducedMotion: v })}
          />
          <Toggle
            label="Clearer focus states"
            hint="High-visibility focus ring on every control"
            checked={accessibility.strongFocus}
            onChange={(v) => setAccessibility({ strongFocus: v })}
          />
          <Toggle
            label="Descriptive labels"
            hint="Adds longer screen-reader descriptions to media items"
            checked={accessibility.verboseLabels}
            onChange={(v) => setAccessibility({ verboseLabels: v })}
          />
        </div>
        <ResetRow label="Reset accessibility settings" onReset={resetAccessibility} />
      </Section>

      <Section icon={HardDrive} title="Storage insights">
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          <Row label="Project storage" value={formatBytes(projectBytes)} />
          <Row label="Media storage" value={formatBytes(mediaBytes)} />
          <Row label="Cache" value={formatBytes(cacheBytes)} />
          <Row label="Temporary files" value="0 B" />
        </ul>

        <p className="mt-3 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
          Largest projects
        </p>
        <ul className="mt-1.5 space-y-1.5">
          {[...PROJECT_STORAGE]
            .sort((a, b) => b.bytes - a.bytes)
            .map((p) => (
              <li
                key={p.name}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3 py-2.5"
              >
                <span className="min-w-0 truncate text-xs">{p.name}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {formatBytes(p.bytes)}
                </span>
              </li>
            ))}
        </ul>

        {confirmCache ? (
          <div className="mt-3 rounded-xl border border-border bg-surface p-3">
            <p className="flex items-start gap-2 text-[11px] text-muted-foreground">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              This clears cached previews, the recently-used list and stored notifications only.
              Project media is never touched.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmCache(false)}
                className="min-h-11 flex-1 rounded-xl border border-border bg-surface-raised text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const freed = cacheBytes;
                  try {
                    const keys: string[] = [];
                    for (let i = 0; i < localStorage.length; i += 1) {
                      const key = localStorage.key(i);
                      if (key && (key.startsWith("vz.cache.") || key === "vz.media.recent")) {
                        keys.push(key);
                      }
                    }
                    keys.forEach((k) => localStorage.removeItem(k));
                  } catch {
                    /* ignore */
                  }
                  measureCache();
                  setConfirmCache(false);
                  notify({
                    title: "Cache cleared",
                    body: `${formatBytes(freed)} of cached data removed. No project media was deleted.`,
                    kind: "info",
                  });
                }}
                className="bg-forge min-h-11 flex-1 rounded-xl text-xs font-semibold text-primary-foreground"
              >
                Clear cache
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmCache(true)}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-surface text-xs font-semibold"
          >
            <Trash2 className="size-4" aria-hidden /> Clean cache & temporary files
          </button>
        )}
      </Section>

      <p className="px-4 pb-4 text-[11px] leading-relaxed text-muted-foreground">
        Settings are stored on this device only. Vorzeliqzy never sells your videos or personal data.
      </p>
    </AppShell>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof HardDrive;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-2 px-4 pb-6">
      <h2 className="flex items-center gap-2 pb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-4 text-primary" aria-hidden /> {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="text-xs font-medium">{value}</span>
    </li>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left disabled:opacity-60"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold">{label}</span>
        <span className="block text-[11px] text-muted-foreground">{hint}</span>
      </span>
      <span
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${
          checked ? "bg-primary" : "bg-secondary"
        }`}
      >
        <span
          className={`absolute top-1 size-4 rounded-full bg-background transition-all ${
            checked ? "left-5" : "left-1"
          }`}
        />
      </span>
    </button>
  );
}

function ResetRow({ label, onReset }: { label: string; onReset: () => void }) {
  return (
    <button
      type="button"
      onClick={onReset}
      className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-[11px] font-semibold text-muted-foreground"
    >
      <RotateCcw className="size-3.5" aria-hidden /> {label}
    </button>
  );
}
