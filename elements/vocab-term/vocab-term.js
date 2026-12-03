/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-popover/simple-popover.js";
import "@haxtheweb/simple-modal/lib/simple-modal-template.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  activityId,
  buildStatement,
  XAPI_ACTIVITY_TYPES,
  XAPI_EXTENSIONS,
} from "@haxtheweb/user-action/lib/xapi.js";

/**
 * `vocab-term`
 * `a vocabulary term visualized in the page`
 * @demo demo/index.html
 * @element vocab-term
 * #### Styling
Custom property | Description | Default
----------------|-------------|----------
`--vocab-term-border-bottom` | Extra bottom border on the vocab term (a DDD dotted underline is drawn either way). | none
`--vocab-term-color` | Color of the vocab term. | black
 */
class VocabTerm extends SchemaBehaviors(I18NMixin(LitElement)) {
  static get properties() {
    return {
      /**
       * OER Schema type. Reflected (rather than set in firstUpdated) so it is
       * also in server rendered HTML.
       */
      typeof: { type: String, reflect: true },
      popoverMode: { type: Boolean, reflect: true, attribute: "popover-mode" },
      detailsOpen: { type: Boolean },
      links: {
        type: Array,
        converter: {
          fromAttribute: (val) => {
            return val.split(/\r?\n/).map((p) => {
              let ary = p.split(",");
              return {
                title: ary[0],
                href: ary[1],
              };
            });
          },
          toAttribute: (val) => {
            let ary = val.map((p) => `${p.title},${p.href}`);
            return ary.join("\n");
          },
        },
      },
      information: { type: String },
      term: { type: String },
    };
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.typeof = "oer:LearningComponent";
    this.t = {
      vocabulary: "Vocabulary",
    };
    this.registerLocalization({
      context: this,
      basePath: import.meta.url,
    });
    this._haxstate = false;
    this.popoverMode = false;
    this.term = null;
    this.information = null;
    this.links = [];
    this.detailsOpen = false;
    this.__boundDetailsFocusOut = this.detailsFocusOut.bind(this);
    this.__boundSummaryClick = this._handleSummaryClick.bind(this);
    if (this.querySelector && this.querySelector("summary")) {
      this.term = this.querySelector("summary").textContent;
    }
    if (this.querySelector && this.querySelector(`[slot="information"]`)) {
      this.information = this.querySelector(`[slot="information"]`).textContent;
    }
    // progressive enhancement support; scan light DOM in the constructor so
    // the reactive term / links assignments batch into the first update
    // instead of scheduling a second one (Lit change-in-update warning)
    if (!this.term && this.innerHTML) {
      this.term = this.innerHTML;
    }
    if (this.querySelector && this.querySelector(".links a")) {
      this.querySelectorAll(".links a").forEach((el) => {
        this.links.push({
          title: el.textContent,
          href: el.getAttribute("href"),
        });
      });
    }
    this.links = [...this.links];
  }
  connectedCallback() {
    if (super.connectedCallback) {
      super.connectedCallback();
    }
    // content that wrote the definition as text inside the tag, with the
    // term as an attribute, shows that text as the definition
    if (!this.information && this.term && this.textContent) {
      const text = this.textContent.trim();
      if (text && text !== String(this.term).trim()) {
        this.information = text;
      }
    }
  }
  // labels the definition so a reader knows what opened; inline styles
  // because the modal moves this content out of this shadow root
  renderLabel() {
    return html`<div
      class="vocab-label"
      style="display: flex; align-items: center; gap: var(--ddd-spacing-2, 8px); margin: 0 0 var(--ddd-spacing-2, 8px); font-family: var(--ddd-font-navigation, sans-serif); font-size: var(--ddd-font-size-4xs, 16px); font-weight: var(--ddd-font-weight-bold, 700); letter-spacing: var(--ddd-label-letter-spacing, 0.06em); text-transform: uppercase; color: light-dark(var(--ddd-theme-default-nittanyNavy, #001e44), var(--ddd-theme-default-linkLight, #cfeceb));"
    >
      <span
        aria-hidden="true"
        style="display: inline-flex; align-items: center; justify-content: center; flex: none; width: var(--ddd-icon-xxs, 24px); height: var(--ddd-icon-xxs, 24px); border-radius: 50%; background-color: light-dark(var(--ddd-theme-default-beaverBlue, #1e407c), var(--ddd-theme-default-skyBlue, #009cde)); color: light-dark(white, var(--ddd-theme-default-potentialMidnight, #000321)); --simple-icon-width: 14px; --simple-icon-height: 14px;"
        ><simple-icon-lite icon="icons:book"></simple-icon-lite
      ></span>
      <span>${this.t.vocabulary}</span>
    </div>`;
  }
  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
    };
  }
  /**
   * double-check that we are set to inactivate click handlers
   * this is for when activated in a duplicate / adding new content state
   */
  haxactiveElementChanged(el, val) {
    if (val) {
      this._haxstate = val;
    }
  }
  /**
   * Set a flag to test if we should block link clicking on the entire card
   * otherwise when editing in hax you can't actually edit it bc its all clickable.
   * if editMode goes off this helps ensure we also become clickable again
   */
  haxeditModeChanged(val) {
    this._haxstate = val;
  }
  /**
   * LitElement style callback
   */
  static get styles() {
    // support for using in other classes
    let styles = [];
    if (super.styles) {
      styles = super.styles;
    }
    return [
      styles,
      css`
        :host {
          display: inline-flex;
          color-scheme: light dark;
        }
        simple-popover {
          --simple-popover-max-width: 320px;
          --simple-popover-padding: var(--ddd-spacing-3);
          --simple-popover-border-radius: var(--ddd-radius-md);
          --simple-popover-border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
          --simple-popover-background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --simple-popover-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          font-family: var(--ddd-font-primary);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-140);
        }
        simple-popover p {
          margin: 0 0 var(--ddd-spacing-2);
        }
        simple-popover .vocab-term-name {
          margin: 0 0 var(--ddd-spacing-1);
          font-weight: var(--ddd-font-weight-bold);
          font-size: var(--ddd-font-size-xs);
        }
        simple-popover ul {
          margin: 0;
          padding-inline-start: var(--ddd-spacing-5);
        }
        simple-modal-template {
          --simple-modal-resize: both;
          --simple-modal-width: 300px;
          --simple-modal-height: 300px;
          --simple-modal-min-width: 300px;
          --simple-modal-min-height: 300px;
        }
        summary {
          list-style: none;
          border-bottom: var(--vocab-term-border-bottom, none);
          color: var(
            --vocab-term-color,
            light-dark(
              var(--ddd-theme-default-black),
              var(--ddd-theme-default-white)
            )
          );
        }
        /* DDD dotted underline: the visible cue that the term opens its
           definition, in modal and popover mode alike */
        .vocab-term-trigger > summary {
          cursor: pointer;
          /* a 24px tall pointer target without moving the line it sits in */
          padding-block: 1px;
          margin-block: -1px;
          text-decoration-line: underline;
          text-decoration-style: dotted;
          text-decoration-thickness: var(--ddd-border-size-sm, 2px);
          text-underline-offset: 0.2em;
          text-decoration-color: light-dark(
            var(--ddd-theme-default-beaverBlue, #1e407c),
            var(--ddd-theme-default-pughBlue, #96bee6)
          );
        }
        /* an author picked DDD primary colours the underline cue */
        :host([data-primary]) .vocab-term-trigger > summary {
          text-decoration-color: var(--ddd-theme-primary);
        }
        .vocab-term-trigger > summary:hover {
          text-decoration-style: solid;
        }
        .vocab-term-trigger > summary:focus-visible {
          outline: var(--ddd-focus-ring, 2px solid #005fa9);
          outline-offset: var(--ddd-focus-offset, 2px);
        }
      `,
    ];
  }
  /**
   * The links with a href that is safe to follow. `links` packs "title,url"
   * pairs into one attribute (and light DOM or a property can set them too),
   * so each href is checked here before it reaches an <a>: a javascript:,
   * vbscript: or data: link is left out.
   * security (JS-URL): validate the scheme before a link is rendered
   */
  get _safeLinks() {
    if (!Array.isArray(this.links)) {
      return [];
    }
    return this.links
      .map((link) => ({
        title: link && link.title,
        href:
          link && typeof link.href === "string"
            ? sanitizeURLValue(link.href, "")
            : "",
      }))
      .filter((link) => link.href !== "");
  }
  /**
   * LitElement render callback
   */
  render() {
    return html` ${
      !this.popoverMode
        ? html`
            <div>
              <details
                part="term"
                class="vocab-term-trigger"
                ?hidden="${!this.term}"
              >
                <summary id="summary" property="oer:name">${this.term}</summary>
              </details>
              <simple-modal-template title="${this.term ? this.term : ""}">
                <div slot="content">${this.renderLabel()}</div>
                <p slot="content" property="oer:description">
                  ${this.information}
                </p>
                ${
                  this._safeLinks.length > 0
                    ? html` <ul slot="content">
                        ${this._safeLinks.map(
                          (el) => html`
                            <li>
                              <a
                                href="${el.href}"
                                target="_blank"
                                rel="noopener noreferrer"
                                >${el.title}</a
                              >
                            </li>
                          `,
                        )}
                      </ul>`
                    : ``
                }
              </simple-modal-template>
            </div>
          `
        : html`
            <details class="vocab-term-trigger">
              <summary id="summary" property="oer:name">${this.term}</summary>
              <div part="information">
                <simple-popover
                  for="summary"
                  position="top"
                  auto
                  aria-label="${this.term}"
                >
                  ${this.renderLabel()}
                  <p class="vocab-term-name">${this.term}</p>
                  <p property="oer:description">${this.information}</p>
                  <div part="links">
                    ${
                      this._safeLinks.length > 0
                        ? html`
                            <ul>
                              ${this._safeLinks.map(
                                (el) => html`
                                  <li>
                                    <a
                                      href="${el.href}"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      >${el.title}</a
                                    >
                                  </li>
                                `,
                              )}
                            </ul>
                          `
                        : ``
                    }
                  </div>
                </simple-popover>
              </div>
            </details>
          `
    }`;
  }
  /**
   * Convention we use
   */
  static get tag() {
    return "vocab-term";
  }
  /*
   * provides click for keyboard if open property is not supported by browser
   */
  _handleClick(e) {
    // When editing in HAX, block click behavior so the element can be selected
    // and edited via the HAX UI instead of triggering the popover/details.
    if (this._haxstate) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return;
    }
    if (this.details && typeof this.detailsOpen === "undefined") {
      this.requestUpdate();
      this.toggleOpen();
    }
  }
  /**
   * provides support for keyboard if open property is not supported by browser
   */
  _handleKeyup(e) {
    if (!this._haxstate) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
    if (
      (this.details &&
        typeof this.detailsOpen === "undefined" &&
        e.keyCode === 13) ||
      e.keyCode === 32
    ) {
      this.toggleOpen();
    }
  }
  /**
   * toggles the element
   */
  toggleOpen() {
    if (!this._haxstate) {
      if (this.details.hasAttribute("open")) {
        this.details.removeAttribute("open");
        if (this.detailsOpen) this.detailsOpen = false;
      } else {
        this.details.setAttribute("open", "open");
        if (this.detailsOpen) this.detailsOpen = true;
      }
    }
  }
  _handleSummaryClick(e) {
    if (this._haxstate) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return;
    }
    this._announceOpen();
  }
  /**
   * xAPI statements this element sends (see scripts/generate-xapi-vocabulary.mjs)
   */
  static get xapiVocabulary() {
    return {
      tag: "vocab-term",
      event: "user-engagement",
      verbs: ["experienced"],
      objectType: "http://adlnet.gov/expapi/activities/interaction",
      result: [],
      countsTowardCompletion: false,
      done: "never required; records that the definition was opened",
    };
  }
  // learner data: the definition was opened. Once per visit, never while
  // HAX is editing; it does not hold a page back from being done.
  _announceOpen() {
    if (this._openSent || this._haxstate) {
      return;
    }
    this._openSent = true;
    const name = String(this.term || "").trim() || "Vocabulary";
    this.dispatchEvent(
      new CustomEvent("user-engagement", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: {
          activityDisplay: "experienced",
          objectName: name.slice(0, 120),
          statement: buildStatement({
            verb: "experienced",
            object: {
              id: activityId(this, `vocab-term\u0001${name}`),
              name: name.slice(0, 120),
              description: String(this.information || "").slice(0, 500),
              type: XAPI_ACTIVITY_TYPES.interactionGeneric,
            },
            context: {
              extensions: { [XAPI_EXTENSIONS.element]: "vocab-term" },
            },
          }),
        },
      }),
    );
  }
  /**
   * LitElement ready
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    if (this.popoverMode === false) {
      const summaryEl = this.shadowRoot.querySelector("summary");
      this.shadowRoot
        .querySelector(`simple-modal-template`)
        .associateEvents(summaryEl);
      summaryEl.addEventListener("focus", this.__boundDetailsFocusOut);
      // When editing in HAX, prevent clicks on the summary from opening
      // the definition modal so the element can be edited instead.
      summaryEl.addEventListener("click", this.__boundSummaryClick);
    } else {
      this.details = this.shadowRoot.querySelector(`details`);
      const summaryEl = this.shadowRoot.querySelector("summary");
      if (summaryEl) {
        summaryEl.addEventListener("click", this.__boundSummaryClick);
      }
    }
  }

  /**
   *
   */
  detailsFocusOut() {
    let details = this.shadowRoot.querySelector("details");
    if (details) {
      details.removeAttribute("open");
    }
    let summary = this.shadowRoot.querySelector("summary");
    if (summary) {
      summary.removeEventListener("focus", this.__boundDetailsFocusOut);
    }
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // derive detailsOpen in willUpdate so the reactive set batches into
    // the current update cycle (Lit change-in-update warning); listener
    // wiring and the shadow DOM details query stay in updated() below
    if (changedProperties.has("popoverMode") && this.popoverMode) {
      this.detailsOpen = false;
    }
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "popoverMode") {
        if (this[propName]) {
          if (this.shadowRoot) {
            this.details = this.shadowRoot.querySelector(`details`);
          }
          this.addEventListener("click", this._handleClick);
        } else {
          this.removeEventListener("click", this._handleClick);
        }
      }
    });
  }
  disconnectedCallback() {
    if (this.shadowRoot) {
      let summary = this.shadowRoot.querySelector("summary");
      if (summary) {
        summary.removeEventListener("focus", this.__boundDetailsFocusOut);
        summary.removeEventListener("click", this.__boundSummaryClick);
      }
    }
    this.removeEventListener("click", this._handleClick);
    if (super.disconnectedCallback) {
      super.disconnectedCallback();
    }
  }
  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}
globalThis.customElements.define(VocabTerm.tag, VocabTerm);
export { VocabTerm };
