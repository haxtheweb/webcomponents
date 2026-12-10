/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html, LitElement } from "lit";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/app-hax/lib/v2/app-hax-design-filter.js";

/**
 * `haxcms-theme-browser`
 * The theme choice in site settings, drawn with the workbench's design
 * filter (`app-hax-design-filter`): search, sort, and use case, layout,
 * design system and inspired by facets over theme cards that carry each
 * theme's description. Choosing a theme here works as it always has: the
 * card is Selected and a save applies it; the theme on the site now is
 * marked Active.
 *
 * Value contract (the same as `haxcms-theme-picker`):
 * - `value` is the selected theme key (for example `"clean-one"`).
 * - `options` are the theme options the Appearance settings build from the
 *   theme registry (value, label, thumbnail, description and the browsing
 *   facets: category, layout, designSystem, inspiredBy, inspiredByTheme,
 *   acceptsDesignSystems; hidden, terrible and legacy flags).
 * - Emits `value-changed` and `change` with `{ value, key, option }`.
 *
 * @element haxcms-theme-browser
 */
class HAXCMSThemeBrowser extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-theme-browser";
  }

  static get properties() {
    return {
      label: { type: String },
      description: { type: String },
      value: { type: String, reflect: true },
      activeValue: { type: String, attribute: "active-value", reflect: true },
      options: { type: Array },
      showAllThemes: { type: Boolean, attribute: "show-all-themes" },
    };
  }

  static get styles() {
    return [
      ...HaxUiAdminTokens,
      css`
        :host {
          display: flex;
          flex-direction: column;
          min-height: 0;
          height: var(--haxcms-theme-browser-height, min(70vh, 720px));
          font-family: var(--hax-ui-admin-font-family);
          color: var(--hax-ui-text);
        }
        :host([hidden]) {
          display: none;
        }
        .description {
          margin: 0 0 var(--ddd-spacing-2, 8px);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        app-hax-design-filter {
          flex: 1;
          min-height: 0;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-surface);
          overflow: hidden;
          --app-hax-design-filter-toolbar-padding: var(--ddd-spacing-2, 8px)
            var(--ddd-spacing-3, 12px);
          --app-hax-design-filter-results-padding: var(--ddd-spacing-3, 12px)
            var(--ddd-spacing-3, 12px) var(--ddd-spacing-4, 16px);
          --app-hax-design-filter-facets-width: 200px;
          --app-hax-design-filter-card-min: 150px;
        }
      `,
    ];
  }

  constructor() {
    super();
    this.t = {
      ...this.t,
      theme: "Theme",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/haxcms-theme-picker.en.json", import.meta.url)
          .href + "/../",
    });
    this.label = "";
    this.description = "";
    this.value = "";
    this.activeValue = "";
    this.options = [];
    this.showAllThemes = false;
    this.__refresh = (e) => {
      if (e && e.detail === true) {
        this.showAllThemes = true;
      }
      this.requestUpdate();
    };
  }

  connectedCallback() {
    super.connectedCallback();
    // unlocking every theme (lab experiments) refreshes the picker; the
    // browser listens for the same signal
    globalThis.addEventListener("haxcms-theme-picker-refresh", this.__refresh);
  }

  disconnectedCallback() {
    globalThis.removeEventListener(
      "haxcms-theme-picker-refresh",
      this.__refresh,
    );
    super.disconnectedCallback();
  }

  _isTruthy(value) {
    return value === true || value === "true" || value === 1 || value === "1";
  }

  get _options() {
    const list = Array.isArray(this.options)
      ? this.options
      : Object.values(this.options || {});
    return list.filter((o) => o && typeof o === "object" && o.value);
  }

  // the same rule as the picker: hidden, terrible and legacy themes only
  // show once every theme is unlocked, or when the site already uses one
  _isVisible(option) {
    if (option.value === this.value || option.value === this.activeValue) {
      return true;
    }
    if (this._isTruthy(this.showAllThemes)) {
      return true;
    }
    return !(
      this._isTruthy(option.hidden) ||
      this._isTruthy(option.terrible) ||
      this._isTruthy(option.legacy)
    );
  }

  /** The workbench's use case shape for one theme option. */
  _toItem(option) {
    return {
      dataType: "blank",
      machineName: option.value,
      useCaseTitle: option.label || option.name || option.value,
      useCaseImage: option.thumbnail || "",
      useCaseDescription: option.description || "",
      originalData: {
        category: Array.isArray(option.category) ? option.category : [],
        layout: option.layout || null,
        designSystem: option.designSystem || null,
        inspiredBy: option.inspiredBy || null,
        inspiredByTheme: option.inspiredByTheme || null,
        acceptsDesignSystems: !!option.acceptsDesignSystems,
        tags: Array.isArray(option.tags) ? option.tags : [],
      },
    };
  }

  _onValueChanged(e) {
    // the filter's own event stops here; this field reports its option
    e.stopPropagation();
    const value = e.detail ? e.detail.value : "";
    if (!value || value === this.value) {
      return;
    }
    this.value = value;
    const option = this._options.find((o) => o.value === value) || null;
    const detail = { value, key: value, option };
    ["value-changed", "change"].forEach((name) =>
      this.dispatchEvent(
        new CustomEvent(name, {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail,
        }),
      ),
    );
  }

  render() {
    // the theme the site uses now leads the list, so you start from where
    // you are; the rest keep the recommended order
    const visible = this._options.filter((o) => this._isVisible(o));
    const items = [
      ...visible.filter((o) => o.value === this.activeValue),
      ...visible.filter((o) => o.value !== this.activeValue),
    ].map((o) => this._toItem(o));
    return html`
      ${
        this.description
          ? html`<p class="description">${this.description}</p>`
          : ""
      }
      <app-hax-design-filter
        kind="blank"
        selectable
        narrow-width="560"
        .label=${this.label || this.t.theme}
        .items=${items}
        .value=${this.value || ""}
        .activeValue=${this.activeValue || ""}
        @value-changed=${this._onValueChanged}
        @change=${(e) => e.stopPropagation()}
        @design-picked=${(e) => e.stopPropagation()}
      ></app-hax-design-filter>
    `;
  }
}

globalThis.customElements.define(HAXCMSThemeBrowser.tag, HAXCMSThemeBrowser);
export { HAXCMSThemeBrowser };
