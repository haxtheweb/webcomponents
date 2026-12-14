/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { unzipSync } from "fflate";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";

/**
 * Reading map files for geo-player (haxtheweb/issues#3528).
 *
 * A KMZ is a zip holding one KML document (doc.kml, or the first .kml in
 * it) plus the pictures its descriptions use. readGeoFile turns a KMZ or
 * KML into a list of placemarks a page can show as text: the list works
 * with no map and no third-party tiles, so it needs no consent.
 *
 * KML is read with the browser's XML parser. Descriptions are HTML written
 * by whoever made the file, so they are always sanitized, and pictures in
 * the archive are shown through blob: addresses set as DOM properties,
 * never written into markup.
 */

/** what a placemark draws: a point, a path or an area */
export const GEO_KINDS = ["point", "path", "area"];

// KML things a flat map and a list can't show; Google Earth can
const EARTH_ONLY = [
  "Tour",
  "Model",
  "TimeSpan",
  "TimeStamp",
  "NetworkLink",
  "GroundOverlay",
  "ScreenOverlay",
  "PhotoOverlay",
];

// the children of an element with a local name (KML may or may not carry
// its namespace prefix, and gx: elements have their own namespace)
function kids(el, name) {
  return [...el.children].filter((c) => c.localName === name);
}

function first(el, name) {
  return kids(el, name)[0] || null;
}

function text(el, name) {
  const found = el ? first(el, name) : null;
  return found ? found.textContent.trim() : "";
}

/**
 * "lon,lat[,alt] lon,lat ..." as [[lat, lon], ...]; pairs that aren't
 * numbers in range are dropped
 * @param {string} value
 * @returns {Array<Array<number>>}
 */
export function parseCoordinates(value) {
  return String(value || "")
    .trim()
    .split(/\s+/)
    .map((tuple) => tuple.split(",").map(Number))
    .filter(
      ([lon, lat]) =>
        Number.isFinite(lon) &&
        Number.isFinite(lat) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lon) <= 180,
    )
    .map(([lon, lat]) => [lat, lon]);
}

// every Point, LineString, LinearRing and Polygon under a geometry,
// MultiGeometry included, as { kind, coordinates }
function shapes(el) {
  const found = [];
  const walk = (node) => {
    [...node.children].forEach((c) => {
      const name = c.localName;
      if (name === "Point") {
        const at = parseCoordinates(text(c, "coordinates"));
        if (at.length) {
          found.push({ kind: "point", coordinates: at });
        }
      } else if (name === "LineString" || name === "LinearRing") {
        const line = parseCoordinates(text(c, "coordinates"));
        if (line.length) {
          found.push({ kind: "path", coordinates: line });
        }
      } else if (name === "Track") {
        // gx:Track: one gx:coord per point, "lon lat alt"
        const line = parseCoordinates(
          kids(c, "coord")
            .map((k) => k.textContent.trim().split(/\s+/).join(","))
            .join(" "),
        );
        if (line.length) {
          found.push({ kind: "path", coordinates: line });
        }
      } else if (name === "Polygon") {
        const outer = first(c, "outerBoundaryIs");
        const ring = outer ? first(outer, "LinearRing") : null;
        const area = ring ? parseCoordinates(text(ring, "coordinates")) : [];
        if (area.length) {
          found.push({ kind: "area", coordinates: area });
        }
      } else if (name === "MultiGeometry" || name === "MultiTrack") {
        walk(c);
      }
    });
  };
  walk(el);
  return found;
}

// the archive's file for a path a description uses, if it has one
function archivePath(files, src) {
  if (!files || !src || /^[a-z][a-z0-9+.-]*:/i.test(src)) {
    return null;
  }
  const clean = decodeURIComponent(src.split(/[?#]/)[0]).replace(/^\.?\//, "");
  if (files[clean]) {
    return clean;
  }
  // matched without regard to case, as Google Earth does on Windows
  const lower = clean.toLowerCase();
  return Object.keys(files).find((k) => k.toLowerCase() === lower) || null;
}

const IMAGE_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

/**
 * A placemark's description as nodes to render: sanitized, with pictures
 * from the archive pointed at blob: addresses (made once per file and
 * listed in urls, so the caller can revoke them)
 * @param {string} html the description as the file has it
 * @param {Object} files the archive's files, or null for a plain KML
 * @param {Map} urls archive path to blob: address, shared across calls
 * @returns {DocumentFragment|null}
 */
export function descriptionNodes(html, files, urls) {
  if (!html || !globalThis.document) {
    return null;
  }
  const template = globalThis.document.createElement("template");
  template.innerHTML = sanitizeHTMLString(html);
  template.content.querySelectorAll("img").forEach((img) => {
    const path = archivePath(files, img.getAttribute("src"));
    if (!path) {
      return;
    }
    if (!urls.has(path)) {
      const ext = path.split(".").pop().toLowerCase();
      if (!IMAGE_TYPES[ext]) {
        return;
      }
      const blob = new globalThis.Blob([files[path]], {
        type: IMAGE_TYPES[ext],
      });
      urls.set(path, globalThis.URL.createObjectURL(blob));
    }
    img.src = urls.get(path);
  });
  // descriptions open their links away from the page they sit in
  template.content.querySelectorAll("a[href]").forEach((a) => {
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
  });
  return template.content.textContent.trim() ||
    template.content.querySelector("img")
    ? template.content
    : null;
}

/**
 * Read a KML document's text
 * @param {string} kml
 * @param {Object} [files] the KMZ's files, for pictures in descriptions
 * @param {Map} [urls] blob: addresses made for those pictures
 * @returns {{name: string, placemarks: Array, earthOnly: Array<string>}}
 */
export function readKml(kml, files = null, urls = new Map()) {
  const doc = new globalThis.DOMParser().parseFromString(
    String(kml || ""),
    "application/xml",
  );
  if (doc.getElementsByTagName("parsererror").length) {
    throw new Error("not KML");
  }
  const root = doc.documentElement;
  const placemarks = [];
  const walk = (node, folder) => {
    [...node.children].forEach((c) => {
      const name = c.localName;
      if (name === "Folder" || name === "Document") {
        walk(c, name === "Folder" ? text(c, "name") || folder : folder);
      } else if (name === "Placemark") {
        const found = shapes(c);
        const kind = found.length ? found[0].kind : "";
        placemarks.push({
          name: text(c, "name"),
          folder,
          kind,
          shapes: found,
          // a point's place, for the list
          at: kind === "point" ? found[0].coordinates[0] : null,
          description: descriptionNodes(text(c, "description"), files, urls),
        });
      }
    });
  };
  walk(root, "");
  const docEl = first(root, "Document");
  const earthOnly = EARTH_ONLY.filter(
    (n) =>
      root.getElementsByTagNameNS("*", n).length ||
      root.getElementsByTagName(n).length,
  );
  return {
    name: text(docEl, "name"),
    placemarks,
    earthOnly,
  };
}

/**
 * The KML inside a KMZ: doc.kml when it is there (Google Earth's rule),
 * else the first .kml at the top, else the first anywhere
 * @param {Object} files from unzipSync
 * @returns {string|null} the path, or null when there is none
 */
export function kmlInKmz(files) {
  const names = Object.keys(files).filter((n) =>
    n.toLowerCase().endsWith(".kml"),
  );
  return (
    names.find((n) => n.toLowerCase() === "doc.kml") ||
    names.find((n) => !n.includes("/")) ||
    names[0] ||
    null
  );
}

/**
 * Read a KMZ or KML file's bytes
 * @param {ArrayBuffer|Uint8Array} bytes
 * @param {string} type kmz or kml
 * @param {Map} [urls] blob: addresses made for pictures; revoke them when
 *   the result is no longer shown
 */
export function readGeoFile(bytes, type, urls = new Map()) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // a .kmz that is really a KML, or the other way round: zips start "PK"
  const zipped = data[0] === 0x50 && data[1] === 0x4b;
  if (type === "kmz" || zipped) {
    if (!zipped) {
      return readKml(new TextDecoder().decode(data), null, urls);
    }
    const files = unzipSync(data);
    const path = kmlInKmz(files);
    if (!path) {
      throw new Error("no KML in KMZ");
    }
    // pictures are found relative to the KML's own folder
    const dir = path.includes("/")
      ? path.slice(0, path.lastIndexOf("/") + 1)
      : "";
    const local = {};
    Object.keys(files).forEach((k) => {
      local[k] = files[k];
      if (dir && k.startsWith(dir)) {
        local[k.slice(dir.length)] = files[k];
      }
    });
    return readKml(new TextDecoder().decode(files[path]), local, urls);
  }
  return readKml(new TextDecoder().decode(data), null, urls);
}
