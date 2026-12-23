/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Regions on a page (haxtheweb/issues#3408): which region records a page
// shows. The same rules both HAXcms backends keep (regions.js /
// Regions.php) and the conformance cases in
// https://github.com/haxtheweb/json-outline-schema/blob/master/ENTITIES.md#regions-on-a-page
// - a record shows in the region its metadata names;
// - everywhere: on every page; page: on that page; pageAndChildren: on that
//   page and every page under it (the parent chain stops at a loop);
// - a record scoped to a page that is missing, null or not in site.json is
//   an orphan and shows nowhere;
// - records in a region are in order, then id.

const VISIBILITIES = ["everywhere", "page", "pageAndChildren"];

// a record's id: what storage accepts as a key
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

// where the site keeps its region index, relative to the site's base
export const REGION_INDEX = "_config/entities/regions.json";

function metadataOf(record) {
  return record &&
    record.metadata &&
    typeof record.metadata === "object" &&
    !Array.isArray(record.metadata)
    ? record.metadata
    : {};
}

// records in a region: order, then id
export function byOrderThenId(a, b) {
  const oa = Number.isInteger(a.order) ? a.order : 0;
  const ob = Number.isInteger(b.order) ? b.order : 0;
  if (oa !== ob) {
    return oa - ob;
  }
  const ia = String(a.id);
  const ib = String(b.id);
  return ia < ib ? -1 : ia > ib ? 1 : 0;
}

function parentsOf(items) {
  const parents = new Map();
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (item && typeof item.id === "string") {
      parents.set(
        item.id,
        typeof item.parent === "string" && item.parent !== ""
          ? item.parent
          : null,
      );
    }
  });
  return parents;
}

function chainOf(pageId, parents) {
  const chain = new Set();
  let cursor = pageId;
  while (
    typeof cursor === "string" &&
    parents.has(cursor) &&
    !chain.has(cursor)
  ) {
    chain.add(cursor);
    cursor = parents.get(cursor);
  }
  return chain;
}

/**
 * What regionsForPage reads of the outline: each page's id and parent. The
 * store's items are observable, and copying whole pages for every region on
 * the page blocks a large site for seconds (haxtheweb/issues#3550), so only
 * these two are read, and nothing at all when there are no records to place.
 * @param {Array|null} records the region index items, null until loaded
 * @param {Object|null} manifest the store's manifest
 * @returns {Array<{id: string, parent: string|null}>}
 */
export function outlineForRegions(records, manifest) {
  if (
    !Array.isArray(records) ||
    records.length === 0 ||
    !manifest ||
    !Array.isArray(manifest.items)
  ) {
    return [];
  }
  return manifest.items
    .filter((item) => item)
    .map((item) => ({ id: item.id, parent: item.parent }));
}

/**
 * The records each region shows on a page.
 * @param {Array} records the region index items
 * @param {Array} items the site's outline (manifest.items)
 * @param {string|null} pageId the active page, or null
 * @returns {Object} region name => records in order
 */
export function regionsForPage(records, items, pageId) {
  const parents = parentsOf(items);
  const chain =
    typeof pageId === "string" && parents.has(pageId)
      ? chainOf(pageId, parents)
      : new Set();
  const out = {};
  (Array.isArray(records) ? records : []).forEach((record) => {
    const metadata = metadataOf(record);
    const name = metadata.region;
    if (typeof name !== "string" || name === "") {
      return;
    }
    if (VISIBILITIES.indexOf(metadata.visibility) === -1) {
      return;
    }
    let shows = false;
    if (metadata.visibility === "everywhere") {
      shows = true;
    } else if (
      typeof metadata.page === "string" &&
      parents.has(metadata.page)
    ) {
      shows =
        metadata.visibility === "page"
          ? metadata.page === pageId
          : chain.has(metadata.page);
    }
    if (shows) {
      (out[name] = out[name] || []).push(record);
    }
  });
  Object.keys(out).forEach((name) => out[name].sort(byOrderThenId));
  return out;
}

// a record's HTML file, relative to the site's _config folder: storage sets
// it from the id (regions/<id>.html), so anything else is not read
export const RECORD_LOCATION =
  /^[A-Za-z0-9][A-Za-z0-9_-]*(?:\/[A-Za-z0-9][A-Za-z0-9_-]*)*\.html$/;

// the site API route for region records, relative to the site's base
const REGION_ROUTE = "x/api/v1/entities/region";

/**
 * Whether the page is served by a live HAXcms server. A live server never
 * serves a site's _config as files, so region records come from the site
 * API there (anyone may read site-scope records); a static host serves the
 * files (haxtheweb/issues#3408). A live server can also print the
 * "published" context on a host where nobody edits (a HAXiam open or vanity
 * host), so readers skip the editor; it then sets
 * globalThis.HAXCMSSiteApi = true, and the site API is still where the
 * records are.
 */
export function regionsFromSiteApi() {
  return (
    globalThis.HAXCMSContext === "php" ||
    globalThis.HAXCMSContext === "nodejs" ||
    globalThis.HAXCMSSiteApi === true
  );
}

function validRecords(items) {
  return Array.isArray(items)
    ? items.filter(
        (item) =>
          item && typeof item.id === "string" && RECORD_ID.test(item.id),
      )
    : [];
}

async function getJson(url) {
  const response = await fetch(url, { method: "GET", priority: "low" });
  return response.ok ? await response.json() : null;
}

/**
 * The site's region records, or [] when it has none (a missing or
 * unreadable index is a site without region records). From the site API on
 * a live server, from the public index file on a static host.
 * @param {string} base address of the site's folder ("" for relative)
 */
export async function fetchRegionRecords(base = "") {
  try {
    if (regionsFromSiteApi()) {
      const data = await getJson(`${base}${REGION_ROUTE}?limit=500`);
      return validRecords(data && data.data ? data.data.items : null);
    }
    const data = await getJson(`${base}${REGION_INDEX}`);
    return validRecords(data ? data.items : null);
  } catch {
    return [];
  }
}

/**
 * The HTML of one region record, or null. A record kept in this browser's
 * copy (the demo) carries its content.
 * @param {Object} record a region record from fetchRegionRecords
 * @param {string} base address of the site's folder ("" for relative)
 */
export async function fetchRegionContent(record, base = "") {
  if (record && typeof record.content === "string") {
    return record.content;
  }
  if (!record || typeof record.id !== "string" || !RECORD_ID.test(record.id)) {
    return null;
  }
  try {
    if (regionsFromSiteApi()) {
      const data = await getJson(
        `${base}${REGION_ROUTE}/${encodeURIComponent(record.id)}`,
      );
      return data && data.data && typeof data.data.content === "string"
        ? data.data.content
        : null;
    }
    if (
      typeof record.location !== "string" ||
      !RECORD_LOCATION.test(record.location)
    ) {
      return null;
    }
    const response = await fetch(`${base}_config/${record.location}`, {
      method: "GET",
      priority: "low",
    });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

/**
 * The names of the regions on the page in view: every site-region, through
 * shadow roots.
 * @param {Element} [skip] an element whose shadow root is not looked in
 * @param {Function} [keep] which site-region elements count (default all)
 * @returns {Set<string>}
 */
export function drawnRegions(skip, keep = () => true) {
  const names = new Set();
  const walk = (root, depth) => {
    if (!root || depth > 12) {
      return;
    }
    root.querySelectorAll("*").forEach((el) => {
      if (el.tagName === "SITE-REGION") {
        const name = el.name || el.getAttribute("name");
        if (name && keep(el)) {
          names.add(name);
        }
      }
      if (el.shadowRoot && el !== skip) {
        walk(el.shadowRoot, depth + 1);
      }
    });
  };
  walk(globalThis.document, 0);
  return names;
}

/**
 * The regions that hold something on this page or, by their records,
 * anywhere on the site. Asked before a theme change, so what the new theme
 * leaves out can be said (haxtheweb/issues#3559 S36).
 * @returns {Promise<Set<string>>}
 */
export async function filledRegions() {
  const drawn = drawnRegions();
  const filled = drawnRegions(null, (el) => !el.empty);
  const records = await fetchRegionRecords();
  records.forEach((record) => {
    const name = metadataOf(record).region;
    if (name && drawn.has(name)) {
      filled.add(name);
    }
  });
  return filled;
}

// the standard region names, as people read them (haxtheweb/issues#3408)
export const REGION_LABELS = {
  header: "Header",
  sidebarFirst: "First sidebar",
  sidebarSecond: "Second sidebar",
  contentTop: "Above the content",
  contentBottom: "Below the content",
  footerPrimary: "Footer",
  footerSecondary: "Second footer",
};
