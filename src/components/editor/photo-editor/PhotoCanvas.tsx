/**
 * Vorzeliqzy Photo Canvas — Real-time preview renderer.
 *
 * Renders the source image through the full editing pipeline:
 *   Source → Crop → Transform → Adjustments → Filters → Retouch → Mask → Layers → Text → Background → Final
 *
 * Uses Canvas 2D for the preview. Export uses the same pipeline at full resolution.
 */

import { useRef, useEffect, useCallback } from "react";
import { usePhotoEditor, type PhotoProjectState, type Adjustments, type FilterState } from "./PhotoEditorContext";

/* ════════════════════════════════════════════════════════════════
   Filter CSS string builder
   ════════════════════════════════════════════════════════════════ */

function buildFilterString(adj: Adjustments, filter: FilterState): string {
  const parts: string[] = [];
  // Basic adjustments → CSS filter equivalents
  const brightness = 1 + adj.brightness / 100;
  const contrast = 1 + adj.contrast / 100;
  const saturate = 1 + adj.saturation / 100;
  const blur = Math.max(0, adj.fade * 0.05); // slight blur for fade
  const sharpen = adj.sharpen > 0 ? `contrast(${1 + adj.sharpen / 200})` : "";
  const exposure = 1 + adj.exposure / 100;

  parts.push(`brightness(${brightness * exposure})`);
  parts.push(`contrast(${contrast})`);
  parts.push(`saturate(${saturate})`);
  if (blur > 0) parts.push(`blur(${blur}px)`);

  // Filter presets
  if (filter.name && filter.intensity > 0) {
    const intensity = filter.intensity / 100;
    const f = getFilterCSS(filter.name);
    if (f) {
      // Blend filter with intensity by appending filter values
      parts.push(f(intensity));
    }
  }

  return parts.join(" ");
}

function getFilterCSS(name: string): ((intensity: number) => string) | null {
  const filters: Record<string, (i: number) => string> = {
    "Blockbuster": (i) => `sepia(${0.3 * i}) saturate(${1.4 * i}) contrast(${1.1 * i})`,
    "Indie Film": (i) => `sepia(${0.4 * i}) saturate(${0.9 * i}) contrast(${1.15 * i})`,
    "Hollywood": (i) => `sepia(${0.25 * i}) saturate(${1.3 * i}) brightness(${1.05 * i})`,
    "Dramatic": (i) => `contrast(${1.3 * i}) saturate(${0.8 * i}) brightness(${0.95 * i})`,
    "Soft Skin": (i) => `saturate(${0.85 * i}) brightness(${1.05 * i}) contrast(${0.95 * i})`,
    "Studio Pro": (i) => `contrast(${1.1 * i}) brightness(${1.02 * i})`,
    "Glamour": (i) => `saturate(${1.2 * i}) brightness(${1.05 * i}) hue-rotate(${5 * i}deg)`,
    "Vivid Nature": (i) => `saturate(${1.5 * i}) contrast(${1.1 * i})`,
    "Golden Meadow": (i) => `sepia(${0.2 * i}) saturate(${1.3 * i}) hue-rotate(${10 * i}deg)`,
    "Blue Hour": (i) => `saturate(${0.9 * i}) hue-rotate(${-15 * i}deg) brightness(${0.9 * i})`,
    "Warm Plate": (i) => `sepia(${0.3 * i}) saturate(${1.2 * i}) brightness(${1.05 * i})`,
    "Fresh": (i) => `saturate(${1.4 * i}) hue-rotate(${5 * i}deg)`,
    "60s": (i) => `sepia(${0.5 * i}) contrast(${1.1 * i})`,
    "70s": (i) => `sepia(${0.6 * i}) saturate(${0.9 * i})`,
    "80s": (i) => `saturate(${1.3 * i}) hue-rotate(${320 * i}deg)`,
    "Kodak Gold": (i) => `sepia(${0.35 * i}) saturate(${1.2 * i}) brightness(${1.05 * i})`,
    "Fuji Velvia": (i) => `saturate(${1.6 * i}) contrast(${1.1 * i})`,
    "Portra": (i) => `sepia(${0.15 * i}) saturate(${0.9 * i}) brightness(${1.08 * i})`,
    "Classic B&W": (i) => `grayscale(${i}) contrast(${1.1 * i})`,
    "High Contrast": (i) => `grayscale(${i}) contrast(${1.4 * i})`,
    "Soft B&W": (i) => `grayscale(${i}) brightness(${1.05 * i}) contrast(${0.95 * i})`,
    "Moonlight": (i) => `saturate(${0.6 * i}) hue-rotate(${200 * i}deg) brightness(${0.8 * i})`,
    "Neon Night": (i) => `saturate(${1.5 * i}) hue-rotate(${280 * i}deg) brightness(${0.85 * i})`,
    "Wanderlust": (i) => `saturate(${1.3 * i}) hue-rotate(${10 * i}deg)`,
    "Postcard": (i) => `saturate(${1.2 * i}) brightness(${1.08 * i})`,
    "Lomo": (i) => `sepia(${0.3 * i}) saturate(${1.4 * i}) contrast(${1.2 * i})`,
    "Polaroid": (i) => `sepia(${0.2 * i}) saturate(${0.8 * i}) brightness(${1.1 * i})`,
    "Cross Process": (i) => `hue-rotate(${40 * i}deg) saturate(${1.3 * i}) contrast(${1.1 * i})`,
  };
  return filters[name] ?? null;
}

/* ════════════════════════════════════════════════════════════════
   Canvas Renderer
   ════════════════════════════════════════════════════════════════ */

function renderToCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  state: PhotoProjectState,
  canvasW: number,
  canvasH: number,
) {
  const { crop, transform, adjustments, filter, mask, background, textLayers, stickerLayers } = state;

  ctx.clearRect(0, 0, canvasW, canvasH);

  // ── Background ──
  if (background.type === "solid") {
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else if (background.type === "gradient") {
    const angle = (background.gradientAngle * Math.PI) / 180;
    const cx = canvasW / 2, cy = canvasH / 2;
    const len = Math.max(canvasW, canvasH);
    const grad = ctx.createLinearGradient(
      cx - Math.cos(angle) * len / 2, cy - Math.sin(angle) * len / 2,
      cx + Math.cos(angle) * len / 2, cy + Math.sin(angle) * len / 2,
    );
    grad.addColorStop(0, background.gradientStart);
    grad.addColorStop(1, background.gradientEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // ── Image dimensions (crop region) ──
  const sx = crop.x * img.naturalWidth;
  const sy = crop.y * img.naturalHeight;
  const sw = crop.width * img.naturalWidth;
  const sh = crop.height * img.naturalHeight;

  // Destination: fill canvas maintaining aspect ratio
  const imgAspect = sw / sh;
  const canvasAspect = canvasW / canvasH;
  let dw: number, dh: number, dx: number, dy: number;

  if (imgAspect > canvasAspect) {
    dh = canvasH;
    dw = dh * imgAspect;
    dx = (canvasW - dw) / 2;
    dy = 0;
  } else {
    dw = canvasW;
    dh = dw / imgAspect;
    dx = 0;
    dy = (canvasH - dh) / 2;
  }

  // ── Apply CSS filters for adjustments + filter presets ──
  ctx.save();
  const filterStr = buildFilterString(adjustments, filter);
  if (filterStr) ctx.filter = filterStr;

  // ── Transform ──
  ctx.translate(canvasW / 2, canvasH / 2);
  ctx.rotate((transform.rotate * Math.PI) / 180);
  if (transform.flipH) ctx.scale(-1, 1);
  if (transform.flipV) ctx.scale(1, -1);

  // ── Crop rotation ──
  if (crop.rotation !== 0) {
    ctx.rotate((crop.rotation * Math.PI) / 180);
  }

  // ── Draw image ──
  ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);

  // ── Vignette ──
  if (adjustments.vignette > 0) {
    const vigGrad = ctx.createRadialGradient(0, 0, canvasW * 0.3, 0, 0, canvasW * 0.8);
    vigGrad.addColorStop(0, `rgba(0,0,0,0)`);
    vigGrad.addColorStop(1, `rgba(0,0,0,${adjustments.vignette / 100})`);
    ctx.fillStyle = vigGrad;
    ctx.fillRect(-dw / 2, -dh / 2, dw, dh);
  }

  ctx.restore();

  // ── Mask ──
  if (mask.enabled && mask.type !== "none") {
    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    if (mask.type === "circle") {
      const rx = mask.width * canvasW / 2;
      const ry = mask.height * canvasH / 2;
      ctx.beginPath();
      ctx.ellipse(mask.x * canvasW, mask.y * canvasH, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mask.type === "rect") {
      ctx.fillRect(
        (mask.x - mask.width / 2) * canvasW,
        (mask.y - mask.height / 2) * canvasH,
        mask.width * canvasW,
        mask.height * canvasH,
      );
    }
    if (mask.invert) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.globalCompositeOperation = "destination-in";
      // Re-draw the mask to invert
      ctx.beginPath();
      if (mask.type === "circle") {
        const rx = mask.width * canvasW / 2;
        const ry = mask.height * canvasH / 2;
        ctx.ellipse(mask.x * canvasW, mask.y * canvasH, rx, ry, 0, 0, Math.PI * 2);
      } else {
        ctx.rect(
          (mask.x - mask.width / 2) * canvasW,
          (mask.y - mask.height / 2) * canvasH,
          mask.width * canvasW,
          mask.height * canvasH,
        );
      }
      ctx.fill();
    }
    ctx.restore();
  }

  // ── Sticker layers ──
  for (const sticker of stickerLayers) {
    ctx.save();
    ctx.translate(sticker.x * canvasW, sticker.y * canvasH);
    ctx.rotate((sticker.rotation * Math.PI) / 180);
    ctx.globalAlpha = sticker.opacity;

    if (sticker.type === "sticker" && sticker.emoji) {
      const fontSize = Math.min(sticker.width * canvasW, sticker.height * canvasH);
      ctx.font = `${fontSize}px serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sticker.emoji, 0, 0);
    } else if (sticker.type === "shape") {
      const w = sticker.width * canvasW;
      const h = sticker.height * canvasH;
      ctx.fillStyle = sticker.color;
      ctx.strokeStyle = sticker.strokeColor;
      ctx.lineWidth = sticker.strokeWidth;

      switch (sticker.shape) {
        case "circle":
          ctx.beginPath();
          ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          if (sticker.strokeWidth > 0) ctx.stroke();
          break;
        case "rect":
          ctx.fillRect(-w / 2, -h / 2, w, h);
          if (sticker.strokeWidth > 0) ctx.strokeRect(-w / 2, -h / 2, w, h);
          break;
        case "triangle":
          ctx.beginPath();
          ctx.moveTo(0, -h / 2);
          ctx.lineTo(w / 2, h / 2);
          ctx.lineTo(-w / 2, h / 2);
          ctx.closePath();
          ctx.fill();
          if (sticker.strokeWidth > 0) ctx.stroke();
          break;
        case "star": {
          const spikes = 5;
          const outerR = Math.min(w, h) / 2;
          const innerR = outerR * 0.4;
          ctx.beginPath();
          for (let i = 0; i < spikes * 2; i++) {
            const r = i % 2 === 0 ? outerR : innerR;
            const angle = (i * Math.PI) / spikes - Math.PI / 2;
            const method = i === 0 ? "moveTo" : "lineTo";
            ctx[method](Math.cos(angle) * r, Math.sin(angle) * r);
          }
          ctx.closePath();
          ctx.fill();
          if (sticker.strokeWidth > 0) ctx.stroke();
          break;
        }
        case "heart": {
          const s = Math.min(w, h) / 2;
          ctx.beginPath();
          ctx.moveTo(0, s * 0.3);
          ctx.bezierCurveTo(-s, -s * 0.5, -s * 0.5, -s, 0, -s * 0.4);
          ctx.bezierCurveTo(s * 0.5, -s, s, -s * 0.5, 0, s * 0.3);
          ctx.fill();
          if (sticker.strokeWidth > 0) ctx.stroke();
          break;
        }
      }
    }
    ctx.restore();
  }

  // ── Text layers ──
  for (const tl of textLayers) {
    ctx.save();
    ctx.translate(tl.x * canvasW, tl.y * canvasH);
    ctx.rotate((tl.rotation * Math.PI) / 180);
    ctx.globalAlpha = tl.opacity;

    const fontSize = tl.fontSize * Math.min(canvasW, canvasH) / 100;
    const fontStyle = `${tl.italic ? "italic " : ""}${tl.bold ? "bold " : ""}`;
    ctx.font = `${fontStyle}${fontSize}px ${tl.fontFamily}`;
    ctx.textAlign = tl.alignment;
    ctx.textBaseline = "top";

    // Background
    if (tl.backgroundColor && tl.backgroundColor !== "transparent") {
      const metrics = ctx.measureText(tl.text);
      const bgW = metrics.width + tl.backgroundPadding * 2;
      const bgH = fontSize + tl.backgroundPadding * 2;
      ctx.fillStyle = tl.backgroundColor;
      ctx.fillRect(-tl.backgroundPadding, -tl.backgroundPadding, bgW, bgH);
    }

    // Shadow
    if (tl.shadowBlur > 0) {
      ctx.shadowColor = tl.shadowColor;
      ctx.shadowBlur = tl.shadowBlur;
      ctx.shadowOffsetX = tl.shadowOffsetX;
      ctx.shadowOffsetY = tl.shadowOffsetY;
    }

    // Stroke
    if (tl.strokeWidth > 0) {
      ctx.strokeStyle = tl.strokeColor;
      ctx.lineWidth = tl.strokeWidth * 2;
      ctx.lineJoin = "round";
      ctx.strokeText(tl.text, 0, 0);
    }

    // Fill
    ctx.shadowColor = "transparent";
    ctx.fillStyle = tl.color;
    ctx.fillText(tl.text, 0, 0);

    // Underline
    if (tl.underline) {
      const metrics = ctx.measureText(tl.text);
      ctx.beginPath();
      ctx.moveTo(0, fontSize + 2);
      ctx.lineTo(metrics.width, fontSize + 2);
      ctx.strokeStyle = tl.color;
      ctx.lineWidth = Math.max(1, fontSize / 20);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/* ════════════════════════════════════════════════════════════════
   Export to full-resolution
   ════════════════════════════════════════════════════════════════ */

export function exportPhoto(img: HTMLImageElement, state: PhotoProjectState): Promise<Blob | null> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = state.exportWidth;
    canvas.height = state.exportHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) { resolve(null); return; }
    renderToCanvas(ctx, img, state, canvas.width, canvas.height);
    const mimeType = state.exportFormat === "png" ? "image/png" : state.exportFormat === "webp" ? "image/webp" : "image/jpeg";
    canvas.toBlob((blob) => resolve(blob), mimeType, state.exportQuality / 100);
  });
}

/* ════════════════════════════════════════════════════════════════
   React Component
   ════════════════════════════════════════════════════════════════ */

interface PhotoCanvasProps {
  className?: string;
}

export function PhotoCanvas({ className }: PhotoCanvasProps) {
  const { state } = usePhotoEditor();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number>(0);

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderToCanvas(ctx, img, state, canvas.width, canvas.height);
  }, [state]);

  // Load source image
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = state.sourceUrl;
    img.onload = () => {
      imgRef.current = img;
      render();
    };
  }, [state.sourceUrl]);

  // Re-render on state change
  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, [render]);

  // Resize observer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const observer = new ResizeObserver(() => {
      const rect = parent.getBoundingClientRect();
      canvas.width = rect.width * (window.devicePixelRatio || 1);
      canvas.height = rect.height * (window.devicePixelRatio || 1);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      render();
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [render]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: "100%", height: "100%", objectFit: "contain" }}
    />
  );
}
