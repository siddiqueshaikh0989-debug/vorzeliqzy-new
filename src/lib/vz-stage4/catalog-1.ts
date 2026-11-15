/**
 * Batch 4, stage 1 — S751–S775 (2D animation production and drawing).
 *
 * Original names are verbatim from the batch-4 specification; professional and
 * easy names are its columns. Rows whose name claims raster painting or a mesh
 * puppet solver this build does not have are `partial` with the exact gap.
 */
import type { Stage3Feature } from "../vz-stage3/catalog";

export type Stage4Feature = Stage3Feature;

export const STAGE4A_FEATURES: Stage4Feature[] = [
  { id: "S751", original: "Advanced 2D Character Animation Workspace", professional: "Integrated 2D Character Animation System", easy: "2D Animation Studio", status: "done" },
  { id: "S752", original: "Vector Character Drawing Engine", professional: "Vector Character Drawing System", easy: "Character Drawing", status: "done" },
  { id: "S753", original: "Raster Frame Animation Workspace", professional: "Raster Frame Animation System", easy: "Frame Animator", status: "partial", note: "Creates and audits the shot's real raster cels on the frame timeline; painting strokes happens in the drawing canvas, not this panel." },
  { id: "S754", original: "Multi-Plane Background Composer", professional: "Multi-Plane Background Composition System", easy: "Background Composer", status: "done" },
  { id: "S755", original: "Perspective Drawing Guide Engine", professional: "Perspective Drawing Assistance System", easy: "Perspective Guide", status: "done" },
  { id: "S756", original: "Dynamic Brush Stabilization Core", professional: "Real-Time Brush Stabilization System", easy: "Smooth Brush", status: "done" },
  { id: "S757", original: "Vector Stroke Editing Suite", professional: "Vector Stroke Editing System", easy: "Stroke Editor", status: "done" },
  { id: "S758", original: "Smart Frame Inbetween Generator", professional: "Assisted Frame Inbetweening System", easy: "Inbetween Maker", status: "partial", note: "Interpolates vector path anchors between two drawings; it does not generate raster cels from pixels." },
  { id: "S759", original: "Character Turnaround Sheet Builder", professional: "Character Turnaround Sheet Generator", easy: "Turnaround Maker", status: "done" },
  { id: "S760", original: "Layered Character Drawing Manager", professional: "Character Drawing Layer Management System", easy: "Drawing Layers", status: "done" },
  { id: "S761", original: "Multi-View Drawing Reference Board", professional: "Multi-View Reference Management System", easy: "Reference Board", status: "done" },
  { id: "S762", original: "Line Art Cleanup and Smoothing Engine", professional: "Line Art Cleanup System", easy: "Clean Line Art", status: "done" },
  { id: "S763", original: "Automatic Color Region Detection Tool", professional: "Color Region Detection System", easy: "Color Region Finder", status: "partial", note: "Detects closed vector regions and fills them from the palette; raster cels are not scanned for regions." },
  { id: "S764", original: "Character Palette Consistency Manager", professional: "Character Color Palette Management System", easy: "Color Consistency", status: "done" },
  { id: "S765", original: "2D Camera Pan and Zoom Animator", professional: "2D Camera Movement Animation System", easy: "2D Camera", status: "done" },
  { id: "S766", original: "Parallax Background Motion Controller", professional: "Parallax Background Animation System", easy: "Parallax Motion", status: "done" },
  { id: "S767", original: "Frame Exposure Duration Controller", professional: "Frame Exposure Timing System", easy: "Frame Duration", status: "done" },
  { id: "S768", original: "Drawing Registration and Alignment Tool", professional: "Animation Drawing Registration System", easy: "Drawing Alignment", status: "done" },
  { id: "S769", original: "Vector Shape Morphing Engine", professional: "Vector Shape Morph Animation System", easy: "Shape Morph", status: "done" },
  { id: "S770", original: "Animated Path Drawing Controller", professional: "Animated Vector Path System", easy: "Draw-on Animation", status: "partial", note: "Builds a progressive stroke sequence plus an opacity reveal; the stage renderer draws whole shapes, so there is no stroke dash-offset reveal." },
  { id: "S771", original: "2D Character Deformation Puppet Tool", professional: "2D Puppet Deformation System", easy: "2D Puppet", status: "partial", note: "Warps vector anchor points with a falloff around the pivot; raster cels have no puppet pins." },
  { id: "S772", original: "Multi-Layer Character Cutout Animator", professional: "2D Cutout Character Animation System", easy: "Cutout Animator", status: "done" },
  { id: "S773", original: "Drawing Reference Opacity Controller", professional: "Reference Image Opacity Management", easy: "Reference Opacity", status: "done" },
  { id: "S774", original: "2D Animation Playback Performance Monitor", professional: "2D Playback Performance Analyzer", easy: "Playback Monitor", status: "partial", note: "Measures CPU sampling of the project's layer keyframes per frame; viewport draw and GPU time are not measured." },
  { id: "S775", original: "2D Scene Assembly and Preview System", professional: "2D Scene Assembly Workspace", easy: "2D Scene Builder", status: "done" },
];

export const STAGE4A_BY_ID = new Map(STAGE4A_FEATURES.map((feature) => [feature.id, feature]));
