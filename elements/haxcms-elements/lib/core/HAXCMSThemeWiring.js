/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS, untracked } from "mobx";
import { gateIframes } from "@haxtheweb/hax-consent-gate/lib/hax-consent-embeds.js";
import { varExists, varGet } from "@haxtheweb/utils/lib/object-path.js";
import {
  localStorageGet,
  localStorageSet,
} from "@haxtheweb/utils/lib/storage.js";
import {
  neutralizeStrayScripts,
  sanitizeNodeTree,
} from "@haxtheweb/utils/lib/sanitize.js";
import "@haxtheweb/simple-colors-shared-styles/simple-colors-shared-styles.js";
import "@haxtheweb/anchor-behaviors/anchor-behaviors.js";
import { applyFromStore } from "./utils/storeApply.js";
import { pageOrSpecimen } from "./utils/HAXCMSSpecimen.js";
// Learner progress (the learner profile, xAPI statements and the vocabulary
// they bring, ~28 KB gzipped) is course and education work: a theme opts in
// with HAXCMSLearnerProgressMixin (core/utils/HAXCMSLearnerProgressMixin.js)
// and every other site never downloads it. startLearnerProgress() is the
// one way in: it imports the module the first time it is called and starts
// it once.
let learnerProgress = null;
export function startLearnerProgress() {
  if (!learnerProgress) {
    learnerProgress = import("./haxcms-learner-progress.js")
      .then((m) => {
        m.LearnerProgress.start();
        return m.LearnerProgress;
      })
      .catch((e) => {
        console.warn(e);
        learnerProgress = null;
        return null;
      });
  }
  return learnerProgress;
}

/**
 * The simple-colors accent name a site's manifest picks, or null when it
 * names none ("--simple-colors-default-theme-light-blue-7" -> "light-blue").
 */
export function accentColorFromManifest(manifest) {
  if (
    !manifest ||
    !varExists(manifest, "metadata.theme.variables.cssVariable")
  ) {
    return null;
  }
  const ary = String(manifest.metadata.theme.variables.cssVariable)
    .replace("--simple-colors-default-theme-", "")
    .split("-");
  ary.pop();
  return ary.join("-");
}

/**
 * `HAXCMSTheme` mixin class to automatically apply HAXcms theme state
 * Typically an element will be extended from this and while not all,
 * many will want to customize the `contentContainer` property in order
 * to ensure the editable layer is correctly applied visually.
 *
 * This will then need a rendering helper library to make work
 */
const HAXCMSTheme = function (SuperClass) {
  return class extends SuperClass {
    // leverage the wiring class element; this helps us clean things up smoothly later
    // while still keeping it abstract enough for direct usage in elements
    // as well as those wanting a custom integration methodology
    constructor() {
      super();
      this.windowControllers = new AbortController();
      // a bucket for settings that can be for reusable
      // functionality across themes yet they might want
      // to opt in / out
      this.HAXCMSThemeSettings = {
        // should we scroll to the top when a new page
        // is selected
        autoScroll: false,
        scrollTarget: globalThis,
        scrollSettings: {
          behavior: "instant",
          block: "start",
          inline: "nearest",
        },
        locationStartViewTransition: true,
      };
      this.__disposer = this.__disposer ? this.__disposer : [];
      this.HAXCMSThemeWiring = new HAXCMSThemeWiring(this);
    }
    /**
     * This is a render function example. All new HAXcms capable themes need
     * to define a contentcontainer and a slot id wrapper. this allows HAXcms
     * to correctly target the area that will display the HAXeditor when in
     * edit-mode and correctly hide the editor when in normal content presentation.
     *  return html`
     *  <style>
     *   :host {
     *     display: block;
     *     background-color: var(--haxcms-color, white);
     *   }
     *   :host([edit-mode]) #slot {
     *     display: none;
     *   }
     *  </style>
     *  <div id="contentcontainer">
     *    <div id="slot"><slot></slot></div>
     *  </div>`;
     *  }
     *
     * Edit mode shows the page content the way view mode does: the editor
     * carries over the theme's HAXCMSGlobalStyleSheetContent() (with
     * "theme-tag > p" style selectors), its ::slotted() rules and its #slot
     * rules (see utils/HAXCMSEditModeContentStyles.js). Rules that depend on
     * the theme's own attributes (":host([menu-open]) ::slotted(p)") can't
     * follow the content into the editor; put content styling that must hold
     * in both modes in one of the three places above.
     * Check with: node scripts/edit-mode-parity-check.mjs --themes <tag>
     */
    _colorChanged(newValue) {
      if (newValue) {
        this.hexColor = this._getHexColor(newValue);
      }
    }
    /**
     * Convert color name to HEX
     */
    _getHexColor(color) {
      // legacy support for materializeCSS names
      let name = color.replace("-text", "");
      let colors = globalThis.SimpleColorsSharedStyles.colors;
      if (colors[name]) {
        return colors[name][6];
      }
      return "#000000";
    }
    /**
     * Reflect store.editMode onto this theme. Leaving edit mode is immediate.
     * Entering waits until the site editor has rendered the editable copy,
     * so the viewer content (hidden by :host([edit-mode]) #slot) stays on
     * screen until the editor can take its place in the same frame, instead
     * of the page going blank while content imports (haxtheweb/issues#3263).
     */
    _syncEditMode(value) {
      const editor =
        store.cmsSiteEditor && store.cmsSiteEditor.instance
          ? store.cmsSiteEditor.instance
          : null;
      if (!value) {
        this.__editModeEntry = null;
        this.editMode = value;
        return;
      }
      if (this.editMode || this.__editModeEntry) {
        // already editing, or already waiting for the editor
        return;
      }
      if (
        !editor ||
        !editor.isConnected ||
        typeof editor.whenEditModeReady !== "function"
      ) {
        this.editMode = value;
        return;
      }
      const entry = {};
      this.__editModeEntry = entry;
      editor.whenEditModeReady().then(async () => {
        // left edit mode (or started over) while we waited
        if (this.__editModeEntry !== entry || !store.editMode) {
          return;
        }
        this.__editModeEntry = null;
        // swapping viewer content for the editor must not move the page
        const y = globalThis.scrollY;
        this.editMode = true;
        if (this.updateComplete) {
          await this.updateComplete;
        }
        if (globalThis.scrollY !== y) {
          globalThis.scrollTo({ top: y, behavior: "instant" });
        }
      });
    }
    /**
     * notice edit changed, make sure we fake a resize because of that container flyout
     */
    _editModeChanged(newValue, oldValue) {
      if (typeof oldValue !== typeof undefined) {
        // ensure global is kept in sync
        store.editMode = newValue;
        this.__styleReapply();
      }
    }
    /**
     * private: Notice content container has changed
     */
    _contentContainerChanged(newValue, oldValue) {
      // test that this hasn't been connected previously
      if (
        newValue &&
        (typeof oldValue === typeof undefined || oldValue == null)
      ) {
        this.HAXCMSThemeWiring.connect(this, newValue);
      }
      // previously connected, needs to change to new connection
      // this is an edge case at best...
      else if (newValue && oldValue) {
        this.HAXCMSThemeWiring.disconnect(this);
        this.HAXCMSThemeWiring.connect(this, newValue);
      }
      // no longer connected
      else if (oldValue && newValue == null) {
        this.HAXCMSThemeWiring.disconnect(this);
      }
    }
    _locationChanged(newValue, _oldValue) {
      if (!newValue || typeof newValue.route === "undefined") return;
      const location = newValue;
      const name = location.route.name;
      if (name == "home") {
        // if we are on the homepage then load the configured home page or first item
        let homeItem = null;

        // Check if there's a configured homePageId in the manifest
        const manifest = store.manifest;
        if (
          manifest &&
          manifest.metadata &&
          manifest.metadata.site &&
          manifest.metadata.site.homePageId &&
          manifest.metadata.site.homePageId !== ""
        ) {
          // Find the page with the configured home page ID
          homeItem = store.routerManifest.items.find(
            (item) => item.id === manifest.metadata.site.homePageId,
          );

          // Verify the home page exists and is valid
          if (
            homeItem &&
            homeItem.slug &&
            !homeItem._internalRoute &&
            !homeItem.slug.startsWith("x/")
          ) {
            // Verify page is published (visitors and preview don't see it)
            if (
              homeItem.metadata &&
              homeItem.metadata.published === false &&
              !store.showUnpublished
            ) {
              console.warn(
                "Configured home page is not published, falling back to first page",
              );
              homeItem = null;
            }
          } else {
            console.warn(
              "Configured home page ID does not exist in manifest, falling back to first page",
            );
            homeItem = null;
          }
        }

        // Fall back to first item if no home page configured or found
        if (!homeItem) {
          homeItem = store.routerManifest.items.find(
            (i) => typeof i.id !== "undefined",
          );
        }

        if (homeItem) {
          store.activeId = homeItem.id;
        }
      }
    }
    /**
     * Connect state and theme wiring
     */
    connectedCallback() {
      super.connectedCallback();
      // re-establish the wiring instance's watchdog autorun in case this
      // is a reconnect after a disconnect disposed it; fresh themes already
      // established it from the wiring constructor and the guard prevents
      // a double-push
      if (this.HAXCMSThemeWiring && this.HAXCMSThemeWiring.establishDisposers) {
        this.HAXCMSThemeWiring.establishDisposers();
      }
      // edge case, we just swapped theme faster then content loaded... lol
      setTimeout(() => {
        // the site builder is inserting this page itself once the theme is
        // ready; only fill in when nothing is on its way
        if (this.childNodes.length === 0 && !this.__haxcmsContentPending) {
          // security (JS-XSS): parsed in an inert document, as the site
          // builder does, so nothing loads or runs before the passes below
          // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- inert document; neutralizeStrayScripts, sanitizeNodeTree and gateIframes run before the insert
          let frag = globalThis.document.implementation
            .createHTMLDocument("")
            .createRange()
            .createContextualFragment(
              pageOrSpecimen(store.activeItemContent, store),
            );
          // see haxcms-site-builder: scripts in this fragment would run
          neutralizeStrayScripts(frag);
          // security: same sanitizing pass as the site builder's own insert
          sanitizeNodeTree(frag);
          // privacy: same consent pass as the site builder's own insert
          gateIframes(frag);
          this.appendChild(frag);
        }
        this.__styleReapply();
      }, 50);
      // keep activeItemContent in sync globally
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.activeItemContent);
          applyFromStore(_reaction, () => {
            this.activeItemContent = _mobx_val_0;
          });
        }),
      );
      // keep editMode in sync globally
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.editMode);
          Promise.resolve().then(() => {
            this._syncEditMode(_mobx_val_0);
          });
        }),
      );
      // keep trayStatus in sync globally; pushed on every connect because
      // the constructor-time autorun pushed by HAXCMSLitElementTheme is
      // disposed on the first disconnect and never re-established
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.trayStatus);
          applyFromStore(_reaction, () => {
            this.trayStatus = _mobx_val_0;
          });
        }),
      );
      // a region open in place (#3408): the theme makes room for the tray
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.regionEditing);
          applyFromStore(_reaction, () => {
            this.regionEditing = _mobx_val_0 || null;
          });
        }),
      );
      // logged in so we can visualize things differently as needed. While
      // previewing, themes draw as they do for a visitor: is-logged-in is
      // only what is shown, the store's isLoggedIn still drives data
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.isLoggedIn);
          const _mobx_val_1 = toJS(store.previewMode);
          applyFromStore(_reaction, () => {
            this.isLoggedIn = _mobx_val_0 && !_mobx_val_1;
            // the room the theme leaves for the editor's fixed top bar, for
            // what sits above the theme or is pinned to the top of the
            // window (haxtheweb/issues#3559 S76, S107)
            const page = globalThis.document.documentElement;
            if (this.isLoggedIn) {
              page.style.setProperty("--haxcms-editor-bar-height", "64px");
            } else {
              page.style.removeProperty("--haxcms-editor-bar-height");
            }
          });
        }),
      );
      // store disposer so we can clean up later
      this.__disposer.push(
        autorun((_reaction) => {
          // read what is used here, not a copy of the manifest: every page
          // of a large site is in it (haxtheweb/issues#3550)
          const manifest = store.manifest;
          const hasTitle = !!manifest && varExists(manifest, "title");
          // the document title has the active page's title in it, so a
          // renamed page updates it
          if (hasTitle && manifest.items) {
            manifest.items.forEach((item) => item && item.title);
          }
          const hasColor =
            !!manifest &&
            varExists(manifest, "metadata.theme.variables.cssVariable");
          const accent = accentColorFromManifest(manifest);
          const cssVariable = hasColor
            ? varGet(manifest, "metadata.theme.variables.cssVariable", null)
            : null;
          const hexCode = hasColor
            ? varGet(manifest, "metadata.theme.variables.hexCode", "#ff0074")
            : null;
          Promise.resolve().then(() => {
            if (hasTitle) {
              globalThis.document.title = store.documentTitle;
            }
            if (hasColor) {
              // json outline schema changed, allow other things to react
              // simple colors "accent color" property
              this.accentColor = accent;
              // fallback if color wasn't set via css var; set this directly
              // instead of messing w/ accentColor
              globalThis.document.body.style.setProperty(
                "--haxcms-color",
                cssVariable == null ? hexCode : `var(${cssVariable})`,
              );
            }
          });
        }),
      );
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(store.location);
          applyFromStore(_reaction, () => {
            this._location = _mobx_val_0;
          });
        }),
      );
    }
    /**
     * haxtheweb/issues#3431 (step 5): read the site store once, synchronously,
     * before the first render.
     *
     * The values a theme draws from (page content, tray, signed-in state,
     * location, accent color, whether the page is empty) are kept in sync by
     * autoruns made in connectedCallback and the constructor. A server render
     * (Lit SSR) calls the constructor and willUpdate but, by default, not
     * connectedCallback, so without this read a theme rendered on the server
     * had none of the site's data. In the browser connectedCallback has
     * already applied the same values, so this read changes nothing there.
     *
     * Only properties are set here: anything that touches the document, the
     * editor or scrolling stays with the autoruns.
     */
    willUpdate(changedProperties) {
      if (super.willUpdate) {
        super.willUpdate(changedProperties);
      }
      if (!this.hasUpdated && !this.__storeSnapshotRead) {
        this.__storeSnapshotRead = true;
        this._readStoreSnapshot();
      }
    }
    _readStoreSnapshot() {
      untracked(() => {
        const content = toJS(store.activeItemContent);
        this.activeItemContent = content;
        this.emptyContent = !content || String(content).trim() === "";
        this.trayStatus = toJS(store.trayStatus);
        this.isLoggedIn = toJS(store.isLoggedIn) && !toJS(store.previewMode);
        const location = toJS(store.location);
        if (location) {
          this._location = location;
        }
        const accent = accentColorFromManifest(store.manifest);
        if (accent && !this.accentColor) {
          this.accentColor = accent;
        }
      });
    }
    __styleReapply() {
      // trick browser into thinking we just reized
      globalThis.dispatchEvent(new Event("resize"));
    }
    disposeDisposers() {
      if (!this.__disposer) {
        return;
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
    }
    /**
     * Disconnect the wiring for the theme and clean up state
     */
    disconnectedCallback() {
      // remove our content container var which will disconnect the wiring
      delete this.contentContainer;
      // clean up state
      this.disposeDisposers();
      // clean up the wiring instance's own watchdog autorun so a removed
      // theme stops reacting to the store entirely
      if (this.HAXCMSThemeWiring && this.HAXCMSThemeWiring.disposeDisposers) {
        this.HAXCMSThemeWiring.disposeDisposers();
      }
      super.disconnectedCallback();
    }
    /**
     * Correctly reset state and dispatch event to notify of active item change
     */
    resetActive() {
      globalThis.history.pushState(null, null, store.location.baseUrl);
      globalThis.dispatchEvent(new PopStateEvent("popstate"));
      this.dispatchEvent(
        new CustomEvent("haxcms-active-item-changed", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
  };
};
/**
 * `HAXCMSThemeWiring` streamline hooking themes up to HAXCMS
 * Directly invoking this class is not advised unless
 * the mixin class `HAXCMSTheme` integration needs modified beyond the norm
 */
class HAXCMSThemeWiring {
  constructor(element, load = true) {
    globalThis.SimpleColorsSharedStyles.requestAvailability();
    if (load) {
      // @todo may want to set this to sessionStorage instead...
      if (localStorageGet("HAXCMSSystemData", null) == null) {
        localStorageSet("HAXCMSSystemData", {});
      }
    }
    this.__disposer = this.__disposer ? this.__disposer : [];
    this.__watchdogEstablished = false;
    this.establishDisposers();
  }
  /**
   * Establish the watchdog autorun that re-invokes connect once a backend,
   * a login state, and a theme content container all materialize. Guarded
   * so repeated calls (a theme reconnecting after a disconnect) never
   * double-push the autorun.
   */
  establishDisposers() {
    if (this.__watchdogEstablished) {
      return;
    }
    this.__watchdogEstablished = true;
    this.__disposer.push(
      autorun((_reaction) => {
        // we have a backend and we have a jwt, but didnt at onee point...
        if (
          store.jwt &&
          store.themeElement &&
          store.cmsSiteEditorBackend.tag &&
          store.themeElement.contentContainer &&
          store.isLoggedIn
        ) {
          // this forces the connect callback to run which would have happened on intial spin up
          // it also ensures some slow loading environments will still get the editor
          this.connect(store.themeElement, store.themeElement.contentContainer);
        }
      }),
    );
  }
  /**
   * Dispose every autorun established by this wiring instance. Mirrors the
   * theme mixin's disposeDisposers so a removed theme's wiring watchdog
   * stops reacting to the store instead of living on as a zombie autorun.
   */
  disposeDisposers() {
    if (!this.__disposer) {
      return;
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
    this.__watchdogEstablished = false;
  }
  /**
   * connect the theme and see if we have an authoring experience to inject correctly
   */
  connect(element, injector) {
    if (this.windowControllers) {
      this.windowControllers.abort();
    }
    this.windowControllers = new AbortController();
    globalThis.addEventListener(
      "haxcms-active-item-changed",
      this._activeItemUpdate.bind(element),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "haxcms-edit-mode-changed",
      this._globalEditChanged.bind(element),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "haxcms-trigger-update",
      this._triggerUpdate.bind(element),
      { signal: this.windowControllers.signal },
    );

    // inject the tools to allow for an authoring experience
    // ensuring they are loaded into the correct theme
    if (this.cmsSiteEditorInstance) {
      globalThis.document.body.appendChild(this.cmsSiteEditorInstance);
    }
    // if we don't have a backend, don't assume we have an editing experience
    // or we'll keep injecting one regardless and then we're a lightdom read
    // away from our autoloader hydrating it. also ensure we have a backend
    // and a JWT from said backend before we proceed in injecting the editor
    // this doesn't validate the jwt but the calls will do that for us
    // this is ONLY the act of displaying the editor bar in the first place
    if (store.jwt && store.cmsSiteEditorBackend.tag && store.isLoggedIn) {
      this.cmsSiteEditorInstance = store.cmsSiteEditorAvailability();
      store.cmsSiteEditor.instance.appElement = element;
      store.cmsSiteEditor.instance.appendTarget = injector;
      store.cmsSiteEditor.instance.appendTarget.appendChild(
        store.cmsSiteEditor.instance,
      );
    }
  }
  /**
   * detatch element events from whats passed in
   */
  disconnect(_element) {
    this.windowControllers.abort();
    // need to unplug this so that the new theme can pick it up.
    if (this.cmsSiteEditorInstance) {
      globalThis.document.body.appendChild(this.cmsSiteEditorInstance);
    }
  }
  /**
   * Global edit state changed
   */
  _globalEditChanged(e) {
    // bound to the theme element; route through its edit-mode gate
    if (typeof this._syncEditMode === "function") {
      this._syncEditMode(e.detail);
    } else {
      this.editMode = e.detail;
    }
  }
  /**
   * HAXcms: Active item has been updated
   */
  _activeItemUpdate(e) {
    let newValue = e.detail;
    if (newValue && typeof newValue.id !== typeof undefined) {
      // dispatch to the store
      store.activeId = newValue.id;
      // Note: json-outline-schema-active-item-changed is automatically dispatched
      // by the store's autorun when activeId changes, so we don't dispatch it here
      // to avoid duplicate events
    }
    // same "Site | Page" title the store and the server use
    globalThis.document.title = store.documentTitle;
  }
  /**
   * Generic event to ensure that the active item change is noticed
   */
  _triggerUpdate(_e) {
    this.dispatchEvent(
      new CustomEvent("haxcms-active-item-changed", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {},
      }),
    );
  }
}
export { HAXCMSTheme, HAXCMSThemeWiring };
