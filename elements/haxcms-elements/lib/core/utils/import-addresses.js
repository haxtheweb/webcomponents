/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * Give imported pages the address of the page they go under. An importer
 * only sees the file, so it addresses its top pages as if they were at the
 * top of the site; a page made by hand under "guide" is "guide/its-title"
 * (haxtheweb/issues#3559 S61). Pages below follow the page they are in.
 * @param {Object[]} items what the import returned
 * @param {Function} slugOf the address of a page of the site by id, or ""
 * @returns {Object[]} the items, copied where an address changed
 */
export function addressImportedPages(items, slugOf) {
  if (!Array.isArray(items)) {
    return [];
  }
  const imported = new Set(items.map((item) => item && item.id));
  // [address the importer gave, address it has now]
  const moved = [];
  items.forEach((item) => {
    if (!item || !item.slug || !item.parent || imported.has(item.parent)) {
      return;
    }
    const parentSlug = String(slugOf(item.parent) || "");
    if (parentSlug && !String(item.slug).startsWith(`${parentSlug}/`)) {
      moved.push([String(item.slug), `${parentSlug}/${item.slug}`]);
    }
  });
  return withAddresses(items, moved);
}

/** The items with each [from, to] address applied to a page and the pages under it. */
function withAddresses(items, moved) {
  return items.map((item) => {
    if (!item || !item.slug) {
      return item;
    }
    const slug = String(item.slug);
    const match = moved.find(
      ([from]) => slug === from || slug.startsWith(`${from}/`),
    );
    return match
      ? Object.assign({}, item, {
          slug: match[1] + slug.slice(match[0].length),
        })
      : item;
  });
}

/**
 * Put imported pages where the person chose: as children of a page of the
 * site, or above or below it. Only the import's own top pages move (the ones
 * whose parent is not in the import, whatever parent the importer gave them);
 * the pages under them follow, and every address is the one a page made there
 * by hand has (haxtheweb/issues#3559 S74, S75).
 * @param {Object[]} items the imported pages
 * @param {Object} target the page of the site that was chosen
 * @param {string} position "children", "above" or "below"
 * @param {Function} slugOf the address of a page of the site by id, or ""
 * @returns {Object[]} the items, copied where they changed
 */
export function placeImportedPages(items, target, position, slugOf) {
  const list = Array.isArray(items) ? items : [];
  if (!target || !target.id) {
    return list;
  }
  const imported = new Set(list.map((item) => item && item.id));
  const isTop = (item) => item && (!item.parent || !imported.has(item.parent));
  const parent = position === "children" ? target.id : target.parent || null;
  const base = parseInt(target.order, 10) || 0;
  const count = list.filter(isTop).length;
  const prefix = (id) => (id && slugOf(id) ? `${slugOf(id)}/` : "");
  const moved = [];
  let place = 0;
  const placed = list.map((item) => {
    if (!isTop(item)) {
      return item;
    }
    const slug = String(item.slug || "");
    const from = prefix(item.parent);
    const own = from && slug.startsWith(from) ? slug.slice(from.length) : slug;
    if (slug && slug !== prefix(parent) + own) {
      moved.push([slug, prefix(parent) + own]);
    }
    const next = Object.assign({}, item, { parent });
    if (position === "below") {
      next.order = base + 1 + place;
    } else if (position === "above") {
      next.order = base - count + place;
    }
    place++;
    return next;
  });
  return withAddresses(placed, moved);
}

/**
 * Take the title out of a converted document: a heading 1 that opens it.
 * Parsed inert (DOMParser): nothing in the document is loaded or run.
 * @param {string} contents converted HTML
 * @returns {{title: string, contents: string}} title is "" when it opens
 *   with anything else, and the contents are then as they were
 */
export function liftDocumentTitle(contents) {
  const source = String(contents || "");
  const doc = new globalThis.DOMParser().parseFromString(source, "text/html");
  let first = doc.body.firstElementChild;
  // some converters wrap the document in one element, and web pages open with
  // the regions around their content
  while (
    first &&
    ["div", "main", "article", "section", "header"].includes(first.localName) &&
    first.firstElementChild
  ) {
    first = first.firstElementChild;
  }
  const title =
    first && first.localName === "h1"
      ? first.textContent.replace(/\s+/g, " ").trim()
      : "";
  if (!title || first.querySelector("img,video,iframe")) {
    return { title: "", contents: source };
  }
  first.remove();
  return { title, contents: doc.body.innerHTML.trim() };
}

/**
 * The title a web page gives itself (its title element), or "".
 * @param {string} source the HTML of the file
 */
export function documentTitle(source) {
  const doc = new globalThis.DOMParser().parseFromString(
    String(source || ""),
    "text/html",
  );
  return doc.title.replace(/\s+/g, " ").trim();
}
