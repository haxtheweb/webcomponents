/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Minify scripts/magic-script/cache-check.js into the top of build.js and
// copy the result to the demos that load the magic script.
//   node scripts/build-magic-script.mjs          write build.js
//   node scripts/build-magic-script.mjs --check  fail if build.js is out of date
// The stamped build ID is kept; gulp's wc-autoloader task sets it at release.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import {
  composeBuildJs,
  DEMO_COPIES,
  MINIFY_OPTIONS,
} from "./lib/magic-script.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildPath = path.join(root, "build.js");
const source = fs.readFileSync(
  path.join(root, "scripts/magic-script/cache-check.js"),
  "utf8",
);
const current = fs.readFileSync(buildPath, "utf8");
const { code } = await transform(source, MINIFY_OPTIONS);
const next = composeBuildJs(current, code);
// build.js, then the demo copies, which match it byte for byte
const targets = [buildPath, ...DEMO_COPIES.map((f) => path.join(root, f))];
const stale = targets.filter(
  (f) => !fs.existsSync(f) || fs.readFileSync(f, "utf8") !== next,
);
if (process.argv.includes("--check")) {
  if (stale.length) {
    console.error(
      "out of date with scripts/magic-script/cache-check.js: " +
        stale.map((f) => path.relative(root, f)).join(", ") +
        "; run node scripts/build-magic-script.mjs",
    );
    process.exit(1);
  }
  console.log("build.js and its demo copies are up to date");
} else {
  stale.forEach((f) => fs.writeFileSync(f, next));
  console.log(
    stale.length
      ? "updated " + stale.map((f) => path.relative(root, f)).join(", ")
      : "build.js and its demo copies already up to date",
  );
}
