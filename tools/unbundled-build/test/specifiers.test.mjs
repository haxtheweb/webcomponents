/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Finding and splicing specifiers: only their characters change.
 */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  findSpecifiers,
  htmlReferences,
  inlineModuleScripts,
  ready,
  splice,
} from "../src/specifiers.mjs";

before(async () => {
  await ready;
});

describe("findSpecifiers", () => {
  it("finds static, re-export and literal dynamic imports in order", () => {
    const src = [
      "import a from 'a';",
      'export * from "./b";',
      "export { c } from 'c';",
      "const m = import.meta.url;",
      "import('./d.js');",
      "import(`./e.js`);",
      "import(name);",
      "import 'f' with { type: 'css' };",
    ].join("\n");
    const found = findSpecifiers(src).map((s) => [s.value, s.dynamic]);
    assert.deepEqual(found, [
      ["a", false],
      ["./b", false],
      ["c", false],
      ["./d.js", true],
      ["f", false],
    ]);
  });
  it("points at the characters between the quotes", () => {
    const src = "import x from 'pkg';\nimport('./y.js');";
    for (const s of findSpecifiers(src)) {
      assert.equal(src.slice(s.start, s.end), s.value);
    }
  });
  it("reads syntax the old parser could not", () => {
    const src = [
      "import data from './d.json' with { type: 'json' };",
      "class A { static { this.x = 1; } #p; static has(o) { return #p in o; } }",
      "await import('late');",
    ].join("\n");
    assert.deepEqual(
      findSpecifiers(src).map((s) => s.value),
      ["./d.json", "late"],
    );
  });
});

describe("splice", () => {
  it("replaces only the specifier and keeps the quotes", () => {
    const src = "import x from 'pkg'; // pkg\nimport(\"pkg\");";
    const edits = findSpecifiers(src).map((s) => ({
      start: s.start,
      end: s.end,
      text: "./node_modules/pkg/index.js",
    }));
    assert.equal(
      splice(src, edits),
      "import x from './node_modules/pkg/index.js'; // pkg\nimport(\"./node_modules/pkg/index.js\");",
    );
  });
  it("returns the source when there is nothing to change", () => {
    const src = "export const x = 1;";
    assert.equal(splice(src, []), src);
  });
  it("escapes the quote it writes inside", () => {
    const src = "import 'x';";
    const [s] = findSpecifiers(src);
    assert.equal(
      splice(src, [{ start: s.start, end: s.end, text: "./it's.js" }]),
      "import './it\\'s.js';",
    );
  });
});

describe("HTML", () => {
  const html = `<head>
  <script type="module" src="../app.js"></script>
  <script type="module">import 'a';</script>
  <script>var classic = 1;</script>
  <SCRIPT TYPE='module'>import "b";</SCRIPT>
  <link rel="stylesheet" href="./s.css">
  <link rel="icon" href="./i.png">
</head>`;
  it("finds inline module scripts only", () => {
    const blocks = inlineModuleScripts(html).map((b) =>
      html.slice(b.start, b.end),
    );
    assert.deepEqual(blocks, ["import 'a';", 'import "b";']);
  });
  it("ends a script at any </script ...> end tag", () => {
    const doc =
      '<script type="module">import "a";</script >x<script type="module">import "b";</SCRIPT\tfoo>';
    const blocks = inlineModuleScripts(doc).map((b) =>
      doc.slice(b.start, b.end),
    );
    assert.deepEqual(blocks, ['import "a";', 'import "b";']);
  });
  it("lists script sources and stylesheets", () => {
    assert.deepEqual(htmlReferences(html), ["../app.js", "./s.css"]);
  });
});
