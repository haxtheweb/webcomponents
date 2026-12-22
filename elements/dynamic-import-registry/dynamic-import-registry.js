/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Invariant: a loader global is never an element of the page. A browser
// answers globalThis.<name> with the element that has that id or name whenever
// the page has no property called <name>, so page content could otherwise
// stand in for the address elements are imported from. Each name below becomes
// the page's own property (keeping a value the page set, dropping an element,
// a collection of elements or a frame's window), so content added to the page
// later cannot answer for it either. build.js (the magic script) keeps the
// same list and rule (scripts/magic-script/cache-check.js); this copy covers
// pages that load modules without it.
const LOADER_GLOBALS = [
  "WCGlobalBasePath",
  "WCGlobalCDNPath",
  "WCGlobalCDNTimeout",
  "WCGlobalRegistryFileName",
  "WCAutoload",
  "WCAutoloadBasePath",
  "WCAutoloadEagerness",
  "WCAutoloadOptions",
  "WCAutoloadPluginRegistryProcessed",
  "WCAutoloadRegistry",
  "WCAutoloadRegistryFile",
  "WCAutoloadRegistryFileProcessed",
  "WCAutoloadRegistryRegistered",
  "DynamicImportRegistry",
  "MicroFrontendRegistryConfig",
  "__appCDN",
  "__appCDNBlockFallback",
  "__appCDNDefineGuard",
  "__appCustomEnv",
];
function isFromPage(value) {
  if (
    value === null ||
    (typeof value !== "object" && typeof value !== "function")
  ) {
    return false;
  }
  try {
    return (
      typeof value.nodeType === "number" ||
      typeof value.namedItem === "function" ||
      value.window === value
    );
  } catch {
    // a frame from another site refuses to be read
    return true;
  }
}
function claimLoaderGlobals(target = globalThis) {
  LOADER_GLOBALS.forEach((name) => {
    try {
      const value = target[name];
      target[name] = isFromPage(value) ? undefined : value;
    } catch {
      // a page that froze the name keeps what it set
    }
  });
}
claimLoaderGlobals();
// a base path is text (or a URL object), never anything else a global holds
function loaderBasePath(value) {
  if (typeof value === "string") {
    return value;
  }
  return value instanceof URL ? value.href : "";
}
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
    const basePath =
      loaderBasePath(globalThis.WCAutoloadBasePath) ||
      loaderBasePath(globalThis.WCGlobalBasePath);
    if (basePath) {
      this.basePath = basePath;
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
export { DynamicImportRegistry, claimLoaderGlobals };
