/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { toJS } from "mobx";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";

/**
 * The business profile: one set of facts (name, phone, address, hours,
 * ordering and review links, menu file) that the storefront theme and the
 * business blocks all read. It lives in a `business-profile` block on the
 * site's "Business details" page (hidden from the menu), so an owner edits it
 * like any other block and it publishes as plain site content.
 */
export const DAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
// where the profile lives: the page a Kit marks with
// metadata.businessProfile, or (until a Kit marks one) the page with this slug.
// Interim home until regions can hold data (haxtheweb/issues#3408, item 5).
const PROFILE_SLUG = "business-details";
const ATTRS = {
  name: "name",
  cuisine: "cuisine",
  phone: "phone",
  email: "email",
  street: "street",
  locality: "locality",
  region: "region",
  postalCode: "postal-code",
  timeZone: "time-zone",
  reviewUrl: "review-url",
  reviewSite: "review-site",
  reviewScore: "review-score",
  reviewCount: "review-count",
  menuFile: "menu-file",
};
const parseList = (value) => {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    try {
      const list = JSON.parse(value);
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }
  return [];
};
export const profileFromElement = (el) => {
  const data = {};
  Object.keys(ATTRS).forEach((key) => {
    data[key] = el.getAttribute(ATTRS[key]) || "";
  });
  data.hours = parseList(el.getAttribute("hours"));
  data.orderLinks = parseList(el.getAttribute("order-links"));
  return data;
};
// telephone link: keep digits and a leading +
export const telHref = (phone) =>
  phone ? `tel:${String(phone).replace(/[^\d+]/g, "")}` : "";
export const addressLine = (p) =>
  [p.street, [p.locality, p.region].filter(Boolean).join(", "), p.postalCode]
    .filter(Boolean)
    .join(", ");
export const directionsHref = (p) =>
  addressLine(p)
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        [p.name, addressLine(p)].filter(Boolean).join(", "),
      )}`
    : "";
// only http(s) and tel/mailto links are drawn from profile data
export const safeHref = (url) =>
  /^(https?:|tel:|mailto:|\.\/|\/(?!\/)|files\/)/i.test(
    String(url || "").trim(),
  )
    ? String(url).trim()
    : "";

/** shared profile state: the theme and blocks subscribe to it */
class BusinessProfileState extends EventTarget {
  constructor() {
    super();
    this.data = null;
    this.__loading = null;
  }
  set(data) {
    this.data = data;
    this.writeStructuredData(data);
    this.dispatchEvent(new CustomEvent("change", { detail: data }));
  }
  /** loads the profile from the Business details page once */
  load() {
    if (this.data) {
      return Promise.resolve(this.data);
    }
    if (this.__loading) {
      return this.__loading;
    }
    this.__loading = new Promise((resolve) => {
      const tryLoad = () => {
        const manifest = toJS(store.manifest);
        if (!manifest || !manifest.items) {
          setTimeout(tryLoad, 200);
          return;
        }
        const item =
          manifest.items.find(
            (i) => i.metadata && i.metadata.businessProfile === true,
          ) || manifest.items.find((i) => i.slug === PROFILE_SLUG);
        if (!item || !item.location) {
          resolve(null);
          return;
        }
        fetch(item.location)
          .then((r) => (r.ok ? r.text() : ""))
          .then((text) => {
            const doc = new DOMParser().parseFromString(text, "text/html");
            const el = doc.querySelector("business-profile");
            if (el && !this.data) {
              this.set(profileFromElement(el));
            }
            resolve(this.data);
          })
          .catch(() => resolve(null));
      };
      tryLoad();
    });
    return this.__loading;
  }
  /** schema.org Restaurant data in the page head, so search engines read the facts */
  writeStructuredData(p) {
    if (!p || !globalThis.document) {
      return;
    }
    const days = {
      sunday: "Sunday",
      monday: "Monday",
      tuesday: "Tuesday",
      wednesday: "Wednesday",
      thursday: "Thursday",
      friday: "Friday",
      saturday: "Saturday",
    };
    const ld = {
      "@context": "https://schema.org",
      "@type": "Restaurant",
      name: p.name,
      servesCuisine: p.cuisine || undefined,
      telephone: p.phone || undefined,
      email: p.email || undefined,
      address: {
        "@type": "PostalAddress",
        streetAddress: p.street,
        addressLocality: p.locality,
        addressRegion: p.region,
        postalCode: p.postalCode,
      },
      openingHoursSpecification: p.hours
        .filter((h) => h.open && h.close && days[h.day])
        .map((h) => ({
          "@type": "OpeningHoursSpecification",
          dayOfWeek: days[h.day],
          opens: h.open,
          closes: h.close,
        })),
      hasMenu: p.menuFile || undefined,
    };
    if (p.reviewScore && p.reviewCount) {
      ld.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: p.reviewScore,
        reviewCount: p.reviewCount,
      };
    }
    let tag = globalThis.document.head.querySelector(
      "script#business-profile-ld",
    );
    if (!tag) {
      tag = globalThis.document.createElement("script");
      tag.id = "business-profile-ld";
      tag.type = "application/ld+json";
      globalThis.document.head.appendChild(tag);
    }
    tag.textContent = JSON.stringify(ld);
  }
}
// one shared copy, even when this module is loaded from two paths
export const BusinessProfileStore = globalThis.__businessProfileStore
  ? globalThis.__businessProfileStore
  : (globalThis.__businessProfileStore = new BusinessProfileState());

/** time helpers in the business's own time zone */
export const nowIn = (timeZone) => {
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone || undefined,
      weekday: "long",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
  } catch {
    parts = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());
  }
  const get = (t) => (parts.find((p) => p.type === t) || {}).value;
  return {
    day: DAYS.indexOf(String(get("weekday")).toLowerCase()),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
};
export const toMinutes = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const formatTime = (hhmm) => {
  const min = toMinutes(hhmm);
  if (min === null) {
    return "";
  }
  const d = new Date(2000, 0, 1, Math.floor(min / 60) % 24, min % 60);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};
/** open state right now, plus the next change */
export const openState = (profile) => {
  const hours = (profile && profile.hours) || [];
  const byDay = {};
  hours.forEach((h) => {
    if (DAYS.includes(h.day)) {
      byDay[h.day] = h;
    }
  });
  const now = nowIn(profile && profile.timeZone);
  const today = byDay[DAYS[now.day]];
  const open = today ? toMinutes(today.open) : null;
  let close = today ? toMinutes(today.close) : null;
  if (open !== null && close !== null && close <= open) {
    close += 24 * 60; // closes after midnight
  }
  if (
    open !== null &&
    close !== null &&
    now.minutes >= open &&
    now.minutes < close
  ) {
    return { open: true, until: today.close, today };
  }
  // when it opens next
  for (let i = 0; i < 7; i++) {
    const idx = (now.day + i) % 7;
    const h = byDay[DAYS[idx]];
    const o = h ? toMinutes(h.open) : null;
    if (o !== null && (i > 0 || o > now.minutes)) {
      return {
        open: false,
        nextDay: i === 0 ? "today" : i === 1 ? "tomorrow" : DAYS[idx],
        nextTime: h.open,
        today,
      };
    }
  }
  return { open: false, today };
};
