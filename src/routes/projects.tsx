import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import {
  Trash2, Plus, HardDrive, Clock, Search, Star, Archive, ArchiveRestore,
  FolderOpen, Copy, MoreHorizontal, Check, X, FolderPlus, ChevronRight,
  SortAsc, SortDesc, Grid3X3, List, ArrowUpDown,
} from "lucide-react";
import { AppShell, ScreenHeader, FreeBadge } from "@/components/AppShell";
import {
  getAllProjects, searchProjects, deleteProject, duplicateProject,
  toggleFavorite, archiveProject, restoreProject, renameProject,
  createFolder, getAllFolders, moveToFolder, deleteFolder,
  type ProjectMeta, type ProjectFolder, type SortField, type SortDir,
} from "@/lib/project-store";

export const Route = createFileRoute("/projects")({
  head: () => ({
    meta: [
      { title: "Projects — Vorzeliqzy" },
      { name: "description", content: "Manage your Vorzeliqzy projects — search, favorite, duplicate, archive and organize." },
    ],
  }),
  component: ProjectsScreen,
});

type Filter = "Active" | "Favorites" | "Recently edited" | "Archived";

const SORT_OPTIONS: { field: SortField; label: string }[] = [
  { field: "updatedAt", label: "Recently edited" },
  { field: "createdAt", label: "Recently created" },
  { field: "name", label: "Name" },
  { field: "duration", label: "Duration" },
];

function ProjectsScreen() {
  const [projects, setProjects] = useState<ProjectMeta[]>([]);
  const [folders, setFolders] = useState<ProjectFolder[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("Active");
  const [sortField, setSortField] = useState<SortField>("updatedAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [confirmDelete, setConfirmDelete] = useState<ProjectMeta | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<string | null>(null);

  useEffect(() => {
    setProjects(getAllProjects());
    setFolders(getAllFolders());
  }, []);

  const refresh = () => {
    setProjects(getAllProjects());
    setFolders(getAllFolders());
  };

  const visible = useMemo(() => {
    let list = projects;
    if (filter === "Archived") list = list.filter((p) => p.archived);
    else list = list.filter((p) => !p.archived);
    if (filter === "Favorites") list = list.filter((p) => p.favorite);
    if (filter === "Recently edited") list = list.filter((p) => Date.now() - p.updatedAt < 7 * 24 * 60 * 60 * 1000);
    if (activeFolder) list = list.filter((p) => p.folderId === activeFolder);
    else if (filter !== "Archived" && filter !== "Favorites") list = list.filter((p) => !p.folderId || activeFolder === null);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)));
    }
    list = [...list].sort((a, b) => {
      const av = a[sortField] ?? "";
      const bv = b[sortField] ?? "";
      if (typeof av === "string" && typeof bv === "string") return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });
    return list;
  }, [projects, query, filter, sortField, sortDir, activeFolder]);

  const totalBytes = projects.filter((p) => !p.archived).reduce((n, p) => n + p.mediaSize, 0);
  const totalProjects = projects.filter((p) => !p.archived).length;

  const handleDuplicate = (id: string) => {
    duplicateProject(id);
    refresh();
    setContextMenu(null);
  };

  const handleDelete = (id: string) => {
    deleteProject(id);
    setConfirmDelete(null);
    refresh();
  };

  const handleFavorite = (id: string) => {
    toggleFavorite(id);
    refresh();
  };

  const handleArchive = (id: string) => {
    archiveProject(id);
    refresh();
    setContextMenu(null);
  };

  const handleRestore = (id: string) => {
    restoreProject(id);
    refresh();
  };

  const startRename = (p: ProjectMeta) => {
    setRenamingId(p.id);
    setRenameValue(p.name);
    setContextMenu(null);
  };

  const confirmRename = () => {
    if (renamingId && renameValue.trim()) {
      renameProject(renamingId, renameValue.trim());
      refresh();
    }
    setRenamingId(null);
  };

  const handleNewFolder = () => {
    if (newFolderName.trim()) {
      createFolder(newFolderName.trim());
      setNewFolderName("");
      setShowNewFolder(false);
      refresh();
    }
  };

  const formatTime = (ts: number) => {
    const diff = Date.now() - ts;
    if (diff < 60000) return "Just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return new Date(ts).toLocaleDateString();
  };

  return (
    <AppShell>
      <div className="vz-page-enter">
        <ScreenHeader
          title="Projects"
          subtitle={`${totalProjects} projects · ${folders.length} folders`}
          action={
            <Link to="/edit" className="vz-btn-gold inline-flex min-h-11 items-center gap-1.5 px-3 text-xs">
              <Plus className="size-4" /> New
            </Link>
          }
        />

        {/* Search + Sort bar */}
        <div className="px-4 space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 rounded-xl bg-surface border border-border px-3 py-2">
              <Search className="size-4 text-muted-foreground" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects..." className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
            </div>
            <button type="button" onClick={() => setSortDir(sortDir === "asc" ? "desc" : "asc")} className="grid size-10 place-items-center rounded-xl border border-border bg-surface text-muted-foreground hover:text-foreground">
              {sortDir === "asc" ? <SortAsc className="size-4" /> : <SortDesc className="size-4" />}
            </button>
            <button type="button" onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")} className="grid size-10 place-items-center rounded-xl border border-border bg-surface text-muted-foreground hover:text-foreground">
              {viewMode === "grid" ? <List className="size-4" /> : <Grid3X3 className="size-4" />}
            </button>
          </div>

          {/* Sort options */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {SORT_OPTIONS.map((opt) => (
              <button key={opt.field} type="button" onClick={() => setSortField(opt.field)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold transition-all ${sortField === opt.field ? "bg-primary text-primary-foreground" : "bg-surface border border-border text-muted-foreground hover:text-foreground"}`}>
                {opt.label}
              </button>
            ))}
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1.5">
            {(["Active", "Favorites", "Recently edited", "Archived"] as Filter[]).map((f) => (
              <button key={f} type="button" onClick={() => { setFilter(f); setActiveFolder(null); }}
                className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition-all ${filter === f ? "bg-primary text-primary-foreground" : "bg-surface border border-border text-muted-foreground hover:text-foreground"}`}>
                {f === "Favorites" && <Star className="size-3 inline mr-1" />}
                {f === "Archived" && <Archive className="size-3 inline mr-1" />}
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Folders */}
        {filter === "Active" && (
          <div className="px-4 mt-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">Folders</h3>
              <button type="button" onClick={() => setShowNewFolder(!showNewFolder)} className="flex items-center gap-1 text-[10px] font-semibold text-primary">
                <FolderPlus className="size-3" /> New
              </button>
            </div>
            {showNewFolder && (
              <div className="flex items-center gap-2 mb-2">
                <input autoFocus value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleNewFolder()}
                  placeholder="Folder name..." className="flex-1 vz-input px-3 py-2 text-sm" />
                <button type="button" onClick={handleNewFolder} className="size-8 grid place-items-center rounded-lg bg-primary text-primary-foreground"><Check className="size-4" /></button>
                <button type="button" onClick={() => setShowNewFolder(false)} className="size-8 grid place-items-center rounded-lg bg-surface text-muted-foreground"><X className="size-4" /></button>
              </div>
            )}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {activeFolder && (
                <button type="button" onClick={() => setActiveFolder(null)}
                  className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-[10px] font-semibold text-muted-foreground hover:text-foreground shrink-0">
                  <ArrowUpDown className="size-3" /> All
                </button>
              )}
              {folders.map((f) => (
                <button key={f.id} type="button" onClick={() => setActiveFolder(activeFolder === f.id ? null : f.id)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[10px] font-semibold shrink-0 transition-all ${activeFolder === f.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface text-muted-foreground hover:text-foreground"}`}>
                  <FolderOpen className="size-3" />
                  {f.name}
                </button>
              ))}
              {folders.length === 0 && !showNewFolder && (
                <p className="text-[10px] text-muted-foreground/50 py-1">No folders yet</p>
              )}
            </div>
          </div>
        )}

        {/* Projects Grid/List */}
        <div className="px-4 mt-4 pb-6">
          {visible.length === 0 ? (
            <div className="text-center py-12">
              <FolderOpen className="size-10 text-muted-foreground/20 mx-auto mb-3" />
              <p className="text-sm font-semibold text-muted-foreground/50">
                {filter === "Archived" ? "No archived projects" : filter === "Favorites" ? "No favorite projects" : "No projects yet"}
              </p>
              <p className="text-[11px] text-muted-foreground/30 mt-1">
                {filter === "Active" ? "Create your first project to get started" : "Try a different filter"}
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-2 gap-3">
              {visible.map((p) => (
                <div key={p.id} className="vz-card overflow-hidden vz-card-enter relative group">
                  {/* Thumbnail */}
                  <Link to="/edit" className="block h-28 bg-surface-raised relative">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
                    <div className="absolute bottom-2 left-2 flex items-center gap-1">
                      <span className="text-[8px] rounded bg-black/60 px-1.5 py-0.5 text-white/70 backdrop-blur-sm">{p.ratio}</span>
                      {p.favorite && <Star className="size-3 text-gold fill-gold" />}
                    </div>
                    {p.approvalState !== "draft" && (
                      <span className={`absolute top-2 right-2 text-[7px] rounded px-1.5 py-0.5 font-bold backdrop-blur-sm ${
                        p.approvalState === "approved" ? "bg-lime/20 text-lime" :
                        p.approvalState === "final" ? "bg-primary/20 text-primary" :
                        p.approvalState === "review" ? "bg-amber-500/20 text-amber-400" :
                        "bg-red-500/20 text-red-400"
                      }`}>{p.approvalState}</span>
                    )}
                  </Link>
                  {/* Info */}
                  <div className="p-2.5">
                    {renamingId === p.id ? (
                      <div className="flex items-center gap-1">
                        <input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && confirmRename()}
                          className="flex-1 bg-transparent text-xs font-semibold outline-none border-b border-primary" onBlur={confirmRename} />
                      </div>
                    ) : (
                      <p className="text-xs font-semibold truncate">{p.name}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground mt-0.5">{formatTime(p.updatedAt)}</p>
                  </div>
                  {/* Context menu button */}
                  <button type="button" onClick={(e) => { e.stopPropagation(); setContextMenu(contextMenu === p.id ? null : p.id); }}
                    className="absolute top-2 left-2 size-6 grid place-items-center rounded-lg bg-black/50 text-white/60 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                    <MoreHorizontal className="size-3" />
                  </button>
                  {/* Context dropdown */}
                  {contextMenu === p.id && (
                    <div className="absolute top-8 left-2 z-50 w-40 rounded-xl border border-border bg-surface shadow-panel p-1">
                      {[
                        { label: "Duplicate", icon: Copy, action: () => handleDuplicate(p.id) },
                        { label: p.favorite ? "Unfavorite" : "Favorite", icon: Star, action: () => { handleFavorite(p.id); setContextMenu(null); } },
                        { label: "Rename", icon: SortAsc, action: () => startRename(p) },
                        { label: p.archived ? "Restore" : "Archive", icon: p.archived ? ArchiveRestore : Archive, action: () => { p.archived ? handleRestore(p.id) : handleArchive(p.id); setContextMenu(null); } },
                        { label: "Delete", icon: Trash2, action: () => { setConfirmDelete(p); setContextMenu(null); }, danger: true },
                      ].map((item) => (
                        <button key={item.label} type="button" onClick={item.action}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[10px] font-medium transition-colors ${item.danger ? "text-red-400 hover:bg-red-500/10" : "text-foreground/70 hover:bg-surface-raised"}`}>
                          <item.icon className="size-3" /> {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              {visible.map((p) => (
                <Link key={p.id} to="/edit" className="vz-card flex items-center gap-3 p-3 vz-card-enter">
                  <div className="size-10 rounded-lg bg-surface-raised shrink-0 flex items-center justify-center">
                    <span className="text-[8px] font-bold text-muted-foreground">{p.ratio}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {p.favorite && <Star className="size-3 text-gold fill-gold" />}
                      <p className="text-xs font-semibold truncate">{p.name}</p>
                    </div>
                    <p className="text-[10px] text-muted-foreground">{formatTime(p.updatedAt)} · {p.ratio}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={(e) => { e.preventDefault(); handleFavorite(p.id); }} className="size-7 grid place-items-center rounded-lg hover:bg-surface-raised text-muted-foreground">
                      <Star className={`size-3 ${p.favorite ? "text-gold fill-gold" : ""}`} />
                    </button>
                    <button type="button" onClick={(e) => { e.preventDefault(); handleDuplicate(p.id); }} className="size-7 grid place-items-center rounded-lg hover:bg-surface-raised text-muted-foreground">
                      <Copy className="size-3" />
                    </button>
                    <button type="button" onClick={(e) => { e.preventDefault(); setConfirmDelete(p); }} className="size-7 grid place-items-center rounded-lg hover:bg-red-500/10 text-muted-foreground hover:text-red-400">
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Storage info */}
        <div className="px-4 pb-6">
          <div className="vz-card p-3 flex items-center gap-2 vz-card-enter">
            <HardDrive className="size-4 text-muted-foreground/40" />
            <span className="text-[10px] text-muted-foreground/50">{totalProjects} projects · ~{Math.round(totalBytes / 1048576)} MB</span>
          </div>
        </div>

        {/* Delete confirmation */}
        {confirmDelete && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setConfirmDelete(null)}>
            <div className="w-full max-w-sm vz-card p-5 vz-card-enter" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-sm font-bold mb-1">Delete project?</h3>
              <p className="text-[11px] text-muted-foreground">"{confirmDelete.name}" will be permanently deleted.</p>
              <div className="flex gap-2 mt-4">
                <button type="button" onClick={() => setConfirmDelete(null)} className="flex-1 rounded-xl border border-border bg-surface py-2.5 text-xs font-semibold">Cancel</button>
                <button type="button" onClick={() => handleDelete(confirmDelete.id)} className="flex-1 rounded-xl bg-red-500 py-2.5 text-xs font-semibold text-white">Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
