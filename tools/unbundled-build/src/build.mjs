/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * `hax-unbundled-build build`: write every file the site needs to the output
 * folder at the same relative path, with only import specifiers changed.
 * Nothing is merged, renamed or hashed. What it does is SPEC.md:
 *
 * - files: the import graph from the entrypoints, plus every
 *   extraDependencies match; imports are followed from every file, glob
 *   matches included;
 * - .js: each specifier that resolves is replaced by the relative path to
 *   the file it resolves to; the rest of the file is byte for byte the source;
 * - .mjs: copied as is (its imports are still followed);
 * - .html: specifiers in inline module scripts are replaced the same way;
 *   for entrypoints, <script src> and stylesheet links are followed;
 * - everything else: copied.
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { createResolver, resolveSpecifier } from "./resolve.mjs";
import {
  findSpecifiers,
  htmlReferences,
  inlineModuleScripts,
  ready,
  splice,
} from "./specifiers.mjs";

/** run `fn` over `items`, `limit` at a time */
export async function pool(items, limit, fn) {
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next;
      next += 1;
      await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
}

/** the files the extraDependencies globs match, as absolute paths */
export function globFiles(root, patterns) {
  const include = patterns.filter((p) => !p.startsWith("!"));
  const exclude = patterns
    .filter((p) => p.startsWith("!"))
    .map((p) => p.slice(1));
  if (!include.length) {
    return [];
  }
  const out = [];
  for (const rel of fs.globSync(include, { cwd: root, exclude })) {
    const abs = path.join(root, rel);
    let st;
    try {
      st = fs.statSync(abs);
    } catch (e) {
      continue;
    }
    if (st.isFile()) out.push(abs);
  }
  return out;
}

export function kindOf(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".js") return "js";
  if (ext === ".mjs") return "mjs";
  if (ext === ".html") return "html";
  return "copy";
}

function inside(root, file) {
  const rel = path.relative(root, file);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * Work out the whole build without writing anything.
 * Returns { files: Map<abs, { rel, kind, text?, source? }>, warnings: string[] }.
 * `text` is set for files whose output differs from their source, `source`
 * for files whose content comes from another file (config.replace).
 */
export async function plan({ root, config, resolver }) {
  await ready;
  root = path.resolve(root);
  resolver = resolver || createResolver();
  const files = new Map();
  const warnings = [];
  const queue = [];
  const entrySet = new Set();
  const add = (abs, from) => {
    if (files.has(abs)) return;
    if (!inside(root, abs)) {
      warnings.push(
        `outside the project, not copied: ${abs}${from ? ` (from ${path.relative(root, from)})` : ""}`,
      );
      return;
    }
    files.set(abs, {
      rel: path.relative(root, abs).split(path.sep).join("/"),
      kind: kindOf(abs),
    });
    queue.push(abs);
  };
  for (const entry of config.entrypoints) {
    const abs = path.resolve(root, entry);
    if (!resolver.isFile(abs)) {
      throw new Error(`entrypoint not found: ${entry}`);
    }
    entrySet.add(abs);
    add(abs);
  }
  for (const abs of globFiles(root, config.extraDependencies)) {
    add(abs);
  }

  /** resolve the specifiers of one module's text; returns edits */
  const visitModule = (text, importer, offset, rewrite) => {
    let specs;
    try {
      specs = findSpecifiers(text);
    } catch (e) {
      warnings.push(
        `could not read imports, copied as is: ${path.relative(root, importer)} (${e.message})`,
      );
      return null;
    }
    const edits = [];
    for (const s of specs) {
      const r = resolveSpecifier(resolver, s.value, importer);
      if (r.unresolvedBare) {
        warnings.push(
          `Could not resolve module specifier "${s.value}" in file "${path.relative(root, importer)}".`,
        );
      }
      if (r.file) add(r.file, importer);
      if (rewrite && r.specifier !== s.value) {
        edits.push({
          start: s.start + offset,
          end: s.end + offset,
          text: r.specifier,
        });
      }
    }
    return edits;
  };

  // shipped under one name with another file's content (config.replace)
  const replaced = new Map();
  for (const [to, from] of Object.entries(config.replace || {})) {
    const source = path.resolve(root, from);
    if (!resolver.isFile(source)) {
      throw new Error(`replace: file not found: ${from}`);
    }
    replaced.set(path.resolve(root, to), source);
  }

  for (let q = 0; q < queue.length; q += 1) {
    const abs = queue[q];
    const info = files.get(abs);
    if (replaced.has(abs)) info.source = replaced.get(abs);
    if (info.kind === "copy") continue;
    const text = fs.readFileSync(info.source || abs, "utf8");
    if (info.kind === "js" || info.kind === "mjs") {
      const edits = visitModule(text, abs, 0, info.kind === "js");
      if (edits && edits.length) info.text = splice(text, edits);
    } else {
      const edits = [];
      for (const script of inlineModuleScripts(text)) {
        const e = visitModule(
          text.slice(script.start, script.end),
          abs,
          script.start,
          true,
        );
        if (e) edits.push(...e);
      }
      if (edits.length) info.text = splice(text, edits);
      if (entrySet.has(abs)) {
        for (const ref of htmlReferences(text)) {
          if (URL.canParse(ref) || ref.startsWith("/")) continue;
          const target = path.resolve(path.dirname(abs), ref.split(/[?#]/)[0]);
          if (resolver.isFile(target)) add(target, abs);
          else if (inside(root, target))
            warnings.push(
              `not found: ${ref} (from ${path.relative(root, abs)})`,
            );
        }
      }
    }
  }
  return { files, warnings };
}

/**
 * Plan and write the build. The config's outDir is emptied first (later
 * steps of the release chain change files in it in place). `out` writes to
 * another folder instead, which must be new or empty.
 */
export async function build({ root, config, out, concurrency = 64 }) {
  root = path.resolve(root);
  let outDir;
  if (out) {
    // an explicit folder anywhere (the parity harness): never emptied, so
    // it has to be new or empty
    outDir = path.resolve(out);
    if (fs.existsSync(outDir) && fs.readdirSync(outDir).length) {
      throw new Error(`--out ${outDir} exists and is not empty`);
    }
  } else {
    outDir = path.resolve(root, config.outDir);
    if (!inside(root, outDir)) {
      throw new Error(`outDir must be inside the project: ${config.outDir}`);
    }
  }
  const started = process.hrtime.bigint();
  // A previous build can hold tens of thousands of files (later steps add
  // locales and vendor copies), and deleting them is the slowest part of a
  // warm run. Move it aside and delete it while the new build is planned and
  // written; the move is instant, the delete overlaps, and it is finished
  // before this returns, so nothing stale is left for later steps.
  let removing = Promise.resolve();
  if (!out && fs.existsSync(outDir)) {
    const aside = `${outDir}.removing-${process.pid}-${Date.now()}`;
    fs.renameSync(outDir, aside);
    removing = fsp.rm(aside, { recursive: true, force: true });
  }
  let planned;
  let done;
  let files;
  let warnings;
  let written = 0;
  let copied = 0;
  try {
    ({ files, warnings } = await plan({ root, config }));
    planned = process.hrtime.bigint();
    const list = [...files.values()];
    const dirs = new Set(
      list.map((f) => path.dirname(path.join(outDir, f.rel))),
    );
    for (const dir of [...dirs].sort()) {
      fs.mkdirSync(dir, { recursive: true });
    }
    await pool([...files.entries()], concurrency, async ([abs, f]) => {
      const dest = path.join(outDir, f.rel);
      if (f.text !== undefined) {
        await fsp.writeFile(dest, f.text);
        written += 1;
      } else {
        await fsp.copyFile(f.source || abs, dest);
        copied += 1;
      }
    });
    done = process.hrtime.bigint();
  } finally {
    await removing;
  }
  const finished = process.hrtime.bigint();
  return {
    outDir,
    files: files.size,
    written,
    copied,
    warnings,
    planMs: Number(planned - started) / 1e6,
    writeMs: Number(done - planned) / 1e6,
    totalMs: Number(finished - started) / 1e6,
  };
}
