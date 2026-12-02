/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * `hax-unbundled-build minify <dir>`: minify every .js and .mjs file under a
 * folder in place, one file at a time, with esbuild. It replaced the terser
 * step (scripts/terser-build.mjs) at the same point in the release chain and
 * keeps what that step guaranteed:
 *
 * - each file is minified on its own, so nothing is merged or renamed and
 *   import specifiers are written back exactly as they were;
 * - local function and class names are shortened like any other name
 *   (terser's keep_fnames is not carried over: esbuild's keepNames puts each
 *   name back with a helper call at runtime, which cost about 3% gzipped
 *   size and 7% JS heap on the demo site, haxtheweb/issues#994);
 * - a classic script is minified as a script, so its top-level names, which
 *   are globals, are kept. A file is a module when it has an import or export
 *   statement or uses import.meta; .mjs is always a module;
 * - paths in `exclude` (vendor code that ships minified) and dot files and
 *   folders are left alone;
 * - all cores are used (esbuild's service is multi-threaded);
 * - a result is stored under a key made of the tool and esbuild versions,
 *   the options and the file's bytes, in
 *   node_modules/.cache/hax-ubiquity/unbundled-minify, so a warm run only
 *   minifies what changed. The store is safe to delete.
 *
 * Output is aimed at the browser floor in `target`; esbuild only lowers
 * syntax the floor lacks.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";
import { transform } from "esbuild";
import { init, parse } from "es-module-lexer";
import { pool } from "./build.mjs";

const require = createRequire(import.meta.url);
const TOOL_VERSION = require("../package.json").version;
const ESBUILD_VERSION = require("esbuild/package.json").version;

export const CACHE_DIR = "node_modules/.cache/hax-ubiquity/unbundled-minify";

/** the esbuild options every file gets; `format` is added per file */
export function baseOptions(target) {
  return {
    loader: "js",
    target,
    minify: true,
    charset: "utf8",
    legalComments: "inline",
    logLevel: "silent",
  };
}

/**
 * Is this source an ES module? True when it has an import or export
 * statement or uses import.meta (the words alone, in a string or comment,
 * do not count). A file the lexer cannot read is treated as a script, which
 * keeps its top-level names and is safe either way.
 */
export function isModuleSource(source, file) {
  if (file && file.endsWith(".mjs")) {
    return true;
  }
  try {
    return parse(source)[3] === true;
  } catch (e) {
    return false;
  }
}

/** the options for one file */
export function optionsFor(source, file, target) {
  const options = baseOptions(target);
  if (isModuleSource(source, file)) {
    options.format = "esm";
  }
  return options;
}

/** every .js and .mjs file under dir, skipping dot entries and excludes */
export function listJs(dir, excludes, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (excludes.some((ex) => full === ex || full.startsWith(ex + path.sep))) {
      continue;
    }
    if (entry.isDirectory()) {
      listJs(full, excludes, out);
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".js") || entry.name.endsWith(".mjs"))
    ) {
      out.push(full);
    }
  }
  return out;
}

/** minify one source; null when there is nothing left to write */
export async function minifySource(source, file, target) {
  const r = await transform(source, optionsFor(source, file, target));
  // an empty result (a file of comments) leaves the file as it was, as the
  // terser step did
  return r.code ? r.code : null;
}

/**
 * Minify a folder in place. Returns { files, minified, cached, failures,
 * ms, summary }.
 */
export async function minifyDir({
  root,
  dir,
  config,
  cache = true,
  concurrency = Math.max(4, os.availableParallelism() * 2),
}) {
  await init;
  const started = process.hrtime.bigint();
  const target = config.target;
  const excludes = config.minify.exclude.map((ex) => path.resolve(dir, ex));
  const cacheDir = path.resolve(root, CACHE_DIR);
  if (cache) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  const salt = JSON.stringify([
    TOOL_VERSION,
    ESBUILD_VERSION,
    baseOptions(target),
    "format-per-file",
  ]);
  const files = listJs(dir, excludes);
  let cached = 0;
  let minified = 0;
  // files with the same bytes share a key; each write gets its own temp name
  let writes = 0;
  const failures = [];
  await pool(files, concurrency, async (file) => {
    const bytes = await fsp.readFile(file);
    let cachePath = null;
    if (cache) {
      const key = createHash("sha256").update(salt).update(bytes).digest("hex");
      cachePath = path.join(cacheDir, key);
      let stored = null;
      try {
        stored = await fsp.readFile(cachePath);
      } catch (e) {
        stored = null;
      }
      if (stored) {
        if (!stored.equals(bytes)) {
          await fsp.writeFile(file, stored);
        }
        cached += 1;
        return;
      }
    }
    const source = bytes.toString("utf8");
    let code;
    try {
      code = await minifySource(source, file, target);
    } catch (e) {
      const first = e && e.errors && e.errors[0];
      const where =
        first && first.location
          ? `:${first.location.line}:${first.location.column}`
          : "";
      failures.push(
        `${path.relative(root, file)}${where}: ${first ? first.text : e.message}`,
      );
      return;
    }
    if (code !== null) {
      await fsp.writeFile(file, code);
    }
    minified += 1;
    if (cachePath) {
      writes += 1;
      const tmp = `${cachePath}.${process.pid}.${writes}`;
      await fsp.writeFile(tmp, code === null ? bytes : code);
      await fsp.rename(tmp, cachePath);
    }
  });
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  return {
    files: files.length,
    minified,
    cached,
    failures,
    ms,
    summary: `hax-unbundled-build minify: ${files.length} files, ${minified} minified, ${cached} from cache, ${failures.length} failed, ${(ms / 1000).toFixed(1)}s`,
  };
}
