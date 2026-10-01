import { ASSISTANT_ASSETS, type AssistantEmotion } from "@/assets/assistant/manifest";
import type {
  CharacterEvent,
  CharacterExpression,
  CharacterSnapshot,
  CharacterState,
} from "./types";

/**
 * Vorzeliqzy AI Assistant — Character State Controller
 * ─────────────────────────────────────────────────────
 * The ONE authoritative character state for the whole app. Components and
 * event emitters feed REAL events in; everything else reads snapshots.
 * The controller never invents processing, speech, or success on its own:
 *
 *  - THINKING   requires `aiStarted` by a real provider-backed operation.
 *  - SPEAKING   requires `speechStarted` by real TTS audio playback.
 *  - SUCCESS/ERROR arrive only via `AI_ENDED { ok }` from that real operation.
 *  - LISTENING  reflects a genuinely active input surface, not decoration.
 *
 * Timing/blink is presentation detail kept here so every renderer agrees.
 */

/** Expression for each core state when no more specific one applies. */
const STATE_EXPRESSION: Record<CharacterState, CharacterExpression> = {
  IDLE: "NEUTRAL",
  LISTENING: "NEUTRAL",
  THINKING: "THINKING",
  SPEAKING: "NEUTRAL",
  SUCCESS: "SMILE",
  ERROR: "SAD",
};

/** How long SUCCESS/ERROR hold before returning to the prior state (ms). */
const OUTCOME_HOLD_MS = 2400;

/** Blink cadence bounds (ms). Randomized so the loop never looks mechanical. */
const BLINK_MIN_MS = 2600;
const BLINK_MAX_MS = 6200;
/** How long the blink layer stays visible (ms). */
const BLINK_DURATION_MS = 140;

interface ControllerInput {
  /** Whether the dock panel is open (drives greeting + listening). */
  dockOpen: boolean;
  /** Whether a real AI backend is configured (from getAIStatus()). */
  aiConfigured: boolean;
  /** Honors prefers-reduced-motion (no ambient blink loops). */
  reducedMotion: boolean;
  /** True when the tab is visible; pauses all timing when false. */
  visible: boolean;
  /** Called with the latest snapshot whenever it changes. */
  onUpdate: (snapshot: CharacterSnapshot) => void;
}

export function createCharacterController(input: ControllerInput) {
  let state: CharacterState = "IDLE";
  let expression: CharacterExpression = "NEUTRAL";
  let blinking = false;

  /** Dock-open greeting sequence handle. */
  let greetTimer: ReturnType<typeof setTimeout> | null = null;
  /** SUCCESS/ERROR → previous state hold timer. */
  let outcomeTimer: ReturnType<typeof setTimeout> | null = null;
  /** Next scheduled blink timer. */
  let blinkTimer: ReturnType<typeof setTimeout> | null = null;
  /** End of the currently active blink. */
  let blinkEndTimer: ReturnType<typeof setTimeout> | null = null;

  /** Last state to restore after SUCCESS/ERROR hold. */
  let restoreState: CharacterState = "IDLE";

  let rev = 0;
  let disposed = false;

  /** Grounded expression override (SET_EXPRESSION); cleared on state change. */
  let override: CharacterExpression | null = null;

  const ambient = () => !input.reducedMotion && input.visible;

  function emit() {
    if (disposed) return;
    rev += 1;
    input.onUpdate({ state, expression, blinking, rev });
  }

  /** Recomputes the visible expression = override ?? state mapping. */
  function applyExpression() {
    expression = override ?? STATE_EXPRESSION[state];
  }

  function clearTimer(t: ReturnType<typeof setTimeout> | null) {
    if (t) clearTimeout(t);
  }

  /* ── Blink scheduling (asset-gated) ────────────────────────────────── */

  function clearBlink() {
    clearTimer(blinkTimer);
    clearTimer(blinkEndTimer);
    blinkTimer = null;
    blinkEndTimer = null;
    if (blinking) {
      blinking = false;
      emit();
    }
  }

  function startBlink() {
    if (disposed) return;
    blinking = true;
    emit();
    blinkEndTimer = setTimeout(() => {
      blinking = false;
      emit();
      scheduleBlink();
    }, BLINK_DURATION_MS);
  }

  function scheduleBlink() {
    if (disposed) return;
    clearTimer(blinkTimer);
    blinkTimer = null;
    if (!canBlink()) return;
    const wait = BLINK_MIN_MS + Math.random() * (BLINK_MAX_MS - BLINK_MIN_MS);
    blinkTimer = setTimeout(startBlink, wait);
  }

  /** Blink is real only when the supplied blink artwork actually exists. */
  function canBlink(): boolean {
    return ambient() && state === "IDLE" && ASSISTANT_ASSETS.blink.available;
  }

  function refreshBlinkLoop() {
    if (canBlink()) {
      if (!blinkTimer && !blinking) scheduleBlink();
    } else {
      clearBlink();
    }
  }

  /* ── Expression resolution ─────────────────────────────────────────── */

  function setState(next: CharacterState) {
    state = next;
    override = null; // any state change supersedes a grounded override
    applyExpression();
    refreshBlinkLoop();
    emit();
  }

  /* ── Event folding ─────────────────────────────────────────────────── */

  function send(event: CharacterEvent): void {
    if (disposed) return;
    switch (event.type) {
      case "AI_AVAILABILITY":
        // Availability never performs animation by itself.
        return;

      case "DOCK_OPENED": {
        clearTimer(outcomeTimer);
        outcomeTimer = null;
        // A focused input can fire (autoFocus) before this event arrives;
        // genuine listening is never downgraded by the open itself.
        if (state === "LISTENING") return;
        // Greeting uses the real waving asset only when it exists.
        if (ASSISTANT_ASSETS.waving.available && ambient()) {
          state = "IDLE";
          override = "WAVING";
          applyExpression();
          refreshBlinkLoop();
          emit();
          clearTimer(greetTimer);
          greetTimer = setTimeout(() => {
            if (state === "IDLE" && override === "WAVING") {
              override = null;
              applyExpression();
              emit();
              refreshBlinkLoop();
            }
          }, 1400);
        } else {
          setState("IDLE");
        }
        return;
      }

      case "DOCK_CLOSED": {
        clearTimer(greetTimer);
        greetTimer = null;
        setState("IDLE");
        return;
      }

      case "AWAITING_INPUT": {
        // Real listening: a genuine input surface is active.
        if (state === "THINKING" || state === "SPEAKING") return;
        clearTimer(outcomeTimer);
        outcomeTimer = null;
        setState("LISTENING");
        return;
      }

      case "INPUT_SETTLED": {
        if (state === "LISTENING") setState("IDLE");
        return;
      }

      case "AI_STARTED": {
        // Only a real provider-backed operation may drive THINKING.
        clearTimer(outcomeTimer);
        outcomeTimer = null;
        clearTimer(greetTimer);
        greetTimer = null;
        setState("THINKING");
        return;
      }

      case "AI_ENDED": {
        // A real outcome observed for the THINKING operation.
        if (state !== "THINKING") return;
        clearTimer(blinkEndTimer);
        restoreState = "IDLE";
        setState(event.ok ? "SUCCESS" : "ERROR");
        clearTimer(outcomeTimer);
        outcomeTimer = setTimeout(() => {
          outcomeTimer = null;
          if (state === "SUCCESS" || state === "ERROR") setState(restoreState);
        }, OUTCOME_HOLD_MS);
        return;
      }

      case "SPEECH_STARTED": {
        if (state === "THINKING") return;
        clearTimer(outcomeTimer);
        outcomeTimer = null;
        setState("SPEAKING");
        return;
      }

      case "SPEECH_PAUSED":
      case "SPEECH_RESUMED":
        // Playback continuity is handled by the TTS service's own state;
        // the character simply remains SPEAKING while audio is active.
        return;

      case "SPEECH_ENDED": {
        if (state === "SPEAKING") setState("IDLE");
        return;
      }

      case "SET_EXPRESSION": {
        // Grounded overrides only: they hold while the emitter's real
        // condition is true and are cleared by any state change.
        if (override === event.expression) return;
        override = event.expression;
        applyExpression();
        refreshBlinkLoop();
        emit();
        return;
      }
    }
  }

  /* ── Environment changes ───────────────────────────────────────────── */

  function setEnvironment(
    next: Partial<Pick<ControllerInput, "reducedMotion" | "visible" | "dockOpen" | "aiConfigured">>,
  ) {
    if (next.visible !== undefined || next.reducedMotion !== undefined) {
      if (!ambient()) clearBlink();
      else refreshBlinkLoop();
      if (next.visible === false) {
        // Tab hidden: hold position without timers; resumes on visibility.
        clearTimer(blinkTimer);
        blinkTimer = null;
      }
    }
    if (next.dockOpen === false && (state === "LISTENING" || state === "IDLE")) {
      setState("IDLE");
    }
  }

  /** Initial emission so subscribers render from a real snapshot. */
  emit();

  return {
    send,
    setEnvironment,
    dispose() {
      disposed = true;
      clearTimer(greetTimer);
      clearTimer(outcomeTimer);
      clearTimer(blinkTimer);
      clearTimer(blinkEndTimer);
      greetTimer = outcomeTimer = blinkTimer = blinkEndTimer = null;
    },
  };
}

export type CharacterController = ReturnType<typeof createCharacterController>;

/** Expression → manifest emotion mapping (single source for renderers). */
export function expressionToEmotion(expression: CharacterExpression): AssistantEmotion {
  switch (expression) {
    case "NEUTRAL":
      return "neutral";
    case "HAPPY":
      return "happy";
    case "SAD":
      return "sad";
    case "SURPRISED":
      return "surprised";
    case "THINKING":
      return "thinking";
    case "ANGRY":
      return "angry";
    case "SMILE":
      return "smile";
    case "WAVING":
      return "waving";
  }
}
