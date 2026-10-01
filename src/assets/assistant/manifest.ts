/**
 * Vorzeliqzy AI Assistant — character asset manifest
 * ─────────────────────────────────────────────────
 * The official assistant artwork (anime-style character with emotion states:
 * neutral, happy, blink, smile, sad, surprised, thinking, angry, waving,
 * hair-wave) is DESIGN REFERENCE ONLY — the image files are not yet present
 * in this repository.
 *
 * This module is the single integration point for those assets. When a file
 * is dropped in at the exact path listed here, Vite resolves it below and
 * the AssistantCharacter renderer picks it up with zero component changes —
 * no fake artwork is ever substituted.
 */

/**
 * Build-time asset resolution (Vite). Maps "./neutral.png" → hashed asset URL.
 * Empty until real PNGs exist in this directory; keys are EXACT, so a
 * case-mismatched filename (Neutral.png) simply never resolves — the honest
 * gate stays closed rather than guessing. Dev and build both resolve.
 */
const resolvedUrls = import.meta.glob("./*.png", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

export type AssistantEmotion =
  | "neutral"
  | "happy"
  | "blink"
  | "smile"
  | "sad"
  | "surprised"
  | "thinking"
  | "angry"
  | "waving"
  | "hair_wave";

interface CharacterAsset {
  /** Exact filename expected in this directory (case-sensitive). */
  file: string;
  /** True only when the real artwork file currently exists and resolved. */
  available: boolean;
  /** Human label for the honest "asset pending" fallback UI. */
  label: string;
}

const BASE: Record<AssistantEmotion, { file: string; label: string }> = {
  neutral: { file: "neutral.png", label: "Neutral" },
  happy: { file: "happy.png", label: "Happy" },
  blink: { file: "blink.png", label: "Blink" },
  smile: { file: "smile.png", label: "Smile" },
  sad: { file: "sad.png", label: "Sad" },
  surprised: { file: "surprised.png", label: "Surprised" },
  thinking: { file: "thinking.png", label: "Thinking" },
  angry: { file: "angry.png", label: "Angry" },
  waving: { file: "waving.png", label: "Waving" },
  hair_wave: { file: "hair-wave.png", label: "Hair wave" },
};

/**
 * Availability is DERIVED from real file presence (never hand-set), so the
 * gate can never claim an asset that does not exist. Hand-maintained flags
 * would drift; this cannot.
 */
export const ASSISTANT_ASSETS: Record<AssistantEmotion, CharacterAsset> = Object.fromEntries(
  (Object.keys(BASE) as AssistantEmotion[]).map((emotion) => [
    emotion,
    {
      ...BASE[emotion],
      available: resolvedUrls[`./${BASE[emotion].file}`] !== undefined,
    },
  ]),
) as Record<AssistantEmotion, CharacterAsset>;

/**
 * Resolved URL for an emotion's real artwork, or null when the asset is
 * absent. This is the ONLY way the renderer obtains an image URL — aliases
 * like "@/..." do not resolve inside URL contexts, so resolution lives here.
 */
export function resolveEmotionAssetUrl(emotion: AssistantEmotion): string | null {
  const asset = ASSISTANT_ASSETS[emotion];
  if (!asset.available) return null;
  return resolvedUrls[`./${asset.file}`] ?? null;
}

export function isEmotionAssetAvailable(emotion: AssistantEmotion): boolean {
  return ASSISTANT_ASSETS[emotion].available;
}

/**
 * Emotions that may be used as a brief dock-open greeting when their asset
 * exists. The renderer never substitutes a missing greeting asset.
 */
export const GREETING_EMOTIONS: AssistantEmotion[] = ["waving", "smile"];

/** Default resting emotion. */
export const DEFAULT_EMOTION: AssistantEmotion = "neutral";
