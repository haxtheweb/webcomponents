/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The marketing theme following the Future Traveler through time. Two
 * opt-in theme variables (manifest metadata.theme.variables) use it:
 *
 * - `eraPalette: true`: the site's palette becomes the era's colors while he
 *   is away from today, and the site's own palette comes back when he returns.
 * - `eraLogo: true`: the logo is his drawing in the era he is in, and a click
 *   sends him on to the next era in time order.
 *
 * The era itself is the one every HAX surface shares (hax-traveler-era.js).
 */
import { HAX_TRAVELER_REGISTRY } from "@haxtheweb/hax-network-bar/lib/hax-future-traveler-registry.js";

/** era ids in time order, today and the future included */
export const ERA_ORDER = Object.keys(HAX_TRAVELER_REGISTRY);

/** the era after `era` in time order, back to the first after the last */
export function nextEra(era) {
  const at = ERA_ORDER.indexOf(era);
  return ERA_ORDER[(at + 1) % ERA_ORDER.length];
}

/** the era's name as people read it */
export function eraLabel(era) {
  const record = HAX_TRAVELER_REGISTRY[era];
  return record && record.label ? record.label : era;
}

/**
 * The palette slots the theme draws with, filled from the era's four colors:
 * its accent is the brand band, its glow the highlight, its ink the deep
 * shade and its background the light one. Null for today or an unknown era,
 * so the site's own palette shows.
 */
export function eraPaletteSlots(era) {
  const record = era && era !== "now" ? HAX_TRAVELER_REGISTRY[era] : null;
  const p = record && record.palette;
  if (!p) {
    return null;
  }
  return {
    "--ddd-palette-color-1": p.accent,
    "--ddd-palette-color-2": p.ink,
    "--ddd-palette-color-3": p.accent,
    "--ddd-palette-color-4": p.glow,
    "--ddd-palette-color-5": p.glow,
    "--ddd-palette-color-6": p.ink,
    "--ddd-palette-color-7": p.bg,
  };
}

const SLOTS = [1, 2, 3, 4, 5, 6, 7].map((n) => `--ddd-palette-color-${n}`);
// per host: the values the era wrote, and what was there before it (a theme
// that extends this one may set its own palette slots on the host)
const WROTE = new WeakMap();
const BEFORE = new WeakMap();

/**
 * Put the era's palette on `host` (and so on everything inside it), or put
 * back what was there before for today. A value someone else sets on the
 * host while an era shows is kept, and is what today brings back.
 * Returns whether an era palette is now showing.
 */
export function paintEra(host, era) {
  const slots = eraPaletteSlots(era);
  const wrote = WROTE.get(host) || {};
  const before = BEFORE.get(host) || {};
  SLOTS.forEach((name) => {
    const now = host.style.getPropertyValue(name).trim();
    if (now !== wrote[name]) {
      before[name] = now;
    }
    if (slots) {
      host.style.setProperty(name, slots[name]);
      wrote[name] = slots[name];
    } else {
      if (before[name]) {
        host.style.setProperty(name, before[name]);
      } else {
        host.style.removeProperty(name);
      }
      delete wrote[name];
    }
  });
  WROTE.set(host, wrote);
  BEFORE.set(host, before);
  return !!slots;
}
