import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePersistedState } from "./persist";

export type TaskStatus = "queued" | "running" | "done" | "failed" | "cancelled" | "unavailable";

export type Task = {
  id: string;
  label: string;
  detail?: string | undefined;
  status: TaskStatus;
  progress: number;
  note?: string | undefined;
  startedAt: number;
};

/**
 * A runner performs the real work and reports real progress. Tasks queued
 * without a runner are marked "unavailable" — the queue never claims that
 * work finished when nothing ran.
 */
export type TaskRunner = (report: (progress: number) => void) => Promise<string | void>;

export type Notice = {
  id: string;
  title: string;
  body?: string | undefined;
  kind: "success" | "error" | "info";
  at: number;
  read: boolean;
};

type ActivityContextValue = {
  tasks: Task[];
  enqueue: (input: { label: string; detail?: string; run?: TaskRunner; note?: string }) => string;
  cancelTask: (id: string) => void;
  retryTask: (id: string) => void;
  clearFinished: () => void;
  notices: Notice[];
  unread: number;
  notify: (input: Omit<Notice, "id" | "at" | "read">) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearNotices: () => void;
};

const ActivityContext = createContext<ActivityContextValue | null>(null);

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notices, setNotices] = usePersistedState<Notice[]>("vz.notices", []);
  const runners = useRef(new Map<string, TaskRunner>());
  const cancelled = useRef(new Set<string>());
  const pumping = useRef(false);

  const notify = useCallback(
    (input: Omit<Notice, "id" | "at" | "read">) => {
      setNotices((prev) =>
        [
          { ...input, id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), read: false },
          ...prev,
        ].slice(0, 40),
      );
    },
    [setNotices],
  );

  const patch = useCallback((id: string, next: Partial<Task>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...next } : t)));
  }, []);

  // Sequential pump: runs one real task at a time.
  useEffect(() => {
    if (pumping.current) return;
    const next = tasks.find((t) => t.status === "queued" && runners.current.has(t.id));
    if (!next) return;
    pumping.current = true;
    const runner = runners.current.get(next.id)!;
    patch(next.id, { status: "running", progress: 0 });
    runner((p) => {
      if (cancelled.current.has(next.id)) return;
      patch(next.id, { progress: Math.max(0, Math.min(100, p)) });
    })
      .then((note) => {
        if (cancelled.current.has(next.id)) return;
        patch(next.id, { status: "done", progress: 100, note: note ?? undefined });
        notify({ title: `${next.label} completed`, body: note ?? undefined, kind: "success" });
      })
      .catch((error: unknown) => {
        if (cancelled.current.has(next.id)) return;
        const message = error instanceof Error ? error.message : "Operation failed";
        patch(next.id, { status: "failed", note: message });
        notify({ title: `${next.label} failed`, body: message, kind: "error" });
      })
      .finally(() => {
        pumping.current = false;
        setTasks((prev) => [...prev]);
      });
  }, [tasks, patch, notify]);

  const value = useMemo<ActivityContextValue>(
    () => ({
      tasks,
      enqueue: ({ label, detail, run, note }) => {
        const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        if (run) runners.current.set(id, run);
        setTasks((prev) => [
          {
            id,
            label,
            detail,
            status: run ? "queued" : "unavailable",
            progress: 0,
            note: run
              ? note
              : (note ??
                "Not started — this operation needs on-device processing that isn't wired up yet."),
            startedAt: Date.now(),
          },
          ...prev,
        ]);
        return id;
      },
      cancelTask: (id) => {
        cancelled.current.add(id);
        patch(id, { status: "cancelled", note: "Cancelled by you" });
      },
      retryTask: (id) => {
        cancelled.current.delete(id);
        patch(id, {
          status: runners.current.has(id) ? "queued" : "unavailable",
          progress: 0,
          note: runners.current.has(id) ? undefined : "Nothing to retry — no processor available.",
        });
      },
      clearFinished: () =>
        setTasks((prev) => prev.filter((t) => t.status === "queued" || t.status === "running")),
      notices,
      unread: notices.filter((n) => !n.read).length,
      notify,
      markRead: (id) =>
        setNotices((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n))),
      markAllRead: () => setNotices((prev) => prev.map((n) => ({ ...n, read: true }))),
      clearNotices: () => setNotices([]),
    }),
    [tasks, notices, notify, patch, setNotices],
  );

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>;
}

export function useActivity() {
  const ctx = useContext(ActivityContext);
  if (!ctx) throw new Error("useActivity must be used inside ActivityProvider");
  return ctx;
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  queued: "Queued",
  running: "Running",
  done: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
  unavailable: "Not started",
};
