/**
 * Batch 4 verification — runs every implemented handler on a fixture project
 * and checks the real artifacts it produces (EDL text, SRT cues, ZIP bytes,
 * OBJ round-trip, format sniffing, apply mutations).
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-batch4-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vz4check.mjs && node /tmp/vz4check.mjs
 */

/* Minimal browser stubs: the store and context read localStorage/window. */
const memory = new Map<string, string>();
const win = {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
    key: (i: number) => [...memory.keys()][i] ?? null,
    get length() {
      return memory.size;
    },
  },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id: number) => clearTimeout(id as unknown as NodeJS.Timeout),
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { VZ4_FEATURES, DONE_IDS, CONFIG_IDS, vz4Status } = await import("../src/lib/vz-batch4/catalog");
const { buildContext } = await import("../src/lib/vz-batch4/context");
const { runVz4, implementedIds, hasVz4Handler } = await import("../src/lib/vz-batch4/run");
const { cloneProject } = await import("../src/lib/vz-batch4/context");
const { buildZip, detectFormat, parseObj, toObj, parseSubtitles, toSrt, parseGltfJson, extractGlbChunks } = await import(
  "../src/lib/vz-batch4/interop"
);
const { recoverInterruptedJobs, markDeadlockedJobs } = await import("../src/lib/vz-batch4/farm");

type Fixture = Parameters<typeof buildContext>[0];

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) passed++;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

/* ── fixture project with real scenes, shots, cues, assets ────────────── */

const shot = (id: string, name: string, duration: number, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  description: "",
  characterIds: [],
  environment: "",
  framing: "Medium",
  action: "",
  notes: { dialogue: "", action: "", camera: "", lighting: "", vfx: "", audio: "" },
  duration,
  stage: {
    items: [],
    cameraSetups: [],
    activeSetupId: "a",
    camera: { keys: [{ id: "k1", t: 0, x: 0, y: 0, zoom: 1, rotation: 0 }, { id: "k2", t: 1, x: 10, y: 5, zoom: 1.2, rotation: 0 }], easing: "linear" },
    guides: {},
    multiplane: [],
    lens: { focalLength: 35, fov: 50, distortion: 0, apertureX10: 28, focusDistance: 3 },
    transition: { kind: "cut", duration: 0.5 },
    focus: { enabled: false, z: 0, range: 1 },
    lighting: {},
    vfx: [],
    emitters: [],
  },
  layers: [
    {
      id: `L_${id}`,
      kind: "character",
      name: "Ren",
      refId: "asset_ren",
      x: 50,
      y: 50,
      rotation: 0,
      scale: 1,
      opacity: 100,
      blendMode: "normal",
      color: "#fff",
      text: "",
      keyframes: [{ id: "kf1" }, { id: "kf2" }],
      paths: [],
      visible: true,
      locked: false,
    },
  ],
  drawing: {},
  charTracks: [],
  motionPath: { points: [] },
  onionSkin: false,
  xsheets: [],
  productionNotes: [],
  ...extra,
});

const fixture = {
  meta: { id: "proj_batch4", name: "Batch 4 Fixture", createdAt: 1, updatedAt: 2, fps: 24, aspect: "16:9", favorite: false, archived: false, thumbnail: null },
  scenes: [
    {
      id: "scene_1",
      name: "Roof",
      notes: "",
      productionNotes: [],
      shots: [
        shot("shot_1", "Shot 1", 4, { environment: "asset_sky" }),
        shot("shot_2", "Shot 2", 2, { environment: "asset_sky" }),
        shot("shot_3", "Shot 10", 6, { environment: "asset_sky" }),
      ],
    },
    {
      id: "scene_2",
      name: "Alley",
      notes: "",
      productionNotes: [],
      shots: [shot("shot_4", "Shot 4", 3, { environment: "asset_missing" })],
    },
  ],
  characters: [{ id: "char_1", name: "Ren", views: {}, heightUnits: 170, measurements: [], palette: [], tags: [], notes: "", thumbnail: null, rig: { bones: [{ id: "b1", name: "Root" }, { id: "b2", name: "Head" }], face: {}, ik: [], poses: [] } }],
  poses: [],
  templates: [],
  assets: [
    { id: "asset_sky", kind: "background", name: "sky.png", data: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", duration: null, tags: [], createdAt: 1 },
    { id: "asset_ren", kind: "character", name: "ren.png", data: "data:image/png;base64,iVBORw0KGgo=", duration: null, tags: [], createdAt: 1 },
    { id: "asset_vo", kind: "audio", name: "vo.wav", data: "data:audio/wav;base64,UklGRg==", duration: 2, tags: ["bpm:120"], createdAt: 1 },
  ],
  audioCues: [
    { id: "cue_1", kind: "dialogue", name: "Line 1", start: 0.25, duration: 1.5, assetId: "asset_vo", characterId: "char_1", transcript: "I have the city. Do you hear me?", mouthTrack: [], volume: 0.8 },
    { id: "cue_2", kind: "music", name: "Theme", start: 0, duration: 6, assetId: "asset_vo", characterId: null, transcript: "", mouthTrack: [], volume: 1 },
  ],
  script: "",
  jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
  aiConfigured: false,
  productionNotes: [],
} as unknown as Fixture;

const project = cloneProject(fixture);
const ctx = buildContext(project);

/* ── catalogue integrity ──────────────────────────────────────────────── */

check("150 features", VZ4_FEATURES.length === 150, `${VZ4_FEATURES.length}`);
check("ids unique", new Set(VZ4_FEATURES.map((f) => f.id)).size === 150);
check("ids S1451–S1600", VZ4_FEATURES[0]!.id === "S1451" && VZ4_FEATURES[149]!.id === "S1600");
check("three names on every feature", VZ4_FEATURES.every((f) => f.original.length > 3 && f.professional.length > 3 && f.easy.length > 3));
check("categories are 50/50/50", [10, 11, 12].every((c) => VZ4_FEATURES.filter((f) => f.category === c).length === 50));
check("status totals add up", VZ4_FEATURES.every((f) => ["done", "config", "blocked"].includes(vz4Status(f.id))));
check("no id in both done and config", [...DONE_IDS].every((id) => !CONFIG_IDS.has(id)));
check("done ids all have handlers", [...DONE_IDS].every((id) => hasVz4Handler(id)), [...DONE_IDS].filter((id) => !hasVz4Handler(id)).join(","));
check("handlers only for done ids", implementedIds().every((id) => DONE_IDS.has(id)), implementedIds().filter((id) => !DONE_IDS.has(id)).join(","));

/* ── context ──────────────────────────────────────────────────────────── */

check("context scenes", ctx.scenes.length === 2, `${ctx.scenes.length}`);
check("context shots", ctx.shots.length === 4, `${ctx.shots.length}`);
check("context total duration", Math.abs(ctx.totalDuration - 15) < 0.001, `${ctx.totalDuration}`);
check("context global starts", ctx.shots[3]!.start === 12, `${ctx.shots[3]!.start}`);
check("context cues", ctx.cues.length === 2);

/* ── run every implemented handler ────────────────────────────────────── */

const results: Array<{ id: string; summary: string; applied: boolean }> = [];
for (const id of implementedIds()) {
  const result = await runVz4(id, ctx, project);
  check(`${id} returns a summary`, typeof result.summary === "string" && result.summary.length > 3, result.summary);
  check(`${id} is not an error`, !/^S\d+ failed:/.test(result.summary), result.summary);
  let applied = false;
  if (result.apply) {
    const target = cloneProject(project);
    try {
      result.apply.run(target);
      applied = true;
    } catch (error) {
      failures.push(`${id} apply threw: ${(error as Error).message}`);
    }
  }
  results.push({ id, summary: result.summary, applied });
}
check("handlers ran for every Ready feature", results.length === DONE_IDS.size, `${results.length} vs ${DONE_IDS.size}`);

/* ── real artifact assertions ─────────────────────────────────────────── */

const edl = await runVz4("S1495", ctx, project);
check("EDL is CMX-shaped", typeof edl.file?.body === "string" && edl.file.body.includes("TITLE:") && edl.file.body.includes("FROM CLIP NAME: Shot 10"), "edl body");

const srt = await runVz4("S1467", ctx, project);
const srtBody = typeof srt.file?.body === "string" ? srt.file.body : "";
check("SRT has two sentences", srtBody.includes("I have the city.") && srtBody.includes("Do you hear me?"), srtBody.slice(0, 80));
check("SRT timestamps", /00:00:00,250 --> 00:00:01,750/.test(srtBody), srtBody.split("\n")[1] ?? "");

const assembly = await runVz4("S1451", ctx, project);
check("assembly CSV rows", typeof assembly.file?.body === "string" && assembly.file.body.split("\r\n").length === ctx.scenes.length + 1, `${ctx.scenes.length} scenes + header`);

const tracks = await runVz4("S1452", ctx, project);
check("track CSV includes audio", typeof tracks.file?.body === "string" && tracks.file.body.includes("A1"), "tracks");

const manifest = await runVz4("S1594", ctx, project);
check("manifest counts shots", typeof manifest.file?.body === "string" && manifest.file.body.includes('"shots": 4'), "manifest");

const pkg = await runVz4("S1577", ctx, project);
const pkgBlob = pkg.file?.body instanceof Blob ? pkg.file.body : null;
check("archive is a Blob", !!pkgBlob, "blob");
if (pkgBlob) {
  const bytes = new Uint8Array(await pkgBlob.arrayBuffer());
  check("archive has ZIP magic", bytes[0] === 0x50 && bytes[1] === 0x4b, [...bytes.slice(0, 4)].join(","));
  check("archive contains central directory", [...bytes].join(",").includes("80,75,1,2"), "PK\\x01\\x02");
}

const structure = await runVz4("S1590", ctx, project);
check("folder plan lists media", typeof structure.file?.body === "string" && structure.file.body.includes("media/images/"), "structure");

const hierarchy = await runVz4("S1558", ctx, project);
check("hierarchy counts layers", typeof hierarchy.file?.body === "string" && hierarchy.file.body.split("\r\n").length > 8, "rows");

/* ── format sniffing + conversions ────────────────────────────────────── */

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
check("detects PNG", detectFormat("a.png", png).format === "PNG image");
const zipBytes = buildZip([{ name: "a.txt", data: new TextEncoder().encode("hello") }]);
check("buildZip magic", zipBytes[0] === 0x50 && zipBytes[1] === 0x4b, `${zipBytes.length} bytes`);
check("detects ZIP", detectFormat("a.zip", zipBytes).kind === "archive");
check("detects SRT", detectFormat("a.srt", new TextEncoder().encode("1\n00:00:01,000 --> 00:00:02,000\nHi\n")).format === "SRT subtitles");

const objText = "o cube\nv 0 0 0\nv 1 0 0\nv 1 1 0\nf 1 2 3\n";
const mesh = parseObj(objText);
check("OBJ parse", mesh.vertexCount === 3 && mesh.faceCount === 1, `${mesh.vertexCount}/${mesh.faceCount}`);
const roundTrip = parseObj(toObj(mesh.objects));
check("OBJ round-trip", roundTrip.vertexCount === 3 && roundTrip.faceCount === 1, `${roundTrip.vertexCount}/${roundTrip.faceCount}`);

const cues = parseSubtitles("1\n00:00:01,000 --> 00:00:02,500\nHello there\n");
check("SRT parse", cues.length === 1 && cues[0]!.text === "Hello there" && Math.abs(cues[0]!.end - 2.5) < 0.001);
check("SRT→SRT writer", toSrt(cues).includes("00:00:01,000 --> 00:00:02,500"));

/* Real glTF: a triangle whose positions and indices live in an embedded buffer. */
const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
const indices = new Uint16Array([0, 1, 2]);
const gltfBytes = new Uint8Array(44);
gltfBytes.set(new Uint8Array(positions.buffer), 0);
gltfBytes.set(new Uint8Array(indices.buffer), 36);
const gltfB64 = Buffer.from(gltfBytes).toString("base64");
const triangleDoc = {
  asset: { version: "2.0", generator: "check-fixture" },
  buffers: [{ uri: `data:application/octet-stream;base64,${gltfB64}`, byteLength: 44 }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: 36 },
    { buffer: 0, byteOffset: 36, byteLength: 6 },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 3, type: "VEC3" },
    { bufferView: 1, componentType: 5123, count: 3, type: "SCALAR" },
  ],
  meshes: [{ name: "tri", primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  nodes: [{}],
  materials: [{}],
};
const gltf = parseGltfJson(JSON.stringify(triangleDoc));
check("glTF parse", gltf.meshes === 1 && gltf.nodes === 1 && gltf.accessors === 2, `${gltf.meshes}/${gltf.nodes}`);
check(
  "glTF decodes real vertices",
  gltf.decodedVertices === 3 && gltf.decodedFaces === 1 && gltf.meshesData[0]!.positions[1]!.join(",") === "1,0,0",
  `${gltf.decodedVertices}v/${gltf.decodedFaces}f ${JSON.stringify(gltf.meshesData[0]?.positions)}`,
);
check("glTF faces come from indices", JSON.stringify(gltf.meshesData[0]!.faces[0]) === "[0,1,2]", JSON.stringify(gltf.meshesData[0]!.faces));

const externalDoc = { ...triangleDoc, buffers: [{ uri: "tri.bin", byteLength: 44 }] };
const external = parseGltfJson(JSON.stringify(externalDoc));
check(
  "glTF never invents geometry for an external buffer",
  external.decodedVertices === 0 && external.meshesData.length === 0 && external.unresolvedBuffers.length === 1,
  `${external.decodedVertices}v unresolved=${external.unresolvedBuffers.length}`,
);

/* GLB: JSON chunk followed by the BIN chunk, padded to 4 bytes. */
const jsonChunk = Buffer.from(JSON.stringify({ ...triangleDoc, buffers: [{ byteLength: 44 }] }), "utf8");
const jsonPad = Buffer.concat([jsonChunk, Buffer.alloc((4 - (jsonChunk.length % 4)) % 4, 0x20)]);
const glbChunk = (type: number, body: Buffer) => {
  const head = Buffer.alloc(8);
  head.writeUInt32LE(body.length, 0);
  head.writeUInt32LE(type, 4);
  return Buffer.concat([head, body]);
};
const binPad = Buffer.concat([Buffer.from(gltfBytes), Buffer.alloc((4 - (gltfBytes.length % 4)) % 4)]);
const glbBody = Buffer.concat([glbChunk(0x4e4f534a, jsonPad), glbChunk(0x004e4942, binPad)]);
const glbHead = Buffer.alloc(12);
glbHead.writeUInt32LE(0x46546c67, 0);
glbHead.writeUInt32LE(2, 4);
glbHead.writeUInt32LE(12 + glbBody.length, 8);
const glb = Buffer.concat([glbHead, glbBody]);
const chunks = extractGlbChunks(new Uint8Array(glb));
const glbSummary = chunks ? parseGltfJson(chunks.json, chunks.bin) : null;
check(
  "GLB decodes from its BIN chunk",
  !!glbSummary && glbSummary.decodedVertices === 3 && glbSummary.decodedFaces === 1,
  glbSummary ? `${glbSummary.decodedVertices}v/${glbSummary.decodedFaces}f` : "no chunks",
);

const gltfTool = await runVz4("S1566", ctx, project, { file: { name: "tri.gltf", size: 200, text: JSON.stringify(triangleDoc) } });
check(
  "S1566 converts decoded glTF to OBJ",
  gltfTool.summary.includes("3 vertices") && gltfTool.file?.name.endsWith(".obj") && String(gltfTool.file?.body).includes("v 1.000000 0.000000 0.000000"),
  `${gltfTool.summary} → ${gltfTool.file?.name}`,
);

const gltfExternal = await runVz4("S1566", ctx, project, { file: { name: "tri.gltf", size: 200, text: JSON.stringify(externalDoc) } });
check(
  "S1566 refuses to fake external-buffer geometry",
  gltfExternal.summary.includes("no geometry could be decoded") && !gltfExternal.file?.name.endsWith(".obj"),
  gltfExternal.summary,
);

const objTool = await runVz4("S1567", ctx, project, { file: { name: "box.obj", size: 40, text: objText } });
check("S1567 reads an uploaded OBJ", objTool.summary.includes("3 vertices"), objTool.summary);

const subTool = await runVz4("S1573", ctx, project, { file: { name: "subs.srt", size: 50, text: "1\n00:00:01,000 --> 00:00:02,000\nHi\n" } });
check("S1573 converts subtitles", typeof subTool.file?.body === "string" && subTool.file.body.includes("-->"), subTool.summary);

const importTool = await runVz4("S1553", ctx, project, { text: JSON.stringify({ meta: { name: "Imported", fps: 24, id: "x" }, scenes: [{ id: "s", name: "S", shots: [] }] }) });
check("S1553 accepts a project JSON", importTool.summary.includes("1 scene"), importTool.summary);

/* ── audio planning for exports ───────────────────────────────────────── */

const { planSceneAudio, sceneStartTime } = await import("../src/lib/vz-batch4/audio-mix");
const audioProject = cloneProject(fixture as unknown as Parameters<typeof cloneProject>[0]);
audioProject.assets.push({ id: "aud1", kind: "audio", name: "line.wav", data: "data:audio/wav;base64,AAAA", tags: [], createdAt: 0 });
audioProject.audioCues = [
  { id: "a1", kind: "dialogue", name: "Line", start: 0.5, duration: 2, assetId: "aud1", characterId: null, transcript: "", mouthTrack: [], volume: 0.5, trimStart: 0.25 },
  { id: "a2", kind: "music", name: "Muted", start: 1, duration: 2, assetId: "aud1", characterId: null, transcript: "", mouthTrack: [], muted: true },
  { id: "a3", kind: "sfx", name: "No asset", start: 1, duration: 1, assetId: null, characterId: null, transcript: "", mouthTrack: [] },
  { id: "a4", kind: "music", name: "Later", start: 8, duration: 2, assetId: "aud1", characterId: null, transcript: "", mouthTrack: [] },
  { id: "a5", kind: "music", name: "Crosses end", start: 2, duration: 3, assetId: "aud1", characterId: null, transcript: "", mouthTrack: [] },
] as unknown as typeof audioProject.audioCues;
const plan = planSceneAudio(audioProject, 0, 3);
const planned = new Map(plan.map((cue) => [cue.cueId, cue]));
check(
  "audio plan keeps only audible in-scene cues",
  plan.length === 2 && planned.has("a1") && planned.has("a5"),
  [...planned.keys()].join(","),
);
check(
  "audio plan clips a cue at the scene end",
  Math.abs((planned.get("a5")?.playFor ?? 0) - 1) < 0.001 && planned.get("a5")?.at === 2,
  JSON.stringify(planned.get("a5")),
);
check(
  "audio plan carries source trim and volume",
  Math.abs((planned.get("a1")?.offset ?? 0) - 0.25) < 0.001 && planned.get("a1")?.gain === 0.5,
  JSON.stringify(planned.get("a1")),
);
const firstSceneDuration = audioProject.scenes[0]!.shots.reduce((sum, item) => sum + Math.max(0, item.duration), 0);
check(
  "scene start sums earlier scenes",
  Math.abs(sceneStartTime(audioProject, "scene_2") - firstSceneDuration) < 0.001 && firstSceneDuration > 0,
  `${sceneStartTime(audioProject, "scene_2")} vs ${firstSceneDuration}`,
);

/* ── specific real math checks ────────────────────────────────────────── */

const continuity = await runVz4("S1460", ctx, project);
check("continuity finds the broken ref", continuity.summary.includes("missing asset ref") || (continuity.details ?? []).some((d) => d.value.includes("asset_missing")), continuity.summary);

const relink = await runVz4("S1475", ctx, project);
check("relink reports unresolved refs", relink.summary.length > 10, relink.summary);

const sync = await runVz4("S1465", ctx, project);
check("sync measures cue drift", sync.summary.includes("drift"), sync.summary);

const rhythm = await runVz4("S1478", ctx, project);
check("beat alignment reads the bpm tag", rhythm.summary.includes("120 BPM"), rhythm.summary);

const subtitleNoTranscript = buildContext({ ...fixture, audioCues: [] } as unknown as Fixture);
const emptySubs = await runVz4("S1467", subtitleNoTranscript, cloneProject({ ...fixture, audioCues: [] } as unknown as Fixture));
check("subtitles refuse without transcripts", emptySubs.summary.includes("No cue transcript"), emptySubs.summary);

const queue = await runVz4("S1487", ctx, project);
check("queue-every-scene offers an apply", !!queue.apply, queue.summary);
const queued = cloneProject(project);
queue.apply?.run(queued);
check("queue apply adds jobs", (queued.renderQueue ?? []).length === 2, `${queued.renderQueue?.length}`);

const interrupted = cloneProject(queued);
interrupted.renderQueue![0]!.status = "running";
interrupted.renderQueue![0]!.startedAt = Date.now() - 60_000;
check(
  "reload requeues an interrupted job",
  recoverInterruptedJobs(interrupted) === 1 && interrupted.renderQueue![0]!.status === "queued",
  interrupted.renderQueue![0]!.status,
);
const fresh = cloneProject(queued);
fresh.renderQueue![0]!.status = "running";
fresh.renderQueue![0]!.startedAt = Date.now();
check("a live run is not stolen", recoverInterruptedJobs(fresh) === 0 && fresh.renderQueue![0]!.status === "running");

const deadlocked = cloneProject(queued);
deadlocked.renderQueue![0]!.status = "failed";
deadlocked.renderQueue![1]!.dependsOn = deadlocked.renderQueue![0]!.id;
check(
  "a job whose dependency failed is marked, not left queued",
  markDeadlockedJobs(deadlocked) === 1 &&
    deadlocked.renderQueue![1]!.status === "failed" &&
    (deadlocked.renderQueue![1]!.error ?? "").includes("dependency"),
  deadlocked.renderQueue![1]!.error ?? "no error",
);

const roll = await runVz4("S1458", ctx, project);
const rolled = cloneProject(project);
roll.apply?.run(rolled);
const [first, second] = rolled.scenes[0]!.shots;
check("roll keeps total duration", Math.abs((first!.duration + second!.duration) - 6) < 0.001, `${first!.duration}+${second!.duration}`);

const consolidated = cloneProject(project);
(await runVz4("S1490", ctx, project)).apply?.run(consolidated);
check("consolidate merges scenes", consolidated.scenes.length === 1 && consolidated.scenes[0]!.shots.length === 4, `${consolidated.scenes.length}/${consolidated.scenes[0]?.shots.length}`);

const ordered = cloneProject(project);
(await runVz4("S1454", ctx, project)).apply?.run(ordered);
check("shot ordering is numeric", ordered.scenes[0]!.shots.map((s) => s.name).join(",") === "Shot 1,Shot 2,Shot 10", ordered.scenes[0]!.shots.map((s) => s.name).join(","));

/* ── blocked / config honesty ─────────────────────────────────────────── */

const blocked = await runVz4("S1519", ctx, project);
check("blocked feature explains itself", blocked.summary.includes("not available") && !!blocked.note, blocked.summary);
const config = await runVz4("S1564", ctx, project);
check("config feature explains itself", config.summary.includes("external"), config.summary);

/* ── report ───────────────────────────────────────────────────────────── */

const appliedCount = results.filter((r) => r.applied).length;
const status = {
  done: VZ4_FEATURES.filter((f) => vz4Status(f.id) === "done").length,
  config: VZ4_FEATURES.filter((f) => vz4Status(f.id) === "config").length,
  blocked: VZ4_FEATURES.filter((f) => vz4Status(f.id) === "blocked").length,
};
console.log(`\npassed ${passed}, failed ${failures.length}`);
console.log(`features ${VZ4_FEATURES.length} · handlers ${implementedIds().length} · apply-edits verified ${appliedCount}`);
console.log(`status ${JSON.stringify(status)}`);
if (failures.length) {
  console.log("\nfailures:");
  for (const failure of failures.slice(0, 40)) console.log(" -", failure);
  process.exit(1);
}
console.log("all batch-4 checks passed");
