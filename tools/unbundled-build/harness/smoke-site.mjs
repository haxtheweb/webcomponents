#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Browser smoke test of a HAXcms site served from a build folder.
 *
 * Puts together a static HAXcms site the way a published one is laid out:
 * the site boilerplate's index.html, build.js and build-haxcms.js (from a
 * haxcms-nodejs checkout), a site's content (site.json, pages/, files/,
 * custom/, from a site folder such as the haxcms-elements demo), the
 * registry, and `build/` pointing at the build under test. It serves that
 * over http and opens pages in headless Chrome, allowing no request off
 * this host, so the magic script cannot fall back to a public CDN and hide
 * a broken build.
 *
 * For each page it reports failed requests, page errors, console errors,
 * blocked off-host requests and custom elements left undefined in the
 * document (shadow roots included), and saves a screenshot.
 *
 *   node tools/unbundled-build/harness/smoke-site.mjs
 *     --build <dir holding es6/>     --site <site folder>
 *     --boilerplate <haxcms-nodejs src/boilerplate/site>
 *     --registry <wc-registry.json>  --out <report dir>
 *     [--pages 4] [--chrome <path>] [--baseline-report <report.json>]
 *
 * Exit 0 when every page loaded with no failed module, no page error and no
 * undefined element; 1 otherwise. With --baseline-report (the same run
 * against the baseline build), exit 0 when nothing is worse than there.
 */
import console from "node:console";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const MIME = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".mp3": "audio/mpeg",
  ".wasm": "application/wasm",
};

/** fill the boilerplate's template tags with plain values */
export function fillTemplate(html, values) {
  return html
    .split("\n")
    .filter((line) => !/^\s*\{%.*%\}\s*$/.test(line))
    .join("\n")
    .replace(/\{%[^%]*%\}/g, "")
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (all, key) =>
      values[key] === undefined ? "" : values[key],
    );
}

export function assembleSite({ build, site, boilerplate, registry, into }) {
  fs.mkdirSync(into, { recursive: true });
  const siteJson = JSON.parse(
    fs.readFileSync(path.join(site, "site.json"), "utf8"),
  );
  // ghpages.html is the page a statically published site serves
  // (HAXCMSContext "published": no backend); index.html is the live one
  const template = fs.existsSync(path.join(boilerplate, "ghpages.html"))
    ? "ghpages.html"
    : "index.html";
  const html = fillTemplate(
    fs.readFileSync(path.join(boilerplate, template), "utf8"),
    {
      title: siteJson.title || "smoke",
      metaDescription: siteJson.description || "",
      hexCode: "#000000",
    },
  );
  fs.writeFileSync(path.join(into, "index.html"), html);
  for (const f of ["build.js", "build-haxcms.js"]) {
    fs.copyFileSync(path.join(boilerplate, f), path.join(into, f));
  }
  fs.copyFileSync(path.join(site, "site.json"), path.join(into, "site.json"));
  for (const d of ["pages", "files", "custom", "assets"]) {
    if (fs.existsSync(path.join(site, d))) {
      fs.symlinkSync(path.resolve(site, d), path.join(into, d), "dir");
    }
  }
  fs.copyFileSync(registry, path.join(into, "wc-registry.json"));
  fs.symlinkSync(path.resolve(build), path.join(into, "build"), "dir");
  return siteJson;
}

export function serve(root) {
  const real = fs.realpathSync(root);
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let rel = decodeURIComponent(url.pathname);
    let file = path.join(real, rel);
    const inside = path.relative(real, path.resolve(file));
    if (inside.startsWith("..") || path.isAbsolute(inside)) {
      res.writeHead(403);
      res.end();
      return;
    }
    let st = null;
    try {
      st = fs.statSync(file);
    } catch (e) {
      st = null;
    }
    if (st && st.isDirectory()) {
      file = path.join(file, "index.html");
      st = fs.existsSync(file) ? fs.statSync(file) : null;
    }
    const isPage = String(req.headers.accept || "").includes("text/html");
    if (!st && !path.extname(rel) && isPage) {
      // a HAXcms route: the site's single page answers every page path
      file = path.join(real, "index.html");
      st = fs.statSync(file);
    }
    if (!st) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      "content-type":
        MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve(server)),
  );
}

/** tags in the document (and every shadow root) that are not defined */
function undefinedTagsInPage() {
  const found = new Set();
  const walk = (root) => {
    for (const el of root.querySelectorAll("*")) {
      const tag = el.localName;
      if (tag.includes("-") && !globalThis.customElements.get(tag))
        found.add(tag);
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(globalThis.document);
  return [...found].sort();
}

export async function smoke({ siteDir, siteJson, out, pages, chrome }) {
  const { chromium } = await import("playwright");
  const server = await serve(siteDir);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
  });
  const report = { origin, pages: [] };
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    const blocked = [];
    await context.route("**/*", (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      blocked.push(u);
      return route.abort();
    });
    const slugs = [""].concat(
      siteJson.items
        .filter((i) => i.slug && !i.parent)
        .slice(0, Math.max(0, pages - 1))
        .map((i) => i.slug),
    );
    for (const slug of slugs) {
      const page = await context.newPage();
      const entry = {
        slug: slug || "/",
        failed: [],
        pageErrors: [],
        consoleErrors: [],
        blocked: [],
      };
      const blockedBefore = blocked.length;
      page.on("pageerror", (e) =>
        entry.pageErrors.push(String(e && e.message)),
      );
      page.on("console", (m) => {
        if (m.type() === "error")
          entry.consoleErrors.push(m.text().slice(0, 300));
      });
      page.on("response", (r) => {
        if (r.status() >= 400 && r.url().startsWith(origin)) {
          entry.failed.push(`${r.status()} ${r.url().slice(origin.length)}`);
        }
      });
      page.on("requestfailed", (r) => {
        if (r.url().startsWith(origin))
          entry.failed.push(`failed ${r.url().slice(origin.length)}`);
      });
      await page.goto(`${origin}/${slug}`, { waitUntil: "load" });
      // the site is up when the builder has stamped the theme and the page
      // content, and the network has gone quiet
      await page
        .waitForFunction(
          () => {
            const b = globalThis.document.querySelector("haxcms-site-builder");
            return !!(
              b &&
              globalThis.customElements.get("haxcms-site-builder") &&
              b.querySelector("*")
            );
          },
          null,
          { timeout: 30000 },
        )
        .catch(() => entry.pageErrors.push("site builder never rendered"));
      await page
        .waitForLoadState("networkidle", { timeout: 30000 })
        .catch(() => {});
      entry.undefinedTags = await page.evaluate(undefinedTagsInPage);
      entry.definedCount = await page.evaluate(() => {
        const n = new Set();
        const walk = (root) => {
          for (const el of root.querySelectorAll("*")) {
            if (
              el.localName.includes("-") &&
              globalThis.customElements.get(el.localName)
            )
              n.add(el.localName);
            if (el.shadowRoot) walk(el.shadowRoot);
          }
        };
        walk(globalThis.document);
        return n.size;
      });
      entry.blocked = blocked.slice(blockedBefore);
      const shot = path.join(
        out,
        `${(slug || "home").replace(/[^\w-]+/g, "_")}.png`,
      );
      await page.screenshot({ path: shot, fullPage: false });
      entry.screenshot = shot;
      report.pages.push(entry);
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  report.ok = report.pages.every(
    (p) =>
      !p.pageErrors.length &&
      !p.failed.some((f) => /\.m?js$/.test(f)) &&
      !p.undefinedTags.length,
  );
  return report;
}

/**
 * Compare a report with one from the baseline build of the same site: the
 * build under test may not add an undefined element, a failed module
 * request or a page error on any page. Returns a list of regressions.
 */
export function regressions(report, baseline) {
  const out = [];
  for (const p of report.pages) {
    const b = baseline.pages.find((x) => x.slug === p.slug);
    if (!b) {
      out.push(`${p.slug}: not in the baseline report`);
      continue;
    }
    for (const tag of p.undefinedTags) {
      if (!b.undefinedTags.includes(tag))
        out.push(`${p.slug}: <${tag}> is undefined`);
    }
    const modules = (list) => list.filter((f) => /\.m?js$/.test(f));
    for (const f of modules(p.failed)) {
      if (!modules(b.failed).includes(f)) out.push(`${p.slug}: ${f}`);
    }
    if (p.pageErrors.length > b.pageErrors.length) {
      out.push(
        `${p.slug}: ${p.pageErrors.length} page errors (baseline ${b.pageErrors.length}): ${p.pageErrors.join(" | ")}`,
      );
    }
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const opts = { pages: 4, chrome: process.env.CHROME_PATH || undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i].replace(/^--/, "");
    opts[key] = argv[(i += 1)];
  }
  for (const k of ["build", "site", "boilerplate", "registry", "out"]) {
    if (!opts[k]) {
      console.error(`--${k} is required`);
      process.exit(2);
    }
  }
  fs.mkdirSync(opts.out, { recursive: true });
  const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), "hax-smoke-site-"));
  const siteJson = assembleSite({
    build: opts.build,
    site: opts.site,
    boilerplate: opts.boilerplate,
    registry: opts.registry,
    into: siteDir,
  });
  const report = await smoke({
    siteDir,
    siteJson,
    out: path.resolve(opts.out),
    pages: Number(opts.pages),
    chrome: opts.chrome,
  });
  fs.writeFileSync(
    path.join(opts.out, "report.json"),
    JSON.stringify(report, null, 2),
  );
  for (const p of report.pages) {
    console.log(
      `${p.slug.padEnd(40)} defined ${String(p.definedCount).padStart(3)}  undefined ${p.undefinedTags.length}  failed ${p.failed.length}  pageErrors ${p.pageErrors.length}  consoleErrors ${p.consoleErrors.length}  blocked ${p.blocked.length}`,
    );
  }
  if (opts["baseline-report"]) {
    const found = regressions(
      report,
      JSON.parse(fs.readFileSync(opts["baseline-report"], "utf8")),
    );
    report.regressions = found;
    fs.writeFileSync(
      path.join(opts.out, "report.json"),
      JSON.stringify(report, null, 2),
    );
    found.forEach((r) => console.log(`  regression: ${r}`));
    console.log(
      found.length
        ? "smoke: REGRESSIONS against the baseline"
        : "smoke: same as or better than the baseline",
    );
    process.exit(found.length ? 1 : 0);
  }
  console.log(report.ok ? "smoke: OK" : "smoke: FAILED");
  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
