/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Minify scripts/magic-script/cache-check.js into the top of build.js.
//   node scripts/build-magic-script.mjs          write build.js
//   node scripts/build-magic-script.mjs --check  fail if build.js is out of date
// The stamped build ID is kept; gulp's wc-autoloader task sets it at release.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import { composeBuildJs, MINIFY_OPTIONS } from "./lib/magic-script.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const buildPath = path.join(root, "build.js");
const source = fs.readFileSync(
  path.join(root, "scripts/magic-script/cache-check.js"),
  "utf8",
);
const current = fs.readFileSync(buildPath, "utf8");
const { code } = await transform(source, MINIFY_OPTIONS);
const next = composeBuildJs(current, code);
if (process.argv.includes("--check")) {
  if (next !== current) {
    console.error(
      "build.js is out of date with scripts/magic-script/cache-check.js; run node scripts/build-magic-script.mjs",
    );
    process.exit(1);
  }
  console.log("build.js is up to date");
} else if (next !== current) {
  fs.writeFileSync(buildPath, next);
  console.log("build.js updated");
} else {
  console.log("build.js already up to date");
}
