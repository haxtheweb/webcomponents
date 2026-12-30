/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import "./waterline-person.js";

/**
 * `waterline-people`
 * A group of people, each in a cell with a photo or initials.
 *
 * @slot - waterline-person elements
 * @element waterline-people
 */
class WaterlinePeople extends DDD {
  static get tag() {
    return "waterline-people";
  }
  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: grid;
          grid-template-columns: repeat(
            auto-fill,
            minmax(min(100%, 230px), 1fr)
          );
          gap: clamp(32px, 4vw, 56px) clamp(20px, 3vw, 40px);
          margin-top: clamp(32px, 5vw, 72px);
        }
        :host([hidden]) {
          display: none;
        }
      `,
    ];
  }
  render() {
    return html`<slot></slot>`;
  }
}
globalThis.customElements.define(WaterlinePeople.tag, WaterlinePeople);
export { WaterlinePeople };
