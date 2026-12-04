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

/** the two views, in order */
export const MY_SETTINGS_VIEWS = ["privacy", "saved"];

/**
 * `haxcms-my-settings`
 * My Settings: what HAX keeps about the person using this browser, in one
 * place. Privacy holds their choices for third-party services
 * (privacy-choices); Saved on this browser lists every setting HAX
 * remembers here, each with Clear, and Clear all (haxcms-browser-settings).
 * Each view loads the first time it is shown. Opens from the user menu and
 * Merlin, on the dashboard and in the editor (openMySettings).
 *
 * @element haxcms-my-settings
 */
export class HaxcmsMySettings extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "haxcms-my-settings";
  }
  constructor() {
    super();
    this.view = "privacy";
    this.inDialog = false;
    this._loaded = {};
    this.t = {
      mySettings: "My Settings",
      views: "Show",
      privacy: "Privacy",
      savedOnThisBrowser: "Saved on this browser",
    };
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
      /** which view shows: "privacy" or "saved" */
      view: { type: String, reflect: true },
      /** drawn as a dialog's body: the view scrolls, its action bar stays */
      inDialog: { type: Boolean, reflect: true, attribute: "in-dialog" },
      _loaded: { type: Object, state: true },
    };
  }
  willUpdate(changed) {
    if (super.willUpdate) {
      super.willUpdate(changed);
    }
    if (changed.has("view") && !MY_SETTINGS_VIEWS.includes(this.view)) {
      this.view = MY_SETTINGS_VIEWS[0];
    }
  }
  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    if (changed.has("view")) {
      this._load(this.view);
    }
  }
  // each view's code loads the first time it is shown
  async _load(view) {
    if (this._loaded[view]) {
      return;
    }
    if (view === "privacy") {
      await import("@haxtheweb/privacy-choices/privacy-choices.js");
    } else {
      await import("./haxcms-browser-settings.js");
    }
    this._loaded = { ...this._loaded, [view]: true };
  }
  _show(view) {
    this.view = view;
  }
  // arrow keys move between the two buttons, like any segmented control
  _onSegKeydown(e) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") {
      return;
    }
    e.preventDefault();
    const i = MY_SETTINGS_VIEWS.indexOf(this.view);
    const step = e.key === "ArrowRight" ? 1 : -1;
    const next =
      MY_SETTINGS_VIEWS[
        (i + step + MY_SETTINGS_VIEWS.length) % MY_SETTINGS_VIEWS.length
      ];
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
      `,
    ];
  }
  render() {
    return html`<div class="wrap">
      <div class="views">
        <div
          class="hax-ui-seg fill"
          role="group"
          aria-label="${this.t.views}"
          @keydown="${this._onSegKeydown}"
        >
          <button
            type="button"
            id="show-privacy"
            aria-pressed="${this.view === "privacy" ? "true" : "false"}"
            aria-controls="panel-privacy"
            tabindex="${this.view === "privacy" ? "0" : "-1"}"
            @click="${() => this._show("privacy")}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.lock}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${this.t.privacy}
          </button>
          <button
            type="button"
            id="show-saved"
            aria-pressed="${this.view === "saved" ? "true" : "false"}"
            aria-controls="panel-saved"
            tabindex="${this.view === "saved" ? "0" : "-1"}"
            @click="${() => this._show("saved")}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.advanced}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${this.t.savedOnThisBrowser}
          </button>
        </div>
      </div>
      <div
        class="panel"
        id="panel-privacy"
        role="region"
        aria-label="${this.t.privacy}"
        ?hidden="${this.view !== "privacy"}"
      >
        ${
          this._loaded.privacy
            ? html`<privacy-choices
                ?in-dialog="${this.inDialog}"
              ></privacy-choices>`
            : ""
        }
      </div>
      <div
        class="panel"
        id="panel-saved"
        role="region"
        aria-label="${this.t.savedOnThisBrowser}"
        ?hidden="${this.view !== "saved"}"
      >
        ${
          this._loaded.saved
            ? html`<haxcms-browser-settings
                ?in-dialog="${this.inDialog}"
                .omitGroups="${["privacy"]}"
              ></haxcms-browser-settings>`
            : ""
        }
      </div>
    </div>`;
  }
}
if (!globalThis.customElements.get(HaxcmsMySettings.tag)) {
  globalThis.customElements.define(HaxcmsMySettings.tag, HaxcmsMySettings);
}

/**
 * Open My Settings in a dialog (the user menu and Merlin, on the dashboard
 * and in the editor)
 * @param {EventTarget} origin what opened it; focus returns there
 * @param {object} options { title, view: "privacy" | "saved", styles: extra
 *   dialog styles (the editor passes its site admin frame) }
 * @returns {Promise<HaxcmsMySettings>}
 */
export async function openMySettings(origin, options = {}) {
  await import("@haxtheweb/simple-modal/simple-modal.js");
  const el = globalThis.document.createElement(HaxcmsMySettings.tag);
  el.inDialog = true;
  if (MY_SETTINGS_VIEWS.includes(options.view)) {
    el.view = options.view;
  }
  const gap = "clamp(0px, 2vw - 8px, 32px)";
  (origin || globalThis).dispatchEvent(
    new CustomEvent("simple-modal-show", {
      bubbles: true,
      composed: true,
      cancelable: false,
      detail: {
        title: options.title || el.t.mySettings,
        titleIcon: HaxUiAdminIcons.advanced,
        elements: { content: el },
        invokedBy: origin,
        clone: false,
        modal: true,
        showClose: true,
        styles: {
          ...HaxUiDialogTitlebar,
          "--simple-modal-width": `min(720px, calc(100vw - 2 * ${gap}))`,
          "--simple-modal-max-width": "720px",
          "--simple-modal-height": `min(760px, calc(100dvh - 2 * ${gap}))`,
          "--simple-modal-max-height": "760px",
          "--simple-modal-container-padding": "0",
          "--simple-modal-content-padding": "0",
          "--simple-modal-content-container-background":
            "var(--hax-ui-surface, light-dark(var(--ddd-theme-default-white), var(--ddd-theme-default-coalyGray)))",
          "--simple-modal-z-index": "100000000",
          ...(options.styles || {}),
        },
      },
    }),
  );
  return el;
}
