/**
 * VZ Animation — production studio screen.
 *
 * This is the reference layout (top bar, tool rail, asset + scene panel,
 * 1080p viewer, multi-track timeline, AI assistant column, render card) wired
 * to the real project: project switching, scene/shot selection, playback,
 * scrubbing, asset previews, and the 150 batch-3 compositing/roto/audio tools
 * inside the Compositing workspace. Controls that genuinely have no engine
 * behind them say so; nothing here is a decorative mock.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bell,
  Camera,
  ChevronDown,
  Clapperboard,
  Copy,
  Crown,
  Download,
  Eye,
  Film,
  Folder,
  Gauge,
  Grid3X3,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Maximize2,
  Music,
  Package,
  Palette,
  Pause,
  Play,
  Plus,
  Scissors,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Type,
  Upload,
  Users,
  Wand2,
  Zap,
} from "lucide-react";
import { getAllAnimProjects, getAnimProject } from "@/lib/animation-studio/store";
import { getAIStatus } from "@/lib/animation-studio/ai-availability";
import { ANIM_FEATURE_REGISTRY } from "@/lib/animation-studio/feature-registry";
import { VzBatch3Panel } from "@/components/vz/VzBatch3Panel";
import { VzBatch4Panel } from "@/components/vz/VzBatch4Panel";
import { VzBatch5Panel } from "@/components/vz/VzBatch5Panel";
import { VzRigToolsPanel } from "@/components/vz/VzRigToolsPanel";
import {
  downloadBlob,
  exportFileName,
  renderSceneToWebm,
  supportedVideoMime,
  type RenderResult,
  type RenderShot,
} from "@/lib/animation-studio/export-video";
import { PROJECT_UPDATED_EVENT } from "@/lib/vz-batch3/persist";

/* ── project shape used by the screen ─────────────────────────────────── */

interface Shot {
  id: string;
  name: string;
  duration: number;
  characters: number;
  layers: string[];
  /** Asset/character ids referenced by the shot's stage, image lookup order. */
  layerRefs: string[];
  hasCamera: boolean;
  environment: string;
}
interface Scene {
  id: string;
  name: string;
  duration: number;
  shots: Shot[];
}
interface StudioProject {
  id: string;
  name: string;
  fps: number;
  scenes: Scene[];
  images: Array<{ id: string; name: string; src: string }>;
  audio: number;
  characters: number;
  updatedAt: number;
}

const PROJECT_KEY = "vz.batch3.project";

function toStudioProject(raw: ReturnType<typeof getAnimProject>): StudioProject | null {
  if (!raw) return null;
  const scenes: Scene[] = (raw.scenes ?? []).map((scene) => {
    const shots: Shot[] = (scene.shots ?? []).map((shot) => ({
      id: shot.id,
      name: shot.name || shot.id,
      duration: Math.max(0.5, shot.duration ?? 2),
      characters: shot.characterIds?.length ?? 0,
      layers: (shot.layers ?? []).map((l, i) => l.name || `Layer ${i + 1}`),
      layerRefs: [
        ...(shot.layers ?? []).map((l) => l.refId),
        ...(shot.stage?.items ?? []).map((item) => item.refId),
      ].filter((ref): ref is string => typeof ref === "string" && ref.length > 0),
      hasCamera: (shot.stage?.camera?.keys?.length ?? 0) > 1,
      environment: shot.environment ?? "",
    }));
    return { id: scene.id, name: scene.name, duration: shots.reduce((n, s) => n + s.duration, 0), shots };
  });
  const images = (raw.assets ?? [])
    .filter((a) => a.kind !== "audio" && typeof a.data === "string" && a.data.startsWith("data:image"))
    .map((a) => ({ id: a.id, name: a.name, src: a.data as string }));
  return {
    id: raw.meta.id,
    name: raw.meta.name,
    fps: raw.meta.fps || 24,
    scenes,
    images,
    audio: (raw.assets ?? []).filter((a) => a.kind === "audio").length,
    characters: (raw.characters ?? []).length,
    updatedAt: raw.meta.updatedAt,
  };
}

/**
 * Resolve a stage image for a shot: its environment first, then whatever its
 * layers/stage items reference. Returns null when the shot has no image, so
 * callers can say so instead of showing an unrelated picture silently.
 */
function findShotImage(project: StudioProject | null, ref: string | null | undefined): StudioProject["images"][number] | null {
  if (!project || !ref) return null;
  const key = ref.trim();
  if (!key) return null;
  return (
    project.images.find((asset) => asset.id === key) ??
    project.images.find((asset) => asset.name === key) ??
    null
  );
}

function shotImage(project: StudioProject | null, shot: Shot | null): StudioProject["images"][number] | null {
  if (!project || !shot) return null;
  const direct = findShotImage(project, shot.environment);
  if (direct) return direct;
  for (const ref of shot.layerRefs) {
    const asset = findShotImage(project, ref);
    if (asset) return asset;
  }
  return null;
}

function useStudioProjects() {
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [projectId, setProjectId] = useState<string>("");

  const reload = useCallback(() => {
    const metas = getAllAnimProjects();
    const loaded = metas
      .map((m) => toStudioProject(getAnimProject(m.id)))
      .filter((p): p is StudioProject => !!p);
    setProjects(loaded);
    setProjectId((current) => {
      if (current && loaded.some((p) => p.id === current)) return current;
      let stored = "";
      try {
        const raw = window.localStorage.getItem(PROJECT_KEY);
        if (raw) stored = String(JSON.parse(raw));
      } catch {
        /* unreadable preference */
      }
      const chosen = loaded.find((p) => p.id === stored) ?? [...loaded].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      return chosen?.id ?? "";
    });
  }, []);

  useEffect(() => {
    reload();
    /* Re-read after any tool saves an asset, or another tab writes the project. */
    const onUpdate = () => reload();
    window.addEventListener(PROJECT_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(PROJECT_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [reload]);

  const select = useCallback((id: string) => {
    setProjectId(id);
    try {
      window.localStorage.setItem(PROJECT_KEY, JSON.stringify(id));
    } catch {
      /* storage blocked */
    }
  }, []);

  const project = projects.find((p) => p.id === projectId) ?? null;
  return { projects, project, select, reload };
}

/* ── helpers ──────────────────────────────────────────────────────────── */

const timecode = (seconds: number, fps: number) => {
  const safe = Math.max(0, seconds);
  const whole = Math.floor(safe);
  const frames = Math.min(Math.max(fps - 1, 0), Math.round((safe - whole) * fps));
  return [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60, frames]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};

type WorkspaceId = "edit" | "animate" | "blender" | "compositing" | "pipeline" | "collab" | "rigtools" | "ai";

const WORKSPACES: Array<{ id: WorkspaceId; label: string }> = [
  { id: "edit", label: "Edit" },
  { id: "animate", label: "Animate" },
  { id: "blender", label: "Blender" },
  { id: "compositing", label: "Compositing" },
  { id: "pipeline", label: "Film & Render" },
  { id: "collab", label: "Team & QA" },
  { id: "rigtools", label: "Rig Tools" },
  { id: "ai", label: "AI Director" },
];

const QUICK_TOOLS: Array<{ id: string; label: string; icon: typeof Scissors }> = [
  { id: "S1336", label: "Transform", icon: Scissors },
  { id: "S1302", label: "Layers", icon: Copy },
  { id: "S1317", label: "Blend", icon: Grid3X3 },
  { id: "S1341", label: "Sequence", icon: Film },
  { id: "S1415", label: "Speed", icon: Gauge },
  { id: "S1303", label: "Color", icon: Palette },
  { id: "S1345", label: "Motion", icon: Wand2 },
  { id: "S1439", label: "Audio out", icon: Upload },
];

/* ── header ───────────────────────────────────────────────────────────── */

function Header({ project }: { project: StudioProject | null }) {
  const nav = [
    { icon: Clapperboard, label: "Studio", to: "/vz-animation-studio", active: true },
    { icon: Wand2, label: "AI Tools", to: "/ai" },
    { icon: LayoutTemplate, label: "Templates", to: "/templates" },
    { icon: Package, label: "Assets", to: "/assets" },
    { icon: Store, label: "Marketplace", to: "/marketplace" },
    { icon: Film, label: "Render", to: "/edit" },
  ];
  return (
    <header className="flex h-13 shrink-0 items-center gap-2 border-b border-violet-500/15 bg-[#0a0514]/95 px-2 sm:px-3">
      <div className="flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-[0_0_22px_-4px_rgba(168,85,247,0.9)]">
          <span className="text-[11px] font-black tracking-tight">VZ</span>
        </div>
        <div className="hidden leading-tight sm:block">
          <p className="text-[12px] font-semibold">VZ Animation</p>
          <p className="text-[8px] text-white/40">Create · Animate · Inspire</p>
        </div>
      </div>

      {project && (
        <span className="ml-1 flex max-w-[150px] items-center gap-1.5 rounded-lg border border-violet-500/20 bg-[#150c26] px-2 py-1 text-[10px] text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="truncate">{project.name}</span>
        </span>
      )}

      <nav className="ml-2 hidden items-center gap-0.5 lg:flex">
        {nav.map(({ icon: Icon, label, to, active }) => (
          <Link
            key={label}
            to={to}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] transition ${
              active
                ? "bg-gradient-to-b from-violet-600 to-violet-700 text-white shadow-[0_0_20px_-6px_rgba(139,92,246,1)]"
                : "text-white/60 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <Link
          to="/premium"
          className="hidden items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1.5 text-[11px] font-medium shadow-[0_0_24px_-8px_rgba(192,38,211,1)] sm:flex"
        >
          <Crown className="h-3.5 w-3.5" /> Upgrade
        </Link>
        <Link
          to="/notifications"
          aria-label="Notifications"
          className="grid h-7 w-7 place-items-center rounded-lg text-white/70 hover:bg-white/5"
        >
          <Bell className="h-4 w-4" />
        </Link>
        <Link
          to="/settings"
          aria-label="Settings"
          className="grid h-7 w-7 place-items-center rounded-full border border-violet-400/40 bg-gradient-to-br from-violet-500/40 to-fuchsia-500/40"
        >
          <Settings className="h-3.5 w-3.5" />
        </Link>
      </div>
    </header>
  );
}

/* ── workspace bar ────────────────────────────────────────────────────── */

function WorkspaceBar({
  workspace,
  setWorkspace,
  project,
  onOpenScenes,
}: {
  workspace: WorkspaceId;
  setWorkspace: (w: WorkspaceId) => void;
  project: StudioProject | null;
  onOpenScenes: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 border-b border-violet-500/10 bg-[#08040f] px-2 py-1.5">
      <button
        type="button"
        onClick={onOpenScenes}
        className="flex max-w-[160px] items-center gap-1.5 rounded-lg border border-violet-500/20 bg-[#120a20] px-2 py-1 text-[10px] text-white/70 lg:hidden"
      >
        <Clapperboard className="h-3 w-3 text-violet-300" />
        <span className="truncate">Scenes</span>
      </button>
      <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-violet-500/15 bg-[#0a0514] p-0.5">
        {WORKSPACES.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => setWorkspace(w.id)}
            aria-pressed={workspace === w.id}
            className={`shrink-0 rounded-md px-2 py-1 text-[10px] ${
              workspace === w.id ? "bg-violet-600 text-white" : "text-white/50 hover:text-white"
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>
      <span className="ml-auto hidden items-center gap-1.5 text-[9px] text-white/40 sm:flex">
        <span className="rounded bg-[#120a20] px-1.5 py-0.5">{project?.fps ?? 24} fps</span>
        <span className="rounded bg-[#120a20] px-1.5 py-0.5">16:9</span>
        <span className="rounded bg-[#120a20] px-1.5 py-0.5">{project?.scenes.length ?? 0} scenes</span>
      </span>
    </div>
  );
}

/* ── rail ─────────────────────────────────────────────────────────────── */

function Rail({ onCompositing }: { onCompositing: () => void }) {
  const items = [
    { icon: Home, label: "Home", to: "/" },
    { icon: Folder, label: "Projects", to: "/projects" },
    { icon: Play, label: "Studio", to: "/vz-animation-studio", active: true },
    { icon: Layers, label: "Layers", action: onCompositing },
    { icon: Type, label: "Text", action: onCompositing },
    { icon: Music, label: "Audio", action: onCompositing },
    { icon: Star, label: "Favourites", to: "/library" },
    { icon: Grid3X3, label: "Assets", to: "/assets" },
  ];
  return (
    <aside className="hidden w-11 shrink-0 flex-col items-center gap-1 border-r border-violet-500/15 bg-[#0a0514] py-2 md:flex">
      {items.map(({ icon: Icon, label, to, action, active }) =>
        to ? (
          <Link
            key={label}
            to={to}
            aria-label={label}
            title={label}
            className={`grid h-8 w-8 place-items-center rounded-lg transition ${
              active
                ? "bg-violet-600/25 text-violet-200 shadow-[inset_0_0_0_1px_rgba(167,139,250,0.45)]"
                : "text-white/45 hover:bg-white/5 hover:text-white/80"
            }`}
          >
            <Icon className="h-4 w-4" />
          </Link>
        ) : (
          <button
            key={label}
            type="button"
            onClick={action}
            aria-label={label}
            title={label}
            className="grid h-8 w-8 place-items-center rounded-lg text-white/45 transition hover:bg-white/5 hover:text-white/80"
          >
            <Icon className="h-4 w-4" />
          </button>
        ),
      )}
    </aside>
  );
}

/* ── left panel ───────────────────────────────────────────────────────── */

function AssetsPanel({
  project,
  activeSceneId,
  onSelectScene,
  onOpenScenes,
}: {
  project: StudioProject | null;
  activeSceneId: string | null;
  onSelectScene: (id: string) => void;
  onOpenScenes: () => void;
}) {
  const [query, setQuery] = useState("");
  const images = (project?.images ?? []).filter((a) => a.name.toLowerCase().includes(query.toLowerCase()));
  const assetCount = project ? project.images.length + project.audio + project.characters : 0;
  return (
    <section className="hidden w-[220px] shrink-0 flex-col gap-2 overflow-y-auto border-r border-violet-500/15 bg-[#0a0514] px-2 pb-2 md:flex">
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-violet-500/15 bg-[#0d0719] p-1">
        {[
          { icon: ImageIcon, label: "Media", active: true },
          { icon: Grid3X3, label: "Elements" },
          { icon: Sparkles, label: "Effects" },
          { icon: Wand2, label: "AI" },
        ].map(({ icon: Icon, label, active }) => (
          <span
            key={label}
            className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[9px] ${
              active ? "bg-violet-600/25 text-violet-100" : "text-white/45"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </span>
        ))}
      </div>

      <div className="space-y-0.5">
        <div className="flex items-center gap-2 rounded-lg bg-violet-600/20 px-2 py-1.5 text-[11px] text-white">
          <Folder className="h-3.5 w-3.5 text-violet-300" />
          Project Assets
          <span className="ml-auto rounded bg-violet-500/20 px-1.5 py-0.5 text-[9px] text-violet-200">{assetCount}</span>
        </div>
        {[
          { icon: Package, label: "Stock Library" },
          { icon: Sparkles, label: "Generated Assets" },
          { icon: Layers, label: "My Library" },
          { icon: Star, label: "Favorites" },
        ].map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] text-white/60">
            <Icon className="h-3.5 w-3.5 text-white/40" />
            {label}
          </div>
        ))}
      </div>

      <label className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/35" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search assets…"
          className="w-full rounded-lg border border-violet-500/15 bg-[#120a20] py-1.5 pl-7 pr-2 text-[11px] text-white/80 outline-none placeholder:text-white/30"
        />
      </label>

      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-1.5">
          {images.slice(0, 6).map((a) => (
            <figure key={a.id} className="overflow-hidden rounded-lg border border-violet-500/15 bg-[#120a20]">
              <div className="relative aspect-[16/10]">
                <img src={a.src} alt={a.name} className="h-full w-full object-cover" />
              </div>
              <figcaption className="truncate px-1.5 py-1 text-[9px] text-white/55">{a.name}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-white/10 px-2 py-3 text-[10px] leading-snug text-white/40">
          {project
            ? "This project has no image assets yet. Add one in Animation Studio → Assets."
            : "No project open. Create one in Animation Studio to see real assets here."}
        </p>
      )}

      <div className="mt-1 flex items-center justify-between">
        <p className="text-[11px] font-medium text-white/80">Scene Manager</p>
        <button type="button" onClick={onOpenScenes} className="flex items-center gap-0.5 text-[9px] text-violet-300">
          <Plus className="h-3 w-3" /> Manage
        </button>
      </div>
      <div className="space-y-1">
        {(project?.scenes ?? []).slice(0, 6).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelectScene(s.id)}
            aria-pressed={s.id === activeSceneId}
            className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
              s.id === activeSceneId
                ? "border-violet-400/40 bg-violet-600/20 text-white"
                : "border-white/5 bg-[#0d0719] text-white/55 hover:border-violet-400/25"
            }`}
          >
            <span className="grid h-4 w-4 place-items-center rounded-sm bg-violet-500/25 text-[8px] text-violet-200">▣</span>
            <span className="truncate">{s.name}</span>
            <span className="ml-auto font-mono text-[8px] text-white/30">{Math.round(s.duration)}s</span>
            <Eye className="h-3 w-3 text-white/35" />
          </button>
        ))}
        {!project && <p className="px-1 text-[10px] text-white/35">No scenes until a project is open.</p>}
      </div>
      <Link
        to="/animation"
        className="flex items-center gap-1.5 rounded-lg border border-dashed border-violet-500/25 px-2 py-1.5 text-[10px] text-violet-300/80"
      >
        <Plus className="h-3 w-3" /> Open Animation Studio
      </Link>
    </section>
  );
}

/* ── stage + transport + timeline ─────────────────────────────────────── */

interface Clip {
  label: string;
  start: number;
  width: number;
  shotId: string;
  tone: "violet" | "purple" | "cyan" | "audio" | "image";
}

function buildTracks(scene: Scene | null, hasAudio: boolean): Array<{ name: string; icon: typeof Users; clips: Clip[] }> {
  const rows = {
    character: [] as Clip[],
    effects: [] as Clip[],
    camera: [] as Clip[],
    audio: [] as Clip[],
    background: [] as Clip[],
  };
  if (scene) {
    const total = Math.max(0.1, scene.duration);
    let cursor = 0;
    for (const shot of scene.shots) {
      const start = (cursor / total) * 100;
      const width = Math.max(3, (shot.duration / total) * 100);
      cursor += shot.duration;
      rows.character.push({ label: shot.layers[0] ?? shot.name, start, width, shotId: shot.id, tone: "violet" });
      if (shot.layers[1]) rows.effects.push({ label: shot.layers[1], start, width, shotId: shot.id, tone: "purple" });
      if (shot.hasCamera) rows.camera.push({ label: "Camera", start, width, shotId: shot.id, tone: "cyan" });
      if (shot.environment) rows.background.push({ label: shot.environment, start, width, shotId: shot.id, tone: "image" });
    }
    if (hasAudio) rows.audio = [{ label: "Dialogue", start: 0, width: 100, shotId: scene.shots[0]?.id ?? "", tone: "audio" }];
    if (rows.background.length === 0 && scene.shots[0]) {
      rows.background = [{ label: "Background", start: 0, width: 100, shotId: scene.shots[0].id, tone: "image" }];
    }
  }
  return [
    { name: "Character", icon: Users, clips: rows.character },
    { name: "Effects", icon: Sparkles, clips: rows.effects },
    { name: "Camera", icon: Camera, clips: rows.camera },
    { name: "Audio", icon: Music, clips: rows.audio },
    { name: "Background", icon: ImageIcon, clips: rows.background },
  ];
}

function Viewer({
  project,
  scene,
  shot,
  stageImage,
  stageNote,
  time,
  setTime,
  playing,
  togglePlay,
}: {
  project: StudioProject | null;
  scene: Scene | null;
  shot: Shot | null;
  stageImage: string | null;
  stageNote: string | null;
  time: number;
  setTime: (t: number) => void;
  playing: boolean;
  togglePlay: () => void;
}) {
  const duration = Math.max(0.5, scene?.duration ?? 4);
  const progress = Math.min(100, (time / duration) * 100);
  const stage = stageImage;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex h-8 shrink-0 items-center gap-2 rounded-lg border border-violet-500/15 bg-[#0d0719] px-2 text-[9px] text-white/45">
        <span className="rounded bg-[#0a0514] px-1.5 py-0.5">1080p</span>
        <span className="flex items-center gap-1">
          <Maximize2 className="h-3 w-3" /> fit
        </span>
        {stageNote && (
          <span className="shrink-0 rounded bg-amber-400/10 px-1 text-[8px] text-amber-300" title="This shot has no background of its own">
            {stageNote}
          </span>
        )}
        <span className="ml-auto truncate">
          {scene ? `${scene.name} · ${shot?.name ?? "no shot"}` : "No scene"}
        </span>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-violet-500/15 bg-black">
        {stage ? (
          <img src={stage} alt={`${project?.name ?? "Project"} stage`} className="h-full w-full object-contain" />
        ) : (
          <div className="grid h-full place-items-center bg-[radial-gradient(60%_60%_at_50%_40%,rgba(124,58,237,0.25),transparent)] px-6 text-center">
            <div>
              <Clapperboard className="mx-auto h-6 w-6 text-violet-300/70" />
              <p className="mt-2 text-[11px] text-white/70">
                {project ? "No stage image in this project yet" : "No project open"}
              </p>
              <p className="mt-1 text-[10px] text-white/40">
                {project
                  ? "Add an image asset in Animation Studio → Assets and it appears here."
                  : "Open Animation Studio and create a project to start."}
              </p>
              <Link
                to="/animation"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-[10px] text-violet-100"
              >
                <Plus className="h-3 w-3" /> Animation Studio
              </Link>
            </div>
          </div>
        )}
        {stage && (
          <div className="pointer-events-none absolute inset-[6%] rounded-sm border border-dashed border-white/25" />
        )}
        <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] text-white/70">
          {shot?.name ?? scene?.name ?? "—"}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2 rounded-lg border border-violet-500/15 bg-[#0d0719] px-2 py-1.5">
        <input
          type="range"
          min={0}
          max={duration}
          step={1 / Math.max(1, project?.fps ?? 24)}
          value={Math.min(time, duration)}
          onChange={(e) => setTime(Number(e.target.value))}
          aria-label="Scrub timeline"
          className="h-1 min-w-0 flex-1 accent-violet-500"
        />
        <button type="button" onClick={() => setTime(0)} aria-label="Go to start" className="text-white/60 hover:text-white">
          <SkipBack className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause" : "Play"}
          className="grid h-7 w-7 place-items-center rounded-full bg-white text-black"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => setTime(Math.min(duration, time + 1 / Math.max(1, project?.fps ?? 24)))}
          aria-label="Next frame"
          className="text-white/60 hover:text-white"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>
        <span className="shrink-0 rounded bg-[#0a0514] px-1.5 py-0.5 font-mono text-[9px] text-white/60">
          {timecode(time, project?.fps ?? 24)} / {timecode(duration, project?.fps ?? 24)}
        </span>
        <span className="hidden shrink-0 text-[9px] text-white/35 sm:block">{Math.round(progress)}%</span>
      </div>
    </div>
  );
}

function Timeline({
  scene,
  tracks,
  time,
  duration,
  fps,
  onSeek,
  onSelectShot,
  activeShotId,
  hasAudio,
}: {
  scene: Scene | null;
  tracks: ReturnType<typeof buildTracks>;
  time: number;
  duration: number;
  fps: number;
  onSeek: (t: number) => void;
  onSelectShot: (id: string) => void;
  activeShotId: string | null;
  hasAudio: boolean;
}) {
  const progress = Math.min(100, (time / Math.max(0.5, duration)) * 100);
  const ticks = Array.from({ length: 7 }, (_, i) => Math.round((duration / 6) * i));
  return (
    <div className="shrink-0 rounded-lg border border-violet-500/15 bg-[#0d0719] p-1.5">
      <div className="mb-1 flex items-center gap-1.5 text-[9px] text-white/45">
        <Film className="h-3 w-3 text-violet-300" />
        <span>Timeline</span>
        <span className="hidden text-white/25 sm:inline">·</span>
        <span className="hidden sm:inline">{scene ? `${scene.shots.length} shots` : "no scene"}</span>
        <span className="hidden text-white/25 sm:inline">·</span>
        <span className="hidden sm:inline">{hasAudio ? "audio present" : "no audio asset"}</span>
        <span className="ml-auto rounded bg-[#0a0514] px-1.5 py-0.5">{fps} fps</span>
      </div>

      <div className="flex">
        <div className="w-[74px] shrink-0" />
        <div className="relative min-w-0 flex-1">
          <div className="mb-1 flex justify-between font-mono text-[8px] text-white/30">
            {ticks.map((t) => (
              <span key={t}>{t}s</span>
            ))}
          </div>
          <button
            type="button"
            aria-label="Seek timeline"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              onSeek(Math.max(0, Math.min(duration, ((e.clientX - rect.left) / rect.width) * duration)));
            }}
            className="absolute inset-x-0 top-0 h-full"
          />
          <span className="pointer-events-none absolute top-0 h-full" style={{ left: `${progress}%` }}>
            <span className="block h-1.5 w-1.5 -translate-x-1/2 rotate-45 bg-violet-300" />
            <span className="block h-full w-px bg-violet-300/80" />
          </span>
        </div>
      </div>

      <div className="space-y-1">
        {tracks.map((track) => {
          const Icon = track.icon;
          return (
            <div key={track.name} className="flex items-center gap-1">
              <div className="flex w-[74px] shrink-0 items-center gap-1 text-[8px] text-white/45">
                <Icon className="h-2.5 w-2.5" /> {track.name}
              </div>
              <div className="relative h-5 min-w-0 flex-1 overflow-hidden rounded bg-[#0a0514]">
                {track.clips.map((clip, i) => (
                  <button
                    key={`${clip.shotId}-${i}`}
                    type="button"
                    onClick={() => clip.shotId && onSelectShot(clip.shotId)}
                    style={{ left: `${clip.start}%`, width: `${clip.width}%` }}
                    title={clip.label}
                    className={`absolute top-0 h-full overflow-hidden rounded border px-1 text-left text-[8px] leading-5 ${
                      clip.tone === "cyan"
                        ? "border-cyan-300/50 bg-gradient-to-r from-cyan-500 to-teal-400 text-cyan-50"
                        : clip.tone === "audio"
                          ? "border-emerald-300/40 bg-[repeating-linear-gradient(90deg,rgba(16,185,129,0.8)_0_2px,rgba(16,185,129,0.3)_2px_4px)]"
                          : clip.tone === "image"
                            ? "border-violet-400/30 bg-violet-500/10 text-white/70"
                            : clip.tone === "purple"
                              ? "border-fuchsia-300/40 bg-gradient-to-r from-fuchsia-600 to-purple-500 text-white"
                              : "border-violet-300/40 bg-gradient-to-r from-violet-600 to-purple-500 text-white"
                    } ${clip.shotId === activeShotId ? "ring-1 ring-white/60" : ""}`}
                  >
                    <span className="truncate">{clip.label}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {!scene && <p className="mt-1 text-[9px] text-white/35">No scene to lay out yet.</p>}
    </div>
  );
}

/* ── render & export ──────────────────────────────────────────────────── */

const RENDER_SIZES = [
  { id: "1080p", width: 1920, height: 1080 },
  { id: "720p", width: 1280, height: 720 },
  { id: "540p", width: 960, height: 540 },
] as const;

function RenderCard({
  shots,
  projectName,
  sceneName,
  fps,
  fallbackCount,
  onCompositing,
}: {
  shots: RenderShot[];
  projectName: string;
  sceneName: string;
  fps: number;
  fallbackCount: number;
  onCompositing: () => void;
}) {
  const [sizeId, setSizeId] = useState<string>("720p");
  const [mime, setMime] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<RenderResult | null>(null);
  const ai = getAIStatus();
  const total = shots.reduce((n, s) => n + Math.max(0.05, s.duration), 0);
  const empty = shots.length === 0;

  useEffect(() => {
    setMime(supportedVideoMime());
    setChecked(true);
  }, []);

  const render = async () => {
    const size = RENDER_SIZES.find((s) => s.id === sizeId) ?? RENDER_SIZES[1];
    setError(null);
    setDone(null);
    setProgress(0);
    setBusy(true);
    try {
      const result = await renderSceneToWebm({
        shots,
        fps,
        width: size.width,
        height: size.height,
        onProgress: setProgress,
      });
      setDone(result);
      downloadBlob(result.blob, exportFileName(projectName, sceneName));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5 rounded-lg border border-violet-500/12 bg-[#120a20] p-2">
      <p className="text-[10px] font-medium text-white/70">Render &amp; Export</p>

      <label className="flex items-center justify-between rounded bg-[#0a0514] px-2 py-1 text-[9px]">
        <span className="text-white/40">Size</span>
        <select
          value={sizeId}
          onChange={(e) => setSizeId(e.target.value)}
          disabled={busy}
          className="rounded bg-transparent text-[9px] text-white/80 outline-none"
          aria-label="Render resolution"
        >
          {RENDER_SIZES.map((s) => (
            <option key={s.id} value={s.id} className="bg-[#120a20]">
              {s.id} · {s.width}×{s.height}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center justify-between rounded bg-[#0a0514] px-2 py-1 text-[9px]">
        <span className="text-white/40">Encoder</span>
        <span className={mime ? "text-white/70" : "text-amber-300/90"}>
          {!checked ? "checking…" : mime ? mime.replace("video/webm;codecs=", "WebM ") : "unavailable here"}
        </span>
      </div>

      <div className="flex items-center justify-between rounded bg-[#0a0514] px-2 py-1 text-[9px]">
        <span className="text-white/40">Scene</span>
        <span className="text-white/70">
          {shots.length} shots · {total.toFixed(1)}s · {fps} fps
        </span>
      </div>

      {busy && (
        <div className="space-y-1 rounded bg-[#0a0514] px-2 py-1">
          <div className="h-1 overflow-hidden rounded bg-white/10">
            <div className="h-full bg-violet-400 transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="text-[8px] text-white/50">
            Rendering {Math.round(progress * 100)}% · {(progress * total).toFixed(1)}s of {total.toFixed(1)}s
          </p>
        </div>
      )}

      {error && <p className="rounded border border-rose-400/30 bg-rose-500/10 px-2 py-1 text-[8px] leading-snug text-rose-200">{error}</p>}

      {done && !busy && (
        <div className="space-y-1 rounded border border-emerald-400/25 bg-emerald-400/5 px-2 py-1">
          <p className="text-[8px] text-emerald-200">
            Rendered {done.frames} frames · {done.duration.toFixed(1)}s · {done.width}×{done.height}
          </p>
          <button
            type="button"
            onClick={() => downloadBlob(done.blob, exportFileName(projectName, sceneName))}
            className="flex items-center gap-1 text-[8px] text-emerald-200 underline decoration-dotted"
          >
            <Download className="h-2.5 w-2.5" /> Download again
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={render}
        disabled={busy || empty || !mime}
        className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-[10px] font-semibold text-white disabled:from-white/10 disabled:to-white/10 disabled:text-white/40"
      >
        <Film className="h-3 w-3" />
        {busy ? "Rendering…" : empty ? "No shots to render" : "Render scene"}
      </button>

      <p className="text-[8px] leading-snug text-white/35">
        Encodes the real shot images at {fps} fps into a WebM file.
        {fallbackCount > 0 && ` ${fallbackCount} shot(s) have no background of their own and use the project's first image.`}{" "}
        Character rigs, VFX nodes and audio tracks are not baked into this file yet.
      </p>

      <button
        type="button"
        onClick={onCompositing}
        className="flex h-6 w-full items-center justify-center gap-1.5 rounded-md border border-violet-400/30 bg-violet-500/15 text-[9px] font-medium text-violet-100"
      >
        <SlidersHorizontal className="h-3 w-3" /> Save results through tools
      </button>
      <p className="flex items-center gap-1 text-[8px] text-white/40">
        <Sparkles className="h-2.5 w-2.5" /> AI: {ai.configured ? "provider configured" : "no provider key"}
      </p>
    </div>
  );
}

/* ── right column ─────────────────────────────────────────────────────── */

function RightPanel({
  onQuickTool,
  onCompositing,
  project,
  renderShots,
  sceneName,
  fallbackCount,
}: {
  onQuickTool: (featureId: string) => void;
  onCompositing: () => void;
  project: StudioProject | null;
  renderShots: RenderShot[];
  sceneName: string;
  fallbackCount: number;
}) {
  return (
    <section className="hidden w-[240px] shrink-0 flex-col gap-2 overflow-y-auto border-l border-violet-500/15 bg-[#0a0514] px-2 pb-2 xl:flex">
      <div className="flex items-center gap-3 border-b border-violet-500/10 px-1 py-1 text-[10px]">
        <span className="rounded bg-violet-600/25 px-2 py-1 text-violet-100">AI Assistant</span>
        <span className="text-white/45">Properties</span>
        <span className="text-white/45">Effects</span>
      </div>

      <div className="space-y-1.5 rounded-lg border border-violet-500/12 bg-[#120a20] p-2">
        <div className="flex items-center gap-1.5">
          <span className="grid h-5 w-5 place-items-center rounded bg-violet-500/25 text-violet-200">
            <Sparkles className="h-3 w-3" />
          </span>
          <div>
            <p className="text-[11px] font-medium">Scene Enhancer</p>
            <p className="text-[8px] text-white/40">Runs in the Compositing workspace</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onQuickTool("S1333")}
          className="h-6 w-full rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-[10px] font-medium"
        >
          Match shot colours
        </button>
      </div>

      <div className="space-y-1.5 rounded-lg border border-violet-500/12 bg-[#120a20] p-2">
        <div className="flex items-center gap-1.5">
          <span className="grid h-5 w-5 place-items-center rounded bg-fuchsia-500/25 text-fuchsia-200">
            <Users className="h-3 w-3" />
          </span>
          <div>
            <p className="text-[11px] font-medium">Character Animator</p>
            <p className="text-[8px] text-white/40">
              {project?.characters ?? 0} character(s) in this project
            </p>
          </div>
        </div>
        <Link to="/animation" className="flex h-6 w-full items-center justify-center rounded-md bg-violet-600 text-[10px] font-medium">
          Open rig
        </Link>
      </div>

      <div className="space-y-1.5 rounded-lg border border-violet-500/12 bg-[#120a20] p-2">
        <div className="flex items-center gap-1.5">
          <span className="grid h-5 w-5 place-items-center rounded bg-purple-500/25 text-purple-200">
            <Zap className="h-3 w-3" />
          </span>
          <div>
            <p className="text-[11px] font-medium">VFX Generator</p>
            <p className="text-[8px] text-white/40">Real operators, no fake preview</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onQuickTool("S1337")}
          className="h-6 w-full rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-[10px] font-medium"
        >
          Lens flare
        </button>
      </div>

      <p className="px-1 text-[10px] font-medium text-white/70">Quick Tools</p>
      <div className="grid grid-cols-4 gap-1">
        {QUICK_TOOLS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onQuickTool(id)}
            className="flex flex-col items-center gap-1 rounded-lg border border-violet-500/10 bg-[#0d0719] py-1.5 text-[8px] text-white/55 hover:border-violet-400/30 hover:text-white"
          >
            <Icon className="h-3.5 w-3.5 text-violet-300" />
            {label}
          </button>
        ))}
      </div>

      <RenderCard
        shots={renderShots}
        projectName={project?.name ?? "vz-animation"}
        sceneName={sceneName}
        fps={project?.fps ?? 24}
        fallbackCount={fallbackCount}
        onCompositing={onCompositing}
      />
    </section>
  );
}

/* ── workspace bodies ─────────────────────────────────────────────────── */

function ShotSheet({
  scene,
  fps,
  onSelectShot,
  activeShotId,
}: {
  scene: Scene | null;
  fps: number;
  onSelectShot: (id: string) => void;
  activeShotId: string | null;
}) {
  const total = Math.max(0.1, scene?.duration ?? 0);
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-violet-500/15 bg-[#0d0719] p-2">
      <p className="mb-2 text-[11px] font-medium text-white/80">X-sheet · {scene?.name ?? "no scene"}</p>
      {!scene || scene.shots.length === 0 ? (
        <p className="text-[10px] text-white/40">No shots in this scene yet.</p>
      ) : (
        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="text-left text-white/40">
              <th className="border-b border-white/10 py-1">Shot</th>
              <th className="border-b border-white/10 py-1">Start</th>
              <th className="border-b border-white/10 py-1">Duration</th>
              <th className="border-b border-white/10 py-1">Frames</th>
              <th className="border-b border-white/10 py-1">Layers</th>
            </tr>
          </thead>
          <tbody>
            {scene.shots.map((shot, i) => {
              const start = scene.shots.slice(0, i).reduce((n, s) => n + s.duration, 0);
              return (
                <tr
                  key={shot.id}
                  onClick={() => onSelectShot(shot.id)}
                  className={`cursor-pointer ${shot.id === activeShotId ? "bg-violet-600/20" : "hover:bg-white/5"}`}
                >
                  <td className="border-b border-white/5 py-1">{shot.name}</td>
                  <td className="border-b border-white/5 py-1 font-mono text-white/50">{start.toFixed(2)}s</td>
                  <td className="border-b border-white/5 py-1 font-mono text-white/50">{shot.duration}s</td>
                  <td className="border-b border-white/5 py-1 font-mono text-white/50">{Math.round(shot.duration * fps)}</td>
                  <td className="border-b border-white/5 py-1 text-white/50">{shot.layers.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="mt-2 text-[9px] text-white/30">Scene total {total.toFixed(2)}s</p>
    </div>
  );
}

function LayersWorkspace({ shot }: { shot: Shot | null }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-violet-500/15 bg-[#0d0719] p-2">
      <p className="mb-2 text-[11px] font-medium text-white/80">3D / layers · {shot?.name ?? "no shot"}</p>
      {!shot || shot.layers.length === 0 ? (
        <p className="text-[10px] text-white/40">This shot has no stage layers.</p>
      ) : (
        <ul className="space-y-1">
          {shot.layers.map((layer, i) => (
            <li key={`${layer}-${i}`} className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0a0514] px-2 py-1.5 text-[10px]">
              <Layers className="h-3 w-3 text-violet-300" />
              {layer}
              <span className="ml-auto text-[9px] text-white/30">{shot.hasCamera ? "camera keyed" : "static"}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[9px] text-white/30">
        This is the shot's real stage layer list. 3D solving runs in Compositing → Roto &amp; Tracking.
      </p>
    </div>
  );
}

/** Capability classes the AI provider flags actually report. */
const AI_CAPABILITIES: Array<{ key: keyof ReturnType<typeof getAIStatus>; label: string }> = [
  { key: "text", label: "script → storyboard" },
  { key: "vision", label: "palette · line cleanup" },
  { key: "audio", label: "lipsync analysis" },
  { key: "threeD", label: "3D turnaround" },
  { key: "vectorize", label: "vectorizer" },
];

function AiWorkspace({ onQuickTool }: { onQuickTool: (id: string) => void }) {
  const ai = getAIStatus();
  const available = AI_CAPABILITIES.filter((c) => ai[c.key]).map((c) => c.label);
  const missing = AI_CAPABILITIES.filter((c) => !ai[c.key]).map((c) => c.label);
  const gated = ANIM_FEATURE_REGISTRY.filter((f) => f.status === "partial").slice(0, 12);
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-violet-500/15 bg-[#0d0719] p-2">
      <div className="flex items-center gap-2">
        <p className="text-[11px] font-medium text-white/80">AI Director</p>
        <span
          className={`rounded border px-1.5 py-0.5 text-[9px] ${
            ai.configured
              ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
              : "border-amber-400/40 bg-amber-400/10 text-amber-300"
          }`}
        >
          {ai.configured ? "provider configured" : "no provider key"}
        </span>
      </div>
      <p className="mt-1 text-[10px] leading-snug text-white/45">
        {ai.configured
          ? `Provider connected — available now: ${available.join(", ")}${missing.length ? `. Still unset: ${missing.join(", ")}` : " (all capability classes)"}.`
          : `No provider key, so ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} unavailable. Everything else on this screen runs locally.`}
      </p>
      <ul className="mt-2 space-y-1">
        {gated.map((f) => (
          <li key={f.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0a0514] px-2 py-1.5 text-[10px]">
            <Sparkles className="h-3 w-3 text-violet-300" />
            <span className="min-w-0 truncate">{f.title}</span>
            <span className="ml-auto shrink-0 text-[8px] text-amber-300/80">needs key</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => onQuickTool("S1303")}
        className="mt-2 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-[10px] text-violet-100"
      >
        Open deterministic compositing tools
      </button>
    </div>
  );
}

/* ── mobile dock ──────────────────────────────────────────────────────── */

type Sheet = null | "assets" | "scenes" | "ai" | "render";

function MobileDock({
  sheet,
  setSheet,
  onCompositing,
}: {
  sheet: Sheet;
  setSheet: (s: Sheet) => void;
  onCompositing: () => void;
}) {
  const items: Array<{ id: Sheet | "tools"; label: string; icon: typeof Layers }> = [
    { id: "assets", label: "Media", icon: ImageIcon },
    { id: "scenes", label: "Scenes", icon: Clapperboard },
    { id: "tools", label: "Tools", icon: SlidersHorizontal },
    { id: "ai", label: "AI", icon: Sparkles },
    { id: "render", label: "Render", icon: Download },
  ];
  return (
    <nav className="flex shrink-0 items-stretch border-t border-violet-500/15 bg-[#0a0514] md:hidden">
      {items.map(({ id, label, icon: Icon }) => (
        <button
          key={label}
          type="button"
          onClick={() => (id === "tools" ? onCompositing() : setSheet(id === sheet ? null : id))}
          aria-pressed={id === sheet}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[9px] ${
            id === sheet ? "text-violet-200" : "text-white/45"
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </nav>
  );
}

/* ── screen ───────────────────────────────────────────────────────────── */

export function VzStudioScreen() {
  const { projects, project, select } = useStudioProjects();
  const [workspace, setWorkspace] = useState<WorkspaceId>("edit");
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [activeShotId, setActiveShotId] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pendingFeature, setPendingFeature] = useState<string | undefined>(undefined);
  const [sheet, setSheet] = useState<Sheet>(null);
  const raf = useRef<number | null>(null);
  const last = useRef<number>(0);

  const scenes = project?.scenes ?? [];
  const scene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0] ?? null;
  const shots = scene?.shots ?? [];
  const shot = shots.find((s) => s.id === activeShotId) ?? shots[0] ?? null;
  const duration = Math.max(0.5, scene?.duration ?? 4);
  const tracks = useMemo(() => buildTracks(scene, (project?.audio ?? 0) > 0), [scene, project?.audio]);

  /* Stage content is the selected shot's own image; the first project image
     is only a labelled stand-in, never silently passed off as the shot. */
  const firstImage = project?.images[0] ?? null;
  const shotAsset = shotImage(project, shot);
  const stageImage = shotAsset?.src ?? firstImage?.src ?? null;
  const stageNote = stageImage && !shotAsset ? "first project image" : null;
  const renderPlan = useMemo(() => {
    const list = scene?.shots ?? [];
    const shotsOut: RenderShot[] = list.map((s) => ({
      name: s.name,
      duration: s.duration,
      image: (shotImage(project, s) ?? firstImage)?.src ?? null,
    }));
    const fallbackCount = list.filter((s) => !shotImage(project, s) && firstImage).length;
    return { shots: shotsOut, fallbackCount };
  }, [scene, project, firstImage]);

  /* Playback loop over the real scene duration. */
  useEffect(() => {
    if (!playing) {
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = null;
      return;
    }
    last.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - last.current) / 1000;
      last.current = now;
      setTime((t) => {
        const next = t + dt;
        if (next >= duration) {
          setPlaying(false);
          return duration;
        }
        return next;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = null;
    };
  }, [playing, duration]);

  /* Reset the playhead whenever the scene changes. */
  useEffect(() => {
    setTime(0);
    setPlaying(false);
  }, [scene?.id]);

  const openCompositing = useCallback((featureId?: string) => {
    setPendingFeature(featureId);
    setWorkspace("compositing");
  }, []);

  /* Studio shortcuts: space plays, arrows step frames (shift = seconds). */
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
    };
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const fps = project?.fps ?? 24;
      const step = event.shiftKey ? 1 : 1 / Math.max(1, fps);
      switch (event.key) {
        case " ":
          event.preventDefault();
          setPlaying((value) => !value);
          return;
        case "ArrowLeft":
          event.preventDefault();
          setPlaying(false);
          setTime((t) => Math.max(0, t - step));
          return;
        case "ArrowRight":
          event.preventDefault();
          setPlaying(false);
          setTime((t) => Math.min(duration, t + step));
          return;
        case "Home":
          event.preventDefault();
          setTime(0);
          return;
        case "End":
          event.preventDefault();
          setTime(duration);
          return;
        default:
          break;
      }
      const key = event.key.toLowerCase();
      if (key === "c") setWorkspace("compositing");
      else if (key === "e") setWorkspace("edit");
      else if (key === "f") setWorkspace("pipeline");
      else if (key === "t") setWorkspace("collab");
      else if (key === "r") setWorkspace("rigtools");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [duration, project?.fps]);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#06030d] text-white">
      <Header project={project} />
      <div className="flex shrink-0 items-center gap-1.5 border-b border-violet-500/10 bg-[#08040f] px-2 py-1.5">
        <label className="flex min-w-0 items-center gap-1.5 text-[9px] text-white/40">
          <span className="hidden sm:inline">Project</span>
          <select
            value={project?.id ?? ""}
            onChange={(e) => select(e.target.value)}
            className="max-w-[170px] rounded-lg border border-violet-500/20 bg-[#120a20] px-2 py-1 text-[10px] text-white"
          >
            {projects.length === 0 ? <option value="">No projects</option> : null}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <WorkspaceBar workspace={workspace} setWorkspace={setWorkspace} project={project} onOpenScenes={() => setSheet("scenes")} />
      </div>

      <div className="flex min-h-0 flex-1">
        <Rail onCompositing={() => openCompositing()} />
        <AssetsPanel
          project={project}
          activeSceneId={scene?.id ?? null}
          onSelectScene={(id) => setActiveSceneId(id)}
          onOpenScenes={() => setSheet("scenes")}
        />

        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-1.5 p-1.5">
          {workspace === "edit" && (
            <>
              <Viewer
                project={project}
                scene={scene}
                shot={shot}
                stageImage={stageImage}
                stageNote={stageNote}
                time={time}
                setTime={setTime}
                playing={playing}
                togglePlay={() => setPlaying((p) => !p)}
              />
              <Timeline
                scene={scene}
                tracks={tracks}
                time={time}
                duration={duration}
                fps={project?.fps ?? 24}
                onSeek={setTime}
                onSelectShot={(id) => setActiveShotId(id)}
                activeShotId={shot?.id ?? null}
                hasAudio={(project?.audio ?? 0) > 0}
              />
            </>
          )}

          {workspace === "animate" && (
            <ShotSheet
              scene={scene}
              fps={project?.fps ?? 24}
              activeShotId={shot?.id ?? null}
              onSelectShot={(id) => setActiveShotId(id)}
            />
          )}

          {workspace === "blender" && <LayersWorkspace shot={shot} />}

          {workspace === "rigtools" && project && (
            <div className="min-h-0 flex-1 overflow-hidden">
              <VzRigToolsPanel projectId={project?.id} />
            </div>
          )}
          {workspace === "collab" && project && (
            <div className="min-h-0 flex-1 overflow-hidden">
              <VzBatch5Panel projectId={project?.id} />
            </div>
          )}
          {workspace === "pipeline" && (
            <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-violet-500/15 bg-[#0b0616]">
              <VzBatch4Panel projectId={project?.id} />
            </div>
          )}

          {workspace === "ai" && <AiWorkspace onQuickTool={(id) => openCompositing(id)} />}

          {workspace === "compositing" && (
            <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-violet-500/15 bg-[#0b0616]">
              <VzBatch3Panel initialFeatureId={pendingFeature} />
            </div>
          )}
        </main>

        <RightPanel
          onQuickTool={(id) => openCompositing(id)}
          onCompositing={() => openCompositing()}
          project={project}
          renderShots={renderPlan.shots}
          sceneName={scene?.name ?? "no scene"}
          fallbackCount={renderPlan.fallbackCount}
        />
      </div>

      {sheet && (
        <div className="max-h-[46vh] shrink-0 overflow-auto border-t border-violet-500/15 bg-[#0a0514] p-2 md:hidden">
          {sheet === "assets" && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium">Project assets</p>
              {(project?.images ?? []).length === 0 ? (
                <p className="text-[10px] text-white/40">No image assets in this project.</p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {(project?.images ?? []).map((a) => (
                    <figure key={a.id} className="overflow-hidden rounded-lg border border-white/10">
                      <img src={a.src} alt={a.name} className="aspect-video w-full object-cover" />
                      <figcaption className="truncate px-1 py-0.5 text-[8px] text-white/50">{a.name}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
              <p className="text-[9px] text-white/35">{project?.audio ?? 0} audio asset(s)</p>
            </div>
          )}
          {sheet === "scenes" && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium">Scenes</p>
              {scenes.length === 0 && <p className="text-[10px] text-white/40">No scenes in this project.</p>}
              {scenes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSceneId(s.id);
                    setSheet(null);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[10px] ${
                    s.id === scene?.id ? "border-violet-400/40 bg-violet-600/20" : "border-white/10 bg-[#0d0719]"
                  }`}
                >
                  {s.name}
                  <span className="ml-auto font-mono text-[9px] text-white/40">{Math.round(s.duration)}s</span>
                </button>
              ))}
            </div>
          )}
          {sheet === "ai" && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium">AI</p>
              <p className="text-[9px] text-white/40">
                {ANIM_FEATURE_REGISTRY.filter((f) => f.status === "partial").length} registry features need a provider key.
              </p>
              <button
                type="button"
                onClick={() => {
                  openCompositing();
                  setSheet(null);
                }}
                className="w-full rounded-lg border border-violet-400/40 bg-violet-500/15 px-2 py-1.5 text-[10px] text-violet-100"
              >
                Open compositing tools
              </button>
            </div>
          )}
          {sheet === "render" && (
            <RenderCard
              shots={renderPlan.shots}
              projectName={project?.name ?? "vz-animation"}
              sceneName={scene?.name ?? "no scene"}
              fps={project?.fps ?? 24}
              fallbackCount={renderPlan.fallbackCount}
              onCompositing={() => {
                openCompositing();
                setSheet(null);
              }}
            />
          )}
        </div>
      )}

      <MobileDock sheet={sheet} setSheet={setSheet} onCompositing={() => openCompositing()} />

      <footer className="hidden shrink-0 items-center gap-3 border-t border-violet-500/15 bg-[#0a0514] px-3 py-1 text-[8px] text-white/40 md:flex">
        <span>VZ Animation v2.0</span>
        <span className="max-w-[200px] truncate text-white/55">{project ? project.name : "No project selected"}</span>
        <span className="rounded bg-emerald-400/15 px-1.5 py-0.5 text-emerald-300/90">
          {project ? `Saved ${new Date(project.updatedAt).toLocaleTimeString()}` : "Not saved"}
        </span>
        <span className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Real project data
        </span>
        <span className="ml-auto">FPS {project?.fps ?? 24}</span>
        <span>{ANIM_FEATURE_REGISTRY.length} features in registry</span>
        <span>Workspace: {WORKSPACES.find((w) => w.id === workspace)?.label}</span>
        <span className="hidden lg:inline">Space play · ←/→ frame · Shift+←/→ second · C compositing · F film &amp; render</span>
      </footer>
    </div>
  );
}

export default VzStudioScreen;
