/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { store } from "./AppHaxStore.js";

/**
 * Notifications for the workbench bell (haxtheweb/issues#3172): what the
 * backend's notifications endpoint lists (core page check, the release
 * welcome, today's tip, and whatever plugins add through its hook), what
 * each person dismissed, and what an item's action does.
 *
 * Dismissals live with the browser's other HAX settings (user-preferences)
 * until it syncs to the backend (haxtheweb/issues#3459), one record per
 * person so everyone on a shared browser has their own:
 * { [userName]: { [itemId]: { fp: fingerprint, until: ms (0 = for good) } } }
 * An item comes back when its snooze runs out or its fingerprint changes.
 */

export const NOTIFICATIONS_PREFERENCE = "app-hax-attention.hidden";
/** fired on globalThis when someone dismisses (or un-dismisses) an item */
export const NOTIFICATIONS_CHANGED_EVENT = "app-hax-notifications-changed";
/** fired on globalThis to have the bell ask the backend again (a job moved) */
export const NOTIFICATIONS_REFRESH_EVENT = "app-hax-notifications-refresh";
/** fired on globalThis when What's New is read to the end (Done) */
export const WHATS_NEW_READ_EVENT = "app-hax-whats-new-read";
/** a snooze lasts a week */
export const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

const SEVERITY_RANK = { error: 0, warning: 1, info: 2 };

/** the programs an item may open; anything else is ignored */
const PROGRAMS = {
  whatsNew: (app) => app.openWhatsNew && app.openWhatsNew(),
  tips: (app, args) => app.openTips && app.openTips(args && args.uuid),
  // System Settings asks about unsaved changes before it makes way
  mySettings: (app, args) => {
    const open = () => app.openMySettings && app.openMySettings(args.view);
    return app._systemSettingsGuard ? app._systemSettingsGuard(open) : open();
  },
  systemSettings: (app, args) =>
    app.openSystemSettings &&
    app.openSystemSettings(false, { panel: args.panel, historyMode: "push" }),
};

function api() {
  return store.AppHaxAPI && typeof store.AppHaxAPI.makeCall === "function"
    ? store.AppHaxAPI
    : null;
}

/** data from one of the notifications operations, or null */
async function call(name) {
  const a = api();
  if (!a) {
    return null;
  }
  try {
    const res = await a.makeCall(name, { _t: Date.now() });
    return res && res.data ? res.data : null;
  } catch {
    return null;
  }
}

/** the bell's items, worst first; [] when the backend has none or fails */
export async function fetchNotifications() {
  const data = await call("getNotifications");
  return data && Array.isArray(data.items) ? data.items : [];
}

/** the newest release's What's New entries, with types and version */
export async function fetchWhatsNew() {
  const data = await call("getWhatsNew");
  const release = data && data.release ? data.release : null;
  return {
    version: data && data.version ? String(data.version) : "",
    types: data && Array.isArray(data.types) ? data.types : [],
    items: release && Array.isArray(release.items) ? release.items : [],
    release: release && release.uuid ? String(release.uuid) : "",
  };
}

/** the tip pool, with today's tip */
export async function fetchTips() {
  const data = await call("getTips");
  return {
    types: data && Array.isArray(data.types) ? data.types : [],
    items: data && Array.isArray(data.items) ? data.items : [],
    today: data && data.today ? String(data.today) : "",
  };
}

/**
 * What's New and tip entries, ready for the dialog: unknown types dropped,
 * screenshots pointed at the build's lib/whats-new/visuals, and text in the
 * page's language where the nightly translations cover it
 * @param {{types: object[], items: object[]}} feed
 * @param {object} [translations] { [uuid]: { label, description, alt } }
 */
export function prepareEntries(feed, translations = null) {
  const over = (o) => {
    const t = translations && translations[o.uuid];
    if (!t) {
      return o;
    }
    const out = { ...o };
    if (t.label) out.label = t.label;
    if (t.description) out.description = t.description;
    if (t.alt && o.visual && o.visual.alt) {
      out.visual = { ...o.visual, alt: t.alt };
    }
    return out;
  };
  const types = (feed.types || []).map(over);
  const known = new Set(types.map((t) => t.uuid));
  const items = (feed.items || [])
    .filter((e) => e && e.uuid && e.label && known.has(e.type))
    .map(over)
    .map((e) => {
      const v = e.visual;
      if (!v || v.mode !== "screenshot") {
        return e;
      }
      // a backend or runtime's own picture (checked there and here), else
      // one of app-hax's captured screenshots by file name
      const src = safeHref(v.src);
      if (src) {
        return { ...e, visual: { ...v, src } };
      }
      if (v.file && /^[a-z0-9][a-z0-9-]*\.(webp|png|jpg|svg)$/.test(v.file)) {
        return {
          ...e,
          visual: {
            ...v,
            src: new URL(`../whats-new/visuals/${v.file}`, import.meta.url)
              .href,
          },
        };
      }
      // nothing safe to show: the entry, without its picture
      const rest = { ...e };
      delete rest.visual;
      return rest;
    });
  return { types, items };
}

/** translations for What's New and tips in the page's language, or null */
export async function loadEntryTranslations(lang) {
  const code = String(
    lang || globalThis.document?.documentElement?.lang || "en",
  )
    .split("-")[0]
    .toLowerCase();
  if (!code || code === "en" || !/^[a-z]{2,3}$/.test(code)) {
    return null;
  }
  try {
    const res = await fetch(
      new URL(`../whats-new/locales/${code}.json`, import.meta.url).href,
    );
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function record() {
  try {
    const all = readPreference(NOTIFICATIONS_PREFERENCE, {});
    return all && typeof all === "object" ? all : {};
  } catch {
    return {};
  }
}

function userRecord(userName) {
  const mine = record()[userName || ""];
  return mine && typeof mine === "object" ? mine : {};
}

function writeUserRecord(userName, mine) {
  try {
    writePreference(NOTIFICATIONS_PREFERENCE, {
      ...record(),
      [userName || ""]: mine,
    });
  } catch {
    // storage can be off; the item just shows again next time
  }
  globalThis.dispatchEvent(
    new CustomEvent(NOTIFICATIONS_CHANGED_EVENT, { detail: { userName } }),
  );
}

/**
 * Hidden for this person right now: dismissed with the same fingerprint,
 * for good or until the snooze runs out
 */
export function isDismissed(item, userName, now = Date.now()) {
  if (!item || item.dismiss === "never") {
    return false;
  }
  const r = userRecord(userName)[item.id];
  if (!r || r.fp !== (item.fingerprint || "")) {
    return false;
  }
  return !r.until || now < r.until;
}

/**
 * Dismiss an item for this person: a snooze lasts a week, "forever" for
 * good, and "never" can't be dismissed. Records for items no longer listed
 * (pass the current items) are dropped, so the record doesn't grow forever.
 */
export function dismissNotification(
  item,
  userName,
  items = null,
  now = Date.now(),
) {
  if (!item || !item.id || item.dismiss === "never") {
    return false;
  }
  const mine = { ...userRecord(userName) };
  if (Array.isArray(items) && items.length) {
    const live = new Set(items.map((i) => i.id));
    for (const id of Object.keys(mine)) {
      if (!live.has(id) || (mine[id].until && mine[id].until <= now)) {
        delete mine[id];
      }
    }
  }
  mine[item.id] = {
    fp: item.fingerprint || "",
    until: item.dismiss === "forever" ? 0 : now + SNOOZE_MS,
  };
  writeUserRecord(userName, mine);
  return true;
}

/** bring a dismissed item back (undo) */
export function restoreNotification(item, userName) {
  const mine = { ...userRecord(userName) };
  if (item && mine[item.id]) {
    delete mine[item.id];
    writeUserRecord(userName, mine);
  }
}

/** what the bell shows for this person, worst first */
export function visibleNotifications(items, userName, now = Date.now()) {
  return (items || []).filter((i) => !isDismissed(i, userName, now));
}

/** how many shown items count, and the worst one's severity */
export function notificationCount(visible) {
  const counted = (visible || []).filter((i) => i.counts);
  let worst = "";
  for (const i of counted) {
    if (!worst || SEVERITY_RANK[i.severity] < SEVERITY_RANK[worst]) {
      worst = i.severity;
    }
  }
  return { count: counted.length, severity: worst };
}

/** a same-origin path or an http(s) URL, as the backend also checks */
export function safeHref(href) {
  if (typeof href !== "string") {
    return null;
  }
  const h = href.trim();
  if (h.startsWith("/") && !h.startsWith("//") && !h.startsWith("/\\")) {
    return h;
  }
  return /^https?:\/\/\S+$/i.test(h) ? h : null;
}

/**
 * Do what an item says: open a link, or a known program (What's New,
 * tips). Returns whether anything happened.
 */
export function runNotificationAction(item, app = null) {
  const action = item && item.action;
  if (!action) {
    return false;
  }
  if (action.type === "link") {
    const href = safeHref(action.href);
    if (href) {
      globalThis.location.href = href;
      return true;
    }
    return false;
  }
  const program =
    action.type === "program" &&
    Object.prototype.hasOwnProperty.call(PROGRAMS, action.program)
      ? PROGRAMS[action.program]
      : null;
  const target =
    app || store.appEl || globalThis.document.querySelector("app-hax");
  if (program && target) {
    program(target, action.args || {});
    return true;
  }
  return false;
}

/**
 * An item's text in the page's language: the client string its i18n key
 * names (with its parameters), or the backend's English
 * @param {object} item
 * @param {object} strings this.t of the element showing it
 */
export function notificationText(item, strings) {
  const fill = (s, params) =>
    String(s).replace(/\{([A-Za-z0-9]+)\}/g, (m, k) =>
      params && params[k] !== undefined ? String(params[k]) : m,
    );
  const i18n = (item && item.i18n) || {};
  const params = i18n.params || {};
  const pick = (key, english) =>
    key && strings && typeof strings[key] === "string"
      ? fill(strings[key], params)
      : english || "";
  return {
    title: pick(i18n.title, item.title),
    description: pick(i18n.description, item.description),
  };
}
