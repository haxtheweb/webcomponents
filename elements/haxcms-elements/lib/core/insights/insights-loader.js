/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Loads everything an Insights scan needs and runs the analyzer.
 *
 * Request sequence (all same-origin, nothing is saved):
 *  1. insights-spec.json, next to this module (cached after the first load)
 *  2. site.json, taken from the site store (no request) unless passed in
 *  3. page HTML, with the editor's JWT through siteApiFetch():
 *       whole site:          GET <api>/v1/site/export/html   (one request)
 *       this page and below: GET <api>/v1/content/<slug|id>  (per page,
 *                            a few at a time)
 *  4. in parallel with 3, public files fetched without credentials, the way
 *     a crawler sees them: <origin>/robots.txt, <site>/llms.txt and one page
 *     URL (<site>/<slug>) for the readable-without-JavaScript check
 *  5. for the whole site, the region records and their content
 *     (site-regions.js: the site API on a live server, the files on a static
 *     host), scanned with the pages (haxtheweb/issues#3408)
 *  6. the analyzer, in a module worker or on the main thread
 *     (insights-worker.js)
 * Progress goes to onProgress({ phase, done, total, message }) with phases
 * "spec", "fetch", "analyze", "done".
 */
import {
  siteApiFetch,
  SITE_API_STATE_KEY,
} from "../utils/site-api-auth-fetch.js";
import { runInsights } from "./insights-worker.js";
import {
  pageCheckFromHtml,
  pageCheckTotals,
  reportPageCheck,
} from "../utils/haxcms-page-check-report.js";
import {
  applyInsightsSettings,
  insightsRecord,
  saveInsightsScan,
} from "./insights-records.js";
import {
  fetchRegionRecords,
  fetchRegionContent,
  REGION_LABELS,
} from "../utils/site-regions.js";

const SETTINGS_WAIT_MS = 4000;

let specPromise = null;

/**
 * The shared rules file. Cached for the session.
 * @param {function} [fetchImpl]
 */
export function loadInsightsSpec(fetchImpl) {
  if (!specPromise || fetchImpl) {
    const doFetch = fetchImpl || globalThis.fetch.bind(globalThis);
    const p = doFetch(new URL("./insights-spec.json", import.meta.url).href)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Unable to load insights-spec.json (${res.status})`);
        }
        return res.json();
      })
      .catch((e) => {
        if (!fetchImpl) {
          specPromise = null;
        }
        throw e;
      });
    if (fetchImpl) {
      return p;
    }
    specPromise = p;
  }
  return specPromise;
}

function cleanPath(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Absolute URLs the scan uses.
 * @param {Object} [opts]
 * @param {string} [opts.baseUrl] site root; default the page's <base href>
 * @param {string} [opts.siteApiBasePath] e.g. "/sites/chem/x/api"; default
 *   the site API registry's value, else "<site root>x/api"
 * @returns {{siteBase: string, apiBase: string, origin: string, basePath: string}}
 */
export function resolveSiteUrls(opts = {}) {
  const loc = globalThis.location || {
    origin: "http://localhost",
    href: "http://localhost/",
  };
  let baseUrl = cleanPath(opts.baseUrl);
  if (baseUrl === "" && globalThis.document) {
    const base = globalThis.document.querySelector("base");
    baseUrl = base && base.href ? base.href : "";
  }
  if (baseUrl === "") {
    baseUrl = `${loc.origin}/`;
  }
  const site = new URL(baseUrl, loc.href);
  site.search = "";
  site.hash = "";
  if (!site.pathname.endsWith("/")) {
    site.pathname = site.pathname.replace(/[^/]*$/, "");
  }
  let apiPath = cleanPath(opts.siteApiBasePath);
  if (apiPath === "") {
    const state = globalThis[SITE_API_STATE_KEY];
    apiPath =
      state && typeof state.siteApiBasePath === "string"
        ? state.siteApiBasePath.trim()
        : "";
  }
  if (apiPath === "" && globalThis.appSettings) {
    apiPath = cleanPath(globalThis.appSettings.siteApiBasePath);
  }
  const api =
    apiPath !== ""
      ? new URL(apiPath, site.href)
      : new URL("./x/api", site.href);
  return {
    siteBase: site.href,
    apiBase: api.href.replace(/\/+$/, ""),
    origin: site.origin,
    basePath: site.pathname,
  };
}

function decodeAttr(value) {
  return String(value || "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * Split the whole-site HTML export (Node and PHP build the same markup:
 * `<article data-item-id data-item-slug>` + an `<h2>` title per page, joined
 * by newlines) into page bodies. Split on the article markers rather than by
 * parsing, so page HTML that itself contains <article> or <main> is kept.
 * @param {string} html
 * @returns {Array<{id: string, slug: string, html: string}>}
 */
export function splitSiteExportHtml(html) {
  const source = String(html || "");
  const re =
    /(?:^|\n)<article data-item-id="([^"]*)" data-item-slug="([^"]*)">\n?<h2>[^\n]*?<\/h2>\n?/g;
  const marks = [];
  let m = re.exec(source);
  while (m) {
    marks.push({
      id: decodeAttr(m[1]),
      slug: decodeAttr(m[2]),
      start: m.index,
      bodyStart: re.lastIndex,
    });
    m = re.exec(source);
  }
  return marks.map((mark, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].start : source.length;
    let body = source.substring(mark.bodyStart, end);
    if (i + 1 === marks.length) {
      const mainEnd = body.lastIndexOf("</main>");
      if (mainEnd !== -1) {
        body = body.substring(0, mainEnd);
      }
    }
    body = body.replace(/\n?<\/article>\s*$/, "");
    return { id: mark.id, slug: mark.slug, html: body };
  });
}

/**
 * site.json items in outline order (parents before children, by order).
 */
export function orderedItems(manifest) {
  const items = manifest && Array.isArray(manifest.items) ? manifest.items : [];
  const known = {};
  items.forEach((it) => {
    if (it && it.id) {
      known[it.id] = true;
    }
  });
  const kids = {};
  items.forEach((it) => {
    if (!it) {
      return;
    }
    const parent = it.parent && known[it.parent] ? it.parent : "";
    if (!kids[parent]) {
      kids[parent] = [];
    }
    kids[parent].push(it);
  });
  Object.keys(kids).forEach((k) =>
    kids[k].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)),
  );
  const out = [];
  const seen = {};
  const visit = (parent) => {
    (kids[parent] || []).forEach((it) => {
      if (seen[it.id]) {
        return;
      }
      seen[it.id] = true;
      out.push(it);
      visit(it.id);
    });
  };
  visit("");
  return out;
}

/**
 * An item and everything below it, in outline order.
 */
export function branchItems(manifest, rootId) {
  const all = orderedItems(manifest);
  const inBranch = {};
  inBranch[rootId] = true;
  return all.filter((it) => {
    if (it.id === rootId) {
      return true;
    }
    if (it.parent && inBranch[it.parent]) {
      inBranch[it.id] = true;
      return true;
    }
    return false;
  });
}

function plain(value) {
  return JSON.parse(JSON.stringify(value || {}));
}

async function storeManifest() {
  const [{ store }, { toJS }] = await Promise.all([
    import("../haxcms-site-store.js"),
    import("mobx"),
  ]);
  return toJS(store.manifest);
}

async function getText(fetchImpl, url, init) {
  try {
    const res = await fetchImpl(url, init);
    if (!res.ok) {
      return { found: false, status: res.status, url };
    }
    // sent somewhere else (a sign-in page) is not the file asked for
    let redirected = false;
    try {
      if (res.redirected && res.url) {
        const asked = new URL(url, globalThis.location);
        const got = new URL(res.url);
        // a trailing slash added on the way is the same page
        redirected =
          got.origin !== asked.origin ||
          !got.pathname.startsWith(asked.pathname.replace(/\/$/, ""));
      }
    } catch {
      redirected = false;
    }
    return {
      found: !redirected,
      redirected,
      status: res.status,
      url,
      text: redirected ? "" : await res.text(),
    };
  } catch (e) {
    if (init && init.signal && init.signal.aborted) {
      throw e;
    }
    return { found: false, status: 0, url, error: e.message };
  }
}

/**
 * A public file as a visitor gets it (no cookies). A site that sits behind
 * sign-in (HAXiam) answers that with its sign-in page or a refusal, so then
 * the editor's own same-origin request reads it: still a plain fetch of the
 * HTML, no script runs, which is what the no-JavaScript check needs.
 */
async function getPublicText(fetchImpl, url, init) {
  const first = await getText(fetchImpl, url, init);
  if (first.found && !first.redirected) {
    return first;
  }
  const again = await getText(fetchImpl, url, {
    ...init,
    credentials: "same-origin",
  });
  return again.found ? again : first;
}

async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      out[i] = await fn(list[i], i);
    }
  };
  const runners = [];
  for (let i = 0; i < Math.min(limit, list.length); i++) {
    runners.push(worker());
  }
  await Promise.all(runners);
  return out;
}

/**
 * The pages a scan covers: the whole outline, or rootId and below.
 * @param {Object} manifest site.json
 * @param {"site"|"branch"} [scope]
 * @param {string} [rootId] item id for the "branch" scope
 * @returns {{items: Array, byId: Object, targetItems: Array}}
 */
export function resolveInsightsTargets(manifest, scope, rootId) {
  const items = orderedItems(manifest);
  const byId = {};
  items.forEach((it) => {
    byId[it.id] = it;
  });
  let targetItems = items;
  if (scope === "branch") {
    if (!rootId || !byId[rootId]) {
      throw new Error("Insights: rootId must name a page in site.json");
    }
    targetItems = branchItems(manifest, rootId);
  }
  return { items, byId, targetItems };
}

/**
 * Page HTML for a scan, with the editor's JWT (step 3 above): one export
 * request for the whole site, or one content request per page for a branch.
 * Shared by loadInsights() and anything else that reads page bodies the way
 * Insights does (the Learning activity report).
 * @param {Object} o
 * @param {"site"|"branch"} o.scope
 * @param {Array} o.targetItems from resolveInsightsTargets()
 * @param {Object} o.byId from resolveInsightsTargets()
 * @param {{apiBase: string}} o.urls from resolveSiteUrls()
 * @param {function} [o.fetchImpl] default siteApiFetch
 * @param {AbortSignal} [o.signal]
 * @param {function} [o.onProgress]
 * @param {number} [o.concurrency] default 4
 * @returns {Promise<Array<{html: string, item: Object}>>}
 */
export async function fetchInsightsPages(o) {
  const scope = o.scope === "branch" ? "branch" : "site";
  const progress = typeof o.onProgress === "function" ? o.onProgress : () => {};
  const signal = o.signal || null;
  const apiFetch = o.fetchImpl || siteApiFetch;
  const concurrency = o.concurrency || 4;
  const urls = o.urls;
  const byId = o.byId || {};
  const targetItems = o.targetItems || [];
  let pages = [];
  if (scope === "site") {
    progress({
      phase: "fetch",
      done: 0,
      total: 1,
      message: "Downloading every page",
    });
    const url = `${urls.apiBase}/v1/site/export/html`;
    const res = await apiFetch(url, { credentials: "include", signal });
    if (!res.ok) {
      throw new Error(`Insights: site export failed (${res.status})`);
    }
    const parts = splitSiteExportHtml(await res.text());
    pages = parts.map((part) => ({
      html: part.html,
      item: byId[part.id] || { id: part.id, slug: part.slug, title: "" },
    }));
    progress({
      phase: "fetch",
      done: 1,
      total: 1,
      message: `Downloaded ${pages.length} pages`,
    });
  } else {
    const total = targetItems.length;
    let done = 0;
    progress({ phase: "fetch", done, total, message: "Downloading pages" });
    pages = await mapLimit(targetItems, concurrency, async (item) => {
      const lookup = encodeURIComponent(item.slug || item.id);
      const res = await apiFetch(`${urls.apiBase}/v1/content/${lookup}`, {
        credentials: "include",
        signal,
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        throw new Error(
          `Insights: page "${item.slug || item.id}" failed (${res.status})`,
        );
      }
      const payload = await res.json();
      const data = payload && payload.data ? payload.data : payload;
      done++;
      progress({
        phase: "fetch",
        done,
        total,
        message: `Downloaded ${done} of ${total} pages`,
      });
      return {
        html: data && typeof data.body === "string" ? data.body : "",
        item,
      };
    });
  }
  return pages;
}

/**
 * The site's region records as scan units: region content is checked like
 * page content (alt text, links, media), and named for its region so a
 * finding says where it is. Never fails the scan: a site whose records
 * can't be read is scanned without them.
 * @param {Object} urls resolveSiteUrls()
 * @returns {Promise<{pages: Array, labels: Object}>} pages like
 *   fetchInsightsPages' ({ html, item }); labels { <record id>: "Footer
 *   region: Call us" }
 */
export async function fetchInsightsRegions(urls) {
  const pages = [];
  const labels = {};
  try {
    const records = await fetchRegionRecords(urls.siteBase);
    for (const record of records) {
      const html = await fetchRegionContent(record, urls.siteBase);
      if (typeof html !== "string") {
        continue;
      }
      const name =
        record.metadata && typeof record.metadata.region === "string"
          ? record.metadata.region
          : "";
      const region = REGION_LABELS[name] || name || "Region";
      const title = typeof record.title === "string" ? record.title : "";
      labels[record.id] = title ? `${region} region: ${title}` : region;
      pages.push({
        html,
        item: {
          id: record.id,
          slug: "",
          title,
          metadata: { published: true, hideInMenu: true },
        },
      });
    }
  } catch {
    return { pages: [], labels: {} };
  }
  return { pages, labels };
}

/**
 * Page HTML only, no analyzer: site.json (store's unless passed), the target
 * pages and their bodies, through the same requests as loadInsights().
 * @param {Object} opts scope, rootId, manifest, fetchImpl, signal,
 *   onProgress, concurrency, baseUrl, siteApiBasePath (see loadInsights)
 * @returns {Promise<{pages: Array, manifest: Object, urls: Object,
 *   items: Array, targetItems: Array}>}
 */
export async function loadInsightsPages(opts = {}) {
  const scope = opts.scope === "branch" ? "branch" : "site";
  const manifest = plain(opts.manifest || (await storeManifest()));
  const urls = resolveSiteUrls(opts);
  const { items, byId, targetItems } = resolveInsightsTargets(
    manifest,
    scope,
    opts.rootId,
  );
  const pages = await fetchInsightsPages({
    scope,
    targetItems,
    byId,
    urls,
    fetchImpl: opts.fetchImpl,
    signal: opts.signal,
    onProgress: opts.onProgress,
    concurrency: opts.concurrency,
  });
  return { pages, manifest, urls, items, targetItems };
}

/** what `promise` answers within `ms`, or null */
function soon(promise, ms) {
  let timer = null;
  return Promise.race([
    promise.catch(() => null),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * Fetch, analyze, return results.
 * @param {Object} opts
 * @param {"site"|"branch"} [opts.scope] whole site, or rootId and below
 * @param {string} [opts.rootId] item id for the "branch" scope
 * @param {Object} [opts.manifest] site.json; default the site store's
 * @param {Object} [opts.spec] rules; default insights-spec.json
 * @param {function} [opts.onProgress]
 * @param {AbortSignal} [opts.signal]
 * @param {function} [opts.fetchImpl] authenticated fetch for site API
 *   routes; default siteApiFetch
 * @param {function} [opts.publicFetch] fetch for public files; default fetch
 * @param {string} [opts.baseUrl] see resolveSiteUrls()
 * @param {string} [opts.siteApiBasePath] see resolveSiteUrls()
 * @param {boolean} [opts.publicChecks] fetch robots/llms/page (default true)
 * @param {number} [opts.now] ms clock for ages (default Date.now())
 * @param {"auto"|"worker"|"main"} [opts.mode] see runInsights()
 * @param {number} [opts.concurrency] per-page requests at once (default 4)
 * @param {boolean} [opts.reportPageCheck] report each page's page check to
 *   the backend for the workbench (default true)
 * @param {boolean} [opts.saveScan] keep a whole-site scan's totals on the
 *   backend for Trends (default true)
 * @param {boolean} [opts.regions] scan the site's region records with a
 *   whole-site scan (default true)
 */
export async function loadInsights(opts = {}) {
  const scope = opts.scope === "branch" ? "branch" : "site";
  const progress =
    typeof opts.onProgress === "function" ? opts.onProgress : () => {};
  const signal = opts.signal || null;
  const publicFetch = opts.publicFetch || globalThis.fetch.bind(globalThis);

  progress({ phase: "spec", done: 0, total: 1, message: "Loading rules" });
  // rules passed in are used as they are; otherwise the site's own settings
  // go over the defaults (haxtheweb/issues#3574). A backend that is slow to
  // answer does not hold up the scan.
  const spec =
    opts.spec ||
    applyInsightsSettings(
      await loadInsightsSpec(),
      ((await soon(insightsRecord(), SETTINGS_WAIT_MS)) || {}).settings,
    );
  const manifest = plain(opts.manifest || (await storeManifest()));
  const urls = resolveSiteUrls(opts);
  const { byId, targetItems } = resolveInsightsTargets(
    manifest,
    scope,
    opts.rootId,
  );

  // public, same-origin files; run while the page HTML downloads
  const firstVisible = targetItems.find((it) => {
    const md = it.metadata || {};
    return md.published !== false && md.hideInMenu !== true && it.slug;
  });
  const publicInit = { credentials: "omit", signal };
  const extrasPromise =
    opts.publicChecks === false
      ? Promise.resolve({})
      : Promise.all([
          // read as a crawler reads it: one never signs in, so there is no
          // second try with the editor's sign-in
          getText(publicFetch, `${urls.origin}/robots.txt`, publicInit),
          getPublicText(publicFetch, `${urls.siteBase}llms.txt`, publicInit),
          firstVisible
            ? getPublicText(
                publicFetch,
                new URL(firstVisible.slug, urls.siteBase).href,
                publicInit,
              )
            : Promise.resolve({ found: false }),
        ]).then(([robots, llms, page]) => ({
          robots,
          llms,
          noJs: {
            found: page.found,
            url: page.url,
            html: page.text || "",
            pageId: firstVisible ? firstVisible.id : null,
          },
        }));

  const pages = await fetchInsightsPages({
    scope,
    targetItems,
    byId,
    urls,
    fetchImpl: opts.fetchImpl,
    signal,
    onProgress: progress,
    concurrency: opts.concurrency,
  });

  const extras = await extrasPromise;
  // the workbench shows each site's page check: report every page this
  // scan read (haxtheweb/issues#3455); never in the way of the scan
  // the same counts go on the results, so the report can show the
  // numbers the card shows (haxtheweb/issues#3542 G1)
  const pageCheckPromise = pageCheckFromHtml(
    // fetchInsightsPages() gives { html, item }: the id is the item's
    pages.map((page) => ({
      id: page.item && page.item.id ? page.item.id : page.id,
      html: page.html,
    })),
  ).catch(() => null);
  if (opts.reportPageCheck !== false) {
    pageCheckPromise
      .then((checked) =>
        checked ? reportPageCheck(checked, "insights") : false,
      )
      .catch(() => {});
  }
  // region content shows across the site, so the whole-site scan checks it
  // too (not the page-check report above: a region is not a page)
  const regions =
    scope === "site" && opts.regions !== false
      ? await fetchInsightsRegions(urls)
      : { pages: [], labels: {} };
  const results = await runInsights({
    pages: pages.concat(regions.pages),
    manifest,
    spec,
    options: {
      now: typeof opts.now === "number" ? opts.now : Date.now(),
      siteOrigin: urls.origin,
      basePath: urls.basePath,
      scope: { mode: scope, rootId: scope === "branch" ? opts.rootId : null },
      extras,
      regions: regions.labels,
    },
    onProgress: (p) =>
      progress(
        Object.assign({ message: `Checked ${p.done} of ${p.total} pages` }, p),
      ),
    signal,
    mode: opts.mode || "auto",
  });
  progress({
    phase: "done",
    done: pages.length,
    total: pages.length,
    message: `Scanned ${pages.length} pages`,
  });
  const checked = await pageCheckPromise;
  if (results && typeof results === "object" && checked) {
    results.pageCheck = Object.assign(pageCheckTotals(checked), { scope });
  }
  // kept for Trends and past scans; never in the way of showing the results
  if (opts.saveScan !== false) {
    saveInsightsScan(results).catch(() => {});
  }
  return results;
}
