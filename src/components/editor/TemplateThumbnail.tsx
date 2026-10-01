import { useRef, useEffect, useMemo } from "react";
import type { TemplateDefinition } from "./template-registry";

/**
 * TemplateThumbnail — generates a real visual preview of a template.
 *
 * Instead of a plain CSS gradient, this renders a canvas composition showing:
 * - A scenic/abstract background matching the template's theme
 * - Mini clip rectangles representing the timeline structure
 * - Text overlay preview
 * - Effect indicators
 * - Film-strip bottom bar
 * - Aspect ratio indicator
 */

interface ThemeDef {
  bg1: string;
  bg2: string;
  accent: string;
  accentDim: string;
  scene: "landscape" | "city" | "night" | "neon" | "nature" | "warm" | "minimal" | "commercial";
}

const THEMES: Record<string, ThemeDef> = {
  tpl_cinematic_travel: { bg1: "#1a2332", bg2: "#2d1f0e", accent: "#d4a56b", accentDim: "#8b6e47", scene: "landscape" },
  tpl_quick_cuts: { bg1: "#1a0a1e", bg2: "#0e1628", accent: "#e84393", accentDim: "#9b3070", scene: "neon" },
  tpl_gaming_montage: { bg1: "#0a0a1a", bg2: "#1a0a2e", accent: "#a855f7", accentDim: "#7c3aed", scene: "neon" },
  tpl_vlog_intro: { bg1: "#1a2015", bg2: "#2d2510", accent: "#f59e0b", accentDim: "#b07208", scene: "warm" },
  tpl_tiktok_trend: { bg1: "#1a0a12", bg2: "#0e1028", accent: "#f43f5e", accentDim: "#b91c3a", scene: "neon" },
  tpl_travel_montage: { bg1: "#0a1a15", bg2: "#0e281e", accent: "#10b981", accentDim: "#0a8a62", scene: "nature" },
  tpl_product_showcase: { bg1: "#0e1520", bg2: "#151e28", accent: "#3b82f6", accentDim: "#2563eb", scene: "commercial" },
  tpl_music_flow: { bg1: "#1a0a20", bg2: "#200a1a", accent: "#d946ef", accentDim: "#a21caf", scene: "neon" },
  tpl_minimal_slides: { bg1: "#111827", bg2: "#1f2937", accent: "#9ca3af", accentDim: "#6b7280", scene: "minimal" },
};

function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: ThemeDef,
  template: TemplateDefinition,
) {
  const { bg1, bg2, accent, accentDim, scene } = theme;

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, bg1);
  bgGrad.addColorStop(1, bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Scene-specific visual elements
  switch (scene) {
    case "landscape": {
      // Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      skyGrad.addColorStop(0, "#1e3a5f");
      skyGrad.addColorStop(0.5, "#2d4a7a");
      skyGrad.addColorStop(1, "#8b6e47");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h * 0.55);
      // Sun/golden glow
      const sunGrad = ctx.createRadialGradient(w * 0.7, h * 0.35, 0, w * 0.7, h * 0.35, w * 0.3);
      sunGrad.addColorStop(0, "rgba(212, 165, 107, 0.6)");
      sunGrad.addColorStop(0.5, "rgba(212, 165, 107, 0.15)");
      sunGrad.addColorStop(1, "transparent");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);
      // Mountains
      ctx.fillStyle = "#2d3a28";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.55);
      ctx.lineTo(w * 0.15, h * 0.3);
      ctx.lineTo(w * 0.35, h * 0.45);
      ctx.lineTo(w * 0.55, h * 0.25);
      ctx.lineTo(w * 0.75, h * 0.4);
      ctx.lineTo(w, h * 0.35);
      ctx.lineTo(w, h * 0.55);
      ctx.closePath();
      ctx.fill();
      // Ground
      ctx.fillStyle = "#1a2518";
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
      break;
    }
    case "city": {
      // Buildings silhouette
      ctx.fillStyle = "#0d1117";
      for (let i = 0; i < 8; i++) {
        const bx = w * (i / 8);
        const bw = w / 8 - 2;
        const bh = h * (0.3 + Math.random() * 0.35);
        ctx.fillRect(bx, h - bh, bw, bh);
        // Windows
        ctx.fillStyle = `rgba(255, 200, 80, ${0.2 + Math.random() * 0.5})`;
        for (let wy = h - bh + 4; wy < h - 4; wy += 6) {
          for (let wx = bx + 2; wx < bx + bw - 2; wx += 5) {
            if (Math.random() > 0.4) ctx.fillRect(wx, wy, 3, 3);
          }
        }
        ctx.fillStyle = "#0d1117";
      }
      break;
    }
    case "night": {
      // Stars
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + Math.random() * 0.7})`;
        ctx.fillRect(Math.random() * w, Math.random() * h * 0.7, 1.5, 1.5);
      }
      // Moon glow
      const moonGrad = ctx.createRadialGradient(w * 0.8, h * 0.2, 0, w * 0.8, h * 0.2, w * 0.25);
      moonGrad.addColorStop(0, "rgba(200, 220, 255, 0.3)");
      moonGrad.addColorStop(1, "transparent");
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, w, h);
      // Moon
      ctx.fillStyle = "rgba(220, 230, 255, 0.7)";
      ctx.beginPath();
      ctx.arc(w * 0.8, h * 0.2, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "neon": {
      // Neon glow spots
      const colors = [accent, "#06b6d4", "#f43f5e", "#a855f7"];
      for (let i = 0; i < 4; i++) {
        const cx = w * (0.2 + (i % 2) * 0.6);
        const cy = h * (0.2 + Math.floor(i / 2) * 0.5);
        const neonGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.35);
        neonGrad.addColorStop(0, `${colors[i]!}44`);
        neonGrad.addColorStop(1, "transparent");
        ctx.fillStyle = neonGrad;
        ctx.fillRect(0, 0, w, h);
      }
      // Grid lines (cyberpunk feel)
      ctx.strokeStyle = `${accent}22`;
      ctx.lineWidth = 0.5;
      for (let y = 0; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      break;
    }
    case "nature": {
      // Sky gradient
      const natSky = ctx.createLinearGradient(0, 0, 0, h * 0.5);
      natSky.addColorStop(0, "#1a3a2a");
      natSky.addColorStop(1, "#2d5a3f");
      ctx.fillStyle = natSky;
      ctx.fillRect(0, 0, w, h * 0.5);
      // Trees
      ctx.fillStyle = "#0f2a1a";
      for (let i = 0; i < 6; i++) {
        const tx = w * (i / 6 + 0.08);
        ctx.beginPath();
        ctx.moveTo(tx, h * 0.5);
        ctx.lineTo(tx + 10, h * 0.2);
        ctx.lineTo(tx + 20, h * 0.5);
        ctx.fill();
      }
      // Water
      ctx.fillStyle = "#0a3d5c";
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
      const waterGrad = ctx.createLinearGradient(0, h * 0.55, 0, h);
      waterGrad.addColorStop(0, "rgba(100, 200, 180, 0.15)");
      waterGrad.addColorStop(1, "transparent");
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
      break;
    }
    case "warm": {
      // Warm gradient atmosphere
      const warmGrad = ctx.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.4, w * 0.6);
      warmGrad.addColorStop(0, "rgba(245, 158, 11, 0.25)");
      warmGrad.addColorStop(0.5, "rgba(245, 100, 11, 0.08)");
      warmGrad.addColorStop(1, "transparent");
      ctx.fillStyle = warmGrad;
      ctx.fillRect(0, 0, w, h);
      // Silhouette shapes
      ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
      ctx.beginPath();
      ctx.ellipse(w * 0.3, h * 0.7, w * 0.15, h * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.7, h * 0.65, w * 0.2, h * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "minimal": {
      // Clean minimal — just subtle geometry
      ctx.strokeStyle = `${accent}25`;
      ctx.lineWidth = 1;
      // Concentric rectangles
      for (let i = 0; i < 4; i++) {
        const pad = 8 + i * 8;
        ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
      }
      // Center cross
      ctx.strokeStyle = `${accent}15`;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.2);
      ctx.lineTo(w * 0.5, h * 0.8);
      ctx.moveTo(w * 0.2, h * 0.5);
      ctx.lineTo(w * 0.8, h * 0.5);
      ctx.stroke();
      break;
    }
    case "commercial": {
      // Clean product showcase background
      const prodGrad = ctx.createLinearGradient(0, 0, 0, h);
      prodGrad.addColorStop(0, "#151e28");
      prodGrad.addColorStop(0.5, "#1e2a3a");
      prodGrad.addColorStop(1, "#0e1520");
      ctx.fillStyle = prodGrad;
      ctx.fillRect(0, 0, w, h);
      // Spotlight effect
      const spotGrad = ctx.createRadialGradient(w * 0.5, h * 0.3, 0, w * 0.5, h * 0.3, w * 0.4);
      spotGrad.addColorStop(0, `${accent}20`);
      spotGrad.addColorStop(1, "transparent");
      ctx.fillStyle = spotGrad;
      ctx.fillRect(0, 0, w, h);
      // Product placeholder box
      ctx.fillStyle = `${accent}15`;
      ctx.strokeStyle = `${accent}30`;
      ctx.lineWidth = 1;
      const boxW = w * 0.4;
      const boxH = h * 0.35;
      ctx.fillRect(w / 2 - boxW / 2, h * 0.2, boxW, boxH);
      ctx.strokeRect(w / 2 - boxW / 2, h * 0.2, boxW, boxH);
      break;
    }
  }

  // Draw mini clip timeline at the bottom (visual representation)
  const clipCount = template.mediaSlotCount || template.clipCount;
  const timelineY = h * 0.72;
  const timelineH = h * 0.08;
  const totalDur = template.totalDuration || 1;
  const barW = w * 0.92;
  const barX = w * 0.04;

  ctx.globalAlpha = 0.6;
  let xPos = barX;
  const colors = [accent, accentDim, `${accent}aa`, accentDim];
  for (let i = 0; i < Math.min(clipCount, 8); i++) {
    const clipDuration = template.timelineClips[i]?.duration ?? (totalDur / clipCount);
    const cw = Math.max(3, (clipDuration / totalDur) * barW);
    const ci = i % colors.length;
    ctx.fillStyle = colors[ci]!;
    ctx.beginPath();
    ctx.roundRect(xPos, timelineY, cw - 1, timelineH, 2);
    ctx.fill();
    xPos += cw;
  }
  ctx.globalAlpha = 1;

  // Draw mini clip timeline second row (audio)
  if (template.timelineClips.some((tc) => tc.kind === "audio")) {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = accentDim;
    ctx.beginPath();
    ctx.roundRect(barX, timelineY + timelineH + 3, barW, timelineH * 0.6, 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Effect sparkle indicators
  const effectsCount = template.timelineClips.filter(
    (tc) => (tc.effects && tc.effects.length > 0) || tc.filter,
  ).length;
  if (effectsCount > 0) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = accent;
    ctx.font = `bold ${Math.max(6, h * 0.07)}px sans-serif`;
    ctx.fillText(`✦ ${effectsCount}`, w * 0.04, h * 0.15);
    ctx.globalAlpha = 1;
  }

  // Transition indicators (small triangles between clips)
  const transitionsCount = template.timelineClips.filter((tc) => tc.transitionIn).length;
  if (transitionsCount > 0) {
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.max(5, h * 0.06)}px sans-serif`;
    ctx.fillText(`⟩ ${transitionsCount}`, w * 0.04, h * 0.25);
    ctx.globalAlpha = 1;
  }
}

function renderTemplateToCanvas(
  canvas: HTMLCanvasElement,
  template: TemplateDefinition,
  width: number,
  height: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = width * 2; // 2x for retina
  canvas.height = height * 2;
  ctx.scale(2, 2);

  const theme = THEMES[template.id] ?? {
    bg1: "#111827",
    bg2: "#1f2937",
    accent: "#6b7280",
    accentDim: "#4b5563",
    scene: "minimal" as const,
  };

  drawScene(ctx, width, height, theme, template);

  // Add a subtle vignette
  const vigGrad = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.25,
    width / 2,
    height / 2,
    width * 0.7,
  );
  vigGrad.addColorStop(0, "transparent");
  vigGrad.addColorStop(1, "rgba(0, 0, 0, 0.4)");
  ctx.fillStyle = vigGrad;
  ctx.fillRect(0, 0, width, height);

  // Aspect ratio badge
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.roundRect(width - 30, 3, 27, 12, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff";
  ctx.font = `bold ${Math.max(6, height * 0.08)}px sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(template.aspectRatio, width - 5, 12);
  ctx.textAlign = "start";
}

export function TemplateThumbnail({
  template,
  width = 200,
  height = 120,
  className = "",
}: {
  template: TemplateDefinition;
  width?: number;
  height?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderTemplateToCanvas(canvas, template, width, height);
  }, [template, width, height]);

  // Generate stable key for React reconciliation
  const key = useMemo(() => `${template.id}-${width}-${height}`, [template.id, width, height]);

  return (
    <canvas
      key={key}
      ref={canvasRef}
      className={className}
      style={{ width, height, display: "block" }}
    />
  );
}
