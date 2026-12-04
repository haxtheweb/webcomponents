/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html } from "lit";
import { normalizeEventPath } from "@haxtheweb/utils/utils.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { autorun, toJS } from "mobx";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";

/*
 * The reading settings (readingFontSize, readingFont, readingColors) are
 * shared with HAXcms's text settings, so they keep the choice by name; this
 * menu's buttons are numbered: data-font 0 sans, 1 monospace; data-theme
 * 0 light, 1 dark, 2 palenight.
 */
const READING_FONTS = ["sans", "mono"];
const READING_COLORS = ["day", "night", "palenight"];
const choiceIndex = (choices, key) =>
  Math.max(0, choices.indexOf(readPreference(key, choices[0])));

const BootstrapUserStylesMenuMixin = function (SuperClass) {
  return class extends SuperClass {
    constructor() {
      super();
      this.t = this.t || {};
      this.t = {
        ...this.t,
        textSettings: "Text settings",
        fontSizeLabel: "Font Size",
        fontSize: "Font size",
        decreaseFontSize: "Decrease font size",
        increaseFontSize: "Increase font size",
        fontFamilyLabel: "Font Family",
        fontFamily: "Font family",
        fontSans: "Sans",
        fontMonospace: "Monospace",
        themeColorLabel: "Theme Color",
        themeColor: "Theme color",
        themeLight: "Light",
        themePalenight: "Palenight",
        themeDark: "Dark",
      };
      this.hideUserStylesMenu = true;
      this.fontSize = readPreference("readingFontSize", 1);
      this.fontFamily = choiceIndex(READING_FONTS, "readingFont");
      this.colorTheme = choiceIndex(READING_COLORS, "readingColors");
      this._bootstrapPath = this._resolveBootstrapStylesheetPath();
      this.addEventListener("click", this.checkUserStylesMenuOpen.bind(this));
      autorun(() => {
        const _mobx_val_0 = toJS(store.darkMode);
        Promise.resolve().then(() => {
          const darkMode = _mobx_val_0;
          const localColorTheme = choiceIndex(READING_COLORS, "readingColors");
          if (darkMode) {
            this.colorTheme = 1;
          } else if (localColorTheme === 1) {
            this.colorTheme = 0;
          } else {
            this.colorTheme = localColorTheme;
          }
        });
      });
    }
    _resolveBootstrapStylesheetPath() {
      if (typeof this._resolveVendorAssetPath === "function") {
        return this._resolveVendorAssetPath(
          "bootstrap",
          "dist/css/bootstrap.min.css",
        );
      }
      const packageURL = decodeURIComponent(import.meta.url);
      if (packageURL.indexOf("/node_modules/@haxtheweb/") !== -1) {
        return new URL(
          "../../../bootstrap/dist/css/bootstrap.min.css",
          packageURL,
        ).href;
      }
      return new URL(
        "../../../node_modules/bootstrap/dist/css/bootstrap.min.css",
        packageURL,
      ).href;
    }
    static get styles() {
      let styles = [];
      if (super.styles) {
        styles = super.styles;
      }
      return [
        styles,
        css`
          :host {
            --bootstrap-theme-user-font-scale: 1;
            --bootstrap-theme-user-line-height: 1.5;
            --bootstrap-theme-user-font-family: var(
              --ddd-font-primary,
              "Helvetica Neue",
              Helvetica,
              Arial,
              sans-serif
            );
          }
          :host([font-size="0"]) {
            --bootstrap-theme-user-font-scale: 0.9;
          }
          :host([font-size="1"]) {
            --bootstrap-theme-user-font-scale: 1;
          }
          :host([font-size="2"]) {
            --bootstrap-theme-user-font-scale: 1.1;
          }
          :host([font-size="3"]) {
            --bootstrap-theme-user-font-scale: 1.2;
          }
          :host([font-size="4"]) {
            --bootstrap-theme-user-font-scale: 1.3;
          }
          :host([font-family="0"]) {
            --bootstrap-theme-user-font-family: var(
              --ddd-font-primary,
              "Helvetica Neue",
              Helvetica,
              Arial,
              sans-serif
            );
          }
          :host([font-family="1"]) {
            --bootstrap-theme-user-font-family: var(
              --bootstrap-theme-font-monospace,
              "Courier New",
              Courier,
              monospace
            );
          }

          .main-section {
            font-size: calc(1rem * var(--bootstrap-theme-user-font-scale));
            line-height: var(--bootstrap-theme-user-line-height);
            font-family: var(--bootstrap-theme-user-font-family);
          }
          .main-section p,
          .main-section li,
          .main-section td,
          .main-section th {
            font-size: calc(1em * var(--bootstrap-theme-user-font-scale));
            line-height: var(--bootstrap-theme-user-line-height);
          }
          .main-section h1,
          .main-section h2,
          .main-section h3,
          .main-section h4,
          .main-section h5,
          .main-section h6,
          .page-title {
            font-family: var(--bootstrap-theme-user-font-family);
          }
          :host([color-theme="0"]) {
          }

          :host([color-theme="0"]) .hcusm {
            border-color: #222222;
          }
          :host([color-theme="0"]) .hcusm simple-popover {
            --simple-popover-color: #222222;
            --simple-popover-background-color: #fafafa;
          }
          #slot ::slotted(*) {
            color: var(--haxcms-user-styles-color-theme-color-color);
          }
          simple-icon-button-lite:not(:defined),
          simple-popover:not(:defined) {
            display: none;
          }
          simple-popover {
            padding: 2px;
          }

          .hcusm.open {
            display: block;
          }
          .hcusm {
            min-width: 160px;
            padding: 0;
            margin: 2px 0 0;
            list-style: none;
            font-size: 14px;
            background-color: transparent;
          }

          .hcusm button,
          .hcusm select {
            text-transform: none;
          }
          .hcusm button,
          .hcusm input {
            line-height: normal;
          }
          .hcusm button,
          .hcusm input,
          .hcusm select,
          .hcusm textarea {
            font-family: inherit;
            font-size: 100%;
            margin: 0;
          }

          .hcusm-settings-container[hidden] {
            display: none;
          }

          /*
          * Light Theme
          */
          .btn-size,
          .btn-font {
            background-color: var(
              --bootstrap-theme-light-secondary-background-color
            );
            color: var(--bootstrap-theme-light-color);
          }

          .btn-size.size-2 {
            font-size: 16px;
          }

          /*
          * Dark Theme
          */

          :host([color-theme="1"]) {
          }

          :host([color-theme="1"]) .hcusm {
            border-color: #222222;
          }

          :host([color-theme="1"])
            .btn-group
            .btn[type="size"]
            .btn[type="font"] {
            background-color: var(
              --bootstrap-theme-light-secondary-background-color
            );
            color: var(--bootstrap-theme-dark-color) !important;
          }

          :host([color-theme="1"]) .btn-group .btn {
            color: white;
          }

          :host([color-theme="1"]) simple-popover {
            --simple-popover-color: white;
            --simple-popover-background-color: var(
              --bootstrap-theme-dark-secondary-background-color
            );
          }
          :host([color-theme="1"]) .hcusm .dropdown-caret .caret-inner {
            border-bottom: 9px solid
              var(--bootstrap-dark-theme-secondary-background-color);
          }
          :host([color-theme="1"]) .hcusm .hcusm-buttons {
            border-color: #7e888b;
          }
          :host([color-theme="1"]) .hcusm .hcusm-button {
            color: white;
          }
          :host([color-theme="1"]) .hcusm .hcusm-button:hover,
          :host([color-theme="1"]) .hcusm .hcusm-button:focus,
          :host([color-theme="1"]) .hcusm .hcusm-button:active {
            color: #eee8e0;
          }

          /* palenight theme */
          :host([color-theme="2"]) .btn-group .btn {
            color: white;
          }
          :host([color-theme="2"]) {
            --haxcms-user-styles-color-theme-color-color: var(
              --simple-colors-default-theme-light-blue-1,
              #cfd4e3
            );
          }

          :host([color-theme="2"]) .hcusm {
            border-color: var(--bootstrap-theme-palenight-background-color);
          }

          :host([color-theme="2"]) .btn[type="size"] .btn[type="font"] {
            background-color: var(
              --bootstrap-theme-light-secondary-background-color
            );
            color: var(--bootstrap-theme-palenight-background-color);
          }

          :host([color-theme="2"]) simple-popover {
            --simple-popover-color: white;
            --simple-popover-background-color: var(
              --bootstrap-theme-palenight-secondary-background-color
            );
          }

          :host([color-theme="2"]) .hcusm .dropdown-caret .caret-inner {
            border-bottom: 9px solid
              var(--bootstrap-theme-palenight-secondary-background-color);
          }

          simple-icon-button-lite {
            color: inherit;
          }

          .open {
            text-align: center;
          }

          .btn-group-title {
            font-weight: bold;
          }

          .btn-palenight {
            background-color: var(
              --bootstrap-theme-palenight-secondary-background-color
            );
            color: var(--bootstrap-theme-palenight-color);
          }

          /* override bootstrap default */
          .btn-palenight:hover {
            color: var(--bootstrap-theme-palenight-color);
          }

          .btn-dark {
            background-color: var(
              --bootstrap-theme-dark-secondary-background-color
            );
          }

          .btn-light {
            background-color: var(
              --bootstrap-theme-light-secondary-background-color
            );
          }
        `,
      ];
    }
    BootstrapUserStylesMenu() {
      import("@haxtheweb/simple-icon/simple-icon.js");
      import("@haxtheweb/simple-icon/lib/simple-icons.js");
      import("@haxtheweb/simple-icon/lib/simple-icon-button-lite.js");
      import("@haxtheweb/simple-popover/simple-popover.js");
      import("@haxtheweb/simple-tooltip/simple-tooltip.js");
      return html`
        <simple-icon-button-lite
          .part="${this.editMode ? `edit-mode-active` : ``}"
          class="btn"
          label="${this.t.textSettings}"
          icon="editor:format-size"
          @click="${this.toggleUserStylesMenu}"
          id="haxcmsuserstylesmenupopover"
        ></simple-icon-button-lite>
        <simple-tooltip for="haxcmsuserstylesmenupopover">
          ${this.t.textSettings}
        </simple-tooltip>
        <simple-popover
          class="hcusm pull-left font-settings js-toolbar-action hcusm-settings-container"
          ?hidden="${this.hideUserStylesMenu}"
          id="haxcmsuserstylesmenu"
          aria-label="${this.t.textSettings}"
          auto
        >
          <div class="open">
            <div class="hcusm-caret">
              <span class="hcusm-caret-outer"></span>
              <span class="hcusm-caret-inner"></span>
            </div>
            <div class="btn-group-title">${this.t.fontSizeLabel}</div>
            <div class="btn-group" role="group" aria-label="${this.t.fontSize}">
              <button
                class="btn btn-size"
                aria-label="${this.t.decreaseFontSize}"
                @click="${this.UserStylesSizeDown}"
              >
                A
              </button>
              <button
                class="btn btn-size size-2"
                aria-label="${this.t.increaseFontSize}"
                @click="${this.UserStylesSizeUp}"
              >
                A
              </button>
            </div>
            <div class="btn-group-title">${this.t.fontFamilyLabel}</div>
            <div
              class="btn-group"
              role="group"
              aria-label="${this.t.fontFamily}"
            >
              <button
                class="btn btn-font"
                data-font="0"
                aria-pressed="${this.fontFamily === 0 ? "true" : "false"}"
                @click="${this.UserStylesFontFamilyChange}"
              >
                ${this.t.fontSans}
              </button>
              <button
                class="btn btn-font"
                data-font="1"
                aria-pressed="${this.fontFamily === 1 ? "true" : "false"}"
                @click="${this.UserStylesFontFamilyChange}"
              >
                ${this.t.fontMonospace}
              </button>
            </div>
            <div class="btn-group-title">${this.t.themeColorLabel}</div>
            <div
              class="btn-group"
              role="group"
              aria-label="${this.t.themeColor}"
            >
              <button
                class="btn btn-light"
                data-theme="0"
                aria-pressed="${this.colorTheme === 0 ? "true" : "false"}"
                @click="${this.UserStylesColorThemeChange}"
              >
                ${this.t.themeLight}
              </button>
              <button
                class="btn btn-palenight"
                data-theme="2"
                aria-pressed="${this.colorTheme === 2 ? "true" : "false"}"
                @click="${this.UserStylesColorThemeChange}"
              >
                ${this.t.themePalenight}
              </button>
              <button
                class="btn btn-dark"
                data-theme="1"
                aria-pressed="${this.colorTheme === 1 ? "true" : "false"}"
                @click="${this.UserStylesColorThemeChange}"
              >
                ${this.t.themeDark}
              </button>
            </div>
          </div>
        </simple-popover>
      `;
    }
    static get properties() {
      let props = super.properties || {};
      return {
        ...props,
        hideUserStylesMenu: {
          type: Boolean,
        },
        fontSize: {
          type: Number,
          reflect: true,
          attribute: "font-size",
        },
        fontFamily: {
          type: Number,
          reflect: true,
          attribute: "font-family",
        },
        colorTheme: {
          type: Number,
          reflect: true,
          attribute: "color-theme",
        },
      };
    }
    checkUserStylesMenuOpen(e) {
      let target = normalizeEventPath(e);
      const localTarget = target && target[0] ? target[0] : null;
      const isButtonTarget =
        localTarget && localTarget.tagName && localTarget.tagName === "BUTTON";
      if (
        !this.hideUserStylesMenu &&
        !target.includes(this.toggleUserStylesMenuTarget) &&
        !target.includes(
          this.shadowRoot.querySelector("#haxcmsuserstylesmenu"),
        ) &&
        !isButtonTarget
      ) {
        this.hideUserStylesMenu = true;
      }
    }
    updated(changedProperties) {
      if (super.updated) {
        super.updated(changedProperties);
      }
      changedProperties.forEach((oldValue, propName) => {
        if (propName == "editMode" && this[propName]) {
          // edit mode has been activated
          this.hideUserStylesMenu = true;
        }
      });
    }
    /**
     * life cycle, element is afixed to the DOM
     */
    firstUpdated(changedProperties) {
      if (super.firstUpdated) {
        super.firstUpdated(changedProperties);
      }
      this.toggleUserStylesMenuTarget = this.shadowRoot.querySelector(
        "#haxcmsuserstylesmenupopover",
      );
      // hook up the pop over menu
      this.shadowRoot.querySelector("#haxcmsuserstylesmenu").target =
        this.toggleUserStylesMenuTarget;
    }
    toggleUserStylesMenu(_e) {
      this.hideUserStylesMenu = !this.hideUserStylesMenu;
    }
    _eventPathButtonTarget(e) {
      const targetPath = normalizeEventPath(e);
      for (let i = 0; i < targetPath.length; i++) {
        if (
          targetPath[i] &&
          targetPath[i].tagName &&
          targetPath[i].tagName === "BUTTON"
        ) {
          return targetPath[i];
        }
      }
      return null;
    }
    UserStylesSizeDown(_e) {
      if (this.fontSize > 0) {
        this.fontSize = this.fontSize - 1;
        writePreference("readingFontSize", this.fontSize);
      }
    }
    UserStylesSizeUp(_e) {
      if (this.fontSize < 4) {
        this.fontSize = this.fontSize + 1;
        writePreference("readingFontSize", this.fontSize);
      }
    }
    UserStylesFontFamilyChange(e) {
      const target = this._eventPathButtonTarget(e);
      if (!target) {
        return;
      }
      this.fontFamily = parseInt(target.getAttribute("data-font"), 10);
      writePreference("readingFont", READING_FONTS[this.fontFamily]);
    }
    UserStylesColorThemeChange(e) {
      const target = this._eventPathButtonTarget(e);
      if (!target) {
        return;
      }
      this.colorTheme = parseInt(target.getAttribute("data-theme"), 10);
      writePreference("readingColors", READING_COLORS[this.colorTheme]);
    }
  };
};

export { BootstrapUserStylesMenuMixin };
