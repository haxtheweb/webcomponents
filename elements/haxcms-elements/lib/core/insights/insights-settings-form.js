/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import { InsightsStyles } from "./insights-styles.js";
import {
  cachedInsightsRecord,
  onInsightsRecordChange,
  saveInsightsSettings,
} from "./insights-records.js";

/**
 * `insights-settings-form`
 * A few of a site's Reports settings with one Save, used inside the Reports
 * screens (haxtheweb/issues#3574). A field is a whole number with a default,
 * or a choice of intervals that can be off. Only what changed is sent; a
 * field at its default is stored as "the default", so a later change to the
 * defaults still reaches the site.
 *
 * @fires insights-settings-saved - detail `{ changes }`
 * @element insights-settings-form
 */
class InsightsSettingsForm extends I18NMixin(LitElement) {
  static get tag() {
    return "insights-settings-form";
  }

  static get properties() {
    return {
      /**
       * [{ key, label, help, min, max, standard }] for a number, or
       * [{ key, label, help, options: [{ value, text }] }] for a choice,
       * where value "" is off
       */
      fields: { type: Array, attribute: false },
      _draft: { state: true },
      _saving: { state: true },
      _message: { state: true },
      _failed: { state: true },
    };
  }

  constructor() {
    super();
    this.fields = [];
    this._draft = {};
    this._saving = false;
    this._message = "";
    this._failed = false;
    this.__unsubscribe = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      save: "Save",
      saving: "Saving…",
      useDefaults: "Use defaults",
      saved: "Saved",
      saveFailed: "These settings could not be saved.",
      wholeNumber: "{label}: a whole number from {min} to {max}",
      daysOption: "{n} days",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/insights-settings-form.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.__unsubscribe = onInsightsRecordChange(() => this.requestUpdate());
  }

  disconnectedCallback() {
    if (this.__unsubscribe) {
      this.__unsubscribe();
      this.__unsubscribe = null;
    }
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      ...InsightsStyles,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: block;
          container-type: normal;
        }
        form {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-lg);
          margin: 0;
        }
        .fields {
          display: grid;
          grid-template-columns: repeat(
            auto-fit,
            minmax(min(100%, 220px), 1fr)
          );
          gap: var(--hax-ui-gap-lg);
          align-items: start;
        }
        /* one choice: a menu, not a bar across the screen */
        .fields.one {
          max-width: 480px;
        }
        simple-fields-field.hax-ui-simple-field {
          margin: 0;
        }
        /* said below the field, not in its help tip */
        .help {
          margin: var(--hax-ui-gap) 0 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .acts {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
        }
        .message {
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .message[data-tone="danger"] {
          color: var(--hax-ui-danger);
        }
      `,
    ];
  }

  _stored(field) {
    const record = cachedInsightsRecord();
    const value = record && record.settings ? record.settings[field.key] : null;
    return Number.isInteger(value) ? value : null;
  }

  /** what a field shows with nothing typed */
  _shown(field) {
    const stored = this._stored(field);
    if (stored !== null) {
      return String(stored);
    }
    return field.options ? "" : String(field.standard);
  }

  _value(field) {
    return Object.prototype.hasOwnProperty.call(this._draft, field.key)
      ? this._draft[field.key]
      : this._shown(field);
  }

  /** the options, with a stored interval that is not one of them added */
  _options(field) {
    const stored = this._stored(field);
    if (
      stored === null ||
      field.options.some((o) => o.value === String(stored))
    ) {
      return field.options;
    }
    return field.options.concat([
      {
        value: String(stored),
        text: this.t.daysOption.replace("{n}", () => stored),
      },
    ]);
  }

  _edit(field, e) {
    const value = String(
      e && e.detail && e.detail.value !== undefined && e.detail.value !== null
        ? e.detail.value
        : "",
    ).trim();
    // the field also reports the value it was rendered with
    if (value === this._value(field)) {
      return;
    }
    this._draft = { ...this._draft, [field.key]: value };
    this._message = "";
  }

  /** what to store for a field, or undefined when it is not valid */
  _parse(field, value) {
    if (field.options) {
      return value === "" ? null : Number(value);
    }
    if (!/^\d{1,9}$/.test(value)) {
      return undefined;
    }
    const n = Number(value);
    if (n < field.min || n > field.max) {
      return undefined;
    }
    return n === field.standard ? null : n;
  }

  async _send(changes) {
    if (Object.keys(changes).length === 0) {
      this._draft = {};
      this._failed = false;
      this._message = this.t.saved;
      return;
    }
    this._saving = true;
    this._message = "";
    const answer = await saveInsightsSettings(changes);
    this._saving = false;
    this._failed = !answer.ok;
    if (!answer.ok) {
      this._message = answer.message || this.t.saveFailed;
      return;
    }
    this._draft = {};
    this._message = this.t.saved;
    this.dispatchEvent(
      new CustomEvent("insights-settings-saved", {
        bubbles: true,
        composed: true,
        detail: { changes },
      }),
    );
  }

  _submit(e) {
    e.preventDefault();
    if (this._saving) {
      return;
    }
    const changes = {};
    for (const field of this.fields) {
      const next = this._parse(field, this._value(field));
      if (next === undefined) {
        this._failed = true;
        this._message = this.t.wholeNumber
          .replace("{label}", () => field.label)
          .replace("{min}", () => field.min)
          .replace("{max}", () => field.max);
        return;
      }
      if (next !== this._stored(field)) {
        changes[field.key] = next;
      }
    }
    this._send(changes);
  }

  /** Enter in a number saves, as in any form: its input is in a shadow root */
  _enter(e) {
    const [target] = e.composedPath();
    if (e.key === "Enter" && target && target.localName === "input") {
      this._submit(e);
    }
  }

  _reset() {
    const changes = {};
    this.fields.forEach((field) => {
      if (this._stored(field) !== null) {
        changes[field.key] = null;
      }
    });
    this._draft = {};
    this._send(changes);
  }

  render() {
    const numbers = this.fields.some((f) => !f.options);
    return html`<form
      novalidate
      @submit="${this._submit}"
      @keydown="${this._enter}"
    >
      <div class="fields ${this.fields.length === 1 ? "one" : ""}">
        ${this.fields.map(
          (field) =>
            html`<div>
              <simple-fields-field
                class="hax-ui-simple-field"
                data-key="${field.key}"
                type="${field.options ? "select" : "number"}"
                label="${field.label}"
                min="${ifDefined(field.options ? undefined : field.min)}"
                max="${ifDefined(field.options ? undefined : field.max)}"
                .itemsList="${field.options ? this._options(field) : []}"
                .value="${this._value(field)}"
                @value-changed="${(e) => this._edit(field, e)}"
              ></simple-fields-field>
              ${field.help ? html`<p class="help">${field.help}</p>` : nothing}
            </div>`,
        )}
      </div>
      <div class="acts">
        <button
          type="submit"
          class="hax-ui-btn primary"
          ?disabled="${this._saving}"
        >
          ${this._saving ? this.t.saving : this.t.save}
        </button>
        ${
          numbers
            ? html`<button
                type="button"
                class="hax-ui-btn"
                ?disabled="${this._saving}"
                @click="${this._reset}"
              >
                ${this.t.useDefaults}
              </button>`
            : nothing
        }
        <span
          class="message"
          role="status"
          data-tone="${this._failed ? "danger" : ""}"
          >${this._message}</span
        >
      </div>
    </form>`;
  }
}

globalThis.customElements.define(
  InsightsSettingsForm.tag,
  InsightsSettingsForm,
);
export { InsightsSettingsForm };
