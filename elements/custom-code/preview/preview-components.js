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
import("@haxtheweb/accent-card/accent-card.js");
import("@haxtheweb/grid-plate/grid-plate.js");
import("@haxtheweb/a11y-collapse/a11y-collapse.js");
import("@haxtheweb/a11y-tabs/a11y-tabs.js");
import("@haxtheweb/a11y-details/a11y-details.js");
import("@haxtheweb/bullet-check-list/bullet-check-list.js");
import("@haxtheweb/course-design/lib/block-quote.js");
import("@haxtheweb/course-design/lib/activity-box.js");
import("@haxtheweb/simple-cta/simple-cta.js");
import("@haxtheweb/flash-card/flash-card.js");
import("@haxtheweb/vocab-term/vocab-term.js");
import("@haxtheweb/multiple-choice/multiple-choice.js");
import("@haxtheweb/editable-table/editable-table.js");
import("@haxtheweb/a11y-figure/a11y-figure.js");
