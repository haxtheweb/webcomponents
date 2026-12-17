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
import { HAXCMSReadingSettingsMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSReadingSettingsMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/ui-components/site/site-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-button.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-modal.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";

/**
 * @title Space Book
 * `SpaceBook theme inspired by 11ty SpaceBook theme for HAXcms`
 *
 * @demo index.html
 * @haxcms-theme-category Website, Documentation
 * @haxcms-theme-description Project documentation with a left menu and an updated date on each page, in the spirit of 11ty SpaceBook.
 * @haxcms-theme-layout Sidebar
 * @haxcms-theme-inspired-by 11ty
 * @haxcms-theme-inspired-by-theme SpaceBook
 * @element spacebook-theme
 */
export class SpacebookTheme extends HAXCMSReadingSettingsMixin(
  HAXCMSThemeParts(DDDSuper(HAXCMSLitElementTheme)),
) {
  static get tag() {
    return "spacebook-theme";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      closeNavigationMenu: "Close navigation menu",
      main: "Main",
      siteTitle: "Site Title",
      search: "Search",
      toggleDarkMode: "Toggle dark mode",
      showNavigation: "Show navigation",
      siteNavigation: "Site navigation",
      closeNavigation: "Close navigation",
      updated: "Updated",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/spacebook-theme.en.json", import.meta.url).href +
        "/../",
    });
    this._items = [];
    this.activeItem = {};
    this.manifest = {};
    this.mobileNavOpen = false;
    this.searchOpen = false;
    this.nextPageTitle = "";
    this.prevPageTitle = "";
    this.homeLink = "";
    this.__onKeydown = this._handleKeydown.bind(this);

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

    // gets site title and home link for site-title
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.homeLink);
        Promise.resolve().then(() => {
          this.homeLink = _mobx_val_0;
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
      homeLink: { type: String },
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
      dddReadingProse("spacebook-theme", "start"),
      css`
        :root {
          /* Round 8 DDD gray remap: the Tailwind neutral scale now resolves
             through DDD tokens (limestone family, SimpleColors neutral ramp
             and coalyGray) with the original Tailwind hex kept as the
             fallback when the design system vars are not loaded. The
             SimpleColors grey ramp runs grey-1 (#fff) to grey-12 (#000), so
             each slot maps to the ramp step closest to its Tailwind hex. */
          --spacebook-theme-bg-white: var(--ddd-theme-default-white);
          --spacebook-theme-bg-gray-50: var(--ddd-theme-default-white, #f9fafb);
          --spacebook-theme-bg-gray-100: var(
            --ddd-theme-default-limestoneMaxLight,
            #f3f4f6
          );
          --spacebook-theme-bg-gray-200: var(
            --ddd-theme-default-limestoneLight,
            #e5e7eb
          );
          --spacebook-theme-bg-gray-800: var(
            --ddd-theme-default-coalyGray,
            #1f2937
          );
          --spacebook-theme-bg-gray-900: var(
            --simple-colors-default-theme-grey-11,
            #111827
          );
          --spacebook-theme-text-gray-300: var(
            --simple-colors-default-theme-grey-4,
            #d1d5db
          );
          --spacebook-theme-text-gray-400: var(
            --ddd-theme-default-limestoneGray,
            #9ca3af
          );
          --spacebook-theme-text-gray-500: var(
            --simple-colors-default-theme-grey-7,
            #6b7280
          );
          --spacebook-theme-text-gray-600: var(
            --simple-colors-default-theme-grey-8,
            #4b5563
          );
          --spacebook-theme-text-gray-700: var(
            --simple-colors-default-theme-grey-9,
            #374151
          );
          --spacebook-theme-text-gray-800: var(
            --ddd-theme-default-coalyGray,
            #1f2937
          );
          --spacebook-theme-text-gray-900: var(
            --simple-colors-default-theme-grey-11,
            #111827
          );
          --spacebook-theme-border-gray-100: var(
            --ddd-theme-default-limestoneMaxLight,
            #f3f4f6
          );
          --spacebook-theme-border-gray-200: var(
            --ddd-theme-default-limestoneLight,
            #e5e7eb
          );
          --spacebook-theme-border-gray-700: var(
            --simple-colors-default-theme-grey-8,
            #4b5563
          );
          --spacebook-theme-border-gray-800: var(
            --ddd-theme-default-coalyGray,
            #1f2937
          );
          --page-break-menu-button-right: auto;
        }

        body {
          margin: 0;
          padding: 0;
          font-family:
            system-ui,
            -apple-system,
            "Segoe UI",
            Roboto,
            Helvetica,
            Arial,
            sans-serif;
          background-color: var(--spacebook-theme-bg-white);
          color: var(--spacebook-theme-text-gray-900);
        }

        body.dark-mode {
          background-color: var(--spacebook-theme-bg-gray-900);
          color: var(--spacebook-theme-text-gray-300);
        }

        @media (prefers-color-scheme: dark) {
          body:not(.light-mode) {
            background-color: var(--spacebook-theme-bg-gray-900);
            color: var(--spacebook-theme-text-gray-300);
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
        #slot {
          padding-block-start: var(--ddd-spacing-8);
        }
      `,
      css`
        :host {
          display: block;
          min-height: 100vh;
          color-scheme: light;
          background-color: var(--spacebook-theme-bg-white, #ffffff);
          color: var(--spacebook-theme-text-gray-900, #111827);
          font-family:
            system-ui,
            -apple-system,
            "Segoe UI",
            Roboto,
            Helvetica,
            Arial,
            sans-serif;
          line-height: 1.5;
        }

        /* Keyboard focus indicators (WCAG 2.4.7 Focus visible, 2.4.11 Focus not obscured) */
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }

        /* Full-screen overlay: use a high-contrast inset outline (currentColor would be lost at the viewport edge) */
        .mobile-nav-overlay:focus-visible {
          outline: 2px solid var(--ddd-theme-default-white, #ffffff);
          outline-offset: -2px;
        }

        :host([dark-mode]) {
          color-scheme: dark;
          background-color: var(--spacebook-theme-bg-gray-900);
        }

        .app-container {
          min-height: 100vh;
          background-color: var(--spacebook-theme-bg-white);
        }

        :host([dark-mode]) .app-container {
          background-color: var(--spacebook-theme-bg-gray-900);
        }

        /* Header styles */
        .site-header {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          z-index: 10;
          transition:
            background-color var(--ddd-duration-normal, 0.3s) ease-in-out,
            border-color var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        /* Adjust header position when user is logged in to accommodate HAX editing bar */
        :host([is-logged-in]) .site-header {
          top: 56px;
        }

        :host([dark-mode]) .site-header {
          background-color: transparent;
          border-bottom-color: transparent;
        }

        .header-nav {
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: 4rem;
          padding: 0.5rem 1rem;
          min-width: 0;
        }

        .header-content {
          display: none;
          flex: 1;
          min-width: 0;
          padding: 0;
          margin-right: 1rem;
        }

        @media (min-width: 768px) {
          .header-content {
            display: block;
          }
        }

        .site-title-link {
          display: flex;
          align-items: center;
          text-decoration: none;
          color: var(--spacebook-theme-text-gray-800, #1f2937);
          font-weight: 700;
          min-width: 0;
          overflow: hidden;
        }

        .site-title-link:hover {
          color: var(--spacebook-theme-text-gray-800, #1f2937);
        }

        :host([dark-mode]) .site-title-link,
        :host([dark-mode]) .site-title {
          color: var(--spacebook-theme-text-gray-300);
        }

        .site-title {
          font-size: 1.25rem;
          line-height: 1.75rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          color: var(--spacebook-theme-text-gray-800, #1f2937);
        }

        .site-subtitle {
          display: block;
          margin-top: 0.25rem;
          font-size: 0.875rem;
          color: var(--spacebook-theme-text-gray-500, #6b7280);
          font-weight: 400;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        :host([dark-mode]) .site-subtitle {
          color: var(--spacebook-theme-text-gray-300);
        }

        /* Header controls group */
        .header-controls {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        /* Header Buttons */

        .header-buttons {
          padding: 0.2em 0.6em 0.2em 0.9em;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-radius: 2rem;
          width: 100%;
          background-color: var(--spacebook-theme-bg-gray-50);
          opacity: var(--ddd-opacity-80, 0.8);
          transition:
            background-color var(--ddd-duration-normal, 0.3s) ease-in-out,
            opacity var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        .header-buttons:hover {
          background-color: var(--spacebook-theme-bg-gray-100);
          opacity: 1;
          transition:
            background-color var(--ddd-duration-normal, 0.3s) ease-in-out,
            opacity var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        :host([dark-mode]) .header-buttons {
          background-color: var(--spacebook-theme-bg-gray-900);
        }

        :host([dark-mode]) .header-buttons:hover {
          background-color: var(--spacebook-theme-bg-gray-800);
        }

        /* Search styles */
        .search-button {
          --site-modal-button-background-color: transparent;
          --site-modal-button-border: none;
          --site-modal-button-border-radius: 0.375rem;
          --site-modal-button-padding: 0.5rem;
          --site-modal-button-font-size: 0.875rem;
          --site-modal-button-color: var(--spacebook-theme-text-gray-300);
          /* the search icon follows the page's light or dark scheme: left
             to inherit, it stayed near-black on the dark page (WCAG 1.4.11) */
          --site-modal-icon-color: light-dark(
            var(--ddd-theme-default-coalyGray, #262626),
            var(--ddd-theme-default-limestoneLight, #e4e5e7)
          );
        }

        .search-button:hover {
          --site-modal-button-color: var(--spacebook-theme-text-gray-600);
        }

        :host([dark-mode]) .search-button {
          --site-modal-button-color: var(--spacebook-theme-text-gray-400);
        }

        :host([dark-mode]) .search-button:hover {
          --site-modal-button-color: var(--spacebook-theme-text-gray-300);
        }

        /* Mobile menu button */
        .mobile-menu-btn {
          display: block;
          padding: 0.5rem;
          background: transparent;
          border: none;
          cursor: pointer;
          color: var(--spacebook-theme-text-gray-400);
        }

        @media (min-width: 768px) {
          .mobile-menu-btn {
            display: none;
          }
        }

        .mobile-menu-btn:hover {
          color: var(--spacebook-theme-text-gray-600);
        }

        :host([dark-mode]) .mobile-menu-btn {
          color: var(--spacebook-theme-text-gray-300);
        }

        :host([dark-mode]) .mobile-menu-btn:hover {
          color: var(--spacebook-theme-text-gray-300);
        }

        /* Text settings (HAXCMSReadingSettingsMixin), in the header's
           text colour */
        :host .reading-settings-btn {
          color: var(--spacebook-theme-text-gray-600);
        }
        :host([dark-mode]) .reading-settings-btn {
          color: var(--spacebook-theme-text-gray-300);
        }

        /* the header floats over the reading page: with a reader's page
           colour it takes that page's fill and ink, so its text never sits
           on a page of the other lightness (haxtheweb/issues#3542 I2: Dark
           no longer turns on the site's dark mode) */
        :host([reading-page])
          .site-header
          :is(
            .site-title-link,
            .site-title,
            .reading-settings-btn,
            .mobile-menu-btn
          ) {
          color: var(--haxcms-reading-ink);
        }
        :host([reading-page]) .site-header .site-subtitle {
          color: var(--haxcms-reading-muted-ink);
        }
        :host([reading-page]) .site-header .header-buttons {
          background-color: var(--haxcms-reading-surface);
        }
        /* the header's own fill gives way to the page's in dark mode too */
        :host([reading-page]) .site-header.haxcms-reading-chrome {
          background-color: var(--haxcms-reading-bg);
        }
        /* the page title and previous / next sit on the reader's page:
           they take its ink, not the site's light or dark greys */
        :host([reading-page]) .main-content .article-header h1,
        :host([reading-page]) .main-content .nav-link,
        :host([reading-page]) .main-content .nav-title,
        :host([reading-page]) .main-content .nav-link:hover .nav-title {
          color: var(--haxcms-reading-ink);
        }
        :host([reading-page]) .main-content .nav-direction {
          color: var(--haxcms-reading-link-ink);
        }

        /* Sidebar Navigation */
        .sidebar-nav {
          position: fixed;
          top: 4rem;
          left: -16rem;
          bottom: 0;
          width: 16rem;
          background-color: var(--spacebook-theme-bg-white);
          border-right: 1px solid var(--spacebook-theme-border-gray-100);
          transition: left var(--ddd-duration-normal, 0.3s) ease;
          overflow-x: hidden;
          overflow-y: auto;
          padding: 1.5rem 1rem;
          z-index: 5;
          contain: layout paint;
        }

        /* Adjust sidebar position when user is logged in */
        :host([is-logged-in]) .sidebar-nav {
          top: calc(4rem + 56px);
        }

        @media (min-width: 1024px) {
          .sidebar-nav {
            width: 18rem;
            left: -18rem;
          }
        }

        :host([mobile-nav-open]) .sidebar-nav {
          left: 0;
        }

        @media (min-width: 768px) {
          .sidebar-nav {
            top: 5rem;
            display: block;
            left: 0;
          }

          :host([is-logged-in]) .sidebar-nav {
            top: calc(5rem + 56px);
          }
        }

        :host([dark-mode]) .sidebar-nav {
          background-color: var(--spacebook-theme-bg-gray-900);
          border-right-color: var(--spacebook-theme-border-gray-800);
        }

        /* Site menu styling */
        site-menu {
          --site-menu-background-color: transparent;
          --site-menu-link-color: var(--spacebook-theme-text-gray-800);
          --site-menu-link-active-color: var(--spacebook-theme-text-gray-900);
          --site-menu-item-active-background-color: var(
            --spacebook-theme-bg-gray-100
          );
          --site-menu-border-color: transparent;
          --site-menu-container-padding: 0;
          font-family:
            system-ui,
            -apple-system,
            "Segoe UI",
            Roboto,
            Helvetica,
            Arial,
            sans-serif;
          font-size: 0.875rem;
          line-height: 1.25rem;

          /* map-menu uses these vars for hover/active states (otherwise it falls back to black) */
          --map-menu-item-a-color: var(--site-menu-link-color);
          --map-menu-item-a-active-color: var(--site-menu-link-active-color);
          --map-menu-item-a-active-background-color: var(
            --site-menu-item-active-background-color
          );
        }

        :host([dark-mode]) site-menu {
          --site-menu-link-color: var(--spacebook-theme-text-gray-300);
          --site-menu-link-active-color: var(--spacebook-theme-text-gray-100);
          --site-menu-item-active-background-color: var(
            --spacebook-theme-bg-gray-800
          );
        }

        .sidebar-close-btn {
          float: right;
          display: block;
          padding: 1.5rem;
          margin-right: -1rem;
          background: transparent;
          border: none;
          cursor: pointer;
          color: var(--spacebook-theme-text-gray-500);
        }

        @media (min-width: 768px) {
          .sidebar-close-btn {
            display: none;
          }
        }

        /* Mobile nav overlay */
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
          z-index: 4;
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

        /* Main content area */
        .main-content {
          padding-top: 4em;
          min-height: 100vh;
          transition: transform var(--ddd-duration-normal, 0.3s) ease;
          overflow-x: hidden;
        }

        /* Prevent content from sliding under mobile menu */
        @media (max-width: 767px) {
          :host([mobile-nav-open]) .main-content {
            transform: translateX(16rem);
          }

          :host([mobile-nav-open]) {
            overflow: hidden;
          }

          .sidebar-nav {
            padding-right: 0;
            padding-left: 0;
          }

          .header-content {
            justify-items: center;
            align-items: center;
          }
        }

        /* Adjust main content for logged-in users */
        :host([is-logged-in]) .main-content {
          padding-top: calc(2rem + 56px);
        }

        @media (min-width: 640px) {
          .main-content {
            padding-top: 2rem;
          }

          :host([is-logged-in]) .main-content {
            padding-top: calc(2rem + 56px);
          }
        }

        @media (min-width: 768px) {
          .main-content {
            padding-top: 2rem;
            padding-left: 20rem;
          }

          :host([is-logged-in]) .main-content {
            padding-top: calc(2rem + 56px);
          }
        }

        @media (min-width: 1024px) {
          .main-content {
            padding-left: 24rem;
          }
        }

        .content-wrapper {
          display: flex;
          width: 100%;
          justify-content: center;
        }

        .content-container {
          padding: 0 2rem;
          width: 100%;
          max-width: 80vw;
        }

        @media (min-width: 768px) {
          .content-container {
            padding: 0 2.5rem;
          }
        }

        @media (min-width: 1024px) {
          .content-container {
            padding: 0 3rem;
          }
        }

        @media (min-width: 1280px) {
          .content-container {
            padding: 0 4rem;
          }
        }

        .main-article {
          display: flex;
          flex-direction: column;
          padding-right: 0;
          max-width: none;
          font-size: 1rem;
          line-height: 1.75;
        }

        @media (min-width: 1280px) {
          .main-article {
            padding-right: 4rem;
            font-size: 1.125rem;
          }
        }

        .article-header h1 {
          color: var(--spacebook-theme-text-gray-500);
          font-size: 2.25rem;
          font-weight: 700;
          margin: 0.75rem 0;
        }

        @media (min-width: 768px) {
          .article-header h1 {
            margin: 1.5rem 0;
          }
        }

        :host([dark-mode]) .article-header h1 {
          color: var(--spacebook-theme-text-gray-300);
        }

        .article-content {
          align-self: center;
          color: var(--spacebook-theme-text-gray-800, #1f2937);
          content-visibility: auto;
          contain-intrinsic-size: auto 1000px;
        }

        :host([dark-mode]) .article-content {
          color: var(--spacebook-theme-text-gray-400);
        }

        /* Edit button and metadata */
        .page-meta {
          display: none;
          margin-top: 1rem;
          justify-content: flex-end;
          margin-right: 0.25rem;
        }

        @media (min-width: 768px) {
          .page-meta {
            display: flex;
          }
        }

        .page-meta-item {
          display: inline-block;
          width: auto;
          font-size: 0.75rem;
          color: var(--spacebook-theme-text-gray-500);
          padding: 0.25rem 0.75rem;
          margin-right: 0.5rem;
          border-radius: 0.25rem;
        }

        .page-meta-item:hover {
          background-color: var(--spacebook-theme-bg-gray-200);
        }

        :host([dark-mode]) .page-meta-item {
          color: var(--spacebook-theme-text-gray-300);
        }

        :host([dark-mode]) .page-meta-item:hover {
          background-color: var(--spacebook-theme-bg-gray-800);
        }

        .page-meta-item a {
          color: inherit;
          text-decoration: none;
          font-weight: normal;
        }

        /* Navigation arrows */
        .page-navigation {
          display: flex;
          flex-wrap: wrap;
          flex-direction: row-reverse;
          justify-content: space-between;
          margin-top: 2rem;
          margin-bottom: 2rem;
          padding-top: 1rem;
          margin-left: 0;
          padding-left: 0;
          list-style: none;
        }

        .nav-item {
          margin-left: 0;
          padding-left: 0;
        }

        .nav-link {
          font-weight: 600;
          color: var(--spacebook-theme-text-gray-700);
          text-decoration: none;
        }

        /* site-menu-button has internal default font-size + underlined link; normalize to theme */
        site-menu-button.nav-link {
          font-family: inherit;
          font-size: inherit;
          line-height: inherit;
          --site-menu-button-link-decoration: none;
          --site-menu-button-link-color: currentColor;
          --site-menu-button-button-hover-color: var(
            --spacebook-theme-text-gray-900
          );
          --site-menu-button-button-hover-background-color: var(
            --spacebook-theme-bg-gray-100
          );
          --site-menu-button-button-background-color: transparent;
        }

        .nav-link:hover {
          color: var(--spacebook-theme-text-gray-900);
        }

        :host([dark-mode]) .nav-link {
          color: var(--spacebook-theme-text-gray-400);
        }

        :host([dark-mode]) site-menu-button.nav-link {
          --site-menu-button-button-hover-color: var(
            --spacebook-theme-text-gray-300
          );
          --site-menu-button-button-hover-background-color: var(
            --spacebook-theme-bg-gray-800
          );
        }

        :host([dark-mode]) .nav-link:hover {
          color: var(--spacebook-theme-text-gray-300);
        }

        .nav-content {
          display: flex;
          align-items: center;
          gap: 8px;
          max-width: 250px;
        }

        .nav-text {
          display: flex;
          flex-direction: column;
          min-width: 0;
          text-align: left;
        }

        .nav-title {
          font-size: inherit;
          color: var(
            --spacebook-navigation-link-color,
            var(--spacebook-theme-text-gray-700)
          );
          font-weight: inherit;
          line-height: 1.2;
          word-wrap: break-word;
          overflow-wrap: break-word;
          hyphens: auto;
        }

        .nav-link:hover .nav-title {
          color: var(
            --spacebook-navigation-link-hover-color,
            var(--spacebook-theme-text-gray-900)
          );
        }

        :host([dark-mode]) .nav-direction {
          color: var(--ddd-theme-default-skyBlue);
        }

        :host([dark-mode]) .nav-title {
          color: var(--spacebook-theme-text-gray-400);
        }

        :host([dark-mode]) .nav-link:hover .nav-title {
          color: var(--spacebook-theme-text-gray-300);
        }

        /* HAX button styling for better visibility when logged in */
        :host([is-logged-in]) haxcms-button-add,
        :host([is-logged-in]) simple-icon-button[part="edit-mode-active"] {
          --simple-icon-button-color: var(--spacebook-theme-text-gray-600);
          --simple-icon-button-background-color: var(
            --spacebook-theme-bg-gray-100
          );
          --simple-icon-button-border-color: var(
            --spacebook-theme-border-gray-200
          );
        }

        :host([is-logged-in]) haxcms-button-add:hover,
        :host([is-logged-in])
          simple-icon-button[part="edit-mode-active"]:hover {
          --simple-icon-button-color: var(--spacebook-theme-text-gray-800);
          --simple-icon-button-background-color: var(
            --spacebook-theme-bg-gray-200
          );
        }

        :host([is-logged-in][dark-mode]) haxcms-button-add,
        :host([is-logged-in][dark-mode])
          simple-icon-button[part="edit-mode-active"] {
          --simple-icon-button-color: var(--spacebook-theme-text-gray-400);
          --simple-icon-button-background-color: var(
            --spacebook-theme-bg-gray-800
          );
          --simple-icon-button-border-color: var(
            --spacebook-theme-border-gray-700
          );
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

  // Close the mobile nav when Escape is pressed (WCAG 2.1.2 No keyboard trap)
  _handleKeydown(e) {
    if (e.key === "Escape" && this.mobileNavOpen) {
      this.closeMobileNav();
    }
  }

  toggleSearch() {
    this.searchOpen = !this.searchOpen;
  }

  toggleDarkMode() {
    // Toggle the HAXcms store dark mode state
    // The HAXCMSThemeParts mixin will automatically sync this with the theme
    store.darkMode = !store.darkMode;
  }

  __prevPageLabelChanged(e) {
    this.prevPage = e.detail.value;
  }

  __nextPageLabelChanged(e) {
    this.nextPage = e.detail.value;
  }

  // Lit render the HTML
  render() {
    const manifest = this.manifest || {};
    const metadata = manifest.metadata || {};
    const site = metadata.site || {};
    // the site's title, not its machine name (site.name is the folder slug)
    const siteTitle = manifest.title || site.name;
    const activeItem = this.activeItem || {};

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
        <header class="site-header haxcms-reading-chrome">
          <!-- skip link first, inside a landmark so nothing sits outside one -->
          <a class="skip-link" href="#main-content">${this.t.skipToContent}</a>
          <nav class="header-nav" aria-label="${this.t.main}">
            <!-- Mobile site info (hidden on desktop) -->
            <div class="header-content">
              <haxcms-in-place address="site:title"
                ><a
                  href="${sanitizeURLValue(this.homeLink, "")}"
                  class="site-title-link"
                >
                  <div>
                    <span class="site-title" data-in-place-text
                      >${siteTitle || this.t.siteTitle}</span
                    >
                    ${
                      manifest.description
                        ? html`<span class="site-subtitle"
                            >${manifest.description}</span
                          >`
                        : ""
                    }
                  </div>
                </a></haxcms-in-place
              >
            </div>

            <!-- Control buttons group -->
            <div class="header-controls">
              <!-- Search Button -->
              <div class="header-buttons">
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

                <!-- Text settings: size, typeface, page colour and dark mode -->
                ${this.ReadingSettingsButton("left", "below")}
              </div>

              <!-- Mobile Navigation Button -->
              <button
                class="mobile-menu-btn"
                @click="${this.toggleMobileNav}"
                title="${this.t.showNavigation}"
                aria-label="${this.t.showNavigation}"
                aria-expanded="${this.mobileNavOpen}"
                aria-controls="sidebar-nav"
              >
                <svg
                  fill="none"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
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

        <!-- Sidebar Navigation -->
        <nav
          class="sidebar-nav"
          id="sidebar-nav"
          aria-label="${this.t.siteNavigation}"
        >
          <button
            class="sidebar-close-btn"
            @click="${this.closeMobileNav}"
            aria-label="${this.t.closeNavigation}"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 18 18"
            >
              <path
                d="M14.53 4.53l-1.06-1.06L9 7.94 4.53 3.47 3.47 4.53 7.94 9l-4.47 4.47 1.06 1.06L9 10.06l4.47 4.47 1.06-1.06L10.06 9z"
              />
            </svg>
          </button>

          <div class="sidebar-content">
            <!-- Navigation Menu -->
            <site-menu></site-menu>
          </div>
        </nav>

        <!-- Main Content -->
        <main
          class="main-content haxcms-reading-page"
          id="main-content"
          tabindex="-1"
        >
          <div class="content-wrapper">
            <div class="content-container">
              <div class="content-inner">
                <!-- Main Article Content -->
                <div class="main-article">
                  <!-- Page metadata (edit button, timestamp) -->
                  <div class="page-meta">
                    ${
                      activeItem &&
                      activeItem.metadata &&
                      activeItem.metadata.updated
                        ? html`
                            <div class="page-meta-item">
                              ${this.t.updated}
                              <time
                                datetime="${new Date(
                                  activeItem.metadata.updated * 1000,
                                ).toISOString()}"
                              >
                                ${new Date(
                                  activeItem.metadata.updated * 1000,
                                ).toLocaleDateString()}
                              </time>
                            </div>
                          `
                        : ""
                    }
                  </div>

                  <article>
                    <!-- Page Title -->
                    <div class="article-header">
                      <site-active-title></site-active-title>
                    </div>

                    <!-- Page Content -->
                    <div class="article-content">
                      <!-- Required HAXcms content container -->
                      <div
                        id="contentcontainer"
                        class="ddd-reading"
                        tabindex="-1"
                      >
                        <div id="slot">
                          <slot></slot>
                        </div>
                      </div>

                      <!-- Page Navigation (prev/next) -->
                      <ul class="page-navigation">
                        <li class="nav-item">
                          <site-menu-button
                            type="next"
                            position="top"
                            class="nav-link"
                            @label-changed="${this.__nextPageLabelChanged}"
                          >
                            ${
                              this.nextPage
                                ? html`
                                    <div slot="prefix" class="nav-content">
                                      <span class="nav-text">
                                        <div class="nav-title">
                                          ${this.nextPage}
                                        </div>
                                      </span>
                                    </div>
                                  `
                                : ""
                            }
                          </site-menu-button>
                        </li>
                        <li class="nav-item">
                          <site-menu-button
                            type="prev"
                            position="top"
                            class="nav-link"
                            @label-changed="${this.__prevPageLabelChanged}"
                          >
                            ${
                              this.prevPage
                                ? html`
                                    <div slot="suffix" class="nav-content">
                                      <span class="nav-text">
                                        <div class="nav-title">
                                          ${this.prevPage}
                                        </div>
                                      </span>
                                    </div>
                                  `
                                : ""
                            }
                          </site-menu-button>
                        </li>
                      </ul>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <footer>
            <slot name="footer"></slot>
          </footer>
        </main>
      </div>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener("keydown", this.__onKeydown);
  }

  disconnectedCallback() {
    globalThis.removeEventListener("keydown", this.__onKeydown);
    super.disconnectedCallback();
  }
}

globalThis.customElements.define(SpacebookTheme.tag, SpacebookTheme);
