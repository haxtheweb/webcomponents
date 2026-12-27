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
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  layoutPhotoRows,
  watchPhotoRows,
} from "@haxtheweb/image-gallery/lib/photo-rows.js";
import { autorun, toJS } from "mobx";

const imageOf = (item) => item.metadata?.image || "";

/**
 * The pages a wall shows for the active page, in the order they appear.
 * On the front page: every page of the site with a photo, one from each
 * section in turn. On a page with pages under it: those pages. On any other
 * page inside a section: the rest of its section.
 * @param {Array} all items of the site's outline
 * @param {String} activeId
 * @returns {{items: Array, section: String}} section is the title of the
 * section the items are the rest of
 */
export function photoWallPages(all, activeId) {
  const pages = all.filter((item) => item.metadata?.published !== false);
  const active = pages.find((item) => item.id === activeId);
  if (!active) {
    return { items: [], section: "" };
  }
  const under = (id) =>
    pages
      .filter((item) => (item.parent || null) === id)
      .sort((a, b) => a.order - b.order);
  const children = under(active.id);
  if (children.length) {
    return { items: children, section: "" };
  }
  const top = under(null);
  if (top[0] === active) {
    const everyPage = (id) =>
      under(id).flatMap((item) => [item, ...everyPage(item.id)]);
    const sections = top.map((item) => everyPage(item.id).filter(imageOf));
    const most = Math.max(...sections.map((section) => section.length));
    const items = [];
    for (let i = 0; i < most; i++) {
      sections.forEach((section) => section[i] && items.push(section[i]));
    }
    return { items, section: "" };
  }
  if (!active.parent) {
    return { items: [], section: "" };
  }
  return {
    items: under(active.parent).filter((item) => item !== active),
    section: pages.find((item) => item.id === active.parent)?.title || "",
  };
}

/**
 * `photo-wall-list`
 * Pages as a wall of their photos, in rows that fill the width and keep each
 * photo's shape. Which pages: see photoWallPages. Renders nothing when there
 * are none. Theme chrome, not a HAX block.
 *
 * Colors come from the --homage-* properties of the theme around it.
 *
 * @element photo-wall-list
 */
class PhotoWallList extends LitElement {
  static get tag() {
    return "photo-wall-list";
  }

  static get properties() {
    return {
      items: { type: Array },
      // heading over the rest of a section, with {title} for its name
      more: { type: String },
      label: { type: String },
      empty: { type: Boolean, reflect: true },
      _section: { state: true },
      _sizes: { state: true },
    };
  }

  constructor() {
    super();
    this.items = [];
    this.more = "";
    this.label = "";
    this.empty = true;
    this._section = "";
    this._sizes = [];
    this._ratios = {};
    this._width = 0;
    this.__disposer = [];
  }

  connectedCallback() {
    super.connectedCallback();
    this.__disposer.push(
      autorun(() => {
        const manifest = toJS(store.manifest);
        const { items, section } = photoWallPages(
          Array.isArray(manifest?.items) ? manifest.items : [],
          toJS(store.activeId),
        );
        this.items = items;
        this._section = section;
        this.empty = items.length === 0;
      }),
      watchPhotoRows(this, (width) => {
        this._width = width;
        this._layout();
      }),
    );
  }

  disconnectedCallback() {
    this.__disposer.forEach((dispose) => dispose());
    this.__disposer = [];
    super.disconnectedCallback();
  }

  willUpdate(changedProperties) {
    if (changedProperties.has("items")) {
      this._layout();
    }
  }

  // the theme around this gives the page less reserved height when a wall
  // follows it
  updated(changedProperties) {
    if (changedProperties.has("empty")) {
      this.dispatchEvent(
        new CustomEvent("empty-changed", { detail: { value: this.empty } }),
      );
    }
  }

  // a site whose backend doesn't record photo sizes: a photo's shape is
  // known once it has loaded
  _photoLoaded(e, src) {
    const { naturalWidth, naturalHeight } = e.target;
    if (naturalWidth && naturalHeight) {
      this._ratios[src] = naturalWidth / naturalHeight;
      this._layout();
    }
  }

  _layout() {
    this._sizes = layoutPhotoRows(
      this.items.map(
        (item) => pageImage(item)?.ratio || this._ratios[imageOf(item)],
      ),
      this._width,
      // words alone don't need a photo's height
      this.items.some(imageOf) ? {} : { rowHeight: 160 },
    );
  }

  static get styles() {
    return [
      css`
        :host {
          display: block;
          margin: 0;
          padding: 0;
        }
        :host([empty]) {
          display: none;
        }
        h2 {
          margin: 0;
          padding: 0 var(--homage-gutter) var(--ddd-spacing-4);
          color: var(--homage-text);
          font-family: var(--homage-font-heading);
          font-size: var(--ddd-font-size-m);
          line-height: var(--ddd-lh-120);
        }
        ul {
          display: flex;
          flex-flow: row wrap;
          gap: var(--ddd-spacing-1);
          width: 100%;
          max-width: none;
          margin: 0;
          padding: 0;
          list-style: none;
        }
        /* until the width is known, rows that are near enough */
        li {
          flex: 1 1 240px;
          height: 240px;
          min-width: 0;
          margin: 0;
          padding: 0;
        }
        li[style] {
          flex: 0 0 auto;
        }
        a {
          position: relative;
          display: block;
          height: 100%;
          overflow: hidden;
          color: var(--homage-text);
          background-color: var(--homage-rule);
          text-decoration: none;
        }
        img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform var(--ddd-duration-slow, 0.6s)
            var(--ddd-timing-ease, ease);
        }
        /* the title sits in a corner cut out of the photo */
        .name {
          position: absolute;
          left: 0;
          bottom: 0;
          box-sizing: border-box;
          max-width: calc(100% - var(--ddd-spacing-6));
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4)
            var(--ddd-spacing-1) var(--ddd-spacing-3);
          border-top-right-radius: var(--ddd-radius-md);
          background-color: var(--homage-bg);
          color: var(--homage-text);
          font-family: var(--homage-font-heading);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          line-height: var(--ddd-lh-120);
        }
        a:hover img,
        a:focus-visible img {
          transform: scale(1.04);
        }
        a:hover .name,
        a:focus-visible .name {
          text-decoration: underline;
          text-decoration-thickness: 2px;
          text-underline-offset: var(--ddd-spacing-1);
        }
        a:focus-visible {
          outline: none;
        }
        /* the ring is drawn inside, over the photo, in two colors so it
           shows on any photo */
        a:focus-visible::after {
          content: "";
          position: absolute;
          inset: 0;
          border: var(--ddd-spacing-1) solid var(--homage-text);
          box-shadow: inset 0 0 0 3px var(--homage-bg);
        }
        /* a page with no photo keeps its place, with its description */
        .words {
          box-sizing: border-box;
          margin: 0;
          padding: var(--ddd-spacing-4);
          font-family: var(--homage-font-body);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
        }
        @media (max-width: 600px) {
          .name {
            max-width: 100%;
            padding: var(--ddd-spacing-1) var(--ddd-spacing-2) 0
              var(--ddd-spacing-2);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          img {
            transition: none;
          }
          a:hover img,
          a:focus-visible img {
            transform: none;
          }
        }
      `,
    ];
  }
  render() {
    return html`
      ${
        this._section
          ? html`<h2>${this.more.replace("{title}", this._section)}</h2>`
          : ``
      }
      <ul aria-label="${this.label}">
        ${this.items.map((item, index) => {
          const size = this._sizes[index];
          const photo = pageImage(item);
          return html`
            <li
              style="${
                size
                  ? `width:${size.width.toFixed(2)}px;height:${size.height.toFixed(2)}px`
                  : nothing
              }"
            >
              <a href="${sanitizeURLValue(item.slug, "")}">
                ${
                  photo
                    ? html`<img
                        src="${photo.src}"
                        alt=""
                        loading="${index < 12 ? "eager" : "lazy"}"
                        @error="${(e) => showWholeImage(e, photo.image)}"
                        @load="${(e) =>
                          photo.ratio || this._photoLoaded(e, photo.image)}"
                      />`
                    : html`<p class="words">${item.description}</p>`
                }
                <span class="name">${item.title}</span>
              </a>
            </li>
          `;
        })}
      </ul>
    `;
  }
}
globalThis.customElements.define(PhotoWallList.tag, PhotoWallList);
export { PhotoWallList };
