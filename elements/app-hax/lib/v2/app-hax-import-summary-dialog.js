/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { HaxUiAdminStyles } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import {
  HaxUiDialogTitlebarStyles,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

/**
 * The counts an import summary shows, in a fixed order: the kinds the
 * dashboard has names for first, then any other kind an importer names,
 * with files last.
 * @param {Object} kinds { <kind>: count } from site/import/{platform}/inspect
 * @param {Object} names { <kind>: label } (translated by the caller)
 * @returns {Array<{kind: string, count: number, label: string}>}
 */
export function importSummaryCounts(kinds, names = {}) {
  if (!kinds || typeof kinds !== "object") {
    return [];
  }
  const known = Object.keys(names).filter((k) => k !== "files");
  const rest = Object.keys(kinds)
    .filter((k) => !known.includes(k) && k !== "files")
    .sort();
  const order = [...known, ...rest, "files"];
  const out = [];
  for (const kind of order) {
    const count = kinds[kind];
    if (!Number.isInteger(count) || count < 0) {
      continue;
    }
    // a kind with nothing in it is not worth a line, except the pages
    if (count === 0 && kind !== "pages") {
      continue;
    }
    out.push({ kind, count, label: names[kind] || kind });
  }
  return out;
}

/** How many pages an outline holds, nested ones included. */
export function importOutlineSize(outline) {
  if (!Array.isArray(outline)) {
    return 0;
  }
  let n = 0;
  for (const node of outline) {
    if (node && typeof node.title === "string") {
      n += 1 + importOutlineSize(node.children);
    }
  }
  return n;
}

/**
 * `app-hax-import-summary-dialog`
 * What an import will bring over, before anything is imported: the counts
 * by kind, the pages it will make and what it leaves out, with Import and
 * Cancel. The HAX UI dialog frame on a native modal dialog. The importer
 * plugin's titles and warnings are shown as text, never as HTML.
 *
 * Use the helper rather than the element:
 *
 *   const go = await showImportSummary({ summary, labels, kindNames });
 *   // true to import, false when cancelled
 *
 * @element app-hax-import-summary-dialog
 */
export class AppHaxImportSummaryDialog extends LitElement {
  static get tag() {
    return "app-hax-import-summary-dialog";
  }
  constructor() {
    super();
    this.summary = {};
    this.labels = {};
    this.kindNames = {};
    this.fileName = "";
    this._resolve = null;
  }
  static get properties() {
    return {
      /** { title?, kinds, outline, warnings? } from site/import/{platform}/inspect */
      summary: { type: Object },
      /**
       * { title, intro, counts, pages, leftOut, cancel, import, close }
       * (translated by the caller); {count} in pages and leftOut is the number
       */
      labels: { type: Object },
      /** { <kind>: label } for the kinds the dashboard has names for */
      kindNames: { type: Object, attribute: false },
      /** the uploaded file, when the import is from one */
      fileName: { type: String, attribute: "file-name" },
    };
  }
  static get styles() {
    return [
      ...HaxUiAdminStyles,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          display: contents;
        }
        dialog {
          width: min(640px, calc(100vw - 32px));
          max-height: calc(100dvh - 32px);
          box-sizing: border-box;
          margin: auto;
          padding: 0;
          overflow: hidden;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--ddd-radius-sm, 8px);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          box-shadow: var(--hax-ui-shadow-popover);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color-scheme: var(--hax-ui-color-scheme, inherit);
        }
        dialog::backdrop {
          background-color: rgba(0, 3, 33, 0.32);
        }
        dialog[open] {
          display: flex;
          flex-direction: column;
        }
        .body {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-lg);
          min-height: 0;
          overflow: auto;
          padding: var(--ddd-spacing-4, 16px);
        }
        p {
          margin: 0;
        }
        .source {
          font-weight: var(--ddd-font-weight-bold, 700);
          overflow-wrap: anywhere;
        }
        h3 {
          margin: 0 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        /* the counts: a number over its kind, side by side */
        .counts {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .counts li {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          min-width: 88px;
          padding: var(--hax-ui-gap-md) 12px;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-accent-soft);
        }
        .count {
          font-size: 1.5em;
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.2;
          color: var(--hax-ui-accent-strong);
        }
        .kind {
          color: var(--hax-ui-text-muted);
        }
        details {
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
          padding: var(--hax-ui-gap-md) 12px;
        }
        summary {
          cursor: pointer;
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        summary:focus-visible {
          outline: var(--hax-ui-focus-width, 2px) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        details ul {
          margin: var(--hax-ui-gap-md) 0 0;
          padding-inline-start: 1.25em;
        }
        details ul ul {
          margin-top: 2px;
        }
        details li {
          overflow-wrap: anywhere;
        }
        .outline {
          max-height: 240px;
          overflow: auto;
        }
        .left-out summary simple-icon-lite {
          color: var(--hax-ui-warning);
          --simple-icon-width: var(--hax-ui-icon, 18px);
          --simple-icon-height: var(--hax-ui-icon, 18px);
          vertical-align: text-bottom;
          margin-inline-end: 4px;
        }
        .acts {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
          padding: 0 var(--ddd-spacing-4, 16px) var(--ddd-spacing-4, 16px);
        }
      `,
    ];
  }

  /**
   * Show it and wait for an answer.
   * @returns {Promise<boolean>} true to import
   */
  ask() {
    return new Promise((resolve) => {
      this._resolve = resolve;
      this.updateComplete.then(() => {
        const dialog = this.shadowRoot.querySelector("dialog");
        if (!dialog || typeof dialog.showModal !== "function") {
          this._finish(true);
          return;
        }
        dialog.showModal();
        const ok = this.shadowRoot.querySelector(".ok");
        if (ok) {
          ok.focus();
        }
      });
    });
  }

  _finish(accepted) {
    const dialog = this.shadowRoot
      ? this.shadowRoot.querySelector("dialog")
      : null;
    if (dialog && dialog.open) {
      dialog.close();
    }
    const resolve = this._resolve;
    this._resolve = null;
    if (typeof resolve === "function") {
      resolve(!!accepted);
    }
    if (this.parentNode) {
      this.remove();
    }
  }

  _cancel(e) {
    // Escape and the native close both arrive here
    if (e) {
      e.preventDefault();
    }
    this._finish(false);
  }

  _outline(list) {
    return html`<ul>
      ${list.map(
        (node) =>
          html`<li>
            ${node.title}
            ${
              Array.isArray(node.children) && node.children.length
                ? this._outline(node.children)
                : nothing
            }
          </li>`,
      )}
    </ul>`;
  }

  render() {
    const l = this.labels || {};
    const s = this.summary || {};
    const counts = importSummaryCounts(s.kinds, this.kindNames || {});
    const outline = Array.isArray(s.outline) ? s.outline : [];
    const pages = importOutlineSize(outline);
    const warnings = Array.isArray(s.warnings)
      ? s.warnings.filter((w) => typeof w === "string" && w !== "")
      : [];
    const source = s.title || this.fileName;
    return html`
      <dialog
        aria-labelledby="title"
        aria-describedby="intro"
        @cancel="${this._cancel}"
        @close="${dialogClosedSound}"
      >
        <div class="hax-ui-dialog-titlebar">
          <h2 id="title" class="hax-ui-dialog-title">${l.title}</h2>
          <button
            type="button"
            class="hax-ui-dialog-close"
            aria-label="${l.close || l.cancel || "Close"}"
            @click="${this._cancel}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.close}"
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </div>
        <div class="body">
          ${source ? html`<p class="source">${source}</p>` : nothing}
          <p id="intro">${l.intro}</p>
          <section aria-labelledby="counts-title">
            <h3 id="counts-title">${l.counts}</h3>
            <ul class="counts">
              ${counts.map(
                (c) =>
                  html`<li data-kind="${c.kind}">
                    <span class="count">${c.count}</span>
                    <span class="kind">${c.label}</span>
                  </li>`,
              )}
            </ul>
          </section>
          ${
            pages
              ? html`<details class="pages">
                  <summary>
                    ${String(l.pages || "").replace("{count}", pages)}
                  </summary>
                  <div class="outline">${this._outline(outline)}</div>
                </details>`
              : nothing
          }
          ${
            warnings.length
              ? html`<details class="left-out" open>
                  <summary>
                    <simple-icon-lite
                      icon="icons:warning"
                      aria-hidden="true"
                    ></simple-icon-lite
                    >${String(l.leftOut || "").replace(
                      "{count}",
                      warnings.length,
                    )}
                  </summary>
                  <ul>
                    ${warnings.map((w) => html`<li>${w}</li>`)}
                  </ul>
                </details>`
              : nothing
          }
        </div>
        <div class="acts">
          <button
            type="button"
            class="hax-ui-btn ghost cancel"
            @click="${this._cancel}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.close}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${l.cancel}
          </button>
          <button
            type="button"
            class="hax-ui-btn primary ok"
            @click="${() => this._finish(true)}"
          >
            <simple-icon-lite
              icon="${HaxUiAdminIcons.check}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${l.import}
          </button>
        </div>
      </dialog>
    `;
  }
}

globalThis.customElements.define(
  AppHaxImportSummaryDialog.tag,
  AppHaxImportSummaryDialog,
);

/**
 * Show what an import will bring over and wait for Import or Cancel.
 * @param {Object} opts { summary, labels, kindNames, fileName }
 * @returns {Promise<boolean>} true to import
 */
export function showImportSummary(opts = {}) {
  const el = globalThis.document.createElement(AppHaxImportSummaryDialog.tag);
  el.summary = opts.summary || {};
  el.labels = opts.labels || {};
  el.kindNames = opts.kindNames || {};
  el.fileName = opts.fileName || "";
  globalThis.document.body.appendChild(el);
  return el.ask();
}
