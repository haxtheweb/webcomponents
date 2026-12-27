/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { BusinessBlock } from "./BusinessBlock.js";
import "@haxtheweb/person-testimonial/person-testimonial.js";

/**
 * `business-reviews`
 * What customers said, side by side, and a link to all of the reviews. The
 * link comes from the Business details block, which is usually in the footer.
 *
 * It writes no review data for search engines: Google shows no stars for a
 * business that marks up reviews of itself.
 *
 * @demo ../demo/index.html
 * @slot - person-testimonial, one for each review
 * @element business-reviews
 */
export class BusinessReviews extends BusinessBlock {
  static get tag() {
    return "business-reviews";
  }

  constructor() {
    super();
    this.heading = "";
  }

  static get properties() {
    return {
      ...super.properties,
      /** a heading above the reviews */
      heading: { type: String },
    };
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          margin: var(--ddd-spacing-10) 0;
        }
        .label {
          font-size: var(--ddd-font-size-m);
        }
        .quotes {
          display: grid;
          grid-template-columns: repeat(
            auto-fit,
            minmax(min(100%, 17rem), 1fr)
          );
          gap: var(--ddd-spacing-4);
        }
      `,
    ];
  }

  render() {
    return html`${this._label(this.heading)}
      <div class="quotes"><slot></slot></div>
      ${
        this.info && this.info.reviewLink
          ? html`<div class="links">${this._reviews(this.info)}</div>`
          : nothing
      }`;
  }

  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(BusinessReviews.tag, BusinessReviews);
