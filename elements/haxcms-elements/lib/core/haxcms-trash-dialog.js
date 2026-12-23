/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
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

/**
 * `haxcms-trash-dialog`
 * Content › Trash: the pages deleted from this site in the last 30 days
 * (haxtheweb/issues#3466). Each can be put back where it was, or deleted for
 * good; the whole trash can be emptied. Deleted pages live outside the
 * served site, so they are not published or exported while they wait here.
 *
 * Calls @site/listTrash, @site/restoreTrashItem, @site/purgeTrashItem and
 * @site/emptyTrash. After a restore the site is loaded again from source
 * (haxcms-trigger-update) so the menu and Structure show the page.
 * @element haxcms-trash-dialog
 */
class HAXCMSTrashDialog extends HAXCMSI18NMixin(LitElement) {
  static get tag() {
    return "haxcms-trash-dialog";
  }

  static get properties() {
    return {
      /** set by the site admin dialog before it connects */
      inShell: { type: Boolean, reflect: true, attribute: "in-shell" },
      entries: { type: Array },
      loading: { type: Boolean, reflect: true },
      /** the entry id a request is running for, or "all" */
      busy: { type: String },
      _error: { state: true },
    };
  }

  constructor() {
    super();
    this.inShell = false;
    this.entries = [];
    this.loading = false;
    this.busy = "";
    this._error = "";
    this.t = this.t || {};
    this.t = {
      ...this.t,
      trash: "Trash",
      trashIntro:
        "Pages deleted from this site in the last 30 days. They are not published or exported while they are here.",
      trashLoading: "Loading the trash…",
      trashEmpty: "The trash is empty.",
      trashLoadFailed: "The trash could not be loaded.",
      trashRetry: "Try again",
      trashRestore: "Restore",
      trashRestoreLabel: "Restore {title}",
      trashRestored: "Page restored: {title}",
      trashRestoreFailed: "{title} could not be restored.",
      trashDeleteForever: "Delete permanently",
      trashDeleteForeverLabel: "Delete permanently: {title}",
      trashDeleteForeverTitle: "Delete this page permanently?",
      trashDeleteForeverMessage:
        "{title} will be removed for good. This can't be undone.",
      trashDeleted: "Page deleted: {title}",
      trashDeleteFailed: "{title} could not be deleted.",
      trashEmptyAll: "Empty trash",
      trashEmptyTitle: "Empty the trash?",
      trashEmptyMessage:
        "{count} pages will be removed for good. This can't be undone.",
      trashEmptied: "The trash is empty",
      trashEmptyFailed: "The trash could not be emptied.",
      trashDeletedOn: "Deleted {date}",
      trashDeletedOnBy: "Deleted {date} by {user}",
      trashFromOutline: "in Structure",
      trashUntitled: "Untitled page",
      trashCancel: "Cancel",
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
        .head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--ddd-spacing-3, 12px);
          margin-bottom: var(--ddd-spacing-4, 16px);
        }
        .head p {
          margin: 0;
          flex: 1 1 280px;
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
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
          overflow-wrap: anywhere;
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
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this.load();
  }

  async _call(operation, params = {}) {
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.has !== "function" ||
      !MicroFrontendRegistry.has(operation)
    ) {
      return null;
    }
    const response = await MicroFrontendRegistry.call(
      operation,
      params,
      null,
      null,
    );
    const status =
      response && response.status !== undefined
        ? parseInt(response.status, 10)
        : 0;
    if (status !== 0 && status !== 200) {
      return null;
    }
    return response && response.data ? response.data : null;
  }

  /** read the trash from the backend */
  async load() {
    this.loading = true;
    this._error = "";
    try {
      const data = await this._call("@site/listTrash");
      if (data && Array.isArray(data.items)) {
        this.entries = data.items;
      } else {
        this.entries = [];
        this._error = this.t.trashLoadFailed;
      }
    } catch {
      this.entries = [];
      this._error = this.t.trashLoadFailed;
    }
    this.loading = false;
  }

  _title(entry) {
    return entry && entry.title ? entry.title : this.t.trashUntitled;
  }

  _say(message, tone = "") {
    store.toast(message, 4000, tone ? { tone: tone } : {});
  }

  async _restore(entry) {
    const title = this._title(entry);
    this.busy = entry.id;
    let ok = false;
    try {
      ok = !!(await this._call("@site/restoreTrashItem", {
        trashId: entry.id,
      }));
    } catch {
      ok = false;
    }
    this.busy = "";
    if (!ok) {
      this._say(
        this.t.trashRestoreFailed.replace("{title}", () => title),
        "danger",
      );
      store.playSound("error");
      return;
    }
    this._say(this.t.trashRestored.replace("{title}", () => title));
    store.playSound("success");
    const position = this.entries.findIndex((e) => e.id === entry.id);
    // the menu, Structure and the page list read the site again from source
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-trigger-update", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
    await this.load();
    await this._focusRow(position);
  }

  /**
   * The row that was acted on is gone: focus the one that took its place,
   * else the last, else the text that says the trash is empty.
   */
  async _focusRow(position) {
    await this.updateComplete;
    const buttons = this.shadowRoot.querySelectorAll(
      "[data-trash-id] .actions button:first-child",
    );
    const target =
      buttons[Math.min(Math.max(position, 0), buttons.length - 1)] ||
      this.shadowRoot.querySelector(".hax-ui-empty");
    if (target) {
      target.focus();
    }
  }

  async _purge(entry) {
    const title = this._title(entry);
    const confirmed = await adminConfirm({
      title: this.t.trashDeleteForeverTitle,
      message: this.t.trashDeleteForeverMessage.replace("{title}", () => title),
      confirmLabel: this.t.trashDeleteForever,
      cancelLabel: this.t.trashCancel,
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    const position = this.entries.findIndex((e) => e.id === entry.id);
    this.busy = entry.id;
    let ok = false;
    try {
      ok = !!(await this._call("@site/purgeTrashItem", { trashId: entry.id }));
    } catch {
      ok = false;
    }
    this.busy = "";
    this._say(
      (ok ? this.t.trashDeleted : this.t.trashDeleteFailed).replace(
        "{title}",
        () => title,
      ),
      ok ? "" : "danger",
    );
    await this.load();
    await this._focusRow(position);
  }

  async _emptyAll() {
    const count = this.entries.length;
    const confirmed = await adminConfirm({
      title: this.t.trashEmptyTitle,
      message: this.t.trashEmptyMessage.replace("{count}", () => count),
      confirmLabel: this.t.trashEmptyAll,
      cancelLabel: this.t.trashCancel,
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    this.busy = "all";
    let ok = false;
    try {
      ok = !!(await this._call("@site/emptyTrash"));
    } catch {
      ok = false;
    }
    this.busy = "";
    this._say(
      ok ? this.t.trashEmptied : this.t.trashEmptyFailed,
      ok ? "" : "danger",
    );
    await this.load();
    await this._focusRow(0);
  }

  _when(seconds) {
    const date = new Date((parseInt(seconds, 10) || 0) * 1000);
    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
    } catch {
      return date.toLocaleString();
    }
  }

  _meta(entry) {
    const date = this._when(entry.deletedAt);
    let text = entry.deletedBy
      ? this.t.trashDeletedOnBy
          .replace("{date}", () => date)
          .replace("{user}", () => entry.deletedBy)
      : this.t.trashDeletedOn.replace("{date}", () => date);
    if (entry.via === "saveOutline") {
      text += " " + this.t.trashFromOutline;
    }
    if (entry.slug) {
      text += " · /" + entry.slug;
    }
    return text;
  }

  _renderEntry(entry) {
    const title = this._title(entry);
    const disabled = this.busy !== "";
    return html`<li data-trash-id="${entry.id}">
      <div class="what">
        <span class="title">${title}</span>
        <span class="meta">${this._meta(entry)}</span>
      </div>
      <div class="actions">
        <button
          type="button"
          class="hax-ui-btn"
          data-testid="haxcms-trash-dialog-restore"
          ?disabled="${disabled}"
          aria-label="${this.t.trashRestoreLabel.replace(
            "{title}",
            () => title,
          )}"
          @click="${() => this._restore(entry)}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.history}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.trashRestore}
        </button>
        <button
          type="button"
          class="hax-ui-btn danger"
          ?disabled="${disabled}"
          aria-label="${this.t.trashDeleteForeverLabel.replace(
            "{title}",
            () => title,
          )}"
          @click="${() => this._purge(entry)}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.delete}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.trashDeleteForever}
        </button>
      </div>
    </li>`;
  }

  render() {
    if (this.loading && this.entries.length === 0) {
      return html`<p class="hax-ui-note" role="status">
        ${this.t.trashLoading}
      </p>`;
    }
    if (this._error) {
      return html`<div class="hax-ui-empty">
        <p class="hax-ui-note" role="alert">${this._error}</p>
        <button type="button" class="hax-ui-btn" @click="${this.load}">
          ${this.t.trashRetry}
        </button>
      </div>`;
    }
    return html`<div class="head">
        <p class="hax-ui-note">${this.t.trashIntro}</p>
        ${
          this.entries.length
            ? html`<button
                type="button"
                class="hax-ui-btn danger"
                ?disabled="${this.busy !== ""}"
                @click="${this._emptyAll}"
              >
                <simple-icon-lite
                  icon="${HaxUiAdminIcons.delete}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${this.t.trashEmptyAll}
              </button>`
            : nothing
        }
      </div>
      ${
        this.entries.length
          ? html`<ul aria-label="${this.t.trash}">
              ${this.entries.map((entry) => this._renderEntry(entry))}
            </ul>`
          : html`<p class="hax-ui-empty" tabindex="-1">${this.t.trashEmpty}</p>`
      }`;
  }
}

globalThis.customElements.define(HAXCMSTrashDialog.tag, HAXCMSTrashDialog);
export { HAXCMSTrashDialog };
