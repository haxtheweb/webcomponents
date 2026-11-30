#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Build the test fixture with today's builder and record what it wrote, so
 * the tool's unit tests can compare against it without polymer installed.
 *
 *   node tools/unbundled-build/harness/record-fixture.mjs
 *
 * Writes tools/unbundled-build/test/fixture/old-build.expected.json:
 * { files: { "<path under es6/>": "<text>" }, warnings: [...] }.
 * Re-run it only when the fixture changes (and polymer is still installed).
 */
import { spawnSync } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { makeFixture } from "../test/fixture/make-fixture.mjs";
import { walk } from "./compare.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

const root = makeFixture(
  fs.mkdtempSync(path.join(os.tmpdir(), "hax-fixture-")),
);
const out = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), "hax-fixture-out-")),
  "build",
);
const r = spawnSync(
  process.execPath,
  [path.join(here, "old-build.mjs"), "--root", root, "--out", out],
  { encoding: "utf8", env: { ...process.env, HAX_BUILD_CACHE: "0" } },
);
if (r.status !== 0) {
  console.error(r.stdout, r.stderr);
  process.exit(1);
}
const es6 = path.join(out, "es6");
const files = {};
for (const [rel, type] of [...walk(es6)].sort()) {
  if (type === "file")
    files[rel] = fs.readFileSync(path.join(es6, rel), "utf8");
}
const warnings = `${r.stdout}\n${r.stderr}`
  .split("\n")
  .filter((l) => /Could not resolve|warning \[|Unable to optimize/.test(l))
  // temp folder names change from run to run
  .map((l) => l.split(root).join("<fixture>").trim());
const dest = path.join(here, "../test/fixture/old-build.expected.json");
fs.writeFileSync(dest, `${JSON.stringify({ files, warnings }, null, 2)}\n`);
console.log(
  `recorded ${Object.keys(files).length} files, ${warnings.length} warnings -> ${dest}`,
);
