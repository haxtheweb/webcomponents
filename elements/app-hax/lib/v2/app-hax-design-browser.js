/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import {
  HaxUiDialogTitlebarStyles,
  presentWebDialogSurface,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "web-dialog/index.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "./app-hax-design-filter.js";

/** query param that holds the open design browser tab */
export const BROWSE_PARAM = "browse";

/**
 * `app-hax-design-browser`
 * Browse every template or theme with search, facets and sort, then hand the
 * pick to the create dialog (`design-chosen` event, detail: the use case item).
 * The searching and filtering is `app-hax-design-filter`, which site
 * settings also draws to pick a theme.
 */
export class AppHaxDesignBrowser extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "app-hax-design-browser";
  }

  constructor() {
    super();
    this.open = false;
    this.kind = "skeleton";
    this.items = [];
    this.t = {
      browseTitle: "Find a starting point",
      templates: "Kits",
      themes: "Themes",
      close: "Close",
      templatesHint:
        "Kits are a theme plus starter pages and content for a purpose.",
      themesHint:
        "A blank Kit is a theme with one blank Home page; pick a Kit for starter content.",
    };
    this.registerLocalization({
      context: this,
      namespace: "app-hax",
      basePath: import.meta.url + "/../../../",
    });
  }

  static get properties() {
    return {
      ...super.properties,
      open: { type: Boolean, reflect: true },
      kind: { type: String, reflect: true },
      items: { type: Array },
    };
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        web-dialog {
          --dialog-width: 1120px;
          --dialog-max-width: calc(100vw - var(--ddd-spacing-8, 32px));
          --dialog-max-height: calc(100dvh - var(--ddd-spacing-8, 32px));
          --dialog-border-radius: var(--hax-ui-radius-lg);
          z-index: var(--ddd-z-modal, 10000);
        }
        web-dialog::part(backdrop) {
          background: rgba(0, 0, 0, 0.6);
        }
        web-dialog::part(dialog) {
          background: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          border-radius: var(--hax-ui-radius-lg);
          box-shadow: var(--hax-ui-shadow-popover);
          padding: 0;
          overflow: hidden;
          height: calc(100dvh - var(--ddd-spacing-8, 32px));
          display: flex;
          flex-direction: column;
        }
        /* the tabs sit at the start of the filter's toolbar row */
        app-hax-design-filter {
          flex: 1;
          min-height: 0;
        }
        /* no overflow clipping here: it cut the focus ring of the tabs
           down to one edge; the end tabs round their own corners instead */
        .tabs {
          display: inline-flex;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
        }
        .tabs button:first-child {
          border-radius: var(--hax-ui-radius) 0 0 var(--hax-ui-radius);
        }
        .tabs button:last-child {
          border-radius: 0 var(--hax-ui-radius) var(--hax-ui-radius) 0;
        }
        .tabs button {
          all: unset;
          box-sizing: border-box;
          cursor: pointer;
          min-height: var(--ddd-control-height-sm, 40px);
          padding: 0 var(--ddd-spacing-4, 16px);
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-medium, 500);
        }
        .tabs button + button {
          border-left: 1px solid var(--hax-ui-line-strong);
        }
        .tabs button[aria-selected="true"] {
          background: var(--hax-ui-selected);
          color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-bold, 700);
          box-shadow: inset 0 -3px 0 var(--hax-ui-accent-strong);
        }
        .tabs button:hover {
          background: var(--hax-ui-hover);
        }
        .tabs button:focus-visible {
          position: relative;
          z-index: 1;
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .count {
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
      `,
    ];
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("open") && this.open) {
      // the web-dialog carries the name; its inner surface is not a second dialog
      presentWebDialogSurface(this.shadowRoot.querySelector("web-dialog"));
    }
    // the open browser and its tab are part of the address, so a reload
    // (or a shared link) comes back to the same place; closing it, or
    // picking a design, takes the param away again
    if (
      (changedProperties.has("open") || changedProperties.has("kind")) &&
      (this.open || changedProperties.get("open") === true)
    ) {
      this._syncBrowseParam();
    }
  }

  _syncBrowseParam() {
    try {
      const url = new URL(globalThis.location.href);
      if (this.open) {
        url.searchParams.set(
          BROWSE_PARAM,
          this.kind === "blank" ? "themes" : "templates",
        );
      } else {
        url.searchParams.delete(BROWSE_PARAM);
      }
      globalThis.history.replaceState(
        globalThis.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    } catch {
      // no history access: the browser still opens and closes
    }
  }

  /** Open on a tab ("skeleton" for templates, "blank" for themes). */
  show(kind) {
    this.kind = kind || "skeleton";
    if (this.filter) this.filter.reset();
    this.open = true;
  }

  close() {
    this.open = false;
    this.dispatchEvent(
      new CustomEvent("design-browser-closed", {
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** The filter that searches and facets the open tab. */
  get filter() {
    return this.shadowRoot
      ? this.shadowRoot.querySelector("app-hax-design-filter")
      : null;
  }

  _choose(item) {
    this.open = false;
    this.dispatchEvent(
      new CustomEvent("design-chosen", {
        bubbles: true,
        composed: true,
        detail: item,
      }),
    );
  }

  render() {
    const skCount = this.items.filter((i) => i.dataType === "skeleton").length;
    const thCount = this.items.filter((i) => i.dataType === "blank").length;
    return html`
      <web-dialog
        .open=${this.open}
        center
        role="dialog"
        aria-label="${this.t.browseTitle}"
        @close=${() => {
          dialogClosedSound();
          this.open = false;
        }}
      >
        <div class="hax-ui-dialog-titlebar">
          <h2 class="hax-ui-dialog-title">${this.t.browseTitle}</h2>
          <button
            class="hax-ui-dialog-close"
            aria-label="${this.t.close}"
            @click=${this.close}
          >
            <simple-icon-lite icon="icons:close"></simple-icon-lite>
          </button>
        </div>
        <app-hax-design-filter
          .items=${this.items}
          .kind=${this.kind}
          .hint=${
            this.kind === "skeleton" ? this.t.templatesHint : this.t.themesHint
          }
          @design-picked=${(e) => this._choose(e.detail)}
        >
          <div
            slot="toolbar-start"
            class="tabs"
            role="tablist"
            aria-label="${this.t.browseTitle}"
          >
            <button
              role="tab"
              aria-selected="${this.kind === "skeleton"}"
              @click=${() => {
                this.kind = "skeleton";
              }}
            >
              ${this.t.templates} <span class="count">${skCount}</span>
            </button>
            <button
              role="tab"
              aria-selected="${this.kind === "blank"}"
              @click=${() => {
                this.kind = "blank";
              }}
            >
              ${this.t.themes} <span class="count">${thCount}</span>
            </button>
          </div>
        </app-hax-design-filter>
      </web-dialog>
    `;
  }
}
customElements.define(AppHaxDesignBrowser.tag, AppHaxDesignBrowser);
