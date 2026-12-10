/**
 * Copyright 2025 The Pennsylvania State University
 * Copyright 2025 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-button.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-breadcrumb.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-modal.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-top-menu.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-content.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";

/**
 * @title Design docs
 * `Inspired by Figma documentation for HAXcms`
 *
 * @demo index.html
 * @haxcms-theme-category Website, Documentation
 * @haxcms-theme-description Design system or style guide documentation in the style of Figma's docs, with a top menu and a contents panel.
 * @haxcms-theme-layout Sidebar
 * @haxcms-theme-inspired-by Figma
 * @element haxma-theme
 */
export class HaxmaTheme extends I18NMixin(
  HAXCMSThemeParts(DDDSuper(HAXCMSLitElementTheme)),
) {
  static get tag() {
    return "haxma-theme";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      closeNavigationMenu: "Close navigation menu",
      primary: "Primary",
      search: "Search",
      toggleNavigation: "Toggle navigation",
      mobile: "Mobile",
      closeNavigation: "Close navigation",
      page: "Page",
      previousArrow: "← Previous",
      nextArrow: "Next →",
      inThisArticle: "In this article",
      defaultSiteDescription: "Empowering web creation through HAX",
      siteNavigation: "Site Navigation",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/haxma-theme.en.json", import.meta.url).href + "/../",
    });
    this._items = [];
    this.activeItem = {};
    this.manifest = {};
    this.mobileNavOpen = false;
    this.searchOpen = false;
    this.nextPage = "";
    this.prevPage = "";
    this.__disposer = this.__disposer || [];
    // Set up reactivity to HAXcms store
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          this.manifest = _mobx_val_0;
        });
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeItem);
        Promise.resolve().then(() => {
          this.activeItem = _mobx_val_0;
        });
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(
          store.manifest && store.manifest.items ? store.manifest.items : [],
        );
        Promise.resolve().then(() => {
          this._items = _mobx_val_0;
        });
      }),
    );
  }

  // Lit reactive properties
  static get properties() {
    return {
      ...super.properties,
      _items: { type: Array },
      activeItem: { type: Object },
      manifest: { type: Object },
      mobileNavOpen: {
        type: Boolean,
        reflect: true,
        attribute: "mobile-nav-open",
      },
      searchOpen: { type: Boolean, reflect: true, attribute: "search-open" },
      nextPage: { type: String },
      prevPage: { type: String },
    };
  }

  // Global styles that affect the entire document
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("haxma-theme", "start"),
      css`
        :root {
          /* DDD migration: exact / near-exact token remaps. The haxma-primary
             pair and haxma-text stay raw because DDD has no indigo-family
             token and no near-exact neutral step for #545454. Dark-mode
             neutrals are also raw hex: DDD has no dark-specific neutral
             ramp, and these must NOT be sourced from simple-colors grey
             tokens, which are a fixed light ramp that never inverts for
             this theme and previously left dark mode resolving to
             near-light backgrounds with near-black text. */
          color-scheme: light dark;
          --haxma-primary: #5551ff;
          --haxma-primary-hover: #4942e6;
          --haxma-text: #545454;
          --haxma-text-dark: var(--ddd-theme-default-black, #000000);
          --haxma-bg: var(--ddd-theme-default-white, #ffffff);
          --haxma-border: var(--ddd-theme-default-limestoneLight, #e5e7eb);
          --haxma-border-light: var(
            --ddd-theme-default-limestoneMaxLight,
            #f3f4f6
          );
          --haxma-nav-height: var(--ddd-spacing-18, 72px);
        }

        body {
          margin: 0;
          padding: 0;
          font-family:
            -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial,
            sans-serif;
          background-color: var(--haxma-bg);
          color: var(--haxma-text);
          line-height: 1.6;
        }

        body.dark-mode {
          background-color: #1a1a1a;
          color: #e5e5e5;
          --haxma-primary: #8b88ff;
          --haxma-primary-hover: #a5a2ff;
          --haxma-bg: #1a1a1a;
          --haxma-text: #e5e5e5;
          --haxma-text-dark: var(--ddd-theme-default-white, #ffffff);
          --haxma-border: #404040;
          --haxma-border-light: var(--ddd-theme-default-coalyGray, #262626);
        }

        @media (prefers-color-scheme: dark) {
          body:not(.light-mode) {
            background-color: #1a1a1a;
            color: #e5e5e5;
            --haxma-primary: #8b88ff;
            --haxma-primary-hover: #a5a2ff;
            --haxma-bg: #1a1a1a;
            --haxma-text: #e5e5e5;
            --haxma-text-dark: var(--ddd-theme-default-white, #ffffff);
            --haxma-border: #404040;
            --haxma-border-light: var(--ddd-theme-default-coalyGray, #262626);
          }
        }
      `,
    ];
  }

  // Lit scoped styles
  static get styles() {
    return [
      super.styles,
      DDDReadingSurface,
      css`
        /* reading pass adjustments for this theme */
        .ddd-reading {
          --ddd-theme-measure: var(--ddd-content-width-md);
        }
      `,
      css`
        :host {
          display: block;
          min-height: 100vh;
          background-color: var(--haxma-bg);
          font-family:
            -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial,
            sans-serif;
          line-height: 1.6;
          color-scheme: light;
          --haxma-primary: #5551ff;
          --haxma-primary-hover: #4942e6;
          --haxma-text: #545454;
          --haxma-text-dark: var(--ddd-theme-default-black, #000000);
          --haxma-bg: var(--ddd-theme-default-white, #ffffff);
          --haxma-border: var(--ddd-theme-default-limestoneLight, #e5e7eb);
          --haxma-border-light: var(
            --ddd-theme-default-limestoneMaxLight,
            #f3f4f6
          );
          --haxma-nav-height: var(--ddd-spacing-18, 72px);
        }

        :host([dark-mode]) {
          color-scheme: dark;
          background-color: #1a1a1a;
          --haxma-primary: #8b88ff;
          --haxma-primary-hover: #a5a2ff;
          --haxma-bg: #1a1a1a;
          --haxma-text: #e5e5e5;
          --haxma-text-dark: var(--ddd-theme-default-white, #ffffff);
          --haxma-border: #404040;
          --haxma-border-light: var(--ddd-theme-default-coalyGray, #262626);
        }

        .app-container {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          overflow-x: hidden;
        }

        /* Header styles */
        .site-header {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          z-index: 50;
          background-color: var(--haxma-bg);
          border-bottom: 1px solid var(--haxma-border);
          height: var(--haxma-nav-height);
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        /* Adjust header position when user is logged in */
        :host([is-logged-in]) .site-header {
          top: 56px;
        }

        .header-nav {
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: 100%;
          padding: 0 var(--ddd-spacing-4);
          max-width: 1400px;
          margin: 0 auto;
          min-width: 0;
        }

        @media (min-width: 768px) {
          .header-nav {
            padding: 0 var(--ddd-spacing-8);
          }
        }

        .nav-brand {
          display: flex;
          align-items: center;
          text-decoration: none;
          color: var(--haxma-text-dark);
          font-weight: 700;
          font-size: 1.2rem;
          min-width: 0;
          flex-shrink: 1;
          overflow: hidden;
        }

        .nav-brand span {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        @media (min-width: 768px) {
          .nav-brand {
            font-size: 1.5rem;
          }
        }

        .nav-brand:hover {
          color: var(--haxma-primary);
        }

        /* Top navigation menu */
        .nav-menu {
          display: none;
          align-items: center;
          gap: var(--ddd-spacing-8);
        }

        @media (min-width: 768px) {
          .nav-menu {
            display: flex;
          }
        }

        .nav-menu site-top-menu {
          --site-top-menu-bg: transparent;
          --site-top-menu-link-color: var(--haxma-text);
          --site-top-menu-link-active-color: var(--haxma-primary);
          --site-top-menu-item-active-background-color: transparent;
          --site-top-menu-border-color: transparent;
          --site-top-menu-container-padding: 0;
        }

        /* Header controls */
        .header-controls {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-4);
        }

        .search-button {
          --site-modal-button-background-color: var(--haxma-border-light);
          --site-modal-button-border: 1px solid var(--haxma-border);
          --site-modal-button-border-radius: 0.5rem;
          --site-modal-button-padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          --site-modal-button-font-size: 0.875rem;
          --site-modal-button-color: var(--haxma-text);
        }

        .search-button:hover {
          --site-modal-button-background-color: var(--haxma-border);
        }

        .mobile-menu-btn {
          display: block;
          padding: var(--ddd-spacing-2);
          background: transparent;
          border: none;
          cursor: pointer;
          color: var(--haxma-text);
        }

        @media (min-width: 768px) {
          .mobile-menu-btn {
            display: none;
          }
        }

        .mobile-menu-btn:hover {
          color: var(--haxma-primary);
        }

        /* Mobile overlay */
        .mobile-nav-overlay {
          display: block;
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          padding: 0;
          border: 0;
          cursor: pointer;
          appearance: none;
          background-color: rgba(0, 0, 0, 0.5);
          z-index: 40;
          opacity: 0;
          visibility: hidden;
          transition:
            opacity var(--ddd-duration-normal, 0.3s) ease,
            visibility var(--ddd-duration-normal, 0.3s) ease;
        }

        :host([mobile-nav-open]) .mobile-nav-overlay {
          opacity: 1;
          visibility: visible;
        }

        @media (min-width: 768px) {
          .mobile-nav-overlay {
            display: none;
          }
        }

        /* Mobile navigation */
        .mobile-nav {
          position: fixed;
          top: var(--haxma-nav-height);
          left: -100%;
          width: 80%;
          max-width: 300px;
          height: calc(100vh - var(--haxma-nav-height));
          background-color: var(--haxma-bg);
          border-right: 1px solid var(--haxma-border);
          transition: left var(--ddd-duration-normal, 0.3s) ease;
          overflow-y: auto;
          z-index: 45;
          padding: var(--ddd-spacing-4);
        }

        :host([is-logged-in]) .mobile-nav {
          top: calc(var(--haxma-nav-height) + 56px);
          height: calc(100vh - var(--haxma-nav-height) - 56px);
        }

        :host([mobile-nav-open]) .mobile-nav {
          left: 0;
        }

        @media (min-width: 768px) {
          .mobile-nav {
            display: none;
          }
        }

        .mobile-close-btn {
          display: block;
          margin-left: auto;
          padding: var(--ddd-spacing-2);
          background: transparent;
          border: none;
          cursor: pointer;
          color: var(--haxma-text);
          margin-bottom: var(--ddd-spacing-4);
        }

        /* Main content layout */
        .main-content {
          flex: 1;
          display: flex;
          margin-top: var(--haxma-nav-height);
          min-height: calc(100vh - var(--haxma-nav-height));
          min-width: 0;
        }

        :host([is-logged-in]) .main-content {
          margin-top: calc(var(--haxma-nav-height) + 56px);
          min-height: calc(100vh - var(--haxma-nav-height) - 56px);
        }

        .content-area {
          flex: 1;
          max-width: 1000px;
          padding: var(--ddd-spacing-4);
          overflow-x: hidden;
          min-width: 0;
        }

        @media (min-width: 768px) {
          .content-area {
            padding: var(--ddd-spacing-8);
          }
        }

        .sidebar-toc {
          width: 280px;
          padding: var(--ddd-spacing-8) var(--ddd-spacing-4);
          border-left: 1px solid var(--haxma-border);
          background-color: var(--haxma-bg);
          display: none;
          position: relative;
          align-self: flex-start;
        }

        @media (min-width: 768px) {
          .sidebar-toc {
            display: block;
          }
        }

        .toc-title {
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--haxma-text);
          margin-bottom: var(--ddd-spacing-4);
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
        }

        site-menu {
          display: flex;
        }

        site-menu-content {
          --site-menu-content-background-color: transparent;
          --site-menu-content-link-color: var(--haxma-text);
          --site-menu-content-link-active-color: var(--haxma-primary);
          --site-menu-content-border-color: var(--haxma-border);
          font-size: 0.875rem;
          position: sticky;
          max-height: calc(100vh - var(--haxma-nav-height) - 4rem);
          overflow-y: auto;
          background-color: var(--haxma-bg);
          position: fixed;
          top: 20vh;
        }

        :host([is-logged-in]) site-menu-content {
          top: calc(20vh + 56px);
          max-height: calc(100vh - var(--haxma-nav-height) - 56px - 4rem);
        }

        /* Breadcrumbs */
        .breadcrumb-area {
          margin-bottom: var(--ddd-spacing-4);
        }

        site-breadcrumb {
          --site-breadcrumb-color: var(--haxma-text);
          --site-breadcrumb-active-color: var(--haxma-primary);
          --site-breadcrumb-separator-color: var(--haxma-border);
          font-size: 0.875rem;
        }

        /* Article header */
        .article-header {
          margin-bottom: var(--ddd-spacing-8);
        }

        .article-header h1 {
          color: var(--haxma-text-dark);
          font-size: 2.5rem;
          font-weight: 700;
          margin: var(--ddd-spacing-4) 0;
          line-height: 1.2;
        }

        @media (max-width: 768px) {
          .article-header h1 {
            font-size: 2rem;
            margin: var(--ddd-spacing-2) 0;
          }
        }

        /* Article content */
        .article-content {
          color: var(--haxma-text);
          font-size: 1rem;
          line-height: 1.7;
        }

        .article-content h2,
        .article-content h3,
        .article-content h4 {
          color: var(--haxma-text-dark);
          margin: var(--ddd-spacing-8) 0 var(--ddd-spacing-4) 0;
        }

        /* Page navigation */
        .page-navigation {
          display: flex;
          justify-content: space-between;
          margin-top: var(--ddd-spacing-12);
          padding-top: var(--ddd-spacing-8);
          border-top: 1px solid var(--haxma-border);
          gap: var(--ddd-spacing-4);
        }

        .nav-item {
          flex: 1;
          max-width: 300px;
        }

        .nav-link {
          display: block;
          padding: var(--ddd-spacing-4);
          text-decoration: none;
          color: var(--haxma-text);
          border: 1px solid var(--haxma-border);
          border-radius: 0.5rem;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        .nav-link:hover {
          border-color: var(--haxma-primary);
          background-color: var(--haxma-border-light);
        }

        .nav-direction {
          font-size: 0.875rem;
          color: var(--haxma-primary);
          font-weight: 600;
          margin-bottom: var(--ddd-spacing-1);
        }

        .nav-title {
          font-weight: 500;
          color: var(--haxma-text-dark);
        }

        /* Footer */
        .site-footer {
          background-color: var(--haxma-bg);
          border-top: 1px solid var(--haxma-border);
          padding: var(--ddd-spacing-8) var(--ddd-spacing-4);
          margin-top: auto;
          overflow-x: hidden;
          z-index: 10;
        }

        @media (min-width: 768px) {
          .site-footer {
            padding: var(--ddd-spacing-12) var(--ddd-spacing-8);
          }
        }

        .footer-content {
          max-width: 1400px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 1fr;
          gap: var(--ddd-spacing-8);
          padding: 0 var(--ddd-spacing-4);
        }

        @media (min-width: 768px) {
          .footer-content {
            grid-template-columns: 1fr 3fr;
            padding: 0 var(--ddd-spacing-8);
          }
        }

        .footer-brand {
          margin-bottom: var(--ddd-spacing-8);
        }

        @media (min-width: 768px) {
          .footer-brand {
            margin-bottom: 0;
          }
        }

        .brand-title {
          font-size: 1.5rem;
          font-weight: 700;
          color: var(--haxma-text-dark);
          margin-bottom: var(--ddd-spacing-2);
        }

        .brand-description {
          color: var(--haxma-text);
          font-size: 0.875rem;
        }

        .footer-section h3 {
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--haxma-text-dark);
          margin-bottom: var(--ddd-spacing-4);
        }

        .footer-page-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: var(--ddd-spacing-2);
          word-break: break-word;
        }

        @media (min-width: 480px) {
          .footer-page-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }

        @media (min-width: 768px) {
          .footer-page-grid {
            grid-template-columns: repeat(4, 1fr);
          }
        }

        @media (min-width: 1024px) {
          .footer-page-grid {
            grid-template-columns: repeat(5, 1fr);
          }
        }

        .footer-page-link {
          color: var(--haxma-text);
          text-decoration: none;
          font-size: 0.875rem;
          transition: color 0.2s;
          padding: var(--ddd-spacing-1) 0;
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        /* a logged-in person gets each page's title in place; the wrapper
           keeps the grid cell and the link's ellipsis */
        .footer-page-grid haxcms-in-place[available] {
          display: block;
          min-width: 0;
        }

        .footer-page-link:hover {
          color: var(--haxma-primary);
        }

        /* Keyboard focus indicators (WCAG 2.4.7) */
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .nav-link:focus-within {
          outline: 2px solid var(--haxma-primary);
          outline-offset: 2px;
        }

        /* HAX button styling for better visibility when logged in */
        :host([is-logged-in]) haxcms-button-add,
        :host([is-logged-in]) simple-icon-button[part="edit-mode-active"] {
          --simple-icon-button-color: var(--haxma-primary);
          --simple-icon-button-background-color: var(--haxma-border-light);
          --simple-icon-button-border-color: var(--haxma-border);
        }

        :host([is-logged-in]) haxcms-button-add:hover,
        :host([is-logged-in])
          simple-icon-button[part="edit-mode-active"]:hover {
          --simple-icon-button-color: var(--haxma-bg);
          --simple-icon-button-background-color: var(--haxma-primary);
        }
      `,
    ];
  }

  // Helper methods for navigation and search
  toggleMobileNav() {
    this.mobileNavOpen = !this.mobileNavOpen;
  }

  closeMobileNav() {
    this.mobileNavOpen = false;
  }

  toggleSearch() {
    this.searchOpen = !this.searchOpen;
  }

  toggleDarkMode() {
    store.darkMode = !store.darkMode;
  }

  __prevPageLabelChanged(e) {
    this.prevPage = e.detail.value;
  }

  __nextPageLabelChanged(e) {
    this.nextPage = e.detail.value;
  }

  firstUpdated(changedProperties) {
    super.firstUpdated(changedProperties);
    this.HAXCMSThemeSettings.themeTop =
      this.shadowRoot.querySelector(".main-content");
    this.HAXCMSThemeSettings.scrollTarget =
      this.shadowRoot.querySelector(".main-content");
  }
  // Lit render the HTML
  render() {
    const manifest = this.manifest || {};
    const metadata = manifest.metadata || {};
    const site = metadata.site || {};
    // the site's title, not its machine name (site.name is the folder slug)
    const siteTitle = manifest.title || site.name;
    return html`
      <div class="app-container">
        <!-- Mobile nav overlay -->
        <button
          class="mobile-nav-overlay"
          type="button"
          @click="${this.closeMobileNav}"
          aria-label="${this.t.closeNavigationMenu}"
        ></button>

        <!-- Fixed Header -->
        <header class="site-header">
          <!-- skip link first, inside a landmark so nothing sits outside one -->
          <a class="skip-link" href="#contentcontainer"
            >${this.t.skipToContent}</a
          >
          <nav class="header-nav" aria-label="${this.t.primary}">
            <!-- Brand/Logo -->
            <a href="" class="nav-brand">
              <span>${siteTitle || "HAXma"}</span>
            </a>

            <!-- Desktop Navigation Menu -->
            <div class="nav-menu">
              <site-top-menu></site-top-menu>
            </div>

            <!-- Header Controls -->
            <div class="header-controls">
              <!-- Search -->
              <site-modal
                title="${this.t.search}"
                @click="${this.toggleSearch}"
                button-label="${this.t.search}"
                icon="search"
                position="bottom"
                class="search-button"
              >
                <site-search></site-search>
              </site-modal>

              <!-- Mobile Menu Button -->
              <button
                class="mobile-menu-btn"
                @click="${this.toggleMobileNav}"
                aria-label="${this.t.toggleNavigation}"
              >
                <svg
                  fill="none"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M4 6h16M4 12h16M4 18h16"
                  ></path>
                </svg>
              </button>
            </div>
          </nav>
        </header>

        <!-- Mobile Navigation -->
        <nav
          class="mobile-nav"
          aria-label="${this.t.mobile}"
          ?inert="${!this.mobileNavOpen}"
        >
          <button
            class="mobile-close-btn"
            @click="${this.closeMobileNav}"
            aria-label="${this.t.closeNavigation}"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
          <site-menu></site-menu>
        </nav>

        <!-- Main Content -->
        <div class="main-content">
          <main class="content-area">
            <!-- Breadcrumbs -->
            <div class="breadcrumb-area">
              <site-breadcrumb></site-breadcrumb>
            </div>

            <!-- Article Header -->
            <div class="article-header">
              <site-active-title></site-active-title>
            </div>

            <!-- Article Content -->
            <div class="article-content">
              <!-- Required HAXcms content container -->
              <div id="contentcontainer" class="ddd-reading" tabindex="-1">
                <div id="slot">
                  <slot></slot>
                </div>
              </div>
            </div>

            <!-- Page Navigation -->
            <nav class="page-navigation" aria-label="${this.t.page}">
              <div class="nav-item">
                <site-menu-button
                  type="prev"
                  position="top"
                  class="nav-link"
                  @label-changed="${this.__prevPageLabelChanged}"
                >
                  ${
                    this.prevPage
                      ? html`
                          <div class="nav-direction">
                            ${this.t.previousArrow}
                          </div>
                          <div class="nav-title">${this.prevPage}</div>
                        `
                      : ""
                  }
                </site-menu-button>
              </div>

              <div class="nav-item">
                <site-menu-button
                  type="next"
                  position="top"
                  class="nav-link"
                  @label-changed="${this.__nextPageLabelChanged}"
                >
                  ${
                    this.nextPage
                      ? html`
                          <div class="nav-direction">${this.t.nextArrow}</div>
                          <div class="nav-title">${this.nextPage}</div>
                        `
                      : ""
                  }
                </site-menu-button>
              </div>
            </nav>
          </main>

          <!-- Table of Contents Sidebar -->
          <aside class="sidebar-toc">
            <div class="toc-title" role="heading" aria-level="2">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <line x1="8" y1="6" x2="21" y2="6"></line>
                <line x1="8" y1="12" x2="21" y2="12"></line>
                <line x1="8" y1="18" x2="21" y2="18"></line>
                <line x1="3" y1="6" x2="3.01" y2="6"></line>
                <line x1="3" y1="12" x2="3.01" y2="12"></line>
                <line x1="3" y1="18" x2="3.01" y2="18"></line>
              </svg>
              ${this.t.inThisArticle}
            </div>
            <site-menu-content></site-menu-content>
          </aside>
        </div>

        <!-- Footer -->
        <footer class="site-footer">
          <div class="footer-content">
            <!-- Brand Section -->
            <div class="footer-brand">
              <div class="brand-title">
                <haxcms-in-place address="site:title"
                  ><span data-in-place-text
                    >${siteTitle || "HAXma"}</span
                  ></haxcms-in-place
                >
              </div>
              <div class="brand-description">
                <haxcms-in-place address="site:description"
                  ><span data-in-place-text
                    >${
                      manifest.description || this.t.defaultSiteDescription
                    }</span
                  ></haxcms-in-place
                >
              </div>
            </div>

            <!-- Generated Site Links -->
            <div class="footer-section">
              <h3>${this.t.siteNavigation}</h3>
              <div class="footer-page-grid">
                ${this._items.map(
                  (item) => html`
                    <haxcms-in-place address="page:title:${item.id}"
                      ><a href="${item.slug}" class="footer-page-link"
                        ><span data-in-place-text>${item.title}</span></a
                      ></haxcms-in-place
                    >
                  `,
                )}
              </div>
            </div>
          </div>
        </footer>
      </div>
    `;
  }
}

globalThis.customElements.define(HaxmaTheme.tag, HaxmaTheme);
