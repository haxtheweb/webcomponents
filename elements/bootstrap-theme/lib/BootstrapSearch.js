/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, isServer } from "lit";
import "mobx";
import { adoptBootstrapStylesheet } from "./BootstrapStylesheetManager.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

class BootstrapSearch extends I18NMixin(LitElement) {
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      searchSiteContent: "Search site content",
      typeToSearch: "Type to search",
      searchInstructions:
        "Type to search site content. Press Enter to search or Escape to clear.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/bootstrap-breadcrumb.en.json", import.meta.url)
          .href + "/../",
    });
    this._bootstrapPath = this._resolveBootstrapStylesheetPath();
    this.searchText = "";
  }

  static get tag() {
    return "bootstrap-search";
  }

  static get properties() {
    return {
      // the site is in dark mode (bootstrap-theme sets it)
      darkMode: {
        type: Boolean,
        reflect: true,
        attribute: "dark-mode",
      },
      searchText: {
        type: String,
      },
    };
  }

  static get styles() {
    return [
      css`
        :host {
          float: right;
        }
        input {
          max-width: var(--bootstrap-search-max-width, 300px);
          width: var(--bootstrap-search-width, 100%);
        }
        input:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        /* Bootstrap's field border (#dee2e6) is 1.2:1 on white; its
           secondary gray keeps the field's edge at 3:1 or better in both
           schemes (WCAG 1.4.11). :host outranks .form-control */
        :host input {
          border-color: light-dark(#6c757d, #adb5bd);
        }
        .visually-hidden {
          position: absolute !important;
          width: 1px !important;
          height: 1px !important;
          padding: 0 !important;
          margin: -1px !important;
          overflow: hidden !important;
          clip: rect(0, 0, 0, 0) !important;
          white-space: nowrap !important;
          border: 0 !important;
        }

        /* a focus ring that reads on light and dark surfaces; outlines also
           survive forced colors, where box-shadows and backgrounds vanish */
        /* :host outranks Bootstrap's .form-control:focus { outline: 0 } */
        :host input:focus-visible {
          outline: 2px solid
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            );
          outline-offset: 2px;
        }
      `,
    ];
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
      <form class="d-flex" role="search" @submit=${this.handleSubmit}>
        <label for="bootstrap-search-input" class="visually-hidden"
          >${this.t.searchSiteContent}</label
        >
        <input
          id="bootstrap-search-input"
          class="form-control me-2"
          type="search"
          placeholder="${this.t.typeToSearch}"
          aria-label="${this.t.searchSiteContent}"
          aria-describedby="search-instructions"
          @input=${this.inputChanged}
          @keydown=${this.handleKeydown}
        />
        <div id="search-instructions" class="visually-hidden">
          ${this.t.searchInstructions}
        </div>
      </form>
    `;
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    adoptBootstrapStylesheet(this, this._bootstrapPath);
  }

  inputChanged(evt) {
    this.searchText = evt.target.value;
    this.dispatchEvent(
      new CustomEvent("search-changed", {
        bubbles: true,
        composed: true,
        detail: { searchText: this.searchText },
      }),
    );
  }

  handleSubmit(evt) {
    evt.preventDefault();
    // Form submission is handled by input change
  }

  handleKeydown(evt) {
    if (evt.key === "Escape") {
      evt.target.value = "";
      this.searchText = "";
      this.dispatchEvent(
        new CustomEvent("search-changed", {
          bubbles: true,
          composed: true,
          detail: { searchText: "" },
        }),
      );
    }
  }

  _resolveBootstrapStylesheetPath() {
    const packageURL = decodeURIComponent(import.meta.url);
    if (packageURL.indexOf("/node_modules/@haxtheweb/") !== -1) {
      return new URL(
        "../../../bootstrap/dist/css/bootstrap.min.css",
        packageURL,
      ).href;
    }
    return new URL(
      "../../../node_modules/bootstrap/dist/css/bootstrap.min.css",
      packageURL,
    ).href;
  }
}
globalThis.customElements.define(BootstrapSearch.tag, BootstrapSearch);
export { BootstrapSearch };
