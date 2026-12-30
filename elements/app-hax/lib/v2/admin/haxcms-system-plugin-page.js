/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * A plugin's own page in the workbench's Plugins area (spec/07 7.1a in
 * https://github.com/haxtheweb/haxcms-plugins), opened by Configure:
 *   - its settings form (GET / POST /system/api/v1/plugins/{plugin}/settings),
 *     drawn with simple-fields from the plugin's HAXSchema form. A secret
 *     field is never shown: it says whether it is set, and a value typed in
 *     replaces it (left empty, the saved one stays);
 *   - its screen, when its admin.yaml names one: the plugin's own GET
 *     operation answers a screen document (notice, stats, filters, form, table,
 *     actions, trace, compare) and this element draws it. Paging, filters and actions call the
 *     plugin again, so the plugin decides what is shown. A screen that needs
 *     more than those blocks is the plugin's own element instead (spec/07 7.1a,
 *     A screen of its own): it is loaded when its page opens, from this origin
 *     only, and reaches its plugin through the pluginHost property.
 * Every string a screen document sends is shown as text, never as HTML: lit escapes
 * every binding here and nothing is rendered with unsafeHTML.
 * @element haxcms-system-plugin-page
 * @fires plugin-page-close the person pressed Back
 * @fires plugin-page-unsaved a form on the screen, or the plugin's own screen, has changes to save, or none any more
 * @fires plugin-page-query the screen's query changed (detail: the query)
 */
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import {
  HaxUiDialogTitlebarStyles,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";

/**
 * A select's choices in the order the plugin wrote them. Handed over as a
 * list: given the map itself, the field sorts the choices by their keys, so
 * levels read Errors, Info, Warnings instead of Info, Warnings, Errors
 * (haxtheweb/issues#3593 W5).
 * @param {Object} options value -> label, as a plugin's settings declare them
 * @returns {Array<{value: string, text: string}>}
 */
export function choicesAsWritten(options) {
  return options && typeof options === "object"
    ? Object.keys(options).map((value) => ({ value, text: options[value] }))
    : [];
}
/** HAXSchema inputMethod -> simple-fields-field type; others are shown, not edited */
// the most a plugin's button sends of one file, whatever its screen says: the
// backends take requests up to 10 MB
const MAX_FILE_BYTES = 5 * 1024 * 1024;

/**
 * A text file's words. Spreadsheet programs still save CSV as Windows-1252 or
 * UTF-16, so what is not UTF-8 is read as what it most likely is.
 */
function fileText(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

const FIELD_TYPES = {
  textfield: "text",
  number: "number",
  boolean: "checkbox",
  select: "select",
  textarea: "textarea",
  url: "url",
  email: "email",
  colorpicker: "text",
  datepicker: "date",
};

/** a screen notice/stat level -> the HAX UI pill and callout tones */
const TONES = {
  info: "info",
  success: "on",
  warning: "warning",
  warn: "warning",
  error: "danger",
};

/** a settings value as typed text, for fields this page cannot edit */
function shown(value) {
  if (value === undefined || value === null || value === "") {
    return "—";
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/**
 * What draws a plugin's screen in a scope: { operation } or { element }, or
 * null when it has none there. A plugin turned on site by site only
 * (enableScopes: [site]) has a site-scope screen; every other screen is the
 * system's (spec/07 7.1a).
 */
export function haxcmsPluginScreen(plugin, scope) {
  const admin = plugin && plugin.admin;
  const screen = (admin && admin.screen) || {};
  if (!screen.operation && !screen.element) {
    return null;
  }
  const scopes = plugin && plugin.enableScopes;
  const siteOnly =
    Array.isArray(scopes) && scopes.length === 1 && scopes[0] === "site";
  return siteOnly === (scope === "site") ? screen : null;
}

/** plugin code is loaded from this page's own origin only */
function sameOrigin(url) {
  try {
    return new URL(String(url)).origin === globalThis.location.origin;
  } catch {
    return false;
  }
}

const plainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

export class HAXCMSSystemPluginPage extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-system-plugin-page";
  }

  static get properties() {
    return {
      ...super.properties,
      /** the plugin's registry entry (GET /system/api/v1/plugins) */
      plugin: { type: Object },
      /** system or site: where the page is, which decides its screen */
      scope: { type: String },
      /** the screen query to open with (from the address) */
      query: { type: Object },
      /** the backend to call; AppHaxAPI when unset (Site settings passes its site adapter) */
      api: { attribute: false },
      _form: { state: true },
      _values: { state: true },
      _secrets: { state: true },
      _formState: { state: true },
      _formMessage: { state: true },
      _screen: { state: true },
      _screenState: { state: true },
      _screenMessage: { state: true },
      _filters: { state: true },
      _drafts: { state: true },
      _selected: { state: true },
      _formats: { state: true },
      _confirming: { state: true },
      _busy: { state: true },
      /** the plugin's own screen element, once it is loaded */
      _element: { state: true },
    };
  }

  constructor() {
    super();
    this.plugin = null;
    this.scope = "system";
    this.query = {};
    this.api = null;
    this._form = null;
    this._values = {};
    this._secrets = {};
    // loading | ready | saving | failed
    this._formState = "loading";
    this._formMessage = null;
    this._screen = null;
    this._screenState = "loading";
    this._screenMessage = null;
    this._filters = {};
    // what is typed in the screen's forms and not sent yet, by _formKey
    this._drafts = {};
    this._selected = new Set();
    this._formats = {};
    this._confirming = null;
    this._busy = false;
    this._element = null;
    this.__unsaved = false;
    this.t = {
      back: "Plugins",
      backLabel: "Back to the plugin list",
      settings: "Settings",
      noSettings: "This plugin has no settings.",
      loadingSettings: "Loading settings…",
      settingsFailed: "Settings could not be loaded.",
      save: "Save settings",
      saving: "Saving…",
      saved: "Settings saved.",
      saveFailed: "Settings were not saved.",
      noChanges: "No changes",
      secretSet: "Set. Type a new value to replace it.",
      secretUnset: "Not set.",
      notEditable: "Set by the system; it cannot be changed here.",
      addRow: "Add another",
      remove: "Remove",
      removeRow: "Remove {number} from {list}",
      stillNeeds: "Still needed before it can run",
      loadingScreen: "Loading…",
      screenFailed: "This screen could not be loaded.",
      tryAgain: "Try again",
      applyFilters: "Apply filters",
      clearFilters: "Clear",
      previous: "Previous",
      next: "Next",
      pageOf: "Page {page} of {pages}",
      showing: "{from}–{to} of {total}",
      perPage: "Per page",
      selectRow: "Select row {n}",
      rowNumber: "row {n}",
      selectAll: "Select all on this page",
      selectedCount: "{n} selected",
      format: "Format",
      cancel: "Cancel",
      confirm: "Confirm",
      done: "Done.",
      actionFailed: "That did not work.",
      fieldNeeded: "{field} is needed.",
      close: "Close",
      levelInfo: "Info",
      levelWarn: "Warning",
      levelError: "Error",
      leaveTitle: "Leave with unsaved changes?",
      leaveText: "What you changed on this screen has not been saved.",
      stay: "Stay",
      discardAndLeave: "Discard changes",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-system-plugin-page.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      ...HaxUiAdminSimpleFields,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          display: block;
        }
        .top {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-3);
          margin-bottom: var(--ddd-spacing-4);
        }
        .top h3 {
          margin: 0;
          font-size: var(--ddd-font-size-s);
          font-weight: var(--ddd-font-weight-bold);
          flex: 1 1 auto;
        }
        section {
          margin-bottom: var(--ddd-spacing-6);
        }
        h4 {
          margin: 0 0 var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-bold);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .intro {
          margin: 0 0 var(--ddd-spacing-3);
          color: var(
            --hax-ui-muted,
            light-dark(
              var(--ddd-theme-default-coalyGray),
              var(--ddd-theme-default-limestoneLight)
            )
          );
        }
        .form {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: var(--ddd-spacing-3);
          max-width: 640px;
        }
        .list {
          display: grid;
          gap: var(--ddd-spacing-3);
          justify-items: start;
          min-width: 0;
          margin: 0;
          padding: var(--ddd-spacing-3);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
        }
        .list legend {
          padding: 0 var(--ddd-spacing-1);
          font-weight: var(--ddd-font-weight-bold);
        }
        .list .intro {
          margin: 0;
        }
        .list .row {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: var(--ddd-spacing-2);
          justify-items: start;
          width: 100%;
          padding-bottom: var(--ddd-spacing-3);
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .list .row simple-fields-field {
          width: 100%;
        }
        .fixed dt {
          font-weight: var(--ddd-font-weight-bold);
        }
        .fixed dd {
          margin: 0 0 var(--ddd-spacing-1);
          font-family: var(--ddd-font-mono, monospace);
          word-break: break-word;
        }
        .fixed p {
          margin: 0;
        }
        .acts {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2);
          margin-top: var(--ddd-spacing-3);
        }
        .stats {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-3);
          margin: 0 0 var(--ddd-spacing-4);
          padding: 0;
          list-style: none;
        }
        .stats li {
          min-width: 96px;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          border: var(--ddd-border-xs);
          border-color: var(
            --hax-ui-border,
            light-dark(
              var(--ddd-theme-default-limestoneGray),
              var(--ddd-theme-default-slateGray)
            )
          );
          border-radius: var(--ddd-radius-sm);
        }
        .stats .value {
          display: block;
          font-size: var(--ddd-font-size-s);
          font-weight: var(--ddd-font-weight-bold);
        }
        .filters {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          gap: var(--ddd-spacing-3);
          margin-bottom: var(--ddd-spacing-4);
        }
        .filters simple-fields-field {
          min-width: 200px;
          flex: 1 1 200px;
          max-width: 320px;
        }
        form.record {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-3);
          max-width: 640px;
          margin-bottom: var(--ddd-spacing-6);
        }
        form.record h5 {
          margin: 0;
          font-size: var(--ddd-font-size-3xs);
        }
        .table-wrap {
          overflow-x: auto;
        }
        .table-wrap ~ .table-wrap {
          margin-top: var(--ddd-spacing-4);
        }
        table {
          width: 100%;
          border-collapse: collapse;
          font-size: var(--ddd-font-size-4xs);
        }
        caption {
          text-align: start;
          font-weight: var(--ddd-font-weight-bold);
          padding-bottom: var(--ddd-spacing-2);
        }
        th,
        td {
          text-align: start;
          vertical-align: top;
          padding: var(--ddd-spacing-2);
          border-bottom: var(--ddd-border-xs);
          border-color: var(
            --hax-ui-border,
            light-dark(
              var(--ddd-theme-default-limestoneGray),
              var(--ddd-theme-default-slateGray)
            )
          );
        }
        td.code {
          font-family: var(--ddd-font-mono, monospace);
          overflow-wrap: anywhere;
        }
        td.number,
        th.number {
          text-align: end;
        }
        .check-col {
          width: 40px;
        }
        /* the checkbox's label names the row for assistive tech; the column
           is the visible cue */
        simple-fields-field.row-check::part(label) {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
        .paging {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2);
          margin-top: var(--ddd-spacing-3);
        }
        .paging .where {
          flex: 1 1 auto;
        }
        .paging simple-fields-field {
          width: 180px;
        }
        .download {
          display: inline-flex;
          align-items: flex-end;
          gap: var(--ddd-spacing-2);
        }
        .download simple-fields-field {
          width: 180px;
        }
        dialog {
          max-width: min(480px, 92vw);
          padding: 0;
          border: none;
          border-radius: var(--ddd-radius-sm);
          background: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          color: inherit;
        }
        .dlg-body {
          padding: var(--ddd-spacing-4);
        }
        .dlg-acts {
          display: flex;
          justify-content: flex-end;
          gap: var(--ddd-spacing-2);
          padding: 0 var(--ddd-spacing-4) var(--ddd-spacing-4);
        }
        .row-action-col {
          width: 1%;
          white-space: nowrap;
        }
        /* the row being shown (its key is in the query) reads as picked: a
           heavier border and weight, not color alone */
        .row-action-col .hax-ui-btn[aria-pressed="true"] {
          border-color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-bold);
        }
        .trace-block,
        .compare-block {
          margin-block: var(--hax-ui-gap-md);
        }
        .compare-block:focus-visible {
          outline: 2px solid var(--hax-ui-accent-strong);
          outline-offset: 4px;
        }
        haxcms-plugin-multi-select {
          flex: 1 1 100%;
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
      `,
    ];
  }

  /* ----------------------------------------------------------------
   * Backend
   * ---------------------------------------------------------------- */

  _api() {
    // Site settings hands over the site adapter (haxtheweb/issues#3506)
    if (this.api) {
      return this.api;
    }
    if (
      globalThis.AppHaxAPI &&
      typeof globalThis.AppHaxAPI.requestAvailability === "function"
    ) {
      return globalThis.AppHaxAPI.requestAvailability();
    }
    return globalThis.AppHaxAPI && globalThis.AppHaxAPI.instance
      ? globalThis.AppHaxAPI.instance
      : null;
  }

  /** a call's outcome: { ok, data } or { ok: false, status, message } */
  _outcome(response) {
    if (
      !response ||
      typeof response !== "object" ||
      Object.keys(response).length === 0
    ) {
      return { ok: false, status: 0, message: "" };
    }
    const status = Number(response.status || 200);
    if (status >= 400) {
      const body = response.body || response.data || {};
      return {
        ok: false,
        status,
        message:
          response.message ||
          (body && (body.message || body.error)) ||
          response.error ||
          "",
      };
    }
    return {
      ok: true,
      data:
        "data" in response && response.data !== undefined
          ? response.data
          : response,
    };
  }

  async _core(key, data) {
    const api = this._api();
    if (!api || typeof api.makeCall !== "function") {
      return { ok: false, status: 0, message: "" };
    }
    try {
      return this._outcome(await api.makeCall(key, data));
    } catch (e) {
      return { ok: false, status: 0, message: e && e.message ? e.message : "" };
    }
  }

  async _pluginCall(operation, options) {
    const api = this._api();
    if (!api || typeof api.callPluginOperation !== "function") {
      return { ok: false, status: 0, message: "" };
    }
    try {
      const answer = await api.callPluginOperation(
        this.plugin.id,
        operation,
        options,
      );
      return options && options.download
        ? { ok: !!(answer && answer.ok), response: answer }
        : this._outcome(answer);
    } catch (e) {
      return { ok: false, status: 0, message: e && e.message ? e.message : "" };
    }
  }

  get _screenOperation() {
    return (haxcmsPluginScreen(this.plugin, this.scope) || {}).operation || "";
  }

  get _screenElement() {
    return (haxcmsPluginScreen(this.plugin, this.scope) || {}).element || "";
  }

  get _title() {
    const admin = this.plugin && this.plugin.admin;
    return (
      (admin && admin.panel && admin.panel.title) ||
      (this.plugin && (this.plugin.title || this.plugin.id)) ||
      ""
    );
  }

  willUpdate(changed) {
    if (super.willUpdate) {
      super.willUpdate(changed);
    }
    // the list reloads the registry after a save and hands over a new entry
    // for the same plugin: only a different plugin loads the page again, so
    // what the person was doing on the screen (selection, page) stays
    if (
      changed.has("plugin") &&
      this.plugin &&
      this.plugin.id &&
      this.plugin.id !== this.__loadedId
    ) {
      this.__loadedId = this.plugin.id;
      this._loadSettings();
      this._setUnsaved(false);
      this._element = null;
      this._drafts = {};
      this._screenMessage = null;
      if (this.plugin.status === "active") {
        if (this._screenOperation) {
          this._loadScreen(this.query || {});
        } else if (this._screenElement) {
          this.__elementQuery = { ...(this.query || {}) };
          this._openElement();
        }
      }
    }
  }

  /* ----------------------------------------------------------------
   * Settings
   * ---------------------------------------------------------------- */

  /** a settings form this scope saves (spec/03 settingsEditable) */
  get _hasSettings() {
    return !!this.plugin.settingsForm && this.plugin.settingsEditable !== false;
  }

  async _loadSettings() {
    if (!this._hasSettings) {
      this._form = null;
      this._formState = "ready";
      return;
    }
    this._formState = "loading";
    const result = await this._core("getSystemPluginSettings", {
      plugin: this.plugin.id,
    });
    if (!result.ok) {
      this._formState = "failed";
      return;
    }
    this._applySettings(result.data || {});
    this._formState = "ready";
  }

  _applySettings(view) {
    this._form = view;
    const values = {};
    const fields = Array.isArray(view.fields) ? view.fields : [];
    fields.forEach((f) => {
      const v = view.values ? view.values[f.property] : undefined;
      if (!(v && typeof v === "object" && v.secret === true)) {
        values[f.property] = v;
      }
    });
    this._values = values;
    this._secrets = {};
  }

  _isSecret(f) {
    const v = this._form && this._form.values && this._form.values[f.property];
    return f["x-secret"] === true || !!(v && typeof v === "object" && v.secret);
  }

  /** what changed since the form loaded: only those values are sent */
  _changes() {
    const out = {};
    const saved = (this._form && this._form.values) || {};
    Object.keys(this._values).forEach((k) => {
      const before = saved[k];
      if (JSON.stringify(before) !== JSON.stringify(this._values[k])) {
        out[k] = this._values[k];
      }
    });
    Object.keys(this._secrets).forEach((k) => {
      if (this._secrets[k] !== "") {
        out[k] = this._secrets[k];
      }
    });
    return out;
  }

  /**
   * The button that opened this page (Configure) went away with the list:
   * the page's name takes focus, not the dialog's Close button
   * (haxtheweb/issues#3559 S79)
   */
  firstUpdated(changed) {
    if (super.firstUpdated) {
      super.firstUpdated(changed);
    }
    this._focus("#page-title");
  }

  _focus(selector) {
    const target = this.shadowRoot && this.shadowRoot.querySelector(selector);
    if (target) {
      target.focus({ preventScroll: true });
    }
  }

  async saveSettings() {
    const values = this._changes();
    if (!Object.keys(values).length) {
      return;
    }
    // a save draws the plugin's own screen again, so what is unsaved on it
    // would be lost
    if (this.__unsaved) {
      this._ifLeaving(() => this.saveSettings());
      return;
    }
    this._formState = "saving";
    this._formMessage = null;
    const result = await this._core("saveSystemPluginSettings", {
      plugin: this.plugin.id,
      values,
    });
    if (!result.ok) {
      this._formState = "ready";
      this._formMessage = {
        tone: "danger",
        text: result.message
          ? `${this.t.saveFailed} ${result.message}`
          : this.t.saveFailed,
      };
      return;
    }
    this._applySettings(result.data || {});
    this._formState = "ready";
    this._formMessage = { tone: "on", text: this.t.saved };
    if (this._screenElement && this.plugin.status === "active") {
      this._openElement();
    }
    // Save has nothing left to do and turns off: focus goes to what it did
    this.updateComplete.then(() => this._focus("#form-message"));
    this.dispatchEvent(
      new CustomEvent("plugin-settings-saved", {
        bubbles: true,
        composed: true,
        detail: { plugin: this.plugin.id, status: (result.data || {}).status },
      }),
    );
  }

  _renderField(f) {
    const id = `setting-${f.property}`;
    if (this._isSecret(f)) {
      const v = this._form.values[f.property];
      const set = !!(v && v.set);
      return html`<simple-fields-field
        class="hax-ui-simple-field"
        id="${id}"
        type="password"
        autocomplete="new-password"
        label="${f.title || f.property}"
        description="${f.description ? `${f.description} ` : ""}${set ? this.t.secretSet : this.t.secretUnset}"
        ?required="${f.required === true && !set}"
        .value="${this._secrets[f.property] || ""}"
        @value-changed="${(e) => {
          this._secrets = {
            ...this._secrets,
            [f.property]: (e.detail && e.detail.value) || "",
          };
        }}"
      ></simple-fields-field>`;
    }
    if (f.inputMethod === "array" && Array.isArray(f.properties)) {
      return this._renderList(f, id);
    }
    const type = FIELD_TYPES[f.inputMethod];
    if (!type) {
      return html`<dl class="fixed">
        <dt>${f.title || f.property}</dt>
        <dd>${shown(this._values[f.property])}</dd>
        <dd class="intro">${f.description || this.t.notEditable}</dd>
      </dl>`;
    }
    const value = this._values[f.property];
    return html`<simple-fields-field
      class="hax-ui-simple-field"
      id="${id}"
      type="${type}"
      label="${f.title || f.property}"
      description="${f.description || ""}"
      ?required="${f.required === true}"
      .itemsList="${type === "select" ? choicesAsWritten(f.options) : []}"
      .value="${type === "checkbox" ? !!value : value === undefined || value === null ? "" : value}"
      @value-changed="${(e) => {
        let next = e.detail ? e.detail.value : undefined;
        if (type === "number" && next !== "" && next !== null) {
          next = Number(next);
        }
        if (type === "checkbox") {
          next = !!next;
        }
        this._values = { ...this._values, [f.property]: next };
      }}"
    ></simple-fields-field>`;
  }

  /** a list setting's rows, as saved or as changed here */
  _listOf(f) {
    const value = this._values[f.property];
    return Array.isArray(value) ? value : [];
  }

  _setList(f, rows) {
    this._values = { ...this._values, [f.property]: rows };
  }

  /**
   * A list setting: one group of fields for each row, a button to take a row
   * away and one to add another (it was shown as its raw JSON before,
   * haxtheweb/issues#3596)
   */
  _renderList(f, id) {
    const rows = this._listOf(f);
    const kinds = f.properties.filter((p) => FIELD_TYPES[p.inputMethod]);
    return html`<fieldset class="list" id="${id}">
      <legend>${f.title || f.property}</legend>
      ${f.description ? html`<p class="intro">${f.description}</p>` : nothing}
      ${rows.map(
        (row, i) =>
          html`<div class="row" role="group">
            ${kinds.map((p) => {
              const type = FIELD_TYPES[p.inputMethod];
              const value = row?.[p.property];
              return html`<simple-fields-field
                class="hax-ui-simple-field"
                type="${type}"
                label="${p.title || p.property}"
                description="${p.description || ""}"
                ?required="${p.required === true}"
                .itemsList="${type === "select" ? choicesAsWritten(p.options) : []}"
                .value="${type === "checkbox" ? !!value : (value ?? "")}"
                @value-changed="${(e) => {
                  let next = e.detail ? e.detail.value : undefined;
                  if (type === "checkbox") {
                    next = !!next;
                  } else if (
                    type === "number" &&
                    next !== "" &&
                    next !== null
                  ) {
                    next = Number(next);
                  }
                  // the field also reports the value it is drawn with
                  if (next === (this._listOf(f)[i]?.[p.property] ?? "")) {
                    return;
                  }
                  this._setList(
                    f,
                    this._listOf(f).map((r, n) =>
                      n === i ? { ...r, [p.property]: next } : r,
                    ),
                  );
                }}"
              ></simple-fields-field>`;
            })}
            <button
              type="button"
              class="hax-ui-btn"
              aria-label="${this.t.removeRow
                .replace("{number}", () => String(i + 1))
                .replace("{list}", () => f.title || f.property)}"
              @click="${() => {
                this._setList(
                  f,
                  this._listOf(f).filter((_, n) => n !== i),
                );
                this.updateComplete.then(() => this._focus(`#${id}-add`));
              }}"
            >
              <simple-icon-lite
                icon="${HaxUiAdminIcons.delete}"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.remove}
            </button>
          </div>`,
      )}
      <button
        type="button"
        class="hax-ui-btn"
        id="${id}-add"
        @click="${() => {
          const row = {};
          kinds.forEach((p) => {
            row[p.property] = p.inputMethod === "boolean" ? false : "";
          });
          this._setList(f, [...this._listOf(f), row]);
          this.updateComplete.then(() =>
            this._focus(`#${id} .row:last-of-type simple-fields-field`),
          );
        }}"
      >
        <simple-icon-lite
          icon="${HaxUiAdminIcons.add}"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.addRow}
      </button>
    </fieldset>`;
  }

  _renderSettings() {
    if (!this._hasSettings) {
      return nothing;
    }
    let body = nothing;
    if (this._formState === "loading") {
      body = html`<p class="hax-ui-empty" role="status">
        ${this.t.loadingSettings}
      </p>`;
    } else if (this._formState === "failed") {
      body = html`<div class="hax-ui-callout" data-tone="warning">
        <p>${this.t.settingsFailed}</p>
        <button
          type="button"
          class="hax-ui-btn"
          @click="${() => this._loadSettings()}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.refresh}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.tryAgain}
        </button>
      </div>`;
    } else {
      const fields =
        this._form && Array.isArray(this._form.fields) ? this._form.fields : [];
      const unmet =
        this._form && Array.isArray(this._form.unmet) ? this._form.unmet : [];
      const changes = Object.keys(this._changes()).length;
      body = fields.length
        ? html`
            ${
              unmet.length
                ? html`<div class="hax-ui-callout" data-tone="warning">
                    <p>
                      <strong>${this.t.stillNeeds}:</strong>
                      ${unmet.map((u) => u.message || u.key || "").join("; ")}
                    </p>
                  </div>`
                : nothing
            }
            <form
              class="form"
              @submit="${(e) => {
                e.preventDefault();
                this.saveSettings();
              }}"
            >
              ${fields.map((f) => this._renderField(f))}
              <div class="acts">
                <button
                  type="submit"
                  class="hax-ui-btn primary"
                  ?disabled="${!changes || this._formState === "saving"}"
                >
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.check}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this._formState === "saving" ? this.t.saving : this.t.save}
                </button>
                ${
                  this._formMessage
                    ? html`<p
                        id="form-message"
                        tabindex="-1"
                        class="hax-ui-message"
                        role="status"
                        data-tone="${this._formMessage.tone}"
                      >
                        ${this._formMessage.text}
                      </p>`
                    : !changes
                      ? html`<span class="intro">${this.t.noChanges}</span>`
                      : nothing
                }
              </div>
            </form>
          `
        : html`<p class="hax-ui-empty">${this.t.noSettings}</p>`;
    }
    return html`<section aria-labelledby="settings-title">
      <h4 id="settings-title">${this.t.settings}</h4>
      ${body}
    </section>`;
  }

  /* ----------------------------------------------------------------
   * Screen
   * ---------------------------------------------------------------- */

  async _loadScreen(query = {}) {
    this._screenState = this._screen ? "refreshing" : "loading";
    const result = await this._pluginCall(this._screenOperation, { query });
    if (!result.ok) {
      this._screenState = "failed";
      return;
    }
    const doc = result.data || {};
    this._screen = doc && Array.isArray(doc.blocks) ? doc : null;
    this._screenState = this._screen ? "ready" : "failed";
    const filters = (this._screen ? this._screen.blocks : []).find(
      (b) => b && b.type === "filters",
    );
    this._filters = { ...((filters && filters.values) || {}) };
    this._selected = new Set();
    this.dispatchEvent(
      new CustomEvent("plugin-page-query", {
        bubbles: true,
        composed: true,
        detail: { plugin: this.plugin.id, query: doc.query || query },
      }),
    );
  }

  /* ----------------------------------------------------------------
   * A screen the plugin draws itself
   * ---------------------------------------------------------------- */

  /**
   * Load the plugin's element and put a new one on the page. Where its
   * module is comes from the contributions response, which marks it as a
   * screen; anything else, or a module on another origin, is refused.
   */
  async _openElement() {
    const tag = this._screenElement;
    const id = this.plugin.id;
    const token = (this.__elementToken = (this.__elementToken || 0) + 1);
    this._element = null;
    this._setUnsaved(false);
    this._screenState = "loading";
    const result = await this._core("getSystemPluginContributions", {});
    const listed =
      result.ok && result.data && Array.isArray(result.data.admin)
        ? result.data.admin
        : [];
    const entry = listed.find(
      (e) => e && e.plugin === id && e.tag === tag && e.screen === true,
    );
    let element = null;
    if (entry && sameOrigin(entry.import)) {
      try {
        if (!globalThis.customElements.get(tag)) {
          await import(entry.import);
        }
        const defined = globalThis.customElements.get(tag);
        const made = defined ? globalThis.document.createElement(tag) : null;
        element = made instanceof defined ? made : null;
      } catch (e) {
        console.warn(`plugin ${id}: ${tag} failed to load`, e);
      }
    }
    // another plugin's page, or a newer draw of this one, won
    if (token !== this.__elementToken) {
      return;
    }
    if (!element) {
      this._screenState = "failed";
      return;
    }
    element.pluginHost = this._pluginHost(token);
    this._element = element;
    this._screenState = "ready";
  }

  /**
   * What a plugin's own screen gets (spec/07 7.1a, pluginHost): calls to its
   * own operations, its place in the address, and the page's messages. It
   * never holds a token. `token` is the draw it belongs to: an element that
   * was replaced can no longer speak for the page.
   */
  _pluginHost(token) {
    const { id } = this.plugin;
    const current = () => token === this.__elementToken;
    const query = () => structuredClone(this.__elementQuery || {});
    const api = this._api();
    const site =
      this.scope === "site" && api && typeof api.siteInfo === "function"
        ? api.siteInfo()
        : null;
    return Object.freeze({
      plugin: Object.freeze({ id, title: this.plugin.title || id }),
      scope: this.scope === "site" ? "site" : "system",
      site: site ? Object.freeze(site) : null,
      call: async (operation, options = {}) => {
        const { params, query: values, body } = options || {};
        let answer = null;
        try {
          answer = await api.callPluginOperation(id, String(operation), {
            params: plainObject(params) ? params : {},
            query: plainObject(values) ? values : {},
            body: plainObject(body) ? body : {},
          });
        } catch (e) {
          answer = { status: 500, message: e && e.message ? e.message : "" };
        }
        const outcome = this._outcome(answer);
        if (!outcome.ok) {
          throw Object.assign(
            new Error(outcome.message || this.t.actionFailed),
            {
              status: outcome.status,
              body: (answer && (answer.body || answer.data)) || null,
            },
          );
        }
        return outcome.data;
      },
      get query() {
        return query();
      },
      setQuery: (values) => {
        if (!current() || !plainObject(values)) {
          return;
        }
        this.__elementQuery = structuredClone(values);
        this.dispatchEvent(
          new CustomEvent("plugin-page-query", {
            bubbles: true,
            composed: true,
            detail: { plugin: id, query: query() },
          }),
        );
      },
      setUnsaved: (value) => {
        if (current()) {
          this._setUnsaved(value === true);
        }
      },
      notify: (message, level = "info") => {
        if (current()) {
          this._screenMessage = {
            tone: this._tone(level),
            text: String(message),
          };
        }
      },
    });
  }

  /** what is around this page asks before leaving while this is true */
  _setUnsaved(unsaved) {
    if (this.__unsaved === unsaved) {
      return;
    }
    this.__unsaved = unsaved;
    this.dispatchEvent(
      new CustomEvent("plugin-page-unsaved", {
        bubbles: true,
        composed: true,
        detail: { plugin: this.__loadedId, unsaved },
      }),
    );
  }

  /** ask first when the plugin's own screen has unsaved changes */
  _ifLeaving(proceed) {
    if (!this.__unsaved) {
      proceed();
      return;
    }
    this._runAction({
      label: this.t.leaveTitle,
      confirm: this.t.leaveText,
      variant: "danger",
      icon: HaxUiAdminIcons.delete,
      yes: this.t.discardAndLeave,
      no: this.t.stay,
      run: () => {
        this._drafts = {};
        this._setUnsaved(false);
        proceed();
      },
    });
  }

  /** back to the plugin list, asking first when there is something to lose */
  close() {
    this._ifLeaving(() =>
      this.dispatchEvent(
        new CustomEvent("plugin-page-close", { bubbles: true, composed: true }),
      ),
    );
  }

  /** the query the screen was last drawn for, as the plugin echoed it */
  get _query() {
    return (this._screen && this._screen.query) || this.query || {};
  }

  _requery(changes) {
    this._loadScreen({ ...this._query, ...changes });
  }

  _tone(level) {
    return TONES[level] || "muted";
  }

  _renderNotice(b) {
    return html`<div
      class="hax-ui-callout"
      data-tone="${this._tone(b.level || "info")}"
    >
      <p>${b.text}</p>
    </div>`;
  }

  _renderStats(b) {
    return html`<ul class="stats">
      ${(b.items || []).map(
        (s) =>
          html`<li>
            <span class="value">${s.value}</span>
            ${
              s.level
                ? html`<span
                    class="hax-ui-pill"
                    data-tone="${this._tone(s.level)}"
                    >${s.label}</span
                  >`
                : html`<span>${s.label}</span>`
            }
          </li>`,
      )}
    </ul>`;
  }

  _renderFilters(b) {
    const fields = Array.isArray(b.fields) ? b.fields : [];
    return html`<form
      class="filters"
      @submit="${(e) => {
        e.preventDefault();
        this._requery({ ...this._filters, page: 1 });
      }}"
    >
      ${fields.map((f) => {
        const type = FIELD_TYPES[f.inputMethod] || "text";
        const v = this._filters[f.property];
        if (type === "select" && f.multiple === true) {
          return this._renderMultiple(f, v);
        }
        return html`<simple-fields-field
          class="hax-ui-simple-field"
          type="${type}"
          label="${f.title || f.property}"
          description="${f.description || nothing}"
          .itemsList="${type === "select" ? choicesAsWritten(f.options) : []}"
          .value="${type === "checkbox" ? !!v : v === undefined || v === null ? "" : v}"
          @value-changed="${(e) => {
            this._filters = {
              ...this._filters,
              [f.property]: e.detail ? e.detail.value : "",
            };
          }}"
        ></simple-fields-field>`;
      })}
      <button type="submit" class="hax-ui-btn">
        <simple-icon-lite
          icon="${HaxUiAdminIcons.search}"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.applyFilters}
      </button>
      <button
        type="button"
        class="hax-ui-btn ghost"
        @click="${() => {
          const cleared = {};
          fields.forEach((f) => {
            cleared[f.property] = "";
          });
          this._filters = cleared;
          this._requery({ ...cleared, page: 1 });
        }}"
      >
        <simple-icon-lite
          icon="${HaxUiAdminIcons.close}"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.clearFilters}
      </button>
    </form>`;
  }

  /**
   * A form keeps what is typed under its id and what it is about, so the
   * draft for one record never turns up in another's.
   */
  _formKey(b) {
    return JSON.stringify([b.id, b.body || {}]);
  }

  /** the value a form's field starts with, "" or false when it has none */
  _startOf(b, f) {
    const value = (b.values || {})[f.property];
    if (f.inputMethod === "boolean") {
      return !!value;
    }
    return value === undefined || value === null ? "" : value;
  }

  _setDraft(b, f, raw) {
    const key = this._formKey(b);
    const draft = { ...(this._drafts[key] || {}) };
    const value = f.inputMethod === "boolean" ? !!raw : raw === null ? "" : raw;
    if (value === undefined || value === this._startOf(b, f)) {
      delete draft[f.property];
    } else {
      draft[f.property] = value;
    }
    const drafts = { ...this._drafts };
    delete drafts[key];
    if (Object.keys(draft).length) {
      drafts[key] = draft;
    }
    this._drafts = drafts;
    this._setUnsaved(Object.keys(drafts).length > 0);
  }

  _dropDraft(b) {
    const drafts = { ...this._drafts };
    delete drafts[this._formKey(b)];
    this._drafts = drafts;
    this._setUnsaved(Object.keys(drafts).length > 0);
  }

  /** the query value that opened a form, cleared once it is done with */
  _closeForm(b) {
    this._dropDraft(b);
    return this._loadScreen({
      ...this._query,
      ...(b.param ? { [b.param]: "" } : {}),
    });
  }

  async _sendForm(b, form) {
    if (this._busy) {
      return;
    }
    const fields = Array.isArray(b.fields) ? b.fields : [];
    const draft = this._drafts[this._formKey(b)] || {};
    const values = {};
    for (const f of fields) {
      const value = Object.hasOwn(draft, f.property)
        ? draft[f.property]
        : this._startOf(b, f);
      if (f.required === true && String(value).trim() === "") {
        const field = form.querySelector(`[data-property="${f.property}"]`);
        if (field) {
          field.focus();
        }
        this._screenMessage = {
          tone: "danger",
          text: this.t.fieldNeeded.replace("{field}", () => f.title),
        };
        return;
      }
      values[f.property] =
        f.inputMethod === "number" && value !== "" ? Number(value) : value;
    }
    this._busy = true;
    this._screenMessage = null;
    const result = await this._pluginCall(b.operation, {
      body: { ...(b.body || {}), ...values },
    });
    this._busy = false;
    const data = result.data || {};
    if (!result.ok) {
      this._screenMessage = {
        tone: "danger",
        text: result.message || data.error || this.t.actionFailed,
      };
      return;
    }
    this._screenMessage = { tone: "on", text: data.message || this.t.done };
    await this._closeForm(b);
    await this.updateComplete;
    this._focusForm();
  }

  /** put the keyboard at a form that just opened, or was just sent */
  _focusForm(param = "") {
    const form = this.shadowRoot.querySelector(
      param ? `form.record[data-param="${param}"]` : "form.record",
    );
    const field = form && form.querySelector("simple-fields-field");
    if (field) {
      field.focus();
      form.scrollIntoView({ block: "nearest" });
    }
  }

  /** Fields and one button, to add or change one record (spec/07 7.1a). */
  _renderForm(b) {
    const fields = Array.isArray(b.fields) ? b.fields : [];
    const draft = this._drafts[this._formKey(b)] || {};
    const id = `form-${b.id}`;
    return html`<form
      class="record"
      data-param="${b.param || nothing}"
      aria-labelledby="${b.title ? id : nothing}"
      novalidate
      @submit="${(e) => {
        e.preventDefault();
        this._sendForm(b, e.currentTarget);
      }}"
    >
      ${b.title ? html`<h5 id="${id}">${b.title}</h5>` : nothing}
      ${fields.map((f) => {
        const type = FIELD_TYPES[f.inputMethod] || "text";
        return html`<simple-fields-field
          class="hax-ui-simple-field"
          data-property="${f.property}"
          type="${type}"
          label="${f.title || f.property}"
          description="${f.description || nothing}"
          ?required="${f.required === true}"
          .itemsList="${type === "select" ? choicesAsWritten(f.options) : []}"
          .value="${
            Object.hasOwn(draft, f.property)
              ? draft[f.property]
              : this._startOf(b, f)
          }"
          @value-changed="${(e) =>
            this._setDraft(b, f, e.detail ? e.detail.value : "")}"
        ></simple-fields-field>`;
      })}
      <div class="acts">
        <button
          type="submit"
          class="hax-ui-btn primary"
          ?disabled="${this._busy}"
        >
          <simple-icon-lite
            icon="${b.icon || HaxUiAdminIcons.check}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${b.label}
        </button>
        ${
          b.param
            ? html`<button
                type="button"
                class="hax-ui-btn ghost"
                ?disabled="${this._busy}"
                @click="${() => {
                  this._screenMessage = null;
                  this._closeForm(b);
                }}"
              >
                <simple-icon-lite
                  icon="${HaxUiAdminIcons.close}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${this.t.cancel}
              </button>`
            : nothing
        }
      </div>
    </form>`;
  }

  /**
   * A select filter that takes several options (spec/07 7.1a): its value is
   * their keys joined with commas. Loaded the first time a screen has one.
   */
  _renderMultiple(f, value) {
    if (!globalThis.customElements.get("haxcms-plugin-multi-select")) {
      import("./haxcms-plugin-multi-select.js");
    }
    return html`<haxcms-plugin-multi-select
      .label="${f.title || f.property}"
      .description="${f.description || ""}"
      .options="${f.options || {}}"
      .value="${value ? String(value) : ""}"
      @value-changed="${(e) => {
        this._filters = { ...this._filters, [f.property]: e.detail.value };
      }}"
    ></haxcms-plugin-multi-select>`;
  }

  _cell(col, value) {
    if (value === null || value === undefined) {
      return "";
    }
    if (col.kind === "time") {
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
    }
    if (col.kind === "level") {
      const label =
        value === "error"
          ? this.t.levelError
          : value === "warn" || value === "warning"
            ? this.t.levelWarn
            : value === "info"
              ? this.t.levelInfo
              : String(value);
      return html`<span class="hax-ui-pill" data-tone="${this._tone(value)}"
        >${label}</span
      >`;
    }
    return String(value);
  }

  _renderTable(b) {
    const columns = Array.isArray(b.columns) ? b.columns : [];
    const rows = Array.isArray(b.rows) ? b.rows : [];
    const select = b.select === true && !!b.rowKey;
    // a button on every row that redraws the screen with param set to the
    // row's key (the log plugin's Replay); needs rowKey
    const rowAction =
      b.rowAction &&
      typeof b.rowAction === "object" &&
      b.rowAction.label &&
      /^[a-zA-Z][a-zA-Z0-9]*$/.test(String(b.rowAction.param || "")) &&
      b.rowKey
        ? b.rowAction
        : null;
    const keys = select ? rows.map((r) => r[b.rowKey]) : [];
    const allOn =
      select && keys.length && keys.every((k) => this._selected.has(k));
    return html`
      ${
        rows.length
          ? html`<div
              class="table-wrap"
              role="region"
              tabindex="0"
              aria-label="${b.caption}"
            >
              <table>
                <caption>
                  ${b.caption}
                </caption>
                <thead>
                  <tr>
                    ${
                      select
                        ? html`<th class="check-col" scope="col">
                            <simple-fields-field
                              type="checkbox"
                              label="${this.t.selectAll}"
                              class="hax-ui-simple-field row-check"
                              .value="${!!allOn}"
                              @value-changed="${(e) => {
                                // the field also reports the value it was
                                // drawn with: only a change of the whole
                                // page's state selects or clears it
                                const want = !!(e.detail && e.detail.value);
                                const all = keys.every((k) =>
                                  this._selected.has(k),
                                );
                                if (want === all) {
                                  return;
                                }
                                const next = new Set(this._selected);
                                keys.forEach((k) =>
                                  want ? next.add(k) : next.delete(k),
                                );
                                this._selected = next;
                              }}"
                            ></simple-fields-field>
                          </th>`
                        : nothing
                    }
                    ${columns.map(
                      (c) =>
                        html`<th
                          scope="col"
                          class="${c.kind === "number" ? "number" : ""}"
                        >
                          ${c.label}
                        </th>`,
                    )}
                    ${
                      rowAction
                        ? html`<th scope="col" class="row-action-col">
                            ${rowAction.label}
                          </th>`
                        : nothing
                    }
                  </tr>
                </thead>
                <tbody>
                  ${rows.map(
                    (r, i) =>
                      html`<tr>
                        ${
                          select
                            ? html`<td class="check-col">
                                <simple-fields-field
                                  type="checkbox"
                                  class="hax-ui-simple-field row-check"
                                  label="${this.t.selectRow.replace(
                                    "{n}",
                                    () => i + 1,
                                  )}"
                                  .value="${this._selected.has(r[b.rowKey])}"
                                  @value-changed="${(e) => {
                                    const want = !!(e.detail && e.detail.value);
                                    if (
                                      want === this._selected.has(r[b.rowKey])
                                    ) {
                                      return;
                                    }
                                    const next = new Set(this._selected);
                                    if (want) {
                                      next.add(r[b.rowKey]);
                                    } else {
                                      next.delete(r[b.rowKey]);
                                    }
                                    this._selected = next;
                                  }}"
                                ></simple-fields-field>
                              </td>`
                            : nothing
                        }
                        ${columns.map(
                          (c) =>
                            html`<td class="${c.kind || "text"}">
                              ${this._cell(c, r[c.key])}
                            </td>`,
                        )}
                        ${
                          rowAction
                            ? html`<td class="row-action-col">
                                <button
                                  type="button"
                                  class="hax-ui-btn"
                                  data-testid="haxcms-system-plugin-page-row-action"
                                  aria-pressed="${
                                    String(this._query[rowAction.param]) ===
                                    String(r[b.rowKey])
                                      ? "true"
                                      : "false"
                                  }"
                                  ?disabled="${this._busy}"
                                  @click="${() =>
                                    this._runRowAction(
                                      rowAction.param,
                                      String(r[b.rowKey]),
                                    )}"
                                >
                                  ${
                                    rowAction.icon
                                      ? html`<simple-icon-lite
                                          icon="${rowAction.icon}"
                                          aria-hidden="true"
                                        ></simple-icon-lite>`
                                      : nothing
                                  }
                                  ${rowAction.label}<span class="sr-only"
                                    >,
                                    ${this.t.rowNumber.replace(
                                      "{n}",
                                      () => i + 1,
                                    )}</span
                                  >
                                </button>
                              </td>`
                            : nothing
                        }
                      </tr>`,
                  )}
                </tbody>
              </table>
            </div>`
          : html`<p class="hax-ui-empty">${b.empty || ""}</p>`
      }
      ${b.paging ? this._renderPaging(b.paging) : nothing}
    `;
  }

  _renderPaging(paging) {
    const size = Math.max(1, Number(paging.pageSize) || 1);
    const pages = Math.max(1, Math.ceil((Number(paging.total) || 0) / size));
    const page = Math.min(Math.max(1, Number(paging.page) || 1), pages);
    const from = paging.total ? (page - 1) * size + 1 : 0;
    const to = Math.min(page * size, Number(paging.total) || 0);
    const sizes = Array.isArray(paging.pageSizes) ? paging.pageSizes : [];
    return html`<div class="paging">
      <span class="where"
        >${this.t.showing
          .replace("{from}", () => from)
          .replace("{to}", () => to)
          .replace("{total}", () => paging.total || 0)}
        ·
        ${this.t.pageOf
          .replace("{page}", () => page)
          .replace("{pages}", () => pages)}</span
      >
      ${
        sizes.length
          ? html`<simple-fields-field
              type="select"
              class="hax-ui-simple-field"
              label="${this.t.perPage}"
              .options="${Object.fromEntries(sizes.map((s) => [String(s), String(s)]))}"
              .value="${String(size)}"
              @value-changed="${(e) => {
                const next = Number(e.detail && e.detail.value);
                if (next && next !== size) {
                  this._requery({ pageSize: next, page: 1 });
                }
              }}"
            ></simple-fields-field>`
          : nothing
      }
      <button
        type="button"
        class="hax-ui-btn ghost"
        ?disabled="${page <= 1 || this._screenState === "refreshing"}"
        @click="${() => this._requery({ page: page - 1 })}"
      >
        <simple-icon-lite
          icon="${HaxUiAdminIcons.chevronLeft}"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.previous}
      </button>
      <button
        type="button"
        class="hax-ui-btn ghost"
        ?disabled="${page >= pages || this._screenState === "refreshing"}"
        @click="${() => this._requery({ page: page + 1 })}"
      >
        ${this.t.next}
        <simple-icon-lite
          icon="${HaxUiAdminIcons.chevron}"
          aria-hidden="true"
        ></simple-icon-lite>
      </button>
    </div>`;
  }

  /** the request an action sends (spec/07 7.1a, The screen) */
  _actionRequest(a) {
    const body = { ...(a.body || {}) };
    const query = {};
    if (a.filters) {
      if (a.download) {
        Object.assign(query, this._filters);
      } else {
        body.filters = { ...this._filters };
      }
    }
    if (a.selection === "required") {
      body.ids = [...this._selected];
    }
    if (a.download) {
      const param = a.download.param || "format";
      query[param] =
        this._formats[a.id] ||
        (a.download.formats && a.download.formats[0]
          ? a.download.formats[0].value
          : "");
    }
    return { body, query };
  }

  /** an action that sends a file asks for it first (spec/07 7.1a) */
  _pickFile(a) {
    const input = globalThis.document.createElement("input");
    input.type = "file";
    input.accept = (Array.isArray(a.file.accept) ? a.file.accept : []).join(
      ",",
    );
    input.addEventListener("change", () => {
      if (input.files && input.files[0]) {
        this._sendFile(a, input.files[0]);
      }
    });
    input.click();
  }

  /** read a chosen file here and send its text; nothing is uploaded or kept */
  async _sendFile(a, file) {
    const max = Math.min(Number(a.file.maxBytes) || 0, MAX_FILE_BYTES);
    this._screenMessage = null;
    if (file.size > max) {
      this._screenMessage = { tone: "danger", text: a.file.tooBig };
      return;
    }
    this._busy = true;
    let text;
    try {
      text = fileText(await file.arrayBuffer());
    } catch {
      this._busy = false;
      this._screenMessage = { tone: "danger", text: this.t.actionFailed };
      return;
    }
    await this._doAction(a, { name: file.name, text });
  }

  _runAction(a) {
    if (a.file && typeof a.file === "object") {
      this._pickFile(a);
      return;
    }
    if (a.confirm) {
      this._confirming = a;
      this.updateComplete.then(() => {
        const dialog = this.shadowRoot.querySelector("#confirm");
        if (dialog && typeof dialog.showModal === "function" && !dialog.open) {
          dialog.showModal();
        }
      });
      return;
    }
    this._doAction(a);
  }

  _closeConfirm() {
    const dialog = this.shadowRoot && this.shadowRoot.querySelector("#confirm");
    if (dialog && dialog.open) {
      dialog.close();
    }
    this._confirming = null;
  }

  async _doAction(a, file = null) {
    this._closeConfirm();
    if (typeof a.run === "function") {
      a.run();
      return;
    }
    this._busy = true;
    this._screenMessage = null;
    const request = this._actionRequest(a);
    if (a.download) {
      const result = await this._pluginCall(a.operation, {
        query: request.query,
        download: true,
      });
      this._busy = false;
      if (!result.ok) {
        this._screenMessage = { tone: "danger", text: this.t.actionFailed };
        return;
      }
      await this._save(result.response, `${this.plugin.id}-export`);
      return;
    }
    const result = await this._pluginCall(a.operation, {
      body: file ? { ...request.body, file } : request.body,
      query: request.query,
    });
    this._busy = false;
    const data = result.data || {};
    this._screenMessage = result.ok
      ? { tone: "on", text: data.message || this.t.done }
      : {
          tone: "danger",
          text: result.message || data.error || this.t.actionFailed,
        };
    this._requery({});
  }

  /** save a file answer under the name its Content-Disposition gives */
  async _save(response, fallback) {
    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") || "";
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    // the name is only ever a file name: anything with a path in it is dropped
    let name = match ? decodeURIComponent(match[1]).trim() : "";
    if (!name || /[\\/]/.test(name)) {
      name = fallback;
    }
    const url = URL.createObjectURL(blob);
    const a = globalThis.document.createElement("a");
    a.href = url;
    a.download = name;
    this.shadowRoot.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  _renderActions(b) {
    const items = Array.isArray(b.items) ? b.items : [];
    return html`<div class="acts">
      ${items.map((a) => {
        const variant =
          a.variant === "danger"
            ? "danger"
            : a.variant === "primary"
              ? "primary"
              : "";
        const needsRows = a.selection === "required" && !this._selected.size;
        const button = html`<button
          type="button"
          class="hax-ui-btn ${variant}"
          ?disabled="${needsRows || this._busy}"
          @click="${() => this._runAction(a)}"
        >
          <simple-icon-lite
            icon="${a.icon || (a.download ? HaxUiAdminIcons.download : HaxUiAdminIcons.check)}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${a.label}${
            a.selection === "required" && this._selected.size
              ? html` (${this._selected.size})`
              : nothing
          }
        </button>`;
        if (!a.download || !Array.isArray(a.download.formats)) {
          return button;
        }
        return html`<span class="download">
          <simple-fields-field
            type="select"
            class="hax-ui-simple-field"
            label="${this.t.format}"
            .options="${Object.fromEntries(a.download.formats.map((f) => [f.value, f.label]))}"
            .value="${this._formats[a.id] || (a.download.formats[0] || {}).value || ""}"
            @value-changed="${(e) => {
              this._formats = {
                ...this._formats,
                [a.id]: (e.detail && e.detail.value) || "",
              };
            }}"
          ></simple-fields-field>
          ${button}
        </span>`;
      })}
    </div>`;
  }

  /**
   * A trace block: one transaction in the spec/06 export format, and maybe a
   * second to compare with, drawn by the trace player. The player is loaded
   * the first time a screen holds one.
   */
  _renderTrace(b) {
    if (!b.trace || typeof b.trace !== "object") {
      return nothing;
    }
    if (!globalThis.customElements.get("haxcms-trace-player")) {
      import("@haxtheweb/haxcms-trace-player/haxcms-trace-player.js");
    }
    const both = b.compare && typeof b.compare === "object";
    return html`<div
      class="trace-block"
      role="region"
      aria-label="${b.caption || ""}"
    >
      <haxcms-trace-player
        .traces="${both ? [b.trace, b.compare] : [b.trace]}"
        .traceId="${b.trace.trace ? String(b.trace.trace) : "trace-1"}"
        .compareId="${
          both ? (b.compare.trace ? String(b.compare.trace) : "trace-2") : ""
        }"
        .view="${both ? "compare" : ""}"
      ></haxcms-trace-player>
    </div>`;
  }

  /** a compare block: two versions of a page, side by side */
  _renderCompare(b) {
    if (!plainObject(b.left) || !plainObject(b.right)) {
      return nothing;
    }
    if (!globalThis.customElements.get("haxcms-plugin-compare")) {
      import("./haxcms-plugin-compare.js");
    }
    return html`<div
      class="compare-block"
      role="region"
      tabindex="-1"
      aria-label="${b.caption || ""}"
    >
      <haxcms-plugin-compare
        .caption="${b.caption || ""}"
        .left="${b.left}"
        .right="${b.right}"
      ></haxcms-plugin-compare>
    </div>`;
  }

  /** a row's button redraws the screen; a comparison it opens gets focus */
  async _runRowAction(param, key) {
    this._screenMessage = null;
    await this._loadScreen({ ...this._query, [param]: key });
    await this.updateComplete;
    const compare = this.shadowRoot.querySelector(".compare-block");
    this._focusForm(param);
    if (compare) {
      // drawn, so there is something to scroll to the first time too
      await globalThis.customElements.whenDefined("haxcms-plugin-compare");
      await compare.firstElementChild.updateComplete;
      compare.scrollIntoView({ block: "start" });
      compare.focus({ preventScroll: true });
    }
  }

  _renderBlock(b) {
    if (!b || typeof b !== "object") {
      return nothing;
    }
    switch (b.type) {
      case "notice":
        return this._renderNotice(b);
      case "stats":
        return this._renderStats(b);
      case "filters":
        return this._renderFilters(b);
      case "form":
        return this._renderForm(b);
      case "table":
        return this._renderTable(b);
      case "actions":
        return this._renderActions(b);
      case "trace":
        return this._renderTrace(b);
      case "compare":
        return this._renderCompare(b);
      default:
        return nothing;
    }
  }

  _renderScreen() {
    if (
      !(this._screenOperation || this._screenElement) ||
      this.plugin.status !== "active"
    ) {
      return nothing;
    }
    let body = nothing;
    if (this._screenState === "loading") {
      body = html`<p class="hax-ui-empty" role="status">
        ${this.t.loadingScreen}
      </p>`;
    } else if (this._screenState === "failed") {
      body = html`<div class="hax-ui-callout" data-tone="warning">
        <p>${this.t.screenFailed}</p>
        <button
          type="button"
          class="hax-ui-btn"
          @click="${() =>
            this._screenElement
              ? this._openElement()
              : this._loadScreen(this._query)}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.refresh}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.tryAgain}
        </button>
      </div>`;
    } else if (this._screenElement) {
      // the page's name is this screen's heading; the element starts below it
      return html`<section aria-labelledby="page-title">
        <p
          class="hax-ui-message"
          role="status"
          data-tone="${this._screenMessage ? this._screenMessage.tone : ""}"
          ?hidden="${!this._screenMessage}"
        >
          ${this._screenMessage ? this._screenMessage.text : ""}
        </p>
        ${this._element}
      </section>`;
    } else {
      body = html`
        ${
          this._screen.description
            ? html`<p class="intro">${this._screen.description}</p>`
            : nothing
        }
        <p
          class="hax-ui-message"
          role="status"
          data-tone="${this._screenMessage ? this._screenMessage.tone : ""}"
          ?hidden="${!this._screenMessage}"
        >
          ${this._screenMessage ? this._screenMessage.text : ""}
        </p>
        ${this._screen.blocks.map((b) => this._renderBlock(b))}
        <p class="sr-only" role="status" aria-live="polite">
          ${
            this._selected.size
              ? this.t.selectedCount.replace("{n}", () => this._selected.size)
              : ""
          }
        </p>
      `;
    }
    return html`<section aria-labelledby="screen-title">
      <h4 id="screen-title">
        ${(this._screen && this._screen.title) || this._title}
      </h4>
      ${body}
    </section>`;
  }

  _renderConfirm() {
    const a = this._confirming;
    return html`<dialog
      id="confirm"
      role="alertdialog"
      @close="${dialogClosedSound}"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-text"
      @cancel="${(e) => {
        e.preventDefault();
        this._closeConfirm();
      }}"
    >
      ${
        a
          ? html`<div class="hax-ui-dialog-titlebar">
                <h3 class="hax-ui-dialog-title" id="confirm-title">
                  ${a.label}
                </h3>
                <button
                  type="button"
                  class="hax-ui-dialog-close"
                  aria-label="${this.t.close}"
                  @click="${() => this._closeConfirm()}"
                >
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.close}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                </button>
              </div>
              <div class="dlg-body"><p id="confirm-text">${a.confirm}</p></div>
              <div class="dlg-acts">
                <button
                  type="button"
                  class="hax-ui-btn ghost"
                  autofocus
                  @click="${() => this._closeConfirm()}"
                >
                  ${a.no || this.t.cancel}
                </button>
                <button
                  type="button"
                  class="hax-ui-btn ${a.variant === "danger" ? "danger" : "primary"}"
                  @click="${() => this._doAction(a)}"
                >
                  <simple-icon-lite
                    icon="${a.icon || HaxUiAdminIcons.check}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${a.yes || this.t.confirm}
                </button>
              </div>`
          : nothing
      }
    </dialog>`;
  }

  render() {
    if (!this.plugin) {
      return nothing;
    }
    return html`
      <div class="top">
        <button
          type="button"
          class="hax-ui-btn ghost"
          aria-label="${this.t.back}: ${this.t.backLabel}"
          @click="${() => this.close()}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.back}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.back}
        </button>
        <h3 id="page-title" tabindex="-1">${this._title}</h3>
        <code>${this.plugin.id}</code>
      </div>
      ${this._renderSettings()} ${this._renderScreen()} ${this._renderConfirm()}
    `;
  }
}

globalThis.customElements.define(
  HAXCMSSystemPluginPage.tag,
  HAXCMSSystemPluginPage,
);
