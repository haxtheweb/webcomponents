/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { LitElement } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { HaxConsentController } from "@haxtheweb/hax-consent-gate/lib/hax-consent-embeds.js";
import {
  BusinessProfileStore,
  addressLine,
  directionsHref,
  telHref,
} from "./business-profile-state.js";

/**
 * `business-location`
 * The address from the business profile, a Get directions link and a map.
 * The map is a Google Maps embed, so nothing is requested from Google until
 * the visitor allows it (HaxConsent).
 * @element business-location
 */
export class BusinessLocation extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "business-location";
  }
  constructor() {
    super();
    this.heading = "Find us";
    this.showMap = false;
    this.profile = BusinessProfileStore.data;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      address: "Address",
      directions: "Get directions",
      call: "Call",
      mapTitle: "Map showing {name}",
      noAddress: "The address is not set yet.",
      opensNewTab: "(opens in a new tab)",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/business-location.en.json", import.meta.url).href +
        "/../",
    });
    this.__onChange = (e) => {
      this.profile = e.detail;
    };
    this._consent = new HaxConsentController(this, () => this._mapSrc());
  }
  static get properties() {
    return {
      ...super.properties,
      heading: { type: String },
      showMap: { type: Boolean, reflect: true, attribute: "show-map" },
      profile: { type: Object, state: true },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    BusinessProfileStore.addEventListener("change", this.__onChange);
    // a profile set while loading (e.g. by a business-profile on this page)
    // is not replaced by an empty result
    BusinessProfileStore.load().then((p) => {
      if (p) {
        this.profile = p;
      }
    });
  }
  disconnectedCallback() {
    BusinessProfileStore.removeEventListener("change", this.__onChange);
    super.disconnectedCallback();
  }
  _mapSrc() {
    const p = this.profile;
    if (!p || !addressLine(p)) {
      return "";
    }
    return `https://www.google.com/maps?q=${encodeURIComponent(
      [p.name, addressLine(p)].filter(Boolean).join(", "),
    )}&output=embed`;
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          margin: var(--ddd-spacing-6) 0;
          font-family: var(--ddd-font-navigation);
        }
        .wrap {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
          gap: var(--ddd-spacing-6);
          align-items: start;
        }
        :host(:not([show-map])) .wrap {
          grid-template-columns: 1fr;
        }
        h3 {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-3)
            var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-s);
        }
        address {
          font-style: normal;
          font-size: var(--ddd-font-size-xs);
          line-height: var(--ddd-lh-150);
          margin-bottom: var(--ddd-spacing-4);
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-3);
        }
        a.action {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-11);
          padding: var(--ddd-spacing-0) var(--ddd-spacing-4);
          border: var(--ddd-border-sm);
          border-color: currentColor;
          border-radius: var(--ddd-radius-sm);
          color: inherit;
          background-color: transparent;
          font-weight: var(--ddd-font-weight-bold);
          font-size: var(--ddd-font-size-4xs);
          text-decoration: none;
        }
        a.action:hover,
        a.action:focus-visible {
          text-decoration: underline;
        }
        a.action:focus-visible {
          outline: var(--ddd-border-md);
          outline-color: currentColor;
          outline-offset: var(--ddd-spacing-1);
        }
        a.action simple-icon-lite {
          --simple-icon-height: var(--ddd-icon-3xs);
          --simple-icon-width: var(--ddd-icon-3xs);
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
        .map iframe {
          display: block;
          width: 100%;
          aspect-ratio: 4 / 3;
          border: var(--ddd-border-sm);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          border-radius: var(--ddd-radius-sm);
        }
        @media (max-width: 700px) {
          .wrap {
            grid-template-columns: 1fr;
          }
        }
      `,
    ];
  }
  render() {
    const p = this.profile;
    if (!p || !addressLine(p)) {
      return html`<p>${this.t.noAddress}</p>`;
    }
    return html`
      <div class="wrap">
        <div>
          ${this.heading ? html`<h3>${this.heading}</h3>` : ""}
          <address>
            ${p.name ? html`<strong>${p.name}</strong><br />` : ""}
            ${p.street}<br />
            ${[p.locality, p.region].filter(Boolean).join(", ")} ${p.postalCode}
          </address>
          <div class="actions">
            <a
              class="action"
              href="${directionsHref(p)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              <simple-icon-lite
                icon="maps:directions"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.directions}
              <span class="sr-only">${this.t.opensNewTab}</span>
            </a>
            ${
              p.phone
                ? html`<a class="action" href="${telHref(p.phone)}">
                    <simple-icon-lite
                      icon="communication:call"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    ${this.t.call} ${p.phone}
                  </a>`
                : ""
            }
          </div>
        </div>
        ${
          this.showMap
            ? html`<div class="map">
                ${
                  this._consent.allowed
                    ? html`<iframe
                        title="${this.t.mapTitle.replace("{name}", p.name || addressLine(p))}"
                        src="${this._mapSrc()}"
                        loading="lazy"
                        referrerpolicy="no-referrer-when-downgrade"
                      ></iframe>`
                    : this._consent.gate({ aspect: "4 / 3" })
                }
              </div>`
            : ""
        }
      </div>
    `;
  }
  /**
   * HAX hooks this element implements
   */
  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
    };
  }

  /**
   * Register the haxProperties locales so HAX can translate the editor UI.
   */
  haxgizmoRegistration() {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `business-location.haxProperties`,
          localesPath:
            new URL("../locales/business-location.en.json", import.meta.url)
              .href + "/../",
        },
      }),
    );
  }

  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(BusinessLocation.tag, BusinessLocation);
