/**
 * Anime Studio Sub-panels
 * All bottom-based sub-tool panels for the anime studio.
 * Each panel is a small, focused component.
 */

import { useState } from "react";
import { useAnimeStudio } from "@/lib/anime-studio/anime-context";

/* ─── Character Panels ─── */

export function AddCharacterPanel() {
  const { addCharacter, goBack } = useAnimeStudio();
  const [name, setName] = useState("");

  const handleAdd = () => {
    if (!name.trim()) return;
    addCharacter({
      name: name.trim(),
      fullBodyUrl: `https://picsum.photos/seed/char_${Date.now()}/200/400`,
      parts: [],
      expressions: ["neutral", "happy", "sad"],
      currentExpression: "neutral",
      poses: [],
      tier: "free",
      tags: [],
      thumbnail: `https://picsum.photos/seed/char_thumb_${Date.now()}/100/100`,
    });
    goBack();
  };

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-foreground">Add Character</h3>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Character name..."
        className="w-full rounded-lg bg-surface border border-border/30 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/50"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => { /* import from media bin */ }}
          className="flex-1 rounded-lg bg-surface border border-border/30 px-3 py-2 text-[10px] font-semibold text-foreground/70"
        >
          Import Image
        </button>
        <button
          type="button"
          onClick={handleAdd}
          className="flex-1 rounded-lg bg-primary px-3 py-2 text-[10px] font-semibold text-primary-foreground"
        >
          Add
        </button>
      </div>
    </div>
  );
}

export function CharacterListPanel() {
  const { characters, selectedCharacterId, selectCharacter, removeCharacter } = useAnimeStudio();

  if (characters.length === 0) {
    return (
      <div className="text-center py-4">
        <p className="text-[10px] text-muted-foreground">No characters yet. Add one to get started.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-foreground">Characters ({characters.length})</h3>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {characters.map((char) => (
          <button
            key={char.id}
            type="button"
            onClick={() => selectCharacter(selectedCharacterId === char.id ? null : char.id)}
            className={`shrink-0 rounded-xl p-2 min-w-[72px] text-center transition-all ${
              selectedCharacterId === char.id
                ? "bg-primary/15 ring-1 ring-primary"
                : "bg-surface border border-border/20"
            }`}
          >
            <img
              src={char.thumbnail}
              alt={char.name}
              className="w-10 h-10 rounded-lg object-cover mx-auto mb-1"
            />
            <span className="text-[9px] font-semibold text-foreground/80 block truncate max-w-[64px]">
              {char.name}
            </span>
          </button>
        ))}
      </div>
      {selectedCharacterId && (
        <button
          type="button"
          onClick={() => { removeCharacter(selectedCharacterId); }}
          className="w-full rounded-lg bg-destructive/10 px-3 py-1.5 text-[10px] font-semibold text-destructive"
        >
          Remove Character
        </button>
      )}
    </div>
  );
}

/* ─── Scene Panels ─── */

export function AddScenePanel() {
  const { addScene, goBack } = useAnimeStudio();
  const [name, setName] = useState("");

  const handleAdd = () => {
    const sceneName = name.trim();
    addScene(sceneName ? { name: sceneName } : {});
    goBack();
  };

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-foreground">New Scene</h3>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Scene name..."
        className="w-full rounded-lg bg-surface border border-border/30 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/50"
      />
      <div className="flex gap-2">
        {["Blank", "Sky", "City", "Forest", "Room"].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              addScene({
                name: preset,
                backgroundUrl: `https://picsum.photos/seed/scene_${preset.toLowerCase()}/640/360`,
              });
              goBack();
            }}
            className="shrink-0 rounded-lg bg-surface border border-border/20 px-2.5 py-1.5 text-[9px] font-semibold text-foreground/70"
          >
            {preset}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={handleAdd}
        className="w-full rounded-lg bg-primary px-3 py-2 text-[10px] font-semibold text-primary-foreground"
      >
        Create Scene
      </button>
    </div>
  );
}

export function SceneListPanel() {
  const { scenes, selectedSceneId, selectScene, duplicateScene, removeScene, addSceneToTimeline } = useAnimeStudio();

  if (scenes.length === 0) {
    return (
      <div className="text-center py-4">
        <p className="text-[10px] text-muted-foreground">No scenes yet. Create one to start building.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-foreground">Scenes ({scenes.length})</h3>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {scenes.map((scene) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => selectScene(selectedSceneId === scene.id ? null : scene.id)}
            className={`shrink-0 rounded-xl p-2 min-w-[80px] text-center transition-all ${
              selectedSceneId === scene.id
                ? "bg-primary/15 ring-1 ring-primary"
                : "bg-surface border border-border/20"
            }`}
          >
            <div
              className="w-12 h-8 rounded-md mx-auto mb-1"
              style={{ backgroundColor: scene.backgroundColor }}
            />
            <span className="text-[9px] font-semibold text-foreground/80 block truncate max-w-[72px]">
              {scene.name}
            </span>
            <span className="text-[8px] text-muted-foreground">{scene.duration}s</span>
          </button>
        ))}
      </div>
      {selectedSceneId && (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => addSceneToTimeline(selectedSceneId)}
            className="flex-1 rounded-lg bg-primary/10 px-2 py-1.5 text-[9px] font-semibold text-primary"
          >
            → Timeline
          </button>
          <button
            type="button"
            onClick={() => duplicateScene(selectedSceneId)}
            className="flex-1 rounded-lg bg-surface border border-border/20 px-2 py-1.5 text-[9px] font-semibold text-foreground/70"
          >
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => removeScene(selectedSceneId)}
            className="flex-1 rounded-lg bg-destructive/10 px-2 py-1.5 text-[9px] font-semibold text-destructive"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Camera Presets ─── */

export function CameraPresetsPanel() {
  const { selectedSceneId, updateSceneCamera } = useAnimeStudio();
  const presets = [
    { id: "static", label: "Static", icon: "📷" },
    { id: "pan_left", label: "Pan Left", icon: "←" },
    { id: "pan_right", label: "Pan Right", icon: "→" },
    { id: "zoom_in", label: "Zoom In", icon: "🔍" },
    { id: "zoom_out", label: "Zoom Out", icon: "🔎" },
    { id: "shake_mild", label: "Shake", icon: "🌀" },
    { id: "tracking_shot", label: "Track", icon: "🎯" },
    { id: "parallax", label: "Parallax", icon: "层" },
  ];

  if (!selectedSceneId) {
    return <div className="text-[10px] text-muted-foreground py-3 text-center">Select a scene first</div>;
  }

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-foreground">Camera Presets</h3>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => updateSceneCamera(selectedSceneId, { preset: preset.id as never })}
            className="shrink-0 flex flex-col items-center gap-0.5 rounded-xl bg-surface border border-border/20 px-3 py-2 min-w-[56px]"
          >
            <span className="text-base">{preset.icon}</span>
            <span className="text-[8px] font-semibold text-foreground/70">{preset.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── Storyboard Panel ─── */

export function StoryboardPanel() {
  const { scenes, storyboard, createStoryboard, convertStoryboardToTimeline } = useAnimeStudio();

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-foreground">Storyboard</h3>
      {!storyboard ? (
        <div className="space-y-2">
          <p className="text-[10px] text-muted-foreground">
            Create a storyboard from your {scenes.length} scenes.
          </p>
          <button
            type="button"
            onClick={createStoryboard}
            disabled={scenes.length === 0}
            className="w-full rounded-lg bg-primary px-3 py-2 text-[10px] font-semibold text-primary-foreground disabled:opacity-50"
          >
            Create Storyboard
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {storyboard.panels.map((panel, i) => (
              <div
                key={panel.id}
                className="shrink-0 rounded-lg bg-surface border border-border/20 p-1.5 min-w-[60px] text-center"
              >
                <div className="text-[8px] text-primary font-bold mb-0.5">#{i + 1}</div>
                <div className="text-[9px] text-foreground/80 truncate max-w-[56px]">
                  {panel.duration}s
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={convertStoryboardToTimeline}
            className="w-full rounded-lg bg-primary/10 px-3 py-2 text-[10px] font-semibold text-primary"
          >
            Convert to Timeline →
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── AI Video Panel ─── */

export function AIVideoPanel() {
  const { generateAIVideo, getAIGenerationsRemaining, getAIMaxDuration, aiVideoResults } = useAnimeStudio();
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<"anime" | "cartoon" | "manga" | "chibi">("anime");
  const [duration, setDuration] = useState(4);

  const remaining = getAIGenerationsRemaining();
  const maxDur = getAIMaxDuration();
  const activeGeneration = aiVideoResults.find((r) => r.status === "generating" || r.status === "processing");

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-foreground">AI Video Generator</h3>
        <span className="text-[9px] text-muted-foreground">
          {remaining}/{1} remaining · Max {maxDur}s
        </span>
      </div>
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Describe your anime scene..."
        rows={2}
        className="w-full rounded-lg bg-surface border border-border/30 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/50 resize-none"
      />
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {(["anime", "cartoon", "manga", "chibi"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStyle(s)}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-[9px] font-semibold transition-all ${
              style === s
                ? "bg-primary/15 text-primary"
                : "bg-surface text-muted-foreground"
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[9px] text-muted-foreground">Duration:</span>
        <input
          type="range"
          min={1}
          max={maxDur}
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
          className="flex-1 h-1 accent-primary"
        />
        <span className="text-[9px] text-foreground/70 w-6 text-right">{duration}s</span>
      </div>
      {activeGeneration ? (
        <div className="space-y-1">
          <div className="h-1.5 bg-surface rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${activeGeneration.progress}%` }}
            />
          </div>
          <span className="text-[9px] text-muted-foreground">
            Generating... {Math.round(activeGeneration.progress)}%
          </span>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (!prompt.trim()) return;
            generateAIVideo({
              prompt: prompt.trim(),
              style,
              aspectRatio: "9:16",
              duration,
              referenceImageUrl: null,
              cameraDirection: "",
              characterDescription: "",
              environment: "",
              action: "",
              lighting: "",
              mood: "",
            });
          }}
          disabled={!prompt.trim() || remaining <= 0}
          className="w-full rounded-lg bg-gradient-to-r from-primary to-ember px-3 py-2 text-[10px] font-bold text-primary-foreground disabled:opacity-50"
        >
          Generate Video
        </button>
      )}
      {aiVideoResults.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {aiVideoResults.filter((r) => r.status === "complete").map((r) => (
            <div
              key={r.id}
              className="shrink-0 rounded-lg bg-surface border border-border/20 p-1"
            >
              <img
                src={r.thumbnail}
                alt="AI Generated"
                className="w-16 h-10 rounded object-cover"
              />
              <span className="text-[8px] text-muted-foreground block text-center">{r.duration}s</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Anime Effects Panel ─── */

export function AnimeEffectsPanel() {
  const effects = [
    { id: "speed_lines", name: "Speed Lines", icon: "💨", tier: "free" as const },
    { id: "impact_flash", name: "Impact Flash", icon: "💥", tier: "free" as const },
    { id: "screen_shake", name: "Screen Shake", icon: "🌀", tier: "free" as const },
    { id: "glow", name: "Glow", icon: "✨", tier: "free" as const },
    { id: "aura", name: "Aura", icon: "🔥", tier: "free" as const },
    { id: "smoke", name: "Smoke", icon: "💨", tier: "free" as const },
    { id: "sparks", name: "Sparks", icon: "⚡", tier: "free" as const },
    { id: "sparkle", name: "Sparkle", icon: "💫", tier: "free" as const },
    { id: "comic_burst", name: "Comic Burst", icon: "💥", tier: "free" as const },
    { id: "hit_impact", name: "Hit Impact", icon: "👊", tier: "free" as const },
    { id: "lightning", name: "Lightning", icon: "⚡", tier: "free" as const },
    { id: "dramatic_flash", name: "Dramatic", icon: "🌟", tier: "free" as const },
    { id: "energy_burst", name: "Energy Burst", icon: "💫", tier: "premium" as const },
    { id: "afterimage", name: "Afterimage", icon: "👻", tier: "premium" as const },
    { id: "lens_flare", name: "Lens Flare", icon: "☀️", tier: "premium" as const },
    { id: "rain_overlay", name: "Rain", icon: "🌧️", tier: "premium" as const },
    { id: "petals_falling", name: "Petals", icon: "🌸", tier: "premium" as const },
    { id: "volumetric_fog", name: "Fog", icon: "🌫️", tier: "premium_plus" as const },
    { id: "holographic_glow", name: "Holographic", icon: "🌈", tier: "premium_plus" as const },
    { id: "dream_sequence", name: "Dream", icon: "💭", tier: "premium_plus" as const },
  ];

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-foreground">Anime Effects</h3>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {effects.map((fx) => (
          <button
            key={fx.id}
            type="button"
            className="shrink-0 flex flex-col items-center gap-0.5 rounded-xl bg-surface border border-border/20 px-2.5 py-2 min-w-[56px]"
          >
            <span className="text-base">{fx.icon}</span>
            <span className="text-[8px] font-semibold text-foreground/70">{fx.name}</span>
            {fx.tier !== "free" && (
              <span className={`text-[7px] font-bold px-1 rounded ${
                fx.tier === "premium" ? "bg-primary/20 text-primary" : "bg-purple-500/20 text-purple-400"
              }`}>
                {fx.tier === "premium" ? "PRO" : "PRO+"}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
