/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/site/site-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/progress/my-learning-button.js";
import { LTIResizingMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/LTIResizingMixin.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HAXCMSLearnerProgressMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSLearnerProgressMixin.js";
import { HAXCMSReadingSettingsMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSReadingSettingsMixin.js";
/**
 * @title Learn2
 * @haxcms-theme-category Website, Course, Documentation
 * @haxcms-theme-description Courses and documentation with a dark menu column, search and print tools, and previous and next arrows.
 * @haxcms-theme-layout Sidebar
 * @element learn-two-theme
 * `Learn2 theme for HAXcms`
 *
 * @demo demo/index.html
 */
class LearnTwoTheme extends LTIResizingMixin(
  HAXCMSReadingSettingsMixin(
    HAXCMSLearnerProgressMixin(DDDSuper(HAXCMSLitElementTheme)),
  ),
) {
  //styles function
  static get styles() {
    let styles = [];
    if (super.styles) {
      styles = super.styles;
    }
    return [
      styles,
      DDDReadingSurface,
      css`
        :host {
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          --__learn-two-theme-default-background: var(
            --learn-two-theme-default-background,
            light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-coalyGray)
            )
          );
          display: block;
          letter-spacing: var(--learn-two-theme-letter-spacing, -0.03rem);
          font-weight: var(--learn-two-theme-font-weight, 400);
          background: var(
            --learn-two-theme-background,
            var(--__learn-two-theme-default-background)
          );
          --learn-two-theme-menu-toggle-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          --learn-two-theme-menu-toggle-background: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-potentialMidnight)
          );
          --learn-two-theme-menu-toggle-border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }

        html,
        body {
          background: var(
            --learn-two-theme-html-body-background,
            var(--__learn-two-theme-default-background)
          );
        }

        h1,
        h2,
        h3,
        h4,
        h5,
        h6 {
          font-family: var(
            --learn-two-theme-headers-font-family,
            var(--__learn-two-theme-default-font-family)
          );
          font-weight: var(--learn-two-theme-headers-font-weight, 400);
          text-rendering: var(
            --learn-two-theme-headers-text-rendering,
            optimizeLegibility
          );
          line-height: var(--learn-two-theme-headers-line-height);
          letter-spacing: var(--learn-two-theme-headers-letter-spacing);
        }

        :host([hidden]) {
          display: none;
        }

        :host([edit-mode]) #slot {
          display: none;
        }

        #contentcontainer {
          padding: var(--learn-two-theme-contentcontainer-padding, 48px 96px);
          max-width: var(--learn-two-theme-contentcontainer-max-width, 900px);
          margin: var(--learn-two-theme-contentcontainer-margin, auto);
        }

        .header {
          background: var(
            --learn-two-theme-header-background,
            var(
              --learn-two-theme-menu-color,
              light-dark(
                var(--ddd-theme-default-coalyGray),
                var(--ddd-theme-default-potentialMidnight)
              )
            )
          );
          color: var(
            --learn-two-theme-header-color,
            var(--ddd-theme-default-white)
          );
          text-align: center;
          padding: 0 0 16px;
        }
        @media (min-width: 901px) {
          :host([is-logged-in]) .drawer {
            top: 56px;
            height: calc(100vh - 56px);
          }
        }
        site-git-corner {
          top: 0;
          right: 0;
          position: absolute;
          z-index: 1000;
        }

        simple-icon-button:not(:defined),
        site-breadcrumb:not(:defined),
        site-print-button:not(:defined),
        site-modal:not(:defined),
        site-git-corner:not(:defined),
        site-menu-button:not(:defined) {
          display: none;
        }
        site-breadcrumb {
          display: block;
          --site-breadcrumb-color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-slateLight)
          );
          --site-breadcrumb-color-hover: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-white)
          );
          --site-breadcrumb-decoration-color-hover: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-white)
          );
          --site-breadcrumb-last-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          --site-breadcrumb-separator-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        :host([responsive-size="xs"]) site-breadcrumb,
        :host([responsive-size="sm"]) site-breadcrumb {
          display: none;
        }
        site-print-button {
          color: var(--site-print-button-color, var(--ddd-theme-default-white));
          margin: var(--ddd-spacing-1);
        }
        site-modal {
          margin: var(--ddd-spacing-1);
          display: inline-flex;
        }
        /* My learning (ring only, like clean-two's icon rail) before search */
        my-learning-button {
          margin: var(--ddd-spacing-1);
        }

        simple-icon-button,
        site-print-button {
          color: var(--ddd-theme-default-white);
          --simple-icon-fill-color: var(--ddd-theme-default-white);
          --haxcms-tooltip-color: var(--ddd-theme-default-white);
          --haxcms-tooltip-background-color: var(--ddd-theme-default-coalyGray);
        }

        h-a-x {
          padding: 0 !important;
        }

        :host([edit-mode]) {
          opacity: 1;
        }

        :host([edit-mode]) .drawer {
          opacity: var(--ddd-opacity-20, 0.2);
          pointer-events: none;
        }

        git-corner {
          float: right;
        }

        .drawer {
          opacity: 1;
          position: fixed;
          top: 0;
          left: 0;
          width: 300px;
          height: 100vh;
          overflow-y: auto;
          transition: var(--ddd-duration-normal, 0.3s)
            var(--ddd-timing-linear, linear) all;
          box-shadow: var(
            --learn-two-theme-drawer-box-shadow,
            var(--ddd-boxShadow-sm)
          );
          background-color: var(
            --learn-two-theme-menu-color,
            light-dark(
              var(--ddd-theme-default-coalyGray),
              var(--ddd-theme-default-potentialMidnight)
            )
          );
          z-index: var(--ddd-z-sticky, 200);
        }

        #menubutton,
        #menubutton2 {
          display: none;
          color: var(--learn-two-theme-menu-toggle-color);
          --simple-icon-color: var(--learn-two-theme-menu-toggle-color);
          --simple-icon-fill-color: var(--learn-two-theme-menu-toggle-color);
          background-color: var(--learn-two-theme-menu-toggle-background);
          border: 1px solid var(--learn-two-theme-menu-toggle-border-color);
          border-radius: var(--ddd-radius-sm);
        }

        site-menu-button:not([disabled]):hover,
        site-menu-button:not([disabled]):active,
        site-menu-button:not([disabled]):focus-visible {
          opacity: 1;
          background-color: var(
            --site-menu-button-button-hover-background-color,
            var(--ddd-theme-default-limestoneLight)
          );
        }
        site-menu-button {
          --site-menu-button-icon-fill-color: var(
            --haxcms-user-styles-color-theme-color-1
          );
          --haxcms-tooltip-color: var(--haxcms-user-styles-color-theme-color-2);
          --haxcms-tooltip-background-color: var(
            --haxcms-user-styles-color-theme-color-1
          );
          --site-menu-button-button-hover-background-color: var(
            --learn-two-theme-menu-button-hover-background-color,
            var(--ddd-theme-default-limestoneLight)
          );
        }
        site-menu-button {
          --site-menu-button-icon-width: var(--ddd-icon-xl);
          --site-menu-button-icon-height: var(--ddd-icon-xl);
        }
        site-menu-button[type="next"] {
          right: 0;
        }

        site-menu-button[type="next"] {
          right: 0;
          left: unset;
        }

        site-title {
          position: relative;
          overflow: hidden;
          color: var(--ddd-theme-default-white);
        }

        site-menu {
          background-color: var(
            --learn-two-theme-menu-color,
            light-dark(
              var(--ddd-theme-default-coalyGray),
              var(--ddd-theme-default-potentialMidnight)
            )
          );
          color: var(--ddd-theme-default-white);
          padding: 0;
          height: calc(100vh - 116px);
          --site-menu-color: var(--ddd-theme-default-white);
          --map-menu-item-a-active-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          overflow: auto;

          --site-menu-active-color: var(
            --haxcms-user-styles-color-theme-color-3
          );
          --site-menu-item-active-item-color: var(
            --learn-two-theme-menu-item-active-item-color,
            light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-slateGray)
            )
          );
          --haxcms-tooltip-color: var(--ddd-theme-default-infoLight);
          --haxcms-tooltip-background-color: var(--ddd-theme-default-info);
          --map-menu-item-a-active-background-color: var(
            --learn-two-theme-menu-item-active-background-color,
            light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-slateGray)
            )
          );
          font-family: var(--ddd-font-navigation);
          --site-menu-font-size: var(--ddd-font-size-3xs);
        }

        :host([is-logged-in]) site-menu {
          height: calc(100vh - 162px);
        }

        .layout {
          position: relative;
          min-height: -moz-available;
          min-height: -webkit-fill-available;
          min-height: fill-available;
        }
        main {
          margin-left: 300px;
        }

        site-menu-button {
          position: fixed;
          top: 40vh;
          bottom: 20vh;
          margin: 0 20px;
          max-width: 150px;
          min-width: 90px;
          justify-content: center;
          align-content: center;
          flex-direction: column;
          font-size: 40px;
          text-align: center;
          transition: all 0.35s ease;
          display: flex;
          align-items: center;
          left: 300px;
          z-index: 1;
          --site-menu-button-icon-width: var(--ddd-icon-xl);
          --site-menu-button-icon-height: var(--ddd-icon-xl);
          --site-menu-button-icon-fill-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
        }

        site-title {
          padding: var(--ddd-spacing-4);
          color: var(--ddd-theme-default-white);
          --site-title-link-display: inline-block;
          --site-title-link-h1-display: inline-block;
          --site-title-link-text-decoration: none;
          --site-title-heading-font-family: var(
            --__learn-two-theme-default-font-family
          );
          --site-title-heading-font-size: var(--ddd-font-size-ms);
          --site-title-heading-margin: 0;
          --site-title-heading-padding: 0;
          --site-title-heading-text-align: center;
          --site-title-heading-text-rendering: optimizelegibility;
          --site-title-heading-font-weight: 100;
        }
        site-active-title {
          --site-active-title-margin: 0px;
          --site-active-title-padding: 0px;
          margin: 0;
          padding: 0;
          display: block;
        }
        site-active-title h1 {
          margin: var(--ddd-spacing-4) 0;
          padding: 0;
          font-size: var(--ddd-font-size-ml);
        }
        @media (max-width: 900px) {
          #contentcontainer {
            padding: var(--ddd-spacing-4) var(--ddd-spacing-6);
          }
          #menubutton {
            display: inline-flex;
            margin: var(--ddd-spacing-3);
          }
          #menubutton2 {
            display: inline-flex;
            position: absolute;
            z-index: 1;
            margin: var(--ddd-spacing-3);
          }
          site-menu-button {
            bottom: 0;
            top: unset;
          }
          site-menu-button[type="prev"] {
            left: 0;
          }
          :host([opened]) site-menu-button[type="prev"],
          :host([opened]) site-menu-button[type="next"] {
            display: none;
          }
          main {
            margin-left: 0;
          }
          .drawer {
            transform: translateX(-100%);
            z-index: calc(var(--ddd-z-modal, 10000) + 6);
          }
          .drawer.opened {
            transform: translateX(0);
          }
          .scrim {
            display: block;
            position: fixed;
            inset: 0;
            background: rgba(80, 80, 80, 0.8);
            z-index: calc(var(--ddd-z-modal, 10000) + 5);
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s var(--ddd-timing-linear, linear);
          }
          .scrim.opened {
            opacity: 1;
            pointer-events: auto;
          }
        }
      `,
    ];
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("learn-two-theme"),
    ];
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      toggleSiteMenu: "Toggle site menu",
      searchSite: "Search site",
      search: "Search",
      siteNavigation: "Site navigation",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/learn-two-theme.en.json", import.meta.url).href +
        "/../",
    });
    this.HAXCMSThemeSettings.autoScroll = true;
    // initialize the drawer state so aria-expanded renders a valid state
    // ("false") on the very first render instead of an empty attribute
    this.opened = false;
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
        "@haxtheweb/haxcms-elements/lib/ui-components/site/site-print-button.js"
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
        "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-git-corner.js"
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
      // weird looking but forces focus when it opens the search form
      globalThis.SimpleModal.requestAvailability().querySelector("site-search").shadowRoot.querySelector("simple-fields-field").focus();
    });
  }
  /**
   * The chrome reads only --ddd-* tokens, so a site can give this theme
   * another design system (metadata.theme.designSystem: carbon, ...)
   */
  static get acceptsDesignSystems() {
    return true;
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "learn-two-theme";
  }

  // render function
  render() {
    return html`
      <div class="layout">
        <a class="skip-link" href="#contentcontainer"
          >${this.t.skipToContent}</a
        >
        <simple-icon-button-lite
          id="menubutton"
          icon="menu"
          @click="${this.toggleDrawer}"
          title="${this.t.toggleSiteMenu}"
          aria-expanded="${this.opened}"
          aria-controls="drawer"
        ></simple-icon-button-lite>
        <div
          class="drawer ${this.opened ? "opened" : ""}"
          id="drawer"
          ?inert="${this._drawerMode && !this.opened}"
        >
          <simple-icon-button-lite
            id="menubutton2"
            icon="menu"
            @click="${this.toggleDrawer}"
            title="${this.t.toggleSiteMenu}"
            aria-expanded="${this.opened}"
            aria-controls="drawer"
          ></simple-icon-button-lite>
          <header class="header-wrapper">
            <div class="header">
              <site-title
                ?disabled="${this.editMode}"
                part="site-title"
              ></site-title>
              <my-learning-button
                compact
                class="learning-btn"
                part="my-learning-btn"
              ></my-learning-button>
              <site-modal
                @site-modal-click="${this.siteModalClick}"
                ?disabled="${this.editMode}"
                icon="icons:search"
                title="${this.t.searchSite}"
                button-label="${this.t.search}"
                part="search-btn"
              >
                <site-search></site-search>
              </site-modal>
              <site-print-button
                ?disabled="${this.editMode}"
                position="top"
                part="print-btn"
              ></site-print-button>
              ${this.ReadingSettingsButton("right", "below")}
            </div>
          </header>
          <nav aria-label="${this.t.siteNavigation}">
            <site-menu part="site-menu"></site-menu>
          </nav>
        </div>
        <div
          class="scrim ${this.opened ? "opened" : ""}"
          role="presentation"
          @click="${this._closeDrawer}"
        ></div>
        <main class="haxcms-reading-page">
          <site-menu-button type="prev"></site-menu-button>
          <article id="contentcontainer" class="ddd-reading">
            <site-git-corner part="git-corner-btn"></site-git-corner>
            <site-breadcrumb part="page-breadcrumb"></site-breadcrumb>
            <site-active-title part="page-title"></site-active-title>
            <section id="slot">
              <slot></slot>
            </section>
          </article>
          <site-menu-button type="next" position="left"></site-menu-button>
        </main>
      </div>
    `;
  }

  /**
   * Mix in an opened status
   */
  static get properties() {
    return {
      ...super.properties,
      opened: {
        type: Boolean,
        reflect: true,
      },
      _drawerMode: { type: Boolean, state: true },
    };
  }
  /**
   * Below 900px the menu is an off-screen drawer while closed; track
   * that so the closed drawer can be made inert (out of the tab order and
   * the accessibility tree). Above it the menu stays visible either way.
   */
  connectedCallback() {
    super.connectedCallback();
    this.__drawerMQ = globalThis.matchMedia("(max-width: 900px)");
    this.__drawerMQHandler = (e) => {
      this._drawerMode = e.matches;
    };
    this.__drawerMQ.addEventListener("change", this.__drawerMQHandler);
    this._drawerMode = this.__drawerMQ.matches;
  }
  disconnectedCallback() {
    if (this.__drawerMQ) {
      this.__drawerMQ.removeEventListener("change", this.__drawerMQHandler);
    }
    super.disconnectedCallback();
  }
  toggleDrawer(_e) {
    this.opened = !this.opened;
  }
  _closeDrawer(_e) {
    this.opened = false;
  }
}
globalThis.customElements.define(LearnTwoTheme.tag, LearnTwoTheme);
export { LearnTwoTheme };
