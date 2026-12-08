/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { HAXStore } from "./hax-store.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { HaxTrayBrowserStyles } from "./hax-tray-browser-styles.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/a11y-collapse/a11y-collapse.js";

/**
 * `hax-template-manager`
 * @element hax-template-manager
 * Rename and delete the templates people saved (haxtheweb/issues#3052),
 * under the Templates tab. Only templates from the template provider (mine,
 * this site) are listed: plugin and design-system ones can't be changed.
 * Delete asks twice, like the outline's Delete selected.
 */
class HaxTemplateManager extends I18NMixin(LitElement) {
  static get tag() {
    return "hax-template-manager";
  }
  constructor() {
    super();
    // [{ details: { title, sourceLabel }, templateRef: { scope, id } }]
    this.templates = [];
    this.editing = null;
    this.draftTitle = "";
    this.armed = null;
    this.busy = false;
    this.status = "";
    this.t = {
      manageTemplates: "Manage saved templates",
      rename: "Rename",
      saveName: "Save name",
      cancel: "Cancel",
      delete: "Delete",
      confirmDelete: "Confirm delete",
      templateName: "Template name",
      renamed: "Renamed to {title}",
      deletedTemplate: "Deleted {title}",
      templateActionFailed: "That didn't work: {message}",
    };
    this.registerLocalization({
      context: this,
      namespace: "hax",
    });
  }
  static get properties() {
    return {
      ...super.properties,
      templates: { type: Array },
      editing: { type: String, attribute: false },
      draftTitle: { type: String, attribute: false },
      armed: { type: String, attribute: false },
      busy: { type: Boolean, attribute: false },
      status: { type: String, attribute: false },
    };
  }
  static get styles() {
    return [
      ...HaxTrayBrowserStyles,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: block;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        :host([hidden]) {
          display: none;
        }
        ul {
          list-style: none;
          margin: 0;
          padding: 0 var(--hax-ui-gap-lg);
        }
        li {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap);
          padding: var(--hax-ui-gap) 0;
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .name {
          flex: 1 1 8rem;
          min-width: 0;
          overflow-wrap: anywhere;
        }
        .source {
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        simple-fields-field {
          flex: 1 1 100%;
          margin: 0;
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap);
        }
        .status {
          min-height: 1em;
          padding: 0 var(--hax-ui-gap-lg);
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
      `,
    ];
  }
  _key(template) {
    return `${template.templateRef.scope}/${template.templateRef.id}`;
  }
  _format(text, values) {
    return Object.keys(values).reduce(
      (out, key) => out.split(`{${key}}`).join(values[key]),
      text || "",
    );
  }
  render() {
    const list = (this.templates || []).filter((item) => item.templateRef);
    if (list.length === 0) {
      return html``;
    }
    return html`
      <a11y-collapse
        heading="${this.t.manageTemplates}"
        heading-button
        icon="hax:admin-chevron"
      >
        <ul>
          ${list.map((template) => this._row(template))}
        </ul>
        <div class="status" role="status">${this.status}</div>
      </a11y-collapse>
    `;
  }
  _row(template) {
    const key = this._key(template);
    const title = template.details.title;
    if (this.editing === key) {
      return html`<li>
        <simple-fields-field
          class="hax-ui-simple-field compact"
          type="text"
          label="${this.t.templateName}"
          maxlength="200"
          required
          .value="${this.draftTitle}"
          @value-changed="${(e) => {
            this.draftTitle = e.detail.value || "";
          }}"
          @keydown="${(e) => this._renameKey(e, template)}"
        ></simple-fields-field>
        <span class="actions">
          <button
            type="button"
            class="hax-ui-btn primary"
            ?disabled="${this.busy || this.draftTitle.trim() === ""}"
            @click="${() => this._rename(template)}"
          >
            <simple-icon-lite icon="icons:check"></simple-icon-lite>
            ${this.t.saveName}
          </button>
          <button
            type="button"
            class="hax-ui-btn ghost"
            @click="${this._stopEditing}"
          >
            <simple-icon-lite icon="hax:admin-close"></simple-icon-lite>
            ${this.t.cancel}
          </button>
        </span>
      </li>`;
    }
    const armed = this.armed === key;
    return html`<li>
      <span class="name"
        >${title}
        <span class="source">${template.details.sourceLabel || ""}</span></span
      >
      <span class="actions">
        <button
          type="button"
          class="hax-ui-btn ghost"
          ?disabled="${this.busy}"
          @click="${() => this._startEditing(template)}"
        >
          <simple-icon-lite icon="editor:mode-edit"></simple-icon-lite>
          ${this.t.rename}
        </button>
        <button
          type="button"
          class="hax-ui-btn ${armed ? "danger-fill" : "danger"}"
          data-testid="hax-template-manager-delete"
          ?disabled="${this.busy}"
          @click="${() => this._deleteClick(template)}"
          @keydown="${this._disarmKey}"
        >
          <simple-icon-lite icon="icons:delete"></simple-icon-lite>
          ${armed ? this.t.confirmDelete : this.t.delete}
        </button>
      </span>
    </li>`;
  }
  _startEditing(template) {
    this.armed = null;
    this.editing = this._key(template);
    this.draftTitle = template.details.title;
    this.updateComplete.then(() => {
      const field = this.shadowRoot.querySelector("simple-fields-field");
      if (field && field.focus) field.focus();
    });
  }
  _stopEditing() {
    this.editing = null;
    this.draftTitle = "";
  }
  _renameKey(e, template) {
    if (e.key === "Enter") {
      e.preventDefault();
      this._rename(template);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this._stopEditing();
    }
  }
  _disarmKey(e) {
    if (e.key === "Escape" && this.armed) {
      e.stopPropagation();
      this.armed = null;
    }
  }
  async _rename(template) {
    const title = this.draftTitle.trim();
    const provider = HAXStore.templateProvider;
    if (!provider || title === "" || this.busy) {
      return;
    }
    this.busy = true;
    try {
      const ref = template.templateRef;
      await provider.rename(ref.scope, ref.id, title);
      this.status = this._format(this.t.renamed, { title });
      this._stopEditing();
      HAXStore.templatesChanged();
    } catch (e) {
      this.status = this._format(this.t.templateActionFailed, {
        message: e && e.message ? e.message : "",
      });
    }
    this.busy = false;
  }
  async _deleteClick(template) {
    const key = this._key(template);
    if (this.armed !== key) {
      this.armed = key;
      return;
    }
    const provider = HAXStore.templateProvider;
    if (!provider || this.busy) {
      return;
    }
    this.busy = true;
    try {
      const ref = template.templateRef;
      await provider.remove(ref.scope, ref.id);
      this.status = this._format(this.t.deletedTemplate, {
        title: template.details.title,
      });
      this.armed = null;
      HAXStore.templatesChanged();
    } catch (e) {
      this.status = this._format(this.t.templateActionFailed, {
        message: e && e.message ? e.message : "",
      });
    }
    this.busy = false;
  }
}
globalThis.customElements.define(HaxTemplateManager.tag, HaxTemplateManager);
export { HaxTemplateManager };
