/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { autorun } from "mobx";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { signInAddress } from "../../core/utils/site-login-link.js";

/**
 * `haxcms-login-link`
 * A site's "Log in" link (haxtheweb/issues#2345), in the words and colors of
 * the footer around it. Where the site has its own backend it opens the
 * sign-in dialog on this page; where people sign in elsewhere (HAXiam) it is
 * a link there that comes back to this page. core/utils/site-login-link.js
 * decides when it shows and where it goes.
 * @element haxcms-login-link
 */
class HAXCMSLoginLink extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-login-link";
  }
  static get properties() {
    return {
      ...super.properties,
      // at the end of the content, on a theme that draws no footer region
      alone: { type: Boolean, reflect: true },
      _slug: { state: true },
    };
  }
  constructor() {
    super();
    this.alone = false;
    this._slug = "";
    this.t = { ...this.t, logIn: "Log in" };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/haxcms-login-link.en.json", import.meta.url)
          .href + "/../",
    });
  }
  connectedCallback() {
    super.connectedCallback();
    this.__stop = autorun(() => {
      const slug = store.activeItem?.slug || "";
      Promise.resolve().then(() => (this._slug = slug));
    });
  }
  disconnectedCallback() {
    this.__stop();
    super.disconnectedCallback();
  }
  static get styles() {
    return css`
      :host {
        display: block;
        /* a theme's oversized footer type can reach over it */
        position: relative;
        z-index: 1;
        margin-block-start: var(--ddd-spacing-4, 16px);
      }
      :host([alone]) {
        clear: both;
        margin-block: var(--ddd-spacing-8, 32px) var(--ddd-spacing-4, 16px);
        font-size: var(--ddd-font-size-4xs, 16px);
      }
      a,
      button {
        display: inline-flex;
        align-items: center;
        gap: var(--ddd-spacing-1, 4px);
        min-height: 24px;
        margin: 0;
        padding: 0;
        font: inherit;
        color: inherit;
        background: none;
        border: none;
        text-decoration: underline;
        text-underline-offset: 2px;
        cursor: pointer;
        --simple-icon-width: 1.125em;
        --simple-icon-height: 1.125em;
      }
      a:hover,
      button:hover {
        text-decoration-thickness: 2px;
      }
      a:focus-visible,
      button:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: 2px;
      }
      @media print {
        :host {
          display: none;
        }
      }
    `;
  }
  render() {
    const inside = html`<simple-icon-lite
        icon="${HaxUiAdminIcons.key}"
        aria-hidden="true"
      ></simple-icon-lite
      >${this.t.logIn}`;
    const away = signInAddress(this._slug);
    return away
      ? html`<a href="${sanitizeURLValue(away, "")}" rel="nofollow"
          >${inside}</a
        >`
      : html`<button
          type="button"
          aria-haspopup="dialog"
          data-testid="haxcms-login-link-open"
          @click="${this._open}"
        >
          ${inside}
        </button>`;
  }
  async _open(e) {
    const invokedBy = e.currentTarget;
    const { openSiteLogin } =
      await import("../../core/ui/haxcms-site-login.js");
    await openSiteLogin(invokedBy, this.t.logIn);
  }
}
globalThis.customElements.define(HAXCMSLoginLink.tag, HAXCMSLoginLink);
export { HAXCMSLoginLink };
