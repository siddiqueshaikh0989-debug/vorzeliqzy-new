/**
 * Vorzeliqzy Anime & Cartoon Studio — Main Panel
 * Bottom-based panel with horizontally scrollable categories.
 * All UI lives in the bottom system — NO left panels on mobile.
 */

import { useState } from "react";
import {
  Users, PersonStanding, Move, Camera, LayoutGrid,
  BookOpen, MessageCircle, Sparkles, Music, Image,
  ChevronLeft, Wand2, Layers, Clapperboard,
} from "lucide-react";
import { useAnimeStudio } from "@/lib/anime-studio/anime-context";
import type { AnimeStudioCategory } from "@/lib/anime-studio/types";
import {
  AddCharacterPanel, CharacterListPanel, AddScenePanel, SceneListPanel,
  CameraPresetsPanel, StoryboardPanel, AIVideoPanel, AnimeEffectsPanel,
} from "./AnimeStudioPanels";

/* ─── Category definitions ─── */
const CATEGORIES: Array<{
  id: AnimeStudioCategory;
  label: string;
  icon: typeof Users;
  tier: "free" | "premium" | "premium_plus";
}> = [
  { id: "characters", label: "Characters", icon: Users, tier: "free" },
  { id: "pose", label: "Pose", icon: PersonStanding, tier: "free" },
  { id: "animation", label: "Animate", icon: Move, tier: "free" },
  { id: "camera", label: "Camera", icon: Camera, tier: "free" },
  { id: "scene", label: "Scene", icon: LayoutGrid, tier: "free" },
  { id: "storyboard", label: "Story", icon: Clapperboard, tier: "free" },
  { id: "dialogue", label: "Dialogue", icon: MessageCircle, tier: "free" },
  { id: "effects", label: "Effects", icon: Sparkles, tier: "free" },
  { id: "audio", label: "Audio", icon: Music, tier: "free" },
  { id: "text", label: "Text", icon: BookOpen, tier: "free" },
  { id: "assets", label: "Assets", icon: Image, tier: "free" },
  { id: "ai", label: "AI Video", icon: Wand2, tier: "free" },
  { id: "motion", label: "Motion", icon: Layers, tier: "free" },
  { id: "more", label: "More", icon: Sparkles, tier: "free" },
];

export function AnimeStudio() {
  const {
    activeCategory, activeTool, mode, setCategory, setTool, setMode, goBack,
    characters, scenes, selectedSceneId, selectedCharacterId,
    aiGenerationsUsed, aiGenerationResetDate,
  } = useAnimeStudio();

  const [panelExpanded, setPanelExpanded] = useState(false);

  const hasSubTool = activeTool !== null;
  const isNavigating = hasSubTool || activeCategory !== "scene";

  // AI generations display
  const today = new Date().toDateString();
  const usedToday = aiGenerationResetDate === today ? aiGenerationsUsed : 0;

  return (
    <div className="w-full bg-[oklch(0.08_0.01_265)] border-t border-border/20">
      {/* ── Back button + header ── */}
      {isNavigating && (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border/10">
          <button
            type="button"
            onClick={goBack}
            className="flex items-center gap-1 text-[10px] text-primary font-semibold"
          >
            <ChevronLeft className="size-3" />
            Back
          </button>
          <span className="text-[10px] text-muted-foreground">
            {activeTool
              ? activeTool.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
              : CATEGORIES.find((c) => c.id === activeCategory)?.label}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode(mode === "simple" ? "pro" : "simple")}
              className={`rounded-full px-2 py-0.5 text-[8px] font-bold transition-all ${
                mode === "pro"
                  ? "bg-primary/20 text-primary"
                  : "bg-surface text-muted-foreground"
              }`}
            >
              {mode === "simple" ? "SIMPLE" : "PRO"}
            </button>
          </div>
        </div>
      )}

      {/* ── Sub-tool content area ── */}
      {hasSubTool && (
        <div className="px-3 py-2 max-h-[180px] overflow-y-auto">
          <SubToolContent category={activeCategory} tool={activeTool} />
        </div>
      )}

      {/* ── Category content area ── */}
      {!hasSubTool && (
        <div className="px-3 py-2 max-h-[180px] overflow-y-auto">
          <CategoryContent
            category={activeCategory}
            onSelectTool={(t) => setTool(t)}
          />
        </div>
      )}

      {/* ── Bottom category bar (always visible) ── */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar px-3 py-1.5 border-t border-border/10">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.id && !hasSubTool;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                if (hasSubTool) {
                  goBack();
                  setCategory(cat.id);
                } else {
                  setCategory(cat.id);
                }
                setPanelExpanded(true);
              }}
              className={`flex flex-col items-center gap-0.5 shrink-0 rounded-lg px-2.5 py-1.5 text-[8px] font-semibold transition-all ${
                isActive
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground/50 hover:bg-surface hover:text-foreground/70"
              }`}
            >
              <Icon className="size-4" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Sub-tool content router ─── */
function SubToolContent({ tool }: { category: AnimeStudioCategory; tool: string }) {
  switch (tool) {
    case "add_character":
      return <AddCharacterPanel />;
    case "character_list":
      return <CharacterListPanel />;
    case "scene_list":
      return <SceneListPanel />;
    case "add_scene":
      return <AddScenePanel />;
    case "camera_presets":
      return <CameraPresetsPanel />;
    case "storyboard_create":
      return <StoryboardPanel />;
    case "ai_video":
      return <AIVideoPanel />;
    case "anime_effects":
      return <AnimeEffectsPanel />;
    default:
      return (
        <div className="text-[10px] text-muted-foreground text-center py-4">
          {tool.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
        </div>
      );
  }
}

/* ─── Category content router ─── */
function CategoryContent({
  category,
  onSelectTool,
}: {
  category: AnimeStudioCategory;
  onSelectTool: (tool: string) => void;
}) {
  switch (category) {
    case "characters":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="👤" label="Add Character" onClick={() => onSelectTool("add_character")} />
          <ToolButton icon="📋" label="My Characters" onClick={() => onSelectTool("character_list")} />
          <ToolButton icon="🎨" label="Expression" onClick={() => onSelectTool("expression")} />
          <ToolButton icon="🧩" label="Parts" onClick={() => onSelectTool("parts")} />
          <ToolButton icon="🎭" label="Reactions" onClick={() => onSelectTool("reactions")} />
        </div>
      );
    case "pose":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="🏃" label="Walk" onClick={() => onSelectTool("walk")} />
          <ToolButton icon="🏃‍♂️" label="Run" onClick={() => onSelectTool("run")} />
          <ToolButton icon="🦘" label="Jump" onClick={() => onSelectTool("jump")} />
          <ToolButton icon="⚔️" label="Fight" onClick={() => onSelectTool("fight")} />
          <ToolButton icon="👋" label="Wave" onClick={() => onSelectTool("wave")} />
          <ToolButton icon="🪑" label="Sit" onClick={() => onSelectTool("sit")} />
          <ToolButton icon="✨" label="Victory" onClick={() => onSelectTool("victory")} />
          <ToolButton icon="🎯" label="Point" onClick={() => onSelectTool("point")} />
          <ToolButton icon="💭" label="Think" onClick={() => onSelectTool("think")} />
        </div>
      );
    case "animation":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="⚡" label="Keyframes" onClick={() => onSelectTool("keyframes")} />
          <ToolButton icon="📈" label="Motion" onClick={() => onSelectTool("motion_presets")} />
          <ToolButton icon="🔄" label="Loop" onClick={() => onSelectTool("loop")} />
          <ToolButton icon="🎬" label="Entrance" onClick={() => onSelectTool("entrance")} />
          <ToolButton icon="🚪" label="Exit" onClick={() => onSelectTool("exit")} />
          <ToolButton icon="🎞️" label="Frame-by-Frame" onClick={() => onSelectTool("frame_by_frame")} />
        </div>
      );
    case "camera":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="📷" label="Presets" onClick={() => onSelectTool("camera_presets")} />
          <ToolButton icon="🗺️" label="Path" onClick={() => onSelectTool("camera_path")} />
          <ToolButton icon="🌀" label="Shake" onClick={() => onSelectTool("camera_shake")} />
          <ToolButton icon="🔭" label="Depth" onClick={() => onSelectTool("camera_depth")} />
          <ToolButton icon="🎨" label="Dutch" onClick={() => onSelectTool("dutch_angle")} />
        </div>
      );
    case "scene":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="➕" label="New Scene" onClick={() => onSelectTool("add_scene")} />
          <ToolButton icon="📋" label="All Scenes" onClick={() => onSelectTool("scene_list")} />
          <ToolButton icon="🖼️" label="Background" onClick={() => onSelectTool("background")} />
          <ToolButton icon="🧱" label="Layers" onClick={() => onSelectTool("layers")} />
          <ToolButton icon="🔀" label="Transition" onClick={() => onSelectTool("transition")} />
          <ToolButton icon="⏱️" label="Duration" onClick={() => onSelectTool("duration")} />
        </div>
      );
    case "storyboard":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="🎬" label="Create" onClick={() => onSelectTool("storyboard_create")} />
          <ToolButton icon="📖" label="View" onClick={() => onSelectTool("storyboard_view")} />
          <ToolButton icon="➡️" label="To Timeline" onClick={() => onSelectTool("storyboard_to_timeline")} />
        </div>
      );
    case "dialogue":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="💬" label="Speech" onClick={() => onSelectTool("speech_bubble")} />
          <ToolButton icon="💭" label="Thought" onClick={() => onSelectTool("thought_bubble")} />
          <ToolButton icon="📢" label="Shout" onClick={() => onSelectTool("shout_bubble")} />
          <ToolButton icon="🤫" label="Whisper" onClick={() => onSelectTool("whisper")} />
          <ToolButton icon="📝" label="Narration" onClick={() => onSelectTool("narration")} />
          <ToolButton icon="💥" label="Impact" onClick={() => onSelectTool("impact_text")} />
          <ToolButton icon="🔔" label="SFX Text" onClick={() => onSelectTool("sfx_text")} />
        </div>
      );
    case "effects":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="⚡" label="All Effects" onClick={() => onSelectTool("anime_effects")} />
          <ToolButton icon="💨" label="Speed Lines" onClick={() => onSelectTool("speed_lines")} />
          <ToolButton icon="💥" label="Impact" onClick={() => onSelectTool("impact")} />
          <ToolButton icon="✨" label="Glow" onClick={() => onSelectTool("glow")} />
          <ToolButton icon="🔥" label="Aura" onClick={() => onSelectTool("aura")} />
          <ToolButton icon="💫" label="Sparkle" onClick={() => onSelectTool("sparkle")} />
          <ToolButton icon="⚡" label="Lightning" onClick={() => onSelectTool("lightning")} />
        </div>
      );
    case "audio":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="🎵" label="Music" onClick={() => onSelectTool("music")} />
          <ToolButton icon="🔊" label="SFX" onClick={() => onSelectTool("sfx")} />
          <ToolButton icon="🗣️" label="Voice" onClick={() => onSelectTool("voice")} />
          <ToolButton icon="📢" label="Impact SFX" onClick={() => onSelectTool("impact_sfx")} />
          <ToolButton icon="🌊" label="Ambient" onClick={() => onSelectTool("ambient")} />
        </div>
      );
    case "text":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="📝" label="Title" onClick={() => onSelectTool("title_card")} />
          <ToolButton icon="🦸" label="Impact" onClick={() => onSelectTool("impact_text")} />
          <ToolButton icon="📖" label="Manga" onClick={() => onSelectTool("manga_text")} />
          <ToolButton icon="🏷️" label="Name Tag" onClick={() => onSelectTool("name_tag")} />
          <ToolButton icon="📋" label="Caption" onClick={() => onSelectTool("caption")} />
        </div>
      );
    case "assets":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="🧑" label="Characters" onClick={() => onSelectTool("asset_characters")} />
          <ToolButton icon="🏔️" label="Backgrounds" onClick={() => onSelectTool("asset_backgrounds")} />
          <ToolButton icon="🪄" label="Props" onClick={() => onSelectTool("asset_props")} />
          <ToolButton icon="😊" label="Expressions" onClick={() => onSelectTool("asset_expressions")} />
          <ToolButton icon="🎬" label="Presets" onClick={() => onSelectTool("asset_presets")} />
        </div>
      );
    case "ai":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="🎬" label="AI Video" onClick={() => onSelectTool("ai_video")} />
          <ToolButton icon="🎭" label="AI Character" onClick={() => onSelectTool("ai_character")} />
          <ToolButton icon="🖼️" label="AI Scene" onClick={() => onSelectTool("ai_scene")} />
          <ToolButton icon="📖" label="AI Story" onClick={() => onSelectTool("ai_story")} />
          <ToolButton icon="📷" label="AI Camera" onClick={() => onSelectTool("ai_camera")} />
        </div>
      );
    case "motion":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="🏃" label="Walk Cycle" onClick={() => onSelectTool("walk_cycle")} />
          <ToolButton icon="🌊" label="Float" onClick={() => onSelectTool("float")} />
          <ToolButton icon="🔄" label="Rotate" onClick={() => onSelectTool("rotate")} />
          <ToolButton icon="💫" label="Bounce" onClick={() => onSelectTool("bounce")} />
          <ToolButton icon="💨" label="Slide" onClick={() => onSelectTool("slide")} />
        </div>
      );
    case "more":
      return (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <ToolButton icon="⚙️" label="Settings" onClick={() => onSelectTool("settings")} />
          <ToolButton icon="📤" label="Export" onClick={() => onSelectTool("export")} />
          <ToolButton icon="💾" label="Save" onClick={() => onSelectTool("save")} />
          <ToolButton icon="📐" label="Simple/Pro" onClick={() => onSelectTool("mode")} />
        </div>
      );
    default:
      return <div className="text-[10px] text-muted-foreground py-3 text-center">Select a category</div>;
  }
}

/* ─── Shared tool button ─── */
function ToolButton({
  icon,
  label,
  onClick,
  tier,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  tier?: "free" | "premium" | "premium_plus";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="shrink-0 flex flex-col items-center gap-1 rounded-xl bg-surface/80 hover:bg-surface-raised px-3 py-2 min-w-[64px] transition-all"
    >
      <span className="text-lg">{icon}</span>
      <span className="text-[9px] font-semibold text-foreground/70">{label}</span>
      {tier && tier !== "free" && (
        <span className={`text-[7px] font-bold px-1 rounded ${
          tier === "premium" ? "bg-primary/20 text-primary" : "bg-purple-500/20 text-purple-400"
        }`}>
          {tier === "premium" ? "PRO" : "PRO+"}
        </span>
      )}
    </button>
  );
}
