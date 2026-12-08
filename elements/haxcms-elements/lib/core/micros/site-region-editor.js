/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { toJS } from "mobx";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/hax-body/hax-body.js";
import { store } from "../haxcms-site-store.js";
import { REGION_LABELS } from "../utils/site-regions.js";

const VISIBILITIES = ["everywhere", "pageAndChildren", "page"];

/**
 * `site-region-editor`
 * Edits one region where it sits (haxtheweb/issues#3408): its records for
 * the page in view, each as a HAX body in the region's own place, with
 * its name, where it shows and its order, plus adding and removing
 * records. Save writes every change through the site API's entity record
 * routes (@site/saveEntityRecord, @site/createEntityRecord,
 * @site/deleteEntityRecord); Cancel puts everything back.
 *
 * site-region opens it in its own light DOM; it is never placed in
 * content.
 *
 * Invariants:
 * - one thing is editable at a time: while a region is open
 *   store.regionEditing names it, the page cannot enter edit mode, and the
 *   page save ignores HAX bodies that are not the page's
 * - only records this page shows are opened; a new record shows everywhere
 *   unless it is set to this page (and its children)
 * - nothing is written until Save, and Save sends only what changed; a
 *   record whose save is refused stays open with the reason shown
 * - leaving (Save or Cancel) gives HAX back its page body and edit mode as
 *   they were
 * - in the demo (HAXCMSContext "demo") nothing is sent: the changes are
 *   kept in this browser's copy of the records, as the demo keeps the rest
 *
 * @element site-region-editor
 */
export class SiteRegionEditor extends I18NMixin(LitElement) {
  static get tag() {
    return "site-region-editor";
  }

  static get properties() {
    return {
      ...super.properties,
      // the region (its standard name)
      name: { type: String, reflect: true },
      // the page in view, or null
      pageId: { type: String, attribute: "page-id" },
      _rows: { type: Array, attribute: false },
      _saving: { type: Boolean, attribute: false },
      _error: { type: String, attribute: false },
    };
  }

  constructor() {
    super();
    this.name = "";
    this.pageId = null;
    this._rows = [];
    this._saving = false;
    this._error = "";
    this.__nextNew = 0;
    this.t = {
      ...REGION_LABELS,
      editingRegion: "Editing {region}",
      recordTitle: "Name",
      visibility: "Shows on",
      everywhere: "Every page",
      pageAndChildren: "This page and the pages under it",
      page: "This page only",
      moveUp: "Move up",
      moveDown: "Move down",
      remove: "Remove",
      blocks: "Blocks",
      add: "Add to {region}",
      newRecord: "New {region} content",
      save: "Save",
      saving: "Saving",
      cancel: "Cancel",
      empty: "Nothing shows here on this page yet. Add content to start.",
      saved: "{region} saved",
      demoSaved: "{region} saved in this demo. Nothing is sent.",
      saveFailed: "{region} was not saved: {reason}",
      nameRequired: "Every piece of content needs a name.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/site-region-editor.en.json", import.meta.url)
          .href + "/../",
    });
  }

  static get styles() {
    return [
      ...HaxUiAdminTokens,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: block;
          outline: 2px solid var(--hax-ui-primary);
          outline-offset: 4px;
          border-radius: var(--hax-ui-radius, 4px);
          font-family: var(--hax-ui-admin-font-family, sans-serif);
        }
        [hidden] {
          display: none !important;
        }
        .bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md, 8px);
          padding: var(--hax-ui-gap-md, 8px);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius, 4px);
        }
        .bar h2 {
          flex: 1 1 auto;
          margin: 0;
          font-size: 14px;
          font-weight: 700;
        }
        .record {
          margin-block: var(--hax-ui-gap-md, 8px);
        }
        .record .bar {
          border-end-start-radius: 0;
          border-end-end-radius: 0;
        }
        .record .bar simple-fields-field {
          flex: 1 1 12rem;
        }
        .record ::slotted(hax-body) {
          display: block;
          min-height: 3rem;
          padding: var(--hax-ui-gap-md, 8px);
          border: 1px dashed var(--hax-ui-line-strong);
          border-block-start: 0;
        }
        .message {
          margin: var(--hax-ui-gap-md, 8px) 0;
        }
      `,
    ];
  }

  get _label() {
    return this.t[this.name] || REGION_LABELS[this.name] || this.name;
  }

  _say(text) {
    return String(text || "").replace("{region}", this._label);
  }

  /**
   * Open the region: rows for its records on this page, each with a HAX
   * body holding its content, and HAX switched on for them.
   * @param {Array} records the records this page shows, with content
   */
  open(records) {
    this.__haxBefore = {
      body: HAXStore.activeHaxBody,
      editMode: !!toJS(HAXStore.editMode),
      bodies: Array.isArray(HAXStore.haxBodies)
        ? HAXStore.haxBodies.slice()
        : [],
    };
    this._rows = records.map((record) => this._row(record, false));
    store.regionEditing = this.name;
    HAXStore.editMode = true;
    return this.updateComplete.then(() => {
      if (this._rows.length > 0) {
        this._activate(this._rows[0].body);
      }
      this._showBlocks(true);
    });
  }

  _row(record, isNew) {
    const body = globalThis.document.createElement("hax-body");
    const key = isNew ? `new-${this.__nextNew++}` : record.id;
    body.setAttribute("slot", `record-${key}`);
    body.addEventListener(
      "pointerdown",
      (e) => this._activate(body, e.composedPath()[0]),
      true,
    );
    body.addEventListener("focusin", (e) =>
      this._activate(body, e.composedPath()[0]),
    );
    this.appendChild(body);
    const metadata = record.metadata || {};
    const row = {
      key,
      isNew,
      body,
      original: isNew ? null : record,
      originalContent: isNew ? "" : record.content || "",
      title: record.title || "",
      visibility:
        VISIBILITIES.indexOf(metadata.visibility) !== -1
          ? metadata.visibility
          : "everywhere",
      page: typeof metadata.page === "string" ? metadata.page : null,
      removed: false,
    };
    const content = isNew ? "" : record.content || "";
    // HAX imports once the body has drawn
    body.updateComplete.then(() => {
      if (typeof body.importContent === "function") {
        body.importContent(content);
      }
    });
    return row;
  }

  // the HAX tray's block list, which inserts into the active record
  _showBlocks(open = true) {
    const tray = HAXStore.haxTray;
    if (!tray) {
      return;
    }
    if (open) {
      this.__trayBefore = this.__trayBefore || {
        collapsed: tray.collapsed,
        trayDetail: tray.trayDetail,
      };
      tray.trayDetail = "content-add";
      tray.collapsed = false;
    } else if (this.__trayBefore) {
      tray.collapsed = this.__trayBefore.collapsed;
      tray.trayDetail = this.__trayBefore.trayDetail;
      this.__trayBefore = null;
    }
  }

  _toggleBlocks() {
    const tray = HAXStore.haxTray;
    if (tray && !tray.collapsed && tray.trayDetail === "content-add") {
      tray.collapsed = true;
    } else {
      this._showBlocks(true);
    }
  }

  /**
   * Make this record's body the one HAX works in, and its block (the one
   * pointed at, else the one HAX had in it, else its first) the active
   * node: HAX inserts next to the active node, so an active node left in
   * another body would put a new block there.
   */
  _activate(body, target = null) {
    if (!body) {
      return;
    }
    if (HAXStore.activeHaxBody !== body) {
      HAXStore.activeHaxBody = body;
    }
    let node = target;
    while (node && node.parentNode && node.parentNode !== body) {
      node = node.parentNode;
    }
    if (!node || node.parentNode !== body) {
      node =
        HAXStore.activeNode && body.contains(HAXStore.activeNode)
          ? HAXStore.activeNode
          : body.firstElementChild;
    }
    if (HAXStore.activeNode !== node) {
      HAXStore.activeNode = node || null;
    }
  }

  _rowChanged(row, field, value) {
    row[field] = value;
    if (field === "visibility") {
      row.page = value === "everywhere" ? null : row.page || this.pageId;
    }
    this.requestUpdate();
  }

  _move(index, by) {
    const rows = this._rows.filter((row) => !row.removed);
    const to = index + by;
    if (to < 0 || to >= rows.length) {
      return;
    }
    const moved = rows.splice(index, 1)[0];
    rows.splice(to, 0, moved);
    this._rows = rows.concat(this._rows.filter((row) => row.removed));
  }

  _remove(row) {
    row.removed = true;
    this.requestUpdate();
  }

  _add() {
    const row = this._row(
      {
        title: this._say(this.t.newRecord),
        metadata: { visibility: "everywhere", page: null },
      },
      true,
    );
    this._rows = this._rows.concat([row]);
    this.updateComplete.then(() => this._activate(row.body));
  }

  /**
   * The writes Save sends: removed records, then each kept record whose
   * name, place, order or content changed, then new ones. Orders follow
   * the rows, after any record of this region this page does not show.
   */
  async _changes() {
    const writes = [];
    const kept = this._rows.filter((row) => !row.removed);
    for (const row of this._rows) {
      if (row.removed && !row.isNew) {
        writes.push({ op: "delete", row });
      }
    }
    const base = this._orderBase();
    for (let i = 0; i < kept.length; i++) {
      const row = kept[i];
      const content =
        typeof row.body.haxToContent === "function"
          ? await row.body.haxToContent()
          : "";
      const record = {
        title: row.title.trim(),
        order: base + i,
        metadata: Object.assign(
          {},
          row.original && row.original.metadata ? row.original.metadata : {},
          {
            region: this.name,
            visibility: row.visibility,
            page: row.visibility === "everywhere" ? null : row.page,
          },
        ),
        content,
      };
      if (row.isNew) {
        writes.push({ op: "create", row, record });
        continue;
      }
      const original = row.original;
      const om = original.metadata || {};
      if (
        record.title !== original.title ||
        record.order !== original.order ||
        record.metadata.visibility !== om.visibility ||
        record.metadata.page !== (om.page === undefined ? null : om.page) ||
        content !== row.originalContent
      ) {
        writes.push({ op: "save", row, record });
      }
    }
    return writes;
  }

  // records of this region the page does not show keep their order
  _orderBase() {
    const records = Array.isArray(store.regionRecords)
      ? toJS(store.regionRecords)
      : [];
    const shown = new Set(
      this._rows.filter((row) => !row.isNew).map((row) => row.key),
    );
    let base = 0;
    records.forEach((record) => {
      if (
        record &&
        record.metadata &&
        record.metadata.region === this.name &&
        !shown.has(record.id) &&
        Number.isInteger(record.order)
      ) {
        base = Math.max(base, record.order + 1);
      }
    });
    return base;
  }

  async _send(write) {
    const name =
      write.op === "delete"
        ? "@site/deleteEntityRecord"
        : write.op === "create"
          ? "@site/createEntityRecord"
          : "@site/saveEntityRecord";
    const params = Object.assign(
      { type: "region" },
      write.op === "create" ? {} : { key: write.row.key },
      write.record || {},
    );
    const response = await MicroFrontendRegistry.call(name, params);
    const ok =
      response &&
      (response.status === 200 || response.status === 201) &&
      response.data;
    if (!ok) {
      // a refusal comes back as { status, message } (the registry reads
      // the route's { status, data: { message, reason } })
      const reason =
        response && typeof response.message === "string" && response.message
          ? response.message
          : String((response && response.status) || "");
      throw new Error(reason);
    }
    return response.data;
  }

  // the demo keeps the changes in this browser's copy of the records
  _keepInDemo(writes) {
    let records = Array.isArray(store.regionRecords)
      ? toJS(store.regionRecords)
      : [];
    writes.forEach((write) => {
      if (write.op === "delete") {
        records = records.filter((record) => record.id !== write.row.key);
        return;
      }
      const id =
        write.op === "create"
          ? `region-demo-${globalThis.crypto.randomUUID()}`
          : write.row.key;
      const next = Object.assign(
        { id, location: `regions/${id}.html` },
        write.record,
      );
      const at = records.findIndex((record) => record.id === id);
      if (at === -1) {
        records.push(next);
      } else {
        records[at] = next;
      }
    });
    store.regionRecords = records;
  }

  async _save() {
    if (this._saving) {
      return;
    }
    const kept = this._rows.filter((row) => !row.removed);
    if (kept.some((row) => row.title.trim() === "")) {
      this._error = this.t.nameRequired;
      return;
    }
    this._error = "";
    this._saving = true;
    try {
      const writes = await this._changes();
      if (globalThis.HAXCMSContext === "demo") {
        this._keepInDemo(writes);
        store.toast(this._say(this.t.demoSaved), 3000, { hat: "construction" });
      } else {
        for (const write of writes) {
          await this._send(write);
        }
        await store.loadRegionRecords(true);
        store.toast(this._say(this.t.saved), 3000, { hat: "construction" });
      }
      store.playSound("success");
      this._close(true);
    } catch (e) {
      this._error = this._say(this.t.saveFailed).replace(
        "{reason}",
        e && e.message ? e.message : "",
      );
      store.playSound("error");
    } finally {
      this._saving = false;
    }
  }

  _cancel() {
    store.playSound("click");
    this._close(false);
  }

  _close(saved) {
    // give HAX back the page body, edit mode and tray as they were
    this._showBlocks(false);
    const before = this.__haxBefore || {};
    HAXStore.editMode = !!before.editMode;
    const ours = new Set(this._rows.map((row) => row.body));
    if (Array.isArray(HAXStore.haxBodies)) {
      HAXStore.haxBodies = HAXStore.haxBodies.filter((b) => !ours.has(b));
    }
    HAXStore.activeHaxBody = before.body || null;
    if (HAXStore.activeNode && ours.has(HAXStore.activeNode.parentNode)) {
      HAXStore.activeNode = null;
    }
    if (store.regionEditing === this.name) {
      store.regionEditing = null;
    }
    this.dispatchEvent(
      new CustomEvent("site-region-editor-closed", {
        bubbles: true,
        composed: true,
        detail: { saved },
      }),
    );
  }

  _visibilityOptions() {
    return {
      everywhere: this.t.everywhere,
      pageAndChildren: this.t.pageAndChildren,
      page: this.t.page,
    };
  }

  render() {
    const rows = this._rows.filter((row) => !row.removed);
    return html`
      <div
        class="bar"
        role="toolbar"
        aria-label="${this._say(this.t.editingRegion)}"
      >
        <h2>${this._say(this.t.editingRegion)}</h2>
        <button
          class="hax-ui-btn"
          data-testid="site-region-editor-blocks"
          @click="${this._toggleBlocks}"
          ?disabled="${this._saving}"
        >
          <simple-icon-lite
            icon="hax:add-brick"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.blocks}
        </button>
        <button
          class="hax-ui-btn"
          data-testid="site-region-editor-add"
          @click="${this._add}"
          ?disabled="${this._saving}"
        >
          <simple-icon-lite icon="add" aria-hidden="true"></simple-icon-lite
          >${this._say(this.t.add)}
        </button>
        <button
          class="hax-ui-btn ghost"
          data-testid="site-region-editor-cancel"
          @click="${this._cancel}"
          ?disabled="${this._saving}"
        >
          <simple-icon-lite icon="close" aria-hidden="true"></simple-icon-lite
          >${this.t.cancel}
        </button>
        <button
          class="hax-ui-btn primary"
          data-testid="site-region-editor-save"
          @click="${this._save}"
          ?disabled="${this._saving}"
        >
          <simple-icon-lite icon="check" aria-hidden="true"></simple-icon-lite
          >${this._saving ? this.t.saving : this.t.save}
        </button>
      </div>
      ${
        this._error
          ? html`<p
              class="hax-ui-message message"
              data-tone="danger"
              role="alert"
            >
              ${this._error}
            </p>`
          : ""
      }
      ${
        rows.length === 0
          ? html`<p class="hax-ui-empty">${this.t.empty}</p>`
          : ""
      }
      ${repeat(
        rows,
        (row) => row.key,
        (row, index) => html`
          <section class="record" data-region-entity="${row.key}">
            <div class="bar">
              <simple-fields-field
                class="hax-ui-simple-field compact"
                type="textfield"
                label="${this.t.recordTitle}"
                required
                .value="${row.title}"
                @value-changed="${(e) =>
                  this._rowChanged(row, "title", String(e.detail.value || ""))}"
              ></simple-fields-field>
              <simple-fields-field
                class="hax-ui-simple-field compact"
                type="select"
                label="${this.t.visibility}"
                .options="${this._visibilityOptions()}"
                .value="${row.visibility}"
                ?disabled="${!this.pageId}"
                @value-changed="${(e) =>
                  e.detail.value &&
                  this._rowChanged(row, "visibility", e.detail.value)}"
              ></simple-fields-field>
              <button
                class="hax-ui-icon-btn"
                aria-label="${this.t.moveUp}"
                title="${this.t.moveUp}"
                ?disabled="${index === 0 || this._saving}"
                @click="${() => this._move(index, -1)}"
              >
                <simple-icon-lite icon="arrow-upward"></simple-icon-lite>
              </button>
              <button
                class="hax-ui-icon-btn"
                aria-label="${this.t.moveDown}"
                title="${this.t.moveDown}"
                ?disabled="${index === rows.length - 1 || this._saving}"
                @click="${() => this._move(index, 1)}"
              >
                <simple-icon-lite icon="arrow-downward"></simple-icon-lite>
              </button>
              <button
                class="hax-ui-btn danger"
                ?disabled="${this._saving}"
                @click="${() => this._remove(row)}"
              >
                <simple-icon-lite
                  icon="delete"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.remove}
              </button>
            </div>
            <slot name="record-${row.key}"></slot>
          </section>
        `,
      )}
    `;
  }
}

globalThis.customElements.define(SiteRegionEditor.tag, SiteRegionEditor);
