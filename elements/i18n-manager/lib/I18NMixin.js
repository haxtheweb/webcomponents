/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { I18NManagerStore } from "../i18n-manager.js";
export { I18NManagerStore };
/**
 * For elements that register with the manager directly instead of through
 * I18NMixin (which does this on its own): release the manager's
 * registrations of `context` when it leaves the page, so the registry does
 * not keep it alive. Call from disconnectedCallback.
 * @param {HTMLElement} context
 */
export function releaseLocalization(context) {
  if (
    !context ||
    !I18NManagerStore ||
    !I18NManagerStore.deregisterLocalization
  ) {
    return;
  }
  const details = I18NManagerStore.elements.filter(
    (e) => e.context === context,
  );
  if (details.length) {
    context.__i18nReleased = details;
    context.__i18nLangAtDisconnect = I18NManagerStore.lang;
    I18NManagerStore.deregisterLocalization(context);
  }
}
/**
 * Register again what releaseLocalization removed, when the element comes
 * back (the HAX editor moves elements by removing and re-adding them). Call
 * from connectedCallback. Like I18NMixin, restores the English defaults when
 * the language went back to English while the element was away.
 * @param {HTMLElement} context
 */
export function restoreLocalization(context) {
  const details = context && context.__i18nReleased;
  if (!details || !I18NManagerStore) {
    return;
  }
  context.__i18nReleased = null;
  const lang = I18NManagerStore.lang || "";
  if (
    context._t &&
    lang !== context.__i18nLangAtDisconnect &&
    (lang === "en" || lang.startsWith("en-"))
  ) {
    context.t = { ...context._t };
  }
  details.forEach((detail) => I18NManagerStore.registerLocalization(detail));
}
// SuperClass to simplify wiring up and noticing changes to t values
// this is not required as you can simply use the event system
// to keep to 0 dependencies but this helps simplify and standardize
// integration with lots of downstream i18n files
export const I18NMixin = function (SuperClass) {
  return class extends SuperClass {
    /**
     * Life cycle
     */
    constructor() {
      super();
      if (!this.t) {
        this.t = {};
      }
    }
    /**
     * Registered again on reconnect when the manager let go of this element
     * (on disconnect, or by pruneDisconnected before it was ever connected).
     */
    connectedCallback() {
      if (super.connectedCallback) {
        super.connectedCallback();
      }
      if (
        this.__i18nDetail &&
        I18NManagerStore &&
        !I18NManagerStore.elements.some((e) => e.context === this)
      ) {
        // English after a language change made while we were away: the
        // manager only pushes non-English text on register, so restore the
        // defaults here
        const lang = I18NManagerStore.lang || "";
        if (
          this._t &&
          lang !== this.__i18nLangAtDisconnect &&
          (lang === "en" || lang.startsWith("en-"))
        ) {
          this.t = { ...this._t };
        }
        I18NManagerStore.registerLocalization(this.__i18nDetail);
        (this.__i18nShared || []).forEach((detail) =>
          I18NManagerStore.registerLocalization(detail),
        );
      }
    }
    /**
     * Let the manager drop this element so its registry does not keep it
     * alive after removal.
     */
    disconnectedCallback() {
      if (this.__i18nDetail && I18NManagerStore) {
        this.__i18nLangAtDisconnect = I18NManagerStore.lang;
        I18NManagerStore.deregisterLocalization(this);
      }
      if (super.disconnectedCallback) {
        super.disconnectedCallback();
      }
    }
    /**
     * Enhanced data reactivity for LitElement if available
     */
    static get properties() {
      return {
        ...super.properties,
        t: {
          type: Object,
        },
      };
    }
    /**
     * Set a property to a translated default and keep it translated.
     * Translations load after the constructor runs, so a value copied
     * from this.t there would otherwise stay in English. The property
     * follows this.t until something sets it to a different value
     * (an attribute, the author, the app), then it is left alone.
     * @param {String} prop property on this element
     * @param {String|Function} key this.t key, or (t) => value
     */
    i18nDefault(prop, key) {
      return this.i18nBind(this, prop, key);
    }
    /**
     * Same as i18nDefault for a field on any object (an option, a program
     * definition...). onChange(obj) runs after the field is re-translated.
     * @param {Object} obj
     * @param {String} field
     * @param {String|Function} key this.t key, or (t) => value
     * @param {Function} [onChange]
     */
    i18nBind(obj, field, key, onChange) {
      if (!this.__i18nBindings) {
        this.__i18nBindings = [];
      }
      const value = this._i18nValue(key);
      obj[field] = value;
      this.__i18nBindings.push({ obj, field, key, value, onChange });
      return value;
    }
    _i18nValue(key) {
      const t = this.t || {};
      return typeof key === "function" ? key(t) : t[key];
    }
    /**
     * Re-apply translated defaults; bindings whose value was changed by
     * something else are dropped.
     */
    _syncI18nBindings() {
      if (!this.__i18nBindings || this.__i18nBindings.length === 0) {
        return;
      }
      this.__i18nBindings = this.__i18nBindings.filter((b) => {
        if (b.obj[b.field] !== b.value) {
          return false;
        }
        const next = this._i18nValue(b.key);
        if (next !== undefined && !this._i18nSame(next, b.value)) {
          b.obj[b.field] = next;
          b.value = next;
          if (b.onChange) {
            b.onChange(b.obj);
          }
        }
        return true;
      });
    }
    // function keys build a new array / object each time; only swap it in
    // when the text in it actually changed
    _i18nSame(a, b) {
      if (a === b) {
        return true;
      }
      const plain = (v) =>
        v &&
        typeof v === "object" &&
        (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype);
      if (plain(a) && plain(b)) {
        try {
          return JSON.stringify(a) === JSON.stringify(b);
        } catch {
          return false;
        }
      }
      return false;
    }
    /**
     * An attribute written by an author is an explicit value, even when it
     * matches the English default, so stop translating that property.
     * Attributes Lit reflects during its own update don't count.
     *
     * A `t` attribute adds to the element's strings, it never replaces them:
     * content saved by older editors carries the strings the element had
     * then, and any string added since would be missing.
     */
    attributeChangedCallback(name, oldValue, value) {
      const strings = this.t;
      if (super.attributeChangedCallback) {
        super.attributeChangedCallback(name, oldValue, value);
      }
      if (name === "t" && this.t !== strings) {
        const saved = this.t;
        this.t =
          saved && typeof saved === "object" && !Array.isArray(saved)
            ? { ...strings, ...saved }
            : strings;
      }
      if (
        this.__i18nInUpdate ||
        !this.__i18nBindings ||
        !this.constructor.elementProperties
      ) {
        return;
      }
      this.__i18nBindings = this.__i18nBindings.filter((b) => {
        if (b.obj !== this) {
          return true;
        }
        const options = this.constructor.elementProperties.get(b.field);
        if (!options || options.attribute === false) {
          return true;
        }
        const attribute =
          typeof options.attribute === "string"
            ? options.attribute
            : String(b.field).toLowerCase();
        return attribute !== name;
      });
    }
    update(changedProperties) {
      this.__i18nInUpdate = true;
      try {
        if (super.update) {
          super.update(changedProperties);
        }
      } finally {
        this.__i18nInUpdate = false;
      }
    }
    /**
     * LitElement: translations arrive as a new this.t, which schedules an update
     */
    willUpdate(changedProperties) {
      if (super.willUpdate) {
        super.willUpdate(changedProperties);
      }
      if (changedProperties.has("t")) {
        this._syncI18nBindings();
      }
    }
    // pass through to the manager, automatically adding some namespace values
    registerLocalization(detail) {
      // ensure we have a namespace for later use
      if (
        !detail.namespace &&
        detail.context &&
        detail.context.tagName &&
        detail.context.tagName
      ) {
        detail.namespace = detail.context.tagName.toLowerCase();
      }
      // support fallback calls for requestUpdate; you can always supply one
      if (!detail.updateCallback) {
        if (detail.context.requestUpdate) {
          detail.updateCallback = "requestUpdate";
          // automatically set for common VanillaJS convention
        } else if (detail.context.render) {
          detail.updateCallback = "render";
        }
      }
      // auto-detect localePath if we have a basePath
      // this is another short hand that allows for enforcing the location
      // of the locales bucket of files. You can define where these are
      // per request but this helps simplify the original implementation
      if (!detail.localesPath && detail.basePath) {
        // clean up path and force adding locales. part security thing as well
        detail.localesPath = `${decodeURIComponent(
          detail.basePath,
        )}/../locales`;
      }
      // register the localization directly, skipping event
      // this also ensures that things leveraging the Mixin will never miss
      // the singleton being registered
      if (I18NManagerStore) {
        // remember our own registration so it can be restored on reconnect
        if (detail.context === this && Array.isArray(detail.keys)) {
          this.__i18nShared = [...(this.__i18nShared || []), detail];
        } else if (detail.context === this && !this.__i18nDetail) {
          this.__i18nDetail = detail;
          this.__i18nMixinManaged = true;
        }
        I18NManagerStore.registerLocalization(detail);
      }
    }
  };
};
