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
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "web-dialog/index.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  fetchWhatsNew,
  fetchTips,
  prepareEntries,
  loadEntryTranslations,
  WHATS_NEW_READ_EVENT,
} from "./app-hax-notifications.js";

/** past this many entries the dots give way to the "3 of 12" label alone */
const MAX_DOTS = 8;

/** a new order each time (Fisher-Yates over crypto randomness) */
function shuffle(list) {
  const out = [...list];
  const rand = new Uint32Array(out.length || 1);
  globalThis.crypto.getRandomValues(rand);
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * `app-hax-whats-new`
 * What's New and tips on the workbench (haxtheweb/issues#3172): one entry
 * at a time, each a screenshot (or its type's mark), a type chip, a short
 * title and description and its links, stepped through like the getting
 * started tour. Every step is the same size, so Back and Next stay put.
 * What's New is the newest release's entries (GET notifications/whats-new,
 * opened by the release welcome in the bell or "What's new" in Search and
 * commands); tips are the tip pool (GET notifications/tips, opened by the
 * tip of the day or "Tip of the day"), today's first, then the rest in a
 * new order each time.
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
    this.mode = "whatsNew";
    this.version = "";
    this.t = {
      ...(this.t || {}),
      whatsNew: "What's new",
      whatsNewIn: "What's new in HAX {version}",
      didYouKnow: "Did you know?",
      close: "Close",
      entryOf: "{step} of {total}",
      goToEntry: "Go to {step}: {title}",
      next: "Next",
      back: "Back",
      done: "Done",
      nothingNew: "Nothing new yet. Check back after the next update.",
      noTips: "No tips yet.",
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
      /** whatsNew or tips */
      mode: { type: String, reflect: true },
      version: { type: String },
    };
  }

  /**
   * Open What's New (the newest release), at an entry or its first
   * @param {string} [uuid]
   */
  async openWhatsNew(uuid = "") {
    const [feed, text] = await Promise.all([
      fetchWhatsNew(),
      loadEntryTranslations(),
    ]);
    const { types, items } = prepareEntries(feed, text);
    this.mode = "whatsNew";
    this.version = feed.version;
    this._show(types, items, uuid);
  }

  /**
   * Open the tips: the one asked for (or today's) first, then the rest
   * @param {string} [uuid]
   */
  async openTips(uuid = "") {
    const [pool, text] = await Promise.all([
      fetchTips(),
      loadEntryTranslations(),
    ]);
    const { types, items } = prepareEntries(pool, text);
    const first = uuid || pool.today;
    const lead = items.filter((e) => e.uuid === first);
    const rest = shuffle(items.filter((e) => e.uuid !== first));
    this.mode = "tips";
    this.version = "";
    this._show(types, [...lead, ...rest], first);
  }

  _show(types, items, uuid) {
    this.types = types;
    this.items = items;
    const at = items.findIndex((e) => e.uuid === uuid);
    this.index = at === -1 ? 0 : at;
    this.open = true;
    this.updateComplete.then(() => setTimeout(() => this._focusHeading(), 120));
  }

  /**
   * Closing What's New any way (Done, X or Escape) marks it read, so the
   * bell's release welcome no longer shows as unread (haxtheweb/issues#3542 C7)
   */
  close() {
    if (this.open && this.mode === "whatsNew") {
      globalThis.dispatchEvent(new CustomEvent(WHATS_NEW_READ_EVENT));
    }
    this.open = false;
  }

  /** Done on the last entry */
  _done() {
    this.close();
  }

  _go(i) {
    const next = Math.max(0, Math.min(this.items.length - 1, i));
    if (next === this.index) {
      return;
    }
    this.index = next;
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
    dialogClosedSound();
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
        /* no picture: the type's mark in its color, in the same box as the
           pictures, so a step never changes the dialog's size; a set with
           no pictures at all (most tips) gets a short band instead */
        .visual.mark {
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .body:not(.has-pictures) .visual {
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
        /* a fixed height for the words too: longer ones scroll inside it */
        .copy {
          height: 12rem;
          overflow-y: auto;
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
    const tips = this.mode === "tips";
    const title = tips
      ? this.t.didYouKnow
      : this.version
        ? this.t.whatsNewIn.replace("{version}", () => this.version)
        : this.t.whatsNew;
    const pictures = this.items.some(
      (i) => i.visual && i.visual.mode === "screenshot" && i.visual.src,
    );
    return html`<web-dialog
      .open="${this.open}"
      center
      role="dialog"
      aria-label="${title}"
      @close="${this._onClose}"
      @keydown="${this._onKey}"
    >
      <div class="hax-ui-dialog-titlebar">
        <h2 class="hax-ui-dialog-title">
          <simple-icon-lite
            icon="${tips ? "icons:lightbulb-outline" : "icons:stars"}"
            aria-hidden="true"
          ></simple-icon-lite
          >${title}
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
      <div class="body ${pictures ? "has-pictures" : ""}">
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
            : html`<div class="copy">
                <p>${tips ? this.t.noTips : this.t.nothingNew}</p>
              </div>`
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
                @click="${this._done}"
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
