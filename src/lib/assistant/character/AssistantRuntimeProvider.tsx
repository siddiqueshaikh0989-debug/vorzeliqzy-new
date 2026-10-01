/**
 * Vorzeliqzy AI Assistant — Character Runtime (React binding)
 * ───────────────────────────────────────────────────────────
 * The single way any React component reads or drives the character. Owns
 * exactly ONE controller instance and ONE optional TTS session. Providing
 * this at the app shell level keeps dock instance count irrelevant — there
 * is still only one authoritative character state.
 *
 * Honesty invariants (enforced structurally):
 *  - `beginAIWork()` may only be called with a real provider-backed async
 *    operation; the controller maps it to THINKING and its real outcome to
 *    SUCCESS/ERROR. Nothing here generates fake operations.
 *  - SPEAKING is only ever entered from the real Web Speech onstart event.
 *  - When artwork is absent, `hasArtwork` is false and renderers show the
 *    existing honest placeholder — animation claims stay gated on this.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createCharacterController, expressionToEmotion } from "./controller";
import { usePageVisibility, useReducedMotion } from "./environment";
import { speak, stopSpeaking, type SpeakOptions } from "./speech";
import type {
  CharacterEvent,
  CharacterExpression,
  CharacterSnapshot,
  CharacterState,
} from "./types";
import { ASSISTANT_ASSETS } from "@/assets/assistant/manifest";

export interface CharacterRuntimeValue {
  snapshot: CharacterSnapshot;
  state: CharacterState;
  expression: CharacterExpression;
  /** Manifest emotion to render (expression → artwork filename). */
  emotion: ReturnType<typeof expressionToEmotion>;
  /** Drive the controller with a real event. */
  send: (event: CharacterEvent) => void;
  /**
   * Run a REAL AI operation under THINKING → SUCCESS/ERROR semantics.
   * The operation must be genuine; the runtime never invents one.
   */
  runAIWork: <T>(operation: () => Promise<T>) => Promise<T | undefined>;
  /**
   * Speak text via the real browser TTS engine (SPEAKING on real onstart).
   * Returns whether real audio actually played.
   */
  speak: (options: SpeakOptions) => Promise<boolean>;
  /** Stop any current speech (also emitted on unmount/dock close). */
  stopSpeaking: () => void;
  /** True only when real artwork files are present for every core state. */
  hasArtwork: boolean;
}

const CharacterRuntimeContext = createContext<CharacterRuntimeValue | null>(null);

export function CharacterRuntimeProvider({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  const visible = usePageVisibility();

  const [snapshot, setSnapshot] = useState<CharacterSnapshot>({
    state: "IDLE",
    expression: "NEUTRAL",
    blinking: false,
    rev: 0,
  });

  const controllerRef = useRef<ReturnType<typeof createCharacterController> | null>(null);
  const speakingRef = useRef(false);

  // ONE controller for the whole app (provider is mounted once in AppShell).
  if (!controllerRef.current) {
    controllerRef.current = createCharacterController({
      dockOpen: false,
      aiConfigured: false,
      reducedMotion,
      visible,
      onUpdate: setSnapshot,
    });
  }

  const controller = controllerRef.current;

  // Environment changes fold into the controller.
  useEffect(() => {
    controller.setEnvironment({ reducedMotion, visible });
  }, [controller, reducedMotion, visible]);

  // Unmount: release all timers and stop any real audio session.
  useEffect(() => {
    const c = controller;
    return () => {
      speakingRef.current = false;
      stopSpeaking((event) => c.send(event));
      c.dispose();
    };
  }, [controller]);

  const send = useCallback(
    (event: CharacterEvent) => {
      controller.send(event);
    },
    [controller],
  );

  const stopSpeakingLocal = useCallback(() => {
    speakingRef.current = false;
    stopSpeaking((event) => controller.send(event));
  }, [controller]);

  const runAIWork = useCallback(
    async <T,>(operation: () => Promise<T>): Promise<T | undefined> => {
      if (speakingRef.current) stopSpeakingLocal();
      controller.send({ type: "AI_STARTED" });
      try {
        return await operation();
      } catch {
        controller.send({ type: "AI_ENDED", ok: false });
        return undefined;
      }
      // Success path: callers emit AI_ENDED { ok:true } when their real work
      // genuinely completes, so we don't guess the outcome here.
    },
    [controller, stopSpeakingLocal],
  );

  const speakText = useCallback(
    async (options: SpeakOptions): Promise<boolean> => {
      const result = await speak(options, (event) => controller.send(event));
      speakingRef.current = result.spoken;
      return result.spoken;
    },
    [controller],
  );

  const hasArtwork = useMemo(() => Object.values(ASSISTANT_ASSETS).every((a) => a.available), []);

  const value = useMemo<CharacterRuntimeValue>(
    () => ({
      snapshot,
      state: snapshot.state,
      expression: snapshot.expression,
      emotion: expressionToEmotion(snapshot.expression),
      send,
      runAIWork,
      speak: speakText,
      stopSpeaking: stopSpeakingLocal,
      hasArtwork,
    }),
    [snapshot, send, runAIWork, speakText, stopSpeakingLocal, hasArtwork],
  );

  return (
    <CharacterRuntimeContext.Provider value={value}>{children}</CharacterRuntimeContext.Provider>
  );
}

export function useCharacterRuntime(): CharacterRuntimeValue {
  const ctx = useContext(CharacterRuntimeContext);
  if (!ctx) {
    throw new Error(
      "useCharacterRuntime requires <CharacterRuntimeProvider> (mounted in AppShell).",
    );
  }
  return ctx;
}

/** For renderers that may live outside the provider (renders neutral). */
export function useOptionalCharacterRuntime(): CharacterRuntimeValue | null {
  return useContext(CharacterRuntimeContext);
}
