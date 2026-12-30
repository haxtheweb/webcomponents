/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { WaterlineColors } from "./waterline-colors.js";

/**
 * `waterline-cell`
 * One link in a honeycomb: a title and a short line.
 *
 * @slot - the short line, left out on narrow screens
 * @element waterline-cell
 */
class WaterlineCell extends DDD {
  static get tag() {
    return "waterline-cell";
  }
  static get properties() {
    return {
      ...super.properties,
      heading: { type: String },
      link: { type: String },
    };
  }
  constructor() {
    super();
    this.heading = "";
    this.link = "";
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
          aspect-ratio: 1 / 1.155;
          clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
        }
        :host([hidden]) {
          display: none;
        }
        a.cell {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: var(--ddd-spacing-3);
          box-sizing: border-box;
          width: 100%;
          height: 100%;
          padding: 0 11%;
          background-color: var(--waterline-bright);
          color: var(--waterline-deep);
          text-align: center;
          text-decoration: none;
          transition: background-color 200ms;
        }
        a.cell:hover,
        a.cell:focus-visible {
          background-color: var(--ddd-theme-default-white);
          outline: none;
        }
        a.cell:focus-visible strong {
          text-decoration: underline;
          text-decoration-thickness: 4px;
          text-underline-offset: 6px;
        }
        strong {
          font-size: clamp(1.05rem, 2.5vw, 2rem);
          font-weight: 800;
          line-height: 1.05;
          letter-spacing: -0.02em;
        }
        .line {
          font-size: clamp(0.95rem, 1.35vw, 1.1rem);
          line-height: 1.35;
        }
        @media (max-width: 700px) {
          a.cell {
            padding: 0 7%;
          }
          .line {
            display: none;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          a.cell {
            transition: none;
          }
        }
      `,
    ];
  }
  render() {
    return html`<a class="cell" href="${sanitizeURLValue(this.link, "")}"
      ><strong>${this.heading}</strong><span class="line"><slot></slot></span
    ></a>`;
  }
}
globalThis.customElements.define(WaterlineCell.tag, WaterlineCell);
export { WaterlineCell };
