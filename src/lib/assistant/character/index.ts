export { createCharacterController, expressionToEmotion } from "./controller";
export type { CharacterController } from "./controller";
export {
  CharacterRuntimeProvider,
  useCharacterRuntime,
  useOptionalCharacterRuntime,
  type CharacterRuntimeValue,
} from "./AssistantRuntimeProvider";
export {
  speak,
  stopSpeaking,
  pickVoice,
  getVoices,
  supportedLanguages,
  type SpeakOptions,
  type SpeakResult,
  type AssistantVoice,
} from "./speech";
export { useReducedMotion, usePageVisibility } from "./environment";
export type {
  CharacterEvent,
  CharacterExpression,
  CharacterSnapshot,
  CharacterState,
} from "./types";
