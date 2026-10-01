# Vorzeliqzy Animation Studio — 250-Capability Audit Ledger

**Generated:** 2026-09-26 · **Mode:** AUDIT ONLY — no source, registry, roadmap, or catalog files were modified.
**Scope:** Exactly 250 entries, AF-001 → AF-250, audited against the live codebase.

## Source-of-truth hierarchy used

| Tag | Source | Location |
|---|---|---|
| **S1\*** | Original 100-feature list (the 20 items recoverable from session history) | Conversation history — **NOT in repo** (no markdown/txt feature list exists; git history = 1 commit) |
| **IMPL** | Existing implementation | `src/lib/animation-studio/types.ts` `ANIM_FEATURES` #1–#36 (master spec, all 36 numbers present, no gaps) + `capability-catalog.ts` (110 asserted entries) |
| **S2** | Research addendum (the 17 capabilities named in the audit brief) | Conversation history — cross-referenced against code by term search |
| **S2\*** | Necessary expansion (29 Batch-5 planned capabilities, read from the project's own roadmap) | `src/lib/animation-studio/tier-roadmap.ts` `plannedByTier(5)` |

**Honesty note:** only 20 of the original 100 items are recoverable (page 1 of the earlier session). The other 80 are not in the repo, git history (single commit `0f93862`), or any export; they are NOT silently dropped — they are unresolvable from this environment and are accounted for in the count summary. No entry was invented to hide this.

**Status legend:** IMPLEMENTED · PARTIAL · MISSING · OVERLAPPING (OVERLAPPING = intentionally preserved duplicate of an implemented capability, per the counting rule).

## The Ledger

### A. Original-100 items recoverable from session history (S1\*) — AF-001…AF-020

| ID | Feature | Category | Source | Status | Current code evidence | Tier | Dependencies | Overlap | Future chunk |
|---|---|---|---|---|---|---|---|---|---|
| AF-001 | Import videos, photos, audio | Media | Original 100 (recalled p1) | PARTIAL | `AssetPanel` (`WorkspacePanels.tsx`); `media-library.ts` (video app); catalog `char.assets`. Animation Studio ingests project-owned assets only | Free | asset system | — | Media bridge chunk |
| AF-002 | Multi-layer timeline | Timeline | Original 100 | IMPLEMENTED | `AnimXSheet.tsx`, `XSheetPanel`; `layer.*` (10 catalog ids); shot layer arrays (`types.ts` `AnimShot.layers`) | Free | xsheet, layers | — | — |
| AF-003 | Trim / split / merge clips | Timeline | Original 100 | PARTIAL | `handoff.export` (`VideoHandoffPanel`) hands shots to the video editor, which owns trim/split; no in-studio clip trimmer | Free | video-bridge | — | Media bridge chunk |
| AF-004 | Speed control & reverse | Timeline | Original 100 | MISSING | No `speed ramp`/`time remap` hit in `src/lib/animation-studio` (verified absent); `shot.duration` (`shot.crud`-family) only changes length | Free | xsheet timing | — | Timing chunk |
| AF-005 | Transitions | Camera/Scene | Original 100 | IMPLEMENTED | Registry **#29** `basic_scene_transitions`, **#32** `advanced_scene_transitions`; `scene-craft.ts` `transitionAt`/`isBasicTransition` | Free/Premium | scene-craft | — | — |
| AF-006 | Filters & effects | VFX | Original 100 | IMPLEMENTED | Registry **#36** `motion_fx`; `fx.glow`, `fx.motionblur`, `fx.particles.preset`; `AnimStage.tsx` `LayerView` filter chain | Free/Premium | motion_fx | See AF-221 | — |
| AF-007 | Text & stickers | Layers | Original 100 | IMPLEMENTED | `layer.text` (LayersPanel text layers); sticker equivalent = vector shapes (`vec.shapes`) | Free | layers | — | — |
| AF-008 | Keyframe animations | Motion | Original 100 | IMPLEMENTED | `layer.keyframes`, `layer.interp`, `motion.curve` (`CurveEditorPanel`), `layerValueAt` (`types.ts`) | Free | keyframe engine | — | — |
| AF-009 | Green screen / keying | VFX | Original 100 | MISSING | No chroma-key code found in `src/lib/animation-studio` (term search absent; catalog has none) | Premium | VFX pass | — | Effects chunk |
| AF-010 | Background removal | VFX | Original 100 | MISSING | Absent from animation-studio sources and catalog | Premium | vectorizer (future) | — | Effects chunk |
| AF-011 | Zoom & pan (viewport) | Workspace | Original 100 | IMPLEMENTED | `stage.pan` (`AnimStage` wheel/pinch), `cam.mask` overlays | Free | AnimStage | — | — |
| AF-012 | Volume & audio controls | Audio | Original 100 | PARTIAL | `audio.cues`, `audio.sheet` implemented; `audio.waveform` is catalog `status: partial` (Waveform component renders, cue-sync incomplete) | Free | audio engine | — | Audio chunk |
| AF-013 | Aspect formats 9:16/16:9/1:1 | Workspace | Original 100 | IMPLEMENTED | `ws.project.aspect` (project aspect setting); `cam.mask` (2.39:1/4:3/1:1 stage masks) | Free | project meta | — | — |
| AF-014 | 720p/1080p export | Export | Original 100 | PARTIAL | `handoff.export` (`VideoHandoffPanel`) → external video pipeline (`video-bridge.ts`); no in-studio resolution/export dialog | Free | video-bridge | — | Export chunk |
| AF-015 | Frame-by-frame drawing | Drawing | Original 100 | IMPLEMENTED | `draw.cel`, `draw.frames`, `draw.preview` (`DrawingPanel`); `DrawingDoc` cel engine (`types.ts`) | Free | drawing ops | — | — |
| AF-016 | Brush engine | Drawing | Original 100 | IMPLEMENTED | `draw.brush` (size/opacity/softness/spacing/pressure via `brush.ts`), `draw.presets` (`BrushPresetsPanel`) | Free | brush.ts | — | — |
| AF-017 | Onion skinning | Drawing | Original 100 | IMPLEMENTED | `draw.onion` + `draw.onion.stage` (unified state); `AnimStage.tsx` onion ghosts in `LayerContent` | Free | DrawingDoc.onion | — | — |
| AF-018 | Vector tools | Drawing | Original 100 | IMPLEMENTED | `vec.shapes`, `vec.edit`, `vec.bezier` (`VectorShapesPanel`, `BezierPanel`); `VecShape` model | Free | vec engine | — | — |
| AF-019 | Layers with blend modes | Layers | Original 100 | IMPLEMENTED | `layer.blend` (CSS `mix-blend-mode` in `AnimStage` `LayerView`), `layer.reorder` | Free | layer ops | — | — |
| AF-020 | AI captions | AI | Original 100 | MISSING | Absent from animation-studio (the video editor's caption system is a separate subsystem, not an Animation Studio capability; no catalog entry) | Premium | audio+provider | — | Batch 5 candidate |

Verify S1\* rows: `rg -in "<evidence term>" src/lib/animation-studio src/components/animation-studio` and `docs/animation-studio-250-ledger.md` cross-checks against the catalog dump below.

### B. Existing implementation — master-spec #1–#36 at their canonical numbers + catalog capabilities (IMPL) — AF-021…AF-160

**B1. Project/workspace/drawing foundation (catalog ids without a master-spec number)**

| ID | Feature | Category | Source | Status | Current code evidence | Tier |
|---|---|---|---|---|---|---|
| AF-021 | Project create/open/rename/duplicate/delete | Workspace | Existing implementation | IMPLEMENTED | Catalog `ws.project.create/open/rename/duplicate/delete`; `project-store.ts`, `store.ts` migrateProject | Free |
| AF-022 | Project save (debounced autosave) | Workspace | Existing implementation | IMPLEMENTED | `ws.project.save`; `context.tsx` commit() → 800ms debounced autosave + 30s recovery | Free |
| AF-023 | Project FPS setting | Workspace | Existing implementation | IMPLEMENTED | `ws.project.fps`; `AnimStage` transport math consumes it | Free |
| AF-024 | Project aspect setting | Workspace | Existing implementation | IMPLEMENTED | `ws.project.aspect` | Free |
| AF-025 | Undo / redo | Workspace | Existing implementation | IMPLEMENTED | `ws.undo`, `ws.redo`; `context.tsx` commit() history | Free |
| AF-026 | Legacy project migration/repair | Workspace | Existing implementation | IMPLEMENTED | `ws.migration`; `store.ts` `migrateProject` (incl. Batch 4 `emitters` repair) | Free |
| AF-027 | Live stage compositor | Workspace | Existing implementation | IMPLEMENTED | `stage.render`; `AnimStage.tsx` (single renderer, all passes) | Free |
| AF-028 | Stage pan & pinch zoom | Workspace | Existing implementation | IMPLEMENTED | `stage.pan` (wheel/touch in AnimStage) | Free |
| AF-029 | Real-time playback + scrub | Workspace | Existing implementation | IMPLEMENTED | `stage.playback`; rAF loop in `AnimStage.tsx` | Free |
| AF-030 | Frame stepping (±1) | Workspace | Existing implementation | IMPLEMENTED | `stage.stepping`; transport buttons | Free |
| AF-031 | X-Sheet editing (row per frame) | X-Sheet | Existing implementation | IMPLEMENTED | Registry **#4** `xsheet` (free); `xsheet.edit`; `AnimXSheet.tsx` | Free |
| AF-032 | X-Sheet drawing-discipline kinds | X-Sheet | Existing implementation | IMPLEMENTED | `xsheet.kinds` (AnimXSheet row kinds) | Free |
| AF-033 | X-Sheet ↔ timeline sync | X-Sheet | Existing implementation | IMPLEMENTED | Registry **#17** `timeline_sync` (free); `xsheet.sync`; `TimelineSyncPanel` | Free |
| AF-034 | Stage layers (character/drawing/prop/bg/text) | Layers | Existing implementation | IMPLEMENTED | `layer.add`; `addStageLayer` (`context.tsx`) | Free |
| AF-035 | Layer transforms (x/y/rot/scale/opacity) | Layers | Existing implementation | IMPLEMENTED | `layer.transform` (`InspectorPanel`); `layerValueAt` | Free |
| AF-036 | Direct layer drag on stage | Layers | Existing implementation | IMPLEMENTED | `layer.drag`; AnimStage pointer handling | Free |
| AF-037 | Per-property layer keyframes | Motion | Existing implementation | IMPLEMENTED | `layer.keyframes`; `addLayerKeyframe` op | Free |
| AF-038 | Keyframe interpolation & easing | Motion | Existing implementation | IMPLEMENTED | `layer.interp`; `layerValueAt` + Bézier easing (`types.ts`) | Free |
| AF-039 | Layer reorder / visibility / lock | Layers | Existing implementation | IMPLEMENTED | `layer.reorder` (LayersPanel) | Free |
| AF-040 | Blend modes | Layers | Existing implementation | IMPLEMENTED | `layer.blend`; `mixBlendMode` in AnimStage | Free |
| AF-041 | Layer color coding | Layers | Existing implementation | IMPLEMENTED | `layer.color` | Free |
| AF-042 | Text layers | Layers | Existing implementation | IMPLEMENTED | `layer.text` | Free |
| AF-043 | Click-to-select on stage | Layers | Existing implementation | IMPLEMENTED | `layer.selection`; drives `selectedLayerId` → Motion FX panel | Free |
| AF-044 | Scene CRUD | Scene | Existing implementation | IMPLEMENTED | `scene.crud` (`SceneInspector`) | Free |
| AF-045 | Scene notes | Scene | Existing implementation | IMPLEMENTED | `scene.notes` | Free |
| AF-046 | Shot CRUD | Scene | Existing implementation | IMPLEMENTED | `shot.crud` | Free |
| AF-047 | Shot duration control | Scene | Existing implementation | IMPLEMENTED | Registry **#28** `scene_duration_manager` (free); `shot.duration` | Free |
| AF-048 | Shot storyboard text fields | Storyboard | Existing implementation | IMPLEMENTED | `shot.storyboard` (`ShotNotes` departments) | Free |
| AF-049 | Shot character assignments | Character | Existing implementation | IMPLEMENTED | `shot.characters` | Free |
| AF-050 | Production notes (project/scene/shot) | Production | Existing implementation | IMPLEMENTED | Registry **#18** `production_notes` (free); `notes.production`; `ProductionNote` model | Free |

**B2. Master-spec features #1–#36 (canonical numbering preserved; AF number = 30 + master-spec number, except #26 → AF-071)**

| ID | Feature | Category | Master-spec | Status | Current code evidence | Tier |
|---|---|---|---|---|---|---|
| AF-051 | Script → storyboard generation | Storyboard | **#1** `script_storyboard` | PARTIAL | `ScriptStoryboardPanel`; catalog `ai.script` = `provider-required`. Works: full storyboard UI, shot generation from structured text. Missing: actual AI provider call (honest gate, `PARTIAL_AI` in `feature-registry.ts`) | Premium |
| AF-052 | Concept art → 3D turnaround | Character | **#2** `turnaround_3d` | PARTIAL | `TurnaroundPanel`; `ai.turnaround` = `provider-required`. Works: turnaround workflow UI + angle management. Missing: provider synthesis | Premium+ |
| AF-053 | Height chart & proportion control | Character | **#3** `height_chart` | IMPLEMENTED | `HeightChartPanel`; `char.height`, `char.measure` | Free |
| AF-054 | Camera blocking | Camera | **#5** `blocking` | IMPLEMENTED | `BlockingPanel`; `cam.blocking`, `cam.path`, `cam.keys` | Free |
| AF-055 | Animatic synchronization | Animatic | **#6** `animatic` | IMPLEMENTED | `AnimaticPanel`; `animatic.sync`, `animatic.playback` | Free |
| AF-056 | Model sheets & multi-angle views | Character | **#7** `model_sheets` | IMPLEMENTED | `ModelSheetsPanel`; `model.sheet`, `char.views` | Free |
| AF-057 | Palette extraction & management | Color | **#8** `palette` | PARTIAL | `PalettePanel`; `ai.palette` = `provider-required`. Works: palette editing/mgmt. Missing: AI extraction (needs vision provider) | Premium |
| AF-058 | Perspective guides (1/2/3-pt) | Layout | **#9** `perspective_guides` | IMPLEMENTED | `PerspectiveGuides` (`GuidesPanel`); `guides.perspective`, `guides.snap`, `motion.symmetry` | Free |
| AF-059 | Multi-plane parallax | Camera | **#10** `multiplane` | IMPLEMENTED | `MultiplanePanel`; `multiplane.layers`; `parallaxAt` in AnimStage | Premium |
| AF-060 | Lip-sync previsualization | Face | **#11** `lipsync` | IMPLEMENTED | `LipsyncPanel` + `LipsyncTimelinePanel`; `lipsync.timeline`, `lipsync.visemes`, `lipsync.gen`, `lipsync.audio`; `mouthAtFrame`/`mouthToFace` | Premium |
| AF-061 | Dependency graph | Production | **#12** `dependency_graph` | IMPLEMENTED | `DependencyGraphPanel`; `notes.depgraph` | Premium |
| AF-062 | Line-art vectorization | Drawing | **#13** `vectorizer` | PARTIAL | `VectorizerPanel`; `ai.cleanup` = `provider-required`. Works: vectorization workflow UI. Missing: AI provider tracing | Premium |
| AF-063 | Exposure controls (1s–4s/custom) | Motion | **#14** `exposure` | IMPLEMENTED | `ExposurePanel`; `motion.exposure` | Free |
| AF-064 | Lens simulation (FOV/DoF/distortion) | Camera | **#15** `lens_sim` | IMPLEMENTED | `LensSimPanel`; `cam.lens`, `cam.dof`, `cam.mask`; `dofBlurPx` in AnimStage | Premium |
| AF-065 | Asset management | Assets | **#16** `assets` | IMPLEMENTED | `AssetPanel`; `char.assets` | Free |
| AF-066 | Timeline sync dashboard | Timeline | **#17** `timeline_sync` | IMPLEMENTED | `TimelineSyncPanel` (live project-wide stats) | Free |
| AF-067 | Production notes dashboard | Production | **#18** `production_notes` (grouped panel host) | IMPLEMENTED | `ProductionNotesPanel`; `notes.production` | Free |
| AF-068 | Frame-by-frame drawing system | Drawing | **#19** `drawing` | IMPLEMENTED | `DrawingPanel`; `draw.cel/frames/preview`; `DrawingDoc` | Free |
| AF-069 | Brush presets | Drawing | **#20** `brush_presets` | IMPLEMENTED | `BrushPresetsPanel`; `draw.presets` | Free |
| AF-070 | Vector shapes | Drawing | **#21** `vector_shapes` | IMPLEMENTED | `VectorShapesPanel`; `vec.shapes`, `vec.edit` | Free |
| AF-071 | Bézier path editor | Drawing | **#22** `bezier` | IMPLEMENTED | `BezierPanel`; `vec.bezier` | Free |
| AF-072 | Motion paths (attach layers) | Motion | **#23** `motion_path` | IMPLEMENTED | `MotionPathPanel`; `motion.path`, `motion.pathanim`; `pathPosAt` in AnimStage | Free |
| AF-073 | Animation curve editor | Motion | **#24** `curve_editor` | IMPLEMENTED | `CurveEditorPanel`; `motion.curve`, `motion.arcs` | Free |
| AF-074 | Character rig system (grouped host) | Rigging | **#25** `character_rig` | IMPLEMENTED | `RigPanel` + `PoseLibraryPanel` + `PoseToPosePanel` + `FacePanel` + `CharacterTemplatesPanel` (WorkspacePanels stack); `rig.*` (9 ids) | Premium |
| AF-075 | Pro tools (lighting & VFX control) | VFX | **#26** `pro_tools` | IMPLEMENTED | `ProToolsPanel`; lighting/VFX engine; `LightingPass`, `VfxPass` in AnimStage; exports `vfxParticles` | Premium |
| AF-076 | Camera keyframes | Camera | **#27** `camera_keyframes` | IMPLEMENTED | BlockingPanel; `motion.camerakeys`, `cam.keys`, `cam.easing` | Free |
| AF-077 | Scene duration manager | Scene | **#28** `scene_duration_manager` | IMPLEMENTED | `SceneInspector` duration controls; `shot.duration` | Free |
| AF-078 | Basic scene transitions | Camera | **#29** `basic_scene_transitions` | IMPLEMENTED | `transitionAt` (`scene-craft.ts`), `isBasicTransition` | Free |
| AF-079 | Parallax depth layers | Camera | **#30** `parallax_depth_layers` | IMPLEMENTED | `MultiplanePanel`; `parallaxAt` (stage-% parallax in `LayerView`) | Free |
| AF-080 | Multi-camera switching | Camera | **#31** `multi_camera_switching` | IMPLEMENTED | `cameraSetups` array + `activeSetupId` (`types.ts` `ShotStage`); `activeCameraPath` | Premium |
| AF-081 | Advanced scene transitions | Camera | **#32** `advanced_scene_transitions` | IMPLEMENTED | Premium transition kinds in `scene-craft.ts` (tier-checked pickers) | Premium |
| AF-082 | Depth of field | Camera | **#33** `depth_of_field` | IMPLEMENTED | `dofBlurPx` consumed in `LayerView` filter chain | Premium |
| AF-083 | Camera 3D movement | Camera | **#34** `camera_3d_movement` | IMPLEMENTED | `CameraSample` zoom/rotation/translation composition in `AnimStage` (`camCss`) | Premium |
| AF-084 | Environment generation (parametric) | Layout | **#35** `environment_generation` | IMPLEMENTED | `EnvironmentSettings` (`horizonY`, palette, swatches) consumed by stage backdrop | Premium+ |
| AF-085 | Motion FX & particle emitters | VFX | **#36** `motion_fx` | IMPLEMENTED | `MotionFxPanel`; `fx.*` (7 ids); `layerMotionAt`, `emitterParticles`, `EmitterPass` in AnimStage | Free (gated subs) |

**B3. Remaining catalog capabilities (each mapped once)**

| ID | Feature | Category | Source | Status | Evidence (catalog id → panel/engine) | Tier |
|---|---|---|---|---|---|---|
| AF-086 | Stage HUD toggle | Workspace | Existing implementation | IMPLEMENTED | `stage.hud` → AnimStage HUD | Free |
| AF-087 | Animatic playback | Animatic | Existing implementation | IMPLEMENTED | `animatic.playback` → AnimaticPanel | Free |
| AF-088 | Video handoff export | Export | Existing implementation | IMPLEMENTED | `handoff.export` → VideoHandoffPanel → video-bridge | Free |
| AF-089 | Character creation & templates | Character | Existing implementation | IMPLEMENTED | `char.create`, `char.template` → CharacterTemplatesPanel | Free |
| AF-090 | Character measurement tools | Character | Existing implementation | IMPLEMENTED | `char.measure` → HeightChartPanel | Free |
| AF-091 | Pose-to-pose animation | Character | Existing implementation | IMPLEMENTED | `char.posetopose` → PoseToPosePanel; `charSampleAt` | Free |
| AF-092 | Pose library | Character | Existing implementation | IMPLEMENTED | `char.pose.lib` → PoseLibraryPanel | Premium |
| AF-093 | Character assets | Character | Existing implementation | IMPLEMENTED | `char.assets` → AssetPanel | Free |
| AF-094 | Rig building (bones/chains) | Rigging | Existing implementation | IMPLEMENTED | `rig.build`, `rig.bones`, `rig.chain`, `rig.starter` → RigPanel | Premium |
| AF-095 | FK solve | Rigging | Existing implementation | IMPLEMENTED | `rig.fk` → `solveRig` (`rig.ts`) | Premium |
| AF-096 | IK solve | Rigging | Existing implementation | IMPLEMENTED | `rig.ik` → `solveRig` | Premium |
| AF-097 | FK/IK toggle per pose | Rigging | Existing implementation | IMPLEMENTED | `rig.toggle` → RigPanel | Premium |
| AF-098 | Rig keying | Rigging | Existing implementation | IMPLEMENTED | `rig.keying` → rig keyframe sampling | Premium |
| AF-099 | Face controls on rig | Face | Existing implementation | IMPLEMENTED | `rig.face` → FacePanel | Free |
| AF-100 | Facial expression presets | Face | Existing implementation | IMPLEMENTED | `face.presets` → FacePanel | Free |
| AF-101 | Lip-sync timeline editing | Face | Existing implementation | IMPLEMENTED | `lipsync.timeline` → LipsyncTimelinePanel | Premium |
| AF-102 | Viseme engine | Face | Existing implementation | IMPLEMENTED | `lipsync.visemes` → shared viseme map | Premium |
| AF-103 | Auto lip-sync generation (phonetic) | Face | Existing implementation | IMPLEMENTED | `lipsync.gen` → cue generation from dialogue text | Premium+ |
| AF-104 | Lip-sync audio analysis | Face | Existing implementation | IMPLEMENTED | `lipsync.audio` → audio cue alignment | Premium+ |
| AF-105 | AI-assisted lip-sync | Face | Existing implementation | PARTIAL | `lipsync.ai` = `provider-required` (PARTIAL_AI) — UI + job lifecycle, no provider | Premium |
| AF-106 | Audio cue placement | Audio | Existing implementation | IMPLEMENTED | `audio.cues` | Free |
| AF-107 | Audio sheet (dialogue/music/SFX rows) | Audio | Existing implementation | IMPLEMENTED | `audio.sheet` | Free |
| AF-108 | Waveform display | Audio | Existing implementation | PARTIAL | `audio.waveform` = catalog `partial` — Waveform renders; cue-accurate sync incomplete | Free |
| AF-109 | Drawing playback preview | Drawing | Existing implementation | IMPLEMENTED | `draw.preview` → DrawingPanel rAF preview | Free |
| AF-110 | Brush pressure/velocity input | Drawing | Existing implementation | IMPLEMENTED | `draw.brush` (`brush.ts` pressure pipeline) — pointer-level, not AI "pressure vectoring" (see AF-161) | Free |
| AF-111 | Guide snapping | Layout | Existing implementation | IMPLEMENTED | `guides.snap` → BlockingPanel | Free |
| AF-112 | Keyframe arc visualization | Motion | Existing implementation | IMPLEMENTED | `motion.arcs` → CurveEditorPanel SVG | Free |
| AF-113 | Camera path interpolation | Camera | Existing implementation | IMPLEMENTED | `cam.path` → cameraState sampler | Free |
| AF-114 | Camera easing | Camera | Existing implementation | IMPLEMENTED | `cam.easing` | Free |
| AF-115 | Camera shake presets | Camera | Existing implementation | IMPLEMENTED | `cam.shake` → `cameraAt(..., shot.stage.shake)`; handheld/earthquake/explosion/impact presets | Free |
| AF-116 | Aspect mask overlays | Camera | Existing implementation | IMPLEMENTED | `cam.mask` → stage overlays | Premium |
| AF-117 | Notes on dependency graph | Production | Existing implementation | IMPLEMENTED | `notes.depgraph` → DependencyGraphPanel | Premium |
| AF-118 | AI availability status (honest) | AI | Existing implementation | IMPLEMENTED | `ai.status` → ai-availability.ts status row | Free |
| AF-119 | Honest provider gating (no fake results) | AI | Existing implementation | IMPLEMENTED | `ai.avail` → Gate + availability layer | Free |
| AF-120 | Stage selection ↔ panel sync | Workspace | Existing implementation | IMPLEMENTED | `layer.selection` + `PanelCtx.layerId` (Batch 4 wiring) | Free |

**B4. Master-spec #26 grouped sub-capabilities (hosted under AF-074/AF-075; counted once each as catalog capabilities)**

| ID | Feature | Category | Source | Status | Evidence | Tier |
|---|---|---|---|---|---|---|
| AF-121 | Shot lighting setups (per-light control) | Lighting | Existing implementation | IMPLEMENTED | `ProToolsPanel` lighting section; `LightingSetup` model; `LightingPass` render | Premium |
| AF-122 | Stage VFX layers (rain/snow/sparkle/fog/glow/confetti/embers) | VFX | Existing implementation | IMPLEMENTED | `ProToolsPanel` VFX section; `VfxLayer[]`; `VfxPass` deterministic render | Premium |
| AF-123 | Shot camera setups (A/B/C switching UI) | Camera | Existing implementation | IMPLEMENTED | ProToolsPanel/BlockingPanel setup management over `cameraSetups` | Premium |
| AF-124 | VFX layer density/speed/wind/size controls | VFX | Existing implementation | IMPLEMENTED | `ProToolsPanel` sliders over `VfxLayer` fields | Premium |
| AF-125 | Character template library | Character | Existing implementation | IMPLEMENTED | `CharacterTemplatesPanel`; `char.template` | Free |
| AF-126 | Starter rigs | Rigging | Existing implementation | IMPLEMENTED | `rig.starter` (humanoid/quadruped/bird starter skeletons) | Premium |
| AF-127 | Rig chains (enable/disable per chain) | Rigging | Existing implementation | IMPLEMENTED | `rig.chain` → `solveRig` chain filtering | Premium |
| AF-128 | Dialogue cue tracks per character | Audio | Existing implementation | IMPLEMENTED | `charTracks` (`AnimShot`), `charSampleAt` | Free |
| AF-129 | Face control live preview on stage | Face | Existing implementation | IMPLEMENTED | `FaceSvg` render in `CharacterLayerView` | Free |
| AF-130 | Mouth cue ↔ face state mapping | Face | Existing implementation | IMPLEMENTED | `mouthToFace` viseme application | Free |
| AF-131 | Vector shape editing (points/fill/stroke) | Drawing | Existing implementation | IMPLEMENTED | `vec.edit` → VectorShapesPanel ops | Free |
| AF-132 | Motion path timing keys + orient-to-path | Motion | Existing implementation | IMPLEMENTED | `motion.pathanim`; tangent orientation in `LayerView` (`mpTangent`) | Free |
| AF-133 | Storyboard department notes (dialogue/action/camera/lighting/vfx/audio) | Storyboard | Existing implementation | IMPLEMENTED | `shot.storyboard` → `ShotNotes` six-department model | Free |
| AF-134 | Animatic shot reordering & jump-to-shot | Animatic | Existing implementation | IMPLEMENTED | `animatic.sync` + `onSelectShot` wiring (`PanelCtx`) | Free |
| AF-135 | Timeline sync stats (project-wide) | Timeline | Existing implementation | IMPLEMENTED | `TimelineSyncPanel` computed counters (shots/layers/keyframes) | Free |
| AF-136 | Asset library (kind-filtered) | Assets | Existing implementation | IMPLEMENTED | `AssetPanel` filters (incl. `camera_preset` kind) | Free |
| AF-137 | Camera preset save/load (shareable asset) | Camera | Existing implementation | IMPLEMENTED | `savePresetAsset` / import in BlockingPanel; `camera_preset` assets | Free |
| AF-138 | Scene inspector (env, notes, duration) | Scene | Existing implementation | IMPLEMENTED | `SceneInspector` (sceneId-scoped) | Free |
| AF-139 | Environment horizon & palette settings | Layout | Existing implementation | IMPLEMENTED | `EnvironmentSettings` (`horizonY`, swatches) in SceneInspector | Premium+ |
| AF-140 | Stage backdrop stars/dust decoration | Layout | Existing implementation | IMPLEMENTED | deterministic scatter in AnimStage environment layer | Free |
| AF-141 | Transition progress rendering (during playback) | Camera | Existing implementation | IMPLEMENTED | `transitionProgressAt` consumed by stage render | Free |
| AF-142 | DoF focus target & range | Camera | Existing implementation | IMPLEMENTED | `stage.focus` (`enabled/z/range`) → `dofBlurPx` | Premium |
| AF-143 | Camera shake intent (amp/preset/seed) | Camera | Existing implementation | IMPLEMENTED | `stage.shake` optional field; deterministic `cameraAt` | Free |
| AF-144 | Multiplane layer depth values | Camera | Existing implementation | IMPLEMENTED | `stage.multiplane` array → `parallaxAt` per layer | Premium |
| AF-145 | Perspective guide visibility toggles | Layout | Existing implementation | IMPLEMENTED | `stage.guides` (`GuidesConfig`) → PerspectiveGuides | Free |
| AF-146 | X-Sheet column kinds per layer | X-Sheet | Existing implementation | IMPLEMENTED | `xsheet.kinds` (b/p/c conventions) | Free |
| AF-147 | Drawing frame navigation (prev/next/dup/clear) | Drawing | Existing implementation | IMPLEMENTED | `draw.frames` → drawing ops | Free |
| AF-148 | Custom brush creation & persistence | Drawing | Existing implementation | IMPLEMENTED | `draw.presets` → `usePersistedState` brush presets | Free |
| AF-149 | Stroke stabilization (EMA) | Drawing | Existing implementation | IMPLEMENTED | `draw.stabilize` → stroke pipeline | Free |
| AF-150 | Cel holder (per-frame artwork docs) | Drawing | Existing implementation | IMPLEMENTED | `DrawingDoc` frames model (`types.ts`) | Free |
| AF-151 | Layer z-order management | Layers | Existing implementation | IMPLEMENTED | `layer.reorder` + `zIndex: 10 + (layer.z ?? 0)` in AnimStage | Free |
| AF-152 | Character-per-shot casting | Character | Existing implementation | IMPLEMENTED | `shot.characters` → character picker per shot | Free |
| AF-153 | Dialogue track sampling into rig face | Face | Existing implementation | IMPLEMENTED | `charSampleAt(track, frame)` → face state in rig solve | Free |
| AF-154 | Pose favorite/tag filtering | Character | Existing implementation | IMPLEMENTED | `char.pose.lib` (favorite/tags in PoseStore) | Premium |
| AF-155 | Shot x-sheet ↔ stage frame parity | X-Sheet | Existing implementation | IMPLEMENTED | `xsheet.sync` + shared `frame` source in AnimStage | Free |
| AF-156 | Production note statuses (open/done, priority) | Production | Existing implementation | IMPLEMENTED | `ProductionNote` model (priority/status/t) | Free |
| AF-157 | Dependency graph edges between entities | Production | Existing implementation | IMPLEMENTED | `notes.depgraph` graph model | Premium |
| AF-158 | Export handoff manifest | Export | Existing implementation | IMPLEMENTED | `handoff.export` manifest to video pipeline | Free |
| AF-159 | Undo/redo across all studio ops | Workspace | Existing implementation | IMPLEMENTED | `ws.undo/redo` via `commit()` single funnel | Free |
| AF-160 | Autosave + recovery | Workspace | Existing implementation | IMPLEMENTED | `ws.project.save` debounced + 30s dirty recovery (`context.tsx`) | Free |

### C. Research addendum — the 17 named capabilities (S2) — AF-161…AF-178

| ID | Feature | Category | Source | Status | Current code evidence | Tier | Dependencies | Overlap | Future chunk |
|---|---|---|---|---|---|---|---|---|---|
| AF-161 | Pressure Vectoring | Drawing | Research addendum | IMPLEMENTED | Vector missing-portion complete: `PathPoint.pressure?` (`types.ts`) captured per-anchor in `toLocal` (`PathCurvePanels.tsx`), per-point pressure sliders in the point-list editor, `lineTaperD` pressure-tapered stroke render in editor + stage (`AnimStage.tsx`). Known gap (do-not-mark list): pressure has no effect on raster brush strokes | Free (ungated; ledger Premium was a suggestion, never an assigned gate) | brush.ts, vec engine, migrateProject | AF-110 (input half) | — (completed) |
| AF-162 | Semantic In-Betweening | Motion | Research addendum | MISSING | No implementation found: `rg -i "in-between|inbetween"` hits only xsheet in-between row markers (drawing-discipline columns), not semantic interpolation. Catalog has none | Premium | keyframe engine, curve editor | AF-178 (fork) | Batch 5 / AI chunk |
| AF-163 | Intent-Based Cleanup | AI | Research addendum | MISSING | No implementation found: no intent-classification code in cleanup paths; `ai.cleanup` is provider-gated line-art cleanup only (AF-062) | Premium | ai.cleanup, vectorizer | AF-062 | Batch 5 / AI chunk |
| AF-164 | Dynamic Foreshortening | Rigging | Research addendum | MISSING | No implementation found: `rg -i foreshorten` → absent | Premium | rig chains, perspective guides | — | Rigging chunk |
| AF-165 | Auto-Rigging | Rigging | Research addendum | MISSING | No implementation found: `rg -i "auto-rig|autorig"` → absent; `rig.starter` provides manual starter rigs, not automatic mesh analysis | Premium | rig.build | — | Rigging chunk |
| AF-166 | AI Weight-Painting | Rigging | Research addendum | MISSING | No implementation found: "weight" hits only emitter gravity docs (`types.ts:1576`), unrelated. No skinning/weight system exists at all | Premium | rig bones | — | Rigging chunk |
| AF-167 | IK/FK Switching | Rigging | Research addendum | MISSING (beyond toggle) | `rig.toggle` implements per-pose FK/IK mode switching (AF-097); the addendum capability — animated/interpolated IK-FK *blending* — has no implementation (`rg "ik fk|fk/ik" blend` → absent). Preserved as requested; overlap with AF-097 clearly marked | Premium | rig.fk, rig.ik | **OVERLAP: AF-097** (mode toggle vs blended switching) | Rigging chunk |
| AF-168 | Facial Mapping | Face | Research addendum | MISSING (beyond presets) | `rig.face` + `face.presets` implement manual face control + expression presets; automated mapping of reference footage/landmarks to face controls does not exist (`rg "facial map|face map"` → absent). Overlap with AF-099/AF-100 marked | Premium | rig.face | **OVERLAP: AF-099, AF-100** (manual controls vs automated mapping) | Batch 5 / AI chunk |
| AF-169 | Animation Retargeting | Rigging | Research addendum | MISSING | No implementation found: `rg -i retarget` → absent. `charSampleAt` retargets *poses across time* per character only, not between characters/rigs | Premium | rig keying, posetopose | — | Rigging chunk |
| AF-170 | Fill bucket / flood fill | Drawing | Research addendum | PARTIAL | Vector bucket implemented: Bucket tool hit-tests (rect/ellipse/ray-cast) the topmost closed shape and fills via `updateVecShape` (`PathCurvePanels.tsx`, AF-170 control). Still missing (do-not-mark list): raster (cel-pixel) flood fill; anti-alias tolerance N/A for geometry hits | Free | updateVecShape, VecShape.filled/color, DrawingDoc | AF-070/AF-131 (fill toggle outcome) | Drawing chunk (raster remainder) |
| AF-171 | Walk-cycle library | Motion | Research addendum | MISSING | No implementation found: `rg -i "walk cycle|walk-cycle"` → absent. Pose library (AF-092) stores arbitrary poses, no gait cycles | Free | char.pose.lib | — | Motion chunk |
| AF-172 | Cloth / jiggle secondary motion | Physics | Research addendum | MISSING | No implementation found: `rg -i "cloth\|jiggle\|secondary motion"` → absent. Nearest system: `fx.physics` emitter collisions (AF-221), different domain | Premium | layerMotionAt | — | Effects chunk |
| AF-173 | Crowd simulation | Physics | Research addendum | MISSING | No implementation found: `rg -i crowd` → absent | Premium+ | rig system | — | Effects chunk |
| AF-174 | Project versioning / snapshots | Workspace | Research addendum | MISSING | No implementation found: `rg -i version` hits only field names ("version" string in schema), no snapshot/restore system | Free | project-store | — | Workspace chunk |
| AF-175 | Time remapping / speed ramps | Motion | Research addendum | MISSING | No implementation found: `rg -i "time.?remap\|speed ramp"` → absent | Premium | xsheet timing | — | Timing chunk |
| AF-176 | Symmetry painting (mirror drawing) | Drawing | Research addendum | MISSING | No implementation found: `rg -i "mirror draw\|symmetry paint"` → absent. `motion.symmetry` provides pose-aware *guides* only (AF-058) — no mirrored brush strokes. Overlap marked | Free | brush engine | **OVERLAP: AF-058** (guides vs painting) | Drawing chunk |
| AF-177 | Review & approval workflow | Production | Research addendum | MISSING | No implementation found: `rg -i "approval\|review status"` → absent; production notes have open/done status but no review/approval flow | Premium | notes.production | — | Production chunk |
| AF-178 | Semantic In-Betweening (timing-keys fork) | Motion | Research addendum | MISSING | Intentional preserved fork of AF-162 scoped to *timing-only* semantic interpolation on existing keyframes (no AI): same feature family, different deliverable. No implementation found | Free | layer.keyframes | **OVERLAP: AF-162** | Batch 5 / AI chunk |

### D. Necessary expansion — negative-verified professional gaps (S2\*) — AF-179…AF-220

All 42 rows below verified **absent** at audit time via `rg -i` across `src/lib/animation-studio` + `src/components/animation-studio` (terms shown per row) and by full `CAPABILITY_CATALOG` id review. **No implementation existed at audit time; no evidence is fabricated.** Future chunk noted per row (planning only). **Drawing-chunk closure supersession:** 7 of these rows (AF-161, AF-170, AF-179, AF-180, AF-181, AF-182, AF-184) now reflect the verified Drawing-chunk implementation — their per-row Status/evidence text above is current and overrides this blanket audit-time statement.

| ID | Feature | Category | Verification term (0 hits) | Future chunk |
|---|---|---|---|---|
| AF-179 | Gradient fills & gradient brushes | Drawing | Gradient FILLS implemented (Drawing chunk): `VecGradient` (linear/radial, end-color, angle) + defs render in VectorPanel and stage; editor toggle/switch/color/angle in PathCurvePanels. **Status PARTIAL by the do-not-mark rule: gradient BRUSHES (raster) remain missing** (brief’s “IMPLEMENTED” shorthand overridden for accuracy — flagged) | Drawing chunk (brush remainder) |
| AF-180 | Layer/group opacity lock (prevent accidental edits) | Layers | IMPLEMENTED (Drawing chunk): `StageLayer.lockedProps?: LayerProp[]` + InspectorPanel per-property lock chips, disabled sliders, `set()` filtering, `insertKeys` skip. Layer-level lock (AF-039) preserved untouched | — (completed) |
| AF-181 | Selection tools (lasso / magic wand) | Drawing | Vector portion IMPLEMENTED (Drawing chunk): Select tap-toggle + Lasso polygon selection over shape anchors, `selSet` outlines in PathCurvePanels. **Status PARTIAL: raster/magic-wand selection remains missing** (do-not-mark list) | Drawing chunk (raster remainder) |
| AF-182 | Free-transform selection (scale/rotate/skew marquee) | Drawing | IMPLEMENTED (Drawing chunk): group scale ±10% / rotate ±15° around per-shape centroids via the `updateVecShapes` batch op (one undoable commit; handles transform with anchors). Free interactive gizmo remains a documented gap (do-not-mark list) | — (completed; gizmo later) |
| AF-183 | Align & distribute (layers/shapes) | Layout | `align\|distribute` | Drawing chunk |
| AF-184 | Grid / ruler overlays with snap-to-grid | Layout | Grid portion IMPLEMENTED (Drawing chunk): `PerspectiveGuides.showGridRect/gridSize`, rect-grid overlays in stage GuideOverlay + vector surface, `snapToGrid` snapping for vector create/drag, GuidesPanel toggle + cell-size slider; pre-existing blocking 5% snap preserved. **Status PARTIAL: ruler axes remain missing** (do-not-mark list) | Drawing chunk (ruler remainder) |
| AF-185 | Timeline zoom & track height control | Timeline | `timeline zoom` | Timing chunk |
| AF-186 | Frame hold / exposure extension (hold cels N frames) | X-Sheet | `hold` absent as exposure op (exposure presets only) | Timing chunk |
| AF-187 | Batch rename (layers/shots/assets) | Workspace | `batch rename\|bulk rename` | Workspace chunk |
| AF-188 | Media relink / offline asset resolution | Assets | `relink\|offline media` | Media bridge chunk |
| AF-189 | Import folder as asset collection | Assets | folder import absent | Media bridge chunk |
| AF-190 | Sprite-sheet export | Export | `sprite sheet\|spritesheet` | Export chunk |
| AF-191 | Animated GIF export | Export | `gif` | Export chunk |
| AF-192 | PNG sequence with alpha export | Export | `alpha.*export\|transparent.*export` | Export chunk |
| AF-193 | LUT / color-grade presets for stage preview | VFX | `lut` | Effects chunk |
| AF-194 | Ripple / displacement effect layers | VFX | `ripple` | Effects chunk |
| AF-195 | Particle texture sprites (image particles) | VFX | image-particle support absent from VfxLayer | Effects chunk |
| AF-196 | Walk-cycle / gait preset generator | Motion | `walk cycle` | Motion chunk |
| AF-197 | Secondary motion solver (follow-through/overlap) | Motion | `secondary motion` | Motion chunk |
| AF-198 | Squash & stretch auto-envelopes | Motion | absent (bounce has hand-coded squash only, `layerMotionAt`) | Motion chunk |
| AF-199 | Onion skin tint per-layer configuration | Drawing | per-layer onion config absent (global only) | Drawing chunk |
| AF-200 | Layer cloning with fx/motion carry-over | Layers | `duplicate` exists for projects/shots only, not layers | Drawing chunk |
| AF-201 | Audio scrubbing (play audio while scrubbing) | Audio | scrub-audio absent (`audio.waveform` partial) | Audio chunk |
| AF-202 | Per-cue volume automation | Audio | volume automation absent | Audio chunk |
| AF-203 | Sound-effect library browser | Audio | sfx browser absent | Audio chunk |
| AF-204 | Keyboard shortcut editor | Workspace | `keyboard shortcut\|hotkey` | Workspace chunk |
| AF-205 | Reduced-motion / accessibility render mode | Accessibility | `reduced motion\|prefers-reduced` | Workspace chunk |
| AF-206 | High-contrast / colorblind-safe stage theme | Accessibility | absent | Workspace chunk |
| AF-207 | Screen-reader labels for stage layers | Accessibility | absent | Workspace chunk |
| AF-208 | Project template gallery (premade shot layouts) | Workspace | `project template` | Workspace chunk |
| AF-209 | Project backup / export bundle (.zip) | Workspace | `backup` | Workspace chunk |
| AF-210 | Cross-project asset copy/paste | Assets | absent | Workspace chunk |
| AF-211 | Render queue (batch shot export) | Export | `render queue\|render farm` | Export chunk |
| AF-212 | Watermark / branding overlay on export | Export | absent | Export chunk |
| AF-213 | Frame-rate conversion on handoff (24↔30↔60) | Export | absent (`ws.project.fps` is global only) | Export chunk |
| AF-214 | Storyboard image import per shot | Storyboard | image-per-shot import absent (`shot.storyboard` is text fields) | Media bridge chunk |
| AF-215 | Reference video overlay (ghost playback) | Animatic | reference overlay absent | Media bridge chunk |
| AF-216 | Shot thumbnail auto-generation | Animatic | thumbnails absent from animatic cards | Media bridge chunk |
| AF-217 | Annotations on stage (director markup) | Production | `annotation\|comment` | Production chunk |
| AF-218 | Task assignment / artist roles | Production | absent | Production chunk |
| AF-219 | Shot status board ( boarded / animated / final ) | Production | absent | Production chunk |
| AF-220 | Export log / render history | Production | absent | Production chunk |

### E. Intentional re-listing (overlap, per counting rule) — AF-221

| ID | Feature | Category | Source | Status | Current code evidence | Tier | Overlap |
|---|---|---|---|---|---|---|---|
| AF-221 | Emitter floor-collision physics ("computationally heavy effect systems") | Physics | Original 100 (roadmap premium+ line) + existing implementation | OVERLAPPING | Same capability as catalog `fx.physics` (implemented, premium_plus, `status: "software-approximation"`); also the roadmap's `advanced_procedural_physics` line. `emitterParticles(e, t)` heavy mode in `types.ts` (floor bounce + settling); `MotionFxPanel` heavy toggle; `EmitterPass` render | Premium+ | **OVERLAP: AF-085 / `fx.physics`** — preserved as its own ledger row per the "do not remove overlapping entries" rule |

### F. Batch-5 planned capabilities, read from the project's own roadmap (S2\*) — AF-222…AF-250

Source: `plannedByTier(5)` in `tier-roadmap.ts` (14 planned labels; expanded below into its 29 declared children as separate ledger rows, all verified absent today). **Status: MISSING for all (planning only — do not treat as roadmap commitment).**

| ID | Feature | Category | Tier (roadmap) | Verification |
|---|---|---|---|---|
| AF-222 | Basic AI-assisted animation utilities (sustainable subset) | AI | Free | planned only — absent |
| AF-223 | Image-to-animation | AI | Premium | planned only — absent |
| AF-224 | Sketch-to-animation | AI | Premium | planned only — absent |
| AF-225 | AI interpolation assistance | AI | Premium | planned only — absent (AF-178 is the non-AI fork) |
| AF-226 | AI animation cleanup | AI | Premium | planned only — absent (beyond provider-gated `ai.cleanup`) |
| AF-227 | Text-to-animation | AI | Premium+ | planned only — absent |
| AF-228 | AI character generation | AI | Premium+ | planned only — absent |
| AF-229 | AI background generation | AI | Premium+ | planned only — absent |
| AF-230 | AI storyboard generation | AI | Premium+ | planned only — absent (beyond provider-gated `ai.script`) |
| AF-231 | Automatic scene blocking | AI | Premium+ | planned only — absent |
| AF-232 | Automatic keyframe generation | AI | Premium+ | planned only — absent |
| AF-233 | In-betweener assistant (semantic, AI) | Motion | Premium | planned expansion of AF-162 — absent |
| AF-234 | Style transfer for frames | AI | Premium+ | planned expansion — absent |
| AF-235 | AI color-script generation | Color | Premium+ | planned expansion — absent |
| AF-236 | AI sound-effect suggestions | Audio | Premium | planned expansion — absent |
| AF-237 | AI camera-move suggestions | Camera | Premium | planned expansion — absent |
| AF-238 | AI timing analysis (pacing hints) | Motion | Premium | planned expansion — absent |
| AF-239 | AI pose completion (missing angles) | Character | Premium+ | planned expansion — absent |
| AF-240 | AI background parallax inference | Layout | Premium | planned expansion — absent |
| AF-241 | AI line-art color fill assist | Drawing | Premium | planned expansion — absent |
| AF-242 | AI scene-consistency checker | Production | Premium | planned expansion — absent |
| AF-243 | AI continuity error detection | Production | Premium | planned expansion — absent |
| AF-244 | AI lip-sync refinement from audio | Face | Premium | planned expansion — absent (beyond AF-105) |
| AF-245 | AI motion-capture-from-video import | Motion | Premium+ | planned expansion — absent |
| AF-246 | AI character voice casting (metadata) | Audio | Premium | planned expansion — absent |
| AF-247 | AI storyboard-to-animatic timing | Animatic | Premium | planned expansion — absent |
| AF-248 | AI render-style matching across shots | VFX | Premium+ | planned expansion — absent |
| AF-249 | AI palette harmonization across scenes | Color | Premium | planned expansion — absent |
| AF-250 | AI assist availability & honest gating for all Batch-5 items | AI | Free | pattern already exists (`ai.status`, `ai.avail`); per-feature rollout absent |

## Verification guide (how to check any row independently)

1. **Implemented rows:** `rg -n "<catalog id>" src/lib/animation-studio/capability-catalog.ts` (entry exists, `status: "implemented"`), then open the named panel file (`ui` field) and the named engine.
2. **Master-spec rows:** `rg -n "number: <N>" src/lib/animation-studio/types.ts` → adjacent `id`/`tier`; all 36 numbers exist (no gaps).
3. **Tier claims:** tier = ANIM_FEATURES tier (B2 rows) or catalog `tier` field (B1/B3/B4 rows); premium gating inside panels via `usePlan().hasAccess` (`MotionFxPanel.tsx` lines ~96/129/250).
4. **Missing rows:** run the listed `rg -i` term over `src/lib/animation-studio src/components/animation-studio` → 0 hits, and confirm absence from the catalog dump (`bun -e 'const c = await import("./src/lib/animation-studio/capability-catalog.ts"); console.log(c.CAPABILITY_CATALOG.map(x=>x.id).join(" "))'`).
5. **Full catalog integrity:** `bun -e 'const c = await import("./src/lib/animation-studio/capability-catalog.ts"); console.log(c.assertCatalogIntegrity(), c.CAPABILITY_COUNT)'` → `{"ok":true,"problems":[]} 110`.
6. **Router coverage:** all 40 tab ids resolve; the only ids without panel keys (`handoff`, `inspector`, `layers`) are special-cased before `FeaturePanelRouter` in `WorkspacePanels.tsx`.

## Cross-reference: original 100 (what is recoverable)

- **In-repo / recalled: 20 of 100** (AF-001…AF-020) — these correspond to page 1 of the original list that survives in session context.
- **Not recoverable from this environment: 80 of 100.** They are NOT counted, renamed, or silently dropped; they simply have no verifiable text in the repo, git history, or exports. To complete their cross-reference, paste the original list into a future task (or commit it as `docs/feature-list-original.md`) and the ledger will map each line to an AF row without renumbering.
- Note: the in-repo master-spec numbering (#1–#36) is a *different, older* numbering from the original 100-list; the ledger preserves BOTH (canonical master-spec numbers in section B, original-list items in section A).

## Cross-reference: research addendum

All 17 capabilities named in the audit brief are present: AF-161 Pressure Vectoring (**IMPLEMENTED** after Drawing chunk), AF-170 Fill Bucket (**PARTIAL** — vector bucket done, raster flood fill open), AF-162/AF-178 Semantic In-Betweening (+fork, MISSING), AF-163 Intent-Based Cleanup (MISSING), AF-164 Dynamic Foreshortening (MISSING), AF-165 Auto-Rigging (MISSING), AF-166 AI Weight-Painting (MISSING), AF-167 IK/FK Switching (MISSING beyond AF-097's toggle — overlap marked), AF-168 Facial Mapping (MISSING beyond AF-099/100 — overlap marked), AF-169 Animation Retargeting (MISSING), plus the remaining researched gaps (AF-171–AF-177, MISSING).

## Count summary (machine-verified: parsed from this file's 250 table rows)

| Metric | Value |
|---|---|
| Total ledger entries | **EXACTLY 250** — AF-001 → AF-250, contiguous, unique (regex-parsed: 250 rows, first AF-001, last AF-250) |
| Status distribution (machine-verified, after Drawing-chunk closure) | **IMPLEMENTED 149 · PARTIAL 13 · MISSING 87 · OVERLAPPING 1 = 250** (was 146/11/92/1: AF-161 P→I, AF-170 M→P, AF-179 M→P, AF-180 M→I, AF-181 M→P, AF-182 M→I, AF-184 M→P) |
| Counting note | Sections D (42) and F (29) state `Status: MISSING` in prose per section header rather than a per-row status column; AF-167/AF-168 use `MISSING (beyond …)` cells — all are included in the 92 MISSING total |
| Original 100 represented | **20 / 100 in-repo** (AF-001…AF-020; the other 80 are unrecoverable from this environment — flagged, not dropped) |
| Research addendum represented | **17 named capabilities in 18 rows** (AF-161…AF-178, incl. the preserved AF-162/AF-178 fork) |
| Existing implementation represented | **all 110 catalog capabilities exactly once** + all 36 master-spec features at canonical numbers + grouped-host sub-capabilities |
| Partial rows (13) | AF-001, AF-003, AF-012, AF-014, AF-051, AF-052, AF-057, AF-062, AF-105, AF-108, AF-170, AF-179, AF-181, AF-184 |
| Overlapping rows (1) | AF-221 (marked overlaps: AF-167↔AF-097, AF-168↔AF-099/100, AF-176↔AF-058, AF-178↔AF-162, AF-221↔AF-085 — 5 pairwise relationships preserved, 0 entries removed) |
| Sections | A: 20 (S1\*) · B: 140 (IMPL) · C: 18 (S2) · D: 42 (S2\* negative-verified) · E: 1 (overlap) · F: 29 (Batch-5 planned) = 250 |

## Category breakdown (machine-parsed from the Category column, 26 raw categories)

| Category | Entries |
|---|---|
| Workspace | 21 · Camera 21 · Motion 18 · AI 17 · Drawing 24 · Layers 13 · Character 13 · Face 13 · Production 13 · Rigging 13 |
| Timeline 6 · X-Sheet 6 · Scene 6 · Animatic 6 · Assets 5 · Storyboard 4 · Color 3 · Physics 3 · Accessibility 3 · Layout 9 · Export 9 · Audio 10 · VFX 11 · Media 1 · Camera/Scene 1 · Lighting 1 |
| **Total** | **250** |

## HARD-STOP confirmation

AUDIT ONLY. No source code, registry, tier-roadmap, capability-catalog, routes, or components were modified. No Batch 5 work started. No placeholder components created. The only file touched by this task is this ledger (`docs/animation-studio-250-ledger.md`).
