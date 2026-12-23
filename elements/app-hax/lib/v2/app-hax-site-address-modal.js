/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminStyles } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import {
  HaxUiDialogTitlebarStyles,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import { store } from "./AppHaxStore.js";

// how long typing rests before the server is asked about the new address
const CHECK_DELAY = 300;

/**
 * `app-hax-site-address-modal`
 * `Changes the address (folder name) a site is served from, after saying what
 * that breaks (haxtheweb/issues#3548)`
 *
 * The server owns the rules: every name typed is sent to checkSiteRename,
 * which answers the machine name it becomes and why it can't be used. Nothing
 * is changed until a usable name is given and the current one is typed out.
 *
 * Fires `close` when it closes and `app-hax-site-renamed`
 * ({ name, previousName }) after the address changed.
 *
 * @element app-hax-site-address-modal
 */
export class AppHaxSiteAddressModal extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "app-hax-site-address-modal";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      changeAddressTitle: "Change the address of {title}?",
      currentAddress: "Current address",
      newAddress: "New address",
      newAddressEmpty: "Type a new address below",
      newAddressField: "New site address",
      newAddressHelp: "Lowercase letters, numbers and dashes",
      savedAs: "Will be saved as {name}",
      addressAvailable: "{name} is available",
      checkingAddress: "Checking…",
      whatBreaks: "What still points at the old address",
      breaksLinks:
        "Links in courses (Canvas and others), bookmarks and pages that embed this site",
      breaksCopies: "Published and exported copies of this site",
      breaksServer: "Domains or server settings mapped to this site's folder",
      breaksShared: "Other sites and people that link to this folder",
      noticeDomain: "This site's domain: {value}",
      noticeGitRemote: "Git remote: {value}",
      noticePublishTarget: "Published at: {value}",
      nothingUpdated:
        "None of these are updated for you, and links inside your pages are not rewritten.",
      keepOldAddress: "Send visitors from the old address to the new one",
      keepOldAddressHelp:
        "Fixes links and bookmarks until another site takes the old address. It does not fix domains or server settings.",
      typeToConfirm: "Type {name} to confirm",
      typeToConfirmError: "Type {name} exactly to change the address",
      cancel: "Cancel",
      close: "Close",
      changeAddress: "Change address",
      changingAddress: "Changing address…",
      problemEmpty: "Type a new address",
      problemInvalid: "Use at least one letter or number",
      problemTooLong: "That address is too long",
      problemReserved: "{name} is reserved by HAX. Try another address",
      problemSame: "{name} is already this site's address",
      problemTaken: "Another site already uses {name}",
      problemNotOwner: "Only the owner of this site can change its address",
      problemDisabled: "Changing addresses is turned off on this server",
      problemBusy: "This site is saving another change. Try again in a moment",
      problemFailed:
        "The address could not be changed. The site is still at its old address",
      problemUnchecked: "The address could not be checked. Try again",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../locales/app-hax-site-address-modal.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.siteTitle = "";
    this.siteName = "";
    this.siteUrl = "";
    this.newName = "";
    this.confirmName = "";
    this.keepOld = true;
    this.check = null;
    this.checking = false;
    this.saving = false;
    this.nameError = "";
    this.confirmError = "";
    this.saveError = "";
    this.notices = [];
    this._checkId = 0;
  }

  static get properties() {
    return {
      siteTitle: { type: String, attribute: "site-title" },
      /** the site's machine name: its folder and the end of its address */
      siteName: { type: String, attribute: "site-name" },
      /** the site's address as listed, e.g. /_sites/my-site/ */
      siteUrl: { type: String, attribute: "site-url" },
      newName: { type: String, attribute: false },
      confirmName: { type: String, attribute: false },
      keepOld: { type: Boolean, attribute: false },
      /** the server's last answer about newName, or null */
      check: { type: Object, attribute: false },
      checking: { type: Boolean, attribute: false },
      saving: { type: Boolean, attribute: false },
      nameError: { type: String, attribute: false },
      confirmError: { type: String, attribute: false },
      saveError: { type: String, attribute: false },
      /** what the server knows points here: [{ type, value }] */
      notices: { type: Array, attribute: false },
    };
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
          width: min(560px, calc(100vw - 32px));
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
          line-height: 1.4;
        }
        dialog[open] {
          display: flex;
          flex-direction: column;
        }
        dialog::backdrop {
          background-color: rgba(0, 3, 33, 0.32);
        }
        h3 {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.3;
          overflow-wrap: anywhere;
        }
        form {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-lg);
          margin: 0;
          padding: var(--ddd-spacing-4, 16px);
          overflow-y: auto;
        }
        .addresses {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: var(--hax-ui-gap-md);
          margin: 0;
        }
        .addresses div {
          min-width: 0;
          padding: var(--hax-ui-gap-md);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
        }
        dt,
        .help {
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        dd {
          margin: 0;
          overflow-wrap: anywhere;
        }
        dd.new {
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .field p,
        .warning p {
          margin: var(--hax-ui-gap) 0 0;
        }
        .field .status {
          min-height: 1.4em;
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .field .error,
        .save-error {
          color: var(--hax-ui-danger);
        }
        .save-error {
          margin: 0;
        }
        .save-error:empty {
          display: none;
        }
        .warning {
          padding: var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-warning);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-warning-soft);
          color: var(--hax-ui-text);
        }
        .warning h3 {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
        }
        .warning ul {
          margin: var(--hax-ui-gap) 0 0;
          padding-inline-start: var(--ddd-spacing-5, 20px);
        }
        .warning li {
          overflow-wrap: anywhere;
        }
        .keep simple-fields-field {
          --simple-fields-font-family: var(--hax-ui-admin-font-family);
          --simple-fields-font-size: var(--hax-ui-admin-font-size);
          --simple-fields-color: var(--hax-ui-text);
          --simple-fields-accent-color: var(--hax-ui-accent-strong);
          --simple-fields-margin: 0;
          --simple-fields-margin-small: 0;
        }
        .button-group {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
        }
        @media (max-width: 480px) {
          .addresses {
            grid-template-columns: 1fr;
          }
        }
      `,
    ];
  }

  _say(key, name = "") {
    return this.t[key].replace("{name}", () => name);
  }

  /** what to tell the person about a problem the server named */
  _problemText(problem, name) {
    const key = `problem${String(problem || "")
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join("")}`;
    return this.t[key] ? this._say(key, name) : this.t.problemFailed;
  }

  // the site's address with another name at the end
  _addressOf(name) {
    const url = String(this.siteUrl || "").replace(/\/$/, "");
    const base = url.substring(0, url.lastIndexOf("/") + 1);
    return `${base}${name}/`;
  }

  _dialog() {
    return this.shadowRoot ? this.shadowRoot.querySelector("dialog") : null;
  }

  async openModal() {
    await this.updateComplete;
    const dialog = this._dialog();
    if (dialog && !dialog.open) {
      dialog.showModal();
      this._focusField("new-name");
    }
    // what else points here, before anything is typed
    this._runCheck("");
  }

  closeModal() {
    const dialog = this._dialog();
    if (dialog && dialog.open && !this.saving) {
      dialog.close();
    }
  }

  disconnectedCallback() {
    globalThis.clearTimeout(this._checkTimer);
    this._checkId += 1;
    super.disconnectedCallback();
  }

  _onDialogClose(e) {
    // the native event does not leave the shadow root; ours does
    e.stopPropagation();
    dialogClosedSound();
    this.dispatchEvent(
      new CustomEvent("close", { bubbles: true, composed: true }),
    );
  }

  // Escape does not abandon a change that is under way
  _onDialogCancel(e) {
    if (this.saving) {
      e.preventDefault();
    }
  }

  _focusField(id) {
    const field = this.shadowRoot && this.shadowRoot.querySelector(`#${id}`);
    if (field) {
      field.focus();
    }
  }

  _onNewName(e) {
    const value = String((e.detail && e.detail.value) || "");
    if (value === this.newName) {
      return;
    }
    this.newName = value;
    this.nameError = "";
    this.saveError = "";
    this.check = null;
    globalThis.clearTimeout(this._checkTimer);
    // an answer about an earlier name is dropped
    this._checkId += 1;
    this.checking = value.trim() !== "";
    if (this.checking) {
      this._checkTimer = globalThis.setTimeout(
        () => this._runCheck(value),
        CHECK_DELAY,
      );
    }
  }

  _onConfirmName(e) {
    this.confirmName = String((e.detail && e.detail.value) || "");
    if (this.confirmError && this.confirmName.trim() === this.siteName) {
      this.confirmError = "";
    }
  }

  async _call(call, data) {
    const api = store.AppHaxAPI;
    if (!api || typeof api.makeCall !== "function") {
      return null;
    }
    try {
      return await api.makeCall(call, {
        site: { name: this.siteName },
        ...data,
      });
    } catch {
      return null;
    }
  }

  async _runCheck(value) {
    const id = ++this._checkId;
    const response = await this._call("checkSiteRename", { newName: value });
    if (id !== this._checkId) {
      return;
    }
    this.checking = false;
    const data = (response && response.data) || {};
    if (Array.isArray(data.notices)) {
      this.notices = data.notices;
    }
    if (data.problem) {
      this.nameError = this._problemText(data.problem, data.newName);
    } else if (value !== "" && data.valid !== true) {
      this.nameError = this.t.problemUnchecked;
    } else if (value !== "") {
      this.check = data;
    }
  }

  async _submit(e) {
    if (e) {
      e.preventDefault();
    }
    if (this.saving) {
      return;
    }
    this.saveError = "";
    if (this.newName.trim() === "") {
      this.nameError = this.t.problemEmpty;
    } else if (!this.check && !this.nameError) {
      // submitted before typing rested: ask now
      globalThis.clearTimeout(this._checkTimer);
      await this._runCheck(this.newName);
    }
    if (!this.check) {
      this._focusField("new-name");
      return;
    }
    if (this.confirmName.trim() !== this.siteName) {
      this.confirmError = this._say("typeToConfirmError", this.siteName);
      this._focusField("confirm-name");
      return;
    }
    this.saving = true;
    // the name the server said it becomes, so what is made is what was shown
    const response = await this._call("renameSite", {
      newName: this.check.newName,
      redirect: this.keepOld,
    });
    this.saving = false;
    const data = (response && response.data) || {};
    if (
      !response ||
      (typeof response.status === "number" && response.status >= 400) ||
      !data.name
    ) {
      this.saveError = this._problemText(
        data.problem || "failed",
        this.check.newName,
      );
      return;
    }
    if (store.appEl && store.appEl.playSound) {
      store.appEl.playSound("success");
    }
    this.dispatchEvent(
      new CustomEvent("app-hax-site-renamed", {
        bubbles: true,
        composed: true,
        detail: { name: data.name, previousName: data.previousName },
      }),
    );
    this.closeModal();
  }

  _notice(notice) {
    const key = {
      domain: "noticeDomain",
      gitRemote: "noticeGitRemote",
      publishTarget: "noticePublishTarget",
    }[notice.type];
    return key
      ? html`<li>${this.t[key].replace("{value}", () => notice.value)}</li>`
      : "";
  }

  _status() {
    if (this.nameError) {
      return html`<span class="error">${this.nameError}</span>`;
    }
    if (this.checking) {
      return this.t.checkingAddress;
    }
    if (this.check) {
      return this._say(
        this.check.newName === this.newName ? "addressAvailable" : "savedAs",
        this.check.newName,
      );
    }
    return "";
  }

  render() {
    return html`
      <dialog
        aria-labelledby="title"
        @close="${this._onDialogClose}"
        @cancel="${this._onDialogCancel}"
      >
        <div class="hax-ui-dialog-titlebar">
          <simple-icon-lite
            icon="${HaxUiAdminIcons.link}"
            aria-hidden="true"
          ></simple-icon-lite>
          <h2 id="title" class="hax-ui-dialog-title">
            ${this.t.changeAddressTitle.replace(
              "{title}",
              () => this.siteTitle,
            )}
          </h2>
          <button
            type="button"
            class="hax-ui-dialog-close"
            aria-label="${this.t.close}"
            ?disabled="${this.saving}"
            @click="${this.closeModal}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.close}"
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </div>
        <form novalidate @submit="${this._submit}">
          <dl class="addresses">
            <div>
              <dt>${this.t.currentAddress}</dt>
              <dd class="current">${this._addressOf(this.siteName)}</dd>
            </div>
            <div>
              <dt>${this.t.newAddress}</dt>
              <dd class="new">
                ${
                  this.check
                    ? this._addressOf(this.check.newName)
                    : html`<span class="help">${this.t.newAddressEmpty}</span>`
                }
              </dd>
            </div>
          </dl>
          <div class="field">
            <simple-fields-field
              id="new-name"
              class="hax-ui-simple-field"
              stacked
              type="text"
              autocomplete="off"
              label="${this.t.newAddressField}"
              description="${this.t.newAddressHelp}"
              .value="${this.newName}"
              ?error="${this.nameError !== ""}"
              ?disabled="${this.saving}"
              @value-changed="${this._onNewName}"
              @keydown="${this._onKeydown}"
            ></simple-fields-field>
            <p class="status" role="status">${this._status()}</p>
          </div>
          <section class="warning" aria-labelledby="breaks">
            <h3 id="breaks">
              <simple-icon-lite
                icon="${HaxUiAdminIcons.warning}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.whatBreaks}
            </h3>
            <ul>
              <li>${this.t.breaksLinks}</li>
              <li>${this.t.breaksCopies}</li>
              <li>${this.t.breaksServer}</li>
              <li>${this.t.breaksShared}</li>
              ${this.notices.map((notice) => this._notice(notice))}
            </ul>
            <p>${this.t.nothingUpdated}</p>
          </section>
          <div class="keep">
            <simple-fields-field
              id="keep-old"
              type="checkbox"
              label="${this.t.keepOldAddress}"
              .value="${this.keepOld}"
              ?disabled="${this.saving}"
              @value-changed="${(e) => {
                this.keepOld = e.detail.value === true;
              }}"
            ></simple-fields-field>
            <div class="help">${this.t.keepOldAddressHelp}</div>
          </div>
          <div class="field">
            <simple-fields-field
              id="confirm-name"
              class="hax-ui-simple-field"
              stacked
              type="text"
              autocomplete="off"
              label="${this._say("typeToConfirm", this.siteName)}"
              .value="${this.confirmName}"
              ?error="${this.confirmError !== ""}"
              ?disabled="${this.saving}"
              @value-changed="${this._onConfirmName}"
              @keydown="${this._onKeydown}"
            ></simple-fields-field>
            <p class="status error" role="status">${this.confirmError}</p>
          </div>
          <p class="save-error" role="alert">${this.saveError}</p>
          <div class="button-group">
            <button
              type="button"
              class="hax-ui-btn ghost button-cancel"
              ?disabled="${this.saving}"
              @click="${this.closeModal}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.close}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.cancel}
            </button>
            <button
              type="submit"
              class="hax-ui-btn danger-fill button-confirm"
              ?disabled="${this.saving}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.link}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.saving ? this.t.changingAddress : this.t.changeAddress}
            </button>
          </div>
        </form>
      </dialog>
    `;
  }

  // the inputs are in the fields' own roots, so Enter does not reach the form
  _onKeydown(e) {
    if (e.key === "Enter") {
      this._submit(e);
    }
  }
}

customElements.define(AppHaxSiteAddressModal.tag, AppHaxSiteAddressModal);
