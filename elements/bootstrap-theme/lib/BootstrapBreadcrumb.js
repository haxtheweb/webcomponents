/**
 * Copyright 2021 The Pennsylvania State University
 * Copyright 2021 collinkleest
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing, isServer } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { adoptBootstrapStylesheet } from "./BootstrapStylesheetManager.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

/**
 * `bootstrap-breadcrumb`
 * `Breadcrumb element for bootstrap theme`
 * @demo demo/index.html
 * @element bootstrap-breadcrumb
 */
class BootstrapBreadcrumb extends I18NMixin(LitElement) {
  static get styles() {
    return [
      css`
        :host {
          color-scheme: light dark;
          --bootstrap-dark-theme-secondary-background-color: #343a40;
          --simple-icon-height: 18px;
          --simple-icon-width: 18px;
          --simple-icon-color: light-dark(
            var(--bootstrap-theme-link-color, #0a58ca),
            var(--bootstrap-theme-link-color-dark, #6ea8fe)
          );
        }
        :host a {
          color: light-dark(
            var(--bootstrap-theme-link-color, #0a58ca),
            var(--bootstrap-theme-link-color-dark, #6ea8fe)
          );
        }

        .container {
          background-color: #e9ecef;
          border-radius: 5px;
        }

        .breadcrumb {
          -moz-box-shadow: inset 0 2px 4px 0 rgb(0 0 0 / 10%);
          -webkit-box-shadow: inset 0 2px 4px 0 rgb(0 0 0 / 10%);
          box-shadow: inset 0 2px 4px 0 rgb(0 0 0 / 10%);
          list-style-type: none;
          display: flex;
        }
        /* Bootstrap 5 dropped the breadcrumb's own padding (it is 0 unless
           set); keep the 0.75rem 1rem bar Bootstrap 4 drew. :host outranks
           the adopted Bootstrap sheet, which loads after these styles */
        :host .breadcrumb {
          --bs-breadcrumb-padding-x: 1rem;
          --bs-breadcrumb-padding-y: 0.75rem;
        }
        .breadcrumb-item {
          padding: 0.5rem 0.75rem;
          color: light-dark(black, white);
        }
        /* Bootstrap's own .breadcrumb-item.active gray (#6c757d) is under
           4.5:1 on both breadcrumb surfaces; use the darker / lighter
           Bootstrap grays so the current page stays readable */
        :host .breadcrumb-item.active {
          color: light-dark(
            var(--bootstrap-theme-breadcrumb-active-color, #495057),
            var(--bootstrap-theme-breadcrumb-active-color-dark, #adb5bd)
          );
        }
        :host([color-theme="1"]) .breadcrumb-item.active,
        :host([color-theme="2"]) .breadcrumb-item.active {
          color: var(--bootstrap-theme-breadcrumb-active-color-dark, #adb5bd);
        }

        simple-icon-lite {
          margin-bottom: 5px;
        }

        a:hover simple-icon-lite {
          text-decoration: underline;
        }

        /* dark mode */
        :host([color-theme="1"]) {
          --simple-icon-color: #b8b8b8;
        }

        :host([color-theme="1"]) simple-icon-lite:hover {
          --simple-icon-color: #fff;
        }

        :host([color-theme="1"]) .breadcrumb {
          background-color: var(
            --bootstrap-dark-theme-secondary-background-color
          );
          -moz-box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
          -webkit-box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
          box-shadow: inset 0 2px 4px 0
            rgb(var(--bootstrap-theme-light-secondary-background-color), 0.7);
        }

        :host([color-theme="1"]) .container {
          background-color: var(
            --bootstrap-dark-theme-secondary-background-color
          );
        }

        :host([color-theme="1"]) a {
          color: #b8b8b8;
        }

        :host([color-theme="1"]) a:hover {
          color: #fff;
        }

        /* palenight theme */
        :host([color-theme="2"]) {
          --simple-icon-color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) simple-icon-lite:hover {
          --simple-icon-color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) .breadcrumb {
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

        :host([color-theme="2"]) .container {
          background-color: var(
            --bootstrap-theme-palenight-secondary-background-color
          );
        }

        :host([color-theme="2"]) a {
          color: var(--bootstrap-theme-palenight-color);
        }

        :host([color-theme="2"]) a:hover {
          color: var(--bootstrap-theme-palenight-color);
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
      `,
    ];
  }

  static get tag() {
    return "bootstrap-breadcrumb";
  }

  static get properties() {
    return {
      items: {
        type: Array,
      },
      homeItem: {
        type: Object,
      },
      colorTheme: {
        type: String,
        reflect: true,
        attribute: "color-theme",
      },
    };
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      breadcrumbNavigation: "Breadcrumb navigation",
      navigateToHomePage: "Navigate to home page",
      home: "Home",
      navigateToItem: "Navigate to {title}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/bootstrap-breadcrumb.en.json", import.meta.url)
          .href + "/../",
    });
    this.items = [];
    this._activeItem = {};
    this.homeItem = {};
    this._bootstrapPath = this._resolveBootstrapStylesheetPath();
    this.__disposer = this.__disposer ? this.__disposer : [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(
          store.manifest && store.manifest.items
            ? store.manifest.items[0]
            : null,
        );
        const _mobx_val_1 = toJS(store.activeItem);
        Promise.resolve().then(() => {
          let manifestHomeItem = _mobx_val_0 || {};
          let storeActiveItem = _mobx_val_1;
          // check if home item has changed, if it has set new home item
          if (this.homeItem !== manifestHomeItem) {
            this.homeItem = manifestHomeItem;
          }
          // check if we have a new active item
          // if so we clear our items array, set a new activeItem, push it to the items array
          // then check for a parent, if a parent is present call recursive function that keeps adding subsequent parents
          if (storeActiveItem && this._activeItem !== storeActiveItem) {
            this.items = [];
            this._activeItem = storeActiveItem;
            this.items.push(storeActiveItem);
            if (storeActiveItem.parent) {
              this.addParentToItems(storeActiveItem);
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
      <div class="container p-0 mb-3">
        <nav aria-label="${this.t.breadcrumbNavigation}">
          <ol class="breadcrumb m-auto">
            <li
              class="breadcrumb-item"
              data-bs-toggle="tooltip"
              data-bs-placement="top"
              title="${this.homeItem.title}"
            >
              <a
                href="${this.homeItem.slug}"
                aria-label="${this.t.navigateToHomePage}"
              >
                <simple-icon-lite
                  accent-color="blue"
                  icon="home"
                  aria-hidden="true"
                >
                </simple-icon-lite>
                <span class="visually-hidden">${this.t.home}</span>
              </a>
            </li>
            ${this.items.map((item, index) => {
              const isLast = index === this.items.length - 1;
              return html`
                <li
                  class="breadcrumb-item ${isLast ? "active" : ""}"
                  data-bs-toggle="tooltip"
                  data-bs-placement="top"
                  title="${item.title}"
                  aria-current="${isLast ? "page" : nothing}"
                >
                  ${
                    isLast
                      ? html`<span>${item.title}</span>`
                      : html`<a
                          href="${item.slug}"
                          aria-label="${this.t.navigateToItem.replace(
                            "{title}",
                            () => item.title || "",
                          )}"
                          >${item.title}</a
                        >`
                  }
                </li>
              `;
            })}
          </ol>
        </nav>
      </div>
    `;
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

  // gets parents item by the items id
  getParentById(parentId) {
    if (!store.manifest || !store.manifest.items) {
      return null;
    }
    let elementPos = store.manifest.items
      .map((item) => {
        return toJS(item.id);
      })
      .indexOf(parentId);
    let parentFound = toJS(store.manifest.items[elementPos]);
    return parentFound;
  }

  // recursive function that keeps adding parents to items array
  addParentToItems(item) {
    let parentItem = this.getParentById(item.parent);
    if (!parentItem) {
      return;
    }
    this.items.unshift(parentItem);
    if (parentItem.parent) {
      this.addParentToItems(parentItem);
    }
  }

  firstUpdated(_changedProperties) {
    adoptBootstrapStylesheet(this, this._bootstrapPath);
  }

  updated(changedProperties) {
    changedProperties.forEach((_oldValue, _propName) => {});
  }
}
globalThis.customElements.define(BootstrapBreadcrumb.tag, BootstrapBreadcrumb);
export { BootstrapBreadcrumb };
