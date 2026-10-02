/**
 * Vorzeliqzy AI Assistant — Runtime vocabulary
 * ────────────────────────────────────────────
 * The conversation + context vocabulary for the persistent assistant runtime.
 *
 * There is ONE assistant runtime state machine in the app. It is the existing
 * character controller (`src/lib/assistant/character`), whose `CharacterState`
 * already encodes exactly IDLE / LISTENING / THINKING / SPEAKING / SUCCESS /
 * ERROR. The runtime here REUSES it — it never creates a second state machine.
 * `AssistantState` is a type alias so runtime consumers stay decoupled from the
 * character module's internals without duplicating the vocabulary.
 */

import type { CharacterState } from "@/lib/assistant/character/types";

/** The single assistant lifecycle state (same values as the character state). */
export type AssistantState = CharacterState;

/** Who produced a conversation message. */
export type AssistantRole = "user" | "assistant" | "system";

/**
 * Delivery status of a message. `error` marks an honest failure surfaced to
 * the user (provider unavailable, request failed, malformed reply, validation).
 */
export type AssistantMessageStatus = "pending" | "complete" | "error";

/**
 * Optional, non-authoritative metadata attached to a message. It never carries
 * secrets or API keys — only a human-readable classification/reason.
 */
export interface AssistantActionMetadata {
  kind: "route" | "tool" | "error" | "info";
  label: string;
  /** Optional in-app destination already implemented elsewhere in the app. */
  to?: string;
}

/** One persisted conversation message. */
export interface AssistantMessage {
  id: string;
  role: AssistantRole;
  text: string;
  /** Epoch milliseconds. */
  timestamp: number;
  status: AssistantMessageStatus;
  action?: AssistantActionMetadata;
}

/**
 * Lightweight, honest context snapshot the pipeline attaches to a request.
 * Every field is read from an existing source of truth — nothing is invented.
 */
export interface AssistantContext {
  /** Current application route (pathname). */
  route: string;
  /** Human label for the current studio/editor area. */
  area: string;
  /** Currently selected project id, when the app already has one selected. */
  projectId: string | null;
  /** Currently selected project name, when already available. */
  projectName: string | null;
  /** User's current plan tier, read through the existing entitlement system. */
  planTier: string;
  /** Whether a real AI provider is actually configured right now. */
  providerConfigured: boolean;
}
