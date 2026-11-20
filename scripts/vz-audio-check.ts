/**
 * Group G acceptance — the 17 audio analysis rows:
 * S308, S451, S460, S469, S476, S485, S492, S506, S593, S881, S890, S899,
 * S931, S938, S947, S954, S970.
 *
 *   npx --yes esbuild@0.28.2 scripts/vz-audio-check.ts --bundle \
 *     --platform=node --format=esm --outfile=/tmp/vzaudio.mjs && node /tmp/vzaudio.mjs
 *
 * The assertions are data-level: a synthesized WAV decodes, the FFT finds the
 * tone's bin, the band levels and viseme heuristic answer correctly, and every
 * row through the real dispatcher answers, writes stored project data, is
 * stable on a second apply (where the write is absolute) and refuses — without
 * writing — when the project has no PCM WAV.
 */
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
};
(globalThis as unknown as { window: unknown }).window = win;
(globalThis as unknown as { localStorage: unknown }).localStorage = win.localStorage;

const { ALL_FEATURES, runAnyFeature } = await import("../src/lib/vz-all");
const { cloneShot, defaultRigState, defaultScene, stageChannelValueAt } =
  await import("../src/lib/animation-studio/types");
const { saveAnimProject } = await import("../src/lib/animation-studio/store");
const engine = await import("../src/lib/vz-audio/engine");
const { AUDIO_ROW_IDS, runAudioRow } = await import("../src/lib/vz-audio/rows");
const { runStage2 } = await import("../src/lib/vz-stage2/run");
const { runSimId } = await import("../src/lib/vz-sim/stage9");
const { runSim19Id } = await import("../src/lib/vz-sim/stage19");

const {
  analyseProjectAudio,
  bandLevels,
  decodeWavBase64,
  fft,
  magnitudeSpectrum,
  visemeAt,
  visemeCues,
  dominantBand,
} = engine;

let passed = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/* ── fixture: a real 16-bit PCM WAV ─────────────────────────────────── */

const SAMPLE_RATE = 44100;
const DURATION = 2;

function buildWav(): string {
  const total = SAMPLE_RATE * DURATION;
  const samples = new Int16Array(total);
  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    let value = 0;
    if (t < 0.75) value = Math.sin(2 * Math.PI * 440 * t) * 0.55;
    else if (t < 1.5) value = Math.sin(2 * Math.PI * 2500 * t) * 0.55;
    samples[i] = Math.round(value * 32767);
  }
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buffer.writeInt16LE(samples[i]!, 44 + i * 2);
  return `data:audio/wav;base64,${buffer.toString("base64")}`;
}

const WAV = buildWav();

let seq = 0;

function fixture(withAudio = true) {
  seq += 1;
  const scene = defaultScene("Group G");
  const shot = scene.shots[0]!;
  shot.duration = DURATION;
  shot.layers = [
    {
      id: `layer_audio_${seq}`,
      kind: "drawing",
      name: `Audio layer ${seq}`,
      refId: "char_1",
      x: 50,
      y: 50,
      rotation: 0,
      scale: 1,
      opacity: 100,
      blendMode: "normal",
      color: "#e8c063",
      text: "",
      keyframes: [],
      paths: [],
      visible: true,
      locked: false,
    },
  ] as never;
  const project = {
    meta: {
      id: `proj_audio_${seq}`,
      name: `Audio fixture ${seq}`,
      createdAt: 1,
      updatedAt: 2,
      fps: 24,
      aspect: "16:9",
      favorite: false,
      archived: false,
      thumbnail: null,
    },
    scenes: [scene],
    characters: [
      {
        id: "char_1",
        name: "Ren",
        views: {},
        heightUnits: 170,
        measurements: [],
        palette: ["#ff0000"],
        tags: [],
        notes: "",
        thumbnail: null,
        rig: {
          ...defaultRigState(),
          bones: [
            { id: "bone_root", name: "Root", parentId: null, x: 0, y: 0, rotation: 0, length: 20 },
            {
              id: "bone_head",
              name: "Head",
              parentId: "bone_root",
              x: 0,
              y: 20,
              rotation: 0,
              length: 12,
            },
            {
              id: "bone_jaw",
              name: "Jaw",
              parentId: "bone_head",
              x: 0,
              y: 0,
              rotation: 0,
              length: 8,
            },
            {
              id: "bone_mouth",
              name: "Mouth",
              parentId: "bone_head",
              x: 0,
              y: -2,
              rotation: 0,
              length: 4,
            },
            {
              id: "bone_eye_l",
              name: "Eye.L",
              parentId: "bone_head",
              x: -3,
              y: 4,
              rotation: 0,
              length: 2,
            },
            {
              id: "bone_eye_r",
              name: "Eye.R",
              parentId: "bone_head",
              x: 3,
              y: 4,
              rotation: 0,
              length: 2,
            },
          ],
        },
      },
    ],
    poses: [],
    templates: [],
    assets: withAudio
      ? [{ id: "asset_wav", name: "tone.wav", kind: "audio", data: WAV, createdAt: 1 }]
      : [],
    audioCues: [],
    script: "",
    jobs: { storyboards: [], turnarounds: [], palettes: [], vectorizer: [], lipsync: [] },
    aiConfigured: false,
    productionNotes: [],
    renderQueue: [],
  } as unknown as Parameters<typeof runAnyFeature>[1];
  saveAnimProject(project as never);
  return project;
}

type Project = ReturnType<typeof fixture>;
const shotOf = (project: Project) => project.scenes[0]!.shots[0]!;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/* ── 1. engine maths ────────────────────────────────────────────────── */

const decoded = decodeWavBase64(WAV)!;
check("WAV decodes", !!decoded);
check("WAV sample rate", decoded.sampleRate === SAMPLE_RATE, String(decoded.sampleRate));
check("WAV channels", decoded.channels === 1, String(decoded.channels));
check("WAV duration", Math.abs(decoded.samples.length / decoded.sampleRate - DURATION) < 0.01);

const block = new Float32Array(1024);
for (let i = 0; i < 1024; i++) block[i] = Math.sin((2 * Math.PI * 1000 * i) / SAMPLE_RATE);
const magnitudes = magnitudeSpectrum(block);
let peakBin = 1;
for (let bin = 1; bin < magnitudes.length; bin++) {
  if (magnitudes[bin]! > magnitudes[peakBin]!) peakBin = bin;
}
const peakHz = (peakBin * SAMPLE_RATE) / 1024;
check("FFT finds the 1 kHz tone", Math.abs(peakHz - 1000) < 60, `${round2(peakHz)} Hz`);

/* fft() itself must round-trip a known transform (DC block). */
const re = new Float64Array([1, 1, 1, 1, 0, 0, 0, 0]);
const im = new Float64Array(8);
fft(re, im);
check("FFT DC bin", Math.abs(re[0]! - 4) < 1e-9 && Math.abs(im[0]!) < 1e-9);

const lowBands = bandLevels(
  magnitudeSpectrum(
    new Float32Array(
      Array.from({ length: 1024 }, (_, i) => Math.sin((2 * Math.PI * 200 * i) / SAMPLE_RATE)),
    ),
  ),
  SAMPLE_RATE,
  1024,
);
check(
  "low band dominates a 200 Hz tone",
  lowBands.low > lowBands.mid && lowBands.low > lowBands.high,
);

const project = fixture();
const spectrum = analyseProjectAudio(project as never)!;
check("spectrum covers 48 frames", spectrum.frames.length >= 47, String(spectrum.frames.length));
check(
  "dominant band of the fixture is high",
  dominantBand(spectrum) === "high",
  dominantBand(spectrum),
);
check(
  "silent tail measures near zero",
  (spectrum.frames[spectrum.frames.length - 1]?.rms ?? 1) < 0.15,
  String(spectrum.frames[spectrum.frames.length - 1]?.rms),
);
const quiet = spectrum.frames[spectrum.frames.length - 1]!;
check("silence maps to the closed viseme", visemeAt(spectrum, quiet.frame).shape === "closed");
const bright = spectrum.frames.find((frame) => frame.centroid > 1700)!;
check(
  "bright frames take a wide shape",
  bright ? visemeAt(spectrum, bright.frame).shape === "B" : false,
);
const cues = visemeCues(spectrum);
check(
  "viseme cues are generated and non-empty",
  cues.length > 1 && cues.every((cue) => cue.generated),
);

/* ── 2. catalogue status ────────────────────────────────────────────── */

const statusOf = (id: string): string | undefined =>
  ALL_FEATURES.find((feature) => feature.id === id)?.status;

check("17 group G rows", AUDIO_ROW_IDS.length === 17, String(AUDIO_ROW_IDS.length));
for (const id of AUDIO_ROW_IDS) {
  check(`${id} is done`, statusOf(id) === "done", String(statusOf(id)));
  const note = ALL_FEATURES.find((feature) => feature.id === id)?.note ?? "";
  check(`${id} note is honest about live input`, /live|microphone|offline/i.test(note), note);
  check(`${id} note names the FFT or the heuristic`, /FFT|band|heurist|viseme/i.test(note), note);
}

/* ── 3. rows through the real dispatcher ────────────────────────────── */

const REFUSALS = new Set(["S308", "S506", "S593", "S954", "S970"]);

for (const id of AUDIO_ROW_IDS) {
  const draft = clone(fixture());
  const before = JSON.stringify(draft);
  const out = await runAnyFeature(id, draft as never);
  check(`${id} answers`, out.ok, out.message);
  check(
    `${id} reports the spectrum`,
    /Hz|band|envelope|viseme|cue/i.test(out.message),
    out.message,
  );
  if (!out.apply) {
    check(`${id} has an apply`, false, out.message);
    continue;
  }
  out.apply(draft as never);
  const after = JSON.stringify(draft);
  if (after === before) console.error(`debug ${id}: apply did not change the draft`);
  check(`${id} changes stored data`, after !== before);
  const once = JSON.stringify(draft);
  out.apply(draft as never);
  check(`${id} is stable on a second apply`, JSON.stringify(draft) === once);
}

/* Dispatcher wiring, not just runAnyFeature. */
check("runStage2 answers S308", !!runStage2("S308", clone(project) as never));
check("runStage2 answers S451", !!runStage2("S451", clone(project) as never));
check("runSimId answers S881", !!runSimId("S881", clone(project) as never));
check("runSimId answers S890", !!runSimId("S890", clone(project) as never));
check("runSim19Id answers S931", !!runSim19Id("S931", clone(project) as never));
check("runSim19Id answers S970", !!runSim19Id("S970", clone(project) as never));

/* ── 4. refusals without audio ──────────────────────────────────────── */

for (const id of AUDIO_ROW_IDS) {
  const silent = clone(fixture(false));
  const before = JSON.stringify(silent);
  const out = await runAnyFeature(id, silent as never);
  check(`${id} refuses without a WAV`, /WAV|audio asset/i.test(out.message), out.message);
  check(`${id} writes nothing when refusing`, !out.apply && JSON.stringify(silent) === before);
}

/* ── 5. shot duplication keeps charTracks independent ───────────────── */

const source = fixture();
const sourceShot = shotOf(source);
sourceShot.charTracks = [
  {
    characterId: "char_1",
    keyframes: [
      {
        frame: 0,
        bones: { bone_head: { x: 1, y: 2, rotation: 10 } },
        face: { eyeL: 50, eyeR: 50, browL: 50, browR: 50, mouthOpen: 20, mouthWide: 30, jaw: 25 },
        ease: "linear",
        chainBlends: { arm: 0.4 },
      },
    ],
  },
];
const copyShot = cloneShot(sourceShot as never, "Copy") as unknown as Record<string, any>;
check("cloned shot keeps charTracks", copyShot.charTracks?.length === 1);
check("cloned shot keeps the track's keyframes", copyShot.charTracks[0]?.keyframes.length === 1);
check(
  "cloned track keyframes are fresh objects",
  copyShot.charTracks[0].keyframes[0] !== sourceShot.charTracks[0]!.keyframes[0],
);
copyShot.charTracks[0].keyframes[0].bones.bone_head.rotation = 99;
check(
  "editing a clone's bone override leaves the original alone",
  sourceShot.charTracks[0]!.keyframes[0]!.bones["bone_head"]!.rotation === 10,
);
copyShot.charTracks[0].keyframes[0].face.jaw = 88;
check(
  "editing a clone's face leaves the original alone",
  sourceShot.charTracks[0]!.keyframes[0]!.face.jaw === 25,
);
copyShot.charTracks[0].keyframes[0].chainBlends.arm = 0.9;
check(
  "editing a clone's chain blends leaves the original alone",
  sourceShot.charTracks[0]!.keyframes[0]!.chainBlends!["arm"] === 0.4,
);

/* ── 5. S485/S938/S947 drive the whole shot, not just frame 1 ────────── */

const stageProject = fixture();
const stageShot = shotOf(stageProject);
for (const [id, field] of [
  ["S485", "lightIntensity"],
  ["S938", "emitterRate"],
  ["S947", "lensFocal"],
] as const) {
  const out = runAudioRow(id, stageProject as never);
  check(`${id} offers an apply for the stage channel`, !!out?.apply);
  out?.apply?.(stageProject as never);
  const automation = stageShot.stage.automation as
    | Record<string, { keys: Array<{ t: number; value: number }> } | undefined>
    | undefined;
  const channel = automation?.[field];
  check(
    `${id} writes a ${field} channel for every frame`,
    (channel?.keys.length ?? 0) > 1,
    String(channel?.keys.length),
  );
  const distinct = new Set(channel?.keys.map((key) => Math.round(key.value)));
  check(`${id} channel varies across the shot`, distinct.size > 1, String(distinct.size));
}

const ramp = { id: "t", keys: [{ t: 0, value: 10 }, { t: 1, value: 30 }] };
check("stage channel sampler interpolates", stageChannelValueAt(ramp, 0.5, 0) === 20);
check("stage channel sampler clamps before the first key", stageChannelValueAt(ramp, -2, 0) === 10);
check("stage channel sampler clamps after the last key", stageChannelValueAt(ramp, 9, 0) === 30);
check("stage channel sampler falls back with no channel", stageChannelValueAt(undefined, 1, 7) === 7);

const automationCopy = cloneShot(stageShot as never, "Copy") as unknown as Record<string, any>;
check(
  "cloned shot deep-copies the stage automation",
  automationCopy.stage.automation?.lightIntensity?.keys[0] !==
    stageShot.stage.automation?.lightIntensity?.keys[0],
);

/* ── report ─────────────────────────────────────────────────────────── */

if (failures.length) {
  console.error(`\n${failures.length} failure(s):`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
}
console.log(`\n${AUDIO_ROW_IDS.length} group G rows · passed ${passed}, failed ${failures.length}`);
if (failures.length) process.exit(1);
