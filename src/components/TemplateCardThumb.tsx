import { useRef, useEffect } from "react";

/**
 * TemplateCardThumb — renders a distinct visual scene on a canvas element.
 * Used on the /templates route to replace CSS gradient placeholders.
 */

interface SceneDef {
  bg1: string;
  bg2: string;
  accent: string;
  shapes: "geometric" | "wave" | "burst" | "grid" | "diagonal" | "organic" | "pulse" | "radial";
}

const CATEGORY_SCENES: Record<string, SceneDef> = {
  Gaming: { bg1: "#0a0a1e", bg2: "#1a0a2e", accent: "#a855f7", shapes: "grid" },
  Memes: { bg1: "#1a1a0a", bg2: "#2e1a0a", accent: "#f59e0b", shapes: "burst" },
  Shorts: { bg1: "#0a1a2e", bg2: "#0a2e1a", accent: "#06b6d4", shapes: "diagonal" },
  Reels: { bg1: "#1a0a1e", bg2: "#2e0a2e", accent: "#ec4899", shapes: "wave" },
  TikTok: { bg1: "#1a0a0a", bg2: "#2e0a1a", accent: "#f43f5e", shapes: "pulse" },
  Sports: { bg1: "#0a1a0a", bg2: "#1a2e0a", accent: "#22c55e", shapes: "geometric" },
  Travel: { bg1: "#0a1a15", bg2: "#0e281e", accent: "#10b981", shapes: "organic" },
  Cinematic: { bg1: "#1a2332", bg2: "#2d1f0e", accent: "#d4a56b", shapes: "diagonal" },
  Motivational: { bg1: "#1a1520", bg2: "#2d2015", accent: "#f97316", shapes: "burst" },
  Slideshow: { bg1: "#111827", bg2: "#1f2937", accent: "#9ca3af", shapes: "geometric" },
  Duet: { bg1: "#0e1520", bg2: "#151e28", accent: "#3b82f6", shapes: "grid" },
  Reaction: { bg1: "#1a0a12", bg2: "#280e1e", accent: "#e879f9", shapes: "radial" },
  Podcast: { bg1: "#0a1520", bg2: "#1a2530", accent: "#38bdf8", shapes: "wave" },
  Vlog: { bg1: "#1a2015", bg2: "#2d2510", accent: "#f59e0b", shapes: "organic" },
  Product: { bg1: "#0e1520", bg2: "#151e28", accent: "#3b82f6", shapes: "radial" },
  Food: { bg1: "#1a1510", bg2: "#2d2015", accent: "#fb923c", shapes: "wave" },
  Fitness: { bg1: "#0a1a0e", bg2: "#0e2e15", accent: "#4ade80", shapes: "geometric" },
  Wedding: { bg1: "#1a1520", bg2: "#2e1a28", accent: "#e879f9", shapes: "organic" },
  Anime: { bg1: "#1a0a20", bg2: "#2e0a1a", accent: "#d946ef", shapes: "burst" },
};

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function drawScene(ctx: CanvasRenderingContext2D, w: number, h: number, cat: string, name: string) {
  const scene = CATEGORY_SCENES[cat] ?? { bg1: "#111827", bg2: "#1f2937", accent: "#6b7280", shapes: "geometric" };
  const seed = hashString(name);

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, scene.bg1);
  bg.addColorStop(1, scene.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Accent glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.4, w * 0.6);
  glow.addColorStop(0, scene.accent + "18");
  glow.addColorStop(0.6, scene.accent + "08");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const rng = (i: number) => ((seed * (i + 1) * 16807) % 2147483647) / 2147483647;

  switch (scene.shapes) {
    case "grid": {
      ctx.strokeStyle = scene.accent + "20";
      ctx.lineWidth = 0.8;
      const cols = 6 + Math.floor(rng(0) * 4);
      const rows = 4 + Math.floor(rng(1) * 3);
      for (let c = 1; c < cols; c++) {
        const x = (w / cols) * c;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const y = (h / rows) * r;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      // Highlight cells
      for (let i = 0; i < 3; i++) {
        const cx = Math.floor(rng(2 + i * 2) * cols);
        const cy = Math.floor(rng(3 + i * 2) * rows);
        ctx.fillStyle = scene.accent + "15";
        ctx.fillRect((w / cols) * cx, (h / rows) * cy, w / cols, h / rows);
      }
      break;
    }
    case "wave": {
      const amp = h * (0.08 + rng(0) * 0.06);
      const freq = 2 + rng(1) * 3;
      ctx.strokeStyle = scene.accent + "30";
      ctx.lineWidth = 1.5;
      for (let wave = 0; wave < 3; wave++) {
        const yOff = h * (0.3 + wave * 0.2);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const y = yOff + Math.sin((x / w) * Math.PI * freq + wave * 1.2) * amp;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.globalAlpha = 0.5 - wave * 0.12;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "burst": {
      const cx = w * (0.4 + rng(0) * 0.2);
      const cy = h * (0.3 + rng(1) * 0.2);
      const rays = 8 + Math.floor(rng(2) * 8);
      ctx.strokeStyle = scene.accent + "25";
      ctx.lineWidth = 1;
      for (let i = 0; i < rays; i++) {
        const angle = (Math.PI * 2 / rays) * i;
        const len = w * (0.3 + rng(3 + i) * 0.3);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
        ctx.stroke();
      }
      // Center glow
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.15);
      g.addColorStop(0, scene.accent + "30");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "diagonal": {
      const spacing = 12 + Math.floor(rng(0) * 8);
      ctx.strokeStyle = scene.accent + "18";
      ctx.lineWidth = 0.8;
      for (let d = -h; d < w + h; d += spacing) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d - h, h);
        ctx.stroke();
      }
      break;
    }
    case "organic": {
      // Abstract blob shapes
      for (let i = 0; i < 3; i++) {
        const cx = w * (0.2 + rng(0 + i) * 0.6);
        const cy = h * (0.2 + rng(1 + i) * 0.6);
        const rx = w * (0.15 + rng(2 + i) * 0.15);
        const ry = h * (0.15 + rng(3 + i) * 0.15);
        ctx.fillStyle = scene.accent + "10";
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rng(4 + i) * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "pulse": {
      const cx = w * 0.5;
      const cy = h * 0.45;
      for (let i = 4; i >= 0; i--) {
        const r = w * (0.06 + i * 0.08);
        ctx.strokeStyle = scene.accent + (20 + i * 8).toString(16).padStart(2, "0");
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "radial": {
      const cx = w * (0.3 + rng(0) * 0.4);
      const cy = h * (0.3 + rng(1) * 0.4);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.5);
      g.addColorStop(0, scene.accent + "20");
      g.addColorStop(0.5, scene.accent + "08");
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Scatter dots
      for (let i = 0; i < 12; i++) {
        const dx = w * rng(5 + i);
        const dy = h * rng(6 + i);
        ctx.fillStyle = scene.accent + (30 + Math.floor(rng(7 + i) * 30)).toString(16).padStart(2, "0");
        ctx.beginPath();
        ctx.arc(dx, dy, 1 + rng(8 + i) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "geometric": {
      for (let i = 0; i < 4; i++) {
        const x = w * rng(10 + i);
        const y = h * rng(11 + i);
        const s = Math.min(w, h) * (0.1 + rng(12 + i) * 0.15);
        ctx.strokeStyle = scene.accent + "15";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.rect(x - s / 2, y - s / 2, s, s);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();

  // Vignette
  const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75);
  vig.addColorStop(0, "transparent");
  vig.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Aspect ratio indicator line
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.roundRect(w - 28, 4, 24, 11, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff";
  ctx.font = `bold ${Math.max(7, h * 0.05)}px sans-serif`;
  ctx.textAlign = "right";
  const ratio = w > h ? "16:9" : w < h ? "9:16" : "1:1";
  ctx.fillText(ratio, w - 6, 13);
  ctx.textAlign = "start";

  // Title text
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = "#fff";
  ctx.font = `bold ${Math.max(9, h * 0.06)}px sans-serif`;
  // Truncate name to fit
  const maxW = w * 0.85;
  let displayName = name;
  while (ctx.measureText(displayName).width > maxW && displayName.length > 3) displayName = displayName.slice(0, -1);
  if (displayName !== name) displayName += "…";
  ctx.fillText(displayName, w * 0.05, h - h * 0.08);
  ctx.globalAlpha = 1;
}

export function TemplateCardThumb({
  name,
  category,
  width = 200,
  height = 192,
  className = "",
}: {
  name: string;
  category: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = 2;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    drawScene(ctx, width, height, category, name);
  }, [name, category, width, height]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width, height, display: "block" }}
      aria-label={`${name} ${category} template preview`}
    />
  );
}
