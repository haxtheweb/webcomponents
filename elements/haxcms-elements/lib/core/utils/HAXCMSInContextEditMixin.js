/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html, nothing } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { toJS } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon-picker/lib/simple-icon-select.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminControls,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";

/**
 * In-context editing for the values a theme shows that are not page
 * content: the site's title, description, icon and banner image (with its
 * alt text), and the title, description and icon of each page a listing
 * shows (journey-theme's home timeline). Live-editing in place, one value
 * per save:
 *
 * - a compact action-colored control per value ("Title", "Description",
 *   "Icon", "Banner", "Alt", "Page"), like the top bar's Edit
 * - text is edited where it is drawn (contenteditable inside the theme's
 *   own heading or paragraph), so it looks the way it will once saved;
 *   text the page does not show (the banner's alt text) is edited in the
 *   control bar
 * - the banner is picked with the HAX upload field (upload, web address
 *   or the site's files); the theme draws the picked image while it is
 *   open (inContextEditDraft), and Save, Remove or Cancel settle it
 * - one field, one save, through the single-field operations Merlin uses:
 *   haxcms-save-site-details (@site/updateSiteDetails) for the site and
 *   haxcms-save-node-details (@site/updateItem) for a page; the editor
 *   patches the store in place and confirms with a toast
 *
 * Invariants:
 * - nothing renders for visitors, in Preview (is-logged-in is off) or in
 *   edit mode; the controls are never part of the published page
 * - a locked page offers no control (a lock guards title and metadata)
 * - one value is open at a time; Escape or Cancel restores the drawn
 *   value and returns focus to the control that opened it
 * - a site title or page title is never saved blank
 * - an alt text can be saved empty (a decorative banner)
 *
 * Themes wrap each editable value with renderInContextEdit() and put one
 * renderInContextEditBar() after the values it edits.
 */
const ICE_T = {
  iceTitle: "Title",
  iceDescription: "Description",
  iceIcon: "Icon",
  iceImage: "Banner",
  iceImageAlt: "Alt",
  icePage: "Page",
  iceRemove: "Remove",
  iceBannerImage: "Banner image",
  iceAltText:
    "Alt text: describe the banner, or leave empty if it is decorative",
  iceEditSite: "Edit site",
  iceEditField: "Edit {field}: {name}",
  iceSave: "Save",
  iceCancel: "Cancel",
  iceTitleRequired: "Enter a title.",
  iceEditing: "Editing {field}. Enter saves, Escape cancels.",
};

export const HAXCMSInContextEditMixin = function (SuperClass) {
  return class extends SuperClass {
    static get properties() {
      return {
        ...super.properties,
        _iceOpen: { type: String, attribute: false },
        _iceError: { type: String, attribute: false },
        _iceDraft: { type: String, attribute: false },
      };
    }

    constructor() {
      super();
      this._iceOpen = null;
      this._iceError = "";
      this._iceOriginal = "";
      this._iceDraft = null;
    }

    /**
     * What the theme should draw for a value right now: while that value's
     * control is open, the value being picked (the banner someone just
     * uploaded shows in place before it is saved), otherwise the saved one.
     */
    inContextEditDraft(target, saved) {
      return this._iceOpen === target && this._iceDraft !== null
        ? this._iceDraft
        : saved;
    }

    _iceT(key) {
      return this.t && this.t[key] ? this.t[key] : ICE_T[key];
    }

    _iceWord(field) {
      return this._iceT(
        "ice" + field.charAt(0).toUpperCase() + field.substring(1),
      );
    }

    /** the controls show for a logged-in person who is not editing */
    get inContextEditAvailable() {
      return !!this.isLoggedIn && !this.editMode;
    }

    _iceAllowed(item) {
      if (!this.inContextEditAvailable) {
        return false;
      }
      if (!item) {
        return true;
      }
      if (!item.id || (item.metadata && item.metadata.locked)) {
        return false;
      }
      if (
        store &&
        typeof store.platformAllows === "function" &&
        !store.platformAllows("outlineDesigner")
      ) {
        return false;
      }
      return true;
    }

    /**
     * Draws a value through the theme's own markup; while it is open the
     * value becomes editable in place.
     * @param {Object} o
     * @param {String} o.target  "site:title" | "site:description" |
     *                           "page:title:<id>" | "page:description:<id>"
     * @param {String} o.value   the value shown now
     * @param {Object} [o.item]  the page, for page targets
     * @param {Function} o.render (inner) => the theme's template for it
     */
    renderInContextEdit({ target, value, item = null, render }) {
      if (this._iceOpen !== target || !this._iceAllowed(item)) {
        return render(value);
      }
      const field = target.split(":")[1];
      const word = this._iceWord(field);
      return render(
        html`<span
          class="ice-editable"
          contenteditable="plaintext-only"
          role="textbox"
          aria-multiline="false"
          aria-label="${word}"
          aria-describedby="ice-hint"
          data-ice-editable="${target}"
          .textContent="${value || ""}"
          @keydown="${(e) => this._iceKeydown(e, target)}"
          @input="${() => {
            this._iceError = "";
          }}"
        ></span>`,
      );
    }

    /**
     * The controls for a group of values (the site, or one page).
     * @param {Object} o
     * @param {Object} [o.item]  the page; omit for the site
     * @param {Array} o.fields   [{ field: "title"|"description"|"icon",
     *                             value }] plus "page" for an edit-page
     *                             control
     */
    renderInContextEditBar({ item = null, fields = [] }) {
      if (!this._iceAllowed(item)) {
        return nothing;
      }
      const scope = item ? `page:${item.id}` : "site";
      const name = item ? item.title : this._iceT("iceEditSite");
      const targetOf = (field) =>
        item ? `page:${field}:${item.id}` : `site:${field}`;
      const open = fields.find(
        (f) => f.field !== "page" && this._iceOpen === targetOf(f.field),
      );
      if (open && open.field === "image") {
        const target = targetOf("image");
        const draft = this._iceDraft !== null ? this._iceDraft : open.value;
        const changed = !!draft && draft !== this._iceOriginal;
        return html`<div
          class="ice-bar ice-open ice-wide"
          role="group"
          aria-label="${name}"
          data-ice-bar="${scope}"
          @keydown="${(e) => this._iceKeydown(e, target)}"
        >
          <hax-upload-field
            class="ice-upload"
            label="${this._iceT("iceBannerImage")}"
            .value="${draft || ""}"
            compact
            no-camera
            no-voice-record
            no-screen-record
            data-ice-editable="${target}"
            @value-changed="${(e) => this._iceDraftChanged(e)}"
          ></hax-upload-field>
          <div class="ice-actions">
            <button
              type="button"
              class="hax-ui-btn primary ice-btn"
              ?disabled="${!changed}"
              @click="${() => this._iceSaveValue(target, draft)}"
            >
              <simple-icon-lite icon="icons:check"></simple-icon-lite
              ><span>${this._iceT("iceSave")}</span>
            </button>
            ${
              this._iceOriginal
                ? html`<button
                    type="button"
                    class="hax-ui-btn ice-btn"
                    @click="${() => this._iceSaveValue(target, "")}"
                  >
                    <simple-icon-lite icon="icons:delete"></simple-icon-lite
                    ><span>${this._iceT("iceRemove")}</span>
                  </button>`
                : nothing
            }
            <button
              type="button"
              class="hax-ui-btn ice-btn"
              @click="${() => this._iceClose(target)}"
            >
              <simple-icon-lite icon="icons:close"></simple-icon-lite
              ><span>${this._iceT("iceCancel")}</span>
            </button>
          </div>
        </div>`;
      }
      if (open && open.field === "icon") {
        const target = targetOf("icon");
        return html`<div
          class="ice-bar ice-open"
          role="group"
          aria-label="${name}"
          data-ice-bar="${scope}"
          @keydown="${(e) => this._iceKeydown(e, target)}"
        >
          <simple-icon-select
            class="ice-icon-select"
            label="${this._iceT("iceIcon")}"
            allow-null
            .value="${open.value || ""}"
            data-ice-editable="${target}"
            @value-changed="${(e) => this._iceIconChanged(e, target)}"
          ></simple-icon-select>
          <button
            type="button"
            class="hax-ui-btn ice-btn"
            @click="${() => this._iceClose(target)}"
          >
            <simple-icon-lite icon="icons:close"></simple-icon-lite
            ><span>${this._iceT("iceCancel")}</span>
          </button>
        </div>`;
      }
      if (open) {
        const target = targetOf(open.field);
        return html`<div
          class="ice-bar ice-open"
          role="group"
          aria-label="${name}"
          data-ice-bar="${scope}"
        >
          ${
            open.field === "imageAlt"
              ? html`<span
                  class="ice-editable ice-in-bar"
                  contenteditable="plaintext-only"
                  role="textbox"
                  aria-multiline="false"
                  aria-label="${this._iceT("iceAltText")}"
                  aria-describedby="ice-hint"
                  data-ice-editable="${target}"
                  data-placeholder="${this._iceT("iceAltText")}"
                  .textContent="${open.value || ""}"
                  @keydown="${(e) => this._iceKeydown(e, target)}"
                ></span>`
              : nothing
          }
          <span id="ice-hint" class="ice-hint"
            >${this._iceT("iceEditing").replace("{field}", () =>
              this._iceWord(open.field).toLowerCase(),
            )}</span
          >
          <button
            type="button"
            class="hax-ui-btn primary ice-btn"
            @click="${() => this._iceSave(target)}"
          >
            <simple-icon-lite icon="icons:check"></simple-icon-lite
            ><span>${this._iceT("iceSave")}</span>
          </button>
          <button
            type="button"
            class="hax-ui-btn ice-btn"
            @click="${() => this._iceCancel(target)}"
          >
            <simple-icon-lite icon="icons:close"></simple-icon-lite
            ><span>${this._iceT("iceCancel")}</span>
          </button>
          ${
            this._iceError
              ? html`<span class="ice-error" role="alert"
                  >${this._iceError}</span
                >`
              : nothing
          }
        </div>`;
      }
      return html`<div
        class="ice-bar"
        role="group"
        aria-label="${name}"
        data-ice-bar="${scope}"
      >
        ${fields.map((f) => {
          const word = this._iceWord(f.field);
          const label = this._iceT("iceEditField")
            .replace("{field}", () => word.toLowerCase())
            .replace("{name}", () => name);
          if (f.field === "page") {
            return html`<button
              type="button"
              class="hax-ui-btn primary ice-btn"
              aria-label="${label}"
              @click="${(e) => this._iceEditPage(e, item)}"
            >
              <simple-icon-lite icon="editor:mode-edit"></simple-icon-lite
              ><span>${word}</span>
            </button>`;
          }
          const target = targetOf(f.field);
          return html`<button
            type="button"
            class="hax-ui-btn primary ice-btn"
            aria-label="${label}"
            data-ice-open="${target}"
            @click="${(e) => this._iceStart(e, target, f.value)}"
          >
            <simple-icon-lite
              icon="${
                { icon: "image:style", image: "image:image" }[f.field] ||
                "editor:mode-edit"
              }"
            ></simple-icon-lite
            ><span>${word}</span>
          </button>`;
        })}
      </div>`;
    }

    _iceEditable(target) {
      return this.shadowRoot
        ? this.shadowRoot.querySelector(`[data-ice-editable="${target}"]`)
        : null;
    }

    _iceStart(e, target, value) {
      e.preventDefault();
      store.playSound("click");
      this._iceOpen = target;
      this._iceOriginal = value || "";
      this._iceError = "";
      this._iceDraft = null;
      const ready =
        target.split(":")[1] === "image"
          ? import("@haxtheweb/hax-body/lib/hax-upload-field.js")
          : Promise.resolve();
      ready
        .then(() => this.updateComplete)
        .then(() => {
          const el = this._iceEditable(target);
          if (!el) {
            return;
          }
          el.focus();
          // select the drawn text so typing replaces it
          if (el.getAttribute("contenteditable")) {
            const range = globalThis.document.createRange();
            range.selectNodeContents(el);
            const sel = globalThis.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
          }
        });
    }

    _iceClose(target) {
      this._iceOpen = null;
      this._iceError = "";
      this._iceDraft = null;
      this.updateComplete.then(() => {
        const b = this.shadowRoot.querySelector(`[data-ice-open="${target}"]`);
        if (b) {
          b.focus();
        }
      });
    }

    _iceCancel(target) {
      const el = this._iceEditable(target);
      // only text drawn in place needs restoring (not the icon or banner
      // pickers, which change nothing until a choice is saved)
      if (el && el.getAttribute("contenteditable")) {
        el.textContent = this._iceOriginal;
      }
      this._iceClose(target);
    }

    _iceKeydown(e, target) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        this._iceCancel(target);
      } else if (
        e.key === "Enter" &&
        !e.isComposing &&
        target.split(":")[1] !== "image"
      ) {
        // one line: Enter saves
        e.preventDefault();
        const field = target.split(":")[1];
        if (field !== "icon" && field !== "image") {
          this._iceSave(target);
        }
      }
    }

    _iceIconChanged(e, target) {
      const value = e.detail && e.detail.value ? e.detail.value : "";
      // value-changed also fires for the value it was drawn with
      if (value === this._iceOriginal) {
        return;
      }
      this._iceDispatch(target, value);
      this._iceClose(target);
    }

    _iceDraftChanged(e) {
      const value = e.detail && e.detail.value ? String(e.detail.value) : "";
      this._iceDraft = value.trim();
    }

    _iceSaveValue(target, value) {
      if (value !== this._iceOriginal) {
        this._iceDispatch(target, value);
      }
      this._iceClose(target);
    }

    _iceSave(target) {
      const el = this._iceEditable(target);
      const value = el ? el.textContent.replace(/\s+/g, " ").trim() : "";
      const field = target.split(":")[1];
      if (field === "title" && value === "") {
        this._iceError = this._iceT("iceTitleRequired");
        if (el) {
          el.focus();
        }
        return;
      }
      if (value !== this._iceOriginal) {
        this._iceDispatch(target, value);
      }
      this._iceClose(target);
    }

    _iceDispatch(target, value) {
      const parts = target.split(":");
      const field = parts[1];
      const operation =
        "set" + field.charAt(0).toUpperCase() + field.substring(1);
      const detail = { operation: operation };
      detail[field] = value;
      if (parts[0] === "page") {
        detail.id = parts.slice(2).join(":");
        detail.idOrSlug = detail.id;
      }
      globalThis.dispatchEvent(
        new CustomEvent(
          parts[0] === "site"
            ? "haxcms-save-site-details"
            : "haxcms-save-node-details",
          {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: detail,
          },
        ),
      );
    }

    _iceEditPage(e, item) {
      e.preventDefault();
      store.playSound("click");
      const base = globalThis.document.querySelector("base");
      const url = new URL(item.slug, base ? base.href : globalThis.location);
      globalThis.dispatchEvent(
        new CustomEvent("vaadin-router-go", {
          detail: { pathname: url.pathname },
        }),
      );
      // enter edit mode the way the top bar's Edit does (it keeps the lock
      // and view-source checks) once the page is the active one
      let tries = 0;
      const enter = () => {
        const active = toJS(store.activeItem);
        const ui =
          store.cmsSiteEditor && store.cmsSiteEditor.haxCmsSiteEditorUIElement;
        if (active && active.id === item.id && ui && !store.editMode) {
          ui._editButtonTap();
          return;
        }
        if (++tries < 40) {
          setTimeout(enter, 100);
        }
      };
      setTimeout(enter, 100);
    }

    static get styles() {
      return [
        super.styles,
        // editor chrome inside a visitor-facing theme: HAX UI tokens and
        // buttons, not the theme's palette
        ...HaxUiAdminTokens,
        ...HaxUiAdminControls,
        css`
          /* the same action color as the top bar's Edit: the bar is HAX
             UI chrome in its dark scheme (sky fill, midnight ink) on any
             page, light or dark */
          .ice-bar {
            color-scheme: dark;
            /* the top bar's own ground, for everything that is not the
               action fill */
            --ice-chrome: var(--ddd-theme-default-coalyGray, #262626);
            --ice-chrome-ink: var(--ddd-theme-default-white, #ffffff);
            /* stays on screen when a theme's header is wider than the
               screen (a long unbroken title) */
            max-width: calc(100vw - var(--ddd-spacing-8));
            box-sizing: border-box;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: var(--hax-ui-gap);
            margin-block: var(--hax-ui-gap);
            font-family: var(--hax-ui-admin-font-family);
            text-transform: none;
            letter-spacing: normal;
            line-height: 1.3;
          }
          /* compact, like the top bar's Edit: the word sizes the button */
          .ice-btn.hax-ui-btn {
            min-width: 0;
            padding: 0 var(--hax-ui-gap-md);
          }
          .ice-btn.hax-ui-btn:not(.primary) {
            background-color: var(--ice-chrome);
            border-color: var(--ice-chrome-ink);
            color: var(--ice-chrome-ink);
            --simple-icon-color: var(--ice-chrome-ink);
          }
          .ice-btn.hax-ui-btn:not(.primary):hover {
            background-color: var(--hax-ui-control-hover);
          }
          /* a midnight edge keeps the sky fill distinct on white pages */
          .ice-btn.hax-ui-btn.primary {
            border-color: var(--hax-ui-on-primary);
          }
          /* the value being edited keeps the theme's own type; only an
             outline and caret say it is a field */
          .ice-editable {
            display: inline-block;
            min-width: 4ch;
            max-width: 100%;
            outline: 2px dashed currentColor;
            outline-offset: 4px;
            border-radius: 2px;
            cursor: text;
            caret-color: currentColor;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
          }
          .ice-editable:focus-visible {
            outline-style: solid;
          }
          .ice-hint {
            color: var(--ice-chrome-ink);
            font-size: 13px;
            background-color: var(--ice-chrome);
            padding: 2px var(--hax-ui-gap);
            border-radius: var(--hax-ui-radius);
          }
          .ice-error {
            color: var(--hax-ui-danger);
            background-color: var(--ice-chrome);
            padding: 2px var(--hax-ui-gap);
            border-radius: var(--hax-ui-radius);
            font-size: 13px;
          }
          /* the banner picker gets the width of its header, the actions
             on their own row under it */
          .ice-bar.ice-wide {
            flex-direction: column;
            align-items: stretch;
            width: min(640px, 100%);
            padding: var(--hax-ui-gap-md);
            color: var(--ice-chrome-ink);
            background-color: var(--ice-chrome);
            border-radius: var(--hax-ui-radius);
            text-align: start;
          }
          .ice-actions {
            display: flex;
            flex-wrap: wrap;
            gap: var(--hax-ui-gap);
            justify-content: flex-end;
          }
          .ice-upload {
            color: var(--ice-chrome-ink);
          }
          /* text the page does not show, edited in the bar: a field look */
          .ice-editable.ice-in-bar {
            font-size: 16px;
            font-weight: normal;
            min-width: min(320px, 100%);
            padding: 2px var(--hax-ui-gap);
            color: var(--ice-chrome-ink);
            background-color: var(--ice-chrome);
            border-radius: var(--hax-ui-radius);
            outline-offset: 2px;
            text-align: start;
          }
          .ice-editable.ice-in-bar:empty::before {
            content: attr(data-placeholder);
            color: var(--hax-ui-text-muted, currentColor);
          }
          .ice-icon-select {
            min-width: min(320px, 100%);
            color: var(--ice-chrome-ink);
            background-color: var(--ice-chrome);
            border-radius: var(--hax-ui-radius);
          }
        `,
      ];
    }
  };
};
