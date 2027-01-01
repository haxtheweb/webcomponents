/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminStyles } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { haxcmsApiMessage } from "../utils/HAXCMSApiMessages.js";
import * as account from "../utils/haxcms-account.js";

/**
 * `haxcms-sign-in-settings`
 * How the signed-in person signs in: change their password, and add, rename
 * or remove passkeys (My Settings: Sign-in; haxtheweb/issues#3505). The
 * backend asks for a fresh sign-in check where one is needed and the
 * "Confirm it's you" dialog answers it, so this never asks for the current
 * password itself.
 *
 * @element haxcms-sign-in-settings
 * @fires haxcms-sign-in-settings-saved { message, close }: something was
 *   changed; `close` when nothing is left to do here (a new password)
 */
export class HAXCMSSignInSettings extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "haxcms-sign-in-settings";
  }
  constructor() {
    super();
    this.t = {
      password: "Password",
      passwordHelp:
        "Use at least {count} characters. A few words you will remember work well.",
      newPassword: "New password",
      repeatPassword: "New password again",
      changePassword: "Change password",
      changing: "Changing",
      passwordShort: "Use at least {count} characters.",
      passwordDiffers: "The two new passwords are not the same.",
      passwordChanged: "Password changed. Every other browser was signed out.",
      passwordElsewhere:
        "Your password is set where HAX is hosted, so it is changed there.",
      email: "Email address",
      emailHelp:
        "With a confirmed address, the sign-in screen can email you a one-time link. Use it when you forget your password or are away from your passkey.",
      emailNotReady:
        "HAX can't send email yet. Set that up under System Settings, Email.",
      emailNow: "Sign-in links go to {email}.",
      emailPending:
        "We sent a six-digit code to {email}. Enter it here to confirm the address.",
      newEmail: "New email address",
      sendCode: "Send a code",
      sending: "Sending",
      code: "Code",
      confirmEmail: "Confirm address",
      emailConfirmed: "Email address confirmed.",
      removeEmail: "Remove address",
      emailRemoved: "Email address removed.",
      passkeys: "Passkeys",
      passkeysHelp:
        "A passkey is your fingerprint, face or device PIN. Once you add one, HAX asks for it instead of your password when it needs to confirm it's you.",
      passkeysAway:
        "Without a device that has your passkey, sign in with a one-time link: by email if you confirmed an address above, or from whoever runs this server. For 15 minutes after that you can change your password and passkeys here.",
      passkeysUnavailable:
        "Passkeys need a secure address with a domain name (https), so they can't be added here.",
      noPasskeys: "No passkeys yet.",
      passkeyName: "Name this passkey",
      passkeyNamePlaceholder: "Work laptop",
      addPasskey: "Add a passkey",
      adding: "Adding",
      passkeyAdded: "Passkey added.",
      passkeyCancelled: "No passkey was added.",
      added: "Added {date}",
      lastUsed: "Last used {date}",
      neverUsed: "Not used yet",
      worksAt: "Only works at {host}",
      rename: "Rename",
      renameNamed: "Rename {name}",
      saveName: "Save name",
      cancel: "Cancel",
      passkeyRenamed: "Passkey renamed.",
      remove: "Remove",
      removeNamed: "Remove {name}",
      removeTitle: "Remove {name}?",
      removeMessage: "HAX won't accept this passkey any more.",
      removeLastMessage:
        "This is your last passkey. HAX goes back to asking for your password.",
      passkeyRemoved: "Passkey removed.",
      recovery:
        "You signed in with a one-time link. For 15 minutes after that you can change your password and passkeys without confirming it's you.",
      failed: "That could not be done. Try again.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-sign-in-settings.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.inDialog = false;
    this.assurance = null;
    /** the requests; a stand-in in tests */
    this.account = account;
    this._passkeys = [];
    this._busy = "";
    this._password = "";
    this._repeat = "";
    this._name = "";
    this._renaming = "";
    this._newName = "";
    this._email = null;
    this._newEmail = "";
    this._code = "";
    this._problem = null;
  }
  static get properties() {
    return {
      ...super.properties,
      /** drawn as a dialog's body: it scrolls inside */
      inDialog: { type: Boolean, reflect: true, attribute: "in-dialog" },
      /** what the backend says this account can do (accountAssurance) */
      assurance: { type: Object },
      account: { attribute: false },
      _passkeys: { state: true },
      _busy: { state: true },
      _password: { state: true },
      _repeat: { state: true },
      _name: { state: true },
      _renaming: { state: true },
      _newName: { state: true },
      /** { email, pending, mailReady }; null on a backend without it */
      _email: { state: true },
      _newEmail: { state: true },
      _code: { state: true },
      /** { at: "password" | "email" | "passkeys", text } */
      _problem: { state: true },
    };
  }
  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminStyles,
      css`
        :host {
          display: block;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
        }
        :host([in-dialog]) {
          overflow-y: auto;
        }
        .wrap {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-6);
          padding: var(--ddd-spacing-4) var(--ddd-spacing-5);
        }
        section {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: var(--ddd-spacing-3);
        }
        section + section {
          border-top: 1px solid var(--hax-ui-line);
          padding-top: var(--ddd-spacing-5);
        }
        h3 {
          margin: 0;
          font-size: var(--ddd-font-size-4xs, 16px);
          font-weight: var(--ddd-font-weight-bold);
        }
        p {
          margin: 0;
          max-width: 60ch;
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.45;
          color: var(--hax-ui-text-muted);
        }
        .note,
        .problem {
          display: flex;
          align-items: flex-start;
          gap: var(--hax-ui-gap);
          color: var(--hax-ui-text);
        }
        .problem {
          color: var(--hax-ui-danger);
          font-weight: var(--ddd-font-weight-bold);
        }
        .note simple-icon-lite,
        .problem simple-icon-lite {
          flex: none;
          --simple-icon-width: var(--ddd-icon-4xs, 20px);
          --simple-icon-height: var(--ddd-icon-4xs, 20px);
        }
        form {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: var(--ddd-spacing-3);
          width: 100%;
        }
        simple-fields-field {
          width: 100%;
          max-width: 420px;
        }
        ul {
          list-style: none;
          margin: 0;
          padding: 0;
          width: 100%;
        }
        li {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-3);
          padding: var(--ddd-spacing-3) 0;
          border-bottom: 1px solid var(--hax-ui-line);
        }
        li .about {
          flex: 1 1 220px;
          min-width: 0;
          overflow-wrap: anywhere;
        }
        li .about strong {
          display: block;
          font-size: var(--hax-ui-admin-font-size);
        }
        li .about span {
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        li form {
          flex: 1 1 100%;
        }
        .acts {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
        }
      `,
    ];
  }
  firstUpdated(changed) {
    if (super.firstUpdated) {
      super.firstUpdated(changed);
    }
    this.__loading = this.refresh(true);
  }
  /**
   * Ask the backend again what this account has.
   * @param {boolean} first My Settings has just asked and handed its answer
   *   over, so the first time only asks what is still unknown
   */
  async refresh(first = false) {
    if (!first || !this.assurance) {
      const said = await this.account.accountAssurance();
      if (said.status === 200) {
        this.assurance = said.data;
      }
    }
    const email = await this.account.accountEmail();
    this._email = email.status === 200 ? email.data : null;
    // the address given while installing, to confirm or change
    if (this._email && !this._email.pending && this._newEmail === "") {
      this._newEmail = this._email.suggested || "";
    }
    const list = await this.account.listPasskeys();
    if (list.status === 200) {
      this._show(list);
    }
  }
  _show(answer) {
    this._passkeys = Array.isArray(answer.data.passkeys)
      ? answer.data.passkeys
      : [];
  }
  get _minLength() {
    return Number(this.assurance?.passwordMinLength) || 12;
  }
  _fill(text, values) {
    return Object.entries(values).reduce(
      (out, [k, v]) => out.replace(`{${k}}`, () => v),
      text,
    );
  }
  _date(ms) {
    return new Intl.DateTimeFormat(
      globalThis.document.documentElement.lang || undefined,
      { dateStyle: "medium" },
    ).format(new Date(ms));
  }
  _fail(at, answer) {
    this._problem = {
      at,
      text: haxcmsApiMessage(answer, this.t.failed),
    };
  }
  _saved(message, close = false) {
    this.dispatchEvent(
      new CustomEvent("haxcms-sign-in-settings-saved", {
        bubbles: true,
        composed: true,
        detail: { message, close },
      }),
    );
  }
  // the person said no to "Confirm it's you": nothing happened, nothing to say
  _declined(answer) {
    return answer.status === 403 && answer.code === "REAUTH_REQUIRED";
  }
  async _focus(selector) {
    await this.updateComplete;
    const el = this.shadowRoot.querySelector(selector);
    const target = el ? el.field || el : null;
    if (target) {
      target.focus();
    }
  }
  async _changePassword(e) {
    e.preventDefault();
    if (this._busy) {
      return;
    }
    this._problem = null;
    const wrong =
      Array.from(this._password).length < this._minLength
        ? [
            this._fill(this.t.passwordShort, { count: this._minLength }),
            "#new-password",
          ]
        : this._password !== this._repeat
          ? [this.t.passwordDiffers, "#repeat-password"]
          : null;
    if (wrong) {
      this._problem = { at: "password", text: wrong[0] };
      await this._focus(wrong[1]);
      return;
    }
    this._busy = "password";
    const answer = await this.account.changePassword(this._password);
    this._busy = "";
    if (answer.status === 200) {
      this._password = "";
      this._repeat = "";
      this._saved(this.t.passwordChanged, true);
    } else if (!this._declined(answer)) {
      this._fail("password", answer);
    }
  }
  // one step with the address: ask, then show where it got to
  async _emailStep(busy, ask, message, focus) {
    if (this._busy) {
      return;
    }
    this._problem = null;
    this._busy = busy;
    const answer = await ask();
    this._busy = "";
    if (answer.status === 200) {
      this._email = answer.data;
      this._newEmail = "";
      this._code = "";
      // the workbench's bell may have been asking for this
      globalThis.dispatchEvent(
        new CustomEvent("app-hax-notifications-refresh"),
      );
      if (message) {
        this._saved(message);
      }
      await this._focus(focus);
    } else if (!this._declined(answer)) {
      this._fail("email", answer);
    }
  }
  _sendCode(e) {
    e.preventDefault();
    return this._emailStep(
      "email",
      () => this.account.setEmail(this._newEmail.trim()),
      "",
      "#email-code",
    );
  }
  _confirmEmail(e) {
    e.preventDefault();
    return this._emailStep(
      "code",
      () => this.account.confirmEmail(this._code),
      this.t.emailConfirmed,
      "#new-email",
    );
  }
  _removeEmail() {
    return this._emailStep(
      "remove-email",
      () => this.account.removeEmail(),
      this.t.emailRemoved,
      "#new-email",
    );
  }
  async _addPasskey(e) {
    e.preventDefault();
    if (this._busy) {
      return;
    }
    this._problem = null;
    this._busy = "add";
    const answer = await this.account.addPasskey(this._name.trim());
    this._busy = "";
    if (answer.status === 200) {
      this._name = "";
      await this.refresh();
      this._saved(this.t.passkeyAdded);
    } else if (answer.cancelled) {
      this._problem = { at: "passkeys", text: this.t.passkeyCancelled };
    } else if (!this._declined(answer)) {
      this._fail("passkeys", answer);
    }
    await this._focus("#add-passkey");
  }
  async _startRename(passkey) {
    this._renaming = passkey.id;
    this._newName = passkey.name;
    await this._focus("#rename-passkey");
  }
  async _endRename(id) {
    this._renaming = "";
    await this.updateComplete;
    const button = Array.from(
      this.shadowRoot.querySelectorAll("button.rename"),
    ).find((b) => b.dataset.id === id);
    if (button) {
      button.focus();
    }
  }
  async _rename(e, passkey) {
    e.preventDefault();
    this._problem = null;
    const answer = await this.account.renamePasskey(
      passkey.id,
      this._newName.trim(),
    );
    if (answer.status !== 200) {
      this._fail("passkeys", answer);
      return;
    }
    await this.refresh();
    await this._endRename(passkey.id);
    this._saved(this.t.passkeyRenamed);
  }
  async _remove(passkey) {
    this._problem = null;
    const { adminConfirm } = await import("../admin/haxcms-admin-confirm.js");
    const sure = await adminConfirm({
      title: this._fill(this.t.removeTitle, { name: passkey.name }),
      message:
        this._passkeys.length === 1
          ? this.t.removeLastMessage
          : this.t.removeMessage,
      confirmLabel: this.t.remove,
      cancelLabel: this.t.cancel,
      danger: true,
    });
    if (!sure) {
      return;
    }
    const answer = await this.account.removePasskey(passkey.id);
    if (answer.status === 200) {
      await this.refresh();
      this._saved(this.t.passkeyRemoved);
      await this._focus("button.remove, #add-passkey");
    } else if (!this._declined(answer)) {
      this._fail("passkeys", answer);
    }
  }
  _icon(name) {
    return html`<simple-icon-lite
      icon="${HaxUiAdminIcons[name]}"
      aria-hidden="true"
    ></simple-icon-lite>`;
  }
  _renderProblem(at) {
    return this._problem && this._problem.at === at
      ? html`<p class="problem" role="alert">
          ${this._icon("error")}<span>${this._problem.text}</span>
        </p>`
      : nothing;
  }
  // a text field; Enter in it sends its form
  _field(id, label, value, set, extra = {}) {
    return html`<simple-fields-field
      id="${id}"
      class="hax-ui-simple-field"
      stacked
      type="${extra.type || "text"}"
      autocomplete="${extra.autocomplete || "off"}"
      placeholder="${extra.placeholder || nothing}"
      maxlength="${extra.maxlength || nothing}"
      label="${label}"
      ?required="${extra.required}"
      ?disabled="${this._busy !== ""}"
      .value="${value}"
      @value-changed="${(e) =>
        set(typeof e.detail?.value === "string" ? e.detail.value : "")}"
      @keydown="${(e) => {
        if (e.key === "Enter" && !e.isComposing) {
          e.preventDefault();
          e.currentTarget.closest("form").requestSubmit();
        }
      }}"
    ></simple-fields-field>`;
  }
  _renderPassword() {
    return html`<section aria-labelledby="password-heading">
      <h3 id="password-heading">${this.t.password}</h3>
      ${
        this.assurance.passwordChangeable
          ? html`<p>
                ${this._fill(this.t.passwordHelp, { count: this._minLength })}
              </p>
              <form @submit="${this._changePassword}">
                ${this._renderProblem("password")}
                ${this._field(
                  "new-password",
                  this.t.newPassword,
                  this._password,
                  (v) => (this._password = v),
                  {
                    type: "password",
                    autocomplete: "new-password",
                    required: true,
                  },
                )}
                ${this._field(
                  "repeat-password",
                  this.t.repeatPassword,
                  this._repeat,
                  (v) => (this._repeat = v),
                  {
                    type: "password",
                    autocomplete: "new-password",
                    required: true,
                  },
                )}
                <button
                  type="submit"
                  class="hax-ui-btn primary"
                  data-testid="haxcms-sign-in-settings-change-password"
                  ?disabled="${this._busy !== ""}"
                >
                  ${this._icon("lock")}
                  ${
                    this._busy === "password"
                      ? this.t.changing
                      : this.t.changePassword
                  }
                </button>
              </form>`
          : html`<p>${this.t.passwordElsewhere}</p>`
      }
    </section>`;
  }
  _renderEmail() {
    const { email, pending, mailReady } = this._email;
    return html`<section aria-labelledby="email-heading">
      <h3 id="email-heading">${this.t.email}</h3>
      <p>${this.t.emailHelp}</p>
      ${this._renderProblem("email")}
      ${
        email
          ? html`<p class="note">
                ${this._icon("check")}
                <span>${this._fill(this.t.emailNow, { email })}</span>
              </p>
              <button
                type="button"
                class="hax-ui-btn ghost"
                data-testid="haxcms-sign-in-settings-remove-email"
                ?disabled="${this._busy !== ""}"
                @click="${this._removeEmail}"
              >
                ${this._icon("delete")} ${this.t.removeEmail}
              </button>`
          : nothing
      }
      ${
        pending
          ? html`<form @submit="${this._confirmEmail}">
              <p role="status">
                ${this._fill(this.t.emailPending, { email: pending })}
              </p>
              ${this._field(
                "email-code",
                this.t.code,
                this._code,
                (v) => (this._code = v),
                { autocomplete: "one-time-code", maxlength: 7, required: true },
              )}
              <button
                type="submit"
                class="hax-ui-btn primary"
                data-testid="haxcms-sign-in-settings-confirm-email"
                ?disabled="${this._busy !== ""}"
              >
                ${this._icon("check")} ${this.t.confirmEmail}
              </button>
            </form>`
          : nothing
      }
      ${
        mailReady
          ? html`<form @submit="${this._sendCode}">
              ${this._field(
                "new-email",
                this.t.newEmail,
                this._newEmail,
                (v) => (this._newEmail = v),
                { autocomplete: "email", maxlength: 254, required: true },
              )}
              <button
                type="submit"
                class="hax-ui-btn"
                data-testid="haxcms-sign-in-settings-send-code"
                ?disabled="${this._busy !== ""}"
              >
                ${this._icon("enter")}
                ${this._busy === "email" ? this.t.sending : this.t.sendCode}
              </button>
            </form>`
          : html`<p>${this.t.emailNotReady}</p>`
      }
    </section>`;
  }
  _renderPasskey(passkey) {
    const facts = [
      this._fill(this.t.added, { date: this._date(passkey.createdAt) }),
      passkey.lastUsedAt
        ? this._fill(this.t.lastUsed, { date: this._date(passkey.lastUsedAt) })
        : this.t.neverUsed,
      passkey.worksHere
        ? ""
        : this._fill(this.t.worksAt, { host: passkey.host }),
    ].filter((f) => f !== "");
    if (this._renaming === passkey.id) {
      return html`<li>
        <form @submit="${(e) => this._rename(e, passkey)}">
          ${this._field(
            "rename-passkey",
            this.t.passkeyName,
            this._newName,
            (v) => (this._newName = v),
            { maxlength: 60, required: true },
          )}
          <div class="acts">
            <button
              type="submit"
              class="hax-ui-btn primary"
              data-testid="haxcms-sign-in-settings-save-name"
              ?disabled="${this._newName.trim() === ""}"
            >
              ${this._icon("check")} ${this.t.saveName}
            </button>
            <button
              type="button"
              class="hax-ui-btn ghost"
              data-testid="haxcms-sign-in-settings-cancel-name"
              @click="${() => this._endRename(passkey.id)}"
            >
              ${this._icon("close")} ${this.t.cancel}
            </button>
          </div>
        </form>
      </li>`;
    }
    return html`<li>
      <div class="about">
        <strong>${passkey.name}</strong>
        <span>${facts.join(" · ")}</span>
      </div>
      <div class="acts">
        <button
          type="button"
          class="hax-ui-btn ghost rename"
          data-id="${passkey.id}"
          data-testid="haxcms-sign-in-settings-rename"
          aria-label="${this._fill(this.t.renameNamed, { name: passkey.name })}"
          @click="${() => this._startRename(passkey)}"
        >
          ${this._icon("edit")} ${this.t.rename}
        </button>
        <button
          type="button"
          class="hax-ui-btn ghost remove"
          data-testid="haxcms-sign-in-settings-remove"
          aria-label="${this._fill(this.t.removeNamed, { name: passkey.name })}"
          @click="${() => this._remove(passkey)}"
        >
          ${this._icon("delete")} ${this.t.remove}
        </button>
      </div>
    </li>`;
  }
  _renderPasskeys() {
    const canAdd =
      this.assurance.passkeysAvailable && this.account.passkeysSupported();
    return html`<section aria-labelledby="passkeys-heading">
      <h3 id="passkeys-heading">${this.t.passkeys}</h3>
      <p>${this.t.passkeysHelp}</p>
      <p>${this.t.passkeysAway}</p>
      ${this._renderProblem("passkeys")}
      ${
        this._passkeys.length
          ? html`<ul aria-labelledby="passkeys-heading">
              ${this._passkeys.map((p) => this._renderPasskey(p))}
            </ul>`
          : html`<p>${this.t.noPasskeys}</p>`
      }
      ${
        canAdd
          ? html`<form @submit="${this._addPasskey}">
              ${this._field(
                "passkey-name",
                this.t.passkeyName,
                this._name,
                (v) => (this._name = v),
                { placeholder: this.t.passkeyNamePlaceholder, maxlength: 60 },
              )}
              <button
                type="submit"
                id="add-passkey"
                class="hax-ui-btn"
                data-testid="haxcms-sign-in-settings-add-passkey"
                ?disabled="${this._busy !== ""}"
              >
                ${this._icon("key")}
                ${this._busy === "add" ? this.t.adding : this.t.addPasskey}
              </button>
            </form>`
          : html`<p>${this.t.passkeysUnavailable}</p>`
      }
    </section>`;
  }
  render() {
    if (!this.assurance) {
      return nothing;
    }
    const methods = this.assurance.methods || [];
    return html`<div class="wrap">
      ${
        methods.includes("recovery")
          ? html`<p class="note">
              ${this._icon("info")}<span>${this.t.recovery}</span>
            </p>`
          : nothing
      }
      ${this._renderPassword()} ${this._email ? this._renderEmail() : nothing}
      ${this._renderPasskeys()}
    </div>`;
  }
}
if (!globalThis.customElements.get(HAXCMSSignInSettings.tag)) {
  globalThis.customElements.define(
    HAXCMSSignInSettings.tag,
    HAXCMSSignInSettings,
  );
}
