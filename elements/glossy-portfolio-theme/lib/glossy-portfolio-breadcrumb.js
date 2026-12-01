/**
 * Copyright 2025 The Pennsylvania State University
 * Copyright 2025 NazmanRosman
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS, untracked } from "mobx";
import { applyFromStore } from "@haxtheweb/haxcms-elements/lib/core/utils/storeApply.js";

/**
 * `glossy-portfolio-breadcrumb`
 *
 * @demo index.html
 * @element glossy-portfolio-breadcrumb
 */
export class GlossyPortfolioBreadcrumb extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "glossy-portfolio-breadcrumb";
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          box-sizing: border-box;
        }

        :host {
          --breadcrumb-font-size: 0.9rem;
        }

        ol.breadcrumb {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: row;
          flex-wrap: wrap;
          font-family: inherit;
          font-size: var(--breadcrumb-font-size);
          gap: 8px;
          list-style: ">";
          list-style-position: inside; /* Place bullets inside the container */
        }

        ol.breadcrumb li {
          font-size: var(--breadcrumb-font-size);
          font-weight: 300;
        }
        ol.breadcrumb li a {
          margin-left: 4px;
          font-size: var(--breadcrumb-font-size);
          color: #ffffffa6;
          font-weight: 400;
        }
        ol.breadcrumb li a:hover {
          color: var(--link-color);
        }
        ol.breadcrumb li::marker {
          font-size: var(--breadcrumb-font-size);
          color: #ffffffa6;
        }
        ol.breadcrumb li:last-child a {
          color: var(--text-color);
        }
        ol.breadcrumb li:last-child a:hover {
          text-decoration: none;
          cursor: default;
        }
        ol.breadcrumb li:first-child::marker {
          content: "";
        }
        ol.breadcrumb li:first-child a {
          margin-left: 0;
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */

  constructor() {
    super();
    this.__disposer = [];
    this.items = [];
    this.includeHome = false;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      home: "Home",
      breadcrumb: "Breadcrumb",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../locales/glossy-portfolio-breadcrumb.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }
  // render function
  render() {
    return html` ${
      this.items.length > 0
        ? html`
            <ol
              class="breadcrumb"
              itemscope
              itemtype="https://schema.org/BreadcrumbList"
              aria-label="${this.t.breadcrumb}"
            >
              ${this.items.map(
                (item, index) =>
                  html`<li
                    itemprop="itemListElement"
                    itemscope
                    itemtype="https://schema.org/ListItem"
                    aria-current="${
                      index === this.items.length - 1 ? "page" : undefined
                    }"
                  >
                    <a itemprop="item" href="${item.slug}"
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
      ...super.properties,
      items: { type: Array },
      editMode: { type: Boolean, reflect: true, attribute: "edit-mode" },
      includeHome: { type: Boolean, reflect: true, attribute: "include-home" },
    };
  }

  /**
   * haxtheweb/issues#3431: the first render has the trail already. The
   * autoruns below start after the first render, so a server render
   * (constructor and willUpdate only) drew an empty trail, and on a slow
   * device the page showed it empty until the theme took over. Read once
   * here; the autoruns keep it in sync after that.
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
      if (typeof this.__disposer[i] === "function") {
        this.__disposer[i]();
      } else if (
        this.__disposer[i] &&
        typeof this.__disposer[i].dispose === "function"
      ) {
        this.__disposer[i].dispose();
      }
    }
    this.__disposer = [];
    super.disconnectedCallback();
  }
}

globalThis.customElements.define(
  GlossyPortfolioBreadcrumb.tag,
  GlossyPortfolioBreadcrumb,
);
