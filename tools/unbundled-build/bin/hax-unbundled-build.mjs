#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * hax-unbundled-build build [--root <dir>] [--config <file>] [--out <dir>]
 *   Write the unbundled build (see SPEC.md) to the config's outDir, or to
 *   --out (a new or empty folder anywhere).
 *
 * hax-unbundled-build minify <dir> [--root <dir>] [--config <file>]
 *   Minify every .js/.mjs file under <dir> in place, one file at a time.
 */
import console from "node:console";
import path from "node:path";
import process from "node:process";
import { build } from "../src/build.mjs";
import { loadConfig } from "../src/config.mjs";

const USAGE = `usage:
  hax-unbundled-build build [--root <dir>] [--config <file>] [--out <dir>]
  hax-unbundled-build minify <dir> [--root <dir>] [--config <file>] [--no-cache]`;

function parseArgs(argv) {
  const opts = {
    command: argv[0],
    positional: [],
    root: process.cwd(),
    cache: true,
  };
  for (let i = 1; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--root") opts.root = path.resolve(argv[(i += 1)]);
    else if (a === "--config") opts.config = argv[(i += 1)];
    else if (a === "--no-cache") opts.cache = false;
    else if (a === "--out") opts.out = path.resolve(argv[(i += 1)]);
    else if (a.startsWith("--")) throw new Error(`unknown option ${a}`);
    else opts.positional.push(a);
  }
  return opts;
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    return 2;
  }
  const config = loadConfig(opts.root, opts.config);
  if (opts.command === "build") {
    const r = await build({ root: opts.root, config, out: opts.out });
    for (const w of r.warnings) console.warn(`warning: ${w}`);
    console.log(
      `hax-unbundled-build: ${r.files} files (${r.written} rewritten, ${r.copied} copied) -> ${path.relative(opts.root, r.outDir)} in ${((r.planMs + r.writeMs) / 1000).toFixed(1)}s (plan ${(r.planMs / 1000).toFixed(1)}s, write ${(r.writeMs / 1000).toFixed(1)}s)`,
    );
    return 0;
  }
  if (opts.command === "minify") {
    if (opts.positional.length !== 1) {
      console.error(USAGE);
      return 2;
    }
    const { minifyDir } = await import("../src/minify.mjs");
    const r = await minifyDir({
      root: opts.root,
      dir: path.resolve(opts.root, opts.positional[0]),
      config,
      cache: opts.cache && process.env.HAX_BUILD_CACHE !== "0",
    });
    for (const f of r.failures) console.error(`failed: ${f}`);
    console.log(r.summary);
    return r.failures.length ? 1 : 0;
  }
  console.error(USAGE);
  return 2;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (e) => {
    console.error(e && e.stack ? e.stack : e);
    process.exitCode = 1;
  },
);
