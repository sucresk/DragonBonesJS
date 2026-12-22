// Bundle size report + budget check. Run after `npm run build:all`:
//   npm run size
// Prints minified and gzip sizes for the Pixi 7/8 standard, full and
// standalone particle builds
// and fails (exit 1) when a gzip size exceeds its budget, so bundle growth
// cannot sneak in unnoticed. Budgets are the 2026-12 measured sizes plus
// roughly 12% headroom; raise them deliberately in the same PR that grows
// the bundle, with the reason in the PR description.
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.join(__dirname, "..");

const BUNDLES = [
  { label: "pixi8 standard", file: "Pixi/8.x/out/dragonBones.min.js", gzipBudget: 58000 },
  { label: "pixi8 full    ", file: "Pixi/8.x/out/dragonBones.full.min.js", gzipBudget: 63000 },
  { label: "pixi7 standard", file: "Pixi/7.x/out/dragonBones.min.js", gzipBudget: 58000 },
  { label: "pixi7 full    ", file: "Pixi/7.x/out/dragonBones.full.min.js", gzipBudget: 63000 },
  { label: "pixi8 particle", file: "Pixi/8.x/out/dragonBones.particle.min.js", gzipBudget: 8000 },
  { label: "pixi7 particle", file: "Pixi/7.x/out/dragonBones.particle.min.js", gzipBudget: 8000 },
];

let failed = 0;
console.log("bundle           min bytes   gzip bytes   gzip budget");
for (const bundle of BUNDLES) {
  const file = path.join(ROOT, bundle.file);
  if (!fs.existsSync(file)) {
    console.log(bundle.label + "  MISSING " + bundle.file + " (run npm run build:all first)");
    failed++;
    continue;
  }
  const content = fs.readFileSync(file);
  const gzipSize = zlib.gzipSync(content, { level: 9 }).length;
  const over = gzipSize > bundle.gzipBudget;
  if (over) {
    failed++;
  }
  console.log(
    bundle.label +
      "  " + String(content.length).padStart(9) +
      "  " + String(gzipSize).padStart(10) +
      "  " + String(bundle.gzipBudget).padStart(11) +
      (over ? "  OVER BUDGET" : "")
  );
}

if (failed > 0) {
  console.log("\n" + failed + " bundle(s) missing or over budget");
  process.exit(1);
}
console.log("\nall bundles within budget");
