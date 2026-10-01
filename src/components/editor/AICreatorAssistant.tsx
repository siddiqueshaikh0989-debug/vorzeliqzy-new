import { useState, useRef, useEffect } from "react";
import { useEditor } from "./EditorContext";
import { MessageCircle, Send, Sparkles, Bot, User, RotateCcw } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

const SUGGESTED_PROMPTS = [
  "Make this section faster",
  "Find the boring parts",
  "Make the captions easier to read",
  "Give this a more cinematic look",
  "Find the strongest moment",
  "Add energy to the middle section",
  "Suggest better transitions",
  "Improve audio balance",
];

const AI_RESPONSES: Record<string, string> = {
  "make this section faster": "I've analyzed the timeline from 00:12 to 00:22. The pacing slows down because three clips run 3-4 seconds each. I suggest trimming each by 30-40% and tightening the transitions. This would reduce the section from 10s to 6s and match the energy of your opening.\n\n**Suggested actions:**\n• Trim clip_03 from 3.8s → 2.5s\n• Trim clip_04 from 4.1s → 2.8s\n• Trim clip_05 from 3.5s → 2.2s\n• Change transitions from dissolve to cut",
  "find the boring parts": "I detected 2 sections with low engagement potential:\n\n1. **00:12 - 00:18** — Repetitive similar shots with no camera movement\n2. **00:25 - 00:28** — Static scene with no audio or visual change\n\nI recommend either trimming these sections or adding motion/effects to maintain viewer interest.",
  "make the captions easier to read": "I found 2 caption segments with readability issues:\n\n• **00:08** — White text over bright sky (contrast ratio: 2.1:1, below 4.5:1 minimum)\n• **00:22** — Light text over white background\n\n**Recommended fixes:**\n• Add dark caption background (80% opacity)\n• Add text shadow with 2px offset\n• Move captions to lower safe area",
  "give this a more cinematic look": "To give your edit a more cinematic feel, I suggest:\n\n• **Color:** Add subtle warm highlights + cool shadows (orange-teal split)\n• **Aspect:** Switch to 2.35:1 letterbox for wide-screen feel\n• **Speed:** Add subtle speed ramping on key moments\n• **Grain:** Add light film grain (15% intensity)\n• **Vignette:** Add subtle dark vignette\n\nAll changes are non-destructive and can be adjusted individually.",
  "find the strongest moment": "Your strongest moment is at **00:19 - 00:23**:\n• Highest visual variety (3 different angles)\n• Music peaks with beat drop\n• Natural camera movement creates energy\n\n**Recommendation:** Consider using this as your opening hook or making it the climax. Moving it earlier could improve viewer retention.",
  "add energy to the middle section": "The middle section (00:10 - 00:22) needs more energy. Here's my plan:\n\n• Add shake effect to 2 key clips\n• Introduce flash transition at 00:15\n• Speed ramp clip_04 from 1x to 1.5x\n• Add beat-synced zoom on accent beats\n\nThese changes would increase the perceived pace without shortening the content.",
  "suggest better transitions": "Based on camera movement and scene content, I recommend:\n\n• 00:08 → 00:12: **Zoom transition** (both scenes have forward motion)\n• 00:15 → 00:18: **Whip pan** (matching horizontal movement)\n• 00:22 → 00:25: **Dissolve** (mood shift)\n• 00:28 → 00:30: **Flash cut** (energy climax)\n\nWant me to apply these transitions?",
  "improve audio balance": "Audio analysis found:\n\n• Narration peaks at -3dB (good)\n• Music dips too low during narration (−18dB → -12dB recommended)\n• No audio present from 00:25-00:28 (dead air)\n\n**Suggested fixes:**\n• Add audio ducking: music ducks 6dB when narration is active\n• Add ambient sound or music continuation to the dead section\n• Normalize overall loudness to -14 LUFS",
};

function getAIResponse(input: string): string {
  const lower = input.toLowerCase().trim();
  for (const [key, response] of Object.entries(AI_RESPONSES)) {
    if (lower.includes(key) || key.includes(lower.slice(0, 15))) return response;
  }
  return `I've analyzed your request: "${input}"\n\nI can help with pacing, audio, visual consistency, captions, transitions, effects, and overall editing. Try asking me specific questions like:\n\n• "Make this section faster"\n• "Find the boring parts"\n• "Give this a cinematic look"\n• "Improve audio balance"`;
}

export default function AICreatorAssistant() {
  const { setActivePanel } = useEditor();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! I'm your Vorzeliqzy AI editing assistant. I can analyze your project, suggest improvements, and help optimize your edit.\n\nAsk me anything about your timeline, pacing, audio, visuals, or style.",
      timestamp: "now",
    },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const send = (text: string) => {
    if (!text.trim()) return;
    const userMsg: Message = { id: `u-${Date.now()}`, role: "user", text: text.trim(), timestamp: "now" };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      const response = getAIResponse(text);
      const aiMsg: Message = { id: `a-${Date.now()}`, role: "assistant", text: response, timestamp: "now" };
      setMessages((prev) => [...prev, aiMsg]);
      setTyping(false);
    }, 800 + Math.random() * 600);
  };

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
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400 font-medium">PREMIUM+</span>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            {msg.role === "assistant" && (
              <div className="w-6 h-6 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <Bot size={12} className="text-amber-400" />
              </div>
            )}
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2 text-[11px] leading-relaxed whitespace-pre-line ${
                msg.role === "user"
                  ? "bg-amber-500/20 text-amber-100 border border-amber-500/20"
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
        {typing && (
          <div className="flex gap-2">
            <div className="w-6 h-6 rounded-full bg-amber-500/15 flex items-center justify-center shrink-0">
              <Bot size={12} className="text-amber-400" />
            </div>
            <div className="bg-[#111] border border-[#222] rounded-xl px-3 py-2 flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          </div>
        )}
      </div>

      {/* Suggested prompts */}
      {messages.length <= 1 && (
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
            disabled={!input.trim() || typing}
            className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 hover:bg-amber-500/30 disabled:opacity-40 transition-all"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
