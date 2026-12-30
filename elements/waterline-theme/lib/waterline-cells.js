/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { WaterlineColors } from "./waterline-colors.js";
import "./waterline-cell.js";

/**
 * `waterline-cells`
 * Links in a honeycomb, in rows of two and three. Add as many
 * waterline-cell elements as there are links.
 *
 * @slot - waterline-cell elements
 * @slot over - a decoration drawn over the honeycomb
 * @element waterline-cells
 */
class WaterlineCells extends DDD {
  static get tag() {
    return "waterline-cells";
  }
  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
  static get styles() {
    return [
      super.styles,
      WaterlineColors,
      css`
        :host {
          display: block;
          margin-top: clamp(40px, 6vw, 88px);
          overflow-x: clip;
        }
        :host([hidden]) {
          display: none;
        }
        .wrap {
          position: relative;
        }
        .comb {
          display: grid;
          grid-template-columns: repeat(6, minmax(0, 1fr));
          gap: var(--ddd-spacing-3);
          max-width: 1040px;
          margin: 0 auto;
          padding: 0 0 7%;
        }
        .comb ::slotted(waterline-cell) {
          grid-column: span 2;
          margin: 0 5px -24%;
        }
        .comb ::slotted(waterline-cell:nth-child(5n + 1)) {
          grid-column: 2 / span 2;
        }
        @media (max-width: 700px) {
          .comb {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
          .comb ::slotted(waterline-cell),
          .comb ::slotted(waterline-cell:nth-child(5n + 1)) {
            grid-column: span 2;
            margin-inline: 3px;
          }
          .comb ::slotted(waterline-cell:nth-child(3n + 1)) {
            grid-column: 2 / span 2;
          }
        }
      `,
    ];
  }
  render() {
    return html`<div class="wrap">
      <div class="comb"><slot></slot></div>
      <slot name="over"></slot>
    </div>`;
  }
}
globalThis.customElements.define(WaterlineCells.tag, WaterlineCells);
export { WaterlineCells };
