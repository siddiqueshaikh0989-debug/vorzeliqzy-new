/**
 * ToolRail — Vertical tool navigation for the desktop editor left panel.
 * Replaces the scattered toolbar with organized categories.
 */
import { useState } from "react";
import {
  Upload,
  Scissors,
  Sparkles,
  Music4,
  Type,
  Captions,
  Wand2,
  SlidersHorizontal,
  Diamond,
  MoveRight,
  Shapes,
  Blend,
  Users,
  Pipette,
  Eye,
  Sun,
  Sticker,
  Box,
  Volume2,
  Layers,
  Film,
  Crosshair,
  BarChart3,
  Music,
  Mic2,
  Globe,
  Grid3X3,
  Camera,
  LayoutTemplate,
  Zap,
  Image,
  Gauge,
  Hand,
  Snowflake,
  Focus,
  Download,
  Settings,
  MoreHorizontal,
  ChevronRight,
  Star,
  Crown,
} from "lucide-react";
import { useEditor, type ToolPanel } from "./EditorContext";

interface ToolItem {
  label: string;
  icon: typeof Scissors;
  panel: ToolPanel;
  free?: boolean;
  premium?: boolean;
  premiumPlus?: boolean;
  ai?: boolean;
}

interface ToolCategory {
  id: string;
  label: string;
  icon: typeof Scissors;
  color: string;
  tools: ToolItem[];
}

const toolCategories: ToolCategory[] = [
  {
    id: "media",
    label: "Media",
    icon: Upload,
    color: "text-cyan-400",
    tools: [
      { label: "Import", icon: Upload, panel: "media-bin" },
      { label: "Media Bin", icon: Grid3X3, panel: "media-bin" },
      { label: "Assets", icon: Layers, panel: "asset-library" },
      { label: "Stock", icon: Image, panel: "media-bin" },
    ],
  },
  {
    id: "edit",
    label: "Edit",
    icon: Scissors,
    color: "text-foreground/70",
    tools: [
      { label: "Speed", icon: Gauge, panel: "speed" },
      { label: "Transform", icon: MoveRight, panel: "transform" },
      { label: "Rotate", icon: Focus, panel: "transform" },
      { label: "Keyframes", icon: Diamond, panel: "keyframe-editor" },
      { label: "Smart Cut", icon: Scissors, panel: "smart-cut" },
    ],
  },
  {
    id: "ai",
    label: "AI",
    icon: Sparkles,
    color: "text-gold",
    tools: [
      { label: "AI Edit", icon: Sparkles, panel: "ai", ai: true },
      { label: "Copilot", icon: Sparkles, panel: "auto-edit", ai: true },
      { label: "Captions", icon: Captions, panel: "captions", ai: true },
      { label: "Voice AI", icon: Mic2, panel: "voice-recorder", ai: true },
      { label: "Voice Changer", icon: Volume2, panel: "voice-changer", ai: true, premium: true },
      { label: "BG Remove", icon: Eye, panel: "cutout", ai: true },
      { label: "Reframe", icon: Grid3X3, panel: "aspect-converter", ai: true, premium: true },
      { label: "Relight", icon: Sun, panel: "background", ai: true, premium: true },
      { label: "Script→Video", icon: Film, panel: "ai-director", ai: true, premiumPlus: true },
      { label: "AI Director", icon: Star, panel: "ai-director", ai: true, premiumPlus: true },
      {
        label: "Content Factory",
        icon: Zap,
        panel: "ai-content-factory",
        ai: true,
        premiumPlus: true,
      },
      {
        label: "AI Director Pro",
        icon: Crown,
        panel: "ai-creative-director",
        ai: true,
        premiumPlus: true,
      },
      { label: "Rough Cut", icon: Film, panel: "ai-rough-cut", ai: true, premiumPlus: true },
      {
        label: "Creative WS",
        icon: Sparkles,
        panel: "creative-workspace",
        ai: true,
        premiumPlus: true,
      },
      { label: "Team", icon: Users, panel: "team-workspaces", premiumPlus: true },
      {
        label: "Production+",
        icon: Crown,
        panel: "premium-plus-creation",
        ai: true,
        premiumPlus: true,
      },
    ],
  },
  {
    id: "audio",
    label: "Audio",
    icon: Music4,
    color: "text-teal",
    tools: [
      { label: "Controls", icon: Volume2, panel: "audio-controls" },
      { label: "Mixer", icon: BarChart3, panel: "audio-mixer" },
      { label: "Music", icon: Music, panel: "music-library" },
      { label: "Record", icon: Mic2, panel: "voice-recorder" },
      { label: "Beat Sync", icon: Music, panel: "beat-workflow" },
      { label: "Visualizer", icon: BarChart3, panel: "audio-viz" },
      { label: "Ducking", icon: Volume2, panel: "audio-controls" },
      { label: "Enhance", icon: Sparkles, panel: "audio-controls", premium: true },
    ],
  },
  {
    id: "text",
    label: "Text",
    icon: Type,
    color: "text-pink-400",
    tools: [
      { label: "Text Editor", icon: Type, panel: "text-editor" },
      { label: "Captions", icon: Captions, panel: "captions" },
      { label: "Kinetic Caps", icon: Zap, panel: "kinetic-captions" },
      { label: "Subtitle", icon: Globe, panel: "subtitle-translator" },
      { label: "Title Designer", icon: Type, panel: "adv-title-designer", premium: true },
      { label: "3D Text", icon: Box, panel: "text-3d", premiumPlus: true },
      { label: "Teleprompter", icon: Type, panel: "teleprompter" },
    ],
  },
  {
    id: "effects",
    label: "Effects",
    icon: Wand2,
    color: "text-purple-400",
    tools: [
      { label: "Effects", icon: Wand2, panel: "effects" },
      { label: "Filters", icon: Sun, panel: "filters" },
      { label: "Transitions", icon: Blend, panel: "transitions" },
      { label: "VFX Stack", icon: Layers, panel: "vfx-stack" },
      { label: "Presets", icon: Star, panel: "presets" },
      { label: "Before/After", icon: Eye, panel: "before-after" },
    ],
  },
  {
    id: "pro",
    label: "Pro",
    icon: SlidersHorizontal,
    color: "text-amber-400",
    tools: [
      { label: "Color Grade", icon: SlidersHorizontal, panel: "adjust" },
      { label: "Curves", icon: Sun, panel: "curves" },
      { label: "Masking", icon: Shapes, panel: "mask" },
      { label: "Chroma Key", icon: Pipette, panel: "chroma-key" },
      { label: "Tracking", icon: Crosshair, panel: "motion-tracking" },
      { label: "Keyframes", icon: Diamond, panel: "keyframe-editor" },
      { label: "Animation", icon: MoveRight, panel: "animation" },
      { label: "Motion Graph", icon: MoveRight, panel: "motion-graph" },
      { label: "Bézier Keys", icon: Diamond, panel: "bezier-keyframe-editor" },
      { label: "Speed Curve", icon: Gauge, panel: "speed-curve-editor" },
      { label: "Motion Path", icon: MoveRight, panel: "motion-path" },
      { label: "Virtual Camera", icon: Camera, panel: "virtual-camera" },
      { label: "Motion Studio", icon: Wand2, panel: "animate-motion-studio" },
      { label: "Stabilize", icon: Focus, panel: "stabilize", premium: true },
      { label: "Scopes", icon: BarChart3, panel: "video-scopes", premium: true },
    ],
  },
  {
    id: "studio",
    label: "Studio",
    icon: LayoutTemplate,
    color: "text-blue-400",
    tools: [
      { label: "Templates", icon: LayoutTemplate, panel: "templates" },
      { label: "Collage", icon: Grid3X3, panel: "collage" },
      { label: "Photo Motion", icon: Image, panel: "photo-motion" },
      { label: "Storyboards", icon: Film, panel: "storyboard" },
      { label: "Thumbnail", icon: Image, panel: "thumbnail-maker" },
      { label: "Brand Kit", icon: Star, panel: "brand-kit" },
      { label: "Photo Studio", icon: Camera, panel: "photo-studio" },
      { label: "Anime Studio", icon: Sparkles, panel: "anime-studio" },
      { label: "Search All", icon: Focus, panel: "universal-search" },
    ],
  },
];

export function ToolRail() {
  const { activePanel, setActivePanel } = useEditor();
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  // Find which category the active panel belongs to
  const activeCategory = toolCategories.find((cat) =>
    cat.tools.some((t) => t.panel === activePanel),
  );

  return (
    <div className="flex h-full flex-col bg-[oklch(0.08_0.01_265)]">
      {/* Category icons */}
      <div className="flex flex-col gap-0.5 px-1.5 pt-2 pb-1">
        {toolCategories.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory?.id === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                if (expandedCategory === cat.id) {
                  setExpandedCategory(null);
                } else {
                  setExpandedCategory(cat.id);
                  // Open first tool in category
                  const firstTool = cat.tools[0];
                  if (firstTool) setActivePanel(firstTool.panel);
                }
              }}
              className={`flex items-center gap-2 rounded-xl px-2.5 py-2 transition-all ${
                isActive
                  ? "bg-primary/10 text-primary border border-primary/20"
                  : "text-muted-foreground/50 hover:bg-surface hover:text-foreground/70 border border-transparent"
              }`}
              title={cat.label}
            >
              <Icon className="size-4 shrink-0" strokeWidth={1.8} />
              <span className="text-[10px] font-semibold truncate hidden xl:block">
                {cat.label}
              </span>
              {isActive && (
                <ChevronRight className="size-3 ml-auto shrink-0 opacity-50 hidden xl:block" />
              )}
            </button>
          );
        })}
      </div>

      {/* Expanded category tools */}
      {expandedCategory && (
        <div className="flex-1 overflow-y-auto border-t border-border/20 px-2 pt-2 pb-4">
          <p className="text-[9px] font-bold tracking-[0.12em] uppercase text-muted-foreground/30 px-2 mb-1.5">
            {toolCategories.find((c) => c.id === expandedCategory)?.label}
          </p>
          <div className="space-y-0.5">
            {toolCategories
              .find((c) => c.id === expandedCategory)
              ?.tools.map((tool) => {
                const ToolIcon = tool.icon;
                const isActive = activePanel === tool.panel;
                return (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={() => setActivePanel(isActive ? null : tool.panel)}
                    className={`flex items-center gap-2 w-full rounded-lg px-2.5 py-2 text-left transition-all ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground/50 hover:bg-surface hover:text-foreground/70"
                    }`}
                  >
                    <ToolIcon className="size-3.5 shrink-0" strokeWidth={1.8} />
                    <span className="text-[10px] font-medium truncate">{tool.label}</span>
                    <div className="ml-auto flex items-center gap-0.5 shrink-0">
                      {tool.ai && <div className="w-1.5 h-1.5 rounded-full bg-gold" />}
                      {tool.premium && <Crown className="size-2.5 text-gold/60" />}
                      {tool.premiumPlus && <Crown className="size-2.5 text-purple-400" />}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* Bottom: Settings */}
      <div className="mt-auto border-t border-border/20 px-1.5 py-2">
        <button
          type="button"
          onClick={() =>
            setActivePanel(activePanel === "project-manager" ? null : "project-manager")
          }
          className={`flex items-center gap-2 w-full rounded-xl px-2.5 py-2 transition-all ${
            activePanel === "project-manager"
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground/40 hover:bg-surface hover:text-foreground/60"
          }`}
        >
          <Settings className="size-4" strokeWidth={1.8} />
          <span className="text-[10px] font-semibold hidden xl:block">Settings</span>
        </button>
      </div>
    </div>
  );
}
