/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * unbundled-build.config.json loading.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { DEFAULTS, loadConfig, normalizeConfig } from "../src/config.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

describe("normalizeConfig", () => {
  it("fills in defaults", () => {
    const c = normalizeConfig({ entrypoints: ["a.js"] });
    assert.equal(c.outDir, "build/es6");
    assert.deepEqual(c.target, DEFAULTS.target);
    assert.deepEqual(c.minify, { exclude: [] });
    assert.deepEqual(c.extraDependencies, []);
  });
  it("rejects unknown keys, bad types and an outDir outside the project", () => {
    assert.throws(
      () => normalizeConfig({ entrypoints: ["a"], bundle: true }),
      /unknown key "bundle"/,
    );
    assert.throws(
      () => normalizeConfig({ entrypoints: "a" }),
      /entrypoints must be an array/,
    );
    assert.throws(
      () => normalizeConfig({ entrypoints: ["a"], outDir: "../x" }),
      /inside the project/,
    );
    assert.throws(
      () => normalizeConfig({ entrypoints: ["a"], outDir: "/tmp/x" }),
      /inside the project/,
    );
    assert.throws(
      () => normalizeConfig({ entrypoints: ["a"], minify: { level: 1 } }),
      /minify.level/,
    );
    assert.throws(() => normalizeConfig({}), /needs entrypoints/);
    assert.throws(() => normalizeConfig([]), /JSON object/);
  });
  it("names the file when it cannot be read", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hub-config-"));
    assert.throws(() => loadConfig(dir), /unbundled-build\.config\.json/);
  });
});

describe("the repo config", () => {
  it("builds dist/build.html with the release floor", () => {
    const config = loadConfig(repoRoot);
    assert.deepEqual(config.entrypoints, ["dist/build.html"]);
    assert.ok(config.extraDependencies.length > 0);
    assert.deepEqual(config.target, [
      "chrome126",
      "edge126",
      "firefox128",
      "safari17.5",
    ]);
  });
});
