/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { pageImage } from "@haxtheweb/haxcms-elements/lib/core/utils/pageImage.js";
import { watchPhotoRows } from "@haxtheweb/image-gallery/lib/photo-rows.js";
import { autorun, toJS, untracked } from "mobx";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/papermod-theme/lib/photo-wall-list.js";

// a wide photo runs edge to edge; anything squarer stands beside the title
const shapeOf = (ratio) => (ratio >= 1.6 ? "wide" : "side");

/**
 * `photo-wall-theme`
 * Site theme for photos: pages are photos on an edge to edge wall, and each
 * one opens on its photo with its title in a corner cut out of it.
 *
 * The layout pays homage to the Gallery Hugo theme by Nico Kaiser (MIT).
 * None of its code, styles or assets are used; see NOTICE.
 *
 * A HAXCMSLitElementTheme built on HomageColumnTheme: HAXcms theme parts in
 * that layout, with colors, fonts and widths from DDD tokens.
 *
 * @title Photo Wall
 * @haxcms-theme-category Website, Portfolio, Blog
 * @haxcms-theme-description A cookbook, travel journal or photo album: every page is a photo on an edge to edge wall and opens on that photo.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by Hugo
 * @haxcms-theme-inspired-by-theme Gallery
 * @haxcms-theme-priority 0
 * @demo ../demo/photo-wall-theme/index.html
 * @element photo-wall-theme
 */
class PhotoWallTheme extends HomageColumnTheme {
  static get tag() {
    return "photo-wall-theme";
  }

  static get properties() {
    return {
      ...super.properties,
      photo: { type: String },
      pageTitle: { type: String },
      _pageId: { state: true },
      // how the page's photo is set: wide, side, or none
      shape: { type: String, reflect: true },
      isHome: { type: Boolean, reflect: true, attribute: "is-home" },
    };
  }

  constructor() {
    super();
    this.t = {
      ...this.t,
      viewFullPhoto: "View full photo",
      moreFrom: "More from {title}",
    };
    this.photo = "";
    this._pageId = "";
    this.pageTitle = "";
    this.shape = "none";
    this.isHome = false;
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        /* an album in the page runs edge to edge like the wall */
        photo-wall-theme > image-gallery {
          --image-gallery-rows-border-radius: 0;
          width: var(--photo-wall-width, 100%);
          max-width: none;
          margin-inline: calc(50% - var(--photo-wall-width, 100%) / 2);
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this.__homageDisposers.push(autorun(() => this._readPhoto()));
    if (this.hasUpdated) {
      this._watchWall();
    }
  }

  firstUpdated(changedProperties) {
    super.firstUpdated(changedProperties);
    this._watchWall();
  }

  _watchWall() {
    this.__homageDisposers.push(
      watchPhotoRows(this.shadowRoot.querySelector("main"), (width) =>
        this.style.setProperty("--photo-wall-width", `${width}px`),
      ),
    );
  }

  _readStoreSnapshot() {
    super._readStoreSnapshot();
    untracked(() => this._readPhoto());
  }

  _readPhoto() {
    const item = toJS(store.activeItem);
    const items = toJS(store.manifest)?.items || [];
    const [first] = items
      .filter((page) => !page.parent)
      .sort((a, b) => a.order - b.order);
    this.isHome = !!first && item?.id === first.id;
    this._pageId = item?.id || "";
    this.pageTitle = item?.title || "";
    const photo = item?.metadata?.image || "";
    if (photo !== this.photo) {
      this.photo = photo;
      // a known size sets it at once; otherwise _photoLoaded does
      this.shape = photo ? shapeOf(pageImage(item).ratio) : "none";
    }
  }

  _photoLoaded(e) {
    const { naturalWidth, naturalHeight } = e.target;
    this.shape = shapeOf(naturalWidth / naturalHeight);
  }

  _openPhoto(e) {
    const invokedBy = e.currentTarget;
    const img = globalThis.document.createElement("img");
    img.src = this.photo;
    img.alt = this.pageTitle;
    img.style.cssText =
      "display:block;width:100%;height:100%;object-fit:contain";
    import("@haxtheweb/simple-modal/simple-modal.js").then(() => {
      this.dispatchEvent(
        new CustomEvent("simple-modal-show", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            title: this.pageTitle,
            elements: { content: img },
            invokedBy,
            clone: false,
            styles: {
              "--simple-modal-width": "92vw",
              "--simple-modal-height": "88vh",
              "--simple-modal-max-width": "92vw",
              "--simple-modal-content-padding": "0px",
            },
          },
        }),
      );
    });
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 1040px;
          --homage-gutter: var(--ddd-spacing-8);
        }
        /* recipe columns line up with the text above them */
        #slot {
          --grid-plate-item-padding: 0 var(--ddd-spacing-10) 0 0;
        }
        .bar {
          max-width: none;
        }
        site-title {
          --site-title-heading-font-size: var(--ddd-font-size-ms);
          --site-title-heading-font-weight: var(--ddd-font-weight-black);
        }
        main {
          padding: 0;
        }
        .head,
        .body {
          box-sizing: border-box;
          max-width: calc(
            var(--homage-column-width) + var(--homage-gutter) * 2
          );
          margin: 0 auto;
          padding: 0 var(--homage-gutter);
        }
        site-active-title h1 {
          margin: 0;
          font-size: var(--ddd-font-size-xl);
          font-weight: var(--ddd-font-weight-black);
          text-wrap: balance;
        }
        /* sections and plain pages: the words sit at the wall's own edge */
        :host([shape="none"][has-page-list]) .head,
        :host([shape="none"][has-page-list]) .body {
          max-width: none;
          margin: 0;
        }
        :host([shape="none"]) .head {
          padding-top: var(--ddd-spacing-10);
        }
        :host([shape="none"][has-page-list]) #contentcontainer {
          margin: var(--ddd-spacing-2) 0 0;
        }
        /* the site name in the bar is already the front page's title */
        :host([is-home]) .head {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          overflow: hidden;
          clip-path: inset(50%);
        }
        :host([is-home]) #contentcontainer {
          margin-top: var(--ddd-spacing-3) !important;
        }

        /* a page's photo and title */
        .hero {
          position: relative;
          background-color: var(--homage-rule);
        }
        .hero img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        /* logged in, the photo's in-place wrapper is the whole frame (to
           anyone else it is not there) */
        .photo-field[available] {
          display: block;
          width: 100%;
          height: 100%;
          max-width: none;
          border-radius: 0;
        }
        .corner {
          box-sizing: border-box;
          background-color: var(--homage-bg);
          color: var(--homage-text);
        }
        :host([shape="wide"]) .hero {
          height: clamp(280px, 70vh, 820px);
        }
        :host([shape="wide"]) .corner {
          position: absolute;
          left: 0;
          bottom: 0;
          max-width: min(80%, 960px);
          padding: var(--ddd-spacing-5) var(--ddd-spacing-10) 0
            var(--homage-gutter);
          border-top-right-radius: var(--ddd-radius-xl);
        }
        :host([shape="side"]) .hero {
          display: grid;
          grid-template-columns: minmax(0, 13fr) minmax(0, 7fr);
          height: clamp(420px, 74vh, 860px);
          background-color: var(--homage-bg);
        }
        :host([shape="side"]) .frame {
          min-height: 0;
          overflow: hidden;
          background-color: var(--homage-rule);
        }
        :host([shape="side"]) .corner {
          align-self: end;
          padding: var(--ddd-spacing-6) var(--homage-gutter) 0
            var(--ddd-spacing-8);
        }
        :host([shape="side"]) site-active-title h1,
        :host([shape="wide"]) site-active-title h1 {
          font-size: var(--ddd-font-size-xxl);
          line-height: 1.05;
        }
        :host([shape="wide"]) .frame {
          height: 100%;
        }
        .full {
          position: absolute;
          top: var(--ddd-spacing-3);
          left: var(--ddd-spacing-3);
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-control-height-sm, 40px);
          padding: 0 var(--ddd-spacing-3);
          border: 2px solid var(--homage-text);
          border-radius: var(--ddd-radius-sm);
          background-color: var(--homage-bg);
          color: var(--homage-text);
          font-family: var(--homage-font-heading);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          cursor: pointer;
          --simple-icon-width: var(--ddd-icon-4xs, 20px);
          --simple-icon-height: var(--ddd-icon-4xs, 20px);
        }
        .full:hover {
          background-color: var(--homage-text);
          color: var(--homage-bg);
        }
        .full:active {
          transform: translateY(1px);
        }
        /* the wall is the front page's way in */
        :host([is-home]) .pager {
          display: none;
        }
        .page-date {
          display: none;
        }
        site-active-tags {
          display: block;
          margin-top: var(--ddd-spacing-4);
        }
        :host([shape="none"]) site-active-tags {
          display: none;
        }
        #contentcontainer {
          --ddd-theme-measure: var(--ddd-content-width-md);
          margin-top: var(--ddd-spacing-8);
        }
        photo-wall-list {
          margin-top: var(--ddd-spacing-4);
        }
        :host([shape="wide"]) photo-wall-list,
        :host([shape="side"]) photo-wall-list {
          margin-top: var(--ddd-spacing-12);
        }
        .page-meta {
          margin-top: var(--ddd-spacing-6);
        }
        :host([has-page-list]) .foot .page-meta {
          border-top: 0;
        }
        .foot {
          padding: 0 var(--homage-gutter);
        }
        .site-footer {
          margin: var(--ddd-spacing-4) var(--homage-gutter) 0;
        }
        :host([edit-mode]) photo-wall-list,
        :host([edit-mode]) .full {
          opacity: 0.4;
          pointer-events: none;
        }
        @media (max-width: 800px) {
          :host {
            --homage-gutter: var(--ddd-spacing-4);
          }
          :host([shape]) site-active-title h1 {
            font-size: var(--ddd-font-size-l);
          }
          :host([shape="side"]) .hero {
            display: block;
            height: auto;
          }
          :host([shape="side"]) .frame {
            aspect-ratio: 1;
          }
          :host([shape="wide"]) .hero {
            height: auto;
            background-color: var(--homage-bg);
          }
          :host([shape="wide"]) .frame {
            aspect-ratio: 4 / 3;
          }
          /* the cut corner overlaps the photo's bottom edge */
          :host([shape]) .hero .corner {
            position: relative;
            max-width: calc(100% - var(--ddd-spacing-10));
            width: fit-content;
            margin-top: calc(-1 * var(--ddd-spacing-12));
            padding: var(--ddd-spacing-4) var(--ddd-spacing-6) 0
              var(--homage-gutter);
            border-top-right-radius: var(--ddd-radius-xl);
          }
          #contentcontainer {
            margin-top: var(--ddd-spacing-5);
          }
        }
      `,
    ];
  }
  render() {
    const address = `page:image:${this._pageId}`;
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <div id="haxcms-theme-top"></div>
      <header class="header" part="header">
        <div class="inner bar">
          <site-title
            ?disabled="${this.editMode}"
            part="site-title"
          ></site-title>
          <nav class="topnav" aria-label="${this.t.siteNavigation}">
            <site-top-menu indicator="none" part="site-menu"></site-top-menu>
          </nav>
          ${this.renderTools()}
        </div>
      </header>
      <main class="haxcms-reading-page">
        ${
          this.photo
            ? html`<div class="hero">
                <div class="frame">
                  <haxcms-in-place
                    class="photo-field"
                    inset
                    address="${address}"
                    .value="${this.photo}"
                    ><img
                      src="${this.inPlaceDraft(address, this.photo)}"
                      alt="${this.pageTitle}"
                      @load="${this._photoLoaded}"
                  /></haxcms-in-place>
                </div>
                <button type="button" class="full" @click="${this._openPhoto}">
                  <simple-icon-lite icon="icons:fullscreen"></simple-icon-lite
                  >${this.t.viewFullPhoto}
                </button>
                <div class="corner">${this.renderPageHead()}</div>
              </div>`
            : html`<div class="head">${this.renderPageHead()}</div>`
        }
        <div class="body">
          <article id="contentcontainer" class="ddd-reading">
            <section id="slot"><slot></slot></section>
          </article>
        </div>
        <photo-wall-list
          label="${this.t.pagesInThisSection}"
          more="${this.t.moreFrom}"
          part="page-list"
          @empty-changed="${this.__pageListEmptyChanged}"
        ></photo-wall-list>
        <div class="foot">${this.renderPageFoot()}</div>
      </main>
      ${this.renderFooter()}
    `;
  }
}
globalThis.customElements.define(PhotoWallTheme.tag, PhotoWallTheme);
export { PhotoWallTheme };
