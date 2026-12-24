// node --test scripts/test/*.test.mjs
//
// The build cache check at the top of build.js
// (scripts/magic-script/cache-check.js): a browser never keeps running built
// files from two deploys. These tests run the real build.js in a sandbox with
// storage, resource timing and fetch, and hold what each case does.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import {
  AUTOLOAD_FILE,
  cacheCheckSource,
  composeBuildJs,
  computeBuildId,
  DEMO_COPIES,
  fileDigest,
  loaderPart,
  MINIFY_OPTIONS,
  stampAutoload,
  stampBuildId,
  stampedId,
  unstampAutoload,
} from "../lib/magic-script.mjs";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const BUILD = fs.readFileSync(path.join(root, "build.js"), "utf8");
const CDN = "https://cdn.example.org/cdn/";
const MOD = (p) => CDN + "build/es6/node_modules/@haxtheweb/" + p;
const KEY = "hax-cdn-build:" + CDN;

function storage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
  };
}

// a page with what the cache check uses; `now` is performance.now()
function page({
  id = "aaaa",
  seen,
  entries = [],
  now = 500,
  session,
  fetchText,
  failing = () => false,
} = {}) {
  const fetches = [];
  const reloads = [];
  const listeners = { window: {}, document: {} };
  const local = storage(seen ? { [KEY]: JSON.stringify(seen) } : {});
  const sess = session || storage();
  const on = (bag) => (type, fn) => {
    (bag[type] = bag[type] || []).push(fn);
  };
  const document = {
    baseURI: "https://site.example.org/sites/demo/",
    currentScript: { src: CDN + "build.js", parentNode: { insertBefore() {} } },
    visibilityState: "visible",
    createElement: (tag) => ({ tag }),
    getElementsByTagName: () => [{ parentNode: { insertBefore() {} } }],
    addEventListener: on(listeners.document),
  };
  const sandbox = {
    document,
    URL,
    JSON,
    Promise,
    Date: { now: () => sandbox.__clock },
    __clock: 1000000,
    HAXCDNBuildId: undefined,
    __appCDN: CDN,
    localStorage: local,
    sessionStorage: sess,
    console: { warn: () => {}, error: () => {} },
    HTMLScriptElement: { prototype: { noModule: false } },
    customElements: { define() {}, get() {} },
    setTimeout: () => 0,
    clearTimeout() {},
    location: { reload: () => reloads.push(true) },
    performance: {
      setResourceTimingBufferSize() {},
      getEntriesByType: () => entries.map((name) => ({ name })),
      now: () => now,
    },
    fetch(url, options) {
      fetches.push([url, options && options.cache]);
      const failure = failing(url, fetches.length);
      if (failure === "network") {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      if (failure) {
        return Promise.resolve({ ok: false, status: failure });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve(fetchText || ""),
        blob: () => Promise.resolve({}),
      });
    },
    addEventListener: on(listeners.window),
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const code = stampBuildId(BUILD, id);
  return {
    sandbox,
    fetches,
    reloads,
    local,
    sess,
    run() {
      vm.runInContext(code, sandbox);
    },
    fire(target, type, event = {}) {
      (listeners[target][type] || []).forEach((fn) => fn(event));
    },
    stored: () => JSON.parse(local.getItem(KEY) || "null"),
  };
}

// the check as gulp stamps it into the built wc-autoload.js, run after the
// page's own build.js. `site` is the build.js the page has: a build ID, or
// null for a copy published before build.js had the check
const AUTOLOAD_KEY = "hax-cdn-autoload:" + CDN;
const CHECK = (
  await transform(
    cacheCheckSource(
      fs.readFileSync(
        path.join(root, "scripts/magic-script/cache-check.js"),
        "utf8",
      ),
    ),
    MINIFY_OPTIONS,
  )
).code;
function autoloadPage({ site, id, seenAutoload, ...rest }) {
  const p = page({ id: site || "", ...rest });
  if (seenAutoload) {
    p.local.data[AUTOLOAD_KEY] = JSON.stringify(seenAutoload);
  }
  const code = stampAutoload("/* the element */", id, CHECK).replace(
    "import.meta.url",
    JSON.stringify(CDN + "build/es6/node_modules/" + AUTOLOAD_FILE),
  );
  return {
    ...p,
    run() {
      if (site !== null) {
        p.run();
      }
      vm.runInContext(code, p.sandbox);
    },
    storedAutoload: () => JSON.parse(p.local.getItem(AUTOLOAD_KEY) || "null"),
  };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("build.js starts with an ID line and the cache check, then the loader", () => {
  assert.match(BUILD, /^globalThis\.HAXCDNBuildId="[0-9a-f]*";/);
  assert.ok(loaderPart(BUILD).startsWith("globalThis.process="));
});

test("build.js is up to date with scripts/magic-script/cache-check.js", async () => {
  const source = fs.readFileSync(
    path.join(root, "scripts/magic-script/cache-check.js"),
    "utf8",
  );
  const { code } = await transform(source, MINIFY_OPTIONS);
  assert.equal(
    composeBuildJs(BUILD, code),
    BUILD,
    "run node scripts/build-magic-script.mjs",
  );
});

test("demo copies of build.js match it byte for byte", () => {
  for (const copy of DEMO_COPIES) {
    assert.equal(
      fs.readFileSync(path.join(root, copy), "utf8"),
      BUILD,
      copy + ": run node scripts/build-magic-script.mjs",
    );
  }
});

test("first visit records the build ID and loaded build files, no refresh", async () => {
  const p = page({
    entries: [MOD("utils/utils.js"), "https://other.example.org/x.js"],
  });
  p.run();
  await settle();
  assert.deepEqual(p.fetches, []);
  assert.deepEqual(p.reloads, []);
  assert.deepEqual(p.stored(), { i: "aaaa", u: [MOD("utils/utils.js")] });
});

test("same build ID: nothing is fetched or reloaded", async () => {
  const p = page({ seen: { i: "aaaa", u: [MOD("utils/utils.js")] } });
  p.run();
  await settle();
  assert.deepEqual(p.fetches, []);
  assert.deepEqual(p.reloads, []);
});

test("new build ID: refetches what this browser loaded past the cache, reloads once", async () => {
  const seen = {
    i: "aaaa",
    u: [MOD("utils/utils.js"), MOD("utils/lib/url.js")],
  };
  const p = page({
    id: "bbbb",
    seen,
    entries: [MOD("wc-autoload/wc-autoload.js")],
  });
  p.run();
  await settle();
  assert.deepEqual(
    p.fetches.map((f) => f[1]),
    ["reload", "reload", "reload"],
  );
  assert.deepEqual(p.fetches.map((f) => f[0]).sort(), [
    MOD("utils/lib/url.js"),
    MOD("utils/utils.js"),
    MOD("wc-autoload/wc-autoload.js"),
  ]);
  assert.equal(p.reloads.length, 1);
  assert.equal(p.stored().i, "bbbb");
  // the reloaded page, still on the new ID, does nothing more
  const again = page({ id: "bbbb", seen: p.stored(), session: p.sess });
  again.run();
  await settle();
  assert.deepEqual(again.fetches, []);
  assert.deepEqual(again.reloads, []);
});

test("a deploy noticed late in a page's life refreshes but does not reload", async () => {
  const p = page({
    id: "bbbb",
    seen: { i: "aaaa", u: [MOD("a.js")] },
    now: 60000,
  });
  p.run();
  await settle();
  assert.equal(p.fetches.length, 1);
  assert.deepEqual(p.reloads, []);
  assert.equal(p.stored().i, "bbbb");
});

test("one reload per deploy per tab, even if the refresh did not help", async () => {
  const session = storage();
  const first = page({ id: "bbbb", seen: { i: "aaaa", u: [] }, session });
  first.run();
  await settle();
  assert.equal(first.reloads.length, 1);
  // storage lost the new ID somehow: the same deploy can't reload again
  const second = page({ id: "bbbb", seen: { i: "aaaa", u: [] }, session });
  second.run();
  await settle();
  assert.deepEqual(second.reloads, []);
});

test("leaving mid-refresh keeps the old ID so the next load tries again", () => {
  const p = page({ id: "bbbb", seen: { i: "aaaa", u: [MOD("a.js")] } });
  p.sandbox.fetch = () => new Promise(() => {}); // never answers
  p.run();
  p.fire("window", "pagehide");
  assert.equal(p.stored().i, "aaaa");
});

test("an unstamped build.js skips the ID check", async () => {
  const p = page({ id: "", seen: { i: "aaaa", u: [MOD("a.js")] } });
  p.run();
  await settle();
  assert.deepEqual(p.fetches, []);
  assert.deepEqual(p.reloads, []);
});

test("a tab shown again finds a new deploy and refreshes in the background", async () => {
  const p = page({
    seen: { i: "aaaa", u: [MOD("a.js")] },
    fetchText: 'globalThis.HAXCDNBuildId="cccc";',
  });
  p.run();
  p.sandbox.__clock += 600000;
  p.fire("document", "visibilitychange");
  await settle();
  await settle();
  assert.deepEqual(p.fetches[0], [CDN + "build.js", "no-cache"]);
  assert.deepEqual(p.fetches.slice(1), [[MOD("a.js"), "reload"]]);
  assert.deepEqual(p.reloads, []);
  assert.equal(p.stored().i, "cccc");
});

test("a tab shown again within five minutes does not check", async () => {
  const p = page({ seen: { i: "aaaa", u: [] } });
  p.run();
  p.fire("document", "visibilitychange");
  await settle();
  assert.deepEqual(p.fetches, []);
});

test("a built module that fails to link is refreshed with its import and reloads", async () => {
  const p = page({ seen: { i: "aaaa", u: [] } });
  p.run();
  p.fire("window", "error", {
    filename: MOD("utils/utils.js"),
    message:
      "Uncaught SyntaxError: The requested module './lib/url.js' does not provide an export named 'validURL'",
  });
  await settle();
  assert.deepEqual(p.fetches.map((f) => f[0]).sort(), [
    MOD("utils/lib/url.js"),
    MOD("utils/utils.js"),
  ]);
  assert.equal(p.reloads.length, 1);
});

test("the backstop leaves other errors alone", async () => {
  const p = page({ seen: { i: "aaaa", u: [] } });
  p.run();
  // not a link error
  p.fire("window", "error", {
    filename: MOD("utils/utils.js"),
    message: "Uncaught SyntaxError: Unexpected token '<'",
  });
  // a link error, but not in a built file from this CDN
  p.fire("window", "error", {
    filename: "https://site.example.org/custom/build/custom.es6.js",
    message: "SyntaxError: import not found: x",
  });
  // a rejected JSON.parse
  p.fire("window", "unhandledrejection", {
    reason: { name: "SyntaxError", message: "Unexpected end of JSON input" },
  });
  await settle();
  assert.deepEqual(p.fetches, []);
  assert.deepEqual(p.reloads, []);
});

test("a failed dynamic import of a stale module heals once", async () => {
  const p = page({ seen: { i: "aaaa", u: [MOD("a.js")] } });
  p.run();
  const reason = {
    name: "SyntaxError",
    message: "Importing binding name 'x' is not found.",
  };
  p.fire("window", "unhandledrejection", { reason });
  p.fire("window", "unhandledrejection", { reason });
  await settle();
  assert.deepEqual(p.fetches, [[MOD("a.js"), "reload"]]);
  assert.equal(p.reloads.length, 1);
});

test("no storage, fetch or performance: the loader still runs as before", () => {
  const p = page();
  for (const k of [
    "localStorage",
    "sessionStorage",
    "fetch",
    "performance",
    "URL",
  ]) {
    delete p.sandbox[k];
  }
  let inserted = 0;
  p.sandbox.document.currentScript.parentNode.insertBefore = () => inserted++;
  p.run();
  assert.equal(inserted, 1);
});

test("computeBuildId changes with any file and ignores listing order", () => {
  const a = [
    ["x/a.js", fileDigest("one")],
    ["x/b.js", fileDigest("two")],
  ];
  const id = computeBuildId(a);
  assert.match(id, /^[0-9a-f]{16}$/);
  assert.equal(computeBuildId([...a].reverse()), id);
  assert.notEqual(computeBuildId([a[0], ["x/b.js", fileDigest("two!")]]), id);
  assert.notEqual(computeBuildId([a[0]]), id);
});

test("stampBuildId only writes hex into an existing ID line", () => {
  const stamped = stampBuildId(BUILD, "0123456789abcdef");
  assert.equal(stampedId(stamped), "0123456789abcdef");
  assert.equal(loaderPart(stamped), loaderPart(BUILD));
  assert.throws(() => stampBuildId(BUILD, '"+alert(1)+"'));
  assert.throws(() => stampBuildId("var x=1", "abcd"));
});

test("a file that could not be refreshed stays pending until it is", async () => {
  // one file fails every time, one only on the first try, one is gone
  let flaky = 0;
  const failing = (url) => {
    if (url === MOD("down.js")) {
      return "network";
    }
    if (url === MOD("busy.js")) {
      flaky += 1;
      return flaky === 1 ? 503 : false;
    }
    return url === MOD("gone.js") ? 404 : false;
  };
  const p = page({
    id: "bbbb",
    seen: {
      i: "aaaa",
      u: [MOD("down.js"), MOD("busy.js"), MOD("gone.js"), MOD("a.js")],
    },
    failing,
  });
  p.run();
  await settle();
  const count = (url) => p.fetches.filter(([u]) => u === url).length;
  assert.equal(count(MOD("a.js")), 1);
  assert.equal(count(MOD("busy.js")), 2, "tried again");
  assert.equal(count(MOD("gone.js")), 1, "a removed file is done with");
  assert.equal(count(MOD("down.js")), 2);
  assert.deepEqual(p.stored().p, [MOD("down.js")]);
  assert.equal(p.stored().i, "bbbb");

  // the next page load of the same build fetches only what is pending
  const again = page({ id: "bbbb", seen: p.stored() });
  again.run();
  await settle();
  assert.deepEqual(again.fetches, [[MOD("down.js"), "reload"]]);
  assert.equal(again.stored().p, undefined);
  assert.equal(again.stored().u.length, 4, "the full list is kept");
});

test("a file that never answers is given up on after five page loads", async () => {
  let seen = { i: "bbbb", u: [MOD("down.js")], p: [MOD("down.js")] };
  for (let i = 0; i < 5; i++) {
    const p = page({ id: "bbbb", seen, failing: () => "network" });
    p.run();
    await settle();
    seen = p.stored();
  }
  assert.equal(seen.p, undefined);
  const after = page({ id: "bbbb", seen });
  after.run();
  await settle();
  assert.deepEqual(after.fetches, []);
});

test("a refresh never has more than 24 files on the way at once", async () => {
  const p = page({
    id: "bbbb",
    seen: {
      i: "aaaa",
      u: Array.from({ length: 200 }, (_, i) => MOD(`f${i}.js`)),
    },
  });
  p.run();
  assert.equal(p.fetches.length, 24);
  await settle();
  assert.equal(p.fetches.length, 200);
});

// wc-autoload.js: a published site keeps the build.js it was published with,
// so the CDN's own file has to notice that the CDN moved on
test("a site whose build.js has no check still refreshes when the CDN moves on", async () => {
  const first = autoloadPage({
    site: null,
    id: "aaaa",
    entries: [MOD("utils/utils.js")],
  });
  first.run();
  await settle();
  assert.deepEqual(first.fetches, []);
  assert.deepEqual(first.storedAutoload(), {
    i: "aaaa",
    u: [MOD("utils/utils.js")],
  });
  const next = autoloadPage({
    site: null,
    id: "bbbb",
    seenAutoload: first.storedAutoload(),
  });
  next.run();
  await settle();
  assert.deepEqual(next.fetches, [[MOD("utils/utils.js"), "reload"]]);
  assert.equal(next.reloads.length, 1);
  assert.equal(next.storedAutoload().i, "bbbb");
});

test("a build.js older than the CDN never makes every page refresh", async () => {
  const seen = { i: "aaaa", u: [MOD("a.js")] };
  const p = autoloadPage({
    site: "aaaa",
    id: "bbbb",
    seen,
    seenAutoload: { i: "aaaa", u: [MOD("a.js")] },
  });
  p.run();
  await settle();
  assert.deepEqual(p.fetches, [[MOD("a.js"), "reload"]]);
  assert.equal(p.reloads.length, 1);
  // the two records keep their own IDs, so the next page is quiet
  assert.equal(p.stored().i, "aaaa");
  assert.equal(p.storedAutoload().i, "bbbb");
  const again = autoloadPage({
    site: "aaaa",
    id: "bbbb",
    seen: p.stored(),
    seenAutoload: p.storedAutoload(),
    session: p.sess,
  });
  again.run();
  await settle();
  assert.deepEqual(again.fetches, []);
  assert.deepEqual(again.reloads, []);
});

test("when build.js notices the same deploy, the files are fetched once", async () => {
  const p = autoloadPage({
    site: "bbbb",
    id: "bbbb",
    seen: { i: "aaaa", u: [MOD("a.js")] },
    seenAutoload: { i: "aaaa", u: [MOD("a.js")] },
  });
  p.run();
  await settle();
  assert.deepEqual(p.fetches, [[MOD("a.js"), "reload"]]);
  assert.equal(p.reloads.length, 1);
  assert.equal(p.stored().i, "bbbb");
  assert.equal(p.storedAutoload().i, "bbbb");
});

test("a site republished with its first checked build.js still refreshes old files", async () => {
  // build.js has no record, so it can't know; wc-autoload.js does
  const p = autoloadPage({
    site: "bbbb",
    id: "bbbb",
    seenAutoload: { i: "aaaa", u: [MOD("a.js")] },
  });
  p.run();
  await settle();
  assert.deepEqual(p.fetches, [[MOD("a.js"), "reload"]]);
  assert.equal(p.storedAutoload().i, "bbbb");
});

test("if build.js leaves mid-refresh, wc-autoload.js keeps the old ID too", () => {
  const p = autoloadPage({
    site: "bbbb",
    id: "bbbb",
    seen: { i: "aaaa", u: [MOD("a.js")] },
    seenAutoload: { i: "aaaa", u: [MOD("a.js")] },
  });
  p.sandbox.fetch = () => new Promise(() => {}); // never answers
  p.run();
  p.fire("window", "pagehide");
  assert.equal(p.stored().i, "aaaa");
  assert.equal(p.storedAutoload().i, "aaaa");
});

test("a module that fails to link is healed once, by one of the two", async () => {
  for (const site of ["aaaa", null]) {
    const p = autoloadPage({ site, id: "aaaa" });
    p.run();
    p.fire("window", "error", {
      filename: MOD("utils/utils.js"),
      message:
        "Uncaught SyntaxError: The requested module './lib/url.js' does not provide an export named 'validURL'",
    });
    await settle();
    assert.equal(p.fetches.length, 2, String(site));
    assert.equal(p.reloads.length, 1, String(site));
  }
});

test("a tab shown again finds the CDN's new build through wc-autoload.js", async () => {
  const p = autoloadPage({
    site: null,
    id: "aaaa",
    seenAutoload: { i: "aaaa", u: [MOD("a.js")] },
    fetchText: stampAutoload("", "cccc", CHECK),
  });
  p.run();
  p.sandbox.__clock += 600000;
  p.fire("document", "visibilitychange");
  await settle();
  await settle();
  assert.deepEqual(p.fetches, [
    [MOD("wc-autoload/wc-autoload.js"), "no-cache"],
    [MOD("a.js"), "reload"],
  ]);
  assert.deepEqual(p.reloads, []);
  assert.equal(p.storedAutoload().i, "cccc");
});

test("stamping wc-autoload.js twice gives the same file, still a module", async () => {
  const js = 'import "../x/x.js";\nexport const a = 1;\n';
  const once = stampAutoload(js, "aaaa", CHECK);
  assert.equal(stampAutoload(once, "aaaa", CHECK), once);
  assert.equal(unstampAutoload(once), js);
  assert.equal(unstampAutoload(js), js);
  await transform(once, { format: "esm" });
  assert.throws(() => stampAutoload(js, "", CHECK));
});
