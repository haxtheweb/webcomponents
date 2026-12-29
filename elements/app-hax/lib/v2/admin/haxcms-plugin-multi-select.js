/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * A dropdown that takes several choices, for a plugin screen's select filter
 * with `multiple: true` (spec/07 7.1a in
 * https://github.com/haxtheweb/haxcms-plugins). A list box with `multiple`
 * needs Ctrl or Cmd held for every pick after the first and drops the rest
 * without it, so this is a button that opens a list of checkboxes, with a
 * search field once the list is long. What is chosen stays in view below it.
 * @element haxcms-plugin-multi-select
 * @fires value-changed the choice changed (detail.value: keys joined with commas)
 */
import { LitElement, html, css, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";

// a list this long gets a search field
const SEARCH_FROM = 9;

class HAXCMSPluginMultiSelect extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-plugin-multi-select";
  }

  static get properties() {
    return {
      ...super.properties,
      label: { type: String },
      description: { type: String },
      /** { key: text } */
      options: { type: Object },
      /** the chosen keys, joined with commas, in the order they were picked */
      value: { type: String },
      _open: { state: true },
      _search: { state: true },
    };
  }

  constructor() {
    super();
    this.label = "";
    this.description = "";
    this.options = {};
    this.value = "";
    this._open = false;
    this._search = "";
    this.t = {
      choose: "Choose…",
      chosen: "{n} chosen",
      search: "Search the list",
      noMatch: "Nothing in the list matches.",
      remove: "Remove {name}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-plugin-multi-select.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._open) {
        // the dialog around it stays open
        e.preventDefault();
        e.stopPropagation();
        this._close(true);
      }
    });
    this.addEventListener("focusout", (e) => {
      if (e.relatedTarget && !this.contains(e.relatedTarget)) {
        this._close();
      }
    });
    this.__outside = (e) => {
      if (!e.composedPath().includes(this)) {
        this._close();
      }
    };
  }

  disconnectedCallback() {
    globalThis.document.removeEventListener("pointerdown", this.__outside);
    this._open = false;
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: block;
          position: relative;
        }
        .label {
          display: block;
          margin-bottom: var(--hax-ui-gap);
          font-size: var(--hax-ui-admin-font-size-sm, 13px);
          font-weight: var(--ddd-font-weight-medium);
        }
        .opener,
        .panel {
          box-sizing: border-box;
          width: 100%;
          max-width: 640px;
        }
        .opener {
          justify-content: space-between;
        }
        .description {
          margin: var(--hax-ui-gap) 0 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .panel {
          position: absolute;
          z-index: 2;
          inset-inline: 0;
          margin-top: var(--hax-ui-gap);
          padding: var(--hax-ui-gap-md);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          box-shadow: var(--hax-ui-shadow-popover);
        }
        /* a click beside a checkbox lands here, not on the dialog behind, so
           the list stays open */
        .panel:focus {
          outline: none;
        }
        .panel > simple-fields-field {
          display: block;
          margin-bottom: var(--hax-ui-gap-md);
        }
        .list {
          max-height: 280px;
          margin: 0;
          padding: 0;
          overflow-y: auto;
          list-style: none;
        }
        .chosen {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap);
          margin: var(--hax-ui-gap-md) 0 0;
          padding: 0;
          list-style: none;
        }
        .chosen .hax-ui-chip {
          height: auto;
          min-height: 28px;
          overflow-wrap: anywhere;
        }
        .chosen simple-icon-lite {
          flex: none;
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
        }
      `,
    ];
  }

  get _keys() {
    const known = this.options || {};
    return String(this.value || "")
      .split(",")
      .filter((key) => key !== "" && Object.hasOwn(known, key));
  }

  /** every option by its text, so near-identical names sit together */
  get _sorted() {
    return Object.entries(this.options || {}).sort((a, b) =>
      String(a[1]).localeCompare(String(b[1]), undefined, { numeric: true }),
    );
  }

  _toggleOpen() {
    if (this._open) {
      this._close();
      return;
    }
    this._open = true;
    globalThis.document.addEventListener("pointerdown", this.__outside);
  }

  _close(refocus = false) {
    if (!this._open) {
      return;
    }
    this._open = false;
    this._search = "";
    globalThis.document.removeEventListener("pointerdown", this.__outside);
    if (refocus) {
      this.shadowRoot.querySelector(".opener").focus();
    }
  }

  /** a field's value-changed leaves shadow roots: it must not pass for ours */
  _fieldValue(e) {
    e.stopPropagation();
    return e.detail && e.detail.value;
  }

  /** the field also reports the value it was drawn with: only a change counts */
  _set(key, on) {
    const keys = this._keys;
    if (keys.includes(key) === on) {
      return;
    }
    this.value = (on ? [...keys, key] : keys.filter((k) => k !== key)).join(
      ",",
    );
    this.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: this.value } }),
    );
  }

  _remove(key) {
    this._set(key, false);
    // the button that had focus is gone
    this.shadowRoot.querySelector(".opener").focus();
  }

  render() {
    const keys = this._keys;
    const sorted = this._sorted;
    const wanted = this._search.trim().toLowerCase();
    const listed = wanted
      ? sorted.filter(([, text]) => String(text).toLowerCase().includes(wanted))
      : sorted;
    return html`
      <span class="label" id="label">${this.label}</span>
      <button
        type="button"
        class="hax-ui-btn opener"
        aria-expanded="${this._open ? "true" : "false"}"
        aria-controls="panel"
        aria-labelledby="label count"
        aria-describedby="description"
        @click="${this._toggleOpen}"
      >
        <span id="count"
          >${
            keys.length
              ? this.t.chosen.replace("{n}", () => keys.length)
              : this.t.choose
          }</span
        >
        <simple-icon-lite
          icon="${HaxUiAdminIcons.moveDown}"
          aria-hidden="true"
        ></simple-icon-lite>
      </button>
      <div
        id="panel"
        class="panel"
        role="group"
        tabindex="-1"
        aria-labelledby="label"
        ?hidden="${!this._open}"
      >
        ${
          this._open && sorted.length >= SEARCH_FROM
            ? html`<simple-fields-field
                class="hax-ui-simple-field"
                type="search"
                label="${this.t.search}"
                .value="${this._search}"
                @value-changed="${(e) => {
                  this._search = String(this._fieldValue(e) || "");
                }}"
              ></simple-fields-field>`
            : nothing
        }
        ${
          this._open
            ? html`<ul class="list">
                  ${repeat(
                    listed,
                    ([key]) => key,
                    ([key, text]) =>
                      html`<li>
                        <simple-fields-field
                          class="hax-ui-simple-field"
                          type="checkbox"
                          label="${text}"
                          .value="${keys.includes(key)}"
                          @value-changed="${(e) =>
                            this._set(key, !!this._fieldValue(e))}"
                        ></simple-fields-field>
                      </li>`,
                  )}
                </ul>
                <div role="status">
                  ${
                    listed.length
                      ? nothing
                      : html`<p class="hax-ui-empty">${this.t.noMatch}</p>`
                  }
                </div>`
            : nothing
        }
      </div>
      <p id="description" class="description" ?hidden="${!this.description}">
        ${this.description}
      </p>
      ${
        keys.length
          ? html`<ul class="chosen" aria-label="${this.label}">
              ${repeat(
                keys,
                (key) => key,
                (key) =>
                  html`<li>
                    <button
                      type="button"
                      class="hax-ui-chip"
                      data-set
                      aria-label="${this.t.remove.replace(
                        "{name}",
                        () => this.options[key],
                      )}"
                      @click="${() => this._remove(key)}"
                    >
                      ${this.options[key]}
                      <simple-icon-lite
                        icon="${HaxUiAdminIcons.close}"
                        aria-hidden="true"
                      ></simple-icon-lite>
                    </button>
                  </li>`,
              )}
            </ul>`
          : nothing
      }
    `;
  }
}
globalThis.customElements.define(
  HAXCMSPluginMultiSelect.tag,
  HAXCMSPluginMultiSelect,
);
export { HAXCMSPluginMultiSelect };
