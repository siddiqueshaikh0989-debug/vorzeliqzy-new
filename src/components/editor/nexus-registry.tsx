/** VZ Animation — Nexus Panel Registry (A001–A500).
 *
 * Extended to include all 20 categories with 25 features each.
 * This registry defines which panels render for each feature group.
 */

import type { NexusPanelDef } from "./animation-features";

// ── Full Nexus Panel Registry ─────────────────────────────────────────────────
export const NEXUS_PANEL_REGISTRY: Record<string, NexusPanelDef> = {
  // === Categories 1-10 (A001-A250) ===
  "nexus-ai-agents": { id: "nexus-ai-agents", label: "AI Agents", description: "AI agent orchestration", icon: "Cpu", category: "ai-orchestration" },
  "nexus-workflow": { id: "nexus-workflow", label: "Workflow", description: "Cross-tool workflows", icon: "Zap", category: "workflow-automation" },
  "nexus-story": { id: "nexus-story", label: "Story", description: "Story creation", icon: "LayoutDashboard", category: "creative-project-mgmt" },
  "nexus-character": { id: "nexus-character", label: "Character", description: "Character design", icon: "User", category: "character" },
  "nexus-environment": { id: "nexus-environment", label: "Environment", description: "World design", icon: "Layers", category: "environment" },
  "nexus-animation": { id: "nexus-animation", label: "Animation", description: "Motion generation", icon: "Film", category: "animation" },
  "nexus-cinematic": { id: "nexus-cinematic", label: "Cinematic", description: "Storyboards", icon: "Film", category: "cinematic" },
  "nexus-voice": { id: "nexus-voice", label: "Voice", description: "Voice & audio", icon: "Mic", category: "voice" },
  "nexus-effects": { id: "nexus-effects", label: "Effects", description: "Visual effects", icon: "Wand2", category: "effects" },
  "nexus-production": { id: "nexus-production", label: "Production", description: "Production mgmt", icon: "LayoutGrid", category: "production" },
  "nexus-intelligence": { id: "nexus-intelligence", label: "Intelligence", description: "AI evaluation", icon: "Brain", category: "intelligence" },
  "nexus-export": { id: "nexus-export", label: "Export", description: "Export & ecosystem", icon: "Download", category: "export" },

  // === Categories 11-20 (A251-A500) ===
  "nexus-2d-animation": { id: "nexus-2d-animation", label: "2D Animation", description: "2D animation & frame synthesis", icon: "Layers", category: "trans-2d-animation" },
  "nexus-3d-modeling": { id: "nexus-3d-modeling", label: "3D Modeling", description: "3D modeling & sculpting", icon: "Cube", category: "3d-modeling" },
  "nexus-rigging": { id: "nexus-rigging", label: "Rigging", description: "Character rigging & skeletons", icon: "Bone", category: "rigging" },
  "nexus-motion": { id: "nexus-motion", label: "Motion Systems", description: "IK/FK & motion systems", icon: "Arrows", category: "motion-systems" },
  "nexus-keyframes": { id: "nexus-keyframes", label: "Keyframes", description: "Keyframes & animation graphs", icon: "SlidersHorizontal", category: "keyframes" },
  "nexus-facial": { id: "nexus-facial", label: "Facial Animation", description: "Facial animation & lip-sync", icon: "Face", category: "facial-animation" },
  "nexus-cinematic-2": { id: "nexus-cinematic-2", label: "Cinematography", description: "Cameras, lighting & film", icon: "Camera", category: "cinematography" },
  "nexus-vfx": { id: "nexus-vfx", label: "VFX & Compositing", description: "VFX, compositing & materials", icon: "Sparkles", category: "vfx" },
  "nexus-physics": { id: "nexus-physics", label: "Physics & Rendering", description: "Physics, simulation & rendering", icon: "Cog", category: "physics-rendering" },
  "nexus-production-2": { id: "nexus-production-2", label: "Production Orchestration", description: "Production & workflow orchestration", icon: "LayoutGrid", category: "production-orchestration" },
};

// ── Category Definitions ─────────────────────────────────────────────────────
export type NexusCategoryDef = {
  id: string;
  label: string;
  description: string;
  icon: string;
  count: number;
  codes: string;
};

export const NEXUS_CATEGORIES: NexusCategoryDef[] = [
  // === Categories 1-10 (A001-A250) ===
  { id: "ai-orchestration", label: "AI Story & Script", description: "Create and plan anime storylines", icon: "LayoutDashboard", count: 25, codes: "A001-A025" },
  { id: "character", label: "Character Design", description: "Design and manage anime characters", icon: "User", count: 25, codes: "A026-A050" },
  { id: "environment", label: "World & Environment", description: "Design backgrounds and worlds", icon: "Layers", count: 25, codes: "A051-A075" },
  { id: "animation", label: "Animation & Motion", description: "Generate anime motion", icon: "Film", count: 25, codes: "A076-A100" },
  { id: "cinematic", label: "Storyboarding", description: "Plan shots and scenes", icon: "Film", count: 25, codes: "A101-A125" },
  { id: "voice", label: "Voice & Audio", description: "Generate voices, music, sound", icon: "Mic", count: 25, codes: "A126-A150" },
  { id: "effects", label: "Visual Effects", description: "Create effects and art", icon: "Wand2", count: 25, codes: "A151-A175" },
  { id: "production", label: "Production Mgmt", description: "Manage production pipeline", icon: "LayoutGrid", count: 25, codes: "A176-A200" },
  { id: "intelligence", label: "AI Evaluation", description: "Evaluate and automate", icon: "Brain", count: 25, codes: "A201-A225" },
  { id: "export", label: "Export & Ecosystem", description: "Deliver and connect", icon: "Download", count: 25, codes: "A226-A250" },

  // === Categories 11-20 (A251-A500) ===
  { id: "trans-2d-animation", label: "2D Animation & Synthesis", description: "Trans-dimensional 2D animation", icon: "Layers", count: 25, codes: "A251-A275" },
  { id: "3d-modeling", label: "3D Modeling & Sculpting", description: "Omniversal 3D modeling", icon: "Cube", count: 25, codes: "A276-A300" },
  { id: "rigging", label: "Rigging & Skeleton", description: "Rigging and character skeletons", icon: "Bone", count: 25, codes: "A301-A325" },
  { id: "motion-systems", label: "IK/FK & Motion", description: "Inverse/forward kinematics", icon: "Arrows", count: 25, codes: "A326-A350" },
  { id: "keyframes", label: "Keyframes & Graphs", description: "Keyframes and animation graphs", icon: "SlidersHorizontal", count: 25, codes: "A351-A375" },
  { id: "facial-animation", label: "Facial Animation & Lip-Sync", description: "Facial animation and sync", icon: "Face", count: 25, codes: "A376-A400" },
  { id: "cinematography", label: "Cinematography", description: "Cameras, lighting & film", icon: "Camera", count: 25, codes: "A401-A425" },
  { id: "vfx", label: "VFX & Compositing", description: "VFX, compositing & materials", icon: "Sparkles", count: 25, codes: "A426-A450" },
  { id: "physics-rendering", label: "Physics & Rendering", description: "Physics, simulation & rendering", icon: "Cog", count: 25, codes: "A451-A475" },
  { id: "production-orchestration", label: "Production Orchestration", description: "Production & workflow orchestration", icon: "LayoutGrid", count: 25, codes: "A476-A500" },
];

// ── Panel lookup functions ───────────────────────────────────────────────────
export function getCategoryById(id: string): NexusCategoryDef | undefined {
  return NEXUS_CATEGORIES.find((c) => c.id === id);
}

export function getPanelByCategory(category: string): NexusPanelDef | undefined {
  return NEXUS_PANEL_REGISTRY[category];
}

export function getCategoriesByGroupName(groupName: string): NexusCategoryDef[] {
  return NEXUS_CATEGORIES.filter((c) => c.id.includes(groupName));
}
