/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "../haxcms-site-store.js";
import { toJS, autorun } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import {
  inPlaceField,
  inPlaceSave,
  IN_PLACE_FIELD_LABELS,
} from "../utils/HAXCMSInPlaceFields.js";

// the drawn value's type, copied onto the field while it is edited so the
// text keeps the look it will have once saved
const TYPE_PROPS = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "line-height",
  "letter-spacing",
  "text-transform",
  "color",
];

/**
 * `haxcms-in-place`
 * One value a theme draws (the site title, a page title), made changeable
 * where it is drawn. The element that draws the value wraps it:
 *
 *   <haxcms-in-place address="site:title">
 *     <a href="..."><span data-in-place-text>My site</span></a>
 *   </haxcms-in-place>
 *
 * Every value looks and works the same way:
 * - at rest nothing is added to the page
 * - pointing at the value (or tabbing to it) outlines it and shows one
 *   small control naming it, with a pencil ("Site title")
 * - the control opens the value for typing where it is, in its own type;
 *   Enter saves, Escape puts it back
 * - the save is one single-field operation; the field says Saving while it
 *   runs and the editor's toast names the field ("Site title saved")
 *
 * Invariants:
 * - only addresses on the allow-list (HAXCMSInPlaceFields.js) do anything;
 *   any other address draws the value and nothing more
 * - nothing is offered to visitors, in Preview, in edit mode, for a locked
 *   page, or where outline operations are turned off
 * - the drawn value (owned by the element that renders it) is never
 *   written to: typing happens in this element's own field
 * - a required value is never saved blank
 *
 * @element haxcms-in-place
 */
export class HAXCMSInPlace extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-in-place";
  }

  static get properties() {
    return {
      ...super.properties,
      address: { type: String },
      available: { type: Boolean, reflect: true },
      open: { type: Boolean, reflect: true },
      below: { type: Boolean, reflect: true },
      end: { type: Boolean, reflect: true },
      inside: { type: Boolean, reflect: true },
      _status: { type: String, attribute: false },
      _error: { type: Boolean, attribute: false },
      _saving: { type: Boolean, attribute: false },
    };
  }

  constructor() {
    super();
    this.address = "";
    this.available = false;
    this.open = false;
    this.below = false;
    this.end = false;
    this.inside = false;
    this._status = "";
    this._error = false;
    this._saving = false;
    this._original = "";
    this._typeStyle = "";
    this._loggedIn = false;
    this._editMode = false;
    this._items = [];
    this._outlineAllowed = true;
    this.t = {
      ...IN_PLACE_FIELD_LABELS,
      editField: "Edit {field}",
      editingHint: "Enter saves, Escape cancels",
      saving: "Saving",
      required: "Enter a {field}.",
      notSaved: "Not saved. Enter tries again.",
      save: "Save",
      cancel: "Cancel",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/haxcms-in-place.en.json", import.meta.url)
          .href + "/../",
    });
    this.__disposer = [];
  }

  connectedCallback() {
    super.connectedCallback();
    // place the control before it shows
    this.addEventListener("pointerenter", this._place);
    this.addEventListener("focusin", this._place);
    this.__disposer.push(
      autorun(() => {
        this._loggedIn = !!toJS(store.isLoggedIn) && !toJS(store.previewMode);
        this._editMode = !!toJS(store.editMode);
        const manifest = toJS(store.manifest);
        this._items = manifest && manifest.items ? manifest.items : [];
        this._outlineAllowed =
          typeof store.platformAllows !== "function" ||
          store.platformAllows("outlineDesigner");
        this._updateAvailable();
      }),
    );
  }

  disconnectedCallback() {
    this.removeEventListener("pointerenter", this._place);
    this.removeEventListener("focusin", this._place);
    this.__disposer.forEach((d) => d());
    this.__disposer = [];
    super.disconnectedCallback();
  }

  willUpdate(changed) {
    if (changed.has("address")) {
      this._updateAvailable();
    }
  }

  /**
   * The control sits on the value's top edge unless something fixed or
   * sticky that is not around the value (the editor's top bar, a theme's
   * pinned header) covers that spot; then it sits under the value.
   */
  _place() {
    if (!this.available || this.open) {
      return;
    }
    this._placeNow();
  }

  _placeNow() {
    const box = this.getBoundingClientRect();
    // near the right edge the control and its panel line up with the
    // value's end instead, so they stay on screen
    this.end = box.left + 360 > globalThis.innerWidth;
    const x = this.end ? box.right - 8 : box.left + 8;
    // above the value, else under it, else inside its own box (a theme
    // that clips the area around the value, or pins a bar over it)
    if (this._spotOpen(x, box.top - 18)) {
      this.below = false;
      this.inside = false;
    } else if (this._spotOpen(x, box.bottom + 18)) {
      this.below = true;
      this.inside = false;
    } else {
      this.below = false;
      this.inside = true;
    }
  }

  /**
   * Whether a point would show this element's control: on screen, inside
   * every box that clips this element, and not under anything fixed or
   * sticky that is not around the value.
   */
  _spotOpen(x, y) {
    if (y < 0 || y > globalThis.innerHeight || x < 0) {
      return false;
    }
    // clipped by an ancestor (overflow other than visible)?
    let node = this;
    while (node) {
      node =
        node.parentElement ||
        (node.getRootNode() && node.getRootNode().host) ||
        null;
      if (node && node.nodeType === 1) {
        const cs = globalThis.getComputedStyle(node);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          const r = node.getBoundingClientRect();
          if (y < r.top || y > r.bottom || x < r.left || x > r.right) {
            return false;
          }
        }
      }
    }
    // covered by a fixed or sticky layer (look inside shadow roots: a top
    // bar draws its fixed bar there)?
    let hit = globalThis.document.elementFromPoint(x, y);
    while (hit && hit.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) {
        break;
      }
      hit = inner;
    }
    while (hit) {
      if (hit === this || hit.contains(this)) {
        return true;
      }
      const pos = globalThis.getComputedStyle(hit).position;
      if (pos === "fixed" || pos === "sticky") {
        return false;
      }
      hit =
        hit.parentElement ||
        (hit.getRootNode() && hit.getRootNode().host) ||
        null;
    }
    return true;
  }

  get _field() {
    return inPlaceField(this.address);
  }

  _updateAvailable() {
    const field = this._field;
    let ok = !!field && this._loggedIn && !this._editMode;
    if (ok && field.scope === "page") {
      const item = this._items.find((i) => i.id === field.id);
      ok =
        this._outlineAllowed &&
        !!item &&
        !(item.metadata && item.metadata.locked);
    }
    if (!ok && this.open) {
      this._close(false);
    }
    this.available = ok;
  }

  get _label() {
    const field = this._field;
    return field
      ? this.t[field.label] || IN_PLACE_FIELD_LABELS[field.label]
      : "";
  }

  /** the element inside the slot that shows the value */
  get _drawn() {
    return this.querySelector("[data-in-place-text]") || this.firstElementChild;
  }

  get _input() {
    return this.shadowRoot ? this.shadowRoot.querySelector(".edit") : null;
  }

  _start(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const drawn = this._drawn;
    this._original = drawn ? drawn.textContent.replace(/\s+/g, " ").trim() : "";
    // the field keeps the drawn value's type
    if (drawn) {
      const cs = globalThis.getComputedStyle(drawn);
      this._typeStyle = TYPE_PROPS.map(
        (p) => `${p}:${cs.getPropertyValue(p)}`,
      ).join(";");
    }
    this._placeNow();
    this._error = false;
    this._saving = false;
    this._status = this.t.editingHint;
    this.open = true;
    if (store && typeof store.playSound === "function") {
      store.playSound("click");
    }
    this.updateComplete.then(() => {
      const input = this._input;
      if (!input) {
        return;
      }
      input.textContent = this._original;
      input.focus();
      const range = globalThis.document.createRange();
      range.selectNodeContents(input);
      const sel = globalThis.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    });
  }

  _close(refocus = true) {
    this.open = false;
    this._saving = false;
    this._error = false;
    this._status = "";
    if (refocus) {
      this.updateComplete.then(() => {
        const chip = this.shadowRoot.querySelector(".chip");
        if (chip) {
          chip.focus();
        }
      });
    }
  }

  _keydown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this._close();
    } else if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      this._save();
    }
  }

  _save() {
    if (this._saving) {
      return;
    }
    const field = this._field;
    const input = this._input;
    const value = input ? input.textContent.replace(/\s+/g, " ").trim() : "";
    if (!field) {
      this._close();
      return;
    }
    if (field.required && value === "") {
      this._error = true;
      this._status = this.t.required.replace("{field}", () =>
        this._label.toLowerCase(),
      );
      if (input) {
        input.focus();
      }
      return;
    }
    if (value === this._original) {
      this._close();
      return;
    }
    this._saving = true;
    this._error = false;
    this._status = this.t.saving;
    const sent = inPlaceSave(this.address, value, (ok) => {
      if (!this.open) {
        return;
      }
      if (ok) {
        // the store now holds the value and the element that draws it has
        // drawn it; the editor's toast names the field
        this._close();
      } else {
        this._saving = false;
        this._error = true;
        this._status = this.t.notSaved;
      }
    });
    if (!sent) {
      this._close();
    }
  }

  render() {
    if (!this.available) {
      return html`<slot></slot>`;
    }
    const label = this._label;
    return html`<span class="value" ?hidden="${this.open}"><slot></slot></span
      >${
        this.open
          ? html`<span
                class="edit"
                contenteditable="plaintext-only"
                role="textbox"
                aria-multiline="false"
                aria-label="${label}"
                aria-invalid="${this._error ? "true" : "false"}"
                aria-busy="${this._saving ? "true" : "false"}"
                style="${this._typeStyle}"
                @keydown="${this._keydown}"
              ></span
              ><span class="panel" part="panel">
                <span class="status ${this._error ? "error" : ""}" role="status"
                  >${this._status}</span
                ><button
                  type="button"
                  class="act"
                  ?disabled="${this._saving}"
                  @click="${this._save}"
                >
                  <simple-icon-lite icon="icons:check"></simple-icon-lite
                  ><span>${this.t.save}</span></button
                ><button
                  type="button"
                  class="act"
                  @click="${() => this._close()}"
                >
                  <simple-icon-lite icon="icons:close"></simple-icon-lite
                  ><span>${this.t.cancel}</span>
                </button>
              </span>`
          : html`<button
              type="button"
              class="chip"
              part="control"
              aria-label="${this.t.editField.replace("{field}", () =>
                label.toLowerCase(),
              )}"
              @click="${this._start}"
            >
              <simple-icon-lite icon="editor:mode-edit"></simple-icon-lite
              ><span class="chip-label">${label}</span>
            </button>`
      }`;
  }

  static get styles() {
    return [
      ...HaxUiAdminTokens,
      css`
        /* to a visitor (and on a page the server draws) the wrapper is not
           there at all */
        :host {
          display: contents;
        }
        :host([available]) {
          display: inline-block;
          position: relative;
          max-width: 100%;
          border-radius: var(--hax-ui-radius, 4px);
        }
        [hidden] {
          display: none !important;
        }
        /* pointing at the value, or tabbing to its control: an outline
           says which value the control changes */
        :host([available]:hover:not([open])),
        :host([available]:focus-within:not([open])) {
          outline: 2px dashed var(--hax-ui-primary, currentColor);
          outline-offset: 4px;
        }
        /* the one control: the field's name and a pencil, sat on the
           value's top edge; it takes no space and is only drawn while the
           value is pointed at or the control has focus */
        .chip,
        .panel {
          color-scheme: dark;
          position: absolute;
          inset-block-end: calc(100% + 6px);
          inset-inline-start: 0;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap, 4px);
          font-family: var(--hax-ui-admin-font-family, sans-serif);
          font-size: 13px;
          font-weight: 700;
          line-height: 1.2;
          letter-spacing: normal;
          text-transform: none;
          white-space: nowrap;
          border-radius: var(--hax-ui-radius, 4px);
        }
        .chip {
          min-height: 24px;
          padding: 2px var(--hax-ui-gap-md, 8px) 2px var(--hax-ui-gap, 4px);
          margin: 0;
          cursor: pointer;
          color: var(--hax-ui-on-primary);
          background-color: var(--hax-ui-primary);
          border: 1px solid var(--hax-ui-on-primary);
          --simple-icon-height: 16px;
          --simple-icon-width: 16px;
          opacity: 0;
          pointer-events: none;
        }
        :host([end]) .chip,
        :host([end]) .panel {
          inset-inline-start: auto;
          inset-inline-end: 0;
        }
        .panel {
          flex-wrap: wrap;
          white-space: normal;
          width: max-content;
          max-width: min(360px, calc(100vw - 16px));
        }
        :host([below]) .chip,
        :host([below]) .panel {
          inset-block-end: auto;
          inset-block-start: calc(100% + 6px);
        }
        :host([inside]) .chip,
        :host([inside]) .panel {
          inset-block-end: auto;
          inset-block-start: 2px;
        }
        :host(:hover) .chip,
        .chip:focus-visible {
          opacity: 1;
          pointer-events: auto;
        }
        .chip:focus-visible {
          outline: 2px solid var(--hax-ui-primary);
          outline-offset: 2px;
        }
        /* a touch screen has no pointer to hover with: a quiet pencil stays
           on the value's edge, the name is read out instead of drawn */
        @media (pointer: coarse) {
          .chip {
            opacity: 0.85;
            pointer-events: auto;
            min-width: 24px;
            justify-content: center;
            padding: 2px;
          }
          .chip-label {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip-path: inset(50%);
            white-space: nowrap;
          }
        }
        /* open: the value is typed where it is, in its own type */
        .edit {
          display: inline-block;
          min-width: 4ch;
          max-width: 100%;
          outline: 2px solid var(--hax-ui-primary, currentColor);
          outline-offset: 4px;
          border-radius: 2px;
          cursor: text;
          caret-color: currentColor;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }
        .edit[aria-busy="true"] {
          opacity: 0.7;
        }
        .panel {
          padding: 2px;
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line-strong);
          font-weight: 400;
        }
        .status {
          padding: 0 var(--hax-ui-gap, 4px);
        }
        .status.error {
          color: var(--hax-ui-danger);
          font-weight: 700;
        }
        .act {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          min-height: 24px;
          margin: 0;
          padding: 0 var(--hax-ui-gap, 4px);
          font: inherit;
          cursor: pointer;
          color: var(--hax-ui-text);
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--hax-ui-radius, 4px);
          --simple-icon-height: 16px;
          --simple-icon-width: 16px;
        }
        .act:first-of-type {
          color: var(--hax-ui-on-primary);
          background-color: var(--hax-ui-primary);
        }
        .act:hover,
        .act:focus-visible {
          border-color: var(--hax-ui-text);
        }
        .act:disabled {
          opacity: 0.6;
          cursor: progress;
        }
        @media (prefers-reduced-motion: reduce) {
          * {
            transition-duration: 0.01ms !important;
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(HAXCMSInPlace.tag, HAXCMSInPlace);
