/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Theme settings (haxtheweb/issues#3467): the values a site saved for a
 * theme's settings form, kept at _config/themes/<element>.json
 * (json-outline-schema ENTITIES.md, "Theme settings").
 *
 * - On a live HAXcms server they come from the site API,
 *   GET x/api/v1/themes/<element>/settings (anyone may read them: they are
 *   published with the site), because a live server never serves _config as
 *   files.
 * - On a static host they come from the published file. A theme with no file
 *   gets {} and falls back to its own defaults.
 * - Values are data: a theme renders them as text or attribute values, never
 *   as markup.
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { regionsFromSiteApi } from "./site-regions.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./haxcms-site-api-registry.js";

// the theme element names a site may keep settings for (the plugin id form)
const ELEMENT = /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/;

/** the event the editor fires after it saves a theme's settings */
export const THEME_SETTINGS_CHANGED = "haxcms-theme-settings-changed";

function plainValues(values) {
  return values && typeof values === "object" && !Array.isArray(values)
    ? values
    : {};
}

async function getJson(url) {
  const response = await fetch(url, { method: "GET", priority: "low" });
  return response.ok ? await response.json() : null;
}

// a page asks for the active theme's settings from several places (the
// theme, the editor, the appearance panel): one request per theme answers
// them all, and a theme the site answered "no settings" for (404) is not
// asked again this visit
const seen = new Map();
function once(key, run) {
  if (!seen.has(key)) {
    const pending = run().catch(() => null);
    seen.set(key, pending);
  }
  return seen.get(key);
}
/** forget what was read (after a save, or in tests) */
export function forgetThemeSettings() {
  seen.clear();
}

/**
 * A theme's settings for this site, or {} when it has none
 * @param {string} element the theme's element name
 * @param {string} base address of the site's folder ("" for relative)
 * @returns {Promise<Object>}
 */
export async function fetchThemeSettings(element, base = "") {
  if (typeof element !== "string" || !ELEMENT.test(element)) {
    return {};
  }
  try {
    if (regionsFromSiteApi()) {
      const url = `${base}x/api/v1/themes/${encodeURIComponent(element)}/settings`;
      const data = await once(`get|${url}`, () => getJson(url));
      return plainValues(data && data.data ? data.data.values : null);
    }
    const doc = await getJson(`${base}_config/themes/${element}.json`);
    return plainValues(doc ? doc.values : null);
  } catch {
    return {};
  }
}

// ---- the editor: the form and saving (site API operations) ----

const GET = "@site/getThemeSettings";
const SAVE = "@site/saveThemeSettings";

function statusOf(response) {
  if (response && typeof response.status === "number") {
    return response.status;
  }
  const parsed = parseInt(response && response.status, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * A theme's settings form and this site's values, or null when the theme
 * has no form or this backend has no theme settings
 * @param {string} element the theme's element name
 * @returns {Promise<{theme: string, fields: Array, values: Object}|null>}
 */
export async function loadThemeSettingsForm(element) {
  if (typeof element !== "string" || !ELEMENT.test(element)) {
    return null;
  }
  try {
    await waitForHAXCMSSiteApiRegistryReady();
    if (!MicroFrontendRegistry.has(GET)) {
      return null;
    }
    const response = await once(`form|${element}`, () =>
      MicroFrontendRegistry.call(GET, { themeName: element }, null, null),
    );
    const data = response && response.data ? response.data : null;
    if (
      statusOf(response) !== 200 ||
      !data ||
      !Array.isArray(data.fields) ||
      data.fields.length === 0
    ) {
      return null;
    }
    return {
      theme: element,
      fields: data.fields,
      values: plainValues(data.values),
    };
  } catch {
    return null;
  }
}

/**
 * Save values for a theme's settings; resolves with the values as saved and
 * tells the theme on the page, or rejects with a displayable Error
 * @param {string} element the theme's element name
 * @param {Object} values the changed settings
 */
export async function saveThemeSettingsValues(element, values) {
  const response = await MicroFrontendRegistry.call(
    SAVE,
    { themeName: element, values },
    null,
    null,
  );
  const data = response && response.data ? response.data : null;
  if (statusOf(response) !== 200 || !data) {
    throw new Error(
      (response && response.message) || "Theme settings were not saved",
    );
  }
  const saved = plainValues(data.values);
  forgetThemeSettings();
  globalThis.dispatchEvent(
    new CustomEvent(THEME_SETTINGS_CHANGED, {
      detail: { theme: element, values: saved },
    }),
  );
  return saved;
}
