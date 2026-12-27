/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { HaxcmsAdminPanelStyles } from "../admin/HaxcmsAdminPanelStyles.js";
import { HaxcmsAdminSectionMixin } from "../admin/HaxcmsAdminSectionMixin.js";
import { renderAdminSchemaField } from "../admin/haxcms-admin-schema-field.js";
import { HaxUiAdminSidePanelFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { HAXCMSI18NMixin } from "../utils/HAXCMSI18NMixin.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminPrimitives,
  HaxUiAdminControls,
  HaxUiAdminIcons,
} from "@haxtheweb/hax-body/lib/hax-ui-styles.js";
import {
  TOOLBAR_TOOL_GROUPS,
  toolbarToolFor,
  toolbarToolTag,
} from "@haxtheweb/hax-body/lib/hax-toolbar-tools.js";
import "@haxtheweb/hax-body/lib/hax-text-editor-toolbar-preview.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

const AUDIENCES = ["novice", "expert"];

/**
 * `haxcms-editor-settings-dialog-ui`
 * The Editor admin section: the editor experience level (novice or
 * expert) with a toolbar preview, and which text toolbar buttons this site
 * shows (haxtheweb/issues#3574). Renders inside the one admin dialog
 * (haxcms-site-admin) and implements its section contract: it stages the
 * choice, reports it with `haxcms-admin-section-state`, and its `save()`
 * fires `haxcms-save-editor-settings`, with `hiddenButtons` only when they
 * changed.
 */
class HAXCMSEditorSettingsDialogUI extends HaxcmsAdminSectionMixin(
  HAXCMSI18NMixin(DDD),
) {
  static get tag() {
    return "haxcms-editor-settings-dialog-ui";
  }

  static get properties() {
    return {
      audience: { type: String },
      /** ids of the toolbar tools this site hides (hax-toolbar-tools.js) */
      hiddenButtons: { type: Array, attribute: false },
      busy: { type: Boolean, reflect: true },
      /** set by haxcms-site-admin: the shell owns the Save button */
      inShell: { type: Boolean, attribute: "in-shell", reflect: true },
    };
  }

  constructor() {
    super();
    this.audience = "expert";
    this.hiddenButtons = [];
    this.__baselineHidden = [];
    this.busy = false;
    this.inShell = false;
    this.__baseline = "expert";
    // after a save (or a refresh) the picks on screen stay; what counts as
    // changed is measured from the new values
    this.__storedChanged = () => {
      this._loadStored();
      this._emitState();
      this.requestUpdate();
    };
    this.audienceOptions = [
      { value: "novice", label: "Novice" },
      { value: "expert", label: "Expert" },
    ];

    this.t = this.t || {};
    this.t = {
      ...this.t,
      title: "Editor Settings",
      experienceLevel: "Experience Level",
      experienceLevelDescription:
        "Select the editor experience and preview the toolbar layout.",
      buttons: "Buttons",
      buttonsDescription:
        "Turn a button off to take it out of this site's text toolbar. Keyboard shortcuts and text already formatted keep working.",
      buttonsBlocks:
        "Headings, lists and quotes are blocks. Choose those in Blocks.",
      groupText: "Text",
      groupInsert: "Insert",
      groupParagraph: "Paragraph",
      buttonsHidden: "{n} hidden",
      bold: "Bold",
      italic: "Italic",
      underline: "Underline",
      strikethrough: "Cross out",
      highlight: "Highlight",
      subscript: "Subscript",
      superscript: "Superscript",
      code: "Code",
      keyboardKey: "Keyboard key",
      abbreviation: "Abbreviation",
      language: "Language",
      removeFormat: "Remove format",
      link: "Link",
      symbol: "Symbol",
      emoji: "Emoticon",
      icon: "Icon",
      alignment: "Text alignment",
      save: "Save",
      saving: "Saving…",
      novice: "Novice",
      expert: "Expert",
      toolbarPreviewAlt: "{audience} editing toolbar preview",
      previewNone: "no buttons",
      previewSelected: "Selected text",
      previewText: "shows these buttons.",
      savingEditorSettingsFailed: "Saving editor settings failed: {error}",
      changed: "changed",
    };

    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-editor-settings-dialog-ui.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      ...HaxUiAdminSidePanelFields,
      HaxcmsAdminPanelStyles,
      css`
        :host([busy]) {
          pointer-events: none;
          opacity: var(--ddd-opacity-80, 0.8);
        }
        h2 {
          margin: var(--hax-ui-gap-lg) 0 0;
          font-size: var(--ddd-font-size-xs, 16px);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        select {
          width: 100%;
          height: var(--ddd-textfield-height-sm, 40px);
          padding: 0 var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          font-family: var(--ddd-font-primary, sans-serif);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
        }
        select:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        .toolbar-preview {
          position: sticky;
          top: 0;
          z-index: 2;
          margin: 0 0 var(--hax-ui-gap-md);
          padding: var(--hax-ui-gap-md);
          border-bottom: 1px solid var(--hax-ui-line);
          background-color: var(--hax-ui-surface);
        }
        /* a small window needs its height for the switches */
        @media (max-height: 640px), (max-width: 600px) {
          .toolbar-preview {
            position: static;
          }
        }
        h4 {
          margin: var(--hax-ui-gap-lg) var(--hax-ui-gap-md) var(--hax-ui-gap);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .count {
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .status {
          margin: var(--hax-ui-gap-md) var(--hax-ui-gap-md) 0;
        }
        .standalone-actions {
          display: flex;
          justify-content: flex-end;
          padding-top: var(--ddd-spacing-4, 16px);
        }
        .standalone-actions button {
          height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          font: inherit;
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          cursor: pointer;
        }
        .standalone-actions button:hover {
          background-color: var(--hax-ui-hover);
        }
        .standalone-actions button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this._loadStored();
    this.audience = this.__baseline;
    this.hiddenButtons = [...this.__baselineHidden];
    this._emitState();
    globalThis.addEventListener(
      "hax-platform-config-changed",
      this.__storedChanged,
    );
  }

  /** what the site has saved: the values a change is measured from */
  _loadStored() {
    const platform = HAXStore.platformConfig || {};
    this.__baseline =
      AUDIENCES.indexOf(platform.audience) !== -1
        ? platform.audience
        : "expert";
    this.__baselineHidden = Array.isArray(platform.hiddenButtons)
      ? [...platform.hiddenButtons]
      : [];
  }

  disconnectedCallback() {
    globalThis.removeEventListener(
      "hax-platform-config-changed",
      this.__storedChanged,
    );
    super.disconnectedCallback();
  }

  /** labels of the fields whose value differs from what was loaded */
  get changedFields() {
    return [
      ...(this.audience !== this.__baseline ? [this.t.experienceLevel] : []),
      ...Object.values(TOOLBAR_TOOL_GROUPS)
        .flat()
        .filter((id) => this._buttonChanged(id))
        .map((id) => this.t[id]),
    ];
  }

  _buttonChanged(id) {
    return (
      this.hiddenButtons.includes(id) !== this.__baselineHidden.includes(id)
    );
  }

  _showButton(id, shown) {
    this.hiddenButtons = this.hiddenButtons
      .filter((hidden) => hidden !== id)
      .concat(shown ? [] : [id]);
    this._emitState();
  }

  /**
   * a group's tools that the chosen level's toolbar has. One whose block is
   * off in Blocks has no button to show or hide
   */
  _groupButtons(group) {
    return TOOLBAR_TOOL_GROUPS[group].filter((id) => {
      const tag = toolbarToolTag(id);
      return (
        toolbarToolFor(id, this.audience) &&
        (!tag ||
          (HAXStore.requiredPrimitives &&
            HAXStore.requiredPrimitives.has(tag)) ||
          HAXStore.platformAllows(tag))
      );
    });
  }

  /** mirrors the save handler: only "novice" or "expert" is accepted */
  get canSave() {
    return AUDIENCES.indexOf(this.audience) !== -1;
  }

  /** section contract: restore the value that was loaded */
  discard() {
    this.audience = this.__baseline;
    this.hiddenButtons = [...this.__baselineHidden];
    this._emitState();
    // a select the person changed keeps its own choice over ?selected
    this.updateComplete.then(() => {
      const select = this.shadowRoot
        ? this.shadowRoot.querySelector("#audience")
        : null;
      if (select) {
        select.value = this.audience;
      }
    });
  }

  render() {
    const changed = this.audience !== this.__baseline;
    const groups = [
      ["text", this.t.groupText],
      ["insert", this.t.groupInsert],
      ["paragraph", this.t.groupParagraph],
    ]
      .map(([group, label]) => [group, label, this._groupButtons(group)])
      .filter(([, , ids]) => ids.length > 0);
    const hidden = groups
      .flatMap(([, , ids]) => ids)
      .filter((id) => this.hiddenButtons.includes(id)).length;
    return html`
      ${!this.inShell ? html`<h2>${this.t.title}</h2>` : nothing}
      <!-- above the switches and in view while they scroll, so each change
           shows (haxtheweb/issues#3574) -->
      <div class="toolbar-preview">
        <hax-text-editor-toolbar-preview
          .audience="${this.audience}"
          .hiddenButtons="${this.hiddenButtons}"
          label="${this._previewLabel(groups)}"
          selected-text="${this.t.previewSelected}"
          sample-text="${this.t.previewText}"
        ></hax-text-editor-toolbar-preview>
      </div>
      <details open data-group="audience">
        <summary>
          <simple-icon-lite
            icon="${HaxUiAdminIcons.chevron}"
            aria-hidden="true"
          ></simple-icon-lite>
          <h3>${this.t.experienceLevel}</h3>
        </summary>
        <div class="fr fs" ?data-changed="${changed}">
          ${
            changed
              ? html`<span
                  class="dot"
                  role="img"
                  aria-label="${this.t.changed}: ${this.t.experienceLevel}"
                ></span>`
              : html`<span></span>`
          }
          <div>
            ${renderAdminSchemaField(
              this,
              {
                property: "audience",
                title: this.t.experienceLevel,
                description: this.t.experienceLevelDescription,
                inputMethod: "select",
                itemsList: AUDIENCES.map((value) => ({
                  value,
                  text: this.t[value],
                })),
              },
              this.audience,
              (prop, value) =>
                this._audienceChanged({
                  detail: { value: { audience: value } },
                }),
              changed,
            )}
          </div>
        </div>
      </details>
      <details open data-group="buttons">
        <summary>
          <simple-icon-lite
            icon="${HaxUiAdminIcons.chevron}"
            aria-hidden="true"
          ></simple-icon-lite>
          <h3>${this.t.buttons}</h3>
          ${
            hidden
              ? html`<span class="count"
                  >${this.t.buttonsHidden.replace("{n}", () => hidden)}</span
                >`
              : nothing
          }
        </summary>
        <p class="help status">
          ${this.t.buttonsDescription} ${this.t.buttonsBlocks}
        </p>
        ${groups.map(
          ([, label, ids]) => html`
            <h4>${label}</h4>
            ${ids.map((id) => this._renderButton(id))}
          `,
        )}
      </details>
      ${
        !this.inShell
          ? html`<div class="standalone-actions">
              <button type="button" class="save" @click="${this.save}">
                ${this.busy ? this.t.saving : this.t.save}
              </button>
            </div>`
          : nothing
      }
    `;
  }

  /** what the preview shows, in words */
  _previewLabel(groups) {
    const shown = groups
      .flatMap(([, , ids]) => ids)
      .filter((id) => !this.hiddenButtons.includes(id))
      .map((id) => this.t[id]);
    return `${this.t.toolbarPreviewAlt.replace(
      "{audience}",
      () => this.t[this.audience],
    )}: ${shown.length ? shown.join(", ") : this.t.previewNone}`;
  }

  _renderButton(id) {
    const changed = this._buttonChanged(id);
    return html`<div
      class="fr fs"
      data-button="${id}"
      ?data-changed="${changed}"
    >
      ${
        changed
          ? html`<span
              class="dot"
              role="img"
              aria-label="${this.t.changed}: ${this.t[id]}"
            ></span>`
          : html`<span></span>`
      }
      <div>
        ${renderAdminSchemaField(
          this,
          {
            property: `button-${id}`,
            title: this.t[id],
            inputMethod: "boolean",
          },
          !this.hiddenButtons.includes(id),
          (_prop, shown) => this._showButton(id, shown === true),
          changed,
        )}
      </div>
    </div>`;
  }

  _audienceChanged(e) {
    let value = "expert";
    if (e && e.target && typeof e.target.value === "string" && !e.detail) {
      value = e.target.value;
    } else if (e && e.detail && e.detail.value && e.detail.value.audience) {
      value = e.detail.value.audience;
    }
    this.audience = AUDIENCES.indexOf(value) !== -1 ? value : "expert";
    this._emitState();
  }

  /**
   * section contract: send the save. Fires the same
   * haxcms-save-editor-settings event and payload as before; the shell
   * waits for haxcms-admin-save-result.
   * @returns {boolean} true when a save was sent
   */
  save() {
    if (!this.canSave) {
      return false;
    }
    let sent = false;
    try {
      this.busy = true;
      this.dispatchEvent(
        new CustomEvent("haxcms-save-editor-settings", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            audience: this.audience,
            ...(this.hiddenButtons.some((id) => this._buttonChanged(id)) ||
            this.__baselineHidden.some((id) => this._buttonChanged(id))
              ? { hiddenButtons: [...this.hiddenButtons].sort() }
              : {}),
          },
        }),
      );
      sent = true;
      if (!this.inShell) {
        this.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            composed: true,
            cancelable: false,
            detail: false,
          }),
        );
      }
    } catch (error) {
      console.error("Saving editor settings failed:", error);
      HAXStore.toast(
        this.t.savingEditorSettingsFailed.replace(
          "{error}",
          () => error.message,
        ),
        5000,
        {},
        "fit-bottom",
      );
    }
    this.busy = false;
    return sent;
  }
}

globalThis.customElements.define(
  HAXCMSEditorSettingsDialogUI.tag,
  HAXCMSEditorSettingsDialogUI,
);
export { HAXCMSEditorSettingsDialogUI };
