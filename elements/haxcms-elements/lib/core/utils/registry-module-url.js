/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Where a registry path (themes.json, designSystems.json, a site's
 * metadata.theme.path: "@haxtheweb/<package>/<file>.js") is served from,
 * next to this package. Theme and design system loading both resolve their
 * paths here, so the climb from this folder to the packages is counted once.
 * @param {String} path a registry path, "@haxtheweb/<package>/<file>.js"
 * @returns {String} the module's URL
 */
export function registryModuleURL(path) {
  // published sites: .../node_modules/@haxtheweb/haxcms-elements/lib/core/utils/
  if (import.meta.url.indexOf("/@haxtheweb/haxcms-elements/") !== -1) {
    return new URL("../../../../../" + path, import.meta.url).href;
  }
  // the monorepo: elements/haxcms-elements/lib/core/utils/
  return new URL(
    "../../../../" + String(path).replace(/^@haxtheweb\//, ""),
    import.meta.url,
  ).href;
}
