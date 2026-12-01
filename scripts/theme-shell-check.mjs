#!/usr/bin/env node
/**
 * Server-drawn theme check (haxtheweb/issues#3431).
 *
 * Invariant: a theme drawn by the server (the static build's theme shell)
 * moves the page no more than its baseline allows, and a theme that was
 * drawn stays drawn. "Moves" is the layout shift the drawing adds: the
 * shift before the theme's code takes over, plus any shift after it beyond
 * what the same page shows when it is built without a drawn theme.
 *
 * How: a small test site (a home page, nested pages, plain HTML content:
 * headings, paragraphs, a list, a quote, a table) is made with the HAX CLI,
 * then built for each theme twice with the CLI's buildStaticSite: drawn,
 * and plain (HAX_THEME_SHELL=0). The elements come from this checkout
 * (HAX_SSR_ELEMENTS), as does every module the pages load. Each build is
 * served locally at its own host name (<theme>--<mode>.localhost) and loaded
 * in Chromium, cold, at 1280 and 412 wide, home page and a nested page. For
 * each load: layout shift before and after the theme's element is defined,
 * largest contentful paint, and whether the theme was drawn.
 *
 * The CLI has to be one with theme shells: by default the one in
 * node_modules, or --cli <folder> for a checkout of haxtheweb/create (built,
 * with haxcms-nodejs from main), which is what the workflow uses.
 *
 * Baseline: scripts/theme-shell-check.baseline.json, theme -> { added, drawn }.
 * A theme regresses when the shift it adds is above both its baseline plus
 * TOLERANCE and FLOOR, or when it was drawn and is not. A theme that looks
 * regressed is measured again and only what both runs show counts (layout
 * shift timing is noisy on shared runners).
 *
 *   yarn test:theme-shells                       themes this branch changes (vs master), plus a few that cover core
 *   yarn test:theme-shells --base <ref>          compare with another ref (CI passes HEAD^1)
 *   yarn test:theme-shells --themes a,b          only these themes
 *   yarn test:theme-shells --all                 every theme the theme picker shows
 *   yarn test:theme-shells --cli <folder>        build with this HAX CLI checkout
 *   yarn test:theme-shells --json <file>         write every measurement to a file
 *   yarn test:theme-shells --update-baseline     write the measured themes into the baseline
 *   yarn test:theme-shells --cpu-slowdown 6      load each page with the CPU slowed this many times
 *   yarn test:theme-shells --widths 1280,412,1440 load each page at these widths
 *   yarn test:theme-shells --report-only         list regressions as warnings and exit 0
 *
 * Speed matters: on a fast machine a theme's code can take over before the
 * first paint, so whatever its drawn copy gets wrong is never seen; a slow
 * phone (or a slow shared runner) paints the drawn copy first. Measure with
 * --cpu-slowdown (or THEME_SHELLS_CPU_SLOWDOWN) to see what a slow device
 * sees; the baseline is measured without it.
 *
 * Exit 1 on a regression, 0 otherwise (always 0 with --report-only, or
 * THEME_SHELLS_REPORT_ONLY=1). Themes that fail to build or load are listed
 * as advisory.
 */
import { spawn } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { changedFiles, changedFolders } from "./lib/i18n-layout.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE_REL = "scripts/theme-shell-check.baseline.json";
const THEMES_REL = "elements/haxcms-elements/lib/themes.json";
// a theme's shift may grow by this much over its baseline before it counts
export const TOLERANCE = 0.05;
// and never counts below this (a shift under 0.1 is "good" CLS)
export const FLOOR = 0.1;
const DEFAULT_WIDTHS = [1280, 412];
let WIDTHS = DEFAULT_WIDTHS;

/**
 * Widths to load each page at, from "1440,412": each a whole number from
 * 320 to 3840; the default widths when none is.
 * @param {string|null|undefined} value
 * @returns {number[]}
 */
export function pageWidths(value) {
  const picked = String(value || "")
    .split(",")
    .map((w) => Number(w.trim()))
    .filter((w) => Number.isInteger(w) && w >= 320 && w <= 3840);
  return picked.length ? [...new Set(picked)] : DEFAULT_WIDTHS;
}
const PAGES = [
  { name: "home", path: "" },
  { name: "nested", path: "what-happens-when-you-load-a-page/" },
];
// the theme's code is given this long to take over after the page loads
const SETTLE_MS = 2500;
const LOAD_TIMEOUT = 45000;
const BUILD_TIMEOUT = 300000;
// themes that cover the shared code (core theme wiring, menus, DDD), checked
// when that code changes even though no theme folder did
const SENTINELS = [
  "clean-two",
  "polaris-flex-sidebar",
  "hax-marketing-theme",
  "papermod-theme",
  "uswds-theme",
];
// changes here reach every drawn theme
const CORE_PATHS = [
  /^elements\/haxcms-elements\/lib\/(core|ui-components)\//,
  /^elements\/d-d-d\/lib\//,
  /^elements\/replace-tag\//,
  /^elements\/map-menu\//,
  /^scripts\/theme-shell-check/,
  /^\.github\/workflows\/theme-shells\.yml$/,
];

// the test site's pages: id, title, parent
const ITEMS = [
  ["item-home", "Home", null],
  ["item-onboarding", "Onboarding", null],
  ["item-how-the-web-works", "1. How the web works", "item-onboarding"],
  [
    "item-what-happens-when-you-load-a-page",
    "What happens when you load a page",
    "item-how-the-web-works",
  ],
  ["item-how-it-works", "How it works", null],
  ["item-pipeline", "SIIP: how a course becomes a pipeline", null],
  ["item-graduates", "Graduates", null],
  ["item-outcomes", "Outcomes", null],
];

const CONTENT = (
  title,
) => `<p>${title} is a page in a small test site, drawn under every HAX theme to see how each one paints before and after its code loads. The text is long enough to wrap a few lines at phone width and at desktop width.</p>
<h2>A section heading</h2>
<p>Paragraphs, a list, a quote and a table: the usual parts of a page. <a href="https://haxtheweb.org/">A link to haxtheweb.org</a> sits in this sentence.</p>
<ul><li>First item in a list</li><li>Second item, a little longer than the first one</li><li>Third item</li></ul>
<blockquote><p>A quote set apart from the text around it.</p></blockquote>
<h3>A smaller heading</h3>
<table><caption>A small table</caption><thead><tr><th>Name</th><th>Value</th></tr></thead><tbody><tr><td>One</td><td>1</td></tr><tr><td>Two</td><td>2</td></tr></tbody></table>
<p>${"More text to fill the page and push the end of it below the fold on a phone. ".repeat(6)}</p>
<h2>Another section</h2>
<p>${"The last paragraph, so the page scrolls at both widths. ".repeat(8)}</p>`;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const at = args.indexOf(name);
  return at === -1 ? null : args[at + 1];
};

/**
 * How many times slower the CPU runs while a page loads (Chromium's CPU
 * throttling); 1 for full speed. Values outside 1 to 20 are full speed.
 * @param {string|null|undefined} value
 * @returns {number}
 */
export function cpuSlowdown(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 && n <= 20 ? n : 1;
}
let slowdown = 1;

/**
 * A GitHub Actions warning annotation for one regression (the job stays
 * green; the warning shows on the run and the pull request)
 * @param {string} text
 * @returns {string}
 */
export function warningAnnotation(text) {
  const escape = (value) =>
    String(value)
      .replace(/%/g, "%25")
      .replace(/\r/g, "%0D")
      .replace(/\n/g, "%0A");
  return `::warning title=Server-drawn theme::${escape(text)}`;
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

/** themes the theme picker shows (not hidden, not terrible) */
export function visibleThemes(themes) {
  return Object.keys(themes)
    .filter((key) => !themes[key].hidden && !themes[key].terrible)
    .sort();
}

/** the element folder a theme's module is in */
export function themeFolder(theme) {
  const m = /^@haxtheweb\/([^/]+)\//.exec((theme && theme.path) || "");
  return m ? m[1] : null;
}

/**
 * The themes a set of changed files reaches: themes whose folder changed,
 * plus the sentinels when shared code changed.
 */
export function themesForChanges(files, themes) {
  const folders = changedFolders(files);
  const visible = visibleThemes(themes);
  const picked = new Set(
    visible.filter((key) => folders.has(themeFolder(themes[key]))),
  );
  if (files.some((f) => CORE_PATHS.some((re) => re.test(f)))) {
    SENTINELS.filter((key) => visible.includes(key)).forEach((key) =>
      picked.add(key),
    );
  }
  return [...picked].sort();
}

/** the shift a theme's drawing adds, worst case over its loads */
export function addedShift(results) {
  let worst = 0;
  let where = "";
  for (const width of WIDTHS) {
    for (const page of PAGES) {
      const drawn = results[`drawn|${width}|${page.name}`];
      const plain = results[`plain|${width}|${page.name}`];
      if (!drawn || drawn.cls === null) {
        continue;
      }
      const plainCls = plain && plain.cls !== null ? plain.cls : 0;
      const added = drawn.before + Math.max(0, drawn.after - plainCls);
      if (added >= worst) {
        worst = added;
        where = `${width} ${page.name}: before takeover ${drawn.before}, after ${drawn.after} (plain ${plainCls})`;
      }
    }
  }
  return { added: +worst.toFixed(4), where };
}

/** whether a measurement regresses against its baseline entry */
export function regression(measured, baseline) {
  const reasons = [];
  if (!measured) {
    return reasons;
  }
  const known = baseline || null;
  if (known && known.drawn && !measured.drawn) {
    reasons.push("no longer drawn");
  }
  const allowed = Math.max(
    FLOOR,
    (known && typeof known.added === "number" ? known.added : 0) + TOLERANCE,
  );
  if (measured.added > allowed) {
    reasons.push(`adds ${measured.added} layout shift (allowed ${allowed})`);
  }
  return reasons;
}

function run(command, commandArgs, options) {
  return new Promise((resolve) => {
    const child = spawn(command, commandArgs, {
      stdio: ["ignore", "pipe", "pipe"],
      ...options,
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    const timer = setTimeout(() => child.kill("SIGKILL"), BUILD_TIMEOUT);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, out, err });
    });
  });
}

/** a test site made with the CLI, with the test pages in it */
async function makeBaseSite(cli, work) {
  const createJs = path.join(cli, "dist", "create.js");
  const made = await run(
    process.execPath,
    [createJs, "site", "testsite", "--y", "--no-i"],
    { cwd: work },
  );
  const dir = path.join(work, "testsite");
  if (!fs.existsSync(path.join(dir, "site.json"))) {
    throw new Error(
      `the HAX CLI could not make a site: ${(made.err || made.out).slice(-400)}`,
    );
  }
  const site = JSON.parse(fs.readFileSync(path.join(dir, "site.json"), "utf8"));
  const now = Math.floor(Date.UTC(2026, 0, 15) / 1000);
  site.items = ITEMS.map(([id, title, parent], order) => {
    const slug = title
      .toLowerCase()
      .replace(/^\d+\.\s*/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const location = `pages/${id}/index.html`;
    fs.mkdirSync(path.join(dir, "pages", id), { recursive: true });
    fs.writeFileSync(path.join(dir, location), CONTENT(title));
    return {
      id,
      indent: parent ? 1 : 0,
      location,
      order,
      parent,
      slug: id === "item-home" ? "home" : slug,
      title,
      description: "",
      metadata: { created: now, updated: now, published: true },
    };
  });
  fs.writeFileSync(path.join(dir, "site.json"), JSON.stringify(site, null, 2));
  return dir;
}

function prepareThemeSite(base, work, key, theme) {
  const dir = path.join(work, "src", key);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.cpSync(base, dir, {
    recursive: true,
    filter: (src) => !/[\\/](node_modules|build)$/.test(src),
  });
  const site = JSON.parse(fs.readFileSync(path.join(dir, "site.json"), "utf8"));
  site.metadata = site.metadata || {};
  site.metadata.theme = {
    element: theme.element,
    path: theme.path,
    name: theme.name,
    variables: {},
  };
  fs.writeFileSync(path.join(dir, "site.json"), JSON.stringify(site, null, 2));
  return dir;
}

async function buildTheme(cli, work, key, mode, port) {
  const out = path.join(work, "out", key, mode);
  fs.rmSync(out, { recursive: true, force: true });
  const env = { ...process.env, HAX_SSR_ELEMENTS: ROOT };
  if (mode === "plain") {
    env.HAX_THEME_SHELL = "0";
  } else {
    delete env.HAX_THEME_SHELL;
  }
  const siteJs = path.join(cli, "dist", "lib", "programs", "site.js");
  const result = await run(
    process.execPath,
    [
      "-e",
      'require(process.argv[1]).buildStaticSite(process.argv[2],process.argv[3],process.argv[4],"./").then((r)=>{process.stdout.write("\\n"+JSON.stringify((r&&r.shells)||{}))},(e)=>{process.stdout.write("\\n"+JSON.stringify({error:String((e&&e.message)||e)}))})',
      siteJs,
      path.join(work, "src", key),
      out,
      `http://${key}--${mode}.localhost:${port}/`,
    ],
    { env },
  );
  let shells = { error: "no answer" };
  try {
    shells = JSON.parse(result.out.trim().split("\n").pop());
  } catch {
    // keep "no answer"
  }
  if (fs.existsSync(out)) {
    // the pages load build/es6/node_modules and the registry from this checkout
    fs.mkdirSync(path.join(out, "build", "es6"), { recursive: true });
    const modules = path.join(out, "build", "es6", "node_modules");
    fs.rmSync(modules, { recursive: true, force: true });
    fs.symlinkSync(path.join(ROOT, "node_modules"), modules);
    const registry = path.join(out, "wc-registry.json");
    fs.rmSync(registry, { force: true });
    fs.symlinkSync(path.join(ROOT, "wc-registry.json"), registry);
  }
  return shells;
}

async function startServer(rootDir, port) {
  const { startDevServer } = await import("@web/dev-server");
  const server = await startDevServer({
    config: {
      rootDir,
      port,
      hostname: "127.0.0.1",
      nodeResolve: true,
      preserveSymlinks: true,
      open: false,
      watch: false,
      middleware: [
        function hostRoot(ctx, next) {
          const host = String(ctx.request.header.host || "").split(":")[0];
          const m = /^([a-z0-9-]+?)--(drawn|plain)\.localhost$/.exec(host);
          if (m && !ctx.url.startsWith("/__wds")) {
            ctx.url = `/${m[1]}/${m[2]}${ctx.url}`;
          }
          return next();
        },
      ],
    },
    readCliArgs: false,
    readFileConfig: false,
    autoExitProcess: false,
    logStartMessage: false,
  });
  return server;
}

async function launch(executablePath) {
  const { chromium } = await import("playwright");
  return chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    // every build answers on its own *.localhost name
    args: ["--host-resolver-rules=MAP *.localhost 127.0.0.1"],
  });
}

// runs in the page before anything else: layout shifts, paints, and when
// the theme's element is defined
function observe(tag) {
  globalThis.__themeShellCheck = { shifts: [], lcp: 0, defined: 0 };
  const m = globalThis.__themeShellCheck;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (!e.hadRecentInput) {
        m.shifts.push([e.startTime, e.value]);
      }
    }
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      m.lcp = Math.round(e.startTime);
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  customElements.whenDefined(tag).then(() => {
    m.defined = performance.now();
  });
}

async function measureOnce(browser, url, width, tag) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
  });
  const page = await context.newPage();
  if (slowdown > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
  }
  // nothing outside this machine: the test pages need none of it
  await page.route(/^https?:\/\//, (route) => {
    const host = new URL(route.request().url()).hostname;
    return host.endsWith(".localhost") || host === "127.0.0.1"
      ? route.continue()
      : route.abort();
  });
  await page.addInitScript(observe, tag);
  let m = null;
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: LOAD_TIMEOUT });
    await page.waitForTimeout(SETTLE_MS);
    m = await page.evaluate(() => {
      const theme = globalThis.document.querySelector(".haxcms-theme-element");
      return {
        ...globalThis.__themeShellCheck,
        drawn: !!(theme && theme.hasAttribute("data-haxcms-ssr")),
      };
    });
  } catch {
    m = null;
  }
  await context.close();
  if (!m) {
    return null;
  }
  let before = 0;
  let after = 0;
  for (const [time, value] of m.shifts) {
    if (m.defined && time >= m.defined) {
      after += value;
    } else {
      before += value;
    }
  }
  return {
    before: +before.toFixed(4),
    after: +after.toFixed(4),
    cls: +(before + after).toFixed(4),
    lcp: m.lcp,
    defined: Math.round(m.defined),
    drawn: m.drawn,
  };
}

async function measureTheme(browser, key, port) {
  const results = {};
  for (const mode of ["drawn", "plain"]) {
    for (const width of WIDTHS) {
      for (const page of PAGES) {
        const url = `http://${key}--${mode}.localhost:${port}/${page.path}`;
        results[`${mode}|${width}|${page.name}`] = (await measureOnce(
          browser,
          url,
          width,
          key,
        )) || { cls: null };
      }
    }
  }
  const { added, where } = addedShift(results);
  const lcp = (mode) => {
    const values = Object.entries(results)
      .filter(([k, r]) => k.startsWith(mode) && r.lcp)
      .map(([, r]) => r.lcp);
    return values.length
      ? Math.round(values.reduce((a, b) => a + b, 0) / values.length)
      : null;
  };
  const drawnLoads = Object.entries(results).filter(([k]) =>
    k.startsWith("drawn"),
  );
  return {
    added,
    where,
    drawn:
      drawnLoads.length > 0 && drawnLoads.every(([, r]) => r.drawn === true),
    loaded: Object.values(results).every((r) => r.cls !== null),
    lcpDrawn: lcp("drawn"),
    lcpPlain: lcp("plain"),
    results,
  };
}

function summaryMarkdown(rows) {
  const lines = [
    "| Theme | Shift the drawing adds | Worst case | Avg LCP drawn / plain (ms) | Drawn | Baseline |",
    "|---|---|---|---|---|---|",
  ];
  for (const r of rows) {
    lines.push(
      `| ${r.key} | ${r.added} | ${r.where} | ${r.lcpDrawn} / ${r.lcpPlain} | ${r.drawn ? "yes" : "no"} | ${r.baseline ? r.baseline.added : "none"} |`,
    );
  }
  return lines.join("\n");
}

async function main() {
  const themes = readJson(path.join(ROOT, THEMES_REL), {});
  const baselineFile = path.join(ROOT, BASELINE_REL);
  const baseline = readJson(baselineFile, {});
  let keys;
  if (option("--themes")) {
    keys = option("--themes")
      .split(",")
      .map((s) => s.trim())
      .filter((key) => themes[key]);
  } else if (flag("--all")) {
    keys = visibleThemes(themes);
  } else {
    keys = themesForChanges(
      changedFiles(ROOT, option("--base") || "master"),
      themes,
    );
  }
  if (keys.length === 0) {
    console.log("theme-shells: no theme to check for these changes.");
    return 0;
  }
  const cli = path.resolve(
    option("--cli") || path.join(ROOT, "node_modules", "@haxtheweb", "create"),
  );
  if (
    !fs.existsSync(path.join(cli, "dist", "lib", "programs", "theme-shell.js"))
  ) {
    console.error(
      `theme-shells: ${cli} is a HAX CLI without theme shells; pass --cli <haxtheweb/create checkout, built>`,
    );
    return 1;
  }
  const port = Number(option("--port") || 8190);
  WIDTHS = pageWidths(option("--widths") || process.env.THEME_SHELLS_WIDTHS);
  slowdown = cpuSlowdown(
    option("--cpu-slowdown") || process.env.THEME_SHELLS_CPU_SLOWDOWN,
  );
  const reportOnly =
    flag("--report-only") || process.env.THEME_SHELLS_REPORT_ONLY === "1";
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "theme-shells-"));
  console.log(
    `theme-shells: ${keys.length} theme(s): ${keys.join(", ")}${slowdown > 1 ? ` (CPU ${slowdown}x slower)` : ""}`,
  );
  const base = await makeBaseSite(cli, work);
  const advisory = [];
  for (const key of keys) {
    prepareThemeSite(base, work, key, themes[key]);
    for (const mode of ["drawn", "plain"]) {
      const shells = await buildTheme(cli, work, key, mode, port);
      if (mode === "drawn" && !(shells.drawn > 0)) {
        advisory.push(`${key}: no page drawn (${JSON.stringify(shells)})`);
      }
    }
  }
  const server = await startServer(path.join(work, "out"), port);
  const browser = await launch(process.env.THEME_SHELLS_CHROMIUM || "");
  const rows = [];
  const failures = [];
  try {
    for (const key of keys) {
      let measured = await measureTheme(browser, key, port);
      if (!measured.loaded) {
        advisory.push(`${key}: a page did not load`);
      }
      // what looks like a regression is measured again; both runs must show it
      if (regression(measured, baseline[key]).length > 0) {
        const again = await measureTheme(browser, key, port);
        if (again.added < measured.added) {
          measured = { ...again, drawn: measured.drawn && again.drawn };
        }
      }
      const reasons = regression(measured, baseline[key]);
      rows.push({ key, ...measured, baseline: baseline[key] || null });
      if (reasons.length) {
        failures.push(`${key}: ${reasons.join("; ")} (${measured.where})`);
      }
      console.log(
        `theme-shells: ${key} adds ${measured.added}${measured.drawn ? "" : " (not drawn)"}`,
      );
    }
  } finally {
    await browser.close();
    await server.stop();
  }
  rows.sort((a, b) => b.added - a.added);
  const summary = summaryMarkdown(rows);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## Server-drawn themes\n\n${
        slowdown > 1 ? `Measured with the CPU ${slowdown}x slower.\n\n` : ""
      }${
        failures.length
          ? `Regressions${reportOnly ? " (informational, not blocking)" : ""}:\n\n${failures.map((f) => `- ${f}`).join("\n")}\n\n`
          : ""
      }${summary}\n\n${
        advisory.length
          ? `Advisory:\n\n${advisory.map((a) => `- ${a}`).join("\n")}\n\n`
          : ""
      }`,
    );
  }
  console.log(`\n${summary}\n`);
  if (option("--json")) {
    fs.writeFileSync(option("--json"), JSON.stringify(rows, null, 2));
  }
  if (flag("--update-baseline")) {
    const next = { ...baseline };
    for (const r of rows) {
      next[r.key] = { added: r.added, drawn: r.drawn };
    }
    const sorted = {};
    Object.keys(next)
      .sort()
      .forEach((key) => (sorted[key] = next[key]));
    fs.writeFileSync(baselineFile, `${JSON.stringify(sorted, null, 2)}\n`);
    console.log(`theme-shells: wrote ${BASELINE_REL}`);
  }
  advisory.forEach((a) => console.log(`advisory: ${a}`));
  fs.rmSync(work, { recursive: true, force: true });
  if (failures.length && reportOnly && !flag("--update-baseline")) {
    if (process.env.GITHUB_ACTIONS) {
      failures.forEach((f) => console.log(warningAnnotation(f)));
    }
    console.log(
      `\ntheme-shells: ${failures.length} regression(s), reported only:\n${failures.map((f) => `  ${f}`).join("\n")}`,
    );
    return 0;
  }
  if (failures.length && !flag("--update-baseline")) {
    console.error(
      `\ntheme-shells: ${failures.length} regression(s):\n${failures.map((f) => `  ${f}`).join("\n")}`,
    );
    return 1;
  }
  console.log("theme-shells: OK");
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}
