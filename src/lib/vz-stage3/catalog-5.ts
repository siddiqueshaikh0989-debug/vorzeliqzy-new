/** Batch 3, stages 6–10 — S626–S750 (timeline, graph, X-sheet, layers, mocap, cycles). */
import type { Stage3Feature } from "./catalog";

export const STAGE3E_FEATURES: Stage3Feature[] = [
  { id: "S626", original: "1000 FPS Sub-Frame Motion Graph Editor", professional: "High-Precision Sub-Frame Motion Graph Editor", easy: "Motion Graph Editor", status: "done", note: "Sub-frame keys are stored exactly and the stage steps and samples at up to 1,000 fps; the curve editor draws at screen resolution." },
  { id: "S627", original: "Non-Linear Bezier Tangent Curve Sculptor", professional: "Advanced Bézier Tangent Curve Editor", easy: "Curve Sculptor", status: "done" },
  { id: "S628", original: "Multi-Channel Animation Dope Sheet", professional: "Multi-Channel Animation Dope Sheet Editor", easy: "Dope Sheet", status: "done" },
  { id: "S629", original: "Authentic Anime Exposure Sheet Manager", professional: "Anime Exposure Sheet Timing Manager", easy: "Anime X-Sheet", status: "done" },
  { id: "S630", original: "Real-Time Vector Frame-by-Frame Engine", professional: "Real-Time Vector Frame Animation System", easy: "Vector Frame Animator", status: "partial", note: "Sub-frame keys are real; there is no real-time vector raster engine." },
  { id: "S631", original: "Multi-Frame Color-Coded Onion Skins", professional: "Color-Coded Multi-Frame Onion Skin System", easy: "Onion Skin Colors", status: "done" },
  { id: "S632", original: "Sub-Frame Motion Retiming & Time-Warp Mesh", professional: "Sub-Frame Motion Retiming System", easy: "Motion Time Warp", status: "done", note: "Retimes sub-frame keys; there is no mesh warp." },
  { id: "S633", original: "Layered Animation Blending Core", professional: "Layered Animation Blend Engine", easy: "Animation Layer Mixer", status: "done" },
  { id: "S634", original: "Viewport 3D Motion Path Manipulator", professional: "3D Viewport Motion Path Editor", easy: "3D Motion Paths", status: "done", note: "Anchors carry a depth and the 3D viewport draws the lifted path; the 2D stage keeps its own guide." },
  { id: "S635", original: "Multi-Format MoCap Cleanup & Retargeter", professional: "Multi-Format Motion Capture Cleanup and Retargeting", easy: "MoCap Cleaner", status: "done", note: "Parses BVH/JSON/CSV, removes capture gaps and spikes, retargets the clip and bakes bone keys; FBX is not parsed." },
  { id: "S636", original: "Cross-Rig Animation Pose Transmuter", professional: "Cross-Rig Animation Pose Transfer System", easy: "Cross-Rig Pose Transfer", status: "done", note: "Transfers a saved pose between rigs with a rest-relative world solve and per-bone mapping review." },
  { id: "S637", original: "Automated Walk/Run Cycle Sculptor", professional: "Procedural Walk and Run Cycle Editor", easy: "Walk & Run Builder", status: "done" },
  { id: "S638", original: "Non-Euclidean Spatial Deformation Cage", professional: "Spatial Mesh Deformation Cage System", easy: "Deformation Cage", status: "partial", note: "Deforms vector path points; no mesh cage." },
  { id: "S639", original: "Volumetric Bend, Twist & Stretch Deformers", professional: "Bend, Twist and Stretch Deformation Toolkit", easy: "Mesh Deformers", status: "partial", note: "Vector-path deformation only." },
  { id: "S640", original: "Sub-Frame Keyframe Interpolation Core", professional: "Sub-Frame Keyframe Interpolation Engine", easy: "Keyframe Interpolator", status: "done" },
  { id: "S641", original: "Bezier Curve Tangent Manipulator", professional: "Bézier Curve Tangent Editor", easy: "Tangent Editor", status: "done" },
  { id: "S642", original: "Dope Sheet Channel Grouping Tool", professional: "Dope Sheet Channel Group Manager", easy: "Channel Groups", status: "done" },
  { id: "S643", original: "Traditional X-Sheet Timing Editor", professional: "Traditional Animation Exposure Sheet Editor", easy: "X-Sheet Editor", status: "done" },
  { id: "S644", original: "Vector Brush Frame-by-Frame Canvas", professional: "Frame-by-Frame Vector Drawing Canvas", easy: "Vector Animation Canvas", status: "partial", note: "Vector shape inbetweening only; no brush canvas." },
  { id: "S645", original: "Layered Onion Skinning Visualizer", professional: "Layered Onion Skin Visualization System", easy: "Onion Skin Viewer", status: "done" },
  { id: "S646", original: "Motion Curve Retiming Tool", professional: "Animation Motion Curve Retiming System", easy: "Motion Retiming", status: "done" },
  { id: "S647", original: "Non-Destructive Animation Layer Blender", professional: "Non-Destructive Animation Layer Blending System", easy: "Layer Blender", status: "done" },
  { id: "S648", original: "Motion Path Viewport Guide", professional: "Viewport Motion Path Guide System", easy: "Motion Path Guide", status: "done" },
  { id: "S649", original: "MoCap Glitch & Noise Cleaner", professional: "Motion Capture Noise and Glitch Removal", easy: "MoCap Cleaner", status: "done", note: "Cleans an imported capture clip (gap fill, smoothing, spike removal) and saves the cleaned copy; FBX is not parsed." },
  { id: "S650", original: "Cross-Rig Pose Transfer Tool", professional: "Cross-Rig Pose Transfer System", easy: "Pose Transfer", status: "done", note: "Transfers a saved pose across rigs with a rest-relative solve and lists low-confidence pairs." },
  { id: "S651", original: "Walk Cycle Generator Engine", professional: "Procedural Walk Cycle Generator", easy: "Walk Cycle Maker", status: "done" },
  { id: "S652", original: "Deformation Lattice Builder", professional: "Mesh Deformation Lattice Builder", easy: "Lattice Builder", status: "partial", note: "Lattice warp on vector paths only." },
  { id: "S653", original: "Volumetric Mesh Deformer Suite", professional: "Advanced Mesh Deformation Toolkit", easy: "Mesh Deform Tools", status: "partial", note: "Vector-path deformation only." },
  { id: "S654", original: "Timeline Keyframe Snapping System", professional: "Timeline Keyframe Snap Engine", easy: "Keyframe Snap", status: "done" },
  { id: "S655", original: "Multi-Track Animation Sequencer", professional: "Multi-Track Animation Sequencing System", easy: "Animation Sequencer", status: "done" },
  { id: "S656", original: "Sub-Frame Step Interpolator", professional: "Sub-Frame Step Interpolation Engine", easy: "Step Interpolator", status: "done" },
  { id: "S657", original: "Motion Tangent Control Suite", professional: "Animation Motion Tangent Controller", easy: "Tangent Controls", status: "done" },
  { id: "S658", original: "Dope Sheet Keyframe Selector", professional: "Dope Sheet Keyframe Selection System", easy: "Keyframe Selector", status: "done" },
  { id: "S659", original: "Exposure Sheet Sync Tool", professional: "Exposure Sheet Synchronization System", easy: "X-Sheet Sync", status: "done" },
  { id: "S660", original: "Frame-by-Frame Raster Engine", professional: "Raster Frame Animation Engine", easy: "Raster Animator", status: "partial", note: "Keys and timing only; no raster paint engine." },
  { id: "S661", original: "Multi-Layer Onion Skin Engine", professional: "Multi-Layer Onion Skin System", easy: "Onion Skin Layers", status: "done" },
  { id: "S662", original: "Sub-Frame Velocity Adjuster", professional: "Sub-Frame Animation Velocity Controller", easy: "Motion Speed Adjuster", status: "done" },
  { id: "S663", original: "Animation Layer Masking Tool", professional: "Animation Layer Masking System", easy: "Layer Mask", status: "partial", note: "Opacity acts as a mix; there is no mask channel." },
  { id: "S664", original: "Motion Trail Geometry Visualizer", professional: "Motion Trail Geometry Visualization", easy: "Motion Trail Viewer", status: "done" },
  { id: "S665", original: "MoCap Skeleton Retargeter", professional: "Motion Capture Skeleton Retargeting System", easy: "Skeleton Retargeter", status: "done", note: "Retargets every mapped capture joint onto the rig and bakes the clip into character keys." },
  { id: "S666", original: "Pose Library Morphing Tool", professional: "Pose Library Morphing System", easy: "Pose Morph", status: "done" },
  { id: "S667", original: "Run Cycle Generator Core", professional: "Procedural Run Cycle Generator", easy: "Run Cycle Maker", status: "done" },
  { id: "S668", original: "Deformation Cage Sculptor", professional: "Mesh Deformation Cage Sculpting Tool", easy: "Cage Sculptor", status: "partial", note: "Vector-path lattice warp only." },
  { id: "S669", original: "Bend & Twist Deformer Engine", professional: "Bend and Twist Mesh Deformation Engine", easy: "Bend & Twist", status: "partial", note: "Vector-path deformation only." },
  { id: "S670", original: "Sub-Frame Keyframe Creator", professional: "Sub-Frame Keyframe Creation System", easy: "Keyframe Creator", status: "done" },
  { id: "S671", original: "Bezier Curve Handles Engine", professional: "Bézier Curve Handle Editing System", easy: "Curve Handles", status: "done" },
  { id: "S672", original: "Dope Sheet Keyframe Pruner", professional: "Dope Sheet Keyframe Cleanup System", easy: "Keyframe Cleaner", status: "done" },
  { id: "S673", original: "X-Sheet Frame Hold Tool", professional: "Exposure Sheet Frame Hold System", easy: "Frame Hold", status: "done" },
  { id: "S674", original: "Vector Stroke Inbetweening Tool", professional: "Vector Stroke Inbetween Generation System", easy: "Stroke Inbetween", status: "partial", note: "Vector path inbetweening; raster strokes are not traced." },
  { id: "S675", original: "Onion Skin Color Coding Suite", professional: "Onion Skin Color Management System", easy: "Onion Skin Colors", status: "done" },
  { id: "S676", original: "Time-Warp Curve Editor", professional: "Animation Time-Warp Curve Editor", easy: "Time-Warp Editor", status: "done" },
  { id: "S677", original: "Layer Blending Mode Selector", professional: "Animation Layer Blend Mode Manager", easy: "Blend Modes", status: "done" },
  { id: "S678", original: "Motion Path Constraint Engine", professional: "Motion Path Constraint System", easy: "Motion Path Constraint", status: "done" },
  { id: "S679", original: "MoCap Noise Reduction Filter", professional: "Motion Capture Noise Reduction Filter", easy: "MoCap Noise Filter", status: "done", note: "Removes capture spikes and gaps from a stored clip and saves the cleaned copy." },
  { id: "S680", original: "Pose Transfer Alignment Core", professional: "Pose Transfer Alignment System", easy: "Pose Alignment", status: "done", note: "Aligns a saved pose onto another rig with a rest-relative world solve." },
  { id: "S681", original: "Action Cycle Generator Engine", professional: "Procedural Action Cycle Generator", easy: "Action Cycle Maker", status: "done" },
  { id: "S682", original: "Mesh Warp Deformer Core", professional: "Mesh Warping Deformation System", easy: "Mesh Warp", status: "partial", note: "Vector-path warp only." },
  { id: "S683", original: "Stretch & Taper Deformer Tool", professional: "Stretch and Taper Mesh Deformer", easy: "Stretch & Taper", status: "partial", note: "Vector-path deformation only." },
  { id: "S684", original: "Keyframe Sub-Frame Quantizer", professional: "Sub-Frame Keyframe Quantization System", easy: "Keyframe Quantizer", status: "done" },
  { id: "S685", original: "Curve Tangent Weight Editor", professional: "Animation Curve Tangent Weight Editor", easy: "Tangent Weight", status: "done" },
  { id: "S686", original: "Dope Sheet Group Selector", professional: "Dope Sheet Group Selection Manager", easy: "Group Selector", status: "done" },
  { id: "S687", original: "X-Sheet Timing Synchronization Core", professional: "Exposure Sheet Timing Synchronization Engine", easy: "X-Sheet Timing Sync", status: "done" },
  { id: "S688", original: "Vector Drawing Frame Engine", professional: "Vector Frame Drawing System", easy: "Vector Frame Tool", status: "partial", note: "Creates vector inbetweens; no drawing frame canvas." },
  { id: "S689", original: "Onion Skin Layer Manager", professional: "Onion Skin Layer Management System", easy: "Onion Skin Manager", status: "done" },
  { id: "S690", original: "Motion Retiming Curve Engine", professional: "Animation Motion Retiming Curve Engine", easy: "Retiming Curves", status: "done" },
  { id: "S691", original: "Animation Layer Opacity Mixer", professional: "Animation Layer Opacity Control System", easy: "Layer Opacity", status: "done" },
  { id: "S692", original: "Motion Trail Path Editor", professional: "Motion Trail Path Editing System", easy: "Trail Editor", status: "done" },
  { id: "S693", original: "MoCap Data Import Suite", professional: "Motion Capture Data Import System", easy: "MoCap Import", status: "done", note: "Imports BVH, JSON and CSV capture clips with hierarchy, frame and channel validation and stores them on the project; FBX is not parsed." },
  { id: "S694", original: "Pose Library Comparison Tool", professional: "Character Pose Comparison System", easy: "Compare Poses", status: "done" },
  { id: "S695", original: "Combat Cycle Builder Core", professional: "Procedural Combat Animation Cycle Builder", easy: "Combat Cycle Maker", status: "done" },
  { id: "S696", original: "Free-Form Deformation Lattice", professional: "Free-Form Mesh Deformation System", easy: "Free-Form Deformer", status: "partial", note: "Vector-path deformation only." },
  { id: "S697", original: "Taper & Flare Deformer Engine", professional: "Taper and Flare Mesh Deformation Engine", easy: "Taper & Flare", status: "partial", note: "Vector-path deformation only." },
  { id: "S698", original: "Sub-Frame Keyframe Editor", professional: "Sub-Frame Keyframe Editing System", easy: "Sub-Frame Editor", status: "done" },
  { id: "S699", original: "Bezier Handle Alignment Tool", professional: "Bézier Handle Alignment System", easy: "Handle Align", status: "done" },
  { id: "S700", original: "Dope Sheet Channel Filter", professional: "Dope Sheet Channel Filtering System", easy: "Channel Filter", status: "done" },
  { id: "S701", original: "X-Sheet Exposure Controller", professional: "Exposure Sheet Timing Controller", easy: "Exposure Controller", status: "done" },
  { id: "S702", original: "Vector Line Inbetweening Core", professional: "Vector Line Inbetween Generation Engine", easy: "Line Inbetween", status: "partial", note: "Vector path inbetweening only." },
  { id: "S703", original: "Onion Skin Range Controller", professional: "Onion Skin Frame Range Controller", easy: "Onion Range", status: "done" },
  { id: "S704", original: "Time-Remapping Curve Suite", professional: "Animation Time Remapping Curve Toolkit", easy: "Time Remapping", status: "done" },
  { id: "S705", original: "Animation Layer Mask Blender", professional: "Animation Layer Mask Blending System", easy: "Layer Mask Mixer", status: "partial", note: "Opacity mix only; no mask channel." },
  { id: "S706", original: "Motion Path Target Tool", professional: "Motion Path Target Controller", easy: "Path Target", status: "done" },
  { id: "S707", original: "MoCap Retargeting Matcher", professional: "Motion Capture Retargeting Matcher", easy: "MoCap Matcher", status: "done", note: "Matches clip joints to rig bones by name, role and side, then stores the mapping for retargeting." },
  { id: "S708", original: "Pose Morphing Interpolator", professional: "Character Pose Morph Interpolation Engine", easy: "Pose Morphing", status: "done" },
  { id: "S709", original: "Gait Cycle Synthesizer Core", professional: "Procedural Gait Cycle Generator", easy: "Gait Cycle Maker", status: "done" },
  { id: "S710", original: "Deformation Grid Sculptor", professional: "Mesh Deformation Grid Sculpting System", easy: "Deformation Grid", status: "partial", note: "Vector-path grid warp only." },
  { id: "S711", original: "Volumetric Deformer Engine", professional: "Advanced Mesh Volume Deformation Engine", easy: "Volume Deformer", status: "partial", note: "Vector-path deformation only." },
  { id: "S712", original: "Keyframe Time Shifter Tool", professional: "Keyframe Time Offset Editor", easy: "Keyframe Time Shift", status: "done" },
  { id: "S713", original: "Curve Tangent Smoother", professional: "Animation Curve Tangent Smoothing System", easy: "Tangent Smoother", status: "done" },
  { id: "S714", original: "Dope Sheet Marker Tool", professional: "Dope Sheet Marker Management System", easy: "Timeline Markers", status: "done" },
  { id: "S715", original: "X-Sheet Audio Track Sync", professional: "Exposure Sheet Audio Synchronization System", easy: "Audio Sync", status: "done" },
  { id: "S716", original: "Vector Canvas Brush Engine", professional: "Vector Animation Canvas Brush System", easy: "Vector Brush", status: "partial", note: "Vector shape inbetweening only." },
  { id: "S717", original: "Onion Skin Opacity Slider", professional: "Onion Skin Opacity Controller", easy: "Onion Opacity", status: "done" },
  { id: "S718", original: "Motion Retiming Graph Tool", professional: "Motion Retiming Graph Editor", easy: "Retiming Graph", status: "done" },
  { id: "S719", original: "Animation Layer Group Tool", professional: "Animation Layer Group Management System", easy: "Layer Groups", status: "done" },
  { id: "S720", original: "Motion Trail Precision Tool", professional: "Motion Trail Precision Editor", easy: "Trail Precision", status: "done" },
  { id: "S721", original: "MoCap Data Cleaner Mesh", professional: "Motion Capture Data Cleanup System", easy: "MoCap Data Cleaner", status: "done", note: "Smooths and de-spikes an imported clip's channels and saves the cleaned copy." },
  { id: "S722", original: "Pose Library Synchronizer", professional: "Character Pose Library Synchronization System", easy: "Pose Sync", status: "done" },
  { id: "S723", original: "Dance Cycle Builder Engine", professional: "Procedural Dance Animation Cycle Builder", easy: "Dance Cycle Maker", status: "done" },
  { id: "S724", original: "Lattice Deformer Core Mesh", professional: "Lattice-Based Mesh Deformation Engine", easy: "Lattice Deformer", status: "partial", note: "Vector-path lattice only." },
  { id: "S725", original: "Twist Deformer Tool", professional: "Mesh Twist Deformation System", easy: "Twist Deformer", status: "partial", note: "Vector-path deformation only." },
  { id: "S726", original: "Sub-Frame Keyframe Creator", professional: "Sub-Frame Keyframe Creation System", easy: "Keyframe Creator", status: "done" },
  { id: "S727", original: "Bezier Curve Handles Core", professional: "Bézier Curve Handle Editing Engine", easy: "Curve Handles", status: "done" },
  { id: "S728", original: "Dope Sheet Keyframe Pruner", professional: "Dope Sheet Keyframe Cleanup System", easy: "Keyframe Cleaner", status: "done" },
  { id: "S729", original: "X-Sheet Frame Hold Core", professional: "Exposure Sheet Frame Hold Engine", easy: "Frame Hold", status: "done" },
  { id: "S730", original: "Vector Stroke Inbetweening", professional: "Vector Stroke Inbetween Generation System", easy: "Stroke Inbetween", status: "partial", note: "Vector path inbetweening only." },
  { id: "S731", original: "Onion Skin Color Coding Tool", professional: "Onion Skin Color Coding System", easy: "Onion Skin Colors", status: "done" },
  { id: "S732", original: "Time-Warp Curve Core Mesh", professional: "Animation Time-Warp Curve Engine", easy: "Time-Warp Curve", status: "done" },
  { id: "S733", original: "Layer Blending Mode Selector", professional: "Animation Layer Blend Mode Manager", easy: "Blend Modes", status: "done" },
  { id: "S734", original: "Motion Path Constraint Tool", professional: "Motion Path Constraint System", easy: "Path Constraint", status: "done" },
  { id: "S735", original: "MoCap Noise Reduction Filter", professional: "Motion Capture Noise Reduction System", easy: "MoCap Noise Filter", status: "done", note: "Removes capture spikes and fills gaps on a stored clip." },
  { id: "S736", original: "Pose Transfer Alignment Mesh", professional: "Pose Transfer Alignment System", easy: "Pose Alignment", status: "done", note: "Transfers a saved pose between rigs with a rest-relative solve." },
  { id: "S737", original: "Action Cycle Generator Core", professional: "Procedural Action Cycle Generator", easy: "Action Cycle Maker", status: "done" },
  { id: "S738", original: "Mesh Warp Deformer Engine", professional: "Mesh Warping Deformation Engine", easy: "Mesh Warp", status: "partial", note: "Vector-path warp only." },
  { id: "S739", original: "Stretch & Taper Deformer Tool", professional: "Stretch and Taper Mesh Deformation System", easy: "Stretch & Taper", status: "partial", note: "Vector-path deformation only." },
  { id: "S740", original: "Keyframe Sub-Frame Quantizer", professional: "Sub-Frame Keyframe Quantization System", easy: "Keyframe Quantizer", status: "done" },
  { id: "S741", original: "Curve Tangent Weight Editor", professional: "Animation Curve Tangent Weight Editor", easy: "Tangent Weight", status: "done" },
  { id: "S742", original: "Dope Sheet Group Selector", professional: "Dope Sheet Group Selection Manager", easy: "Group Selector", status: "done" },
  { id: "S743", original: "X-Sheet Timing Synchronization", professional: "Exposure Sheet Timing Synchronization System", easy: "X-Sheet Sync", status: "done" },
  { id: "S744", original: "Vector Drawing Frame Core", professional: "Vector Frame Drawing Engine", easy: "Vector Frame Tool", status: "partial", note: "Vector inbetween only; no frame canvas." },
  { id: "S745", original: "Onion Skin Layer Manager", professional: "Onion Skin Layer Management System", easy: "Onion Skin Manager", status: "done" },
  { id: "S746", original: "Motion Retiming Curve Core", professional: "Animation Motion Retiming Curve Engine", easy: "Retiming Curves", status: "done" },
  { id: "S747", original: "Animation Layer Opacity Mixer", professional: "Animation Layer Opacity Control System", easy: "Layer Opacity", status: "done" },
  { id: "S748", original: "Motion Trail Path Editor", professional: "Motion Trail Path Editing System", easy: "Trail Editor", status: "done" },
  { id: "S749", original: "MoCap Data Import Engine", professional: "Motion Capture Data Import Engine", easy: "MoCap Import", status: "done", note: "Imports BVH, JSON and CSV capture clips with full validation and stores them on the project." },
  { id: "S750", original: "Pose Library Comparison Tool", professional: "Character Pose Comparison System", easy: "Compare Poses", status: "done" },
];

/**
 * Group E — the vector rows implemented in `src/lib/vz-shapekey/`: the deformer
 * stack edits the layer's anchors through stored lattice/parametric deformers,
 * and the inbetween engine blends two drawings into stored vector frames.
 */
const VECTOR_DEFORM_IDS = [
  "S638", "S639", "S652", "S653", "S668", "S669", "S682", "S683",
  "S696", "S697", "S710", "S711", "S724", "S725", "S738", "S739",
];
const VECTOR_INBETWEEN_IDS = ["S702", "S716", "S730"];
const DEFORM_NOTE =
  "Deforms the layer's vector anchors through a stored deformer/lattice stack evaluated when the canvas draws; this is 2D vector geometry, not a 3D surface mesh.";
const INBETWEEN_NOTE =
  "Blends the layer's two vector drawings into stored inbetweens and vector frames; raster cels are not traced.";
for (const feature of STAGE3E_FEATURES) {
  if (VECTOR_DEFORM_IDS.includes(feature.id)) {
    feature.status = "done";
    feature.note = DEFORM_NOTE;
  } else if (VECTOR_INBETWEEN_IDS.includes(feature.id)) {
    feature.status = "done";
    feature.note = INBETWEEN_NOTE;
  }
}

/**
 * Group F — the raster paint / cel canvas rows implemented in `src/lib/vz-cel/`:
 * real cel pixels (brush, paint, flood/region fill), per-frame 8-bit mask
 * channels, puppet pins and vector frames, all rasterised on the CPU.
 */
const CEL_FRAME_NOTES: Record<string, string> = {
  S630: "Stores the layer's drawings as vector frames and rasterises the sequence on demand with the CPU rasteriser; there is no real-time vector playback loop.",
  S644: "Paints a vector brush stroke on a chosen frame and bakes that frame to a cel; the stroke stays vector and the cel is its CPU raster.",
  S660: "Paints, erases and reports real pixels in the shot's raster cels through the project's brush sampler with size, opacity and pressure; each run adds a stroke, and there is no GPU paint path or separate undo stack.",
  S663: "Writes an 8-bit mask channel per cel (rect/ellipse, feather, invert) and clips the cel where it is drawn, so stored pixels are not cut destructively.",
  S674: "Traces the cels' ink into vector contours (pixel boundaries simplified with RDP) and blends them into an inbetween frame; it is a real raster→vector trace, not curve fitting or a semantic vectoriser.",
  S688: "Copies the evaluated drawing onto another vector frame and rasterises it, leaving the source frame untouched.",
  S705: "Blends two mask channels (add/subtract/intersect) with feathering and clips the cel at draw time, deriving the base channel from the ink bounds when none was stored.",
  S744: "Renders a vector frame to a cel so the timeline and the export show exactly what the vector frame draws.",
};
for (const feature of STAGE3E_FEATURES) {
  const note = CEL_FRAME_NOTES[feature.id];
  if (!note) continue;
  feature.status = "done";
  feature.note = note;
}

export const STAGE3E_BY_ID = new Map(STAGE3E_FEATURES.map((feature) => [feature.id, feature]));
