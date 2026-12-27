/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, nothing } from "lit";
import { BusinessBlock } from "./BusinessBlock.js";

/**
 * `business-hours`
 * Whether the business is open now, and its week. The hours come from the
 * Business details block, which is usually in the footer.
 *
 * @demo ../demo/index.html
 * @element business-hours
 */
export class BusinessHours extends BusinessBlock {
  static get tag() {
    return "business-hours";
  }

  constructor() {
    super();
    this.heading = "";
    this.nowOnly = false;
  }

  static get properties() {
    return {
      ...super.properties,
      /** a heading above the hours */
      heading: { type: String },
      /** only whether it is open now, not the week */
      nowOnly: { type: Boolean, reflect: true, attribute: "now-only" },
    };
  }

  render() {
    return html`${this._label(this.heading)}
    ${
      this.info
        ? this._hours(this.info, { week: !this.nowOnly })
        : this.now
          ? html`<p class="hint">${this.t.nothingYet}</p>`
          : nothing
    }`;
  }

  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(BusinessHours.tag, BusinessHours);
