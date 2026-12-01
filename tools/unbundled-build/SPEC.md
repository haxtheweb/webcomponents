# What today's builder does (behavior spec)

This is the behavior `polymer build` has in the `ubiquity` chain, written
down from its real output before any of `@haxtheweb/unbundled-build` exists
([haxtheweb/issues#994](https://github.com/haxtheweb/issues/issues/994),
Phase 0). The tool is built from this document. Each rule says how it was
established: from the full-repo baseline (master `c7211be`, 2026-11-30), from
the fixture (`test/fixture/make-fixture.mjs`, recorded in
`test/fixture/old-build.expected.json`), or from polymer's source.

Tools that produced the evidence, all in `harness/`:

- `run-chain.mjs` runs a clone's `ubiquity` script step by step, timing each
  step and copying `build/es6` aside after the builder and after the JS
  minify step. It runs only in a throwaway clone.
- `old-build.mjs` (removed with polymer in the switch-over PR) ran
  polymer-build through its API into any folder. On the real repo its `es6/`
  output matched `polymer build`'s, all 6,689 files. The fixture record it
  made, `test/fixture/old-build.expected.json`, stays as a frozen record.
- `compare.mjs` compares two build folders: file set, non-JS by hash, JS by
  AST, import specifiers as exact strings.
- `spec-diff.mjs` diffs a build against its source tree.
- `magic-script-check.mjs` checks `wc-registry.json` against a build,
  statically and in headless Chrome.

## Inputs

`polymer.json` (now replaced by `unbundled-build.config.json`, same
entrypoint and globs): entrypoint `dist/build.html`, `extraDependencies` (82
globs, 25 of them negations), one build `es6` with `bundle: false`,
`js/css/html.minify: false`, `moduleResolution: node`, `npm: true`.

## Which files are emitted

Under `build/es6/`, at the same relative path as the source:

1. **The entry's import graph.** The HTML entrypoint, the scripts and
   stylesheets it references, and every file reached from them by static
   imports, re-exports and _literal_ dynamic imports (`import('x')`). A
   dynamic import of anything else, template literals included, is not
   followed (a `non-literal-import` warning).
2. **Every `extraDependencies` match.** Globs are relative to the repo root.
   They follow symlinked folders (the `node_modules/@haxtheweb/*` links), skip
   dot files, and `!` patterns remove matches. Node's `fs.globSync` gives the
   same 6,673 matches.
3. **Imports inside a glob-only file are not followed.** A file that is only
   in the output because of a glob has its specifiers rewritten (below), but
   the files it imports are only emitted if the graph or a glob includes them
   too. Fixture: `lib/edge.js` imports `pkg-globonly`, which is rewritten
   and not emitted. Real repo: `enhanced-text.js` does
   `import("text-vide")`, which is rewritten to
   `../../text-vide/dist/index.mjs`, and that file is not in the build, so
   the feature 404s from the CDN today. This is the only such import in the
   repo.

On master, (2) supplies 6,673 of the 6,689 files. The graph adds 16:
`dist/build.html`, `build.js`, `dist/*.js`, `@a11y/focus-trap/*.js`
(5 files) and `fflate/esm/browser.js`.

The issue's "about 56,000 files, 1,419 JS" is the whole chain's output; the
builder itself writes 6,689 files (1,202 JS/MJS). `copy-locales` adds 49,963
locale files later.

It also writes **`build/polymer.json`**, outside `es6/`: the normalized
config (the CLI adds a default `bower_components/webcomponentsjs/*.js`). It
ships to both backends with `cp -R build`; nothing reads it.

## JavaScript (`.js`)

Every `.js` file is parsed (Babylon), its specifiers are resolved, and it is
printed again by Babel. **Nothing else changes in the program.** Of the 1,195
`.js` files on master, after splicing the output's specifiers into the source:

- 3 are byte-identical to the source, and 3 are byte-identical to the
  spliced source (files whose source already matches Babel's print);
- 1,166 print the same as the spliced source (esbuild, whitespace-only
  minify);
- 23 differ only in printer artifacts. Babel drops grouping parentheses
  around function expressions and inside `&&` / `||` chains, and adds braces
  around nested `if`/`else` bodies. Their ASTs are equal once same-operator
  logical chains are flattened and single-statement blocks unwrapped.

None differ in any other way. Comments are kept. Rewritten specifiers are
printed with double quotes. A specifier whose text does not change keeps its
original quotes.

Files over 500 KB are printed compactly (the 5 `[BABEL] Note` lines).

**Parse failures:** a file Babylon cannot parse is written **unchanged**, with
its bare specifiers still bare, plus an `Unable to optimize` warning. That
covers import attributes, `static {}` blocks, `#x in obj`, top-level await,
the regex `v` flag and `accessor` fields. None occur on master today, but any
element that adopts that syntax ships broken. A hashbang becomes a `///`
comment.

## `.mjs`

Copied byte for byte and never transformed. Specifiers stay as written, bare
ones included (fixture: `pkg-mjs/index.mjs` keeps `import 'pkg-main'`). All 7
`.mjs` files on master are identical to their source, and none has a bare
import.

## Specifier resolution

Per specifier, in static imports, `export ... from` and literal dynamic
imports (same rules for each):

- A full URL (parsable as a WHATWG URL) is left as is.
- Anything else goes through `resolve.sync` (resolve 1.22) from the
  importing file's folder, with `moduleDirectory: [bower_components,
node_modules]` and `extensions: [.js, .json, .node]`. Each package's `main`
  is replaced by **`module` || `jsnext:main` || `main`**. `exports` and
  `browser` are **ignored**: idb-keyval, fflate and tslib would resolve
  differently with an exports-aware resolver (fixture: `pkg-exports`,
  `pkg-browser`).
- Symlinks are **not** resolved to real paths. The importer's path is its
  path in the project (`node_modules/@haxtheweb/x/...`), lookup walks up
  from there, and the result is a path inside `node_modules`, never
  `../../../elements/...`. Nested `node_modules` win where they exist
  (fixture: `pkg-nested`).
- The result is written relative to the importing file, `./`-prefixed when
  it does not start with `../`. So relative specifiers are resolved too: an
  extensionless one gains `.js` (`./debounce` → `./debounce.js`), a folder
  gains `/index.js`, and `./a/../b.js` is normalized to `./b.js`.
- A specifier that does not resolve is left as is. A bare one also prints
  `Could not resolve module specifier`. Absolute paths (`/x.js`) do not
  resolve on disk, so they stay.

On master: 4,533 specifiers are rewritten. 4,527 are bare → relative, 6 are
extensionless relative → `.js` (all in `@a11y/focus-trap`), and 318 of the
rewrites are in literal dynamic imports. No bare specifier is left in the
output, and 16 non-literal dynamic imports are left alone. The builder
printed no `Could not resolve` warnings.

## `import.meta`

Kept everywhere: 416 output files use it, the same 416 as in source.
`transformImportMeta: true` in `polymer.json` **does nothing**.
polymer-project-config's schema has no such key. polymer-build's only
`import.meta` rewrite (`rewriteImportMeta`) is part of the AMD module
transform, which runs only with `js.transformModulesToAmd`, and that is off.
The key is ignored without a warning.

## HTML (`.html`)

Every `.html` file in the output (2 on master: `dist/build.html` and
`@haxtheweb/utils/lib/demo/index.html`) is parsed and serialized again by
parse5: `<!DOCTYPE html>`, `<html><head>` joined onto one line, multi-line
attributes on one line, boolean attributes as `x=""`, trailing whitespace
moved inside `</body>`. Inline module scripts are resolved and printed like
`.js` files. Inline classic scripts are printed by Babel. `<script src>` and
`<link href>` are not rewritten. The stylesheet link in `dist/build.html`
points outside the repo (`../../node_modules/...` from `dist/`) and is not
followed; `base.css` ships through a glob anyway.

## Everything else

Copied byte for byte: 5,483 files (CSS, SVG, JSON, fonts, audio, images,
wasm). `.map` files are excluded only by the `!node_modules/**/*.map` glob.

## Output and chain facts outside the builder

- **The output depends on the previous run.** The builder copies
  `haxcms-elements/lib/hax-elements-registry.json` and
  `i18n-manager/lib/translation-manifest.json` from source. Those source
  files are only regenerated later in the same chain (`hax-elements-discovery`,
  `translation-manifest`), so a run from a checkout whose committed copies
  are stale ships the stale copies; a second run ships fresh ones. On master
  today the two differ (18 tags and 2 HAX elements are missing from the
  committed registries), and `ubiquity-manifest.json` differs with them.
- The `theme-discovery` step runs `theme-discovery.mjs --sync-platforms`,
  which writes `../haxcms-nodejs/src/coreConfig/themes.json` and
  `../haxcms-php/system/coreConfig/themes.json` relative to the clone. So
  `yarn run ubiquity` itself, not only `ubiquity-testing.sh`, writes into
  sibling repositories. Without those siblings it only warns.
- The builder deletes `build/` first. A warm run therefore still rewrites
  every file; only the transform cache saves work.

## What the new tool does differently (decided on haxtheweb/issues#994)

`hax-unbundled-build build` follows every rule above, except where the
maintainer decided otherwise on 2026-11-30:

- **Imports are followed from every file**, glob matches included, so a
  glob-only file's imports ship. On master this adds one file,
  `node_modules/text-vide/dist/index.mjs`, which makes `enhanced-text`'s
  vide mode load from the CDN.
- **HTML has to work the same, not be byte-identical.** Specifiers in inline
  module scripts are replaced; the rest of the file is the source byte for
  byte, with no parse5 re-serialization and no reprint of classic scripts.
  The comparer checks HTML with `htmlEquivalent`: same tags, attributes and
  text, the same program in every script, and the same specifiers.
- **`build/polymer.json` is not written.**
- Nothing is reprinted. A `.js` file is the source with only its changed
  specifiers replaced, and each keeps its own quote character. `.mjs` files
  are still copied unchanged, but their imports are followed.
- Specifiers are found by a lexer (es-module-lexer), not a parser, so syntax
  the old build could not parse (import attributes, static blocks,
  `#x in obj`, top-level await, the regex `v` flag) is resolved like
  anything else instead of shipping unchanged.
- A Node built-in name (`fs`) is left as it is. The old build turned it
  into a path relative to the working folder; nothing on master does this.
  The resolver does not look in `~/.node_modules` or `~/.node_libraries`,
  which `resolve` searched last.
- **`hax-unbundled-build minify` does not keep function or class names.**
  `scripts/terser-build.mjs` used terser's `keep_fnames` and did not mangle
  top-level names; esbuild shortens both. esbuild's `keepNames` would put the
  names back with a helper call per function at runtime, which on the demo
  site cost 3.5% gzipped JS and about 7% JS heap, so it is left off. Code
  that needs a class's name reads its static `tag`, not `constructor.name`
  (haxcms-goggles' "Built on" row does this).

## Warnings on master

`polymer build` printed only Node's `DEP0180` deprecation notice and 5
`[BABEL] Note` lines (files over 500 KB). There were no resolution or parse
warnings.
