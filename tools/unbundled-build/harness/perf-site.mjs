#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Front-end performance of a HAXcms site served from two builds, A/B.
 *
 * Each build is laid out as a published site (smoke-site.mjs) and served
 * locally, with no off-host requests. For every page and run, in a fresh
 * browser context (empty cache), it records:
 *
 *   rendered   ms from navigation start until the site builder holds the
 *              page's content
 *   load       the load event
 *   script, task, layout, style   Chrome's totals (CDP Performance.getMetrics)
 *                                 once the page settles
 *   longTasks  number and total ms of tasks over 50 ms
 *   jsBytes    bytes of JavaScript fetched
 *   navigate   ms for client-side navigations (the router's popstate path)
 *              to other pages until their content is in the builder
 *
 * Builds run alternately, page by page, so drift on the machine hits both
 * the same. Results are medians, at the CPU rates given (1 = unthrottled,
 * 4 = Lighthouse's mid-range device throttling).
 *
 *   node tools/unbundled-build/harness/perf-site.mjs
 *     --a <build dir holding es6/> --a-registry <wc-registry.json>
 *     --b <build dir> --b-registry <wc-registry.json>
 *     --site <site folder> --boilerplate <haxcms-nodejs src/boilerplate/site>
 *     --out <report.json> [--pages 3] [--runs 7] [--cpu 1,4] [--chrome <path>]
 */
import console from "node:console";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { assembleSite, serve } from "./smoke-site.mjs";

const median = (list) => {
  const s = [...list].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// injected before any page script: marks when the builder first holds
// content and collects long tasks
const INIT = `(() => {
  globalThis.__perf = { rendered: null, longTasks: [] };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) globalThis.__perf.longTasks.push(e.duration);
    }).observe({ type: "longtask", buffered: true });
  } catch (e) {}
  const check = () => {
    const b = document.querySelector("haxcms-site-builder");
    if (b && customElements.get("haxcms-site-builder") && (b.textContent || "").trim().length > 40) {
      globalThis.__perf.rendered = performance.now();
      return;
    }
    requestAnimationFrame(check);
  };
  requestAnimationFrame(check);
})();`;

async function measureLoad(browser, origin, slug, cpu, navTargets) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  await context.route("**/*", (route) =>
    route.request().url().startsWith(origin) ? route.continue() : route.abort(),
  );
  await context.addInitScript(INIT);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  let jsBytes = 0;
  page.on("response", async (r) => {
    if (/\.m?js($|\?)/.test(r.url())) {
      const len = Number(r.headers()["content-length"] || 0);
      if (len) jsBytes += len;
      else {
        try {
          jsBytes += (await r.body()).length;
        } catch (e) {
          // a body that went away is not counted
        }
      }
    }
  });
  await page.goto(`${origin}/${slug}`, { waitUntil: "load" });
  await page.waitForFunction(() => globalThis.__perf.rendered !== null, null, {
    timeout: 60000,
  });
  await page
    .waitForLoadState("networkidle", { timeout: 60000 })
    .catch(() => {});
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    return {
      rendered: globalThis.__perf.rendered,
      load: nav ? nav.loadEventEnd : null,
      longTasks: globalThis.__perf.longTasks.slice(),
    };
  });
  const metrics = Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
      m.name,
      m.value,
    ]),
  );
  // client-side navigation through the site's router, as a link click does
  const navigate = [];
  for (const target of navTargets) {
    const ms = await page.evaluate(async (t) => {
      const b = document.querySelector("haxcms-site-builder");
      const before = b.textContent;
      const start = performance.now();
      globalThis.history.pushState({}, "", t);
      globalThis.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
      return await new Promise((resolve) => {
        const tick = () => {
          if (
            b.textContent !== before &&
            (b.textContent || "").trim().length > 40
          ) {
            resolve(performance.now() - start);
          } else if (performance.now() - start > 30000) {
            resolve(null);
          } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, target);
    navigate.push(ms);
    await page
      .waitForLoadState("networkidle", { timeout: 30000 })
      .catch(() => {});
  }
  await context.close();
  return {
    rendered: timing.rendered,
    load: timing.load,
    script: metrics.ScriptDuration * 1000,
    task: metrics.TaskDuration * 1000,
    layout: metrics.LayoutDuration * 1000,
    style: metrics.RecalcStyleDuration * 1000,
    heapMB: metrics.JSHeapUsedSize / 1048576,
    longTasks: timing.longTasks.length,
    longTaskMs: timing.longTasks.reduce((n, d) => n + d, 0),
    jsBytes,
    navigate,
  };
}

async function main() {
  const argv = process.argv.slice(2);
  const opts = {
    pages: "3",
    runs: "7",
    cpu: "1,4",
    chrome: process.env.CHROME_PATH,
  };
  for (let i = 0; i < argv.length; i += 1)
    opts[argv[i].replace(/^--/, "")] = argv[(i += 1)];
  const { chromium } = await import("playwright");
  const builds = [
    ["A", opts.a, opts["a-registry"]],
    ["B", opts.b, opts["b-registry"]],
  ];
  const servers = {};
  let siteJson = null;
  for (const [name, build, registry] of builds) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `hax-perf-${name}-`));
    siteJson = assembleSite({
      build,
      site: opts.site,
      boilerplate: opts.boilerplate,
      registry,
      into: dir,
    });
    const server = await serve(dir);
    servers[name] = {
      server,
      origin: `http://127.0.0.1:${server.address().port}`,
    };
  }
  const top = siteJson.items
    .filter((i) => i.slug && !i.parent)
    .map((i) => i.slug);
  const pages = top.slice(0, Number(opts.pages));
  const navTargets = top.slice(Number(opts.pages), Number(opts.pages) + 3);
  const browser = await chromium.launch({
    executablePath: opts.chrome,
    headless: true,
  });
  const raw = {};
  try {
    for (const cpu of opts.cpu.split(",").map(Number)) {
      for (const slug of pages) {
        for (let run = 0; run < Number(opts.runs); run += 1) {
          // alternate which build goes first
          const order = run % 2 ? ["B", "A"] : ["A", "B"];
          for (const name of order) {
            const r = await measureLoad(
              browser,
              servers[name].origin,
              slug,
              cpu,
              navTargets,
            );
            const key = `${cpu}x|${slug}|${name}`;
            (raw[key] = raw[key] || []).push(r);
          }
        }
        console.log(`done cpu ${cpu}x ${slug}`);
      }
    }
  } finally {
    await browser.close();
    Object.values(servers).forEach((s) => s.server.close());
  }
  const fields = [
    "rendered",
    "load",
    "script",
    "task",
    "layout",
    "style",
    "longTasks",
    "longTaskMs",
    "heapMB",
    "jsBytes",
  ];
  const summary = {};
  for (const [key, runs] of Object.entries(raw)) {
    const s = {};
    for (const f of fields) s[f] = median(runs.map((r) => r[f]));
    const navs = runs.flatMap((r) => r.navigate).filter((n) => n !== null);
    s.navigate = navs.length ? median(navs) : null;
    s.runs = runs.length;
    summary[key] = s;
  }
  fs.writeFileSync(
    opts.out,
    JSON.stringify({ pages, navTargets, summary, raw }, null, 2),
  );
  for (const [key, s] of Object.entries(summary)) {
    console.log(
      `${key.padEnd(42)} rendered ${s.rendered.toFixed(0)}  load ${s.load.toFixed(0)}  script ${s.script.toFixed(0)}  task ${s.task.toFixed(0)}  layout ${s.layout.toFixed(0)}  style ${s.style.toFixed(0)}  long ${s.longTasks}/${s.longTaskMs.toFixed(0)}  nav ${s.navigate === null ? "-" : s.navigate.toFixed(0)}  js ${(s.jsBytes / 1e6).toFixed(2)}MB`,
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
