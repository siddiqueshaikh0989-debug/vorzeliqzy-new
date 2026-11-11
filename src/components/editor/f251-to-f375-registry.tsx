/** VZ EDITING — F251–F375 PANEL REGISTRY (BATCH 1 OF 4)
 *
 * Connects the 125 features to their UI panel components.
 * All panels are part of the existing VZ Editing application.
 * Constructed from the existing panel naming convention and feature-registry.
 *
 * Feature panel ids all follow: f{nn1}-{short-name}
 * Panel component names: F{nn1}ShortNamePanel.tsx (with batches for F110+)
 */

import type { FeaturePanelDef } from "./editor-types";
import {
  lazy,
  Suspense,
  type ComponentType,
} from "react";

// ── Lazy-loaded panels (series: fnn{})
const F251PhotonicRendererPanel = lazy(() => import("./F251PhotonicRendererPanel"));
const F252VramSwapPanel = lazy(() => import("./F252VramSwapPanel"));
const F253FrameSynthesizerPanel = lazy(() => import("./F253FrameSynthesizerPanel"));
const F254MemoryCachePanel = lazy(() => import("./F254MemoryCachePanel"));
const F255NeuralCompressorPanel = lazy(() => import("./F255NeuralCompressorPanel"));
const F256ClusterOffloaderPanel = lazy(() => import("./F256ClusterOffloaderPanel"));
const F257ThermalBalancerPanel = lazy(() => import("./F257ThermalBalancerPanel"));
const F258ShaderDecomposerPanel = lazy(() => import("./F258ShaderDecomposerPanel"));
const F259RawDebayerPanel = lazy(() => import("./F259RawDebayerPanel"));
const F260PredictiveLoadPanel = lazy(() => import("./F260PredictiveLoadPanel"));
const F261CacheDeduplicatorPanel = lazy(() => import("./F261CacheDeduplicatorPanel"));
const F262TimelineSnapshotPanel = lazy(() => import("./F262TimelineSnapshotPanel"));
const F263HardwareAccelPanel = lazy(() => import("./F263HardwareAccelPanel"));
const F264MotionCachePanel = lazy(() => import("./F264MotionCachePanel"));
const F265RaytraceOptimizerPanel = lazy(() => import("./F265RaytraceOptimizerPanel"));
const F266CacheDefragPanel = lazy(() => import("./F266CacheDefragPanel"));
const F267StreamMeshPanel = lazy(() => import("./F267StreamMeshPanel"));
const F268TimelinePlaybackPanel = lazy(() => import("./F268TimelinePlaybackPanel"));
const F269BufferSyncPanel = lazy(() => import("./F269BufferSyncPanel"));
const F270RenderFaultPanel = lazy(() => import("./F270RenderFaultPanel"));
const F271TensorCompilerPanel = lazy(() => import("./F271TensorCompilerPanel"));
const F272MetadataVaultPanel = lazy(() => import("./F272MetadataVaultPanel"));
const F273FrameReconstructorPanel = lazy(() => import("./F273FrameReconstructorPanel"));
const F274NeuralCompressorPanel2 = lazy(() => import("./F274NeuralCompressorPanel"));
const F275MultiScreenPanel = lazy(() => import("./F275MultiScreenPanel"));
const F276HardwareHealthPanel = lazy(() => import("./F276HardwareHealthPanel"));
const F277RaytraceCachePanel = lazy(() => import("./F277RaytraceCachePanel"));
const F278RenderPriorityPanel = lazy(() => import("./F278RenderPriorityPanel"));
const F279AssetExtractorPanel = lazy(() => import("./F279AssetExtractorPanel"));
const F280VersionVaultPanel = lazy(() => import("./F280VersionVaultPanel"));
const F281BeamTracingPanel = lazy(() => import("./F281BeamTracingPanel"));
const F282CacheInvalidationPanel = lazy(() => import("./F282CacheInvalidationPanel"));
const F283MemoryLeakPanel = lazy(() => import("./F283MemoryLeakPanel"));
const F284LatencyEliminatorPanel = lazy(() => import("./F284LatencyEliminatorPanel"));
const F285GpuMemoryPoolPanel = lazy(() => import("./F285GpuMemoryPoolPanel"));
const F286MultiStreamPanel = lazy(() => import("./F286MultiStreamPanel"));
const F287LightfieldCachePanel = lazy(() => import("./F287LightfieldCachePanel"));
const F288PixelPrecisionPanel = lazy(() => import("./F288PixelPrecisionPanel"));
const F289SceneGraphPanel = lazy(() => import("./F289SceneGraphPanel"));
const F290UndoRedoPanel = lazy(() => import("./F290UndoRedoPanel"));
const F291LoadBalancerPanel = lazy(() => import("./F291LoadBalancerPanel"));
const F292FrameDropPanel = lazy(() => import("./F292FrameDropPanel"));
const F293ShaderOptimizePanel = lazy(() => import("./F293ShaderOptimizePanel"));
const F294MemoryBandwidthPanel = lazy(() => import("./F294MemoryBandwidthPanel"));
const F295PrecisionScrubPanel = lazy(() => import("./F295PrecisionScrubPanel"));
const F296RenderFarmPanel = lazy(() => import("./F296RenderFarmPanel"));
const F297LatentPrefetchPanel = lazy(() => import("./F297LatentPrefetchPanel"));
const F298RaymarchAccelPanel = lazy(() => import("./F298RaymarchAccelPanel"));
const F299TimelineRendererPanel = lazy(() => import("./F299TimelineRendererPanel"));
const F300ProxyGeneratorPanel = lazy(() => import("./F300ProxyGeneratorPanel"));
const F301BufferAllocatorPanel = lazy(() => import("./F301BufferAllocatorPanel"));
const F302VoxelCachePanel = lazy(() => import("./F302VoxelCachePanel"));
const F303TimelinePreviewPanel = lazy(() => import("./F303TimelinePreviewPanel"));
const F304ComputeLinkPanel = lazy(() => import("./F304ComputeLinkPanel"));
const F305ImageRestorationPanel = lazy(() => import("./F305ImageRestorationPanel"));
const F306GPUTelemetryPanel = lazy(() => import("./F306GPUTelemetryPanel"));
const F307LosslessConverterPanel = lazy(() => import("./F307LosslessConverterPanel"));
const F308RenderSchedulerPanel = lazy(() => import("./F308RenderSchedulerPanel"));
const F309CacheUpdaterPanel = lazy(() => import("./F309CacheUpdaterPanel"));
const F310TimelineBackupPanel = lazy(() => import("./F310TimelineBackupPanel"));
const F311ParticleCachePanel = lazy(() => import("./F311ParticleCachePanel"));
const F312MotionEstimationPanel = lazy(() => import("./F312MotionEstimationPanel"));
const F313InbetweeningPanel = lazy(() => import("./F313InbetweeningPanel"));
const F314HardwareAbstractionPanel = lazy(() => import("./F314HardwareAbstractionPanel"));
const F315UniversalRenderPanel = lazy(() => import("./F315UniversalRenderPanel"));
const F316IntentionTrimmerPanel = lazy(() => import("./F316IntentionTrimmerPanel"));
const F317GazeCuttingPanel = lazy(() => import("./F317GazeCuttingPanel"));
const F318GestureEditPanel = lazy(() => import("./F318GestureEditPanel"));
const F319CognitivePacingPanel = lazy(() => import("./F319CognitivePacingPanel"));
const F320EyeTrackingPanel = lazy(() => import("./F320EyeTrackingPanel"));
const F321VocalCommandsPanel = lazy(() => import("./F321VocalCommandsPanel"));
const F322ThoughtBrollPanel = lazy(() => import("./F322ThoughtBrollPanel"));
const F323CreativeExtractorPanel = lazy(() => import("./F323CreativeExtractorPanel"));
const F324MotorScrubPanel = lazy(() => import("./F324MotorScrubPanel"));
const F325HandSculptPanel = lazy(() => import("./F325HandSculptPanel"));
const F326SynapticPacingPanel = lazy(() => import("./F326SynapticPacingPanel"));
const F327FocusHeatmapPanel = lazy(() => import("./F327FocusHeatmapPanel"));
const F328BrainwaveAnalyzerPanel = lazy(() => import("./F328BrainwaveAnalyzerPanel"));
const F329ThoughtGradingPanel = lazy(() => import("./F329ThoughtGradingPanel"));
const F330PupilCutPanel = lazy(() => import("./F330PupilCutPanel"));
const F331StoryboardCutPanel = lazy(() => import("./F331StoryboardCutPanel"));
const F332HeartRatePacingPanel = lazy(() => import("./F332HeartRatePacingPanel"));
const F333StyleEraserPanel = lazy(() => import("./F333StyleEraserPanel"));
const F334NeuralMixerPanel = lazy(() => import("./F334NeuralMixerPanel"));
const F335HapticScrubPanel = lazy(() => import("./F335HapticScrubPanel"));
const F336FatigueShortenerPanel = lazy(() => import("./F336FatigueShortenerPanel"));
const F337MicroExpressionPanel = lazy(() => import("./F337MicroExpressionPanel"));
const F338ThoughtTrackingPanel = lazy(() => import("./F338ThoughtTrackingPanel"));
const F339BrollInsertionPanel = lazy(() => import("./F339BrollInsertionPanel"));
const F340SuspensePacingPanel = lazy(() => import("./F340SuspensePacingPanel"));
const F341VisualRhythmPanel = lazy(() => import("./F341VisualRhythmPanel"));
const F342CameraSelectorPanel = lazy(() => import("./F342CameraSelectorPanel"));
const F343MultiverseTimelinePanel = lazy(() => import("./F343MultiverseTimelinePanel"));
const F344BrainwaveTransitionPanel = lazy(() => import("./F344BrainwaveTransitionPanel"));
const F345GazeFocusPanel = lazy(() => import("./F345GazeFocusPanel"));
const F346SmartSearchPanel = lazy(() => import("./F346SmartSearchPanel"));
const F347FrameTrimPanel = lazy(() => import("./F347FrameTrimPanel"));
const F348PupilLightingPanel = lazy(() => import("./F348PupilLightingPanel"));
const F349NarrativeAdjusterPanel = lazy(() => import("./F349NarrativeAdjusterPanel"));
const F350ScriptTimelinePanel = lazy(() => import("./F350ScriptTimelinePanel"));
const F351HolographicColorPanel = lazy(() => import("./F351HolographicColorPanel"));
const F352CognitiveTuningPanel = lazy(() => import("./F352CognitiveTuningPanel"));
const F353GazeMarkersPanel = lazy(() => import("./F353GazeMarkersPanel"));
const F354ThoughtSfxPanel = lazy(() => import("./F354ThoughtSfxPanel"));
const F355StyleTransferPanel = lazy(() => import("./F355StyleTransferPanel"));
const F356GsrPacingPanel = lazy(() => import("./F356GsrPacingPanel"));
const F357AestheticEvaluatorPanel = lazy(() => import("./F357AestheticEvaluatorPanel"));
const F358LipsyncEditorPanel = lazy(() => import("./F358LipsyncEditorPanel"));
const F359ThreeDCompositePanel = lazy(() => import("./F359ThreeDCompositePanel"));
const F360DialogueBalancePanel = lazy(() => import("./F360DialogueBalancePanel"));
const F361GazeZoomPanel = lazy(() => import("./F361GazeZoomPanel"));
const F362ThoughtLightingPanel = lazy(() => import("./F362ThoughtLightingPanel"));
const F363AudioFaderPanel = lazy(() => import("./F363AudioFaderPanel"));
const F364EmotionValidatorPanel = lazy(() => import("./F364EmotionValidatorPanel"));
const F365ContinuityCheckerPanel = lazy(() => import("./F365ContinuityCheckerPanel"));
const F366SceneTransitionPanel = lazy(() => import("./F366SceneTransitionPanel"));
const F367ThreeDAudioPannerPanel = lazy(() => import("./F367ThreeDAudioPannerPanel"));
const F368EngagementAnalyzerPanel = lazy(() => import("./F368EngagementAnalyzerPanel"));
const F369EyeMaskingPanel = lazy(() => import("./F369EyeMaskingPanel"));
const F370MotionGfxPanel = lazy(() => import("./F370MotionGfxPanel"));
const F371DirectorIntentPanel = lazy(() => import("./F371DirectorIntentPanel"));
const F372ClimaxMatcherPanel = lazy(() => import("./F372ClimaxMatcherPanel"));
const F373IntrigueEnhancerPanel = lazy(() => import("./F373IntrigueEnhancerPanel"));
const F374ContextBrollPanel = lazy(() => import("./F374ContextBrollPanel"));
const F375InfiniteTimelinePanel = lazy(() => import("./F375InfiniteTimelinePanel"));

// ── Panel registry ───────────────────────────────────────────────────────────
export const F251_TO_F375_REGISTRY: Record<string, FeaturePanelDef> = {
  // Category V — Rendering, Compute & Memory (F251–F315)
  "f251-photonic-renderer": {
    id: "f251-photonic-renderer",
    label: "Ultra-Fast Frame Renderer",
    description: "Photonic render pipeline for sub-Planckian frame generation.",
    icon: "Film",
    category: "rendering-compute",
    panel: F251PhotonicRendererPanel,
    lazy: true,
  },
  "f252-vram-swap": {
    id: "f252-vram-swap",
    label: "Smart GPU Memory Manager",
    description: "Zero-latency VRAM neural swap and dynamic memory management.",
    icon: "Cpu",
    category: "rendering-compute",
    panel: F252VramSwapPanel,
    lazy: true,
  },
  "f253-frame-synthesizer": {
    id: "f253-frame-synthesizer",
    label: "High-Resolution Frame Creator",
    description: "Infinite-resolution spatial frame synthesis.",
    icon: "Layers",
    category: "rendering-compute",
    panel: F253FrameSynthesizerPanel,
    lazy: true,
  },
  "f254-memory-cache": {
    id: "f254-memory-cache",
    label: "Smart Memory Cache",
    description: "Non-Euclidean memory cache and instant buffer array.",
    icon: "Cache",
    category: "rendering-compute",
    panel: F254MemoryCachePanel,
    lazy: true,
  },
  "f255-neural-compressor": {
    id: "f255-neural-compressor",
    label: "Lossless Video Compressor",
    description: "Sub-frame neural compression with lossless reconstruction.",
    icon: "Compress",
    category: "rendering-compute",
    panel: F255NeuralCompressorPanel,
    lazy: true,
  },
  "f256-cluster-offloader": {
    id: "f256-cluster-offloader",
    label: "Distributed Rendering Manager",
    description: "Real-time distributed quantum cluster offload.",
    icon: "Server",
    category: "rendering-compute",
    panel: F256ClusterOffloaderPanel,
    lazy: true,
  },
  "f257-thermal-balancer": {
    id: "f257-thermal-balancer",
    label: "Smart Device Performance Manager",
    description: "Dynamic thermal-cognitive compute balancing.",
    icon: "TrendingUp",
    category: "rendering-compute",
    panel: F257ThermalBalancerPanel,
    lazy: true,
  },
  "f258-shader-decomposer": {
    id: "f258-shader-decomposer",
    label: "GPU Shader Optimizer",
    description: "Sub-atomic GPU parallel shader decomposition.",
    icon: "Code",
    category: "rendering-compute",
    panel: F258ShaderDecomposerPanel,
    lazy: true,
  },
  "f259-raw-debayer": {
    id: "f259-raw-debayer",
    label: "RAW Image Processor",
    description: "Infinite-scale raw stream de-bayering.",
    icon: "Image",
    category: "rendering-compute",
    panel: F259RawDebayerPanel,
    lazy: true,
  },
  "f260-predictive-load": {
    id: "f260-predictive-load",
    label: "Predictive Frame Loading",
    description: "Photonic cache pre-paging and predictive frame prefetch.",
    icon: "Zap",
    category: "rendering-compute",
    panel: F260PredictiveLoadPanel,
    lazy: true,
  },
  "f261-cache-deduplicator": {
    id: "f261-cache-deduplicator",
    label: "Duplicate Cache Cleaner",
    description: "Trans-dimensional latent cache deduplication.",
    icon: "RefreshCw",
    category: "rendering-compute",
    panel: F261CacheDeduplicatorPanel,
    lazy: true,
  },
  "f262-timeline-snapshot": {
    id: "f262-timeline-snapshot",
    label: "Timeline Snapshots",
    description: "Quantum-state video timeline snapshot engine.",
    icon: "History",
    category: "rendering-compute",
    panel: F262TimelineSnapshotPanel,
    lazy: true,
  },
  "f263-hardware-accel": {
    id: "f263-hardware-accel",
    label: "Hardware Acceleration Manager",
    description: "Zero-delay hardware acceleration matrix.",
    icon: "Cog",
    category: "rendering-compute",
    panel: F263HardwareAccelPanel,
    lazy: true,
  },
  "f264-motion-cache": {
    id: "f264-motion-cache",
    label: "Motion Render Cache",
    description: "Sub-perceptual motion vector render cache.",
    icon: "Move",
    category: "rendering-compute",
    panel: F264MotionCachePanel,
    lazy: true,
  },
  "f265-raytrace-optimizer": {
    id: "f265-raytrace-optimizer",
    label: "Ray-Tracing Optimizer",
    description: "Dynamic ray-tracing kernel telemetry optimizer.",
    icon: "RotateCw",
    category: "rendering-compute",
    panel: F265RaytraceOptimizerPanel,
    lazy: true,
  },
  "f266-cache-defrag": {
    id: "f266-cache-defrag",
    label: "Cache Organizer",
    description: "Real-time volumetric cache de-fragmenter.",
    icon: "LayoutGrid",
    category: "rendering-compute",
    panel: F266CacheDefragPanel,
    lazy: true,
  },
  "f267-stream-mesh": {
    id: "f267-stream-mesh",
    label: "Fast Media Streaming",
    description: "Neural disk-to-VRAM instantaneous streaming mesh.",
    icon: "Download",
    category: "rendering-compute",
    panel: F267StreamMeshPanel,
    lazy: true,
  },
  "f268-timeline-playback": {
    id: "f268-timeline-playback",
    label: "Smooth Timeline Playback",
    description: "Quantum-coherent timeline playback engine.",
    icon: "Play",
    category: "rendering-compute",
    panel: F268TimelinePlaybackPanel,
    lazy: true,
  },
  "f269-buffer-sync": {
    id: "f269-buffer-sync",
    label: "Frame Buffer Synchronizer",
    description: "Sub-Planckian frame buffer synchronization core.",
    icon: "Sync",
    category: "rendering-compute",
    panel: F269BufferSyncPanel,
    lazy: true,
  },
  "f270-render-fault": {
    id: "f270-render-fault",
    label: "Render Error Recovery",
    description: "Trans-node distributed render fault neutralizer.",
    icon: "Bug",
    category: "rendering-compute",
    panel: F270RenderFaultPanel,
    lazy: true,
  },
  "f271-tensor-compiler": {
    id: "f271-tensor-compiler",
    label: "AI Processing Compiler",
    description: "Real-time latent space tensor graph compiler.",
    icon: "Brain",
    category: "rendering-compute",
    panel: F271TensorCompilerPanel,
    lazy: true,
  },
  "f272-metadata-vault": {
    id: "f272-metadata-vault",
    label: "Media Metadata Library",
    description: "Infinite-scale metadata indexing and memory vault.",
    icon: "Database",
    category: "rendering-compute",
    panel: F272MetadataVaultPanel,
    lazy: true,
  },
  "f273-frame-reconstructor": {
    id: "f273-frame-reconstructor",
    label: "Frame Detail Reconstructor",
    description: "Sub-pixel frame reconstruction buffer.",
    icon: "ZoomIn",
    category: "rendering-compute",
    panel: F273FrameReconstructorPanel,
    lazy: true,
  },
  "f274-neural-compressor": {
    id: "f274-neural-compressor",
    label: "AI Model Memory Optimizer",
    description: "Dynamic neural weight compression kernel.",
    icon: "Layers",
    category: "rendering-compute",
    panel: F274NeuralCompressorPanel2,
    lazy: true,
  },
  "f275-multi-screen": {
    id: "f275-multi-screen",
    label: "Multi-Screen Synchronizer",
    description: "Quantum-entangled multi-display sync engine.",
    icon: "Monitor",
    category: "rendering-compute",
    panel: F275MultiScreenPanel,
    lazy: true,
  },
  "f276-hardware-health": {
    id: "f276-hardware-health",
    label: "Hardware Health Monitor",
    description: "Real-time hardware telemetry anomaly resolver.",
    icon: "Gauge",
    category: "rendering-compute",
    panel: F276HardwareHealthPanel,
  },
  "f277-raytrace-cache": {
    id: "f277-raytrace-cache",
    label: "Ray-Tracing Cache Booster",
    description: "Sub-surface ray-tracing cache accelerator.",
    icon: "Sparkles",
    category: "rendering-compute",
    panel: F277RaytraceCachePanel,
    lazy: true,
  },
  "f278-render-priority": {
    id: "f278-render-priority",
    label: "Smart Render Priority Manager",
    description: "Trans-temporal render task prioritizer.",
    icon: "Zap",
    category: "rendering-compute",
    panel: F278RenderPriorityPanel,
    lazy: true,
  },
  "f279-asset-extractor": {
    id: "f279-asset-extractor",
    label: "Instant Asset Extractor",
    description: "Neural asset de-compression and live un-archiver.",
    icon: "Download",
    category: "rendering-compute",
    panel: F279AssetExtractorPanel,
    lazy: true,
  },
  "f280-version-vault": {
    id: "f280-version-vault",
    label: "Timeline Version History",
    description: "Infinite-tier project timeline versioning vault.",
    icon: "History",
    category: "rendering-compute",
    panel: F280VersionVaultPanel,
  },
  "f281-beam-tracing": {
    id: "f281-beam-tracing",
    label: "Light Ray Tracing",
    description: "Sub-Planckian photonic beam tracing mesh.",
    icon: "Sparkles",
    category: "rendering-compute",
    panel: F281BeamTracingPanel,
    lazy: true,
  },
  "f282-cache-invalidation": {
    id: "f282-cache-invalidation",
    label: "Smart Cache Refresh",
    description: "Real-time neural cache invalidation core.",
    icon: "RefreshCw",
    category: "rendering-compute",
    panel: F282CacheInvalidationPanel,
    lazy: true,
  },
  "f283-memory-leak": {
    id: "f283-memory-leak",
    label: "Automatic Memory Leak Recovery",
    description: "Quantum memory leak self-healing pipeline.",
    icon: "ShieldCheck",
    category: "rendering-compute",
    panel: F283MemoryLeakPanel,
    lazy: true,
  },
  "f284-latency-eliminator": {
    id: "f284-latency-eliminator",
    label: "Processing Delay Reducer",
    description: "Sub-frame pipeline latency eliminator.",
    icon: "Clock",
    category: "rendering-compute",
    panel: F284LatencyEliminatorPanel,
    lazy: true,
  },
  "f285-gpu-memory-pool": {
    id: "f285-gpu-memory-pool",
    label: "GPU Memory Manager",
    description: "Dynamic GPU VRAM memory pool allocator.",
    icon: "Cpu",
    category: "rendering-compute",
    panel: F285GpuMemoryPoolPanel,
  },
  "f286-multi-stream": {
    id: "f286-multi-stream",
    label: "Multi-Stream Render Manager",
    description: "Trans-dimensional render stream multiplexer.",
    icon: "Layers",
    category: "rendering-compute",
    panel: F286MultiStreamPanel,
    lazy: true,
  },
  "f287-lightfield-cache": {
    id: "f287-lightfield-cache",
    label: "3D Lighting Cache",
    description: "Real-time volumetric lightfield render cache.",
    icon: "Sun",
    category: "rendering-compute",
    panel: F287LightfieldCachePanel,
    lazy: true,
  },
  "f288-pixel-precision": {
    id: "f288-pixel-precision",
    label: "Pixel-Precision Processor",
    description: "Sub-pixel precision compute pipeline.",
    icon: "ZoomIn",
    category: "rendering-compute",
    panel: F288PixelPrecisionPanel,
    lazy: true,
  },
  "f289-scene-graph": {
    id: "f289-scene-graph",
    label: "Scene Graph Builder",
    description: "Neural scene graph instant compiler.",
    icon: "LayoutGrid",
    category: "rendering-compute",
    panel: F289SceneGraphPanel,
    lazy: true,
  },
  "f290-undo-redo": {
    id: "f290-undo-redo",
    label: "Advanced Undo & Redo",
    description: "Infinite-state timeline undo/redo memory engine.",
    icon: "RotateCcw",
    category: "rendering-compute",
    panel: F290UndoRedoPanel,
  },
  "f291-load-balancer": {
    id: "f291-load-balancer",
    label: "Smart Processing Load Balancer",
    description: "Quantum compute load balancing array.",
    icon: "Shuffle",
    category: "rendering-compute",
    panel: F291LoadBalancerPanel,
    lazy: true,
  },
  "f292-frame-drop": {
    id: "f292-frame-drop",
    label: "Frame Drop Reducer",
    description: "Sub-perceptual frame-rate drop mitigator.",
    icon: "Drop",
    category: "rendering-compute",
    panel: F292FrameDropPanel,
    lazy: true,
  },
  "f293-shader-optimize": {
    id: "f293-shader-optimize",
    label: "Shader Compilation Optimizer",
    description: "Real-time shader compilation pipeline optimizer.",
    icon: "Code",
    category: "rendering-compute",
    panel: F293ShaderOptimizePanel,
    lazy: true,
  },
  "f294-memory-bandwidth": {
    id: "f294-memory-bandwidth",
    label: "Memory Bandwidth Manager",
    description: "Dynamic memory bandwidth throttling resolver.",
    icon: "Gauge",
    category: "rendering-compute",
    panel: F294MemoryBandwidthPanel,
    lazy: true,
  },
  "f295-precision-scrub": {
    id: "f295-precision-scrub",
    label: "Precision Timeline Scrubbing",
    description: "Sub-atomic precision timeline scrubbing engine.",
    icon: "SlidersHorizontal",
    category: "rendering-compute",
    panel: F295PrecisionScrubPanel,
  },
  "f296-render-farm": {
    id: "f296-render-farm",
    label: "Render Farm Synchronizer",
    description: "Trans-node render farm swarm synchronizer.",
    icon: "Server",
    category: "rendering-compute",
    panel: F296RenderFarmPanel,
    lazy: true,
  },
  "f297-latent-prefetch": {
    id: "f297-latent-prefetch",
    label: "Predictive Asset Loader",
    description: "Real-time latent vector cache prefetcher.",
    icon: "Zap",
    category: "rendering-compute",
    panel: F297LatentPrefetchPanel,
    lazy: true,
  },
  "f298-raymarch-accel": {
    id: "f298-raymarch-accel",
    label: "Ray-Marching Accelerator",
    description: "Sub-Planckian ray-marching acceleration mesh.",
    icon: "MoveRight",
    category: "rendering-compute",
    panel: F298RaymarchAccelPanel,
    lazy: true,
  },
  "f299-timeline-renderer": {
    id: "f299-timeline-renderer",
    label: "Fast Timeline Renderer",
    description: "Quantum-accelerated timeline rendering core.",
    icon: "Film",
    category: "rendering-compute",
    panel: F299TimelineRendererPanel,
    lazy: true,
  },
  "f300-proxy-generator": {
    id: "f300-proxy-generator",
    label: "Smart Proxy Generator",
    description: "Infinite-resolution proxy synthesizer.",
    icon: "Layers",
    category: "rendering-compute",
    panel: F300ProxyGeneratorPanel,
    lazy: true,
  },
  "f301-buffer-allocator": {
    id: "f301-buffer-allocator",
    label: "Automatic Buffer Manager",
    description: "Real-time dynamic buffer allocation kernel.",
    icon: "Box",
    category: "rendering-compute",
    panel: F301BufferAllocatorPanel,
  },
  "f302-voxel-cache": {
    id: "f302-voxel-cache",
    label: "3D Voxel Render Cache",
    description: "Sub-pixel volumetric voxel render cache.",
    icon: "Cube",
    category: "rendering-compute",
    panel: F302VoxelCachePanel,
    lazy: true,
  },
  "f303-timeline-preview": {
    id: "f303-timeline-preview",
    label: "Timeline Preview Generator",
    description: "Neural timeline segment pre-renderer.",
    icon: "Eye",
    category: "rendering-compute",
    panel: F303TimelinePreviewPanel,
    lazy: true,
  },
  "f304-compute-link": {
    id: "f304-compute-link",
    label: "Distributed Compute Connector",
    description: "Trans-dimensional compute node link core.",
    icon: "Link",
    category: "rendering-compute",
    panel: F304ComputeLinkPanel,
    lazy: true,
  },
  "f305-image-restoration": {
    id: "f305-image-restoration",
    label: "Image Detail Restoration",
    description: "Sub-Planckian image reconstruction pipeline.",
    icon: "Image",
    category: "rendering-compute",
    panel: F305ImageRestorationPanel,
    lazy: true,
  },
  "f306-gpu-telemetry": {
    id: "f306-gpu-telemetry",
    label: "GPU Performance Monitor",
    description: "Real-time GPU engine telemetry balancer.",
    icon: "Gauge",
    category: "rendering-compute",
    panel: F306GPUTelemetryPanel,
  },
  "f307-lossless-converter": {
    id: "f307-lossless-converter",
    label: "Lossless Video Converter",
    description: "Quantum-based lossless video transcoder.",
    icon: "Compress",
    category: "rendering-compute",
    panel: F307LosslessConverterPanel,
    lazy: true,
  },
  "f308-render-scheduler": {
    id: "f308-render-scheduler",
    label: "Smart Render Scheduler",
    description: "Sub-frame render task scheduler matrix.",
    icon: "Calendar",
    category: "rendering-compute",
    panel: F308RenderSchedulerPanel,
    lazy: true,
  },
  "f309-cache-updater": {
    id: "f309-cache-updater",
    label: "Automatic Cache Updater",
    description: "Neural cache invalidation and update engine.",
    icon: "RefreshCw",
    category: "rendering-compute",
    panel: F309CacheUpdaterPanel,
    lazy: true,
  },
  "f310-timeline-backup": {
    id: "f310-timeline-backup",
    label: "Automatic Timeline Backups",
    description: "Infinite-scale project timeline backup vault.",
    icon: "Archive",
    category: "rendering-compute",
    panel: F310TimelineBackupPanel,
  },
  "f311-particle-cache": {
    id: "f311-particle-cache",
    label: "Particle Effects Cache",
    description: "Real-time volumetric particle cache accelerator.",
    icon: "FlaskConical",
    category: "rendering-compute",
    panel: F311ParticleCachePanel,
    lazy: true,
  },
  "f312-motion-estimation": {
    id: "f312-motion-estimation",
    label: "Motion Estimation Engine",
    description: "Sub-pixel motion estimation compute mesh.",
    icon: "Move",
    category: "rendering-compute",
    panel: F312MotionEstimationPanel,
    lazy: true,
  },
  "f313-inbetweening": {
    id: "f313-inbetweening",
    label: "Automatic In-Between Frame Generator",
    description: "Trans-temporal frame inbetweening buffer.",
    icon: "Dice",
    category: "rendering-compute",
    panel: F313InbetweeningPanel,
    lazy: true,
  },
  "f314-hardware-abstraction": {
    id: "f314-hardware-abstraction",
    label: "Hardware Compatibility Layer",
    description: "Quantum compute hardware abstraction layer.",
    icon: "Puzzle",
    category: "rendering-compute",
    panel: F314HardwareAbstractionPanel,
    lazy: true,
  },
  "f315-universal-render": {
    id: "f315-universal-render",
    label: "Universal Rendering Engine",
    description: "Universal post-singularity render core.",
    icon: "Cog",
    category: "rendering-compute",
    panel: F315UniversalRenderPanel,
    lazy: true,
  },

  // Category VI — Neural Interface, Eye-Tracking & Intent UI (F316–F375)
  "f316-intention-trimmer": {
    id: "f316-intention-trimmer",
    label: "Smart Timeline Trimmer",
    description: "Neural mind-link intention timeline trimmer.",
    icon: "Scissors",
    category: "neural-interface",
    panel: F316IntentionTrimmerPanel,
    lazy: true,
  },
  "f317-gaze-cutting": {
    id: "f317-gaze-cutting",
    label: "Eye-Controlled Cutting",
    description: "Sub-conscious gaze-driven cut and ripple engine.",
    icon: "Eye",
    category: "neural-interface",
    panel: F317GazeCuttingPanel,
    lazy: true,
  },
  "f318-gesture-edit": {
    id: "f318-gesture-edit",
    label: "Gesture-Based Editing",
    description: "Direct neural interface gesture-to-edit synthesizer.",
    icon: "Hand",
    category: "neural-interface",
    panel: F318GestureEditPanel,
    lazy: true,
  },
  "f319-cognitive-pacing": {
    id: "f319-cognitive-pacing",
    label: "Smart Editing Pace Assistant",
    description: "Biometric cognitive load pacing adjuster.",
    icon: "Brain",
    category: "neural-interface",
    panel: F319CognitivePacingPanel,
    lazy: true,
  },
  "f320-eye-tracking": {
    id: "f320-eye-tracking",
    label: "Eye-Tracking Edit Controls",
    description: "Sub-visual eye-movement edit trigger core.",
    icon: "EyeOff",
    category: "neural-interface",
    panel: F320EyeTrackingPanel,
    lazy: true,
  },
  "f321-vocal-commands": {
    id: "f321-vocal-commands",
    label: "Voice Editing Commands",
    description: "Real-time vocal intention command parser.",
    icon: "Mic",
    category: "neural-interface",
    panel: F321VocalCommandsPanel,
    lazy: true,
  },
  "f322-thought-broll": {
    id: "f322-thought-broll",
    label: "Smart B-Roll & Effects Selector",
    description: "Thought-driven B-roll and VFX selector.",
    icon: "Sparkles",
    category: "neural-interface",
    panel: F322ThoughtBrollPanel,
    lazy: true,
  },
  "f323-creative-extractor": {
    id: "f323-creative-extractor",
    label: "Creative Idea Assistant",
    description: "Sub-conscious creative impulse extractor.",
    icon: "Lightbulb",
    category: "neural-interface",
    panel: F323CreativeExtractorPanel,
    lazy: true,
  },
  "f324-motor-scrub": {
    id: "f324-motor-scrub",
    label: "Precision Timeline Controller",
    description: "Neural motor-cortex precision scrubbing controller.",
    icon: "Move",
    category: "neural-interface",
    panel: F324MotorScrubPanel,
    lazy: true,
  },
  "f325-hand-sculpt": {
    id: "f325-hand-sculpt",
    label: "Hand-Controlled Timeline",
    description: "Spatial hologram hand-tracking timeline sculptor.",
    icon: "Hands",
    category: "neural-interface",
    panel: F325HandSculptPanel,
    lazy: true,
  },
  "f326-synaptic-pacing": {
    id: "f326-synaptic-pacing",
    label: "Smart Pacing Controller",
    description: "Direct neural synapse feedback pacing tuner.",
    icon: "Cog",
    category: "neural-interface",
    panel: F326SynapticPacingPanel,
    lazy: true,
  },
  "f327-focus-heatmap": {
    id: "f327-focus-heatmap",
    label: "Editing Focus Heatmap",
    description: "Sub-perceptual user focus heatmap generator.",
    icon: "Grid",
    category: "neural-interface",
    panel: F327FocusHeatmapPanel,
    lazy: true,
  },
  "f328-brainwave-analyzer": {
    id: "f328-brainwave-analyzer",
    label: "Creative Style Analyzer",
    description: "Real-time brainwave aesthetic resonance mapper.",
    icon: "Brain",
    category: "neural-interface",
    panel: F328BrainwaveAnalyzerPanel,
    lazy: true,
  },
  "f329-thought-grading": {
    id: "f329-thought-grading",
    label: "Smart Color Grading",
    description: "Thought-guided color grading matrix.",
    icon: "Palette",
    category: "neural-interface",
    panel: F329ThoughtGradingPanel,
    lazy: true,
  },
  "f330-pupil-cut": {
    id: "f330-pupil-cut",
    label: "Eye-Response Editing Controls",
    description: "Sub-visual pupil-dilation emotional cut trigger.",
    icon: "Eye",
    category: "neural-interface",
    panel: F330PupilCutPanel,
    lazy: true,
  },
  "f331-storyboard-cut": {
    id: "f331-storyboard-cut",
    label: "Storyboard-to-Timeline Editor",
    description: "Neural intention storyboard-to-cut engine.",
    icon: "LayoutDashboard",
    category: "neural-interface",
    panel: F331StoryboardCutPanel,
    lazy: true,
  },
  "f332-heart-rate-pacing": {
    id: "f332-heart-rate-pacing",
    label: "Rhythm-Based Pacing Assistant",
    description: "Biometric heart-rate dynamic pacing synchronizer.",
    icon: "Heart",
    category: "neural-interface",
    panel: F332HeartRatePacingPanel,
    lazy: true,
  },
  "f333-style-eraser": {
    id: "f333-style-eraser",
    label: "Unwanted Style Remover",
    description: "Sub-conscious aesthetic dislike auto-eraser.",
    icon: "Trash2",
    category: "neural-interface",
    panel: F333StyleEraserPanel,
    lazy: true,
  },
  "f334-neural-mixer": {
    id: "f334-neural-mixer",
    label: "Smart Audio Mixer",
    description: "Direct neural audio mix pitch/level modulator.",
    icon: "Volume2",
    category: "neural-interface",
    panel: F334NeuralMixerPanel,
    lazy: true,
  },
  "f335-haptic-scrub": {
    id: "f335-haptic-scrub",
    label: "Haptic Timeline Controls",
    description: "Spatial haptic force-feedback timeline scrubbing.",
    icon: "Grip",
    category: "neural-interface",
    panel: F335HapticScrubPanel,
    lazy: true,
  },
  "f336-fatigue-shortener": {
    id: "f336-fatigue-shortener",
    label: "Smart Scene Length Assistant",
    description: "Real-time cognitive fatigue scene shortener.",
    icon: "Clock",
    category: "neural-interface",
    panel: F336FatigueShortenerPanel,
    lazy: true,
  },
  "f337-micro-expression": {
    id: "f337-micro-expression",
    label: "Expression-Based Edit Assistant",
    description: "Sub-visual micro-expression edit qualifier.",
    icon: "Face",
    category: "neural-interface",
    panel: F337MicroExpressionPanel,
    lazy: true,
  },
  "f338-thought-tracking": {
    id: "f338-thought-tracking",
    label: "Smart Character Tracking",
    description: "Thought-driven character selection and tracking.",
    icon: "User",
    category: "neural-interface",
    panel: F338ThoughtTrackingPanel,
    lazy: true,
  },
  "f339-broll-insertion": {
    id: "f339-broll-insertion",
    label: "Automatic B-Roll Insertion",
    description: "Neural synaptic intent B-roll insertion mesh.",
    icon: "Layers",
    category: "neural-interface",
    panel: F339BrollInsertionPanel,
    lazy: true,
  },
  "f340-suspense-pacing": {
    id: "f340-suspense-pacing",
    label: "Suspense Pacing Assistant",
    description: "Biometric stress-level horror/thriller optimizer.",
    icon: "Zap",
    category: "neural-interface",
    panel: F340SuspensePacingPanel,
    lazy: true,
  },
  "f341-visual-rhythm": {
    id: "f341-visual-rhythm",
    label: "Visual Rhythm Matcher",
    description: "Sub-conscious visual rhythm matcher.",
    icon: "Repeat",
    category: "neural-interface",
    panel: F341VisualRhythmPanel,
    lazy: true,
  },
  "f342-camera-selector": {
    id: "f342-camera-selector",
    label: "Smart Camera Angle Selector",
    description: "Direct neural camera angle selection matrix.",
    icon: "RotateCw",
    category: "neural-interface",
    panel: F342CameraSelectorPanel,
    lazy: true,
  },
  "f343-multiverse-timeline": {
    id: "f343-multiverse-timeline",
    label: "3D Timeline Workspace",
    description: "Spatial hologram multiverse timeline manipulation.",
    icon: "LayoutGrid",
    category: "neural-interface",
    panel: F343MultiverseTimelinePanel,
    lazy: true,
  },
  "f344-brainwave-transition": {
    id: "f344-brainwave-transition",
    label: "Smart Transition Generator",
    description: "Real-time brainwave-driven transition synthesizer.",
    icon: "SwapH",
    category: "neural-interface",
    panel: F344BrainwaveTransitionPanel,
    lazy: true,
  },
  "f345-gaze-focus": {
    id: "f345-gaze-focus",
    label: "Eye-Controlled Focus",
    description: "Sub-visual eye-gaze focal blur controller.",
    icon: "Focus",
    category: "neural-interface",
    panel: F345GazeFocusPanel,
    lazy: true,
  },
  "f346-smart-search": {
    id: "f346-smart-search",
    label: "Smart Media Search",
    description: "Thought-guided asset import and search engine.",
    icon: "Search",
    category: "neural-interface",
    panel: F346SmartSearchPanel,
    lazy: true,
  },
  "f347-frame-trim": {
    id: "f347-frame-trim",
    label: "Frame-Accurate Trimming",
    description: "Neural motor-cortex frame-exact trim controller.",
    icon: "Scissors",
    category: "neural-interface",
    panel: F347FrameTrimPanel,
    lazy: true,
  },
  "f348-pupil-lighting": {
    id: "f348-pupil-lighting",
    label: "Automatic Lighting Balancer",
    description: "Biometric pupil-response lighting balancer.",
    icon: "Sun",
    category: "neural-interface",
    panel: F348PupilLightingPanel,
    lazy: true,
  },
  "f349-narrative-adjuster": {
    id: "f349-narrative-adjuster",
    label: "Story Flow Assistant",
    description: "Sub-conscious narrative flow adjuster.",
    icon: "Compass",
    category: "neural-interface",
    panel: F349NarrativeAdjusterPanel,
    lazy: true,
  },
  "f350-script-timeline": {
    id: "f350-script-timeline",
    label: "Script-to-Timeline Generator",
    description: "Direct neural script-to-timeline synthesizer.",
    icon: "Type",
    category: "neural-interface",
    panel: F350ScriptTimelinePanel,
    lazy: true,
  },
  "f351-holographic-color": {
    id: "f351-holographic-color",
    label: "3D Color Wheel",
    description: "Spatial holographic volumetric color wheel.",
    icon: "Palette",
    category: "neural-interface",
    panel: F351HolographicColorPanel,
    lazy: true,
  },
  "f352-cognitive-tuning": {
    id: "f352-cognitive-tuning",
    label: "Smart Color Tuner",
    description: "Real-time cognitive resonance color tuner.",
    icon: "SlidersHorizontal",
    category: "neural-interface",
    panel: F352CognitiveTuningPanel,
    lazy: true,
  },
  "f353-gaze-markers": {
    id: "f353-gaze-markers",
    label: "Eye-Controlled Dialogue Markers",
    description: "Sub-visual eye-gaze dialogue marker.",
    icon: "Hash",
    category: "neural-interface",
    panel: F353GazeMarkersPanel,
    lazy: true,
  },
  "f354-thought-sfx": {
    id: "f354-thought-sfx",
    label: "Smart Sound Effects Selector",
    description: "Thought-driven foley and sound FX selector.",
    icon: "Mic",
    category: "neural-interface",
    panel: F354ThoughtSfxPanel,
    lazy: true,
  },
  "f355-style-transfer": {
    id: "f355-style-transfer",
    label: "One-Click Style Transfer",
    description: "Neural synapse style-transfer trigger.",
    icon: "Sparkles",
    category: "neural-interface",
    panel: F355StyleTransferPanel,
    lazy: true,
  },
  "f356-gsr-pacing": {
    id: "f356-gsr-pacing",
    label: "Adaptive Pacing Assistant",
    description: "Biometric galvanic-skin-response pacing core.",
    icon: "Activity",
    category: "neural-interface",
    panel: F356GsrPacingPanel,
    lazy: true,
  },
  "f357-aesthetic-evaluator": {
    id: "f357-aesthetic-evaluator",
    label: "Visual Style Checker",
    description: "Sub-conscious aesthetic harmony evaluator.",
    icon: "CheckCheck",
    category: "neural-interface",
    panel: F357AestheticEvaluatorPanel,
    lazy: true,
  },
  "f358-lipsync-editor": {
    id: "f358-lipsync-editor",
    label: "Character Lip-Sync Editor",
    description: "Direct neural character lip-sync tweaker.",
    icon: "UserRound",
    category: "neural-interface",
    panel: F358LipsyncEditorPanel,
    lazy: true,
  },
  "f359-3d-composite": {
    id: "f359-3d-composite",
    label: "3D Layer Compositor",
    description: "Spatial hologram 3D layer compositing rig.",
    icon: "Layers",
    category: "neural-interface",
    panel: F359ThreeDCompositePanel,
    lazy: true,
  },
  "f360-dialogue-balance": {
    id: "f360-dialogue-balance",
    label: "Smart Dialogue Balancer",
    description: "Real-time brainwave dialogue balance array.",
    icon: "Volume2",
    category: "neural-interface",
    panel: F360DialogueBalancePanel,
    lazy: true,
  },
  "f361-gaze-zoom": {
    id: "f361-gaze-zoom",
    label: "Eye-Controlled Zoom & Pan",
    description: "Sub-visual gaze-driven zoom and pan matrix.",
    icon: "ZoomIn",
    category: "neural-interface",
    panel: F361GazeZoomPanel,
    lazy: true,
  },
  "f362-thought-lighting": {
    id: "f362-thought-lighting",
    label: "Smart Lighting Editor",
    description: "Thought-guided lighting and shadow sculptor.",
    icon: "Sun",
    category: "neural-interface",
    panel: F362ThoughtLightingPanel,
    lazy: true,
  },
  "f363-audio-fader": {
    id: "f363-audio-fader",
    label: "Audio Fader Controls",
    description: "Neural motor-cortex audio fader controller.",
    icon: "MoveVertical",
    category: "neural-interface",
    panel: F363AudioFaderPanel,
    lazy: true,
  },
  "f364-emotion-validator": {
    id: "f364-emotion-validator",
    label: "Emotional Scene Review Assistant",
    description: "Biometric emotional reaction cut validator.",
    icon: "HeartPulse",
    category: "neural-interface",
    panel: F364EmotionValidatorPanel,
    lazy: true,
  },
  "f365-continuity-checker": {
    id: "f365-continuity-checker",
    label: "Visual Continuity Checker",
    description: "Sub-conscious visual continuity enforcer.",
    icon: "Check",
    category: "neural-interface",
    panel: F365ContinuityCheckerPanel,
    lazy: true,
  },
  "f366-scene-transition": {
    id: "f366-scene-transition",
    label: "Smart Scene Transition Selector",
    description: "Direct neural scene transition selector.",
    icon: "SwapH",
    category: "neural-interface",
    panel: F366SceneTransitionPanel,
    lazy: true,
  },
  "f367-3d-audio-panner": {
    id: "f367-3d-audio-panner",
    label: "3D Audio Panner",
    description: "Spatial haptic volumetric audio panner.",
    icon: "Croissant",
    category: "neural-interface",
    panel: F367ThreeDAudioPannerPanel,
    lazy: true,
  },
  "f368-engagement-analyzer": {
    id: "f368-engagement-analyzer",
    label: "Audience Engagement Analyzer",
    description: "Real-time cognitive engagement optimizer.",
    icon: "Users",
    category: "neural-interface",
    panel: F368EngagementAnalyzerPanel,
    lazy: true,
  },
  "f369-eye-masking": {
    id: "f369-eye-masking",
    label: "Eye-Controlled Masking",
    description: "Sub-visual eye-tracking masking and keying.",
    icon: "Mask",
    category: "neural-interface",
    panel: F369EyeMaskingPanel,
    lazy: true,
  },
  "f370-motion-gfx": {
    id: "f370-motion-gfx",
    label: "Motion Graphics Generator",
    description: "Thought-driven motion graphic generator.",
    icon: "PenTool",
    category: "neural-interface",
    panel: F370MotionGfxPanel,
    lazy: true,
  },
  "f371-director-intent": {
    id: "f371-director-intent",
    label: "Director Style Assistant",
    description: "Neural synaptic director-intent emulation.",
    icon: "Film",
    category: "neural-interface",
    panel: F371DirectorIntentPanel,
    lazy: true,
  },
  "f372-climax-matcher": {
    id: "f372-climax-matcher",
    label: "Climax Pacing Assistant",
    description: "Biometric heart-rate climax matcher.",
    icon: "Star",
    category: "neural-interface",
    panel: F372ClimaxMatcherPanel,
    lazy: true,
  },
  "f373-intrigue-enhancer": {
    id: "f373-intrigue-enhancer",
    label: "Visual Interest Enhancer",
    description: "Sub-conscious visual intrigue enhancer.",
    icon: "TrendingUp",
    category: "neural-interface",
    panel: F373IntrigueEnhancerPanel,
    lazy: true,
  },
  "f374-context-broll": {
    id: "f374-context-broll",
    label: "Context-Aware B-Roll Editor",
    description: "Direct neural B-roll context weaver.",
    icon: "Link2",
    category: "neural-interface",
    panel: F374ContextBrollPanel,
    lazy: true,
  },
  "f375-infinite-timeline": {
    id: "f375-infinite-timeline",
    label: "3D Timeline Workspace Pro",
    description: "Spatial hologram infinite-timeline workspace.",
    icon: "LayoutDashboard",
    category: "neural-interface",
    panel: F375InfiniteTimelinePanel,
    lazy: true,
  },
};

// ── Lookup helpers ───────────────────────────────────────────────────────────
export function getFeaturePanelById(id: string): FeaturePanelDef | undefined {
  return F251_TO_F375_REGISTRY[id];
}

export function getAllFeaturePanels(): FeaturePanelDef[] {
  return Object.values(F251_TO_F375_REGISTRY);
}

export function getFeaturesByCategory(category: string): FeaturePanelDef[] {
  return Object.values(F251_TO_F375_REGISTRY).filter((p) => p.category === category);
}
