/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminStyles } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  HaxUiDialogTitlebarStyles,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import {
  folderNameProblem,
  folderPath,
  folderProblem,
  folderTrail,
} from "@haxtheweb/hax-body/lib/hax-file-folders.js";

const NEW_FOLDER = "::new";
const PREVIEW_DELAY = 300;

/**
 * `haxcms-admin-move-files`
 * Asks where files should go, what a folder should be called, or what a new
 * folder is called (haxtheweb/issues#3525), on the same modal card as
 * haxcms-admin-confirm. The name is checked while it is typed, with the
 * backends' own rules. For a move or a rename it also shows, before anything
 * changes, every page and other place that uses the files, and the person
 * chooses whether those are changed too.
 *
 * Use askFolderChange() rather than the element.
 *
 * @element haxcms-admin-move-files
 */
export class HAXCMSAdminMoveFiles extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-admin-move-files";
  }

  static get properties() {
    return {
      /** "move" files, "rename" a folder, or a "new" folder */
      mode: { type: String, reflect: true },
      title: { type: String },
      /** the folder a new one goes in, or the renamed one is in */
      parent: { type: String },
      /** move: the folders to choose from, as paths in files/ */
      folders: { type: Array },
      /** the folder names already taken in parent */
      taken: { type: Array },
      value: { type: String },
      _choice: { state: true },
      _update: { state: true },
      _seen: { state: true },
      _checking: { state: true },
      _message: { state: true },
    };
  }

  constructor() {
    super();
    this.mode = "move";
    this.title = "";
    this.parent = "";
    this.folders = [];
    this.taken = [];
    this.value = "";
    this.preview = null;
    this._choice = "";
    this._update = true;
    this._seen = null;
    this._checking = false;
    this._message = "";
    this._resolve = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      cancel: "Cancel",
      close: "Close",
      move: "Move",
      rename: "Rename",
      createFolder: "Create folder",
      moveTo: "Move to",
      chooseFolder: "Choose a folder",
      newFolder: "New folder…",
      newFolderPath: "New folder",
      newFolderPathHint:
        "Use a slash for a folder inside another, such as media/course-a.",
      folderName: "Folder name",
      inFolder: "In {folder}",
      ruleName:
        "A folder name starts with a letter or number and has only letters, numbers, dots, dashes and underscores.",
      ruleLong: "A folder name can have at most 64 characters.",
      ruleDeep: "Folders can go at most 8 levels deep.",
      ruleManaged: "That folder is kept for the files HAXcms makes.",
      ruleTaken: "A folder with this name already exists.",
      checking: "Checking what uses these files…",
      notUsed: "Nothing on this site links to these files.",
      usedOnOne: "1 page or setting uses these files:",
      usedOnMany: "{count} pages and settings use these files:",
      locked: "locked",
      placeSite: "Site settings",
      placeRegion: "Region: {title}",
      placeTheme: "Theme settings: {title}",
      placeDeck: "Slide deck: {title}",
      updateLinks: "Update these to the new place",
      leftAlone:
        "They will keep pointing to the old place, where the files will no longer be.",
      lockedPages:
        "A locked page can't be changed. Unlock it first, or leave the links as they are.",
      couldNotCheck: "Could not check what uses these files.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-admin-move-files.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          display: contents;
        }
        dialog {
          width: min(520px, calc(100vw - 32px));
          max-height: calc(100dvh - 32px);
          box-sizing: border-box;
          margin: auto;
          padding: 0;
          overflow: hidden;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          box-shadow: var(--hax-ui-shadow-popover);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color-scheme: var(--hax-ui-color-scheme, inherit);
        }
        dialog::backdrop {
          background-color: rgba(0, 3, 33, 0.32);
        }
        dialog[open] {
          display: flex;
          flex-direction: column;
        }
        p {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.4;
          color: var(--hax-ui-text-muted);
          overflow-wrap: anywhere;
        }
        form {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-lg);
          min-height: 0;
          padding: var(--ddd-spacing-4, 16px);
          overflow: auto;
        }
        simple-fields-field {
          width: 100%;
          margin: 0;
        }
        .rule {
          color: var(--hax-ui-danger);
        }
        .used {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-md);
        }
        .used ul {
          max-height: 180px;
          margin: 0;
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          overflow: auto;
          list-style: none;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
        }
        .used li {
          margin: 0;
          padding: 2px 0;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }
        .lock {
          color: var(--hax-ui-text-muted);
        }
        .used ul:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        .acts {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
        }
      `,
    ];
  }

  /** @returns {Promise<object|null>} { folder | name, updateReferences } */
  ask() {
    return new Promise((resolve) => {
      this._resolve = resolve;
      this.updateComplete.then(() => {
        const dialog = this.shadowRoot.querySelector("dialog");
        if (!dialog || typeof dialog.showModal !== "function") {
          this._finish(null);
          return;
        }
        dialog.showModal();
        this._focus(this.mode === "move" ? "#where" : "#name");
      });
    });
  }

  async _focus(selector) {
    const field = this.shadowRoot.querySelector(selector);
    if (!field) return;
    if (field.updateComplete) await field.updateComplete;
    const input = field.field || field;
    input.focus();
    if (selector === "#name" && typeof input.select === "function") {
      input.select();
    }
  }

  get _typing() {
    return this.mode !== "move" || this._choice === NEW_FOLDER;
  }

  /** the typed name, spaces as dashes: the same as an uploaded file's name */
  get _typed() {
    return this.value.trim().replace(/\s+/g, "-");
  }

  /** the rule the typed name breaks, in words; "" while nothing is typed */
  get _rule() {
    const value = this._typed;
    if (!this._typing || value === "") return "";
    const problem =
      this.mode === "move"
        ? folderProblem(value)
        : folderNameProblem(value, this.parent);
    const words = {
      name: this.t.ruleName,
      long: this.t.ruleLong,
      deep: this.t.ruleDeep,
      managed: this.t.ruleManaged,
    };
    if (problem) return words[problem];
    return this.mode !== "move" && this.taken.includes(value)
      ? this.t.ruleTaken
      : "";
  }

  /** what was asked for: a folder path or a name; null while there is none */
  get _answer() {
    if (this._typing) {
      const value = this._typed;
      if (value === "" || this._rule) return null;
      return this.mode === "move" ? folderPath(value) || null : value;
    }
    return this._choice === "" ? null : folderPath(this._choice);
  }

  get _places() {
    const seen = this._seen;
    if (!seen) return [];
    const names = {
      site: () => this.t.placeSite,
      region: (p) =>
        this.t.placeRegion.replace("{title}", () => p.title || p.id),
      "theme-settings": (p) =>
        this.t.placeTheme.replace("{title}", () => p.title || p.id),
      deck: (p) => this.t.placeDeck.replace("{title}", () => p.title || p.id),
    };
    return [
      ...(seen.pages || []).map((page) => ({
        text: page.title || page.id,
        locked: !!page.locked,
      })),
      ...(seen.otherPlaces || []).map((place) => ({
        text: names[place.type] ? names[place.type](place) : place.title,
        locked: false,
      })),
    ];
  }

  get _lockedInTheWay() {
    return this._update && this._places.some((place) => place.locked);
  }

  get _ready() {
    if (this._answer === null || this._checking) return false;
    if (this.mode === "new") return true;
    // only what was seen first is done
    return !!this._seen && !this._message && !this._lockedInTheWay;
  }

  _changed() {
    this._seen = null;
    this._message = "";
    clearTimeout(this.__timer);
    this.__ticket = (this.__ticket || 0) + 1;
    if (this.mode === "new" || this._answer === null) {
      this._checking = false;
      return;
    }
    this._checking = true;
    this.__timer = setTimeout(
      () => this._look(this.__ticket),
      this._typing ? PREVIEW_DELAY : 0,
    );
  }

  /** ask the backend what would change; it changes nothing */
  async _look(ticket) {
    let seen = null;
    try {
      seen = await this.preview(this._answer);
    } catch {
      seen = null;
    }
    if (ticket !== this.__ticket || !this._resolve) return;
    this._checking = false;
    if (seen && seen.ok) {
      this._seen = seen.data || {};
    } else {
      this._message = (seen && seen.message) || this.t.couldNotCheck;
    }
  }

  _onWhere(e) {
    const value = e.detail ? e.detail.value : "";
    if (typeof value !== "string" || value === this._choice) return;
    this._choice = value;
    this._changed();
    if (value === NEW_FOLDER) {
      this.updateComplete.then(() => this._focus("#name"));
    }
  }

  _onName(e) {
    const value = e.detail ? e.detail.value : "";
    if (typeof value !== "string" || value === this.value) return;
    this.value = value;
    this._changed();
  }

  _onUpdate(e) {
    const value = e.detail ? e.detail.value : null;
    if (typeof value === "boolean") this._update = value;
  }

  _onKeydown(e) {
    if (e.key === "Enter" && !e.isComposing) this._confirm(e);
  }

  _confirm(e) {
    if (e) e.preventDefault();
    if (!this._ready) return;
    this._finish({
      [this.mode === "move" ? "folder" : "name"]: this._answer,
      updateReferences: this._update,
    });
  }

  _cancel(e) {
    if (e) e.preventDefault();
    this._finish(null);
  }

  _finish(answer) {
    clearTimeout(this.__timer);
    const dialog = this.shadowRoot
      ? this.shadowRoot.querySelector("dialog")
      : null;
    if (dialog && dialog.open) dialog.close();
    const resolve = this._resolve;
    this._resolve = null;
    if (typeof resolve === "function") resolve(answer);
    if (this.parentNode) this.remove();
  }

  _renderUses() {
    const places = this._places;
    if (!this._seen) return nothing;
    if (!places.length) return html`<p>${this.t.notUsed}</p>`;
    return html`<div class="used">
      <p id="used">
        ${(places.length === 1 ? this.t.usedOnOne : this.t.usedOnMany).replace(
          "{count}",
          () => places.length,
        )}
      </p>
      <ul tabindex="0" aria-labelledby="used">
        ${places.map(
          (place) =>
            html`<li>
              ${place.text}${
                place.locked
                  ? html` <span class="lock">(${this.t.locked})</span>`
                  : nothing
              }
            </li>`,
        )}
      </ul>
      <simple-fields-field
        id="update"
        class="hax-ui-simple-field"
        type="checkbox"
        label="${this.t.updateLinks}"
        .value="${this._update}"
        @value-changed="${this._onUpdate}"
      ></simple-fields-field>
      ${
        !this._update
          ? html`<p class="warn">${this.t.leftAlone}</p>`
          : this._lockedInTheWay
            ? html`<p class="rule">${this.t.lockedPages}</p>`
            : nothing
      }
    </div>`;
  }

  render() {
    const labels = {
      move: this.t.move,
      rename: this.t.rename,
      new: this.t.createFolder,
    };
    const icons = {
      move: "icons:folder-open",
      rename: HaxUiAdminIcons.edit,
      new: "icons:create-new-folder",
    };
    return html`<dialog
      aria-labelledby="title"
      @close="${dialogClosedSound}"
      @cancel="${this._cancel}"
    >
      <div class="hax-ui-dialog-titlebar">
        <h2 id="title" class="hax-ui-dialog-title">${this.title}</h2>
        <button
          type="button"
          class="hax-ui-dialog-close"
          aria-label="${this.t.close}"
          title="${this.t.close}"
          @click="${this._cancel}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.close}"
            aria-hidden="true"
          ></simple-icon-lite>
        </button>
      </div>
      <form method="dialog" @submit="${this._confirm}">
        ${
          this.mode === "move"
            ? html`<simple-fields-field
                id="where"
                class="hax-ui-simple-field"
                stacked
                type="select"
                label="${this.t.moveTo}"
                .itemsList="${[
                  { value: "", text: this.t.chooseFolder },
                  ...this.folders.map((folder) => ({
                    value: folder ? `files/${folder}` : "files",
                    text: folderTrail(folder),
                  })),
                  { value: NEW_FOLDER, text: this.t.newFolder },
                ]}"
                .value="${this._choice}"
                @value-changed="${this._onWhere}"
              ></simple-fields-field>`
            : html`<p>
                ${this.t.inFolder.replace("{folder}", () =>
                  folderTrail(this.parent),
                )}
              </p>`
        }
        ${
          this._typing
            ? html`<simple-fields-field
                id="name"
                class="hax-ui-simple-field"
                stacked
                type="text"
                autocomplete="off"
                autocapitalize="none"
                spellcheck="false"
                label="${
                  this.mode === "move"
                    ? this.t.newFolderPath
                    : this.t.folderName
                }"
                description="${
                  this.mode === "move" ? this.t.newFolderPathHint : ""
                }"
                .error="${live(!!this._rule)}"
                .errorMessage="${live(this._rule)}"
                .value="${this.value}"
                @value-changed="${this._onName}"
                @keydown="${this._onKeydown}"
              ></simple-fields-field>`
            : nothing
        }
        <div role="status">
          ${this._checking ? html`<p>${this.t.checking}</p>` : nothing}
          ${this._message ? html`<p class="rule">${this._message}</p>` : nothing}
          ${this._renderUses()}
        </div>
        <div class="acts">
          <button
            type="button"
            class="hax-ui-btn ghost cancel"
            @click="${this._cancel}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.close}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${this.t.cancel}
          </button>
          <button
            type="submit"
            class="hax-ui-btn primary ok"
            ?disabled="${!this._ready}"
          >
            <simple-icon-lite
              icon="${icons[this.mode]}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${labels[this.mode]}
          </button>
        </div>
      </form>
    </dialog>`;
  }
}

globalThis.customElements.define(
  HAXCMSAdminMoveFiles.tag,
  HAXCMSAdminMoveFiles,
);

/**
 * Ask for a folder or a folder's name.
 * @param {Object} options { mode, title, parent, folders, taken, value,
 *   preview } where preview(answer) resolves { ok, data, message } with the
 *   backend's dry run
 * @returns {Promise<{folder?: string, name?: string,
 *   updateReferences: boolean}|null>} null when cancelled
 */
export function askFolderChange(options) {
  const el = globalThis.document.createElement(HAXCMSAdminMoveFiles.tag);
  Object.assign(el, options || {});
  globalThis.document.body.appendChild(el);
  return el.ask();
}
