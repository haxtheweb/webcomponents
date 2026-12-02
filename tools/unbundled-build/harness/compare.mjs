#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Compare two build output folders file by file.
 *
 * - File set: every relative path, and whether it is a file, folder or
 *   link, must match exactly.
 * - Non-JS files: compared by SHA-256, so they must be byte-identical,
 *   except HTML, which must work the same (htmlEquivalent: same tags,
 *   attributes and text, same programs in its scripts, same specifiers).
 * - JS files (.js, .mjs): in `build` mode both sides are parsed and printed
 *   again by esbuild with no minify and no comments, and the two prints must
 *   be equal (formatting may differ, the program may not). In `minify` mode
 *   two minifiers cannot be compared statement by statement, so each side
 *   only has to parse.
 * - Import specifiers: the exact source text of every static import,
 *   re-export and literal dynamic import, in order, must be equal. In
 *   `minify` mode (two different minifiers) literal dynamic imports are
 *   compared as a multiset and non-literal ones by count; see
 *   sameSpecifiersMinified. `--strict-specifiers` (a minified file against
 *   its own input) requires every literal specifier in order; see
 *   sameLiteralSpecifiers.
 * - `--byte-identical <prefix>` (repeatable): files under this relative
 *   prefix must be byte-identical, JS included (the minify excludes).
 *
 *   node tools/unbundled-build/harness/compare.mjs <expected> <actual>
 *     [--mode build|minify] [--byte-identical <prefix>]... [--out report.json]
 *     [--max-examples <n>]
 *
 * Exit 0 when nothing differs, 1 when something does.
 */
import { createHash } from "node:crypto";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import { transform } from "esbuild";
import { init, parse } from "es-module-lexer";

export const JS_EXTENSIONS = [".js", ".mjs"];

export function isJs(rel) {
  return JS_EXTENSIONS.includes(path.extname(rel));
}

/** every entry under dir as relative path -> "file" | "dir" | "link" */
export function walk(dir) {
  const out = new Map();
  const stack = [""];
  while (stack.length) {
    const rel = stack.pop();
    for (const entry of fs.readdirSync(path.join(dir, rel), {
      withFileTypes: true,
    })) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) {
        out.set(childRel, "link");
      } else if (entry.isDirectory()) {
        out.set(childRel, "dir");
        stack.push(childRel);
      } else {
        out.set(childRel, "file");
      }
    }
  }
  return out;
}

export function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

/**
 * The exact source text of each import specifier in a module, in order:
 * static imports and re-exports (`kind: "static"`) and dynamic imports
 * whose argument is a string literal (`kind: "dynamic"`, text without the
 * quotes, `quote` holds which quote). A dynamic import of anything else,
 * template literals included, is `kind: "dynamic-expr"` with its text.
 * Returns { specifiers } or { error } when the lexer cannot read the file.
 */
export function importSpecifiers(source) {
  let imports;
  try {
    [imports] = parse(source);
  } catch (e) {
    return { error: e && e.message ? e.message : String(e) };
  }
  const specifiers = [];
  for (const imp of imports) {
    if (imp.d === -2) {
      // import.meta
      continue;
    }
    if (imp.d === -1) {
      specifiers.push({ kind: "static", text: source.slice(imp.s, imp.e) });
    } else if (imp.n !== undefined) {
      // a string literal argument: the lexer's range includes the quotes.
      // The text between them is the specifier; which quote is formatting.
      const raw = source.slice(imp.s, imp.e);
      specifiers.push({
        kind: "dynamic",
        text: raw.slice(1, -1),
        quote: raw[0],
      });
    } else {
      specifiers.push({
        kind: "dynamic-expr",
        text: source.slice(imp.s, imp.e),
      });
    }
  }
  return { specifiers };
}

const LOCATION_KEYS = new Set(["start", "end", "loc", "range"]);
const LOOP_BODIES = {
  IfStatement: ["consequent", "alternate"],
  ForStatement: ["body"],
  ForInStatement: ["body"],
  ForOfStatement: ["body"],
  WhileStatement: ["body"],
  DoWhileStatement: ["body"],
  LabeledStatement: ["body"],
  WithStatement: ["body"],
};
const DECLARATIONS = new Set([
  "VariableDeclaration",
  "FunctionDeclaration",
  "ClassDeclaration",
]);

/** the operands of a chain of one logical operator, left to right */
function flattenLogical(node, operator, out) {
  if (node.type === "LogicalExpression" && node.operator === operator) {
    flattenLogical(node.left, operator, out);
    flattenLogical(node.right, operator, out);
  } else {
    out.push(node);
  }
  return out;
}

/**
 * A canonical form of an acorn AST: positions and raw spellings dropped
 * (template text keeps its raw, it is observable), chains of one logical
 * operator flattened (a && (b && c) is (a && b) && c), and a block holding
 * a single non-declaration statement as an if/loop body replaced by that
 * statement. These are the only differences printers introduce.
 */
export function canonicalAst(node) {
  if (Array.isArray(node)) {
    return node.map(canonicalAst);
  }
  if (!node || typeof node !== "object") {
    return node;
  }
  if (node.type === "LogicalExpression") {
    return {
      type: "LogicalChain",
      operator: node.operator,
      operands: flattenLogical(node, node.operator, []).map(canonicalAst),
    };
  }
  const out = {};
  const unwrap = LOOP_BODIES[node.type] || [];
  for (const key of Object.keys(node).sort()) {
    if (LOCATION_KEYS.has(key)) continue;
    if (key === "raw" && node.type === "Literal") continue;
    let value = node[key];
    if (
      unwrap.includes(key) &&
      value &&
      value.type === "BlockStatement" &&
      value.body.length === 1 &&
      !DECLARATIONS.has(value.body[0].type)
    ) {
      value = value.body[0];
    }
    out[key] = canonicalAst(value);
  }
  return out;
}

function parseAst(source) {
  const base = { ecmaVersion: "latest", allowHashBang: true };
  try {
    return acorn.parse(source, { ...base, sourceType: "module" });
  } catch (e) {
    return acorn.parse(source, { ...base, sourceType: "script" });
  }
}

/**
 * Do two sources hold the same program? { same } or { error } when acorn
 * cannot parse one of them.
 */
export function astEquivalent(a, b) {
  let ta;
  let tb;
  try {
    ta = JSON.stringify(canonicalAst(parseAst(a)));
  } catch (e) {
    return { error: `expected: ${e.message}` };
  }
  try {
    tb = JSON.stringify(canonicalAst(parseAst(b)));
  } catch (e) {
    return { error: `actual: ${e.message}` };
  }
  return { same: ta === tb, ta, tb };
}

/**
 * esbuild's print of a file with layout taken out: whitespace minified, no
 * comments, but no syntax or identifier minification, so the program is the
 * source's. (esbuild's normal print keeps each literal's single- or
 * multi-line layout, so it is not enough on its own.) { code } or { error }
 */
export async function normalizedPrint(source) {
  try {
    const r = await transform(source, {
      loader: "js",
      target: "esnext",
      minifyWhitespace: true,
      legalComments: "none",
      charset: "utf8",
      logLevel: "silent",
    });
    return { code: r.code };
  } catch (e) {
    const msg =
      e && e.errors && e.errors[0] ? e.errors[0].text : String(e && e.message);
    return { error: msg };
  }
}

const HTML_TAG = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const HTML_ATTR =
  /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const HTML_RAW =
  /<(script|style)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/\1\b[^>]*>/gi;

/** the document with every <!-- ... --> comment taken out */
function withoutComments(html) {
  let out = "";
  let at = 0;
  for (;;) {
    const open = html.indexOf("<!--", at);
    if (open === -1) {
      return out + html.slice(at);
    }
    out += html.slice(at, open);
    const close = html.indexOf("-->", open + 4);
    if (close === -1) {
      // an unclosed comment runs to the end of the document
      return out;
    }
    at = close + 3;
  }
}

/**
 * An HTML document as what a browser acts on: its tags with attributes
 * (sorted; `x` and `x=""` are the same), its text with whitespace
 * collapsed, and the contents of its <script> and <style> blocks.
 */
export function htmlShape(html) {
  const blocks = [];
  const withoutRaw = withoutComments(html)
    .replace(/<!doctype[^>]*>/gi, "")
    .replace(HTML_RAW, (all, tag, attrs, body) => {
      blocks.push({ tag: tag.toLowerCase(), attrs, body });
      return `<${tag}${attrs}></${tag}>`;
    });
  const tokens = [];
  let last = 0;
  HTML_TAG.lastIndex = 0;
  let m;
  while ((m = HTML_TAG.exec(withoutRaw))) {
    const text = withoutRaw.slice(last, m.index).replace(/\s+/g, " ").trim();
    if (text) tokens.push(`text:${text}`);
    const attrs = [];
    HTML_ATTR.lastIndex = 0;
    let a;
    while ((a = HTML_ATTR.exec(m[3]))) {
      let value = "";
      if (a[2] !== undefined) value = a[2];
      else if (a[3] !== undefined) value = a[3];
      else if (a[4] !== undefined) value = a[4];
      attrs.push(`${a[1].toLowerCase()}=${value}`);
    }
    attrs.sort();
    tokens.push(`${m[1]}${m[2].toLowerCase()}[${attrs.join(" ")}]`);
    last = m.index + m[0].length;
  }
  const tail = withoutRaw.slice(last).replace(/\s+/g, " ").trim();
  if (tail) tokens.push(`text:${tail}`);
  return { tokens, blocks };
}

/**
 * Does an HTML file work the same? Same tags, attributes and text, the same
 * program in each script, the same import specifiers (exact strings) in
 * module scripts, the same style text. { same, reason }
 */
export function htmlEquivalent(a, b) {
  const sa = htmlShape(a);
  const sb = htmlShape(b);
  if (sa.tokens.join("\n") !== sb.tokens.join("\n")) {
    return { same: false, reason: "markup differs" };
  }
  if (sa.blocks.length !== sb.blocks.length) {
    return { same: false, reason: "script/style count differs" };
  }
  for (let i = 0; i < sa.blocks.length; i += 1) {
    const x = sa.blocks[i];
    const y = sb.blocks[i];
    if (x.tag === "style") {
      if (
        x.body.replace(/\s+/g, " ").trim() !==
        y.body.replace(/\s+/g, " ").trim()
      ) {
        return { same: false, reason: `style ${i} differs` };
      }
      continue;
    }
    const ix = importSpecifiers(x.body);
    const iy = importSpecifiers(y.body);
    if (
      !ix.error &&
      !iy.error &&
      !sameSpecifiers(ix.specifiers, iy.specifiers)
    ) {
      return { same: false, reason: `script ${i} import specifiers differ` };
    }
    if (x.body.trim() === y.body.trim()) continue;
    const eq = astEquivalent(x.body, y.body);
    if (eq.error || !eq.same) {
      return { same: false, reason: `script ${i} program differs` };
    }
  }
  return { same: true };
}

function sameSpecifiers(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].kind !== b[i].kind || a[i].text !== b[i].text) {
      return false;
    }
  }
  return true;
}

/**
 * A minified file against its own input: every literal specifier (static
 * and dynamic) equal and in order, and the same number of non-literal
 * dynamic imports (their argument is code whose local names minify).
 */
export function sameLiteralSpecifiers(a, b) {
  const literal = (list) =>
    list
      .filter((s) => s.kind !== "dynamic-expr")
      .map((s) => `${s.kind}:${s.text}`);
  const count = (list) => list.filter((s) => s.kind === "dynamic-expr").length;
  return (
    literal(a).join("\0") === literal(b).join("\0") && count(a) === count(b)
  );
}

/**
 * The same imports after two different minifiers: static specifiers equal
 * in order (they decide evaluation order), literal dynamic specifiers equal
 * as a multiset (a minifier may move the function that holds one), and the
 * same number of non-literal dynamic imports (their argument is code, which
 * two minifiers name differently).
 */
export function sameSpecifiersMinified(a, b) {
  const pick = (list, kind) =>
    list.filter((s) => s.kind === kind).map((s) => s.text);
  const staticA = pick(a, "static");
  const staticB = pick(b, "static");
  if (staticA.join("\0") !== staticB.join("\0")) return false;
  const dynA = pick(a, "dynamic").sort();
  const dynB = pick(b, "dynamic").sort();
  if (dynA.join("\0") !== dynB.join("\0")) return false;
  return pick(a, "dynamic-expr").length === pick(b, "dynamic-expr").length;
}

/** where two texts first differ, with some context, for a readable example */
export function firstDiff(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a.charCodeAt(i) === b.charCodeAt(i)) {
    i += 1;
  }
  if (i === a.length && i === b.length) {
    return null;
  }
  const from = Math.max(0, i - 60);
  return {
    offset: i,
    expected: a.slice(from, i + 140),
    actual: b.slice(from, i + 140),
  };
}

async function pool(items, limit, fn) {
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next;
      next += 1;
      await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: limit }, run));
}

/**
 * Compare two folders. Returns a report object; `report.ok` is true when
 * nothing differs.
 */
export async function compareDirs(expectedDir, actualDir, options = {}) {
  await init;
  const mode = options.mode || "build";
  const byteIdentical = options.byteIdentical || [];
  const maxExamples = options.maxExamples || 25;
  const a = walk(expectedDir);
  const b = walk(actualDir);
  const report = {
    mode,
    expected: expectedDir,
    actual: actualDir,
    counts: {
      expectedEntries: a.size,
      actualEntries: b.size,
      files: 0,
      jsFiles: 0,
    },
    onlyExpected: [],
    onlyActual: [],
    typeMismatch: [],
    nonJsDiffer: [],
    byteIdenticalDiffer: [],
    jsDiffer: [],
    specifierDiffer: [],
    parseErrors: [],
    lexErrors: [],
    // same program, different print (printer parens/braces); informational
    astOnly: [],
    // HTML that is not byte-identical but works the same; informational
    htmlEquivalent: [],
    // differences declared expected with --expect-only-actual; informational
    expectedOnlyActual: [],
    // files declared no longer produced with --expect-only-expected
    expectedOnlyExpected: [],
  };
  const expectedMissing = options.expectOnlyExpected || [];
  for (const [rel, type] of a) {
    if (!b.has(rel)) {
      if (expectedMissing.some((p) => rel === p || p.startsWith(`${rel}/`))) {
        report.expectedOnlyExpected.push(rel);
      } else {
        report.onlyExpected.push(rel);
      }
    } else if (b.get(rel) !== type)
      report.typeMismatch.push({ rel, expected: type, actual: b.get(rel) });
  }
  const expectedExtra = options.expectOnlyActual || [];
  for (const rel of b.keys()) {
    if (a.has(rel)) continue;
    if (expectedExtra.some((p) => rel === p || p.startsWith(`${rel}/`))) {
      report.expectedOnlyActual.push(rel);
    } else {
      report.onlyActual.push(rel);
    }
  }
  const common = [...a.keys()].filter(
    (rel) => a.get(rel) === "file" && b.get(rel) === "file",
  );
  report.counts.files = common.length;
  await pool(common, 16, async (rel) => {
    const ea = fs.readFileSync(path.join(expectedDir, rel));
    const eb = fs.readFileSync(path.join(actualDir, rel));
    const mustBeIdentical = byteIdentical.some(
      (p) => rel === p || rel.startsWith(p.endsWith("/") ? p : `${p}/`),
    );
    if (mustBeIdentical) {
      if (!ea.equals(eb)) report.byteIdenticalDiffer.push(rel);
      return;
    }
    if (!isJs(rel)) {
      if (ea.equals(eb)) return;
      if (path.extname(rel) === ".html") {
        // decision on haxtheweb/issues#994: HTML has to work the same, not
        // be byte-identical (the old build re-serialized it)
        const eq = htmlEquivalent(ea.toString("utf8"), eb.toString("utf8"));
        if (eq.same) report.htmlEquivalent.push(rel);
        else report.nonJsDiffer.push({ rel, reason: eq.reason });
        return;
      }
      report.nonJsDiffer.push(rel);
      return;
    }
    report.counts.jsFiles += 1;
    if (ea.equals(eb)) {
      return;
    }
    const sa = ea.toString("utf8");
    const sb = eb.toString("utf8");
    const ia = importSpecifiers(sa);
    const ib = importSpecifiers(sb);
    if (ia.error || ib.error) {
      report.lexErrors.push({
        rel,
        expected: ia.error || null,
        actual: ib.error || null,
      });
    } else if (
      !(mode !== "minify"
        ? sameSpecifiers(ia.specifiers, ib.specifiers)
        : options.strictSpecifiers
          ? sameLiteralSpecifiers(ia.specifiers, ib.specifiers)
          : sameSpecifiersMinified(ia.specifiers, ib.specifiers))
    ) {
      const n = Math.max(ia.specifiers.length, ib.specifiers.length);
      const diffs = [];
      for (let i = 0; i < n && diffs.length < 5; i += 1) {
        const x = ia.specifiers[i];
        const y = ib.specifiers[i];
        if (!x || !y || x.text !== y.text || x.kind !== y.kind) {
          diffs.push({ index: i, expected: x || null, actual: y || null });
        }
      }
      report.specifierDiffer.push({ rel, diffs });
    }
    const pa = await normalizedPrint(sa);
    const pb = await normalizedPrint(sb);
    if (pa.error || pb.error) {
      // both failing the same way on identical input was handled above;
      // here at least one side does not parse
      report.parseErrors.push({
        rel,
        expected: pa.error || null,
        actual: pb.error || null,
      });
      return;
    }
    if (mode === "build" && pa.code !== pb.code) {
      const eq = astEquivalent(sa, sb);
      if (eq.error) {
        report.jsDiffer.push({
          rel,
          note: eq.error,
          first: firstDiff(pa.code, pb.code),
        });
      } else if (!eq.same) {
        report.jsDiffer.push({ rel, first: firstDiff(pa.code, pb.code) });
      } else {
        report.astOnly.push(rel);
      }
    }
  });
  const sortRel = (x, y) => {
    const rx = typeof x === "string" ? x : x.rel;
    const ry = typeof y === "string" ? y : y.rel;
    return rx < ry ? -1 : rx > ry ? 1 : 0;
  };
  for (const key of [
    "onlyExpected",
    "onlyActual",
    "typeMismatch",
    "nonJsDiffer",
    "byteIdenticalDiffer",
    "jsDiffer",
    "specifierDiffer",
    "parseErrors",
    "lexErrors",
    "astOnly",
    "htmlEquivalent",
    "expectedOnlyActual",
    "expectedOnlyExpected",
  ]) {
    report[key].sort(sortRel);
  }
  report.ok =
    !report.onlyExpected.length &&
    !report.onlyActual.length &&
    !report.typeMismatch.length &&
    !report.nonJsDiffer.length &&
    !report.byteIdenticalDiffer.length &&
    !report.jsDiffer.length &&
    !report.specifierDiffer.length &&
    !report.parseErrors.length &&
    !report.lexErrors.length;
  report.maxExamples = maxExamples;
  return report;
}

export function summarize(report) {
  const lines = [];
  const c = report.counts;
  lines.push(
    `compare (${report.mode}): ${c.expectedEntries} expected entries, ${c.actualEntries} actual, ${c.files} files in common (${c.jsFiles} JS)`,
  );
  for (const key of [
    "onlyExpected",
    "onlyActual",
    "typeMismatch",
    "nonJsDiffer",
    "byteIdenticalDiffer",
    "jsDiffer",
    "specifierDiffer",
    "parseErrors",
    "lexErrors",
    "astOnly",
    "htmlEquivalent",
    "expectedOnlyActual",
    "expectedOnlyExpected",
  ]) {
    const list = report[key];
    lines.push(
      `  ${key}: ${list.length}${["astOnly", "htmlEquivalent", "expectedOnlyActual", "expectedOnlyExpected"].includes(key) ? " (informational)" : ""}`,
    );
    for (const item of list.slice(0, report.maxExamples)) {
      lines.push(
        `    ${typeof item === "string" ? item : JSON.stringify(item)}`,
      );
    }
  }
  lines.push(report.ok ? "  RESULT: same" : "  RESULT: DIFFERENT");
  return lines.join("\n");
}

async function main() {
  const argv = process.argv.slice(2);
  const dirs = [];
  const options = { byteIdentical: [] };
  let out = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--mode") options.mode = argv[(i += 1)];
    else if (argv[i] === "--byte-identical")
      options.byteIdentical.push(argv[(i += 1)]);
    else if (argv[i] === "--out") out = argv[(i += 1)];
    else if (argv[i] === "--strict-specifiers") options.strictSpecifiers = true;
    else if (argv[i] === "--expect-only-expected")
      (options.expectOnlyExpected = options.expectOnlyExpected || []).push(
        argv[(i += 1)],
      );
    else if (argv[i] === "--expect-only-actual")
      (options.expectOnlyActual = options.expectOnlyActual || []).push(
        argv[(i += 1)],
      );
    else if (argv[i] === "--max-examples")
      options.maxExamples = Number(argv[(i += 1)]);
    else dirs.push(path.resolve(argv[i]));
  }
  if (dirs.length !== 2) {
    console.error(
      "usage: compare.mjs <expected> <actual> [--mode build|minify] [--byte-identical <prefix>]... [--out report.json]",
    );
    process.exit(2);
  }
  const report = await compareDirs(dirs[0], dirs[1], options);
  if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(summarize(report));
  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
