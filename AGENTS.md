# AGENTS.md

> **Agents start here (webcomponents monorepo)**
> - Read `llms.txt` in this folder, then the `hax-webcomponent-dev` skill: <https://github.com/haxtheweb/create/blob/main/src/skills/hax-webcomponent-dev/SKILL.md>.
> - Before writing a new element, search the existing ones: `hax wc --search <words>` or `elements-catalog.json` (tag, title, description, package, import path, HAX type, tags). Prefer composing existing elements.
> - Create new elements only with `hax webcomponent <name> --y --no-i` (the global `hax`, never `npx hax`), and run `hax audit` in the element folder before you finish. Never pass `--no-docs` here: every element's build must end with `node ../../scripts/extract-element-docs.mjs --write .` so its `lib/<tag>.docs.json` ships for `<documentation-player>`. After changing an element's properties, HAX settings, slots or events, run `yarn run build` in its folder and commit the refreshed docs data.
> - Never run the ubiquity script and never run a build at the top of this monorepo.
> - Change English strings only; never commit non-English locale files (translations come in a separate rolling PR). See [Internationalization (i18n)](#internationalization-i18n).

This file provides comprehensive instructions for AI coding agents working within the HAX ecosystem. HAX (Headless Authoring eXperience) is a comprehensive web development ecosystem that enables rapid creation of accessible, performant web components and static sites. Follow these guidelines to set up, develop, test, and contribute effectively to HAX projects.

## Ecosystem context (maintained in PRAW)

Shared HAX ecosystem guidance (repo map, pillars, rules, scoped rules, skills) lives in one place,
https://github.com/haxtheweb/praw, and is read from there instead of being copied into each repo:

- Always-on rules and ecosystem index: <https://github.com/haxtheweb/praw/blob/main/WARP.md>
- Rule registry, by Rule ID: <https://github.com/haxtheweb/praw/blob/main/RULES.md>
- Scoped rules: [webcomponents](https://github.com/haxtheweb/praw/blob/main/webcomponents/WARP.md), [HAXcms backends](https://github.com/haxtheweb/praw/blob/main/haxcms/WARP.md), [DDD design system](https://github.com/haxtheweb/praw/blob/main/design-system/WARP.md)
- What HAX is, pillars, and the repo map: <https://github.com/haxtheweb/praw/blob/main/what-is-hax.md>
- Workflow skills: <https://github.com/haxtheweb/praw/tree/main/skills>; interface skills: <https://github.com/haxtheweb/create/tree/main/src/skills>
- Machine-readable index: <https://raw.githubusercontent.com/haxtheweb/praw/main/llms.txt>
- Decision records (each decision, why, and the options rejected): <https://github.com/haxtheweb/praw/blob/main/KNOWLEDGE.md>. The ones for this repo: [architecture and state](https://github.com/haxtheweb/praw/blob/main/KNOWLEDGE.md#architecture--state-management), [web components](https://github.com/haxtheweb/praw/blob/main/KNOWLEDGE.md#web-components), [design system](https://github.com/haxtheweb/praw/blob/main/KNOWLEDGE.md#design-system-ddd--simplecolors) and [build and workflow](https://github.com/haxtheweb/praw/blob/main/KNOWLEDGE.md#build--workflow); read them before changing that behavior
- Work queue: <https://github.com/haxtheweb/issues> (`gh issue list --repo haxtheweb/issues`)
- Prototyping HAXcms itself (whole sites, top bar, edit mode, admin, multipage flows), not a single element: use the [`haxcms-prototype`](https://github.com/haxtheweb/praw/tree/main/skills/haxcms-prototype) skill, which builds on the real system and checks against the haxcms-nodejs UI inventory; single elements stay with `hax-element-demo`
- CLI options: `hax help`, `hax <command> --help`, or `man hax`

## Development Environment Setup

### Issue Management
Before starting any work, check the unified issue queue:
- All HAX ecosystem issues are tracked at `haxtheweb/issues`
- Use GitHub CLI to check issues: `gh issue list`
- Reference existing issues when making contributions

## Setup Commands

- **Install HAX CLI globally**:
  ```bash
  npm install @haxtheweb/create --global
  ```
- **Install project dependencies** (run from the project root; this repo uses yarn and `yarn.lock`):
  ```bash
  yarn install
  ```
- **Start interactive CLI** (for web components or HAXsites):
  ```bash
  hax start
  ```
  - Launches an interactive CLI with ASCII art (via Clack).
- **Start development server** (for HAXsites):
  ```bash
  hax serve
  ```
  - Launches the site in development mode at `http://localhost`.
- **Create a new web component**:
  ```bash
  hax webcomponent my-element --y
  ```
  - Creates a LitElement-based web component with DDD design system and i18n support (commit only its English locale files; see Internationalization below).
  - In a monorepo, places the component in the correct location and inherits settings.
- **Create a new HAXsite**:
  ```bash
  hax site mysite --y
  ```
  - Generates a HAXcms-based static site with templated files.
- **Update HAX CLI**:
  ```bash
  hax update
  ```
- **Alternative usage** (one-time execution without global install):
  ```bash
  npx @haxtheweb/create
  ```
  or
  ```bash
  npm init @haxtheweb
  ```
- **Windows-specific setup**:
  - If issues occur, set a custom npm cache path:
    ```bash
    npm config set cache C:\tmp\nodejs\npm-cache --global
    ```
  - For PowerShell, check execution policy to allow scripts:
    ```bash
    Get-ExecutionPolicy
    ```
    Adjust if needed using `Set-ExecutionPolicy` (see [Microsoft documentation](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.security/set-executionpolicy?view=powershell-7.4)).

## Code Style & Standards

### JavaScript-Only Architecture
- **Language**: Pure JavaScript with LitElement for web components
- **NO TypeScript**: HAX strictly avoids TypeScript to eliminate compilation requirements. `yarn lint:rules` and the `rule-checks` workflow fail on any `.ts`, `.tsx`, `.mts` or `.cts` source under `elements/` (`.d.ts` declarations are fine)
- **Unbundled Approach**: Components ship as native JS/HTML/CSS for maximum compatibility
- **Third-party Libraries**: When using libraries written in TypeScript, always import the pre-compiled JavaScript distribution

### JavaScript Standards
- **Global References**: Use `globalThis` instead of `window` for consistency across environments
- **Formatting**:
  - Use single quotes (`'`)
  - Avoid semicolons where possible
  - Prefer functional programming patterns
  - Use Prettier for consistent formatting
- **ES Modules**: Use standard ES6 import/export syntax
- **License header**: every `.js` source file under `elements/<name>/` starts with the Apache-2.0 header `hax webcomponent` writes (`Copyright <year> The Pennsylvania State University` and `@license Apache-2.0, see LICENSE for full text.` in a leading `/** */` block; a contributor's own Copyright line, where present, stays as a second line). The `license-check` workflow and `yarn precheck` fail when any file lacks it; tests, demos, generated files and the third-party code listed in `THIRD_PARTY` (scripts/license-header-check.mjs) are exempt. See CONTRIBUTING.md, "License header".
- **Modern JavaScript**: Use any syntax the build target supports (Chrome 126, Edge 126, Firefox 128, Safari 17.5; see [BROWSER-SUPPORT-MATRIX.md](BROWSER-SUPPORT-MATRIX.md)), including optional chaining (`?.`) and nullish coalescing (`??`). The release build is esbuild, which handles them natively; Baseline still governs built-ins and Web APIs (below)
- **HTML sinks**: an element never writes its own properties, attributes, data or fetched text as HTML unsanitized. Use `textContent` for text, or run the value through `sanitizeHTMLString` (`@haxtheweb/utils/lib/sanitize.js`) before `innerHTML`, `insertAdjacentHTML`, `unsafeHTML` or a `.innerHTML` binding. ESLint enforces this (`haxtheweb-html/unsanitized-html-sink`, `scripts/eslint-rules/html-sinks.mjs`) with no suppressions-file baseline. A sink that is safe for a reason the rule can't see (an inert `<template>` or inert document, the element's own static template, values escaped field by field) gets an inline `// eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- <why it is safe>`; never add this rule to `eslint-suppressions.json`.
- **URL sinks**: a link, form target, frame source or page address that is not fixed goes through a URL guard first: `sanitizeURLValue(value, "")` from `@haxtheweb/utils/lib/url.js` (`sanitizeEmbeddableURL` for frames, `safeNavigateHref` for navigation), so `javascript:` never gets there. ESLint enforces this (`haxtheweb-url/unsanitized-url-sink`, `scripts/eslint-rules/url-sinks.mjs`) on `.href` / `.action` / `location` / `open()` / `setAttribute("href")` and on `href`, `action`, `formaction`, frame `src` and `object data` bindings in `html` templates; a fixed start like `/`, `#` or `https://` also passes. Sinks that predate the rule are in `eslint-suppressions.json`, which only shrinks. Those guards are CodeQL sanitizers too: the model pack in `.github/codeql/extensions/haxtheweb-sanitizers/` tells code scanning (and `yarn codeql`) about them, so a guarded link is not reported as `js/xss` or an open redirect. A new guard function gets a row there; `scripts/test/eslint-url-sinks.test.mjs` fails when a row names a function that no longer exists.
- **Link properties**: a template never binds an element's own link property (`link`, `homeLink`, `licenseLink`, `authorWebsite`, `file`, `slug` and the like) straight to `href`. Pass it through `sanitizeURLValue(value, "")` so `javascript:` never reaches a link. `node scripts/rule-checks.mjs link-hrefs` (in `yarn lint:rules` and the rule-checks workflow) fails one that does not, with no baseline.
- **No bindings inside `<style>`**: in an `html` template never write `${...}` inside the text of a `<style>` element. Lit SSR cannot render it and the element throws on a server. Set a CSS custom property (style attribute on a wrapper, or on the host) and keep the style text static. `yarn lint:html-templates` fails on new ones.
- **CSS template literals**: Never write a backtick (`` ` ``) character inside a `css` comment block (or anywhere else in a LitElement `css\`...\`` tagged template), including in prose like "don't" or "it's". A stray backtick terminates the template literal early and breaks the build/parse.

### Browser support and outside guidance
- **Browser Support:** Current and previous evergreen browsers. Baseline Widely available features without fallbacks; Baseline Newly available features behind feature detection with a working plain path; no polyfills.
  - Limited availability features need a reason in the PR plus the same feature detection (`'x' in obj`, `CSS.supports()`, `@supports`). Do not add a dependency only to fake a platform feature.
  - `yarn lint` warns on JS built-ins and Web APIs that are not Widely available (`baseline-js/use-baseline` in `eslint.config.mjs`), and a pull request may not add more of those warnings to a file (`yarn lint:baseline-apis`, enforced in the build workflow); [BROWSER-SUPPORT-MATRIX.md](BROWSER-SUPPORT-MATRIX.md) says how to mark a deliberate exception. Rule: `4e0800ef-32ff-42dc-83f0-bbb953d97554`.
- **HAX rules win over outside guidance.** [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) (MWG) and similar agent guidance are advice. Where they conflict with a rule in this file or in PRAW, follow the HAX rule and say in the PR which advice you set aside. Known conflicts:
  - `globalThis`, not `window`
  - explicit `.js` paths for HAX's own imports (`@haxtheweb/*` and relative); third-party bare imports are fine
  - no native `alert()` / `confirm()` / `prompt()`
  - authored `http` links and resources keep working: no CSP or upgrade that breaks them
  - site pages stay embeddable: no `frame-ancestors` / `X-Frame-Options`
  - DDD tokens over raw values
  - no front-end API change (attributes, usage, existing labels) on authorable elements in the name of modernizing
  - Rule `f54de8cb-0b65-4f50-98e6-43e8c2ebc4c7`; triage table and how to run MWG at its pinned version: <https://github.com/haxtheweb/praw/blob/main/webcomponents/MODERN-WEB-GUIDANCE.md>
- The weekly `legacy-scan` report ([`.github/workflows/legacy-scan.yml`](.github/workflows/legacy-scan.yml), `yarn legacy-scan`) lists older patterns MWG has a deterministic rule for. It is a hint list, not a to-do list; the two points above decide what is worth changing.

### Browser settings
- **Every setting a browser remembers lives in one place**: `@haxtheweb/utils/lib/user-preferences.js` (`readPreference`, `writePreference`, `readPreferenceEntry` / `writePreferenceEntry` for one entry per video, person or panel). It keeps them in the user-scaffold profile (`profile.preferences`), announces each change as `hax-preference-changed`, and My Settings (the user menu and Merlin, on the dashboard and in the editor) lists them under Saved on this browser, each with Clear, next to Privacy. Name a new setting in `HAX_PREFERENCES` there, with any old localStorage key it replaces, so nobody loses a choice. Never add an element's own localStorage key for a preference.
- What stays outside it: the sign-in token, learner progress and checklist ticks (they clear with My learning), wizard state and editor data. `node scripts/rule-checks.mjs preference-keys` (in `yarn lint:rules` and the rule-checks workflow) fails a new localStorage write; the ones that stay are in `scripts/preference-keys.baseline.json`, which only shrinks (haxtheweb/issues#3454).

### Design System Integration
- **DDD System**: All components MUST adhere to the DDD (Design, Develop, Deliver) design system
  - Location: `elements/d-d-d` in the webcomponents repository
  - Use DDD for fonts, colors, padding, spacing, margins, and other design tokens
  - Inherit from `DDDSuper` class for automatic DDD integration
  - Reference `.dddignore` file to exclude irrelevant files during audits

### Color scheme
- **An element inherits the page's color scheme.** DDD sets `color-scheme` on the page (`light dark`, or `only light` / `only dark` when the site picks one), so `light-dark()` in an element resolves against the site. Never declare `color-scheme: light dark` on an element's `:host` (or anything inside it): that follows the system instead, and a light site on a dark system gets dark-mode text on a light page. Themes (a class that reaches `HAXCMSLitElementTheme`) and `:root` / `html` rules are the only places that set it; admin UI follows HAX UI with `color-scheme: var(--hax-ui-color-scheme, inherit)` (`HaxUiAdminScheme` in `@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js`). `node scripts/rule-checks.mjs color-scheme` (in `yarn lint:rules` and the rule-checks workflow) fails one, with no baseline.

### Instructional blocks
- **An instructional element that stands as a block draws the DDD block frame**: import `DDDBlockStyles` (and `renderDDDBlockHeader` for a header) from `@haxtheweb/d-d-d/lib/DDDBlock.js` and put `class="ddd-block"` on its root, or extend a base class that does (`QuestionElement` in `multiple-choice/lib/` gives every question type the frame). Content scale is for what readers see, HAX UI for admin surfaces, and the DDD block for activities, so every quiz, player and activity looks and reads the same. `DDDBlockStyles` also puts the Padding setting inside `.ddd-block`; an element that draws another frame names it with `dddFramePadding(".card")` from `@haxtheweb/d-d-d/lib/DDDFrame.js` (padding on the host lands outside the frame and looks like margin), and one that offers Type settings but fixes its own text sizes hands them down with `dddTypeSettings` from the same file.
- Applies to elements whose HAX schema tags them `Instructional`. Inline helpers set `inlineOnly` (footnotes, terms, math) and draw no frame; anything else that should not have one is listed in `BLOCK_EXEMPT` in `scripts/rule-checks.mjs` with the reason. `node scripts/rule-checks.mjs ddd-block` (in `yarn lint:rules` and the rule-checks workflow) fails a new instructional block without the frame.

### Admin fields
- **Every field in admin chrome is a `simple-fields-field`** (app-hax, HAXcms core UI, the editor, outline-designer, the character builder): text, search, select, textarea, checkbox and radio. Style it with `HaxUiAdminSimpleFields` from `@haxtheweb/d-d-d/lib/HaxUiAdminControls.js` (`class="hax-ui-simple-field"`, add `compact` for a 32px toolbar field) and read changes from its `value-changed` event (`e.detail.value`; it also fires for the value it was rendered with, so set state from it rather than toggling). Never hand-draw `<input>`, `<select>` or `<textarea>` there: a native control styled per element is how white-on-white dark mode bugs slip in. Hidden and file inputs are the only exceptions.
- `yarn lint:hax-ui-admin` reports a hand-drawn field as `raw-field`, and new ones fail `yarn precheck` and CI. The fields that predate the rule are listed in `scripts/hax-ui-admin-contract.baseline.json`; convert them when you touch those files, then run `node scripts/hax-ui-admin-contract-check.mjs --update-baseline`.

### Demo media
- **What a demo insert puts on a page comes from HAX.** Images, audio, video and 3D models in a `demoSchema` (and anything element code inserts on its own, like an "add image" button) point at `cdn.hax.cloud`, never a third-party or placeholder service: those break without notice (loremflickr did, and took flash-card's keyword image with it). Use the shared placeholders in `elements/d-d-d/lib/demo-media/` (`https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/d-d-d/lib/demo-media/<file>`), or ship a very small asset in the element's own `lib/`. Name today's file; HAX swaps in the Future Traveler's active era version on insert (`era-demo-media.js`). The SVGs are generated (`node scripts/generate-demo-media.mjs`), never hand-edited. Elements that exist to embed one service (YouTube, Spotify) list it in `DEMO_MEDIA_EMBEDS`. `node scripts/rule-checks.mjs demo-media` (in `yarn lint:rules` and the rule-checks workflow) fails anything else.

### Component Architecture
- **HAX Properties**: Include `haxProperties` in web components for HAX compatibility (use `--writeHaxProperties` flag)
- **Field order in a block's form**: in `settings.configure` put the main content first, then media with its alternative text directly below, then links, then behavior, then look. A required field belongs in `configure`, never `advanced`. In a list of answers the answer comes before Correct. The editor builds the Design group itself from `designSystem` and moves `accentColor` into its Colors, so do not add look settings for that; the tray also adds the shared Developer fields (class, id, schema) and skips any the block already declares.
- **Theme Development**: HAXcms themes should extend `HAXCMSLitElement` class
- **File Structure**:
  - Web components: Place source files in `src/` or `lib/` directories
  - HAXsites: Pages in `pages/`, themes in `theme/`, assets in `assets/`
  - Monorepo: Each component gets its own directory in `elements/`

### Naming Conventions
- **Web Components**: Use hyphenated names (e.g., `my-element`)
- **Package Names**: Match component/site name in `package.json`
- **CSS Classes**: Follow BEM methodology when not using DDD tokens

### Internationalization (i18n)
- Use the provided i18n wiring for web components (automatically included with `hax webcomponent`): put user-facing strings in `this.t` and HAX editor labels in `lib/<tag>.haxProperties.json`, never hard-coded in templates.
- **Locale URLs name the English file**: point `localesPath` at `new URL("./locales/<tag>.en.json", import.meta.url).href + "/../"` (from `lib/`, `../locales/<tag>.en.json`), for both `registerLocalization` and the `i18n-manager-register-element` event. Never `new URL("./locales/", ...)` (the folder) or a language file the element does not commit: bundlers using `@web/rollup-plugin-import-meta-assets` fail on both (EISDIR / ENOENT). The `"/../"` lands back on `locales/`, so the runtime fetch is the same. `yarn lint:locale-urls` checks it in `yarn precheck` and CI (haxtheweb/issues#3402).
- **`_t` is reserved**: I18NMixin and the i18n-manager keep an element's English strings in `this._t` (and its bookkeeping in `__i18n*` names). Never use `_t` for an element's own property, field, method or state; adding English defaults with `this._t = { ...this._t, ...more }` is the one allowed write. ESLint reports the rest (`haxtheweb-i18n/reserved-t`, `scripts/eslint-rules/i18n-reserved.mjs`).
- **Feature PRs change English source strings only**: `this.t`, `lib/*.haxProperties.json`, and `locales/*.en.json`. Never add, edit, rename or delete any other locale file (`elements/*/locales/<namespace>.<lang>.json`, including `<tag>.haxProperties.<lang>.json`), even when the `hax-i18n-translate` skill or a scaffold suggests it.
- The `locale-guard` check ([`.github/workflows/locale-guard.yml`](.github/workflows/locale-guard.yml)) warns on any PR that touches a non-English locale file (it does not block merging). If it warns on your PR, revert those files and keep only the English changes.
- Translations arrive in one rolling PR from the `chore/nightly-translations` branch, which translates new or changed English strings and stubs and translates new elements ([haxtheweb/issues#3262](https://github.com/haxtheweb/issues/issues/3262)). That PR comes from an optional AI-assisted scheduled task, not from CI: nothing in CI needs an AI to run, and English-only elements work until they are translated.
- **Reworded English is retranslated, not just missing strings**: `scripts/translation-sources.json` holds a hash of the English each translation was made from. Only the translation pass changes it. A pass starts with `yarn translation-sources` (`--json` for a tool), which lists strings whose English was reworded since; translate those along with the missing ones, then run `yarn translation-sources --record` and commit the file. A string stays listed until every language has new text. When the old translations still fit (a typo or punctuation fix), use `--record --keep <namespace>:<key>`. In a feature PR the list is expected and never blocks. In a `.haxProperties.<lang>.json` file every settings entry names the `property`, `attribute` or `slot` it translates; one without a name is matched by position, so inserting a setting shifts its label onto the wrong field, and the script reports it.
- New elements made with `hax webcomponent` must not include non-English locale files. Delete any the scaffold created before committing.

## Build System & Testing

### Build Process Understanding
The HAX ecosystem uses a sophisticated build pipeline optimized for unbundled JavaScript delivery:

1. **Gulp**: Handles asset compilation and processing
2. **Prettier**: Ensures consistent code formatting  
3. **CEM (Custom Elements Manifest)**: Generates `custom-elements.json` for component metadata
4. **Lerna**: Manages monorepo dependencies and publishing
5. **No TypeScript Compilation**: Pure JavaScript workflow eliminates build complexity

### Build Commands
- **Standard build** (from component root):
  ```bash
  yarn run build
  ```
  - Compiles assets, formats code, generates custom-elements.json
  - **CRITICAL**: Always run this after changes to HAXCMSLitElement themes
  - Do NOT manually edit `custom-elements.json` - it's auto-generated

- **Development build with watching**:
  ```bash
  yarn run dev
  ```

### Testing Instructions

- **Run tests** (from project or component root):
  ```bash
  npm test
  ```

- **Poll, don't sleep**: a test waits for the condition it needs (`waitUntil`, an event, `el.updateComplete`), never a fixed `aTimeout(n)`, `new Promise((r) => setTimeout(r, n))` or `waitForTimeout(n)`. `yarn lint:rules` and the `rule-checks` workflow fail when a test file gains one; sleeps that predate the rule are in `scripts/test-sleeps.baseline.json`, which only shrinks (after removing some, run `node scripts/rule-checks.mjs test-sleeps --update-baseline`).

- **Test IDs are a contract with scripts** (praw RULES.md `85995bb2`, haxtheweb/issues#3478): Playwright tests and the tutorial video scripts find controls with `getByRole` first; a control with no stable accessible name (a label that changes, like Save/Saving, or one shared confirm button), a repeated control or a drag target gets a `data-testid`. Name it `<element>-<control>` in kebab-case, never translated, only inside shadow DOM or app/admin UI (never on the host or light DOM of an authorable element), and write each one once per element. Renaming or removing one is a breaking change for the scripts. `node scripts/rule-checks.mjs test-ids` (in `yarn lint:rules`) fails a test ID that breaks the naming or repeats in a file.

- **Monorepo testing**:
  ```bash
  npm run test --filter <component_name>
  ```
  - Tests specific component in monorepo
  - Use Lerna for more complex filtering

### DDD Compliance Auditing
- **Audit web components for DDD compliance**:
  ```bash
  hax audit
  ```
  - Checks CSS and structure against DDD design system standards
  - Ignores files listed in `.dddignore`
  - Run from component root for accurate results
  - **Required** before submitting theme components

### Code Quality
- **Linting**:
  ```bash
  npm run lint
  ```
  - Runs ESLint on `elements/`. ESLint errors fail CI (the build workflow), so fix them before you push; warnings do not fail. Existing `==` comparisons are recorded in `eslint-suppressions.json` and do not count
  - Prettier and Stylelint run in `yarn precheck` and CI; the CI Prettier check is advisory

- **Fix issues automatically**:
  ```bash
  npm run lint:fix
  ```

### Example `.dddignore` Template
```plaintext
/node_modules
/dist
/build
/public
/test
/.github
/.vscode
/.idea
/locales
LICENSE
.dddignore
.editorconfig
.gitignore
.npmignore
*.md
*.yml
*.json
*.png
*.svg
```

## Pull Request Instructions

- **PR Title Format**: `[<project_name>] <Descriptive Title>`
  - Example: `[my-element] Add dynamic property binding`
- **Pre-commit checks**:
  - Run `yarn precheck` before every push or PR. It runs the Prettier, Stylelint, ESLint and DDD token checks CI runs, plus a CodeQL security scan, on the files you changed. Fix everything it reports and re-run until it passes (`yarn precheck:fix` auto-fixes formatting and fixable lint). A Claude Code hook in `.claude/` blocks `git push` and `gh pr create` until it passes.
  - **CodeQL must pass on the first push.** Install the CodeQL CLI once with `yarn codeql:install` (agents: do this at the start of any session that will push). `yarn codeql` scans the element folders you changed with the same query suite and `paths-ignore` as the CodeQL PR check, in about a minute, and reports only alerts in files you changed. Fix every alert it reports by changing the code, not by suppressing it; never use `Math.random()` for ids or anything a rule treats as security-sensitive, and use linear-time regexes and full (not single-pass) sanitization. CI still scans the whole repo and is the source of truth.
  - **Don't add dead code.** We don't tree shake, so everything in a shipped file reaches the browser. Don't eagerly `import` an element your file never renders (the autoloader defines tags content uses), don't leave `_private` methods nothing calls, and don't ship unminified vendor copies next to the `.min.js` you load. `yarn precheck` runs `yarn lint:dead-code` on your changed files (advisory, baselined); fix what it reports rather than baselining it.
  - Run `npm test` to ensure all tests pass.
  - Run `yarn lint` to verify code style. ESLint errors fail CI.
  - **Element `dependencies` are runtime only.** Babel, Rollup, the dev server and test runner, lerna, lint-staged, the HAX CLI and other build/test tooling go in `devDependencies`; every site that installs the element from npm installs its `dependencies`. `yarn precheck` and CI enforce this (`yarn lint:runtime-deps`).
  - Run `hax audit` for web components to confirm DDD compliance.
- **Commit Guidelines**:
  - Use clear, descriptive commit messages (e.g., "Add i18n support to my-element").
  - Include relevant changes to tests or documentation.
- **HAXsite PRs**:
  - Test locally with `hax serve` to verify page rendering.
  - Ensure new pages or content updates align with `site.json` and JSON Outline Schema.

## Security Considerations

- **Security Audits**: For recurring security audits of this repo, start with `SECURITY-AUDIT.md` — it defines the read order, scope, commands, regression guards, and reporting convention
- **Dependencies**: Keep dependencies updated before running `yarn install`
- **Sensitive Data**: Avoid committing API keys or sensitive data to `package.json`, `site.json`, or public files
- **Site Imports**: Validate source URLs when using `--import-site` to prevent malicious content
- **File Permissions**: Ensure scripts have correct execution permissions (`chmod +x script.sh`)
- **Component Security**: Sanitize user inputs in custom components
- **Schema Validation**: Validate against JSON schemas before processing content
- **Library Security**: Only import from trusted, well-maintained JavaScript distributions

## Troubleshooting Common Issues

### Build Failures
- **Missing custom-elements.json**: Run `yarn run build` from component root
- **DDD Audit Failures**: Check `.dddignore` and fix CSS token usage
- **Lerna Issues**: Run `lerna clean && lerna bootstrap`

### Development Environment
- **CLI Not Found**: Ensure `@haxtheweb/create` is globally installed
- **Permission Errors**: Check file permissions and ownership

### Component Issues
- **Theme Not Loading**: Verify HAXCMSLitElement inheritance and build process
- **DDD Tokens Missing**: Import DDD properly and use CSS custom properties
- **HAX Integration**: Ensure `haxProperties` are defined correctly
- **Library Import Errors**: Verify you're importing JavaScript distributions, not TypeScript sources

### Performance Issues
- **Slow Loading**: Check for unnecessary dependencies or large imports
- **Bundle Size**: HAX's unbundled approach should keep individual files small
- **Memory Usage**: Monitor component lifecycle and cleanup

---

*This AGENTS.md file is maintained across all HAX ecosystem repositories to ensure consistent development experience regardless of entry point.*

## Monorepo (Lerna)

```bash
# Run command across all components
lerna run build

# Release the elements (maintainers only). `yarn run ubiquity-ready [x.y.z]`
# lists the steps below in order, marks what is done and names the next one.
# If ubiquity-publish stops, it prints the fix and the line that picks it up
# again (UBIQUITY_RESUME=<repo> yarn run ubiquity-publish).
# It waits up to UBIQUITY_WAIT seconds (default 7200) for npm to serve a publish;
# npm can take most of an hour for haxcms-nodejs, so never publish again to hurry it.
# One version everywhere, then the publish workflow puts whatever is missing on
# npm (re-runnable; approve the run it links to)
yarn run release-version 26.11.0
yarn run release-publish-ci

# Add dependency to specific component
lerna add package-name --scope=@haxtheweb/component-name
```

## Community & Support

- **HAX Community**: Run `hax party` for involvement opportunities
- **Discord**: https://discord.gg/aCGxmRHEJP
- **Issue Reporting**: Use `haxtheweb/issues` or GitHub interface
- **Goggles**: Merlin's "Contribute with the goggles" (in the editor, the sites dashboard and on every public HAX site) is how people report bugs and ideas: the Flag lens points the report at the element, with a screenshot
- **Documentation**: Run `man hax` (Linux/macOS) for comprehensive CLI docs
- **Educational Resources**: Complete documentation at https://haxtheweb.org/
