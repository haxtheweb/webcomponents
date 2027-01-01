/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, LitElement } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";
import {
  regionsForPage,
  outlineForRegions,
  fetchRegionContent,
  REGION_LABELS,
} from "@haxtheweb/haxcms-elements/lib/core/utils/site-regions.js";
import {
  fetchLineage,
  attributionNotice,
  attributionOn,
  hasAttribution,
  ATTRIBUTION_REGION,
} from "@haxtheweb/haxcms-elements/lib/core/utils/site-lineage.js";
import { footerDrawn, footerGone } from "../../core/utils/site-login-link.js";

// the page's content (the theme's own light DOM, outside named slots)
// steps back while a region is open, with the same look a theme gives its
// dimmed parts in edit mode
const PAGE_DIM_STYLE_ID = "haxcms-region-editing-page-dim";
const PAGE_DIM_ATTRIBUTE = "data-haxcms-region-editing";
function dimPageContent(on) {
  const doc = globalThis.document;
  if (!doc || !doc.body) {
    return;
  }
  if (on && !doc.getElementById(PAGE_DIM_STYLE_ID)) {
    const style = doc.createElement("style");
    style.id = PAGE_DIM_STYLE_ID;
    style.textContent = `body[${PAGE_DIM_ATTRIBUTE}] haxcms-site-builder > * > :not([slot]) {
  pointer-events: var(--haxcms-theme-parts-edit-mode-active-pointer-events, none);
  opacity: var(--haxcms-theme-parts-edit-mode-active-opacity, 0.5);
  filter: var(--haxcms-theme-parts-edit-mode-active-filter, blur(1px));
}`;
    doc.head.appendChild(style);
  }
  doc.body.toggleAttribute(PAGE_DIM_ATTRIBUTE, on);
}

/**
 * `site-region`
 * A theme's place for region content (haxtheweb/issues#3408). It shows the
 * site's region records for this region and the active page, each as a
 * `.site-region-wrapper` in its light DOM, in order. A page drawn on the
 * server (data-haxcms-ssr) already has them; they are kept when the same
 * records resolve. Pages placed in regions the old way
 * (manifest.metadata.theme.regions) still show, first, until the site moves
 * them to region records.
 *
 * A signed-in editor, outside edit mode, can change a region where it is:
 * pointing at it (or tabbing to it) outlines it and shows one control, the
 * page actions pencil, named "Edit Footer". At rest nothing is drawn: an
 * empty region only keeps room to point at, and says what it takes ("Add
 * to Footer") once pointed at, as in-place values do. On a touch screen,
 * with nothing to hover with, the pencil and an empty region's spot stay
 * shown. The control opens site-region-editor in this region's place.
 * One thing is editable at a time: no control shows in edit mode, in
 * Preview, to visitors, or while another region is open.
 *
 * What isn't being edited steps back, as themes dim their parts in edit
 * mode (HAXCMSThemeParts): while the page is edited every region is
 * dimmed, and while a region is open every other region and the page's
 * content are. A dimmed region inside a part its theme already dims is
 * left as the part draws it (no double dimming).
 *
 * The footerPrimary region of a site with attribution turned on and a
 * lineage ends with its attribution notice (haxtheweb/issues#2743), after the records, unless
 * the page already has one (a static page has it stamped), so it is never
 * shown twice. It is built from the stored lineage, never edited here.
 * A visitor's "Log in" link, on a site that shows one, comes last
 * (haxtheweb/issues#2345, site-login-link.js).
 */
class SiteRegion extends I18NMixin(LitElement) {
  static get tag() {
    return "site-region";
  }
  static get properties() {
    return {
      ...super.properties,
      name: { type: String },
      // the control to edit this region is offered
      available: { type: Boolean, reflect: true },
      // this region is open in site-region-editor
      editing: { type: Boolean, reflect: true },
      // nothing shows in this region on this page
      empty: { type: Boolean, reflect: true },
      // something else is being edited: this region steps back
      dimmed: { type: Boolean, reflect: true },
      contentItemIds: { type: Array },
      records: { type: Array, attribute: false },
    };
  }

  constructor() {
    super();
    this.name = null;
    this.records = null;
    this.available = false;
    this.editing = false;
    this.empty = true;
    this.dimmed = false;
    this.__build = 0;
    this.__disposer = [];
    this.t = {
      ...REGION_LABELS,
      editRegion: "Edit {region}",
      addToRegion: "Add to {region}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/site-region.en.json", import.meta.url).href +
        "/../",
    });
  }

  /**
   * First paint of a server render (haxtheweb/issues#3431): every style here
   * is for editing a region, which starts after hydration, so a drawn page
   * carries none of it.
   */
  static get ssrStyles() {
    return [];
  }

  static get styles() {
    return [
      ...HaxUiAdminTokens,
      css`
        /* not what is being edited: steps back, as a theme's dimmed parts
           do; inside such a part these resolve to no change */
        :host([dimmed]) {
          pointer-events: var(--haxcms-site-region-dimmed-pointer-events, none);
          opacity: var(--haxcms-site-region-dimmed-opacity, 0.5);
          filter: var(--haxcms-site-region-dimmed-filter, blur(1px));
        }
        :host([available]) {
          display: block;
          position: relative;
          border-radius: var(--hax-ui-radius, 4px);
        }
        /* an empty region keeps room to point at; what it takes shows
           once it is pointed at */
        :host([available][empty]) {
          min-height: 2.5rem;
        }
        :host([available]:hover:not([editing])),
        :host([available]:focus-within:not([editing])) {
          outline: 2px dashed var(--hax-ui-primary, currentColor);
          outline-offset: 4px;
        }
        /* room on the end for the pencil, so it never covers the words */
        .ghost {
          display: block;
          padding: var(--hax-ui-gap-md, 8px);
          padding-inline-end: 44px;
          font-style: italic;
          white-space: nowrap;
          opacity: 0;
        }
        :host(:hover) .ghost,
        :host(:focus-within) .ghost {
          opacity: 1;
        }
        /* the page actions pencil, inside the region's top end corner */
        .chip {
          position: absolute;
          inset-block-start: 4px;
          inset-inline-end: 4px;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-sizing: border-box;
          width: 32px;
          height: 32px;
          margin: 0;
          padding: 0;
          cursor: pointer;
          color: var(--hax-ui-on-primary);
          background-color: var(--hax-ui-primary);
          border: 1px solid var(--hax-ui-on-primary);
          border-radius: var(--hax-ui-radius-lg, 8px);
          box-shadow: var(
            --ddd-boxShadow-sm,
            rgba(0, 3, 33, 0.063) 0px 4px 8px 0px
          );
          --simple-icon-height: 18px;
          --simple-icon-width: 18px;
          opacity: 0;
          pointer-events: none;
        }
        .chip:hover {
          background-color: var(--hax-ui-primary-hover);
        }
        :host(:hover) .chip,
        .chip:focus {
          opacity: 1;
          pointer-events: auto;
        }
        .chip:focus-visible {
          outline: var(--hax-ui-focus-width, 2px) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .tip {
          color-scheme: dark;
          position: absolute;
          inset-block-start: calc(100% + 4px);
          inset-inline-end: 0;
          padding: 2px var(--hax-ui-gap-md, 8px);
          font-family: var(--hax-ui-admin-font-family, sans-serif);
          font-size: 13px;
          font-weight: 700;
          line-height: 1.2;
          white-space: nowrap;
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius, 4px);
          pointer-events: none;
          opacity: 0;
        }
        .chip:hover .tip,
        .chip:focus-visible .tip {
          opacity: 1;
        }
        @media (pointer: coarse) {
          .chip,
          .ghost {
            opacity: 1;
            pointer-events: auto;
          }
          :host([available][empty]) {
            outline: 1px dashed currentColor;
            outline-offset: 4px;
          }
          .tip {
            display: none;
          }
        }
      `,
    ];
  }

  get _label() {
    return this.t[this.name] || REGION_LABELS[this.name] || this.name || "";
  }

  // may this region be changed here now?
  _updateAvailable() {
    const allows = (capability) =>
      typeof store.platformAllows !== "function" ||
      store.platformAllows(capability);
    const open = toJS(store.regionEditing);
    this.available =
      !!this.name &&
      globalThis.HAXCMSContext !== "published" &&
      !!toJS(store.isLoggedIn) &&
      !toJS(store.previewMode) &&
      !toJS(store.editMode) &&
      allows("outlineDesigner") &&
      (!open || open === this.name);
  }

  async _openEditor() {
    if (this.editing || !this.available) {
      return;
    }
    if (typeof store.playSound === "function") {
      store.playSound("click");
    }
    await import("../../core/micros/site-region-editor.js");
    const records = Array.isArray(this.records) ? this.records : [];
    const contents = await Promise.all(
      records.map((record) => this._fetchRecord(record)),
    );
    const editor = globalThis.document.createElement("site-region-editor");
    editor.name = this.name;
    editor.pageId = store.activeId || null;
    // this region's own attributes as they are now: anything set on it
    // while it is open (HAX marking it active, a block's settings) is put
    // back on close, so it never shows or ships
    const attributesBefore = Array.from(this.attributes).map((a) => [
      a.name,
      a.value,
    ]);
    // what shows now steps aside while the region is open, and comes back
    // as it was on Cancel
    Array.from(this.children).forEach((child) => {
      child.setAttribute("data-region-hidden", "");
      child.hidden = true;
    });
    editor.addEventListener(
      "site-region-editor-closed",
      (e) => {
        e.stopPropagation();
        editor.remove();
        this._restoreAttributes(attributesBefore);
        Array.from(
          this.querySelectorAll(":scope > [data-region-hidden]"),
        ).forEach((child) => {
          child.removeAttribute("data-region-hidden");
          child.hidden = false;
        });
        this.editing = false;
        // saved: draw what was saved (same ids, new content)
        if (e.detail && e.detail.saved) {
          this._redraw();
        }
      },
      { once: true },
    );
    this.editing = true;
    this.appendChild(editor);
    await editor.updateComplete;
    await editor.open(
      records.map((record, index) =>
        Object.assign({}, record, { content: contents[index] || "" }),
      ),
    );
  }

  /**
   * Put this region's attributes back as they were: drop any added since,
   * and set any changed back to its value. Its own properties' attributes
   * (editing, empty, available...) are its state, kept as they are now.
   * @param {Array} before [name, value] pairs
   */
  _restoreAttributes(before) {
    const own = new Set(this.constructor.observedAttributes || []);
    const kept = new Map(before.filter(([name]) => !own.has(name)));
    Array.from(this.attributes)
      .map((a) => a.name)
      .filter((name) => !own.has(name))
      .forEach((name) => {
        if (!kept.has(name)) {
          this.removeAttribute(name);
        }
      });
    kept.forEach((value, name) => {
      if (this.getAttribute(name) !== value) {
        this.setAttribute(name, value);
      }
    });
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
        const items = outlineForRegions(records, store.manifest);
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
    // the control to edit this region
    this.__disposer.push(
      autorun(() => {
        toJS(store.isLoggedIn);
        toJS(store.previewMode);
        toJS(store.editMode);
        toJS(store.regionEditing);
        toJS(store.platformConfig);
        Promise.resolve().then(() => this._updateAvailable());
      }),
    );
    // what isn't being edited steps back: every region while the page is
    // edited, every other region (and the page's content) while one is open
    this.__disposer.push(
      autorun(() => {
        const editMode = !!toJS(store.editMode);
        const open = toJS(store.regionEditing);
        Promise.resolve().then(() => {
          this.dimmed = editMode || (!!open && open !== this.name);
          dimPageContent(!!open);
        });
      }),
    );
    // a record asked for away from the page (Appearance › Regions): this
    // region opens it once it is drawn on the page asked for. Registered
    // after the records autorun, so the page's records are set first
    this.__disposer.push(
      autorun(() => {
        toJS(store.regionEditRequest);
        toJS(store.activeId);
        toJS(store.regionRecords);
        Promise.resolve().then(() => this._takeEditRequest());
      }),
    );
    if (store && typeof store.loadRegionRecords === "function") {
      store.loadRegionRecords();
    }
  }

  // open the record asked for, if it is this region's to open now
  async _takeEditRequest() {
    const request = store.regionEditRequest;
    if (
      !request ||
      request.name !== this.name ||
      this.editing ||
      !this.available ||
      !this.isConnected ||
      (request.pageId && store.activeId !== request.pageId) ||
      // a copy the theme hides (one per breakpoint) leaves it to the shown one
      this.getClientRects().length === 0
    ) {
      return;
    }
    store.regionEditRequest = null;
    this.scrollIntoView({ block: "center" });
    await this._openEditor();
    const editor = this.querySelector("site-region-editor");
    if (editor && request.id) {
      await editor.focusRecord(request.id);
    } else {
      // again, now that the dialog it was asked from has let go of the page
      this.scrollIntoView({ block: "center" });
    }
  }

  disconnectedCallback() {
    this.__disposer.forEach((dispose) => dispose());
    this.__disposer = [];
    footerGone(this);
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
        const items = outlineForRegions(store.regionRecords, store.manifest);
        this._setRecords(
          regionsForPage(store.regionRecords, items, store.activeId || null)[
            this.name
          ] || [],
        );
      }
    }
  }

  updated(changedProperties) {
    if (changedProperties.has("available") && this.available) {
      this._takeEditRequest();
    }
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
  _setRecords(list, force = false) {
    const key = (records) =>
      records.map((record) => `${record.id}:${record.location}`).join("\n");
    if (
      !force &&
      Array.isArray(this.records) &&
      key(this.records) === key(list)
    ) {
      return;
    }
    this.records = list;
  }

  // the records this region shows on the active page, drawn again
  _redraw() {
    if (!Array.isArray(store.regionRecords) || !this.name) {
      return;
    }
    const items = outlineForRegions(store.regionRecords, store.manifest);
    this._setRecords(
      regionsForPage(toJS(store.regionRecords), items, store.activeId || null)[
        this.name
      ] || [],
      true,
    );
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
  _fetchRecord(record) {
    return fetchRegionContent(record);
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
    if (this.editing) {
      return;
    }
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
        this.empty = stamped.length === 0;
        this._hydrateRegionContent(this);
        this._addAttribution(build);
        footerDrawn(this);
        return;
      }
    }
    const pages = await Promise.all(pageIds.map((id) => this._fetchPage(id)));
    const contents = await Promise.all(
      records.map((record) => this._fetchRecord(record)),
    );
    // a newer build started while this one fetched, or the region opened
    if (build !== this.__build || this.editing) {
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
    this.empty = this.children.length === 0;
    this._addAttribution(build);
    footerDrawn(this);
    // <site-region> lives inside the host theme's shadow root, so content we
    // just inserted is never seen by wc-autoload's document-level
    // MutationObserver (it does not cross shadow boundaries) nor by its
    // initial :not(:defined) sweep. Without this, elements dropped into a
    // region (e.g. polaris-mark) never get their definitions loaded.
    this._hydrateRegionContent(this);
  }

  // the site's attribution notice, last in footerPrimary, when it has a
  // lineage and the page shows no notice yet
  async _addAttribution(build) {
    // a site that hasn't turned attribution on is never asked
    if (
      this.name !== ATTRIBUTION_REGION ||
      !attributionOn(store.manifest) ||
      hasAttribution(this)
    ) {
      return;
    }
    const entries = await fetchLineage();
    // a newer build started, the region opened, or another copy added it
    if (build !== this.__build || this.editing || hasAttribution(this)) {
      return;
    }
    const notice = attributionNotice(entries);
    if (notice) {
      this.appendChild(notice);
      footerDrawn(this);
    }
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
    const label = String(
      this.empty ? this.t.addToRegion : this.t.editRegion,
    ).replace("{region}", this._label);
    return html`<slot></slot>${
        this.available && !this.editing
          ? html`${
                this.empty
                  ? html`<span class="ghost" aria-hidden="true">${label}</span>`
                  : ""
              }<button
                class="chip"
                data-testid="site-region-edit"
                aria-label="${label}"
                @click="${this._openEditor}"
              >
                <simple-icon-lite
                  icon="create"
                  aria-hidden="true"
                ></simple-icon-lite
                ><span class="tip" aria-hidden="true">${label}</span>
              </button>`
          : ""
      }`;
  }
}
globalThis.customElements.define(SiteRegion.tag, SiteRegion);
