import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { getAllAnimProjects, getAnimProject } from "@/lib/animation-studio/store";
import { getAIStatus } from "@/lib/animation-studio/ai-availability";
import { ANIM_FEATURE_REGISTRY } from "@/lib/animation-studio/feature-registry";
import {
  Battery,
  Bell,
  Box,
  Camera,
  ChevronDown,
  Clapperboard,
  Copy,
  Cpu,
  Crop,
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
  Lock,
  Maximize2,
  MousePointer2,
  Music,
  Package,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Store,
  Type,
  Upload,
  Users,
  Volume2,
  Wand2,
  Wifi,
  Zap,
} from "lucide-react";

/* ──────────────────────────────────────────────────────────────────────────
   VZ Animation Studio — visual workspace
   Desktop: top bar · icon rail · asset panel · stage + timeline · AI panel ·
   phone mockup. Mobile: the same studio as a single-column app.
   ────────────────────────────────────────────────────────────────────────── */

const CARD = "rounded-xl border border-violet-500/15 bg-[#0d0719]";

/**
 * This page is a layout recreation. Controls without data-live are inert, so
 * they carry aria-disabled + this explanation for sighted and assistive users.
 */
const PREVIEW_HINT = "Preview only — this control is not wired to an engine yet.";

/** HH:MM:SS:FF using the project frame rate. */
function timecode(seconds: number, fps: number) {
  const safe = Math.max(0, seconds);
  const whole = Math.floor(safe);
  const frames = Math.min(Math.max(fps - 1, 0), Math.round((safe - whole) * fps));
  return [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60, frames]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
const SOFT = "rounded-lg border border-violet-500/12 bg-[#120a20]";

const ASSETS = [
  { name: "bg_city", src: "/vz/studio/bg-city.jpg" },
  { name: "char_main", src: "/vz/studio/char-main.jpg" },
  { name: "effect_magic", src: "/vz/studio/effect-magic.jpg" },
  { name: "bg_sky", src: "/vz/studio/bg-sky.jpg" },
];

type Clip = { label: string; left: number; width: number; tone: "violet" | "purple" | "cyan" | "audio" | "image" };
type TrackRow = { icon: typeof Users; name: string; clips: Clip[] };

const FALLBACK_TRACKS: TrackRow[] = [
  { icon: Users, name: "Character", clips: [{ label: "Character Move", left: 0, width: 27, tone: "violet" }] },
  { icon: Sparkles, name: "Effects", clips: [{ label: "Magic Effect", left: 1, width: 22, tone: "purple" }] },
  { icon: Camera, name: "Camera", clips: [{ label: "Camera Zoom", left: 3, width: 20, tone: "cyan" }] },
  { icon: Music, name: "Audio", clips: [{ label: "", left: 0, width: 100, tone: "audio" }] },
  { icon: ImageIcon, name: "Background", clips: [{ label: "", left: 0, width: 100, tone: "image" }] },
];

/* ── Current animation project (same selection as /vz-batch2) ───────────── */

type ShotLite = {
  id: string;
  name: string;
  duration: number;
  layerNames: string[];
  characters: number;
  hasCamera: boolean;
  environment: string;
};
type SceneLite = { id: string; name: string; duration: number; shots: ShotLite[] };
type StudioProject = {
  id: string;
  name: string;
  fps: number;
  scenes: SceneLite[];
  characters: number;
  assets: number;
  audio: number;
};

const PROJECT_KEY = "vz.batch2.project";

function toStudioProject(raw: {
  meta: { id: string; name: string; fps?: number };
  scenes: Array<{
    id: string;
    name: string;
    shots: Array<{
      id: string;
      name?: string;
      duration?: number;
      characterIds?: string[];
      environment?: string;
      layers?: Array<{ name?: string }>;
      stage?: { camera?: { keys?: unknown[] } };
    }>;
  }>;
  characters?: unknown[];
  assets?: unknown[];
  audioCues?: unknown[];
}): StudioProject {
  const scenes: SceneLite[] = (raw.scenes ?? []).map((scene) => {
    const shots: ShotLite[] = (scene.shots ?? []).map((shot) => ({
      id: shot.id,
      name: shot.name || shot.id,
      duration: Math.max(0.5, shot.duration ?? 2),
      layerNames: (shot.layers ?? []).map((l) => l.name || "Layer"),
      characters: shot.characterIds?.length ?? 0,
      hasCamera: (shot.stage?.camera?.keys?.length ?? 0) > 1,
      environment: shot.environment ?? "",
    }));
    return {
      id: scene.id,
      name: scene.name,
      duration: shots.reduce((n, s) => n + s.duration, 0),
      shots,
    };
  });
  return {
    id: raw.meta.id,
    name: raw.meta.name,
    fps: raw.meta.fps || 24,
    scenes,
    characters: raw.characters?.length ?? 0,
    assets: raw.assets?.length ?? 0,
    audio: raw.audioCues?.length ?? 0,
  };
}

/** Reads the same project the batch-2 workspace uses; null = no project yet. */
function useStudioProject(): StudioProject | null {
  const [project, setProject] = useState<StudioProject | null>(null);
  useEffect(() => {
    const metas = getAllAnimProjects();
    if (metas.length === 0) return;
    let stored = "";
    try {
      const raw = window.localStorage.getItem(PROJECT_KEY);
      if (raw) stored = String(JSON.parse(raw));
    } catch {
      /* unreadable preference */
    }
    const meta = metas.find((m) => m.id === stored) ?? [...metas].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!meta) return;
    const loaded = getAnimProject(meta.id);
    if (loaded) setProject(toStudioProject(loaded as unknown as Parameters<typeof toStudioProject>[0]));
  }, []);
  return project;
}

/** Timeline rows from the selected scene's shots, or the design fallback. */
function sceneTracks(scene: SceneLite | null | undefined, audio: number): TrackRow[] {
  if (!scene || scene.shots.length === 0) return FALLBACK_TRACKS;
  const total = Math.max(0.1, scene.duration);
  const rows: { character: Clip[]; effects: Clip[]; camera: Clip[]; audio: Clip[]; background: Clip[] } = {
    character: [],
    effects: [],
    camera: [],
    audio: [],
    background: [],
  };
  let cursor = 0;
  for (const shot of scene.shots) {
    const left = (cursor / total) * 100;
    const width = Math.max(3, (shot.duration / total) * 100);
    cursor += shot.duration;
    // Every shot is a real block on the character row; layer names win when
    // present so the timeline never renders an empty shot lane.
    rows.character.push({ label: shot.layerNames[0] ?? shot.name, left, width, tone: "violet" });
    if (shot.layerNames.length > 1) {
      rows.effects.push({ label: shot.layerNames[1]!, left, width, tone: "purple" });
    }
    if (shot.hasCamera) rows.camera.push({ label: "Camera", left, width, tone: "cyan" });
    if (shot.environment) rows.background.push({ label: "", left, width, tone: "image" });
  }
  if (audio > 0) rows.audio = [{ label: "", left: 0, width: 100, tone: "audio" }];
  if (rows.background.length === 0) rows.background = [{ label: "", left: 0, width: 100, tone: "image" }];
  return [
    { icon: Users, name: "Character", clips: rows.character },
    { icon: Sparkles, name: "Effects", clips: rows.effects },
    { icon: Camera, name: "Camera", clips: rows.camera },
    { icon: Music, name: "Audio", clips: rows.audio },
    { icon: ImageIcon, name: "Background", clips: rows.background },
  ];
}

function IconButton({
  children,
  label,
  className = "",
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <button aria-disabled="true"
      type="button"
      aria-label={label}
      
      className={`grid h-8 w-8 place-items-center rounded-md text-white/60 transition hover:bg-white/5 hover:text-white ${className}`}
    >
      {children}
    </button>
  );
}

function TopBar({ projectName }: { projectName: string }) {
  const nav = [
    { icon: Clapperboard, label: "Studio", active: true },
    { icon: Wand2, label: "AI Tools" },
    { icon: LayoutTemplate, label: "Templates" },
    { icon: Package, label: "Assets" },
    { icon: Store, label: "Marketplace" },
    { icon: Film, label: "Render" },
  ];
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-violet-500/15 bg-[#0a0514]/95 px-3">
      <div className="flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-[0_0_22px_-4px_rgba(168,85,247,0.9)]">
          <span className="text-sm font-black tracking-tight">VZ</span>
        </div>
        <div className="leading-tight">
          <p className="text-[13px] font-semibold">VZ Animation</p>
          <p className="text-[9px] text-white/40">Create · Animate · Inspire</p>
        </div>
      </div>

      <Link
        to="/animation"
        className="ml-2 flex items-center gap-1.5 rounded-lg border border-violet-500/20 bg-[#150c26] px-2.5 py-1.5 text-[10px] text-white/70 transition hover:text-white"
        title="Open this project in Animation Studio"
      >
        <span className={`h-1.5 w-1.5 rounded-full ${projectName === "Demo workspace" ? "bg-amber-400" : "bg-emerald-400"}`} />
        <span className="max-w-[130px] truncate">{projectName}</span>
        <ChevronDown className="h-3 w-3" />
      </Link>

      <span
        className="ml-2 shrink-0 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[9px] text-amber-300/90"
        title="This page recreates the studio layout. Panel controls are visual only — they are not wired to an engine yet."
      >
        Preview UI
      </span>

      <nav className="ml-3 flex items-center gap-1">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <button aria-disabled="true" title={PREVIEW_HINT}
              key={item.label}
              type="button"
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[12px] transition ${
                item.active
                  ? "bg-gradient-to-b from-violet-600 to-violet-700 text-white shadow-[0_0_20px_-6px_rgba(139,92,246,1)]"
                  : "text-white/60 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <button aria-disabled="true" title={PREVIEW_HINT}
          type="button"
          className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-2 text-[12px] font-medium shadow-[0_0_24px_-8px_rgba(192,38,211,1)]"
        >
          <Crown className="h-4 w-4" /> Upgrade
        </button>
        <button aria-disabled="true" title={PREVIEW_HINT} type="button" aria-label="Notifications" className="relative grid h-8 w-8 place-items-center rounded-lg hover:bg-white/5">
          <Bell className="h-4 w-4 text-white/70" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-fuchsia-500 ring-2 ring-[#0a0514]" />
        </button>
        <div className="h-8 w-8 overflow-hidden rounded-full border border-violet-400/40 bg-gradient-to-br from-violet-500/40 to-fuchsia-500/40">
          <img src="/vz/studio/char-main.jpg" alt="" className="h-full w-full object-cover" />
        </div>
      </div>
    </header>
  );
}

function Rail() {
  const top = [
    { icon: Home, label: "Home" },
    { icon: Folder, label: "Projects" },
    { icon: Play, label: "Studio", active: true },
    { icon: Layers, label: "Layers" },
    { icon: Type, label: "Text" },
    { icon: Music, label: "Audio" },
    { icon: Star, label: "Favourites" },
    { icon: Box, label: "3D" },
  ];
  const bottom = [
    { icon: SlidersHorizontal, label: "Settings" },
    { icon: ImageIcon, label: "Media" },
    { icon: Film, label: "Exports" },
  ];
  return (
    <aside className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-violet-500/15 bg-[#0a0514] py-2">
      {top.map(({ icon: Icon, label, active }) => (
        <button aria-disabled="true"
          key={label}
          type="button"
          aria-label={label}
          
          className={`grid h-9 w-9 place-items-center rounded-lg transition ${
            active
              ? "bg-violet-600/25 text-violet-200 shadow-[inset_0_0_0_1px_rgba(167,139,250,0.45)]"
              : "text-white/45 hover:bg-white/5 hover:text-white/80"
          }`}
        >
          <Icon className="h-4 w-4" />
        </button>
      ))}
      <div className="mt-auto flex flex-col items-center gap-1">
        {bottom.map(({ icon: Icon, label }) => (
          <button aria-disabled="true" title={PREVIEW_HINT}
            key={label}
            type="button"
            aria-label={label}
            className="grid h-8 w-8 place-items-center rounded-lg text-white/35 hover:bg-white/5 hover:text-white/70"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
        <button aria-disabled="true" title={PREVIEW_HINT} type="button" aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-white/35 hover:bg-white/5 hover:text-white/70">
          <Plus className="h-4 w-4 rotate-45" />
        </button>
      </div>
    </aside>
  );
}

function LeftPanel({
  project,
  activeSceneId,
  onSelectScene,
}: {
  project: StudioProject | null;
  activeSceneId: string | null;
  onSelectScene: (id: string) => void;
}) {
  const tabs = [
    { icon: ImageIcon, label: "Media", active: true },
    { icon: Grid3X3, label: "Elements" },
    { icon: Sparkles, label: "Effects" },
    { icon: Wand2, label: "AI" },
  ];
  const tree: Array<{ icon: typeof Users; label: string; count?: string; active?: boolean }> = [
    { icon: Folder, label: "Project Assets", active: true },
    { icon: Box, label: "Stock Library" },
    { icon: Sparkles, label: "Generated Assets" },
    { icon: Layers, label: "My Library" },
    { icon: Star, label: "Favorites" },
  ];
  const assetCount = project ? String(project.characters + project.assets + project.audio) : "—";
  const sceneRows =
    project && project.scenes.length > 0
      ? project.scenes.slice(0, 3).map((s) => ({
          id: s.id,
          name: s.name,
          duration: Math.round(s.duration),
          active: s.id === activeSceneId,
        }))
      : [
          { id: "scene-1", name: "Scene 1", duration: 0, active: true },
          { id: "scene-2", name: "Scene 2", duration: 0, active: false },
          { id: "scene-3", name: "Scene 3", duration: 0, active: false },
        ];
  return (
    <section className="flex w-[232px] shrink-0 flex-col gap-2 overflow-y-auto border-r border-violet-500/15 bg-[#0a0514] px-2 pb-2 xl:w-[248px]">
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-violet-500/15 bg-[#0d0719] p-1">
        {tabs.map(({ icon: Icon, label, active }) => (
          <button aria-disabled="true" title={PREVIEW_HINT}
            key={label}
            type="button"
            className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[9px] transition ${
              active ? "bg-violet-600/25 text-violet-100" : "text-white/45 hover:text-white/80"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-0.5">
        {tree.map(({ icon: Icon, label, count, active }) => (
          <button aria-disabled="true" title={PREVIEW_HINT}
            key={label}
            type="button"
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] transition ${
              active ? "bg-violet-600/20 text-white" : "text-white/60 hover:bg-white/5"
            }`}
          >
            <Icon className={`h-3.5 w-3.5 ${active ? "text-violet-300" : "text-white/40"}`} />
            <span className="truncate">{label}</span>
            {(label === "Project Assets" ? assetCount : count) && (
              <span className="ml-auto rounded bg-violet-500/20 px-1.5 py-0.5 text-[9px] text-violet-200">
                {label === "Project Assets" ? assetCount : count}
              </span>
            )}
          </button>
        ))}
      </div>

      <label className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/35" />
        <input
          readOnly
          placeholder="Search assets..."
          aria-label="Search assets"
          className="w-full rounded-lg border border-violet-500/15 bg-[#120a20] py-1.5 pl-7 pr-2 text-[11px] text-white/70 placeholder:text-white/30 focus:outline-none"
        />
      </label>

      <div className="grid grid-cols-2 gap-1.5">
        {ASSETS.map((a) => (
          <figure key={a.name} className="overflow-hidden rounded-lg border border-violet-500/15 bg-[#120a20]">
            <div className="relative aspect-[16/10]">
              <img src={a.src} alt={a.name} className="h-full w-full object-cover" />
              <button aria-disabled="true" title={PREVIEW_HINT}
                type="button"
                aria-label={`Download ${a.name}`}
                className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded bg-black/60 text-white/80 backdrop-blur"
              >
                <Download className="h-3 w-3" />
              </button>
            </div>
            <figcaption className="truncate px-1.5 py-1 text-[9px] text-white/55">{a.name}</figcaption>
          </figure>
        ))}
      </div>

      <div className="mt-1 flex items-center justify-between">
        <p className="text-[11px] font-medium text-white/80">Scene Manager</p>
        <button aria-disabled="true" title={PREVIEW_HINT} type="button" className="flex items-center gap-0.5 text-[9px] text-violet-300">
          <Plus className="h-3 w-3" /> Add Scene
        </button>
      </div>
      <div className="space-y-1">
        {sceneRows.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => project && onSelectScene(s.id)}
            aria-pressed={s.active}
            data-live="true"
            className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition ${
              s.active
                ? "border-violet-400/40 bg-violet-600/20 text-white"
                : "border-white/5 bg-[#0d0719] text-white/55 hover:border-violet-400/25"
            }`}
          >
            <span className="grid h-4 w-4 place-items-center rounded-sm bg-violet-500/25 text-[8px] text-violet-200">▣</span>
            <span className="truncate">{s.name}</span>
            {s.duration > 0 && <span className="font-mono text-[8px] text-white/30">{s.duration}s</span>}
            <Eye className="ml-auto h-3 w-3 text-white/35" />
          </button>
        ))}
      </div>
      <button aria-disabled="true" title={PREVIEW_HINT}
        type="button"
        className="flex items-center gap-1.5 rounded-lg border border-dashed border-violet-500/25 px-2 py-1.5 text-[10px] text-violet-300/80"
      >
        <Plus className="h-3 w-3" /> New Scene
      </button>
    </section>
  );
}

function Stage({ scene, tracks, fps }: { scene: SceneLite | undefined; tracks: TrackRow[]; fps: number }) {
  const duration = Math.max(1, scene?.duration ?? 30);
  const playhead = Number((duration * 0.42).toFixed(2));
  const progress = (playhead / duration) * 100;
  const ruler = Array.from({ length: 7 }, (_, i) => `${Math.round((duration / 6) * i)}s`);
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-1.5 overflow-hidden">
      {/* canvas toolbar */}
      <div className="flex h-9 items-center gap-2 rounded-xl border border-violet-500/15 bg-[#0d0719] px-2">
        <div className="mr-1 flex items-center gap-1 rounded-lg bg-[#0a0514] px-2 py-1 text-[10px] text-white/55">
          <Plus className="h-3 w-3" /> <ChevronDown className="h-3 w-3" />
        </div>
        {[RotateCcw, RotateCw, Crop, SlidersHorizontal, MousePointer2].map((Icon, i) => (
          <IconButton key={i} label={`tool ${i + 1}`}>
            <Icon className="h-3.5 w-3.5" />
          </IconButton>
        ))}
        <div className="ml-2 flex items-center gap-1 rounded-lg border border-violet-500/15 bg-[#0a0514] p-0.5">
          {["Edit", "Animate", "Blender", "Compositing", "AI Director"].map((t, i) => (
            <button aria-disabled="true" title={PREVIEW_HINT}
              key={t}
              type="button"
              className={`rounded-md px-2 py-1 text-[10px] ${
                i === 0 ? "bg-violet-600 text-white" : "text-white/50 hover:text-white/80"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* viewport */}
      <div className={`${CARD} relative flex min-h-0 flex-1 flex-col p-2`}>
        <div className="mb-1.5 flex items-center gap-2 text-[9px] text-white/45">
          <span className="rounded bg-[#0a0514] px-1.5 py-0.5">1080p <ChevronDown className="inline h-2.5 w-2.5" /></span>
          <span className="ml-auto rounded bg-[#0a0514] px-1.5 py-0.5">100%</span>
          <Maximize2 className="h-3 w-3" />
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-lg bg-black">
          <img src="/vz/studio/hero.jpg" alt="Anime scene preview" className="h-full w-full scale-110 object-cover" />
          {/* selection frame */}
          <div className="pointer-events-none absolute inset-[6%] rounded-sm border border-dashed border-white/50">
            {["left-0 top-0", "right-0 top-0", "left-0 bottom-0", "right-0 bottom-0"].map((pos) => (
              <span key={pos} className={`absolute ${pos} h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-white bg-violet-500`} />
            ))}
            <span className="absolute left-1/2 top-0 h-3 w-px -translate-y-3 bg-white/70" />
          </div>
          <div className="absolute left-2 top-2 flex gap-1">
            <span className="rounded bg-black/60 px-1.5 py-0.5 text-[9px] text-white/70">{scene?.name ?? "Scene 1"}</span>
          </div>
          <button aria-disabled="true" title={PREVIEW_HINT}
            type="button"
            aria-label="Download frame"
            className="absolute bottom-2 left-2 grid h-6 w-6 place-items-center rounded bg-black/60 text-white/70 backdrop-blur"
          >
            <Download className="h-3 w-3" />
          </button>
        </div>

        {/* transport */}
        <div className="mt-1.5 flex items-center gap-2">
          <div className="relative h-1 flex-1 rounded-full bg-white/10">
            <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${progress}%` }} />
            <span className="absolute -top-1 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-white bg-violet-500" style={{ left: `${progress}%` }} />
          </div>
          <div className="flex items-center gap-1 text-white/70">
            <IconButton label="Previous frame"><SkipBack className="h-3.5 w-3.5" /></IconButton>
            <button aria-disabled="true" title={PREVIEW_HINT} type="button" aria-label="Play" className="grid h-7 w-7 place-items-center rounded-full bg-white text-black">
              <Play className="h-3.5 w-3.5" />
            </button>
            <IconButton label="Next frame"><SkipForward className="h-3.5 w-3.5" /></IconButton>
            <IconButton label="Pause"><Pause className="h-3.5 w-3.5" /></IconButton>
          </div>
          <span className="rounded bg-[#0a0514] px-1.5 py-0.5 font-mono text-[9px] text-white/55">
            {timecode(playhead, fps)} / {timecode(duration, fps)}
          </span>
          <div className="flex items-center gap-1 text-white/45">
            <Volume2 className="h-3.5 w-3.5" />
            <Camera className="h-3.5 w-3.5" />
            <Grid3X3 className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>

      {/* timeline */}
      <div className={`${CARD} p-2`}>
        <div className="mb-1 flex items-center gap-1 text-white/50">
          {[MousePointer2, Scissors, Copy, Grid3X3, Upload, Lock].map((Icon, i) => (
            <IconButton key={i} label={`timeline tool ${i + 1}`} className="h-6 w-6">
              <Icon className="h-3 w-3" />
            </IconButton>
          ))}
          <span className="ml-auto text-[9px] text-white/35">{fps} FPS</span>
        </div>

        <div className="flex">
          <div className="w-[92px] shrink-0" />
          <div className="relative flex-1">
            <div className="mb-1 flex justify-between font-mono text-[8px] text-white/35">
              {ruler.map((r) => <span key={r}>{r}</span>)}
            </div>
            <span className="absolute top-0 h-full" style={{ left: `${progress}%` }}>
              <span className="block h-2 w-2 -translate-x-1/2 rotate-45 bg-violet-400" />
              <span className="block h-full w-px bg-violet-400/80" />
            </span>
          </div>
        </div>

        <div className="space-y-1">
          {tracks.map((track) => {
            const Icon = track.icon;
            return (
              <div key={track.name} className="flex items-center gap-1">
                <div className="flex w-[92px] shrink-0 items-center gap-1.5 text-[9px] text-white/50">
                  <Icon className="h-3 w-3" /> {track.name}
                  <Eye className="ml-auto h-2.5 w-2.5 text-white/25" />
                </div>
                <div className="relative h-5 flex-1 overflow-hidden rounded bg-[#0a0514]">
                  {track.clips.map((clip, i) => {
                    const tone =
                      clip.tone === "cyan"
                        ? "border-cyan-300/60 bg-gradient-to-r from-cyan-500 to-teal-400 text-cyan-50"
                        : clip.tone === "audio"
                          ? "border-emerald-300/40 bg-[repeating-linear-gradient(90deg,rgba(16,185,129,0.85)_0_2px,rgba(16,185,129,0.35)_2px_4px)]"
                          : clip.tone === "image"
                            ? "border-violet-400/30"
                            : "border-violet-300/50 bg-gradient-to-r from-violet-600 to-purple-500 text-white";
                    return (
                      <div
                        key={i}
                        style={{ left: `${clip.left}%`, width: `${clip.width}%` }}
                        className={`absolute top-0 h-full overflow-hidden rounded border ${tone} px-1 text-[8px] leading-5`}
                      >
                        {clip.tone === "image" ? (
                          <img src="/vz/studio/bg-city.jpg" alt="" className="h-full w-full object-cover opacity-70" />
                        ) : (
                          clip.label
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function RightPanel() {
  return (
    <section className="flex w-[240px] shrink-0 flex-col gap-2 overflow-y-auto border-l border-violet-500/15 bg-[#0a0514] px-2 pb-2 xl:w-[258px]">
      <div className="flex items-center gap-3 border-b border-violet-500/10 px-1 py-1 text-[10px]">
        <span className="rounded bg-violet-600/25 px-2 py-1 text-violet-100">AI Assistant</span>
        <span className="text-white/45">Properties</span>
        <span className="text-white/45">Effects</span>
      </div>

      <div className={`${SOFT} space-y-1.5 p-2`}>
        <div className="flex items-center gap-1.5">
          <span className="grid h-5 w-5 place-items-center rounded bg-violet-500/25 text-violet-200"><Sparkles className="h-3 w-3" /></span>
          <div>
            <p className="text-[11px] font-medium">Scene Enhancer</p>
            <p className="text-[8px] text-white/40">Improve lighting, colors &amp; mood</p>
          </div>
        </div>
        <img src="/vz/studio/bg-city.jpg" alt="" className="h-[54px] w-full rounded object-cover" />
        <button aria-disabled="true" title={PREVIEW_HINT} type="button" className="h-6 w-full rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-[10px] font-medium">
          Apply
        </button>
      </div>

      <div className={`${SOFT} space-y-1.5 p-2`}>
        <div className="flex items-center gap-1.5">
          <span className="grid h-5 w-5 place-items-center rounded bg-fuchsia-500/25 text-fuchsia-200"><Users className="h-3 w-3" /></span>
          <div>
            <p className="text-[11px] font-medium">Character Animator</p>
            <p className="text-[8px] text-white/40">Animate your character</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <img src="/vz/studio/char-main.jpg" alt="" className="h-10 w-10 rounded object-cover" />
          <button aria-disabled="true" title={PREVIEW_HINT} type="button" className="ml-auto h-6 rounded-md bg-violet-600 px-4 text-[10px] font-medium">Start</button>
        </div>
      </div>

      <div className={`${SOFT} space-y-1.5 p-2`}>
        <div className="flex items-center gap-1.5">
          <span className="grid h-5 w-5 place-items-center rounded bg-purple-500/25 text-purple-200"><Zap className="h-3 w-3" /></span>
          <div>
            <p className="text-[11px] font-medium">VFX Generator</p>
            <p className="text-[8px] text-white/40">Add stunning effects</p>
          </div>
        </div>
        <img src="/vz/studio/effect-magic.jpg" alt="" className="h-[46px] w-full rounded object-cover" />
        <button aria-disabled="true" title={PREVIEW_HINT} type="button" className="h-6 w-full rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-[10px] font-medium">
          Generate
        </button>
      </div>

      <p className="px-1 text-[10px] font-medium text-white/70">Quick Tools</p>
      <div className="grid grid-cols-4 gap-1">
        {[
          { icon: Scissors, label: "Cut" },
          { icon: Copy, label: "Copy" },
          { icon: Grid3X3, label: "Paste" },
          { icon: Layers, label: "Split" },
          { icon: Gauge, label: "Speed" },
          { icon: Palette, label: "Color" },
          { icon: MousePointer2, label: "Motion" },
          { icon: Upload, label: "Export" },
        ].map(({ icon: Icon, label }) => (
          <button aria-disabled="true" title={PREVIEW_HINT}
            key={label}
            type="button"
            className="flex flex-col items-center gap-1 rounded-lg border border-violet-500/10 bg-[#0d0719] py-1.5 text-[8px] text-white/55 hover:border-violet-400/30 hover:text-white"
          >
            <Icon className="h-3.5 w-3.5 text-violet-300" />
            {label}
          </button>
        ))}
      </div>

      <div className={`${SOFT} space-y-1.5 p-2`}>
        <p className="text-[10px] font-medium text-white/70">Render &amp; Export</p>
        <div className="flex items-center justify-between rounded bg-[#0a0514] px-2 py-1 text-[9px] text-white/55">
          Export <Upload className="h-3 w-3" />
        </div>
        {[
          ["Quality", "Not rendered"],
          ["Format", "MP4 (planned)"],
          ["FPS", "Not rendered"],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between rounded bg-[#0a0514] px-2 py-1 text-[9px]">
            <span className="text-white/40">{k}</span>
            <span className="text-white/65">{v}</span>
          </div>
        ))}
        <p className="text-[8px] leading-snug text-amber-300/70">
          No encoder is connected in this preview, so nothing is rendered or exported.
        </p>
        <button aria-disabled="true" title={PREVIEW_HINT} type="button" className="h-7 w-full rounded-md border border-white/10 bg-white/5 text-[10px] font-semibold text-white/40">
          Render unavailable
        </button>
      </div>
    </section>
  );
}

function MobileScreen({
  framed = false,
  scene,
  tracks,
  scenes,
  onSelectScene,
}: {
  framed?: boolean;
  scene?: SceneLite | undefined;
  tracks?: TrackRow[];
  scenes?: SceneLite[];
  onSelectScene?: (id: string) => void;
}) {
  const total = Math.max(1, scene?.duration ?? 30);
  const pos = Number((total * 0.42).toFixed(1));
  const mmss = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const tiles = [
    { icon: Scissors, label: "Edit" },
    { icon: Sparkles, label: "Animate" },
    { icon: Film, label: "Render" },
    { icon: Wand2, label: "AI Tools" },
    { icon: Zap, label: "Effects" },
    { icon: Package, label: "Assets" },
  ];
  // One lane per real timeline track keeps the mobile card compact and honest
  // even when a project scene only contains a single shot.
  const tones = ["bg-violet-500/70", "bg-purple-500/70", "bg-cyan-400/70", "bg-emerald-400/70", "bg-violet-400/50"];
  const rows = tracks && tracks.length > 0
    ? tracks.map((track, i) => ({
        n: String(i + 1).padStart(2, "0"),
        name: track.name,
        clip: track.clips[0]?.label || `${track.name} track`,
        tone: tones[i % tones.length]!,
      }))
    : [
        { n: "01", name: "Character", clip: "Character Move", tone: tones[0]! },
        { n: "02", name: "Effects", clip: "Magic Effect", tone: tones[1]! },
        { n: "03", name: "Camera", clip: "Camera Zoom", tone: tones[2]! },
        { n: "04", name: "Audio", clip: "Audio track", tone: tones[3]! },
      ];
  return (
    <div
      className={
        framed
          ? "relative w-[276px] shrink-0 overflow-hidden rounded-[34px] border-[5px] border-[#1b0e2e] bg-[#07030e] shadow-[0_24px_60px_-20px_rgba(139,92,246,0.65)]"
          : "relative min-h-screen w-full bg-[#07030e]"
      }
    >
      <div className={framed ? "flex h-[620px] flex-col px-2.5 pb-2 pt-1.5" : "flex min-h-screen flex-col px-4 pb-4 pt-2"}>
        {/* status */}
        <div className="flex items-center justify-between px-1 text-[9px] text-white/70">
          <span>9:41</span>
          <div className="flex items-center gap-1">
            <span className="text-[7px] tracking-tight">▮▮▮</span>
            <Wifi className="h-2.5 w-2.5" />
            <Battery className="h-3 w-3" />
          </div>
        </div>

        {/* app header */}
        <div className="mt-1 flex items-center gap-2">
          <div className="grid h-6 w-6 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-fuchsia-600 text-[9px] font-black">VZ</div>
          <Bell className="ml-auto h-3.5 w-3.5 text-white/60" />
          <div className="h-6 w-6 overflow-hidden rounded-full border border-violet-400/40">
            <img src="/vz/studio/char-main.jpg" alt="" className="h-full w-full object-cover" />
          </div>
        </div>

        {/* tabs */}
        <div role="tablist" aria-label="Studio sections (preview)" className="mt-2 flex items-center gap-1 rounded-lg bg-[#0d0719] p-1 text-[10px]">
          <span role="tab" aria-selected="true" aria-disabled="true" title={PREVIEW_HINT} className="rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1 font-medium">Studio</span>
          <span role="tab" aria-selected="false" aria-disabled="true" title={PREVIEW_HINT} className="px-2 text-white/50">AI</span>
          <span role="tab" aria-selected="false" aria-disabled="true" title={PREVIEW_HINT} className="px-2 text-white/50">Assets</span>
          <span className="ml-auto rounded bg-amber-400/15 px-1.5 py-0.5 text-[6px] text-amber-300/90">Preview</span>
        </div>

        {/* hero */}
        <div className="relative mt-2 overflow-hidden rounded-xl border border-violet-500/20">
          <img src="/vz/studio/hero.jpg" alt="" className={`${framed ? "h-[104px]" : "h-[200px]"} w-full scale-110 object-cover`} />
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1.5 rounded-md bg-black/55 px-1.5 py-1 backdrop-blur">
            <span className="grid h-4 w-4 place-items-center rounded-full bg-white text-black"><Play className="h-2 w-2" /></span>
            <div className="h-0.5 flex-1 rounded-full bg-white/25">
              <div className="h-full rounded-full bg-violet-400" style={{ width: "42%" }} />
            </div>
            <span className="font-mono text-[7px] text-white/70">{mmss(pos)} / {mmss(total)}</span>
          </div>
        </div>

        {/* tool tiles */}
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {tiles.map(({ icon: Icon, label }) => (
            <button aria-disabled="true" title={PREVIEW_HINT}
              key={label}
              type="button"
              className="flex flex-col items-center gap-1 rounded-lg border border-violet-500/15 bg-[#0d0719] py-2 text-[8px] text-white/65"
            >
              <span className="grid h-6 w-6 place-items-center rounded-md bg-violet-500/15 text-violet-300"><Icon className="h-3 w-3" /></span>
              {label}
            </button>
          ))}
        </div>

        {/* timeline */}
        <div className="mt-2 flex flex-col rounded-xl border border-violet-500/15 bg-[#0d0719] p-1.5">
          <div className="flex items-center justify-between text-[9px] text-white/65">
            <span className="font-medium">Timeline</span>
            <SlidersHorizontal className="h-2.5 w-2.5 text-white/40" />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[6px] text-white/30">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i}>{Math.round((total / 6) * i)}s</span>
            ))}
          </div>
          <div className={framed ? "mt-0.5 space-y-1" : "mt-1 space-y-1"}>
            {rows.map((r) => (
              <div key={r.n} className="flex items-center gap-1">
                <span className="w-3 shrink-0 font-mono text-[6px] text-white/30">{r.n}</span>
                <div className="min-w-0 flex-1 rounded bg-[#0a0514] px-1 py-0.5">
                  <p className="truncate text-[7px] text-white/45">{r.name}</p>
                  <div className={`mt-0.5 h-2 truncate rounded-sm px-1 text-[6px] leading-2 text-white/90 ${r.tone}`}>{r.clip}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* scenes + quick tools (full-screen app only, fills the column) */}
        {!framed && (
          <>
            <div className="mt-2 rounded-xl border border-violet-500/15 bg-[#0d0719] p-1.5">
              <div className="flex items-center justify-between text-[9px] text-white/65">
                <span className="font-medium">Scenes</span>
                <span className="text-[7px] text-white/35">{(scenes ?? []).length} total</span>
              </div>
              <div className="mt-1 space-y-1">
                {(scenes ?? []).length === 0 && (
                  <p className="rounded-md border border-dashed border-white/10 px-1.5 py-1 text-[7px] text-white/35">
                    No project loaded — demo layout
                  </p>
                )}
                {(scenes ?? []).slice(0, 4).map((s) => {
                  const active = s.id === scene?.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectScene?.(s.id)}
                      aria-pressed={active}
                      data-live="true"
                      className={`flex w-full items-center gap-1.5 rounded-md border px-1.5 py-1 text-left text-[8px] ${
                        active
                          ? "border-violet-400/40 bg-violet-600/25 text-white"
                          : "border-white/5 bg-[#0a0514] text-white/55"
                      }`}
                    >
                      <span className="grid h-3.5 w-3.5 place-items-center rounded-sm bg-violet-500/25 text-[6px] text-violet-200">▣</span>
                      <span className="truncate">{s.name}</span>
                      <span className="ml-auto font-mono text-[6px] text-white/35">{Math.round(s.duration)}s</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {[
                { icon: Scissors, label: "Cut" },
                { icon: Copy, label: "Copy" },
                { icon: Crop, label: "Crop" },
                { icon: Upload, label: "Export" },
              ].map(({ icon: Icon, label }) => (
                <button aria-disabled="true" title={PREVIEW_HINT}
                  key={label}
                  type="button"
                  className="flex flex-col items-center gap-0.5 rounded-lg border border-violet-500/12 bg-[#0d0719] py-1.5 text-[7px] text-white/55"
                >
                  <Icon className="h-3 w-3 text-violet-300" />
                  {label}
                </button>
              ))}
            </div>

            <Link
              to="/animation"
              className="mt-2 flex items-center gap-2 rounded-xl border border-violet-500/15 bg-[#0d0719] px-2 py-2 text-[8px] text-white/60"
            >
              <span className="grid h-5 w-5 place-items-center rounded-md bg-violet-500/15 text-violet-300">
                <Folder className="h-3 w-3" />
              </span>
              <span className="min-w-0">
                <span className="block text-white/75">{(scenes ?? []).length} scenes · {tracks?.length ?? 0} tracks</span>
                <span className="block text-[6px] text-white/35">Open full project in Animation Studio</span>
              </span>
              <ChevronDown className="ml-auto h-3 w-3 -rotate-90 text-white/40" />
            </Link>
          </>
        )}

        {/* bottom nav */}
        <div className="mt-auto flex items-end justify-between rounded-xl border border-violet-500/15 bg-[#0a0514] px-2 py-1.5 pt-3 text-[7px] text-white/45">
          {[
            { icon: Home, label: "Home" },
            { icon: Folder, label: "Projects" },
          ].map(({ icon: Icon, label }) => (
            <span key={label} className="flex flex-col items-center gap-0.5"><Icon className="h-3 w-3" />{label}</span>
          ))}
          <span className="-mt-4 grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-[0_0_20px_-4px_rgba(168,85,247,1)]">
            <Plus className="h-4 w-4" />
          </span>
          {[
            { icon: Film, label: "Render" },
            { icon: SlidersHorizontal, label: "More" },
          ].map(({ icon: Icon, label }) => (
            <span key={label} className="flex flex-col items-center gap-0.5"><Icon className="h-3 w-3" />{label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function FeatureStrip() {
  const cards = [
    { icon: Star, title: `${ANIM_FEATURE_REGISTRY.length} Features`, sub: "Animation registry" },
    { icon: Layers, title: "3-in-1 Platform", sub: "Editing · Animation · Nexus" },
    { icon: Wand2, title: "AI-Ready", sub: "Provider key required" },
    { icon: Gauge, title: "Status-labelled", sub: "Ready · Partial · Planned" },
    { icon: Clapperboard, title: "Cross-Platform", sub: "PC · Mobile · Web" },
  ];
  return (
    <div className="flex shrink-0 items-stretch gap-2 border-t border-violet-500/15 bg-[#0a0514] px-3 py-2">
      {cards.map(({ icon: Icon, title, sub }) => (
        <div key={title} className="flex flex-1 items-center gap-2 rounded-xl border border-violet-500/15 bg-gradient-to-b from-[#150c25] to-[#0d0719] px-2.5 py-1.5">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-500/15 text-violet-300"><Icon className="h-3.5 w-3.5" /></span>
          <div className="leading-tight">
            <p className="text-[10px] font-semibold">{title}</p>
            <p className="text-[8px] text-white/40">{sub}</p>
          </div>
        </div>
      ))}
      <div className="ml-2 hidden items-center gap-2 xl:flex">
        <div className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 text-[10px] font-black">VZ</div>
        <div className="leading-tight">
          <p className="text-[11px] font-semibold">VZ Animation</p>
          <p className="text-[8px] text-white/40">Powerful. Simple. AI-Powered.</p>
        </div>
      </div>
    </div>
  );
}

function StatusBar({ project }: { project: StudioProject | null }) {
  const ai = getAIStatus();
  return (
    <div className="flex shrink-0 items-center gap-3 border-t border-violet-500/15 bg-[#0a0514] px-3 py-1 text-[8px] text-white/40">
      <span>VZ Animation v2.0</span>
      <span className="max-w-[180px] truncate text-white/55">{project ? project.name : "Demo workspace"}</span>
      <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-amber-300/90">Preview UI — panel controls are visual only</span>
      <span className="flex items-center gap-1 text-emerald-300/80"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> {project ? "Stored in browser" : "No project selected"}</span>
      <span className="ml-auto">Project FPS: {project?.fps ?? 24}</span>
      <span className="flex items-center gap-1"><Cpu className="h-2.5 w-2.5" /> Render: browser preview</span>
      <span className={`flex items-center gap-1 ${ai.configured ? "text-emerald-300/80" : "text-amber-300/80"}`}>
        <Sparkles className="h-2.5 w-2.5" /> AI: {ai.configured ? "provider configured" : "not connected"}
      </span>
      <span>Workspace: Animation Studio <ChevronDown className="inline h-2.5 w-2.5" /></span>
      <span className="flex items-center gap-1">
        <Square className="h-2.5 w-2.5" /><Square className="h-2.5 w-2.5" /><Maximize2 className="h-2.5 w-2.5" />
      </span>
    </div>
  );
}

export function VzAnimationStudio() {
  const project = useStudioProject();
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const scenes = project?.scenes ?? [];
  const scene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0];
  const tracks = sceneTracks(scene, project?.audio ?? 0);

  return (
    <div data-preview="ui" className="min-h-screen w-full bg-[#06030d] text-white">
      <p className="sr-only" role="note">
        {PREVIEW_HINT} Scene rows in the Scene Manager and the mobile Scenes list are live and switch the
        preview; project names, scenes, shots and tracks come from the selected animation project.
      </p>
      {/* ── Mobile app (below lg) ── */}
      <div className="lg:hidden">
        <MobileScreen scene={scene} tracks={tracks} scenes={scenes} onSelectScene={setActiveSceneId} />
      </div>

      {/* ── Desktop studio ── */}
      <div className="hidden h-screen overflow-hidden bg-[radial-gradient(80%_60%_at_50%_-10%,rgba(124,58,237,0.22),transparent_70%)] lg:flex">
        <Rail />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar projectName={project?.name ?? "Demo workspace"} />
          <div className="flex min-h-0 flex-1 gap-2 px-2 py-2">
            <div className="flex min-h-0 flex-1 gap-2 rounded-2xl border border-violet-500/15 bg-[#08040f]/80 p-2 shadow-[0_30px_80px_-40px_rgba(139,92,246,0.8)]">
              <LeftPanel project={project} activeSceneId={scene?.id ?? null} onSelectScene={setActiveSceneId} />
              <Stage scene={scene} tracks={tracks} fps={project?.fps ?? 24} />
              <RightPanel />
            </div>
            <div className="hidden min-[1400px]:block">
              <MobileScreen framed scene={scene} tracks={tracks} />
            </div>
          </div>
          <StatusBar project={project} />
          <FeatureStrip />
        </div>
      </div>
    </div>
  );
}

export default VzAnimationStudio;
