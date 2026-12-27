/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { sanitizeEmbeddableURL } from "@haxtheweb/utils/lib/url.js";
import { HaxConsentController } from "@haxtheweb/hax-consent-gate/lib/hax-consent-embeds.js";
import { BusinessBlock } from "./BusinessBlock.js";
import { addressLine, mapEmbedHref } from "./business-info.js";

/**
 * `business-location`
 * The address, a directions link and a map. The address comes from the
 * Business details block, which is usually in the footer. Nothing is asked
 * of the map's host until the visitor allows it.
 *
 * @demo ../demo/index.html
 * @element business-location
 */
export class BusinessLocation extends BusinessBlock {
  static get tag() {
    return "business-location";
  }

  constructor() {
    super();
    this.heading = "";
    this.noMap = false;
    this._consent = new HaxConsentController(this, () =>
      this.info && !this.noMap ? mapEmbedHref(this.info) : "",
    );
  }

  static get properties() {
    return {
      ...super.properties,
      /** a heading above the address */
      heading: { type: String },
      /** leave the map out */
      noMap: { type: Boolean, reflect: true, attribute: "no-map" },
    };
  }

  static get styles() {
    return [
      super.styles,
      css`
        .place {
          display: grid;
          grid-template-columns: minmax(12rem, 1fr) minmax(0, 2fr);
          gap: var(--ddd-spacing-6);
          align-items: start;
        }
        :host([no-map]) .place {
          display: block;
        }
        .map iframe {
          display: block;
          box-sizing: border-box;
          width: 100%;
          aspect-ratio: 4 / 3;
          border: var(--ddd-border-size-xs) solid var(--business-rule);
          border-radius: var(--ddd-radius-sm);
        }
        @media (max-width: 700px) {
          .place {
            display: block;
          }
          .map {
            margin-top: var(--ddd-spacing-4);
          }
        }
      `,
    ];
  }

  render() {
    const info = this.info;
    if (!info || !addressLine(info)) {
      return this.now
        ? html`${this._label(this.heading)}
            <p class="hint">${this.t.nothingYet}</p>`
        : nothing;
    }
    return html`${this._label(this.heading)}
      <div class="place">
        <div>${this._address(info)}</div>
        ${this.noMap ? nothing : html`<div class="map">${this._map(info)}</div>`}
      </div>`;
  }

  _map(info) {
    return this._consent.allowed
      ? html`<iframe
          title="${this.t.mapOf.replace("{place}", info.name || addressLine(info))}"
          src="${sanitizeEmbeddableURL(mapEmbedHref(info), "")}"
          loading="lazy"
          referrerpolicy="no-referrer-when-downgrade"
        ></iframe>`
      : this._consent.gate({ aspect: "4 / 3" });
  }

  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(BusinessLocation.tag, BusinessLocation);
