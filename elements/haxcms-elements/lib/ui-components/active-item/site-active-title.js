/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html } from "lit";
import {
  store,
  iconFromPageType,
} from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { applyFromStore } from "../../core/utils/storeApply.js";
import "../../core/micros/haxcms-in-place.js";

/**
 * `site-active-title`
 * `Title of the active page in the site`
 *
 * @demo demo/index.html
 */
class SiteActiveTitle extends I18NMixin(LitElement) {
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "site-active-title";
  }
  /**
   * LitElement
   */
  render() {
    return html`
      <style>
        site-active-title {
          display: block;
          text-align: start;
          position: relative;
        }
        site-active-title[edit-mode][active-pagebreak]:hover {
          cursor: pointer;
          outline: 2px solid var(--hax-ui-color-hover, #0001);
          transition: 0.3s outline-width ease-in-out;
          outline-offset: 8px;
        }
        /* the page's "Hide page title" setting: still the page's h1 for
           screen readers and the outline, just not drawn; while editing it
           stays visible (dimmed) so the author can reach it */
        site-active-title[hide-title]:not([edit-mode]) h1 {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
          border: 0;
        }
        site-active-title[hide-title][edit-mode] h1 {
          opacity: 0.5;
        }
        site-active-title h1 {
          margin: 0;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        h1 .site-active-title-icon {
          --simple-icon-height: 32px;
          --simple-icon-width: 32px;
          flex-shrink: 0;
        }
        /* a long word breaks rather than widening the page on a phone */
        site-active-title h1 {
          overflow-wrap: anywhere;
        }
        site-active-title .title-wrapper {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 1;
        }
      </style>
      ${
        this.__title
          ? html`
              <h1>
                <div class="title-wrapper">
                  ${
                    this.icon
                      ? html`
                          <haxcms-in-place
                            address="${this._inPlaceIconAddress()}"
                            .value="${this.icon}"
                            ><simple-icon-lite
                              class="site-active-title-icon"
                              icon="${this._draftIcon || this.icon}"
                            ></simple-icon-lite
                          ></haxcms-in-place>
                        `
                      : ``
                  }
                  <haxcms-in-place address="${this._inPlaceAddress()}"
                    ><span data-in-place-text
                      >${this.__title}</span
                    ></haxcms-in-place
                  >
                </div>
              </h1>
            `
          : ``
      }
    `;
  }
  /**
   * The page title can be changed where it is drawn only when the heading
   * shows the active page's own title (not a parent's or ancestor's).
   */
  _inPlaceAddress() {
    if (
      this.dynamicMethodology === "active" &&
      this._activeId &&
      this.__title === this.activeTitle
    ) {
      return `page:title:${this._activeId}`;
    }
    return "";
  }
  /**
   * The icon beside the title is the active page's own icon (metadata.icon)
   * when the heading shows the active page's own title.
   */
  _inPlaceIconAddress() {
    const title = this._inPlaceAddress();
    return title ? title.replace("page:title:", "page:icon:") : "";
  }
  /**
   * LitElement life cycle - property changed
   */
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "dynamicMethodology") {
        this._applyHideTitle();
        this._setTitle(
          this._makeTitle(
            this.dynamicMethodology,
            this.activeTitle,
            this.parentTitle,
            this.ancestorTitle,
          ),
        );
      }
      if (propName == "editMode" && oldValue !== undefined) {
        if (this.editMode) {
          // micro-task so slotted children are inhjected correctly
          setTimeout(() => {
            if (!globalThis.HaxStore) {
              return;
            }
            const haxStore = globalThis.HaxStore.requestAvailability();
            if (!haxStore || !haxStore.activeHaxBody) {
              return;
            }
            this.activateController = new AbortController();
            if (this.activePageBreak) {
              this.addEventListener(
                "click",
                (_e) => {
                  haxStore.activeNode =
                    haxStore.activeHaxBody.querySelector("page-break");
                },
                { signal: this.activateController.signal },
              );
            }
            // the heading follows the title as it is typed: page-break says
            // when its title changes. The observer below watches the
            // page-break that was there when editing began, which the
            // editor replaces when it loads the page's content, so the
            // heading stopped following (haxtheweb/issues#3542 D6)
            globalThis.addEventListener(
              "page-break-change",
              (e) => {
                const pageBreak =
                  e && e.detail && e.detail.value ? e.detail.value : null;
                if (
                  !pageBreak ||
                  !haxStore.activeHaxBody ||
                  pageBreak !==
                    haxStore.activeHaxBody.querySelector("page-break") ||
                  typeof pageBreak.title !== "string" ||
                  pageBreak.title === this.activeTitle
                ) {
                  return;
                }
                this.activeTitle = pageBreak.title;
                this._setTitle(
                  this._makeTitle(
                    this.dynamicMethodology,
                    this.activeTitle,
                    this.parentTitle,
                    this.ancestorTitle,
                  ),
                );
              },
              { signal: this.activateController.signal },
            );
            this._inProgressPageBreak = new MutationObserver((mutationList) => {
              mutationList.forEach((mutation) => {
                switch (mutation.type) {
                  case "attributes":
                    switch (mutation.attributeName) {
                      case "title": {
                        const pageBreakTitle =
                          haxStore.activeHaxBody.querySelector("page-break");
                        if (pageBreakTitle) {
                          this.activeTitle = pageBreakTitle.title;
                          this._setTitle(
                            this._makeTitle(
                              this.dynamicMethodology,
                              this.activeTitle,
                              this.parentTitle,
                              this.ancestorTitle,
                            ),
                          );
                        }
                        break;
                      }
                      case "hide-title": {
                        const pageBreakHide =
                          haxStore.activeHaxBody.querySelector("page-break");
                        this._activeHideTitle = !!(
                          pageBreakHide && pageBreakHide.hideTitle
                        );
                        this._applyHideTitle();
                        break;
                      }
                      case "icon":
                      case "page-type": {
                        const pageBreakIcon =
                          haxStore.activeHaxBody.querySelector("page-break");
                        if (pageBreakIcon && pageBreakIcon.icon) {
                          this.icon = pageBreakIcon.icon;
                        } else if (pageBreakIcon && pageBreakIcon.pageType) {
                          this.icon = iconFromPageType(pageBreakIcon.pageType);
                        } else {
                          this.icon = null;
                        }
                        break;
                      }
                    }
                    break;
                }
              });
            });
            const pageBreak =
              haxStore.activeHaxBody.querySelector("page-break");
            if (pageBreak) {
              this._inProgressPageBreak.observe(pageBreak, {
                attributeFilter: ["title", "page-type", "icon", "hide-title"],
                attributes: true,
              });
            }
          }, 0);
        } else {
          this.noFallback = false;
          if (this.activateController) {
            this.activateController.abort();
          }
          if (this._inProgressPageBreak) {
            this._inProgressPageBreak.disconnect();
          }
        }
      }
    });
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      _activeId: { type: String, attribute: false },
      _draftIcon: { type: String, attribute: false },
      __title: {
        type: String,
      },
      icon: {
        type: String,
      },
      dynamicMethodology: {
        type: String,
      },
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      activePageBreak: {
        type: Boolean,
        reflect: true,
        attribute: "active-pagebreak",
      },
      /**
       * The active page's "Hide page title" setting (metadata.hideTitle).
       * Only applies to the active page's own title.
       */
      hideTitle: {
        type: Boolean,
        reflect: true,
        attribute: "hide-title",
      },
      t: {
        type: Object,
      },
    };
  }
  /**
   * Hide only when this shows the active page's own title, not a parent's
   */
  _applyHideTitle() {
    this.hideTitle =
      !!this._activeHideTitle &&
      (!this.dynamicMethodology || this.dynamicMethodology === "active");
  }
  /**
   * Generate title based on context
   */
  _makeTitle(dynamicMethodology, activeTitle, parentTitle, ancestorTitle) {
    switch (dynamicMethodology) {
      case "above":
        if (parentTitle === "" && !this.noFallback) {
          return activeTitle;
        }
        return parentTitle;
      case "ancestor":
        if (ancestorTitle === "" && !this.noFallback) {
          return activeTitle;
        }
        return ancestorTitle;
      default:
        return activeTitle;
    }
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.activateController = new AbortController();
    this.noFallback = false;
    this.dynamicMethodology = "active";
    this.__title = "";
    this.icon = null;
    this._draftIcon = "";
    // a picked icon shows beside the title before it is saved (null: the
    // saved one again)
    this.addEventListener("haxcms-in-place-draft", (e) => {
      const d = e && e.detail ? e.detail : {};
      if (typeof d.address === "string" && d.address.startsWith("page:icon:")) {
        this._draftIcon = typeof d.value === "string" ? d.value : "";
      }
    });
    this.hideTitle = false;
    this._activeHideTitle = false;
    this.activePageBreak = store.platformAllows("pageBreak");
    this.__disposer = [];
    this.registerLocalization({
      context: this,
      basePath: import.meta.url,
    });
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
        applyFromStore(_reaction, () => {
          const activeItem = _mobx_val_0;
          this._activeId = activeItem && activeItem.id ? activeItem.id : "";
          this._activeHideTitle = !!(
            activeItem &&
            activeItem.metadata &&
            activeItem.metadata.hideTitle === true
          );
          this._applyHideTitle();
          if (activeItem && activeItem.metadata && activeItem.metadata.icon) {
            this.icon = activeItem.metadata.icon;
          } else {
            this.icon = null;
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeTitle);
        applyFromStore(_reaction, () => {
          this.activeTitle = _mobx_val_0;
          this._setTitle(
            this._makeTitle(
              this.dynamicMethodology,
              this.activeTitle,
              this.parentTitle,
              this.ancestorTitle,
            ),
          );
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.ancestorTitle);
        applyFromStore(_reaction, () => {
          this.ancestorTitle = _mobx_val_0;
          this._setTitle(
            this._makeTitle(
              this.dynamicMethodology,
              this.activeTitle,
              this.parentTitle,
              this.ancestorTitle,
            ),
          );
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.parentTitle);
        applyFromStore(_reaction, () => {
          this.parentTitle = _mobx_val_0;
          this._setTitle(
            this._makeTitle(
              this.dynamicMethodology,
              this.activeTitle,
              this.parentTitle,
              this.ancestorTitle,
            ),
          );
        });
      }),
    );
  }
  /**
   * haxtheweb/issues#3431: in a theme the server drew, the title it drew
   * stands until the site's data is in the store, so the heading doesn't
   * disappear for the frames in between
   */
  connectedCallback() {
    super.connectedCallback();
    if (!this.__title) {
      const root = this.getRootNode ? this.getRootNode() : null;
      const host = root && root.host ? root.host : null;
      if (
        host &&
        typeof host.serverPageTitle === "string" &&
        host.serverPageTitle
      ) {
        this.__title = host.serverPageTitle;
        this.__serverTitleFallback = true;
      }
    }
  }
  /**
   * The title from the store. While the server's title stands in, an empty
   * one (the store not loaded yet) leaves it; the first real one replaces it.
   * @param {String} title
   */
  _setTitle(title) {
    if (!title && this.__serverTitleFallback) {
      return;
    }
    this.__serverTitleFallback = false;
    this.__title = title;
  }
  /**
   * HTMLElement
   */
  disconnectedCallback() {
    // clean up state
    if (this.activateController) {
      this.activateController.abort();
    }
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
  /**
   * Break shadowRoot
   */
  createRenderRoot() {
    return this;
  }
}
globalThis.customElements.define(SiteActiveTitle.tag, SiteActiveTitle);
export { SiteActiveTitle };
