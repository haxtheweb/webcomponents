/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The language the workbench (the sites dashboard) is shown in.
 *
 * The page every backend serves says `<html lang="en">`, and the i18n
 * manager translates into whatever that attribute names, so the dashboard
 * sets it: to the language picked in My Settings (`hax.language`), else the
 * first of the browser's languages HAX is translated into, else English. It
 * is done here rather than on the server so every host of the dashboard
 * (haxcms-nodejs, haxcms-php, HAXiam, Make, the desktop app) behaves the
 * same and the page stays cacheable.
 *
 * Only the dashboard does this. A site is shown in the site's own language.
 */
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  getLanguageDirection,
  loadLanguageRegistry,
} from "@haxtheweb/i18n-manager/lib/LanguageRegistry.js";
import { readPreference } from "@haxtheweb/utils/lib/user-preferences.js";

/** the setting that holds the picked language; none follows the browser */
export const WORKBENCH_LANGUAGE_KEY = "hax.language";

const isEnglish = (lang) => /^en(-|$)/i.test(lang || "");
let latest = 0;
let applying = null;

/**
 * Put the workbench in the language picked, or the browser's
 * @returns {Promise<String>} the language it is in
 */
export function applyWorkbenchLanguage() {
  applying = setWorkbenchLanguage();
  return applying;
}

/** Resolves once the page says which language it is in; at once where nothing sets it. */
export async function workbenchLanguageSet() {
  try {
    await applying;
  } catch {
    // the page keeps the language it had
  }
}

async function setWorkbenchLanguage() {
  const root = globalThis.document.documentElement;
  const picked = readPreference(WORKBENCH_LANGUAGE_KEY, "");
  const browser = globalThis.navigator.languages || [
    globalThis.navigator.language,
  ];
  const request = ++latest;
  const lang = await I18NManagerStore.matchLanguage(
    picked ? [picked] : [...browser],
  );
  let dir = "ltr";
  if (!isEnglish(lang)) {
    dir = await loadLanguageRegistry()
      .then(() => getLanguageDirection(lang))
      .catch(() => "ltr");
  }
  // a newer choice was made while this one was loading
  if (request !== latest) {
    return root.lang;
  }
  if (!(isEnglish(lang) && isEnglish(root.lang))) {
    root.lang = lang;
  }
  if (dir === "rtl" || root.dir) {
    root.dir = dir;
  }
  return root.lang;
}
