#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Focus not obscured check (WCAG 2.2 SC 2.4.11, AA), in every HAXcms theme.
 *
 * Invariant: when a control on a HAXcms site gets keyboard focus, it is not
 * entirely hidden behind content the site itself put over the page: a
 * sticky or fixed header, footer, banner, toolbar or floating button. Part
 * of it may be covered (that is 2.4.12, AAA); all of it may not.
 *
 * How: serves this repo with @web/dev-server and opens the haxcms-elements
 * demo site in Chromium in each theme from lib/themes.json (?theme=), at a
 * desktop and a phone width. It presses Tab through the page (the browser
 * scrolls each control into view, as it would for a person) and, for each
 * focused control, samples five points inside its box (the center and four
 * points just inside the corners) with elementFromPoint, walking into shadow
 * roots. A point counts as covered when what is on top there is neither the
 * focused control nor inside it, and sits inside something positioned fixed
 * or sticky. The control is obscured when every point is covered.
 *
 * A focused control drawn entirely outside the viewport is listed as
 * "off screen" (advisory): that is usually a closed off-canvas menu whose
 * links still take focus, a 2.4.7 / 2.4.3 question this check reports but
 * does not fail.
 *
 *   node scripts/focus-obscured-check.mjs                       every theme, both widths
 *   node scripts/focus-obscured-check.mjs --themes clean-one,polaris-flex-theme
 *   node scripts/focus-obscured-check.mjs --tabs 120 --page welcome
 *   node scripts/focus-obscured-check.mjs --json out.json --shots /tmp/fo
 *   node scripts/focus-obscured-check.mjs --motion               smooth scrolling on
 *   node scripts/focus-obscured-check.mjs --shard 2/4             every 4th theme from the 2nd
 *   node scripts/focus-obscured-check.mjs --chrome /usr/bin/google-chrome
 *
 * Exit 1 when a focused control is entirely obscured in any theme, 0
 * otherwise.
 */
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { startDevServer } from "@web/dev-server";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const demo = "/elements/haxcms-elements/demo/";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

// themes that render site data rather than a page of content
const SKIP = ["haxcms-json-theme", "haxcms-print-theme"];
const themesFile = path.join(
  root,
  "elements",
  "haxcms-elements",
  "lib",
  "themes.json",
);
const themes = arg(
  "themes",
  Object.keys(JSON.parse(fs.readFileSync(themesFile, "utf8")))
    .filter((t) => !SKIP.includes(t))
    .join(","),
)
  .split(",")
  .filter((t) => /^[a-z0-9-]+$/.test(t))
  // --shard i/n: every nth theme starting at the ith (1-based), so CI can
  // split the run across parallel jobs
  .filter((_t, i) => {
    const m = /^(\d+)\/(\d+)$/.exec(arg("shard", "1/1"));
    const n = m ? Number(m[2]) : 1;
    const k = m ? Number(m[1]) - 1 : 0;
    return i % n === k;
  });
const page = arg("page", "welcome");
const tabs = Number(arg("tabs", "80"));
const executablePath = arg("chrome", undefined);
const jsonOut = arg("json", undefined);
// --shots dir: a screenshot of the page each time a control is obscured
const shots = arg("shots", undefined);
const motion = process.argv.includes("--motion");
const WIDTHS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "phone", width: 390, height: 844 },
];

/**
 * Runs in the page: where focus is now, and whether something fixed or
 * sticky covers all of it.
 */
function inspectFocus() {
  let el = document.activeElement;
  while (el && el.shadowRoot && el.shadowRoot.activeElement) {
    el = el.shadowRoot.activeElement;
  }
  if (!el || el === document.body || el === document.documentElement) {
    return null;
  }
  const describe = (node) => {
    if (!node || !node.localName) return "";
    const label =
      node.getAttribute("aria-label") ||
      node.getAttribute("label") ||
      (node.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const host = node.getRootNode() && node.getRootNode().host;
    return (
      (host ? host.localName + " >> " : "") +
      node.localName +
      (node.id ? "#" + node.id : "") +
      (label ? ` "${label}"` : "")
    );
  };
  const parentOf = (node) =>
    node.parentElement ||
    (node.getRootNode && node.getRootNode().host) ||
    (node.assignedSlot ? node.assignedSlot : null);
  // composed containment: is node the focused element or inside it?
  const within = (node) => {
    for (let n = node; n; n = parentOf(n)) {
      if (n === el) return true;
    }
    return false;
  };
  // and is the focused element inside node (node draws it, e.g. its host)?
  const holds = (node) => {
    for (let n = el; n; n = parentOf(n)) {
      if (n === node) return true;
    }
    return false;
  };
  const deepHit = (x, y) => {
    let hit = document.elementFromPoint(x, y);
    while (hit && hit.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    return hit;
  };
  // does what is on top draw anything there? A transparent band (a footer
  // spanning the width for one button at its end) catches elementFromPoint
  // but hides nothing
  const paints = (node) => {
    if (!node || node.nodeType !== 1) return false;
    if (
      /^(img|svg|canvas|video|iframe|input|button|select|textarea|path|rect|circle|use|image)$/i.test(
        node.localName,
      )
    )
      return true;
    const cs = getComputedStyle(node);
    const bg = cs.backgroundColor;
    if (cs.backgroundImage !== "none") return true;
    if (bg && bg !== "transparent" && !bg.replace(/\s/g, "").endsWith(",0)"))
      return true;
    if (cs.backdropFilter && cs.backdropFilter !== "none") return true;
    for (const c of node.childNodes) {
      if (c.nodeType === 3 && c.textContent.trim()) return true;
    }
    return false;
  };
  // the nearest fixed or sticky box around what is on top, skipping any
  // that also hold the focused control (a theme whose whole host is
  // fixed scrolls its own content; that is not content laid over it)
  const coveringLayer = (node) => {
    for (let n = node; n && n !== document.documentElement; n = parentOf(n)) {
      if (n.nodeType !== 1) continue;
      const cs = getComputedStyle(n);
      if (cs.visibility === "hidden" || Number(cs.opacity) === 0) return null;
      if ((cs.position === "fixed" || cs.position === "sticky") && !holds(n)) {
        return n;
      }
    }
    return null;
  };
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) {
    return { control: describe(el), state: "no-box" };
  }
  const vw = globalThis.innerWidth;
  const vh = globalThis.innerHeight;
  if (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) {
    return { control: describe(el), state: "offscreen" };
  }
  const inset = (a, b) => Math.min(a + 2, b);
  const xs = [
    (r.left + r.right) / 2,
    inset(r.left, r.right),
    Math.max(r.right - 2, r.left),
  ];
  const ys = [
    (r.top + r.bottom) / 2,
    inset(r.top, r.bottom),
    Math.max(r.bottom - 2, r.top),
  ];
  const points = [
    [xs[0], ys[0]],
    [xs[1], ys[1]],
    [xs[2], ys[1]],
    [xs[1], ys[2]],
    [xs[2], ys[2]],
  ].filter(([x, y]) => x >= 0 && y >= 0 && x < vw && y < vh);
  const covers = [];
  let visible = 0;
  for (const [x, y] of points) {
    const hit = deepHit(x, y);
    if (!hit || within(hit) || holds(hit)) {
      visible++;
      continue;
    }
    const layer = paints(hit) ? coveringLayer(hit) : null;
    if (!layer) {
      // something ordinary is on top (an overlapping sibling): not the
      // fixed / sticky case this criterion is about
      visible++;
      continue;
    }
    covers.push(describe(layer));
  }
  return {
    control: describe(el),
    state: points.length && !visible ? "obscured" : "ok",
    covers: [...new Set(covers)],
  };
}

async function checkTheme(browser, base, theme, size) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    // --motion: smooth scrolling on, as for someone who has not asked for
    // reduced motion (the default run asks for reduced motion)
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  // only this checkout is served: outside requests (demo media, avatars)
  // are aborted so the page settles fast and the same way every run
  await context.route(
    (url) => url.hostname !== "localhost",
    (route) => route.abort(),
  );
  const tab = await context.newPage();
  const result = { theme, size: size.name, obscured: [], offscreen: [] };
  try {
    await tab.goto(`${base}${demo}index.html?theme=${theme}`);
    await tab.waitForFunction(
      () =>
        globalThis.HAXCMS &&
        globalThis.HAXCMS.instance &&
        globalThis.HAXCMS.instance.store.themeElement,
      null,
      { timeout: 60000 },
    );
    await tab.evaluate((slug) => {
      globalThis.history.pushState({}, "", slug);
      globalThis.dispatchEvent(new globalThis.PopStateEvent("popstate"));
    }, page);
    await tab.waitForFunction(
      () => globalThis.HAXCMS.instance.store.themeElement.children.length > 0,
      null,
      { timeout: 60000 },
    );
    await tab.waitForLoadState("networkidle").catch(() => {});
    // the network bar is demo chrome pinned over this demo page, not part
    // of a HAXcms site; take it out so it is not counted against themes
    await tab.evaluate(() => {
      document.querySelectorAll("hax-network-bar").forEach((n) => n.remove());
    });
    await tab.evaluate(() => globalThis.scrollTo(0, 0));
    const seen = new Set();
    for (let i = 0; i < tabs; i++) {
      await tab.keyboard.press("Tab");
      // let the page settle: the browser's scroll into view (animated where
      // scroll-behavior is smooth) and the theme's own scroll out from under
      // a pinned bar; wait until the focused control stops moving
      await tab.evaluate(
        () =>
          new Promise((resolve) => {
            let el = document.activeElement;
            while (el && el.shadowRoot && el.shadowRoot.activeElement) {
              el = el.shadowRoot.activeElement;
            }
            let last = "";
            let same = 0;
            let frames = 0;
            const tick = () => {
              const r = el ? el.getBoundingClientRect() : { top: 0, left: 0 };
              const now = `${r.top},${r.left}`;
              same = now === last ? same + 1 : 0;
              last = now;
              if (same >= 3 || frames++ > 90) resolve();
              else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }),
      );
      const f = await tab.evaluate(inspectFocus);
      if (!f) continue;
      const key = f.control;
      if (seen.has(key)) continue;
      seen.add(key);
      if (f.state === "obscured") {
        result.obscured.push(f);
        if (shots) {
          fs.mkdirSync(shots, { recursive: true });
          await tab.screenshot({
            path: path.join(
              shots,
              `${theme}-${size.name}-${result.obscured.length}.png`,
            ),
          });
        }
      }
      if (f.state === "offscreen") result.offscreen.push(f.control);
    }
  } catch (e) {
    result.error = String((e && e.message) || e).split("\n")[0];
  } finally {
    await context.close().catch(() => {});
  }
  return result;
}

async function main() {
  const server = await startDevServer({
    config: {
      rootDir: root,
      port: Number(arg("port", "8790")),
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
  try {
    for (const theme of themes) {
      for (const size of WIDTHS) {
        const r = await checkTheme(browser, base, theme, size);
        results.push(r);
        const note = r.error
          ? `error: ${r.error}`
          : `${r.obscured.length} obscured, ${r.offscreen.length} off screen`;
        console.log(`${theme} (${size.name}): ${note}`);
        for (const o of r.obscured) {
          console.log(`  OBSCURED ${o.control}  under ${o.covers.join(", ")}`);
        }
      }
    }
  } finally {
    await browser.close().catch(() => {});
    await server.stop();
  }
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
  const failing = results.filter((r) => r.obscured.length);
  const offscreen = results.filter((r) => r.offscreen.length);
  if (offscreen.length) {
    console.log(
      `\nAdvisory: focus went to controls drawn off screen in ${offscreen.length} theme/width run(s) (usually a closed off-canvas menu).`,
    );
  }
  const errors = results.filter((r) => r.error);
  console.log(
    `\nfocus-obscured: ${results.length} run(s), ${failing.length} with a control hidden under fixed or sticky content, ${errors.length} error(s).`,
  );
  if (failing.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
