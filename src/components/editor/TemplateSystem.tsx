import { useState, useMemo, useCallback } from "react";
import {
  LayoutTemplate,
  Star,
  Copy,
  Trash2,
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  Download,
  Upload,
  Share2,
  Clock,
  Film,
  Image as ImageIcon,
  Layers,
  Sparkles,
  Info,
  X,
  Check,
  Link as LinkIcon,
} from "lucide-react";
import { useEditor } from "./EditorContext";
import {
  TEMPLATE_REGISTRY,
  TEMPLATE_CATEGORIES,
  getTemplate,
  type TemplateDefinition,
  type TemplateSlotAssignment,
  type TemplateSlotAssignments,
} from "./template-registry";
import { TemplateThumbnail } from "./TemplateThumbnail";

/* ─── Media Slot Picker ─── */

interface MediaClip {
  clipId: string;
  trackId: string;
  label: string;
  srcUrl: string;
  mimeType?: string | undefined;
  thumbnailUrl?: string | undefined;
  duration?: number | undefined;
  naturalWidth?: number | undefined;
  naturalHeight?: number | undefined;
}

function MediaSlotPicker({
  slot,
  assignment,
  onAssign,
  onRemove,
  availableMedia,
}: {
  slot: { id: string; label: string; kind: "image" | "video"; defaultDuration: number; aspectRatio: string };
  assignment: TemplateSlotAssignment | undefined;
  onAssign: (media: MediaClip) => void;
  onRemove: () => void;
  availableMedia: MediaClip[];
}) {
  const [isOpen, setIsOpen] = useState(false);

  const filteredMedia = useMemo(() => {
    if (slot.kind === "image") {
      return availableMedia.filter((m) => !m.mimeType?.startsWith("video/"));
    }
    return availableMedia;
  }, [availableMedia, slot.kind]);

  return (
    <div className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 overflow-hidden">
      {/* Slot header */}
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        {slot.kind === "video" ? (
          <Film className="size-2.5 text-cyan/60 shrink-0" />
        ) : (
          <ImageIcon className="size-2.5 text-gold/60 shrink-0" />
        )}
        <span className="text-[8px] text-foreground/60 flex-1">{slot.label}</span>
        <span className="text-[7px] text-muted-foreground/30">{slot.defaultDuration}s</span>
        {assignment ? (
          <div className="flex items-center gap-1">
            <span className="text-[7px] text-emerald-400/80 truncate max-w-[80px]">
              {assignment.label}
            </span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onRemove(); }}
              className="p-0.5 text-muted-foreground/30 hover:text-red-400 transition-all"
            >
              <X className="size-2" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="text-[7px] text-gold/60 hover:text-gold transition-all"
          >
            {isOpen ? "Close" : "Select"}
          </button>
        )}
      </div>

      {/* Assigned media preview */}
      {assignment && (
        <div className="px-2.5 pb-1.5">
          <div className="flex items-center gap-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-1">
            <Check className="size-2 text-emerald-400 shrink-0" />
            <span className="text-[7px] text-emerald-300/80 flex-1 truncate">{assignment.label}</span>
            {assignment.duration && (
              <span className="text-[6px] text-emerald-400/50">{Math.round(assignment.duration)}s</span>
            )}
          </div>
        </div>
      )}

      {/* Media picker dropdown */}
      {isOpen && !assignment && (
        <div className="px-2.5 pb-2">
          <div className="text-[7px] text-muted-foreground/40 mb-1">
            Available media ({filteredMedia.length})
          </div>
          {filteredMedia.length === 0 ? (
            <div className="text-[7px] text-muted-foreground/30 py-2 text-center">
              Import media first, then assign to this slot
            </div>
          ) : (
            <div className="space-y-0.5 max-h-[120px] overflow-y-auto">
              {filteredMedia.map((media) => (
                <button
                  key={media.clipId}
                  type="button"
                  onClick={() => { onAssign(media); setIsOpen(false); }}
                  className="w-full flex items-center gap-1.5 rounded-md bg-[oklch(0.10_0.01_265)] border border-border/10 px-2 py-1 hover:border-gold/30 transition-all text-left"
                >
                  {media.mimeType?.startsWith("video/") ? (
                    <Film className="size-2 text-cyan/50 shrink-0" />
                  ) : media.mimeType?.startsWith("audio/") ? (
                    <Layers className="size-2 text-emerald-500/50 shrink-0" />
                  ) : (
                    <ImageIcon className="size-2 text-gold/50 shrink-0" />
                  )}
                  <span className="text-[7px] text-foreground/60 flex-1 truncate">{media.label}</span>
                  {media.duration && (
                    <span className="text-[6px] text-muted-foreground/30">{Math.round(media.duration)}s</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Main TemplateSystem ─── */

export function TemplateSystem({ onClose }: { onClose: () => void }) {
  const { applyTemplateToTimeline, tracks } = useEditor();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateDefinition | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(
    () => new Set(TEMPLATE_REGISTRY.filter((t) => t.favorite).map((t) => t.id))
  );
  const [showDetails, setShowDetails] = useState(false);
  const [slotAssignments, setSlotAssignments] = useState<TemplateSlotAssignments>({});

  // Collect all media clips from timeline tracks
  const availableMedia: MediaClip[] = useMemo(() => {
    const media: MediaClip[] = [];
    for (const track of tracks) {
      for (const clip of track.clips) {
        if (clip.srcUrl) {
          media.push({
            clipId: clip.id,
            trackId: track.id,
            label: clip.label,
            srcUrl: clip.srcUrl,
            mimeType: clip.mimeType,
            thumbnailUrl: clip.thumbnailUrl,
            duration: clip.mediaDuration,
            naturalWidth: clip.naturalWidth,
            naturalHeight: clip.naturalHeight,
          });
        }
      }
    }
    return media;
  }, [tracks]);

  const filtered = useMemo(() => {
    const byCategory =
      category === "All"
        ? TEMPLATE_REGISTRY
        : TEMPLATE_REGISTRY.filter((t) => t.category === category);
    if (!search.trim()) return byCategory;
    const q = search.toLowerCase();
    return byCategory.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.includes(q))
    );
  }, [category, search]);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleAssignSlot = useCallback((slotId: string, media: MediaClip) => {
    setSlotAssignments((prev) => ({
      ...prev,
      [slotId]: {
        srcUrl: media.srcUrl,
        label: media.label,
        mimeType: media.mimeType,
        thumbnailUrl: media.thumbnailUrl,
        duration: media.duration,
        naturalWidth: media.naturalWidth,
        naturalHeight: media.naturalHeight,
      },
    }));
  }, []);

  const handleRemoveSlot = useCallback((slotId: string) => {
    setSlotAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  }, []);

  const handleApply = useCallback(
    (templateId: string) => {
      const hasAssignments = Object.keys(slotAssignments).length > 0;
      // Cast to match the expected parameter type
      const assignments = hasAssignments ? (slotAssignments as Record<string, { srcUrl: string; label: string; mimeType?: string; thumbnailUrl?: string; duration?: number; naturalWidth?: number; naturalHeight?: number }>) : undefined;
      applyTemplateToTimeline(templateId, assignments);
      setSlotAssignments({});
      onClose();
    },
    [applyTemplateToTimeline, slotAssignments, onClose]
  );

  const getEntitlementBadge = (e: string) => {
    if (e === "premium") return <span className="rounded px-1 py-px bg-gold/20 text-[6px] font-bold text-gold border border-gold/30">PRO</span>;
    if (e === "premium_plus") return <span className="rounded px-1 py-px bg-purple-500/20 text-[6px] font-bold text-purple-400 border border-purple-500/30">PRO+</span>;
    return null;
  };

  const filledSlotCount = selectedTemplate
    ? selectedTemplate.mediaSlots.filter((s) => slotAssignments[s.id]).length
    : 0;

  return (
    <div className="flex flex-col h-full max-h-[70vh] overflow-hidden">
      {/* Search */}
      <div className="px-4 pt-3 pb-1 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${TEMPLATE_REGISTRY.length} templates...`}
              className="w-full rounded-xl bg-[oklch(0.12_0.01_265)] border border-border/20 pl-8 pr-3 py-2 text-[11px] text-foreground/70 placeholder:text-muted-foreground/30 focus:outline-none focus:border-gold/30"
            />
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto px-4 py-2 border-b border-border/20 shrink-0">
        {TEMPLATE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategory(cat);
              setSearch("");
            }}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-[9px] font-bold transition-all border ${
              category === cat
                ? "border-gold/30 bg-gold/10 text-gold"
                : "border-border/15 text-muted-foreground/40 hover:text-foreground/60"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Selected Template Detail View */}
      {selectedTemplate && showDetails ? (
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <button
            type="button"
            onClick={() => { setSelectedTemplate(null); setShowDetails(false); setSlotAssignments({}); }}
            className="flex items-center gap-1 text-[9px] text-gold/70 hover:text-gold mb-3 transition-all"
          >
            ← Back to templates
          </button>

          {/* Template Header */}
          <div className="rounded-xl h-28 relative overflow-hidden mb-3">
            <TemplateThumbnail template={selectedTemplate} width={600} height={112} className="absolute inset-0 w-full h-full" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="absolute top-2 left-2">
              {getEntitlementBadge(selectedTemplate.entitlement)}
            </div>
            <div className="absolute bottom-3 left-3 right-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">{selectedTemplate.icon}</span>
                <div>
                  <h3 className="text-[12px] font-bold text-white/90">{selectedTemplate.name}</h3>
                  <p className="text-[9px] text-white/50">{selectedTemplate.description}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Template Info */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 p-2 text-center">
              <Clock className="size-3 text-gold/50 mx-auto mb-1" />
              <span className="text-[9px] font-bold text-foreground/70">{selectedTemplate.duration}</span>
              <span className="text-[7px] text-muted-foreground/40 block">Duration</span>
            </div>
            <div className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 p-2 text-center">
              <Film className="size-3 text-gold/50 mx-auto mb-1" />
              <span className="text-[9px] font-bold text-foreground/70">{selectedTemplate.clipCount}</span>
              <span className="text-[7px] text-muted-foreground/40 block">Clips</span>
            </div>
            <div className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 p-2 text-center">
              <ImageIcon className="size-3 text-gold/50 mx-auto mb-1" />
              <span className="text-[9px] font-bold text-foreground/70">
                {filledSlotCount}/{selectedTemplate.mediaSlotCount}
              </span>
              <span className="text-[7px] text-muted-foreground/40 block">Slots Filled</span>
            </div>
          </div>

          {/* Media Slot Picker */}
          {selectedTemplate.mediaSlots.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[8px] font-bold text-gold/50 uppercase tracking-wider">
                  Media Slots ({selectedTemplate.mediaSlots.length})
                </span>
                {availableMedia.length > 0 && (
                  <span className="text-[7px] text-muted-foreground/30">
                    {availableMedia.length} clips available
                  </span>
                )}
              </div>
              <div className="space-y-1">
                {selectedTemplate.mediaSlots.map((slot) => (
                  <MediaSlotPicker
                    key={slot.id}
                    slot={slot}
                    assignment={slotAssignments[slot.id]}
                    onAssign={(media) => handleAssignSlot(slot.id, media)}
                    onRemove={() => handleRemoveSlot(slot.id)}
                    availableMedia={availableMedia}
                  />
                ))}
              </div>
              {availableMedia.length === 0 && (
                <div className="mt-1.5 text-[7px] text-muted-foreground/30 text-center py-1">
                  Import media to your project first, then assign it to template slots
                </div>
              )}
            </div>
          )}

          {/* Timeline Structure */}
          <div className="mb-3">
            <span className="text-[8px] font-bold text-gold/50 uppercase tracking-wider mb-1.5 block">
              Timeline ({selectedTemplate.timelineClips.length} tracks)
            </span>
            <div className="space-y-0.5">
              {selectedTemplate.timelineClips.map((tc, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 rounded-md bg-[oklch(0.10_0.01_265)] border border-border/10 px-2 py-1"
                >
                  <span className="text-[7px] text-muted-foreground/30 w-6 text-right tabular-nums">
                    {tc.start.toFixed(1)}s
                  </span>
                  <div
                    className="h-1.5 rounded-full shrink-0"
                    style={{
                      width: `${Math.max(8, (tc.duration / selectedTemplate.totalDuration) * 100)}%`,
                      backgroundColor:
                        tc.kind === "video"
                          ? "oklch(0.62 0.13 250)"
                          : tc.kind === "audio"
                          ? "oklch(0.72 0.15 160)"
                          : tc.kind === "text"
                          ? "oklch(0.65 0.15 30)"
                          : "oklch(0.60 0.12 200)",
                    }}
                  />
                  <span className="text-[7px] text-foreground/50 truncate flex-1">
                    {tc.label}
                  </span>
                  {tc.mediaSlotId && slotAssignments[tc.mediaSlotId] && (
                    <LinkIcon className="size-2 text-emerald-400/60 shrink-0" />
                  )}
                  {tc.filter && (
                    <Sparkles className="size-2 text-gold/40 shrink-0" />
                  )}
                  {tc.transitionIn && (
                    <span className="text-[6px] text-muted-foreground/30 shrink-0">
                      {tc.transitionIn.type}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Apply Button */}
          <button
            type="button"
            onClick={() => handleApply(selectedTemplate.id)}
            className="w-full rounded-xl bg-gold/15 border border-gold/25 px-4 py-2.5 text-[10px] font-bold text-gold hover:bg-gold/25 transition-all"
          >
            {filledSlotCount > 0
              ? `Use Template with ${filledSlotCount} media${filledSlotCount > 1 ? "s" : ""} — ${selectedTemplate.duration}`
              : `Use Template — ${selectedTemplate.duration}`}
          </button>
        </div>
      ) : (
        /* Templates Grid */
        <div className="flex-1 overflow-y-auto px-4 pb-3">
          <div className="grid grid-cols-2 gap-2">
            {filtered.map((template) => (
              <div
                key={template.id}
                className="group rounded-xl border border-border/15 bg-[oklch(0.10_0.01_265)] overflow-hidden hover:border-border/30 transition-all"
              >
                {/* Thumbnail with real canvas-generated preview */}
                <div
                  className="h-20 relative cursor-pointer overflow-hidden"
                  onClick={() => {
                    setSelectedTemplate(template);
                    setShowDetails(true);
                    setSlotAssignments({});
                  }}
                >
                  <TemplateThumbnail template={template} width={400} height={160} className="absolute inset-0 w-full h-full" />
                  {/* Overlay gradient */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

                  {/* Icon */}
                  <div className="absolute top-2 left-2 text-lg opacity-60">
                    {template.icon}
                  </div>

                  {/* Entitlement badge */}
                  <div className="absolute top-1.5 right-1.5">
                    {getEntitlementBadge(template.entitlement)}
                  </div>

                  {/* Duration + clips */}
                  <div className="absolute bottom-1.5 left-2 right-2 flex items-end justify-between">
                    <span className="text-[9px] font-bold text-white/80">
                      {template.duration}
                    </span>
                    <span className="text-[8px] text-white/40">
                      {template.clipCount} clips · {template.mediaSlotCount} slots
                    </span>
                  </div>

                  {/* Favorite button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(template.id);
                    }}
                    className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/40 hover:bg-black/60 transition-all"
                    style={{ right: template.entitlement !== "free" ? "28px" : "6px" }}
                  >
                    <Star
                      className={`size-2.5 ${
                        favorites.has(template.id)
                          ? "fill-gold text-gold"
                          : "text-white/40"
                      }`}
                    />
                  </button>
                </div>

                {/* Info */}
                <div className="p-2">
                  <h4 className="text-[10px] font-bold text-foreground/80 truncate">
                    {template.name}
                  </h4>
                  <p className="text-[8px] text-muted-foreground/40 mt-0.5 truncate">
                    {template.category} · {template.aspectRatio}
                  </p>

                  {/* Tags */}
                  <div className="flex gap-0.5 mt-1 flex-wrap">
                    {template.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="text-[6px] rounded bg-[oklch(0.16_0.01_265)] text-muted-foreground/40 px-1 py-px"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="flex gap-1 mt-1.5">
                    <button
                      type="button"
                      onClick={() => handleApply(template.id)}
                      className="flex-1 rounded-lg bg-gold/10 border border-gold/15 px-2 py-1 text-[8px] font-bold text-gold hover:bg-gold/20 transition-all"
                    >
                      Use Template
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTemplate(template);
                        setShowDetails(true);
                        setSlotAssignments({});
                      }}
                      className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 p-1 text-muted-foreground/40 hover:text-foreground/60 transition-all"
                    >
                      <Info className="size-2.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="text-center py-8">
              <LayoutTemplate className="size-8 text-muted-foreground/20 mx-auto mb-2" />
              <p className="text-[11px] text-muted-foreground/40">No templates found</p>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto border-t border-border/20 px-4 py-2.5 bg-[oklch(0.08_0.01_265)]">
        <div className="flex items-center justify-between">
          <span className="text-[9px] text-muted-foreground/40">
            {filtered.length} templates · {TEMPLATE_REGISTRY.length} total
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 px-2.5 py-1.5 text-[9px] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] transition-all"
            >
              <Upload className="size-2.5 inline mr-1" />
              Import
            </button>
            <button
              type="button"
              className="rounded-lg bg-[oklch(0.12_0.01_265)] border border-border/15 px-2.5 py-1.5 text-[9px] text-muted-foreground/50 hover:bg-[oklch(0.15_0.01_265)] transition-all"
            >
              <Share2 className="size-2.5 inline mr-1" />
              Share
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
