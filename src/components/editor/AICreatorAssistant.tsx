import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, Bot, User, RotateCcw } from "lucide-react";
import { useAssistantRuntime } from "@/lib/assistant/runtime";

/**
 * Vorzeliqzy — AI Assistant (editor panel)
 * ────────────────────────────────────────
 * The scripted/demo response table that used to live here has been REMOVED.
 * This panel now renders the ONE persistent assistant runtime: messages are
 * shown immediately, THINKING reflects a real provider-backed request, and the
 * reply is either real assistant text or an honest error (provider not
 * configured, request failed, malformed response). No fake results.
 *
 * Entitlement is unchanged — the surrounding feature registry still gates this
 * panel at premium_plus.
 */

const SUGGESTED_PROMPTS = [
  "Make this section faster",
  "Find the boring parts",
  "Make the captions easier to read",
  "Give this a more cinematic look",
];

export default function AICreatorAssistant() {
  const assistant = useAssistantRuntime();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [assistant.messages, assistant.isThinking]);

  const send = (text: string) => {
    if (assistant.isThinking) return;
    void assistant.sendMessage(text);
    setInput("");
  };

  const hasHistory = assistant.messages.length > 0;

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-600/20 flex items-center justify-center">
            <Sparkles size={16} className="text-amber-400" />
          </div>
          <span className="text-white font-semibold text-sm">AI Assistant</span>
        </div>
        <div className="flex items-center gap-2">
          {hasHistory && (
            <button
              type="button"
              onClick={assistant.clearConversation}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[9px] text-gray-500 hover:text-amber-400 transition-colors"
              aria-label="Clear conversation"
            >
              <RotateCcw size={10} /> Clear
            </button>
          )}
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400 font-medium">
            PREMIUM+
          </span>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
        {!hasHistory && (
          <div className="flex gap-2">
            <div className="w-6 h-6 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0 mt-0.5">
              <Bot size={12} className="text-amber-400" />
            </div>
            <div className="max-w-[85%] rounded-xl px-3 py-2 text-[11px] leading-relaxed whitespace-pre-line bg-[#111] text-gray-300 border border-[#222]">
              {assistant.providerConfigured
                ? "Hi! I'm the Vorzeliqzy assistant. Ask me anything about your edit and I'll reply from the connected AI provider."
                : "Hi! I'm the Vorzeliqzy assistant. No AI provider is connected yet, so I can't generate replies — connect one in Settings → Environment to enable real responses. Nothing is simulated."}
            </div>
          </div>
        )}

        {assistant.messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role !== "user" && (
              <div className="w-6 h-6 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <Bot size={12} className="text-amber-400" />
              </div>
            )}
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2 text-[11px] leading-relaxed whitespace-pre-line ${
                msg.role === "user"
                  ? "bg-amber-500/20 text-amber-100 border border-amber-500/20"
                  : msg.status === "error"
                    ? "bg-amber-500/[0.07] text-amber-200 border border-amber-500/25"
                    : "bg-[#111] text-gray-300 border border-[#222]"
              }`}
            >
              {msg.text}
            </div>
            {msg.role === "user" && (
              <div className="w-6 h-6 rounded-full bg-blue-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <User size={12} className="text-blue-400" />
              </div>
            )}
          </div>
        ))}

        {assistant.isThinking && (
          <div className="flex gap-2">
            <div className="w-6 h-6 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0">
              <Bot size={12} className="text-amber-400" />
            </div>
            <div className="bg-[#111] border border-[#222] rounded-xl px-3 py-2 flex gap-1">
              <span
                className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-bounce"
                style={{ animationDelay: "0ms" }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-bounce"
                style={{ animationDelay: "150ms" }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-bounce"
                style={{ animationDelay: "300ms" }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Suggested prompts */}
      {!hasHistory && (
        <div className="px-3 pb-2">
          <p className="text-[9px] text-gray-500 uppercase tracking-wider mb-1.5">Try asking</p>
          <div className="flex flex-wrap gap-1">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => send(p)}
                className="px-2 py-1 rounded-lg text-[10px] bg-[#111] border border-[#222] text-gray-400 hover:text-amber-400 hover:border-amber-500/30 transition-all"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-3 border-t border-[#222]">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(input)}
            placeholder="Ask about your edit..."
            className="flex-1 bg-[#111] border border-[#222] rounded-xl px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-amber-500/50 focus:outline-none"
          />
          <button
            onClick={() => send(input)}
            disabled={!input.trim() || assistant.isThinking}
            className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 hover:bg-amber-500/30 disabled:opacity-40 transition-all"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
