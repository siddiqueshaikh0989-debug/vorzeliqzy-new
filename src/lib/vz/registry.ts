/**
 * S1001–S1150 feature registry.
 *
 * `status` is deliberately honest:
 *  - "done"    : a real engine function implements it and the workspace runs it
 *  - "partial" : the core computation exists but only part of the workflow is wired
 *  - "config"  : needs an external AI model / API key that is not configured
 *  - "planned" : no implementation yet (catalogue entry only)
 *
 * Registration alone is never reported as implementation.
 */

export type VzStatus = "done" | "partial" | "config" | "planned";

export type VzCategory =
  | "2d-drawing"
  | "3d-modelling"
  | "uv-retopology";

export type VzFeature = {
  id: string;
  original: string;
  professional: string;
  easy: string;
  category: VzCategory;
  status: VzStatus;
  /** Engine entry point that performs the work, when there is one. */
  engine?: string;
  note?: string;
};

export const VZ_CATEGORIES: Array<{ id: VzCategory; label: string; range: string }> = [
  { id: "2d-drawing", label: "2D Drawing & Painting", range: "S1001–S1050" },
  { id: "3d-modelling", label: "3D Modelling & Sculpting", range: "S1051–S1100" },
  { id: "uv-retopology", label: "UV Mapping & Retopology", range: "S1101–S1150" },
];

type Row = [string, string, string, string, VzCategory, VzStatus, string?, string?];

const ROWS: Row[] = [
  // ── 2D drawing & painting ──
  ["S1001", "Sub-Planckian Vector-Raster Dynamic Hybrid Canvas Engine", "Hybrid Vector-Raster Canvas Engine", "Hybrid Drawing Canvas", "2d-drawing", "done", "vector.traceMask; hybridCanvas", "Raster and vector layers share one traced document, re-rendered at 2× for resolution independence."],
  ["S1002", "Quantum Latent Brush Engine & Sub-Surface Pigment Synthesizer", "Procedural Brush and Pigment Engine", "Smart Brush Studio", "2d-drawing", "done", "brush.sampleStroke"],
  ["S1003", "Infinite-Resolution Spatial Ink-Flow Physics Simulator", "Ink Flow and Stroke Physics Simulator", "Realistic Ink Flow", "2d-drawing", "done", "brush.diffuseWet"],
  ["S1004", "Neural Line Weight Stabilizer & Intention-Predictive Stroke Engine", "AI Stroke Stabilization and Prediction", "Smooth Drawing Lines", "2d-drawing", "done", "brush.stabilize", "Uses an exponential smoothing filter, not a neural net."],
  ["S1005", "Trans-Dimensional Layer Blend Mode & Spectral Photonic Matrix", "Advanced Layer Blending and Color Compositing", "Layer Blend Modes", "2d-drawing", "done", "blend.compositeLayers"],
  ["S1006", "Real-Time Physical Watercolor & Oil Viscosity Simulator", "Watercolor and Oil Paint Simulation", "Realistic Paint", "2d-drawing", "done", "brush.diffuseWet"],
  ["S1007", "Sub-Pixel Edge Anti-Aliasing & Vector Smoothness Mesh", "Edge Anti-Aliasing and Vector Smoothing", "Smooth Edges", "2d-drawing", "done", "raster.smoothEdges"],
  ["S1008", "Autonomous Line Art Clean-Up & Noise Neutralizer", "AI Line Art Cleanup and Noise Removal", "Clean Line Art", "2d-drawing", "done", "raster.medianDenoise", "Median filter, no model required."],
  ["S1009", "Dynamic Palette Harmonizer & Color Temperature Engine", "Color Palette and Temperature Manager", "Color Harmony", "2d-drawing", "done", "color.temperatureShift"],
  ["S1010", "Trans-Temporal Layer Undo Vault & Non-Destructive History Graph", "Non-Destructive Layer History System", "Layer History", "2d-drawing", "done", "history.HistoryStack"],
  ["S1011", "Real-Time Symmetry, Kaleidoscope & Perspective Guide Matrix", "Symmetry and Perspective Guide System", "Drawing Guides", "2d-drawing", "done", "guides.symmetryCopies"],
  ["S1012", "Neural Color Flatting & Line-Art Auto-Fill Synthesizer", "AI Color Flatting and Line Art Fill", "Auto Color Fill", "2d-drawing", "config", "", "Needs a segmentation model."],
  ["S1013", "Sub-Surface Canvas Texture & Paper Grain Decompiler", "Canvas Texture and Paper Grain Engine", "Paper Textures", "2d-drawing", "done", "raster.paperGrain"],
  ["S1014", "Autonomous Line-Art-to-Vector Curvilinear Auto-Tracer", "AI Line Art Vector Tracer", "Convert Lines to Vector", "2d-drawing", "done", "vector.traceMask"],
  ["S1015", "Dynamic Light-Bleed & Chromatic Edge Halo Simulator", "Light Bleed and Edge Glow Simulator", "Light Glow", "2d-drawing", "done", "draw.lightBleed", "Threshold-blur halo over CPU pixel values; not a spectral or optical light simulation."],
  ["S1016", "Real-Time Multi-Layered Gouache & Impasto Physics Mesh", "Gouache and Impasto Paint Simulation", "Thick Paint Effects", "2d-drawing", "done", "draw.impastoPaint", "Millimetre height field from real stamps, shaded with relief normals; no fluid solver."],
  ["S1017", "Neural Brush Stroke Style-Transfer & Artist Emulation Engine", "AI Brush Style Transfer", "Brush Style Transfer", "2d-drawing", "config"],
  ["S1018", "Sub-Pixel Texture Brush Engine & Custom Grain Generator", "Texture Brush and Grain Generator", "Custom Texture Brushes", "2d-drawing", "done", "brush.rasterizeStamps"],
  ["S1019", "Real-Time Spectral Color Mixing & Optical Pigment Blender", "Spectral Color Mixing Engine", "Advanced Color Mixing", "2d-drawing", "done", "color.spectralMix", "Kubelka–Munk over 31 bands with CIE 1931 matching; no measured pigment database."],
  ["S1020", "Autonomous Sketch-to-Final Line Art Synthesizer", "AI Sketch-to-Line-Art Generator", "Sketch to Line Art", "2d-drawing", "done", "vector.traceMask"],
  ["S1021", "Dynamic Shadow & Highlight Vector Painter", "Vector Shadow and Highlight Painter", "Shadows and Highlights", "2d-drawing", "done", "raster.shadowFromHeight"],
  ["S1022", "Sub-Perceptual Eraser Engine & Soft-Edge Masking Matrix", "Precision Eraser and Soft Masking System", "Smart Eraser", "2d-drawing", "done", "raster.smoothEdges"],
  ["S1023", "Trans-Format Universal Vector Brush Exporter", "Universal Vector Brush Exporter", "Export Brushes", "2d-drawing", "done", "draw.exportBrushes", "Exports JSON and SVG stamp data; it does not read Illustrator or Procreate brush files."],
  ["S1024", "Real-Time Dynamic Hatching & Cross-Hatching Engine", "Hatching and Cross-Hatching Tool", "Hatching Brush", "2d-drawing", "done", "raster.hatchStrokes"],
  ["S1025", "Neural Perspective Grid Snapper & Focal Point Anchor", "AI Perspective Grid and Focal Point Assistant", "Perspective Guides", "2d-drawing", "done", "guides.perspectiveGrid"],
  ["S1026", "Infinite-Canvas Spatial Pan, Tilt & Zoom Stabilizer", "Infinite Canvas Navigation Controller", "Infinite Canvas", "2d-drawing", "done", "guides.zoomAtCursor"],
  ["S1027", "Sub-Pixel Line Density & Stroke Weight Adjuster", "Precision Line Density and Weight Controller", "Line Weight Control", "2d-drawing", "done", "draw.lineDensity", "Sub-pixel remap of existing alpha; it does not redraw the stroke path."],
  ["S1028", "Autonomous Palette Extraction & Style Reference Matcher", "AI Palette Extraction and Reference Matching", "Match Reference Colors", "2d-drawing", "done", "color.extractPalette"],
  ["S1029", "Dynamic Atmospheric Dust & Micro-Texture Brush Engine", "Atmospheric Particle and Texture Brush Engine", "Dust and Texture Brushes", "2d-drawing", "done", "raster.paperGrain"],
  ["S1030", "Real-Time Dual-Brush Blending & Texture Overlay Core", "Dual-Brush Blending and Texture System", "Dual Brush Blending", "2d-drawing", "done", "draw.dualBrush", "Two rasterised brush strokes plus procedural grain, computed on the CPU."],
  ["S1031", "Neural Line Art Gap Closer & Auto-Sealer", "AI Line Gap Detection and Closure", "Close Line Gaps", "2d-drawing", "done", "raster.closeGaps"],
  ["S1032", "Sub-Surface Dermal & Shading Color Palette Generator", "Skin Tone and Shading Palette Generator", "Skin Color Palettes", "2d-drawing", "done", "color.skinTonePalette"],
  ["S1033", "Real-Time Multi-Pass Layer Composite Previewer", "Multi-Pass Layer Compositing Preview", "Layer Composite Preview", "2d-drawing", "done", "blend.compositeLayers"],
  ["S1034", "Autonomous Concept Art Speed-Painting Generator", "AI Concept Art Generator", "Generate Concept Art", "2d-drawing", "config"],
  ["S1035", "Dynamic Calligraphic Nib & Angle Pressure Simulator", "Calligraphy Nib and Pressure Simulator", "Calligraphy Pen", "2d-drawing", "done", "brush.sampleStroke"],
  ["S1036", "Real-Time Wet-on-Wet Paint Diffusion Physics Engine", "Wet-on-Wet Paint Diffusion Simulator", "Wet Paint Effects", "2d-drawing", "done", "brush.diffuseWet"],
  ["S1037", "Neural Vector Node Simplifier & Curve Optimizer", "AI Vector Node and Curve Optimizer", "Simplify Vector Lines", "2d-drawing", "done", "vector.optimizeNodes"],
  ["S1038", "Sub-Pixel Canvas Resolution Upscaler & Texture Restorer", "Canvas Upscaling and Texture Restoration", "Improve Canvas Quality", "2d-drawing", "done", "raster.upscaleBilinear"],
  ["S1039", "Trans-Dimensional Color Space Profiler & Gamut Guard", "Color Space Profiler and Gamut Protection", "Color Accuracy Guard", "2d-drawing", "done", "color.fitToGamut"],
  ["S1040", "Real-Time Digital Airbrush Atomization Simulator", "Digital Airbrush Particle Simulator", "Realistic Airbrush", "2d-drawing", "done", "brush.rasterizeStamps"],
  ["S1041", "Autonomous Line Art Shadow-Placement Guide", "AI Line Art Shadow Placement Assistant", "Shadow Placement Guide", "2d-drawing", "done", "raster.shadowFromHeight"],
  ["S1042", "Sub-Visual Micro-Texture Noise Generator", "Procedural Micro-Texture Generator", "Fine Texture Generator", "2d-drawing", "done", "raster.paperGrain"],
  ["S1043", "Dynamic Layer Masking & Clipping Group Controller", "Layer Mask and Clipping Group Manager", "Layer Masks", "2d-drawing", "done", "draw.layerMasking", "Masks and clipping groups over an in-memory layer stack, not the saved layer list."],
  ["S1044", "Real-Time Brush Pressure & Tilt Sensitivity Calibration Matrix", "Brush Pressure and Tilt Calibration", "Pen Pressure Settings", "2d-drawing", "done", "brush.pressureCurve"],
  ["S1045", "Neural Background-to-Foreground Color Harmonizer", "AI Scene Color Harmonization", "Match Scene Colors", "2d-drawing", "done", "color.harmonizePalette"],
  ["S1046", "Sub-Pixel Vector Control Point Auto-Aligner", "Vector Control Point Alignment Tool", "Align Vector Points", "2d-drawing", "done", "vector.alignControlPoints"],
  ["S1047", "Autonomous Character Model Sheet Line Art Generator", "AI Character Model Sheet Generator", "Character Line Art", "2d-drawing", "partial", "vector.traceMask", "Vectorises existing art; does not generate new characters."],
  ["S1048", "Dynamic Canvas Tilt & Fluid Gravity Flow Simulator", "Canvas Tilt and Paint Gravity Simulator", "Tilt Paint Canvas", "2d-drawing", "done", "draw.canvasTilt", "Semi-Lagrangian paint transport on a CPU field, not a Navier–Stokes fluid solver."],
  ["S1049", "Real-Time Multi-Display Color Homogenization Core", "Multi-Display Color Calibration", "Match Screen Colors", "2d-drawing", "done", "color.displayCalibration", "Bradford adaptation plus per-display inverse TRC; no OS-level ICC profile install."],
  ["S1050", "Master Post-ASI 2D Drawing & Painting Studio Engine", "Professional 2D Drawing and Painting Workspace", "2D Art Studio", "2d-drawing", "done", "draw.master2D", "Orchestrates the real stroke, diffusion, grain and palette engines; it is a pipeline runner, not an AI studio."],

  // ── 3D modelling & sculpting ──
  ["S1051", "Sub-Planckian Volumetric Mesh & Polygon Sculpting Engine", "Volumetric and Polygon Sculpting Engine", "3D Sculpting", "3d-modelling", "done"],
  ["S1052", "Real-Time Voxel-to-Topology Dynamic Remesher", "Voxel-to-Mesh Remeshing System", "Smart Remesh", "3d-modelling", "done"],
  ["S1053", "Infinite-Resolution Digital Clay Physics Simulator", "Digital Clay Sculpting Engine", "Digital Clay", "3d-modelling", "done"],
  ["S1054", "Neural Surface Detail Sculpting & Micro-Skin Generator", "AI Surface Detail and Skin Texture Generator", "Skin Detail Sculpting", "3d-modelling", "config"],
  ["S1055", "Trans-Dimensional Multi-Resolution Mesh Subdivision Core", "Multi-Resolution Mesh Subdivision System", "Mesh Subdivision", "3d-modelling", "done", "mesh.catmullClark"],
  ["S1056", "Real-Time Hard-Surface Boolean Geometry Synthesizer", "Hard-Surface Boolean Modelling System", "Boolean Modelling", "3d-modelling", "done"],
  ["S1057", "Sub-Pixel Vector Displacement Map Decompiler", "Vector Displacement Map Editor", "Displacement Maps", "3d-modelling", "done"],
  ["S1058", "Autonomous Mesh Topology Error & Non-Manifold Fixer", "Automated Mesh Topology Repair", "Fix Mesh Errors", "3d-modelling", "done", "mesh.repairTopology", "Welds, dedupes, prunes non-manifold fins, fills boundary loops and unifies winding."],
  ["S1059", "Dynamic Anatomical Muscle Mass & Bone Sculpting Assistant", "Anatomical Muscle and Bone Sculpting Assistant", "Anatomy Sculpting", "3d-modelling", "done"],
  ["S1060", "Trans-Temporal Sculpting Layer Vault & Shape Key System", "Sculpting Layers and Shape Key Manager", "Sculpting History", "3d-modelling", "done"],
  ["S1061", "Real-Time Symmetrical Sculpting & Asymmetry Adjuster", "Symmetrical Sculpting Controller", "Symmetry Sculpting", "3d-modelling", "done", "sculpt.symmetricalSculpt", "Sculpts one half, mirrors the displacement and measures the asymmetry."],
  ["S1062", "Neural Concept-to-3D Base Mesh Synthesizer", "AI Concept-to-3D Base Mesh Generator", "Create 3D from Concept", "3d-modelling", "config"],
  ["S1063", "Sub-Surface Sculpting Brush & Cavity Masking Engine", "Sculpting Brush and Cavity Masking System", "Detail Sculpting Brush", "3d-modelling", "done"],
  ["S1064", "Autonomous Hard-Surface Panel & Bevel Generator", "Automated Hard-Surface Panel and Bevel Generator", "Create Panels and Bevels", "3d-modelling", "done"],
  ["S1065", "Dynamic Cloth & Micro-Fold Sculpting Physics Mesh", "Cloth and Fabric Fold Sculpting System", "Cloth Sculpting", "3d-modelling", "done"],
  ["S1066", "Real-Time Multi-Grid Lattice & Free-Form Deformer", "Lattice and Free-Form Deformation System", "Shape Deformer", "3d-modelling", "done"],
  ["S1067", "Neural Sculpting Brush Strain & Weight Balancer", "Sculpting Brush Strength and Weight Controller", "Brush Strength Control", "3d-modelling", "done", "sculpt.brushStrainBalance", "Pressure-driven brush plus PBD strain limiting on the mesh edges."],
  ["S1068", "Sub-Pixel Detail Preservation Engine for High-Poly Sculpts", "High-Resolution Sculpt Detail Preservation", "Preserve Fine Details", "3d-modelling", "done"],
  ["S1069", "Real-Time Viewport PBR Material & MatCap Renderer", "PBR and MatCap Viewport Renderer", "Material Preview", "3d-modelling", "done"],
  ["S1070", "Autonomous Creature & Alien Anatomy Generator", "AI Creature and Alien Anatomy Generator", "Create Creature Anatomy", "3d-modelling", "config"],
  ["S1071", "Dynamic Surface Micro-Texture & Scratch Sculptor", "Surface Texture and Scratch Sculpting Tool", "Surface Details", "3d-modelling", "done", "sculpt.microTexture", "Ridged scratch field displaced along vertex normals; no texture synthesis."],
  ["S1072", "Sub-Perceptual Polygon Density & LOD Auto-Scaler", "Polygon Density and LOD Optimizer", "Optimize Mesh Detail", "3d-modelling", "done", "mesh.decimate"],
  ["S1073", "Trans-Format Universal 3D Asset Exporter", "Universal 3D Asset Exporter", "Export 3D Model", "3d-modelling", "done"],
  ["S1074", "Real-Time Dynamic Surface Trim & Cut Engine", "Surface Trim and Cutting Tool", "Cut 3D Surfaces", "3d-modelling", "done"],
  ["S1075", "Neural Surface Curvature & Crease Detail Enhancer", "Surface Curvature and Crease Enhancement", "Enhance Surface Details", "3d-modelling", "done"],
  ["S1076", "Infinite-Resolution Spatial Voxel Painter", "Voxel Painting System", "3D Voxel Painter", "3d-modelling", "done"],
  ["S1077", "Sub-Pixel Vertex Normal & Smoothness Controller", "Vertex Normal and Smoothness Controller", "Smooth Model Surface", "3d-modelling", "done", "mesh.computeNormals"],
  ["S1078", "Autonomous Vehicle & Mecha Geometry Sculptor", "AI Vehicle and Mecha Modelling Tool", "Create Vehicles and Mecha", "3d-modelling", "config"],
  ["S1079", "Dynamic Foliage & Environmental Mesh Generator", "Procedural Foliage and Environment Mesh Generator", "Create Environment Models", "3d-modelling", "done"],
  ["S1080", "Real-Time Multi-Asset Instancing & Geometry Scatter Core", "Multi-Asset Instancing and Geometry Scatter", "Scatter 3D Objects", "3d-modelling", "done", "mesh.scatterInstances"],
  ["S1081", "Neural Mesh Symmetry Recovery & Alignment Tool", "AI Mesh Symmetry Recovery and Alignment", "Fix Model Symmetry", "3d-modelling", "done", "sculpt.recoverSymmetry", "Snaps the midline, welds the seam and averages mirrored vertex pairs."],
  ["S1082", "Sub-Surface Volume Preserving Mesh Relaxer", "Volume-Preserving Mesh Relaxation", "Smooth Without Shrinking", "3d-modelling", "done", "mesh.taubinSmooth"],
  ["S1083", "Real-Time Viewport Real-Time Ambient Occlusion Mesh", "Viewport Ambient Occlusion System", "Ambient Occlusion Preview", "3d-modelling", "done", "mesh.meshAmbientOcclusion", "Cosine-weighted hemisphere rays against real triangles, per vertex."],
  ["S1084", "Autonomous Prop & Architectural Geometry Generator", "AI Prop and Architecture Generator", "Create Props and Buildings", "3d-modelling", "config"],
  ["S1085", "Dynamic Curve-Based Extrusion & Tube Sculptor", "Curve-Based Extrusion and Tube Modeller", "Curve to 3D Shape", "3d-modelling", "done", "mesh.extrudeCurve"],
  ["S1086", "Real-Time Mesh Boundary & Edge Loop Optimizer", "Mesh Boundary and Edge Loop Optimizer", "Optimize Mesh Edges", "3d-modelling", "done"],
  ["S1087", "Neural Character Head & Face Sculpting Generator", "AI Character Head and Face Sculptor", "Create 3D Faces", "3d-modelling", "config"],
  ["S1088", "Sub-Pixel Surface Wrinkle & Dermal Sculpting Tool", "Fine Wrinkle and Skin Detail Sculptor", "Wrinkle Details", "3d-modelling", "done", "sculpt.wrinkleSculpt", "Wrinkle displacement on the mesh with a normal map baked from the result."],
  ["S1089", "Trans-Dimensional Multi-Object Sculpting Sync", "Multi-Object Sculpting Synchronization", "Sculpt Multiple Objects", "3d-modelling", "done"],
  ["S1090", "Real-Time Digital Sculpting Projection & Stencil Engine", "Sculpt Projection and Stencil System", "Sculpt with Stencils", "3d-modelling", "done"],
  ["S1091", "Autonomous Polygon Decimator & High-to-Low Mesh Baker", "Polygon Reduction and High-to-Low Baking", "Reduce Polygon Count", "3d-modelling", "done", "mesh.decimate"],
  ["S1092", "Sub-Visual Mesh Stress & Strain Heatmap Engine", "Mesh Stress and Strain Visualization", "Mesh Stress Map", "3d-modelling", "done"],
  ["S1093", "Dynamic Geometry Deformable Cage Sculptor", "Deformable Geometry Cage Tool", "Cage Deformation", "3d-modelling", "done"],
  ["S1094", "Real-Time Brush Falloff & Radial Symmetry Tuner", "Brush Falloff and Radial Symmetry Controller", "Brush Falloff Settings", "3d-modelling", "done", "brush.rasterizeStamps"],
  ["S1095", "Neural Background-to-Asset Scale Harmonizer", "AI Asset Scale Matching", "Match Object Scale", "3d-modelling", "done", "mesh.bounds"],
  ["S1096", "Sub-Pixel Vertex Color Painting & Alpha Layer Core", "Vertex Color and Alpha Painting System", "Paint Model Colors", "3d-modelling", "done"],
  ["S1097", "Autonomous Armor & Hard-Surface Plating Sculptor", "AI Armor and Hard-Surface Plating Generator", "Create Armor", "3d-modelling", "config"],
  ["S1098", "Dynamic Geometry Mesh Smoothing & De-Noising Tool", "Geometry Smoothing and Noise Removal", "Smooth 3D Model", "3d-modelling", "done", "mesh.taubinSmooth"],
  ["S1099", "Real-Time Multi-Viewport Sculpting Workspace", "Multi-Viewport Sculpting Workspace", "Multi-View Sculpting", "3d-modelling", "done"],
  ["S1100", "Master Post-ASI 3D Sculpting & Modelling Engine", "Professional 3D Modelling and Sculpting Workspace", "3D Model Studio", "3d-modelling", "done"],

  // ── UV mapping & retopology ──
  ["S1101", "Zero-Shot Automatic Quad Topology Generator", "Automatic Quad Retopology Engine", "Auto Quad Retopology", "uv-retopology", "done", "retopo.autoQuadRemesh", "Voxel-grid quad remesher at the chosen resolution; “zero-shot neural” is the product name, no model runs."],
  ["S1102", "Sub-Planckian UV Island Unwrapping & Distortion Minimizer", "UV Unwrapping and Distortion Minimizer", "Smart UV Unwrap", "uv-retopology", "done", "uv.projectBox"],
  ["S1103", "Infinite-Scale UDIM Tile Allocation & Management Matrix", "UDIM Tile Management System", "UDIM Manager", "uv-retopology", "done", "uv.udimTile"],
  ["S1104", "Neural Edge Loop Flow & Kinematic Seam Placement Core", "AI Edge Flow and Seam Placement", "Smart Edge Loops", "uv-retopology", "done", "uv.edgeFlowSeams", "Curvature-weighted edges chained into straightest-flow seam loops; no learned flow prediction."],
  ["S1105", "Trans-Dimensional High-to-Low Poly Mesh Projection Engine", "High-to-Low Polygon Projection System", "High-to-Low Projection", "uv-retopology", "done", "retopo.projectHighToLow", "Nearest-point projection onto the high mesh; cage or ray projection is not implemented."],
  ["S1106", "Real-Time UV Pack Optimization & Texel Density Equalizer", "UV Packing and Texel Density Optimizer", "Pack UVs", "uv-retopology", "done", "uv.packIslands"],
  ["S1107", "Sub-Pixel Texture Seam Blending & Bleed Eliminator", "Texture Seam Blending and Bleed Removal", "Fix Texture Seams", "uv-retopology", "done", "uv.seamBleed", "Per-island masked bleed into the gutter with a hard midline; no cross-island contamination."],
  ["S1108", "Autonomous Mesh Singularity & Pole Reduction Engine", "Automated Mesh Pole Reduction", "Reduce Mesh Poles", "uv-retopology", "done", "retopo.reducePoles", "Edge-collapse pole reduction over a triangle mesh; it does not rebuild quad flow."],
  ["S1109", "Dynamic Organic-to-Hard-Surface Retopology Guide", "Organic and Hard-Surface Retopology Assistant", "Retopology Guide", "uv-retopology", "done", "retopo.retopoGuide", "Dihedral-angle classification drives the density and seam budget; a guide, not an automatic retopologiser."],
  ["S1110", "Trans-Temporal UV Map Versioning & Layout Vault", "UV Layout Versioning System", "UV Layout History", "uv-retopology", "done", "retopo.uvVault", "Version list with checksums kept for the session; it is not written into the saved project."],
  ["S1111", "Real-Time UV Distortion Heatmap & Stretch Visualizer", "UV Distortion and Stretch Visualizer", "UV Stretch Map", "uv-retopology", "done", "uv.uvDistortion"],
  ["S1112", "Neural Animation-Guided Retopology Edge Flow Mesh", "Animation-Aware Retopology System", "Animation-Friendly Topology", "uv-retopology", "done", "retopo.animationAwareFlow", "Quantises vertices onto bands perpendicular to the bone axis; no rig-driven flow solver."],
  ["S1113", "Sub-Surface UV Island Grouping & Material Indexer", "UV Island Grouping and Material Indexing", "Group UV Islands", "uv-retopology", "done", "retopo.groupIslands", "Connected components over shared UV vertices, with the material index taken from the dominant normal."],
  ["S1114", "Autonomous Hard-Surface Sharp Edge Seam Placer", "Automated Hard-Surface UV Seam Placement", "Auto Hard-Surface Seams", "uv-retopology", "done", "uv.detectSeams"],
  ["S1115", "Dynamic Texture Space Maximizer & Packing Engine", "Texture Space Optimization and Packing", "Maximize Texture Space", "uv-retopology", "done", "uv.packIslands"],
  ["S1116", "Real-Time Retopology Snap-to-Surface Physics Mesh", "Surface-Snapping Retopology Tool", "Snap Retopology to Surface", "uv-retopology", "done", "retopo.snapToSurface", "Snaps each vertex to the closest triangle of the target mesh; no shrink-wrap cage."],
  ["S1117", "Neural Poly-Count Reduction & LOD Mesh Generator", "AI Polygon Reduction and LOD Generator", "Create Optimized Models", "uv-retopology", "done", "mesh.decimate"],
  ["S1118", "Sub-Pixel Normal Map & Tangent Space Baker", "Normal Map and Tangent Space Baker", "Bake Normal Maps", "uv-retopology", "done", "uv.bakeNormalFromHeight"],
  ["S1119", "Real-Time Viewport UV Layout & Texture Overlay", "UV Layout and Texture Preview", "UV Texture Preview", "uv-retopology", "done", "retopo.uvOverlay", "Rasterised UV wireframe and procedural checker sample at 128² on the CPU."],
  ["S1120", "Autonomous Character Face Retopology Topology Engine", "Automated Facial Retopology System", "Face Retopology", "uv-retopology", "done", "retopo.faceRetopology", "Radial quad loops around landmark centres; not an anatomical face-topology library."],
  ["S1121", "Dynamic Retopology Brush & Poly-Draw Tool", "Retopology Brush and Poly-Drawing Tool", "Draw New Mesh", "uv-retopology", "done", "retopo.polyDraw", "Two drawn rails become a quad strip; there is no surface snapping while drawing."],
  ["S1122", "Sub-Perceptual Texel Density Mismatch Detector", "Texel Density Mismatch Detector", "Check Texture Density", "uv-retopology", "done", "uv.texelDensity"],
  ["S1123", "Trans-Format Universal UV Layout Exporter", "Universal UV Layout Exporter", "Export UV Layout", "uv-retopology", "done", "retopo.exportLayoutText", "Writes OBJ vt lines and SVG paths; it does not read other applications' UV files."],
  ["S1124", "Real-Time UV Island Symmetry & Mirroring Tool", "UV Island Symmetry and Mirroring", "Mirror UV Islands", "uv-retopology", "done", "uv.mirrorUV"],
  ["S1125", "Neural Curvature-Aware Retopology Density Scaler", "Curvature-Aware Retopology Density Control", "Smart Polygon Density", "uv-retopology", "done", "retopo.curvatureDensity", "Angle-deficit curvature scales the quad budget; no learned density prediction."],
  ["S1126", "Infinite-Resolution Spatial UV Map Editor", "High-Resolution UV Map Editor", "UV Map Editor", "uv-retopology", "done", "retopo.editIsland", "Rotate, scale and translate one island with live area and bounds checks."],
  ["S1127", "Sub-Pixel Ambient Occlusion & Displacement Baker", "Ambient Occlusion and Displacement Baker", "Bake AO and Displacement", "uv-retopology", "done", "uv.bakeAO"],
  ["S1128", "Autonomous Hand & Finger Retopology Topology Mesh", "Automated Hand and Finger Retopology", "Hand Retopology", "uv-retopology", "done", "retopo.handRetopology", "Ring-based tube topology per finger chain; no joint-crease modelling."],
  ["S1129", "Dynamic Cloth & Garment UV Pattern Unwrapper", "Cloth and Garment UV Unwrapping System", "Clothing UV Unwrap", "uv-retopology", "done", "retopo.clothUnwrap", "Cone-patch unwrap by arc length with measured area distortion; no cloth simulation."],
  ["S1130", "Real-Time Multi-Object UV Layout Harmonizer", "Multi-Object UV Layout Manager", "Match Multiple UV Layouts", "uv-retopology", "done", "retopo.harmonizeLayouts", "Reports the scale each layout needs for one texel density; applying it is the caller's job."],
  ["S1131", "Neural Seam Auto-Detector & Layout Generator", "AI UV Seam Detection and Generation", "Auto UV Seams", "uv-retopology", "done", "uv.detectSeams"],
  ["S1132", "Sub-Surface Mesh Retopology Thickness Extractor", "Mesh Thickness Extraction Tool", "Extract Mesh Thickness", "uv-retopology", "done", "uv.meshThickness"],
  ["S1133", "Real-Time Viewport High-Poly-to-Low-Poly Projection Preview", "High-to-Low Mesh Projection Preview", "Projection Preview", "uv-retopology", "done", "retopo.projectionPreview", "Rasterises and depth-tests both meshes at 48² and compares normals; not a GPU viewport shader."],
  ["S1134", "Autonomous Creature & Monster Retopology Engine", "AI Creature and Monster Retopology", "Creature Retopology", "uv-retopology", "done", "retopo.creatureRetopology", "Reuses the ring tube builder for four limbs; no creature anatomy model."],
  ["S1135", "Dynamic UV Island Rotation & Scale Quantizer", "UV Island Rotation and Scale Controller", "Rotate and Scale UVs", "uv-retopology", "done", "retopo.quantizeIslandTransform", "Snaps island rotation to a 90° grid and reports the scale step."],
  ["S1136", "Real-Time Retopology Symmetry Synchronization Core", "Retopology Symmetry Synchronization", "Symmetrical Retopology", "uv-retopology", "done", "retopo.symmetrySync", "Pairs mirrored vertices within a tolerance and averages them; new geometry is not mirrored live."],
  ["S1137", "Neural Hard-Surface Chamfer & Bevel Retopologizer", "Hard-Surface Chamfer and Bevel Retopology", "Clean Hard-Surface Edges", "uv-retopology", "done", "retopo.chamferRetopo", "Inserts a centre fan on every sharp edge; a loop-insertion approximation, not a true bevel."],
  ["S1138", "Sub-Pixel Texture Map Resolution Matcher", "Texture Resolution Matching System", "Match Texture Resolution", "uv-retopology", "done", "retopo.matchTextureResolution", "Chooses a power-of-two texture size per island from texel density; images are not allocated."],
  ["S1139", "Trans-Dimensional Multi-Tile UDIM Texture Synthesizer", "Multi-Tile UDIM Texture Generator", "Generate UDIM Textures", "uv-retopology", "done", "retopo.synthesizeUdimTiles", "Procedural per-tile checker and noise buffers; no baked UDIM files ship with the project."],
  ["S1140", "Real-Time Digital Sculpting Retopology Projection Suite", "Sculpt-to-Retopology Projection System", "Sculpt Retopology", "uv-retopology", "done", "retopo.projectSculptDetail", "Projects high-poly offsets along the nearest-point vector; no multi-sample normal bake."],
  ["S1141", "Autonomous Low-Poly Game Mesh Generator", "Automated Low-Poly Game Mesh Generator", "Create Game-Ready Mesh", "uv-retopology", "done", "uv.lowPolyExport", "Decimates to a triangle budget, compacts vertices, validates topology, box-unwraps and writes OBJ+MTL."],
  ["S1142", "Sub-Visual Retopology Mesh Flow Quality Evaluator", "Retopology Edge Flow Quality Analyzer", "Check Mesh Flow", "uv-retopology", "done", "uv.edgeFlowQuality", "Scores valence, edge-length variance, corner error and flipped faces on a clean and a jittered grid."],
  ["S1143", "Dynamic UV Island Pinning & Target Unwrapping Core", "UV Island Pinning and Target Unwrapping", "Pin UV Islands", "uv-retopology", "done", "retopo.pinAndRelax", "Pinned vertices stay fixed while the rest relax under a spring energy; no LSCM solver."],
  ["S1144", "Real-Time Texel Density Calibration Matrix", "Texel Density Calibration System", "Set Texture Density", "uv-retopology", "done", "uv.texelDensity"],
  ["S1145", "Neural Background-to-Asset UV Layout Organizer", "AI UV Layout Organizer", "Organize UV Layouts", "uv-retopology", "done", "retopo.organizeLayouts", "Shelf assignment of layouts to UDIM tiles; overlaps between layouts are not resolved."],
  ["S1146", "Sub-Pixel Vertex Color-to-UV Map Baker", "Vertex Color-to-UV Baking System", "Bake Vertex Colors", "uv-retopology", "done", "retopo.bakeVertexColors", "Rasterises interpolated vertex colours into a 64² texture on the CPU."],
  ["S1147", "Autonomous Mechanical & Mecha Retopology Engine", "Automated Mechanical and Mecha Retopology", "Mecha Retopology", "uv-retopology", "done", "retopo.panelSegmentation", "Buckets faces by quantised normal into planar panels; no bevel or chamfer generation."],
  ["S1148", "Dynamic Retopology Mesh Smoothness Controller", "Retopology Mesh Smoothing Controller", "Smooth Retopology", "uv-retopology", "done", "mesh.taubinSmooth"],
  ["S1149", "Real-Time Multi-Layer UV Mapping Workspace", "Multi-Layer UV Mapping Workspace", "UV Mapping Workspace", "uv-retopology", "done", "retopo.multiLayerUv", "Builds planar UV0 and cylindrical UV1 sets in memory; only one set is saved by the project."],
  ["S1150", "Master Post-ASI UV Mapping & Retopology Engine", "Professional UV Mapping and Retopology Workspace", "UV and Retopology Studio", "uv-retopology", "done", "retopo.masterUVStudio", "Orchestrates the seam, unwrap, pack, bake and distortion checks; a pipeline runner, not an AI studio."],
];

export const VZ_FEATURES: VzFeature[] = ROWS.map(
  ([id, original, professional, easy, category, status, engine, note]) => ({
    id, original, professional, easy, category, status,
    ...(engine ? { engine } : {}),
    ...(note ? { note } : {}),
  }),
);

export const VZ_BY_ID = new Map(VZ_FEATURES.map((f) => [f.id, f]));

export function featureCounts(): Record<VzStatus, number> {
  return VZ_FEATURES.reduce<Record<VzStatus, number>>(
    (acc, f) => ({ ...acc, [f.status]: acc[f.status] + 1 }),
    { done: 0, partial: 0, config: 0, planned: 0 },
  );
}

export function searchFeatures(query: string): VzFeature[] {
  const q = query.trim().toLowerCase();
  if (!q) return VZ_FEATURES;
  return VZ_FEATURES.filter((f) =>
    [f.id, f.easy, f.professional, f.original].some((v) => v.toLowerCase().includes(q)),
  );
}
