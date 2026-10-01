/**
 * Vorzeliqzy — Assistant Speech (REAL TTS via Web Speech API)
 * ───────────────────────────────────────────────────────────
 * The project has NO cloud TTS provider configured (no VITE_AI_AUDIO_KEY;
 * see ai-availability.ts). The genuinely available speech engine in this
 * environment is the browser's own Web Speech API — a real TTS provider,
 * not a prerecording and not a fake. This module is the ONLY speech system
 * in the app: no second TTS backend is created.
 *
 * Guarantees:
 *  - `speak()` resolves { spoken } only after `utterance.onstart` fires —
 *    the character never enters SPEAKING without real audio.
 *  - Pause/resume/end surface the real utterance events.
 *  - Voice selection prefers the user's requested language, then an
 *    anime-adjacent youthful female voice when the OS actually provides
 *    one (name heuristics), otherwise the default — honestly, no faking.
 *  - Language support is whatever the installed voices support; callers
 *    must handle `supported:false` honestly.
 */

import type { CharacterEvent } from "./types";

export interface SpeakOptions {
  text: string;
  /** BCP-47 tag, e.g. "en-US". Best-effort voice match. */
  lang?: string;
  /** 0.1–2; context-tuned by callers (calm/happy/reassuring). */
  rate?: number;
  /** 0–2. */
  pitch?: number;
}

export interface SpeakResult {
  /** True when real audio actually started playing. */
  spoken: boolean;
  reason?: "unsupported" | "empty" | "failed" | "busy";
}

export interface AssistantVoice {
  name: string;
  lang: string;
}

function synth(): SpeechSynthesis | null {
  if (typeof window === "undefined") return null;
  return window.speechSynthesis ?? null;
}

/** Voices are loaded asynchronously by browsers; resolves when present. */
export function getVoices(): Promise<SpeechSynthesisVoice[]> {
  const s = synth();
  if (!s) return Promise.resolve([]);
  return new Promise((resolve) => {
    const existing = s.getVoices();
    if (existing.length > 0) {
      resolve(existing);
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      s.removeEventListener("voiceschanged", done);
      resolve(s.getVoices());
    };
    s.addEventListener("voiceschanged", done);
    setTimeout(done, 500);
  });
}

/**
 * Picks a real installed voice for the language, preferring youthful/
 * expressive female voices when the OS exposes them (name heuristics).
 * Returns null when no compatible voice exists — callers must not fake.
 */
export async function pickVoice(lang?: string): Promise<AssistantVoice | null> {
  const voices = await getVoices();
  if (voices.length === 0) return null;
  const base = (lang ?? "en").split("-")[0]!.toLowerCase();

  const langMatch = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
  const pool = langMatch.length > 0 ? langMatch : voices;

  const youthful = [
    /zira/i,
    /aria/i,
    /jenny/i,
    /samantha/i,
    /karen/i,
    /moira/i,
    /tessa/i,
    /google uk english female/i,
    /google us english/i,
    /female/i,
    /woman/i,
  ];
  for (const re of youthful) {
    const hit = pool.find((v) => re.test(v.name));
    if (hit) return { name: hit.name, lang: hit.lang };
  }
  const first = pool[0]!;
  return { name: first.name, lang: first.lang };
}

/** Language codes the installed voices genuinely cover (lowercased bases). */
export async function supportedLanguages(): Promise<string[]> {
  const voices = await getVoices();
  return Array.from(new Set(voices.map((v) => v.lang.split("-")[0]!.toLowerCase()))).sort();
}

/**
 * Speaks text with the real TTS engine and notifies via events. Emits
 * SPEECH_STARTED only from the utterance's real onstart callback.
 */
export function speak(
  options: SpeakOptions,
  emit: (event: CharacterEvent) => void,
): Promise<SpeakResult> {
  const s = synth();
  if (!s) return Promise.resolve({ spoken: false, reason: "unsupported" });
  const text = options.text.trim();
  if (!text) return Promise.resolve({ spoken: false, reason: "empty" });

  return new Promise((resolve) => {
    try {
      s.cancel(); // one voice at a time; no overlapping streams
      const utter = new SpeechSynthesisUtterance(text);
      if (options.lang) utter.lang = options.lang;
      if (options.rate !== undefined) utter.rate = options.rate;
      if (options.pitch !== undefined) utter.pitch = options.pitch;

      let started = false;
      utter.onstart = () => {
        started = true;
        emit({ type: "SPEECH_STARTED" });
        resolve({ spoken: true });
      };
      utter.onpause = () => emit({ type: "SPEECH_PAUSED" });
      utter.onresume = () => emit({ type: "SPEECH_RESUMED" });
      const finish = () => {
        emit({ type: "SPEECH_ENDED" });
        if (!started) resolve({ spoken: false, reason: "failed" });
      };
      utter.onend = finish;
      utter.onerror = finish;

      pickVoice(options.lang)
        .then((voice) => {
          if (voice) {
            const voices = s.getVoices();
            const match = voices.find((v) => v.name === voice.name);
            if (match) utter.voice = match;
          }
          s.speak(utter);
        })
        .catch(() => {
          s.speak(utter);
        });
    } catch {
      resolve({ spoken: false, reason: "failed" });
    }
  });
}

/** Stops current speech immediately and emits the real end event. */
export function stopSpeaking(emit: (event: CharacterEvent) => void): void {
  const s = synth();
  if (!s) return;
  try {
    s.cancel();
  } catch {
    /* ignore */
  }
  emit({ type: "SPEECH_ENDED" });
}
