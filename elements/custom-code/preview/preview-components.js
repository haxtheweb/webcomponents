/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Runs only in the opaque preview. Keep DDD styles while using system fonts;
// the preview's CSP intentionally disallows external font/network requests.
import { DesignSystemManager } from "@haxtheweb/d-d-d/lib/DesignSystemManager.js";
import { DDDAllStyles } from "@haxtheweb/d-d-d/lib/DDDStyles.js";
DesignSystemManager.addDesignSystem({
  name: "ddd",
  styles: DDDAllStyles,
  fonts: [],
});
DesignSystemManager.active = "ddd";
import("@haxtheweb/d-d-d/lib/ddd-card.js");
