import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  Plus,
  TrendingUp,
  Camera,
  Sparkles,
  Crown,
  Users,
  ChevronRight,
} from "lucide-react";
import { AscendAppShell as AppShell, AscendScreenHeader as ScreenHeader } from "@/components/ascend/AppShell";
import { useState } from "react";

export const Route = createFileRoute("/ascend/discover")({
  head: () => ({ meta: [{ title: "Discover — Ascend" }] }),
  component: DiscoverScreen,
});

const categories = [
  { label: "All", active: true },
  { label: "Style" },
  { label: "Photography" },
  { label: "Grooming" },
  { label: "Fitness" },
  { label: "Tips" },
];

function CategoryPills() {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
      {categories.map((c) => (
        <button
          key={c.label}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-medium transition-all ${
            c.active
              ? "bg-primary text-primary-foreground"
              : "bg-surface text-muted-foreground"
          }`}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

interface PostProps {
  author: string;
  handle: string;
  avatar: string;
  timeAgo: string;
  content: string;
  image?: boolean;
  tag?: string;
  tagColor?: string;
  likes: number;
  comments: number;
}

function PostCard({ post }: { post: PostProps }) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <article className="border-b border-border">
      <div className="px-4 py-3">
        {/* Author header */}
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-gradient-to-br from-primary/30 to-purple/30 flex items-center justify-center text-sm font-bold">
            {post.avatar}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold">{post.author}</p>
              {post.tag && (
                <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${post.tagColor}`}>
                  {post.tag}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {post.handle} · {post.timeAgo}
            </p>
          </div>
          <button className="rounded-full border border-border px-3 py-1 text-[10px] font-semibold text-gold transition-all active:scale-95">
            Follow
          </button>
        </div>

        {/* Content */}
        <p className="mt-3 text-sm leading-relaxed">{post.content}</p>

        {/* Image placeholder */}
        {post.image && (
          <div className="mt-3 h-48 overflow-hidden rounded-2xl bg-gradient-to-br from-surface to-surface-raised border border-border">
            <div className="flex h-full items-center justify-center">
              <Camera className="size-8 text-muted-foreground/30" />
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-3 flex items-center gap-1">
          <button
            onClick={() => setLiked(!liked)}
            className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs transition-all active:scale-95"
          >
            <Heart
              className={`size-4 ${liked ? "fill-red-500 text-red-500" : "text-muted-foreground"}`}
            />
            <span className={liked ? "text-red-500" : "text-muted-foreground"}>
              {liked ? post.likes + 1 : post.likes}
            </span>
          </button>
          <button className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs text-muted-foreground transition-all active:scale-95">
            <MessageCircle className="size-4" />
            <span>{post.comments}</span>
          </button>
          <button
            onClick={() => setSaved(!saved)}
            className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs transition-all active:scale-95"
          >
            <Bookmark
              className={`size-4 ${saved ? "fill-gold text-gold" : "text-muted-foreground"}`}
            />
          </button>
          <button className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-2 text-xs text-muted-foreground transition-all active:scale-95">
            <Share2 className="size-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

function FeaturedCreators() {
  const creators = [
    { name: "Alex Chen", handle: "@alexc", xp: "12.4K", level: 22, color: "from-gold to-amber-600" },
    { name: "Maya Rivera", handle: "@mayar", xp: "9.8K", level: 19, color: "from-teal to-cyan-500" },
    { name: "Sam Patel", handle: "@samp", xp: "8.2K", level: 17, color: "from-purple to-pink-500" },
    { name: "Jordan Lee", handle: "@jlee", xp: "7.5K", level: 16, color: "from-lime to-emerald-500" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between px-4">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Top Creators
        </h2>
        <Link to="/ascend/leaderboards" className="flex items-center text-xs text-gold">
          Leaderboard <ChevronRight className="size-3" />
        </Link>
      </div>
      <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-4 pb-1">
        {creators.map((c) => (
          <div key={c.handle} className="glass-card shrink-0 w-28 rounded-xl p-3 text-center">
            <div
              className={`mx-auto size-12 rounded-full bg-gradient-to-br ${c.color} flex items-center justify-center text-sm font-bold text-white`}
            >
              {c.name.charAt(0)}
            </div>
            <p className="mt-2 text-xs font-semibold truncate">{c.name}</p>
            <p className="text-[10px] text-muted-foreground">{c.handle}</p>
            <div className="mt-2 flex items-center justify-center gap-1">
              <Crown className="size-2.5 text-gold" />
              <span className="text-[10px] font-bold text-gold">Lv.{c.level}</span>
            </div>
            <p className="text-[10px] text-muted-foreground">{c.xp} XP</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const posts: PostProps[] = [
  {
    author: "Alex Chen",
    handle: "@alexc",
    avatar: "A",
    timeAgo: "2h ago",
    content:
      "Just completed the 7-day grooming consistency challenge! Skin texture has visibly improved. The key is patience and showing up every day.",
    image: true,
    tag: "Challenge Complete",
    tagColor: "text-lime bg-lime/15",
    likes: 234,
    comments: 18,
  },
  {
    author: "Maya Rivera",
    handle: "@mayar",
    avatar: "M",
    timeAgo: "4h ago",
    content:
      "Golden hour photography tip: position yourself facing the light source at 45°. The AI scan showed my skin tones look best in warm light.",
    image: true,
    tag: "Photography",
    tagColor: "text-teal bg-teal/15",
    likes: 189,
    comments: 24,
  },
  {
    author: "Sam Patel",
    handle: "@samp",
    avatar: "S",
    timeAgo: "6h ago",
    content:
      "Built a capsule wardrobe this week. 12 pieces, 30+ combinations. The AI style score went from 72% to 87%. Investment pieces > fast fashion.",
    tag: "Style",
    tagColor: "text-gold bg-gold/15",
    likes: 156,
    comments: 12,
  },
  {
    author: "Jordan Lee",
    handle: "@jlee",
    avatar: "J",
    timeAgo: "8h ago",
    content:
      "Day 21 of the posture improvement challenge. My jawline is more defined and my confidence is through the roof. Consistency beats intensity every time.",
    image: true,
    likes: 312,
    comments: 31,
  },
  {
    author: "Kai Morgan",
    handle: "@kaim",
    avatar: "K",
    timeAgo: "12h ago",
    content:
      "Educational tip: Your skin's barrier health is the foundation of everything. Hydration, SPF, and gentle exfoliation. That's it. That's the routine.",
    tag: "Skincare",
    tagColor: "text-teal bg-teal/15",
    likes: 278,
    comments: 22,
  },
];

function DiscoverScreen() {
  return (
    <AppShell>
      <ScreenHeader
        title="Discover"
        subtitle="Explore the community"
        action={
          <button className="grid size-9 place-items-center rounded-xl bg-surface border border-border">
            <Plus className="size-4 text-muted-foreground" />
          </button>
        }
      />

      <section className="pb-4">
        <CategoryPills />
      </section>

      <section>
        <FeaturedCreators />
      </section>

      <section className="mt-5">
        <div className="flex items-center gap-2 px-4 pb-3">
          <Users className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-muted-foreground uppercase">Feed</h2>
        </div>
        <div className="divide-y-0 border-t border-border bg-surface">
          {posts.map((p, i) => (
            <PostCard key={i} post={p} />
          ))}
        </div>
      </section>
    </AppShell>
  );
}
