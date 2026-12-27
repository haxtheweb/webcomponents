/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, LitElement } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS, untracked } from "mobx";
import { SiteQuery } from "@haxtheweb/haxcms-elements/lib/ui-components/query/site-query.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button.js";
import { DDDReducedMotion } from "@haxtheweb/d-d-d/lib/DDDReducedMotion.js";
import { applyFromStore } from "../../core/utils/storeApply.js";
/**
 * `site-top-menu`
 * `Menu on top of the site typically a bar of options`
 *
 * @demo demo/index.html
 */
class SiteTopMenu extends I18NMixin(LitElement) {
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "site-top-menu";
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      navigation: "Navigation",
      openNavigation: "Open navigation",
      goToPage: "Go to {title}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/site-top-menu.en.json", import.meta.url)
          .href + "/../",
    });
    this.windowControllers = new AbortController();
    this.__disposer = [];
    this.activeId = null;
    this.sticky = false;
    this.indicator = "line";
    this.notitle = false;
    this.showindex = false;
    this.mobileMenuOpen = false;
    this.arrowSize = 6;
    this.sort = {
      order: "ASC",
    };
    this.conditions = {
      parent: null,
    };
    this.i18nDefault("mobileTitle", "navigation");
    this.editMode = false;
    this.__items = [];
  }
  static get styles() {
    return [
      css`
        :host {
          display: block;
          --site-top-menu-bg: var(--haxcms-color, #ffffff);
          --site-top-menu-indicator-arrow: 6px;
          transition: var(--ddd-duration-normal, 0.3s) opacity
            var(--ddd-timing-linear, linear);
          opacity: 1;
        }
        :host([edit-mode]) {
          opacity: var(--ddd-opacity-20, 0.2);
          pointer-events: none;
        }
        :host([sticky]) {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          z-index: var(--ddd-z-sticky, 200);
        }
        .wrapper {
          display: flex;
          justify-content: var(
            --site-top-menu-wrapper-justify-content,
            space-evenly
          );
          background-color: var(--site-top-menu-bg);
        }
        :host .wrapper ::slotted(div.spacing) {
          display: inline-flex;
        }
        .spacing,
        .slot-item {
          display: inline-flex;
        }
        .slot-item[hidden] {
          display: none;
        }
        .link,
        .link button {
          color: var(--site-top-menu-link-color, #444444);
        }
        button {
          cursor: pointer;
          font-family: var(--site-top-menu-font-family, revert);
          /* at least the 24px pointer target size (WCAG 2.5.8) */
          min-height: var(--site-top-menu-button-min-height, 24px);
          text-transform: unset;
          background-color: var(--site-top-menu-link-bg-color, transparent);
          min-width: unset;
          border: none;
          transition: background-color 0.2s ease-in-out;
        }
        button:focus,
        button:hover {
          color: var(--site-top-menu-link-color-hover);
          background-color: var(
            --site-top-menu-link-bg-color-hover,
            transparent
          );
        }
        .active {
          color: var(--site-top-menu-link-active-color, #000000);
        }
        #indicator {
          transition: var(--ddd-duration-normal, 0.3s) ease-in-out all;
          position: relative;
          width: 0;
          height: 0;
          visibility: hidden;
        }
        :host([indicator="line"]) #indicator {
          border-bottom: 2px solid var(--site-top-menu-indicator-color, #000000);
        }
        :host([indicator="arrow"]) #indicator {
          border-left: var(--site-top-menu-indicator-arrow) solid transparent;
          border-right: var(--site-top-menu-indicator-arrow) solid transparent;
          border-bottom: var(--site-top-menu-indicator-arrow) solid
            var(--site-top-menu-indicator-color, #000000);
        }
        #indicator.activated {
          visibility: visible;
          position: absolute;
        }
        :host([notitle]) .spacing .link-title {
          display: none;
        }
        .spacing .link-index {
          display: none;
        }
        :host([showindex]) .spacing .link-index {
          display: inline-flex;
        }
        .mobile-button {
          display: none;
        }
        .mobiletitle {
          font-family: var(--site-top-menu-font-family, revert);
        }
        .link-list {
          padding: 0;
          margin: 0;
          list-style: none;
        }
        @media screen and (max-width: 640px) {
          .wrapper {
            display: block;
          }
          .wrapper .spacing {
            display: none;
          }
          .wrapper .mobile-button {
            display: inline-block;
            color: var(--site-top-menu-link-color, #444444);
            line-height: 32px;
            --simple-icon-width: 32px;
            --simple-icon-height: 32px;
            padding: 8px;
          }
          .mobiletitle {
            font-size: 24px;
            line-height: 32px;
            display: inline-block;
            vertical-align: middle;
          }
          .wrapper .mobile-button:hover {
            color: var(--site-top-menu-link-color-hover);
          }
          .wrapper .mobile-button .wrapper {
            display: block;
          }
          .link {
            text-decoration: none;
          }
          .link button {
            display: block;
            width: 100%;
          }
        }
        @media screen and (max-width: 640px) {
          #indicator {
            display: none !important;
          }
          .wrapper.responsive {
            position: relative;
          }
          .wrapper.responsive .spacing {
            float: none;
            display: block;
            text-align: left;
          }
        }
      `,
      DDDReducedMotion,
    ];
  }
  __resultChanged(e) {
    if (e.detail.value === null) {
      this.__items = [];
    } else {
      this.__items = [...e.detail.value];
    }
  }
  // render function
  render() {
    return html`
      <site-query
        @result-changed="${this.__resultChanged}"
        .sort="${this.sort}"
        .conditions="${this.conditions}"
      ></site-query>
      <div
        id="wrapper"
        class="wrapper"
        ?inert="${this.editMode}"
        aria-disabled="${this.editMode ? `true` : `false`}"
      >
        <simple-icon-button-lite
          class="mobile-button"
          icon="menu"
          id="menu"
          title="${this.t.openNavigation}"
        >
          <span class="mobiletitle">${this.mobileTitle}</span>
        </simple-icon-button-lite>
        <ul class="link-list">
          <!-- a list holds only list items, so slotted content gets one
            (WCAG 1.3.1); it stays out of the list when the slot is empty -->
          <li class="slot-item" ?hidden="${!this._slotted("prefix")}">
            <slot name="prefix" @slotchange="${this._slotChanged}"></slot>
          </li>
          ${this.__items.map(
            (item, index) => html`
              ${
                item.metadata.hideInMenu === true ||
                item.metadata.published === false
                  ? ``
                  : html`
                      <li class="spacing">
                        <a
                          data-id="${item.id}"
                          class="link"
                          tabindex="-1"
                          title="${this.t.goToPage.replace(
                            "{title}",
                            () => item.title,
                          )}"
                          href="${item.slug}"
                          part="a"
                          itemprop="url"
                        >
                          <button id="item-${item.id}" part="button">
                            <span class="link-index"
                              >${this.humanIndex(index)}</span
                            >
                            <span class="link-title" itemprop="name"
                              >${item.title}</span
                            >
                          </button>
                        </a>
                      </li>
                    `
              }
            `,
          )}
          <li class="slot-item" ?hidden="${!this._slotted("suffix")}">
            <slot name="suffix" @slotchange="${this._slotChanged}"></slot>
          </li>
        </ul>
      </div>
      <div id="indicator" part="indicator"></div>
    `;
  }

  /**
   * haxtheweb/issues#3431: the first render lists the pages already. They
   * come from the site-query this renders, which answers after its own
   * first render, so a server render (Lit SSR: constructor and willUpdate,
   * no events between elements) drew an empty menu, and the browser drew
   * one a frame late. The same query is read once here, from the store;
   * the site-query keeps it in sync after that.
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    if (!this.hasUpdated && !this.__storeSnapshotRead) {
      this.__storeSnapshotRead = true;
      untracked(() => {
        this.__items = [
          ...SiteQuery.prototype._computeResult(
            "node",
            this.conditions,
            this.sort,
            toJS(store.routerManifest),
            toJS(store.activeId),
            0,
            0,
            false,
            false,
          ),
        ];
      });
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("activeId")) {
      this._activeIdChanged(this.activeId);
    }
    if (changedProperties.has("mobileMenuOpen")) {
      this.manageOpen(this.mobileMenuOpen);
    }
  }
  /**
   * Whether light DOM content is slotted into a named slot
   */
  _slotted(name) {
    return [...this.children].some((c) => c.getAttribute("slot") === name);
  }
  _slotChanged() {
    this.requestUpdate();
  }
  /**
   * Props
   */
  static get properties() {
    return {
      __items: {
        type: Array,
      },
      /**
       * acitvely selected item
       */
      activeId: {
        type: String,
      },
      /**
       * visually stick to top of interface at all times
       */
      sticky: {
        type: Boolean,
        reflect: true,
      },
      /**
       * visualize the indicator as a a line, arrow, or not at all
       */
      indicator: {
        type: String,
        reflect: true,
      },
      /**
       * hide title on the buttons
       */
      notitle: {
        type: Boolean,
        reflect: true,
      },
      /**
       * ink on the buttons
       */
      showindex: {
        type: Boolean,
        reflect: true,
      },
      /**
       * Stupid but faster then calculating on the fly for sure
       */
      arrowSize: {
        type: Number,
        attribute: "arrow-size",
      },
      /**
       * Allow customization of sort
       */
      sort: {
        type: Object,
      },
      /**
       * Allow customization of the conditions if needed
       */
      conditions: {
        type: Object,
      },
      mobileTitle: {
        type: String,
        attribute: "mobile-title",
      },
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      mobileMenuOpen: {
        type: Boolean,
        reflect: true,
        attribute: "mobile-menu-open",
      },
    };
  }
  humanIndex(index) {
    return index + 1;
  }
  toggleOpen(_e) {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }
  manageOpen(state) {
    let wrapper = this.shadowRoot.querySelector("#wrapper");
    if (!state) {
      wrapper.classList.remove("responsive");
    } else {
      wrapper.classList.add("responsive");
    }
  }
  /**
   * When active ID changes, see if we know what to highlight automatically
   */
  _activeIdChanged(newValue) {
    // any time the id changes make sure we close the mobile menu
    this.mobileMenuOpen = false;
    // as long as didn't disable the indicator, do this processing
    if (this.indicator != "none") {
      const indicator = this.shadowRoot.querySelector("#indicator");
      if (newValue) {
        let el = null;
        //ensure that this level is included
        if (this.shadowRoot.querySelector('[data-id="' + newValue + '"]')) {
          el = this.shadowRoot.querySelector('[data-id="' + newValue + '"]');
        } else {
          const items = store.getManifestItems(true);
          let tmpItem = items.find((i) => i.id == newValue);
          // fallback, maybe there's a child of this currently active
          while (el === null && tmpItem && tmpItem.parent != null) {
            // take the parent object of this current item
            tmpItem = items.find((i) => i.id == tmpItem.parent);
            // see if IT lives in the dom, if not, keep going until we run out
            if (
              tmpItem &&
              this.shadowRoot.querySelector('[data-id="' + tmpItem.id + '"]')
            ) {
              el = this.shadowRoot.querySelector(
                '[data-id="' + tmpItem.id + '"]',
              );
            }
          }
        }
        if (this._prevEl && this._prevEl !== el) {
          this._prevEl.classList.remove("active");
        }
        if (el) {
          el.classList.add("active");
          // track the link right away so a fast second change always clears it
          this._prevEl = el;
          indicator.classList.add("activated");
          setTimeout(() => {
            // a newer change already moved on; leave the indicator to it
            if (this._prevEl !== el) {
              return;
            }
            let dim = el.getBoundingClientRect();
            if (this.indicator == "arrow") {
              indicator.style.left =
                dim.left + el.offsetWidth / 2 - this.arrowSize + "px";
              indicator.style.top = dim.bottom;
            } else {
              indicator.style.left = dim.left + "px";
              indicator.style.top = dim.bottom;
              indicator.style.width = el.offsetWidth + "px";
            }
          }, 0);
        } else {
          // the active page (and every parent) is hidden from this menu,
          // so no link is current and the indicator must not point at one
          this._prevEl = null;
          indicator.classList.remove("activated");
        }
      } else {
        if (this._prevEl) {
          this._prevEl.classList.remove("active");
          this._prevEl = null;
        }
        indicator.classList.remove("activated");
      }
    }
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this.shadowRoot
      .querySelector("#menu")
      .addEventListener("click", this.toggleOpen.bind(this));
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        applyFromStore(_reaction, () => {
          this.editMode = _mobx_val_0;
        });
      }),
    );
    // minor timing thing to ensure store has picked active
    // needed if routes set on first paint or lifecycles miss
    setTimeout(() => {
      this.__disposer.push(
        autorun((_reaction) => {
          this.activeId = toJS(store.activeId);
        }),
      );
    }, 50);
    globalThis.addEventListener(
      "resize",
      () => {
        this._activeIdChanged(this.activeId);
      },
      { signal: this.windowControllers.signal },
    );
    setTimeout(() => {
      globalThis.dispatchEvent(new Event("resize"));
    }, 3000);
  }
  disconnectedCallback() {
    // clean up state
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    this.windowControllers.abort();
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(SiteTopMenu.tag, SiteTopMenu);
export { SiteTopMenu };
