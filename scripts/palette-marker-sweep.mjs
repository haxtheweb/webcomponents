#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Palette list-marker sweep (haxtheweb/issues#3523).
 *
 * Invariant: on every site theme, in every DDD palette and both color
 * schemes, the list markers (bullets and numbers, nested ones included) of
 * the Theme Preview Specimen page hold 3:1 against what is behind them
 * (WCAG 1.4.11). axe's color-contrast rule does not look at ::marker, so the
 * contrast gate (scripts/contrast-check.mjs) cannot see this.
 *
 * How: the clean-one demo site is served locally (scripts/lib/demo-runner.mjs),
 * each theme in elements/haxcms-elements/lib/themes.json gets its own page
 * (a design system bridge a theme activates stays active, so themes never
 * share a page), the site is switched to it, Theme Preview's Specimen page
 * is turned on (store.themePreviewSpecimen), and then for each color scheme
 * and each palette in DDDPaletteRegistry every li in the theme's content has
 * its ::marker color read and measured against the first opaque background
 * behind it (shadow and slot boundaries crossed, translucent layers
 * composited, the page canvas last).
 *
 *   node scripts/palette-marker-sweep.mjs                    every theme
 *   node scripts/palette-marker-sweep.mjs --themes a,b       only these theme tags
 *   node scripts/palette-marker-sweep.mjs --json out.json    also write every failure
 *
 * Exits 1 when any marker is under 3:1. Uses Chromium through Playwright
 * (PLAYWRIGHT_BROWSERS_PATH / MARKER_CHROMIUM to point at a browser).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  launchChromium,
  openPage,
  runPool,
  startServer,
  waitForSettledRender,
} from "./lib/demo-runner.mjs";
import { DDDPaletteRegistry } from "../elements/d-d-d/lib/DDDPaletteRegistry.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN = 3;
const SITE = "/elements/clean-one/demo/index.html";
const CONCURRENCY = Number(process.env.MARKER_CONCURRENCY) || 2;
const PAGE_TIMEOUT = 60000;

const argv = process.argv.slice(2);
const option = (name) => {
  const i = argv.indexOf(name);
  return i !== -1 && argv[i + 1] ? argv[i + 1] : null;
};

const themes = JSON.parse(
  fs.readFileSync(
    path.join(root, "elements/haxcms-elements/lib/themes.json"),
    "utf8",
  ),
);
// themes that never draw page content for a visitor, with the reason
const SKIP = {
  "haxcms-json-theme": "outputs the page as data, never draws its lists",
};
const only = option("--themes") ? option("--themes").split(",") : null;
const picked = Object.values(themes)
  .filter((t) => !only || only.includes(t.element))
  .filter((t) => {
    if (SKIP[t.element]) {
      console.log(
        `palette markers: skipping ${t.element}, it ${SKIP[t.element]}`,
      );
      return false;
    }
    return true;
  })
  .map((t) => ({
    tag: t.element,
    // @haxtheweb/<package>/<file> is served from elements/<package>/<file>
    src: `/elements/${t.path.replace(/^@haxtheweb\//, "")}`,
  }));
const palettes = DDDPaletteRegistry.map((p) => p.dataPalette);

// runs in the page: switch the site to a theme and show the Specimen page
async function showSpecimen({ tag, src }) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await import(src);
  globalThis.HAXCMS.setTheme(tag);
  const deadline = Date.now() + 20000;
  let theme = null;
  while (Date.now() < deadline) {
    theme = document.querySelector(".haxcms-theme-element");
    if (theme && theme.localName === tag && theme.shadowRoot) {
      break;
    }
    await sleep(100);
  }
  if (!theme || theme.localName !== tag) {
    return "theme never rendered";
  }
  if (theme.updateComplete) {
    await theme.updateComplete;
  }
  // an inner page, reached through the router the way a visitor gets there:
  // a theme whose home route is a post listing (haxor-slevin) only draws
  // page content off the home route
  const store = globalThis.HAXCMS.instance.store;
  const inner = (store.manifest.items || []).find((item) => item.parent);
  if (inner && inner.slug) {
    globalThis.history.pushState(null, "", inner.slug);
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    while (Date.now() < deadline && store.activeId !== inner.id) {
      await sleep(100);
    }
  }
  store.themePreviewSpecimen = true;
  // the Specimen's lists, drawn where a visitor can see them
  while (Date.now() < deadline) {
    const shown = [...theme.querySelectorAll("li")].filter(
      (li) => li.offsetParent,
    );
    if (shown.length > 5) {
      return null;
    }
    await sleep(100);
  }
  return "no Specimen list is visible, so no marker was measured";
}

// runs in the page: set a palette and read every marker against its backdrop
async function measureMarkers(palette) {
  const theme = document.querySelector(".haxcms-theme-element");
  theme.setAttribute("data-palette", palette);
  if (theme.updateComplete) {
    await theme.updateComplete;
  }
  await new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(r)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  // any CSS color (oklab, color-mix results, color()) to sRGB 0-255 + alpha
  const rgba = (value) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1);
  };
  const lum = (c) => {
    const [r, g, b] = c.slice(0, 3).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const parentOf = (n) =>
    n.assignedSlot || n.parentElement || (n.getRootNode() || {}).host || null;
  const pageCanvas = () => {
    const scheme = getComputedStyle(document.documentElement).colorScheme;
    const dark =
      globalThis.matchMedia("(prefers-color-scheme: dark)").matches &&
      !/^light$/.test(scheme.trim());
    return dark ? [18, 18, 18, 1] : [255, 255, 255, 1];
  };
  const backdrop = (el) => {
    const layers = [];
    for (let n = el; n; n = parentOf(n)) {
      const c = rgba(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) {
          break;
        }
      }
    }
    let base = pageCanvas();
    for (let i = layers.length - 1; i >= 0; i--) {
      base = over(layers[i], base);
    }
    return base;
  };
  const out = [];
  for (const li of theme.querySelectorAll("li")) {
    const list = li.parentElement;
    if (getComputedStyle(li).listStyleType === "none" || !li.offsetParent) {
      continue;
    }
    const depth = (() => {
      let d = 0;
      for (let n = list; n && n !== theme; n = n.parentElement) {
        if (n.localName === "li") {
          d++;
        }
      }
      return d;
    })();
    const bg = backdrop(li);
    const fg = over(rgba(getComputedStyle(li, "::marker").color), bg);
    out.push({
      list: list.localName,
      nested: depth > 0,
      ratio: Math.round(ratio(fg, bg) * 100) / 100,
      fg: fg.slice(0, 3).map(Math.round),
      bg: bg.slice(0, 3).map(Math.round),
    });
  }
  return out;
}

async function sweepTheme(browser, origin, theme) {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  });
  const failures = [];
  try {
    const page = await openPage(context, origin, SITE, PAGE_TIMEOUT);
    const err = await page.evaluate(showSpecimen, theme);
    if (err) {
      return { tag: theme.tag, error: err, failures };
    }
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await waitForSettledRender(page);
      for (const palette of palettes) {
        const markers = await page.evaluate(measureMarkers, palette);
        // one entry per scheme x palette x list kind x level: the worst one
        const worst = {};
        for (const m of markers) {
          const key = `${m.list}${m.nested ? " nested" : ""}`;
          if (!worst[key] || m.ratio < worst[key].ratio) {
            worst[key] = m;
          }
        }
        for (const [kind, m] of Object.entries(worst)) {
          if (m.ratio < MIN) {
            failures.push({ scheme, palette, kind, ...m });
          }
        }
      }
    }
    return { tag: theme.tag, failures };
  } catch (e) {
    return {
      tag: theme.tag,
      error: String((e && e.message) || e).split("\n")[0],
      failures,
    };
  } finally {
    await context.close().catch(() => {});
  }
}

const browser = await launchChromium(process.env.MARKER_CHROMIUM);
const { server, origin } = await startServer(
  root,
  Number(process.env.MARKER_PORT) || 8771,
);
const results = [];
try {
  console.log(
    `palette markers: ${picked.length} theme(s) x ${palettes.length} palettes x light/dark on the Specimen page (${origin})`,
  );
  await runPool(
    picked,
    CONCURRENCY,
    async (theme) => {
      const r = await sweepTheme(browser, origin, theme);
      results.push(r);
      const label = r.error
        ? `ERROR ${r.error}`
        : r.failures.length
          ? r.failures
              .map(
                (f) =>
                  `${f.scheme === "dark" ? "dark " : ""}p${f.palette} ${f.kind} ${f.ratio}`,
              )
              .join(", ")
          : "ok";
      console.log(`  ${r.tag}: ${label}`);
    },
    "palette markers",
  );
} finally {
  await browser.close().catch(() => {});
  await server.stop().catch(() => {});
}
results.sort((a, b) => a.tag.localeCompare(b.tag));
if (option("--json")) {
  fs.writeFileSync(option("--json"), JSON.stringify(results, null, 2));
}
const failing = results.filter((r) => r.error || r.failures.length);
console.log(
  `palette markers: ${results.length - failing.length} of ${results.length} theme(s) hold 3:1 everywhere`,
);
process.exit(failing.length ? 1 : 0);
