/**
 * Vorzeliqzy AI Test Media Library
 *
 * Generates synthetic test media using Canvas API and Web Audio API.
 * Every AI tool can load appropriate test assets without manual upload.
 */

/* ─── Test Media Types ─── */

export interface TestMediaAsset {
  id: string;
  name: string;
  type: "video" | "image" | "audio";
  description: string;
  category: "talking-head" | "multi-scene" | "moving-subject" | "background-removal" |
            "noisy-audio" | "music-speech" | "highlights" | "lighting-variation" |
            "images" | "audio-files" | "silence" | "beat";
  duration?: number; // seconds
  width: number;
  height: number;
  generate: () => Promise<GeneratedMedia>;
}

export interface GeneratedMedia {
  blob: Blob;
  url: string;
  dataUrl?: string;
  width: number;
  height: number;
  duration?: number;
  sampleRate?: number;
  channelData?: Float32Array;
}

/* ─── Synthetic Video Generator ─── */

function generateSyntheticVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  scene: "talking-head" | "multi-scene" | "moving-subject" | "background-removal" | "lighting-variation" | "highlights",
): void {
  // Dark background
  ctx.fillStyle = "#1a1a2e";
  ctx.fillRect(0, 0, width, height);

  switch (scene) {
    case "talking-head": {
      // Simulated talking head — face-like circle with mouth animation
      const cx = width / 2;
      const cy = height * 0.4;

      // Head
      ctx.fillStyle = "#e8b4b8";
      ctx.beginPath();
      ctx.ellipse(cx, cy, width * 0.15, width * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = "#2c1810";
      ctx.beginPath();
      ctx.ellipse(cx - width * 0.06, cy - width * 0.04, 4, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + width * 0.06, cy - width * 0.04, 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mouth — animates open/closed to simulate speech
      const mouthOpen = Math.abs(Math.sin(time * 4)) * 8;
      ctx.fillStyle = "#c44569";
      ctx.beginPath();
      ctx.ellipse(cx, cy + width * 0.08, 12, 3 + mouthOpen, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shoulders
      ctx.fillStyle = "#2d3436";
      ctx.beginPath();
      ctx.ellipse(cx, height * 0.75, width * 0.25, height * 0.2, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Background elements — bookshelf
      ctx.fillStyle = "#636e72";
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(width * 0.05 + i * (width * 0.18), height * 0.1, width * 0.08, height * 0.6);
      }

      // Label
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "14px monospace";
      ctx.fillText(`TALKING HEAD — ${time.toFixed(1)}s`, 10, height - 10);
      break;
    }

    case "multi-scene": {
      // Different colored scenes that change every 2 seconds
      const sceneIndex = Math.floor(time / 2) % 4;
      const colors = ["#e17055", "#00b894", "#6c5ce7", "#fdcb6e"];
      const labels = ["SCENE A — INTRO", "SCENE B — ACTION", "SCENE C — DIALOGUE", "SCENE D — OUTRO"];

      ctx.fillStyle = colors[sceneIndex]!;
      ctx.fillRect(0, 0, width, height);

      // Scene indicator
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(width * 0.1, height * 0.4, width * 0.8, height * 0.2);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 20px monospace";
      ctx.textAlign = "center";
      ctx.fillText(labels[sceneIndex]!, width / 2, height / 2 + 7);
      ctx.textAlign = "start";

      // Timecode
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "12px monospace";
      ctx.fillText(`MULTI-SCENE — Scene ${sceneIndex + 1}/4 — ${time.toFixed(1)}s`, 10, height - 10);
      break;
    }

    case "moving-subject": {
      // Background gradient
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#74b9ff");
      grad.addColorStop(1, "#a29bfe");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Ground
      ctx.fillStyle = "#00b894";
      ctx.fillRect(0, height * 0.7, width, height * 0.3);

      // Moving subject — circle that moves across the screen
      const subjectX = ((time * 100) % (width + 60)) - 30;
      const subjectY = height * 0.55 + Math.sin(time * 3) * 10;

      ctx.fillStyle = "#d63031";
      ctx.beginPath();
      ctx.arc(subjectX, subjectY, 20, 0, Math.PI * 2);
      ctx.fill();

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.beginPath();
      ctx.ellipse(subjectX, height * 0.7, 25, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "12px monospace";
      ctx.fillText(`MOVING SUBJECT — X:${subjectX.toFixed(0)} Y:${subjectY.toFixed(0)} — ${time.toFixed(1)}s`, 10, height - 10);
      break;
    }

    case "background-removal": {
      // Green screen background
      ctx.fillStyle = "#00ff00";
      ctx.fillRect(0, 0, width, height);

      // Subject — person-shaped silhouette
      const sx = width / 2;
      const sy = height * 0.45;

      // Head
      ctx.fillStyle = "#e8b4b8";
      ctx.beginPath();
      ctx.arc(sx, sy - 40, 30, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillStyle = "#0984e3";
      ctx.beginPath();
      ctx.moveTo(sx - 35, sy);
      ctx.lineTo(sx + 35, sy);
      ctx.lineTo(sx + 45, sy + 120);
      ctx.lineTo(sx - 45, sy + 120);
      ctx.closePath();
      ctx.fill();

      // Arms
      ctx.fillStyle = "#e8b4b8";
      ctx.beginPath();
      ctx.moveTo(sx - 35, sy + 10);
      ctx.lineTo(sx - 60, sy + 60);
      ctx.lineTo(sx - 55, sy + 65);
      ctx.lineTo(sx - 30, sy + 15);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx + 35, sy + 10);
      ctx.lineTo(sx + 60, sy + 60);
      ctx.lineTo(sx + 55, sy + 65);
      ctx.lineTo(sx + 30, sy + 15);
      ctx.fill();

      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.font = "14px monospace";
      ctx.fillText(`BG REMOVAL — GREEN SCREEN — ${time.toFixed(1)}s`, 10, height - 10);
      break;
    }

    case "lighting-variation": {
      // Scene with lighting that varies over time
      const brightness = 0.3 + Math.abs(Math.sin(time * 0.5)) * 0.7;
      const grad2 = ctx.createRadialGradient(
        width * 0.6, height * 0.3, 0,
        width * 0.5, height * 0.5, width * 0.6,
      );
      grad2.addColorStop(0, `rgba(255, 200, 100, ${brightness})`);
      grad2.addColorStop(1, `rgba(30, 30, 60, ${1 - brightness * 0.5})`);
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, width, height);

      // Object
      ctx.fillStyle = "#dfe6e9";
      ctx.fillRect(width * 0.35, height * 0.35, width * 0.3, height * 0.3);

      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "12px monospace";
      ctx.fillText(`LIGHTING — Brightness: ${(brightness * 100).toFixed(0)}% — ${time.toFixed(1)}s`, 10, height - 10);
      break;
    }

    case "highlights": {
      // Multiple "interesting" moments in a video
      const momentType = Math.floor(time) % 5;
      const bgColors = ["#2d3436", "#d63031", "#00b894", "#0984e3", "#6c5ce7"];
      const momentLabels = [
        "QUIET — Setup shot",
        "HIGHLIGHT — Key moment!",
        "TRANSITION — Scene change",
        "HIGHLIGHT — Action peak!",
        "QUIET — Calm before end",
      ];

      ctx.fillStyle = bgColors[momentType]!;
      ctx.fillRect(0, 0, width, height);

      // Moment indicator
      const isHighlight = momentType === 1 || momentType === 3;
      if (isHighlight) {
        ctx.strokeStyle = "#fdcb6e";
        ctx.lineWidth = 4;
        ctx.strokeRect(5, 5, width - 10, height - 10);
      }

      ctx.fillStyle = "#fff";
      ctx.font = "bold 16px monospace";
      ctx.textAlign = "center";
      ctx.fillText(momentLabels[momentType]!, width / 2, height / 2);
      ctx.textAlign = "start";

      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.font = "12px monospace";
      ctx.fillText(`HIGHLIGHTS — Moment ${momentType + 1}/5 — ${time.toFixed(1)}s`, 10, height - 10);
      break;
    }
  }
}

type VideoScene = "talking-head" | "multi-scene" | "moving-subject" | "background-removal" | "lighting-variation" | "highlights";

async function createVideoBlob(
  scene: VideoScene,
  duration: number,
  width: number,
  height: number,
  fps: number = 10,
): Promise<GeneratedMedia> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  // Use MediaRecorder to capture canvas stream
  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
  const chunks: Blob[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<GeneratedMedia>((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      resolve({ blob, url, width, height, duration });
    };

    recorder.start();

    let frame = 0;
    const totalFrames = Math.floor(duration * fps);
    const frameInterval = 1000 / fps;

    const drawFrame = () => {
      if (frame >= totalFrames) {
        recorder.stop();
        return;
      }
      const time = frame / fps;
      generateSyntheticVideoFrame(ctx, width, height, time, scene);
      frame++;
      setTimeout(drawFrame, frameInterval);
    };

    drawFrame();
  });
}

/* ─── Synthetic Audio Generator ─── */

function generateSyntheticAudio(
  type: "speech" | "noisy" | "music-speech" | "silence" | "beat",
  duration: number,
  sampleRate: number = 44100,
): GeneratedMedia {
  const length = Math.floor(duration * sampleRate);
  const channelData = new Float32Array(length);

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;

    switch (type) {
      case "speech": {
        // Simulate speech-like waveform with bursts of energy and silence
        const inSpeech = Math.sin(t * 2.1) > -0.3;
        const formant1 = Math.sin(t * 200 * (1 + 0.02 * Math.sin(t * 5))) * 0.3;
        const formant2 = Math.sin(t * 450 * (1 + 0.01 * Math.sin(t * 3))) * 0.15;
        const formant3 = Math.sin(t * 2500) * 0.05;
        channelData[i] = inSpeech ? (formant1 + formant2 + formant3) * 0.6 : 0.001;
        break;
      }

      case "noisy": {
        // Speech + background noise
        const speechSignal = Math.sin(t * 200) * Math.sin(t * 1.5) * 0.3;
        const noise = (Math.random() - 0.5) * 0.4;
        const hum = Math.sin(t * 60) * 0.05; // 60Hz hum
        channelData[i] = speechSignal + noise + hum;
        break;
      }

      case "music-speech": {
        // Music + speech combined
        const bass = Math.sin(t * 80) * 0.2;
        const melody = Math.sin(t * 440 * (1 + 0.1 * Math.sin(t * 2))) * 0.15;
        const speechLike = Math.sin(t * 300) * Math.sin(t * 4) * 0.2;
        channelData[i] = bass + melody + speechLike;
        break;
      }

      case "silence": {
        // Mostly silent with brief speech segments
        const hasSpeech = (t % 3) > 1 && (t % 3) < 2;
        channelData[i] = hasSpeech ? Math.sin(t * 200) * 0.3 : (Math.random() - 0.5) * 0.005;
        break;
      }

      case "beat": {
        // Regular beat pattern
        const beatFreq = 2; // 120 BPM
        const beatPhase = (t * beatFreq) % 1;
        const beat = beatPhase < 0.1 ? Math.exp(-beatPhase * 30) : 0;
        const kick = Math.sin(t * 60 * Math.PI * 2) * beat * 0.5;
        const hihat = (Math.random() - 0.5) * 0.1 * (beatPhase < 0.05 ? 1 : 0.1);
        channelData[i] = kick + hihat;
        break;
      }
    }
  }

  // Create audio blob via WAV encoding
  const wavBuffer = encodeWAV(channelData, sampleRate);
  const blob = new Blob([wavBuffer], { type: "audio/wav" });
  const url = URL.createObjectURL(blob);

  return { blob, url, width: 0, height: 0, duration, sampleRate, channelData };
}

function encodeWAV(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  // WAV header
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);

  writeString(view, 36, "data");
  view.setUint32(40, samples.length * 2, true);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }

  return buffer;
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/* ─── Synthetic Image Generator ─── */

function generateSyntheticImage(
  type: "portrait" | "landscape" | "product" | "night-scene" | "architecture",
  width: number = 640,
  height: number = 480,
): GeneratedMedia {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  switch (type) {
    case "portrait": {
      // Face-like image
      ctx.fillStyle = "#e8b4b8";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#ddd";
      ctx.beginPath();
      ctx.ellipse(width / 2, height * 0.4, width * 0.2, width * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#333";
      ctx.beginPath();
      ctx.arc(width * 0.42, height * 0.35, 6, 0, Math.PI * 2);
      ctx.arc(width * 0.58, height * 0.35, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c44569";
      ctx.beginPath();
      ctx.ellipse(width / 2, height * 0.5, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "landscape": {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.6);
      skyGrad.addColorStop(0, "#74b9ff");
      skyGrad.addColorStop(1, "#a29bfe");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height * 0.6);
      ctx.fillStyle = "#00b894";
      ctx.fillRect(0, height * 0.6, width, height * 0.4);
      // Sun
      ctx.fillStyle = "#fdcb6e";
      ctx.beginPath();
      ctx.arc(width * 0.8, height * 0.2, 30, 0, Math.PI * 2);
      ctx.fill();
      // Mountains
      ctx.fillStyle = "#636e72";
      ctx.beginPath();
      ctx.moveTo(0, height * 0.6);
      ctx.lineTo(width * 0.3, height * 0.3);
      ctx.lineTo(width * 0.6, height * 0.55);
      ctx.lineTo(width, height * 0.4);
      ctx.lineTo(width, height * 0.6);
      ctx.fill();
      break;
    }

    case "product": {
      ctx.fillStyle = "#f5f5f5";
      ctx.fillRect(0, 0, width, height);
      // Product box
      ctx.fillStyle = "#2d3436";
      ctx.fillRect(width * 0.3, height * 0.25, width * 0.4, height * 0.5);
      ctx.fillStyle = "#e17055";
      ctx.fillRect(width * 0.35, height * 0.3, width * 0.3, height * 0.15);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PRODUCT", width / 2, height * 0.4);
      ctx.textAlign = "start";
      break;
    }

    case "night-scene": {
      ctx.fillStyle = "#0c0c1d";
      ctx.fillRect(0, 0, width, height);
      // Stars
      for (let i = 0; i < 50; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.8 + 0.2})`;
        ctx.fillRect(Math.random() * width, Math.random() * height * 0.6, 2, 2);
      }
      // Moon
      ctx.fillStyle = "#ffeaa7";
      ctx.beginPath();
      ctx.arc(width * 0.8, height * 0.15, 20, 0, Math.PI * 2);
      ctx.fill();
      // Ground
      ctx.fillStyle = "#1a1a2e";
      ctx.fillRect(0, height * 0.7, width, height * 0.3);
      break;
    }

    case "architecture": {
      ctx.fillStyle = "#dfe6e9";
      ctx.fillRect(0, 0, width, height);
      // Buildings
      ctx.fillStyle = "#636e72";
      ctx.fillRect(width * 0.1, height * 0.3, width * 0.2, height * 0.7);
      ctx.fillStyle = "#2d3436";
      ctx.fillRect(width * 0.35, height * 0.15, width * 0.25, height * 0.85);
      ctx.fillStyle = "#b2bec3";
      ctx.fillRect(width * 0.65, height * 0.25, width * 0.2, height * 0.75);
      // Windows
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.fillStyle = "#ffeaa7";
          ctx.fillRect(width * 0.38 + c * 25, height * 0.2 + r * 25, 12, 12);
        }
      }
      break;
    }
  }

  const dataUrl = canvas.toDataURL("image/png");
  const blob = dataURLtoBlob(dataUrl);
  const url = URL.createObjectURL(blob);
  return { blob, url, dataUrl, width, height };
}

function dataURLtoBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  const mime = parts[0]!.match(/:(.*?);/)?.[1] ?? "image/png";
  const b64 = parts[1]!;
  const binary = atob(b64);
  const array = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
  return new Blob([array], { type: mime });
}

/* ─── Test Asset Registry ─── */

export const TEST_MEDIA_ASSETS: TestMediaAsset[] = [
  // Video assets
  {
    id: "vid-talking-head",
    name: "Talking Head Sample",
    type: "video",
    description: "Simulated talking head with clear speech patterns and mouth animation",
    category: "talking-head",
    duration: 10,
    width: 640,
    height: 360,
    generate: () => createVideoBlob("talking-head", 10, 640, 360, 10),
  },
  {
    id: "vid-multi-scene",
    name: "Multi-Scene Video",
    type: "video",
    description: "4 distinct scenes that change every 2 seconds — ideal for scene detection",
    category: "multi-scene",
    duration: 10,
    width: 640,
    height: 360,
    generate: () => createVideoBlob("multi-scene", 10, 640, 360, 10),
  },
  {
    id: "vid-moving-subject",
    name: "Moving Subject Video",
    type: "video",
    description: "Subject moving across the frame — ideal for tracking and reframing",
    category: "moving-subject",
    duration: 8,
    width: 640,
    height: 360,
    generate: () => createVideoBlob("moving-subject", 8, 640, 360, 10),
  },
  {
    id: "vid-green-screen",
    name: "Green Screen Subject",
    type: "video",
    description: "Subject on green screen background — ideal for background removal",
    category: "background-removal",
    duration: 6,
    width: 640,
    height: 360,
    generate: () => createVideoBlob("background-removal", 6, 640, 360, 10),
  },
  {
    id: "vid-lighting",
    name: "Variable Lighting",
    type: "video",
    description: "Scene with changing lighting conditions — ideal for relight and exposure tools",
    category: "lighting-variation",
    duration: 10,
    width: 640,
    height: 360,
    generate: () => createVideoBlob("lighting-variation", 10, 640, 360, 10),
  },
  {
    id: "vid-highlights",
    name: "Highlights Detection",
    type: "video",
    description: "Alternating quiet and highlight moments — ideal for highlight detection",
    category: "highlights",
    duration: 10,
    width: 640,
    height: 360,
    generate: () => createVideoBlob("highlights", 10, 640, 360, 10),
  },
  // Audio assets
  {
    id: "aud-speech",
    name: "Clean Speech Audio",
    type: "audio",
    description: "Synthetic speech-like audio with natural pauses — ideal for captions",
    category: "talking-head",
    duration: 10,
    width: 0,
    height: 0,
    generate: () => Promise.resolve(generateSyntheticAudio("speech", 10)),
  },
  {
    id: "aud-noisy",
    name: "Noisy Speech Audio",
    type: "audio",
    description: "Speech with background noise and 60Hz hum — ideal for noise removal",
    category: "noisy-audio",
    duration: 10,
    width: 0,
    height: 0,
    generate: () => Promise.resolve(generateSyntheticAudio("noisy", 10)),
  },
  {
    id: "aud-music-speech",
    name: "Music + Speech Mix",
    type: "audio",
    description: "Combined music and speech — ideal for audio ducking and mixing",
    category: "music-speech",
    duration: 10,
    width: 0,
    height: 0,
    generate: () => Promise.resolve(generateSyntheticAudio("music-speech", 10)),
  },
  {
    id: "aud-silence",
    name: "Speech with Silence",
    type: "audio",
    description: "Speech segments separated by silence — ideal for silence removal",
    category: "silence",
    duration: 12,
    width: 0,
    height: 0,
    generate: () => Promise.resolve(generateSyntheticAudio("silence", 12)),
  },
  {
    id: "aud-beat",
    name: "Beat Pattern Audio",
    type: "audio",
    description: "Regular kick + hihat pattern — ideal for beat detection",
    category: "music-speech",
    duration: 10,
    width: 0,
    height: 0,
    generate: () => Promise.resolve(generateSyntheticAudio("beat", 10)),
  },
  // Image assets
  {
    id: "img-portrait",
    name: "Portrait Image",
    type: "image",
    description: "Synthetic face image — ideal for face detection and portrait editing",
    category: "images",
    width: 640,
    height: 480,
    generate: () => Promise.resolve(generateSyntheticImage("portrait")),
  },
  {
    id: "img-landscape",
    name: "Landscape Image",
    type: "image",
    description: "Scenic landscape with sky, mountains, and ground — ideal for sky replacement",
    category: "images",
    width: 640,
    height: 480,
    generate: () => Promise.resolve(generateSyntheticImage("landscape")),
  },
  {
    id: "img-product",
    name: "Product Image",
    type: "image",
    description: "Clean product shot — ideal for background removal and product editing",
    category: "images",
    width: 640,
    height: 480,
    generate: () => Promise.resolve(generateSyntheticImage("product")),
  },
  {
    id: "img-night",
    name: "Night Scene Image",
    type: "image",
    description: "Dark scene with stars and moon — ideal for low-light enhancement",
    category: "images",
    width: 640,
    height: 480,
    generate: () => Promise.resolve(generateSyntheticImage("night-scene")),
  },
  {
    id: "img-architecture",
    name: "Architecture Image",
    type: "image",
    description: "Building facades — ideal for perspective correction and architectural tools",
    category: "images",
    width: 640,
    height: 480,
    generate: () => Promise.resolve(generateSyntheticImage("architecture")),
  },
];

/* ─── Helper to find best asset for a tool ─── */

export function getTestAssetForTool(toolId: string): TestMediaAsset | undefined {
  const mapping: Record<string, string> = {
    "ai-captions": "vid-talking-head",
    "ai-voice": "aud-speech",
    "voice-changer": "aud-speech",
    "remove-background": "vid-green-screen",
    "beat-sync": "aud-beat",
    "ai-highlights": "vid-highlights",
    "ai-reframe": "vid-moving-subject",
    "scene-detection": "vid-multi-scene",
    "silence-removal": "aud-silence",
    "ai-relight": "vid-lighting",
    "ai-thumbnail": "vid-talking-head",
    "ai-broll": "vid-talking-head",
    "ai-edit": "vid-multi-scene",
    "ai-audio-cleanup": "aud-noisy",
    "ai-command-center": "vid-talking-head",
    "ai-style-profiles": "vid-multi-scene",
    "ai-score-director": "aud-music-speech",
    "ai-sound-designer": "vid-highlights",
    "ai-repair-queue": "aud-noisy",
    "effects-preview": "vid-moving-subject",
    "filters": "img-portrait",
    "photo-studio": "img-portrait",
    "photo-batch": "img-landscape",
    "smart-cut": "aud-silence",
    "video-enhance": "img-night",
    "stabilize": "vid-moving-subject",
    "chroma-key": "vid-green-screen",
    "motion-tracking": "vid-moving-subject",
  };
  const assetId = mapping[toolId];
  return TEST_MEDIA_ASSETS.find((a) => a.id === assetId) ?? TEST_MEDIA_ASSETS[0];
}
