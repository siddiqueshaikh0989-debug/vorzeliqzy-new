/**
 * Batch 3 catalogue — S1301–S1450 (150 features).
 *
 * Three names per feature are preserved verbatim from the master list. The
 * Easy Name is the visible UI label; the professional and original names stay
 * available in the registry and in the panel's detail view.
 *
 * `status` is derived from what actually runs in ./run.ts on project data. A
 * catalogue entry, a card or a button never counts as implemented.
 */

export type Vz3Status = "done" | "partial" | "config" | "planned";
export type Vz3CategoryId = 7 | 8 | 9;

export interface Vz3Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  category: Vz3CategoryId;
}

export const VZ3_CATEGORIES: Array<{ id: Vz3CategoryId; name: string; range: string; blurb: string }> = [
  {
    id: 7,
    name: "Professional Node Compositing",
    range: "S1301–S1350",
    blurb: "Real pixel operators — blur, keying, grades, mattes, HDR and a node graph — run on frames decoded from your project.",
  },
  {
    id: 8,
    name: "Rotoscoping & Camera Tracking",
    range: "S1351–S1400",
    blurb: "Normalised cross-correlation tracking, mask propagation, homography solving and mask maths on your footage.",
  },
  {
    id: 9,
    name: "Sound & Music Production",
    range: "S1401–S1450",
    blurb: "Biquad EQ, compression, reverb, loudness and onset analysis over the project's own audio tracks.",
  },
];

const RAW = `S1301|Neural Node Graph Composition Matrix|Node-Based Compositing Engine|Node Compositor
S1302|Dynamic Multi-Layer Image Processing Core|Multi-Layer Compositing System|Layer Compositing
S1303|Spectral Color Correction Intelligence Engine|Advanced Color Correction|Color Correction
S1304|Adaptive Alpha Channel Manipulation Matrix|Alpha Channel Processing|Alpha Controls
S1305|Volumetric Light Integration Synthesizer|Volumetric Lighting Compositor|Light Rays
S1306|Neural Matte Extraction and Refinement Engine|AI Matte Extraction|Smart Matte
S1307|Dynamic Mask Tracking and Propagation Core|Mask Tracking System|Track Masks
S1308|Procedural Blur and Depth Processing Matrix|Blur and Depth Effects|Blur Effects
S1309|Multi-Pass Render Layer Reconstruction Engine|Multi-Pass Render Compositor|Render Layers
S1310|High-Dynamic-Range Image Fusion Core|HDR Image Compositing|HDR Compositing
S1311|Neural Image Denoising and Restoration Engine|AI Image Denoising|Remove Image Noise
S1312|Dynamic Glow and Optical Bloom Synthesizer|Glow and Bloom Effects|Glow Effects
S1313|Advanced Chromatic Aberration Correction Matrix|Chromatic Aberration Effects|Color Fringing
S1314|Procedural Lens Distortion Processing Engine|Lens Distortion Correction|Fix Lens Distortion
S1315|Neural Image Relighting Architecture|AI Image Relighting|Relight Scene
S1316|Dynamic Shadow Integration Core|Shadow Compositing System|Add Realistic Shadows
S1317|Multi-Source Image Blending Matrix|Multi-Source Image Blending|Blend Images
S1318|Advanced Edge Refinement Intelligence Engine|Edge Refinement Tool|Refine Edges
S1319|Procedural Atmospheric Perspective Synthesizer|Atmospheric Effects Compositor|Atmosphere Effects
S1320|Neural Depth Map Reconstruction Engine|AI Depth Map Generator|Create Depth Maps
S1321|Dynamic Displacement and Distortion Core|Displacement and Distortion Effects|Distort Images
S1322|Adaptive Image Stabilization Matrix|Image Stabilization Compositor|Stabilize Image
S1323|Spectral Gradient and Color Mapping Engine|Gradient and Color Mapping|Color Gradients
S1324|Neural Texture Integration Synthesizer|Texture Compositing System|Blend Textures
S1325|Advanced Keying and Background Separation Core|Chroma and Luma Keying|Remove Background
S1326|Dynamic Light Wrap Reconstruction Engine|Light Wrap Compositing|Light Wrap
S1327|Procedural Particle Compositing Matrix|Particle Effects Compositor|Particle Effects
S1328|Multi-Channel Image Routing Architecture|Multi-Channel Node Routing|Channel Routing
S1329|Neural Object Removal and Inpainting Engine|AI Object Removal and Inpainting|Remove Objects
S1330|Advanced Image Upscaling and Detail Recovery Core|Image Upscaling and Detail Recovery|Upscale Image
S1331|Dynamic Focus and Depth-of-Field Synthesizer|Depth-of-Field Compositing|Focus Effects
S1332|Procedural Reflection and Refraction Engine|Reflection and Refraction Effects|Reflections
S1333|Neural Color Matching and Shot Harmonization|AI Shot Color Matching|Match Shot Colors
S1334|Adaptive Matte Choking and Edge Expansion Matrix|Matte Edge Adjustment|Matte Edge Control
S1335|Multi-Resolution Compositing Preview Engine|Multi-Resolution Preview System|Fast Preview
S1336|Advanced Image Transform and Warp Architecture|Image Transform and Warp Tools|Transform Images
S1337|Dynamic Optical Flare Synthesis Core|Lens Flare Compositor|Lens Flares
S1338|Procedural Fire and Smoke Compositing Engine|Fire and Smoke Effects Compositor|Fire and Smoke
S1339|Neural Screen-Space Detail Enhancement Matrix|Screen-Space Detail Enhancement|Enhance Details
S1340|Adaptive Node Graph Optimization Engine|Node Graph Optimizer|Optimize Node Graph
S1341|Multi-Format Image Sequence Processing Core|Image Sequence Compositor|Image Sequences
S1342|Advanced Render Pass Extraction Matrix|Render Pass Extraction System|Extract Render Passes
S1343|Dynamic Compositing Template Intelligence|Reusable Compositing Templates|Composition Templates
S1344|Neural Scene Color Consistency Engine|AI Scene Color Consistency|Match Scene Colors
S1345|Procedural Motion Graphics Node Synthesizer|Motion Graphics Node System|Motion Graphics Nodes
S1346|Adaptive Compositing Cache Management Core|Compositing Cache Manager|Preview Cache
S1347|Advanced Node Group Encapsulation Engine|Node Group and Preset System|Node Groups
S1348|Multi-Input Visual Effects Integration Matrix|Multi-Input Effects Compositor|Combine Effects
S1349|Intelligent Compositing Quality Evaluation Core|Compositing Quality Analyzer|Check Compositing
S1350|Master Professional Node Compositing Studio Engine|Professional Node-Based Compositing Workspace|Compositing Studio
S1351|Neural Rotoscope Shape Reconstruction Engine|AI Rotoscoping System|Smart Rotoscoping
S1352|Dynamic Frame-by-Frame Mask Animation Core|Animated Mask Editor|Animate Masks
S1353|Temporal Object Segmentation Intelligence|Video Object Segmentation|Select Video Objects
S1354|Adaptive Edge-Aware Roto Refinement Matrix|Rotoscope Edge Refinement|Refine Roto Edges
S1355|Neural Motion-Based Mask Propagation Engine|AI Mask Propagation|Follow Objects
S1356|Advanced Bezier Roto Shape Controller|Bezier Rotoscoping Tools|Roto Shapes
S1357|Dynamic Magnetic Edge Tracking Core|Magnetic Edge Tracking|Magnetic Selection
S1358|Multi-Object Rotoscope Management Matrix|Multi-Object Rotoscoping|Manage Roto Objects
S1359|Intelligent Motion Blur Matte Reconstruction|Motion Blur Matte Processing|Motion Blur Masks
S1360|Neural Hair and Fine Detail Segmentation Engine|Fine-Detail Rotoscoping|Hair and Fine Edges
S1361|Camera Motion Estimation Intelligence Core|Camera Motion Estimation|Detect Camera Motion
S1362|Advanced 2D Point Tracking Architecture|2D Point Tracking|Track Points
S1363|Spatial 3D Camera Reconstruction Engine|3D Camera Tracking and Solving|Rebuild 3D Camera
S1364|Multi-Point Feature Tracking Matrix|Multi-Point Feature Tracking|Track Multiple Points
S1365|Neural Planar Surface Tracking Core|Planar Tracking System|Track Flat Surfaces
S1366|Adaptive Object Tracking and Reacquisition Engine|Object Tracking and Reacquisition|Track Objects
S1367|Dynamic Camera Lens Calibration Matrix|Camera Lens Calibration|Calibrate Camera
S1368|Advanced Camera Solve Error Evaluation Core|Camera Solve Error Analyzer|Check Camera Tracking
S1369|Neural Scene Geometry Reconstruction Engine|Scene Geometry Reconstruction|Rebuild Scene Geometry
S1370|Multi-Frame Tracking Stabilization Matrix|Multi-Frame Tracking Stabilization|Stabilize Tracking
S1371|Intelligent Roto Shape Interpolation Engine|Rotoscope Shape Interpolation|Smooth Roto Shapes
S1372|Adaptive Mask Feather and Expansion Controller|Mask Feather and Expansion Tools|Feather Masks
S1373|Temporal Occlusion Detection and Recovery Core|Occlusion Detection and Recovery|Handle Hidden Objects
S1374|Advanced Surface Corner Pin Tracking Engine|Corner Pin Tracking|Corner Pin
S1375|Neural Perspective Motion Analysis Matrix|Perspective Motion Tracking|Track Perspective
S1376|Dynamic Camera Path Reconstruction Core|Camera Path Reconstruction|Rebuild Camera Path
S1377|Multi-Camera Tracking Synchronization Engine|Multi-Camera Tracking Synchronization|Sync Camera Tracks
S1378|Intelligent Background Plate Reconstruction|Background Plate Reconstruction|Rebuild Background
S1379|Adaptive Roto Brush Intelligence Engine|AI Roto Brush|Roto Brush
S1380|Neural Motion Vector Extraction Matrix|Motion Vector Extraction|Extract Motion Vectors
S1381|Advanced 3D Scene Point Cloud Generator|3D Tracking Point Cloud Generator|Create Tracking Points
S1382|Dynamic Camera Lens Distortion Solver|Lens Distortion Solver|Fix Camera Distortion
S1383|Temporal Tracking Drift Correction Engine|Tracking Drift Correction|Fix Tracking Drift
S1384|Intelligent Track-to-Object Attachment Core|Track-to-Object Attachment|Attach Objects to Tracks
S1385|Multi-Layer Rotoscope Matte Compositing|Rotoscope Matte Compositing|Combine Roto Masks
S1386|Neural Character Silhouette Tracking Engine|Character Silhouette Tracking|Track Character Outline
S1387|Adaptive Camera Stabilization and Reframing|Camera Stabilization and Reframing|Stabilize and Reframe
S1388|Advanced Matchmove Scene Alignment Matrix|Matchmove Scene Alignment|Align 3D Scene
S1389|Dynamic Rotoscope Keyframe Optimization|Rotoscope Keyframe Optimizer|Optimize Roto Keyframes
S1390|Neural Depth-Aware Object Tracking|Depth-Aware Object Tracking|Track by Depth
S1391|Intelligent Tracking Reference Manager|Tracking Reference Manager|Track References
S1392|Multi-Resolution Rotoscope Preview Core|Rotoscoping Preview System|Roto Preview
S1393|Adaptive Mask Topology and Shape Repair|Mask Shape Repair|Repair Mask Shapes
S1394|Advanced Camera Sensor and Rolling Shutter Correction|Rolling Shutter Correction|Fix Rolling Shutter
S1395|Neural Roto Sequence Quality Evaluator|Rotoscoping Quality Analyzer|Check Roto Quality
S1396|Dynamic Tracking Data Export Matrix|Tracking Data Exporter|Export Tracking Data
S1397|Procedural Rotoscope Motion Smoothing|Rotoscope Motion Smoothing|Smooth Roto Motion
S1398|Intelligent Camera Tracking Workspace Controller|Camera Tracking Workspace|Camera Tracking Workspace
S1399|Unified Rotoscoping and Matchmove Pipeline|Rotoscoping and Matchmove Pipeline|Roto and Tracking Pipeline
S1400|Master Professional Rotoscoping and Camera Tracking Engine|Professional Rotoscoping and Camera Tracking Workspace|Rotoscoping and Tracking Studio
S1401|Neural Multitrack Audio Production Engine|Multitrack Audio Workstation|Audio Studio
S1402|Adaptive Dialogue Cleanup Intelligence Matrix|AI Dialogue Cleanup|Clean Dialogue
S1403|Spectral Noise Suppression and Restoration Core|Spectral Noise Reduction|Remove Background Noise
S1404|Dynamic Voice Equalization Architecture|Voice Equalizer|Voice EQ
S1405|Neural Speech Enhancement Synthesizer|AI Speech Enhancement|Improve Voice
S1406|Advanced Audio Compression and Dynamics Engine|Audio Compressor and Dynamics Processor|Audio Compressor
S1407|Spatial Stereo and Surround Sound Matrix|Spatial Audio Mixing System|Spatial Audio
S1408|Intelligent Automatic Dialogue Synchronization|Automatic Dialogue Synchronization|Sync Dialogue
S1409|Adaptive Music Arrangement Intelligence|AI Music Arrangement Assistant|Arrange Music
S1410|Dynamic Sound Effect Generation Engine|Sound Effect Generator|Create Sound Effects
S1411|Neural Foley Production Synthesizer|Foley Sound Production System|Foley Studio
S1412|Advanced Audio Reverb and Acoustic Simulation|Reverb and Acoustic Effects|Room Reverb
S1413|Procedural Ambient Soundscape Generator|Ambient Soundscape Generator|Create Ambience
S1414|Intelligent Audio Pitch Correction Matrix|Pitch Correction System|Fix Pitch
S1415|Adaptive Audio Time-Stretching Core|Audio Time-Stretching|Change Audio Speed
S1416|Neural Vocal Separation and Stem Extraction|AI Vocal and Stem Separation|Separate Vocals
S1417|Advanced Instrument Stem Isolation Engine|Instrument Stem Separation|Separate Instruments
S1418|Dynamic Beat and Rhythm Detection Matrix|Beat and Rhythm Detection|Detect Beats
S1419|Intelligent Music-to-Animation Synchronization|Music and Animation Synchronization|Sync Music to Animation
S1420|Multi-Layer Audio Automation Controller|Audio Automation System|Audio Automation
S1421|Neural Voice Characterization and Processing|Character Voice Processing|Character Voices
S1422|Adaptive Vocal Performance Editing Engine|Vocal Performance Editor|Edit Vocals
S1423|Advanced Audio Spectrogram Analysis Matrix|Audio Spectrogram Analyzer|Audio Spectrum
S1424|Dynamic Frequency Filtering Architecture|Audio Filter Processing|Audio Filters
S1425|Intelligent Loudness and Peak Management Core|Loudness and Peak Management|Control Loudness
S1426|Multi-Channel Audio Routing Engine|Multichannel Audio Routing|Audio Routing
S1427|Neural Dialogue Transcription and Subtitle Timing|AI Audio Transcription|Transcribe Dialogue
S1428|Adaptive Lip-Sync Audio Alignment Matrix|Audio-to-Lip-Sync Alignment|Match Audio to Lips
S1429|Procedural Environmental Audio Synthesizer|Environmental Sound Generator|Environment Sounds
S1430|Advanced Audio Mastering and Finalization Core|Audio Mastering System|Master Audio
S1431|Dynamic Music Layer and Stem Mixer|Music Stem Mixer|Mix Music Layers
S1432|Neural Audio Restoration and De-Clicking Engine|Audio Restoration System|Restore Audio
S1433|Intelligent Voice Activity Detection Matrix|Voice Activity Detection|Detect Speech
S1434|Adaptive Crossfade and Transition Controller|Audio Crossfade and Transition Tools|Audio Transitions
S1435|Advanced Audio Loop and Sample Management|Audio Loop and Sample Manager|Loops and Samples
S1436|Dynamic Musical Tempo and Meter Analyzer|Tempo and Meter Analysis|Detect Tempo
S1437|Neural Sound-to-Scene Event Mapping|Sound-to-Scene Mapping|Match Sounds to Scenes
S1438|Intelligent Audio Ducking and Sidechain Engine|Audio Ducking and Sidechain Processing|Auto Ducking
S1439|Multi-Format Audio Encoding and Export Matrix|Audio Format Exporter|Export Audio
S1440|Adaptive Music Cue and Timeline Manager|Music Cue and Timeline Manager|Music Cues
S1441|Advanced Foley-to-Action Synchronization|Foley and Action Synchronization|Sync Foley
S1442|Neural Audio Similarity and Asset Search|AI Audio Asset Search|Find Similar Sounds
S1443|Dynamic Dialogue Separation and Mixing Core|Dialogue Separation and Mixing|Isolate Dialogue
S1444|Intelligent Audio Quality Evaluation Engine|Audio Quality Analyzer|Check Audio Quality
S1445|Spatial Binaural Monitoring and Preview System|Binaural Audio Monitoring|Headphone Spatial Preview
S1446|Adaptive Audio Clip Versioning and History|Audio Version Management|Audio History
S1447|Advanced Music Loop Continuity Engine|Seamless Music Loop Generator|Seamless Music Loops
S1448|Neural Audio Scene Consistency Evaluator|Audio Scene Consistency Checker|Match Scene Audio
S1449|Unified Sound Design and Music Production Pipeline|Sound Design and Music Pipeline|Sound Production Pipeline
S1450|Master Professional Sound and Music Production Engine|Professional Audio Production Workspace|Sound and Music Studio`;

export const VZ3_FEATURES: Vz3Feature[] = RAW.split("\n").map((line) => {
  const [id, original, professional, easy] = line.split("|");
  const n = Number(id!.slice(1));
  return {
    id: id!,
    original: original!,
    professional: professional!,
    easy: easy!,
    category: (n <= 1350 ? 7 : n <= 1400 ? 8 : 9) as Vz3CategoryId,
  };
});

/** Features whose operations genuinely run on project data in ./run.ts. */
export const DONE_IDS = new Set<string>([
  "S1322","S1301", "S1302", "S1303", "S1304", "S1305", "S1308", "S1309", "S1310", "S1311", "S1312", "S1313", "S1314", "S1316", "S1317", "S1318", "S1319", "S1321", "S1323", "S1324", "S1325", "S1326", "S1327", "S1328", "S1330", "S1331", "S1332", "S1333", "S1334", "S1335", "S1336", "S1337", "S1338", "S1339", "S1340", "S1341", "S1342", "S1343", "S1346", "S1347", "S1348", "S1349", "S1350", "S1352", "S1354", "S1355", "S1356", "S1358", "S1359", "S1361", "S1362", "S1364", "S1365", "S1366", "S1368", "S1370", "S1371", "S1372", "S1373", "S1374", "S1380", "S1383", "S1384", "S1385", "S1387", "S1389", "S1392", "S1393", "S1394", "S1395", "S1396", "S1397", "S1399", "S1400", "S1401", "S1402", "S1403", "S1404", "S1406", "S1407", "S1412", "S1413", "S1414", "S1415", "S1418", "S1419", "S1420", "S1423", "S1424", "S1425", "S1426", "S1429", "S1430", "S1431", "S1432", "S1433", "S1434", "S1436", "S1437", "S1438", "S1439", "S1440", "S1441", "S1444", "S1445", "S1446", "S1447", "S1448", "S1449", "S1450",
  // Second pass: classical implementations of the matting, inpainting,
  // segmentation, camera-solve, separation, synthesis and matching tools.
  "S1306", "S1307", "S1315", "S1320", "S1329", "S1344", "S1345", "S1351", "S1353", "S1357",
  "S1360", "S1363", "S1367", "S1369", "S1375", "S1376", "S1377", "S1378", "S1379", "S1381",
  "S1382", "S1386", "S1388", "S1390", "S1391", "S1398", "S1405", "S1408", "S1409", "S1410",
  "S1411", "S1416", "S1417", "S1421", "S1422", "S1428", "S1435", "S1442", "S1443",
]);

/** Real maths but missing a capability (interactive brush, solver, host export). */
export const PARTIAL_IDS = new Set<string>([]);

/** Needs an AI provider, ML model or capture hardware that is not installed. */
/** S1427 needs a real speech-to-text model: no deterministic stand-in can transcribe words. */
export const CONFIG_IDS = new Set<string>(["S1427"]);

export const STATUS_LABEL: Record<Vz3Status, string> = {
  done: "Ready",
  partial: "Partial",
  config: "Needs AI key",
  planned: "Planned",
};

export function vz3Status(id: string): Vz3Status {
  if (DONE_IDS.has(id)) return "done";
  if (PARTIAL_IDS.has(id)) return "partial";
  if (CONFIG_IDS.has(id)) return "config";
  return "planned";
}

export function vz3ByCategory(category: Vz3CategoryId): Vz3Feature[] {
  return VZ3_FEATURES.filter((f) => f.category === category);
}

export function searchVz3(features: Vz3Feature[], query: string): Vz3Feature[] {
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

export function vz3StatusCounts(features: Vz3Feature[]): Record<Vz3Status, number> {
  const counts: Record<Vz3Status, number> = { done: 0, partial: 0, config: 0, planned: 0 };
  for (const f of features) counts[vz3Status(f.id)]++;
  return counts;
}
