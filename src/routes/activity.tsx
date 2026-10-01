import { createFileRoute } from "@tanstack/react-router";
import {
  Bell,
  CheckCheck,
  Trash2,
  RotateCcw,
  X,
  Loader2,
  CircleAlert,
  CircleCheck,
  Clock,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useActivity, TASK_STATUS_LABEL, type TaskStatus } from "@/lib/activity";

export const Route = createFileRoute("/activity")({
  head: () => ({
    meta: [
      { title: "Activity Center — Processing Queue & Alerts | Vorzeliqzy" },
      {
        name: "description",
        content:
          "Track Vorzeliqzy processing jobs, exports and analysis in one queue with progress, retry and cancel, plus a notification list for completed and failed work.",
      },
      { property: "og:title", content: "Vorzeliqzy activity center" },
      {
        property: "og:description",
        content: "One place for the processing queue, retries and app notifications.",
      },
    ],
  }),
  component: ActivityScreen,
});

const STATUS_ICON: Record<TaskStatus, typeof Clock> = {
  queued: Clock,
  running: Loader2,
  done: CircleCheck,
  failed: CircleAlert,
  cancelled: X,
  unavailable: CircleAlert,
};

function ActivityScreen() {
  const {
    tasks,
    cancelTask,
    retryTask,
    clearFinished,
    notices,
    unread,
    markRead,
    markAllRead,
    clearNotices,
  } = useActivity();

  const active = tasks.filter((t) => t.status === "queued" || t.status === "running");

  return (
    <AppShell>
      <ScreenHeader
        title="Activity"
        subtitle={`${active.length} in progress · ${unread} unread`}
      />

      <section aria-labelledby="queue-heading" className="px-4">
        <div className="flex items-center justify-between">
          <h2 id="queue-heading" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Processing queue
          </h2>
          <button
            type="button"
            onClick={clearFinished}
            className="min-h-11 rounded-lg px-2 text-[11px] font-semibold text-muted-foreground"
          >
            Clear finished
          </button>
        </div>

        {tasks.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-border bg-surface p-4 text-xs text-muted-foreground">
            Nothing queued. Long-running jobs you start — duplicate scans, analysis, exports —
            appear here with real progress.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {tasks.map((task) => {
              const Icon = STATUS_ICON[task.status];
              return (
                <li key={task.id} className="rounded-2xl border border-border bg-surface p-3">
                  <div className="flex items-start gap-2">
                    <Icon
                      className={`mt-0.5 size-4 shrink-0 ${
                        task.status === "running"
                          ? "animate-spin text-teal"
                          : task.status === "done"
                            ? "text-lime"
                            : task.status === "failed"
                              ? "text-destructive"
                              : "text-muted-foreground"
                      }`}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{task.label}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {TASK_STATUS_LABEL[task.status]}
                        {task.detail ? ` · ${task.detail}` : ""}
                      </p>
                      {task.note ? (
                        <p className="mt-1 text-[11px] text-muted-foreground">{task.note}</p>
                      ) : null}
                      {task.status === "running" ? (
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-ai transition-all"
                            style={{ width: `${task.progress}%` }}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-2 flex gap-2">
                    {task.status === "queued" || task.status === "running" ? (
                      <button
                        type="button"
                        onClick={() => cancelTask(task.id)}
                        className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-surface-raised px-2.5 text-[11px] font-medium"
                      >
                        <X className="size-3.5" aria-hidden /> Cancel
                      </button>
                    ) : null}
                    {task.status === "failed" || task.status === "cancelled" ? (
                      <button
                        type="button"
                        onClick={() => retryTask(task.id)}
                        className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-surface-raised px-2.5 text-[11px] font-medium"
                      >
                        <RotateCcw className="size-3.5" aria-hidden /> Retry
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="notices-heading" className="mt-6 px-4">
        <div className="flex items-center justify-between">
          <h2
            id="notices-heading"
            className="text-sm font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Notifications
          </h2>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-muted-foreground"
            >
              <CheckCheck className="size-3.5" aria-hidden /> Mark all read
            </button>
            <button
              type="button"
              onClick={clearNotices}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-muted-foreground"
            >
              <Trash2 className="size-3.5" aria-hidden /> Clear
            </button>
          </div>
        </div>

        {notices.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-border bg-surface p-4 text-xs text-muted-foreground">
            No notifications yet. Vorzeliqzy only notifies you about real events on this device.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {notices.map((n) => (
              <li
                key={n.id}
                className={`rounded-2xl border p-3 ${
                  n.read ? "border-border bg-surface" : "border-primary/40 bg-primary/5"
                }`}
              >
                <div className="flex items-start gap-2">
                  <Bell
                    className={`mt-0.5 size-4 shrink-0 ${
                      n.kind === "error"
                        ? "text-destructive"
                        : n.kind === "success"
                          ? "text-lime"
                          : "text-muted-foreground"
                    }`}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold">{n.title}</p>
                    {n.body ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{n.body}</p>
                    ) : null}
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {new Date(n.at).toLocaleString()}
                    </p>
                  </div>
                  {!n.read ? (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="min-h-11 rounded-lg px-2 text-[11px] font-semibold text-primary"
                    >
                      Mark read
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
