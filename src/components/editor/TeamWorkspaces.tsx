import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Users, UserPlus, Shield, Folder, Settings, Crown, Edit3, Eye, Lock, Mail } from "lucide-react";

type Tab = "members" | "projects" | "assets" | "settings";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "editor" | "viewer";
  avatar: string;
  online: boolean;
  lastActive: string;
}

const TEAM_MEMBERS: TeamMember[] = [
  { id: "1", name: "You", email: "you@vorzeliqzy.com", role: "owner", avatar: "👤", online: true, lastActive: "now" },
  { id: "2", name: "Alex Chen", email: "alex@example.com", role: "admin", avatar: "🧑", online: true, lastActive: "2m ago" },
  { id: "3", name: "Sarah Kim", email: "sarah@example.com", role: "editor", avatar: "👩", online: false, lastActive: "1h ago" },
  { id: "4", name: "Marcus Lee", email: "marcus@example.com", role: "editor", avatar: "🧔", online: true, lastActive: "5m ago" },
  { id: "5", name: "Jamie Park", email: "jamie@example.com", role: "viewer", avatar: "👱", online: false, lastActive: "3d ago" },
];

const ROLE_PERMISSIONS: Record<string, { label: string; color: string; perms: string[] }> = {
  owner: { label: "Owner", color: "text-amber-400", perms: ["Full access", "Manage team", "Billing", "Delete workspace"] },
  admin: { label: "Admin", color: "text-blue-400", perms: ["Edit all projects", "Manage members", "Upload assets", "Export"] },
  editor: { label: "Editor", color: "text-green-400", perms: ["Edit assigned projects", "Upload assets", "Comment", "Export"] },
  viewer: { label: "Viewer", color: "text-gray-400", perms: ["View projects", "Comment", "Download exports"] },
};

const SHARED_PROJECTS = [
  { name: "Brand Campaign Q3", members: 3, updated: "2h ago", status: "active" },
  { name: "Product Launch Video", members: 5, updated: "1d ago", status: "active" },
  { name: "Social Media Pack", members: 2, updated: "3d ago", status: "draft" },
];

const SHARED_ASSETS = [
  { name: "Logo_Hero.png", type: "Image", addedBy: "Alex", count: 12 },
  { name: "Brand_Guide.pdf", type: "Document", addedBy: "Sarah", count: 5 },
  { name: "Intro_Template.vz", type: "Template", addedBy: "You", count: 8 },
  { name: "SFX_Pack.zip", type: "Audio", addedBy: "Marcus", count: 24 },
  { name: "Color_Presets.vz", type: "Preset", addedBy: "Alex", count: 16 },
];

const ROLE_COLORS: Record<string, string> = {
  owner: "bg-amber-500/15 text-amber-400",
  admin: "bg-blue-500/15 text-blue-400",
  editor: "bg-green-500/15 text-green-400",
  viewer: "bg-gray-500/15 text-gray-400",
};

export default function TeamWorkspaces() {
  const { setActivePanel } = useEditor();
  const [tab, setTab] = useState<Tab>("members");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"editor" | "viewer">("editor");

  const tabs: { key: Tab; label: string; icon: typeof Users }[] = [
    { key: "members", label: "Members", icon: Users },
    { key: "projects", label: "Projects", icon: Folder },
    { key: "assets", label: "Assets", icon: Folder },
    { key: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500/20 to-blue-600/20 flex items-center justify-center">
            <Users size={16} className="text-indigo-400" />
          </div>
          <span className="text-white font-semibold text-sm">Team Workspace</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400 font-medium">PREMIUM+</span>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1 border-b border-[#1a1a1a]">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
              tab === t.key
                ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5"
            }`}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {tab === "members" && (
          <>
            {/* Invite */}
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Invite Member</p>
              <div className="flex gap-2">
                <input
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Email address"
                  className="flex-1 bg-[#0a0a0a] border border-[#222] rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-gray-600 focus:border-indigo-500/50 focus:outline-none"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as "editor" | "viewer")}
                  className="bg-[#0a0a0a] border border-[#222] rounded-lg px-2 py-1.5 text-xs text-gray-300 focus:outline-none"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button className="px-3 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 text-xs font-medium hover:bg-indigo-500/30 transition-all">
                  <Mail size={14} />
                </button>
              </div>
            </div>

            {/* Members list */}
            <div className="space-y-2">
              {TEAM_MEMBERS.map((m) => (
                <div key={m.id} className="bg-[#111] rounded-xl border border-[#222] p-3 flex items-center gap-3">
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full bg-[#1a1a1a] flex items-center justify-center text-lg">{m.avatar}</div>
                    <div className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#111] ${m.online ? "bg-green-400" : "bg-gray-600"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-white font-medium">{m.name}</p>
                      {m.role === "owner" && <Crown size={10} className="text-amber-400" />}
                    </div>
                    <p className="text-[10px] text-gray-500">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[m.role] ?? "text-gray-400"}`}>
                      {ROLE_PERMISSIONS[m.role]?.label ?? m.role}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Permissions */}
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Role Permissions</p>
              {Object.entries(ROLE_PERMISSIONS).map(([role, info]) => (
                <div key={role} className="py-2 border-b border-[#1a1a1a] last:border-b-0">
                  <p className={`text-[11px] font-medium ${info.color} mb-1`}>{info.label}</p>
                  <div className="flex flex-wrap gap-1">
                    {info.perms.map((p) => (
                      <span key={p} className="text-[9px] px-1.5 py-0.5 rounded bg-[#0a0a0a] text-gray-500">{p}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "projects" && (
          <div className="space-y-2">
            {SHARED_PROJECTS.map((p, i) => (
              <div key={i} className="bg-[#111] rounded-xl border border-[#222] p-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                    <Folder size={18} className="text-indigo-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-white font-medium">{p.name}</p>
                    <p className="text-[10px] text-gray-500">{p.members} members · {p.updated}</p>
                  </div>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-medium ${p.status === "active" ? "bg-green-500/15 text-green-400" : "bg-gray-500/15 text-gray-400"}`}>
                    {p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "assets" && (
          <div className="space-y-2">
            {SHARED_ASSETS.map((a, i) => (
              <div key={i} className="bg-[#111] rounded-xl border border-[#222] p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#1a1a1a] flex items-center justify-center">
                  <Folder size={16} className="text-gray-400" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-white font-medium">{a.name}</p>
                  <p className="text-[10px] text-gray-500">{a.type} · Added by {a.addedBy}</p>
                </div>
                <span className="text-[10px] text-gray-500">{a.count} items</span>
              </div>
            ))}
          </div>
        )}

        {tab === "settings" && (
          <div className="space-y-3">
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Workspace Settings</p>
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] text-gray-400 block mb-1">Workspace Name</label>
                  <input defaultValue="My Creative Team" className="w-full bg-[#0a0a0a] border border-[#222] rounded-lg px-3 py-1.5 text-xs text-white focus:border-indigo-500/50 focus:outline-none" />
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-white">Allow external sharing</p>
                    <p className="text-[10px] text-gray-500">Let viewers share project links</p>
                  </div>
                  <div className="w-9 h-5 bg-indigo-500/30 rounded-full relative cursor-pointer">
                    <div className="absolute right-0.5 top-0.5 w-4 h-4 bg-indigo-400 rounded-full" />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-white">Require approval for exports</p>
                    <p className="text-[10px] text-gray-500">Admin must approve before export</p>
                  </div>
                  <div className="w-9 h-5 bg-[#222] rounded-full relative cursor-pointer">
                    <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-gray-500 rounded-full" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
