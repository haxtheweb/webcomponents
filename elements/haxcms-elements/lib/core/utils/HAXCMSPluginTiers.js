/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Plugin tiers, as the plugin registry reports them (haxcms-plugins spec/03).
 * The system plugin screen (app-hax) and the site plugin screen both label
 * plugins through this one helper so the two can't drift
 * (haxtheweb/issues#3526):
 *
 *   core       system-core: required by HAX and always on
 *   optional   system-optional: shipped with HAXcms, off until enabled
 *   installed  system-contrib: added by an administrator
 *   site       site, site-*: a site's own _plugins
 *
 * Each screen keeps its own strings for these keys.
 */
export const HAXCMS_PLUGIN_TIERS = ["core", "optional", "installed", "site"];

/**
 * The tier key for a registry tier value. Older registries said "core" for
 * system-core; anything unknown is treated as installed.
 * @param {string} tier registry tier, e.g. "system-optional"
 * @returns {"core"|"optional"|"installed"|"site"}
 */
export function haxcmsPluginTier(tier) {
  const value = String(tier || "").trim();
  if (value === "core" || value === "system-core") {
    return "core";
  }
  if (value === "system-optional") {
    return "optional";
  }
  if (value === "site" || value.startsWith("site-")) {
    return "site";
  }
  return "installed";
}
