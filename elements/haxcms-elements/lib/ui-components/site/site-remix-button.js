/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { autorun, toJS } from "mobx";
import { store } from "../../core/haxcms-site-store.js";
import { HAXCMSI18NMixin } from "../../core/utils/HAXCMSI18NMixin.js";
import { remixTerms, remixLink } from "../../core/utils/HAXCMSWebMCP.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";

/**
 * `site-remix-button`
 * "Remix with HAX": a link that opens a copy of this site in Make, HAX in the
 * browser (browser.hax.cloud ?remix=<site address>), where the visitor
 * confirms before anything is made (haxtheweb/issues#2743). The
 * remix-button plugin places it in a footer region of each site it is
 * turned on for.
 *
 * Invariants:
 * - it shows only when the site's license allows derivatives and the site
 *   has an http(s) address; otherwise it renders nothing. The rule is
 *   HAXCMSWebMCP's remixTerms / remixLink, the same one remix_site uses;
 * - it only navigates: nothing is fetched or made from here.
 */
class SiteRemixButton extends HAXCMSI18NMixin(LitElement) {
  static get tag() {
    return "site-remix-button";
  }

  static get styles() {
    return [
      css`
        :host {
          display: inline-block;
        }
        :host([hidden]) {
          display: none;
        }
        a {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          min-height: var(--ddd-spacing-10, 40px);
          padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-4, 16px);
          border: var(--ddd-border-size-sm, 1px) solid currentColor;
          border-radius: var(--ddd-radius-sm, 4px);
          color: var(--site-remix-button-color, inherit);
          font-family: var(--ddd-font-navigation, sans-serif);
          font-size: var(--ddd-font-size-4xs, 16px);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1;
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
          --simple-icon-width: var(--ddd-icon-3xs, 20px);
          --simple-icon-height: var(--ddd-icon-3xs, 20px);
          color: inherit;
        }
      `,
    ];
  }

  static get properties() {
    return {
      ...super.properties,
      /** where the copy opens; "" when this site can't be remixed */
      _href: { type: String, state: true },
    };
  }

  constructor() {
    super();
    this.HAXCMSI18NMixinBase = "../../../";
    this.t = {
      remixWithHax: "Remix with HAX",
      remixDescription:
        "Make your own copy of this site in HAX in your browser. Nothing is made until you confirm there.",
    };
    this._href = "";
    this.__disposer = [];
  }

  connectedCallback() {
    super.connectedCallback();
    autorun((reaction) => {
      this._href = SiteRemixButton.remixHref(toJS(store.manifest));
      this.__disposer.push(reaction);
    });
  }

  disconnectedCallback() {
    for (const reaction of this.__disposer) {
      reaction.dispose();
    }
    this.__disposer = [];
    super.disconnectedCallback();
  }

  /**
   * The Make link for a site manifest, or "" when its license keeps
   * derivatives back (or states none) or it has no web address.
   */
  static remixHref(manifest) {
    if (!manifest || !remixTerms(manifest.license).allowed) {
      return "";
    }
    return remixLink(manifest);
  }

  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    if (changed.has("_href")) {
      this.hidden = this._href === "";
    }
  }

  render() {
    if (this._href === "") {
      return nothing;
    }
    // remixLink only builds https://browser.hax.cloud/?remix=<http(s) address>
    return html`
      <a
        href="${sanitizeURLValue(this._href, "")}"
        title="${this.t.remixDescription}"
        data-testid="site-remix-button-link"
      >
        <simple-icon-lite
          icon="icons:content-copy"
          aria-hidden="true"
        ></simple-icon-lite>
        <span>${this.t.remixWithHax}</span>
      </a>
    `;
  }
}
globalThis.customElements.define(SiteRemixButton.tag, SiteRemixButton);
export { SiteRemixButton };
