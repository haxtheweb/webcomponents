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

// simple-fields input for each field kind's input
const FIELD_INPUT_TYPES = {
  select: "select",
  email: "email",
  url: "url",
  tags: "textfield",
};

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
 * - at rest nothing is added to the page, except that an empty value says
 *   what it takes ("Add site description")
 * - pointing at the value (or tabbing to it) outlines it and shows one
 *   control on its top end corner: the page actions pencil, named beside
 *   it ("Site title"); on a touch screen the pencil stays shown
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
 * A text value drawn inside a picture (role="img": a title in an animated
 * screen) wraps the picture with the `panel` attribute and passes the text
 * as .value: the pencil opens a text field in a panel.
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
      covered: { type: Boolean, reflect: true },
      /**
       * draw the outline inside the value, for one that fills its width (a
       * full-bleed banner), where an outline around it would be off screen
       */
      inset: { type: Boolean, reflect: true },
      /**
       * a text value drawn inside a picture (a title in an animated
       * screen): it is typed into a field in a panel, as the license and
       * email are, rather than over the picture; pass the saved text as
       * .value
       */
      panel: { type: Boolean, reflect: true },
      open: { type: Boolean, reflect: true },
      // an image file is being dragged over an image value
      dropping: { type: Boolean, reflect: true },
      below: { type: Boolean, reflect: true },
      // the drawn text value is empty: it keeps a spot to point at
      empty: { type: Boolean, reflect: true },
      // a text value that reaches the screen's end edge: no room for the
      // pencil past its end, so it sits inside the value's top end corner
      atEdge: { type: Boolean, reflect: true, attribute: "at-edge" },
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
    this.panel = false;
    this.below = false;
    this._status = "";
    this._error = false;
    this._saving = false;
    this._original = "";
    this._typeStyle = "";
    this._loggedIn = false;
    this._editMode = false;
    this._lockedPages = new Map();
    this._outlineAllowed = true;
    this.t = {
      ...IN_PLACE_FIELD_LABELS,
      editField: "Edit {field}",
      editingHint: "Enter saves, Escape cancels",
      addField: "Add {field}",
      saving: "Saving",
      required: "Enter a {field}.",
      notSaved: "Not saved. Enter tries again.",
      save: "Save",
      cancel: "Cancel",
      remove: "Remove",
      altHint: "Describe the banner, or leave empty if it is decorative",
      tagsHint: "Separate tags with commas",
    };
    this._fieldOptions = {};
    // a value drawn over another (a title over its page's image): over the
    // inner value, or with focus in it, the inner one is the one offered
    this.covered = false;
    const cover = (e) => {
      const path = e.composedPath ? e.composedPath() : [];
      this.covered = path.some(
        (n) =>
          n !== this &&
          n.tagName === "HAXCMS-IN-PLACE" &&
          n.available &&
          this.contains(n),
      );
    };
    this.addEventListener("pointerover", cover);
    this.addEventListener("focusin", cover);
    this.addEventListener("pointerleave", () => {
      if (!this.matches(":focus-within")) {
        this.covered = false;
      }
    });
    this.addEventListener("focusout", (e) => {
      if (!e.relatedTarget || !this.contains(e.relatedTarget)) {
        this.covered = false;
      }
    });
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/haxcms-in-place.en.json", import.meta.url)
          .href + "/../",
    });
    this.__disposer = [];
    this._placePanel = this._placePanel.bind(this);
    this.dropping = false;
    // an image or icon value also opens on a double click, and an image
    // value takes an image file dropped on it
    this.addEventListener("dblclick", (e) => this._onDblClick(e));
    this.addEventListener("dragover", (e) => this._onDragOver(e));
    this.addEventListener("dragleave", (e) => this._onDragLeave(e));
    this.addEventListener("drop", (e) => this._onDrop(e));
  }

  _onDblClick(e) {
    // an image or icon; a text or field value may be text a person selects
    // or a link they follow
    if (
      !this.available ||
      this.open ||
      (this._kind !== "image" && this._kind !== "icon")
    ) {
      return;
    }
    this._start(e);
  }

  // an image file dragged over an image value someone can change
  _takesDrop(e) {
    const types = e && e.dataTransfer ? e.dataTransfer.types : null;
    return (
      this.available &&
      this._kind === "image" &&
      !this._saving &&
      !!types &&
      Array.prototype.indexOf.call(types, "Files") !== -1
    );
  }

  _onDragOver(e) {
    if (!this._takesDrop(e)) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
    this.dropping = true;
  }

  _onDragLeave(e) {
    if (!e.relatedTarget || !this.contains(e.relatedTarget)) {
      this.dropping = false;
    }
  }

  /**
   * A dropped image goes straight up and is saved: the panel opens to show
   * the upload, and the save and its toast follow once the file is there
   */
  async _onDrop(e) {
    if (!this._takesDrop(e)) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    this.dropping = false;
    const file = Array.prototype.find.call(
      e.dataTransfer.files || [],
      (f) => f && /^image\//.test(f.type),
    );
    if (!file) {
      return;
    }
    if (!this.open) {
      await this._start();
    }
    await this.updateComplete;
    const field = this.shadowRoot.querySelector("hax-upload-field");
    if (!field) {
      return;
    }
    await field.updateComplete;
    const fields = field.shadowRoot.querySelector("#fileupload");
    if (fields && fields.updateComplete) {
      await fields.updateComplete;
    }
    const uploader =
      fields && fields.shadowRoot
        ? fields.shadowRoot.querySelector("simple-file-upload")
        : null;
    if (!uploader || typeof uploader.addFile !== "function") {
      return;
    }
    this._saveOnUpload = true;
    uploader.addFile(file);
    uploader.uploadFiles();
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
    this.__disposer.push(
      autorun(() => {
        this._loggedIn = !!toJS(store.isLoggedIn) && !toJS(store.previewMode);
        // one thing is editable at a time: the page, or a region open in
        // place (haxtheweb/issues#3408)
        this._editMode = !!toJS(store.editMode) || !!toJS(store.regionEditing);
        // each page and whether it is locked, only for someone who can edit:
        // copying the whole outline here blocks a large site for every
        // visitor (haxtheweb/issues#3550)
        this._lockedPages = new Map();
        if (this._loggedIn && store.manifest && store.manifest.items) {
          store.manifest.items.forEach((item) => {
            if (item && !this._lockedPages.has(item.id)) {
              this._lockedPages.set(
                item.id,
                !!(item.metadata && item.metadata.locked),
              );
            }
          });
        }
        const allows = (capability) =>
          typeof store.platformAllows !== "function" ||
          store.platformAllows(capability);
        this._outlineAllowed = allows("outlineDesigner");
        // a field that belongs to a settings form the platform turned off
        const field = this._field;
        this._capabilityAllowed =
          !field || !field.capability || allows(field.capability);
        this._updateAvailable();
      }),
    );
  }

  _checkEmpty() {
    const drawn = this._drawn;
    const noText = !drawn || drawn.textContent.replace(/\s+/g, "") === "";
    const kind = this._kind;
    // a field (tags, email...) with nothing saved and nothing drawn keeps a
    // spot too, so its first value can be added where it goes
    const noValue =
      this.value === undefined ||
      this.value === null ||
      this.value === "" ||
      (Array.isArray(this.value) && this.value.length === 0);
    this.empty =
      kind === "text" ? noText : kind === "field" && noText && noValue;
  }

  /**
   * A text value's pencil sits just past the value's end. A value that
   * runs to the screen's edge (a full width banner or title) put it off
   * screen, where it also made the whole page scroll sideways on a phone
   * (WCAG 1.4.10, 2.4.11). There it moves inside the value's top end
   * corner, where a picture's pencil already sits.
   */
  _checkEdge() {
    if (!this.available || this.inset || !this.isConnected) {
      if (this.atEdge) {
        this.atEdge = false;
      }
      return;
    }
    const r = this.getBoundingClientRect();
    if (!r.width && !r.height) {
      return;
    }
    // the 6px gap and the 32px pencil
    const room = 38;
    const rtl = globalThis.getComputedStyle(this).direction === "rtl";
    const width = globalThis.document.documentElement.clientWidth;
    const atEdge = rtl ? r.left - room < 0 : r.right + room > width;
    if (atEdge !== this.atEdge) {
      this.atEdge = atEdge;
    }
  }

  _watchEdge(on) {
    if (on && !this.__edgeSize) {
      this.__checkEdge = this.__checkEdge || (() => this._checkEdge());
      if (globalThis.ResizeObserver) {
        this.__edgeSize = new globalThis.ResizeObserver(this.__checkEdge);
        this.__edgeSize.observe(this);
      }
      globalThis.addEventListener("resize", this.__checkEdge);
      this._checkEdge();
    } else if (!on && (this.__edgeSize || this.__checkEdge)) {
      if (this.__edgeSize) {
        this.__edgeSize.disconnect();
        this.__edgeSize = null;
      }
      globalThis.removeEventListener("resize", this.__checkEdge);
      this.atEdge = false;
    }
  }

  disconnectedCallback() {
    if (this.__observer) {
      this.__observer.disconnect();
    }
    this._watchEdge(false);
    this._stopPlacing();
    this.__disposer.forEach((d) => d());
    this.__disposer = [];
    super.disconnectedCallback();
  }

  willUpdate(changed) {
    if (changed.has("address")) {
      this._updateAvailable();
      this._checkEmpty();
    } else if (changed.has("value")) {
      this._checkEmpty();
    }
  }

  /**
   * Once a panel is drawn it goes to the top layer (the Popover API), so no
   * theme can clip it or stack over it (a drawer, a scrolling strip): it is
   * placed at the value's end, above it or under it, and kept on screen.
   * Without the Popover API it stays beside the value and is nudged on
   * screen instead.
   */
  async _fitPanel() {
    await this.updateComplete;
    const panel = this.shadowRoot.querySelector(".panel");
    if (!panel) {
      return;
    }
    if (typeof panel.showPopover === "function") {
      if (!panel.matches(":popover-open")) {
        panel.showPopover();
        globalThis.addEventListener("scroll", this._placePanel, true);
        globalThis.addEventListener("resize", this._placePanel);
      }
      this._placePanel();
      // its fields draw after it opens (a tags or select field): place it
      // again as it takes its size, so it never sits where the top layer
      // starts it, in the corner of the screen
      if (globalThis.ResizeObserver) {
        if (this.__panelSize) {
          this.__panelSize.disconnect();
        }
        this.__panelSize = new globalThis.ResizeObserver(() =>
          this._placePanel(),
        );
        this.__panelSize.observe(panel);
      }
      requestAnimationFrame(() => this._placePanel());
      return;
    }
    panel.style.transform = "";
    let r = panel.getBoundingClientRect();
    if (!this.below && r.top < 8) {
      this.below = true;
      await this.updateComplete;
      r = panel.getBoundingClientRect();
    }
    const width = globalThis.document.documentElement.clientWidth;
    let shift = 0;
    if (r.right > width - 8) {
      shift = width - 8 - r.right;
    }
    if (r.left + shift < 8) {
      shift = 8 - r.left;
    }
    if (shift) {
      panel.style.transform = `translateX(${Math.round(shift)}px)`;
    }
    if (r.bottom > globalThis.innerHeight - 8 || r.top < 0) {
      panel.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  /** place the open panel (in the top layer) against the value */
  _placePanel() {
    const panel = this.shadowRoot && this.shadowRoot.querySelector(".panel");
    if (!panel || !panel.matches(":popover-open")) {
      return;
    }
    const input = this._kind === "text" ? this._input : null;
    const box = (input || this).getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const width = globalThis.document.documentElement.clientWidth;
    const height = globalThis.innerHeight;
    const rtl = globalThis.getComputedStyle(this).direction === "rtl";
    // page tags sit under the page title, beside the menu: their editor
    // opens under them and runs toward the content, so it covers neither
    // (haxtheweb/issues#3542 D5). Other fields open above, at their end.
    const under = this.below || !!(this._field && this._field.input === "tags");
    let left = under
      ? rtl
        ? box.right - p.width
        : box.left
      : rtl
        ? box.left
        : box.right - p.width;
    left = Math.max(8, Math.min(left, width - 8 - p.width));
    const gap = 8;
    let top = under ? box.bottom + gap : box.top - p.height - gap;
    if (under && top + p.height > height - 8 && box.top - p.height - gap >= 8) {
      top = box.top - p.height - gap;
    } else if (!under && top < 8) {
      top = box.bottom + gap;
    }
    if (top + p.height > height - 8) {
      if (!this.__scrolledFor) {
        // no room either way (a picker low on a phone): bring the value
        // up once, then place again from the scroll
        this.__scrolledFor = true;
        this.scrollIntoView({ block: "start" });
        return;
      }
      top = Math.max(8, height - 8 - p.height);
    }
    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
  }

  get _field() {
    return inPlaceField(this.address);
  }

  /**
   * a field kind's input, and its choices when it has a list (the license
   * list comes from license-element, the list every backend checks against)
   */
  _loadFieldOptions() {
    const field = this._field;
    const loads = [
      import("@haxtheweb/simple-fields/lib/simple-fields-field.js"),
    ];
    if (field && field.options === "licenses") {
      loads.push(
        import("@haxtheweb/license-element/license-element.js").then((m) => {
          this._fieldOptions = new m.licenseList("select");
        }),
      );
    } else {
      this._fieldOptions = {};
    }
    return Promise.all(loads);
  }

  _updateAvailable() {
    const field = this._field;
    let ok =
      !!field &&
      this._loggedIn &&
      !this._editMode &&
      this._capabilityAllowed !== false;
    if (ok && field.scope === "page") {
      // a page that isn't in the outline can't be edited either
      ok = this._outlineAllowed && this._lockedPages.get(field.id) === false;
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

  get _touch() {
    return (
      typeof globalThis.matchMedia === "function" &&
      globalThis.matchMedia("(pointer: coarse)").matches
    );
  }

  get _input() {
    return this.shadowRoot ? this.shadowRoot.querySelector(".edit") : null;
  }

  get _kind() {
    const field = this._field;
    if (field && field.kind === "text" && this.panel) {
      return "field";
    }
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
      // a touch screen has no Escape key to name
      this._status = this._touch ? "" : this.t.editingHint;
    } else {
      // icon, image and field: the drawn value stays; the change happens in
      // the panel
      // a list (page tags) is edited as its comma separated text
      this._original = Array.isArray(this.value)
        ? this.value.join(",")
        : this.value || "";
      this._altOriginal = this.alt || "";
      this._altDraft = this._altOriginal;
      this._status = "";
    }
    this._draft = this._original;
    this.below = false;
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
          : kind === "field"
            ? this._loadFieldOptions()
            : Promise.resolve();
    if (store && typeof store.playSound === "function") {
      store.playSound("click");
    }
    return ready
      .then(() => {
        this.open = true;
        return this.updateComplete;
      })
      .then(() => {
        this._fitPanel();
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

  _stopPlacing() {
    if (this.__panelSize) {
      this.__panelSize.disconnect();
      this.__panelSize = null;
    }
    globalThis.removeEventListener("scroll", this._placePanel, true);
    globalThis.removeEventListener("resize", this._placePanel);
    this.__scrolledFor = false;
  }

  _close(refocus = true) {
    this._saveOnUpload = false;
    this._stopPlacing();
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
    } else if (
      e.key === "Enter" &&
      !e.isComposing &&
      this._kind === "field" &&
      e.composedPath()[0] &&
      e.composedPath()[0].tagName === "INPUT"
    ) {
      // a typed field (email, address, tags) saves on Enter; a select
      // keeps Enter for choosing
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
    // a dropped file saves as soon as it is uploaded
    if (this._saveOnUpload && value) {
      this._saveOnUpload = false;
      this._save();
    }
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
    // never sends once the control is gone (edit mode started, logged out)
    if (!this.available) {
      this._close(false);
      return;
    }
    const field = this._field;
    if (!field) {
      this._close();
      return;
    }
    const kind = this._kind;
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
      value = remove === true ? "" : (this._draft || "").trim();
      // a required choice (the license) is never sent empty
      if (field.required && value === "") {
        this._error = true;
        this._status = this.t.required.replace("{field}", () =>
          this._label.toLowerCase(),
        );
        return;
      }
    }
    const changed = value !== this._original;
    const altChanged =
      kind === "image" &&
      !!field.altField &&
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
      ok = await this._send(
        `site:${field.altField}`,
        (this._altDraft || "").trim(),
      );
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
      class="status ${this._error ? "error" : ""} ${this._status ? "" : "none"}"
      role="status"
      >${this._status}</span
    >`;
    if (kind === "icon") {
      return html`<span
        class="panel wide"
        part="panel"
        popover="manual"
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
    if (kind === "field") {
      const input = this._field ? this._field.input : "";
      return html`<span
        class="panel wide"
        part="panel"
        popover="manual"
        role="group"
        aria-label="${label}"
        @keydown="${this._keydown}"
      >
        <simple-fields-field
          data-first
          class="hax-ui-simple-field"
          type="${FIELD_INPUT_TYPES[input] || "textfield"}"
          label="${label}"
          description="${input === "tags" ? this.t.tagsHint : ""}"
          .options="${this._fieldOptions || {}}"
          ?required="${this._field && this._field.required}"
          .value="${this._draft || ""}"
          @value-changed="${this._draftChanged}"
        ></simple-fields-field>
        <span class="row"
          >${status}${this._renderActions(
            !!this._original && !(this._field && this._field.required),
          )}</span
        >
      </span>`;
    }
    if (kind === "image") {
      return html`<span
        class="panel wide"
        part="panel"
        popover="manual"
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
        ${
          this._field && this._field.altField
            ? html`<simple-fields-field
                class="hax-ui-simple-field"
                type="textfield"
                label="${this.t.bannerAlt}"
                description="${this.t.altHint}"
                .value="${this._altDraft || ""}"
                @value-changed="${this._altChanged}"
              ></simple-fields-field>`
            : ""
        }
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
      ><span class="panel" part="panel" popover="manual"
        >${status}${this._renderActions(false)}</span
      >`;
  }

  updated(changed) {
    if (this.open && (changed.has("_status") || changed.has("_error"))) {
      this._fitPanel();
    }
    if (changed.has("available") || changed.has("inset")) {
      this._watchEdge(this.available && !this.inset);
    }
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
            ? html`<span
                class="ghost"
                aria-hidden="true"
                @click="${this._start}"
                >${this.t.addField.replace("{field}", () =>
                  label.toLowerCase(),
                )}</span
              >`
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
              <simple-icon-lite icon="icons:create"></simple-icon-lite
              ><span class="tip" aria-hidden="true">${label}</span>
            </button>`
      }`;
  }

  /**
   * First paint of a server render (haxtheweb/issues#3431): the wrapper is
   * not there at all until someone who may edit is signed in, so a drawn page
   * carries none of the editing styles, once per value it wraps.
   */
  static get ssrStyles() {
    return [
      css`
        :host {
          display: contents;
        }
      `,
    ];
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
        /* an empty value keeps a spot to point at and says what it takes,
           so there is something to find before anything is set */
        :host([available][empty]) {
          min-width: 12ch;
          min-height: 1.2em;
          outline: 1px dashed currentColor;
          outline-offset: 4px;
        }
        .ghost {
          font-style: italic;
        }
        /* pointing at the value, or tabbing to its control: an outline
           says which value the control changes */
        :host([available]:hover:not([open]):not([covered])),
        :host([available]:focus-within:not([open]):not([covered])) {
          outline: 2px dashed var(--hax-ui-primary, currentColor);
          outline-offset: 4px;
        }
        /* an image file held over an image value: let go to use it */
        :host([dropping]) {
          outline: 3px solid var(--hax-ui-primary, currentColor);
          outline-offset: 4px;
        }
        /* the one control: a rounded square pencil, the editor's top bar
           primary button, inside the value's top end corner. Inside, so
           the pointer stays on the value on its way to it; it takes no
           space and shows while the value is pointed at or the control
           has focus; its name shows beside it */
        .chip {
          position: absolute;
          inset-block-start: 4px;
          inset-inline-end: 4px;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-sizing: border-box;
          width: 32px;
          height: 32px;
          margin: 0;
          padding: 0;
          cursor: pointer;
          color: var(--hax-ui-on-primary);
          background-color: var(--hax-ui-primary);
          border: 1px solid var(--hax-ui-on-primary);
          border-radius: var(--hax-ui-radius-lg, 8px);
          box-shadow: var(
            --ddd-boxShadow-sm,
            rgba(0, 3, 33, 0.063) 0px 4px 8px 0px
          );
          --simple-icon-height: 18px;
          --simple-icon-width: 18px;
          opacity: 0;
          pointer-events: none;
        }
        .chip:hover {
          background-color: var(--hax-ui-primary-hover);
        }
        :host(:hover) .chip,
        .chip:focus {
          opacity: 1;
          pointer-events: auto;
        }
        :host([inset][available]:hover:not([open]):not([covered])),
        :host([inset][available]:focus-within:not([open]):not([covered])) {
          outline-offset: -6px;
        }
        /* a value drawn as text (a title, a tag): the pencil sits just past
           its end, touching it, so it never covers the words it changes;
           a picture's pencil (inset) stays inside its corner */
        :host(:not([inset])) .chip {
          inset-block-start: 50%;
          inset-inline-end: auto;
          inset-inline-start: 100%;
          translate: 0 -50%;
          margin-inline-start: 6px;
        }
        /* no room past the end (the value runs to the screen's edge):
           inside the top end corner, as a picture's pencil sits */
        :host([at-edge]:not([inset])) .chip {
          inset-block-start: 4px;
          inset-inline-start: auto;
          inset-inline-end: 4px;
          translate: none;
          margin-inline-start: 0;
        }
        /* the gap to the pencil stays part of the value while pointing */
        :host(:not([inset])) .chip::before {
          content: "";
          position: absolute;
          inset-block: 0;
          inset-inline-end: 100%;
          width: 8px;
        }
        .ghost {
          cursor: pointer;
        }
        /* over a value drawn on top of this one (a title over its image),
           that value's pencil is the one offered */
        :host([covered]:hover) .chip:not(:focus) {
          opacity: 0;
          pointer-events: none;
        }
        .chip:focus-visible {
          outline: var(--hax-ui-focus-width, 2px) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        /* the control's name, drawn like a tooltip under the pencil; the
           button's own label is what is read out */
        .tip,
        .panel {
          color-scheme: dark;
          position: absolute;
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
        .tip {
          inset-block-start: calc(100% + 4px);
          inset-inline-end: 0;
          padding: 2px var(--hax-ui-gap-md, 8px);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line-strong);
          pointer-events: none;
          opacity: 0;
        }
        .chip:hover .tip,
        .chip:focus-visible .tip {
          opacity: 1;
        }
        /* a touch screen has no pointer to hover with: the pencil stays on
           the value's corner, and its name is read out */
        @media (pointer: coarse) {
          .chip {
            opacity: 1;
            pointer-events: auto;
          }
          .tip {
            display: none;
          }
        }
        /* the panel lines up with the value's end, where the pencil was;
           above the value, or under it when there is no room above */
        .panel {
          inset-block-end: calc(100% + 6px);
          inset-inline-end: 0;
          flex-wrap: wrap;
          white-space: normal;
          width: max-content;
          max-width: min(360px, calc(100vw - 16px));
        }
        :host([below]) .panel {
          inset-block-end: auto;
          inset-block-start: calc(100% + 6px);
        }
        /* in the top layer the panel is placed from script, against the
           value; a picker's own list may run past the panel */
        .panel:popover-open {
          position: fixed;
          inset: auto;
          margin: 0;
          overflow: visible;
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
        /* a focused field's label keeps the panel's text color, which is
           already checked against the panel surface; the admin field style
           would give it the accent, drawn for the panel's dark scheme */
        .panel simple-fields-field.hax-ui-simple-field {
          --simple-fields-accent-color: var(--hax-ui-text);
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
        .status.none {
          padding: 0;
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
