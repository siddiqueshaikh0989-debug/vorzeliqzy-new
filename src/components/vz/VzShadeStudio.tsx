/**
 * S826–S850 — shading workspace.
 *
 * A single panel that renders the open project's 3D scene on a canvas and
 * exposes the stage's real controls: camera FOV, resolution lock, HDR rotation
 * and balance, fog/smoke density, cel bands and highlight, ink smoothing and
 * texture, shutter/turntable motion blur, lens distortion, skin scattering,
 * plus the shader graph, composite graph, channel export and benchmark.
 *
 * Every control writes through `saveAnimProject` so reopening the project keeps
 * the value; nothing here is session state.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, Gauge, Link2, Play, Plus, Trash2 } from "lucide-react";
import type { AnimProject } from "@/lib/animation-studio/types";
import { PROJECT_UPDATED_EVENT, readProject, writeProject } from "@/lib/vz-batch4/context";
import {
  shadeOf,
  newCompositeNode,
  newShadeNode,
  type ShadeSettings,
  type ShadeNodeKind,
} from "@/lib/vz-shade/settings";
import {
  compileGraph,
  connectNodes,
  removeNode,
  runComposite,
  validateGraph,
} from "@/lib/vz-shade/graph";
import { renderViewport } from "@/lib/vz-shade/viewport";
import { buildChannels, runShade2, objectMask } from "@/lib/vz-shade/stage2";
import { buildShadeScene, meanLuma, raytrace, rasterize, cameraFrame } from "@/lib/vz-shade/render";

const NODE_KINDS: ShadeNodeKind[] = [
  "constant",
  "param",
  "mix",
  "fresnel",
  "ramp",
  "toon",
  "group",
  "output",
];

const Slider = ({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  suffix?: string;
}) => (
  <label className="block text-[11px] text-white/60">
    <span className="flex justify-between">
      <span>{label}</span>
      <span className="font-mono text-white/80">
        {Math.round(value * 100) / 100}
        {suffix}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="mt-1 w-full accent-fuchsia-400"
    />
  </label>
);

export function VzShadeStudio({
  project,
  onStatus,
}: {
  project: AnimProject | null;
  onStatus?: (message: string) => void;
}) {
  const projectId = project?.meta.id ?? null;
  const [live, setLive] = useState<AnimProject | null>(project);
  const [metrics, setMetrics] = useState<{
    ms: number;
    luma: number;
    tris: number;
    w: number;
    h: number;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nodeKind, setNodeKind] = useState<ShadeNodeKind>("toon");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [compositeLog, setCompositeLog] = useState<string[]>([]);
  const [benchmark, setBenchmark] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setLive(project);
  }, [project]);

  useEffect(() => {
    const reload = () => setLive(projectId ? readProject(projectId) : null);
    window.addEventListener(PROJECT_UPDATED_EVENT, reload);
    return () => window.removeEventListener(PROJECT_UPDATED_EVENT, reload);
  }, [projectId]);

  const settings = useMemo<ShadeSettings | null>(
    () =>
      live ? shadeOf(live as unknown as { shade?: Partial<ShadeSettings> | undefined }) : null,
    [live],
  );
  const compiled = useMemo(() => (settings ? validateGraph(settings.graph) : null), [settings]);

  const write = useCallback(
    (mutate: (project: AnimProject, settings: ShadeSettings) => void, note: string) => {
      if (!projectId) return;
      const fresh = readProject(projectId);
      if (!fresh) return;
      try {
        const own = shadeOf(fresh as unknown as { shade?: Partial<ShadeSettings> | undefined });
        mutate(fresh, own);
        writeProject(fresh);
        setLive(readProject(projectId));
        setMessage(note);
        setError(null);
        onStatus?.(note);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    },
    [onStatus, projectId],
  );

  const patch = useCallback(
    (key: keyof ShadeSettings, value: number | string, label: string) => {
      write((_, own) => {
        (own as unknown as Record<string, unknown>)[key] = value;
      }, `${label} saved`);
    },
    [write],
  );

  /* live preview */
  useEffect(() => {
    if (!live) return;
    const handle = window.setTimeout(() => {
      try {
        const view = renderViewport(live);
        setMetrics({
          ms: view.ms,
          luma: meanLuma(view.img),
          tris: view.tris,
          w: view.width,
          h: view.height,
        });
        const element = canvas.current;
        if (!element) return;
        element.width = view.width;
        element.height = view.height;
        const context = element.getContext("2d");
        if (!context) return;
        const data = new Uint8ClampedArray(view.width * view.height * 4);
        for (let i = 0; i < data.length; i++)
          data[i] = Math.max(0, Math.min(255, Math.round((view.img.data[i] ?? 0) * 255)));
        context.putImageData(new ImageData(data, view.width, view.height), 0, 0);
        setError(null);
      } catch (cause) {
        setError(`Preview failed: ${cause instanceof Error ? cause.message : String(cause)}`);
      }
    }, 80);
    return () => window.clearTimeout(handle);
  }, [live, settings]);

  const runTool = useCallback(
    (id: string) => {
      if (!projectId) return;
      const fresh = readProject(projectId);
      if (!fresh) return;
      const out = runShade2(id, fresh);
      if (!out) return;
      setMessage(out.summary);
      setBenchmark(null);
      if (out.apply) {
        write((target) => out.apply?.(target), out.summary);
      }
    },
    [projectId, write],
  );

  const addShaderNode = useCallback(() => {
    write((_, own) => {
      const node = newShadeNode(
        nodeKind,
        `${nodeKind[0]?.toUpperCase()}${nodeKind.slice(1)} node`,
        0.5,
      );
      own.graph.nodes.push(node);
      compileGraph(own);
      setFromId(node.id);
    }, `${nodeKind} node added`);
  }, [nodeKind, write]);

  const connect = useCallback(() => {
    if (!fromId || !toId) {
      setError("Choose both nodes before connecting.");
      return;
    }
    write((_, own) => {
      const result = connectNodes(own, fromId, toId);
      if (!result.ok) throw new Error(result.message);
      compileGraph(own);
    }, `Connected ${fromId} → ${toId}`);
  }, [fromId, toId, write]);

  const evaluateComposite = useCallback(() => {
    if (!live || !settings) return;
    try {
      const view = renderViewport(live);
      const scene = buildShadeScene(live);
      const masks = Object.fromEntries(
        scene.objects.map((object) => [object.name, objectMask(live, object.name)]),
      );
      const depthImg = {
        w: view.width,
        h: view.height,
        data: new Float32Array(view.width * view.height * 4).map((_, i) => 0.5),
      };
      const result = runComposite(settings, {
        beauty: view.img,
        depth: depthImg,
        normal: view.img,
        ink: view.ink,
        masks,
      });
      setCompositeLog([
        ...result.applied,
        `masked ${result.maskedPixels} px`,
        `output luma ${meanLuma(result.img).toFixed(4)}`,
      ]);
      setMessage(`Composite evaluated ${result.applied.length} node(s)`);
    } catch (cause) {
      setError(`Composite failed: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }, [live, settings]);

  const exportChannels = useCallback(() => {
    if (!live) return;
    const channels = buildChannels(live);
    const payload = { project: live.meta.name, exportedAt: new Date().toISOString(), channels };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${live.meta.name.replace(/\s+/g, "-").toLowerCase()}-passes.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage(
      `Exported ${channels.length} channel(s): ${channels.map((channel) => channel.name).join(", ")}`,
    );
  }, [live]);

  const runBenchmark = useCallback(() => {
    if (!live) return;
    const scene = buildShadeScene(live);
    if (!scene.tris.length) {
      setError("Benchmark needs geometry: add an object in the Modelling workspace.");
      return;
    }
    const start = performance.now();
    for (let i = 0; i < 3; i++) rasterize(scene, 96, 72, cameraFrame(scene, 96, 72));
    const rasterMs = (performance.now() - start) / 3;
    const traceStart = performance.now();
    const trace = raytrace(scene, 48, 36, 0);
    const traceMs = performance.now() - traceStart;
    setBenchmark(
      `raster 96×72 ${rasterMs.toFixed(2)} ms/run · ray 48×36 ${traceMs.toFixed(2)} ms (${trace.rays} rays)`,
    );
    setMessage("Benchmark measured on the open project scene");
  }, [live]);

  if (!live || !settings) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-white/60">
        No animation project is open. Pick a project above to shade it.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(260px,340px)]">
        <div className="rounded-xl border border-white/10 bg-black/40 p-2">
          <canvas
            ref={canvas}
            className="h-auto w-full rounded-lg bg-black"
            style={{ imageRendering: "pixelated", aspectRatio: "16 / 9" }}
          />
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-white/50">
            <span className="rounded border border-white/10 px-1.5 py-0.5 font-mono">
              {metrics ? `${metrics.w}×${metrics.h}` : "—"}
            </span>
            <span>{metrics ? `${metrics.ms.toFixed(1)} ms` : ""}</span>
            <span>{metrics ? `luma ${metrics.luma.toFixed(3)}` : ""}</span>
            <span>{metrics ? `${metrics.tris} tri` : ""}</span>
            <span className="ml-auto flex gap-1">
              <button
                type="button"
                onClick={() => runTool("S839")}
                className="rounded border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-1 text-white/85"
              >
                Preview
              </button>
              <button
                type="button"
                onClick={runBenchmark}
                className="rounded border border-white/15 px-2 py-1 text-white/70"
              >
                Benchmark
              </button>
              <button
                type="button"
                onClick={exportChannels}
                className="rounded border border-white/15 px-2 py-1 text-white/70"
              >
                <Download className="inline h-3 w-3" /> AOVs
              </button>
            </span>
          </div>
          {benchmark && (
            <p className="mt-1 font-mono text-[10px] text-emerald-300/80">{benchmark}</p>
          )}
          {error && <p className="mt-1 text-[11px] text-rose-300">{error}</p>}
          {message && !error && (
            <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-300/80">
              <Check className="h-3 w-3" /> {message}
            </p>
          )}
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70">
            Camera &amp; exposure
          </p>
          <Slider
            label="Camera FOV"
            value={settings.fov}
            min={10}
            max={110}
            onChange={(value) => patch("fov", value, "Camera FOV")}
            suffix="°"
          />
          <Slider
            label="Resolution lock"
            value={settings.resolution}
            min={48}
            max={320}
            onChange={(value) => patch("resolution", value, "Resolution lock")}
            suffix=" px"
          />
          <Slider
            label="Shutter angle"
            value={settings.shutter}
            min={0}
            max={360}
            onChange={(value) => patch("shutter", value, "Shutter angle")}
            suffix="°"
          />
          <Slider
            label="Turntable spin"
            value={settings.spin}
            min={0}
            max={360}
            onChange={(value) => patch("spin", value, "Turntable spin")}
            suffix="°/s"
          />
          <Slider
            label="Ray bounces"
            value={settings.bounces}
            min={0}
            max={2}
            onChange={(value) => patch("bounces", value, "Ray bounces")}
          />
          <Slider
            label="Lens distortion"
            value={settings.distortion}
            min={0}
            max={60}
            onChange={(value) => patch("distortion", value, "Lens distortion")}
          />
          <Slider
            label="Dispersion"
            value={settings.dispersion}
            min={0}
            max={8}
            onChange={(value) => patch("dispersion", value, "Dispersion")}
            suffix=" px"
          />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70">
            Lighting &amp; volume
          </p>
          <Slider
            label="HDR rotation"
            value={settings.hdrRotation}
            min={0}
            max={360}
            onChange={(value) => patch("hdrRotation", value, "HDR rotation")}
            suffix="°"
          />
          <Slider
            label="HDR balance"
            value={settings.hdrBalance}
            min={0}
            max={100}
            onChange={(value) => patch("hdrBalance", value, "HDR balance")}
            suffix="%"
          />
          <Slider
            label="Fog density"
            value={settings.fogDensity}
            min={0}
            max={100}
            onChange={(value) => patch("fogDensity", value, "Fog density")}
          />
          <Slider
            label="Smoke density"
            value={settings.smokeDensity}
            min={0}
            max={100}
            onChange={(value) => patch("smokeDensity", value, "Smoke density")}
          />
          <button
            type="button"
            onClick={() => runTool("S841")}
            className="mt-1 w-full rounded border border-white/15 px-2 py-1 text-[11px] text-white/80"
          >
            Wavefront pass (CPU)
          </button>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70">
            Cel, ink &amp; skin
          </p>
          <Slider
            label="Cel bands"
            value={settings.celBands}
            min={2}
            max={8}
            onChange={(value) => patch("celBands", value, "Cel bands")}
          />
          <label className="flex items-center justify-between text-[11px] text-white/60">
            Highlight colour
            <input
              type="color"
              value={settings.celHighlight}
              onChange={(event) => patch("celHighlight", event.target.value, "Highlight colour")}
              className="h-6 w-10 rounded border border-white/15 bg-transparent"
            />
          </label>
          <Slider
            label="Ink smooth"
            value={settings.inkSmooth}
            min={0}
            max={4}
            onChange={(value) => patch("inkSmooth", value, "Ink smoothing")}
          />
          <Slider
            label="Ink texture"
            value={settings.inkTexture}
            min={0}
            max={100}
            onChange={(value) => patch("inkTexture", value, "Ink texture")}
            suffix="%"
          />
          <label className="flex items-center justify-between text-[11px] text-white/60">
            Skin colour
            <input
              type="color"
              value={settings.skinColor}
              onChange={(event) => patch("skinColor", event.target.value, "Skin colour")}
              className="h-6 w-10 rounded border border-white/15 bg-transparent"
            />
          </label>
          <Slider
            label="Scatter radius"
            value={settings.scatterRadius}
            min={0}
            max={80}
            onChange={(value) => patch("scatterRadius", value, "Scatter radius")}
          />
          <Slider
            label="Skin strength"
            value={settings.skinStrength}
            min={0}
            max={100}
            onChange={(value) => patch("skinStrength", value, "Skin strength")}
            suffix="%"
          />
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70">
            Shader graph
          </p>
          <div className="flex gap-1">
            <select
              value={nodeKind}
              onChange={(event) => setNodeKind(event.target.value as ShadeNodeKind)}
              className="flex-1 rounded border border-white/15 bg-black/40 px-1.5 py-1 text-[11px] text-white"
            >
              {NODE_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addShaderNode}
              className="rounded border border-white/15 px-2 py-1 text-[11px] text-white/80"
            >
              <Plus className="inline h-3 w-3" />
            </button>
          </div>
          <ul className="max-h-32 space-y-1 overflow-y-auto text-[11px]">
            {settings.graph.nodes.map((node) => (
              <li
                key={node.id}
                className={`flex items-center gap-1 rounded border px-1.5 py-1 ${selected.includes(node.id) ? "border-fuchsia-400/50 bg-fuchsia-500/10" : "border-white/10"}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setSelected(
                      selected.includes(node.id)
                        ? selected.filter((id) => id !== node.id)
                        : [...selected, node.id],
                    )
                  }
                  className="flex-1 truncate text-left text-white/75"
                >
                  {node.name}
                </button>
                <span className="font-mono text-[9px] text-white/40">{node.kind}</span>
                <button
                  type="button"
                  onClick={() =>
                    write((_, own) => {
                      removeNode(own, node.id);
                      compileGraph(own);
                    }, `Removed ${node.name}`)
                  }
                  className="text-white/30 hover:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-1">
            <select
              value={fromId}
              onChange={(event) => setFromId(event.target.value)}
              className="w-1/2 rounded border border-white/15 bg-black/40 px-1 py-1 text-[10px] text-white"
            >
              <option value="">from…</option>
              {settings.graph.nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name}
                </option>
              ))}
            </select>
            <select
              value={toId}
              onChange={(event) => setToId(event.target.value)}
              className="w-1/2 rounded border border-white/15 bg-black/40 px-1 py-1 text-[10px] text-white"
            >
              <option value="">to…</option>
              {settings.graph.nodes.map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={connect}
              className="rounded border border-white/15 px-1.5 text-white/70"
            >
              <Link2 className="h-3 w-3" />
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px]">
            <span className={compiled?.ok ? "text-emerald-300/80" : "text-rose-300"}>
              {compiled?.ok
                ? `${compiled.order.length} nodes compiled`
                : (compiled?.issues[0]?.message ?? "invalid")}
            </span>
            <button
              type="button"
              onClick={() =>
                write((_, own) => {
                  compileGraph(own);
                }, "Shader graph compiled")
              }
              className="rounded border border-white/15 px-1.5 py-0.5 text-white/70"
            >
              <Play className="inline h-3 w-3" /> compile
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70">
            Composite graph &amp; masks
          </p>
          <div className="flex gap-1 text-[10px]">
            <button
              type="button"
              onClick={() =>
                write((_, own) => {
                  own.composite.nodes.push(newCompositeNode("mask", "Object mask", "object:mask"));
                }, "Mask node added")
              }
              className="rounded border border-white/15 px-1.5 py-0.5 text-white/70"
            >
              + mask
            </button>
            <button
              type="button"
              onClick={() =>
                write((_, own) => {
                  own.composite.nodes.push(newCompositeNode("blend", "Blend", "ink", "multiply"));
                }, "Blend node added")
              }
              className="rounded border border-white/15 px-1.5 py-0.5 text-white/70"
            >
              + blend
            </button>
            <button
              type="button"
              onClick={evaluateComposite}
              className="rounded border border-fuchsia-400/40 bg-fuchsia-500/15 px-1.5 py-0.5 text-white/85"
            >
              <Gauge className="inline h-3 w-3" /> evaluate
            </button>
          </div>
        </div>
        <ul className="mt-2 grid gap-1 text-[11px] sm:grid-cols-2">
          {settings.composite.nodes.map((node) => (
            <li
              key={node.id}
              className="flex items-center gap-1 rounded border border-white/10 px-1.5 py-1"
            >
              <input
                type="checkbox"
                checked={node.enabled}
                onChange={(event) =>
                  write(
                    (_, own) => {
                      const target = own.composite.nodes.find((entry) => entry.id === node.id);
                      if (target) target.enabled = event.target.checked;
                    },
                    `${node.name} ${event.target.checked ? "enabled" : "muted"}`,
                  )
                }
                className="accent-fuchsia-400"
              />
              <span className="flex-1 truncate text-white/75">{node.name}</span>
              <span className="font-mono text-[9px] text-white/40">{node.kind}</span>
              <button
                type="button"
                onClick={() =>
                  write((_, own) => {
                    own.composite.nodes = own.composite.nodes.filter(
                      (entry) => entry.id !== node.id,
                    );
                  }, `Removed ${node.name}`)
                }
                className="text-white/30 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
        {compositeLog.length > 0 && (
          <p className="mt-1 font-mono text-[10px] text-white/50">{compositeLog.join(" · ")}</p>
        )}
        <p className="mt-2 text-[10px] text-white/35">
          Backend: CPU raster + ray trace. No GPU ray-tracing or wavefront hardware path exists in
          this build, so S831 and S841 report CPU sample counts.
        </p>
      </div>
    </div>
  );
}
