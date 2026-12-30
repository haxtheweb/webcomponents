/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminControls } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import { HaxUiDialogTitlebar } from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  PREFERENCE_EVENT,
  clearPreference,
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";

/** a language by its own name ("Français"), or its code */
function languageName(code) {
  try {
    return new Intl.DisplayNames([code], { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
}

/** the views, in order; Character and Sign-in only show for someone signed
 * in, Sign-in only where the backend keeps the account itself */
export const MY_SETTINGS_VIEWS = [
  "character",
  "signin",
  "privacy",
  "language",
  "saved",
];

/**
 * `haxcms-my-settings`
 * My Settings: what HAX keeps about the person using it, in one place.
 * Character is their avatar (rpg-character-builder; Save stores it and
 * every menu toggle for them updates); Sign-in is their password and
 * passkeys (haxcms-sign-in-settings), there only when the backend says it
 * keeps them: not on HAXiam, and not where HAX runs without sign-in; Privacy holds their choices for
 * third-party services (privacy-choices); Language is the one the workbench
 * is shown in, the browser's unless they pick one (`hax.language`; a site
 * keeps its own); Saved on this browser lists every
 * setting HAX remembers here, each with Clear, and Clear all
 * (haxcms-browser-settings). Each view loads the first time it is shown.
 * Save and Clear all (after a danger confirm) close the dialog and confirm
 * it in a toast; Withdraw all (after a danger confirm) says so in a toast
 * and stays open, so the list shows every service asking again; Cancel
 * just closes.
 * Opens from the user menu and Merlin, on the dashboard and in the editor
 * (openMySettings).
 *
 * @element haxcms-my-settings
 */
export class HaxcmsMySettings extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "haxcms-my-settings";
  }
  constructor() {
    super();
    this.view = "";
    this.inDialog = false;
    this.userName = "";
    this.avatarCode = "";
    this._loaded = {};
    this._builder = null;
    this._signIn = null;
    this._signInAsked = false;
    /** asks the backend about the account; a stand-in in tests */
    this.assurance = null;
    this.t = {
      mySettings: "My Settings",
      views: "Show",
      character: "Character",
      signIn: "Sign-in",
      privacy: "Privacy",
      language: "Language",
      workbenchLanguage: "Workbench language",
      languageHelp:
        "The workbench follows your browser's language unless you pick one here. Each site keeps its own language, set in its SEO settings.",
      languageFollowing: "Following your browser's language.",
      useBrowserLanguage: "Use my browser's language",
      savedOnThisBrowser: "Saved on this browser",
      save: "Save",
      cancel: "Cancel",
      characterSaved: "Character saved.",
      languageSaved: "Saved: {language}.",
      languageSavedBrowser: "Saved: follows this browser.",
      withdrawConfirm: "Withdraw all privacy choices?",
      withdrawDetail:
        "Every service goes back to asking first: videos, maps and other embeds ask again before they load.",
      withdrawAll: "Withdraw all choices",
      privacyWithdrawn:
        "Privacy choices withdrawn. Each service will ask again.",
      settingsCleared:
        "Saved settings cleared. HAX is back to how it starts on this browser.",
      discardCharacterTitle: "Discard your character changes?",
      discardCharacterMessage:
        "Your character has changes that are not saved. Closing now leaves it as it was.",
      discardChanges: "Discard changes",
      keepEditing: "Keep editing",
    };
    this._language = readPreference("hax.language", "");
    this._onPreference = (e) => {
      if (e.detail && e.detail.key === "hax.language") {
        this._language = readPreference("hax.language", "");
      }
    };
    this._onWillClose = this._onWillClose.bind(this);
    this._onKeydown = this._onKeydown.bind(this);
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/haxcms-my-settings.en.json", import.meta.url)
          .href + "/../",
    });
  }
  static get properties() {
    return {
      ...super.properties,
      /** which view shows: one of MY_SETTINGS_VIEWS; the first
       * one there is when unset */
      view: { type: String, reflect: true },
      /** drawn as a dialog's body: the view scrolls, its action bar stays */
      inDialog: { type: Boolean, reflect: true, attribute: "in-dialog" },
      /** who is signed in: their character is the Character view */
      userName: { type: String, attribute: "user-name" },
      /** their avatar code from the backend, if any (a saved one wins) */
      avatarCode: { type: String, attribute: "avatar-code" },
      _loaded: { type: Object, state: true },
      _builder: { type: Object, state: true },
      assurance: { attribute: false },
      _signIn: { type: Object, state: true },
      /** what the last language change did, said under the field */
      _languageSaid: { type: String, state: true },
      _signInAsked: { type: Boolean, state: true },
      _language: { type: String, state: true },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener(PREFERENCE_EVENT, this._onPreference);
    if (this.inDialog) {
      // the dialog is modal (no backdrop close); Escape still closes it
      globalThis.addEventListener("keydown", this._onKeydown, true);
      globalThis.addEventListener("simple-modal-will-close", this._onWillClose);
    }
  }
  disconnectedCallback() {
    globalThis.removeEventListener(PREFERENCE_EVENT, this._onPreference);
    globalThis.removeEventListener("keydown", this._onKeydown, true);
    globalThis.removeEventListener(
      "simple-modal-will-close",
      this._onWillClose,
    );
    super.disconnectedCallback();
  }
  _onKeydown(e) {
    if (e.key !== "Escape" || e.defaultPrevented || this.__asking) {
      return;
    }
    // a menu or picker inside a view closes first
    const path = e.composedPath ? e.composedPath() : [];
    if (!path.includes(this)) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    this._requestClose();
  }
  /**
   * X and Escape: closing with an unsaved character asks first; Save,
   * Cancel and the danger confirms close on their own (simple-modal-hide)
   */
  _onWillClose(e) {
    const trigger = e.detail ? e.detail.trigger : "";
    if (this.__closing || trigger === "simple-modal-hide" || !this._dirty()) {
      return;
    }
    e.preventDefault();
    this._requestClose();
  }
  _dirty() {
    return !!(this._builder && this._builder.dirty);
  }
  async _requestClose() {
    if (this._dirty()) {
      this.__asking = true;
      const { adminConfirm } = await import("../admin/haxcms-admin-confirm.js");
      const discard = await adminConfirm({
        title: this.t.discardCharacterTitle,
        message: this.t.discardCharacterMessage,
        confirmLabel: this.t.discardChanges,
        cancelLabel: this.t.keepEditing,
        danger: true,
      });
      this.__asking = false;
      if (!discard) {
        return;
      }
    }
    this.__closing = true;
    this._done();
  }
  willUpdate(changed) {
    if (super.willUpdate) {
      super.willUpdate(changed);
    }
    if (
      (changed.has("view") ||
        changed.has("userName") ||
        changed.has("_signInAsked")) &&
      !this.views.includes(this.view) &&
      // opened on Sign-in: wait for the backend to say there is one
      !(this.view === "signin" && this.userName && !this._signInAsked)
    ) {
      this.view = this.views[0];
    }
  }
  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    if (changed.has("userName")) {
      this._askSignIn();
    }
    if (changed.has("view")) {
      this.__viewLoading = this._load(this.view);
    }
  }
  /**
   * Resolves once the shown view is drawn, including the code it loads the
   * first time (the character builder pulls in a large set of modules), so
   * a caller or a test waits on one thing instead of polling for it.
   */
  async getUpdateComplete() {
    let result = await super.getUpdateComplete();
    while (this.__viewLoading) {
      const loading = this.__viewLoading;
      await loading.catch(() => {});
      if (this.__viewLoading === loading) {
        this.__viewLoading = null;
      }
      result = await super.getUpdateComplete();
    }
    return result;
  }
  /** the views this person has: Character needs someone signed in */
  get views() {
    return MY_SETTINGS_VIEWS.filter((v) =>
      v === "character"
        ? this.userName
        : v === "signin"
          ? this.userName && this._signIn
          : true,
    );
  }
  // whether the backend keeps this account's password: any answer but yes
  // leaves Sign-in out
  async _askSignIn() {
    const who = this.userName;
    this._signInAsked = false;
    let answer = null;
    if (who) {
      try {
        const ask =
          this.assurance ||
          (await import("../utils/haxcms-account.js")).accountAssurance;
        answer = await ask();
      } catch {
        answer = null;
      }
    }
    if (who === this.userName) {
      this._signIn = answer && answer.status === 200 ? answer.data : null;
      this._signInAsked = true;
    }
  }
  // each view's code loads the first time it is shown
  async _load(view) {
    if (this._loaded[view]) {
      return;
    }
    if (view === "character") {
      await this._newBuilder();
    } else if (view === "signin") {
      await import("./haxcms-sign-in-settings.js");
    } else if (view === "privacy") {
      await import("@haxtheweb/privacy-choices/privacy-choices.js");
    } else if (view === "language") {
      await import("../haxcms-language-picker.js");
    } else {
      await import("./haxcms-browser-settings.js");
    }
    this._loaded = { ...this._loaded, [view]: true };
  }
  _show(view) {
    this.view = view;
  }
  // a fresh builder on their saved character: on first show, after Save
  // (so Save goes quiet again) and on Cancel (so staged changes are undone)
  async _newBuilder() {
    const { createCharacterBuilder } =
      await import("./app-hax-user-menu-toggle.js");
    const builder = await createCharacterBuilder({
      userName: this.userName,
      avatarCode: this.avatarCode,
      saveLabel: this.t.save,
      cancelLabel: this.t.cancel,
    });
    builder.addEventListener("rpg-character-builder-save", async (e) => {
      e.stopPropagation();
      const { saveAvatarCode } =
        await import("@haxtheweb/rpg-character/lib/rpg-character-avatar.js");
      saveAvatarCode(
        this.userName,
        e.detail && e.detail.code ? e.detail.code : builder.code,
      );
      this._done(this.t.characterSaved);
      // a fresh builder on what was saved, for when it is shown again
      this.__viewLoading = this._newBuilder();
    });
    builder.addEventListener("rpg-character-builder-cancel", (e) => {
      e.stopPropagation();
      this.__viewLoading = this._newBuilder();
      this._done();
    });
    this._builder = builder;
  }
  /**
   * A change is made: close the dialog (when this is one) and say what
   * happened in a toast, the same for every view
   * @param {string} [message] nothing for Cancel
   * @param {object} [options] keepOpen: say it, but leave My Settings open
   *   (Withdraw all, a passkey added: the list shows the result; haxtheweb/issues#3542 I5)
   */
  _done(message, options = {}) {
    if (message) {
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-toast-show", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: { text: message, duration: 4000 },
        }),
      );
    }
    if (this.inDialog && !options.keepOpen) {
      this.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
  }
  // withdrawing every privacy choice is a choice of consequence
  async _confirmWithdraw() {
    const { adminConfirm } = await import("../admin/haxcms-admin-confirm.js");
    return adminConfirm({
      title: this.t.withdrawConfirm,
      message: this.t.withdrawDetail,
      confirmLabel: this.t.withdrawAll,
      cancelLabel: this.t.cancel,
      danger: true,
    });
  }
  // arrow keys move between the two buttons, like any segmented control
  _onSegKeydown(e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") {
      return;
    }
    e.preventDefault();
    const views = this.views;
    const i = views.indexOf(this.view);
    const step = e.key === "ArrowRight" ? 1 : -1;
    const next = views[(i + step + views.length) % views.length];
    this._show(next);
    this.updateComplete.then(() => {
      const btn = this.shadowRoot.querySelector(`#show-${next}`);
      if (btn) {
        btn.focus();
      }
    });
  }
  static get styles() {
    return [
      super.styles,
      HaxUiAdminTokens,
      HaxUiAdminControls,
      css`
        :host {
          display: block;
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
        }
        /* the dialog's body: its height less the title bar, like the
           two views it holds; they fill what is left under the switcher */
        :host([in-dialog]) {
          height: calc(
            var(--simple-modal-height, 80vh) - var(
                --simple-modal-titlebar-height,
                48px
              )
          );
        }
        .wrap {
          display: flex;
          flex-direction: column;
          min-height: 360px;
        }
        :host([in-dialog]) .wrap {
          height: 100%;
          min-height: 0;
        }
        .views {
          flex: 0 0 auto;
          padding: var(--hax-ui-gap-lg) var(--hax-ui-gap-lg) 0;
        }
        .views .hax-ui-seg button {
          gap: var(--hax-ui-gap);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        /* a phone: the icon sits over its word and long words wrap, so
           every label is read in full */
        @media (max-width: 600px) {
          .views {
            padding: var(--hax-ui-gap) var(--hax-ui-gap) 0;
          }
          .views .hax-ui-seg button {
            flex-direction: column;
            white-space: normal;
            text-align: center;
            line-height: 1.2;
            height: auto;
            min-height: var(--ddd-spacing-10);
            padding-block: var(--hax-ui-gap);
          }
        }
        .panel {
          flex: 1 1 auto;
          display: flex;
          flex-direction: column;
          min-height: 0;
          padding-top: var(--hax-ui-gap);
        }
        .panel > * {
          flex: 1 1 auto;
          min-height: 0;
          height: auto;
        }
        .panel[hidden] {
          display: none;
        }
        .panel > .language {
          flex: 0 0 auto;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: var(--hax-ui-gap-lg);
          padding: var(--hax-ui-gap-lg);
          /* room for the picker's list inside the dialog */
          min-height: 420px;
          box-sizing: border-box;
        }
        .language p {
          margin: var(--ddd-spacing-0);
          max-width: 60ch;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.45;
        }
        .language haxcms-language-picker {
          width: 100%;
          max-width: 420px;
          --haxcms-language-picker-font-size: var(--hax-ui-admin-font-size);
          --haxcms-language-picker-option-font-size: var(
            --hax-ui-admin-font-size
          );
          --haxcms-language-picker-label-size: var(--hax-ui-admin-font-size);
          --haxcms-language-picker-input-height: var(--hax-ui-field-height);
          --haxcms-language-picker-border: 1px solid;
          --haxcms-language-picker-border-color: var(--hax-ui-line-strong);
          --haxcms-language-picker-radius: var(--hax-ui-radius);
        }
      `,
    ];
  }
  render() {
    const icons = {
      character: HaxUiAdminIcons.author,
      signin: HaxUiAdminIcons.key,
      privacy: HaxUiAdminIcons.lock,
      language: HaxUiAdminIcons.language,
      saved: HaxUiAdminIcons.advanced,
    };
    const labels = {
      character: this.t.character,
      signin: this.t.signIn,
      privacy: this.t.privacy,
      language: this.t.language,
      saved: this.t.savedOnThisBrowser,
    };
    return html`<div class="wrap">
      <div class="views">
        <div
          class="hax-ui-seg fill"
          role="group"
          aria-label="${this.t.views}"
          @keydown="${this._onSegKeydown}"
        >
          ${this.views.map(
            (v) =>
              html`<button
                type="button"
                id="show-${v}"
                aria-pressed="${this.view === v ? "true" : "false"}"
                aria-controls="panel-${v}"
                tabindex="${this.view === v ? "0" : "-1"}"
                @click="${() => this._show(v)}"
              >
                <simple-icon-lite
                  icon="${icons[v]}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${labels[v]}
              </button>`,
          )}
        </div>
      </div>
      ${this.views.map(
        (v) =>
          html`<div
            class="panel"
            id="panel-${v}"
            role="region"
            aria-label="${labels[v]}"
            ?hidden="${this.view !== v}"
          >
            ${this._loaded[v] ? this._renderView(v) : ""}
          </div>`,
      )}
    </div>`;
  }
  // the picked language applies as soon as it is picked, like every setting
  // here; app-hax listens for it (lib/v2/workbench-language.js)
  _pickLanguage(e) {
    const code = e.detail.value || "";
    if (code === (this._language || "")) {
      return;
    }
    writePreference("hax.language", code);
    this._languageSaid = code
      ? this.t.languageSaved.replace("{language}", () => languageName(code))
      : this.t.languageSavedBrowser;
  }
  _useBrowserLanguage() {
    clearPreference("hax.language");
    this._languageSaid = this.t.languageSavedBrowser;
    this.updateComplete.then(() => {
      const input = this.shadowRoot.querySelector("haxcms-language-picker");
      if (input && input.shadowRoot) {
        input.shadowRoot.querySelector("input").focus();
      }
    });
  }
  _renderLanguage() {
    return html`<div class="language">
      <p>${this.t.languageHelp}</p>
      <haxcms-language-picker
        name="workbench-language"
        label="${this.t.workbenchLanguage}"
        include-regions="none"
        popular-first
        .value="${this._language || ""}"
        @value-changed="${this._pickLanguage}"
      ></haxcms-language-picker>
      ${
        this._language
          ? html`<button
              type="button"
              class="hax-ui-btn"
              data-testid="haxcms-my-settings-browser-language"
              @click="${this._useBrowserLanguage}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.refresh}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.useBrowserLanguage}
            </button>`
          : html`<p>${this.t.languageFollowing}</p>`
      }
      <p role="status">${this._languageSaid || ""}</p>
    </div>`;
  }
  _renderView(view) {
    if (view === "character") {
      return this._builder || "";
    }
    if (view === "signin") {
      return html`<haxcms-sign-in-settings
        ?in-dialog="${this.inDialog}"
        .assurance="${this._signIn}"
        @haxcms-sign-in-settings-saved="${(e) =>
          this._done(e.detail.message, { keepOpen: !e.detail.close })}"
      ></haxcms-sign-in-settings>`;
    }
    if (view === "privacy") {
      return html`<privacy-choices
        ?in-dialog="${this.inDialog}"
        .confirmWithdraw="${() => this._confirmWithdraw()}"
        @privacy-choices-withdrawn="${() =>
          this._done(this.t.privacyWithdrawn, { keepOpen: true })}"
      ></privacy-choices>`;
    }
    if (view === "language") {
      return this._renderLanguage();
    }
    return html`<haxcms-browser-settings
      ?in-dialog="${this.inDialog}"
      .omitGroups="${["privacy"]}"
      @haxcms-browser-settings-cleared="${() =>
        this._done(this.t.settingsCleared)}"
    ></haxcms-browser-settings>`;
  }
}
if (!globalThis.customElements.get(HaxcmsMySettings.tag)) {
  globalThis.customElements.define(HaxcmsMySettings.tag, HaxcmsMySettings);
}

/**
 * Open My Settings in a dialog (the user menu and Merlin, on the dashboard
 * and in the editor)
 * @param {EventTarget} origin what opened it; focus returns there
 * @param {object} options { title, view: one of MY_SETTINGS_VIEWS,
 *   userName, avatarCode (the Character view is theirs), saveLabel,
 *   cancelLabel, styles: extra dialog styles (the editor passes its site
 *   admin frame) }
 * @returns {Promise<HaxcmsMySettings>}
 */
export async function openMySettings(origin, options = {}) {
  await import("@haxtheweb/simple-modal/simple-modal.js");
  const el = globalThis.document.createElement(HaxcmsMySettings.tag);
  el.inDialog = true;
  el.userName = options.userName || "";
  el.avatarCode = options.avatarCode || "";
  if (options.saveLabel) {
    el.t = { ...el.t, save: options.saveLabel };
  }
  if (options.cancelLabel) {
    el.t = { ...el.t, cancel: options.cancelLabel };
  }
  if (MY_SETTINGS_VIEWS.includes(options.view)) {
    el.view = options.view;
  }
  const gap = "clamp(0px, 2vw - 8px, 32px)";
  // focus goes back to the user menu button it was opened from, not to the
  // page host (which can't take focus, so it fell to the body)
  const toggle =
    origin && origin.shadowRoot
      ? origin.shadowRoot.querySelector("app-hax-user-menu-toggle")
      : null;
  const returnTo =
    (toggle &&
      toggle.shadowRoot &&
      toggle.shadowRoot.querySelector("button")) ||
    origin;
  (origin || globalThis).dispatchEvent(
    new CustomEvent("simple-modal-show", {
      bubbles: true,
      composed: true,
      cancelable: false,
      detail: {
        title: options.title || el.t.mySettings,
        titleIcon: HaxUiAdminIcons.advanced,
        elements: { content: el },
        invokedBy: returnTo,
        clone: false,
        modal: true,
        showClose: true,
        styles: {
          ...HaxUiDialogTitlebar,
          "--simple-modal-container-padding": "0",
          "--simple-modal-content-padding": "0",
          "--simple-modal-content-container-background":
            "var(--hax-ui-surface, light-dark(var(--ddd-theme-default-white), var(--ddd-theme-default-coalyGray)))",
          ...(options.styles || {}),
          // room for the character builder, whoever's frame it is in: full
          // screen on a phone, up to 1100 x 820 on a desktop
          "--simple-modal-width": `min(1100px, calc(100vw - 2 * ${gap}))`,
          "--simple-modal-max-width": "1100px",
          "--simple-modal-height": `min(820px, calc(100dvh - 2 * ${gap}))`,
          "--simple-modal-max-height": "820px",
          "--simple-modal-z-index": "100000000",
        },
      },
    }),
  );
  return el;
}
