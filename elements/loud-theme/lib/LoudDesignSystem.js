/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Loud as a DDD-capable design system. It extends "ddd": every DDD style, data
 * attribute and HAX authoring option stays as it is, and these tokens plus
 * the DDD map are layered after them, so content stays plain DDD content.
 */
import { DesignSystemManager } from "@haxtheweb/d-d-d/lib/DesignSystemManager.js";
import { LoudTokens, LoudFonts } from "@haxtheweb/loud-theme/lib/LoudTokens.js";
import {
  LoudDDDMap,
  LoudColorNames,
} from "@haxtheweb/loud-theme/lib/LoudDDDMap.js";

export const LOUD_SYSTEM = "loud";

/** register Loud with the design system manager (once) */
export function registerLoudDesignSystem(manager = DesignSystemManager) {
  if (manager && !manager.systems[LOUD_SYSTEM]) {
    manager.addDesignSystem({
      name: LOUD_SYSTEM,
      extends: "ddd",
      styles: [LoudTokens, LoudDDDMap],
      fonts: LoudFonts,
      colorNames: LoudColorNames,
    });
  }
  return manager;
}

/** make Loud the active design system */
export function activateLoudDesignSystem(manager = DesignSystemManager) {
  registerLoudDesignSystem(manager);
  if (manager && manager.active !== LOUD_SYSTEM) {
    manager.active = LOUD_SYSTEM;
  }
  return manager;
}
