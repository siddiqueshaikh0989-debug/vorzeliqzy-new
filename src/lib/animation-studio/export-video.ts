/**
 * Scene render — real WebM export for the VZ Animation studio.
 *
 * Draws the scene's shot images into a canvas at the project frame rate and
 * records that canvas with MediaRecorder, so "Render scene" produces an actual
 * playable video file of the frames the studio can show today. Real audio cues
 * can be mixed in through `audio`; undecodable cues are skipped rather than
 * replaced with silence tones. It does not bake character rigs or VFX nodes —
 * callers must say so; nothing here pretends to render what it cannot draw.
 */

export interface RenderShot {
  name: string;
  /** Seconds this shot occupies in the scene. */
  duration: number;
  /** Stage image data URL, or null when the shot has no resolvable image. */
  image: string | null;
}

export interface RenderAudioCue {
  /** Data URL of the audio source. */
  data: string;
  /** Seconds from the start of the render to begin playback. */
  at: number;
  /** Seconds into the source to start from. */
  offset: number;
  /** Seconds of source to play. */
  playFor: number;
  /** 0–1.5 volume multiplier. */
  gain: number;
  fadeIn?: number | undefined;
  fadeOut?: number | undefined;
}

export interface RenderRequest {
  shots: RenderShot[];
  fps: number;
  width: number;
  height: number;
  /** Real cues to mix into the recording. */
  audio?: RenderAudioCue[] | undefined;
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
  /** Real audio cues mixed into the recording. */
  audioCues: number;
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

type AudioContextCtor = typeof AudioContext;

interface SceneAudioMix {
  track: MediaStreamTrack | null;
  /** Schedule every decoded cue, `delay` seconds from now. */
  start: (delay: number) => void;
  close: () => void;
  /** Cues that decoded and will play. */
  cues: number;
}

/**
 * Decode the requested cues and build a single audio track for the recorder.
 * A cue that fails to decode is dropped, never replaced with a tone.
 */
async function buildSceneAudio(cues: RenderAudioCue[]): Promise<SceneAudioMix | null> {
  if (cues.length === 0) return null;
  const ctor: AudioContextCtor | undefined =
    typeof AudioContext !== "undefined"
      ? AudioContext
      : ((window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext ?? undefined);
  if (!ctor) return null;
  let context: AudioContext;
  try {
    context = new ctor();
  } catch {
    return null;
  }
  try {
    await context.resume();
  } catch {
    /* suspended is fine; start() schedules from currentTime */
  }
  const destination = context.createMediaStreamDestination();
  const decoded: Array<{ buffer: AudioBuffer; at: number; offset: number; playFor: number; gain: number; fadeIn: number; fadeOut: number }> = [];
  for (const cue of cues) {
    try {
      const response = await fetch(cue.data);
      const bytes = await response.arrayBuffer();
      const buffer = await context.decodeAudioData(bytes);
      decoded.push({
        buffer,
        at: Math.max(0, cue.at),
        offset: Math.max(0, cue.offset),
        playFor: Math.max(0.02, cue.playFor),
        gain: Math.min(1.5, Math.max(0, cue.gain)),
        fadeIn: Math.max(0, cue.fadeIn ?? 0),
        fadeOut: Math.max(0, cue.fadeOut ?? 0),
      });
    } catch {
      /* undecodable or unreachable source: skip it */
    }
  }

  return {
    track: destination.stream.getAudioTracks()[0] ?? null,
    cues: decoded.length,
    start: (delay: number) => {
      const base = context.currentTime + delay;
      for (const item of decoded) {
        const offset = Math.min(item.offset, Math.max(0, item.buffer.duration - 0.02));
        const playFor = Math.min(item.playFor, Math.max(0.02, item.buffer.duration - offset));
        if (playFor < 0.02) continue;
        const source = context.createBufferSource();
        source.buffer = item.buffer;
        const gain = context.createGain();
        const level = item.gain;
        const startAt = base + item.at;
        const endAt = startAt + playFor;
        gain.gain.setValueAtTime(level, startAt);
        if (item.fadeIn > 0) {
          gain.gain.setValueAtTime(0, startAt);
          gain.gain.linearRampToValueAtTime(level, startAt + Math.min(item.fadeIn, playFor));
        }
        if (item.fadeOut > 0) {
          gain.gain.setValueAtTime(level, Math.max(startAt, endAt - Math.min(item.fadeOut, playFor)));
          gain.gain.linearRampToValueAtTime(0, endAt);
        }
        source.connect(gain).connect(destination);
        source.start(startAt, offset, playFor);
      }
    },
    close: () => {
      try {
        void context.close();
      } catch {
        /* already closed */
      }
    },
  };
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

  /* Real cue audio, mixed before the recorder opens so it starts on frame 1. */
  const audioMix = await buildSceneAudio(request.audio ?? []);
  const stream = canvas.captureStream(fps);
  if (audioMix?.track) stream.addTrack(audioMix.track);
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
    audioMix?.start(0.05);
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
    audioMix?.close();
    stream.getTracks().forEach((track) => track.stop());
    canvas.remove();
  }

  const blob = new Blob(chunks, { type: mimeType });
  if (blob.size === 0) throw new Error("Recording produced no video data");
  /* captureStream(fps) samples the canvas at this rate, so this is the frame
     budget of the file — not the number of rAF draw calls. */
  const frames = Math.max(1, Math.round(total * fps));
  return { blob, mimeType, frames, duration: total, width, height, missing, audioCues: audioMix?.cues ?? 0 };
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
