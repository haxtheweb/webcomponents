/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { styleMap } from "lit/directives/style-map.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminShell,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import "./haxcms-admin-add-area.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  SITE_ADMIN_SECTIONS,
  resolveSiteAdminRoute,
  siteAdminRouteView,
} from "./site-admin-sections.js";
import { sitePluginsApi } from "../utils/haxcms-site-plugins-api.js";
import { PLUGINS_CHANGED } from "../utils/haxcms-plugin-front-end.js";

/**
 * Remembers, across the page reload that follows a successful save, that the
 * section the person was on was just saved. Browser storage can be blocked;
 * every read and write is guarded and the shell works without it.
 */
const SAVED_FLAG_KEY = "haxcms-site-admin-saved";
const SAVED_FLAG_MAX_AGE = 15000;
/** which rail sections are opened out: a setting this browser keeps */
const EXPANDED_KEY = "haxcms-site-admin.railGroupsOpen";
/** whether the rail is collapsed to icons: one setting for every admin rail */
const COLLAPSED_KEY = "admin.railCollapsed";
/**
 * A section's parts the rail lists: not the hidden steps (Structure's
 * import step only opens with the pages an import found).
 */
function railChildren(section, allowRoute) {
  return (section.children || []).filter(
    (child) =>
      !child.hidden &&
      // a part with its own gate (Structure, Blocks, SEO) hides with it
      (!child.route ||
        typeof allowRoute !== "function" ||
        allowRoute(child.route)),
  );
}
/** at or below this width the rail starts as icons and opens over the page */
const NARROW_QUERY = "(max-width: 768px)";

/**
 * `haxcms-site-admin`
 * The one admin dialog for site admin (haxtheweb/issues#3180): the Site
 * settings launcher, a section rail, the page header, the section body and
 * an action bar this shell owns. Lives inside simple-modal, which keeps the
 * titlebar, breadcrumb, focus trap and close button.
 *
 * Sections that render here implement the section contract:
 * - fire `haxcms-admin-section-state` whenever their state changes, with
 *   - form sections: `{ dirty, changes, canSave, count }`; `count` is
 *     optional, for when `changes` summarises many edits ("12 blocks")
 *   - selection sections: `{ selected, actions: [{ id, label, icon,
 *     danger, disabled, soon }], selectionText }`; `selectionText` is
 *     optional wording for the bar when the count is not a selection
 *     ("3 pages match"); `soon` draws an action that is not built yet,
 *     disabled with a Soon pill, whatever is selected; `needsSelection:
 *     false` keeps an action enabled with nothing selected (Structure's
 *     Add page)
 *   - a form section may also send `selected` and `actions`: its bar then
 *     holds the selection and its bulk actions before Discard and Save
 *     (Structure: Delete selected, then Save)
 *   - any section: `headerActions: [{ id, label, icon, disabled }]`
 *   - record panels: `addArea: { accept, label, browseLabel, hint,
 *     message, tone, disabled, busy, browseHandled }` draws the add area
 *     (area 9) in the page header; dropped or chosen files go to the
 *     section's `addFiles({ files, event })`, and with `browseHandled`
 *     Browse calls the section's `browseFiles()`
 *   - any section: `headerText: { title, description }` to name what it
 *     shows (Page history names the page)
 * - `save()` runs their existing save (the same `haxcms-save-*` event and
 *   payload as before) and returns true when a save was sent, or a
 *   promise of that (Structure waits on its confirm first)
 * - `discard()` restores the values they loaded
 * - selection sections: `clearSelection()` and `runAction(id)`
 * - header actions: `runHeaderAction(id)`
 * - a section entry's `status: "beta"` marks it Beta on the rail and in
 *   the page header, as system settings marks what is coming Soon
 * - `inShell` is set to true before they connect; with it they never
 *   render their own Save button or close the modal after saving
 *
 * Saves report back through `haxcms-admin-save-result` on globalThis.
 *
 * @fires haxcms-site-admin-navigate - detail `{ route }`; the editor routes it
 * @element haxcms-site-admin
 */
class HAXCMSSiteAdmin extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-site-admin";
  }

  static get properties() {
    return {
      /** admin route: "admin" for the launcher, else a section route */
      route: { type: String, reflect: true },
      /** (route) => boolean, whether Features allow a route */
      allowRoute: { attribute: false },
      /**
       * (route, element) => void, called before a section connects so the
       * editor can hand it per-open values and listeners
       */
      configureSection: { attribute: false },
      _selected: { state: true },
      _expanded: { state: true },
      _railCollapsed: { state: true },
      _narrow: { state: true },
      _railOpen: { state: true },
      _tip: { state: true },
      _moreOpen: { state: true },
      _badges: { state: true },
      _anchor: { state: true },
      _selectionText: { state: true },
      _actions: { state: true },
      _headerActions: { state: true },
      _addArea: { state: true },
      _headerText: { state: true },
      _status: { state: true },
      _changes: { state: true },
      _canSave: { state: true },
      _leave: { state: true },
      _sectionEl: { state: true },
      /** screens plugins added to this menu: { plugin, label, icon } */
      _pluginScreens: { state: true },
      /** the plugin whose page is open in the Plugins section, or "" */
      _openPlugin: { state: true },
    };
  }

  constructor() {
    super();
    this._pluginScreens = [];
    this._openPlugin = "";
    this.t = this.t || {};
    this.t = {
      ...this.t,
      siteSettings: "Site settings",
      launcherDescription: "Choose a section to manage this site.",
      advanced: "Advanced",
      adminSections: "Admin sections",
      appearance: "Appearance",
      appearanceDescription: "Theme, colors and regions",
      structure: "Structure",
      structureDescription: "Add, reorder and nest pages",
      content: "Content",
      contentDescription: "Search, filter and replace across pages",
      reports: "Dashboard",
      reportsDescription: "How this site is doing and what to fix next",
      about: "About",
      aboutDescription: "Help, shortcuts and API links",
      files: "Files",
      filesDescription: "Uploads and media",
      views: "Views",
      viewsDescription: "Saved queries shown as blocks",
      features: "Features",
      featuresDescription: "Turn capabilities on or off",
      plugins: "Plugins",
      pluginsDescription: "Turn plugins on or off for this site",
      pluginScreenDescription: "Added by a plugin on this site",
      editor: "Editor",
      editorDescription: "Experience level and toolbar",
      blocks: "Blocks",
      blocksDescription: "Blocks authors can add",
      seo: "SEO",
      seoDescription: "Search, sharing and author",
      importExport: "Import / Export",
      importExportDescription: "Move content in and out",
      details: "Details",
      detailsDescription: "The site's name, where it starts, and how it loads.",
      author: "Author",
      authorDescription: "Who made this site, for credits and sharing.",
      nothingSelected: "Nothing selected",
      beta: "Beta",
      betaDescription: "Works today; saving and storage are still to come",
      soon: "Soon",
      comingSoon: "Coming soon",
      includes: "Includes: {list}",
      collapseMenu: "Collapse menu",
      expandMenu: "Expand menu",
      showParts: "Show parts of {section}",
      hideParts: "Hide parts of {section}",
      theme: "Theme",
      palette: "Palette",
      branding: "Branding",
      regions: "Regions",
      regionsDescription: "What each region shows, and where",
      aboutCommunity: "HAX and community",
      aboutTutorials: "Tutorials and how-to",
      aboutApi: "API links",
      aboutShortcuts: "Keyboard shortcuts",
      viewsSource: "Source",
      viewsShow: "Show",
      viewsFilter: "Filter",
      viewsSort: "Sort",
      featuresCms: "CMS",
      featuresEditor: "Editor",
      toolbar: "Toolbar",
      import: "Import",
      exportPage: "Export this page",
      exportSite: "Export this site",
      reportsOverview: "Overview",
      reportsOverviewDescription:
        "Site health and what to fix next, checked in your browser.",
      reportsAccessibility: "Accessibility",
      reportsAccessibilityDescription:
        "Image alt text, headings, captions and contrast.",
      reportsContent: "Content health",
      reportsContentDescription:
        "Length, structure and readability of every page.",
      reportsLinks: "Links",
      reportsLinksDescription: "Links between pages, link text and embeds.",
      reportsMedia: "Media",
      reportsMediaDescription: "Videos, images and pages without media.",
      reportsInstructional: "Instructional",
      reportsInstructionalDescription:
        "Objectives, practice and activities across the course.",
      reportsLearning: "Learning activity",
      reportsLearningDescription:
        "Which elements can record learner progress, page by page.",
      reportsCadence: "Cadence",
      reportsCadenceDescription:
        "Listen to the course: each lesson as a phrase, and where its pacing breaks.",
      reportsFreshness: "Freshness",
      reportsFreshnessDescription:
        "When pages were last edited and what may be out of date.",
      reportsMetadata: "Metadata",
      reportsMetadataDescription:
        "Titles, descriptions and what search engines and AI tools see.",
      reportsComponents: "Components",
      reportsComponentsDescription: "Which HAX blocks and HTML each page uses.",
      trash: "Trash",
      trashDescription: "Restore pages deleted in the last 30 days",
      importPages: "Import pages",
      importPagesDescription:
        "Arrange the pages the import found, then save to add them to the site.",
      pageHistory: "Page history",
      pageHistoryDescription:
        "Every saved version of a page: what changed, who changed it, and restore.",
      oneSelected: "1 selected",
      manySelected: "{count} selected",
      clearSelection: "Clear",
      moreActions: "More",
      moreActionsLabel: "More actions for the selection",
      save: "Save",
      saving: "Saving…",
      discard: "Discard",
      noUnsavedChanges: "No unsaved changes",
      unsavedChange: "1 unsaved change",
      unsavedChanges: "{count} unsaved changes",
      allChangesSaved: "All changes saved",
      savingFailed: "Saving failed.",
      changesKept: "Your changes are still here.",
      leaveTitle: "Leave {section} with unsaved changes?",
      leaveDescription:
        "If you leave now, these changes are lost unless you save them first.",
      stay: "Stay",
      discardAndLeave: "Discard and leave",
      saveAndLeave: "Save and leave",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/haxcms-site-admin.en.json", import.meta.url)
          .href + "/../",
    });
    this.route = "admin";
    this.allowRoute = null;
    this.configureSection = null;
    this._expanded = this._loadExpanded();
    this._railCollapsed = this._loadCollapsed();
    this._narrow = false;
    this._railOpen = false;
    this._tip = null;
    this._moreOpen = false;
    this.__narrowQuery = null;
    this._badges = {};
    this._anchor = "";
    this.__pendingAnchor = null;
    this._selected = 0;
    this._selectionText = "";
    this._actions = [];
    this._headerActions = [];
    this._addArea = null;
    this._headerText = null;
    this._status = "clean";
    this._changes = [];
    this._changeCount = 0;
    this._canSave = false;
    this._leave = null;
    this._sectionEl = null;
    this.__allowNextClose = false;
    this.__pendingLeave = null;
    this.__loadToken = 0;
    this._onSectionState = this._onSectionState.bind(this);
    this._onSaveResult = this._onSaveResult.bind(this);
    this._onModalWillClose = this._onModalWillClose.bind(this);
    this._onKeydown = this._onKeydown.bind(this);
    this._onNarrowChange = this._onNarrowChange.bind(this);
  }

  connectedCallback() {
    super.connectedCallback();
    this.__windowControllers = new AbortController();
    const signal = this.__windowControllers.signal;
    globalThis.addEventListener(
      "haxcms-admin-save-result",
      this._onSaveResult,
      {
        signal,
      },
    );
    globalThis.addEventListener(
      "simple-modal-will-close",
      this._onModalWillClose,
      { signal },
    );
    this.addEventListener("keydown", this._onKeydown);
    this.addEventListener(
      "haxcms-extend-page",
      (e) => {
        this._openPlugin = (e.detail && e.detail.plugin) || "";
      },
      { signal },
    );
    globalThis.addEventListener(
      PLUGINS_CHANGED,
      () => this._loadPluginScreens(),
      { signal },
    );
    this._loadPluginScreens();
    // focus can rest on the page body while Site Settings is open (after a
    // click on empty space): Escape still closes it then
    globalThis.addEventListener(
      "keydown",
      (e) => {
        const target = e.composedPath ? e.composedPath()[0] : e.target;
        const doc = globalThis.document;
        if (
          e.key === "Escape" &&
          !e.defaultPrevented &&
          (target === doc.body || target === doc.documentElement) &&
          this.isConnected &&
          this.offsetParent !== null
        ) {
          this._onKeydown(e);
        }
      },
      { signal },
    );
    this.__keyboardFocus = false;
    this.addEventListener(
      "pointerdown",
      () => {
        this.__keyboardFocus = false;
      },
      { signal },
    );
    if (typeof globalThis.matchMedia === "function") {
      this.__narrowQuery = globalThis.matchMedia(NARROW_QUERY);
      this._narrow = !!this.__narrowQuery.matches;
      if (typeof this.__narrowQuery.addEventListener === "function") {
        this.__narrowQuery.addEventListener("change", this._onNarrowChange, {
          signal,
        });
      }
    }
  }

  _onNarrowChange(e) {
    this._narrow = !!(e && e.matches);
    this._railOpen = false;
    this._tip = null;
  }

  /**
   * True while the rail shows icons only: the person collapsed it, or the
   * screen is narrow and the rail is not opened over the page.
   */
  get railCollapsed() {
    return this._narrow ? !this._railOpen : !!this._railCollapsed;
  }

  /** collapse the rail to icons, or open it out again */
  /** a HAX sound, played by whoever plays them (HAXcms, the workbench) */
  _sound(sound = "click") {
    globalThis.dispatchEvent(
      new CustomEvent("playaudio", { detail: { sound: sound } }),
    );
  }

  toggleRail() {
    this._tip = null;
    this._sound();
    if (this._narrow) {
      this._railOpen = !this._railOpen;
      return;
    }
    this._railCollapsed = !this._railCollapsed;
    // storage blocked: the rail just forgets the choice
    writePreference(COLLAPSED_KEY, this._railCollapsed);
  }

  _loadCollapsed() {
    return readPreference(COLLAPSED_KEY, false) === true;
  }

  /** show the name of a rail icon beside it while the rail is collapsed */
  _showTip(e) {
    if (!this.railCollapsed) {
      return;
    }
    // on focus, only for keyboard use: the dialog focusing its first
    // control when it opens should not pop a tooltip over the page
    if (e && e.type === "focusin" && !this.__keyboardFocus) {
      return;
    }
    const target =
      e && e.target && e.target.closest ? e.target.closest("[data-tip]") : null;
    if (!target) {
      return;
    }
    const box = target.getBoundingClientRect();
    const host = this.getBoundingClientRect();
    this._tip = {
      text: target.getAttribute("data-tip"),
      top: box.top - host.top + box.height / 2,
      left: box.right - host.left + 8,
    };
  }

  _hideTip(e) {
    if (!this._tip) {
      return;
    }
    // moving between the parts of one button keeps its tip
    const next = e && e.relatedTarget;
    const from =
      e && e.target && e.target.closest ? e.target.closest("[data-tip]") : null;
    if (from && next && from.contains(next)) {
      return;
    }
    this._tip = null;
  }

  disconnectedCallback() {
    if (this.__windowControllers) {
      this.__windowControllers.abort();
      this.__windowControllers = null;
    }
    this.removeEventListener("keydown", this._onKeydown);
    super.disconnectedCallback();
  }

  /**
   * True while a section holds edits that were not saved. A save in flight
   * does not count, so "Save and leave" can proceed once it reports back.
   */
  get hasUnsavedChanges() {
    return (
      this.route !== "admin" &&
      (this._status === "dirty" || this._status === "error")
    );
  }

  /**
   * Ask before leaving the current section with unsaved changes. Runs
   * `proceed` right away when there is nothing to lose.
   * @param {Function} proceed
   * @returns {boolean} true when it proceeded immediately
   */
  requestLeave(proceed) {
    if (!this.hasUnsavedChanges) {
      // a section that keeps its own save (Structure) asks in its own words;
      // its confirmLeave() answers true / false, or a Promise of that when
      // it asks with the HAX UI confirm, and then proceed runs on a yes
      if (this._sectionAsksToLeave()) {
        const answer = this._sectionEl.confirmLeave();
        if (answer && typeof answer.then === "function") {
          answer.then((ok) => {
            if (ok && typeof proceed === "function") {
              proceed();
            }
          });
          return false;
        }
        if (!answer) {
          return false;
        }
      }
      if (typeof proceed === "function") {
        proceed();
      }
      return true;
    }
    this._leave = { proceed: typeof proceed === "function" ? proceed : null };
    return false;
  }

  /**
   * True when leaving needs a check first: unsaved edits the shell tracks,
   * or a section with its own save (Structure) that holds unsaved changes.
   */
  get needsLeaveCheck() {
    return this.hasUnsavedChanges || this._sectionAsksToLeave();
  }

  _sectionAsksToLeave() {
    const el = this._sectionEl;
    return !!(
      this.route !== "admin" &&
      el &&
      typeof el.confirmLeave === "function" &&
      el.hasUnsavedChanges === true
    );
  }

  /** sections the launcher and rail may show, in registry order */
  get visibleSections() {
    return SITE_ADMIN_SECTIONS.filter(
      (section) =>
        // the views plugin's screen takes the place of core's (issues#2958)
        !(section.route === "views" && this._hasViewsPlugin) &&
        (typeof this.allowRoute === "function"
          ? this.allowRoute(section.route)
          : true),
    );
  }

  get _hasViewsPlugin() {
    return this._visiblePluginScreens.some(({ plugin }) => plugin === "views");
  }

  willUpdate(changedProperties) {
    if (changedProperties.has("route")) {
      const resolved = resolveSiteAdminRoute(this.route);
      if (
        resolved &&
        railChildren(resolved.section, this.allowRoute).length &&
        !this._expanded.has(resolved.section.route)
      ) {
        // the section you are in shows its parts
        const next = new Set(this._expanded);
        next.add(resolved.section.route);
        this._expanded = next;
      }
      this._loadSection();
    }
  }

  /** plugin screens with an entry of their own; the Plugins section gates them */
  async _loadPluginScreens() {
    const screens = await sitePluginsApi().menuScreens();
    if (this.isConnected) {
      this._pluginScreens = screens;
      if (this.route === "views" && this._hasViewsPlugin) {
        // Merlin and saved addresses still ask for core's
        this._goPluginScreen("views");
      }
    }
  }

  get _visiblePluginScreens() {
    return typeof this.allowRoute !== "function" || this.allowRoute("plugins")
      ? this._pluginScreens
      : [];
  }

  /** open a plugin's own page: the Plugins section, on that plugin */
  _goPluginScreen(plugin) {
    this._tip = null;
    if (this._narrow) {
      this._railOpen = false;
    }
    if (this.route === "plugins" && this._openPlugin === plugin) {
      return;
    }
    this._sound();
    this.requestLeave(() => {
      sitePluginsApi().showNext({ plugin, configure: true });
      if (this.route === "plugins") {
        this.reload();
        return;
      }
      this.dispatchEvent(
        new CustomEvent("haxcms-site-admin-navigate", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: { route: "plugins" },
        }),
      );
    });
  }

  /**
   * Build the current section again, for a re-open of the same route with
   * new values (the Reports page scope, say).
   */
  reload() {
    return this._loadSection();
  }

  async _loadSection() {
    const token = ++this.__loadToken;
    this._leave = null;
    this._openPlugin = "";
    this._changes = [];
    this._changeCount = 0;
    this._canSave = false;
    this._selected = 0;
    this._selectionText = "";
    this._actions = [];
    this._moreOpen = false;
    this._headerActions = [];
    this._addArea = null;
    this._headerText = null;
    this._status = this._consumeSavedFlag(this.route) ? "saved" : "clean";
    if (this._sectionEl) {
      this._sectionEl.removeEventListener(
        "haxcms-admin-section-state",
        this._onSectionState,
      );
      // the section lives in light DOM (slotted) so pages and tests can
      // reach it as a descendant of the modal
      if (this._sectionEl.parentNode === this) {
        this.removeChild(this._sectionEl);
      }
    }
    const resolved = resolveSiteAdminRoute(this.route);
    const section = siteAdminRouteView(resolved);
    if (!section || !section.shell) {
      this._sectionEl = null;
      return;
    }
    if (typeof section.load === "function") {
      await section.load();
    }
    // a newer route won while this one was loading
    if (token !== this.__loadToken) {
      return;
    }
    const el = globalThis.document.createElement(section.tag);
    el.inShell = true;
    el.addEventListener("haxcms-admin-section-state", this._onSectionState);
    if (typeof this.configureSection === "function") {
      this.configureSection(this.route, el);
    }
    this.appendChild(el);
    this._sectionEl = el;
    this._anchor = "";
    if (this.__pendingAnchor) {
      const pending = this.__pendingAnchor;
      this.__pendingAnchor = null;
      // let the section render its data before looking for the heading
      setTimeout(() => this._reveal(pending.anchor, pending.key), 50);
    }
  }

  _onSectionState(e) {
    const detail = e && e.detail ? e.detail : {};
    if (Object.prototype.hasOwnProperty.call(detail, "addArea")) {
      this._addArea =
        detail.addArea && typeof detail.addArea === "object"
          ? detail.addArea
          : null;
    }
    if (Array.isArray(detail.headerActions)) {
      this._headerActions = detail.headerActions;
    }
    if (detail.headerText && typeof detail.headerText === "object") {
      this._headerText = {
        title: String(detail.headerText.title || ""),
        description: String(detail.headerText.description || ""),
      };
    }
    if (detail.railBadges && typeof detail.railBadges === "object") {
      this._badges = Object.assign({}, this._badges, detail.railBadges);
    }
    if (typeof detail.selected === "number") {
      if (!detail.selected) {
        this._moreOpen = false;
      }
      this._selected = detail.selected;
      this._selectionText =
        typeof detail.selectionText === "string" ? detail.selectionText : "";
    }
    if (Array.isArray(detail.actions)) {
      this._actions = detail.actions;
    }
    if (
      !Object.prototype.hasOwnProperty.call(detail, "dirty") &&
      !Object.prototype.hasOwnProperty.call(detail, "changes")
    ) {
      return;
    }
    const dirty = !!detail.dirty;
    this._changes = Array.isArray(detail.changes) ? detail.changes : [];
    this._changeCount =
      typeof detail.count === "number" ? detail.count : this._changes.length;
    this._canSave = dirty && detail.canSave !== false;
    if (this._status === "saving") {
      return;
    }
    if (dirty) {
      this._status = "dirty";
    } else if (this._status !== "saved") {
      this._status = "clean";
    }
  }

  /**
   * Run the section's save. Its result can arrive before the section says
   * the save was sent (a failure the editor reports at once, or a section
   * whose save() is a promise), so a result that comes while the save is
   * being sent is kept and applied once the shell shows Saving.
   * Returns true or false, or a promise of that for a promise save().
   */
  _save() {
    if (
      !this._sectionEl ||
      !this._canSave ||
      this._status === "saving" ||
      this.__sending
    ) {
      return false;
    }
    if (typeof this._sectionEl.save !== "function") {
      return false;
    }
    this.__sending = true;
    this.__earlyResult = null;
    const sent = (ok) => {
      this.__sending = false;
      const early = this.__earlyResult;
      this.__earlyResult = null;
      if (!ok) {
        return false;
      }
      this._status = "saving";
      if (early) {
        this._onSaveResult(early);
      }
      return true;
    };
    let result;
    try {
      result = this._sectionEl.save();
    } catch {
      return sent(false);
    }
    if (result && typeof result.then === "function") {
      return Promise.resolve(result).then(
        (ok) => sent(ok === true),
        () => sent(false),
      );
    }
    return sent(result !== false);
  }

  _discard() {
    if (this._sectionEl && typeof this._sectionEl.discard === "function") {
      this._sectionEl.discard();
    }
    this._changes = [];
    this._canSave = false;
    this._status = "clean";
  }

  _onSaveResult(e) {
    if (this.__sending) {
      this.__earlyResult = e;
      return;
    }
    if (this._status !== "saving") {
      return;
    }
    const ok = !!(e && e.detail && e.detail.ok);
    if (ok) {
      this._status = "saved";
      this._changes = [];
      this._canSave = false;
      this._setSavedFlag(this.route);
      if (this.__pendingLeave) {
        const proceed = this.__pendingLeave;
        this.__pendingLeave = null;
        proceed();
      }
      return;
    }
    this.__pendingLeave = null;
    this._status = "error";
  }

  _onModalWillClose(e) {
    if (!this.isConnected || this.__allowNextClose) {
      this.__allowNextClose = false;
      return;
    }
    if (!this.hasUnsavedChanges) {
      return;
    }
    e.preventDefault();
    this._leave = {
      proceed: () => {
        this.__allowNextClose = true;
        globalThis.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            cancelable: true,
            detail: {},
          }),
        );
      },
    };
  }

  _onKeydown(e) {
    if (e.key === "Tab" || e.key.indexOf("Arrow") === 0) {
      this.__keyboardFocus = true;
    }
    if (e.key === "Escape" && this._tip) {
      e.stopPropagation();
      this._tip = null;
      return;
    }
    if (e.key === "Escape" && this._narrow && this._railOpen && !this._leave) {
      e.stopPropagation();
      this._railOpen = false;
      const toggle = this.shadowRoot.querySelector(".rail-collapse");
      if (toggle) {
        toggle.focus();
      }
      return;
    }
    if (e.key === "Escape" && this._leave) {
      e.stopPropagation();
      this._stay();
      return;
    }
    // the leave prompt is a choice of consequence: Tab cycles its three
    // actions only, never the panel behind it
    if (e.key === "Tab" && this._leave) {
      const acts = Array.from(
        this.shadowRoot.querySelectorAll(".leave .acts button"),
      ).filter((b) => !b.disabled);
      if (acts.length) {
        e.preventDefault();
        e.stopPropagation();
        const at = acts.indexOf(this.shadowRoot.activeElement);
        const next = e.shiftKey
          ? at <= 0
            ? acts.length - 1
            : at - 1
          : at === -1 || at === acts.length - 1
            ? 0
            : at + 1;
        acts[next].focus();
      }
      return;
    }
    // while the leave prompt is up the shortcuts below wait for its answer
    if (this._leave) {
      return;
    }
    // Escape closes Site Settings, through the same unsaved-changes check
    // as the Close button, unless something inside used it first
    if (e.key === "Escape" && this._escapeClosesShell(e)) {
      e.stopPropagation();
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
      return;
    }
    // Ctrl+Shift+S saves, matching the editor's save shortcut. Plain Ctrl+S
    // (what people reach for first) saves too while there is something to
    // save, instead of opening the browser's "Save page as"
    if (
      (e.ctrlKey || e.metaKey) &&
      !e.altKey &&
      (e.key === "S" || e.key === "s") &&
      this._canSave
    ) {
      e.preventDefault();
      e.stopPropagation();
      this._save();
      return;
    }
    // Ctrl+Shift+/ discards, matching the editor's cancel shortcut
    if (
      (e.ctrlKey || e.metaKey) &&
      e.shiftKey &&
      (e.key === "/" || e.key === "?" || e.code === "Slash") &&
      this._canDiscard
    ) {
      e.preventDefault();
      e.stopPropagation();
      this._discard();
    }
  }

  /**
   * Escape belongs to the innermost thing that uses it: a handled key, a
   * search field, an editable region or an open menu, list or popup keep it.
   * @param {KeyboardEvent} e
   * @returns {boolean}
   */
  _escapeClosesShell(e) {
    if (e.defaultPrevented || this._moreOpen) {
      return false;
    }
    const path = e.composedPath ? e.composedPath() : [];
    for (const el of path) {
      if (el === this) {
        break;
      }
      if (!el || el.nodeType !== 1) {
        continue;
      }
      const type = (el.getAttribute("type") || "").toLowerCase();
      // search fields clear on Escape; plain fields close like a native dialog
      if (
        (el.tagName === "INPUT" && type === "search") ||
        el.tagName === "SELECT" ||
        el.isContentEditable ||
        // an open popup's trigger keeps Escape (it closes the popup); a
        // disclosure such as Collapse menu does not, or Escape would never
        // close Site Settings while it has focus
        (el.getAttribute("aria-expanded") === "true" &&
          el.hasAttribute("aria-haspopup") &&
          el.getAttribute("aria-haspopup") !== "false") ||
        ["combobox", "menu", "listbox", "dialog", "alertdialog"].includes(
          el.getAttribute("role"),
        )
      ) {
        return false;
      }
    }
    return true;
  }

  get _canDiscard() {
    return (
      (this._status === "dirty" || this._status === "error") &&
      this._status !== "saving"
    );
  }

  _go(route) {
    this._tip = null;
    if (this._narrow) {
      this._railOpen = false;
    }
    if (route === "plugins" && route === this.route && this._openPlugin) {
      // Plugins picked from inside one plugin's page: back to the list
      this._sound();
      this.requestLeave(() => this.reload());
      return;
    }
    if (!route || route === this.route) {
      return;
    }
    this._sound();
    this.requestLeave(() => {
      // keyboard and screen reader users land on the new section's heading
      // instead of staying in the rail
      this.__focusSectionAfterNav = true;
      this.dispatchEvent(
        new CustomEvent("haxcms-site-admin-navigate", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: { route: route },
        }),
      );
    });
  }

  _stay() {
    this._leave = null;
    this.__pendingLeave = null;
    this.__pendingAnchor = null;
    requestAnimationFrame(() => {
      const target = this.shadowRoot.querySelector(".ftr .primary");
      if (target) {
        target.focus();
      }
    });
  }

  _discardAndLeave() {
    const leave = this._leave;
    this._discard();
    this._leave = null;
    if (leave && leave.proceed) {
      leave.proceed();
    }
  }

  _saveAndLeave() {
    const leave = this._leave;
    this._leave = null;
    const proceed = leave && leave.proceed ? leave.proceed : null;
    // set first: a result kept while sending leaves as soon as it applies
    this.__pendingLeave = proceed;
    Promise.resolve(this._save()).then((ok) => {
      if (!ok && this.__pendingLeave === proceed) {
        this.__pendingLeave = null;
      }
    });
  }

  _setSavedFlag(route) {
    try {
      globalThis.sessionStorage.setItem(
        SAVED_FLAG_KEY,
        JSON.stringify({ route: route, at: Date.now() }),
      );
    } catch {
      // storage blocked: the saved state just does not survive the reload
    }
  }

  _consumeSavedFlag(route) {
    try {
      const raw = globalThis.sessionStorage.getItem(SAVED_FLAG_KEY);
      if (!raw) {
        return false;
      }
      globalThis.sessionStorage.removeItem(SAVED_FLAG_KEY);
      const flag = JSON.parse(raw);
      return !!(
        flag &&
        flag.route === route &&
        Date.now() - flag.at < SAVED_FLAG_MAX_AGE
      );
    } catch {
      return false;
    }
  }

  _label(section) {
    return this.t[section.labelKey] || section.labelKey;
  }

  _description(section) {
    return this.t[section.descriptionKey] || "";
  }

  _callSection(method, arg) {
    if (this._sectionEl && typeof this._sectionEl[method] === "function") {
      this._sectionEl[method](arg);
    }
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      ...HaxUiAdminShell,
      css`
        /* Clear with nothing selected: keeps its width, shows nothing */
        .hax-ui-btn.clear.idle {
          visibility: hidden;
        }
        :host {
          display: block;
          box-sizing: border-box;
          /* follow the HAX UI theme switch, not only the OS, so light-dark()
             here and in the slotted sections agree with the --hax-ui-*
             colors; without HAX UI styles it inherits as before */
          color-scheme: var(--hax-ui-color-scheme, inherit);
          position: relative;
          height: calc(
            var(--simple-modal-height, 80vh) - var(
                --simple-modal-titlebar-height,
                48px
              )
          );
          min-height: 320px;
          /* the admin is exactly the dialog's size: nothing a section draws
             may grow the dialog's own scroll (clip, not hidden, so nothing
             can scroll the host either) */
          overflow: clip;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
        }
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }
        simple-icon-lite {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-color: currentColor;
          flex: none;
        }
        button {
          font-family: inherit;
        }
        button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }

        /* launcher */
        .launcher {
          height: 100%;
          overflow: auto;
          padding: var(--ddd-spacing-5, 20px) var(--ddd-spacing-6, 24px)
            var(--ddd-spacing-6, 24px);
        }
        .launcher h2 {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xl);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.2;
        }
        .launcher > p {
          margin: var(--hax-ui-gap) 0 var(--ddd-spacing-5, 20px);
          color: var(--hax-ui-text-muted);
        }
        .primary-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: var(--hax-ui-gap-lg);
        }
        .pcard {
          all: unset;
          box-sizing: border-box;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-2, 8px);
          min-height: 150px;
          padding: var(--ddd-spacing-4, 16px);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          transition: border-color var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .pcard:hover {
          border-color: var(--hax-ui-accent-strong);
          background-color: var(--hax-ui-hover);
        }
        .pcard:focus-visible,
        .acard:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .pcard .ic {
          width: 44px;
          height: 44px;
          display: grid;
          place-items: center;
          border-radius: var(--hax-ui-radius-lg);
          color: var(--hax-ui-accent-strong);
          background-color: var(--hax-ui-accent-soft);
          --simple-icon-width: 28px;
          --simple-icon-height: 28px;
        }
        .pcard .name {
          font-size: var(--hax-ui-admin-font-size-lg);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .card-desc {
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.35;
          color: var(--hax-ui-text-muted);
        }
        .advanced-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: var(--hax-ui-gap-md);
        }
        .acard {
          all: unset;
          box-sizing: border-box;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-lg);
          min-height: 56px;
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          transition: border-color var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .acard:hover {
          border-color: var(--hax-ui-accent-strong);
          background-color: var(--hax-ui-hover);
        }
        .acard .ic {
          width: 32px;
          height: 32px;
          flex: none;
          display: grid;
          place-items: center;
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
        }
        .acard .name {
          display: block;
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
        }

        @media (max-width: 1080px) {
          .primary-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
          .advanced-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 768px) {
          .primary-grid,
          .advanced-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .pcard {
            min-height: 0;
          }
        }
        /* Save / Discard show their shortcuts the way the editor top bar
           and Merlin do. Drawn from data-shortcut so the button's text and
           accessible name stay just its label (aria-keyshortcuts carries
           the keys); the chip takes the button's own ink so it reads on
           the primary fill and on the ghost button alike */
        .ftr .hax-ui-btn[data-shortcut]::after {
          content: attr(data-shortcut);
          margin-inline-start: var(--hax-ui-gap);
          padding: 0 var(--hax-ui-gap);
          line-height: 16px;
          font-family: var(--ddd-font-mono, monospace);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          border: 1px solid currentColor;
          border-bottom-width: var(--hax-ui-focus-width);
          border-radius: var(--hax-ui-radius);
          opacity: 0.8;
        }
        .narrow .ftr .hax-ui-btn[data-shortcut]::after {
          display: none;
        }
        @media (prefers-reduced-motion: reduce) {
          .pcard,
          .acard {
            transition: none;
          }
        }
      `,
    ];
  }

  render() {
    return html`
      ${this.route === "admin" ? this._renderLauncher() : this._renderSection()}
      ${this._leave ? this._renderLeavePrompt() : nothing}
    `;
  }

  _renderLauncher() {
    const sections = this.visibleSections;
    const primary = sections.filter((s) => s.group === "primary");
    // About (help) sits last, after the advanced sections
    const advanced = sections
      .filter((s) => s.group === "advanced")
      .concat(sections.filter((s) => s.group === "help"));
    return html`
      <div class="launcher">
        <h2>${this.t.siteSettings}</h2>
        <p>${this.t.launcherDescription}</p>
        <div class="primary-grid">
          ${primary.map(
            (section) => html`
              <button
                type="button"
                class="pcard"
                data-route="${section.route}"
                title="${this._includesText(section)}"
                @click="${() => this._go(section.route)}"
              >
                <span class="ic"
                  ><simple-icon-lite
                    icon="${section.icon}"
                    aria-hidden="true"
                  ></simple-icon-lite
                ></span>
                <span class="name">${this._label(section)}</span>
                <span class="card-desc">${this._description(section)}</span>
              </button>
            `,
          )}
        </div>
        ${
          advanced.length
            ? html`
                <h3 class="group-title" id="advanced-title">
                  ${this.t.advanced}
                </h3>
                <div
                  class="advanced-grid"
                  role="group"
                  aria-labelledby="advanced-title"
                >
                  ${advanced.map(
                    (section) => html`
                      <button
                        type="button"
                        class="acard"
                        data-route="${section.route}"
                        title="${this._includesText(section)}"
                        @click="${() => this._go(section.route)}"
                      >
                        <span class="ic"
                          ><simple-icon-lite
                            icon="${section.icon}"
                            aria-hidden="true"
                          ></simple-icon-lite
                        ></span>
                        <span>
                          <span class="name">${this._label(section)}</span>
                          <span class="card-desc"
                            >${this._description(section)}</span
                          >
                        </span>
                      </button>
                    `,
                  )}
                  ${this._visiblePluginScreens.map(
                    (screen) => html`
                      <button
                        type="button"
                        class="acard"
                        data-plugin="${screen.plugin}"
                        @click="${() => this._goPluginScreen(screen.plugin)}"
                      >
                        <span class="ic"
                          ><simple-icon-lite
                            icon="${screen.icon || HaxUiAdminIcons.components}"
                            aria-hidden="true"
                          ></simple-icon-lite
                        ></span>
                        <span>
                          <span class="name">${screen.label}</span>
                          <span class="card-desc"
                            >${this.t.pluginScreenDescription}</span
                          >
                        </span>
                      </button>
                    `,
                  )}
                </div>
              `
            : nothing
        }
      </div>
    `;
  }

  /** plugin screens in the rail, after the advanced sections */
  _renderPluginScreens() {
    return this._visiblePluginScreens.map(
      (screen) => html`
        <li>
          <div class="rail-row">
            <button
              type="button"
              class="rail-item"
              data-plugin="${screen.plugin}"
              aria-current="${this._onPluginScreen(screen) ? "page" : "false"}"
              title="${this.railCollapsed ? "" : this.t.pluginScreenDescription}"
              data-tip="${screen.label}"
              @click="${() => this._goPluginScreen(screen.plugin)}"
            >
              <simple-icon-lite
                icon="${screen.icon || HaxUiAdminIcons.components}"
                aria-hidden="true"
              ></simple-icon-lite>
              <span class="label">${screen.label}</span>
            </button>
          </div>
        </li>
      `,
    );
  }

  _onPluginScreen(screen) {
    return this.route === "plugins" && this._openPlugin === screen.plugin;
  }

  /** "Includes: a, b, c" for a section's hover tooltip */
  _includesText(section) {
    const parts = railChildren(section, this.allowRoute).map((child) =>
      this._label(child),
    );
    const base = this._description(section);
    return parts.length
      ? `${base}\n${this.t.includes.replace("{list}", () => parts.join(", "))}`
      : base;
  }

  /** Beta on the rail, from the section entry's status */
  _statusBadge(section) {
    if (!section || section.status !== "beta") {
      return nothing;
    }
    return html`<span
      class="rail-badge"
      data-tone="beta"
      title="${this.t.betaDescription}"
      >${this.t.beta}</span
    >`;
  }

  _badge(key) {
    const badge =
      this._badges && Object.prototype.hasOwnProperty.call(this._badges, key)
        ? this._badges[key]
        : null;
    if (
      !badge ||
      badge.badge === null ||
      badge.badge === undefined ||
      badge.badge === "" ||
      badge.badge === 0
    ) {
      return nothing;
    }
    return html`<span class="rail-badge" data-tone="${badge.tone || ""}"
      >${badge.badge}</span
    >`;
  }

  _toggleExpanded(route) {
    const next = new Set(this._expanded);
    if (next.has(route)) {
      next.delete(route);
      this._sound("close");
    } else {
      next.add(route);
      this._sound("open");
    }
    this._expanded = next;
    this._saveExpanded();
  }

  _saveExpanded() {
    // storage blocked: the rail just forgets what was open
    writePreference(EXPANDED_KEY, Array.from(this._expanded));
  }

  _loadExpanded() {
    const list = readPreference(EXPANDED_KEY, []);
    return new Set(Array.isArray(list) ? list : []);
  }

  _goChild(section, child) {
    if (this._narrow) {
      this._railOpen = false;
    }
    if (child.route) {
      this._anchor = "";
      this._go(child.route);
      return;
    }
    // a heading on the section's own page: from one of its other screens
    // (Blocks under Features, SEO under Details) go to the page first
    if (this.route === section.route) {
      this._sound();
      this._reveal(child.anchor, child.key);
      return;
    }
    this.__pendingAnchor = { anchor: child.anchor, key: child.key };
    this._go(section.route);
    // nothing to leave behind: the route change cleared it
    if (!this._leave && this.route === section.route) {
      this.__pendingAnchor = null;
    }
  }

  /**
   * Scroll the open section to a heading and open it when it is a
   * collapsed group. Finds [data-anchor], [data-group], #id or #group-id.
   */
  async _reveal(anchor, key) {
    const el = this._sectionEl;
    if (!el || !anchor) {
      return false;
    }
    if (el.updateComplete) {
      await el.updateComplete;
    }
    const root = el.shadowRoot || el;
    const target =
      root.querySelector(`[data-anchor="${anchor}"]`) ||
      root.querySelector(`[data-group="${anchor}"]`) ||
      root.querySelector(`#${anchor}`) ||
      root.querySelector(`#group-${anchor}`);
    if (!target) {
      return false;
    }
    const group =
      target.tagName === "DETAILS"
        ? target
        : target.closest
          ? target.closest("details")
          : null;
    if (group && !group.open) {
      group.open = true;
    }
    const heading =
      target.tagName === "DETAILS"
        ? target.querySelector("summary") || target
        : target;
    const reduce =
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof heading.scrollIntoView === "function") {
      heading.scrollIntoView({
        block: "start",
        behavior: reduce ? "auto" : "smooth",
      });
      // a section that fills in after it opens (About's tutorials load)
      // pushes the heading down: follow it for a moment
      if (globalThis.ResizeObserver) {
        if (this.__revealFollow) {
          this.__revealFollow.disconnect();
        }
        const follow = new globalThis.ResizeObserver(() => {
          if (heading.isConnected) {
            heading.scrollIntoView({ block: "start", behavior: "auto" });
          }
        });
        follow.observe(el);
        Array.from(root.children || []).forEach((child) =>
          follow.observe(child),
        );
        this.__revealFollow = follow;
        setTimeout(() => {
          follow.disconnect();
          if (this.__revealFollow === follow) {
            this.__revealFollow = null;
          }
        }, 1500);
      }
    }
    if (!heading.hasAttribute("tabindex") && heading.tagName !== "SUMMARY") {
      heading.setAttribute("tabindex", "-1");
    }
    if (typeof heading.focus === "function") {
      heading.focus({ preventScroll: true });
    }
    this._anchor = key || anchor;
    return true;
  }

  _renderRailItems(sections) {
    const resolved = resolveSiteAdminRoute(this.route);
    const current = resolved ? resolved.section.route : this.route;
    const collapsed = this.railCollapsed;
    return sections.map((section) => {
      const children = railChildren(section, this.allowRoute);
      // a plugin screen with its own entry is where you are, not Plugins
      const onSection =
        section.route === current &&
        !(
          section.route === "plugins" &&
          this._visiblePluginScreens.some((s) => this._onPluginScreen(s))
        );
      // collapsed to icons there is no toggle, so the open section's
      // parts show and the rest stay folded
      const open =
        children.length > 0 &&
        (collapsed ? onSection : this._expanded.has(section.route));
      return html`
        <li>
          <div class="rail-row">
            <button
              type="button"
              class="rail-item"
              data-route="${section.route}"
              aria-current="${
                onSection && (this.route === section.route || !children.length)
                  ? "page"
                  : onSection
                    ? "true"
                    : "false"
              }"
              title="${collapsed ? "" : this._includesText(section)}"
              data-tip="${this._label(section)}"
              @click="${() => this._go(section.route)}"
            >
              <simple-icon-lite
                icon="${section.icon}"
                aria-hidden="true"
              ></simple-icon-lite>
              <span class="label">${this._label(section)}</span>
              ${this._statusBadge(section)}
            </button>
            ${
              children.length && !collapsed
                ? html`<button
                    type="button"
                    class="rail-toggle"
                    data-route="${section.route}"
                    aria-expanded="${open ? "true" : "false"}"
                    aria-controls="sub-${section.route}"
                    aria-label="${(open
                      ? this.t.hideParts
                      : this.t.showParts
                    ).replace("{section}", () => this._label(section))}"
                    @click="${() => this._toggleExpanded(section.route)}"
                  >
                    <simple-icon-lite
                      icon="${HaxUiAdminIcons.chevron}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                  </button>`
                : nothing
            }
          </div>
          ${
            open
              ? html`<ul class="rail-sub" id="sub-${section.route}">
                  ${children.map((child) => {
                    const here = child.route
                      ? this.route === child.route
                      : onSection && this._anchor === child.key;
                    return html`<li>
                      <button
                        type="button"
                        class="rail-item sub ${child.icon ? "has-icon" : ""}"
                        data-route="${child.route || section.route}"
                        data-child="${child.key}"
                        aria-current="${
                          here ? (child.route ? "page" : "location") : "false"
                        }"
                        title="${collapsed ? "" : this._label(child)}"
                        data-tip="${this._label(child)}"
                        @click="${() => this._goChild(section, child)}"
                      >
                        ${
                          child.icon
                            ? html`<simple-icon-lite
                                icon="${child.icon}"
                                aria-hidden="true"
                              ></simple-icon-lite>`
                            : nothing
                        }
                        <span class="label">${this._label(child)}</span>
                        ${this._badge(child.route || child.key)}
                      </button>
                    </li>`;
                  })}
                </ul>`
              : nothing
          }
        </li>
      `;
    });
  }

  _renderSection() {
    const resolved = resolveSiteAdminRoute(this.route);
    if (!resolved) {
      return nothing;
    }
    const section = siteAdminRouteView(resolved);
    const sections = this.visibleSections;
    const primary = sections.filter((s) => s.group === "primary");
    const advanced = sections.filter((s) => s.group === "advanced");
    const help = sections.filter((s) => s.group === "help");
    const collapsed = this.railCollapsed;
    const overlay = this._narrow && this._railOpen;
    const toggleLabel = collapsed ? this.t.expandMenu : this.t.collapseMenu;
    return html`
      <div
        class="section ${collapsed ? "rail-collapsed" : ""} ${
          this._narrow ? "narrow" : ""
        } ${overlay ? "rail-overlay" : ""}"
      >
        ${
          overlay
            ? html`<div
                class="rail-scrim"
                aria-hidden="true"
                @click="${() => {
                  this._railOpen = false;
                }}"
              ></div>`
            : nothing
        }
        <nav
          class="rail"
          id="rail"
          aria-label="${this.t.adminSections}"
          @pointerover="${this._showTip}"
          @pointerout="${this._hideTip}"
          @focusin="${this._showTip}"
          @focusout="${this._hideTip}"
        >
          <button
            type="button"
            class="rail-item rail-collapse"
            aria-expanded="${collapsed ? "false" : "true"}"
            aria-controls="rail"
            aria-label="${toggleLabel}"
            data-tip="${toggleLabel}"
            @click="${this.toggleRail}"
          >
            <simple-icon-lite
              icon="${
                collapsed
                  ? HaxUiAdminIcons.railExpand
                  : HaxUiAdminIcons.railCollapse
              }"
              aria-hidden="true"
            ></simple-icon-lite>
            <span class="label" aria-hidden="true">${toggleLabel}</span>
          </button>
          <ul>
            ${this._renderRailItems(primary)}
          </ul>
          ${
            advanced.length
              ? html`<div class="rail-label">
                    <span class="label">${this.t.advanced}</span>
                  </div>
                  <ul>
                    ${this._renderRailItems(advanced)}
                    ${this._renderPluginScreens()}
                  </ul>`
              : nothing
          }
          ${
            help.length
              ? html`<ul class="rail-help">
                  ${this._renderRailItems(help)}
                </ul>`
              : nothing
          }
        </nav>
        <div class="main">
          ${section.header === false ? nothing : this._renderHeader(resolved)}
          <div class="body ${section.fill ? "fill" : ""}"><slot></slot></div>
          ${
            section.footer === "form"
              ? this._renderFormBar()
              : section.footer === "selection"
                ? this._renderSelectionBar()
                : nothing
          }
        </div>
        ${
          this._tip
            ? html`<div
                class="rail-tip"
                aria-hidden="true"
                style="${styleMap({
                  top: `${this._tip.top}px`,
                  left: `${this._tip.left}px`,
                })}"
              >
                ${this._tip.text}
              </div>`
            : nothing
        }
      </div>
    `;
  }

  _renderHeader(resolved) {
    return html`
      <div class="ph">
        <div class="ph-text">
          <h2 tabindex="-1">
            ${
              this._headerText && this._headerText.title
                ? this._headerText.title
                : this._label(resolved)
            }
            ${
              resolved && resolved.section && resolved.section.status === "beta"
                ? html`<span
                    class="hax-ui-pill ph-status"
                    data-tone="beta"
                    title="${this.t.betaDescription}"
                    >${this.t.beta}</span
                  >`
                : nothing
            }
          </h2>
          <p>
            ${
              this._headerText && this._headerText.description
                ? this._headerText.description
                : this._description(resolved)
            }
          </p>
        </div>
        ${this._addArea ? this._renderAddArea() : nothing}
        ${
          this._headerActions.length
            ? html`<div class="ph-actions">
                ${this._headerActions.map(
                  (action) => html`
                    <button
                      type="button"
                      class="hax-ui-btn header-action"
                      data-action="${action.id}"
                      ?disabled="${!!action.disabled}"
                      @click="${() =>
                        this._callSection("runHeaderAction", action.id)}"
                    >
                      ${
                        action.icon
                          ? html`<simple-icon-lite
                              icon="${action.icon}"
                              aria-hidden="true"
                            ></simple-icon-lite>`
                          : nothing
                      }
                      ${action.label}
                    </button>
                  `,
                )}
              </div>`
            : nothing
        }
      </div>
    `;
  }

  /**
   * Area 9, the add area of a record panel (Content, Structure, Files),
   * drawn from the `addArea` the section reports. Files dropped or chosen
   * go to the section's addFiles(detail); a section with its own picker
   * (Files' upload field) sets `browseHandled` and gets browseFiles().
   */
  _renderAddArea() {
    const area = this._addArea;
    return html`<haxcms-admin-add-area
      class="ph-add"
      accept="${area.accept || ""}"
      label="${area.label || ""}"
      browse-label="${area.browseLabel || ""}"
      hint="${area.hint || ""}"
      message="${area.message || ""}"
      tone="${area.tone || ""}"
      ?disabled="${!!area.disabled}"
      ?busy="${!!area.busy}"
      ?browse-handled="${!!area.browseHandled}"
      @admin-add-files="${(e) => this._callSection("addFiles", e.detail)}"
      @admin-add-browse="${() => this._callSection("browseFiles")}"
    ></haxcms-admin-add-area>`;
  }

  _renderSelectionBar() {
    const count = this._selected;
    const text = this._selectionWords(count);
    return html`
      <div class="ftr selection">
        <div
          class="st ${count ? "" : "muted"}"
          role="status"
          aria-live="polite"
        >
          ${count ? html`<b>${text}</b>` : text}
        </div>
        ${this._renderBulkGroup(count)}
      </div>
    `;
  }

  _renderBulk(action, count) {
    const soon = !!action.soon;
    return html`<button
      type="button"
      class="hax-ui-btn bulk ${action.danger && !soon ? "danger" : ""} ${
        soon ? "soon" : ""
      }"
      data-action="${action.id}"
      title="${soon ? this.t.comingSoon : ""}"
      ?disabled="${
        soon || (!count && action.needsSelection !== false) || !!action.disabled
      }"
      @click="${() => {
        this._moreOpen = false;
        this._callSection("runAction", action.id);
      }}"
    >
      ${
        action.icon
          ? html`<simple-icon-lite
              icon="${action.icon}"
              aria-hidden="true"
            ></simple-icon-lite>`
          : nothing
      }
      ${action.label}
      ${
        soon
          ? html`<span class="hax-ui-pill" data-tone="soon"
              >${this.t.soon}</span
            >`
          : nothing
      }
    </button>`;
  }

  /** words for a selection count, or the section's own wording */
  _selectionWords(count) {
    return this._selectionText
      ? this._selectionText
      : count === 0
        ? this.t.nothingSelected
        : count === 1
          ? this.t.oneSelected
          : this.t.manySelected.replace("{count}", () => count);
  }

  /** Clear and the bulk actions, folding into More on a narrow bar */
  _renderBulkGroup(count) {
    // Clear keeps its place with nothing selected (hidden, not removed), so
    // picking a file does not move the other buttons under the pointer
    // (haxtheweb/issues#3542 F1: aimed at Rotate, hit Scale)
    return html`<button
        type="button"
        class="hax-ui-btn ghost clear ${count ? "" : "idle"}"
        ?disabled="${!count}"
        aria-hidden="${count ? "false" : "true"}"
        tabindex="${count ? "0" : "-1"}"
        @click="${() => this._callSection("clearSelection")}"
      >
        ${this.t.clearSelection}
      </button>
      ${
        this._narrow &&
        this._actions.length > 1 &&
        !this._actions.every((action) => action.soon)
          ? html`${this._renderBulk(this._actions[0], count)}
              <div class="more-wrap">
                <button
                  type="button"
                  class="hax-ui-btn more-btn"
                  aria-haspopup="true"
                  aria-expanded="${this._moreOpen ? "true" : "false"}"
                  aria-controls="more-actions"
                  aria-label="${this.t.moreActionsLabel}"
                  ?disabled="${
                    !count &&
                    !this._actions
                      .slice(1)
                      .some((action) => action.needsSelection === false)
                  }"
                  @click="${this._toggleMore}"
                >
                  ${this.t.moreActions}
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.chevron}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                </button>
                ${
                  this._moreOpen
                    ? html`<div
                        class="more-menu"
                        id="more-actions"
                        role="group"
                        aria-label="${this.t.moreActionsLabel}"
                        @keydown="${this._onMoreKeydown}"
                      >
                        ${this._actions
                          .slice(1)
                          .map((action) => this._renderBulk(action, count))}
                      </div>`
                    : nothing
                }
              </div>`
          : this._actions.map((action) => this._renderBulk(action, count))
      }`;
  }

  _toggleMore() {
    this._moreOpen = !this._moreOpen;
    if (this._moreOpen) {
      requestAnimationFrame(() => {
        const first = this.shadowRoot.querySelector(".more-menu .btn");
        if (first) {
          first.focus();
        }
      });
    }
  }

  _onMoreKeydown(e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      this._moreOpen = false;
      const btn = this.shadowRoot.querySelector(".more-btn");
      if (btn) {
        btn.focus();
      }
    }
  }

  _statusLine() {
    switch (this._status) {
      case "dirty": {
        const count = this._changeCount || this._changes.length || 1;
        const text =
          count === 1
            ? this.t.unsavedChange
            : this.t.unsavedChanges.replace("{count}", () => count);
        return html`<span class="dot" aria-hidden="true"></span><b>${text}</b
          ><span class="list">${this._changes.join(" · ")}</span>`;
      }
      case "saving":
        return html`<span class="muted">${this.t.saving}</span>`;
      case "saved":
        return html`<simple-icon-lite
            icon="${HaxUiAdminIcons.check}"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.allChangesSaved}`;
      case "error":
        return html`<b>${this.t.savingFailed}</b> ${this.t.changesKept}`;
      default:
        return html`${this.t.noUnsavedChanges}`;
    }
  }

  _renderFormBar() {
    const busy = this._status === "saving";
    const canDiscard = this._status === "dirty" || this._status === "error";
    const stClass =
      this._status === "error"
        ? "error"
        : this._status === "saved"
          ? "saved"
          : this._status === "dirty"
            ? ""
            : "muted";
    return html`
      <div class="ftr">
        <div
          class="st ${stClass}"
          role="${this._status === "error" ? "alert" : "status"}"
          aria-live="polite"
        >
          ${
            this._actions.length && this._selected
              ? html`<b class="sel">${this._selectionWords(this._selected)}</b
                  ><span class="sep" aria-hidden="true">·</span>`
              : nothing
          }
          ${this._statusLine()}
        </div>
        ${
          this._actions.length
            ? html`${this._renderBulkGroup(this._selected)}<span
                  class="bar-sep"
                  aria-hidden="true"
                ></span>`
            : nothing
        }
        <button
          type="button"
          class="hax-ui-btn ghost discard"
          ?disabled="${!canDiscard || busy}"
          aria-keyshortcuts="Control+Shift+/"
          data-shortcut="Ctrl⇧/"
          data-testid="haxcms-site-admin-discard"
          @click="${this._discard}"
        >
          ${this.t.discard}
        </button>
        <button
          type="button"
          class="hax-ui-btn ${this._canSave && !busy ? "primary" : ""} save"
          ?disabled="${!this._canSave || busy}"
          aria-keyshortcuts="Control+Shift+S"
          data-shortcut="Ctrl⇧S"
          data-testid="haxcms-site-admin-save"
          @click="${this._save}"
        >
          ${busy ? this.t.saving : this.t.save}
        </button>
      </div>
    `;
  }

  _renderLeavePrompt() {
    const resolved = resolveSiteAdminRoute(this.route);
    const name = resolved ? this._label(resolved) : "";
    return html`
      <div class="scrim">
        <div
          class="leave"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="leave-title"
          aria-describedby="leave-desc"
        >
          <h3 id="leave-title">
            ${this.t.leaveTitle.replace("{section}", () => name)}
          </h3>
          <p id="leave-desc">
            ${
              this._changes.length
                ? this._changes.join(" · ")
                : this.t.leaveDescription
            }
          </p>
          <div class="acts">
            <!-- a choice of consequence: each answer has its own label,
                 icon and color, and throwing work away also carries the
                 danger hatch so it reads apart in greyscale -->
            <button
              type="button"
              class="hax-ui-btn ghost stay"
              @click="${this._stay}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.back}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.stay}
            </button>
            <button
              type="button"
              class="hax-ui-btn danger discard-leave"
              @click="${this._discardAndLeave}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.delete}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.discardAndLeave}
            </button>
            <button
              type="button"
              class="hax-ui-btn primary save-leave"
              ?disabled="${!this._canSave}"
              @click="${this._saveAndLeave}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.check}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.saveAndLeave}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  updated(changedProperties) {
    if (changedProperties.has("route") && this.__focusSectionAfterNav) {
      this.__focusSectionAfterNav = false;
      // a rail part with an anchor focuses its own heading in _reveal
      if (!this.__pendingAnchor) {
        requestAnimationFrame(() => {
          const h = this.shadowRoot.querySelector(".ph h2");
          if (h) {
            h.focus({ preventScroll: true });
          }
        });
      }
    }
    if (changedProperties.has("_leave") && this._leave) {
      requestAnimationFrame(() => {
        const stay = this.shadowRoot.querySelector(".leave .stay");
        if (stay) {
          stay.focus();
        }
      });
    }
  }
}

globalThis.customElements.define(HAXCMSSiteAdmin.tag, HAXCMSSiteAdmin);
export { HAXCMSSiteAdmin };
