/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";

/**
 * What's New for the workbench (haxtheweb/issues#3172): the feed built by
 * elements/app-hax/whats-new (see its README), shipped next to this file,
 * plus what each person has already seen.
 */

/**
 * Where seen entries are remembered: a preference in the user-scaffold
 * profile with the browser's other HAX settings, one list per person so
 * everyone on a shared browser gets their own "new" marks:
 * { [userName]: [uuid, ...] }
 */
export const WHATS_NEW_PREFERENCE = "whatsNew";

/** fired on globalThis when someone's seen list changes */
export const WHATS_NEW_SEEN_EVENT = "app-hax-whats-new-seen";

const FEED_URL = new URL("../whats-new/feed.json", import.meta.url).href;
let __feed = null;

/**
 * The feed, with entry and type text in the page's language when the
 * nightly translations have covered it. Loaded once; an empty feed when
 * it can't be fetched, so the bell just has nothing new to say.
 * @param {string} [lang]
 * @returns {Promise<{types: object[], items: object[]}>}
 */
export function loadWhatsNew(lang) {
  if (!__feed) {
    __feed = (async () => {
      const empty = { types: [], items: [] };
      let feed = empty;
      try {
        const res = await fetch(FEED_URL);
        if (!res.ok) {
          return empty;
        }
        feed = await res.json();
      } catch {
        return empty;
      }
      const code = String(
        lang || globalThis.document?.documentElement?.lang || "en",
      )
        .split("-")[0]
        .toLowerCase();
      if (code && code !== "en" && /^[a-z]{2,3}$/.test(code)) {
        try {
          const res = await fetch(
            new URL(`../whats-new/locales/${code}.json`, import.meta.url).href,
          );
          if (res.ok) {
            feed = translateFeed(feed, await res.json());
          }
        } catch {
          // no translation yet: English it is
        }
      }
      return normalizeFeed(feed);
    })();
  }
  return __feed;
}

/** forget the loaded feed (tests) */
export function resetWhatsNew() {
  __feed = null;
}

/**
 * Lay translated label, description and alt text over the feed
 * @param {object} feed
 * @param {{[uuid: string]: {label?: string, description?: string, alt?: string}}} text
 */
export function translateFeed(feed, text) {
  const over = (o) => {
    const t = text && text[o.uuid];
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
  return {
    types: (feed.types || []).map(over),
    items: (feed.items || []).map(over),
  };
}

/** only what the bell can show: known type, label and description */
export function normalizeFeed(feed) {
  const types = Array.isArray(feed && feed.types) ? feed.types : [];
  const known = new Set(types.map((t) => t.uuid));
  const items = (Array.isArray(feed && feed.items) ? feed.items : [])
    .filter((e) => e && e.uuid && e.label && e.description && known.has(e.type))
    .map((e) =>
      e.visual && e.visual.mode === "screenshot" && e.visual.file
        ? {
            ...e,
            visual: {
              ...e.visual,
              src: new URL(
                `../whats-new/visuals/${encodeURIComponent(e.visual.file)}`,
                import.meta.url,
              ).href,
            },
          }
        : e,
    );
  return { types, items };
}

function seenRecord() {
  try {
    const seen = UserScaffoldInstance.readPreference(WHATS_NEW_PREFERENCE, {});
    return seen && typeof seen === "object" ? seen : {};
  } catch {
    return {};
  }
}

/**
 * The entry uuids this person has seen
 * @param {string} userName
 * @returns {string[]}
 */
export function seenWhatsNew(userName) {
  const list = seenRecord()[userName || ""];
  return Array.isArray(list) ? list : [];
}

/**
 * Remember that this person saw these entries. Only uuids still in the
 * feed are kept, so the list never grows past the feed.
 * @param {string} userName
 * @param {string[]} uuids
 * @param {object[]} [items] the feed's items, to prune against
 */
export function markWhatsNewSeen(userName, uuids, items) {
  const before = seenWhatsNew(userName);
  let next = [...new Set([...before, ...(uuids || [])])];
  if (Array.isArray(items) && items.length) {
    const live = new Set(items.map((e) => e.uuid));
    next = next.filter((id) => live.has(id));
  }
  if (
    next.length === before.length &&
    next.every((id) => before.includes(id))
  ) {
    return;
  }
  const record = { ...seenRecord(), [userName || ""]: next };
  try {
    UserScaffoldInstance.writePreference(WHATS_NEW_PREFERENCE, record);
  } catch {
    // storage can be off; entries then just stay new
  }
  globalThis.dispatchEvent(
    new CustomEvent(WHATS_NEW_SEEN_EVENT, { detail: { userName } }),
  );
}

/**
 * Updates this person has not seen yet (tips are never "new")
 * @param {object[]} items
 * @param {string} userName
 */
export function unseenUpdates(items, userName) {
  const seen = new Set(seenWhatsNew(userName));
  return (items || []).filter((e) => e.kind === "update" && !seen.has(e.uuid));
}

/**
 * Today's tip: the same for everyone on a given day (FNV-1a of the UTC
 * date, as the announcements plugin picks it in both backends)
 * @param {object[]} items
 * @param {Date} [date]
 */
export function tipOfTheDay(items, date = new Date()) {
  const tips = (items || []).filter((e) => e.kind === "tip");
  if (!tips.length) {
    return null;
  }
  // the plugin hashes "<day>:<seed>"; the bell has no seed
  const key = `${date.toISOString().slice(0, 10)}:`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    // ASCII, so a char code is its UTF-8 byte
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return tips[h % tips.length];
}
