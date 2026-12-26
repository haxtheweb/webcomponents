/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Panels of the system settings "Extend" group: Plugins (the plugin registry
 * with enable and disable) and Suppliers (coming soon). Kits, the third panel
 * in the group, stays haxcms-system-settings' own. haxcms-system-settings
 * renders this element per panel with `view`.
 *
 * Plugins reads GET /system/api/v1/plugins and changes plugins with
 * POST /system/api/v1/plugins/{plugin}/enable and .../disable (spec/03 in
 * https://github.com/haxtheweb/haxcms-plugins). Changes are staged on the
 * page first, the way Drupal's module list works:
 *   - turning a plugin on also turns on what it requires (marked "needed by");
 *   - a plugin that requires one that is not installed cannot be turned on;
 *   - a plugin something enabled depends on cannot be turned off until that
 *     plugin is off;
 *   - required, locked and blocked plugins cannot be changed here;
 *   - `suggests` (works well with) are offered in the review, never forced.
 * Save opens a review listing every change; confirming runs the calls in
 * order (turn off dependents before what they need, turn on what is needed
 * first), shows each one's result and reloads the registry.
 *
 * With scope="site" the same screen is Site Settings › Plugins
 * (haxtheweb/issues#3506): `api` is the site adapter
 * (haxcms-elements utils/haxcms-site-plugins-api.js), so every call reaches
 * that site's plugin routes and a change is for that site only. What the
 * host decides stays the host's: a plugin on for every site shows as on and
 * can't be turned off here, blocked plugins and hidden helpers are left out
 * of the list (a helper is still named where something requires it), and
 * there is no "every site" choice.
 *
 * Each list holds only what can be turned on where it is shown (spec/03,
 * enableScopes and offered): the system screen leaves out plugins that are
 * turned on site by site, a site's leaves out system-only ones and those
 * this deployment does not offer its sites. One already on there stays
 * listed so it can be turned off. A site-by-site plugin with everySite is
 * on the system screen only to be turned on for every site.
 */
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import {
  HaxUiDialogTitlebarStyles,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import { haxcmsPluginTier } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSPluginTiers.js";
import { haxcmsPluginScreen } from "./haxcms-system-plugin-page.js";

/** a dependency reference may carry a version range: "comments-store@^1" */
function refId(ref) {
  return String(ref || "")
    .split("@")[0]
    .trim();
}

/** statuses that read as "needs attention" in the list */
const ATTENTION = ["inactive", "failed", "refused"];

export class HAXCMSSystemExtend extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-system-extend";
  }

  static get properties() {
    return {
      ...super.properties,
      /** which panel of the Extend group: plugins or suppliers */
      view: { type: String, reflect: true },
      /** whose plugins: the system's (System settings) or one site's (Site settings) */
      scope: { type: String, reflect: true },
      /**
       * the region names the site's theme draws (a Set), so an enable choice
       * of a region it doesn't draw is warned about; null when not known
       */
      drawnRegions: { attribute: false },
      /** the backend to call; AppHaxAPI when unset. Site settings passes the site adapter */
      api: { attribute: false },
      /**
       * the plugin to open on, for a screen that sends someone here:
       * { plugin, configure }. `configure` opens its settings, otherwise the
       * list is narrowed to it
       */
      show: { attribute: false },
      items: { state: true },
      loading: { state: true },
      loadError: { state: true },
      _filter: { state: true },
      _search: { state: true },
      _staged: { state: true },
      _expanded: { state: true },
      _review: { state: true },
      _picks: { state: true },
      _releasePicks: { state: true },
      // enable choices per plugin being turned on (spec/03, Enable choices)
      _choices: { state: true },
      // plugins with everySite the person chose to turn on for every site
      _everySite: { state: true },
      _saving: { state: true },
      _progress: { state: true },
      _announce: { state: true },
      _notice: { state: true },
      /** the plugin whose own page (Configure) is open, or "" */
      _configuring: { state: true },
    };
  }

  constructor() {
    super();
    this.view = "plugins";
    this.scope = "system";
    this.api = null;
    this.show = null;
    this.items = [];
    this.loading = false;
    this.loadError = "";
    this._filter = "all";
    this._search = "";
    // id -> the on/off state the person picked (only what differs from now)
    this._staged = {};
    // id -> ids that pulled it on because they require it
    this.__neededBy = {};
    // what the person turned on themselves (not pulled on by a requirement)
    this.__chosen = new Set();
    this._expanded = {};
    this._review = false;
    this._choices = {};
    this._everySite = {};
    this._picks = {};
    this._releasePicks = {};
    this._saving = false;
    this._progress = [];
    this._announce = "";
    this._notice = null;
    this._configuring = "";
    // the screen query the open plugin page was last drawn for
    this.__pageQuery = {};
    this.__loaded = false;
    this.t = {
      plugins: "Plugins",
      configure: "Configure",
      configureLabel: "Configure {title}",
      otherPlugins: "Other plugins",
      category_authoring: "Authoring",
      category_content: "Content",
      category_media: "Media",
      category_navigation: "Navigation",
      category_analytics: "Analytics",
      category_publishing: "Publishing",
      category_integration: "Integrations",
      category_administration: "Administration",
      category_security: "Security",
      category_accessibility: "Accessibility",
      category_assessment: "Assessment",
      category_performance: "Performance",
      category_developer: "Developer",
      category_themes: "Themes",
      category_seo: "Search engines",
      searchPlugins: "Search plugins",
      show: "Show",
      all: "All",
      enabled: "On",
      available: "Off",
      needsAttention: "Needs attention",
      pluginCount: "{on} of {total} on",
      loadingPlugins: "Loading plugins…",
      loadFailed: "Plugins could not be loaded.",
      tryAgain: "Try again",
      noPlugins: "No plugins are installed.",
      noMatches: "No plugins match.",
      plugin: "Plugin",
      status: "Status",
      onOff: "On",
      turnOn: "Turn on {title}",
      turnOff: "Turn off {title}",
      details: "Details",
      hideDetails: "Hide details",
      statusActive: "Active",
      statusAvailable: "Off",
      statusInactive: "On, not running",
      statusFailed: "Failed",
      statusRefused: "Refused",
      statusDisabled: "Off",
      willTurnOn: "Turns on when you save",
      willTurnOff: "Turns off when you save",
      neededBy: "Needed by {list}",
      required: "Required",
      requiredHelp: "HAX needs this plugin; it cannot be turned off.",
      locked: "Kept on",
      lockedHelp: "This deployment keeps this plugin on.",
      onEverywhere: "On for every site",
      onEverywhereHelp:
        "This HAXcms turns it on for every site, so only a system administrator can turn it off.",
      blocked: "Blocked",
      blockedHelp: "This deployment does not allow this plugin.",
      missing: "Needs {list}, which is not installed",
      missingShort: "Missing {list}",
      cannotRunHere: "Can't be turned on here. {reason}.",
      limitedHere: "Limited here. {reason}.",
      fullOnServer: "It works fully on a hosted HAXcms server.",
      needsElsewhere: "Needs {list}, which can't be turned on here",
      dependedOn: "{list} depends on it. Turn that off first.",
      requires: "Requires",
      requiredBy: "Required by",
      worksWellWith: "Works well with",
      recommended: "Recommended",
      notInstalled: "not installed",
      on: "on",
      off: "off",
      version: "Version",
      tier: "Tier",
      tierCore: "Core, required by HAX",
      tierOptional: "Optional, shipped with HAXcms",
      tierOptionalShort: "Optional",
      tierInstalled: "Installed by an administrator",
      tierSite: "One site",
      unmet: "Waiting on",
      limited: "Limited here",
      usedBySites: "Sites that turned it on",
      pendingChanges: "{count} unsaved changes",
      pendingChange: "1 unsaved change",
      noChanges: "No unsaved changes",
      discard: "Discard",
      reviewAndSave: "Review and save",
      reviewTitle: "Save plugin changes",
      reviewIntro: "These plugins change when you save.",
      turningOn: "Turn on",
      turningOff: "Turn off",
      alsoTurningOn: "Also turns on (required)",
      becauseOf: "because {list} requires it",
      recommendedPicks: "Recommended with these (optional)",
      recommendedBecause: "works well with {list}",
      releasePicks: "No longer needed (optional)",
      releaseBecause: "only {list} needed it",
      turnOffPick: "Also turn off {title}",
      keepOnPick: "Keep {title} on",
      unused: "Unused",
      cancel: "Cancel",
      confirmSave: "Save changes",
      choicesFor: "When turning on {title}",
      everySite: "Turn it on for every site instead",
      everySiteHint:
        "It does its work site by site, so turned on for the system alone it sets nothing up on your sites. Each site can turn it off again.",
      systemMustSet: "{need}. Only a system administrator can do this.",
      regionNotDrawn:
        "This site's theme has no “{region}” region, so this won't show on the site. It will if you change to a theme that has one.",
      regionPickOther:
        "This site's theme has no “{region}” region, so this won't show there. It does have: {list}.",
      everySiteOnly:
        "It does its work site by site, so this turns it on for every site. Each site can turn it off again.",
      everySiteResult: "On for {on} of {total} sites",
      saving: "Saving…",
      stepWaiting: "Waiting",
      stepWorking: "Working",
      stepDone: "Done",
      stepFailed: "Failed",
      stepSkipped: "Skipped",
      savedSummary: "Saved: {on} turned on, {off} turned off.",
      savedPartly:
        "Stopped at {title}: {message}. The changes before it were saved; the list shows what is on now.",
      unknownError: "the server did not save it",
      close: "Close",
      comingSoon: "Coming soon",
      // suppliers
      suppliersSoon:
        "Installing from suppliers is not hooked up yet. This is how it will look, so labels and capabilities can be settled first.",
      howSuppliersWork: "How suppliers work (kit-schema)",
      trustedSuppliers: "Trusted suppliers",
      trustedSuppliersHelp:
        "Places this system installs plugins, Kits and themes from. A supplier publishes a signed list at /.well-known/kit-supplier.json.",
      addSupplier: "Add a supplier",
      supplierAddress: "Supplier address",
      supplierAddressHelp:
        "The supplier's web address. HAX reads its definition and shows what it offers before anything is trusted.",
      checkSupplier: "Check supplier",
      browse: "Browse",
      remove: "Remove",
      offers: "Offers",
      trust: "Trust",
      trustOfficial: "Official, signed",
      trustDeployment: "Trusted by this deployment",
      trustPending: "Not trusted yet",
      lastChecked: "Checked {when}",
      catalog: "From your suppliers",
      catalogHelp:
        "What trusted suppliers offer. Installing checks requirements and asks before turning anything on.",
      install: "Install",
      installed: "Installed",
      runsOn: "Runs on",
      kindPlugin: "Plugin",
      kindKit: "Kit",
      kindTheme: "Theme",
      kindBlocks: "Blocks",
      targetServer: "Server",
      targetDesktop: "Desktop",
      targetBrowser: "Browser",
      by: "from {supplier}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-system-extend.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      ...HaxUiAdminSimpleFields,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          display: block;
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .tools {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          margin-bottom: var(--hax-ui-gap-lg);
        }
        /* the search names its own control, so its inner label is hidden
           as in the design browser */
        simple-fields-field.search {
          width: 240px;
          max-width: 100%;
        }
        simple-fields-field.search::part(label) {
          display: none;
        }
        simple-fields-field.search::part(field-main-inner) {
          flex: 1 1 auto;
        }
        .hax-ui-seg .n {
          margin-left: 4px;
          font-weight: var(--ddd-font-weight-medium, 500);
          color: var(--hax-ui-text-muted);
        }
        .tools .count {
          margin-left: auto;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        ul.list {
          list-style: none;
          margin: 0;
          padding: 0;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          overflow: hidden;
        }
        li.plugin + li.plugin {
          border-top: 1px solid var(--hax-ui-line);
        }
        li.plugin[data-changed] {
          background-color: var(--hax-ui-accent-soft);
        }
        .head {
          display: grid;
          grid-template-columns: auto minmax(0, 1fr) auto auto;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          padding: 10px 12px;
        }
        .row-acts {
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap-sm, 4px);
        }
        .name {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          gap: 2px 8px;
          min-width: 0;
        }
        .name strong {
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .name code,
        .mono {
          font-family: var(--ddd-font-secondary, monospace);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .why {
          grid-column: 2 / -1;
          display: flex;
          flex-wrap: wrap;
          gap: 4px 12px;
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .why span {
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .why simple-icon-lite {
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
        }
        .why .warn {
          color: var(--hax-ui-text);
        }
        .why .warn simple-icon-lite {
          color: var(--hax-ui-warning);
        }
        .why .stop simple-icon-lite {
          color: var(--hax-ui-danger);
        }
        .why .next simple-icon-lite {
          color: var(--hax-ui-accent-strong);
        }
        .hax-ui-pill simple-icon-lite {
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
        }
        .switch-cell {
          display: flex;
          align-items: center;
        }
        .detail {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          margin: 0;
          padding: 4px 12px 14px 60px;
        }
        .detail .wide {
          grid-column: 1 / -1;
        }
        .detail dt {
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text-muted);
        }
        .detail dd {
          margin: 2px 0 0;
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
        }
        .ref {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 1px 8px;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-pill);
          font-size: var(--hax-ui-admin-font-size-xs);
          background-color: var(--hax-ui-surface);
        }
        .ref[data-state="missing"] {
          border-color: var(--hax-ui-danger);
        }
        .ref[data-state="on"] {
          border-color: var(--hax-ui-success);
        }
        .ref .st {
          color: var(--hax-ui-text-muted);
        }
        .ref[data-kind="recommended"] {
          border-style: dashed;
        }
        /* stuck to the bottom edge of the scrolling body, past its padding,
           so no plugin row shows under the bar (haxtheweb/issues#3546) */
        .bar {
          position: sticky;
          bottom: calc(-1 * var(--haxcms-admin-body-pad-bottom, 0px));
          z-index: 1;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
          margin-top: var(--hax-ui-gap-lg);
          padding: 10px 12px;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-surface);
        }
        .bar .pending {
          margin-right: auto;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .bar .pending[data-dirty] {
          color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .notice {
          margin: 0 0 var(--hax-ui-gap-lg);
        }
        /* the review: a modal dialog drawn by hand, HAX UI frame */
        dialog {
          width: min(560px, calc(100vw - 32px));
          max-height: calc(100vh - 64px);
          padding: 0;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          box-shadow: var(--hax-ui-shadow-popover);
        }
        dialog::backdrop {
          background-color: rgb(0 0 0 / 45%);
        }
        .dlg-body {
          padding: 16px;
          overflow-y: auto;
          max-height: calc(100vh - 200px);
        }
        .dlg-body > p {
          margin: 0 0 12px;
        }
        .dlg-body h4 {
          margin: 16px 0 6px;
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text-muted);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .dlg-body h4:first-of-type {
          margin-top: 0;
        }
        .changes {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        /* the enable choices asked for a plugin being turned on */
        .choices {
          display: grid;
          gap: var(--ddd-spacing-3, 12px);
        }
        .changes li {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 0;
          border-top: 1px solid var(--hax-ui-line);
        }
        .changes li:first-child {
          border-top: 0;
        }
        .changes .grow {
          flex: 1 1 auto;
          min-width: 0;
        }
        .changes .sub {
          display: block;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .changes simple-icon-lite[data-tone="on"] {
          color: var(--hax-ui-success);
        }
        .changes simple-icon-lite[data-tone="off"] {
          color: var(--hax-ui-text-muted);
        }
        .changes simple-icon-lite[data-tone="failed"] {
          color: var(--hax-ui-danger);
        }
        .dlg-acts {
          display: flex;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
          padding: 12px 16px;
          border-top: 1px solid var(--hax-ui-line);
        }
        /* suppliers */
        .soon {
          margin: 0 0 var(--hax-ui-gap-lg);
        }
        section + section {
          margin-top: calc(var(--hax-ui-gap-lg) * 2);
        }
        h3.group-title {
          margin: 0 0 4px;
          font-size: var(--hax-ui-admin-font-size-lg);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        p.group-help {
          margin: 0 0 var(--hax-ui-gap-lg);
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .cards {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: var(--hax-ui-gap-lg);
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .card {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 12px;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-surface);
        }
        .card-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 8px;
        }
        .card h4 {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .card p {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .card .label {
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text-muted);
        }
        .chips {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
        }
        .card-acts {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: auto;
          padding-top: 4px;
        }
        .add-row {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          gap: var(--hax-ui-gap-md);
        }
        .add-row {
          position: relative;
        }
        .add-row .address-label {
          flex-basis: 100%;
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .add-row .address {
          flex: 1 1 260px;
        }
        .add-row .address-help {
          flex-basis: 100%;
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        /* coming soon: the field is off, its words stay readable outside */
        .add-row .address::part(label) {
          display: none;
        }
        @media (max-width: 640px) {
          .head {
            grid-template-columns: auto minmax(0, 1fr) auto;
          }
          .head .hax-ui-pill {
            grid-column: 2 / -1;
            grid-row: 2;
            justify-self: start;
          }
          .detail {
            padding-left: 12px;
          }
          simple-fields-field.search {
            width: 100%;
          }
          .tools .count {
            margin-left: 0;
          }
        }
      `,
    ];
  }

  /* ----------------------------------------------------------------
   * Backend
   * ---------------------------------------------------------------- */

  _backendApi() {
    if (this.api) {
      return this.api;
    }
    if (
      globalThis.AppHaxAPI &&
      typeof globalThis.AppHaxAPI.requestAvailability === "function"
    ) {
      return globalThis.AppHaxAPI.requestAvailability();
    }
    return globalThis.AppHaxAPI && globalThis.AppHaxAPI.instance
      ? globalThis.AppHaxAPI.instance
      : null;
  }

  /** a call's payload whatever envelope the backend wraps it in */
  _unwrap(response) {
    if (response && typeof response === "object" && "data" in response) {
      return response.data;
    }
    return response;
  }

  async _call(key, data = {}) {
    const api = this._backendApi();
    if (!api || typeof api.makeCall !== "function") {
      return { ok: false, message: "" };
    }
    try {
      const response = await api.makeCall(key, data);
      // an empty object is what makeCall answers when the backend has no
      // such operation (an older HAXcms without the plugin platform)
      if (
        !response ||
        typeof response !== "object" ||
        Object.keys(response).length === 0
      ) {
        return { ok: false, message: "" };
      }
      const status = Number(response.status || 200);
      if (status >= 400) {
        return {
          ok: false,
          status: status,
          message:
            (response.data && response.data.message) ||
            response.message ||
            response.error ||
            "",
          body: response,
        };
      }
      return { ok: true, data: this._unwrap(response) };
    } catch (e) {
      return { ok: false, message: e && e.message ? e.message : "" };
    }
  }

  load(force = false) {
    if (this.view !== "plugins" || (this.__loaded && !force)) {
      return Promise.resolve();
    }
    // one request at a time: connecting and the first render both ask
    if (!this.__loading) {
      this.__loading = this._load().finally(() => {
        this.__loading = null;
      });
    }
    return this.__loading;
  }

  async _load() {
    this.loading = true;
    this.loadError = "";
    const result = await this._call("listSystemPlugins");
    this.loading = false;
    if (!result.ok) {
      this.loadError = this.t.loadFailed;
      return;
    }
    const data = result.data;
    const list = Array.isArray(data)
      ? data
      : data && Array.isArray(data.items)
        ? data.items
        : [];
    this.items = list.filter((p) => p && p.id);
    this._openShown();
    this.__loaded = true;
  }

  connectedCallback() {
    super.connectedCallback();
    this._readAddress();
    this.load();
  }

  /* ----------------------------------------------------------------
   * Plugin pages (spec/07 7.1a): Configure opens a plugin's own page
   * ---------------------------------------------------------------- */

  /**
   * Whether its settings form is offered here: it has one, and this scope
   * saves it (spec/03 settingsEditable; a backend that says nothing does).
   */
  _hasSettings(p) {
    return !!p.settingsForm && p.settingsEditable !== false;
  }

  /**
   * What an unmet requirement asks for. A setting this scope can't save (an
   * API key, on a site) says who can.
   */
  _needText(p, u) {
    const need = u.message || u.key;
    return String(u.key || "").startsWith("settings.") &&
      p.settingsEditable === false
      ? this.t.systemMustSet.replace("{need}", () => need)
      : need;
  }

  /**
   * Whether its screen is offered here (haxcmsPluginScreen): a site has only
   * a site-only plugin's.
   */
  _hasScreen(p) {
    return !!haxcmsPluginScreen(p, this.scope);
  }

  /**
   * An active plugin with a settings form or a screen can be configured, and
   * so can one that is on but inactive with a settings form: it is often
   * waiting on a setting (an API key), and its page is where that is filled.
   */
  _configurable(p) {
    if (!p) {
      return false;
    }
    if (p.status === "active") {
      return this._hasSettings(p) || this._hasScreen(p);
    }
    return p.status === "inactive" && this._hasSettings(p);
  }

  /**
   * The list by admin.yaml panel.group, or the plugin's category when it
   * names no group (haxtheweb/issues#3559 S109); the rest come last
   */
  _groups(items) {
    const named = {};
    const rest = [];
    items.forEach((p) => {
      const group =
        p.admin && p.admin.panel && typeof p.admin.panel.group === "string"
          ? p.admin.panel.group.trim()
          : (p.category && this.t[`category_${p.category}`]) || "";
      if (group) {
        (named[group] = named[group] || []).push(p);
      } else {
        rest.push(p);
      }
    });
    const titles = Object.keys(named).sort((a, b) => a.localeCompare(b));
    if (!titles.length) {
      return [{ key: "all", title: "", items: rest }];
    }
    const out = titles.map((t, i) => ({
      key: `g${i}`,
      title: t,
      items: named[t],
    }));
    if (rest.length) {
      out.push({ key: "other", title: this.t.otherPlugins, items: rest });
    }
    return out;
  }

  /** opens on the plugin another screen asked for, once */
  _openShown() {
    const show = this.show;
    this.show = null;
    const p = show ? this.items.find((o) => o.id === show.plugin) : null;
    if (!p) {
      return;
    }
    if (show.configure && p.settingsForm && p.settingsEditable !== false) {
      this.configure(p.id);
    } else {
      this._filter = "all";
      this._search = p.title || p.id;
    }
  }

  /**
   * Open a plugin's page, or go back to the list with "". The plugin and its
   * screen query live in the address (?plugin=, ?pq=) so a reload or a
   * shared link returns to the same view.
   */
  configure(id = "") {
    this._configuring = id || "";
    this.__pageQuery = {};
    this._writeAddress();
  }

  _pageQueryChanged(e) {
    const detail = (e && e.detail) || {};
    if (detail.plugin !== this._configuring) {
      return;
    }
    this.__pageQuery = detail.query || {};
    this._writeAddress();
  }

  /** a site's plugins live inside the Site settings dialog, which owns the address */
  get _ownsAddress() {
    return this.scope !== "site";
  }

  _readAddress() {
    if (!globalThis.location || !this._ownsAddress) {
      return;
    }
    const params = new URLSearchParams(globalThis.location.search);
    const id = params.get("plugin") || "";
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)) {
      return;
    }
    this._configuring = id;
    try {
      const q = JSON.parse(params.get("pq") || "{}");
      this.__pageQuery =
        q && typeof q === "object" && !Array.isArray(q) ? q : {};
    } catch {
      this.__pageQuery = {};
    }
  }

  _writeAddress() {
    if (!globalThis.location || !globalThis.history || !this._ownsAddress) {
      return;
    }
    const url = new URL(globalThis.location.href);
    if (this._configuring) {
      url.searchParams.set("plugin", this._configuring);
      const q = this.__pageQuery || {};
      if (Object.keys(q).length) {
        url.searchParams.set("pq", JSON.stringify(q));
      } else {
        url.searchParams.delete("pq");
      }
    } else {
      url.searchParams.delete("plugin");
      url.searchParams.delete("pq");
    }
    if (url.href !== globalThis.location.href) {
      globalThis.history.replaceState(globalThis.history.state, "", url.href);
    }
  }

  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    if (changed.has("view") && this.view === "plugins") {
      this.load();
    }
    if (changed.has("_review") && this._review) {
      // the review is a modal dialog while it is open
      const dlg = this.shadowRoot && this.shadowRoot.querySelector("#review");
      if (dlg && !dlg.open && typeof dlg.showModal === "function") {
        dlg.showModal();
      }
    }
    if (changed.has("_staged")) {
      // the settings dialog asks before leaving a panel with unsaved changes
      this.dispatchEvent(
        new CustomEvent("haxcms-extend-dirty", {
          bubbles: true,
          composed: true,
          detail: { dirty: this.dirty },
        }),
      );
    }
  }

  /* ----------------------------------------------------------------
   * The staging model
   * ---------------------------------------------------------------- */

  get dirty() {
    return Object.keys(this._staged || {}).length > 0;
  }

  _byId() {
    const map = {};
    (this.items || []).forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }

  /** whether the plugin will be on after a save */
  _isOn(id) {
    if (Object.prototype.hasOwnProperty.call(this._staged, id)) {
      return this._staged[id];
    }
    const p = this._byId()[id];
    return !!(p && p.enabled);
  }

  _deps(p) {
    return (Array.isArray(p.dependencies) ? p.dependencies : []).map(refId);
  }

  _suggests(p) {
    return (Array.isArray(p.suggests) ? p.suggests : []).map(refId);
  }

  /** installed plugins that depend on this one */
  _dependents(id) {
    const byId = this._byId();
    const out = new Set(
      (byId[id] && Array.isArray(byId[id].dependents)
        ? byId[id].dependents
        : []
      ).map(refId),
    );
    (this.items || []).forEach((p) => {
      if (this._deps(p).includes(id)) {
        out.add(p.id);
      }
    });
    return [...out].filter((x) => byId[x]);
  }

  /** what this plugin requires that is not installed, following the chain */
  _missing(id, seen = new Set()) {
    const byId = this._byId();
    const p = byId[id];
    if (!p || seen.has(id)) {
      return [];
    }
    seen.add(id);
    const out = [];
    this._deps(p).forEach((d) => {
      if (!byId[d]) {
        out.push(d);
      } else {
        out.push(...this._missing(d, seen));
      }
    });
    return [...new Set(out)];
  }

  /** what it requires (all the way down) that is off and can't be turned on here */
  _outOfReach(id, seen = new Set()) {
    const byId = this._byId();
    const out = [];
    seen.add(id);
    this._deps(byId[id] || {}).forEach((d) => {
      if (seen.has(d) || !byId[d] || this._isOn(d)) {
        return;
      }
      if (!this._canTurnOn(byId[d])) {
        out.push(d);
      }
      out.push(...this._outOfReach(d, seen));
    });
    return [...new Set(out)];
  }

  _title(id) {
    const p = this._byId()[id];
    return p && p.title ? p.title : id;
  }

  _list(ids) {
    return ids.map((id) => this._title(id)).join(", ");
  }

  /**
   * Why the switch cannot move, or "" when it can.
   * @returns {{reason: string, tone: string}|null}
   */
  _lock(p) {
    const on = this._isOn(p.id);
    if (this._onEverywhere(p)) {
      return { reason: this.t.onEverywhereHelp, tone: "lock" };
    }
    if (p.required) {
      return { reason: this.t.requiredHelp, tone: "lock" };
    }
    if (p.locked) {
      return { reason: this.t.lockedHelp, tone: "lock" };
    }
    if (p.blocked) {
      return { reason: this.t.blockedHelp, tone: "stop" };
    }
    if (!on && this._unfit(p).length) {
      return {
        reason: this._fitText(p, this.t.cannotRunHere, this._unfit(p)),
        tone: "stop",
      };
    }
    if (!on) {
      const missing = this._missing(p.id);
      if (missing.length) {
        return {
          reason: this.t.missing.replace("{list}", () => missing.join(", ")),
          tone: "stop",
        };
      }
      const outOfReach = this._outOfReach(p.id);
      if (outOfReach.length) {
        return {
          reason: this.t.needsElsewhere.replace("{list}", () =>
            this._list(outOfReach),
          ),
          tone: "stop",
        };
      }
      return null;
    }
    const holding = this._dependents(p.id).filter((d) => this._isOn(d));
    if (holding.length) {
      return {
        reason: this.t.dependedOn.replace("{list}", () => this._list(holding)),
        tone: "lock",
      };
    }
    return null;
  }

  _stage(id, value) {
    const p = this._byId()[id];
    const staged = { ...this._staged };
    if (p && !!p.enabled === value) {
      delete staged[id];
    } else {
      staged[id] = value;
    }
    this._staged = staged;
  }

  _turnOn(id, by = null) {
    if (by) {
      const list = new Set(this.__neededBy[id] || []);
      list.add(by);
      this.__neededBy = { ...this.__neededBy, [id]: [...list] };
    }
    if (this._isOn(id)) {
      return;
    }
    this._stage(id, true);
    const p = this._byId()[id];
    if (p) {
      this._deps(p).forEach((d) => this._turnOn(d, id));
    }
  }

  _turnOff(id) {
    this._stage(id, false);
    // what only this plugin pulled on goes back to how it was
    const next = {};
    const released = [];
    Object.keys(this.__neededBy).forEach((dep) => {
      const left = (this.__neededBy[dep] || []).filter((x) => x !== id);
      if (left.length) {
        next[dep] = left;
      } else {
        released.push(dep);
      }
    });
    this.__neededBy = next;
    released.forEach((dep) => {
      const p = this._byId()[dep];
      if (
        p &&
        !p.enabled &&
        !this.__chosen.has(dep) &&
        this._staged[dep] === true &&
        !this._dependents(dep).some((d) => this._isOn(d))
      ) {
        this._turnOff(dep);
      }
    });
  }

  _toggle(p) {
    if (this._lock(p) || this._saving) {
      return;
    }
    if (this._isOn(p.id)) {
      this.__chosen.delete(p.id);
      this._turnOff(p.id);
    } else {
      this.__chosen.add(p.id);
      this._turnOn(p.id);
    }
    this._notice = null;
  }

  discard() {
    this._staged = {};
    this.__neededBy = {};
    this.__chosen = new Set();
    this._choices = {};
    this._everySite = {};
    this._picks = {};
    this._releasePicks = {};
    this._notice = null;
  }

  /* ----------------------------------------------------------------
   * Review and save
   * ---------------------------------------------------------------- */

  /** the changes in the order they must run, with why */
  _plan() {
    const byId = this._byId();
    const ids = Object.keys(this._staged);
    const ons = ids.filter((id) => this._staged[id]);
    const offs = ids.filter((id) => !this._staged[id]);
    // turn on what is needed first: depth-first over requirements
    const onOrder = [];
    const visit = (id, seen) => {
      if (seen.has(id) || !ons.includes(id) || onOrder.includes(id)) {
        return;
      }
      seen.add(id);
      const p = byId[id];
      if (p) {
        this._deps(p).forEach((d) => visit(d, seen));
      }
      onOrder.push(id);
    };
    ons.forEach((id) => visit(id, new Set()));
    // turn off dependents before what they need
    const offOrder = [];
    const visitOff = (id, seen) => {
      if (seen.has(id) || !offs.includes(id) || offOrder.includes(id)) {
        return;
      }
      seen.add(id);
      this._dependents(id).forEach((d) => visitOff(d, seen));
      offOrder.push(id);
    };
    offs.forEach((id) => visitOff(id, new Set()));
    return { onOrder, offOrder };
  }

  /** recommended companions of what turns on that are installed and off */
  _recommendations() {
    const byId = this._byId();
    const out = {};
    Object.keys(this._staged)
      .filter((id) => this._staged[id])
      .forEach((id) => {
        const p = byId[id];
        if (!p) {
          return;
        }
        this._suggests(p).forEach((s) => {
          const target = byId[s];
          if (
            target &&
            !this._isOn(s) &&
            !target.blocked &&
            this._canTurnOn(target) &&
            this._missing(s).length === 0 &&
            this._outOfReach(s).length === 0
          ) {
            out[s] = [...(out[s] || []), id];
          }
        });
      });
    return out;
  }

  /**
   * Plugins that are on only because something being turned off required
   * them: nothing else that stays on needs them. The review offers them,
   * unticked, so turning Astro off can also turn off what it pulled in
   * (haxtheweb/issues#3508). Locked and staged plugins are left alone.
   */
  _releasable() {
    const byId = this._byId();
    const goingOff = new Set(
      Object.keys(this._staged).filter((id) => this._staged[id] === false),
    );
    const out = {};
    const visit = (id, because) => {
      const p = byId[id];
      if (!p) {
        return;
      }
      this._deps(p).forEach((d) => {
        const dep = byId[d];
        if (
          !dep ||
          dep.locked ||
          !this._isOn(d) ||
          goingOff.has(d) ||
          Object.prototype.hasOwnProperty.call(this._staged, d)
        ) {
          return;
        }
        const stillNeeded = this._dependents(d).some(
          (x) => this._isOn(x) && !goingOff.has(x) && !out[x],
        );
        if (stillNeeded) {
          return;
        }
        out[d] = [...new Set([...(out[d] || []), because])];
        visit(d, because);
      });
    };
    goingOff.forEach((id) => visit(id, id));
    return out;
  }

  /** open the review; resolves with whether the changes were saved */
  save() {
    if (!this.dirty || this._saving) {
      return Promise.resolve(false);
    }
    this._picks = {};
    this._releasePicks = {};
    this._choices = {};
    this._everySite = {};
    this._progress = [];
    this._review = true;
    return new Promise((resolve) => {
      this.__reviewDone = resolve;
    });
  }

  _closeReview(saved = false) {
    if (this._saving) {
      return;
    }
    this._review = false;
    const done = this.__reviewDone;
    this.__reviewDone = null;
    if (done) {
      done(saved);
    }
  }

  /** the enable choices a plugin asks here (its registry entry, spec/03) */
  _enableFields(id) {
    const p = this._byId()[id];
    return p && Array.isArray(p.enableOptions) ? p.enableOptions : [];
  }

  /** on a site's list, a plugin the system turned on for every site */
  _onEverywhere(p) {
    return this.scope === "site" && !!p && p.scope === "system";
  }

  /** whether its enableScopes include a scope (both when it says nothing) */
  _inScope(p, scope) {
    return (
      !Array.isArray(p.enableScopes) ||
      !p.enableScopes.length ||
      p.enableScopes.includes(scope)
    );
  }

  /** whether the backend would turn it on from this screen (spec/03) */
  _canTurnOn(p) {
    if (this._unfit(p).length) {
      return false;
    }
    return this._scopeFits(p);
  }

  /**
   * What the place this HAXcms runs in (a server, the desktop app, a browser
   * tab) can't give the plugin that it can't do without (haxcms-plugins
   * spec/14). An older backend doesn't say, so nothing is held back.
   */
  _unfit(p) {
    return p && Array.isArray(p.unfit) ? p.unfit : [];
  }

  /** what won't work here while it runs; not said of one that can't run */
  _limited(p) {
    return Array.isArray(p.limited) && !this._unfit(p).length ? p.limited : [];
  }

  /** why it can't run, or is limited, here, and whether a server is different */
  _fitText(p, sentence, list) {
    const reason = list.map((l) => l.message || l.key).join(". ");
    const text = sentence.replace("{reason}", () => reason);
    return p.targets && p.targets.server === "full"
      ? `${text} ${this.t.fullOnServer}`
      : text;
  }

  /** whether this scope is one the plugin can be turned on in */
  _scopeFits(p) {
    if (this.scope === "site") {
      return this._inScope(p, "site") && p.offered !== false;
    }
    return this._inScope(p, "system") || p.everySite === true;
  }

  /**
   * What the list shows: what can be turned on here, and what is on here
   * already (an older record can still be turned off). A site's list also
   * leaves out blocked plugins and hidden helpers (spec/03).
   */
  _listed(p) {
    if (this.scope !== "site") {
      return this._scopeFits(p) || !!p.enabled;
    }
    return (
      !p.blocked &&
      p.hidden !== true &&
      (this._scopeFits(p) || (!!p.enabled && !this._onEverywhere(p)))
    );
  }

  /** whether the plugin does its work site by site (spec/03, Every site) */
  _offersEverySite(id) {
    if (this.scope === "site") {
      return false;
    }
    const p = this._byId()[id];
    return !!(p && p.everySite === true);
  }

  /** on the system screen, a plugin that can only be on for every site */
  _onlyEverySite(id) {
    return (
      this._offersEverySite(id) && !this._inScope(this._byId()[id], "system")
    );
  }

  /**
   * What an enable call sends: the plugin, its enable choices (left out ones
   * take their defaults on the backend) or, when the person chose it,
   * everySite, which turns it on site by site instead of for the system.
   */
  _enableBody(id) {
    if (
      this._onlyEverySite(id) ||
      (this._everySite[id] && this._offersEverySite(id))
    ) {
      return { plugin: id, everySite: true };
    }
    const options = this._choices[id];
    return options && Object.keys(options).length
      ? { plugin: id, options }
      : { plugin: id };
  }

  /** what an enable choice is set to: what was picked, else its default */
  _choiceValue(id, f) {
    const given = this._choices[id] || {};
    return Object.prototype.hasOwnProperty.call(given, f.property)
      ? given[f.property]
      : f.default;
  }

  /**
   * A warning when a `region` choice is set to a region this site's theme
   * doesn't draw: the plugin would be on with nothing to see.
   */
  _regionWarning(id, f) {
    const options = f.options || {};
    const value = this._choiceValue(id, f);
    if (
      f.property !== "region" ||
      f.inputMethod !== "select" ||
      !(this.drawnRegions instanceof Set) ||
      !value ||
      this.drawnRegions.has(value)
    ) {
      return "";
    }
    const drawn = Object.keys(options).filter((k) => this.drawnRegions.has(k));
    return (drawn.length ? this.t.regionPickOther : this.t.regionNotDrawn)
      .replace("{region}", () => options[value] || value)
      .replace("{list}", () => drawn.map((k) => options[k]).join(", "));
  }

  /** one enable choice as a simple-fields field, seeded with its default */
  _renderChoice(id, f) {
    const type =
      { boolean: "checkbox", select: "select" }[f.inputMethod] || "text";
    const value = this._choiceValue(id, f);
    const warning = this._regionWarning(id, f);
    return html`<simple-fields-field
        class="hax-ui-simple-field"
        type="${type}"
        label="${f.title || f.property}"
        description="${f.description || ""}"
        .options="${type === "select" ? f.options || {} : undefined}"
        .value="${type === "checkbox" ? !!value : value === undefined || value === null ? "" : value}"
        @value-changed="${(e) => {
          let next = e.detail ? e.detail.value : undefined;
          if (type === "checkbox") {
            next = !!next;
          }
          this._choices = {
            ...this._choices,
            [id]: { ...(this._choices[id] || {}), [f.property]: next },
          };
        }}"
      ></simple-fields-field>
      <div role="status">
        ${
          warning
            ? html`<div
                class="hax-ui-callout"
                data-tone="warning"
                data-testid="haxcms-system-extend-region-warning"
              >
                <p>${warning}</p>
              </div>`
            : nothing
        }
      </div>`;
  }

  /** the choices asked for the plugins being turned on, and every site */
  _renderChoices(ids) {
    const asking = ids.filter(
      (id) => this._enableFields(id).length || this._offersEverySite(id),
    );
    if (!asking.length) {
      return nothing;
    }
    return asking.map((id) => {
      const only = this._onlyEverySite(id);
      const every = only || !!this._everySite[id];
      const label = this.t.everySite;
      return html`<h4>
          ${this.t.choicesFor.replace("{title}", () => this._title(id))}
        </h4>
        <div class="choices">
          ${only ? html`<p>${this.t.everySiteOnly}</p>` : nothing}
          ${
            this._offersEverySite(id) && !only
              ? html`<ul class="changes">
                  <li>
                    <button
                      type="button"
                      class="hax-ui-switch"
                      role="switch"
                      data-testid="haxcms-system-extend-every-site"
                      aria-checked="${every ? "true" : "false"}"
                      aria-label="${label}"
                      @click="${() => {
                        this._everySite = { ...this._everySite, [id]: !every };
                      }}"
                    ></button>
                    <span class="grow"
                      >${label}<span class="sub"
                        >${this.t.everySiteHint}</span
                      ></span
                    >
                  </li>
                </ul>`
              : nothing
          }
          ${
            every
              ? nothing
              : this._enableFields(id).map((f) => this._renderChoice(id, f))
          }
        </div>`;
    });
  }

  async _confirm() {
    // recommended picks join the plan as ordinary turn-ons
    Object.keys(this._picks)
      .filter((id) => this._picks[id])
      .forEach((id) => {
        this.__chosen.add(id);
        this._turnOn(id);
      });
    // what the person also chose to turn off because nothing needs it now
    const releasable = this._releasable();
    Object.keys(this._releasePicks || {})
      .filter((id) => this._releasePicks[id] && releasable[id])
      .forEach((id) => this._stage(id, false));
    const { onOrder, offOrder } = this._plan();
    const steps = [
      ...offOrder.map((id) => ({ id, action: "off", state: "waiting" })),
      ...onOrder.map((id) => ({ id, action: "on", state: "waiting" })),
    ];
    this._progress = steps;
    this._saving = true;
    let failed = null;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (failed) {
        step.state = "skipped";
        continue;
      }
      step.state = "working";
      this._progress = [...steps];
      const result = await this._call(
        step.action === "on" ? "enableSystemPlugin" : "disableSystemPlugin",
        step.action === "on" ? this._enableBody(step.id) : { plugin: step.id },
      );
      if (result.ok) {
        step.state = "done";
        // turned on for every site: say how many sites it is on for now
        const sites =
          result.data && Array.isArray(result.data.siteResults)
            ? result.data.siteResults
            : null;
        if (sites) {
          step.message = this.t.everySiteResult
            .replace("{on}", () => sites.filter((r) => r.status === 200).length)
            .replace("{total}", () => sites.length);
        }
      } else {
        step.state = "failed";
        step.message = result.message || this.t.unknownError;
        failed = step;
      }
      this._progress = [...steps];
    }
    this._saving = false;
    const on = steps.filter(
      (s) => s.state === "done" && s.action === "on",
    ).length;
    const off = steps.filter(
      (s) => s.state === "done" && s.action === "off",
    ).length;
    // what is on now comes from the registry, never from what was asked
    this._staged = {};
    this.__neededBy = {};
    this.__chosen = new Set();
    this._picks = {};
    this._releasePicks = {};
    this._choices = {};
    this._everySite = {};
    await this.load(true);
    // the dashboard's importers and Kits come from what is on: tell it to
    // read them again instead of waiting for a reload (haxtheweb/issues#3508)
    if (steps.some((s) => s.state === "done")) {
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-plugins-changed", {
          detail: { steps: steps.map((s) => ({ ...s })) },
        }),
      );
    }
    if (failed) {
      this._notice = {
        tone: "danger",
        text: this.t.savedPartly
          .replace("{title}", () => this._title(failed.id))
          .replace("{message}", () => failed.message),
      };
      this._announce = this._notice.text;
      // leave the review open on its results so the failure is read
      return;
    }
    this._notice = {
      tone: "success",
      text: this.t.savedSummary
        .replace("{on}", () => on)
        .replace("{off}", () => off),
    };
    this._announce = this._notice.text;
    this._closeReview(true);
    // the switch or button this was saved from can be a long way down the
    // list: bring the result into view and put focus on it
    // (haxtheweb/issues#3559 S16, S24)
    await this.updateComplete;
    const notice = this.shadowRoot && this.shadowRoot.querySelector("#notice");
    if (notice) {
      notice.scrollIntoView({ block: "center" });
      notice.focus({ preventScroll: true });
    }
  }

  /* ----------------------------------------------------------------
   * Rendering: plugins
   * ---------------------------------------------------------------- */

  _statusTone(p) {
    switch (p.status) {
      case "active":
        return { tone: "success", icon: HaxUiAdminIcons.check };
      case "inactive":
        return { tone: "warning", icon: HaxUiAdminIcons.warning };
      case "failed":
      case "refused":
        return { tone: "danger", icon: HaxUiAdminIcons.error };
      default:
        return { tone: "muted", icon: "" };
    }
  }

  _statusLabel(p) {
    const map = {
      active: this.t.statusActive,
      available: this.t.statusAvailable,
      inactive: this.t.statusInactive,
      failed: this.t.statusFailed,
      refused: this.t.statusRefused,
      disabled: this.t.statusDisabled,
    };
    return map[p.status] || p.status || "";
  }

  _views() {
    const items = (this.items || []).filter((p) => this._listed(p));
    return [
      { id: "all", label: this.t.all, count: items.length },
      {
        id: "on",
        label: this.t.enabled,
        count: items.filter((p) => this._isOn(p.id)).length,
      },
      {
        id: "off",
        label: this.t.available,
        count: items.filter((p) => !this._isOn(p.id)).length,
      },
      {
        id: "attention",
        label: this.t.needsAttention,
        count: items.filter((p) => ATTENTION.includes(p.status)).length,
      },
    ];
  }

  _visible() {
    const q = (this._search || "").trim().toLowerCase();
    return (this.items || []).filter((p) => {
      if (!this._listed(p)) {
        return false;
      }
      if (this._filter === "on" && !this._isOn(p.id)) {
        return false;
      }
      if (this._filter === "off" && this._isOn(p.id)) {
        return false;
      }
      if (this._filter === "attention" && !ATTENTION.includes(p.status)) {
        return false;
      }
      if (!q) {
        return true;
      }
      return `${p.title || ""} ${p.id} ${p.description || ""}`
        .toLowerCase()
        .includes(q);
    });
  }

  _renderTools() {
    const items = (this.items || []).filter((p) => this._listed(p));
    const on = items.filter((p) => this._isOn(p.id)).length;
    return html`
      <div class="tools">
        <simple-fields-field
          class="hax-ui-simple-field compact search"
          type="search"
          label="${this.t.searchPlugins}"
          placeholder="${this.t.searchPlugins}"
          .value=${this._search}
          @value-changed=${(e) => {
            this._search = (e.detail && e.detail.value) || "";
          }}
        ></simple-fields-field>
        <div class="hax-ui-seg" role="group" aria-label="${this.t.show}">
          ${this._views().map(
            (v) =>
              html`<button
                type="button"
                aria-pressed="${this._filter === v.id ? "true" : "false"}"
                @click="${() => {
                  this._filter = v.id;
                }}"
              >
                ${v.label}<span class="n">${v.count}</span>
              </button>`,
          )}
        </div>
        <span class="count"
          >${this.t.pluginCount
            .replace("{on}", () => on)
            .replace("{total}", () => items.length)}</span
        >
      </div>
    `;
  }

  _renderWhy(p) {
    const out = [];
    const staged = Object.prototype.hasOwnProperty.call(this._staged, p.id);
    const lock = this._lock(p);
    if (staged) {
      const neededBy = this.__neededBy[p.id] || [];
      out.push(
        html`<span class="next"
          ><simple-icon-lite
            icon="${HaxUiAdminIcons.info}"
            aria-hidden="true"
          ></simple-icon-lite
          >${this._staged[p.id] ? this.t.willTurnOn : this.t.willTurnOff}${
            neededBy.length
              ? html`,
                ${this.t.neededBy.replace("{list}", () => this._list(neededBy))}`
              : nothing
          }</span
        >`,
      );
    }
    if (lock) {
      out.push(
        html`<span class="${lock.tone === "stop" ? "stop" : ""}"
          ><simple-icon-lite
            icon="${
              lock.tone === "stop"
                ? HaxUiAdminIcons.error
                : HaxUiAdminIcons.lock
            }"
            aria-hidden="true"
          ></simple-icon-lite
          >${lock.reason}</span
        >`,
      );
    }
    if (this._limited(p).length) {
      out.push(
        html`<span class="warn"
          ><simple-icon-lite
            icon="${HaxUiAdminIcons.info}"
            aria-hidden="true"
          ></simple-icon-lite
          >${this._fitText(p, this.t.limitedHere, this._limited(p))}</span
        >`,
      );
    }
    const unmet = Array.isArray(p.unmet) ? p.unmet : [];
    unmet
      .filter((u) => !String(u.key || "").startsWith("dependency"))
      .forEach((u) => {
        out.push(
          html`<span class="warn"
            ><simple-icon-lite
              icon="${HaxUiAdminIcons.warning}"
              aria-hidden="true"
            ></simple-icon-lite
            >${this._needText(p, u)}</span
          >`,
        );
      });
    if (p.status === "failed" && p.reason) {
      out.push(
        html`<span class="stop"
          ><simple-icon-lite
            icon="${HaxUiAdminIcons.error}"
            aria-hidden="true"
          ></simple-icon-lite
          >${p.reason}</span
        >`,
      );
    }
    if (!out.length) {
      return nothing;
    }
    return html`<p class="why" id="why-${p.id}">${out}</p>`;
  }

  _refChip(id, kind = "") {
    const byId = this._byId();
    const installed = !!byId[id];
    const on = installed && this._isOn(id);
    const state = !installed ? "missing" : on ? "on" : "off";
    const label = !installed
      ? this.t.notInstalled
      : on
        ? this.t.on
        : this.t.off;
    return html`<span class="ref" data-state="${state}" data-kind="${kind}"
      >${this._title(id)} <span class="st">(${label})</span></span
    >`;
  }

  /** Core, Optional, Installed or Site (shared with the site plugin screen) */
  _tierLabel(p) {
    switch (haxcmsPluginTier(p.tier)) {
      case "core":
        return this.t.tierCore;
      case "optional":
        return this.t.tierOptional;
      case "site":
        return this.t.tierSite;
      default:
        return this.t.tierInstalled;
    }
  }

  _renderDetail(p) {
    const deps = this._deps(p);
    const dependents = this._dependents(p.id);
    const suggests = this._suggests(p);
    const limited = this._limited(p);
    const sites = Array.isArray(p.sites) ? p.sites : [];
    return html`
      <dl class="detail" id="detail-${p.id}">
        ${
          p.description
            ? html`<div class="wide">
                <dd>${p.description}</dd>
              </div>`
            : nothing
        }
        <div>
          <dt>${this.t.version}</dt>
          <dd class="mono">${p.version || "—"}</dd>
        </div>
        <div>
          <dt>${this.t.tier}</dt>
          <dd>${this._tierLabel(p)}</dd>
        </div>
        ${
          deps.length
            ? html`<div>
                <dt>${this.t.requires}</dt>
                <dd>${deps.map((d) => this._refChip(d))}</dd>
              </div>`
            : nothing
        }
        ${
          dependents.length
            ? html`<div>
                <dt>${this.t.requiredBy}</dt>
                <dd>${dependents.map((d) => this._refChip(d))}</dd>
              </div>`
            : nothing
        }
        ${
          suggests.length
            ? html`<div>
                <dt>${this.t.worksWellWith} (${this.t.recommended})</dt>
                <dd>${suggests.map((d) => this._refChip(d, "recommended"))}</dd>
              </div>`
            : nothing
        }
        ${
          limited.length
            ? html`<div>
                <dt>${this.t.limited}</dt>
                <dd>
                  ${limited.map((l) => html`<span>${l.message || l.key}</span>`)}
                </dd>
              </div>`
            : nothing
        }
        ${
          sites.length
            ? html`<div>
                <dt>${this.t.usedBySites}</dt>
                <dd>
                  ${sites.map((s) => html`<span class="ref">${s}</span>`)}
                </dd>
              </div>`
            : nothing
        }
      </dl>
    `;
  }

  _renderPlugin(p) {
    const on = this._isOn(p.id);
    const lock = this._lock(p);
    const changed = Object.prototype.hasOwnProperty.call(this._staged, p.id);
    const open = !!this._expanded[p.id];
    const tone = this._statusTone(p);
    const title = p.title || p.id;
    const switchLabel = (on ? this.t.turnOff : this.t.turnOn).replace(
      "{title}",
      () => title,
    );
    const badges = [];
    if (this._onEverywhere(p)) {
      badges.push(this.t.onEverywhere);
    } else if (p.required) {
      badges.push(this.t.required);
    } else if (p.locked) {
      badges.push(this.t.locked);
    }
    if (p.blocked) {
      badges.push(this.t.blocked);
    }
    return html`
      <li class="plugin" ?data-changed="${changed}">
        <div class="head">
          <span class="switch-cell">
            <button
              type="button"
              class="hax-ui-switch"
              role="switch"
              aria-checked="${on ? "true" : "false"}"
              aria-label="${switchLabel}"
              aria-describedby="${lock || changed || this._limited(p).length ? `why-${p.id}` : nothing}"
              aria-disabled="${lock || this._saving ? "true" : "false"}"
              title="${lock ? lock.reason : switchLabel}"
              @click="${() => this._toggle(p)}"
            ></button>
          </span>
          <span class="name">
            <strong>${title}</strong>
            <code>${p.id}</code>
            ${badges.map(
              (b) =>
                html`<span class="hax-ui-pill" data-tone="muted"
                  ><simple-icon-lite
                    icon="${HaxUiAdminIcons.lock}"
                    aria-hidden="true"
                  ></simple-icon-lite
                  >${b}</span
                >`,
            )}
            ${
              haxcmsPluginTier(p.tier) === "optional"
                ? html`<span
                    class="hax-ui-pill"
                    data-tone="muted"
                    title="${this.t.tierOptional}"
                    >${this.t.tierOptionalShort}</span
                  >`
                : nothing
            }
          </span>
          <span class="hax-ui-pill" data-tone="${tone.tone}"
            >${
              tone.icon
                ? html`<simple-icon-lite
                    icon="${tone.icon}"
                    aria-hidden="true"
                  ></simple-icon-lite>`
                : nothing
            }${this._statusLabel(p)}</span
          >
          <span class="row-acts">
            ${
              this._configurable(p)
                ? html`<button
                    type="button"
                    class="hax-ui-btn ghost configure"
                    aria-label="${this.t.configureLabel.replace(
                      "{title}",
                      () => title,
                    )}"
                    @click="${() => this.configure(p.id)}"
                  >
                    <simple-icon-lite
                      icon="icons:build"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    ${this.t.configure}
                  </button>`
                : nothing
            }
            <button
              type="button"
              class="hax-ui-btn ghost"
              aria-expanded="${open ? "true" : "false"}"
              aria-controls="detail-${p.id}"
              @click="${() => {
                this._expanded = { ...this._expanded, [p.id]: !open };
              }}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.details}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${open ? this.t.hideDetails : this.t.details}
              <span class="sr-only">: ${title}</span>
            </button>
          </span>
          ${this._renderWhy(p)}
        </div>
        ${open ? this._renderDetail(p) : nothing}
      </li>
    `;
  }

  _renderBar() {
    const count = Object.keys(this._staged).length;
    const text = !count
      ? this.t.noChanges
      : count === 1
        ? this.t.pendingChange
        : this.t.pendingChanges.replace("{count}", () => count);
    return html`
      <div class="bar">
        <span class="pending" ?data-dirty="${count > 0}">${text}</span>
        <button
          type="button"
          class="hax-ui-btn ghost"
          ?disabled="${!count || this._saving}"
          @click="${() => this.discard()}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.close}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.discard}
        </button>
        <button
          type="button"
          class="hax-ui-btn primary"
          ?disabled="${!count || this._saving}"
          @click="${() => this.save()}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.check}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.reviewAndSave}
        </button>
      </div>
    `;
  }

  _stepIcon(step) {
    switch (step.state) {
      case "done":
        return html`<simple-icon-lite
          icon="${HaxUiAdminIcons.check}"
          data-tone="on"
          aria-hidden="true"
        ></simple-icon-lite>`;
      case "failed":
        return html`<simple-icon-lite
          icon="${HaxUiAdminIcons.error}"
          data-tone="failed"
          aria-hidden="true"
        ></simple-icon-lite>`;
      case "working":
        return html`<simple-icon-lite
          icon="${HaxUiAdminIcons.refresh}"
          data-tone="off"
          aria-hidden="true"
        ></simple-icon-lite>`;
      default:
        return html`<simple-icon-lite
          icon="${HaxUiAdminIcons.more}"
          data-tone="off"
          aria-hidden="true"
        ></simple-icon-lite>`;
    }
  }

  _stepLabel(step) {
    return (
      {
        waiting: this.t.stepWaiting,
        working: this.t.stepWorking,
        done: this.t.stepDone,
        failed: this.t.stepFailed,
        skipped: this.t.stepSkipped,
      }[step.state] || ""
    );
  }

  _renderReviewBody() {
    if (this._progress.length) {
      return html`
        <ul class="changes" aria-live="polite">
          ${this._progress.map(
            (s) =>
              html`<li>
                ${this._stepIcon(s)}
                <span class="grow"
                  >${s.action === "on" ? this.t.turningOn : this.t.turningOff}:
                  ${this._title(s.id)}${
                    s.message
                      ? html`<span class="sub">${s.message}</span>`
                      : nothing
                  }</span
                >
                <span
                  class="hax-ui-pill"
                  data-tone="${
                    s.state === "done"
                      ? "success"
                      : s.state === "failed"
                        ? "danger"
                        : "muted"
                  }"
                  >${this._stepLabel(s)}</span
                >
              </li>`,
          )}
        </ul>
      `;
    }
    const { onOrder, offOrder } = this._plan();
    const needed = onOrder.filter(
      (id) => this.__neededBy[id] && !this.__chosen.has(id),
    );
    const chosen = onOrder.filter((id) => !needed.includes(id));
    const recs = this._recommendations();
    const releasable = this._releasable();
    return html`
      <p>${this.t.reviewIntro}</p>
      ${
        chosen.length
          ? html`<h4>${this.t.turningOn}</h4>
              <ul class="changes">
                ${chosen.map(
                  (id) =>
                    html`<li>
                      <simple-icon-lite
                        icon="${HaxUiAdminIcons.check}"
                        data-tone="on"
                        aria-hidden="true"
                      ></simple-icon-lite>
                      <span class="grow">${this._title(id)}</span>
                    </li>`,
                )}
              </ul>`
          : nothing
      }
      ${this._renderChoices(chosen)}
      ${
        needed.length
          ? html`<h4>${this.t.alsoTurningOn}</h4>
              <ul class="changes">
                ${needed.map(
                  (id) =>
                    html`<li>
                      <simple-icon-lite
                        icon="${HaxUiAdminIcons.lock}"
                        data-tone="on"
                        aria-hidden="true"
                      ></simple-icon-lite>
                      <span class="grow"
                        >${this._title(id)}<span class="sub"
                          >${this.t.becauseOf.replace("{list}", () =>
                            this._list(this.__neededBy[id]),
                          )}</span
                        ></span
                      >
                    </li>`,
                )}
              </ul>`
          : nothing
      }
      ${
        offOrder.length
          ? html`<h4>${this.t.turningOff}</h4>
              <ul class="changes">
                ${offOrder.map(
                  (id) =>
                    html`<li>
                      <simple-icon-lite
                        icon="${HaxUiAdminIcons.close}"
                        data-tone="off"
                        aria-hidden="true"
                      ></simple-icon-lite>
                      <span class="grow">${this._title(id)}</span>
                    </li>`,
                )}
              </ul>`
          : nothing
      }
      ${
        Object.keys(releasable).length
          ? html`<h4>${this.t.releasePicks}</h4>
              <ul class="changes">
                ${Object.keys(releasable).map((id) => {
                  // the switch is the plugin: on keeps it on, off turns it
                  // off with the rest (haxtheweb/issues#3542 H1). It starts
                  // on: turning it off is the optional choice
                  const picked = !!(this._releasePicks || {})[id];
                  const label = this.t.keepOnPick.replace("{title}", () =>
                    this._title(id),
                  );
                  return html`<li>
                    <button
                      type="button"
                      class="hax-ui-switch"
                      role="switch"
                      data-testid="haxcms-system-extend-release-pick"
                      aria-checked="${picked ? "false" : "true"}"
                      aria-label="${label}"
                      @click="${() => {
                        this._releasePicks = {
                          ...(this._releasePicks || {}),
                          [id]: !picked,
                        };
                      }}"
                    ></button>
                    <span class="grow"
                      >${this._title(id)}<span class="sub"
                        >${this.t.releaseBecause.replace("{list}", () =>
                          this._list(releasable[id]),
                        )}</span
                      ></span
                    >
                    <span class="hax-ui-pill" data-tone="muted"
                      >${this.t.unused}</span
                    >
                  </li>`;
                })}
              </ul>`
          : nothing
      }
      ${
        Object.keys(recs).length
          ? html`<h4>${this.t.recommendedPicks}</h4>
              <ul class="changes">
                ${Object.keys(recs).map((id) => {
                  const picked = !!this._picks[id];
                  const label = this.t.turnOn.replace("{title}", () =>
                    this._title(id),
                  );
                  return html`<li>
                    <button
                      type="button"
                      class="hax-ui-switch"
                      role="switch"
                      aria-checked="${picked ? "true" : "false"}"
                      aria-label="${label}"
                      @click="${() => {
                        this._picks = { ...this._picks, [id]: !picked };
                      }}"
                    ></button>
                    <span class="grow"
                      >${this._title(id)}<span class="sub"
                        >${this.t.recommendedBecause.replace("{list}", () =>
                          this._list(recs[id]),
                        )}</span
                      ></span
                    >
                    <span class="hax-ui-pill" data-tone="info"
                      >${this.t.recommended}</span
                    >
                  </li>`;
                })}
              </ul>`
          : nothing
      }
    `;
  }

  _renderReview() {
    if (!this._review) {
      return nothing;
    }
    const finished =
      this._progress.length &&
      !this._saving &&
      this._progress.some((s) => s.state === "failed");
    return html`
      <dialog
        id="review"
        aria-labelledby="review-title"
        @close="${dialogClosedSound}"
        @cancel="${(e) => {
          e.preventDefault();
          this._closeReview(false);
        }}"
      >
        <div class="hax-ui-dialog-titlebar">
          <h3 class="hax-ui-dialog-title" id="review-title">
            ${this.t.reviewTitle}
          </h3>
          <button
            type="button"
            class="hax-ui-dialog-close"
            aria-label="${this.t.close}"
            ?disabled="${this._saving}"
            @click="${() => this._closeReview(false)}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.close}"
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </div>
        <div class="dlg-body">${this._renderReviewBody()}</div>
        <div class="dlg-acts">
          ${
            finished
              ? html`<button
                  type="button"
                  class="hax-ui-btn primary"
                  @click="${() => this._closeReview(false)}"
                >
                  ${this.t.close}
                </button>`
              : html`<button
                    type="button"
                    class="hax-ui-btn ghost"
                    ?disabled="${this._saving}"
                    @click="${() => this._closeReview(false)}"
                  >
                    ${this.t.cancel}
                  </button>
                  <button
                    type="button"
                    class="hax-ui-btn primary"
                    ?disabled="${this._saving}"
                    @click="${this._confirm}"
                  >
                    <simple-icon-lite
                      icon="${HaxUiAdminIcons.check}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    ${this._saving ? this.t.saving : this.t.confirmSave}
                  </button>`
          }
        </div>
      </dialog>
    `;
  }

  _renderPlugins() {
    if (this.loading && !this.items.length) {
      return html`<p class="hax-ui-empty" role="status">
        ${this.t.loadingPlugins}
      </p>`;
    }
    if (this.loadError) {
      return html`<div class="hax-ui-callout" data-tone="warning">
        <p>${this.loadError}</p>
        <button
          type="button"
          class="hax-ui-btn"
          @click="${() => this.load(true)}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.refresh}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.tryAgain}
        </button>
      </div>`;
    }
    if (!this.items.filter((p) => this._listed(p)).length) {
      return html`<p class="hax-ui-empty">${this.t.noPlugins}</p>`;
    }
    const visible = this._visible();
    return html`
      ${
        this._notice
          ? html`<p
              class="hax-ui-message notice"
              id="notice"
              tabindex="-1"
              data-tone="${this._notice.tone === "danger" ? "danger" : "info"}"
            >
              ${this._notice.text}
            </p>`
          : nothing
      }
      ${this._renderTools()}
      ${
        visible.length
          ? this._groups(visible).map((g) =>
              g.title
                ? html`<h3 class="group-title" id="group-${g.key}">
                      ${g.title}
                    </h3>
                    <ul class="list" aria-labelledby="group-${g.key}">
                      ${g.items.map((p) => this._renderPlugin(p))}
                    </ul>`
                : html`<ul class="list" aria-label="${this.t.plugins}">
                    ${g.items.map((p) => this._renderPlugin(p))}
                  </ul>`,
            )
          : html`<p class="hax-ui-empty">${this.t.noMatches}</p>`
      }
      ${this._renderBar()} ${this._renderReview()}
      <p class="sr-only" role="status" aria-live="polite">${this._announce}</p>
    `;
  }

  /* ----------------------------------------------------------------
   * Rendering: suppliers (coming soon, not hooked up)
   * ---------------------------------------------------------------- */

  _soonBanner(text, link = null) {
    return html`<div class="hax-ui-callout soon" data-tone="info">
      <span class="hax-ui-pill" data-tone="soon">${this.t.comingSoon}</span>
      <p>
        ${text}
        ${
          link
            ? html`<a
                href="${link.href}"
                target="_blank"
                rel="noopener noreferrer"
                >${link.label}</a
              >`
            : nothing
        }
      </p>
    </div>`;
  }

  _kindLabel(kind) {
    return (
      {
        plugin: this.t.kindPlugin,
        kit: this.t.kindKit,
        theme: this.t.kindTheme,
        blocks: this.t.kindBlocks,
      }[kind] || kind
    );
  }

  _trust(trust) {
    if (trust === "official") {
      return html`<span class="hax-ui-pill" data-tone="success"
        ><simple-icon-lite
          icon="${HaxUiAdminIcons.lock}"
          aria-hidden="true"
        ></simple-icon-lite
        >${this.t.trustOfficial}</span
      >`;
    }
    if (trust === "deployment") {
      return html`<span class="hax-ui-pill" data-tone="info"
        ><simple-icon-lite
          icon="${HaxUiAdminIcons.check}"
          aria-hidden="true"
        ></simple-icon-lite
        >${this.t.trustDeployment}</span
      >`;
    }
    return html`<span class="hax-ui-pill" data-tone="warning"
      ><simple-icon-lite
        icon="${HaxUiAdminIcons.warning}"
        aria-hidden="true"
      ></simple-icon-lite
      >${this.t.trustPending}</span
    >`;
  }

  _renderSuppliers() {
    // illustrative only: what a supplier card and catalog will carry
    const suppliers = [
      {
        name: "HAX Store",
        url: "https://store.hax.cloud",
        trust: "official",
        offers: ["plugin", "kit", "theme", "blocks"],
        counts: "42 plugins · 12 Kits · 30 themes",
        checked: "today",
      },
      {
        name: "Penn State Kits",
        url: "https://kits.psu.edu",
        trust: "deployment",
        offers: ["kit", "theme"],
        counts: "8 Kits · 3 themes",
        checked: "yesterday",
      },
      {
        name: "Course plugins (community)",
        url: "https://plugins.example.edu",
        trust: "pending",
        offers: ["plugin"],
        counts: "5 plugins",
        checked: "never",
      },
    ];
    const catalog = [
      {
        title: "Quick poll",
        kind: "plugin",
        supplier: "HAX Store",
        desc: "A server-counted poll block with results for editors.",
        targets: ["server", "desktop"],
      },
      {
        title: "Course starter",
        kind: "kit",
        supplier: "Penn State Kits",
        desc: "Syllabus, schedule and weekly lessons, filled in from a few questions.",
        targets: ["server", "desktop", "browser"],
      },
      {
        title: "Page feedback",
        kind: "plugin",
        supplier: "HAX Store",
        desc: "Was this page helpful? with an inbox for editors.",
        targets: ["server"],
        installed: true,
      },
      {
        title: "Polaris Flex",
        kind: "theme",
        supplier: "HAX Store",
        desc: "A flexible sidebar theme with regions.",
        targets: ["server", "desktop", "browser"],
      },
    ];
    const targetLabel = (t) =>
      ({
        server: this.t.targetServer,
        desktop: this.t.targetDesktop,
        browser: this.t.targetBrowser,
      })[t] || t;
    return html`
      ${this._soonBanner(this.t.suppliersSoon, {
        href: "https://github.com/haxtheweb/kit-schema",
        label: this.t.howSuppliersWork,
      })}
      <section aria-labelledby="sup-title">
        <h3 class="group-title" id="sup-title">${this.t.trustedSuppliers}</h3>
        <p class="group-help">${this.t.trustedSuppliersHelp}</p>
        <ul class="cards">
          ${suppliers.map(
            (s) =>
              html`<li class="card">
                <div class="card-top">
                  <h4>${s.name}</h4>
                  ${this._trust(s.trust)}
                </div>
                <p class="mono">${s.url}</p>
                <span class="label">${this.t.offers}</span>
                <span class="chips"
                  >${s.offers.map(
                    (o) =>
                      html`<span class="hax-ui-pill" data-tone="muted"
                        >${this._kindLabel(o)}</span
                      >`,
                  )}</span
                >
                <p>${s.counts}</p>
                <p>${this.t.lastChecked.replace("{when}", () => s.checked)}</p>
                <div class="card-acts">
                  <button type="button" class="hax-ui-btn" disabled>
                    <simple-icon-lite
                      icon="${HaxUiAdminIcons.search}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    ${this.t.browse}
                  </button>
                  <button type="button" class="hax-ui-btn ghost" disabled>
                    <simple-icon-lite
                      icon="${HaxUiAdminIcons.delete}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    ${this.t.remove}
                  </button>
                </div>
              </li>`,
          )}
        </ul>
      </section>
      <section aria-labelledby="add-title">
        <h3 class="group-title" id="add-title">${this.t.addSupplier}</h3>
        <div class="add-row">
          <span class="address-label" aria-hidden="true"
            >${this.t.supplierAddress}</span
          >
          <simple-fields-field
            class="hax-ui-simple-field address"
            type="url"
            label="${this.t.supplierAddress}"
            placeholder="https://"
            disabled
          ></simple-fields-field>
          <button type="button" class="hax-ui-btn primary" disabled>
            <simple-icon-lite
              icon="${HaxUiAdminIcons.check}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${this.t.checkSupplier}
          </button>
          <p class="address-help">${this.t.supplierAddressHelp}</p>
        </div>
      </section>
      <section aria-labelledby="cat-title">
        <h3 class="group-title" id="cat-title">${this.t.catalog}</h3>
        <p class="group-help">${this.t.catalogHelp}</p>
        <ul class="cards">
          ${catalog.map(
            (c) =>
              html`<li class="card">
                <div class="card-top">
                  <h4>${c.title}</h4>
                  <span class="hax-ui-pill" data-tone="accent"
                    >${this._kindLabel(c.kind)}</span
                  >
                </div>
                <p>${this.t.by.replace("{supplier}", () => c.supplier)}</p>
                <p>${c.desc}</p>
                <span class="label">${this.t.runsOn}</span>
                <span class="chips"
                  >${c.targets.map(
                    (t) =>
                      html`<span class="hax-ui-pill" data-tone="muted"
                        >${targetLabel(t)}</span
                      >`,
                  )}</span
                >
                <div class="card-acts">
                  ${
                    c.installed
                      ? html`<span class="hax-ui-pill" data-tone="success"
                          ><simple-icon-lite
                            icon="${HaxUiAdminIcons.check}"
                            aria-hidden="true"
                          ></simple-icon-lite
                          >${this.t.installed}</span
                        >`
                      : html`<button type="button" class="hax-ui-btn" disabled>
                          <simple-icon-lite
                            icon="${HaxUiAdminIcons.download}"
                            aria-hidden="true"
                          ></simple-icon-lite>
                          ${this.t.install}
                          <span class="sr-only">: ${c.title}</span>
                        </button>`
                  }
                </div>
              </li>`,
          )}
        </ul>
      </section>
    `;
  }

  render() {
    if (this.view === "suppliers") {
      return this._renderSuppliers();
    }
    const open = this._configuring
      ? (this.items || []).find((p) => p.id === this._configuring)
      : null;
    if (open && this._configurable(open)) {
      return html`<haxcms-system-plugin-page
        .plugin="${open}"
        .scope="${this.scope}"
        .api="${this.api}"
        .query="${this.__pageQuery}"
        @plugin-page-close="${() => this.configure("")}"
        @plugin-page-query="${(e) => this._pageQueryChanged(e)}"
        @plugin-settings-saved="${() => this.load(true)}"
      ></haxcms-system-plugin-page>`;
    }
    return this._renderPlugins();
  }
}

globalThis.customElements.define(HAXCMSSystemExtend.tag, HAXCMSSystemExtend);
