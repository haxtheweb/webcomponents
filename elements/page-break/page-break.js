/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, LitElement } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import { IntersectionObserverMixin } from "@haxtheweb/intersection-element/lib/IntersectionObserverMixin.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { pageBreakManager } from "./lib/page-break-manager.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { mediaBannerFrames } from "@haxtheweb/haxcms-elements/lib/core/utils/media-banner-framing.js";

// the editing band (styles + template) only matters while HAX is editing, so
// it lives in its own module that is imported the first time any page-break
// enters edit mode; visitors never download it
let pageBreakBand = null;
// when edit mode last turned on: the page details reveal only plays for a
// band drawn right after entering edit mode, not for one HAX redraws later
let editModeEnteredAt = 0;
autorun(() => {
  if (toJS(store.editMode)) {
    editModeEnteredAt = Date.now();
  }
});
let pageBreakBandPromise = null;
const loadPageBreakBand = () => {
  if (!pageBreakBandPromise) {
    pageBreakBandPromise = import("./lib/page-break-band.js")
      .then((mod) => {
        pageBreakBand = mod;
        return mod;
      })
      .catch((e) => {
        // allow a later edit to retry if the module failed to load
        pageBreakBandPromise = null;
        console.warn("page-break: editing band failed to load", e);
        return null;
      });
  }
  return pageBreakBandPromise;
};

/**
 * `page-break`
 * `a visual break but also helps manage hierarchy`
 *
 * @demo demo/index.html
 * @element page-break
 */
export class PageBreak extends IntersectionObserverMixin(
  I18NMixin(SchemaBehaviors(LitElement)),
) {
  static get tag() {
    return "page-break";
  }
  /**
   * Sends no xAPI statements on purpose (see
   * scripts/generate-xapi-vocabulary.mjs)
   */
  static get xapiVocabulary() {
    return {
      tag: "page-break",
      tracks: false,
      reason: "marks where a page starts; there is nothing to do with it",
    };
  }
  constructor() {
    super();
    this.relatedItems = null;
    this.icon = null;
    this.accentColor = null;
    this.entityType = "page";
    this.status = "";
    this.author = null;
    this.linkUrl = null;
    this.linkTarget = "_self";
    this.t = {
      newPage: "New page",
      pageBreak: "Page break",
      selectToEditPageDetails: "Select to edit Page details",
      noParent: "No parent",
      toggleLock: "Toggle lock",
      togglePublished: "Toggle published",
      linkMessage: "Users will be redirected to:",
      linkOpensInNewWindow: "Opens in new window",
      linkOpensInSameWindow: "Opens in same window",
      pageActions: "Page Actions",
      editPage: "Edit page",
      modifyPageTitle: "Modify page title",
      modifyPageIcon: "Modify page icon",
      editMedia: "Edit Media",
      editTags: "Edit tags",
      viewRevisions: "View revisions",
      // haxtheweb/issues#3542 D14: sentence case, and the name the rest of
      // the editor uses for revisions
      editMediaLabel: "Edit media",
      pageHistory: "Page history",
      savePageAsTemplate: "Save page as template",
      pageReport: "Page report",
      lock: "Lock",
      unlock: "Unlock",
      publish: "Publish",
      unpublish: "Unpublish",
      delete: "Delete",
      editTitle: "Edit title",
      editIcon: "Edit Icon",
      agent: "Agent",
      pageLockedUnlockToEdit: "This page is locked. Unlock it first to edit.",
      pageLockedUnlockToChangePublishStatus:
        "This page is locked. Unlock it first to change publish status.",
      pageLockedUnlockToDelete:
        "This page is locked. Unlock it first to delete.",
      pageSettings: "Page details",
      clickToEdit: "click to edit",
      pageDetailsIntroTitle: "Page details are showing",
      pageDetailsIntroBody:
        "While you edit, this bar sits between the title and the content. It is the page's details, not part of the page: visitors never see it.",
      pageDetailsFields: "What you can change here",
      fieldTitle: "Title",
      fieldStatus: "Status",
      fieldLock: "Lock",
      fieldTags: "Tags",
      fieldAddress: "Address",
      editPageDetails: "Edit page details",
      gotIt: "Got it",
      pageDetailsAnnounce:
        "Edit mode. Page details are now shown between the title and the content. Select them to change the title, status, lock, tags and address.",
      published: "Published",
      draft: "Draft",
      locked: "Locked",
      unlocked: "Unlocked",
      noTags: "No tags",
      oneTag: "1 tag",
      tagCount: "{count} tags",
      enterKey: "Enter",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/page-break.es.json", import.meta.url).href + "/../",
    });
    this.description = null;
    this.hideInMenu = false;
    this.hideTitle = false;
    this.noderefs = [];
    this.developerTheme = null;
    this.tags = null;
    // not kept in sync: title is authored content that gets saved
    this.title = this.t.newPage;
    this.pageType = null;
    this.slug = "";
    this.published = false;
    this.image = null;
    this.imageFraming = null;
    this.target = null;
    this.locked = false;
    this.overridePathauto = false;
    this.order = null;
    this.depth = 0;
    this.itemId = null;
    this._haxState = false;
    // mirrors data-hax-active (HAX selection) for assistive tech; visuals
    // key off the data-hax-active attribute directly
    this._haxActive = false;
    // page details reveal (edit mode only, see lib/page-break-band.js)
    this._pdPhase = "";
    this._pdIntroOpen = false;
    this._pdAnnounce = "";
    // If allowed, don't hide
    this.hidden = !store.platformAllows("pageBreak");
    this.IORemoveOnVisible = false;
    this.IODelay = 250;
    this.remoteHeadingobserver = new MutationObserver(() => {
      // lock ensures that title update, then updating hte innerText
      // doesn't generate another mutation record
      if (this.title != this.target.innerText) {
        this.__moUpdate = true;
        this.title = this.target.innerText;
      }
    });
    this.iconType = "editor:format-page-break";
    // default break type for the vast majority of situations
    this.breakType = "node";
    this.isLoggedIn = false;
    this._editingUILoaded = false;
    // editing band module loaded and its styles adopted into this shadow root
    this._bandLoaded = false;
    this._bandStylesAdopted = false;
    this.__disposer = [];
    // Set up HAXcms store observer for login status. Preview draws the page
    // as a visitor sees it, so the page actions pencil goes away with it.
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.isLoggedIn);
        const _mobx_val_1 = toJS(store.previewMode);
        Promise.resolve().then(() => {
          this.isLoggedIn = _mobx_val_0 && !_mobx_val_1;
        });
      }),
    );
    this._outlineActionsHere = false;
  }
  _openPageReport(e) {
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();
    if (!store.platformAllows("insights")) {
      return;
    }
    const nodeId =
      typeof this.itemId === "string" && this.itemId.trim() !== ""
        ? this.itemId.trim()
        : store.activeItem && store.activeItem.id
          ? `${store.activeItem.id}`
          : "";
    const editorUI =
      store &&
      store.cmsSiteEditor &&
      store.cmsSiteEditor.haxCmsSiteEditorUIElement
        ? store.cmsSiteEditor.haxCmsSiteEditorUIElement
        : null;
    if (!nodeId || !editorUI || !editorUI._reportsButtonTap) {
      return;
    }
    const merlin =
      globalThis.SuperDaemonManager &&
      globalThis.SuperDaemonManager.requestAvailability
        ? globalThis.SuperDaemonManager.requestAvailability()
        : null;
    const reportsAction =
      merlin && merlin.allItems && Array.isArray(merlin.allItems)
        ? merlin.allItems.find(
            (item) =>
              item &&
              item.path === "CMS/admin/reports" &&
              item.eventName === "super-daemon-element-method" &&
              item.value &&
              item.value.target &&
              item.value.method,
          )
        : null;
    if (reportsAction) {
      const reportsArgs =
        reportsAction.value &&
        reportsAction.value.args &&
        Array.isArray(reportsAction.value.args)
          ? [...reportsAction.value.args]
          : [];
      let existingRouteOptions = {};
      if (
        reportsArgs[2] &&
        typeof reportsArgs[2] === "object" &&
        !Array.isArray(reportsArgs[2])
      ) {
        existingRouteOptions = { ...reportsArgs[2] };
      }
      reportsArgs[2] = {
        ...existingRouteOptions,
        reportScope: "page",
        reportNodeId: nodeId,
        invokedBy: e && e.target ? e.target : null,
      };
      globalThis.dispatchEvent(
        new CustomEvent(reportsAction.eventName, {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            ...reportsAction.value,
            args: reportsArgs,
          },
        }),
      );
      return;
    }
    editorUI._reportsButtonTap(null, false, {
      reportScope: "page",
      reportNodeId: nodeId,
      invokedBy: e && e.target ? e.target : null,
    });
  }

  static get properties() {
    let props = super.properties || {};
    return {
      ...props,
      iconType: { type: String },
      noderefs: {
        type: Array,
        attribute: false,
      },
      relatedItems: {
        type: String,
        attribute: "related-items",
      },
      icon: { type: String },
      accentColor: { type: String, attribute: "accent-color" },
      entityType: { type: String, attribute: "entity-type" },
      description: { type: String },
      order: { type: Number },
      hideInMenu: { type: Boolean, reflect: true, attribute: "hide-in-menu" },
      hideTitle: { type: Boolean, reflect: true, attribute: "hide-title" },
      tags: { type: String, reflect: true },
      developerTheme: { type: String, attribute: "developer-theme" },
      title: { type: String, reflect: true },
      slug: { type: String, reflect: true },
      image: { type: String },
      /**
       * How the page's media is framed at each screen size where a theme
       * shows it as a banner (site-active-media-banner), custom sizes only:
       * JSON of { sm|md|lg|xl: { x, y, w, h } } (haxtheweb/issues#2976)
       */
      imageFraming: { type: String, attribute: "image-framing" },
      parent: { type: String, reflect: true },
      published: { type: Boolean, reflect: true },
      locked: { type: Boolean, reflect: true },
      overridePathauto: {
        type: Boolean,
        reflect: true,
        attribute: "override-pathauto",
      },
      depth: { type: Number, reflect: true },
      itemId: { type: String, attribute: "item-id", reflect: true },
      breakType: { type: String, attribute: "break-type" },
      status: { type: String },
      pageType: { type: String, attribute: "page-type" },
      author: { type: String },
      linkUrl: { type: String, attribute: "link-url" },
      linkTarget: { type: String, attribute: "link-target" },
      _haxState: { type: Boolean },
      _outlineActionsHere: { type: Boolean, state: true },
      _haxActive: { type: Boolean, state: true },
      _pdPhase: { type: String, state: true },
      _pdIntroOpen: { type: Boolean, state: true },
      _pdAnnounce: { type: String, state: true },
      hidden: { type: Boolean, reflect: true },
      isLoggedIn: { type: Boolean, reflect: true, attribute: "is-logged-in" },
    };
  }
  /**
   * The shapes the image-framing field frames the page's media for: the
   * theme banner's (site-active-media-banner) at each screen size. Not
   * framingFrames(): page-break can't draw the banner, so the framing dialog
   * previews a plain box of each shape.
   */
  framingShapes() {
    return mediaBannerFrames();
  }
  async _ensureEditingUI() {
    if (!this._editingUILoaded && store.platformAllows("pageBreak")) {
      const [, menuModule, utilsModule] = await Promise.all([
        import("@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js"),
        import("@haxtheweb/simple-fields/lib/simple-context-menu.js"),
        import("@haxtheweb/utils/utils.js"),
      ]);
      this.__contextMenuShortcut = menuModule.contextMenuShortcut;
      this.__shortcutManager = utilsModule.KeyboardShortcutManagerInstance;
      this._editingUILoaded = true;
      this.requestUpdate();
    }
  }
  /**
   * Load the editing band the first time this element is edited
   */
  async _ensureBand() {
    if (this._bandLoaded) {
      return;
    }
    const loading = loadPageBreakBand();
    this.__bandLoading = loading;
    const mod = await loading;
    if (this.__bandLoading === loading) {
      this.__bandLoading = null;
    }
    if (mod && !this._bandLoaded) {
      this._bandLoaded = true;
      this.requestUpdate();
    }
  }
  /**
   * updateComplete also covers a band that is still loading, so whoever
   * waits for this element to finish rendering (HAXcms swapping the viewer
   * for the editor, haxtheweb/issues#3263) gets it with its band instead of
   * the band popping in afterwards and pushing the page down
   */
  async getUpdateComplete() {
    let result = await super.getUpdateComplete();
    if (this.__bandLoading) {
      await this.__bandLoading;
      result = await super.getUpdateComplete();
    }
    return result;
  }
  /**
   * data-hax-ray is set by HAX on every element while editing; observing it
   * (without adding a property) lets the band load as soon as it appears
   */
  static get observedAttributes() {
    return [...(super.observedAttributes || []), "data-hax-ray"];
  }
  attributeChangedCallback(name, oldValue, value) {
    super.attributeChangedCallback(name, oldValue, value);
    if (name === "data-hax-ray" && value !== null) {
      this._ensureBand();
      // the band can already be drawn (edit state arrived first): start
      // the reveal now, in the same task, before the band is painted
      this._maybeRevealPageDetails();
    } else if (name === "data-hax-ray" && value === null) {
      this.__pdRevealed = false;
      if (pageBreakBand) {
        pageBreakBand.stopPageDetailsReveal(this);
      }
    }
  }
  /**
   * Outline Actions (move, indent, add child, delete) sit on the current
   * page's row in the site menu. When no menu row has them (the page is
   * deeper than the menu shows, hidden from it, or the theme has no menu),
   * the page offers them here beside Page Actions, so every page can be
   * managed. Waits a moment: a row goes away and comes back as the menu
   * redraws on navigation.
   */
  _watchOutlineActions() {
    if (this.__outlineActionsDisposer) {
      return;
    }
    this.__outlineActionsDisposer = autorun(() => {
      const inMenu = !!store.pageOperationsElement;
      clearTimeout(this.__outlineActionsTimer);
      this.__outlineActionsTimer = setTimeout(
        () => {
          this._outlineActionsHere = !store.pageOperationsElement;
          this._loadOutlineActions();
        },
        inMenu ? 0 : 500,
      );
    });
  }
  /**
   * Only someone signed in is shown the page actions, so only they download
   * them; a visitor never does.
   */
  _loadOutlineActions() {
    if (
      this.isLoggedIn &&
      this._outlineActionsHere &&
      !this.__pageOperationsLoaded
    ) {
      this.__pageOperationsLoaded = true;
      import("@haxtheweb/haxcms-elements/lib/core/micros/haxcms-page-operations.js");
    }
  }
  connectedCallback() {
    super.connectedCallback();
    this._watchOutlineActions();
    if (this.hasAttribute("data-hax-ray") || this._haxState) {
      this._ensureBand();
    }
    if (this.breakType === "node") {
      if (
        this.nextElementSibling &&
        this.nextElementSibling.tagName &&
        ["H1", "H2", "H3", "H4", "H5", "H6"].includes(
          this.nextElementSibling.tagName,
        )
      ) {
        this.title = this.nextElementSibling.innerText;
        this.target = this.nextElementSibling;
        this.setupTargetData(this.target);
      } else {
        // we are going to inject a title element possibly so pause
        // to make sure there wasn't some timing in rendering before
        // we accidentally inject an element
        setTimeout(() => {
          // the element may have been disconnected before this deferred
          // callback ran; bail out rather than touching a null parentNode
          if (!this.isConnected || !this.parentNode) {
            return;
          }
          if (this.target === null) {
            if (
              this.nextElementSibling &&
              this.nextElementSibling.tagName &&
              ["H1", "H2", "H3", "H4", "H5", "H6"].includes(
                this.nextElementSibling.tagName,
              )
            ) {
              this.title = this.nextElementSibling.innerText;
              this.target = this.nextElementSibling;
              this.setupTargetData(this.target);
            } else {
              let tagName = this.depth === 0 ? `h2` : `h${this.depth + 2}`;
              let newH = globalThis.document.createElement(tagName);
              newH.setAttribute("data-original-level", "H2");
              newH.innerText = this.title;
              this.parentNode.insertBefore(newH, this.nextElementSibling);
              // account for HAX which might mess w/ the tag on insert
              setTimeout(() => {
                if (!this.isConnected) {
                  return;
                }
                this.setupTargetData(this.nextElementSibling);
              }, 100);
            }
          }
        }, 0);
      }
    }
    globalThis.dispatchEvent(
      new CustomEvent("page-break-registration", {
        composed: true,
        bubbles: true,
        cancelable: true,
        detail: {
          value: this,
          action: "add",
        },
      }),
    );
    globalThis.dispatchEvent(
      new CustomEvent("page-break-change", {
        composed: true,
        bubbles: true,
        cancelable: true,
        detail: {
          value: this,
        },
      }),
    );
  }
  disconnectedCallback() {
    if (pageBreakBand) {
      pageBreakBand.stopPageDetailsReveal(this);
    }
    globalThis.dispatchEvent(
      new CustomEvent("page-break-registration", {
        detail: {
          value: this,
          action: "remove",
        },
      }),
    );
    globalThis.dispatchEvent(
      new CustomEvent("page-break-change", {
        composed: true,
        bubbles: true,
        cancelable: true,
        detail: {
          value: this,
        },
      }),
    );
    this.remoteHeadingobserver.disconnect();
    clearTimeout(this.__outlineActionsTimer);
    if (this.__outlineActionsDisposer) {
      this.__outlineActionsDisposer();
      this.__outlineActionsDisposer = null;
    }
    // Clean up store observers
    for (let i in this.__disposer) {
      if (typeof this.__disposer[i] === "function") {
        this.__disposer[i]();
      } else if (
        this.__disposer[i] &&
        typeof this.__disposer[i].dispose === "function"
      ) {
        this.__disposer[i].dispose();
      }
    }
    super.disconnectedCallback();
  }
  // setup the target data
  setupTargetData(newTarget) {
    if (this.target) {
      this.remoteHeadingobserver.disconnect();
    }
    this.target = newTarget;
    // Validate that target is a valid DOM Node before observing
    if (!this.target || !(this.target instanceof Node)) {
      console.warn(
        "page-break: setupTargetData called with invalid target",
        this.target,
      );
      return;
    }
    // add a backdoor for hax to have a hook into this
    this._haxSibling = this;
    // @todo need to add some kind of "if this gets deleted let me know"
    // or a hook that basically blocks this being deleted because it
    // is under control of the page-break tag
    this.remoteHeadingobserver.observe(this.target, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  }
  /**
   * Helper method to get current user from available stores
   */
  getCurrentUser() {
    // Check HAXcms store for user data first
    if (
      globalThis.HAXCMS &&
      globalThis.HAXCMS.requestAvailability().store.userData &&
      globalThis.HAXCMS.requestAvailability().store.userData.userName
    ) {
      return globalThis.HAXCMS.requestAvailability().store.userData.userName;
    }
    // Fallback to app-hax store if available
    else if (
      globalThis.store &&
      globalThis.store.user &&
      globalThis.store.user.name
    ) {
      return globalThis.store.user.name;
    }
    return null;
  }
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // a title cleared in Page details becomes the default, the same rule
    // both backends keep (haxtheweb/issues#3466). Without it the heading
    // kept the old text and, on the next load, gave the page its old title
    // back. Clearing the heading itself while typing is left alone.
    if (
      changedProperties.has("title") &&
      changedProperties.get("title") !== undefined &&
      !this.__moUpdate &&
      (this.title === null ||
        this.title === undefined ||
        String(this.title).trim() === "")
    ) {
      this.title = this.t.newPage;
    }
    // Derive reactive state in willUpdate so it batches into the current
    // update cycle. Setting these in updated() triggered Lit's
    // change-in-update warning because it scheduled a new update after the
    // previous one completed.
    // Auto-update author when content-related properties change
    if (
      changedProperties.has("title") ||
      changedProperties.has("description") ||
      changedProperties.has("tags") ||
      changedProperties.has("published") ||
      changedProperties.has("locked") ||
      changedProperties.has("overridePathauto")
    ) {
      let contentChanged = false;
      [
        "title",
        "description",
        "tags",
        "published",
        "locked",
        "overridePathauto",
      ].forEach((prop) => {
        if (
          changedProperties.has(prop) &&
          changedProperties.get(prop) !== undefined
        ) {
          contentChanged = true;
        }
      });
      if (contentChanged) {
        const currentUser = this.getCurrentUser();
        if (currentUser && currentUser !== this.author) {
          this.author = currentUser;
        }
      }
    }
    // @todo noderefs will have a nested object
    // we need to build a non-nested object for the schema
    // which we use to build a string based `thing,stuff,whatever` value
    // this then is computed from noderefs changes HOWEVER noderefs changes
    // is not saved while this is.
    if (changedProperties.has("noderefs")) {
      let str = [];
      for (let i = 0; i < this.noderefs.length; i++) {
        str.push(this.noderefs[i].node);
      }
      this.relatedItems = str.join(",");
    }
    if (
      changedProperties.has("schemaResourceID") &&
      this.itemId == null &&
      changedProperties.get("schemaResourceID") !== undefined
    ) {
      this.itemId = this.schemaResourceID.replace("#", "item-");
    }
    // band styles join the shadow root once, after the static styles
    if (this._bandLoaded && !this._bandStylesAdopted && this.renderRoot) {
      pageBreakBand.adoptPageBreakBandStyles(this.renderRoot);
      this._bandStylesAdopted = true;
    }
    // breakType drives the icon used in the render
    if (changedProperties.has("breakType")) {
      if (this.breakType === "node") {
        this.iconType = "editor:format-page-break";
      } else {
        this.iconType = "hax:page-details";
      }
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    this._maybeRevealPageDetails();
    changedProperties.forEach((oldValue, propName) => {
      // edit mode on (haxeditModeChanged or set directly) loads the band
      if (propName === "_haxState" && this._haxState && !this._bandLoaded) {
        this._ensureBand();
      }
      if (propName === "isLoggedIn") {
        this._loadOutlineActions();
      }
      // Load editing UI when user logs in
      if (
        propName === "isLoggedIn" &&
        this.isLoggedIn &&
        !this._editingUILoaded
      ) {
        this._ensureEditingUI();
      }
      // replicate locked aross elements between here and next page break
      if (this.locked && propName === "locked") {
        pageBreakManager.elementsBetween(this).forEach((el) => {
          el.setAttribute("data-hax-lock", "data-hax-lock");
        });
      }
      // was true, not locked
      else if (!this.locked && propName === "locked" && oldValue) {
        pageBreakManager.elementsBetween(this).forEach((el) => {
          el.removeAttribute("data-hax-lock");
        });
      }
      // update CE menu when these change if it is around
      if (
        this._ceMenu &&
        ["locked", "parent", "published"].includes(propName)
      ) {
        this._updateHAXCEMenu();
      }
      // Refresh HAX tray form when overridePathauto changes so the slug field
      // disabled state updates correctly based on pathauto settings
      if (propName === "overridePathauto" && oldValue !== undefined) {
        globalThis.dispatchEvent(new CustomEvent("hax-refresh-tray-form", {}));
      }
      // fire event for reaction so we can update sgtate elsewhere
      if (["title", "parent", "slug"].includes(propName)) {
        globalThis.dispatchEvent(
          new CustomEvent("page-break-change", {
            composed: true,
            bubbles: true,
            cancelable: true,
            detail: {
              value: this,
            },
          }),
        );
      }
      // while the most common, only do these when we have a target
      if (this.breakType === "node" && this.target) {
        if (propName === "title" && this[propName]) {
          // change title text to match title if updated but delay
          // to avoid input spamming as this could generate a lot of change records
          // but don't just set it as it would generate another change record
          if (this.__moUpdate) {
            // skips the update of innerText to match
            this.__moUpdate = false;
          } else if (this.title != this.target.innerText) {
            this.target.innerText = this.title;
          }
        }
        // the magic a11y rewriter
        if (!this._haxState && propName === "depth" && this.depth >= 0) {
          pageBreakManager
            .elementsBetween(this, "page-break", "h1,h2,h3,h4,h5,h6")
            .forEach((el) => {
              let tagNumber =
                (el.getAttribute("data-original-level")
                  ? new Number(
                      el.getAttribute("data-original-level").replace("H", ""),
                    )
                  : new Number(el.tagName.replace("H", ""))) + this.depth;
              tagNumber = tagNumber > 6 ? 6 : tagNumber;
              const newH = globalThis.document.createElement(`h${tagNumber}`);
              newH.setAttribute("data-original-level", el.tagName);
              for (let i = 0, l = el.attributes.length; i < l; ++i) {
                newH.setAttribute(
                  el.attributes.item(i).nodeName,
                  el.attributes.item(i).nodeValue,
                );
              }
              // move the heading's content over: already parsed, no reparse
              newH.append(...Array.from(el.childNodes));
              this.setupTargetData(newH);
              el.parentNode.replaceChild(newH, el);
            });
        }
        // hax state is a special case bc we want to edit in whats saved
        // not what's interpretted
        if (propName === "_haxState" && oldValue !== undefined) {
          if (this._haxState) {
            pageBreakManager
              .elementsBetween(this, "page-break", "h1,h2,h3,h4,h5,h6")
              .forEach((el) => {
                if (el.getAttribute("data-original-level")) {
                  let tagNumber = new Number(
                    el.getAttribute("data-original-level").replace("H", ""),
                  );
                  const newH = globalThis.document.createElement(
                    `h${tagNumber}`,
                  );
                  for (let i = 0, l = el.attributes.length; i < l; ++i) {
                    newH.setAttribute(
                      el.attributes.item(i).nodeName,
                      el.attributes.item(i).nodeValue,
                    );
                  }
                  // move the heading's content over: already parsed, no reparse
                  newH.append(...Array.from(el.childNodes));
                  el.parentNode.replaceChild(newH, el);
                  this.setupTargetData(newH);
                }
              });
          } else {
            pageBreakManager
              .elementsBetween(this, "page-break", "h1,h2,h3,h4,h5,h6")
              .forEach((el) => {
                let tagNumber =
                  (el.getAttribute("data-original-level")
                    ? new Number(
                        el.getAttribute("data-original-level").replace("H", ""),
                      )
                    : new Number(el.tagName.replace("H", ""))) + this.depth;
                tagNumber = tagNumber > 6 ? 6 : tagNumber;
                const newH = globalThis.document.createElement(`h${tagNumber}`);
                newH.setAttribute("data-original-level", el.tagName);
                for (let i = 0, l = el.attributes.length; i < l; ++i) {
                  newH.setAttribute(
                    el.attributes.item(i).nodeName,
                    el.attributes.item(i).nodeValue,
                  );
                }
                // move the heading's content over: already parsed, no reparse
                newH.append(...Array.from(el.childNodes));
                el.parentNode.replaceChild(newH, el);
                this.setupTargetData(newH);
              });
          }
        }
      }
      // allow for haxcms page style association to allow users to edit the
      // current page's details
    });
  }
  static get styles() {
    return [
      css`
        /* helper class for accessibility of screen reader only content;
           inlined (page-break is not DDD-based) so no styles-package
           import is needed for this single selector; the same rule
           ships in DDDReset for DDDSuper-based elements */
        .sr-only {
          position: absolute;
          inset-inline-start: -10000px;
          inset-inline-start: -10000px;
          inset-inline-end: initial;
          top: auto;
          width: 1px;
          height: 1px;
          overflow: hidden;
        }
        /* no height of its own: only the actions row below (signed in,
           not editing) takes room, so its buttons never sit on the text */
        :host {
          display: block;
          position: relative;
          height: auto;
        }
        .actions-space {
          height: calc(24px + var(--ddd-spacing-2, 8px));
        }
        /* Force page-break to always be hidden */
        :host([hidden]) {
          display: none !important;
          pointer-events: none;
        }
        /* editing band styles load with lib/page-break-band.js on first edit */
        .link-info {
          display: none;
        }
        simple-toolbar-button.menu-button {
          --simple-toolbar-button-height: 20px;
          --simple-toolbar-button-width: 20px;
          padding: var(--ddd-spacing-1);
          border: var(--ddd-border-xs);
          box-shadow: var(--ddd-boxShadow-sm);
          --simple-toolbar-button-hover-border-color: transparent;
        }
        /* Outline Actions, shown only when no site menu row has them:
           sits just before the Page Actions pencil. It draws the
           Structure glyph, not a pencil, so the two buttons read as
           different actions side by side */
        haxcms-page-operations.outline-actions {
          position: absolute;
          top: var(--page-break-menu-button-top, 0px);
          inset-inline-end: calc(
            var(--page-break-menu-button-right, 0px) + var(--ddd-spacing-8)
          );
          /* same size as the Page Actions pencil beside it: 28px (WCAG 2.2
             asks for at least 24px) */
          line-height: 0;
          --haxcms-page-operations-ops-icon-size: 14px;
          --haxcms-page-operations-ops-height: 28px;
          --haxcms-page-operations-ops-width: 28px;
        }
        simple-toolbar-button.menu-button {
          position: absolute;
          top: var(--page-break-menu-button-top, 0px);
          inset-inline-end: var(--page-break-menu-button-right, 0);
          border: var(--ddd-border-xs);
          border-radius: var(--ddd-radius-circle);
          box-shadow: var(--ddd-boxShadow-sm);
          /* 14px icon + the inner button's 1px padding and border + 4px
             padding each side + border: a 28px target */
          --simple-toolbar-button-height: 14px;
          --simple-toolbar-button-width: 14px;
          color: var(--ddd-theme-default-white);
          background-color: var(--ddd-theme-default-skyBlue);
        }
        /* the button inside is round too, so its focus ring and hover fill
           follow the circle (a square ring over a round button read as a
           stray shape) */
        simple-toolbar-button.menu-button::part(button) {
          border-radius: var(--ddd-radius-circle);
        }
        /* the browser's own ring wraps the icon overflowing the 16px inner
           button (a pill over the circle): draw a ring just outside the
           round button instead, 2px clear of it (5px of padding + border) */
        simple-toolbar-button.menu-button::part(button):focus-visible {
          outline: 2px solid var(--ddd-theme-default-skyBlue);
          outline-offset: 7px;
        }

        simple-toolbar-button.menu-item {
          --simple-toolbar-button-justify: flex-start;
          cursor: pointer;
          --simple-icon-height: 16px;
          --simple-icon-width: 16px;
        }
        simple-toolbar-button.menu-item simple-icon-lite {
          --simple-icon-height: 16px;
          --simple-icon-width: 16px;
        }
        simple-toolbar-button.menu-item-delete {
          --simple-toolbar-button-justify: flex-start;
          --simple-toolbar-button-hover-border-color: transparent;
          cursor: pointer;
          --simple-icon-height: 16px;
          --simple-icon-width: 16px;
          border-top: var(--ddd-border-size-sm) solid
            var(--ddd-theme-default-limestoneGray);
          margin-top: var(--ddd-spacing-2);
          padding-top: var(--ddd-spacing-2);
        }
        simple-toolbar-button.menu-item-delete:focus,
        simple-toolbar-button.menu-item-delete:hover {
          color: black;
          background-color: var(--ddd-theme-default-discoveryCoral);
        }
      `,
    ];
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    if (this.relatedItems) {
      const items = this.relatedItems.split(",");
      for (let i = 0; i < items.length; i++) {
        this.noderefs.push({
          node: items[i],
        });
      }
    }
    // align schema ID w/ the ID from itemId on load
    if (this.itemId != null) {
      this.schemaResourceID = this.itemId;
    }
  }
  render() {
    const pageAnchorId =
      typeof this.itemId === "string" && this.itemId.trim() !== ""
        ? this.itemId.trim()
        : "";
    const pagePath = pageAnchorId ? `#${pageAnchorId}` : this.slug;
    // Ctrl⇧0 opens this menu and Ctrl⇧E edits the page (view mode)
    const actionsShortcut = this._shortcut("cms-page-actions");
    const editShortcut = this._shortcut("cms-edit");
    return html`
      <a
        href="${pagePath}"
        name="${ifDefined(pageAnchorId || undefined)}"
        class="sr-only"
        tabindex="-1"
        >${this.title}</a
      >
      ${this._bandLoaded ? pageBreakBand.renderPageBreakBand(this) : ``}
      ${
        this.linkUrl
          ? html`<div class="link-info">
              <div>
                <strong>${this.t.linkMessage}</strong>
              </div>
              <a
                class="link-url"
                href="${sanitizeURLValue(this.linkUrl, "")}"
                target="_blank"
                rel="noopener noreferrer"
              >
                ${this.linkUrl}
              </a>
              <div>
                ${
                  this.linkTarget === "_blank"
                    ? this.t.linkOpensInNewWindow
                    : this.t.linkOpensInSameWindow
                }
              </div>
            </div>`
          : ``
      }
      ${
        this.isLoggedIn && !this._haxState
          ? html`
              <div class="actions-space" aria-hidden="true"></div>
              <!-- before the pencil in tab order, as it is on screen -->
              ${
                this._outlineActionsHere
                  ? html`<haxcms-page-operations
                      fallback
                      class="outline-actions"
                      action-id="${this.itemId}"
                    ></haxcms-page-operations>`
                  : ``
              }
              <simple-toolbar-button
                class="menu-button"
                icon="icons:create"
                id="pageactionsbtn"
                label="${
                  actionsShortcut.label
                    ? `${this.t.pageActions} • ${actionsShortcut.label}`
                    : this.t.pageActions
                }"
                key-shortcuts="${actionsShortcut.aria}"
                @click="${this._toggleMenu}"
                @pointerenter="${this._menuHoverEnter}"
                @pointerleave="${this._menuHoverLeave}"
              ></simple-toolbar-button>
              <simple-context-menu id="menu" title="${this.t.pageActions}">
                <simple-toolbar-button
                  class="menu-item"
                  icon="hax:page-edit"
                  label="${this.t.editPage}"
                  shortcut-label="${editShortcut.label}"
                  key-shortcuts="${editShortcut.aria}"
                  show-text-label
                  @click="${this._editPage}"
                  ?disabled="${this.locked}"
                  autofocus
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="editor:title"
                  label="${this.t.modifyPageTitle}"
                  show-text-label
                  @click="${this._editTitle}"
                  ?disabled="${this.locked}"
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="hax:hax2022"
                  label="${this.t.modifyPageIcon}"
                  show-text-label
                  @click="${this._editIcon}"
                  ?disabled="${this.locked}"
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="image:photo-library"
                  label="${this.t.editMediaLabel}"
                  show-text-label
                  @click="${this._editMedia}"
                  ?disabled="${this.locked}"
                  ?hidden=${!store.platformAllows("uploadMedia")}
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="icons:label"
                  label="${this.t.editTags}"
                  show-text-label
                  @click="${this._editTags}"
                  ?disabled="${this.locked}"
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="icons:history"
                  label="${this.t.pageHistory}"
                  show-text-label
                  @click="${this._openRevisions}"
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="hax:templates"
                  label="${this.t.savePageAsTemplate}"
                  show-text-label
                  @click="${this._savePageAsTemplate}"
                  ?hidden=${!store.platformAllows("pageTemplates")}
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="hax:graph"
                  label="${this.t.pageReport}"
                  show-text-label
                  @click="${this._openPageReport}"
                  ?hidden=${!store.platformAllows("insights")}
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="${
                    this.published ? "icons:visibility-off" : "icons:visibility"
                  }"
                  label="${this.published ? this.t.unpublish : this.t.publish}"
                  show-text-label
                  @click="${this._togglePublished}"
                  ?disabled="${this.locked}"
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item"
                  icon="${this.locked ? "icons:lock" : "icons:lock-open"}"
                  label="${this.locked ? this.t.unlock : this.t.lock}"
                  show-text-label
                  @click="${this._toggleLocked}"
                ></simple-toolbar-button>
                <simple-toolbar-button
                  class="menu-item-delete"
                  icon="icons:delete"
                  label="${this.t.delete}"
                  show-text-label
                  @click="${this._deletePage}"
                  ?disabled="${this.locked}"
                  ?hidden=${!store.platformAllows("deletePage")}
                ></simple-toolbar-button>
              </simple-context-menu>
            `
          : ``
      }
    `;
  }
  /**
   * The global shortcut registered for a page action (the same one Merlin
   * lists), shown at the end of its menu row the way the site outline
   * actions menu does; empty when none is registered or the editing UI
   * has not loaded yet
   */
  _shortcut(id) {
    if (!this.__contextMenuShortcut || !this.__shortcutManager) {
      return { label: "", aria: "" };
    }
    const descriptor = this.__shortcutManager.getById(id);
    return this.__contextMenuShortcut(
      descriptor && descriptor.type !== "markdown" ? descriptor : null,
    );
  }
  _toggleMenu(e) {
    e.stopPropagation();
    const menu = this.shadowRoot.querySelector("#menu");
    if (!menu) return;
    menu.toggle(e.target);
  }
  /**
   * A mouse resting on the pencil opens Page Actions, like the top bar's
   * user and site settings menus; a tap still opens it on touch
   */
  _menuHoverEnter(e) {
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu && menu.hoverEnter) menu.hoverEnter(e);
  }
  _menuHoverLeave(e) {
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu && menu.hoverLeave) menu.hoverLeave(e);
  }

  _editPage(_e) {
    // Don't allow edit if locked
    if (this.locked) {
      const menu = this.shadowRoot.querySelector("#menu");
      if (menu) menu.close();
      store.toast(this.t.pageLockedUnlockToEdit, 3000, {
        hat: "error",
      });
      store.playSound("error");
      return;
    }
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();
    store.cmsSiteEditor.haxCmsSiteEditorUIElement._editButtonTap();
  }

  async _editTitle(_e) {
    // Don't allow edit if locked
    if (this.locked) {
      const menu = this.shadowRoot.querySelector("#menu");
      if (menu) menu.close();
      store.toast(this.t.pageLockedUnlockToEdit, 3000, {
        hat: "error",
      });
      store.playSound("error");
      return;
    }
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();

    const item = toJS(store.activeItem);
    if (!item || !item.id) {
      console.warn("page-break _editTitle: No active item found");
      return;
    }

    if (!globalThis.SuperDaemonManager) {
      console.error("page-break _editTitle: SuperDaemonManager not available");
      return;
    }

    const SuperDaemonInstance =
      globalThis.SuperDaemonManager.requestAvailability();
    store.playSound("click");

    // Trigger the edit-title program
    // The program will automatically show the current title from the store
    SuperDaemonInstance.waveWand([
      "", // Empty input - let program show current title
      "/",
      {},
      "edit-title",
      this.t.editTitle,
    ]);
  }

  async _editIcon(_e) {
    // Don't allow edit if locked
    if (this.locked) {
      const menu = this.shadowRoot.querySelector("#menu");
      if (menu) menu.close();
      store.toast(this.t.pageLockedUnlockToEdit, 3000, {
        hat: "error",
      });
      store.playSound("error");
      return;
    }
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();

    const item = toJS(store.activeItem);
    if (!item || !item.id) return;

    const SuperDaemonInstance =
      globalThis.SuperDaemonManager.requestAvailability();
    // Ensure Merlin / SuperDaemon is in a clean state before launching the
    // edit-icon program. This avoids any lingering program context from a
    // previous run interfering with subsequent icon edits.
    SuperDaemonInstance.close();
    store.playSound("click");

    // Use the centrally defined edit-icon program (registered once in
    // haxcms-site-editor-ui). The program reads the active item lazily so
    // the icon is always set on the currently active page, and we avoid
    // re-registering a new option (with a stale closure) on every call.
    SuperDaemonInstance.waveWand(["", "/", {}, "edit-icon", this.t.editIcon]);
  }

  async _editMedia(_e) {
    // Don't allow edit if locked
    if (this.locked) {
      const menu = this.shadowRoot.querySelector("#menu");
      if (menu) menu.close();
      store.toast(this.t.pageLockedUnlockToEdit, 3000, {
        hat: "error",
      });
      store.playSound("error");
      return;
    }
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();

    const SuperDaemonInstance =
      globalThis.SuperDaemonManager.requestAvailability();
    store.playSound("click");

    SuperDaemonInstance.waveWand(["", "/", {}, "hax-agent", this.t.agent]);
  }

  async _editTags(_e) {
    // Don't allow edit if locked
    if (this.locked) {
      const menu = this.shadowRoot.querySelector("#menu");
      if (menu) menu.close();
      store.toast(this.t.pageLockedUnlockToEdit, 3000, {
        hat: "error",
      });
      store.playSound("error");
      return;
    }
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();

    const item = toJS(store.activeItem);
    if (!item || !item.id) return;

    const SuperDaemonInstance =
      globalThis.SuperDaemonManager.requestAvailability();
    // Ensure Merlin / SuperDaemon is in a clean state before launching the
    // edit-tags program. In practice this helps avoid any lingering program
    // context from a previous run interfering with subsequent tag edits.
    SuperDaemonInstance.close();
    store.playSound("click");

    // tags may be an array (canonical) or a legacy comma-separated string;
    // Merlin edits them as a comma-separated string
    const rawTags = (item.metadata && item.metadata.tags) || "";
    const currentTags = Array.isArray(rawTags) ? rawTags.join(", ") : rawTags;
    this._originalTags = currentTags;

    // Use the globally defined edit-tags program
    SuperDaemonInstance.waveWand([
      currentTags,
      "/",
      {},
      "edit-tags",
      this.t.editTags,
    ]);

    const handleEscape = (e) => {
      if (e.key === "Escape") {
        this.tags = this._originalTags;
        globalThis.removeEventListener("keydown", handleEscape);
      }
    };
    globalThis.addEventListener("keydown", handleEscape, { once: true });
  }

  /**
   * Save this page as a template (haxtheweb/issues#3052): the editor opens
   * the Save as template form in the outline, in edit mode
   */
  _savePageAsTemplate(_e) {
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-page-as-template", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { source: "page-break" },
      }),
    );
  }
  _openRevisions(_e) {
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();
    const nodeId =
      typeof this.itemId === "string" && this.itemId.trim() !== ""
        ? this.itemId.trim()
        : store.activeItem && store.activeItem.id
          ? store.activeItem.id
          : "";
    if (!nodeId) {
      return;
    }
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-open-page-revisions", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          nodeId: nodeId,
          nodeTitle: this.title || "",
          source: "page-break",
        },
      }),
    );
  }

  async _toggleLocked(_e) {
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();

    const item = toJS(store.activeItem);
    if (!item || !item.id) return;

    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-node-details", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          id: item.id,
          idOrSlug: item.id,
          operation: "setLocked",
          locked: !this.locked,
        },
      }),
    );
  }

  async _togglePublished(_e) {
    // Don't allow toggling published if locked
    if (this.locked) {
      const menu = this.shadowRoot.querySelector("#menu");
      if (menu) menu.close();
      store.toast(this.t.pageLockedUnlockToChangePublishStatus, 3000, {
        hat: "error",
      });
      store.playSound("error");
      return;
    }
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();

    const item = toJS(store.activeItem);
    if (!item || !item.id) return;

    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-node-details", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          id: item.id,
          idOrSlug: item.id,
          operation: "setPublished",
          published: !this.published,
        },
      }),
    );
  }

  _deletePage(_e) {
    // Don't allow delete if locked
    if (this.locked) {
      const menu = this.shadowRoot.querySelector("#menu");
      if (menu) menu.close();
      store.toast(this.t.pageLockedUnlockToDelete, 3000, {
        hat: "error",
      });
      store.playSound("error");
      return;
    }
    const menu = this.shadowRoot.querySelector("#menu");
    if (menu) menu.close();
    store.cmsSiteEditor.haxCmsSiteEditorUIElement._deleteButtonTap();
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/page-break.haxProperties.json`, import.meta.url).href;
  }
  /**
   * haxHooks
   */
  haxHooks() {
    return {
      editModeChanged: "haxeditModeChanged",
      inlineContextMenu: "haxinlineContextMenu",
      activeElementChanged: "haxactiveElementChanged",
      setupActiveElementForm: "haxsetupActiveElementForm",
      preProcessInsertContent: "haxpreProcessInsertContent",
      trayDragNDropToNode: "haxtrayDragNDropToNode",
    };
  }
  /**
   * on insert, test for other page-break tags via manager to see
   * if we're able to steal sane defaults from there
   */
  async haxpreProcessInsertContent(details, activeNode) {
    // look up the current page breaks from manager
    // if a haxcms one exists then use that for defaults
    // if activeNode would have us be at a different page-break, use this
    // as the target for drawing the following settings:
    // for parent (same parent), order (+1 from it), published (mirror), locked (mirror)

    // this ensures we look at the level just below the body container level
    let testNode = activeNode;
    if (testNode && testNode.parentNode) {
      while (testNode.parentNode.tagName !== "HAX-BODY") {
        testNode = testNode.parentNode;
      }
      const closestPB = await pageBreakManager.associatedPageBreak(testNode);

      if (closestPB) {
        details.properties.parent = closestPB.parent;
        details.properties.order = closestPB.order + 1;
        details.properties.published = closestPB.published;
        details.properties.locked = closestPB.locked;
      }
    }
    return details;
  }
  /**
   * Same as the above hook in capability however because of the interim state
   * of a drag event, we need a specialized hook that is for when the new
   * element has been dropped into the page
   */
  async haxtrayDragNDropToNode(activeNode) {
    // look up the current page breaks from manager
    // if a haxcms one exists then use that for defaults
    // if activeNode would have us be at a different page-break, use this
    // as the target for drawing the following settings:
    // for parent (same parent), order (+1 from it), published (mirror), locked (mirror)

    // this ensures we look at the level just below the body container level
    let testNode = activeNode;
    while (testNode.parentNode.tagName !== "HAX-BODY") {
      testNode = testNode.parentNode;
    }
    const closestPB = await pageBreakManager.associatedPageBreak(testNode);
    if (closestPB) {
      activeNode.parent = closestPB.parent;
      activeNode.order = closestPB.order + 1;
      activeNode.published = closestPB.published;
      activeNode.locked = closestPB.locked;
    }
  }
  /**
   * Fill the related-items field with the site's pages when the store is
   * around to supply them
   */
  haxsetupActiveElementForm(props) {
    // Guard the manifest items directly. Importing the site store always
    // defines globalThis.HAXCMS so that check could never fail, and
    // getManifestItems throws on a null manifest when no site is loaded.
    if (globalThis.HAXCMS && store.manifest && store.manifest.items) {
      const itemManifest =
        globalThis.HAXCMS.requestAvailability().store.getManifestItems(true);
      // default to null parent as the whole site
      let items = [
        {
          text: `-- ${this.t.noParent} --`,
          value: null,
        },
      ];
      // Build set of descendant IDs so current page and its children are visible but disabled
      const descendantIds = new Set();
      const collectDescendants = (parentId) => {
        itemManifest.forEach((item) => {
          if (item.parent === parentId) {
            descendantIds.add(item.id);
            collectDescendants(item.id);
          }
        });
      };
      if (this.itemId) {
        collectDescendants(this.itemId);
      }
      itemManifest.forEach((el) => {
        // calculate -- depth so it looks like a tree
        let itemBuilder = el;
        // walk back through parent tree
        let distance = "- ";
        while (itemBuilder && itemBuilder.parent != null) {
          itemBuilder = itemManifest.find((i) => i.id == itemBuilder.parent);
          // double check structure is sound
          if (itemBuilder) {
            distance = "--" + distance;
          }
        }
        items.push({
          text: distance + el.title,
          value: el.id,
          disabled: el.id === this.itemId || descendantIds.has(el.id),
        });
      });
      // related items pick from the pages in the active site. Parent and
      // order are not settings: a page moves through the outline operations,
      // and a content save leaves its place alone
      props.settings.advanced.forEach((attr, index) => {
        if (attr.property === "noderefs") {
          props.settings.advanced[index].properties[0].inputMethod = "select";
          props.settings.advanced[index].properties[0].itemsList = items;
        }
      });
      // pull theme list from the registry
      props.settings.developer.forEach((attr, index) => {
        // pull theme list from the registry
        if (
          attr.property === "developerTheme" &&
          globalThis.appSettings &&
          globalThis.appSettings.themes
        ) {
          let themes = [
            {
              text: "",
              value: null,
            },
          ];
          Object.keys(globalThis.appSettings.themes).map((key) => {
            themes.push({
              text: globalThis.appSettings.themes[key].name,
              value: globalThis.appSettings.themes[key].element,
            });
          });
          props.settings.developer[index].inputMethod = "select";
          props.settings.developer[index].itemsList = themes;
        }
      });
      // Auto-populate author with current user if available
      props.settings.developer.forEach((attr, index) => {
        if (attr.property === "author") {
          const currentUser = this.getCurrentUser();

          // Set the current user as the default value if we found one and author is empty
          if (currentUser && !this.author) {
            this.author = currentUser;
            // Update the props to show the current value
            props.settings.developer[index].value = currentUser;
          }
        }
      });
      // Disable the slug field when pathauto is enabled and override is not set
      props.settings.advanced.forEach((attr, index) => {
        if (attr.property === "slug") {
          const manifest = store.manifest;
          const pathautoEnabled =
            manifest &&
            manifest.metadata &&
            manifest.metadata.site &&
            manifest.metadata.site.settings &&
            manifest.metadata.site.settings.pathauto === true;
          props.settings.advanced[index].disabled =
            pathautoEnabled && !this.overridePathauto;
        }
      });
    }
  }
  /**
   * Plays the page details reveal once, in the update that first draws the
   * band after entering edit mode. When the editor is not on screen yet
   * (HAXcms still swapping the viewer for it) it waits for the band to
   * show, a frame at a time, so it starts before the band is ever painted.
   */
  _maybeRevealPageDetails() {
    if (
      this.__pdRevealed ||
      !this._bandLoaded ||
      !pageBreakBand ||
      !this.hasAttribute("data-hax-ray") ||
      !store.editMode ||
      Date.now() - editModeEnteredAt > 4000
    ) {
      return;
    }
    this.__pdRevealed = true;
    const started = Date.now();
    const start = () => {
      if (!this.isConnected || !this.hasAttribute("data-hax-ray")) {
        return;
      }
      if (this.offsetHeight > 0 && this.getClientRects().length > 0) {
        pageBreakBand.startPageDetailsReveal(this);
      } else if (Date.now() - started < 4000) {
        globalThis.requestAnimationFrame(start);
      }
    };
    start();
  }
  /**
   * Select this page's details in HAX (the band), the same as clicking it:
   * the tray opens the Page details form. Used by the first-time callout.
   */
  selectPageDetails() {
    if (!this.renderRoot) {
      return;
    }
    const band = this.renderRoot.querySelector(".pb");
    if (!band) {
      return;
    }
    this.scrollIntoView({ block: "center", behavior: "smooth" });
    // focus moving inside this shadow root (from the callout's button) does
    // not leave it as focusin, and HAX selects on focusin: let go first
    const active = this.renderRoot.activeElement;
    if (active && active !== band && typeof active.blur === "function") {
      active.blur();
    }
    band.click();
    band.focus({ preventScroll: true });
  }
  /**
   * Ensure that if we WERE active and now are not
   * and have a reference to the custom element menu in hax
   * and are the right break type, that we reset these items
   */
  haxactiveElementChanged(element, value) {
    this._haxActive = !!value;
    if (value && pageBreakBand) {
      pageBreakBand.dismissPageDetailsIntro(this, false, false);
    }
    if (!value && this._ceMenu) {
      if (this.breakType === "site") {
        this._ceMenu.disableOps = false;
        this._ceMenu.canMoveElement = true;
        this._ceMenu.insertAbove = true;
      } else {
        this._ceMenu.disableDuplicate = false;
      }
    }
  }
  /**
   * ensure that when we flip states here that we are actively switching the original level var
   */
  haxeditModeChanged(value) {
    this._haxState = value;
    if (value) {
      this._ensureBand();
    }
  }
  /**
   * add buttons when it is in context
   */
  haxinlineContextMenu(ceMenu) {
    this._ceMenu = ceMenu;
    this._updateHAXCEMenu();
    // forcibly prevent duplication and deleting of the node controlling the page itself
    if (this.breakType === "site") {
      this._ceMenu.disableOps = true;
      this._ceMenu.canMoveElement = false;
      this._ceMenu.insertAbove = false;
    } else {
      this._ceMenu.disableDuplicate = true;
    }
  }
  // update custom element buttons so we can do live status changes
  _updateHAXCEMenu() {
    this._ceMenu.ceButtons = [
      {
        icon: this.locked ? "icons:lock" : "icons:lock-open",
        callback: "haxClickInlineLock",
        label: this.t.toggleLock,
      },
      {
        icon: this.published ? "lrn:view" : "lrn:view-off",
        callback: "haxClickInlinePublished",
        label: this.t.togglePublished,
      },
    ];
  }
  haxClickLockInPage(_e) {
    this.locked = !this.locked;
    globalThis.dispatchEvent(new CustomEvent("hax-refresh-tray-form", {}));
  }
  haxClickInlineLock(_e) {
    this.locked = !this.locked;
    return true;
  }
  haxClickInlinePublished(_e) {
    this.published = !this.published;
    return true;
  }
}
globalThis.customElements.define(PageBreak.tag, PageBreak);
