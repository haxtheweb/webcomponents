/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * `HAXCMSInPlaceDrafts`
 * Draws what someone is picking in an in-place panel (an image, an icon,
 * the license, an email) before it is saved. `haxcms-in-place` sends
 * `haxcms-in-place-draft` ({address, value}; value null once the panel
 * closes) up from wherever it is drawn; an element using this mixin keeps
 * the picks by address, and draws `this.inPlaceDraft(address, saved)` where
 * it would draw the saved value.
 *
 * HAXCMSLitElementTheme already has it; a theme's own sub-elements that
 * draw in-place values (a header, a banner) add it themselves.
 */
export const HAXCMSInPlaceDrafts = function (SuperClass) {
  return class extends SuperClass {
    static get properties() {
      return {
        ...super.properties,
        _inPlaceDrafts: { type: Object, attribute: false },
      };
    }

    constructor() {
      super();
      this._inPlaceDrafts = {};
      this.addEventListener("haxcms-in-place-draft", (e) =>
        this._onInPlaceDraft(e),
      );
    }

    _onInPlaceDraft(e) {
      const d = e && e.detail ? e.detail : {};
      if (!d.address) {
        return;
      }
      const drafts = Object.assign({}, this._inPlaceDrafts || {});
      if (d.value === null || typeof d.value === "undefined") {
        delete drafts[d.address];
      } else {
        drafts[d.address] = d.value;
      }
      this._inPlaceDrafts = drafts;
    }

    /**
     * The value to draw at an address: the one being picked, else the saved
     * one. An empty pick (Remove) draws as empty.
     */
    inPlaceDraft(address, saved) {
      const drafts = this._inPlaceDrafts || {};
      return Object.prototype.hasOwnProperty.call(drafts, address)
        ? drafts[address]
        : saved;
    }
  };
};
