/**
 * A small, dependency-free 3D viewport for the Stage 14 modeling scene.
 *
 * Renders the project's real `models3d` objects (the same triangle meshes the
 * modeling tools edit) with a painter's-algorithm canvas renderer: orbit with
 * drag, zoom with the wheel. Modifier stacks are evaluated when the result stays
 * under a triangle cap, so a subdivision preview cannot freeze the panel.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { CharacterRigState } from "@/lib/animation-studio/types";
import type { Model3DObject } from "@/lib/animation-studio/model3d";
import { evaluatedMesh, objectMesh } from "@/lib/animation-studio/model3d";
import { skinPositions } from "@/lib/vz-skin/engine";
import type { Mesh, Vec3 } from "@/lib/vz/engine/mesh";

const MAX_PREVIEW_TRIS = 24000;
const MAX_DRAW_TRIS = 30000;

type Projected = { x: number; y: number; depth: number };

function hexRgb(color: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return [200, 200, 208];
  const h = match[1]!;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function previewMesh(object: Model3DObject, rig?: CharacterRigState): Mesh {
  const base = objectMesh(object);
  /* A bound mesh is drawn from the live skin evaluation; modifiers would change
     the vertex count the weight table refers to, so they stay out of preview. */
  if (object.skin && rig) {
    return { positions: skinPositions(object, rig), indices: object.indices };
  }
  if (object.modifiers.length === 0) return base;
  const estimate = base.indices.length * 4 ** Math.min(3, object.modifiers.filter((m) => m.kind === "subdivision").length + 1);
  if (estimate / 3 > MAX_PREVIEW_TRIS) return base;
  return evaluatedMesh(object);
}

function rotate(point: Vec3, rotation: Vec3): Vec3 {
  const rx = (rotation.x * Math.PI) / 180;
  const ry = (rotation.y * Math.PI) / 180;
  const rz = (rotation.z * Math.PI) / 180;
  let { x, y, z } = point;
  let ty = y * Math.cos(rx) - z * Math.sin(rx);
  let tz = y * Math.sin(rx) + z * Math.cos(rx);
  y = ty; z = tz;
  let tx = x * Math.cos(ry) + z * Math.sin(ry);
  tz = -x * Math.sin(ry) + z * Math.cos(ry);
  x = tx; z = tz;
  tx = x * Math.cos(rz) - y * Math.sin(rz);
  ty = x * Math.sin(rz) + y * Math.cos(rz);
  return { x: tx, y: ty, z };
}

function worldPosition(object: Model3DObject, point: Vec3): Vec3 {
  const local = rotate(
    { x: point.x * object.scale.x, y: point.y * object.scale.y, z: point.z * object.scale.z },
    object.rotation,
  );
  return { x: local.x + object.position.x, y: local.y + object.position.y, z: local.z + object.position.z };
}

export type ViewportOverlayInput = {
  lines: Array<{ colour: string; closed: boolean; points: Vec3[] }>;
  labels?: Array<{ text: string; colour: string; at: Vec3 }> | undefined;
};

export function VzModel3DView({
  objects,
  rig,
  overlay,
}: {
  objects: Model3DObject[];
  rig?: CharacterRigState | undefined;
  /** Group K: controller widgets, gizmo and motion path drawn over the mesh. */
  overlay?: ViewportOverlayInput | undefined;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const holderRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [yaw, setYaw] = useState(0.6);
  const [pitch, setPitch] = useState(0.35);
  const [zoom, setZoom] = useState(1);
  const [open, setOpen] = useState(true);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    const measure = () => setSize({ width: holder.clientWidth, height: holder.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(holder);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.width === 0 || size.height === 0) return;
    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.fillStyle = "#07040f";
    ctx.fillRect(0, 0, size.width, size.height);

    const visible = objects.filter((object) => object.visible);
    const meshes = visible.map((object) => ({ object, mesh: previewMesh(object, rig) }));
    const world = meshes.map(({ object, mesh }) => mesh.positions.map((point) => worldPosition(object, point)));

    let radius = 2;
    for (const points of world) {
      for (const point of points) radius = Math.max(radius, Math.abs(point.x), Math.abs(point.y), Math.abs(point.z));
    }
    const distance = (radius * 3.1) / Math.max(0.2, zoom);
    const focal = Math.min(size.width, size.height) * 1.35;
    const cx = size.width / 2;
    const cy = size.height / 2;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);

    const project = (point: Vec3): Projected | null => {
      const x1 = point.x * cosYaw - point.z * sinYaw;
      const z1 = point.x * sinYaw + point.z * cosYaw;
      const y2 = point.y * cosPitch - z1 * sinPitch;
      const z2 = point.y * sinPitch + z1 * cosPitch;
      const depth = z2 + distance;
      if (depth <= 0.05) return null;
      const scale = focal / depth;
      return { x: cx + x1 * scale, y: cy - y2 * scale, depth };
    };

    // Floor grid at y = 0.
    const extent = Math.max(3, Math.ceil(radius));
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(168, 137, 255, 0.16)";
    ctx.beginPath();
    for (let i = -extent; i <= extent; i += 1) {
      const a = project({ x: i, y: 0, z: -extent });
      const b = project({ x: i, y: 0, z: extent });
      const c = project({ x: -extent, y: 0, z: i });
      const d = project({ x: extent, y: 0, z: i });
      if (a && b) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      if (c && d) { ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); }
    }
    ctx.stroke();

    const light = { x: 0.35, y: 0.82, z: 0.45 };
    let drawn = 0;
    const faces: Array<{ points: Projected[]; depth: number; color: string; edge: string }> = [];
    for (let index = 0; index < meshes.length; index += 1) {
      const entry = meshes[index]!;
      const points = world[index]!;
      const projected = points.map(project);
      const base = hexRgb(entry.object.material.color);
      const heat = entry.object.colors;
      const indices = entry.mesh.indices;
      for (let i = 0; i + 2 < indices.length; i += 3) {
        if (drawn >= MAX_DRAW_TRIS) break;
        const pa = points[indices[i] ?? 0];
        const pb = points[indices[i + 1] ?? 0];
        const pc = points[indices[i + 2] ?? 0];
        const qa = projected[indices[i] ?? 0];
        const qb = projected[indices[i + 1] ?? 0];
        const qc = projected[indices[i + 2] ?? 0];
        if (!pa || !pb || !pc || !qa || !qb || !qc) continue;
        const ux = pb.x - pa.x, uy = pb.y - pa.y, uz = pb.z - pa.z;
        const vx = pc.x - pa.x, vy = pc.y - pa.y, vz = pc.z - pa.z;
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const length = Math.hypot(nx, ny, nz) || 1;
        const lambert = Math.abs((nx * light.x + ny * light.y + nz * light.z) / length);
        // Simple depth cue so far geometry reads darker.
        const depthFade = Math.max(0.35, Math.min(1, 1.25 - (qa.depth + qb.depth + qc.depth) / (3 * distance)));
        const ia = indices[i] ?? 0, ib = indices[i + 1] ?? 0, ic = indices[i + 2] ?? 0;
        const ca = heat?.[ia], cb = heat?.[ib], cc = heat?.[ic];
        let r = base[0], g = base[1], b = base[2];
        if (ca || cb || cc) {
          r = ((ca?.x ?? 0.5) + (cb?.x ?? 0.5) + (cc?.x ?? 0.5)) / 3 * 255;
          g = ((ca?.y ?? 0.5) + (cb?.y ?? 0.5) + (cc?.y ?? 0.5)) / 3 * 255;
          b = ((ca?.z ?? 0.5) + (cb?.z ?? 0.5) + (cc?.z ?? 0.5)) / 3 * 255;
        }
        const shade = heat ? 0.62 + lambert * 0.38 : (0.35 + lambert * 0.65) * depthFade;
        faces.push({
          points: [qa, qb, qc],
          depth: (qa.depth + qb.depth + qc.depth) / 3,
          color: `rgb(${Math.round(r * shade)}, ${Math.round(g * shade)}, ${Math.round(b * shade)})`,
          edge: `rgba(${Math.round(r * 0.4)}, ${Math.round(g * 0.4)}, ${Math.round(b * 0.4)}, 0.55)`,
        });
        drawn += 1;
      }
    }
    faces.sort((a, b) => b.depth - a.depth);
    for (const face of faces) {
      ctx.beginPath();
      ctx.moveTo(face.points[0]!.x, face.points[0]!.y);
      ctx.lineTo(face.points[1]!.x, face.points[1]!.y);
      ctx.lineTo(face.points[2]!.x, face.points[2]!.y);
      ctx.closePath();
      ctx.fillStyle = face.color;
      ctx.fill();
      if (faces.length < 4000) {
        ctx.strokeStyle = face.edge;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }

    // Group K overlay: controller widgets, transform gizmo and 3D motion path.
    if (overlay) {
      ctx.lineWidth = 1.6;
      for (const line of overlay.lines) {
        const projected = line.points.map(project);
        if (projected.some((point) => !point)) continue;
        ctx.strokeStyle = line.colour;
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        projected.forEach((point, index) => {
          if (!point) return;
          if (index === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        if (line.closed && projected[0]) ctx.lineTo(projected[0].x, projected[0].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (overlay.labels?.length) {
        ctx.font = "9px ui-monospace, monospace";
        for (const label of overlay.labels) {
          const at = project(label.at);
          if (!at) continue;
          ctx.fillStyle = label.colour;
          ctx.fillText(label.text, at.x + 4, at.y - 4);
        }
      }
    }

    // Origin marker.
    const origin = project({ x: 0, y: 0, z: 0 });
    if (origin) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [objects, rig, overlay, size, yaw, pitch, zoom]);

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    drag.current = { x: event.clientX, y: event.clientY, yaw, pitch };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const start = drag.current;
    if (!start) return;
    setYaw(start.yaw + (event.clientX - start.x) * 0.01);
    setPitch(Math.max(-1.4, Math.min(1.4, start.pitch + (event.clientY - start.y) * 0.01)));
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const triangles = objects.filter((object) => object.visible).reduce((sum, object) => sum + previewMesh(object, rig).indices.length / 3, 0);

  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-1.5">
        <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/70 hover:text-white">
          <span className={`transition ${open ? "rotate-90" : ""}`}>▸</span> 3D viewport
        </button>
        <span className="font-mono text-[10px] text-white/35">{objects.length} object(s) · {Math.round(triangles)} tris</span>
      </div>
      <div ref={holderRef} className={`relative w-full ${open ? "h-36 lg:h-56" : "hidden"}`}>
        <canvas
          ref={canvasRef}
          className="h-full w-full touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(event) => {
            const next = Math.max(0.35, Math.min(6, zoom * (event.deltaY > 0 ? 0.92 : 1.08)));
            setZoom(next);
          }}
        />
        {objects.length === 0 && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-[11px] text-white/40">
            No 3D objects yet — run “3D Shape Builder” to create one.
          </p>
        )}
        <p className="pointer-events-none absolute bottom-1.5 left-2 text-[9px] uppercase tracking-[0.14em] text-white/25">drag to orbit · wheel to zoom</p>
      </div>
    </div>
  );
}
