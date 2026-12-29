/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Two versions of a page side by side, for a plugin screen's `compare` block
 * (spec/07 7.1a in https://github.com/haxtheweb/haxcms-plugins): what only one
 * of them says is marked, as words or as HTML, and each side copies its HTML.
 * The comparison is the one page history uses. A page's source is drawn as
 * text and never rendered: lit escapes every binding here.
 * @element haxcms-plugin-compare
 */
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import {
  collapseUnchanged,
  diffPageSource,
  diffPageText,
  htmlToText,
} from "@haxtheweb/haxcms-elements/lib/core/revisions/revision-model.js";

class HAXCMSPluginCompare extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-plugin-compare";
  }

  static get properties() {
    return {
      ...super.properties,
      caption: { type: String },
      /** { label, detail?, source }; source is null when that side has no such page */
      left: { type: Object },
      right: { type: Object },
      _view: { state: true },
      _all: { state: true },
      _message: { state: true },
    };
  }

  constructor() {
    super();
    this.caption = "";
    this.left = null;
    this.right = null;
    // text | source
    this._view = "text";
    this._all = false;
    this._message = null;
    this.t = {
      compareAs: "Compare as",
      text: "Text",
      source: "HTML",
      copy: "Copy HTML",
      copyFrom: "Copy HTML from {name}",
      copied: "Copied the HTML from {name}.",
      copyFailed: "The HTML could not be copied.",
      missing: "This page is not here.",
      emptyPage: "This page is empty.",
      onlyWords: "Words only here: {n}",
      onlyLines: "Lines only here: {n}",
      sameText: "Both say the same thing. The HTML may still differ.",
      sameSource: "The HTML is the same.",
      sameWords: "{n} words the same",
      sameLines: "{n} lines the same",
      showAll: "Show everything",
      showLess: "Show only differences",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-plugin-compare.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  static get styles() {
    return [
      ...HaxUiAdminStyles,
      css`
        :host {
          display: block;
          container-type: inline-size;
        }
        .top {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
        }
        h5,
        h6 {
          margin: 0;
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          overflow-wrap: anywhere;
        }
        h5 {
          flex: 1 1 200px;
          font-size: var(--ddd-font-size-3xs);
        }
        .sides {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--hax-ui-gap-md);
          margin-top: var(--hax-ui-gap-md);
        }
        @container (max-width: 600px) {
          .sides {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .side {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap);
          min-width: 0;
        }
        .side p {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .side .hax-ui-btn {
          align-self: flex-start;
        }
        .body {
          flex: 1 1 auto;
          max-height: 480px;
          padding: var(--hax-ui-gap-md);
          overflow: auto;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
          line-height: 1.6;
          overflow-wrap: anywhere;
        }
        .body:focus-visible {
          outline: 2px solid var(--hax-ui-accent-strong);
          outline-offset: 2px;
        }
        .body.source {
          font-family:
            ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.5;
        }
        /* each run keeps its own spaces and line breaks */
        .eq,
        mark {
          white-space: pre-wrap;
        }
        /* underlined as well as tinted, so it never rests on color alone */
        mark {
          color: inherit;
          background-color: var(--hax-ui-accent-soft);
          text-decoration: underline;
          text-decoration-thickness: 2px;
          text-underline-offset: 2px;
        }
        .skip {
          display: block;
          margin: var(--hax-ui-gap) 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          font-style: italic;
          color: var(--hax-ui-text-muted);
        }
      `,
    ];
  }

  willUpdate(changed) {
    super.willUpdate?.(changed);
    if (changed.has("left") || changed.has("right")) {
      this._message = null;
      this._all = false;
    }
    if (["left", "right", "_view"].some((name) => changed.has(name))) {
      this.__diff = this._compare();
    }
  }

  /** the runs both sides are drawn from, or null when one side has no page */
  _compare() {
    const a = this.left ? this.left.source : null;
    const b = this.right ? this.right.source : null;
    if (typeof a !== "string" || typeof b !== "string") {
      return null;
    }
    return this._view === "source" ? diffPageSource(a, b) : diffPageText(a, b);
  }

  async _copy(side) {
    let copied = true;
    try {
      await globalThis.navigator.clipboard.writeText(side.source);
    } catch {
      copied = false;
    }
    this._message = copied
      ? { tone: "on", text: this.t.copied.replace("{name}", () => side.label) }
      : { tone: "danger", text: this.t.copyFailed };
  }

  /** one side: what both have, and what only this one has (`own`) marked */
  _runs(side, own) {
    const source = this._view === "source";
    if (!this.__diff) {
      const text = source ? side.source : htmlToText(side.source);
      return text
        ? html`<span class="eq">${text}</span>`
        : html`<span class="skip">${this.t.emptyPage}</span>`;
    }
    const runs =
      this._all || !this.__diff.changed
        ? this.__diff.runs
        : collapseUnchanged(this.__diff.runs, source ? 3 : 14);
    const mine = runs.filter(
      (run) => run.type === "eq" || run.type === "skip" || run.type === own,
    );
    if (!mine.some((run) => run.type === "skip" || run.text.trim())) {
      return html`<span class="skip">${this.t.emptyPage}</span>`;
    }
    return mine.map((run) =>
      run.type === "skip"
        ? html`<span class="skip"
            >${(source ? this.t.sameLines : this.t.sameWords).replace(
              "{n}",
              () => run.words,
            )}</span
          >`
        : run.type === "eq"
          ? html`<span class="eq">${run.text}</span>`
          : html`<mark>${run.text}</mark>`,
    );
  }

  _renderSide(side, own) {
    const here = side && typeof side.source === "string";
    const label = side ? side.label : "";
    const count = this.__diff
      ? own === "del"
        ? this.__diff.removed
        : this.__diff.added
      : 0;
    return html`<div class="side">
      <h6>${label}</h6>
      ${side && side.detail ? html`<p>${side.detail}</p>` : nothing}
      ${
        this.__diff && this.__diff.changed
          ? html`<p>
              ${(this._view === "source"
                ? this.t.onlyLines
                : this.t.onlyWords
              ).replace("{n}", () => count)}
            </p>`
          : nothing
      }
      ${
        here
          ? html`<div
                class="body ${this._view}"
                role="region"
                tabindex="0"
                aria-label="${label}"
              >
                ${this._runs(side, own)}
              </div>
              <button
                type="button"
                class="hax-ui-btn"
                aria-label="${this.t.copyFrom.replace("{name}", () => label)}"
                @click="${() => this._copy(side)}"
              >
                <simple-icon-lite
                  icon="${HaxUiAdminIcons.copy}"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${this.t.copy}
              </button>`
          : side && side.detail
            ? nothing
            : html`<p>${this.t.missing}</p>`
      }
    </div>`;
  }

  _renderView(view, icon, label) {
    return html`<button
      type="button"
      aria-pressed="${this._view === view ? "true" : "false"}"
      @click="${() => {
        this._view = view;
      }}"
    >
      <simple-icon-lite icon="${icon}" aria-hidden="true"></simple-icon-lite>
      ${label}
    </button>`;
  }

  render() {
    const diff = this.__diff;
    const shortened =
      diff &&
      diff.changed &&
      collapseUnchanged(diff.runs, this._view === "source" ? 3 : 14).some(
        (run) => run.type === "skip",
      );
    return html`
      <div class="top">
        <h5>${this.caption}</h5>
        ${
          shortened
            ? html`<button
                type="button"
                class="hax-ui-btn ghost"
                data-testid="haxcms-plugin-compare-show-all"
                @click="${() => {
                  this._all = !this._all;
                }}"
              >
                <simple-icon-lite
                  icon="${
                    this._all ? HaxUiAdminIcons.hide : HaxUiAdminIcons.preview
                  }"
                  aria-hidden="true"
                ></simple-icon-lite>
                ${this._all ? this.t.showLess : this.t.showAll}
              </button>`
            : nothing
        }
        <div class="hax-ui-seg" role="group" aria-label="${this.t.compareAs}">
          ${this._renderView("text", HaxUiAdminIcons.text, this.t.text)}
          ${this._renderView("source", HaxUiAdminIcons.api, this.t.source)}
        </div>
      </div>
      <div role="status">
        ${
          this._message
            ? html`<p class="hax-ui-message" data-tone="${this._message.tone}">
                ${this._message.text}
              </p>`
            : nothing
        }
      </div>
      ${
        diff && !diff.changed
          ? html`<p class="hax-ui-message">
              ${this._view === "source" ? this.t.sameSource : this.t.sameText}
            </p>`
          : nothing
      }
      <div class="sides">
        ${this._renderSide(this.left, "del")}
        ${this._renderSide(this.right, "ins")}
      </div>
    `;
  }
}
globalThis.customElements.define(HAXCMSPluginCompare.tag, HAXCMSPluginCompare);
export { HAXCMSPluginCompare };
