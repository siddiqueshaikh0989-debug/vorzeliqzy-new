import { useState } from "react";
import {
  Mic2, Sparkles, Scissors, Type, Play, Pause, Check, Loader2,
  SkipBack, SkipForward, Volume2, Users, Clock, Smartphone,
} from "lucide-react";

interface Speaker {
  id: string;
  label: string;
  color: string;
  segments: number;
}

interface PodcastClip {
  id: string;
  title: string;
  startTime: string;
  duration: string;
  speaker: string;
  topic: string;
  selected: boolean;
}

export function AIPodcastStudio({ onClose }: { onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<"speakers" | "clips" | "edit">("speakers");
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzed, setAnalyzed] = useState(false);

  const speakers: Speaker[] = [
    { id: "s1", label: "Speaker 1", color: "bg-purple-400", segments: 24 },
    { id: "s2", label: "Speaker 2", color: "bg-teal", segments: 18 },
  ];

  const podcastClips: PodcastClip[] = [
    { id: "c1", title: "Opening Introduction", startTime: "0:00", duration: "0:45", speaker: "Speaker 1", topic: "Intro", selected: true },
    { id: "c2", title: "Main Topic Discussion", startTime: "2:15", duration: "3:20", speaker: "Speaker 2", topic: "Core content", selected: true },
    { id: "c3", title: "Key Insight Moment", startTime: "8:30", duration: "1:15", speaker: "Speaker 1", topic: "Highlight", selected: true },
    { id: "c4", title: "Audience-Friendly Clip", startTime: "12:00", duration: "0:58", speaker: "Both", topic: "Engagement", selected: false },
    { id: "c5", title: "Call to Action", startTime: "18:45", duration: "0:30", speaker: "Speaker 1", topic: "Outro", selected: true },
  ];

  return (
    <div className="pb-6">
      <div className="px-4 py-2 border-b border-border/20 bg-gradient-to-r from-purple-500/[0.06] to-gold/[0.06]">
        <div className="flex items-center gap-2">
          <Mic2 className="size-4 text-gold" />
          <div className="flex-1">
            <p className="text-[10px] font-bold text-foreground/70">AI Podcast Studio</p>
            <p className="text-[8px] text-muted-foreground/40">Premium+ · Speaker detection, clip extraction, vertical reframing</p>
          </div>
          <span className="text-[7px] rounded-full bg-purple-500/10 text-purple-400 px-2 py-0.5 font-bold">PREMIUM+</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border/20 px-4">
        {(["speakers", "clips", "edit"] as const).map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 text-[9px] font-bold capitalize transition-all ${activeTab === tab ? "text-gold border-b-2 border-gold" : "text-muted-foreground/40"}`}>
            {tab === "speakers" ? "Speakers" : tab === "clips" ? "AI Clips" : "Edit"}
          </button>
        ))}
      </div>

      {/* Speakers Tab */}
      {activeTab === "speakers" && (
        <div className="px-4 py-3 space-y-3">
          {!analyzed ? (
            <button type="button" onClick={() => { setAnalyzing(true); setTimeout(() => { setAnalyzing(false); setAnalyzed(true); }, 2500); }}
              className="w-full rounded-xl border border-dashed border-border/30 py-6 text-center hover:border-gold/30 active:scale-95 transition-all">
              {analyzing ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="size-5 text-purple-400 animate-spin" />
                  <p className="text-[10px] text-purple-400 font-bold">Detecting speakers...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Users className="size-5 text-muted-foreground/20" />
                  <p className="text-[10px] text-muted-foreground/40 font-bold">Analyze Speakers</p>
                  <p className="text-[8px] text-muted-foreground/30">AI will detect and separate speakers</p>
                </div>
              )}
            </button>
          ) : (
            <>
              {speakers.map((sp) => (
                <div key={sp.id} className="flex items-center gap-3 rounded-xl border border-border/20 bg-[oklch(0.11_0.01_265)] p-3">
                  <div className={`size-8 rounded-full ${sp.color} flex items-center justify-center`}>
                    <Users className="size-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="text-[10px] font-bold text-foreground/70">{sp.label}</p>
                    <p className="text-[8px] text-muted-foreground/40">{sp.segments} segments detected</p>
                  </div>
                  <Volume2 className="size-3.5 text-muted-foreground/30" />
                </div>
              ))}
              <div className="rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-3 space-y-2">
                <p className="text-[9px] font-bold text-foreground/60">Audio Cleanup</p>
                <div className="space-y-1.5">
                  {["Remove pauses", "Noise reduction", "Normalize volume"].map((item) => (
                    <div key={item} className="flex items-center justify-between">
                      <span className="text-[9px] text-foreground/50">{item}</span>
                      <div className="w-7 h-3.5 rounded-full bg-gold relative">
                        <div className="absolute top-0.5 left-3.5 size-2.5 rounded-full bg-white shadow" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Clips Tab */}
      {activeTab === "clips" && (
        <div className="px-4 py-3 space-y-2">
          <p className="text-[9px] font-bold text-foreground/60 mb-1">AI-Detected Clips</p>
          {podcastClips.map((clip) => (
            <div key={clip.id} className={`flex items-center gap-2.5 rounded-xl border p-2.5 transition-all ${clip.selected ? "border-gold/30 bg-gold/[0.03]" : "border-border/15"}`}>
              <button type="button" onClick={() => {}} className={`size-4 rounded border-2 flex items-center justify-center transition-all ${clip.selected ? "border-gold bg-gold" : "border-muted-foreground/30"}`}>
                {clip.selected && <Check className="size-2.5 text-black" />}
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-[9px] font-bold text-foreground/70 truncate">{clip.title}</p>
                <p className="text-[7px] text-muted-foreground/40">{clip.startTime} · {clip.duration} · {clip.speaker}</p>
              </div>
              <span className="text-[7px] bg-purple-500/10 text-purple-400 px-1.5 py-0.5 rounded-full">{clip.topic}</span>
            </div>
          ))}
          <button type="button" className="w-full rounded-xl bg-gold py-2 text-[10px] font-bold text-black active:scale-95 transition-all mt-2">
            Add {podcastClips.filter((c) => c.selected).length} Clips to Timeline
          </button>
        </div>
      )}

      {/* Edit Tab */}
      {activeTab === "edit" && (
        <div className="px-4 py-3 space-y-3">
          <p className="text-[9px] font-bold text-foreground/60">Vertical Reframing</p>
          <div className="flex gap-2">
            {["9:16", "1:1", "4:5"].map((r) => (
              <button key={r} type="button" className="flex-1 rounded-xl border border-border/20 bg-[oklch(0.12_0.01_265)] p-2.5 text-center hover:bg-[oklch(0.15_0.01_265)] active:scale-95 transition-all">
                <Smartphone className="size-3.5 text-muted-foreground/40 mx-auto mb-1" />
                <span className="text-[9px] font-bold text-foreground/60">{r}</span>
              </button>
            ))}
          </div>
          <div className="rounded-xl border border-border/15 bg-[oklch(0.11_0.01_265)] p-3 space-y-2">
            <p className="text-[9px] font-bold text-foreground/60">Caption Style</p>
            <div className="grid grid-cols-2 gap-1.5">
              {["Bold centered", "Word-by-word", "Karaoke", "Minimal"].map((style) => (
                <button key={style} type="button" className="rounded-lg border border-border/20 bg-[oklch(0.13_0.01_265)] px-2 py-1.5 text-[8px] font-medium text-foreground/50 hover:bg-[oklch(0.16_0.01_265)] active:scale-95 transition-all">
                  {style}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
