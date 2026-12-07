/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import {
  configureHAXCMSSiteApiRegistry,
  deferHAXCMSSiteApiRegistry,
} from "@haxtheweb/haxcms-elements/lib/core/utils/haxcms-site-api-registry.js";

/**
 * `haxcms-editor-builder`
 * Figure out what our context is and setup based on that
 *
 * @microcopy - the mental model for this element
 * - something called us asking to provide an authoring solution
 * - we need to decide based on environment if this supports php, nodejs, beaker, a demo or none
 */
class HAXCMSEditorBuilder extends HTMLElement {
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "haxcms-editor-builder";
  }
  /**
   * ready life cycle
   */
  constructor() {
    super();
    this.windowControllers = new AbortController();
    this.__editorUILoadingPromise = null;
    this.__editorLoadedHandler = this.editorLoaded.bind(this);
    globalThis.HAXCMS.requestAvailability().storePieces.editorBuilder = this;
    globalThis.addEventListener(
      "haxcms-site-editor-loaded",
      this.__editorLoadedHandler,
      { signal: this.windowControllers.signal },
    );
    this._syncStoreAppSettings();
    this.applyContext();
  }
  connectedCallback() {
    if (super.connectedCallback) {
      super.connectedCallback();
    }
    this._dedupeEditorUIElements();
    this.dispatchEvent(
      new CustomEvent("haxcms-editor-builder-ready", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: this,
      }),
    );
  }
  disconnectedCallback() {
    this.windowControllers.abort();
    if (super.disconnectedCallback) {
      super.disconnectedCallback();
    }
  }
  _syncStoreAppSettings() {
    if (globalThis.appSettings && typeof globalThis.appSettings === "object") {
      store.appSettings = globalThis.appSettings;
      // session-driven environments hand us a JWT up front; otherwise wait
      // until the registry is needed (see deferHAXCMSSiteApiRegistry)
      if (store.appSettings.jwt) {
        configureHAXCMSSiteApiRegistry(store.appSettings);
      } else {
        deferHAXCMSSiteApiRegistry(store.appSettings);
      }
    }
  }
  _hasGlobalConnectionSettings() {
    return (
      globalThis.appSettings &&
      typeof globalThis.appSettings === "object" &&
      Object.keys(globalThis.appSettings).length > 0
    );
  }
  async _loadConnectionSettingsScript(scriptSrc = "") {
    if (this._hasGlobalConnectionSettings()) {
      this.__hasConnectionSettings = true;
      this._syncStoreAppSettings();
      return true;
    }
    if (
      globalThis.__haxcmsConnectionSettingsPromise &&
      typeof globalThis.__haxcmsConnectionSettingsPromise.then === "function"
    ) {
      const loaded = await globalThis.__haxcmsConnectionSettingsPromise;
      if (loaded) {
        this.__hasConnectionSettings = true;
        this._syncStoreAppSettings();
      }
      return loaded;
    }
    const resolvedScriptSrc =
      typeof scriptSrc === "string" && scriptSrc.trim() !== ""
        ? scriptSrc.trim()
        : "../../system/api/v1/session/connection-settings";
    globalThis.__haxcmsConnectionSettingsPromise = new Promise((resolve) => {
      let existingScript = null;
      if (globalThis.document && globalThis.document.querySelector) {
        existingScript = globalThis.document.querySelector(
          "script[data-haxcms-connection-settings]",
        );
      }
      if (
        existingScript &&
        existingScript.getAttribute(
          "data-haxcms-connection-settings-loaded",
        ) === "true"
      ) {
        resolve(true);
        return;
      }
      const script =
        existingScript || globalThis.document.createElement("script");
      script.setAttribute("data-haxcms-connection-settings", "true");
      script.src = resolvedScriptSrc;
      script.addEventListener(
        "load",
        () => {
          script.setAttribute("data-haxcms-connection-settings-loaded", "true");
          resolve(true);
        },
        { once: true },
      );
      script.addEventListener(
        "error",
        () => {
          resolve(false);
        },
        { once: true },
      );
      if (!existingScript) {
        globalThis.document.documentElement.appendChild(script);
      }
    }).then((loaded) => {
      if (!loaded) {
        globalThis.__haxcmsConnectionSettingsPromise = null;
      }
      return loaded;
    });
    let loaded = await globalThis.__haxcmsConnectionSettingsPromise;
    // a script that loads is not proof of settings: a sign-in page or an
    // error page answering in its place loads too, and sets nothing.
    // Ask once more (past any cache) before going on without a backend.
    if (
      loaded &&
      !this._hasGlobalConnectionSettings() &&
      !this.__settingsRetried
    ) {
      this.__settingsRetried = true;
      globalThis.__haxcmsConnectionSettingsPromise = null;
      const stale = globalThis.document.querySelector(
        "script[data-haxcms-connection-settings]",
      );
      if (stale) {
        stale.remove();
      }
      const retryUrl = new URL(resolvedScriptSrc, globalThis.location.href);
      retryUrl.searchParams.set("_", String(Date.now()));
      return this._loadConnectionSettingsScript(retryUrl.href);
    }
    if (loaded && !this._hasGlobalConnectionSettings()) {
      loaded = false;
      globalThis.__haxcmsConnectionSettingsPromise = null;
      console.warn(
        `HAXcms connection settings did not load from ${resolvedScriptSrc}; editing is off until the page reloads`,
      );
    }
    if (loaded) {
      this.__hasConnectionSettings = true;
      this._syncStoreAppSettings();
    }
    return loaded;
  }
  _getEditorUIElements() {
    const elements = [];
    if (!(globalThis.document && globalThis.document.querySelectorAll)) {
      return elements;
    }
    globalThis.document
      .querySelectorAll("haxcms-site-editor-ui")
      .forEach((el) => {
        elements.push(el);
      });
    return elements;
  }
  _dedupeEditorUIElements() {
    const elements = this._getEditorUIElements();
    if (elements.length === 0) {
      return;
    }
    let keep = null;
    if (
      store.cmsSiteEditor.haxCmsSiteEditorUIElement &&
      elements.includes(store.cmsSiteEditor.haxCmsSiteEditorUIElement)
    ) {
      keep = store.cmsSiteEditor.haxCmsSiteEditorUIElement;
    } else {
      keep = elements[0];
    }
    if (elements.length > 1) {
      elements.forEach((el) => {
        if (el !== keep && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      });
    }
    store.cmsSiteEditor.haxCmsSiteEditorUIElement = keep;
  }

  _attachEditorUIElement() {
    if (!store.cmsSiteEditor.haxCmsSiteEditorUIElement) {
      return;
    }
    if (store.cmsSiteEditor.haxCmsSiteEditorUIElement.isConnected) {
      return;
    }
    if (this.parentNode) {
      this.parentNode.insertBefore(
        store.cmsSiteEditor.haxCmsSiteEditorUIElement,
        this,
      );
    } else if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.appendChild(
        store.cmsSiteEditor.haxCmsSiteEditorUIElement,
      );
    }
    // reveal as soon as the first render has landed; no slide-in delay
    const editorUI = store.cmsSiteEditor.haxCmsSiteEditorUIElement;
    const reveal = () => {
      if (editorUI) {
        editorUI.painting = false;
      }
    };
    if (editorUI && editorUI.updateComplete) {
      editorUI.updateComplete.then(reveal, reveal);
    } else {
      reveal();
    }
  }
  /**
   * Resolves once the site builder has a fresh copy of site.json and the
   * page for the logged-in user (or after a short cap), so the editor never
   * starts from a cached or preloaded copy.
   */
  _freshManifestReady() {
    const builder =
      globalThis.HAXCMS.requestAvailability().storePieces.siteBuilder;
    if (!builder || !builder.freshManifestReady) {
      return Promise.resolve();
    }
    return Promise.race([
      builder.freshManifestReady,
      new Promise((resolve) => setTimeout(resolve, 8000)),
    ]);
  }
  editorLoaded(e) {
    this._freshManifestReady().then(() => this._editorLoaded(e));
  }
  _editorLoaded(_e) {
    this._dedupeEditorUIElements();
    if (
      (!store.cmsSiteEditor.haxCmsSiteEditorUIElement ||
        !store.cmsSiteEditor.haxCmsSiteEditorUIElement.isConnected) &&
      this._getEditorUIElements().length > 0
    ) {
      store.cmsSiteEditor.haxCmsSiteEditorUIElement =
        this._getEditorUIElements()[0];
    }
    if (
      store.cmsSiteEditor.haxCmsSiteEditorUIElement &&
      store.cmsSiteEditor.haxCmsSiteEditorUIElement.isConnected
    ) {
      return;
    }
    if (store.cmsSiteEditor.haxCmsSiteEditorUIElement) {
      this._attachEditorUIElement();
      this._dedupeEditorUIElements();
      return;
    }
    if (this.__editorUILoadingPromise) {
      this.__editorUILoadingPromise.then(() => {
        this._dedupeEditorUIElements();
        this._attachEditorUIElement();
      });
      return;
    }
    // prettier-ignore
    this.__editorUILoadingPromise = import(
      "@haxtheweb/haxcms-elements/lib/core/haxcms-site-editor-ui.js"
    ).then(() => {
      if (!store.cmsSiteEditor.haxCmsSiteEditorUIElement) {
        store.cmsSiteEditor.haxCmsSiteEditorUIElement = globalThis.document.createElement(
          "haxcms-site-editor-ui"
        );
        for (let key in store.setupSlots) {
          switch (key) {
            case "haxcms-site-editor-ui-prefix-avatar":
            case "haxcms-site-editor-ui-prefix-buttons":
            case "haxcms-site-editor-ui-suffix-buttons":
            case "haxcms-site-editor-ui-main-menu":
            case "haxcms-site-editor-ui-topbar-character-button":
              for (let key2 in store.setupSlots[key])
              store.cmsSiteEditor.haxCmsSiteEditorUIElement.appendChild(
                store.setupSlots[key][key2]
              );
              break;
          }
        }
      }
      this._attachEditorUIElement();
      this._dedupeEditorUIElements();
    }).finally(() => {
      this.__editorUILoadingPromise = null;
    });
  }
  async applyContext(context = null) {
    if (!this.__appliedContext) {
      this.__appliedContext = true;
      // this allows forced context
      if (context == null) {
        context =
          globalThis.HAXCMS.requestAvailability().getApplicationContext();
      }
      if (["php", "nodejs", "desktop"].includes(context)) {
        let connectionSettingsScriptSrc = "";
        if (
          globalThis.appSettings &&
          typeof globalThis.appSettings === "object" &&
          globalThis.appSettings.connectionSettings
        ) {
          connectionSettingsScriptSrc =
            globalThis.appSettings.connectionSettings;
        } else {
          connectionSettingsScriptSrc =
            "../../system/api/v1/session/connection-settings";
        }
        await this._loadConnectionSettingsScript(connectionSettingsScriptSrc);
      }
      // demo's always fake that they have a connection so we can get the editing UI
      if (context == "demo") {
        this.__hasConnectionSettings = true;
      }
      // dynamic import if this isn't published tho we'll double check
      // that it's valid later
      if (
        !["published", "11ty"].includes(context) &&
        this.__hasConnectionSettings
      ) {
        const basePath =
          new URL("./haxcms-editor-builder.js", import.meta.url).href + "/../";
        // import and set the tag based on the context
        store.cmsSiteEditorBackend.tag = `haxcms-backend-${context}`;
        // delay import slightly to ensure global scope is there
        import(`${basePath}backends/${store.cmsSiteEditorBackend.tag}.js`).then(
          (_e) => {
            if (!store.cmsSiteEditorBackend.instance) {
              store.cmsSiteEditorBackend.instance =
                globalThis.document.createElement(
                  store.cmsSiteEditorBackend.tag,
                );
              globalThis.document.body.appendChild(
                store.cmsSiteEditorBackend.instance,
              );
            }
          },
        );
      }
    }
  }
}
globalThis.customElements.define(HAXCMSEditorBuilder.tag, HAXCMSEditorBuilder);
export { HAXCMSEditorBuilder };
