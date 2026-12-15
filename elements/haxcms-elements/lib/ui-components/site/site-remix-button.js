/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { HAXCMSI18NMixin } from "../../core/utils/HAXCMSI18NMixin.js";
import { HAXCMSThemeParts } from "../../core/utils/HAXCMSThemeParts.js";
import { applyFromStore } from "../../core/utils/storeApply.js";
import { remixLink, remixTerms } from "../../core/utils/HAXCMSWebMCP.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

/**
 * `site-remix-button`
 * "Remix with HAX": opens a copy of this site in HAX in the browser
 * (browser.hax.cloud ?remix=<site address>), where the person confirms
 * before anything is made (haxtheweb/issues#2743). The remix-button plugin
 * places it in a theme's footer region.
 *
 * Invariants:
 * - it shows only when the site's license allows derivatives (remixTerms,
 *   the same rule as the remix_site WebMCP tool and haxcms-nodejs), and the
 *   site has an http(s) address; otherwise it draws nothing;
 * - the link only ever points at the remix app with the site's own
 *   address, through the shared URL guard.
 */
class SiteRemixButton extends HAXCMSI18NMixin(HAXCMSThemeParts(LitElement)) {
  static get tag() {
    return "site-remix-button";
  }
  static get properties() {
    return {
      ...super.properties,
      /** where remixing opens the copy; "" when the site can't be remixed */
      _href: { type: String, state: true },
      _license: { type: String, state: true },
    };
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: inline-flex;
        }
        :host([hidden]) {
          display: none;
        }
        a {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-10);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          border: var(--ddd-border-sm);
          border-color: currentColor;
          border-radius: var(--ddd-radius-sm);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          line-height: var(--ddd-lh-120);
          color: var(--site-remix-button-color, inherit);
          text-decoration: none;
        }
        a:hover {
          background-color: color-mix(
            in srgb,
            currentColor calc(var(--ddd-state-hover-opacity, 0.08) * 100%),
            transparent
          );
        }
        a:focus-visible {
          outline: var(--ddd-focus-ring, 2px solid currentColor);
          outline-offset: var(--ddd-focus-offset, 2px);
        }
        a:active {
          box-shadow: inset 0 0 0 999px
            color-mix(
              in srgb,
              currentColor calc(var(--ddd-state-pressed-opacity, 0.12) * 100%),
              transparent
            );
        }
        simple-icon-lite {
          --simple-icon-width: var(--ddd-icon-3xs);
          --simple-icon-height: var(--ddd-icon-3xs);
          color: inherit;
        }
      `,
    ];
  }
  constructor() {
    super();
    this.HAXCMSI18NMixinBase = "../../../";
    this.__disposer = [];
    this._href = "";
    this._license = "";
    this.t = {
      remixWithHax: "Remix with HAX",
      remixWithHaxDetail:
        "Open a copy of this site in HAX to make it your own ({license})",
    };
  }
  connectedCallback() {
    super.connectedCallback();
    this.__disposer.push(
      autorun((_reaction) => {
        const manifest = toJS(store.manifest);
        applyFromStore(_reaction, () => {
          this._fromManifest(manifest);
        });
      }),
    );
  }
  disconnectedCallback() {
    for (const disposer of this.__disposer) {
      if (typeof disposer === "function") {
        disposer();
      }
    }
    this.__disposer = [];
    super.disconnectedCallback();
  }
  /** whether and where this site can be remixed */
  _fromManifest(manifest) {
    const terms = remixTerms(manifest && manifest.license);
    const link = terms.allowed && manifest ? remixLink(manifest) : "";
    this._license = terms.license ? terms.license.name : "";
    this._href = link ? sanitizeURLValue(link, "") : "";
    this.hidden = this._href === "";
  }
  render() {
    if (!this._href) {
      return html``;
    }
    return html`<a
      href="${sanitizeURLValue(this._href, "")}"
      target="_blank"
      rel="noopener noreferrer"
      title="${this.t.remixWithHaxDetail.replace("{license}", () => this._license)}"
      data-testid="site-remix-button-link"
      part="link"
      ><simple-icon-lite icon="hax:remix" aria-hidden="true"></simple-icon-lite
      ><span>${this.t.remixWithHax}</span></a
    >`;
  }
}
globalThis.customElements.define(SiteRemixButton.tag, SiteRemixButton);
export { SiteRemixButton };
