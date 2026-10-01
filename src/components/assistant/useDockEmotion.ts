import { useEffect, useMemo } from "react";
import type { AssistantEmotion } from "@/assets/assistant/manifest";
import { useCharacterRuntime } from "@/lib/assistant/character";
import type { CharacterEvent, CharacterState } from "@/lib/assistant/character/types";

/**
 * Dock ↔ Character Runtime bridge (presentation only).
 * ─────────────────────────────────────────────────────
 * The dock owns NO character state of its own anymore. Real dock UI events
 * (open/close, input focus, filter results) are folded into the ONE central
 * runtime; the returned emotion is read from the runtime's authoritative
 * snapshot. Mapping:
 *   open            → DOCK_OPENED (waving greeting when the asset exists)
 *   input focused   → AWAITING_INPUT (real LISTENING)
 *   typed+matches   → THINKING expression while the real filter runs
 *   typed, no match → SURPRISED expression (genuine empty-result state)
 *   close           → DOCK_CLOSED
 * Nothing here implies AI processing — routing/tier behavior is unchanged.
 */
export function useDockEmotion(input: {
  open: boolean;
  query: string;
  hasMatches: boolean;
  hasAI: boolean;
}): AssistantEmotion {
  const { open, query, hasMatches, hasAI } = input;
  const runtime = useCharacterRuntime();
  const { send, state, expression } = runtime;

  // hasAI kept in the signature so callers don't re-shape when the real
  // engine lands; visuals never claim availability on their own.
  void hasAI;

  const wasOpen = useMemo(() => ({ current: false }), []);

  useEffect(() => {
    if (open && !wasOpen.current) {
      wasOpen.current = true;
      send({ type: "DOCK_OPENED" });
    } else if (!open && wasOpen.current) {
      wasOpen.current = false;
      send({ type: "DOCK_CLOSED" });
    }
  }, [open, send, wasOpen]);

  // Genuine dock states mapped to grounded expression overrides:
  //  - typed + matches  → THINKING while the real suggestion filter runs
  //  - typed + no match → SURPRISED (the visible empty state)
  //  - otherwise        → null (runtime state expression applies)
  const typed = query.trim().length > 0;
  const overrideExpression = !open
    ? null
    : typed && !hasMatches
      ? "SURPRISED"
      : typed && hasMatches
        ? "THINKING"
        : null;

  useEffect(() => {
    send({ type: "SET_EXPRESSION", expression: overrideExpression });
  }, [overrideExpression, send]);

  return runtime.emotion;
}

/** Re-exported event type for dock call sites (no new vocabulary). */
export type { CharacterEvent, CharacterState };
