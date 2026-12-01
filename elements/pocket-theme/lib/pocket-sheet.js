/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { html, css } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";

/**
 * `pocket-sheet`
 * Bottom sheet for phone-first themes: a modal <dialog> that slides up from the
 * bottom edge, with a labelled close button. Esc, the close button or a tap on
 * the backdrop closes it, and focus returns to what opened it.
 * @element pocket-sheet
 */
class PocketSheet extends DDD {
  static get tag() {
    return "pocket-sheet";
  }
  constructor() {
    super();
    this.open = false;
    this.floating = true;
    this.heading = "";
    this.closeLabel = "Close";
  }
  static get properties() {
    return {
      ...super.properties,
      open: { type: Boolean, reflect: true },
      floating: { type: Boolean },
      heading: { type: String },
      closeLabel: { type: String, attribute: "close-label" },
    };
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: contents;
        }
        dialog {
          box-sizing: border-box;
          margin: auto auto var(--ddd-spacing-0) auto;
          padding: var(--ddd-spacing-0);
          width: 100%;
          max-width: 560px;
          max-height: 88dvh;
          border: var(--ddd-border-sm);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          border-bottom: none;
          border-radius: var(--ddd-radius-lg) var(--ddd-radius-lg) 0 0;
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          box-shadow: var(--ddd-boxShadow-lg);
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        dialog:not([open]) {
          display: none;
        }
        dialog::backdrop {
          background-color: var(--ddd-backdrop);
        }
        @media (prefers-reduced-motion: no-preference) {
          dialog[open] {
            animation: ddd-motion-sheet-up 0.22s ease-out;
          }
        }
        @keyframes ddd-motion-sheet-up {
          from {
            transform: translateY(40%);
            opacity: 0.4;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        .grab {
          width: var(--ddd-spacing-10);
          height: var(--ddd-spacing-1);
          border-radius: var(--ddd-radius-rounded);
          margin: var(--ddd-spacing-2) auto 0;
          background-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
        }
        header {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          border-bottom: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
        }
        h2 {
          flex: 1;
          margin: var(--ddd-spacing-0);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-s);
          font-weight: var(--ddd-font-weight-bold);
        }
        .close {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1);
          min-height: var(--ddd-spacing-10);
          padding: var(--ddd-spacing-0) var(--ddd-spacing-3);
          border: var(--ddd-border-sm);
          border-color: currentColor;
          border-radius: var(--ddd-radius-rounded);
          background-color: transparent;
          color: inherit;
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          cursor: pointer;
        }
        .close:hover,
        .close:focus-visible {
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
        }
        .close:focus-visible {
          outline: var(--ddd-border-md);
          outline-color: currentColor;
          outline-offset: 2px;
        }
        .close:active {
          transform: translateY(1px);
        }
        .body {
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: var(--ddd-spacing-4);
          padding-bottom: calc(
            var(--ddd-spacing-6) + env(safe-area-inset-bottom)
          );
        }
      `,
    ];
  }
  render() {
    return html`
      <dialog
        aria-labelledby="title"
        @close="${this._onClose}"
        @click="${this._backdrop}"
      >
        <div class="grab" aria-hidden="true"></div>
        <header>
          <h2 id="title">${this.heading}</h2>
          <button class="close" type="button" @click="${this.hide}">
            <simple-icon-lite
              icon="icons:close"
              aria-hidden="true"
            ></simple-icon-lite>
            <span>${this.closeLabel}</span>
          </button>
        </header>
        <div class="body"><slot></slot></div>
      </dialog>
    `;
  }
  show() {
    this._opener = globalThis.document.activeElement;
    this.open = true;
  }
  hide() {
    this.open = false;
  }
  _backdrop(e) {
    // a tap on the dialog element itself (not its contents) is the backdrop
    if (e.target && e.target.tagName === "DIALOG") this.hide();
  }
  _onClose() {
    if (this.open) this.open = false;
  }
  updated(changed) {
    if (super.updated) super.updated(changed);
    if (changed.has("open")) {
      const d = this.shadowRoot.querySelector("dialog");
      if (!d) return;
      if (this.open && !d.open) {
        d.showModal();
        this.dispatchEvent(
          new CustomEvent("pocket-sheet-opened", {
            bubbles: true,
            composed: true,
            detail: this,
          }),
        );
      } else if (!this.open && d.open) {
        d.close();
        if (this._opener && this._opener.focus) this._opener.focus();
      }
    }
  }
}
globalThis.customElements.define(PocketSheet.tag, PocketSheet);
export { PocketSheet };
