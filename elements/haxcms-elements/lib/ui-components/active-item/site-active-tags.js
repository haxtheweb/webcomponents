/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { applyFromStore } from "../../core/utils/storeApply.js";
import "../../core/micros/haxcms-in-place.js";
// simple-tags is only loaded once a page actually has tags (see updated)
let simpleTagsImport = null;
function loadSimpleTags() {
  if (!simpleTagsImport) {
    simpleTagsImport = import("@haxtheweb/simple-fields/lib/simple-tags.js");
  }
  return simpleTagsImport;
}

/**
 * `site-active-tags`
 * `Tags of the active page`
 *
 * @demo demo/index.html
 */
class SiteActiveTags extends I18NMixin(LitElement) {
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "site-active-tags";
  }

  static get styles() {
    return [
      css`
        :host {
          display: block;
        }
        .tag-container {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
        }
        a {
          text-decoration: none;
        }
        :host([edit-mode]) .tag-wrap {
          pointer-events: none;
        }
      `,
    ];
  }
  /**
   * Normalize tags into a flat list of trimmed, non-empty strings.
   * Supports comma-separated strings (legacy storage) and arrays of
   * strings so metadata.tags can be stored in either format.
   */
  get tagList() {
    if (!this.tags) {
      return [];
    }
    let list = this.tags;
    if (typeof this.tags === "string") {
      list = this.tags.split(",");
    }
    if (Array.isArray(list)) {
      return list
        .map((tag) => (typeof tag === "string" ? tag.trim() : tag))
        .filter((tag) => tag !== "" && tag != null);
    }
    return [];
  }
  /**
   * LitElement
   */
  render() {
    // the active page's tags change in place (page:tags), the list and an
    // "Add page tags" prompt alike, for a logged-in person outside edit mode
    return html`<haxcms-in-place
      address="${this._activeId ? `page:tags:${this._activeId}` : ""}"
      .value="${this.tagList.join(",")}"
      ><div
        class="tag-wrap"
        ?inert="${this.editMode}"
        aria-disabled="${this.editMode ? `true` : `false`}"
      >
        ${this.tagList.map(
          (tag) =>
            html` <a
              @click="${this.testEditMode}"
              href="x/displays/tags?tag=${tag}"
            >
              <simple-tag
                ?auto-accent-color="${this.autoAccentColor}"
                value="${tag}"
                accent-color="${this.accentColor}"
              ></simple-tag>
            </a>`,
        )}
      </div></haxcms-in-place
    >`;
  }

  testEditMode(e) {
    if (this.editMode) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      tags: {
        type: String,
      },
      _activeId: { type: String, attribute: false },
      autoAccentColor: {
        type: Boolean,
        attribute: "auto-accent-color",
      },
      accentColor: {
        type: String,
        attribute: "accent-color",
      },
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
    };
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.autoAccentColor = false;
    this.accentColor = null;
    this.tags = null;
    this.__disposer = [];
    this.registerLocalization({
      context: this,
      basePath: import.meta.url,
    });
    this._activeId = "";
  }
  /**
   * LitElement life cycle - property changed
   */
  updated(changedProperties) {
    if (changedProperties.has("tags") && this.tagList.length > 0) {
      loadSimpleTags();
    }
    changedProperties.forEach((oldValue, propName) => {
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
            this.addEventListener(
              "click",
              (_e) => {
                haxStore.activeNode =
                  haxStore.activeHaxBody.querySelector("page-break");
              },
              { signal: this.activateController.signal },
            );
            this._inProgressPageBreak = new MutationObserver((mutationList) => {
              mutationList.forEach((mutation) => {
                switch (mutation.type) {
                  case "attributes":
                    switch (mutation.attributeName) {
                      case "tags": {
                        const pageBreak =
                          haxStore.activeHaxBody.querySelector("page-break");
                        if (pageBreak) {
                          this.tags = pageBreak.tags;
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
                attributeFilter: ["tags"],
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
   * HTMLElement
   */
  /**
   * HTMLElement; the store is followed only while connected
   */
  connectedCallback() {
    super.connectedCallback();
    this.__disposer = [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeTags);
        applyFromStore(_reaction, () => {
          this.tags = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeId);
        applyFromStore(_reaction, () => {
          this._activeId = _mobx_val_0 || "";
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        applyFromStore(_reaction, () => {
          this.editMode = _mobx_val_0;
        });
      }),
    );
  }
  /**
   * HTMLElement
   */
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
    this.__disposer = [];
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(SiteActiveTags.tag, SiteActiveTags);
export { SiteActiveTags };
