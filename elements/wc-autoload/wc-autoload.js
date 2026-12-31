/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import "@haxtheweb/dynamic-import-registry/dynamic-import-registry.js";
const loaderBasePath = (value) => {
  if (typeof value === "string") {
    return value;
  }
  return value instanceof URL ? value.href : "";
};
// register globally so we can make sure there is only one
globalThis.WCAutoload = globalThis.WCAutoload || {};
globalThis.WCAutoloadRegistry = globalThis.WCAutoloadRegistry || {};
// request if this exists. This helps invoke the element existing in the dom
// as well as that there is only one of them. That way we can ensure everything
// is rendered through the same modal
globalThis.WCAutoload.requestAvailability = () => {
  if (!globalThis.WCAutoload.instance) {
    globalThis.WCAutoload.instance =
      globalThis.document.createElement("wc-autoload");
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.appendChild(globalThis.WCAutoload.instance);
    }
  }
  return globalThis.WCAutoload.instance;
};

/**
 * wrapper on fetch that allows for retrying
 */
const fetch_retry = async (url, options, n) => {
  for (let i = 0; i < n; i++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      const isLastAttempt = i + 1 === n;
      if (isLastAttempt) throw err;
      // modest backoff so a transient CDN hiccup doesn't immediately retry
      // at full speed; attempt * 250ms (250ms, 500ms, ...)
      await new Promise((resolve) => setTimeout(resolve, (i + 1) * 250));
    }
  }
};

// the pass that loads the registries, while it runs; it settles either way
let registering = null;

/**
 * process the loading event in case we need to ensure timing is
 * better handled downstream.
 */
globalThis.WCAutoload.process = (_e) => {
  // the registries are still loading: wait for that pass, then process again.
  // Answering early told replace-tag the registry was ready while the elements
  // of a site's plugins were not in it, and it only asks once.
  if (registering) {
    return registering.then(() => globalThis.WCAutoload.process());
  }
  return new Promise((resolve, reject) => {
    // find the loader
    let loader = globalThis.WCAutoload.requestAvailability();
    loader.loaded = true;
    let list = {};
    // microtask timing to ensure window settings are accepted
    if (globalThis.WCAutoloadRegistryFileProcessed) {
      // mutation observer will pick up changes after initial load
      // but this gets us at load time with fallback support for legacy
      let target = document;
      if (loader.target) {
        target = loader.target;
        loader.processNewElement(target);
      }
      // hack to convert children into array; :not(:defined) limits the sweep
      // to not-yet-upgraded custom elements instead of every node in the tree
      target.querySelectorAll(":not(:defined)").forEach((el) => {
        if (el.tagName && !list[el.tagName]) {
          loader.processNewElement(el);
          list[el.tagName] = el.tagName;
        }
      });
      resolve("autoloader already processed");
    } else {
      let settled;
      registering = new Promise((done) => {
        settled = () => {
          registering = null;
          done();
        };
      });
      const register = async () => {
        // set the basePath if it exists
        // a base path is text (or a URL object), never an element of the
        // page that happens to carry the global's name as its id
        const basePath =
          loaderBasePath(globalThis.WCAutoloadBasePath) ||
          loaderBasePath(globalThis.WCGlobalBasePath);
        if (basePath) {
          loader.registry.basePath = basePath;
        }
        if (
          globalThis.WCAutoloadRegistryFile &&
          !globalThis.WCAutoloadRegistryFileProcessed
        ) {
          // support single string or multiple registries
          if (typeof globalThis.WCAutoloadRegistryFile === "string") {
            globalThis.WCAutoloadRegistryFile = [
              globalThis.WCAutoloadRegistryFile,
            ];
          }
          for (let i = 0; i < globalThis.WCAutoloadRegistryFile.length; i++) {
            await fetch_retry(
              globalThis.WCAutoloadRegistryFile[i],
              { priority: "high" },
              3,
            )
              .then(function (response) {
                return response.json();
              })
              .then(function (data) {
                globalThis.WCAutoloadRegistryFileProcessed = true;
                globalThis.WCAutoloadRegistry = {
                  ...globalThis.WCAutoloadRegistry,
                  ...data,
                };
              });
          }
        }
        // registries the site adds next to the built-in one, such as the
        // elements of its HAXcms plugins (haxcms-plugins spec/07 8.3)
        if (!globalThis.WCAutoloadPluginRegistryProcessed) {
          globalThis.WCAutoloadPluginRegistryProcessed = true;
          for (const url of siteRegistryURLs(globalThis.document)) {
            try {
              const response = await fetch(url, { priority: "high" });
              if (response.ok) {
                globalThis.WCAutoloadRegistry = mergeSiteRegistry(
                  globalThis.WCAutoloadRegistry,
                  await response.json(),
                  url,
                );
              }
            } catch (e) {
              console.warn(`wc-autoload: site registry ${url} not loaded`, e);
            }
          }
        }
        // build out the registry via events translated from object
        if (globalThis.WCAutoloadRegistry) {
          for (let i in globalThis.WCAutoloadRegistry) {
            loader.registry.register({
              tag: i,
              path: globalThis.WCAutoloadRegistry[i],
            });
          }
        }
        // mark the initial bulk registration complete so late register()
        // calls (from <wc-registry> blocks or the register event) can safely
        // dispatch dynamic-import-registry--new-registration without fanning
        // out a DOM query per entry during this bulk load.
        globalThis.WCAutoloadRegistryRegistered = true;
        let target = document;
        if (loader.target) {
          target = loader.target;
          loader.processNewElement(target);
        }
        // mutation observer will pick up changes after initial load
        // but this gets us at load time with fallback support for legacy
        // :not(:defined) limits the sweep to not-yet-upgraded custom elements
        target.querySelectorAll(":not(:defined)").forEach((el) => {
          if (el.tagName && !list[el.tagName]) {
            loader.processNewElement(el);
            list[el.tagName] = el.tagName;
          }
        });
        return "autoloader processed on the fly";
      };
      setTimeout(() => {
        register().then(resolve, reject).finally(settled);
      }, 0);
    }
  });
};
// function based allows for fallbacks due to timing on legacy browsers
globalThis.WCAutoload.initialProcess = () => {
  globalThis.WCAutoload.process().catch((e) => {
    console.warn(e);
  });
};
// Default eagerness is "dom" (DOMContentLoaded) so content components hydrate
// as soon as the DOM is parsed, without waiting for window.load (images,
// iframes, analytics). HAXcms/app-hax rely on this default. Consumers that
// explicitly want load-timing (e.g. non-HAXcms standalone usage) set
// globalThis.WCAutoloadEagerness = "load" to opt back into the old behavior.
if (
  globalThis.document &&
  globalThis.document.readyState &&
  globalThis.document.readyState !== "loading"
) {
  // already parsed (interactive/complete) -> process on the next microtask
  setTimeout(() => {
    globalThis.WCAutoload.initialProcess();
  }, 0);
} else if (globalThis.WCAutoloadEagerness === "load") {
  // explicit opt-back into window.load timing
  globalThis.addEventListener("load", globalThis.WCAutoload.initialProcess, {
    once: true,
  });
} else {
  // default: hydrate at DOMContentLoaded
  if (globalThis.addEventListener) {
    globalThis.addEventListener(
      "DOMContentLoaded",
      globalThis.WCAutoload.initialProcess,
      { once: true },
    );
  }
}

// edge case; definition to load comes in AFTER we have loaded the page
// and MutationObserver doesn't pick up the tag being there
// this could be the result of a slow page load for example
// in these cases; see the event of the item being in the registry
globalThis.WCAutoload.postLoaded = (e) => {
  setTimeout(() => {
    let loader = globalThis.WCAutoload.requestAvailability();
    if (
      loader.loaded &&
      globalThis.document.querySelectorAll(e.detail.tag).length > 0
    ) {
      loader.registry.loadDefinition(e.detail.tag);
    }
  }, 0);
};
// listen for new tags being registered
if (globalThis.addEventListener) {
  globalThis.addEventListener(
    "dynamic-import-registry--new-registration",
    globalThis.WCAutoload.postLoaded,
  );
}
/**
 * `wc-registry`
 * `optionally build the registry from the innerHTML of an element`
 * @element wc-registry
 */
/**
 * The extra registries a page names with <meta name="hax-plugin-registry">,
 * as absolute URLs. Security: only URLs on the page's own origin are used,
 * so markup cannot point the loader at another site's registry.
 * @param {Document} doc
 * @returns {string[]}
 */
export function siteRegistryURLs(doc) {
  if (!doc || typeof doc.querySelectorAll !== "function") {
    return [];
  }
  const out = [];
  doc.querySelectorAll('meta[name="hax-plugin-registry"]').forEach((meta) => {
    try {
      const url = new URL(meta.getAttribute("content") || "", doc.baseURI);
      if (
        url.origin === globalThis.location.origin &&
        !out.includes(url.href)
      ) {
        out.push(url.href);
      }
    } catch {
      // not a URL
    }
  });
  return out;
}

/**
 * A site registry merged into the built-in one. Built-in tags win, and only
 * entries pointing at this origin are taken: a site registry lists files the
 * site itself serves, never another origin's code or a build path.
 *
 * An entry is an absolute URL, or a path relative to the registry file itself
 * starting with "./" or "../" (haxtheweb/issues#3513): a static copy's plugin
 * registry (files/haxcms-managed/plugins/registry.json) names its files
 * beside it, so it works on any host. A relative entry is resolved against
 * `registryUrl` and kept as an absolute URL, under the same origin rule. Any
 * other form (a bare package path) would resolve against the build and is
 * not a site file, so it is dropped.
 * @param {Object} builtIn tag -> path
 * @param {Object} extra tag -> absolute URL, or "./" / "../" path
 * @param {string} [registryUrl] the registry's own absolute URL
 * @returns {Object}
 */
export function mergeSiteRegistry(builtIn, extra, registryUrl = "") {
  const out = { ...(builtIn || {}) };
  if (!extra || typeof extra !== "object") {
    return out;
  }
  for (const [tag, path] of Object.entries(extra)) {
    if (out[tag] || !/^[a-z][a-z0-9]*-[a-z0-9-]*$/.test(tag)) {
      continue;
    }
    const value = String(path);
    try {
      const relative = /^\.\.?\//.test(value);
      if (relative && !registryUrl) {
        continue;
      }
      const resolved = relative ? new URL(value, registryUrl) : new URL(value);
      if (resolved.origin === globalThis.location.origin) {
        out[tag] = relative ? resolved.href : value;
      }
    } catch {
      // not a URL: a bare path would resolve against the build
    }
  }
  return out;
}

class WcRegistry extends HTMLElement {
  /**
   * This is a convention, not the standard
   */
  static get tag() {
    return "wc-registry";
  }
  constructor() {
    super();
    this.loader = globalThis.WCAutoload.requestAvailability();
  }
  connectedCallback() {
    setTimeout(() => {
      if (this.children.length > 0 && this.children[0].tagName === "TEMPLATE") {
        // we don't trust no JS blobs :p
        try {
          let jsonList = JSON.parse(this.children[0].content.textContent);
          // register these items on the fly
          for (let i in jsonList) {
            this.loader.registry.register({
              tag: i,
              path: jsonList[i],
            });
          }
        } catch (e) {
          console.warn(e);
        }
      }
    }, 0);
  }
}
globalThis.customElements.define(WcRegistry.tag, WcRegistry);
/**
 * `wc-autoload`
 * `automatically load new tags in the dom`
 * @element wc-autoload
 */
class WcAutoload extends HTMLElement {
  /**
   * This is a convention, not the standard
   */
  static get tag() {
    return "wc-autoload";
  }
  constructor() {
    super();
    this.loaded = false;
    this.registry = globalThis.DynamicImportRegistry.requestAvailability();
    this.options = {
      childList: true,
      subtree: true,
    };
  }
  connectedCallback() {
    // listen for changes and then process any new node that has a tag name
    this._mutationObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          this.processNewElement(node);
        });
      });
    });
    // support window target
    if (globalThis.WCAutoloadOptions) {
      this.options = globalThis.WCAutoloadOptions;
    }
    setTimeout(() => {
      // support window target
      if (globalThis.WCAutoloadTarget) {
        this.target = globalThis.WCAutoloadTarget;
      } else {
        this.target = globalThis.document.body;
      }
      // listen on the body and deep children as well
      this._mutationObserver.observe(this.target, this.options);
    }, 0);
  }
  disconnectedCallback() {
    this._mutationObserver.disconnect();
  }
  /**
   * Also load definitions for tags added inside a shadow root, which the
   * document level observer can't see into. An editor that keeps its content
   * in a shadow root (h-a-x) registers it here, so a block placed or imported
   * there loads like it would on the page. Safe to call again for a root.
   * @param {ShadowRoot|Element} root
   */
  observeRoot(root) {
    if (!root || typeof root.querySelectorAll !== "function") {
      return;
    }
    if (!this.__roots) {
      this.__roots = new WeakSet();
    }
    if (!this.__roots.has(root)) {
      this.__roots.add(root);
      new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          mutation.addedNodes.forEach((node) => {
            this.processNewTree(node);
          });
        });
      }).observe(root, { childList: true, subtree: true });
    }
    // whatever is already there
    this.processNewTree(root);
  }
  /**
   * Process a node and the not yet defined elements inside it; content set
   * in one go (innerHTML) reports only its top level nodes as added.
   * @param {Node} node
   */
  processNewTree(node) {
    this.processNewElement(node);
    if (node && typeof node.querySelectorAll === "function") {
      const seen = {};
      node.querySelectorAll(":not(:defined)").forEach((el) => {
        if (!seen[el.tagName]) {
          seen[el.tagName] = true;
          this.processNewElement(el);
        }
      });
    }
  }
  /**
   * Process new elements
   */
  processNewElement(node) {
    // skip checks for self
    if (
      node.tagName &&
      node.tagName.includes("-") &&
      node.tagName !== "DYNAMIC-IMPORT-REGISTRY" &&
      node.tagName !== "WC-REGISTRY" &&
      node.tagName !== "WC-AUTOLOAD"
    ) {
      this.registry.loadDefinition(node.tagName);
    }
  }
}
globalThis.customElements.define(WcAutoload.tag, WcAutoload);
export { WcAutoload };
