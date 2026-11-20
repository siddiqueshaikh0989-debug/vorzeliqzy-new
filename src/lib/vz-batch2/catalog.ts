/**
 * Batch 2 catalogue — S1151–S1300 (150 features).
 * Three names per feature are preserved verbatim; the Easy Name is the UI label.
 * `status` is derived from what actually runs in ./run.ts — a catalogue entry
 * alone never counts as implemented.
 */

export type Vz2Status = "done" | "partial" | "config" | "planned";
export type Vz2CategoryId = 4 | 5 | 6;

export interface Vz2Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  category: Vz2CategoryId;
}

export const VZ2_CATEGORIES: Array<{ id: Vz2CategoryId; name: string; range: string; blurb: string }> = [
  {
    id: 4,
    name: "AI Anime Production Director",
    range: "S1151–S1200",
    blurb: "Script breakdown, continuity, pacing and production planning over your project data.",
  },
  {
    id: 5,
    name: "Motion Capture & Performance Capture",
    range: "S1201–S1250",
    blurb: "Keyframe maths, retargeting, cleanup and clip tooling for captured or hand-authored motion.",
  },
  {
    id: 6,
    name: "Advanced Facial Animation & Expression Capture",
    range: "S1251–S1300",
    blurb: "Blendshape, viseme, gaze and expression tooling that runs on local curve data.",
  },
];

const RAW = `S1151|Neural Anime Production Command Engine|AI Anime Production Director|Anime Director
S1152|Narrative Intelligence and Script Deconstruction Matrix|AI Script Analysis System|Script Analyzer
S1153|Autonomous Story-to-Scene Conversion Engine|Script-to-Scene Generator|Create Scenes
S1154|Dynamic Cinematic Storyboard Synthesis Core|AI Storyboard Generator|Auto Storyboard
S1155|Multi-Character Narrative Continuity Matrix|Character Continuity Manager|Keep Characters Consistent
S1156|Intelligent Anime Shot Composition Engine|AI Shot Composition Assistant|Shot Composer
S1157|Cinematic Camera Language Prediction System|AI Camera Planning Assistant|Camera Planner
S1158|Sequential Scene Continuity Intelligence Engine|Scene Continuity Analyzer|Check Scene Continuity
S1159|Adaptive Anime Art Direction Profiler|Anime Style Consistency Manager|Match Art Style
S1160|Temporal Narrative Rhythm Optimization Core|Scene Pacing Optimizer|Scene Pacing
S1161|Dialogue-Aware Scene Synchronization Matrix|Dialogue-to-Scene Synchronizer|Match Dialogue to Scenes
S1162|Autonomous Environment and Location Architect|AI Environment Planner|Plan Locations
S1163|Spatial Character Blocking Intelligence Engine|Character Blocking Assistant|Place Characters
S1164|Dynamic Action Sequence Choreography Core|AI Action Sequence Planner|Plan Action Scenes
S1165|Autonomous Anime Production Scheduling Matrix|Production Schedule Generator|Production Planner
S1166|Multi-Variant Scene Generation Engine|Alternative Scene Generator|Scene Variations
S1167|Episodic Narrative Architecture Controller|Episode and Sequence Manager|Episode Manager
S1168|Visual Storytelling Intelligence Synthesizer|AI Visual Storytelling Assistant|Storytelling Assistant
S1169|Production Asset Dependency Mapping Core|Production Asset Organizer|Organize Production Assets
S1170|Intelligent Scene Revision and Reconstruction Engine|AI Scene Revision Tool|Revise Scenes
S1171|Anime Character Identity Preservation Matrix|Character Identity Consistency System|Character Consistency
S1172|Environment Continuity and Spatial Memory Engine|Environment Consistency Manager|Keep Locations Consistent
S1173|Cinematic Lens and Shot Selection Intelligence|AI Lens and Shot Recommender|Choose Camera Shots
S1174|Dynamic Multi-Angle Scene Planning Core|Multi-Angle Shot Planner|Plan Multiple Angles
S1175|Narrative Emotion and Mood Direction Engine|Story Emotion Analyzer|Set Scene Mood
S1176|AI Anime Background Composition Synthesizer|AI Background Composition Generator|Create Backgrounds
S1177|Scene Lighting Direction Intelligence Matrix|AI Scene Lighting Planner|Plan Scene Lighting
S1178|Autonomous Character Entrance and Exit Director|Character Entrance and Exit Planner|Character Movement Planner
S1179|Multi-Scene Action Continuity Tracker|Action Continuity Analyzer|Track Action Continuity
S1180|Adaptive Anime Genre Direction Engine|Genre-Aware Production Assistant|Choose Anime Genre
S1181|Narrative Conflict and Resolution Mapping Core|Story Conflict Analyzer|Story Conflict Planner
S1182|Intelligent Shot Duration Allocation Engine|Shot Duration Optimizer|Set Shot Duration
S1183|AI Storyboard Camera Transition Synthesizer|Storyboard Transition Generator|Create Transitions
S1184|Scene-Level Visual Reference Intelligence|Visual Reference Manager|Manage References
S1185|Automated Character Costume Continuity Matrix|Costume Consistency Checker|Match Costumes
S1186|Anime Scene Prop Placement Intelligence|Prop Placement Assistant|Place Props
S1187|Dynamic Scene Complexity Estimation Core|Scene Complexity Analyzer|Check Scene Complexity
S1188|Autonomous Production Task Distribution Engine|Production Task Planner|Assign Production Tasks
S1189|Multi-Episode Story Arc Synchronization Matrix|Story Arc Continuity Manager|Manage Story Arcs
S1190|Intelligent Anime Scene Quality Evaluator|Scene Quality Analyzer|Check Scene Quality
S1191|AI Cinematic Transition Direction Engine|Cinematic Transition Planner|Plan Transitions
S1192|Narrative Reference and Inspiration Mapping Core|Story Reference Organizer|Story References
S1193|Dynamic Scene Layout Reconstruction Engine|Scene Layout Generator|Rebuild Scene Layout
S1194|Character Interaction Blocking Intelligence|Character Interaction Planner|Plan Character Interactions
S1195|Autonomous Anime Production Brief Interpreter|AI Production Brief Analyzer|Understand My Brief
S1196|Scene-to-Animation Handoff Coordination Engine|Scene Animation Handoff Manager|Send Scenes to Animation
S1197|Adaptive Production Budget and Resource Planner|Production Resource Estimator|Estimate Resources
S1198|Cross-Scene Visual Consistency Evaluator|Visual Consistency Checker|Check Visual Consistency
S1199|Complete Anime Episode Assembly Director|AI Episode Assembly Assistant|Assemble Episode
S1200|Master Autonomous Anime Production Director|Integrated AI Anime Direction Workspace|Anime Production Studio
S1201|Neural Human Pose Reconstruction Engine|AI Human Pose Estimation|Detect Body Pose
S1202|Full-Body Motion Capture Intelligence Matrix|Full-Body Motion Tracking|Capture Body Motion
S1203|Volumetric Performance Capture Synthesizer|Performance Capture System|Capture Performance
S1204|Multi-Joint Skeleton Tracking Core|Skeleton Tracking System|Track Skeleton
S1205|Intelligent Motion Retargeting Architecture|Character Motion Retargeting|Transfer Motion
S1206|Adaptive Skeleton Mapping and Alignment Engine|Skeleton Mapping Tool|Map Skeleton
S1207|Temporal Motion Noise Suppression Matrix|Motion Cleanup and Smoothing|Clean Motion
S1208|Dynamic Foot Contact Stabilization Core|Foot Contact Correction System|Fix Foot Sliding
S1209|Spatial Motion Trajectory Reconstruction Engine|Motion Path Editor|Edit Motion Paths
S1210|Multi-Actor Performance Tracking Matrix|Multi-Actor Tracking System|Track Multiple Actors
S1211|Camera-Based Optical Motion Analysis Core|Camera-Based Motion Capture|Capture from Camera
S1212|Real-Time Motion Recording and Playback Engine|Motion Recording System|Record Motion
S1213|Universal Motion Clip Intelligence Library|Motion Clip Library|Motion Library
S1214|Adaptive Motion Blending and Transition Engine|Motion Blending System|Blend Motions
S1215|Temporal Motion Interpolation Synthesizer|Motion Interpolation System|Smooth Motion Transitions
S1216|Animation Curve Extraction Matrix|Motion-to-Curve Converter|Extract Animation Curves
S1217|Performance-to-Character Synchronization Core|Performance Synchronization System|Sync Performance
S1218|Comparative Motion Analysis Intelligence|Motion Comparison Tool|Compare Motions
S1219|Capture Fidelity and Tracking Quality Evaluator|Motion Capture Quality Analyzer|Check Capture Quality
S1220|Universal Character Motion Export Matrix|Character Motion Exporter|Export Motion
S1221|Neural Hand Pose Reconstruction Engine|AI Hand Pose Estimation|Track Hands
S1222|Finger-Level Articulation Tracking Core|Finger Motion Tracking|Track Fingers
S1223|Adaptive Upper-Body Motion Reconstruction|Upper-Body Motion Tracking|Track Upper Body
S1224|Dynamic Lower-Body Movement Analysis Engine|Lower-Body Motion Tracking|Track Legs
S1225|Multi-Camera Motion Synchronization Matrix|Multi-Camera Motion Synchronization|Sync Cameras
S1226|Motion Capture Calibration Intelligence|Motion Capture Calibration System|Calibrate Capture
S1227|Occlusion-Aware Pose Recovery Engine|Occluded Pose Recovery|Recover Hidden Joints
S1228|Motion Skeleton Retargeting Compatibility Core|Skeleton Compatibility Manager|Match Character Rigs
S1229|Adaptive Motion Speed and Timing Controller|Motion Speed Controller|Change Motion Speed
S1230|Motion Loop Continuity Synthesizer|Seamless Motion Loop Generator|Loop Motion
S1231|Physics-Aware Motion Correction Engine|Physics-Based Motion Correction|Correct Motion
S1232|Ground Contact and Balance Analysis Matrix|Ground Contact Analyzer|Check Foot Contact
S1233|Dynamic Motion Layer Separation Core|Motion Layer Separation|Separate Motion Layers
S1234|Performance Gesture Recognition Engine|Gesture Recognition System|Recognize Gestures
S1235|AI Motion Reference Matching Matrix|Motion Reference Matcher|Match Motion Reference
S1236|Motion Capture Session Management Core|Capture Session Manager|Manage Sessions
S1237|Multi-Take Performance Comparison Engine|Performance Take Comparison|Compare Takes
S1238|Adaptive Motion Data Compression Engine|Motion Data Compression|Compress Motion
S1239|Motion Clip Metadata Intelligence Core|Motion Metadata Manager|Motion Details
S1240|Motion Retiming and Time-Warp Engine|Motion Retiming System|Retiming
S1241|Motion Path Smoothing and Jitter Removal|Motion Path Stabilizer|Stabilize Motion
S1242|AI Action Classification and Recognition Matrix|Motion Action Classifier|Recognize Actions
S1243|Motion Capture Confidence Mapping Engine|Pose Confidence Analyzer|Track Confidence
S1244|Motion Data Repair and Missing Frame Reconstruction|Motion Data Recovery System|Repair Motion Data
S1245|Real-Time Motion Preview and Evaluation Core|Live Motion Preview|Preview Motion
S1246|Motion Capture Device Integration Matrix|Capture Device Integration|Connect Capture Devices
S1247|Procedural Motion Reference Generation Engine|Procedural Motion Reference Generator|Generate Motion Reference
S1248|Character-Specific Motion Adaptation Core|Character Motion Adaptation|Adapt Motion to Character
S1249|Unified Motion Capture Pipeline Controller|Motion Capture Pipeline Manager|Motion Pipeline
S1250|Master Professional Motion Capture Studio Engine|Integrated Motion Capture Workspace|Motion Capture Studio
S1251|Neural Facial Landmark Reconstruction Engine|Facial Landmark Detection|Detect Facial Points
S1252|Dynamic Facial Expression Recognition Matrix|Facial Expression Tracking|Track Expressions
S1253|Advanced Blendshape Generation and Control Core|Blendshape Generation and Editing|Create Blendshapes
S1254|Intelligent Facial Rig Architecture Synthesizer|Facial Rigging System|Build Face Rig
S1255|Eye Gaze and Pupil Direction Tracking Engine|Eye Gaze Tracking|Track Eye Movement
S1256|Adaptive Eyebrow Motion Animation Matrix|Eyebrow Animation Controller|Animate Eyebrows
S1257|Jaw and Mouth Articulation Simulation Core|Jaw and Mouth Animation|Animate Mouth
S1258|Neural Dialogue-to-Lip Synchronization Engine|AI Lip-Sync Generator|Automatic Lip-Sync
S1259|Phonetic Viseme Reconstruction Matrix|Phoneme-to-Viseme Converter|Convert Speech to Mouth Shapes
S1260|Emotion-Driven Facial Performance Synthesizer|Emotion-Based Facial Animation|Animate Emotions
S1261|Facial Motion Retargeting Intelligence Engine|Facial Motion Retargeting|Transfer Facial Motion
S1262|Expression Preset and Performance Library|Facial Expression Library|Expression Library
S1263|Temporal Facial Pose Interpolation Core|Facial Pose Interpolation|Smooth Facial Motion
S1264|Asymmetric Expression Control Matrix|Asymmetric Facial Expression Controller|Control Each Side
S1265|Neural Facial Animation Cleanup Engine|Facial Animation Cleanup|Clean Facial Animation
S1266|Dynamic Expression Timing Optimization Core|Expression Timing Controller|Adjust Expression Timing
S1267|Dialogue Performance Synchronization Matrix|Dialogue and Facial Performance Sync|Sync Dialogue
S1268|Real-Time Facial Performance Recording Engine|Facial Performance Recorder|Record Facial Motion
S1269|Facial Identity Consistency Evaluation Core|Facial Consistency Checker|Check Face Consistency
S1270|Universal Facial Animation Export Architecture|Facial Animation Exporter|Export Face Animation
S1271|Micro-Expression Recognition Intelligence|Micro-Expression Detection|Detect Small Expressions
S1272|Eye Blink and Eyelid Animation Controller|Eye Blink Animation System|Animate Blinks
S1273|Advanced Eye Direction and Focus Controller|Eye Direction and Focus Control|Control Eye Focus
S1274|Lip Shape and Mouth Pose Library Engine|Mouth Shape Library|Mouth Shape Library
S1275|Tongue and Oral Articulation Animation Core|Tongue Animation System|Animate Tongue
S1276|Facial Muscle Deformation Simulation Matrix|Facial Muscle Deformation System|Face Muscle Controls
S1277|Skin Compression and Stretch Deformation Engine|Facial Skin Deformation System|Skin Movement
S1278|Cheek and Jaw Volume Preservation Core|Facial Volume Preservation|Preserve Face Shape
S1279|Expression-to-Blendshape Mapping Engine|Expression-to-Blendshape Mapping|Map Expressions
S1280|Multi-Expression Layer Blending Matrix|Facial Expression Layer Blending|Blend Expressions
S1281|AI Facial Reference Analysis Synthesizer|Facial Reference Analyzer|Analyze Face Reference
S1282|Facial Capture Calibration and Alignment Core|Facial Capture Calibration|Calibrate Face Capture
S1283|Multi-View Facial Performance Reconstruction|Multi-View Facial Capture|Capture from Multiple Views
S1284|Occlusion-Aware Facial Landmark Recovery Engine|Facial Landmark Recovery|Recover Hidden Face Points
S1285|Facial Motion Noise and Jitter Suppression|Facial Motion Stabilizer|Stabilize Face Motion
S1286|Head Pose and Facial Orientation Tracking|Head Pose Tracking|Track Head Movement
S1287|Facial Expression Transition Synthesis Engine|Expression Transition Generator|Create Expression Transitions
S1288|Character Emotion Performance Direction Core|Character Emotion Controller|Direct Character Emotions
S1289|AI Voice-Driven Facial Performance Engine|Voice-Driven Facial Animation|Animate Face from Voice
S1290|Facial Dialogue Timing and Phoneme Alignment|Phoneme Timing Alignment System|Match Mouth Timing
S1291|Facial Performance Take Comparison Matrix|Facial Take Comparison Tool|Compare Facial Takes
S1292|Facial Animation Layer and Curve Editor|Facial Animation Curve Editor|Edit Face Curves
S1293|Facial Rig Symmetry and Correction Engine|Facial Rig Symmetry Controller|Fix Face Symmetry
S1294|Procedural Facial Expression Variation Synthesizer|Procedural Expression Generator|Generate Expressions
S1295|Facial Performance Quality Evaluation Matrix|Facial Performance Quality Analyzer|Check Face Animation
S1296|Facial Animation Retiming and Time-Warp Engine|Facial Animation Retiming|Retiming Face Motion
S1297|Character-Specific Expression Adaptation Core|Character Expression Adaptation|Adapt Expressions
S1298|Facial Animation Session and Take Manager|Facial Capture Session Manager|Manage Facial Takes
S1299|Unified Facial Animation Production Pipeline|Facial Animation Pipeline Manager|Face Animation Pipeline
S1300|Master Advanced Facial Animation Studio Engine|Professional Facial Animation Workspace|Facial Animation Studio`;

export const VZ2_FEATURES: Vz2Feature[] = RAW.split("\n").map((line) => {
  const [id, original, professional, easy] = line.split("|");
  const number = Number(id!.slice(1));
  return {
    id: id!,
    original: original!,
    professional: professional!,
    easy: easy!,
    category: (number <= 1200 ? 4 : number <= 1250 ? 5 : 6) as Vz2CategoryId,
  };
});

/** Features whose maths genuinely runs in ./run.ts. */
export const DONE_IDS = new Set<string>([
  // Director — text / structure analysis
  "S1152", "S1153", "S1155", "S1158", "S1160", "S1161", "S1165", "S1175", "S1181",
  "S1182", "S1187", "S1190", "S1195", "S1197", "S1198", "S1199",
  // Motion — keyframe maths
  "S1205", "S1206", "S1207", "S1208", "S1209", "S1214", "S1215", "S1216", "S1218",
  "S1204", "S1217", "S1219", "S1229", "S1230", "S1232", "S1238", "S1239", "S1240", "S1241", "S1243", "S1244",
  // Face — blendshape / viseme maths
  "S1251", "S1253", "S1255", "S1259", "S1263", "S1264", "S1265", "S1272", "S1273",
  "S1279", "S1280", "S1285", "S1287", "S1292", "S1293", "S1294", "S1296", "S1300",
  // Batch C — director plan/storyboard/schedule rows that commit or export
  "S1154", "S1167", "S1183", "S1184", "S1188", "S1193",
  // Batch C — motion-capture rows that bake clips or export a real file
  "S1212", "S1213", "S1226", "S1231", "S1233", "S1237", "S1242", "S1245", "S1247", "S1248", "S1249",
  // Batch C — facial rows that write rig controls, expressions, cues or files
  "S1254", "S1256", "S1257", "S1258", "S1262", "S1270", "S1274", "S1281", "S1286", "S1290", "S1291",
  "S1297", "S1298", "S1299",
]);

/** Wired to real data but missing a capability (UI commit, export, library sync). */
export const PARTIAL_IDS = new Set<string>([]);

/** Requires an AI provider, capture hardware or an ML model that is not installed. */
export const CONFIG_IDS = new Set<string>([
  "S1151", "S1156", "S1157", "S1159", "S1162", "S1163", "S1164", "S1166", "S1168", "S1169",
  "S1170", "S1171", "S1172", "S1173", "S1174", "S1176", "S1177", "S1178", "S1179", "S1180",
  "S1185", "S1186", "S1189", "S1191", "S1192", "S1194", "S1196", "S1200",
  "S1201", "S1202", "S1203", "S1210", "S1211", "S1220", "S1221", "S1222", "S1223", "S1224",
  "S1225", "S1227", "S1228", "S1234", "S1235", "S1236", "S1246", "S1250",
  "S1252", "S1260", "S1261", "S1266", "S1267", "S1268", "S1269", "S1271", "S1275", "S1276",
  "S1277", "S1278", "S1282", "S1283", "S1284", "S1288", "S1289", "S1295",
]);

export const STATUS_LABEL: Record<Vz2Status, string> = {
  done: "Ready",
  partial: "Partial",
  config: "Needs AI key",
  planned: "Planned",
};

export function vz2Status(id: string): Vz2Status {
  if (DONE_IDS.has(id)) return "done";
  if (PARTIAL_IDS.has(id)) return "partial";
  if (CONFIG_IDS.has(id)) return "config";
  return "planned";
}

export function vz2ByCategory(category: Vz2CategoryId): Vz2Feature[] {
  return VZ2_FEATURES.filter((f) => f.category === category);
}

export function searchVz2(features: Vz2Feature[], query: string): Vz2Feature[] {
  const q = query.trim().toLowerCase();
  if (!q) return features;
  return features.filter(
    (f) =>
      f.id.toLowerCase().includes(q) ||
      f.easy.toLowerCase().includes(q) ||
      f.professional.toLowerCase().includes(q) ||
      f.original.toLowerCase().includes(q),
  );
}

export function vz2StatusCounts(features: Vz2Feature[]): Record<Vz2Status, number> {
  const counts: Record<Vz2Status, number> = { done: 0, partial: 0, config: 0, planned: 0 };
  for (const f of features) counts[vz2Status(f.id)]++;
  return counts;
}
