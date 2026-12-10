/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * View as: User preview can redraw the site in grayscale or as people with
 * a color vision deficiency see it. It is a lens for the person editing:
 * nothing is saved, and the HAX UI above it stays in full color.
 *
 * The editor draws it as a click-through layer over the page with a
 * backdrop-filter, so the site's own layout is never touched (a filter on
 * the page itself would become the containing block of every fixed part of
 * a theme). Color vision uses the Machado, Oliveira and Fernandes (2009)
 * simulation matrices in linear RGB: full strength for the -opia views and
 * 0.6 for the -anomaly views. Grayscale is a plain CSS filter.
 */
import { svg } from "lit";

const MATRICES = {
  protanopia:
    "0.152286 1.052583 -0.204868 0 0 0.114503 0.786281 0.099216 0 0 -0.003882 -0.048116 1.051998 0 0 0 0 0 1 0",
  protanomaly:
    "0.385450 0.769005 -0.154455 0 0 0.100526 0.829802 0.069673 0 0 -0.007160 -0.022881 1.030041 0 0 0 0 0 1 0",
  deuteranopia:
    "0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.011820 0.042940 0.968881 0 0 0 0 0 1 0",
  deuteranomaly:
    "0.498864 0.674741 -0.173604 0 0 0.205199 0.754872 0.039929 0 0 -0.011131 0.030969 0.980162 0 0 0 0 0 1 0",
  tritanopia:
    "1.255528 -0.076749 -0.178779 0 0 -0.078411 0.930809 0.147602 0 0 0.004733 0.691367 0.303900 0 0 0 0 0 1 0",
  tritanomaly:
    "1.104996 -0.046633 -0.058363 0 0 -0.032137 0.971635 0.060503 0 0 0.001336 0.317922 0.680742 0 0 0 0 0 1 0",
};

/**
 * The views, in menu order: value and the editor's t key for its label.
 * "" is full color. Deuteranomaly, the most common, comes first of the
 * color vision views.
 */
export const VISION_VIEWS = Object.freeze([
  { value: "", label: "viewAsFullColor" },
  { value: "grayscale", label: "viewAsGrayscale" },
  { value: "deuteranomaly", label: "viewAsDeuteranomaly" },
  { value: "deuteranopia", label: "viewAsDeuteranopia" },
  { value: "protanomaly", label: "viewAsProtanomaly" },
  { value: "protanopia", label: "viewAsProtanopia" },
  { value: "tritanomaly", label: "viewAsTritanomaly" },
  { value: "tritanopia", label: "viewAsTritanopia" },
]);

/**
 * Whether this browser draws an SVG filter as a backdrop-filter; the color
 * vision views are offered only where it does (grayscale works everywhere)
 * @returns {Boolean}
 */
export function visionFiltersSupported() {
  return !!(
    globalThis.CSS &&
    typeof globalThis.CSS.supports === "function" &&
    globalThis.CSS.supports("backdrop-filter", "url(#haxcms-vision-a)")
  );
}

/**
 * The views this browser can draw
 * @returns {Array}
 */
export function availableVisionViews() {
  const filters = visionFiltersSupported();
  return VISION_VIEWS.filter((view) => filters || !MATRICES[view.value]);
}

/**
 * The backdrop-filter value for a view, "" for full color or a name it
 * doesn't know
 * @param {String} view
 * @returns {String}
 */
export function visionFilterValue(view) {
  if (view === "grayscale") {
    return "grayscale(1)";
  }
  if (MATRICES[view]) {
    return `url(#haxcms-vision-${view})`;
  }
  return "";
}

/**
 * The SVG filters the color vision views point at; render it once in the
 * same shadow root as the layer that uses them
 */
export const visionFilterDefs = svg`<svg
  aria-hidden="true"
  focusable="false"
  style="position: absolute; width: 0; height: 0; overflow: hidden"
>
  <defs>
    ${Object.keys(MATRICES).map(
      (name) =>
        svg`<filter id="haxcms-vision-${name}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${MATRICES[name]}"></feColorMatrix></filter>`,
    )}
  </defs>
</svg>`;
