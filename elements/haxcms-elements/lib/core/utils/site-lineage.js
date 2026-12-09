/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// A site's lineage and its attribution notice (haxtheweb/issues#2743). The
// same notice both HAXcms backends stamp into static pages (lineage.js /
// HAXCMSLineage.php); spec:
// https://github.com/haxtheweb/json-outline-schema/blob/master/ENTITIES.md#lineage-the-lineage-entity
// Invariants:
// - the notice is built only from the stored entries, with DOM text and
//   attributes (never markup), and a link only for an http(s) address, so a
//   lineage can never put markup or a script on a page;
// - it is added only where the page has no [data-haxcms-attribution] yet, so
//   a stamped page never shows it twice.
// - attribution is opt in (metadata.site.settings.attribution): a site that
//   hasn't turned it on is never asked for its lineage.
import { regionsFromSiteApi } from "./site-regions.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";

// the site API route for the lineage, relative to the site's base
const LINEAGE_ROUTE = "x/api/v1/lineage";
// where a static host serves it, relative to the site's base
export const LINEAGE_FILE = "_config/lineage.json";
const SHARE_ALIKE = /(^|-)SA(-|$)/i;
// the region the notice belongs in
export const ATTRIBUTION_REGION = "footerPrimary";

const isObject = (value) =>
  !!value && typeof value === "object" && !Array.isArray(value);

// an http(s) address, through the shared URL sanitizer, or ""
function webAddress(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "http:" || url.protocol === "https:"
      ? sanitizeURLValue(url.href, "")
      : "";
  } catch {
    return "";
  }
}

function entriesFrom(value) {
  return Array.isArray(value) ? value.filter(isObject).slice(0, 100) : [];
}

/**
 * Whether a site has attribution turned on (opt in; a site holding a
 * lineage always does). Only then is its lineage worth asking for.
 * @param {Object} manifest the site's site.json
 */
export function attributionOn(manifest) {
  const settings =
    manifest &&
    manifest.metadata &&
    manifest.metadata.site &&
    manifest.metadata.site.settings;
  return !!settings && settings.attribution === true;
}

const loads = new Map();

/**
 * The site's lineage entries, [] when it has none or they can't be read.
 * From the site API on a live server, from the public file on a static
 * host. One request per site base.
 * @param {string} base address of the site's folder ("" for relative)
 */
export function fetchLineage(base = "") {
  const key = `${regionsFromSiteApi() ? "api" : "file"}:${base}`;
  if (!loads.has(key)) {
    loads.set(
      key,
      (async () => {
        try {
          const live = regionsFromSiteApi();
          const response = await fetch(
            `${base}${live ? LINEAGE_ROUTE : LINEAGE_FILE}`,
            { method: "GET", priority: "low" },
          );
          if (!response.ok) {
            return [];
          }
          const json = await response.json();
          return entriesFrom(
            live
              ? json && json.data
                ? json.data.entries
                : null
              : json
                ? json.entries
                : null,
          );
        } catch {
          return [];
        }
      })(),
    );
  }
  return loads.get(key);
}

/** Forget what was read, so the next fetchLineage asks again. */
export function forgetLineage() {
  loads.clear();
}

/** Whether any entry's license is ShareAlike. */
export function shareAlike(entries) {
  return entriesFrom(entries).some(
    (entry) =>
      isObject(entry.license) && SHARE_ALIKE.test(String(entry.license.id)),
  );
}

function link(doc, url, text, rel) {
  const address = webAddress(url);
  if (!address) {
    return doc.createTextNode(text);
  }
  const a = doc.createElement("a");
  a.setAttribute("href", sanitizeURLValue(address, ""));
  if (rel) {
    a.setAttribute("rel", rel);
  }
  a.textContent = text;
  return a;
}

/**
 * The attribution notice for these entries, or null when there are none:
 * <aside class="haxcms-attribution" data-haxcms-attribution
 * aria-label="Attribution"><p>This site is a remix of:</p><ul><li><a
 * href="SOURCE">TITLE</a> by AUTHOR, <a href="LICENSE_URL"
 * rel="license">LICENSE_ID</a>, changed</li></ul></aside>
 * @param {Array} entries the site's lineage, oldest first
 * @param {Document} [doc]
 */
export function attributionNotice(entries, doc = globalThis.document) {
  const list = entriesFrom(entries);
  if (list.length === 0 || !doc) {
    return null;
  }
  const aside = doc.createElement("aside");
  aside.className = "haxcms-attribution";
  aside.setAttribute("data-haxcms-attribution", "");
  aside.setAttribute("aria-label", "Attribution");
  const intro = doc.createElement("p");
  intro.textContent = "This site is a remix of:";
  const ul = doc.createElement("ul");
  list.forEach((entry) => {
    const author = isObject(entry.author) ? entry.author : {};
    const license = isObject(entry.license) ? entry.license : {};
    const li = doc.createElement("li");
    li.append(
      link(doc, entry.source, String(entry.title || "")),
      " by ",
      link(doc, author.url, String(author.name || "")),
      ", ",
      link(doc, license.url, String(license.id || ""), "license"),
    );
    if (entry.modified === true) {
      li.append(", changed");
    }
    ul.append(li);
  });
  aside.append(intro, ul);
  // adjacent text as one node, as the stamped markup parses
  aside.normalize();
  return aside;
}

/**
 * Whether a notice is already on the page: in this node's tree (a theme's
 * shadow root, where its regions are) or in the document.
 * @param {Node} node
 */
export function hasAttribution(node) {
  const selector = "[data-haxcms-attribution]";
  const root =
    node && typeof node.getRootNode === "function" ? node.getRootNode() : null;
  return !!(
    (node && node.querySelector && node.querySelector(selector)) ||
    (root && root.querySelector && root.querySelector(selector)) ||
    (globalThis.document && globalThis.document.querySelector(selector))
  );
}
