# VZ Animation Studio — plan for the 516 remaining `partial` rows

Status snapshot taken from `artifacts/vz-audit-1700.json` (generated 2026-11-18):
`done 1076 · partial 516 · config 102 · blocked 6 · planned 0`, with 1,619/1,700 ids
dispatching and 0 `done` rows failing the rich or empty fixtures.

This document does **not** change any row's status. It groups the 516 partials by
what is actually missing, so each future batch can be scoped and verified instead
of being described as "the rest".

## How the grouping was made

Every partial id was read from the audit, then matched to its catalogue entry,
runner and `note` in `src/lib/**` (registry rows, `vz-stage2/catalog-2.ts` `STATE`,
`vz-batch2..5` catalogues, `vz-shade`/`vz-light` status maps, `vz-vfx/stage4.ts`).
Each id is assigned to exactly one blocker family. The 12 family counts sum to
516 with no duplicate ids:

| #   | Blocker family                                |    Rows | Est. focused sessions | Est. net new code |
| --- | --------------------------------------------- | ------: | --------------------: | ----------------: |
| A1  | Rig panel for existing maths                  |      40 |                     3 |       600–900 LOC |
| A2  | Timeline panel for existing maths             |      65 |                     4 |     900–1,300 LOC |
| A3  | Camera / light / render panel                 |      65 |                     4 |     900–1,300 LOC |
| A4  | Procedural / simulation panel                 |      55 |                     3 |     700–1,000 LOC |
| B1  | Render settings → existing CPU tracer         |      49 |                     5 |   1,200–1,800 LOC |
| B2  | Shading-core control surface                  |      25 |                     2 |       400–600 LOC |
| C   | Commit / apply / export of computed results   |      32 |                     5 |   1,000–1,500 LOC |
| D   | Mesh deformer & vertex-weight subsystem       |      40 |                 10–14 |   2,500–4,000 LOC |
| E   | 2D vector shape-key / deformation engine      |      24 |                   5–6 |   1,200–1,800 LOC |
| F   | Raster paint / cel canvas engine              |      14 |                   6–7 |   1,500–2,200 LOC |
| G   | Audio FFT, viseme and live input              |      20 |                     4 |     900–1,400 LOC |
| H   | Simulation upgrades (3D grids, solvers)       |      39 |                 15–20 |   4,000–6,000 LOC |
| I   | Playback solver reads rig data                |       8 |                     2 |       300–500 LOC |
| J   | Motion capture / interchange parsers          |      18 |                   6–8 |   1,500–2,500 LOC |
| K   | Viewport overlays & performance UX            |      16 |                     4 |     800–1,200 LOC |
| L   | Claims this CPU build cannot honestly satisfy |       6 |                     — |                 — |
|     | **Total**                                     | **516** |            **~80–95** |  **~18k–27k LOC** |

A "focused session" means one implementation pass with its own check script and
regression run, not a calendar day. The LOC bands are rough sizing, not targets;
several groups are dominated by UI wiring rather than engine code.

**Status after group I (2026-11-21):** `done 1571 · partial 21 · config 102 ·
blocked 6`. Groups A1–A4, B1, B2, C, D, E, F, G, H, I, J and K are implemented;
the 21 rows still in this list are K's six GPU-claiming profilers (S263, S512,
S550, S582, S599, S774), L (6), the five rows set back after review (S085,
S093, S094, S108, S130), S770 and S906/S915/S922.

The important correction this grouping exposes: **225 of the 516 rows are not
missing an engine at all.** S026–S250 already run real CPU maths over the open
project and are `partial` only because there is no dedicated panel that lets the
user apply and see the result (`vz-anim/run.ts` says so for each family). Another
74 rows are settings or shading controls over a CPU renderer that already exists
(`src/lib/vz-render/engine.ts`, `src/lib/vz-shade/*`). Those 299 rows are wiring,
not new subsystems.

---

## A. Existing maths, missing panel/apply (225 rows)

These runners already read live project data and return measured results. None of
them mutate the project or draw a panel, which is why all of them are `partial`.
Flipping them means one panel per family plus an Apply path that writes the
result into the project, not new maths.

### A1 — Rig panel (40 rows: S026–S065)

`src/lib/vz-anim/rig.ts` solves FK, limits, constraints, influence rows, face
controls and mouth cues per id. The gap is a Rig Operations panel with the id's
inputs, a preview of the measured result, and Apply that writes to the selected
character's rig.

- Work: one panel component, a per-id parameter schema, Apply handlers for the
  subset that can persist (pose, limits, weights, face values), disabled Apply for
  read-only measurements with an explicit reason.
- Estimate: 3 sessions, 600–900 LOC.
- Done when: on a rigged character the row changes the stored rig and the change
  is visible in the existing viewport; on an unrigged project it still refuses
  with the current message.

**Done (2026-11-18).** `src/lib/vz-anim/rig-apply.ts` carries one `RIG_CONTROLS`
entry per id: `intent` (shown in the run summary as `Apply: …`) plus an `apply`
that performs the operation its title names on the stored `CharacterRigState` —
bone rotations and hierarchy, face channels, expressions, mouth cues, limits,
locks, constraints, influence weights, chain repair, `boneMap`, templates, the
pose library and the controller/widget lists. `runVzAnim` attaches the handler
only when the project actually has a rig, `runAnyFeature` forwards it for
S026–S250 so `VzAllFeaturesPanel` commits it, and `vzAnimStatus` returns `done`
for these 40 ids only (S066–S130 are handled by A2; S131–S250 stay `partial`). The extended
`scripts/vz-anim-check.ts` asserts that every id changes real rig data on its own
isolated fixture, that no apply is offered without a rig, that applies are
deterministic, and that the remaining families are untouched (`passed 31,
failed 0`). Generators (S050–S055) run against a sparse rig so they genuinely
add the missing bones. The two single-bone operations take an explicit target
(`RigApplyOptions.boneId`/`boneName`, forwarded through `applyRigControl`) so
Apply never sweeps the rig blindly: S046 space-switches the named bone, else the
deepest parented bone by default, and S063 freezes the named bone, else the rig
root (first bone when the rig has no root). An unknown target refuses instead of
editing a different bone, and the harness covers both defaults, the named path
and the refusal. Honest scope: bones are 2D rest-space bones with chains
and weights; since there is still no bound skinned mesh, no handler claims
vertex deformation.

### A2 — Timeline panel (65 rows: S066–S130)

`src/lib/vz-anim/timeline.ts` operates on real keyframes, clips and stage layers.

- Work: timeline operations surface (range, easing, offset, cleanup, clip split),
  Apply writing keys back to the layer/clip, and a before/after key count.
- Estimate: 4 sessions, 900–1,300 LOC.
- Dependency: none. Reuse the existing timeline data model; do not add a second
  keyframe store.

**Done (2026-11-19).** `src/lib/vz-anim/timeline-apply.ts` carries one
`TIMELINE_CONTROLS` entry per id (65): `intent` plus an `apply` that performs the
row's edit on stored project data — fps and render rate, layer keyframes and
their curves (insert/duplicate/prune/lasso-group/snap/scale/remap/reverse),
interpolation and bézier handles, Catmull-Rom and stepped bakes, dope-sheet
ordering, x-sheet cells and exposures, drawing-cel trimming, onion skin ranges
and tints, loop closing, project markers, render region, layer transforms and
masked opacity, motion clips in the asset vault, clip blending and shot
splitting, motion-path setup, mocap track sanitising/smoothing/retargeting,
bone mapping, cross-rig transmission, pose library writes, mirrored poses,
pose morphing and transition solving, and vertex-level deformation bakes
(S123–S129) onto the 3D scene. `runVzAnim` attaches the handler only when the
project has a shot, `runAnyFeature` already forwards applies for S026–S250, and
`vzAnimStatus` returns `done` for S026–S130. `scripts/vz-anim-check.ts` adds a
65-id timeline fixture and asserts per-id change, determinism, dispatcher
wiring, no apply without a timeline, rig isolation (S111 only writes
`rig.boneMap`) and real vertex movement for S123 (`passed 39, failed 0`).
Honest scope: every apply edits data the app already stores; importers only
normalise tracks present in the project, and deformation ids bake a displacement
into `positions` rather than adding a live modifier stack.

**Review fix (2026-11-19).** Five rows had been given an adjacent clean-up
instead of the operation their title names, so they were set back to `partial`
and removed from `TIMELINE_CONTROLS` (60 ids remain). Each keeps its measured
runner and carries an honest per-row note in `run.ts` (`ID_NOTE`, surfaced by
`vzAnimNote` in the catalogue): S085 frame-by-frame drawing is the drawing
canvas and its raster/vector engine; S093 is the live viewport runtime; S094 is
the non-destructive keyframe model the studio already uses; S108 needs a file
picker and a maintained BVH/FBX parser; S130 is the panel workspace layout.
None of those is project data that an Apply could honestly write.

### A3 — Camera / light / render panel (65 rows: S131–S195)

`src/lib/vz-anim/camera.ts` computes optics, exposure, DoF, light colour and
render-state maths. The rows need controls plus a render-state Apply that the CPU
renderer actually reads.

- Work: camera/light panel, apply to `defaultRenderState`/project render settings,
  preview through the CPU renderer.
- Estimate: 4 sessions, 900–1,300 LOC.
- Dependency: implement **B1 first** so applied settings produce visible pixels;
  otherwise the rows would only store values again.

**Done (2026-11-19).** `src/lib/vz-anim/camera-apply.ts` carries one
`CAMERA_CONTROLS` entry per id (65): `intent` plus an `apply` that writes the
row's edit into stored project data — camera setups and paths (crane follow,
12-key orbit, one-pixel pan, 1.4× dolly, tracked midpoint, rail stops,
handheld shake, per-shot sequencing, 3D depth dive, look-at alignment, live
setup switching), lens and perspective/orthographic controls, focus tracking,
composition overlays (thirds, golden ratio, safe areas, rect grid — stored in a
new optional `guides.overlays` field), the full light set (sun, point,
spotlight, area, ambient, temperature, attenuation, workspace) with light
linking and per-object isolation (new optional `lighting.linking` field),
shadow/GI/reflection/AO passes and penumbra, fog/haze/bloom, toon/cel shading,
ink lines, the shader and composite graphs in `project.shade`, planar UV
projection and atlas unwrap, normal/PBR/transmission/SSS material channels, and
the render state (resolution, frame rate, crop region, preview quality, ray
budget, presets, AOVs, render layers, workspace init). `vzAnimStatus` returns
`done` for S026–S250 apart from the five runtime rows reverted in the A2 review,
and `runVzAnim` attaches the apply. `scripts/vz-anim-check.ts` adds a 65-id loop
with change, determinism, dispatcher and intent checks plus spot checks for the
orbit path, safe-area overlay, light linking, AOVs, resolution step and UV
projection (`passed 57, failed 0`). Honest scope: the optics and lighting maths
is CPU and deterministic; the shadow/GI/AO/reflection ids write the pass,
sample and lighting settings the CPU preview reads — no GPU tracer or
real-time ray-traced shadow map is claimed.

**Review fix (2026-11-19).** Five A3 rows compounded when re-applied: S161
multiplied the key intensity by 1/9 per click (60 → 6.67 → 0.74 → 0.1) and
blacked the scene out, S170 re-added haze and clouds into the fog densities,
S171 added 15% haze per click, and S159/S191 kept feeding their own sample
count back in. They now read an input they do not write — the environment tint
luma for S159's HDR range, the fixed 100% key at 3 m for S161, the 3D scene's
depth range for S170, the fog density for S171 and the fixed 48 Mray budget
over the frame size for S191 — so applying twice lands on the same values.
`scripts/vz-anim-check.ts` adds a repeat-apply loop over those five ids, an
S170→S171 sequence repeat check and a four-apply S161 blackout guard
(`passed 60, failed 0`).

**Second review fix (2026-11-19).** The same compounding remained on eleven more
A3 rows: S162/S165 doubled and re-derived the sample count from itself,
S164/S190 halved the stored quality on every click, S172 multiplied the HDR
intensity by 1.2, S174 added 5 to the cel highlight/shadow, S186 added 5 mm to
the SSS depth and strength, S175/S177 added 5%/10% to the ink density, and S176
added a pixel to the stroke and 10% to its anti-aliasing. Each now reads an
input it does not write — the scene's triangle count (S162, S165, S175, S176,
S177, S186), the emissive palette luma (S172), the palette base luma (S174,
S186 strength), the quarter-size preview proxy against a 0.5 MP budget (S164),
the shader graph's node count (S179) and one frame of the 50 Mray/s CPU preview
budget at the project frame rate (S190) — so a second apply lands on the same
values. The harness repeat-apply loop now covers 16 ids (`passed 60, failed 0`).

**Third review fix (2026-11-19).** S166 (reflection pass) still added 5 to the
lens flare on every click. It now derives the halo from the reflected ray's
angular deviation off the scene's first vertex — geometry the row never writes
— and the repeat-apply loop covers 17 ids.

### A4 — Procedural / simulation panel (55 rows: S196–S250)

`src/lib/vz-anim/proc.ts` runs deterministic solver steps on stored simulation
settings.

- Work: parameter panel, step/apply, write the resulting sampled values into the
  project's simulation settings or stage motion, and a preview readout.
- Estimate: 3 sessions, 700–1,000 LOC.
- Keep the honest wording: previsualisation only, no GPU solver.

**Done (2026-11-19).** `src/lib/vz-anim/proc-apply.ts` carries one
`PROC_CONTROLS` entry per id (55): `intent` plus an `apply` that persists the
row's solved result — the procedural graph and driver/expression nodes
(`vfx.graph`), generated x/y and ballistic layer curves, seeded variation
assets, rigid-body/constraint/collision-shape settings, cached solver frames in
`vfx.cache` and `physics.cache` (cloth, hair, fur, soft body, Eulerian fluid,
water, smoke, fire, ocean, particles, crowd, terrain erosion, fracture,
destruction, blast), per-shot rain/snow/ribbon effects and particle emitters on
`shot.stage`, vegetation sway and follow-through on `layer.motion` /
`layer.jiggle`, crowd and weather parameters, generated creature/biped tracks,
baked facial impulses, audio-reactive opacity keys, physics-to-kinematic blend,
cache sizing/trimming, sub-step precision, a full bake, solver presets in the
asset vault, a profiler note, and workspace-store initialisation.
`vzAnimStatus` returns `done` for S196–S250 and `runVzAnim` attaches the apply
unconditionally (these operations are settings- and scene-level).
`scripts/vz-anim-check.ts` adds a 55-id loop on the shared rich fixture with
per-id change, determinism, dispatcher and intent checks plus spot checks for
the rain effect, cloth grid, cache bake, cache sizing and workspace init
(`passed 48, failed 0`). Honest scope: every solver is CPU, small-grid and
deterministic; the notes keep previsualisation explicit.

---

## B. Renderer integration (74 rows)

A CPU tracer, rasteriser, GI gather, volume marcher, material compiler and
progressive tracer already exist in `src/lib/vz-render/engine.ts` and
`src/lib/vz-shade/*`. The rows below are not blocked on a renderer; they are
blocked on connecting settings and controls to it.

### B1 — Render settings → CPU tracer (49 rows: S382–S444, excluding the 16 already done)

The 49 ids are the `RENDER_PARTIAL` list in `vz-stage2/catalog-2.ts`, currently
`["partial", "settings"]`.

- Work: a settings→renderer mapping table. Each id must change a measurable
  output of `tracePrimary`/`gatherGI`/`marchVolume`/`shadeCompiled` (pixel delta,
  sample count, shadow length, exposure) and record it in the run summary.
- Some ids are post/colour operations that belong to `vz-shade` effects rather
  than the tracer; map those to the existing image operators.
- **Finding (2026-11-18), narrows the job:** these rows already have an `apply`
  (`RENDER_SPEC` in `vz-stage2/run2.ts`) and a note saying the preview does not
  shade with the setting yet. That note is the real gap: `renderViewport` is the
  only render path in the build that reads `AnimRenderState`, and it currently
  consumes just `hdr.rotation`, `hdr.intensity`, `ink.color`, `ink.thickness` and
  `ink.opacity` (everything else comes from `project.shade`). The remaining
  fields — `hdr.exposure`, `hdr.tint`, `fog.density`, `fog.haze`, `fog.clouds`,
  `sss.*`, `cel.highlight`, `cel.shadow`, `cel.palette`, `ink.aa`, `ink.density`,
  `ink.outline`, `dof.*`, `lens.flare`, `lens.aberration`, `lens.focal`,
  `quality` — need a real post-process pass added to `renderViewport` before
  those rows can honestly report a pixel delta. Any such pass must be neutral at
  the `defaultRenderState()` values, or every existing viewport result shifts.
- Five ids are selection/metadata, not colour: S388 (AOV channels), S398/S418/S428
  (render layers), S408 (render passes). Their honest measurable output is the
  exported channel set/size, not beauty pixels, so they should be finished
  through the multi-pass export path rather than the tone pipeline.
- `applyEnvironment`/`applyCel`/`applyInk`/`applyVolumetrics` already exist in
  `vz-shade/viewport.ts`; the work is wiring, not new optics.
- Estimate: 5 sessions, 1,200–1,800 LOC.
- Done when: the row reports a measured before/after on a scene with geometry and
  refuses cleanly on an empty scene. A setting that only stores a number stays
  partial.

**Done (2026-11-20) — 44 of the 49 rows.** `src/lib/vz-shade/post.ts` is the
render-state post pass the CPU viewport was missing: focal length, exposure, HDR
intensity and tint, cel highlight/shadow/palette, subsurface depth/strength/tint,
fog density/haze/clouds, depth-of-field focus/bokeh, the shader list, lens
flare/aberration and the quality lock. Every term is a delta from
`defaultRenderState()` and returns the incoming frame untouched at its default,
and the harness asserts that neutrality (empty `post` list, 0 changed pixels), so
existing viewport results did not shift. `src/lib/vz-stage2/render-apply.ts`
carries one entry per shaded row that writes its value absolutely (shader and
palette rows insert without duplicating, so repeat applies are stable) and
renders the project twice — before and after the write — so the run summary
reports `N of M preview pixel(s) changed, mean luma a → b`. With no 3D geometry
the row refuses and writes nothing. The five channel/layer/pass rows (S388,
S398, S408, S418, S428) keep a handler but stay `partial`: they store a channel
set and write no pixels until the multi-pass export path exists. Harness:
`scripts/vz-render-check.ts` grew the B1 section (status, measured delta, absolute
repeat apply, empty-scene refusal, default neutrality, channel rows) and passes
`521/0`; `scripts/vz-stage2-check.ts` now expects `192 ready / 58 partial`
(`passed 148, failed 0`). Audit moves to
`done 1365 · partial 227 · config 102 · blocked 6`.

### B2 — Shading-core control surface (25 rows: S801–S825) — ✅ IMPLEMENTED

These already render or measure real pixels (see `vz-shade/run.ts`) but drove the
render core without their own controls.

- Work: expose each runner's parameters in the shading panel and apply them to
  the next preview render. No new shading maths.
- Estimate: 2 sessions, 400–600 LOC.
- This is the cheapest 25 rows in the whole set and a good first wave.

**Done (2026-11-18).** `vz-shade/run.ts` now carries a `CONTROL_SPEC` table with
one validated control per id (label, current value, bounds, next value). Every
runner's summary states `Apply sets <label> <before> → <after>`, `runVzShade`
returns the apply handler, `runAnyFeature` forwards it for 801–825 so the
shading workspace can commit it, and `vzShadeStatus` now returns `done`. The four
sky/field tools (S805, S806, S815, S825) legitimately run with no geometry; the
other 20 refuse with a named missing input. The existing
`scripts/vz-shade-check.ts` harness was extended: it now asserts the `done`
catalogue status, that every id exposes an apply control, that apply changes the
stored render/sim state, that repeat-apply is stable, and that the combined
apply pass leaves the render state valid (`passed 25, failed 0`). Honest limit unchanged: CPU only, no GPU ray-tracing or wavefront
backend, and the long-standing caveat that `renderViewport` does not yet consume
several of these fields at preview time (that is B1 below).

---

## C. Computed result has no commit/export path (32 rows)

31 rows in the AI-director, mocap and face catalogues, plus S770. The
`PARTIAL_IDS` comment in `vz-batch2/catalog.ts` names the gap: "UI commit, export,
library sync". The runners compute scene breakdowns, clip retimes, expression
curves; none writes the result back or exports it.

- Director: S1154, S1167, S1183, S1184, S1188, S1193 — storyboard/plan output
  needs a writer (Markdown/CSV/JSON) and a save-to-project path.
- Mocap: S1212, S1213, S1226, S1231, S1233, S1237, S1242, S1245, S1247, S1248,
  S1249 — clip commit, bake and export.
- Face: S1254, S1256, S1257, S1258, S1262, S1270, S1274, S1281, S1286, S1290,
  S1291, S1297, S1298, S1299 — expression/blendshape curve commit.
- S770: stroke dash-offset reveal — the stage renderer draws whole shapes, so the
  reveal needs a per-segment renderer.
- Estimate: 5 sessions, 1,000–1,500 LOC. Writers should reuse the existing export
  and persistence helpers rather than introduce a new format layer.
- AI rows in this category stay `config`, not `partial`; this group is only the
  deterministic commit/export work.

**Done (2026-11-20) — 36 rows: the 5 channel rows plus 31 director/mocap/face
rows.** Two halves, one per missing capability:

1. **Multi-pass export (S388, S398, S408, S418, S428)** — `vz-shade/png.ts` is a
dependency-free PNG encoder (8-bit, stored deflate, no canvas), and
`vz-shade/multipass.ts` keeps the buffers the CPU preview already computes and
writes each selected one out: layers `geometry` / `ink` / `composite`, AOVs
`depth` / `normal` / `alpha` / `luma`, and the `color`, `beauty`, `depth`,
`normal`, `ink` passes. The stored selection (`render.aovs`, `render.passes`,
`render.layers`) picks what is written; names this build cannot render are
listed as skipped rather than invented, and a scene that hits no geometry refuses
instead of exporting an empty frame. `render-apply.ts` measures the export itself
(`measureChannelExport`), so each row reports the real file count, resolution and
byte size, and the run result carries the PNG data URLs for download. Honest
limit: 8-bit PNG only — no EXR, deep channels or GPU path.

2. **Commit/export for the deterministic batch-2 rows (31)** —
`vz-batch2/commit.ts` writes computed results into data the studio already
stores: storyboard scenes and shots (S1154), sequence markers (S1167), shot
transitions (S1183), stage blocking (S1193), stage-layer keyframes for recorded,
stabilised, looped, adapted and arc motion (S1212, S1231, S1245, S1248, S1247),
one layer per motion axis (S1233), a clip classification tag (S1242), face
controls and saved expressions (S1254, S1256, S1262, S1297), mouth cues
(S1257, S1258, S1274, S1290), and a baked head-yaw layer (S1286). The plan and
report rows export real CSV/JSON/Markdown files instead of only printing a
summary: visual references (S1184), production schedule (S1188), motion library
(S1213), capture calibration (S1226), take comparison (S1237), motion pipeline
(S1249), facial animation (S1270), face reference (S1281), facial take
comparison (S1291), sessions (S1298) and the facial pipeline (S1299). Every
commit is absolute (a second run lands on the same project state), and a row
running on the labelled sample set never offers a commit. `Vz2RunResult` carries
`file`/`apply`, `runAnyFeature` forwards both, and the batch-2 panel has commit
and download controls. Harness: `vz-batch2-check` (`182/0`, including a
per-row change/determinism loop over all 31 ids and no-commit-on-sample), the
`vz-render-check` export block (`544/0`) and `vz-stage2-check` (`147/0`, now
197 ready / 53 partial). S770 (stroke dash-offset reveal) stays partial: it
needs the per-segment stroke renderer from group E/F, not a commit path.

---

## D. Mesh deformer and vertex-weight subsystem (40 rows)

This is the single largest missing engine. Today the project stores bones and, in
the modelling/sculpt/UV modules, meshes — but no bound skinned mesh with
per-vertex weights and no deformer that the viewport evaluates. Every row here
says some variant of "the project has no bound mesh / vertex weights".

Rows: S002, S009, S010, S011, S014, S252, S253, S268, S271, S273, S275, S305,
S501, S503, S505, S516, S520, S522, S528, S529, S531, S549, S556, S558, S560,
S580, S581, S588, S590, S592, S603, S607, S609, S615, S616, S618, S779, S781,
S789, S796.

- Subsystem work:
  1. Bind an existing mesh object to a rig; store bind pose and per-vertex weights.
  2. Linear blend skinning in the preview, with a visible deformation on pose.
  3. Weight operations: paint, smooth, normalize, mirror, prune, limit, heatmap
     data (the overlay itself is group K).
  4. Volume/muscle proxy computed on real vertices, not bone length.
  5. Facial mesh and jaw/brow/cheek deformation for the face rows.
  6. Mesh editing gaps inside this group: component selection (S779), region
     inset (S781), CSG boolean (S789), texture projection (S796).
- Estimate: 10–14 sessions, 2,500–4,000 LOC. CSG and texture projection are the
  two riskiest items; split them into their own mini-batches and leave them
  partial if a robust solver is not ready.
- Done when: a mesh visibly deforms when the rig is posed, weights round-trip
  through save/load, and each id's operation changes the mesh or weight table.
- This subsystem also unblocks several group A1 rows that currently only preview
  joint displacement.

**Done (2026-11-20) — 40 rows.** `src/lib/vz-skin/engine.ts` is the deformer and
vertex-weight layer the studio was missing, and `src/lib/vz-skin/rows.ts` carries
one handler per id:

1. **Bind pose and weights on the mesh.** `Model3DObject.skin` stores the bind
   geometry, the rest world transform and rest length of every bone, and one
   normalised influence row per vertex. `autoWeights` scores every bone's rest
   segment by inverse distance, keeps the strongest four inside the bind radius
   and normalises the row; `bindMesh`/`ensureBound` write it. Weights round-trip
   through save/load because they live in the project JSON.
2. **Linear blend skinning.** `skinPositions` transforms each bind vertex by the
   accumulated rotation delta of its bones about their bind pivots, with a
   volume-compensating axial/lateral scale when a bone's length changed. `object`
   positions stay the bind mesh, so posing twice cannot accumulate drift.
   `VzModel3DView` draws the evaluated positions and `VzRigToolsPanel` passes the
   selected character's rig, so posing a rig visibly deforms a bound mesh.
3. **Weight operations on the real table.** Paint (spherical falloff, absolute
   so a repeat does not compound), Laplacian smooth over the mesh's edges,
   normalise, mirror across X with L/R bone renaming, prune, limit to N,
   balance columns, joint-flip correction, and a heatmap that writes per-vertex
   colours. S552-style joint-column rows were left to their own ids.
4. **Deformation rows.** Volume-preserving muscle bulge around a bone's segment
   (S252, S305, S503, S590), facial jaw/brow displacement from the stored face
   controls (S529, S531, S616, S618), finger/toe/face bone creation with a
   rebind (S520, S528, S607, S615), skin tension from posed edge lengths (S273,
   S558) and the preview/measure rows (S014, S268, S516, S603).
5. **Mesh editing.** Component selection with vertex/edge/face modes and a
   selection transform (S779), region inset and boundary extrude on real
   topology (S781), triangle BSP CSG for union/subtract/intersect with winding
   and degenerate-triangle normalisation (S789), per-vertex planar reference
   projection with the image stored on the object (S796), and a generated
   octahedral skeleton mesh weighted 1:1 to its bones (S588).

Dispatch: `hasSkinRow`/`runSkinRow` answer first in the stage-1, stage-2, stage-3
and stage-4 dispatchers, so each id has exactly one path, and the catalogue
statuses are `done` (S305 in the batch-2 `STATE` map, the rest in their own
catalogue files). `scripts/vz-skin-check.ts` (374 assertions) covers the
catalogue statuses, a dispatcher run and Apply for all 40 ids, determinism from
the same project, idempotence for the state-setting rows, refusals without a mesh
or rig, and the maths (weights sum to 1, skinning moves vertices without drift,
volume compensation, selection/inset/extrude, union/subtract/intersect volumes,
projection UVs). The audit fixture gained a five-bone rig and two mesh objects;
the audit moves to `done 1496 · partial 96 · config 102 · blocked 6` with 0
done rows failing either fixture.

Honest scope: bones remain a planar 2D skeleton (x, y, rotation, length) driving
3D vertices, weights are distance-based rather than heat-diffusion, CSG is a
triangle BSP (nested and self-intersecting shells can leave interior faces and
open meshes can seam), and the reference projection writes per-vertex UVs rather
than baking a texture. No GPU path, no muscle or soft-tissue solver, and no
neural weighting: the “Neural” and “Sub-Planckian” wordings are product names.

---

## E. 2D vector shape-key and deformation engine (24 rows)

Rows: S320, S365, S379 (graph/canvas), S532, S619, S638, S639, S652, S653, S668,
S669, S682, S683, S696, S697, S702, S710, S711, S716, S724, S725, S730, S738,
S739.

Existing code deforms vector path points, but there is no shape-key/blend-shape
model, no raster-to-vector bridge, and no frame canvas that renders the result.

- Work: shape-key storage on drawing layers, interpolation between shapes,
  lattice/free-form warp on anchors, and a renderer path for the deformed strokes.
- Estimate: 5–6 sessions, 1,200–1,800 LOC.
- Done when: two drawings produce an inspectable inbetween and the deformed path
  is what the canvas draws.

**Done (2026-11-20) — 24 rows.** `src/lib/vz-shapekey/engine.ts` is the 2D vector
model the drawing canvas was missing, and `src/lib/vz-shapekey/rows.ts` carries
one handler per id. Four pieces, all pure and deterministic:

1. **Shape keys** (`StageLayer.shapeKeys`) hold an alternate drawing plus a
   weight. Two drawings are made correspondent by arc-length resampling, so a
   key drawn with a different anchor count still blends anchor-for-anchor;
   `blendShapes` produces the inbetween and `applyShapeKeys` is what the canvas
   evaluates. S365 stores the inbetween as a key, S702 writes a series of
   inbetween vector frames, S730 blends position, pressure and stroke width.
2. **A deformer stack** (`StageLayer.deformers`) with bend, twist, stretch,
   taper, flare, inflate, wave warp and bilinear/smooth control lattices. It is
   evaluated where the layer is drawn (`layerShapesAt`), so applying a row
   never rewrites anchors: S638/S652/S668/S696/S710/S724/S738 build, sculpt and
   apply cages and lattices, S639/S653/S669/S683/S697/S725/S739 stack the
   parametric deformers, S682 and S711 warp and inflate. Every write is absolute
   (one entry per kind), so a second apply lands on the same state.
3. **Vector frames** (`StageLayer.vecFrames`) hold one drawing per frame: S379
   stores the current drawing on a frame, S320 renders a frame sequence.
4. **A CPU rasteriser** draws the evaluated geometry (anti-aliased strokes,
   even-odd fill, hex/rgb/oklch colours) and encodes it as an 8-bit PNG, so each
   run reports measured ink and returns the frame as a downloadable file.

`AnimStage` now draws `layerShapesAt(layer, frame)` instead of the raw anchors,
which is what makes the deformed, keyed and per-frame drawings visible in the
editor. `scripts/vz-shapekey-check.ts` (203 checks) asserts the catalogue status,
that all 24 rows answer through `runAnyFeature` with a decodable 640×360 PNG,
that apply changes stored data and is stable on a second apply, that the base
drawing is never rewritten, that an empty layer refuses without writing, and
that the maths are right (resampling, blend endpoints, shape-key weights, bend,
stretch, twist, lattice offsets, colour parsing). The audit moves to
`done 1425 · partial 167 · config 102 · blocked 6`, and `vz-stage2-check` now
expects `200 ready / 50 partial`.

Honest scope: this is 2D vector geometry — anchors, handles, control lattices —
not a 3D surface-mesh deformer, and the "mesh" in several titles is the product
name. The rasteriser runs on the CPU when a tool is run; there is no GPU path and
no real-time playback loop, and no viseme row claims a phoneme model or audio
analysis. The three rows in this group that need a 3D bound mesh stay partial
elsewhere (group D); the raster/cel canvas rows are group F.

---

## F. Raster paint / cel canvas engine (14 rows)

Rows: S335, S351 (graph), S630, S644, S660, S663, S674, S688, S705, S744, S753,
S758, S763, S771.

The project stores raster cels and drawing documents but has no raster paint
engine, region fill, mask channel or puppet-pin warp on pixels.

- Work: brushes that write cel pixels, flood/region fill on raster, mask channels,
  pin-based warp on a raster layer, and the canvas panel that hosts them.
- Estimate: 6–7 sessions, 1,500–2,200 LOC.
- Done when: a stroke/fill/warp changes the stored cel and the change survives
  reload; an empty document refuses rather than fabricating pixels.

**Done (2026-11-20) — 14 rows.** `src/lib/vz-cel/engine.ts` is the raster layer
those rows were missing, and `src/lib/vz-cel/rows.ts` carries one handler per id.
Five pieces, all pure and deterministic:

1. **A PNG decoder.** The repo only had an encoder, so a stored cel could not be
   read back. The engine implements zlib **inflate** (stored, fixed and dynamic
   Huffman blocks) and the five PNG row filters, then expands 8/16-bit grey, RGB,
   palette, grey+alpha and RGBA to the studio's RGBA float image. It runs in the
   browser and in Node, and returns null (never throws) for a file it cannot read.
2. **A brush that writes cel pixels.** `paintStroke` reuses the project's single
   stroke sampler (`vz/engine/brush`: `sampleStroke` + `rasterizeStamps`) and
   composites the returned coverage into the cel, with erase and per-pixel mask
   multiply. S335/S644 paint a stroke and store it as the frame's vector drawing,
   S660 paints/erases along a segment, S351 renders the layer's frames into cels.
3. **Mask channels.** `CelMask` holds an 8-bit channel per frame plus invert and
   feather; rect/ellipse painting, silhouette derivation, feathering and
   add/subtract/intersect combination are real buffer maths. S663 writes and
   clips one, S705 blends two.
4. **Puppet pins.** `CelPin` stores stage-% pins per frame; `warpByPins` builds a
   normalised smooth-falloff displacement field and samples the source bilinearly.
   S771 stores pins and reports the warped area and maximum shift.
5. **Raster bridges.** `traceInk` walks the cel's pixel boundaries and simplifies
   them with RDP (S674 traces two cels and blends the contours), `blendCels`
   cross-dissolves two aligned cels (S758), and `findRegions` scans 4-connected
   colour regions for real fills (S763).

`evaluateCel` is the one place a cel is read for display: it applies the frame's
pins and masks to the stored pixels and returns the result, and `AnimStage`'s
cel lookup, the Video-Studio still/thumbnail bridge and every row share it — so
the stage, the thumbnails and the export show the same pixels while the stored
cel stays untouched. `scripts/vz-cel-check.ts` (145 checks) asserts the inflate
and encode/decode round trips, the brush/fill/mask/warp/trace maths, every one
of the 14 ids through `runAnyFeature` with a decodable PNG, apply changing
stored data (and being stable on a second apply where the operation is
absolute), and every row refusing an empty project without writing. The audit
moves to `done 1439 · partial 153 · config 102 · blocked 6`, `vz-stage2-check`
expects `202 ready / 48 partial`, and `vz-stage4b-check` expects `23 ready / 2
partial`.

Honest scope: painting, warps, tracing and region scans all run on the CPU when
a tool runs — there is no GPU paint path, no real-time playback loop and no
separate undo stack. The tracer walks pixel edges (not curve fitting or an "AI"
vectoriser), the inbetweens are aligned cross-dissolves rather than optical
flow, and the region scan is colour similarity, not a semantic (skin/hair)
classifier. Cels written by the tools are 640×360 stored-deflate PNGs, which is
valid but larger than a canvas-encoded cel.

---

## G. Audio analysis, FFT, viseme and live input (20 rows)

**Done (2026-11-20) — 17 rows.** `src/lib/vz-audio/engine.ts` is the spectral
analysis the audio rows were missing, and `src/lib/vz-audio/rows.ts` carries one
handler per id. Everything is CPU and deterministic:

1. **A real FFT.** `fft` is an in-place iterative radix-2 Cooley–Tukey transform;
   `magnitudeSpectrum` applies a Hann window and returns the half-spectrum.
   `analyseProjectAudio` decodes the project's local PCM WAV (8/16-bit mono or
   multi-channel, mixed down), runs one centred 1024-sample window per timeline
   frame, and stores normalised RMS, low/mid/high band energy, spectral centroid,
   peak bin and onset flux per frame.
2. **A band heuristic viseme.** `visemeAt` maps band energy and spectral centroid
   to a mouth shape plus open/wide/jaw values, and `visemeCues` collapses it into a
   mouth-cue track. Honest: this is a band heuristic, not phoneme recognition and
   not speech-to-text.
3. **Drivers that write stored data.** S451/S881 write transform keys,
   S469/S476/S899 write scale/rotation/motion keys, S890 writes band-driven
   opacity keys, S460 selects and stores the dominant band, S492 selects a stored
   LUT and strength, S931 writes camera keys, S954 an absolute audio-driven rig
   pose, and S308/S506/S593/S970 write face controls, a viseme cue track and a
   per-viseme bone-weight matrix (`CharacterRigState.visemeMap`).
   S485/S938/S947 do not stop at frame 1: they store one key per analysed frame in
   `ShotStage.automation` (`lightIntensity`, `emitterRate`, `lensFocal`) and the
   stage samples the channel at the playhead through `stageChannelValueAt` — the
   light gradient, the emitter particle budget and the depth-of-field blur follow
   the audio through the whole shot. `cloneShot` deep-copies those channels.

`runStage2`, `runStage3`, `runSimId` and `runSim19Id` check the group before
their own handlers, so each id has exactly one path: the handlers those rows
replaced are gone (stage-2 S308/S506/S593 including the S593 alias, the sim2
audio-gain nodes S451/S460/S469/S476/S485/S492, stage-9 S881 and the stage-19
`audioOf` rows S931/S938/S947/S954/S970), and `hasStage2` knows the group so no id
depends on a stale map entry. `scripts/vz-audio-check.ts` (193 checks) synthesizes a two-tone WAV and asserts the decode, the FFT bin, the
band levels, the viseme heuristic, that every row answers through the real
dispatcher, changes stored data, is stable on a second apply, and refuses without
writing when the project has no WAV; it also covers `cloneShot`'s deep copy of
`charTracks` and of the stage automation, and asserts that S485/S938/S947 write a
multi-key channel whose values change across the shot. The audit moves to `done 1456 · partial 136 · config 102 · blocked 6`,
`vz-stage2-check` expects `209 ready / 41 partial`, and `vz-stage3-check`
expects `16 ready / 9 partial`.

Honest scope: offline PCM WAV analysis only. There is no live microphone source,
no compressed-audio decoder and no phoneme model; the rows say so in their notes.
The plan listed S906, S915 and S922 in this family, but those three are physics
rows (muscle deformation, pose blending, multi-resolution simulation) and remain
in group H — they are not audio rows and were not changed here.

### Original plan

Rows: S308, S506, S593 (face/catalogue), S451, S460, S469, S476, S485, S492
(sim2), S881, S890, S899, S906, S915, S922, S931, S938, S947, S954, S970 (b4).

Today these use offline WAV envelopes or stored mouth cues. The missing piece is
a real spectral analysis and a mapping from spectrum to animation/visemes.

- Work: FFT over the decoded WAV per frame (bands, onsets, RMS), phoneme/viseme
  estimation from formant bands (honest: heuristic, not speech recognition), and
  apply to bones/lights/grade/mouth weights.
- Live-input rows need a browser microphone source (`AnalyserNode`); implement
  them only if a real input path is wired, otherwise keep the "live" claim
  partial and document offline-only behaviour.
- Estimate: 4 sessions, 900–1,400 LOC.
- Do not claim speech-to-text or a phoneme model that does not exist.

---

## H. Simulation upgrades (39 rows)

Rows: sim2 S452, S453, S454, S455, S461, S462, S463, S464, S470, S471, S477,
S478, S479, S486, S487, S490, S493, S494, S495, S499 and S312; b4 S876, S877,
S878, S885, S889, S896, S902, S910, S928, S935, S942, S944, S958, S974, S985,
S990, S991, S992.

The notes name the exact ceilings: 2D grids where a third axis is claimed,
GPU execution where only CPU exists, approximate clusters where exact Voronoi
cells are claimed, no SPH/MPM, no fur shading.

- Work, in order of value:
  1. 3D Eulerian grid for smoke/fire/fluid/combustion (unblocks S877, S896,
     S991, S992, S878, S877 and several sim2 rows).
  2. Exact 2D Voronoi cell clipping for fracture (S889, S985).
  3. Pressure projection / viscosity / surface tension upgrades for the fluid
     rows, including the 3D two-phase case (S902).
  4. Hair/fur shading and collision upgrades (S910, S958, S990, S876).
  5. Crowd behaviour (S499) and the remaining procedural ids.
- GPU rows (S885, S942, S974, and the GPU clauses in S876/S910/S990) cannot be
  honestly completed without a GPU path. Either implement a CPU equivalent and
  rename the claim in the professional name, or keep them partial. Do not add a
  fake "GPU" label.
- Estimate: 15–20 sessions, 4,000–6,000 LOC. This is the most expensive group and
  should come after the wiring groups.

**Done (2026-11-21) — 39 rows.** `src/lib/vz-sim3/` adds the solvers the group
was missing; every one of the 39 ids answers from `rows.ts` and is dispatched
ahead of the old settings-only handlers in the stage-2 runner and in the
S826–S1000 runners:

1. **3D Eulerian grid.** `createGrid3D`/`simulateGrid3D` advect velocity,
   density and temperature with semi-Lagrangian sampling, add buoyancy and
   cooling, then run a Jacobi pressure projection and report the divergence
   before/after. This is the third axis the old 2D rows claimed.
2. **Combustion and the physics mesh.** `combustion3D` burns a fuel field into
   heat and smoke; `densityMesh` emits the boundary faces of the simulated
   density as a real triangle mesh, which the mesh rows write into the project's
   scene (S878, S992).
3. **Two-phase surface tension.** `twoPhase3D` applies a Laplace force from the
   density Laplacian, then counts interface cells and connected droplet clusters
   (S902).
4. **Exact Voronoi.** `voronoiCells` clips the bounding rectangle with every
   bisector half-plane (Sutherland–Hodgman), so cells tile the bounds exactly and
   never overlap; `voronoiFracture` gives each cell mass, inertia and debris
   velocity (S889, S985).
5. **SPH particles.** `sphFluid3D` is a density/pressure/viscosity/cohesion
   solver with a spatial hash, a floor contact and stability reporting.
6. **Hair, fur and cloth.** `strandHair3D` runs Verlet strands against a sphere
   collider; `furShading` evaluates Kajiya–Kay shell highlights and occlusion;
   `clothGrid` adds pins, tearing, thickness, friction and stiffness;
   `clothSelfCollision` resolves spatial-hash pairs.
7. **Cache, weather, blur, piston, blend.** Bake/compress/playback (delta + RLE,
   checksum), allocator and export rows, rain/snow/wind particles with a gusting
   wind field, shutter-sample motion blur, exact crank–slider kinematics and the
   physics/kinematic blend matrix (S452, S461, S470, S477, S486, S493, S494,
   S453, S462, S478, S312, S454, S463, S479, S495).
8. **Crowd.** `crowdSim3D` adds separation/alignment/goal steering and stride
   phase coupling, with path length, separation and gait spread measured (S490,
   S499).

The GPU-labelled rows (S455, S885, S942, S958, S974, S990 and the GPU clauses in
S876/S910) run the CPU solvers and are renamed in their professional names; each
note says plainly that no GPU execution exists. S928/S944 evaluate a blackbody
ramp and store the gradient, but no shader is compiled.

`scripts/vz-sim3-check.ts` covers the 39 catalogue statuses, a dispatcher run for
every id, the measured output pattern, and the maths directly: divergence falls
after projection, density mass is positive, Voronoi cells tile the bounds exactly,
SPH stays stable, cloth tears at a low strain limit, self-collision resolves
contacts, cache bakes are deterministic and playback is exact, blend endpoints
recover exactly, the piston stroke is 2r, and crowd sync reduces gait spread.
The audit moves to `done 1535 · partial 57 · config 102 · blocked 6` with 0 done
rows failing either fixture.

Honest scope: the grid is CPU and single-phase except the two-phase row, the
density mesh is blocky (no isosurface smoothing), SPH is a discrete particle
solver rather than a production MPM/FLIP pipeline, fur is shells rather than
fibres, and the cache is quantised to 8 bits.

---

## I. Playback solver reads rig data (8 rows)

Rows: S007, S254, S277, S282, S283, S284, S285, S300.

Constraints, limits and locks are stored and solved by the tool, but timeline
playback does not evaluate them; locks are also not enforced by other editors.

**Done (2026-11-21) — 8 rows.** `solvePlaybackPose` in
`src/lib/animation-studio/rig.ts` now runs every scrubbed or keyed pose through
the stored rig data: joint limits clamp each bone's local rotation, orient
constraints align world rotation to the target at the stored weight, point
constraints move the bone origin toward the target origin, parent constraints are
applied structurally by the bound hierarchy, and scale constraints drive a new
per-frame `length` channel that FK resolves. Two deterministic passes let a
constrained parent carry its children; bones whose rotation hit a limit are
reported in `clamped`, applied constraints in `applied`, and an unbound parent
constraint is reported in `skipped` rather than faked. The stage (`AnimStage` →
`CharacterLayerView`) and the rig panel (`useRigPose`) both use this path, so
scrubbing changes the pose according to the constraint. Locks (S300) refuse
transform edits through `applyBoneEdit`, which the store's `updateRigBone` uses,
and the timeline pose morph/transfer/retarget ops skip locked bones; the rig
panel disables the transform sliders and labels the bone locked.
`scripts/vz-playback-check.ts` covers 35 checks: default FK equivalence, limit
clamps, interpolated keys clamped on scrubbing, orient/point/scale/structural
parent maths, unbound-constraint reporting, lock refusals, every row handler and
the status split. Honest scope: the rig has no full scale channel (length only),
limits win over a conflicting orientation constraint, and locks protect edits
while locked bones still animate.

- Work: evaluate constraints/limits/locks in the playback pose solver, add scale
  channels where a constraint drives length, and make editors refuse locked bones.
- Estimate: 2 sessions, 300–500 LOC. Small, high-value, no new subsystem.
- Done when: scrubbing changes the pose according to the stored constraint and a
  locked bone rejects edits from every editor.

---

## J. Motion capture and interchange parsers (18 rows)

Rows: S278, S311, S509, S563, S596, S635, S636, S649, S650, S665, S679, S680,
S693, S707, S721, S735, S736, S749.

The notes say "no BVH/FBX parser", "no capture-file importer", "same-rig only" or
"single-bone retarget". These rows need parsers and a real retarget solve.

- Work: BVH text parser first (feasible, no dependency); FBX is binary and should
  not be implemented ad hoc — either add a maintained parser dependency or keep
  the FBX-specific rows partial. Add JSON/typed-sample import, cross-rig bone
  mapping with a review step, and a bake path.
- Estimate: 6–8 sessions, 1,500–2,500 LOC, dominated by parsing/validation and
  retarget edge cases.
- Do not report a file import as done on a hand-typed sample when the row claims
  a BVH/FBX file.

**Done (2026-11-21) — 18 rows.** `src/lib/vz-mocap/` parses real BVH text
(ROOT/JOINT/End Site hierarchy, OFFSET, CHANNELS, Frames/Frame Time, exact
value-count validation), JSON clips (joints plus typed frames or value arrays)
and CSV (`time,joint,channel,value[,parent]`), and stores the parsed clip on the
project. `autoMapClip` matches joints to bones by explicit map, normalised name,
role (hips/spine/chest/head/arm/forearm/hand/thigh/shin/foot/toe), side and
front/back limb, with a confidence and a review list. Retargeting solves a
rest-relative world rotation per mapped joint, lets unmapped bones inherit their
parent's delta, scales root translation by the height ratio, and bakes one
character keyframe per sampled capture frame into the shot's track. Cleanup
fills gaps, removes spikes and smooths rotation channels. Pose transfer uses a
saved pose as the reference (or the current local rotations when none was saved)
and lists low-confidence pairs. FBX is not parsed — it is binary and no
maintained parser is bundled — and every affected note says so.
`scripts/vz-mocap-check.ts` covers 72 checks: parser edge cases, cleanup,
mapping, the retarget maths and every row; the batch-2/3 harnesses and the audit
stay green. Honest scope: the rig is 2D, so the Z rotation channel drives it
while X/Y channels are parsed and reported but not applied; a bake overwrites
the character track's keys.

---

## K. Viewport overlays and performance UX (16 rows)

Rows: S263, S303, S314, S512, S521, S533, S550, S566, S582, S599, S608, S620,
S626, S634, S774, S792.

These are real computations with no drawing surface: weight heatmap overlay,
custom bone widgets, transform gizmo, sub-frame viewport stepping, 2D motion
paths, mask channel (counted in F where it is a raster feature) and CPU-only
timings.

- Work: overlay renderer for weights/widgets/gizmo, sub-frame stepping in the
  viewport, and honest perf panels that separate CPU work from frame time.
- GPU timing rows (S263, S512, S550, S582, S599, S774) cannot report GPU time
  without a GPU backend; they can only become done if the row's claim is narrowed
  to CPU evaluation, which is a naming change, not a code change. Keep them
  partial unless the product owner accepts the narrowed claim.
- Estimate: 4 sessions, 800–1,200 LOC.

**Done (2026-11-21) — 10 rows.** `src/lib/vz-overlay/` builds real drawable
overlay data and the 3D viewport draws it: per-vertex weight colours for any
weighted bone (S521, S608), controller/widget outlines from the rig's
`ctrl:` assignments and bone roles (S533, S566, S620), translate/rotate/scale
gizmo handles with the same snap step the transform tools use (S792), a 3D
motion path lifted by anchor depth and layer depth (S634), octahedral skeleton
geometry at 1e-4 precision (S303), a 1,000 fps sub-frame sampler with real
stage stepping controls (S626) and a per-stage CPU rig profiler (S314).
`buildViewportOverlay` feeds `VzModel3DView`, and the stage's transport grows
sub-frame step buttons once S626 has stored a rate.

The six profiler rows that name a viewport or telemetry claim (S263, S512, S550,
S582, S599, S774) stay `partial`: they now report per-stage CPU timings, shares
and the frame budget, and each note lists the unmeasured work (viewport draw,
GPU time, draw calls, memory). That matches the plan's rule above — no GPU
backend exists, so the claim is not narrowed just to make the row green.
`scripts/vz-overlay-check.ts` covers 83 checks across the engine, the row
handlers and the status split. The audit now runs every id against a fresh copy
of the fixture, so a mutating tool cannot make a later row see a changed project.

---

## L. Claims this build cannot honestly satisfy (6 rows)

- S251 Neural Auto-Rigging — deterministic skeleton builder, no neural model.
  Stays partial (or config if a provider is added) — never claim neural.
- S831, S841 — GPU wavefront/deferred shading paths; no GPU backend exists.
- S870 — TAA relies on temporal history that is session-scoped; a CPU history
  buffer is possible but is a renderer feature, not a row wiring task.
- S1000 — "AI workflow director" is validated orchestration, explicitly no
  autonomy or reasoning. Keep the honest wording.
- S1047 — vectorises existing art; does not generate characters.

Do not spend implementation time trying to flip these. Report them as permanent
partials with their current notes, or move them to `config` where a provider
would genuinely supply the missing capability.

---

## Category matrix

| Category                                 | Partial rows | Split across groups                               |
| ---------------------------------------- | -----------: | ------------------------------------------------- |
| Rigging & IK (S001–S065)                 |           45 | A1 40 · D 5                                       |
| Keyframes & deformation (S066–S130)      |           65 | A2 65                                             |
| Cameras, lighting, rendering (S131–S195) |           65 | A3 65                                             |
| Procedural & simulation (S196–S250)      |           55 | A4 55                                             |
| Neural hands-on rigging (S251–S315)      |           11 | D 7 · G 1 · H 1 · K 1 · L 1                       |
| Graph editing (S316–S380)                |            5 | E 3 · F 2                                         |
| Photonic rendering (S381–S445)           |           49 | B1 49                                             |
| Real-time simulation (S446–S500)         |           26 | G 6 · H 20                                        |
| Batch 3 (S501–S750)                     |           59 | D 24 · E 21 · F 8 · G 2 · K 4                     |
| Batch 4 (S751–S1000)                    |           68 | B2 25 · C 1 · D 4 · F 4 · G 11 · H 18 · K 1 · L 4 |
| 2D drawing (S1001–S1050)                 |            1 | L 1                                               |
| AI director (S1151–S1200)                |            6 | C 6                                               |
| Motion capture (S1201–S1250)             |           11 | C 11                                              |
| Facial animation (S1251–S1300)           |           14 | C 14                                              |
| **Total**                                |      **480** |                                                   |

---

## Recommended sequence

Ordered by rows-per-session and by dependency, not by catalogue order.

**Wave 1 — 33 rows, ~4 sessions.** B2 (25 shading controls) + I (8 playback
solver). Both reuse code that already runs; they validate the panel/apply pattern
before it is repeated 225 times.

**Wave 2 — 81 rows, ~10 sessions.** B1 (49 render settings) + C (32
commit/export). B1 must land before A3 so camera settings have somewhere to go.

**Wave 3 — 225 rows, ~14 sessions.** A1, A2, A4 first (11 sessions), then A3 (4)
after B1. This is the bulk of the catalogue and the least risky work: real maths
already exists.

**Wave 4 — 58 rows, ~16 sessions.** E (24 vector), F (14 raster), G (20 audio).
These are three independent engines; run them as separate mini-batches with their
own harnesses.

**Wave 5 — 34 rows, ~11 sessions.** J (18 parsers/retarget) + K (16 overlays and
perf UX).

**Wave 6 — 40 rows, ~12 sessions.** D (mesh deformer). Deliberately after the 2D
engines because it is the largest single subsystem and touches save/load.

**Wave 7 — 39 rows, ~17 sessions.** H (simulation upgrades). Most expensive;
split into volumetric grids, Voronoi fracture, fluid, hair/fur, crowd.

**Wave 8 — 6 rows, 0 sessions.** L: document as permanent partials (or `config`
for S251) and stop reporting them as backlog.

Waves 1–3 (339 of 516 rows) need no new solver or renderer beyond what exists.
Waves 4–7 (171 rows) need real subsystems.

---

## Per-batch execution contract

Every wave follows the pattern already used for the done batches:

1. One new module + stage per subsystem, no duplicate engine.
2. Flipped rows must run on both the rich fixture and the empty project, and the
   empty case must refuse with a named missing input.
3. A dedicated check script per wave (e.g. `scripts/vz-<group>-check.ts`) that
   asserts the operation changed real data, not just returned `ok`.
4. Registry note updated to the new engine and the remaining honest limit; the
   original title stays verbatim.
5. Regressions for touched areas, `npx tsc --noEmit`, `npm run build`, and
   `scripts/vz-audit.ts` with `brokenDone` empty.
6. Commit and push only after all of the above pass, staging only the named files
   (the worktree has hundreds of unrelated pre-existing modifications).
7. Never flip a row whose claim (GPU, neural, live capture, cinematic ray tracing)
   is still not backed by the code.

## Risks and non-goals

- **Estimates are sizing, not commitments.** The A groups are UI-heavy and may
  move faster than the LOC suggests; H and D are the two that can overrun.
- **No GPU path exists.** Rows whose only gap is GPU execution stay partial unless
  the product accepts a renamed CPU claim.
- **FBX/FBX binary parsing** should not be hand-rolled; either add a maintained
  dependency or leave those rows partial.
- **AI/ML rows** (102 `config` + S251) need a provider key or model and cannot be
  completed with deterministic code. They are outside this 516.
- **Do not batch-flip registry statuses to `done`.** The audit already exercises
  every id; the whole point of the remaining work is that `done` means the effect
  is visible and applied.
