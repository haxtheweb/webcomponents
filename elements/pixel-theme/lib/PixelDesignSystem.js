/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Pixel as a DDD-capable design system. It extends "ddd": every DDD style, data
 * attribute and HAX authoring option stays as it is, and these tokens plus
 * the DDD map are layered after them, so content stays plain DDD content.
 */
import { DesignSystemManager } from "@haxtheweb/d-d-d/lib/DesignSystemManager.js";
import {
  PixelTokens,
  PixelFonts,
} from "@haxtheweb/pixel-theme/lib/PixelTokens.js";
import {
  PixelDDDMap,
  PixelColorNames,
} from "@haxtheweb/pixel-theme/lib/PixelDDDMap.js";

export const PIXEL_SYSTEM = "pixel";

/** register Pixel with the design system manager (once) */
export function registerPixelDesignSystem(manager = DesignSystemManager) {
  if (manager && !manager.systems[PIXEL_SYSTEM]) {
    manager.addDesignSystem({
      name: PIXEL_SYSTEM,
      extends: "ddd",
      styles: [PixelTokens, PixelDDDMap],
      fonts: PixelFonts,
      colorNames: PixelColorNames,
    });
  }
  return manager;
}

/** make Pixel the active design system */
export function activatePixelDesignSystem(manager = DesignSystemManager) {
  registerPixelDesignSystem(manager);
  if (manager && manager.active !== PIXEL_SYSTEM) {
    manager.active = PIXEL_SYSTEM;
  }
  return manager;
}
