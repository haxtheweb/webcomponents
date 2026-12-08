/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { toJS } from "mobx";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { store } from "./haxcms-site-store.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./utils/haxcms-site-api-registry.js";
import { HAXCMSI18NMixin } from "./utils/HAXCMSI18NMixin.js";
import { adminConfirm } from "./admin/haxcms-admin-confirm.js";
import { REGION_LABELS } from "./utils/site-regions.js";

// the standard regions, in the order a page reads them
const REGION_ORDER = [
  "header",
  "contentTop",
  "sidebarFirst",
  "sidebarSecond",
  "contentBottom",
  "footerPrimary",
  "footerSecondary",
];

/**
 * `haxcms-regions-admin`
 * Appearance › Regions (haxtheweb/issues#3408): every region record of the
 * site, by region, with where it shows. Records are changed where they
 * show: "Edit on the page" closes the dialog, goes to a page that shows the
 * record and opens its region there (site-region takes the request through
 * store.requestRegionEdit). A record whose page is gone shows nowhere; it
 * can only be deleted here.
 *
 * Reads store.regionRecords (the site's region index, the same list the
 * page draws from) and deletes with @site/deleteEntityRecord. In the demo,
 * a delete is kept in this browser's copy of the records.
 * @element haxcms-regions-admin
 */
class HAXCMSRegionsAdmin extends HAXCMSI18NMixin(LitElement) {
  static get tag() {
    return "haxcms-regions-admin";
  }

  static get properties() {
    return {
      /** set by the site admin dialog before it connects */
      inShell: { type: Boolean, reflect: true, attribute: "in-shell" },
      records: { type: Array },
      loading: { type: Boolean, reflect: true },
      /** the record id a request is running for */
      busy: { type: String },
      /** region names the theme draws on the page in view */
      _drawn: { state: true },
    };
  }

  constructor() {
    super();
    this.inShell = false;
    this.records = [];
    this.loading = false;
    this.busy = "";
    this._drawn = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      ...REGION_LABELS,
      regions: "Regions",
      regionsIntro:
        "Change a region where it shows: point at it on the page, or use Edit on the page.",
      regionsLoading: "Loading regions…",
      regionNothing: "Nothing in this region yet.",
      regionNotDrawn: "Your theme doesn't show this region.",
      regionCount: "{count} in this region",
      everywhere: "On every page",
      onlyPage: "Only on {page}",
      pageAndChildren: "On {page} and the pages under it",
      orphan: "Shows nowhere: its page is no longer in the site",
      untitled: "Untitled",
      editOnPage: "Edit on the page",
      editOnPageLabel: "Edit {title} on the page",
      addOnPage: "Add on the page",
      addOnPageLabel: "Add to {region} on the page",
      deleteRecord: "Delete",
      deleteRecordLabel: "Delete {title}",
      deleteTitle: "Delete this from {region}?",
      deleteMessage:
        "{title} will be removed from {region} on every page it shows. This can't be undone.",
      deleted: "Deleted {title}",
      deleteFailed: "{title} could not be deleted.",
      cancel: "Cancel",
      notOpened:
        "{region} isn't on this page in your theme, so it can't be edited here.",
    };
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      css`
        :host {
          display: block;
          height: 100%;
          min-height: 0;
          overflow: auto;
          box-sizing: border-box;
          padding: var(--ddd-spacing-4, 16px) var(--ddd-spacing-5, 20px);
          color-scheme: var(--hax-ui-color-scheme, inherit);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        .intro {
          margin: 0 0 var(--ddd-spacing-4, 16px);
        }
        section {
          margin: 0 0 var(--ddd-spacing-5, 20px);
        }
        .region-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--ddd-spacing-2, 8px) var(--ddd-spacing-3, 12px);
          margin-bottom: var(--ddd-spacing-2, 8px);
        }
        .name {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          gap: var(--ddd-spacing-1, 4px) var(--ddd-spacing-3, 12px);
        }
        h3 {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-lg, 18px);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .count,
        .meta {
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        ul {
          list-style: none;
          margin: 0;
          padding: 0;
          border-top: var(--ddd-border-size-xs, 1px) solid var(--hax-ui-border);
        }
        li {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px) var(--ddd-spacing-3, 12px);
          padding: var(--ddd-spacing-3, 12px) 0;
          border-bottom: var(--ddd-border-size-xs, 1px) solid
            var(--hax-ui-border);
        }
        .what {
          flex: 1 1 240px;
          min-width: 0;
        }
        .title {
          display: block;
          font-weight: var(--ddd-font-weight-bold, 700);
          overflow-wrap: anywhere;
        }
        .meta {
          display: block;
          overflow-wrap: anywhere;
        }
        li[data-orphan] .meta {
          color: var(--hax-ui-danger, var(--hax-ui-text));
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-2, 8px);
        }
        .hax-ui-btn simple-icon-lite {
          --simple-icon-width: 18px;
          --simple-icon-height: 18px;
        }
        .none {
          margin: var(--ddd-spacing-2, 8px) 0;
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this._drawn = this._findDrawn();
    this.load();
  }

  /** the site's region records */
  async load() {
    this.loading = true;
    try {
      // the demo keeps its edits in this browser's copy: don't read the
      // fixtures over them
      const records =
        globalThis.HAXCMSContext === "demo" &&
        Array.isArray(store.regionRecords)
          ? toJS(store.regionRecords)
          : await store.loadRegionRecords(true);
      this.records = Array.isArray(records) ? records : [];
    } catch {
      this.records = [];
    }
    this.loading = false;
  }

  /**
   * The region names the theme draws on the page in view: every
   * site-region on the page, through shadow roots, outside this dialog.
   * Null when none are found (a theme with no regions, or no page yet).
   */
  _findDrawn() {
    const names = new Set();
    const walk = (root, depth) => {
      if (!root || depth > 12) {
        return;
      }
      root.querySelectorAll("*").forEach((el) => {
        if (el.tagName === "SITE-REGION") {
          const name = el.name || el.getAttribute("name");
          if (name) {
            names.add(name);
          }
        }
        if (el.shadowRoot && el !== this) {
          walk(el.shadowRoot, depth + 1);
        }
      });
    };
    walk(globalThis.document, 0);
    return names.size > 0 ? names : null;
  }

  _label(name) {
    return this.t[name] || REGION_LABELS[name] || name || "";
  }

  _items() {
    return store.manifest && Array.isArray(store.manifest.items)
      ? toJS(store.manifest.items)
      : [];
  }

  _metadata(record) {
    return record &&
      record.metadata &&
      typeof record.metadata === "object" &&
      !Array.isArray(record.metadata)
      ? record.metadata
      : {};
  }

  /** the page a record is scoped to, when it is still in the site */
  _page(record) {
    const metadata = this._metadata(record);
    if (metadata.visibility === "everywhere") {
      return null;
    }
    return (
      this._items().find(
        (item) => item && item.id === metadata.page && metadata.page,
      ) || null
    );
  }

  /** a record that shows on no page: its page is gone, or it says nowhere */
  _isOrphan(record) {
    const metadata = this._metadata(record);
    if (metadata.visibility === "everywhere") {
      return false;
    }
    if (
      metadata.visibility !== "page" &&
      metadata.visibility !== "pageAndChildren"
    ) {
      return true;
    }
    return !this._page(record);
  }

  _where(record) {
    const metadata = this._metadata(record);
    if (metadata.visibility === "everywhere") {
      return this.t.everywhere;
    }
    const page = this._page(record);
    if (!page) {
      return this.t.orphan;
    }
    const title = page.title || page.slug || page.id;
    return (
      metadata.visibility === "page" ? this.t.onlyPage : this.t.pageAndChildren
    ).replace("{page}", () => title);
  }

  _title(record) {
    return record && record.title ? record.title : this.t.untitled;
  }

  /** records by region, standard regions first, each in order then id */
  _groups() {
    const groups = new Map(REGION_ORDER.map((name) => [name, []]));
    this.records.forEach((record) => {
      const name = this._metadata(record).region;
      if (typeof name !== "string" || name === "") {
        return;
      }
      if (!groups.has(name)) {
        groups.set(name, []);
      }
      groups.get(name).push(record);
    });
    groups.forEach((list) =>
      list.sort((a, b) => {
        const oa = Number.isInteger(a.order) ? a.order : 0;
        const ob = Number.isInteger(b.order) ? b.order : 0;
        if (oa !== ob) {
          return oa - ob;
        }
        return String(a.id) < String(b.id) ? -1 : 1;
      }),
    );
    return groups;
  }

  _drawsRegion(name) {
    return !this._drawn || this._drawn.has(name);
  }

  /** a page that shows the record: its own page, or the page in view */
  _targetPage(record) {
    const page = this._page(record);
    if (page) {
      return page;
    }
    const items = this._items();
    return (
      (store.activeId && items.find((item) => item.id === store.activeId)) ||
      items[0] ||
      null
    );
  }

  /**
   * Leave the dialog for the page and open the region there: on a record,
   * or (id null) to add to it
   */
  _editOnPage(name, record = null) {
    const page = record ? this._targetPage(record) : this._targetPage(null);
    store.playSound("click");
    store.requestRegionEdit(
      {
        name,
        id: record ? record.id : null,
        pageId: page ? page.id : null,
      },
      this.t.notOpened.replace("{region}", () => this._label(name)),
      // room for another page to load before the region is given up on
      10000,
    );
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        cancelable: true,
        detail: {},
      }),
    );
    if (page && page.slug && page.id !== store.activeId) {
      this._go(page.slug);
    }
  }

  /** go to a page, through the site's own link handling (as Content does) */
  _go(slug) {
    const link = globalThis.document.createElement("a");
    link.href = slug;
    link.hidden = true;
    this.shadowRoot.appendChild(link);
    link.click();
    link.remove();
  }

  async _delete(name, record) {
    const title = this._title(record);
    const region = this._label(name);
    const confirmed = await adminConfirm({
      title: this.t.deleteTitle.replace("{region}", () => region),
      message: this.t.deleteMessage
        .replace("{title}", () => title)
        .replace("{region}", () => region),
      confirmLabel: this.t.deleteRecord,
      cancelLabel: this.t.cancel,
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    this.busy = record.id;
    let ok = false;
    try {
      if (globalThis.HAXCMSContext === "demo") {
        store.regionRecords = (toJS(store.regionRecords) || []).filter(
          (item) => item.id !== record.id,
        );
        ok = true;
      } else {
        await waitForHAXCMSSiteApiRegistryReady();
        const response = await MicroFrontendRegistry.call(
          "@site/deleteEntityRecord",
          { type: "region", key: record.id },
        );
        ok = !!(response && response.status === 200);
        if (ok) {
          await store.loadRegionRecords(true);
        }
      }
    } catch {
      ok = false;
    }
    this.busy = "";
    store.toast(
      (ok ? this.t.deleted : this.t.deleteFailed).replace(
        "{title}",
        () => title,
      ),
      4000,
      ok ? {} : { tone: "danger" },
    );
    store.playSound(ok ? "success" : "error");
    await this.load();
  }

  _renderRecord(name, record) {
    const title = this._title(record);
    const orphan = this._isOrphan(record);
    const disabled = this.busy !== "";
    return html`<li data-region-entity="${record.id}" ?data-orphan="${orphan}">
      <div class="what">
        <span class="title">${title}</span>
        <span class="meta">${this._where(record)}</span>
      </div>
      <div class="actions">
        ${
          !orphan && this._drawsRegion(name)
            ? html`<button
                type="button"
                class="hax-ui-btn"
                data-action="edit"
                ?disabled="${disabled}"
                aria-label="${this.t.editOnPageLabel.replace(
                  "{title}",
                  () => title,
                )}"
                @click="${() => this._editOnPage(name, record)}"
              >
                <simple-icon-lite
                  icon="${HaxUiAdminIcons.edit}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${this.t.editOnPage}
              </button>`
            : nothing
        }
        <button
          type="button"
          class="hax-ui-btn danger"
          data-action="delete"
          ?disabled="${disabled}"
          aria-label="${this.t.deleteRecordLabel.replace(
            "{title}",
            () => title,
          )}"
          @click="${() => this._delete(name, record)}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.delete}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.deleteRecord}
        </button>
      </div>
    </li>`;
  }

  _renderRegion(name, list) {
    const label = this._label(name);
    const drawn = this._drawsRegion(name);
    const headingId = `region-${name}`;
    return html`<section data-region="${name}" aria-labelledby="${headingId}">
      <div class="region-head">
        <div class="name">
          <h3 id="${headingId}">${label}</h3>
          ${
            list.length
              ? html`<span class="count"
                  >${this.t.regionCount.replace(
                    "{count}",
                    () => list.length,
                  )}</span
                >`
              : nothing
          }
        </div>
        ${
          drawn
            ? html`<button
                type="button"
                class="hax-ui-btn"
                data-action="add"
                ?disabled="${this.busy !== ""}"
                aria-label="${this.t.addOnPageLabel.replace(
                  "{region}",
                  () => label,
                )}"
                @click="${() => this._editOnPage(name)}"
              >
                <simple-icon-lite
                  icon="${HaxUiAdminIcons.add}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${this.t.addOnPage}
              </button>`
            : nothing
        }
      </div>
      ${
        !drawn
          ? html`<p class="hax-ui-note none">${this.t.regionNotDrawn}</p>`
          : nothing
      }
      ${
        list.length
          ? html`<ul aria-labelledby="${headingId}">
              ${list.map((record) => this._renderRecord(name, record))}
            </ul>`
          : html`<p class="hax-ui-note none">${this.t.regionNothing}</p>`
      }
    </section>`;
  }

  render() {
    if (this.loading && this.records.length === 0) {
      return html`<p class="hax-ui-note" role="status">
        ${this.t.regionsLoading}
      </p>`;
    }
    const groups = this._groups();
    return html`<p class="hax-ui-note intro">${this.t.regionsIntro}</p>
      ${Array.from(groups.entries()).map(([name, list]) =>
        this._renderRegion(name, list),
      )}`;
  }
}

globalThis.customElements.define(HAXCMSRegionsAdmin.tag, HAXCMSRegionsAdmin);
export { HAXCMSRegionsAdmin };
