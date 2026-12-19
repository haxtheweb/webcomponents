#!/usr/bin/env node
/**
 * Color-contrast gate: axe-core's color-contrast rule on element demos, in
 * light and dark mode.
 *
 * Invariant: text in an element's demo meets WCAG AA contrast in both color
 * schemes, or the failure is already listed in scripts/contrast.baseline.json.
 * The baseline only shrinks: it lists today's known failures per element,
 * mode and target, and a pull request may remove entries but never add them.
 *
 * How: the repo's web-dev-server config (web-dev-server.config.mjs) serves the
 * repo locally, never a live site. Every page under each element's demo/
 * (demo/index.html and each other standalone page, demo-runner demoPages;
 * results keyed by demo id) is opened in Chromium (Playwright) with prefers-color-scheme light, then dark, reduced
 * motion, and every request that leaves the local server aborted, so the
 * result is the same offline, locally and in CI. Animations are ended and the
 * layout must stop changing before measuring (scripts/lib/demo-runner.mjs
 * waitForSettledRender), so the result does not depend on how fast the
 * runner is. A page that paints no background gets the Canvas color the
 * browser shows there (demo-runner { canvas: true }), so dark mode text is
 * not measured against an assumed white. axe-core then runs only the
 * color-contrast rule over the page,
 * shadow DOM included.
 *
 * Palettes: a HAXcms theme can be given any DDD palette (site settings set
 * data-palette on the theme element), and its own colors come from the
 * palette tokens. So for a theme that takes palettes (its demo is a HAXcms
 * site, demo/site.json, and its own source reads --ddd-palette-* tokens or
 * reflects data-palette), the same page is measured again in each color
 * scheme with every palette in the DDD palette registry
 * (elements/d-d-d/lib/DDDPaletteRegistry.js) it supports set on the theme
 * element.
 * Those results use the mode "<scheme>@<palette key>", e.g.
 * "dark@salmon-season"; the palette the demo already shows is the plain
 * "light" / "dark" run and is not measured twice. When the folder ships more
 * than one site theme (elements/haxcms-elements/lib/themes.json), each other
 * theme is switched in on the same demo site (HAXCMS.setTheme) and measured
 * the same way, as "<scheme>@<theme>" and "<scheme>@<theme>:<palette key>".
 *
 * A finding is keyed by element + mode + target, where the target is axe's
 * selector path with positions and digits dropped (scripts/lib/contrast.mjs),
 * and counted per key. A key missing from the baseline, or more nodes than
 * the baseline lists for it, is new and fails.
 *
 *   yarn test:contrast                      demos of element folders changed vs the base branch
 *   yarn test:contrast --base <ref>         compare with another ref (CI passes HEAD^1)
 *   yarn test:contrast --elements a-b,c-d   only these elements
 *   yarn test:contrast --all                every element demo
 *   yarn test:contrast --update-baseline    drop what the checked demos no longer show (only removes)
 *   yarn test:contrast --update-baseline --allow-additions   only add new findings (CI fails a baseline that grew)
 *   yarn test:contrast --check-baseline <ref>   fail if the baseline grew compared with <ref>
 *
 * Design systems (haxtheweb/issues#3339): a site can run any bridged design
 * system (Carbon, PatternFly, ...), and a bridge recolors every HAX block at
 * once. --design-system <name|a,b|all> measures HAX block demos (element
 * folders with haxProperties) again with that bridge active: the demo loads,
 * the bridge's activate<Prefix>DesignSystem() runs in the page (the call its
 * theme makes), and the color-contrast rule runs in light and dark. A site
 * theme whose chrome takes a design system (static acceptsDesignSystems,
 * e.g. clean-one) is measured too, in every palette it supports, so each
 * theme x design system x palette combination a site can pick is covered;
 * sibling themes are not repeated. Palette runs, with or without a design
 * system, use only the palettes a theme lists in supportedPalettes
 * (haxcms-elements/lib/themes.json), the only ones the site builder applies
 * to it. Results go to their own shrink-only
 * baseline, scripts/contrast.design-systems.baseline.json, keyed system ->
 * element -> mode -> target. Without --elements or --all, every block is
 * measured when DDD or any bridge changed, otherwise the changed blocks.
 *
 *   yarn test:contrast --design-system carbon --all
 *   yarn test:contrast --design-system all --elements simple-cta,ddd-card
 *   yarn test:contrast --design-system all --check-baseline <ref>
 *   yarn test:contrast --design-system all --all --json <file>   also write the measurements
 *
 * Exit 1 when a checked demo has a new failure (or the baseline grew), 0
 * otherwise. Demos that do not load are listed as advisory.
 */
import { execFileSync } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { changedFiles, changedFolders } from "./lib/i18n-layout.mjs";
import {
  demoFolder,
  demoPages,
  launchChromium,
  openDemo,
  runPool,
  startServer,
  waitForSettledRender,
} from "./lib/demo-runner.mjs";
import { DDDPaletteRegistry } from "../elements/d-d-d/lib/DDDPaletteRegistry.js";
import {
  PALETTE_FIXTURE_HTML,
  PALETTE_FIXTURE_MODULES,
  preparePaletteFixture,
  runNonTextContrast,
} from "./lib/palette-fixture.mjs";
import {
  DESIGN_SYSTEM_SOURCES,
  activateDesignSystemInPage,
  isHaxBlock,
  pickDesignSystems,
} from "./lib/design-systems.mjs";
import {
  MODES,
  baselineGrowth,
  baselineSize,
  compareToBaseline,
  countViolations,
  mergeResults,
  paletteMode,
  shrinkBaseline,
  sortBaseline,
  takesPalettes,
} from "./lib/contrast.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE_REL = "scripts/contrast.baseline.json";
const BASELINE = path.join(root, BASELINE_REL);
const DS_BASELINE_REL = "scripts/contrast.design-systems.baseline.json";
const DS_BASELINE = path.join(root, DS_BASELINE_REL);
const AXE = path.join(root, "node_modules", "axe-core", "axe.min.js");
const CONCURRENCY = Number(process.env.CONTRAST_CONCURRENCY) || 4;
const PAGE_TIMEOUT = Number(process.env.CONTRAST_PAGE_TIMEOUT) || 45000;
const LIST_LIMIT = 8;
// changes to the check itself re-check every demo
const TOOLING = [
  /^scripts\/contrast/,
  /^scripts\/lib\/contrast\.mjs$/,
  /^scripts\/lib\/demo-runner\.mjs$/,
  /^scripts\/lib\/palette-fixture\.mjs$/,
  /^elements\/d-d-d\/lib\/DDDPaletteRegistry\.js$/,
  /^web-dev-server\.config\.mjs$/,
  /^\.github\/workflows\/contrast(-design-systems)?\.yml$/,
];

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => {
  const i = argv.indexOf(name);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith("--")
    ? argv[i + 1]
    : null;
};
const UPDATE = flag("--update-baseline");
const ALLOW_ADDITIONS = flag("--allow-additions");
const ALL = flag("--all");
const ELEMENTS = option("--elements");
const DESIGN_SYSTEM = option("--design-system");
// --json <file>: also write what was measured, { system|"ddd": { results,
// errors } }, for reports (scripts/design-system-report.mjs)
const JSON_OUT = option("--json");
const REPORT = {};

function git(args) {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

function findBase() {
  return ["origin/HEAD", "origin/master", "origin/main"].find(
    (ref) => git(["rev-parse", "--verify", "--quiet", ref]) !== null,
  );
}

function parseBaseline(text) {
  try {
    return JSON.parse(text).elements || {};
  } catch {
    return {};
  }
}

/** design system baselines: { system: { element: { mode: {...} } } } */
function parseSystemBaselines(text) {
  try {
    return JSON.parse(text).systems || {};
  } catch {
    return {};
  }
}

function readSystemBaselines() {
  try {
    return parseSystemBaselines(fs.readFileSync(DS_BASELINE, "utf8"));
  } catch {
    return {};
  }
}

/** the baseline for DDD (system null) or one design system */
function readBaseline(system = null) {
  if (system) {
    return readSystemBaselines()[system] || {};
  }
  try {
    return parseBaseline(fs.readFileSync(BASELINE, "utf8"));
  } catch {
    return {};
  }
}

function writeBaseline(elements, system = null) {
  if (system) {
    const systems = readSystemBaselines();
    systems[system] = sortBaseline(elements);
    const sorted = {};
    Object.keys(systems)
      .sort()
      .forEach((name) => {
        if (Object.keys(systems[name]).length) {
          sorted[name] = systems[name];
        }
      });
    const data = {
      about:
        "Known color-contrast failures in HAX block demos under each bridged design system: system -> element -> mode -> target -> nodes. Shrink-only: generated by yarn test:contrast --design-system <name> --update-baseline, which only removes entries. See CONTRIBUTING.md (Color contrast check).",
      systems: sorted,
    };
    fs.writeFileSync(DS_BASELINE, JSON.stringify(data, null, 2) + "\n");
    return;
  }
  const data = {
    about:
      "Known color-contrast failures in element demos: element -> mode -> target -> nodes. Shrink-only: generated by yarn test:contrast --update-baseline, which only removes entries. See CONTRIBUTING.md (Color contrast check).",
    elements: sortBaseline(elements),
  };
  fs.writeFileSync(BASELINE, JSON.stringify(data, null, 2) + "\n");
}

/**
 * every demo page: each element's demo/index.html (its folder name) and the
 * other standalone pages under its demo/ ("<folder>/<page>.html")
 */
const demoElements = () => demoPages(root);

/** the element's own source files (folder root and lib/), as text */
function ownSources(element) {
  const dir = path.join(root, "elements", element);
  const out = [];
  for (const sub of ["", "lib"]) {
    let names = [];
    try {
      names = fs.readdirSync(path.join(dir, sub));
    } catch {
      continue;
    }
    for (const name of names) {
      if (/\.js$/.test(name) && !/\.(min|haxProperties)\./.test(name)) {
        try {
          out.push(fs.readFileSync(path.join(dir, sub, name), "utf8"));
        } catch {
          // unreadable file: not a source
        }
      }
    }
  }
  return out;
}

/** a HAXcms theme demo whose own colors follow the DDD palette */
function isPaletteTheme(element) {
  return (
    fs.existsSync(path.join(root, "elements", element, "demo", "site.json")) &&
    takesPalettes(ownSources(element))
  );
}

/**
 * a palette theme whose chrome takes a design system (static
 * acceptsDesignSystems returns true), so each bridge recolors the theme
 * itself and theme x design system x palette is a matrix to measure
 */
function isDesignSystemTheme(element) {
  return (
    isPaletteTheme(element) &&
    ownSources(element).some((src) =>
      /static\s+get\s+acceptsDesignSystems\s*\(\s*\)\s*\{\s*return\s+true/.test(
        src,
      ),
    )
  );
}

function themeRegistry() {
  try {
    return JSON.parse(
      fs.readFileSync(
        path.join(root, "elements", "haxcms-elements", "lib", "themes.json"),
        "utf8",
      ),
    );
  } catch {
    return {};
  }
}

/**
 * the palettes a theme can be shown in: the ones its registry entry lists
 * (supportedPalettes; the site builder never applies any other), or every
 * DDD palette when it lists none
 */
function themePalettes(tag) {
  const entry = themeRegistry()[tag];
  const supported =
    entry && Array.isArray(entry.supportedPalettes)
      ? entry.supportedPalettes.map((p) => String(p))
      : null;
  if (!supported || !supported.length) {
    return PALETTES;
  }
  return PALETTES.filter(
    (p) => supported.includes(String(p.value)) || supported.includes(p.key),
  );
}

/**
 * other site themes the element folder ships, from the theme registry:
 * [{ tag, src }] where src is the module's path on the local server
 */
function siblingThemes(element) {
  const themes = themeRegistry();
  const prefix = `@haxtheweb/${element}/`;
  return Object.keys(themes)
    .filter(
      (tag) =>
        tag !== element && String(themes[tag].path || "").startsWith(prefix),
    )
    .sort()
    .map((tag) => ({
      tag,
      src: `/elements/${element}/${themes[tag].path.slice(prefix.length)}`,
    }));
}

const PALETTES = DDDPaletteRegistry.map((p) => ({
  key: p.key,
  value: p.dataPalette,
}));

function selectElements(all) {
  if (DESIGN_SYSTEM) {
    // HAX blocks, and the site themes whose chrome takes a design system;
    // their demo/index.html only (a bridge recolors the block, not the page)
    return selectBlocks(
      all.filter(
        (e) =>
          e === demoFolder(e) && (isHaxBlock(root, e) || isDesignSystemTheme(e)),
      ),
    );
  }
  if (ELEMENTS) {
    const want = new Set(ELEMENTS.split(",").map((t) => t.trim()));
    return {
      picked: all.filter((e) => want.has(e) || want.has(demoFolder(e))),
      why: `--elements (${want.size})`,
    };
  }
  if (ALL) {
    return { picked: all, why: "all element demos" };
  }
  const base = option("--base") || findBase();
  const files = changedFiles(root, base);
  if (files.some((f) => TOOLING.some((re) => re.test(f)))) {
    return { picked: all, why: "the check itself changed: all element demos" };
  }
  const folders = changedFolders(files);
  return {
    picked: all.filter((e) => folders.has(demoFolder(e))),
    why: `element folders changed vs ${base || "local changes"}: ${[...folders].sort().join(", ") || "none"}`,
  };
}

/**
 * under design systems: HAX blocks only; every block when DDD or a bridge
 * changed (or the check itself), otherwise the changed blocks
 */
function selectBlocks(blocks) {
  if (ELEMENTS) {
    const want = new Set(ELEMENTS.split(",").map((t) => t.trim()));
    return {
      picked: blocks.filter((e) => want.has(e)),
      why: `--elements (${want.size}), HAX blocks only`,
    };
  }
  if (ALL) {
    return { picked: blocks, why: `all ${blocks.length} HAX block demos` };
  }
  const base = option("--base") || findBase();
  const files = changedFiles(root, base);
  if (
    files.some(
      (f) =>
        TOOLING.some((re) => re.test(f)) ||
        DESIGN_SYSTEM_SOURCES.some((re) => re.test(f)),
    )
  ) {
    return {
      picked: blocks,
      why: `DDD, a bridge or the check changed: all ${blocks.length} HAX block demos`,
    };
  }
  const folders = changedFolders(files);
  return {
    picked: blocks.filter((e) => folders.has(e)),
    why: `HAX block folders changed vs ${base || "local changes"}: ${
      [...folders]
        .filter((f) => blocks.includes(f))
        .sort()
        .join(", ") || "none"
    }`,
  };
}

/** fail the run when a design system baseline grew compared with ref */
function checkSystemBaselinesShrinkOnly(ref) {
  const before = git(["show", `${ref}:${DS_BASELINE_REL}`]);
  if (before === null) {
    console.log(
      `contrast: no ${DS_BASELINE_REL} at ${ref}; nothing to compare (first baseline).`,
    );
    return 0;
  }
  const was = parseSystemBaselines(before);
  const now = readSystemBaselines();
  let grown = [];
  for (const system of Object.keys(now)) {
    grown = grown.concat(
      baselineGrowth(was[system] || {}, now[system]).map((g) => ({
        ...g,
        system,
      })),
    );
  }
  if (!grown.length) {
    console.log(
      `contrast: ${DS_BASELINE_REL} did not grow compared with ${ref}.`,
    );
    return 0;
  }
  console.log(
    `\n${DS_BASELINE_REL} grew compared with ${ref} (${grown.length} entr${grown.length === 1 ? "y" : "ies"}). The baseline only shrinks: fix the contrast instead.`,
  );
  grown
    .slice(0, 40)
    .forEach((g) =>
      console.log(
        `  ${g.system}  ${g.element}  ${g.mode}  ${g.key}  (${g.baseline} -> ${g.count})`,
      ),
    );
  return 1;
}

/** fail the run when the baseline file grew compared with ref */
function checkBaselineShrinkOnly(ref) {
  if (DESIGN_SYSTEM) {
    return checkSystemBaselinesShrinkOnly(ref);
  }
  const before = git(["show", `${ref}:${BASELINE_REL}`]);
  if (before === null) {
    console.log(
      `contrast: no ${BASELINE_REL} at ${ref}; nothing to compare (first baseline).`,
    );
    return 0;
  }
  const grown = baselineGrowth(parseBaseline(before), readBaseline());
  if (!grown.length) {
    console.log(`contrast: ${BASELINE_REL} did not grow compared with ${ref}.`);
    return 0;
  }
  console.log(
    `\n${BASELINE_REL} grew compared with ${ref} (${grown.length} entr${grown.length === 1 ? "y" : "ies"}). The baseline only shrinks: fix the contrast instead.`,
  );
  grown
    .slice(0, 40)
    .forEach((g) =>
      console.log(
        `  ${g.element}  ${g.mode}  ${g.key}  (${g.baseline} -> ${g.count})`,
      ),
    );
  return 1;
}

// runs in the page: axe's color-contrast rule over the whole document
async function runContrastRule() {
  const res = await globalThis.axe.run(document, {
    runOnly: { type: "rule", values: ["color-contrast"] },
    resultTypes: ["violations"],
  });
  return res.violations.map((v) => ({
    id: v.id,
    nodes: v.nodes.map((n) => ({ target: n.target })),
  }));
}

/**
 * one measurement: axe's color-contrast rule, plus, on a site theme with the
 * palette fixture in place, the icons that identify a control (non-text)
 */
async function measure(page, fixture) {
  const text = await page.evaluate(runContrastRule);
  return fixture ? text.concat(await page.evaluate(runNonTextContrast)) : text;
}

// runs in the page: set a palette on the site's theme element and wait for
// it to render; false when the page has no theme element
async function applyPalette(value) {
  const theme = document.querySelector(".haxcms-theme-element");
  if (!theme) {
    return false;
  }
  theme.setAttribute("data-palette", value);
  if (theme.updateComplete) {
    await theme.updateComplete;
  }
  await new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(r)),
  );
  return true;
}

// runs in the page: load another site theme's module, switch the demo site
// to it and wait for it to be the rendered theme element; false when it
// never arrives
async function switchTheme({ tag, src }) {
  if (!globalThis.HAXCMS || typeof globalThis.HAXCMS.setTheme !== "function") {
    return false;
  }
  await import(src);
  globalThis.HAXCMS.setTheme(tag);
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const theme = document.querySelector(".haxcms-theme-element");
    if (
      theme &&
      theme.localName === tag &&
      globalThis.customElements.get(tag) &&
      theme.shadowRoot
    ) {
      if (theme.updateComplete) {
        await theme.updateComplete;
      }
      return true;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

/**
 * the theme's own palette run is the plain mode; every other registry
 * palette is applied to the theme element and measured as scheme@key
 * (scheme@theme:key for a sibling theme)
 */
async function auditPalettes(page, scheme, theme, element) {
  const current = await page.evaluate(() => {
    const theme = document.querySelector(".haxcms-theme-element");
    return theme ? theme.getAttribute("data-palette") : null;
  });
  const out = {};
  for (const palette of themePalettes(theme || element)) {
    if (
      current !== null &&
      (current === palette.value || current === palette.key)
    ) {
      continue;
    }
    const applied = await page.evaluate(applyPalette, palette.value);
    if (!applied) {
      return out;
    }
    await waitForSettledRender(page);
    out[paletteMode(scheme, palette.key, theme)] = countViolations(
      await measure(page, true),
    );
  }
  return out;
}

async function auditDemo(
  browser,
  origin,
  element,
  mode,
  axeSource,
  palettes,
  system = null,
) {
  const context = await browser.newContext({
    colorScheme: mode,
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  });
  try {
    // measured at rest: animations ended, late renders landed
    const page = await openDemo(context, origin, element, PAGE_TIMEOUT, {
      settled: true,
      canvas: true,
    });
    if (system) {
      const active = await page.evaluate(activateDesignSystemInPage, {
        src: system.src,
        activate: system.activate,
        name: system.name,
      });
      if (active !== system.name) {
        throw new Error(`design system ${system.name} did not activate`);
      }
      await waitForSettledRender(page);
    }
    await page.addScriptTag({ content: axeSource });
    // a site theme is measured on a nested page with the palette fixture
    // in its content, so every theme meets the same palette-reactive blocks
    if (palettes) {
      await page.evaluate(preparePaletteFixture, {
        html: PALETTE_FIXTURE_HTML,
        modules: PALETTE_FIXTURE_MODULES,
      });
      await waitForSettledRender(page);
    }
    const counts = {
      [mode]: countViolations(await measure(page, !!palettes)),
    };
    if (palettes) {
      Object.assign(counts, await auditPalettes(page, mode, null, element));
      for (const theme of palettes.siblings) {
        if (!(await page.evaluate(switchTheme, theme))) {
          throw new Error(`site theme ${theme.tag} did not render on the demo`);
        }
        await page.evaluate(preparePaletteFixture, {
          html: PALETTE_FIXTURE_HTML,
          modules: PALETTE_FIXTURE_MODULES,
        });
        await waitForSettledRender(page);
        counts[paletteMode(mode, null, theme.tag)] = countViolations(
          await measure(page, true),
        );
        Object.assign(
          counts,
          await auditPalettes(page, mode, theme.tag, element),
        );
      }
    }
    return { counts };
  } catch (e) {
    return { error: String((e && e.message) || e).split("\n")[0] };
  } finally {
    await context.close().catch(() => {});
  }
}

async function runAudits(picked, system = null) {
  const axeSource = fs.readFileSync(AXE, "utf8");
  const browser = await launchChromium(process.env.CONTRAST_CHROMIUM);
  let server;
  let origin;
  try {
    ({ server, origin } = await startServer(
      root,
      Number(process.env.CONTRAST_PORT) || 8765,
    ));
  } catch (e) {
    await browser.close().catch(() => {});
    throw e;
  }
  const jobs = [];
  // under a design system only the themes whose chrome takes one are
  // measured in their palettes; sibling themes stay DDD's own runs
  const paletteThemes = system
    ? picked.filter(isDesignSystemTheme)
    : picked.filter(isPaletteTheme);
  for (const element of picked) {
    const palettes = paletteThemes.includes(element)
      ? { siblings: system ? [] : siblingThemes(element) }
      : null;
    for (const mode of MODES) {
      jobs.push({ element, mode, palettes });
    }
  }
  console.log(
    `contrast: ${picked.length} demo(s) x ${MODES.length} modes in Chromium (${origin})${system ? ` with the ${system.title} design system` : ""}`,
  );
  if (paletteThemes.length) {
    console.log(
      `contrast: palette themes, also measured in each palette they support (up to ${PALETTES.length} DDD palettes): ${paletteThemes
        .map((e) => {
          const more = siblingThemes(e);
          return more.length
            ? `${e} (+ ${more.map((t) => t.tag).join(", ")})`
            : e;
        })
        .join(", ")}`,
    );
  }
  const results = {};
  const errors = {};
  try {
    await runPool(
      jobs,
      CONCURRENCY,
      async ({ element, mode, palettes }) => {
        const r = await auditDemo(
          browser,
          origin,
          element,
          mode,
          axeSource,
          palettes,
          system,
        );
        if (r.error) {
          errors[element] = errors[element] || {};
          errors[element][mode] = r.error;
        } else {
          results[element] = Object.assign(results[element] || {}, r.counts);
        }
      },
      "contrast",
    );
  } finally {
    await browser.close().catch(() => {});
    await server.stop().catch(() => {});
  }
  // an element is only compared (or shrunk) when both modes ran
  for (const element of Object.keys(errors)) {
    delete results[element];
  }
  return { results, errors };
}

function line(out, text) {
  console.log(text);
  out.push(text);
}

function listItems(out, items) {
  const byElement = {};
  for (const i of items) {
    (byElement[`${i.element}  ${i.mode}`] =
      byElement[`${i.element}  ${i.mode}`] || []).push(i);
  }
  for (const head of Object.keys(byElement)) {
    const list = byElement[head];
    line(out, `  ${head}  (${list.reduce((n, i) => n + i.count, 0)} node(s))`);
    list
      .slice(0, LIST_LIMIT)
      .forEach((i) =>
        line(
          out,
          `      ${i.key}${i.baseline ? `  (${i.count}, baseline ${i.baseline})` : ""}`,
        ),
      );
    if (list.length > LIST_LIMIT) {
      line(out, `      ...and ${list.length - LIST_LIMIT} more`);
    }
  }
}

async function main() {
  const shrinkRef = option("--check-baseline");
  if (shrinkRef) {
    return checkBaselineShrinkOnly(shrinkRef);
  }
  const { picked, why } = selectElements(demoElements());
  console.log(`contrast: ${why}`);
  if (!picked.length) {
    console.log("contrast: no element demos to check.");
    return 0;
  }
  let code = 0;
  if (!DESIGN_SYSTEM) {
    code = await gate(picked, null);
  } else {
    for (const system of pickDesignSystems(root, DESIGN_SYSTEM)) {
      console.log(`\ncontrast: === ${system.title} (${system.name}) ===`);
      code = Math.max(code, await gate(picked, system));
    }
  }
  if (JSON_OUT) {
    fs.writeFileSync(JSON_OUT, JSON.stringify(REPORT, null, 2) + "\n");
  }
  return code;
}

/**
 * measure the picked demos under DDD (system null) or one design system and
 * compare with (or shrink) that baseline
 */
async function gate(picked, system) {
  const first = await runAudits(picked, system);
  const errors = first.errors;
  let results = first.results;
  const name = system ? system.name : null;
  const baseline = readBaseline(name);
  const out = [];

  if (UPDATE) {
    // a second run, so an entry only leaves the baseline when neither run
    // saw it, and only enters it (--allow-additions) when either did
    console.log("contrast: second run, so load-timing findings are kept");
    const second = await runAudits(Object.keys(results), system);
    results = mergeResults(results, second.results, Math.max);
    const before = baselineSize(baseline);
    const next = shrinkBaseline(baseline, results, {
      allowAdditions: ALLOW_ADDITIONS,
    });
    writeBaseline(next, name);
    const grown = baselineGrowth(baseline, next);
    console.log(
      `contrast: baseline ${before} -> ${baselineSize(next)} node(s) for ${Object.keys(results).length} checked demo(s)${ALLOW_ADDITIONS ? `, ${grown.length} entr${grown.length === 1 ? "y" : "ies"} added (--allow-additions)` : " (only removes; --allow-additions only adds)"}.`,
    );
    const errNames = Object.keys(errors);
    if (errNames.length) {
      console.log(
        `contrast: left unchanged for ${errNames.length} demo(s) that did not load: ${errNames.join(", ")}`,
      );
    }
    return 0;
  }

  REPORT[name || "ddd"] = { results, errors };
  let { fresh, known, fixed } = compareToBaseline(results, baseline);
  if (fresh.length) {
    // re-check the demos with new findings: a finding only counts when both
    // runs show it, so one that depends on load timing does not fail a build
    const again = [...new Set(fresh.map((f) => f.element))];
    console.log(
      `contrast: re-checking ${again.length} demo(s) with new findings: ${again.join(", ")}`,
    );
    const second = await runAudits(again, system);
    const merged = mergeResults(results, second.results, Math.min);
    for (const element of again) {
      if (merged[element]) {
        results[element] = merged[element];
      }
    }
    ({ fresh, known, fixed } = compareToBaseline(results, baseline));
  }
  if (known.length) {
    line(
      out,
      `\nAdvisory: ${known.reduce((n, k) => n + k.count, 0)} baselined contrast failure(s) in the checked demos (work these down):`,
    );
    listItems(out, known);
  }
  const errNames = Object.keys(errors);
  if (errNames.length) {
    line(
      out,
      `\nAdvisory: ${errNames.length} demo(s) did not load and were not checked:`,
    );
    errNames.forEach((e) =>
      line(
        out,
        `  ${e}: ${Object.keys(errors[e])
          .map((m) => `${m}: ${errors[e][m]}`)
          .join("; ")}`,
      ),
    );
  }
  if (fixed.length) {
    const names = [...new Set(fixed.map((f) => f.element))].join(",");
    line(
      out,
      `\nFixed since the baseline (run yarn test:contrast${name ? ` --design-system ${name}` : ""} --update-baseline --elements ${names} and commit the smaller baseline):`,
    );
    listItems(out, fixed);
  }
  if (fresh.length) {
    line(
      out,
      `\nNEW color-contrast failures (${fresh.reduce((n, f) => n + f.count - f.baseline, 0)} node(s)), text below WCAG AA 4.5:1 (3:1 for large text):`,
    );
    listItems(out, fresh);
  }
  line(
    out,
    `\ncontrast: ${Object.keys(results).length} demo(s) checked in light and dark ${system ? `with the ${system.title} design system` : "(palette themes in every DDD palette)"}, ${fresh.length} new, ${known.length} baselined, ${fixed.length} fixed.`,
  );
  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      fs.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `## Color contrast (light and dark)${system ? ` — ${system.title}` : ""}\n\n\`\`\`\n${out.join("\n").trim()}\n\`\`\`\n`,
      );
    } catch {
      // the summary is a convenience
    }
  }
  return fresh.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(`contrast: ${(e && e.stack) || e}`);
    process.exit(1);
  },
);
