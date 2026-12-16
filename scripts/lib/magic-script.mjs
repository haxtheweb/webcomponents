/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Helpers for build.js (the magic script): the build ID gulp stamps into it,
// and how the minified cache check (scripts/magic-script/cache-check.js) sits
// at the top of the file, ahead of the hand-maintained loader.
import crypto from "node:crypto";

// the first line of build.js: the stamped ID, then the minified cache check
export const ID_PATTERN = /globalThis\.HAXCDNBuildId="[0-9a-f]*"/;
const CHECK_END = "/*hax-cache-check-end*/";

// A short hash of every built file (path and contents). It changes when any
// file a page can load changes, and only then, so a release that ships the
// same files does not make every browser refresh.
export function computeBuildId(files) {
  const hash = crypto.createHash("sha256");
  [...files]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .forEach(([file, digest]) => {
      hash.update(file + "\0" + digest + "\n");
    });
  return hash.digest("hex").slice(0, 16);
}

// the digest computeBuildId expects for one file's contents
export function fileDigest(contents) {
  return crypto.createHash("sha256").update(contents).digest("hex");
}

export function stampBuildId(buildJs, id) {
  if (!/^[0-9a-f]*$/.test(id)) {
    throw new Error("build ID must be lowercase hex: " + id);
  }
  if (!ID_PATTERN.test(buildJs)) {
    throw new Error("build.js has no HAXCDNBuildId to stamp");
  }
  return buildJs.replace(ID_PATTERN, `globalThis.HAXCDNBuildId="${id}"`);
}

// the loader part of build.js, without the ID line and cache check
export function loaderPart(buildJs) {
  const end = buildJs.indexOf(CHECK_END);
  return end === -1
    ? buildJs
    : buildJs.slice(end + CHECK_END.length).replace(/^\n/, "");
}

export function stampedId(buildJs) {
  const m = /globalThis\.HAXCDNBuildId="([0-9a-f]*)"/.exec(buildJs);
  return m ? m[1] : null;
}

// build.js = ID line + minified cache check + the loader, keeping the ID
// already stamped
export function composeBuildJs(buildJs, minifiedCheck) {
  const id = stampedId(buildJs) || "";
  return (
    `globalThis.HAXCDNBuildId="${id}";` +
    minifiedCheck.trim() +
    CHECK_END +
    "\n" +
    loaderPart(buildJs)
  );
}

// copies of build.js that demos load; kept byte-identical to build.js (gulp
// writes them when it stamps the build ID, build-magic-script.mjs when the
// cache check changes) so demos run the magic script that ships
export const DEMO_COPIES = [
  "elements/haxcms-elements/demo/build.js",
  "elements/replace-tag/demo/performance/dist/build.js",
];

// esbuild options shared by the writer and the drift test
export const MINIFY_OPTIONS = {
  minify: true,
  legalComments: "none",
  target: ["chrome126", "edge126", "firefox128", "safari17.5"],
};
