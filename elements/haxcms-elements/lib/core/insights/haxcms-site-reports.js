/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { HaxcmsAdminSectionMixin } from "../admin/HaxcmsAdminSectionMixin.js";
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { store } from "../haxcms-site-store.js";
import { toJS, when } from "mobx";
import { InsightsStyles } from "./insights-styles.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import { INSIGHTS_SECTIONS } from "./insights-analyzer.js";
import { loadInsights } from "./insights-loader.js";
import { sitePluginsApi } from "../utils/haxcms-site-plugins-api.js";
import { cachedInsightsRecord } from "./insights-records.js";
import { buildSectionCsv } from "./insights-csv.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";

/**
 * Screens, one element each, loaded when first shown. Each takes
 * `results` (the whole results object), `section` data via `results[id]`,
 * `density`, and fires `insights-open-page` with `{ slug }` to visit a page.
 */
const SECTION_SCREENS = {
  overview: () => import("./sections/insights-overview.js"),
  accessibility: () => import("./sections/insights-accessibility.js"),
  content: () => import("./sections/insights-content.js"),
  links: () => import("./sections/insights-links.js"),
  media: () => import("./sections/insights-media.js"),
  instructional: () => import("./sections/insights-instructional.js"),
  freshness: () => import("./sections/insights-freshness.js"),
  metadata: () => import("./sections/insights-metadata.js"),
  components: () => import("./sections/insights-components.js"),
  cadence: () => import("./sections/insights-cadence.js"),
};

/**
 * Every screen drawn from the analyzer results: the analyzer's sections
 * plus screens that read those results without a section of their own
 * (Cadence reads content.pages and the outline). See haxtheweb/issues#3045.
 */
const RESULT_SCREENS = INSIGHTS_SECTIONS.concat(["cadence"]);

/** screens with no CSV export */
const NO_CSV = ["cadence"];

/**
 * Screens that draw from their own scan rather than the analyzer results
 * (each its own element, loaded when first shown). They take the same
 * scope; Rescan rescans them too.
 */
const OWN_SCREENS = {
  learning: () => import("./learning-activity-report.js"),
};

// a setting shared with the outline designer (one list density per browser)
const DENSITY_KEY = "admin.listDensity";
const DENSITIES = ["compact", "default", "roomy"];

// settings about when something happens, not what a scan finds
const MANIFEST_WAIT_MS = 8000;
const TIMING_SETTINGS = ["reminderDays", "rescanDays", "linkRecheckDays"];

/**
 * The last scan, kept for the page's life so moving between the nine
 * screens (each its own route, so a fresh element) does not rescan. Keyed
 * by scope; Rescan replaces it. Results are never saved anywhere else.
 */
const scanCache = { key: "", results: null, at: 0, promise: null };

/**
 * What a scan's results depend on in the outline: pages, where they sit,
 * their addresses and whether they are published. A kept scan of an
 * outline that has since changed is stale (missing pages, moved links) and
 * is scanned again rather than shown (haxtheweb/issues#3542 G3).
 * @param {Object} manifest
 * @returns {string}
 */
export function outlineSignature(manifest) {
  const items = manifest && Array.isArray(manifest.items) ? manifest.items : [];
  return items
    .map((item) =>
      [
        item.id,
        item.parent || "",
        item.order,
        item.slug,
        item.metadata && item.metadata.published === false ? 0 : 1,
      ].join(":"),
    )
    .join("|");
}

/**
 * `haxcms-site-reports`
 * The Reports section of the one admin dialog (haxcms-site-admin): runs the
 * Insights analyzer in the browser over the site's pages and shows one of
 * its nine screens. The dialog's rail lists the screens (each a route); this
 * element draws the controls bar (scope, Rescan, Export CSV, density), the
 * screen, and a status line. Feeds the rail its counts through
 * `haxcms-admin-section-state` `railBadges`.
 * See haxtheweb/issues#3180.
 *
 * @element haxcms-site-reports
 */
class HAXCMSSiteReports extends HaxcmsAdminSectionMixin(I18NMixin(LitElement)) {
  static get tag() {
    return "haxcms-site-reports";
  }

  static get properties() {
    return {
      /** which screen: one of INSIGHTS_SECTIONS */
      section: { type: String, reflect: true },
      /** a page id to limit the scan to that page and below; "" = site */
      selectedReportId: { type: String, attribute: "selected-report-id" },
      density: { type: String, reflect: true },
      inShell: { type: Boolean, attribute: "in-shell" },
      _scope: { state: true },
      _results: { state: true },
      _status: { state: true },
      _progress: { state: true },
      _error: { state: true },
      _screenReady: { state: true },
      _quiet: { state: true },
    };
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      scope: "Scope",
      wholeSite: "Whole site",
      thisPageAndBelow: "This page and below",
      rescan: "Rescan",
      exportCsv: "Export CSV",
      density: "Row density",
      densityCompact: "Compact",
      densityDefault: "Default",
      densityRoomy: "Roomy",
      scanning: "Scanning {done} of {total}…",
      loadingRules: "Loading rules…",
      scanned:
        "Scanned {pages} pages in your browser {when} · results are not saved",
      scannedOne:
        "Scanned 1 page in your browser {when} · results are not saved",
      scannedKept:
        "Scanned {pages} pages in your browser {when}. This report is not kept; your site card keeps its page check.",
      scannedOneKept:
        "Scanned 1 page in your browser {when}. This report is not kept; your site card keeps its page check.",
      scannedSaved:
        "Scanned {pages} pages in your browser {when}. The totals are saved to this site's past scans.",
      scannedOneSaved:
        "Scanned 1 page in your browser {when}. The totals are saved to this site's past scans.",
      pageCheckTotals:
        "Page check of these pages, which your site card counts: {fix} to fix, {check} to review",
      justNow: "just now",
      minutesAgo: "{n} min ago",
      scanFailed: "The scan did not finish.",
      tryAgain: "Try again",
      noScreen: "This screen is not available yet.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/app-hax-top-bar.en.json", import.meta.url)
          .href + "/../",
    });
    this.section = "overview";
    this.selectedReportId = "";
    this.inShell = false;
    this.density = "default";
    const saved = readPreference(DENSITY_KEY, "default");
    if (DENSITIES.indexOf(saved) !== -1) {
      this.density = saved;
    }
    this._scope = "site";
    this._results = null;
    this._status = "idle";
    this._progress = null;
    this._error = "";
    this._screenReady = false;
    this._quiet = false;
    this.__abort = null;
  }

  connectedCallback() {
    super.connectedCallback();
    this._scope = this.selectedReportId ? "branch" : "site";
    this._scan(false);
  }

  disconnectedCallback() {
    // keep a scan in flight running: the next screen picks it up
    super.disconnectedCallback();
  }

  willUpdate(changed) {
    if (changed.has("section")) {
      this._loadScreen();
    }
  }

  async _loadScreen() {
    this._screenReady = false;
    if (this._isOwnScreen()) {
      try {
        await OWN_SCREENS[this.section]();
        this._screenReady = true;
      } catch {
        this._error = this.t.noScreen;
      }
      return;
    }
    const id =
      RESULT_SCREENS.indexOf(this.section) !== -1 ? this.section : "overview";
    const load = SECTION_SCREENS[id];
    try {
      await load();
      this._screenReady = true;
    } catch {
      this._screenReady = false;
      this._error = this.t.noScreen;
    }
  }

  _cacheKey() {
    const where =
      this._scope === "branch" ? `branch:${this.selectedReportId}` : "site";
    return `${where}|${outlineSignature(toJS(store.manifest))}`;
  }

  _isOwnScreen() {
    return Object.prototype.hasOwnProperty.call(OWN_SCREENS, this.section);
  }

  /** the page id an own screen reports on ("" for the whole site) */
  _ownScreenRoot() {
    return this._scope === "branch" ? this.selectedReportId || "" : "";
  }

  _renderOwnScreen() {
    if (!this._screenReady) {
      return nothing;
    }
    if (this.section === "learning") {
      return html`<haxcms-learning-activity-report
        root-id="${this._ownScreenRoot()}"
      ></haxcms-learning-activity-report>`;
    }
    return nothing;
  }

  /**
   * A changed threshold changes what the screens say, so scan again. What is
   * shown stays up meanwhile, so nobody loses their place (or focus).
   */
  _settingsSaved(e) {
    const changed = Object.keys((e.detail && e.detail.changes) || {});
    if (changed.some((key) => TIMING_SETTINGS.indexOf(key) === -1)) {
      this._scanQuietly();
    }
  }

  _scanQuietly() {
    this._quiet = true;
    return this._scan(true).finally(() => {
      this._quiet = false;
    });
  }

  /**
   * The server changed site.json: read it again before anything else here
   * works from, or saves, the old copy. Then scan what it says now.
   */
  async _mediaIndexRebuilt() {
    const before = store.manifest;
    const read = when(() => store.manifest !== before, {
      timeout: MANIFEST_WAIT_MS,
    }).catch(() => {});
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-trigger-update", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
    await read;
    this._scanQuietly();
  }

  async _scan(force) {
    if (force && this._isOwnScreen() && this.shadowRoot) {
      const own = this.shadowRoot.querySelector(
        "haxcms-learning-activity-report",
      );
      if (own && own.hasUpdated) {
        own.refresh(true);
      }
    }
    const key = this._cacheKey();
    if (!force && scanCache.key === key && scanCache.results) {
      this._results = scanCache.results;
      this._status = "ready";
      this._emitState();
      return;
    }
    if (!force && scanCache.key === key && scanCache.promise) {
      this._status = "loading";
      try {
        this._results = await scanCache.promise;
        this._status = "ready";
      } catch (e) {
        this._fail(e);
      }
      this._emitState();
      return;
    }
    this._status = "loading";
    this._error = "";
    this._progress = { phase: "spec", done: 0, total: 1 };
    if (this.__abort) {
      this.__abort.abort();
    }
    this.__abort = new AbortController();
    const manifest = toJS(store.manifest);
    const promise = loadInsights({
      scope: this._scope,
      rootId: this._scope === "branch" ? this.selectedReportId : null,
      manifest: manifest,
      signal: this.__abort.signal,
      onProgress: (p) => {
        if (this.isConnected) {
          this._progress = p;
        }
      },
    });
    scanCache.key = key;
    scanCache.results = null;
    scanCache.promise = promise;
    try {
      const results = await promise;
      scanCache.results = results;
      scanCache.at = Date.now();
      scanCache.promise = null;
      this._results = results;
      this._status = "ready";
    } catch (e) {
      scanCache.promise = null;
      scanCache.key = "";
      if (e && e.name === "AbortError") {
        return;
      }
      this._fail(e);
    }
    this._emitState();
  }

  _fail(e) {
    this._status = "error";
    this._error = e && e.message ? e.message : this.t.scanFailed;
  }

  /** counts for the dialog's rail, from results.nav */
  _emitState() {
    const nav = this._results && this._results.nav ? this._results.nav : {};
    const railBadges = {};
    INSIGHTS_SECTIONS.forEach((id) => {
      const route = id === "overview" ? "reports" : `reports-${id}`;
      const entry = nav[id] || {};
      railBadges[route] = {
        badge:
          entry.badge === undefined || entry.badge === null
            ? null
            : entry.badge,
        tone: entry.tone || "",
      };
    });
    this._dispatchSectionState({ railBadges: railBadges });
  }

  _setScope(e) {
    const value =
      e && e.detail && typeof e.detail.value === "string"
        ? e.detail.value
        : e && e.target && typeof e.target.value === "string"
          ? e.target.value
          : "site";
    if (value === this._scope) {
      return;
    }
    if (value === "branch" && !this.selectedReportId) {
      const active = toJS(store.activeItem);
      this.selectedReportId = active && active.id ? `${active.id}` : "";
    }
    this._scope =
      value === "branch" && this.selectedReportId ? "branch" : "site";
    this._scan(false);
  }

  _setDensity(d) {
    this.density = d;
    // storage blocked: density lasts until the dialog closes
    writePreference(DENSITY_KEY, d);
  }

  _exportCsv() {
    if (!this._results) {
      return;
    }
    const csv = buildSectionCsv(this.section, this._results);
    if (!csv) {
      return;
    }
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const link = globalThis.document.createElement("a");
    link.href = globalThis.URL.createObjectURL(blob);
    link.download = `insights-${this.section}.csv`;
    globalThis.document.body.appendChild(link);
    link.click();
    globalThis.document.body.removeChild(link);
    globalThis.URL.revokeObjectURL(link.href);
  }

  /** a screen asked to visit a page: close the dialog and go there */
  /** Site Settings › Plugins, opened on the plugin a screen names */
  _openPlugin(e) {
    sitePluginsApi().showNext(e.detail);
    this.dispatchEvent(
      new CustomEvent("haxcms-site-admin-navigate", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: { route: "plugins" },
      }),
    );
  }

  _openPage(e) {
    const slug = e && e.detail ? e.detail.slug : "";
    if (!slug) {
      return;
    }
    e.detail.handled = true;
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        cancelable: true,
        detail: {},
      }),
    );
    setTimeout(() => {
      globalThis.history.pushState({}, null, slug);
      globalThis.dispatchEvent(new PopStateEvent("popstate"));
    }, 0);
  }

  _statusText() {
    if (this._status === "loading") {
      const p = this._progress || {};
      if (p.phase === "spec" || !p.total) {
        return this.t.loadingRules;
      }
      return this.t.scanning
        .replace("{done}", () => p.done || 0)
        .replace("{total}", () => p.total);
    }
    if (this._status === "error") {
      return this._error || this.t.scanFailed;
    }
    if (this._results) {
      const mins = Math.floor(
        (Date.now() - (scanCache.at || Date.now())) / 60000,
      );
      const when =
        mins < 1
          ? this.t.justNow
          : this.t.minutesAgo.replace("{n}", () => mins);
      const pages =
        this._results.totals && this._results.totals.pages
          ? this._results.totals.pages
          : 0;
      // the scan sends each page's page check to the site card, so "not
      // saved" was not true of everything (haxtheweb/issues#3542 G1)
      const saved =
        cachedInsightsRecord() &&
        this._results.scope &&
        this._results.scope.mode === "site";
      const one = saved ? this.t.scannedOneSaved : this.t.scannedOneKept;
      const many = saved ? this.t.scannedSaved : this.t.scannedKept;
      const line = (pages === 1 ? one : many)
        .replace("{pages}", () => pages)
        .replace("{when}", () => when);
      const check = this._results.pageCheck;
      // the card counts every page check finding; the sections count
      // issues their own way, so the card's numbers are named here
      return check && check.scope === "site"
        ? `${line} ${this.t.pageCheckTotals
            .replace("{fix}", () => check.fix)
            .replace("{check}", () => check.check)}.`
        : line;
    }
    return "";
  }

  static get styles() {
    return [
      ...InsightsStyles,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: flex;
          flex-direction: column;
          height: 100%;
          min-height: 0;
          /* narrow (a phone) is measured on the section, not the screen */
          container: insights-reports / inline-size;
        }
        .ctl {
          flex: none;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          padding: var(--hax-ui-gap-md) var(--ddd-spacing-5, 20px);
          border-bottom: 1px solid var(--hax-ui-line);
          position: sticky;
          top: 0;
          z-index: 2;
          background-color: var(--hax-ui-surface);
        }
        .btn {
          all: unset;
          box-sizing: border-box;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap);
          height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          font-size: var(--hax-ui-admin-font-size-xs);
          white-space: nowrap;
        }
        .btn:hover {
          background-color: var(--hax-ui-hover);
        }
        .btn[disabled] {
          cursor: default;
          color: var(--hax-ui-text-muted);
        }
        .grow {
          flex: 1;
        }
        .screen {
          flex: 1;
          min-height: 0;
          overflow: auto;
          /* the containing block for every report's absolutely positioned
             helpers (.sr-only captions, live regions): they stay inside this
             scroller instead of hanging below the admin box at their place
             in a long list and scrolling the whole dialog */
          position: relative;
          padding: var(--ddd-spacing-4, 16px) var(--ddd-spacing-5, 20px);
        }
        .ftr {
          flex: none;
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-lg);
          min-height: 40px;
          padding: 0 var(--ddd-spacing-5, 20px);
          border-top: 1px solid var(--hax-ui-line);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .ftr.error {
          color: var(--hax-ui-danger);
        }
        .loading {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-md);
          max-width: 420px;
          margin: var(--ddd-spacing-8, 32px) auto;
          text-align: center;
          color: var(--hax-ui-text-muted);
        }
        progress {
          width: 100%;
          accent-color: var(--hax-ui-accent);
        }
        /* narrow: one row of controls; Rescan and Export keep their icon
           and name (as a tooltip and for screen readers), density stays at
           what it was set to on a wider screen */
        @container insights-reports (max-width: 560px) {
          .ctl {
            flex-wrap: nowrap;
            gap: var(--hax-ui-gap);
            padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          }
          .scope {
            flex: 1 1 auto;
            min-width: 0;
          }
          .btn {
            padding: 0;
            width: var(--hax-ui-row-height);
            justify-content: center;
            flex: none;
          }
          .btn .lbl {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip: rect(0 0 0 0);
            white-space: nowrap;
          }
          .grow,
          .density {
            display: none;
          }
          .screen {
            padding: var(--hax-ui-gap-lg);
          }
          .ftr {
            padding: var(--hax-ui-gap) var(--hax-ui-gap-lg);
            line-height: 1.35;
          }
        }
      `,
    ];
  }

  render() {
    const busy = this._status === "loading";
    return html`
      <div class="ctl" role="toolbar" aria-label="${this.t.scope}">
        <simple-fields-field
          id="scope"
          class="hax-ui-simple-field compact scope"
          type="select"
          label="${this.t.scope}"
          .value="${this._scope}"
          .itemsList="${[
            { value: "site", text: this.t.wholeSite },
            { value: "branch", text: this.t.thisPageAndBelow },
          ]}"
          @value-changed="${this._setScope}"
        ></simple-fields-field>
        <button
          type="button"
          class="btn rescan"
          title="${this.t.rescan}"
          ?disabled="${busy}"
          @click="${() => this._scan(true)}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.refresh}"
            aria-hidden="true"
          ></simple-icon-lite>
          <span class="lbl">${this.t.rescan}</span>
        </button>
        <button
          type="button"
          class="btn export"
          title="${this.t.exportCsv}"
          ?disabled="${
            !this._results ||
            this._isOwnScreen() ||
            NO_CSV.indexOf(this.section) !== -1
          }"
          @click="${this._exportCsv}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.download}"
            aria-hidden="true"
          ></simple-icon-lite>
          <span class="lbl">${this.t.exportCsv}</span>
        </button>
        <span class="grow"></span>
        <div
          class="hax-ui-seg density"
          role="group"
          aria-label="${this.t.density}"
        >
          ${DENSITIES.map(
            (d) =>
              html`<button
                type="button"
                data-density="${d}"
                aria-pressed="${this.density === d ? "true" : "false"}"
                @click="${() => this._setDensity(d)}"
              >
                ${
                  d === "compact"
                    ? this.t.densityCompact
                    : d === "roomy"
                      ? this.t.densityRoomy
                      : this.t.densityDefault
                }
              </button>`,
          )}
        </div>
      </div>
      <div
        class="screen"
        @insights-open-page="${this._openPage}"
        @insights-open-plugin="${this._openPlugin}"
        @insights-settings-saved="${this._settingsSaved}"
        @insights-media-index-rebuilt="${this._mediaIndexRebuilt}"
      >
        ${this._renderScreen()}
      </div>
      <div
        class="ftr ${this._status === "error" ? "error" : ""}"
        role="${this._status === "error" ? "alert" : "status"}"
        aria-live="polite"
      >
        <span>${this._statusText()}</span>
        ${
          this._status === "error"
            ? html`<button
                type="button"
                class="btn"
                @click="${() => this._scan(true)}"
              >
                ${this.t.tryAgain}
              </button>`
            : nothing
        }
      </div>
    `;
  }

  _renderScreen() {
    if (this._isOwnScreen()) {
      return this._renderOwnScreen();
    }
    if (
      (this._status === "loading" && !(this._quiet && this._results)) ||
      (!this._results && this._status !== "error")
    ) {
      const p = this._progress || {};
      return html`<div class="loading">
        <span>${this._statusText()}</span>
        <progress
          max="${p.total || 1}"
          value="${p.total ? p.done || 0 : 0}"
        ></progress>
      </div>`;
    }
    if (!this._results || !this._screenReady) {
      return nothing;
    }
    const id =
      RESULT_SCREENS.indexOf(this.section) !== -1 ? this.section : "overview";
    switch (id) {
      case "accessibility":
        return html`<insights-accessibility
          .results="${this._results}"
          density="${this.density}"
        ></insights-accessibility>`;
      case "content":
        return html`<insights-content
          .results="${this._results}"
          density="${this.density}"
        ></insights-content>`;
      case "links":
        return html`<insights-links
          .results="${this._results}"
          density="${this.density}"
        ></insights-links>`;
      case "media":
        return html`<insights-media
          .results="${this._results}"
          density="${this.density}"
        ></insights-media>`;
      case "instructional":
        return html`<insights-instructional
          .results="${this._results}"
          density="${this.density}"
        ></insights-instructional>`;
      case "freshness":
        return html`<insights-freshness
          .results="${this._results}"
          density="${this.density}"
        ></insights-freshness>`;
      case "metadata":
        return html`<insights-metadata
          .results="${this._results}"
          density="${this.density}"
        ></insights-metadata>`;
      case "components":
        return html`<insights-components
          .results="${this._results}"
          density="${this.density}"
        ></insights-components>`;
      case "cadence":
        return html`<insights-cadence
          .results="${this._results}"
          density="${this.density}"
        ></insights-cadence>`;
      default:
        return html`<insights-overview
          .results="${this._results}"
          density="${this.density}"
        ></insights-overview>`;
    }
  }
}

globalThis.customElements.define(HAXCMSSiteReports.tag, HAXCMSSiteReports);
export { HAXCMSSiteReports, scanCache as _insightsScanCache };
