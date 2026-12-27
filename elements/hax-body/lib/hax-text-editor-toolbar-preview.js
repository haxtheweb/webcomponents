/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxTextToolbarStyles } from "./hax-text-toolbar-styles.js";
import "./hax-plate-context.js";
import "./hax-text-editor-toolbar.js";

/**
 * `hax-text-editor-toolbar-preview`
 * The editor's own block bar, text toolbar and selection bubble on a sample
 * line, for an experience level and a set of hidden buttons that are not
 * saved yet (haxtheweb/issues#3574). It is a picture of them: nothing in it
 * can be clicked or focused, and `label` is what a screen reader says.
 */
class HaxTextEditorToolbarPreview extends DDD {
  static get tag() {
    return "hax-text-editor-toolbar-preview";
  }

  static get properties() {
    return {
      ...super.properties,
      /** "novice" or "expert" */
      audience: { type: String },
      /** ids of the hidden tools (hax-toolbar-tools.js) */
      hiddenButtons: { type: Array, attribute: false },
      /** text alternative for the picture */
      label: { type: String },
      /** the sample line, and the part of it drawn as selected */
      sampleText: { type: String, attribute: "sample-text" },
      selectedText: { type: String, attribute: "selected-text" },
    };
  }

  constructor() {
    super();
    this.audience = "expert";
    this.hiddenButtons = [];
    this.label = "";
    this.sampleText = "";
    this.selectedText = "";
    // what the bar says it is on; never on the page
    const page = globalThis.document.createElement("div");
    ["p", "p", "p"].forEach((tag) =>
      page.appendChild(globalThis.document.createElement(tag)),
    );
    this.__block = page.children[1];
    this.__alignment = { part: "alignment" };
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxTextToolbarStyles,
      css`
        :host {
          display: block;
        }
        .preview {
          color-scheme: var(--hax-ui-color-scheme);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-color);
        }
        #topcontextmenu,
        #bubble .hax-text-toolbar > .hax-selection-bubble[data-open] {
          margin: 0;
          max-width: 100%;
          animation: none;
          transition: none;
        }
        #topcontextmenu {
          position: relative;
          bottom: auto;
        }
        /* the insert tools stay in the bar and the bubble goes below the
           sample line, as it does under selected text on a page */
        .stage {
          position: relative;
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          justify-items: start;
          gap: var(--hax-ui-gap-md);
        }
        #bubble {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-start;
          gap: var(--hax-ui-gap-lg);
          max-width: 100%;
          /* as high with Text alignment hidden, so the page does not jump */
          min-height: 72px;
        }
        /* as high as its rows: the buttons wrap on a phone */
        .hax-text-toolbar::part(buttons) {
          height: auto;
        }
        .hax-text-toolbar,
        hax-plate-context {
          min-width: 0;
          max-width: 100%;
        }
        #bubble .hax-text-toolbar > .group:not(.hax-selection-bubble),
        #topcontextmenu .hax-text-toolbar > .hax-selection-bubble {
          display: none !important;
        }
        #bubble .hax-text-toolbar > .hax-selection-bubble[data-open] {
          position: relative;
          flex-wrap: wrap;
          z-index: 0;
          --hax-selection-bubble-tip-x: 40px;
        }
        #bubble
          .hax-text-toolbar
          > .hax-selection-bubble[data-more]
          > .hax-selection-more {
          flex-wrap: wrap;
        }
        #bubble
          .hax-text-toolbar
          > .hax-selection-bubble
          > .hax-selection-more
          > * {
          animation: none;
        }
        .sample {
          margin: 0;
          padding: var(--hax-ui-gap) var(--hax-ui-gap-md);
          line-height: 1.5;
        }
        .selected {
          background-color: var(--hax-ui-selected);
        }
      `,
    ];
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    if (
      changedProperties.has("audience") ||
      changedProperties.has("hiddenButtons")
    ) {
      this.__platform = {
        audience: this.audience,
        hiddenButtons: [...(this.hiddenButtons || [])],
      };
    }
  }

  render() {
    const novice = this.audience === "novice";
    const alignment =
      !novice && !this.__platform.hiddenButtons.includes("alignment");
    return html`<div class="preview" role="img" aria-label="${this.label}">
      <div class="stage" inert>
        <div id="topcontextmenu" more-open>
          <hax-plate-context
            class="hax-context-visible"
            more-open
            .previewPlatform="${this.__platform}"
            .activeNode="${this.__block}"
            .canMoveElement="${true}"
          ></hax-plate-context>
          ${this._toolbar()}
        </div>
        <p class="sample">
          <span class="selected">${this.selectedText}</span> ${this.sampleText}
        </p>
        ${
          novice
            ? nothing
            : html`<div id="bubble">
                ${this._toolbar()}
                ${
                  alignment
                    ? html`<hax-plate-context
                        .previewPlatform="${this.__alignment}"
                      ></hax-plate-context>`
                    : nothing
                }
              </div>`
        }
      </div>
    </div>`;
  }

  _toolbar() {
    return html`<hax-text-editor-toolbar
      class="hax-text-toolbar"
      bar-size="compact"
      always-expanded
      show="always"
      .previewPlatform="${this.__platform}"
    ></hax-text-editor-toolbar>`;
  }
}
globalThis.customElements.define(
  HaxTextEditorToolbarPreview.tag,
  HaxTextEditorToolbarPreview,
);
export { HaxTextEditorToolbarPreview };
