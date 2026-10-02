/**
 * Vorzeliqzy AI Assistant — Persistent Runtime
 * ────────────────────────────────────────────
 * ONE persistent assistant runtime for the whole app: a single conversation
 * model, a single context layer, and a single message pipeline.
 *
 * Reuse (no duplicate architectures):
 *  - Assistant STATE comes from the existing character controller
 *    (`@/lib/assistant/character`), which already owns
 *    IDLE / LISTENING / THINKING / SPEAKING / SUCCESS / ERROR and drives the
 *    existing AssistantCharacter emotion system.
 *  - CONVERSATION HISTORY is persisted through the existing persistence
 *    utility (`usePersistedState` in `@/lib/persist`).
 *  - PROVIDER access goes through the existing availability seam via
 *    `./provider` (`getAIStatus` + Vite `VITE_*` env). When no provider is
 *    configured the pipeline surfaces an honest error — never a fake reply.
 *  - PLAN comes from the existing entitlement system (`usePlan`).
 *  - ROUTE comes from the existing router state; PROJECT context comes from
 *    the existing project store. Nothing is invented.
 *
 * Pipeline (exactly one):
 *   USER MESSAGE → validate → build context → THINKING → provider seam →
 *   assistant response → SUCCESS   |   honest ERROR on any genuine failure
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
import { useRouterState } from "@tanstack/react-router";
import { usePersistedState } from "@/lib/persist";
import { usePlan } from "@/lib/entitlements";
import { useOptionalCharacterRuntime } from "@/lib/assistant/character";
import type { CharacterEvent } from "@/lib/assistant/character/types";
import { getAllProjects, getCurrentProjectId } from "@/lib/project-store";
import {
  isAssistantProviderConfigured,
  requestAssistantReply,
  type AssistantProviderResult,
} from "./provider";
import type {
  AssistantActionMetadata,
  AssistantContext,
  AssistantMessage,
  AssistantState,
} from "./types";

/** Persistence key for the single conversation stream. */
const CONVERSATION_KEY = "vorzeliqzy.assistant.conversation.v1";
/** Hard cap so the persisted conversation can never grow unbounded. */
const MAX_MESSAGES = 100;
/** How many prior turns are sent to the provider as context. */
const HISTORY_TURNS = 12;

/** Maps the current route to an honest, human-readable studio/editor area. */
function detectArea(pathname: string): string {
  if (pathname.startsWith("/edit")) return "Video Studio";
  if (pathname.startsWith("/ai-editor")) return "AI Editor";
  if (pathname.startsWith("/photo-edit")) return "Photo Studio";
  if (pathname.startsWith("/animation")) return "Animation Studio";
  if (pathname.startsWith("/audio")) return "Audio Studio";
  if (pathname.startsWith("/present")) return "AI Present";
  if (pathname.startsWith("/record")) return "Recorder";
  if (pathname.startsWith("/storyboard")) return "Storyboard";
  if (pathname.startsWith("/projects")) return "Projects";
  return "Vorzeliqzy";
}

function summarizeContext(context: AssistantContext): string {
  const project = context.projectName ?? "no project selected";
  return [
    `area=${context.area}`,
    `route=${context.route}`,
    `plan=${context.planTier}`,
    `project=${project}`,
    `provider_configured=${context.providerConfigured ? "yes" : "no"}`,
  ].join(", ");
}

export interface AssistantRuntimeValue {
  /** Single assistant lifecycle state (IDLE/LISTENING/THINKING/SPEAKING/SUCCESS/ERROR). */
  state: AssistantState;
  /** True while a real provider-backed request is in flight. */
  isThinking: boolean;
  /** The persisted conversation, oldest first. */
  messages: AssistantMessage[];
  /** Current honest context snapshot. */
  context: AssistantContext;
  /** True only when a real AI provider is actually configured. */
  providerConfigured: boolean;
  /** True when browser storage is reachable (false = history won't persist). */
  persistenceAvailable: boolean;
  /**
   * ONE pipeline: validate → context → THINKING → provider seam → reply →
   * SUCCESS/ERROR. Resolves true when a real reply was produced.
   */
  sendMessage: (text: string) => Promise<boolean>;
  /** Clear the persisted conversation (local only). */
  clearConversation: () => void;
}

const AssistantRuntimeContext = createContext<AssistantRuntimeValue | null>(null);

export function AssistantRuntimeProvider({ children }: { children: ReactNode }) {
  // Authoritative assistant state — the existing character controller.
  const character = useOptionalCharacterRuntime();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const plan = usePlan();

  const [messages, setMessages] = usePersistedState<AssistantMessage[]>(CONVERSATION_KEY, []);
  const [project, setProject] = useState<{ id: string | null; name: string | null }>({
    id: null,
    name: null,
  });
  // Last-resort mirror used ONLY if the character runtime is absent, so the
  // runtime never invents a second authoritative controller.
  const [fallbackState, setFallbackState] = useState<AssistantState>("IDLE");
  const [persistenceAvailable, setPersistenceAvailable] = useState(true);
  const busyRef = useRef(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Selected project context — read on the client from the existing store only
  // when a project is actually selected. Nothing is fabricated.
  useEffect(() => {
    try {
      const id = getCurrentProjectId();
      const meta = id ? getAllProjects().find((m) => m.id === id) : undefined;
      setProject({ id: id ?? null, name: meta?.name ?? null });
    } catch {
      setProject({ id: null, name: null });
    }
  }, [pathname]);

  // Detect whether browser storage is actually usable, so a persistence failure
  // can be reported honestly instead of silently losing history.
  useEffect(() => {
    try {
      const probe = "__vz_assistant_probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      setPersistenceAvailable(true);
    } catch {
      setPersistenceAvailable(false);
    }
  }, []);

  useEffect(
    () => () => {
      if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
    },
    [],
  );

  const providerConfigured = useMemo(() => isAssistantProviderConfigured(), []);

  /** Fold a real event into the character controller, or the fallback mirror. */
  const emit = useCallback(
    (event: CharacterEvent) => {
      if (character) {
        character.send(event);
        return;
      }
      if (event.type === "AI_STARTED") {
        if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
        setFallbackState("THINKING");
      } else if (event.type === "AI_ENDED") {
        setFallbackState(event.ok ? "SUCCESS" : "ERROR");
        if (fallbackTimerRef.current) clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = setTimeout(() => setFallbackState("IDLE"), 2400);
      }
    },
    [character],
  );

  const state: AssistantState = character ? character.state : fallbackState;

  const context = useMemo<AssistantContext>(
    () => ({
      route: pathname,
      area: detectArea(pathname),
      projectId: project.id,
      projectName: project.name,
      planTier: plan.tier,
      providerConfigured,
    }),
    [pathname, project.id, project.name, plan.tier, providerConfigured],
  );

  const append = useCallback(
    (partial: Omit<AssistantMessage, "id" | "timestamp">) => {
      const message: AssistantMessage = {
        ...partial,
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => {
        const next = [...prev, message];
        return next.length > MAX_MESSAGES ? next.slice(next.length - MAX_MESSAGES) : next;
      });
    },
    [setMessages],
  );

  const sendMessage = useCallback(
    async (raw: string): Promise<boolean> => {
      const text = raw.trim();

      // ── validate ──
      if (!text) {
        append({
          role: "system",
          text: "Enter a message before sending.",
          status: "error",
          action: { kind: "error", label: "empty_message" },
        });
        return false;
      }
      if (busyRef.current) return false;
      busyRef.current = true;

      append({ role: "user", text, status: "complete" });

      const snapshot = context;
      const history = messages
        .filter(
          (m) =>
            (m.role === "user" || m.role === "assistant") && m.status === "complete",
        )
        .slice(-HISTORY_TURNS)
        .map((m) => ({
          role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
          text: m.text,
        }));

      // ── THINKING: only a real provider-backed operation may set this ──
      emit({ type: "AI_STARTED" });

      let result: AssistantProviderResult;
      try {
        result = await requestAssistantReply({
          message: text,
          history,
          contextSummary: summarizeContext(snapshot),
        });
      } catch {
        result = {
          ok: false,
          reason: "request_failed",
          message:
            "The AI request failed unexpectedly before a reply arrived. Nothing was generated.",
        };
      }

      if (result.ok) {
        // ── assistant response → SUCCESS ──
        append({ role: "assistant", text: result.text, status: "complete" });
        emit({ type: "AI_ENDED", ok: true });
        busyRef.current = false;
        return true;
      }

      // ── honest ERROR (unavailable / request failed / malformed) ──
      const action: AssistantActionMetadata = { kind: "error", label: result.reason };
      append({ role: "assistant", text: result.message, status: "error", action });
      if (!persistenceAvailable) {
        append({
          role: "system",
          text: "Conversation history can't be saved in this browser, so this chat is session-only.",
          status: "error",
          action: { kind: "error", label: "persistence_unavailable" },
        });
      }
      emit({ type: "AI_ENDED", ok: false });
      busyRef.current = false;
      return false;
    },
    [append, context, messages, persistenceAvailable, emit],
  );

  const clearConversation = useCallback(() => setMessages([]), [setMessages]);

  const value = useMemo<AssistantRuntimeValue>(
    () => ({
      state,
      isThinking: state === "THINKING",
      messages,
      context,
      providerConfigured,
      persistenceAvailable,
      sendMessage,
      clearConversation,
    }),
    [
      state,
      messages,
      context,
      providerConfigured,
      persistenceAvailable,
      sendMessage,
      clearConversation,
    ],
  );

  return (
    <AssistantRuntimeContext.Provider value={value}>{children}</AssistantRuntimeContext.Provider>
  );
}

export function useAssistantRuntime(): AssistantRuntimeValue {
  const ctx = useContext(AssistantRuntimeContext);
  if (!ctx) {
    throw new Error(
      "useAssistantRuntime requires <AssistantRuntimeProvider> (mounted in the root route).",
    );
  }
  return ctx;
}
