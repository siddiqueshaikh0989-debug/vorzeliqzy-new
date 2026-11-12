import {
  ANIM_FEATURE_REGISTRY,
  ANIM_TOOL_CATEGORIES,
  groupAnimFeatures,
  uncategorizedAnimFeatures,
} from "../src/lib/animation-studio/feature-registry";

let failures = 0;
const groups = groupAnimFeatures();
const grouped = groups.reduce((n, g) => n + g.features.length, 0);

console.log(`registry entries: ${ANIM_FEATURE_REGISTRY.length}`);
console.log(`categories: ${ANIM_TOOL_CATEGORIES.length}`);
console.log(`grouped: ${grouped}`);
for (const g of groups) console.log(`  ${g.category.id.padEnd(10)} ${String(g.features.length).padStart(2)}  ${g.category.label}`);

if (grouped !== ANIM_FEATURE_REGISTRY.length) {
  console.error(`FAIL grouped ${grouped} != registry ${ANIM_FEATURE_REGISTRY.length}`);
  failures++;
}
const uncategorized = uncategorizedAnimFeatures();
if (uncategorized.length) {
  console.error("FAIL uncategorized:", uncategorized.join(", "));
  failures++;
}
const seen = new Set<string>();
for (const g of groups) for (const f of g.features) {
  if (seen.has(f.id)) { console.error("FAIL duplicate group member:", f.id); failures++; }
  seen.add(f.id);
}
console.log(failures ? `${failures} failure(s)` : "all category assertions passed");
process.exit(failures ? 1 : 0);
