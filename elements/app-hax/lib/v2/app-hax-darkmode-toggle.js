/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { autorun, toJS } from "mobx";
import { DarkmodeToggle } from "@haxtheweb/haxcms-elements/lib/core/ui/darkmode-toggle/darkmode-toggle.js";
import { store } from "./AppHaxStore.js";

export class AppHAXDarkmodeToggle extends DarkmodeToggle {
  constructor() {
    super();
    // the switch follows the stored choice; a dark device only sets the
    // starting point (AppHaxStore), it never locks the switch
    autorun(() => {
      this.checked = toJS(store.darkMode);
    });
  }

  static get tag() {
    return "app-hax-darkmode-toggle";
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "checked" && oldValue !== undefined) {
        store.darkMode = this[propName];
      }
    });
  }
}
globalThis.customElements.define(
  AppHAXDarkmodeToggle.tag,
  AppHAXDarkmodeToggle,
);
