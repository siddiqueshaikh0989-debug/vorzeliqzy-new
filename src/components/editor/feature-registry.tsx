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
  "anime-studio":           { title: "Anime Studio", subtitle: "Create anime & cartoon scenes", component: <AnimeStudioProvider><AnimeStudio /></AnimeStudioProvider>, entitlement: "free", category: "creation" },
};

/* ─── Public API ─── */

/**
 * Get a panel definition by its ToolPanel key.
 * Returns undefined if the panel is not registered.
 */
export function getPanel(panelId: string): PanelDefinition | undefined {
  return PANEL_REGISTRY[panelId];
}

/**
 * Get all registered panel IDs.
 */
export function getAllPanelIds(): string[] {
  return Object.keys(PANEL_REGISTRY);
}

/**
 * Get all panels in a specific category.
 */
export function getPanelsByCategory(category: string): PanelDefinition[] {
  return Object.values(PANEL_REGISTRY).filter((p) => p.category === category);
}

/**
 * Check if a panel requires a higher tier than the user's current tier.
 */
export function isPanelLocked(panelId: string, userTier: "free" | "premium" | "premium_plus"): boolean {
  const panel = PANEL_REGISTRY[panelId];
  if (!panel) return false;
  const tierOrder = { free: 0, premium: 1, premium_plus: 2 };
  return tierOrder[panel.entitlement] > tierOrder[userTier];
}

/**
 * Get the total count of registered panels.
 */
export function getPanelCount(): number {
  return Object.keys(PANEL_REGISTRY).length;
}
