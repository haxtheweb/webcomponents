/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, svg, css } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  publishedPages,
  pageHref,
} from "@haxtheweb/papermod-theme/lib/site-pages.js";

/** a site past this many pages isn't read whole to find its links */
export const GARDEN_MAX_PAGES = 400;
const AT_ONCE = 6;

/** ids of the pages of `pages` that `content` (a page's HTML) links to */
export function linksIn(content, pages, base) {
  const doc = new DOMParser().parseFromString(content, "text/html");
  const root = new URL(base);
  const bySlug = new Map(pages.map((item) => [item.slug, item.id]));
  const found = new Set();
  doc.querySelectorAll("a[href]").forEach((a) => {
    let url;
    try {
      url = new URL(a.getAttribute("href"), root);
    } catch {
      return;
    }
    if (url.origin === root.origin && url.pathname.startsWith(root.pathname)) {
      const slug = decodeURI(url.pathname.slice(root.pathname.length));
      const id = bySlug.get(slug.replace(/\/$/, ""));
      if (id) {
        found.add(id);
      }
    }
  });
  return [...found];
}

/** the pages around one page: what it links to and what links to it */
export function neighborsOf(links, id) {
  const to = (links.get(id) || []).filter((other) => other !== id);
  const from = [...links]
    .filter(([other, ids]) => other !== id && ids.includes(id))
    .map(([other]) => other);
  return { to, from };
}

/**
 * `garden-links`
 * The pages that link to this one, the pages it links to, and a small map
 * of both. Worked out in the browser from the site's own pages, so it works
 * on a static site and needs nothing from the backend. The map repeats the
 * lists as a picture and is hidden from assistive technology. Theme chrome,
 * not a HAX block.
 *
 * @element garden-links
 */
class GardenLinks extends LitElement {
  static get tag() {
    return "garden-links";
  }
  static get properties() {
    return {
      fromLabel: { type: String, attribute: "from-label" },
      toLabel: { type: String, attribute: "to-label" },
      noneLabel: { type: String, attribute: "none-label" },
      _pages: { state: true },
      _activeId: { state: true },
      _links: { state: true },
    };
  }
  constructor() {
    super();
    this.fromLabel = "";
    this.toLabel = "";
    this.noneLabel = "";
    this._pages = [];
    this._activeId = "";
    this._links = null;
    this.__read = "";
  }
  connectedCallback() {
    super.connectedCallback();
    this.__dispose = autorun(() => {
      this._pages = publishedPages();
      this._activeId = toJS(store.activeId);
      this._readSite();
    });
  }
  disconnectedCallback() {
    this.__dispose?.();
    super.disconnectedCallback();
  }
  // read every page once; again only when the outline or a page changed
  async _readSite() {
    const pages = this._pages.filter((item) => item.location);
    const version = pages
      .map((item) => `${item.id}:${item.slug}:${item.metadata?.updated}`)
      .join();
    if (version === this.__read) {
      return;
    }
    this.__read = version;
    if (!pages.length || pages.length > GARDEN_MAX_PAGES) {
      this._links = new Map();
      return;
    }
    const base = globalThis.document.baseURI;
    const links = new Map();
    const queue = [...pages];
    const read = async () => {
      while (queue.length && this.__read === version) {
        const item = queue.shift();
        const content = await store.loadItemContent(item.id);
        links.set(item.id, linksIn(content, pages, base));
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, read));
    if (this.__read === version) {
      this._links = links;
    }
  }
  static get styles() {
    return css`
      :host {
        display: block;
        color: var(--homage-text);
        font-family: var(--homage-font-body);
        font-size: var(--ddd-font-size-4xs);
      }
      h2 {
        margin: var(--ddd-spacing-5) 0 var(--ddd-spacing-2);
        font-family: var(--homage-font-heading);
        font-size: var(--ddd-font-size-3xs);
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      a {
        display: block;
        padding: var(--ddd-spacing-1) 0;
        min-height: 24px;
        color: var(--homage-accent);
        text-decoration: none;
      }
      a:hover,
      a:focus-visible {
        text-decoration: underline;
      }
      a:focus-visible {
        outline: var(--ddd-focus-ring);
      }
      p {
        margin: 0;
        color: var(--homage-muted);
      }
      svg {
        display: block;
        width: 100%;
        max-width: 320px;
        border: 1px solid var(--homage-rule);
        border-radius: var(--homage-radius);
        background-color: var(--homage-surface);
      }
      line {
        stroke: var(--homage-muted);
        stroke-width: 1.5;
      }
      circle {
        fill: var(--homage-muted);
      }
      .here {
        fill: var(--homage-accent);
      }
      text {
        fill: var(--homage-text);
        font-size: 11px;
        text-anchor: middle;
      }
    `;
  }
  _list(label, items) {
    return html`<h2>${label}</h2>
      ${
        items.length
          ? html`<ul>
              ${items.map(
                (item) =>
                  html`<li>
                    <a href="${sanitizeURLValue(pageHref(item), "")}"
                      >${item.title}</a
                    >
                  </li>`,
              )}
            </ul>`
          : html`<p>${this.noneLabel}</p>`
      }`;
  }
  // this page in the middle, the pages it touches in a ring around it
  _map(here, around) {
    const short = (title) =>
      title.length > 16 ? `${title.slice(0, 15)}…` : title;
    const spots = around.slice(0, 10).map((item, i, all) => {
      const angle = (i / all.length) * 2 * Math.PI - Math.PI / 2;
      return {
        item,
        x: 160 + 108 * Math.cos(angle),
        y: 118 + 82 * Math.sin(angle),
      };
    });
    return html`<svg viewBox="0 0 320 250" aria-hidden="true">
      ${spots.map(
        ({ x, y }) => svg`<line x1="160" y1="118" x2="${x}" y2="${y}" />`,
      )}
      ${spots.map(
        ({ item, x, y }) => svg`<circle cx="${x}" cy="${y}" r="6" />
          <text x="${x}" y="${y + 20}">${short(item.title)}</text>`,
      )}
      <circle class="here" cx="160" cy="118" r="9" />
      <text x="160" y="142">${short(here.title)}</text>
    </svg>`;
  }
  render() {
    const byId = new Map(this._pages.map((item) => [item.id, item]));
    const here = byId.get(this._activeId);
    if (!here || !this._links) {
      return html``;
    }
    const { to, from } = neighborsOf(this._links, here.id);
    const pages = (ids) => ids.map((id) => byId.get(id)).filter(Boolean);
    const around = pages([...new Set([...from, ...to])]);
    return html`
      ${around.length ? this._map(here, around) : ""}
      ${this._list(this.fromLabel, pages(from))}
      ${this._list(this.toLabel, pages(to))}
    `;
  }
}
globalThis.customElements.define(GardenLinks.tag, GardenLinks);
export { GardenLinks };
