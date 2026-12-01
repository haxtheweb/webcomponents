#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE.md for full text.
 *
 * Runtime coverage sweep: which shipped code and css no page ever uses.
 * We don't tree shake, so code nothing runs still reaches every browser.
 * dead-code-check.mjs finds what can be proven from source; this loads real
 * pages in Chromium and records what ran, to find code that is imported and
 * reachable but serves no page (haxtheweb/webcomponents#1646).
 *
 * Pages:
 *   - every elements/<name>/demo/*.html. A file is judged on every page that
 *     loaded it, so a base element (a11y-media-player) is also measured on
 *     the demos of what builds on it (video-player, audio-player).
 *   - a HAXcms session on elements/haxcms-elements/demo/: every page of the
 *     demo site, every theme in lib/themes.json, edit mode, a block insert,
 *     the outline designer, site settings, save.
 *
 * Measured:
 *   - JS: bytes never executed and named functions never entered, per file
 *     (V8 precise coverage)
 *   - css: style rules in adopted and inline stylesheets whose selector
 *     matched nothing in the shadow root (or document) that adopted them,
 *     checked after each page and each session step
 *   - shipped files no page loaded at all
 *
 * Report only. "Not executed" means "not exercised by these pages": error
 * paths, keyboard handlers, rare states and server (SSR) code look unused
 * here. It is a list of places to review, never a list to delete from.
 *
 *   node scripts/coverage-sweep.mjs                      everything
 *   node scripts/coverage-sweep.mjs --packages a,b       demos of these packages and of
 *                                                        every package that builds on them
 *   node scripts/coverage-sweep.mjs --no-haxcms          skip the HAXcms session
 *   node scripts/coverage-sweep.mjs --no-demos           only the HAXcms session
 *   node scripts/coverage-sweep.mjs --themes 5           only the first 5 themes
 *   node scripts/coverage-sweep.mjs --concurrency 4      demo pages loaded at once
 *   node scripts/coverage-sweep.mjs --ssr                also run `hax audit ssr` under node
 *                                                        coverage: functions and files only the
 *                                                        server (Lit SSR) uses are listed apart
 *
 * Output: .cache/coverage-sweep/report.md and data.json
 */
import { spawnSync } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { startDevServer } from "@web/dev-server";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ELEMENTS = path.join(root, "elements");
const OUT = path.join(root, ".cache", "coverage-sweep");
const PORT = 8719;
const ORIGIN = `http://localhost:${PORT}`;

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name, fallback) => {
  const i = argv.indexOf(name);
  return i !== -1 && i + 1 < argv.length ? argv[i + 1] : fallback;
};
const ONLY = option("--packages", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const CONCURRENCY = parseInt(option("--concurrency", "4"), 10);
const THEME_LIMIT = parseInt(option("--themes", "0"), 10);
const RUN_DEMOS = !flag("--no-demos");
const RUN_HAXCMS = !flag("--no-haxcms") && !ONLY.length;
const RUN_SSR = flag("--ssr");

// same vendored list as dead-code-check.mjs and knip.config.js
const VENDORED = {
  "chartist-render": ["lib/chartist"],
  "wave-player": ["lib/"],
  "moment-element": ["lib/"],
  "file-system-broker": ["lib/xlsx/", "lib/mammoth/"],
  "la-tex": ["lib/latex2html5.js"],
  "music-player": ["lib/html-midi-player.js"],
  "sheet-music": ["lib/alphatab/"],
};
const isVendored = (rel) => {
  const parts = rel.split("/");
  const inside = parts.slice(2).join("/");
  return (
    /\.min\.js$/.test(rel) ||
    (VENDORED[parts[1]] || []).some((p) => inside.startsWith(p))
  );
};
// Lit and custom element hooks: one of these never running on a file that
// was loaded means the element was imported but never put on a page
const LIFECYCLE = new Set([
  "connectedCallback",
  "render",
  "firstUpdated",
  "updated",
  "willUpdate",
]);

// ---------------------------------------------------------------------------
// packages and who builds on whom
// ---------------------------------------------------------------------------
const packages = fs
  .readdirSync(ELEMENTS)
  .filter((d) => fs.existsSync(path.join(ELEMENTS, d, "package.json")));

function shippedFilesOf(pkg) {
  const out = [];
  const dir = path.join(ELEMENTS, pkg);
  for (const f of fs.readdirSync(dir)) {
    if (/\.js$/.test(f) && !/(config|gulpfile|\.stories)\./.test(f)) {
      out.push(`elements/${pkg}/${f}`);
    }
  }
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name !== "node_modules") walk(abs);
      } else if (/\.js$/.test(e.name)) {
        out.push(path.relative(root, abs).split(path.sep).join("/"));
      }
    }
  };
  walk(path.join(dir, "lib"));
  return out.filter((f) => !isVendored(f));
}

// package -> packages it uses, by import or by a registry tag in a template
function buildDependents() {
  const registry = JSON.parse(
    fs.readFileSync(path.join(root, "wc-registry.json"), "utf8"),
  );
  const tagPkg = new Map();
  for (const [tag, spec] of Object.entries(registry)) {
    const m = /^@haxtheweb\/([^/]+)\//.exec(spec);
    if (m) tagPkg.set(tag, m[1]);
  }
  const usedBy = new Map();
  for (const pkg of packages) {
    for (const file of shippedFilesOf(pkg)) {
      const src = fs.readFileSync(path.join(root, file), "utf8");
      const deps = new Set();
      let m;
      const imp = /@haxtheweb\/([\w-]+)\//g;
      while ((m = imp.exec(src))) deps.add(m[1]);
      const tag = /<([a-z][a-z0-9]*-[a-z0-9-]+)/g;
      while ((m = tag.exec(src))) {
        if (tagPkg.has(m[1])) deps.add(tagPkg.get(m[1]));
      }
      for (const dep of deps) {
        if (dep === pkg) continue;
        if (!usedBy.has(dep)) usedBy.set(dep, new Set());
        usedBy.get(dep).add(pkg);
      }
    }
  }
  return usedBy;
}

function withDependents(targets) {
  const usedBy = buildDependents();
  const seen = new Set(targets);
  const queue = [...targets];
  while (queue.length) {
    for (const next of usedBy.get(queue.pop()) || []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

function demoPages(pkgs) {
  const pages = [];
  for (const pkg of pkgs) {
    const dir = path.join(ELEMENTS, pkg, "demo");
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith(".html")) pages.push(`elements/${pkg}/demo/${f}`);
    }
  }
  return pages.sort();
}

// ---------------------------------------------------------------------------
// what the browser saw
// ---------------------------------------------------------------------------
// file -> { source, covered: Uint8Array, functions: Map, pages: Set }
const files = new Map();
// "selector \u0001 declarations" -> { selector, matched, hosts: Set, pages }
const cssRules = new Map();
const pageErrors = [];

const realCache = new Map();
function fileOfUrl(url) {
  if (!url.startsWith(ORIGIN)) return null;
  if (!realCache.has(url)) {
    let rel = null;
    try {
      const pathname = decodeURIComponent(new URL(url).pathname);
      // node_modules/@haxtheweb/<pkg>/* are symlinks into elements/
      const real = fs.realpathSync(path.join(root, pathname));
      const r = path.relative(root, real).split(path.sep).join("/");
      if (
        r.startsWith("elements/") &&
        !r.includes("/node_modules/") &&
        /\.js$/.test(r)
      ) {
        rel = r;
      }
    } catch {
      rel = null;
    }
    realCache.set(url, rel);
  }
  return realCache.get(url);
}

function recordJs(entries, pageName) {
  for (const entry of entries) {
    const file = fileOfUrl(entry.url);
    if (!file || !entry.source) continue;
    let rec = files.get(file);
    if (!rec) {
      rec = {
        source: entry.source,
        covered: new Uint8Array(entry.source.length),
        functions: new Map(),
        pages: new Set(),
      };
      files.set(file, rec);
    }
    if (entry.source.length !== rec.source.length) continue;
    rec.pages.add(pageName);
    // V8 ranges nest: paint outer first, inner over it
    const ranges = [];
    for (const fn of entry.functions) {
      const own = fn.ranges[0];
      if (own && fn.functionName) {
        const key = `${own.startOffset}:${own.endOffset}`;
        const known = rec.functions.get(key);
        if (!known) {
          rec.functions.set(key, {
            name: fn.functionName,
            start: own.startOffset,
            called: own.count > 0,
          });
        } else if (own.count > 0) {
          known.called = true;
        }
      }
      for (const r of fn.ranges) ranges.push(r);
    }
    ranges.sort(
      (a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset,
    );
    const page = new Uint8Array(rec.source.length);
    for (const r of ranges)
      page.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset);
    for (let i = 0; i < page.length; i++) {
      if (page[i]) rec.covered[i] = 1;
    }
  }
}

// runs in the page: every style rule each shadow root (and the document)
// adopted, and whether its selector matches anything there right now
function cssSnapshotInPage() {
  const out = [];
  const matchedRules = new WeakSet();
  const reported = new WeakMap();
  const strip = (sel) =>
    sel
      .replace(/::[\w-]+(\([^)]*\))?/g, "")
      .replace(
        /:(hover|focus-visible|focus-within|focus|active|visited|target)\b/g,
        "",
      )
      .trim();
  const splitList = (text) => {
    const parts = [];
    let depth = 0;
    let cur = "";
    for (const ch of text) {
      if (ch === "(" || ch === "[") depth++;
      if (ch === ")" || ch === "]") depth--;
      if (ch === "," && depth === 0) {
        parts.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) parts.push(cur.trim());
    return parts;
  };
  const flat = (list, acc) => {
    for (const rule of list) {
      if (rule.selectorText && rule.style) acc.push(rule);
      if (rule.cssRules && rule.cssRules.length && !rule.selectorText) {
        if (!/keyframes/i.test(rule.constructor.name)) flat(rule.cssRules, acc);
      }
    }
    return acc;
  };
  const sheetRules = new WeakMap();
  const visit = (scope, host) => {
    const sheets = [
      ...(scope.adoptedStyleSheets || []),
      ...(scope.styleSheets || []),
    ];
    for (const sheet of sheets) {
      let rules = sheetRules.get(sheet);
      if (!rules) {
        try {
          rules = flat(sheet.cssRules, []);
        } catch {
          rules = [];
        }
        sheetRules.set(sheet, rules);
      }
      for (const rule of rules) {
        if (matchedRules.has(rule)) continue;
        let state = reported.get(rule);
        if (!state) {
          state = splitList(rule.selectorText).map((sel) => ({
            sel,
            decl: rule.style.cssText.slice(0, 80),
            matched: false,
            outside: /:host|::slotted/.test(sel),
            host,
          }));
          reported.set(rule, state);
          out.push(...state);
        }
        let all = true;
        for (const part of state) {
          if (part.matched || part.outside) continue;
          try {
            part.matched = !!scope.querySelector(strip(part.sel) || "*");
          } catch {
            part.outside = true;
          }
          if (!part.matched && !part.outside) all = false;
        }
        if (all) matchedRules.add(rule);
      }
    }
    for (const el of scope.querySelectorAll("*")) {
      if (el.shadowRoot) visit(el.shadowRoot, el.localName);
    }
  };
  visit(globalThis.document, "(document)");
  return out.filter((p) => !p.outside);
}

async function recordCss(page) {
  let parts = [];
  try {
    parts = await page.evaluate(cssSnapshotInPage);
  } catch {
    return;
  }
  for (const p of parts) {
    const key = `${p.sel}\u0001${p.decl}`;
    let rec = cssRules.get(key);
    if (!rec) {
      rec = { selector: p.sel, matched: false, hosts: new Set(), pages: 0 };
      cssRules.set(key, rec);
    }
    rec.pages++;
    if (rec.hosts.size < 6) rec.hosts.add(p.host);
    if (p.matched) rec.matched = true;
  }
}

async function settle(page, ms = 8000) {
  try {
    await page.waitForLoadState("networkidle", { timeout: ms });
  } catch {
    // media and long polls never go idle; what loaded so far is what we have
  }
  await delay(750);
}

async function openPage(browser) {
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
  });
  const page = await context.newPage();
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  return { context, page };
}

async function runDemo(browser, rel) {
  const { context, page } = await openPage(browser);
  try {
    // not "load": a demo with a stalled image or iframe never fires it
    await page.goto(`${ORIGIN}/${rel}`, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
  } catch (e) {
    pageErrors.push(`${rel}: ${String(e.message).split("\n")[0]}`);
  }
  await settle(page, 20000);
  await recordCss(page);
  try {
    recordJs(await page.coverage.stopJSCoverage(), rel);
  } catch (e) {
    pageErrors.push(`${rel}: coverage ${String(e.message).split("\n")[0]}`);
  }
  await context.close();
}

// ---------------------------------------------------------------------------
// HAXcms session
// ---------------------------------------------------------------------------
async function runHaxcms(browser) {
  const name = "haxcms session";
  const { context, page } = await openPage(browser);
  const log = [];
  const step = async (label, fn, wait = 2500) => {
    try {
      const res = await fn();
      log.push(`ok    ${label}${res ? ` (${res})` : ""}`);
    } catch (e) {
      log.push(`FAIL  ${label}: ${String(e.message).split("\n")[0]}`);
    }
    await delay(wait);
    await recordCss(page);
  };
  await step(
    "load site",
    async () => {
      await page.goto(`${ORIGIN}/elements/haxcms-elements/demo/index.html`, {
        waitUntil: "load",
        timeout: 60000,
      });
      await settle(page, 15000);
    },
    3000,
  );
  const items = await page
    .evaluate(() =>
      globalThis.HAXCMS.requestAvailability().store.manifest.items.map((i) => ({
        id: i.id,
        slug: i.slug,
        locked: !!(i.metadata && i.metadata.locked),
      })),
    )
    .catch(() => []);
  const goTo = (id) =>
    page.evaluate((itemId) => {
      globalThis.HAXCMS.requestAvailability().store.activeId = itemId;
    }, id);
  // lazy elements only load once they scroll into view
  const scrollThrough = () =>
    page.evaluate(async () => {
      const height = globalThis.document.documentElement.scrollHeight;
      for (let y = 0; y <= height; y += 700) {
        globalThis.scrollTo(0, y);
        await new Promise((r) => globalThis.setTimeout(r, 120));
      }
      globalThis.scrollTo(0, 0);
    });
  for (const item of items) {
    // demo/welcome holds every element HAX can insert: give it time
    const heavy = item.slug === "welcome";
    await step(
      `page ${item.slug}`,
      async () => {
        await goTo(item.id);
        await delay(heavy ? 5000 : 800);
        await scrollThrough();
        if (heavy) {
          await settle(page, 60000);
          await scrollThrough();
          await settle(page, 30000);
          return `${await page.evaluate(
            () =>
              new Set(
                [
                  ...globalThis.HAXCMS.requestAvailability().store.themeElement.querySelectorAll(
                    "*",
                  ),
                ]
                  .filter(
                    (el) =>
                      el.localName.includes("-") &&
                      globalThis.customElements.get(el.localName),
                  )
                  .map((el) => el.localName),
              ).size,
          )} defined tags in content`;
        }
        return "";
      },
      400,
    );
  }
  const ui = `globalThis.document.querySelector("haxcms-site-editor-ui")`;
  // a locked page refuses edit mode
  const editable = items.find((i) => !i.locked);
  if (editable) {
    await step("open an unlocked page", () => goTo(editable.id), 1500);
  }
  await step(
    "edit mode on",
    async () => {
      await page.evaluate(`${ui}._editButtonTap()`);
      await delay(4000);
      return `editMode=${await page.evaluate(`${ui}.editMode`)}`;
    },
    1000,
  );
  await step("insert block", () =>
    page.evaluate(() => {
      const body = globalThis.HaxStore.requestAvailability().activeHaxBody;
      const before = body.children.length;
      body.haxInsert("video-player", "", {
        source: "https://www.youtube.com/watch?v=LrS7dqokTLE",
      });
      body.haxInsert("p", "coverage sweep", {});
      return `${before} -> ${body.children.length} blocks`;
    }),
  );
  await step(
    "edit mode off (save)",
    async () => {
      await page.evaluate(`${ui}._editButtonTap()`);
      await delay(3000);
      return `editMode=${await page.evaluate(`${ui}.editMode`)}`;
    },
    1000,
  );
  await step(
    "outline designer",
    () => page.evaluate(`${ui}._outlineButtonTap()`),
    5000,
  );
  const closeDialog = () =>
    page.evaluate(() =>
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", { bubbles: true, detail: {} }),
      ),
    );
  await step("close dialog", closeDialog, 1000);
  // every admin route the editor knows (ADMIN_ROUTE_QUERY_PATHS)
  const uiSource = fs.readFileSync(
    path.join(
      ELEMENTS,
      "haxcms-elements",
      "lib",
      "core",
      "haxcms-site-editor-ui.js",
    ),
    "utf8",
  );
  const routeBlock = /const ADMIN_ROUTE_QUERY_PATHS = \{([\s\S]*?)\};/.exec(
    uiSource,
  );
  const routes = routeBlock
    ? [...routeBlock[1].matchAll(/^\s*"?([\w-]+)"?:/gm)].map((m) => m[1])
    : ["admin"];
  for (const route of routes) {
    await step(
      `admin ${route}`,
      async () => {
        await page.evaluate(`${ui}.setAdminPath("${route}", "push", false)`);
        await delay(2500);
        return page.evaluate(() => {
          const shell = globalThis.document.querySelector("haxcms-site-admin");
          const modal = globalThis.document.querySelector("simple-modal");
          return `shell=${!!shell} modal=${!!(modal && modal.opened)}`;
        });
      },
      500,
    );
  }
  await step("close dialog", closeDialog, 1000);
  await step("goggles on", () => page.evaluate(`${ui}.toggleGoggles()`), 3000);
  await step("goggles off", () => page.evaluate(`${ui}.toggleGoggles()`), 1500);
  await step("merlin", () =>
    page.evaluate(`${ui}.shadowRoot.querySelector("#merlin").click()`),
  );
  await step("close dialog", closeDialog, 1000);
  // themes last: a theme that fails to draw must not cost the steps above
  const themes = Object.values(
    JSON.parse(
      fs.readFileSync(
        path.join(ELEMENTS, "haxcms-elements", "lib", "themes.json"),
        "utf8",
      ),
    ),
  ).filter((t) => t.element && t.path);
  const themeList = THEME_LIMIT ? themes.slice(0, THEME_LIMIT) : themes;
  for (const theme of themeList) {
    await step(
      `theme ${theme.element}`,
      () =>
        page.evaluate(async (t) => {
          // same URL the dev server resolves the bare specifier to, so the
          // module is not loaded twice
          await import(t.path.replace(/^@haxtheweb\//, "/elements/"));
          globalThis.document.querySelector("haxcms-site-builder").themeName =
            t.element;
        }, theme),
      2000,
    );
  }
  try {
    recordJs(await page.coverage.stopJSCoverage(), name);
  } catch (e) {
    log.push(`FAIL  coverage: ${String(e.message).split("\n")[0]}`);
  }
  await context.close();
  return log;
}

// ---------------------------------------------------------------------------
// report
// ---------------------------------------------------------------------------
function lineStarts(source) {
  const starts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}
function lineAt(starts, offset) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

// ---------------------------------------------------------------------------
// SSR: what runs when every registry element is rendered by Lit SSR in node
// ---------------------------------------------------------------------------
// file -> { lines, called: Set("name:line"), seen: Set("name:line") }
const ssrFiles = new Map();
let ssrNote = null;

function runSsr() {
  const dir = path.join(OUT, "ssr-v8");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  // `hax audit ssr` renders in a child process it ends with a signal, and
  // node only writes coverage on a normal exit: write it as we go
  const preload = path.join(OUT, "ssr-preload.mjs");
  fs.writeFileSync(
    preload,
    'import v8 from "node:v8";\n' +
      'process.on("SIGTERM", () => process.exit(0));\n' +
      "setInterval(() => v8.takeCoverage(), 1000).unref();\n",
  );
  const res = spawnSync("hax", ["audit", "ssr", "--y", "--no-i"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: {
      ...process.env,
      NODE_V8_COVERAGE: dir,
      NODE_OPTIONS: `--import ${preload}`,
    },
  });
  if (res.error || res.status !== 0) {
    ssrNote = `hax audit ssr did not run: ${res.error ? res.error.message : `exit ${res.status}`}`;
    return;
  }
  const summary = /Rendering \d+ element\(s\)[^\n]*/.exec(res.stdout || "");
  ssrNote = summary ? summary[0] : "hax audit ssr ran";
  const realOf = new Map();
  for (const name of fs.readdirSync(dir)) {
    let doc = null;
    try {
      doc = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    } catch {
      continue;
    }
    for (const script of doc.result || []) {
      if (!script.url.startsWith("file:")) continue;
      if (!realOf.has(script.url)) {
        let rel = null;
        try {
          const real = fs.realpathSync(fileURLToPath(script.url));
          const r = path.relative(root, real).split(path.sep).join("/");
          if (r.startsWith("elements/") && !r.includes("/node_modules/")) {
            rel = r;
          }
        } catch {
          rel = null;
        }
        realOf.set(script.url, rel);
      }
      const file = realOf.get(script.url);
      if (!file) continue;
      let rec = ssrFiles.get(file);
      if (!rec) {
        const source = fs.readFileSync(path.join(root, file), "utf8");
        rec = {
          starts: lineStarts(source),
          called: new Set(),
          seen: new Set(),
        };
        ssrFiles.set(file, rec);
      }
      for (const fn of script.functions) {
        const own = fn.ranges[0];
        if (!own || !fn.functionName) continue;
        const key = `${fn.functionName}:${lineAt(rec.starts, own.startOffset)}`;
        rec.seen.add(key);
        if (own.count > 0) rec.called.add(key);
      }
    }
  }
}

function staticSelectorFindings() {
  const res = spawnSync(
    process.execPath,
    [path.join(root, "scripts", "dead-code-check.mjs"), "--all"],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  const out = [];
  const re = /^(\S+):(\d+)\s+\[unused-selector\] ([.#][\w-]+) /gm;
  let m;
  while ((m = re.exec(res.stdout || ""))) {
    out.push({ file: m[1], line: Number(m[2]), name: m[3] });
  }
  return out;
}

function report(inScope, pagesRun, sessionLog) {
  const rows = [];
  for (const [file, rec] of files) {
    if (!inScope(file) || isVendored(file)) continue;
    let unused = 0;
    for (let i = 0; i < rec.covered.length; i++) if (!rec.covered[i]) unused++;
    const starts = lineStarts(rec.source);
    const notInBrowser = [...rec.functions.values()]
      .filter((f) => !f.called)
      .map((f) => ({ name: f.name, line: lineAt(starts, f.start) }))
      .sort((a, b) => a.line - b.line);
    // the dev server rewrites import specifiers in place, so line numbers
    // match the file node loaded; only then can the two runs be compared
    const ssr = ssrFiles.get(file);
    const comparable = ssr && ssr.starts.length === starts.length;
    const ssrOnly = comparable
      ? notInBrowser.filter((f) => ssr.called.has(`${f.name}:${f.line}`))
      : [];
    const uncalled = notInBrowser.filter((f) => !ssrOnly.includes(f));
    rows.push({
      file,
      bytes: rec.source.length,
      unused,
      pages: rec.pages.size,
      functions: rec.functions.size,
      uncalled,
      ssrOnly,
      ssr: !ssr ? "not loaded" : comparable ? "compared" : "lines differ",
    });
  }
  rows.sort((a, b) => b.unused - a.unused);

  const loaded = new Set(files.keys());
  const neverLoaded = [];
  const ssrOnlyFiles = [];
  for (const pkg of packages) {
    for (const f of shippedFilesOf(pkg)) {
      if (!inScope(f) || loaded.has(f)) continue;
      (ssrFiles.has(f) ? ssrOnlyFiles : neverLoaded).push(f);
    }
  }
  neverLoaded.sort();
  ssrOnlyFiles.sort();
  const ssrOnlyRows = rows
    .filter((r) => r.ssrOnly.length)
    .sort((a, b) => b.ssrOnly.length - a.ssrOnly.length);
  const ssrOnlyNames = new Map();
  for (const r of ssrOnlyRows) {
    for (const f of r.ssrOnly) {
      ssrOnlyNames.set(f.name, (ssrOnlyNames.get(f.name) || 0) + 1);
    }
  }

  const lifecycle = [];
  for (const r of rows) {
    const hooks = r.uncalled.filter((f) => LIFECYCLE.has(f.name));
    if (hooks.length) {
      lifecycle.push({
        file: r.file,
        hooks: hooks.map((h) => `${h.name}:${h.line}`),
      });
    }
  }

  const deadCss = [...cssRules.values()]
    .filter((r) => !r.matched)
    .map((r) => ({
      selector: r.selector,
      hosts: [...r.hosts],
      snapshots: r.pages,
    }))
    .sort((a, b) => b.snapshots - a.snapshots);

  // static findings against what the browser saw
  const names = (sel) => sel.match(/[.#][A-Za-z_-][\w-]*/g) || [];
  const liveNames = new Set();
  const deadNames = new Set();
  for (const r of cssRules.values()) {
    for (const n of names(r.selector))
      (r.matched ? liveNames : deadNames).add(n);
  }
  const cross = staticSelectorFindings()
    .filter((f) => inScope(f.file))
    .map((f) => ({
      ...f,
      runtime: liveNames.has(f.name)
        ? "matched at runtime (static false positive)"
        : deadNames.has(f.name)
          ? "never matched at runtime (confirmed)"
          : "rule never reached a page",
    }));

  const total = rows.reduce((n, r) => n + r.bytes, 0);
  const totalUnused = rows.reduce((n, r) => n + r.unused, 0);
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  const md = [
    "# Coverage sweep",
    "",
    `${pagesRun} demo page(s)${sessionLog ? " and the HAXcms session" : ""}. ${rows.length} shipped file(s) loaded, ${kb(total)} served, ${kb(totalUnused)} (${total ? Math.round((totalUnused / total) * 100) : 0}%) never executed.`,
    "",
    "Not executed means not exercised by these pages. Review list, not a delete list.",
    "",
    `## Shipped files no page loaded (${neverLoaded.length})`,
    "",
    ...neverLoaded.map((f) => `- \`${f}\``),
    "",
    ...(ssrNote
      ? [
          "## Server rendering (Lit SSR in node)",
          "",
          `${ssrNote}. ${ssrFiles.size} element file(s) loaded in node.`,
          "",
          `### Files only SSR loaded, no page did (${ssrOnlyFiles.length})`,
          "",
          ...ssrOnlyFiles.map((f) => `- \`${f}\``),
          "",
          `### Functions only SSR ran, no page did (${[...ssrOnlyNames.values()].reduce((a, b) => a + b, 0)} in ${ssrOnlyRows.length} file(s))`,
          "",
          "Not dead: the server calls these. By name, most frequent first:",
          "",
          ...[...ssrOnlyNames.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 40)
            .map(([name, n]) => `- \`${name}\` in ${n} file(s)`),
          "",
          ...ssrOnlyRows.slice(0, 60).map(
            (r) =>
              `- \`${r.file}\`: ${r.ssrOnly
                .slice(0, 12)
                .map((f) => `${f.name}:${f.line}`)
                .join(", ")}${r.ssrOnly.length > 12 ? ", ..." : ""}`,
          ),
          "",
        ]
      : []),
    `## Loaded but a Lit hook never ran (${lifecycle.length})`,
    "",
    "The file was imported, yet the element in it never rendered on any page.",
    "",
    ...lifecycle.map((l) => `- \`${l.file}\`: ${l.hooks.join(", ")}`),
    "",
    "## Files by bytes never executed (top 100)",
    "",
    "| File | Size | Never executed | Pages | Functions never entered |",
    "| --- | --- | --- | --- | --- |",
    ...rows
      .slice(0, 100)
      .map(
        (r) =>
          `| \`${r.file}\` | ${kb(r.bytes)} | ${kb(r.unused)} (${Math.round((r.unused / r.bytes) * 100)}%) | ${r.pages} | ${r.uncalled.length} of ${r.functions} |`,
      ),
    "",
    `## Static unused-selector findings checked at runtime (${cross.length})`,
    "",
    ...[
      "never matched at runtime (confirmed)",
      "rule never reached a page",
      "matched at runtime (static false positive)",
    ].flatMap((state) => {
      const list = cross.filter((c) => c.runtime === state);
      return [
        `### ${state} (${list.length})`,
        "",
        ...list.map((c) => `- \`${c.file}:${c.line}\` \`${c.name}\``),
        "",
      ];
    }),
    `## Style rules that never matched (${deadCss.length}, top 300 by how often they were adopted)`,
    "",
    ...deadCss
      .slice(0, 300)
      .map(
        (r) =>
          `- \`${r.selector.replace(/`/g, "'")}\` in ${r.hosts.map((h) => `<${h}>`).join(", ")} (${r.snapshots} snapshot(s))`,
      ),
    "",
  ];
  if (sessionLog) {
    md.push("## HAXcms session steps", "", "```", ...sessionLog, "```", "");
  }
  if (pageErrors.length) {
    md.push(
      `## Pages with errors (${pageErrors.length})`,
      "",
      ...pageErrors.map((e) => `- ${e}`),
      "",
    );
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "report.md"), md.join("\n"));
  fs.writeFileSync(
    path.join(OUT, "data.json"),
    JSON.stringify(
      {
        files: rows,
        neverLoaded,
        ssrNote,
        ssrOnlyFiles,
        lifecycle,
        deadCss,
        staticSelectors: cross,
        sessionLog,
        pageErrors,
      },
      null,
      1,
    ),
  );
  console.log(
    `coverage-sweep: ${rows.length} file(s), ${kb(totalUnused)} of ${kb(total)} never executed, ` +
      `${neverLoaded.length} shipped file(s) never loaded, ${deadCss.length} style rule(s) never matched, ` +
      `${cross.filter((c) => c.runtime.startsWith("never")).length} static selector finding(s) confirmed.`,
  );
  console.log(`  report: ${path.relative(root, path.join(OUT, "report.md"))}`);
}

// ---------------------------------------------------------------------------
// run
// ---------------------------------------------------------------------------
async function main() {
  const unknown = ONLY.filter((p) => !packages.includes(p));
  if (unknown.length)
    throw new Error(`unknown package(s): ${unknown.join(", ")}`);
  const pagePackages = ONLY.length ? [...withDependents(ONLY)] : packages;
  const pages = RUN_DEMOS ? demoPages(pagePackages) : [];
  const inScope = ONLY.length
    ? (file) => ONLY.includes(file.split("/")[1])
    : () => true;

  const server = await startDevServer({
    readCliArgs: false,
    readFileConfig: false,
    logStartMessage: false,
    config: {
      rootDir: root,
      port: PORT,
      watch: false,
      open: false,
      dedupe: true,
      nodeResolve: { exportConditions: ["browser", "development"] },
      // same redirect as web-dev-server.config.mjs
      middleware: [
        (context, next) => {
          const m = context.url.match(/^\/@haxtheweb\/([^/?#]+)\/(.*)$/);
          if (m) {
            context.redirect(`/elements/${m[1]}/${m[2]}`);
            return undefined;
          }
          return next();
        },
      ],
    },
  });
  const browser = await chromium.launch();
  let sessionLog = null;
  try {
    let done = 0;
    const queue = [...pages];
    const worker = async () => {
      while (queue.length) {
        const rel = queue.shift();
        await runDemo(browser, rel);
        done++;
        if (done % 25 === 0 || done === pages.length) {
          console.log(`  demos ${done}/${pages.length}`);
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    if (RUN_HAXCMS) {
      console.log("  haxcms session");
      sessionLog = await runHaxcms(browser);
    }
  } finally {
    await browser.close();
    await server.stop();
  }
  if (RUN_SSR) {
    console.log("  hax audit ssr");
    runSsr();
  }
  report(inScope, pages.length, sessionLog);
}

main().catch((e) => {
  console.error(`coverage-sweep: ${e.message}`);
  process.exit(1);
});
