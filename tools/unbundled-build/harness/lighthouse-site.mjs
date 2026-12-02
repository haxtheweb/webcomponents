#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Lighthouse scores of a HAXcms site served from two builds, A/B, plus what
 * text an agent or crawler gets from each page.
 *
 * Each build is laid out as a published site (smoke-site.mjs) and served
 * locally. Lighthouse runs every category it has (performance,
 * accessibility, best practices, SEO) on each page `runs` times per build,
 * alternating builds, and the median score is reported, with the
 * performance metrics behind it.
 *
 * Text an agent gets, per page and build:
 *   noJs       visible text in the HTML as served (no script runs)
 *   lightDom   document.body.innerText after render (what a reader of the
 *              light DOM sees; shadow roots are not in it)
 *   composed   text of the whole composed tree, shadow roots included (what
 *              the page shows)
 *
 * Lighthouse is not a dependency of this repo: install it anywhere and pass
 * the folder that holds its node_modules.
 *
 *   node tools/unbundled-build/harness/lighthouse-site.mjs
 *     --a <build> --a-registry <file> --b <build> --b-registry <file>
 *     --site <site folder> --boilerplate <haxcms-nodejs src/boilerplate/site>
 *     --lighthouse <folder with node_modules/lighthouse> --out <report.json>
 *     [--pages 3] [--runs 3] [--chrome <path>]
 */
import console from "node:console";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assembleSite, serve } from "./smoke-site.mjs";

const median = (list) => {
  const s = list.filter((v) => typeof v === "number").sort((x, y) => x - y);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const METRICS = [
  "first-contentful-paint",
  "largest-contentful-paint",
  "total-blocking-time",
  "cumulative-layout-shift",
  "speed-index",
  "interactive",
];

/** visible text of the HTML as served, without running scripts */
function noJsText(html) {
  let text = "";
  let at = 0;
  const lower = html.toLowerCase();
  const skip = ["script", "style", "template", "noscript"];
  // drop the blocks a browser does not show, then the tags
  for (;;) {
    let next = -1;
    let tag = null;
    for (const t of skip) {
      const i = lower.indexOf(`<${t}`, at);
      if (i !== -1 && (next === -1 || i < next)) {
        next = i;
        tag = t;
      }
    }
    if (next === -1) {
      text += html.slice(at);
      break;
    }
    text += html.slice(at, next);
    const close = lower.indexOf(`</${tag}`, next);
    if (close === -1) break;
    at = lower.indexOf(">", close) + 1;
  }
  return text
    .split("<")
    .map((part, i) => (i === 0 ? part : part.slice(part.indexOf(">") + 1)))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

async function agentText(browser, origin, slug) {
  const res = await fetch(`${origin}/${slug}`, {
    headers: { accept: "text/html" },
  });
  const html = await res.text();
  const context = await browser.newContext();
  await context.route("**/*", (route) =>
    route.request().url().startsWith(origin) ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  await page.goto(`${origin}/${slug}`, { waitUntil: "load" });
  await page
    .waitForFunction(
      () => {
        const b = document.querySelector("haxcms-site-builder");
        return !!(b && (b.textContent || "").trim().length > 40);
      },
      null,
      { timeout: 60000 },
    )
    .catch(() => {});
  await page
    .waitForLoadState("networkidle", { timeout: 30000 })
    .catch(() => {});
  const r = await page.evaluate(() => {
    const composed = [];
    const walk = (root) => {
      for (const node of root.childNodes) {
        if (node.nodeType === 3) composed.push(node.textContent);
        else if (node.nodeType === 1) {
          const tag = node.localName;
          if (tag === "script" || tag === "style" || tag === "template")
            continue;
          if (node.shadowRoot) walk(node.shadowRoot);
          if (tag === "slot") {
            const assigned = node.assignedNodes();
            if (assigned.length) continue;
          }
          walk(node);
        }
      }
    };
    walk(document.body);
    return {
      lightDom: (document.body.innerText || "").replace(/\s+/g, " ").trim(),
      composed: composed.join(" ").replace(/\s+/g, " ").trim(),
    };
  });
  await context.close();
  return {
    noJs: noJsText(html).length,
    lightDom: r.lightDom.length,
    composed: r.composed.length,
  };
}

async function main() {
  const argv = process.argv.slice(2);
  const opts = { pages: "3", runs: "3", chrome: process.env.CHROME_PATH };
  for (let i = 0; i < argv.length; i += 1)
    opts[argv[i].replace(/^--/, "")] = argv[(i += 1)];
  const req = createRequire(
    path.join(path.resolve(opts.lighthouse), "package.json"),
  );
  const lighthouse = (
    await import(pathToFileURL(req.resolve("lighthouse")).href)
  ).default;
  const chromeLauncher = await import(
    pathToFileURL(req.resolve("chrome-launcher")).href
  );
  const { chromium } = await import("playwright");
  const builds = [
    ["A", opts.a, opts["a-registry"]],
    ["B", opts.b, opts["b-registry"]],
  ];
  const servers = {};
  let siteJson = null;
  for (const [name, build, registry] of builds) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `hax-lh-${name}-`));
    siteJson = assembleSite({
      build,
      site: opts.site,
      boilerplate: opts.boilerplate,
      registry,
      into: dir,
    });
    const server = await serve(dir);
    servers[name] = `http://127.0.0.1:${server.address().port}`;
    servers[`${name}-server`] = server;
  }
  const pages = siteJson.items
    .filter((i) => i.slug && !i.parent)
    .slice(0, Number(opts.pages))
    .map((i) => i.slug);
  const raw = {};
  const text = {};
  const chrome = await chromeLauncher.launch({
    chromePath: opts.chrome,
    chromeFlags: ["--headless=new", "--no-sandbox", "--disable-gpu"],
  });
  try {
    for (const slug of pages) {
      for (let run = 0; run < Number(opts.runs); run += 1) {
        for (const name of run % 2 ? ["B", "A"] : ["A", "B"]) {
          const result = await lighthouse(
            `${servers[name]}/${slug}`,
            { port: chrome.port, output: "json", logLevel: "error" },
            undefined,
          );
          const lhr = result.lhr;
          const entry = { scores: {}, metrics: {}, failing: {} };
          for (const [id, cat] of Object.entries(lhr.categories)) {
            entry.scores[id] =
              cat.score === null ? null : Math.round(cat.score * 100);
            entry.failing[id] = cat.auditRefs
              .filter(
                (ref) =>
                  ref.weight > 0 &&
                  lhr.audits[ref.id].score !== null &&
                  lhr.audits[ref.id].score < 1,
              )
              .map((ref) => ref.id);
          }
          for (const m of METRICS) {
            entry.metrics[m] = lhr.audits[m]
              ? lhr.audits[m].numericValue
              : null;
          }
          const key = `${slug}|${name}`;
          (raw[key] = raw[key] || []).push(entry);
        }
      }
      console.log(`lighthouse done: ${slug}`);
    }
  } finally {
    await chrome.kill();
  }
  const browser = await chromium.launch({
    executablePath: opts.chrome,
    headless: true,
  });
  try {
    for (const slug of pages) {
      for (const name of ["A", "B"]) {
        text[`${slug}|${name}`] = await agentText(browser, servers[name], slug);
      }
    }
  } finally {
    await browser.close();
    servers["A-server"].close();
    servers["B-server"].close();
  }
  const summary = {};
  for (const [key, runs] of Object.entries(raw)) {
    const s = {
      scores: {},
      metrics: {},
      failing: runs[0].failing,
      text: text[key],
    };
    for (const cat of Object.keys(runs[0].scores))
      s.scores[cat] = median(runs.map((r) => r.scores[cat]));
    for (const m of METRICS)
      s.metrics[m] = median(runs.map((r) => r.metrics[m]));
    summary[key] = s;
  }
  fs.writeFileSync(opts.out, JSON.stringify({ pages, summary, raw }, null, 2));
  for (const [key, s] of Object.entries(summary)) {
    const sc = Object.entries(s.scores)
      .map(([k, v]) => `${k} ${v}`)
      .join("  ");
    console.log(
      `${key.padEnd(24)} ${sc} | FCP ${(s.metrics["first-contentful-paint"] / 1000).toFixed(2)}s LCP ${(s.metrics["largest-contentful-paint"] / 1000).toFixed(2)}s TBT ${s.metrics["total-blocking-time"].toFixed(0)}ms CLS ${s.metrics["cumulative-layout-shift"].toFixed(3)} SI ${(s.metrics["speed-index"] / 1000).toFixed(2)}s | text noJs ${s.text.noJs} light ${s.text.lightDom} composed ${s.text.composed}`,
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
