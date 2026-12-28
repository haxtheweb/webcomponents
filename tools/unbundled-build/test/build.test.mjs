/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * `build` on the fixture against what the old builder wrote for it
 * (test/fixture/old-build.expected.json, recorded from polymer-build 3.1.4
 * before it was removed; kept as a frozen record), with the parity comparer.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { before, describe, it } from "node:test";
import { build, plan } from "../src/build.mjs";
import { loadConfig, normalizeConfig } from "../src/config.mjs";
import { compareDirs, summarize } from "../harness/compare.mjs";
import { makeFixture } from "./fixture/make-fixture.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), name));

let root;
let result;

before(async () => {
  root = makeFixture(tmp("hub-build-"));
  result = await build({ root, config: loadConfig(root) });
});

describe("build on the fixture", () => {
  it("matches the old builder's output", async () => {
    const expected = tmp("hub-expected-");
    const { files } = JSON.parse(
      fs.readFileSync(
        path.join(here, "fixture/old-build.expected.json"),
        "utf8",
      ),
    );
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(expected, rel)), { recursive: true });
      fs.writeFileSync(path.join(expected, rel), text);
    }
    const report = await compareDirs(expected, result.outDir, {
      // imports of glob-only files are followed now (haxtheweb/issues#994)
      expectOnlyActual: ["node_modules/pkg-globonly/only.js"],
    });
    assert.ok(report.ok, summarize(report));
    assert.deepEqual(report.expectedOnlyActual, [
      "node_modules/pkg-globonly",
      "node_modules/pkg-globonly/only.js",
    ]);
  });

  it("writes into the config's outDir", () => {
    assert.equal(result.outDir, path.join(root, "build/es6"));
  });

  it("changes nothing in a file but its specifiers", () => {
    const src = fs.readFileSync(path.join(root, "app.js"), "utf8");
    const out = fs.readFileSync(path.join(result.outDir, "app.js"), "utf8");
    assert.notEqual(out, src);
    const strip = (s) => s.replace(/(['"])[^'"\n]*\1/g, "''");
    assert.equal(strip(out), strip(src));
  });

  it("copies .mjs and non-JS files byte for byte", () => {
    for (const rel of [
      "node_modules/pkg-mjs/index.mjs",
      "node_modules/@scope/ws-el/lib/icon.svg",
      "dist/style.css",
    ]) {
      assert.ok(
        fs
          .readFileSync(path.join(root, rel))
          .equals(fs.readFileSync(path.join(result.outDir, rel))),
        rel,
      );
    }
  });

  it("rewrites inline module scripts and nothing else in HTML", () => {
    const out = fs.readFileSync(
      path.join(result.outDir, "dist/build.html"),
      "utf8",
    );
    const src = fs.readFileSync(path.join(root, "dist/build.html"), "utf8");
    assert.equal(
      out,
      src.replace(
        "import 'pkg-main';",
        "import '../node_modules/pkg-main/main.js';",
      ),
    );
  });

  it("warns about bare specifiers that do not resolve", () => {
    assert.deepEqual(result.warnings, [
      'Could not resolve module specifier "does-not-exist-anywhere" in file "lib/edge.js".',
    ]);
  });

  it("empties the outDir before writing, and leaves nothing set aside", async () => {
    const stray = path.join(result.outDir, "stray.txt");
    fs.writeFileSync(stray, "x");
    const again = await build({ root, config: loadConfig(root) });
    assert.equal(fs.existsSync(stray), false);
    assert.equal(again.files, result.files);
    assert.deepEqual(fs.readdirSync(path.dirname(result.outDir)), ["es6"]);
  });
});

describe("--out", () => {
  it("writes to a new folder outside the project", async () => {
    const out = path.join(tmp("hub-out-"), "es6");
    const r = await build({ root, config: loadConfig(root), out });
    assert.equal(r.outDir, out);
    assert.ok(fs.existsSync(path.join(out, "app.js")));
  });
  it("refuses a folder that is not empty", async () => {
    const out = tmp("hub-out-");
    fs.writeFileSync(path.join(out, "keep.txt"), "x");
    await assert.rejects(
      build({ root, config: loadConfig(root), out }),
      /not empty/,
    );
    assert.ok(fs.existsSync(path.join(out, "keep.txt")));
  });
});

describe("replace", () => {
  const project = () => {
    const proj = tmp("hub-replace-");
    fs.writeFileSync(path.join(proj, "main.js"), "import './dev.js';\n");
    fs.writeFileSync(path.join(proj, "dev.js"), "export const dev = 1;\n");
    fs.writeFileSync(
      path.join(proj, "prod.js"),
      "import './helper.js';\nexport const dev = 0;\n",
    );
    fs.writeFileSync(path.join(proj, "helper.js"), "export {};\n");
    return proj;
  };
  it("ships the second file under the first one's name", async () => {
    const proj = project();
    const r = await build({
      root: proj,
      config: normalizeConfig({
        entrypoints: ["main.js"],
        replace: { "dev.js": "prod.js" },
      }),
    });
    assert.equal(
      fs.readFileSync(path.join(r.outDir, "dev.js"), "utf8"),
      fs.readFileSync(path.join(proj, "prod.js"), "utf8"),
    );
    assert.equal(
      fs.readFileSync(path.join(r.outDir, "main.js"), "utf8"),
      "import './dev.js';\n",
    );
    // the imports that count are the shipped file's
    assert.ok(fs.existsSync(path.join(r.outDir, "helper.js")));
    assert.equal(fs.existsSync(path.join(r.outDir, "prod.js")), false);
  });
  it("fails when the second file is gone", async () => {
    await assert.rejects(
      plan({
        root: project(),
        config: normalizeConfig({
          entrypoints: ["main.js"],
          replace: { "dev.js": "nope.js" },
        }),
      }),
      /replace: file not found: nope\.js/,
    );
  });
  it("wants an object of paths", () => {
    assert.throws(
      () => normalizeConfig({ entrypoints: ["a.js"], replace: ["a", "b"] }),
      /replace must be an object of paths/,
    );
  });
});

describe("plan", () => {
  it("skips files outside the project with a warning", async () => {
    const dir = tmp("hub-outside-");
    const proj = path.join(dir, "proj");
    fs.mkdirSync(proj);
    fs.writeFileSync(path.join(dir, "outside.js"), "export const o = 1;\n");
    fs.writeFileSync(path.join(proj, "main.js"), "import '../outside.js';\n");
    const { files, warnings } = await plan({
      root: proj,
      config: normalizeConfig({ entrypoints: ["main.js"] }),
    });
    assert.deepEqual(
      [...files.values()].map((f) => f.rel),
      ["main.js"],
    );
    assert.match(warnings[0], /outside the project/);
  });
  it("fails on a missing entrypoint", async () => {
    await assert.rejects(
      plan({ root, config: normalizeConfig({ entrypoints: ["nope.html"] }) }),
      /entrypoint not found/,
    );
  });
});
