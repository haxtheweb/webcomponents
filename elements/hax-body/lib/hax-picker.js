/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxComponentStyles } from "./hax-ui-styles.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminScheme,
  HaxUiAdminPrimitives,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { HAXStore } from "./hax-store.js";
import "./hax-element-demo.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-popover/lib/simple-popover-selection.js";
/**
 `hax-picker`
 A picker for selecting an item from a list of apps / hax gizmos which require
 a decision to be made. This is used when multiple things match either on upload
 in the add operation of the app or in the gizmo selection to render through,
 such as having multiple ways of presenting an image.
 Options are rows (icon, name, a line about it, number key) in the same look
 as hax-file-drop-choice; number keys pick, arrow keys move, hovering a block
 previews it.

* @demo demo/index.html

@microcopy - the mental model for this element
 - data - this is the app data model for an element which expresses itself to hax
*/
class HaxPicker extends I18NMixin(LitElement) {
  static get styles() {
    return [
      ...HaxComponentStyles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminScheme,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: block;
          padding: var(--hax-ui-gap-lg);
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        #filters {
          margin-bottom: var(--hax-ui-gap-lg);
        }
        #filters .hax-ui-btn {
          margin-bottom: var(--hax-ui-gap-md);
        }
        simple-fields-field::part(fieldset-options) {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        }
        ul {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: var(--hax-ui-gap-md);
          margin: 0;
          padding: 0;
          list-style: none;
        }
        simple-popover-selection {
          display: block;
        }
        .choice {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          width: 100%;
          min-height: var(--hax-ui-row-height-roomy);
          box-sizing: border-box;
          padding: var(--hax-ui-gap-md);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font: inherit;
          text-align: start;
          cursor: pointer;
          transition:
            background-color var(--hax-ui-duration) var(--hax-ui-easing),
            border-color var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .choice:hover:not([disabled]) {
          background-color: var(--hax-ui-hover);
          border-color: var(--hax-ui-accent-strong);
        }
        .choice:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
          border-color: var(--hax-ui-accent-strong);
        }
        .choice:active:not([disabled]) {
          background-color: var(--hax-ui-pressed);
        }
        .choice[disabled] {
          cursor: default;
          background-color: var(--hax-ui-sunken);
        }
        .choice-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          width: var(--hax-ui-field-height);
          height: var(--hax-ui-field-height);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-width: var(--hax-ui-icon);
        }
        .choice[disabled] .choice-icon {
          background-color: var(--hax-ui-surface);
        }
        .choice-text {
          flex: 1 1 auto;
          min-width: 0;
        }
        .choice-label {
          display: block;
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .choice-desc {
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          line-clamp: 2;
          overflow: hidden;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .choice .hax-ui-kbd,
        .current {
          flex: 0 0 auto;
        }
        .current {
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        /* no keyboard hints on phones */
        @media (pointer: coarse) and (max-width: 600px) {
          .choice .hax-ui-kbd {
            display: none;
          }
        }
      `,
    ];
  }
  constructor() {
    super();
    this._elements = [];
    this.selectionList = [];
    this.activePreview = null;
    this.pickerType = "gizmo";
    this.t = this.t || {};
    this.t = {
      ...this.t,
      toggleFilters: "Toggle Filters",
      filters: "Filters",
      showFilters: "Show filters",
      hideFilters: "Hide filters",
      currentBlock: "Current",
    };
    this.registerLocalization({
      context: this,
      namespace: "hax",
      basePath: import.meta.url + "/../../",
    });
  }
  render() {
    let key = 0;
    return html`
      ${
        this.keywords && Object.keys(this.keywords).length
          ? html` <div id="filters">
              <button
                type="button"
                class="hax-ui-btn"
                aria-expanded="${this.filterOn ? "true" : "false"}"
                aria-controls="hax-gizmo-filters"
                @click="${(_e) => (this.filterOn = !this.filterOn)}"
              >
                <simple-icon-lite
                  icon="editable-table:filter${!this.filterOn ? "" : "-off"}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${this.filterOn ? this.t.hideFilters : this.t.showFilters}
              </button>
              <simple-fields-field
                class="hax-ui-simple-field"
                ?hidden="${!this.filterOn}"
                id="hax-gizmo-filters"
                label="${this.t.filters}"
                type="checkbox"
                .options="${this.keywords}"
                @value-changed="${this._handleFilters}"
              >
              </simple-fields-field>
            </div>`
          : ""
      }
      <ul @keydown="${this._keydown}">
        ${this.selectionList.map((element, index) => {
          if (!this._isFiltered(element.keywords)) {
            return "";
          }
          const current = this._isCurrent(element);
          let number = "";
          if (!current) {
            key += 1;
            number = key < 10 ? `${key}` : "";
          }
          return html`
            <li>
              <simple-popover-selection
                data-index="${index}"
                @opened-changed="${this._hoverForPreviewChange}"
                event="hover"
              >
                <button
                  type="button"
                  class="choice"
                  slot="button"
                  id="picker-item-${index}"
                  data-selected="${index}"
                  data-key="${number}"
                  ?disabled="${current}"
                  @click="${this._selected}"
                >
                  <span class="choice-icon">
                    <simple-icon-lite
                      icon="${element.icon || "icons:add"}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                  </span>
                  <span class="choice-text">
                    <span class="choice-label">${element.title}</span>
                    ${
                      element.description
                        ? html`<span class="choice-desc"
                            >${element.description}</span
                          >`
                        : ""
                    }
                  </span>
                  ${
                    current
                      ? html`<span class="current"
                          >${this.t.currentBlock}</span
                        >`
                      : number
                        ? html`<kbd class="hax-ui-kbd" aria-hidden="true"
                            >${number}</kbd
                          >`
                        : ""
                  }
                </button>
                ${
                  this.activePreview === parseInt(index)
                    ? html`
                        <hax-element-demo
                          render-tag="${element.tag}"
                          slot="options"
                          active-picker-schema="${index}"
                        ></hax-element-demo>
                      `
                    : ``
                }
              </simple-popover-selection>
            </li>
          `;
        })}
      </ul>
    `;
  }
  /**
   * Whether this option is the block being changed, which can't be picked.
   */
  _isCurrent(element) {
    return !!(
      this.pickerType === "gizmo" &&
      HAXStore.activeGizmo &&
      HAXStore.activeGizmo.tag == element.tag
    );
  }
  /**
   * Arrow keys move between options, number keys pick one (not while a
   * filter checkbox has focus, so typing there stays typing).
   */
  _keydown(e) {
    const buttons = Array.from(
      this.shadowRoot.querySelectorAll("button.choice:not([disabled])"),
    );
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const at = buttons.indexOf(this.shadowRoot.activeElement);
      if (at !== -1) {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        buttons[(at + step + buttons.length) % buttons.length].focus();
      }
      return;
    }
    if (/^[1-9]$/.test(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const button = buttons.find((b) => b.dataset.key === e.key);
      if (button) {
        e.preventDefault();
        e.stopPropagation();
        button.click();
      }
    }
  }
  // react to "opened" changing on the popover
  _hoverForPreviewChange(e) {
    const popover = e.detail;
    // this is open
    if (popover.opened) {
      this.activePreview = parseInt(popover.dataset.index);
      // @notice
      // timing hack because the act of opening the element triggers a light dom rebuild
      // in which the element is not yet visible, so we need to wait a tick
      // and then tell the pop up it should look at and re-clone it's light dom
      setTimeout(() => {
        e.detail.openedChanged(true);
      }, 10);
    }
  }
  static get tag() {
    return "hax-picker";
  }
  static get properties() {
    return {
      /**
       * raw element set
       */
      _elements: {
        type: Array,
      },
      activePreview: {
        type: Number,
      },
      keywords: {
        type: Object,
      },
      /**
       * Refactored list for selection purposes
       */
      selectionList: {
        type: Array,
      },
      /**
       * Allow multiple uses
       */
      pickerType: {
        type: String,
        attribute: "picker-type",
      },
      filters: {
        type: Array,
      },
      filterOn: {
        type: Boolean,
        attribute: "filter-on",
        reflect: true,
      },
    };
  }
  /**
   * Present options to the user with a modal and selection method that
   * shifts itself to be above everything (stack order)
   * @param  [array] elements  a list of elements for presenting to the user
   * to select between.
   */
  buildOptions(
    elements,
    type = "element",
    _title = "Select an option",
    pickerType = "gizmo",
  ) {
    // wipe existing
    this.pickerType = pickerType;
    let tmp = [],
      addKeywords = (i) => {
        if (pickerType === "gizmo") {
          if (
            elements[i].gizmo.keywords &&
            Array.isArray(elements[i].gizmo.keywords)
          ) {
            elements[i].gizmo.keywords.forEach((keyword) => {
              keyword = (keyword || "").toLowerCase();
              let sanitized = keyword.replace(/[\s\W]*/, "");
              if (sanitized.length > 0) this.keywords[keyword] = keyword;
            });
          }
        } else if (pickerType === "app") {
          if (
            elements[i].details.tag &&
            Array.isArray(elements[i].details.tag)
          ) {
            elements[i].details.tag.forEach((keyword) => {
              keyword = (keyword || "").toLowerCase();
              let sanitized = keyword.replace(/[\s\W]*/, "");
              if (sanitized.length > 0) this.keywords[keyword] = keyword;
            });
          }
        }
      };
    this.keywords = {};
    switch (pickerType) {
      // hax gizmo selector
      case "gizmo":
        for (let i in elements) {
          elements[i].__type = type;
          tmp.push({
            icon: elements[i].gizmo.icon,
            title: elements[i].gizmo.title,
            description: elements[i].gizmo.description,
            color: elements[i].gizmo.color,
            tag: elements[i].gizmo.tag,
            keywords: elements[i].gizmo.keywords || [],
          });
          addKeywords(i);
        }
        break;
      // app selector
      case "app":
        for (let i in elements) {
          tmp.push({
            icon: elements[i].details.icon,
            title: elements[i].details.title,
            description: elements[i].details.description,
            color: elements[i].details.color,
            tag: elements[i].details.tags || [],
            keywords: elements[i].details.tags || [],
          });
          addKeywords(i);
        }
        break;
      // we don't know what to do with this
      default:
        tmp = elements;
        break;
    }
    this._elements = elements;
    this.selectionList = [...tmp];
    // try to focus on option 0
    setTimeout(() => {
      const firstOption = this.shadowRoot
        ? this.shadowRoot.querySelector("button.choice:not([disabled])")
        : null;
      if (firstOption) firstOption.focus();
    }, 50);
  }
  _handleFilters(_e) {
    let filters =
      this.shadowRoot && this.shadowRoot.querySelector("#hax-gizmo-filters")
        ? this.shadowRoot.querySelector("#hax-gizmo-filters")
        : undefined;
    if (filters) this.filters = filters.value;
  }
  _isFiltered(keywords) {
    let i = 0,
      filtered = !this.filterOn || !this.filters || this.filters.length < 1;
    while (!filtered && i < this.filters.length) {
      if (keywords.includes(this.filters[i])) filtered = true;
      i++;
    }
    return filtered;
  }
  /**
   * Handle the user selecting an app.
   */
  _selected(e) {
    this.activePreview = null;
    // the click can land on the icon or text inside the option
    const option = e.currentTarget || e.target;
    let key = option.getAttribute("data-selected");
    e.preventDefault();
    e.stopPropagation();
    if (typeof this._elements[key] !== typeof undefined) {
      // haxElement is a unique case
      if (this.pickerType == "gizmo") {
        this._elements[key].replace = true;
        this.dispatchEvent(
          new CustomEvent("hax-insert-content", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this._elements[key],
          }),
        );
      } else {
        // bubble this up
        this.dispatchEvent(
          new CustomEvent("hax-app-picker-selection", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this._elements[key],
          }),
        );
      }
    }
    this.close();
  }
  close() {
    this.activePreview = null;
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        cancelable: true,
        detail: {},
      }),
    );
  }
}
globalThis.customElements.define(HaxPicker.tag, HaxPicker);
export { HaxPicker };
