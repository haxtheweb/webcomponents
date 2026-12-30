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
import { JourneyTopbarThemeStyles } from "./journey-topbar-theme-styles.js";

/**
 * @title Journey Top
 * `JourneyTopbarTheme based on HAXCMS theming ecosystem`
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
 * @element journey-topbar-theme
 * @haxcms-theme-description A journey-style story site with a black top menu bar in place of the timeline.
 */
class JourneyTopbarTheme extends HAXCMSLitElementTheme {
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "journey-topbar-theme";
  }

  // set defaults or tie into the store
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      pageNavigation: "Page navigation",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/journey-topbar-theme.en.json", import.meta.url)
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
      dddReadingProse("journey-topbar-theme", "start"),
      css`
        :root {
          color-scheme: light dark;
          --my-theme-low-tone: var(
            --ddd-palette-color-5,
            var(--ddd-theme-default-slateMaxLight)
          );
          --my-theme-high-tone: var(
            --ddd-palette-color-1,
            var(--ddd-theme-default-coalyGray)
          );
        }
        body {
          padding: var(--ddd-spacing-0);
          margin: var(--ddd-spacing-0);
          background-color: light-dark(
            var(--my-theme-low-tone),
            var(--my-theme-high-tone)
          );
        }
        body.dark-mode {
          background-color: var(--my-theme-high-tone);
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
        /* reading pass adjustments for this theme */
        .ddd-reading {
          --ddd-theme-measure: var(--ddd-content-width-md);
        }
        #slot {
          padding-block-start: var(--ddd-spacing-5);
        }
      `,
      JourneyTopbarThemeStyles,
    ];
  }

  // render function
  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <header>
        <div class="topbar-container">
          <nav class="topbar-scroll" aria-label="${this.t.pageNavigation}">
            <ul>
              ${this._items.map(
                (item) => html`
                  <li class="${item.id === this.activeId ? "active" : ""}">
                    <a href="${item.slug}">${item.title}</a>
                  </li>
                `,
              )}
            </ul>
          </nav>
        </div>
      </header>

      <main>
        <site-active-title></site-active-title>
        <article>
          <!-- this block and names are required for HAX to edit the content of the page. contentcontainer, slot, and wrapping the slot. -->
          <div id="contentcontainer" class="ddd-reading">
            <div id="slot"><slot></slot></div>
          </div>
        </article>
      </main>
      <scroll-button></scroll-button>
    `;
  }
}
globalThis.customElements.define(JourneyTopbarTheme.tag, JourneyTopbarTheme);
export { JourneyTopbarTheme };
