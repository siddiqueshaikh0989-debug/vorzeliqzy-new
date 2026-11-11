/** VZ EDITING — F376–F500 PANEL REGISTRY (BATCH 2 OF 4)
 *
 * Connects the 125 features to their UI panel components.
 * All panels are part of the existing VZ Editing application.
 * Constructed from the existing panel naming convention and feature-registry.
 *
 * Feature panel ids all follow: f{nn1}-{short-name}
 * Panel component names: F{nn1}ShortNamePanel.tsx
 */
import type { FeaturePanelDef } from "./editor-types";
import {
  lazy,
  Suspense,
  type ComponentType,
} from "react";

// ── Lazy-loaded panels (series: fnn{}) ──
const F376RealTimeBrainwavePacingHarmonizerPanel = lazy(() => import("./F376RealTimeBrainwavePacingHarmonizerPanel"));
const F377SubVisualGazeDrivenDepthOfFieldTunerPanel = lazy(() => import("./F377SubVisualGazeDrivenDepthOfFieldTunerPanel"));
const F378ThoughtGuidedSceneRestructuringEnginePanel = lazy(() => import("./F378ThoughtGuidedSceneRestructuringEnginePanel"));
const F379NeuralSynapseMasterEditingCommandEnginePanel = lazy(() => import("./F379NeuralSynapseMasterEditingCommandEnginePanel"));
const F380OmniscientMindLinkTimelineInterfacePanel = lazy(() => import("./F380OmniscientMindLinkTimelineInterfacePanel"));
const F381MultiThreadedRealTimeBranchingNarrativeEnginePanel = lazy(() => import("./F381MultiThreadedRealTimeBranchingNarrativeEnginePanel"));
const F382ViewerAdaptiveRealTimePlotGeneratorPanel = lazy(() => import("./F382ViewerAdaptiveRealTimePlotGeneratorPanel"));
const F383SubPerceptualInteractiveChoiceNodeInjectorPanel = lazy(() => import("./F383SubPerceptualInteractiveChoiceNodeInjectorPanel"));
const F384InfiniteOutcomeNarrativeGraphBuilderPanel = lazy(() => import("./F384InfiniteOutcomeNarrativeGraphBuilderPanel"));
const F385DynamicViewerBiometricStoryDivergenceEnginePanel = lazy(() => import("./F385DynamicViewerBiometricStoryDivergenceEnginePanel"));
const F386RealTimeAICharacterDialogueChatToVideoEnginePanel = lazy(() => import("./F386RealTimeAICharacterDialogueChatToVideoEnginePanel"));
const F387SubFramePersonalizationAndViewingProfilingCorePanel = lazy(() => import("./F387SubFramePersonalizationAndViewingProfilingCorePanel"));
const F388TransMediaInteractiveAssetSynchronizerPanel = lazy(() => import("./F388TransMediaInteractiveAssetSynchronizerPanel"));
const F389DynamicSpatialAudioBranchingRouterPanel = lazy(() => import("./F389DynamicSpatialAudioBranchingRouterPanel"));
const F390RealTimeViewerGazeInteractiveCutMatrixPanel = lazy(() => import("./F390RealTimeViewerGazeInteractiveCutMatrixPanel"));
const F391InfiniteBranchingCharacterArcResolverPanel = lazy(() => import("./F391InfiniteBranchingCharacterArcResolverPanel"));
const F392SubPerceptualInteractiveForeshadowingEnginePanel = lazy(() => import("./F392SubPerceptualInteractiveForeshadowingEnginePanel"));
const F393RealTimeLiveStreamAIVideoCoDirectorPanel = lazy(() => import("./F393RealTimeLiveStreamAIVideoCoDirectorPanel"));
const F394DynamicInteractiveClimaxGeneratorPanel = lazy(() => import("./F394DynamicInteractiveClimaxGeneratorPanel"));
const F395ViewerDrivenEnvironmentalWeatherModulatorPanel = lazy(() => import("./F395ViewerDrivenEnvironmentalWeatherModulatorPanel"));
const F396SubFrameDynamicSubtitleTranslationWeaverPanel = lazy(() => import("./F396SubFrameDynamicSubtitleTranslationWeaverPanel"));
const F397RealTimeMultiEndingContinuityGuardPanel = lazy(() => import("./F397RealTimeMultiEndingContinuityGuardPanel"));
const F398DynamicViewerAgeContentFilterAdaptorPanel = lazy(() => import("./F398DynamicViewerAgeContentFilterAdaptorPanel"));
const F399InteractiveSpatialAudioEnvironmentEnginePanel = lazy(() => import("./F399InteractiveSpatialAudioEnvironmentEnginePanel"));
const F400RealTimeLiveActorVirtualStageIntegrationPanel = lazy(() => import("./F400RealTimeLiveActorVirtualStageIntegrationPanel"));
const F401SubPerceptualInteractivePacingTunerPanel = lazy(() => import("./F401SubPerceptualInteractivePacingTunerPanel"));
const F402InfiniteOutcomeInteractiveSceneStitcherPanel = lazy(() => import("./F402InfiniteOutcomeInteractiveSceneStitcherPanel"));
const F403DynamicViewerEmotionColorGradeShifterPanel = lazy(() => import("./F403DynamicViewerEmotionColorGradeShifterPanel"));
const F404RealTimeLiveEventMulticamAutoSwitcherPanel = lazy(() => import("./F404RealTimeLiveEventMulticamAutoSwitcherPanel"));
const F405SubFrameInteractiveProductPlacementInjectorPanel = lazy(() => import("./F405SubFrameInteractiveProductPlacementInjectorPanel"));
const F406InteractiveCharacterChemistryModulatorPanel = lazy(() => import("./F406InteractiveCharacterChemistryModulatorPanel"));
const F407RealTimeAudienceChatDrivenSceneDirectorPanel = lazy(() => import("./F407RealTimeAudienceChatDrivenSceneDirectorPanel"));
const F408DynamicViewerLocationEnvironmentalMatcherPanel = lazy(() => import("./F408DynamicViewerLocationEnvironmentalMatcherPanel"));
const F409SubPerceptualInteractiveSuspenseEscalatorPanel = lazy(() => import("./F409SubPerceptualInteractiveSuspenseEscalatorPanel"));
const F410InfiniteBranchingDocumentaryStorySynthesizerPanel = lazy(() => import("./F410InfiniteBranchingDocumentaryStorySynthesizerPanel"));
const F411DynamicViewerLanguageCulturalLocalizerPanel = lazy(() => import("./F411DynamicViewerLanguageCulturalLocalizerPanel"));
const F412RealTimeInteractiveMusicScoreWeaverPanel = lazy(() => import("./F412RealTimeInteractiveMusicScoreWeaverPanel"));
const F413SubFrameInteractiveVisualMetaphorInjectorPanel = lazy(() => import("./F413SubFrameInteractiveVisualMetaphorInjectorPanel"));
const F414InteractiveCharacterPerspectiveSwitcherPanel = lazy(() => import("./F414InteractiveCharacterPerspectiveSwitcherPanel"));
const F415RealTimeLiveBroadcastLatentFrameCorrectorPanel = lazy(() => import("./F415RealTimeLiveBroadcastLatentFrameCorrectorPanel"));
const F416DynamicViewerPreferenceLightingModulatorPanel = lazy(() => import("./F416DynamicViewerPreferenceLightingModulatorPanel"));
const F417SubPerceptualInteractivePlotTwistGeneratorPanel = lazy(() => import("./F417SubPerceptualInteractivePlotTwistGeneratorPanel"));
const F418InfiniteBranchingActionSceneChoreographerPanel = lazy(() => import("./F418InfiniteBranchingActionSceneChoreographerPanel"));
const F419DynamicViewerCognitiveLoadSceneShortenerPanel = lazy(() => import("./F419DynamicViewerCognitiveLoadSceneShortenerPanel"));
const F420RealTimeInteractiveFoleyFXSynchronizerPanel = lazy(() => import("./F420RealTimeInteractiveFoleyFXSynchronizerPanel"));
const F421SubFrameInteractiveBrollVectorRouterPanel = lazy(() => import("./F421SubFrameInteractiveBrollVectorRouterPanel"));
const F422InteractiveDialogueToneAccentShifterPanel = lazy(() => import("./F422InteractiveDialogueToneAccentShifterPanel"));
const F423RealTimeLivePerformanceAIImageRelightingCorePanel = lazy(() => import("./F423RealTimeLivePerformanceAIImageRelightingCorePanel"));
const F424DynamicViewerAttentionFramingAdjusterPanel = lazy(() => import("./F424DynamicViewerAttentionFramingAdjusterPanel"));
const F425SubPerceptualInteractiveRetconEliminatorPanel = lazy(() => import("./F425SubPerceptualInteractiveRetconEliminatorPanel"));
const F426InfiniteBranchingRomanceArcHarmonizerPanel = lazy(() => import("./F426InfiniteBranchingRomanceArcHarmonizerPanel"));
const F427DynamicViewerBiometricJumpScareBalancerPanel = lazy(() => import("./F427DynamicViewerBiometricJumpScareBalancerPanel"));
const F428RealTimeInteractiveWorldbuildingGeneratorPanel = lazy(() => import("./F428RealTimeInteractiveWorldbuildingGeneratorPanel"));
const F429SubFrameInteractiveCameraMotionInjectorPanel = lazy(() => import("./F429SubFrameInteractiveCameraMotionInjectorPanel"));
const F430InteractiveCharacterBackstoryRevealerPanel = lazy(() => import("./F430InteractiveCharacterBackstoryRevealerPanel"));
const F431RealTimeLiveStreamAIVFXOverlayMeshPanel = lazy(() => import("./F431RealTimeLiveStreamAIVFXOverlayMeshPanel"));
const F432DynamicViewerMemoryContinuityAnchorPanel = lazy(() => import("./F432DynamicViewerMemoryContinuityAnchorPanel"));
const F433SubPerceptualInteractiveSubtextModulatorPanel = lazy(() => import("./F433SubPerceptualInteractiveSubtextModulatorPanel"));
const F434InfiniteBranchingMysteryClueDistributorPanel = lazy(() => import("./F434InfiniteBranchingMysteryClueDistributorPanel"));
const F435DynamicViewerFacialFeedbackPacingTunerPanel = lazy(() => import("./F435DynamicViewerFacialFeedbackPacingTunerPanel"));
const F436RealTimeInteractiveDepthOfFieldAdjusterPanel = lazy(() => import("./F436RealTimeInteractiveDepthOfFieldAdjusterPanel"));
const F437SubFrameInteractiveAudioStemBalancerPanel = lazy(() => import("./F437SubFrameInteractiveAudioStemBalancerPanel"));
const F438InteractiveSceneLightingAtmosphereShifterPanel = lazy(() => import("./F438InteractiveSceneLightingAtmosphereShifterPanel"));
const F439RealTimeLiveBroadcastNoiseErrorRemoverPanel = lazy(() => import("./F439RealTimeLiveBroadcastNoiseErrorRemoverPanel"));
const F440DynamicViewerIntentNarrativeResolverPanel = lazy(() => import("./F440DynamicViewerIntentNarrativeResolverPanel"));
const F441SubPerceptualInteractiveCharacterGazeRouterPanel = lazy(() => import("./F441SubPerceptualInteractiveCharacterGazeRouterPanel"));
const F442InfiniteBranchingCinematicUniverseEnginePanel = lazy(() => import("./F442InfiniteBranchingCinematicUniverseEnginePanel"));
const F443DynamicViewerEmotionSoundtrackHarmonizerPanel = lazy(() => import("./F443DynamicViewerEmotionSoundtrackHarmonizerPanel"));
const F444RealTimeInteractiveMotionCaptureSynchronizerPanel = lazy(() => import("./F444RealTimeInteractiveMotionCaptureSynchronizerPanel"));
const F445MasterPostMediaBranchingOrchestrationEnginePanel = lazy(() => import("./F445MasterPostMediaBranchingOrchestrationEnginePanel"));
const F446SubPlanckianVideoArtifactCompressionEraserPanel = lazy(() => import("./F446SubPlanckianVideoArtifactCompressionEraserPanel"));
const F447NeuralSpatialCompressionNoiseNeutralizerPanel = lazy(() => import("./F447NeuralSpatialCompressionNoiseNeutralizerPanel"));
const F448RealTimeMasterBroadcastStandardComplianceCheckerPanel = lazy(() => import("./F448RealTimeMasterBroadcastStandardComplianceCheckerPanel"));
const F449SubPixelFrameReconstructionRestorationCorePanel = lazy(() => import("./F449SubPixelFrameReconstructionRestorationCorePanel"));
const F450QuantumVideoWatermarkingIPProtectionVaultPanel = lazy(() => import("./F450QuantumVideoWatermarkingIPProtectionVaultPanel"));
const F451AutonomousDeepfakeManipulationDetectionMatrixPanel = lazy(() => import("./F451AutonomousDeepfakeManipulationDetectionMatrixPanel"));
const F452RealTimeHDR10PlusDolbyVisionMetadataSynthesizerPanel = lazy(() => import("./F452RealTimeHDR10PlusDolbyVisionMetadataSynthesizerPanel"));
const F453SubPerceptualColorGamutMappingClippingCorrectorPanel = lazy(() => import("./F453SubPerceptualColorGamutMappingClippingCorrectorPanel"));
const F454TransPlatformEncodingBitrateOptimizerPanel = lazy(() => import("./F454TransPlatformEncodingBitrateOptimizerPanel"));
const F455NeuralSubFrameDeinterlacingMotionRestorerPanel = lazy(() => import("./F455NeuralSubFrameDeinterlacingMotionRestorerPanel"));
const F456RealTimeSpatialAudioLoudnessStandardizerPanel = lazy(() => import("./F456RealTimeSpatialAudioLoudnessStandardizerPanel"));
const F457SubPixelEdgeHaloingChromaticEraserPanel = lazy(() => import("./F457SubPixelEdgeHaloingChromaticEraserPanel"));
const F458AutonomousDeadPixelSensorScratchFixerPanel = lazy(() => import("./F458AutonomousDeadPixelSensorScratchFixerPanel"));
const F459TransFormatMasterExportTranscoderEnginePanel = lazy(() => import("./F459TransFormatMasterExportTranscoderEnginePanel"));
const F460RealTimeCinematicGrainNoiseHomogenizerPanel = lazy(() => import("./F460RealTimeCinematicGrainNoiseHomogenizerPanel"));
const F461SubPerceptualAudioPhaseCancelationFixerPanel = lazy(() => import("./F461SubPerceptualAudioPhaseCancelationFixerPanel"));
const F462NeuralDynamicRangeRecoveryHighlightRestorerPanel = lazy(() => import("./F462NeuralDynamicRangeRecoveryHighlightRestorerPanel"));
const F463RealTimeFrameRateConversionJudderEliminatorPanel = lazy(() => import("./F463RealTimeFrameRateConversionJudderEliminatorPanel"));
const F464SubPixelMotionBlurDiscrepancyCorrectorPanel = lazy(() => import("./F464SubPixelMotionBlurDiscrepancyCorrectorPanel"));
const F465AutonomousSubtitleTimingSpatialOcclusionFixerPanel = lazy(() => import("./F465AutonomousSubtitleTimingSpatialOcclusionFixerPanel"));
const F466TransPlatformColorSpaceCalibrationGuardPanel = lazy(() => import("./F466TransPlatformColorSpaceCalibrationGuardPanel"));
const F467RealTimeAudioVocalSibilancePlosiveAnalyzerPanel = lazy(() => import("./F467RealTimeAudioVocalSibilancePlosiveAnalyzerPanel"));
const F468SubPerceptualVideoFlickerStrobeEliminatorPanel = lazy(() => import("./F468SubPerceptualVideoFlickerStrobeEliminatorPanel"));
const F469NeuralOldFilmRestorationColorizerPanel = lazy(() => import("./F469NeuralOldFilmRestorationColorizerPanel"));
const F470RealTimeVolumetricLightBleedFlareBalancerPanel = lazy(() => import("./F470RealTimeVolumetricLightBleedFlareBalancerPanel"));
const F471SubPixelLensDistortionCalibrationEnginePanel = lazy(() => import("./F471SubPixelLensDistortionCalibrationEnginePanel"));
const F472AutonomousAudioCrackleTapeHissNeutralizerPanel = lazy(() => import("./F472AutonomousAudioCrackleTapeHissNeutralizerPanel"));
const F473TransPlatformDynamicMetadataInjectorPanel = lazy(() => import("./F473TransPlatformDynamicMetadataInjectorPanel"));
const F474RealTimeCinemaProjectionColorHomogenizerPanel = lazy(() => import("./F474RealTimeCinemaProjectionColorHomogenizerPanel"));
const F475SubPerceptualVideoGhostingSmearEraserPanel = lazy(() => import("./F475SubPerceptualVideoGhostingSmearEraserPanel"));
const F476NeuralDeepColorBitDepthUpSamplerPanel = lazy(() => import("./F476NeuralDeepColorBitDepthUpSamplerPanel"));
const F477RealTimeAudioBassDistortionRepairerPanel = lazy(() => import("./F477RealTimeAudioBassDistortionRepairerPanel"));
const F478SubPixelMacroBlockingBandingEliminatorPanel = lazy(() => import("./F478SubPixelMacroBlockingBandingEliminatorPanel"));
const F479AutonomousAspectRatioCropSafetyZoneGuardPanel = lazy(() => import("./F479AutonomousAspectRatioCropSafetyZoneGuardPanel"));
const F480TransPlatformAudioSpatialAttosToBinauralDownmixerPanel = lazy(() => import("./F480TransPlatformAudioSpatialAttosToBinauralDownmixerPanel"));
const F481RealTimeLensDustSensorSmudgeRemoverPanel = lazy(() => import("./F481RealTimeLensDustSensorSmudgeRemoverPanel"));
const F482SubPerceptualAudioStereoImbalanceCorrectorPanel = lazy(() => import("./F482SubPerceptualAudioStereoImbalanceCorrectorPanel"));
const F483NeuralHighDynamicRangeHighlightReconstructoryPanel = lazy(() => import("./F483NeuralHighDynamicRangeHighlightReconstructoryPanel"));
const F484RealTimeVideoDebandingDitherSynthesizerPanel = lazy(() => import("./F484RealTimeVideoDebandingDitherSynthesizerPanel"));
const F485SubPixelRollingShutterDistortionEraserPanel = lazy(() => import("./F485SubPixelRollingShutterDistortionEraserPanel"));
const F486AutonomousAudioResamplingArtifactFilterPanel = lazy(() => import("./F486AutonomousAudioResamplingArtifactFilterPanel"));
const F487TransPlatformAutomatedQCReportGeneratorPanel = lazy(() => import("./F487TransPlatformAutomatedQCReportGeneratorPanel"));
const F488RealTimeVideoShutterAngleDistortionFixerPanel = lazy(() => import("./F488RealTimeVideoShutterAngleDistortionFixerPanel"));
const F489SubPerceptualAudioHarmonicDistortionEraserPanel = lazy(() => import("./F489SubPerceptualAudioHarmonicDistortionEraserPanel"));
const F490NeuralOldFilmScratchAutoStitcherPanel = lazy(() => import("./F490NeuralOldFilmScratchAutoStitcherPanel"));
const F491RealTimeVideoColorBleedCrossTalkNeutralizerPanel = lazy(() => import("./F491RealTimeVideoColorBleedCrossTalkNeutralizerPanel"));
const F492SubPixelCameraSensorNoiseProfilerCleanerPanel = lazy(() => import("./F492SubPixelCameraSensorNoiseProfilerCleanerPanel"));
const F493AutonomousMasterAudioLimiterPeakGuardPanel = lazy(() => import("./F493AutonomousMasterAudioLimiterPeakGuardPanel"));
const F494TransPlatformInfiniteResolutionMasterExporterPanel = lazy(() => import("./F494TransPlatformInfiniteResolutionMasterExporterPanel"));
const F495RealTimeVideoSharpnessMicroContrastTunerPanel = lazy(() => import("./F495RealTimeVideoSharpnessMicroContrastTunerPanel"));
const F496SubPerceptualAudioDynamicRangePreserverPanel = lazy(() => import("./F496SubPerceptualAudioDynamicRangePreserverPanel"));
const F497NeuralVideoSpatialUpscalingTextureRestorerPanel = lazy(() => import("./F497NeuralVideoSpatialUpscalingTextureRestorerPanel"));
const F498AutonomousMultiFormatAssetPackagingEnginePanel = lazy(() => import("./F498AutonomousMultiFormatAssetPackagingEnginePanel"));
const F499TransDimensionalMasterVideoQualityInspectorPanel = lazy(() => import("./F499TransDimensionalMasterVideoQualityInspectorPanel"));
const F500MasterSingularityPostProductionDistributionCorePanel = lazy(() => import("./F500MasterSingularityPostProductionDistributionCorePanel"));

// ── Panel registry ──
export const F376_TO_F500_REGISTRY: Record<string, FeaturePanelDef> = {
  // Category VII — Interactive, Branching & Post-Media Synthesis (F376–F445)
  "f376-brainwave-pacing": {
    id: "f376-brainwave-pacing",
    label: "Automatic Pacing Harmonizer",
    description: "Real-time brainwave pacing for video pacing harmonization.",
    icon: "Zap",
    category: "interactive-branching",
    panel: F376RealTimeBrainwavePacingHarmonizerPanel,
    lazy: true,
  },
  "f377-gaze-dof": {
    id: "f377-gaze-dof",
    label: "Eye-Controlled Depth of Field",
    description: "Sub-visual gaze-driven depth-of-field tuning.",
    icon: "Eye",
    category: "interactive-branching",
    panel: F377SubVisualGazeDrivenDepthOfFieldTunerPanel,
    lazy: true,
  },
  "f378-thought-restructure": {
    id: "f378-thought-restructure",
    label: "Smart Scene Reorganizer",
    description: "Thought-guided scene restructuring engine.",
    icon: "LayoutGrid",
    category: "interactive-branching",
    panel: F378ThoughtGuidedSceneRestructuringEnginePanel,
    lazy: true,
  },
  "f379-neural-command": {
    id: "f379-neural-command",
    label: "Unified Editing Command Center",
    description: "Neural synapse master editing command engine.",
    icon: "Command",
    category: "interactive-branching",
    panel: F379NeuralSynapseMasterEditingCommandEnginePanel,
    lazy: true,
  },
  "f380-mind-timeline": {
    id: "f380-mind-timeline",
    label: "Advanced Hands-Free Timeline",
    description: "Omniscient mind-link timeline interface.",
    icon: "LayoutDots",
    category: "interactive-branching",
    panel: F380OmniscientMindLinkTimelineInterfacePanel,
    lazy: true,
  },
  "f381-interactive-story": {
    id: "f381-interactive-story",
    label: "Interactive Story Editor",
    description: "Multi-threaded real-time branching narrative engine.",
    icon: "BookOpen",
    category: "interactive-branching",
    panel: F381MultiThreadedRealTimeBranchingNarrativeEnginePanel,
    lazy: true,
  },
  "f382-adaptive-plot": {
    id: "f382-adaptive-plot",
    label: "Adaptive Story Generator",
    description: "Viewer-adaptive real-time plot generator.",
    icon: "Sparkles",
    category: "interactive-branching",
    panel: F382ViewerAdaptiveRealTimePlotGeneratorPanel,
    lazy: true,
  },
  "f383-choice-node": {
    id: "f383-choice-node",
    label: "Interactive Choice Creator",
    description: "Sub-perceptual interactive choice-node injector.",
    icon: "Circle",
    category: "interactive-branching",
    panel: F383SubPerceptualInteractiveChoiceNodeInjectorPanel,
    lazy: true,
  },
  "f384-branch-graph": {
    id: "f384-branch-graph",
    label: "Story Branching Builder",
    description: "Infinite-outcome narrative graph builder.",
    icon: "Branch",
    category: "interactive-branching",
    panel: F384InfiniteOutcomeNarrativeGraphBuilderPanel,
    lazy: true,
  },
  "f385-bio-story": {
    id: "f385-bio-story",
    label: "Personalized Story Paths",
    description: "Dynamic viewer-biometric story divergence engine.",
    icon: "Heart",
    category: "interactive-branching",
    panel: F385DynamicViewerBiometricStoryDivergenceEnginePanel,
    lazy: true,
  },
  "f386-ai-dialogue": {
    id: "f386-ai-dialogue",
    label: "AI Character Dialogue Generator",
    description: "Real-time AI character dialogue chat-to-video engine.",
    icon: "MessageCircle",
    category: "interactive-branching",
    panel: F386RealTimeAICharacterDialogueChatToVideoEnginePanel,
    lazy: true,
  },
  "f387-personalization": {
    id: "f387-personalization",
    label: "Content Personalization Manager",
    description: "Sub-frame personalization and viewer profiling core.",
    icon: "User",
    category: "interactive-branching",
    panel: F387SubFramePersonalizationAndViewingProfilingCorePanel,
    lazy: true,
  },
  "f388-trans-media": {
    id: "f388-trans-media",
    label: "Interactive Media Synchronizer",
    description: "Trans-media interactive asset synchronizer.",
    icon: "Link2",
    category: "interactive-branching",
    panel: F388TransMediaInteractiveAssetSynchronizerPanel,
    lazy: true,
  },
  "f389-interactive-3d-audio": {
    id: "f389-interactive-3d-audio",
    label: "Interactive 3D Audio",
    description: "Dynamic spatial audio branching router.",
    icon: "Headphones",
    category: "interactive-branching",
    panel: F389DynamicSpatialAudioBranchingRouterPanel,
    lazy: true,
  },
  "f390-eye-edit": {
    id: "f390-eye-edit",
    label: "Eye-Controlled Interactive Editing",
    description: "Real-time viewer-gaze interactive cut matrix.",
    icon: "Eye",
    category: "interactive-branching",
    panel: F390RealTimeViewerGazeInteractiveCutMatrixPanel,
    lazy: true,
  },
  "f391-char-act": {
    id: "f391-char-act",
    label: "Character Story Path Builder",
    description: "Infinite-branching character arc resolver.",
    icon: "UserCircle",
    category: "interactive-branching",
    panel: F391InfiniteBranchingCharacterArcResolverPanel,
    lazy: true,
  },
  "f392-clue-planner": {
    id: "f392-clue-planner",
    label: "Story Clue Planner",
    description: "Sub-perceptual interactive foreshadowing engine.",
    icon: "Lightbulb",
    category: "interactive-branching",
    panel: F392SubPerceptualInteractiveForeshadowingEnginePanel,
    lazy: true,
  },
  "f393-live-ai": {
    id: "f393-live-ai",
    label: "Live AI Video Assistant",
    description: "Real-time live-stream AI video co-director.",
    icon: "Video",
    category: "interactive-branching",
    panel: F393RealTimeLiveStreamAIVideoCoDirectorPanel,
    lazy: true,
  },
  "f394-climax-gen": {
    id: "f394-climax-gen",
    label: "Interactive Climax Generator",
    description: "Dynamic interactive climax generator.",
    icon: "Star",
    category: "interactive-branching",
    panel: F394DynamicInteractiveClimaxGeneratorPanel,
    lazy: true,
  },
  "f395-weather": {
    id: "f395-weather",
    label: "Interactive Weather Effects",
    description: "Viewer-driven environmental weather modulator.",
    icon: "Cloud",
    category: "interactive-branching",
    panel: F395ViewerDrivenEnvironmentalWeatherModulatorPanel,
    lazy: true,
  },
  "f396-subtitles": {
    id: "f396-subtitles",
    label: "Smart Interactive Subtitles",
    description: "Sub-frame dynamic subtitle and translation weaver.",
    icon: "Caption",
    category: "interactive-branching",
    panel: F396SubFrameDynamicSubtitleTranslationWeaverPanel,
    lazy: true,
  },
  "f397-endings": {
    id: "f397-endings",
    label: "Multiple Ending Checker",
    description: "Real-time multi-ending continuity guard.",
    icon: "CheckCircle",
    category: "interactive-branching",
    panel: F397RealTimeMultiEndingContinuityGuardPanel,
    lazy: true,
  },
  "f398-age-filter": {
    id: "f398-age-filter",
    label: "Age-Appropriate Content Controls",
    description: "Dynamic viewer-age content filter and adaptor.",
    icon: "Shield",
    category: "interactive-branching",
    panel: F398DynamicViewerAgeContentFilterAdaptorPanel,
    lazy: true,
  },
  "f399-interactive-sound": {
    id: "f399-interactive-sound",
    label: "Interactive 3D Sound Environment",
    description: "Interactive spatial audio environment engine.",
    icon: "Waves",
    category: "interactive-branching",
    panel: F399InteractiveSpatialAudioEnvironmentEnginePanel,
    lazy: true,
  },
  "f400-live-stage": {
    id: "f400-live-stage",
    label: "Live Actor Virtual Studio",
    description: "Real-time live-actor virtual stage integration.",
    icon: "Theatre",
    category: "interactive-branching",
    panel: F400RealTimeLiveActorVirtualStageIntegrationPanel,
    lazy: true,
  },
  "f401-pacing": {
    id: "f401-pacing",
    label: "Interactive Pacing Controls",
    description: "Sub-perceptual interactive pacing tuner.",
    icon: "Clock",
    category: "interactive-branching",
    panel: F401SubPerceptualInteractivePacingTunerPanel,
    lazy: true,
  },
  "f402-branching-scene": {
    id: "f402-branching-scene",
    label: "Branching Scene Editor",
    description: "Infinite-outcome interactive scene stitcher.",
    icon: "Paste",
    category: "interactive-branching",
    panel: F402InfiniteOutcomeInteractiveSceneStitcherPanel,
    lazy: true,
  },
  "f403-adaptive-color": {
    id: "f403-adaptive-color",
    label: "Adaptive Color Grading",
    description: "Dynamic viewer-emotion color grade shifter.",
    icon: "Palette",
    category: "interactive-branching",
    panel: F403DynamicViewerEmotionColorGradeShifterPanel,
    lazy: true,
  },
  "f404-live-multicam": {
    id: "f404-live-multicam",
    label: "Live Multicam Switcher",
    description: "Real-time live event multicam auto-switcher.",
    icon: "Video",
    category: "interactive-branching",
    panel: F404RealTimeLiveEventMulticamAutoSwitcherPanel,
    lazy: true,
  },
  "f405-product-placement": {
    id: "f405-product-placement",
    label: "Interactive Product Placement",
    description: "Sub-frame interactive product placement injector.",
    icon: "ShoppingCart",
    category: "interactive-branching",
    panel: F405SubFrameInteractiveProductPlacementInjectorPanel,
    lazy: true,
  },
  "f406-relationship": {
    id: "f406-relationship",
    label: "Character Relationship Editor",
    description: "Interactive character chemistry modulator.",
    icon: "HeartHands",
    category: "interactive-branching",
    panel: F406InteractiveCharacterChemistryModulatorPanel,
    lazy: true,
  },
  "f407-audience-director": {
    id: "f407-audience-director",
    label: "Audience-Controlled Scene Director",
    description: "Real-time audience chat-driven scene director.",
    icon: "MessageSquare",
    category: "interactive-branching",
    panel: F407RealTimeAudienceChatDrivenSceneDirectorPanel,
    lazy: true,
  },
  "f408-location": {
    id: "f408-location",
    label: "Location-Based Scene Personalizer",
    description: "Dynamic viewer-location environmental matcher.",
    icon: "Globe",
    category: "interactive-branching",
    panel: F408DynamicViewerLocationEnvironmentalMatcherPanel,
    lazy: true,
  },
  "f409-suspense": {
    id: "f409-suspense",
    label: "Interactive Suspense Builder",
    description: "Sub-perceptual interactive suspense escalator.",
    icon: "AlertTriangle",
    category: "interactive-branching",
    panel: F409SubPerceptualInteractiveSuspenseEscalatorPanel,
    lazy: true,
  },
  "f410-doc-story": {
    id: "f410-doc-story",
    label: "Interactive Documentary Creator",
    description: "Infinite-branching documentary story synthesizer.",
    icon: "Film",
    category: "interactive-branching",
    panel: F410InfiniteBranchingDocumentaryStorySynthesizerPanel,
    lazy: true,
  },
  "f411-language-local": {
    id: "f411-language-local",
    label: "Language & Culture Localizer",
    description: "Dynamic viewer-language cultural localizer.",
    icon: "Globe",
    category: "interactive-branching",
    panel: F411DynamicViewerLanguageCulturalLocalizerPanel,
    lazy: true,
  },
  "f412-interactive-music": {
    id: "f412-interactive-music",
    label: "Interactive Music Composer",
    description: "Real-time interactive music score weaver.",
    icon: "Music",
    category: "interactive-branching",
    panel: F412RealTimeInteractiveMusicScoreWeaverPanel,
    lazy: true,
  },
  "f413-visual-metaphor": {
    id: "f413-visual-metaphor",
    label: "Visual Metaphor Creator",
    description: "Sub-frame interactive visual metaphor injector.",
    icon: "Lightbulb",
    category: "interactive-branching",
    panel: F413SubFrameInteractiveVisualMetaphorInjectorPanel,
    lazy: true,
  },
  "f414-perspective": {
    id: "f414-perspective",
    label: "Character Viewpoint Switcher",
    description: "Interactive character perspective switcher.",
    icon: "Eye",
    category: "interactive-branching",
    panel: F414InteractiveCharacterPerspectiveSwitcherPanel,
    lazy: true,
  },
  "f415-live-broadcast": {
    id: "f415-live-broadcast",
    label: "Live Broadcast Frame Fixer",
    description: "Real-time live broadcast latent frame corrector.",
    icon: "Monitor",
    category: "interactive-branching",
    panel: F415RealTimeLiveBroadcastLatentFrameCorrectorPanel,
    lazy: true,
  },
  "f416-lit-control": {
    id: "f416-lit-control",
    label: "Adaptive Lighting Controller",
    description: "Dynamic viewer-preference lighting modulator.",
    icon: "Sun",
    category: "interactive-branching",
    panel: F416DynamicViewerPreferenceLightingModulatorPanel,
    lazy: true,
  },
  "f417-plot-twist": {
    id: "f417-plot-twist",
    label: "Interactive Plot Twist Creator",
    description: "Sub-perceptual interactive plot twist generator.",
    icon: "Puzzle",
    category: "interactive-branching",
    panel: F417SubPerceptualInteractivePlotTwistGeneratorPanel,
    lazy: true,
  },
  "f418-action-scene": {
    id: "f418-action-scene",
    label: "Branching Action Scene Creator",
    description: "Infinite-branching action scene choreographer.",
    icon: "Action",
    category: "interactive-branching",
    panel: F418InfiniteBranchingActionSceneChoreographerPanel,
    lazy: true,
  },
  "f419-scene-length": {
    id: "f419-scene-length",
    label: "Smart Scene Length Controller",
    description: "Dynamic viewer-cognitive load scene shortener.",
    icon: "Minimize",
    category: "interactive-branching",
    panel: F419DynamicViewerCognitiveLoadSceneShortenerPanel,
    lazy: true,
  },
  "f420-foley": {
    id: "f420-foley",
    label: "Interactive Sound Effects Sync",
    description: "Real-time interactive foley fX synchronizer.",
    icon: "Mic",
    category: "interactive-branching",
    panel: F420RealTimeInteractiveFoleyFXSynchronizerPanel,
    lazy: true,
  },
  "f421-broll-router": {
    id: "f421-broll-router",
    label: "Smart B-Roll Router",
    description: "Sub-frame interactive b-roll vector router.",
    icon: "Film",
    category: "interactive-branching",
    panel: F421SubFrameInteractiveBrollVectorRouterPanel,
    lazy: true,
  },
  "f422-dialogue-editor": {
    id: "f422-dialogue-editor",
    label: "Dialogue Voice & Accent Editor",
    description: "Interactive dialogue tone and accent shifter.",
    icon: "MessageCircle",
    category: "interactive-branching",
    panel: F422InteractiveDialogueToneAccentShifterPanel,
    lazy: true,
  },
  "f423-live-relight": {
    id: "f423-live-relight",
    label: "Live AI Relighting",
    description: "Real-time live performance AI relighting core.",
    icon: "Sun",
    category: "interactive-branching",
    panel: F423RealTimeLivePerformanceAIImageRelightingCorePanel,
    lazy: true,
  },
  "f424-framing": {
    id: "f424-framing",
    label: "Smart Video Framing",
    description: "Dynamic viewer-attention framing adjuster.",
    icon: "LayoutGrid",
    category: "interactive-branching",
    panel: F424DynamicViewerAttentionFramingAdjusterPanel,
    lazy: true,
  },
  "f425-continuity": {
    id: "f425-continuity",
    label: "Story Continuity Fixer",
    description: "Sub-perceptual interactive retcon eliminator.",
    icon: "RotateCcw",
    category: "interactive-branching",
    panel: F425SubPerceptualInteractiveRetconEliminatorPanel,
    lazy: true,
  },
  "f426-romance": {
    id: "f426-romance",
    label: "Interactive Romance Story Builder",
    description: "Infinite-branching romance arc harmonizer.",
    icon: "Heart",
    category: "interactive-branching",
    panel: F426InfiniteBranchingRomanceArcHarmonizerPanel,
    lazy: true,
  },
  "f427-suspense": {
    id: "f427-suspense",
    label: "Suspense Intensity Controller",
    description: "Dynamic viewer-biometric jump-scare balancer.",
    icon: "AlertTriangle",
    category: "interactive-branching",
    panel: F427DynamicViewerBiometricJumpScareBalancerPanel,
    lazy: true,
  },
  "f428-world-builder": {
    id: "f428-world-builder",
    label: "Interactive World Builder",
    description: "Real-time interactive worldbuilding generator.",
    icon: "Globe",
    category: "interactive-branching",
    panel: F428RealTimeInteractiveWorldbuildingGeneratorPanel,
    lazy: true,
  },
  "f429-camera-motion": {
    id: "f429-camera-motion",
    label: "Interactive Camera Movement",
    description: "Sub-frame interactive camera motion injector.",
    icon: "MoveDownLeft",
    category: "interactive-branching",
    panel: F429SubFrameInteractiveCameraMotionInjectorPanel,
    lazy: true,
  },
  "f430-backstory": {
    id: "f430-backstory",
    label: "Character Backstory Creator",
    description: "Interactive character backstory revealer.",
    icon: "BookOpen",
    category: "interactive-branching",
    panel: F430InteractiveCharacterBackstoryRevealerPanel,
    lazy: true,
  },
  "f431-live-vfx": {
    id: "f431-live-vfx",
    label: "Live AI Effects Overlay",
    description: "Real-time live stream AI vFX overlay mesh.",
    icon: "Wand2",
    category: "interactive-branching",
    panel: F431RealTimeLiveStreamAIVFXOverlayMeshPanel,
    lazy: true,
  },
  "f432-memory": {
    id: "f432-memory",
    label: "Story Progress Memory",
    description: "Dynamic viewer-memory continuity anchor.",
    icon: "Brain",
    category: "interactive-branching",
    panel: F432DynamicViewerMemoryContinuityAnchorPanel,
    lazy: true,
  },
  "f433-subtext": {
    id: "f433-subtext",
    label: "Dialogue Subtext Editor",
    description: "Sub-perceptual interactive subtext modulator.",
    icon: "MessageCircle",
    category: "interactive-branching",
    panel: F433SubPerceptualInteractiveSubtextModulatorPanel,
    lazy: true,
  },
  "f434-clue-planner": {
    id: "f434-clue-planner",
    label: "Mystery Clue Planner",
    description: "Infinite-branching mystery clue distributor.",
    icon: "MagnifyingGlass",
    category: "interactive-branching",
    panel: F434InfiniteBranchingMysteryClueDistributorPanel,
    lazy: true,
  },
  "f435-reactions": {
    id: "f435-reactions",
    label: "Audience Reaction Pacing Assistant",
    description: "Dynamic viewer-facial feedback pacing tuner.",
    icon: "Smile",
    category: "interactive-branching",
    panel: F435DynamicViewerFacialFeedbackPacingTunerPanel,
    lazy: true,
  },
  "f436-focus": {
    id: "f436-focus",
    label: "Interactive Focus Control",
    description: "Real-time interactive depth-of-field adjuster.",
    icon: "Focus",
    category: "interactive-branching",
    panel: F436RealTimeInteractiveDepthOfFieldAdjusterPanel,
    lazy: true,
  },
  "f437-audio-mixer": {
    id: "f437-audio-mixer",
    label: "Interactive Audio Mixer",
    description: "Sub-frame interactive audio stem balancer.",
    icon: "Equalizer",
    category: "interactive-branching",
    panel: F437SubFrameInteractiveAudioStemBalancerPanel,
    lazy: true,
  },
  "f438-lit-atmos": {
    id: "f438-lit-atmos",
    label: "Interactive Scene Lighting",
    description: "Interactive scene lighting atmosphere shifter.",
    icon: "Sun",
    category: "interactive-branching",
    panel: F438InteractiveSceneLightingAtmosphereShifterPanel,
    lazy: true,
  },
  "f439-broadcast-clean": {
    id: "f439-broadcast-clean",
    label: "Live Broadcast Noise Cleaner",
    description: "Real-time live broadcast noise and error remover.",
    icon: "VolumeX",
    category: "interactive-branching",
    panel: F439RealTimeLiveBroadcastNoiseErrorRemoverPanel,
    lazy: true,
  },
  "f440-story-assistant": {
    id: "f440-story-assistant",
    label: "Personalized Story Assistant",
    description: "Dynamic viewer-intent narrative resolver.",
    icon: "Compass",
    category: "interactive-branching",
    panel: F440DynamicViewerIntentNarrativeResolverPanel,
    lazy: true,
  },
  "f441-gaze-ctrl": {
    id: "f441-gaze-ctrl",
    label: "Character Gaze Controller",
    description: "Sub-perceptual interactive character gaze router.",
    icon: "Eye",
    category: "interactive-branching",
    panel: F441SubPerceptualInteractiveCharacterGazeRouterPanel,
    lazy: true,
  },
  "f442-cinematic-universe": {
    id: "f442-cinematic-universe",
    label: "Cinematic Universe Story Builder",
    description: "Infinite-branching cinematic universe engine.",
    icon: "Universe",
    category: "interactive-branching",
    panel: F442InfiniteBranchingCinematicUniverseEnginePanel,
    lazy: true,
  },
  "f443-soundtrack": {
    id: "f443-soundtrack",
    label: "Adaptive Soundtrack Generator",
    description: "Dynamic viewer-emotion soundtrack harmonizer.",
    icon: "Music",
    category: "interactive-branching",
    panel: F443DynamicViewerEmotionSoundtrackHarmonizerPanel,
    lazy: true,
  },
  "f444-motion-capture": {
    id: "f444-motion-capture",
    label: "Interactive Motion Capture Sync",
    description: "Real-time interactive motion capture synchronizer.",
    icon: "Body",
    category: "interactive-branching",
    panel: F444RealTimeInteractiveMotionCaptureSynchronizerPanel,
    lazy: true,
  },
  "f445-media-control": {
    id: "f445-media-control",
    label: "Interactive Media Control Center",
    description: "Master post-media branching orchestration engine.",
    icon: "Brain",
    category: "interactive-branching",
    panel: F445MasterPostMediaBranchingOrchestrationEnginePanel,
    lazy: true,
  },

  // Category VIII — Forensic Quality Control, Mastering & Distribution (F446–F500)
  "f446-artifact-remover": {
    id: "f446-artifact-remover",
    label: "Video Artifact Remover",
    description: "Sub-Planckian video artifact and compression eraser.",
    icon: "XCircle",
    category: "restoration-mastery",
    panel: F446SubPlanckianVideoArtifactCompressionEraserPanel,
    lazy: true,
  },
  "f447-noise-cleaner": {
    id: "f447-noise-cleaner",
    label: "Video Compression Noise Cleaner",
    description: "Neural spatial compression noise neutralizer.",
    icon: "Filter",
    category: "restoration-mastery",
    panel: F447NeuralSpatialCompressionNoiseNeutralizerPanel,
    lazy: true,
  },
  "f448-broadcast-check": {
    id: "f448-broadcast-check",
    label: "Broadcast Quality Checker",
    description: "Real-time master broadcast standard compliance checker.",
    icon: "CheckCircle",
    category: "restoration-mastery",
    panel: F448RealTimeMasterBroadcastStandardComplianceCheckerPanel,
    lazy: true,
  },
  "f449-frame-restore": {
    id: "f449-frame-restore",
    label: "Frame Restoration Tool",
    description: "Sub-pixel frame reconstruction and restoration core.",
    icon: "RotateCcw",
    category: "restoration-mastery",
    panel: F449SubPixelFrameReconstructionRestorationCorePanel,
    lazy: true,
  },
  "f450-watermark": {
    id: "f450-watermark",
    label: "Video Watermark & Copyright Protection",
    description: "Quantum video watermarking and IP protection vault.",
    icon: "Lock",
    category: "restoration-mastery",
    panel: F450QuantumVideoWatermarkingIPProtectionVaultPanel,
    lazy: true,
  },
  "f451-deepfake-detect": {
    id: "f451-deepfake-detect",
    label: "Deepfake Detection Tool",
    description: "Autonomous deepfake and manipulation detection matrix.",
    icon: "Shield",
    category: "restoration-mastery",
    panel: F451AutonomousDeepfakeManipulationDetectionMatrixPanel,
    lazy: true,
  },
  "f452-hdr-metadata": {
    id: "f452-hdr-metadata",
    label: "HDR Metadata Manager",
    description: "Real-time HDR10+/Dolby Vision metadata synthesizer.",
    icon: "Settings",
    category: "restoration-mastery",
    panel: F452RealTimeHDR10PlusDolbyVisionMetadataSynthesizerPanel,
    lazy: true,
  },
  "f453-gamut-fix": {
    id: "f453-gamut-fix",
    label: "Color Gamut & Clipping Fixer",
    description: "Sub-perceptual color gamut mapping and clipping corrector.",
    icon: "Palette",
    category: "restoration-mastery",
    panel: F453SubPerceptualColorGamutMappingClippingCorrectorPanel,
    lazy: true,
  },
  "f454-encoding": {
    id: "f454-encoding",
    label: "Video Encoding Optimizer",
    description: "Trans-platform encoding and bitrate optimizer.",
    icon: "Settings",
    category: "restoration-mastery",
    panel: F454TransPlatformEncodingBitrateOptimizerPanel,
    lazy: true,
  },
  "f455-deinterlace": {
    id: "f455-deinterlace",
    label: "Video Deinterlacing & Motion Repair",
    description: "Neural sub-frame de-interlacing and motion restorer.",
    icon: "RefreshCw",
    category: "restoration-mastery",
    panel: F455NeuralSubFrameDeinterlacingMotionRestorerPanel,
    lazy: true,
  },
  "f456-loudness": {
    id: "f456-loudness",
    label: "Audio Loudness Standardizer",
    description: "Real-time spatial audio loudness standardizer (CALM/EBU).",
    icon: "Volume2",
    category: "restoration-mastery",
    panel: F456RealTimeSpatialAudioLoudnessStandardizerPanel,
    lazy: true,
  },
  "f457-defringe": {
    id: "f457-defringe",
    label: "Edge Halo & Color Fringe Remover",
    description: "Sub-pixel edge haloing and chromatic eraser.",
    icon: "Palette",
    category: "restoration-mastery",
    panel: F457SubPixelEdgeHaloingChromaticEraserPanel,
    lazy: true,
  },
  "f458-deadpixel": {
    id: "f458-deadpixel",
    label: "Dead Pixel & Scratch Remover",
    description: "Autonomous dead-pixel and sensor scratch fixer.",
    icon: "RotateCcw",
    category: "restoration-mastery",
    panel: F458AutonomousDeadPixelSensorScratchFixerPanel,
    lazy: true,
  },
  "f459-formatter": {
    id: "f459-formatter",
    label: "Professional Format Converter",
    description: "Trans-format master export transcoder engine.",
    icon: "Download",
    category: "restoration-mastery",
    panel: F459TransFormatMasterExportTranscoderEnginePanel,
    lazy: true,
  },
  "f460-grain": {
    id: "f460-grain",
    label: "Film Grain & Noise Manager",
    description: "Real-time cinematic grain and noise homogenizer.",
    icon: "Film",
    category: "restoration-mastery",
    panel: F460RealTimeCinematicGrainNoiseHomogenizerPanel,
    lazy: true,
  },
  "f461-phase": {
    id: "f461-phase",
    label: "Audio Phase Correction",
    description: "Sub-perceptual audio phase cancelation fixer.",
    icon: "Waves",
    category: "restoration-mastery",
    panel: F461SubPerceptualAudioPhaseCancelationFixerPanel,
    lazy: true,
  },
  "f462-hdr-recovery": {
    id: "f462-hdr-recovery",
    label: "Highlight Recovery Tool",
    description: "Neural dynamic range recovery and highlight restorer.",
    icon: "Sun",
    category: "restoration-mastery",
    panel: F462NeuralDynamicRangeRecoveryHighlightRestorerPanel,
    lazy: true,
  },
  "f463-frame-rate": {
    id: "f463-frame-rate",
    label: "Frame Rate Converter",
    description: "Real-time frame-rate conversion judder eliminator.",
    icon: "RefreshCw",
    category: "restoration-mastery",
    panel: F463RealTimeFrameRateConversionJudderEliminatorPanel,
    lazy: true,
  },
  "f464-motion-blur": {
    id: "f464-motion-blur",
    label: "Motion Blur Fixer",
    description: "Sub-pixel motion blur discrepancy corrector.",
    icon: "Zap",
    category: "restoration-mastery",
    panel: F464SubPixelMotionBlurDiscrepancyCorrectorPanel,
    lazy: true,
  },
  "f465-subtitle-fix": {
    id: "f465-subtitle-fix",
    label: "Subtitle Timing & Placement Fixer",
    description: "Autonomous subtitle timing and spatial occlusion fixer.",
    icon: "Caption",
    category: "restoration-mastery",
    panel: F465AutonomousSubtitleTimingSpatialOcclusionFixerPanel,
    lazy: true,
  },
  "f466-color-space": {
    id: "f466-color-space",
    label: "Color Space Checker",
    description: "Trans-platform color space calibration guard.",
    icon: "Palette",
    category: "restoration-mastery",
    panel: F466TransPlatformColorSpaceCalibrationGuardPanel,
    lazy: true,
  },
  "f467-voice-check": {
    id: "f467-voice-check",
    label: "Voice Sound Quality Checker",
    description: "Real-time audio vocal sibilance and plosive analyzer.",
    icon: "Mic",
    category: "restoration-mastery",
    panel: F467RealTimeAudioVocalSibilancePlosiveAnalyzerPanel,
    lazy: true,
  },
  "f468-flicker": {
    id: "f468-flicker",
    label: "Video Flicker Remover",
    description: "Sub-perceptual video flicker and strobe eliminator.",
    icon: "Zap",
    category: "restoration-mastery",
    panel: F468SubPerceptualVideoFlickerStrobeEliminatorPanel,
    lazy: true,
  },
  "f469-old-film": {
    id: "f469-old-film",
    label: "Old Film Restorer & Colorizer",
    description: "Neural archival film restoration and colorizer.",
    icon: "RotateCcw",
    category: "restoration-mastery",
    panel: F469NeuralOldFilmRestorationColorizerPanel,
    lazy: true,
  },
  "f470-flare": {
    id: "f470-flare",
    label: "Light Flare Controller",
    description: "Real-time volumetric light bleed and flare balancer.",
    icon: "Sun",
    category: "restoration-mastery",
    panel: F470RealTimeVolumetricLightBleedFlareBalancerPanel,
    lazy: true,
  },
  "f471-lens": {
    id: "f471-lens",
    label: "Lens Distortion Corrector",
    description: "Sub-pixel lens distortion calibration engine.",
    icon: "Adjustments",
    category: "restoration-mastery",
    panel: F471SubPixelLensDistortionCalibrationEnginePanel,
    lazy: true,
  },
  "f472-crackle": {
    id: "f472-crackle",
    label: "Audio Crackle & Hiss Remover",
    description: "Autonomous audio crackle and tape hiss neutralizer.",
    icon: "VolumeX",
    category: "restoration-mastery",
    panel: F472AutonomousAudioCrackleTapeHissNeutralizerPanel,
    lazy: true,
  },
  "f473-metadata": {
    id: "f473-metadata",
    label: "Video Metadata Editor",
    description: "Trans-platform dynamic metadata injector.",
    icon: "Tag",
    category: "restoration-mastery",
    panel: F473TransPlatformDynamicMetadataInjectorPanel,
    lazy: true,
  },
  "f474-cinema": {
    id: "f474-cinema",
    label: "Cinema Color Calibrator",
    description: "Real-time cinema projection color homogenizer.",
    icon: "Palette",
    category: "restoration-mastery",
    panel: F474RealTimeCinemaProjectionColorHomogenizerPanel,
    lazy: true,
  },
  "f475-ghosting": {
    id: "f475-ghosting",
    label: "Video Ghosting Remover",
    description: "Sub-perceptual video ghosting and smear eraser.",
    icon: "XCircle",
    category: "restoration-mastery",
    panel: F475SubPerceptualVideoGhostingSmearEraserPanel,
    lazy: true,
  },
  "f476-bit-depth": {
    id: "f476-bit-depth",
    label: "8-Bit to 16-Bit Color Converter",
    description: "Neural deep-color bit-depth up-sampler (8-to-16bit).",
    icon: "Settings",
    category: "restoration-mastery",
    panel: F476NeuralDeepColorBitDepthUpSamplerPanel,
    lazy: true,
  },
  "f477-bass": {
    id: "f477-bass",
    label: "Bass Distortion Repair",
    description: "Real-time audio bass distortion and clipping repairer.",
    icon: "Volume2",
    category: "restoration-mastery",
    panel: F477RealTimeAudioBassDistortionRepairerPanel,
    lazy: true,
  },
  "f478-band-removal": {
    id: "f478-band-removal",
    label: "Video Banding & Block Removal",
    description: "Sub-pixel macro-blocking and banding eliminator.",
    icon: "Squares2X2",
    category: "restoration-mastery",
    panel: F478SubPixelMacroBlockingBandingEliminatorPanel,
    lazy: true,
  },
  "f479-crop": {
    id: "f479-crop",
    label: "Smart Crop & Safe Area Checker",
    description: "Autonomous aspect ratio crop and safety zone guard.",
    icon: "Maximize",
    category: "restoration-mastery",
    panel: F479AutonomousAspectRatioCropSafetyZoneGuardPanel,
    lazy: true,
  },
  "f480-spatial": {
    id: "f480-spatial",
    label: "Spatial Audio to Headphone Converter",
    description: "Trans-platform audio spatial Atmos-to-binaural downmixer.",
    icon: "Headphones",
    category: "restoration-mastery",
    panel: F480TransPlatformAudioSpatialAttosToBinauralDownmixerPanel,
    lazy: true,
  },
  "f481-lens-clean": {
    id: "f481-lens-clean",
    label: "Lens Dust & Smudge Remover",
    description: "Real-time lens dust and sensor smudge remover.",
    icon: "CircleDot",
    category: "restoration-mastery",
    panel: F481RealTimeLensDustSensorSmudgeRemoverPanel,
    lazy: true,
  },
  "f482-stereo": {
    id: "f482-stereo",
    label: "Stereo Balance Fixer",
    description: "Sub-perceptual audio stereo imbalance corrector.",
    icon: "Waves",
    category: "restoration-mastery",
    panel: F482SubPerceptualAudioStereoImbalanceCorrectorPanel,
    lazy: true,
  },
  "f483-hdr-highlight": {
    id: "f483-hdr-highlight",
    label: "HDR Highlight Recovery",
    description: "Neural high-dynamic-range highlight reconstructory.",
    icon: "Sun",
    category: "restoration-mastery",
    panel: F483NeuralHighDynamicRangeHighlightReconstructoryPanel,
    lazy: true,
  },
  "f484-band-removal-v2": {
    id: "f484-band-removal-v2",
    label: "Video Banding Remover",
    description: "Real-time video de-bandding and dither synthesizer.",
    icon: "Waves",
    category: "restoration-mastery",
    panel: F484RealTimeVideoDebandingDitherSynthesizerPanel,
    lazy: true,
  },
  "f485-shutter": {
    id: "f485-shutter",
    label: "Rolling Shutter Fixer",
    description: "Sub-pixel rolling shutter distortion eraser.",
    icon: "AlertTriangle",
    category: "restoration-mastery",
    panel: F485SubPixelRollingShutterDistortionEraserPanel,
    lazy: true,
  },
  "f486-resampling": {
    id: "f486-resampling",
    label: "Audio Resampling Cleaner",
    description: "Autonomous audio resampling artifact filter.",
    icon: "Waves",
    category: "restoration-mastery",
    panel: F486AutonomousAudioResamplingArtifactFilterPanel,
    lazy: true,
  },
  "f487-qc-report": {
    id: "f487-qc-report",
    label: "Automatic Quality Report",
    description: "Trans-platform automated QC report generator.",
    icon: "FileCheck",
    category: "restoration-mastery",
    panel: F487TransPlatformAutomatedQCReportGeneratorPanel,
    lazy: true,
  },
  "f488-shutter-dist": {
    id: "f488-shutter-dist",
    label: "Shutter Distortion Corrector",
    description: "Real-time video shutter angle distortion fixer.",
    icon: "Zap",
    category: "restoration-mastery",
    panel: F488RealTimeVideoShutterAngleDistortionFixerPanel,
    lazy: true,
  },
  "f489-distortion": {
    id: "f489-distortion",
    label: "Audio Distortion Remover",
    description: "Sub-perceptual audio harmonic distortion eraser.",
    icon: "VolumeX",
    category: "restoration-mastery",
    panel: F489SubPerceptualAudioHarmonicDistortionEraserPanel,
    lazy: true,
  },
  "f490-old-film-scratch": {
    id: "f490-old-film-scratch",
    label: "Old Film Scratch Repair",
    description: "Neural old-film scratch and tear auto-stitcher.",
    icon: "RotateCcw",
    category: "restoration-mastery",
    panel: F490NeuralOldFilmScratchAutoStitcherPanel,
    lazy: true,
  },
  "f491-color-bleed": {
    id: "f491-color-bleed",
    label: "Color Bleed Remover",
    description: "Real-time video color bleed and cross-talk neutralizer.",
    icon: "Palette",
    category: "restoration-mastery",
    panel: F491RealTimeVideoColorBleedCrossTalkNeutralizerPanel,
    lazy: true,
  },
  "f492-noise": {
    id: "f492-noise",
    label: "Camera Noise Analyzer & Cleaner",
    description: "Sub-pixel camera sensor noise profiler and cleaner.",
    icon: "Filter",
    category: "restoration-mastery",
    panel: F492SubPixelCameraSensorNoiseProfilerCleanerPanel,
    lazy: true,
  },
  "f493-peak-guard": {
    id: "f493-peak-guard",
    label: "Audio Peak Protection",
    description: "Autonomous master audio limiter and peak guard.",
    icon: "Volume2",
    category: "restoration-mastery",
    panel: F493AutonomousMasterAudioLimiterPeakGuardPanel,
    lazy: true,
  },
  "f494-master-export": {
    id: "f494-master-export",
    label: "High-Quality Master Export",
    description: "Trans-platform infinite-resolution master exporter.",
    icon: "Download",
    category: "restoration-mastery",
    panel: F494TransPlatformInfiniteResolutionMasterExporterPanel,
    lazy: true,
  },
  "f495-sharpness": {
    id: "f495-sharpness",
    label: "Sharpness & Detail Enhancer",
    description: "Real-time video sharpness and micro-contrast tuner.",
    icon: "ZoomIn",
    category: "restoration-mastery",
    panel: F495RealTimeVideoSharpnessMicroContrastTunerPanel,
    lazy: true,
  },
  "f496-dyn-range": {
    id: "f496-dyn-range",
    label: "Audio Dynamic Range Protector",
    description: "Sub-perceptual audio dynamic range preserver.",
    icon: "Waves",
    category: "restoration-mastery",
    panel: F496SubPerceptualAudioDynamicRangePreserverPanel,
    lazy: true,
  },
  "f497-upscaler": {
    id: "f497-upscaler",
    label: "AI Video Upscaler",
    description: "Neural video spatial upscaling and texture restorer.",
    icon: "Maximize",
    category: "restoration-mastery",
    panel: F497NeuralVideoSpatialUpscalingTextureRestorerPanel,
    lazy: true,
  },
  "f498-packager": {
    id: "f498-packager",
    label: "Multi-Format Export Packager",
    description: "Autonomous multi-format asset packaging engine.",
    icon: "Box",
    category: "restoration-mastery",
    panel: F498AutonomousMultiFormatAssetPackagingEnginePanel,
    lazy: true,
  },
  "f499-quality-inspector": {
    id: "f499-quality-inspector",
    label: "Final Video Quality Inspector",
    description: "Trans-dimensional master video quality inspector.",
    icon: "Eye",
    category: "restoration-mastery",
    panel: F499TransDimensionalMasterVideoQualityInspectorPanel,
    lazy: true,
  },
  "f500-production": {
    id: "f500-production",
    label: "Complete Production & Export Manager",
    description: "Master singularity post-production and distribution core.",
    icon: "PlayCircle",
    category: "restoration-mastery",
    panel: F500MasterSingularityPostProductionDistributionCorePanel,
    lazy: true,
  },
};

// ── Lookup helpers ──
export function getFeaturePanelById(id: string): FeaturePanelDef | undefined {
  return F376_TO_F500_REGISTRY[id];
}

export function getAllFeaturePanels(): FeaturePanelDef[] {
  return Object.values(F376_TO_F500_REGISTRY);
}

export function getFeaturesByCategory(category: string): FeaturePanelDef[] {
  return Object.values(F376_TO_F500_REGISTRY).filter((p) => p.category === category);
}
