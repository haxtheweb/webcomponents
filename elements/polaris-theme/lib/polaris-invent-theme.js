/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { HAXCMSMobileMenuMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSMobileMenu.js";
import { HAXCMSOperationButtons } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSOperationButtons.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { HAXCMSRememberRoute } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSRememberRoute.js";
import { QRCodeMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/QRCodeMixin.js";
import { PrintBranchMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/PrintBranchMixin.js";
import { PDFPageMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/PDFPageMixin.js";
import "@haxtheweb/scroll-button/scroll-button.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-tags.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-modal.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-region.js";
import { autorun, toJS } from "mobx";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { HAXCMSToastInstance } from "@haxtheweb/haxcms-elements/lib/core/haxcms-toast.js";
import { LTIResizingMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/LTIResizingMixin.js";

/**
 * @title Polaris Invent
 * `A 2nd polaris theme customized for Invent PSU`
 *
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSTheme - A super class that provides correct baseline wiring to build a new theme
 *
 * Working palettes:
 * - 0 (Default)
 * - 3 (Offbrand Blue)
 * - 4 (Boring Blue Grey)
 * - 5 (Monotone)
 * - 7 (Tweedle Dee)
 * - 8 (Sky and Ember)
 * - 11 (Boldly Blue)
 *
 * @haxcms-theme-category Website, Organization, Landing page
 * @haxcms-theme-description Invent Penn State and similar program sites, with a dark menu column and a gray reading surface.
 * @haxcms-theme-layout Top nav
 * @haxcms-theme-internal false
 * @demo demo/index.html
 * @element polaris-invent-theme
 */
class PolarisInventTheme extends LTIResizingMixin(
  HAXCMSOperationButtons(
    HAXCMSRememberRoute(
      PDFPageMixin(
        PrintBranchMixin(
          QRCodeMixin(
            HAXCMSThemeParts(
              HAXCMSMobileMenuMixin(DDDSuper(HAXCMSLitElementTheme)),
            ),
          ),
        ),
      ),
    ),
  ),
) {
  //styles function
  static get styles() {
    return [
      super.styles,
      DDDReadingSurface,
      css`
        :host {
          display: block;
          /* list markers on the light limestone page: the palette's marker
             mixed toward the text color keeps 3:1 there */
          --ddd-palette-marker-on-surface: light-dark(
            color-mix(in oklab, var(--ddd-palette-marker) 75%, currentColor),
            var(--ddd-palette-marker)
          );
          --ddd-palette-secondary-on-surface: light-dark(
            color-mix(in oklab, var(--ddd-palette-secondary) 75%, currentColor),
            var(--ddd-palette-secondary)
          );
          --polaris-content-bg-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-coalyGray)
          );

          --polaris-header-bg-color: var(--ddd-palette-color-2);
          --polaris-nav-color: var(--ddd-palette-color-5);
          --polaris-nav-bg-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-coalyGray)
          );
          --polaris-footer-secondary-bg-color: var(--ddd-palette-color-3);
          --polaris-footer-primary-bg-color: var(--ddd-palette-color-4);

          background-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-coalyGray)
          );

          color: light-dark(black, var(--ddd-palette-light));

          --video-player-color: var(
            --ddd-palette-text-color-3,
            var(--ddd-theme-default-white)
          );
          --video-player-caption-color: var(
            --ddd-palette-text-color-7,
            var(--ddd-theme-default-white)
          );
          --video-player-disabled-color: var(
            --ddd-palette-text-color-3,
            var(--ddd-theme-default-disabled)
          );

          --video-player-bg-color: var(
            --ddd-palette-color-3,
            var(--ddd-theme-default-nittanyNavy)
          );
          --video-player-border-color: var(
            --ddd-palette-color-1,
            var(--ddd-theme-default-limestoneLight)
          );
          --video-player-hover-color: var(
            --ddd-palette-color-7,
            var(--ddd-theme-default-inventOrange)
          );
          --video-player-hover-bg-color: var(
            --ddd-palette-color-4,
            var(--ddd-theme-default-beaver80)
          );
          --video-player-accent-color: var(
            --ddd-palette-color-7,
            var(--ddd-theme-default-inventOrange)
          );
          --video-player-faded-accent-color: var(
            --ddd-palette-color-4,
            var(--ddd-theme-default-beaver80)
          );
        }

        :host([is-safari]) {
          background-color: var(--ddd-palette-light);
          color: black;
          --polaris-content-bg-color: var(--ddd-palette-light);
          --polaris-nav-bg-color: var(--ddd-theme-default-skyBlue);
        }
        /* Safari < 17.4 lacks light-dark(); dark fallback */
        :host([is-safari][dark-mode]) {
          background-color: var(--ddd-theme-default-coalyGray);
          color: var(--ddd-palette-light);
          --polaris-content-bg-color: var(--ddd-theme-default-coalyGray);
          --polaris-nav-bg-color: var(--ddd-theme-default-coalyGray);
        }
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }

        scroll-button {
          position: fixed;
          right: 0px;
          bottom: 0px;
          z-index: var(--ddd-z-sticky, 200);
          --scroll-button-background-color: var(
            --ddd-palette-color-7,
            var(--ddd-theme-default-inventOrange)
          );
          /* the glyph takes the text color the palette pairs with color-7 */
          --scroll-button-color: var(
            --ddd-palette-text-color-7,
            var(--ddd-theme-default-white)
          );
          --simple-icon-width: 32px;
          --simple-icon-height: 32px;
          --simple-icon-button-border-radius: none;
        }
        /* links on the page: the palette's link role, never a palette
           color by number */

        site-active-title h1 {
          font-size: var(--ddd-font-size-l);
          padding: 0;
          margin: 0 0 var(--ddd-spacing-5) 0;
          text-align: start;
          line-height: normal;
        }

        header .wrap {
          padding: 40px 0;
        }

        .site-inner {
          display: flex;
        }

        .wrap {
          margin: 0 auto;
          max-width: 1140px;
        }

        article {
          padding: 16px 40px 16px 16px;
          background-color: var(--polaris-content-bg-color);
          font-family: var(--ddd-font-primary);
          min-width: 280px;
          min-height: 50vh;
        }

        header:not(:empty) {
          background-color: var(--polaris-header-bg-color);
        }

        /* text on palette fills uses the palette's paired text color, which
           DDD holds at WCAG AA (4.5:1) on its fill in every palette:
           text-color-1 on this color-1 bar, text-color-7 on the color-7
           buttons below (WCAG 1.4.3, 1.4.11) */
        .nav {
          background-color: var(--ddd-palette-color-1);
          color: var(--ddd-palette-text-color-1, var(--polaris-nav-color));
        }

        #slot {
          line-break: auto;
          min-height: 50vh;
        }

        site-menu {
          font-family: var(--ddd-font-navigation);
          --site-menu-font-size: var(--ddd-font-size-3xs);
          --map-menu-item-a-active-background-color: var(
            --polaris-header-bg-color
          );

          /* the open item sits on palette color-7, so its text is the
             palette's text color for color-7 (white on the light orange of
             palette 8 was under 3:1) */
          --map-menu-item-button-active-color: var(
            --ddd-palette-text-color-7,
            white
          );
          --map-menu-item-button-active-background-color: var(
            --ddd-palette-color-7,
            var(--ddd-theme-default-inventOrange)
          );
          --map-menu-overflow: visible;
          /* the menu sits on the .nav fill (palette color-1): map-menu's
             container is an inline box around block items, so it paints no
             fill of its own. Every menu color is paired with color-1, the
             fill people actually see, and the container token names that
             same fill so the hovered collapse icon (drawn on the container
             token) matches it. Item text is text-color-1, which DDD holds at
             WCAG AA (4.5:1) on color-1 in every palette (WCAG 1.4.3, 1.4.11);
             the active item (color-2) uses text-color-2. */
          --site-menu-container-background-color: var(--ddd-palette-color-1);
          --map-menu-item-a-color: var(--ddd-palette-text-color-1);
          --map-menu-item-a-active-color: var(--ddd-palette-text-color-2);
          --map-menu-item-icon-active-color: var(--ddd-palette-text-color-1);
          max-width: 300px;
          overflow-x: hidden;
        }

        site-modal {
          --simple-modal-titlebar-background: var(--polaris-nav-bg-color);
        }

        .link-actions {
          margin: 0;
          display: block;
          padding: 0;
          border-top: 2px solid #e6ecf1;
          margin-top: 16px;
          align-items: center;
          padding-top: 16px;
          flex-direction: row;
          -webkit-box-align: center;
          -webkit-box-orient: horizontal;
          -webkit-box-direction: normal;
        }
        .link-actions .inner {
          width: auto;
          margin: 16px;
          display: block;
        }

        @media screen and (min-width: 900px) {
          .link-actions .inner {
            margin: 0;
            display: grid;
            padding: 0;
            -ms-grid-rows: auto;
            grid-column-gap: 24px;
            -ms-grid-columns: 1fr 1fr;
            grid-template-rows: auto;
            grid-template-areas: "previous next";
            grid-template-columns: 1fr 1fr;
          }
        }
        site-menu-button {
          --site-menu-button-link-decoration: none;
          --site-menu-button-button-hover-color: var(
            --ddd-palette-text-color-6
          );
          --site-menu-button-icon-fill-color: var(
            --ddd-palette-text-color-7,
            white
          );
          color: var(--ddd-palette-text-color-7, white);
          background-color: var(
            --ddd-palette-color-7,
            var(--ddd-theme-default-inventOrange)
          );
          border: 1px solid
            var(--ddd-palette-color-7, var(--ddd-theme-default-inventOrange));
          margin: 8px;
          display: block;
          padding: 0;
          position: relative;
          align-self: stretch;
          box-shadow: 0 3px 8px 0 rgba(116, 129, 141, 0.1);
          transition: border var(--ddd-duration-normal, 300ms) ease;
          align-items: center;
          justify-self: stretch;
          text-overflow: ellipsis;
          border-radius: 3px;
          flex-direction: row;
          text-decoration: none;
          -webkit-box-align: center;
          page-break-inside: avoid;
          -ms-grid-row-align: stretch;
          -webkit-box-orient: horizontal;
          -ms-grid-column-align: stretch;
          -webkit-box-direction: normal;
        }
        site-menu-button[disabled] {
          display: none !important;
        }

        site-menu-button[edit-mode][disabled] {
          display: block;
        }
        site-menu-button[type="prev"] {
          grid-area: previous;
        }
        site-menu-button[type="next"] {
          grid-area: next;
        }
        site-menu-button div.wrapper {
          /* set here, not inherited: the label is slotted into a button,
             whose browser default text color (white in dark mode) would win */
          color: var(--ddd-palette-text-color-7, white);
          flex: 1;
          margin: 0;
          display: block;
          padding: 16px;
          text-overflow: ellipsis;
          text-decoration: none;
          font-size: 18px;
          font-weight: 500;
          line-height: 1.5;
          text-transform: none;
        }
        site-menu-button div .top {
          font-size: 18px;
          font-weight: 800;
          line-height: 1.625;
          color: inherit;
        }
        site-menu-button div .bottom {
          font-size: 18px;
          font-weight: 500;
          line-height: 1.5;
          max-height: 50px;
          overflow: hidden;
        }
        site-menu-button[type="next"] div {
          text-align: left;
        }
        site-menu-button[type="prev"] div {
          text-align: right;
        }

        .footer-secondary {
          background-color: var(--polaris-footer-secondary-bg-color);
          color: white;
          clear: both;
          padding: 40px 16px 16px;
        }

        /* a narrow screen: the page takes the room beside the rail and no
           more. Sizes are not taken from 100vw, which counts a scrollbar
           that takes up room: with one showing, 100vw is wider than the
           page and it scrolled sideways (haxtheweb/issues#3593 T14) */
        @media screen and (max-width: 400px) {
          main {
            min-width: 0;
            overflow: hidden;
          }

          article {
            min-width: 0;
          }
        }

        footer {
          font-family: var(--ddd-font-secondary);
          background-color: var(--polaris-footer-primary-bg-color);
        }

        .footer-primary {
          color: white;
          font-size: 14px;
          padding: 40px 16px;
          text-align: center;
          font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
          line-height: 22px;
          font-weight: 300;
        }

        /** stuff to refactor out after this is initially working visually */
        #mark {
          display: inline-flex;
          width: 218px;
          float: left;
          margin: 0px 30px 0px 40px;
        }
        #mark a {
          display: block;
        }
        @media only screen and (max-width: 1023px) {
          #mark {
            float: none;
            margin: 15px auto;
            max-width: 218px;
            width: 100%;
            text-align: center;
            display: block;
          }
        }

        img {
          height: auto;
          width: auto;
        }
        embed,
        iframe,
        img,
        object,
        video {
          max-width: 100%;
        }
        .wrap:after {
          clear: both;
          content: " ";
          display: table;
        }
        .wrap:before {
          content: " ";
          display: table;
        }

        .footer-secondary a:hover {
          color: var(--ddd-theme-default-white, #fff);
        }

        .footer-secondary a {
          border-bottom: 1px solid
            var(
              --ddd-palette-text-color-3,
              var(--ddd-theme-default-limestoneGray)
            );
          color: var(
            --ddd-palette-text-color-3,
            var(--ddd-theme-default-limestoneGray)
          );
        }
        .footer-secondary p {
          margin: 0 0 24px;
          padding: 0;
          font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
          font-size: 16px;
          font-weight: 300;
          line-height: 26px;
        }

        a img {
          margin-bottom: -4px;
        }
        img {
          height: auto;
          width: auto;
        }

        .footer-primary a {
          color: var(--ddd-palette-text-color-4, #2c76c7);
          border-bottom: 1px solid var(--ddd-palette-color-6, #2c76c7);
        }
        .footer-primary a:hover {
          color: #fff;
          border-bottom: 1px solid #fff;
        }
        a {
          color: var(--ddd-palette-text-color-6, #2c76c7);
          text-decoration: none;
        }
        #haxcmsmobilemenubutton {
          padding: 0px;
          --simple-icon-height: 30px;
          --simple-icon-width: 30px;
          margin: 2px 6px 0 6px;
        }
        @media only screen and (max-width: 1139px) {
          .wrap {
            max-width: 960px;
          }
        }
        @media only screen and (max-width: 1023px) {
          site-active-title h1 {
            font-size: var(--ddd-font-size-xs);
            margin: 0 0 var(--ddd-spacing-2) 0;
          }
          header .wrap {
            padding: 20px 0;
          }
          scroll-button {
            --simple-icon-width: 20px;
            --simple-icon-height: 20px;
          }
        }
        @media screen and (max-width: 640px) {
          site-active-title h1 {
            /* a long title wraps onto more lines instead of being cut
               off at a fixed height (WCAG 1.4.4) */
            width: 100%;
            min-height: 48px;
            margin: 0 0 var(--ddd-spacing-2) 0;
            overflow-wrap: anywhere;
          }
        }
        :host([responsive-size="xl"]) main {
          width: calc(var(--menu-size) + 70%);
        }
        :host([responsive-size="lg"]) main {
          width: calc(var(--menu-size) + 70%);
        }
        :host([responsive-size="md"]) main {
          width: calc(var(--menu-size) + 65%);
        }
        :host([responsive-size="sm"]) main {
          width: calc(var(--menu-size) + 40%);
        }
        :host([responsive-size="xs"]) main {
          width: calc(var(--menu-size) + 20%);
        }
        /* ensure iframe content doesn't get bigger than the main area */
        :host([responsive-size]) main ::slotted(iframe) {
          max-width: 100%;
        }

        .left-col {
          display: -webkit-box;
          display: -moz-box;
          display: -ms-flexbox;
          display: -webkit-flex;
          display: flex;
          flex: 0 1 0%;
          width: 300px;
          max-width: 300px;
          overflow-x: hidden;
          margin: 0;
          padding: 0;
          margin-left: -300px;
          transition: margin var(--ddd-duration-normal, 300ms) ease;
          height: fit-content;
        }
        :host {
          --menu-size: 300px;
        }
        :host([menu-open]) {
          --menu-size: 0px;
        }
        :host([menu-open]) .left-col {
          margin-left: 0px;
          position: sticky;
          margin-top: 8px;
        }

        .pdf-page-btn,
        .print-branch-btn,
        .search-modal-btn,
        #qrcodebtnwrapper {
          --simple-icon-height: 24px;
          --simple-icon-width: 24px;
          margin: 8px 4px 0 8px;
          transition: var(--ddd-duration-normal, 0.3s) ease-in all;
        }

        :host([menu-open]) .pdf-page-btn,
        :host([menu-open]) .search-modal-btn,
        :host([menu-open]) .print-branch-btn,
        :host([menu-open]) #qrcodebtnwrapper {
          display: inline-flex;
          --simple-icon-height: 24px;
          --simple-icon-width: 24px;
        }

        @media screen and (min-width: 900px) {
          article {
            padding: 64px 80px 40px 40px;
          }
          .left-col {
            flex: 0 0 auto;
            width: auto;
            z-index: 15;
            width: 300px;
            align-items: stretch;
            flex-direction: column;
            -webkit-box-align: stretch;
            -webkit-box-orient: vertical;
            -webkit-box-direction: normal;
          }
        }
      `,
    ];
  }

  firstUpdated(changedProperties) {
    super.firstUpdated(changedProperties);
    this.HAXCMSThemeSettings.scrollTarget =
      this.shadowRoot.querySelector("#main");
    globalThis.AbsolutePositionStateManager.requestAvailability().scrollTarget =
      this.HAXCMSThemeSettings.scrollTarget;

    // hook up the scroll target
    this.shadowRoot.querySelector("scroll-button").target =
      this.shadowRoot.querySelector("#main");
  }
  // render function
  render() {
    return html`
      <a class="skip-link" href="#main">${this.t.skipToContent}</a>
      <div id="haxcms-theme-top"></div>
      <header itemscope itemtype="http://schema.org/WPHeader">
        <div class="wrap">
          <site-region name="header"></site-region>
          <slot name="header"></slot>
        </div>
      </header>
      <div class="content site-inner">
        <div class="nav" role="region" aria-label="${this.t.siteTools}">
          ${this.HAXCMSMobileMenuButton("right")}
          <site-modal
            @site-modal-click="${this.siteModalClick}"
            .part="${this.editMode ? `edit-mode-active` : ``}"
            ?disabled="${this.editMode}"
            icon="icons:search"
            title="${this.t.searchSite}"
            class="search-modal-btn"
            button-label="${this.t.search}"
            part="search-btn"
            position="right"
          >
            <site-search></site-search>
          </site-modal>
          ${this.PDFPageButton("right")}
          ${
            MicroFrontendRegistry.has("@system/siteToHtml")
              ? this.PrintBranchButton("right")
              : html`<replace-tag
                  with="site-print-button"
                  position="right"
                  class="btn js-toolbar-action"
                  import-method="view"
                  part="print-btn"
                ></replace-tag>`
          }
          ${this.QRCodeButton("right", "below")}
          <div
            class="left-col ddd-font-navigation"
            part="left-col"
            ?inert="${!this.menuOpen}"
          >
            ${this.HAXCMSMobileMenu()}
          </div>
        </div>
        <main id="main" tabindex="-1">
          <article id="contentcontainer" class="ddd-reading">
            <site-active-title part="page-title"></site-active-title>
            <site-active-tags
              part="page-tags"
              auto-accent-color
            ></site-active-tags>
            <section id="slot" part="slot">
              <slot></slot>
            </section>
          </article>
          <div class="link-actions">
            <div class="inner">
              <replace-tag with="site-menu-button" import-only></replace-tag>
              <site-menu-button
                hide-label
                type="prev"
                position="right"
                class="navigation"
                data-primary="4"
              >
                <div slot="suffix" class="wrapper">
                  <div class="top">${this.t.goBack}</div>
                </div>
              </site-menu-button>
              <site-menu-button
                hide-label
                type="next"
                position="left"
                class="navigation"
                data-primary="4"
              >
                <div slot="prefix" class="wrapper">
                  <div class="top">${this.t.continue}</div>
                </div>
              </site-menu-button>
            </div>
          </div>
        </main>
      </div>
      <footer
        itemscope
        itemtype="http://schema.org/WPFooter"
        .part="${this.editMode ? `edit-mode-active` : ``}"
      >
        <section class="footer-secondary">
          <div class="wrap">
            <slot name="footer-secondary"></slot>
            <site-region name="footerSecondary"></site-region>
          </div>
        </section>
        <section class="footer-primary">
          <div class="wrap">
            <slot name="footer-primary"></slot>
            <site-region name="footerPrimary"></site-region>
          </div>
        </section>
        <scroll-button position="left"></scroll-button>
      </footer>
    `;
  }

  // properties available to the custom element for data binding
  static get properties() {
    let props = {};
    if (super.properties) {
      props = super.properties;
    }
    return {
      ...props,
      dataPalette: { type: Number, reflect: true, attribute: "data-palette" },
      searchTerm: {
        type: String,
      },
      siteDescription: {
        type: String,
      },
      imageLink: {
        type: String,
      },
      image: {
        type: String,
      },
      imageAlt: {
        type: String,
      },
      pageTimestamp: {
        type: Number,
      },
    };
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "polaris-invent-theme";
  }

  appStoreReady(_e) {
    if (globalThis.HaxStore && globalThis.HaxStore.requestAvailability()) {
      let store = globalThis.HaxStore.requestAvailability();
      // elements that are in HAXcms that are injected regardless of what editor says
      // because the CMS controls certain internal connectors
      [
        "polaris-cta",
        "polaris-mark",
        "polaris-story-card",
        "polaris-tile",
        "media-quote",
      ].map((name) => {
        let el = globalThis.document.createElement(name);
        store.haxAutoloader.appendChild(el);
      });
      this.windowControllersLoaded.abort();
    }
  }
  /**
   * Add elements to cheat on initial paint here
   */
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("polaris-invent-theme", "start"),
    ];
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      searchSite: "Search site",
      search: "Search",
      goBack: "Go back",
      continue: "Continue",
      siteTools: "Site tools",
    };
    this.dataPalette = 8;
    // forcibly set things about the RPG toast for this design
    if (HAXCMSToastInstance && HAXCMSToastInstance.style) {
      HAXCMSToastInstance.style.setProperty(
        "--rpg-character-toast-display",
        "none",
      );
      HAXCMSToastInstance.style.setProperty(
        "--rpg-character-toast-mid-background-image",
        "none",
      );
      HAXCMSToastInstance.style.setProperty(
        "--rpg-character-toast-right-background-image",
        "none",
      );
      HAXCMSToastInstance.style.setProperty(
        "--rpg-character-toast-left-background-image",
        "none",
      );
      HAXCMSToastInstance.style.setProperty(
        "--rpg-character-toast-mid-padding",
        0,
      );
      HAXCMSToastInstance.style.setProperty(
        "--rpg-character-toast-height",
        "96px",
      );
      HAXCMSToastInstance.style.backgroundColor =
        "light-dark(var(--ddd-accent-6), var(--ddd-primary-4))";
    }
    this.windowControllersLoaded = new AbortController();
    globalThis.addEventListener &&
      globalThis.addEventListener(
        "hax-store-app-store-loaded",
        this.appStoreReady.bind(this),
        {
          once: true,
          passive: true,
          signal: this.windowControllersLoaded.signal,
        },
      );
    // @todo support injection of blocks specific to polaris
    // this way we can have blocks whos definitions only get
    // loaded in when we have a theme that intentionally
    // has been designed around them
    this.searchTerm = "";
    this.imageAlt = "";
    this.image = "";
    this.imageLink = "";
    this.__disposer = this.__disposer ? this.__disposer : [];

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.themeData.variables);
        Promise.resolve().then(() => {
          if (store.themeData && store.themeData.variables) {
            const vars = _mobx_val_0;
            this.imageAlt = vars.imageAlt;
            this.image = vars.image;
            this.imageLink = vars.imageLink;
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.siteDescription);
        Promise.resolve().then(() => {
          this.siteDescription = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeManifestIndex);
        Promise.resolve().then(() => {
          this.activeManifestIndex = _mobx_val_0;
        });
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(
          store.activeItem && store.activeItem.metadata
            ? store.activeItem.metadata.updated
            : null,
        );
        Promise.resolve().then(() => {
          if (_mobx_val_0) {
            this.pageTimestamp = _mobx_val_0;
          }
        });
      }),
    );
  }

  /**
   * Delay importing site-search until we click to open it directly
   */
  siteModalClick(_e) {
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js"
    ).then((_m) => {
      if (store.getInternalRoute() !== 'displays/search') {
        globalThis.history.replaceState({}, null, "x/displays/search");
      }
      const params = new URLSearchParams(store.currentRouterLocation.search);
      const input = globalThis.SimpleModal.requestAvailability().querySelector("site-search").shadowRoot.querySelector("simple-fields-field");
      input.focus();
      // if we have a search param already, set it to the field on open
      if (params.get("search")) {
        input.value = params.get("search");
        // stall to allow value to be set
        setTimeout(() => {
          input.select();          
        }, 0);
      }
    });
  }
}
globalThis.customElements.define(PolarisInventTheme.tag, PolarisInventTheme);
export { PolarisInventTheme };
