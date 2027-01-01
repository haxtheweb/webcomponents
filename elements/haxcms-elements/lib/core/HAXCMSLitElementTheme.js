/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, LitElement, render, unsafeCSS, html, svg, mathml } from "lit";
import { HAXCMSTheme } from "./HAXCMSThemeWiring.js";
import { ResponsiveUtilityBehaviors } from "@haxtheweb/responsive-utility/lib/responsive-utility-behaviors.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { editableTableDisplayStyles } from "@haxtheweb/editable-table/lib/editable-table-styles.js";
import { copyToClipboard } from "@haxtheweb/utils/lib/clipboard.js";
import { whenIdle } from "@haxtheweb/utils/lib/idle.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/absolute-position-behavior/lib/absolute-position-state-manager.js";
import {
  getEditModeContentSheet,
  syncEditModeContentStyles,
  syncThemeAttributes,
} from "./utils/HAXCMSEditModeContentStyles.js";
import { applyFromStore } from "./utils/storeApply.js";
import { watchFocusNotObscured } from "./utils/FocusNotObscured.js";
import { focusNewPage } from "./utils/PageChangeFocus.js";
import { addHeadingCopyLink } from "./utils/HeadingCopyLink.js";
import { HAXCMSInPlaceDrafts } from "./utils/HAXCMSInPlaceDrafts.js";
import {
  keepSharedStrings,
  sharedStringKeys,
} from "./utils/HAXCMSSharedStrings.js";
import {
  fetchThemeSettings,
  THEME_SETTINGS_CHANGED,
} from "./utils/site-theme-settings.js";

const HEADINGS = "h1,h2,h3,h4,h5,h6";

// create the edit mode content sheet before any editor (h-a-x) exists, so
// h-a-x finds it among the document's .hax sheets when it first renders
getEditModeContentSheet();

/**
 * LitElement Version of HAXCMSTheme
 */
class HAXCMSLitElementTheme extends HAXCMSInPlaceDrafts(
  HAXCMSTheme(ResponsiveUtilityBehaviors(LitElement)),
) {
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      anchorLinkCopied: "Anchor link copied!",
      copyLinkToPage: "Copy link to {title}",
    };
    keepSharedStrings(this);
    this.isSafari = globalThis.safari !== undefined;
    this.editMode = false;
    this.trayStatus = "";
    this.regionEditing = null;
    this.isLoggedIn = false;
    this.emptyContent = false;
    // this site's values for the theme's settings form
    // (haxtheweb/issues#3467); {} until they load or when there are none
    this.themeSettings = {};
    // set true once this theme instance has completed its first render and
    // is safe to reveal; distinct from haxcms-site-builder's `themeLoaded`
    // (module import resolved) which fires before this element ever paints
    this.themeReady = false;
    this.HAXSiteCustomRenderRoutes = {};
    this.__headingNodes = [];
    this.__disposer = this.__disposer ? this.__disposer : [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        Promise.resolve().then(() => {
          // see HAXCMSTheme._syncEditMode: entering waits for the editor
          this._syncEditMode(_mobx_val_0);
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.trayStatus);
        applyFromStore(_reaction, () => {
          this.trayStatus = _mobx_val_0;
        });
      }),
    );
    // when this changes, query our light dom children and apply a click hanlder to copy a link to the item
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeItemContent);
        const activeId = toJS(store.activeId);
        Promise.resolve().then(() => {
          let tmp = _mobx_val_0;
          this.emptyContent = !tmp || tmp.trim() === "";
          const scrollTarget = this.HAXCMSThemeSettings.scrollTarget;
          if (
            this.HAXCMSThemeSettings.autoScroll &&
            this.shadowRoot &&
            scrollTarget &&
            scrollTarget.scrollIntoView
          ) {
            if (this.isSafari) {
              scrollTarget.scrollIntoView();
            } else {
              setTimeout(() => {
                scrollTarget.scrollIntoView(
                  this.HAXCMSThemeSettings.scrollSettings,
                );
              }, 0);
            }
          } else if (
            this.HAXCMSThemeSettings.autoScroll &&
            this.shadowRoot &&
            scrollTarget &&
            typeof scrollTarget.scrollTo === "function" &&
            activeId !== this.__autoScrolledId &&
            !(this._location && this._location.hash)
          ) {
            // the default target is the window, which has no scrollIntoView:
            // a new page starts at its top instead of where the last page
            // was scrolled to (saving the same page does not move it, and a
            // #hash link is scrolled to by the location handler)
            scrollTarget.scrollTo({
              top: 0,
              left: 0,
              behavior: this.HAXCMSThemeSettings.scrollSettings.behavior,
            });
          }
          this.__autoScrolledId = activeId;
          this.__queueHeadingRefresh();
        });
      }),
    );
  }
  // Render method
  render() {
    return html` <div id="contentcontainer">
      <div id="slot"><slot></slot></div>
    </div>`;
  }
  /**
   * Skip links (`<a class="skip-link" href="#id">`) point at an id inside
   * this theme's shadow root. Browsers resolve a fragment against the
   * document, and HAXcms pages set <base href> to the site root, so left
   * alone the link either does nothing (focus can't reach into the shadow
   * root) or, on any page but the home page, hax-router treats it as a
   * link to the site root and navigates home. Catch the click on the
   * shadow root, which runs before the router's document listener, and
   * move focus to the target ourselves. WCAG 2.4.1 Bypass Blocks.
   */
  createRenderRoot() {
    // haxtheweb/issues#3431: a static page can arrive with this theme drawn
    // by the server, in a declarative shadow root (data-haxcms-ssr). The
    // theme doesn't hydrate that markup: it draws itself fresh in the same
    // root, so a page exported by an older or newer release still works
    // with the code the CDN serves today. The server's copy stays on screen
    // until the site's data for that page is in the store (the theme's code
    // usually runs first; drawing then came up without the store-fed parts
    // and filled them in a few frames later, moving the page), and is
    // cleared right before that first render (see update). The elements
    // drawn inside it carry defer-hydration, which the static page keeps
    // them waiting on, so they don't draw a copy of their own meanwhile.
    if (this.shadowRoot && this.hasAttribute("data-haxcms-ssr")) {
      // the page title the server drew, for site-active-title until the
      // store has one (when the wait below gives up first). A static page
      // also carries its text as light DOM in a slot no theme has, for
      // readers that skip shadow roots (data-haxcms-page-title, haxcms-nodejs
      // staticPages lightPageTitle); an older export has only the drawn one
      const drawnTitle =
        this.querySelector(":scope > h1[data-haxcms-page-title]") ||
        this.shadowRoot.querySelector("site-active-title h1");
      this.serverPageTitle = drawnTitle
        ? drawnTitle.textContent.replace(/\s+/g, " ").trim()
        : "";
      this.__serverDrawn = true;
      this.__serverTakeover = this.__whenServerPageIsLoaded(
        this.getAttribute("data-haxcms-ssr"),
      );
    }
    const root = super.createRenderRoot();
    if (root && root.addEventListener && !this.__skipLinkHandler) {
      this.__skipLinkHandler = this.__skipLinkClick.bind(this);
      root.addEventListener("click", this.__skipLinkHandler);
    }
    return root;
  }
  /**
   * How long a server-drawn theme waits for its page's data before it draws
   * itself anyway (ms)
   */
  static get serverTakeoverTimeout() {
    return 3000;
  }
  /**
   * Resolves once the store holds the page this theme was drawn for (its
   * item is the active item) and the elements the server drew in it are
   * defined, or after serverTakeoverTimeout.
   * @param {String} itemId the data-haxcms-ssr value
   * @returns {Promise}
   */
  __whenServerPageIsLoaded(itemId) {
    const started = Date.now();
    const timeout = this.constructor.serverTakeoverTimeout;
    const remaining = () => Math.max(0, timeout - (Date.now() - started));
    return this.__whenStorePageIsActive(itemId, timeout)
      .then(() => this.__whenServerElementsAreDefined(remaining()))
      .then(() => this.__within(this.serverTakeoverReady(), remaining()));
  }
  /**
   * What else a theme the server drew waits for before it draws itself
   * (a stylesheet it fetches, say); the wait still ends at
   * serverTakeoverTimeout
   * @returns {Promise}
   */
  serverTakeoverReady() {
    return Promise.resolve();
  }
  // resolves when the promise settles or after wait (ms), whichever is first
  __within(promise, wait) {
    if (!promise || typeof promise.then !== "function" || wait <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, wait);
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      promise.then(done, done);
    });
  }
  /**
   * The elements the server drew in this theme (the site menu replace-tag
   * turns into, for one) that the registry can load: once they are defined,
   * the theme's first render has them at once, where it otherwise drew a
   * placeholder first and moved when they loaded.
   * @param {Number} wait the most to wait (ms)
   * @returns {Promise}
   */
  __whenServerElementsAreDefined(wait) {
    const loader =
      globalThis.WCAutoload && globalThis.WCAutoload.requestAvailability
        ? globalThis.WCAutoload.requestAvailability()
        : null;
    const registry = loader && loader.registry;
    if (!this.shadowRoot || !registry || !registry.list || wait <= 0) {
      return Promise.resolve();
    }
    const tags = new Set();
    this.shadowRoot.querySelectorAll(":not(:defined)").forEach((el) => {
      const tag = el.localName;
      if (tag.includes("-") && registry.list[tag]) {
        tags.add(tag);
      }
    });
    if (tags.size === 0) {
      return Promise.resolve();
    }
    const defined = Array.from(tags).map((tag) => {
      registry.loadDefinition(tag);
      return globalThis.customElements.whenDefined(tag);
    });
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, wait);
      Promise.all(defined).then(
        () => {
          clearTimeout(timer);
          resolve();
        },
        () => {
          clearTimeout(timer);
          resolve();
        },
      );
    });
  }
  /**
   * Resolves once the store's active item is itemId, or after wait (ms)
   * @returns {Promise}
   */
  __whenStorePageIsActive(itemId, wait) {
    return new Promise((resolve) => {
      let disposer = null;
      let timer = null;
      const done = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        if (disposer) {
          disposer();
          disposer = null;
        }
        resolve();
      };
      timer = setTimeout(done, wait);
      disposer = autorun(() => {
        const item = toJS(store.activeItem);
        if (item && String(item.id) === String(itemId)) {
          // after this reaction finishes, so disposing it here is safe
          Promise.resolve().then(done);
        }
      });
    });
  }
  /**
   * A server-drawn theme's updates wait until its page's data is loaded
   * (createRenderRoot); property changes made meanwhile are kept and land in
   * that first update.
   */
  scheduleUpdate() {
    const takeover = this.__serverTakeover;
    if (takeover) {
      return takeover.then(() => {
        this.__serverTakeover = null;
        return super.scheduleUpdate();
      });
    }
    return super.scheduleUpdate();
  }
  /**
   * The server's copy of this theme goes right before its first render (Lit
   * would add its render after it), in the same task, so no frame shows
   * neither.
   */
  update(changedProperties) {
    if (this.__serverDrawn) {
      this.__serverDrawn = false;
      if (this.shadowRoot) {
        this.shadowRoot.replaceChildren();
      }
      // the server's light DOM copy of the page title goes with the rest: it
      // was only ever there for readers that skip shadow roots, and it must
      // never be read as page content
      this.querySelectorAll(":scope > h1[data-haxcms-page-title]").forEach(
        (title) => title.remove(),
      );
      // LitElement renders before the root's first child as it was when the
      // root was made: the server's copy, now gone
      if (this.renderOptions) {
        this.renderOptions.renderBefore = null;
      }
    }
    super.update(changedProperties);
  }
  /**
   * WCAG 2.4.1: when nothing has focus yet (a page just loaded or changed),
   * the first Tab goes to the theme's skip link. Browsers start sequential
   * navigation from wherever the page last scrolled an element into view
   * (the theme's scroll-to-top target, the active menu item), which is after
   * the skip link, so without this the first Tab passed it by.
   * @param {KeyboardEvent} e
   */
  __firstTabToSkipLink(e) {
    if (
      e.key !== "Tab" ||
      e.shiftKey ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.defaultPrevented ||
      this.editMode ||
      !this.shadowRoot
    ) {
      return;
    }
    const active = globalThis.document.activeElement;
    if (
      active &&
      active !== globalThis.document.body &&
      active !== globalThis.document.documentElement
    ) {
      return;
    }
    const link = this.shadowRoot.querySelector(".skip-link");
    if (!link || link.getClientRects().length === 0) {
      return;
    }
    e.preventDefault();
    link.focus();
  }
  __stopPageFocus() {
    if (this.__pageFocus) {
      this.__pageFocus();
      this.__pageFocus = null;
    }
  }
  __skipLinkClick(e) {
    if (e.defaultPrevented || !this.shadowRoot) {
      return;
    }
    const path = e.composedPath ? e.composedPath() : [e.target];
    let anchor = null;
    for (const el of path) {
      if (el === this.shadowRoot) {
        break;
      }
      if (el && el.classList && el.classList.contains("skip-link")) {
        anchor = el;
        break;
      }
    }
    if (!anchor) {
      return;
    }
    const target = this.__skipLinkTarget(anchor.getAttribute("href"));
    if (!target) {
      return;
    }
    e.preventDefault();
    if (!target.hasAttribute("tabindex")) {
      target.setAttribute("tabindex", "-1");
    }
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }
  /**
   * The id the link names, when it is rendered and visible; otherwise the
   * first visible main landmark or content container, so a theme whose
   * target is hidden in some view (a home listing) still skips somewhere.
   */
  __skipLinkTarget(href) {
    const candidates = [];
    if (href && href.indexOf("#") === 0 && href.length > 1) {
      candidates.push(this.shadowRoot.getElementById(href.substring(1)));
    }
    candidates.push(
      this.shadowRoot.querySelector("main"),
      this.shadowRoot.querySelector('[role="main"]'),
      this.shadowRoot.getElementById("contentcontainer"),
    );
    for (const el of candidates) {
      if (el && el.getClientRects().length > 0) {
        return el;
      }
    }
    return null;
  }

  /**
   * Refresh the headings in idle time, so it never holds up the page. One that
   * is still waiting will do for this request too.
   */
  __queueHeadingRefresh() {
    if (this.__cancelHeadingRefresh) {
      return;
    }
    this.__cancelHeadingRefresh = whenIdle(
      () => {
        this.__cancelHeadingRefresh = null;
        this.__refreshHeadingListeners();
      },
      { timeout: 1000, fallbackDelay: 100 },
    );
  }

  /**
   * Give each heading of the page its copy link button. Never in the editor:
   * what is in there is what gets saved.
   */
  __refreshHeadingListeners() {
    this.__headingNodes = this.editMode
      ? []
      : Array.from(this.querySelectorAll(HEADINGS)).filter(
          (node) => !node.closest("h-a-x, hax-body"),
        );
    const label = this.t?.copyLinkToPage || "Copy link to {title}";
    this.__headingNodes.forEach((node) =>
      addHeadingCopyLink(node, label, (target) => this.copyLink(target)),
    );
  }

  /**
   * Draw HAXCMSGlobalStyleSheetContent() for the page content in both modes:
   * at document level for view mode, and into the edit mode content sheet
   * (theme tag swapped for hax-body) that h-a-x adopts, so editing shows the
   * content laid out as it will be published.
   */
  renderGlobalContentStyles() {
    const styles = this.HAXCMSGlobalStyleSheetContent();
    if (store.themeStyleElement) {
      render(styles, store.themeStyleElement);
    }
    syncEditModeContentStyles(
      styles,
      this.tagName.toLowerCase(),
      this.HAXCMSContentShadowStyles(),
    );
    // an editor that rendered before this sheet existed adopts it now
    const editor = this._contentEditor();
    if (editor && typeof editor.applyHAXStyles === "function") {
      editor.applyHAXStyles();
    }
    syncThemeAttributes(this, editor);
  }

  /**
   * The editor (h-a-x) that stands in for this theme's content in edit mode
   * @returns {Element|null}
   */
  _contentEditor() {
    return store.cmsSiteEditor && store.cmsSiteEditor.instance
      ? store.cmsSiteEditor.instance.querySelector("h-a-x")
      : null;
  }

  /**
   * The shadow styles the page content is slotted through in view mode; their
   * ::slotted and #slot rules are carried over to edit mode (see
   * HAXCMSEditModeContentStyles). A theme that passes its content through a
   * nested element's slot adds that element's styles.
   * @returns {Array} CSSResults / CSSStyleSheets
   */
  HAXCMSContentShadowStyles() {
    return this.constructor.elementStyles || [];
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      css`
        /* a word longer than the line (a file name, a code) wraps instead of
           pushing the page sideways on a phone (WCAG 1.4.10) */
        haxcms-site-builder,
        h-a-x {
          overflow-wrap: break-word;
        }
        /* break-word leaves the word's full length in the minimum size, so a
           flex or grid column holding a long path or command still grew past
           the phone. Code wraps anywhere; in a table it keeps its column's
           width, and the table scrolls */
        haxcms-site-builder :is(code, kbd, samp),
        h-a-x :is(code, kbd, samp) {
          overflow-wrap: anywhere;
        }
        haxcms-site-builder table :is(code, kbd, samp),
        h-a-x table :is(code, kbd, samp) {
          overflow-wrap: break-word;
        }
        /* a plain table has nothing around it to scroll in, so on a phone its
           columns give way, down to a readable width, before the page does */
        @media (max-width: 600px) {
          haxcms-site-builder table:not(editable-table > table) :is(td, th),
          h-a-x table:not(editable-table > table) :is(td, th) {
            overflow-wrap: anywhere;
            hyphens: auto;
            min-width: 3em;
          }
        }
        /* A page drawing that is unreadable where it lands (hard-coded dark
           ink with no background of its own, on a dark page) is marked by
           haxcms-site-builder after measuring its contrast, and gets a
           backdrop. Drawings that read fine are left alone. Authors can
           choose with data-backdrop="light|dark|none" on the svg. */
        haxcms-site-builder svg[data-hax-contrast="light"] {
          background-color: var(--ddd-theme-default-white, #ffffff);
          color: var(--ddd-theme-default-coalyGray, #262626);
          border-radius: var(--ddd-radius-xs, 4px);
        }
        haxcms-site-builder svg[data-hax-contrast="dark"] {
          background-color: var(--ddd-theme-default-coalyGray, #262626);
          color: var(--ddd-theme-default-white, #ffffff);
          border-radius: var(--ddd-radius-xs, 4px);
        }
      `,
      editableTableDisplayStyles,
    ];
  }

  /**
   * Copy a link to a heading and go to it
   * @param {HTMLElement} target the element with the id
   */
  copyLink(target) {
    if (this.isSafari) {
      target.scrollIntoView();
    } else {
      target.scrollIntoView(this.HAXCMSThemeSettings.scrollSettings);
    }
    // alter URL state
    let headingLink =
      globalThis.location.origin +
      globalThis.location.pathname +
      "#" +
      target.getAttribute("id");
    globalThis.history.pushState({}, null, headingLink);
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    copyToClipboard(
      headingLink,
      (this.t && this.t.anchorLinkCopied) || "Anchor link copied!",
    );
  }
  _syncResponsiveStoreState() {
    if (
      typeof this.responsiveSize === "string" &&
      this.responsiveSize !== "" &&
      store.responsiveSize !== this.responsiveSize
    ) {
      store.responsiveSize = this.responsiveSize;
    }
  }
  /**
   * Logged in and not editing: the site and page values a theme draws can
   * be changed where they are drawn (haxcms-in-place). A theme that hides a
   * value when it is empty draws it anyway while this is true, so its
   * "Add ..." prompt shows; to visitors and in edit mode nothing changes.
   */
  get editsInPlace() {
    return !!this.isLoggedIn && !this.editMode;
  }

  static get properties() {
    let props = {};
    if (super.properties) {
      props = super.properties;
    }
    return {
      ...props,
      /**
       * This site's values for the theme's own settings form
       * (_config/themes/<element>.json, haxtheweb/issues#3467). {} when the
       * site saved none: the theme uses its own defaults then. Render them
       * as text or attribute values, never as markup.
       */
      themeSettings: {
        type: Object,
        attribute: false,
      },
      // safari is terrible, fml
      isSafari: {
        type: Boolean,
        reflect: true,
        attribute: "is-safari",
      },
      /**
       * Class for the color
       */
      hexColor: {
        type: String,
        attribute: "hex-color",
      },
      /**
       * Color class work to apply
       */
      color: {
        type: String,
        reflect: true,
      },
      /**
       * editting state for the page
       */
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      trayStatus: {
        type: String,
        reflect: true,
        attribute: "tray-status",
      },
      /**
       * the region open in place (haxtheweb/issues#3408), or null: the
       * page is not in edit mode, but the tray is open beside it
       */
      regionEditing: {
        type: String,
        reflect: true,
        attribute: "region-editing",
      },
      /**
       * editting state for the page
       */
      isLoggedIn: {
        type: Boolean,
        reflect: true,
        attribute: "is-logged-in",
      },
      /**
       * DOM node that wraps the slot. MUST stay reactive: themes can
       * reassign this mid-lifecycle when their template moves where hax-body
       * is injected (e.g. simple-blog re-points it at the inner
       * simple-blog-post's #contentcontainer when navigating from the
       * listing to a post). The updated() branch below re-runs
       * _contentContainerChanged (disconnect old wiring + reconnect to the
       * new container) on every change, which is the whole point.
       *
       * The one-time firstUpdated assignment below does trip Lit's
       * change-in-update warning (it sets a reactive prop post-render).
       * This is INTENTIONAL and the extra update cycle is worth it:
       * - the lookup needs the stamped shadow DOM, so it cannot move to
       *   willUpdate / the constructor;
       * - the follow-up update is what runs _contentContainerChanged, which
       *   connects the HAX editor wiring to the real container so HAX is
       *   applied to the correct region;
       * - deferring that wiring to the update after first paint keeps the
       *   initial render (first paint) of the theme unblocked.
       *
       * DO NOT convert this to a plain getter/setter or a non-reactive
       * field to silence the warning. That has caused editor wiring / first
       * paint regressions before. Treat the training-theme / theme
       * "scheduled an update after an update completed" warning that comes
       * from this assignment as expected.
       */
      contentContainer: {
        type: Object,
      },
      /**
       * Indicates the active page has no meaningful rendered body content.
       */
      emptyContent: {
        type: Boolean,
        reflect: true,
        attribute: "empty-content",
      },
      /**
       * location as object
       */
      _location: {
        type: Object,
      },
      /**
       * True once this theme instance has completed its first render and
       * its content is safe to reveal (used to gate the initial FOUC fade-in).
       */
      themeReady: {
        type: Boolean,
        reflect: true,
        attribute: "theme-ready",
      },
    };
  }
  /**
   * A server-drawn theme keeps the DDD reset in its first-paint styles
   * (DDDSuper ssrStyles): the page title (site-active-title renders into the
   * theme's shadow root) and other headings there are laid out by it, and a
   * first paint without it moved them once the theme's code ran
   * (haxtheweb/issues#3431). It is one copy per page.
   */
  static get ssrKeepsDDDReset() {
    return true;
  }
  static get styles() {
    let styles = [];
    if (super.styles) {
      styles = super.styles;
    }
    return [
      styles,
      css`
        /* Skip link (WCAG 2.4.1 Bypass Blocks) — visually hidden until focused */
        .skip-link {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
        .skip-link:focus {
          position: fixed;
          top: 0;
          left: 0;
          width: auto;
          height: auto;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          margin: var(--ddd-spacing-2);
          overflow: visible;
          clip: auto;
          white-space: normal;
          z-index: var(--ddd-z-modal, 10000);
          background: var(--ddd-theme-default-white, #fff);
          color: var(--ddd-theme-default-coalyGray, #000);
          border: 2px solid currentColor;
          text-decoration: none;
          font-family: var(--ddd-font-primary, sans-serif);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        /*
         * In edit mode the slotted content is replaced by the HAX editor, so
         * the skip-to-content link has no valid target. Hide it and remove it
         * from the tab order so the user can't Tab to it and jump focus into
         * the editor / hidden content area while modifying the page. Mirrors
         * the edit-mode blocking applied to site-breadcrumb and site-menu.
         */
        /* signed in, the editor's top bar is pinned over the top of the
           page: show the focused skip link below it (WCAG 2.4.11) */
        :host([is-logged-in]) .skip-link:focus {
          top: var(--top-bar-height, 64px);
        }
        :host([edit-mode]) .skip-link {
          display: none;
        }
        :host([edit-mode]) {
          opacity: 1;
        }
        /* a region open in place: the page stays as it is, but makes the
           same room for the tray that edit mode does, so the region's own
           controls are never under it (haxtheweb/issues#3408) */
        :host([region-editing]) {
          margin: var(
            --hax-tray-element-align-margin,
            0 0 0
              calc(var(--hax-tray-width) - var(--hax-tray-menubar-min-width))
          );
          transition: margin var(--ddd-duration-slow, 0.6s) ease-in-out;
        }
        :host([region-editing][tray-status="collapsed"]) {
          margin: 0;
        }
        @media (max-width: 800px) {
          :host([region-editing]) {
            margin: 0;
          }
        }
        :host([hidden]) {
          display: none;
        }
        [hidden] {
          display: none !important;
        }
        /*
         * Initial-load-only fade-in: hidden until this theme instance has
         * completed its first render (theme-ready), to reduce FOUC. This
         * never re-triggers on in-app navigation since themeReady only
         * flips once, on first paint. visibility is toggled alongside
         * opacity (mirroring haxcms-site-builder's own theme-loaded gate)
         * so hidden content also isn't focusable/interactive in the interim.
         */
        :host {
          opacity: 0;
          visibility: hidden;
          transition: opacity var(--ddd-duration-slow, 0.6s) ease-in-out;
        }
        :host([theme-ready]) {
          opacity: 1;
          visibility: visible;
        }

        @media (prefers-reduced-motion: reduce) {
          /* include :host so the initial FOUC reveal fade above also
             collapses to an instant reveal for reduced-motion users (the
             wildcard only reaches shadow content, the host fade was missed) */
          :host,
          :host::before,
          :host::after,
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            transition-delay: 0ms !important;
            scroll-behavior: auto !important;
          }
        }
        /**
        * Hide the slotted content during edit mode. This must be here to work.
        */
        :host([edit-mode]) #slot {
          display: none;
        }
        #slot {
          min-height: var(--haxcms-theme-content-min-height, 50vh);
        }
        :host([empty-content]) #slot {
          min-height: var(--haxcms-theme-empty-content-min-height, 40vh);
        }
        @media (max-width: 900px) {
          #slot {
            min-height: var(--haxcms-theme-content-min-height-mobile, 38vh);
          }
          :host([empty-content]) #slot {
            min-height: var(
              --haxcms-theme-empty-content-min-height-mobile,
              22vh
            );
          }
        }
      `,
    ];
  }
  // LitElement life cycle
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // a theme that did not register its own locales in its constructor uses
    // the shared haxcms namespace, so its this.t strings still get translated
    // one that did still gets the words HAXcms brings it (reading
    // preferences, print, menu) from there: those keys and nothing else
    const shared = {
      context: this,
      namespace: "haxcms",
      localesPath:
        new URL("../../locales/haxcms.en.json", import.meta.url).href + "/../",
    };
    if (I18NManagerStore.elements.find((el) => el.context === this)) {
      shared.keys = sharedStringKeys(this);
    }
    I18NManagerStore.registerLocalization(shared);

    // intentional post-render reactive set; see the contentContainer
    // property docs before changing (expected change-in-update warning)
    if (this.contentContainer == null) {
      this.contentContainer =
        this.shadowRoot.querySelector("#contentcontainer");
    }
    this._syncResponsiveStoreState();
    // update the global managed CSS styles so we can "theme" the content
    // witout leaning on ::slotted which doesn't work always
    this.renderGlobalContentStyles();
    // delay bc this shouldn't block page load in any way
    setTimeout(() => {
      setTimeout(() => {
        if (
          this._location &&
          this._location.hash &&
          this.HAXCMSThemeSettings.autoScroll
        ) {
          // security: hash is attacker-controlled and may not be a valid selector
          let target = null;
          try {
            target = this.querySelector(this._location.hash);
          } catch {
            // invalid selector (e.g. text fragments); retry as a plain id match
            const id = this._location.hash.replace(/^#/, "");
            target = this.querySelector(`[id="${globalThis.CSS.escape(id)}"]`);
          }
          if (target) {
            if (this.isSafari) {
              target.scrollIntoView();
            } else {
              target.scrollIntoView(this.HAXCMSThemeSettings.scrollSettings);
            }
          }
        }
      }, 0);
      if (typeof this.__refreshHeadingListeners === "function") {
        this.__refreshHeadingListeners();
      }
    }, 1500);
    // wait a couple of frames past firstUpdated so the browser has actually
    // painted this theme's first render before revealing it; this is what
    // distinguishes theme-ready from firstUpdated firing (which happens
    // before paint is guaranteed to have settled)
    let revealed = false;
    const revealTheme = (instant) => {
      if (revealed) {
        return;
      }
      revealed = true;
      if (instant) {
        // the rAF never fired, so this page is not being rendered (a
        // background tab, or a headless test session sharing a browser).
        // CSS transitions cannot run without frames, so revealing through
        // the fade here would strand this theme at partial opacity on
        // visible content. Reveal instantly instead; the rAF path below
        // wins on any page that actually renders and never hits this.
        this.style.setProperty("transition", "none");
      }
      this.themeReady = true;
    };
    globalThis.requestAnimationFrame(() => {
      globalThis.requestAnimationFrame(() => revealTheme(false));
    });
    // safety net for starved frames: fall back to a wall-clock timer so the
    // reveal always happens. 500ms keeps the reveal behind the first paint
    // on any realistic frame rate (two frames at 4fps) while bounding the
    // delay for pages that are not rendering at all.
    globalThis.setTimeout(() => revealTheme(true), 500);
  }
  connectedCallback() {
    super.connectedCallback();
    this.loadThemeSettings();
    // the page's content can arrive well after the page became the active one,
    // and page-break swaps its headings to set their level
    this.__contentObserver = new MutationObserver((records) => {
      const hasHeading = (node) =>
        node.nodeType === 1 &&
        (node.matches(HEADINGS) || node.querySelector(HEADINGS));
      if (records.some(({ addedNodes }) => [...addedNodes].some(hasHeading))) {
        this.__queueHeadingRefresh();
      }
    });
    this.__contentObserver.observe(this, { childList: true, subtree: true });
    if (!this.__themeSettingsChanged) {
      // the editor saved this theme's settings: show them without a reload
      this.__themeSettingsChanged = (e) => {
        const detail = e && e.detail ? e.detail : {};
        if (
          detail.theme === this.tagName.toLowerCase() &&
          detail.values &&
          typeof detail.values === "object"
        ) {
          this.themeSettings = { ...detail.values };
        }
      };
    }
    globalThis.addEventListener(
      THEME_SETTINGS_CHANGED,
      this.__themeSettingsChanged,
    );
    if (!this.__firstTabHandler) {
      this.__firstTabHandler = this.__firstTabToSkipLink.bind(this);
    }
    globalThis.addEventListener("keydown", this.__firstTabHandler, true);
    // WCAG 2.4.11: keyboard focus never ends up entirely under the theme's
    // own fixed / sticky header, footer or tray
    if (!this.__stopFocusNotObscured) {
      this.__stopFocusNotObscured = watchFocusNotObscured();
    }
    // the page-wide stylesheet reads the active design system (its icons,
    // for one) when it renders, and a theme swap can render it before the
    // previous theme's system is switched off: draw it again once the
    // system settles so nothing from that theme stays behind
    if (!this.__designSystemRestyle) {
      this.__designSystemRestyle = () => {
        if (this.hasUpdated && this.isConnected && store.themeStyleElement) {
          this.renderGlobalContentStyles();
        }
      };
    }
    globalThis.addEventListener(
      "design-system-active-changed",
      this.__designSystemRestyle,
    );
    // theme rules keyed to this element's state (":host([menu-open]) ...")
    // follow the content into the editor through copies of its attributes
    if (!this.__themeAttributeObserver) {
      this.__themeAttributeObserver = new MutationObserver(() => {
        syncThemeAttributes(this, this._contentEditor());
      });
    }
    this.__themeAttributeObserver.observe(this, { attributes: true });
    // --haxcms-theme-offset-top: how far down the page the theme starts
    // (the editor's top bar keeps 64px for itself when someone is logged
    // in). A theme that fills the screen sizes itself with
    // min-height: calc(100dvh - var(--haxcms-theme-offset-top, 0px))
    // so it does not leave a strip of scroll below its design.
    if (globalThis.ResizeObserver && globalThis.document.body) {
      this.__offsetObserver = new globalThis.ResizeObserver(() => {
        this._syncThemeOffsetTop();
      });
      this.__offsetObserver.observe(globalThis.document.body);
    }
  }
  /**
   * Publish the theme's distance from the top of the document as
   * --haxcms-theme-offset-top on the theme element
   */
  _syncThemeOffsetTop() {
    if (!this.isConnected) {
      return;
    }
    const top = Math.max(
      0,
      Math.round(this.getBoundingClientRect().top + globalThis.scrollY),
    );
    if (this.__themeOffsetTop !== top) {
      this.__themeOffsetTop = top;
      this.style.setProperty("--haxcms-theme-offset-top", `${top}px`);
    }
  }
  /**
   * A theme that declares a settings form (its registry entry's settings,
   * or site.json metadata.theme.settings) says so here, so themes without
   * one never ask for settings they cannot have.
   */
  static get hasThemeSettings() {
    return false;
  }
  /**
   * Load this site's values for the theme's settings form into
   * themeSettings. A theme with no saved settings keeps {}.
   */
  async loadThemeSettings() {
    if (!this.constructor.hasThemeSettings) {
      return;
    }
    const values = await fetchThemeSettings(this.tagName.toLowerCase());
    if (this.isConnected) {
      this.themeSettings = values;
    }
  }
  disconnectedCallback() {
    if (this.__themeSettingsChanged) {
      globalThis.removeEventListener(
        THEME_SETTINGS_CHANGED,
        this.__themeSettingsChanged,
      );
    }
    if (this.__themeAttributeObserver) {
      this.__themeAttributeObserver.disconnect();
    }
    if (this.__firstTabHandler) {
      globalThis.removeEventListener("keydown", this.__firstTabHandler, true);
    }
    if (this.__stopFocusNotObscured) {
      this.__stopFocusNotObscured();
      this.__stopFocusNotObscured = null;
    }
    this.__stopPageFocus();
    if (this.__designSystemRestyle) {
      globalThis.removeEventListener(
        "design-system-active-changed",
        this.__designSystemRestyle,
      );
    }
    if (this.__offsetObserver) {
      this.__offsetObserver.disconnect();
      this.__offsetObserver = null;
    }
    if (this.__contentObserver) {
      this.__contentObserver.disconnect();
      this.__contentObserver = null;
    }
    if (this.__cancelHeadingRefresh) {
      this.__cancelHeadingRefresh();
      this.__cancelHeadingRefresh = null;
    }
    this.__headingNodes = [];
    super.disconnectedCallback();
  }
  // LitElement life cycle
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // Derive hexColor from color in willUpdate so it batches into the
    // current update cycle. Setting hexColor in updated() (via
    // _colorChanged) scheduled a redundant second update (Lit
    // change-in-update warning).
    if (changedProperties.has("color") && this.color) {
      this.hexColor = this._getHexColor(this.color);
    }
  }
  // LitElement life cycle
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // headings that changed while the editor was open were left alone
    if (changedProperties.get("editMode") === true && !this.editMode) {
      this.__queueHeadingRefresh();
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "_location") {
        // skip the transition on the very first location assignment (initial
        // page load); there's no meaningful prior visual state to animate
        // from and the browser is still settling, which is what causes the
        // benign but noisy `AbortError: Transition was skipped` rejection.
        const hadPriorLocation = typeof oldValue !== typeof undefined;
        const reduceMotion =
          globalThis.matchMedia &&
          globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
        // the router also reports the address again when only its query or
        // its routes changed (a dialog, a save, a block selected while
        // editing). The page on screen is the same then, and a transition
        // takes every click until it ends (haxtheweb/issues#3559 S6)
        const samePage =
          hadPriorLocation &&
          oldValue &&
          this._location &&
          oldValue.pathname === this._location.pathname;
        // WCAG 2.4.3: focus goes to the new page with the person. Not on the
        // first load, where the store's location starts out empty, and a
        // #hash link has its own place to go
        if (oldValue?.pathname && !samePage && !globalThis.location.hash) {
          this.__stopPageFocus();
          this.__pageFocus = focusNewPage(
            this,
            () => store.activeTitle,
            () => this.__skipLinkTarget(""),
            () => !!store.cmsSiteEditor?.instance?.isOpeningEditor,
          );
        }
        if (
          !samePage &&
          this.HAXCMSThemeSettings.locationStartViewTransition &&
          globalThis.document &&
          globalThis.document.startViewTransition &&
          hadPriorLocation &&
          !reduceMotion
        ) {
          const transition = globalThis.document.startViewTransition(() => {
            this._locationChanged(this[propName], oldValue);
          });
          // a superseded/skipped transition rejects `ready`; this is expected
          // per spec so swallow it instead of letting it surface as an
          // unhandled promise rejection in the console.
          transition.ready.catch(() => {});
        } else {
          this._locationChanged(this[propName], oldValue);
        }
        setTimeout(() => {
          if (
            this._location &&
            this._location.hash &&
            this.HAXCMSThemeSettings.autoScroll
          ) {
            // security: hash is attacker-controlled and may not be a valid selector
            let target = null;
            try {
              target = this.querySelector(this._location.hash);
            } catch {
              // invalid selector (e.g. text fragments); retry as a plain id match
              const id = this._location.hash.replace(/^#/, "");
              target = this.querySelector(
                `[id="${globalThis.CSS.escape(id)}"]`,
              );
            }
            if (target) {
              if (this.isSafari) {
                target.scrollIntoView();
              } else {
                target.scrollIntoView(this.HAXCMSThemeSettings.scrollSettings);
              }
            }
          }
        }, 0);
      }
      if (propName == "responsiveSize") {
        this._syncResponsiveStoreState();
      }
      if (propName == "themeReady" && this.themeReady) {
        // this replaces the old `haxcms-theme-ready` global event, which used
        // to fire from haxcms-site-builder at module-import/registration time
        // (before this theme instance had painted anything). This event fires
        // once, at the exact moment `theme-ready` is set on this instance
        // (post first-paint), and bubbles/composes up through the DOM so any
        // ecosystem code can listen for it at `globalThis`/`window` level
        // without haxcms-site-builder needing to relay it.
        this.dispatchEvent(
          new CustomEvent("theme-ready-changed", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this,
          }),
        );
      }
      if (propName == "contentContainer") {
        // fire an to match notify
        this.dispatchEvent(
          new CustomEvent("content-container-changed", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this[propName],
          }),
        );
        // re-wire the editor to the new container (or disconnect when it
        // becomes null). This is what tracks hax-body relocation / theme
        // template changes mid-lifecycle (e.g. simple-blog post navigation).
        this._contentContainerChanged(this[propName], oldValue);
      }
      if (propName == "isLoggedIn") {
        // fire an to match notify
        this.dispatchEvent(
          new CustomEvent("is-logged-in-changed", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this[propName],
          }),
        );
      }
      if (propName == "editMode") {
        // fire an to match notify
        this.dispatchEvent(
          new CustomEvent("edit-mode-changed", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this[propName],
          }),
        );
        this._editModeChanged(this[propName], oldValue);
      }
    });
  }
}

export {
  HAXCMSLitElementTheme,
  css,
  unsafeCSS,
  html,
  svg,
  mathml,
  store,
  autorun,
  toJS,
};
