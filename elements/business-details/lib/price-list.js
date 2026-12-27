/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import "./price-list-item.js";

/**
 * `price-list`
 * Things and what they cost, set like a printed menu: a restaurant's menu, a
 * barber's cuts, a studio's classes. Holds price-list-item.
 *
 * @demo ../demo/index.html
 * @slot - price-list-item, one for each thing
 * @element price-list
 */
export class PriceList extends DDDSuper(LitElement) {
  static get tag() {
    return "price-list";
  }

  constructor() {
    super();
    this.heading = "";
    this.intro = "";
    this.columns = 1;
  }

  static get properties() {
    return {
      ...super.properties,
      /** the name of this part of the list: Pizza, Drinks */
      heading: { type: String },
      /** a line under the heading: "All pizzas are 14 inches" */
      intro: { type: String },
      /** 1 or 2 columns; narrow screens always have 1 */
      columns: { type: Number, reflect: true },
    };
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          container-type: inline-size;
          margin: var(--ddd-spacing-10) 0;
          color: inherit;
        }
        :host([hidden]) {
          display: none;
        }
        h2 {
          margin: 0 0 var(--ddd-spacing-2);
          color: inherit;
          font-size: var(--ddd-font-size-m);
          font-weight: var(
            --business-heading-font-weight,
            var(--ddd-font-weight-bold)
          );
          line-height: var(--ddd-lh-120);
          text-wrap: balance;
        }
        .intro {
          margin: 0 0 var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
        }
        .items {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: var(--ddd-spacing-5) var(--ddd-spacing-12);
          align-items: start;
        }
        @container (min-width: 720px) {
          :host([columns="2"]) .items {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        /* a sheet of paper is wide enough for the two columns */
        @media print {
          :host {
            margin: var(--ddd-spacing-4) 0;
          }
          h2 {
            font-size: var(--ddd-font-size-s);
            break-after: avoid;
          }
          .intro {
            margin: 0 0 var(--ddd-spacing-2);
            line-height: var(--ddd-lh-120);
          }
          .items {
            gap: var(--ddd-spacing-2) var(--ddd-spacing-8);
          }
          :host([columns="2"]) .items {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `,
    ];
  }

  render() {
    return html`
      ${this.heading ? html`<h2>${this.heading}</h2>` : nothing}
      ${this.intro ? html`<p class="intro">${this.intro}</p>` : nothing}
      <div class="items" role="list"><slot></slot></div>
    `;
  }

  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(PriceList.tag, PriceList);
