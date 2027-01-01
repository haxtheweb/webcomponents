/**
 * Copyright 2022 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html } from "lit";
import "@haxtheweb/haxcms-elements/lib/core/ui/app-hax-user-menu-toggle.js";
import { toJS, autorun } from "mobx";
import { safeNavigateHref } from "@haxtheweb/utils/lib/sanitize.js";
import {
  PREFERENCE_EVENT,
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import {
  WORKBENCH_LANGUAGE_KEY,
  applyWorkbenchLanguage,
} from "./lib/v2/workbench-language.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { store } from "./lib/v2/AppHaxStore.js";
import "./lib/v2/app-hax-attention.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { AppHaxAPI } from "./lib/v2/AppHaxBackendAPI.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import {
  gogglesContributeOption,
  gogglesShortcutOptions,
} from "@haxtheweb/hax-network-bar/lib/hax-goggles-contribute.js";
import {
  defineCommunityOptions,
  HAX_COMMUNITY_PRIORITY,
  HAX_COMMUNITY_CONTEXT,
} from "@haxtheweb/hax-body/lib/hax-community.js";
import "@haxtheweb/super-daemon/lib/super-daemon-search.js";
import {
  defineDashboardPrograms,
  defineImporterPrograms,
  defineSiteOptionPrograms,
  goToSiteRows,
  dragTypeLabel,
  dragTypeMakesSite,
  FILE_DROP_PROGRAM,
} from "./lib/v2/app-hax-dashboard-programs.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import { ResponsiveUtilityBehaviors } from "@haxtheweb/responsive-utility/lib/responsive-utility-behaviors.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "./lib/v2/AppHaxRouter.js";
import "@haxtheweb/haxcms-elements/lib/core/ui/app-hax-top-bar.js";
import "./lib/v2/app-hax-use-case.js";
import "./lib/v2/app-hax-use-case-filter.js";
import "./lib/v2/app-hax-search-results.js";
import "@haxtheweb/haxcms-elements/lib/core/ui/app-hax-user-menu.js";
import "@haxtheweb/haxcms-elements/lib/core/ui/hax-future-traveler-mark.js";
import { HAX_TRAVELER_ERA_EVENT } from "@haxtheweb/hax-network-bar/lib/hax-traveler-era.js";
import "@haxtheweb/hax-network-bar/lib/hax-workbench-mark.js";
import { trimSlashes } from "@haxtheweb/utils/lib/safe-html.js";
import { settleOnce } from "@haxtheweb/utils/lib/events.js";
import { keepFocus } from "@haxtheweb/utils/lib/focus-keeper.js";
import { siteAdminDockedModalStyles } from "@haxtheweb/haxcms-elements/lib/core/admin/site-admin-sections.js";
import {
  handleDockedMerlinRow,
  guardDockedAdminLeave,
  isDockedAdminOpen,
  closeDockedAdmin,
} from "@haxtheweb/haxcms-elements/lib/core/admin/docked-admin.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import {
  onNavigationIntent,
  requestedPreload,
  speculate,
} from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSNavigationPreload.js";
import {
  HaxUiAdminTokens,
  HaxUiDarkChromeDeclarations,
  HAX_UI_DARK_CHROME,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiDialogFrame } from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";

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

/** the device asks for dark */
function deviceIsDark() {
  return !!(
    globalThis.matchMedia &&
    globalThis.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function soundToggle() {
  store.soundStatus = !toJS(store.soundStatus);
  writePreference("hax.sound", toJS(store.soundStatus));
  store.appEl.playSound("click");
}

const SYSTEM_SETTINGS_PANELS = {
  status: {
    label: "Status",
    tKey: "statusPanel",
    icon: "hax:admin-check",
    route: "status",
  },
  skeletons: {
    label: "Kits",
    tKey: "skeletonsPanel",
    icon: "hax:admin-structure",
    route: "skeletons",
  },
  plugins: {
    label: "Plugins",
    tKey: "pluginsPanel",
    icon: "hax:admin-components",
    route: "plugins",
  },
  suppliers: {
    label: "Suppliers",
    tKey: "suppliersPanel",
    icon: "hax:admin-community",
    route: "suppliers",
  },
  themes: {
    label: "Themes",
    tKey: "themesPanel",
    icon: "hax:admin-theme",
    route: "themes",
  },
  blocks: {
    label: "Blocks",
    tKey: "blocks",
    icon: "hax:admin-blocks",
    route: "blocks",
  },
  media: {
    label: "Media",
    tKey: "media",
    icon: "hax:admin-media",
    route: "media",
  },
  configuration: {
    label: "Configuration",
    tKey: "configurationPanel",
    icon: "hax:admin-details",
    route: "configuration",
  },
  mail: {
    label: "Email",
    tKey: "mailPanel",
    icon: "hax:admin-mail",
    route: "email",
  },
  schedules: {
    label: "Scheduled jobs",
    tKey: "schedulesPanel",
    icon: "hax:admin-history",
    route: "scheduled-jobs",
  },
};

// "dashboard" was the launcher; old links to it now open Status
const SYSTEM_SETTINGS_ROUTE_ALIASES = {
  dashboard: "status",
  status: "status",
  skeletons: "skeletons",
  themes: "themes",
  blocks: "blocks",
  plugins: "plugins",
  extend: "plugins",
  suppliers: "suppliers",
  // API keys moved to each plugin's own settings
  integrations: "plugins",
  media: "media",
  configuration: "configuration",
  mail: "mail",
  email: "mail",
  schedules: "schedules",
  "scheduled-jobs": "schedules",
  // CSS and JS are written per site, with the custom-code plugin
  "custom-code": "plugins",
  "js-css": "plugins",
};

export class AppHax extends I18NMixin(ResponsiveUtilityBehaviors(DDD)) {
  static get tag() {
    return "app-hax";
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
   * My Settings: what HAX keeps about the person, Character (their
   * avatar), Privacy (third-party services) and Saved on this browser
   * (every remembered setting, to clear); loaded on first use
   * @param {string} [view] "character" (default), "privacy" or "saved"
   */
  async openMySettings(view = "character") {
    const { openMySettings } =
      await import("@haxtheweb/haxcms-elements/lib/core/ui/haxcms-my-settings.js");
    return openMySettings(this, {
      title: this.t.mySettings,
      view: view,
      userName: this.userName,
      saveLabel: this.t.save,
      cancelLabel: this.t.cancel,
    });
  }

  /**
   * The getting started tour: five happy stops through what HAX does, with
   * the person's own character in every scene. Its code loads the first
   * time it opens.
   * @param {boolean} quiet open without the opening sound (the automatic
   *   first showing, before the person has done anything on the page)
   */
  async openGettingStarted(quiet = false) {
    await import("./lib/v2/app-hax-getting-started.js");
    let tour = this.shadowRoot.querySelector("app-hax-getting-started");
    if (!tour) {
      tour = globalThis.document.createElement("app-hax-getting-started");
      this.shadowRoot.appendChild(tour);
    }
    tour.openTour(0, quiet);
    return tour;
  }

  /** the What's New / tips dialog; its code loads the first time it opens */
  async _whatsNewDialog() {
    await import("./lib/v2/app-hax-whats-new.js");
    let dialog = this.shadowRoot.querySelector("app-hax-whats-new");
    if (!dialog) {
      dialog = globalThis.document.createElement("app-hax-whats-new");
      this.shadowRoot.appendChild(dialog);
    }
    return dialog;
  }

  /**
   * What's New (haxtheweb/issues#3172): the newest release's entries with a
   * picture, one at a time. Opened by the release welcome in the bell and
   * by Search and commands (even after the welcome is dismissed), never on
   * its own.
   * @param {string} [uuid] the entry to open at
   */
  async openWhatsNew(uuid = "") {
    const dialog = await this._whatsNewDialog();
    await dialog.openWhatsNew(typeof uuid === "string" ? uuid : "");
    return dialog;
  }

  /**
   * Tips (haxtheweb/issues#3172): today's tip (or the one asked for) first,
   * then the rest of the pool. Opened by the tip of the day in the bell and
   * by Search and commands.
   * @param {string} [uuid] the tip to open at
   */
  async openTips(uuid = "") {
    const dialog = await this._whatsNewDialog();
    await dialog.openTips(typeof uuid === "string" ? uuid : "");
    return dialog;
  }

  /**
   * Show the tour once to everyone who has not seen it, new or returning,
   * when nothing else was asked for in the address (a shared design browser,
   * site name, admin link or a Kit's create dialog opens that instead)
   */
  async _maybeShowGettingStarted() {
    if (this.__gettingStartedChecked || !this.isConnected || this.singleSite) {
      return;
    }
    this.__gettingStartedChecked = true;
    const { hasSeenGettingStarted, addressAsksForSomething } =
      await import("./lib/v2/app-hax-getting-started.js");
    if (addressAsksForSomething(globalThis.location.search)) {
      return;
    }
    if (!hasSeenGettingStarted(store.user.name)) {
      this.openGettingStarted(true);
    }
  }

  _openExternalLink(link) {
    globalThis.open(link, "_blank");
  }

  /**
   * Merlin's "Contribute with the goggles": put them on (or take them off)
   * over the dashboard. Their code loads the first time.
   */
  async contributeWithGoggles() {
    const { toggleGoggles } =
      await import("@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles-site.js");
    return toggleGoggles();
  }

  /**
   * Merlin's Community shortcuts ("Report an issue"): the goggles on with
   * `lens`, and the Flag form on `kind` of report.
   */
  async reportWithGoggles(lens, kind) {
    const { putOnGoggles } =
      await import("@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles-site.js");
    return putOnGoggles(lens, kind);
  }

  playSound(sound = "coin2") {
    return new Promise((resolve) => {
      if (store.soundStatus && store.appReady) {
        // the Future Traveler's era plays it (goggles on or off), today
        // included, which plays his own sounds; resolves when it ends
        import("@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles-eras.js")
          .then((m) => {
            const lasts = m.playHaxSound(sound);
            setTimeout(resolve, lasts > 0 ? lasts : 0);
          })
          .catch(() => resolve());
      } else {
        resolve();
      }
    });
  }

  /**
   * A token refresh just failed so force to login prompt / state
   */
  _tokenRefreshFailed(_e) {
    this._logoutThenReload();
  }

  /**
   * End the session through jwt-login and reload once the server has
   * answered the logout, so the refresh cookie is really gone before the
   * dashboard rehydrates (haxtheweb/issues#3209 item 5). Falls back to a
   * timed reload if no jwt-login-logout-complete arrives (cross-domain
   * logout urls navigate away instead).
   */
  _logoutThenReload() {
    if (this.__logoutReloadPending) {
      return;
    }
    this.__logoutReloadPending = true;
    settleOnce("jwt-login-logout-complete", 5000, () => this.reset(true));
    this._jwtLogout();
  }

  /**
   * End the session through jwt-login without a redirect; the reload is
   * handled here
   */
  _jwtLogout() {
    globalThis.dispatchEvent(
      new CustomEvent("jwt-login-logout", {
        composed: true,
        bubbles: true,
        cancelable: false,
        detail: { redirect: false },
      }),
    );
  }

  connectedCallback() {
    super.connectedCallback();
    // the workbench is in the language picked in My Settings, else the
    // browser's; a pick (or clearing it) shows right away
    applyWorkbenchLanguage();
    globalThis.addEventListener(
      PREFERENCE_EVENT,
      (e) => {
        if (e.detail && e.detail.key === WORKBENCH_LANGUAGE_KEY) {
          applyWorkbenchLanguage();
        }
      },
      { signal: this.windowControllers.signal },
    );
    // archiving or restoring a site redraws its card: focus goes to what
    // is left near it (haxtheweb/issues#3559 S16)
    if (!this.__releaseFocus) {
      this.__releaseFocus = keepFocus(() =>
        this.shadowRoot
          ? this.shadowRoot.querySelector("app-hax-top-bar, app-hax-search-bar")
          : null,
      );
    }
    // first visit for this person: the getting started tour, once
    this.__gettingStartedDispose = autorun(() => {
      const ready = toJS(store.appReady);
      const loggedIn = toJS(store.isLoggedIn);
      const name = toJS(store.user.name);
      if (ready && loggedIn && name) {
        // after the loading screen has dissolved
        setTimeout(() => this._maybeShowGettingStarted(), 900);
      }
    });
    // Merlin sits above the admin dialog and the bar, on the layer a site's
    // base.css gives it (the dashboard does not load base.css); a value the
    // page already set wins
    if (
      SuperDaemonInstance &&
      SuperDaemonInstance.style &&
      !globalThis
        .getComputedStyle(SuperDaemonInstance)
        .getPropertyValue("--simple-modal-z-index")
        .trim()
    ) {
      SuperDaemonInstance.style.setProperty(
        "--simple-modal-z-index",
        "100000002",
      );
    }
    // Search and commands wears the same dark chrome as the bar it opens
    // from, here as in a site (haxcms-site-editor-ui _syncMerlinPopover)
    if (SuperDaemonInstance && SuperDaemonInstance.style) {
      Object.keys(HAX_UI_DARK_CHROME).forEach((name) => {
        SuperDaemonInstance.style.setProperty(name, HAX_UI_DARK_CHROME[name]);
      });
    }
    globalThis
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", darkToggle, {
        signal: this.windowControllers.signal,
      });
    globalThis.addEventListener("jwt-logged-in", this._jwtLoggedIn.bind(this), {
      signal: this.windowControllers.signal,
    });
    // the Future Traveler arriving in another era plays it, here as on a site
    globalThis.addEventListener(
      HAX_TRAVELER_ERA_EVENT,
      (e) => {
        // a change made in another tab or frame played there already
        if (!e.detail || e.detail.source !== "storage") {
          this.playSound("travel");
        }
      },
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "jwt-login-refresh-error",
      this._tokenRefreshFailed.bind(this),
      { signal: this.windowControllers.signal },
    );

    // Ensure Merlin doesn't leave the dashboard in a scroll-locked state after it closes
    globalThis.addEventListener(
      "super-daemon-close",
      this._handleSuperDaemonClose.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "popstate",
      this._adminRoutePopState.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
    // everything that asks for a HAX sound (Merlin, confirms, System
    // Settings, the character builder) plays on the workbench too
    globalThis.addEventListener(
      "playaudio",
      (e) => {
        if (e.detail && e.detail.sound) {
          this.playSound(e.detail.sound);
        }
      },
      { signal: this.windowControllers.signal },
    );
    // a dialog closing gets the quiet close sound (only one that was open:
    // simple-modal also reports closed when it first renders)
    globalThis.addEventListener(
      "simple-modal-opened",
      () => {
        this.__modalOpenForSound = true;
      },
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "simple-modal-closed",
      this._simpleModalClosed.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "haxcms-system-settings-panel-changed",
      this._systemSettingsPanelChanged.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "simple-modal-breadcrumb-click",
      this._simpleModalBreadcrumbClick.bind(this),
      { signal: this.windowControllers.signal },
    );
    // System Settings docks below the bar, as Site Settings does in a site
    globalThis.addEventListener(
      "simple-modal-opened",
      this._syncAdminDocked.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "simple-modal-show",
      this._queueSyncAdminDocked.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "super-daemon-row-selected",
      this._merlinRowSelectedWhileDocked.bind(this),
      { signal: this.windowControllers.signal },
    );
    // typing the Konami code unlocks the cheat programs here as in a site
    globalThis.addEventListener(
      "super-daemon-konami-code",
      this._konamiCodeActivated.bind(this),
      { signal: this.windowControllers.signal },
    );
    // a file dropped anywhere on the dashboard goes to Merlin. Capture
    // phase: user-scaffold's window drop listener stops the event from
    // reaching any listener after it
    const dragOptions = {
      signal: this.windowControllers.signal,
      capture: true,
    };
    globalThis.addEventListener(
      "dragenter",
      this._fileDragEnter.bind(this),
      dragOptions,
    );
    globalThis.addEventListener(
      "dragover",
      this._fileDragOver.bind(this),
      dragOptions,
    );
    globalThis.addEventListener(
      "dragleave",
      this._fileDragLeave.bind(this),
      dragOptions,
    );
    globalThis.addEventListener("drop", this._fileDrop.bind(this), dragOptions);
    // a drag that starts on the page (a screenshot, a card) is not a file
    // coming in from the desktop, even though the browser lists an image
    // drag as "Files"; it never wakes the drop veil
    globalThis.addEventListener(
      "dragstart",
      () => {
        this.__pageDrag = true;
      },
      dragOptions,
    );
    globalThis.addEventListener(
      "dragend",
      (e) => {
        this.__pageDrag = false;
        this._resetFileDrag(e);
      },
      dragOptions,
    );
  }

  goToLocation(location) {
    // security (JS-URL): validate scheme before navigation; block javascript:/data:/vbscript:
    globalThis.location = safeNavigateHref(location);
  }

  disconnectedCallback() {
    if (this.__releaseFocus) {
      this.__releaseFocus();
      this.__releaseFocus = null;
    }
    if (this.__navigationIntentDispose) {
      this.__navigationIntentDispose();
      this.__navigationIntentDispose = null;
    }
    if (this.__gettingStartedDispose) {
      this.__gettingStartedDispose();
      this.__gettingStartedDispose = null;
    }
    this.windowControllers.abort();
    super.disconnectedCallback();
  }

  constructor() {
    super();
    this.rpgWalk = false;
    this.unlockTerrible = false;
    this.__loginModalOpen = false;
    this.t = this.t || {};

    this.t = {
      ...this.t,
      selectPage: "Select page",
      listMySites: "List my sites",
      cancel: "Cancel",
      editDetails: "Page details",
      add: "Add",
      editSettings: "Edit settings",
      source: "Source",
      viewSource: "View source",
      findMedia: "Find media",
      undo: "Undo",
      redo: "Redo",
      media: "Media",
      outline: "Outline",
      blocks: "Blocks",
      addBlock: "Add block",
      addPage: "Add page",
      addChildPage: "Add child page",
      clonePage: "Clone page",
      delete: "Delete page",
      siteSettings: "Site Settings",
      close: "Close",
      edit: "Edit",
      configureBlock: "Configure block",
      configure: "Configure",
      save: "Save",
      home: "Home",
      startNewJourney: "Start new journey",
      newJourney: "New Journey",
      accountInfo: "Account Info",
      outlineDesigner: "Site Outline",
      pageOutline: "Structure",
      more: "More",
      siteActions: "Site actions",
      insights: "Insights",
      merlin: "Search and commands",
      summonMerlin: "Open search and commands",
      logOut: "Log out",
      menu: "Menu",
      showMore: "More",
      userAccess: "User Access",
      statusPanel: "Status",
      skeletonsPanel: "Kits",
      pluginsPanel: "Plugins",
      suppliersPanel: "Suppliers",
      themesPanel: "Themes",
      configurationPanel: "Configuration",
      mailPanel: "Email",
      schedulesPanel: "Scheduled jobs",
      unlockHiddenFeatures: "Unlock hidden features",
      showTerribleThemes: "Show terrible themes",
      showHiddenTemplates: "Show hidden Kits",
      cheatCodes: "Cheat codes (↑↑↓↓←→←→ B A)",
      cheatCodesDescription:
        "Unlock silly extras. Or type up up down down left right left right B A anywhere, even with search open.",
      cheatCodesUnlocked:
        "🎮 Cheat codes unlocked! Check search and commands for new programs.",
      failedToUnlockCheatCodes: "🎮 Failed to unlock cheat codes",
      goToSite: "Go to site",
      systemSettings: "System Settings",
      gettingStartedTour: "Getting started tour",
      whatsNew: "What's new",
      tipOfTheDay: "Tip of the day",
      mySettings: "My Settings",
      joinHaxCommunity: "Join HAX community",
      userTutorials: "User Tutorials",
      gogglesContribute: "Contribute with the goggles",
      gogglesContributeAbout:
        "Put on the goggles to learn how HAX is made and help make it better: X-ray any piece to see the code behind it, see who built it, report a bug or an idea with a screenshot pointed right at it, fix a translation in your language, and find the open issues for what is in front of you.",
      gogglesProjectLinks: "More about the project",
      gogglesLinkLab: "HAX Lab: how to get involved",
      gogglesLinkPraw: "PRAW: the people, ideas and stories behind HAX",
      gogglesLinkLearn: "Learn HAX: tutorials",
      gogglesLinkCode: "HAX on GitHub: the code",
      gogglesReportIssue: "Community: Report an issue",
      gogglesReportIssueAbout:
        "Put on the goggles with Flag, click the piece that is broken and fill in what happened. Submit opens a GitHub issue already filled in, screenshot and all.",
      gogglesRequestFeature: "Community: Request a feature",
      gogglesRequestFeatureAbout:
        "Put on the goggles with Flag, click the piece you want more from and say what you wish it did. Submit opens a GitHub issue already filled in.",
      gogglesReportDocs: "Community: Report confusing help or docs",
      gogglesReportDocsAbout:
        "Put on the goggles with Flag, click the piece that confused you and say what was unclear. Submit opens a GitHub issue already filled in.",
      gogglesReportA11y: "Community: Report an accessibility problem",
      gogglesReportA11yAbout:
        "Put on the goggles with Flag, click the piece you could not use and say how you were trying to use it. Submit opens a GitHub issue already filled in.",
      gogglesSuggestTemplate: "Community: Suggest a template",
      gogglesSuggestTemplateAbout:
        "Put on the goggles with Flag, click the piece you'd like to reuse and say what it's for. Submit opens a GitHub issue with its HTML and a screenshot, so it can become a template anyone can insert.",
      gogglesReportTranslation: "Community: Report a translation problem",
      gogglesReportTranslationAbout:
        "Put on the goggles with Translate, click the words that are wrong in your language and give the right ones. Submit opens a GitHub issue already filled in.",
      // no longer in Merlin (reports come in through the goggles); kept
      // until the nightly translations drop them from every locale
      // (translated files may not have keys en lacks)
      haxTeachingExcellence: "HAX Teaching Excellence",
      bugIssue: "Bug / issue",
      ideaFeatureRequest: "Idea / Feature request",
      pageMissBurns: "the page miss.. it burns!!!",
      scaredOfTheDark: "Dark mode on",
      sunnyDayItIs: "Light mode on",
      haxFutureTraveler: "HAX Future Traveler",
      soundOffHello: "Sound off.. hey! HELLO!?!",
      canHearMeNow: "You can hear me now? Good.",
      terribleThemesUnlocked:
        "Enjoy these early 2000s table based layouts. May they remind you how never to web, again.",
      hiddenTemplatesRevealed:
        "Hidden Kits revealed. With great power comes great questionable design decisions.",
      allFeaturesUnlocked:
        "Unbelievable! You, (Subject Name), must be the pride of (Subject Hometown). Enjoy all locked features as a boon!",
      loginToHax: "Login to HAX",
      systemSettingsNotAvailableHaxiam:
        "System settings are not available in HAXiam deployments.",
      unableToLoadSystemSettings: "Unable to load system settings UI",
      user: "User",
      searchOrDropAFile: "Search or drop a file",
      dropTypeToMakeSite: "Drop {type} to make a site",
      dropFileForOptions: "Drop a file to see what HAX can do with it",
      dropToMakeSiteFromType: "Drop to make a site from this {type} file",
      dropFileToSeeOptions: "Drop the file to see what HAX can do with it",
      dropAnywhere: "Drop anywhere on the dashboard, or on the search bar.",
      makeSiteFromAFile: "Make a site from a file",
      makeSiteFromAFileEllipsis: "Make a site from a file…",
      pickWhatToDoWithFile: "Pick what to do with this file",
      createSiteFromFile: "Create a site from {name}",
      chooseDifferentFile: "Choose a different file…",
      chooseFileDescription:
        "Opens your file picker. Sites can be made from .docx, .odt, .pdf, .pptx, .odp, .xlsx, .ods, .md, .txt, .html and .htm files.",
      noImporterForType: "HAX can't make a site from a {type} file.",
      noImporterForFile: "HAX can't make a site from this file.",
      supportedFileTypes:
        "Sites can be made from .docx, .odt, .pdf, .pptx, .odp, .xlsx, .ods, .md, .txt, .html or .htm",
      seeEveryImportOption: "See every import option",
      importFromUrlInstead: "Import from a link instead…",
      createSiteFromTemplate: "Create a site from a Kit…",
      createSiteFromTemplateName: "Create a site from a Kit",
      createBlankSiteWithTheme: "Start from a blank Kit…",
      createBlankSiteWithThemeName: "Start from a blank Kit",
      importType: "Import {title}",
      importTypeEllipsis: "Import {title}…",
      importFromUrl: "Import from a URL…",
      importFromUrlName: "Import from a URL",
      importFromUrlPlaceholder: "Type or paste the URL of the site",
      importUrlAs: "Import {url} as {kind}",
      createSiteFromUrl: "Create a site from {url}",
      sortSitesBy: "Sort sites by…",
      sortSitesByName: "Sort sites by",
      copyASite: "Copy a site…",
      copyASiteName: "Copy a site",
      downloadASite: "Download a site…",
      downloadASiteName: "Download a site",
      archiveASite: "Archive a site…",
      archiveASiteName: "Archive a site",
      changeASiteAddress: "Change a site's address…",
      changeASiteAddressName: "Change a site's address",
      createTemplateFromSite: "Create a Kit from a site…",
      createTemplateFromSiteName: "Create a Kit from a site",
      manageUserAccess: "Manage user access to a site…",
      manageUserAccessName: "Manage user access",
      userMenuFor: "User menu for {name}",
      menuDreaming: "Dreaming",
      myWorkbench: "My Workbench",
      toggleSoundEffectsOff: "Toggle sound effects off",
      toggleSoundEffectsOn: "Toggle sound effects on",
      soundEffects: "Sound effects",
      // route text from AppHaxStore baseRoutes (see _translateRoute)
      welcomeBack: "Welcome back",
      letsGoOnAHaxJourney: "Let's go on a HAX Journey",
      search: "Search",
      discoverActiveAdventures: "Discover active adventures",
      searchSites: "Search sites",
      welcome: "Welcome",
      letsBuildSomethingAwesome: "Let's build something awesome!",
      notFoundStatement: "it's not you.. it's me",
      notFoundTitle: "FoUr Oh FoUr",
      nothingAtAddressBefore: "There is no site or page at",
      nothingAtAddressAfter:
        ". It may be mistyped, or the site may be archived. Your sites are below.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/app-hax.en.json", import.meta.url).href + "/../",
    });
    if (
      typeof globalThis.speechSynthesis !== "undefined" &&
      (globalThis.SpeechRecognition ||
        globalThis.webkitSpeechRecognition ||
        globalThis.mozSpeechRecognition ||
        globalThis.msSpeechRecognition ||
        globalThis.oSpeechRecognition)
    ) {
      SuperDaemonInstance.voiceSearch = true;
    }
    SuperDaemonInstance.icon = "hax:future-traveler-plain";
    SuperDaemonInstance.noBlocks = true;
    SuperDaemonInstance.appendContext("*");
    this._restoreMerlinAllowedCallback();

    // contribution helpers
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "unlockHiddenFeatures" },
      title: this.t.unlockHiddenFeatures,
      icon: "hax:hax2022",
      tags: ["Developer", "features", "hidden"],
      value: {
        target: this,
        method: "fireUnlocked",
        args: [],
      },
      eventName: "super-daemon-element-method",
      path: ">developer/hax/unlockAll",
      context: [">"],
    });

    // Expose terrible themes ("90s" themes) in the v2 template picker
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "showTerribleThemes" },
      title: this.t.showTerribleThemes,
      icon: "icons:warning",
      tags: ["Developer", "themes", "terrible"],
      value: {
        target: this,
        method: "fireTerrible",
        args: [],
      },
      eventName: "super-daemon-element-method",
      path: ">developer/hax/showTerribleThemes",
      context: [">"],
    });

    // Expose hidden themes / use cases in the v2 template picker
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "showHiddenTemplates" },
      title: this.t.showHiddenTemplates,
      icon: "icons:visibility",
      tags: ["Developer", "templates", "hidden"],
      value: {
        target: this,
        method: "fireHiddenTemplates",
        args: [],
      },
      eventName: "super-daemon-element-method",
      path: ">developer/hax/showHiddenTemplates",
      context: [">"],
    });
    // the Konami code, as in a site: listed last with the developer
    // commands so people know the silly extras exist on the workbench too
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "cheatCodes" },
      title: this.t.cheatCodes,
      icon: "hardware:videogame-asset",
      tags: ["Developer", "cheat", "konami", "secret", "fun", "silly"],
      eventName: "super-daemon-element-method",
      path: ">developer/cheat-codes",
      context: [">"],
      priority: 1000000,
      more: html`<span>${this.t.cheatCodesDescription}</span>`,
      value: {
        target: this,
        method: "_konamiCodeActivated",
        args: [],
      },
    });
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "goToSite" },
      title: this.t.goToSite,
      icon: "hax:hax2022",
      tags: ["Sites", "Administration", "change"],
      eventName: "super-daemon-run-program",
      path: "Sites/Go to",
      priority: -30,
      value: {
        name: "Go to site",
        program: async (input) => goToSiteRows(this, store, input),
      },
      context: ["*", "/"],
    });
    // the getting started tour, any time from Search and commands
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "gettingStartedTour" },
      title: this.t.gettingStartedTour,
      icon: "hax:future-traveler",
      tags: [
        "Dashboard",
        "tour",
        "help",
        "welcome",
        "getting started",
        "new",
        "learn",
      ],
      value: {
        target: this,
        method: "openGettingStarted",
        args: [],
      },
      eventName: "super-daemon-element-method",
      path: "Dashboard/Getting started tour",
      priority: -20,
      context: ["*", "/"],
    });
    // tips teach the system, so they rank above the tour
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "tipOfTheDay" },
      title: this.t.tipOfTheDay,
      icon: "icons:lightbulb-outline",
      tags: [
        "Dashboard",
        "tips",
        "tip",
        "did you know",
        "help",
        "learn",
        "random",
      ],
      value: {
        target: this,
        method: "openTips",
        args: [],
      },
      eventName: "super-daemon-element-method",
      path: "Dashboard/Tip of the day",
      priority: -25,
      context: ["*", "/"],
    });
    // What's New, the same as the release welcome in the bell
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "whatsNew" },
      title: this.t.whatsNew,
      icon: "icons:stars",
      tags: ["Dashboard", "new", "updates", "release", "help", "learn"],
      value: {
        target: this,
        method: "openWhatsNew",
        args: [],
      },
      eventName: "super-daemon-element-method",
      path: "Dashboard/What's new",
      priority: -19,
      context: ["*", "/"],
    });
    // what HAX keeps about the person on this browser: privacy choices and
    // every remembered setting, to see, change and clear
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "mySettings" },
      title: this.t.mySettings,
      icon: "hax:user-settings",
      tags: [
        "Dashboard",
        "settings",
        "my settings",
        "character",
        "avatar",
        "privacy",
        "consent",
        "browser",
        "preferences",
        "clear",
        "dark mode",
        "sound",
      ],
      value: {
        target: this,
        method: "openMySettings",
        args: ["character"],
      },
      eventName: "super-daemon-element-method",
      path: "Dashboard/My Settings",
      priority: -15,
      context: ["*", "/"],
    });
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "systemSettings" },
      title: this.t.systemSettings,
      icon: "icons:settings-applications",
      tags: ["Administration", "settings", "system", "dashboard"],
      value: {
        target: this,
        method: "openSystemSettingsFromMerlin",
        args: [],
      },
      eventName: "super-daemon-element-method",
      path: "Dashboard/System settings",
      priority: -10,
      context: ["system-settings"],
    });
    // community: contributing is the goggles; then Tutorials and the
    // Discord, shared with the editor (hax-body/lib/hax-community.js)
    if (!SuperDaemonInstance.__appHaxGoggles) {
      SuperDaemonInstance.__appHaxGoggles = true;
      SuperDaemonInstance.defineOption(
        gogglesContributeOption(this, {
          method: "contributeWithGoggles",
          priority: HAX_COMMUNITY_PRIORITY - 1,
          context: HAX_COMMUNITY_CONTEXT.slice(),
        }),
      );
      gogglesShortcutOptions(this, {
        method: "reportWithGoggles",
        priority: HAX_COMMUNITY_PRIORITY - 1,
        context: HAX_COMMUNITY_CONTEXT.slice(),
      }).forEach((o) => SuperDaemonInstance.defineOption(o));
    }
    defineCommunityOptions(SuperDaemonInstance, this);
    this.windowControllers = new AbortController();
    this.fileDragActive = false;
    this.fileDragType = "";
    this.__fileDragCounter = 0;
    this.__fileDragWatch = null;
    this.__dashboardProgramsDefined = false;
    // manage title when activeItem changes
    autorun(() => {
      const _mobx_val_0 = toJS(store.activeItem);
      Promise.resolve().then(() => {
        const item = this._translateRoute(_mobx_val_0);
        if (item && item.title) {
          store.setPageTitle(item.title);
        }
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.siteReady);
      Promise.resolve().then(() => {
        this.siteReady = _mobx_val_0;
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.badDevice);
      Promise.resolve().then(() => {
        const badDevice = _mobx_val_0;
        if (badDevice === false) {
          import("@haxtheweb/rpg-character/rpg-character.js");
        } else if (badDevice === true) {
          globalThis.document.body.classList.add("bad-device");
        }
      });
    });
    this.userMenuOpen = false;
    this.adminDocked = false;
    this.signInOpen = false;
    this.hasHeaderPre = false;
    this.hasHeaderPost = false;
    this.isHAXiamDeployment = false;
    this.__currentAdminRoutePath = null;
    this.__systemSettingsModalOpen = false;
    this.__systemSettingsActivePanel = "status";
    this.__systemSettingsDialog = null;
    this.courses = [];
    this.activeItem = {};
    this.phrases = {
      new: [
        "What's ya name?",
        "HAX to the moon",
        "Welcome to the Jungle",
        "We like to party",
        "Build something awesome",
        "Everything is awesome!",
        "Everything is cool",
        "When you're part of the team",
        "When you're living our dream",
        "Welcome to the up-side-down",
      ],
      return: [
        "Welcome back, take 2?",
        "That wasn't very long",
        "Stranger thiings have happened",
        "Student driven platform",
        "Faculty centered platform",
        "Instructional designer influenced platform",
        "Free, Open, Community driven",
        "One brick at a time..",
        "Sup?",
        "You again? Awesome!",
        "Let's do this",
        "There can only be one ring...",
        "There is another",
        "Fancy that, I love HAX and you show up",
      ],
    };
    this.isNewUser = null;
    this.basePath = "/";
    // the address of the one site of a HAXcms that holds one: this page is
    // then only where its System Settings are (haxtheweb/issues#2910)
    this.singleSite = "";
    this.searchTerm = "";
    this.appMode = "";
    this.soundIcon = "";
    // full on store that does the heavy lifting
    this.store = store;
    // centralized sound source to not flood sounds when playing
    this.sound = typeof Audio !== "undefined" ? new Audio() : null;
    // @todo need this from app deploy itself
    autorun(() => {
      const _mobx_val_0 = toJS(store.isNewUser);
      const _mobx_val_1 = toJS(store.appMode);
      const _mobx_val_2 = toJS(store.appMode);
      Promise.resolve().then(() => {
        this.isNewUser = _mobx_val_0;
        if (
          this.isNewUser &&
          _mobx_val_1 !== "create" &&
          _mobx_val_2 !== "404"
        ) {
          store.appMode = "create";
          setTimeout(() => {
            store.createSiteSteps = true;
          }, 0);
        }
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.user.name);
      const _mobx_val_1 = toJS(store.user.avatarCode);
      Promise.resolve().then(() => {
        this.userName = _mobx_val_0;
        this.userAvatarCode = _mobx_val_1 || "";
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.appMode);
      Promise.resolve().then(() => {
        this.appMode = _mobx_val_0;
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.searchTerm);
      Promise.resolve().then(() => {
        this.searchTerm = _mobx_val_0;
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.appSettings);
      Promise.resolve().then(() => {
        const appSettings = _mobx_val_0;
        this.isHAXiamDeployment = this._isHAXiamDeployment(appSettings);
        this._syncSystemSettingsMerlinContext(appSettings);
      });
    });

    /**
     * When location changes update activeItem / mode of app
     */
    autorun(async () => {
      const location = toJS(store.location);
      if (location && location.route) {
        // verify this is a step vs other operations
        if (!location.route.step) {
          // support external site links
          if (location.route.slug) {
            this.reset();
            setTimeout(() => {
              // security (JS-URL): validate scheme before navigation; block javascript:/data:/vbscript:
              globalThis.location = safeNavigateHref(location.route.slug);
            }, 0);
          }
          // page miss is high check too
          else if (location.route.name === "404") {
            store.createSiteSteps = false;
            store.appMode = "404";
            setTimeout(() => {
              store.toast(this.t.pageMissBurns, 3000, {
                fire: true,
                walking: true,
              });
            }, 500);
          }
          // then home / landing page which is default expectation
          // "welcome" is the dashboard root ("/") route; treat it as home so
          // popstate back to the dashboard from a site actually repaints
          // (without this, Back to "/" updates the URL but appMode never
          // changes so the view never re-renders).
          else if (
            location.route.name === "home" ||
            location.route.name === "welcome" ||
            location.route.name === "search"
          ) {
            store.appMode = "home";
            store.createSiteSteps = false;
          } else {
            //console.warn(location.route);
          }
        } else {
          // we have a "step" based operation
          store.appMode = "create";
          store.createSiteSteps = true;
        }
      }
    });

    autorun(() => {
      const _mobx_val_0 = toJS(store.routes[0]);
      Promise.resolve().then(() => {
        if (store.routes.length > 0 && store.location === null) {
          store.location = _mobx_val_0;
        }
      });
    });
    // manage dark mode
    // only set this initially if we don't have an app state of our own
    if (readPreference("hax.darkMode", null) === null) {
      store.darkMode = globalThis.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
    }
    let announced;
    autorun(() => {
      const _mobx_val_0 = toJS(store.darkMode);
      const _mobx_val_1 = toJS(store.darkMode);
      // only a change is worth a message, not the mode the page opens in
      // (haxtheweb/issues#3559 S70)
      const changed = announced !== undefined && announced !== _mobx_val_1;
      announced = _mobx_val_1;
      Promise.resolve().then(() => {
        // following the device is not a saved choice: only a mode that
        // differs from the device, or a choice already saved, is written,
        // so Saved on this browser lists dark mode only once the person
        // picked it (haxtheweb/issues#3542 C12)
        if (
          readPreference("hax.darkMode", null) !== null ||
          _mobx_val_0 !== deviceIsDark()
        ) {
          writePreference("hax.darkMode", _mobx_val_0);
        }
        requestAnimationFrame(() => {
          if (_mobx_val_1) {
            globalThis.document.body.classList.add("dark-mode");
            globalThis.document.body.classList.remove("light-mode");
            if (changed) {
              store.toast(this.t.scaredOfTheDark, 2000, { fire: true });
            }
            this.dark = true;
            SuperDaemonInstance.dark = true;
            SuperDaemonInstance.toastInstance.darkMode = true;
          } else {
            globalThis.document.body.classList.remove("dark-mode");
            globalThis.document.body.classList.add("light-mode");
            if (changed) {
              store.toast(this.t.sunnyDayItIs, 2000, { hat: "random" });
            }
            this.dark = false;
            SuperDaemonInstance.dark = false;
            SuperDaemonInstance.toastInstance.darkMode = false;
          }
        });
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.appMode);
      Promise.resolve().then(() => {
        const mode = _mobx_val_0;
        if (mode) {
          globalThis.document.body.classList.remove("app-hax-search");
          globalThis.document.body.classList.remove("app-hax-create");
          globalThis.document.body.classList.remove("app-hax-404");
          globalThis.document.body.classList.remove("app-hax-home");
          globalThis.document.body.classList.add(`app-hax-${mode}`);
        }
      });
    });
  }

  static get properties() {
    return {
      ...super.properties,
      rpgWalk: { type: Boolean },
      unlockTerrible: { type: Boolean },
      courses: { type: Array },
      userName: { type: String },
      userAvatarCode: { type: String },
      activeItem: { type: Object },
      soundIcon: { type: String },
      searchTerm: { type: String },
      appMode: { type: String }, // minor context of what we're doing in the app for rendering
      isNewUser: { type: Boolean },
      phrases: { type: Object },
      userMenuOpen: { type: Boolean }, // leave here to ensure hat change and sound effects happen
      isHAXiamDeployment: { type: Boolean, attribute: "is-haxiam-deployment" },
      hasHeaderPre: {
        type: Boolean,
        reflect: true,
        attribute: "has-header-pre",
      },
      hasHeaderPost: {
        type: Boolean,
        reflect: true,
        attribute: "has-header-post",
      },
      siteReady: { type: Boolean },
      /**
       * System Settings is open, docked below the bar. The bar stays
       * usable; the dashboard behind the dialog is inert.
       */
      adminDocked: {
        type: Boolean,
        reflect: true,
        attribute: "admin-docked",
      },
      /** The sign-in dialog is open: everything behind it is inert. */
      signInOpen: { type: Boolean, attribute: false },
      basePath: { type: String, attribute: "base-path" },
      singleSite: { type: String, attribute: "single-site" },
      token: { type: String },
      /**
       * A file is being dragged over the dashboard: Merlin's field and the
       * drop area say what dropping it will do.
       */
      fileDragActive: { type: Boolean, reflect: true, attribute: "file-drag" },
      fileDragType: { type: String, attribute: false },
    };
  }

  reset(reload = false, logout = false) {
    // localStorage possible to be blocked by permission of system
    try {
      globalThis.localStorage.removeItem("app-hax-step");
      globalThis.localStorage.removeItem("app-hax-site");

      // If logout is requested, clear JWT and let the logout finish before
      // any reload
      if (logout) {
        globalThis.localStorage.removeItem("jwt");
        store.jwt = null;
        if (reload) {
          this._logoutThenReload();
          return;
        }
        this._jwtLogout();
      }

      if (reload) {
        // should always be a base tag for a SPA but just checking
        if (document.querySelector("base")) {
          globalThis.location = globalThis.document.querySelector("base").href;
        } else {
          globalThis.location.reload();
        }
      }
    } catch {
      //console.warn(e);
    }
  }
  fireTerrible() {
    this.unlockTerrible = true;
    // Ensure v2 template picker includes terrible themes
    store.showTerribleTemplates = true;
    store.appEl.playSound("coin").then(() => {
      store.appEl.playSound("coin2").then(() => {
        store.appEl.playSound("success").then(() => {
          SuperDaemonInstance.merlinSpeak(this.t.terribleThemesUnlocked);
        });
      });
    });
  }

  fireHiddenTemplates() {
    // Expose hidden themes / use cases in v2 template picker
    store.showHiddenTemplates = true;
    store.appEl.playSound("success").then(() => {
      SuperDaemonInstance.merlinSpeak(this.t.hiddenTemplatesRevealed);
    });
  }
  /**
   * The Konami code (typed, or the Cheat codes command): load the same
   * cheat programs the site editor has into Search and commands, once
   */
  async _konamiCodeActivated() {
    if (this.__cheatCodesLoaded) {
      return;
    }
    this.__cheatCodesLoaded = true;
    try {
      const cheats =
        await import("@haxtheweb/haxcms-elements/lib/core/haxcms-cheat-codes.js");
      cheats.addCheatCodeMethods(this, SuperDaemonInstance);
      cheats.defineCheatCodes(this, SuperDaemonInstance);
      store.toast(this.t.cheatCodesUnlocked);
      // reopen already filtered to the cheats, which live in the
      // developer (>) commands
      SuperDaemonInstance.close();
      this._openDashboardMerlin("cheat", ">");
    } catch (error) {
      this.__cheatCodesLoaded = false;
      console.error(error);
      store.toast(this.t.failedToUnlockCheatCodes);
    }
  }

  fireUnlocked() {
    store.appEl.playSound("coin").then(() => {
      store.appEl.playSound("coin2").then(() => {
        store.appEl.playSound("success").then(() => {
          SuperDaemonInstance.merlinSpeak(this.t.allFeaturesUnlocked);
        });
      });
    });
  }

  logout() {
    this.closeMenu();
    // reset login modal flag on logout so user can log in again
    this.__loginModalOpen = false;
    this._logoutThenReload();
  }
  // only care about logouts
  _jwtLoggedIn(_e) {
    // Note: we do NOT reset __loginModalOpen on successful login
    // The flag stays true to prevent the autorun from triggering login() again
    // It only resets on logout when we actually want to show the login modal again
  }

  login() {
    // prevent multiple login modals from being created
    if (this.__loginModalOpen) {
      return;
    }
    this.__loginModalOpen = true;
    import("./lib/v2/app-hax-site-login.js").then(() => {
      const p = globalThis.document.createElement("app-hax-site-login");
      if (this.querySelector('[slot="externalproviders"]')) {
        const cloneSlot = this.querySelector(
          '[slot="externalproviders"]',
        ).cloneNode(true);
        p.appendChild(cloneSlot);
      }
      import("@haxtheweb/simple-modal/simple-modal.js").then(() => {
        setTimeout(() => {
          // signed in while the dialog was loading: there is nothing to block
          this.signInOpen = this.__loginModalOpen;
          this.dispatchEvent(
            new CustomEvent("simple-modal-show", {
              bubbles: true,
              cancelable: true,
              composed: true,
              detail: {
                title: this.t.loginToHax,
                // with an icon the title uses the titlebar size (16px),
                // not the page's h3 size
                titleIcon: HaxUiAdminIcons.key,
                elements: { content: p },
                modal: true,
                // the HAX UI dialog frame; only its size is its own
                styles: {
                  ...HaxUiDialogFrame,
                  "--simple-modal-content-padding": "0",
                  "--simple-modal-width": "90vw",
                  "--simple-modal-max-width": "420px",
                  "--simple-modal-min-width": "300px",
                  "--simple-modal-z-index": "10000",
                  "--simple-modal-height": "auto",
                  "--simple-modal-min-height": "0",
                  "--simple-modal-max-height": "80vh",
                },
              },
            }),
          );
        }, 0);
      });
    });
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      css`
        /* an address with nothing at it: say so above the sites */
        .not-found {
          max-width: 1350px;
          margin: var(--ddd-spacing-4, 16px) auto 0;
          padding: var(--ddd-spacing-3, 12px) var(--ddd-spacing-4, 16px);
          border: 1px solid var(--hax-ui-warning);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-warning-soft);
          color: var(--hax-ui-text);
          font-size: var(--ddd-font-size-4xs, 16px);
          line-height: 1.5;
          overflow-wrap: anywhere;
        }
        .single-site {
          margin: var(--ddd-spacing-10, 40px) 0 0;
          text-align: center;
        }
        .single-site a {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          min-height: 44px;
          padding: 0 var(--ddd-spacing-5, 20px);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font-size: var(--ddd-font-size-4xs, 16px);
          font-weight: var(--ddd-font-weight-bold, 700);
          text-decoration: none;
        }
        .single-site a:focus-visible,
        .single-site a:hover {
          outline: 2px solid currentcolor;
          outline-offset: 2px;
        }
        .not-found code {
          font-family: var(--ddd-font-secondary, monospace);
        }
        /* main takes focus only so focus is not lost when a dialog that
           opened on its own closes; it is not a control */
        main:focus {
          outline: none;
        }
        :host {
          overflow: visible;
          display: block;
          max-width: 100%;
          font-family: var(--ddd-font-primary, sans-serif);
        }
        app-hax-top-bar::part(top-bar) {
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          overflow: visible;
          border-bottom: 1px solid var(--hax-ui-line);
        }
        /* System Settings is docked below the bar: the bar stays on screen
           and it (and its user menu) stays above the dialog, which
           hax-ui-styles can pin at 100000001. Merlin (super-daemon) shares
           this layer and comes later in the page, so it stays on top. */
        :host([admin-docked]) .bar-wrap {
          position: sticky;
          top: 0;
          z-index: calc(var(--ddd-z-toast, 100000000) + 2);
        }

        /* the same bar as the site editor's: Coaly gray and HAX UI dark
           in every theme, so nothing on it (your character's frame, the
           user menu) flips between light and dark */
        app-hax-top-bar {
          color-scheme: dark;
          --bg-color: var(--ddd-theme-default-coalyGray);
          ${HaxUiDarkChromeDeclarations}
          --app-hax-user-menu-toggle-background: #111;
          --app-hax-user-menu-toggle-background-hover: #222;
          --app-hax-user-menu-toggle-border-color: var(--hax-ui-line-strong);
          --accent-color: var(--ddd-theme-default-white, #ffffff);
          color: var(--ddd-theme-default-white, #ffffff);
          font-family: var(--hax-ui-admin-font-family);
        }

        .left-group {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          height: var(--top-bar-height, 64px);
          justify-content: flex-start;
          padding-left: var(--hax-ui-gap-lg, 12px);
        }
        slot[name="app-header-pre"],
        slot[name="app-header-post"] {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: var(--top-bar-height, 64px);
        }
        slot[name="app-header-pre"]::slotted(*),
        slot[name="app-header-post"]::slotted(*) {
          color: var(--ddd-theme-default-white, #fff);
          background-color: var(--ddd-primary-2, #1e407c);
          height: var(--top-bar-height, 64px);
          width: var(--top-bar-height, 64px);
          min-height: var(--top-bar-height, 64px);
          min-width: var(--top-bar-height, 64px);
          flex: 0 0 var(--top-bar-height, 64px);
          box-sizing: border-box;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          --simple-icon-height: var(--ddd-icon-2xl, 48px);
          --simple-icon-width: var(--ddd-icon-2xl, 48px);
        }

        /* Merlin, centered in the bar as in the site editor */
        .center-group {
          display: flex;
          align-items: center;
          justify-content: center;
          height: var(--top-bar-height, 64px);
          min-width: 0;
        }
        super-daemon-search.merlin {
          /* a darker well than the bar, so the field reads as a field */
          --hax-ui-background-color: #111;
          height: var(--ddd-control-height-sm, 40px);
          --super-daemon-search-width: min(520px, calc(100vw - 280px));
        }
        /* narrower screens: the sides keep their own width (you, the
           deployment's mark, the HAX mark) and Merlin takes what is left,
           instead of a centered field that slides over the marks */
        @media (max-width: 960px) {
          app-hax-top-bar::part(top-bar) {
            grid-template-columns: auto minmax(0, 1fr) auto;
          }
          .center-group {
            justify-content: stretch;
            padding: 0 var(--hax-ui-gap-md, 8px);
          }
          super-daemon-search.merlin {
            --super-daemon-search-width: 100%;
          }
        }
        @media (max-width: 600px) {
          /* the deployment's own marks give Merlin the room on phones */
          slot[name="app-header-pre"],
          slot[name="app-header-post"] {
            display: none;
          }
          /* no keyboard shortcut chips on phones */
          super-daemon-search.merlin::part(shortcut) {
            display: none;
          }
        }
        /* a file dragged over the dashboard: where it can be dropped */
        .file-drop-veil {
          position: fixed;
          inset: calc(var(--top-bar-height, 64px) + var(--ddd-spacing-4, 16px))
            var(--ddd-spacing-4, 16px) var(--ddd-spacing-4, 16px);
          z-index: 1000;
          pointer-events: none;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: var(--ddd-spacing-3, 12px);
          border: 2px dashed var(--ddd-theme-default-link, #005fa9);
          border-radius: var(--ddd-radius-md, 12px);
          background-color: light-dark(
            rgba(255, 255, 255, 0.88),
            rgba(17, 17, 17, 0.88)
          );
          color: light-dark(
            var(--ddd-theme-default-nittanyNavy, #001e44),
            var(--ddd-theme-default-white, #fff)
          );
          font-family: var(--hax-ui-admin-font-family);
          text-align: center;
          padding: var(--ddd-spacing-4, 16px);
        }
        .file-drop-veil simple-icon-lite {
          --simple-icon-width: var(--ddd-icon-md, 48px);
          --simple-icon-height: var(--ddd-icon-md, 48px);
          color: light-dark(
            var(--ddd-theme-default-link, #005fa9),
            var(--ddd-theme-default-linkLight, #cce9ff)
          );
        }
        .file-drop-title {
          font-size: var(--ddd-font-size-xs, 22px);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .file-drop-hint {
          font-size: var(--ddd-font-size-4xs, 16px);
        }
        /* the HAX mark: the Future Traveler, decorative only */
        .haxLogo {
          display: inline-grid;
          place-items: center;
          width: var(--ddd-control-height-sm, 40px);
          height: var(--ddd-control-height-sm, 40px);
          margin-right: var(--hax-ui-gap-lg, 12px);
          --simple-icon-height: var(--ddd-icon-xs, 32px);
          --simple-icon-width: var(--ddd-icon-xs, 32px);
          pointer-events: auto;
        }
        .right-group {
          align-items: center;
          justify-content: flex-end;
          display: flex;
          gap: var(--ddd-spacing-2, 8px);
          height: var(--top-bar-height, 64px);
        }
        .ops-panel {
          display: flex;
          flex-direction: column;
          padding: 0;
          width: 100%;
        }
        /* a HAX UI menu row with a switch, the same as the HAXcms editor */
        .soundToggle {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md, 8px);
          width: 100%;
          border: none;
          margin: 0;
          min-height: var(--hax-ui-row-height-roomy, 40px);
          padding: 0 var(--hax-ui-gap-md, 8px);
          border-radius: var(--hax-ui-radius);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          text-align: left;
          color: var(--hax-ui-text);
          background: transparent;
          cursor: pointer;
          box-sizing: border-box;
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }
        .soundToggle:hover,
        .soundToggle:focus-visible {
          background-color: var(--hax-ui-hover);
        }
        .soundToggle:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: -2px;
        }
        .soundToggle simple-icon-lite {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          --simple-icon-width: var(--ddd-icon-3xs, 20px);
          --simple-icon-height: var(--ddd-icon-3xs, 20px);
        }
        .sound-label {
          flex: 1;
          text-align: left;
        }
        .hax-ui-switch {
          position: relative;
          flex: none;
          width: 36px;
          height: 20px;
          border-radius: var(--hax-ui-radius-pill);
          background-color: var(--hax-ui-line-strong);
        }
        .hax-ui-switch .knob {
          position: absolute;
          top: 2px;
          left: 2px;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background-color: var(--hax-ui-surface);
          transition: transform var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .soundToggle[aria-pressed="true"] .hax-ui-switch {
          background-color: var(--hax-ui-primary);
        }
        .soundToggle[aria-pressed="true"] .hax-ui-switch .knob {
          transform: translateX(16px);
          background-color: var(--hax-ui-on-primary);
        }

        div[slot="center"] {
          display: flex;
          align-items: center;
          justify-content: center;
          height: var(--top-bar-height, 64px);
          width: 100%;
          font-family: var(--ddd-font-primary, sans-serif);
          font-weight: var(--ddd-font-weight-medium, 500);
          color: light-dark(
            var(--ddd-theme-default-coalyGray, #222),
            var(--ddd-theme-default-white, #fff)
          );
        }

        .template-results {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 0fr));
          width: 100%;
          min-height: 330px;
          box-sizing: border-box;
          gap: var(--ddd-spacing-2, 16px);
        }
        #returnToSection {
          width: 100%;
          padding-left: var(--ddd-spacing-5, 20px);
          padding-right: var(--ddd-spacing-5, 20px);
        }
        #returnToSection app-hax-search-results {
          width: 100%;
          min-height: 280px;
          box-sizing: border-box;
          height: 300px;
        }
        :host(:not([show-filter])) app-hax-search-results {
          width: 100%;
        }

        h2,
        .returnTo h2,
        .startNew h2 {
          font-family: var(--ddd-font-primary, sans-serif);
          font-size: var(--ddd-font-size-l, 24px);
          color: var(--app-hax-accent-color, var(--accent-color));
          margin: 0 0 var(--ddd-spacing-4, 16px) 0;
        }
        .startNew,
        .returnTo {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          align-items: flex-start;
          margin: 0;
        }
        .upper-filter {
          padding-left: var(--ddd-spacing-5, 20px);
          padding-right: var(--ddd-spacing-5, 20px);
          margin-bottom: var(--ddd-spacing-4, 16px);
          position: relative;
          display: inline-block;
          width: 100%;
        }
        input[type="text"] {
          width: 100%;
          padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-2, 8px)
            var(--ddd-spacing-2, 8px) var(--ddd-spacing-8, 32px);
          font-size: var(--ddd-font-size-xs, 12px);
          border-radius: var(--ddd-radius-sm, 4px);
          border: var(--ddd-border-xs, 1px solid);
          border-color: var(--ddd-theme-default-slateGray, #666);
          background: var(--ddd-theme-default-white, white);
          color: var(--ddd-theme-default-coalyGray, #222);
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          box-sizing: border-box;
          font-family: var(--ddd-font-primary, sans-serif);
          margin: 0;
          min-height: var(--ddd-spacing-8, 32px);
        }
        :host([dark]) input[type="text"],
        body.dark-mode input[type="text"] {
          background: var(--ddd-theme-default-coalyGray, #333);
          color: var(--ddd-theme-default-white, white);
          border-color: var(--ddd-theme-default-slateGray, #666);
        }
        input[type="text"]:focus {
          border: var(--ddd-border-md, 2px solid);
          border-color: var(--ddd-theme-default-keystoneYellow, #ffd100);
          background: var(--ddd-theme-default-white, white);
          outline: none;
        }
        :host([dark]) input[type="text"]:focus,
        body.dark-mode input[type="text"]:focus {
          background: var(--ddd-theme-default-coalyGray, #333);
          border-color: var(--ddd-theme-default-keystoneYellow, #ffd100);
        }
        .search-icon {
          position: absolute;
          left: var(--ddd-spacing-2, 8px);
          top: 50%;
          transform: translateY(-50%);
          font-size: var(--ddd-font-size-xs, 14px);
          color: var(--ddd-theme-default-nittanyNavy, #001e44);
          pointer-events: none;
          z-index: 1;
          --simple-icon-width: var(--ddd-icon-3xs, 20px);
          --simple-icon-height: var(--ddd-icon-3xs, 20px);
        }
        :host([dark]) .search-icon,
        body.dark-mode .search-icon {
          color: var(--ddd-theme-default-white, white);
        }
        .filter {
          position: relative;
          top: 0;
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-5, 20px);
          background: var(--ddd-theme-default-white, white);
          border-radius: var(--ddd-radius-lg, 12px);
          box-shadow: var(--ddd-boxShadow-lg);
          border: var(--ddd-border-xs, 1px solid);
          border-color: var(--ddd-theme-default-slateGray, #666);
          padding: var(--ddd-spacing-6, 24px);
          margin-top: 0;
          margin-bottom: 0;
          box-sizing: border-box;
          font-family: var(--ddd-font-primary, sans-serif);
          transition: box-shadow var(--ddd-duration-normal, 0.3s) ease-in-out;
        }
        :host([dark]) .filter,
        body.dark-mode .filter {
          background: var(--ddd-theme-default-coalyGray, #222);
          border-color: var(--ddd-theme-default-slateGray, #666);
          color: var(--ddd-theme-default-white, white);
        }
        .filter:hover {
          box-shadow: var(--ddd-boxShadow-xl);
        }

        input[type="checkbox"] {
          display: none;
        }
        .sort-control {
          margin-top: var(--ddd-spacing-2, 8px);
          margin-bottom: var(--ddd-spacing-3, 12px);
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-1, 4px);
        }

        /* Visually hidden content for screen readers */
        .visually-hidden {
          position: absolute !important;
          width: 1px !important;
          height: 1px !important;
          padding: 0 !important;
          margin: -1px !important;
          overflow: hidden !important;
          clip: rect(0, 0, 0, 0) !important;
          white-space: nowrap !important;
          border: 0 !important;
        }

        /* Loading and fallback messages */
        .loading-message,
        .no-results {
          grid-column: 1 / -1;
          text-align: center;
          padding: var(--ddd-spacing-8, 32px);
          font-size: var(--ddd-font-size-s, 16px);
          color: var(--ddd-theme-default-slateGray, #666);
          font-family: var(--ddd-font-primary, sans-serif);
        }
        :host([dark]) .loading-message,
        :host([dark]) .no-results,
        body.dark-mode .loading-message,
        body.dark-mode .no-results {
          color: var(--ddd-theme-default-limestoneGray, #ccc);
        }
        .fallback-message {
          grid-column: 1 / -1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--ddd-spacing-4, 16px);
        }
        .fallback-message .no-results {
          padding: var(--ddd-spacing-4, 16px) 0;
        }
        .fallback-message app-hax-use-case {
          max-width: 300px;
        }

        /* 780px - 601px */
        @media (max-width: 780px) {
          :host {
            padding-left: var(--ddd-spacing-5, 20px);
            padding-right: var(--ddd-spacing-5, 20px);
          }
          :host([show-filter]) .filter {
            display: flex;
            width: 250px;
            max-width: 250px;
          }
          h4,
          .returnTo h4,
          .startNew h4 {
            font-size: var(--ddd-font-size-m, 20px);
          }
        }

        /* 600px - 481px*/
        @media (max-width: 600px) {
          :host([show-filter]) .filter {
            width: 200px;
          }
          h4,
          .returnTo h4,
          .startNew h4 {
            font-size: var(--ddd-font-size-s, 18px);
          }
        }

        /* 480px - 0px*/
        @media (max-width: 480px) {
          h4,
          .returnTo h4,
          .startNew h4 {
            font-size: var(--ddd-font-size-s, 16px);
            margin-bottom: var(--ddd-spacing-3, 12px);
          }
          #returnToSection app-hax-search-results {
            min-width: 100%;
          }
        }

        .no-results {
          font-size: var(--ddd-font-size-s, 16px);
          color: light-dark(
            var(--ddd-theme-default-coalyGray, #222),
            var(--ddd-theme-default-white, white)
          );
        }
      `,
    ];
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // Compute hasHeaderPre from light-DOM slotted content before the first
    // render so the header does not flash the default logo when pre content
    // exists. Light-DOM children are available in willUpdate, and setting
    // the reactive property here keeps it in the update cycle. Doing this
    // in firstUpdated scheduled a redundant second update (change-in-update).
    if (!this.hasUpdated) {
      this.hasHeaderPre = !!this.querySelector('[slot="app-header-pre"]');
      this.hasHeaderPost = !!this.querySelector('[slot="app-header-post"]');
    }
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // the sign-in dialog can open before the translations are here: its
    // title was handed over then, so name it again
    if (changedProperties.has("t") && this.signInOpen) {
      const old = changedProperties.get("t");
      const modal = globalThis.SimpleModal && globalThis.SimpleModal.instance;
      if (old && modal && modal.title === old.loginToHax) {
        modal.title = this.t.loginToHax;
      }
    }
    // update the store as these get set via entrypoint of the app
    // but used downstream in calls
    changedProperties.forEach((oldValue, propName) => {
      // API backend broker settings
      if (["basePath"].includes(propName) && this[propName]) {
        store.AppHaxAPI[propName] = this[propName];
      }
      if (propName === "responsiveSize") {
        this._syncResponsiveStoreState();
      }
      // settings for the store itself
      if (["token"].includes(propName) && this[propName]) {
        store[propName] = this[propName];
      }
    });
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this._syncResponsiveStoreState();
    // required for our early siteList updating
    if (store.AppHaxAPI && this.basePath) {
      store.AppHaxAPI.basePath = this.basePath;
    }
    // haxtheweb/issues#3468: a site card the editor is about to open is
    // prerendered (prefetched where prerender is not available)
    this.__navigationIntentDispose = onNavigationIntent((link) => {
      const how = requestedPreload(link);
      if (how) {
        speculate(link.href, how);
      }
    });
    import("./lib/v2/app-hax-toast.js");
    import("./lib/v2/app-hax-darkmode-toggle.js");
    import("./lib/v2/app-hax-search-results.js");
    import("@haxtheweb/haxcms-elements/lib/core/ui/app-hax-user-menu-button.js");
    this.dispatchEvent(
      new CustomEvent("app-hax-loaded", {
        composed: true,
        bubbles: true,
        cancelable: false,
        detail: true,
      }),
    );
    store.appReady = true;
    // the importer programs come from the importer cards, so they are
    // defined once the cards' element is on the page
    if (!this.__dashboardProgramsDefined && this._useCaseFilter()) {
      this.__dashboardProgramsDefined = true;
      defineDashboardPrograms(this, SuperDaemonInstance);
      defineSiteOptionPrograms(this, SuperDaemonInstance, store);
    }
    autorun(() => {
      const _mobx_val_0 = toJS(store.appReady);
      Promise.resolve().then(() => {
        if (_mobx_val_0) {
          globalThis.document.body.classList.add("app-loaded");
        } else {
          globalThis.document.body.classList.remove("app-loaded");
        }
      });
    });
    store.appEl = this;
    autorun(() => {
      const _mobx_val_0 = toJS(store.activeItem);
      Promise.resolve().then(() => {
        if (store.activeItem) {
          this.activeItem = this._translateRoute(_mobx_val_0);
        }
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.soundStatus);
      const _mobx_val_1 = toJS(store.soundStatus);
      Promise.resolve().then(() => {
        this.soundIcon = _mobx_val_0
          ? new URL("./lib/assets/images/FullVolume.svg", import.meta.url).href
          : new URL("./lib/assets/images/Silence.svg", import.meta.url).href;
        if (!_mobx_val_1) {
          store.toast(this.t.soundOffHello, 2000, { fire: true });
        } else {
          store.toast(this.t.canHearMeNow, 2000, { hat: "random" });
        }
      });
    });

    // App is ready and the user is Logged in
    autorun(async () => {
      const api =
        store.AppHaxAPI && typeof store.AppHaxAPI.makeCall === "function"
          ? store.AppHaxAPI
          : AppHaxAPI;
      const canListSites =
        api &&
        typeof api.makeCall === "function" &&
        (typeof api.supportsCall !== "function" ||
          api.supportsCall("getSitesList"));
      // wait for session rehydration (connection-test) to finish: until it
      // answers, the request tokens the sites list needs are not set yet and
      // every try was refused with a 403 (haxtheweb/issues#3466)
      const authTesting = toJS(store.authTesting);
      if (
        toJS(store.appReady) &&
        canListSites &&
        toJS(store.isLoggedIn) &&
        !authTesting &&
        toJS(store.refreshSiteList)
      ) {
        // Need this for the auto run when testing new user
        // if we get new data source, trigger a rebuild of the site list
        try {
          const results = await api.makeCall("getSitesList");
          if (results && results.data && results.data.items) {
            store.manifest = results.data;
            store.sitesFailed = 0;
          } else {
            store.sitesFailed += 1;
          }
        } catch (e) {
          void e;
          // no uncaught promise error in the dashboard shell: the sites
          // section says the list could not be loaded
          store.sitesFailed += 1;
        }
      } else if (
        toJS(store.appReady) &&
        !toJS(store.isLoggedIn) &&
        !authTesting
      ) {
        store.sitesFailed = 0;
        this.login();
      }
    });
    // If the login modal opened before async session rehydration finished
    // (connection-test + refresh cookie), close it once the user is validated.
    autorun(() => {
      if (toJS(store.isLoggedIn) && this.__loginModalOpen) {
        this.__loginModalOpen = false;
        this.signInOpen = false;
        globalThis.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            composed: true,
            cancelable: false,
            detail: {},
          }),
        );
      }
    });
    this._applyInitialAdminRoutePath();
  }

  toggleMenu() {
    // hover already opened it: the click that follows keeps it open
    if (this.userMenuOpen && this.__userMenuHoverOpened) {
      this.__userMenuHoverOpened = false;
      // the press still clicks
      store.appEl.playSound("click");
      return;
    }
    this.__userMenuHoverOpened = false;
    this.userMenuOpen = !this.userMenuOpen;
    store.appEl.playSound("click");
  }

  closeMenu() {
    this.__userMenuHoverOpened = false;
    this.userMenuOpen = false;
  }

  _userMenuOpenChanged(e) {
    if (!e || !e.detail || typeof e.detail.value !== "boolean") {
      return;
    }
    if (this.userMenuOpen !== e.detail.value) {
      this.userMenuOpen = e.detail.value;
    }
  }

  /**
   * A mouse resting on the character opens the user menu, the same as in
   * a site, so the menu (with the name at its top) is what hover shows
   */
  _menuPointerEnter(e) {
    if (!e || e.pointerType !== "mouse") {
      return;
    }
    clearTimeout(this.__userMenuHoverTimer);
    this.__userMenuHoverTimer = setTimeout(() => {
      this.__userMenuHoverOpened = !this.userMenuOpen;
      this.userMenuOpen = true;
    }, 150);
  }

  _menuPointerLeave(e) {
    if (!e || e.pointerType !== "mouse") {
      return;
    }
    const menu = e.currentTarget;
    clearTimeout(this.__userMenuHoverTimer);
    this.__userMenuHoverTimer = setTimeout(() => {
      // keyboard focus inside the menu keeps it open
      if (menu && menu.matches && menu.matches(":focus-within")) {
        return;
      }
      this.userMenuOpen = false;
      this.__userMenuHoverOpened = false;
    }, 300);
  }

  _isHAXiamDeployment(appSettings = null) {
    if (!appSettings || typeof appSettings !== "object") {
      return false;
    }
    if (appSettings.iam === true) {
      return true;
    }
    if (appSettings.haxiamAddUserAccess) {
      return true;
    }
    return false;
  }

  _allowSystemSettings(appSettings = null) {
    const settings =
      appSettings && typeof appSettings === "object"
        ? appSettings
        : toJS(store.appSettings);
    if (!settings || typeof settings !== "object") {
      return false;
    }
    return !this._isHAXiamDeployment(settings);
  }

  _syncSystemSettingsMerlinContext(appSettings = null) {
    if (this._allowSystemSettings(appSettings)) {
      SuperDaemonInstance.appendContext("system-settings");
    } else {
      SuperDaemonInstance.removeContext("system-settings");
    }
    // Manage user access shows in Merlin only where the site options
    // menu shows User Access (a backend that has the call)
    if (this._supportsUserAccess()) {
      SuperDaemonInstance.appendContext("site-user-access");
    } else {
      SuperDaemonInstance.removeContext("site-user-access");
    }
    // the same for changing a site's address
    if (
      store.AppHaxAPI &&
      typeof store.AppHaxAPI.supportsCall === "function" &&
      store.AppHaxAPI.supportsCall("renameSite")
    ) {
      SuperDaemonInstance.appendContext("site-rename");
    } else {
      SuperDaemonInstance.removeContext("site-rename");
    }
  }

  _supportsUserAccess() {
    return !!(
      store.AppHaxAPI &&
      typeof store.AppHaxAPI.supportsCall === "function" &&
      store.AppHaxAPI.supportsCall("haxiamAddUserAccess")
    );
  }

  /**
   * Run a site's options menu item from Merlin: the same site bar code
   * the card's menu runs, on a site bar that is never put on the page.
   * @param {string} op copy, download, archive, address, template or access
   * @param {string} siteId
   */
  siteOptionFromMerlin(op, siteId) {
    SuperDaemonInstance.close();
    const items = toJS(store.manifest && store.manifest.items) || [];
    const site = items.find((item) => item.id === siteId);
    if (!site) {
      return;
    }
    const bar = globalThis.document.createElement("app-hax-site-bar");
    bar.siteId = site.id;
    bar.title = site.title;
    bar.slug = site.slug;
    bar.returnFocusTo = this.shadowRoot
      ? this.shadowRoot.querySelector("#merlinsearch")
      : null;
    switch (op) {
      case "copy":
        bar.copySite();
        break;
      case "download":
        bar.downloadSite();
        break;
      case "archive":
        bar.archiveSite();
        break;
      case "address":
        bar.changeAddress();
        break;
      case "template":
        bar.createTemplate();
        break;
      case "access":
        if (this._supportsUserAccess()) {
          bar.openUserAccess();
        }
        break;
    }
  }

  _restoreMerlinAllowedCallback() {
    // Some admin imports pull in hax-store, which rewires this callback for editor-only mode.
    // AppHAX should always allow Merlin while the app is ready and the user is logged in.
    SuperDaemonInstance.allowedCallback = () => {
      if (toJS(store.appReady) && toJS(store.isLoggedIn)) {
        return true;
      }
      return false;
    };
  }
  _normalizeSystemSettingsPanel(panelKey = "status") {
    if (typeof panelKey !== "string") {
      return "status";
    }
    const normalized = panelKey.trim().toLowerCase();
    if (
      Object.prototype.hasOwnProperty.call(
        SYSTEM_SETTINGS_ROUTE_ALIASES,
        normalized,
      )
    ) {
      return SYSTEM_SETTINGS_ROUTE_ALIASES[normalized];
    }
    if (
      Object.prototype.hasOwnProperty.call(SYSTEM_SETTINGS_PANELS, normalized)
    ) {
      return normalized;
    }
    return "status";
  }

  _systemSettingsPanelMeta(panelKey = "status") {
    const normalized = this._normalizeSystemSettingsPanel(panelKey);
    if (SYSTEM_SETTINGS_PANELS[normalized]) {
      return SYSTEM_SETTINGS_PANELS[normalized];
    }
    return SYSTEM_SETTINGS_PANELS.status;
  }

  _systemSettingsPanelFromRouteSegment(segment = "") {
    if (typeof segment !== "string") {
      return null;
    }
    const normalized = trimSlashes(segment.trim().toLowerCase());
    if (normalized === "") {
      return "status";
    }
    if (
      Object.prototype.hasOwnProperty.call(
        SYSTEM_SETTINGS_ROUTE_ALIASES,
        normalized,
      )
    ) {
      return SYSTEM_SETTINGS_ROUTE_ALIASES[normalized];
    }
    return null;
  }

  _systemSettingsRouteSegment(panelKey = "status") {
    const meta = this._systemSettingsPanelMeta(panelKey);
    if (meta && meta.route) {
      return meta.route;
    }
    return "";
  }

  _systemSettingsRoutePath(panelKey = "status") {
    const segment = this._systemSettingsRouteSegment(panelKey);
    if (!segment) {
      return "admin";
    }
    return `admin-${segment}`;
  }

  _systemSettingsPanelFromAdminRoutePath(path = "admin") {
    const normalized = this._normalizeAdminRoutePath(path);
    if (!normalized) {
      return null;
    }
    if (normalized === "admin") {
      return "status";
    }
    if (normalized.indexOf("admin-") === 0) {
      return this._systemSettingsPanelFromRouteSegment(
        normalized.replace("admin-", ""),
      );
    }
    return null;
  }

  // swap a route's English label / statement / title for this.t versions
  _translateRoute(item) {
    if (!item || !item.tKeys || !this.t) {
      return item;
    }
    const translated = { ...item };
    Object.keys(item.tKeys).forEach((field) => {
      const key = item.tKeys[field];
      if (key && this.t[key]) {
        translated[field] = this.t[key];
      }
    });
    return translated;
  }

  _systemSettingsModalRouteState(panelKey = "status") {
    const normalizedPanel = this._normalizeSystemSettingsPanel(panelKey);
    const panelMeta = this._systemSettingsPanelMeta(normalizedPanel);
    const panelLabel =
      (panelMeta.tKey && this.t[panelMeta.tKey]) || panelMeta.label;
    // the section rail inside the dialog is how people move between panels,
    // so "System Settings" is a label here, not a link back to a launcher
    // (named like the site dialog's "Site Settings")
    return {
      title: `${this.t.systemSettings} / ${panelLabel}`,
      titleIcon: panelMeta.icon,
      breadcrumbs: [
        {
          label: this.t.systemSettings,
          icon: "icons:settings-applications",
          clickable: false,
        },
        {
          label: panelLabel,
          icon: panelMeta.icon,
          clickable: false,
        },
      ],
    };
  }

  _systemSettingsModalStyles() {
    // one admin dialog look: the same titlebar, size and padding as site
    // admin, docked below the bar as site admin is
    return siteAdminDockedModalStyles(this._systemSettingsDockTop());
  }

  /**
   * Where the docked dialog starts: the bar's height, since the bar sticks
   * to the top of the screen while the dialog is docked.
   */
  _systemSettingsDockTop() {
    const bar =
      this.shadowRoot && this.shadowRoot.querySelector
        ? this.shadowRoot.querySelector("app-hax-top-bar")
        : null;
    const rect =
      bar && typeof bar.getBoundingClientRect === "function"
        ? bar.getBoundingClientRect()
        : null;
    return rect && rect.height > 0 ? rect.height : 64;
  }

  _queueSyncAdminDocked() {
    // simple-modal handles the show first; read its state after
    setTimeout(() => this._syncAdminDocked(), 0);
  }

  /**
   * adminDocked follows the modal: true only while it is open, docked and
   * holding System Settings.
   */
  _syncAdminDocked() {
    const docked = isDockedAdminOpen(this._currentSystemSettingsDialog());
    if (this.adminDocked !== docked) {
      this.adminDocked = docked;
    }
  }

  /**
   * Run `proceed`, first asking System Settings to confirm leaving when its
   * open panel has unsaved changes and it is docked below the bar.
   */
  _systemSettingsGuard(proceed) {
    if (!this.adminDocked) {
      proceed();
      return;
    }
    guardDockedAdminLeave(this._currentSystemSettingsDialog(), proceed);
  }

  _openCharacterBuilderGuarded(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    this.closeMenu();
    this._systemSettingsGuard(() => this._openCharacterBuilder());
  }

  _openMySettingsMenuTap(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    this.playSound("click");
    this.closeMenu();
    this._systemSettingsGuard(() => this.openMySettings());
  }

  _logoutGuarded() {
    this.playSound("click");
    this.closeMenu();
    this._systemSettingsGuard(() => this.logout());
  }

  /**
   * Merlin stays live above the docked dialog: the System Settings command
   * moves it, anything else closes it first, and unsaved changes are asked
   * about first (docked-admin.js has the rules).
   */
  _merlinRowSelectedWhileDocked(e) {
    if (!this.adminDocked) {
      return;
    }
    handleDockedMerlinRow(e, {
      host: this,
      dialog: this._currentSystemSettingsDialog(),
      isAdminCommand: (path) => path.indexOf("Dashboard/System settings") === 0,
      closeDialog: () => closeDockedAdmin(),
      guard: (proceed) => this._systemSettingsGuard(proceed),
      closeMerlin: () => SuperDaemonInstance.close(),
    });
  }

  _currentSystemSettingsDialog() {
    if (
      this.__systemSettingsDialog &&
      this.__systemSettingsDialog.isConnected
    ) {
      return this.__systemSettingsDialog;
    }
    if (globalThis.document && globalThis.document.querySelector) {
      const existing = globalThis.document.querySelector(
        "haxcms-system-settings",
      );
      if (existing) {
        this.__systemSettingsDialog = existing;
        return this.__systemSettingsDialog;
      }
    }
    return null;
  }

  _setSystemSettingsDialogPanel(panelKey = "status", dialog = null) {
    const targetDialog = dialog || this._currentSystemSettingsDialog();
    if (!targetDialog) {
      return;
    }
    const normalizedPanel = this._normalizeSystemSettingsPanel(panelKey);
    if (typeof targetDialog.setActivePanelFromRoute === "function") {
      targetDialog.setActivePanelFromRoute(normalizedPanel);
    } else {
      targetDialog.activePanel = normalizedPanel;
    }
  }

  _showSystemSettingsModal(dialog = null, panelKey = "status") {
    const targetDialog = dialog || this._currentSystemSettingsDialog();
    if (!targetDialog) {
      return false;
    }
    const routeState = this._systemSettingsModalRouteState(panelKey);
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-show", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: {
          title: routeState.title,
          titleIcon: routeState.titleIcon,
          breadcrumbs: routeState.breadcrumbs,
          styles: this._systemSettingsModalStyles(),
          elements: {
            content: targetDialog,
          },
          invokedBy: this._getSystemSettingsInvokedBy(),
          clone: false,
          modal: true,
          showClose: true,
          docked: true,
        },
      }),
    );
    return true;
  }

  _normalizeAdminRoutePath(path = "") {
    if (typeof path !== "string") {
      return null;
    }
    let normalized = path.trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    normalized = trimSlashes(normalized);
    if (normalized === "admin") {
      return "admin";
    }
    if (normalized.indexOf("admin-") === 0) {
      const panel = this._systemSettingsPanelFromRouteSegment(
        normalized.replace("admin-", ""),
      );
      if (!panel) {
        return null;
      }
      return this._systemSettingsRoutePath(panel);
    }
    return null;
  }

  _getAdminRoutePathFromLocation() {
    const params = new URLSearchParams(globalThis.location.search);
    return this._normalizeAdminRoutePath(params.get("admin"));
  }

  _setAdminRoutePathOnLocation(path = null, historyMode = "push") {
    const params = new URLSearchParams(globalThis.location.search);
    const normalizedPath = path ? this._normalizeAdminRoutePath(path) : null;
    if (normalizedPath) {
      params.set("admin", normalizedPath);
    } else {
      params.delete("admin");
    }
    const nextSearch = params.toString();
    const nextUrl = `${globalThis.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${globalThis.location.hash || ""}`;
    if (historyMode === "replace") {
      globalThis.history.replaceState(globalThis.history.state, "", nextUrl);
    } else {
      globalThis.history.pushState(globalThis.history.state, "", nextUrl);
    }
  }

  _clearAdminRoutePathFromLocation(historyMode = "replace") {
    this.__currentAdminRoutePath = null;
    this.__systemSettingsModalOpen = false;
    this.__systemSettingsActivePanel = "status";
    this.__systemSettingsDialog = null;
    this._setAdminRoutePathOnLocation(null, historyMode);
  }

  _canApplyAdminRoutePath() {
    return (
      store.appReady && toJS(store.isLoggedIn) && this._allowSystemSettings()
    );
  }

  _applyAdminRoutePath(path, attempt = 0) {
    const normalizedPath = this._normalizeAdminRoutePath(path);
    if (!normalizedPath) {
      return;
    }
    if (!this._canApplyAdminRoutePath()) {
      if (attempt < 120) {
        setTimeout(() => {
          this._applyAdminRoutePath(normalizedPath, attempt + 1);
        }, 100);
      }
      return;
    }
    const panelKey =
      this._systemSettingsPanelFromAdminRoutePath(normalizedPath) || "status";
    const opened = this.openSystemSettings(false, {
      skipUrlUpdate: true,
      silent: true,
      panel: panelKey,
    });
    if (!opened) {
      this._clearAdminRoutePathFromLocation("replace");
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
  }

  _applyInitialAdminRoutePath() {
    // with one site there is nothing else on this page
    const routePath =
      this._getAdminRoutePathFromLocation() || (this.singleSite ? "admin" : "");
    if (routePath) {
      this._applyAdminRoutePath(routePath);
    }
  }

  _adminRoutePopState() {
    const routePath = this._getAdminRoutePathFromLocation();
    if (routePath) {
      this._applyAdminRoutePath(routePath);
      return;
    }
    if (
      (typeof this.__currentAdminRoutePath === "string" &&
        this.__currentAdminRoutePath.indexOf("admin") === 0) ||
      this.__systemSettingsModalOpen
    ) {
      this.__currentAdminRoutePath = null;
      this.__systemSettingsModalOpen = false;
      this.__systemSettingsActivePanel = "status";
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
  }

  _simpleModalClosed() {
    if (this.__modalOpenForSound) {
      this.__modalOpenForSound = false;
      this.playSound("close");
    }
    this._syncAdminDocked();
    const hasSystemSettingsContext =
      (typeof this.__currentAdminRoutePath === "string" &&
        this.__currentAdminRoutePath.indexOf("admin") === 0) ||
      false ||
      this.__systemSettingsModalOpen;
    if (!hasSystemSettingsContext) {
      return;
    }
    setTimeout(() => {
      let modalOpen = false;
      if (
        globalThis.SimpleModal &&
        globalThis.SimpleModal.requestAvailability
      ) {
        modalOpen = globalThis.SimpleModal.requestAvailability().opened;
      }
      if (modalOpen) {
        return;
      }
      const routePath = this._getAdminRoutePathFromLocation();
      const wasOpen = this.__systemSettingsModalOpen;
      this.__systemSettingsModalOpen = false;
      this.__systemSettingsDialog = null;
      this.__systemSettingsActivePanel = "status";
      if (routePath && routePath.indexOf("admin") === 0) {
        this._clearAdminRoutePathFromLocation("replace");
      } else {
        this.__currentAdminRoutePath = null;
      }
      // the settings were all this page had: back to the one site
      if (this.singleSite && wasOpen) {
        this._goToSingleSite();
      }
    }, 40);
  }

  _goToSingleSite() {
    globalThis.location.assign(
      sanitizeURLValue(this.singleSite, this.basePath || "/"),
    );
  }

  _systemSettingsPanelChanged(e) {
    if (!this.__systemSettingsModalOpen) {
      return;
    }
    const detail = e && e.detail ? e.detail : {};
    const panelKey = this._normalizeSystemSettingsPanel(
      typeof detail.panel === "string" ? detail.panel : "status",
    );
    const historyMode =
      detail && detail.historyMode === "replace" ? "replace" : "push";
    const routePath = this._systemSettingsRoutePath(panelKey);
    this.__systemSettingsActivePanel = panelKey;
    this.__currentAdminRoutePath = routePath;
    if (this._getAdminRoutePathFromLocation() !== routePath) {
      this._setAdminRoutePathOnLocation(routePath, historyMode);
    }
    this._showSystemSettingsModal(null, panelKey);
  }

  _simpleModalBreadcrumbClick(e) {
    if (!e || !e.detail || !e.detail.breadcrumb) {
      return;
    }
    if (!this.__systemSettingsModalOpen) {
      return;
    }
    const breadcrumb = e.detail.breadcrumb;
    if (breadcrumb.action !== "system-settings-dashboard") {
      return;
    }
    this.openSystemSettings(false, {
      panel: "status",
      historyMode: "push",
    });
  }

  _openSystemSettingsMenuTap(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    this.playSound("click");
    this.openSystemSettings(false);
  }

  openSystemSettingsFromMerlin() {
    this.openSystemSettings(true);
  }

  _getSystemSettingsInvokedBy() {
    if (this.shadowRoot) {
      // focus goes back to the user menu button, as My Settings does: the
      // System Settings item sits in the menu, which is closed by then, so
      // focus on it fell to the page body (haxtheweb/issues#3542 C8)
      const toggle = this.shadowRoot.querySelector("#tbchar");
      const button =
        toggle && toggle.shadowRoot
          ? toggle.shadowRoot.querySelector("button")
          : null;
      if (button) {
        return button;
      }
      if (toggle) {
        return toggle;
      }
      const trigger = this.shadowRoot.querySelector("#systemsettingsbutton");
      if (trigger) {
        return trigger;
      }
    }
    return null;
  }

  openSystemSettings(fromMerlin = false, routeOptions = {}) {
    const options =
      routeOptions && typeof routeOptions === "object" ? routeOptions : {};
    if (!this._allowSystemSettings()) {
      const deniedMessage = this.t.systemSettingsNotAvailableHaxiam;
      if (!options.silent) {
        if (
          fromMerlin &&
          SuperDaemonInstance &&
          typeof SuperDaemonInstance.merlinSpeak === "function"
        ) {
          SuperDaemonInstance.merlinSpeak(deniedMessage);
        } else {
          store.toast(deniedMessage, 3000, { hat: "random" });
        }
      }
      return false;
    }
    const panelKey = this._normalizeSystemSettingsPanel(
      typeof options.panel === "string" ? options.panel : "status",
    );
    const routePath = this._systemSettingsRoutePath(panelKey);
    if (!options.skipUrlUpdate) {
      const currentPath = this._getAdminRoutePathFromLocation();
      if (currentPath !== routePath) {
        this._setAdminRoutePathOnLocation(
          routePath,
          options.historyMode || "push",
        );
      }
    }
    this.__currentAdminRoutePath = routePath;
    this.__systemSettingsActivePanel = panelKey;
    if (this.__systemSettingsModalOpen) {
      this._setSystemSettingsDialogPanel(panelKey);
      if (this._showSystemSettingsModal(null, panelKey)) {
        return true;
      }
      // marked open but the dialog never made it on screen: open it fresh
      // rather than leaving Settings stuck until a reload
      this.__systemSettingsDialog = null;
    }
    this.__systemSettingsModalOpen = true;
    this.closeMenu();
    import("./lib/v2/admin/haxcms-system-settings.js")
      .then(() => {
        this._restoreMerlinAllowedCallback();
        import("@haxtheweb/simple-modal/simple-modal.js")
          .then(() => {
            this._restoreMerlinAllowedCallback();
            const content = globalThis.document.createElement(
              "haxcms-system-settings",
            );
            this.__systemSettingsDialog = content;
            this._setSystemSettingsDialogPanel(panelKey, content);
            this._showSystemSettingsModal(content, panelKey);
          })
          .catch(() => {
            this.__systemSettingsModalOpen = false;
            this.__systemSettingsDialog = null;
            if (!options.silent) {
              store.toast(this.t.unableToLoadSystemSettings, 3000, {
                hat: "random",
              });
            }
          });
      })
      .catch(() => {
        this.__systemSettingsModalOpen = false;
        this.__systemSettingsDialog = null;
        if (!options.silent) {
          store.toast(this.t.unableToLoadSystemSettings, 3000, {
            hat: "random",
          });
        }
      });
    return true;
  }

  _syncHeaderPreSlot(e) {
    let hasContent = false;
    if (e && e.target && e.target.assignedElements) {
      hasContent = e.target.assignedElements({ flatten: true }).length > 0;
    } else if (this.querySelector('[slot="app-header-pre"]')) {
      hasContent = true;
    }
    this.hasHeaderPre = hasContent;
  }

  _syncHeaderPostSlot(e) {
    let hasContent = false;
    if (e && e.target && e.target.assignedElements) {
      hasContent = e.target.assignedElements({ flatten: true }).length > 0;
    } else if (this.querySelector('[slot="app-header-post"]')) {
      hasContent = true;
    }
    this.hasHeaderPost = hasContent;
  }

  _isDashboardModalOpen() {
    // If simple-modal is open (login, etc), keep scroll locked
    const simpleModal =
      globalThis.document && globalThis.document.querySelector
        ? globalThis.document.querySelector("simple-modal")
        : null;
    if (simpleModal && simpleModal.opened) {
      return true;
    }

    // app-hax-site-creation-modal is rendered inside app-hax-use-case-filter's shadowRoot
    const filter =
      this.shadowRoot && this.shadowRoot.querySelector
        ? this.shadowRoot.querySelector("app-hax-use-case-filter")
        : null;
    if (filter && filter.shadowRoot && filter.shadowRoot.querySelector) {
      const creationModal = filter.shadowRoot.querySelector(
        "app-hax-site-creation-modal",
      );
      if (creationModal && creationModal.open) {
        return true;
      }
      // the template and theme browser is a dialog too
      const designBrowser = filter.shadowRoot.querySelector(
        "app-hax-design-browser",
      );
      if (designBrowser && designBrowser.open) {
        return true;
      }
    }

    return false;
  }

  _handleSuperDaemonClose(_e) {
    // Defer to allow the underlying dialog to fully close first
    requestAnimationFrame(() => {
      if (this._isDashboardModalOpen()) {
        return;
      }
      try {
        if (
          globalThis.document &&
          globalThis.document.body &&
          globalThis.document.body.style &&
          globalThis.document.body.style.overflow === "hidden"
        ) {
          globalThis.document.body.style.overflow = "";
        }
        if (
          globalThis.document &&
          globalThis.document.documentElement &&
          globalThis.document.documentElement.style &&
          globalThis.document.documentElement.style.overflow === "hidden"
        ) {
          globalThis.document.documentElement.style.overflow = "";
        }
      } catch {
        // do nothing
      }
    });
  }

  openMerlin() {
    store.appEl.playSound("click");
    SuperDaemonInstance.open();
  }

  _useCaseFilter() {
    return this.shadowRoot
      ? this.shadowRoot.querySelector("app-hax-use-case-filter")
      : null;
  }

  /**
   * Merlin on the dashboard opens as the full dialog (results and
   * details): the dashboard has the room the editor's bar does not.
   */
  _openDashboardMerlin(
    like = null,
    context = "*",
    values = {},
    program = null,
    name = null,
    placeholder = null,
  ) {
    SuperDaemonInstance.mini = false;
    SuperDaemonInstance.wand = false;
    SuperDaemonInstance.activeNode = null;
    SuperDaemonInstance.runProgram(
      like,
      context,
      values,
      program,
      name,
      "",
      placeholder,
    );
    SuperDaemonInstance.open();
  }

  // what Merlin's field says: what a drop will do while a file is dragged
  _merlinPlaceholder() {
    if (this.fileDragActive) {
      return dragTypeMakesSite(this.fileDragType)
        ? this.t.dropTypeToMakeSite.replace("{type}", () =>
            dragTypeLabel(this.fileDragType),
          )
        : this.t.dropFileForOptions;
    }
    return this.t.searchOrDropAFile;
  }

  _merlinFieldOp(e) {
    const field = e.target;
    if (!field) {
      return;
    }
    const value = field.value;
    // typing starts a search; clearing the field (as below) does nothing
    if (e.type === "value-changed" && !value) {
      return;
    }
    if (e.type === "click") {
      store.appEl.playSound("click");
    }
    this._openDashboardMerlin(value ? value : null);
    field.value = null;
  }

  _isFileDrag(e) {
    return !!(
      !this.__pageDrag &&
      e &&
      e.dataTransfer &&
      e.dataTransfer.types &&
      Array.from(e.dataTransfer.types).includes("Files")
    );
  }

  // drops go to Merlin only on the dashboard itself, never into an open
  // dialog (Merlin, System Settings, Create New Site, sign in...)
  _fileDropAllowed() {
    return !!(
      SuperDaemonInstance.allowedCallback() &&
      !SuperDaemonInstance.opened &&
      // a dropped file makes a site, and the one site is there already
      !this.singleSite &&
      !this.adminDocked &&
      !this._isDashboardModalOpen()
    );
  }

  _resetFileDrag() {
    this.__fileDragCounter = 0;
    this.fileDragActive = false;
    this.fileDragType = "";
    if (this.__fileDragWatch) {
      clearTimeout(this.__fileDragWatch);
      this.__fileDragWatch = null;
    }
  }

  // dragover fires over and over while a drag is on the page. When it
  // stops (the drag left the window, was cancelled with Escape, or the drop
  // went somewhere else) the drop state must not stay on screen
  _watchFileDrag() {
    if (this.__fileDragWatch) {
      clearTimeout(this.__fileDragWatch);
    }
    this.__fileDragWatch = setTimeout(() => {
      this.__fileDragWatch = null;
      if (this.fileDragActive) {
        this._resetFileDrag();
      }
    }, 1000);
  }

  _fileDragEnter(e) {
    if (!this._isFileDrag(e) || !this._fileDropAllowed()) {
      return;
    }
    this.__fileDragCounter++;
    if (this.__fileDragCounter === 1) {
      const item =
        e.dataTransfer.items && e.dataTransfer.items.length > 0
          ? e.dataTransfer.items[0]
          : null;
      this.fileDragType = item && item.type ? item.type : "";
      this.fileDragActive = true;
    }
    this._watchFileDrag();
  }

  _fileDragOver(e) {
    if (this._isFileDrag(e) && this.fileDragActive) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      this._watchFileDrag();
    }
  }

  _fileDragLeave(e) {
    if (!this.fileDragActive || !this._isFileDrag(e)) {
      return;
    }
    this.__fileDragCounter--;
    if (this.__fileDragCounter <= 0) {
      this._resetFileDrag();
    }
  }

  _fileDrop(e) {
    this.__pageDrag = false;
    if (!this.fileDragActive) {
      return;
    }
    this._resetFileDrag();
    if (!this._isFileDrag(e) || !this._fileDropAllowed()) {
      return;
    }
    e.preventDefault();
    const file =
      e.dataTransfer.files && e.dataTransfer.files.length > 0
        ? e.dataTransfer.files[0]
        : null;
    if (file) {
      store.appEl.playSound("click");
      this.fileToSite(file);
    }
  }

  /**
   * Show what Merlin can do with a file: make a site from it when an
   * importer takes its type, or say it can't and offer the way on.
   * @param {File} file
   */
  fileToSite(file) {
    this._openDashboardMerlin(
      "",
      "/",
      { file: file },
      FILE_DROP_PROGRAM,
      this.t.makeSiteFromAFile,
    );
  }

  // pick any file; Merlin works out which importer (if any) takes it
  async chooseFileForSite() {
    SuperDaemonInstance.close();
    await import("@haxtheweb/file-system-broker/file-system-broker.js");
    const broker = globalThis.FileSystemBroker.requestAvailability();
    let file = null;
    try {
      // the plain file input: any file, the type is worked out after
      file = await broker.loadFileFallback("*");
    } catch {
      // cancelled the picker
      return;
    }
    if (file) {
      this.fileToSite(file);
    }
  }

  // run the importer a file's type picks, with that file
  importFileToSite(file) {
    const filter = this._useCaseFilter();
    if (filter) {
      SuperDaemonInstance.close();
      filter.importFile(file);
    }
  }

  /**
   * Run one importer, as its card does. A URL already typed in Merlin
   * skips the importer's URL prompt.
   * @param {string} kind "file" or "url"
   * @param {string} type the importer's importType
   * @param {string} url
   */
  runImporter(kind, type, url = null) {
    const filter = this._useCaseFilter();
    const importer = filter ? filter.importItemFor(kind, type) : null;
    if (!importer) {
      return;
    }
    SuperDaemonInstance.close();
    if (url) {
      filter.startImport(importer, { url: url });
    } else {
      filter.openTemplateModal(importer);
    }
  }

  /**
   * The importer list changed (importer plugins listed by the backend):
   * Merlin offers the new ones by name too.
   */
  importersChanged() {
    const filter = this._useCaseFilter();
    if (!this.__dashboardProgramsDefined || !filter) {
      return;
    }
    defineImporterPrograms(this, SuperDaemonInstance, filter.getImportItems());
  }

  openImportFromUrl() {
    this._openDashboardMerlin(
      null,
      "/",
      {},
      "app-hax-import-url",
      this.t.importFromUrlName,
    );
  }

  showImportOptions() {
    SuperDaemonInstance.close();
    const filter = this._useCaseFilter();
    if (filter) {
      filter.scrollToGroup("from-existing-heading", "import");
    }
  }

  openTemplateFromMerlin(item) {
    SuperDaemonInstance.close();
    const filter = this._useCaseFilter();
    if (filter && item) {
      filter.openTemplateModal(item);
    }
  }

  sortSitesFromMerlin(sortValue) {
    SuperDaemonInstance.close();
    const filter = this._useCaseFilter();
    if (filter) {
      filter.handleSortChange(sortValue);
    }
  }

  render() {
    const displayUserName =
      this.userName && this.userName.trim() !== ""
        ? this.userName
        : this.t.user;
    return html`<app-hax-router></app-hax-router>
      <!-- plain div: app-hax-top-bar provides the banner landmark itself, a
           wrapping <header> would nest/duplicate banner landmarks (axe:
           landmark-banner-is-top-level, landmark-no-duplicate-banner) -->
      <div class="bar-wrap" ?inert="${this.signInOpen}">
        <app-hax-top-bar>
          <div slot="left" class="left-group">
            <app-hax-user-menu
              id="user-menu"
              align="start"
              label="${displayUserName}"
              doing="${this.t.menuDreaming}"
              where="${this.singleSite ? this.t.systemSettings : this.t.myWorkbench}"
              ?is-open="${this.userMenuOpen}"
              @is-open-changed="${this._userMenuOpenChanged}"
              @pointerenter="${this._menuPointerEnter}"
              @pointerleave="${this._menuPointerLeave}"
            >
              <!-- where you are: the workbench in the era the Future Traveler
                   is in (links to the workbench use hax:workbench instead) -->
              <hax-workbench-mark slot="context-icon"></hax-workbench-mark>
              <app-hax-user-menu-toggle
                slot="menuButton"
                id="tbchar"
                seed="${this.userName}"
                avatar-code="${this.userAvatarCode}"
                width="68"
                height="68"
                hat="${this.userMenuOpen ? "edit" : "none"}"
                aria-label="${this.t.userMenuFor.replace(
                  "{name}",
                  () => displayUserName,
                )}"
                aria-expanded="${this.userMenuOpen}"
                ?walking="${this.rpgWalk}"
                @click="${this.toggleMenu}"
                @mouseover="${this.rpgStartWalk}"
                @focusin="${this.rpgStartWalk}"
                @mouseout="${this.rpgStopWalk}"
                @focusout="${this.rpgStopWalk}"
              ></app-hax-user-menu-toggle>
              <div slot="pre-menu" class="ops-panel">
                <app-hax-darkmode-toggle id="wt"></app-hax-darkmode-toggle>
                <button
                  class="soundToggle"
                  @click="${soundToggle}"
                  aria-label="${
                    this.soundIcon && this.soundIcon.indexOf("Full") !== -1
                      ? this.t.toggleSoundEffectsOff
                      : this.t.toggleSoundEffectsOn
                  }"
                  aria-pressed="${
                    this.soundIcon && this.soundIcon.indexOf("Full") !== -1
                      ? "true"
                      : "false"
                  }"
                >
                  <simple-icon-lite
                    src="${this.soundIcon}"
                    loading="lazy"
                    decoding="async"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span class="sound-label">${this.t.soundEffects}</span>
                  <span class="hax-ui-switch" aria-hidden="true"
                    ><span class="knob"></span
                  ></span>
                </button>
              </div>
              <!-- system to person, closest to furthest: the settings of
                   where you are first, then what is yours -->
              ${
                this._allowSystemSettings()
                  ? html`
                      <app-hax-user-menu-button
                        id="systemsettingsbutton"
                        slot="main-menu"
                        icon="icons:settings-applications"
                        label="${this.t.systemSettings}"
                        @click="${this._openSystemSettingsMenuTap}"
                      ></app-hax-user-menu-button>
                    `
                  : ""
              }
              <app-hax-user-menu-button
                slot="main-menu"
                icon="hax:user-settings"
                id="mysettingsbtn"
                part="mysettingsbtn"
                label="${this.t.mySettings}"
                @click="${this._openMySettingsMenuTap}"
              ></app-hax-user-menu-button>
              <app-hax-user-menu-button
                slot="post-menu"
                class="logout"
                label="${this.t.logOut}"
                @click=${this._logoutGuarded}
              ></app-hax-user-menu-button>
            </app-hax-user-menu>
            <!-- after the character, so you are always in the same spot -->
            <slot
              name="app-header-pre"
              @slotchange="${this._syncHeaderPreSlot}"
            ></slot>
          </div>

          <div slot="center" class="center-group">
            <super-daemon-search
              id="merlinsearch"
              no-autofocus
              class="merlin ${this.fileDragActive ? "window-file-drag" : ""}"
              icon="hax:world-traveler-plain"
              aria-label="${this.t.merlin}"
              show-shortcut
              program-placeholder="${this._merlinPlaceholder()}"
              ?droppable="${this.fileDragActive}"
              @click="${this._merlinFieldOp}"
              @value-changed="${this._merlinFieldOp}"
            ></super-daemon-search>
          </div>

          <div slot="right" class="right-group">
            <!-- what needs your attention across your sites
                 (haxtheweb/issues#3455) -->
            <app-hax-attention></app-hax-attention>
            <!-- a deployment's own mark (an institution logo, say), just
                 before the HAX mark -->
            <slot
              name="app-header-post"
              @slotchange="${this._syncHeaderPostSlot}"
            ></slot>
            <!-- the HAX mark: it says you are in HAX, so it is named as an
                 image (haxtheweb/issues#3542 I10), never a tab stop. Click
                 him and he glitches into another era, and stays there -->
            <span
              class="haxLogo"
              id="hlogo"
              role="img"
              aria-label="${this.t.haxFutureTraveler}"
            >
              <hax-future-traveler-mark></hax-future-traveler-mark>
            </span>
          </div>
        </app-hax-top-bar>
      </div>
      <main
        tabindex="-1"
        @click="${this.closeMenu}"
        ?inert="${this.adminDocked || this.signInOpen}"
      >
        <h1 class="visually-hidden">
          ${this.singleSite ? this.t.systemSettings : this.t.myWorkbench}
        </h1>
        <confetti-container id="confetti">
          <section class="content">
            ${
              this.appMode === "404" && !this.singleSite
                ? html`<p class="not-found" role="status">
                    ${this.t.nothingAtAddressBefore}
                    <code>${globalThis.location.pathname}</code>${
                      this.t.nothingAtAddressAfter
                    }
                  </p>`
                : ""
            }
            ${
              this.singleSite
                ? html`<p class="single-site">
                    <a href="${sanitizeURLValue(this.singleSite, "")}"
                      ><simple-icon-lite
                        icon="icons:arrow-back"
                        aria-hidden="true"
                      ></simple-icon-lite
                      >${this.t.goToSite}</a
                    >
                  </p>`
                : html`<div class="start-journey">
                    <app-hax-use-case-filter></app-hax-use-case-filter>
                  </div>`
            }
          </section>
        </confetti-container>
      </main>
      ${
        this.fileDragActive
          ? html`<div class="file-drop-veil" aria-hidden="true">
              <simple-icon-lite icon="icons:file-upload"></simple-icon-lite>
              <span class="file-drop-title"
                >${
                  dragTypeMakesSite(this.fileDragType)
                    ? this.t.dropToMakeSiteFromType.replace("{type}", () =>
                        dragTypeLabel(this.fileDragType),
                      )
                    : this.t.dropFileToSeeOptions
                }</span
              >
              <span class="file-drop-hint">${this.t.dropAnywhere}</span>
            </div>`
          : ""
      }`;
  }

  _openCharacterBuilder(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    this.closeMenu();
    // their character is the Character view of My Settings
    this.openMySettings("character");
  }

  rpgStartWalk() {
    if (!globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.rpgWalk = true;
    }
  }
  rpgStopWalk() {
    this.rpgWalk = false;
  }

  siteReadyToGo(e) {
    import("@haxtheweb/multiple-choice/lib/confetti-container.js").then(
      (_module) => {
        setTimeout(() => {
          this.shadowRoot.querySelector("#confetti").setAttribute("popped", "");
        }, 0);
      },
    );
    if (e.detail) {
      store.siteReady = true;
    }
  }
}

customElements.define(AppHax.tag, AppHax);

globalThis.AppHax = globalThis.AppHax || {};

globalThis.AppHax.requestAvailability = () => {
  if (!globalThis.AppHax.instance && globalThis.document) {
    globalThis.AppHax.instance = globalThis.document.querySelector(AppHax.tag);
  }
  return globalThis.AppHax.instance;
};
