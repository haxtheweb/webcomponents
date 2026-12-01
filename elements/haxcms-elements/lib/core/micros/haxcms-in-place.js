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
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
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
      // the saved value, for an icon or image (text is read from the page)
      value: { type: String },
      // the saved alt text, for an image
      alt: { type: String },
      available: { type: Boolean, reflect: true },
      open: { type: Boolean, reflect: true },
      below: { type: Boolean, reflect: true },
      end: { type: Boolean, reflect: true },
      inside: { type: Boolean, reflect: true },
      // a value too small to put the name over (an icon in a clipped strip)
      small: { type: Boolean, reflect: true },
      // the drawn text value is empty: it keeps a spot to point at
      empty: { type: Boolean, reflect: true },
      _status: { type: String, attribute: false },
      _error: { type: Boolean, attribute: false },
      _saving: { type: Boolean, attribute: false },
    };
  }

  constructor() {
    super();
    this.address = "";
    this.value = "";
    this.alt = "";
    this._draft = "";
    this._altDraft = "";
    this._altOriginal = "";
    this.available = false;
    this.open = false;
    this.below = false;
    this.end = false;
    this.inside = false;
    this.small = false;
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
      remove: "Remove",
      altHint: "Describe the banner, or leave empty if it is decorative",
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
    // the element that draws the value changes its text; follow it
    this.__observer = new MutationObserver(() => this._checkEmpty());
    this.__observer.observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    this._checkEmpty();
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

  _checkEmpty() {
    const drawn = this._drawn;
    this.empty =
      this._kind === "text" &&
      (!drawn || drawn.textContent.replace(/\s+/g, "") === "");
  }

  disconnectedCallback() {
    if (this.__observer) {
      this.__observer.disconnect();
    }
    this.removeEventListener("pointerenter", this._place);
    this.removeEventListener("focusin", this._place);
    this.__disposer.forEach((d) => d());
    this.__disposer = [];
    super.disconnectedCallback();
  }

  willUpdate(changed) {
    if (changed.has("address")) {
      this._updateAvailable();
      this._checkEmpty();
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
    this.small = this.inside && box.width < 120;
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

  get _kind() {
    const field = this._field;
    return field ? field.kind : "text";
  }

  _start(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const kind = this._kind;
    const drawn = this._drawn;
    if (kind === "text") {
      this._original = drawn
        ? drawn.textContent.replace(/\s+/g, " ").trim()
        : "";
      // the field keeps the drawn value's type
      if (drawn) {
        const cs = globalThis.getComputedStyle(drawn);
        this._typeStyle = TYPE_PROPS.map(
          (p) => `${p}:${cs.getPropertyValue(p)}`,
        ).join(";");
      }
      this._status = this.t.editingHint;
    } else {
      // icon and image: the drawn value stays; the pick happens in the panel
      this._original = this.value || "";
      this._altOriginal = this.alt || "";
      this._altDraft = this._altOriginal;
      this._status = "";
    }
    this._draft = this._original;
    this._placeNow();
    this._error = false;
    this._saving = false;
    const ready =
      kind === "icon"
        ? import("@haxtheweb/simple-icon-picker/lib/simple-icon-select.js")
        : kind === "image"
          ? Promise.all([
              import("@haxtheweb/hax-body/lib/hax-upload-field.js"),
              import("@haxtheweb/simple-fields/lib/simple-fields-field.js"),
            ])
          : Promise.resolve();
    if (store && typeof store.playSound === "function") {
      store.playSound("click");
    }
    ready
      .then(() => {
        this.open = true;
        return this.updateComplete;
      })
      .then(() => {
        if (kind !== "text") {
          const first = this.shadowRoot.querySelector("[data-first]");
          if (first) {
            first.focus();
          }
          return;
        }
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

  /** tell the element drawing the value what is picked (null: the saved value) */
  _emitDraft(value) {
    this.dispatchEvent(
      new CustomEvent("haxcms-in-place-draft", {
        bubbles: true,
        composed: true,
        detail: { address: this.address, value: value },
      }),
    );
  }

  _close(refocus = true) {
    const wasPicking = this.open && this._kind !== "text";
    this.open = false;
    this._saving = false;
    this._error = false;
    this._status = "";
    if (wasPicking) {
      this._emitDraft(null);
    }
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
    } else if (
      e.key === "Enter" &&
      !e.isComposing &&
      this._kind === "text" &&
      e.composedPath()[0] === this._input
    ) {
      e.preventDefault();
      this._save();
    }
  }

  _draftChanged(e) {
    const value =
      e && e.detail && typeof e.detail.value === "string"
        ? e.detail.value.trim()
        : "";
    // value-changed also fires for the value the picker was drawn with
    if (value === this._draft) {
      return;
    }
    this._draft = value;
    this._emitDraft(value);
    this.requestUpdate();
  }

  _altChanged(e) {
    this._altDraft =
      e && e.detail && typeof e.detail.value === "string" ? e.detail.value : "";
    this.requestUpdate();
  }

  _send(address, value) {
    return new Promise((resolve) => {
      if (!inPlaceSave(address, value, resolve)) {
        resolve(false);
      }
    });
  }

  async _save(remove = false) {
    if (this._saving) {
      return;
    }
    const field = this._field;
    if (!field) {
      this._close();
      return;
    }
    const kind = field.kind;
    let value;
    if (kind === "text") {
      const input = this._input;
      value = input ? input.textContent.replace(/\s+/g, " ").trim() : "";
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
    } else {
      value = remove === true ? "" : this._draft || "";
    }
    const changed = value !== this._original;
    const altChanged =
      kind === "image" &&
      remove !== true &&
      value !== "" &&
      (this._altDraft || "").trim() !== this._altOriginal;
    if (!changed && !altChanged) {
      this._close();
      return;
    }
    this._saving = true;
    this._error = false;
    this._status = this.t.saving;
    let ok = true;
    if (changed) {
      ok = await this._send(this.address, value);
    }
    // the banner's alt text is its own single-field save, after the image
    if (ok && altChanged) {
      ok = await this._send("site:imageAlt", (this._altDraft || "").trim());
    }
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
  }

  _renderActions(removable) {
    return html`<button
        type="button"
        class="act"
        ?disabled="${this._saving}"
        @click="${() => this._save()}"
      >
        <simple-icon-lite icon="icons:check"></simple-icon-lite
        ><span>${this.t.save}</span></button
      >${
        removable
          ? html`<button
              type="button"
              class="act"
              ?disabled="${this._saving}"
              @click="${() => this._save(true)}"
            >
              <simple-icon-lite icon="icons:delete"></simple-icon-lite
              ><span>${this.t.remove}</span>
            </button>`
          : ``
      }<button type="button" class="act" @click="${() => this._close()}">
        <simple-icon-lite icon="icons:close"></simple-icon-lite
        ><span>${this.t.cancel}</span>
      </button>`;
  }

  _renderOpen(label) {
    const kind = this._kind;
    const status = html`<span
      class="status ${this._error ? "error" : ""}"
      role="status"
      >${this._status}</span
    >`;
    if (kind === "icon") {
      return html`<span
        class="panel wide"
        part="panel"
        role="group"
        aria-label="${label}"
        @keydown="${this._keydown}"
      >
        <simple-icon-select
          data-first
          label="${label}"
          allow-null
          .value="${this._draft || ""}"
          @value-changed="${this._draftChanged}"
        ></simple-icon-select>
        <span class="row">${status}${this._renderActions(false)}</span>
      </span>`;
    }
    if (kind === "image") {
      return html`<span
        class="panel wide"
        part="panel"
        role="group"
        aria-label="${label}"
        @keydown="${this._keydown}"
      >
        <hax-upload-field
          data-first
          compact
          no-camera
          no-voice-record
          no-screen-record
          label="${label}"
          .value="${this._draft || ""}"
          @value-changed="${this._draftChanged}"
        ></hax-upload-field>
        <simple-fields-field
          class="hax-ui-simple-field"
          type="textfield"
          label="${this.t.bannerAlt}"
          description="${this.t.altHint}"
          .value="${this._altDraft || ""}"
          @value-changed="${this._altChanged}"
        ></simple-fields-field>
        <span class="row"
          >${status}${this._renderActions(!!this._original)}</span
        >
      </span>`;
    }
    return html`<span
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
      ><span class="panel" part="panel"
        >${status}${this._renderActions(false)}</span
      >`;
  }

  render() {
    if (!this.available) {
      return html`<slot></slot>`;
    }
    const label = this._label;
    // text is typed in place of the drawn value; a picked icon or banner
    // stays drawn (the theme previews the pick) with the panel beside it
    const hideValue = this.open && this._kind === "text";
    return html`<span class="value" ?hidden="${hideValue}"
        ><slot></slot>${
          this.empty && !this.open
            ? html`<span class="ghost" aria-hidden="true">${label}</span>`
            : ``
        }</span
      >${
        this.open
          ? this._renderOpen(label)
          : html`<button
              type="button"
              class="chip"
              part="control"
              aria-label="${this.t.editField.replace("{field}", () =>
                label.toLowerCase(),
              )}"
              @click="${this._start}"
            >
              <simple-icon-lite
                icon="${
                  this._kind === "icon"
                    ? "image:style"
                    : this._kind === "image"
                      ? "image:image"
                      : "editor:mode-edit"
                }"
              ></simple-icon-lite
              ><span class="chip-label">${label}</span>
            </button>`
      }`;
  }

  static get styles() {
    return [
      ...HaxUiAdminTokens,
      ...[].concat(HaxUiAdminSimpleFields),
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
        /* an empty value keeps a spot to point at; its name shows faintly
           only while it is pointed at or has focus */
        :host([available][empty]) {
          min-width: 12ch;
          min-height: 1.2em;
        }
        .ghost {
          opacity: 0;
          font-style: italic;
        }
        :host(:hover) .ghost,
        :host(:focus-within) .ghost {
          opacity: 0.6;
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
        /* inside a small value the name would cover it (and what it links
           to): a pencil in its corner, the name read out instead */
        :host([inside][small]) .chip {
          inset-block-start: 0;
          inset-inline-start: auto;
          inset-inline-end: 0;
          min-width: 24px;
          justify-content: center;
          padding: 2px;
        }
        :host([inside][small]) .chip-label {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        :host(:hover) .chip,
        .chip:focus {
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
        .panel.wide {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: var(--hax-ui-gap-md, 8px);
          width: min(360px, calc(100vw - 16px));
          padding: var(--hax-ui-gap-md, 8px);
          font-weight: 400;
          white-space: normal;
        }
        .panel .row {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-end;
          gap: var(--hax-ui-gap, 4px);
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
