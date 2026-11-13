/**
 * Scene render — real WebM export for the VZ Animation studio.
 *
 * Draws the scene's shot images into a canvas at the project frame rate and
 * records that canvas with MediaRecorder, so "Render scene" produces an actual
 * playable video file of the frames the studio can show today. It does not
 * bake character rigs, VFX nodes or audio yet — callers must say so; nothing
 * here pretends to render what it cannot draw.
 */

export interface RenderShot {
  name: string;
  /** Seconds this shot occupies in the scene. */
  duration: number;
  /** Stage image data URL, or null when the shot has no resolvable image. */
  image: string | null;
}

export interface RenderRequest {
  shots: RenderShot[];
  fps: number;
  width: number;
  height: number;
  /** 0–1, called on every drawn frame. */
  onProgress?: (progress: number) => void;
  /** Aborts between frames when it returns true. */
  shouldCancel?: () => boolean;
}

export interface RenderResult {
  blob: Blob;
  mimeType: string;
  frames: number;
  duration: number;
  width: number;
  height: number;
  /** Shots that had no image and were drawn as a labelled slate. */
  missing: string[];
}

/** Best WebM codec this browser can actually record, or null when none can. */
export function supportedVideoMime(): string | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined") return null;
  if (typeof HTMLCanvasElement.prototype.captureStream !== "function") return null;
  const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      /* isTypeSupported can throw on exotic browsers */
    }
  }
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 8000);
    const done = (value: HTMLImageElement | null) => {
      window.clearTimeout(timer);
      resolve(value);
    };
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
    if (img.complete && img.naturalWidth > 0) done(img);
  });
}

const timecode = (seconds: number, fps: number) => {
  const safe = Math.max(0, seconds);
  const whole = Math.floor(safe);
  const frames = Math.max(0, Math.min(fps - 1, Math.round((safe - whole) * fps)));
  return [Math.floor(whole / 60), whole % 60, frames].map((n) => String(n).padStart(2, "0")).join(":");
};

/** Which shot is on screen at `time` seconds into the scene. */
export function shotAtTime(shots: RenderShot[], time: number): { shot: RenderShot; start: number } | null {
  let cursor = 0;
  for (const shot of shots) {
    const duration = Math.max(0.05, shot.duration);
    if (time < cursor + duration) return { shot, start: cursor };
    cursor += duration;
  }
  const last = shots[shots.length - 1];
  return last ? { shot: last, start: Math.max(0, cursor - Math.max(0.05, last.duration)) } : null;
}

function drawLetterboxed(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
): void {
  const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
}

function drawSlate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  shot: RenderShot,
  fps: number,
): void {
  ctx.fillStyle = "#0b0616";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(167,139,250,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(width * 0.06, height * 0.08, width * 0.88, height * 0.84);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = `600 ${Math.round(height * 0.05)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(shot.name || "Shot", width / 2, height / 2);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = `${Math.round(height * 0.03)}px system-ui, sans-serif`;
  ctx.fillText("no stage image for this shot", width / 2, height / 2 + height * 0.07);
  ctx.fillText(`${shot.duration.toFixed(2)}s · ${fps} fps`, width / 2, height / 2 + height * 0.12);
  ctx.textAlign = "start";
}

/**
 * Render the scene to a WebM blob. Frames are drawn in real time because
 * MediaRecorder timestamps by wall clock; a 4 s scene takes about 4 s.
 */
export async function renderSceneToWebm(request: RenderRequest): Promise<RenderResult> {
  const mimeType = supportedVideoMime();
  if (!mimeType) throw new Error("This browser cannot record video (MediaRecorder/captureStream unavailable)");
  const shots = request.shots.filter((s) => s.duration > 0);
  if (shots.length === 0) throw new Error("This scene has no shots to render");

  const { width, height } = request;
  const fps = Math.max(1, Math.round(request.fps));
  const fpsTiming = Math.max(0.05, 1 / fps);

  /* Load every distinct image first so no frame blocks on decoding. */
  const sources = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    shots.map(async (shot) => {
      if (!shot.image || sources.has(shot.image)) return;
      sources.set(shot.image, await loadImage(shot.image));
    }),
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.style.cssText = "position:fixed;left:-10000px;top:0;opacity:0;pointer-events:none";
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.remove();
    throw new Error("This browser gave no 2D canvas context for rendering");
  }

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const total = shots.reduce((n, s) => n + Math.max(0.05, s.duration), 0);
  const missing = shots.filter((s) => !sources.get(s.image ?? "")).map((s) => s.name);
  let raf = 0;

  try {
    const stopped = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    const draw = (time: number) => {
      const at = shotAtTime(shots, Math.min(total - fpsTiming / 2, Math.max(0, time)));
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);
      if (!at) return;
      const img = at.shot.image ? sources.get(at.shot.image) : null;
      if (img) drawLetterboxed(ctx, img, width, height);
      else drawSlate(ctx, width, height, at.shot, fps);
      /* Burned-in timecode so a rendered file is identifiable. */
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, height - Math.round(height * 0.055), width, Math.round(height * 0.055));
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = `${Math.max(11, Math.round(height * 0.026))}px ui-monospace, monospace`;
      ctx.textAlign = "start";
      ctx.fillText(`${timecode(time, fps)}  ${at.shot.name}`, Math.round(width * 0.02), height - Math.round(height * 0.018));
    };

    draw(0);
    recorder.start(250);
    const startedAt = performance.now();

    await new Promise<void>((resolve) => {
      const tick = (now: number) => {
        const elapsed = (now - startedAt) / 1000;
        if (request.shouldCancel?.()) {
          recorder.stop();
          resolve();
          return;
        }
        if (elapsed >= total) {
          request.onProgress?.(1);
          recorder.stop();
          resolve();
          return;
        }
        draw(elapsed);
        request.onProgress?.(Math.min(1, elapsed / total));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });

    await stopped;
  } finally {
    if (raf) cancelAnimationFrame(raf);
    stream.getTracks().forEach((track) => track.stop());
    canvas.remove();
  }

  const blob = new Blob(chunks, { type: mimeType });
  if (blob.size === 0) throw new Error("Recording produced no video data");
  /* captureStream(fps) samples the canvas at this rate, so this is the frame
     budget of the file — not the number of rAF draw calls. */
  const frames = Math.max(1, Math.round(total * fps));
  return { blob, mimeType, frames, duration: total, width, height, missing };
}

/** Trigger a browser download for a rendered blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Filesystem-safe export name for a project + scene. */
export function exportFileName(projectName: string, sceneName: string): string {
  const clean = (value: string) =>
    value
      .replace(/[^\w\d-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "scene";
  return `${clean(projectName)}-${clean(sceneName)}.webm`;
}
