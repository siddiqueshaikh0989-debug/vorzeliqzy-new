/**
 * VZ Animation rig tools inside the studio: batch 1 stage 1 (S001–S025) and
 * batch 2 stages 1–10 (S251–S500) and all batch-3 stages (S501–S750).
 *
 * Runs a tool against the open project's selected character rig and shows the
 * measured result before anything is saved. "Apply & save" writes the real
 * mutation to the project, so reopening the project keeps it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Loader2, Play, RotateCcw } from "lucide-react";
import { STAGE1_FEATURES } from "@/lib/vz-stage1/catalog";
import { runStage1, type Stage1Result } from "@/lib/vz-stage1/run";
import { STAGE2_ALL_FEATURES } from "@/lib/vz-stage2/catalog";
import {
  STAGE3B_FEATURES,
  STAGE3C_FEATURES,
  STAGE3D_FEATURES,
  STAGE3E_FEATURES,
  STAGE3_FEATURES,
} from "@/lib/vz-stage3/catalog";
import { runStage3 } from "@/lib/vz-stage3/run";
import { runStage2 } from "@/lib/vz-stage2/run";
import { STAGE4A_FEATURES } from "@/lib/vz-stage4/catalog-1";
import { STAGE4B_FEATURES } from "@/lib/vz-stage4/catalog-2";
import { runStage4 } from "@/lib/vz-stage4/run";
import { VzModel3DView } from "./VzModel3DView";
import { buildViewportOverlay } from "@/lib/vz-overlay/engine";
import { VzShadeStudio } from "./VzShadeStudio";
import { STAGE5_FEATURES } from "@/lib/vz-shade/catalog2";
import { STAGE6_FEATURES } from "@/lib/vz-light/catalog3";
import { runShade3 } from "@/lib/vz-light/stage3";
import { VzLightStudio } from "./VzLightStudio";
import { STAGE7_FEATURES } from "@/lib/vz-vfx/catalog4";
import { runVfx4 } from "@/lib/vz-vfx/stage4";
import { VzVfxStudio } from "./VzVfxStudio";
import { STAGE8_FEATURES } from "@/lib/vz-phys/catalog5";
import { runPhys5 } from "@/lib/vz-phys/stage5";
import { VzPhysStudio } from "./VzPhysStudio";
import { VzSim19Studio } from "./VzSim19Studio";
import { VzSim20Studio } from "./VzSim20Studio";
import { SIM20_ROWS } from "@/lib/vz-sim/catalogue20";
import { runSim20Id } from "@/lib/vz-sim/stage20";
import { SIM19_ROWS } from "@/lib/vz-sim/catalogue19";
import { runSim19Id } from "@/lib/vz-sim/stage19";
import { runShade2 } from "@/lib/vz-shade/stage2";
import { PROJECT_UPDATED_EVENT, readProject, writeProject } from "@/lib/vz-batch4/context";
import { getAllAnimProjects } from "@/lib/animation-studio/store";
import type { AnimCharacter, AnimProject } from "@/lib/animation-studio/types";

interface ToolFeature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  status: "done" | "partial" | "planned";
  note?: string | undefined;
}

const sliceRange = (features: ToolFeature[], from: number, to: number) =>
  features.filter((feature) => {
    const n = Number(feature.id.slice(1));
    return n >= from && n <= to;
  });

const STAGES: Array<{
  id: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20;
  label: string;
  range: string;
  features: ToolFeature[];
}> = [
  { id: 1, label: "Stage 1", range: "S001–S025", features: STAGE1_FEATURES },
  { id: 2, label: "Stage 2", range: "S251–S500", features: STAGE2_ALL_FEATURES },
  { id: 3, label: "Stage 3", range: "S501–S525", features: STAGE3_FEATURES },
  { id: 4, label: "Stage 4", range: "S526–S550", features: STAGE3B_FEATURES },
  { id: 5, label: "Stage 5", range: "S551–S575", features: STAGE3C_FEATURES },
  { id: 6, label: "Stage 6", range: "S576–S600", features: sliceRange(STAGE3D_FEATURES, 576, 600) },
  { id: 7, label: "Stage 7", range: "S601–S625", features: sliceRange(STAGE3D_FEATURES, 601, 625) },
  { id: 8, label: "Stage 8", range: "S626–S650", features: sliceRange(STAGE3E_FEATURES, 626, 650) },
  { id: 9, label: "Stage 9", range: "S651–S675", features: sliceRange(STAGE3E_FEATURES, 651, 675) },
  {
    id: 10,
    label: "Stage 10",
    range: "S676–S700",
    features: sliceRange(STAGE3E_FEATURES, 676, 700),
  },
  {
    id: 11,
    label: "Stage 11",
    range: "S701–S725",
    features: sliceRange(STAGE3E_FEATURES, 701, 725),
  },
  {
    id: 12,
    label: "Stage 12",
    range: "S726–S750",
    features: sliceRange(STAGE3E_FEATURES, 726, 750),
  },
  { id: 13, label: "Stage 13", range: "S751–S775", features: STAGE4A_FEATURES },
  { id: 14, label: "Stage 14", range: "S776–S800", features: STAGE4B_FEATURES },
  { id: 15, label: "Stage 15", range: "S826–S850", features: STAGE5_FEATURES },
  { id: 16, label: "Stage 16", range: "S851–S875", features: STAGE6_FEATURES },
  { id: 17, label: "Stage 17", range: "S876–S900", features: STAGE7_FEATURES },
  { id: 18, label: "Stage 18", range: "S901–S925", features: STAGE8_FEATURES },
  { id: 19, label: "Stage 19", range: "S926–S975", features: SIM19_ROWS },
  { id: 20, label: "Stage 20", range: "S976–S1000", features: SIM20_ROWS },
];

const STATUS_STYLE = {
  done: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  partial: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  planned: "border-white/20 bg-white/5 text-white/50",
} as const;

const STATUS_TEXT: Record<ToolFeature["status"], string> = {
  done: "Ready",
  partial: "Partial",
  planned: "Planned",
};

export function VzRigToolsPanel({ projectId }: { projectId?: string | undefined } = {}) {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [activeId, setActiveId] = useState(projectId ?? "");
  const [project, setProject] = useState<AnimProject | null>(null);
  const [characterId, setCharacterId] = useState("");
  const [stage, setStage] = useState<
    1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20
  >(1);
  const activeStageRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    activeStageRef.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [stage]);
  const [selected, setSelected] = useState<ToolFeature>(STAGE1_FEATURES[0]!);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Stage1Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ project: AnimProject; label: string } | null>(null);

  const load = useCallback((id: string) => {
    const next = id ? readProject(id) : null;
    setActiveId(id);
    setProject(next);
    setCharacterId((current) =>
      next?.characters.some((character) => character.id === current)
        ? current
        : (next?.characters[0]?.id ?? ""),
    );
    setPreview(null);
    setSaved(null);
  }, []);

  useEffect(() => {
    const metas = getAllAnimProjects().map((meta) => ({ id: meta.id, name: meta.name }));
    setProjects(metas);
    load(projectId ?? metas[0]?.id ?? "");
    const onUpdate = () => {
      setProject((current) => {
        if (!current) return current;
        return readProject(current.meta.id);
      });
    };
    window.addEventListener(PROJECT_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(PROJECT_UPDATED_EVENT, onUpdate);
  }, [load, projectId]);

  const activeStage = STAGES.find((entry) => entry.id === stage) ?? STAGES[0]!;
  const characters: AnimCharacter[] = useMemo(() => project?.characters ?? [], [project]);
  const character = characters.find((entry) => entry.id === characterId) ?? characters[0] ?? null;

  const run = useCallback(() => {
    if (!project) return;
    setBusy(true);
    try {
      const working = JSON.parse(JSON.stringify(project)) as AnimProject;
      if (stage === 20) {
        const final = runSim20Id(selected.id, working);
        if (!final) {
          setPreview({ summary: `${selected.id} has no Stage 20 handler.`, details: [] });
        } else {
          setPreview({
            summary: final.summary,
            details: final.details.map((detail) => ({ label: selected.id, value: detail })),
            apply: final.apply,
          });
        }
        setSaved(null);
        setBusy(false);
        return;
      }
      if (stage === 19) {
        const sim = runSim19Id(selected.id, working);
        if (!sim) {
          setPreview({ summary: `${selected.id} has no Stage 19 handler.`, details: [] });
        } else {
          setPreview({
            summary: sim.summary,
            details: sim.details.map((detail) => ({ label: selected.id, value: detail })),
            apply: sim.apply,
          });
        }
        setSaved(null);
        setBusy(false);
        return;
      }
      if (stage === 18) {
        const physics = runPhys5(selected.id, working);
        if (!physics) {
          setPreview({ summary: `${selected.id} has no physics handler.`, details: [] });
        } else {
          setPreview({
            summary: physics.summary,
            details: physics.details.map((detail) => ({ label: selected.id, value: detail })),
            apply: physics.apply,
          });
        }
        setSaved(null);
        setBusy(false);
        return;
      }
      if (stage === 17) {
        const vfx = runVfx4(selected.id, working);
        if (!vfx) {
          setPreview({ summary: `${selected.id} has no VFX handler.`, details: [] });
        } else {
          setPreview({
            summary: vfx.summary,
            details: vfx.details.map((detail) => ({ label: selected.id, value: detail })),
            apply: vfx.apply,
          });
        }
        setSaved(null);
        setBusy(false);
        return;
      }
      if (stage === 16) {
        const light = runShade3(selected.id, working);
        if (!light) {
          setPreview({ summary: `${selected.id} has no lighting handler.`, details: [] });
        } else {
          setPreview({
            summary: light.summary,
            details: light.details.map((detail) => ({ label: selected.id, value: detail })),
            apply: light.apply,
          });
        }
        setSaved(null);
        setBusy(false);
        return;
      }
      if (stage === 15) {
        const shade = runShade2(selected.id, working);
        if (!shade) {
          setPreview({ summary: `${selected.id} has no shading handler.`, details: [] });
        } else {
          setPreview({
            summary: shade.summary,
            details: shade.details.map((detail) => ({ label: selected.id, value: detail })),
            apply: shade.apply,
          });
        }
        setSaved(null);
        setBusy(false);
        return;
      }
      const result =
        stage === 1
          ? runStage1(selected.id, working, { text, character: character?.name })
          : stage === 2
            ? runStage2(selected.id, working, { text, character: character?.name })
            : stage === 13 || stage === 14
              ? runStage4(selected.id, working, { text, character: character?.name })
              : runStage3(selected.id, working, { text, character: character?.name });
      setPreview(result);
      setSaved(null);
    } catch (error) {
      setPreview({
        summary: `The tool failed: ${error instanceof Error ? error.message : String(error)}`,
        details: [],
      });
    } finally {
      setBusy(false);
    }
  }, [character?.name, project, selected.id, stage, text]);

  const apply = useCallback(() => {
    if (!project || !preview) return;
    const fresh = readProject(project.meta.id);
    if (!fresh) return;
    if (stage === 20) {
      const final = runSim20Id(selected.id, fresh);
      if (!final?.apply) {
        setSaved(
          "This Stage 20 tool only reports; the orchestrators never write project data on their own.",
        );
        return;
      }
      setUndo({
        project: JSON.parse(JSON.stringify(project)) as AnimProject,
        label: selected.easy,
      });
      try {
        final.apply(fresh);
        writeProject(fresh);
        setSaved(`Saved to ${fresh.meta.name} · ${selected.id} ${selected.easy}`);
        setProject(readProject(fresh.meta.id));
      } catch (error) {
        setSaved(`Could not apply: ${error instanceof Error ? error.message : String(error)}`);
      }
      return;
    }
    if (stage === 19) {
      const sim = runSim19Id(selected.id, fresh);
      if (!sim?.apply) {
        setSaved(
          "This simulation tool only reports measurements; adjust the workspace controls to save.",
        );
        return;
      }
      setUndo({
        project: JSON.parse(JSON.stringify(project)) as AnimProject,
        label: selected.easy,
      });
      try {
        sim.apply(fresh);
        writeProject(fresh);
        setSaved(`Saved to ${fresh.meta.name} · ${selected.id} ${selected.easy}`);
        setProject(readProject(fresh.meta.id));
      } catch (error) {
        setSaved(`Could not apply: ${error instanceof Error ? error.message : String(error)}`);
      }
      return;
    }
    if (stage === 18) {
      const physics = runPhys5(selected.id, fresh);
      if (!physics?.apply) {
        setSaved(
          "This physics tool only reports measurements; adjust the workspace controls to save.",
        );
        return;
      }
      setUndo({
        project: JSON.parse(JSON.stringify(project)) as AnimProject,
        label: selected.easy,
      });
      physics.apply(fresh);
      writeProject(fresh);
      setSaved(`Saved to ${fresh.meta.name} · ${selected.id} ${selected.easy}`);
      setProject(readProject(fresh.meta.id));
      return;
    }
    if (stage === 17) {
      const vfx = runVfx4(selected.id, fresh);
      if (!vfx?.apply) {
        setSaved("This VFX tool only reports on the scene; adjust the workspace controls to save.");
        return;
      }
      setUndo({
        project: JSON.parse(JSON.stringify(project)) as AnimProject,
        label: selected.easy,
      });
      vfx.apply(fresh);
      writeProject(fresh);
      setSaved(`Saved to ${fresh.meta.name} · ${selected.id} ${selected.easy}`);
      setProject(readProject(fresh.meta.id));
      return;
    }
    if (stage === 16) {
      const light = runShade3(selected.id, fresh);
      if (!light?.apply) {
        setSaved(
          "This lighting tool only reports on the scene; adjust the workspace controls to save.",
        );
        return;
      }
      setUndo({
        project: JSON.parse(JSON.stringify(project)) as AnimProject,
        label: selected.easy,
      });
      light.apply(fresh);
      writeProject(fresh);
      setSaved(`Saved to ${fresh.meta.name} · ${selected.id} ${selected.easy}`);
      setProject(readProject(fresh.meta.id));
      return;
    }
    if (stage === 15) {
      const shade = runShade2(selected.id, fresh);
      if (!shade?.apply) {
        setSaved(
          "This shading tool only reports on the scene; adjust the workspace controls to save settings.",
        );
        return;
      }
      setUndo({
        project: JSON.parse(JSON.stringify(project)) as AnimProject,
        label: selected.easy,
      });
      shade.apply(fresh);
      writeProject(fresh);
      setSaved(`Saved to ${fresh.meta.name} · ${selected.id} ${selected.easy}`);
      setProject(readProject(fresh.meta.id));
      return;
    }
    const target =
      stage === 1
        ? runStage1(selected.id, fresh, { text, character: character?.name })
        : stage === 2
          ? runStage2(selected.id, fresh, { text, character: character?.name })
          : stage === 13 || stage === 14
            ? runStage4(selected.id, fresh, { text, character: character?.name })
            : runStage3(selected.id, fresh, { text, character: character?.name });
    if (!target?.apply) {
      setSaved("This tool only reports on the rig; there is nothing to save.");
      return;
    }
    setUndo({ project: JSON.parse(JSON.stringify(project)) as AnimProject, label: selected.easy });
    try {
      target.apply(fresh);
      writeProject(fresh);
      setSaved(`Saved to ${fresh.meta.name} · ${selected.id} ${selected.easy}`);
      setProject(readProject(fresh.meta.id));
    } catch (error) {
      setSaved(`Could not apply: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, [character?.name, preview, project, selected, stage, text]);

  const revert = useCallback(() => {
    if (!undo) return;
    writeProject(undo.project);
    setProject(readProject(undo.project.meta.id));
    setUndo(null);
    setSaved(`Reverted ${undo.label}`);
  }, [undo]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#06030d] text-white">
      <header className="shrink-0 border-b border-white/10 px-4 py-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-fuchsia-300/70">
          VZ Animation · {activeStage.label} · {activeStage.range}
        </p>
        <h1 className="text-lg font-semibold">
          {stage === 15
            ? "Viewport shading & shaders"
            : stage === 16
              ? "Advanced rendering & lighting"
              : stage === 17
                ? "VFX, simulation & post-processing"
                : stage === 18
                  ? "Advanced physics & simulation"
                  : stage === 19
                    ? "Stage 19 simulation & effects workspace"
                    : stage === 20
                      ? "Stage 20 final catalogue: simulation & orchestration"
                      : "Character rig tools"}
        </h1>
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {STAGES.map((entry) => (
            <button
              key={entry.id}
              ref={stage === entry.id ? activeStageRef : undefined}
              type="button"
              onClick={() => {
                setStage(entry.id);
                setSelected(entry.features[0]!);
                setPreview(null);
                setSaved(null);
                setText("");
              }}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-1.5 py-1 text-[10px] ${stage === entry.id ? "border-fuchsia-400/60 bg-fuchsia-500/20 text-white" : "border-white/10 text-white/50 hover:text-white/80"}`}
            >
              {entry.id} · {entry.range}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <select
            value={activeId}
            onChange={(event) => load(event.target.value)}
            className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-white"
          >
            {projects.length === 0 && <option value="">No project</option>}
            {projects.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
          <select
            value={character?.id ?? ""}
            onChange={(event) => setCharacterId(event.target.value)}
            className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs text-white"
            disabled={!characters.length}
          >
            {characters.length === 0 && <option value="">No character</option>}
            {characters.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
          <span className="text-white/40">
            {character
              ? `${character.rig?.bones.length ?? 0} bone(s) · ${character.rig?.chains.length ?? 0} chain(s)`
              : "no character rig"}
          </span>
        </div>
      </header>

      {stage === 14 && (
        <div className="shrink-0 px-3 pt-3">
          <VzModel3DView
            objects={project?.models3d?.objects ?? []}
            rig={character?.rig}
            overlay={buildViewportOverlay(project, character?.rig)}
          />
        </div>
      )}

      {stage === 15 && (
        <div className="shrink-0 px-3 pt-3">
          <VzShadeStudio project={project} onStatus={(text) => setSaved(text)} />
        </div>
      )}

      {stage === 16 && (
        <div className="shrink-0 px-3 pt-3">
          <VzLightStudio project={project} onStatus={(text) => setSaved(text)} />
        </div>
      )}

      {stage === 17 && (
        <div className="shrink-0 px-3 pt-3">
          <VzVfxStudio project={project} onStatus={(text) => setSaved(text)} />
        </div>
      )}

      {stage === 18 && (
        <div className="shrink-0 px-3 pt-3">
          <VzPhysStudio project={project} onStatus={(text) => setSaved(text)} />
        </div>
      )}

      {stage === 19 && project && (
        <div className="shrink-0 px-3 pt-3">
          <VzSim19Studio project={project} onStatus={(text) => setSaved(text)} />
        </div>
      )}

      {stage === 20 && project && (
        <div className="shrink-0 px-3 pt-3">
          <VzSim20Studio project={project} onStatus={(text) => setSaved(text)} />
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 lg:overflow-hidden lg:grid-cols-[minmax(280px,360px)_1fr]">
        <div className="min-h-0 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.02]">
          <ul className="divide-y divide-white/5">
            {activeStage.features.map((feature) => (
              <li key={feature.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(feature);
                    setPreview(null);
                    setSaved(null);
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] transition ${selected.id === feature.id ? "bg-fuchsia-500/15 text-white" : "text-white/70 hover:bg-white/5"}`}
                >
                  <span className="w-12 shrink-0 font-mono text-[10px] text-white/40">
                    {feature.id}
                  </span>
                  <span className="flex-1">{feature.easy}</span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[9px] font-mono ${STATUS_STYLE[feature.status]}`}
                  >
                    {STATUS_TEXT[feature.status]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-h-0 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <h2 className="text-base font-semibold">{selected.easy}</h2>
          <p className="text-[11px] text-white/40">
            {selected.professional} · original: “{selected.original}”
          </p>
          {selected.note && <p className="mt-1 text-[11px] text-amber-200/70">{selected.note}</p>}

          <label className="mt-3 block text-[11px] text-white/50">
            Tool input (format is shown in the result note; optional)
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="e.g. hand, 120, 80  ·  lock hand.R  ·  save Hero"
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-2 py-2 text-xs text-white placeholder:text-white/25 focus:border-fuchsia-400/50 focus:outline-none"
            />
          </label>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={run}
              disabled={!project || busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/20 px-3 py-1.5 text-xs text-white disabled:opacity-40"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}{" "}
              Run preview
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={!preview || !project}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs text-emerald-200 disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" /> Apply &amp; save
            </button>
            {undo && (
              <button
                type="button"
                onClick={revert}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs text-white/70"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Revert last
              </button>
            )}
          </div>

          {saved && <p className="mt-2 text-[11px] text-emerald-300/90">{saved}</p>}

          {preview ? (
            <div className="mt-3 rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="text-[13px] text-white/85">{preview.summary}</p>
              {preview.details.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {preview.details.slice(0, 14).map((row) => (
                    <li
                      key={`${row.label}-${row.value}`}
                      className="flex justify-between gap-3 text-[11px]"
                    >
                      <span className="text-white/45">{row.label}</span>
                      <span className="text-right font-mono text-white/75">{row.value}</span>
                    </li>
                  ))}
                </ul>
              )}
              {preview.note && <p className="mt-2 text-[11px] text-white/35">{preview.note}</p>}
            </div>
          ) : (
            <p className="mt-3 text-[11px] text-white/30">
              Run a tool to see what it measures on this rig before saving anything.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
