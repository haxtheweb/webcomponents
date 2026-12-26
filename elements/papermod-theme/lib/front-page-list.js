/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import {
  pageImage,
  showWholeImage,
} from "@haxtheweb/haxcms-elements/lib/core/utils/pageImage.js";
import { autorun, toJS } from "mobx";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  publishedPages,
  pagesUnder,
  pagesBelow,
  frontPage,
  pageHref,
  pageDate,
} from "@haxtheweb/papermod-theme/lib/site-pages.js";

// newest day first, then outline order: a site made from a Kit gets all its
// pages in the same second, and their outline order is the one that was meant
const dayOf = (item) =>
  Math.floor((Number(item.metadata?.created) || 0) / 86400);
const newest = (a, b) => dayOf(b) - dayOf(a) || a.order - b.order;

/**
 * What the front page of a news site shows: the newest story as the lead,
 * then each section with its newest stories. On a section page: that
 * section's stories. Anywhere else: nothing.
 * @returns {{lead: Object|null, sections: Array<{page: Object, stories: Array}>}}
 */
export function frontPageStories(pages, activeId, perSection = 5) {
  const nothing = { lead: null, sections: [] };
  const active = pages.find((item) => item.id === activeId);
  if (!active) {
    return nothing;
  }
  if (active !== frontPage(pages)) {
    const [lead, ...stories] = pagesUnder(pages, active.id).sort(newest);
    return lead
      ? { lead, sections: stories.length ? [{ page: null, stories }] : [] }
      : nothing;
  }
  const sections = pagesUnder(pages, null)
    .map((page) => ({ page, stories: pagesBelow(pages, page.id).sort(newest) }))
    .filter((section) => section.stories.length);
  const [lead = null] = sections.flatMap((s) => s.stories).sort(newest);
  return {
    lead,
    sections: sections
      .map(({ page, stories }) => ({
        page,
        stories: stories.filter((s) => s !== lead).slice(0, perSection),
      }))
      .filter((section) => section.stories.length),
  };
}

/**
 * `front-page-list`
 * A lead story, then stories grouped by section, set in newspaper columns.
 * Theme chrome, not a HAX block. Colors come from the theme's --homage-*.
 *
 * @element front-page-list
 */
class FrontPageList extends LitElement {
  static get tag() {
    return "front-page-list";
  }
  static get properties() {
    return {
      label: { type: String },
      empty: { type: Boolean, reflect: true },
      _lead: { state: true },
      _sections: { state: true },
    };
  }
  constructor() {
    super();
    this.label = "";
    this.empty = true;
    this._lead = null;
    this._sections = [];
  }
  connectedCallback() {
    super.connectedCallback();
    this.__dispose = autorun(() => {
      const { lead, sections } = frontPageStories(
        publishedPages(),
        toJS(store.activeId),
      );
      this._lead = lead;
      this._sections = sections;
      this.empty = !lead;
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
      h2,
      h3,
      p {
        margin: 0;
      }
      a {
        color: inherit;
        text-decoration: none;
      }
      a:hover,
      a:focus-visible {
        text-decoration: underline;
        text-decoration-thickness: 2px;
        text-underline-offset: 4px;
      }
      a:focus-visible {
        outline: var(--ddd-focus-ring);
        outline-offset: var(--ddd-focus-offset, 2px);
      }
      h2,
      h3 {
        font-family: var(--homage-font-heading);
        text-wrap: balance;
      }
      time {
        color: var(--homage-muted);
        font-family: var(--ddd-font-navigation);
        font-size: var(--ddd-font-size-4xs);
      }
      p {
        font-size: var(--ddd-font-size-4xs);
        line-height: var(--ddd-lh-150);
      }
      .lead {
        display: grid;
        gap: var(--ddd-spacing-4) var(--ddd-spacing-8);
        padding-bottom: var(--ddd-spacing-6);
      }
      .lead[data-photo] {
        grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
        align-items: start;
      }
      .lead h2 {
        font-size: var(--ddd-font-size-xl);
        line-height: 1.08;
      }
      .lead p {
        margin: var(--ddd-spacing-3) 0;
        font-size: var(--ddd-font-size-s);
      }
      img {
        display: block;
        width: 100%;
        aspect-ratio: 3 / 2;
        object-fit: cover;
        background-color: var(--homage-rule);
      }
      .sections {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
        gap: var(--ddd-spacing-8);
      }
      section {
        border-top: 4px double var(--homage-text);
        padding-top: var(--ddd-spacing-2);
      }
      section > h2 {
        padding-bottom: var(--ddd-spacing-2);
        font-size: var(--ddd-font-size-s);
      }
      section > h2 a {
        color: var(--homage-accent);
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        padding: var(--ddd-spacing-3) 0;
        border-top: 1px solid var(--homage-rule);
      }
      li h3 {
        font-size: var(--ddd-font-size-xxs);
        line-height: var(--ddd-lh-120);
      }
      li:first-child h3 {
        font-size: var(--ddd-font-size-s);
      }
      li p {
        margin: var(--ddd-spacing-1) 0;
      }
      li img {
        margin-bottom: var(--ddd-spacing-2);
      }
      /* one section on its own page: its stories in columns */
      .sections[data-single] ul {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
        gap: 0 var(--ddd-spacing-8);
      }
      @media (max-width: 700px) {
        .lead[data-photo] {
          grid-template-columns: minmax(0, 1fr);
        }
        .lead h2 {
          font-size: var(--ddd-font-size-l);
        }
      }
    `;
  }
  _date(item) {
    const date = pageDate(item);
    return date ? html`<time datetime="${date.iso}">${date.text}</time>` : "";
  }
  render() {
    const lead = this._lead;
    if (!lead) {
      return html``;
    }
    const photo = lead.metadata?.image;
    // no section heading: the page's own title names the list
    const single = this._sections.length === 1 && !this._sections[0].page;
    return html`
      <article class="lead" ?data-photo="${!!photo}">
        ${photo ? html`<img src="${pageImage(lead).src}" @error="${(e) => showWholeImage(e, photo)}" alt="" />` : ""}
        <div>
          <h2>
            <a href="${sanitizeURLValue(pageHref(lead), "")}">${lead.title}</a>
          </h2>
          <p>${lead.description}</p>
          ${this._date(lead)}
        </div>
      </article>
      <div class="sections" ?data-single="${single}">
        ${this._sections.map(
          ({ page, stories }) => html`
            <section aria-label="${page ? page.title : this.label}">
              ${
                page
                  ? html`<h2>
                      <a href="${sanitizeURLValue(pageHref(page), "")}"
                        >${page.title}</a
                      >
                    </h2>`
                  : ""
              }
              <ul>
                ${stories.map(
                  (item, index) =>
                    html`<li>
                      ${
                        item.metadata?.image && (single || index === 0)
                          ? html`<img
                              src="${pageImage(item).src}"
                              @error="${(e) => showWholeImage(e, item.metadata.image)}"
                              alt=""
                              loading="lazy"
                            />`
                          : ""
                      }
                      <h3>
                        <a href="${sanitizeURLValue(pageHref(item), "")}"
                          >${item.title}</a
                        >
                      </h3>
                      <p>${item.description}</p>
                      ${this._date(item)}
                    </li>`,
                )}
              </ul>
            </section>
          `,
        )}
      </div>
    `;
  }
}
globalThis.customElements.define(FrontPageList.tag, FrontPageList);
export { FrontPageList };
