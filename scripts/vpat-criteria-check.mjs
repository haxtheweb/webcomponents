#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * VPAT criteria check: the WCAG 2.2 A and AA criteria axe-core does not
 * test, scripted against the three things HAX's conformance reports cover
 * (haxtheweb/issues#3470 item 6, haxtheweb/issues#3522):
 *
 *   themes   every HAXcms theme, on the haxcms-elements demo site
 *   blocks   every HAX block, as HAX inserts it, on one page
 *   editor   the HAXcms editor (demo site, edit mode on)
 *
 * Invariants it reports on, one per criterion:
 *
 *   1.3.4  no style sheet shows, hides or rotates content by orientation
 *   1.4.4  at 200% zoom (half the CSS width) no text is cut off that was
 *          whole at 100%
 *   1.4.11 fields have a boundary, and icon-only buttons an icon, of 3:1
 *          against what is around them, light and dark
 *   1.4.12 with WCAG's text spacing applied in every tree, no text is cut
 *          off that was whole before
 *   1.4.13 a HAX tooltip shown on hover stays while the pointer moves onto
 *          it and closes on Escape
 *   2.1.4  no single printable key, pressed outside a field, does anything
 *   2.2.2  nothing moves, blinks or plays for over 5 seconds with motion
 *          allowed (listed for a person to confirm a pause control)
 *   2.3.1  no screen area of flash size changes brightness more than three
 *          times a second (screenshot sampling; a screen, not a PEAT run)
 *   2.4.5  each theme offers a way to a page besides its menu
 *   2.5.2  pressing a control and releasing the pointer away from it
 *          changes nothing
 *   3.2.1  Tab moving focus never opens a page, a dialog, or edit mode
 *   3.2.2  changing a select, checkbox or radio never opens a page or a
 *          dialog
 *   3.3.1  question blocks say in text what is wrong (feedback captured
 *   3.3.3  for a person to judge whether it suggests the fix)
 *   4.1.3  toasts are live regions before their text arrives; question
 *          feedback lands in a live region
 *
 * Report-only: it writes JSON and a summary and exits 0, unless --strict,
 * which exits 1 on any finding. It becomes a gate once its findings are
 * fixed or baselined.
 *
 *   node scripts/vpat-criteria-check.mjs                       all surfaces
 *   node scripts/vpat-criteria-check.mjs --surfaces themes --themes clean-one
 *   node scripts/vpat-criteria-check.mjs --checks zoom,spacing --json out.json
 *   node scripts/vpat-criteria-check.mjs --shard 1/2 --chrome /usr/bin/google-chrome
 */
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { startDevServer } from "@web/dev-server";
import { chromium } from "playwright";
import { blockExamples } from "./hax-elements-demo-page.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = "/elements/haxcms-elements/demo/";
const BLOCKS_PATH = "/__vpat-blocks.html";
const CDN = /^https:\/\/cdn\.hax\.cloud\/cdn\/build\/es6\/node_modules\//;
const PROBES = fs.readFileSync(
  path.join(root, "scripts", "lib", "vpat-probes.js"),
  "utf8",
);
const AXE = fs.readFileSync(
  path.join(root, "node_modules", "axe-core", "axe.min.js"),
  "utf8",
);

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const list = (v) =>
  String(v)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const ALL_CHECKS = [
  "orientation",
  "zoom",
  "spacing",
  "contrast",
  "links",
  "tooltips",
  "keys",
  "motion",
  "flash",
  "ways",
  "pointer",
  "focus",
  "input",
  "questions",
  "status",
  "forms",
];
const checks = new Set(list(arg("checks", ALL_CHECKS.join(","))));
const surfaces = list(arg("surfaces", "themes,blocks,editor"));
const SKIP_THEMES = ["haxcms-json-theme", "haxcms-print-theme"];
const themeNames = list(
  arg(
    "themes",
    Object.keys(
      JSON.parse(
        fs.readFileSync(
          path.join(root, "elements/haxcms-elements/lib/themes.json"),
          "utf8",
        ),
      ),
    )
      .filter((t) => !SKIP_THEMES.includes(t))
      .join(","),
  ),
)
  .filter((t) => /^[a-z0-9-]+$/.test(t))
  .filter((_t, i) => {
    const m = /^(\d+)\/(\d+)$/.exec(arg("shard", "1/1"));
    const n = m ? Number(m[2]) : 1;
    const k = m ? Number(m[1]) - 1 : 0;
    return i % n === k;
  });
const executablePath = arg("chrome", process.env.VPAT_CHROMIUM);
const jsonOut = arg("json", undefined);
const strict = process.argv.includes("--strict");
const SIZE = { width: 1280, height: 800 };
const KEYS = "abcdefghijklmnopqrstuvwxyz0123456789/?.,;'[]-=".split("");
const POINTER_LIMIT = Number(arg("pointer-limit", "60"));
// the blocks page holds every block, so it gets more controls
const BLOCK_POINTER_LIMIT = Number(arg("block-pointer-limit", "400"));
const TAB_LIMIT = Number(arg("tabs", "60"));
const RELOAD_LIMIT = 12;

const settle = (page, ms = 400) => page.waitForTimeout(ms);
const probe = (page, name, ...args) =>
  page.evaluate(([n, a]) => globalThis.__vpat[n](...a), [name, args]);

/** answer cdn.hax.cloud from this checkout and abort other outside requests */
async function routeOutside(context, extra) {
  await context.route(
    (url) => !/^(localhost|127\.0\.0\.1)$/.test(url.hostname),
    async (route) => {
      const url = route.request().url();
      if (CDN.test(url)) {
        const rel = decodeURIComponent(
          new URL(url).pathname.replace(/^\/cdn\/build\/es6\//, ""),
        );
        const file = path.resolve(root, rel);
        if (file.startsWith(root + path.sep) && fs.existsSync(file)) {
          return route.fulfill({ path: file });
        }
      }
      return route.abort();
    },
  );
  if (extra) await extra(context);
}

function blocksPage() {
  const registry = JSON.parse(
    fs.readFileSync(path.join(root, "wc-registry.json"), "utf8"),
  );
  const examples = blockExamples();
  const modules = new Set();
  for (const { html } of examples) {
    for (const [, tag] of html.matchAll(/<([a-z][a-z0-9]*-[a-z0-9-]*)/g)) {
      if (registry[tag]) modules.add(registry[tag]);
    }
  }
  const scripts = [...modules]
    .sort()
    .map((m) => `<script type="module">import "/node_modules/${m}";</script>`)
    .join("\n");
  const sections = examples
    .map(
      ({ tag, html }) =>
        `<section data-block="${tag}" aria-label="${tag}">\n${html}\n</section>`,
    )
    .join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>All HAX blocks</title>
<style>:root { color-scheme: light dark; background: Canvas; color: CanvasText; }
main { max-width: 1000px; margin: 0 auto; padding: 16px; }</style>
<script src="/node_modules/@haxtheweb/deduping-fix/deduping-fix.js"></script>
${scripts}</head><body><main><h1>All HAX blocks</h1>
${sections}</main></body></html>`;
}

/** a surface: how to open it fresh in a context */
function surfaceLoader(kind, base, theme, query = "") {
  if (kind === "blocks") {
    const html = blocksPage();
    return {
      name: "blocks",
      prepare: (context) =>
        context.route(`${base}${BLOCKS_PATH}`, (route) =>
          route.fulfill({ contentType: "text/html", body: html }),
        ),
      open: async (page) => {
        await page.goto(`${base}${BLOCKS_PATH}`, { timeout: 180000 });
        await page
          .waitForFunction(
            () => document.querySelectorAll(":not(:defined)").length === 0,
            null,
            { timeout: 30000 },
          )
          .catch(() => {});
        await page.waitForLoadState("networkidle").catch(() => {});
        await settle(page, 750);
      },
    };
  }
  return {
    name: kind === "editor" ? "editor" : theme,
    base,
    open: async (page) => {
      await page.goto(`${base}${DEMO}index.html?theme=${theme}${query}`, {
        timeout: 120000,
      });
      await page.waitForFunction(
        () =>
          globalThis.HAXCMS &&
          globalThis.HAXCMS.instance &&
          globalThis.HAXCMS.instance.store.themeElement &&
          globalThis.HAXCMS.instance.store.themeElement.children.length > 0,
        null,
        { timeout: 90000 },
      );
      await page.waitForLoadState("networkidle").catch(() => {});
      // the network bar is demo chrome over this page, not part of a site
      await page.evaluate(() =>
        document.querySelectorAll("hax-network-bar").forEach((n) => n.remove()),
      );
      if (kind === "editor") {
        await page.evaluate(() => {
          globalThis.HAXCMS.instance.store.editMode = true;
        });
        await page
          .waitForFunction(
            () =>
              document.querySelector("hax-tray") ||
              document.body.getAttribute("data-edit-mode") !== null,
            null,
            { timeout: 20000 },
          )
          .catch(() => {});
        await page.waitForLoadState("networkidle").catch(() => {});
        await settle(page, 1000);
      }
      await page.evaluate(() => globalThis.scrollTo(0, 0));
      await settle(page, 500);
    },
  };
}

/** a fresh page on the surface with the probes loaded */
async function openFresh(context, surface) {
  for (const p of context.pages()) await p.close().catch(() => {});
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  await surface.open(page);
  await page.addScriptTag({ content: PROBES });
  return page;
}

async function withContext(browser, opts, surface, fn) {
  const context = await browser.newContext({
    viewport: SIZE,
    reducedMotion: "reduce",
    ...opts,
  });
  await routeOutside(context);
  if (surface.prepare) await surface.prepare(context);
  try {
    return await fn(context);
  } finally {
    await context.close().catch(() => {});
  }
}

const keyOf = (o) => `${o.owner}|${o.node}`;
const newOnly = (before, after) => {
  const seen = new Set(before.map(keyOf));
  return after.filter((a) => !seen.has(keyOf(a)));
};
const diffState = (a, b) => {
  const x = JSON.parse(a);
  const y = JSON.parse(b);
  return Object.keys(y)
    .filter((k) => x[k] !== y[k])
    .map((k) => `${k}: ${x[k]} -> ${y[k]}`);
};
/** a change that moves a person somewhere: not menus opening, which 2.5.2 still counts */
const contextChange = (changes) =>
  changes.filter((c) => {
    if (/^dialogs: (\d+) -> (\d+)/.test(c)) {
      const [, a, b] = /^dialogs: (\d+) -> (\d+)/.exec(c);
      return Number(b) > Number(a); // a dialog closing is not a new context
    }
    return /^(url|title|editMode)/.test(c);
  });

// ---- the checks; each gets (context, surface) and returns findings ----

async function checkLayout(context, surface, out) {
  const page = await openFresh(context, surface);
  if (checks.has("orientation")) {
    const portrait = await probe(page, "orientationRules");
    out.orientation = portrait.filter((r) => r.hidesOrRotates);
    out.orientationAdvisory = portrait.filter((r) => !r.hidesOrRotates);
  }
  if (checks.has("ways") && surface.name !== "blocks") {
    out.ways = await probe(page, "ways");
  }
  const before = await probe(page, "clippedText");
  if (checks.has("zoom")) {
    await page.setViewportSize({
      width: SIZE.width / 2,
      height: SIZE.height / 2,
    });
    await settle(page, 1200);
    const zoomed = await probe(page, "clippedText");
    out.zoom = newOnly(before, zoomed);
    await page.setViewportSize(SIZE);
    await settle(page, 800);
  }
  if (checks.has("spacing")) {
    const fresh = await probe(page, "clippedText");
    await probe(page, "injectSpacing");
    await settle(page, 1000);
    out.spacing = newOnly(fresh, await probe(page, "clippedText"));
  }
  if (checks.has("contrast")) {
    out.contrast = [
      ...(await probe(page, "nonTextContrast")),
      ...(await iconContrast(page)),
    ];
  }
  if (checks.has("links")) {
    await page.addScriptTag({ content: AXE });
    const r = await page.evaluate(async () => {
      const res = await globalThis.axe.run(document, {
        runOnly: { type: "rule", values: ["link-in-text-block"] },
        resultTypes: ["violations", "incomplete"],
      });
      const flat = (k) =>
        res[k].flatMap((v) =>
          v.nodes.map((n) =>
            n.target
              .map((t) => (Array.isArray(t) ? t.join(" >> ") : t))
              .join(" | "),
          ),
        );
      return { violations: flat("violations"), incomplete: flat("incomplete") };
    });
    out.links = r.violations;
    out.linksToReview = r.incomplete.length;
  }
}

async function checkTooltips(context, surface, out) {
  const page = await openFresh(context, surface);
  const tips = (await probe(page, "tooltips")).slice(0, 20);
  out.tooltips = [];
  out.tooltipsTried = 0;
  for (let i = 0; i < tips.length; i++) {
    const p = await probe(page, "tipTarget", i);
    if (!p) continue;
    await page.mouse.move(p.x, p.y);
    await settle(page, 700);
    const shown = await probe(page, "tipState", i);
    if (!shown || !shown.visible) continue;
    // something else drawn over the tooltip: the pointer can't reach it to
    // test, and a person can't read it either; report that on its own
    if (!shown.onTop) {
      out.tooltips.push({ ...tips[i], problems: ["covered by other content"] });
      continue;
    }
    out.tooltipsTried++;
    const problems = [];
    // hoverable: the pointer moves from the control onto the tooltip
    await page.mouse.move(shown.x, shown.y, { steps: 8 });
    await settle(page, 500);
    const onTip = await probe(page, "tipState", i);
    if (!onTip.visible) problems.push("closes when the pointer moves onto it");
    // dismissible: Escape closes it without moving the pointer away
    await page.mouse.move(p.x, p.y, { steps: 4 });
    await settle(page, 700);
    await page.keyboard.press("Escape");
    await settle(page, 400);
    const afterEsc = await probe(page, "tipState", i);
    if (afterEsc && afterEsc.visible) problems.push("Escape does not close it");
    if (problems.length) out.tooltips.push({ ...tips[i], problems });
    await page.mouse.move(1, SIZE.height - 1);
    await settle(page, 300);
  }
}

async function checkKeys(context, surface, out) {
  out.keys = [];
  let page = await openFresh(context, surface);
  let reloads = 0;
  for (const key of KEYS) {
    await page.evaluate(() => {
      let el = document.activeElement;
      while (el && el.shadowRoot && el.shadowRoot.activeElement) {
        el = el.shadowRoot.activeElement;
      }
      if (el && el.blur) el.blur();
    });
    // wait for the page to hold still, so lazy content isn't read as the key's doing
    let s0 = await probe(page, "state");
    for (let tries = 0; tries < 4; tries++) {
      await settle(page, 300);
      const again = await probe(page, "state");
      if (again === s0) break;
      s0 = again;
    }
    // the same wait with no key: a page still changing on its own is not
    // the key's doing
    await settle(page, 350);
    if ((await probe(page, "state")) !== s0) continue;
    const pages = context.pages().length;
    await page.keyboard.press(key);
    await settle(page, 350);
    const s1 = await probe(page, "state").catch(() => s0);
    const changed = diffState(s0, s1);
    if (context.pages().length > pages) changed.push("opened a new page");
    if (changed.length) {
      out.keys.push({ key, changes: changed });
      if (++reloads > RELOAD_LIMIT) break;
      page = await openFresh(context, surface);
    }
  }
}

async function checkFocus(context, surface, out) {
  out.focus = [];
  out.focusAdvisory = [];
  const page = await openFresh(context, surface);
  const pages = context.pages().length;
  let last = "";
  for (let i = 0; i < TAB_LIMIT; i++) {
    const s0 = await probe(page, "state").catch(() => null);
    await page.keyboard.press("Tab");
    await settle(page, 150);
    const a0 = await probe(page, "activeDeep").catch(() => "");
    await settle(page, 450);
    const a1 = await probe(page, "activeDeep").catch(() => "");
    const s1 = await probe(page, "state").catch(() => null);
    if (!s0 || !s1) {
      out.focus.push({ control: a0, changes: ["page navigated away"] });
      break;
    }
    const changes = contextChange(diffState(s0, s1));
    if (context.pages().length > pages) changes.push("opened a new page");
    if (a0 && a1 && a0 !== a1) changes.push(`focus moved on its own to ${a1}`);
    if (changes.length) out.focus.push({ control: a0, changes });
    const menus = diffState(s0, s1).filter((c) => /^expanded/.test(c));
    if (menus.length) out.focusAdvisory.push({ control: a0, changes: menus });
    if (a1 === last && i > 5) break; // focus stopped moving
    last = a1;
  }
}

async function checkPointer(context, surface, out) {
  out.pointer = [];
  const limit = surface.name === "blocks" ? BLOCK_POINTER_LIMIT : POINTER_LIMIT;
  const reloadLimit = surface.name === "blocks" ? 40 : RELOAD_LIMIT;
  let page = await openFresh(context, surface);
  let ctrls = await probe(page, "controls", limit);
  out.pointerTried = ctrls.length;
  let reloads = 0;
  for (let i = 0; i < ctrls.length; i++) {
    const p = await probe(page, "controlPoint", i).catch(() => null);
    if (!p) continue;
    const scope = ctrls[i].owner;
    // wait for the page to hold still after scrolling the control into view
    let s0 = await probe(page, "state", scope);
    for (let tries = 0; tries < 4; tries++) {
      await settle(page, 300);
      const again = await probe(page, "state", scope);
      if (again === s0) break;
      s0 = again;
    }
    const pages = context.pages().length;
    // the same pointer path twice: once only hovering and focusing (menus
    // that open on hover or focus open and close again, as pressing focuses
    // the control too), once pressing and letting go away from the control.
    // Only a difference between the two is the press's doing.
    const path = async (press) => {
      await page.mouse.move(p.x, p.y);
      if (press) await page.mouse.down();
      else
        await page
          .evaluate((idx) => {
            const el = (globalThis.__vpatControls || [])[idx];
            if (el && el.focus) el.focus({ preventScroll: true });
          }, i)
          .catch(() => {});
      await settle(page, 120);
      await page.mouse.move(p.x, Math.max(1, p.y - 400), { steps: 6 });
      await page.mouse.move(2, 2, { steps: 4 });
      if (press) await page.mouse.up();
      await settle(page, 700);
      return probe(page, "state", scope).catch(() => s0);
    };
    const hovered = await path(false);
    if (hovered !== s0) continue; // hovering alone left something changed
    await path(true);
    // hover over and away once more: a hover state left stuck by the
    // browser's own link dragging (no mouseleave during a drag) clears,
    // while anything the press itself did stays
    const s1 = await path(false);
    const changes = diffState(hovered, s1);
    if (context.pages().length > pages) changes.push("opened a new page");
    if (changes.length) {
      out.pointer.push({ ...ctrls[i], changes });
      if (++reloads > reloadLimit) break;
      page = await openFresh(context, surface);
      const again = await probe(page, "controls", limit);
      // same controls in the same order after a reload; stop if not
      if (again.length !== ctrls.length) break;
      ctrls = again;
    }
  }
}

async function checkInput(context, surface, out) {
  out.input = [];
  const page = await openFresh(context, surface);
  const count = await page.evaluate(() => {
    const els = globalThis.__vpat
      .deepAll()
      .filter(
        (el) =>
          (el.localName === "select" ||
            (el.localName === "input" && /^(checkbox|radio)$/.test(el.type))) &&
          !el.disabled &&
          el.getBoundingClientRect().width > 0,
      )
      .slice(0, 40);
    globalThis.__vpatInputs = els;
    return els.length;
  });
  out.inputTried = count;
  for (let i = 0; i < count; i++) {
    const s0 = await probe(page, "state").catch(() => null);
    if (!s0) break;
    const pages = context.pages().length;
    const what = await page.evaluate((idx) => {
      const el = globalThis.__vpatInputs[idx];
      if (!el || !el.isConnected) return null;
      el.scrollIntoView({ block: "center" });
      el.focus();
      if (el.localName === "select") {
        const next = [...el.options].findIndex(
          (o) => !o.selected && !o.disabled,
        );
        if (next < 0) return null;
        el.selectedIndex = next;
        el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
        el.dispatchEvent(
          new Event("change", { bubbles: true, composed: true }),
        );
      } else {
        el.click();
      }
      return globalThis.__vpat.describe(el);
    }, i);
    if (!what) continue;
    await settle(page, 500);
    const s1 = await probe(page, "state").catch(() => null);
    const changes = s1
      ? contextChange(diffState(s0, s1))
      : ["page navigated away"];
    if (context.pages().length > pages) changes.push("opened a new page");
    if (changes.length) {
      out.input.push({ control: what, changes });
      break; // the page is somewhere else now
    }
  }
}

async function checkQuestions(context, surface, out) {
  out.questions = [];
  const page = await openFresh(context, surface);
  const qs = await probe(page, "questions");
  for (let i = 0; i < qs.length; i++) {
    const before = await probe(page, "questionText", i);
    const liveBefore = await probe(page, "liveText");
    const p = await probe(page, "questionButton", i, "check");
    if (!p) {
      out.questions.push({ ...qs[i], result: "no check button found" });
      continue;
    }
    // first: check with nothing picked; then with a wrong answer
    const runs = [];
    for (const step of ["nothing picked", "wrong answer"]) {
      if (step === "wrong answer") {
        const reset = await probe(page, "questionButton", i, "reset");
        if (reset) {
          await page.mouse.click(reset.x, reset.y);
          await settle(page, 300);
        }
        const picked = await probe(page, "pickWrong", i);
        if (!picked) break;
        await settle(page, 200);
      }
      const b = await probe(page, "questionButton", i, "check");
      if (!b) break;
      await page.mouse.click(b.x, b.y);
      await settle(page, 600);
      const after = await probe(page, "questionText", i);
      const liveAfter = await probe(page, "liveText");
      const added = after.replace(before, "").trim().slice(0, 200);
      const announced = newOnly(
        liveBefore.map((l) => ({ owner: l.node, node: l.text })),
        liveAfter.map((l) => ({ owner: l.node, node: l.text })),
      ).map((l) => l.node);
      runs.push({ step, feedback: added, announced });
    }
    out.questions.push({ ...qs[i], runs });
  }
}

async function checkStatus(context, surface, out) {
  const page = await openFresh(context, surface);
  const before = await probe(page, "toastRegions");
  await page.evaluate(() =>
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-toast-show", {
        bubbles: true,
        composed: true,
        detail: { text: "VPAT status probe", duration: 4000 },
      }),
    ),
  );
  await settle(page, 600);
  const live = await probe(page, "liveText");
  out.status = {
    regionsBefore: before,
    announcedIn: live
      .filter((l) => /VPAT status probe/.test(l.text))
      .map((l) => l.node),
  };
}

// ---- forms: 3.2.2, 3.3.1, 3.3.3 on Site Settings, site creation and sign in ----

/** Site Settings sections that are forms (footer "form" in site-admin-sections.js) */
const SETTINGS_FORMS = [
  "site",
  "seo",
  "author",
  "appearance",
  "features",
  "blocks",
  "editor",
];
const FORMS_PATH = "/__vpat-forms.html";
const FORMS_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in and site creation</title>
<script>globalThis.process = globalThis.process || { env: { NODE_ENV: "production" } };</script>
<script src="/node_modules/@haxtheweb/deduping-fix/deduping-fix.js"></script>
<script type="module">
import { store } from "/elements/app-hax/lib/v2/AppHaxStore.js";
// the app shell isn't on this page: its sound and toast calls do nothing
store.appEl = store.appEl || { playSound() {}, reset() {} };
store.toast = () => {};
await import("/elements/app-hax/lib/v2/app-hax-site-login.js");
await import("/elements/app-hax/lib/v2/app-hax-site-creation-modal.js");
globalThis.__vpatFormsReady = true;
</script></head><body>
<app-hax-site-login></app-hax-site-login>
<app-hax-site-creation-modal></app-hax-site-creation-modal>
</body></html>`;
/** words that tell a person how to fix what they entered (3.3.3) */
const FIX_WORDS =
  /\b(enter|type|choose|select|pick|use|add|answer|must|at least|less than|more than|only|between|try again|check|allow|wait|in \d+ minute)/i;

async function openForms(context, base) {
  await context.route(`${base}${FORMS_PATH}`, (route) =>
    route.fulfill({ contentType: "text/html", body: FORMS_PAGE }),
  );
  for (const p of context.pages()) await p.close().catch(() => {});
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  await page.goto(`${base}${FORMS_PATH}`, { timeout: 120000 });
  await page.waitForFunction(() => globalThis.__vpatFormsReady, null, {
    timeout: 60000,
  });
  await settle(page, 800);
  await page.addScriptTag({ content: PROBES });
  return page;
}

/** a record of one error case and what a person is told */
function judge(out, where, c) {
  out.formCases.push({ where, ...c });
  if (!c.message && !(c.live || []).length) {
    out.errorId.push({ where, field: c.field, problem: "no error text" });
  } else if (c.marked === false) {
    out.errorId.push({
      where,
      field: c.field,
      problem: "the field in error is not marked invalid",
    });
  }
  const text = [c.message, ...(c.live || [])].join(" ");
  if (text && !c.securityException && !FIX_WORDS.test(text)) {
    out.errorFix.push({
      where,
      field: c.field,
      problem: `the message doesn't say how to fix it: "${text.slice(0, 120)}"`,
    });
  }
}

async function checkSettingsForms(context, surface, out) {
  for (const route of SETTINGS_FORMS) {
    const at = surfaceLoader(
      "editor",
      surface.base,
      "clean-one",
      `&admin=admin-${route}`,
    );
    // 3.2.2: change every field; none may move the person somewhere
    let page = await openFresh(context, at);
    await page
      .waitForFunction(
        () =>
          globalThis.__vpat
            .deepAll()
            .some((e) => e.localName === "haxcms-site-admin"),
        null,
        { timeout: 20000 },
      )
      .catch(() => {});
    await settle(page, 1500);
    const fields = await probe(page, "formFields", "haxcms-site-admin");
    out.formFieldsTried += fields.length;
    for (let i = 0; i < Math.min(fields.length, 30); i++) {
      const s0 = await probe(page, "state").catch(() => null);
      if (!s0) break;
      const what = await probe(page, "fieldChange", i).catch(() => null);
      if (!what) continue;
      await settle(page, 400);
      const s1 = await probe(page, "state").catch(() => null);
      const changes = s1
        ? contextChange(diffState(s0, s1))
        : ["page navigated away"];
      if (changes.length) {
        out.onInput.push({ where: `Site Settings: ${route}`, control: what, changes });
        break;
      }
    }
    // 3.3.1 / 3.3.3: empty each required field and read what is shown
    const required = fields
      .map((f, i) => ({ ...f, i }))
      .filter((f) => f.required);
    if (!required.length) continue;
    page = await openFresh(context, at);
    await settle(page, 1500);
    await probe(page, "formFields", "haxcms-site-admin");
    for (const f of required) {
      const cleared = await probe(page, "fieldClear", f.i).catch(() => false);
      if (!cleared) continue;
      await settle(page, 500);
      const e = await probe(page, "fieldError", f.i);
      const live = (await probe(page, "scopeLive", "haxcms-site-admin")).map(
        (l) => l.text,
      );
      const save = await page.evaluate(() => {
        const b = globalThis.__vpat
          .deepAll()
          .find(
            (el) =>
              el.localName === "button" &&
              /^save$/i.test((el.textContent || "").trim()) &&
              el.getBoundingClientRect().width > 0,
          );
        return b ? (b.disabled ? "blocked" : "allowed") : "none";
      });
      judge(out, `Site Settings: ${route}`, {
        field: e ? e.label || e.node : f.node,
        marked: e ? e.invalid : false,
        message: e ? e.message : "",
        live,
        save,
      });
    }
  }
}

async function checkSignIn(page, out) {
  const cases = [
    { name: "wrong username or password", detail: { status: 401 }, securityException: true },
    { name: "too many attempts", detail: { status: 429, retryAfter: 120 } },
    { name: "server unreachable", detail: { status: 0 } },
    { name: "session not confirmed", event: "app-hax-login-unverified" },
  ];
  for (const c of cases) {
    await page.evaluate((c) => {
      const el = document.querySelector("app-hax-site-login");
      el.reset();
      globalThis.dispatchEvent(
        new CustomEvent(c.event || "jwt-login-login-failed", {
          detail: c.detail || {},
        }),
      );
    }, c);
    await settle(page, 300);
    const shown = await page.evaluate(() => {
      const p = document
        .querySelector("app-hax-site-login")
        .shadowRoot.querySelector("#errorText");
      return {
        text: (p.textContent || "").replace(/\s+/g, " ").trim(),
        role: p.getAttribute("role") || p.getAttribute("aria-live") || "",
      };
    });
    judge(out, "Sign in", {
      field: c.name,
      message: shown.text,
      live: /^(status|alert|polite|assertive)$/.test(shown.role) ? [shown.text] : [],
      securityException: c.securityException,
    });
  }
}

async function checkCreation(page, out) {
  const open = (choices) =>
    page.evaluate(async (choices) => {
      const m = document.querySelector("app-hax-site-creation-modal");
      m.choices = choices;
      m.siteName = "";
      m.errorMessage = "";
      m.openModal();
      await m.updateComplete;
    }, choices);
  const read = () =>
    page.evaluate(() => {
      const m = document.querySelector("app-hax-site-creation-modal");
      const sr = m.shadowRoot;
      const input = sr.querySelector("#siteName");
      const native =
        input.localName === "simple-fields-field" && input.shadowRoot
          ? input.shadowRoot.querySelector("input")
          : input;
      const err = sr.querySelector("#siteNameError");
      const fields = [...sr.querySelectorAll("simple-fields-field")].map(
        (f) => ({ label: f.label, invalid: f.error === true }),
      );
      return {
        nameInvalid:
          input.error === true ||
          (native && native.getAttribute("aria-invalid") === "true"),
        message: (err.textContent || "").replace(/\s+/g, " ").trim(),
        role: err.getAttribute("role") || "",
        fields,
      };
    });
  // the name: each rule the name field enforces
  const names = [
    { name: "site name too short", value: "ab" },
    { name: "site name emptied", value: "" },
  ];
  await open([]);
  for (const n of names) {
    await page.evaluate((v) => {
      const m = document.querySelector("app-hax-site-creation-modal");
      // the name field as a person fills it: a value, then the test value
      for (const value of ["seed", v]) {
        m._handleSiteNameInput({ detail: { value } });
      }
      m.validateSiteName();
    }, n.value);
    await settle(page, 300);
    const r = await read();
    judge(out, "Site creation", {
      field: n.name,
      marked: r.nameInvalid,
      message: r.message,
      live: r.role === "alert" && r.message ? [r.message] : [],
    });
  }
  // a Kit question the person must answer
  await open([{ id: "school", label: "School name", type: "text", required: true }]);
  await page.evaluate(async () => {
    const m = document.querySelector("app-hax-site-creation-modal");
    // the name as a person types it: set straight on the property, the name
    // field re-rendered with it, reported it back and revalidated, which
    // cleared the question's error before it was read (a probe artifact)
    m._handleSiteNameInput({ detail: { value: "Valid name" } });
    await m.updateComplete;
    await new Promise((r) => setTimeout(r, 300));
    await m.createSite();
  });
  await settle(page, 400);
  const r = await read();
  const q = r.fields.find((f) => f.label === "School name");
  judge(out, "Site creation", {
    field: "required Kit question left blank",
    marked: q ? q.invalid : false,
    message: r.message,
    live: r.role === "alert" && r.message ? [r.message] : [],
  });
  // reaching the question must not drop the error before it is read
  const kept = await page.evaluate(() => {
    const m = document.querySelector("app-hax-site-creation-modal");
    const f = m.shadowRoot.querySelector("simple-fields-field");
    if (!f) return null;
    const n = f.shadowRoot.querySelector("input, select, textarea") || f;
    n.focus();
    f.dispatchEvent(new FocusEvent("focusin", { bubbles: true, composed: true }));
    return f.error === true;
  });
  if (q && q.invalid && kept === false) {
    out.errorId.push({
      where: "Site creation",
      field: "required Kit question left blank",
      problem: "the error is dropped when focus reaches the field",
    });
  }
  if (r.nameInvalid) {
    out.errorId.push({
      where: "Site creation",
      field: "required Kit question left blank",
      problem: "the site name is marked invalid for an error in another field",
    });
  }
}

async function checkForms(context, surface, out) {
  out.onInput = [];
  out.errorId = [];
  out.errorFix = [];
  out.formCases = [];
  out.formFieldsTried = 0;
  await checkSettingsForms(context, surface, out);
  const page = await openForms(context, surface.base);
  await checkSignIn(page, out);
  await checkCreation(page, out);
}

async function checkMotion(browser, surface, out) {
  await withContext(
    browser,
    { reducedMotion: "no-preference" },
    surface,
    async (context) => {
      const page = await openFresh(context, surface);
      await settle(page, 1500);
      if (checks.has("motion")) {
        out.motion = (await probe(page, "motion")).filter(
          (m) => m.longerThan5s,
        );
      }
      if (checks.has("flash")) out.flash = await flashScreen(page);
    },
  );
}

/**
 * 1.4.11 for icon-only buttons, from the pixels: the button's most common
 * color is its background, and the icon is what its strongest 1.5% of
 * pixels reach against it. Under 3:1 is reported.
 */
async function iconContrast(page) {
  let sharp;
  try {
    sharp = (await import("sharp")).default;
  } catch {
    return [];
  }
  const found = (await probe(page, "iconButtons")).slice(0, 60);
  const out = [];
  const lin = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const lum = ([r, g, b]) =>
    0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const ratio = (a, b) => {
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  await page.mouse.move(1, 1);
  for (let i = 0; i < found.length; i++) {
    // styles settle most icons exactly; the screen is measured only when
    // they can't (image icons, background images and gradients)
    const styled = await probe(page, "iconComputed", i).catch(() => null);
    if (styled !== null) {
      if (styled < 3) {
        out.push({ ...found[i], kind: "icon", ratio: styled, from: "styles" });
      }
      continue;
    }
    const r = await probe(page, "iconRect", i).catch(() => null);
    if (!r) continue;
    const vp = page.viewportSize();
    const x = Math.max(0, Math.floor(r.x));
    const y = Math.max(0, Math.floor(r.y));
    const width = Math.min(vp.width - x, Math.ceil(r.width));
    const height = Math.min(vp.height - y, Math.ceil(r.height));
    if (width < 4 || height < 4) continue;
    await settle(page, 60);
    const buf = await page.screenshot({ clip: { x, y, width, height } });
    const { data, info } = await sharp(buf)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const counts = new Map();
    const px = info.width * info.height;
    for (let p = 0; p < px; p++) {
      // 8 levels a channel: anti-aliased edges fold into their color
      const key = [0, 1, 2].map((c) => data[p * 3 + c] >> 5).join(",");
      const e = counts.get(key) || { n: 0, sum: [0, 0, 0] };
      e.n++;
      for (let c = 0; c < 3; c++) e.sum[c] += data[p * 3 + c];
      counts.set(key, e);
    }
    const mode = [...counts.values()].sort((m, n) => n.n - m.n)[0];
    const bg = mode.sum.map((v) => v / mode.n);
    // the icon's core: the contrast that its strongest 1.5% of pixels reach
    // (thin, anti-aliased strokes cover little of a button)
    const each = [];
    for (let p = 0; p < px; p++) {
      each.push(ratio([data[p * 3], data[p * 3 + 1], data[p * 3 + 2]], bg));
    }
    each.sort((m, n) => n - m);
    // a flat crop means nothing was painted there yet (an icon still
    // loading): not measured, rather than a false 1:1
    if (each[0] < 1.05) continue;
    const best = each[Math.max(2, Math.floor(px * 0.015))] || 1;
    if (best < 3) {
      out.push({
        ...found[i],
        kind: "icon",
        // measured from the screen (an image icon or an image or gradient
        // behind it): a cue for a look by eye, not a finding, because a
        // crop can catch a menu mid-move or the wrong layer
        from: "screen",
        ratio: Math.round(best * 100) / 100,
      });
    }
  }
  return out;
}

/**
 * 2.3.1 screen: 24 screenshots about 100 ms apart, each cut into 40 px
 * cells; a cell flashes when its relative luminance swings by 0.1 or more
 * one way and then back, with the darker state under 0.8. A screen area of
 * about 341 x 256 px (54 cells) flashing more than three times a second is
 * reported.
 */
async function flashScreen(page) {
  let sharp;
  try {
    sharp = (await import("sharp")).default;
  } catch {
    return { skipped: "sharp not installed" };
  }
  const cols = SIZE.width / 40;
  const rows = SIZE.height / 40;
  const frames = [];
  const t0 = Date.now();
  for (let i = 0; i < 24; i++) {
    const buf = await page.screenshot({ type: "jpeg", quality: 60 });
    const { data } = await sharp(buf)
      .resize(cols, rows, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const lum = [];
    for (let p = 0; p < cols * rows; p++) {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      lum.push(
        0.2126 * f(data[p * 3]) +
          0.7152 * f(data[p * 3 + 1]) +
          0.0722 * f(data[p * 3 + 2]),
      );
    }
    frames.push(lum);
    await page.waitForTimeout(60);
  }
  const seconds = (Date.now() - t0) / 1000;
  let flashingCells = 0;
  let worst = 0;
  for (let c = 0; c < cols * rows; c++) {
    let dir = 0;
    let swings = 0;
    let ref = frames[0][c];
    for (let f = 1; f < frames.length; f++) {
      const v = frames[f][c];
      const d = v - ref;
      if (Math.abs(d) >= 0.1 && Math.min(v, ref) < 0.8) {
        const nd = Math.sign(d);
        if (dir && nd !== dir) swings++;
        dir = nd;
        ref = v;
      }
    }
    const perSecond = swings / 2 / seconds;
    worst = Math.max(worst, perSecond);
    if (perSecond > 3) flashingCells++;
  }
  return {
    seconds: Math.round(seconds * 10) / 10,
    flashingCells,
    worstPerSecond: Math.round(worst * 10) / 10,
    fails: flashingCells >= 54,
  };
}

async function runSurface(browser, surface, scheme) {
  const out = { surface: surface.name };
  const time = Date.now();
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      (out.errors = out.errors || []).push(
        `${name}: ${String((e && e.message) || e).split("\n")[0]}`,
      );
    }
  };
  await withContext(browser, {}, surface, async (context) => {
    if (
      ["orientation", "zoom", "spacing", "contrast", "links", "ways"].some(
        (c) => checks.has(c),
      )
    )
      await step("layout", () => checkLayout(context, surface, out));
    if (checks.has("tooltips"))
      await step("tooltips", () => checkTooltips(context, surface, out));
    if (checks.has("keys"))
      await step("keys", () => checkKeys(context, surface, out));
    if (checks.has("focus"))
      await step("focus", () => checkFocus(context, surface, out));
    if (checks.has("pointer"))
      await step("pointer", () => checkPointer(context, surface, out));
    if (checks.has("input"))
      await step("input", () => checkInput(context, surface, out));
    if (checks.has("questions") && surface.name === "blocks")
      await step("questions", () => checkQuestions(context, surface, out));
    if (checks.has("status") && surface.name === "editor")
      await step("status", () => checkStatus(context, surface, out));
    if (checks.has("forms") && surface.name === "editor")
      await step("forms", () => checkForms(context, surface, out));
  });
  if (checks.has("contrast") && scheme !== "light") {
    await step("contrast dark", () =>
      withContext(
        browser,
        { colorScheme: "dark" },
        surface,
        async (context) => {
          const page = await openFresh(context, surface);
          out.contrastDark = [
            ...(await probe(page, "nonTextContrast")),
            ...(await iconContrast(page)),
          ];
        },
      ),
    );
  }
  if (checks.has("motion") || checks.has("flash")) {
    await step("motion", () => checkMotion(browser, surface, out));
  }
  out.seconds = Math.round((Date.now() - time) / 1000);
  return out;
}

const count = (r) =>
  [
    "orientation",
    "zoom",
    "spacing",
    "contrast",
    "contrastDark",
    "links",
    "tooltips",
    "keys",
    "motion",
    "pointer",
    "focus",
    "input",
    "onInput",
    "errorId",
    "errorFix",
  ].reduce(
    (n, k) =>
      n +
      (Array.isArray(r[k])
        ? r[k].filter((x) => !(x && x.from === "screen")).length
        : 0),
    0,
  ) +
  (r.flash && r.flash.fails ? 1 : 0);

async function main() {
  const server = await startDevServer({
    config: {
      rootDir: root,
      port: Number(arg("port", "8791")),
      nodeResolve: true,
      watch: false,
    },
    readCliArgs: false,
    readFileConfig: false,
    logStartMessage: false,
  });
  const base = `http://localhost:${server.config.port}`;
  const browser = await chromium.launch(
    executablePath ? { executablePath } : {},
  );
  const results = [];
  const write = () => {
    if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
  };
  try {
    const plan = [];
    if (surfaces.includes("editor"))
      plan.push(surfaceLoader("editor", base, "clean-one"));
    if (surfaces.includes("blocks")) plan.push(surfaceLoader("blocks", base));
    if (surfaces.includes("themes")) {
      for (const t of themeNames) plan.push(surfaceLoader("themes", base, t));
    }
    for (const surface of plan) {
      const r = await runSurface(browser, surface);
      results.push(r);
      write();
      console.log(
        `${r.surface}: ${count(r)} finding(s) in ${r.seconds}s${
          r.errors ? `, errors: ${r.errors.join("; ")}` : ""
        }`,
      );
    }
  } finally {
    await browser.close().catch(() => {});
    await server.stop();
  }
  write();
  const total = results.reduce((n, r) => n + count(r), 0);
  console.log(
    `\nvpat-criteria: ${results.length} surface(s), ${total} finding(s).`,
  );
  if (strict && total) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
