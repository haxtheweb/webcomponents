# Security Audit Playbook — webcomponents monorepo

Entry point for recurring security audits of this repo. One of five HAX repos audited on a regular cycle (`create`, `haxcms-nodejs`, `webcomponents`, `haxcms-php`, `HAXiam`) — see the project-specific rule in the PRAW rule registry (`haxtheweb/praw` `RULES.md`).

## Read order (do this first)

1. `AGENTS.md` — monorepo layout, per-element test commands, build restrictions
2. "Security invariants" below: the rules every element keeps. They are the committed record; there is no checked-in findings report and PR lists are not the record either. Inline `// security (...)` comments mark where a rule is enforced and each element's own test suite keeps it true.
3. `SECURITY.md` — disclosure policy (private advisory at `haxtheweb/issues`, never public issues)

## Scope

- `elements/**` first-party source only. Vendored `lib/` bundles (`latex2html5`, `mammoth`, `openseadragon`, `xlsx`, …) are supply-chain context to track upstream, not audit targets
- Hardcoded secrets/keys; SRI/CSP posture is informational for a component library

## Security invariants

The rules every element keeps. A fix that introduces a new class of rule adds a line here in the same PR; a change that weakens one needs a matching test change. The shared helpers live in `@haxtheweb/utils` (`elements/utils/lib/sanitize.js`, `safe-html.js`, `url.js`).

- **DOM sinks (`JS-XSS`):** anything that reaches `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `createContextualFragment` or `document.write` from remote, author, clipboard, microservice or stored-page data passes `sanitizeHTMLString()` / `sanitizeHTMLForImport()` / `sanitizeNodeTree()` first, and is parsed in an inert document, never a live `div`. This covers the editor paste path, editor insert sinks and the public site-builder render path, not only save time. A block built from a tag name (`haxElementToNode`, `haxInsert`) is never `script` or another content-unsafe tag (`isUnsafeContentTag()`), since an element made with `createElement` runs once connected whatever its content went through. Every sink in `elements/**` either passes a `sanitize*()` call the `haxtheweb-html/unsanitized-html-sink` lint rule can see, or carries an inline `eslint-disable-next-line ... -- <why>` exemption naming why it is safe; the rule has no suppressions-file baseline
- **Text stays text:** text read with `innerText` / `textContent`, typed into a form or taken from an attribute is written back with `textContent`, never as markup; an element's own template interpolates author values only through an escape helper
- **CSS values:** an attribute written into a `<style>` block or `style` attribute passes a CSS-value check (plain value characters and `CSS.supports`); `<style>` text is set with `textContent`, so a `</style>` in it can't start markup
- **No `<link>` in content:** the sanitizer removes every `<link>` (stylesheets, preloads, prefetches); themes and elements add their own to the document head. `style` attributes and `<style>` stay, because authored content uses them
- **Parse differences:** sanitizing parses with scripting off and the sinks parse with it on, so `<noscript>` (the one element the two read differently) is removed with its contents, in `<template>` content too; nothing the sanitizer returns may change meaning when it is parsed again
- **Script-capable gadgets:** `<html-block allowscript>` takes effect only behind an explicit platform opt-in; `<demo-snippet>` sanitizes what it stamps unless `unsafe-scripts` is set; `<template>` contents are preserved only for `code-sample`-style display
- **Dynamic code loading:** `import()` of a URL taken from data (app store, docs JSON, registry) is same-origin, under `WCGlobalBasePath`/`WCGlobalCDNPath`, or on the HAX CDN allow-list unless the app store opts in; the same holds for a library an element loads into a frame of this origin or page (`monaco-element`'s `lib-path`, `h5p-element`'s `h5plibpath`, `future-traveler-ar`'s `wasm-path`: `safeLibraryURL` in `utils/lib/url.js`, http(s) only, never `data:`/`blob:`; a refused value falls back to the default); third-party CDN scripts are version-pinned and carry SRI where the host supports it
- **Loader globals:** a loader global (`WCGlobalBasePath`, `WCAutoloadBasePath`, `WCGlobalCDNPath`, `WCGlobalRegistryFileName`, `__appCDN` and the rest of the list in `scripts/magic-script/cache-check.js`) is never an element of the page: a browser answers `globalThis.<name>` with the element that has that id or name whenever the page has no property of that name, so `build.js`, `build-haxcms.js` and `@haxtheweb/dynamic-import-registry` (`claimLoaderGlobals`) make each name the page's own property before anything reads it, dropping an element, a collection or a frame's window and keeping what the page set; a base path the loaders use is text or a `URL`; `scripts/test/magic-script.test.mjs` and the dynamic-import-registry tests hold it, and the backends keep these names out of stored ids (`clobberGlobals`)
- **URLs (`JS-URL`):** `safeNavigateHref()` / `hasUnsafeURLProtocol()` / `safeRedirect()` before any navigation or `href`/`src` assignment; `?format=` and redirect targets are allow-listed; `javascript:`, `vbscript:` and non-image `data:` are stripped from every `*src/*href/*url/*link/*website` attribute (and `file`, `slug`) including custom-element ones; a template that binds an element's own link property to `href` passes it through `sanitizeURLValue()` (`node scripts/rule-checks.mjs link-hrefs` fails one that does not); every other URL sink (`.href`, `location`, `open()`, `setAttribute("href")`, form, frame and object bindings) goes through a URL guard, which ESLint's `haxtheweb-url/unsanitized-url-sink` enforces for new code (sinks that predate the rule are listed in `eslint-suppressions.json`, which only shrinks: clear a file's entry when you touch its links) and CodeQL treats as a sanitizer (`.github/codeql/extensions/haxtheweb-sanitizers/`); link, redirect and banner URLs read from `site.json` (page `linkUrl`, theme and author links) and from site-view records pass the same guard where they are used; a server-root path stays on this origin (leading slashes and backslashes collapse to one, so `//host` is never another host)
- **Text interpolation:** author or URL text goes into the DOM via `textContent`/`createElement`, into selectors via `CSS.escape()` (with try/catch around `location.hash`), and into URLs via `encodeURIComponent`; never into a template string that becomes `innerHTML`; a value written into the text of a script (a frame's bootstrap) is a JSON literal (`JSON.stringify`, `Number`, `!!`), never spliced inside quotes
- **Messaging (`JS-MSG`):** `postMessage` `targetOrigin` never falls back to `"*"`; receivers check `event.source` and `event.origin` (an element talking to its own frame accepts only that frame's window); third-party badge/embed HTML runs in a sandboxed opaque-origin iframe; an authored build that is code (`unity-webgl`) runs the same way (`sandbox="allow-scripts allow-pointer-lock"`, never `allow-same-origin`): the element fetches the files as bytes from an http(s) path and hands them over a `MessageChannel` whose port the frame posts to the parent's exact origin, so nothing from the build runs in the page
- **Storage (`JS-STORAGE`):** JWTs are never written to `localStorage`/`sessionStorage`; the HttpOnly refresh cookie is the persistence
- **Registry integrity:** `MicroFrontendRegistry` items are frozen after `define()`; per-service tokens are scoped so the JWT never leaves the HAXcms origin
- **Supply chain:** `yarn.lock` entries carry `integrity` and no `http://` resolves; Actions are SHA-pinned with `contents: read`; every `actions/checkout` sets `persist-credentials: false`; the CLA allowlist names accounts exactly (GitHub App bots by their `[bot]` suffix, no prefix patterns); npm publish is manual with `--provenance`

## Commands

```bash
yarn audit                                       # dependency advisories
cd elements/<element-name> && npm test           # per-element suite (verify fixes against it)
npm run test --filter <element-name>             # filtered monorepo run
```

Never run a build at the repo root.

## Regression guards (must stay green)

- The affected element's own test suite — every past fix was verified this way (e.g. `elements/cms-hax`, `elements/editable-table`)
- New sink hardening gets a test asserting sanitized output

## Reporting convention

- One `security/<topic>` branch and PR per fix (never one giant PR); findings, severities and anything deferred live in the PR description or the private advisory, never in committed files; the committed record is the rule, not the finding
- Mark the code that enforces a rule with an inline `security (<rule>)` comment using the rule families above (`JS-XSS`, `JS-URL`, `JS-MSG`, `JS-STORAGE`); a fix that introduces a new class of rule adds a line under "Security invariants" in the same PR
- Report vulnerabilities via `SECURITY.md` (private advisory), never public issues
