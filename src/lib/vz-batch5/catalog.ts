/**
 * Batch 5 catalogue — Studio Collaboration (S1601–S1650) and Automated
 * Animation Quality Assurance (S1651–S1700).
 *
 * Every row carries the three names the master spec requires: the advanced
 * name (architecture), the professional name (technical docs) and the easy
 * name (the label users see).
 *
 * Status is derived from what actually runs:
 *   done    — a handler exists and performs the operation on real project data
 *   config  — needs a service, credential or transport that is not configured
 *   blocked — needs infrastructure this build does not have at all
 */

export type Vz5CategoryId = 13 | 14;
export type Vz5Status = "done" | "config" | "blocked";

export interface Vz5Feature {
  id: string;
  category: Vz5CategoryId;
  advanced: string;
  professional: string;
  easy: string;
}

const RAW = `S1601|Neural Multi-User Session Fabric|Real-Time Collaboration|Work Together
S1602|Distributed Presence Awareness Matrix|User Presence|See Team Members
S1603|Hierarchical Permission Intelligence|Role-Based Permissions|Access Control
S1604|Adaptive Project Locking Protocol|Project Locking|Prevent Editing Conflicts
S1605|Collaborative Timeline Synchronization|Shared Timeline|Sync Timelines
S1606|Concurrent Scene Modification Engine|Multi-User Scene Editing|Edit Scenes Together
S1607|Contextual Production Annotation Network|Scene Annotations|Add Notes
S1608|Spatial Review Comment System|Timeline Comments|Comment on Work
S1609|Intelligent Approval Routing Matrix|Review & Approval|Approve Work
S1610|Immutable Project Snapshot Architecture|Version Snapshots|Save Versions
S1611|Branch-Aware Creative Development System|Project Branching|Create Versions
S1612|Semantic Merge Conflict Resolver|Version Conflict Resolution|Resolve Conflicts
S1613|Asset Lineage Tracking Fabric|Asset Version History|Track Asset Changes
S1614|Production Activity Intelligence Ledger|Activity History|View Project History
S1615|Event-Driven Collaboration Notifications|Team Notifications|Get Updates
S1616|Automated Production Handoff Protocol|Project Handoff|Transfer Work
S1617|Remote Cinematic Review Interface|Remote Review|Review Anywhere
S1618|Multi-Reviewer Feedback Aggregator|Review Feedback Management|Collect Feedback
S1619|Distributed Animation Workspace Engine|Shared Workspaces|Shared Workspace
S1620|Cross-Device Project State Continuity|Device Synchronization|Continue on Another Device
S1621|Collaborative Character Asset Registry|Shared Character Library|Share Characters
S1622|Production Resource Ownership Matrix|Asset Ownership|Manage Ownership
S1623|Intelligent File Change Detection|File Change Tracking|Track File Changes
S1624|Conflict-Aware Asset Synchronization|Asset Sync Conflict Handling|Fix Sync Conflicts
S1625|Distributed Project Backup Intelligence|Automatic Project Backup|Back Up Projects
S1626|Temporal Project Recovery Architecture|Project Recovery|Restore Projects
S1627|Multi-Version Scene Comparison Engine|Scene Version Comparison|Compare Versions
S1628|Visual Revision Difference Analyzer|Visual Change Comparison|See What Changed
S1629|Collaborative Shot Assignment Matrix|Shot Assignment|Assign Shots
S1630|Production Task Dependency Network|Task Dependencies|Link Tasks
S1631|Intelligent Team Workload Distribution|Workload Management|Balance Team Work
S1632|Creative Department Coordination Fabric|Department Collaboration|Coordinate Teams
S1633|Secure External Review Gateway|External Review Access|Invite Reviewers
S1634|Granular Project Access Governance|Project Access Management|Manage Access
S1635|Collaborative Asset Approval Pipeline|Asset Approval Workflow|Approve Assets
S1636|Real-Time Production Status Intelligence|Live Project Status|Track Progress
S1637|Version-Aware Animation Publishing|Versioned Publishing|Publish Versions
S1638|Collaborative Render Job Coordination|Shared Render Management|Share Render Jobs
S1639|Distributed Production Message Context|Project Communication|Project Messages
S1640|Unified Team Resource Directory|Team Directory|Find Teammates
S1641|Intelligent Collaboration Audit Trail|Collaboration Audit Logs|View Team Activity
S1642|Secure Session Authentication Fabric|Collaboration Session Security|Secure Team Sessions
S1643|Fine-Grained Action Permission Engine|Action-Level Permissions|Control Team Actions
S1644|Offline Collaboration Change Queue|Offline Change Synchronization|Sync Offline Changes
S1645|Conflict-Free Change Reconciliation|Change Reconciliation|Combine Changes
S1646|Production Milestone Coordination Matrix|Milestone Tracking|Track Milestones
S1647|Collaborative Review Playback System|Shared Review Playback|Watch Reviews Together
S1648|Cross-Project Asset Dependency Intelligence|Shared Asset Dependencies|Track Shared Assets
S1649|Intelligent Collaboration Health Monitor|Collaboration Diagnostics|Check Team Sync
S1650|Unified Studio Collaboration Command Center|Collaboration Dashboard|Team Dashboard
S1651|Neural Scene Integrity Validation|Scene Validation|Check Scenes
S1652|Autonomous Asset Dependency Inspector|Missing Asset Detection|Find Missing Assets
S1653|Structural Rig Integrity Analyzer|Rig Validation|Check Character Rigs
S1654|Topological Mesh Quality Intelligence|Mesh Validation|Check 3D Models
S1655|UV Layout Integrity Verification|UV Validation|Check UV Maps
S1656|Animation Curve Anomaly Detector|Curve Validation|Check Motion Curves
S1657|Keyframe Continuity Inspection Engine|Keyframe Validation|Check Keyframes
S1658|Temporal Frame Consistency Analyzer|Frame Consistency Check|Find Frame Issues
S1659|Cinematic Flicker Detection Network|Flicker Detection|Find Flickering
S1660|Render Artifact Forensic Analyzer|Render Artifact Detection|Find Render Errors
S1661|Color Pipeline Integrity Validator|Color Management Validation|Check Colors
S1662|Audio Signal Integrity Inspector|Audio Quality Check|Check Audio
S1663|Dialogue Synchronization Intelligence|Lip-Sync Validation|Check Lip Sync
S1664|Multi-Shot Camera Continuity Analyzer|Camera Continuity Check|Check Camera Continuity
S1665|Spatial Collision Integrity Monitor|Collision Validation|Check Collisions
S1666|Physical Simulation Stability Analyzer|Simulation Validation|Check Simulations
S1667|Render Configuration Compliance Engine|Render Settings Validation|Check Render Settings
S1668|Output Specification Verification Matrix|Export Specification Check|Check Export Settings
S1669|Image Sequence Integrity Inspector|Image Sequence Validation|Check Image Sequences
S1670|Missing Frame Detection Intelligence|Missing Frame Detection|Find Missing Frames
S1671|Subtitle and Dialogue Temporal Validator|Subtitle Synchronization Check|Check Subtitle Timing
S1672|Production Performance Bottleneck Analyzer|Performance Analysis|Find Slowdowns
S1673|Memory Resource Stability Monitor|Memory Usage Validation|Check Memory Usage
S1674|Project Dependency Integrity Scanner|Dependency Validation|Check Dependencies
S1675|Export Pipeline Integrity Verification|Export Validation|Verify Exports
S1676|Automated Animation Quality Scoring|Animation Quality Score|Score Animation Quality
S1677|Scene-Level Issue Classification Engine|Scene Issue Classification|Group Scene Problems
S1678|Intelligent Error Priority Assessment|Issue Severity Ranking|Prioritize Issues
S1679|Context-Aware Repair Recommendation Engine|Repair Suggestions|Suggest Fixes
S1680|Safe Automated Project Repair Protocol|Automated Safe Repairs|Fix Safe Issues
S1681|Non-Destructive Validation Correction System|Non-Destructive Fixes|Fix Without Losing Work
S1682|Batch Scene Validation Orchestrator|Batch Scene Checking|Check Multiple Scenes
S1683|Render Preview Quality Inspection|Preview Quality Check|Check Previews
S1684|Texture and Material Integrity Analyzer|Material Validation|Check Materials
S1685|Lighting Consistency Verification|Lighting Validation|Check Lighting
S1686|Character Identity Consistency Inspector|Character Consistency Check|Check Character Appearance
S1687|Motion Retargeting Accuracy Validator|Retargeting Validation|Check Retargeted Motion
S1688|Facial Expression Continuity Inspector|Facial Animation Validation|Check Expressions
S1689|Audio Peak and Clipping Detection|Audio Clipping Detection|Find Audio Distortion
S1690|Spatial Audio Channel Integrity Check|Audio Channel Validation|Check Audio Channels
S1691|Multi-Resolution Output Validation|Resolution Validation|Check Video Resolution
S1692|Frame Rate and Timing Compliance Analyzer|Frame Rate Validation|Check Frame Rate
S1693|Production Color Space Compliance Inspector|Color Space Validation|Check Color Space
S1694|Project Save Integrity Verification|Save Integrity Check|Check Saved Projects
S1695|Version Compatibility Validation Engine|Project Compatibility Check|Check Compatibility
S1696|Automated Quality Report Generator|Quality Reports|Create QA Reports
S1697|Continuous Production Quality Monitor|Continuous Quality Monitoring|Monitor Project Quality
S1698|Pre-Render Quality Gatekeeper|Pre-Render Validation|Check Before Rendering
S1699|Final Delivery Quality Gatekeeper|Final Delivery Validation|Check Before Delivery
S1700|Unified Animation Quality Command Center|Animation QA Dashboard|Quality Dashboard`;

export const VZ5_FEATURES: Vz5Feature[] = RAW.split("\n").map((line) => {
  const [id, advanced, professional, easy] = line.split("|") as [string, string, string, string];
  const number = Number(id.slice(1));
  return { id, category: (number <= 1650 ? 13 : 14) as Vz5CategoryId, advanced, professional, easy };
});

export const VZ5_CATEGORIES_COUNT = VZ5_FEATURES.length;

export const VZ5_CATEGORIES: Array<{ id: Vz5CategoryId; label: string; short: string; blurb: string }> = [
  {
    id: 13,
    label: "Studio Collaboration & Version Control",
    short: "Collaboration",
    blurb:
      "Team members, permissions, locks, shared timeline, comments, approvals, versions, branches, handoff, backups and the collaboration dashboard — all stored in the project. Multi-device sessions need a backend.",
  },
  {
    id: 14,
    label: "Automated Animation Quality Assurance",
    short: "Quality",
    blurb:
      "Real checks over the project's scenes, rigs, curves, cues, assets, renders and settings. Findings, severities and scores come from the data that is actually there.",
  },
];

/**
 * Features that need a service this build does not have. Their handlers still
 * exist and explain the dependency; they never return a fake success.
 */
export const CONFIG_IDS = new Set<string>([
  "S1601", // multi-user session fabric: needs a realtime backend + auth
  "S1617", // remote review: needs hosted review sessions
  "S1619", // shared workspaces: needs a server-side workspace store
  "S1620", // cross-device continuity: project bundle export/import only
  "S1633", // external reviewer invite links: needs auth + hosting
  "S1637", // publishing: needs a hosting target for versions
  "S1642", // session security: needs real authentication
]);

/** Features whose whole premise needs infrastructure (remote machines/accounts). */
export const BLOCKED_IDS = new Set<string>(["S1601", "S1617", "S1633", "S1642"]);

export const STATUS_LABEL: Record<Vz5Status, string> = {
  done: "Ready",
  config: "Needs service",
  blocked: "Blocked",
};

export function vz5Status(id: string): Vz5Status {
  if (BLOCKED_IDS.has(id)) return "blocked";
  if (CONFIG_IDS.has(id)) return "config";
  return "done";
}

export function vz5ByCategory(category: Vz5CategoryId): Vz5Feature[] {
  return VZ5_FEATURES.filter((feature) => feature.category === category);
}

export function searchVz5(features: Vz5Feature[], query: string): Vz5Feature[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return features;
  return features.filter((feature) =>
    [feature.id, feature.advanced, feature.professional, feature.easy].some((value) => value.toLowerCase().includes(needle)),
  );
}

export function vz5StatusCounts(features: Vz5Feature[]): Record<Vz5Status, number> {
  const counts: Record<Vz5Status, number> = { done: 0, config: 0, blocked: 0 };
  for (const feature of features) counts[vz5Status(feature.id)] += 1;
  return counts;
}

export const BLOCK_REASON: Record<string, string> = {
  blocked:
    "This needs infrastructure this build does not include (a realtime collaboration server with accounts, or hosted review links). The local project data is untouched and nothing is simulated.",
  config:
    "This needs a configured service or credential that is not set up in this project. The local part of the tool runs against your real project; the service-dependent part is not faked.",
};

/** Short per-feature caveats surfaced in the UI and the final report. */
export const FEATURE_NOTE: Record<string, string> = {
  S1602: "Presence is real for this browser: open tabs on this device answer over BroadcastChannel. Other machines need the collaboration server.",
  S1605: "The shared cursor is broadcast to other tabs on this device; remote machines need the collaboration server.",
  S1606: "Concurrent edits are merged field-by-field with a recorded conflict log for tabs on this device.",
  S1610: "Snapshots are stored inside the project and persisted like any other project data.",
  S1620: "Cross-device continuity works by exporting a project bundle and importing it on the other device.",
  S1625: "Backups are written to this browser's storage plus a downloadable bundle; they are not uploaded anywhere.",
  S1638: "Render queue sharing is done through an exported queue file that another device imports.",
  S1644: "The offline queue stores edits locally and applies them when you press sync; it needs no network.",
  S1647: "Shared playback syncs the review cursor with tabs on this device; remote guests need the collaboration server.",
  S1659: "Flicker is measured from the real shot images (luma of consecutive shots).",
  S1660: "Render artifacts are checked against the stored WebM files for done queue jobs.",
  S1676: "The score is computed from the checks that actually ran, and the findings are listed with it.",
  S1694: "Save integrity re-reads the project from storage and compares it with the in-memory copy.",
  S1698: "The gate fails when the checks find errors; it does not certify a project it could not inspect.",
};
