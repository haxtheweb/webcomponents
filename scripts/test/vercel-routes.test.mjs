import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

// Vercel matches rewrite sources with path-to-regexp 6 and takes the first
// match, but only for a path no file answers. These tests model that for
// paths with no file behind them.
const require = createRequire(import.meta.url);
const { match } = require("path-to-regexp");
const { rewrites } = JSON.parse(
  fs.readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"),
);
const rules = rewrites.map((r) => ({
  ...r,
  test: match(r.source, { decode: decodeURIComponent }),
}));

function destinationFor(pathname) {
  const rule = rules.find((r) => r.test(pathname));
  return rule ? rule.destination : null;
}

test("HAXcms demo deep links load the demo app", () => {
  for (const p of [
    "/elements/haxcms-elements/demo/documentation/ddd",
    "/elements/haxcms-elements/demo/lesson-1/editing-a-page",
    "/elements/haxcms-elements/demo/x",
  ]) {
    assert.equal(
      destinationFor(p),
      "/elements/haxcms-elements/demo/index.html",
      p,
    );
  }
});

test("app-hax demo deep links load the demo app", () => {
  assert.equal(
    destinationFor("/elements/app-hax/demo/createSite-step-1"),
    "/elements/app-hax/demo/index.html",
  );
});

test("missing files under the demos still go to the CDN, not the app", () => {
  assert.match(
    destinationFor(
      "/elements/haxcms-elements/demo/node_modules/lit/index.js",
    ),
    /^https:\/\/cdn\.hax\.cloud\//,
  );
  assert.match(
    destinationFor("/elements/haxcms-elements/demo/lunr/lunr.js"),
    /^https:\/\/cdn\.hax\.cloud\//,
  );
  assert.notEqual(
    destinationFor("/elements/app-hax/demo/missing.json"),
    "/elements/app-hax/demo/index.html",
  );
});

test("other element demos keep their existing routing", () => {
  assert.notEqual(
    destinationFor("/elements/d-d-d/demo/anything"),
    "/elements/d-d-d/demo/index.html",
  );
});
