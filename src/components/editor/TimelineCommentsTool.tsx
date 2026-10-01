import { useState } from "react";
import { useEditor } from "./EditorContext";
import { MessageSquare, Check, Reply, Trash2, User, Plus } from "lucide-react";

interface Comment {
  id: string;
  author: string;
  avatar: string;
  text: string;
  time: string;
  timecode: string;
  resolved: boolean;
  replies: { author: string; text: string; time: string }[];
}

const SAMPLE_COMMENTS: Comment[] = [
  {
    id: "1", author: "Alex Chen", avatar: "🧑", text: "Can we tighten this transition? It feels a bit slow.", time: "2h ago", timecode: "00:08.4",
    resolved: false, replies: [{ author: "You", text: "Agreed, I'll trim 0.5s", time: "1h ago" }],
  },
  {
    id: "2", author: "Sarah Kim", avatar: "👩", text: "Love this moment — make sure it syncs with the beat drop!", time: "1d ago", timecode: "00:19.0",
    resolved: false, replies: [],
  },
  {
    id: "3", author: "Marcus Lee", avatar: "🧔", text: "The color grade on this clip doesn't match the rest.", time: "3d ago", timecode: "00:24.5",
    resolved: true, replies: [{ author: "You", text: "Fixed — matched to the warm grade", time: "3d ago" }],
  },
];

export default function TimelineCommentsTool() {
  const { setActivePanel, currentTime, markers } = useEditor();
  const [comments, setComments] = useState(SAMPLE_COMMENTS);
  const [showResolved, setShowResolved] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const unresolved = comments.filter((c) => !c.resolved);
  const resolved = comments.filter((c) => c.resolved);
  const displayComments = showResolved ? comments : unresolved;

  const addComment = () => {
    if (!newComment.trim()) return;      setComments((prev) => [
      {
        id: `c-${Date.now()}`,
        author: "You",
        avatar: "👤",
        text: newComment.trim(),
        time: "Just now",
        timecode: `${String(Math.floor(currentTime / 60)).padStart(2, "0")}:${(currentTime % 60).toFixed(1).padStart(4, "0")}`,
        resolved: false,
        replies: [],
      },
      ...prev,
    ]);
    setNewComment("");
  };

  const resolveComment = (id: string) => {
    setComments((prev) => prev.map((c) => (c.id === id ? { ...c, resolved: true } : c)));
  };

  const deleteComment = (id: string) => {
    setComments((prev) => prev.filter((c) => c.id !== id));
  };

  const addReply = (commentId: string) => {
    if (!replyText.trim()) return;
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? { ...c, replies: [...c.replies, { author: "You", text: replyText.trim(), time: "now" }] }
          : c
      )
    );
    setReplyText("");
    setReplyingTo(null);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#222]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500/20 to-cyan-600/20 flex items-center justify-center">
            <MessageSquare size={16} className="text-teal-400" />
          </div>
          <span className="text-white font-semibold text-sm">Timeline Comments</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-500">{unresolved.length} open</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-fuchsia-500/15 text-fuchsia-400 font-medium">PREMIUM+</span>
        </div>
      </div>

      {/* New comment */}
      <div className="px-3 py-3 border-b border-[#1a1a1a]">
        <div className="flex gap-2">
          <input
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addComment()}
            placeholder="Add a comment at current position..."
            className="flex-1 bg-[#111] border border-[#222] rounded-xl px-3 py-2 text-xs text-white placeholder:text-gray-600 focus:border-teal-500/50 focus:outline-none"
          />
          <button onClick={addComment} className="px-3 py-2 rounded-xl bg-teal-500/20 text-teal-400 hover:bg-teal-500/30 transition-all">
            <Plus size={14} />
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="px-3 py-2 border-b border-[#1a1a1a] flex items-center gap-3">
        <button
          onClick={() => setShowResolved(false)}
          className={`text-[10px] font-medium ${!showResolved ? "text-teal-400" : "text-gray-500"}`}
        >
          Open ({unresolved.length})
        </button>
        <button
          onClick={() => setShowResolved(true)}
          className={`text-[10px] font-medium ${showResolved ? "text-teal-400" : "text-gray-500"}`}
        >
          All ({comments.length})
        </button>
      </div>

      {/* Comments */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {displayComments.map((c) => (
          <div key={c.id} className={`bg-[#111] rounded-xl border p-3 transition-all ${c.resolved ? "border-green-500/20 opacity-60" : "border-[#222]"}`}>
            <div className="flex items-start gap-2">
              <div className="w-7 h-7 rounded-full bg-[#1a1a1a] flex items-center justify-center text-sm shrink-0">{c.avatar}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[11px] text-white font-medium">{c.author}</span>
                  <span className="text-[9px] text-amber-400 font-mono bg-amber-500/10 px-1 rounded">{c.timecode}</span>
                  <span className="text-[9px] text-gray-600">{c.time}</span>
                </div>
                <p className="text-[11px] text-gray-300">{c.text}</p>

                {/* Replies */}
                {c.replies.length > 0 && (
                  <div className="mt-2 pl-2 border-l border-[#222] space-y-1.5">
                    {c.replies.map((r, i) => (
                      <div key={i}>
                        <span className="text-[10px] text-gray-400 font-medium">{r.author}</span>
                        <span className="text-[9px] text-gray-600 ml-1">{r.time}</span>
                        <p className="text-[10px] text-gray-400">{r.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply input */}
                {replyingTo === c.id && (
                  <div className="mt-2 flex gap-1">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addReply(c.id)}
                      placeholder="Reply..."
                      className="flex-1 bg-[#0a0a0a] border border-[#222] rounded-lg px-2 py-1 text-[10px] text-white placeholder:text-gray-600 focus:outline-none"
                      autoFocus
                    />
                    <button onClick={() => addReply(c.id)} className="text-[10px] text-teal-400 px-1">Send</button>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-3 mt-1.5">
                  <button onClick={() => setReplyingTo(replyingTo === c.id ? null : c.id)} className="text-[9px] text-gray-500 hover:text-teal-400 flex items-center gap-0.5 transition-all">
                    <Reply size={10} /> Reply
                  </button>
                  {!c.resolved && (
                    <button onClick={() => resolveComment(c.id)} className="text-[9px] text-gray-500 hover:text-green-400 flex items-center gap-0.5 transition-all">
                      <Check size={10} /> Resolve
                    </button>
                  )}
                  <button onClick={() => deleteComment(c.id)} className="text-[9px] text-gray-500 hover:text-red-400 flex items-center gap-0.5 transition-all">
                    <Trash2 size={10} /> Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
