/**
 * Vorzeliqzy AI Assistant — Provider seam
 * ───────────────────────────────────────
 * The ONLY place the assistant reaches an AI backend. It reuses the existing
 * availability seam (`getAIStatus` in `src/lib/animation-studio/ai-availability`)
 * and the existing Vite env-var configuration model (`VITE_*` keys loaded from
 * the workspace/deploy environment).
 *
 * Honesty invariants:
 *  - No key is ever hardcoded, and no key is ever returned to callers or UI.
 *  - When no provider is actually configured, the seam reports `unavailable`
 *    instead of inventing a reply. There are NO scripted/demo responses here.
 *  - A request only succeeds when a real HTTP response yields real assistant
 *    text; transport errors, non-2xx responses, and unexpected shapes are
 *    reported honestly so the pipeline can surface them.
 */

import { AI_UNAVAILABLE_MESSAGE, getAIStatus } from "@/lib/animation-studio/ai-availability";

/** Reads a Vite env var without tripping `noPropertyAccessFromIndexSignature`. */
function env(name: string): string | undefined {
  try {
    const value = (import.meta as unknown as { env?: Record<string, string> }).env?.[name];
    return value && value.length > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}

export interface AssistantProviderConfig {
  /** OpenAI-compatible chat-completions endpoint. */
  endpoint: string;
  /** Model name sent to the provider. */
  model: string;
  /**
   * Provider key. Held privately in this module only — never exposed through
   * the runtime value, conversation state, or UI.
   */
  apiKey: string;
}

/**
 * Resolves the active provider configuration, or null when none is really
 * configured. Requires BOTH the existing text-capability key and an endpoint,
 * because without a reachable endpoint no real request is possible.
 */
export function getAssistantProviderConfig(): AssistantProviderConfig | null {
  const status = getAIStatus();
  if (!status.text) return null;
  const endpoint = env("VITE_AI_ENDPOINT");
  if (!endpoint) return null;
  const apiKey = env("VITE_AI_API_KEY") ?? env("VITE_AI_TEXT_KEY") ?? "";
  return { endpoint, model: env("VITE_AI_MODEL") ?? "gpt-4o-mini", apiKey };
}

/** True only when a real assistant request could actually be attempted. */
export function isAssistantProviderConfigured(): boolean {
  return getAssistantProviderConfig() !== null;
}

export type AssistantProviderFailureReason =
  | "unavailable"
  | "request_failed"
  | "malformed";

export type AssistantProviderResult =
  | { ok: true; text: string }
  | { ok: false; reason: AssistantProviderFailureReason; message: string };

/** Honest, user-visible message when no provider is configured. */
export const ASSISTANT_PROVIDER_UNAVAILABLE_MESSAGE = AI_UNAVAILABLE_MESSAGE;

const REQUEST_TIMEOUT_MS = 45_000;

const SYSTEM_PROMPT =
  "You are the Vorzeliqzy assistant inside a creative studio app. Answer the " +
  "user's request concisely and helpfully. Never claim to have performed an " +
  "action, edited a project, or produced media — you can only give text advice. " +
  "If a request needs a capability the app has not connected, say so plainly.";

export interface AssistantCompletionRequest {
  message: string;
  /** Prior turns, oldest first. Only successful user/assistant turns. */
  history: { role: "user" | "assistant"; text: string }[];
  /** Honest, already-derived context summary (route, area, plan, project). */
  contextSummary: string;
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

/** Extracts assistant text from common OpenAI-compatible response shapes. */
function extractAssistantText(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const record = data as Record<string, unknown>;

  const choices = record["choices"];
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0];
    if (typeof first === "object" && first !== null) {
      const firstRecord = first as Record<string, unknown>;
      const message = firstRecord["message"];
      if (typeof message === "object" && message !== null) {
        const content = readNonEmptyString((message as Record<string, unknown>)["content"]);
        if (content) return content;
      }
      const legacyText = readNonEmptyString(firstRecord["text"]);
      if (legacyText) return legacyText;
    }
  }

  const outputText = readNonEmptyString(record["output_text"]);
  if (outputText) return outputText;

  return null;
}

/**
 * Performs ONE real provider request. Resolves with the assistant's text, or
 * with an honest failure describing exactly what went wrong. Never fabricates
 * a reply.
 */
export async function requestAssistantReply(
  input: AssistantCompletionRequest,
): Promise<AssistantProviderResult> {
  const config = getAssistantProviderConfig();
  if (!config) {
    return { ok: false, reason: "unavailable", message: ASSISTANT_PROVIDER_UNAVAILABLE_MESSAGE };
  }

  const messages = [
    { role: "system" as const, content: `${SYSTEM_PROMPT}\n\nCurrent context: ${input.contextSummary}` },
    ...input.history.map((turn) => ({ role: turn.role, content: turn.text })),
    { role: "user" as const, content: input.message },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({ model: config.model, messages, temperature: 0.6 }),
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timeout);
    return {
      ok: false,
      reason: "request_failed",
      message:
        "The request to the configured AI provider did not complete (network error or timeout). No reply was generated.",
    };
  }
  clearTimeout(timeout);

  if (!response.ok) {
    return {
      ok: false,
      reason: "request_failed",
      message: `The configured AI provider returned an error (HTTP ${response.status}). No reply was generated.`,
    };
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return {
      ok: false,
      reason: "malformed",
      message:
        "The AI provider returned a response that could not be parsed. No reply was generated.",
    };
  }

  const text = extractAssistantText(data);
  if (!text) {
    return {
      ok: false,
      reason: "malformed",
      message:
        "The AI provider returned an unexpected response shape with no assistant text. No reply was generated.",
    };
  }

  return { ok: true, text };
}
