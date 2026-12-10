/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * @haxcms-theme-category Website
 * @haxcms-theme-description A system theme that shows page content with no site chrome, for embedding pages elsewhere.
 * @haxcms-theme-internal true
 */
import { html, css } from "lit";
import { CleanTwo } from "@haxtheweb/clean-two/clean-two.js";

// a blank theme that extends the conventions of CleanTwo bootstrap but can output a very clean
class HAXCMSBlankTheme extends CleanTwo {
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
    };
  }
  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <main>
        <article id="contentcontainer">
          <site-active-title></site-active-title>
          <section id="slot">
            <slot></slot>
          </section>
        </article>
      </main>
    `;
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // in-case coming from a theme that undoes this
    globalThis.document.body.style.overflow = "auto";
  }
  /**
   * life cycle, element is removed from the DOM
   */
  disconnectedCallback() {
    // remove overflow
    globalThis.document.body.style.removeProperty("overflow");
    super.disconnectedCallback();
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host([edit-mode]) {
          opacity: 1;
        }
        :host([hidden]) {
          display: none;
        }
        [hidden] {
          display: none !important;
        }
        /**
        * Hide the slotted content during edit mode. This must be here to work.
        */
        :host([edit-mode]) #slot {
          display: none;
        }
        #slot {
          min-height: 50vh;
        }
        :host {
          display: block;
          margin: 0px;
        }
      `,
    ];
  }
  static get tag() {
    return "haxcms-blank-theme";
  }
}
globalThis.customElements.define(HAXCMSBlankTheme.tag, HAXCMSBlankTheme);
export { HAXCMSBlankTheme };
