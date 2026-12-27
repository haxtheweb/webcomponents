/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

/**
 * `price-list-item`
 * One thing and what it costs, with dots leading from its name to its price.
 *
 * @demo ../demo/index.html
 * @slot - what it is, in a sentence
 * @element price-list-item
 */
export class PriceListItem extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "price-list-item";
  }

  constructor() {
    super();
    this.name = "";
    this.price = "";
    this.note = "";
    this.soldOut = false;
    this.t = this.t || {};
    this.t = { ...this.t, soldOut: "Sold out" };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/price-list-item.en.json", import.meta.url).href +
        "/../",
    });
  }

  // an item of the list price-list draws, and only there: a list item with no
  // list is an error to a screen reader. Left out when the page is saved
  connectedCallback() {
    super.connectedCallback();
    if (this.closest("price-list")) {
      this.setAttribute("role", "listitem");
    } else if (this.getAttribute("role") === "listitem") {
      this.removeAttribute("role");
    }
  }

  static get properties() {
    return {
      ...super.properties,
      name: { type: String },
      /** as it should read: "$14", "from $30", "$4 / $6" */
      price: { type: String },
      /** short words after the name: "vegetarian", "spicy" */
      note: { type: String },
      /** keeps its place on the list, crossed out */
      soldOut: { type: Boolean, reflect: true, attribute: "sold-out" },
    };
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          min-width: 0;
          color: inherit;
        }
        :host([hidden]) {
          display: none;
        }
        .line {
          display: flex;
          align-items: baseline;
          gap: var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-bold);
          line-height: var(--ddd-lh-120);
        }
        .name {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        .leader {
          flex: 1 1 var(--ddd-spacing-4);
          min-width: var(--ddd-spacing-4);
          border-bottom: var(--ddd-border-size-sm) dotted currentColor;
          opacity: 0.5;
        }
        .price {
          flex: none;
          max-width: 50%;
          font-variant-numeric: tabular-nums;
        }
        :host([sold-out]) .name,
        :host([sold-out]) .price {
          font-weight: var(--ddd-font-weight-regular);
          text-decoration: line-through;
        }
        .note {
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-regular);
          font-style: italic;
        }
        .about {
          max-width: 60ch;
          margin-top: var(--ddd-spacing-1);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
        }
        /* over the page's own paragraph styles, which would win */
        .about ::slotted(p) {
          margin: 0 !important;
          padding: 0 !important;
          font-size: inherit !important;
          line-height: inherit !important;
        }
        @media print {
          :host {
            break-inside: avoid;
          }
          .line {
            font-size: var(--ddd-font-size-4xs);
          }
          .about {
            margin-top: 0;
            font-size: var(--ddd-font-size-5xs, 12px);
            line-height: var(--ddd-lh-120);
          }
        }
      `,
    ];
  }

  render() {
    const notes = [this.soldOut ? this.t.soldOut : "", this.note]
      .filter(Boolean)
      .join(", ");
    return html`
      <div class="line">
        <span class="name">${this.name}</span>
        ${notes ? html`<span class="note">${notes}</span>` : nothing}
        <span class="leader" aria-hidden="true"></span>
        <span class="price">${this.price}</span>
      </div>
      <div class="about"><slot></slot></div>
    `;
  }

  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(PriceListItem.tag, PriceListItem);
