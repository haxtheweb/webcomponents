/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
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
import { reauthenticateSession } from "../utils/haxcms-reauthentication.js";

// the longest the Continue button stays off after "too many tries"
const MAX_WAIT_SECONDS = 900;

/**
 * `haxcms-admin-reauthenticate`
 * The fresh sign-in check (haxtheweb/issues#3505): asks the signed-in person
 * for their password before a change the backend will not make without one,
 * and resolves with the nonce the backend gives for it. Drawn in the HAX UI
 * dialog frame on a native modal `<dialog>`, so it sits above any open
 * admin dialog, keeps focus inside, and Escape cancels.
 *
 * Use the helper rather than the element:
 *
 *   const nonce = await adminReauthenticate({ scope });
 *
 * It resolves with the nonce, or null when cancelled. The password lives in
 * the field only until it is sent: it is cleared after every try and when
 * the dialog closes, and is never handed to the caller.
 *
 * @element haxcms-admin-reauthenticate
 */
export class HAXCMSAdminReauthenticate extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-admin-reauthenticate";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      title: "Confirm it's you",
      message:
        "Enter your password to continue. HAX asks again before a change like this one.",
      password: "Password",
      continue: "Continue",
      cancel: "Cancel",
      close: "Close",
      checking: "Checking",
      wrong: "That password is not correct.",
      wait: "Too many tries. Wait a little, then try again.",
      unavailable:
        "This server can't run this check, so this change can't be made here.",
      failed: "The check could not be done. Try again.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-admin-reauthenticate.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.scope = "";
    this.value = "";
    /** proves the password: (scope, password) => { status, nonce, retryAfter } */
    this.check = reauthenticateSession;
    this._problem = "";
    this._checking = false;
    this._closed = false;
    this._waiting = false;
    this._resolve = null;
    this.__waitTimer = null;
  }

  static get properties() {
    return {
      /** what the check is for, as the backend's refusal named it */
      scope: { type: String },
      /** the password field's value */
      value: { type: String },
      check: { attribute: false },
      _problem: { state: true },
      _checking: { state: true },
      _closed: { state: true },
      _waiting: { state: true },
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
          width: min(460px, calc(100vw - 32px));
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
        .hax-ui-dialog-titlebar > simple-icon-lite {
          flex: none;
          --simple-icon-width: var(--ddd-icon-4xs, 20px);
          --simple-icon-height: var(--ddd-icon-4xs, 20px);
        }
        form {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-lg);
          min-height: 0;
          padding: var(--ddd-spacing-4, 16px);
          overflow: auto;
        }
        p {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.4;
          color: var(--hax-ui-text-muted);
          overflow-wrap: anywhere;
        }
        p.problem {
          display: flex;
          align-items: flex-start;
          gap: var(--hax-ui-gap);
          color: var(--hax-ui-danger);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        p.problem simple-icon-lite {
          flex: none;
          --simple-icon-width: var(--ddd-icon-4xs, 20px);
          --simple-icon-height: var(--ddd-icon-4xs, 20px);
        }
        simple-fields-field {
          width: 100%;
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

  /**
   * Show it and wait for an answer.
   * @returns {Promise<string|null>} the nonce, or null when cancelled
   */
  ask() {
    return new Promise((resolve) => {
      this._resolve = resolve;
      this.updateComplete.then(() => {
        const dialog = this.shadowRoot.querySelector("dialog");
        if (!dialog || typeof dialog.showModal !== "function") {
          this._finish("");
          return;
        }
        dialog.showModal();
        this._focusField();
      });
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    globalThis.clearTimeout(this.__waitTimer);
  }

  /** the password input: simple-fields-field keeps it as .field */
  _input() {
    const field = this.shadowRoot
      ? this.shadowRoot.querySelector("#password")
      : null;
    return field ? field.field || field : null;
  }

  _focusField() {
    const input = this._input();
    if (input && typeof input.focus === "function") {
      input.focus();
    }
  }

  _canCheck() {
    return (
      !this._checking && !this._closed && !this._waiting && this.value !== ""
    );
  }

  _finish(nonce) {
    // the password goes no further than this dialog
    this.value = "";
    globalThis.clearTimeout(this.__waitTimer);
    const dialog = this.shadowRoot
      ? this.shadowRoot.querySelector("dialog")
      : null;
    if (dialog && dialog.open) {
      dialog.close();
    }
    const resolve = this._resolve;
    this._resolve = null;
    const proved = typeof nonce === "string" && nonce !== "";
    if (typeof resolve === "function") {
      resolve(proved ? nonce : null);
    }
    this.dispatchEvent(
      new CustomEvent("haxcms-admin-reauthenticate-closed", {
        bubbles: true,
        composed: true,
        detail: { proved },
      }),
    );
    if (this.parentNode) {
      this.remove();
    }
  }

  async _confirm(e) {
    if (e) {
      e.preventDefault();
    }
    if (!this._canCheck()) {
      return;
    }
    const password = this.value;
    this._checking = true;
    this._problem = "";
    let answer = null;
    try {
      answer = await this.check(this.scope, password);
    } catch {
      answer = null;
    }
    this._checking = false;
    // cancelled while the check was out: nothing is waiting for it
    if (!this._resolve) {
      return;
    }
    const status =
      answer && typeof answer.status === "number" ? answer.status : 0;
    if (
      status === 200 &&
      typeof answer.nonce === "string" &&
      answer.nonce !== ""
    ) {
      this._finish(answer.nonce);
      return;
    }
    // every miss clears the field, so a wrong password is typed again
    this.value = "";
    if (status === 401) {
      this._problem = this.t.wrong;
    } else if (status === 429) {
      // the backend says when the next try can be made: off until then
      this._problem = this.t.wait;
      const seconds = Math.min(
        Number(answer.retryAfter) || 0,
        MAX_WAIT_SECONDS,
      );
      if (seconds > 0) {
        this._waiting = true;
        globalThis.clearTimeout(this.__waitTimer);
        this.__waitTimer = globalThis.setTimeout(() => {
          this._waiting = false;
        }, seconds * 1000);
      }
    } else if (status === 404) {
      // the backend has no fresh sign-in check here: nothing to try again
      this._problem = this.t.unavailable;
      this._closed = true;
    } else {
      this._problem = this.t.failed;
    }
    await this.updateComplete;
    if (this._closed) {
      const cancel = this.shadowRoot.querySelector(".cancel");
      if (cancel) {
        cancel.focus();
      }
    } else {
      this._focusField();
    }
  }

  _cancel(e) {
    // Escape and the native close both arrive here
    if (e) {
      e.preventDefault();
    }
    this._finish("");
  }

  _onInput(e) {
    this.value =
      e && e.detail && typeof e.detail.value === "string" ? e.detail.value : "";
  }

  // Enter in the field answers, as it would in a form's own input
  _onFieldKeydown(e) {
    if (e.key === "Enter" && !e.isComposing) {
      this._confirm(e);
    }
  }

  render() {
    return html`
      <dialog
        @close="${dialogClosedSound}"
        aria-labelledby="title"
        aria-describedby="message"
        aria-busy="${this._checking ? "true" : "false"}"
        @cancel="${this._cancel}"
      >
        <div class="hax-ui-dialog-titlebar">
          <simple-icon-lite
            icon="${HaxUiAdminIcons.lock}"
            aria-hidden="true"
          ></simple-icon-lite>
          <h2 id="title" class="hax-ui-dialog-title">${this.t.title}</h2>
          <button
            type="button"
            class="hax-ui-dialog-close"
            data-testid="haxcms-admin-reauthenticate-close"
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
          <p id="message">${this.t.message}</p>
          ${
            this._problem
              ? html`<p class="problem" id="problem" role="alert">
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.error}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this._problem}</span>
                </p>`
              : nothing
          }
          ${
            this._closed
              ? nothing
              : html`<simple-fields-field
                  id="password"
                  class="hax-ui-simple-field"
                  stacked
                  type="password"
                  autocomplete="current-password"
                  label="${this.t.password}"
                  required
                  ?disabled="${this._checking}"
                  .value="${this.value}"
                  @value-changed="${this._onInput}"
                  @keydown="${this._onFieldKeydown}"
                ></simple-fields-field>`
          }
          <div class="acts">
            <button
              type="button"
              class="hax-ui-btn ghost cancel"
              data-testid="haxcms-admin-reauthenticate-cancel"
              @click="${this._cancel}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.close}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.cancel}
            </button>
            ${
              this._closed
                ? nothing
                : html`<button
                    type="submit"
                    class="hax-ui-btn primary ok"
                    data-testid="haxcms-admin-reauthenticate-continue"
                    ?disabled="${!this._canCheck()}"
                  >
                    <simple-icon-lite
                      icon="${HaxUiAdminIcons.unlock}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    ${this._checking ? this.t.checking : this.t.continue}
                  </button>`
            }
          </div>
        </form>
      </dialog>
    `;
  }
}

globalThis.customElements.define(
  HAXCMSAdminReauthenticate.tag,
  HAXCMSAdminReauthenticate,
);

/**
 * Ask the signed-in person to prove their password for a scope.
 * @param {Object} options { scope, check }: `scope` is what the backend's
 *   refusal named; `check` stands in for the request (tests)
 * @returns {Promise<string|null>} the nonce to send in
 *   X-HAXCMS-Reauthentication, or null when cancelled
 */
export function adminReauthenticate(options) {
  const el = globalThis.document.createElement(HAXCMSAdminReauthenticate.tag);
  const opts = options || {};
  el.scope = typeof opts.scope === "string" ? opts.scope : "";
  if (typeof opts.check === "function") {
    el.check = opts.check;
  }
  globalThis.document.body.appendChild(el);
  return el.ask();
}
