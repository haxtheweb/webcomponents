/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Sketchbook as a DDD-capable design system. It extends "ddd": every DDD style, data
 * attribute and HAX authoring option stays as it is, and these tokens plus
 * the DDD map are layered after them, so content stays plain DDD content.
 */
import { DesignSystemManager } from "@haxtheweb/d-d-d/lib/DesignSystemManager.js";
import {
  SketchbookTokens,
  SketchbookFonts,
} from "@haxtheweb/sketchbook-theme/lib/SketchbookTokens.js";
import {
  SketchbookDDDMap,
  SketchbookColorNames,
} from "@haxtheweb/sketchbook-theme/lib/SketchbookDDDMap.js";

export const SKETCHBOOK_SYSTEM = "sketchbook";

/** register Sketchbook with the design system manager (once) */
export function registerSketchbookDesignSystem(manager = DesignSystemManager) {
  if (manager && !manager.systems[SKETCHBOOK_SYSTEM]) {
    manager.addDesignSystem({
      name: SKETCHBOOK_SYSTEM,
      extends: "ddd",
      styles: [SketchbookTokens, SketchbookDDDMap],
      fonts: SketchbookFonts,
      colorNames: SketchbookColorNames,
    });
  }
  return manager;
}

/** make Sketchbook the active design system */
export function activateSketchbookDesignSystem(manager = DesignSystemManager) {
  registerSketchbookDesignSystem(manager);
  if (manager && manager.active !== SKETCHBOOK_SYSTEM) {
    manager.active = SKETCHBOOK_SYSTEM;
  }
  return manager;
}
