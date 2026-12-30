/**
 * Copyright 2025 The Pennsylvania State University
 * Copyright 2025 btopro
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html } from "lit";
// the design tokens every size and color here is set from: with none loaded
// a visitor got the page unstyled (haxtheweb/issues#3596)
import {
  DDDVariables,
  DDDPaletteStyles,
} from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "./journey-menu.js";
// import "./journey-scroll-top.js";
import "@haxtheweb/scroll-button/scroll-button.js";
import { JourneySidebarThemeStyles } from "./journey-sidebar-theme-styles.js"; // custom styles for this theme

/**
 * @title Journey Side
 * `JourneySidebarTheme based on HAXCMS theming ecosystem`
 * @haxcms-theme-hidden true
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSLitElementTheme - A class that provides correct baseline wiring to build a new theme that HAX can use
 *
 * @documentation - see HAX docs to learn more about theming
 *  - Custom theme development - https://haxtheweb.org/documentation/developers/haxsite/custom-theme-development
 *  - Theme Blocks - https://haxtheweb.org/documentation/developers/theme-blocks
 *  - DDD - https://haxtheweb.org/documentation/ddd
 *  - Data Store - https://haxtheweb.org/documentation/developers/haxsite/data-store
 * @element journey-sidebar-theme
 * @haxcms-theme-description A story or portfolio site told as a journey, with a gray left menu beside large page titles.
 */
class JourneySidebarTheme extends HAXCMSLitElementTheme {
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "journey-sidebar-theme";
  }

  // set defaults or tie into the store
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/journey-sidebar-theme.en.json", import.meta.url)
          .href + "/../",
    });
    this.dataPalette = 11;
    this._items = [];
    this.activeId = null;
    autorun(() => {
      const _mobx_val_0 = toJS(store.activeId);
      const _mobx_val_1 = toJS(
        store.manifest && store.manifest.items ? store.manifest.items : [],
      );
      Promise.resolve().then(() => {
        this.activeId = _mobx_val_0;
        this._items = _mobx_val_1;
      });
    });
  }

  // properties to respond to the activeID and list of items
  static get properties() {
    return {
      ...super.properties,
      dataPalette: { type: Number, reflect: true, attribute: "data-palette" },
      activeId: { type: String },
      _items: { type: Array },
    };
  }

  // allows for global styles to be set against the entire document
  // you can also use this to cascade styles down to the theme
  // but the more common reason is to influence the body or other things
  // put into the global index.html context by the system itself
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      DDDVariables,
      DDDPaletteStyles,
      dddReadingProse("journey-sidebar-theme", "start"),
      css`
        :root {
          --journey-theme-bg-light: var(
            --ddd-palette-color-5,
            var(--ddd-theme-default-white)
          );
          --journey-theme-bg-dark: var(
            --ddd-palette-color-1,
            var(--ddd-theme-default-coalyGray)
          );
          --journey-theme-text-light: var(
            --ddd-palette-text-color-5,
            var(--ddd-theme-default-nittanyNavy)
          );
          --journey-theme-text-dark: var(
            --ddd-palette-text-color-1,
            var(--ddd-theme-default-white)
          );
          color-scheme: light dark;
        }

        body {
          padding: var(--ddd-spacing-0);
          margin: var(--ddd-spacing-0);
          background-color: light-dark(
            var(--journey-theme-bg-light),
            var(--journey-theme-bg-dark)
          );
          color: light-dark(
            var(--journey-theme-text-light),
            var(--journey-theme-text-dark)
          );
          transition:
            background-color var(--ddd-duration-normal, 0.3s) ease,
            color var(--ddd-duration-normal, 0.3s) ease;
        }

        /* page content is light DOM, out of reach of the shadow main a
           rule: its links take the palette's link role too ("body"
           outranks DDD's global body a:any-link rule); a link inside a DDD
           accent or primary fill keeps the text color DDD pairs with it */
        body
          journey-sidebar-theme
          a:any-link:not(:is([data-accent], [data-primary]) a) {
          color: var(--text-heading);
        }

        body.dark-mode {
          background-color: var(--journey-theme-bg-dark);
          color: var(--journey-theme-text-dark);
          color-scheme: only dark;
        }

        @media (prefers-color-scheme: dark) {
          body:not(.light-mode) {
            background-color: var(--journey-theme-bg-dark);
            color: var(--journey-theme-text-dark);
            color-scheme: only dark;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          body {
            transition: none;
          }
        }
      `,
    ];
  }

  //styles function
  static get styles() {
    return [
      super.styles,
      DDDReadingSurface,
      css`
        /* signed in, the editor's top bar is pinned over the top of the
           page: the phone menu button and menu start below it */
        :host([is-logged-in]) journey-menu {
          --journey-menu-top-offset: var(--top-bar-height, 64px);
        }
        /* in light mode the page is tinted with a palette color, so list
           markers take the palette's marker mixed toward the text color
           to keep 3:1 */
        :host {
          --ddd-palette-marker-on-surface: light-dark(
            color-mix(in oklab, var(--ddd-palette-marker) 75%, currentColor),
            var(--ddd-palette-marker)
          );
          --ddd-palette-secondary-on-surface: light-dark(
            color-mix(in oklab, var(--ddd-palette-secondary) 75%, currentColor),
            var(--ddd-palette-secondary)
          );
        }
        /* reading pass adjustments for this theme */
        #slot {
          padding-block-start: var(--ddd-spacing-6);
        }
      `,
      JourneySidebarThemeStyles,
    ];
  }

  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <journey-menu .items="${this._items}" .activeId="${this.activeId}">
      </journey-menu>

      <main>
        <site-active-title></site-active-title>
        <article>
          <!-- this block and names are required for HAX to edit the content of the page. contentcontainer, slot, and wrapping the slot. -->
          <div id="contentcontainer" class="ddd-reading" tabindex="-1">
            <div id="slot"><slot></slot></div>
          </div>
        </article>
      </main>
      <scroll-button></scroll-button>
    `;
  }
}
globalThis.customElements.define(JourneySidebarTheme.tag, JourneySidebarTheme);
export { JourneySidebarTheme };
