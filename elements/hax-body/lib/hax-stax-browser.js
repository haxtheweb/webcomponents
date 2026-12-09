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
      `,
    ];
  }
  constructor() {
    super();
    this.staxList = [];
    this.label = "Templates";
    this.templateType = "area"; // 'area', 'page', or 'all'
    this.flat = false;
    // the tile whose hover preview is open
    this.activePreview = null;
  }
  get filteredStaxList() {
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
      this.updateComplete.then(() => popover.openedChanged(true));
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
      activePreview: { type: String, attribute: false },
    };
  }
}
globalThis.customElements.define(HaxStaxBrowser.tag, HaxStaxBrowser);
export { HaxStaxBrowser };
