import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCheck,
  CloudOff,
  Heart,
  Store,
  Trash2,
  UserPlus,
  Cloud,
  ChevronRight,
} from "lucide-react";
import { AppShell, ScreenHeader } from "@/components/AppShell";
import { useNotifications } from "@/lib/notifications/context";
import type { NotificationType } from "@/lib/notifications/types";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Vorzeliqzy" },
      { name: "description", content: "Your Vorzeliqzy notifications: creator and marketplace activity." },
    ],
  }),
  component: NotificationsScreen,
});

const typeMeta: Record<NotificationType, { icon: typeof Bell; label: string; cls: string }> = {
  "creator.followed": { icon: UserPlus, label: "New follower", cls: "text-purple-400" },
  "post.liked": { icon: Heart, label: "Post liked", cls: "text-rose-400" },
  "post.published": { icon: Bell, label: "Post published", cls: "text-teal" },
  "marketplace.listing_published": { icon: Store, label: "Listing published", cls: "text-gold" },
  "marketplace.listing_unpublished": { icon: Store, label: "Listing unpublished", cls: "text-muted-foreground" },
  "system.account": { icon: Cloud, label: "Account", cls: "text-teal" },
};

function NotificationsScreen() {
  const { notifications, unread, cloudStatus, markRead, markAllRead, dismiss } = useNotifications();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const shown = useMemo(
    () => (filter === "all" ? notifications : notifications.filter((n) => !n.read)),
    [notifications, filter],
  );

  return (
    <AppShell>
      <ScreenHeader title="Notifications" subtitle="Creator & marketplace activity" />

      {/* Honest local/cloud status — never fake delivery */}
      <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2">
        {cloudStatus.ready ? (
          <Cloud className="size-3.5 shrink-0 text-teal" aria-hidden />
        ) : (
          <CloudOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        )}
        <p className="text-[10px] leading-snug text-muted-foreground">{cloudStatus.message}</p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 pb-3">
        <div className="flex gap-1.5" role="group" aria-label="Notification filter">
          {(["all", "unread"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={
                filter === f
                  ? "bg-forge rounded-full px-3 py-1.5 text-[11px] font-semibold text-primary-foreground"
                  : "rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-medium text-muted-foreground"
              }
            >
              {f === "all" ? `All (${notifications.length})` : `Unread (${unread})`}
            </button>
          ))}
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold text-teal"
          >
            <CheckCheck className="size-3.5" aria-hidden /> Mark all read
          </button>
        )}
      </div>

      {/* List */}
      {shown.length === 0 ? (
        <div className="vz-card mx-4 p-8 text-center">
          <BellOff className="mx-auto mb-2 size-8 text-muted-foreground/30" aria-hidden />
          <p className="text-sm font-semibold">
            {filter === "unread" ? "You're all caught up" : "No notifications yet"}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {filter === "unread"
              ? "No unread notifications right now."
              : "Real activity appears here: new followers, likes on your public posts, and marketplace listing updates. Nothing is shown until a real event happens."}
          </p>
        </div>
      ) : (
        <ul className="mx-4 space-y-2 pb-6" aria-label="Notifications">
          {shown.map((n) => {
            const meta = typeMeta[n.type] ?? typeMeta["system.account"]!;
            const Icon = meta.icon;
            const body = (
              <>
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-xl bg-surface-raised ${meta.cls}`}
                  aria-hidden
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {!n.read && <span className="size-1.5 shrink-0 rounded-full bg-lime" aria-label="Unread" />}
                    <p className={`truncate text-xs ${n.read ? "font-medium text-muted-foreground" : "font-bold"}`}>
                      {n.title}
                    </p>
                  </div>
                  {n.body && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">{n.body}</p>
                  )}
                  <p className="mt-0.5 text-[10px] text-muted-foreground/60">
                    {new Date(n.createdAt).toLocaleString()}
                    {n.scope === "local" ? " · on this device" : ""}
                  </p>
                </div>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/40" aria-hidden />
              </>
            );
            // Deep links are type-mapped to EXISTING routes only.
            const creatorMatch = n.route?.startsWith("/creator/")
              ? decodeURIComponent(n.route.replace("/creator/", ""))
              : null;
            return (
              <li key={n.id} className={n.route ? "" : "vz-card"}>
                <div className="relative">
                  {creatorMatch ? (
                    <Link
                      to="/creator/$username"
                      params={{ username: creatorMatch }}
                      onClick={() => markRead(n.id)}
                      className={`vz-card flex items-start gap-3 p-3 transition-colors hover:bg-surface-raised/60 ${
                        n.read ? "opacity-70" : ""
                      }`}
                    >
                      {body}
                    </Link>
                  ) : n.route === "/marketplace/sell" ? (
                    <Link
                      to="/marketplace/sell"
                      onClick={() => markRead(n.id)}
                      className={`vz-card flex items-start gap-3 p-3 transition-colors hover:bg-surface-raised/60 ${
                        n.read ? "opacity-70" : ""
                      }`}
                    >
                      {body}
                    </Link>
                  ) : (
                    <div
                      className={`vz-card flex items-start gap-3 p-3 ${n.read ? "opacity-70" : ""}`}
                    >
                      {body}
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label={`Dismiss notification: ${n.title}`}
                    onClick={() => dismiss(n.id)}
                    className="absolute top-2 right-2 rounded-lg p-1 text-muted-foreground/40 hover:text-rose-400"
                  >
                    <Trash2 className="size-3" aria-hidden />
                  </button>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="absolute right-2 bottom-2 rounded-lg px-1.5 py-0.5 text-[9px] font-bold text-teal"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AppShell>
  );
}
