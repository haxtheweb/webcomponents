#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Parse every .js and .mjs file under a folder (acorn, as a module and
 * then as a script) and list the ones that parse as neither. Part of the
 * minify gate: every file the build ships must still parse.
 *
 *   node tools/unbundled-build/harness/parse-all.mjs <dir> [--exclude <relative path>]...
 */
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import { walk } from "./compare.mjs";

export function parseAll(dir, excludes = []) {
  const failures = [];
  let files = 0;
  for (const [rel, type] of walk(dir)) {
    if (type !== "file" || !/\.m?js$/.test(rel)) continue;
    if (excludes.some((ex) => rel === ex || rel.startsWith(`${ex}/`))) continue;
    files += 1;
    const src = fs.readFileSync(path.join(dir, rel), "utf8");
    const opts = { ecmaVersion: "latest", allowHashBang: true };
    try {
      acorn.parse(src, { ...opts, sourceType: "module" });
    } catch (e) {
      try {
        acorn.parse(src, { ...opts, sourceType: "script" });
      } catch (e2) {
        failures.push(`${rel}: ${e.message}`);
      }
    }
  }
  return { files, failures };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const excludes = [];
  let dir = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--exclude") excludes.push(argv[(i += 1)]);
    else dir = path.resolve(argv[i]);
  }
  const r = parseAll(dir, excludes);
  console.log(`parse-all: ${r.files} files, ${r.failures.length} do not parse`);
  r.failures.forEach((f) => console.log(`  ${f}`));
  process.exit(r.failures.length ? 1 : 0);
}
