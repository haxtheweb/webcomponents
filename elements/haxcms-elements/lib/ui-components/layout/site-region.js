/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, LitElement } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";
import { regionsForPage } from "@haxtheweb/haxcms-elements/lib/core/utils/site-regions.js";

// a record's HTML file, relative to the site's _config folder: storage sets
// it from the id (regions/<id>.html), so anything else is not read
const RECORD_LOCATION =
  /^[A-Za-z0-9][A-Za-z0-9_-]*(?:\/[A-Za-z0-9][A-Za-z0-9_-]*)*\.html$/;

/**
 * `site-region`
 * A theme's place for region content (haxtheweb/issues#3408). It shows the
 * site's region records for this region and the active page, each as a
 * `.site-region-wrapper` in its light DOM, in order. A page drawn on the
 * server (data-haxcms-ssr) already has them; they are kept when the same
 * records resolve. Pages placed in regions the old way
 * (manifest.metadata.theme.regions) still show, first, until the site moves
 * them to region records.
 */
class SiteRegion extends LitElement {
  static get tag() {
    return "site-region";
  }
  static get properties() {
    return {
      name: { type: String },
      contentItemIds: { type: Array },
      records: { type: Array, attribute: false },
    };
  }

  constructor() {
    super();
    this.name = null;
    this.records = null;
    this.__build = 0;
    this.__disposer = [];
  }

  connectedCallback() {
    super.connectedCallback();
    // pages placed in this region the old way
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.regionData);
        Promise.resolve().then(() => {
          const data = _mobx_val_0;
          if (this.name && data && data[this.name]) {
            this.contentItemIds = Object.values(
              typeof data[this.name] === "string"
                ? [data[this.name]]
                : data[this.name],
            );
          }
        });
      }),
    );
    // region records for this region and the active page
    this.__disposer.push(
      autorun((_reaction) => {
        const records = store.regionRecords;
        const items =
          store.manifest && Array.isArray(store.manifest.items)
            ? toJS(store.manifest.items)
            : [];
        const activeId = store.activeId;
        Promise.resolve().then(() => {
          if (!Array.isArray(records) || !this.name) {
            return;
          }
          this._setRecords(
            regionsForPage(records, items, activeId || null)[this.name] || [],
          );
        });
      }),
    );
    if (store && typeof store.loadRegionRecords === "function") {
      store.loadRegionRecords();
    }
  }

  disconnectedCallback() {
    this.__disposer.forEach((dispose) => dispose());
    this.__disposer = [];
    super.disconnectedCallback();
  }

  willUpdate(changedProperties) {
    if (changedProperties.has("name") && this.name) {
      const data = toJS(store.regionData);
      if (data && data[this.name]) {
        this.contentItemIds = Object.values(
          typeof data[this.name] === "string"
            ? [data[this.name]]
            : data[this.name],
        );
      }
      if (Array.isArray(store.regionRecords)) {
        const items =
          store.manifest && Array.isArray(store.manifest.items)
            ? toJS(store.manifest.items)
            : [];
        this._setRecords(
          regionsForPage(store.regionRecords, items, store.activeId || null)[
            this.name
          ] || [],
        );
      }
    }
  }

  updated(changedProperties) {
    if (
      changedProperties.has("contentItemIds") ||
      changedProperties.has("records")
    ) {
      clearTimeout(this.__debounce);
      this.__debounce = setTimeout(() => this._buildRegion(), 50);
    }
  }

  // the records to show; the same records (ids and locations, in order)
  // keep what is drawn, so moving between pages doesn't fetch them again
  _setRecords(list) {
    const key = (records) =>
      records.map((record) => `${record.id}:${record.location}`).join("\n");
    if (Array.isArray(this.records) && key(this.records) === key(list)) {
      return;
    }
    this.records = list;
  }

  // the HTML of one old-style page placed in this region, or null
  async _fetchPage(id) {
    const item = store.findItem(id);
    if (!item || !item.location) {
      return null;
    }
    try {
      const response = await fetch(item.location, {
        method: "GET",
        priority: "low",
      });
      return response.ok ? await response.text() : null;
    } catch {
      return null;
    }
  }

  // the HTML of one region record, or null
  async _fetchRecord(record) {
    if (
      !record ||
      typeof record.location !== "string" ||
      !RECORD_LOCATION.test(record.location)
    ) {
      return null;
    }
    try {
      const response = await fetch(`_config/${record.location}`, {
        method: "GET",
        priority: "low",
      });
      return response.ok ? await response.text() : null;
    } catch {
      return null;
    }
  }

  _wrapper(content, entityId = null) {
    const div = globalThis.document.createElement("div");
    // Security (page content is sanitized before it is rendered): the same
    // rule the site builder keeps for the active page.
    div.innerHTML = sanitizeHTMLString(content || "");
    div.classList.add("site-region-wrapper");
    // set a part to improve shadowRoot targetting from outside the theme
    // css vars still based way to penetrate this
    div.setAttribute("part", `site-region-wrapper-${this.name}`);
    if (entityId) {
      div.setAttribute("data-region-entity", entityId);
    }
    return div;
  }

  async _buildRegion() {
    const build = ++this.__build;
    const pageIds = Array.isArray(this.contentItemIds)
      ? this.contentItemIds.filter((id) => typeof id === "string" && id !== "")
      : [];
    const records = Array.isArray(this.records) ? this.records : [];
    if (this.hasAttribute("data-haxcms-ssr")) {
      // drawn on the server: wait for the records before touching it
      if (!Array.isArray(this.records)) {
        return;
      }
      const stamped = Array.from(this.children)
        .filter((child) => child.hasAttribute("data-region-entity"))
        .map((child) => child.getAttribute("data-region-entity"));
      this.removeAttribute("data-haxcms-ssr");
      if (
        pageIds.length === 0 &&
        stamped.length === records.length &&
        stamped.every((id, index) => id === records[index].id)
      ) {
        this._hydrateRegionContent(this);
        return;
      }
    }
    const pages = await Promise.all(pageIds.map((id) => this._fetchPage(id)));
    const contents = await Promise.all(
      records.map((record) => this._fetchRecord(record)),
    );
    // a newer build started while this one fetched
    if (build !== this.__build) {
      return;
    }
    this.innerHTML = "";
    pages.forEach((content) => {
      if (content !== null) {
        this.appendChild(this._wrapper(content));
      }
    });
    records.forEach((record, index) => {
      if (contents[index] !== null) {
        this.appendChild(this._wrapper(contents[index], record.id));
      }
    });
    // <site-region> lives inside the host theme's shadow root, so content we
    // just inserted is never seen by wc-autoload's document-level
    // MutationObserver (it does not cross shadow boundaries) nor by its
    // initial :not(:defined) sweep. Without this, elements dropped into a
    // region (e.g. polaris-mark) never get their definitions loaded.
    this._hydrateRegionContent(this);
  }

  /**
   * Sweep a freshly-inserted subtree for undefined custom elements and hand
   * them off to the existing autoload registries so they hydrate even though
   * they live outside the reach of document-level mutation observers.
   */
  _hydrateRegionContent(container) {
    if (!container) {
      return;
    }
    const elements = [];
    if (
      container.tagName &&
      container.tagName.includes("-") &&
      !globalThis.customElements.get(container.tagName.toLowerCase())
    ) {
      elements.push(container);
    }
    container.querySelectorAll(":not(:defined)").forEach((el) => {
      if (el.tagName) {
        elements.push(el);
      }
    });
    if (elements.length === 0) {
      return;
    }
    if (globalThis.WCAutoload && globalThis.WCAutoload.requestAvailability) {
      const loader = globalThis.WCAutoload.requestAvailability();
      elements.forEach((el) => loader.processNewElement(el));
    } else if (
      globalThis.DynamicImportRegistry &&
      globalThis.DynamicImportRegistry.requestAvailability
    ) {
      const registry = globalThis.DynamicImportRegistry.requestAvailability();
      elements.forEach((el) => registry.loadDefinition(el.tagName));
    }
  }

  render() {
    return html`<slot></slot>`;
  }
}
globalThis.customElements.define(SiteRegion.tag, SiteRegion);
