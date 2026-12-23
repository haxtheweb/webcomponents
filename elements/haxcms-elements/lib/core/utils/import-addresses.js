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
  // some converters wrap the document in one element
  while (first && first.localName === "div" && first.firstElementChild) {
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
