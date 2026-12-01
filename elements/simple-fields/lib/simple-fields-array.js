/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { SimpleFieldsFieldsetBehaviors } from "./simple-fields-fieldset.js";
import { SimpleFieldsButtonStyles } from "./simple-fields-ui.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "./simple-fields-array-item.js";
import {
  registerResponsiveElement,
  unregisterResponsiveElement,
  reregisterResponsiveElement,
} from "@haxtheweb/responsive-utility/responsive-utility.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
/**
 * `simple-fields-array` takes in a JSON schema of type array and builds a form,
 * exposing a `value` property that represents an array described by the schema.
 *
 * @customElement
 * @group simple-field
 * @extends simple-fields-fieldset
 * @element simple-fields-array
 * @class SimpleFieldsArray
 * @extends {SimpleFieldsFieldsetBehaviors(LitElement)}
 */
class SimpleFieldsArray extends I18NMixin(
  SimpleFieldsFieldsetBehaviors(LitElement),
) {
  static get tag() {
    return "simple-fields-array";
  }
  static get styles() {
    return [
      super.styles,
      ...SimpleFieldsButtonStyles,
      css`
        #expand::part(icon) {
          transition: transform var(--ddd-duration-fast, 150ms)
            var(--ddd-timing-ease, ease);
        }
        :host([expanded]) #expand::part(icon) {
          transform: rotate(90deg);
        }
        #item-fields {
          margin: var(--simple-fields-margin-small, 8px) 0;
          clear: both;
          z-index: 3;
        }
        #top {
          display: flex;
          align-items: flex-end;
          justify-content: flex-end;
        }
        #add {
          float: inline-end;
        }
        /* reduced motion: near-zero durations instead of none, so end events
           still fire. This is the DDD rule (d-d-d lib/DDDReducedMotion.js)
           written out, because this element does not extend DDD. */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: var(--ddd-duration-reduced, 0.01ms) !important;
            animation-iteration-count: 1 !important;
            transition-duration: var(--ddd-duration-reduced, 0.01ms) !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }
  static get properties() {
    return {
      ...super.properties,
      count: {
        type: Number,
      },
      disableAdd: {
        type: Boolean,
        reflect: true,
        attribute: "disable-add",
      },
      hideExpand: {
        type: Boolean,
        reflect: true,
        attribute: "hide-expand",
      },
      hideReorder: {
        type: Boolean,
        reflect: true,
        attribute: "hide-reorder",
      },
      hideDuplicate: {
        type: Boolean,
        reflect: true,
        attribute: "hide-duplicate",
      },
      /**
       * one item per thing the data already has (a slide, a question):
       * items cannot be added, removed, copied or reordered
       */
      fixedLength: {
        type: Boolean,
        reflect: true,
        attribute: "fixed-length",
      },
      /*
       * icon when expanded
       */
      expanded: {
        type: Boolean,
        reflect: true,
      },
      responsiveSize: {
        type: String,
        attribute: "responsive-size",
        reflect: true,
      },
      __dragging: {
        type: Boolean,
      },
    };
  }
  render() {
    return html`
      <fieldset part="fieldset">${this.legend}${this.fields}</fieldset>
    `;
  }
  get fields() {
    return html`
      <div id="top" part="top">
        ${this.descriptionTemplate}
        <simple-toolbar-button
          id="expand"
          controls="item-fields"
          icon="more-vert"
          ?disabled="${this.disabled}"
          @click="${(_e) => this.toggle()}"
          ?toggled="${this.expanded}"
          ?hidden="${this.hideExpand}"
          toggles
          label="${this.expanded ? this.t.collapseAll : this.t.expandAll}"
          part="expand"
        >
        </simple-toolbar-button>
      </div>
      <div id="item-fields" aria-live="polite" part="items">
        <slot></slot>
        <simple-toolbar-button
          id="add"
          ?hidden="${this.fixedLength}"
          icon="add"
          ?disabled="${this.disabled || this.disableAdd}"
          controls="item-fields"
          @click="${(_e) => this._handleAdd()}"
          part="add"
          ?toggled="${this.expanded}"
          toggles
          label="${this.t.addItem}"
        >
        </simple-toolbar-button>
      </div>
    `;
  }
  constructor() {
    super();
    this.hideExpand = false;
    this.hideReorder = false;
    this.hideDuplicate = false;
    this.fixedLength = false;
    this.count = 0;
    this.expanded = false;
    this.disableAdd = false;
    this.responsiveSize = "sm";
    this.t = this.t || {};
    this.t = {
      ...this.t,
      collapseAll: "Collapse All",
      expandAll: "Expand All",
      addItem: "Add Item",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/simple-fields-array.en.json", import.meta.url)
          .href + "/../",
    });
  }
  connectedCallback() {
    super.connectedCallback();
    // moved, or removed and added again: observe it again
    reregisterResponsiveElement(this);
  }
  disconnectedCallback() {
    // the utility's ResizeObserver keeps a registered element alive
    unregisterResponsiveElement(this);
    super.disconnectedCallback();
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) super.firstUpdated(changedProperties);
    globalThis.ResponsiveUtility.requestAvailability();

    /**
     * needs the size of parent container to add responsive styling
     * @event responsive-element
     */
    registerResponsiveElement({
      element: this,
      attribute: "responsive-size",
      relativeToParent: true,
      sm: 250,
      md: 500,
      lg: 1000,
      xl: 2000,
    });
  }
  updated(changedProperties) {
    if (super.updated) super.updated(changedProperties);

    changedProperties.forEach((oldValue, propName) => {
      if (propName === "expanded") {
        this.querySelectorAll("simple-fields-array-item").forEach((item) => {
          item.expanded = this.expanded;
        });
      }
      if (propName === "hideDuplicate") {
        this.querySelectorAll("simple-fields-array-item").forEach((item) => {
          item.hideDuplicate = this.hideDuplicate;
        });
      }
      if (propName === "fixedLength") {
        this.querySelectorAll("simple-fields-array-item").forEach((item) => {
          item.fixedLength = this.fixedLength;
        });
      }
      if (propName === "hideReorder") {
        this.querySelectorAll("simple-fields-array-item").forEach((item) => {
          item.hideReorder = this.hideReorder;
        });
      }
    });
  }
  buildItem(id) {
    let item = globalThis.document.createElement("simple-fields-array-item");
    item.id = id;
    item.hideReorder = this.hideReorder;
    item.hideDuplicate = this.hideDuplicate;
    item.fixedLength = this.fixedLength;
    item.expanded = this.expanded;
    item.innerHTML = `
      <slot name="sort"></slot>
      <slot name="preview"></slot>
      <slot></slot>`;
    this.appendChild(item);
    item.addEventListener("remove", (e) => this._handleRemove(e));
    return item;
  }

  /**
   * Fires add event
   * @event add
   */
  _handleAdd() {
    this.dispatchEvent(
      new CustomEvent("add", {
        detail: this,
      }),
    );
  }

  /**
   * Fires add event
   * @event add
   */
  _handleRemove(e) {
    e.stopPropagation();
    e.stopImmediatePropagation();
    this.dispatchEvent(
      new CustomEvent("remove", {
        detail: e.detail,
      }),
    );
  }
  /**
   * Collapses the content
   */
  collapse() {
    this.toggle(false);
  }

  /**
   * Expands the content
   */
  expand() {
    this.toggle(true);
  }
  /**
   * handles focus
   *
   * @memberof SimpleFieldsArray
   */
  focus(index) {
    let items = Array.from(this.children || []);
    let hasIndex = index || index === 0;
    if (hasIndex) {
      index = parseInt(index, 10);
      if (isNaN(index)) index = 0;
      if (items.length - 1 < index) index = items.length - 1;
      // account for delete of 1st item
      if (index < 0) index = 0;
      if (items.length !== 0 && items[index] && items[index].focus) {
        items[index].focus();
        return;
      }
    }
    if (this.shadowRoot) {
      let id = items.length === 0 ? "add" : "expand";
      let target = this.shadowRoot.getElementById(id);
      if (!target) target = this.shadowRoot.getElementById("add");
      if (!target) target = this.shadowRoot.getElementById("expand");
      if (target && target.focus) target.focus();
    }
  }

  /**
   * Toggles based on mode
   * @param {boolean} open whether to toggle open
   */
  toggle(open = !this.expanded) {
    this.expanded = open;
    this._handleToggle();
  }

  /**
   * Fires toggling events
   */
  _handleToggle() {
    /**
     * Fires when toggled.
     *
     * @event toggle
     */
    this.dispatchEvent(
      new CustomEvent("toggle", {
        detail: this,
      }),
    );
    if (this.expanded) {
      /**
       * Fires when expanded.
       *
       * @event expand
       */
      this.dispatchEvent(
        new CustomEvent("expand", {
          detail: this,
        }),
      );
    } else {
      /**
       * Fires when collapsed.
       *
       * @event collapse
       */
      this.dispatchEvent(
        new CustomEvent("collapse", {
          detail: this,
        }),
      );
    }
  }
}
globalThis.customElements.define(SimpleFieldsArray.tag, SimpleFieldsArray);
export { SimpleFieldsArray };
