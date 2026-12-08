/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { HAXStore } from "./hax-store.js";
import { haxElementToNode } from "@haxtheweb/utils/utils.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

// a template's elements, by "<scope>/<id>": hovering the same template again
// doesn't ask the provider again (cleared whenever templates change)
const loaded = new Map();
globalThis.addEventListener("hax-templates-changed", () => loaded.clear());

/**
 * `hax-template-preview`
 * @element hax-template-preview
 * What a template looks like, shown when hovering it in the Templates tab
 * (haxtheweb/issues#3052). It works from attributes only, because the hover
 * popover copies it: a saved template is fetched by scope and id, and one
 * from the app store is found by its index.
 */
class HaxTemplatePreview extends I18NMixin(LitElement) {
  static get tag() {
    return "hax-template-preview";
  }
  constructor() {
    super();
    this.templateScope = "";
    this.templateId = "";
    this.staxIndex = "";
    this.templateTitle = "";
    this.templateDescription = "";
    this.templateSource = "";
    this.loading = false;
    this.failed = false;
    this.t = {
      loadingPreview: "Loading preview",
      noPreview: "No preview",
    };
    this.registerLocalization({
      context: this,
      namespace: "hax",
    });
  }
  static get properties() {
    return {
      ...super.properties,
      templateScope: { type: String, attribute: "template-scope" },
      templateId: { type: String, attribute: "template-id" },
      staxIndex: { type: String, attribute: "stax-index" },
      templateTitle: { type: String, attribute: "template-title" },
      templateDescription: { type: String, attribute: "template-description" },
      templateSource: { type: String, attribute: "template-source" },
      loading: { type: Boolean, reflect: true },
      failed: { type: Boolean },
    };
  }
  static get styles() {
    return [
      css`
        :host {
          display: flex;
          flex-direction: column;
          overflow: hidden;
          width: 300px;
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
        }
        .preview-wrap {
          height: 200px;
          width: 300px;
          overflow: hidden;
          padding: var(--ddd-spacing-2);
          box-sizing: border-box;
        }
        .preview-wrap ::slotted(*) {
          transform: scale(0.5);
          transform-origin: top left;
          width: 575px;
          max-height: 400px;
          pointer-events: none;
        }
        .state {
          font-size: var(--ddd-font-size-4xs);
          padding: var(--ddd-spacing-2);
        }
        .info {
          padding: var(--ddd-spacing-2);
          border-top: var(--ddd-border-size-xs) solid
            light-dark(var(--ddd-accent-6), var(--ddd-primary-4));
          max-height: var(--ddd-spacing-16);
          overflow: hidden;
        }
        .title {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-1);
          font-weight: var(--ddd-font-weight-bold);
          font-size: var(--ddd-font-size-4xs);
          margin-bottom: var(--ddd-spacing-1);
        }
        .badge {
          flex-shrink: 0;
          margin-inline-start: auto;
          padding-inline: var(--ddd-spacing-2);
          border: var(--ddd-border-size-xs) solid currentColor;
          border-radius: var(--ddd-radius-rounded);
          font-size: var(--ddd-font-size-5xs);
          font-weight: var(--ddd-font-weight-medium);
        }
        .description {
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-120);
          overflow: hidden;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
        }
      `,
    ];
  }
  render() {
    return html`
      <div class="preview-wrap">
        ${
          this.loading
            ? html`<div class="state" role="status">
                ${this.t.loadingPreview}
              </div>`
            : this.failed
              ? html`<div class="state">${this.t.noPreview}</div>`
              : ""
        }
        <slot></slot>
      </div>
      <div class="info">
        <div class="title">
          <span>${this.templateTitle}</span>
          ${
            this.templateSource
              ? html`<span class="badge">${this.templateSource}</span>`
              : ""
          }
        </div>
        ${
          this.templateDescription
            ? html`<div class="description">${this.templateDescription}</div>`
            : ""
        }
      </div>
    `;
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (
      changedProperties.has("templateId") ||
      changedProperties.has("templateScope") ||
      changedProperties.has("staxIndex")
    ) {
      this._show();
    }
  }
  /**
   * The template's elements: a saved one from its provider (once), one from
   * the app store from HAXStore.staxList
   */
  async _elements() {
    if (this.templateId) {
      const key = `${this.templateScope}/${this.templateId}`;
      if (!loaded.has(key)) {
        loaded.set(
          key,
          HAXStore.templateToHaxElements({
            scope: this.templateScope,
            id: this.templateId,
          }),
        );
      }
      try {
        return await loaded.get(key);
      } catch (e) {
        loaded.delete(key);
        throw e;
      }
    }
    if (this.staxIndex !== "") {
      const stax = (HAXStore.staxList || []).find(
        (item) => `${item.index}` === `${this.staxIndex}`,
      );
      return stax && Array.isArray(stax.stax) ? stax.stax : [];
    }
    return [];
  }
  async _show() {
    const request = Symbol("preview");
    this.__request = request;
    this.replaceChildren();
    this.failed = false;
    this.loading = !!this.templateId;
    let elements = [];
    try {
      elements = await this._elements();
    } catch {
      elements = [];
    }
    // a newer hover took over
    if (this.__request !== request) {
      return;
    }
    this.loading = false;
    const nodes = elements
      .map((element) => {
        try {
          return haxElementToNode(element);
        } catch {
          return null;
        }
      })
      .filter((node) => node);
    this.failed = nodes.length === 0;
    this.replaceChildren(...nodes);
  }
}
globalThis.customElements.define(HaxTemplatePreview.tag, HaxTemplatePreview);
export { HaxTemplatePreview };
