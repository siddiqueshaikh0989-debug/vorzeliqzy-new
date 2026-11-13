/**
 * VZ Animation — Batch 4 catalogue (S1451–S1600).
 *
 * Every feature keeps all three names: the original/advanced name, the
 * professional name and the easy name. The UI shows the easy name; the
 * professional name is what the technical reports use; the original name is
 * preserved here for the catalogue.
 *
 * Status is derived from what actually runs (see ./run.ts):
 *  - done    → a handler operates on the current project / real files
 *  - config  → needs an external application, native library or paid service
 *  - blocked → needs infrastructure this product does not have (remote nodes)
 */

export type Vz4CategoryId = 10 | 11 | 12;
export type Vz4Status = "done" | "config" | "blocked";

export interface Vz4Feature {
  id: string;
  original: string;
  professional: string;
  easy: string;
  category: Vz4CategoryId;
}

const RAW = `S1451|Neural Cinematic Sequence Assembly Engine|AI Sequence Assembly System|Auto Assemble Scenes
S1452|Dynamic Multi-Track Timeline Architecture|Multitrack Editing Timeline|Multi-Track Timeline
S1453|Intelligent Scene Boundary Detection Matrix|AI Scene Detection|Detect Scenes
S1454|Temporal Shot Ordering Intelligence Core|Shot Ordering Assistant|Arrange Shots
S1455|Adaptive Narrative Pacing Optimization Engine|Narrative Pacing Optimizer|Improve Pacing
S1456|Multi-Camera Editorial Synchronization Matrix|Multicamera Editing System|Multicam Editing
S1457|Neural Dialogue-Based Editing Engine|Transcript-Based Video Editing|Edit by Transcript
S1458|Dynamic Timeline Ripple and Roll Controller|Ripple and Roll Editing Tools|Ripple and Roll
S1459|Intelligent Match-Cut Detection Engine|Match-Cut Assistant|Match Cuts
S1460|Advanced Shot Continuity Evaluation Matrix|Shot Continuity Analyzer|Check Shot Continuity
S1461|Adaptive Scene Transition Synthesis Core|Scene Transition Editor|Scene Transitions
S1462|Neural Action Sequence Reconstruction Engine|Action Sequence Editor|Edit Action Scenes
S1463|Dynamic Clip Speed and Time Remapping Matrix|Clip Speed and Time Remapping|Change Clip Speed
S1464|Multi-Sequence Project Assembly Controller|Multi-Sequence Project Manager|Manage Sequences
S1465|Intelligent Audio-Visual Synchronization Core|Audio-Visual Synchronization|Sync Audio and Video
S1466|Advanced Proxy Editing Management Engine|Proxy Editing System|Proxy Editing
S1467|Neural Subtitle and Caption Timeline Generator|AI Subtitle Timeline Generator|Generate Subtitles
S1468|Dynamic Editorial Marker and Annotation Matrix|Timeline Marker and Annotation Tools|Timeline Markers
S1469|Adaptive Shot Duration Optimization Core|Shot Duration Optimizer|Optimize Shot Length
S1470|Intelligent B-Roll Placement Engine|AI B-Roll Placement Assistant|Add B-Roll
S1471|Multi-Layer Title and Graphics Assembly Engine|Title and Graphics Editor|Titles and Graphics
S1472|Neural Scene Version Comparison Matrix|Scene Version Comparison Tool|Compare Versions
S1473|Dynamic Nested Sequence Processing Core|Nested Sequence Editor|Nested Sequences
S1474|Intelligent Transition Timing Evaluator|Transition Timing Analyzer|Check Transition Timing
S1475|Advanced Film Conform and Relink Engine|Film Conform and Media Relinking|Relink Media
S1476|Temporal Editorial Undo and Revision Vault|Non-Destructive Editorial History|Edit History
S1477|Adaptive Timeline Performance Optimization|Timeline Performance Optimizer|Faster Timeline
S1478|Neural Story Rhythm and Beat Alignment Engine|Story Rhythm and Beat Alignment|Match Story to Music
S1479|Dynamic Shot-Reverse-Shot Assembly Core|Shot-Reverse-Shot Editing Assistant|Dialogue Shot Editing
S1480|Intelligent Multi-Scene Color Continuity Matrix|Multi-Scene Color Continuity|Match Scene Colors
S1481|Advanced Freeze Frame and Hold Animation Engine|Freeze Frame and Hold Tools|Freeze Frame
S1482|Multi-Format Timeline Import Architecture|Timeline Format Importer|Import Timelines
S1483|Neural Scene Gap and Overlap Detection|Timeline Gap and Overlap Detector|Find Timeline Gaps
S1484|Dynamic Editorial Track Organization Matrix|Track Organization System|Organize Tracks
S1485|Adaptive Scene Preview and Playback Engine|Scene Preview and Playback|Preview Scenes
S1486|Intelligent Cut Point Recommendation Engine|AI Cut Point Suggestions|Suggest Cuts
S1487|Multi-Scene Render Queue Assembly Core|Sequence Render Queue Manager|Render Sequences
S1488|Advanced Editorial Audio Mixing Interface|Timeline Audio Mixer|Mix Timeline Audio
S1489|Neural Visual Narrative Consistency Evaluator|Visual Narrative Analyzer|Check Story Flow
S1490|Dynamic Project Timeline Consolidation Engine|Timeline Consolidation Tool|Consolidate Timeline
S1491|Intelligent Scene Duration Balancing Matrix|Scene Duration Balancer|Balance Scene Lengths
S1492|Adaptive Multi-Resolution Editing Controller|Multi-Resolution Editing System|Edit at Any Resolution
S1493|Neural Editorial Reference Matching Core|Reference-Based Editing Assistant|Match Reference Edit
S1494|Advanced Sequence Nesting and Reuse Engine|Sequence Nesting and Reuse|Reuse Sequences
S1495|Dynamic Edit Decision List Generator|Edit Decision List Generator|Create EDL
S1496|Intelligent Film Version and Cut Manager|Film Cut Version Manager|Manage Film Cuts
S1497|Multi-Scene Continuity Repair Engine|Scene Continuity Repair Assistant|Fix Scene Continuity
S1498|Adaptive Final Timeline Quality Evaluator|Final Timeline Quality Analyzer|Check Final Timeline
S1499|Unified Film Editing and Assembly Pipeline|Film Editing Pipeline Manager|Film Editing Pipeline
S1500|Master Professional Film Editing Studio Engine|Professional Film Editing Workspace|Film Editing Studio
S1501|Neural Distributed Render Orchestration Engine|Distributed Rendering Manager|Render Manager
S1502|Adaptive Render Job Scheduling Matrix|Render Job Scheduler|Schedule Renders
S1503|Multi-Node Compute Allocation Core|Distributed Compute Allocation|Assign Render Resources
S1504|Dynamic Render Queue Optimization Engine|Render Queue Optimizer|Optimize Render Queue
S1505|Intelligent Render Worker Coordination Matrix|Render Worker Manager|Manage Render Workers
S1506|Adaptive Frame Distribution Architecture|Distributed Frame Scheduling|Distribute Frames
S1507|Neural Render Failure Detection and Recovery|Render Failure Detection and Recovery|Recover Failed Renders
S1508|Dynamic Render Progress Monitoring Core|Render Progress Monitor|Track Render Progress
S1509|Multi-Device Render Compatibility Matrix|Render Device Compatibility Manager|Check Render Devices
S1510|Intelligent Render Priority Allocation Engine|Render Priority Manager|Set Render Priority
S1511|Adaptive GPU and CPU Render Scheduling|CPU and GPU Render Scheduler|Choose Render Hardware
S1512|Distributed Render Cache Synchronization|Distributed Render Cache Manager|Sync Render Cache
S1513|Neural Render Time Estimation Engine|AI Render Time Estimator|Estimate Render Time
S1514|Advanced Render Resource Utilization Matrix|Render Resource Monitor|Monitor Resources
S1515|Dynamic Render Task Dependency Graph|Render Dependency Manager|Manage Render Dependencies
S1516|Multi-Worker Frame Assembly Engine|Distributed Frame Assembly|Assemble Render Frames
S1517|Intelligent Render Output Verification Core|Render Output Validator|Verify Render Output
S1518|Adaptive Network Render Transfer Engine|Network Render Transfer Manager|Transfer Render Jobs
S1519|Neural Render Farm Health Monitoring|Render Farm Health Monitor|Check Render Farm
S1520|Distributed Render Security and Access Matrix|Render Farm Access Control|Manage Render Access
S1521|Dynamic Render Job Retry Controller|Automatic Render Retry System|Retry Failed Jobs
S1522|Advanced Render Checkpoint and Resume Engine|Render Checkpoint and Resume|Resume Rendering
S1523|Multi-Project Render Queue Manager|Multi-Project Render Scheduler|Queue Multiple Projects
S1524|Intelligent Render Cost and Time Estimator|Render Cost and Time Estimator|Estimate Render Cost
S1525|Adaptive Resolution-Based Render Allocation|Resolution-Aware Render Scheduler|Allocate Render Quality
S1526|Neural Distributed Simulation Rendering|Distributed Simulation Rendering|Render Simulations
S1527|Dynamic Render Worker Load Balancer|Render Worker Load Balancer|Balance Render Work
S1528|Advanced Render Log Analysis Engine|Render Log Analyzer|Analyze Render Logs
S1529|Multi-Format Render Output Manager|Render Output Format Manager|Manage Render Formats
S1530|Intelligent Render Deadline Prediction|Render Deadline Estimator|Estimate Completion
S1531|Adaptive Render Memory Management|Render Memory Manager|Manage Render Memory
S1532|Distributed Asset Dependency Synchronization|Render Asset Synchronizer|Sync Render Assets
S1533|Neural Render Artifact Detection Engine|AI Render Artifact Detector|Find Render Errors
S1534|Dynamic Render Quality Preset Matrix|Render Quality Preset Manager|Render Presets
S1535|Multi-Region Render Worker Coordination|Distributed Worker Coordination|Coordinate Workers
S1536|Intelligent Render Queue Conflict Resolver|Render Queue Conflict Resolver|Fix Queue Conflicts
S1537|Adaptive Render Bandwidth Controller|Render Network Bandwidth Manager|Control Render Bandwidth
S1538|Advanced Render Farm Usage Analytics|Render Farm Analytics|Render Analytics
S1539|Neural Frame Consistency Validation Engine|Render Frame Consistency Checker|Check Frame Consistency
S1540|Dynamic Render Job Version Controller|Render Job Version Manager|Render Job History
S1541|Multi-Engine Render Integration Matrix|Multi-Engine Render Integration|Connect Render Engines
S1542|Intelligent Render Worker Auto-Recovery|Render Worker Recovery System|Recover Render Workers
S1543|Adaptive Distributed Preview Rendering|Distributed Preview Renderer|Fast Distributed Preview
S1544|Advanced Render Data Compression Core|Render Data Compression|Compress Render Data
S1545|Neural Render Pipeline Optimization|AI Render Pipeline Optimizer|Optimize Render Pipeline
S1546|Dynamic Render Farm Notification Engine|Render Status Notification System|Render Notifications
S1547|Distributed Render Storage Management|Render Storage Manager|Manage Render Storage
S1548|Intelligent Render Completion Validation|Render Completion Validator|Verify Completed Renders
S1549|Unified Render Farm Operations Pipeline|Render Farm Operations Manager|Render Farm Pipeline
S1550|Master Distributed Rendering Studio Engine|Distributed Rendering Workspace|Render Farm Studio
S1551|Universal Production File Interchange Engine|Production File Interoperability System|File Interchange
S1552|Neural Asset Format Recognition Matrix|AI Asset Format Detection|Detect File Formats
S1553|Adaptive Project Import and Conversion Core|Project Import and Conversion|Import Projects
S1554|Multi-Format 3D Geometry Translation Engine|3D Model Format Converter|Convert 3D Models
S1555|Advanced Animation Data Interchange Matrix|Animation Data Interchange|Transfer Animations
S1556|Universal Material and Shader Translation Core|Material and Shader Converter|Convert Materials
S1557|Intelligent Texture Package Conversion Engine|Texture Format Conversion|Convert Textures
S1558|Dynamic Scene Hierarchy Mapping Matrix|Scene Hierarchy Mapping|Map Scene Structure
S1559|Neural Rig and Skeleton Compatibility Engine|Rig and Skeleton Compatibility|Match Character Rigs
S1560|Adaptive Media Metadata Preservation Core|Media Metadata Preservation|Preserve File Details
S1561|Universal Timeline Exchange Architecture|Timeline Interchange System|Exchange Timelines
S1562|Multi-Application Project Translation Engine|Cross-Application Project Converter|Convert Projects
S1563|Advanced OpenUSD Scene Interchange Core|OpenUSD Import and Export|OpenUSD Support
S1564|Universal FBX Data Translation Matrix|FBX Interoperability System|FBX Import and Export
S1565|Dynamic Alembic Cache Interchange Engine|Alembic Cache Import and Export|Alembic Support
S1566|Neural GLTF and GLB Asset Conversion|glTF and GLB Interoperability|glTF Support
S1567|Universal OBJ Geometry Exchange Engine|OBJ Model Import and Export|OBJ Support
S1568|Advanced MaterialX Shader Interchange|MaterialX Interoperability|MaterialX Support
S1569|Intelligent ACES Color Pipeline Manager|ACES Color Management|ACES Color Workflow
S1570|Dynamic OpenColorIO Configuration Engine|OpenColorIO Integration|Color Pipeline
S1571|Universal EXR and Image Sequence Interchange|OpenEXR and Image Sequence Support|EXR Support
S1572|Advanced Audio Session Interchange Matrix|Audio Session Interoperability|Exchange Audio Sessions
S1573|Neural Subtitle and Caption Format Converter|Subtitle Format Converter|Convert Subtitles
S1574|Multi-Channel Media Package Builder|Media Package Builder|Package Media
S1575|Adaptive External Asset Relinking Engine|External Asset Relinking|Relink Assets
S1576|Intelligent Missing Dependency Resolver|Missing Dependency Resolver|Find Missing Files
S1577|Universal Project Archive and Packaging|Project Archive and Packaging System|Package Project
S1578|Dynamic File Version Compatibility Analyzer|File Version Compatibility Checker|Check Compatibility
S1579|Advanced Data Schema Migration Engine|Project Data Schema Migration|Migrate Project Data
S1580|Neural Asset Integrity Verification Core|Asset Integrity Checker|Verify Assets
S1581|Multi-Application Pipeline Bridge Matrix|Cross-Application Pipeline Connector|Connect Creative Apps
S1582|Universal Camera and Lens Data Interchange|Camera Data Interchange|Transfer Camera Data
S1583|Intelligent Motion Capture Format Converter|Motion Capture Format Converter|Convert Motion Data
S1584|Advanced Point Cloud and Geometry Exchange|Point Cloud Interchange|Exchange Point Clouds
S1585|Dynamic Simulation Cache Interoperability|Simulation Cache Interchange|Transfer Simulations
S1586|Universal Color Profile Embedding Engine|Color Profile Embedding|Embed Color Profiles
S1587|Neural Asset Dependency Graph Generator|Asset Dependency Graph Generator|Map Asset Dependencies
S1588|Adaptive Batch File Conversion Controller|Batch File Conversion|Convert Many Files
S1589|Advanced File Transfer Verification Matrix|File Transfer Verification|Verify Transfers
S1590|Intelligent Production Folder Structure Manager|Production Folder Structure Manager|Organize Project Files
S1591|Universal Interchange Preset Library|Interchange Preset Manager|File Presets
S1592|Dynamic Pipeline Validation and Diagnostics|Pipeline Validation System|Check Pipeline
S1593|Neural Unsupported Format Recovery Assistant|Unsupported Format Recovery Assistant|Recover Unsupported Files
S1594|Advanced Production Manifest Generator|Production Manifest Generator|Create Asset Manifest
S1595|Multi-Application Version Tracking Engine|Application Version Compatibility Manager|Track App Versions
S1596|Adaptive External Plugin Interoperability|External Plugin Compatibility System|Plugin Compatibility
S1597|Intelligent Project Handoff and Transfer Engine|Project Handoff Manager|Transfer Projects
S1598|Universal Media Delivery Package Validator|Media Delivery Package Validator|Check Delivery Package
S1599|Unified Industry Pipeline Orchestration Core|Production Pipeline Orchestrator|Production Pipeline
S1600|Master Industry Pipeline and Interoperability Engine|Professional Pipeline and Interoperability Workspace|Pipeline Studio`;

export const VZ4_FEATURES: Vz4Feature[] = RAW.split("\n").map((line) => {
  const [id, original, professional, easy] = line.split("|");
  const n = Number(id!.slice(1));
  return {
    id: id!,
    original: original!,
    professional: professional!,
    easy: easy!,
    category: (n <= 1500 ? 10 : n <= 1550 ? 11 : 12) as Vz4CategoryId,
  };
});

export const VZ4_CATEGORIES: Array<{ id: Vz4CategoryId; label: string; short: string; blurb: string }> = [
  {
    id: 10,
    label: "Film Editing & Assembly",
    short: "Film",
    blurb: "Real scene, shot, timeline, audio-cue and marker operations on the open project.",
  },
  {
    id: 11,
    label: "Render Farm & Distributed Rendering",
    short: "Render",
    blurb: "A local render queue that really encodes scenes; remote farm nodes need infrastructure.",
  },
  {
    id: 12,
    label: "Industry Pipeline & Interoperability",
    short: "Pipeline",
    blurb: "File detection, conversion, packaging and validation on real files and assets.",
  },
];

/**
 * Implemented: each of these has a handler in ./run.ts that works on the open
 * project or on real files the user supplies. Kept explicit so the UI can
 * never advertise something the dispatcher does not answer.
 */
export const DONE_IDS = new Set<string>([
  // Film editing & assembly
  "S1451", "S1452", "S1453", "S1454", "S1455", "S1456", "S1457", "S1458", "S1459", "S1460",
  "S1461", "S1462", "S1463", "S1464", "S1465", "S1466", "S1467", "S1468", "S1469", "S1470",
  "S1471", "S1472", "S1473", "S1474", "S1475", "S1476", "S1477", "S1478", "S1479", "S1480",
  "S1481", "S1482", "S1483", "S1484", "S1485", "S1486", "S1487", "S1488", "S1489", "S1490",
  "S1491", "S1492", "S1493", "S1494", "S1495", "S1496", "S1497", "S1498", "S1499", "S1500",
  // Render queue that actually encodes
  "S1501", "S1502", "S1504", "S1505", "S1507", "S1508", "S1509", "S1510", "S1513", "S1514",
  "S1515", "S1516", "S1517", "S1521", "S1522", "S1523", "S1524", "S1525", "S1527", "S1528",
  "S1529", "S1530", "S1531", "S1532", "S1534", "S1536", "S1538", "S1539", "S1540", "S1542",
  "S1543", "S1544", "S1545", "S1546", "S1547", "S1548", "S1549", "S1550",
  // Interoperability with real parsers/writers
  "S1551", "S1552", "S1553", "S1555", "S1557", "S1558", "S1559", "S1560", "S1561", "S1562",
  "S1566", "S1567", "S1572", "S1573", "S1574", "S1575", "S1576", "S1577", "S1578", "S1579",
  "S1580", "S1582", "S1586", "S1587", "S1588", "S1589", "S1590", "S1591", "S1592", "S1593",
  "S1594", "S1595", "S1597", "S1598", "S1599", "S1600",
]);

/** Needs a native/desktop application, GPU renderer, or paid cloud service. */
export const CONFIG_IDS = new Set<string>([
  "S1503", "S1506", "S1511", "S1512", "S1518", "S1519", "S1520", "S1526", "S1535", "S1537",
  "S1541", "S1554", "S1556", "S1563", "S1564", "S1565", "S1568", "S1569", "S1570", "S1571",
  "S1581", "S1584", "S1585", "S1596",
]);

export const STATUS_LABEL: Record<Vz4Status, string> = {
  done: "Ready",
  config: "Needs external app",
  blocked: "Needs infrastructure",
};

export function vz4Status(id: string): Vz4Status {
  if (DONE_IDS.has(id)) return "done";
  if (CONFIG_IDS.has(id)) return "config";
  return "blocked";
}

export function vz4ByCategory(category: Vz4CategoryId): Vz4Feature[] {
  return VZ4_FEATURES.filter((f) => f.category === category);
}

export function searchVz4(features: Vz4Feature[], query: string): Vz4Feature[] {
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

export function vz4StatusCounts(features: Vz4Feature[]): Record<Vz4Status, number> {
  const counts: Record<Vz4Status, number> = { done: 0, config: 0, blocked: 0 };
  for (const f of features) counts[vz4Status(f.id)]++;
  return counts;
}

/** Why a feature cannot run here. Shown verbatim so nothing is hand-waved. */
export const BLOCK_REASON: Record<string, string> = {
  config:
    "This needs an external application, native file library or paid service that is not installed in this build. Nothing is faked here — connect the tool and the capability becomes available.",
  blocked:
    "This needs infrastructure VZ Animation does not have in this build (remote render nodes, network transport or multi-machine storage). The local equivalent is listed under the render queue.",
};
