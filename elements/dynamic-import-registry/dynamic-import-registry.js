/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// register globally so we can make sure there is only one
globalThis.DynamicImportRegistry = globalThis.DynamicImportRegistry || {};
// request if this exists. This helps invoke the element existing in the dom
// as well as that there is only one of them. That way we can ensure everything
// is rendered through the same modal
globalThis.DynamicImportRegistry.requestAvailability = () => {
  if (
    !globalThis.DynamicImportRegistry.instance &&
    globalThis.document &&
    globalThis.document.body
  ) {
    globalThis.DynamicImportRegistry.instance =
      globalThis.document.createElement("dynamic-import-registry");
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.appendChild(
        globalThis.DynamicImportRegistry.instance,
      );
    }
  } else if (
    !globalThis.DynamicImportRegistry.instance &&
    globalThis.document
  ) {
    // no body to attach to (server side render): a detached instance still
    // answers importers that use the singleton at import time
    globalThis.DynamicImportRegistry.instance = new DynamicImportRegistry();
  }
  return globalThis.DynamicImportRegistry.instance;
};
/**
 * `dynamic-import-registry`
 * `maintain manage the registration and usage of dynamic imports`
 * @element dynamic-import-registry
 */
class DynamicImportRegistry extends HTMLElement {
  static get tag() {
    return "dynamic-import-registry";
  }
  constructor(_delayRender = false) {
    super();
    this.windowControllers = new AbortController();
    // object for tracking what the registry is
    this.list = {};
    this.__loaded = {};
    this.basePath =
      new URL("./dynamic-import-registry.js", import.meta.url).href +
      "/../../../";
    if (globalThis.WCAutoloadBasePath) {
      this.basePath = globalThis.WCAutoloadBasePath;
    } else if (globalThis.WCGlobalBasePath) {
      this.basePath = globalThis.WCGlobalBasePath;
    }
  }
  connectedCallback() {
    globalThis.addEventListener(
      "dynamic-import-registry--register",
      this.registerDefinitionEvent.bind(this),
      { signal: this.windowControllers.signal },
    );
  }
  disconnectedCallback() {
    this.windowControllers.abort();
  }
  register(item) {
    // validate with basic test
    if (item.tag && item.path) {
      if (!this.list[item.tag]) {
        this.list[item.tag] = item.path;
        // Revive the late-registration safety net: notify the autoloader that
        // a new tag became available AFTER the initial bulk registration. The
        // guard on WCAutoloadRegistryRegistered (set by wc-autoload after its
        // bulk register loop) prevents fanning out a DOM query per entry during
        // the ~595-entry initial load. postLoaded then loads the definition if
        // the tag is already present in the DOM (e.g. late <wc-registry> blocks).
        if (
          globalThis.WCAutoloadRegistryRegistered &&
          globalThis.dispatchEvent
        ) {
          globalThis.dispatchEvent(
            new CustomEvent("dynamic-import-registry--new-registration", {
              detail: { tag: item.tag, path: item.path },
            }),
          );
        }
      }
    } else {
      console.warn(
        "DynamicImportRegistry: registration requires tag and path be set",
      );
    }
  }
  /**
   * This doesn't actually do the import, it just holds the definition
   */
  registerDefinitionEvent(e) {
    // validate with basic test
    if (e.detail.tag && e.detail.path) {
      this.register(e.detail);
    }
  }
  // returns path to tag from registry
  getPathToTag(tag) {
    if (this.list && tag && this.list[tag]) {
      return this.resolvePath(this.list[tag]);
    }
    return false;
  }
  /**
   * Where a registry path is imported from. A path is relative to basePath
   * (the CDN or local build); an absolute URL on this page's own origin is
   * used as given, which is how a HAXcms plugin's elements arrive
   * (haxcms-plugins spec/07 8.3). Security: an absolute URL on any other
   * origin stays relative to basePath, so a registry entry cannot point
   * the page at another site's code.
   */
  resolvePath(path) {
    try {
      const url = new URL(String(path));
      if (url.origin === globalThis.location.origin) {
        return url.href;
      }
    } catch {
      // not an absolute URL: relative to basePath
    }
    return `${this.basePath}${path}`;
  }
  /**
   * This implements the definition with checks to ensure it need not run
   */
  async loadDefinition(tag) {
    // must be lowercase
    tag = tag.toLowerCase();
    // only import if we already had it
    if (
      !globalThis.customElements.get(tag) &&
      this.list[tag] &&
      !this.__loaded[tag]
    ) {
      // let's assume it's there cause we got here
      // this can help things on polyfill environments
      this.__loaded[tag] = true;
      try {
        return await import(this.resolvePath(this.list[tag])).then((module) => {
          // dispatch custom event in case anyone cares
          this.dispatchEvent(
            new CustomEvent("dynamic-import-registry-loaded", {
              detail: {
                tag: tag,
                path: this.list[tag],
                module: module,
              },
            }),
          );
          return module;
        });
      } catch (e) {
        console.warn(this.resolvePath(this.list[tag]));
        console.warn(e);
        // fire on error too
        this.dispatchEvent(
          new CustomEvent("dynamic-import-registry-failure", {
            detail: {
              tag: tag,
              path: this.list[tag],
              module: null,
            },
          }),
        );
        return false;
      }
    }
  }
}
globalThis.customElements.define(
  DynamicImportRegistry.tag,
  DynamicImportRegistry,
);
export { DynamicImportRegistry };
