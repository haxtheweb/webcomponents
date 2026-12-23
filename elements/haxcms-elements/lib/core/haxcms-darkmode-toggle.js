/**
 * Copyright 2022 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { autorun, toJS } from "mobx";
import { store } from "./haxcms-site-store.js";
import { DarkmodeToggle } from "./ui/darkmode-toggle/darkmode-toggle.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

export class HAXCMSDarkmodeToggle extends I18NMixin(DarkmodeToggle) {
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      darkModeToast: "I'm ascared of the dark",
      lightModeToast: "Sunny day it is",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/haxcms-darkmode-toggle.en.json", import.meta.url)
          .href + "/../",
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.darkMode);
      Promise.resolve().then(() => {
        // what the page already looks like is not news: nothing is said
        // about it (haxtheweb/issues#3559 S70)
        if (this.__announced === undefined) {
          this.__announced = _mobx_val_0;
        }
        this.checked = _mobx_val_0;
      });
    });
  }

  static get tag() {
    return "haxcms-darkmode-toggle";
  }

  toggle() {
    this.checked = !this.checked;
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "checked" && oldValue !== undefined) {
        requestAnimationFrame(() => {
          store.darkMode = this[propName];
          if (this.__announced === this[propName]) {
            return;
          }
          this.__announced = this[propName];
          store.playSound("click");
          if (this[propName]) {
            store.toast(this.t.darkModeToast, 2000, { fire: true });
          } else {
            store.toast(this.t.lightModeToast, 2000, { hat: "random" });
          }
        });
      }
    });
  }
}
globalThis.customElements.define(
  HAXCMSDarkmodeToggle.tag,
  HAXCMSDarkmodeToggle,
);
