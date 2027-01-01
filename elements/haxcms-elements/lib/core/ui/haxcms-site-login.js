/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { autorun } from "mobx";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { AppHaxSiteLogin } from "@haxtheweb/app-hax/lib/v2/app-hax-site-login.js";
import {
  configureAppHAXSystemApiRegistry,
  fetchAppHAXAccount,
} from "@haxtheweb/app-hax/lib/v2/app-hax-system-api-registry.js";
import { HaxUiDialogFrame } from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import "@haxtheweb/simple-modal/simple-modal.js";

/**
 * `haxcms-site-login`
 * The workbench's sign-in form on a page of a site (haxtheweb/issues#2345):
 * the same steps, words and emailed link. Signing in here opens the editor
 * on the page the person is reading, with no reload.
 * @element haxcms-site-login
 */
export class HAXCMSSiteLogin extends AppHaxSiteLogin {
  static get tag() {
    return "haxcms-site-login";
  }
  constructor() {
    super();
    this.request = async (...asked) => {
      // a visitor's page has not loaded the account API
      await configureAppHAXSystemApiRegistry(this._settings, null);
      return fetchAppHAXAccount(...asked);
    };
  }
  connectedCallback() {
    super.connectedCallback();
    // the backend did not confirm the session a login just opened
    globalThis.addEventListener(
      "haxcms-not-logged-in",
      () => {
        if (this.__awaitingValidation) {
          this._loginUnverified();
        }
      },
      { signal: this.windowControllers.signal },
    );
  }
  get _settings() {
    return globalThis.appSettings || {};
  }
  // a reader's page stays quiet
  _sound() {}
  _whenSignedIn(signedIn) {
    return autorun(() => signedIn(store.isLoggedIn));
  }
  _signedIn() {
    return { name: this.username };
  }
  _greet(message) {
    store.toast(message, 5000, { hat: "construction" });
  }
}
globalThis.customElements.define(HAXCMSSiteLogin.tag, HAXCMSSiteLogin);

/** Open the sign-in dialog; focus returns to `invokedBy` when it closes. */
export function openSiteLogin(invokedBy, title) {
  globalThis.dispatchEvent(
    new CustomEvent("simple-modal-show", {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: {
        title,
        titleIcon: HaxUiAdminIcons.key,
        elements: {
          content: globalThis.document.createElement(HAXCMSSiteLogin.tag),
        },
        invokedBy,
        modal: true,
        showClose: true,
        styles: {
          ...HaxUiDialogFrame,
          "--simple-modal-content-padding": "0",
          "--simple-modal-width": "90vw",
          "--simple-modal-max-width": "420px",
          "--simple-modal-min-width": "300px",
          "--simple-modal-z-index": "10000",
          "--simple-modal-height": "auto",
          "--simple-modal-min-height": "0",
          "--simple-modal-max-height": "80vh",
        },
      },
    }),
  );
}
