/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { WaterlineColors } from "./waterline-colors.js";

/**
 * `waterline-bars`
 * Labelled bars drawn to one scale, with the first one large when it is the
 * one that matters.
 *
 * @element waterline-bars
 */
class WaterlineBars extends DDD {
  static get tag() {
    return "waterline-bars";
  }
  static get properties() {
    return {
      ...super.properties,
      /** the bars: { label, value } */
      rows: { type: Array },
      /** the first bar is large and filled, the others are outlines */
      lead: { type: Boolean, reflect: true },
      /** written before each number, such as a currency sign */
      before: { type: String },
      /** written after each number, such as a percent sign */
      after: { type: String },
      /** the number a full width bar stands for; the largest one when 0 */
      max: { type: Number },
      caption: { type: String },
    };
  }
  constructor() {
    super();
    this.rows = [];
    this.lead = false;
    this.before = "";
    this.after = "";
    this.max = 0;
    this.caption = "";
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
          margin-block: clamp(32px, 5vw, 72px);
        }
        :host([hidden]) {
          display: none;
        }
        figure {
          margin: 0;
        }
        ul {
          display: grid;
          gap: var(--ddd-spacing-5);
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .top {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
          gap: var(--ddd-spacing-4);
          font-size: clamp(1.1rem, 2vw, 1.6rem);
          line-height: 1.3;
        }
        .number {
          font-weight: 800;
          white-space: nowrap;
        }
        .bar {
          box-sizing: border-box;
          height: clamp(14px, 2vw, 26px);
          margin-top: var(--ddd-spacing-2);
          border: 2px solid currentColor;
          background-color: currentColor;
        }
        :host([lead]) .bar {
          background-color: transparent;
        }
        :host([lead]) li:first-child .top {
          font-size: clamp(1.6rem, 4vw, 3.2rem);
          font-weight: 800;
        }
        :host([lead]) li:first-child .bar {
          height: clamp(36px, 6vw, 84px);
          background-color: var(--waterline-bright);
        }
        figcaption {
          margin-top: var(--ddd-spacing-6);
          font-size: var(--ddd-font-size-4xs);
          line-height: 1.5;
        }
      `,
    ];
  }
  render() {
    const rows = (Array.isArray(this.rows) ? this.rows : [])
      .filter((row) => row && row.label)
      .map((row) => ({ label: row.label, value: Number(row.value) || 0 }));
    const max = this.max || Math.max(1, ...rows.map((row) => row.value));
    return html`<figure>
      <ul>
        ${rows.map(
          (row) =>
            html`<li>
              <div class="top">
                <span>${row.label}</span>
                <span class="number"
                  >${this.before}${row.value}${this.after}</span
                >
              </div>
              <div
                class="bar"
                style="width: ${Math.min(100, Math.max(0, (row.value / max) * 100))}%"
              ></div>
            </li>`,
        )}
      </ul>
      ${this.caption ? html`<figcaption>${this.caption}</figcaption>` : ""}
    </figure>`;
  }
}
globalThis.customElements.define(WaterlineBars.tag, WaterlineBars);
export { WaterlineBars };
