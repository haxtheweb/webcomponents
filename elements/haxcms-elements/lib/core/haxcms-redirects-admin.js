/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { toJS } from "mobx";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
  HaxUiAdminSimpleFields,
  HaxUiAdminSidePanelFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { store } from "./haxcms-site-store.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./utils/haxcms-site-api-registry.js";
import { HAXCMSI18NMixin } from "./utils/HAXCMSI18NMixin.js";
import {
  isRedirectUrl,
  keepsOldAddresses,
  redirectPath,
} from "./utils/site-redirects.js";
import { adminConfirm } from "./admin/haxcms-admin-confirm.js";
import { renderAdminSchemaField } from "./admin/haxcms-admin-schema-field.js";

/**
 * `haxcms-redirects-admin`
 * Details › Redirects: old addresses that lead visitors to a page
 * (haxtheweb/issues#3580). HAX adds one when a published page's address
 * changes; people can add their own, delete one, clear the automatic ones
 * and turn recording off.
 * @element haxcms-redirects-admin
 */
class HAXCMSRedirectsAdmin extends HAXCMSI18NMixin(LitElement) {
  static get tag() {
    return "haxcms-redirects-admin";
  }

  static get properties() {
    return {
      /** set by the site admin dialog before it connects */
      inShell: { type: Boolean, reflect: true, attribute: "in-shell" },
      redirects: { type: Array },
      recording: { type: Boolean },
      loading: { type: Boolean, reflect: true },
      busy: { type: Boolean },
      _error: { state: true },
      _search: { state: true },
      _source: { state: true },
      _adding: { state: true },
      _draft: { state: true },
      _problem: { state: true },
    };
  }

  constructor() {
    super();
    this.inShell = false;
    this.redirects = [];
    this.recording = true;
    this.loading = false;
    this.busy = false;
    this._error = "";
    this._search = "";
    this._source = "all";
    this._adding = false;
    this._draft = this._newDraft();
    this._problem = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      redirects: "Redirects",
      redirectsLoading: "Loading redirects…",
      redirectsLoadFailed: "The redirects could not be loaded.",
      redirectsRetry: "Try again",
      redirectsKeep: "Keep old page addresses working",
      redirectsKeepHelp:
        "When a published page's address changes, HAX adds a redirect here so old links still reach it. Turning this off keeps the redirects below.",
      redirectsPrivate:
        "This site is private, so address changes aren't recorded. Recording starts when it is public.",
      redirectsOn: "New address changes will be recorded",
      redirectsOff: "New address changes won't be recorded",
      redirectsAdd: "Add a redirect",
      redirectsAddTitle: "Add a redirect",
      redirectsFrom: "Old address",
      redirectsFromHelp:
        "The part after your site's address, such as old/lesson-one. You can paste a whole link from this site.",
      redirectsTo: "Leads to",
      redirectsToPage: "A page on this site",
      redirectsToUrl: "Another website",
      redirectsPage: "Page",
      redirectsPagePick: "Choose a page",
      redirectsUrl: "Web address",
      redirectsUrlHelp: "Starts with https:// or http://",
      redirectsSave: "Add redirect",
      redirectsCancel: "Cancel",
      redirectsBadFrom:
        "Enter an address a page could have, without ?, # or quotes. It can't start with files, a dot or an underscore.",
      redirectsOtherSite:
        "That link is on another website. Enter an address on this one.",
      redirectsPageHere:
        "“{title}” has this address now. Visitors reach it, so a redirect would never be used.",
      redirectsAlready: "This address already has a redirect. Delete it first.",
      redirectsPageTookIt:
        "A page has this address now. Visitors reach it, so a redirect would never be used.",
      redirectsNoPage: "Choose the page this address leads to.",
      redirectsBadUrl:
        "Enter a full web address that starts with https:// or http://.",
      redirectsLoop:
        "That would lead visitors in a circle, back to the old address.",
      redirectsFull:
        "This site has as many redirects as it can hold. Delete some first.",
      redirectsAdded: "Redirect added: /{from}",
      redirectsSaveFailed: "The redirects could not be saved.",
      redirectsSearch: "Search redirects",
      redirectsShow: "Show",
      redirectsAll: "All ({count})",
      redirectsAuto: "Automatic",
      redirectsManual: "Set by hand",
      redirectsImport: "Imported",
      redirectsCount: "{source} ({count})",
      redirectsClear: "Clear automatic redirects",
      redirectsClearTitle: "Clear {count} automatic redirects?",
      redirectsClearTitleOne: "Clear 1 automatic redirect?",
      redirectsClearMessage:
        "Links to those old addresses will show the lost page. Redirects set by hand or imported stay. This can't be undone.",
      redirectsClearConfirm: "Clear automatic redirects",
      redirectsCleared: "Automatic redirects cleared",
      redirectsDelete: "Delete",
      redirectsDeleteLabel: "Delete the redirect from /{from}",
      redirectsDeleteTitle: "Delete this redirect?",
      redirectsDeleteMessage:
        "Links to /{from} will show the lost page. This can't be undone.",
      redirectsDeleteQuiet:
        "/{from} isn't in use as a redirect right now, so nothing changes for visitors. This can't be undone.",
      redirectsDeleted: "Redirect deleted: /{from}",
      redirectsLeads: "leads to",
      redirectsHeld: "Not used: “{title}” has this address now",
      redirectsUnpublished: "Paused: “{title}” isn't published",
      redirectsGone: "Leads nowhere: its page was deleted",
      redirectsNone:
        "No redirects yet. HAX adds one when a published page's address changes.",
      redirectsNoneOff: "No redirects yet.",
      redirectsNoMatch: "No redirects match.",
      redirectsUntitled: "Untitled page",
    };
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      ...HaxUiAdminSimpleFields,
      ...HaxUiAdminSidePanelFields,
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
        .keep {
          max-width: 720px;
          margin: 0 0 var(--ddd-spacing-5, 20px);
        }
        .keep .hax-ui-note {
          margin: var(--ddd-spacing-2, 8px) 0 0;
        }
        simple-fields.hax-ui-side-panel {
          --hax-ui-field-label-width-compact: 240px;
        }
        .tools {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px) var(--ddd-spacing-3, 12px);
          margin: 0 0 var(--ddd-spacing-3, 12px);
        }
        .tools .search {
          flex: 1 1 200px;
          max-width: 360px;
        }
        .tools .show {
          flex: 0 1 200px;
          min-width: 160px;
        }
        .tools .end {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-2, 8px);
          margin-inline-start: auto;
        }
        .tools simple-fields-field {
          margin: 0;
        }
        .search::part(label),
        .show::part(label) {
          display: none;
        }
        .search::part(field-main-inner) {
          flex: 1 1 auto;
        }
        .search-icon {
          --simple-icon-width: var(--ddd-icon-3xs);
          --simple-icon-height: var(--ddd-icon-3xs);
          margin-inline-start: var(--ddd-spacing-2);
          color: var(--hax-ui-text-muted);
          flex: 0 0 auto;
        }
        .hax-ui-btn simple-icon-lite {
          --simple-icon-width: 18px;
          --simple-icon-height: 18px;
        }
        form {
          max-width: 720px;
          box-sizing: border-box;
          margin: 0 0 var(--ddd-spacing-5, 20px);
          padding: var(--ddd-spacing-4, 16px);
          border: var(--ddd-border-size-xs, 1px) solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          container-type: inline-size;
        }
        form h3 {
          margin: 0 0 var(--ddd-spacing-2, 8px);
          font-size: var(--hax-ui-admin-font-size-lg, 18px);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .problem {
          display: flex;
          gap: var(--ddd-spacing-2, 8px);
          margin: var(--ddd-spacing-3, 12px) 0 0;
          color: var(--hax-ui-danger);
        }
        .problem simple-icon-lite,
        .state simple-icon-lite,
        .source simple-icon-lite {
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
          flex: none;
        }
        .form-actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-2, 8px);
          justify-content: flex-end;
          margin-top: var(--ddd-spacing-4, 16px);
        }
        ul {
          list-style: none;
          margin: 0;
          padding: 0;
          border-top: var(--ddd-border-size-xs, 1px) solid var(--hax-ui-line);
        }
        li {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px) var(--ddd-spacing-3, 12px);
          padding: var(--ddd-spacing-3, 12px) 0;
          border-bottom: var(--ddd-border-size-xs, 1px) solid var(--hax-ui-line);
        }
        .what {
          flex: 1 1 240px;
          min-width: 0;
        }
        .from {
          display: block;
          font-weight: var(--ddd-font-weight-bold, 700);
          overflow-wrap: anywhere;
        }
        .to {
          display: block;
          margin-top: var(--ddd-spacing-1, 4px);
          overflow-wrap: anywhere;
        }
        .to .path {
          color: var(--hax-ui-text-muted);
        }
        .state {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          margin-top: var(--ddd-spacing-1, 4px);
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .source {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          flex: 0 0 120px;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        @container (max-width: 480px) {
          form simple-fields.hax-ui-side-panel {
            --hax-ui-field-label-width-compact: var(--ddd-spacing-28, 112px);
          }
        }
        @media (max-width: 640px) {
          form {
            padding: var(--ddd-spacing-3, 12px) var(--ddd-spacing-1, 4px);
          }
          form h3 {
            padding-inline: var(--hax-ui-gap-md);
          }
          .form-actions,
          .problem {
            padding-inline: var(--hax-ui-gap-md);
          }
          .tools .primary {
            order: -1;
          }
          simple-fields.hax-ui-side-panel {
            --hax-ui-field-label-width-compact: 160px;
          }
          .tools .search,
          .tools .show,
          .tools .end {
            flex: 1 1 100%;
            max-width: none;
            margin-inline-start: 0;
          }
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this.load();
  }

  _newDraft() {
    return { from: "", to: "page", item: "", url: "" };
  }

  /** the answer's data, or { reason } when it was refused */
  async _call(operation, params = {}, query = null) {
    await waitForHAXCMSSiteApiRegistryReady();
    if (!MicroFrontendRegistry.has(operation)) {
      return null;
    }
    const response = await MicroFrontendRegistry.call(
      operation,
      params,
      null,
      null,
      query ? `?${new URLSearchParams(query)}` : "",
    );
    const status = parseInt(response?.status ?? 0, 10);
    return status === 200
      ? (response.data ?? null)
      : { reason: response?.body?.data?.reason ?? "" };
  }

  _take(data) {
    if (!data || !Array.isArray(data.redirects)) {
      return false;
    }
    this.redirects = data.redirects;
    this.recording = data.recording !== false;
    return true;
  }

  async load() {
    this.loading = true;
    this._error = "";
    try {
      if (!this._take(await this._call("@site/listRedirects"))) {
        this._error = this.t.redirectsLoadFailed;
      }
    } catch {
      this._error = this.t.redirectsLoadFailed;
    }
    this.loading = false;
  }

  _say(ok, message) {
    store.toast(
      ok ? message : this.t.redirectsSaveFailed,
      4000,
      ok ? {} : { tone: "danger" },
    );
    store.playSound(ok ? "success" : "error");
  }

  /**
   * Run a change; every one answers with the whole list.
   * @returns {Promise<{ok: boolean, reason: string}>}
   */
  async _change(message, operation, params, query) {
    this.busy = true;
    let answer = null;
    try {
      answer = await this._call(operation, params, query);
    } catch {
      answer = null;
    }
    this.busy = false;
    const ok = this._take(answer);
    // the form shows why it was refused; anything else is said in a toast
    const reason =
      operation === "@site/addRedirect" && this._reasons()[answer?.reason]
        ? answer.reason
        : "";
    if (!reason) {
      this._say(ok, message);
    }
    return { ok, reason };
  }

  /** what to say for each refusal of the site API a person can act on */
  _reasons() {
    return {
      "invalid-redirects": this.t.redirectsBadFrom,
      "unknown-page": this.t.redirectsNoPage,
      "page-has-address": this.t.redirectsPageTookIt,
      "redirect-exists": this.t.redirectsAlready,
      "redirect-loop": this.t.redirectsLoop,
      "too-many-redirects": this.t.redirectsFull,
    };
  }

  /** the switch is a site setting, so site.json is read again after it */
  async _record(recording) {
    const was = this.recording;
    this.recording = recording;
    this.busy = true;
    let answer = null;
    try {
      answer = await this._call("@site/updateSiteSettings", {
        settings: { recordRedirects: recording },
      });
    } catch {
      answer = null;
    }
    this.busy = false;
    const ok = !!answer?.settings;
    if (ok) {
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-trigger-update", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );
    } else {
      this.recording = was;
    }
    this._say(ok, recording ? this.t.redirectsOn : this.t.redirectsOff);
  }

  _pages() {
    return Array.isArray(store.manifest?.items)
      ? toJS(store.manifest.items)
      : [];
  }

  /** pages as the menu has them, each with how deep it sits */
  _outline() {
    const pages = this._pages();
    const known = new Set(pages.map((p) => p.id));
    const out = [];
    const seen = new Set();
    const walk = (parent, depth) =>
      pages
        .filter((p) =>
          parent === null
            ? !p.parent || !known.has(p.parent)
            : p.parent === parent,
        )
        .sort((a, b) => a.order - b.order)
        .forEach((page) => {
          if (!seen.has(page.id)) {
            seen.add(page.id);
            out.push({ page, depth });
            walk(page.id, depth + 1);
          }
        });
    walk(null, 0);
    return out;
  }

  _title(page) {
    return page?.title || this.t.redirectsUntitled;
  }

  _isPrivate() {
    // on, and still not kept: the site is private
    return !keepsOldAddresses({
      metadata: {
        site: {
          settings: {
            private: store.manifest?.metadata?.site?.settings?.private,
          },
        },
      },
    });
  }

  /** where a redirect leads now, and why when it leads nowhere */
  _look(entry, pages) {
    const held = pages.find((p) => redirectPath(p.slug) === entry.from);
    const page =
      entry.url === undefined
        ? pages.find((p) => String(p.id) === entry.item) || null
        : null;
    let state = "";
    if (held) {
      state = this.t.redirectsHeld.replace("{title}", () => this._title(held));
    } else if (entry.url === undefined && !page) {
      state = this.t.redirectsGone;
    } else if (page && page.metadata?.published === false) {
      state = this.t.redirectsUnpublished.replace("{title}", () =>
        this._title(page),
      );
    }
    return { page, state };
  }

  _sourceLabel(source) {
    return {
      auto: this.t.redirectsAuto,
      manual: this.t.redirectsManual,
      import: this.t.redirectsImport,
    }[source];
  }

  _sourceIcon(source) {
    return {
      auto: HaxUiAdminIcons.refresh,
      manual: HaxUiAdminIcons.edit,
      import: HaxUiAdminIcons.upload,
    }[source];
  }

  _openAdd() {
    this._draft = this._newDraft();
    // the form is built fresh, empty
    this.__adminSchemaFields = null;
    this._problem = null;
    this._adding = true;
  }

  async _closeAdd() {
    this._adding = false;
    this._problem = null;
    await this.updateComplete;
    this.shadowRoot.querySelector("[data-testid$='-add']")?.focus();
  }

  /** what was typed as an address on this site, or the reason it isn't one */
  _readFrom(value) {
    let text = String(value || "").trim();
    if (/^https?:\/\//i.test(text)) {
      const base = new URL("./", globalThis.document.baseURI);
      let link = null;
      try {
        link = new URL(text);
      } catch {
        return { problem: this.t.redirectsBadFrom };
      }
      if (link.host !== base.host || !link.pathname.startsWith(base.pathname)) {
        return { problem: this.t.redirectsOtherSite };
      }
      text = link.pathname.slice(base.pathname.length);
      try {
        text = decodeURIComponent(text);
      } catch {
        // kept as it was sent
      }
    }
    const from = redirectPath(text.trim());
    return from === null ? { problem: this.t.redirectsBadFrom } : { from };
  }

  _check() {
    const { from, problem } = this._readFrom(this._draft.from);
    if (problem) {
      return { problem, field: "from" };
    }
    const held = this._pages().find((p) => redirectPath(p.slug) === from);
    if (held) {
      return {
        problem: this.t.redirectsPageHere.replace("{title}", () =>
          this._title(held),
        ),
        field: "from",
      };
    }
    if (this.redirects.some((r) => r.from === from)) {
      return { problem: this.t.redirectsAlready, field: "from" };
    }
    if (this._draft.to === "url") {
      const url = this._draft.url.trim();
      return isRedirectUrl(url)
        ? { params: { from, url } }
        : { problem: this.t.redirectsBadUrl, field: "url" };
    }
    const picked = this._outline()[parseInt(this._draft.item, 10) - 1];
    return picked
      ? { params: { from, item: String(picked.page.id) } }
      : { problem: this.t.redirectsNoPage, field: "item" };
  }

  async _add(e) {
    e.preventDefault();
    const { params, problem, field } = this._check();
    this._problem = problem ? { problem, field } : null;
    if (problem) {
      this._focusField(field);
      return;
    }
    const { ok, reason } = await this._change(
      this.t.redirectsAdded.replace("{from}", () => params.from),
      "@site/addRedirect",
      params,
    );
    if (ok) {
      this._search = "";
      this._source = "all";
      await this._closeAdd();
    } else if (reason) {
      this._problem = { problem: this._reasons()[reason], field: "from" };
      this._focusField("from");
    }
  }

  async _delete(entry, quiet) {
    const say = (text) => text.replace("{from}", () => entry.from);
    const confirmed = await adminConfirm({
      title: this.t.redirectsDeleteTitle,
      message: say(
        quiet ? this.t.redirectsDeleteQuiet : this.t.redirectsDeleteMessage,
      ),
      confirmLabel: this.t.redirectsDelete,
      cancelLabel: this.t.redirectsCancel,
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    const at = this._shown().findIndex((r) => r.from === entry.from);
    await this._change(
      say(this.t.redirectsDeleted),
      "@site/deleteRedirects",
      {},
      { from: entry.from },
    );
    await this.updateComplete;
    const buttons = this.shadowRoot.querySelectorAll("li button");
    (
      buttons[Math.min(at, buttons.length - 1)] ||
      this.shadowRoot.querySelector(".hax-ui-empty")
    )?.focus();
  }

  async _clear(count) {
    const confirmed = await adminConfirm({
      title: (count === 1
        ? this.t.redirectsClearTitleOne
        : this.t.redirectsClearTitle
      ).replace("{count}", () => count),
      message: this.t.redirectsClearMessage,
      confirmLabel: this.t.redirectsClearConfirm,
      cancelLabel: this.t.redirectsCancel,
      danger: true,
    });
    if (!confirmed) {
      return;
    }
    await this._change(
      this.t.redirectsCleared,
      "@site/deleteRedirects",
      {},
      { source: "auto" },
    );
    this._source = "all";
    await this.updateComplete;
    this.shadowRoot.querySelector("[data-testid$='-add']")?.focus();
  }

  /** newest first, held to the search and the source picked */
  _shown() {
    const pages = this._pages();
    const query = this._search.trim().toLowerCase();
    return this.redirects
      .slice()
      .reverse()
      .filter((r) => this._source === "all" || r.source === this._source)
      .filter((r) => {
        const page = pages.find((p) => String(p.id) === r.item);
        return `/${r.from} ${r.url || ""} ${page?.title || ""} /${page?.slug || ""}`
          .toLowerCase()
          .includes(query);
      });
  }

  _renderForm() {
    // a select sorts its choices by key, so the keys carry the menu's order
    const outline = this._outline();
    const key = (i) => String(i + 1).padStart(5, "0");
    const set = (key, value) => {
      this._draft = { ...this._draft, [key]: value };
    };
    const field = (schema) =>
      renderAdminSchemaField(this, schema, this._draft[schema.property], set);
    return html`<form
      novalidate
      aria-labelledby="add-title"
      @submit="${this._add}"
      @keydown="${(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          this._closeAdd();
        }
      }}"
    >
      <h3 id="add-title">${this.t.redirectsAddTitle}</h3>
      ${field({
        property: "from",
        title: this.t.redirectsFrom,
        description: this.t.redirectsFromHelp,
        inputMethod: "textfield",
      })}
      ${field({
        property: "to",
        title: this.t.redirectsTo,
        inputMethod: "select",
        options: {
          page: this.t.redirectsToPage,
          url: this.t.redirectsToUrl,
        },
      })}
      ${
        this._draft.to === "url"
          ? field({
              property: "url",
              title: this.t.redirectsUrl,
              description: this.t.redirectsUrlHelp,
              inputMethod: "textfield",
            })
          : field({
              property: "item",
              title: this.t.redirectsPage,
              inputMethod: "select",
              options: {
                "": this.t.redirectsPagePick,
                ...Object.fromEntries(
                  outline.map(({ page, depth }, i) => [
                    key(i),
                    "— ".repeat(depth) + this._title(page),
                  ]),
                ),
              },
            })
      }
      <div role="alert">
        ${
          this._problem
            ? html`<p class="problem">
                <simple-icon-lite
                  icon="${HaxUiAdminIcons.warning}"
                  aria-hidden="true"
                ></simple-icon-lite>
                <span>${this._problem.problem}</span>
              </p>`
            : nothing
        }
      </div>
      <div class="form-actions">
        <button type="button" class="hax-ui-btn" @click="${this._closeAdd}">
          ${this.t.redirectsCancel}
        </button>
        <button
          type="submit"
          class="hax-ui-btn primary"
          data-testid="haxcms-redirects-admin-save"
          ?disabled="${this.busy}"
        >
          ${this.t.redirectsSave}
        </button>
      </div>
    </form>`;
  }

  _renderEntry(entry, pages) {
    const { page, state } = this._look(entry, pages);
    return html`<li data-from="${entry.from}">
      <div class="what">
        <span class="from">/${entry.from}</span>
        ${
          page || entry.url
            ? html`<span class="to"
                >${this.t.redirectsLeads}
                ${
                  page
                    ? html`${this._title(page)}
                        <span class="path">/${page.slug}</span>`
                    : entry.url
                }</span
              >`
            : nothing
        }
        ${
          state
            ? html`<span class="state"
                ><simple-icon-lite
                  icon="${HaxUiAdminIcons.info}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${state}</span
              >`
            : nothing
        }
      </div>
      <span class="source"
        ><simple-icon-lite
          icon="${this._sourceIcon(entry.source)}"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this._sourceLabel(entry.source)}</span
      >
      <button
        type="button"
        class="hax-ui-btn"
        ?disabled="${this.busy}"
        aria-label="${this.t.redirectsDeleteLabel.replace("{from}", () => entry.from)}"
        @click="${() => this._delete(entry, state !== "")}"
      >
        <simple-icon-lite
          icon="${HaxUiAdminIcons.delete}"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.redirectsDelete}
      </button>
    </li>`;
  }

  render() {
    if (this.loading && this.redirects.length === 0) {
      return html`<p class="hax-ui-note" role="status">
        ${this.t.redirectsLoading}
      </p>`;
    }
    if (this._error) {
      return html`<div class="hax-ui-empty">
        <p class="hax-ui-note" role="alert">${this._error}</p>
        <button type="button" class="hax-ui-btn" @click="${this.load}">
          ${this.t.redirectsRetry}
        </button>
      </div>`;
    }
    const pages = this._pages();
    const shown = this._shown();
    const count = (source) =>
      this.redirects.filter((r) => r.source === source).length;
    const automatic = count("auto");
    const some = this.redirects.length > 0;
    return html`<div class="keep">
        ${renderAdminSchemaField(
          this,
          {
            property: "recording",
            title: this.t.redirectsKeep,
            inputMethod: "boolean",
          },
          this.recording,
          (key, value) => this._record(value === true),
        )}
        <p class="hax-ui-note">
          ${this._isPrivate() ? this.t.redirectsPrivate : this.t.redirectsKeepHelp}
        </p>
      </div>
      ${this._adding ? this._renderForm() : nothing}
      <div class="tools">
        ${
          some
            ? html`<simple-fields-field
                  class="hax-ui-simple-field compact search"
                  type="search"
                  label="${this.t.redirectsSearch}"
                  placeholder="${this.t.redirectsSearch}"
                  autocomplete="off"
                  .value="${this._search}"
                  @value-changed="${(e) => {
                    this._search = String(e.detail?.value ?? "");
                  }}"
                  ><simple-icon-lite
                    slot="prefix"
                    class="search-icon"
                    icon="${HaxUiAdminIcons.search}"
                    aria-hidden="true"
                  ></simple-icon-lite></simple-fields-field
                ><simple-fields-field
                  class="hax-ui-simple-field compact show"
                  type="select"
                  label="${this.t.redirectsShow}"
                  .itemsList="${[
                    {
                      value: "all",
                      text: this.t.redirectsAll.replace(
                        "{count}",
                        () => this.redirects.length,
                      ),
                    },
                    ...["auto", "manual", "import"].map((source) => ({
                      value: source,
                      text: this.t.redirectsCount
                        .replace("{source}", () => this._sourceLabel(source))
                        .replace("{count}", () => count(source)),
                    })),
                  ]}"
                  .value="${this._source}"
                  @value-changed="${(e) => {
                    this._source = e.detail?.value || "all";
                  }}"
                ></simple-fields-field>`
            : nothing
        }
        <div class="end">
          ${
            automatic
              ? html`<button
                  type="button"
                  class="hax-ui-btn"
                  data-testid="haxcms-redirects-admin-clear"
                  ?disabled="${this.busy}"
                  @click="${() => this._clear(automatic)}"
                >
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.delete}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.redirectsClear}
                </button>`
              : nothing
          }
          <button
            type="button"
            class="hax-ui-btn primary"
            data-testid="haxcms-redirects-admin-add"
            ?disabled="${this._adding || this.busy}"
            @click="${this._openAdd}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.add}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${this.t.redirectsAdd}
          </button>
        </div>
      </div>
      ${
        shown.length
          ? html`<ul aria-label="${this.t.redirects}">
              ${shown.map((entry) => this._renderEntry(entry, pages))}
            </ul>`
          : html`<p class="hax-ui-empty" tabindex="-1" role="status">
              ${
                some
                  ? this.t.redirectsNoMatch
                  : this.recording && !this._isPrivate()
                    ? this.t.redirectsNone
                    : this.t.redirectsNoneOff
              }
            </p>`
      }`;
  }

  updated(changed) {
    super.updated?.(changed);
    if (changed.has("_adding") && this._adding) {
      this._focusField("from");
    }
  }

  /**
   * Focus a field of the form. simple-fields draws a field after the form
   * and can draw it again as it settles, so this holds until it stays.
   */
  async _focusField(name) {
    let held = 0;
    for (let frame = 0; frame < 60 && held < 6; frame++) {
      const field = this.shadowRoot
        .querySelector(`form [data-field="${name}"]`)
        ?.querySelector("simple-fields-field");
      if (field?.matches(":focus-within")) {
        held++;
      } else {
        held = 0;
        field?.focus();
      }
      await new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
    }
  }
}

globalThis.customElements.define(
  HAXCMSRedirectsAdmin.tag,
  HAXCMSRedirectsAdmin,
);
export { HAXCMSRedirectsAdmin };
