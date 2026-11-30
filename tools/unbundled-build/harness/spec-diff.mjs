#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Diff a build output folder against the source tree it was built from, to
 * write down what the builder does to each file. Used to derive the
 * behavior spec of the old builder; not part of the tool.
 *
 * Every JS file in the output is put in one class:
 *   identical    byte-identical to its source
 *   splice       the source with only its import specifiers replaced by the
 *                output's, byte for byte
 *   reformat     not a pure splice, but the spliced source and the output
 *                print the same (formatting and comments only)
 *   semantic     anything else (listed with the first differing line)
 *   nosource     no source file at that path
 * Non-JS files are listed as identical, changed or nosource.
 *
 *   node tools/unbundled-build/harness/spec-diff.mjs <sourceRoot> <outDir> [--out report.json]
 */
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { init, parse } from "es-module-lexer";
import {
  astEquivalent,
  firstDiff,
  importSpecifiers,
  isJs,
  normalizedPrint,
  walk,
} from "./compare.mjs";

/** replace the specifiers of `source` with `texts`, in order */
export function spliceSpecifiers(source, texts) {
  const [imports] = parse(source);
  const spots = imports.filter((imp) => imp.d !== -2);
  if (spots.length !== texts.length) {
    return null;
  }
  let out = "";
  let last = 0;
  spots.forEach((imp, i) => {
    out += source.slice(last, imp.s) + texts[i];
    last = imp.e;
  });
  return out + source.slice(last);
}

async function main() {
  const argv = process.argv.slice(2);
  let outFile = null;
  const dirs = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--out") outFile = argv[(i += 1)];
    else dirs.push(path.resolve(argv[i]));
  }
  const [srcRoot, outDir] = dirs;
  await init;
  const entries = walk(outDir);
  const report = {
    js: { identical: [], splice: [], reformat: [], semantic: [], nosource: [] },
    other: { identical: [], changed: [], nosource: [] },
    specifierPairs: {},
    importMeta: { source: 0, output: 0, files: [] },
    // reformat files whose prints differ only by printer parens/braces
    reformatAstOnly: [],
  };
  const pair = (from, to) => {
    const key = `${from} => ${to}`;
    report.specifierPairs[key] = (report.specifierPairs[key] || 0) + 1;
  };
  for (const [rel, type] of entries) {
    if (type !== "file") continue;
    const src = path.join(srcRoot, rel);
    const out = path.join(outDir, rel);
    let srcBuf;
    try {
      srcBuf = fs.readFileSync(src);
    } catch (e) {
      (isJs(rel) ? report.js : report.other).nosource.push(rel);
      continue;
    }
    const outBuf = fs.readFileSync(out);
    if (!isJs(rel)) {
      (srcBuf.equals(outBuf)
        ? report.other.identical
        : report.other.changed
      ).push(rel);
      continue;
    }
    const s = srcBuf.toString("utf8");
    const o = outBuf.toString("utf8");
    if (/\bimport\.meta\b/.test(s)) report.importMeta.source += 1;
    if (/\bimport\.meta\b/.test(o)) {
      report.importMeta.output += 1;
      report.importMeta.files.push(rel);
    }
    if (srcBuf.equals(outBuf)) {
      report.js.identical.push(rel);
      continue;
    }
    const si = importSpecifiers(s);
    const oi = importSpecifiers(o);
    if (
      !si.error &&
      !oi.error &&
      si.specifiers.length === oi.specifiers.length
    ) {
      si.specifiers.forEach((sp, i) => {
        if (sp.text !== oi.specifiers[i].text)
          pair(sp.text, oi.specifiers[i].text);
      });
      const spliced = spliceSpecifiers(
        s,
        oi.specifiers.map((sp) => sp.text),
      );
      if (spliced === o) {
        report.js.splice.push(rel);
        continue;
      }
      if (spliced !== null) {
        const a = await normalizedPrint(spliced);
        const b = await normalizedPrint(o);
        if (!a.error && !b.error && a.code === b.code) {
          report.js.reformat.push(rel);
          continue;
        }
        const eq = astEquivalent(spliced, o);
        if (!eq.error && eq.same) {
          report.js.reformat.push(rel);
          report.reformatAstOnly.push(rel);
          continue;
        }
        if (!a.error && !b.error) {
          const d = firstDiff(a.code, b.code);
          report.js.semantic.push({
            rel,
            offset: d.offset,
            source: d.expected,
            output: d.actual,
          });
          continue;
        }
      }
    }
    report.js.semantic.push({
      rel,
      note:
        si.error ||
        oi.error ||
        `specifier count ${si.specifiers ? si.specifiers.length : "?"} vs ${oi.specifiers ? oi.specifiers.length : "?"}`,
    });
  }
  const counts = {};
  for (const k of Object.keys(report.js))
    counts[`js.${k}`] = report.js[k].length;
  for (const k of Object.keys(report.other))
    counts[`other.${k}`] = report.other[k].length;
  report.counts = counts;
  if (outFile) fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(counts, null, 2));
  console.log(
    `import.meta: ${report.importMeta.source} source files, ${report.importMeta.output} output files`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
