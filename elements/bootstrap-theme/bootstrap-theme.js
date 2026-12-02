/**
 * Copyright 2021 The Pennsylvania State University
 * Copyright 2021 collinkleest
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, isServer } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSMobileMenuMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSMobileMenu.js";
import { BootstrapUserStylesMenuMixin } from "@haxtheweb/bootstrap-theme/lib/BootstrapUserStylesMenuMixin.js";
import "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSUserStylesMenu.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { BootstrapTokens } from "@haxtheweb/bootstrap-theme/lib/BootstrapTokens.js";
import { BootstrapDDDMap } from "@haxtheweb/bootstrap-theme/lib/BootstrapDDDMap.js";
import {
  registerBootstrapDesignSystem,
  activateBootstrapDesignSystem,
} from "@haxtheweb/bootstrap-theme/lib/BootstrapDesignSystem.js";
import {
  adoptBootstrapStylesheet,
  prefetchBootstrapStylesheet,
} from "@haxtheweb/bootstrap-theme/lib/BootstrapStylesheetManager.js";
import "@haxtheweb/map-menu/map-menu.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
// bootstrap elements imports
import "@haxtheweb/bootstrap-theme/lib/BootstrapBreadcrumb.js";
import "@haxtheweb/bootstrap-theme/lib/BootstrapFooter.js";
import "@haxtheweb/bootstrap-theme/lib/BootstrapSearch.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
/**
 * @title Bootstrap
 * `bootstrap-theme`
 * A HAXcms theme built on Bootstrap 5 through the Bootstrap DDD bridge:
 * every HAX block reads --ddd-* tokens, which point at Bootstrap's own
 * --bs-* variables while this theme is active. The theme chrome (search,
 * breadcrumb, buttons, footer) uses Bootstrap's component classes; the
 * Bootstrap stylesheet is adopted into those shadow roots only, and its
 * variables come from the bridge so they follow light and dark mode.
 * @haxcms-theme-priority 100
 * @demo demo/index.html
 * @element bootstrap-theme
 *
 * @haxcms-theme-category Website, Organization, Landing page
 * @haxcms-theme-layout Top nav
 * @haxcms-theme-design-system Bootstrap
 */
class BootstrapTheme extends HAXCMSThemeParts(
  BootstrapUserStylesMenuMixin(
    HAXCMSMobileMenuMixin(DDDSuper(HAXCMSLitElementTheme)),
  ),
) {
  /**
   * Convention we use
   */
  static get tag() {
    return "bootstrap-theme";
  }

  _registerBootstrapDesignSystem() {
    registerBootstrapDesignSystem();
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        body {
          margin: 0;
        }
      `,
    ];
  }

  static get styles() {
    return [
      super.styles,
      BootstrapTokens,
      BootstrapDDDMap,
      css`
        /* var declaration and default styles */
        :host {
          color-scheme: light;
          /* Bootstrap's rgb channel variables differ between its light and
             dark modes in a way light-dark() can't express, so the bridge
             leaves them out; the adopted Bootstrap component CSS reads them
             for link and text colors, so they follow the color theme here */
          --bs-body-color-rgb: 33, 37, 41;
          --bs-body-bg-rgb: 255, 255, 255;
          --bs-emphasis-color-rgb: 0, 0, 0;
          --bs-secondary-color-rgb: 33, 37, 41;
          --bs-secondary-bg-rgb: 233, 236, 239;
          --bs-tertiary-color-rgb: 33, 37, 41;
          --bs-tertiary-bg-rgb: 248, 249, 250;
          --bs-link-color-rgb: 10, 88, 202;
          --bs-link-hover-color-rgb: 5, 44, 101;
          /* Bootstrap-family blues that keep 4.5:1 on every light surface
             (white, #f2f4f4, #e9ecef) and on the dark surfaces */
          --bootstrap-theme-link-color: #0a58ca;
          --bootstrap-theme-link-color-dark: #6ea8fe;
          --bootstrap-theme-breadcrumb-active-color: #495057;
          --bootstrap-theme-breadcrumb-active-color-dark: #adb5bd;
          --map-menu-item-a-color: var(--bootstrap-theme-link-color);
          /* hovered / active menu items sit on map-menu's black highlight,
             where the lighter blue keeps the blue-on-black look readable */
          --map-menu-item-a-active-color: var(
            --bootstrap-theme-link-color-dark
          );
          --map-menu-item-a-active-background-color: var(
            --ddd-theme-default-black,
            #000000
          );
          --bootstrap-theme-light-color: var(
            --ddd-theme-default-coalyGray,
            #000000
          );
          --bootstrap-theme-light-background-color: var(
            --ddd-theme-default-white,
            #ffffff
          );
          --bootstrap-theme-light-secondary-background-color: rgb(
            242,
            244,
            244
          );
          --bootstrap-theme-light-secondary-color: rgb(233, 236, 239);
          --bootstrap-theme-dark-background-color: #212121;
          --bootstrap-theme-dark-secondary-background-color: #343a40;
          --bootstrap-theme-dark-color: var(--ddd-theme-default-white, #ffffff);
          --bootstrap-theme-palenight-background-color: rgb(13, 18, 41);
          --bootstrap-theme-palenight-secondary-background-color: rgb(
            26,
            31,
            54
          );
          --bootstrap-theme-palenight-color: #ffffff;
          --site-menu-background-color: var(
            --bootstrap-theme-light-secondary-background-color
          );
          display: block;
          background-color: var(
            --bootstrap-theme-light-secondary-background-color
          );
          --map-menu-item-height: 24px;
          --map-menu-button-height: 34px;
          width: 100%;
          display: flex;
          padding: 0;
          margin: 0;
          min-height: 100vh;
          flex-direction: column;
          -webkit-box-orient: vertical;
          -webkit-box-direction: normal;
        }
        /* hidden styles */
        :host([hidden]) {
          display: none;
        }
        [hidden] {
          display: none;
        }
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        /* :host raises specificity above the adopted Bootstrap sheet's own
           a rule, which loads after these styles; the skip link keeps the
           focus colors HAXCMSLitElementTheme gives it */
        :host a:not(.skip-link) {
          color: var(--bootstrap-theme-link-color);
        }
        :host([color-theme="1"]) a:not(.skip-link),
        :host([dark-mode][color-theme="0"]) a:not(.skip-link),
        :host([color-theme="2"]) a:not(.skip-link) {
          color: var(--bootstrap-theme-link-color-dark);
        }
        @media (prefers-color-scheme: dark) {
          :host([color-theme="0"]) a:not(.skip-link) {
            color: var(--bootstrap-theme-link-color-dark);
          }
        }
        /* menu styles */
        :host([menu-open]) .menu-outline {
          left: 0;
          padding: 0 8px;
        }

        .menu-outline {
          position: absolute;
          top: 50px;
          left: calc(-1 * min(300px, 85vw));
          bottom: 0;
          z-index: 1;
          width: min(300px, 85vw);
          color: #364149;
          background-color: var(
            --bootstrap-theme-light-secondary-background-color
          );
          transition: left var(--ddd-duration-normal, 0.3s) ease;
        }

        site-menu::part(map-menu) {
          height: var(--site-menu-map-menu-height, calc(100vh - 130px));
        }

        #haxcmsmobilemenubutton {
          padding-left: 0;
        }

        #haxcmsmobilemenunav {
          margin-top: 32px;
        }

        /* site title above menu */
        .site-title {
          border-bottom: 1px solid black;
          background-color: var(
            --bootstrap-theme-light-secondary-background-color
          );
          color: #364149;
          display: flex;
          align-items: center;
          height: 48px;
          display: sticky;
        }
        #haxcmsmobilemenunav {
          height: calc(100vh - 130px);
        }

        .site-img {
          display: inline-block;
          width: 50px;
          height: 50px;
          border-radius: 50%;
        }

        :host([responsive-size="xs"]) .main-content,
        :host([responsive-size="sm"]) .main-content {
          overflow-x: hidden;
        }
        :host([responsive-size="xs"]) .menu-outline,
        :host([responsive-size="sm"]) .menu-outline {
          top: 0;
        }
        :host([responsive-size="xs"]) .site-header,
        :host([responsive-size="sm"]) .site-header {
          display: none;
        }
        :host([responsive-size="xs"]) .page-inner {
          overflow-x: auto;
        }
        :host([responsive-size="xs"]) bootstrap-breadcrumb,
        :host([responsive-size="sm"]) bootstrap-breadcrumb {
          display: none;
        }

        /* main content */
        .site {
          background-color: var(
            --bootstrap-theme-light-secondary-background-color
          );
        }
        replace-tag[with="site-print-button"],
        site-print-button {
          color: black;
          --haxcms-tooltip-color: #f5f5f5;
          --haxcms-tooltip-background-color: #252737;
        }
        .site-body {
          position: absolute;
          top: 0;
          right: 0;
          left: 0;
          bottom: 0;
          min-width: 400px;
          overflow-y: auto;
          transition: left var(--ddd-duration-normal, 0.3s) ease;
        }
        .site-body .site-inner {
          position: relative;
          top: 0;
          right: 0;
          left: 0;
          bottom: 0;
          overflow-y: auto;
        }
        :host([menu-open]) .site-body {
          left: min(300px, 85vw);
        }
        :host([responsive-size="xs"]) .site-body,
        :host([responsive-size="sm"]) .site-body {
          overflow-x: hidden;
          position: fixed;
          min-width: 0;
        }
        :host([responsive-size="xs"]) .main-content,
        :host([responsive-size="sm"]) .main-content {
          overflow-x: hidden;
        }
        :host([responsive-size="xs"]) .site-inner {
          max-width: 100vw;
        }
        :host([responsive-size="xs"]) .page-inner {
          overflow-x: auto;
        }
        .page-wrapper {
          position: relative;
          outline: 0;
        }
        .main-content > :first-child {
          margin-top: 0 !important;
        }

        /* header */
        .pull-right {
          float: right;
        }
        :host([is-logged-in]) .site-body {
          top: 56px;
        }
        .btn-container {
          z-index: 2;
          height: 50px;
          padding: 6px;
        }
        .navigation {
          position: fixed;
          top: 50px;
          bottom: 0px;
          margin: 0px 20px;
          max-width: 150px;
          min-width: 90px;
          display: flex;
          place-content: center;
          flex-direction: column;
          font-size: 40px;
          color: #595959;
          text-align: center;
          transition: all 0.35s ease 0s;
        }

        /* header */
        .site-header {
          overflow: visible;
          height: 50px;
          padding: 0 8px;
          z-index: 2;
          font-size: 0.85em;
          color: #495057;
          background: 0 0;
        }
        .page-title {
          display: inline-flex;
          margin-left: 12px;
          overflow: hidden;
          margin-bottom: 0px;
          vertical-align: middle;
          word-break: break-all;
          max-width: 77%;
          height: 32px;
          line-height: 32px;
          overflow-wrap: break-word;
          text-overflow: ellipsis;
        }
        .site-options {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          padding: 8px 12px;
        }
        :host([responsive-size=\"xs\"]) .site-options,
        :host([responsive-size=\"sm\"]) .site-options {
          gap: 6px;
          padding: 12px;
        }
        :host([responsive-size=\"xs\"]) .page-title,
        :host([responsive-size=\"sm\"]) .page-title {
          display: block;
          margin-left: 0;
          max-width: 100%;
          width: 100%;
          height: auto;
          line-height: 1.4;
        }
        /* Light Theme */
        :host([color-theme="0"]) site-search {
          color: #252737;
          --site-search-result-background-color: transparent;
          --site-search-result-background-color-hover: #f5f5f5;
          --site-search-link-color-hover: #252737;
          --site-search-link-text-color: #252737;
          --site-search-link-color: #252737;
          --site-search-result-color: #252737;
        }

        /* Dark Theme */
        :host([color-theme="1"]),
        :host([dark-mode][color-theme="0"]),
        :host([color-theme="2"]) {
          color-scheme: dark;
          --bs-body-color-rgb: 222, 226, 230;
          --bs-body-bg-rgb: 33, 37, 41;
          --bs-emphasis-color-rgb: 255, 255, 255;
          --bs-secondary-color-rgb: 222, 226, 230;
          --bs-secondary-bg-rgb: 52, 58, 64;
          --bs-tertiary-color-rgb: 222, 226, 230;
          --bs-tertiary-bg-rgb: 43, 48, 53;
          --bs-link-color-rgb: 110, 168, 254;
          --bs-link-hover-color-rgb: 139, 185, 254;
        }
        :host([color-theme="1"]),
        :host([dark-mode][color-theme="0"]) {
          background-color: var(--bootstrap-theme-dark-background-color);
          --simple-fields-background-color: transparent;
          --map-menu-item-a-color: var(--bootstrap-theme-dark-color);
          --map-menu-item-a-active-color: var(--bootstrap-theme-dark-color);
          --haxcms-user-styles-color-theme-color-color: var(
            --bootstrap-theme-dark-color
          );
          --haxcms-tooltip-background-color: var(--bootstrap-theme-dark-color);
          --haxcms-tooltip-color: var(--bootstrap-theme-dark-background-color);
          --site-menu-background-color: var(
            --bootstrap-theme-dark-background-color
          );
          --simple-icon-color: var(--bootstrap-theme-dark-color);
        }

        :host([color-theme="1"]) site-search,
        :host([dark-mode][color-theme="0"]) site-search {
          color: var(--bootstrap-theme-dark-color);
          --site-search-result-background-color: var(
            --bootstrap-theme-dark-secondary-background-color
          );
          --site-search-result-background-color-hover: var(
            --bootstrap-theme-dark-secondary-background-color
          );
          --site-search-link-color-hover: var(--bootstrap-theme-dark-color);
          --site-search-link-text-color: var(--bootstrap-theme-dark-color);
          --site-search-link-color: var(--bootstrap-theme-dark-color);
          --site-search-result-color: var(--bootstrap-theme-dark-color);
        }

        :host([color-theme="1"]) .site-title,
        :host([dark-mode][color-theme="0"]) .site-title {
          border-bottom: 1px solid var(--bootstrap-theme-dark-color);
          background-color: var(--bootstrap-theme-dark-background-color);
        }

        :host([color-theme="1"]) .site,
        :host([dark-mode][color-theme="0"]) .site {
          background-color: var(--bootstrap-theme-dark-background-color);
        }

        :host([color-theme="1"]) .menu-outline,
        :host([dark-mode][color-theme="0"]) .menu-outline {
          background-color: var(--bootstrap-theme-dark-background-color);
        }

        :host([color-theme="1"]) .site-title,
        :host([dark-mode][color-theme="0"]) .site-title {
          color: #fff;
        }

        :host([color-theme="1"]) .page-title,
        :host([dark-mode][color-theme="0"]) .page-title {
          color: #fff;
        }

        :host([color-theme="1"]) .main-section,
        :host([dark-mode][color-theme="0"]) .main-section {
          color: var(--bootstrap-theme-dark-color);
        }

        :host([color-theme="1"]) #site-search-input,
        :host([dark-mode][color-theme="0"]) #site-search-input {
          background-color: var(
            --bootstrap-theme-dark-secondary-background-color
          );
        }

        :host([color-theme="1"]) .card,
        :host([dark-mode][color-theme="0"]) .card {
          background-color: var(
            --bootstrap-theme-dark-secondary-background-color
          );
        }
        :host([color-theme="1"]) .card h1 h2 h3 h4 h5 h6 p,
        :host([dark-mode][color-theme="0"]) .card h1 h2 h3 h4 h5 h6 p {
          color: #fff;
        }
        :host([color-theme="1"]) .site-header .btn,
        :host([dark-mode][color-theme="0"]) .site-header .btn {
          color: white;
        }
        :host([color-theme="1"]) .site-header .btn:hover,
        :host([color-theme="1"]) .site-header .btn:focus,
        :host([color-theme="1"]) .site-header .btn:active,
        :host([dark-mode][color-theme="0"]) .site-header .btn:hover,
        :host([dark-mode][color-theme="0"]) .site-header .btn:focus,
        :host([dark-mode][color-theme="0"]) .site-header .btn:active {
          color: #fffff5;
          background: none;
        }

        :host([color-theme="1"]) .site-header site-active-title,
        :host([dark-mode][color-theme="0"]) .site-header site-active-title {
          color: #fff;
        }

        @media (prefers-color-scheme: dark) {
          :host([color-theme="0"]) {
            color-scheme: dark;
            --bs-body-color-rgb: 222, 226, 230;
            --bs-body-bg-rgb: 33, 37, 41;
            --bs-emphasis-color-rgb: 255, 255, 255;
            --bs-secondary-color-rgb: 222, 226, 230;
            --bs-secondary-bg-rgb: 52, 58, 64;
            --bs-tertiary-color-rgb: 222, 226, 230;
            --bs-tertiary-bg-rgb: 43, 48, 53;
            --bs-link-color-rgb: 110, 168, 254;
            --bs-link-hover-color-rgb: 139, 185, 254;
            background-color: var(--bootstrap-theme-dark-background-color);
            --map-menu-item-a-color: var(--bootstrap-theme-dark-color);
            --map-menu-item-a-active-color: var(--bootstrap-theme-dark-color);
            --site-menu-background-color: var(
              --bootstrap-theme-dark-background-color
            );
            --simple-icon-color: var(--bootstrap-theme-dark-color);
            --haxcms-user-styles-color-theme-color-color: var(
              --bootstrap-theme-dark-color
            );
            color: var(--bootstrap-theme-dark-color);
          }
          :host([color-theme="0"]) .site,
          :host([color-theme="0"]) .menu-outline,
          :host([color-theme="0"]) .site-title {
            background-color: var(--bootstrap-theme-dark-background-color);
          }
          /* the site title text keeps its hardcoded light-mode gray otherwise
             and loses all contrast on the darkened title surface */
          :host([color-theme="0"]) .site-title {
            color: var(--bootstrap-theme-dark-color);
          }
          /* re-theme the content surfaces so the white text set above never
             lands on the untouched white Bootstrap card in OS dark mode */
          :host([color-theme="0"]) .card,
          :host([color-theme="0"]) .main-content {
            background-color: var(
              --bootstrap-theme-dark-secondary-background-color
            );
            color: var(--bootstrap-theme-dark-color);
          }
          :host([color-theme="0"]) .main-section {
            color: var(--bootstrap-theme-dark-color);
          }
        }

        /* Palenight Theme */
        :host([color-theme="2"]) {
          background-color: var(--bootstrap-theme-palenight-background-color);
          --simple-fields-background-color: transparent;
          --map-menu-item-a-color: var(--bootstrap-theme-palenight-color);
          --map-menu-item-a-active-color: var(
            --bootstrap-theme-palenight-color
          );
          --haxcms-user-styles-color-theme-color-color: var(
            --bootstrap-theme-palenight-color
          );
          --haxcms-tooltip-background-color: var(
            --bootstrap-theme-palenight-color
          );
          --haxcms-tooltip-color: var(
            --bootstrap-theme-palenight-background-color
          );
          --site-menu-background-color: var(
            --bootstrap-theme-palenight-background-color
          );
          --simple-icon-color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) site-search {
          color: var(--bootstrap-theme-palenight-color);
          --site-search-result-background-color: var(
            --bootstrap-theme-palenight-secondary-background-color
          );
          --site-search-result-background-color-hover: var(
            --bootstrap-theme-palenight-secondary-background-color
          );
          --site-search-link-color-hover: var(
            --bootstrap-theme-palenight-color
          );
          --site-search-link-text-color: var(--bootstrap-theme-palenight-color);
          --site-search-link-color: var(--bootstrap-theme-palenight-color);
          --site-search-result-color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) .site-title {
          border-bottom: 1px solid var(--bootstrap-theme-palenight-color);
          background-color: var(--bootstrap-theme-palenight-background-color);
          color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) .site {
          background-color: var(--bootstrap-theme-palenight-background-color);
        }

        :host([color-theme="2"]) .menu-outline {
          background-color: var(--bootstrap-theme-palenight-background-color);
        }

        :host([color-theme="2"]) .page-title {
          color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) .main-section {
          color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) #site-search-input {
          background-color: var(
            --bootstrap-theme-palenight-secondary-background-color
          );
        }

        :host([color-theme="2"]) .card {
          background-color: var(
            --bootstrap-theme-palenight-secondary-background-color
          );
        }
        :host([color-theme="2"]) .card h1 h2 h3 h4 h5 h6 p {
          color: var(--bootstrap-theme-palenight-color);
        }
        :host([color-theme="2"]) .site-header .btn {
          color: var(--bootstrap-theme-palenight-color);
        }
        :host([color-theme="2"]) .site-header .btn:hover,
        :host([color-theme="2"]) .site-header .btn:focus,
        :host([color-theme="2"]) .site-header .btn:active {
          color: var(--bootstrap-theme-palenight-color);
          background: none;
        }

        :host([color-theme="2"]) .site-header site-active-title {
          color: #fff;
        }
      `,
    ];
  }

  static get properties() {
    return {
      ...super.properties,
      searchTerm: {
        type: String,
      },
      menuOpen: {
        type: Boolean,
        attribute: "menu-open",
        reflect: true,
      },
      colorTheme: {
        type: Number,
        attribute: "color-theme",
        reflect: true,
      },
    };
  }

  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      siteMenu: "Site menu",
      siteLogo: "{title} site logo",
      searchResults: "Search results",
    };
    this._registerBootstrapDesignSystem();
    this.HAXCMSThemeSettings.autoScroll = true;
    this.menuOpen = true;
    this._bootstrapPath = this._resolveVendorAssetPath(
      "bootstrap",
      "dist/css/bootstrap.min.css",
    );
    // fetched now, so the first render can adopt it at once
    this.__bootstrapSheet = isServer
      ? Promise.resolve(null)
      : prefetchBootstrapStylesheet(this._bootstrapPath);
    this._themeElements = [];
    if (
      typeof this.colorTheme === typeof undefined ||
      this.colorTheme === null
    ) {
      this.colorTheme = 0;
    }
    this.searchTerm = "";
    this.__siteTitle = "";
    this.___pageTitle = "";
    this.__siteImage = "";
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-print-button.js"
    );
    activateBootstrapDesignSystem();
    this.__disposer = this.__disposer || [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeManifestIndex);
        const _mobx_val_1 = toJS(
          store.manifest && store.manifest.title ? store.manifest.title : null,
        );
        const _mobx_val_2 = toJS(
          store.manifest &&
            store.manifest.metadata &&
            store.manifest.metadata.author
            ? store.manifest.metadata.author.image
            : null,
        );
        const _mobx_val_3 = toJS(store.activeTitle);
        const _mobx_val_4 = toJS(store.activeId);
        Promise.resolve().then(() => {
          this.activeManifestIndex = _mobx_val_0;
          this.__siteTitle = _mobx_val_1;
          this.__siteImage = _mobx_val_2;
          this.__pageTitle = _mobx_val_3;
          this.__pageId = _mobx_val_4 || "";
          this.requestUpdate();
        });
      }),
    );
  }

  render() {
    return html`
      ${
        isServer
          ? // a server render (haxtheweb/issues#3431) has no adopted
            // stylesheet: the page links Bootstrap's styles instead
            html`<link rel="stylesheet" href="${this._bootstrapPath}" />`
          : ""
      }
      <div class="site ">
        <a class="skip-link" href="#contentcontainer"
          >${this.t.skipToContent}</a
        >
        <div
          class="menu-outline"
          role="navigation"
          aria-label="${this.t.siteMenu}"
          ?inert="${!this.menuOpen}"
        >
          <div class="site-title" part="site-title">
            ${
              this.__siteImage
                ? html`<img
                    class="site-img"
                    src="${this.__siteImage}"
                    alt="${this.t.siteLogo.replace(
                      "{title}",
                      () => this.__siteTitle || "",
                    )}"
                  />`
                : ``
            }
            ${this.__siteTitle ? html`<h4>${this.__siteTitle}</h4>` : ``}
          </div>
          ${this.HAXCMSMobileMenu()}
        </div>
        <div id="body" class="site-body">
          <div id="top"></div>
          <div class="site-inner" part="site-inner">
            <header
              class="site-header"
              .part="${this.editMode ? `edit-mode-active` : ``}"
            >
              <div class="btn-container">
                <div class="pull-right link-actions">
                  <bootstrap-search
                    part="search-btn"
                    color-theme="${this.colorTheme}"
                    @search-changed=${this.searchChanged}
                  ></bootstrap-search>
                </div>
              </div>
            </header>
            <main class="page-wrapper" role="main">
              <bootstrap-breadcrumb color-theme="${this.colorTheme}">
              </bootstrap-breadcrumb>
              <div class="container p-0 site-options">
                ${this.HAXCMSMobileMenuButton()}
                <replace-tag
                  with="site-print-button"
                  class="btn js-toolbar-action"
                  import-method="view"
                  part="print-btn"
                ></replace-tag>
                ${this.BootstrapUserStylesMenu()}
                <h1 class="page-title">
                  <haxcms-in-place
                    address="${this.__pageId ? `page:title:${this.__pageId}` : ""}"
                    ><span data-in-place-text
                      >${this.__pageTitle}</span
                    ></haxcms-in-place
                  >
                </h1>
              </div>
              <article class="shadow main-content container card mb-3">
                <div class="normal main-section">
                  <section class="p-2" aria-live="polite">
                    <site-search
                      hide-input
                      search="${this.searchTerm}"
                      ?aria-hidden="${
                        this.searchTerm === "" ? "true" : "false"
                      }"
                      style="${this.searchTerm === "" ? "display: none;" : ""}"
                      @search-item-selected=${this.searchItemSelected}
                      role="search"
                      aria-label="${this.t.searchResults}"
                    ></site-search>
                  </section>
                  <section
                    class="p-2"
                    id="contentcontainer"
                    tabindex="-1"
                    ?aria-hidden="${this.searchTerm !== "" ? "true" : "false"}"
                    style="${this.searchTerm !== "" ? "display: none;" : ""}"
                  >
                    <div id="slot">
                      <slot id="main-content"></slot>
                    </div>
                  </section>
                </div>
              </article>
            </main>
            <footer>
              <bootstrap-footer color-theme="${this.colorTheme}" part="footer">
              </bootstrap-footer>
            </footer>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Await the lazy site-search import before applying the term so callers
   * (and tests) can await this handler directly; the old fire-and-forget
   * .then() raced cold module loading with any fixed sleep after it.
   */
  async searchChanged(evt) {
    if (evt.detail.searchText) {
      await import("@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js");
      this.searchTerm = evt.detail.searchText;
    } else {
      this.searchTerm = "";
    }
  }

  searchItemSelected(_e) {
    this.searchTerm = "";
  }

  /**
   * life cycle, element is removed from the DOM
   */
  disconnectedCallback() {
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    // remove overflow
    globalThis.document.body.style.removeProperty("overflow");
    super.disconnectedCallback();
  }

  /**
   * LitElement ready
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    globalThis.document.body.style.overflow = "hidden";
    this.HAXCMSThemeSettings.scrollTarget =
      this.shadowRoot.querySelector(".site-body");
    globalThis.AbsolutePositionStateManager.requestAvailability().scrollTarget =
      this.HAXCMSThemeSettings.scrollTarget;

    // Bootstrap's component CSS styles the chrome in this shadow root only;
    // page content is styled by DDD through the bridge, as in any theme
    adoptBootstrapStylesheet(this, this._bootstrapPath);
  }

  /**
   * A theme the server drew draws itself once Bootstrap's stylesheet is
   * ready too, so its first render has Bootstrap's styles at once
   * (haxtheweb/issues#3431)
   */
  serverTakeoverReady() {
    return this.__bootstrapSheet;
  }

  _resolveVendorAssetPath(packageName, packagePath) {
    const packageURL = decodeURIComponent(import.meta.url);
    if (packageURL.indexOf("/node_modules/@haxtheweb/") !== -1) {
      return new URL(`../../${packageName}/${packagePath}`, packageURL).href;
    }
    return new URL(
      `../../node_modules/${packageName}/${packagePath}`,
      packageURL,
    ).href;
  }

  /**
   * LitElement life cycle - property changed
   */
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((_oldValue, _propName) => {});
  }
}
globalThis.customElements.define(BootstrapTheme.tag, BootstrapTheme);
export { BootstrapTheme };
