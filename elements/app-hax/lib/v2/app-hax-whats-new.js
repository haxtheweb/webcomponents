/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminStyles } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import {
  HaxUiDialogTitlebarStyles,
  presentWebDialogSurface,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "web-dialog/index.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { store } from "./AppHaxStore.js";
import {
  loadWhatsNew,
  markWhatsNewSeen,
  seenWhatsNew,
} from "./app-hax-whats-new-data.js";

/** past this many entries the dots give way to the "3 of 12" label alone */
const MAX_DOTS = 8;

/**
 * `app-hax-whats-new`
 * What's New on the workbench (haxtheweb/issues#3172): one entry at a time,
 * each a screenshot (or its type's mark), a type chip, a short title and
 * description and its links, stepped through like the getting started
 * tour. Entries come from the feed built by elements/app-hax/whats-new;
 * each one shown is remembered as seen, which clears its "new" mark in
 * the bell. Opened from the bell and from Search and commands.
 * @element app-hax-whats-new
 */
export class AppHaxWhatsNew extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "app-hax-whats-new";
  }

  constructor() {
    super();
    this.open = false;
    this.index = 0;
    this.items = [];
    this.types = [];
    this._seen = [];
    this.t = {
      ...(this.t || {}),
      whatsNew: "What's new",
      close: "Close What's new",
      entryOf: "{step} of {total}",
      goToEntry: "Go to {step}: {title}",
      next: "Next",
      back: "Back",
      done: "Done",
      newLabel: "New",
      tip: "Tip",
      nothingNew: "Nothing new yet. Check back after the next update.",
      opensInNewTab: "{title} (opens in a new tab)",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/app-hax-whats-new.en.json", import.meta.url)
          .href + "/../",
    });
  }

  static get properties() {
    return {
      ...super.properties,
      open: { type: Boolean, reflect: true },
      index: { type: Number },
      items: { type: Array, attribute: false },
      types: { type: Array, attribute: false },
      _seen: { type: Array, attribute: false, state: true },
    };
  }

  get _name() {
    return store.user && store.user.name ? store.user.name : "";
  }

  /**
   * Open at an entry (its uuid) or the first one
   * @param {string} [uuid]
   */
  async openAt(uuid = "") {
    if (!this.items.length) {
      const feed = await loadWhatsNew();
      this.items = feed.items;
      this.types = feed.types;
    }
    // what was new when it opened stays marked new while it is open
    this._seen = seenWhatsNew(this._name);
    const at = this.items.findIndex((e) => e.uuid === uuid);
    this.index = at === -1 ? 0 : at;
    this.open = true;
    this._markCurrent();
    this.updateComplete.then(() => setTimeout(() => this._focusHeading(), 120));
  }

  close() {
    this.open = false;
  }

  _markCurrent() {
    const e = this.items[this.index];
    if (e) {
      markWhatsNewSeen(this._name, [e.uuid], this.items);
    }
  }

  _go(i) {
    const next = Math.max(0, Math.min(this.items.length - 1, i));
    if (next === this.index) {
      return;
    }
    this.index = next;
    this._markCurrent();
    this.updateComplete.then(() => this._focusHeading());
  }

  _focusHeading() {
    const h = this.shadowRoot && this.shadowRoot.querySelector("#entry-title");
    if (h) {
      h.focus({ preventScroll: true });
    }
  }

  _onKey(e) {
    if (!this.open || e.altKey || e.ctrlKey || e.metaKey) {
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      this._go(this.index + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      this._go(this.index - 1);
    }
  }

  _onClose() {
    if (this.open) {
      this.close();
    }
  }

  _type(e) {
    return this.types.find((t) => t.uuid === e.type) || null;
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminStyles,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          display: contents;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        web-dialog {
          --dialog-width: 640px;
          --dialog-max-width: calc(100vw - var(--ddd-spacing-8, 32px));
          --dialog-max-height: calc(100dvh - var(--ddd-spacing-8, 32px));
          --dialog-border-radius: var(--hax-ui-radius-lg);
          z-index: var(--ddd-z-modal, 10000);
        }
        web-dialog::part(backdrop) {
          background: rgba(0, 0, 0, 0.6);
        }
        web-dialog::part(dialog) {
          display: flex;
          flex-direction: column;
          background: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          border-radius: var(--hax-ui-radius-lg);
          box-shadow: var(--hax-ui-shadow-popover);
          padding: 0;
          overflow: hidden;
        }
        .hax-ui-dialog-title {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          --simple-icon-width: 20px;
          --simple-icon-height: 20px;
        }
        .body {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        /* the picture: a screenshot of the thing, or its type's mark */
        .visual {
          display: block;
          /* captures are 1280 by 800 */
          aspect-ratio: 16 / 10;
          width: 100%;
          overflow: hidden;
          border-bottom: 1px solid var(--hax-ui-line);
          background: var(--hax-ui-sunken);
        }
        .visual img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: top center;
        }
        /* no picture: a short band with the type's mark in its color */
        .visual.mark {
          display: flex;
          align-items: center;
          justify-content: center;
          aspect-ratio: auto;
          height: 140px;
        }
        .visual.mark span {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 88px;
          height: 88px;
          border-radius: 50%;
          background: var(--entry-color);
          --simple-icon-width: 48px;
          --simple-icon-height: 48px;
          --simple-icon-color: var(--entry-ink);
        }
        .copy {
          padding: var(--ddd-spacing-4, 16px) var(--ddd-spacing-5, 20px)
            var(--ddd-spacing-5, 20px);
          box-sizing: border-box;
        }
        .meta {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          margin-bottom: var(--ddd-spacing-2, 8px);
        }
        /* the type: its color filled, its icon and its name (never color
           alone), black or white text as the type says */
        .chip {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          height: 24px;
          padding: 0 var(--ddd-spacing-2, 8px);
          border-radius: var(--hax-ui-radius-pill);
          background: var(--entry-color);
          color: var(--entry-ink);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
          --simple-icon-color: var(--entry-ink);
        }
        .flag {
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-accent-strong);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .step-label {
          margin-inline-start: auto;
          white-space: nowrap;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .dots {
          display: inline-flex;
        }
        .step-dot {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          padding: 0;
          margin: 0;
          border: 0;
          background: transparent;
          cursor: pointer;
          border-radius: var(--hax-ui-radius);
        }
        .step-dot::before {
          content: "";
          display: block;
          width: var(--ddd-spacing-4, 16px);
          height: var(--ddd-spacing-1, 4px);
          border-radius: var(--hax-ui-radius-pill);
          background: var(--hax-ui-line-strong);
        }
        .step-dot[aria-current="true"]::before {
          background: var(--hax-ui-accent-strong);
          height: 6px;
        }
        .step-dot:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        h3 {
          margin: 0 0 var(--ddd-spacing-2, 8px);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-s, 24px);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.2;
          color: var(--hax-ui-text);
        }
        h3:focus,
        h3:focus-visible {
          outline: none;
        }
        p {
          margin: 0 0 var(--ddd-spacing-2, 8px);
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.5;
          color: var(--hax-ui-text);
        }
        .links {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
          margin-top: var(--ddd-spacing-3, 12px);
        }
        .links .hax-ui-btn simple-icon-lite,
        .button-group .hax-ui-btn simple-icon-lite {
          --simple-icon-width: 18px;
          --simple-icon-height: 18px;
        }
        .button-group {
          display: flex;
          gap: var(--hax-ui-gap-md);
          align-items: center;
          min-height: var(--hax-ui-action-bar-height);
          padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-5, 20px);
          border-top: 1px solid var(--hax-ui-line);
          box-sizing: border-box;
          flex: none;
        }
        .button-group .spacer {
          flex: 1;
        }
        @media (max-width: 520px) {
          .copy {
            padding: var(--ddd-spacing-3, 12px) var(--ddd-spacing-4, 16px)
              var(--ddd-spacing-4, 16px);
          }
          h3 {
            font-size: var(--ddd-font-size-xs, 20px);
          }
          .button-group {
            padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-3, 12px);
          }
          .button-group .hax-ui-btn,
          .links .hax-ui-btn {
            min-height: var(--hax-ui-row-height-roomy, 40px);
          }
        }
      `,
    ];
  }

  _visual(e, type) {
    const v = e.visual;
    if (v && v.mode === "screenshot" && v.src) {
      return html`<div class="visual">
        <img src="${v.src}" alt="${v.alt || ""}" loading="lazy" />
      </div>`;
    }
    // no screenshot (or an element visual, which renders live once the
    // dashboard can load an element's demo): the type's mark
    return html`<div class="visual mark" aria-hidden="true">
      <span
        ><simple-icon-lite
          icon="${type ? type.icon : "icons:stars"}"
        ></simple-icon-lite
      ></span>
    </div>`;
  }

  render() {
    if (!this.open) {
      return html``;
    }
    const total = this.items.length;
    const e = this.items[this.index];
    const type = e ? this._type(e) : null;
    const last = this.index >= total - 1;
    const isNew = e && e.kind === "update" && !this._seen.includes(e.uuid);
    return html`<web-dialog
      .open="${this.open}"
      center
      role="dialog"
      aria-label="${this.t.whatsNew}"
      @close="${this._onClose}"
      @keydown="${this._onKey}"
    >
      <div class="hax-ui-dialog-titlebar">
        <h2 class="hax-ui-dialog-title">
          <simple-icon-lite
            icon="social:notifications"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.whatsNew}
        </h2>
        <button
          class="hax-ui-dialog-close"
          type="button"
          aria-label="${this.t.close}"
          @click="${this.close}"
        >
          <simple-icon-lite
            icon="icons:close"
            aria-hidden="true"
          ></simple-icon-lite>
        </button>
      </div>
      <div class="body">
        ${
          e
            ? html`<div
                class="entry"
                style="--entry-color: var(${type ? type.color : "--ddd-primary-8"}); --entry-ink: ${type && type.ink === "white" ? "white" : "black"};"
              >
                ${this._visual(e, type)}
                <div class="copy">
                  <div class="meta">
                    ${
                      type
                        ? html`<span class="chip"
                            ><simple-icon-lite
                              icon="${type.icon}"
                              aria-hidden="true"
                            ></simple-icon-lite
                            >${type.label}</span
                          >`
                        : ""
                    }
                    ${
                      e.kind === "tip"
                        ? html`<span class="flag">${this.t.tip}</span>`
                        : isNew
                          ? html`<span class="flag">${this.t.newLabel}</span>`
                          : ""
                    }
                    <span class="step-label" aria-live="polite"
                      >${this.t.entryOf
                        .replace("{step}", () => String(this.index + 1))
                        .replace("{total}", () => String(total))}</span
                    >
                    ${
                      total > 1 && total <= MAX_DOTS
                        ? html`<span class="dots"
                            >${this.items.map(
                              (item, i) =>
                                html`<button
                                  type="button"
                                  class="step-dot"
                                  aria-current="${
                                    i === this.index ? "true" : "false"
                                  }"
                                  aria-label="${this.t.goToEntry
                                    .replace("{step}", () => String(i + 1))
                                    .replace("{title}", () => item.label)}"
                                  @click="${() => this._go(i)}"
                                ></button>`,
                            )}</span
                          >`
                        : ""
                    }
                  </div>
                  <h3 id="entry-title" tabindex="-1">${e.label}</h3>
                  <p>${e.description}</p>
                  ${
                    e.links && e.links.length
                      ? html`<div class="links">
                          ${e.links.map(
                            (l) =>
                              html`<a
                                class="hax-ui-btn ghost"
                                href="${l.url}"
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="${this.t.opensInNewTab.replace(
                                  "{title}",
                                  () => l.title,
                                )}"
                                ><simple-icon-lite
                                  icon="icons:open-in-new"
                                  aria-hidden="true"
                                ></simple-icon-lite
                                >${l.title}</a
                              >`,
                          )}
                        </div>`
                      : ""
                  }
                </div>
              </div>`
            : html`<div class="copy"><p>${this.t.nothingNew}</p></div>`
        }
      </div>
      <div class="button-group">
        <span class="spacer"></span>
        ${
          this.index > 0
            ? html`<button
                class="hax-ui-btn ghost"
                type="button"
                @click="${() => this._go(this.index - 1)}"
              >
                <simple-icon-lite
                  icon="hardware:keyboard-arrow-left"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.back}
              </button>`
            : ""
        }
        ${
          last
            ? html`<button
                class="hax-ui-btn primary"
                type="button"
                @click="${this.close}"
              >
                <simple-icon-lite
                  icon="icons:check"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.done}
              </button>`
            : html`<button
                class="hax-ui-btn primary"
                type="button"
                @click="${() => this._go(this.index + 1)}"
              >
                ${this.t.next}<simple-icon-lite
                  icon="hardware:keyboard-arrow-right"
                  aria-hidden="true"
                ></simple-icon-lite>
              </button>`
        }
      </div>
    </web-dialog>`;
  }

  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    // the named web-dialog is the dialog; its inner surface is not a second one
    if (this.open) {
      presentWebDialogSurface(this.shadowRoot.querySelector("web-dialog"));
    }
  }
}
globalThis.customElements.define(AppHaxWhatsNew.tag, AppHaxWhatsNew);
