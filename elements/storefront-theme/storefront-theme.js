/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import {
  HAXCMSLitElementTheme,
  css,
  html,
  store,
  autorun,
  toJS,
} from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-top-menu.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/site/site-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-cta/simple-cta.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  BusinessProfileStore,
  addressLine,
  directionsHref,
  telHref,
  safeHref,
} from "@haxtheweb/business-profile/lib/business-profile-state.js";
import "@haxtheweb/business-profile/lib/business-hours.js";

/**
 * @title Storefront
 * A theme for small business sites: the phone number and the order button
 * are always in reach, the menu is a tap away, and the address and hours sit
 * in the footer of every page. On a phone a bar at the bottom of the screen
 * keeps Call, Directions and Order one tap away. Everything business specific
 * comes from the business profile (Business details page); the brand icon
 * is the site's own icon (Appearance), so one theme serves a pizza shop, a
 * bakery or a barber.
 *
 * @haxcms-theme-category Website
 * @haxcms-theme-layout Top nav
 * @haxcms-theme-description A small business site: call and order always in reach, hours and address on every page.
 * @element storefront-theme
 */
export class StorefrontTheme extends HAXCMSLitElementTheme {
  static get tag() {
    return "storefront-theme";
  }
  constructor() {
    super();
    this.dataPalette = "1";
    this.profile = BusinessProfileStore.data;
    this.siteTitle = "";
    this.siteIcon = "maps:store-mall-directory";
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      siteNavigation: "Site",
      quickActions: "Quick actions",
      call: "Call",
      directions: "Directions",
      order: "Order",
      orderOnline: "Order online",
      visit: "Visit",
      contact: "Contact",
      hours: "Hours",
      opensNewTab: "(opens in a new tab)",
    };
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/storefront-theme.en.json", import.meta.url).href +
        "/../",
    });
    this.__onChange = (e) => {
      this.profile = e.detail;
    };
  }
  static get properties() {
    return {
      ...super.properties,
      profile: { type: Object, state: true },
      siteTitle: { type: String, state: true },
      siteIcon: { type: String, state: true },
      isHome: { type: Boolean, state: true },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    // made on connect and disposed on disconnect, so a theme swap that
    // re-attaches the theme gets fresh reactions
    this.__storefrontDisposers = [];
    this.__storefrontDisposers.push(
      autorun(() => {
        const manifest = toJS(store.manifest);
        this.siteTitle = manifest && manifest.title ? manifest.title : "";
        // the brand mark is the site's own icon (Appearance > Branding)
        this.siteIcon =
          manifest &&
          manifest.metadata &&
          manifest.metadata.theme &&
          manifest.metadata.theme.variables &&
          manifest.metadata.theme.variables.icon
            ? manifest.metadata.theme.variables.icon
            : "maps:store-mall-directory";
      }),
    );
    // the home page leads with its hero, so it does not repeat the page title
    this.__storefrontDisposers.push(
      autorun(() => {
        const active = toJS(store.activeItem);
        const manifest = toJS(store.manifest);
        this.isHome = !!(
          active &&
          manifest &&
          manifest.items &&
          manifest.items.length &&
          active.id === manifest.items[0].id
        );
      }),
    );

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
    (this.__storefrontDisposers || []).forEach((dispose) => dispose());
    this.__storefrontDisposers = [];
    super.disconnectedCallback();
  }
  _orderLink() {
    const p = this.profile;
    const first =
      p && p.orderLinks ? p.orderLinks.find((l) => safeHref(l.url)) : null;
    return first ? safeHref(first.url) : "";
  }
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        /* order and call buttons take the palette's second color and its
           paired text color; everything else keeps the DDD defaults, so
           summaries, links and headings stay readable in every palette */
        storefront-theme simple-cta {
          --ddd-theme-primary: var(--ddd-palette-color-2);
          --ddd-theme-bgContrast: var(--ddd-palette-text-color-2);
        }
        body {
          margin: var(--ddd-spacing-0);
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
        }
      `,
    ];
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          --sf-surface: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --sf-raised: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
          --sf-ink: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          --sf-line: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          background-color: var(--sf-surface);
          color: var(--sf-ink);
          min-height: 100vh;
          font-family: var(--ddd-font-navigation);
        }
        :host([edit-mode]) {
          margin: var(
            --hax-tray-element-align-margin,
            0 0 0
              calc(var(--hax-tray-width) - var(--hax-tray-menubar-min-width))
          );
          transition: margin 0.6s ease-in-out;
        }
        .skip-link {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
        .skip-link:focus {
          left: var(--ddd-spacing-2);
          top: var(--ddd-spacing-2);
          z-index: 1000;
          width: auto;
          height: auto;
          min-height: var(--ddd-spacing-6);
          clip: auto;
          display: inline-flex;
          align-items: center;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          background-color: var(--sf-surface);
          color: var(--sf-ink);
          border: var(--ddd-border-sm);
          border-color: currentColor;
        }
        /* top bar: brand, pages, call + order */
        header.topbar {
          position: sticky;
          top: var(--ddd-spacing-0);
          z-index: 100;
          background-color: var(--sf-surface);
          border-bottom: var(--ddd-border-xs);
          border-color: var(--sf-line);
          box-shadow: var(--ddd-boxShadow-sm);
        }
        :host([edit-mode]) header.topbar {
          position: relative;
        }
        header.topbar::before {
          content: "";
          display: block;
          height: var(--ddd-spacing-1);
          background-color: var(--ddd-palette-color-1);
        }
        .bar {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-4);
          max-width: 1200px;
          margin: var(--ddd-spacing-0) auto;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
        }
        .brand {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          flex: 0 1 auto;
          min-width: 0;
        }
        .brand simple-icon-lite {
          --simple-icon-height: var(--ddd-icon-sm);
          --simple-icon-width: var(--ddd-icon-sm);
          color: var(--sf-ink);
          flex: 0 0 auto;
        }
        site-title {
          --site-title-link-text-decoration: none;
          --site-title-heading-font-size: var(--ddd-font-size-s);
          --site-title-heading-font-weight: var(--ddd-font-weight-bold);
          --site-title-heading-margin: var(--ddd-spacing-0);
          --site-title-link-display: block;
          color: var(--sf-ink);
          --site-title-color: var(--sf-ink);
        }
        nav.pages {
          flex: 1 1 auto;
          min-width: 0;
          display: flex;
          justify-content: center;
        }
        site-top-menu {
          display: block;
          width: 100%;
          --site-top-menu-bg: transparent;
          --site-top-menu-link-color: var(--sf-ink);
          --site-top-menu-link-active-color: var(--sf-ink);
          --site-top-menu-indicator-color: var(--ddd-palette-color-2);
          --site-top-menu-link-bg-color-hover: transparent;
          --site-top-menu-link-color-hover: var(--sf-ink);
          --site-top-menu-wrapper-justify-content: center;
        }
        site-top-menu::part(button) {
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-medium);
          min-height: var(--ddd-spacing-10);
        }
        .actions {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3);
          flex: 0 0 auto;
        }
        .actions simple-cta {
          --ddd-theme-primary: var(--ddd-palette-color-2);
          --ddd-theme-bgContrast: var(--ddd-palette-text-color-2);
        }
        a.phone {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-10);
          color: var(--sf-ink);
          font-weight: var(--ddd-font-weight-bold);
          font-size: var(--ddd-font-size-4xs);
          text-decoration: none;
          white-space: nowrap;
        }
        a.phone:hover,
        a.phone:focus-visible {
          text-decoration: underline;
        }
        a.phone simple-icon-lite {
          --simple-icon-height: var(--ddd-icon-3xs);
          --simple-icon-width: var(--ddd-icon-3xs);
        }
        a:focus-visible {
          outline: var(--ddd-border-md);
          outline-color: currentColor;
          outline-offset: var(--ddd-spacing-1);
        }
        /* page content */
        main {
          max-width: 1200px;
          margin: var(--ddd-spacing-0) auto;
          padding: var(--ddd-spacing-6) var(--ddd-spacing-4)
            var(--ddd-spacing-12);
        }
        site-active-title {
          display: block;
          --site-active-title-margin: var(--ddd-spacing-0) var(--ddd-spacing-0)
            var(--ddd-spacing-4) var(--ddd-spacing-0);
          --site-active-title-heading-font-size: var(--ddd-font-size-l);
        }
        /* footer: who, where, when, how to reach */
        footer.site-footer {
          background-color: var(--sf-raised);
          border-top: var(--ddd-spacing-1) solid var(--ddd-palette-color-1);
        }
        .footer-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: var(--ddd-spacing-8);
          max-width: 1200px;
          margin: var(--ddd-spacing-0) auto;
          padding: var(--ddd-spacing-10) var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
        }
        .footer-grid h2 {
          font-size: var(--ddd-font-size-xs);
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-3)
            var(--ddd-spacing-0);
        }
        .footer-grid address {
          font-style: normal;
        }
        .footer-grid a {
          color: var(--sf-ink);
          display: inline-flex;
          align-items: center;
          min-height: var(--ddd-spacing-6);
        }
        .footer-grid ul {
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          list-style: none;
        }
        .footer-grid li {
          margin-bottom: var(--ddd-spacing-2);
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
        /* phone: the bottom bar keeps Call, Directions and Order in reach */
        nav.quickbar {
          display: none;
        }
        @media (max-width: 900px) {
          .bar {
            flex-wrap: wrap;
            row-gap: var(--ddd-spacing-1);
          }
          nav.pages {
            order: 3;
            flex-basis: 100%;
            justify-content: flex-start;
            overflow-x: auto;
          }
          .brand {
            flex: 1 1 auto;
          }
        }
        @media (max-width: 700px) {
          .actions {
            display: none;
          }
          nav.quickbar {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            position: fixed;
            left: var(--ddd-spacing-0);
            right: var(--ddd-spacing-0);
            bottom: var(--ddd-spacing-0);
            z-index: 100;
            background-color: var(--sf-surface);
            border-top: var(--ddd-border-sm);
            border-color: var(--sf-line);
            box-shadow: var(--ddd-boxShadow-md);
            padding-bottom: env(safe-area-inset-bottom);
          }
          :host([edit-mode]) nav.quickbar {
            display: none;
          }
          nav.quickbar a {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: var(--ddd-spacing-1);
            min-height: var(--ddd-spacing-14);
            color: var(--sf-ink);
            text-decoration: none;
            font-size: var(--ddd-font-size-4xs);
            font-weight: var(--ddd-font-weight-bold);
          }
          nav.quickbar a + a {
            border-left: var(--ddd-border-xs);
            border-color: var(--sf-line);
          }
          nav.quickbar simple-icon-lite {
            --simple-icon-height: var(--ddd-icon-xs);
            --simple-icon-width: var(--ddd-icon-xs);
          }
          footer.site-footer {
            padding-bottom: var(--ddd-spacing-16);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          :host([edit-mode]) {
            transition: none;
          }
        }
      `,
    ];
  }
  render() {
    const p = this.profile || {};
    const order = this._orderLink();
    const name = p.name || this.siteTitle;
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <header class="topbar" itemscope itemtype="http://schema.org/WPHeader">
        <div class="bar">
          <div class="brand">
            <simple-icon-lite
              icon="${this.siteIcon}"
              aria-hidden="true"
            ></simple-icon-lite>
            <site-title></site-title>
          </div>
          <nav class="pages" aria-label="${this.t.siteNavigation}">
            <site-top-menu indicator="line"></site-top-menu>
          </nav>
          <div class="actions">
            ${
              p.phone
                ? html`<a class="phone" href="${telHref(p.phone)}">
                    <simple-icon-lite
                      icon="communication:call"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    <span class="sr-only">${this.t.call}</span>
                    ${p.phone}
                  </a>`
                : ""
            }
            ${
              order
                ? html`<simple-cta
                    link="${order}"
                    label="${this.t.orderOnline}"
                    icon="icons:shopping-cart"
                  ></simple-cta>`
                : ""
            }
          </div>
        </div>
      </header>
      <main>
        <article>
          ${this.isHome ? "" : html`<site-active-title></site-active-title>`}
          <div id="contentcontainer">
            <div id="slot"><slot></slot></div>
          </div>
        </article>
      </main>
      <footer
        class="site-footer"
        itemscope
        itemtype="http://schema.org/WPFooter"
      >
        <div class="footer-grid">
          <section aria-labelledby="ft-visit">
            <h2 id="ft-visit">${this.t.visit}</h2>
            ${
              addressLine(p)
                ? html`<address>
                      <strong>${name}</strong><br />${p.street}<br />${[
                        p.locality,
                        p.region,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                      ${p.postalCode}
                    </address>
                    <a
                      href="${directionsHref(p)}"
                      target="_blank"
                      rel="noopener noreferrer"
                      >${this.t.directions}<span class="sr-only">
                        ${this.t.opensNewTab}</span
                      ></a
                    >`
                : ""
            }
          </section>
          <section aria-labelledby="ft-hours">
            <h2 id="ft-hours">${this.t.hours}</h2>
            <business-hours compact></business-hours>
          </section>
          <section aria-labelledby="ft-contact">
            <h2 id="ft-contact">${this.t.contact}</h2>
            <ul>
              ${p.phone ? html`<li><a href="${telHref(p.phone)}">${p.phone}</a></li>` : ""}
              ${p.email ? html`<li><a href="mailto:${p.email}">${p.email}</a></li>` : ""}
              ${
                p.orderLinks
                  ? p.orderLinks
                      .filter((l) => safeHref(l.url))
                      .map(
                        (l) =>
                          html`<li>
                            <a
                              href="${safeHref(l.url)}"
                              target="_blank"
                              rel="noopener noreferrer"
                              >${l.label}<span class="sr-only">
                                ${this.t.opensNewTab}</span
                              ></a
                            >
                          </li>`,
                      )
                  : ""
              }
            </ul>
          </section>
        </div>
      </footer>
      <nav class="quickbar" aria-label="${this.t.quickActions}">
        ${
          p.phone
            ? html`<a href="${telHref(p.phone)}"
                ><simple-icon-lite
                  icon="communication:call"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.call}</a
              >`
            : ""
        }
        ${
          addressLine(p)
            ? html`<a
                href="${directionsHref(p)}"
                target="_blank"
                rel="noopener noreferrer"
                ><simple-icon-lite
                  icon="maps:directions"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.directions}<span class="sr-only">
                  ${this.t.opensNewTab}</span
                ></a
              >`
            : ""
        }
        ${
          order
            ? html`<a href="${order}" target="_blank" rel="noopener noreferrer"
                ><simple-icon-lite
                  icon="icons:shopping-cart"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.order}<span class="sr-only">
                  ${this.t.opensNewTab}</span
                ></a
              >`
            : ""
        }
      </nav>
    `;
  }
}
globalThis.customElements.define(StorefrontTheme.tag, StorefrontTheme);
