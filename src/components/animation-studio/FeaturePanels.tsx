/**
 * Vorzeliqzy Animation Studio — Character & Asset Panels
 * ──────────────────────────────────────────────────────
 * Height Chart (#3, FREE), Model Sheets / Pose Library (#7, FREE),
 * Asset Management (#16, FREE), Dependency Graph (#12, PREMIUM),
 * Multiplane Camera (#10, PREMIUM), Lens Simulator (#15, PREMIUM),
 * Blocking controls (#5, FREE), Guides (#9, FREE), Animatic (#6, FREE).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Search,
  Copy,
  Play,
  Ruler,
  GripVertical,
  AlertTriangle,
  Check,
  Layers,
  Camera,
  Move3d,
  Music,
  VolumeX,
  Image as ImageIcon,
  User,
  Clapperboard,
  ChevronLeft,
  ChevronRight,
  Pencil,
} from "lucide-react";
import { useAnimStudio } from "@/lib/animation-studio/context";
import { usePlan } from "@/lib/entitlements";
import {
  depthOfField,
  defaultRigState,
  type AnimAudioCue,
  type AnimCharacter,
  type AudioTrackKind,
  type MultiplaneLayer,
} from "@/lib/animation-studio/types";
import { CuePlaybackRunner, cueGainAt, getAssetPeaks } from "@/lib/animation-studio/audio-engine";
import {
  assetKindFor,
  classifyAssetData,
  ingestKindOf,
  readFileAsDataUrl,
} from "@/lib/animation-studio/media-ingest";
import { auditProjectAssets } from "@/lib/animation-studio/video-bridge";

/* ═══════════════ #3 — Character Height Chart (FREE) ═══════════════ */

export function HeightChartPanel() {
  const { project, addCharacter, updateCharacter, removeCharacter, moveCharacter } =
    useAnimStudio();
  const [name, setName] = useState("");
  const [height, setHeight] = useState(170);
  const [snap, setSnap] = useState(false);
  const characters = project?.characters ?? [];

  // Proportional scale: tallest character = 100% of chart height
  const maxH = Math.max(180, ...characters.map((c) => c.heightUnits));

  const addMeasurement = (c: AnimCharacter, label: string, value: number) => {
    updateCharacter(c.id, {
      measurements: [
        ...c.measurements,
        { id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, label, value },
      ],
    });
  };

  return (
    <div className="space-y-3 p-3">
      {/* Add character */}
      <div className="flex gap-1.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Character name"
          className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
        />
        <input
          type="number"
          value={height}
          min={20}
          max={400}
          onChange={(e) => setHeight(Number(e.target.value))}
          className="w-16 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-center text-xs tabular-nums outline-none"
          aria-label="Height in units"
        />
        <button
          type="button"
          onClick={() => {
            if (!name.trim()) return;
            addCharacter({
              name: name.trim(),
              views: {},
              heightUnits: height,
              measurements: [],
              palette: [],
              tags: [],
              notes: "",
              thumbnail: null,
              rig: defaultRigState(),
            });
            setName("");
            setHeight(170);
          }}
          className="vz-btn-gold px-3 text-[11px]"
        >
          <Plus className="size-3.5" />
        </button>
      </div>

      {/* Chart */}
      {characters.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/30 py-8 text-center">
          <Ruler className="mx-auto size-6 text-muted-foreground/30" />
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Add characters to compare their heights
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border/30 bg-surface p-3">
          <div className="flex justify-between pb-2">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Chart · 1 unit = 1 cm reference
            </span>
            <button
              type="button"
              onClick={() => setSnap((s) => !s)}
              className={`rounded-md border px-1.5 py-0.5 text-[9px] font-semibold ${snap ? "border-teal/40 bg-teal/10 text-teal" : "border-border/30 text-muted-foreground"}`}
            >
              snap {snap ? "on" : "off"}
            </button>
          </div>
          {/* Reference grid lines every 50 units */}
          <div className="relative flex h-56 items-end gap-3">
            {[50, 100, 150, 200]
              .filter((g) => g <= maxH)
              .map((g) => (
                <div
                  key={g}
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/30"
                  style={{ bottom: `${(g / maxH) * 100}%` }}
                >
                  <span className="absolute -top-3.5 right-0 text-[8px] tabular-nums text-muted-foreground/40">
                    {g}
                  </span>
                </div>
              ))}
            {characters.map((c, ci) => (
              <div key={c.id} className="group relative flex min-w-0 flex-1 flex-col items-center">
                {/* Height bar — draggable to resize with optional snap */}
                <div
                  role="slider"
                  aria-label={`${c.name} height`}
                  aria-valuenow={c.heightUnits}
                  aria-valuemin={20}
                  aria-valuemax={400}
                  tabIndex={0}
                  onPointerDown={(e) => {
                    const bar = e.currentTarget;
                    bar.setPointerCapture(e.pointerId);
                    const rect = bar.parentElement?.getBoundingClientRect();
                    if (!rect) return;
                    const move = (ev: PointerEvent | React.PointerEvent) => {
                      const clientY = "clientY" in ev ? ev.clientY : 0;
                      const pct = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
                      let v = Math.round(pct * maxH);
                      if (snap) v = Math.round(v / 10) * 10;
                      updateCharacter(c.id, { heightUnits: Math.max(20, Math.min(400, v)) });
                    };
                    const moveHandler = (ev: PointerEvent) => move(ev);
                    const up = () => {
                      window.removeEventListener("pointermove", moveHandler);
                      window.removeEventListener("pointerup", up);
                    };
                    window.addEventListener("pointermove", moveHandler);
                    window.addEventListener("pointerup", up);
                  }}
                  className="w-full cursor-ns-resize rounded-t-md bg-gradient-to-t from-primary/60 to-primary/25 transition-colors hover:from-primary/70"
                  style={{ height: `${(c.heightUnits / maxH) * 100}%`, minHeight: 8 }}
                >
                  <span className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[8px] font-bold tabular-nums text-gold">
                    {c.heightUnits}
                  </span>
                </div>
                <span className="mt-1 max-w-full truncate text-[9px] font-semibold">{c.name}</span>
                {/* Reorder (Batch 1): shift this character left/right on the chart */}
                <div className="absolute -top-1 left-0 hidden gap-0.5 group-hover:flex">
                  <button
                    type="button"
                    onClick={() => moveCharacter(ci, ci - 1)}
                    disabled={ci === 0}
                    className="rounded-full bg-black/60 p-0.5 text-white/70 disabled:opacity-30"
                    aria-label={`Move ${c.name} left`}
                  >
                    <ChevronLeft className="size-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCharacter(ci, ci + 1)}
                    disabled={ci === characters.length - 1}
                    className="rounded-full bg-black/60 p-0.5 text-white/70 disabled:opacity-30"
                    aria-label={`Move ${c.name} right`}
                  >
                    <ChevronRight className="size-2.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeCharacter(c.id)}
                  className="absolute -top-1 right-0 hidden rounded-full bg-red-500/80 p-0.5 text-white group-hover:block"
                  aria-label={`Remove ${c.name}`}
                >
                  <Trash2 className="size-2.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reference sheets per character: front/side/back image URLs (#4) + measurements */}
      {characters.map((c) => (
        <details key={c.id} className="rounded-xl border border-border/20 bg-surface px-3 py-2">
          <summary className="cursor-pointer text-[11px] font-semibold text-foreground/80">
            {c.name} — {c.measurements.length} measurement{c.measurements.length === 1 ? "" : "s"}
            {Object.keys(c.views).length > 0 && <span className="text-gold/70"> · refs</span>}
          </summary>
          <div className="mt-2 space-y-1">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Reference views (URL or data-URL)
            </span>
            {(["front", "side", "back", "three_quarter"] as const).map((view) => (
              <div key={view} className="flex items-center gap-1.5">
                <span className="w-20 shrink-0 text-[9px] capitalize text-muted-foreground">
                  {view.replace("_", " ")}
                </span>
                <input
                  value={c.views[view] ?? ""}
                  onChange={(e) =>
                    updateCharacter(c.id, { views: { ...c.views, [view]: e.target.value } })
                  }
                  placeholder="image URL…"
                  className="min-w-0 flex-1 rounded border border-border/25 bg-[oklch(0.12_0.01_265)] px-1.5 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
                />
                {c.views[view] && (
                  <img
                    src={c.views[view]}
                    alt={`${c.name} ${view}`}
                    className="size-8 shrink-0 rounded border border-border/25 object-cover"
                  />
                )}
              </div>
            ))}
            <span className="mt-1 block text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Measurements
            </span>
            {c.measurements.map((m) => (
              <div key={m.id} className="flex items-center gap-1.5">
                <span className="flex-1 truncate text-[10px] text-muted-foreground">{m.label}</span>
                <input
                  type="number"
                  value={m.value}
                  onChange={(e) =>
                    updateCharacter(c.id, {
                      measurements: c.measurements.map((x) =>
                        x.id === m.id ? { ...x, value: Number(e.target.value) } : x,
                      ),
                    })
                  }
                  className="w-16 rounded border border-border/30 bg-surface-raised px-1.5 py-0.5 text-right text-[10px] tabular-nums outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateCharacter(c.id, {
                      measurements: c.measurements.filter((x) => x.id !== m.id),
                    })
                  }
                  className="rounded p-0.5 text-muted-foreground/50 hover:text-red-400"
                  aria-label="Remove measurement"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => addMeasurement(c, `Measurement ${c.measurements.length + 1}`, 50)}
              className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border/30 py-1 text-[9px] text-muted-foreground"
            >
              <Plus className="size-3" /> add measurement
            </button>
          </div>
        </details>
      ))}
    </div>
  );
}

/* ═══════════════ #7 — Multi-Angle Model Sheets & Pose Library (FREE) ═══════════════ */

const VIEWS = ["front", "side", "back", "three_quarter", "custom"] as const;

export function ModelSheetsPanel() {
  const { project, addPose, removePose, updatePose, duplicatePose, addStageLayer, updateShot } =
    useAnimStudio();
  const [filterChar, setFilterChar] = useState("");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [newPose, setNewPose] = useState({
    name: "",
    view: "front" as (typeof VIEWS)[number],
    imageUrl: "",
    tags: "",
    category: "general",
  });
  const [targetShot, setTargetShot] = useState("");
  const [renamingPose, setRenamingPose] = useState<string | null>(null);

  const characters = useMemo(() => project?.characters ?? [], [project?.characters]);
  const poses = useMemo(() => project?.poses ?? [], [project?.poses]);
  const categories = useMemo(
    () => Array.from(new Set(poses.map((p) => p.category))).sort(),
    [poses],
  );

  const shown = useMemo(() => {
    let list = poses;
    if (filterChar) list = list.filter((p) => p.characterId === filterChar);
    if (categoryFilter) list = list.filter((p) => p.category === categoryFilter);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (p) => p.name.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }
    return list;
  }, [poses, filterChar, categoryFilter, query]);

  // All shots across scenes, for "apply pose to shot"
  const shotOptions = useMemo(
    () =>
      (project?.scenes ?? []).flatMap((s, si) =>
        s.shots.map((sh, hi) => ({
          id: `${s.id}|${sh.id}`,
          label: `${String(si + 1).padStart(2, "0")}.${String(hi + 1).padStart(2, "0")} ${sh.name}`,
        })),
      ),
    [project?.scenes],
  );

  const applyPoseToShot = (pose: (typeof poses)[number]) => {
    if (!targetShot || !project) return;
    const [sceneId, shotId] = targetShot.split("|");
    if (!sceneId || !shotId) return;
    const char = characters.find((c) => c.id === pose.characterId);
    addStageLayer(sceneId, shotId, "character", char?.id ?? null);
    if (char) {
      const shot = project.scenes.find((s) => s.id === sceneId)?.shots.find((x) => x.id === shotId);
      if (shot && !shot.characterIds.includes(char.id)) {
        updateShot(sceneId, shotId, { characterIds: [...shot.characterIds, char.id] });
      }
    }
  };

  return (
    <div className="space-y-3 p-3">
      {/* Add pose */}
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Add pose
        </span>
        <input
          value={newPose.name}
          onChange={(e) => setNewPose((p) => ({ ...p, name: e.target.value }))}
          placeholder="Pose name (e.g. Idle, Attack 1)"
          className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
        />
        <div className="flex gap-1.5">
          <select
            value={filterChar || newPose.view}
            onChange={(e) =>
              setNewPose((p) => ({ ...p, view: e.target.value as (typeof VIEWS)[number] }))
            }
            className="w-28 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
            aria-label="Pose view"
          >
            {VIEWS.map((v) => (
              <option key={v} value={v}>
                {v.replace("_", " ")}
              </option>
            ))}
          </select>
          <input
            value={newPose.imageUrl}
            onChange={(e) => setNewPose((p) => ({ ...p, imageUrl: e.target.value }))}
            placeholder="Image URL or data-URL"
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
          />
        </div>
        <div className="flex gap-1.5">
          <input
            value={newPose.category}
            onChange={(e) => setNewPose((p) => ({ ...p, category: e.target.value }))}
            placeholder="Category (idle / action…)"
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
          />
          <input
            value={newPose.tags}
            onChange={(e) => setNewPose((p) => ({ ...p, tags: e.target.value }))}
            placeholder="tags, comma, separated"
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
          />
        </div>
        <select
          value={filterChar}
          onChange={(e) => setFilterChar(e.target.value)}
          className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
          aria-label="Character"
        >
          <option value="">— assign to character —</option>
          {characters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            if (!newPose.name.trim()) return;
            addPose({
              characterId: filterChar ? filterChar : null,
              name: newPose.name.trim(),
              view: newPose.view,
              imageUrl: newPose.imageUrl || null,
              category: newPose.category.trim() || "general",
              tags: newPose.tags
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
              favorite: false,
              rigPose: null,
            });
            setNewPose({ name: "", view: "front", imageUrl: "", tags: "", category: "general" });
          }}
          className="vz-btn-gold w-full py-1.5 text-[11px]"
        >
          <Plus className="mr-1 inline size-3.5" /> Save pose
        </button>

        {/* Category filter (#5) */}
        {categories.length > 1 && (
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setCategoryFilter("")}
              className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${categoryFilter === "" ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
            >
              all
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${categoryFilter === cat ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Apply pose to shot (#5) — creates a real character layer on that shot */}
        <div className="flex gap-1.5">
          <select
            value={targetShot}
            onChange={(e) => setTargetShot(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-xs outline-none"
            aria-label="Target shot for pose"
          >
            <option value="">— apply pose to shot… —</option>
            {shotOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 rounded-lg border border-border/30 bg-surface px-2.5 py-1.5">
        <Search className="size-3.5 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search poses & tags…"
          className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground/40"
        />
      </div>

      {/* Pose grid */}
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/30 py-6 text-center text-[11px] text-muted-foreground">
          No poses yet. Model sheets organize front / side / back / three-quarter views per
          character.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {shown.map((p) => (
            <div
              key={p.id}
              className="group relative overflow-hidden rounded-xl border border-border/20 bg-surface"
            >
              <div className="grid h-20 place-items-center bg-surface-raised">
                {p.imageUrl ? (
                  <img src={p.imageUrl} alt={p.name} className="h-full w-full object-contain" />
                ) : (
                  <User className="size-6 text-muted-foreground/30" />
                )}
              </div>
              <div className="p-1.5">
                {renamingPose === p.id ? (
                  <input
                    autoFocus
                    value={p.name}
                    onChange={(e) => updatePose(p.id, { name: e.target.value })}
                    onBlur={() => setRenamingPose(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setRenamingPose(null);
                    }}
                    className="w-full rounded bg-surface-raised px-1 text-[10px] font-semibold outline-none"
                    aria-label="Rename pose"
                  />
                ) : (
                  <p className="flex items-center gap-1 truncate text-[10px] font-semibold">
                    {p.favorite && <span className="text-gold">★</span>}
                    {p.name}
                  </p>
                )}
                <p className="text-[8px] capitalize text-muted-foreground/50">
                  {p.category} · {p.view.replace("_", " ")}
                </p>
                {p.tags.length > 0 && (
                  <p className="mt-0.5 flex flex-wrap gap-0.5">
                    {p.tags.slice(0, 3).map((t) => (
                      <span
                        key={t}
                        className="rounded bg-surface-raised px-1 text-[7px] text-muted-foreground/60"
                      >
                        {t}
                      </span>
                    ))}
                  </p>
                )}
              </div>
              {/* Pose actions: favorite / duplicate / apply / delete (#5) */}
              <div className="absolute inset-x-1 top-1 hidden items-center justify-end gap-0.5 group-hover:flex">
                <button
                  type="button"
                  onClick={() => setRenamingPose(p.id)}
                  className="rounded-full bg-black/60 p-1 text-white/70"
                  aria-label="Rename pose"
                >
                  <Pencil className="size-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updatePose(p.id, { favorite: !p.favorite })}
                  className={`rounded-full p-1 ${p.favorite ? "bg-gold/90 text-black" : "bg-black/60 text-white/70"}`}
                  aria-label={p.favorite ? "Unfavorite pose" : "Favorite pose"}
                >
                  ★
                </button>
                <button
                  type="button"
                  onClick={() => duplicatePose(p.id)}
                  className="rounded-full bg-black/60 p-1 text-white/70"
                  aria-label="Duplicate pose"
                >
                  <Copy className="size-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removePose(p.id)}
                  className="rounded-full bg-red-500/80 p-1 text-white"
                  aria-label="Delete pose"
                >
                  <Trash2 className="size-2.5" />
                </button>
              </div>
              <button
                type="button"
                disabled={!targetShot}
                onClick={() => applyPoseToShot(p)}
                className="w-full rounded-b-xl border-t border-teal/20 bg-teal/[0.06] py-1 text-[8px] font-bold text-teal disabled:opacity-30"
              >
                apply to selected shot
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════ #16 — Asset Management (FREE) ═══════════════ */

const ASSET_KINDS = [
  { kind: "character", icon: User },
  { kind: "pose", icon: PersonIcon },
  { kind: "expression", icon: SmileIcon },
  { kind: "background", icon: ImageIcon },
  { kind: "prop", icon: BoxIcon },
  { kind: "audio", icon: Music },
  { kind: "storyboard", icon: Clapperboard },
  { kind: "camera_preset", icon: Camera },
  { kind: "palette", icon: PaletteIcon },
  { kind: "cycle", icon: RepeatIcon },
] as const;

// Small inline SVG icons to avoid extra lucide imports
function PersonIcon({ className }: { className?: string }) {
  return <User className={className} />;
}
function SmileIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
    </svg>
  );
}
function BoxIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M21 8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
      <path d="M3.3 7l8.7 5 8.7-5M12 22V12" />
    </svg>
  );
}
function PaletteIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="13.5" cy="6.5" r="1.5" />
      <circle cx="17.5" cy="10.5" r="1.5" />
      <circle cx="8.5" cy="7.5" r="1.5" />
      <circle cx="6.5" cy="12.5" r="1.5" />
      <path d="M12 2A10 10 0 002 12a10 10 0 0010 10 2 2 0 002-2c0-1-1-1.5-1-2.5s1-1.5 2-1.5h2a6 6 0 006-6c0-4.4-4-8-11-8z" />
    </svg>
  );
}
function RepeatIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M17 2l4 4-4 4M3 11v-1a4 4 0 014-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 01-4 4H3" />
    </svg>
  );
}

export function AssetPanel() {
  const { project, addAsset, updateAsset, removeAsset, addStageLayer } = useAnimStudio();
  const [targetShot, setTargetShot] = useState("");

  const shotOptions = useMemo(
    () =>
      (project?.scenes ?? []).flatMap((s, si) =>
        s.shots.map((sh, hi) => ({
          id: `${s.id}|${sh.id}`,
          label: `${String(si + 1).padStart(2, "0")}.${String(hi + 1).padStart(2, "0")} ${sh.name}`,
        })),
      ),
    [project?.scenes],
  );

  /** Place an asset into the selected shot as a real stage layer (#9).
   *  Media bridge (AF-214): storyboard/scene image assets place like any
   *  other visual asset — a real layer referencing the real asset id. */
  const applyAssetInShot = (kind: string, name: string, refId: string | null) => {
    if (!targetShot) return;
    const [sceneId, shotId] = targetShot.split("|");
    if (!sceneId || !shotId) return;
    const layerKind =
      kind === "background"
        ? "background"
        : kind === "character"
          ? "character"
          : kind === "audio"
            ? null
            : /* storyboard / scene / pose / prop / cycle → visual prop layers */
              "prop";
    if (!layerKind) return;
    addStageLayer(sceneId, shotId, layerKind, refId);
  };
  const [kind, setKind] = useState<(typeof ASSET_KINDS)[number]["kind"]>("background");
  const [name, setName] = useState("");
  const [data, setData] = useState("");
  const [query, setQuery] = useState("");
  /* Media bridge: honest ingest/relink/error state (AF-001/AF-188/AF-189). */
  const [ingestError, setIngestError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const relinkInputs = useRef<Map<string, HTMLInputElement>>(new Map());
  const [showAudit, setShowAudit] = useState(false);
  const audit = useMemo(
    () => (project && showAudit ? auditProjectAssets(project) : null),
    [project, showAudit],
  );

  /* Real file ingest: a File becomes a genuine data-URL asset — or a clear
     error. Never a placeholder. */
  const ingestFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIngestError(null);
    let ingested = 0;
    for (const file of Array.from(files)) {
      const bridgeKind = ingestKindOf(file);
      if (!bridgeKind) {
        setIngestError(`"${file.name}" is not an image, video or audio file.`);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const fname = file.name.replace(/\.[^.]+$/, "");
        addAsset({
          kind: assetKindFor(bridgeKind),
          name: name.trim() && ingested === 0 ? name.trim() : fname,
          data: dataUrl,
          tags: [bridgeKind],
        });
        ingested++;
      } catch (e) {
        setIngestError(e instanceof Error ? e.message : `"${file.name}" failed to import.`);
      }
    }
    if (ingested > 0) {
      setName("");
      setData("");
    }
  };

  const assets = useMemo(() => project?.assets ?? [], [project?.assets]);
  const shown = useMemo(() => {
    if (!query.trim()) return assets;
    const q = query.toLowerCase();
    return assets.filter(
      (a) => a.name.toLowerCase().includes(q) || a.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [assets, query]);

  return (
    <div className="space-y-3 p-3">
      {/* Target shot selector for "use in shot" actions (#9) */}
      <select
        value={targetShot}
        onChange={(e) => setTargetShot(e.target.value)}
        className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-xs outline-none"
        aria-label="Target shot for asset placement"
      >
        <option value="">— target shot for placement… —</option>
        {shotOptions.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>

      {/* Add asset */}
      <div className="space-y-1.5 rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Register asset
        </span>
        <div className="flex flex-wrap gap-1">
          {ASSET_KINDS.map(({ kind: k, icon: Icon }) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold ${kind === k ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
            >
              <Icon className="size-3" /> {k.replace("_", " ")}
            </button>
          ))}
        </div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Asset name"
          className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
        />
        <input
          value={data}
          onChange={(e) => setData(e.target.value)}
          placeholder="URL / data-URL / text payload"
          className="w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2.5 py-1.5 text-xs outline-none placeholder:text-muted-foreground/30"
        />
        <button
          type="button"
          onClick={() => {
            if (!name.trim()) return;
            addAsset({ kind, name: name.trim(), data: data || null, tags: [] });
            setName("");
            setData("");
          }}
          className="vz-btn-gold w-full py-1.5 text-[11px]"
        >
          <Plus className="mr-1 inline size-3.5" /> Add to library
        </button>

        {/* Media bridge (AF-001/AF-189): ingest real media files — image,
            video or audio become genuine data-URL assets (or an honest
            error). Multi-select = folder-style batch import. */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,audio/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void ingestFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full rounded-lg border border-teal/40 py-1.5 text-[11px] font-semibold text-teal"
        >
          <Plus className="mr-1 inline size-3.5" /> Import media files…
        </button>
        {ingestError && (
          <p className="flex items-start gap-1 text-[9px] leading-relaxed text-red-400">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" />
            {ingestError}
          </p>
        )}
      </div>

      {/* Media bridge (AF-188): offline/missing media audit */}
      <button
        type="button"
        onClick={() => setShowAudit((s) => !s)}
        className="flex w-full items-center gap-2 rounded-lg border border-border/25 bg-surface px-2.5 py-1.5 text-left"
      >
        <AlertTriangle
          className={`size-3.5 ${audit && audit.some((r) => !r.online) ? "text-amber-300" : "text-muted-foreground"}`}
        />
        <span className="flex-1 text-[10px] font-semibold">Media status</span>
        {audit && (
          <span className="text-[9px] tabular-nums text-muted-foreground/60">
            {audit.filter((r) => r.online).length}/{audit.length} online
          </span>
        )}
      </button>
      {audit && (
        <div className="space-y-1 rounded-lg border border-border/20 bg-surface p-2">
          {audit
            .slice()
            .sort((x, y) => Number(x.online) - Number(y.online))
            .map((r) => (
              <div key={r.assetId} className="flex items-center gap-1.5 text-[9px]">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${r.online ? "bg-teal" : r.hasData ? "bg-amber-300" : "bg-muted-foreground/40"}`}
                  title={
                    r.online
                      ? "data resolves"
                      : r.hasData
                        ? "payload present but not resolvable media"
                        : "no media attached"
                  }
                />
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <span className="shrink-0 text-muted-foreground/50">
                  {r.usages.length > 0
                    ? `${r.usages.length} use${r.usages.length === 1 ? "" : "s"}`
                    : "unused"}
                </span>
                {r.usages[0] && (
                  <span className="hidden shrink-0 text-muted-foreground/40 sm:inline">
                    {r.usages[0].sceneName ? `· ${r.usages[0].sceneName}` : ""}
                  </span>
                )}
              </div>
            ))}
          {audit.some((r) => r.danglingRefIds.length > 0) && (
            <p className="text-[8px] leading-relaxed text-amber-300/80">
              {audit.reduce((a, r) => a + r.danglingRefIds.length, 0)} reference(s) point at deleted
              assets — remove or re-create the layer to clean up.
            </p>
          )}
          {audit.length === 0 && (
            <p className="text-[9px] text-muted-foreground/50">No assets registered yet.</p>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 rounded-lg border border-border/30 bg-surface px-2.5 py-1.5">
        <Search className="size-3.5 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search assets…"
          className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground/40"
        />
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/30 py-6 text-center text-[11px] text-muted-foreground">
          Asset library is empty. Characters, poses, backgrounds, props, audio, camera presets and
          palettes are all reusable across scenes.
        </p>
      ) : (
        <div className="space-y-1">
          {shown.map((a) => (
            <div
              key={a.id}
              className="group flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-2.5 py-1.5"
            >
              {a.kind === "background" || a.kind === "character" ? (
                <div className="size-8 shrink-0 overflow-hidden rounded-md bg-surface-raised">
                  {a.data && (
                    <img src={a.data} alt={a.name} className="h-full w-full object-cover" />
                  )}
                </div>
              ) : (
                <div className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-raised">
                  <Layers className="size-3.5 text-muted-foreground/50" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold">{a.name}</p>
                <p className="text-[8px] capitalize text-muted-foreground/50">
                  {a.kind.replace("_", " ")}
                </p>
              </div>
              {(a.kind === "background" ||
                a.kind === "character" ||
                a.kind === "prop" ||
                a.kind === "storyboard" ||
                a.kind === "scene") && (
                <button
                  type="button"
                  disabled={!targetShot}
                  onClick={() => applyAssetInShot(a.kind, a.name, a.id)}
                  className="shrink-0 rounded-lg border border-teal/30 bg-teal/[0.06] px-2 py-1 text-[9px] font-semibold text-teal disabled:opacity-30"
                  title="Add as a stage layer to the target shot"
                >
                  use
                </button>
              )}
              {classifyAssetData(a.data) !== "online" && (
                <>
                  <input
                    ref={(el) => {
                      if (el) relinkInputs.current.set(a.id, el);
                      else relinkInputs.current.delete(a.id);
                    }}
                    type="file"
                    accept="image/*,video/*,audio/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        const dataUrl = await readFileAsDataUrl(file);
                        updateAsset(a.id, { data: dataUrl });
                        setIngestError(null);
                      } catch (err) {
                        setIngestError(err instanceof Error ? err.message : "Relink failed.");
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => relinkInputs.current.get(a.id)?.click()}
                    className="shrink-0 rounded-lg border border-gold/40 px-2 py-1 text-[9px] font-semibold text-gold"
                    title={
                      classifyAssetData(a.data) === "offline"
                        ? "This asset points at media that is not in this project — pick the real file to relink it"
                        : "This asset has no media yet — pick the real file"
                    }
                  >
                    {classifyAssetData(a.data) === "offline" ? "relink" : "attach"}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => removeAsset(a.id)}
                className="rounded p-1 text-muted-foreground/40 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
                aria-label={`Remove ${a.name}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════ #12 — Shot List & Dependency Graph (PREMIUM) ═══════════════ */

export function DependencyGraphPanel() {
  const { project } = useAnimStudio();
  const { hasAccess } = usePlan();
  if (!hasAccess("premium")) {
    return (
      <div className="m-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-5 text-center">
        <p className="text-sm font-bold">Premium feature</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Shot list & asset dependency graph requires Premium.
        </p>
      </div>
    );
  }
  if (!project) return null;

  const rows = project.scenes.flatMap((scene) =>
    scene.shots.map((shot) => {
      const missing: string[] = [];
      if (!shot.environment.trim()) missing.push("environment");
      if (shot.characterIds.length === 0) missing.push("characters");
      const chars = shot.characterIds
        .map((id) => project.characters.find((c) => c.id === id))
        .filter(Boolean);
      const missingChars = shot.characterIds.filter(
        (id) => !project.characters.some((c) => c.id === id),
      );
      if (missingChars.length > 0)
        missing.push(
          `${missingChars.length} missing char ref${missingChars.length > 1 ? "s" : ""}`,
        );
      const xsheetCount = shot.xsheets.length;
      // Audio cues overlapping this shot's time span (#8: audio in the graph)
      const shotStart =
        project.scenes
          .slice(0, project.scenes.indexOf(scene))
          .reduce((acc, s) => acc + s.shots.reduce((a, x) => a + x.duration, 0), 0) +
        scene.shots.slice(0, scene.shots.indexOf(shot)).reduce((a, x) => a + x.duration, 0);
      const shotEnd = shotStart + shot.duration;
      const cueCount = project.audioCues.filter(
        (c) => c.start < shotEnd && c.start + c.duration > shotStart,
      ).length;
      const openNotes = shot.productionNotes.filter((n) => n.status === "open").length;
      return { scene, shot, chars, missing, xsheetCount, cueCount, openNotes };
    }),
  );

  const totalMissing = rows.reduce((acc, r) => acc + r.missing.length, 0);

  return (
    <div className="space-y-2 p-3">
      <div className="flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-3 py-2">
        <Clapperboard className="size-3.5 text-gold" />
        <span className="text-[11px] font-bold">
          {rows.length} shots across {project.scenes.length} scenes
        </span>
        {totalMissing > 0 ? (
          <span className="ml-auto flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[9px] font-bold text-amber-300">
            <AlertTriangle className="size-3" /> {totalMissing} missing
          </span>
        ) : (
          <span className="ml-auto flex items-center gap-1 rounded-full bg-lime/10 px-2 py-0.5 text-[9px] font-bold text-lime">
            <Check className="size-3" /> all resolved
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {rows.map(({ scene, shot, chars, missing, xsheetCount, cueCount, openNotes }) => (
          <div key={shot.id} className="rounded-xl border border-border/20 bg-surface p-2.5">
            <div className="flex items-center gap-2">
              <GripVertical className="size-3 shrink-0 text-muted-foreground/30" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-bold">
                  {scene.name} · {shot.name}
                  <span className="ml-1.5 font-normal text-muted-foreground/50">
                    {shot.duration.toFixed(1)}s
                  </span>
                </p>
                <p className="truncate text-[9px] text-muted-foreground/60">
                  {shot.description || shot.action || "No description"}
                </p>
              </div>
            </div>
            {/* Dependency chips */}
            <div className="mt-1.5 flex flex-wrap gap-1">
              {chars.map((c) => (
                <span
                  key={c!.id}
                  className="flex items-center gap-1 rounded-full bg-teal/10 px-1.5 py-0.5 text-[8px] font-semibold text-teal"
                >
                  <User className="size-2.5" /> {c!.name}
                </span>
              ))}
              {shot.environment && (
                <span className="flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[8px] font-semibold text-primary">
                  <ImageIcon className="size-2.5" /> env
                </span>
              )}
              {xsheetCount > 0 && (
                <span className="rounded-full bg-surface-raised px-1.5 py-0.5 text-[8px] font-semibold text-muted-foreground">
                  {xsheetCount} X-sheet{xsheetCount > 1 ? "s" : ""}
                </span>
              )}
              {cueCount > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-purple/10 px-1.5 py-0.5 text-[8px] font-semibold text-purple">
                  <Music className="size-2.5" /> {cueCount} cue{cueCount > 1 ? "s" : ""}
                </span>
              )}
              {openNotes > 0 && (
                <span className="rounded-full bg-gold/10 px-1.5 py-0.5 text-[8px] font-semibold text-gold">
                  {openNotes} open note{openNotes > 1 ? "s" : ""}
                </span>
              )}
              {missing.map((m) => (
                <span
                  key={m}
                  className="flex items-center gap-1 rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[8px] font-bold text-amber-300"
                >
                  <AlertTriangle className="size-2.5" /> missing: {m}
                </span>
              ))}
            </div>
          </div>
        ))}
        {rows.length === 0 && (
          <p className="rounded-xl border border-dashed border-border/30 py-6 text-center text-[11px] text-muted-foreground">
            No shots yet — create scenes and shots to see the dependency graph.
          </p>
        )}
      </div>
    </div>
  );
}

/* ═══════════════ #10 — Multiplane Camera (PREMIUM) ═══════════════ */

export function MultiplanePanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, addMultiplaneLayer, updateMultiplaneLayer, removeMultiplaneLayer } =
    useAnimStudio();
  const { hasAccess } = usePlan();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!hasAccess("premium")) {
    return (
      <div className="m-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-5 text-center">
        <p className="text-sm font-bold">Premium feature</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Multiplane depth parallax camera requires Premium. Basic camera paths remain free.
        </p>
      </div>
    );
  }
  if (!shot) return null;

  const depths: MultiplaneLayer["depth"][] = [
    "background",
    "midground",
    "characters",
    "foreground",
  ];

  return (
    <div className="space-y-2 p-3">
      <div className="flex gap-1.5">
        {depths.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => addMultiplaneLayer(sceneId, shotId, d)}
            className="flex flex-1 flex-col items-center gap-0.5 rounded-lg border border-border/30 bg-surface py-1.5 text-[8px] font-semibold capitalize text-muted-foreground hover:text-foreground"
          >
            <Layers className="size-3.5" /> {d}
          </button>
        ))}
      </div>

      {shot.stage.multiplane.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/30 py-5 text-center text-[10px] text-muted-foreground">
          Add layers to build depth. Each layer gets its own depth value and parallax strength — the
          stage preview renders the parallax live.
        </p>
      ) : (
        [...shot.stage.multiplane].reverse().map((l) => (
          <div key={l.id} className="rounded-xl border border-border/20 bg-surface p-2.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-surface-raised px-1.5 py-0.5 text-[8px] font-bold uppercase text-muted-foreground">
                {l.depth}
              </span>
              <input
                value={l.name}
                onChange={(e) =>
                  updateMultiplaneLayer(sceneId, shotId, l.id, { name: e.target.value })
                }
                className="min-w-0 flex-1 bg-transparent text-[11px] font-semibold outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  updateMultiplaneLayer(sceneId, shotId, l.id, { visible: !l.visible })
                }
                className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${l.visible ? "text-teal" : "text-muted-foreground/40"}`}
              >
                {l.visible ? "visible" : "hidden"}
              </button>
              <button
                type="button"
                onClick={() => removeMultiplaneLayer(sceneId, shotId, l.id)}
                className="rounded p-0.5 text-muted-foreground/40 hover:text-red-400"
                aria-label="Remove layer"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
            <label className="mt-2 block">
              <span className="flex justify-between text-[9px] text-muted-foreground">
                <span>Depth distance</span>
                <span className="tabular-nums">{l.depthValue}</span>
              </span>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={l.depthValue}
                onChange={(e) =>
                  updateMultiplaneLayer(sceneId, shotId, l.id, {
                    depthValue: Number(e.target.value),
                  })
                }
                className="h-1 w-full accent-gold"
              />
            </label>
            <label className="block">
              <span className="flex justify-between text-[9px] text-muted-foreground">
                <span>Parallax strength</span>
                <span className="tabular-nums">{l.parallax}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={l.parallax}
                onChange={(e) =>
                  updateMultiplaneLayer(sceneId, shotId, l.id, { parallax: Number(e.target.value) })
                }
                className="h-1 w-full accent-gold"
              />
            </label>
            <input
              value={l.imageUrl ?? ""}
              onChange={(e) =>
                updateMultiplaneLayer(sceneId, shotId, l.id, { imageUrl: e.target.value || null })
              }
              placeholder="Layer image URL / data-URL"
              className="mt-1.5 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1 text-[10px] outline-none placeholder:text-muted-foreground/30"
            />
          </div>
        ))
      )}
    </div>
  );
}

/* ═══════════════ #15 — Focal Length & Lens Simulator (PREMIUM) ═══════════════ */

export function LensPanel({ sceneId, shotId }: { sceneId: string; shotId: string }) {
  const { project, updateLens } = useAnimStudio();
  const { hasAccess } = usePlan();
  const shot = project?.scenes.find((s) => s.id === sceneId)?.shots.find((sh) => sh.id === shotId);
  if (!hasAccess("premium")) {
    return (
      <div className="m-3 rounded-xl border border-gold/20 bg-gold/[0.03] p-5 text-center">
        <p className="text-sm font-bold">Premium feature</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Cinematic lens simulation requires Premium.
        </p>
      </div>
    );
  }
  if (!shot) return null;
  const lens = shot.stage.lens;

  // FOV from focal length (35mm full-frame approximation): 2·atan(18/f)
  const derivedFov = Math.round((2 * Math.atan(18 / lens.focalLength) * 180) / Math.PI);
  // Real optical DOF math (planning approximation, #11)
  const dof = depthOfField(lens);

  return (
    <div className="space-y-3 p-3">
      <div className="flex items-center gap-2 rounded-lg border border-border/20 bg-surface px-3 py-2">
        <Camera className="size-3.5 text-gold" />
        <span className="text-[11px] font-bold">{lens.focalLength}mm</span>
        <span className="ml-auto text-[9px] text-muted-foreground">FOV ≈ {derivedFov}°</span>
      </div>

      <label className="block">
        <span className="flex justify-between text-[10px] text-muted-foreground">
          <span>Focal length</span>
          <span className="tabular-nums text-foreground/70">{lens.focalLength}mm</span>
        </span>
        <input
          type="range"
          min={14}
          max={200}
          value={lens.focalLength}
          onChange={(e) => updateLens(sceneId, shotId, { focalLength: Number(e.target.value) })}
          className="h-1.5 w-full accent-gold"
        />
        <div className="mt-0.5 flex justify-between text-[8px] text-muted-foreground/40">
          <span>14mm wide</span>
          <span>50mm normal</span>
          <span>200mm tele</span>
        </div>
      </label>

      <label className="block">
        <span className="flex justify-between text-[10px] text-muted-foreground">
          <span>Distortion</span>
          <span className="tabular-nums text-foreground/70">
            {lens.distortion === 0
              ? "none"
              : lens.distortion > 0
                ? `barrel +${lens.distortion}`
                : `pincushion ${lens.distortion}`}
          </span>
        </span>
        <input
          type="range"
          min={-100}
          max={100}
          value={lens.distortion}
          onChange={(e) => updateLens(sceneId, shotId, { distortion: Number(e.target.value) })}
          className="h-1.5 w-full accent-gold"
        />
        <div className="mt-0.5 flex justify-between text-[8px] text-muted-foreground/40">
          <span>pincushion −100</span>
          <span>barrel +100</span>
        </div>
      </label>

      {/* Lens presets — real values only */}
      <div>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Presets
        </span>
        <div className="mt-1 flex flex-wrap gap-1">
          {[
            { label: "14mm ultra-wide", f: 14 },
            { label: "24mm wide", f: 24 },
            { label: "35mm", f: 35 },
            { label: "50mm normal", f: 50 },
            { label: "85mm portrait", f: 85 },
            { label: "135mm tele", f: 135 },
            { label: "200mm long tele", f: 200 },
          ].map((p) => (
            <button
              key={p.f}
              type="button"
              onClick={() => updateLens(sceneId, shotId, { focalLength: p.f })}
              className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${lens.focalLength === p.f ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {/* Aperture / focus / DOF (#11) — real optical math, honest approximation labels */}
      <label className="block">
        <span className="flex justify-between text-[10px] text-muted-foreground">
          <span>Aperture</span>
          <span className="tabular-nums text-foreground/70">
            f/{(lens.apertureX10 / 10).toFixed(1)}
          </span>
        </span>
        <input
          type="range"
          min={14}
          max={220}
          value={lens.apertureX10}
          onChange={(e) => updateLens(sceneId, shotId, { apertureX10: Number(e.target.value) })}
          className="h-1.5 w-full accent-gold"
        />
      </label>
      <label className="block">
        <span className="flex justify-between text-[10px] text-muted-foreground">
          <span>Focus distance</span>
          <span className="tabular-nums text-foreground/70">{lens.focusDistance.toFixed(1)} m</span>
        </span>
        <input
          type="range"
          min={3}
          max={500}
          value={lens.focusDistance * 10}
          onChange={(e) =>
            updateLens(sceneId, shotId, { focusDistance: Number(e.target.value) / 10 })
          }
          className="h-1.5 w-full accent-gold"
        />
      </label>
      <div className="rounded-lg border border-border/20 bg-surface px-3 py-2 text-[10px]">
        <p className="font-bold text-foreground/80">Depth of field (approx.)</p>
        <p className="mt-0.5 tabular-nums text-muted-foreground">
          {dof.far === Infinity
            ? `near ${dof.near.toFixed(2)} m → ∞ (hyperfocal ${dof.hyperfocal.toFixed(1)} m)`
            : `near ${dof.near.toFixed(2)} m → far ${dof.far.toFixed(2)} m`}
        </p>
      </div>
      {/* Aspect-ratio framing mask (#11) */}
      <div>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Framing mask
        </span>
        <div className="mt-1 flex gap-1">
          {(["none", "2.39:1", "4:3", "1:1"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => updateLens(sceneId, shotId, { aspectMask: m })}
              className={`flex-1 rounded-lg border py-1 text-[9px] font-bold ${lens.aspectMask === m ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      {/* Camera shake intent — planning value only, honestly labeled */}
      <label className="block">
        <span className="flex justify-between text-[10px] text-muted-foreground">
          <span>Camera shake (planning)</span>
          <span className="tabular-nums text-foreground/70">{lens.shake}%</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={lens.shake}
          onChange={(e) => updateLens(sceneId, shotId, { shake: Number(e.target.value) })}
          className="h-1.5 w-full accent-gold"
        />
      </label>
      <p className="text-[9px] leading-relaxed text-muted-foreground/50">
        Lens values are per-camera and keyframe-compatible: they feed the stage preview framing and
        can be read by the export pipeline when rendering the shot. DOF is computed with real 35mm
        optics math but the stage preview does not blur — it is a planning readout, not a simulated
        effect.
      </p>
    </div>
  );
}

/* ═══════════════ #6 — Animatic Audio Sync (FREE) ═══════════════ */

const AUDIO_KINDS: Array<{ id: AudioTrackKind; dot: string }> = [
  { id: "dialogue", dot: "bg-teal" },
  { id: "music", dot: "bg-purple" },
  { id: "sfx", dot: "bg-ember" },
  { id: "ambience", dot: "bg-muted-foreground/50" },
];

export function AnimaticPanel({
  onJumpToShot,
}: {
  onJumpToShot?: ((sceneId: string, shotId: string) => void) | undefined;
} = {}) {
  const { project, addAudioCue, updateAudioCue, removeAudioCue, duplicateAudioCue, updateShot } =
    useAnimStudio();
  const [cueKind, setCueKind] = useState<AudioTrackKind>("dialogue");
  const [cueName, setCueName] = useState("");
  const [cueStart, setCueStart] = useState(0);
  const [cueDur, setCueDur] = useState(2);
  const [cueVol, setCueVol] = useState(1);
  const [cueFadeIn, setCueFadeIn] = useState(0);
  const [cueFadeOut, setCueFadeOut] = useState(0);
  const [cueCharacterId, setCueCharacterId] = useState("");
  const [cueAssetId, setCueAssetId] = useState("");
  const [cueSceneId, setCueSceneId] = useState("");
  const [cueShotId, setCueShotId] = useState("");
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [head, setHead] = useState(0); // seconds across the whole strip (fixed shotLen)
  const playheadRef = useRef<number | null>(null);
  const runnerRef = useRef<CuePlaybackRunner | null>(null);
  const [assetPeaks, setAssetPeaks] = useState<Record<string, Float32Array | null>>({});
  const audioAssets = useMemo(
    () => (project?.assets ?? []).filter((a) => a.kind === "audio"),
    [project?.assets],
  );
  const characters = project?.characters ?? [];
  const anySolo = (project?.audioCues ?? []).some((x) => x.solo);
  const { hasAccess: planHasAccess } = usePlan();
  /** Premium: cue duplication + solo are batch/organization conveniences. */
  const canBatchAudio = planHasAccess("premium");

  /* Real playback: single engine driven by the existing animatic rAF transport. */
  useEffect(() => {
    if (!runnerRef.current) runnerRef.current = new CuePlaybackRunner();
    const runner = runnerRef.current;
    runner.tick(project?.audioCues ?? [], project?.assets ?? [], head, playing);
    if (!playing) runner.stopAll();
    return undefined;
  }, [playing, head, project?.audioCues, project?.assets]);

  /* Waveform peaks: real decode, cached once per asset in the engine. */
  useEffect(() => {
    let alive = true;
    for (const a of audioAssets) {
      if (!(a.id in assetPeaks)) {
        void getAssetPeaks(a).then((peaks) => {
          if (alive) setAssetPeaks((prev) => ({ ...prev, [a.id]: peaks }));
        });
        break; // one decode in flight at a time (performance rule)
      }
    }
    return () => {
      alive = false;
    };
  }, [audioAssets, assetPeaks]);

  /* Hard-stop all audio when the panel unmounts. */
  useEffect(() => () => runnerRef.current?.stopAll(), []);

  /** Jump the playhead to a strip entry's start (prev/next navigation, Batch 1) */
  const jumpToStripIndex = (idx: number) => {
    const entry = strip[idx];
    if (!entry) return;
    setPlaying(false);
    setHead(entry.start + 0.001);
  };

  // Build the shot strip: cumulative start times across scenes (before the
  // early return so the playback effect below can depend on totalDur).
  const strip: Array<{
    sceneIdx: number;
    shotIdx: number;
    start: number;
    id: string;
    sceneId: string;
  }> = [];
  let t = 0;
  (project?.scenes ?? []).forEach((scene, si) => {
    scene.shots.forEach((shot, hi) => {
      strip.push({ sceneIdx: si, shotIdx: hi, start: t, id: shot.id, sceneId: scene.id });
      t += shot.duration;
    });
  });
  const totalDur = t;

  // Real playback across the strip (uses AnimStage's camera paths + cues for reference)
  useEffect(() => {
    if (!playing) {
      playheadRef.current = null;
      return;
    }
    let raf = 0;
    let last: number | null = playheadRef.current;
    const step = (ts: number) => {
      if (last == null) last = ts;
      const dt = Math.min((ts - last) / 1000, 0.05);
      last = ts;
      setHead((h) => {
        const next = h + dt * speed;
        if (next >= totalDur) {
          setPlaying(false);
          return totalDur;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, totalDur]);

  if (!project) return null;

  // Which shot is under the head
  const current = strip.find((s, i) => {
    const next = strip[i + 1]?.start ?? totalDur;
    return head >= s.start && head < next;
  });
  // Duration (s) of the shot currently under the head — read directly, no effect needed
  const shotLen = current
    ? (project.scenes[current.sceneIdx]?.shots[current.shotIdx]?.duration ?? 0)
    : 0;

  return (
    <div className="space-y-2.5 p-3">
      {/* Shot strip with duration editing */}
      <div>
        <div className="flex justify-between pb-1">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Animatic strip · {totalDur.toFixed(1)}s total
          </span>
        </div>
        {/* Playback transport: real rAF playback over the strip at 0.5×/1×/2× (#2) */}
        <div className="mb-1.5 flex items-center gap-1.5 rounded-lg border border-border/25 bg-surface px-2 py-1.5">
          <button
            type="button"
            onClick={() => {
              const idx = current ? strip.findIndex((s) => s.id === current.id) : -1;
              jumpToStripIndex(idx <= 0 ? 0 : idx - 1);
            }}
            disabled={strip.length === 0}
            className="grid size-6 place-items-center rounded-full border border-border/40 text-muted-foreground hover:text-foreground disabled:opacity-30"
            aria-label="Previous shot"
          >
            <ChevronLeft className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            disabled={totalDur === 0}
            className="grid size-6 place-items-center rounded-full bg-foreground/90 text-background disabled:opacity-30"
            aria-label={playing ? "Pause animatic" : "Play animatic"}
          >
            {playing ? (
              <span className="text-[9px] font-bold">❚❚</span>
            ) : (
              <Play className="ml-0.5 size-3" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              const idx = current ? strip.findIndex((s) => s.id === current.id) : -1;
              jumpToStripIndex(idx < 0 || idx >= strip.length - 1 ? strip.length - 1 : idx + 1);
            }}
            disabled={strip.length === 0}
            className="grid size-6 place-items-center rounded-full border border-border/40 text-muted-foreground hover:text-foreground disabled:opacity-30"
            aria-label="Next shot"
          >
            <ChevronRight className="size-3" />
          </button>
          <div
            role="slider"
            tabIndex={0}
            aria-label="Animatic position"
            aria-valuemin={0}
            aria-valuemax={Math.round(totalDur * 10)}
            aria-valuenow={Math.round(head * 10)}
            onPointerDown={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setPlaying(false);
              setHead(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * totalDur);
            }}
            className="relative h-4 flex-1 cursor-pointer touch-none"
          >
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-foreground/15" />
            <div
              className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-gold"
              style={{ width: `${totalDur > 0 ? (head / totalDur) * 100 : 0}%` }}
            />
            {strip.map((s, i) => (
              <span
                key={s.id}
                className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-foreground/25"
                style={{ left: `${totalDur > 0 ? (s.start / totalDur) * 100 : 0}%` }}
                title={`Shot ${i + 1} @ ${s.start.toFixed(1)}s`}
              />
            ))}
          </div>
          <span className="w-16 text-right font-mono text-[9px] tabular-nums text-muted-foreground">
            {head.toFixed(1)}s
          </span>
          {[0.5, 1, 2].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeed(sp)}
              className={`rounded px-1 py-0.5 text-[8px] font-bold ${speed === sp ? "bg-gold text-black" : "text-muted-foreground"}`}
              aria-pressed={speed === sp}
            >
              {sp}×
            </button>
          ))}
        </div>
        {current && (
          <p className="mb-1 text-[9px] text-muted-foreground/70">
            Playing SC{String(current.sceneIdx + 1).padStart(2, "0")}.
            {String(current.shotIdx + 1).padStart(2, "0")} —{" "}
            {project.scenes[current.sceneIdx]?.shots[current.shotIdx]?.name} ·{" "}
            {Math.round(shotLen * project.meta.fps)}f @ {project.meta.fps}fps
          </p>
        )}
        <div className="flex h-10 gap-px overflow-hidden rounded-lg border border-border/30">
          {strip.map(({ sceneIdx, shotIdx, start }) => {
            const scene = project.scenes[sceneIdx];
            const shot = scene?.shots[shotIdx];
            if (!scene || !shot) return null;
            /* Media bridge (AF-216): real thumbnail from the shot's newest
               drawing cel — no generated placeholder when none exists. */
            const thumb =
              [...shot.drawing.frames]
                .filter((f) => typeof f.dataUrl === "string" && f.dataUrl.startsWith("data:image/"))
                .sort((a, b) => b.frame - a.frame)[0]?.dataUrl ?? null;
            return (
              <div
                key={shot.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setHead(start);
                  onJumpToShot?.(scene.id, shot.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setHead(start);
                    onJumpToShot?.(scene.id, shot.id);
                  }
                }}
                className={`group relative flex min-w-[24px] cursor-pointer flex-col justify-center overflow-hidden px-1 ${
                  current?.id === shot.id ? "bg-gold/25" : "bg-primary/15"
                }`}
                style={{ width: `${totalDur > 0 ? (shot.duration / totalDur) * 100 : 0}%` }}
                title={`${sceneIdx + 1}.${shotIdx + 1} @ ${start.toFixed(1)}s — click to jump`}
              >
                {thumb && (
                  <img
                    src={thumb}
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                  />
                )}
                <span className="relative truncate text-[7px] font-bold text-foreground/70 drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                  {shot.name}
                </span>
                <input
                  type="number"
                  min={0.2}
                  step={0.1}
                  value={shot.duration}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    const scene = project.scenes[sceneIdx];
                    if (v > 0 && scene) {
                      updateShot(scene.id, shot.id, { duration: v });
                    }
                  }}
                  className="w-full rounded-sm bg-surface-raised/80 px-0.5 text-center text-[7px] tabular-nums outline-none"
                  aria-label={`${shot.name} duration`}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Add audio cue */}
      <div className="rounded-xl border border-border/20 bg-surface p-2.5">
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
          Audio cue
        </span>
        <div className="mt-1.5 flex gap-1">
          {(AUDIO_KINDS.map((k) => k.id) as AudioTrackKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setCueKind(k)}
              className={`flex-1 rounded-lg border py-1 text-[9px] font-semibold capitalize ${cueKind === k ? "border-gold/40 bg-gold/10 text-gold" : "border-border/30 text-muted-foreground/60"}`}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          <input
            value={cueName}
            onChange={(e) => setCueName(e.target.value)}
            placeholder="Name"
            className="rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none"
          />
          <input
            type="number"
            min={0}
            step={0.1}
            value={cueStart}
            onChange={(e) => setCueStart(Number(e.target.value))}
            className="rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-center text-[10px] tabular-nums outline-none"
            aria-label="Start seconds"
          />
          <input
            type="number"
            min={0.1}
            step={0.1}
            value={cueDur}
            onChange={(e) => setCueDur(Number(e.target.value))}
            className="rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-center text-[10px] tabular-nums outline-none"
            aria-label="Duration seconds"
          />
        </div>
        {cueKind === "dialogue" && (
          <label className="mt-1.5 block">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Speaker
            </span>
            <select
              value={cueCharacterId}
              onChange={(e) => setCueCharacterId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none"
            >
              <option value="">— unassigned —</option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="mt-1.5 block">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Audio asset (real playback source)
          </span>
          <select
            value={cueAssetId}
            onChange={(e) => setCueAssetId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none"
          >
            <option value="">— none (cue timing only) —</option>
            {audioAssets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <label className="block">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Scene
            </span>
            <select
              value={cueSceneId}
              onChange={(e) => {
                setCueSceneId(e.target.value);
                setCueShotId("");
              }}
              className="mt-1 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none"
            >
              <option value="">project-wide</option>
              {(project?.scenes ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
              Shot
            </span>
            <select
              value={cueShotId}
              onChange={(e) => setCueShotId(e.target.value)}
              disabled={!cueSceneId}
              className="mt-1 w-full rounded-lg border border-border/30 bg-[oklch(0.12_0.01_265)] px-2 py-1.5 text-[10px] outline-none disabled:opacity-40"
            >
              <option value="">— whole scene —</option>
              {(project?.scenes ?? [])
                .find((s) => s.id === cueSceneId)
                ?.shots.map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {sh.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!cueName.trim()) return;
            addAudioCue({
              kind: cueKind,
              name: cueName.trim(),
              start: cueStart,
              duration: Math.max(0.1, cueDur),
              assetId: cueAssetId || null,
              characterId: cueKind === "dialogue" && cueCharacterId ? cueCharacterId : null,
              sceneId: cueSceneId || null,
              shotId: cueShotId || null,
              transcript: "",
              mouthTrack: [],
              volume: cueVol,
              fadeIn: cueFadeIn,
              fadeOut: cueFadeOut,
            });
            setCueName("");
            setCueVol(1);
            setCueFadeIn(0);
            setCueFadeOut(0);
            setCueAssetId("");
            setCueSceneId("");
            setCueShotId("");
          }}
          className="vz-btn-gold mt-1.5 w-full py-1.5 text-[11px]"
        >
          <Music className="mr-1 inline size-3.5" /> Add cue
        </button>
      </div>

      {/* Waveform preview: real per-asset peaks (nothing rendered without a real asset) */}
      {audioAssets.length > 0 && (
        <div className="rounded-xl border border-border/20 bg-surface p-2.5">
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground/60">
            Waveform preview
          </span>
          <div className="mt-1.5 space-y-1">
            {audioAssets.slice(0, 4).map((a) => {
              const peaks = assetPeaks[a.id];
              return (
                <div key={a.id} className="flex items-center gap-1.5">
                  <span className="w-24 shrink-0 truncate text-[9px] text-muted-foreground">
                    {a.name}
                  </span>
                  <div
                    className="flex h-6 flex-1 items-center gap-px"
                    aria-label={`Waveform ${a.name}`}
                  >
                    {peaks
                      ? Array.from(peaks, (v, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-[1px] bg-teal/70"
                            style={{ height: `${Math.max(6, v * 100)}%` }}
                          />
                        ))
                      : Array.from({ length: 24 }, (_, i) => (
                          <div
                            key={i}
                            className="flex-1 rounded-[1px] bg-surface-raised/60"
                            style={{ height: "10%" }}
                          />
                        ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-1 text-[8px] text-muted-foreground/40">
            Real decoded peaks per audio asset (cached once per asset in the audio engine).
          </p>
        </div>
      )}

      {/* Cue list */}
      <div className="space-y-1">
        {project.audioCues.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/30 py-4 text-center text-[10px] text-muted-foreground">
            No audio cues yet. Add dialogue, music or SFX, then adjust the strip above to time the
            rough-cut.
          </p>
        ) : (
          project.audioCues.map((c) => (
            <div
              key={c.id}
              className="group flex items-center gap-1.5 rounded-lg border border-border/20 bg-surface px-2 py-1.5"
            >
              <span
                className={`size-2 shrink-0 rounded-full ${AUDIO_KINDS.find((k) => k.id === c.kind)?.dot ?? "bg-muted-foreground/50"}`}
                title={`gain ${cueGainAt(c, head, anySolo).toFixed(2)}`}
              />
              {/* AF-108 (final completion): cue-position waveform sync. Real
                  decoded peaks from the SAME engine cache the cue's asset
                  resolves through; the highlighted window maps [trimStart,
                  trimStart+duration) of the cue onto the source waveform and
                  the playhead dot tracks the animatic head. No peaks (no
                  real audio) → an honest flat bar, nothing faked. */}
              {(() => {
                const peaks = c.assetId ? assetPeaks[c.assetId] : undefined;
                const N = 20;
                const t0 = c.trimStart ?? 0;
                const frac = (off: number) =>
                  c.duration > 0 ? Math.min(0.999, Math.max(0, off / c.duration)) : 0;
                const headLocal = head - c.start;
                return (
                  <span
                    className="flex h-4 w-14 shrink-0 items-center gap-px rounded bg-surface-raised/60 px-px"
                    aria-label={`Waveform position for ${c.name}`}
                    title={
                      peaks
                        ? `Source waveform ${t0.toFixed(1)}s–${(t0 + c.duration).toFixed(1)}s · head ${headLocal >= 0 && headLocal < c.duration ? "in cue" : "outside cue"}`
                        : "No decodable audio attached"
                    }
                  >
                    {Array.from({ length: N }, (_, i) => {
                      const v = peaks ? (peaks[Math.floor((i / N) * peaks.length)] ?? 0) : 0;
                      return (
                        <span
                          key={i}
                          className={`flex-1 rounded-[1px] ${
                            headLocal >= 0 &&
                            headLocal < c.duration &&
                            frac(headLocal) * N >= i &&
                            frac(headLocal) * N < i + 1
                              ? "bg-gold"
                              : peaks
                                ? "bg-teal/60"
                                : "bg-surface"
                          }`}
                          style={{ height: peaks ? `${Math.max(10, v * 100)}%` : "20%" }}
                        />
                      );
                    })}
                  </span>
                );
              })()}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <input
                  value={c.name}
                  onChange={(e) => updateAudioCue(c.id, { name: e.target.value })}
                  className="min-w-0 bg-transparent text-[10px] font-semibold outline-none"
                />
                {c.kind === "dialogue" && (
                  <input
                    value={c.transcript}
                    onChange={(e) => updateAudioCue(c.id, { transcript: e.target.value })}
                    placeholder="transcript…"
                    className="min-w-0 bg-transparent text-[9px] text-muted-foreground outline-none placeholder:text-muted-foreground/30"
                  />
                )}
              </div>
              <input
                type="number"
                min={0}
                step={0.1}
                value={c.start}
                onChange={(e) => updateAudioCue(c.id, { start: Number(e.target.value) })}
                className="w-12 rounded bg-surface-raised px-1 py-0.5 text-right text-[9px] tabular-nums outline-none"
                aria-label="Start"
              />
              <input
                type="number"
                min={0.1}
                step={0.1}
                value={c.duration}
                onChange={(e) => updateAudioCue(c.id, { duration: Number(e.target.value) })}
                className="w-12 rounded bg-surface-raised px-1 py-0.5 text-right text-[9px] tabular-nums outline-none"
                aria-label="Duration"
              />
              <select
                value={c.assetId ?? ""}
                onChange={(e) => updateAudioCue(c.id, { assetId: e.target.value || null })}
                className="w-16 shrink-0 rounded bg-surface-raised px-0.5 py-0.5 text-[8px] outline-none"
                aria-label="Audio asset"
                title="Playback source"
              >
                <option value="">—</option>
                {audioAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name.length > 10 ? `${a.name.slice(0, 10)}…` : a.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                max={1.5}
                step={0.1}
                value={c.volume ?? 1}
                onChange={(e) => updateAudioCue(c.id, { volume: Number(e.target.value) })}
                className="w-10 rounded bg-surface-raised px-1 py-0.5 text-right text-[9px] tabular-nums outline-none"
                aria-label="Volume"
                title="Volume 0–1.5"
              />
              <input
                type="number"
                min={0}
                step={0.1}
                value={c.fadeIn ?? 0}
                onChange={(e) => updateAudioCue(c.id, { fadeIn: Number(e.target.value) })}
                className="w-10 rounded bg-surface-raised px-1 py-0.5 text-right text-[9px] tabular-nums outline-none"
                aria-label="Fade in (s)"
                title="Fade in seconds"
              />
              <input
                type="number"
                min={0}
                step={0.1}
                value={c.fadeOut ?? 0}
                onChange={(e) => updateAudioCue(c.id, { fadeOut: Number(e.target.value) })}
                className="w-10 rounded bg-surface-raised px-1 py-0.5 text-right text-[9px] tabular-nums outline-none"
                aria-label="Fade out (s)"
                title="Fade out seconds"
              />
              <button
                type="button"
                onClick={() => updateAudioCue(c.id, { muted: !c.muted })}
                className={`rounded p-0.5 ${c.muted ? "text-red-400" : "text-muted-foreground/40 hover:text-foreground"}`}
                aria-label={c.muted ? "Unmute cue" : "Mute cue"}
                title="Mute"
              >
                <VolumeX className="size-3" />
              </button>
              <button
                type="button"
                disabled={!canBatchAudio && !c.solo}
                onClick={() => updateAudioCue(c.id, { solo: !c.solo })}
                className={`rounded px-1 py-0.5 text-[8px] font-bold ${c.solo ? "bg-gold/20 text-gold" : canBatchAudio ? "text-muted-foreground/40 hover:text-gold" : "cursor-not-allowed text-muted-foreground/20"}`}
                aria-label={c.solo ? "Unsolo cue" : "Solo cue"}
                title={canBatchAudio ? "Solo — only soloed cues play" : "Solo — Premium"}
              >
                S
              </button>
              <button
                type="button"
                disabled={!canBatchAudio}
                onClick={() => duplicateAudioCue(c.id)}
                className={`rounded p-0.5 ${canBatchAudio ? "text-muted-foreground/40 opacity-0 hover:text-gold group-hover:opacity-100" : "cursor-not-allowed text-muted-foreground/20"}`}
                aria-label="Duplicate cue"
                title={canBatchAudio ? "Duplicate cue (Premium)" : "Duplicate cue — Premium"}
              >
                <Copy className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => removeAudioCue(c.id)}
                className="rounded p-0.5 text-muted-foreground/40 opacity-0 hover:text-red-400 group-hover:opacity-100"
                aria-label="Remove cue"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
