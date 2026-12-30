/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { autorun, toJS, untracked } from "mobx";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { HAXCMSOperationButtons } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSOperationButtons.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { DesignSystemManager } from "@haxtheweb/d-d-d/lib/DesignSystemManager.js";
import { loadFontFamily } from "@haxtheweb/d-d-d/lib/fonts.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { WaterlineColors } from "./lib/waterline-colors.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-region.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-breadcrumb.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";

const inMenu = (item) =>
  !item.metadata ||
  (item.metadata.published !== false && item.metadata.hideInMenu !== true);

/**
 * `waterline-theme`
 * Two flat colors that meet at a hard line, edge to edge bands and very
 * large type, under one floating bar. Both colors come from the palette the
 * site picks (see lib/waterline-colors.js).
 *
 * Regions: `header` replaces the site name in the bar, `footerPrimary`
 * replaces the large site name in the footer, and `footerSecondary` is the
 * small print beside the footer's links.
 *
 * @title Waterline
 * @haxcms-theme-category Website, Landing page, Organization
 * @haxcms-theme-description A launch, a product or an organization that wants a big reveal: two flat colors from your palette, edge to edge bands and very large type.
 * @haxcms-theme-layout Top nav
 * @haxcms-theme-priority 0
 * @demo demo/index.html
 * @element waterline-theme
 */
class WaterlineTheme extends HAXCMSOperationButtons(
  HAXCMSThemeParts(DDDSuper(HAXCMSLitElementTheme)),
) {
  static get tag() {
    return "waterline-theme";
  }

  /** colors, type and shape are read from --ddd-* tokens */
  static get acceptsDesignSystems() {
    return true;
  }

  static get properties() {
    return {
      ...super.properties,
      /** a design system other than DDD sets the typeface */
      systemType: { type: Boolean, reflect: true, attribute: "system-type" },
      /** the palette it starts on; a site's own choice replaces it */
      dataPalette: { type: Number, reflect: true, attribute: "data-palette" },
      _items: { state: true },
      _active: { state: true },
      _siteTitle: { state: true },
      _menuOpen: { state: true },
      _compact: { state: true },
      _plainStart: { state: true },
      _ownHeading: { state: true },
    };
  }

  constructor() {
    super();
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      home: "Home",
      menu: "Menu",
      mainNavigation: "Main",
      footerNavigation: "Footer",
      pagesInThisSection: "Pages in this section",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      namespace: "waterline-theme",
      localesPath:
        new URL("./locales/waterline-theme.en.json", import.meta.url).href +
        "/../",
    });
    this.dataPalette = 11;
    this.HAXCMSThemeSettings.autoScroll = true;
    this.__systemChanged = () => {
      const { active } = DesignSystemManager;
      this.systemType = !!active && active !== "ddd";
    };
    this.__systemChanged();
    this._items = [];
    this._active = null;
    this._siteTitle = "";
    this._menuOpen = false;
    this._compact = false;
    this._plainStart = false;
    this._ownHeading = true;
    this.__waterlineDisposers = [];
    loadFontFamily("Mona Sans");
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      // page content inside a band sits deeper than the band's own styles
      // reach, so its links and lists are styled from the page
      css`
        body {
          margin: 0;
        }
        waterline-band a,
        waterline-band a:visited {
          color: inherit !important;
          font-weight: 800;
          text-decoration: underline;
          text-underline-offset: 4px;
        }
        waterline-band a:focus-visible {
          outline: 3px solid currentColor;
          outline-offset: 3px;
        }
        waterline-band grid-plate ul {
          margin-inline: 0;
          padding-inline-start: 1.3em;
        }
      `,
    ];
  }

  static get styles() {
    return [
      super.styles,
      WaterlineColors,
      css`
        :host {
          color-scheme: light dark;
          --haxcms-theme-content-min-height: 0px;
          --haxcms-theme-content-min-height-mobile: 0px;
          --ddd-theme-measure: none;
          --waterline-top: 0px;
          display: block;
          position: relative;
          overflow: clip;
          background-color: var(--waterline-bright);
          color: var(--waterline-deep);
          font-family: var(--ddd-font-primary);
        }
        :host([hidden]) {
          display: none;
        }
        /* on DDD the theme is set in its own typeface; on any other design
           system it takes that system's */
        :host(:not([system-type])) {
          --ddd-font-primary: "Mona Sans", sans-serif;
          --ddd-font-secondary: "Mona Sans", sans-serif;
          --ddd-font-navigation: "Mona Sans", sans-serif;
          --ddd-font-heading: "Mona Sans", sans-serif;
        }
        :host([system-type]) {
          --waterline-system-font: var(
            --ddd-font-heading,
            var(--ddd-font-navigation)
          );
        }
        /* logged in, the HAXcms top bar is fixed over the page */
        :host([is-logged-in]) {
          --waterline-top: calc(64px + var(--haxcms-top-offset, 0px));
        }
        /* edit mode: move over for the HAX tray, as it sets on the page */
        :host([edit-mode]) {
          margin: var(
            --hax-tray-element-align-margin,
            0 0 0
              calc(var(--hax-tray-width) - var(--hax-tray-menubar-min-width))
          );
        }
        :host([edit-mode][tray-status="collapsed"]) {
          margin: 0;
        }
        @media (max-width: 800px) {
          :host([edit-mode]) {
            margin: 0;
          }
        }
        a.skip-link,
        a.skip-link:focus {
          background-color: var(--waterline-deep);
          color: var(--ddd-theme-default-white);
        }
        header {
          position: fixed;
          top: calc(
            var(--waterline-top) + var(--ddd-spacing-3) +
              env(safe-area-inset-top, 0px)
          );
          left: max(16px, 2.5vw);
          right: max(16px, 2.5vw);
          z-index: 5;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--ddd-spacing-2);
          max-width: 1240px;
          margin-inline: auto;
          padding: var(--ddd-spacing-1) var(--ddd-spacing-2)
            var(--ddd-spacing-1) var(--ddd-spacing-5);
          border-radius: var(--ddd-radius-rounded);
          background-color: var(--ddd-theme-default-white);
          color: var(--waterline-deep);
        }
        :host([edit-mode]) header {
          position: absolute;
        }
        header a:any-link {
          display: flex;
          align-items: center;
          min-height: 44px;
          color: inherit;
          font-size: 16px;
          font-weight: 600;
          text-decoration: none;
        }
        .brand {
          display: flex;
          align-items: center;
          flex: 0 1 auto;
          min-width: 0;
        }
        /* empty, the region only shows an editor where to point */
        .brand site-region[available][empty] {
          order: 1;
          flex: none;
          width: 44px;
          overflow: clip;
          overflow-clip-margin: 160px;
        }
        .brand .name {
          font-family: var(--waterline-font);
          font-size: 20px;
          font-weight: 800;
          line-height: 1.1;
          letter-spacing: -0.03em;
        }
        .brand .name a:any-link {
          font-size: inherit;
          font-weight: inherit;
        }
        /* a filled region stands in for the site's name */
        site-region:not([empty]) + .name {
          display: none;
        }
        nav {
          display: flex;
        }
        header nav {
          flex: 0 1 auto;
          min-width: 0;
        }
        nav a {
          flex: none;
          padding-inline: var(--ddd-spacing-4);
          border-radius: var(--ddd-radius-rounded);
        }
        nav a:any-link:hover {
          text-decoration: underline;
          text-underline-offset: 4px;
        }
        header nav a[aria-current="page"]:any-link {
          background-color: var(--waterline-bright);
          font-weight: 800;
        }
        header a:focus-visible,
        footer a:focus-visible,
        .section a:focus-visible {
          outline: 3px solid var(--waterline-deep);
          outline-offset: -3px;
        }
        .menu {
          display: none;
          flex: none;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: 44px;
          padding: 0 var(--ddd-spacing-4);
          border: 2px solid var(--waterline-deep);
          border-radius: var(--ddd-radius-rounded);
          background-color: var(--ddd-theme-default-white);
          color: var(--waterline-deep);
          font-family: inherit;
          font-size: 16px;
          font-weight: 700;
          line-height: 1;
          cursor: pointer;
        }
        .menu:focus-visible {
          outline: 3px solid var(--waterline-deep);
          outline-offset: 2px;
        }
        header.compact {
          padding-inline-end: var(--ddd-spacing-1);
        }
        .compact .menu {
          display: flex;
        }
        .compact nav {
          display: none;
          position: absolute;
          top: calc(100% + 8px);
          left: 0;
          right: 0;
          flex-direction: column;
          box-sizing: border-box;
          max-height: calc(100dvh - var(--waterline-top) - 96px);
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: var(--ddd-spacing-3);
          border-radius: var(--ddd-radius-xl);
          background-color: var(--ddd-theme-default-white);
        }
        .compact nav.open {
          display: flex;
        }
        .compact nav a {
          min-height: 52px;
          font-size: 20px;
        }

        .title {
          padding: clamp(132px, 17vw, 260px) max(5vw, 16px)
            clamp(40px, 7vw, 104px);
          background-color: var(--waterline-bright);
          color: var(--waterline-deep);
        }
        .title > * {
          display: block;
          max-width: 1240px;
          margin: 0 auto;
        }
        .title site-breadcrumb {
          --site-breadcrumb-margin: 0 auto var(--ddd-spacing-4);
          --site-breadcrumb-color: var(--waterline-deep);
          --site-breadcrumb-color-hover: var(--waterline-deep);
          --site-breadcrumb-last-color: var(--waterline-deep);
        }
        .title site-active-title h1 {
          display: block;
          margin: 0;
          padding: 0;
          color: inherit;
          font-family: var(--waterline-font);
          font-size: clamp(3rem, 11vw, 10rem);
          font-weight: 800;
          line-height: 0.92;
          letter-spacing: -0.045em;
          text-wrap: balance;
          overflow-wrap: break-word;
        }
        .title site-active-title .title-wrapper {
          display: block;
        }

        /* the editor's button keeps clear of the bar and of the page's color */
        .operation-buttons-wrapper {
          position: relative;
          z-index: 1;
          margin-inline: max(5vw, 16px);
          top: var(--ddd-spacing-4);
        }
        .operation-buttons-wrapper:first-child {
          top: calc(var(--waterline-top) + 84px);
        }
        .operation-buttons-wrapper .btn {
          margin: 0;
          border-radius: var(--ddd-radius-xs);
          background-color: var(--waterline-paper);
          color: var(--waterline-ink);
        }

        #contentcontainer {
          max-width: none;
          margin: 0;
          padding: 0;
          background-color: var(--waterline-paper);
          color: var(--waterline-ink);
        }
        /* ordinary content keeps to a middle column; bands and openings take
           the room either side back. Padding, not a grid, because the editor
           carries a theme's padding into edit mode. The gutter is measured
           once the page is drawn (see _fit), this is close to it */
        #contentcontainer {
          --waterline-gutter: max(5vw, 16px, calc((100vw - 1240px) / 2));
        }
        #slot {
          max-width: none;
          margin: 0;
          padding: 0 var(--waterline-gutter);
        }
        #slot.plain {
          padding-block: clamp(48px, 8vw, 120px);
        }
        ::slotted(*) {
          font-family: var(--ddd-font-primary);
        }
        ::slotted(p),
        ::slotted(ul),
        ::slotted(ol) {
          max-width: 62ch;
          font-size: clamp(1.1rem, 1.5vw, 1.3rem);
          line-height: 1.55;
        }

        .section {
          padding: clamp(48px, 8vw, 120px) max(5vw, 16px);
          background-color: var(--waterline-deep);
          color: var(--ddd-theme-default-white);
        }
        .section > * {
          max-width: 1240px;
          margin-inline: auto;
        }
        .section h2 {
          margin-block: 0 var(--ddd-spacing-6);
          color: inherit;
          font-family: var(--waterline-font);
          font-size: clamp(1.4rem, 2.4vw, 2rem);
          font-weight: 800;
        }
        .section nav {
          flex-direction: column;
        }
        .section nav a:any-link {
          font-family: var(--waterline-font);
          padding: var(--ddd-spacing-4) 0;
          border-top: 2px solid currentColor;
          border-radius: 0;
          color: inherit;
          font-size: clamp(1.6rem, 4vw, 3.2rem);
          font-weight: 800;
          line-height: 1.05;
          letter-spacing: -0.03em;
          text-decoration: none;
          overflow-wrap: anywhere;
        }
        .section a:focus-visible {
          outline-color: currentColor;
        }

        footer {
          padding: clamp(64px, 10vw, 150px) max(5vw, 16px) var(--ddd-spacing-10);
          background-color: var(--waterline-bright);
          color: var(--waterline-deep);
          text-align: center;
        }
        footer .wide {
          max-width: 1240px;
          margin-inline: auto;
        }
        footer .name {
          font-family: var(--waterline-font);
          display: block;
          font-size: clamp(3rem, 13vw, 12rem);
          font-weight: 800;
          line-height: 0.9;
          letter-spacing: -0.05em;
          text-wrap: balance;
          overflow-wrap: anywhere;
        }
        .foot {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-8);
          max-width: 1240px;
          margin: clamp(48px, 8vw, 110px) auto 0;
          text-align: start;
          font-size: 16px;
        }
        .foot p {
          margin: 0;
        }
        .foot nav {
          flex-wrap: wrap;
          margin-inline: calc(-1 * var(--ddd-spacing-4));
        }
        .foot nav a {
          display: flex;
          align-items: center;
          min-height: 44px;
        }
        .foot a:any-link {
          color: inherit;
          font-weight: 400;
          text-decoration: underline;
        }
        .foot nav a[aria-current="page"]:any-link {
          font-weight: 800;
        }
        .foot site-region a:any-link {
          display: inline-flex;
          align-items: center;
          min-height: 44px;
          font-weight: 700;
        }
        @media (prefers-reduced-motion: reduce) {
          * {
            transition: none !important;
          }
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this.__systemChanged();
    globalThis.addEventListener(
      "design-system-active-changed",
      this.__systemChanged,
    );
    this.__waterlineDisposers.push(
      autorun(() => {
        this._readOutline();
      }),
      autorun(() => {
        this._active = toJS(store.activeItem);
        this._menuOpen = false;
      }),
      autorun(() => {
        this._readContent();
      }),
    );
  }
  disconnectedCallback() {
    globalThis.removeEventListener(
      "design-system-active-changed",
      this.__systemChanged,
    );
    this.__waterlineDisposers.forEach((dispose) => dispose());
    this.__waterlineDisposers = [];
    if (this.__sizeWatcher) {
      this.__sizeWatcher.disconnect();
      this.__sizeWatcher = null;
    }
    super.disconnectedCallback();
  }
  // haxtheweb/issues#3431: the first render, on the server too, has the
  // site's pages; the autoruns above keep them in sync after that
  _readStoreSnapshot() {
    super._readStoreSnapshot();
    untracked(() => {
      this._readOutline();
      this._active = toJS(store.activeItem);
      this._readContent();
    });
  }
  _readOutline() {
    const manifest = toJS(store.manifest);
    this._items =
      manifest && Array.isArray(manifest.items)
        ? manifest.items.filter((item) => item && inMenu(item))
        : [];
    this._siteTitle = toJS(store.siteTitle);
  }

  firstUpdated(changedProperties) {
    super.firstUpdated(changedProperties);
    const top = this.shadowRoot.querySelector("#haxcms-theme-top");
    this.HAXCMSThemeSettings.themeTop = top;
    this.HAXCMSThemeSettings.scrollTarget = top;
    this._watchSize();
  }
  updated(changedProperties) {
    super.updated(changedProperties);
    if (changedProperties.has("_items")) {
      this._fit();
    }
  }
  // the links fold behind a Menu button on a narrow screen, and whenever
  // they don't fit beside the site's name
  _watchSize() {
    if (this.__sizeWatcher || !globalThis.ResizeObserver) {
      return;
    }
    this.__sizeWatcher = new ResizeObserver(() => this._fit());
    this.__sizeWatcher.observe(this);
  }
  _fit() {
    const bar = this.shadowRoot && this.shadowRoot.querySelector("header");
    if (!bar) {
      return;
    }
    const width = this.clientWidth;
    this.shadowRoot
      .querySelector("#contentcontainer")
      .style.setProperty(
        "--waterline-gutter",
        `${Math.max(width * 0.05, 16, (width - 1240) / 2)}px`,
      );
    const nav = bar.querySelector("nav");
    const was = bar.classList.contains("compact");
    bar.classList.remove("compact");
    const compact =
      globalThis.innerWidth <= 960 || nav.scrollWidth > nav.clientWidth + 1;
    bar.classList.toggle("compact", was);
    this._compact = compact;
    if (!compact) {
      this._menuOpen = false;
    }
  }
  _toggleMenu() {
    this._menuOpen = !this._menuOpen;
  }
  _barKey(e) {
    if (e.key === "Escape" && this._menuOpen) {
      this._menuOpen = false;
      this.shadowRoot.querySelector(".menu").focus();
    }
  }
  // ordinary content that opens or fills a page needs room above and below;
  // bands bring their own
  _contentChanged(e) {
    const first = e.target
      .assignedElements()
      .find((el) => el.localName !== "page-break");
    this._plainStart = !!first && !first.localName.startsWith("waterline-");
  }
  // a page whose own content has the heading (an opening, usually) goes
  // without the title band
  _readContent() {
    const content = toJS(store.activeItemContent);
    this._ownHeading = !content || /<h1[\s>]/i.test(content);
  }

  _link(item) {
    const current = this._active && this._active.id === item.id;
    return html`<a
      href="${sanitizeURLValue(item.slug, "")}"
      aria-current="${current ? "page" : nothing}"
      >${item.title}</a
    >`;
  }
  render() {
    const top = this._items.filter((item) => !item.parent);
    const active = this._active;
    const inside = active
      ? this._items.filter((item) => item.parent === active.id)
      : [];
    const dim = this.editMode ? "edit-mode-active" : "";
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <div id="haxcms-theme-top"></div>
      <header
        class="${this._compact ? "compact" : ""}"
        part="${dim}"
        @keydown="${this._barKey}"
      >
        <div class="brand">
          <site-region name="header"></site-region>
          <haxcms-in-place class="name" address="site:title"
            ><a href="${sanitizeURLValue(store.homeLink, "")}"
              ><span data-in-place-text
                >${this._siteTitle || this.t.home}</span
              ></a
            ></haxcms-in-place
          >
        </div>
        <button
          class="menu"
          aria-expanded="${this._menuOpen}"
          aria-controls="main-menu"
          @click="${this._toggleMenu}"
        >
          <simple-icon-lite
            icon="${this._menuOpen ? "icons:close" : "icons:menu"}"
          ></simple-icon-lite
          >${this.t.menu}
        </button>
        <nav
          id="main-menu"
          class="${this._menuOpen ? "open" : ""}"
          aria-label="${this.t.mainNavigation}"
        >
          ${top.slice(1).map((item) => this._link(item))}
        </nav>
      </header>
      <main>
        ${
          active && !this._ownHeading
            ? html`<div class="title">
                ${
                  active.parent
                    ? html`<site-breadcrumb
                        part="page-breadcrumb"
                      ></site-breadcrumb>`
                    : ""
                }
                <site-active-title part="page-title"></site-active-title>
              </div>`
            : ""
        }
        ${this.HAXCMSRenderOperationButtons()}
        <article id="contentcontainer">
          <section id="slot" class="${this._plainStart ? "plain" : ""}">
            <slot @slotchange="${this._contentChanged}"></slot>
          </section>
        </article>
        ${
          inside.length > 0
            ? html`<div class="section" part="${dim}">
                <h2>${this.t.pagesInThisSection}</h2>
                <nav aria-label="${this.t.pagesInThisSection}">
                  ${inside.map((item) => this._link(item))}
                </nav>
              </div>`
            : ""
        }
      </main>
      <footer part="${dim}">
        <div class="wide">
          <site-region name="footerPrimary"></site-region>
          <haxcms-in-place class="name" address="site:title"
            ><span data-in-place-text>${this._siteTitle}</span></haxcms-in-place
          >
        </div>
        <div class="foot">
          <site-region name="footerSecondary"></site-region>
          <nav aria-label="${this.t.footerNavigation}">
            ${top.map((item) => this._link(item))}
          </nav>
        </div>
      </footer>
    `;
  }
}
globalThis.customElements.define(WaterlineTheme.tag, WaterlineTheme);
export { WaterlineTheme };
