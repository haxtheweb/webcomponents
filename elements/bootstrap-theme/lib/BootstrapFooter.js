/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, isServer } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { adoptBootstrapStylesheet } from "./BootstrapStylesheetManager.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

class BootstrapFooter extends I18NMixin(LitElement) {
  static get tag() {
    return "bootstrap-footer";
  }

  static get styles() {
    return [
      css`
        :host {
          margin-bottom: 10px;
          --simple-icon-height: 18px;
          --simple-icon-width: 18px;
          --simple-icon-color: var(--bootstrap-theme-link-color, #0a58ca);
        }
        :host .btn-outline-primary {
          color: var(--bootstrap-theme-link-color, #0a58ca);
          border-color: var(--bootstrap-theme-link-color, #0a58ca);
        }

        :host .btn-outline-primary:active,
        :host .btn-outline-primary:focus,
        :host .btn-outline-primary:hover {
          --simple-icon-color: white;
          color: #fff;
          background-color: var(--bootstrap-theme-link-color, #0a58ca);
          border-color: var(--bootstrap-theme-link-color, #0a58ca);
        }

        .container {
          display: flex;
          background-color: #e9ecef;
          border-radius: 5px;
          padding: 10px;
          -moz-box-shadow: inset 0 2px 4px 0 rgb(0 0 0 / 10%);
          -webkit-box-shadow: inset 0 2px 4px 0 rgb(0 0 0 / 10%);
          box-shadow: inset 0 2px 4px 0 rgb(0 0 0 / 10%);
        }

        .forward {
          margin-left: auto;
        }

        .backward {
          margin-right: auto;
        }

        simple-icon-lite {
          margin-bottom: 3px;
        }

        :host a {
          text-decoration: none;
          color: var(--bootstrap-theme-link-color, #0a58ca);
        }
        a:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        /* dark theme */
        :host([color-theme="1"]) {
          --simple-icon-color: var(--bootstrap-theme-dark-color);
        }

        :host([color-theme="1"]) .btn {
          color: var(--bootstrap-theme-dark-color);
          background-color: transparent;
          background-image: none;
          border-color: #adb5bd;
        }

        :host([color-theme="1"]) .btn:hover {
          color: var(--bootstrap-theme-dark-color);
          background-color: #6c757d;
          border-color: #6c757d;
        }

        :host([color-theme="1"]) .container {
          background-color: var(
            --bootstrap-theme-dark-secondary-background-color
          );
          -moz-box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
          -webkit-box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
          box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
        }

        /* OS dark mode with the default light theme inherits white text from
           the theme host, so the light footer container and its button text
           have to re-theme the same way the color-theme 1 treatment does */
        @media (prefers-color-scheme: dark) {
          :host([color-theme="0"]) .container {
            background-color: var(
              --bootstrap-theme-dark-secondary-background-color
            );
          }

          :host([color-theme="0"]) .btn {
            color: var(--bootstrap-theme-dark-color);
            border-color: #adb5bd;
          }
        }
        /* palenight theme */
        :host([color-theme="2"]) {
          --simple-icon-color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) .btn {
          color: var(--bootstrap-theme-palenight-color);
          background-color: transparent;
          background-image: none;
          border-color: #adb5bd;
        }

        :host([color-theme="2"]) .btn:hover {
          color: var(--bootstrap-theme-palenight-color);
          background-color: #6c757d;
          border-color: #6c757d;
        }

        :host([color-theme="2"]) .container {
          background-color: var(
            --bootstrap-theme-palenight-secondary-background-color
          );
          -moz-box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
          -webkit-box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
          box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
        }

        /* a focus ring that reads on light and dark surfaces; outlines also
           survive forced colors, where box-shadows and backgrounds vanish */
        :host .btn-outline-primary:focus-visible {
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

  static get properties() {
    return {
      _backwardItem: {
        type: Object,
      },
      _forwardItem: {
        type: Object,
      },
      colorTheme: {
        type: String,
        attribute: "color-theme",
      },
    };
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      pageNavigation: "Page navigation",
      goToPreviousPage: "Go to previous page: {title}",
      goToNextPage: "Go to next page: {title}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/bootstrap-breadcrumb.en.json", import.meta.url)
          .href + "/../",
    });
    this._bootstrapPath = this._resolveBootstrapStylesheetPath();
    this._forwardItem = {};
    this._backwardItem = {};
    this._activeItemIndex = -1;
    this._routerManifest = {};
    this.__disposer = this.__disposer ? this.__disposer : [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeManifestIndex);
        const _mobx_val_1 = toJS(store.routerManifest);
        Promise.resolve().then(() => {
          let storeActiveItemIndex = _mobx_val_0;
          let storeRouterManifest = _mobx_val_1;
          if (
            this._activeItemIndex !== storeActiveItemIndex ||
            this._routerManifest !== storeRouterManifest
          ) {
            this._activeItemIndex = storeActiveItemIndex;
            this._routerManifest = storeRouterManifest;
            if (
              storeRouterManifest &&
              storeRouterManifest.items &&
              storeRouterManifest.items[storeActiveItemIndex - 1]
            ) {
              this._backwardItem =
                storeRouterManifest.items[storeActiveItemIndex - 1];
            } else {
              this._backwardItem = null;
            }
            if (
              storeRouterManifest &&
              storeRouterManifest.items &&
              storeRouterManifest.items[storeActiveItemIndex + 1]
            ) {
              this._forwardItem =
                storeRouterManifest.items[storeActiveItemIndex + 1];
            } else {
              this._forwardItem = null;
            }
          }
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
      <nav
        class="container"
        role="navigation"
        aria-label="${this.t.pageNavigation}"
      >
        ${
          this._backwardItem && this._backwardItem.slug
            ? html`
                <a
                  class="btn btn-outline-primary backward"
                  href="${this._backwardItem.slug}"
                  role="button"
                  aria-label="${this.t.goToPreviousPage.replace(
                    "{title}",
                    () => this._backwardItem.title || "",
                  )}"
                >
                  <simple-icon-lite
                    icon="av:fast-rewind"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this._backwardItem.title}</span>
                </a>
              `
            : ""
        }
        ${
          this._forwardItem && this._forwardItem.slug
            ? html`
                <a
                  class="btn btn-outline-primary forward"
                  href="${this._forwardItem.slug}"
                  role="button"
                  aria-label="${this.t.goToNextPage.replace(
                    "{title}",
                    () => this._forwardItem.title || "",
                  )}"
                >
                  <span>${this._forwardItem.title}</span>
                  <simple-icon-lite
                    icon="av:fast-forward"
                    aria-hidden="true"
                  ></simple-icon-lite>
                </a>
              `
            : ""
        }
      </nav>
    `;
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    adoptBootstrapStylesheet(this, this._bootstrapPath);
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

globalThis.customElements.define(BootstrapFooter.tag, BootstrapFooter);
export { BootstrapFooter };
