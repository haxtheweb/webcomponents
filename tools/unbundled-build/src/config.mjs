/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * unbundled-build.config.json:
 *
 *   entrypoints        files the import graph starts from (JS modules, or an
 *                      HTML page whose scripts and stylesheets are followed)
 *   extraDependencies  globs, relative to the root, added to the output;
 *                      a leading ! removes matches
 *   replace            { "path": "other path" }: ship the first file with the
 *                      second one's content (a package's production file
 *                      under the name its importers use)
 *   outDir             where the build is written (default build/es6)
 *   target             esbuild targets for `minify`
 *   minify.exclude     paths under the minified folder left as they are
 */
import fs from "node:fs";
import path from "node:path";

export const CONFIG_FILE = "unbundled-build.config.json";

export const DEFAULTS = {
  entrypoints: [],
  extraDependencies: [],
  replace: {},
  outDir: "build/es6",
  target: ["chrome126", "edge126", "firefox128", "safari17.5"],
  minify: { exclude: [] },
};

function fail(message) {
  throw new Error(`${CONFIG_FILE}: ${message}`);
}

function stringArray(value, name) {
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
    fail(`${name} must be an array of strings`);
  }
  return value;
}

/** validate and fill in a parsed config object */
export function normalizeConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    fail("must be a JSON object");
  }
  const known = Object.keys(DEFAULTS);
  for (const key of Object.keys(raw)) {
    if (!known.includes(key)) fail(`unknown key "${key}"`);
  }
  const config = {
    entrypoints: stringArray(
      raw.entrypoints === undefined ? DEFAULTS.entrypoints : raw.entrypoints,
      "entrypoints",
    ),
    extraDependencies: stringArray(
      raw.extraDependencies === undefined
        ? DEFAULTS.extraDependencies
        : raw.extraDependencies,
      "extraDependencies",
    ),
    replace: {},
    outDir: raw.outDir === undefined ? DEFAULTS.outDir : raw.outDir,
    target: stringArray(
      raw.target === undefined ? DEFAULTS.target : raw.target,
      "target",
    ),
    minify: { exclude: [] },
  };
  if (typeof config.outDir !== "string" || !config.outDir) {
    fail("outDir must be a non-empty string");
  }
  if (
    path.isAbsolute(config.outDir) ||
    config.outDir.split(/[/\\]/).includes("..")
  ) {
    fail("outDir must be a folder inside the project");
  }
  if (raw.replace !== undefined) {
    if (
      !raw.replace ||
      typeof raw.replace !== "object" ||
      Array.isArray(raw.replace) ||
      Object.values(raw.replace).some((v) => typeof v !== "string" || !v)
    ) {
      fail("replace must be an object of paths");
    }
    config.replace = { ...raw.replace };
  }
  if (raw.minify !== undefined) {
    if (
      !raw.minify ||
      typeof raw.minify !== "object" ||
      Array.isArray(raw.minify)
    ) {
      fail("minify must be an object");
    }
    for (const key of Object.keys(raw.minify)) {
      if (key !== "exclude") fail(`unknown key "minify.${key}"`);
    }
    if (raw.minify.exclude !== undefined) {
      config.minify.exclude = stringArray(raw.minify.exclude, "minify.exclude");
    }
  }
  if (!config.entrypoints.length && !config.extraDependencies.length) {
    fail("needs entrypoints or extraDependencies");
  }
  return config;
}

/** read <root>/unbundled-build.config.json (or `file`) */
export function loadConfig(root, file) {
  const configFile = path.resolve(root, file || CONFIG_FILE);
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(configFile, "utf8"));
  } catch (e) {
    fail(`could not read ${configFile}: ${e.message}`);
  }
  return normalizeConfig(raw);
}
