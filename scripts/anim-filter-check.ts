import {
  ANIM_FEATURE_REGISTRY,
  filterAnimFeatures,
  animFeatureStatusCounts,
  groupAnimFeatures,
} from "../src/lib/animation-studio/feature-registry";

let fails = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) fails++;
};

check(filterAnimFeatures({}).length === ANIM_FEATURE_REGISTRY.length, "no filter returns every feature");

for (const g of groupAnimFeatures()) {
  const got = filterAnimFeatures({ category: g.category.id });
  check(got.length === g.features.length && got.every((f) => f.toolCategory === g.category.id), `category ${g.category.id} -> ${got.length}`);
}

const counts = animFeatureStatusCounts();
check(counts.full + counts.partial === ANIM_FEATURE_REGISTRY.length, `status split ${counts.full} ready + ${counts.partial} needing a key`);
check(filterAnimFeatures({ status: "full" }).every((f) => f.status === "full"), "status=full filter is pure");
check(filterAnimFeatures({ status: "partial" }).every((f) => f.status === "partial"), "status=partial filter is pure");

const cam = filterAnimFeatures({ query: "camera" });
check(cam.length > 0, `search "camera" -> ${cam.length}`);

const combo = filterAnimFeatures({ category: "camera", status: "full" });
check(combo.every((f) => f.toolCategory === "camera" && f.status === "full"), `camera + ready -> ${combo.length}`);

const ai = filterAnimFeatures({ category: "ai", query: "lip" });
check(ai.length > 0 && ai.every((f) => f.toolCategory === "ai"), `ai + "lip" -> ${ai.map((f) => f.id).join(", ")}`);

check(filterAnimFeatures({ query: "zzzz-no-match" }).length === 0, "nonsense query returns nothing");

console.log(fails ? `${fails} failure(s)` : "all filter assertions passed");
process.exit(fails ? 1 : 0);
