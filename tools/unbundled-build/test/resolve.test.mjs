/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Specifier resolution matches the old build (SPEC.md, "Specifier
 * resolution"), checked against the generated fixture.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { before, describe, it } from "node:test";
import {
  createResolver,
  relativeSpecifier,
  resolveSpecifier,
} from "../src/resolve.mjs";
import { makeFixture } from "./fixture/make-fixture.mjs";

let root;
let resolver;
const from = (rel) => path.join(root, rel);
const spec = (s, importer) =>
  resolveSpecifier(resolver, s, from(importer)).specifier;

before(() => {
  root = makeFixture(fs.mkdtempSync(path.join(os.tmpdir(), "hub-resolve-")));
  resolver = createResolver();
});

describe("package entry fields", () => {
  it("prefers module over main", () => {
    assert.equal(
      spec("pkg-module", "app.js"),
      "./node_modules/pkg-module/esm.js",
    );
  });
  it("uses jsnext:main when there is no module", () => {
    assert.equal(
      spec("pkg-jsnext", "app.js"),
      "./node_modules/pkg-jsnext/next.js",
    );
  });
  it("adds the extension to an extensionless main", () => {
    assert.equal(spec("pkg-main", "app.js"), "./node_modules/pkg-main/main.js");
  });
  it("falls back to index.js", () => {
    assert.equal(
      spec("pkg-noentry", "app.js"),
      "./node_modules/pkg-noentry/index.js",
    );
  });
  it("ignores exports and browser", () => {
    assert.equal(
      spec("pkg-exports", "app.js"),
      "./node_modules/pkg-exports/mod.js",
    );
    assert.equal(
      spec("pkg-browser", "app.js"),
      "./node_modules/pkg-browser/m.js",
    );
  });
  it("resolves a subpath inside a package", () => {
    assert.equal(
      spec("pkg-module/sub.js", "app.js"),
      "./node_modules/pkg-module/sub.js",
    );
  });
});

describe("where lookup starts", () => {
  it("uses the nearest node_modules of the importing file", () => {
    assert.equal(
      spec("pkg-module", "node_modules/pkg-nested/index.js"),
      "./node_modules/pkg-module/nested-esm.js",
    );
  });
  it("keeps symlinked workspace paths under node_modules", () => {
    assert.equal(
      spec("pkg-module", "node_modules/@scope/ws-el/ws-el.js"),
      "../../pkg-module/esm.js",
    );
    assert.equal(
      spec(
        "@scope/ws-other/ws-other.js",
        "node_modules/@scope/ws-el/lib/helper.js",
      ),
      "../../ws-other/ws-other.js",
    );
  });
});

describe("relative and other specifiers", () => {
  it("adds .js, resolves folders to index.js and normalizes", () => {
    assert.equal(spec("./lib/util", "app.js"), "./lib/util.js");
    assert.equal(spec("./lib", "app.js"), "./lib/index.js");
    assert.equal(spec("./lib/../lib/util.js", "app.js"), "./lib/util.js");
    assert.equal(spec("./sibling", "dist/entry-b.js"), "./sibling.js");
  });
  it("leaves URLs, absolute paths, built-ins and the unresolvable alone", () => {
    for (const s of [
      "https://example.com/remote.js",
      "/absolute/path.js",
      "does-not-exist-anywhere",
      "fs",
    ]) {
      const r = resolveSpecifier(resolver, s, from("lib/edge.js"));
      assert.equal(r.specifier, s);
      assert.equal(r.file, null);
    }
  });
  it("flags only bare specifiers that do not resolve", () => {
    const flag = (s) =>
      resolveSpecifier(resolver, s, from("lib/edge.js")).unresolvedBare;
    assert.equal(flag("does-not-exist-anywhere"), true);
    assert.equal(flag("./nope.js"), false);
    assert.equal(flag("/absolute/path.js"), false);
    assert.equal(flag("fs"), false);
  });
});

describe("relativeSpecifier", () => {
  it("prefixes ./ unless the path climbs", () => {
    assert.equal(relativeSpecifier("/a/b/c.js", "/a/b/d.js"), "./d.js");
    assert.equal(relativeSpecifier("/a/b/c.js", "/a/x/d.js"), "../x/d.js");
  });
});
