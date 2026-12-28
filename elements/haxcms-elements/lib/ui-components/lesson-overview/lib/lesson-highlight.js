/**
 * Copyright 2022 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { dddFramePadding } from "@haxtheweb/d-d-d/lib/DDDFrame.js";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/simple-icon.js";
/**
 * `lesson-highlight`
 * `Clean presentation of what to expect in an upcoming lesson of instruction`
 * @demo demo/index.html
 * @element lesson-highlight
 */
class LessonHighlight extends I18NMixin(SimpleColors) {
  /**
   * Convention we use
   */
  static get tag() {
    return "lesson-highlight";
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      updatingData: "Updating {type} data..",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../../locales/lesson-highlight.en.json", import.meta.url)
          .href + "/../",
    });
    this.title = "";
    this.subtitle = "";
    this.icon = "star";
    this.disabled = false;
    this.loading = false;
    this.smart = false;
    this.hidden = false;
    this.loaded = false;
    // intermittent variable for loading to force disabled
    // but we could already have been disabled so don't want to allow
    // it to trigger enabling automatically in that case
    this.__disabled = null;
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          --lesson-highlight-icon-width: 28px;
          --lesson-highlight-icon-height: var(--lesson-highlight-icon-width);
          /* the text takes the room that's left and wraps, so a highlight
             fits a narrow column */
          --lesson-highlight-grid-template-columns: 3.5em 0.5em minmax(0, 1fr);
          /* DDD light and dark pairs: the page's dark mode and every
             design system's palette, not the simple-colors greys */
          --lesson-highlight-ink: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
        }
        :host([smart]:not([loaded]):not([loading])) {
          display: none;
        }
        :host([hidden]) {
          display: none;
        }
        :host([disabled]) {
          opacity: var(--ddd-opacity-60, 0.6);
          cursor: not-allowed;
        }
        :host([loading]) {
          opacity: var(--ddd-opacity-60, 0.6);
          cursor: wait;
        }
        :host .wrapper:hover {
          --lesson-highlight-text-color: var(--lesson-highlight-ink);
          --lesson-highlight-subtext-color: var(--lesson-highlight-ink);
        }
        .wrapper {
          display: grid;
          grid-template-columns: var(--lesson-highlight-grid-template-columns);
          margin: var(--lesson-highlight-internal-margin, 0.25em);
          background-color: var(
            --lesson-highlight-background-color,
            light-dark(
              var(--ddd-theme-default-limestoneMaxLight),
              var(--ddd-theme-default-coalyGray)
            )
          );
          padding: var(--lesson-highlight-internal-padding, 0.5em);
          max-width: 100%;
          width: 100%;
          box-sizing: border-box;
          align-items: start;
        }
        .icon-wrapper {
          padding: var(--lesson-highlight-internal-padding, 0.5em);
          display: block;
          margin: 0 auto;
        }

        .icon {
          margin: 0;
          width: var(--lesson-highlight-icon-width);
          height: var(--lesson-highlight-icon-height);
          --simple-icon-height: var(--lesson-highlight-icon-height);
          --simple-icon-width: var(--lesson-highlight-icon-width);
          --simple-icon-color: var(
            --lesson-highlight-icon-color,
            light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            )
          );
          border: 2px solid
            var(
              --lesson-highlight-icon-border-color,
              light-dark(
                var(--ddd-theme-default-limestoneGray),
                var(--ddd-theme-default-limestoneLight)
              )
            );
          border-radius: 50%;
          padding: var(--lesson-highlight-internal-padding, 0.4em);
          display: block;
          background-color: var(
            --lesson-highlight-icon-background-color,
            transparent
          );
        }
        /* an accent color the author picked still colors the icon */
        :host([accent-color]:not([accent-color="grey"])) .icon {
          --simple-icon-color: var(
            --lesson-highlight-icon-color,
            var(--simple-colors-default-theme-accent-10)
          );
        }
        .text-wrapper {
          padding: 0 8px;
          min-width: 0;
        }
        .title-text {
          margin-top: var(--lesson-highlight-title-margin-top, 8px);
        }
        .title-text ::slotted(p),
        .subtitle-text ::slotted(p) {
          margin: 0;
          padding: 0;
        }
        .title-text,
        .title-text ::slotted(*) {
          color: var(
            --lesson-highlight-text-color,
            var(--lesson-highlight-ink)
          );
          font-family: "OpenSans-Bold", "OpenSans", "Arial", sans-serif;
          font-size: 1.25em;
          font-weight: bold;
          overflow-wrap: anywhere;
        }

        .subtitle-text {
          margin-top: 8px;
        }

        .subtitle-text,
        .subtitle-text ::slotted(*) {
          color: var(
            --lesson-highlight-subtext-color,
            light-dark(
              var(--ddd-theme-default-slateGray),
              var(--ddd-theme-default-limestoneLight)
            )
          );
          font-family: "OpenSans-Bold", "OpenSans", "Arial", sans-serif;
          font-size: 0.95em;
          line-height: 1.2;
          overflow-wrap: anywhere;
        }
      `,
      dddFramePadding(".wrapper"),
    ];
  }

  static get properties() {
    return {
      ...super.properties,
      title: { type: String },
      subtitle: { type: String },
      icon: { type: String },
      disabled: { type: Boolean, reflect: true },
      hidden: { type: Boolean, reflect: true },
      loading: { type: Boolean, reflect: true },
      loaded: { type: Boolean, reflect: true },
      smart: { type: String }, // if this is a "smart" block or manually set
    };
  }

  render() {
    return html`
      <div class="wrapper">
        <div class="icon-wrapper">
          <simple-icon
            class="icon"
            icon="${this.loading ? "hax:loading" : this.icon}"
            accent-color="${this.accentColor}"
            .contrast="${this.contrast}"
            ?dark="${this.dark}"
          ></simple-icon>
        </div>
        <div></div>
        <div class="text-wrapper">
          <div class="title-text"><slot name="title">${this.title}</slot></div>
          <div class="subtitle-text">
            <slot>${this.subtitle}</slot>
          </div>
        </div>
      </div>
    `;
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      // if we go into a loading state, disable the item until loading finishes
      if (propName === "loading" && this[propName] && this.smart) {
        this.title = this.t.updatingData.replace("{type}", () => this.smart);
      }
    });
  }
  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(LessonHighlight.tag, LessonHighlight);
export { LessonHighlight };
