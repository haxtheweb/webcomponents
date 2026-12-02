/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { toJS, autorun } from "mobx";
import { HAXStore } from "./hax-store.js";
import { haxElementToNode } from "@haxtheweb/utils/utils.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";

const PAGE_SIZE = 60;
const TYPE_ICON = {
  image: "image:photo-library",
  gif: "image:photo-library",
  svg: "image:photo-library",
  video: "av:play-circle-filled",
  audio: "av:music-video",
  pdf: "lrn:pdf",
  csv: "editor:insert-chart",
};

/**
 * `hax-tray-files`
 * The Files view of the tray's add panel (Blocks | Templates | Files).
 * Shows one media source at a time. It opens on the site's own files (the
 * app store entry HAXStore.isSiteFilesApp finds) and a Source select
 * switches to any other media app in the store. The site's files come from
 * the site API (@site/listFiles: paged, filtered by name on the server);
 * every other source goes through the broker Merlin's media search uses
 * (HAXStore.appSearch). Either way HAXStore.guessGizmo picks the block. A
 * click inserts below the active block; a drag uses the tray's drag path
 * (HAXStore.__dragTarget), so a file dropped on an image makes a gallery.
 * Whatever slots into after-filter (the tray's upload field) shows under
 * the filter for the site's files only. That field is upload-only: it puts
 * files in the library without inserting them, and the list reloads as
 * each one lands (hax-tray-upload-response).
 */
class HaxTrayFiles extends I18NMixin(LitElement) {
  static get tag() {
    return "hax-tray-files";
  }
  static get properties() {
    return {
      apps: { type: Array },
      appIndex: { type: Number, attribute: "app-index" },
      items: { type: Array },
      total: { type: Number },
      like: { type: String },
      loading: { type: Boolean, reflect: true },
      error: { type: String },
      hidden: { type: Boolean, reflect: true },
    };
  }
  constructor() {
    super();
    this.apps = [];
    this.appIndex = -1;
    this.items = [];
    this.total = 0;
    this.like = "";
    this.loading = false;
    this.error = "";
    this.hidden = false;
    this.t = {
      source: "Source",
      siteFiles: "Site files",
      filterFiles: "Filter files",
      searchSource: "Search {source}",
      insertFile: "Insert {name}",
      fileCount: "{n} files",
      fileCountOne: "1 file",
      fileCountOf: "{n} of {total} files",
      showMore: "Show more",
      noFilesMatch: "No files match",
      noFilesYet: "No files yet. Drop files above to upload them.",
      loadingFiles: "Loading files",
      couldNotReach: "Could not reach {source}",
      manageFiles: "Manage files",
      fileUploadedCount: "1 file uploaded",
      filesUploadedCount: "{n} files uploaded",
    };
    this.registerLocalization({
      context: this,
      namespace: "hax",
    });
    // the upload field in after-filter is upload-only: it reports each
    // finished file so the list shows it without leaving the view
    this.__uploaded = 0;
    this.addEventListener("hax-tray-upload-response", (e) =>
      this._uploadResponse(e),
    );
  }
  /**
   * A file finished uploading from the field above the list. Files go up
   * one at a time, so the list reloads as each lands and one toast keeps
   * a running count for the batch.
   */
  _uploadResponse(e) {
    if (!e.detail || !e.detail.ok) return;
    this.__uploaded += 1;
    HAXStore.toast(
      this.__uploaded === 1
        ? this.t.fileUploadedCount
        : this.t.filesUploadedCount.replace("{n}", () => this.__uploaded),
    );
    clearTimeout(this.__uploadedReset);
    this.__uploadedReset = setTimeout(() => {
      this.__uploaded = 0;
    }, 5000);
    clearTimeout(this.__debounce);
    this.__debounce = setTimeout(() => {
      if (this.isSiteFiles) this._load();
    }, 150);
  }
  connectedCallback() {
    super.connectedCallback();
    // the sources: every media app in the store, the site's files first pick
    this.__appListDisposer = autorun(() => {
      const list = toJS(HAXStore.appList) || [];
      Promise.resolve().then(() => {
        this.apps = list;
        if (this.appIndex === -1 && list.length) {
          const site = list.findIndex((app) => HAXStore.isSiteFilesApp(app));
          this.appIndex = site === -1 ? 0 : site;
        }
      });
    });
  }
  disconnectedCallback() {
    clearTimeout(this.__debounce);
    clearTimeout(this.__uploadedReset);
    if (this.__appListDisposer) {
      this.__appListDisposer();
      this.__appListDisposer = null;
    }
    super.disconnectedCallback();
  }
  static get styles() {
    return [
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          color-scheme: var(--hax-ui-color-scheme);
          display: flex;
          flex-direction: column;
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
          overflow-x: clip;
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        :host([hidden]) {
          display: none;
        }
        /* under the tray title bar and the Blocks / Templates / Files
           switch, which also stick */
        .bar {
          position: sticky;
          top: calc(
            var(--hax-ui-titlebar-height, 48px) +
              var(--hax-gizmo-browser-sticky-offset, 0px)
          );
          z-index: 2;
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-md);
          box-sizing: border-box;
          padding: 0 var(--hax-ui-gap-lg) var(--hax-ui-gap-md);
          background-color: var(--hax-ui-surface);
          border-bottom: 1px solid var(--hax-ui-line);
        }
        simple-fields-field.hax-ui-simple-field {
          width: 100%;
          margin: 0;
        }
        /* both fields name themselves on screen (the chosen source, the
           placeholder); their labels stay for assistive tech */
        #source::part(label),
        #filter::part(label) {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
          border: 0;
        }
        #source::part(select) {
          border: 0;
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
        }
        #filter {
          display: block;
          width: 100%;
          margin: 0;
          padding: 0;
          --simple-fields-font-size: var(--hax-ui-admin-font-size);
          --simple-fields-color: var(--hax-ui-text);
          --simple-fields-input-max-width: 100%;
          --simple-fields-background-color: var(--hax-ui-surface);
        }
        #filter::part(field-main) {
          width: 100%;
          gap: 0;
        }
        #filter::part(field-main-inner) {
          box-sizing: border-box;
          display: flex;
          flex: 1 1 auto;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          width: 100%;
          min-width: 0;
          height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-md);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
        }
        #filter::part(field-main-inner):focus-within {
          border-color: var(--hax-ui-accent-strong);
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        #filter::part(option-input) {
          box-sizing: border-box;
          flex: 1 1 auto;
          width: 100%;
          min-width: 0;
          height: calc(var(--hax-ui-row-height) - 2px);
          padding: 0;
          border: 0;
          outline: none;
          background-color: transparent;
          color: var(--hax-ui-text);
        }
        #filter::part(option-input)::placeholder {
          color: var(--hax-ui-text-muted);
          opacity: 1;
        }
        #filter simple-icon-lite {
          color: var(--hax-ui-text-muted);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
          gap: var(--hax-ui-gap-md);
          margin: 0;
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          list-style: none;
        }
        .grid li {
          display: flex;
          min-width: 0;
        }
        /* file tiles: no border at rest, like the block tiles; hover and
           focus draw the tile */
        .tile {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: var(--hax-ui-gap);
          width: 100%;
          min-width: 0;
          margin: 0;
          padding: var(--hax-ui-gap);
          border: 1px solid transparent;
          border-radius: var(--hax-ui-radius);
          background-color: transparent;
          color: var(--hax-ui-text);
          font-family: inherit;
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.2;
          text-align: start;
          cursor: grab;
        }
        .tile:hover,
        .tile:focus-visible {
          background-color: var(--hax-ui-hover);
          border-color: var(--hax-ui-line-strong);
        }
        .tile:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        .thumb {
          display: flex;
          align-items: center;
          justify-content: center;
          aspect-ratio: 1;
          width: 100%;
          overflow: hidden;
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
          color: var(--hax-ui-accent-strong);
          --simple-icon-width: 32px;
          --simple-icon-height: 32px;
        }
        .thumb img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .name {
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .status {
          margin: 0;
          padding: var(--hax-ui-gap-lg);
          color: var(--hax-ui-text-muted);
          text-align: center;
        }
        .foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--hax-ui-gap-md);
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          border-top: 1px solid var(--hax-ui-line);
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .actions {
          display: flex;
          gap: var(--hax-ui-gap-md);
        }
        .foot button {
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap);
          min-height: 32px;
          padding: 0 var(--hax-ui-gap-md);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font-family: inherit;
          font-size: var(--hax-ui-admin-font-size-xs);
          cursor: pointer;
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
        }
        .foot button:hover,
        .foot button:focus-visible {
          background-color: var(--hax-ui-hover);
        }
        .foot button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
      `,
    ];
  }
  get app() {
    return this.apps[this.appIndex] || null;
  }
  /** the selected source is the site's own files */
  get isSiteFiles() {
    return HAXStore.isSiteFilesApp(this.app);
  }
  /** the site API answers for the site's files (a HAXcms backend) */
  get _usesSiteApi() {
    return (
      this.isSiteFiles &&
      !!MicroFrontendRegistry &&
      typeof MicroFrontendRegistry.has === "function" &&
      MicroFrontendRegistry.has("@site/listFiles")
    );
  }
  _name(app) {
    return HAXStore.isSiteFilesApp(app) ? this.t.siteFiles : app.details.title;
  }
  render() {
    const app = this.app;
    if (!app) return nothing;
    const shown = this._shown();
    const placeholder = this.isSiteFiles
      ? this.t.filterFiles
      : this.t.searchSource.replace("{source}", this._name(app));
    return html`
      <div class="bar">
        <simple-fields-field
          id="source"
          class="hax-ui-simple-field compact"
          type="select"
          label="${this.t.source}"
          .itemsList="${this.apps.map((a, i) => ({
            value: String(i),
            text: this._name(a),
          }))}"
          .value="${String(this.appIndex)}"
          @value-changed="${this._sourceChanged}"
        ></simple-fields-field>
        <simple-fields-field
          id="filter"
          type="text"
          label="${placeholder}"
          placeholder="${placeholder}"
          .value="${this.like}"
          @value-changed="${this._likeChanged}"
          @keydown="${this._filterKeydown}"
        >
          <simple-icon-lite
            slot="prefix"
            icon="hax:admin-search"
            aria-hidden="true"
          ></simple-icon-lite>
        </simple-fields-field>
      </div>
      ${this.isSiteFiles ? html`<slot name="after-filter"></slot>` : nothing}
      ${this._listTemplate(shown)}
      ${this.isSiteFiles ? this._footTemplate(shown) : nothing}
    `;
  }
  _listTemplate(shown) {
    if (this.loading && shown.length === 0) {
      return html`<p class="status" role="status">${this.t.loadingFiles}</p>`;
    }
    if (this.error) {
      return html`<p class="status" role="status">${this.error}</p>`;
    }
    if (shown.length === 0) {
      return html`<p class="status" role="status">
        ${
          this.like || !this.isSiteFiles
            ? this.t.noFilesMatch
            : this.t.noFilesYet
        }
      </p>`;
    }
    return html`<ul class="grid">
      ${shown.map(
        (item) =>
          html`<li>
            <button
              type="button"
              class="tile"
              draggable="true"
              aria-label="${this.t.insertFile.replace("{name}", item.title)}"
              @click="${(e) => this._insert(e, item)}"
              @dragstart="${(e) => this._dragStart(e, item)}"
            >
              <span class="thumb" aria-hidden="true"
                >${
                  item.image
                    ? html`<img src="${item.image}" alt="" loading="lazy" />`
                    : html`<simple-icon-lite
                        icon="${
                          TYPE_ICON[item.type] || "editor:insert-drive-file"
                        }"
                      ></simple-icon-lite>`
                }</span
              >
              <span class="name">${item.title}</span>
            </button>
          </li>`,
      )}
    </ul>`;
  }
  _footTemplate(shown) {
    const total = Math.max(this.total, shown.length);
    const count =
      total > shown.length
        ? this.t.fileCountOf
            .replace("{n}", shown.length)
            .replace("{total}", total)
        : shown.length === 1
          ? this.t.fileCountOne
          : this.t.fileCount.replace("{n}", shown.length);
    return html`<div class="foot">
      <span role="status">${count}</span>
      <span class="actions">
        ${
          total > shown.length && this._usesSiteApi
            ? html`<button
                type="button"
                ?disabled="${this.loading}"
                @click="${this._showMore}"
              >
                <simple-icon-lite
                  icon="icons:expand-more"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.showMore}
              </button>`
            : nothing
        }
        ${
          this._usesSiteApi
            ? html`<button type="button" @click="${this._manage}">
                <simple-icon-lite
                  icon="hax:admin-files"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.manageFiles}
              </button>`
            : nothing
        }
      </span>
    </div>`;
  }
  updated(changed) {
    if (super.updated) super.updated(changed);
    if ((changed.has("appIndex") || changed.has("hidden")) && !this.hidden) {
      // after this update, not inside it
      if (this.app) Promise.resolve().then(() => this._load());
    }
  }
  _sourceChanged(e) {
    const next = parseInt(e.detail.value, 10);
    if (!isNaN(next) && next !== this.appIndex) {
      this.like = "";
      this.items = [];
      this.total = 0;
      this.appIndex = next;
    }
  }
  _likeChanged(e) {
    const like = e.detail.value || "";
    if (like === this.like) return;
    this.like = like;
    clearTimeout(this.__debounce);
    this.__debounce = setTimeout(() => this._load(), 300);
  }
  // escape clears the filter, as it does in the Blocks filter and Merlin
  _filterKeydown(e) {
    if (e.key === "Escape" && this.like !== "") {
      e.preventDefault();
      e.stopPropagation();
      this.like = "";
      this._load();
    }
  }
  _showMore() {
    this._load(this.items.length);
  }
  async _load(offset = 0) {
    const app = this.app;
    if (!app) return;
    const ticket = (this.__ticket = (this.__ticket || 0) + 1);
    this.loading = true;
    this.error = "";
    try {
      const found = this._usesSiteApi
        ? await this._loadSiteFiles(offset)
        : await this._loadFromApp(app);
      if (ticket !== this.__ticket) return;
      this.items = offset ? [...this.items, ...found.items] : found.items;
      this.total = found.total;
    } catch {
      if (ticket !== this.__ticket) return;
      this.items = [];
      this.total = 0;
      this.error = this.t.couldNotReach.replace("{source}", this._name(app));
    } finally {
      if (ticket === this.__ticket) this.loading = false;
    }
  }
  /** the site's files from the site API, the list Files admin shows */
  async _loadSiteFiles(offset) {
    const params = {
      cb: Date.now(),
      "page.limit": PAGE_SIZE,
      "page.offset": offset,
    };
    if (this.like) {
      params["filter.nameContains"] = this.like;
    }
    const response = await MicroFrontendRegistry.call(
      "@site/listFiles",
      params,
      null,
      this,
    );
    const status = response && (response.status || response.statusCode);
    if (status && Number(status) !== 200) {
      throw new Error("listFiles " + status);
    }
    const data = (response && response.data) || {};
    const files = Array.isArray(data.files) ? data.files : [];
    const page = data.page || {};
    return {
      total: Number(page.total || data.total || files.length) || 0,
      items: files.map((file) => {
        const source = file.url || file.path || "";
        const type = this._typeOf(file.mimetype, source);
        return {
          title: file.name || source,
          image: ["image", "gif", "svg"].includes(type)
            ? file.fullUrl || source
            : "",
          type: type,
          map: {
            source: source,
            title: file.name || "",
            mimetype: file.mimetype || "",
          },
        };
      }),
    };
  }
  _typeOf(mimetype, source) {
    const mime = String(mimetype || "").toLowerCase();
    if (mime === "image/gif") return "gif";
    if (mime === "image/svg+xml") return "svg";
    if (mime.indexOf("image/") === 0) return "image";
    if (mime.indexOf("video/") === 0) return "video";
    if (mime.indexOf("audio/") === 0) return "audio";
    if (mime === "application/pdf") return "pdf";
    if (mime === "text/csv") return "csv";
    return HAXStore.guessGizmoType({ source: source }) || "";
  }
  /**
   * another source: the same request Merlin's "Search <source>" makes,
   * through the same broker, so it behaves the same in both places
   */
  async _loadFromApp(app) {
    const search = HAXStore.appSearch;
    if (!search) {
      throw new Error("no app search");
    }
    search._resetAppSearch(toJS(app));
    const browse = app.connection.operations.browse;
    const query = Object.keys(browse.search || {})[0];
    if (query && this.like) {
      const values = {};
      values[query] = this.like;
      search.updateSearchValues(values);
    }
    clearTimeout(search.__debounce);
    const data = (await search.loadAppData()) || [];
    const items = data.map((item) => {
      let type = item.type;
      if (!type || type === "undefined") {
        type = HAXStore.guessGizmoType(item.map || {});
      }
      return {
        title: item.title || (item.map && item.map.title) || "",
        image: item.image,
        type: type,
        map: item.map || {},
      };
    });
    return { items: items, total: items.length };
  }
  _shown() {
    // a source that does not filter on the server is matched here too
    if (!this.like || this._usesSiteApi) return this.items;
    if (!this.isSiteFiles) return this.items;
    const like = this.like.toLowerCase();
    return this.items.filter((item) =>
      (item.title || "").toLowerCase().includes(like),
    );
  }
  _element(item) {
    const found = HAXStore.guessGizmo(item.type, item.map, false, true);
    return found && found[0] ? found[0] : null;
  }
  _insert(e, item) {
    const el = this._element(item);
    if (!el) return;
    e.currentTarget.dispatchEvent(
      new CustomEvent("hax-tray-button-click", {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: {
          eventName: "insert-tag",
          value: el.tag,
          properties: el.properties,
        },
      }),
    );
  }
  _dragStart(e, item) {
    const el = this._element(item);
    if (!el) return;
    HAXStore.__dragTarget = haxElementToNode({
      tag: el.tag,
      properties: el.properties,
      content: "",
    });
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.dropEffect = "move";
    }
    e.stopPropagation();
  }
  /** Files admin, where files are uploaded in bulk, renamed and removed */
  _manage() {
    this.dispatchEvent(
      new CustomEvent("hax-tray-files-manage", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {},
      }),
    );
  }
}
globalThis.customElements.define(HaxTrayFiles.tag, HaxTrayFiles);
export { HaxTrayFiles };
