#!/usr/bin/env python3
"""Update feature-registry.tsx with Batch 3 lazy imports and PANEL_REGISTRY entries."""

import os

# Read the registry file
with open('src/components/editor/feature-registry.tsx', 'r') as f:
    content = f.read()

# Define the import block for Batch 3 lazy imports
import_block = '''
// ── Batch 3: Trans-Ontological Synthesis & Quantum Bio-Acoustic Engines ──
import { lazy } from 'react';

// Category IX — Trans-Ontological Reality Synthesis & Spacetime Sculpting
const F501AdvancedFrameGeneratorPanel = lazy(() => import('./F501_Advanced_Frame_GeneratorPanel'));
const F502SceneAndSpaceBuilderPanel = lazy(() => import('./F502_3D_Scene_and_Space_BuilderPanel'));
const F503StoryContinuityProtectorPanel = lazy(() => import('./F503_Story_Continuity_ProtectorPanel'));
const F504AdvancedCameraMovementEditorPanel = lazy(() => import('./F504_Advanced_Camera_Movement_EditorPanel'));
const F505MultiVersionCutMergerPanel = lazy(() => import('./F505_Multi-Version_Cut_MergerPanel'));
const F506MaterialAndTextureGeneratorPanel = lazy(() => import('./F506_Material_and_Texture_GeneratorPanel'));
const F507LightfieldReconstructionPanel = lazy(() => import('./F507_Lightfield_ReconstructionPanel'));
const F508DirectorStyleAssistantPanel = lazy(() => import('./F508_Director_Style_AssistantPanel'));
const F509StoryStructureOptimizerPanel = lazy(() => import('./F509_Story_Structure_OptimizerPanel'));
const F510HistoricalFootageRestorerPanel = lazy(() => import('./F510_Historical_Footage_RestorerPanel'));
const F5113DLightMeshGeneratorPanel = lazy(() => import('./F511_3D_Light_Mesh_GeneratorPanel'));
const F512CharacterPersonalityStyleMapperPanel = lazy(() => import('./F512_Character_Personality_and_Style_MapperPanel'));
const F513StoryLogicConflictFixerPanel = lazy(() => import('./F513_Story_Logic_Conflict_FixerPanel'));
const F514AdvancedMotionBlurSpeedEditorPanel = lazy(() => import('./F514_Advanced_Motion_Blur_and_Speed_EditorPanel'));
const F515SmartBrollFinderPanel = lazy(() => import('./F515_Smart_B-Roll_FinderPanel'));
const F516PrecisionLipSyncCorrectorPanel = lazy(() => import('./F516_Precision_Lip-Sync_CorrectorPanel'));
const F517CharacterRelationshipAnalyzerPanel = lazy(() => import('./F517_Character_Relationship_AnalyzerPanel'));
const F518AdvancedTimelineSceneEditorPanel = lazy(() => import('./F518_Advanced_Timeline_and_Scene_EditorPanel'));
const F519ScriptVideoConsistencyFixerPanel = lazy(() => import('./F519_Script_and_Video_Consistency_FixerPanel'));
const F520PrecisionRhythmEditorPanel = lazy(() => import('./F520_Precision_Rhythm_EditorPanel'));
const F521CinematicThemeMotifEditorPanel = lazy(() => import('./F521_Cinematic_Theme_and_Motif_EditorPanel'));
const F522ClimaxQualityAnalyzerPanel = lazy(() => import('./F522_Climax_Quality_AnalyzerPanel'));
const F523CinematicStyleFusionPanel = lazy(() => import('./F523_Cinematic_Style_FusionPanel'));
const F524PerformanceActorStyleCombinerPanel = lazy(() => import('./F524_Performance_and_Actor_Style_CombinerPanel'));
const F525JumpCutSmootherPanel = lazy(() => import('./F525_Jump-Cut_SmootherPanel'));
const F526DialoguePositioningAssistantPanel = lazy(() => import('./F526_Dialogue_Positioning_AssistantPanel'));
const F527EmotionSuspenseEditorPanel = lazy(() => import('./F527_Emotion_and_Suspense_EditorPanel'));
const F528ContextAwareBrollInserterPanel = lazy(() => import('./F528_Context-Aware_B-Roll_InserterPanel'));
const F529CameraTransitionTrackerPanel = lazy(() => import('./F529_Camera_Transition_TrackerPanel'));
const F530SmartAspectRatioConverterPanel = lazy(() => import('./F530_Smart_Aspect_Ratio_ConverterPanel'));
const F531SceneTensionBuilderPanel = lazy(() => import('./F531_Scene_Tension_BuilderPanel'));
const F532CharacterEyeGazeAlignmentPanel = lazy(() => import('./F532_Character_Eye-Gaze_AlignmentPanel'));
const F533StoryLoopFixerPanel = lazy(() => import('./F533_Story_Loop_FixerPanel'));
const F534OneClickGenreStyleChangerPanel = lazy(() => import('./F534_One-Click_Genre_Style_ChangerPanel'));
const F535StoryArcAudioSyncAnalyzerPanel = lazy(() => import('./F535_Story_Arc_and_Audio_Sync_AnalyzerPanel'));
const F536CharacterInteractionAnalyzerPanel = lazy(() => import('./F536_Character_Interaction_AnalyzerPanel'));
const F537ForeshadowingEchoEffectsPanel = lazy(() => import('./F537_Foreshadowing_and_Echo_EffectsPanel'));
const F538AdvancedSceneContinuityCheckerPanel = lazy(() => import('./F538_Advanced_Scene_Continuity_CheckerPanel'));
const F539AdvancedSceneStitcherPanel = lazy(() => import('./F539_Advanced_Scene_StitcherPanel'));
const F540SuspenseTimingControllerPanel = lazy(() => import('./F540_Suspense_Timing_ControllerPanel'));
const F541SmartVisualLeadInPanel = lazy(() => import('./F541_Smart_Visual_Lead-InPanel'));
const F542MultiCameraSceneGeneratorPanel = lazy(() => import('./F542_Multi-Camera_Scene_GeneratorPanel'));
const F543StoryBeatSceneEditorPanel = lazy(() => import('./F543_Story_Beat_and_Scene_EditorPanel'));
const F544LivePerformancePreviewPanel = lazy(() => import('./F544_Live_Performance_PreviewPanel'));
const F545VisualStyleQualityAnalyzerPanel = lazy(() => import('./F545_Visual_Style_Quality_AnalyzerPanel'));
const F546AutomaticLightingContinuityFixerPanel = lazy(() => import('./F546_Automatic_Lighting_Continuity_FixerPanel'));
const F547PlotTwistGeneratorPanel = lazy(() => import('./F547_Plot_Twist_GeneratorPanel'));
const F548AdvancedSceneTransitionGeneratorPanel = lazy(() => import('./F548_Advanced_Scene_Transition_GeneratorPanel'));
const F549MultiViewCameraTrackingPanel = lazy(() => import('./F549_Multi-View_Camera_TrackingPanel'));
const F550CameraMovementStoryMatcherPanel = lazy(() => import('./F550_Camera_Movement_Story_MatcherPanel'));
const F551SmartScenePacingOptimizerPanel = lazy(() => import('./F551_Smart_Scene_Pacing_OptimizerPanel'));
const F552GenreConsistencyCheckerPanel = lazy(() => import('./F552_Genre_Consistency_CheckerPanel'));
const F553ContextAwareAssetGeneratorPanel = lazy(() => import('./F553_Context-Aware_Asset_GeneratorPanel'));
const F554PrecisionPauseRhythmEditorPanel = lazy(() => import('./F554_Precision_Pause_and_Rhythm_EditorPanel'));
const F555SmoothMotionInterpolationPanel = lazy(() => import('./F555_Smooth_Motion_InterpolationPanel'));
const F556CameraReAnglePanEditorPanel = lazy(() => import('./F556_Camera_Re-Angle_and_Pan_EditorPanel'));
const F557AutomaticStorySummarizerPanel = lazy(() => import('./F557_Automatic_Story_SummarizerPanel'));
const F558ClimaxSubtextSynchronizerPanel = lazy(() => import('./F558_Climax_and_Subtext_SynchronizerPanel'));
const F559ActionMomentDetectorPanel = lazy(() => import('./F559_Action_Moment_DetectorPanel'));
const F560VisualMetaphorGeneratorPanel = lazy(() => import('./F560_Visual_Metaphor_GeneratorPanel'));
const F561Advanced3DLightRendererPanel = lazy(() => import('./F561_Advanced_3D_Light_RendererPanel'));
const F562AdvancedRayTracingPanel = lazy(() => import('./F562_Advanced_Ray_TracingPanel'));
const F563MaterialAndSurfaceAnalyzerPanel = lazy(() => import('./F563_Material_and_Surface_AnalyzerPanel'));
const F5643DSceneReconstructionPanel = lazy(() => import('./F564_3D_Scene_ReconstructionPanel'));
const F565AdvancedColorGradingEnginePanel = lazy(() => import('./F565_Advanced_Color_Grading_EnginePanel'));
const F566AudioDetailRestorationPanel = lazy(() => import('./F566_Audio_Detail_RestorationPanel'));
const F567VoiceToneFormantEditorPanel = lazy(() => import('./F567_Voice_Tone_and_Formant_EditorPanel'));
const F5683DSurroundSoundRendererPanel = lazy(() => import('./F568_3D_Surround_Sound_RendererPanel'));
const F569AudioIsolationBleedRemovalPanel = lazy(() => import('./F569_Audio_Isolation_and_Bleed_RemovalPanel'));
const F570SoundResonanceEnhancerPanel = lazy(() => import('./F570_Sound_Resonance_EnhancerPanel'));
const F571VocalHarmonicEnhancerPanel = lazy(() => import('./F571_Vocal_Harmonic_EnhancerPanel'));
const F572RoomSoundEnvironmentEditorPanel = lazy(() => import('./F572_Room_Sound_Environment_EditorPanel'));
const F573VoiceEmotionRhythmEditorPanel = lazy(() => import('./F573_Voice_Emotion_and_Rhythm_EditorPanel'));
const F574EchoReverbRemoverPanel = lazy(() => import('./F574_Echo_and_Reverb_RemoverPanel'));
const F575BassEnhancerPanel = lazy(() => import('./F575_Bass_EnhancerPanel'));
const F576BreathSibilanceEditorPanel = lazy(() => import('./F576_Breath_and_Sibilance_EditorPanel'));
const F577MusicVideoBeatSyncPanel = lazy(() => import('./F577_Music-to-Video_Beat_SyncPanel'));
const F578SpatialAudioFormatConverterPanel = lazy(() => import('./F578_Spatial_Audio_Format_ConverterPanel'));
const F579AudioGlitchRepairPanel = lazy(() => import('./F579_Audio_Glitch_RepairPanel'));
const F580PitchVoiceToneChangerPanel = lazy(() => import('./F580_Pitch_and_Voice_Tone_ChangerPanel'));
const F581HeadTracked3DAudioSimulatorPanel = lazy(() => import('./F581_Head-Tracked_3D_Audio_SimulatorPanel'));
const F582DialogueClarityEnhancerPanel = lazy(() => import('./F582_Dialogue_Clarity_EnhancerPanel'));
const F583RoomReflectionControllerPanel = lazy(() => import('./F583_Room_Reflection_ControllerPanel'));
const F584DeepBassGeneratorPanel = lazy(() => import('./F584_Deep_Bass_GeneratorPanel'));
const F585AutomaticFoleySoundMatcherPanel = lazy(() => import('./F585_Automatic_Foley_Sound_MatcherPanel'));
const F586AudioVisualSyncFixerPanel = lazy(() => import('./F586_Audio_and_Visual_Sync_FixerPanel'));
const F587RoomToneGeneratorPanel = lazy(() => import('./F587_Room_Tone_GeneratorPanel'));
const F588ConsentedVoiceRecreation_ToolPanel = lazy(() => import('./F588_Consented_Voice_Recreation_ToolPanel'));
const F589MultibandSibilanceRemoverPanel = lazy(() => import('./F589_Multiband_Sibilance_RemoverPanel'));
const F590CinematicImpactSound_GeneratorPanel = lazy(() => import('./F590_Cinematic_Impact_Sound_GeneratorPanel'));
const F5913DSoundPositionEditorPanel = lazy(() => import('./F591_3D_Sound_Position_EditorPanel'));
const F592AudioBleedRemoverPanel = lazy(() => import('./F592_Audio_Bleed_RemoverPanel'));
const F593DialogueRhythmEditorPanel = lazy(() => import('./F593_Dialogue_Rhythm_EditorPanel'));
const F594SurfaceSoundMaterial_EditorPanel = lazy(() => import('./F594_Surface_Sound_Material_EditorPanel'));
const F595AudioLoudnessEnhancerPanel = lazy(() => import('./F595_Audio_Loudness_EnhancerPanel'));
const F596MusicStem_SeparatorPanel = lazy(() => import('./F596_Music_Stem_SeparatorPanel'));
const F597Room_Sound_TransferPanel = lazy(() => import('./F597_Room_Sound_TransferPanel'));
const F598Automatic_Dialogue_LevelingPanel = lazy(() => import('./F598_Automatic_Dialogue_LevelingPanel'));
const F599Precision_Audio_Transient_EditorPanel = lazy(() => import('./F599_Precision_Audio_Transient_EditorPanel'));
const F600Vocal_Plosive_RemoverPanel = lazy(() => import('./F600_Vocal_Plosive_RemoverPanel'));
const F601Automatic_3D_Audio_AlignmentPanel = lazy(() => import('./F601_Automatic_3D_Audio_AlignmentPanel'));
const F602Doppler_Sound_Effect_EditorPanel = lazy(() => import('./F602_Doppler_Sound_Effect_EditorPanel'));
const F603Voice_Intonation_CorrectorPanel = lazy(() => import('./F603_Voice_Intonation_CorrectorPanel'));
const F604Audio_Harmonic_Distortion_RemoverPanel = lazy(() => import('./F604_Audio_Harmonic_Distortion_RemoverPanel'));
const F605Multi_Channel_Phase_RepairPanel = lazy(() => import('./F605_Multi-Channel_Phase_RepairPanel'));
const F606_AI_Sound_Effects_SearchPanel = lazy(() => import('./F606_AI_Sound_Effects_SearchPanel'));
const F6073D_Audio_Distance_ControllerPanel = lazy(() => import('./F607_3D_Audio_Distance_ControllerPanel'));
const F608Smooth_Voice_DynamicsPanel = lazy(() => import('./F608_Smooth_Voice_DynamicsPanel'));
const F609Audio_Driven_Motion_SyncPanel = lazy(() => import('./F609_Audio-Driven_Motion_SyncPanel'));
const F610Fine_Audio_Detail_EnhancerPanel = lazy(() => import('./F610_Fine_Audio_Detail_EnhancerPanel'));
const F611Professional_Spatial_Audio_MixerPanel = lazy(() => import('./F611_Professional_Spatial_Audio_MixerPanel'));
const F612Professional_Audio_RestorationPanel = lazy(() => import('./F612_Professional_Audio_RestorationPanel'));
const F6133D_Soundfield_RepositionerPanel = lazy(() => import('./F613_3D_Soundfield_RepositionerPanel'));
const F614Multi_Source_Reverb_RemoverPanel = lazy(() => import('./F614_Multi-Source_Reverb_RemoverPanel'));
const F615Voice_Age_Effect_EditorPanel = lazy(() => import('./F615_Voice_Age_Effect_EditorPanel'));
const F616Motion_Tracked_Foley_GeneratorPanel = lazy(() => import('./F616_Motion-Tracked_Foley_GeneratorPanel'));
const F617Bass_Impact_EnhancerPanel = lazy(() => import('./F617_Bass_Impact_EnhancerPanel'));
const F618Multilingual_Dialogue_Accent_EditorPanel = lazy(() => import('./F618_Multilingual_Dialogue_Accent_EditorPanel'));
const F6193D_Acoustic_Barrier_SimulatorPanel = lazy(() => import('./F619_3D_Acoustic_Barrier_SimulatorPanel'));
const F620Voice_Warmth_EnhancerPanel = lazy(() => import('./F620_Voice_Warmth_EnhancerPanel'));
const F621Music_Intensity_MatcherPanel = lazy(() => import('./F621_Music_Intensity_MatcherPanel'));
const F6223D_Headphone_Audio_ProcessorPanel = lazy(() => import('./F622_3D_Headphone_Audio_ProcessorPanel'));
const F623Audio_Phase_AlignmentPanel = lazy(() => import('./F623_Audio_Phase_AlignmentPanel'));
const F624Spatial_Reverb_RemoverPanel = lazy(() => import('./F624_Spatial_Reverb_RemoverPanel'));
const F625Complete_Advanced_Audio_EnginePanel = lazy(() => import('./F625_Complete_Advanced_Audio_EnginePanel'));

// Category X — Quantum Bio-Acoustic Resonators & Spatial Audio Singularity
'''

# Now find where 'const PANEL_REGISTRY' is in the content
pr_pos = content.find('const PANEL_REGISTRY')
print(f'PANEL_REGISTRY at position {pr_pos}')

# Find the last '};' in the file (end of the registry)
last_brace = content.rfind('};')
print('Last };\n at position ' + str(last_brace) + ' of ' + str(len(content)))

# Insert the import block BEFORE 'const PANEL_REGISTRY'
# Add new entries before the final '};'
# Find where the first '};' appears (should be the closing of PANEL_REGISTRY)
first_brace = content.find('};')
print('First };\n at position ' + str(first_brace))

# We want to insert the import block at the beginning of the file (after other imports)
# Actually, imports should go at the very top. But the file starts with comments.
# We'll insert the import block right before 'const PANEL_REGISTRY' (line 186)
# And insert the new registry entries before the closing '};'

# Find the end of the file (the last '};' that closes PANEL_REGISTRY)
# The file ends with:
# };
# 
# /*─── Public API ──*/
# /**
#  * Get a panel definition by its ToolPanel key.
# ...
#  * Get the total count of registered panels.
#  */
# export function getPanelCount(): number {
#   return Object.keys(PANEL_REGISTRY).length;
# }

# So the last '};' is at the end of PANEL_REGISTRY
# We need to:
# 1. Insert import block before 'const PANEL_REGISTRY'
# 2. Add new entries before the closing '};\n\n/*─── Public API'

# Find the position of the public API section
public_api_pos = content.find('/*─── Public API')
if public_api_pos == -1:
    print('WARNING: public API section not found!')
    # Use the last '};' position
    insert_after = last_brace
else:
    # Insert new entries right before the public API section
    insert_after = public_api_pos

new_entries = '''
  // ── Batch 3 Panel Registry Entries ──

  // Category IX — Trans-Ontological Reality Synthesis & Spacetime Sculpting
  // (entries would go here)
  // Category X — Quantum Bio-Acoustic Resonators & Spatial Audio Singularity
  // (entries would go here)
'''

# Actually, the new entries are too many to add manually as strings.
# Since the panels are connected via lazy imports (component: <F501Panel onClose={onClose}/>),
# we need to actually add them to the PANEL_REGISTRY.

# Given the file is large and we need to add 125 entries, let's do it with a Python script
# that reads the file, inserts the imports and adds the entries.

# Let's check the structure of PANEL_REGISTRY more carefully
print('\nLooking for PANEL_REGISTRY closing pattern...')
# Read file lines
lines = content.split('\n')

# Find 'const PANEL_REGISTRY'
pr_line = None
for i, line in enumerate(lines):
    if 'const PANEL_REGISTRY' in line:
        pr_line = i
        break
print(f'PANEL_REGISTRY at line {pr_line+1}')

# Find the end of PANEL_REGISTRY (the last '}' line that closes it)
# It should be the line with just '};' before any comments or export functions
last_pr_close = None
for i in range(len(lines)-1, -1, -1):
    if lines[i].strip() == '};':
        # Check it's not inside a function
        prev_lines = lines[max(0,i-5):i]
        if not any('export function' in l or '//' in l for l in prev_lines):
            last_pr_close = i
            break
if last_pr_close:
    print(f'Last PANEL_REGISTRY close at line {last_pr_close+1}')
    print(f'Context: {lines[last_pr_close-1][:80]}... {lines[last_pr_close][:80]}... {lines[last_pr_close+1][:80]}')

# The file ends with:
# };
# /*─── Public API
print('\nFile tail:')
for i, line in enumerate(lines[-20:]):
    print(f'  {len(lines)-20+i+1}: {line[:100]}')
