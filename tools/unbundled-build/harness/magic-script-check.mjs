#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The magic script check: what the autoloader needs from a build.
 *
 * wc-registry.json maps every tag to the file that defines it, as a path
 * under <build>/node_modules/. For each entry this checks that:
 *
 * - static: the file exists, and the tag name appears as a string in the
 *   file or in a file it imports statically (so it can be defined by it);
 * - browser (--browser): served over http, `import()` of the file leaves
 *   `customElements.get(tag)` defined, which is what the autoloader does
 *   when it meets <tag> in a page (video-player.js hydrates <video-player>).
 *
 *   node tools/unbundled-build/harness/magic-script-check.mjs <buildEs6Dir>
 *     [--registry <wc-registry.json>]   default: <buildEs6Dir>/../../wc-registry.json
 *     [--browser] [--chrome <path>]     runtime check in headless Chrome
 *     [--out report.json]
 *
 * Exit 0 when every entry passes, 1 otherwise.
 */
import console from "node:console";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { init } from "es-module-lexer";
import { importSpecifiers } from "./compare.mjs";

const MIME = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
};

/** files reachable from `file` by static relative imports (file included) */
export function staticClosure(file, cache = new Map()) {
  const seen = new Set();
  const stack = [file];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f) || !fs.existsSync(f)) continue;
    seen.add(f);
    let specs = cache.get(f);
    if (!specs) {
      const r = importSpecifiers(fs.readFileSync(f, "utf8"));
      specs = r.error ? [] : r.specifiers;
      cache.set(f, specs);
    }
    for (const sp of specs) {
      if (sp.kind === "static" && sp.text.startsWith(".")) {
        stack.push(path.resolve(path.dirname(f), sp.text));
      }
    }
  }
  return seen;
}

export function staticCheck(buildDir, registry) {
  const cache = new Map();
  const textCache = new Map();
  const failures = [];
  for (const [tag, rel] of Object.entries(registry)) {
    const file = path.join(buildDir, "node_modules", rel);
    if (!fs.existsSync(file)) {
      failures.push({ tag, rel, reason: "missing file" });
      continue;
    }
    const quoted = [`"${tag}"`, `'${tag}'`, `\`${tag}\``];
    let found = false;
    for (const f of staticClosure(file, cache)) {
      let text = textCache.get(f);
      if (text === undefined) {
        text = fs.readFileSync(f, "utf8");
        textCache.set(f, text);
      }
      if (quoted.some((q) => text.includes(q))) {
        found = true;
        break;
      }
    }
    if (!found) failures.push({ tag, rel, reason: "tag name not found" });
  }
  return failures;
}

function serve(root) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = path.join(root, decodeURIComponent(url.pathname));
    const inside = path.relative(root, file);
    if (
      inside.startsWith("..") ||
      path.isAbsolute(inside) ||
      !fs.existsSync(file) ||
      fs.statSync(file).isDirectory()
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      "content-type": MIME[path.extname(file)] || "application/octet-stream",
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

export async function browserCheck(buildDir, registry, chromePath) {
  const { chromium } = await import("playwright");
  const server = await serve(buildDir);
  const port = server.address().port;
  const browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
  });
  const failures = [];
  const pageErrors = [];
  try {
    // one fresh page per entry, so a tag defined by an earlier import can
    // not hide a registry path that does not define it
    const context = await browser.newContext();
    // an empty page at the build root; the same globals dist/build.html sets
    await context.route(`http://127.0.0.1:${port}/__check.html`, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><script>globalThis.process={env:{NODE_ENV:'production'}};</script>",
      }),
    );
    const entries = Object.entries(registry);
    const results = [];
    let next = 0;
    const worker = async () => {
      while (next < entries.length) {
        const [tag, rel] = entries[next];
        next += 1;
        const page = await context.newPage();
        page.on("pageerror", (e) =>
          pageErrors.push(`${tag}: ${String(e && e.message)}`),
        );
        await page.goto(`http://127.0.0.1:${port}/__check.html`);
        results.push(
          await page.evaluate(
            async ([t, r]) => {
              try {
                await import(`/node_modules/${r}`);
                return {
                  tag: t,
                  rel: r,
                  ok: !!globalThis.customElements.get(t),
                };
              } catch (e) {
                return {
                  tag: t,
                  rel: r,
                  ok: false,
                  error: String(e && e.message),
                };
              }
            },
            [tag, rel],
          ),
        );
        await page.close();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    for (const r of results) {
      if (!r.ok) {
        failures.push({
          tag: r.tag,
          rel: r.rel,
          reason: r.error
            ? `import failed: ${r.error}`
            : "not defined after import",
        });
      }
    }
    failures.sort((a, b) => (a.tag < b.tag ? -1 : 1));
    return { failures, pageErrors };
  } finally {
    await browser.close();
    server.close();
  }
}

async function main() {
  const argv = process.argv.slice(2);
  let buildDir = null;
  let registryFile = null;
  let browser = false;
  let chrome = process.env.CHROME_PATH || null;
  let out = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--registry") registryFile = argv[(i += 1)];
    else if (argv[i] === "--browser") browser = true;
    else if (argv[i] === "--chrome") chrome = argv[(i += 1)];
    else if (argv[i] === "--out") out = argv[(i += 1)];
    else buildDir = path.resolve(argv[i]);
  }
  if (!buildDir) {
    console.error(
      "usage: magic-script-check.mjs <buildEs6Dir> [--registry f] [--browser] [--chrome path]",
    );
    process.exit(2);
  }
  if (!registryFile)
    registryFile = path.join(buildDir, "../../wc-registry.json");
  const registry = JSON.parse(fs.readFileSync(registryFile, "utf8"));
  await init;
  const report = {
    registry: path.resolve(registryFile),
    entries: Object.keys(registry).length,
    static: staticCheck(buildDir, registry),
  };
  console.log(
    `magic-script check: ${report.entries} registry entries, static failures: ${report.static.length}`,
  );
  report.static.forEach((f) =>
    console.log(`  static ${f.tag} -> ${f.rel}: ${f.reason}`),
  );
  if (browser) {
    const b = await browserCheck(buildDir, registry, chrome || undefined);
    report.browser = b.failures;
    report.pageErrors = b.pageErrors;
    console.log(
      `  browser failures: ${b.failures.length}, page errors: ${b.pageErrors.length}`,
    );
    b.failures.forEach((f) =>
      console.log(`  browser ${f.tag} -> ${f.rel}: ${f.reason}`),
    );
  }
  if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2));
  const ok =
    !report.static.length && !(report.browser && report.browser.length);
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
