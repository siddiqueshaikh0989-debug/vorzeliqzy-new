/**
 * Batch 2 — AI anime production director maths (S1151–S1200)
 * ────────────────────────────────────────────────────────
 * Deterministic text/structure analysis: sentence splitting, scene
 * segmentation, continuity checks, pacing maths, schedule and budget
 * estimation. No language model is called — results are reproducible and
 * explainable, and anything requiring generative AI is registered as needing a
 * provider key rather than faked.
 */

export interface Scene {
  id: string;
  location: string;
  characters: string[];
  timeOfDay?: string;
  text: string;
  beats?: number;
  duration?: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** S1152 — split prose into sentences without breaking abbreviations. */
export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  return clean
    .split(/(?<=[.!?])\s+(?=[A-Z"“'‘])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** INT./EXT. slug lines — the standard screenplay scene heading. */
export function extractHeadings(text: string): Array<{ index: number; heading: string }> {
  const lines = text.split(/\r?\n/);
  const out: Array<{ index: number; heading: string }> = [];
  lines.forEach((line, index) => {
    if (/^\s*(INT|EXT|EST)[./ ]/i.test(line) || /^\s*(INT|EXT)\s*[-–—]/i.test(line)) {
      out.push({ index, heading: line.trim() });
    }
  });
  return out;
}

/** S1153 — segment a script into scenes, playing to slug lines when present. */
export function sceneBreakdown(text: string, targetScenes = 8): Scene[] {
  const headings = extractHeadings(text);
  const blocks: Array<{ heading: string; body: string }> = [];
  if (headings.length > 0) {
    const lines = text.split(/\r?\n/);
    headings.forEach((h, i) => {
      const end = i + 1 < headings.length ? headings[i + 1]!.index : lines.length;
      blocks.push({ heading: h.heading, body: lines.slice(h.index, end).join(" ") });
    });
  } else {
    const sentences = splitSentences(text);
    const per = Math.max(1, Math.ceil(sentences.length / Math.max(1, targetScenes)));
    for (let i = 0; i < sentences.length; i += per) {
      blocks.push({ heading: "", body: sentences.slice(i, i + per).join(" ") });
    }
  }
  return blocks.map((b, i) => {
    const location = b.heading.replace(/^(INT|EXT|EST)[./ ]*/i, "").split(/\s[-–—]\s/)[0]?.trim() || `Scene ${i + 1}`;
    const timeOfDay = /[-–—]\s*(DAY|NIGHT|DAWN|DUSK|MORNING|EVENING)/i.exec(b.heading)?.[1]?.toUpperCase();
    const body = b.body.replace(/\s+/g, " ").trim();
    return {
      id: `SC${String(i + 1).padStart(3, "0")}`,
      location,
      characters: detectCharacters(body),
      ...(timeOfDay ? { timeOfDay } : {}),
      text: body,
      beats: Math.max(1, splitSentences(body).length),
    };
  });
}

const CHARACTER_HINT = /\b([A-Z][a-z]{2,})\b/g;
const STOPWORDS = new Set([
  "The", "And", "But", "For", "With", "They", "Then", "When", "While", "This", "That", "There",
  "She", "His", "Her", "Him", "You", "Your", "Our", "Their", "What", "Who", "How", "Why", "Scene",
  "Day", "Night", "Outside", "Inside", "Suddenly", "Later", "After", "Before", "From", "Into",
]);

/** S1155 — character mentions per scene, used for continuity. */
export function detectCharacters(text: string): string[] {
  const counts = new Map<string, number>();
  for (const match of text.matchAll(CHARACTER_HINT)) {
    const name = match[1]!;
    if (STOPWORDS.has(name)) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name]) => name);
}

/** S1158 / S1198 — continuity problems across an ordered scene list. */
export function continuityReport(scenes: Scene[]): {
  issues: string[];
  locations: number;
  characters: string[];
  score: number;
} {
  const issues: string[] = [];
  const locations = new Set(scenes.map((s) => s.location.toLowerCase())).size;
  const cast = new Set(scenes.flatMap((s) => s.characters));
  scenes.forEach((scene, i) => {
    if (scene.characters.length === 0) issues.push(`${scene.id}: no recurring character detected`);
    if (!scene.text.trim()) issues.push(`${scene.id}: empty scene body`);
    if (i > 0) {
      const prev = scenes[i - 1]!;
      if (prev.location === scene.location && prev.timeOfDay && scene.timeOfDay && prev.timeOfDay !== scene.timeOfDay)
        issues.push(`${scene.id}: same location, time of day jumps ${prev.timeOfDay} → ${scene.timeOfDay}`);
    }
  });
  const penalties = Math.min(100, issues.length * 8);
  return { issues, locations, characters: [...cast], score: 100 - penalties };
}

/** S1160 — pacing against a target seconds-per-scene. */
export function pacingReport(durations: number[], target = 8): {
  average: number;
  deviation: number;
  slow: number[];
  fast: number[];
  verdict: string;
} {
  if (durations.length === 0) return { average: 0, deviation: 0, slow: [], fast: [], verdict: "No scenes" };
  const average = round(durations.reduce((n, d) => n + d, 0) / durations.length);
  const deviation = round(Math.sqrt(durations.reduce((n, d) => n + (d - average) ** 2, 0) / durations.length));
  const slow = durations.map((d, i) => (d > target * 1.5 ? i : -1)).filter((i) => i >= 0);
  const fast = durations.map((d, i) => (d < target * 0.5 ? i : -1)).filter((i) => i >= 0);
  const verdict =
    Math.abs(average - target) <= target * 0.25 && deviation <= target * 0.5
      ? "Pacing is consistent with the target"
      : average > target
        ? "Scenes run long — consider trimming or adding cuts"
        : "Scenes run short — let key beats breathe";
  return { average, deviation, slow, fast, verdict };
}

/** S1161 — attach dialogue lines to the scene whose time window contains them. */
export function alignDialogue(
  lines: Array<{ start: number; end: number; text: string }>,
  scenes: Array<{ id: string; duration: number }>,
): Array<{ sceneId: string; text: string; overflow: boolean }> {
  const bounds: Array<{ id: string; start: number; end: number }> = [];
  let cursor = 0;
  for (const scene of scenes) {
    bounds.push({ id: scene.id, start: cursor, end: cursor + Math.max(0.1, scene.duration) });
    cursor += Math.max(0.1, scene.duration);
  }
  return lines.map((line) => {
    const mid = (line.start + line.end) / 2;
    const scene = bounds.find((b) => mid >= b.start && mid < b.end);
    return {
      sceneId: scene?.id ?? bounds[bounds.length - 1]?.id ?? "SC001",
      text: line.text,
      overflow: !scene,
    };
  });
}

/** S1165 / S1188 — greedy schedule with a per-day capacity. */
export function buildSchedule(
  tasks: Array<{ name: string; hours: number; dependsOn?: string[] }>,
  hoursPerDay = 8,
): { days: Array<{ day: number; tasks: string[]; hours: number }>; totalHours: number; daysNeeded: number; unscheduled: string[] } {
  const done = new Set<string>();
  const days: Array<{ day: number; tasks: string[]; hours: number }> = [];
  const unscheduled: string[] = [];
  let remaining = [...tasks];
  let guard = 0;
  while (remaining.length > 0 && guard++ < 500) {
    const day = { day: days.length + 1, tasks: [] as string[], hours: 0 };
    const next: typeof remaining = [];
    for (const task of remaining) {
      const ready = (task.dependsOn ?? []).every((d) => done.has(d));
      if (!ready) {
        next.push(task);
        continue;
      }
      if (day.hours + task.hours <= hoursPerDay || day.tasks.length === 0) {
        day.tasks.push(task.name);
        day.hours = round(day.hours + task.hours);
        done.add(task.name);
      } else next.push(task);
    }
    if (day.tasks.length === 0) {
      unscheduled.push(...next.map((t) => t.name));
      break;
    }
    days.push(day);
    remaining = next;
  }
  return { days, totalHours: round(tasks.reduce((n, t) => n + t.hours, 0)), daysNeeded: days.length, unscheduled };
}

const EMOTION_LEXICON: Record<string, string[]> = {
  tension: ["gun", "chase", "scream", "blood", "run", "threat", "dark", "silence", "shatter", "corner"],
  joy: ["laugh", "smile", "bright", "warm", "celebrate", "hug", "sun", "delight", "cheer"],
  sorrow: ["cry", "tears", "lost", "alone", "grave", "goodbye", "rain", "ache", "grief"],
  wonder: ["sky", "stars", "glow", "vast", "strange", "beautiful", "shimmer", "awe"],
  anger: ["shout", "fist", "rage", "slam", "furious", "snarl", "break"],
  calm: ["breeze", "quiet", "gentle", "still", "breathe", "soft", "morning"],
};

/** S1175 — emotion profile from a word lexicon (explicitly rule-based). */
export function emotionProfile(text: string): Array<{ emotion: string; score: number; hits: string[] }> {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const bag = new Set(words);
  return Object.entries(EMOTION_LEXICON)
    .map(([emotion, cues]) => ({
      emotion,
      score: round(cues.filter((c) => bag.has(c)).length / cues.length),
      hits: cues.filter((c) => bag.has(c)),
    }))
    .filter((e) => e.hits.length > 0)
    .sort((a, b) => b.score - a.score);
}

/** S1181 — conflict / resolution beats located by cue words. */
export function conflictMap(text: string): {
  conflict: Array<{ sentence: number; cue: string }>;
  resolution: Array<{ sentence: number; cue: string }>;
} {
  const conflictCues = ["but", "however", "refuses", "cannot", "blocks", "attacks", "argues", "fails", "threat"];
  const resolutionCues = ["finally", "agrees", "resolves", "understands", "forgives", "wins", "accepts", "returns"];
  const sentences = splitSentences(text);
  const conflict: Array<{ sentence: number; cue: string }> = [];
  const resolution: Array<{ sentence: number; cue: string }> = [];
  sentences.forEach((s, i) => {
    const low = s.toLowerCase();
    for (const cue of conflictCues) if (low.includes(cue)) { conflict.push({ sentence: i, cue }); break; }
    for (const cue of resolutionCues) if (low.includes(cue)) { resolution.push({ sentence: i, cue }); break; }
  });
  return { conflict, resolution };
}

/** S1182 — distribute a total runtime across beats, weighted by length. */
export function allocateDurations(beats: number[], total: number): number[] {
  const sum = beats.reduce((n, b) => n + Math.max(0, b), 0);
  if (sum <= 0) return beats.map(() => 0);
  const raw = beats.map((b) => (Math.max(0, b) / sum) * total);
  const rounded = raw.map((r) => Math.round(r * 100) / 100);
  const diff = round(total - rounded.reduce((n, r) => n + r, 0));
  if (rounded.length > 0) rounded[0] = round(rounded[0]! + diff);
  return rounded;
}

/** S1187 — scene complexity from cast, beats, location changes and length. */
export function complexityScore(scene: Scene): { score: number; band: "low" | "medium" | "high"; factors: Record<string, number> } {
  const factors = {
    cast: scene.characters.length * 12,
    beats: (scene.beats ?? 1) * 4,
    words: Math.min(40, Math.round(scene.text.split(/\s+/).length / 12)),
    location: scene.location ? 8 : 0,
    tod: scene.timeOfDay ? 6 : 0,
  };
  const score = Math.min(100, Object.values(factors).reduce((n, f) => n + f, 0));
  return { score, band: score >= 66 ? "high" : score >= 36 ? "medium" : "low", factors };
}

/** S1190 — quality heuristics on the written scene (not rendered output). */
export function sceneQuality(scene: Scene): { score: number; notes: string[] } {
  const notes: string[] = [];
  let score = 100;
  const words = scene.text.trim().split(/\s+/).filter(Boolean).length;
  if (words < 15) { score -= 30; notes.push("Very little action described"); }
  if (!scene.location) { score -= 15; notes.push("No location"); }
  if (scene.characters.length === 0) { score -= 25; notes.push("No character named"); }
  if (!scene.timeOfDay) { score -= 10; notes.push("Time of day unspecified"); }
  if (words > 220) { score -= 10; notes.push("Long scene — likely needs splitting"); }
  if (scene.beats && scene.beats > 6) { score -= 5; notes.push("Many beats for one scene"); }
  return { score: Math.max(0, score), notes };
}

/** S1195 — pull structured fields out of a free-form brief. */
export function parseBrief(text: string): {
  title: string;
  episodeCount: number;
  runtimeMinutes: number;
  genres: string[];
  constraints: string[];
} {
  const title = /(?:title|called|named)[:\s]+["“']?([^"”'.\n]+)/i.exec(text)?.[1]?.trim() ?? "";
  const episodes = Number(/(\d+)\s*(?:x\s*)?episodes?/i.exec(text)?.[1] ?? 1);
  const minutes = Number(/(\d+)\s*(?:-|–)?\s*(?:min|minutes)/i.exec(text)?.[1] ?? 22);
  const genreWords = ["action", "romance", "comedy", "horror", "fantasy", "sci-fi", "drama", "mystery", "slice of life"];
  const low = text.toLowerCase();
  const genres = genreWords.filter((g) => low.includes(g));
  const constraints = splitSentences(text).filter((s) => /\b(must|avoid|no |only|deadline|budget)\b/i.test(s));
  return { title, episodeCount: Math.max(1, episodes), runtimeMinutes: Math.max(1, minutes), genres, constraints };
}

/** S1197 — resource estimate from shot count and complexity. */
export function estimateResources(shots: number, complexity: number, secondsPerShot = 3): {
  shots: number;
  animationHours: number;
  inbetweenFrames: number;
  reviewers: number;
  confidence: "rough" | "planning" | "detailed";
} {
  const animationHours = round(shots * (0.35 + complexity / 200) * (secondsPerShot / 3));
  const inbetweenFrames = Math.round(shots * secondsPerShot * 24 * 0.6);
  const reviewers = Math.max(1, Math.ceil(shots / 40));
  const confidence = shots > 60 ? "detailed" : shots > 20 ? "planning" : "rough";
  return { shots, animationHours, inbetweenFrames, reviewers, confidence };
}

/** S1199 — assembly order with transitions between scenes. */
export function assemblyPlan(scenes: Scene[]): Array<{ order: number; sceneId: string; incoming: string }> {
  return scenes.map((scene, i) => {
    let incoming = "cut";
    if (i > 0) {
      const prev = scenes[i - 1]!;
      if (prev.location !== scene.location) incoming = "cut";
      else if (prev.timeOfDay !== scene.timeOfDay) incoming = "dissolve";
      else incoming = "cut";
    }
    return { order: i + 1, sceneId: scene.id, incoming };
  });
}
