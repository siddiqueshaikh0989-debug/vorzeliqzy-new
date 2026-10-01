import { useState } from "react";
import { Eye, Play, Pause, Maximize2, Split, Sparkles, Filter, Zap, Camera, Film, Image } from "lucide-react";

type PreviewSource = "photo" | "video" | "my-media";
type PreviewMode = "before-after" | "side-by-side" | "overlay";

interface EffectPreview {
  id: string;
  name: string;
  category: string;
  thumbnail: string;
  animated: boolean;
  intensity: number;
  previewDescription: string;
}

const SAMPLE_PHOTOS = [
  { id: "p1", label: "Portrait", gradient: "from-amber-800 to-amber-600", icon: "👤" },
  { id: "p2", label: "Landscape", gradient: "from-emerald-800 to-sky-700", icon: "🏔️" },
  { id: "p3", label: "Night", gradient: "from-slate-900 to-indigo-900", icon: "🌙" },
  { id: "p4", label: "Product", gradient: "from-gray-700 to-gray-500", icon: "📦" },
  { id: "p5", label: "Food", gradient: "from-orange-800 to-amber-600", icon: "🍕" },
  { id: "p6", label: "Architecture", gradient: "from-slate-700 to-blue-800", icon: "🏛️" },
];

const SAMPLE_VIDEOS = [
  { id: "v1", label: "Talking Head", icon: "🎙️", type: "talking" },
  { id: "v2", label: "Gaming", icon: "🎮", type: "gaming" },
  { id: "v3", label: "Cinematic", icon: "🎬", type: "cinematic" },
  { id: "v4", label: "Outdoor", icon: "🌳", type: "outdoor" },
  { id: "v5", label: "Fast Motion", icon: "🏃", type: "fast" },
  { id: "v6", label: "Slow Motion", icon: "🎞️", type: "slow" },
];

const EFFECT_PREVIEWS: EffectPreview[] = [
  { id: "shake", name: "Shake", category: "motion", thumbnail: "📳", animated: true, intensity: 0.7, previewDescription: "Camera shake with amplitude control" },
  { id: "flash", name: "Flash", category: "light", thumbnail: "⚡", animated: true, intensity: 0.8, previewDescription: "White flash burst" },
  { id: "glow", name: "Glow", category: "light", thumbnail: "✨", animated: false, intensity: 0.5, previewDescription: "Soft bloom effect" },
  { id: "zoom", name: "Zoom", category: "motion", thumbnail: "🔍", animated: true, intensity: 0.6, previewDescription: "Dynamic zoom pulse" },
  { id: "glitch", name: "Glitch", category: "distortion", thumbnail: "📺", animated: true, intensity: 0.7, previewDescription: "Digital glitch distortion" },
  { id: "rgb-split", name: "RGB Split", category: "distortion", thumbnail: "🔴🟢🔵", animated: true, intensity: 0.5, previewDescription: "Chromatic aberration split" },
  { id: "vhs", name: "VHS", category: "vintage", thumbnail: "📼", animated: true, intensity: 0.6, previewDescription: "VHS tape degradation" },
  { id: "film", name: "Film Grain", category: "vintage", thumbnail: "🎞️", animated: false, intensity: 0.4, previewDescription: "Analog film grain texture" },
  { id: "light-leak", name: "Light Leak", category: "light", thumbnail: "🌅", animated: true, intensity: 0.5, previewDescription: "Lens light leak overlay" },
  { id: "blur", name: "Blur", category: "blur", thumbnail: "🌫️", animated: false, intensity: 0.6, previewDescription: "Gaussian blur effect" },
  { id: "motion-blur", name: "Motion Blur", category: "blur", thumbnail: "💨", animated: true, intensity: 0.7, previewDescription: "Directional motion blur" },
  { id: "cinematic", name: "Cinematic", category: "color", thumbnail: "🎬", animated: false, intensity: 0.5, previewDescription: "Film look with warm tones" },
  { id: "dramatic", name: "Dramatic", category: "color", thumbnail: "🌗", animated: false, intensity: 0.6, previewDescription: "High contrast dramatic look" },
  { id: "particles", name: "Particles", category: "vfx", thumbnail: "🌟", animated: true, intensity: 0.5, previewDescription: "Floating particle overlay" },
  { id: "distort", name: "Distortion", category: "distortion", thumbnail: "🌊", animated: true, intensity: 0.6, previewDescription: "Wave distortion effect" },
  { id: "lens", name: "Lens Effects", category: "light", thumbnail: "📷", animated: false, intensity: 0.4, previewDescription: "Lens flare and bokeh" },
];

const CATEGORIES = [
  { id: "all", label: "All", icon: "✨" },
  { id: "motion", label: "Motion", icon: "💫" },
  { id: "light", label: "Light", icon: "💡" },
  { id: "distortion", label: "Distortion", icon: "🌊" },
  { id: "vintage", label: "Vintage", icon: "🎞️" },
  { id: "blur", label: "Blur", icon: "🌫️" },
  { id: "color", label: "Color", icon: "🎨" },
  { id: "vfx", label: "VFX", icon: "⭐" },
];

export function EffectsPreviewSystem({ onClose }: { onClose: () => void }) {
  const [previewSource, setPreviewSource] = useState<PreviewSource>("photo");
  const [previewMode, setPreviewMode] = useState<PreviewMode>("before-after");
  const [selectedPhoto, setSelectedPhoto] = useState(SAMPLE_PHOTOS[0]!.id);
  const [selectedVideo, setSelectedVideo] = useState(SAMPLE_VIDEOS[0]!.id);
  const [selectedEffect, setSelectedEffect] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState("all");
  const [isPlaying, setIsPlaying] = useState(false);
  const [sliderPos, setSliderPos] = useState(50);
  const [effectIntensity, setEffectIntensity] = useState(70);
  const [favorites, setFavorites] = useState<string[]>(["glow", "cinematic"]);

  const filtered = EFFECT_PREVIEWS.filter(e => activeCategory === "all" || e.category === activeCategory);
  const currentSample = previewSource === "photo"
    ? SAMPLE_PHOTOS.find(p => p.id === selectedPhoto)
    : SAMPLE_VIDEOS.find(v => v.id === selectedVideo);

  const toggleFavorite = (id: string) => {
    setFavorites(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);
  };

  const getFilterStyle = (effectId: string, intensity: number): React.CSSProperties => {
    const i = intensity / 100;
    switch (effectId) {
      case "cinematic": return { filter: `sepia(${i * 0.3}) saturate(${1 + i * 0.3}) contrast(${1 + i * 0.1})` };
      case "dramatic": return { filter: `contrast(${1 + i * 0.4}) brightness(${1 - i * 0.1})` };
      case "glow": return { filter: `brightness(${1 + i * 0.3}) blur(${i * 2}px)` };
      case "blur": return { filter: `blur(${i * 4}px)` };
      case "vhs": return { filter: `sepia(${i * 0.2}) contrast(${1 + i * 0.2}) hue-rotate(${i * 10}deg)` };
      case "film": return { filter: `sepia(${i * 0.15}) contrast(${1 + i * 0.15}) brightness(${0.95 + i * 0.05})` };
      case "light-leak": return { filter: `brightness(${1 + i * 0.2}) saturate(${1 + i * 0.4})` };
      default: return {};
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Preview source tabs */}
      <div className="flex border-b border-border/40">
        {([
          { id: "photo" as const, label: "Photo", icon: Camera },
          { id: "video" as const, label: "Video", icon: Film },
          { id: "my-media" as const, label: "My Media", icon: Image },
        ]).map(src => (
          <button
            key={src.id}
            onClick={() => setPreviewSource(src.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[10px] font-semibold transition-colors ${
              previewSource === src.id ? "text-ember border-b-2 border-ember" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <src.icon className="size-3" />
            {src.label}
          </button>
        ))}
      </div>

      {/* Preview area */}
      <div className="relative bg-black aspect-video mx-3 mt-3 rounded-xl overflow-hidden border border-border/30">
        {/* Before/after split */}
        <div className="absolute inset-0">
          {/* After (with effect) */}
          <div className="absolute inset-0" style={selectedEffect ? getFilterStyle(selectedEffect, effectIntensity) : undefined}>
            {previewSource === "photo" && currentSample && "gradient" in currentSample ? (
              <div className={`w-full h-full bg-gradient-to-br ${(currentSample as typeof SAMPLE_PHOTOS[0]).gradient} flex items-center justify-center`}>
                <span className="text-4xl">{(currentSample as typeof SAMPLE_PHOTOS[0]).icon}</span>
              </div>
            ) : previewSource === "video" && currentSample && "type" in currentSample ? (
              <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-600 flex items-center justify-center relative">
                <span className="text-4xl">{(currentSample as typeof SAMPLE_VIDEOS[0]).icon}</span>
                {/* Animated scan line for video preview */}
                <div className="absolute inset-0 overflow-hidden">
                  <div className="w-full h-0.5 bg-white/20 animate-[scan_3s_linear_infinite]" />
                </div>
              </div>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-surface to-surface-raised flex items-center justify-center">
                <Image className="size-8 text-muted-foreground/30" />
              </div>
            )}
          </div>

          {/* Before (original) — only visible in before-after mode */}
          {previewMode === "before-after" && (
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-700 flex items-center justify-center">
                <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Original</span>
              </div>
            </div>
          )}

          {/* Split line */}
          {previewMode === "before-after" && selectedEffect && (
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/80 z-10 cursor-ew-resize"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                <Split className="size-3 text-black" />
              </div>
            </div>
          )}
        </div>

        {/* Labels */}
        {selectedEffect && (
          <>
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/60 text-[8px] text-white/70 uppercase font-semibold">
              {previewMode === "before-after" ? "Original" : "Preview"}
            </div>
            <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-ember/80 text-[8px] text-white uppercase font-bold">
              {EFFECT_PREVIEWS.find(e => e.id === selectedEffect)?.name}
            </div>
          </>
        )}

        {/* My Media prompt */}
        {previewSource === "my-media" && !selectedEffect && (
          <div className="absolute inset-0 flex items-center justify-center bg-surface/90">
            <div className="text-center space-y-2">
              <Image className="size-8 text-muted-foreground/40 mx-auto" />
              <p className="text-[10px] text-muted-foreground">Select your media to preview effects</p>
              <button className="px-3 py-1.5 rounded-lg bg-ember/10 text-ember text-[9px] font-semibold hover:bg-ember/20 transition-colors">
                Choose Media
              </button>
            </div>
          </div>
        )}

        {/* Video controls */}
        {previewSource === "video" && (
          <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="w-7 h-7 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              {isPlaying ? <Pause className="size-3 text-white" /> : <Play className="size-3 text-white ml-0.5" />}
            </button>
            <div className="flex-1 h-1 bg-white/20 rounded-full">
              <div className="h-full w-[35%] bg-ember rounded-full" />
            </div>
            <span className="text-[8px] text-white/60 font-mono">0:02 / 0:06</span>
          </div>
        )}
      </div>

      {/* Preview mode toggle */}
      {selectedEffect && (
        <div className="flex gap-1 px-3 mt-2">
          {([
            { id: "before-after" as const, label: "Before/After" },
            { id: "side-by-side" as const, label: "Side by Side" },
            { id: "overlay" as const, label: "Overlay" },
          ]).map(mode => (
            <button
              key={mode.id}
              onClick={() => setPreviewMode(mode.id)}
              className={`flex-1 py-1 rounded-lg text-[9px] font-semibold transition-all ${
                previewMode === mode.id ? "bg-ember/20 text-ember" : "bg-surface-raised text-muted-foreground hover:text-foreground"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      )}

      {/* Intensity slider */}
      {selectedEffect && (
        <div className="px-3 mt-2">
          <div className="flex items-center justify-between">
            <span className="text-[9px] text-muted-foreground">Intensity</span>
            <span className="text-[9px] text-ember font-mono">{effectIntensity}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={effectIntensity}
            onChange={e => setEffectIntensity(parseInt(e.target.value))}
            className="w-full accent-ember h-1 mt-1"
          />
        </div>
      )}

      {/* Sample selector */}
      <div className="px-3 mt-3">
        <p className="text-[9px] text-muted-foreground uppercase tracking-wider font-semibold mb-1">
          {previewSource === "photo" ? "Sample Photos" : previewSource === "video" ? "Sample Videos" : "Your Media"}
        </p>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {previewSource === "photo" ? (
            SAMPLE_PHOTOS.map(photo => (
              <button
                key={photo.id}
                onClick={() => setSelectedPhoto(photo.id)}
                className={`w-12 h-12 rounded-lg shrink-0 flex items-center justify-center text-lg border transition-all ${
                  selectedPhoto === photo.id ? "border-ember/60 ring-1 ring-ember/30" : "border-border/30"
                } bg-gradient-to-br ${photo.gradient}`}
              >
                {photo.icon}
              </button>
            ))
          ) : (
            SAMPLE_VIDEOS.map(video => (
              <button
                key={video.id}
                onClick={() => setSelectedVideo(video.id)}
                className={`w-12 h-12 rounded-lg shrink-0 flex items-center justify-center text-lg border transition-all bg-surface-raised ${
                  selectedVideo === video.id ? "border-ember/60 ring-1 ring-ember/30" : "border-border/30"
                }`}
              >
                {video.icon}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 px-3 mt-3">
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-2 py-1 rounded-lg text-[9px] font-semibold transition-all ${
              activeCategory === cat.id ? "bg-ember/20 text-ember" : "bg-surface-raised text-muted-foreground hover:text-foreground"
            }`}
          >
            {cat.icon}
          </button>
        ))}
      </div>

      {/* Effects grid */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3">
        <div className="grid grid-cols-3 gap-2">
          {filtered.map(effect => (
            <button
              key={effect.id}
              onClick={() => setSelectedEffect(selectedEffect === effect.id ? null : effect.id)}
              className={`relative p-2 rounded-xl border text-center transition-all ${
                selectedEffect === effect.id
                  ? "border-ember/60 bg-ember/10 shadow-[0_0_12px_oklch(0.7_0.19_47/0.15)]"
                  : "border-border/30 bg-surface-raised hover:border-border/50"
              }`}
            >
              <button
                onClick={(e) => { e.stopPropagation(); toggleFavorite(effect.id); }}
                className="absolute top-1 right-1 text-[8px]"
              >
                {favorites.includes(effect.id) ? "⭐" : ""}
              </button>
              <div className="text-xl mb-1">{effect.thumbnail}</div>
              <p className="text-[9px] font-bold text-foreground">{effect.name}</p>
              {effect.animated && (
                <span className="inline-block mt-0.5 text-[7px] px-1 py-0.5 rounded bg-teal/20 text-teal font-semibold">ANIM</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Apply button */}
      <div className="p-3 border-t border-border/30">
        <button
          disabled={!selectedEffect}
          className="w-full py-2.5 rounded-xl bg-ember text-[11px] font-bold text-white hover:bg-ember/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
        >
          <Zap className="size-3.5" />
          {selectedEffect ? `Apply ${EFFECT_PREVIEWS.find(e => e.id === selectedEffect)?.name}` : "Select an Effect"}
        </button>
      </div>
    </div>
  );
}
