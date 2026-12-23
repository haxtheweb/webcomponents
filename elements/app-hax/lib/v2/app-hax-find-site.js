/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * The listed site with this id. Folders copied by hand can share an id, so
 * then the folder name decides; without one it is nobody's, never a guess:
 * the caller is about to copy, download or archive it.
 * @param {Array} items the site listing
 * @param {string} id
 * @param {string} [name] the site's folder name
 * @returns {Object|undefined}
 */
export function findSite(items, id, name = "") {
  const matches = items.filter((item) => item.id === id);
  if (matches.length < 2) {
    return matches[0];
  }
  return matches.find(
    (item) =>
      name !== "" &&
      item.metadata &&
      item.metadata.site &&
      item.metadata.site.name === name,
  );
}
