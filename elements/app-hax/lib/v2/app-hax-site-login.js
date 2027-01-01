/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import { HaxUiAdminControls } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/rpg-character/rpg-character.js";
import { loadAvatarCode } from "@haxtheweb/rpg-character/lib/rpg-character-avatar.js";
import { autorun, toJS } from "mobx";
import { store } from "./AppHaxStore.js";
import { fetchAppHAXAccount } from "./app-hax-system-api-registry.js";
export class AppHaxSiteLogin extends I18NMixin(DDDSuper(LitElement)) {
  // a convention I enjoy so you can change the tag name in 1 place
  static get tag() {
    return "app-hax-site-login";
  }

  // HTMLElement life-cycle, built in; use this for setting defaults
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      enterUserName: "Enter User name",
      invalidUsernameOrPassword: "Invalid Username or Password",
      tooManyAttempts:
        "Too many failed sign-in attempts. Try again in {minutes} minute(s).",
      cannotReachServer:
        "Can't reach the server. Check your connection and try again.",
      sessionNotVerified:
        "Signed in, but HAX couldn't confirm your session. Check that this browser allows cookies for this site, then try again.",
      welcomeLetsGo: "Welcome {username}! Let's go!",
      enterYourUsername: "Enter your username",
      username: "Username",
      next: "Next",
      welcomeBack: "Welcome back, {username}!",
      notYou: "Not you?",
      enterYourPassword: "Enter your password",
      password: "Password",
      togglePasswordDisplay: "Toggle password display",
      login: "Login",
      emailLink: "Email me a sign-in link",
      emailLinkSent:
        "If {username} has a confirmed email address, a sign-in link is on its way. Open it in this browser.",
      emailLinkFailed: "The link could not be asked for. Try again.",
    };
    this.registerLocalization({
      context: this,
      // a page of a site extends this form (haxcms-site-login)
      namespace: "app-hax-site-login",
      localesPath:
        new URL("../../locales/app-hax-site-login.en.json", import.meta.url)
          .href + "/../",
    });
    this.windowControllers = new AbortController();
    this.username = "";
    this.password = "";
    this.i18nDefault("errorMSG", "enterUserName");
    this.hidePassword = true;
    this.hasPass = false;
    this._linkAsked = false;
    /** makes the request for a link; a stand-in in tests */
    this.request = fetchAppHAXAccount;
  }

  // properties that you wish to use as data in HTML, CSS, and the updated life-cycle
  static get properties() {
    return {
      ...super.properties,
      username: { type: String },
      password: { type: String },
      errorMSG: { type: String },
      hidePassword: { type: Boolean },
      hasPass: { type: Boolean },
      request: { attribute: false },
      _linkAsked: { type: Boolean, state: true },
    };
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    setTimeout(() => {
      this.shadowRoot.querySelector("input").focus();
    }, 0);
  }

  // updated fires every time a property defined above changes
  // this allows you to react to variables changing and use javascript to perform logic
  // updated(changedProperties) {
  //   changedProperties.forEach((oldValue, propName) => {
  //   });
  // }

  // CSS - specific to Lit
  /**
   * HAX UI admin styling, light and dark from the --hax-ui-* tokens: the
   * 40px field, a full-width primary button, a muted prompt line that turns
   * to the danger colour only when a login fails
   */
  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminControls,
      css`
        :host {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: var(--ddd-spacing-6, 24px) var(--ddd-spacing-6, 24px)
            var(--ddd-spacing-5, 20px);
          text-align: center;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
        }
        rpg-character {
          display: block;
          margin: 0 0 var(--hax-ui-gap-md) 0;
        }
        #errorText {
          margin: 0 0 var(--hax-ui-gap-lg);
          min-height: 1.4em;
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          color: var(--hax-ui-text-muted);
        }
        #errorText.failed {
          color: var(--hax-ui-danger);
        }
        #inputcontainer {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: var(--hax-ui-gap-md);
          width: min(320px, 100%);
        }
        .form-group {
          position: relative;
        }
        .form-group .hax-ui-input {
          padding-inline-end: 40px;
        }
        .hax-ui-btn.primary,
        .hax-ui-btn.email-link {
          justify-content: center;
          width: 100%;
          height: var(--hax-ui-field-height);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .notyou {
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text-muted);
        }
        /* a real button so it is reachable by keyboard; it keeps the
           underlined text look it had as an anchor */
        .notyou .notyou-button {
          background: none;
          border: none;
          padding: 0;
          font: inherit;
          color: var(--hax-ui-accent-strong);
          text-decoration: underline;
          cursor: pointer;
          font-weight: var(--ddd-font-weight-medium, 500);
        }
        .notyou .notyou-button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .visibility-icon {
          position: absolute;
          right: 4px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--hax-ui-text-muted);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-button-border-radius: var(--hax-ui-radius);
          /* a 24px target beside the field it sits in (WCAG 2.5.8) */
          width: var(--ddd-spacing-6, 24px);
          height: var(--ddd-spacing-6, 24px);
        }
        .visibility-icon:hover {
          color: var(--hax-ui-text);
        }
        .external {
          width: 100%;
          margin-top: var(--hax-ui-gap-lg);
        }
        .external:empty {
          display: none;
        }
        @media (max-width: 600px) {
          :host {
            padding: var(--ddd-spacing-4, 16px);
          }
        }
      `,
    ];
  }
  checkUsername() {
    const value = this.shadowRoot.querySelector("#username").value;
    this.hidePassword = false;
    this.errorMSG = "";
    this.username = value;
    this._sound("click2");
    // the password step: its field, not the first input (the hidden
    // username for password managers came first and took the focus call,
    // leaving focus on the page body; WCAG 2.4.3)
    this._focusField("#password");
  }

  // the password step goes away with the field that had focus. Moving on in
  // the same moment is not picked up by a screen reader, which then names
  // the page instead of the field and leaves typing mode
  _backToUsername() {
    this.hidePassword = true;
    this._focusField("#username", 150);
  }

  async _focusField(selector, wait = 0) {
    await this.updateComplete;
    if (wait) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
    const field = this.shadowRoot.querySelector(selector);
    if (field) {
      field.focus();
    }
  }

  async checkPassword() {
    this._sound("click2");

    const value = this.shadowRoot.querySelector("#password").value;
    // attempt login and wait for response from the jwt-login tag via
    // jwt-logged-in event @see _jwtLoggedIn
    globalThis.dispatchEvent(
      new CustomEvent("jwt-login-login", {
        composed: true,
        bubbles: true,
        cancelable: false,
        detail: {
          username: this.username,
          password: value,
        },
      }),
    );
  }

  reset() {
    this.errorMSG = "";
    this.username = "";
    this.hasPass = false;
    this.hidePassword = true;
    this._linkAsked = false;
  }

  // where the form is: the workbench here, a page of a site in
  // haxcms-site-login
  get _settings() {
    return toJS(store.appSettings) || globalThis.appSettings;
  }
  _sound(name) {
    store.appEl.playSound(name);
  }
  // calls back with whether someone is signed in, now and on each change;
  // answers what stops it
  _whenSignedIn(signedIn) {
    return autorun(() => signedIn(toJS(store.isLoggedIn)));
  }
  _signedIn() {
    return toJS(store.user);
  }
  _greet(message) {
    store.toast(message, 5000, { hat: "construction" });
    // just to be safe
    store.appEl.reset();
  }

  // only where the backend says a link can be sent (haxtheweb/issues#3335)
  get _offersLink() {
    const settings = this._settings;
    return !!(settings && settings.emailSignIn === true);
  }

  async _emailLink() {
    if (this._linkAsked) {
      return;
    }
    this._linkAsked = true;
    this._sound("click2");
    const answer = await this.request("POST", "session/magic-link/request", {
      username: this.username,
    });
    if (answer.status === 202) {
      this.errorMSG = this.t.emailLinkSent.replace(
        "{username}",
        () => this.username,
      );
    } else {
      this._linkAsked = false;
      this.errorMSG = this.t.emailLinkFailed;
    }
  }

  // "Not you?" goes away with the password step: focus goes back to the
  // username field instead of the page body (WCAG 2.4.3)
  _notYou() {
    this.reset();
    this._focusField("#username");
  }

  nameChange() {
    this.username = this.shadowRoot.querySelector("#username").value;
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.windowControllers.signal.aborted) {
      this.windowControllers = new AbortController();
    }
    globalThis.addEventListener("jwt-logged-in", this._jwtLoggedIn.bind(this), {
      signal: this.windowControllers.signal,
    });
    globalThis.addEventListener(
      "jwt-login-login-failed",
      this._jwtLoginFailed.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "app-hax-login-unverified",
      this._loginUnverified.bind(this),
      { signal: this.windowControllers.signal },
    );
    // a token alone isn't a session: welcome the user only once app-hax has
    // validated it (haxtheweb/issues#3209 item 6)
    this.__validationDisposer = this._whenSignedIn((signedIn) => {
      if (signedIn && this.__awaitingValidation) {
        this.__awaitingValidation = false;
        Promise.resolve().then(() => this._welcome());
      }
    });
  }

  disconnectedCallback() {
    this.windowControllers.abort();
    if (this.__validationDisposer) {
      this.__validationDisposer();
      this.__validationDisposer = null;
    }
    super.disconnectedCallback();
  }
  // the login attempt failed; detail is { status, message, retryAfter }
  // (older jwt-login sent `true`)
  _jwtLoginFailed(e) {
    const detail =
      e && e.detail && typeof e.detail === "object" ? e.detail : {};
    this.__awaitingValidation = false;
    if (detail.status === 429) {
      const minutes = Math.max(1, Math.ceil((detail.retryAfter || 60) / 60));
      this.errorMSG = this.t.tooManyAttempts.replace(
        "{minutes}",
        () => minutes,
      );
    } else if (detail.status === 0) {
      // keep the username so the retry is one click
      this.errorMSG = this.t.cannotReachServer;
      this._sound("error");
      return;
    } else {
      this.errorMSG = this.t.invalidUsernameOrPassword;
    }
    this._backToUsername();
    this._sound("error");
  }
  _loginUnverified() {
    this.__awaitingValidation = false;
    this._backToUsername();
    this.errorMSG = this.t.sessionNotVerified;
    this._sound("error");
  }
  _jwtLoggedIn(e) {
    if (e.detail) {
      // wait for app-hax to confirm the session before welcoming anyone
      this.__awaitingValidation = true;
    }
  }
  _welcome() {
    const user = this._signedIn();
    const name = user && user.name ? user.name : this.username;
    this._sound("success");
    this.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {},
      }),
    );
    this._greet(this.t.welcomeLetsGo.replace("{username}", () => name));
  }

  passChange(_e) {
    const value = this.shadowRoot.querySelector("#password").value;
    if (value) {
      this.hasPass = true;
    } else {
      this.hasPass = false;
    }
  }
  toggleViewPass(e) {
    const password = this.shadowRoot.querySelector("#password");
    const type =
      password.getAttribute("type") === "password" ? "text" : "password";
    password.setAttribute("type", type);
    const toggle = e.currentTarget || e.target;
    toggle.icon = type === "text" ? "lrn:visible" : "lrn:view-off";
    toggle.toggled = type === "text";
  }

  handleKeyDown(e) {
    if (e.key === "Enter") {
      if (this.hidePassword) {
        this.checkUsername();
      } else {
        this.checkPassword();
      }
    }
  }

  render() {
    return html`
      <rpg-character
        seed="${this.username}"
        code="${loadAvatarCode(this.username)}"
        width="88"
        height="110"
      ></rpg-character>
      <p
        id="errorText"
        class="${
          this.errorMSG === this.t.invalidUsernameOrPassword ? "failed" : ""
        }"
        role="status"
      >
        ${this.errorMSG}
      </p>
      <div id="inputcontainer">
        ${
          this.hidePassword
            ? html` <div class="form-group">
                  <input
                    id="username"
                    class="hax-ui-input"
                    type="text"
                    name="username"
                    autocomplete="username"
                    placeholder="${this.t.enterYourUsername}"
                    aria-label="${this.t.username}"
                    @input="${this.nameChange}"
                    @keydown="${this.handleKeyDown}"
                  />
                </div>
                <button
                  class="hax-ui-btn primary"
                  ?disabled="${!this.username}"
                  @click=${this.checkUsername}
                >
                  <simple-icon-lite
                    icon="icons:arrow-forward"
                  ></simple-icon-lite>
                  ${this.t.next}
                </button>`
            : html` <div class="notyou">
                  ${this.t.welcomeBack.replace("{username}", () => this.username)}
                  <button
                    type="button"
                    class="notyou-button"
                    @click=${this._notYou}
                  >
                    ${this.t.notYou}
                  </button>
                </div>
                <div class="form-group">
                  <!-- the username, for password managers to pair with the
                       password on this step (WCAG 3.3.8) -->
                  <input
                    type="hidden"
                    name="username"
                    autocomplete="username"
                    .value="${this.username || ""}"
                  />
                  <input
                    id="password"
                    class="hax-ui-input"
                    type="password"
                    name="password"
                    autocomplete="current-password"
                    placeholder="${this.t.enterYourPassword}"
                    aria-label="${this.t.password}"
                    @input="${this.passChange}"
                    @keydown="${this.handleKeyDown}"
                  />
                  <simple-icon-button-lite
                    icon="lrn:view-off"
                    toggles
                    label="${this.t.togglePasswordDisplay}"
                    title="${this.t.togglePasswordDisplay}"
                    @click="${this.toggleViewPass}"
                    class="visibility-icon"
                  ></simple-icon-button-lite>
                </div>
                <button
                  class="hax-ui-btn primary"
                  ?disabled="${!this.hasPass}"
                  @click=${this.checkPassword}
                >
                  <simple-icon-lite icon="icons:input"></simple-icon-lite>
                  ${this.t.login}
                </button>
                ${
                  this._offersLink
                    ? html`<button
                        type="button"
                        class="hax-ui-btn email-link"
                        data-testid="app-hax-site-login-email-link"
                        aria-disabled="${this._linkAsked ? "true" : "false"}"
                        @click="${this._emailLink}"
                      >
                        <simple-icon-lite
                          icon="${HaxUiAdminIcons.link}"
                          aria-hidden="true"
                        ></simple-icon-lite>
                        ${this.t.emailLink}
                      </button>`
                    : ""
                }`
        }
        <div class="external">
          <slot name="externalproviders"></slot>
        </div>
      </div>
    `;
  }
}
customElements.define(AppHaxSiteLogin.tag, AppHaxSiteLogin);
