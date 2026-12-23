/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import "@haxtheweb/simple-toolbar/lib/simple-button-grid.js";
import "@haxtheweb/a11y-collapse/a11y-collapse.js";
import { HaxTrayBrowserStyles } from "./hax-tray-browser-styles.js";
import "@haxtheweb/simple-popover/lib/simple-popover-selection.js";
import "./hax-template-preview.js";
/**
 * `hax-stax-browser`
 * @element hax-stax-browser
 * `Select a stack / template to insert`
 * @microcopy - the mental model for this element
 * - stax - silly name for the general public when talking about custom elements and what it provides in the end.
 */
class HaxStaxBrowser extends LitElement {
  static get styles() {
    return [
      ...HaxTrayBrowserStyles,
      css`
        :host {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          flex: 0 0 auto;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
          overflow-x: clip;
          overflow-y: visible;
        }
        :host > * {
          width: 100%;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }
        /* a template is called what its author named it: block names are
           capitalized for the tray, a saved template's name is not */
        hax-tray-button::part(label) {
          text-transform: none;
        }
        hax-tray-button[small] {
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        /* each tile fills its grid cell, as the Blocks tab's tiles do, so
           the rows line up whatever a template's name is */
        simple-popover-selection {
          display: flex;
        }
        simple-popover-selection hax-tray-button {
          flex: 1 1 auto;
          min-width: 0;
        }
      `,
    ];
  }
  constructor() {
    super();
    this.staxList = [];
    this.label = "Templates";
    this.templateType = "area"; // 'area', 'page', or 'all'
    this.flat = false;
    // the Templates tab filter (haxtheweb/issues#3499): words to find, and
    // where a template is kept ("" is everywhere)
    this.filterText = "";
    this.filterSource = "";
    // the tile whose hover preview is open
    this.activePreview = null;
  }
  /** this browser's templates, before the Templates tab filter */
  get typedStaxList() {
    if (this.templateType === "all") {
      return this.staxList;
    }

    return this.staxList.filter((stax) => {
      // Check if stax has templateType metadata
      const staxTemplateType = stax.details && stax.details.templateType;

      // If no templateType is defined, default to 'area'
      const effectiveTemplateType = staxTemplateType || "area";

      return effectiveTemplateType === this.templateType;
    });
  }
  /** what shows: this browser's templates the Templates tab filter keeps */
  get filteredStaxList() {
    return this.typedStaxList.filter((stax) =>
      templateMatches(stax, this.filterText, this.filterSource),
    );
  }

  render() {
    const filteredItems = this.filteredStaxList;
    // Don't render anything if there are no items to show
    if (filteredItems.length === 0) {
      return html``;
    }

    const grid = html`
      <simple-button-grid columns="4" rows="1" always-expanded>
        ${filteredItems.map((stax) => {
          const key = this._previewKey(stax);
          const ref = stax.templateRef || null;
          const source = stax.details.sourceLabel || "";
          return html`
            <simple-popover-selection
              data-index="${key}"
              event="hover"
              @opened-changed="${this._hoverForPreviewChange}"
            >
              <hax-tray-button
                slot="button"
                icon-position="top"
                show-text-label
                index="${stax.index}"
                label="${
                  source
                    ? `${stax.details.title} (${source})`
                    : stax.details.title
                }"
                .stax="${stax.stax}"
                .templateRef="${ref}"
                icon="hax:templates"
                color="green"
                event-name="insert-stax"
              ></hax-tray-button>
              ${
                this.activePreview === key
                  ? html`<hax-template-preview
                      slot="options"
                      template-scope="${ref ? ref.scope : ""}"
                      template-id="${ref ? ref.id : ""}"
                      stax-index="${ref ? "" : stax.index}"
                      template-title="${stax.details.title}"
                      template-description="${stax.details.description || ""}"
                      template-source="${source}"
                    ></hax-template-preview>`
                  : ""
              }
            </simple-popover-selection>
          `;
        })}
      </simple-button-grid>
    `;
    // flat: this is the only group in the panel, so the tab that opened it
    // already names it and a collapse would only hide the templates
    if (this.flat) {
      return grid;
    }
    return html`
      <a11y-collapse
        heading="${this.label}"
        heading-button
        expanded
        icon="hax:admin-chevron"
      >
        ${grid}
      </a11y-collapse>
    `;
  }
  /** one tile's preview key: a saved template by scope and id */
  _previewKey(stax) {
    return stax.templateRef
      ? `${stax.templateRef.scope}/${stax.templateRef.id}`
      : `stax-${stax.index}`;
  }
  // the popover opened: show this tile's preview (same timing as the block
  // previews: the popover copies its options once they have rendered)
  _hoverForPreviewChange(e) {
    const popover = e.detail;
    if (popover.opened) {
      this.activePreview = popover.dataset.index;
      this.updateComplete.then(() => {
        // it may have closed while the preview was drawn (its template was
        // picked): opening it now would point at nothing
        if (popover.isConnected && popover.opened) {
          popover.openedChanged(true);
        }
      });
    }
  }
  static get tag() {
    return "hax-stax-browser";
  }
  static get properties() {
    return {
      /**
       * The list of stax
       */
      staxList: {
        type: Array,
      },
      label: { type: String },
      /**
       * Type of templates to filter by: 'area', 'page', or 'all'
       */
      templateType: { type: String, attribute: "template-type" },
      /**
       * Render the templates without the collapse around them, for when
       * this is the only group of templates in the panel
       */
      flat: { type: Boolean, reflect: true },
      /** words a template's title, tags, description or source must hold */
      filterText: { type: String, attribute: "filter-text" },
      /** where a template must be kept; "" is everywhere */
      filterSource: { type: String, attribute: "filter-source" },
      activePreview: { type: String, attribute: false },
    };
  }
}
/**
 * Does a template match the Templates tab filter? Every word must appear in
 * its title, tags, description or where it is kept; source names where it
 * must be kept ("" is anywhere, "builtin" is the ones HAX ships).
 */
function templateMatches(stax, text = "", source = "") {
  const details = (stax && stax.details) || {};
  // only a saved template is kept somewhere; anything else ships with HAX
  // (a design system's templates name it as their source)
  const kept = (stax && stax.templateRef && details.source) || "builtin";
  if (source && source !== kept) {
    return false;
  }
  const words = String(text || "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) {
    return true;
  }
  const haystack = [
    details.title,
    details.description,
    details.sourceLabel,
    ...(Array.isArray(details.tags) ? details.tags : []),
  ]
    .filter((part) => typeof part === "string")
    .join(" ")
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}
globalThis.customElements.define(HaxStaxBrowser.tag, HaxStaxBrowser);
export { HaxStaxBrowser, templateMatches };
