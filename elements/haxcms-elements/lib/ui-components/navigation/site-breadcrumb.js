/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { autorun, toJS, untracked } from "mobx";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { DDDBreadcrumb } from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { HAXCMSI18NMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSI18NMixin.js";
import { applyFromStore } from "../../core/utils/storeApply.js";

/**
 * `site-breadcrumb`
 * `A basic breadcrumb of links based on the active state in HAXcms on JSON Outline Schema`
 *
 * @demo demo/index.html
 */
class SiteBreadcrumb extends HAXCMSI18NMixin(DDD) {
  static get styles() {
    return [
      super.styles,
      DDDBreadcrumb,
      css`
        :host {
          display: block;
        }
        ol.breadcrumb {
          font-weight: var(--ddd-font-weight-light);
          margin: var(--site-breadcrumb-margin, var(--ddd-spacing-6) 0);
          padding: 0;
          pointer-events: auto;
          font-size: var(
            --site-breadcrumb-font-size,
            var(--ddd-font-size-4xs, 16px)
          );
          max-inline-size: 100%;
          /* a crumb wraps between words, never inside one ("Jukebo" /
             "x"); only a single word wider than the whole trail breaks */
          overflow-wrap: break-word;
          list-style: "/";
          gap: var(--ddd-spacing-2);
          display: flex;
          flex-flow: row;
          color: var(
            --site-breadcrumb-color,
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            )
          );
          line-height: normal;
          text-align: start;
        }
        /*
         * When the page is actively being edited, block navigation through the
         * breadcrumb so the user can't leave the page and lose unsaved changes.
         * Mirrors the edit-mode blocking applied to site-menu and the
         * prev/next site-menu-button elements.
         */
        :host([edit-mode]) ol.breadcrumb {
          pointer-events: none;
          opacity: var(--haxcms-theme-parts-edit-mode-active-opacity, 0.5);
          filter: var(--haxcms-theme-parts-edit-mode-active-filter, blur(1px));
        }
        ol.breadcrumb li {
          font-size: var(
            --site-breadcrumb-font-size,
            var(--ddd-font-size-4xs, 16px)
          );
          /* the trail shares its row: the parents give up room first, the
             current page (last) holds its title on as few lines as it can */
          flex: 0 1 auto;
        }
        ol.breadcrumb li:last-child {
          flex-shrink: 0.25;
        }
        ol.breadcrumb li a {
          vertical-align: text-top;
          display: inline-block;
          padding: 0 var(--ddd-spacing-2);
          font-family: var(--ddd-font-navigation);
          font-weight: var(--ddd-font-weight-regular);
          text-decoration: none;
          font-size: var(
            --site-breadcrumb-font-size,
            var(--ddd-font-size-4xs, 16px)
          );
          color: var(
            --site-breadcrumb-color,
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            )
          );
        }
        ol.breadcrumb li a:hover,
        ol.breadcrumb li a:focus,
        ol.breadcrumb li a:active {
          color: var(
            --site-breadcrumb-color-hover,
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            )
          );
          text-decoration: underline;
          text-decoration-color: var(
            --site-breadcrumb-decoration-color-hover,
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            )
          );
          text-decoration-thickness: 2px;
          text-underline-offset: 2px;
          text-underline-position: under;
        }
        ol.breadcrumb li:first-child a {
          padding-left: 0;
        }
        ol.breadcrumb li:last-child a {
          color: var(--site-breadcrumb-last-color, light-dark(black, white));
          pointer-events: none;
        }

        ol.breadcrumb li::marker {
          color: var(
            --site-breadcrumb-separator-color,
            light-dark(black, white)
          );
        }
        @media (max-width: 900px) {
          ol.breadcrumb {
            flex-wrap: wrap;
            row-gap: var(--ddd-spacing-1);
            column-gap: var(--ddd-spacing-2);
            margin: var(
              --site-breadcrumb-margin-mobile,
              var(--ddd-spacing-4) 0
            );
          }
          ol.breadcrumb li {
            max-inline-size: 100%;
          }
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "site-breadcrumb";
  }
  constructor() {
    super();
    this.__disposer = [];
    this.items = [];
    this.includeHome = false;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      home: "Home",
    };
  }
  // render function
  render() {
    return html` ${
      this.items.length > 0
        ? html`
            <ol
              class="breadcrumb"
              part="${
                this.editMode ? `breadcrumb edit-mode-active` : `breadcrumb`
              }"
              aria-disabled="${this.editMode ? `true` : `false`}"
              itemscope
              itemtype="https://schema.org/BreadcrumbList"
            >
              ${this.items.map(
                (item, index) =>
                  html`<li
                    itemprop="itemListElement"
                    itemscope
                    itemtype="https://schema.org/ListItem"
                  >
                    <a
                      itemprop="item"
                      href="${item.slug}"
                      tabindex="${this.editMode ? -1 : 0}"
                      aria-disabled="${this.editMode ? `true` : `false`}"
                      ><span itemprop="name"
                        >${item.title ? item.title : item.slug}</span
                      ></a
                    >
                    <meta itemprop="position" content="${index + 1}" />
                  </li>`,
              )}
            </ol>
          `
        : ``
    }`;
  }

  static get properties() {
    return {
      items: { type: Array },
      editMode: { type: Boolean, reflect: true, attribute: "edit-mode" },
      includeHome: { type: Boolean, reflect: true, attribute: "include-home" },
    };
  }

  /**
   * haxtheweb/issues#3431: the first render has the trail already. It was
   * built by an autorun started after the first render, so a server render
   * (Lit SSR: constructor and willUpdate only) drew no trail, and the
   * browser drew it a frame late. Read once here; the autoruns keep it in
   * sync after that.
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    if (!this.hasUpdated && !this.__storeSnapshotRead) {
      this.__storeSnapshotRead = true;
      untracked(() => {
        this.editMode = toJS(store.editMode);
        this.items = this._trailFor(toJS(store.activeItem));
      });
    }
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // keep editMode in sync globally
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        applyFromStore(_reaction, () => {
          this.editMode = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeItem);
        Promise.resolve().then(() => {
          this._activeItemChanged(_mobx_val_0);
        });
      }),
    );
  }
  /**
   * Notice the change and build
   */
  _activeItemChanged(active) {
    if (active && this.shadowRoot) {
      this.items = this._trailFor(active);
    }
  }
  /**
   * The trail to a page: its parents, then the page; [] when there is
   * nothing worth showing
   */
  _trailFor(activeItem) {
    if (!activeItem) {
      return [];
    }
    let items = [
      {
        title: activeItem.title,
        slug: activeItem.slug,
      },
    ];
    let itemBuilder = activeItem;
    let manifest = toJS(store.routerManifest);
    // walk back through parent tree
    while (itemBuilder && itemBuilder.parent != null) {
      itemBuilder = (manifest && manifest.items ? manifest.items : []).find(
        (i) => i.id == itemBuilder.parent,
      );
      // double check structure is sound
      if (itemBuilder) {
        items.unshift({
          title: itemBuilder.title,
          slug: itemBuilder.slug,
        });
      }
    }
    if (this.includeHome) {
      items.unshift({
        title: this.t.home,
        slug: store.homeLink,
      });
    }
    // don't display if we are the only thing in the trail bc there is no point
    if (!this.includeHome && items.length === 1) {
      return [];
    }
    // ensure no trail on the home page if it matches the trail
    if (
      this.includeHome &&
      items.length === 2 &&
      items[0].slug === items[1].slug
    ) {
      return [];
    }
    return [...items];
  }
  disconnectedCallback() {
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(SiteBreadcrumb.tag, SiteBreadcrumb);
export { SiteBreadcrumb };
