/**
 * Vorzeliqzy — Assistant UI barrel
 * ────────────────────────────────
 * Presentation-layer exports for the AI Assistant character foundation.
 * Visual UI only; no AI provider, memory, or entitlement logic lives here.
 * Central runtime state lives in src/lib/assistant/character (single owner).
 */
export { AssistantCharacter } from "./AssistantCharacter";
export type { AssistantCharacterProps } from "./AssistantCharacter";
export { useDockEmotion } from "./useDockEmotion";
export { CharacterRuntimeProvider, useCharacterRuntime } from "@/lib/assistant/character";
export type { CharacterRuntimeValue } from "@/lib/assistant/character";
/** ONE persistent assistant runtime (conversation + context + pipeline). */
export { AssistantRuntimeProvider, useAssistantRuntime } from "@/lib/assistant/runtime";
export type { AssistantRuntimeValue } from "@/lib/assistant/runtime";
