# Contributing

> **New to the HAX ecosystem?** Start with the [ecosystem-wide developer onboarding](https://github.com/haxtheweb/issues/blob/master/CONTRIBUTING.md) — it covers prerequisites, cloning the core repos, and getting a local environment running. The guide below is specific to the webcomponents monorepo.

- [Contributing](#contributing)
  - [What is HAX and this Project?](#what-is-hax-and-this-project)
  - [Getting Started](#getting-started)
    - [Prerequisites](#prerequisites)
    - [Install: w/ Dev Containers](#install-w-dev-containers)
    - [Install: w/ Bash script (supporting Git Bash/WSL/macOS/Linux)](#install-w-bash-script-supporting-git-bashwslmacoslinux)
    - [Windows Support](#windows-support)
    - [Manual Install](#manual-install)
    - [First-time Setup Verification](#first-time-setup-verification)
  - [Finding Issues to Work On](#finding-issues-to-work-on)
  - [Development Workflow](#development-workflow)
    - [Working on Web Components](#working-on-web-components)
    - [Code Standards](#code-standards)
  - [Common Issues](#common-issues)
  - [Communication](#communication)
  - [GitHub workflow](#github-workflow)
  - [Opening a Pull Request](#opening-a-pull-request)
  - [Code Review](#code-review)
  - [Best practices](#best-practices)
  - [Testing](#testing)
  - [Security](#security)

HAX is open source, but many of the people working on it do so as their day job.
In order to avoid forcing people to be "at work" effectively 24/7, we want to establish some semi-formal protocols around development.
Hopefully, these rules make things go more smoothly.

As a potential contributor, your changes and ideas are welcome at any hour of the day or night, weekdays, weekends, and holidays.
Please do not ever hesitate to ask a question or send a pull request.

## What is HAX and this Project?

HAX is an authoring experience that enables rapid creation of fast, static websites. This webcomponents monorepo contains reusable web components built with [Lit](https://lit.dev/) that power the HAX ecosystem. These components work standalone or as part of the broader HAX authoring platform.

**Key Technologies:**

- **Lit** - Modern web components library
- **Lerna** - Monorepo management
- **Yarn** - Package management
- **Node.js** - Runtime environment
- **Web Components** - Standards-based component architecture

This project contains 200+ web components in the `elements/` directory, each designed to be lightweight, accessible, and framework-agnostic.

## Getting Started

### Prerequisites

Before setting up your development environment, ensure you have:

- **Git** or **GitHub Desktop** for version control
- A **GitHub account** for submitting contributions

### Install: w/ Dev Containers

Our project follows the [Dev Container specification](https://containers.dev/implementors/spec/) to provide a consistent, UX-focused experience across operating systems. The container isolation ensures that users on Windows, macOS, and Linux can all develop with the same curated environment. <u>If</u> you're interested in **Dev Containers** (but want a more personalized setup), follow along these general steps:

1. Install [Docker](https://docs.docker.com/get-started/get-docker/) (or another container runtime)
   - **Dev Containers** are broadly supported across OCI-compliant runtimes like Docker, [Podman](https://podman.io/docs/installation), and [OrbStack](https://docs.orbstack.dev/quick-start).
2. Install the [Dev Containers](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers) extension for **VS Code**
   - Open **VS Code**, then select **Install Recommended Extensions**
   - Accepting the alert will automatically download this with other helpful extensions
3. Afterwards, another alert will pop up in the **bottom right** corner of **VS Code**
   - Select **Reopen in Container**

Wait a few minutes for your **Dev Container** to be built, then you're ready to go!

Otherwise, please check out the [Quick install](README.md#getting-started) section in our README. This is a full, step-by-step walkthrough of a **Dev Container** installation (using simple applications and sane defaults)!

### Install: w/ Bash script (supporting Git Bash/WSL/macOS/Linux)

```bash
curl -fsSL https://raw.githubusercontent.com/haxtheweb/webcomponents/master/scripts/haxthewebme.sh -o haxthewebme.sh && sh haxthewebme.sh
```

### Windows Support

[Docker](https://docs.docker.com/desktop/setup/install/windows-install/), [Git Bash](https://git-scm.com/install/windows), or [Windows Subsystem for Linux (WSL)](https://learn.microsoft.com/en-us/windows/wsl/install) are recommended for the best cross-compatibility with HAX's developer tooling. We also support **PowerShell** for Windows contributors, although certain utilities may experience instability.

#### Windows Developer Mode

The monorepo uses symlinks in many parts of its local environment. This allows us to emulate the functionality of a live HAXsite without running the full system. On Windows, symlinks normally require running the shell as _Administrator_.

Enable **Developer Mode** to remove this _Administrator_ requirement for common development tasks. Start by opening your **Windows Settings**:

- On Windows 10: Update and Security -> For developers -> Developer Mode
- On Windows 11: System -> Advanced -> For developers -> Developer Mode

#### Install: w/ PowerShell script (Windows)

```powershell
irm https://raw.githubusercontent.com/haxtheweb/webcomponents/master/scripts/haxthewebme.ps1 | iex
```

### Manual Install

_Notice: You will need to use [Node](https://nodejs.org/en/) version 6.0 or higher. Verify that you have yarn enabled — if not [install yarn globally](https://yarnpkg.com/lang/en/docs/install/). These web components are written in [ES6](https://tc39.es/ecma262/) and build routines compile to es5 to encompass legacy browsers._

1. **Install Node.js**

   Visit [nodejs.org](https://nodejs.org/), then install **Node.js version 22.0** or higher
   - We recommend **fnm** as a cross-platform Node.js manager

2. **Fork and Clone the Repository**

   ```bash
   # Fork the repo on GitHub, then clone your fork
   git clone https://github.com/YOUR_USERNAME/webcomponents.git
   cd webcomponents

   # Add upstream remote for syncing
   git remote add upstream https://github.com/haxtheweb/webcomponents.git
   ```

3. **Install Dependencies**

   ```bash
   # Install HAX CLI and yarn globally
   npm install --global @haxtheweb/create yarn

   # Install web component analyzer
   yarn global add web-component-analyzer

   # Install project dependencies (this may take a few minutes)
   yarn install
   ```

4. **Start the Development Server**
   ```bash
   # Start the main development server
   yarn start
   ```
   This will start the development environment at `http://localhost:8000/elements/haxcms-elements/demo/`

### First-time Setup Verification

Verify your setup is working:

1. **Check that the development server runs:**
   - Navigate to `http://localhost:8000/elements/haxcms-elements/demo/` in your browser
   - You should see the HAX development interface

2. **Test building components:**

   ```bash
   # Build all components (this may take several minutes first time)
   yarn run build
   ```

3. **Browse component demos:**
   - Navigate to `http://localhost:8000/elements/` to see available components
   - Click into individual component directories to view their demos

## Finding Issues to Work On

**New Contributors - Start Here:**

1. **Browse the unified issue queue:** https://github.com/haxtheweb/issues/issues
   - Look for issues labeled with `good first issue` or `help wanted`
   - Issues labeled `documentation` are often beginner-friendly

2. **Component-specific issues:**
   - Each component in `elements/` may have its own issues
   - Look for small bug fixes or feature enhancements

3. **Documentation improvements:**
   - Update component README files
   - Improve JSDoc comments
   - Enhance demo pages in component `demo/` directories

4. **Ask for guidance:**
   - Join our [Discord](https://discord.gg/aCGxmRHEJP) and introduce yourself
   - Ask "What's a good first issue for someone new to the project?"

**Before starting work:**

- Comment on the issue saying you'd like to work on it
- Wait for maintainer acknowledgment to avoid duplicate work
- Ask questions if the requirements aren't clear

## Development Workflow

### Working on Web Components

**To work on an existing component:**

1. **Navigate to the component:**

   ```bash
   cd elements/COMPONENT_NAME  # e.g., cd elements/simple-button
   ```

2. **Start component development:**

   ```bash
   yarn start  # Starts dev server for this specific component
   ```

3. **File structure:**

   ```
   elements/component-name/
   ├── lib/                    # Supporting files and utilities
   ├── component-name.js       # Main component source code
   ├── demo/                   # Demo HTML files
   ├── test/                   # Test files
   └── package.json           # Component-specific dependencies
   ```

4. **Making changes:**
   - Edit `component-name.js` for the main component logic
   - Update `demo/` files to test your changes
   - Modify files in `lib/` for supporting utilities
   - The dev server will auto-reload on changes

**To create a new component:**

```bash
# From the project root
hax webcomponent my-new-element --y
cd elements/my-new-element
yarn start
```

### Code Standards

**JavaScript/Lit:**

- Follow existing code style in the project
- Use Lit's best practices for web components
- Ensure components are accessible (ARIA attributes, keyboard navigation)
- Components should work in all modern browsers

**Formatting:**

- Code is automatically formatted with Prettier on commit
- CSS is formatted with Stylelint
- Run `yarn run format` to format all files

**Linting:**

- `yarn lint` runs ESLint on `elements/`. An ESLint error fails CI; warnings do not. `yarn lint:fix` fixes what it can
- Existing `==` comparisons are recorded in `eslint-suppressions.json`; new code uses `===`
- `yarn precheck` lints the files you changed before you push

**Documentation:**

- Add JSDoc comments to all public methods and properties
- Update component README files
- Create comprehensive demo pages showing component usage

**Testing:**

- Write unit tests for new functionality when possible
- Ensure existing tests still pass: `yarn test`
- Test in multiple browsers if making significant changes

### License header

Invariant: every `.js` source file under `elements/<name>/` opens with the Apache-2.0 header that `hax webcomponent` scaffolds:

```js
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
```

- **Holder**: The Pennsylvania State University. Where a contributor's own Copyright line is in the header, it stays as a second line: the CLA licenses contributions to us but does not transfer copyright, and it requires the contributor's notice to be kept.
- **Year**: the year the file was first written; it is not bumped on edits.
- **Pointer**: `see LICENSE` names the LICENSE file each package ships.
- **Checked**: every file, on any pull request that touches element `.js` files (`node scripts/license-header-check.mjs --all`). A header naming another license fails unless the file is listed as third-party.
- **Not checked**: `test/`, `demo/`, `locales/`, `dist/`, `build/`, `vendor/` and `node_modules/` folders, `*.min.js`, `*.test.js`, `*.stories.js`, tool configs (`*.config.js`, `gulpfile.js`), files whose top says they are generated (`generated by`, `do not edit`), and the third-party or forked code listed in `THIRD_PARTY` in `scripts/license-header-check.mjs`, which keeps the notice of the project it came from. Vendoring new third-party code means adding it to that list.
- **Run locally**: `node scripts/license-header-check.mjs` checks the files your branch adds against the base branch (`--base <ref>` for another); `yarn precheck` runs it too.
- **CI**: the `license-check` workflow runs it on pull requests that touch `elements/**/*.js` and fails when a new file lacks the header.

### Fonts

Invariant: HAX serves every font family it uses itself, from `elements/d-d-d/lib/fonts`, never from Google Fonts. A HAX site, the CDN build and both backends ship the fonts with the rest of HAX, so no visitor's address goes to Google and sites work offline and on networks that block Google.

- **Naming fonts**: name a font by its family, as Google Fonts spells it: `fonts: ["IBM Plex Sans", "IBM Plex Mono"]` in a design system (a bridge's `bridge.json` lists `{ "family", "license" }` and `build-bridge.js` writes `<Prefix>Fonts` from it), or `loadFontFamily("VT323")` from `@haxtheweb/d-d-d/lib/fonts.js` for a face an element loads itself. `DesignSystemManager` and `loadFontFamily` serve HAX's copy, once per page. A stylesheet URL still works in a `fonts` list (older custom themes), and a family HAX doesn't ship still loads from Google, so nothing breaks. In a demo or other HTML, link the family's CSS (`../../d-d-d/lib/fonts/<family>/<family>.css`), never Google.
- **Adding a family**: add it to `scripts/fonts/hax-fonts.json` (a pinned Fontsource package; the variable axis, or the static weights you use; italics only if you use them) and run `node scripts/vendor-fonts.mjs`. It writes the CSS, the woff2 subsets and the font's own `LICENSE`, the registry `lib/fonts.js` reads, `lib/fonts/README.md` and `elements/d-d-d/third-party.json`. Only OFL-1.1 and Apache-2.0 fonts are accepted.
- **Licenses**: each font keeps its own license, beside its CSS. `scripts/copy-dep-licenses.js` reads `third-party.json` (any package can ship one for assets it vendors under their own licenses) and lists every font with its copyright, version, source and license text in `THIRD_PARTY_LICENSES.md`.
- **Gate**: `node scripts/fonts-check.mjs` (in `yarn precheck`, and the `Vendored fonts` job of the `license-check` workflow) fails when the elements name a family that isn't vendored, when HTML links or preconnects to Google Fonts, or when a vendored family lacks its CSS, license file, an allowed license or its `third-party.json` entry.

### i18n layout check (pseudo-locale and RTL)

Invariant: a HAX-capable element keeps a usable layout when its strings get longer (translations run ~30-40% longer than English) and when it sits in a right-to-left language (Arabic, Hebrew, Persian, Urdu). Translation files cannot show this, so the check renders the elements.

- **Which tags**: tags in `hax-elements-registry.json` whose class carries a HAXSchema (`haxProperties` on the class or an ancestor, or a `setHaxProperties(schema, "<tag>")` call), the same set the API snapshot covers. Each is rendered from its first `demoSchema` entry in Chromium in a 360px content column.
- **Scenarios**: English left-to-right (the control), a pseudo-locale, `dir="rtl" lang="ar"` on the column, and both. The pseudo-locale exists only in memory during the test: `i18n-manager` loads it through its normal path (the translation manifest, then `<namespace>.qps-ploc.json`), answered in the test page from each element's English `this.t` defaults with accents, ~40% padding and `⟦ ⟧` markers. No locale file is written, so the locale guard and the nightly translations never see it.
- **Checks** (each scenario reports only what differs from the control): `overflow-*` text wider or taller than its box (truncated or spilling; scrollable regions excluded), `outside-*` shadow-DOM parts rendered outside the host box, `rtl-unusable` a control visible in left-to-right that leaves the column in right-to-left, and `rtl-css` physical left/right CSS in `css` templates (`margin-left`, `padding-right`, `left:`, `text-align: left`, `border-left`, `float: right`, asymmetric 4-value `margin`/`padding`) that should be logical (`margin-inline-start`, `inset-inline-start`, `text-align: start`...). Symmetric pairs, `left: 50%` centering, rules scoped with `[dir=rtl]` or `:dir()`, and rules scoped to an authored left/right value (such as `[offset="left"]` or `[data-text-align="right"]`, where the author picked a side) are not reported.
- **Advisory only**: visible shadow-DOM text or `aria-label`/`title`/`placeholder`/`alt` without pseudo markers that is not demo content (a hard-coded string candidate: move it into `this.t`), tags that ignore `dir="rtl"`, and tags that fail to render.
- **Run locally**: `yarn test:i18n-layout` checks the tags in element folders changed against the base branch (`--base <ref>` to pick another, `--tags a,b` for specific tags, `--all` for every tag). Exit 1 means a new failure. The full run takes about a minute.
- **Baseline**: `scripts/i18n-layout.baseline.json` records today's failures per tag and check. A failing check is new when the tag has no entry for it (or, for `rtl-css`, more findings than recorded). After fixing or intentionally accepting a result, run `yarn test:i18n-layout:baseline --tags <tag>` and commit the baseline; without `--tags` it re-runs every tag.
- **CI**: the `i18n-layout` workflow runs on pull requests touching `elements/**`, Chromium only, and blocks on new failures in the elements the pull request changes. Baselined failures in those elements are listed in the job summary so they can be worked down.

### Color contrast check

Invariant: text on every page of an element's demo meets WCAG AA contrast (4.5:1, 3:1 for large text) in light mode and in dark mode, and a theme that takes DDD palettes meets it in every palette.

- **What runs**: the repo's `web-dev-server.config.mjs` serves the repo locally (never a live site). Every page under each element's `demo/` opens in Chromium (its `demo/index.html` and each other standalone page, see "Which demo pages" below) with `prefers-color-scheme` light, then dark, reduced motion, and every request that leaves the local server blocked. A page that paints no background of its own gets the `Canvas` color the browser already shows, so dark mode text is measured against the dark canvas a reader sees, not the white axe would assume. Before measuring, CSS animations and transitions are moved to their end state and the runner waits until the layout stops changing (late renders such as a score or a lazy list have landed), so a slow runner measures the same page as a fast one. axe-core runs only its `color-contrast` rule, shadow DOM included.
- **Which demo pages**: the element gates (this one, dark mode and reduced motion, forced colors and target size, and demo accessibility) open every page a person can open under an element's `demo/`, not only `demo/index.html` (`demoPages()` in `scripts/lib/demo-runner.mjs`). A page is named by its demo id: the folder (`editable-table`) for `demo/index.html`, `<folder>/<path>` (`editable-table/numeric.html`) for the others, and baselines and `--elements` use those ids (`--elements editable-table` takes all of that folder's pages). Left out: a demo site's content and config (`pages/`, `files/`, `_config/`, `content/`, `assets/`, `theme/`), HTML fragments with no `<html>` of their own (they are measured inside the theme that renders them), and pages that only redirect.
- **Palettes**: a site can give its theme any DDD palette (site settings set `data-palette` on the theme element), so a theme whose demo is a HAXcms site (`demo/site.json`) and whose own source reads `--ddd-palette-*` tokens or reflects `data-palette` is measured again in each color scheme with every palette in `elements/d-d-d/lib/DDDPaletteRegistry.js` applied. When the folder ships more than one site theme (`elements/haxcms-elements/lib/themes.json`, e.g. `journey-theme` with `journey-sidebar-theme` and `journey-topbar-theme`), each one is switched in on the same demo site and swept the same way. Findings use the mode `<scheme>@<palette>` (e.g. `dark@salmon-season`), or `<scheme>@<theme>` and `<scheme>@<theme>:<palette>` for the other themes; the palette the demo already shows is the plain `light` / `dark` run. Put text on a palette fill with the palette's paired text color (`--ddd-palette-text-color-N` on `--ddd-palette-color-N`): DDD holds every pair at 4.5:1 or better in every palette (`elements/d-d-d/test/ddd-palette-contrast.test.js`), and a hard-coded white or black, or another fill as text color, will fail in some palette. Color links and any other palette text on the page surface with `--ddd-palette-link`, never a palette color by number: palettes do not run their colors in one order (some go light to dark, some dark to light, two in neither), so a slot that reads in one palette is unreadable in another. Keep a surface that holds page content light in light mode and dark in dark mode in every palette, because the blocks on it pick their colors by color scheme.
- **Palette fixture**: a theme's demo pages may contain no link or block at all, which would pass every palette whatever color it gives them. So each theme run opens a nested page of the demo site (breadcrumbs, parent links and pagination render) and appends the same palette-reactive content to the theme (`scripts/lib/palette-fixture.mjs`): links in prose, lists, quotes and a table, details, mark, code, kbd, a `data-accent` paragraph, and a steps list, tabs, collapses, a learning component, an activity box and a stop note.
- **Icons (non-text)**: on theme runs, the icon of an icon-only control (a button, link or icon button with no visible text) must be 3:1 against what is behind it (WCAG 1.4.11), measured from the glyph's own flood color; a control with visible text is identified by its text. axe does not measure this; findings are keyed `non-text: <target>` in the same baseline.
- **Run locally**: `yarn test:contrast` checks the demos of element folders changed against the base branch (`--base <ref>` to pick another, `--elements a,b` for specific ones, `--all` for every demo, about 7 minutes). Exit 1 means a new failure. Set `CONTRAST_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **Baseline**: `scripts/contrast.baseline.json` lists today's failures by element, mode and target (axe's selector path with positions and digits dropped), with a node count. A target missing from it, or more nodes than it lists, is new. A demo with new findings is checked a second time and only what both runs show counts, so a finding that depends on load timing does not fail a build.
- **Shrink only**: the baseline never grows. After fixing contrast, run `yarn test:contrast --update-baseline --elements <name>` and commit the smaller baseline. `--update-baseline` only removes entries (it runs twice and drops only what neither run shows). `--allow-additions` only adds; it exists to rebuild the baseline, and CI fails a pull request whose baseline grew.
- **CI**: the `contrast` workflow runs on pull requests touching `elements/**`. It fails if the baseline grew compared with the base branch, then blocks on new failures in the elements the pull request changes. Baselined failures in those elements are listed in the job summary so they can be worked down. Demos that do not load are listed, not failed. Every week the `demo-gates-weekly` workflow runs this check, and the other three element demo checks, with `--all` on master, so a change in a shared piece (DDD, an icon, a base class) cannot regress another element's demo unnoticed.
- **Design systems**: a site can run any bridged design system (Carbon, PatternFly, ...), and a bridge recolors every block at once (https://github.com/haxtheweb/issues/issues/3339). `yarn test:contrast --design-system <name|a,b|all>` measures every HAX block demo (an element folder with haxProperties) again with that bridge active: the page calls the bridge's `activate<Prefix>DesignSystem()`, the call its theme makes, then the color-contrast rule runs in light and dark. Palettes and sibling themes are not repeated. Results go to their own shrink-only baseline, `scripts/contrast.design-systems.baseline.json` (system → element → mode → target); `--update-baseline` and `--check-baseline` work per system the same way. Without `--elements` or `--all`, every block is checked when DDD or a bridge changed, otherwise the changed blocks. `--json <file>` also writes what was measured. The `contrast-design-systems` workflow runs one job per system on pull requests and nightly, and `node scripts/design-system-report.mjs` writes each theme README's block review from the baseline. Fix a finding in the bridge (its colors) when it fails under that bridge only, and in the element when it fails under several.

### Palette roles check

Invariant: the DDD palette's own pairings read in every palette, in light and dark, under DDD and under every bridged design system. `--ddd-palette-link` reads at 4.5:1 or better on the page surface (light: white and limestone max light; dark: coaly gray and potential midnight), and each "text on color" pair a palette declares (`--ddd-palette-text-color-N` on `--ddd-palette-color-N`, `accent-ink` on `accent`, `chip-ink` on `chip`) reads at 4.5:1.

- **Why**: `light-dark()`, relative color syntax and a bridge's remapped colors only settle in a browser, and a bridge recolors every palette at once.
- **What runs**: `scripts/palette-roles-check.mjs` opens `elements/d-d-d/demo/palette-roles.html` with the same local demo runner, activates each design system, and resolves the tokens on a probe inside an element carrying each `data-palette`.
- **Run locally**: `yarn test:palette-roles` (about 2 minutes; `--design-system ddd,carbon` narrows it, `--all` lists every pair). Set `CONTRAST_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **Baseline**: `scripts/palette-roles.baseline.json` lists known pair failures, shrink only. The link role is never baselined: any link failure fails the run.
- **CI**: a step of the `contrast` workflow.

### Admin contrast check

Invariant: the HAXcms admin (editor top bar, every site admin section, the unsaved-changes card, the confirm and prompt cards) is readable, and its fields, switches and icon-only buttons can be found, in light and dark mode, under DDD and under every bridged design system.

- **Why**: the admin takes its colors from DDD tokens that a design system bridge remaps, so a bridge recolors the admin too. The color contrast check never opens the admin, and `lint:vision` reads the admin tokens from source under DDD only.
- **What runs**: the same local demo runner opens `elements/haxcms-elements/demo/index.html`, activates the design system, and opens each surface in turn (the site admin sections come from `SITE_ADMIN_SECTIONS`, so a new section is checked without editing the script). On each: axe-core's `color-contrast` rule, kept to admin chrome (the site behind a dialog is left out), and a WCAG 1.4.11 check: a field, select or styled switch shows a fill or edge at 3:1 against what is around it (its own, or a bordered wrapper such as `.hax-ui-tool-field`), and an icon-only button's icon is 3:1 against the button. A button with visible text is identified by its text; browser-drawn checkboxes are left to the browser. Give a field its edge with `--hax-ui-line-strong`, which holds 3:1 on the admin surfaces.
- **Run locally**: `yarn test:admin-contrast` (DDD and every system, about 15 minutes; `--design-system carbon,ddd` and `--surfaces appearance,confirm-danger` narrow it, `--all` lists baselined findings with their colors). Exit 1 means a new finding. Set `CONTRAST_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **Baseline**: `scripts/admin-contrast.baseline.json` (system → surface → mode → finding), shrink only, with `--update-baseline` and `--allow-additions` as in the color contrast check. A new finding is checked a second time and only counts when both runs show it.
- **CI**: the `admin-contrast` workflow runs one job per system on pull requests touching DDD, a bridge, the HAXcms admin or the fields it is built from, and nightly.

### Gallery contrast check

Invariant: the component gallery's own chrome (header, sidebar, search, filters, toolbar, demo picker) is readable in light and dark mode, including the open list of every select.

- **Why**: the color contrast check opens element demos, never the gallery page, and axe cannot see a select's open list because the browser draws it. A gallery select once showed white options on a white list in dark mode.
- **What runs**: `scripts/build-component-gallery.js` builds `index.html`; the same local demo runner serves it (never a live site) and Chromium opens it on a component with several demos, light then dark, reduced motion, motion ended and layout settled. axe-core's `color-contrast` rule runs over the page, shadow DOM included and the demo iframe excluded. Then every option of every select (shadow DOM included) must have an opaque background with text at 4.5:1 or better: a transparent option background is what lets the browser paint a light list under dark-scheme text. Build the gallery's controls from the HAX UI fields (`simple-fields-field` with `hax-ui-simple-field`, or `.hax-ui-tool-field`), which set that pair.
- **Run locally**: `yarn test:gallery-contrast` (`--no-build` reuses an existing `index.html`). Exit 1 means a finding. Set `GALLERY_CONTRAST_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **No baseline**: the gallery starts clean, so any finding fails.
- **CI**: the `gallery-contrast` workflow runs on pull requests touching the gallery build script, the check, the shared runner, or the elements whose styles build the gallery chrome (`d-d-d`, `simple-fields`, `simple-icon`, `documentation-player`), and blocks on any finding.

### Gallery audit

Invariant: the component gallery holds the same bar as the other HAX properties, on desktop and phone, in light and dark mode, and under every design system it offers.

- **What runs**: `scripts/gallery-audit.mjs` builds `index.html` and serves it with the same local demo runner (never a live site; every request off the local server is aborted). Chromium opens it at desktop and phone sizes, light and dark, and visits every state a reviewer reaches: first load, a filter applied, the Appearance panel open, a component's live demo, its documentation, the Third-party licenses view, and on phones the component drawer reopened after scrolling.
- **Accessibility**: axe-core's WCAG 2.2 A/AA rules (target size included) in each state, shadow DOM included, the demo iframe excluded (element demos have their own gates). A keyboard walk tabs through the chrome: each stop must be visible, not covered, and look different focused than blurred (compared pixel for pixel, so a ring drawn on a wrapper counts).
- **Mobile**: nothing scrolls sideways; no control on screen is covered by another; the phone drawer starts below the sticky title bar and has an opaque background (`--hax-ui-sunken` is see-through in dark mode, so it is laid over `--hax-ui-surface`); the page under the open drawer is `inert`.
- **Reduced motion**: the loading screen leaves within 5 s and nothing in the chrome animates forever.
- **Design systems**: for each system in `elements/haxcms-elements/lib/designSystems.json`, light and dark, `?system=<name>&palette=2` must make that system active in the gallery and in the demo frame (with the palette), and the chrome must pass axe `color-contrast`. The gallery's Appearance panel applies a choice the way a HAXcms site does: `scripts/gallery/appearance.js` (copied to `gallery-data/`) runs in the page and each demo frame and imports the system through `HAXCMSDesignSystems`, so a URL value is only ever a registry key.
- **Security**: links that open a new window carry `rel="noopener"`; no `javascript:` URLs; no request off the local server on load, fonts included (HAX serves its own fonts, see Fonts); `vercel.json` sends `X-Content-Type-Options`, `Referrer-Policy` and a content security policy.
- **Performance**: the first load stays within `BUDGET` in the script (requests, kilobytes, time until the page is styled). Raise a budget only with a reason in the pull request.
- **Licenses**: the gallery footer links the project license and a Third-party licenses view (`?view=licenses`) that renders the CDN build's `THIRD_PARTY_LICENSES.md` (written by `scripts/copy-dep-licenses.js` during ubiquity) with `md-block`. The audit answers that request with a small fixture of the same shape and checks it renders as a table and license text, on desktop and phone, without the drawer covering it.
- **Run locally**: `yarn test:gallery-audit` (`--no-build` reuses an existing `index.html`). Exit 1 means a finding. Set `GALLERY_AUDIT_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **No baseline**: the gallery starts clean, so any finding fails.
- **CI**: the `gallery-audit` workflow runs on pull requests touching the gallery build, its appearance module, the audit, the shared runner, `vercel.json`, or the elements and design system bridges the gallery chrome is built from, and blocks on any finding.

### Dark mode and reduced motion check

Invariant: an element responds to dark mode and respects reduced motion. Contrast in dark mode is the color contrast check's job; this one asks whether the element ignores dark mode at all.

- **What runs**: the same local demo runner as the contrast check (`scripts/lib/demo-runner.mjs`). Every page under each changed element's `demo/` (see "Which demo pages" above) opens in Chromium with `prefers-reduced-motion: reduce`, once with `prefers-color-scheme` light and once dark. The element's own tags are the ones defined by a module in its folder.
- **dark-ignored**: a tag sets colors of its own (background, text color different from what it inherits, borders) and renders exactly the same colors in dark mode, with no `light-dark()`, `prefers-color-scheme` or `color-scheme` in its shadow styles. Use DDD tokens, which switch with the color scheme; if an element is meant to look the same in both schemes, say so with `color-scheme: only light` (or `dark`) in its styles. Tags that only inherit colors follow the page and are not reported.
- **motion**: a CSS animation, CSS transition or `element.animate()` longer than 10ms runs on the element or inside its shadow root after load, or when its first visible instance (and up to three focusable parts) is hovered and focused. Wrap motion in `@media (prefers-reduced-motion: no-preference)` or use the DDD motion tokens, which drop to near zero under reduced motion.
- **Run locally**: `yarn test:dark-motion` checks the demos of element folders changed against the base branch (`--base <ref>`, `--elements a,b`, `--all`). Exit 1 means a new failure. Set `DARK_MOTION_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **Baseline**: `scripts/dark-motion.baseline.json` lists today's failures per element: `dark-ignored` by tag, `motion` by animation (`transition opacity on my-el >> div.panel`: the tag, then the animated part by tag name and first class). A demo with new findings is run a second time and only what both runs show counts. It only shrinks: after fixing, run `yarn test:dark-motion --update-baseline --elements <name>` and commit the smaller baseline; `--allow-additions` only adds, and CI fails a pull request whose baseline grew.
- **CI**: the `dark-motion` workflow runs on pull requests touching `elements/**`, fails if the baseline grew, then blocks on new failures in the elements the pull request changes. Baselined failures are listed in the job summary. Demos that do not load are listed, not failed.

### Server-drawn theme check

Invariant: a theme the static build draws on the server (its theme shell, haxtheweb/issues#3431) moves the page no more than its baseline allows, and a theme that was drawn stays drawn. The shift it adds is the layout shift before the theme's code takes over, plus any shift after it beyond what the same page shows built without a drawn theme.

- **What runs**: `scripts/theme-shell-check.mjs` makes a small test site with the HAX CLI (a home page, nested pages, plain HTML content), builds it for each theme drawn and plain with the elements of this checkout, serves each build at its own `<theme>--<mode>.localhost` name and loads it cold in Chromium at 1280 and 412 wide, home page and a nested page. It records layout shift before and after the theme's element is defined, largest contentful paint, and whether the theme was drawn.
- **The CLI**: it needs a HAX CLI with theme shells. Pass `--cli <folder>` for a built checkout of [haxtheweb/create](https://github.com/haxtheweb/create) whose `@haxtheweb/haxcms-nodejs` is a built checkout of [haxtheweb/haxcms-nodejs](https://github.com/haxtheweb/haxcms-nodejs) (main), which is what CI does.
- **Run locally**: `yarn test:theme-shells --cli <create checkout>` checks the themes whose folders changed against the base branch, plus a few that cover the shared code when it changed (`--base <ref>`, `--themes a,b`, `--all`, `--json <file>`). Exit 1 means a regression; `--report-only` lists regressions and exits 0. Set `THEME_SHELLS_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **Slow devices**: on a fast machine a theme's code can take over before the first paint, so whatever its drawn copy gets wrong never shows; a slow phone paints the drawn copy first. `--cpu-slowdown 6` (or `THEME_SHELLS_CPU_SLOWDOWN=6`) loads every page with the CPU six times slower. Check a theme you change that way too; the baseline is measured at full speed.
- **Baseline**: `scripts/theme-shell-check.baseline.json` holds each theme's added shift and whether it was drawn. A theme regresses when its shift goes past both its baseline plus 0.05 and 0.1, or when it stops being drawn; a theme that looks regressed is measured a second time and only what both runs show counts. After a fix (or a deliberate change), run `yarn test:theme-shells --update-baseline --themes <name> --cli <create checkout>` and commit the new numbers.
- **CI**: the `theme-shells` workflow runs on pull requests touching themes, the HAXcms core and navigation, DDD's library or the check, and can be run by hand for every theme. It is informational for now: results are in the job summary, a regression is a warning on the run, and the job stays green. A manual run takes a CPU slowdown. It reports instead of blocking because the numbers move with the runner's speed: the same theme measured 0.006 on a fast machine and 0.21 on a shared runner, a real slow-device problem the fast machine could not see.

### Theme in-place values check

Invariant: a logged-in person can change the site and page values a theme draws, where it draws them. The site title, description, icon, banner image, the author's name and image, and the active page's title, description, icon and image sit inside an available `haxcms-in-place` when the theme draws them itself, or come from a core element that does it (`site-title`, `site-active-title`, `site-active-media-banner`). Rule: praw [HAXcms Themes Make the Values They Draw Editable In Place](https://github.com/haxtheweb/praw/blob/main/RULES.md); tracking: https://github.com/haxtheweb/issues/issues/2411.

- **What runs**: `scripts/in-place-values-check.mjs` serves this repo (every outside request aborted), opens the `haxcms-elements` editor demo logged in, outside edit mode, in each theme from `themes.json`, and puts a marker value in every site and page field of the store (nothing is saved). A marker the theme draws, visibly, with no available `haxcms-in-place` around it is a finding. Navigation (menus, breadcrumbs, pager, child page lists) and the page's own content are not values the theme draws and are not checked. A theme that draws none of the values is listed, not failed; when a quarter of the themes draw none, the run fails, because the check did not see them.
- **Run locally**: `yarn test:in-place-values` checks every theme (`--themes a,b`, `--concurrency n`, `--chrome <path>`). Exit 1 means a value drawn without the wrapper.
- **Baseline**: `scripts/in-place-values.baseline.json` lists the values each theme drew unwrapped when the check started. It only shrinks: after wrapping one, run `yarn test:in-place-values --update-baseline --themes <theme>` and commit the smaller baseline. A theme added to `themes.json` has no entry, so it is checked in full from its first pull request.
- **CI**: the `in-place-values` workflow runs on pull requests touching `elements/**`, fails if the baseline grew, then blocks on a new finding in any theme.

### Works with or without HAX check

Invariant: content made with HAX works when HAX is not there. Anything an author can put in a page body works without the editor, works without HAXcms, and still works when its HTML is pasted onto a plain page that only has the magic script. An element knows about HAX through `haxProperties()` / `haxHooks()`, not by importing the editor or the HAXcms site store. A `video-player` that needed HAXcms to load would be far less useful. Rule: praw [Works With or Without HAX](https://github.com/haxtheweb/praw/blob/main/RULES.md); tracking: https://github.com/haxtheweb/issues/issues/3324.

- **Which elements**: every tag in `hax-elements-registry.json`, with the module that defines it from `wc-registry.json`. Elements built for a HAX site are exempt: the `haxcms-elements` package (`site-*` blocks, learner progress) and the tags in `SITE_TAGS` in `scripts/lib/without-hax.mjs`, each with why (today `page-break` and `page-anchor`, page metadata HAX reads; `h5p-element` and `lrn-h5p`, which work in the context of the system; `page-flag`, reviewer flags for future backend plugins). Add a tag there only when needing HAX is the point of it; anything else that needs HAX is a finding to fix.
- **editor-import / haxcms-import**: the element's import graph inside the monorepo reaches editor code (`hax-body`, `h-a-x`, `super-daemon`) or HAXcms code (`haxcms-elements`, `app-hax`) through static imports. A path through `import()` is lazy, the allowed way to reach them when editing starts or a site is present, and is only listed. `hax-body-behaviors` (HAXSchema helpers) is fine.
- **throws / undefined / blank / loads-editor / loads-haxcms**: a bare page, with no editor and no HAXcms, imports only the element's module and inserts each `demoSchema` entry the way HAX does. The element must define, not throw, render something with a size, and not pull editor or HAXcms modules in at runtime (an `import()` that always runs counts).
- **paste-throws / paste-undefined / paste-blank**: the HTML the bare page inserted goes, as plain markup, onto a page with only `wc-autoload` and `wc-registry.json`. It must upgrade, not throw and render.
- Both pages set `globalThis.process` the way the magic script (`build.js`) does, so elements are held to what HAX really serves.
- **Run locally**: `yarn test:without-hax` checks tags in element folders changed against the base branch (`--base <ref>`, `--tags a,b`, `--all`; `--static` for the import walk only, no browser; `--report <file>` writes every finding as markdown). Exit 1 means a new finding. Set `WITHOUT_HAX_CHROMIUM=<path>` to use a Chromium other than Playwright's.
- **Baseline**: `scripts/without-hax.baseline.json` lists today's findings per tag: import findings by the chain of files, runtime findings by error message or module. A tag with new findings is run a second time and only what both runs show counts. It only shrinks: after fixing, run `yarn test:without-hax --update-baseline --tags <tag>` and commit the smaller baseline; `--allow-additions` only adds, and CI fails a pull request whose baseline grew.
- **CI**: the `without-hax` workflow runs on pull requests touching `elements/**` or the registries, fails if the baseline grew, then blocks on new findings in the tags the pull request changes. Baselined findings are listed in the job summary. Tags that do not load are listed, not failed.

### Forced colors, reflow and target size check

Invariant: an element stays usable in Windows high contrast (forced colors), keeps a visible focus indicator in forced colors and in dark mode, reflows to 320 CSS px (WCAG 1.4.10), and gives pointer targets 24x24 CSS px or the spacing to match (WCAG 2.5.8 AA).

- **What runs**: the same local demo runner as the contrast and dark mode checks. Every page under each changed element's `demo/` (see "Which demo pages" above) opens in Chromium with `prefers-reduced-motion: reduce` three times: `forced-colors: active` (the black palette), dark mode at 1280px, and 320px wide (1280px at 400% zoom). Only the element's own tags and their shadow parts are judged; slotted demo content is not. The full rules are in the header of `scripts/a11y-modes-check.mjs`.
- **forced-focus / dark-focus**: up to four focusable parts per tag are focused with `:focus-visible`, and fewer than four pixels around the part change by 3:1. Forced colors removes `box-shadow` and backgrounds, so draw focus rings with `outline` (an `outline: 2px solid transparent` shows in a system color under forced colors). In dark mode, use the DDD focus tokens.
- **forced-invisible / forced-icon**: a control, or an inline `<svg>` or `*icon*` element, that shows in dark mode disappears (icons: drops under 3:1) under forced colors. Give controls a border, outline or text; give icons `fill: currentColor`, or system colors under `@media (forced-colors: active)`.
- **reflow-overflow / reflow-clipped / reflow-overlap**: at 320px the page scrolls sideways because of an own part, or own text is cut off by an `overflow: hidden` box or overlaps other text where it does not at 1280px. Tables, code, images, media, maps, editors and other content that needs two dimensions are exempt.
- **target-size**: an own target under 24x24 CSS px whose 24px circle meets another target or another small target's circle. Inline links in text, browser-sized checkboxes and radios and visually hidden targets are exempt.
- **Run locally**: `yarn test:a11y-modes` checks the demos of element folders changed against the base branch (`--base <ref>`, `--elements a,b`, `--all`). Exit 1 means a new failure. Set `A11Y_MODES_CHROMIUM=<path>` to use another Chromium.
- **Baseline**: `scripts/a11y-modes.baseline.json` lists today's failures per element and check, keyed by tag and part (`my-el >> button.close`). A demo with new findings is run a second time and only what both runs show counts. It only shrinks: after fixing, run `yarn test:a11y-modes --update-baseline --elements <name>` and commit the smaller baseline.
- **CI**: the `a11y-modes` workflow runs on pull requests touching `elements/**`, fails if the baseline grew, then blocks on new failures in the elements the pull request changes.

### Demo accessibility check

Invariant: every page under an element's `demo/` passes axe-core's WCAG 2.0 / 2.1 / 2.2 A and AA rules, target size included, in light and dark mode. Color contrast is left to the color contrast check, which measures the same pages.

- **Why**: unit tests run axe on fixtures, the all-blocks check runs it on each block as HAX inserts it, and the contrast check runs only color contrast. A demo page's own markup (an image with no alt, an unlabeled field, a table that scrolls but cannot take focus, a page with no title) was measured by none of them.
- **What runs**: `scripts/demo-a11y-check.mjs`, with the same local demo runner and pages as the color contrast check (see "Which demo pages" above), at rest, with the dark canvas. Findings are keyed `rule: target`.
- **Run locally**: `yarn test:demo-a11y` checks the demo pages of element folders changed against the base branch (`--base <ref>`, `--elements a,b`, `--all`, `--json <file>` for every finding with the rule's help text). Exit 1 means a new failure. Set `DEMO_A11Y_CHROMIUM=<path>` to use another Chromium.
- **Baseline**: `scripts/demo-a11y.baseline.json`, demo id -> mode -> `rule: target` -> nodes. A demo with new findings is run a second time and only what both runs show counts. It only shrinks: after fixing, run `yarn test:demo-a11y --update-baseline --elements <name>` and commit the smaller baseline.
- **CI**: the `demo-a11y` workflow runs on pull requests touching `elements/**`, fails if the baseline grew, then blocks on new failures in the elements the pull request changes; `demo-gates-weekly` runs it on every demo page each week.

### All-blocks accessibility check

Invariant: every HAX block, as HAX inserts it (its `demoSchema`, else its demo usage), passes axe-core's WCAG 2.0 / 2.1 / 2.2 A and AA rules, color contrast and target size included, in light and dark mode.

- **Why**: the element gates above open each element's demo pages. Some blocks never appear in one (they live only in their `demoSchema`), so this check puts every block on one page and measures them all.
- **What runs**: `scripts/all-blocks-a11y-check.mjs` takes the same examples as the HAX elements gallery page (`blockExamples()` in `scripts/hax-elements-demo-page.mjs`), loads each block's module on its own, serves `cdn.hax.cloud` demo media from this checkout and aborts every other outside request. The page root uses `Canvas` / `CanvasText`, so dark mode is measured against the dark canvas a reader sees. Each finding is credited to the block whose section holds it. Blocks that only load inside HAXcms are listed as advisory.
- **Run locally**: `yarn test:all-blocks-a11y` (`--tags a,b` for some blocks, `--json <file>` for every finding with its target). Exit 1 means a new failure. Set `ALL_BLOCKS_CHROMIUM=<path>` to use another Chromium.
- **Baseline**: `scripts/all-blocks-a11y.baseline.json`, block -> mode -> rule -> nodes. It only shrinks: after fixing, run `node scripts/all-blocks-a11y-check.mjs --update-baseline` and commit the smaller baseline.
- **CI**: the `all-blocks-a11y` workflow runs on pull requests touching `elements/**`, fails if the baseline grew, then blocks on new failures.

### Focus not obscured check

Invariant (WCAG 2.2 SC 2.4.11): a control that gets keyboard focus on a HAXcms site is never entirely hidden behind a fixed or sticky box the site draws: a theme header, footer or tray, the editor's top bar, or Merlin.

- **How themes keep it**: `HAXCMSLitElementTheme` watches keyboard focus (`lib/core/utils/FocusNotObscured.js`). When a focused control lands under such a box, it scrolls the nearest scrolling box, then the next one out, until the control clears it. A theme built on the base class gets this without code of its own. Signed in, the skip link shows below the editor's top bar.
- **What runs**: `scripts/focus-obscured-check.mjs` opens the haxcms-elements demo site in every theme from `lib/themes.json`, at 1280px and 390px, presses Tab through the page and samples five points in each focused control. A point is covered when what is on top there draws something (a transparent band does not count) and sits in a fixed or sticky box that does not hold the control. All five covered fails. Controls drawn off screen (a closed off-canvas menu) are listed as advisory.
- **Run locally**: `yarn test:focus-obscured` (`--themes a,b`, `--page <slug>`, `--tabs <n>`, `--json <file>`, `--shots <dir>` for a screenshot of each failure, `--motion` for smooth scrolling, `--shard i/n`, `--chrome <path>`). Outside requests are aborted. Exit 1 means a control was hidden.
- **CI**: the `focus-obscured` workflow runs on pull requests touching themes, haxcms-elements, Merlin, app-hax or DDD, and weekly, split across four jobs.

### VPAT criteria check

Purpose: script the WCAG 2.2 A and AA criteria axe-core does not test, so HAX's accessibility conformance reports (VPAT 2.5Rev, haxtheweb/issues#3470 item 6) rest on results anyone can re-run, and are regenerated each release from them.

- **Surfaces**: every theme in `lib/themes.json` on the haxcms-elements demo site, every HAX block on one page (the all-blocks page), and the HAXcms editor (the demo site in edit mode).
- **What runs**, one invariant per criterion:
  - 1.3.4: no style sheet shows, hides or rotates content by orientation.
  - 1.4.4: at half the CSS width (200% zoom), no text is cut off that was whole before.
  - 1.4.11: fields have a boundary, and icon-only buttons an icon, of 3:1 against what is around them, in light and dark. An icon is measured from its own color against the solid backgrounds behind it; only an image icon, or one over a background image or gradient, is measured from the screen, and those results are a cue to look by eye, not findings. A control dimmed for edit mode is inert, so it counts as inactive.
  - 1.4.12: with WCAG's text spacing applied in every shadow root, no text is cut off that was whole before.
  - 1.4.13: a HAX tooltip shown on hover stays while the pointer moves onto it, and closes on Escape.
  - 1.4.1: axe's `link-in-text-block` rule, which only runs when asked.
  - 2.1.4: no single printable key, pressed outside a field, does anything.
  - 2.2.2: animation and video running over 5 seconds with motion allowed are listed, for a person to confirm a pause control.
  - 2.3.1: a screenshot sample finds no flash-sized area flashing more than three times a second. This is a screen, not a PEAT run.
  - 2.4.5: each theme offers search, breadcrumbs, previous and next, or a site map besides its menu.
  - 2.5.2: pressing a control and releasing the pointer away from it changes nothing.
  - 3.2.1: Tab never opens a page, a dialog or edit mode.
  - 3.2.2: changing a select, checkbox or radio never opens a page or a dialog.
  - 3.3.1 and 3.3.3: question blocks are checked with nothing picked and with a wrong answer; the feedback text and what is announced are recorded.
  - 3.2.2, 3.3.1 and 3.3.3 on the forms: every field in the Site Settings forms (Site, SEO, Author, Appearance, Features, Blocks, Editor) is changed and must not move the person anywhere; each required field is emptied, and sign in and site creation are put through each error they can show. Every error must be shown in text, mark the field in error (and only that field) invalid, stay marked when focus reaches the field, and say how to fix it. A wrong username or password is exempt from saying which, for security.
  - 4.1.3: toasts are live regions before their text arrives.
- **Run locally**: `yarn test:vpat-criteria` (`--surfaces themes,blocks,editor`, `--themes a,b`, `--checks zoom,spacing,…`, `--json <file>`, `--shard i/n`, `--chrome <path>`, `--strict` to exit 1 on any finding). Outside requests are aborted.
- **CI**: the `vpat-criteria` workflow runs weekly, on release tags and by hand, and keeps the JSON as a workflow artifact. It is report-only; a criterion moves into a blocking gate once its findings are fixed or baselined.

### Lerna

This monorepo has configuration settings for lerna. Lerna is for the core team, but to bulk run commands against the monorepo consider things like `npx lerna run build` to run build against all elements. This is useful when getting ready to ship.

## Common Issues

New contributors often encounter these issues. Here are solutions to the most common problems:

### Setup and Installation Issues

**"Port 8000 already in use" error:**

```bash
# Find and kill processes using port 8000
kill -9 $(lsof -t -i:8000)
# Or try a different port range
PORT=8001 yarn start
```

**Yarn install fails or hangs:**

```bash
# Clear cache and reinstall
rm -rf node_modules yarn.lock
yarn cache clean
yarn install
```

**Permission errors on global installs:**

```bash
# Configure npm to use a different directory
npm config set prefix ~/.npm-global
export PATH=~/.npm-global/bin:$PATH
# Add the export line to your ~/.bashrc or ~/.zshrc
```

**Node version issues:**

```bash
# Check your Node version
node --version
# If using nvm, switch to Node 26 (package.json engines names the latest LTS)
nvm install 26
nvm use 26
```

### Development Issues

**Build errors after pulling latest changes:**

```bash
# Update dependencies after pulling
yarn install
# If that doesn't work, clean and reinstall
rm -rf node_modules yarn.lock
yarn install
yarn run build
```

**"Component not found" or import errors:**

- Ensure you're in the correct component directory: `cd elements/component-name`
- Check that the component name matches the directory name
- Verify the main component file exists: `ls component-name.js`

**Hot reload not working:**

- Make sure you're editing the correct files (`component-name.js`, not files in `dist/` or `build/`)
- Try restarting the dev server: `Ctrl+C` then `yarn start`
- Clear browser cache or try an incognito window

**Lerna-related errors:**

```bash
# Bootstrap all packages
npx lerna bootstrap
# Or clean and rebuild everything
npx lerna clean
yarn install
```

### Testing Issues

**Tests failing locally:**

```bash
# Run tests for a specific component
cd elements/component-name
yarn test
# Run tests with browser open for debugging
yarn test -- -p
```

**"Chromium not found" test errors:**

```bash
# On Ubuntu/Debian
sudo apt-get install chromium-browser
# On macOS
brew install chromium
```

### Git and GitHub Issues

**Fork is out of sync:**

```bash
# Sync your fork with upstream
git fetch upstream
git checkout master
git merge upstream/master
git push origin master
```

**Accidentally committed to master instead of a branch:**

```bash
# Create a new branch with your changes
git branch feature-branch-name
# Reset master to upstream
git reset --hard upstream/master
# Switch to your feature branch
git checkout feature-branch-name
```

### Performance Issues

**Slow build times:**

- Close unnecessary applications to free up memory
- Build specific components instead of everything: `cd elements/component-name && yarn build`
- Consider increasing Node's memory limit: `export NODE_OPTIONS="--max-old-space-size=4096"`

### Still Having Issues?

1. **Check if it's a known issue:** Search https://github.com/haxtheweb/issues/issues
2. **Ask on Discord:** Join https://discord.gg/aCGxmRHEJP and describe your problem
3. **Include helpful details:**
   - Your operating system and version
   - Node.js version (`node --version`)
   - Yarn version (`yarn --version`)
   - Full error message (use code blocks in Discord/GitHub)
   - What you were trying to do when the error occurred

## Communication

Reporting issues? Our unified issue queue is a good place for this: https://github.com/haxtheweb/issues/issues
Need to discuss something via chat? Our [Discord can be joined here](https://discord.gg/aCGxmRHEJP).

## GitHub workflow

We work primarily using pull requests and forks. In order to work most effectively, we ask that you FORK any project you are wanting to contribute to in our ecosystem. After taking a fork, submit a pull request while pointing to the associated issue tied to this pull request.

## Opening a Pull Request

Pull requests are often called a "PR".
HAX generally follows the standard [github pull request](https://help.github.com/articles/about-pull-requests/) process.

Common new contributor PR issues are:

- Not referencing the issue that the PR resolves
- Not describing the scope of the solution effectively
- Include mentions (like @person) and [keywords](https://help.github.com/en/articles/closing-issues-using-keywords) which could close the issue (like fixes #xxxx) in commit messages.

## Code Review

To make it easier for your PR to receive reviews, consider the reviewers will need you to:

- Write [good commit messages](https://chris.beams.io/posts/git-commit/)
- Break large changes into a logical series of smaller patches which individually make easily understandable changes, and in aggregate solve a broader issue

When reviewing PRs from others [The Gentle Art of Patch Review](http://sage.thesharps.us/2014/09/01/the-gentle-art-of-patch-review/) suggests an iterative series of focuses which is designed to lead new contributors to positive collaboration without inundating them initially with nuances:

- Is the idea behind the contribution sound?
- Is the contribution architected correctly?
- Is the contribution polished?

Note: if your pull request isn't getting enough attention, you can use our [Discord channel](https://discord.gg/aCGxmRHEJP) to get help finding reviewers.

## Best practices

- Write clear and meaningful git commit messages.
- If the PR will _completely_ fix a specific issue, include `fixes #123` in the PR body (where 123 is the specific issue number the PR will fix. This will automatically close the issue when the PR is merged.
- Make sure you don't include `@mentions` or `fixes` keywords in your git commit messages. These should be included in the PR body instead.
- When you make a PR for small change (such as fixing a typo, style change, or grammar fix), please squash your commits so that we can maintain a cleaner git history.
- Make sure you include a clear and detailed PR description explaining the reasons for the changes, and ensuring there is sufficient information for the reviewer to understand your PR.
- Additional Readings:
  - [chris.beams.io/posts/git-commit/](https://chris.beams.io/posts/git-commit/)
  - [github.com/blog/1506-closing-issues-via-pull-requests ](https://github.com/blog/1506-closing-issues-via-pull-requests)
  - [davidwalsh.name/squash-commits-git ](https://davidwalsh.name/squash-commits-git)
  - [https://mtlynch.io/code-review-love/](https://mtlynch.io/code-review-love/)

## Testing

Unit tests are ideal but not required to be written for proposed changes and enhancements.

### Render benchmarks

`yarn bench` times first render and a common update of hax-body, video-player, grid-plate, outline-designer, site-menu and simple-icon, comparing your working tree with `origin/master` in the same browser and reporting confidence intervals. It keeps those hot paths from getting slower unnoticed. CI runs it on pull requests labeled `perf` or touching those elements, as an advisory job summary that never fails the build. See [benchmarks/README.md](benchmarks/README.md).

### Mutation testing (outline-designer)

outline-designer's data logic (adding, moving, indenting, outdenting and deleting pages, sibling order, and the items Save Outline sends) changes a whole site in one save, so its tests have to notice a wrong condition or an off-by-one, not just run the code. [Stryker](https://stryker-mutator.io) checks that: it changes that code one small thing at a time (a `<` to `<=`, a `true` to `false`, a removed branch) and runs the outline tests against each change. A change the tests catch is "killed"; one they miss "survives" and points at an untested behavior.

- **Weekly, report only**: `.github/workflows/mutation-outline-designer.yml` runs Sundays (and on demand from the Actions tab). It never fails a build and opens nothing; read the score and surviving mutants in the run's job summary, and the full HTML report in its `mutation-report-outline-designer` artifact.
- **Locally**: `yarn test:mutation:outline` (under an hour on 2 CPUs), then open `reports/mutation/outline-designer/index.html`, or `node scripts/mutation/summarize.mjs reports/mutation/outline-designer/mutation.json` for the summary. The run writes the instrumented code over `elements/outline-designer/outline-designer.js` and restores it at the end (Stryker `inPlace`; a backup is kept in `.stryker-tmp/` until then), so do not edit that file while it runs.
- **What it covers**: `scripts/mutation/stryker.outline-designer.config.mjs` lists the line ranges (`mutate`) and the test files. When that code moves, update the ranges in the same PR. Stryker has no web-test-runner plugin, so its command runner starts web-test-runner with `scripts/mutation/wtr-outline-designer.config.mjs`, which passes the active mutant to the browser and leaves out the slow seeded random edits.
- **Surviving mutants**: kill one by adding a test that asserts the behavior it changed. If a mutant cannot change behavior (an equivalent mutant), leave it; to stop Stryker making it, put `// Stryker disable next-line <Mutator>: <why>` above the line.

### Memory-leak check

Invariant: removing a HAX-capable element from the page releases what it set up. Adding and removing it again and again must not leave growing global listeners, observers, intervals or animation-frame loops behind, must not grow `globalThis` stores, and the removed instances must be garbage-collectable. HAX adds and removes elements constantly (editing, previews, the outline designer, theme switches), so a leak per instance adds up over a session.

- **Which tags**: tags in `hax-elements-registry.json` whose class carries a HAXSchema (`haxProperties` on the class or an ancestor, or a `setHaxProperties(schema, "<tag>")` call), the same set the API snapshot covers. Each is built from its first `demoSchema` entry in Chromium, attached, awaited and removed 2 warm-up times, then 12 measured times (`LEAK_CHECK_CYCLES` to change it).
- **Admin and editor UI too**: Structure, the settings screens, the admin dialogs, the text toolbars and Merlin's panel are made each time they open and dropped when they close, so they are cycled the same way (as an empty element). They are matched by path (`ADMIN_MODULES` in `scripts/lib/leak-check.mjs`), so a new screen in those folders is checked without being listed. What only builds up while an element stays on the page (going in and out of edit mode, a loading bar turned on and off) needs a unit test: see `hax-body-edit-mode-blocks-released.test.js`, and the editor memory run in haxcms-nodejs (`npm run perf:memory`).
- **Checks**: `listeners` on `window`, `document`, `<html>`, `<body>` or a `matchMedia` list still registered; `observers` (`ResizeObserver`, `IntersectionObserver`, `MutationObserver`) still observing and alive after garbage collection; `intervals` never cleared; `raf-loops` (more `requestAnimationFrame` callbacks per frame for every cycle); `global-stores` (an array, map, set, plain-object registry or MobX observer count reachable from `globalThis` that grows); `retained` (removed instances alive after forced garbage collection). Each finding names the `file:line` that added it.
- **Singletons are fine**: only what grew with at least half of the measured cycles counts. Something created once (one store, a shared audio context, a listener registered once per tag) lands in the warm-up and is never reported.
- **Run locally**: `yarn test:leaks` checks the tags in element folders changed against the base branch (`--base <ref>` to pick another, `--tags a,b` for specific tags, `--all` for every tag). Exit 1 means a new leak. `yarn test:leaks --self-test` proves the check still finds each kind of leak in a known-leaky fixture and none in a clean one. If the Chromium Playwright downloaded does not match the installed one, point `LEAK_CHECK_CHROMIUM` at a Chromium binary.
- **Baseline**: `scripts/leak-check.baseline.json` records today's leaks per tag and check. A leak is new when the tag has no entry for that check. Updating it runs every tag twice (batched, then each tag alone in its page) and keeps both results, since what is already loaded changes what a tag leaves behind. In CI a new leak only fails the job when a second run of that tag sees it again. After fixing or intentionally accepting a result, run `yarn test:leaks:baseline --tags <tag>` and commit the baseline; without `--tags` it re-runs every tag.
- **Fixing a leak**: undo in `disconnectedCallback` what `connectedCallback` / `firstUpdated` set up (remove the listener, `disconnect()` the observer, `clearInterval`, `cancelAnimationFrame`, drop the instance from any global registry), or register with an `AbortController` signal and abort it on disconnect. Shared registries hold what is registered with them: `I18NMixin` releases its i18n-manager registration on its own, while an element that registers with the manager directly calls `releaseLocalization(this)` / `restoreLocalization(this)` (from `@haxtheweb/i18n-manager/lib/I18NMixin.js`); an element registered with ResponsiveUtility must unregister on disconnect by firing `delete-responsive-element` on `globalThis` (an event fired from the detached element never reaches the utility; `ResponsiveUtilityBehaviors` does this). Restore on reconnect: the HAX editor moves elements by removing and re-adding them.
- **MobX**: `autorun()` and `reaction()` answer the function that disposes them, so keep it and call it (`dispose()`, never `d.dispose()`; ESLint: `haxtheweb-leaks/disposer-is-a-function`). Start them in `connectedCallback`, not the constructor (`haxtheweb-leaks/autorun-in-constructor`).
- **CI**: the `leak-check` workflow runs on pull requests touching `elements/**`, Chromium only, and blocks on new leaks in the elements the pull request changes. Baselined leaks in those elements are listed in the job summary so they can be worked down.

### HAXSchema check

Invariant: the HAX editing schema (haxProperties) of an authorable element is valid and describes the element it ships with, so the HAX editor never offers a field that edits nothing.

- **Which tags**: the API snapshot's set, read the same way (`scripts/api-snapshot.mjs`): tags in `hax-elements-registry.json` whose class carries a HAXSchema, from `static get haxProperties()` (an object, or `lib/<tag>.haxProperties.json`) or a `setHaxProperties(schema, "<tag>")` call. What the element declares (observed attributes, Lit properties including inherited ones, rendered slots) comes from the custom elements manifest analyzer, in memory.
- **Checks**: `schema` the HAXSchema validates against the HAX properties JSON Schema (`scripts/lib/haxProperties.schema.json`, copied from [haxtheweb/hax-schema](https://github.com/haxtheweb/hax-schema/blob/main/schema/haxProperties.schema.json); refresh the copy when that schema changes), plus the rules its validator adds (`select`/`radio` need `options` or `itemsList`, an element with a `gizmo` needs a `demoSchema` entry); `setting-property`, `setting-attribute` and `setting-slot` every top-level settings field edits a property, attribute or slot the element declares (global attributes such as `aria-*` and `data-*` are fine; array sub-fields are not matched); `demo-tag` every `demoSchema` entry inserts the element's own tag. Values computed at runtime (`this.t` strings, `new URL(...)`) cannot be read statically and are never reported.
- **Run locally**: `yarn test:haxschema` checks the tags in element folders changed against the base branch (`--base <ref>` to pick another, `--tags a,b` for specific tags, `--all` for every tag, about 20 seconds). Exit 1 means a new problem.
- **Baseline**: `scripts/haxschema.baseline.json` lists today's problems by tag, check and finding (settings fields are named by what they edit, not their position). It only shrinks: after fixing, run `yarn test:haxschema --update-baseline --tags <tag>` and commit the smaller baseline. `--allow-additions` only adds; CI fails a pull request whose baseline grew.
- **CI**: the `haxschema` workflow runs on pull requests touching `elements/**` or the registry, fails if the baseline grew, then blocks on new problems in the tags the pull request changes. Baselined problems in those tags are listed in the job summary.

### HAX element API snapshot

Invariant: content authored with a HAX-capable element keeps working. An authorable tag never loses or renames an attribute, slot, HAX setting (property, attribute or slot name), gizmo, demoSchema tag, dispatched event, CSS part or documented CSS custom property unless the pull request says so on purpose.

- **Which tags**: custom element tags in `hax-elements-registry.json` whose class carries a HAXSchema (`static get haxProperties()` on the class or an ancestor, or a `setHaxProperties(schema, "<tag>")` call). Native HTML tags are not covered. The registry is generated by `scripts/hax-elements-discovery.mjs` (part of the ubiquity build), which lists a tag only when code (not a comment) defines haxProperties or calls `setHaxProperties`; non-content tags (editor internals, `simple-fields`, `beaker-broker`) are excluded there by name.
- **Snapshot**: `api-snapshot/elements/<tag>.json`, one file per tag, generated (never edited by hand). Attributes come from the custom elements manifest analyzer run in memory, including inherited and `attribute: "x"` mappings; HAX settings come from the element's haxProperties.
- **Check locally**: `yarn api:check --base origin/master`. It exits 1 when something snapshotted on the base branch or in the committed snapshot is gone. Additions only warn.
- **Settings and handles must resolve**: every HAX setting (`property` / `attribute`) and every gizmo `handles` mapping (drag-and-drop value -> property) must name something the element has: a property, an observed attribute, a slot (handles only) or a DOM property such as `innerHTML`. One that names a missing property silently does nothing in the editor, so the check fails on it. Point it at the property that holds that value, add the property, or remove it (removing a setting needs an allowed-removals entry; handles are not snapshotted).
- **After adding API**: `yarn api:snapshot` and commit the changed `api-snapshot/elements/*.json`, so the new items are protected too.
- **Intended breaking change**: add an entry to `api-snapshot/allowed-removals.json` in the same pull request, then run `yarn api:snapshot`:

  ```json
  {
    "removals": [
      {
        "tag": "video-player",
        "kind": "attributes",
        "item": "dark",
        "reason": "why existing content may break, and the migration"
      }
    ]
  }
  ```

  `kind` is `tag` (the whole element; no `item`) or one of `attributes`, `slots`, `events`, `cssParts`, `cssProperties`, `hax.gizmo`, `hax.properties`, `hax.attributes`, `hax.slots`, `hax.demoTags`. Regenerating the snapshot alone does not pass the check, because CI also compares with the base branch's snapshot. Delete an entry once its pull request has merged.

- **CI**: the `api-snapshot` workflow runs on pull requests that touch `elements/**`, the registry or the snapshot, and is blocking. `node scripts/api-snapshot.mjs --report` lists skipped registry tags and oddities (schemas without a gizmo, and the settings / handles the check fails on).

### Unused code report

`yarn knip` runs [knip](https://knip.dev) over every workspace in `elements/` and lists imports of packages that an element's own `package.json` does not declare, dependencies nothing imports, files nothing loads and exports nothing uses. The rule it protects: every package a published element imports is declared in that element's `package.json`, so installing the element from npm brings what it needs. `node scripts/knip-report.mjs` prints the same findings as a short markdown summary, with unlisted dependencies in shipping code (not demos, tests or tooling) first.

CI runs it on pull requests and weekly on Sunday as an advisory job summary; it never fails the build.

Elements are loaded by tag at runtime as well as by import, so [`knip.config.js`](knip.config.js) treats each element's main file, `lib/*.js`, `demo/`, `test/` and every file listed in `wc-registry.json` as entry points. When knip reports something that is in fact loaded another way (by path from a script, a build step or a vendored library), add it to `extraEntries` or `vendored` in `knip.config.js` with a comment saying how it is loaded, rather than deleting it.

An element's top-level `demo/` and `test/` folders may import any `@haxtheweb` package in this repo without declaring it: they run from the monorepo, where yarn workspaces link every element, and they are not published. Declaring those imports would add dependency cycles through most of the repo, so knip does not report unlisted imports there. Third-party packages a demo or test imports still go in that element's `devDependencies` (knip cannot check them there, so check by hand). Root tooling (`scripts/`, the root gulpfile) declares the packages it imports in the root `devDependencies`.

### Dead code knip cannot see

We don't tree shake, so every line in a shipped element file reaches every browser that loads it. `yarn lint:dead-code` ([`scripts/dead-code-check.mjs`](scripts/dead-code-check.mjs)) reports four patterns knip has no way to model:

- **Unrendered imports**: `import "./x.js";` of an element whose tag the file never renders or names. Tags that page content uses are defined by the autoloader from `wc-registry.json`, so they need no eager import. Imports of singletons used through `globalThis`, of modules that do work when imported, in files that only re-export, in a base class whose subclasses render the tag, or of a child a sibling file renders are not reported.
- **Uncalled methods**: a `_private` class method with no reference anywhere in `elements/` (member access, string, template binding or `this[\`_on${x}\`]` dispatch). Public methods are API and are not checked.
- **Vendor copies**: an unminified vendored `x.js` next to the `x.min.js` that is actually loaded, with nothing referencing it.
- **Unused selectors**: a `.class`, `#id` or tag name in a Lit `css` template that no markup it could style names or draws. Styles are scoped to a shadow root, so the check looks in the element's own package, the files that import the styles by name (subclasses, shared style consumers) and the base classes and mixins the file imports by name. Selectors inside `:host()`, `:host-context()` and `::slotted()` are not checked, and a name built at runtime (`class="x-${y}"`) keeps every class with that prefix alive. A tag name (`.main-content h4`, `figure`) is reported when no template in that reach draws the tag, counting the templates of elements that render into light DOM (`site-active-title`'s `<h1>`): slotted page content is never in the shadow root, so a theme's typography resets for it match nothing. Tag names are not checked in a package that writes markup it does not hold as a template (`unsafeHTML`, `innerHTML`, a vendored renderer). A theme's page-level sheet (`HAXCMSGlobalStyleSheetContent`) and any rule naming `html` or `body` are skipped, since they style the document. It cannot see two things, which belong in the baseline: class names a vendored library writes into the shadow root, and class names taken from a property (`simple-tooltip`'s `animation-entry`).

`yarn precheck` runs it on the element files you changed, and the knip CI job adds new findings to its summary. It is advisory: known cases live in `scripts/dead-code-check.baseline.json` and only findings missing from it are reported. If something is used in a way the check cannot see, run `yarn lint:dead-code --update-baseline`, commit the baseline and say why in the PR. When you fix a baselined finding, the whole-repo run says so; update the baseline to drop it.

### Coverage sweep

`yarn lint:dead-code` proves what it can from source. `yarn coverage-sweep` ([`scripts/coverage-sweep.mjs`](scripts/coverage-sweep.mjs)) loads real pages in Chromium and records what ran, to find code that is imported and reachable but serves no page. It loads every `elements/<name>/demo/*.html`, then runs a HAXcms session on `elements/haxcms-elements/demo/` (every page of the demo site, edit mode, a block insert, the outline designer, every admin route, every theme in `lib/themes.json`). A file is judged on every page that loaded it, so a base element is also measured on the demos of what builds on it.

It reports, in `.cache/coverage-sweep/report.md` and `data.json`: shipped files no page loaded, files that loaded but whose Lit hooks never ran (imported, never rendered), bytes and named functions never executed per file, style rules whose selector matched nothing in the shadow root that adopted them, and each static unused-selector finding checked against that.

- `--ssr` also runs `hax audit ssr` under node coverage and lists the functions and files only the server (Lit SSR) uses apart, so `haxHooks`, `render` and `haxprogressiveEnhancement` on elements no demo draws are not read as unused.
- `--packages a,b` runs the demos of those packages and of every package that builds on them, and reports only their files.
- A full run takes about 13 minutes. It is run by hand, not in CI.

"Not executed" means "not exercised by these pages": error paths, keyboard handlers, rare states and save requests (the demo site has no backend) look unused. It is a list of places to review, never a list to delete from. Before removing a style rule it flags, check the three cases the unused-selector rule cannot see.

### Element size report

HAX serves elements as unbundled ES modules, so what a page downloads for a tag is every file in its eager import closure (static `import`, not `import()`), each sent separately. `yarn size-report` ([`scripts/size-report.mjs`](scripts/size-report.mjs)) measures that, as the sum of each file's gzip size, for every package main file and every tag in `wc-registry.json`. Third-party packages like lit are not counted.

On pull requests that change element JavaScript, the `size-report` workflow measures the PR and its base and lists the entries whose download changed in the job summary. It posts no comments. When the report shows an element growing, check whether the new code needs to load up front or could be an `import()` when first used.

To compare two checkouts by hand: `yarn size-report --json head.json`, `yarn size-report --root ../other-checkout --json base.json`, then `yarn size-report --compare base.json head.json`.

#### Size budgets

[`scripts/size-budgets.json`](scripts/size-budgets.json) holds a byte budget, raw and gzip, for each entry's own size: the entry file plus the files of its own element folder it statically imports. Shared code (lit, d-d-d, any other HAX package) is not counted, so a change to a shared file does not move every element. The budgets were generated from the measured sizes with headroom (10%, at least 2 KB raw and 1 KB gzip).

`yarn size-report --check-budgets` checks every entry and exits 1 only when one is over its budget. The `size-report` workflow runs it for the entries a pull request changed and writes the result to the job summary; for now it reports and does not block ([haxtheweb/issues#3283](https://github.com/haxtheweb/issues/issues/3283)).

When an element is meant to grow, raise its budget in the same pull request and commit the file: `yarn size-report --update-budgets elements/<name>`. The same command adds budgets for a new element.

## Security

If you discover what you deem to be a critical security issue please reach out on our Discord channel privately to discuss whether this should be resolved in the open prior or if disclosure should happen after a solution has been crafted.
