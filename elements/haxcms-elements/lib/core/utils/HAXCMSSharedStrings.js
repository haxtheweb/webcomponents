/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Strings a theme gets from HAXcms rather than from its own code.
 *
 * A theme registers its own namespace, so only its own locale files load.
 * The words HAXCMSLitElementTheme and the theme mixins bring (reading
 * preferences, print, QR code, the mobile menu) are translated in the shared
 * `haxcms` files instead. Each of them calls keepSharedStrings() after it
 * adds its words; the theme base class then registers those keys, and only
 * those, against `haxcms` (HAXCMSLitElementTheme.firstUpdated).
 */

/**
 * Remember every string the element has so far as a HAXcms one. Call it at
 * the end of the constructor part that adds them, before a theme's own
 * constructor adds its words.
 * @param {HTMLElement} element
 */
export function keepSharedStrings(element) {
  element.__haxcmsStrings = { ...element.t };
}

/**
 * The names of the HAXcms strings this element still uses as HAXcms wrote
 * them. One the theme gave its own English for is the theme's to translate.
 * @param {HTMLElement} element
 * @returns {Array<string>}
 */
export function sharedStringKeys(element) {
  const shared = element.__haxcmsStrings || {};
  const english = element._t || element.t || {};
  return Object.keys(shared).filter((key) => english[key] === shared[key]);
}
