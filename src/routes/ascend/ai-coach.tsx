import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Sparkles,
  Send,
  Camera,
  TrendingUp,
  Target,
  Star,
  ChevronRight,
  MessageSquare,
  Lightbulb,
  Clock,
  Zap,
  Crown,
} from "lucide-react";
import { AscendAppShell as AppShell, AscendScreenHeader as ScreenHeader } from "@/components/ascend/AppShell";
import { useState } from "react";

export const Route = createFileRoute("/ascend/ai-coach")({
  head: () => ({ meta: [{ title: "AI Coach — Ascend" }] }),
  component: AiCoachScreen,
});

interface ChatMessage {
  role: "user" | "coach";
  text: string;
}

const initialMessages: ChatMessage[] = [
  {
    role: "coach",
    text: "Welcome back! I've been analyzing your recent progress. Your consistency this week has been impressive — 12 days strong! Let me share some personalized insights.",
  },
  {
    role: "coach",
    text: "Based on your last face scan, your skin hydration has improved 8%. The SPF routine is working. I'd recommend adding a night serum to boost recovery while you sleep.",
  },
];

const quickActions = [
  { label: "Skincare advice", icon: Sparkles },
  { label: "Style tips", icon: Crown },
  { label: "Challenge help", icon: Target },
  { label: "Progress review", icon: TrendingUp },
];

function ChatInterface() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");

  const sendMessage = () => {
    if (!input.trim()) return;
    setMessages([...messages, { role: "user", text: input }]);
    setInput("");
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: "coach",
          text: "That's a great question! Based on your profile and progress data, I'd suggest focusing on consistency first. Small daily habits compound into significant improvements over time. Let me create a personalized plan for you.",
        },
      ]);
    }, 1200);
  };

  return (
    <div className="rounded-2xl border border-border bg-surface overflow-hidden">
      <div className="max-h-72 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "coach"
                  ? "bg-gradient-to-br from-teal/15 to-purple/10 border border-teal/20"
                  : "bg-primary/15 border border-primary/20"
              }`}
            >
              {msg.role === "coach" && (
                <div className="mb-2 flex items-center gap-1.5">
                  <Sparkles className="size-3 text-teal" />
                  <span className="text-[10px] font-bold text-teal">AI Coach</span>
                </div>
              )}
              <p className="text-foreground">{msg.text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 border-t border-border p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          placeholder="Ask your AI coach..."
          className="flex-1 rounded-xl bg-muted px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none"
        />
        <button
          onClick={sendMessage}
          className="grid size-10 place-items-center rounded-xl bg-gradient-to-r from-teal to-purple text-white transition-all active:scale-95"
        >
          <Send className="size-4" />
        </button>
      </div>
    </div>
  );
}

function QuickActions() {
  return (
    <div className="px-4">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase">Quick Actions</h3>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {quickActions.map((a) => (
          <button
            key={a.label}
            className="glass-card flex items-center gap-2 rounded-xl px-3 py-3 text-left transition-all active:scale-[0.98]"
          >
            <a.icon className="size-4 text-teal" />
            <span className="text-xs font-medium">{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function CoachingPlan() {
  const plan = [
    { title: "Skincare Routine", desc: "AM SPF + PM Serum", icon: Star, done: true },
    { title: "Posture Exercise", desc: "5 min wall angels daily", icon: Target, done: true },
    { title: "Style Experiment", desc: "Try warm earth tones", icon: Crown, done: false },
    { title: "Photography", desc: "Golden hour practice", icon: Camera, done: false },
  ];

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb className="size-4 text-gold" />
            <h3 className="text-sm font-semibold">Your Coaching Plan</h3>
          </div>
          <span className="text-[10px] text-muted-foreground">2/4 done</span>
        </div>
        <div className="mt-3 space-y-2">
          {plan.map((p, i) => (
            <div
              key={i}
              className="flex items-center gap-3 rounded-xl bg-muted/30 px-3 py-2.5"
            >
              <div
                className={`size-5 rounded-full border-2 flex items-center justify-center ${
                  p.done ? "border-lime bg-lime/20" : "border-muted-foreground/30"
                }`}
              >
                {p.done && (
                  <svg className="size-3 text-lime" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <p.icon className={`size-4 ${p.done ? "text-lime" : "text-muted-foreground"}`} />
              <div className="flex-1">
                <p className={`text-xs font-medium ${p.done ? "text-muted-foreground" : ""}`}>{p.title}</p>
                <p className="text-[10px] text-muted-foreground">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RecentInsights() {
  const insights = [
    {
      title: "Your best photo angle is 3/4 left",
      source: "Based on 8 scans",
      time: "Yesterday",
    },
    {
      title: "Warm colors suit your skin tone better",
      source: "Style analysis",
      time: "3 days ago",
    },
    {
      title: "Morning routine improves skin by 12%",
      source: "Progress data",
      time: "1 week ago",
    },
  ];

  return (
    <div className="px-4">
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Recent Insights</h3>
          <Clock className="size-4 text-muted-foreground" />
        </div>
        <div className="mt-3 space-y-2">
          {insights.map((ins, i) => (
            <div key={i} className="flex items-start gap-3 rounded-xl bg-muted/30 px-3 py-2.5">
              <div className="size-1.5 mt-1.5 shrink-0 rounded-full bg-teal" />
              <div className="flex-1">
                <p className="text-xs font-medium">{ins.title}</p>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="text-[10px] text-teal">{ins.source}</span>
                  <span className="text-[10px] text-muted-foreground">· {ins.time}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AiCoachScreen() {
  return (
    <AppShell>
      <ScreenHeader title="AI Coach" subtitle="Your personal improvement guide" />

      <section className="px-4">
        <ChatInterface />
      </section>

      <section className="pt-4">
        <QuickActions />
      </section>

      <section className="pt-5">
        <CoachingPlan />
      </section>

      <section className="pt-5 pb-4">
        <RecentInsights />
      </section>
    </AppShell>
  );
}
