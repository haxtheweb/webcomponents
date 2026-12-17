/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * What the lost page (the router's 404) and its goggles lens share: the
 * address that was asked for, the page the visitor came from, the link they
 * pointed at with the lens, the page offered instead and their own notes.
 * Plain module state; the view and the lens panel re-render on change.
 */
export const LostState = {
  missed: "",
  from: null,
  pointed: null,
  offered: [],
  notes: "",
  _subs: new Set(),
  set(change) {
    Object.assign(this, change);
    this._subs.forEach((fn) => fn(this));
  },
  watch(fn) {
    this._subs.add(fn);
    return () => this._subs.delete(fn);
  },
};

const words = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** edit distance between two short strings */
export function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

const similar = (a, b) =>
  a && b ? 1 - editDistance(a, b) / Math.max(a.length, b.length) : 0;

/** share of the asked-for words that have a close word in the candidate */
function overlap(asked, candidate) {
  const q = asked.split(" ").filter((w) => w.length > 1);
  const c = candidate.split(" ");
  if (!q.length) return 0;
  return (
    q.filter((w) => c.some((x) => similar(w, x) >= 0.75)).length / q.length
  );
}

/** a missed address longer than this is not worth comparing */
const MAX_ADDRESS = 200;

/**
 * The site's pages closest to a missed address, best first. Each is
 * { item, parent, score }; only published pages that show in the menu.
 * @param {String} missed the address that was not found (no leading slash)
 * @param {Array} items site.json items
 * @param {Number} count how many to return
 * @returns {Array}
 */
export function closestPages(missed, items, count = 3) {
  const list = (items || []).filter(
    (i) =>
      i &&
      i.slug &&
      (!i.metadata ||
        (i.metadata.published !== false && !i.metadata.hideInMenu)),
  );
  const asked = String(missed || "").slice(0, MAX_ADDRESS);
  const full = words(asked);
  const last = words(asked.split("/").filter(Boolean).pop());
  const scored = list.map((item) => {
    const slug = words(item.slug);
    const slugLast = words(String(item.slug).split("/").pop());
    const title = words(item.title);
    const score =
      Math.max(
        similar(full, slug),
        similar(last, slugLast),
        similar(last, title),
        similar(full, title),
      ) +
      0.35 * Math.max(overlap(last, title + " " + slug), overlap(full, slug));
    const parent = item.parent
      ? list.find((p) => p.id === item.parent) || null
      : null;
    return { item, parent, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count);
}

/**
 * below this a page is not close enough to offer as "Did you mean": a typo
 * or a cut-short address is; two addresses that only share a word ("page")
 * are not (haxtheweb/issues#3542 I8)
 */
export const CLOSE_ENOUGH = 0.5;
