/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  loadDesignSystemRegistry,
  designSystemRecord,
} from "../utils/HAXCMSDesignSystems.js";

/**
 * `haxcms-design-system-picker`
 * One row per design system a site can pick: its icon on its color, its
 * title, who makes it and whether it is an official system or one made by
 * HAX (designSystems.json, see designSystems.schema.json). The picked row
 * also says what the system is for and where people already see it, so a
 * site owner knows Material 3 is Google's before choosing it.
 * Theme Preview and Appearance settings both use it.
 *
 * value: the system's name, "" for the theme's default (DDD, or the system
 * the theme starts on, named by default-name). Fires value-changed with
 * { value } when a row is picked.
 * The icon and its color are drawn with the DDD values in the registry, not
 * the named DDD colors, because a bridged design system remaps those.
 */
class HAXCMSDesignSystemPicker extends I18NMixin(DDD) {
  static get tag() {
    return "haxcms-design-system-picker";
  }

  static get properties() {
    return {
      ...super.properties,
      value: { type: String },
      /** the system the theme starts on when value is "" (DDD when empty) */
      defaultName: { type: String, attribute: "default-name" },
      label: { type: String },
      _registry: { type: Object, state: true },
    };
  }

  constructor() {
    super();
    this.value = "";
    this.defaultName = "";
    this.label = "";
    this._registry = {};
    this.t = this.t || {};
    this.t = {
      ...this.t,
      designSystem: "Design system",
      defaultChoice: "{name} (default)",
      themeDefaultChoice: "{name} (theme default)",
      by: "{maker}",
      official: "Official system",
      haxOriginal: "Made by HAX",
      haxHomage: "HAX homage",
      seenIn: "Seen in {places}",
      site: "{name} site",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-design-system-picker.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  connectedCallback() {
    super.connectedCallback();
    loadDesignSystemRegistry().then((registry) => {
      this._registry = registry || {};
    });
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      css`
        :host {
          display: block;
          font-family: var(--hax-ui-admin-font-family);
          color: var(--hax-ui-text);
        }
        ul {
          display: grid;
          gap: var(--ddd-spacing-1);
          margin: 0;
          padding: 0;
          list-style: none;
        }
        button {
          display: grid;
          grid-template-columns: auto 1fr auto;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          width: 100%;
          min-height: var(--hax-ui-row-height-roomy, 40px);
          padding: var(--ddd-spacing-1) var(--hax-ui-gap-md);
          border: var(--ddd-border-size-xs) solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font-family: inherit;
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.3;
          text-align: start;
          cursor: pointer;
        }
        button:hover {
          background-color: var(--hax-ui-control-hover);
        }
        button:active {
          background-color: var(--hax-ui-pressed);
        }
        button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        button[aria-pressed="true"] {
          background-color: var(--hax-ui-selected);
          border-color: var(--hax-ui-text);
          border-width: var(--ddd-border-size-sm);
        }
        .chip {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: var(--ddd-spacing-7);
          height: var(--ddd-spacing-7);
          border-radius: var(--hax-ui-radius);
          background-color: var(--haxcms-design-system-fill);
          outline: var(--ddd-border-size-xs) solid var(--hax-ui-text);
        }
        .chip simple-icon-lite,
        .check {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .chip simple-icon-lite {
          color: var(--haxcms-design-system-ink);
          --simple-icon-color: var(--haxcms-design-system-ink);
        }
        .name {
          display: block;
          font-weight: var(--ddd-font-weight-bold);
        }
        .check {
          visibility: hidden;
        }
        button[aria-pressed="true"] .check {
          visibility: visible;
        }
        .about {
          margin: var(--ddd-spacing-1) 0 var(--hax-ui-gap-md);
          padding-inline-start: calc(
            var(--ddd-spacing-7) + var(--hax-ui-gap-md) * 2
          );
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.45;
          color: var(--hax-ui-text-muted);
        }
        .about a {
          display: inline-flex;
          align-items: center;
          min-height: var(--ddd-spacing-6);
          color: var(--hax-ui-accent-text);
          font-weight: var(--ddd-font-weight-bold);
        }
        .about a:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
      `,
    ];
  }

  _originLabel(origin) {
    if (origin === "hax-original") {
      return this.t.haxOriginal;
    }
    if (origin === "hax-homage") {
      return this.t.haxHomage;
    }
    return this.t.official;
  }

  _pick(name) {
    if (name === this.value) {
      return;
    }
    this.value = name;
    this.dispatchEvent(
      new CustomEvent("value-changed", {
        bubbles: true,
        composed: true,
        detail: { value: name },
      }),
    );
  }

  _row(name) {
    // "" is the theme's default: DDD, or the system the theme starts on
    const record = designSystemRecord(name || this.defaultName, this._registry);
    const picked = (this.value || "") === name;
    const title = name
      ? record.title
      : (this.defaultName
          ? this.t.themeDefaultChoice
          : this.t.defaultChoice
        ).replace("{name}", () => record.title);
    const homepage = sanitizeURLValue(record.homepage, "");
    return html`<li>
      <button
        type="button"
        data-testid="haxcms-design-system-picker-option"
        data-design-system="${name}"
        aria-pressed="${picked ? "true" : "false"}"
        style="--haxcms-design-system-fill: ${record.colorValue}; --haxcms-design-system-ink: ${record.onValue};"
        @click=${() => this._pick(name)}
      >
        <span class="chip" aria-hidden="true"
          ><simple-icon-lite icon="${record.icon}"></simple-icon-lite
        ></span>
        <span
          ><span class="name">${title}</span>${this.t.by.replace(
            "{maker}",
            () => record.maker,
          )}
          · ${this._originLabel(record.origin)}</span
        >
        <simple-icon-lite
          class="check"
          icon="icons:check"
          aria-hidden="true"
        ></simple-icon-lite>
      </button>
      ${
        picked
          ? html`<p class="about">
              ${record.purpose}
              ${
                record.seenIn
                  ? this.t.seenIn.replace("{places}", () =>
                      record.seenIn.replace(/\.$/, ""),
                    ) + "."
                  : ""
              }
              ${
                homepage
                  ? html`<a
                      href="${homepage}"
                      target="_blank"
                      rel="noopener noreferrer"
                      >${this.t.site.replace("{name}", () => record.title)}</a
                    >`
                  : ""
              }
            </p>`
          : ""
      }
    </li>`;
  }

  render() {
    // the theme's default first, then every other system the site can pick
    const names = [
      "",
      ...Object.keys(this._registry).filter((n) => n !== this.defaultName),
    ];
    return html`<ul
      role="group"
      aria-label="${this.label || this.t.designSystem}"
    >
      ${names.map((name) => this._row(name))}
    </ul>`;
  }
}
globalThis.customElements.define(
  HAXCMSDesignSystemPicker.tag,
  HAXCMSDesignSystemPicker,
);
export { HAXCMSDesignSystemPicker };
