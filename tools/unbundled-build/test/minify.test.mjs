/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * `minify`: the behaviors scripts/test/terser-build.test.mjs held the terser
 * step to, for the esbuild minifier that replaces it.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { before, describe, it } from "node:test";
import { init } from "es-module-lexer";
import { normalizeConfig } from "../src/config.mjs";
import {
  CACHE_DIR,
  isModuleSource,
  listJs,
  minifyDir,
  minifySource,
} from "../src/minify.mjs";

const TARGET = ["chrome126", "edge126", "firefox128", "safari17.5"];

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hub-minify-"));
  const dir = path.join(root, "build");
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  write(
    "a.js",
    "export function add(first, second) {\n  return first + second;\n}\n",
  );
  write("sub/b.js", "const value = 1 + 2;\nexport default value;\n");
  write("sub/c.mjs", "export const total   =   1 + 2;\n");
  write("sub/data.json", '{ "keep": true }\n');
  write("vendor/v.js", "export const untouched   =   1;\n");
  write(".hidden/h.js", "export const hidden   =   1;\n");
  return { root, dir };
}

const configFor = (exclude) =>
  normalizeConfig({
    entrypoints: ["x.js"],
    minify: { exclude },
    target: TARGET,
  });

before(async () => {
  await init;
});

describe("listJs", () => {
  it("lists .js and .mjs files, skipping dot folders and excluded paths", () => {
    const { dir } = fixture();
    const found = listJs(dir, [path.join(dir, "vendor")])
      .map((f) => path.relative(dir, f).split(path.sep).join("/"))
      .sort();
    assert.deepEqual(found, ["a.js", "sub/b.js", "sub/c.mjs"]);
  });
});

describe("isModuleSource", () => {
  it("tells modules from classic scripts", () => {
    assert.equal(isModuleSource('import "./a.js";\nconst a = 1;'), true);
    assert.equal(isModuleSource("export const a = 1;"), true);
    assert.equal(isModuleSource("const here = import.meta.url;"), true);
    assert.equal(isModuleSource("var lib = (function () {})();"), false);
    // the words alone, in a string or a comment, do not make a module
    assert.equal(
      isModuleSource('var note = "import or export"; // export later'),
      false,
    );
    // a dynamic import alone does not either
    assert.equal(isModuleSource('import("./x.js");'), false);
    assert.equal(isModuleSource("var x = 1;", "x.mjs"), true);
  });
});

describe("minifyDir", () => {
  it("writes what esbuild returns, leaves excludes and other files alone, and the cache gives the same bytes", async () => {
    const { root, dir } = fixture();
    const source = fs.readFileSync(path.join(dir, "a.js"), "utf8");
    const expected = await minifySource(source, path.join(dir, "a.js"), TARGET);
    const vendor = fs.readFileSync(path.join(dir, "vendor/v.js"), "utf8");
    const data = fs.readFileSync(path.join(dir, "sub/data.json"), "utf8");
    const config = configFor(["vendor"]);

    const cold = await minifyDir({ root, dir, config, cache: false });
    assert.equal(cold.files, 3);
    assert.equal(fs.readFileSync(path.join(dir, "a.js"), "utf8"), expected);
    assert.equal(
      fs.readFileSync(path.join(dir, "vendor/v.js"), "utf8"),
      vendor,
    );
    assert.equal(
      fs.readFileSync(path.join(dir, "sub/data.json"), "utf8"),
      data,
    );
    assert.equal(
      fs.readFileSync(path.join(dir, ".hidden/h.js"), "utf8"),
      "export const hidden   =   1;\n",
    );

    for (const pass of ["store", "hit"]) {
      fs.writeFileSync(path.join(dir, "a.js"), source);
      const r = await minifyDir({ root, dir, config });
      assert.equal(
        fs.readFileSync(path.join(dir, "a.js"), "utf8"),
        expected,
        pass,
      );
      if (pass === "hit") {
        assert.equal(r.minified, 0);
        assert.equal(r.cached, 3);
      }
    }
    assert.ok(fs.readdirSync(path.join(root, CACHE_DIR)).length >= 3);
  });

  it("keeps a classic script's top-level names; a module does not have to", async () => {
    const { root, dir } = fixture();
    const classic =
      "var sharedLibrary = (function (root, factory) {\n  return factory(root);\n})(this, function (root) {\n  return { root: root };\n});\nconst alsoGlobal = 1;\n";
    fs.writeFileSync(path.join(dir, "classic.js"), classic);
    const moduleSrc =
      "const internalHelper = (n) => n * 2;\nexport const twice = internalHelper;\n";
    fs.writeFileSync(path.join(dir, "mod.js"), moduleSrc);
    await minifyDir({ root, dir, config: configFor([]), cache: false });
    const out = fs.readFileSync(path.join(dir, "classic.js"), "utf8");
    assert.match(out, /\bsharedLibrary\b/);
    assert.match(out, /\balsoGlobal\b/);
    assert.doesNotMatch(out, /^(?:var|let|const) [a-z](?:[,;=])/);
    // the modules are minified as modules: locals and top-level names shrink
    assert.doesNotMatch(
      fs.readFileSync(path.join(dir, "a.js"), "utf8"),
      /first|second/,
    );
    // (the identifier is renamed; keepNames keeps the function's .name as data)
    const mod = fs.readFileSync(path.join(dir, "mod.js"), "utf8");
    assert.doesNotMatch(mod, /\binternalHelper\s*=/);
    assert.match(mod, /"internalHelper"/);
  });

  it("keeps function and class names", async () => {
    const src = [
      "export function namedOuter() {",
      "  function innerHelper() { return 1; }",
      "  class InnerThing {}",
      "  return [innerHelper.name, InnerThing.name];",
      "}",
    ].join("\n");
    const out = await minifySource(src, "k.js", TARGET);
    const mod = await import(`data:text/javascript,${encodeURIComponent(out)}`);
    assert.deepEqual(mod.namedOuter(), ["innerHelper", "InnerThing"]);
    assert.equal(mod.namedOuter.name, "namedOuter");
  });

  it("writes import specifiers back exactly", async () => {
    const src =
      "import { a } from '../x/a.js';\nexport const b = () => import('./lazy.js').then(() => a);\n";
    const out = await minifySource(src, "s.js", TARGET);
    assert.match(out, /from"\.\.\/x\/a\.js"/);
    assert.match(out, /import\("\.\/lazy\.js"\)/);
  });

  it("leaves a file of comments alone", async () => {
    assert.equal(await minifySource("// nothing here\n", "c.js", TARGET), null);
  });

  it("reports files esbuild cannot read and leaves them as they were", async () => {
    const { root, dir } = fixture();
    fs.writeFileSync(path.join(dir, "broken.js"), "export const = ;\n");
    const r = await minifyDir({
      root,
      dir,
      config: configFor([]),
      cache: false,
    });
    assert.equal(r.failures.length, 1);
    assert.match(r.failures[0], /broken\.js:1:\d+/);
    assert.equal(
      fs.readFileSync(path.join(dir, "broken.js"), "utf8"),
      "export const = ;\n",
    );
  });
});
