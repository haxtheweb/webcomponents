/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { BusinessBlock } from "./lib/BusinessBlock.js";
import { BusinessInfo, addressLine } from "./lib/business-info.js";

const FIELDS = [
  "name",
  "kind",
  "phone",
  "email",
  "street",
  "city",
  "region",
  "postalCode",
  "hours",
  "timeZone",
  "orderLink",
  "orderLabel",
  "reviewLink",
  "reviewSite",
];

/**
 * `business-details`
 * What people come to a small business site for: when it is open, where it
 * is and how to reach it. Put one in the site's footer and it is on every
 * page; business-hours, business-location and a storefront theme then show
 * the same details, so a change is made in one place. Also written to the
 * page as schema.org data for search engines.
 *
 * @demo demo/index.html
 * @element business-details
 */
export class BusinessDetails extends BusinessBlock {
  static get tag() {
    return "business-details";
  }

  constructor() {
    super();
    FIELDS.forEach((field) => {
      this[field] = "";
    });
    this.kind = "LocalBusiness";
    this.orderLabel = "Order online";
  }

  static get properties() {
    return {
      ...super.properties,
      /** the name on the sign */
      name: { type: String },
      /** what it is, as a schema.org type: Restaurant, Bakery, Store */
      kind: { type: String },
      phone: { type: String },
      email: { type: String },
      street: { type: String },
      city: { type: String },
      /** state or province */
      region: { type: String },
      postalCode: { type: String, attribute: "postal-code" },
      /** days then times, one entry between semicolons: "Mon-Fri 9am-5pm; Sat 10am-2pm" */
      hours: { type: String },
      /** where the hours are kept, such as America/New_York; the visitor's when empty */
      timeZone: { type: String, attribute: "time-zone" },
      /** where people order or book */
      orderLink: { type: String, attribute: "order-link" },
      orderLabel: { type: String, attribute: "order-label" },
      /** where people read and leave reviews */
      reviewLink: { type: String, attribute: "review-link" },
      /** what that site is called: Google, Yelp */
      reviewSite: { type: String, attribute: "review-site" },
    };
  }

  // the one the others follow
  get follows() {
    return false;
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    if (!this.info || FIELDS.some((field) => changedProperties.has(field))) {
      this.info = Object.fromEntries(
        FIELDS.map((field) => [field, this[field] || ""]),
      );
    }
  }

  updated(changedProperties) {
    super.updated(changedProperties);
    if (changedProperties.has("info") && this.isConnected) {
      BusinessInfo.set(this, this.info);
    }
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.hasUpdated) {
      BusinessInfo.set(this, this.info);
    }
  }

  disconnectedCallback() {
    BusinessInfo.remove(this);
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      super.styles,
      css`
        .parts {
          display: grid;
          grid-template-columns: repeat(
            auto-fit,
            minmax(min(100%, 14rem), 1fr)
          );
          gap: var(--ddd-spacing-8);
        }
        @media print {
          .parts {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: var(--ddd-spacing-5);
          }
        }
        .name {
          margin: 0;
          font-weight: var(--ddd-font-weight-bold);
        }
      `,
    ];
  }

  render() {
    const info = this.info;
    const reach =
      info.phone || info.email || info.orderLink || info.reviewLink
        ? html`<section>
            ${this._label(this.t.contact)}${this._contact(info)}
          </section>`
        : nothing;
    return html`<div class="parts">
      ${
        info.hours
          ? html`<section>
              ${this._label(this.t.hours)}${this._hours(info)}
            </section>`
          : nothing
      }
      ${
        info.name || addressLine(info)
          ? html`<section>
              ${this._label(this.t.visit)}
              ${info.name ? html`<p class="name">${info.name}</p>` : nothing}
              ${this._address(info)}
            </section>`
          : nothing
      }
      ${reach}
    </div>`;
  }

  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}
globalThis.customElements.define(BusinessDetails.tag, BusinessDetails);
