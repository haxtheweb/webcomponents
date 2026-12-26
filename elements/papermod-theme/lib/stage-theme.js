/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS, untracked } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  publishedPages,
  pagesUnder,
  pageHref,
} from "@haxtheweb/papermod-theme/lib/site-pages.js";

/**
 * The slides next to one: left and right are the pages beside it, up is the
 * page it sits under, down is the first page under it.
 */
export function slidesAround(pages, activeId) {
  const active = pages.find((item) => item.id === activeId);
  if (!active) {
    return { left: null, right: null, up: null, down: null, at: 0, of: 0 };
  }
  const row = pagesUnder(pages, active.parent);
  const at = row.indexOf(active);
  return {
    left: row[at - 1] || null,
    right: row[at + 1] || null,
    up: pages.find((item) => item.id === active.parent) || null,
    down: pagesUnder(pages, active.id)[0] || null,
    at: at + 1,
    of: row.length,
  };
}

const KEYS = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};
const ICONS = {
  left: "icons:chevron-left",
  right: "icons:chevron-right",
  up: "icons:expand-less",
  down: "icons:expand-more",
};

/**
 * `stage-theme`
 * Site theme where each page is a full screen slide you can still scroll.
 *
 * The layout pays homage to reveal.js by Hakim El Hattab (MIT).
 * None of its code, styles or assets are used; see NOTICE.
 *
 * A HAXCMSLitElementTheme built on HomageColumnTheme: HAXcms theme parts in
 * that layout, with colors, fonts and widths from DDD tokens.
 *
 * @title Stage
 * @haxcms-theme-category Website, Portfolio
 * @haxcms-theme-description A talk, a pitch or a kiosk: every page fills the screen, sections go across and their pages go down.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by Presentation framework
 * @haxcms-theme-inspired-by-theme reveal.js
 * @haxcms-theme-priority 0
 * @demo ../demo/stage-theme/index.html
 * @element stage-theme
 */
class StageTheme extends HomageColumnTheme {
  static get tag() {
    return "stage-theme";
  }
  static get properties() {
    return {
      ...super.properties,
      _around: { state: true },
    };
  }
  constructor() {
    super();
    this.t = {
      ...this.t,
      slideLeft: "Previous slide",
      slideRight: "Next slide",
      slideUp: "Up a level",
      slideDown: "Down a level",
      slideCount: "Slide {at} of {of}",
    };
    this._around = slidesAround([], "");
    this.__keys = this.__keys.bind(this);
  }
  connectedCallback() {
    super.connectedCallback();
    this.__homageDisposers.push(autorun(() => this._readSlides()));
    globalThis.addEventListener("keydown", this.__keys);
  }
  disconnectedCallback() {
    globalThis.removeEventListener("keydown", this.__keys);
    super.disconnectedCallback();
  }
  _readStoreSnapshot() {
    super._readStoreSnapshot();
    untracked(() => this._readSlides());
  }
  _readSlides() {
    this._around = slidesAround(publishedPages(), toJS(store.activeId));
  }
  /**
   * Arrow keys move between slides only when nothing else wants them: not in
   * the editor, not with focus in a control or a block, and up and down
   * scroll first while the slide has more to show that way.
   */
  __keys(e) {
    const way = KEYS[e.key];
    if (
      !way ||
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      this.editMode
    ) {
      return;
    }
    const target = e.composedPath()[0];
    const doc = globalThis.document;
    if (target !== doc.body && target !== doc.documentElement) {
      const slideLink = target.closest?.(".ways a, .skip-link");
      if (!slideLink) {
        return;
      }
    }
    const page = doc.scrollingElement;
    const left = page.scrollHeight - page.clientHeight - page.scrollTop;
    if ((way === "up" && page.scrollTop > 4) || (way === "down" && left > 4)) {
      return;
    }
    const link = this.shadowRoot.querySelector(
      `a[data-way="${way}"]:not([hidden])`,
    );
    if (link) {
      e.preventDefault();
      link.click();
    }
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 1120px;
        }
        .bar {
          max-width: none;
          min-height: 56px;
        }
        main.inner {
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-height: calc(100svh - 56px - var(--homage-top));
          padding-block: var(--ddd-spacing-6) var(--ddd-spacing-20);
        }
        site-breadcrumb,
        site-active-tags,
        .page-date {
          display: none;
        }
        site-active-title h1 {
          margin: 0;
          font-size: clamp(2.5rem, 7vw, 6rem);
          line-height: 1.02;
          text-wrap: balance;
        }
        #contentcontainer {
          --ddd-theme-measure: 46ch;
          --haxcms-theme-content-min-height: 0px;
          font-size: clamp(1.25rem, 2.2vw, 1.75rem);
        }
        .ways {
          position: fixed;
          right: var(--ddd-spacing-4);
          bottom: var(--ddd-spacing-4);
          z-index: 2;
          display: grid;
          grid-template-areas:
            ". up ."
            "left count right"
            ". down .";
          place-items: center;
          padding: var(--ddd-spacing-1);
          border: 1px solid var(--homage-rule);
          border-radius: var(--ddd-radius-md);
          background-color: var(--homage-bg);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
        }
        .ways a {
          display: grid;
          place-items: center;
          width: 40px;
          height: 32px;
          border-radius: var(--ddd-radius-xs);
          color: var(--homage-accent);
          --simple-icon-width: 28px;
          --simple-icon-height: 28px;
        }
        .ways a:hover {
          background-color: var(--homage-accent);
          color: var(--homage-bg);
        }
        .ways a[hidden] {
          display: grid;
          visibility: hidden;
        }
        .count {
          grid-area: count;
          min-width: 40px;
          text-align: center;
        }
        .foot {
          padding-bottom: 120px;
        }
        :host([edit-mode]) .ways {
          display: none;
        }
        @media print {
          .ways,
          .header {
            display: none;
          }
          main {
            min-height: 0;
          }
        }
      `,
    ];
  }
  renderContent() {
    const { at, of } = this._around;
    const names = {
      up: this.t.slideUp,
      left: this.t.slideLeft,
      right: this.t.slideRight,
      down: this.t.slideDown,
    };
    const count = this.t.slideCount.replace("{at}", at).replace("{of}", of);
    return html`
      <article id="contentcontainer" class="ddd-reading">
        <section id="slot"><slot></slot></section>
      </article>
      <nav class="ways" aria-label="${this.t.pageNavigation}" part="page-list">
        ${Object.keys(names).map((way) => {
          const page = this._around[way];
          return html`<a
            data-way="${way}"
            style="grid-area:${way}"
            ?hidden="${!page}"
            href="${sanitizeURLValue(page ? pageHref(page) : "", "")}"
            aria-label="${page ? `${names[way]}: ${page.title}` : nothing}"
            title="${page ? page.title : nothing}"
            ><simple-icon-lite icon="${ICONS[way]}"></simple-icon-lite
          ></a>`;
        })}
        <span class="count" role="img" aria-label="${count}">${at}/${of}</span>
      </nav>
    `;
  }
  // moving on is what the arrows are for; the date and edit tools stay below
  renderPageFoot() {
    return html``;
  }
  renderFooter() {
    return html`<div class="foot">
      <div class="page-meta">
        <div part="page-operations">${this.HAXCMSRenderOperationButtons()}</div>
      </div>
      ${super.renderFooter()}
    </div>`;
  }
}
globalThis.customElements.define(StageTheme.tag, StageTheme);
export { StageTheme };
