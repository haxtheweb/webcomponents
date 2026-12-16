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
import "@haxtheweb/scroll-button/scroll-button.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { loadFontFamily } from "@haxtheweb/d-d-d/lib/fonts.js";
import { TerribleReflowStyles } from "./terrible-reflow-styles.js";
/**
 * @title Terrible Productionz
 * `themes inspired by creations by btopro from his youth. legitimate, terrible websites.`
 *
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSTheme - A super class that provides correct baseline wiring to build a new theme
 *
 * @haxcms-theme-category Fun, Website
 * @haxcms-theme-description A deliberately terrible early 2000s production company site with a dark film strip header, for fun.
 * @haxcms-theme-internal false
 * @haxcms-theme-terrible true
 * @demo demo/index.html
 * @element terrible-themes
 */
class TerribleProductionzThemes extends HAXCMSRememberRoute(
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
      sitesOfInterest: "Sites of Interest",
      siteNavigation: "Site navigation",
      backToTop: "Back to top",
      acidScorpioWebsite: "Acid Scorpio website",
      posted: "Posted:",
      titleLabel: "Title:",
      byAuthor: "By: {author}",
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
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          const manifest = _mobx_val_0;
          if (
            manifest &&
            manifest.metadata &&
            manifest.metadata.author &&
            manifest.metadata.author.name
          ) {
            this.author = manifest.metadata.author.name;
            this._authorSaved = true;
          } else if (manifest && manifest.author) {
            this.author = manifest.author;
          } else {
            this.author = "Ac|d-$CoRpI()";
          }
          if (!(
            manifest &&
            manifest.metadata &&
            manifest.metadata.author &&
            manifest.metadata.author.name
          )) {
            this._authorSaved = false;
          }
          this.requestUpdate();
        });
      }),
    );
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.style.backgroundImage = `url(${
        new URL("assets/header.jpg", import.meta.url).href
      }/../productionzbg.jpg)`;
    }
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        body {
          background-color: #2a2a2a;
          color: #d2d2d2;
        }
        body.dark-mode {
          background-color: #000000;
          color: #d2d2d2;
        }
      `,
    ];
  }

  /**
   * LitElement style callback
   */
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
          display: block;
          /* the page is dark in both modes: !important so the page's
             body.light-mode rule on the theme element can't turn it light,
             which would give the content's light-dark() colors (palette
             markers, headings) their light-page values on a dark page */
          color-scheme: only dark !important;
          --simple-tooltip-background: #000000;
          --simple-tooltip-opacity: 1;
          --simple-tooltip-text-color: #ffffff;
          --simple-tooltip-delay-in: 0;
          --simple-tooltip-border-radius: 0;
        }
        :host([dark-mode]) {
          --simple-tooltip-background: #000000;
          --simple-tooltip-text-color: #ffffff;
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
          color: lime;
          --scroll-button-color: lime;
          --scroll-button-background-color: black;
          --scroll-button-tooltip-background-color: black;
          --scroll-button-tooltip-color: lime;
        }
        .title-text {
          display: block;
          font-family: "Caveat", cursive;
          color: lime;
          background-position-x: -75px;
          background-repeat: repeat-x;
          background-position-y: center;
        }
        .title-text h1 {
          margin: 0;
          padding: 0;
        }
        .title-text h1 .site-active-title-icon {
          margin-top: -8px;
        }

        site-menu {
          color: white;
          --site-menu-active-color: lime;
          --site-menu-item-active-item-color: forestgreen;
          --haxcms-tooltip-color: lime;
          --haxcms-tooltip-background-color: var(
            --haxcms-user-styles-color-theme-color-1
          );
          --map-menu-item-a-active-color: black;
          --map-menu-item-a-active-background-color: lime;
        }
        section {
          padding: 25px;
        }
        #slot {
          max-width: 530px;
          width: 100%;
        }
        a {
          color: lime;
          text-decoration: none;
        }
        a:active {
          color: white;
          text-decoration: none;
        }
        a:hover {
          color: #00cc00;
          text-decoration: none;
        }

        a.sidebar {
          font-size: 14pt;
          text-decoration: none;
        }

        .posted {
          font-size: 12px;
        }
        simple-datetime {
          font-size: 12px;
          display: inline-block;
        }
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        table {
          max-width: 100%;
        }
        @media (max-width: 820px) {
          :host table {
            width: 100% !important;
          }
        }
      `,
      TerribleReflowStyles,
    ];
  }
  /**
   * LitElement render callback
   */
  /** "by {author}", the author's saved name changing in place */
  _byline() {
    const parts = this.t.byAuthor.split("{author}");
    if (parts.length !== 2 || !this._authorSaved) {
      return this.t.byAuthor.replace("{author}", () => this.author || "");
    }
    return html`${parts[0]}<haxcms-in-place address="site:authorName"
        ><span data-in-place-text>${this.author}</span></haxcms-in-place
      >${parts[1]}`;
  }

  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <div align="center">
        <table
          role="presentation"
          width="800"
          border="0"
          cellpadding="0"
          cellspacing="0"
        >
          <tbody>
            <tr>
              <td width="800" colspan="5" align="center">
                <img
                  src="${
                    new URL("assets/header.jpg", import.meta.url).href
                  }/../HEADER.jpg"
                  border="0"
                  align="absbottom"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </td>
            </tr>
            <tr>
              <td
                width="8"
                background="${
                  new URL("assets/header.jpg", import.meta.url).href
                }/../sidefilm.jpg"
                valign="top"
              ></td>
              <td width="128" valign="top">
                <nav aria-label="${this.t.siteNavigation}">
                  <site-menu></site-menu>
                </nav>
                <hr />
                <aside aria-label="${this.t.sitesOfInterest}">
                  &nbsp;${this.t.sitesOfInterest}
                  <hr />
                  <div align="center">
                    <a
                      href="http://www.acidscorpio.com/"
                      target="_blank"
                      rel="noopener"
                      ><img
                        src="${
                          new URL("assets/header.jpg", import.meta.url).href
                        }/../acid88.gif"
                        border="0"
                        width="88"
                        height="31"
                        vspace="3"
                        alt="${this.t.acidScorpioWebsite}"
                        loading="lazy"
                        decoding="async" /></a
                    ><br />
                  </div>
                </aside>
              </td>
              <td
                width="8"
                background="${
                  new URL("assets/header.jpg", import.meta.url).href
                }/../sidefilm.jpg"
                valign="top"
              ></td>
              <td width="20"></td>
              <td width="636" valign="top">
                <!-- *******************************************************
		THIS IS THE PLACE WHERE THE MAIN BODY FOR THE DOCs GOES
		********************************************************-->
                <main id="contentcontainer" role="main" tabindex="-1">
                  <site-active-title
                    class="title-text"
                    style="background-image: url(${
                      new URL("assets/header.jpg", import.meta.url).href
                    }/../movies.jpg)"
                  ></site-active-title>
                  <table
                    role="presentation"
                    border="1"
                    cellpadding="0"
                    cellspacing="0"
                    width="100%"
                  >
                    <tbody>
                      <tr>
                        <td>
                          <table role="presentation" width="100%">
                            <tbody>
                              <tr>
                                <td align="left">
                                  <p class="posted">
                                    ${this.t.posted}
                                    ${
                                      this.activeItem &&
                                      this.activeItem.metadata &&
                                      this.activeItem.metadata.created
                                        ? html`<simple-datetime
                                            unix
                                            .timestamp="${
                                              this.activeItem.metadata.created
                                            }"
                                          ></simple-datetime>`
                                        : ``
                                    }
                                  </p>
                                </td>
                                <td>
                                  <p class="posted">
                                    ${this.t.titleLabel}
                                    ${
                                      this.activeItem && this.activeItem.title
                                        ? html`<haxcms-in-place
                                            address="page:title:${
                                              this.activeItem.id
                                            }"
                                            ><span data-in-place-text
                                              >${this.activeItem.title}</span
                                            ></haxcms-in-place
                                          >`
                                        : ``
                                    }
                                  </p>
                                </td>
                                <td align="right">
                                  <p class="posted">${this._byline()}</p>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td>
                          <section id="slot">
                            <slot></slot>
                          </section>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </main>
                <!-- *******************************************************
		THIS IS WHERE THE MAIN BODY FOR THE DOCs ENDS
		********************************************************-->
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav class="back-to-top" aria-label="${this.t.backToTop}">
        <scroll-button></scroll-button>
      </nav>
    `;
  }
  static get properties() {
    return {
      ...super.properties,
      /**
       * The active item to render
       */
      activeItem: { type: Object },
      /**
       * The author of the item
       */
      author: { type: String },
    };
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "terrible-productionz-themes";
  }
  /**
   * life cycle, element is afixed to the DOM
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // HAX ships Caveat (d-d-d/lib/fonts): once per page, never Google
    this.__link = loadFontFamily("Caveat");
  }
  /**
   * life cycle, element is removed from the DOM
   */
  disconnectedCallback() {
    globalThis.document.body.style.removeProperty("background-image");
    if (this.__link) {
      this.__link.remove();
    }
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(
  TerribleProductionzThemes.tag,
  TerribleProductionzThemes,
);
export { TerribleProductionzThemes };
