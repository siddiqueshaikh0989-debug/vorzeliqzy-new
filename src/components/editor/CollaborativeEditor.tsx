import { useState } from "react";
import {
  Users, Plus, Settings, Shield, Clock, Check, Copy, Trash2,
  ChevronRight, Mail, Eye, Edit3, Crown, Link2, Globe,
} from "lucide-react";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "owner" | "editor" | "viewer";
  avatar: string;
  online: boolean;
}

interface ActivityEntry {
  id: string;
  user: string;
  action: string;
  time: string;
}

export function CollaborativeEditor({ onClose }: { onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<"members" | "activity" | "settings">("members");

  const members: TeamMember[] = [
    { id: "m1", name: "You", email: "you@email.com", role: "owner", avatar: "Y", online: true },
    { id: "m2", name: "Alex Chen", email: "alex@email.com", role: "editor", avatar: "A", online: true },
    { id: "m3", name: "Sarah Kim", email: "sarah@email.com", role: "viewer", avatar: "S", online: false },
  ];

  const activity: ActivityEntry[] = [
    { id: "a1", user: "Alex Chen", action: "edited timeline (2 clips moved)", time: "2 min ago" },
    { id: "a2", user: "You", action: "added new text layer", time: "5 min ago" },
    { id: "a3", user: "Sarah Kim", action: "viewed the project", time: "1 hour ago" },
    { id: "a4", user: "Alex Chen", action: "changed export settings", time: "3 hours ago" },
  ];

  return (
    <div className="pb-6">
      <div className="px-4 py-2 border-b border-border/20 bg-gradient-to-r from-purple-500/[0.06] to-gold/[0.06]">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-gold" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-foreground/70">Collaborative Editing</p>
            <p className="text-[8px] text-muted-foreground/40">Premium+ · Real-time collaboration with your team</p>
          </div>
          <span className="text-[7px] rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 font-bold">PREMIUM+</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border/20 px-4">
        {(["members", "activity", "settings"] as const).map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 text-[9px] font-bold capitalize transition-all ${activeTab === tab ? "text-gold border-b-2 border-gold" : "text-muted-foreground/40"}`}>{tab}</button>
        ))}
      </div>

      {/* Members */}
      {activeTab === "members" && (
        <div className="px-4 py-3 space-y-2">
          <button type="button" className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/25 py-2.5 text-[9px] text-muted-foreground/50 hover:border-gold/30 hover:text-gold/50 active:scale-95 transition-all">
            <Mail className="size-3" /> Invite Collaborator
          </button>
          <button type="button" className="w-full flex items-center gap-1.5 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-2 hover:bg-[oklch(0.14_0.01_265)] active:scale-95 transition-all">
            <Link2 className="size-3 text-gold/40" />
            <span className="text-[9px] text-foreground/60 flex-1 text-left">Copy share link</span>
            <span className="text-[7px] text-lime bg-lime/10 px-1.5 py-0.5 rounded-full">Active</span>
          </button>
          {members.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-2.5">
              <div className="relative">
                <div className="size-8 rounded-full bg-gradient-to-br from-gold/20 to-primary/20 flex items-center justify-center text-[10px] font-bold text-foreground/60">{m.avatar}</div>
                <div className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[oklch(0.11_0.01_265)] ${m.online ? "bg-lime" : "bg-muted-foreground/20"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-bold text-foreground/70">{m.name}</p>
                <p className="text-[7px] text-muted-foreground/40">{m.email}</p>
              </div>
              <span className={`text-[7px] px-1.5 py-0.5 rounded-full font-bold ${m.role === "owner" ? "bg-gold/10 text-gold" : m.role === "editor" ? "bg-teal/10 text-teal" : "bg-muted-foreground/10 text-muted-foreground/50"}`}>{m.role}</span>
            </div>
          ))}
        </div>
      )}

      {/* Activity */}
      {activeTab === "activity" && (
        <div className="px-4 py-3 space-y-1.5">
          {activity.map((a) => (
            <div key={a.id} className="flex items-start gap-2.5 py-2 border-b border-border/10 last:border-0">
              <div className="size-6 rounded-full bg-[oklch(0.14_0.01_265)] flex items-center justify-center text-[8px] font-bold text-foreground/40 shrink-0">{a.user[0]}</div>
              <div className="flex-1">
                <p className="text-[9px] text-foreground/60"><span className="font-bold">{a.user}</span> {a.action}</p>
                <p className="text-[7px] text-muted-foreground/30 mt-0.5">{a.time}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Settings */}
      {activeTab === "settings" && (
        <div className="px-4 py-3 space-y-2">
          {[
            { label: "Allow real-time sync", on: true },
            { label: "Show collaborator cursors", on: true },
            { label: "Auto-save conflict resolution", on: true },
            { label: "Lock tracks when editing", on: false },
          ].map((s) => (
            <div key={s.label} className="flex items-center justify-between rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] px-3 py-2">
              <span className="text-[9px] text-foreground/60">{s.label}</span>
              <div className={`w-7 h-3.5 rounded-full transition-all relative ${s.on ? "bg-gold" : "bg-[oklch(0.22_0.01_265)]"}`}>
                <div className={`absolute top-0.5 size-2.5 rounded-full bg-white shadow transition-all ${s.on ? "left-3.5" : "left-0.5"}`} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
