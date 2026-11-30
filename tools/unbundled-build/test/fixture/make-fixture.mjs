/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * A small project that exercises every builder behavior the spec names
 * (tools/unbundled-build/SPEC.md). It is written out by code, not committed
 * as files, because it needs a node_modules folder and symlinks.
 *
 *   import { makeFixture } from "./make-fixture.mjs";
 *   makeFixture(dir);   // writes the project into an empty dir
 *
 * Layout, by what it tests:
 * - dist/build.html: the entry; module scripts by src, an inline module
 *   script with a bare import, an inline classic script, a stylesheet.
 * - app.js: bare imports of packages whose entry comes from `module`,
 *   `jsnext:main`, `main` (without extension), `index.js` by default; a
 *   package whose `exports` and `browser` fields disagree with its entry
 *   (they are ignored); a subpath import; extensionless, directory and
 *   non-normal relative imports; a literal and an expression dynamic import;
 *   a dynamic import of a package no glob covers; import.meta.url; re-exports.
 * - node_modules/pkg-nested: a package with its own nested node_modules copy
 *   of pkg-module (resolution starts at the importing file).
 * - elements/ws-*, linked into node_modules/@scope/ the way
 *   scripts/postinstall.js links workspace packages (a real folder holding
 *   file and folder symlinks).
 * - extraDependencies globs, with a negation, picking up a classic script,
 *   an .mjs file with a bare import, an svg, a .map (excluded) and an HTML
 *   demo page with an inline module script.
 * - lib/edge.js (glob only): an unresolvable bare specifier, an absolute
 *   path, a full URL, single quotes, and an import of pkg-globonly, which
 *   nothing else includes (a glob-only file's imports are not followed).
 */
import fs from "node:fs";
import path from "node:path";

export const FILES = {
  "package.json": JSON.stringify(
    { name: "fixture-root", private: true },
    null,
    2,
  ),
  "polymer.json": JSON.stringify(
    {
      entrypoint: "dist/build.html",
      extraDependencies: [
        "node_modules/@scope/*/*.js",
        "node_modules/@scope/*/lib/**",
        "node_modules/pkg-mjs/*.mjs",
        "node_modules/pkg-classic/*.js",
        "lib/edge.js",
        "!node_modules/**/*.map",
      ],
      sources: [],
      builds: [
        {
          name: "es6",
          browserCapabilities: ["es2018", "modules"],
          js: { minify: false, transformImportMeta: true },
          css: { minify: false },
          html: { minify: false },
          bundle: false,
        },
      ],
      moduleResolution: "node",
      npm: true,
    },
    null,
    2,
  ),
  "unbundled-build.config.json": JSON.stringify(
    {
      entrypoints: ["dist/build.html"],
      extraDependencies: [
        "node_modules/@scope/*/*.js",
        "node_modules/@scope/*/lib/**",
        "node_modules/pkg-mjs/*.mjs",
        "node_modules/pkg-classic/*.js",
        "lib/edge.js",
        "!node_modules/**/*.map",
      ],
      outDir: "build/es6",
    },
    null,
    2,
  ),
  "dist/build.html": `<!doctype html>
<html lang="en">
<head>
  <title>fixture entry</title>
  <script type="module" src="../app.js"></script>
  <script type="module" src="./entry-b.js"></script>
  <link rel="stylesheet" href="./style.css" />
  <script type="module">
    import 'pkg-main';
  </script>
  <script>
    // a classic inline script
    window.fixtureFlag = { on: true };
  </script>
</head>
<body></body>
</html>`,
  "dist/entry-b.js": `import './sibling';\nexport const b = 'b';\n`,
  "dist/sibling.js": `export const sibling = 1;\n`,
  "dist/style.css": `body { margin: 0; }\n`,
  "app.js": `/**
 * fixture app
 */
import { esm } from 'pkg-module';
import 'pkg-module/sub.js';
import 'pkg-jsnext';
import 'pkg-main';
import 'pkg-exports';
import 'pkg-browser';
import 'pkg-noentry';
import 'pkg-nested';
import './lib/util';
import './lib';
import './lib/../lib/util.js';
export * from '@scope/ws-el/ws-el.js';
export { other } from '@scope/ws-other';

const styleUrl = new URL('./dist/style.css', import.meta.url).href;
const name = 'util';

export async function later() {
  await import('pkg-dyn');
  await import(\`./lib/\${name}.js\`);
  await import('./lib/util.js');
  return [esm, styleUrl];
}
`,
  "lib/util.js": `export const util = () => 'util';\n`,
  "lib/index.js": `export const index = 'index';\n`,
  "lib/edge.js": `import 'does-not-exist-anywhere';
import '/absolute/path.js';
import 'https://example.com/remote.js';
import { esm } from 'pkg-module';
import 'pkg-globonly';
export const edge = esm;
`,
  "node_modules/pkg-globonly/package.json": JSON.stringify({
    name: "pkg-globonly",
    module: "only.js",
  }),
  "node_modules/pkg-globonly/only.js": `export const only = 1;\n`,
  "node_modules/pkg-module/package.json": JSON.stringify({
    name: "pkg-module",
    module: "esm.js",
    main: "cjs.js",
  }),
  "node_modules/pkg-module/esm.js": `export const esm = 'esm';\n`,
  "node_modules/pkg-module/cjs.js": `module.exports = { esm: 'cjs' };\n`,
  "node_modules/pkg-module/sub.js": `export const sub = 1;\n`,
  "node_modules/pkg-jsnext/package.json": JSON.stringify({
    name: "pkg-jsnext",
    "jsnext:main": "next.js",
    main: "main.js",
  }),
  "node_modules/pkg-jsnext/next.js": `export const next = 1;\n`,
  "node_modules/pkg-jsnext/main.js": `exports.next = 0;\n`,
  "node_modules/pkg-main/package.json": JSON.stringify({
    name: "pkg-main",
    main: "main",
  }),
  "node_modules/pkg-main/main.js": `export const main = 1;\n`,
  "node_modules/pkg-exports/package.json": JSON.stringify({
    name: "pkg-exports",
    exports: { ".": { import: "./exp.js", default: "./exp.js" } },
    module: "./mod.js",
  }),
  "node_modules/pkg-exports/exp.js": `export const exp = 'exports';\n`,
  "node_modules/pkg-exports/mod.js": `export const exp = 'module';\n`,
  "node_modules/pkg-browser/package.json": JSON.stringify({
    name: "pkg-browser",
    browser: "./b.js",
    main: "./m.js",
  }),
  "node_modules/pkg-browser/b.js": `export const which = 'browser';\n`,
  "node_modules/pkg-browser/m.js": `export const which = 'main';\n`,
  "node_modules/pkg-noentry/package.json": JSON.stringify({
    name: "pkg-noentry",
  }),
  "node_modules/pkg-noentry/index.js": `export const noentry = 1;\n`,
  "node_modules/pkg-dyn/package.json": JSON.stringify({
    name: "pkg-dyn",
    module: "dyn.js",
  }),
  "node_modules/pkg-dyn/dyn.js": `export const dyn = 1;\n`,
  "node_modules/pkg-nested/package.json": JSON.stringify({
    name: "pkg-nested",
    main: "index.js",
  }),
  "node_modules/pkg-nested/index.js": `import { esm } from 'pkg-module';\nexport const nested = esm;\n`,
  "node_modules/pkg-nested/node_modules/pkg-module/package.json":
    JSON.stringify({
      name: "pkg-module",
      module: "nested-esm.js",
    }),
  "node_modules/pkg-nested/node_modules/pkg-module/nested-esm.js": `export const esm = 'nested';\n`,
  "node_modules/pkg-mjs/package.json": JSON.stringify({ name: "pkg-mjs" }),
  "node_modules/pkg-mjs/index.mjs": `import 'pkg-main';\nexport const mjs = 1;\n`,
  "node_modules/pkg-classic/package.json": JSON.stringify({
    name: "pkg-classic",
  }),
  "node_modules/pkg-classic/classic.js": `var classicGlobal = function () {\n  return 1;\n};\n`,
  "elements/ws-el/package.json": JSON.stringify({
    name: "@scope/ws-el",
    main: "ws-el.js",
  }),
  "elements/ws-el/ws-el.js": `import { esm } from 'pkg-module';
import '../ws-other/ws-other.js';
import './lib/helper.js';
export class WsEl extends HTMLElement {
  static get tag() {
    return 'ws-el';
  }
}
globalThis.customElements.define(WsEl.tag, WsEl);
export const wsEl = esm;
`,
  "elements/ws-el/lib/helper.js": `import { other } from '@scope/ws-other/ws-other.js';\nexport const helper = other;\n`,
  "elements/ws-el/lib/icon.svg": `<svg xmlns="http://www.w3.org/2000/svg"></svg>\n`,
  "elements/ws-el/lib/helper.js.map": `{"version":3}\n`,
  "elements/ws-el/lib/demo/index.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <script type="module">
    import '@scope/ws-el/ws-el.js';
  </script>
</head>
<body>
  <ws-el
    title="multi line attributes"
    active>
  </ws-el>
</body>
</html>
`,
  "elements/ws-other/package.json": JSON.stringify({
    name: "@scope/ws-other",
    main: "ws-other.js",
  }),
  "elements/ws-other/ws-other.js": `export const other = 'other';\n`,
};

/** the way scripts/postinstall.js links a workspace package */
export const LINKS = [
  [
    "node_modules/@scope/ws-el/ws-el.js",
    "../../../elements/ws-el/ws-el.js",
    "file",
  ],
  [
    "node_modules/@scope/ws-el/package.json",
    "../../../elements/ws-el/package.json",
    "file",
  ],
  ["node_modules/@scope/ws-el/lib", "../../../elements/ws-el/lib", "dir"],
  [
    "node_modules/@scope/ws-other/ws-other.js",
    "../../../elements/ws-other/ws-other.js",
    "file",
  ],
  [
    "node_modules/@scope/ws-other/package.json",
    "../../../elements/ws-other/package.json",
    "file",
  ],
];

export function makeFixture(dir) {
  for (const [rel, text] of Object.entries(FILES)) {
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  for (const [rel, target, type] of LINKS) {
    const link = path.join(dir, rel);
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(target, link, type);
  }
  return dir;
}
