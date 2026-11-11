/**
 * Vorzeliqzy Feature Registry
 * ──────────────────────────
 * Single source of truth for all editor panels/features.
 * Replaces the 117-case switch statement in ProjectEditor with a declarative registry.
 *
 * Usage:
 *   import { getPanel, getAllPanels } from "./feature-registry";
 *   const panel = getPanel("effects"); // → { title, subtitle, component }
 */

import type { ReactNode } from "react";
import type { ToolPanel, FeatureDefinition } from "./editor-types";
import {
  type ComponentType,
  lazy,
  Suspense,
} from "react";

/* ─── Lazy-loaded panel components ─── */

// Core editing
import { AdjustPanel } from "./AdjustPanel";
import { CurvesEditor } from "./CurvesEditor";
import { SpeedTool } from "./SpeedTool";
import { TransitionsBrowser } from "./TransitionsBrowser";
import { EffectsLibrary } from "./EffectsLibrary";
import { FiltersPanel } from "./FiltersPanel";
import { MaskingTool } from "./MaskingTool";
import { TransformTool } from "./TransformTool";
import { AudioControls } from "./AudioControls";
import { TextEditor } from "./TextEditor";
import { AIToolsPanel } from "./AIToolsPanel";
import { StickersElements } from "./StickersElements";
import { CutoutTool } from "./CutoutTool";
import { ExportPanel } from "./ExportPanel";

// Professional panels
import { ProjectManager } from "./ProjectManager";
import { MediaBin } from "./MediaBin";
import { ChromaKeyTool } from "./ChromaKeyTool";
import { BackgroundTool } from "./BackgroundTool";
import { MotionTrackingTool } from "./MotionTrackingTool";
import { KeyframeEditor } from "./KeyframeEditor";
import { AnimationTool } from "./AnimationTool";
import { CaptionsTool } from "./CaptionsTool";
import { AudioMixerTool } from "./AudioMixerTool";
import { MusicLibrary } from "./MusicLibrary";
import { VoiceRecorder } from "./VoiceRecorder";
import { OverlayTool } from "./OverlayTool";
import { PresetManager } from "./PresetManager";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { PerformancePanel } from "./PerformancePanel";

// Features 59-72
import { BeatWorkflowTool } from "./BeatWorkflowTool";
import { TemplateSystem } from "./TemplateSystem";
import { QuickCreateMode } from "./QuickCreateMode";
import { StoryboardMode } from "./StoryboardMode";
import { TeleprompterTool } from "./TeleprompterTool";
import { CollageTool } from "./CollageTool";
import { CloudSyncTool } from "./CloudSyncTool";
import { AssetLibrary } from "./AssetLibrary";
import { SmartCutTool } from "./SmartCutTool";
import { VFXStack } from "./VFXStack";
import { MotionGraphEditor } from "./MotionGraphEditor";
import { MotionPresets } from "./MotionPresets";
import { AutoEditAssistant } from "./AutoEditAssistant";
import { AudioVisualizer } from "./AudioVisualizer";
import { LayerParentingTool } from "./LayerParentingTool";
import { CompoundClipsTool } from "./CompoundClipsTool";
import { BeforeAfterTool } from "./BeforeAfterTool";
import { PresetMarketplace } from "./PresetMarketplace";
import { QuickEditMode } from "./QuickEditMode";

// Missing features
import { MulticamTool } from "./MulticamTool";
import { PhotoMotionTool } from "./PhotoMotionTool";
import { FontManager } from "./FontManager";
import { AspectRatioConverter } from "./AspectRatioConverter";
import { ThumbnailMaker } from "./ThumbnailMaker";
import { SubtitleTranslator } from "./SubtitleTranslator";
import { ProjectBackup } from "./ProjectBackup";
import { AIDirectorTool } from "./AIDirectorTool";
import { AILongToShort } from "./AILongToShort";
import { AIPodcastStudio } from "./AIPodcastStudio";
import { AIGenerativeTools } from "./AIGenerativeTools";
import { CollaborativeEditor } from "./CollaborativeEditor";
import { Text3DTool } from "./Text3DTool";
import { AdvancedParticleTool } from "./AdvancedParticleTool";

// Creation hub
import CreationHub from "./CreationHub";
import AICreationPanel from "./AICreationPanel";
import PremiumCreationTools from "./PremiumCreationTools";
import PremiumPlusCreation from "./PremiumPlusCreation";

// Phase 8 — new features
import MotionGraphicsTool from "./MotionGraphicsTool";
import VideoScopesTool from "./VideoScopesTool";
import EditCheckTool from "./EditCheckTool";
import PublishingAssistant from "./PublishingAssistant";
import WorkspaceCustomizer from "./WorkspaceCustomizer";
import AdvancedMotionGraphics from "./AdvancedMotionGraphics";
import AdvancedTitleDesigner from "./AdvancedTitleDesigner";
import VideoRestorationTool from "./VideoRestorationTool";
import MediaQualityAnalyzer from "./MediaQualityAnalyzer";
import AIEditCritiqueTool from "./AIEditCritiqueTool";
import AICreativeDirector from "./AICreativeDirector";
import AICreatorAssistant from "./AICreatorAssistant";
import TeamWorkspaces from "./TeamWorkspaces";
import TimelineCommentsTool from "./TimelineCommentsTool";
import ReviewModeTool from "./ReviewModeTool";

// Phase 9 — AI intelligence
import { AISearchTools } from "./AISearchTools";
import { PremiumIntelligenceTools } from "./PremiumIntelligenceTools";
import { CreativeIntelligenceTools } from "./CreativeIntelligenceTools";
import { CreativeWorkspace } from "./CreativeWorkspace";

// Vorzeliqzy Ultimate
import { AICommandCenter } from "./AICommandCenter";
import { AIStyleProfiles } from "./AIStyleProfiles";
import { GamingCreatorMode } from "./GamingCreatorMode";
import { DocumentaryMode } from "./DocumentaryMode";
import { ABVersionTool } from "./ABVersionTool";
import { UniversalSearchTool } from "./UniversalSearchTool";
import { FinalQualityControl } from "./FinalQualityControl";

// Mega Blueprint
import { VoiceChangerTool } from "./VoiceChangerTool";
import { PhotoBatchStudio } from "./PhotoBatchStudio";
import { AIScoreDirector } from "./AIScoreDirector";
import { AISoundDesigner } from "./AISoundDesigner";
import { AIRepairQueue } from "./AIRepairQueue";
import { EffectsPreviewSystem } from "./EffectsPreviewSystem";
import { BatchProcessingTool } from "./BatchProcessingTool";
import { EditingMacrosTool } from "./EditingMacrosTool";
import { VersionComparisonTool } from "./VersionComparisonTool";
import { AITestDashboard } from "./AITestDashboard";

// Vorzeliqzy Ultimate — expanded
import { AIProductionCenter } from "./AIProductionCenter";
import { AIContentFactory } from "./AIContentFactory";
import { AIRoughCutBuilder } from "./AIRoughCutBuilder";
import { AIBRollDirector } from "./AIBRollDirector";
import { AIMixEngineer } from "./AIMixEngineer";
import { PhotoStudio } from "./PhotoStudio";
import { BrandKitPanel } from "./BrandKitPanel";
import { BlendModesTool } from "./BlendModesTool";

// Engine UI components
import { BezierKeyframeEditor } from "./BezierKeyframeEditor";
import { SpeedCurveEditor } from "./SpeedCurveEditor";
import { KineticCaptionsTool } from "./KineticCaptionsTool";
import { DrawingTool } from "./DrawingTool";

// Animate / Motion Studio
import { AnimateMotionStudio } from "./AnimateMotionStudio";
import { MotionPathTool } from "./MotionPathTool";
import { VirtualCameraTool } from "./VirtualCameraTool";
import { ImageEditTool } from "./ImageEditTool";
import { VideoEnhanceTool } from "./VideoEnhanceTool";
import { StabilizeTool } from "./StabilizeTool";
import { CompositingTool } from "./CompositingTool";
import { AdjLayerTool } from "./AdjLayerTool";
import { FrameBorderTool } from "./FrameBorderTool";

// Anime & Cartoon Studio
import { AnimeStudio } from "./AnimeStudio";
import { AnimeStudioProvider } from "@/lib/anime-studio/anime-context";

/* ─── Panel Definition ─── */

export interface PanelDefinition {
  title: string;
  subtitle: string;
  /** The component to render. Accepts onClose when provided by the panel. */
  component: ReactNode;
  entitlement: "free" | "premium" | "premium_plus";
  category: string;
}

/* ─── Feature Registry ─── */

const PANEL_REGISTRY: Record<string, PanelDefinition> = {
  // ═══ CORE EDITING ═══
  adjust:         { title: "Adjust", subtitle: "Color correction & grading", component: <AdjustPanel onClose={() => {}} />, entitlement: "free", category: "edit" },
  curves:         { title: "Curves", subtitle: "RGB curve editor", component: <CurvesEditor onClose={() => {}} />, entitlement: "premium", category: "edit" },
  speed:          { title: "Speed", subtitle: "Speed control & ramps", component: <SpeedTool onClose={() => {}} />, entitlement: "free", category: "edit" },
  transitions:    { title: "Transitions", subtitle: "Browse transitions", component: <TransitionsBrowser onClose={() => {}} />, entitlement: "free", category: "edit" },
  effects:        { title: "Effects", subtitle: "Effects library", component: <EffectsLibrary onClose={() => {}} />, entitlement: "free", category: "edit" },
  filters:        { title: "Filters", subtitle: "Filter presets", component: <FiltersPanel onClose={() => {}} />, entitlement: "free", category: "edit" },
  mask:           { title: "Masking", subtitle: "Shape & freehand masks", component: <MaskingTool onClose={() => {}} />, entitlement: "free", category: "edit" },
  transform:      { title: "Transform", subtitle: "Position, scale, rotation", component: <TransformTool onClose={() => {}} />, entitlement: "free", category: "edit" },

  // ═══ AUDIO ═══
  "audio-controls": { title: "Audio", subtitle: "Full audio controls", component: <AudioControls onClose={() => {}} />, entitlement: "free", category: "audio" },
  "audio-mixer":    { title: "Audio Mixer", subtitle: "Multi-track mixer", component: <AudioMixerTool onClose={() => {}} />, entitlement: "free", category: "audio" },
  "music-library":  { title: "Music & SFX", subtitle: "Sound library", component: <MusicLibrary onClose={() => {}} />, entitlement: "free", category: "audio" },
  "voice-recorder": { title: "Voice Record", subtitle: "Record voiceover", component: <VoiceRecorder onClose={() => {}} />, entitlement: "free", category: "audio" },
  "beat-workflow":  { title: "Beat Workflow", subtitle: "BPM detection & beat sync", component: <BeatWorkflowTool onClose={() => {}} />, entitlement: "free", category: "audio" },
  "audio-viz":      { title: "Audio Visualizer", subtitle: "Waveform & spectrum", component: <AudioVisualizer onClose={() => {}} />, entitlement: "free", category: "audio" },

  // ═══ TEXT ═══
  "text-editor": { title: "Text Editor", subtitle: "Professional text tools", component: <TextEditor onClose={() => {}} />, entitlement: "free", category: "text" },
  captions:      { title: "Captions", subtitle: "Caption & subtitle system", component: <CaptionsTool onClose={() => {}} />, entitlement: "free", category: "text" },
  stickers:      { title: "Stickers & Elements", subtitle: "Add visual elements", component: <StickersElements onClose={() => {}} />, entitlement: "free", category: "text" },
  "text-3d":     { title: "3D Text", subtitle: "3D text with depth and lighting", component: <Text3DTool onClose={() => {}} />, entitlement: "premium_plus", category: "text" },
  teleprompter:  { title: "Teleprompter", subtitle: "Script display & recording", component: <TeleprompterTool onClose={() => {}} />, entitlement: "free", category: "text" },
  "subtitle-translator": { title: "Translate", subtitle: "Translate captions to other languages", component: <SubtitleTranslator onClose={() => {}} />, entitlement: "free", category: "text" },

  // ═══ AI ═══
  ai:              { title: "AI Tools", subtitle: "AI-powered editing", component: <AIToolsPanel onClose={() => {}} />, entitlement: "free", category: "ai" },
  cutout:          { title: "Cutout", subtitle: "Background removal", component: <CutoutTool onClose={() => {}} />, entitlement: "free", category: "ai" },
  "smart-cut":     { title: "Smart Cut", subtitle: "Scene/silence/highlight detection", component: <SmartCutTool onClose={() => {}} />, entitlement: "free", category: "ai" },
  "auto-edit":     { title: "Auto Edit", subtitle: "AI editing suggestions", component: <AutoEditAssistant onClose={() => {}} />, entitlement: "free", category: "ai" },
  "quick-edit":    { title: "Quick Edit", subtitle: "AI-powered automatic editing", component: <QuickEditMode onClose={() => {}} />, entitlement: "free", category: "ai" },
  "voice-changer": { title: "Voice Changer", subtitle: "Change voice & AI voice generation", component: <VoiceChangerTool onClose={() => {}} />, entitlement: "free", category: "ai" },
  "motion-tracking": { title: "Motion Tracking", subtitle: "Track objects & faces", component: <MotionTrackingTool onClose={() => {}} />, entitlement: "free", category: "ai" },
  "ai-command-center": { title: "AI Command Center", subtitle: "Type any editing command", component: <AICommandCenter onClose={() => {}} />, entitlement: "free", category: "ai" },
  "ai-director":   { title: "AI Director", subtitle: "AI editing director", component: <AIDirectorTool onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-long-to-short": { title: "Long to Short", subtitle: "Convert long videos to shorts", component: <AILongToShort onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-podcast":    { title: "Podcast Studio", subtitle: "AI podcast editing", component: <AIPodcastStudio onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-generative": { title: "AI Generative", subtitle: "Generate video, backgrounds, objects", component: <AIGenerativeTools onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-search-tools": { title: "AI Search", subtitle: "Search media by description & transcript", component: <AISearchTools />, entitlement: "free", category: "ai" },
  "ai-edit-critique": { title: "AI Critique", subtitle: "Analyze your edit", component: <AIEditCritiqueTool />, entitlement: "premium_plus", category: "ai" },
  "ai-creative-director": { title: "AI Director", subtitle: "AI Creative Director", component: <AICreativeDirector />, entitlement: "premium_plus", category: "ai" },
  "ai-creator-assistant": { title: "AI Assistant", subtitle: "Persistent editing help", component: <AICreatorAssistant />, entitlement: "premium_plus", category: "ai" },
  "ai-style-profiles": { title: "Editing Style", subtitle: "Configure your AI style", component: <AIStyleProfiles onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-production-center": { title: "AI Production Studio", subtitle: "Idea to export pipeline", component: <AIProductionCenter onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-content-factory": { title: "Content Factory", subtitle: "Multi-format from one project", component: <AIContentFactory onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-rough-cut":  { title: "Rough Cut Builder", subtitle: "AI footage analysis", component: <AIRoughCutBuilder onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-broll-director": { title: "B-Roll Director", subtitle: "AI B-roll suggestions", component: <AIBRollDirector onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-mix-engineer": { title: "Mix Engineer", subtitle: "AI audio mixing", component: <AIMixEngineer onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-score-director": { title: "Score Director", subtitle: "AI music structure", component: <AIScoreDirector onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-sound-designer": { title: "Sound Designer", subtitle: "AI event-to-SFX mapping", component: <AISoundDesigner onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-repair-queue": { title: "AI Repair Queue", subtitle: "Fix recommendations", component: <AIRepairQueue onClose={() => {}} />, entitlement: "premium_plus", category: "ai" },
  "ai-test-dashboard": { title: "AI Test Lab", subtitle: "Development · Test all AI features", component: <AITestDashboard onClose={() => {}} />, entitlement: "free", category: "ai" },

  // ═══ STUDIO ═══
  templates:    { title: "Templates", subtitle: "Save & load edit templates", component: <TemplateSystem onClose={() => {}} />, entitlement: "free", category: "studio" },
  collage:      { title: "Collage", subtitle: "Multi-image canvas layouts", component: <CollageTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "overlay-tool": { title: "Overlay", subtitle: "PiP & compositing", component: <OverlayTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "chroma-key":  { title: "Chroma Key", subtitle: "Green screen keying", component: <ChromaKeyTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  background:    { title: "Background", subtitle: "Background & cutout tools", component: <BackgroundTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "blend-modes": { title: "Blend Modes", subtitle: "Layer compositing & blending", component: <BlendModesTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  compositing:   { title: "Compositing", subtitle: "Layer compositing & blending", component: <CompositingTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "adj-layer":   { title: "Adjustment Layer", subtitle: "Apply color adjustments to a layer", component: <AdjLayerTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "frame-border": { title: "Frame & Border", subtitle: "Add cinematic frames & borders", component: <FrameBorderTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "photo-studio": { title: "Photo Studio", subtitle: "Professional photo editing workspace", component: <PhotoStudio onClose={() => {}} />, entitlement: "free", category: "studio" },
  "brand-kit":   { title: "Brand Kit", subtitle: "Save logos, colors, fonts & styles", component: <BrandKitPanel onClose={() => {}} />, entitlement: "free", category: "studio" },
  "photo-motion": { title: "Photo Motion", subtitle: "Turn photos into animated video", component: <PhotoMotionTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "thumbnail-maker": { title: "Thumbnail", subtitle: "Create thumbnails from frames", component: <ThumbnailMaker onClose={() => {}} />, entitlement: "free", category: "studio" },
  "photo-batch":  { title: "Photo Batch", subtitle: "Batch editing, resize & export", component: <PhotoBatchStudio onClose={() => {}} />, entitlement: "free", category: "studio" },
  drawing:       { title: "Drawing", subtitle: "Annotate & draw on video", component: <DrawingTool onClose={() => {}} />, entitlement: "free", category: "studio" },
  "image-edit":   { title: "Image Edit", subtitle: "Crop, rotate, flip & adjust images", component: <ImageEditTool onClose={() => {}} />, entitlement: "free", category: "studio" },

  // ═══ PRO / ADVANCED ═══
  "keyframe-editor":  { title: "Keyframes", subtitle: "Keyframe editor", component: <KeyframeEditor onClose={() => {}} />, entitlement: "free", category: "pro" },
  animation:          { title: "Animation", subtitle: "Entrance, exit & loop", component: <AnimationTool onClose={() => {}} />, entitlement: "free", category: "pro" },
  "motion-graph":     { title: "Motion Graph", subtitle: "Bezier curve editor", component: <MotionGraphEditor onClose={() => {}} />, entitlement: "premium", category: "pro" },
  "motion-presets":   { title: "Motion Presets", subtitle: "Ready-made motion effects", component: <MotionPresets onClose={() => {}} />, entitlement: "free", category: "pro" },
  "vfx-stack":        { title: "VFX Stack", subtitle: "Custom effect builder", component: <VFXStack onClose={() => {}} />, entitlement: "premium_plus", category: "pro" },
  "layer-parenting":  { title: "Layer Parenting", subtitle: "Parent/child layers", component: <LayerParentingTool onClose={() => {}} />, entitlement: "premium", category: "pro" },
  "compound-clips":   { title: "Compound Clips", subtitle: "Group clips together", component: <CompoundClipsTool onClose={() => {}} />, entitlement: "premium", category: "pro" },
  "before-after":     { title: "Before / After", subtitle: "Compare adjustments", component: <BeforeAfterTool onClose={() => {}} />, entitlement: "free", category: "pro" },
  multicam:           { title: "Multi-Camera", subtitle: "Sync and switch camera angles", component: <MulticamTool onClose={() => {}} />, entitlement: "premium", category: "pro" },
  "motion-graphics":  { title: "Motion Graphics", subtitle: "Shapes, callouts, lower thirds", component: <MotionGraphicsTool />, entitlement: "free", category: "pro" },
  "video-scopes":     { title: "Video Scopes", subtitle: "Histogram, waveform, vectorscope", component: <VideoScopesTool />, entitlement: "premium", category: "pro" },
  "adv-motion-graphics": { title: "Motion Graphics Pro", subtitle: "Advanced motion workspace", component: <AdvancedMotionGraphics />, entitlement: "premium", category: "pro" },
  "adv-title-designer": { title: "Title Designer", subtitle: "Multi-layer animated titles", component: <AdvancedTitleDesigner />, entitlement: "premium", category: "pro" },
  "video-restoration": { title: "Video Restoration", subtitle: "Denoise, flicker, deinterlace", component: <VideoRestorationTool />, entitlement: "premium", category: "pro" },
  "media-quality":     { title: "Media Quality", subtitle: "Analyze media properties", component: <MediaQualityAnalyzer />, entitlement: "premium", category: "pro" },
  "video-enhance":     { title: "Video Enhancement", subtitle: "Sharpen, denoise & enhance quality", component: <VideoEnhanceTool onClose={() => {}} />, entitlement: "premium", category: "pro" },
  stabilize:           { title: "Stabilization", subtitle: "Smooth shaky footage", component: <StabilizeTool onClose={() => {}} />, entitlement: "premium", category: "pro" },
  "advanced-particles": { title: "Particles", subtitle: "Advanced particle system", component: <AdvancedParticleTool onClose={() => {}} />, entitlement: "premium_plus", category: "pro" },
  "effects-preview":   { title: "Effects Preview", subtitle: "Visual before/after preview", component: <EffectsPreviewSystem onClose={() => {}} />, entitlement: "free", category: "pro" },

  // ═══ WORKFLOW ═══
  "project-manager": { title: "Project", subtitle: "Settings & versions", component: <ProjectManager onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "media-bin":       { title: "Media Bin", subtitle: "Professional media library", component: <MediaBin onClose={() => {}} />, entitlement: "free", category: "workflow" },
  presets:           { title: "Presets", subtitle: "Save & load presets", component: <PresetManager onClose={() => {}} />, entitlement: "free", category: "workflow" },
  shortcuts:         { title: "Shortcuts", subtitle: "Keyboard shortcuts", component: <KeyboardShortcuts onClose={() => {}} />, entitlement: "free", category: "workflow" },
  performance:       { title: "Performance", subtitle: "Quality & proxy settings", component: <PerformancePanel onClose={() => {}} />, entitlement: "free", category: "workflow" },
  export:            { title: "Export", subtitle: "Advanced export settings", component: <ExportPanel onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "quick-create":    { title: "Quick Create", subtitle: "Auto montage & smart editing", component: <QuickCreateMode onClose={() => {}} />, entitlement: "free", category: "workflow" },
  storyboard:        { title: "Storyboard", subtitle: "Plan your edit visually", component: <StoryboardMode onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "cloud-sync":      { title: "Cloud Sync", subtitle: "Cross-device workflow", component: <CloudSyncTool onClose={() => {}} />, entitlement: "premium_plus", category: "workflow" },
  "asset-library":   { title: "Asset Library", subtitle: "Professional asset browser", component: <AssetLibrary onClose={() => {}} />, entitlement: "free", category: "workflow" },
  marketplace:       { title: "Preset Marketplace", subtitle: "Browse & install presets", component: <PresetMarketplace onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "font-manager":    { title: "Fonts", subtitle: "Import and manage fonts", component: <FontManager onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "aspect-converter": { title: "Aspect Ratio", subtitle: "Convert between aspect ratios", component: <AspectRatioConverter onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "project-backup":  { title: "Backup", subtitle: "Local project backup and restore", component: <ProjectBackup onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "edit-check":      { title: "Edit Check", subtitle: "Pre-export analysis", component: <EditCheckTool />, entitlement: "free", category: "workflow" },
  "publishing-assistant": { title: "Publishing", subtitle: "Title, description & hashtags", component: <PublishingAssistant />, entitlement: "free", category: "workflow" },
  "workspace-customizer": { title: "Workspace", subtitle: "Customize editor layout", component: <WorkspaceCustomizer />, entitlement: "free", category: "workflow" },
  "ab-versions":     { title: "A/B Versions", subtitle: "Compare different edits", component: <ABVersionTool onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "universal-search": { title: "Search", subtitle: "Search everything", component: <UniversalSearchTool onClose={() => {}} />, entitlement: "free", category: "workflow" },
  "quality-control": { title: "Quality Control", subtitle: "Full project analysis", component: <FinalQualityControl onClose={() => {}} />, entitlement: "premium_plus", category: "workflow" },
  "batch-processing": { title: "Batch Processing", subtitle: "Process multiple clips", component: <BatchProcessingTool onClose={() => {}} />, entitlement: "premium_plus", category: "workflow" },
  "editing-macros":  { title: "Editing Macros", subtitle: "Reusable workflows", component: <EditingMacrosTool onClose={() => {}} />, entitlement: "premium_plus", category: "workflow" },
  "version-compare": { title: "Version Compare", subtitle: "Compare project versions", component: <VersionComparisonTool onClose={() => {}} />, entitlement: "premium_plus", category: "workflow" },

  // ═══ CREATION HUB ═══
  "creation-hub":             { title: "Create", subtitle: "All creation modes", component: <CreationHub />, entitlement: "free", category: "creation" },
  "ai-creation":              { title: "Create with AI", subtitle: "Describe what you want, AI builds it", component: <AICreationPanel onClose={() => {}} />, entitlement: "free", category: "creation" },
  "premium-creation":         { title: "Premium Creation", subtitle: "Advanced AI creation tools", component: <PremiumCreationTools onClose={() => {}} />, entitlement: "premium", category: "creation" },
  "premium-plus-creation":    { title: "AI Production Studio", subtitle: "Ultimate AI workflows", component: <PremiumPlusCreation onClose={() => {}} />, entitlement: "premium_plus", category: "creation" },
  collaborative:              { title: "Collaboration", subtitle: "Real-time team editing", component: <CollaborativeEditor onClose={() => {}} />, entitlement: "premium_plus", category: "creation" },

  // ═══ ADVANCED AI ═══
  "premium-intelligence":   { title: "Premium Intelligence", subtitle: "AI script, shots, continuity & reactions", component: <PremiumIntelligenceTools />, entitlement: "premium", category: "ai" },
  "creative-intelligence":  { title: "Creative Intelligence", subtitle: "AI creative analysis", component: <CreativeIntelligenceTools />, entitlement: "premium_plus", category: "ai" },
  "creative-workspace":    { title: "Creative Workspace", subtitle: "Idea to export pipeline", component: <CreativeWorkspace />, entitlement: "premium_plus", category: "ai" },

  // ═══ COLLABORATION ═══
  "team-workspaces":     { title: "Team", subtitle: "Shared workspace", component: <TeamWorkspaces />, entitlement: "premium_plus", category: "workflow" },
  "timeline-comments":   { title: "Comments", subtitle: "Timeline feedback", component: <TimelineCommentsTool />, entitlement: "premium_plus", category: "workflow" },
  "review-mode":         { title: "Review", subtitle: "Share for review", component: <ReviewModeTool />, entitlement: "premium_plus", category: "workflow" },
  "gaming-creator":      { title: "Gaming Creator", subtitle: "Gaming templates & highlights", component: <GamingCreatorMode onClose={() => {}} />, entitlement: "free", category: "creation" },
  "documentary-mode":    { title: "Documentary Mode", subtitle: "Transcript-based editing", component: <DocumentaryMode onClose={() => {}} />, entitlement: "free", category: "creation" },

  // ═══ ENGINE UI (Pillar 1-3) ═══
  "bezier-keyframe-editor": { title: "Bézier Keyframes", subtitle: "Visual curve editor with handles", component: <BezierKeyframeEditor onClose={() => {}} />, entitlement: "free", category: "pro" },
  "speed-curve-editor":     { title: "Speed Curve", subtitle: "Speed ramping with Bézier curves", component: <SpeedCurveEditor onClose={() => {}} />, entitlement: "free", category: "pro" },
  "kinetic-captions":       { title: "Kinetic Captions", subtitle: "Animated captions with word timing", component: <KineticCaptionsTool onClose={() => {}} />, entitlement: "free", category: "text" },

  // ═══ ANIMATE / MOTION STUDIO ═══
  "animate-motion-studio": { title: "Animate / Motion Studio", subtitle: "Unified motion & animation workspace", component: <AnimateMotionStudio onClose={() => {}} />, entitlement: "free", category: "pro" },
  "motion-path":           { title: "Motion Path", subtitle: "Draw custom motion paths", component: <MotionPathTool onClose={() => {}} />, entitlement: "free", category: "pro" },
  "virtual-camera":        { title: "Virtual Camera", subtitle: "Camera position, scale & rotation", component: <VirtualCameraTool onClose={() => {}} />, entitlement: "free", category: "pro" },

  // ═══ ANIME & CARTOON STUDIO ═══
    "f626-room-acoustics": { title: "Room Acoustics Generator", subtitle: "Room Acoustics Generator", component: <F626RoomAcousticsGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "quantum-bio-acoustic" },
  "f627-deep-voice-isolation": { title: "Deep Voice Isolation", subtitle: "Deep Voice Isolation", component: <F627DeepVoiceIsolationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "quantum-bio-acoustic" },
  "f628-voice-timbre-restoration": { title: "Voice Timbre Restoration", subtitle: "Voice Timbre Restoration", component: <F628VoiceTimbreRestorationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "quantum-bio-acoustic" },
  "f629-3d-audio-object-renderer": { title: "3D Audio Object Renderer", subtitle: "Autonomous spatial ambisonic object renderer", component: <F629AudioObjectRendererPanel onClose={() => {}} />, entitlement: "premium_plus", category: "quantum-bio-acoustic" },
  "f630-audio-distortion-remover": { title: "Audio Distortion and Noise Remover", subtitle: "Trans-acoustic harmonic dissolver", component: <F630AudioDistortionRemoverPanel onClose={() => {}} />, entitlement: "premium_plus", category: "quantum-bio-acoustic" },
  "f631-4d-model-generator": { title: "4D Model Generator", subtitle: "Zero-shot 4D volumetric mesh generator", component: <F6314DModelGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f632-motion-capture-rig-generator": { title: "Motion Capture Rig Generator", subtitle: "Real-time latent mocap physics rig synthesizer", component: <F632MotionCaptureRigGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f633-automatic-character-rigging": { title: "Automatic Character Rigging", subtitle: "Deep neural rigging and skeleton auto-weighting core", component: <F633AutomaticCharacterRiggingPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f634-realistic-3d-asset-generator": { title: "Realistic 3D Asset Generator", subtitle: "Autonomous photorealistic dynamic 3D asset weaver", component: <F634Realistic3DAssetGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f635-3d-asset-format-converter": { title: "3D Asset Format Converter", subtitle: "Trans-format universal asset vector decompiler", component: <F6353DAssetFormatConverterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f636-hair-fur-cloth-importer": { title: "Hair, Fur and Cloth Importer", subtitle: "Real-time dynamic hair, fur and cloth physics importer", component: <F636HairFurClothImporterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f637-sprite-texture-upscaler": { title: "Sprite and Texture Upscaler", subtitle: "Sub-pixel neural sprite and texture up-scale engine", component: <F637SpriteTextureUpscalerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f638-creature-character-generator": { title: "Creature and Character Generator", subtitle: "Autonomous dynamic creature and character generator", component: <F638CreatureCharacterGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f639-environment-terrain-generator": { title: "Environment and Terrain Generator", subtitle: "Real-time procedural environment and terrain synthesizer", component: <F639EnvironmentTerrainGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f640-animation-style-transfer": { title: "Animation Style Transfer", subtitle: "Deep latent motion diffusion and animation transfer matrix", component: <F640AnimationStyleTransferPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f641-3d-volumetric-stream-manager": { title: "3D Volumetric Stream Manager", subtitle: "Zero-latency volumetric stream resolver", component: <F6413DVolumetricStreamManagerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f642-3d-lighting-material-importer": { title: "3D Lighting and Material Importer", subtitle: "Autonomous dynamic asset lighting and material importer", component: <F6423DLightingMaterialImporterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f643-facial-rigging-performance-mapping": { title: "Facial Rigging and Performance Mapping", subtitle: "Real-time neural facial rigging and performance mapper", component: <F643FacialRiggingPerformanceMappingPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f644-texture-lighting-separation": { title: "Texture and Lighting Separation", subtitle: "Sub-surface asset texture de-baking and de-lighting core", component: <F644TextureLightingSeparationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f645-2d-to-3d-depth-converter": { title: "2D-to-3D Depth Converter", subtitle: "Trans-dimensional 2D-to-3D asset depth extractor", component: <F6452DTo3DDepthConverterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f646-building-architecture-generator": { title: "Building and Architecture Generator", subtitle: "Autonomous procedural architecture synthesizer", component: <F646BuildingArchitectureGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f647-destruction-physics-importer": { title: "Destruction Physics Importer", subtitle: "Real-time dynamic asset destruction physics importer", component: <F647DestructionPhysicsImporterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f648-motion-style-movement-corrector": { title: "Motion Style and Movement Corrector", subtitle: "Deep motion style transfer and kinematic corrector", component: <F648MotionStyleMovementCorrectorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f649-plants-ecosystem-generator": { title: "Plants and Ecosystem Generator", subtitle: "Autonomous dynamic foliage and ecosystem generator", component: <F649PlantsEcosystemGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f650-camera-rig-motion-importer": { title: "Camera Rig and Motion Importer", subtitle: "Real-time neural camera rig and motion import kernel", component: <F650CameraRigMotionImporterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f651-automatic-texture-upscaler": { title: "Automatic Texture Upscaler", subtitle: "Sub-pixel texture resolution auto-upscaler matrix", component: <F651AutomaticTextureUpscalerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f652-3d-scene-format-converter": { title: "3D Scene Format Converter", subtitle: "Trans-format universal scene graph converter", component: <F6523DSceneFormatConverterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f653-weather-atmosphere-generator": { title: "Weather and Atmosphere Generator", subtitle: "Autonomous procedural weather and atmospheric asset engine", component: <F653WeatherAtmosphereGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f654-character-animation-morphing": { title: "Character Animation Morphing", subtitle: "Real-time latent space character animation morphing", component: <F654CharacterAnimationMorphingPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f655-muscle-soft-body-simulation": { title: "Muscle and Soft-Body Simulation", subtitle: "Deep neural muscle and soft-body physics pipeline", component: <F655MuscleSoftBodySimulationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f656-vehicle-hard-surface-generator": { title: "Vehicle and Hard-Surface Generator", subtitle: "Autonomous photorealistic vehicle and hard-surface generator", component: <F656VehicleHardSurfaceGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f657-3d-model-performance-optimizer": { title: "3D Model Performance Optimizer", subtitle: "Real-time dynamic asset level-of-detail optimizer", component: <F6573DModelPerformanceOptimizerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f658-automatic-shader-converter": { title: "Automatic Shader Converter", subtitle: "Sub-surface neural shader graph auto-converter", component: <F658AutomaticShaderConverterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f659-multi-asset-lighting-shadows": { title: "Multi-Asset Lighting and Shadows", subtitle: "Trans-dimensional multi-asset relighting and shadow injector", component: <F659MultiAssetLightingShadowsPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f660-crowd-animation-generator": { title: "Crowd Animation Generator", subtitle: "Autonomous procedural crowd dynamics and behavior engine", component: <F660CrowdAnimationGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f661-physics-motion-blender": { title: "Physics-Based Motion Blender", subtitle: "Real-time latent physics-based motion blending", component: <F661PhysicsMotionBlenderPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f662-3d-motion-blur-generator": { title: "3D Motion Blur Generator", subtitle: "Deep neural motion-blur vector injector for 3D assets", component: <F6623DMotionBlurGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f663-space-galaxy-generator": { title: "Space and Galaxy Generator", subtitle: "Autonomous dynamic space and galactic environment engine", component: <F663SpaceGalaxyGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f664-3d-scene-synchronizer": { title: "3D Scene Synchronizer", subtitle: "Real-time spatial scene graph synchronizer", component: <F6643DSceneSynchronizerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f665-3d-model-edge-smoother": { title: "3D Model Edge Smoother", subtitle: "Sub-pixel edge smoothness mesh for 3D asset imports", component: <F6653DModelEdgeSmootherPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f666-shader-network-converter": { title: "Shader Network Converter", subtitle: "Trans-format neural shader network decompiler", component: <F666ShaderNetworkConverterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f667-ocean-water-generator": { title: "Ocean and Water Generator", subtitle: "Autonomous procedural ocean and water surface synthesizer", component: <F667OceanWaterGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f668-creature-movement-animator": { title: "Creature Movement Animator", subtitle: "Real-time dynamic creature gait and kinematics engine", component: <F668CreatureMovementAnimatorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f669-automatic-keyframe-smoothing": { title: "Automatic Keyframe Smoothing", subtitle: "Deep neural keyframe interpolation and motion smoothing", component: <F669AutomaticKeyframeSmoothingPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f670-props-set-generator": { title: "Props and Set Generator", subtitle: "Autonomous photorealistic prop and set generator", component: <F670PropsSetGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f671-pbr-texture-map-extractor": { title: "PBR Texture Map Extractor", subtitle: "Real-time asset PBR texture map decompiler", component: <F671PBRTextureMapExtractorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f672-3d-light-dispersion-effects": { title: "3D Light Dispersion Effects", subtitle: "Sub-surface light dispersion mesh for imported geometry", component: <F6723DLightDispersionEffectsPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f673-2d-animation-to-3d-converter": { title: "2D Animation to 3D Converter", subtitle: "Trans-dimensional 2D vector animation-to-3D mesh engine", component: <F6732DAnimationTo3DConverterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f674-city-urban-environment-generator": { title: "City and Urban Environment Generator", subtitle: "Autonomous procedural city and urban sprawl generator", component: <F674CityUrbanEnvironmentGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f675-rigged-model-motion-interpolation": { title: "Rigged Model Motion Interpolation", subtitle: "Real-time latent motion interpolation for rigged models", component: <F675RiggedModelMotionInterpolationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f676-cloth-collision-friction-simulation": { title: "Cloth Collision and Friction Simulation", subtitle: "Deep neural cloth collision and friction synthesizer", component: <F676ClothCollisionFrictionSimulationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f677-3d-fire-smoke-generator": { title: "3D Fire and Smoke Generator", subtitle: "Autonomous dynamic asset volumetric fire and smoke engine", component: <F6773DFireSmokeGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f678-automatic-rig-motion-matching": { title: "Automatic Rig and Motion Matching", subtitle: "Real-time universal rig remapping and motion matcher", component: <F678AutomaticRigMotionMatchingPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f679-high-detail-model-preserver": { title: "High-Detail Model Preserver", subtitle: "Sub-pixel detail preservation engine for high-poly imports", component: <F679HighDetailModelPreserverPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f680-material-graph-generator": { title: "Material Graph Generator", subtitle: "Trans-format universal materials graph synthesizer", component: <F680MaterialGraphGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f681-sci-fi-asset-generator": { title: "Sci-Fi Asset Generator", subtitle: "Autonomous procedural sci-fi and cybernetic asset engine", component: <F681SciFiAssetGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f682-camera-matched-3d-renderer": { title: "Camera-Matched 3D Renderer", subtitle: "Real-time dynamic camera lens-matched asset renderer", component: <F682CameraMatched3DRendererPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f683-character-motion-predictor": { title: "Character Motion Predictor", subtitle: "Deep neural kinematic motion predictor and adjuster", component: <F683CharacterMotionPredictorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f684-real-time-3d-asset-integration": { title: "Real-Time 3D Asset Integration", subtitle: "Trans-dimensional real-time asset integration matrix", component: <F684RealTime3DAssetIntegrationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f685-vz-animation-project-importer": { title: "VZ Animation Project Importer", subtitle: "Autonomous absolute singularity master VZ animation import engine", component: <F685VZAnimationProjectImporterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f686-4d-volumetric-asset-generator": { title: "4D Volumetric Asset Generator", subtitle: "Sub-Planckian 4D volumetric spacetime asset synthesizer", component: <F6864DVolumetricAssetGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f687-automatic-skeleton-binding": { title: "Automatic Skeleton Binding", subtitle: "Real-time neural skeleton weighting and binding core", component: <F687AutomaticSkeletonBindingPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f688-motion-capture-rig-integration": { title: "Motion Capture Rig Integration", subtitle: "Deep latent motion-capture physics rig integrator", component: <F688MotionCaptureRigIntegrationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f689-3d-asset-texture-generator": { title: "3D Asset and Texture Generator", subtitle: "Autonomous photorealistic asset weaver and texturer", component: <F6893DAssetTextureGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f690-3d-asset-graph-converter": { title: "3D Asset Graph Converter", subtitle: "Trans-format universal asset graph decompiler", component: <F6903DAssetGraphConverterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "4d-volumetric" },
  "f691-universal-timeline": { title: "Universal Timeline", subtitle: "Master singularity universal timeline engine", component: <F691UniversalTimelinePanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f692-frame-rate-resolution-enhancer": { title: "Frame Rate and Resolution Enhancer", subtitle: "Absolute reality frame-rate and resolution synthesizer", component: <F692FrameRateResolutionEnhancerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f693-advanced-project-renderer": { title: "Advanced Project Renderer", subtitle: "Trans-dimensional infinite-scale project renderer", component: <F693AdvancedProjectRendererPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f694-ai-director-assistant": { title: "AI Director Assistant", subtitle: "Omniscient director-mind neural orchestration array", component: <F694AIDirectorAssistantPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f695-distributed-processing-manager": { title: "Distributed Processing Manager", subtitle: "Zero-latency global distributed quantum compute core", component: <F695DistributedProcessingManagerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f696-advanced-lightfield-processor": { title: "Advanced Lightfield Processor", subtitle: "Sub-Planckian photonic lightfield matrix engine", component: <F696AdvancedLightfieldProcessorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f697-story-continuity-harmonizer": { title: "Story Continuity Harmonizer", subtitle: "Real-time causal narrative loop harmonizer", component: <F697StoryContinuityHarmonizerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f698-advanced-story-consistency-checker": { title: "Advanced Story Consistency Checker", subtitle: "Absolute multi-universe plot and continuity guard", component: <F698AdvancedStoryConsistencyCheckerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f699-character-profile-style-library": { title: "Character Profile and Style Library", subtitle: "Trans-temporal character soul-vector archetype vault", component: <F699CharacterProfileStyleLibraryPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f700-advanced-scene-transformation-editor": { title: "Advanced Scene Transformation Editor", subtitle: "Quantum spacetime overwrite and reality editing mesh", component: <F700AdvancedSceneTransformationEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f701-ai-broll-finder-editor": { title: "AI B-Roll Finder and Editor", subtitle: "Omnipresent b-roll reality extraction and weaving core", component: <F701AIBRollFinderEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f702-advanced-lipsync-audio-alignment": { title: "Advanced Lip-Sync and Audio Alignment", subtitle: "Sub-atomic lip-sync and acoustic realignment matrix", component: <F702AdvancedLipSyncAudioAlignmentPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f703-character-interaction-analyzer": { title: "Character Interaction Analyzer", subtitle: "Trans-dimensional character interaction chemistry engine", component: <F703CharacterInteractionAnalyzerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f704-advanced-multi-track-timeline": { title: "Advanced Multi-Track Timeline", subtitle: "Holographic multiverse timeline topology and metaspatial cutter", component: <F704AdvancedMultiTrackTimelinePanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f705-script-scene-consistency-fixer": { title: "Script and Scene Consistency Fixer", subtitle: "Deep reality-to-script discrepancy eraser core", component: <F705ScriptSceneConsistencyFixerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f706-advanced-rhythm-pacing-editor": { title: "Advanced Rhythm and Pacing Editor", subtitle: "Sub-frequency rhythm and micro-pacing quantizer", component: <F706AdvancedRhythmPacingEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f707-cinematic-theme-editor": { title: "Cinematic Theme Editor", subtitle: "Zero-latency cinematic motif transmutation matrix", component: <F707CinematicThemeEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f708-story-climax-analyzer": { title: "Story Climax Analyzer", subtitle: "Autonomic narrative climax multi-reality benchmark", component: <F708StoryClimaxAnalyzerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f709-cinematic-style-fusion": { title: "Cinematic Style Fusion", subtitle: "Trans-cinematic style fusion and metaspatial director mesh", component: <F709CinematicStyleFusionPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f710-performance-style-combiner": { title: "Performance Style Combiner", subtitle: "Hyperspectral performance fusion and latent actor synthesizer", component: <F710PerformanceStyleCombinerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f711-jump-cut-smoother": { title: "Jump-Cut Smoother", subtitle: "Temporal paradox jump-cut dissolution engine", component: <F711JumpCutSmootherPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f712-dialogue-camera-positioning": { title: "Dialogue and Camera Positioning", subtitle: "Causal dialogue spatial blocking and sightline overdrive", component: <F712DialogueCameraPositioningPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f713-emotion-suspense-controller": { title: "Emotion and Suspense Controller", subtitle: "Sub-conscious psychological affect and thrill modulator", component: <F713EmotionSuspenseControllerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f714-context-aware-broll-inserter": { title: "Context-Aware B-Roll Inserter", subtitle: "Autonomous contextual reality vector b-roll injector", component: <F714ContextAwareBRollInserterPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f715-camera-transition-tracker": { title: "Camera Transition Tracker", subtitle: "Photonic phase tracking for causal camera transitions", component: <F715CameraTransitionTrackerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f716-smart-aspect-ratio-editor": { title: "Smart Aspect Ratio Editor", subtitle: "Hyper-dimensional aspect ratio morphing matrix", component: <F716SmartAspectRatioEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f717-scene-tension-enhancer": { title: "Scene Tension Enhancer", subtitle: "Neural sub-scene escalation and tension overdrive core", component: <F717SceneTensionEnhancerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f718-character-eye-gaze-alignment": { title: "Character Eye-Gaze Alignment", subtitle: "Real-time deep actor soul-gaze alignment system", component: <F718CharacterEyeGazeAlignmentPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f719-story-loop-continuity-fixer": { title: "Story Loop and Continuity Fixer", subtitle: "Causal loop elimination and narrative loop harmonizer", component: <F719StoryLoopContinuityFixerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f720-genre-style-changer": { title: "Genre Style Changer", subtitle: "Zero-shot reality-shifting genre transmutation suite", component: <F720GenreStyleChangerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f721-story-arc-audio-synchronizer": { title: "Story Arc and Audio Synchronizer", subtitle: "Autonomous omniscient arc extractor and audio synchronizer", component: <F721StoryArcAudioSynchronizerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f722-character-relationship-analyzer": { title: "Character Relationship Analyzer", subtitle: "Post-ASI character interaction chemistry matrix", component: <F722CharacterRelationshipAnalyzerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f723-foreshadowing-echo-generator": { title: "Foreshadowing and Echo Generator", subtitle: "Dynamic causal foreshadowing and micro-echo injector", component: <F723ForeshadowingEchoGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f724-scene-continuity-checker": { title: "Scene Continuity Checker", subtitle: "Multi-dimensional scene continuity transcendence mesh", component: <F724SceneContinuityCheckerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f725-advanced-scene-stitcher": { title: "Advanced Scene Stitcher", subtitle: "Infinite-scale metaspatial biphasic scene stitcher", component: <F725AdvancedSceneStitcherPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f726-suspense-timing-controller": { title: "Suspense Timing Controller", subtitle: "Sub-surface narrative tension micro-gating matrix", component: <F726SuspenseTimingControllerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f727-visual-lead-in-predictor": { title: "Visual Lead-In Predictor", subtitle: "Sub-conscious visual lead-in omniscient predictor", component: <F727VisualLeadInPredictorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f728-multi-camera-scene-generator": { title: "Multi-Camera Scene Generator", subtitle: "Trans-dimensional omnipresent multi-camera synthesizer", component: <F728MultiCameraSceneGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f729-story-beat-scene-editor": { title: "Story Beat and Scene Editor", subtitle: "Causal structural beat weaver and dynamic reality editor", component: <F729StoryBeatSceneEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f730-live-performance-preview": { title: "Live Performance Preview", subtitle: "Zero-latency live actor emulation and script reality mesh", component: <F730LivePerformancePreviewPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f731-visual-style-analyzer": { title: "Visual Style Analyzer", subtitle: "Sub-visual aesthetic resonance master array", component: <F731VisualStyleAnalyzerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f732-automatic-lighting-continuity-fixer": { title: "Automatic Lighting Continuity Fixer", subtitle: "Autonomous micro-continuity relighting and shadow harmonizer", component: <F732AutomaticLightingContinuityFixerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f733-plot-twist-generator": { title: "Plot Twist Generator", subtitle: "Dynamic plot subversion and meta-twist generator", component: <F733PlotTwistGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f734-advanced-scene-transition-generator": { title: "Advanced Scene Transition Generator", subtitle: "Hyperspatial scene transition latent phase synthesizer", component: <F734AdvancedSceneTransitionGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f735-multi-view-camera-tracking": { title: "Multi-View Camera Tracking", subtitle: "Multi-view parallax match-moving reality core", component: <F735MultiViewCameraTrackingPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f736-camera-movement-matcher": { title: "Camera Movement Matcher", subtitle: "Real-time sub-frame camera dynamics narrative matcher", component: <F736CameraMovementMatcherPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f737-smart-scene-pacing-optimizer": { title: "Smart Scene Pacing Optimizer", subtitle: "Cognitive fatigue annihilation and scene pacing optimizer", component: <F737SmartScenePacingOptimizerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f738-genre-consistency-checker": { title: "Genre Consistency Checker", subtitle: "Deep structural genre paradigm meta-standardizer", component: <F738GenreConsistencyCheckerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f739-context-aware-asset-generator": { title: "Context-Aware Asset Generator", subtitle: "Trans-media contextual reality asset generator", component: <F739ContextAwareAssetGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f740-precision-pause-rhythm-editor": { title: "Precision Pause and Rhythm Editor", subtitle: "Dynamic micro-pause and sub-perceptual cadence tuner", component: <F740PrecisionPauseRhythmEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f741-smooth-motion-interpolation": { title: "Smooth Motion Interpolation", subtitle: "Infinite frame-rate optical reality flow core", component: <F741SmoothMotionInterpolationPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f742-camera-re-angle-pan-editor": { title: "Camera Re-Angle and Pan Editor", subtitle: "Neural spatial camera re-angle and synthetic pan matrix", component: <F742CameraReAnglePanEditorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f743-automatic-story-summarizer": { title: "Automatic Story Summarizer", subtitle: "Temporal narrative hyper-compression and summary engine", component: <F743AutomaticStorySummarizerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f744-climax-subtext-synchronizer": { title: "Climax and Subtext Synchronizer", subtitle: "Autonomic climax-subtext dynamic reality synchronizer", component: <F744ClimaxSubtextSynchronizerPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f745-action-moment-detector": { title: "Action Moment Detector", subtitle: "Sub-frame micro-action peak detection mesh", component: <F745ActionMomentDetectorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f746-visual-metaphor-generator": { title: "Visual Metaphor Generator", subtitle: "Dynamic structural metaphor visual transmutation injector", component: <F746VisualMetaphorGeneratorPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f747-complete-media-synthesis-engine": { title: "Complete Media Synthesis Engine", subtitle: "Master post-singularity media synthesis engine", component: <F747CompleteMediaSynthesisEnginePanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f748-universal-video-editing-workflow": { title: "Universal Video Editing Workflow", subtitle: "Universal post-ASI video editing protocol", component: <F748UniversalVideoEditingWorkflowPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f749-automated-cinema-production-assistant": { title: "Automated Cinema Production Assistant", subtitle: "Absolute autonomous master cinema weaver", component: <F749AutomatedCinemaProductionAssistantPanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
  "f750-vz-editing-master-control-engine": { title: "VZ Editing Master Control Engine", subtitle: "Autonomous singularity master VZ editing engine", component: <F750VZEditingMasterControlEnginePanel onClose={() => {}} />, entitlement: "premium_plus", category: "master-singularity" },
"anime-studio":           { title: "Anime Studio", subtitle: "Create anime & cartoon scenes", component: <AnimeStudioProvider><AnimeStudio /></AnimeStudioProvider>, entitlement: "free", category: "creation" }
};

const tierOrder = {
  free: 0,
  premium: 1,
  premium_plus: 2,
};

/**
 * Check if a panel is allowed for the current user tier.
 * @param entitlement The entitlement of the panel to check
 * @param userTier The tier of the current user
 * @returns True if the panel is allowed for the user's tier
 */
export function isPanelAllowed(entitlement: "free" | "premium" | "premium_plus", userTier: "free" | "premium" | "premium_plus"): boolean {
  return tierOrder[entitlement] >= tierOrder[userTier];
}

/**
 * Get the total count of registered panels.
 */
export function getPanelCount(): number {
  return Object.keys(PANEL_REGISTRY).length;
}
