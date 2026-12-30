/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { WaterlineColors } from "./waterline-colors.js";

/**
 * `waterline-band`
 * A full width field of one color holding ordinary page content.
 *
 * @slot - the content: headings, text and blocks
 * @element waterline-band
 */
class WaterlineBand extends DDD {
  static get tag() {
    return "waterline-band";
  }
  static get properties() {
    return {
      ...super.properties,
      /** plain, bright or deep */
      tone: { type: String, reflect: true },
      /** center the headings and text */
      centered: { type: Boolean, reflect: true },
    };
  }
  constructor() {
    super();
    this.tone = "plain";
    this.centered = false;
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
          --waterline-band-color: var(--waterline-paper);
          --waterline-band-ink: var(--waterline-ink);
          --waterline-figure: var(--waterline-bright);
          --waterline-figure-ink: var(--waterline-deep);
          --ddd-palette-accent: light-dark(
            var(--waterline-deep),
            var(--waterline-bright)
          );
          --ddd-palette-accent-ink: light-dark(
            var(--ddd-theme-default-white),
            var(--waterline-deep)
          );
          display: block;
          /* the theme keeps content in a column; a band runs edge to edge */
          margin-inline: calc(-1 * var(--waterline-gutter, 0px)) !important;
          background-color: var(--waterline-band-color);
          color: var(--waterline-band-ink);
        }
        :host([tone="bright"]) {
          --waterline-band-color: var(--waterline-bright);
          --waterline-band-ink: var(--waterline-deep);
          --waterline-figure: var(--waterline-deep);
          --waterline-figure-ink: var(--ddd-theme-default-white);
          --ddd-palette-accent: var(--waterline-deep);
          --ddd-palette-accent-ink: var(--ddd-theme-default-white);
        }
        :host([tone="deep"]) {
          --waterline-band-color: var(--waterline-deep);
          --waterline-band-ink: var(--ddd-theme-default-white);
          --waterline-figure: var(--ddd-theme-default-white);
          --ddd-palette-accent: var(--waterline-bright);
          --ddd-palette-accent-ink: var(--waterline-deep);
        }
        :host([hidden]) {
          display: none;
        }
        .in {
          box-sizing: border-box;
          max-width: 1240px;
          margin-inline: auto;
          padding: clamp(64px, 11vw, 168px) max(5vw, var(--ddd-spacing-4));
        }
        :host([centered]) .in {
          text-align: center;
        }
        ::slotted(h2) {
          max-width: 15ch;
          margin: 0 0 var(--ddd-spacing-8) !important;
          padding: 0 !important;
          color: inherit !important;
          font-size: clamp(2.5rem, 7.6vw, 6.5rem) !important;
          font-family: var(--waterline-font) !important;
          font-weight: 800 !important;
          line-height: 0.98 !important;
          letter-spacing: -0.04em !important;
          text-wrap: balance;
        }
        ::slotted(p) {
          max-width: 46ch;
          margin: 0 0 var(--ddd-spacing-6) !important;
          color: inherit !important;
          font-size: clamp(1.15rem, 1.9vw, 1.6rem) !important;
          line-height: 1.45 !important;
        }
        :host([centered]) ::slotted(h2),
        :host([centered]) ::slotted(p) {
          margin-inline: auto !important;
        }
        ::slotted(grid-plate) {
          margin-top: clamp(40px, 6vw, 88px) !important;
          --grid-plate-item-padding: 0px;
          --grid-plate-item-margin: 0 var(--ddd-spacing-6) var(--ddd-spacing-6)
            0;
        }
        ::slotted(ul),
        ::slotted(ol) {
          max-width: 46ch;
          font-size: clamp(1.1rem, 1.7vw, 1.4rem) !important;
          line-height: 1.5 !important;
        }
      `,
    ];
  }
  render() {
    return html`<div class="in"><slot></slot></div>`;
  }
}
globalThis.customElements.define(WaterlineBand.tag, WaterlineBand);
export { WaterlineBand };
