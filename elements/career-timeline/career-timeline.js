/**
 * Copyright 2026 The Pennsylvania State University
 * Copyright 2026 winstonwumbo
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { dddFramePadding } from "@haxtheweb/d-d-d/lib/DDDFrame.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import "./lib/career-org-item.js";

/**
 * `career-timeline`
 *
 * @demo index.html
 * @element career-timeline
 */
export class CareerTimeline extends SchemaBehaviors(
  DDDSuper(I18NMixin(LitElement)),
) {
  static get tag() {
    return "career-timeline";
  }

  constructor() {
    super();
    this.typeof = "oer:LearningComponent";
    this.title = "";
    this.t = this.t || {};
    this.t = {
      ...this.t,
      title: "Title",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/career-timeline.ar.json", import.meta.url).href +
        "/../",
    });
  }

  // Lit reactive properties
  static get properties() {
    return {
      ...super.properties,
      /**
       * OER Schema type. Reflected (rather than set in firstUpdated) so it is
       * also in server rendered HTML.
       */
      typeof: { type: String, reflect: true },
      title: { type: String },
    };
  }

  // Lit scoped styles
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
        }
        .wrapper {
          margin: var(--ddd-spacing-2);
          padding: var(--ddd-surface-padding, var(--ddd-spacing-4));
          border: var(--ddd-border-md);
          /* the frame takes the palette accent (data-palette) */
          border-color: var(--ddd-palette-accent, currentColor);
        }
        :host([data-primary]) .wrapper {
          border-color: var(--ddd-theme-primary);
        }
        /* an accent is a light surface in light and dark mode alike, so the
           jobs on it take their light mode colours */
        :host([data-accent]) .wrapper {
          color-scheme: light;
          background-color: var(--ddd-theme-accent);
          color: var(--ddd-theme-default-coalyGray);
        }
        /* the jobs set the body font themselves; a font picked for the
           timeline reaches them */
        :host([data-font-family]) ::slotted(*) {
          font-family: inherit;
        }
      `,
      dddFramePadding(".wrapper"),
    ];
  }

  // Lit render the HTML
  render() {
    return html`
      <meta property="oer:name" content="${this.title}" />
      <div class="wrapper">
        <slot></slot>
      </div>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("start-date-changed", this._sortByDate);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("start-date-changed", this._sortByDate);
  }

  _sortByDate(_e) {
    const items = Array.from(this.querySelectorAll("career-org-item"));

    // Descending order; if an item doesn't have a start date, default to today's date
    const sorted = items.sort(
      (curr, next) => new Date(next.earliestDate) - new Date(curr.earliestDate),
    );

    // This just moves the existing nodes around, doesn't create new ones
    sorted.forEach((item) => this.appendChild(item));
  }

  _addItemHandler(_e) {
    const item = globalThis.document.createElement("career-org-item");

    // We need to hydrate these if we're directly appending
    const attrs = {
      "data-hax-layout": true,
      "data-hax-ray": "career-org-item",
    };

    for (const name in attrs) {
      item.setAttribute(name, attrs[name]);
    }

    // Assumption is that users are working on newer items, so it appends to beginning
    this.prepend(item);
  }

  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
      inlineContextMenu: "haxinlineContextMenu",
    };
  }

  /**
   * @see haxHooks: gizmoRegistration
   * Register haxProperties locales so the HAX editor UI can be translated
   */
  haxgizmoRegistration(_store) {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `career-timeline.haxProperties`,
          localesPath:
            new URL("./locales/career-timeline.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
  }

  haxinlineContextMenu(ceMenu) {
    ceMenu.ceButtons = [
      {
        icon: "icons:add",
        callback: "_addItemHandler",
        label: "Add organization to timeline",
      },
    ];
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}

globalThis.customElements.define(CareerTimeline.tag, CareerTimeline);
