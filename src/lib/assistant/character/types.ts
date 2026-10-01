/**
 * Vorzeliqzy AI Assistant — Character Runtime vocabulary
 * ───────────────────────────────────────────────────────
 * ONE authoritative vocabulary for the whole app. The state controller in
 * controller.ts is the ONLY writer; components and event emitters only read
 * or push real events. No other module may own character state.
 */

/** Core character lifecycle state — driven ONLY by real underlying events. */
export type CharacterState =
  | "IDLE" // resting; ambient blink only
  | "LISTENING" // a real input surface is focused/open and awaiting user input
  | "THINKING" // a REAL processing operation is running (real work, not scripts)
  | "SPEAKING" // REAL speech audio is actually playing
  | "SUCCESS" // a real operation the runtime observed genuinely completed
  | "ERROR"; // a real failure was observed

/** Visual expression. Mapped 1:1 to artwork via the asset manifest. */
export type CharacterExpression =
  "NEUTRAL" | "HAPPY" | "SAD" | "SURPRISED" | "THINKING" | "ANGRY" | "SMILE" | "WAVING";

/**
 * The only inputs the runtime accepts. Each variant carries the minimal
 * real-world facts that justify it — the controller refuses to enter a
 * state without the corresponding real trigger.
 */
export type CharacterEvent =
  | { type: "AI_AVAILABILITY"; aiConfigured: boolean }
  | { type: "DOCK_OPENED" }
  | { type: "DOCK_CLOSED" }
  | { type: "AWAITING_INPUT" } // an input surface became active (e.g. input focus)
  | { type: "INPUT_SETTLED" } // input surface no longer active (blur/cleared)
  | { type: "AI_STARTED" } // a real provider-backed operation began
  | { type: "AI_ENDED"; ok: boolean } // that operation finished (real outcome)
  | { type: "SPEECH_STARTED" } // real TTS audio actually started playing
  | { type: "SPEECH_PAUSED" }
  | { type: "SPEECH_RESUMED" }
  | { type: "SPEECH_ENDED" }
  | {
      /**
       * Hold a specific expression while a REAL, currently-visible condition
       * exists (e.g. the dock's genuine empty-results state → SURPRISED).
       * The controller clears it on any state change; `null` releases it.
       * This is not free-form decoration — emitters pass only grounded states.
       */
      type: "SET_EXPRESSION";
      expression: CharacterExpression | null;
    };

/** Immutable snapshot the React layer renders from. */
export interface CharacterSnapshot {
  state: CharacterState;
  expression: CharacterExpression;
  /** True while the blink layer is active (only when the blink asset exists). */
  blinking: boolean;
  /** Ticks up whenever the snapshot changes (stable identity for effects). */
  rev: number;
}
