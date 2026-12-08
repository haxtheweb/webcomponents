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

function byOrderThenId(a, b) {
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

/**
 * The site's region records from its public index, or [] when it has none
 * (a missing or unreadable index is a site without region records).
 * @param {string} base address of the site's folder ("" for relative)
 */
export async function fetchRegionRecords(base = "") {
  try {
    const response = await fetch(`${base}${REGION_INDEX}`, {
      method: "GET",
      priority: "low",
    });
    if (!response.ok) {
      return [];
    }
    const data = await response.json();
    return data && Array.isArray(data.items)
      ? data.items.filter(
          (item) =>
            item && typeof item.id === "string" && RECORD_ID.test(item.id),
        )
      : [];
  } catch {
    return [];
  }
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
