import re

with open('src/components/editor/feature-registry.tsx', 'r') as f:
    content = f.read()

# Get the entries string from the file
f626_entries = [
    ('f626-room-acoustics', 'F626RoomAcousticsGeneratorPanel', 'Room Acoustics Generator'),
    ('f627-deep-voice-isolation', 'F627DeepVoiceIsolationPanel', 'Deep Voice Isolation'),
    ('f628-voice-timbre-restoration', 'F628VoiceTimbreRestorationPanel', 'Voice Timbre Restoration'),
    ('f629-3d-audio-object-renderer', 'F629AudioObjectRendererPanel', '3D Audio Object Renderer'),
    ('f630-audio-distortion-remover', 'F630AudioDistortionRemoverPanel', 'Audio Distortion and Noise Remover'),
    ('f631-4d-model-generator', 'F6314DModelGeneratorPanel', '4D Model Generator'),
    ('f632-motion-capture-rig-generator', 'F632MotionCaptureRigGeneratorPanel', 'Motion Capture Rig Generator'),
    ('f633-automatic-character-rigging', 'F633AutomaticCharacterRiggingPanel', 'Automatic Character Rigging'),
    ('f634-realistic-3d-asset-generator', 'F634Realistic3DAssetGeneratorPanel', 'Realistic 3D Asset Generator'),
    ('f635-3d-asset-format-converter', 'F6353DAssetFormatConverterPanel', '3D Asset Format Converter'),
    ('f636-hair-fur-cloth-importer', 'F636HairFurClothImporterPanel', 'Hair, Fur and Cloth Importer'),
    ('f637-sprite-texture-upscaler', 'F637SpriteTextureUpscalerPanel', 'Sprite and Texture Upscaler'),
    ('f638-creature-character-generator', 'F638CreatureCharacterGeneratorPanel', 'Creature and Character Generator'),
    ('f639-environment-terrain-generator', 'F639EnvironmentTerrainGeneratorPanel', 'Environment and Terrain Generator'),
    ('f640-animation-style-transfer', 'F640AnimationStyleTransferPanel', 'Animation Style Transfer'),
    ('f641-3d-volumetric-stream-manager', 'F6413DVolumetricStreamManagerPanel', '3D Volumetric Stream Manager'),
    ('f642-3d-lighting-material-importer', 'F6423DLightingMaterialImporterPanel', '3D Lighting and Material Importer'),
    ('f643-facial-rigging-performance-mapping', 'F643FacialRiggingPerformanceMappingPanel', 'Facial Rigging and Performance Mapping'),
    ('f644-texture-lighting-separation', 'F644TextureLightingSeparationPanel', 'Texture and Lighting Separation'),
    ('f645-2d-to-3d-depth-converter', 'F6452DTo3DDepthConverterPanel', '2D-to-3D Depth Converter'),
    ('f646-building-architecture-generator', 'F646BuildingArchitectureGeneratorPanel', 'Building and Architecture Generator'),
    ('f647-destruction-physics-importer', 'F647DestructionPhysicsImporterPanel', 'Destruction Physics Importer'),
    ('f648-motion-style-movement-corrector', 'F648MotionStyleMovementCorrectorPanel', 'Motion Style and Movement Corrector'),
    ('f649-plants-ecosystem-generator', 'F649PlantsEcosystemGeneratorPanel', 'Plants and Ecosystem Generator'),
    ('f650-camera-rig-motion-importer', 'F650CameraRigMotionImporterPanel', 'Camera Rig and Motion Importer'),
    ('f651-automatic-texture-upscaler', 'F651AutomaticTextureUpscalerPanel', 'Automatic Texture Upscaler'),
    ('f652-3d-scene-format-converter', 'F6523DSceneFormatConverterPanel', '3D Scene Format Converter'),
    ('f653-weather-atmosphere-generator', 'F653WeatherAtmosphereGeneratorPanel', 'Weather and Atmosphere Generator'),
    ('f654-character-animation-morphing', 'F654CharacterAnimationMorphingPanel', 'Character Animation Morphing'),
    ('f655-muscle-soft-body-simulation', 'F655MuscleSoftBodySimulationPanel', 'Muscle and Soft-Body Simulation'),
    ('f656-vehicle-hard-surface-generator', 'F656VehicleHardSurfaceGeneratorPanel', 'Vehicle and Hard-Surface Generator'),
    ('f657-3d-model-performance-optimizer', 'F6573DModelPerformanceOptimizerPanel', '3D Model Performance Optimizer'),
    ('f658-automatic-shader-converter', 'F658AutomaticShaderConverterPanel', 'Automatic Shader Converter'),
    ('f659-multi-asset-lighting-shadows', 'F659MultiAssetLightingShadowsPanel', 'Multi-Asset Lighting and Shadows'),
    ('f660-crowd-animation-generator', 'F660CrowdAnimationGeneratorPanel', 'Crowd Animation Generator'),
    ('f661-physics-motion-blender', 'F661PhysicsMotionBlenderPanel', 'Physics-Based Motion Blender'),
    ('f662-3d-motion-blur-generator', 'F6623DMotionBlurGeneratorPanel', '3D Motion Blur Generator'),
    ('f663-space-galaxy-generator', 'F663SpaceGalaxyGeneratorPanel', 'Space and Galaxy Generator'),
    ('f664-3d-scene-synchronizer', 'F6643DSceneSynchronizerPanel', '3D Scene Synchronizer'),
    ('f665-3d-model-edge-smoother', 'F6653DModelEdgeSmootherPanel', '3D Model Edge Smoother'),
    ('f666-shader-network-converter', 'F666ShaderNetworkConverterPanel', 'Shader Network Converter'),
    ('f667-ocean-water-generator', 'F667OceanWaterGeneratorPanel', 'Ocean and Water Generator'),
    ('f668-creature-movement-animator', 'F668CreatureMovementAnimatorPanel', 'Creature Movement Animator'),
    ('f669-automatic-keyframe-smoothing', 'F669AutomaticKeyframeSmoothingPanel', 'Automatic Keyframe Smoothing'),
    ('f670-props-set-generator', 'F670PropsSetGeneratorPanel', 'Props and Set Generator'),
    ('f671-pbr-texture-map-extractor', 'F671PBRTextureMapExtractorPanel', 'PBR Texture Map Extractor'),
    ('f672-3d-light-dispersion-effects', 'F6723DLightDispersionEffectsPanel', '3D Light Dispersion Effects'),
    ('f673-2d-animation-to-3d-converter', 'F6732DAnimationTo3DConverterPanel', '2D Animation to 3D Converter'),
    ('f674-city-urban-environment-generator', 'F674CityUrbanEnvironmentGeneratorPanel', 'City and Urban Environment Generator'),
    ('f675-rigged-model-motion-interpolation', 'F675RiggedModelMotionInterpolationPanel', 'Rigged Model Motion Interpolation'),
    ('f676-cloth-collision-friction-simulation', 'F676ClothCollisionFrictionSimulationPanel', 'Cloth Collision and Friction Simulation'),
    ('f677-3d-fire-smoke-generator', 'F6773DFireSmokeGeneratorPanel', '3D Fire and Smoke Generator'),
    ('f678-automatic-rig-motion-matching', 'F678AutomaticRigMotionMatchingPanel', 'Automatic Rig and Motion Matching'),
    ('f679-high-detail-model-preserver', 'F679HighDetailModelPreserverPanel', 'High-Detail Model Preserver'),
    ('f680-material-graph-generator', 'F680MaterialGraphGeneratorPanel', 'Material Graph Generator'),
    ('f681-sci-fi-asset-generator', 'F681SciFiAssetGeneratorPanel', 'Sci-Fi Asset Generator'),
    ('f682-camera-matched-3d-renderer', 'F682CameraMatched3DRendererPanel', 'Camera-Matched 3D Renderer'),
    ('f683-character-motion-predictor', 'F683CharacterMotionPredictorPanel', 'Character Motion Predictor'),
    ('f684-real-time-3d-asset-integration', 'F684RealTime3DAssetIntegrationPanel', 'Real-Time 3D Asset Integration'),
    ('f685-vz-animation-project-importer', 'F685VZAnimationProjectImporterPanel', 'VZ Animation Project Importer'),
    ('f686-4d-volumetric-asset-generator', 'F6864DVolumetricAssetGeneratorPanel', '4D Volumetric Asset Generator'),
    ('f687-automatic-skeleton-binding', 'F687AutomaticSkeletonBindingPanel', 'Automatic Skeleton Binding'),
    ('f688-motion-capture-rig-integration', 'F688MotionCaptureRigIntegrationPanel', 'Motion Capture Rig Integration'),
    ('f689-3d-asset-texture-generator', 'F6893DAssetTextureGeneratorPanel', '3D Asset and Texture Generator'),
    ('f690-3d-asset-graph-converter', 'F6903DAssetGraphConverterPanel', '3D Asset Graph Converter'),
    ('f691-universal-timeline', 'F691UniversalTimelinePanel', 'Universal Timeline'),
    ('f692-frame-rate-resolution-enhancer', 'F692FrameRateResolutionEnhancerPanel', 'Frame Rate and Resolution Enhancer'),
    ('f693-advanced-project-renderer', 'F693AdvancedProjectRendererPanel', 'Advanced Project Renderer'),
    ('f694-ai-director-assistant', 'F694AIDirectorAssistantPanel', 'AI Director Assistant'),
    ('f695-distributed-processing-manager', 'F695DistributedProcessingManagerPanel', 'Distributed Processing Manager'),
    ('f696-advanced-lightfield-processor', 'F696AdvancedLightfieldProcessorPanel', 'Advanced Lightfield Processor'),
    ('f697-story-continuity-harmonizer', 'F697StoryContinuityHarmonizerPanel', 'Story Continuity Harmonizer'),
    ('f698-advanced-story-consistency-checker', 'F698AdvancedStoryConsistencyCheckerPanel', 'Advanced Story Consistency Checker'),
    ('f699-character-profile-style-library', 'F699CharacterProfileStyleLibraryPanel', 'Character Profile and Style Library'),
    ('f700-advanced-scene-transformation-editor', 'F700AdvancedSceneTransformationEditorPanel', 'Advanced Scene Transformation Editor'),
    ('f701-ai-broll-finder-editor', 'F701AIBRollFinderEditorPanel', 'AI B-Roll Finder and Editor'),
    ('f702-advanced-lipsync-audio-alignment', 'F702AdvancedLipSyncAudioAlignmentPanel', 'Advanced Lip-Sync and Audio Alignment'),
    ('f703-character-interaction-analyzer', 'F703CharacterInteractionAnalyzerPanel', 'Character Interaction Analyzer'),
    ('f704-advanced-multi-track-timeline', 'F704AdvancedMultiTrackTimelinePanel', 'Advanced Multi-Track Timeline'),
    ('f705-script-scene-consistency-fixer', 'F705ScriptSceneConsistencyFixerPanel', 'Script and Scene Consistency Fixer'),
    ('f706-advanced-rhythm-pacing-editor', 'F706AdvancedRhythmPacingEditorPanel', 'Advanced Rhythm and Pacing Editor'),
    ('f707-cinematic-theme-editor', 'F707CinematicThemeEditorPanel', 'Cinematic Theme Editor'),
    ('f708-story-climax-analyzer', 'F708StoryClimaxAnalyzerPanel', 'Story Climax Analyzer'),
    ('f709-cinematic-style-fusion', 'F709CinematicStyleFusionPanel', 'Cinematic Style Fusion'),
    ('f710-performance-style-combiner', 'F710PerformanceStyleCombinerPanel', 'Performance Style Combiner'),
    ('f711-jump-cut-smoother', 'F711JumpCutSmootherPanel', 'Jump-Cut Smoother'),
    ('f712-dialogue-camera-positioning', 'F712DialogueCameraPositioningPanel', 'Dialogue and Camera Positioning'),
    ('f713-emotion-suspense-controller', 'F713EmotionSuspenseControllerPanel', 'Emotion and Suspense Controller'),
    ('f714-context-aware-broll-inserter', 'F714ContextAwareBRollInserterPanel', 'Context-Aware B-Roll Inserter'),
    ('f715-camera-transition-tracker', 'F715CameraTransitionTrackerPanel', 'Camera Transition Tracker'),
    ('f716-smart-aspect-ratio-editor', 'F716SmartAspectRatioEditorPanel', 'Smart Aspect Ratio Editor'),
    ('f717-scene-tension-enhancer', 'F717SceneTensionEnhancerPanel', 'Scene Tension Enhancer'),
    ('f718-character-eye-gaze-alignment', 'F718CharacterEyeGazeAlignmentPanel', 'Character Eye-Gaze Alignment'),
    ('f719-story-loop-continuity-fixer', 'F719StoryLoopContinuityFixerPanel', 'Story Loop and Continuity Fixer'),
    ('f720-genre-style-changer', 'F720GenreStyleChangerPanel', 'Genre Style Changer'),
    ('f721-story-arc-audio-synchronizer', 'F721StoryArcAudioSynchronizerPanel', 'Story Arc and Audio Synchronizer'),
    ('f722-character-relationship-analyzer', 'F722CharacterRelationshipAnalyzerPanel', 'Character Relationship Analyzer'),
    ('f723-foreshadowing-echo-generator', 'F723ForeshadowingEchoGeneratorPanel', 'Foreshadowing and Echo Generator'),
    ('f724-scene-continuity-checker', 'F724SceneContinuityCheckerPanel', 'Scene Continuity Checker'),
    ('f725-advanced-scene-stitcher', 'F725AdvancedSceneStitcherPanel', 'Advanced Scene Stitcher'),
    ('f726-suspense-timing-controller', 'F726SuspenseTimingControllerPanel', 'Suspense Timing Controller'),
    ('f727-visual-lead-in-predictor', 'F727VisualLeadInPredictorPanel', 'Visual Lead-In Predictor'),
    ('f728-multi-camera-scene-generator', 'F728MultiCameraSceneGeneratorPanel', 'Multi-Camera Scene Generator'),
    ('f729-story-beat-scene-editor', 'F729StoryBeatSceneEditorPanel', 'Story Beat and Scene Editor'),
    ('f730-live-performance-preview', 'F730LivePerformancePreviewPanel', 'Live Performance Preview'),
    ('f731-visual-style-analyzer', 'F731VisualStyleAnalyzerPanel', 'Visual Style Analyzer'),
    ('f732-automatic-lighting-continuity-fixer', 'F732AutomaticLightingContinuityFixerPanel', 'Automatic Lighting Continuity Fixer'),
    ('f733-plot-twist-generator', 'F733PlotTwistGeneratorPanel', 'Plot Twist Generator'),
    ('f734-advanced-scene-transition-generator', 'F734AdvancedSceneTransitionGeneratorPanel', 'Advanced Scene Transition Generator'),
    ('f735-multi-view-camera-tracking', 'F735MultiViewCameraTrackingPanel', 'Multi-View Camera Tracking'),
    ('f736-camera-movement-matcher', 'F736CameraMovementMatcherPanel', 'Camera Movement Matcher'),
    ('f737-smart-scene-pacing-optimizer', 'F737SmartScenePacingOptimizerPanel', 'Smart Scene Pacing Optimizer'),
    ('f738-genre-consistency-checker', 'F738GenreConsistencyCheckerPanel', 'Genre Consistency Checker'),
    ('f739-context-aware-asset-generator', 'F739ContextAwareAssetGeneratorPanel', 'Context-Aware Asset Generator'),
    ('f740-precision-pause-rhythm-editor', 'F740PrecisionPauseRhythmEditorPanel', 'Precision Pause and Rhythm Editor'),
    ('f741-smooth-motion-interpolation', 'F741SmoothMotionInterpolationPanel', 'Smooth Motion Interpolation'),
    ('f742-camera-re-angle-pan-editor', 'F742CameraReAnglePanEditorPanel', 'Camera Re-Angle and Pan Editor'),
    ('f743-automatic-story-summarizer', 'F743AutomaticStorySummarizerPanel', 'Automatic Story Summarizer'),
    ('f744-climax-subtext-synchronizer', 'F744ClimaxSubtextSynchronizerPanel', 'Climax and Subtext Synchronizer'),
    ('f745-action-moment-detector', 'F745ActionMomentDetectorPanel', 'Action Moment Detector'),
    ('f746-visual-metaphor-generator', 'F746VisualMetaphorGeneratorPanel', 'Visual Metaphor Generator'),
    ('f747-complete-media-synthesis-engine', 'F747CompleteMediaSynthesisEnginePanel', 'Complete Media Synthesis Engine'),
    ('f748-universal-video-editing-workflow', 'F748UniversalVideoEditingWorkflowPanel', 'Universal Video Editing Workflow'),
    ('f749-automated-cinema-production-assistant', 'F749AutomatedCinemaProductionAssistantPanel', 'Automated Cinema Production Assistant'),
    ('f750-vz-editing-master-control-engine', 'F750VZEditingMasterControlEnginePanel', 'VZ Editing Master Control Engine'),
]

entries_lines = []
for key, panel, title in f626_entries:
    if key.startswith('f626') or key.startswith('f627') or key.startswith('f628') or key.startswith('f629') or key.startswith('f630'):
        category = 'quantum-bio-acoustic'
    elif key.startswith('f691') or key.startswith('f692') or key.startswith('f693') or key.startswith('f694') or key.startswith('f695') or key.startswith('f696') or key.startswith('f697') or key.startswith('f698') or key.startswith('f699') or key.startswith('f700') or key.startswith('f701') or key.startswith('f702') or key.startswith('f703') or key.startswith('f704') or key.startswith('f705') or key.startswith('f706') or key.startswith('f707') or key.startswith('f708') or key.startswith('f709') or key.startswith('f710') or key.startswith('f711') or key.startswith('f712') or key.startswith('f713') or key.startswith('f714') or key.startswith('f715') or key.startswith('f716') or key.startswith('f717') or key.startswith('f718') or key.startswith('f719') or key.startswith('f720') or key.startswith('f721') or key.startswith('f722') or key.startswith('f723') or key.startswith('f724') or key.startswith('f725') or key.startswith('f726') or key.startswith('f727') or key.startswith('f728') or key.startswith('f729') or key.startswith('f730') or key.startswith('f731') or key.startswith('f732') or key.startswith('f733') or key.startswith('f734') or key.startswith('f735') or key.startswith('f736') or key.startswith('f737') or key.startswith('f738') or key.startswith('f739') or key.startswith('f740') or key.startswith('f741') or key.startswith('f742') or key.startswith('f743') or key.startswith('f744') or key.startswith('f745') or key.startswith('f746') or key.startswith('f747') or key.startswith('f748') or key.startswith('f749') or key.startswith('f750'):
        category = 'master-singularity'
    else:
        category = '4d-volumetric'
    
    line = '  "' + key + '": { title: "' + title + '", subtitle: "' + title + '", component: <' + panel + ' onClose={() => {}} />, entitlement: "premium_plus", category: "' + category + '" },'
    entries_lines.append(line)

entries_str = '\n'.join(entries_lines)

# The tierOrder object is broken - need to fix that too
# Find the broken tierOrder
tier_order_broken = content.find('tierOrder = { free: 0, premium: 1, premium_plus: 2 ')

if tier_order_broken != -1:
    # Find the next } and ;
    # The broken line is: tierOrder = { free: 0, premium: 1, premium_plus: 2 
    # We need to fix it by adding the closing } and ;
    
    # Find the position right after 'premium_plus: 2 '
    semicolon_pos = content.find(';\n  const isPanelLocked', tier_order_broken)
    if semicolon_pos != -1:
        # Fix the broken tierOrder
        content = content[:tier_order_broken] + 'tierOrder = { free: 0, premium: 1, premium_plus: 2 };' + content[semicolon_pos + 1:]
    
    # Now fix the PANEL_REGISTRY placement
    # The tierOrder is broken at position X, so the entries are inserted after the closing brace of batch4
    # Find the last '};' after the tierOrder fix
    last_brace_pos = content.find('};', tier_order_broken)
    
    # We need to insert entries before the anime-studio entry
    anime_pos = content.find('"anime-studio"')
    if anime_pos != -1:
        anime_brace_pos = content.find('};', anime_pos)
        new_content = content[:anime_brace_pos] + '\n' + entries_str + '\n};\n' + content[anime_brace_pos + 2:]
        
        with open('src/components/editor/feature-registry.tsx', 'w') as f:
            f.write(new_content)
        
        print('Fixed tierOrder and inserted 125 entries')
        print('New entitlement count: ' + str(new_content.count('entitlement:')))
    else:
        print('Could not find anime-studio entry')
else:
    print('tierOrder not found')
