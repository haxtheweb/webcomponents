/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import {
  pageImage,
  showWholeImage,
} from "@haxtheweb/haxcms-elements/lib/core/utils/pageImage.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  publishedPages,
  pagesUnder,
  frontPage,
  pageHref,
} from "@haxtheweb/papermod-theme/lib/site-pages.js";

/**
 * The tiles a board shows, in groups. On the front page: every top level
 * page that has pages under it is a group of them. On a page with pages
 * under it: those pages, as one group.
 */
export function boardGroups(pages, activeId) {
  const active = pages.find((item) => item.id === activeId);
  if (!active) {
    return [];
  }
  const group = (page) => ({ page, tiles: pagesUnder(pages, page.id) });
  const groups =
    active === frontPage(pages)
      ? pagesUnder(pages, null).map(group)
      : [group(active)];
  return groups.filter(({ tiles }) => tiles.length);
}

/** the groups with only the tiles whose title or description has the words */
export function filterBoard(groups, words) {
  const terms = words.toLowerCase().split(/\s+/).filter(Boolean);
  return groups
    .map(({ page, tiles }) => ({
      page,
      tiles: tiles.filter((tile) => {
        const text =
          `${tile.title} ${tile.description} ${page.title}`.toLowerCase();
        return terms.every((term) => text.includes(term));
      }),
    }))
    .filter(({ tiles }) => tiles.length);
}

/**
 * `start-page-board`
 * Pages as a board of link tiles in named groups, with a field that narrows
 * them as you type. A page that stands for a link (Page details, Link)
 * opens that link. Theme chrome, not a HAX block.
 *
 * @element start-page-board
 */
class StartPageBoard extends LitElement {
  static get tag() {
    return "start-page-board";
  }
  static get properties() {
    return {
      filterLabel: { type: String, attribute: "filter-label" },
      // announced and shown when nothing matches
      noMatches: { type: String, attribute: "no-matches" },
      empty: { type: Boolean, reflect: true },
      headings: { type: Boolean },
      _groups: { state: true },
      _words: { state: true },
    };
  }
  constructor() {
    super();
    this.filterLabel = "";
    this.noMatches = "";
    this.empty = true;
    this.headings = true;
    this._groups = [];
    this._words = "";
  }
  connectedCallback() {
    super.connectedCallback();
    this.__dispose = autorun(() => {
      const pages = publishedPages();
      const activeId = toJS(store.activeId);
      this._groups = boardGroups(pages, activeId);
      this.headings = frontPage(pages)?.id === activeId;
      this._words = "";
      this.empty = this._groups.length === 0;
    });
  }
  disconnectedCallback() {
    this.__dispose?.();
    super.disconnectedCallback();
  }
  updated(changedProperties) {
    if (changedProperties.has("empty")) {
      this.dispatchEvent(
        new CustomEvent("empty-changed", { detail: { value: this.empty } }),
      );
    }
  }
  static get styles() {
    return css`
      :host {
        display: block;
        color: var(--homage-text);
        font-family: var(--homage-font-body);
      }
      :host([empty]) {
        display: none;
      }
      simple-fields-field {
        display: block;
        box-sizing: border-box;
        max-width: 420px;
        margin: 0 0 var(--ddd-spacing-6);
        padding: 0 var(--ddd-spacing-4);
        border: 2px solid var(--homage-muted);
        border-radius: var(--homage-radius);
        background-color: var(--homage-surface);
        --simple-fields-font-size: var(--ddd-font-size-3xs);
        --simple-fields-line-height: 1.5;
        --simple-fields-color: var(--homage-text);
        --simple-fields-field-color: var(--homage-text);
        --simple-fields-background-color: transparent;
        --simple-fields-field-background-color: transparent;
        --simple-fields-border-color: transparent;
        --simple-fields-border-bottom-size: 0;
        --simple-fields-border-bottom-focus-size: 0;
        --simple-fields-margin: 0;
        --simple-fields-row-focus-outline-width: 0;
      }
      simple-fields-field:focus-within {
        outline: var(--ddd-focus-ring);
        outline-offset: var(--ddd-focus-offset, 2px);
      }
      .groups {
        display: grid;
        gap: var(--ddd-spacing-8);
      }
      h2 {
        margin: 0 0 var(--ddd-spacing-3);
        font-family: var(--homage-font-heading);
        font-size: var(--ddd-font-size-s);
      }
      ul {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
        grid-auto-rows: 1fr;
        gap: var(--ddd-spacing-3);
        margin: 0;
        padding: 0;
        list-style: none;
      }
      a {
        box-sizing: border-box;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        gap: var(--ddd-spacing-1) var(--ddd-spacing-4);
        height: 100%;
        min-height: 80px;
        padding: var(--ddd-spacing-3) var(--ddd-spacing-4);
        border: 1px solid var(--homage-rule);
        border-radius: var(--homage-radius);
        background-color: var(--homage-surface);
        color: inherit;
        text-decoration: none;
      }
      a:hover {
        border-color: var(--homage-accent);
      }
      a:focus-visible {
        outline: var(--ddd-focus-ring);
        outline-offset: var(--ddd-focus-offset, 2px);
      }
      a:active {
        transform: translateY(1px);
      }
      a:hover .name {
        text-decoration: underline;
      }
      img,
      simple-icon-lite,
      .letter {
        width: 40px;
        height: 40px;
        border-radius: var(--ddd-radius-sm);
      }
      img {
        object-fit: cover;
      }
      simple-icon-lite {
        --simple-icon-width: 32px;
        --simple-icon-height: 32px;
        color: var(--homage-accent);
      }
      .letter {
        display: grid;
        place-items: center;
        background-color: var(--homage-accent);
        color: var(--homage-surface);
        font-size: var(--ddd-font-size-s);
        font-weight: var(--ddd-font-weight-bold);
      }
      .name {
        display: block;
        font-weight: var(--ddd-font-weight-bold);
        font-size: var(--ddd-font-size-3xs);
        line-height: var(--ddd-lh-120);
        overflow-wrap: anywhere;
      }
      .about {
        display: block;
        margin-top: var(--ddd-spacing-1);
        color: var(--homage-muted);
        font-size: var(--ddd-font-size-4xs);
        line-height: var(--ddd-lh-140);
      }
      [role="status"]:empty {
        display: none;
      }
    `;
  }
  _mark(item) {
    const { image, icon } = item.metadata || {};
    if (image) {
      return html`<img
        src="${pageImage(item).src}"
        alt=""
        @error="${(e) => showWholeImage(e, image)}"
      />`;
    }
    return icon
      ? html`<simple-icon-lite icon="${icon}"></simple-icon-lite>`
      : html`<span class="letter" aria-hidden="true"
          >${[...item.title][0]}</span
        >`;
  }
  render() {
    const groups = filterBoard(this._groups, this._words);
    return html`
      <simple-fields-field
        type="search"
        name="filter"
        label="${this.filterLabel}"
        .value="${this._words}"
        @value-changed="${(e) => {
          this._words = String(e.detail.value ?? "");
        }}"
      ></simple-fields-field>
      <p role="status">${groups.length ? "" : this.noMatches}</p>
      <div class="groups">
        ${groups.map(
          ({ page, tiles }) =>
            html`<section aria-label="${page.title}">
              ${this.headings ? html`<h2>${page.title}</h2>` : ""}
              <ul>
                ${tiles.map(
                  (tile) =>
                    html`<li>
                      <a
                        href="${sanitizeURLValue(pageHref(tile), "")}"
                        target="${tile.metadata?.linkTarget || nothing}"
                        rel="${tile.metadata?.linkUrl ? "noopener" : nothing}"
                      >
                        ${this._mark(tile)}
                        <span>
                          <span class="name">${tile.title}</span>
                          ${
                            tile.description
                              ? html`<span class="about"
                                  >${tile.description}</span
                                >`
                              : ""
                          }
                        </span>
                      </a>
                    </li>`,
                )}
              </ul>
            </section>`,
        )}
      </div>
    `;
  }
}
globalThis.customElements.define(StartPageBoard.tag, StartPageBoard);
export { StartPageBoard };
