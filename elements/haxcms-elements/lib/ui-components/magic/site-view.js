/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { html, css, render, isServer } from "lit";
import {
  renderPreview,
  safeRecordAttributeName,
} from "../../core/utils/haxcms-views-render-utility.js";
import {
  extractViewsRecords,
  resolveSiteApiBasePath,
} from "../../core/utils/haxcms-views-spec-utility.js";
import {
  getSiteApiJwt,
  siteApiFetch,
} from "../../core/utils/site-api-auth-fetch.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/collection-list/collection-list.js";
import "@haxtheweb/collection-list/lib/collection-item.js";
import "@haxtheweb/play-list/play-list.js";
import "@haxtheweb/video-player/video-player.js";
import "@haxtheweb/accent-card/accent-card.js";
import "@haxtheweb/a11y-collapse/lib/a11y-collapse-group.js";
import "@haxtheweb/a11y-collapse/a11y-collapse.js";
import "@haxtheweb/a11y-tabs/a11y-tabs.js";
import "@haxtheweb/a11y-tabs/lib/a11y-tab.js";
import "@haxtheweb/lrndesign-timeline/lrndesign-timeline.js";
import "@haxtheweb/lrndesign-chart/lib/lrndesign-bar.js";
import "@haxtheweb/map-menu/map-menu.js";
import "@haxtheweb/editable-table/lib/editable-table-display.js";
import "@haxtheweb/image-gallery/image-gallery.js";
import "@haxtheweb/media-playlist/media-playlist.js";

export const mediaKeys = [
  "audio",
  "selfChecks",
  "objectives",
  "authorNotes",
  "images",
  "h5p",
  "headings",
  "dataTables",
  "specialTags",
  "links",
  "placeholders",
  "siteremotecontent",
  "video",
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** the views plugin's routes (haxtheweb/issues#2958), under the site's API */
const VIEWS_ROUTE = "/v1/plugins/views/";

// Security (plugin display): results name an element only by a custom element's
// tag, never one the browser gives a meaning of its own (script, iframe)
const CUSTOM_TAG = /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/;
/** how long a plugin's own display may take to load before the view is a list */
const DISPLAY_WAIT = 10000;

/**
 * Load the element a plugin draws a view with (haxtheweb/issues#3595), which
 * the autoloader can't see inside a shadow root. Only a tag the site's own
 * element registry knows is loaded. True once it is defined.
 */
const loadDisplay = async (tag) => {
  if (globalThis.customElements.get(tag)) {
    return true;
  }
  const loader = globalThis.WCAutoload?.requestAvailability?.();
  if (!loader?.registry?.list?.[tag]) {
    return false;
  }
  let timer;
  const late = new Promise((resolve) => {
    timer = setTimeout(() => resolve(false), DISPLAY_WAIT);
  });
  const loaded = await Promise.race([
    late,
    // another block may be loading it already; a failed import answers false
    loader.registry
      .loadDefinition(tag)
      .then((module) =>
        module === false
          ? false
          : globalThis.customElements.whenDefined(tag).then(() => true),
      ),
  ]);
  clearTimeout(timer);
  return loaded;
};

/** What the views plugin answers for a view, or null for anything else. */
const asResults = (data) =>
  data && data.view && Array.isArray(data.records) && Array.isArray(data.fields)
    ? data
    : null;

/** the page someone is on, by id, for a view about "this page" */
const pageHere = () =>
  globalThis.HAXCMS?.requestAvailability?.()?.store?.activeId || "";

const lower = (value) => String(value).toLowerCase();
/** every value a record has in a field, a date as its month */
const valuesOf = (record, field) => {
  const value = record[field.name];
  return (Array.isArray(value) ? value : [value])
    .filter((v) => v !== null && v !== undefined && v !== "")
    .map((v) => (field.type === "date" ? String(v).slice(0, 7) : String(v)));
};

/**
 * How many records have each value of a field, as the views plugin counts
 * them, for a static copy that has no plugin to ask.
 */
const tally = (records, field, rest) => {
  const counts = new Map();
  let none = 0;
  records.forEach((record) => {
    const values = new Set(valuesOf(record, field));
    none += values.size ? 0 : 1;
    values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  });
  const all = [...counts].map(([value, count]) => ({ value, count }));
  all.sort((a, b) => {
    if (field.type === "date") {
      return a.value < b.value ? 1 : -1;
    }
    return b.count - a.count || (lower(a.value) < lower(b.value) ? -1 : 1);
  });
  return rest && none ? [...all, { value: "", count: none }] : all;
};

/**
 * `site-view`
 * Shows a list of records from the site. With `view`, the uuid of a view
 * saved with the views plugin: the plugin answers what it shows, a static
 * copy of the site reads the file beside its pages, and one edit to the view
 * changes every page that shows it. Without it, `src`, `entity` and
 * `renderer` ask the site's API directly, as they always have.
 *
 * A saved view that is gone, or whose plugin is off, shows visitors nothing
 * at all; someone signed in sees a note saying why. A private view answers
 * only people who can edit the site, with a note that visitors don't see it.
 *
 * A view can say which fields visitors filter by, that they can ask for more
 * than it shows at first, and how its records are grouped. A view about "this
 * page" follows the page it is on.
 *
 * A view can be drawn by an element of another plugin, such as a calendar. It
 * gets the results in its `results` property. Where it can't load, the view is
 * a list, so nobody loses what it shows.
 *
 * On a static page a saved view is drawn before any script runs, from the
 * same file, which whatever draws the page puts in HAXCMSSavedViews (by
 * uuid). That drawing stays up in the browser until the view has loaded. A
 * plugin's element needs the browser, so its view is a list in that drawing.
 * @element site-view
 */
export class SiteView extends I18NMixin(DDD) {
  static get tag() {
    return "site-view";
  }

  // a list's headings and text are in this shadow root, and the first paint
  // lays them out
  static get ssrKeepsDDDReset() {
    return true;
  }

  static get styles() {
    return [
      ...super.styles,
      css`
        :host {
          display: block;
        }
        .loading {
          display: flex;
          justify-content: center;
          align-items: center;
          padding: var(--ddd-spacing-8);
        }
        .loading simple-icon-lite {
          --simple-icon-height: var(--ddd-icon-lg);
          --simple-icon-width: var(--ddd-icon-lg);
          color: light-dark(
            var(--ddd-theme-default-skyBlue),
            var(--ddd-theme-default-futureLime)
          );
        }
        .empty {
          padding: var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        .search {
          max-width: 480px;
          margin: 0 0 var(--ddd-spacing-4);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          border: var(--ddd-border-size-xs) solid currentColor;
          border-radius: var(--ddd-radius-sm);
          --simple-fields-color: currentColor;
          --simple-fields-field-color: currentColor;
          --simple-fields-background-color: transparent;
          --simple-fields-border-bottom-size: 0;
          --simple-fields-border-bottom-focus-size: 0;
          --simple-fields-margin: 0;
          --simple-fields-margin-small: 0;
          --simple-fields-input-max-width: 100%;
          --simple-fields-row-focus-outline-width: 0;
        }
        .search::part(label) {
          padding-inline-end: var(--ddd-spacing-3);
        }
        .search:focus-within {
          outline: var(--ddd-border-size-md) solid currentColor;
          outline-offset: 2px;
        }
        .count {
          margin: 0 0 var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
        }
        .filters {
          display: flex;
          flex-wrap: wrap;
          gap: 0 var(--ddd-spacing-4);
        }
        .filters .search {
          flex: 1 1 200px;
          min-width: 0;
        }
        .group {
          margin: 0 0 var(--ddd-spacing-6);
        }
        .group h3 {
          margin: 0 0 var(--ddd-spacing-3);
          font-size: var(--ddd-font-size-s);
        }
        .group h3 span {
          font-weight: var(--ddd-font-weight-regular);
          font-size: var(--ddd-font-size-4xs);
        }
        .more {
          font: inherit;
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: 44px;
          margin: var(--ddd-spacing-4) 0 0;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          color: inherit;
          background: transparent;
          border: var(--ddd-border-size-sm) solid currentColor;
          border-radius: var(--ddd-radius-sm);
          cursor: pointer;
        }
        .more:hover {
          text-decoration: underline;
        }
        .more:focus-visible,
        .count:focus-visible {
          outline: var(--ddd-border-size-md) solid currentColor;
          outline-offset: 2px;
        }
        .downloads {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .downloads li {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-1) var(--ddd-spacing-3);
          padding: var(--ddd-spacing-3) 0;
          border-bottom: var(--ddd-border-size-xs) solid
            light-dark(
              var(--ddd-theme-default-limestoneGray),
              var(--ddd-theme-default-slateGray)
            );
        }
        .downloads a,
        .downloads li > span:first-of-type {
          overflow-wrap: anywhere;
        }
        .downloads .facts {
          font-size: var(--ddd-font-size-4xs);
        }
        .numbers {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-6);
          margin: 0;
        }
        .numbers div {
          display: flex;
          flex-direction: column-reverse;
          justify-content: flex-end;
        }
        .numbers dd {
          margin: 0;
          font-size: var(--ddd-font-size-xl);
          font-weight: var(--ddd-font-weight-bold);
          line-height: 1.1;
        }
        .numbers dt {
          font-size: var(--ddd-font-size-4xs);
          overflow-wrap: anywhere;
        }
        /* only someone signed in sees it: why nothing is here */
        .note {
          padding: var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
          border: var(--ddd-border-size-xs) dashed currentColor;
          border-radius: var(--ddd-radius-sm);
        }
        .note p {
          margin: 0;
        }
        /* above the records of a private view */
        .note.private {
          margin: 0 0 var(--ddd-spacing-4);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
        }
        .error {
          padding: var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
          /* the DDD error pair, so the message reads at AA in both schemes */
          color: light-dark(
            var(--ddd-theme-default-error),
            var(--ddd-theme-default-errorLight)
          );
          border: var(--ddd-border-size-xs) solid
            var(--ddd-theme-default-original87Pink);
          border-radius: var(--ddd-radius-sm);
          background: light-dark(
            var(--ddd-theme-default-errorLight),
            var(--ddd-theme-default-error)
          );
        }
      `,
    ];
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      fetchFailed: "Fetch failed ({status})",
      unableToLoadViewData: "Unable to load view data.",
      noResultsFound: "No results found.",
      refreshView: "Refresh view",
      breakIntoStaticContent: "Break into static content",
      viewsRecordNoTitle: "No results",
      viewsRecordHeading: "Record",
      viewsTitleImage: "{title} image",
      viewsTitlePreview: "{title} preview",
      viewsNoTimelineRecords:
        "No date-oriented records available for timeline rendering.",
      viewsTimelineTitle: "{title} timeline",
      viewsNoChartField: "No numeric field detected for chart rendering.",
      viewsChartingValue: "Charting {value}",
      viewsChartingValueByLabel: "Charting {value} by {label}",
      viewsChartTitle: "{title} chart",
      viewsNoTreeRecords:
        "No hierarchical records available for tree rendering.",
      viewsNoGalleryRecords:
        "No image records available for gallery rendering.",
      viewsNoPlaylistRecords:
        "No media records available for playlist rendering.",
      viewsOpenRecord: "Open record",
      search: "Search",
      loading: "Loading",
      all: "All",
      showMore: "Show more",
      notSet: "Not set",
      resultsCount: "{count} results",
      oneResult: "1 result",
      noSavedView: "None, use the settings below",
      savedViewDeleted:
        "The view shown here was deleted. Choose another one. Visitors see nothing here.",
      savedViewPluginOff:
        "What was shown here comes from the {title} plugin, which is off. Turn it on in Site Settings, Plugins. Visitors see nothing here.",
      viewsPlugin: "Views",
      privateView:
        "Only people who can edit this site see this. Visitors see nothing here.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/site-view.en.json", import.meta.url).href +
        "/../",
    });
    this.view = "";
    this.preview = null;
    this._saved = null;
    this._missing = "";
    this._query = "";
    this._picks = {};
    this._displays = {};
    this.src = "";
    this.renderer = "collection";
    this.entity = "";
    this.loading = false;
    this.results = [];
    this.error = "";
    this.editMode = false;
    this.breakSiteView = false;
    this.__fetchDebounce = null;
    this.__request = 0;
    this.__page = "";
    this.__followPage = () => {
      // only a view about "this page" changes with the page
      if (this._saved?.view.here && pageHere() !== this.__page) {
        this._fetchData();
      }
    };
    this.__drawn = null;
    this.__answered = false;
  }

  static get properties() {
    return {
      ...super.properties,
      /** uuid of a saved view; takes the place of src, entity and renderer */
      view: { type: String },
      /** results to draw instead of asking for any: the views builder's preview */
      preview: { type: Object, attribute: false },
      _saved: { state: true },
      _missing: { state: true },
      _query: { state: true },
      /** by field: what the visitor filters by */
      _picks: { state: true },
      /** by tag: "loading", "ready" or "failed" */
      _displays: { state: true },
      src: { type: String },
      renderer: { type: String },
      entity: { type: String },
      loading: { type: Boolean, reflect: true },
      results: { type: Array, attribute: false },
      error: { type: String },
      editMode: { type: Boolean, attribute: false },
      breakSiteView: {
        type: Boolean,
        reflect: true,
        attribute: "break-site-view",
      },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    globalThis.document?.body?.addEventListener(
      "json-outline-schema-active-item-changed",
      this.__followPage,
    );
  }

  createRenderRoot() {
    const drawn = this.shadowRoot ? [...this.shadowRoot.childNodes] : [];
    const root = super.createRenderRoot();
    if (this.view && drawn.length) {
      this.__drawn = drawn;
      root.append(...drawn);
      // drawn nodes go before the first render, so they can't mark its place
      this.renderOptions.renderBefore = null;
      this._fetchData(0);
    }
    return root;
  }

  /** what the page was drawn with stays up until there is an answer */
  shouldUpdate(changedProperties) {
    if (this.__drawn && !this.__answered) {
      return false;
    }
    return super.shouldUpdate(changedProperties);
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    if (this.children.length > 0) {
      while (this.firstChild) {
        this.removeChild(this.firstChild);
      }
    }
    if (!this.__answered) {
      this._fetchData();
    }
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    if (changedProperties.has("view") && changedProperties.get("view")) {
      // another view: nothing of the last one stays while this one loads
      this._saved = null;
      this._query = "";
      this._picks = {};
    }
    if (isServer && this.view && !this._saved) {
      const uuid = this.view.trim().toLowerCase();
      const views = globalThis.HAXCMSSavedViews;
      const kept = views && UUID.test(uuid) ? asResults(views[uuid]) : null;
      // what draws the page may not say which one it is
      this._saved =
        kept && (!kept.pages || pageHere()) ? this._searchKept(kept) : null;
    }
    if (changedProperties.has("preview") || changedProperties.has("_saved")) {
      this._askForDisplay();
    }
    if (this.__drawn) {
      this.__drawn.forEach((node) => node.remove());
      this.__drawn = null;
    }
  }

  disconnectedCallback() {
    clearTimeout(this.__fetchDebounce);
    globalThis.document?.body?.removeEventListener(
      "json-outline-schema-active-item-changed",
      this.__followPage,
    );
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (["view", "src", "renderer", "entity"].includes(propName)) {
        this._fetchData();
      }
      if (propName === "breakSiteView" && this.breakSiteView) {
        this._breakSiteView();
      }
    });
  }

  _fetchData(wait = 100) {
    clearTimeout(this.__fetchDebounce);
    this.__fetchDebounce = setTimeout(() => {
      if (this.preview) {
        return;
      }
      if (this.view) {
        this._fetchSaved();
      } else {
        this._doFetch();
      }
    }, wait);
  }

  /**
   * Load a saved view: the plugin's answer, or in a copy of the site with no
   * server the file written beside its pages. With `more`, what comes after
   * the records already here is added to them.
   */
  async _fetchSaved(more = false) {
    const request = ++this.__request;
    const uuid = this.view.trim().toLowerCase();
    const stale = () => request !== this.__request;
    const before = more && this._saved ? this._saved.records : [];
    let results = null;
    this._missing = "";
    this.__page = pageHere();
    if (UUID.test(uuid)) {
      this.loading = true;
      const q = this._query.trim();
      const api = resolveSiteApiBasePath();
      const wanted = new URLSearchParams({
        ...(q ? { q } : {}),
        ...(Object.keys(this._picks).length
          ? { pick: JSON.stringify(this._picks) }
          : {}),
        ...(before.length ? { offset: before.length } : {}),
        ...(this.__page ? { page: this.__page } : {}),
      }).toString();
      const search = wanted ? `?${wanted}` : "";
      // a static copy has no plugin to ask, only the files
      const staticCopy =
        ["published", "11ty"].includes(globalThis.HAXCMSContext) &&
        globalThis.HAXCMSSiteApi !== true;
      if (!staticCopy) {
        results = asResults(
          await this._json(
            siteApiFetch(`${api}${VIEWS_ROUTE}views/${uuid}/results${search}`, {
              headers: { Accept: "application/json" },
            }),
          ),
        );
        if (results && before.length) {
          // a record that moved meanwhile is not shown twice
          const had = new Set(before.map((record) => record.id));
          results = {
            ...results,
            records: [
              ...before,
              ...results.records.filter((record) => !had.has(record.id)),
            ],
          };
        }
      }
      if (!results && !stale()) {
        const file = `${api.replace(/x\/api$/, "")}views-${uuid}.json`;
        const kept = asResults(await this._json(fetch(file)));
        results = kept
          ? this._searchKept(kept, {
              q,
              picks: this._picks,
              page: this.__page,
              had: before.length,
            })
          : null;
      }
    }
    if (stale()) {
      return;
    }
    this.loading = false;
    this._saved = results;
    this.__answered = true;
    this.requestUpdate();
    if (!results) {
      await this._whyMissing(uuid, stale);
    }
  }

  /** The body of an answer, or null when there is none that can be read. */
  async _json(asking) {
    try {
      const response = await asking;
      return response.ok ? await response.json() : null;
    } catch {
      return null;
    }
  }

  /** Pick from the records a static copy carries, the way the server does. */
  _searchKept(kept, { q = "", picks = {}, page = pageHere(), had = 0 } = {}) {
    // for a view about "this page" the file says which records each one shows
    const mine = kept.pages
      ? (kept.pages[page] || []).map((at) => kept.records[at]).filter(Boolean)
      : kept.records;
    const field = (name) => kept.fields.find((f) => f.name === name);
    const picked = Object.entries(picks).filter(
      ([name, value]) => value && field(name),
    );
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const names = kept.fields
      .filter((f) => f.show !== false && ["text", "tags"].includes(f.type))
      .map((f) => f.name);
    const chosen = mine.filter((record) =>
      picked.every(([name, value]) =>
        valuesOf(record, field(name)).some((v) => lower(v) === lower(value)),
      ),
    );
    const found = words.length
      ? chosen.filter((record) => {
          const text = names
            .flatMap((name) => record[name] || [])
            .join(" ")
            .toLowerCase();
          return words.every((word) => text.includes(word));
        })
      : chosen;
    const all = !kept.pages && !words.length && !picked.length;
    const group = field(kept.view.group);
    return {
      ...kept,
      total: all ? kept.total : found.length,
      ...(kept.pages && kept.choices
        ? {
            choices: kept.choices.map((choice) => ({
              ...choice,
              values: tally(mine, field(choice.name)),
            })),
          }
        : {}),
      ...(group && !all ? { groups: tally(found, group, true) } : {}),
      // whether the file has more to show than this
      ends: had + kept.view.limit >= found.length,
      records: found.slice(0, had + kept.view.limit),
    };
  }

  /**
   * Nothing to show: visitors see nothing, someone signed in is told why.
   * The plugin names what is off only to them.
   */
  async _whyMissing(uuid, stale) {
    if (!getSiteApiJwt()) {
      return;
    }
    const { sitePluginsApi } =
      await import("../../core/utils/haxcms-site-plugins-api.js");
    const answer = await sitePluginsApi().callPluginOperation(
      "views",
      "viewsMissing",
      { params: { id: uuid } },
    );
    if (stale()) {
      return;
    }
    const said = answer && answer.status === 200 ? answer.data : null;
    if (said && said.reason === "deleted") {
      this.i18nDefault("_missing", "savedViewDeleted");
    } else if (!said || said.reason === "plugin") {
      const title = said && said.plugin ? said.plugin.title : "";
      this.i18nDefault("_missing", (t) =>
        t.savedViewPluginOff.replace("{title}", () => title || t.viewsPlugin),
      );
    }
  }

  _onSearch(e) {
    const value = e.detail ? String(e.detail.value || "") : "";
    // also fires for the value it was drawn with
    if (value !== this._query) {
      this._query = value;
      this._fetchData(300);
    }
  }

  /** A visitor filters by one more value, or by none. */
  _onPick(name, e) {
    const value = e.detail ? String(e.detail.value || "") : "";
    // also fires for the value it was drawn with
    if (value !== (this._picks[name] || "")) {
      const picks = { ...this._picks, [name]: value };
      if (!value) {
        delete picks[name];
      }
      this._picks = picks;
      this._fetchData(0);
    }
  }

  async _showMore() {
    if (this.loading) {
      return;
    }
    const at = this.shadowRoot.activeElement;
    await this._fetchSaved(true);
    await this.updateComplete;
    // the button goes with the last of them; whoever pressed it stays here
    if (at && !at.isConnected) {
      this.shadowRoot.querySelector(".count")?.focus();
    }
  }

  _getFetchUrl() {
    if (!this.src) {
      return "";
    }
    const trimmed = this.src.trim();
    if (
      trimmed.indexOf("http://") === 0 ||
      trimmed.indexOf("https://") === 0 ||
      trimmed.indexOf("/x/api/") !== -1
    ) {
      return trimmed;
    }
    const apiBasePath = resolveSiteApiBasePath();
    const entityName = this.entity || "item";
    const endpoint = `${apiBasePath}/v1/${entityName}s`;
    const query = trimmed.startsWith("?")
      ? trimmed
      : trimmed
        ? `?${trimmed}`
        : "";
    return `${endpoint}${query}`;
  }

  async _doFetch() {
    this.__request++;
    const url = this._getFetchUrl();
    if (!url) {
      return;
    }
    this.loading = true;
    this.error = "";
    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      });
      if (!response.ok) {
        const failed = new Error(
          this.t.fetchFailed.replace("{status}", () => response.status),
        );
        failed.status = response.status;
        throw failed;
      }
      const payload = await response.json();
      const extracted = extractViewsRecords(payload, { name: this.entity });
      const records = Array.isArray(extracted.records) ? extracted.records : [];
      if (!this._recordsEqual(records, this.results)) {
        this.results = records;
      }
    } catch (e) {
      // our own messages follow the language until the next fetch resets
      // them; a browser error message is shown as is
      if (e && e.status !== undefined) {
        const status = e.status;
        this.i18nDefault("error", (t) =>
          t.fetchFailed.replace("{status}", () => status),
        );
      } else if (e && e.message) {
        this.error = e.message;
      } else {
        this.i18nDefault("error", "unableToLoadViewData");
      }
    } finally {
      this.loading = false;
    }
  }

  _recordsEqual(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) {
      return false;
    }
    if (a.length !== b.length) {
      return false;
    }
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }

  /** The tag of the plugin element that draws these results, or "". */
  _ownDisplay(results) {
    const tag = String(results?.view.element?.tag || "");
    return !isServer && CUSTOM_TAG.test(tag) ? tag : "";
  }

  _askForDisplay() {
    const tag = this._ownDisplay(asResults(this.preview) || this._saved);
    if (!tag || this._displays[tag]) {
      return;
    }
    const ready = !!globalThis.customElements.get(tag);
    this._displays = { ...this._displays, [tag]: ready ? "ready" : "loading" };
    if (!ready) {
      loadDisplay(tag)
        .catch(() => false)
        .then((ok) => {
          this._displays = {
            ...this._displays,
            [tag]: ok ? "ready" : "failed",
          };
        });
    }
  }

  /** The plugin's element with these results, kept from one draw to the next. */
  _drawnBy(tag, results) {
    if (this.__displayElement?.localName !== tag) {
      this.__displayElement = globalThis.document.createElement(tag);
    }
    const el = this.__displayElement;
    const given = Array.isArray(results.view.element.attributes)
      ? results.view.element.attributes
      : [];
    const wanted = new Map(
      given.map(({ name, value }) => [
        safeRecordAttributeName(name),
        String(value),
      ]),
    );
    wanted.delete("");
    for (const name of this.__given || []) {
      if (!wanted.has(name)) {
        el.removeAttribute(name);
      }
    }
    this.__given = [...wanted.keys()];
    wanted.forEach((value, name) => el.setAttribute(name, value));
    if (el.results !== results) {
      el.results = results;
    }
    return el;
  }

  _renderRecords(results, { records, renderer, options }) {
    const tag = this._ownDisplay(results);
    const state = tag ? this._displays[tag] : "";
    if (state === "ready") {
      return this._drawnBy(tag, results);
    }
    return tag && state !== "failed"
      ? this._renderLoading()
      : this._drawRecords(results, { records, renderer, options });
  }

  /** What a saved view draws: its records, its display and the renderer's options. */
  _savedParts(results) {
    const { view, fields } = results;
    const dates = fields.filter((f) => f.type === "date").map((f) => f.name);
    const columns = fields.filter(
      (f) => f.show !== false && !["link", "image"].includes(f.type),
    );
    const table = view.display === "table";
    const lang = this.lang || globalThis.document.documentElement.lang || "en";
    const day = (value) => {
      const date = new Date(value);
      return value && !Number.isNaN(date.getTime())
        ? date.toLocaleDateString(lang, { dateStyle: "medium" })
        : "";
    };
    return {
      // a table shows its dates as people write them; other displays read them
      records: table
        ? results.records.map((record) => ({
            ...record,
            ...Object.fromEntries(dates.map((n) => [n, day(record[n])])),
          }))
        : results.records,
      // a plugin's own display, when its element can't draw it
      renderer: view.display.includes(".") ? "list" : view.display,
      options: {
        selectedEntity: view.title,
        selectedFields: columns.map((f) => f.name),
        columnTitles: Object.fromEntries(columns.map((f) => [f.name, f.title])),
        lang,
        t: this.t,
      },
    };
  }

  /** What a group is called: its value, a date's month, or that there is none. */
  _groupName(field, value) {
    if (!value) {
      return this.t.notSet;
    }
    const month = field.type === "date" ? new Date(`${value}-01`) : null;
    return month && !Number.isNaN(month.getTime())
      ? month.toLocaleDateString(
          this.lang || globalThis.document?.documentElement.lang || "en",
          { year: "numeric", month: "long", timeZone: "UTC" },
        )
      : value;
  }

  /** The records drawn by one of core's displays, in their groups if they have any. */
  _drawRecords(results, { records, renderer, options }) {
    const field = results.fields.find((f) => f.name === results.view.group);
    const groups =
      field && Array.isArray(results.groups)
        ? results.groups.map((group) => ({
            ...group,
            label: this._groupName(field, group.value),
          }))
        : null;
    if (renderer === "number") {
      return renderPreview(records, renderer, {
        ...options,
        numbers: groups || [
          { label: results.view.title, count: results.total },
        ],
      });
    }
    if (!groups) {
      return renderPreview(records, renderer, options);
    }
    if (renderer === "chart") {
      // a chart of groups is of how many each has, shown here or not; its
      // caption names what they are grouped by
      const by = field.title.replaceAll(".", " ") || field.name;
      const inOrder =
        field.type === "date"
          ? [
              ...groups.filter(({ value }) => value).reverse(),
              ...groups.filter(({ value }) => !value),
            ]
          : groups;
      return renderPreview(
        inOrder.map(({ label, count }) => ({ [by]: label, count })),
        renderer,
        { ...options, selectedFields: [by, "count"] },
      );
    }
    // a table writes its dates out, so a record's group is read from its own
    const raw = new Map(results.records.map((record) => [record.id, record]));
    const inGroup = (record, { value }) => {
      const values = valuesOf(raw.get(record.id), field);
      return value ? values.includes(value) : !values.length;
    };
    return groups
      .map((group) => ({
        group,
        its: records.filter((record) => inGroup(record, group)),
      }))
      .filter(({ its }) => its.length)
      .map(
        ({ group, its }) =>
          html`<section class="group">
            <h3>${group.label} <span>(${group.count})</span></h3>
            ${renderPreview(its, renderer, options)}
          </section>`,
      );
  }

  _renderSaved(results) {
    const parts = this._savedParts(results);
    const { records } = parts;
    const { search, paging } = results.view;
    const choices = Array.isArray(results.choices) ? results.choices : [];
    const more =
      paging &&
      !this.preview &&
      records.length > 0 &&
      !(results.ends ?? records.length >= results.total);
    return html`
      ${
        results.view.private
          ? html`<div class="note private" role="note">
              <p>${this.t.privateView}</p>
            </div>`
          : ""
      }
      ${
        search
          ? html`<simple-fields-field
              class="search"
              type="text"
              label="${this.t.search}"
              .value="${this._query}"
              @value-changed="${this._onSearch}"
            ></simple-fields-field>`
          : ""
      }
      ${
        choices.length
          ? html`<div class="filters">
              ${choices.map(
                (choice) =>
                  html`<simple-fields-field
                    class="search"
                    type="select"
                    label="${choice.title}"
                    .itemsList="${[
                      { value: "", text: this.t.all },
                      ...choice.values.map(({ value, count }) => ({
                        value,
                        text: `${value} (${count})`,
                      })),
                    ]}"
                    .value="${this._picks[choice.name] || ""}"
                    @value-changed="${(e) => this._onPick(choice.name, e)}"
                  ></simple-fields-field>`,
              )}
            </div>`
          : ""
      }
      ${
        search || paging || choices.length
          ? html`<p class="count" role="status" tabindex="-1">
              ${
                results.total === 1
                  ? this.t.oneResult
                  : this.t.resultsCount.replace("{count}", () => results.total)
              }
            </p>`
          : ""
      }
      ${
        records.length || parts.renderer === "number"
          ? this._renderRecords(results, parts)
          : search || choices.length
            ? ""
            : html`<div class="empty" role="status">
                ${this.t.noResultsFound}
              </div>`
      }
      ${
        more
          ? html`<button class="more" type="button" @click="${this._showMore}">
              <simple-icon-lite
                icon="icons:expand-more"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.showMore}
            </button>`
          : ""
      }
    `;
  }

  render() {
    if (this.preview || this.view) {
      const results = asResults(this.preview) || this._saved;
      if (results) {
        return this._renderSaved(results);
      }
      if (this._missing) {
        return html`<div class="note" role="note">
          <p>${this._missing}</p>
        </div>`;
      }
      if (!this.loading) {
        return html``;
      }
    }
    if (this.loading) {
      return this._renderLoading();
    }
    if (this.error && (!this.results || this.results.length < 1)) {
      return html`
        <div class="error" role="status" aria-live="polite">${this.error}</div>
      `;
    }
    if (!this.results || this.results.length < 1) {
      return html`
        <div class="empty" role="status" aria-live="polite">
          ${this.t.noResultsFound}
        </div>
      `;
    }
    return html`
      ${renderPreview(this.results, this.renderer, {
        selectedEntity: this.entity,
        t: this.t,
      })}
    `;
  }

  _renderLoading() {
    return html`
      <div class="loading">
        <simple-icon-lite
          icon="hax:loading"
          role="img"
          aria-label="${this.t.loading}"
        ></simple-icon-lite>
      </div>
    `;
  }

  _breakSiteView() {
    if (!this.shadowRoot) {
      return;
    }
    if (this.view && !this._saved) {
      // nothing to turn into content yet, and the block must not vanish
      this.breakSiteView = false;
      return;
    }
    const container = globalThis.document.createElement("div");
    render(
      this.view
        ? this._drawRecords(this._saved, this._savedParts(this._saved))
        : renderPreview(this.results, this.renderer, {
            selectedEntity: this.entity,
            t: this.t,
          }),
      container,
    );
    const parent = this.parentNode;
    if (parent) {
      while (container.firstChild) {
        parent.insertBefore(container.firstChild, this);
      }
      parent.removeChild(this);
    }
  }

  refreshView() {
    this._fetchData();
  }

  haxHooks() {
    return {
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
      setupActiveElementForm: "haxsetupActiveElementForm",
      inlineContextMenu: "haxinlineContextMenu",
      preProcessNodeToContent: "haxPreProcessNodeToContent",
    };
  }

  haxeditModeChanged(value) {
    this.editMode = value;
  }

  haxactiveElementChanged(element, value) {
    if (value) {
      this.editMode = value;
    }
  }

  /**
   * Fill the Saved view setting with the site's views. They are asked for
   * each time the block is picked, so one just made is there.
   */
  haxsetupActiveElementForm(props) {
    const field = props?.settings?.configure?.find(
      (f) => f.property === "view",
    );
    if (!field) {
      return;
    }
    const views = this.__views || [];
    const options = { "": this.t.noSavedView };
    views.forEach((view) => {
      options[view.uuid] = view.title;
    });
    if (this.view && !options[this.view]) {
      // still loading, or gone: what is set stays set
      options[this.view] = this._saved ? this._saved.view.title : this.view;
    }
    field.options = options;
    if (!this.__views) {
      this._loadViews();
    }
  }

  async _loadViews() {
    this.__views = [];
    const { sitePluginsApi } =
      await import("../../core/utils/haxcms-site-plugins-api.js");
    const answer = await sitePluginsApi().callPluginOperation(
      "views",
      "viewsList",
    );
    const list = answer && answer.status === 200 ? answer.data.views : null;
    this.__views = Array.isArray(list) ? list : [];
    const hax = globalThis.HaxStore?.requestAvailability?.();
    if (this.__views.length && hax?.activeNode === this) {
      await hax.refreshActiveNodeForm();
    }
    // asked again the next time the block is picked
    setTimeout(() => {
      this.__views = null;
    }, 5000);
  }

  haxPreProcessNodeToContent(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
    if (this.view) {
      // the page keeps only which view it shows: a copy of what it listed
      // today would be wrong tomorrow
      return node;
    }
    if (this.shadowRoot) {
      Array.from(this.shadowRoot.children).forEach((child) => {
        const className = child.className || "";
        if (
          className.includes("loading") ||
          className.includes("empty") ||
          className.includes("error")
        ) {
          return;
        }
        node.appendChild(child.cloneNode(true));
      });
    }
    return node;
  }

  haxinlineContextMenu(ceMenu) {
    ceMenu.ceButtons = [
      {
        icon: "icons:refresh",
        callback: "refreshView",
        label: this.t.refreshView,
      },
      {
        icon: "icons:open-in-browser",
        callback: "breakSiteView",
        label: this.t.breakIntoStaticContent,
      },
    ];
  }

  static get haxProperties() {
    return new URL("./site-view.haxProperties.json", import.meta.url).href;
  }
}

globalThis.customElements.define(SiteView.tag, SiteView);
