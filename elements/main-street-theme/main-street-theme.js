/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import { loadFontFamily } from "@haxtheweb/d-d-d/lib/fonts.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import {
  BusinessInfo,
  directionsHref,
  phoneHref,
} from "@haxtheweb/business-details/lib/business-info.js";
import "@haxtheweb/business-details/lib/business-hours.js";

/**
 * `main-street-theme`
 * Site theme for a shop people walk into: a painted sign, a striped awning
 * and an open or closed sign on the door.
 *
 * The hours, phone, directions and order link come from the Business details
 * block (@haxtheweb/business-details) in the site's footer region. With none
 * on the page, the sign and the awning are all there is.
 *
 * @title Main Street
 * @haxcms-theme-category Website, Landing page
 * @haxcms-theme-description A restaurant, bakery, barber or corner shop: a painted sign and awning, whether it is open now, and one tap to call, order or get directions.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-priority 0
 * @demo demo/index.html
 * @element main-street-theme
 */
class MainStreetTheme extends HomageColumnTheme {
  static get tag() {
    return "main-street-theme";
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        main-street-theme > :is(h2, h3, h4) {
          font-weight: var(--ddd-font-weight-regular);
        }
        @media print {
          main-street-theme > p {
            margin: 0 0 var(--ddd-spacing-2);
            font-size: var(--ddd-font-size-4xs);
          }
          main-street-theme > :is(simple-cta, pdf-browser-viewer) {
            display: none;
          }
        }
        /* what is focused or linked to never stops under the phone's bar */
        @media (max-width: 700px) {
          html:has(main-street-theme) {
            scroll-padding-bottom: calc(
              var(--ddd-spacing-20) + env(safe-area-inset-bottom, 0px)
            );
          }
        }
      `,
    ];
  }

  constructor() {
    super();
    this.headerLayout = "stack";
    // brick red until the site picks a palette
    this.dataPalette = "6";
    this.listVariant = "grid";
    this.listPhotos = true;
    this.listNoDates = true;
    this.business = null;
    this.t = {
      ...this.t,
      call: "Call",
      directions: "Directions",
      quickActions: "Call, find or order",
      opensInNewTab: "(opens in a new tab)",
    };
    I18NManagerStore.registerLocalization({
      context: this,
      namespace: "main-street-theme",
      localesPath:
        new URL("./locales/main-street-theme.en.json", import.meta.url).href +
        "/../",
    });
    this.__followBusiness = () => {
      this.business = BusinessInfo.info;
    };
    if (globalThis.document && globalThis.document.head) {
      loadFontFamily("Abril Fatface");
      loadFontFamily("Work Sans");
    }
  }

  static get properties() {
    return {
      ...super.properties,
      dataPalette: { type: String, reflect: true, attribute: "data-palette" },
      business: { type: Object, attribute: false },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    BusinessInfo.addEventListener("change", this.__followBusiness);
    this.__followBusiness();
  }

  disconnectedCallback() {
    BusinessInfo.removeEventListener("change", this.__followBusiness);
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 1080px;
          --homage-font-body: "Work Sans", sans-serif;
          --homage-font-heading: "Abril Fatface", serif;
          --homage-bg: light-dark(
            var(--ddd-theme-default-shrineMaxLight),
            var(--ddd-theme-default-coalyGray)
          );
          /* the paint: the site's palette, or brick red */
          --main-street-paint: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-original87Pink),
              var(--ddd-theme-default-discoveryCoral)
            )
          );
          --main-street-lettering: var(
            --ddd-palette-accent-ink,
            light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-coalyGray)
            )
          );
          --main-street-canvas: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-limestoneLight)
          );
          --main-street-stripe: 40px;
          --homage-header-bg: var(--main-street-paint);
          --homage-header-text: var(--main-street-lettering);
          --ddd-font-primary: var(--homage-font-body);
          --ddd-font-navigation: var(--homage-font-body);
          --ddd-font-secondary: var(--homage-font-heading);
          --ddd-font-heading: var(--homage-font-heading);
          /* the lettering has one weight */
          --business-heading-font-weight: var(--ddd-font-weight-regular);
          --homage-accent: var(
            --ddd-palette-link,
            light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            )
          );
          overflow-x: clip;
        }

        /* the sign over the window */
        .sign {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--ddd-spacing-3) var(--ddd-spacing-6);
          padding-top: var(--ddd-spacing-6);
          padding-bottom: var(--ddd-spacing-5);
        }
        .header {
          --ddd-focus-ring: var(--ddd-border-size-md) solid
            var(--main-street-lettering);
        }
        site-title {
          flex: 1 1 16rem;
          min-width: 0;
          --site-title-heading-font-size: clamp(2rem, 6vw, 3.75rem);
          --site-title-heading-font-weight: var(--ddd-font-weight-regular);
          --site-title-heading-line-height: 1;
          text-wrap: balance;
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-3);
        }
        .action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: var(--ddd-spacing-2);
          box-sizing: border-box;
          min-height: var(--ddd-spacing-12);
          padding: var(--ddd-spacing-1) var(--ddd-spacing-5);
          border: var(--ddd-border-size-sm) solid var(--main-street-lettering);
          border-radius: var(--ddd-radius-rounded);
          color: var(--main-street-lettering);
          background-color: var(--main-street-paint);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          text-align: center;
          text-decoration: none;
          --simple-icon-width: var(--ddd-icon-4xs);
          --simple-icon-height: var(--ddd-icon-4xs);
        }
        .action.main {
          color: var(--main-street-paint);
          background-color: var(--main-street-lettering);
        }
        .action:hover {
          text-decoration: underline;
          text-underline-offset: 0.2em;
        }
        .sr {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }

        /* the awning: stripes, cut to a scallop under each one */
        .awning {
          position: relative;
          z-index: 1;
          height: 64px;
          margin-bottom: calc(-1 * var(--ddd-spacing-2));
          filter: drop-shadow(0 4px 3px rgb(0 0 0 / 0.25));
        }
        .awning::before {
          content: "";
          display: block;
          height: 100%;
          background-image:
            linear-gradient(to bottom, rgb(0 0 0 / 0.22), transparent 30%),
            repeating-linear-gradient(
              to right,
              var(--main-street-canvas) 0 var(--main-street-stripe),
              var(--main-street-paint) var(--main-street-stripe)
                calc(var(--main-street-stripe) * 2)
            );
          mask:
            linear-gradient(#000 0 0) top / 100%
              calc(100% - var(--main-street-stripe) / 2) no-repeat,
            radial-gradient(
                circle at 50% 0,
                #000 calc(var(--main-street-stripe) / 2 - 0.5px),
                transparent calc(var(--main-street-stripe) / 2)
              )
              0 100% / var(--main-street-stripe)
              calc(var(--main-street-stripe) / 2) repeat-x;
        }

        /* the door: what is open, and where to go */
        .door {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-6);
          padding-top: var(--ddd-spacing-6);
        }
        .door site-top-menu {
          --site-top-menu-font-family: var(--homage-font-body);
          --site-top-menu-link-color: var(--homage-text);
          --site-top-menu-link-color-hover: var(--homage-text);
          --site-top-menu-link-active-color: var(--homage-text);
          font-weight: var(--ddd-font-weight-bold);
        }
        :host([header-layout="stack"]) .door .topnav {
          order: 0;
          flex: 1 1 0;
        }
        .door .tools {
          color: var(--homage-text);
        }
        /* the card on two strings */
        .hanger {
          position: relative;
          flex: none;
          margin-top: calc(-1 * var(--ddd-spacing-2));
          padding-top: var(--ddd-spacing-6);
          transform: rotate(-2deg);
          transform-origin: 50% 0;
        }
        .hanger::before {
          content: "";
          position: absolute;
          inset: calc(-1 * var(--ddd-spacing-4)) 22% auto;
          height: var(--ddd-spacing-10);
          border: solid var(--homage-text);
          border-width: 0 var(--ddd-border-size-xs);
        }
        .hanger business-hours {
          position: relative;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          border: var(--ddd-border-size-sm) solid var(--homage-text);
          border-radius: var(--ddd-radius-sm);
          color: var(--homage-text);
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-potentialMidnight)
          );
          --business-status-margin: 0;
        }

        main.inner {
          padding-top: var(--ddd-spacing-8);
        }
        site-active-title h1 {
          font-size: clamp(2.25rem, 6vw, 4rem);
          font-weight: var(--ddd-font-weight-regular);
          line-height: 1.05;
          text-wrap: balance;
        }
        #contentcontainer {
          --ddd-theme-measure: none;
        }
        /* a picture on its own is as wide as the page, unless resized */
        #slot ::slotted(media-image[size="wide"]),
        #slot ::slotted(media-image:not([size])) {
          max-width: 100%;
        }
        .page-meta,
        .pager,
        site-menu-button {
          font-family: var(--homage-font-body);
        }
        homage-page-list {
          --homage-list-border: var(--ddd-border-size-sm);
        }
        .page-date {
          display: none;
        }

        /* the counter: the details, on every page */
        .counter {
          margin-top: var(--ddd-spacing-12);
          border-top: var(--ddd-spacing-2) solid var(--main-street-paint);
          background-color: light-dark(
            var(--ddd-theme-default-shrineLight),
            var(--ddd-theme-default-potentialMidnight)
          );
        }
        .counter .site-footer {
          margin-top: 0;
          padding: var(--ddd-spacing-10) 0;
          border-top: 0;
          color: var(--homage-text);
          font-family: var(--homage-font-body);
        }

        /* on a phone the three things people came for stay under the thumb */
        .thumb {
          display: none;
        }
        @media (max-width: 700px) {
          :host {
            --main-street-stripe: 28px;
          }
          .awning {
            height: 48px;
          }
          .sign .actions {
            display: none;
          }
          .sign {
            padding-top: var(--ddd-spacing-5);
            padding-bottom: var(--ddd-spacing-4);
          }
          .hanger {
            order: -1;
          }
          .door .tools {
            order: -1;
            margin-inline-start: auto;
          }
          :host([header-layout="stack"]) .door .topnav {
            flex: 1 1 100%;
          }
          .thumb {
            position: sticky;
            bottom: 0;
            z-index: 2;
            display: flex;
            gap: var(--ddd-spacing-2);
            padding: var(--ddd-spacing-2) var(--ddd-spacing-2)
              calc(var(--ddd-spacing-2) + env(safe-area-inset-bottom, 0px));
            background-color: var(--main-street-paint);
            --ddd-focus-ring: var(--ddd-border-size-md) solid
              var(--main-street-lettering);
          }
          .thumb .action {
            flex: 1 1 0;
            min-width: 0;
            padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
          }
          :host([edit-mode]) .thumb {
            display: none;
          }
        }
        :host([edit-mode]) .actions,
        :host([edit-mode]) .hanger {
          opacity: 0.4;
          pointer-events: none;
        }
        /* on paper: the name, the page and the details, in black on white, so
           the Menu page is also the menu to hand out */
        @media print {
          :host {
            color-scheme: light;
            min-height: 0;
            background: none;
            --homage-bg: transparent;
            --homage-gutter: 0px;
            --haxcms-theme-content-min-height: 0px;
            --haxcms-theme-content-min-height-mobile: 0px;
            --main-street-lettering: var(--homage-text);
            --homage-header-bg: transparent;
          }
          .awning,
          .thumb,
          .actions,
          .tools,
          .door,
          .page-meta,
          .pager,
          site-breadcrumb,
          .skip-link {
            display: none;
          }
          .sign {
            justify-content: center;
            padding: 0;
            text-align: center;
          }
          main.inner {
            padding: var(--ddd-spacing-2) 0 0;
          }
          site-active-title {
            display: block;
            text-align: center;
            --ddd-focus-ring: none;
          }
          #contentcontainer {
            margin-top: var(--ddd-spacing-1);
          }
          site-active-title h1 {
            margin: 0;
            font-size: var(--ddd-font-size-m);
            text-align: center;
            outline: none;
          }
          .counter {
            margin-top: var(--ddd-spacing-4);
            border-top: var(--ddd-border-size-sm) solid var(--homage-text);
            background: none;
            break-inside: avoid;
          }
          .counter .site-footer {
            padding: var(--ddd-spacing-4) 0 0;
          }
        }
      `,
    ];
  }

  // call, find and order; the order link is the one that stands out
  renderActions(withDirections) {
    const info = this.business;
    if (!info) {
      return nothing;
    }
    const call = phoneHref(info.phone);
    const directions = withDirections ? directionsHref(info) : "";
    const order = sanitizeURLValue(info.orderLink, "");
    return html`
      ${
        call
          ? html`<a class="action" href="${sanitizeURLValue(call, "")}"
              ><simple-icon-lite
                icon="communication:call"
                aria-hidden="true"
              ></simple-icon-lite
              ><span
                >${
                  withDirections
                    ? this.t.call
                    : html`<span class="sr">${this.t.call}</span> ${info.phone}`
                }</span
              ></a
            >`
          : nothing
      }
      ${
        directions
          ? html`<a
              class="action"
              href="${sanitizeURLValue(directions, "")}"
              target="_blank"
              rel="noopener noreferrer"
              ><simple-icon-lite
                icon="maps:directions"
                aria-hidden="true"
              ></simple-icon-lite
              ><span
                >${this.t.directions}
                <span class="sr">${this.t.opensInNewTab}</span></span
              ></a
            >`
          : nothing
      }
      ${
        order
          ? html`<a class="action main" href="${order}">${info.orderLabel}</a>`
          : nothing
      }
    `;
  }

  render() {
    const info = this.business;
    const actions = this.renderActions(true);
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <div id="haxcms-theme-top"></div>
      <header part="header">
        <div class="header">
          <div class="inner sign">
            <site-title
              ?disabled="${this.editMode}"
              part="site-title"
            ></site-title>
            <div class="actions">${this.renderActions(false)}</div>
          </div>
        </div>
        <div class="awning" aria-hidden="true"></div>
        <div class="inner door">
          ${
            info && info.hours
              ? html`<div class="hanger">
                  <business-hours now-only></business-hours>
                </div>`
              : nothing
          }
          <nav class="topnav" aria-label="${this.t.siteNavigation}">
            <site-top-menu indicator="none" part="site-menu"></site-top-menu>
          </nav>
          ${this.renderTools()}
        </div>
      </header>
      <main class="inner haxcms-reading-page">
        ${this.renderPageHead()} ${this.renderContent()}
        ${this.renderPageFoot()}
      </main>
      <div class="counter">
        <div class="inner">${this.renderFooter()}</div>
      </div>
      ${
        info && (info.phone || info.street || info.city || info.orderLink)
          ? html`<nav class="thumb" aria-label="${this.t.quickActions}">
              ${actions}
            </nav>`
          : nothing
      }
    `;
  }
}
globalThis.customElements.define(MainStreetTheme.tag, MainStreetTheme);
export { MainStreetTheme };
