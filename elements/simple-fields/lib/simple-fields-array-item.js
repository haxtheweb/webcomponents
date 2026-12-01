/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { SimpleFieldsFieldsetBehaviors } from "./simple-fields-fieldset.js";
import { SimpleFieldsButtonStyles } from "./simple-fields-ui.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-menu.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-menu-item.js";
import {
  registerResponsiveElement,
  unregisterResponsiveElement,
  reregisterResponsiveElement,
} from "@haxtheweb/responsive-utility/responsive-utility.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
/**
 * `simple-fields-array-item`
 * an accessible expand collapse
 * 
### Styling

`<simple-fields-array-item>` provides the following custom properties
for styling:

Custom property | Description | Default
----------------|-------------|----------
`--simple-fields-array-item-margin` | margin around simple-fields-array-item | 15px 0
`--simple-fields-array-item-border` | border around simple-fields-array-item | 1px solid
`--simple-fields-array-item-horizontal-padding` | horizontal padding inside simple-fields-array-item | 16px
`--simple-fields-array-item-horizontal-padding-left` | left padding inside simple-fields-array-item | `--simple-fields-array-item-horizontal-padding`
`--simple-fields-array-item-horizontal-padding-right` | right padding inside simple-fields-array-item | `--simple-fields-array-item-horizontal-padding`
`--simple-fields-array-item-vertical-padding` | vertical padding inside simple-fields-array-item | 16px
`--simple-fields-array-item-horizontal-padding-top` | top padding inside simple-fields-array-item | `--simple-fields-array-item-vertical-padding`
`--simple-fields-array-item-horizontal-padding-bottom` | bottom padding inside simple-fields-array-item | --simple-fields-array-item-vertical-padding
`--simple-fields-array-item-border-between` | border between simple-fields-array-item heading and content | --simple-fields-array-item-border
`--simple-fields-array-item-heading-font-weight` | font-weight for simple-fields-array-item heading | bold
`--simple-fields-array-item-heading-color` | text color for simple-fields-array-item heading | unset
`--simple-fields-array-item-heading-background-color` | background-color for simple-fields-array-item heading | unset
 *
 * @customElement
 * @group simple-fields
 * @element simple-fields-array-item
 * @demo ./demo/schema.html Schema
 * @demo ./demo/form.html Form
 * @class SimpleFieldsArrayItem
 * @extends {SimpleFieldsFieldsetBehaviors(LitElement)}
 */
class SimpleFieldsArrayItem extends I18NMixin(
  SimpleFieldsFieldsetBehaviors(LitElement),
) {
  static get styles() {
    return [
      super.styles,
      ...SimpleFieldsButtonStyles,
      css`
        :host {
          padding: 0;
          border-radius: var(--simple-fields-border-radius, 4px);
          display: block;
          border: none;
          z-index: 1;
          /* opening and closing is quick and does not resize the whole
             item, like every other disclosure in the HAX admin: only the
             outline fades in */
          transition: outline-color var(--ddd-duration-fast, 150ms)
            var(--ddd-timing-ease, ease);
          position: relative;
        }
        :host([disabled]) {
          opacity: var(--ddd-state-disabled-opacity, 0.5);
        }
        :host([aria-expanded="true"]) {
          padding: var(--simple-fields-margin, 16px)
            var(--simple-fields-margin-small, 8px);
          outline: 1px solid var(--simple-fields-border-color-light, #ccc);
        }
        :host([error]) {
          outline: 1px solid var(--simple-fields-error-color, #b40000);
        }
        *[aria-controls="content"][disabled] {
          cursor: not-allowed;
        }
        #drag-handle {
          flex: 0 1 auto;
          position: relative;
          overflow: visible;
        }
        :host([hide-reorder]) #drag-handle {
          display: none;
        }
        /* the preview takes the room the expand button leaves; it shrinks
           (min-width: 0) so a long preview never pushes that button out of
           the item */
        #preview {
          flex: 1 1 auto;
          min-width: 0;
          margin: 0;
        }
        /* reorder handle, preview, then the expand toggle: one row, in
           flow, so the handle never sits on top of the first field */
        #heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: calc(var(--simple-fields-margin-small, 8px) / 2);
        }
        #content {
          overflow: hidden;
          max-height: 0;
        }
        :host #content-inner {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          overflow: hidden;
          max-height: 0;
        }
        :host([aria-expanded="true"]) #content,
        :host([aria-expanded="true"]) #content-inner {
          max-height: none;
          overflow: visible;
        }
        #content-inner > * {
          flex: 1 1 auto;
        }
        #copy-delete {
          display: flex;
          flex: 0 0 auto;
        }
        #copy,
        #remove {
          flex: 0 0 auto;
        }
        #expand {
          margin-inline-start: calc(var(--simple-fields-margin-small, 8px) / 2);
        }
        #drag-handle {
          flex: 0 0 auto;
          --simple-toolbar-button-white-space: normal !important;
          /* the Up / Down menu: a surface that follows the color scheme,
             so its labels (inherited text colour) stay readable */
          --simple-toolbar-button-bg: light-dark(
            var(--ddd-theme-default-white, #ffffff),
            var(--ddd-theme-default-coalyGray, #262626)
          );
          --simple-toolbar-border-color: light-dark(
            var(--ddd-theme-default-limestoneLight, #e4e5e7),
            var(--ddd-theme-default-slateGray, #314d64)
          );
        }
        /* Up / Down: a menu as wide as its labels, whatever size the
           handle's own button is set to */
        #drag-handle::part(menu) {
          width: max-content;
          min-width: 6em;
        }
        #drag-handle simple-toolbar-button {
          --simple-toolbar-button-width: auto;
          --simple-toolbar-button-min-width: 100%;
          width: 100%;
        }
        #dropzone {
          height: 0px;
        }
        :host([dragging]) #heading {
          opacity: 0.5;
        }
        :host([dragging]) #content,
        :host([dragging]) #expand {
          display: none;
        }
        #content:hover,
        #content:focus-within,
        #content:hover #content-inner,
        #content:focus-within #content-inner {
          overflow: visible;
        }
        :host([dropzone]) #dropzone {
          background-color: var(
            --simple-fields-button-focus-background-color,
            var(
              --simple-fields-accent-color-light,
              light-dark(
                var(--ddd-theme-default-linkLight, #cce9ff),
                var(--ddd-theme-default-nittanyNavy, #001e44)
              )
            )
          );
          height: 80px;
        }

        #expand::part(icon) {
          transition: transform var(--ddd-duration-fast, 150ms)
            var(--ddd-timing-ease, ease);
        }
        :host([aria-expanded="true"]) #expand::part(icon) {
          transform: rotate(90deg);
        }
        ::slotted([slot="preview"]),
        ::slotted(*:first-child) {
          margin-top: 0;
        }
        ::slotted([slot="preview"]),
        ::slotted(*:last-child) {
          margin-bottom: 0;
        }
        :host(:hover),
        :host(:focus),
        :host(:focus-within) {
          z-index: 2;
        }
        :host([dropzone]) {
          z-index: 1;
        }
        /* of-type, not child: the array keeps prefix / suffix spans
           beside its items, so the first item is never the first child.
           A lone item has nowhere to move, so it has no handle */
        [hidden],
        :host(:first-of-type) #move-up-outer,
        :host(:last-of-type) #move-down-outer,
        :host(:first-of-type:last-of-type) #drag-handle {
          display: none;
        }

        /* nothing moves with prefers-reduced-motion */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }
  /** fixed by this item or by the array it sits in */
  get _fixed() {
    return Boolean(
      this.fixedLength || (this.parentNode && this.parentNode.fixedLength),
    );
  }
  render() {
    return html`
      <div id="dropzone"></div>
      <div id="heading" part="heading" .item="${this}">
        <simple-toolbar-menu
          id="drag-handle"
          controls="${this.id}"
          icon="icons:reorder"
          label="${this.t.reorderThisItem}"
          ?disabled="${this.disabled}"
          ?hidden="${this.__dropAccepts || this.__dragging || this.hideReorder || this._fixed}"
          part="drag"
          tooltip-direction="right"
          @mousedown="${(_e) => (this.draggable = "true")}"
          @mouseup="${(_e) => (this.draggable = "false")}"
        >
          <simple-toolbar-menu-item id="move-up-outer">
            <simple-toolbar-button
              id="move-up"
              align-horizontal="left"
              role="menuitem"
              icon="arrow-upward"
              show-text-label
              label="${this.t.up}"
              @click="${this._moveUp}"
            >
            </simple-toolbar-button>
          </simple-toolbar-menu-item>
          <simple-toolbar-menu-item id="move-down-outer">
            <simple-toolbar-button
              align-horizontal="left"
              id="move-down"
              role="menuitem"
              icon="arrow-downward"
              show-text-label
              label="${this.t.down}"
              @click="${this._moveDown}"
            >
            </simple-toolbar-button>
          </simple-toolbar-menu-item>
        </simple-toolbar-menu>
        <div id="preview" part="preview"><slot name="preview"></slot></div>
        <simple-toolbar-button
          id="expand"
          controls="${this.id}"
          icon="icons:chevron-right"
          label="${this.t.showItemFields}"
          toggled-label="${this.t.hideItemFields}"
          ?disabled="${this.disabled}"
          @click="${this.toggle}"
          toggles
          ?toggled="${this.expanded}"
          part="expand"
          tooltip-direction="left"
        >
        </simple-toolbar-button>
      </div>
      <div id="content" part="content">
        <div id="content-inner" part="content-inner">
          <div><slot></slot></div>
          <div id="copy-delete">
            <simple-toolbar-button
              id="copy"
              ?hidden="${this.hideDuplicate || this._fixed}"
              controls="${(this.parentNode || {}).id}"
              icon="content-copy"
              label="${this.t.copyThisItem}"
              ?disabled="${this.disabled}"
              @click="${this._handleCopy}"
              part="copy"
              tooltip-direction="left"
            >
            </simple-toolbar-button>
            <simple-toolbar-button
              id="confirm-remove"
              class="danger"
              ?hidden="${this._fixed}"
              tooltip-direction="left"
              align-horizontal="left"
              controls="${this.id}"
              icon="delete"
              label="${this.t.remove}"
              ?disabled="${this.disabled}"
              @click="${this._handleRemove}"
              part="confirm-remove"
            >
            </simple-toolbar-button>
          </div>
        </div>
      </div>
    `;
  }

  static get tag() {
    return "simple-fields-array-item";
  }

  static get properties() {
    return {
      /**
       * is disabled?
       */
      expanded: {
        type: Boolean,
        reflect: true,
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
      /** set by a fixed-length array: no remove, copy or reorder */
      fixedLength: {
        type: Boolean,
        reflect: true,
        attribute: "fixed-length",
      },
      /**
       * is disabled?
       */
      disabled: {
        type: Boolean,
        reflect: true,
        attribute: "disabled",
      },
      /**
       * is disabled?
       */
      draggable: {
        type: String,
        reflect: true,
      },
      /**
       * is disabled?
       */
      preview: {
        type: Boolean,
      },
      /**
       * fields to preview by
       */
      previewBy: {
        type: Array,
        reflect: true,
        attribute: "preview-by",
      },
      responsiveSize: {
        type: String,
        attribute: "responsive-size",
        reflect: true,
      },
      __dragging: {
        type: Boolean,
      },
      __dropAccepts: {
        type: Object,
      },
      __prev: {
        type: Object,
      },
      __next: {
        type: Object,
      },
    };
  }

  constructor() {
    super();
    this.hideReorder = false;
    this.hideDuplicate = false;
    this.fixedLength = false;
    this.disabled = false;
    // eslint-disable-next-line wc/no-constructor-attributes -- Lit reactive property default; attribute reflection is deferred to the update cycle
    this.draggable = "truest";
    this.previewBy = [];
    this.expanded = false;
    this.responsiveSize = "sm";
    this.t = this.t || {};
    this.t = {
      ...this.t,
      reorderThisItem: "Move this item up or down",
      up: "Up",
      down: "Down",
      showItemFields: "Show all fields for this item",
      hideItemFields: "Hide fields for this item",
      copyThisItem: "Duplicate this item",
      remove: "Remove this item",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/simple-fields-array-item.en.json", import.meta.url)
          .href + "/../",
    });
    this.addEventListener("dragenter", this._dragEnter);
    this.addEventListener("dragleave", this._dragLeave);
    this.addEventListener("dragover", this._dragMoving);
    this.addEventListener("dragstart", this._dragStart);
    this.addEventListener("dragend", this._dragEnd);
    this.addEventListener("drop", this._dragDrop);
  }
  /**
   * ensure we can indentify this and an element extending it as an array item
   *
   * @readonly
   * @memberof SimpleFieldsArrayItem
   */
  get isArrayItem() {
    return true;
  }

  _dragMoving(e) {
    this.__dragMoving = true;
    e.preventDefault();
  }
  /**
   * When we end dragging ensure we remove the mover class.
   */
  _dragEnd(_e) {
    [...this.parentNode.childNodes].forEach((item) => {
      if (item.isArrayItem) item._setDropzone(false);
    });
    this._setDragging(false);
  }
  /**
   * Drag start so we know what target to set
   */
  _dragStart(e) {
    let heading = this.shadowRoot.querySelector("#heading");
    e.dataTransfer.setDragImage(heading, 0, 0);

    this._setDragging();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }
  /**
   * Enter an element, meaning we've over it while dragging
   */
  _dragEnter(_e) {
    this._setDropzone();
  }
  /**
   * Leaving an element while dragging.
   */
  _dragLeave(_e) {
    this._setDropzone(false);
  }
  /**
   * Drop an item onto another
   */
  _dragDrop(e) {
    this._moveBefore(e, this.__dropAccepts, this);
  }
  _moveUp(e) {
    let prev = this.previousElementSibling;
    if (!prev) return;
    this._moveBefore(e, this, prev);
  }
  _moveDown(e) {
    let next = this.nextElementSibling;
    if (!next) return;
    this._moveBefore(e, this, next.nextElementSibling);
  }
  _moveBefore(e, target, ref) {
    if (!this.parentNode.disabled && target) {
      if (ref) {
        this.parentNode.insertBefore(target, ref);
      } else {
        this.parentNode.append(target);
      }
      [...this.parentNode.childNodes].forEach((item) => {
        if (item.isArrayItem) item._setDragging(false);
      });
      this.dispatchEvent(
        new CustomEvent("reorder", {
          bubbles: true,
          cancelable: true,
          composed: false,
          detail: this.parentNode,
        }),
      );
    }
  }
  _setDragging(show = true) {
    if (!this.parentNode.disabled) this.__dragging = show;
    if (show) {
      [...this.parentNode.childNodes].forEach((item) => {
        if (item !== this && item.isArrayItem) {
          item.__dropAccepts = this;
          item.setAttribute("droppable", "");
        }
      });
      this.setAttribute("dragging", "");
    } else {
      [...this.parentNode.childNodes].forEach((item) => {
        if (item !== this && item.isArrayItem) {
          item.__dropAccepts = undefined;
          item.removeAttribute("droppable");
        }
      });
      this.removeAttribute("dragging");
    }
  }
  _setDropzone(show = true) {
    if (show && !this.__dragging && this.__dropAccepts) {
      this.setAttribute("dropzone", "");
    } else {
      this.removeAttribute("dropzone");
    }
  }
  connectedCallback() {
    super.connectedCallback();
    // moved, or removed and added again: observe it again
    reregisterResponsiveElement(this);
    setTimeout(() => {
      /**
       * Fires when constructed, so that parent radio group can listen for it.
       *
       * @event add-item
       */
      this.dispatchEvent(
        new CustomEvent("added", {
          bubbles: true,
          cancelable: true,
          composed: false,
          detail: this,
        }),
      );
    }, 0);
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
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "error" || propName === "expanded") {
        this.setAttribute("aria-expanded", this.error || this.expanded);
      }
    });
  }
  get slots() {
    let slots = {};
    this.previewBy.forEach((field) => (slots[field] = "preview"));
    return slots;
  }
  /**
   * handles individual toggling
   */
  toggle() {
    this.expanded = !this.expanded;
  }

  /**
   * Fires copy event
   * @event copy
   */
  _handleCopy() {
    this.dispatchEvent(
      new CustomEvent("copy", {
        bubbles: true,
        cancelable: true,
        composed: false,
        detail: this,
      }),
    );
  }

  /**
   * Fires remove event
   * @event remove
   */
  _handleRemove() {
    this.dispatchEvent(
      new CustomEvent("remove", {
        bubbles: true,
        cancelable: true,
        composed: false,
        detail: this,
      }),
    );
  }

  /**
   * Let the group know that this is gone.
   */
  disconnectedCallback() {
    // the utility's ResizeObserver keeps a registered element alive
    unregisterResponsiveElement(this);
    /**
     * Fires when detatched, so that parent radio group will no longer listen for it.
     *
     * @event removed
     */
    this.dispatchEvent(
      new CustomEvent("removed", {
        bubbles: true,
        cancelable: true,
        composed: false,
        detail: this,
      }),
    );
    super.disconnectedCallback();
  }
}
customElements.define(SimpleFieldsArrayItem.tag, SimpleFieldsArrayItem);
export { SimpleFieldsArrayItem };
