/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

export class CleanOneSearchBox extends I18NMixin(LitElement) {
  static get tag() {
    return "clean-one-search-box";
  }
  static get styles() {
    return [
      css`
        :host {
          display: block;
        }
        input {
          line-height: normal;
          font-family: inherit;
          font-size: 100%;
          margin: 0;
        }
        input,
        input:focus,
        input:hover {
          background: light-dark(
            var(--ddd-accent-6, #fff),
            var(--ddd-primary-4, #333)
          );
          /* the field's edge reads at 3:1 against the header in both schemes
             (WCAG 1.4.11; it was 1.25:1) */
          border: 1px solid
            light-dark(rgba(0, 0, 0, 0.55), rgba(255, 255, 255, 0.6));
          box-shadow: none;
          outline: 0;
          line-height: 22px;
          padding: 7px 7px;
          color: light-dark(black, var(--ddd-accent-6, #fff));
        }
        /* the rule above resets outline for :focus too; give keyboard
           users a visible indicator back (WCAG 2.4.7) */
        input:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        input::placeholder {
          color: light-dark(rgba(0, 0, 0, 0.6), rgba(255, 255, 255, 0.7));
        }
      `,
    ];
  }
  constructor() {
    super();
    this.value = "";
    this.t = {
      searchSiteContent: "Search site content",
      typeToSearch: "Type to search",
    };
    this.registerLocalization({
      context: this,
      namespace: "clean-one",
      localesPath:
        new URL("../locales/clean-one.es.json", import.meta.url).href + "/../",
    });
  }
  focus() {
    if (this.shadowRoot && this.shadowRoot.querySelector("input")) {
      this.shadowRoot.querySelector("input").focus();
    }
  }
  select() {
    if (this.shadowRoot && this.shadowRoot.querySelector("input")) {
      this.shadowRoot.querySelector("input").select();
    }
  }
  render() {
    return html`
      <input
        type="text"
        aria-label="${this.t.searchSiteContent}"
        placeholder="${this.t.typeToSearch}"
        .value="${this.value}"
        @input="${this.searchChanged}"
      />
    `;
  }
  static get properties() {
    return {
      value: { type: String },
    };
  }
  searchChanged(_e) {
    if (this.shadowRoot) {
      this.dispatchEvent(
        new CustomEvent("input-changed", {
          composed: false,
          bubbles: false,
          cancelable: false,
          detail: {
            value: this.shadowRoot.querySelector("input").value,
          },
        }),
      );
    }
  }
}
globalThis.customElements.define(CleanOneSearchBox.tag, CleanOneSearchBox);
