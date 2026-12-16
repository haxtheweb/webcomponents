/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSRememberRoute } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSRememberRoute.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-button.js";
import "@haxtheweb/scroll-button/scroll-button.js";
import { autorun, toJS } from "mobx";
import { TerribleReflowStyles } from "./terrible-reflow-styles.js";
/**
 * @title Terrible hockey
 * `themes inspired by creations by btopro from his youth. legitimate, terrible websites.`
 *
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSTheme - A super class that provides correct baseline wiring to build a new theme
 *
 * @haxcms-theme-category Fun, Website
 * @haxcms-theme-description A deliberately terrible 90s hockey fan page, for fun or for showing how far the web has come.
 * @haxcms-theme-internal false
 * @haxcms-theme-terrible true
 * @demo demo/index.html
 * @element terrible-themes
 */
const skater = new URL("./assets/SKATER.gif", import.meta.url).href;
// first frame of SKATER.gif, shown instead of the looping animation when the
// visitor asks for reduced motion (WCAG 2.2.2 Pause, Stop, Hide)
const skaterStill = new URL("./assets/SKATER-still.png", import.meta.url).href;
class TerribleBestThemes extends HAXCMSRememberRoute(
  HAXCMSThemeParts(HAXCMSLitElementTheme),
) {
  /**
   * Add elements to cheat on initial paint here
   */
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      siteNavigation: "Site navigation",
      backToTop: "Back to top",
    };
    // do NOT reassign this.__disposer here: the constructor chain
    // (HAXCMSLitElementTheme + HAXCMSThemeParts + HAXCMSRememberRoute)
    // already pushed its constructor-time autoruns into it; a fresh array
    // would orphan them so disconnectedCallback never disposes them
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeManifestIndex);
        Promise.resolve().then(() => {
          this.activeManifestIndex = _mobx_val_0;
        });
      }),
    );
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        body {
          background-color: #e6fbff;
        }
        body.dark-mode {
          background-color: #020613;
          color: #f5f5f5;
        }
        @media (prefers-color-scheme: dark) {
          body {
            background-color: #020613;
            color: #f5f5f5;
          }
        }
      `,
    ];
  }

  static get styles() {
    // support for using in other classes
    let styles = [];
    if (super.styles) {
      styles = super.styles;
    }
    return [
      styles,
      css`
        :host {
          /* light-mode list markers keep 3:1 on the tinted page: palette markers
             lighter than this are darkened to it, the rest keep their color */
          --ddd-palette-marker-light-max: 0.61;
          display: block;
          color-scheme: light dark;
        }
        :host([dark-mode]) {
          color: #f5f5f5;
        }
        table {
          padding: 25px 10vw;
        }
        site-menu {
          --site-menu-active-color: navy;
          --site-menu-item-active-item-color: white;
          --map-menu-item-a-active-color: navy;
          --map-menu-item-a-active-background-color: white;
        }
        :host([dark-mode]) site-menu {
          --site-menu-active-color: #9bbcff;
          --site-menu-item-active-item-color: #020613;
          --map-menu-item-a-active-color: #020613;
          --map-menu-item-a-active-background-color: #9bbcff;
        }
        /* scroll-button hides itself below 600px; its landmark goes too */
        @media (max-width: 600px) {
          .back-to-top {
            display: none;
          }
        }
        scroll-button {
          position: fixed;
          bottom: 0;
          --simple-icon-height: 100px;
          --simple-icon-width: 100px;
          right: 16px;
          color: navy;
          --scroll-button-color: navy;
          --scroll-button-background-color: white;
          --scroll-button-tooltip-background-color: white;
          --scroll-button-tooltip-color: navy;
        }
        :host([dark-mode]) scroll-button {
          color: #9bbcff;
          --scroll-button-color: #9bbcff;
          --scroll-button-background-color: #020613;
          --scroll-button-tooltip-background-color: #020613;
          --scroll-button-tooltip-color: #9bbcff;
        }
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        table {
          max-width: 100%;
        }
        @media (max-width: 600px) {
          /* stack the layout columns instead of hiding the outer cells so no
             cell content can ever be lost on phones; the table is role
             presentation layout only so block restacking is safe */
          :host table tbody tr {
            display: block;
          }
          :host table tbody tr td {
            display: block;
            width: 100%;
          }
        }
        @media (prefers-color-scheme: dark) {
          :host {
            color: #f5f5f5;
          }
        }
      `,
      TerribleReflowStyles,
    ];
  }
  /**
   * LitElement render callback
   */
  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <table
        role="presentation"
        width="100%"
        border="0"
        cellspacing="0"
        cellpadding="0"
      >
        <tbody>
          <tr valign="top">
            <td style="background-image:url('${this._skaterSrc()}')">
              <img
                src="${this._skaterSrc()}"
                width="68"
                height="72"
                border="0"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </td>
            <td align="center">
              <main id="contentcontainer" tabindex="-1">
                <site-active-title></site-active-title>
                <section id="slot">
                  <slot></slot>
                </section>
              </main>
            </td>
            <td style="background-image:url('${this._skaterSrc()}')">
              <img
                src="${this._skaterSrc()}"
                width="68"
                height="72"
                border="0"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </td>
          </tr>
          <tr>
            <td style="background-image:url('${this._skaterSrc()}')"></td>
            <td align="center">
              <nav aria-label="${this.t.siteNavigation}">
                <site-menu-button
                  type="prev"
                  position="right"
                  class="navigation"
                ></site-menu-button>
                <site-menu-button
                  type="next"
                  position="left"
                  class="navigation"
                ></site-menu-button>
                <site-menu></site-menu>
              </nav>
            </td>
            <td style="background-image:url('${this._skaterSrc()}')"></td>
          </tr>
        </tbody>
      </table>
      <nav class="back-to-top" aria-label="${this.t.backToTop}">
        <scroll-button></scroll-button>
      </nav>
    `;
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "terrible-best-themes";
  }
  /**
   * life cycle, element is afixed to the DOM
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
  }
  static get properties() {
    return {
      ...super.properties,
      _reducedMotion: { type: Boolean, state: true },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    this.__motionMQ = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
    this.__motionMQHandler = (e) => {
      this._reducedMotion = e.matches;
    };
    this.__motionMQ.addEventListener("change", this.__motionMQHandler);
    this._reducedMotion = this.__motionMQ.matches;
  }
  disconnectedCallback() {
    if (this.__motionMQ) {
      this.__motionMQ.removeEventListener("change", this.__motionMQHandler);
    }
    super.disconnectedCallback();
  }
  _skaterSrc() {
    return this._reducedMotion ? skaterStill : skater;
  }
}
globalThis.customElements.define(TerribleBestThemes.tag, TerribleBestThemes);
export { TerribleBestThemes };
