/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * The era the Future Traveler is in, kept once for every HAX surface.
 *
 * Each page keeps the era as the `hax.travelerEra` setting (user-preferences,
 * in the user-scaffold profile), as the goggles, the HAXcms store, app-hax and
 * the cheat codes do, and hears about a change through
 * `hax-future-traveler-era-changed`. This module adds what one page cannot do
 * alone:
 *
 * - The sites under hax.cloud share the era. Browser storage belongs to one
 *   origin, so the era also rides in a first-party cookie set for
 *   `.hax.cloud`. It holds only the era's id (a functional preference, nothing
 *   personal) and is read back on load: a page whose stored era differs takes
 *   the shared one and announces it, so the site it was changed on and the
 *   site visited next agree. Other domains (haxtheweb.org, a school's own
 *   HAXcms) keep their era to themselves.
 * - The browser tab shows him: the favicon becomes his drawing in the era he
 *   is in, and goes back to the site's own icon when he returns to today.
 *
 * Import it once from anything that shows or changes the Future Traveler;
 * importing it again does nothing more.
 */
import {
  readPreference,
  writePreference,
  onPreferenceChanged,
} from "@haxtheweb/utils/lib/user-preferences.js";

/** the setting the era is kept in (@haxtheweb/utils/lib/user-preferences.js) */
export const HAX_TRAVELER_ERA_KEY = "hax.travelerEra";
export const HAX_TRAVELER_ERA_EVENT = "hax-future-traveler-era-changed";
const COOKIE = "hax-future-traveler-era";
const SHARED_DOMAIN = "hax.cloud";
// an era id is short lowercase letters, digits and dashes; anything else read
// back from storage or a cookie is treated as today
const ERA_ID = /^[a-z0-9-]{1,32}$/;

const clean = (era) =>
  typeof era === "string" && ERA_ID.test(era) ? era : "now";

/** the domain the era is shared across, or "" where it is not shared */
export function sharedEraDomain(
  host = globalThis.location && globalThis.location.hostname,
) {
  return host === SHARED_DOMAIN || (host && host.endsWith(`.${SHARED_DOMAIN}`))
    ? SHARED_DOMAIN
    : "";
}

/** the era stored on this page's origin */
export function storedEra() {
  return clean(readPreference(HAX_TRAVELER_ERA_KEY, "now"));
}

function sharedCookieEra() {
  if (!sharedEraDomain() || !globalThis.document) return null;
  const pair = (globalThis.document.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`));
  return pair ? clean(decodeURIComponent(pair.slice(COOKIE.length + 1))) : null;
}

function writeSharedCookie(era) {
  const domain = sharedEraDomain();
  if (!domain || !globalThis.document) return;
  const secure = globalThis.location.protocol === "https:" ? "; Secure" : "";
  // today is written too, so a return to today reaches every hax.cloud site
  globalThis.document.cookie = `${COOKIE}=${encodeURIComponent(era)}; Domain=.${domain}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

// storage can be off (private windows, sandboxed frames): the page still changes
function writeLocal(era) {
  writePreference(HAX_TRAVELER_ERA_KEY, era === "now" ? undefined : era);
}

/**
 * Send the Future Traveler to `era`: stored for this site (and for every
 * hax.cloud site), then announced so the page's sounds, palette and goggles
 * follow. `source` says who asked, for listeners that care.
 */
export function setTravelerEra(era, source = "") {
  const next = clean(era);
  writeLocal(next);
  writeSharedCookie(next);
  globalThis.dispatchEvent(
    new CustomEvent(HAX_TRAVELER_ERA_EVENT, {
      detail: { era: next, source },
    }),
  );
  return next;
}

// ---- the favicon follows him -------------------------------------------

let siteIcon;
let iconRun = 0;
function iconLink() {
  const doc = globalThis.document;
  if (!doc || !doc.head) return null;
  let link = doc.head.querySelector('link[rel~="icon"]');
  if (!link) {
    link = doc.createElement("link");
    link.rel = "icon";
    doc.head.appendChild(link);
  }
  if (siteIcon === undefined) {
    siteIcon = {
      href: link.getAttribute("href"),
      type: link.getAttribute("type"),
    };
  }
  return link;
}

/** draw him in `era` as the tab's icon; today brings the site's icon back */
export async function showEraFavicon(era = storedEra()) {
  const run = ++iconRun;
  const link = iconLink();
  if (!link) return;
  if (era === "now") {
    // the site's own icon, or none when it had none
    ["href", "type"].forEach((name) => {
      if (siteIcon && siteIcon[name]) {
        link.setAttribute(name, siteIcon[name]);
      } else {
        link.removeAttribute(name);
      }
    });
    return;
  }
  try {
    const [{ render }, eras] = await Promise.all([
      import("lit"),
      import("./hax-future-traveler.js"),
    ]);
    if (run !== iconRun) return;
    const box = globalThis.document.createElement("div");
    render(eras.futureTraveler(era), box);
    const drawing = box.querySelector("svg");
    if (!drawing) return;
    drawing.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    // Lit's markers are comments; the tab's icon needs none of them
    const walker = globalThis.document.createTreeWalker(drawing, 128);
    const notes = [];
    while (walker.nextNode()) notes.push(walker.currentNode);
    notes.forEach((note) => note.remove());
    const markup = new XMLSerializer().serializeToString(drawing);
    link.setAttribute(
      "href",
      `data:image/svg+xml,${encodeURIComponent(markup)}`,
    );
    link.setAttribute("type", "image/svg+xml");
  } catch {
    // no drawing, no change: the site's icon stays
  }
}

// ---- the era's colors, for small nods -----------------------------------

/**
 * Two page-wide custom properties carry the era's colors for whatever wants a
 * small nod to it (the network bar's install button, the buttons around a
 * HAXcms in the browser): `--hax-traveler-era-accent` and
 * `--hax-traveler-era-glow`. Today removes them, so each use falls back to
 * its own color.
 */
let colorRun = 0;
export async function showEraColors(era = storedEra()) {
  const run = ++colorRun;
  const root = globalThis.document && globalThis.document.documentElement;
  if (!root) return;
  if (era === "now") {
    root.style.removeProperty("--hax-traveler-era-accent");
    root.style.removeProperty("--hax-traveler-era-glow");
    return;
  }
  try {
    const { HAX_TRAVELER_REGISTRY } =
      await import("./hax-future-traveler-registry.js");
    const record = HAX_TRAVELER_REGISTRY[era];
    if (run !== colorRun || !record || !record.palette) return;
    root.style.setProperty("--hax-traveler-era-accent", record.palette.accent);
    root.style.setProperty("--hax-traveler-era-glow", record.palette.glow);
  } catch {
    // no registry, no nod
  }
}

// ---- wired once per page ----------------------------------------------

if (!globalThis.__haxTravelerEraWired && globalThis.addEventListener) {
  globalThis.__haxTravelerEraWired = true;
  // any surface that changes the era (goggles, the mark, cheat codes, the
  // network bar) is followed by the shared cookie and the tab icon
  globalThis.addEventListener(HAX_TRAVELER_ERA_EVENT, (e) => {
    const era = clean(e.detail && e.detail.era);
    if (sharedCookieEra() !== era) writeSharedCookie(era);
    showEraFavicon(era);
    showEraColors(era);
  });
  // another tab or frame on this site changed it (the HAXcms editor framed in
  // browser.hax.cloud, say): announced here too, as "storage", so this page's
  // bar, palette and tab icon follow without playing the trip a second time
  onPreferenceChanged(HAX_TRAVELER_ERA_KEY, (value, detail) => {
    if (detail && detail.source === "storage") {
      globalThis.dispatchEvent(
        new CustomEvent(HAX_TRAVELER_ERA_EVENT, {
          detail: { era: clean(value), source: "storage" },
        }),
      );
    }
  });
  // arriving from another hax.cloud site in another era: take it on here
  const shared = sharedCookieEra();
  const local = storedEra();
  const arrived = shared !== null && shared !== local;
  const start = () => {
    if (arrived) {
      setTravelerEra(shared, "shared");
    } else if (local !== "now") {
      showEraFavicon(local);
      showEraColors(local);
    }
  };
  // after the page's own elements are listening for the event
  if (globalThis.document && globalThis.document.readyState === "loading") {
    globalThis.document.addEventListener("DOMContentLoaded", start, {
      once: true,
    });
  } else {
    globalThis.setTimeout(start, 0);
  }
}
