/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The language to ask a backend's plugin routes for. What a plugin says about
 * itself (its name, its settings form, its dashboard and Merlin entries) is
 * translated by the plugin and put together by the backend, so the request
 * names the language the page is shown in: `?lang=fr` (haxcms-plugins
 * spec/07, Plugin text in other languages).
 */
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

/** The page's language, or "" in English, which is what a backend answers unasked. */
export function pluginLanguage() {
  const lang = I18NManagerStore.documentLang || "";
  return /^en([-_]|$)/i.test(lang) ? "" : lang;
}

/** The same as query parameters: `{ lang: "fr" }`, or `{}` in English. */
export function pluginLanguageQuery() {
  const lang = pluginLanguage();
  return lang ? { lang } : {};
}
