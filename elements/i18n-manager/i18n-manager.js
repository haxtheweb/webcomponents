/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement } from "lit";
// register globally so we can make sure there is only one
globalThis.I18NManagerStore = globalThis.I18NManagerStore || {};
globalThis.I18NManagerStore.requestAvailability = () => {
  if (!globalThis.I18NManagerStore.instance && globalThis.document) {
    if (globalThis.document && globalThis.document.body) {
      globalThis.I18NManagerStore.instance =
        globalThis.document.createElement("i18n-manager");
      globalThis.document.body.appendChild(
        globalThis.I18NManagerStore.instance,
      );
    } else {
      // no body to attach to (server side render): a detached instance is
      // inert, it only keeps the registration bookkeeping so importers that
      // call I18NManagerStore.registerLocalization at import time don't throw
      globalThis.I18NManagerStore.instance = new I18NManager();
    }
  }
  return globalThis.I18NManagerStore.instance;
};
const FALLBACK_LANG = "en";
const FALLBACK_DIR = "ltr";

/**
 * Turn a loaded translation-manifest.json into namespace -> language list.
 * The generator (scripts/generate-translation-manifest.js) writes each
 * distinct language list once in `languageSets` and stores its index per
 * namespace; namespaces that share a list share one array in memory. A
 * manifest with plain arrays per namespace (no languageSets) is used as is.
 * @param {object} data parsed manifest file
 * @returns {object} namespace -> array of language codes
 */
export function expandTranslationManifest(data) {
  const list = data && data.manifest ? data.manifest : {};
  const sets =
    data && Array.isArray(data.languageSets) ? data.languageSets : null;
  if (!sets) {
    return list;
  }
  const expanded = {};
  Object.keys(list).forEach((namespace) => {
    const value = list[namespace];
    expanded[namespace] = typeof value === "number" ? sets[value] || [] : value;
  });
  return expanded;
}
/**
 * `i18n-manager`
 * `internationalization management singleton and helper classes`
 * @demo demo/index.html
 * @element i18n-manager
 */
class I18NManager extends LitElement {
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.windowControllers = new AbortController();
    // fetch caching to reduce calls for json files
    this.fetchTargets = {};
    // reference to all elements that care about localization
    this.elements = [];
    // quick set of all locales
    this.locales = new Set([]);
    // translation manifest (lazy loaded when needed)
    this.translationManifest = null;
    // code -> code whose files it reads (nn -> nb), from the manifest
    this.languageAliases = {};
    this.manifestLoaded = false;
    this.manifestLoading = false;
  }
  /**
   * Set document language from these common sources
   */
  get documentLang() {
    return (
      globalThis.document.body.getAttribute("xml:lang") ||
      globalThis.document.body.getAttribute("lang") ||
      globalThis.document.documentElement.getAttribute("xml:lang") ||
      globalThis.document.documentElement.getAttribute("lang") ||
      globalThis.navigator.language ||
      FALLBACK_LANG
    );
  }
  /**
   * Set document direction from these common sources
   */
  get documentDir() {
    return (
      globalThis.document.body.getAttribute("xml:dir") ||
      globalThis.document.body.getAttribute("dir") ||
      globalThis.document.documentElement.getAttribute("xml:dir") ||
      globalThis.document.documentElement.getAttribute("dir") ||
      FALLBACK_DIR
    );
  }
  /**
   * Life cycle
   */
  connectedCallback() {
    super.connectedCallback();
    this.__ready = true;
    // set initially based on document; writing attributes through the
    // lang/dir setters during construction is illegal for custom elements
    // (document.createElement throws NotSupportedError because the result
    // must not have attributes), so defer the writes until we connect and
    // only when the attribute has not been supplied already
    if (!this.getAttribute("lang")) {
      this.lang = this.documentLang;
    }
    if (!this.getAttribute("dir")) {
      this.dir = this.documentDir;
    }
    globalThis.addEventListener(
      "i18n-manager-register-element",
      this.registerLocalizationEvent.bind(this),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "languagechange",
      this.changeLanguageEvent.bind(this),
      { signal: this.windowControllers.signal },
    );

    // Observe document <html>/<body> for lang/dir attribute changes to keep in sync
    try {
      this._docObserver = new MutationObserver((mutations) => {
        let nextLang = null;
        let nextDir = null;
        mutations.forEach((m) => {
          if (m.type === "attributes") {
            const name = m.attributeName;
            if (name === "lang" || name === "xml:lang") {
              nextLang = this.documentLang;
            }
            if (name === "dir" || name === "xml:dir") {
              nextDir = this.documentDir;
            }
          }
        });
        if (nextLang && nextLang !== this.lang) {
          this.lang = nextLang;
        }
        if (nextDir && nextDir !== this.dir) {
          this.dir = nextDir;
        }
      });
      const opts = {
        attributes: true,
        attributeFilter: ["lang", "xml:lang", "dir", "xml:dir"],
      };
      if (globalThis.document && globalThis.document.documentElement) {
        this._docObserver.observe(globalThis.document.documentElement, opts);
      }
      if (globalThis.document && globalThis.document.body) {
        this._docObserver.observe(globalThis.document.body, opts);
      }
    } catch (e) {
      console.warn("i18n-manager: Failed to start document observer", e);
    }
  }
  /**
   * Life cycle
   */
  disconnectedCallback() {
    this.windowControllers.abort();
    if (this._docObserver) {
      try {
        this._docObserver.disconnect();
      } catch {
        // intentionally empty
      }
      this._docObserver = null;
    }
    super.disconnectedCallback();
  }
  /**
   * Browser level languagechange event
   */
  changeLanguageEvent(e) {
    // will trigger the language to update in all related elements
    // Use provided detail if available, otherwise fall back to current document language
    const next = e && e.detail ? e.detail : this.documentLang;
    if (next) {
      this.lang = next;
    }
  }
  /**
   * Register a localization via event; this allow for a 0 dependency solution!
   */
  registerLocalizationEvent(e) {
    let detail = this.detailNormalize(e.detail);
    // ensure we have a namespace and localesPath for later use
    // locales is optional for manifest-based detection
    if (detail.namespace && detail.localesPath) {
      this.registerLocalization(detail);
    }
  }
  /**
   * Apply normalization to all details bubbling up to improve
   * flexibility and patching to how other people implement our
   * API. This also can improve DX downstream by making educated
   * guesses as to intent (like namespace, localesPath, updateCallback)
   */
  detailNormalize(detail) {
    if (!detail.namespace && detail.context) {
      detail.namespace = detail.context.tagName.toLowerCase();
    }
    // support fallback calls for requestUpdate (LitElement) and render if nothing set
    if (!detail.updateCallback && detail.context) {
      if (detail.context.requestUpdate) {
        detail.updateCallback = "requestUpdate";
      } else if (detail.context.render) {
        detail.updateCallback = "render";
      }
    }
    if (!detail.localesPath && detail.basePath) {
      // clean up path and force adding locales. part security thing as well
      detail.localesPath = `${decodeURIComponent(detail.basePath)}/../locales`;
    }
    // minimum requirement to operate but still
    // should pull from other namespace if exists
    if (detail.context && detail.namespace) {
      // establish the fallback automatically if we are supplied defaults
      // keep the first defaults: a context registering again after a
      // disconnect may already hold translated text in t
      if (detail.context.t && !detail.context._t) {
        detail.context._t = { ...detail.context.t };
      } else if (detail.context.t && detail.context._t) {
        // a subclass registers after its parent did (both from their
        // constructors): add the defaults it brings, so resetting to the
        // defaults never blanks the subclass's own strings. Existing
        // defaults are kept as they are.
        for (const key of Object.keys(detail.context.t)) {
          if (!(key in detail.context._t)) {
            detail.context._t[key] = detail.context.t[key];
          }
        }
      }
      let match = this.elements.filter((el) => {
        // Match by namespace and localesPath, locales is optional for manifest-based
        if (el.namespace == detail.namespace && el.localesPath) {
          return true;
        }
      });
      if (match && match.length && match[0]) {
        detail.localesPath = match[0].localesPath;
        // Only copy locales if they exist (for legacy support)
        if (match[0].locales) {
          detail.locales = match[0].locales;
        }
      }
    }
    return detail;
  }
  /**
   * Register a localization with the manager.
   *
   * An element has one namespace of its own. Strings it gets from somewhere
   * else (a theme's reading settings come from HAXcms, an upload field's from
   * simple-fields) are translated in that place's files: register those with
   * `keys`, the names of just those strings, next to the element's own
   * registration. Only `keys` are ever set from that namespace, so nothing
   * else in it can replace the element's own words.
   */
  registerLocalization(detail) {
    // ensure no dual registration of context; meaning same object twice
    if (
      (detail.context &&
        Array.isArray(detail.keys) &&
        this.elements.filter((e) => {
          return (
            e.context === detail.context && e.namespace === detail.namespace
          );
        }).length === 0) ||
      (!detail.context &&
        this.elements.filter((e) => {
          return e.namespace === detail.namespace;
        }).length === 0) ||
      this.elements.filter((e) => {
        return e.context === detail.context;
      }).length === 0
    ) {
      detail = this.detailNormalize(detail);
      this.elements.push(detail);
      // sweep elements that were registered but never connected, now and then
      this.__registrationsSincePrune =
        (this.__registrationsSincePrune || 0) + 1;
      if (this.__registrationsSincePrune >= 100) {
        this.__registrationsSincePrune = 0;
        this.pruneDisconnected();
      }

      // store in this.locales for quick "do we support this" look up
      if (detail && detail.locales) {
        detail.locales.forEach(this.locales.add, this.locales);
      }
      // timing issue, see if we are ready + a language and that it happened PRIOR
      // to registration just now but match against locales we support
      // For manifest-based elements (no locales), always trigger update if language is set
      if (
        this.lang &&
        this.__ready &&
        ((detail.locales &&
          (detail.locales.includes(this.lang) ||
            detail.locales.includes(
              this.resolveLanguage(this.lang).split("-")[0],
            ))) ||
          (!detail.locales &&
            this.lang !== "en" &&
            !this.lang.startsWith("en-")))
      ) {
        // prevent flooding w/ lots of translatable elements
        clearTimeout(this._debounce);
        this._debounce = setTimeout(() => {
          this.updateLanguage(this.lang);
        }, 0);
      }
    }
  }
  /**
   * Remove every registration whose context is `context`. I18NMixin calls this
   * when its element disconnects, so the registry does not keep removed
   * elements (and everything they reference) alive for the life of the page.
   * The element registers again when it reconnects.
   */
  deregisterLocalization(context) {
    if (!context) {
      return;
    }
    this.elements = this.elements.filter((e) => e.context !== context);
  }
  /**
   * Drop registrations for I18NMixin elements that are not in the document.
   * Covers elements that were constructed but never connected, which never
   * get a disconnectedCallback. They register again if they ever connect.
   */
  pruneDisconnected() {
    this.elements = this.elements.filter(
      (e) =>
        !(
          e.context &&
          e.context.__i18nMixinManaged === true &&
          e.context.nodeType === 1 &&
          !e.context.isConnected
        ),
    );
  }
  /**
   * Lazy load the translation manifest only when needed (non-English language)
   */
  async loadTranslationManifest() {
    if (this.manifestLoaded) {
      return this.translationManifest;
    }
    // everyone asking while it is on its way waits for the one request
    if (!this.manifestLoading) {
      this.__manifestRequest = this._requestTranslationManifest();
    }
    return this.__manifestRequest || this.translationManifest;
  }
  async _requestTranslationManifest() {
    this.manifestLoading = true;
    try {
      const manifestUrl = new URL(
        "./lib/translation-manifest.json",
        import.meta.url,
      ).href;
      const response = await fetch(manifestUrl);
      if (response.ok) {
        const data = await response.json();
        this.translationManifest = expandTranslationManifest(data);
        this.languageAliases = data.aliases || {};
        this.translatedLanguages =
          data._meta && Array.isArray(data._meta.languagesSupported)
            ? data._meta.languagesSupported
            : [];
        this.manifestLoaded = true;
      } else {
        console.warn(
          "Translation manifest not found, falling back to component locales",
        );
        this.translationManifest = {};
        this.manifestLoaded = true;
      }
    } catch (e) {
      console.warn("Failed to load translation manifest:", e.message);
      this.translationManifest = {};
      this.manifestLoaded = true;
    } finally {
      this.manifestLoading = false;
    }
    return this.translationManifest;
  }
  /**
   * Check if a namespace supports a specific language
   * Returns false if manifest is not loaded and language needs manifest
   *
   * The manifest only knows this build's own elements. One from somewhere else
   * (a plugin's front end, a site's custom/ code) isn't in it, so the
   * `locales` it registered with say what it has files for.
   */
  hasTranslation(namespace, language, locales) {
    if (!this.manifestLoaded || !this.translationManifest) {
      // If manifest isn't loaded but we need it, return false to let component locales handle it
      return false;
    }
    const known = this.translationManifest[namespace] || locales;
    return known && known.includes(language);
  }
  /**
   * The code whose translation files a language reads. A code that shares
   * another's files (`nn` reads `nb`, `fil-PH` reads `tl`) gives that code;
   * any other is returned as it is. Needs the manifest, so it changes nothing
   * until that is loaded.
   */
  resolveLanguage(lang) {
    if (typeof lang !== "string") {
      return lang;
    }
    const code = lang.toLowerCase().replace(/_/g, "-");
    return (
      this.languageAliases[code] ||
      this.languageAliases[code.split("-")[0]] ||
      lang
    );
  }
  /**
   * The first of these languages HAX is translated into, in the order given
   * (a browser's `navigator.languages`), or English when none is. English
   * needs no files, so nothing is fetched when it comes first.
   * @param {Array} languages language codes, most wanted first
   * @returns {Promise<String>} one of the codes given, or "en"
   */
  async matchLanguage(languages = []) {
    for (const lang of languages) {
      if (typeof lang !== "string" || !lang) {
        continue;
      }
      if (!this.needsManifest(lang)) {
        return lang;
      }
      await this.loadTranslationManifest();
      const code = this.resolveLanguage(lang);
      const known = this.translatedLanguages || [];
      if (known.includes(code) || known.includes(code.split("-")[0])) {
        return lang;
      }
    }
    return FALLBACK_LANG;
  }
  /**
   * Determine if we need to load the manifest for this language
   */
  needsManifest(language) {
    // Only load manifest for non-English languages
    return language && language !== "en" && !language.startsWith("en-");
  }
  /**
   * Fetch and parse JSON, returning false when URL/file is unavailable or invalid
   */
  async _fetchJsonTarget(fetchTarget) {
    try {
      const response = await fetch(fetchTarget);
      if (response && response.ok && response.json) {
        return await response.json();
      }
    } catch {
      // intentionally empty
    }
    return false;
  }
  /**
   * Convention we use
   */
  static get tag() {
    return "i18n-manager";
  }
  /**
   * Return language file for a specific context
   */
  async loadNamespaceFile(ns, lang = this.lang) {
    if (this.needsManifest(lang) && !this.manifestLoaded) {
      await this.loadTranslationManifest();
    }
    lang = this.resolveLanguage(lang);
    const langPieces = lang.split("-");
    let nsMatch = this.elements.filter((el) => {
      return el.namespace === ns;
    });
    // Use the first match for namespace info, multiple elements can share the same namespace
    if (nsMatch && nsMatch.length >= 1) {
      const el = nsMatch[0];

      // Check manifest first to avoid unnecessary requests
      const supportsExact = this.hasTranslation(ns, lang, el.locales);
      const supportsBase = this.hasTranslation(ns, langPieces[0], el.locales);

      // Fallback to component locales if manifest not loaded or doesn't contain info
      const componentSupportsExact = el.locales && el.locales.includes(lang);
      const componentSupportsBase =
        el.locales && el.locales.includes(langPieces[0]);

      // If we have manifest data, use it; otherwise fallback to component data
      const shouldLoadExact =
        supportsExact || (!this.manifestLoaded && componentSupportsExact);
      const shouldLoadBase =
        supportsBase || (!this.manifestLoaded && componentSupportsBase);

      // For manifest-based elements (no locales), try to load if manifest is loaded and supports it
      // or if manifest isn't loaded yet, attempt to load anyway (will 404 if not available)
      const isManifestBased = !el.locales;
      const shouldAttemptManifestLoad =
        isManifestBased &&
        this.needsManifest(lang) &&
        (supportsExact || supportsBase || !this.manifestLoaded);

      if (!shouldLoadExact && !shouldLoadBase && !shouldAttemptManifestLoad) {
        return {};
      }

      let fetchTarget = "";
      if (shouldLoadExact || (isManifestBased && supportsExact)) {
        fetchTarget = `${el.localesPath}/${el.namespace}.${lang}.json`;
      } else if (shouldLoadBase || (isManifestBased && supportsBase)) {
        fetchTarget = `${el.localesPath}/${el.namespace}.${langPieces[0]}.json`;
      } else if (
        isManifestBased &&
        !this.manifestLoaded &&
        this.needsManifest(lang)
      ) {
        // For manifest-based elements, try exact match first when manifest not loaded yet
        fetchTarget = `${el.localesPath}/${el.namespace}.${lang}.json`;
      }

      if (fetchTarget == "") {
        return {};
      }

      // see if we had this previous to avoid another request
      if (!this.fetchTargets[fetchTarget]) {
        this.fetchTargets[fetchTarget] =
          await this._fetchJsonTarget(fetchTarget);
      }
      return this.fetchTargets[fetchTarget];
    }
  }
  /**
   * The element's strings with the ones from `data` set: all of them, or
   * only its `keys` when it takes just those from this namespace.
   */
  _withStrings(el, data) {
    const t = { ...el.context.t };
    const ids = Array.isArray(el.keys) ? el.keys : Object.keys(data || {});
    ids.forEach((id) => {
      if (data && id in data) {
        t[id] = data[id];
      }
    });
    return t;
  }
  /**
   * trigger an update of the language after loading everything
   */
  async updateLanguage(lang) {
    if (lang) {
      // Load manifest if needed (only for non-English)
      if (this.needsManifest(lang) && !this.manifestLoaded) {
        await this.loadTranslationManifest();
      }
      lang = this.resolveLanguage(lang);
      const langPieces = lang.split("-");
      // get all exact matches as well as partial matches using manifest
      const processList = this.elements.filter((el) => {
        try {
          // Use manifest if available, fallback to component locales
          const supportsExact = this.hasTranslation(el.namespace, lang);
          const supportsBase = this.hasTranslation(el.namespace, langPieces[0]);
          // Fallback to component locales if not in manifest
          const componentSupportsExact =
            el.locales && el.locales.includes(lang);
          const componentSupportsBase =
            el.locales && el.locales.includes(langPieces[0]);

          // For elements without locales, include them if:
          // 1. The manifest is loaded and supports the language, OR
          // 2. The manifest isn't loaded yet but the language needs manifest (let's try to load it)
          const manifestBasedSupport =
            !el.locales &&
            ((this.manifestLoaded && (supportsExact || supportsBase)) ||
              (!this.manifestLoaded && this.needsManifest(lang)));

          return (
            supportsExact ||
            supportsBase ||
            componentSupportsExact ||
            componentSupportsBase ||
            manifestBasedSupport
          );
        } catch (e) {
          console.error("i18n registration incorrect in:", el, e);
        }
      });
      const fallBack = this.elements.filter((el) => {
        try {
          const supportsExact = this.hasTranslation(el.namespace, lang);
          const supportsBase = this.hasTranslation(el.namespace, langPieces[0]);
          const componentSupportsExact =
            el.locales && el.locales.includes(lang);
          const componentSupportsBase =
            el.locales && el.locales.includes(langPieces[0]);

          // For elements without locales, check if they're supported by manifest
          const manifestBasedSupport =
            !el.locales &&
            ((this.manifestLoaded && (supportsExact || supportsBase)) ||
              (!this.manifestLoaded && this.needsManifest(lang)));

          return (
            !supportsExact &&
            !supportsBase &&
            !componentSupportsExact &&
            !componentSupportsBase &&
            !manifestBasedSupport
          );
        } catch {
          return true; // Fallback on error
        }
      });
      // no matches found, now we should fallback to defaults in the elements
      if (fallBack.length !== 0) {
        // fallback to documentLanguage
        for (let i in fallBack) {
          let el = fallBack[i];
          // verify we have a context
          if (el.context) {
            // reset to the fallback language t value
            el.context.t = Array.isArray(el.keys)
              ? this._withStrings(el, el.context._t)
              : { ...el.context._t };
            // support a forced update / function to run when it finishes
            if (el.updateCallback) {
              el.context[el.updateCallback]();
            }
          }
        }
      }
      // run through and match exact matches
      for (let i in processList) {
        let el = processList[i];
        let fetchTarget = "";
        // Use manifest checks first, fallback to component locales
        const supportsExact = this.hasTranslation(el.namespace, lang);
        const supportsBase = this.hasTranslation(el.namespace, langPieces[0]);
        const componentSupportsExact = el.locales && el.locales.includes(lang);
        const componentSupportsBase =
          el.locales && el.locales.includes(langPieces[0]);
        const isManifestBased = !el.locales;

        if (
          supportsExact ||
          componentSupportsExact ||
          (isManifestBased && supportsExact)
        ) {
          fetchTarget = `${el.localesPath}/${el.namespace}.${lang}.json`;
        } else if (
          supportsBase ||
          componentSupportsBase ||
          (isManifestBased && supportsBase)
        ) {
          fetchTarget = `${el.localesPath}/${el.namespace}.${langPieces[0]}.json`;
        } else if (
          isManifestBased &&
          !this.manifestLoaded &&
          this.needsManifest(lang)
        ) {
          // For manifest-based elements, try exact match first when manifest not loaded yet
          fetchTarget = `${el.localesPath}/${el.namespace}.${lang}.json`;
        }
        // Skip if no fetch target was determined
        if (!fetchTarget) {
          continue;
        }
        // see if we had this previous to avoid another request
        if (this.fetchTargets[fetchTarget]) {
          if (el.context) {
            let data = this.fetchTargets[fetchTarget];
            // a new object, so reactive elements notice the change
            el.context.t = this._withStrings(el, data);
            // support a forced update / function to run when it finishes
            if (el.updateCallback) {
              el.context[el.updateCallback]();
            }
          }
        } else {
          // request the json backing, then make JSON and set the associated values
          // @todo catch this if fetch target was previously requested
          this.fetchTargets[fetchTarget] =
            await this._fetchJsonTarget(fetchTarget);
          if (el.context) {
            let data = this.fetchTargets[fetchTarget];
            // a new object, so reactive elements notice the change
            el.context.t = this._withStrings(el, data);
            // support a forced update / function to run when it finishes
            if (el.updateCallback && el.context) {
              el.context[el.updateCallback]();
            }
          }
        }
      }
    }
  }
  /**
   * Life cycle
   */
  static get observedAttributes() {
    return ["lang", "dir"];
  }
  /**
   * Life cycle
   */
  attributeChangedCallback(attr, oldValue, newValue) {
    // notify of attr change
    if (attr === "lang" || attr === "dir") {
      this.dispatchEvent(
        new CustomEvent(`${attr}-changed`, {
          detail: {
            value: newValue,
          },
        }),
      );
    }
    // we are NOT moving to the default from something
    if (attr === "lang" && newValue && this.__ready) {
      this.updateLanguage(newValue);
    }
  }
  // getters and setters to map props to attributes
  get lang() {
    return this.getAttribute("lang");
  }
  set lang(val) {
    if (!val) {
      this.removeAttribute("lang");
    } else {
      this.setAttribute("lang", val);
    }
  }
  get dir() {
    return this.getAttribute("dir");
  }
  set dir(val) {
    if (!val) {
      this.removeAttribute("dir");
    } else {
      this.setAttribute("dir", val);
    }
  }
}
globalThis.customElements.define(I18NManager.tag, I18NManager);
export { I18NManager };
// created after the class exists so the no-body (SSR) path can construct it
export const I18NManagerStore =
  globalThis.I18NManagerStore.requestAvailability();
