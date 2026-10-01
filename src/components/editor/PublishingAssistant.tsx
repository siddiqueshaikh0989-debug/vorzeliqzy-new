import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Share2, Copy, Check, Hash, FileText, Lightbulb, Tag, BookOpen, Monitor } from "lucide-react";

type Tab = "title" | "description" | "hashtags" | "chapters" | "platforms";

const PLATFORMS = [
  { id: "youtube", label: "YouTube", icon: "📺", maxTitle: 100, maxDesc: 5000, tips: ["Use keywords in title", "First 3 lines appear in search", "Add timestamps for chapters"] },
  { id: "tiktok", label: "TikTok", icon: "🎵", maxTitle: 150, maxDesc: 2200, tips: ["Hook viewers in first 1s", "Use trending sounds", "Keep captions short"] },
  { id: "instagram", label: "Instagram Reels", icon: "📸", maxTitle: 2200, maxDesc: 2200, tips: ["Add location tag", "Use 3-5 relevant hashtags", "Post during peak hours"] },
  { id: "shorts", label: "YouTube Shorts", icon: "⚡", maxTitle: 100, maxDesc: 5000, tips: ["Vertical format works best", "Loop-friendly content", "Add #Shorts to title"] },
  { id: "twitter", label: "X / Twitter", icon: "🐦", maxTitle: 280, maxDesc: 280, tips: ["Keep it concise", "Add relevant hashtags", "Attach thumbnail"] },
  { id: "facebook", label: "Facebook", icon: "👤", maxTitle: 255, maxDesc: 63206, tips: ["Add call to action", "Use auto-generated captions", "Optimize for silent viewing"] },
];

const SAMPLE_TITLES: Record<string, string[]> = {
  youtube: ["How to Edit Videos Like a Pro | Complete Tutorial 2026", "10 Cinematic Editing Tricks You NEED to Know", "From Beginner to Professional: Video Editing Masterclass"],
  tiktok: ["POV: You discovered this editing hack ✨", "Wait for it... 🔥 #editingtips", "This transition is INSANE #videomaking"],
  instagram: ["Creating magic frame by frame ✨🎬", "Behind the edit 🎥", "My editing workflow revealed 👀"],
  shorts: ["This editing trick changes everything #Shorts", "Save this for later! #Shorts #editing", "You won't believe this transition #Shorts"],
  twitter: ["Just discovered this insane editing technique 🎬", "My latest project — what do you think?"],
  facebook: ["Just finished this edit — proud of how it turned out!", "New tutorial dropping soon — stay tuned!"],
};

const SAMPLE_DESCRIPTIONS: Record<string, string[]> = {
  youtube: ["In this video, I break down my complete editing workflow using professional techniques. From color grading to transitions, everything you need to know is here.\n\nTimestamps:\n0:00 - Introduction\n1:30 - Color Grading\n5:00 - Transitions\n8:30 - Export Settings\n\nSoftware used: Vorzeliqzy\n\n#videoediting #tutorial #vorzeliqzy"],
  tiktok: ["✨ Full tutorial on my page!\nFollow for more editing tips 🎬"],
  instagram: ["Full edit breakdown in stories 🎬\n\n#reels #editing #creative #filmmaking"],
  shorts: ["#Shorts #editing #tutorial #vorzeliqzy"],
};

const SAMPLE_CHAPTERS = [
  { time: "00:00", title: "Introduction" },
  { time: "00:15", title: "The Setup" },
  { time: "01:00", title: "Building Tension" },
  { time: "01:45", title: "Main Moment" },
  { time: "02:20", title: "Resolution" },
];

export default function PublishingAssistant() {
  const { setActivePanel, totalDuration } = useEditor();
  const [tab, setTab] = useState<Tab>("title");
  const [platform, setPlatform] = useState("youtube");
  const [copied, setCopied] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const platformData = PLATFORMS.find((p) => p.id === platform)!;
  const generatedTitles = SAMPLE_TITLES[platform] || [];
  const generatedDescs = SAMPLE_DESCRIPTIONS[platform] || [];

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  const tabs: { key: Tab; label: string; icon: typeof FileText }[] = [
    { key: "title", label: "Title", icon: FileText },
    { key: "description", label: "Description", icon: FileText },
    { key: "hashtags", label: "Hashtags", icon: Hash },
    { key: "chapters", label: "Chapters", icon: BookOpen },
    { key: "platforms", label: "Platforms", icon: Monitor },
  ];

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500/20 to-indigo-600/20 flex items-center justify-center">
            <Share2 size={16} className="text-blue-400" />
          </div>
          <span className="text-white font-semibold text-sm">Publishing Assistant</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">FREE</span>
      </div>

      {/* Platform selector */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1.5 border-b border-[#1a1a1a]">
        {PLATFORMS.map((p) => (
          <button
            key={p.id}
            onClick={() => setPlatform(p.id)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-medium whitespace-nowrap transition-all ${
              platform === p.id
                ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5 border border-transparent"
            }`}
          >
            <span>{p.icon}</span>
            {p.label}
          </button>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto px-2 py-2 gap-1 border-b border-[#1a1a1a]">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-medium whitespace-nowrap transition-all ${
              tab === t.key
                ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5"
            }`}
          >
            <t.icon size={11} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Title */}
        {tab === "title" && (
          <div className="space-y-3">
            <div>
              <label className="text-[10px] text-gray-400 block mb-1">
                Title ({title.length}/{platformData.maxTitle} chars)
              </label>
              <textarea
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, platformData.maxTitle))}
                placeholder="Enter your title..."
                className="w-full h-20 bg-[#111] border border-[#222] rounded-xl px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-amber-500/50 focus:outline-none resize-none"
              />
            </div>
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">AI Suggested Titles</p>
              {generatedTitles.map((t, i) => (
                <div key={i} className="flex items-center gap-2 py-2 border-b border-[#1a1a1a] last:border-b-0">
                  <Lightbulb size={12} className="text-amber-400 shrink-0" />
                  <p className="text-[11px] text-gray-300 flex-1">{t}</p>
                  <button onClick={() => { setTitle(t); copyText(t, `title-${i}`); }} className="shrink-0 p-1 hover:bg-white/5 rounded transition-all">
                    {copied === `title-${i}` ? <Check size={12} className="text-green-400" /> : <Copy size={12} className="text-gray-500" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Description */}
        {tab === "description" && (
          <div className="space-y-3">
            <div>
              <label className="text-[10px] text-gray-400 block mb-1">
                Description ({description.length}/{platformData.maxDesc} chars)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value.slice(0, platformData.maxDesc))}
                placeholder="Write your description..."
                className="w-full h-32 bg-[#111] border border-[#222] rounded-xl px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-amber-500/50 focus:outline-none resize-none"
              />
            </div>
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">AI Suggested Descriptions</p>
              {generatedDescs.map((d, i) => (
                <div key={i} className="flex items-start gap-2 py-2 border-b border-[#1a1a1a] last:border-b-0">
                  <Lightbulb size={12} className="text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-gray-300 flex-1 whitespace-pre-line">{d}</p>
                  <button onClick={() => { setDescription(d); copyText(d, `desc-${i}`); }} className="shrink-0 p-1 hover:bg-white/5 rounded transition-all">
                    {copied === `desc-${i}` ? <Check size={12} className="text-green-400" /> : <Copy size={12} className="text-gray-500" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Hashtags */}
        {tab === "hashtags" && (
          <div className="space-y-3">
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Recommended Hashtags</p>
              <div className="flex flex-wrap gap-1.5">
                {["#videoediting", "#vorzeliqzy", "#cinematic", "#filmmaking", "#tutorial", "#creator", "#editingtips", "#creative", "#filmmaker", "#videoproduction", "#colorgrading", "#transition"].map((tag) => (
                  <button
                    key={tag}
                    onClick={() => copyText(tag, tag)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium bg-[#1a1a1a] text-gray-400 hover:text-amber-400 hover:bg-amber-500/10 border border-[#222] hover:border-amber-500/30 transition-all"
                  >
                    <Tag size={9} />
                    {tag}
                    {copied === tag && <Check size={9} className="text-green-400" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Chapters */}
        {tab === "chapters" && (
          <div className="space-y-3">
            <div className="bg-[#111] rounded-xl border border-[#222] p-3">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Suggested Chapters</p>
              <p className="text-[10px] text-gray-500 mb-3">Based on your timeline markers and scene changes</p>
              {SAMPLE_CHAPTERS.map((ch, i) => (
                <div key={i} className="flex items-center gap-2 py-2 border-b border-[#1a1a1a] last:border-b-0">
                  <span className="text-[10px] text-amber-400 font-mono">{ch.time}</span>
                  <span className="text-[11px] text-gray-300 flex-1">{ch.title}</span>
                  <button
                    onClick={() => copyText(`${ch.time} ${ch.title}`, `ch-${i}`)}
                    className="p-1 hover:bg-white/5 rounded transition-all"
                  >
                    {copied === `ch-${i}` ? <Check size={12} className="text-green-400" /> : <Copy size={12} className="text-gray-500" />}
                  </button>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-gray-500 text-center">Chapters work best on YouTube (add timestamps in description)</p>
          </div>
        )}

        {/* Platforms */}
        {tab === "platforms" && (
          <div className="space-y-2">
            {PLATFORMS.map((p) => (
              <div key={p.id} className="bg-[#111] rounded-xl border border-[#222] p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">{p.icon}</span>
                  <span className="text-xs text-white font-medium">{p.label}</span>
                </div>
                <div className="space-y-1">
                  {p.tips.map((tip, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-[10px] text-gray-400">
                      <div className="w-1 h-1 rounded-full bg-blue-400/50" />
                      {tip}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
