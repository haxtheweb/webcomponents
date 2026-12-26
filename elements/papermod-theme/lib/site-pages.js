/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { toJS } from "mobx";

/** the site's published pages, read from the store (track it in an autorun) */
export function publishedPages() {
  const items = toJS(store.manifest)?.items;
  return Array.isArray(items)
    ? items.filter((item) => item.metadata?.published !== false)
    : [];
}

/** pages directly under `id` (null for the top level), in outline order */
export function pagesUnder(pages, id) {
  return pages
    .filter((item) => (item.parent || null) === (id || null))
    .sort((a, b) => a.order - b.order);
}

/** the first page of the site */
export function frontPage(pages) {
  return pagesUnder(pages, null)[0];
}

/** every page below `id`, nearest first within each branch */
export function pagesBelow(pages, id) {
  return pagesUnder(pages, id).flatMap((item) => [
    item,
    ...pagesBelow(pages, item.id),
  ]);
}

/**
 * where a page's link goes: its own address, or the link it stands for. Not
 * checked: pass it through sanitizeURLValue where it is bound
 */
export function pageHref(item) {
  return item.metadata?.linkUrl || item.slug;
}

/** a page's written date as { iso, text }, or null */
export function pageDate(item) {
  const created = Number(item.metadata?.created);
  if (!created) {
    return null;
  }
  const date = new Date(created * 1000);
  const options = { year: "numeric", month: "short", day: "numeric" };
  let text;
  try {
    const lang = globalThis.document.documentElement.lang || undefined;
    text = date.toLocaleDateString(lang, options);
  } catch {
    // a lang the page declares but the browser does not know
    text = date.toLocaleDateString();
  }
  return { iso: date.toISOString().slice(0, 10), text };
}
