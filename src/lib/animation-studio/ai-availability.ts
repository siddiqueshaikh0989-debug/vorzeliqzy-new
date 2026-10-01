/**
 * Vorzeliqzy Animation Studio — AI Provider Availability
 * ──────────────────────────────────────────────────────
 * Honest capability detection. Every AI feature in Animation Studio checks
 * `isAIConfigured()` before doing any work. When no provider is connected,
 * the UI shows a real configuration state instead of fabricated results.
 *
 * Providers are configured via environment variables (workspace .env / deploy
 * env) using Vite's `import.meta.env` for VITE_-prefixed keys.
 */

export interface AIProviderStatus {
  configured: boolean;
  /** Which capability class is available */
  text: boolean; // script → storyboard
  vision: boolean; // palette extraction, line-art cleanup
  audio: boolean; // lipsync analysis
  threeD: boolean; // turnaround mesh synthesis
  vectorize: boolean;
}

function env(name: string): string | undefined {
  try {
    const v = (import.meta as unknown as { env?: Record<string, string> }).env?.[name];
    return v && v.length > 0 ? v : undefined;
  } catch {
    return undefined;
  }
}

let cached: AIProviderStatus | null = null;

/**
 * Detects whether a real AI backend is configured.
 *
 * Recognized env vars (any one unlocks its capability class):
 *  - VITE_AI_API_KEY / VITE_AI_PROVIDER (text + vision)
 *  - VITE_AI_AUDIO_KEY (audio/lipsync)
 *  - VITE_AI_3D_KEY (3D turnaround)
 *  - VITE_AI_VECTORIZER_KEY (vectorization)
 */
export function getAIStatus(): AIProviderStatus {
  if (cached) return cached;
  const text = !!env("VITE_AI_API_KEY") || !!env("VITE_AI_PROVIDER") || !!env("VITE_AI_TEXT_KEY");
  const vision = text || !!env("VITE_AI_VISION_KEY");
  const audio = !!env("VITE_AI_AUDIO_KEY");
  const threeD = !!env("VITE_AI_3D_KEY");
  const vectorize = !!env("VITE_AI_VECTORIZER_KEY");
  cached = {
    configured: text || vision || audio || threeD || vectorize,
    text,
    vision,
    audio,
    threeD,
    vectorize,
  };
  return cached;
}

export function isAIConfigured(): boolean {
  return getAIStatus().configured;
}

export function invalidateAICache() {
  cached = null;
}

/** Standard unavailable message used across all AI features. */
export const AI_UNAVAILABLE_MESSAGE =
  "AI generation is not connected yet. Configure an AI provider key in Settings → Environment (e.g. VITE_AI_API_KEY) to enable this feature. No mock results are shown.";
