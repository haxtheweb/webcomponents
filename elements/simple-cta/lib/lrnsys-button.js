/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { SimpleCta } from "../simple-cta.js";

/**
 * `lrnsys-button`
 * `Retired tag kept rendering as a simple-cta`
 *
 * lrnsys-button was removed from the monorepo, but content made with it
 * (ELMS:LN imports, older HAX sites) still carries the tag. This maps its
 * attributes onto simple-cta so that content keeps working. Author new
 * buttons with simple-cta.
 * - href becomes link (an explicit link attribute wins)
 * - icon shows only when one is set, as lrnsys-button did
 * - alt becomes the host title, which simple-cta uses as a fallback name
 * - hover-class, button-class, color, text-color and the other styling
 *   attributes are ignored; DDD styles the button
 * @element lrnsys-button
 */
class LrnsysButton extends SimpleCta {
  static get tag() {
    return "lrnsys-button";
  }

  static get properties() {
    return {
      ...super.properties,
      href: { type: String },
      alt: { type: String },
    };
  }

  constructor() {
    super();
    this.href = null;
    this.alt = null;
    // lrnsys-button drew no icon unless one was set
    this.icon = "";
    this.hideIcon = true;
  }

  willUpdate(changedProperties) {
    if (changedProperties.has("href") && !this.hasAttribute("link")) {
      this.link = this.href;
    }
    if (changedProperties.has("icon")) {
      this.hideIcon = !this.icon;
    }
    if (
      changedProperties.has("alt") &&
      this.alt &&
      !this.hasAttribute("title")
    ) {
      this.setAttribute("title", this.alt);
    }
    super.willUpdate(changedProperties);
  }
}

globalThis.customElements.define(LrnsysButton.tag, LrnsysButton);
export { LrnsysButton };
