/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "./app-hax-use-case.js";

// every theme is a "Website"; it says nothing about what one is for
const SKIP_USE_CASES = ["Website", "Fun"];
// Facet groups per kind. Template facets fall through to the theme the
// template is built on, so "Sidebar" finds templates as well as themes.
const FACETS = {
  skeleton: ["useCase", "layout", "designSystem", "source"],
  blank: ["useCase", "layout", "designSystem", "inspiredBy"],
};

/**
 * `app-hax-design-filter`
 * Search, sort and facet a list of Kits or themes, the way the workbench
 * finds a starting point. The design browser dialog on the workbench and
 * the theme choice in site settings both draw this, so a theme is found the
 * same way in both places.
 *
 * Items are workbench use cases: `dataType` ("skeleton" or "blank"),
 * `machineName`, `useCaseTitle`, `useCaseDescription`, `useCaseImage` and
 * `originalData` (the themes.json or skeleton list entry).
 *
 * Picking a card fires `design-picked` (detail: the item). With `selectable`
 * the cards are a single choice instead: `value` is the picked machineName,
 * `activeValue` the one in use now, and a pick fires `value-changed` and
 * `change` ({ value, key, item }) as a field does. The search, sort and
 * facet fields inside keep their own value-changed events, so a form this
 * sits in only hears the pick.
 *
 * @element app-hax-design-filter
 */
export class AppHaxDesignFilter extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "app-hax-design-filter";
  }

  constructor() {
    super();
    this.items = [];
    this.kind = "skeleton";
    this.search = "";
    this.sort = "recommended";
    this.selected = {};
    this.narrow = false;
    this.narrowWidth = 720;
    this.flow = false;
    this.hint = "";
    this.selectable = false;
    this.value = "";
    this.activeValue = "";
    this.label = "";
    this.t = {
      search: "Search",
      searchTemplates: "Search Kits by name, purpose or theme",
      searchThemes: "Search themes by name, purpose or inspiration",
      sortBy: "Sort by",
      recommended: "Recommended",
      alphabetical: "A to Z",
      mostPages: "Most starter pages",
      filters: "Filters",
      useCase: "Use case",
      layout: "Layout",
      designSystem: "Design system",
      inspiredBy: "Inspired by",
      madeBy: "Made by",
      hax: "HAX",
      you: "You",
      yours: "Your organization",
      showing: "Showing {count} of {total}",
      clearAll: "Clear all",
      removeFilter: "Remove filter {value}",
      noMatches: "Nothing matches these filters.",
      builtOn: "Built on {theme}",
      pages: "{count} pages",
      page: "1 page",
      swappable: "Swaps design systems",
      activeTheme: "Active",
      selectedTheme: "Selected",
      activeAndSelected: "Active now and selected",
      activeNow: "Active now",
      selectedOnSave: "Selected, applies when you save",
    };
    this.registerLocalization({
      context: this,
      namespace: "app-hax",
      basePath: import.meta.url + "/../../../",
    });
  }

  static get properties() {
    return {
      ...super.properties,
      items: { type: Array },
      kind: { type: String, reflect: true },
      search: { type: String },
      sort: { type: String },
      selected: { type: Object },
      narrow: { type: Boolean, reflect: true },
      narrowWidth: { type: Number, attribute: "narrow-width" },
      // the filter grows to its content and the page around it scrolls:
      // no scrolling boxes inside a scrolling page
      flow: { type: Boolean, reflect: true },
      hint: { type: String },
      selectable: { type: Boolean, reflect: true },
      value: { type: String },
      activeValue: { type: String, attribute: "active-value" },
      label: { type: String },
    };
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: flex;
          flex-direction: column;
          min-height: 0;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        .toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          padding: var(
            --app-hax-design-filter-toolbar-padding,
            var(--ddd-spacing-3, 12px) var(--ddd-spacing-5, 20px)
          );
          border-bottom: 1px solid var(--hax-ui-line);
        }
        /* fields are simple-fields-field in the shared admin field style
           (HaxUiAdminSimpleFields); each names its own control, so the
           visible words stay outside and the inner label is hidden */
        /* no inherited field margins: a form this sits in (site
           settings) must not push the fields off the toolbar's line */
        .toolbar simple-fields-field {
          margin: 0;
          --simple-fields-margin: 0;
          --simple-fields-margin-small: 0;
        }
        simple-fields-field.search {
          flex: 1 1 260px;
          min-width: 0;
        }
        simple-fields-field.search::part(label),
        .sort simple-fields-field::part(label) {
          display: none;
        }
        simple-fields-field.search::part(field-main-inner) {
          flex: 1 1 auto;
        }
        .sort {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          color: var(--hax-ui-text-muted);
        }
        .sort simple-fields-field {
          min-width: 180px;
        }
        .body {
          flex: 1;
          min-height: 0;
          display: grid;
          grid-template-columns:
            var(--app-hax-design-filter-facets-width, 240px)
            1fr;
        }
        :host([narrow]) .body {
          grid-template-columns: 1fr;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .facets {
          border-right: 1px solid var(--hax-ui-line);
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: var(--ddd-spacing-3, 12px) var(--ddd-spacing-4, 16px);
        }
        :host([narrow]) .facets {
          border-right: 0;
          border-bottom: 1px solid var(--hax-ui-line);
          overflow: visible;
        }
        .facets summary {
          display: none;
        }
        details.facets {
          max-width: none;
        }
        :host([narrow]) .facets summary {
          display: flex;
          align-items: center;
          min-height: 40px;
          padding: 0 var(--ddd-spacing-3, 12px);
          margin-bottom: var(--ddd-spacing-2, 8px);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-background-color);
          color: var(--hax-ui-text);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
          filter: none;
        }
        :host([narrow]) details.facets summary:hover,
        :host([narrow]) details.facets summary:focus {
          background-color: var(--hax-ui-hover);
        }
        :host([narrow]) details.facets summary:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        :host([narrow]) details.facets summary::after {
          font-size: var(--hax-ui-admin-font-size);
        }
        fieldset {
          border: 0;
          margin: 0 0 var(--ddd-spacing-4, 16px);
          padding: 0;
          min-inline-size: 0;
        }
        legend {
          padding: 0;
          margin-bottom: var(--ddd-spacing-1, 4px);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--hax-ui-text-muted);
        }
        .facet {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          min-height: 32px;
          cursor: pointer;
          color: var(--hax-ui-text);
        }
        .facet simple-fields-field {
          flex: 1 1 auto;
          min-width: 0;
          --simple-fields-font-family: var(--hax-ui-admin-font-family);
          --simple-fields-font-size: var(--hax-ui-admin-font-size);
          --simple-fields-color: var(--hax-ui-text);
          --simple-fields-accent-color: var(--hax-ui-accent-strong);
          --simple-fields-margin: 0;
          --simple-fields-margin-small: 0;
        }
        /* box first, then its words, like any filter list */
        .facet simple-fields-field::part(field-main) {
          flex-direction: row-reverse;
          justify-content: flex-end;
          gap: var(--ddd-spacing-2, 8px);
        }
        .facet simple-fields-field::part(label) {
          flex: 1 1 auto;
          max-width: none;
          margin: 0;
        }
        .facet simple-fields-field:focus-within {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
          border-radius: var(--hax-ui-radius);
        }
        .facet .n {
          flex: none;
          min-width: 3ch;
          text-align: end;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .facet.empty simple-fields-field {
          --simple-fields-color: var(--hax-ui-text-muted);
        }
        .results {
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: var(
            --app-hax-design-filter-results-padding,
            var(--ddd-spacing-3, 12px) var(--ddd-spacing-5, 20px)
              var(--ddd-spacing-6, 24px)
          );
        }
        :host([narrow]) .results {
          overflow: visible;
        }
        /* flow: one scrollbar, the page's; the facets stay in view beside
           the cards as the page scrolls (haxtheweb/issues#3542 E6) */
        :host([flow]) .results {
          overflow: visible;
        }
        :host([flow]:not([narrow])) .facets {
          overflow: visible;
          position: sticky;
          top: 0;
          align-self: start;
        }
        .status {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          margin-bottom: var(--ddd-spacing-3, 12px);
        }
        .status p {
          margin: 0;
          color: var(--hax-ui-text-muted);
        }
        .hint {
          margin: 0 0 var(--ddd-spacing-3, 12px);
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .chip,
        .clear {
          all: unset;
          box-sizing: border-box;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          min-height: 28px;
          padding: 0 var(--ddd-spacing-2, 8px);
          border-radius: var(--hax-ui-radius-pill);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .chip {
          border: 1px solid var(--hax-ui-line-strong);
          background: var(--hax-ui-selected);
          color: var(--hax-ui-text);
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
        }
        .clear {
          color: var(--hax-ui-text);
          text-decoration: underline;
        }
        .chip:focus-visible,
        .clear:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .grid {
          display: grid;
          grid-template-columns: repeat(
            auto-fill,
            minmax(var(--app-hax-design-filter-card-min, 176px), 1fr)
          );
          gap: var(--hax-ui-gap-lg);
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .grid li {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-1, 4px);
          min-width: 0;
        }
        .grid app-hax-use-case {
          width: 100%;
          --app-hax-use-case-card-width: 100%;
        }
        :host([narrow]) .grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--hax-ui-gap-md);
        }
        .meta,
        .desc {
          margin: 0;
          padding: 0 var(--ddd-spacing-1, 4px);
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.4;
        }
        .meta {
          color: var(--hax-ui-text-muted);
        }
        .desc {
          color: var(--hax-ui-text);
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 3;
          line-clamp: 3;
          overflow: hidden;
        }
        /* site settings: which theme is on now, and which one a save
           applies; the same pills as the theme picker */
        .flags {
          position: absolute;
          top: var(--ddd-spacing-2, 8px);
          left: var(--ddd-spacing-2, 8px);
          right: var(--ddd-spacing-2, 8px);
          z-index: 1;
          display: flex;
          justify-content: space-between;
          gap: var(--ddd-spacing-1, 4px);
          pointer-events: none;
        }
        .flag {
          padding: var(--ddd-spacing-1, 4px) var(--ddd-spacing-2, 8px);
          border-radius: var(--hax-ui-radius-pill);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1;
        }
        .flag.active {
          background: var(--hax-ui-surface);
          color: var(--hax-ui-success);
          box-shadow: inset 0 0 0 1px var(--hax-ui-success);
        }
        .flag.selected {
          margin-inline-start: auto;
          background: var(--hax-ui-accent-strong);
          color: var(--hax-ui-surface);
        }
        .sr-only {
          position: absolute;
          inline-size: 1px;
          block-size: 1px;
          margin: -1px;
          padding: 0;
          border: 0;
          clip: rect(0 0 0 0);
          overflow: hidden;
          white-space: nowrap;
        }
        .empty-state {
          margin: var(--ddd-spacing-8, 32px) 0;
          text-align: center;
          color: var(--hax-ui-text-muted);
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    // narrow follows the space this filter has, not the window: a settings
    // panel is narrower than the workbench dialog on the same screen
    if (globalThis.ResizeObserver) {
      this._resize = new globalThis.ResizeObserver((entries) => {
        const width = entries[0] ? entries[0].contentRect.width : 0;
        // a closed dialog measures 0; keep the last layout until it opens
        if (width > 0) this.narrow = width < this.narrowWidth;
      });
      this._resize.observe(this);
    }
  }

  disconnectedCallback() {
    if (this._resize) this._resize.disconnect();
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // another kind has other facets; picks from the last one would hide
    // everything
    if (
      changedProperties.has("kind") &&
      changedProperties.get("kind") !== undefined
    ) {
      this.selected = {};
    }
  }

  /** Forget the search and every filter. */
  reset() {
    this.selected = {};
    this.search = "";
  }

  _themeFor(item) {
    const od = item.originalData || {};
    const el = item.dataType === "blank" ? item.machineName : od.theme;
    return (
      this.items.find((i) => i.dataType === "blank" && i.machineName === el) ||
      null
    );
  }

  // the value(s) an item has for a facet, read from the theme and skeleton
  // listings; templates read layout and design system off their theme
  _values(item, key) {
    const od = item.originalData || {};
    if (key === "source") {
      // skeleton scopes: user = saved by you, config = installed for your
      // organization, core = shipped with HAX
      if (od.scope === "user") return [this.t.you];
      if (od.scope === "config") return [this.t.yours];
      return [this.t.hax];
    }
    if (key === "useCase") {
      return (Array.isArray(od.category) ? od.category : []).filter(
        (c) => SKIP_USE_CASES.indexOf(c) === -1,
      );
    }
    let src = od;
    if (item.dataType === "skeleton") {
      const th = this._themeFor(item);
      src = th && th.originalData ? th.originalData : {};
      if (!th) return [];
    }
    if (key === "designSystem") return [src.designSystem || "DDD"];
    return src[key] ? [src[key]] : [];
  }

  _matchesSearch(item) {
    const q = this.search.trim().toLowerCase();
    if (!q) return true;
    const od = item.originalData || {};
    const th = item.dataType === "skeleton" ? this._themeFor(item) : null;
    const hay = [
      item.useCaseTitle,
      item.useCaseDescription,
      ...(od.tags || []),
      th ? th.useCaseTitle : "",
      od.inspiredByTheme || "",
      ...this._facetKeys.flatMap((k) => this._values(item, k)),
    ]
      .join(" ")
      .toLowerCase();
    return q.split(/\s+/).every((w) => hay.indexOf(w) !== -1);
  }

  _matches(item, skipKey) {
    return Object.keys(this.selected).every((key) => {
      if (key === skipKey) return true;
      const picks = this.selected[key];
      if (!picks || picks.length === 0) return true;
      const vals = this._values(item, key);
      return picks.some((p) => vals.indexOf(p) !== -1);
    });
  }

  get _facetKeys() {
    return FACETS[this.kind] || FACETS.blank;
  }

  get _pool() {
    return (this.items || []).filter((i) => i && i.dataType === this.kind);
  }

  _sorted(list) {
    const out = [...list];
    if (this.sort === "alpha")
      out.sort((a, b) => a.useCaseTitle.localeCompare(b.useCaseTitle));
    else if (this.sort === "pages")
      out.sort(
        (a, b) =>
          ((b.originalData || {}).pageCount || 1) -
          ((a.originalData || {}).pageCount || 1),
      );
    // "recommended" keeps the list's own priority order
    return out;
  }

  // a checkbox reports its state, so set rather than flip: simple-fields
  // also reports the value it was rendered with
  _setPick(key, value, on) {
    const picks = this.selected[key] || [];
    const has = picks.indexOf(value) !== -1;
    if (on === has) return;
    this.selected = {
      ...this.selected,
      [key]: on ? [...picks, value] : picks.filter((p) => p !== value),
    };
  }

  _toggle(key, value) {
    const picks = [...(this.selected[key] || [])];
    const at = picks.indexOf(value);
    if (at === -1) picks.push(value);
    else picks.splice(at, 1);
    this.selected = { ...this.selected, [key]: picks };
  }

  _pick(item) {
    if (this.selectable) {
      this.value = item.machineName;
      const detail = { value: this.value, key: item.machineName, item };
      ["value-changed", "change"].forEach((name) =>
        this.dispatchEvent(
          new CustomEvent(name, {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail,
          }),
        ),
      );
    }
    this.dispatchEvent(
      new CustomEvent("design-picked", {
        bubbles: true,
        composed: true,
        detail: item,
      }),
    );
  }

  _meta(item) {
    const od = item.originalData || {};
    if (item.dataType === "skeleton") {
      const th = this._themeFor(item);
      const bits = [];
      if (th)
        bits.push(this.t.builtOn.replace("{theme}", () => th.useCaseTitle));
      if (typeof od.pageCount === "number") {
        bits.push(
          od.pageCount === 1
            ? this.t.page
            : this.t.pages.replace("{count}", () => od.pageCount),
        );
      }
      return bits.join(" · ");
    }
    const bits = [
      ...this._values(item, "layout"),
      ...this._values(item, "designSystem"),
    ];
    if (od.acceptsDesignSystems) bits.push(this.t.swappable);
    return bits.join(" · ");
  }

  renderFacets(pool) {
    return this._facetKeys.map((key) => {
      const values = new Map();
      pool.forEach((item) =>
        this._values(item, key).forEach((v) => values.set(v, 0)),
      );
      // counts honor every other group's picks, so a zero means "would empty the list"
      pool
        .filter((i) => this._matchesSearch(i) && this._matches(i, key))
        .forEach((item) =>
          this._values(item, key).forEach((v) =>
            values.set(v, values.get(v) + 1),
          ),
        );
      if (values.size < 2) return "";
      const picks = this.selected[key] || [];
      return html`
        <fieldset>
          <legend>${this.t[key === "source" ? "madeBy" : key]}</legend>
          ${[...values.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .map(
              ([v, n]) => html`
                <div
                  class="facet ${n === 0 && picks.indexOf(v) === -1 ? "empty" : ""}"
                >
                  <simple-fields-field
                    type="checkbox"
                    label="${v}"
                    .value=${picks.indexOf(v) !== -1}
                    @value-changed=${(e) => {
                      e.stopPropagation();
                      this._setPick(key, v, e.detail.value === true);
                    }}
                  ></simple-fields-field>
                  <span class="n" aria-hidden="true">${n}</span>
                </div>
              `,
            )}
        </fieldset>
      `;
    });
  }

  // settings only: Active (on the site now) and Selected (what a save
  // applies), drawn and spoken
  renderFlags(item) {
    if (!this.selectable) return "";
    const active = !!this.activeValue && item.machineName === this.activeValue;
    const checked = !!this.value && item.machineName === this.value;
    if (!active && !checked) return "";
    let spoken = this.t.activeNow;
    if (active && checked) spoken = this.t.activeAndSelected;
    else if (checked) spoken = this.t.selectedOnSave;
    return html`
      <div class="flags" aria-hidden="true">
        ${
          active
            ? html`<span class="flag active">${this.t.activeTheme}</span>`
            : ""
        }
        ${
          checked
            ? html`<span class="flag selected">${this.t.selectedTheme}</span>`
            : ""
        }
      </div>
      <span class="sr-only">${spoken}</span>
    `;
  }

  renderCard(item) {
    const checked =
      this.selectable && !!this.value && item.machineName === this.value;
    return html`<li data-machine-name="${item.machineName || ""}">
      ${this.renderFlags(item)}
      <app-hax-use-case
        .source=${item.useCaseImage || ""}
        .title=${item.useCaseTitle || ""}
        .description=${item.useCaseDescription || ""}
        .demoLink=${item.demoLink || ""}
        .iconImage=${item.useCaseIcon || []}
        .isSelected=${checked}
        ?selectable=${this.selectable}
        @click=${() => this._pick(item)}
        @toggle-display=${this._keepCardEvent}
        @continue-action=${this._keepCardEvent}
      ></app-hax-use-case>
      <p class="meta">${this._meta(item)}</p>
      ${
        item.useCaseDescription
          ? html`<p class="desc">${item.useCaseDescription}</p>`
          : ""
      }
    </li>`;
  }

  // in settings a card is a choice, not the start of a create flow: its
  // create events stay here
  _keepCardEvent(e) {
    if (this.selectable) e.stopPropagation();
  }

  render() {
    const pool = this._pool;
    const shown = this._sorted(
      pool.filter((i) => this._matchesSearch(i) && this._matches(i)),
    );
    const chips = Object.keys(this.selected).flatMap((k) =>
      (this.selected[k] || []).map((v) => [k, v]),
    );
    return html`
      <div class="toolbar">
        <slot name="toolbar-start"></slot>
        <simple-fields-field
          class="hax-ui-simple-field compact search"
          type="search"
          label="${this.t.search}"
          placeholder="${
            this.kind === "skeleton"
              ? this.t.searchTemplates
              : this.t.searchThemes
          }"
          .value=${this.search}
          @value-changed=${(e) => {
            e.stopPropagation();
            this.search = e.detail.value || "";
          }}
        ></simple-fields-field>
        <div class="sort">
          <span aria-hidden="true">${this.t.sortBy}</span>
          <simple-fields-field
            class="hax-ui-simple-field compact"
            type="select"
            label="${this.t.sortBy}"
            .value=${this.sort}
            .itemsList=${[
              { value: "recommended", text: this.t.recommended },
              { value: "alpha", text: this.t.alphabetical },
              ...(this.kind === "skeleton"
                ? [{ value: "pages", text: this.t.mostPages }]
                : []),
            ]}
            @value-changed=${(e) => {
              e.stopPropagation();
              if (e.detail.value) this.sort = e.detail.value;
            }}
          ></simple-fields-field>
        </div>
      </div>
      <div class="body">
        <details class="facets" ?open=${!this.narrow}>
          <summary>
            ${this.t.filters}${chips.length ? ` (${chips.length})` : ""}
          </summary>
          ${this.renderFacets(pool)}
        </details>
        <div
          class="results"
          role="${this.selectable ? "group" : "tabpanel"}"
          aria-label="${this.selectable && this.label ? this.label : ""}"
        >
          ${this.hint ? html`<p class="hint">${this.hint}</p>` : ""}
          <div class="status">
            <p role="status">
              ${this.t.showing
                .replace("{count}", () => shown.length)
                .replace("{total}", () => pool.length)}
            </p>
            ${chips.map(
              ([k, v]) =>
                html` <button
                  class="chip"
                  aria-label="${this.t.removeFilter.replace("{value}", () => v)}"
                  @click=${() => this._toggle(k, v)}
                >
                  ${v}
                  <simple-icon-lite icon="icons:close"></simple-icon-lite>
                </button>`,
            )}
            ${
              chips.length || this.search
                ? html`<button class="clear" @click=${() => this.reset()}>
                    ${this.t.clearAll}
                  </button>`
                : ""
            }
          </div>
          ${
            shown.length
              ? html`<ul class="grid">
                  ${shown.map((item) => this.renderCard(item))}
                </ul>`
              : html`<p class="empty-state" role="status">
                  ${this.t.noMatches}
                </p>`
          }
        </div>
      </div>
    `;
  }
}
globalThis.customElements.define(AppHaxDesignFilter.tag, AppHaxDesignFilter);
