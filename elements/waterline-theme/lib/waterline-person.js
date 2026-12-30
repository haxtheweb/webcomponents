/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { WaterlineColors } from "./waterline-colors.js";

/**
 * `waterline-person`
 * One person: a photo, or initials until there is one, a name and a line.
 *
 * @slot - what the person does
 * @element waterline-person
 */
class WaterlinePerson extends DDD {
  static get tag() {
    return "waterline-person";
  }
  static get properties() {
    return {
      ...super.properties,
      name: { type: String },
      image: { type: String },
    };
  }
  constructor() {
    super();
    this.name = "";
    this.image = "";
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
        }
        :host([hidden]) {
          display: none;
        }
        .cell {
          display: grid;
          place-items: center;
          width: 100%;
          max-width: 230px;
          aspect-ratio: 1 / 1.155;
          overflow: hidden;
          clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
          background-color: var(--waterline-figure, var(--waterline-bright));
          color: var(--waterline-figure-ink, var(--waterline-deep));
        }
        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        b {
          font-size: 4.4rem;
          font-weight: 800;
          line-height: 1;
          letter-spacing: -0.05em;
        }
        h3 {
          margin: var(--ddd-spacing-5) 0 var(--ddd-spacing-1);
          color: inherit;
          font-family: inherit;
          font-size: clamp(1.4rem, 2vw, 1.75rem);
          font-weight: 800;
          line-height: 1.1;
          letter-spacing: -0.02em;
        }
        .line {
          font-size: 1.05rem;
          line-height: 1.45;
        }
        @media (max-width: 560px) {
          :host {
            display: grid;
            grid-template-columns: 110px minmax(0, 1fr);
            gap: 0 var(--ddd-spacing-4);
            align-items: center;
          }
          h3 {
            margin-top: 0;
          }
          b {
            font-size: 2.1rem;
          }
        }
      `,
    ];
  }
  get _initials() {
    return this.name
      .split(" ")
      .filter((word) => word)
      .map((word) => word[0])
      .join("");
  }
  render() {
    return html`<div class="cell">
        ${
          this.image
            ? html`<img
                src="${this.image}"
                alt="${this.name}"
                loading="lazy"
              />`
            : html`<b aria-hidden="true">${this._initials}</b>`
        }
      </div>
      <div>
        <h3>${this.name}</h3>
        <div class="line"><slot></slot></div>
      </div>`;
  }
}
globalThis.customElements.define(WaterlinePerson.tag, WaterlinePerson);
export { WaterlinePerson };
