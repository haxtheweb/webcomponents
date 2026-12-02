#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Time every step of a clone's `ubiquity` script, one step at a time.
 *
 * Reads the `ubiquity` script from <repo>/package.json, splits it on `&&`
 * and runs each step in <repo> with bash, the way yarn would (the clone's
 * node_modules/.bin first on PATH), stopping at the first failure. It records
 * how long each step took, and can copy build/es6 aside right after the
 * builder step and right after the JS minify step so later comparisons can
 * look at each stage. Copies are not counted in the step times.
 *
 * This runs the build chain, which rewrites tracked files and writes
 * ./build, so it only runs in a throwaway clone: it refuses to run on the
 * clone it lives in, and needs --throwaway to say the target is one.
 *
 *   node tools/unbundled-build/harness/run-chain.mjs --repo <clone> --throwaway
 *     [--cold]                     delete build/ and node_modules/.cache/hax-ubiquity first
 *     [--snapshot-builder <dir>]   copy build/es6 here after the builder step
 *     [--snapshot-minify <dir>]    copy build/es6 here after the JS minify step
 *     [--out <file.json>]          write the step timings as JSON
 *     [--log <file>]               append every step's output here
 */
import { spawnSync } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ownRepo = path.resolve(here, "../../..");

/** split a package.json script into its `&&` steps */
export function splitSteps(script) {
  return script
    .split("&&")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** a short name for a step, for the timing table */
export function stepName(step) {
  const m = /^yarn run (\S+)/.exec(step);
  if (m) {
    return m[1];
  }
  return step.length > 60 ? `${step.slice(0, 57)}...` : step;
}

/** which step is the builder, and which the JS minify, in this chain */
export function stageOf(step) {
  if (/^(polymer build|hax-unbundled-build build)\b/.test(step)) {
    return "builder";
  }
  if (/^(yarn run terser|hax-unbundled-build minify)\b/.test(step)) {
    return "minify";
  }
  return null;
}

function parseArgs(argv) {
  const opts = { cold: false, throwaway: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--cold") opts.cold = true;
    else if (a === "--throwaway") opts.throwaway = true;
    else if (a === "--repo") opts.repo = path.resolve(argv[(i += 1)]);
    else if (a === "--snapshot-builder")
      opts.snapBuilder = path.resolve(argv[(i += 1)]);
    else if (a === "--snapshot-minify")
      opts.snapMinify = path.resolve(argv[(i += 1)]);
    else if (a === "--out") opts.out = path.resolve(argv[(i += 1)]);
    else if (a === "--log") opts.log = path.resolve(argv[(i += 1)]);
    else throw new Error(`unknown argument ${a}`);
  }
  return opts;
}

function snapshot(repo, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const r = spawnSync("cp", ["-a", path.join(repo, "build/es6"), dest]);
  if (r.status !== 0) {
    throw new Error(`snapshot to ${dest} failed: ${r.stderr}`);
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.repo) throw new Error("--repo <clone> is required");
  if (!opts.throwaway) {
    throw new Error("--throwaway is required: this runs the build chain");
  }
  if (fs.realpathSync(opts.repo) === fs.realpathSync(ownRepo)) {
    throw new Error(
      "refusing to run the build chain in the harness's own clone",
    );
  }
  const pkg = JSON.parse(
    fs.readFileSync(path.join(opts.repo, "package.json"), "utf8"),
  );
  const steps = splitSteps(pkg.scripts.ubiquity);
  if (opts.cold) {
    fs.rmSync(path.join(opts.repo, "build"), { recursive: true, force: true });
    fs.rmSync(path.join(opts.repo, "node_modules/.cache/hax-ubiquity"), {
      recursive: true,
      force: true,
    });
  }
  const env = {
    ...process.env,
    PATH: `${path.join(opts.repo, "node_modules/.bin")}${path.delimiter}${process.env.PATH}`,
  };
  const results = [];
  const started = process.hrtime.bigint();
  let failed = null;
  for (const step of steps) {
    const t0 = process.hrtime.bigint();
    const r = spawnSync("bash", ["-c", step], {
      cwd: opts.repo,
      env,
      encoding: "utf8",
      maxBuffer: 1024 * 1024 * 512,
    });
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    results.push({ name: stepName(step), step, ms, status: r.status });
    if (opts.log) {
      fs.appendFileSync(
        opts.log,
        `\n===== ${step} (${(ms / 1000).toFixed(1)}s, exit ${r.status})\n${r.stdout}${r.stderr}`,
      );
    }
    console.log(
      `${(ms / 1000).toFixed(1).padStart(8)}s  exit ${r.status}  ${stepName(step)}`,
    );
    if (r.status !== 0) {
      failed = step;
      break;
    }
    const stage = stageOf(step);
    if (stage === "builder" && opts.snapBuilder)
      snapshot(opts.repo, opts.snapBuilder);
    if (stage === "minify" && opts.snapMinify)
      snapshot(opts.repo, opts.snapMinify);
  }
  const totalMs = results.reduce((n, r) => n + r.ms, 0);
  const wallMs = Number(process.hrtime.bigint() - started) / 1e6;
  const report = {
    repo: opts.repo,
    cold: opts.cold,
    node: process.version,
    when: new Date().toISOString(),
    steps: results,
    totalMs,
    wallMs,
    failed,
  };
  if (opts.out) fs.writeFileSync(opts.out, JSON.stringify(report, null, 2));
  console.log(`${(totalMs / 1000).toFixed(1).padStart(8)}s  total of steps`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
