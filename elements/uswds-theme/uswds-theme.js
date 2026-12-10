/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSReadingSettingsMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSReadingSettingsMixin.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { UswdsTokens } from "@haxtheweb/uswds-theme/lib/UswdsTokens.js";
import { UswdsDDDMap } from "@haxtheweb/uswds-theme/lib/UswdsDDDMap.js";
import { activateUswdsDesignSystem } from "@haxtheweb/uswds-theme/lib/UswdsDesignSystem.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/ui-components/site/site-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";

/**
 * `uswds-theme`
 * A HAXcms theme in the U.S. Web Design System layout (basic header, side
 * navigation, slim footer), built on the USWDS DDD bridge: every HAX block
 * reads --ddd-* tokens, which point at the USWDS palette while it is active.
 * An independent integration: it carries no official government banner,
 * seal or identifier.
 *
 * @title USWDS
 * @haxcms-theme-category Website, Course, Documentation, Organization
 * @haxcms-theme-description Public service or government-style sites that should follow the U.S. Web Design System, without official marks.
 * @haxcms-theme-layout Sidebar
 * @haxcms-theme-design-system USWDS
 * @haxcms-theme-priority 50
 * @demo demo/index.html
 * @element uswds-theme
 */
class UswdsTheme extends HAXCMSReadingSettingsMixin(
  HAXCMSThemeParts(DDDSuper(HAXCMSLitElementTheme)),
) {
  static get tag() {
    return "uswds-theme";
  }
  /**
   * Below this width the navigation overlays the page and starts closed
   * (sidebar-open). A page the server drew applies it before its first
   * paint (haxtheweb/issues#3431).
   */
  static get sidebarMediaQuery() {
    return "(max-width: 1024px)";
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        body {
          margin: 0;
          background-color: light-dark(#ffffff, #1b1b1b);
        }
      `,
    ];
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      toggleSiteMenu: "Toggle site menu",
      siteNavigation: "Site navigation",
      searchSite: "Search site",
      search: "Search",
      toggleDarkMode: "Toggle dark mode",
      pageNavigation: "Page navigation",
      menu: "Menu",
      close: "Close",
      primaryNavigation: "Primary navigation",
      footerNavigation: "Footer navigation",
      returnToTop: "Return to top",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/uswds-theme.en.json", import.meta.url).href + "/../",
    });
    this.HAXCMSThemeSettings.autoScroll = true;
    this.sidebarOpen = true;
    this._mobile = false;
    this.__themeDisposers = [];
    activateUswdsDesignSystem();
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-breadcrumb.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-button.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-modal.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-region.js"
    );
  }

  static get properties() {
    return {
      ...super.properties,
      sidebarOpen: { type: Boolean, reflect: true, attribute: "sidebar-open" },
      _mobile: { type: Boolean, state: true },
      _dark: { type: Boolean, state: true },
      _topItems: { type: Array, state: true },
      _currentTop: { type: String, state: true },
      /* the site's first page uses the USWDS landing page layout */
      landing: { type: Boolean, reflect: true },
    };
  }

  static get styles() {
    return [
      super.styles,
      UswdsTokens,
      UswdsDDDMap,
      css`
        :host([hidden]) {
          display: none;
        }
        a:focus-visible,
        button:focus-visible,
        simple-icon-button-lite:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset, 2px);
        }
        site-title {
          --site-title-link-text-decoration: none;
          --site-title-heading-margin: 0;
          --site-title-link-display: inline;
        }
        .layout {
          display: flex;
          align-items: flex-start;
        }
        .nav {
          position: sticky;
          overflow-y: auto;
          box-sizing: border-box;
        }
        :host(:not([sidebar-open])) .nav {
          display: none;
        }
        site-menu {
          height: auto;
          --site-menu-background-color: transparent;
          --site-menu-container-background-color: transparent;
          --map-menu-parent-background-color: transparent;
          /* parents carry the chevron at the start of the row */
          --map-menu-header-title-margin: var(--ddd-spacing-4);
          font-family: var(--ddd-font-navigation);
        }
        /* the footer sits beside main, not inside it, so it is the page's
           contentinfo landmark; .main-col keeps the layout main had */
        .main-col > main {
          display: block;
          flex: 1 0 auto;
          min-width: 0;
        }
        .main-col {
          flex: 1 1 auto;
          min-width: 0;
        }
        #slot {
          padding: 0;
        }
        .pager {
          display: flex;
          justify-content: space-between;
          gap: var(--ddd-spacing-4);
        }
        site-menu-button {
          --site-menu-button-link-decoration: none;
        }
        site-menu-button[disabled] {
          visibility: hidden;
        }
        :host([edit-mode]) .actions,
        :host([edit-mode]) .pager {
          opacity: 0.4;
          pointer-events: none;
        }
        @media (prefers-reduced-motion: reduce) {
          * {
            transition: none !important;
          }
        }

        :host {
          display: block;
          min-height: 100vh;
          color: light-dark(var(--usa-gray-90), var(--usa-white));
          background-color: light-dark(var(--usa-white), var(--usa-gray-90));
          font-family: var(--ddd-font-primary);
          --uswds-theme-header-height: 64px;
          --uswds-theme-nav-width: 280px;
          /* USWDS default theme roles; the chrome pairs them for dark mode */
          --uswds-theme-primary: light-dark(
            var(--usa-blue-vivid-60),
            var(--usa-blue-vivid-30)
          );
          --uswds-theme-primary-dark: light-dark(
            var(--usa-blue-warm-vivid-70),
            var(--usa-blue-10)
          );
          --uswds-theme-on-primary: light-dark(
            var(--usa-white),
            var(--usa-gray-90)
          );
          --uswds-theme-line: light-dark(
            var(--usa-gray-cool-10),
            var(--usa-gray-70)
          );
          --uswds-theme-muted: light-dark(
            var(--usa-gray-cool-60),
            var(--usa-gray-10)
          );
          --uswds-theme-band: light-dark(var(--usa-gray-5), var(--usa-gray-80));
        }
        .header {
          position: sticky;
          top: 0;
          z-index: 3;
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-4);
          min-height: var(--uswds-theme-header-height);
          padding: 0 var(--ddd-spacing-8);
          background-color: light-dark(var(--usa-white), var(--usa-gray-90));
          border-bottom: 1px solid var(--uswds-theme-line);
        }
        .brand {
          flex: 1 1 auto;
          min-width: 0;
        }
        /* usa-logo: header font (ui role), bold */
        site-title {
          --site-title-heading-font-size: var(--ddd-font-size-xs);
          --site-title-heading-font-weight: var(--ddd-font-weight-bold);
          --site-title-heading-font-family: var(--ddd-font-navigation);
          color: light-dark(var(--usa-gray-90), var(--usa-white));
        }
        .actions {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
        }
        /* Reading preferences (HAXCMSReadingSettingsMixin): the Aa button,
           in the header text colour */
        :host .reading-settings-btn {
          color: var(--uswds-theme-primary);
        }
        .icon-button {
          --simple-icon-width: 24px;
          --simple-icon-height: 24px;
          --simple-icon-button-border-radius: var(--ddd-radius-sm);
          --site-modal-icon-color: var(--uswds-theme-primary);
          color: var(--uswds-theme-primary);
        }
        simple-icon-button-lite.icon-button {
          width: 40px;
          height: 40px;
          border-radius: var(--ddd-radius-sm);
        }
        simple-icon-button-lite.icon-button:hover {
          background-color: var(--uswds-theme-band);
        }
        /* usa-menu-btn: a text button in primary, shown below desktop */
        .menu-btn {
          display: none;
          min-height: 40px;
          padding: 0 var(--ddd-spacing-4);
          border: 0;
          border-radius: 0;
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          color: var(--uswds-theme-on-primary);
          background-color: var(--uswds-theme-primary);
          cursor: pointer;
        }
        .menu-btn:hover {
          background-color: var(--uswds-theme-primary-dark);
        }
        /* usa-sidenav: current item bold, primary, with a bar on its start edge */
        .nav {
          top: var(--uswds-theme-header-height);
          flex: 0 0 var(--uswds-theme-nav-width);
          width: var(--uswds-theme-nav-width);
          height: calc(100vh - var(--uswds-theme-header-height));
          padding: var(--ddd-spacing-8) 0 var(--ddd-spacing-8)
            var(--ddd-spacing-8);
          background-color: light-dark(var(--usa-white), var(--usa-gray-90));
        }
        site-menu {
          --site-menu-color: var(--uswds-theme-muted);
          --site-menu-font-size: var(--ddd-font-size-4xs);
          --map-menu-container-padding: 0;
          --map-menu-gap: 0;
          --map-menu-item-border-radius: 0;
          --map-menu-item-a-color: var(--uswds-theme-muted);
          --map-menu-item-a-active-color: var(--uswds-theme-primary);
          --map-menu-item-a-active-background-color: transparent;
          --map-menu-item-active-item-color: var(--uswds-theme-primary);
          --map-menu-item-icon-active-color: var(--uswds-theme-primary);
          --map-menu-item-button-active-font-weight: var(
            --ddd-font-weight-bold
          );
          --map-menu-item-active-accent-width: 4px;
          --map-menu-item-active-accent-color: var(--uswds-theme-primary);
          --map-menu-font-weight: var(--ddd-font-weight-regular);
          /* usa-sidenav: a rule above each row, and one closing the list */
          --map-menu-item-divider: 1px solid var(--uswds-theme-line);
          border-bottom: 1px solid var(--uswds-theme-line);
        }
        .content {
          padding: var(--ddd-spacing-8) var(--ddd-spacing-8) 0;
          max-width: var(--uswds-theme-content-max-width, 880px);
          box-sizing: border-box;
        }
        site-breadcrumb {
          --site-breadcrumb-margin: 0 0 var(--ddd-spacing-4) 0;
          --site-breadcrumb-font-size: var(--ddd-font-size-4xs);
          --site-breadcrumb-color: var(--uswds-theme-primary);
          --site-breadcrumb-color-hover: var(--uswds-theme-primary-dark);
          --site-breadcrumb-last-color: light-dark(
            var(--usa-gray-90),
            var(--usa-white)
          );
          --site-breadcrumb-separator-color: var(--uswds-theme-muted);
        }
        /* headings take the serif heading role */
        site-active-title h1 {
          margin: 0 0 var(--ddd-spacing-6) 0;
          font-family: var(--ddd-font-secondary);
          font-size: var(--ddd-font-size-l);
          font-weight: var(--ddd-font-weight-bold);
          line-height: 1.2;
          color: light-dark(var(--usa-gray-90), var(--usa-white));
        }
        .pager {
          max-width: var(--uswds-theme-content-max-width, 880px);
          box-sizing: border-box;
          margin: var(--ddd-spacing-12) var(--ddd-spacing-8) 0;
          padding: var(--ddd-spacing-6) 0;
          border-top: 1px solid var(--uswds-theme-line);
        }
        site-menu-button {
          --site-menu-button-icon-fill-color: var(--uswds-theme-primary);
          --site-menu-button-link-color: var(--uswds-theme-primary);
          --site-menu-button-button-border-radius: var(--ddd-radius-sm);
          --site-menu-button-button-hover-background-color: var(
            --uswds-theme-band
          );
        }
        footer {
          margin-top: var(--ddd-spacing-12);
          font-size: var(--ddd-font-size-4xs);
        }
        /* usa-nav primary links: bold, current page in primary with a
           bar under it */
        .primary-nav {
          flex: 0 0 auto;
        }
        .primary-nav ul,
        .footer-primary ul {
          display: flex;
          flex-direction: row;
          flex-wrap: wrap;
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .primary-link {
          position: relative;
          display: inline-flex;
          align-items: center;
          min-height: var(--uswds-theme-header-height);
          padding: 0 var(--ddd-spacing-4);
          box-sizing: border-box;
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          color: var(--uswds-theme-muted);
          text-decoration: none;
        }
        .primary-link:hover,
        .primary-link.current {
          color: var(--uswds-theme-primary);
        }
        .primary-link:hover::after,
        .primary-link.current::after {
          content: "";
          position: absolute;
          left: var(--ddd-spacing-4);
          right: var(--ddd-spacing-4);
          bottom: 0;
          height: 4px;
          background-color: var(--uswds-theme-primary);
        }
        /* landing page: full width bands, no side navigation */
        @media (min-width: 1025px) {
          :host([landing]) .nav {
            display: none;
          }
        }
        /* the landing column is centered; page sections break out of it to
           run edge to edge */
        :host([landing]) .main-col {
          overflow-x: clip;
        }
        :host([landing]) .content {
          max-width: var(--uswds-theme-content-max-width, 880px);
          margin-inline: auto;
          padding-top: 0;
        }
        :host([landing]) site-breadcrumb,
        :host([landing]) .pager {
          display: none;
        }
        /* the hero carries the visible heading; the page title stays for
           screen readers */
        :host([landing]) site-active-title {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        /* landing bands: page sections run edge to edge, their content on
           the USWDS grid */
        :host([landing]) #slot ::slotted(page-section) {
          --page-section-content-width: 100%;
          --page-section-content-max-width: 1040px;
          --page-section-content-padding: 0 var(--ddd-spacing-8);
          --page-section-padding: var(--ddd-spacing-16) 0;
          margin-bottom: var(--ddd-spacing-12);
        }
        :host([landing]) #slot ::slotted(page-section),
        :host([landing]) #slot ::slotted(full-width-image) {
          margin-inline: calc(50% - 50vw);
        }
        /* usa-footer: return to top, a primary link band, a secondary band */
        footer {
          padding: 0;
          background-color: transparent;
        }
        .return-to-top {
          max-width: var(--uswds-theme-content-max-width, 880px);
          padding: var(--ddd-spacing-5) var(--ddd-spacing-8);
          box-sizing: border-box;
        }
        :host([landing]) .return-to-top {
          margin-inline: auto;
        }
        .return-to-top a {
          color: var(--uswds-theme-primary);
        }
        .footer-primary {
          padding: var(--ddd-spacing-4) var(--ddd-spacing-8);
          background-color: var(--uswds-theme-band);
        }
        .footer-link {
          display: inline-block;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-6)
            var(--ddd-spacing-2) 0;
          font-weight: var(--ddd-font-weight-bold);
          color: light-dark(var(--usa-gray-90), var(--usa-white));
        }
        .footer-secondary {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--ddd-spacing-4);
          padding: var(--ddd-spacing-8);
          background-color: light-dark(
            var(--usa-gray-cool-10),
            var(--usa-gray-cool-80)
          );
        }
        .footer-title {
          --site-title-heading-font-size: var(--ddd-font-size-xs);
          --site-title-heading-font-weight: var(--ddd-font-weight-bold);
        }
        @media (max-width: 1024px) {
          .menu-btn {
            display: inline-flex;
            align-items: center;
          }
          .primary-nav {
            display: none;
          }
          .nav {
            position: fixed;
            left: 0;
            z-index: 2;
            padding-right: var(--ddd-spacing-6);
            box-shadow: var(--ddd-boxShadow-lg);
          }
        }
        @media (max-width: 640px) {
          .header {
            padding: 0 var(--ddd-spacing-4);
          }
          .content,
          .return-to-top,
          .footer-primary,
          .footer-secondary {
            padding-left: var(--ddd-spacing-4);
            padding-right: var(--ddd-spacing-4);
          }
          :host([landing]) .content {
            padding-top: 0;
          }
          .pager {
            margin-left: var(--ddd-spacing-4);
            margin-right: var(--ddd-spacing-4);
          }
          .nav {
            width: min(var(--uswds-theme-nav-width), 85vw);
            padding-left: var(--ddd-spacing-4);
          }
          site-active-title h1 {
            font-size: var(--ddd-font-size-ml);
          }
        }
      `,
    ];
  }

  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <header class="header" part="header">
        <div class="brand">
          <site-title
            ?disabled="${this.editMode}"
            part="site-title"
          ></site-title>
        </div>
        ${this.renderPrimaryNav()} ${this.renderActions()}
        ${this.renderNavToggle()}
      </header>
      <div class="layout">
        ${this.renderNav()}
        <div class="main-col">
          <main class="haxcms-reading-page">
            <div class="content">
              <site-breadcrumb part="page-breadcrumb"></site-breadcrumb>
              <site-active-title part="page-title"></site-active-title>
              <article id="contentcontainer" class="ddd-reading">
                <section id="slot"><slot></slot></section>
              </article>
            </div>
            ${this.renderPager()}
          </main>
          <footer part="footer">
            <div class="return-to-top">
              <a href="#top" @click="${this._returnToTop}"
                >${this.t.returnToTop}</a
              >
            </div>
            <nav class="footer-primary" aria-label="${this.t.footerNavigation}">
              ${this.renderTopLinks("footer-link")}
            </nav>
            <div class="footer-secondary">
              <site-title
                ?disabled="${this.editMode}"
                class="footer-title"
              ></site-title>
              <site-region name="footerPrimary"></site-region>
            </div>
          </footer>
        </div>
      </div>
    `;
  }

  // top-level pages, as USWDS's primary navigation and footer links
  renderTopLinks(cls) {
    return html`<ul class="${cls}s">
      ${(this._topItems || []).map(
        (item) =>
          html`<li>
            <a
              class="${cls}${item.id === this._currentTop ? " current" : ""}"
              href="${item.slug}"
              aria-current="${item.id === this._currentTop ? "page" : "false"}"
              >${item.title}</a
            >
          </li>`,
      )}
    </ul>`;
  }

  renderPrimaryNav() {
    return html`<nav
      class="primary-nav"
      aria-label="${this.t.primaryNavigation}"
    >
      ${this.renderTopLinks("primary-link")}
    </nav>`;
  }

  _returnToTop(e) {
    e.preventDefault();
    globalThis.scrollTo({ top: 0 });
    const skip = this.shadowRoot.querySelector(".skip-link");
    if (skip) {
      skip.focus();
    }
  }

  renderNavToggle() {
    // usa-menu-btn: a text button, shown below the desktop breakpoint
    return html`<button
      class="menu-btn nav-toggle"
      aria-expanded="${this.sidebarOpen ? "true" : "false"}"
      aria-controls="nav"
      @click="${this.toggleSidebar}"
    >
      ${this.sidebarOpen && this._mobile ? this.t.close : this.t.menu}
    </button>`;
  }

  renderActions() {
    return html`<div class="actions">
      <site-modal
        class="icon-button"
        ?disabled="${this.editMode}"
        icon="icons:search"
        title="${this.t.searchSite}"
        button-label="${this.t.search}"
        part="search-btn"
      >
        <site-search></site-search>
      </site-modal>
      ${this.ReadingSettingsButton("left", "below")}
    </div>`;
  }

  renderNav() {
    return html`<div
      class="nav"
      id="nav"
      part="nav"
      ?inert="${!this.sidebarOpen}"
    >
      <nav aria-label="${this.t.siteNavigation}">
        <site-menu part="site-menu"></site-menu>
      </nav>
    </div>`;
  }

  renderPager() {
    return html`<nav class="pager" aria-label="${this.t.pageNavigation}">
      <site-menu-button type="prev" position="right"></site-menu-button>
      <site-menu-button type="next" position="left"></site-menu-button>
    </nav>`;
  }

  connectedCallback() {
    super.connectedCallback();
    this.__mq = globalThis.matchMedia(this.constructor.sidebarMediaQuery);
    this.__mqHandler = (e) => {
      this._mobile = e.matches;
      // below the breakpoint the navigation overlays the page, so start closed
      this.sidebarOpen = !e.matches;
    };
    this.__mq.addEventListener("change", this.__mqHandler);
    this.__mqHandler(this.__mq);
    this.__themeDisposers.push(
      autorun(() => {
        this._dark = !!toJS(store.darkMode);
      }),
    );
    this.__themeDisposers.push(
      autorun(() => {
        const manifest = toJS(store.manifest);
        const active = toJS(store.activeItem);
        const items = manifest && manifest.items ? manifest.items : [];
        this._topItems = items.filter(
          (i) =>
            !i.parent &&
            !(i.metadata && i.metadata.hideInMenu) &&
            !(i.metadata && i.metadata.published === false),
        );
        const ancestor = toJS(store.ancestorItem);
        this._currentTop = ancestor ? ancestor.id : active ? active.id : "";
        const first = items.find((i) => typeof i.id !== "undefined");
        this.landing = !!(active && first && active.id === first.id);
      }),
    );
    this.__themeDisposers.push(
      autorun(() => {
        // close the overlay navigation after navigating on small screens
        toJS(store.activeId);
        if (this._mobile) {
          this.sidebarOpen = false;
        }
      }),
    );
  }

  disconnectedCallback() {
    if (this.__mq) {
      this.__mq.removeEventListener("change", this.__mqHandler);
    }
    this.__themeDisposers.forEach((dispose) => dispose());
    this.__themeDisposers = [];
    super.disconnectedCallback();
  }

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  toggleDarkMode() {
    store.darkMode = !store.darkMode;
  }
}
globalThis.customElements.define(UswdsTheme.tag, UswdsTheme);
export { UswdsTheme };
