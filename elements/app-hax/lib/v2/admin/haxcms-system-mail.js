/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { haxcmsApiMessage } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSApiMessages.js";
import { withReauthentication } from "@haxtheweb/haxcms-elements/lib/core/utils/haxcms-reauthentication.js";
import { fetchAppHAXAccount } from "../app-hax-system-api-registry.js";

const PATH = "configuration/mail";
const FIELDS = [
  "transport",
  "host",
  "port",
  "security",
  "username",
  "password",
  "fromAddress",
  "fromName",
  "replyTo",
  "address",
];

// what the list calls the mail server; the backend's word for it is ""
const SMTP = "smtp";

/**
 * `haxcms-system-mail`
 * System Settings: Email. The SMTP server HAXcms sends mail through, or the
 * plugin that sends instead where one is on that can, and a test message
 * (haxtheweb/issues#3579). The backend checks every field, asks
 * for a fresh sign-in check before it changes anything, and never sends the
 * password back: the field stays empty and says one is saved.
 *
 * @element haxcms-system-mail
 */
export class HAXCMSSystemMail extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-system-mail";
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      intro:
        "HAX sends email through an SMTP server you already have, from your organization or a mail provider. It is used for sign-in links and by plugins that send mail. Nothing is sent until this is set up.",
      ready: "Email is set up.",
      notReady: "Email is not set up.",
      unavailable:
        "Email can't be set up here. Whoever hosts this HAX decides that.",
      loading: "Loading",
      transport: "Send through",
      transportSmtp: "A mail server (SMTP)",
      transportHelp: "The plugin's key and other settings are under Plugins.",
      transportOff:
        "The plugin that sent email is turned off, so nothing is sent. Turn it on, or choose another way.",
      server: "Mail server",
      host: "Server",
      port: "Port",
      security: "Security",
      securityStarttls: "STARTTLS (usually port 587)",
      securityTls: "TLS (usually port 465)",
      securityNone: "None (only for a server that needs no password)",
      username: "User name",
      usernameHelp: "Leave empty if the server does not ask for one.",
      password: "Password",
      passwordSaved: "Saved. Leave empty to keep it.",
      message: "Who it comes from",
      fromAddress: "From address",
      fromName: "From name",
      replyTo: "Reply-to address (optional)",
      address: "Address of this HAX",
      addressHelp: "Links in messages start with this.",
      save: "Save",
      saving: "Saving",
      saved: "Email settings saved.",
      test: "Send a test",
      testing: "Sending",
      testHelp: "A test goes to {address}.",
      tested: "Sent to {address}. Check that it arrived.",
      turnOff: "Turn off email",
      turnOffTitle: "Turn off email?",
      turnOffMessage:
        "HAX forgets the server and its password, and sign-in links are no longer sent.",
      turnedOff: "Email is turned off.",
      cancel: "Cancel",
      failed: "That could not be done. Try again.",
      wrong_transport: "Choose one from the list.",
      wrong_host: "Enter the server's name, such as smtp.example.com.",
      wrong_port: "Enter a port between 1 and 65535.",
      wrong_security:
        "Choose STARTTLS or TLS. A password is never sent without one.",
      wrong_username: "That user name can't be used.",
      wrong_password: "Enter the password for this server and user name.",
      wrong_fromAddress: "Enter one email address.",
      wrong_fromName: "That name can't be used.",
      wrong_replyTo: "Enter one email address, or leave this empty.",
      wrong_address: "Enter an address that starts with https:// or http://.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/haxcms-system-mail.en.json", import.meta.url)
          .href + "/../",
    });
    /** makes a request; a stand-in in tests */
    this.request = fetchAppHAXAccount;
    this._saved = null;
    this._values = {};
    this._state = "loading";
    this._busy = "";
    this._wrong = "";
    this._note = null;
  }
  static get properties() {
    return {
      request: { attribute: false },
      /** what the backend has saved */
      _saved: { state: true },
      /** what is in the fields */
      _values: { state: true },
      /** loading | here | unavailable */
      _state: { state: true },
      /** save | test | off, while it runs */
      _busy: { state: true },
      /** the field the backend said is wrong */
      _wrong: { state: true },
      /** { tone: "good" | "bad", text } */
      _note: { state: true },
    };
  }
  static get styles() {
    return [
      ...HaxUiAdminStyles,
      css`
        :host {
          display: block;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        form,
        section {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-4);
          max-width: 560px;
        }
        form {
          gap: var(--ddd-spacing-6);
        }
        h3,
        p {
          margin: 0;
        }
        h3 {
          font-size: var(--ddd-font-size-4xs, 16px);
          font-weight: var(--ddd-font-weight-bold);
        }
        p {
          line-height: 1.45;
          color: var(--hax-ui-text-muted);
        }
        .note {
          display: flex;
          align-items: flex-start;
          gap: var(--hax-ui-gap);
          color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-bold);
        }
        .note.bad {
          color: var(--hax-ui-danger);
        }
        .note simple-icon-lite {
          flex: none;
          --simple-icon-width: var(--ddd-icon-4xs, 20px);
          --simple-icon-height: var(--ddd-icon-4xs, 20px);
        }
        simple-fields-field {
          width: 100%;
        }
        .pair {
          display: grid;
          grid-template-columns: 2fr 1fr;
          gap: var(--ddd-spacing-4);
          align-items: start;
        }
        .acts {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
        }
        @media (max-width: 600px) {
          .pair {
            grid-template-columns: 1fr;
          }
        }
      `,
    ];
  }
  firstUpdated(changed) {
    if (super.firstUpdated) {
      super.firstUpdated(changed);
    }
    this.__loading = this._load();
  }
  async _load() {
    const answer = await this.request("GET", PATH);
    if (answer.status === 200) {
      this._take(answer.data);
      this._state = "here";
    } else {
      this._state = "unavailable";
    }
  }
  _take(data) {
    this._saved = data;
    this._values = {
      ...Object.fromEntries(FIELDS.map((f) => [f, data[f] ?? ""])),
      transport: data.transport || SMTP,
      port: String(data.port || 587),
      security: data.security || "starttls",
      password: "",
      address: data.address || this._thisAddress(),
    };
  }
  // where this HAX answers, as the browser sees it: a start, to be checked
  _thisAddress() {
    const base = globalThis.appSettings?.systemApiBasePath || "";
    return (
      globalThis.location.origin +
      (base.replace(/system\/api(\/v1)?\/?$/, "") || "/")
    );
  }
  /** whether a plugin sends, by what is in the fields */
  get _plugin() {
    return this._values.transport !== SMTP;
  }
  // the mail server, and each plugin that can send; the one that was picked
  // stays in the list when it is off
  _transports() {
    const plugins = (this._saved.transports || []).map(({ id, title }) => ({
      value: id,
      text: title,
    }));
    const picked = this._saved.transport;
    if (picked && !plugins.some(({ value }) => value === picked)) {
      plugins.push({ value: picked, text: picked });
    }
    return plugins.length
      ? [{ value: SMTP, text: this.t.transportSmtp }, ...plugins]
      : [];
  }
  _isOff() {
    const picked = this._values.transport;
    return (
      this._plugin &&
      !(this._saved.transports || []).some(({ id }) => id === picked)
    );
  }
  _set(field, value) {
    this._values = { ...this._values, [field]: value };
    if (this._wrong === field) {
      this._wrong = "";
    }
  }
  _say(tone, text) {
    this._note = { tone, text };
  }
  async _run(what, work) {
    if (this._busy) {
      return;
    }
    this._busy = what;
    this._note = null;
    this._wrong = "";
    try {
      await work();
    } finally {
      this._busy = "";
    }
  }
  // the person said no to "Confirm it's you": nothing happened
  _declined(answer) {
    return answer.status === 403 && answer.code === "REAUTH_REQUIRED";
  }
  _fail(answer) {
    if (!this._declined(answer)) {
      this._say("bad", haxcmsApiMessage(answer, this.t.failed));
    }
  }
  _save(e) {
    e.preventDefault();
    return this._run("save", async () => {
      const mailSettings = {
        ...this._values,
        transport: this._plugin ? this._values.transport : "",
        port: Number(this._values.port) || 0,
      };
      if (mailSettings.password === "") {
        delete mailSettings.password;
      }
      const answer = await withReauthentication((nonce) =>
        this.request("PATCH", PATH, { mailSettings }, nonce),
      );
      if (answer.status === 200) {
        this._take(answer.data);
        this._say("good", this.t.saved);
        return;
      }
      const field = answer.data?.field;
      if (answer.status === 400 && FIELDS.includes(field)) {
        this._wrong = field;
        // a field that is off can't take focus
        this._busy = "";
        await this.updateComplete;
        const el = this.shadowRoot.querySelector(`#mail-${field}`);
        (el.field || el).focus();
        return;
      }
      this._fail(answer);
    });
  }
  _test() {
    return this._run("test", async () => {
      const answer = await this.request("POST", `${PATH}/test`, {});
      if (answer.status === 200) {
        this._say(
          "good",
          this.t.tested.replace("{address}", () => answer.data.sentTo),
        );
      } else {
        this._fail(answer);
      }
    });
  }
  async _turnOff() {
    const { adminConfirm } =
      await import("@haxtheweb/haxcms-elements/lib/core/admin/haxcms-admin-confirm.js");
    const sure = await adminConfirm({
      title: this.t.turnOffTitle,
      message: this.t.turnOffMessage,
      confirmLabel: this.t.turnOff,
      cancelLabel: this.t.cancel,
      danger: true,
    });
    if (!sure) {
      return;
    }
    await this._run("off", async () => {
      const answer = await withReauthentication((nonce) =>
        this.request("DELETE", PATH, undefined, nonce),
      );
      if (answer.status === 200) {
        this._take(answer.data);
        this._say("good", this.t.turnedOff);
      } else {
        this._fail(answer);
      }
    });
  }
  _icon(name) {
    return html`<simple-icon-lite
      icon="${HaxUiAdminIcons[name]}"
      aria-hidden="true"
    ></simple-icon-lite>`;
  }
  _field(field, extra = {}) {
    const wrong = this._wrong === field;
    return html`<simple-fields-field
      id="mail-${field}"
      class="hax-ui-simple-field"
      stacked
      type="${extra.type || "text"}"
      autocomplete="${extra.autocomplete || "off"}"
      label="${this.t[field]}"
      description="${extra.help || nothing}"
      ?required="${extra.required}"
      ?error="${wrong}"
      .errorMessage="${wrong ? this.t[`wrong_${field}`] : ""}"
      ?disabled="${this._busy !== ""}"
      .itemsList="${extra.items || []}"
      .value="${this._values[field]}"
      @value-changed="${(e) =>
        this._set(field, e.detail?.value == null ? "" : `${e.detail.value}`)}"
      @keydown="${(e) => {
        if (e.key === "Enter" && !e.isComposing && !extra.items) {
          e.preventDefault();
          e.currentTarget.closest("form").requestSubmit();
        }
      }}"
    ></simple-fields-field>`;
  }
  _server() {
    return html`<section aria-labelledby="server-heading">
      <h3 id="server-heading">${this.t.server}</h3>
      <div class="pair">
        ${this._field("host", { required: true })}
        ${this._field("port", { required: true })}
      </div>
      ${this._field("security", {
        type: "select",
        items: [
          { value: "starttls", text: this.t.securityStarttls },
          { value: "tls", text: this.t.securityTls },
          { value: "none", text: this.t.securityNone },
        ],
      })}
      ${this._field("username", { help: this.t.usernameHelp })}
      ${this._field("password", {
        type: "password",
        autocomplete: "new-password",
        help: this._saved.hasPassword ? this.t.passwordSaved : "",
      })}
    </section>`;
  }
  render() {
    if (this._state === "loading") {
      return html`<p role="status">${this.t.loading}</p>`;
    }
    if (this._state === "unavailable") {
      return html`<p>${this.t.unavailable}</p>`;
    }
    const ready = this._saved.ready;
    const transports = this._transports();
    return html`<form @submit="${this._save}">
      <section>
        <p>${this.t.intro}</p>
        <p class="note">
          ${this._icon(ready ? "check" : "info")}
          <span>${ready ? this.t.ready : this.t.notReady}</span>
        </p>
        ${
          transports.length
            ? this._field("transport", {
                type: "select",
                items: transports,
                help: this._isOff()
                  ? this.t.transportOff
                  : this._plugin
                    ? this.t.transportHelp
                    : "",
              })
            : nothing
        }
      </section>
      ${this._plugin ? nothing : this._server()}
      <section aria-labelledby="message-heading">
        <h3 id="message-heading">${this.t.message}</h3>
        ${this._field("fromAddress", { required: true })}
        ${this._field("fromName")} ${this._field("replyTo")}
        ${this._field("address", {
          required: true,
          help: this.t.addressHelp,
        })}
      </section>
      <section>
        ${
          this._note
            ? html`<p
                class="note ${this._note.tone}"
                role="${this._note.tone === "bad" ? "alert" : "status"}"
              >
                ${this._icon(this._note.tone === "bad" ? "error" : "check")}
                <span>${this._note.text}</span>
              </p>`
            : nothing
        }
        <div class="acts">
          <button
            type="submit"
            class="hax-ui-btn primary"
            data-testid="haxcms-system-mail-save"
            ?disabled="${this._busy !== ""}"
          >
            ${this._icon("check")}
            ${this._busy === "save" ? this.t.saving : this.t.save}
          </button>
          ${
            ready
              ? html`<button
                    type="button"
                    class="hax-ui-btn"
                    data-testid="haxcms-system-mail-test"
                    ?disabled="${this._busy !== ""}"
                    @click="${this._test}"
                  >
                    ${this._icon("enter")}
                    ${this._busy === "test" ? this.t.testing : this.t.test}
                  </button>
                  <button
                    type="button"
                    class="hax-ui-btn ghost"
                    data-testid="haxcms-system-mail-off"
                    ?disabled="${this._busy !== ""}"
                    @click="${this._turnOff}"
                  >
                    ${this._icon("delete")} ${this.t.turnOff}
                  </button>`
              : nothing
          }
        </div>
        ${
          ready
            ? html`<p>
                ${this.t.testHelp.replace("{address}", () => this._saved.testTo)}
              </p>`
            : nothing
        }
      </section>
    </form>`;
  }
}
globalThis.customElements.define(HAXCMSSystemMail.tag, HAXCMSSystemMail);
