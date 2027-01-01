/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
// deep imports keep the whole utils barrel off the first-paint path
import { encapScript, findTagsInHTML } from "@haxtheweb/utils/lib/safe-html.js";
import { wipeSlot } from "@haxtheweb/utils/lib/slot.js";
import { varExists } from "@haxtheweb/utils/lib/object-path.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { buildPageContentHTML } from "./utils/page-content-html.js";
import { pageOrSpecimen } from "./utils/HAXCMSSpecimen.js";
import { registryModuleURL } from "./utils/registry-module-url.js";
import { removeEditorArtifacts } from "./utils/editor-artifacts.js";
import {
  neutralizeStrayScripts,
  removeExternalScripts,
  sanitizeNodeTree,
} from "@haxtheweb/utils/lib/sanitize.js";
import { autorun, intercept, toJS } from "mobx";
import {
  store,
  HAXcmsStore,
  applySiteColorScheme,
} from "./haxcms-site-store.js";
import { HaxConsent } from "@haxtheweb/utils/lib/hax-consent.js";
import { watchLoginLink } from "./utils/site-login-link.js";
import {
  adoptHeldIframes,
  gateIframes,
} from "@haxtheweb/hax-consent-gate/lib/hax-consent-embeds.js";
import {
  applySiteDesignSystem,
  siteDesignSystemName,
} from "./utils/HAXCMSDesignSystems.js";
import "./haxcms-site-router.js";
import "@haxtheweb/simple-progress/simple-progress.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  getLanguageDirection,
  getLanguageRegistry,
} from "@haxtheweb/i18n-manager/lib/LanguageRegistry.js";

// right-to-left primary language subtags, so the site direction is known
// without fetching the language registry (same list the backends use for
// exports); the registry, when already loaded, covers the rest
// how long a page body fetched ahead of a visit stays usable, and how long
// the visitor stays on a page before next and previous are warmed
const WARM_PAGE_TTL = 120000;
const SIBLING_WARM_DELAY = 600;
const RTL_LANGUAGES = [
  "ar",
  "arc",
  "ckb",
  "dv",
  "fa",
  "he",
  "ks",
  "ku",
  "ps",
  "sd",
  "ug",
  "ur",
  "yi",
];
import { whenIdle } from "@haxtheweb/utils/lib/idle.js";
import {
  onNavigationIntent,
  requestedPreload,
  siteRootOf,
  speculate,
} from "./utils/HAXCMSNavigationPreload.js";
import { applySvgContrast } from "@haxtheweb/utils/lib/svg-contrast.js";
import "@haxtheweb/replace-tag/replace-tag.js";
// toggle store darkmode
function darkToggle(e) {
  // a saved light / dark choice wins over the device
  if (readPreference("hax.darkMode", null) !== null) {
    return;
  }
  if (e.matches) {
    // dark mode
    store.darkMode = true;
  } else {
    // light mode
    store.darkMode = false;
  }
}
/**
 * Security: one site builder runs a page. A second one found inside the first
 * (a `<haxcms-site-builder file="...">` that reached page content from an
 * import, the API or an older save) would load its own outline over the site
 * being viewed and show that site's pages in its place. A nested builder
 * loads nothing and hands the store nothing; what is inside it still renders.
 * The backends drop the tag on save; this covers content already stored and
 * statically published sites.
 */
const nestedSiteBuilders = new WeakMap();
function isNestedSiteBuilder(element) {
  // not an attached element (nothing to decide yet, nothing remembered)
  if (!element || element.nodeType !== 1 || !element.isConnected) {
    return false;
  }
  if (nestedSiteBuilders.has(element)) {
    return nestedSiteBuilders.get(element);
  }
  let nested = false;
  let node = element.parentNode;
  while (node) {
    if (node.localName === "haxcms-site-builder") {
      nested = true;
      break;
    }
    // walk out of a shadow root to the element that hosts it
    node = node.parentNode || node.host || null;
  }
  nestedSiteBuilders.set(element, nested);
  if (nested) {
    console.warn(
      "haxcms-site-builder: ignored a site builder inside page content; only the page's own builder loads a site",
    );
  }
  return nested;
}
/**
 * `haxcms-site-builder`
 * `build the site and everything off of this`
 * @microcopy - the mental model for this element
 * - This is a factory element, it doesn't do much on its own visually
 * - it loads a site.json file and then utilizes this data in order to construct
 *   what theme it should load (element) in order to get everything off and running
 */
/**
 * The DOM form of replaceTagReplacement, for content already in the page:
 * every custom element under root (except the excluded tags and replace-tag
 * itself) becomes <replace-tag with="tag"> with the same attributes and
 * children, so it loads when it comes into view, the way inserted content
 * does. Content inside <template> is left as it is.
 * @param {ParentNode} root
 * @param {Array<String>} excluded tag names to leave alone
 * @returns {Number} how many elements were replaced
 */
export function replaceTagsInPlace(root, excluded = []) {
  if (!root || !root.querySelectorAll) {
    return 0;
  }
  const doc = root.ownerDocument || globalThis.document;
  // replace-tag is built in an inert document and upgrades as it goes in:
  // created in the page, it would run its constructor before it has a
  // "with" attribute or children to read
  const inert = doc.implementation.createHTMLDocument("");
  let replaced = 0;
  // document order puts a parent before its children; each element is
  // moved whole, so its children are found again inside the replacement
  root.querySelectorAll("*").forEach((el) => {
    const tag = el.tagName.toLowerCase();
    if (
      tag.indexOf("-") === -1 ||
      tag === "replace-tag" ||
      excluded.includes(tag) ||
      !el.isConnected
    ) {
      return;
    }
    const replacement = inert.createElement("replace-tag");
    replacement.setAttribute("with", tag);
    for (let i = 0; i < el.attributes.length; i++) {
      const attr = el.attributes[i];
      if (attr.name !== "with") {
        replacement.setAttribute(attr.name, attr.value);
      }
    }
    while (el.firstChild) {
      replacement.appendChild(el.firstChild);
    }
    el.replaceWith(replacement);
    replaced++;
  });
  return replaced;
}

/**
 * Load the definitions of the custom elements under root that aren't
 * defined yet, each when it comes near the viewport, without touching the
 * elements: they stay where they are, as painted, and upgrade in place once
 * their definition arrives. For content a server already drew
 * (haxtheweb/issues#3431): swapping it for replace-tag put a "Loading..."
 * placeholder where the painted element was, then the element back, and
 * each swap moved everything below it. Content inside <template> is left
 * alone, as with replaceTagsInPlace.
 * @param {ParentNode} root
 * @param {Array<String>} excluded tag names to leave alone
 * @param {Function} [load] loads one tag's definition (the registry by default)
 * @returns {Number} how many elements are waiting for a definition
 */
export function loadInPlaceWhenSeen(root, excluded = [], load = null) {
  if (!root || !root.querySelectorAll) {
    return 0;
  }
  const registry = globalThis.customElements;
  const requested = new Set();
  const loadTag =
    load ||
    ((tag) =>
      import("@haxtheweb/wc-autoload/wc-autoload.js").then(() =>
        globalThis.WCAutoload.process().then(() =>
          globalThis.WCAutoload.requestAvailability().registry.loadDefinition(
            tag,
          ),
        ),
      ));
  const request = (tag) => {
    if (requested.has(tag) || (registry && registry.get(tag))) {
      return;
    }
    requested.add(tag);
    Promise.resolve()
      .then(() => loadTag(tag))
      .catch(() => {
        // a tag the registry doesn't know stays as it was painted
      });
  };
  const waiting = [];
  root.querySelectorAll("*").forEach((el) => {
    const tag = el.tagName.toLowerCase();
    if (
      tag.indexOf("-") === -1 ||
      excluded.includes(tag) ||
      (registry && registry.get(tag))
    ) {
      return;
    }
    waiting.push(el);
  });
  if (!waiting.length) {
    return 0;
  }
  if (typeof globalThis.IntersectionObserver !== "function") {
    waiting.forEach((el) => request(el.tagName.toLowerCase()));
    return waiting.length;
  }
  // a little before it is on screen, so most finish before they are seen
  const observer = new globalThis.IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          request(entry.target.tagName.toLowerCase());
        }
      });
    },
    { rootMargin: "200px 0px" },
  );
  waiting.forEach((el) => observer.observe(el));
  return waiting.length;
}

/**
 * The theme a static page's server drew inside the builder, or null: a
 * direct child carrying the haxcms-theme-element class and the
 * data-haxcms-ssr marker the static renderer writes (haxtheweb/issues#3431).
 * @param {HTMLElement} builder
 * @returns {HTMLElement|null}
 */
/**
 * The URL a site's theme module loads from. A registry path
 * ("@haxtheweb/<package>/<file>.js") resolves next to this package; a site's
 * own theme ("./custom/build/custom.es6.js") resolves against the site's
 * base address and must stay on the site's origin.
 * @param {String} path metadata.theme.path
 * @returns {String} the module URL
 */
export function themeModuleURL(path) {
  const value = String(path || "");
  if (value.startsWith("@")) {
    return registryModuleURL(value);
  }
  const base =
    globalThis.document && globalThis.document.baseURI
      ? globalThis.document.baseURI
      : import.meta.url;
  const url = new URL(value, base);
  if (globalThis.location && url.origin !== globalThis.location.origin) {
    throw new Error("theme path must be on this site: " + value);
  }
  return url.href;
}
export function serverShellTheme(builder) {
  const children = builder && builder.children ? builder.children : [];
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (
      child.classList &&
      child.classList.contains("haxcms-theme-element") &&
      child.hasAttribute("data-haxcms-ssr") &&
      child.tagName.indexOf("-") !== -1
    ) {
      return child;
    }
  }
  return null;
}

/**
 * Where the closing tag of an element starts, counting the elements of the
 * same kind inside it.
 * @param {String} html
 * @param {String} tag name of the element
 * @param {Number} from where its opening tag starts
 * @returns {Number} -1 when it is never closed
 */
export function closingTagAt(html, tag, from) {
  const opening = "<" + tag;
  const closing = "</" + tag + ">";
  let depth = 0;
  let at = from;
  while (at !== -1) {
    const close = html.indexOf(closing, at);
    if (close === -1) {
      return -1;
    }
    let open = html.indexOf(opening, at);
    while (open !== -1 && !/[\s/>]/.test(html.charAt(open + opening.length))) {
      open = html.indexOf(opening, open + 1);
    }
    if (open !== -1 && open < close) {
      depth++;
      at = open + opening.length;
    } else {
      depth--;
      if (depth === 0) {
        return close;
      }
      at = close + closing.length;
    }
  }
  return -1;
}

class HAXCMSSiteBuilder extends I18NMixin(LitElement) {
  static get styles() {
    return [
      css`
        :host {
          display: block;
          position: relative;
        }
        :host([is-logged-in]:not([preview-mode])) {
          max-height: calc(100vh - 56px);
        }
        :host #slot {
          opacity: 0;
          visibility: hidden;
          transition: opacity var(--ddd-duration-normal, 0.3s) ease-in-out;
        }
        :host([theme-loaded]) #slot {
          opacity: 1;
          visibility: visible;
        }
        /* a page whose theme the server already drew shows it while the
           theme's code loads (haxtheweb/issues#3431) */
        :host([server-shell]) #slot {
          opacity: 1;
          visibility: visible;
          transition: none;
        }
        simple-progress {
          display: block;
          width: 100%;
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          background-color: transparent;
          z-index: 1000;
          --simple-progress-active-color: var(
            --haxcms-color,
            rgba(255, 255, 255, 0.5)
          );
        }
        simple-progress[disabled] {
          display: none;
        }

        /* nothing moves with prefers-reduced-motion */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "haxcms-site-builder";
  }
  // render function
  render() {
    return html`
      <haxcms-site-router base-uri="${this.baseURI}"></haxcms-site-router>
      <simple-progress .disabled="${!this.loading}"></simple-progress>
      <div id="slot"><slot></slot></div>
      <slot name="haxcms-site-editor-ui-prefix-avatar"></slot>
      <slot name="haxcms-site-editor-ui-prefix-buttons"></slot>
      <slot name="haxcms-site-editor-ui-suffix-buttons"></slot>
      <slot name="haxcms-site-editor-ui-main-menu"></slot>
      <slot name="haxcms-site-editor-ui-topbar-character-button"></slot>
    `;
  }
  /**
   * Simple "two way" data binding from the element below via events
   */
  _updateManifest(data) {
    if (isNestedSiteBuilder(this)) {
      return;
    }
    this.manifest = { ...data };
    // bodies warmed against the old outline may be stale
    if (this.__warmPages) {
      this.__warmPages.clear();
    }
  }
  /**
   * Where a page's content is as the site's plugins leave it (glossary marks
   * its terms, a static copy says which blocks need the live site), or ""
   * when the page shell names no such place (haxtheweb/issues#3518).
   * Invariant: only for a visitor. Someone signed in works with the page's
   * stored content, so what a plugin adds is never saved into a page.
   */
  _pluginContentUrl(id) {
    if (!id || this.isLoggedIn || store.isLoggedIn || this.__editOnceStored) {
      return "";
    }
    const meta = globalThis.document.querySelector(
      'meta[name="hax-plugin-content"]',
    );
    const address = meta ? meta.getAttribute("content") || "" : "";
    if (!address.includes("{id}")) {
      return "";
    }
    try {
      const url = new URL(
        address.replace("{id}", () => encodeURIComponent(id)),
        globalThis.document.baseURI,
      );
      return url.origin === globalThis.location.origin ? url.href : "";
    } catch {
      return "";
    }
  }
  /**
   * Editing never starts from what a plugin drew: the stored page is read
   * first, then the editor opens. Signing in already asks for the stored
   * page; this holds when that answer is late or was lost.
   * @param {Object} change a mobx change to store.editMode
   * @returns {Object|null} the change, or null to hold it back
   */
  _editStoredPage(change) {
    if (change.newValue !== true || !this.__contentDrawnByPlugins) {
      return change;
    }
    this.__editOnceStored = store.activeId;
    this.__freshNextPage = true;
    this.loadPageData();
    return null;
  }
  /**
   * The address loadPageData fetches for a page body at location.
   */
  _pageBodyUrl(location, id = null) {
    let url =
      this._pluginContentUrl(id) || `${this.outlineLocation}${location}`;
    if (this._timeStamp) {
      url += (url.indexOf("?") !== -1 ? "&" : "?") + this._timeStamp;
    }
    return url;
  }
  /**
   * The warmed response for url, if one is still fresh; it is handed out once.
   */
  _takeWarmPage(url) {
    const warm = this.__warmPages.get(url);
    if (!warm) {
      return null;
    }
    this.__warmPages.delete(url);
    if (Date.now() - warm.at > WARM_PAGE_TTL) {
      return null;
    }
    return warm.response.then((r) => r.clone());
  }
  /**
   * Fetch a page's body before it is visited, and import the custom elements
   * it uses, so going there swaps content in without a network wait
   * (haxtheweb/issues#3468). Skipped while logged in: an editor's pages
   * change under them, and a warmed copy could be older than a save.
   */
  preloadPage(item) {
    if (
      !item ||
      !item.location ||
      item.id === store.activeId ||
      this.isLoggedIn ||
      isNestedSiteBuilder(this) ||
      item.location === "hax-internal-route.html" ||
      // a visitor can't open it, so asking only gets a 404
      `${item.metadata?.published}` === "false"
    ) {
      return false;
    }
    const url = this._pageBodyUrl(item.location, item.id);
    if (this.__warmPages.has(url)) {
      return false;
    }
    const response = fetch(url).then((r) => {
      if (!r.ok) {
        this.__warmPages.delete(url);
        return r;
      }
      r.clone()
        .text()
        .then((body) => this._defineAhead(body))
        .catch(() => {});
      return r;
    });
    response.catch(() => this.__warmPages.delete(url));
    this.__warmPages.set(url, { at: Date.now(), response });
    return true;
  }
  /**
   * Ask the autoloader for the definitions a page body needs, the same way it
   * does when the body is inserted. The body is only parsed into an inert
   * template to read tag names; it is never inserted or run.
   */
  _defineAhead(body) {
    const autoload = globalThis.WCAutoload;
    const loader =
      autoload && typeof autoload.requestAvailability === "function"
        ? autoload.requestAvailability()
        : null;
    if (!loader || typeof loader.processNewElement !== "function") {
      return;
    }
    const tpl = globalThis.document.createElement("template");
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- inert template: parsed only to read tag names, never inserted or run
    tpl.innerHTML = body;
    const seen = new Set();
    tpl.content.querySelectorAll("*").forEach((el) => {
      const tag = el.tagName.toLowerCase();
      if (
        tag.includes("-") &&
        !seen.has(tag) &&
        !globalThis.customElements.get(tag)
      ) {
        seen.add(tag);
        loader.processNewElement(el);
      }
    });
  }
  /**
   * The outline item a link to this site points at, or null.
   */
  _itemForHref(href) {
    const items = (store.manifest && store.manifest.items) || [];
    if (!items.length) {
      return null;
    }
    let to;
    try {
      to = new URL(href, globalThis.document.baseURI);
    } catch {
      return null;
    }
    const base = new URL(globalThis.document.baseURI).pathname;
    if (
      to.origin !== globalThis.location.origin ||
      !to.pathname.startsWith(base)
    ) {
      return null;
    }
    const slug = decodeURIComponent(to.pathname.slice(base.length)).replace(
      /\/$/,
      "",
    );
    if (slug === "" || slug === "index.html") {
      return items[0];
    }
    return items.find((item) => item.slug === slug) || null;
  }
  /**
   * What a wanted link (hover, focus, touch) gets: a page of this site has
   * its body warmed; another HAXcms site, or a link that asks for it with
   * data-hax-preload, is prefetched or prerendered.
   */
  _linkWanted(link) {
    const asked = requestedPreload(link);
    if (asked) {
      speculate(link.href, asked);
      return;
    }
    const item = this._itemForHref(link.href);
    if (item) {
      this.preloadPage(toJS(item));
      return;
    }
    const toSite = siteRootOf(link.href);
    if (toSite && toSite !== siteRootOf(globalThis.location.href)) {
      speculate(link.href, "prefetch");
    }
  }
  hashCode(s) {
    return s.split("").reduce((a, b) => {
      a = (a << 5) - a + b.charCodeAt(0);
      return a & a;
    }, 0);
  }
  // normalize the application of IDs so that we can target parts
  // of the page for scroll and referencing in general via URL hash
  nodeNormalizeIDs(node) {
    if (
      node.tagName &&
      node.getAttribute("id") == null &&
      ["H1", "H2", "H3", "H4", "H5", "H6"].includes(node.tagName)
    ) {
      if (node.getAttribute("resource")) {
        node.setAttribute("id", node.getAttribute("resource"));
      } else {
        let id =
          node.tagName.toLowerCase() + "-" + this.hashCode(node.innerText);
        node.setAttribute("id", id);
      }
    }
  }
  _runPendingPageLoad(previousLocation = null, previousItemId = null) {
    const currentItem = toJS(store.activeItem);
    const currentItemId = currentItem && currentItem.id ? currentItem.id : null;
    const moved =
      (this.activeItemLocation &&
        this.activeItemLocation !== previousLocation) ||
      (currentItemId && previousItemId && currentItemId !== previousItemId);
    if (this.__pendingPageLoad || moved) {
      this.__pendingPageLoad = false;
      // a load asked for while the same page body was already on its way
      // gets the same answer: don't ask again. Anything that can change
      // the page (a save, a refresh, a newer site.json) changes the
      // request, so it is still fetched (haxtheweb/issues#3542 J2)
      if (!moved && this._samePageRequest(currentItemId)) {
        return;
      }
      this.loadPageData();
    }
  }
  /**
   * What the next page body request would be, to compare with the last one
   * @param {string|null} itemId the active item
   * @returns {string}
   */
  _pageRequestKey(itemId) {
    return JSON.stringify([
      this.outlineLocation,
      this.activeItemLocation,
      itemId,
      this._timeStamp,
      this.__pageRefresh || 0,
    ]);
  }
  /** whether the last page body fetched answers the next request too */
  _samePageRequest(itemId) {
    return (
      !this.__freshNextPage &&
      !!this.__lastPageRequest &&
      this.__lastPageRequest === this._pageRequestKey(itemId)
    );
  }
  /**
   * Draw what was just saved without waiting for the server: leaving the
   * editor showed the old text for as long as the save took
   * (haxtheweb/issues#3559 S58). The answer draws the page again from what
   * was stored; a save that failed puts back what was there.
   * @param {CustomEvent} e detail: itemId, and html (the editor's page) or
   *   failed: true
   */
  _pageSaving(e) {
    const { itemId, html, failed } = e.detail || {};
    const item = toJS(store.activeItem);
    if (
      !item ||
      String(item.id) !== String(itemId) ||
      this.__pageContentOwner !== item.id
    ) {
      this.__beforeSave = null;
      return;
    }
    if (failed) {
      const before = this.__beforeSave;
      this.__beforeSave = null;
      if (before && before.itemId === item.id && !store.editMode) {
        this._updateActiveItemContent(before.html, item);
      }
      return;
    }
    // the page's own body: its page-break is drawn from the outline, and
    // anything after another page-break becomes a page of its own
    const inert = globalThis.document.implementation.createHTMLDocument("");
    const holder = inert.createElement("div");
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- holder belongs to an inert document; content is sanitized before the live insert in _activeItemContentChanged
    holder.innerHTML = html;
    const breaks = holder.querySelectorAll("page-break");
    if (breaks.length > 1) {
      while (breaks[1].nextSibling) {
        breaks[1].nextSibling.remove();
      }
      breaks[1].remove();
    }
    if (breaks[0]) {
      breaks[0].remove();
    }
    this.__beforeSave = { itemId: item.id, html: this.__pageContent };
    this.__drawWithoutWait = true;
    this._updateActiveItemContent(holder.innerHTML, item);
    this.__drawWithoutWait = false;
  }
  _updateActiveItemContent(data, activeItem = null) {
    if (data) {
      // security: parse page HTML in an inert document (no browsing context)
      // so nothing in it runs or loads while ids are normalized; the live
      // insert happens later in _activeItemContentChanged after sanitizing
      const inert = globalThis.document.implementation.createHTMLDocument("");
      let tmp = inert.createElement("div");
      // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- tmp belongs to an inert document; content is sanitized before the live insert in _activeItemContentChanged
      tmp.innerHTML = data;
      // hosts add their own <script src> to every HTML file they serve (the
      // Vercel preview toolbar, dev-server reload sockets); drop those here
      // so they don't render as escaped `<script></script>` text
      removeExternalScripts(tmp);
      // editing state older editors saved into pages (role="textbox",
      // contenteditable, the text editor's highlight) never renders
      removeEditorArtifacts(tmp);
      for (const node of tmp.childNodes) {
        this.nodeNormalizeIDs(node);
      }
      data = tmp.innerHTML;
      // cheat to ensure we get a rebuild of the content in case
      // they only modified page title / other page-break based details
      this.__pageContent = data;
      const resolvedActiveItem = activeItem
        ? activeItem
        : toJS(store.activeItem);
      if (resolvedActiveItem && resolvedActiveItem.id) {
        this.__pageContentOwner = resolvedActiveItem.id;
      }
      // the after-first-content queue runs when this content is on screen
      // (_setThemeBusyState), not here: the insert waits for the theme, so
      // flushing at fetch time started idle work (site.json revalidation,
      // the toast) while the theme was still downloading;
      // haxtheweb/issues#3431
      this._activeItemContentChanged(this.__pageContent, resolvedActiveItem);
    }
    // punt, we didn't find anything
    else if (
      store.cmsSiteEditorBackend.instance &&
      store.cmsSiteEditorBackend.instance.updateActiveItemContent
    ) {
      store.cmsSiteEditorBackend.instance.updateActiveItemContent();
    }
  }
  display404Error() {
    if (store.themeElement) {
      // security: the requested route is attacker controlled (it is the URL
      // that was not found), so build this with text nodes and encode it for
      // the search link instead of interpolating it into HTML
      const route = String(store.getInternalRoute() || "");
      const doc = globalThis.document;
      let frag = doc.createDocumentFragment();
      let p = doc.createElement("p");
      let strong = doc.createElement("strong");
      strong.textContent = route;
      p.appendChild(strong);
      p.appendChild(
        doc.createTextNode(
          ` ${this.t.couldNotBeLocated}. ${this.t.hereAreSomePossibleRemedies}`,
        ),
      );
      let ul = doc.createElement("ul");
      let searchLi = doc.createElement("li");
      let searchLink = doc.createElement("a");
      searchLink.setAttribute(
        "href",
        "x/displays/search?search=" + encodeURIComponent(route),
      );
      searchLink.textContent =
        this.t.useSearchToLocateTheContentYouAreLookingFor;
      searchLi.appendChild(searchLink);
      ul.appendChild(searchLi);
      let homeLi = doc.createElement("li");
      let homeLink = doc.createElement("a");
      homeLink.setAttribute("href", "./");
      homeLink.textContent = this.t.goToTheHomePage;
      homeLi.appendChild(homeLink);
      ul.appendChild(homeLi);
      let menuLi = doc.createElement("li");
      menuLi.textContent = this.t.navigateToAnotherPageInTheMenu;
      ul.appendChild(menuLi);
      // the HTML parser closed the <p> before the <ul>; keep that structure
      frag.appendChild(p);
      frag.appendChild(ul);
      // the lost page: the Future Traveler's flashlight and ways back. The
      // plain list above is its light DOM, shown until it loads (or if it
      // can't) and to anything reading the page without running it
      const view = doc.createElement("site-lost-page");
      view.missed = route.replace(/^\/+/, "");
      view.from = this.__lastPage || null;
      view.appendChild(frag);
      wipeSlot(store.themeElement, "*");
      store.themeElement.appendChild(view);
      import("./ui/site-lost-page.js").catch(() => {
        // the plain list stays
      });
      this._setThemeBusyState(false);
    }
  }
  // interenal routes supply their own component which we render
  renderInternalRoute() {
    if (store.themeElement) {
      let frag = globalThis.document.createDocumentFragment();
      if (store.activeItem.component) {
        import(`../ui-components/routes/${store.activeItem.component}.js`).then(
          () => {
            let el = globalThis.document.createElement(
              store.activeItem.component,
            );
            frag.appendChild(el);
            wipeSlot(store.themeElement, "*");
            store.themeElement.appendChild(frag);
            this._setThemeBusyState(false);
          },
        );
      } else {
        this._setThemeBusyState(false);
      }
    }
  }
  /**
   * Load Page data
   */
  async loadPageData() {
    // file required or we have nothing; other two mixed in for pathing
    if (!this.activeItemLocation) {
      return;
    }
    // queue requests while one is in-flight so route switching stays responsive
    if (this.loading) {
      this.__pendingPageLoad = true;
      return;
    }
    this.loading = true;
    this.__pendingPageLoad = false;
    this._setThemeBusyState(true);
    const requestedLocation = this.activeItemLocation;
    const requestedItem = toJS(store.activeItem);
    const requestedItemId =
      requestedItem && requestedItem.id ? requestedItem.id : null;
    const drawnUrl =
      requestedLocation === "hax-internal-route.html"
        ? ""
        : this._pluginContentUrl(requestedItemId);
    const ownUrl = `${this.outlineLocation}${requestedLocation}`;
    let url = drawnUrl || ownUrl;
    // a revalidation found newer site.json; make sure this page body is
    // newer too instead of trusting an HTTP-cached copy
    let fetchOptions = {};
    let pageStamp = this._timeStamp;
    if (this.__freshNextPage) {
      this.__freshNextPage = false;
      fetchOptions = { cache: "no-store" };
      if (!pageStamp) {
        pageStamp = Date.now();
      }
    }
    if (pageStamp) {
      if (url.indexOf("?") !== -1) {
        url += `&${pageStamp}`;
      } else {
        url += `?${pageStamp}`;
      }
    }
    if (requestedLocation === "hax-internal-route.html") {
      this.renderInternalRoute();
      this.loading = false;
      this._runPendingPageLoad(requestedLocation, requestedItemId);
    } else if (requestedLocation === "hax-fake-404.html") {
      // the store's stand-in for an address with no page: there is no such
      // file to ask for. Someone signing in gets their unpublished pages a
      // moment later, and this is then drawn over
      this.__lastPageRequest = null;
      this.display404Error();
      this.loading = false;
      this._runPendingPageLoad(requestedLocation, requestedItemId);
    } else {
      // what this request is, so a load queued behind it that would ask
      // for the very same thing is not sent again (_runPendingPageLoad)
      this.__lastPageRequest = this._pageRequestKey(requestedItemId);
      // a body warmed on intent is used once; a forced fresh load never is
      const warm = fetchOptions.cache ? null : this._takeWarmPage(url);
      // whether what arrives is a plugin's drawing of the page
      let drawn = drawnUrl !== "";
      // no drawing to be had (the plugin was turned off since, or a static
      // copy has none for this page): the page's own file, as without plugins
      const own = () => {
        drawn = false;
        return fetch(ownUrl, fetchOptions);
      };
      let answer = warm || fetch(url, fetchOptions);
      if (drawn) {
        answer = answer.then((r) => (r.ok ? r : own()), own);
      }
      await answer
        .then((response) => {
          if (response.ok) {
            return response.text();
          } else {
            this.__lastPageRequest = null;
            this.display404Error();
            this.loading = false;
            this._runPendingPageLoad(requestedLocation, requestedItemId);
            return null;
          }
        })
        .then((data) => {
          if (data === null || typeof data === typeof undefined) {
            return;
          }
          // someone signed in while a visitor's page was on its way: they
          // get the stored content instead
          if (drawn && (this.isLoggedIn || store.isLoggedIn)) {
            this.loading = false;
            this.__lastPageRequest = null;
            this.__pendingPageLoad = true;
            this._runPendingPageLoad(requestedLocation, requestedItemId);
            return;
          }
          const currentItem = toJS(store.activeItem);
          const locationUnchanged =
            this.activeItemLocation === requestedLocation;
          const itemUnchanged =
            requestedItemId === null ||
            (currentItem &&
              currentItem.id &&
              currentItem.id === requestedItemId);
          if (locationUnchanged && itemUnchanged) {
            this.__contentDrawnByPlugins = drawn;
            this._updateActiveItemContent(data, currentItem);
            const editing = this.__editOnceStored;
            this.__editOnceStored = null;
            if (editing && editing === requestedItemId) {
              store.editMode = true;
            }
          }
          this.loading = false;
          this._runPendingPageLoad(requestedLocation, requestedItemId);
        })
        .catch((err) => {
          this.__lastPageRequest = null;
          this.loading = false;
          this._setThemeBusyState(false);
          this._runPendingPageLoad(requestedLocation, requestedItemId);
          this.lastErrorChanged(err);
        });
    }
  }
  /**
   * Load JSON Outline Schema / site.json format
   */
  async loadJOSData() {
    // Security: a builder inside page content loads nothing
    if (isNestedSiteBuilder(this)) {
      return;
    }
    // file required or we have nothing; other two mixed in for pathing
    if (this.file) {
      this.loading = true;
      let url = `${this.outlineLocation}${this.file}`;
      try {
        // if this is successful it means we were handed a JSON blob of the site itself
        let data = JSON.parse(this.file);
        this._updateManifest(data);
        this.loading = false;
      } catch {
        // weird looking but this is the typical use-case in which
        // we got a file path and try to load it because the above silently failed
        if (this._timeStamp && this._timeStamp != "") {
          if (url.indexOf("?") !== -1) {
            url += `&${this._timeStamp}`;
          } else {
            url += `?${this._timeStamp}`;
          }
        }
        // no-cache revalidates with the server, so an HTTP-cached copy is
        // never used unchecked; the very first request (no timestamp)
        // matches a <link rel="preload"> of the same URL in the page shell
        let headers = { cache: "no-cache" };
        // the same site.json already on its way answers this call too: a
        // newer one (after a save or a login) has a new stamp, so it is
        // still asked for (haxtheweb/issues#3542 J2)
        if (this.__manifestRequest && this.__manifestRequest.url === url) {
          return this.__manifestRequest.done;
        }
        const done = fetch(url, headers)
          .then((response) => {
            if (response.ok) {
              return response.text();
            }
          })
          .then((text) => {
            if (typeof text === "string") {
              this.__manifestText = text;
              this._updateManifest(JSON.parse(text));
              this._scheduleManifestRevalidation();
            }
            this.loading = false;
            // a page body asked for while site.json was loading shares the
            // loading flag and was queued: load it now (a refresh after a
            // page detail save left the page empty when this was dropped)
            this._runPendingPageLoad();
          })
          .catch((err) => {
            this.loading = false;
            this._runPendingPageLoad();
            this.lastErrorChanged(err);
          })
          .finally(() => {
            if (
              this.__manifestRequest &&
              this.__manifestRequest.done === done
            ) {
              this.__manifestRequest = null;
            }
          });
        this.__manifestRequest = { url, done };
        await done;
      }
    }
  }
  /**
   * Once, after first paint and when the browser is idle, ask the server for
   * site.json again with no caching at all. The first load may have been
   * served from a preload or an intermediate cache; if the server copy is
   * different, apply it and refetch the active page fresh. Logged-in users
   * already refetch with a fresh timestamp when login is detected, so
   * editing always starts from the latest copy.
   */
  _scheduleManifestRevalidation() {
    if (this.__manifestRevalidationScheduled) {
      return;
    }
    this.__manifestRevalidationScheduled = true;
    this._afterFirstContent(() => this._revalidateManifest(), 5000);
  }
  async _revalidateManifest() {
    // logged in: the login autorun already forced a fresh timestamped load
    if (
      !this.file ||
      this.isLoggedIn ||
      this._timeStamp ||
      isNestedSiteBuilder(this)
    ) {
      return false;
    }
    // same URL as the first load, revalidated: the browser sends
    // If-None-Match / If-Modified-Since and an unchanged site.json comes back
    // as a 304, instead of downloading the whole manifest again (it used to
    // be no-store + a timestamp: a full second copy on every page load).
    // no-cache also makes intermediate caches check with the server.
    const url = `${this.outlineLocation}${this.file}`;
    try {
      const response = await fetch(url, { cache: "no-cache" });
      if (!response.ok) {
        return false;
      }
      const text = await response.text();
      // a login or editor save may have landed while we waited
      if (this.isLoggedIn || this._timeStamp || text === this.__manifestText) {
        return false;
      }
      const data = JSON.parse(text);
      this.__manifestText = text;
      this.__freshNextPage = true;
      this._updateManifest(data);
      this.loadPageData();
      return true;
    } catch (err) {
      // the copy on screen stays; this check is best-effort
      console.warn(err);
      return false;
    }
  }
  /**
   * Run work only after the first page body is on screen, then when the
   * browser is idle (capped by `timeout`), so it never competes with the
   * requests and rendering of first paint. A 10 second cap covers pages
   * that never render a body (404s, internal routes, errors).
   */
  _afterFirstContent(callback, timeout = 5000) {
    const run = () => whenIdle(callback, { timeout, fallbackDelay: 500 });
    if (this.__firstContentDone) {
      run();
      return;
    }
    if (!this.__afterFirstContentQueue) {
      this.__afterFirstContentQueue = [];
      setTimeout(() => this._flushAfterFirstContent(), 10000);
    }
    this.__afterFirstContentQueue.push(run);
  }
  _flushAfterFirstContent() {
    if (this.__firstContentDone) {
      return;
    }
    this.__firstContentDone = true;
    const queue = this.__afterFirstContentQueue || [];
    this.__afterFirstContentQueue = [];
    // one more frame so the new body has painted before idle work starts
    globalThis.requestAnimationFrame(() => queue.forEach((run) => run()));
  }
  /**
   * The toast (and the RPG character it draws) is not needed for first
   * paint. Load it the first time anything asks for a toast, then hand it
   * whatever was asked for in the meantime. Someone signed in sees one on
   * most saves, so for them it also loads once the browser is idle; most
   * visitors never see one and never download it.
   */
  _installLazyToast() {
    if (globalThis.HAXCMSToast && globalThis.HAXCMSToast.instance) {
      return;
    }
    const queued = [];
    let loading = null;
    const events = ["haxcms-toast-show", "haxcms-toast-hide"];
    const capture = (e) => {
      if (globalThis.HAXCMSToast && globalThis.HAXCMSToast.instance) {
        return;
      }
      // nothing is showing yet, so a hide (the router sends one on every
      // route change) only matters if it follows a queued show
      if (e.type === "haxcms-toast-hide" && queued.length === 0) {
        return;
      }
      queued.push(e);
      load();
    };
    const load = () => {
      if (!loading) {
        loading = import("./haxcms-toast.js")
          .then((mod) => {
            events.forEach((name) =>
              globalThis.removeEventListener(name, capture),
            );
            const toast = mod.HAXCMSToastInstance;
            queued.forEach((e) => {
              if (e.type === "haxcms-toast-show") {
                toast.showSimpleToast(e);
              } else {
                toast.hideSimpleToast(e);
              }
            });
            queued.length = 0;
          })
          .catch((error) => {
            console.warn(error);
          });
      }
      return loading;
    };
    events.forEach((name) =>
      globalThis.addEventListener(name, capture, {
        signal: this.windowControllers.signal,
      }),
    );
    this._afterFirstContent(() => (this.isLoggedIn ? load() : null), 8000);
  }
  /**
   * A published (or 11ty) site with no connection settings never gets an
   * editor, so the editor builder and the site API registry it pulls in
   * are skipped there.
   */
  _needsEditorBuilder() {
    const context = HAXcmsStore.getApplicationContext();
    if (!["published", "11ty"].includes(context)) {
      return true;
    }
    return (
      globalThis.appSettings &&
      typeof globalThis.appSettings === "object" &&
      Object.keys(globalThis.appSettings).length > 0
    );
  }
  /**
   * life cycle willUpdate — handle theme/manifest derivation + notify events
   * before render so reactive sets (themeLoaded) batch into the current
   * update cycle instead of scheduling a redundant second update (Lit
   * change-in-update warning). These handlers have NO dependency on
   * __ready (themeData/themeName arrive via autorun after firstUpdated),
   * so they are safe to run pre-render.
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "themeData") {
        this._themeChanged(this[propName], oldValue);
      } else if (propName == "themeName") {
        this._themeNameChanged(this[propName], oldValue);
      } else if (propName == "outlineLocation") {
        // fire an to match notify
        this.dispatchEvent(
          new CustomEvent("outline-location-changed", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this[propName],
          }),
        );
      } else if (propName == "manifest") {
        // fire an to match notify
        this.dispatchEvent(
          new CustomEvent("manifest-changed", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this[propName],
          }),
        );
        this._manifestChanged(this[propName], oldValue);
      }
    });
  }
  /**
   * life cycle updated — load triggers MUST live here (not willUpdate)
   * because they are gated on this.__ready, which is set in firstUpdated.
   * Lit runs willUpdate BEFORE firstUpdated, so a first-cycle load decision
   * in willUpdate sees __ready === false and skips — permanently missing
   * the initial site.json fetch when outlineLocation/file arrive in the
   * first update batch (the ~1-in-3 blank-screen regression). updated()
   * runs AFTER firstUpdated, so __ready is reliably true here.
   */
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // track these so we can debounce if multiple values updated at once
    let loadOutline = false;
    let loadPage = false;
    changedProperties.forEach((oldValue, propName) => {
      if (
        ["outlineLocation", "activeItemLocation"].includes(propName) &&
        this[propName] != ""
      ) {
        loadPage = true;
      }
      if (
        ["outlineLocation", "file"].includes(propName) &&
        this[propName] != ""
      ) {
        loadOutline = true;
      }
      if (propName == "_timeStamp" && this[propName]) {
        loadOutline = true;
        loadPage = true;
      }
    });
    // the first timestamped load after login is the copy edits start from:
    // site.json first, then the page body (a page load asked for while
    // site.json is in flight is only queued), and the editor UI waits on it
    if (
      this.__resolveFreshManifest &&
      this.isLoggedIn &&
      this._timeStamp &&
      changedProperties.has("_timeStamp") &&
      this.__ready
    ) {
      const resolve = this.__resolveFreshManifest;
      this.__resolveFreshManifest = null;
      this.loadJOSData()
        .then(() => this.loadPageData())
        .then(resolve, resolve);
      return;
    }
    if (loadOutline && this.__ready) {
      this.loadJOSData();
    }
    if (loadPage && this.__ready) {
      this.loadPageData();
    }
  }
  static get properties() {
    return {
      ...super.properties,
      t: {
        type: Object,
      },
      activeItemLocation: {
        type: String,
        attribute: "active-item-location",
      },
      disableFeatures: {
        type: String,
        reflect: true,
        attribute: "disable-features",
      },
      _timeStamp: {
        type: String,
      },
      isLoggedIn: {
        type: Boolean,
        reflect: true,
        attribute: "is-logged-in",
      },
      /**
       * logged in, but drawing the site as a visitor sees it
       */
      previewMode: {
        type: Boolean,
        reflect: true,
        attribute: "preview-mode",
      },
      /**
       * queryParams
       */
      queryParams: {
        type: Object,
      },
      /**
       * Loading status of the page to render.
       */
      loading: {
        type: Boolean,
        reflect: true,
      },
      /**
       * support for alternate locations.
       */
      outlineLocation: {
        type: String,
        attribute: "outline-location",
      },
      /**
       * Manifest from file
       */
      manifest: {
        type: Object,
      },
      /**
       * Theme, used to boot a design element
       */
      themeData: {
        type: Object,
      },
      /**
       * Theme name, which we then use to setup the theme
       */
      themeName: {
        type: String,
      },
      /**
       * Imported items so we can allow theme flipping dynamically
       */
      __imported: {
        type: Object,
      },
      /**
       * theme loaded to indicate to the theme we have a theme ready to go
       */
      /**
       * The page arrived with its theme drawn by the server (a static
       * export's theme shell, haxtheweb/issues#3431); keeps it shown while
       * the theme's code loads.
       */
      serverShell: {
        type: Boolean,
        reflect: true,
        attribute: "server-shell",
      },
      themeLoaded: {
        type: Boolean,
        reflect: true,
        attribute: "theme-loaded",
      },
      /**
       * Location of the site.json file
       */
      file: {
        type: String,
      },
      /**
       * Injected by HAXcms
       */
      baseURI: {
        type: String,
        attribute: "base-uri",
      },
    };
  }
  _themeNameChanged(newValue, oldValue) {
    if (newValue) {
      // the theme the server drew, when it is this theme: keep it, with the
      // page content it holds, so nothing on screen is replaced while the
      // theme's code takes over. Taken once; a later theme change builds a
      // new element as before.
      const serverTheme = this.__serverShellTheme;
      this.__serverShellTheme = null;
      if (
        serverTheme &&
        !store.themeElement &&
        serverTheme.parentNode === this &&
        serverTheme.tagName.toLowerCase() === String(newValue).toLowerCase()
      ) {
        store.themeElement = serverTheme;
        // the page it was drawn for, whose content it already holds
        this.__serverShellPage = serverTheme.getAttribute("data-haxcms-ssr");
        this.__themeDefaultPalette = store.themeElement.dataPalette;
        this._applyThemePalette(store.themeElement, this.themeData);
        this._scheduleThemePaletteReapply(this.themeData);
        return;
      }
      this.serverShell = false;
      // drop old theme element if there is one
      if (
        store.themeElement &&
        newValue != oldValue &&
        store.themeElement.tagName.toLowerCase() != newValue
      ) {
        store.themeElement.remove();
      }
      // wipe out what we got
      wipeSlot(this, "*");
      store.themeElement = globalThis.document.createElement(newValue);
      // apply a class so that we can write generic CSS selectors in integrations
      store.themeElement.classList.add("haxcms-theme-element");
      // the palette the theme starts with, before a site palette is set on
      // it (data-palette reflects, so dataPalette changes after that)
      this.__themeDefaultPalette = store.themeElement.dataPalette;
      this._applyThemePalette(store.themeElement, this.themeData);
      this.appendChild(store.themeElement);
      this._scheduleThemePaletteReapply(this.themeData);
      // a new theme has no content; the 404 is drawn here, not fetched
      if (store.activeId === "404") {
        this.display404Error();
      }
    }
  }
  _getThemePalette(themeData) {
    let palette = null;
    if (
      themeData &&
      themeData.variables &&
      typeof themeData.variables.palette !== typeof undefined &&
      themeData.variables.palette !== null
    ) {
      palette = String(themeData.variables.palette).trim();
    }
    if (
      (palette === null || palette === "") &&
      store.manifest &&
      store.manifest.metadata &&
      store.manifest.metadata.theme &&
      store.manifest.metadata.theme.variables &&
      typeof store.manifest.metadata.theme.variables.palette !==
        typeof undefined &&
      store.manifest.metadata.theme.variables.palette !== null
    ) {
      palette = String(store.manifest.metadata.theme.variables.palette).trim();
    }
    // no site palette: the theme's own default. data-palette reflects, so
    // once a site palette was drawn dataPalette holds that one; a theme that
    // set its palette itself after it was made keeps it
    if (palette === null || palette === "") {
      const drawn = store.themeElement
        ? store.themeElement.dataPalette
        : undefined;
      const own = [this.__themeDefaultPalette, drawn].find(
        (value) => value !== undefined && value !== null && value !== "",
      );
      if (
        own !== undefined &&
        (own === this.__themeDefaultPalette ||
          String(own).trim() !== this.__sitePaletteDrawn)
      ) {
        palette = String(own).trim();
      }
      this.__sitePaletteDrawn = null;
    } else {
      this.__sitePaletteDrawn = palette;
    }
    return this._allowedThemePalette(store.themeElement, palette);
  }

  /**
   * A theme that lists supportedPalettes only ever draws one of them: a
   * site palette the theme does not support (often one kept from the
   * theme it used before) gives way to the theme's own default, or else
   * its first supported palette. Any palette goes for themes with no list.
   * @param {HTMLElement} themeElement the active theme
   * @param {String|null} palette the palette the site asked for
   * @returns {String|null}
   */
  _allowedThemePalette(themeElement, palette) {
    const ThemeClass =
      themeElement && themeElement.constructor
        ? themeElement.constructor
        : null;
    const supported =
      ThemeClass && Array.isArray(ThemeClass.supportedPalettes)
        ? ThemeClass.supportedPalettes.map((p) => String(p))
        : null;
    if (!supported || supported.length === 0 || palette === null) {
      return palette;
    }
    if (palette === "" || supported.includes(palette)) {
      return palette;
    }
    const fallback =
      this.__themeDefaultPalette !== undefined &&
      this.__themeDefaultPalette !== null
        ? String(this.__themeDefaultPalette)
        : null;
    return fallback && supported.includes(fallback) ? fallback : supported[0];
  }

  _applyThemePalette(themeElement, themeData, forceReapply = false) {
    if (!themeElement) {
      return;
    }
    const palette = this._getThemePalette(themeData);
    if (palette) {
      const normalizedPalette = String(palette).trim();
      if (
        forceReapply &&
        themeElement.getAttribute("data-palette") === normalizedPalette
      ) {
        themeElement.removeAttribute("data-palette");
      }
      themeElement.setAttribute("data-palette", normalizedPalette);
      this._ensureDDDPaletteStyles();
    } else {
      themeElement.removeAttribute("data-palette");
    }
  }

  _ensureDDDPaletteStyles() {
    if (
      globalThis.DesignSystemManager &&
      globalThis.DesignSystemManager.requestAvailability
    ) {
      const designSystemManager =
        globalThis.DesignSystemManager.requestAvailability();
      if (
        designSystemManager &&
        designSystemManager.systems &&
        designSystemManager.systems.ddd &&
        // a DDD-capable dialect (extends "ddd") already carries the palette
        // styles, so keep it active instead of falling back to plain DDD
        !(
          typeof designSystemManager.isActiveCompatible === "function" &&
          designSystemManager.isActiveCompatible("ddd")
        )
      ) {
        designSystemManager.active = "ddd";
      }
    }
  }

  _scheduleThemePaletteReapply(themeData, delay = 80) {
    this.__themePaletteReapplyStamp = this.__themePaletteReapplyStamp + 1;
    const stamp = this.__themePaletteReapplyStamp;
    if (this.__themePaletteReapplyTimer) {
      clearTimeout(this.__themePaletteReapplyTimer);
    }
    this.__themePaletteReapplyTimer = setTimeout(() => {
      if (stamp !== this.__themePaletteReapplyStamp) {
        return;
      }
      this._applyThemePalette(store.themeElement, themeData, true);
    }, delay);
  }

  _setThemeBusyState(isBusy) {
    if (store.themeElement) {
      if (isBusy) {
        store.themeElement.setAttribute("aria-busy", "true");
      } else {
        store.themeElement.removeAttribute("aria-busy");
      }
    }
    // every path that puts something in the theme (page content, a 404, an
    // internal route, a failed load) ends here, so this is when the first
    // content is on screen and deferred work may start
    if (!isBusy) {
      this._flushAfterFirstContent();
    }
  }

  _clearStaleThemePresentation() {
    this.__pageContent = "";
    this.__pageContentOwner = null;
    if (store.themeElement) {
      wipeSlot(store.themeElement, "*");
    }
    this._setThemeBusyState(true);
  }

  /**
   * Alert there was an internal error in getting the file
   */
  lastErrorChanged(e) {
    if (e) {
      console.error(e);
      // not every error has a value if it just failed
      if (e.detail && e.detail.value) {
        // if we force reloads then let's do it now
        if (
          globalThis &&
          globalThis.location &&
          globalThis.appSettings &&
          globalThis.appSettings.reloadOnError
        ) {
          globalThis.location.reload();
        }
        store.toast(
          e.detail.value.status + " " + e.detail.value.statusText,
          5000,
          { fire: true },
        );
      } else {
        // no detail is bad, this implies a server level connection error
        // if we force reloads then let's do it now
        if (
          globalThis &&
          globalThis.location &&
          globalThis.appSettings &&
          globalThis.appSettings.reloadOnError
        ) {
          globalThis.location.reload();
        }
      }
    }
  }
  /**
   * ready life cycle
   */
  constructor() {
    super();
    this.__pageContent = "";
    this.__pageContentOwner = null;
    this.__activeItemId = null;
    this.__pendingPageLoad = false;
    this.windowControllers = new AbortController();
    watchLoginLink();
    // page bodies fetched ahead of a visit (hover, focus, next/previous),
    // keyed by the exact URL loadPageData asks for
    this.__warmPages = new Map();
    this.t = {
      ...super.t,
      pageNotFound: "Page not found",
      navigateToAnotherPageInTheMenu: "Navigate to another page in the menu",
      couldNotBeLocated: "could not be located",
      hereAreSomePossibleRemedies: "Here are some possible remedies:",
      useSearchToLocateTheContentYouAreLookingFor:
        "Use Search to locate the content you are looking for",
      goToTheHomePage: "Go to the home page",
      redirectHint:
        "If the redirect doesn't work, please click the link above.",
    };
    this.registerLocalization({
      context: this,
      namespace: "haxcms",
      localesPath: new URL(
        "../../locales/haxcms.es.json",
        import.meta.url,
      ).href.replace("/haxcms.es.json", "/"),
      // Remove locales array to rely on manifest-based detection
    });
    // first load uses the URL exactly as the page shell gives it so a
    // <link rel="preload"> of site.json / the active page is reused;
    // freshness comes from no-cache + the idle revalidation, and logged-in
    // users get a timestamped reload as soon as login is detected
    this._timeStamp = "";
    // resolves once a logged-in user has a fresh (timestamped) site.json and
    // page; the editor builder waits on it before showing the editor UI.
    // Capped so a slow or failed request never keeps the editor away.
    this.freshManifestReady = new Promise((resolve) => {
      this.__resolveFreshManifest = resolve;
    });
    this.disableFeatures = "";
    this.isLoggedIn = false;
    this.previewMode = false;
    this.__disposer = [];
    this.__specimenShown = false;
    this.queryParams = {};
    this.loading = false;
    this.__imported = {};
    this.themeLoaded = false;
    this.__themePaletteReapplyTimer = null;
    this.__themePaletteReapplyStamp = 0;
    this.outlineLocation = "";
    this.activeItemLocation = "";
    if (HAXcmsStore.storePieces) {
      HAXcmsStore.storePieces.siteBuilder = this;
    }
    // haxtheweb/issues#3431: a static page can arrive with its theme already
    // drawn by the server (serverShellTheme); that element is adopted
    // instead of replaced when the site's theme is known
    this.__serverShellTheme = serverShellTheme(this);
    this.serverShell = this.__serverShellTheme !== null;
    // support initial setup stuff with slots
    for (let i in this.children) {
      if (this.children[i].tagName && this.children[i].getAttribute("slot")) {
        const item = this.children[i].cloneNode(true);
        let key = item.getAttribute("slot");
        switch (key) {
          case "haxcms-site-editor-ui-prefix-avatar":
          case "haxcms-site-editor-ui-prefix-buttons":
          case "haxcms-site-editor-ui-suffix-buttons":
          case "haxcms-site-editor-ui-main-menu":
          case "haxcms-site-editor-ui-topbar-character-button":
            store.setupSlots[key].push(item);
            break;
        }
      }
    }
    globalThis.addEventListener &&
      globalThis.addEventListener(
        "hax-store-ready",
        this.storeReady.bind(this),
        {
          signal: this.windowControllers.signal,
        },
      );

    globalThis.addEventListener &&
      globalThis.addEventListener(
        "haxcms-trigger-update",
        this._triggerUpdatedData.bind(this),
        { signal: this.windowControllers.signal },
      );

    globalThis.addEventListener &&
      globalThis.addEventListener(
        "haxcms-trigger-update-node",
        this._triggerUpdatedNode.bind(this),
        { signal: this.windowControllers.signal },
      );
    globalThis.addEventListener &&
      globalThis.addEventListener(
        "haxcms-page-saving",
        this._pageSaving.bind(this),
        { signal: this.windowControllers.signal },
      );
    // in-case we miss the initial state as opposed to a change event.
    // Only apply the platform preference on a first-ever visit (no stored
    // choice) so we never clobber an explicit light/dark override.
    if (readPreference("hax.darkMode", null) === null) {
      store.darkMode = globalThis.matchMedia
        ? globalThis.matchMedia("(prefers-color-scheme: dark)").matches
        : false;
    }
    // change is if platform / browser preference changes while using
    const darkQuery = globalThis.matchMedia
      ? globalThis.matchMedia("(prefers-color-scheme: dark)")
      : null;
    if (darkQuery) {
      darkQuery.addEventListener("change", darkToggle, {
        signal: this.windowControllers.signal,
      });
    }

    autorun(() => {
      const _mobx_val_0 = toJS(store.darkMode);
      const _mobx_val_1 = toJS(store.darkMode);
      Promise.resolve().then(() => {
        // preview's light / dark switch is for the preview only; never save it
        // following the device is not a saved choice: write only a mode
        // that differs from the device, or over a choice already saved
        // (haxtheweb/issues#3542 C12)
        const deviceDark = !!(
          globalThis.matchMedia &&
          globalThis.matchMedia("(prefers-color-scheme: dark)").matches
        );
        if (
          !store.previewMode &&
          !store.inPreviewFrame &&
          (readPreference("hax.darkMode", null) !== null ||
            _mobx_val_0 !== deviceDark)
        ) {
          writePreference("hax.darkMode", _mobx_val_0);
        }
        applySiteColorScheme(_mobx_val_1);
        this._checkSvgContrast();
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.previewMode);
      Promise.resolve().then(() => {
        this.previewMode = _mobx_val_0;
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.isLoggedIn);
      Promise.resolve().then(() => {
        const isLoggedIn = _mobx_val_0;
        if (this.isLoggedIn !== isLoggedIn) {
          this.isLoggedIn = isLoggedIn;
        }
        const tstamp = Math.floor(Date.now() / 1000);
        if (this.isLoggedIn && !this.loggedInTime) {
          this.loggedInTime = tstamp;
          this._timeStamp = this.loggedInTime;
          // idle-warm the HAX editor closure so entering edit mode (or the
          // system dashboard) is near-instant for logged-in users instead of
          // a cold multi-second import chain. No-op for anonymous visitors.
          this._scheduleEditorWarmup();
        }
      });
    });
  }

  displayConsoleWarning() {
    setTimeout(() => {
      const headStyle =
        "color: white; font-weight: bold; font-size: 5em;font-family: arial; background-color: darkred; border: 5px solid white; border: 5px solid white;";
      const bodyStyle =
        "font-size: 1.5em; font-family: arial; color: white; background-color: darkred; ";
      console.warn("%c⚠️STOP⚠️", headStyle);
      console.warn(
        '%cThis is a browser feature intended for developers. If someone told you to copy and paste something here to enable a hidden feature or "hack" someone\'s account, it is a scam and will give them access to your account.',
        bodyStyle,
      );
    }, 3500);
  }
  // how to get involved with the project, right in the core
  displayConsoleLearnMore() {
    setTimeout(() => {
      const headStyle =
        "color: white; font-weight: bold; padding: 10px; font-size: 5em;font-family: arial; background-color: black; border: 5px solid white; border: 5px solid white; font-style: italic;";
      const bodyStyle =
        "color: white; background-color: black; font-size: 1.5em; font-family: arial; padding: 10px;";
      console.log("%c👩‍💻HAXcms🧑‍💻", headStyle);
      console.log(
        "%cThis site was created using HAXcms.\nLearn more about HAXcms at https://hax.psu.edu/.",
        bodyStyle,
      );
    }, 3000);
  }

  /**
   * Give page content drawings that are unreadable on the current background
   * (dark ink with no background of their own, in dark mode) a backdrop;
   * only the ones that fail contrast, see @haxtheweb/utils/lib/svg-contrast.js
   */
  _checkSvgContrast() {
    globalThis.requestAnimationFrame(() => {
      if (store.themeElement) {
        applySvgContrast(store.themeElement);
      }
    });
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this.displayConsoleLearnMore();
    this.__ready = true;
    store.appReady = true;
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-ready", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: this,
      }),
    );
    // toast loads on first use or on idle, never on the first-paint path
    this._installLazyToast();
    // haxtheweb/issues#3468: preload what the visitor is about to open
    if (!isNestedSiteBuilder(this)) {
      this.__disposer.push(
        intercept(store, "editMode", (change) => this._editStoredPage(change)),
      );
      this.__disposer.push(
        onNavigationIntent((link) => this._linkWanted(link)),
      );
      // next and previous are the likeliest next step: warm their bodies
      // once the visitor has settled on a page
      this.__disposer.push(
        autorun(() => {
          const siblings = toJS(store.siblingsPrevNext);
          clearTimeout(this.__siblingWarmTimer);
          if (!siblings) {
            return;
          }
          this.__siblingWarmTimer = setTimeout(() => {
            whenIdle(() => {
              this.preloadPage(siblings.next);
              this.preloadPage(siblings.prev);
            });
          }, SIBLING_WARM_DELAY);
        }),
      );
    }
    // dyanmcially import the editor builder which figures out if we should have one
    if (this._needsEditorBuilder()) {
      // prettier-ignore
      import(
        "@haxtheweb/haxcms-elements/lib/core/haxcms-editor-builder.js"
      )
        .then((_response) => {
          this.editorBuilder = globalThis.document.createElement("haxcms-editor-builder");
          // attach editor builder after we've appended to the screen
          if (this.parentNode) {
            this.parentNode.insertBefore(this.editorBuilder, this);
          }
          else {
            globalThis.document.body.appendChild(this.editorBuilder);
          }
          // freshness for every context comes from the idle revalidation
          // (and, once logged in, the timestamped reload); no unconditional
          // second download of site.json and the page here
        })
        .catch((error) => {
          /* Error handling */
          console.warn(error);
        });
    }
    globalThis.dispatchEvent(new Event("resize"));
    // haxtheweb/issues#3104: public, read-only WebMCP tools for browser
    // agents. Only loaded where the browser supports WebMCP; the module
    // itself withdraws the tools when someone logs in or opens the editor.
    // Deferred to idle time: agent tooling is never needed for first paint.
    if (globalThis.document && globalThis.document.modelContext) {
      whenIdle(() => {
        if (!this.isConnected) {
          return;
        }
        import("./utils/HAXCMSWebMCP.js")
          .then(({ initHAXcmsWebMCP }) => {
            this.__disposer.push(initHAXcmsWebMCP(store));
          })
          .catch(() => {});
        // haxtheweb/issues#3515: and the tools the site's plugins offer
        import("./utils/HAXCMSPluginWebMCP.js")
          .then(({ initPluginWebMCP }) => {
            this.__disposer.push(initPluginWebMCP(store));
          })
          .catch(() => {});
      });
    }
    // Theme Preview's Specimen page: drawn in place of the page while on,
    // the page again when it goes off. Entering edit mode turns it off, so
    // the editor only ever opens the page itself.
    this.__disposer.push(
      autorun(() => {
        const specimen = store.themePreviewSpecimen;
        const editing = store.editMode;
        Promise.resolve().then(() => {
          if (specimen && editing) {
            store.themePreviewSpecimen = false;
            return;
          }
          if (this.__specimenShown !== !!specimen) {
            this.__specimenShown = !!specimen;
            if (
              store.activeItem &&
              this.__pageContentOwner === store.activeItem.id
            ) {
              this._activeItemContentChanged(
                this.__pageContent,
                store.activeItem,
              );
            }
          }
        });
      }),
    );
    // Google Analytics consent: whenever the site has a gaID and this
    // visitor has not chosen yet, the hax-consent-gate bar asks. No setting
    // turns this off; the site's loader fetches nothing from Google until
    // HaxConsent says "allow". Withdrawing every choice brings the bar back.
    this.__disposer.push(
      autorun(() => {
        this._consentGate(store.manifest);
      }),
    );
    globalThis.addEventListener(
      "hax-consent-changed",
      (e) => {
        if (e.detail && e.detail.service === "google-analytics") {
          this._consentGate(store.manifest);
        }
      },
      { signal: this.windowControllers.signal },
    );
    setTimeout(() => {
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.themeData);
          Promise.resolve().then(() => {
            const themeData = _mobx_val_0;
            if (themeData && this.themeData !== themeData) {
              this.themeData = themeData;
            }
            if (themeData) {
              // special support for "format" in the URL dictating the possible output format
              // this is for a11y, mobile, print and other possible output modes
              const urlParams = new URLSearchParams(globalThis.location.search);
              const formatParam = urlParams.get("format");
              const format = formatParam ? formatParam.toLowerCase() : null;
              if (format != null) {
                switch (format) {
                  case "print-page":
                    themeData.element = "haxcms-print-theme";
                    break;
                  case "json":
                  case "yaml":
                  case "md":
                  case "xml":
                    // dynamically import the JSON theme
                    import("./themes/haxcms-json-theme.js");
                    themeData.element = "haxcms-json-theme";
                    break;
                }
              }
              const disableFeatures = urlParams.get("disable-features");
              if (
                disableFeatures != null &&
                this.disableFeatures !== disableFeatures
              ) {
                this.disableFeatures = disableFeatures;
              }
            }
            if (
              themeData &&
              themeData.element !== this.themeName &&
              themeData.element != null
            ) {
              this.themeName = themeData.element;
            }
          });
        }),
      );
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.activeItem);
          Promise.resolve().then(() => {
            const activeItem = _mobx_val_0;
            // the last real page, so the 404 can say where a visitor came from
            if (activeItem && activeItem.id && !activeItem._internalRoute) {
              this.__lastPage = {
                title: activeItem.title,
                slug: activeItem.slug,
              };
            }
            if (!activeItem || !activeItem.id) {
              this.__activeItemId = null;
            } else if (activeItem.id !== this.__activeItemId) {
              this.__activeItemId = activeItem.id;
              if (this.__pageContentOwner !== activeItem.id) {
                this._clearStaleThemePresentation();
              }
            }
            // often, active item is in the process of being updated on a page save
            // this generates potential delay in presentation of the node, leading to the
            // a short time where activeItem is not accurate while manifest is being rebuilt
            if (
              activeItem &&
              activeItem.id &&
              this.__pageContent &&
              this.__pageContentOwner === activeItem.id
            ) {
              this._activeItemContentChanged(this.__pageContent, activeItem);
            }
            if (
              activeItem &&
              activeItem.location &&
              this.activeItemLocation !== activeItem.location
            ) {
              this.activeItemLocation = activeItem.location;
            }
          });
        }),
      );
    }, 0);
  }
  /**
   * Detached life cycle
   */
  /**
   * Show or take down the Google Analytics consent bar for this manifest,
   * and point consent notices at the site's privacy page when it has one
   * (slug "privacy", as the site skeletons ship it).
   * It reads what it needs before it waits for anything, so an autorun that
   * passes the store's own manifest runs again when the gaID or a page's
   * slug changes; a copy would cost a clone of every page.
   * @param {Object} manifest the site manifest (the store's, or a plain one)
   */
  async _consentGate(manifest) {
    if (!manifest || !manifest.metadata) {
      return;
    }
    const items = Array.isArray(manifest.items) ? manifest.items : [];
    const privacy = items.find((item) => item && item.slug === "privacy");
    HaxConsent.choicesUrl = privacy ? privacy.slug : null;
    const site = manifest.metadata.site || {};
    const settings = site.settings || {};
    const open = globalThis.document.querySelector(
      'hax-consent-gate[variant="bar"]',
    );
    if (settings.gaID && HaxConsent.get("google-analytics") === null) {
      if (!open) {
        await import("@haxtheweb/hax-consent-gate/hax-consent-gate.js");
        if (
          !globalThis.document.querySelector('hax-consent-gate[variant="bar"]')
        ) {
          const bar = globalThis.document.createElement("hax-consent-gate");
          bar.setAttribute("variant", "bar");
          bar.setAttribute("service", "google-analytics");
          // first in the tab order, without taking focus from the page
          globalThis.document.body.prepend(bar);
        }
      }
    } else if (open && !open._saved) {
      // the gaID was removed, or a choice was made elsewhere
      open.remove();
    }
  }
  disconnectedCallback() {
    clearTimeout(this.__siblingWarmTimer);
    if (this.__themePaletteReapplyTimer) {
      clearTimeout(this.__themePaletteReapplyTimer);
      this.__themePaletteReapplyTimer = null;
    }
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    this.__disposer = [];
    this.windowControllers.abort();
    super.disconnectedCallback();
  }
  storeReady(_e) {
    // append UI element to body to avoid stack order issues
    if (
      store.cmsSiteEditor &&
      store.cmsSiteEditor.instance &&
      store.activeItemContent
    ) {
      // the page's own body: a region open in place has HAX working in one
      // of its bodies (haxtheweb/issues#3408)
      const editor = store.cmsSiteEditor.instance;
      const body =
        typeof editor.pageHaxBody === "function"
          ? editor.pageHaxBody()
          : globalThis.HaxStore.requestAvailability().activeHaxBody;
      if (body) {
        body.importContent(store.activeItemContent);
      }
    }
  }
  /**
   * Tags that should never be wrapped in replace-tag. These are tags whose
   * definitions are effectively free by the time this runs (their
   * dependencies - lit, mobx, the haxcms store, DDD, simple-icon - are
   * already loaded as part of core site building) and/or that render no
   * visible content for anonymous users, so gating them behind
   * replace-tag's low-performance "click to load" UX only confuses users
   * with a placeholder for something that isn't actually visible.
   * See haxtheweb/issues#2989.
   */
  static get replaceTagExcludedTags() {
    return ["page-break"];
  }
  /**
   * Find custom element tags and replace with replace-tag for performance gains based on device context
   */
  /**
   * haxtheweb/issues#3431: the first time the page a server drew is shown,
   * its content is already in the theme, painted before any JavaScript.
   * Keep those nodes instead of putting the same page in again: replacing
   * them made the browser count the page's main content as painted late and
   * loaded its images twice. The kept content gets what a fresh insert
   * gets: stray scripts neutralized, the sanitize pass, frames held for
   * consent (the ones the server held too), and custom elements that load
   * when seen. They load in place (loadInPlaceWhenSeen), not swapped for
   * replace-tag: the swap put a placeholder where the painted element was
   * and moved the page below it. Taken once, for that page only.
   * @param {HTMLElement} theme
   * @returns {Boolean} true when the content was kept
   */
  _keepServerContent(theme) {
    const page = this.__serverShellPage;
    this.__serverShellPage = null;
    if (
      !page ||
      !theme ||
      theme.getAttribute("data-haxcms-ssr") !== page ||
      String(store.activeId) !== page
    ) {
      return false;
    }
    // the WebMCP forms a static page ends with are not page content; the
    // front end registers the same tools itself (HAXCMSWebMCP.js)
    theme
      .querySelectorAll(
        // older copies have the forms without the aside around them
        ":scope > [data-haxcms-agent-tools], :scope > form[data-haxcms-agent-tool]",
      )
      .forEach((form) => form.remove());
    neutralizeStrayScripts(theme);
    for (let i = 0; i < theme.children.length; i++) {
      sanitizeNodeTree(theme.children[i]);
    }
    adoptHeldIframes(theme);
    gateIframes(theme);
    // after the consent panels go in: their elements load like the rest
    loadInPlaceWhenSeen(theme, HAXCMSSiteBuilder.replaceTagExcludedTags);
    return true;
  }
  replaceTagReplacement(html) {
    // all closing tags
    let myRegexp = /<(\w+?-\w*.*)\s*?>/gim;
    // execute 1st match
    let match = myRegexp.exec(html);
    while (match != null) {
      let tag = match[1].replace(/[<>]/g, "");
      if (tag.indexOf(" ")) {
        tag = tag.split(" ")[0];
      }
      // a tag name only holds name characters, never quotes or markup, and
      // it is written into an attribute below
      tag = tag.replace(/[^\w.-]/g, "");
      // replace the matching custom element tag name with replace-tag
      // unless it's in the exclusion list (see replaceTagExcludedTags)
      if (
        tag.indexOf("-") !== -1 &&
        !HAXCMSSiteBuilder.replaceTagExcludedTags.includes(tag)
      ) {
        // shift the replacement over to with; leave everything else the same.
        // Match the whole tag name: a plain "<" + tag also matches a longer
        // tag that starts with it (<a11y-tab inside <a11y-tabs), which turned
        // the wrapper into a tab when the wrapper itself had been skipped
        const opening = "<" + tag;
        let at = html.indexOf(opening);
        while (at !== -1 && !/[\s/>]/.test(html.charAt(at + opening.length))) {
          at = html.indexOf(opening, at + 1);
        }
        if (at !== -1) {
          // its own closing tag, not the first one: an element inside another
          // of the same kind (an accordion in an accordion) closes before it
          const end = closingTagAt(html, tag, at);
          if (end !== -1) {
            html =
              html.slice(0, end) +
              "</replace-tag>" +
              html.slice(end + tag.length + 3);
          }
          html =
            html.slice(0, at) +
            '<replace-tag with="' +
            tag +
            '" ' +
            html.slice(at + opening.length);
        }
      }
      // execute again, which processes the next tag
      match = myRegexp.exec(html);
    }
    return html;
  }
  /**
   * Resolves once the theme element is defined and has rendered once, so the
   * page content goes straight into its final layout. Capped so a theme that
   * fails to load never keeps the content away. The short delay keeps the
   * old "insert on the next task" timing when the theme is already there.
   * @param {HTMLElement} themeElement
   * @returns {Promise<void>}
   */
  _whenThemeReady(themeElement) {
    // a save swaps the editor for the page: what was written goes in before
    // the browser paints again, or the old text shows for a moment first
    // (haxtheweb/issues#3559 S83)
    if (this.__drawWithoutWait && themeElement && themeElement.hasUpdated) {
      return Promise.resolve();
    }
    const nextTask = () => new Promise((resolve) => setTimeout(resolve, 5));
    if (!themeElement || !themeElement.localName) {
      return nextTask();
    }
    const tag = themeElement.localName;
    const cap = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const defined = globalThis.customElements.get(tag)
      ? Promise.resolve()
      : Promise.race([globalThis.customElements.whenDefined(tag), cap(5000)]);
    return defined
      .then(() => {
        const rendered = themeElement.updateComplete;
        if (rendered && typeof rendered.then === "function") {
          return Promise.race([rendered, cap(1000)]);
        }
      })
      .then(nextTask, nextTask);
  }
  /**
   * React to content being loaded from a page.
   */
  async _activeItemContentChanged(newValue, activeItem) {
    let htmlcontent = newValue;
    if (htmlcontent !== null && activeItem && activeItem.metadata) {
      // page-break + content (+ link-out hint), assembled in an inert
      // document so no element is constructed just to be serialized
      htmlcontent = buildPageContentHTML(htmlcontent, activeItem, {
        pageBreakHidden: store.platformAllows("pageBreak") === false,
        redirectHint: this.t.redirectHint,
      });

      htmlcontent = encapScript(htmlcontent);
      // the page on screen stays until its replacement goes in (below, in
      // the same task); haxtheweb/issues#3428
      store.activeItemContent = htmlcontent;
      // insert the content as quickly as possible, then work on the dynamic
      // imports. The theme must be defined (and rendered once) first: content
      // placed into a theme that is still loading is laid out in the fallback
      // box, then jumps into the theme's own layout, which is the largest
      // layout shift of a first load.
      const insertTheme = store.themeElement;
      // tells the theme's own fallback insert (HAXCMSThemeWiring) that this
      // content is on its way, so it doesn't put it in first: that copy skips
      // the replace-tag pass and the active-body-changed event
      if (insertTheme) {
        insertTheme.__haxcmsContentPending = true;
      }
      this._whenThemeReady(insertTheme).then(() => {
        if (insertTheme) {
          insertTheme.__haxcmsContentPending = false;
        }
        // the theme can be torn down (or swapped) before this deferred insert
        // runs; there is nothing to insert into then, and the rest of this
        // callback is about that theme's content, so stop here
        if (!store.themeElement || store.themeElement !== insertTheme) {
          return;
        }
        // a newer page took over while the theme was loading
        if (store.activeItemContent !== htmlcontent) {
          return;
        }
        // haxtheweb/issues#3428: out with the old page and in with the new
        // one in the same task. Emptying the theme when this was called left
        // it empty across the wait above (at least one task), so a frame
        // could paint the theme with no content: the footer (previous/next)
        // jumped up under the title, then back down. That happened on every
        // content change, twice on a logged-in load (fresh site.json, then
        // the fresh page body).
        // haxtheweb/issues#3431: the page the server drew already holds
        // this content; it stays (made the same as a fresh insert) instead
        // of being put in again
        // the Specimen page is drawn instead of the page while Theme
        // Preview asks for it; store.activeItemContent keeps the page
        const drawHTML = pageOrSpecimen(htmlcontent, store);
        const keptServerContent =
          drawHTML === htmlcontent &&
          this._keepServerContent(store.themeElement);
        if (!keptServerContent) {
          wipeSlot(store.themeElement, "*");
        }
        if (keptServerContent) {
          this._checkSvgContrast();
          this.dispatchEvent(
            new CustomEvent("json-outline-schema-active-body-changed", {
              bubbles: true,
              composed: true,
              cancelable: false,
              detail: htmlcontent,
            }),
          );
        } else if (store.themeElement.childNodes.length === 0) {
          // security (JS-XSS): parsed in an inert document (no browsing
          // context), so nothing in the page loads, runs or upgrades before
          // the passes below; elements upgrade once inserted
          // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- inert document; neutralizeStrayScripts, sanitizeNodeTree and gateIframes run before the insert
          let frag = globalThis.document.implementation
            .createHTMLDocument("")
            .createRange()
            .createContextualFragment(this.replaceTagReplacement(drawHTML));
          // createContextualFragment scripts run once connected; encapScript
          // is a string pass, so also drop any script it let through
          neutralizeStrayScripts(frag);
          // security: strip inline event handlers, javascript: URLs, iframe
          // srcdoc, <base> and <meta> before this touches the live page. The
          // editor already runs this same pass on import, so authored content
          // (custom elements, data attributes, <template> in code-sample,
          // iframes with http(s) src) renders unchanged.
          sanitizeNodeTree(frag);
          // privacy: cross-origin frames wait for the visitor's consent,
          // checked while the fragment is detached so nothing loads first
          gateIframes(frag);
          store.themeElement.appendChild(frag);
          this._checkSvgContrast();
          this.dispatchEvent(
            new CustomEvent("json-outline-schema-active-body-changed", {
              bubbles: true,
              composed: true,
              cancelable: false,
              detail: htmlcontent,
            }),
          );
        }
        this._setThemeBusyState(false);
        // if there are, dynamically import them but only if we don't have a global manager
        if (
          !globalThis.WCAutoload &&
          varExists(this.manifest, "metadata.node.dynamicElementLoader")
        ) {
          let tagsFound = findTagsInHTML(htmlcontent);
          const basePath =
            new URL("../../locales/haxcms.es.json", import.meta.url).href +
            "/../";
          for (let i in tagsFound) {
            const tagName = tagsFound[i];
            if (
              this.manifest.metadata.node.dynamicElementLoader[tagName] &&
              !globalThis.customElements.get(tagName)
            ) {
              // prettier-ignore
              import(
                `${basePath}../../../../${this.manifest.metadata.node.dynamicElementLoader[tagName]}`
              )
                .then((_response) => {
                  //console.warn(tagName + ' dynamic import');
                })
                .catch((error) => {
                  /* Error handling */
                  console.warn(error);
                });
            }
          }
        } else if (globalThis.WCAutoload) {
          // process() is fire-and-forget and takes the fast path once the
          // registry file is processed; call it directly instead of an
          // extra setTimeout(0) hop (manual process() contract unchanged).
          globalThis.WCAutoload.process();
        }
      });
    }
  }

  /**
   * got a message that we need to update our json manifest data
   */
  _triggerUpdatedData(_e) {
    // get fresh data if not published; milliseconds, so two updates in the
    // same second (a bulk delete's pages) each fetch the manifest again
    if (this.isLoggedIn) {
      this._timeStamp = Date.now();
    } else {
      this._timeStamp = "";
    }
  }

  /**
   * got a message that we need to update our page content
   */
  _triggerUpdatedNode(_e) {
    // a refresh is always fetched, even when the same body is on its way
    this.__pageRefresh = (this.__pageRefresh || 0) + 1;
    this.loadPageData();
  }
  /**
   * notice manifest changes and ensure slot is rebuilt.
   */
  _manifestChanged(newValue, _oldValue) {
    // Security: only the page's own builder hands the store a site
    if (isNestedSiteBuilder(this)) {
      return;
    }
    if (newValue && newValue.metadata && newValue.items) {
      store.loadManifest(newValue, this);
      HAXCMSSiteBuilder.prototype._applySiteLanguage.call(this, newValue);
    }
  }
  /**
   * Marks the site's content with the site language and its direction, so
   * screen readers read it in the right voice and right-to-left sites read
   * and lay out in order (WCAG 3.1.1). The language lives in
   * metadata.site.settings.lang (what the SEO settings and both backends
   * write). It is set on this builder, which holds the theme and page
   * content, not on the document, so the editor UI keeps its own language.
   */
  _applySiteLanguage(manifest) {
    const site =
      manifest && manifest.metadata && manifest.metadata.site
        ? manifest.metadata.site
        : {};
    const lang = String(
      (site.settings && site.settings.lang) || site.lang || "",
    ).trim();
    if (!lang) {
      this.removeAttribute("lang");
      this.removeAttribute("dir");
      return;
    }
    this.setAttribute("lang", lang);
    const primary = lang.split(/[-_]/)[0].toLowerCase();
    let dir = RTL_LANGUAGES.includes(primary) ? "rtl" : "ltr";
    if (dir === "ltr" && getLanguageRegistry()) {
      dir = getLanguageDirection(lang);
    }
    this.setAttribute("dir", dir);
  }
  /**
   * notice theme changes and ensure slot is rebuilt.
   */
  _themeChanged(newValue, _oldValue) {
    if (newValue) {
      this._applyThemePalette(store.themeElement, newValue);
      this._scheduleThemePaletteReapply(newValue);
      this.themeLoaded = false;
      let theme = newValue;
      this._applyDesignSystem(newValue);
      // create the 'theme' as a new element
      // weird but definition already here so we should be able
      // to just use this without an import, it's possible..
      if (
        typeof this.__imported[theme.element] !== typeof undefined ||
        globalThis.customElements.get(theme.element)
      ) {
        // already registered (ex: a demo or page that imported the theme
        // itself), so there is nothing to import; reveal the slot
        this.__imported[theme.element] = theme.element;
        this._revealTheme();
      } else {
        // global will handle this
        if (globalThis.WCAutoload) {
          this.__imported[theme.element] = theme.element;
          this._revealTheme();
          setTimeout(() => {
            globalThis.WCAutoload.process();
          }, 5);
        } else {
          // import the reference to the item dynamically, if we can
          try {
            // the same resolver design systems use: from lib/core/ the old
            // "./../../../../../" climbed past node_modules, so this import
            // always failed and the theme only showed once something else
            // defined it
            // prettier-ignore
            import(themeModuleURL(newValue.path)).then((_e) => {
              // add it into ourselves so it unpacks and we kick this off!
              this.__imported[theme.element] = theme.element;
              this._revealTheme();
            }).catch((err) => {
              // the path did not resolve from here (ex: monorepo demos served
              // from the repo root). Rather than leaving the slot hidden
              // forever, reveal the theme once something else defines it.
              console.warn(`haxcms-site-builder: could not import theme ${theme.element} from ${newValue.path}`, err);
              globalThis.customElements.whenDefined(theme.element).then(() => {
                this.__imported[theme.element] = theme.element;
                this._revealTheme();
              });
            });
          } catch {
            // error in the event this is a double registration
            // also strange to be able to reach this but technically possible
            this._revealTheme();
          }
        }
      }
    }
  }
  /**
   * The site's design system (metadata.theme.designSystem), for themes that
   * accept one. Its module loads alongside the theme; when the site has
   * picked one, the theme is revealed once it is active (or after a short
   * wait, so a slow network never hides the page), so there's no flash of
   * DDD colors. Sites on DDD wait for nothing.
   */
  _applyDesignSystem(themeData) {
    const name = siteDesignSystemName(themeData);
    const applied = applySiteDesignSystem(name, themeData.element).catch(
      (e) => {
        console.warn(e);
      },
    );
    this.__designSystemGate = name
      ? Promise.race([
          applied,
          new Promise((resolve) => {
            setTimeout(resolve, 1500);
          }),
        ])
      : null;
  }

  /** show the theme, after the site's design system when it has one */
  _revealTheme() {
    const gate = this.__designSystemGate;
    if (!gate) {
      this.themeLoaded = true;
      return;
    }
    gate.then(() => {
      if (gate === this.__designSystemGate) {
        this.themeLoaded = true;
      }
    });
  }
  /**
   * Idle-warm the HAX editor closure for logged-in users so entering edit
   * mode (or the system dashboard) is near-instant instead of a cold
   * multi-second import chain. Runs via requestIdleCallback after first
   * login, fetches the server-side wc-registry-graph.json (small, and only
   * for logged-in users -- never taxes anonymous visitors), BFSes the
   * transitive closure of the editor entry tags, and injects modulepreload
   * links for paths not already preloaded. No-ops gracefully when the graph
   * is absent (older CDN builds / older backends) or on any error.
   */
  _scheduleEditorWarmup() {
    // only for logged-in users; anonymous visitors never pay this cost
    if (!store.isLoggedIn) {
      return;
    }
    const run = () => {
      try {
        // This warmup only makes sense when wc-autoload / dynamic-import-
        // registry (the "magic script" tag autoloader) is actually driving
        // the editor's lazy load -- the tag graph (wc-registry-graph.json)
        // and basePath resolution it depends on are both products of that
        // mechanism. Sites/backends that don't load wc-autoload (e.g. a
        // bundler or import-map based setup that imports the editor
        // directly) have no equivalent path convention to warm against, so
        // guessing one (e.g. a hardcoded "./build/es6/node_modules/") would
        // just risk emitting bogus preloads/404s for those setups. No-op
        // when wc-autoload isn't present rather than fabricate a basePath.
        if (
          !globalThis.WCAutoload ||
          !globalThis.WCAutoload.requestAvailability
        ) {
          return;
        }
        const loader = globalThis.WCAutoload.requestAvailability();
        // basePath here already resolves to the full module base (e.g.
        // ".../build/es6/node_modules/"), matching what
        // DynamicImportRegistry.getPathToTag()/loadDefinition() prepend to
        // registry-relative paths. Do NOT re-append "build/es6/node_modules/"
        // when building hrefs below -- that previously produced doubled
        // "build/es6/node_modules/build/es6/node_modules/" 404s for
        // logged-in users.
        const basePath =
          (loader && loader.registry && loader.registry.basePath) ||
          globalThis.WCAutoloadBasePath ||
          globalThis.WCGlobalBasePath ||
          null;
        if (!basePath) {
          return;
        }
        // derive the graph URL from the registry file URL (site root) rather
        // than the module basePath, since wc-registry-graph.json lives next
        // to wc-registry.json, not inside build/es6/node_modules/
        // wc-autoload.js rewraps WCAutoloadRegistryFile into an array after
        // the initial string assignment in build.js, so coerce to a single
        // string here before deriving the graph URL; otherwise Array.indexOf
        // misses the substring (falling back to the wrong node_modules path)
        // and Array.replace would throw.
        let registryFile = globalThis.WCAutoloadRegistryFile || "";
        if (Array.isArray(registryFile)) {
          registryFile = registryFile.length ? registryFile[0] : "";
        }
        registryFile = String(registryFile);
        let graphUrl = "";
        if (registryFile && registryFile.indexOf("wc-registry.json") !== -1) {
          graphUrl = registryFile.replace(
            /wc-registry\.json$/,
            "wc-registry-graph.json",
          );
        } else {
          graphUrl = basePath + "wc-registry-graph.json";
        }
        fetch(graphUrl)
          .then((r) => r.json())
          .then((graph) => {
            if (!graph || !graph.paths || !graph.adj || !graph.tags) {
              return;
            }
            const editorTags = [
              "hax-body",
              "hax-tray",
              "hax-store",
              "haxcms-site-editor-ui",
            ];
            const seen = new Set();
            const queue = [];
            for (let i = 0; i < editorTags.length; i++) {
              const idx = graph.tags[editorTags[i]];
              if (idx !== undefined && !seen.has(idx)) {
                seen.add(idx);
                queue.push(idx);
              }
            }
            // BFS the closure, capped so we don't over-preload
            const cap = 40;
            const ordered = [];
            while (queue.length && ordered.length < cap) {
              const idx = queue.shift();
              ordered.push(idx);
              const imports = graph.adj[String(idx)];
              if (Array.isArray(imports)) {
                for (let j = 0; j < imports.length; j++) {
                  const impIdx = imports[j];
                  if (!seen.has(impIdx)) {
                    seen.add(impIdx);
                    queue.push(impIdx);
                  }
                }
              }
            }
            const head = globalThis.document.head;
            if (!head) {
              return;
            }
            const existing = new Set();
            head.querySelectorAll('link[rel="modulepreload"]').forEach((l) => {
              const href = l.getAttribute("href");
              if (href) {
                existing.add(href);
              }
            });
            for (let i = 0; i < ordered.length; i++) {
              const p = graph.paths[ordered[i]];
              if (!p) {
                continue;
              }
              const href = basePath + p;
              if (existing.has(href)) {
                continue;
              }
              const link = globalThis.document.createElement("link");
              link.rel = "modulepreload";
              link.href = href;
              link.setAttribute("crossorigin", "anonymous");
              link.setAttribute("data-hax-editor-warmup", "");
              head.appendChild(link);
            }
          })
          .catch(() => {
            /* graph absent on older builds -- no-op */
          });
      } catch {
        /* never let warmup break rendering */
      }
    };
    whenIdle(run, { timeout: 3000 });
  }
}
// this global allows a backdoor into activating the HAXcms editor UI
// this is only going to be visually enabled but it won't actually
// be able to talk to the backend correctly bc the JWT won't exist
// the endpoints are also fictional. also useful for testing purposes
globalThis.HAXme = function (context = null) {
  if (context == null) {
    // fake a demo
    context = "demo";
    // fake endpoints
    globalThis.appSettings = {
      login: "dist/dev/login.json",
      logout: "dist/dev/logout.json",
      getSiteFieldsPath: "dist/dev/getSiteFieldsPath.json",
      getFormToken: "adskjadshjudfu823u823u8fu8fij",
      appStore: {
        url: "dist/dev/appstore.json",
      },
      jwt: "made-up-thing",
      // add your custom theme here if testing locally and wanting to emulate the theme selector
      // this isn't really nessecary though
      themes: {
        "haxcms-dev-theme": {
          element: "haxcms-dev-theme",
          path: "@haxtheweb/haxcms-elements/lib/haxcms-dev-theme.js",
          name: "Developer theme",
        },
      },
    };
  }
  if (context == "demo") {
    globalThis.HAXCMSContext = "demo";
  }
  // apply context
  if (globalThis.document.body) {
    globalThis.document.body.querySelector(
      "haxcms-editor-builder",
    ).__appliedContext = false;
    globalThis.document.body
      .querySelector("haxcms-editor-builder")
      .applyContext(context);
  }
};

globalThis.customElements.define(HAXCMSSiteBuilder.tag, HAXCMSSiteBuilder);
export { HAXCMSSiteBuilder, isNestedSiteBuilder };
