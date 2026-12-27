/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// What the business blocks and a storefront theme share: hours written the
// way people write them, whether the business is open now, and one shared
// place to read the details of the business-details block on the page.

const DAY = 1440;
// 0 is Sunday, as in Date.getDay()
const ENGLISH = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const GROUPS = {
  daily: [0, 1, 2, 3, 4, 5, 6],
  everyday: [0, 1, 2, 3, 4, 5, 6],
  weekdays: [1, 2, 3, 4, 5],
  weekends: [0, 6],
};

export const pageLanguage = () =>
  (globalThis.document && globalThis.document.documentElement.lang) ||
  undefined;

// a language tag Intl refuses must not break the page
const formatter = (lang, options) => {
  try {
    return new Intl.DateTimeFormat(lang || undefined, options);
  } catch {
    return new Intl.DateTimeFormat(undefined, options);
  }
};

// 2023-01-01 was a Sunday
const dayDate = (day) => new Date(Date.UTC(2023, 0, 1 + day, 12));

/** the day's name in a language */
export const dayName = (day, lang = pageLanguage()) =>
  formatter(lang, { weekday: "long", timeZone: "UTC" }).format(dayDate(day));

const plain = (word) => String(word).toLowerCase().replaceAll(".", "").trim();

// Sunday, Sun, Su, and the same in the page's language
const dayOf = (word, lang) => {
  const w = plain(word);
  if (w.length < 2) {
    return -1;
  }
  const en = ENGLISH.findIndex(
    (d) => w.startsWith(d) || (w.length === 2 && d.startsWith(w)),
  );
  if (en !== -1) {
    return en;
  }
  const short = formatter(lang, { weekday: "short", timeZone: "UTC" });
  for (let d = 0; d < 7; d++) {
    if (
      plain(dayName(d, lang)) === w ||
      plain(short.format(dayDate(d))) === w
    ) {
      return d;
    }
  }
  return -1;
};

const DASHES = ["–", "—", "‒", "−"];
const withPlainDashes = (text) =>
  DASHES.reduce((t, dash) => t.replaceAll(dash, "-"), text);

// "Mon-Thu", "Fri, Sat", "Daily" to day numbers; null when it isn't days
const parseDays = (text, lang) => {
  const joined = plain(text).replaceAll(" ", "");
  if (GROUPS[joined]) {
    return GROUPS[joined];
  }
  const days = [];
  for (const part of text.replaceAll("&", ",").split(",")) {
    if (part.trim() === "") {
      continue;
    }
    const ends = part.split("-").map((p) => dayOf(p, lang));
    if (ends.length > 2 || ends.includes(-1)) {
      return null;
    }
    const last = ends[ends.length - 1];
    for (let d = ends[0]; ; d = (d + 1) % 7) {
      days.push(d);
      if (d === last) {
        break;
      }
    }
  }
  return days.length > 0 ? days : null;
};

// "9", "9:30pm", "21:00", "noon" to minutes and whether am or pm was said
const parseTime = (text) => {
  let t = plain(text).replaceAll(" ", "");
  if (t === "noon") {
    return { minutes: 720, half: "said" };
  }
  if (t === "midnight") {
    return { minutes: 0, half: "said" };
  }
  let half = "";
  if (t.endsWith("am") || t.endsWith("pm")) {
    half = t.slice(-2);
    t = t.slice(0, -2);
  }
  const [h, m = "00", more] = t.split(":");
  if (more !== undefined || !/^\d{1,2}$/.test(h) || !/^\d{2}$/.test(m)) {
    return null;
  }
  let hour = Number(h);
  const minute = Number(m);
  if (minute > 59 || hour > 24 || (half && (hour > 12 || hour === 0))) {
    return null;
  }
  if (half) {
    hour = (hour % 12) + (half === "pm" ? 12 : 0);
  }
  return {
    minutes: (hour % 24) * 60 + minute,
    // 21:00 and 09:00 can only be a 24 hour clock
    half: half || (hour > 12 || h.startsWith("0") ? "said" : ""),
  };
};

// "11am-9pm", "11-9pm", "11:00-21:00" to [open, close] in minutes; a close
// at or before the open is after midnight
const parseRange = (text) => {
  const ends = text.split("-").map(parseTime);
  if (ends.length !== 2 || ends.includes(null)) {
    return null;
  }
  const [from, to] = ends;
  let open = from.minutes;
  let close = to.minutes;
  if (!from.half && to.half) {
    // "11-9pm" opens in the morning, "5-9pm" in the evening
    const evening = (open % 720) + 720;
    if (to.minutes >= 720 && evening < to.minutes) {
      open = evening;
    }
  } else if (!to.half && from.half && close <= open && close + 720 > open) {
    // "11am-9"
    close += 720;
  } else if (!from.half && !to.half && close <= open && close < 720) {
    // "9-5"
    close += 720;
  }
  if (close <= open) {
    close += DAY;
  }
  return [open, close];
};

/**
 * Hours as people write them: one entry per line or between semicolons,
 * days first, then the times. "Mon-Thu 11am-9pm; Fri, Sat 11am-11pm; Sun
 * closed". Two openings in a day are separated by a comma. A later entry
 * replaces an earlier one for the same day.
 * @param {string} text
 * @param {string} [lang] the page language, whose day names work too
 * @returns {{days: Array, unread: string[]}} days: per day (0 is Sunday) an
 *   array of [open, close] in minutes, empty when closed, null when the text
 *   says nothing about it; unread: entries that could not be read
 */
export const parseHours = (text, lang = pageLanguage()) => {
  const days = Array(7).fill(null);
  const unread = [];
  const entries = withPlainDashes(String(text || ""))
    .replaceAll("\n", ";")
    .split(";")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
  for (const entry of entries) {
    // where the times start: the first digit, or a word for a time
    const lower = entry.toLowerCase();
    const starts = ["noon", "midnight", "closed"]
      .map((word) => lower.indexOf(word))
      .concat(entry.search(/\d/))
      .filter((at) => at !== -1);
    const at = starts.length > 0 ? Math.min(...starts) : -1;
    let which = at === -1 ? null : entry.slice(0, at).trim();
    if (which && (which.endsWith(":") || which.endsWith(","))) {
      which = which.slice(0, -1);
    }
    const on = which === null ? null : which ? parseDays(which, lang) : [];
    const rest = at === -1 ? "" : lower.slice(at).trim();
    const ranges =
      rest === "closed"
        ? []
        : rest.replaceAll("&", ",").split(",").map(parseRange);
    if (!on || ranges.includes(null)) {
      unread.push(entry);
      continue;
    }
    // times with no days are for every day
    for (const d of on.length > 0 ? on : GROUPS.daily) {
      days[d] = ranges;
    }
  }
  return { days, unread };
};

/** the day and minute it is now in a time zone; the visitor's when not set */
export const nowIn = (timeZone, date = new Date()) => {
  const options = {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  };
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      ...options,
      timeZone: timeZone || undefined,
    }).formatToParts(date);
  } catch {
    parts = new Intl.DateTimeFormat("en-US", options).formatToParts(date);
  }
  const get = (type) => parts.find((p) => p.type === type).value;
  return {
    day: ENGLISH.indexOf(get("weekday").toLowerCase()),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
};

/**
 * Whether the business is open at a moment, and what changes next.
 * @param {Array} days from parseHours
 * @param {{day: number, minutes: number}} now from nowIn
 * @returns {{open: boolean, at: number, inDays: number, day: number}|null}
 *   at: the minute it closes (when open) or opens next; null when the hours
 *   say no opening at all
 */
export const openState = (days, now) => {
  const on = (day) => days[(day + 7) % 7] || [];
  // still open from last night
  const late = on(now.day - 1).find((r) => r[1] - DAY > now.minutes);
  const here =
    late || on(now.day).find((r) => r[0] <= now.minutes && now.minutes < r[1]);
  if (here) {
    return { open: true, at: here[1] % DAY, inDays: 0, day: now.day };
  }
  for (let inDays = 0; inDays <= 7; inDays++) {
    const next = on(now.day + inDays)
      .map((r) => r[0])
      .filter((opens) => inDays > 0 || opens > now.minutes)
      .sort((a, b) => a - b)[0];
    if (next !== undefined) {
      return { open: false, at: next, inDays, day: (now.day + inDays) % 7 };
    }
  }
  return null;
};

/** minutes as a time in the page's language: 9 PM, 9:30 PM, 21:00 */
export const formatMinutes = (minutes, lang = pageLanguage()) => {
  const options = { hour: "numeric", timeZone: "UTC" };
  const hour12 = formatter(lang, options).resolvedOptions().hour12;
  if (!hour12 || minutes % 60 !== 0) {
    options.minute = "2-digit";
  }
  return formatter(lang, options).format(
    new Date(Date.UTC(2023, 0, 1, 0, minutes)),
  );
};

/** the week, Monday first, with days that share hours in one row */
export const groupWeek = (days) => {
  const rows = [];
  [1, 2, 3, 4, 5, 6, 0].forEach((day) => {
    const key = JSON.stringify(days[day] || []);
    const last = rows[rows.length - 1];
    if (last && last.key === key) {
      last.days.push(day);
    } else {
      rows.push({ key, days: [day], ranges: days[day] || [] });
    }
  });
  return rows;
};

/** a phone number as a link: digits and a leading plus */
export const phoneHref = (phone) => {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
};

/** the address as one line */
export const addressLine = (info) =>
  [
    info.street,
    info.city,
    [info.region, info.postalCode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");

const mapQuery = (info) =>
  encodeURIComponent([info.name, addressLine(info)].filter(Boolean).join(", "));

/** directions to the address; opens the visitor's map app on a phone */
export const directionsHref = (info) =>
  addressLine(info)
    ? `https://www.google.com/maps/dir/?api=1&destination=${mapQuery(info)}`
    : "";

/** the address of a map to embed */
export const mapEmbedHref = (info) =>
  addressLine(info)
    ? `https://www.google.com/maps?q=${mapQuery(info)}&output=embed`
    : "";

const SCHEMA_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const clock = (minutes) => {
  const m = minutes % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** the details as schema.org data, which search engines show as facts */
export const structuredData = (info) => {
  const data = {
    "@context": "https://schema.org",
    "@type": info.kind || "LocalBusiness",
    name: info.name,
    telephone: info.phone,
    email: info.email,
  };
  if (addressLine(info)) {
    data.address = {
      "@type": "PostalAddress",
      streetAddress: info.street,
      addressLocality: info.city,
      addressRegion: info.region,
      postalCode: info.postalCode,
    };
  }
  const opening = [];
  parseHours(info.hours).days.forEach((ranges, day) =>
    (ranges || []).forEach(([open, close]) =>
      opening.push({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: SCHEMA_DAYS[day],
        opens: clock(open),
        closes: clock(close),
      }),
    ),
  );
  if (opening.length > 0) {
    data.openingHoursSpecification = opening;
  }
  return data;
};

const LD_ID = "business-details-structured-data";

class BusinessInfoState extends EventTarget {
  constructor() {
    super();
    this.entries = new Map();
  }
  /** the details other blocks and the theme show: the first on the page */
  get info() {
    const first = this.entries.values().next();
    return first.done ? null : first.value;
  }
  set(owner, info) {
    this.entries.set(owner, info);
    this.__changed();
  }
  remove(owner) {
    if (this.entries.delete(owner)) {
      this.__changed();
    }
  }
  __changed() {
    const doc = globalThis.document;
    let tag = doc.getElementById(LD_ID);
    const all = [...this.entries.values()].filter((info) => info.name);
    if (all.length === 0) {
      if (tag) {
        tag.remove();
      }
    } else {
      if (!tag) {
        tag = doc.createElement("script");
        tag.id = LD_ID;
        tag.type = "application/ld+json";
        doc.head.appendChild(tag);
      }
      const data = all.map(structuredData);
      tag.textContent = JSON.stringify(data.length === 1 ? data[0] : data);
    }
    this.dispatchEvent(new CustomEvent("change"));
  }
}
// one shared copy, even when this module is loaded from two paths
export const BusinessInfo = (globalThis.__businessInfo =
  globalThis.__businessInfo || new BusinessInfoState());
