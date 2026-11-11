import {
  RotateCcw,
  RotateCw,
  FlipHorizontal,
  Move,
  Layers,
  Film,
  Volume2,
  Palette,
  Diamond,
  Grid3X3,
  Ruler,
  Eye,
  EyeOff,
  Sliders,
  Plus,
  ArrowRightLeft,
  Wand2,
  Handshake,
  Music,
  Filter,
  Smartphone,
  FileText,
  Type,
  Square,
  PenTool,
  Sun,
  Sparkles,
  Activity,
  Layout,
  Clipboard,
  Clock,
  Bold,
  Wind,
  Monitor,
  FileUp,
  ChartNoAxesColumn,
  Bookmark,
  Maximize2,
  Minimize2,
  Home,
  PanelsLeftRight,
  Columns,
  ArrowDownToLine,
  ListTodo,
  List,
  PictureInPicture,
  Scissors,
  Atom,
  GripVertical,
  GripHorizontal,
  PanelLeft,
  PanelRight,
  PanelBottom,
  Circle,
  MousePointer,
  Spline,
  TrendingUp,
  SkipForward,
  Moon,
  CircleDot,
  BarChart3,
  CheckCircle,
  CircleCheck,
  Mic2,
  Sticker,
  Smile,
  Blend,
  Search,
  SquareArrowOutUpRight
} from "lucide-react";

import { useEditor } from "../EditorContext";
import { useState } from "react";

export function MagicOverlay({
  onClose,
}: {
  onClose: () => void;
}) {
  const editor = useEditor();
  const [tab, setTab] = useState("audio");
  const [search, setSearch] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex h-5/6 w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-[oklch(0.14_0.015_270)] border border-white/[0.07]">
        {/* header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-3.5 text-primary" />
            <h2 className="text-sm font-bold text-white/80">Magic overlay</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-white/30 hover:bg-white/[0.06] hover:text-white"
            aria-label="Close"
          >
            <span className="size-4">&#10005;</span>
          </button>
        </div>

        {/* tab navigation */}
        <div className="flex border-b border-white/[0.07]">
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "audio" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("audio")}
          >
            Audio
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "text" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("text")}
          >
            Text
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "captions" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("captions")}
          >
            Captions
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "stickers" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("stickers")}
          >
            Stickers
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "transitions" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("transitions")}
          >
            Transitions
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "effects" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("effects")}
          >
            Effects
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "filters" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("filters")}
          >
            Filters
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "templates" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("templates")}
          >
            Templates
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === "ai" ? "text-primary" : "text-white/40 hover:text-white/70"}`}
            onClick={() => setTab("ai")}
          >
            AI
          </button>
        </div>

        {/* content */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === "audio" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">Record voiceover and edit the audiogram.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Mic2 className="size-4" />
                Record voiceover
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Volume2 className="size-4" />
                Music library
              </button>
            </div>
          )}

          {tab === "text" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">Type and style text and titles.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Type className="size-4" />
                Type text
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <List className="size-4" />
                Captions
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Sticker className="size-4" />
                Stickers
              </button>
            </div>
          )}

          {tab === "captions" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">Auto captions and subtitle editing.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <List className="size-4" />
                Auto captions
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <List className="size-4" />
                Subtitle translation
              </button>
            </div>
          )}

          {tab === "stickers" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">Add stickers to your editor timeline.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Sticker className="size-4" />
                Stickers
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Smile className="size-4" />
                Smile stickers
              </button>
            </div>
          )}

          {tab === "transitions" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">Cutting, trimming and blending.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Blend className="size-4" />
                Transitions
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <ArrowRightLeft className="size-4" />
                Slide transitions
              </button>
            </div>
          )}

          {tab === "effects" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">VFX and effects.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Wand2 className="size-4" />
                Effects library
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Sparkles className="size-4" />
                AI effects
              </button>
            </div>
          )}

          {tab === "filters" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">Colour grading &mdash; preset LUTs and custom colour wheels.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Sun className="size-4" />
                Filters
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Palette className="size-4" />
                Colour wheels
              </button>
            </div>
          )}

          {tab === "templates" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">Start from a project template.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <SquareArrowOutUpRight className="size-4" />
                Templates
              </button>
            </div>
          )}

          {tab === "ai" && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-white/40">AI-powered tools for faster editing.</p>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Sparkles className="size-4" />
                AI director
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Wand2 className="size-4" />
                AI generative
              </button>
              <button className="flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/[0.08]">
                <Activity className="size-4" />
                Activity tracker
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
