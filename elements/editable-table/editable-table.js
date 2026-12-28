/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing, isServer } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import { editBehaviors } from "./lib/editable-table-behaviors.js";
import "./lib/editable-table-display.js";

const EDITOR_TAG = "editable-table-edit";
// the editor (toolbars, rich text, menus) is most of this element's code and
// only someone editing sees it, so it loads the first time a table is edited
const loadEditor = () => import("./lib/editable-table-edit.js");

/**
 * `editable-table`
 * An editor interface for tables that toggles between view mode.
 *
### Styling

`<editable-table>` provides following custom properties and mixins
for styling:

Custom property | Description | Default
----------------|-------------|----------
`--editable-table-font-size` | Main size for  table. | unset;
`--editable-table-secondary-font-size` | Smaller font size for table for minor UI elements. | 12px;
`--editable-table-caption-font-size` | Font size for table caption. | var(--editable-table-font-size);
`--editable-table-font-family` | Main font-family for table. | inherit;
`--editable-table-secondary-font-family` | Secondary font-familt for table's minor UI elements | "Roboto", "Noto", sans-serif;
`--editable-table-light-weight` | lightest table font-weight, for minor UI elements. | 200;
`--editable-table-medium-weight` | default table font-weight. | 300;
`--editable-table-heavy-weight` | heaviest table font-weight, for emphasis and table  caption. | 600;
`--editable-table-color` | table text color. | #222;
`--editable-table-bg-color` | table background color. | #fff;
`--editable-table-caption-color` | caption text color. | var(--editable-table-color);
`--editable-table-caption-bg-color` | caption background color. | #fff;
`--editable-table-heading-color` | row/column heading text color. | #000;
`--editable-table-heading-bg-color` | row/column heading background color. | #e8e8e8;
`--editable-table-stripe-bg-color` | background color for alternating row striping. | #f0f0f0;
`--editable-table-border-width` | border width for table. | 1px;
`--editable-table-border-style` | border style for table. | solid;
`--editable-table-border-color` | border color for table. | #999;
`--editable-table-border` | table border. | var(--editable-table-border-width) var(--editable-table-border-style) var(--editable-table-border-color);
`--editable-table-button-color` | default text color of toggle buttons. | var(--editable-table-border-color);
`--editable-table-button-bg-color` | default background color of toggle buttons. | var(--editable-table-bg-color);
`--editable-table-button-toggled-color` | text color of toggle buttons when toggled. | var(--editable-table-color);
`--editable-table-button-toggled-bg-color` | background color of toggle buttons when toggled. | var(--editable-table-bg-color);
`--editable-table-button-hover-color` | text color of toggle buttons when hovered or focused. | var(--editable-table-button-color);
`--editable-table-button-hover-bg-color` | background color of toggle buttons when hovered or focused. | var(--editable-table-heading-bg-color);
`--editable-table-button-toggled-hover-color` | text color of toggle buttons when toggled and hovered/focused. | var(--editable-table-heading-color);
`--editable-table-button-toggled-hover-bg-color` | background color of toggle buttons when toggled and hovered/focused. | var(--editable-table-heading-bg-color);
`--editable-table-button-disabled-color` | text color of toggle buttons when disabled. | var(--editable-table-border-color);
`--editable-table-button-disabled-bg-color` | background color of toggle buttons when disabled. | var(--editable-table-heading-bg-color);
`--editable-table-row-horizontal-padding` | Default horizontal padding for cells. | 6px;
`--editable-table-row-horizontal-padding-condensed` | Smaller horizontal padding for cells. | 4px;
`--editable-table-row-vertical-padding` | Default vertical padding for cells (determines row hight and whitespace). | 10px;
`--editable-table-row-vertical-padding-condensed` | Smaller vertical padding for cells (determines condensed row hight and whitespace). | 2px;
`--editable-table-style-stripe` | Styles applied to striped rows. | { background-color: var(--editable-table-stripe-bg-color); }
`--editable-table-style-column-header` | Styles applied to column headers. | { font-weight: var(--editable-table-heavy-weight); color: var(--editable-table-heading-color); background-color: var(--editable-table-heading-bg-color); }
`--editable-table-style-row-header` | Styles applied to row headers. | { font-weight: var(--editable-table-heavy-weight); color: var(--editable-table-heading-color); }
`--editable-table-style-footer` | Styles applied to table footer. | { font-weight: var(--editable-table-heavy-weight); color: var(--editable-table-heading-color); border-top: 3px solid var(--editable-table-color); }
 *
 * @demo demo/index.html
 * @demo ./demo/editmode.html Edit Mode
 * @demo ./demo/numeric.html Numeric Styles
 * @demo ./demo/display.html Display Only
 * @demo ./demo/importing.html Importing Data
 * @demo ./demo/local-import.html Local file import Data
 * @demo ./demo/exporting.html Exporting Data
 * @demo ./demo/advanced.html Advanced Features
 * 
 * @customElement
 * @element editable-table
 * @extends editBehaviors
 * @extends ResponsiveUtilityBehaviors
 * @extends editableTableStyles
 */
class EditableTable extends editBehaviors(SchemaBehaviors(DDD)) {
  static get styles() {
    return [
      css`
        /* spacing and width settings need a block-level host */
        :host(:is([data-width], [data-margin], [data-padding])) {
          display: block;
        }

        :host([hidden]) {
          display: none !important;
          margin: var(--ddd-spacing-4) 0;
        }

        :host > * {
          margin: 0px;
        }
      `,
    ];
  }
  render() {
    return html`
      ${this.rubricMode ? this.renderRubricSchema() : nothing}
      <editable-table-display
        ?bordered="${this.bordered}"
        caption="${this.caption}"
        ?column-header="${this.columnHeader}"
        ?column-striped="${this.columnStriped}"
        ?copyable="${this.copyable}"
        ?condensed="${this.condensed}"
        .data="${this.data}"
        ?disabled="${this.disabled}"
        ?hidden="${this.editMode && this._editorReady}"
        ?hide-block-header="${this.hideBlockHeader}"
        ?downloadable="${this.downloadable}"
        ?filter="${this.filter}"
        ?footer="${this.footer}"
        ?numeric-styles="${this.numericStyles}"
        ?printable="${this.printable}"
        ?responsive="${this.responsive}"
        ?row-header="${this.rowHeader}"
        ?sort="${this.sort}"
        ?striped="${this.striped}"
      >
        <slot></slot>
      </editable-table-display>
      ${
        // only the table shows until it is edited: the editor is drawn once
        // its code is in, and stays (hidden) between edits
        !this._editorReady
          ? nothing
          : html`
              <editable-table-edit
                ?bordered="${this.bordered}"
                caption="${this.caption}"
                @change="${this._handleSync}"
                @cell-changed="${this._handleCellChanged}"
                .config="${this.config}"
                ?column-header="${this.columnHeader}"
                ?column-striped="${this.columnStriped}"
                ?copyable="${this.copyable}"
                ?condensed="${this.condensed}"
                .data="${this.data}"
                ?disabled="${this.disabled}"
                ?hidden="${!this.editMode || this.hidden}"
                ?downloadable="${this.downloadable}"
                ?filter="${this.filter}"
                ?footer="${this.footer}"
                ?hide-bordered="${this.hideBordered}"
                ?hide-condensed="${this.hideCondensed}"
                ?hide-copyable="${this.hideCopyable}"
                ?hide-downloadable="${this.hideDownloadable}"
                ?hide-filter="${this.hideFilter}"
                ?hide-responsive="${this.hideResponsive}"
                ?hide-printable="${this.hidePrintable}"
                ?hide-sort="${this.hideSort}"
                ?hide-striped="${this.hideStriped}"
                ?numeric-styles="${this.numericStyles}"
                ?printable="${this.printable}"
                ?responsive="${this.responsive}"
                ?row-header="${this.rowHeader}"
                ?sort="${this.sort}"
                ?striped="${this.striped}"
              >
              </editable-table-edit>
            `
      }
    `;
  }

  /**
   * Emit OER Schema Rubric metadata when rubricMode is enabled.
   * The host <editable-table> element receives typeof="oer:Rubric" via
   * setAttribute in firstUpdated/updated. This hidden block emits the
   * rubricType property, a RubricScale with hasLevel children for each
   * performance-level column, a RubricCriterion for each body row, and a
   * RubricLevel (levelOrdinal/levelPoints) for each criterion/level cell.
   */
  renderRubricSchema() {
    const headerRow = this.thead.length ? this.thead[0] : [];
    const startCol = this.rowHeader ? 1 : 0;
    return html`
      <div class="oer-rubric-schema" hidden>
        ${
          this.rubricType
            ? html`<meta
                property="oer:rubricType"
                content="${this.rubricType}"
              />`
            : nothing
        }
        ${
          headerRow.length
            ? html`
                <span typeof="oer:RubricScale" property="oer:rubricScale">
                  ${headerRow.map((cell, colIndex) =>
                    colIndex < startCol
                      ? nothing
                      : html`
                          <span
                            typeof="oer:RubricLevel"
                            property="oer:hasLevel"
                          >
                            <meta
                              property="oer:levelOrdinal"
                              content="${colIndex - startCol + 1}"
                            />
                          </span>
                        `,
                  )}
                </span>
              `
            : nothing
        }
        ${this.tbody.map(
          (row, _rowIndex) => html`
            <span typeof="oer:RubricCriterion">
              <meta property="oer:criterionWeight" content="1" />
              ${row.map((cell, colIndex) =>
                colIndex < startCol
                  ? nothing
                  : html`
                      <span typeof="oer:RubricLevel">
                        <meta
                          property="oer:levelOrdinal"
                          content="${colIndex - startCol + 1}"
                        />
                        ${
                          this._isNumericCell(cell)
                            ? html`<meta
                                property="oer:levelPoints"
                                content="${cell}"
                              />`
                            : nothing
                        }
                      </span>
                    `,
              )}
            </span>
          `,
        )}
      </div>
    `;
  }

  static get tag() {
    return "editable-table";
  }
  // Support being an editing interface element for HAX
  haxHooks() {
    return {
      preProcessNodeToContent: "haxpreProcessNodeToContent",
      activeElementChanged: "haxactiveElementChanged",
      editModeChanged: "haxeditModeChanged",
    };
  }
  // the page is being edited: get the editor now, so a click on the table
  // doesn't wait for it
  haxeditModeChanged(val) {
    if (val) {
      this._loadEditor();
    }
  }
  // about to convert to content, ensure we are no longer the editable-table
  async haxpreProcessNodeToContent(node) {
    node.editMode = false;
    node.innerHTML = "";
    await node.appendChild(this.getTableHTML(true, true));
    //node.data = null;/
    node.config = null;
    return node;
  }
  // allow HAX to toggle edit state when activated
  async haxactiveElementChanged(el, val) {
    this.editMode = val;
    if (val) {
      this.focus();
    }
    // ensure same on loss of focus to another element so it is fully in sync
    if (!val && el === this) {
      this.innerHTML = "";
      await this.appendChild(this.getTableHTML(true, true));
    }
    return this;
  }
  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
  constructor() {
    super();
    //this.haxUIElement = true;
    this.editMode = false;
    this.rubricMode = false;
    this.rubricType = "";
    this.hideBlockHeader = false;
    // the editor has been asked for and its code is in
    this._editorReady = false;
  }
  static get properties() {
    return {
      ...super.properties,
      /**
       * Is table in edit-mode? Default is false (display mode).
       */
      editMode: {
        type: Boolean,
        attribute: "edit-mode",
        reflect: true,
      },
      /**
       * Opt-in: interpret this table as an OER Schema Rubric so that
       * Rubric/RubricScale/RubricCriterion/RubricLevel metadata is emitted.
       */
      rubricMode: {
        type: Boolean,
        attribute: "rubric-mode",
        reflect: true,
      },
      /**
       * Rubric style (analytic, holistic, single-point, checklist) emitted
       * as oer:rubricType when rubricMode is true.
       */
      rubricType: {
        type: String,
        attribute: "rubric-type",
      },
      /**
       * OER Schema type, "oer:Rubric" while rubricMode is on. Reflected so it
       * is also in server rendered HTML.
       */
      typeof: { type: String, reflect: true },
      /**
       * Render without the DDD block frame and header ("Data · Table"), for a
       * table embedded in another block that already names it: the caption
       * stays the table's accessible name, visually hidden, and download /
       * copy / print show as a small row above the table.
       */
      hideBlockHeader: {
        type: Boolean,
        attribute: "hide-block-header",
        reflect: true,
      },
    };
  }
  /**
   * Keep the OER type in step with rubricMode. Done in willUpdate (which also
   * runs during server rendering) and reflected, so the type is in the
   * server rendered HTML; it is removed again when rubricMode is turned off.
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // a server only ever draws the table
    if (this.editMode && !isServer) {
      this._loadEditor();
    }
    if (changedProperties.has("rubricMode")) {
      this.typeof = this.rubricMode ? "oer:Rubric" : undefined;
    }
  }

  /**
   * Load the editor's code, once, then draw it. The table stays in view until
   * then, and if the code can't be loaded.
   * @returns {Promise|undefined} settles when it is in, or could not be
   */
  _loadEditor() {
    if (this._editorReady) {
      return undefined;
    }
    if (globalThis.customElements.get(EDITOR_TAG)) {
      this._editorReady = true;
      this.requestUpdate();
      return undefined;
    }
    if (!this.__editorLoading) {
      this.__editorLoading = loadEditor()
        .then(() => {
          this._editorReady = true;
          this.requestUpdate();
        })
        .catch((e) => {
          console.warn("editable-table: the editor could not load", e);
        })
        .finally(() => {
          this.__editorLoading = null;
        });
    }
    return this.__editorLoading;
  }

  /**
   * An update that starts editing is complete once the editor is drawn
   */
  async getUpdateComplete() {
    const result = await super.getUpdateComplete();
    if (this.editMode && this.__editorLoading) {
      await this.__editorLoading;
      return super.getUpdateComplete();
    }
    return result;
  }

  get display() {
    return (
      this.shadowRoot && this.shadowRoot.querySelector("editable-table-display")
    );
  }

  get editor() {
    return (
      this.shadowRoot && this.shadowRoot.querySelector("editable-table-edit")
    );
  }

  _handleSync(e) {
    this.sync(e.detail);
  }

  sync(property) {
    // Only sync known reactive table properties: composed change events can
    // carry arbitrary detail, and blindly writing this[detail] would let any
    // bubbling event inject arbitrary properties onto the host.
    if (
      this.editor &&
      property &&
      this.constructor.properties &&
      property in this.constructor.properties
    ) {
      this[property] = this.editor[property];
    }
  }

  async _handleCellChanged(_e) {
    // ensure the DOM is updated to match the data
    if (this.editor && globalThis.HaxStore) {
      // if HAX is here, ensure we ignore activation
      globalThis.HaxStore.instance.activeBodyIgnoreActive(true);
      // sync the light DOM
      this.innerHTML = "";
      await this.appendChild(this.getTableHTML(true, true));
      // resume activation
      globalThis.HaxStore.instance.activeBodyIgnoreActive(false);
    }
  }

  /**
   * makes toggle focusable
   */
  focus() {
    // the half that shows may still be on its way (the editor, the first
    // time a table is edited), so it is looked for once it is drawn
    this.updateComplete.then(() => {
      const target = this.editMode && this.editor ? this.editor : this.display;
      if (target) {
        setTimeout(() => {
          target.focus();
        }, 1);
      }
    });
  }
  /**
   * Toggles between edit-mode and display mode.
   * @event toggle-edit-mode
   * @param {boolean} edit Toggle edit mode on? Default is toggle from current mode.
   */
  toggleEditMode(edit) {
    this.editMode = edit !== undefined ? edit : !this.editMode;
    this.focus();
    this.dispatchEvent(
      new CustomEvent("toggle-edit-mode", {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: this,
      }),
    );
  }
}
globalThis.customElements.define(EditableTable.tag, EditableTable);
export { EditableTable };
