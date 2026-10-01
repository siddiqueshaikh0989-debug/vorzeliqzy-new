import { useState } from "react";
import { useEditor } from "./EditorContext";
import { Share2, Link, Copy, Check, Eye, MessageSquare, Clock, Shield, Send, ClipboardCheck, Circle } from "lucide-react";

interface ReviewLink {
  id: string;
  name: string;
  url: string;
  created: string;
  expires: string;
  views: number;
  comments: number;
  active: boolean;
}

interface ReviewComment {
  id: string;
  reviewer: string;
  text: string;
  timecode: string;
  time: string;
  resolved: boolean;
  revision: string;
}

const SAMPLE_LINKS: ReviewLink[] = [
  { id: "1", name: "Client Review — Draft 1", url: "https://review.vorzeliqzy.com/p/abc123", created: "2h ago", expires: "6 days", views: 12, comments: 4, active: true },
  { id: "2", name: "Team Review — Final Cut", url: "https://review.vorzeliqzy.com/p/def456", created: "1d ago", expires: "5 days", views: 8, comments: 2, active: true },
];

const SAMPLE_REVIEW_COMMENTS: ReviewComment[] = [
  { id: "1", reviewer: "Client (Jamie)", text: "Can we make the logo animation bigger? It's hard to see on mobile.", timecode: "00:28.5", time: "1h ago", resolved: false, revision: "Draft 1" },
  { id: "2", reviewer: "Client (Jamie)", text: "Love the pacing of the middle section!", timecode: "00:15.0", time: "1h ago", resolved: true, revision: "Draft 1" },
  { id: "3", reviewer: "Art Director", text: "Color grade needs to be warmer on the outdoor shots.", timecode: "00:08.4", time: "3h ago", resolved: false, revision: "Draft 1" },
];

interface Revision {
  id: string;
  name: string;
  date: string;
  notes: string;
}

const SAMPLE_REVISIONS: Revision[] = [
  { id: "1", name: "Draft 1 — First Cut", date: "Aug 24, 2026", notes: "Initial assembly of clips" },
  { id: "2", name: "Draft 2 — Color Grade", date: "Aug 25, 2026", notes: "Applied color grade and transitions" },
  { id: "3", name: "Draft 3 — Audio Mix", date: "Aug 26, 2026", notes: "Balanced audio, added music" },
];

export default function ReviewModeTool() {
  const { setActivePanel } = useEditor();
  const [links] = useState(SAMPLE_LINKS);
  const [comments, setComments] = useState(SAMPLE_REVIEW_COMMENTS);
  const [revisions] = useState(SAMPLE_REVISIONS);
  const [copied, setCopied] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<"links" | "comments" | "revisions" | "approval">("links");
  const [approvalState, setApprovalState] = useState<"draft" | "review" | "changes-requested" | "approved" | "final">("draft");
  const [checklist, setChecklist] = useState([
    { id: "c1", label: "Audio levels checked", done: false },
    { id: "c2", label: "Captions reviewed", done: false },
    { id: "c3", label: "Color grade consistent", done: false },
    { id: "c4", label: "Branding elements present", done: false },
    { id: "c5", label: "Export settings verified", done: false },
    { id: "c6", label: "Transitions smooth", done: false },
    { id: "c7", label: "No missing media", done: false },
    { id: "c8", label: "Safe zone compliance", done: false },
  ]);

  const copyLink = (url: string, id: string) => {
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  const resolveComment = (id: string) => {
    setComments((prev) => prev.map((c) => (c.id === id ? { ...c, resolved: true } : c)));
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500/20 to-emerald-600/20 flex items-center justify-center">
            <Share2 size={16} className="text-teal-400" />
          </div>
          <span className="text-white font-semibold text-sm">Review Mode</span>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400 font-medium">PREMIUM+</span>
      </div>

      {/* Tabs */}
      <div className="flex px-2 py-2 gap-1 border-b border-[#1a1a1a] overflow-x-auto">
        {([["links", "Share", Link], ["comments", "Feedback", MessageSquare], ["revisions", "Revisions", Clock], ["approval", "Approval", ClipboardCheck]] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setSelectedTab(key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              selectedTab === key
                ? "bg-teal-500/20 text-teal-400 border border-teal-500/30"
                : "text-gray-400 hover:text-gray-300 hover:bg-white/5"
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {selectedTab === "links" && (
          <>
            <button className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 text-white text-xs font-semibold hover:brightness-110 transition-all">
              <Link size={14} className="inline mr-1.5" />
              Create New Review Link
            </button>
            {links.map((l) => (
              <div key={l.id} className="bg-[#111] rounded-xl border border-[#222] p-3">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 rounded-full bg-green-400" />
                  <span className="text-xs text-white font-medium flex-1">{l.name}</span>
                  <span className="text-[9px] text-gray-500">{l.created}</span>
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex-1 bg-[#0a0a0a] rounded-lg px-2 py-1 text-[10px] text-gray-400 font-mono truncate">{l.url}</div>
                  <button onClick={() => copyLink(l.url, l.id)} className="p-1 hover:bg-white/5 rounded transition-all">
                    {copied === l.id ? <Check size={12} className="text-green-400" /> : <Copy size={12} className="text-gray-500" />}
                  </button>
                </div>
                <div className="flex gap-3 text-[9px] text-gray-500">
                  <span className="flex items-center gap-0.5"><Eye size={10} /> {l.views} views</span>
                  <span className="flex items-center gap-0.5"><MessageSquare size={10} /> {l.comments} comments</span>
                  <span className="flex items-center gap-0.5"><Clock size={10} /> Expires in {l.expires}</span>
                </div>
              </div>
            ))}
          </>
        )}

        {selectedTab === "comments" && (
          <div className="space-y-2">
            {comments.map((c) => (
              <div key={c.id} className={`bg-[#111] rounded-xl border p-3 ${c.resolved ? "border-green-500/20 opacity-60" : "border-[#222]"}`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] text-white font-medium">{c.reviewer}</span>
                  <span className="text-[9px] text-amber-400 font-mono bg-amber-500/10 px-1 rounded">{c.timecode}</span>
                  <span className="text-[9px] text-gray-600">{c.time}</span>
                </div>
                <p className="text-[11px] text-gray-300 mb-1.5">{c.text}</p>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-gray-600">Rev: {c.revision}</span>
                  {!c.resolved && (
                    <button onClick={() => resolveComment(c.id)} className="text-[9px] text-gray-500 hover:text-green-400 transition-all">
                      ✓ Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {selectedTab === "revisions" && (
          <div className="space-y-2">
            {revisions.map((r, i) => (
              <div key={r.id} className="bg-[#111] rounded-xl border border-[#222] p-3">
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    i === revisions.length - 1 ? "bg-teal-500/15 text-teal-400" : "bg-[#1a1a1a] text-gray-500"
                  }`}>
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-white font-medium">{r.name}</p>
                    <p className="text-[10px] text-gray-500">{r.date} · {r.notes}</p>
                  </div>
                  {i === revisions.length - 1 && (
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400 font-medium">Latest</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {selectedTab === "approval" && (
          <div className="space-y-4">
            {/* Approval State */}
            <div>
              <h3 className="text-[11px] text-gray-400 font-medium mb-2 uppercase tracking-wider">Approval Status</h3>
              <div className="grid grid-cols-1 gap-1.5">
                {([
                  { key: "draft" as const, label: "Draft", color: "text-gray-400 bg-gray-500/10 border-gray-500/20" },
                  { key: "review" as const, label: "In Review", color: "text-amber-400 bg-amber-500/10 border-amber-500/20" },
                  { key: "changes-requested" as const, label: "Changes Requested", color: "text-orange-400 bg-orange-500/10 border-orange-500/20" },
                  { key: "approved" as const, label: "Approved", color: "text-green-400 bg-green-500/10 border-green-500/20" },
                  { key: "final" as const, label: "Final", color: "text-teal-400 bg-teal-500/10 border-teal-500/20" },
                ] as const).map((state) => (
                  <button
                    key={state.key}
                    onClick={() => setApprovalState(state.key)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-[11px] font-medium transition-all text-left ${
                      approvalState === state.key ? `${state.color} border-current` : "text-gray-500 bg-[#0f0f0f] border-[#1a1a1a] hover:bg-[#151515]"
                    }`}
                  >
                    <div className={`w-3 h-3 rounded-full border-2 flex items-center justify-center ${
                      approvalState === state.key ? "border-current" : "border-[#333]"
                    }`}>
                      {approvalState === state.key && <Circle size={6} className="fill-current" />}
                    </div>
                    {state.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Review Checklist */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">Review Checklist</h3>
                <span className="text-[9px] text-gray-600">
                  {checklist.filter((c) => c.done).length}/{checklist.length} done
                </span>
              </div>
              <div className="space-y-1">
                {checklist.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setChecklist((prev) => prev.map((c) => c.id === item.id ? { ...c, done: !c.done } : c))}
                    className="flex items-center gap-2 w-full px-3 py-2 rounded-lg bg-[#111] border border-[#222] hover:bg-[#151515] transition-all text-left"
                  >
                    <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
                      item.done ? "bg-teal-500/20 border-teal-500/40" : "border-[#333]"
                    }`}>
                      {item.done && <Check size={10} className="text-teal-400" />}
                    </div>
                    <span className={`text-[11px] transition-all ${item.done ? "text-gray-500 line-through" : "text-gray-300"}`}>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
