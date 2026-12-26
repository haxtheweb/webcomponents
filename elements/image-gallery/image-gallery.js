/**
 * Copyright 2026 The Pennsylvania State University
 * Copyright 2026 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import { readPreference } from "@haxtheweb/utils/lib/user-preferences.js";
import {
  layoutPhotoRows,
  watchPhotoRows,
} from "@haxtheweb/image-gallery/lib/photo-rows.js";
import { eraDemoMediaUrl } from "@haxtheweb/d-d-d/lib/demo-media/era-demo-media.js";

/**
 * `image-gallery`
 * `An image gallery that accepts media-image and img tags in light DOM and presents them in grid, masonry, rows, or gallery layouts.`
 * @demo index.html
 * @element image-gallery
 */
export class ImageGallery extends I18NMixin(DDD) {
  static get tag() {
    return "image-gallery";
  }

  constructor() {
    super();
    this.edit = false;
    this.activeIndex = 0;
    this.mode = "masonry";
    this.images = [];
    this._haxState = false;
    this._newImageElement = null;
    // rows mode: width over height by image address, and the sizes they give
    this._ratios = {};
    this._rowSizes = [];
    this._rowsWall = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      gallery: "Gallery",
      previous: "Previous",
      next: "Next",
      editModeLabel: "Image gallery edit mode",
      openImage: "Open image",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/image-gallery.ar.json", import.meta.url).href +
        "/../",
    });
    this._observer = new MutationObserver(() => {
      clearTimeout(this._debounceMutations);
      this._debounceMutations = setTimeout(() => {
        this._updateImages();
      }, 100);
    });
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.hasUpdated) {
      this._watchRows();
    }
    this._observer.observe(this, {
      childList: true,
      attributes: true,
      subtree: true,
      attributeFilter: [
        "src",
        "alt",
        "source",
        "card",
        "box",
        "width",
        "height",
      ],
    });
    this.addEventListener("keydown", this._handleKeydown);
    this.addEventListener("drop", this._onDrop, true);
  }

  disconnectedCallback() {
    this._observer.disconnect();
    this._unwatchRows();
    this.removeEventListener("keydown", this._handleKeydown);
    this.removeEventListener("drop", this._onDrop, true);
    super.disconnectedCallback();
  }

  static get properties() {
    return {
      ...super.properties,
      edit: { type: Boolean, reflect: true },
      mode: { type: String, reflect: true },
      activeIndex: { type: Number, reflect: true, attribute: "active-index" },
      images: { type: Array },
      _haxState: { type: Boolean },
      _rowSizes: { state: true },
    };
  }

  setActiveIndex(index) {
    this._setActiveIndex(index);
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
        }

        /* Edit mode */
        .edit-wrapper {
          border: var(--ddd-border-md);
          border-style: dashed;
          padding: var(--ddd-spacing-4);
          background-color: var(--ddd-theme-default-limestoneLight);
          box-sizing: border-box;
          /* its images stay inside it: an image offset left or right floats,
             and a float would hang out over the block below the gallery
             (haxtheweb/issues#3542 D3) */
          display: flow-root;
        }
        .edit-wrapper ::slotted(*) {
          display: block;
          width: 100%;
          float: none;
          margin-inline: 0;
          padding-inline: 0;
          margin-bottom: var(--ddd-spacing-2);
        }

        /* Grid mode */
        .grid-layout {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: var(--ddd-spacing-2);
        }

        .grid-item {
          position: relative;
          cursor: pointer;
          overflow: hidden;
          border-radius: var(--ddd-radius-sm);
          background-color: var(--ddd-theme-default-limestoneLight);
          aspect-ratio: 1;
          border: none;
          padding: 0;
        }

        .grid-item img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform var(--ddd-duration-normal)
            var(--ddd-timing-ease);
        }

        .grid-item:hover img,
        .grid-item:focus img {
          transform: scale(1.05);
        }

        .grid-item:focus {
          outline: var(--ddd-border-lg);
          outline-color: var(--ddd-theme-primary);
          outline-offset: var(--ddd-spacing-1);
        }

        /* the image being edited in HAX: its block bar sits on this */
        [data-hax-child-active] {
          outline: var(--ddd-border-md);
          outline-color: var(--ddd-theme-primary);
          outline-offset: var(--ddd-spacing-1);
        }

        /* Masonry mode */
        .masonry-layout {
          column-count: 3;
          column-gap: var(--ddd-spacing-2);
        }

        @media (max-width: 900px) {
          .masonry-layout {
            column-count: 2;
          }
        }

        @media (max-width: 600px) {
          .masonry-layout {
            column-count: 1;
          }
        }

        .masonry-item {
          break-inside: avoid;
          margin-bottom: var(--ddd-spacing-2);
          border-radius: var(--ddd-radius-sm);
          overflow: hidden;
          background-color: var(--ddd-theme-default-limestoneLight);
          cursor: pointer;
          border: none;
          padding: 0;
          display: block;
          width: 100%;
        }

        .masonry-item img {
          width: 100%;
          display: block;
          transition: transform var(--ddd-duration-normal)
            var(--ddd-timing-ease);
        }

        .masonry-item:hover img,
        .masonry-item:focus img {
          transform: scale(1.05);
        }

        .masonry-item:focus {
          outline: var(--ddd-border-lg);
          outline-color: var(--ddd-theme-primary);
          outline-offset: var(--ddd-spacing-1);
        }

        /* Rows mode: photos keep their shape and every row fills the width.
           The sizes come from lib/photo-rows.js; until the width is known
           (and in a page drawn by the server) the rows are near enough */
        .rows-layout {
          display: flex;
          flex-flow: row wrap;
          gap: var(--image-gallery-rows-gap, var(--ddd-spacing-1));
        }

        .rows-item {
          flex: 1 1 240px;
          height: 240px;
          box-sizing: border-box;
          margin: 0;
          padding: 0;
          border: none;
          border-radius: var(
            --image-gallery-rows-border-radius,
            var(--ddd-radius-sm)
          );
          overflow: hidden;
          background-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-coalyGray)
          );
          cursor: pointer;
        }

        .rows-item[style] {
          flex: 0 0 auto;
        }

        .rows-item img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform var(--ddd-duration-normal)
            var(--ddd-timing-ease);
        }

        .rows-item:hover img,
        .rows-item:focus img {
          transform: scale(1.05);
        }

        .rows-item:focus {
          outline: var(--ddd-border-lg);
          outline-color: var(--ddd-theme-primary);
          outline-offset: var(--ddd-spacing-1);
        }

        /* Gallery mode */
        .gallery-layout {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-2);
          background: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          border-radius: var(--ddd-radius-sm);
          overflow: hidden;
          padding: var(--ddd-spacing-2);
        }

        .gallery-main {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          background: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-black)
          );
          min-height: 300px;
          border-radius: var(--ddd-radius-sm);
          overflow: hidden;
        }

        .gallery-main img {
          max-width: 100%;
          max-height: 60vh;
          object-fit: contain;
          display: block;
        }

        .gallery-caption {
          color: light-dark(
            var(--ddd-theme-default-black),
            var(--ddd-theme-default-white)
          );
          font-size: var(--ddd-font-size-s);
          font-family: var(--ddd-font-primary);
          text-align: center;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          min-height: var(--ddd-spacing-6);
        }

        .gallery-nav-wrap {
          display: flex;
          justify-content: space-between;
          align-items: center;
          position: absolute;
          top: 50%;
          left: 0;
          right: 0;
          transform: translateY(-50%);
          pointer-events: none;
          z-index: 1;
          padding: 0 var(--ddd-spacing-2);
        }

        /* previous / next sit on a solid chip so the arrow reads over any
           photo (a bare arrow in the theme colour did not); hover washes
           it, keyboard focus rings it and a push adds the pressed layer */
        .gallery-nav-wrap simple-icon-button-lite {
          pointer-events: all;
          color: light-dark(
            var(--ddd-theme-default-coalyGray, #262626),
            var(--ddd-theme-default-white, #ffffff)
          );
          --simple-icon-width: var(--ddd-icon-xs, 32px);
          --simple-icon-height: var(--ddd-icon-xs, 32px);
          --simple-icon-button-border-radius: var(--ddd-radius-circle, 50%);
          --simple-icon-button-background-color: light-dark(
            var(--ddd-theme-default-white, #ffffff),
            var(--ddd-theme-default-coalyGray, #262626)
          );
          --simple-icon-button-focus-opacity: 1;
          --simple-icon-button-focus-background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight, #f2f2f4),
            var(--ddd-theme-default-slateGray, #314d64)
          );
          height: var(--ddd-icon-md, 48px);
          width: var(--ddd-icon-md, 48px);
          border-radius: var(--ddd-radius-circle, 50%);
          box-shadow: var(--ddd-boxShadow-sm, 0 1px 3px rgba(0, 0, 0, 0.3));
        }
        .gallery-nav-wrap simple-icon-button-lite::part(button):focus-visible {
          outline: var(--ddd-focus-ring, 2px solid currentColor);
          outline-offset: var(--ddd-focus-offset, 2px);
        }
        .gallery-nav-wrap simple-icon-button-lite[disabled] {
          box-shadow: none;
        }

        .gallery-thumbnails {
          display: flex;
          gap: var(--ddd-spacing-1);
          overflow-x: auto;
          padding: var(--ddd-spacing-1) 0;
          scrollbar-width: thin;
        }

        .gallery-thumbnail {
          flex: 0 0 auto;
          width: var(--ddd-icon-xl);
          height: var(--ddd-icon-xl);
          border: var(--ddd-border-sm);
          border-color: transparent;
          border-radius: var(--ddd-radius-sm);
          overflow: hidden;
          cursor: pointer;
          background: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-coalyGray)
          );
          transition: border-color var(--ddd-duration-fast)
            var(--ddd-timing-ease);
          padding: 0;
        }

        .gallery-thumbnail img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          pointer-events: none;
        }

        .gallery-thumbnail:hover,
        .gallery-thumbnail:focus {
          border-color: var(--ddd-theme-primary);
        }

        .gallery-thumbnail.active {
          border-color: var(--ddd-theme-primary);
        }

        .gallery-thumbnail:focus {
          outline: var(--ddd-border-lg);
          outline-color: var(--ddd-theme-primary);
          outline-offset: var(--ddd-spacing-1);
        }

        /* A media-image's card or box setting is shown on its gallery item
           too, as it is in edit mode, where the media-image itself renders.
           The whole image shows (contain), so a transparent image sits on
           the card rather than being cropped against the tile. */
        .grid-item.card,
        .masonry-item.card,
        .rows-item.card,
        .gallery-main.card {
          box-shadow: var(--ddd-boxShadow-sm);
          border: var(--ddd-border-xs);
          border-color: var(--ddd-theme-default-limestoneLight);
          padding: var(--ddd-spacing-3);
          background-color: light-dark(
            var(
              --ddd-component-media-image-card-color,
              var(--ddd-theme-default-white)
            ),
            var(
              --ddd-component-media-image-card-color-dark,
              var(--ddd-theme-default-coalyGray)
            )
          );
        }

        .grid-item.box,
        .masonry-item.box,
        .rows-item.box,
        .gallery-main.box {
          padding: var(--ddd-spacing-3);
          background-color: light-dark(
            var(--ddd-theme-accent, var(--ddd-accent-2)),
            var(--ddd-theme-accent, var(--ddd-primary-4))
          );
        }

        .grid-item.card img,
        .grid-item.box img,
        .rows-item.card img,
        .rows-item.box img {
          object-fit: contain;
        }

        .slot-hidden {
          display: none;
        }

        .new-image {
          animation: gallery-item-enter var(--ddd-duration-slow, 600ms)
            var(--ddd-timing-ease) forwards;
        }

        /* Uploading skeleton state */
        .uploading {
          position: relative;
          overflow: hidden;
          background: var(--ddd-theme-default-limestoneGray);
        }
        .uploading::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255, 255, 255, 0.4),
            transparent
          );
          animation: skeleton-shimmer 1.5s infinite;
        }
        .uploading img {
          opacity: 0;
        }
        @keyframes skeleton-shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }
        @keyframes gallery-item-enter {
          0% {
            transform: scale(0);
            opacity: 0;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          .grid-item img,
          .masonry-item img,
          .rows-item img {
            transition: none;
          }
          .gallery-nav-wrap,
          .gallery-thumbnail {
            transition: none;
          }
          .new-image {
            animation: none;
          }
        }

        /* Dark mode */
        @media (prefers-color-scheme: dark) {
          .edit-wrapper {
            background-color: var(--ddd-theme-default-coalyGray);
          }
          .grid-item {
            background-color: var(--ddd-theme-default-coalyGray);
          }
          .masonry-item {
            background-color: var(--ddd-theme-default-coalyGray);
          }
        }

        /* print / PDF: paper can't click through a carousel or open a
           lightbox, so every mode prints the images it was made from (the
           media-image / img children, captions included), two to a row,
           with the interactive layout left off */
        @media print {
          .grid-layout,
          .masonry-layout,
          .rows-layout,
          .gallery-layout {
            display: none;
          }
          .slot-hidden {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: var(--ddd-spacing-4);
          }
          .slot-hidden ::slotted(*) {
            break-inside: avoid;
            margin: 0;
            max-width: 100%;
          }
          .slot-hidden ::slotted(img) {
            height: auto;
          }
        }
      `,
    ];
  }

  render() {
    if (this.edit) {
      return html`
        <div class="edit-wrapper" aria-label="${this.t.editModeLabel}">
          <slot></slot>
        </div>
      `;
    }
    switch (this.mode) {
      case "masonry":
        return this._renderMasonry();
      case "rows":
        return this._renderRows();
      case "gallery":
        return this._renderGallery();
      case "grid":
      default:
        return this._renderGrid();
    }
  }
  _renderGrid() {
    return html`
      <div class="grid-layout">
        ${this.images.map(
          (image, index) => html`
            <button
              data-index="${index}"
              class="grid-item ${
                image.element === this._newImageElement ? "new-image" : ""
              } ${image.uploading ? "uploading" : ""} ${this._frameClass(
                image,
              )}"
              aria-label="${this.t.openImage}: ${image.alt || ""}"
              title="${this.t.openImage}: ${image.alt || ""}"
              @click="${(e) => this._handleImageClick(e, image, index)}"
              @dblclick="${() => this._handleDblClick(index)}"
              @keydown="${(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  this._handleImageClick(e, image, index);
                }
              }}"
            >
              <img src="${image.src}" alt="${image.alt}" loading="lazy" />
            </button>
          `,
        )}
      </div>
      <div class="slot-hidden"><slot></slot></div>
    `;
  }
  _renderMasonry() {
    return html`
      <div class="masonry-layout">
        ${this.images.map(
          (image, index) => html`
            <button
              data-index="${index}"
              class="masonry-item ${
                image.element === this._newImageElement ? "new-image" : ""
              } ${image.uploading ? "uploading" : ""} ${this._frameClass(
                image,
              )}"
              aria-label="${this.t.openImage}: ${image.alt || ""}"
              title="${this.t.openImage}: ${image.alt || ""}"
              @click="${(e) => this._handleImageClick(e, image, index)}"
              @dblclick="${() => this._handleDblClick(index)}"
            >
              <img src="${image.src}" alt="${image.alt}" loading="lazy" />
            </button>
          `,
        )}
      </div>
      <div class="slot-hidden"><slot></slot></div>
    `;
  }

  _renderRows() {
    return html`
      <div class="rows-layout">
        ${this.images.map((image, index) => {
          const size = this._rowSizes[index];
          return html`
            <button
              data-index="${index}"
              class="rows-item ${
                image.element === this._newImageElement ? "new-image" : ""
              } ${image.uploading ? "uploading" : ""} ${this._frameClass(
                image,
              )}"
              style="${
                size
                  ? `width:${size.width.toFixed(2)}px;height:${size.height.toFixed(2)}px`
                  : nothing
              }"
              aria-label="${this.t.openImage}: ${image.alt || ""}"
              title="${this.t.openImage}: ${image.alt || ""}"
              @click="${(e) => this._handleImageClick(e, image, index)}"
              @dblclick="${() => this._handleDblClick(index)}"
            >
              <img
                src="${image.src}"
                alt="${image.alt}"
                loading="${image.ratio ? "lazy" : "eager"}"
                @load="${(e) => this._rowPhotoLoaded(e, image)}"
              />
            </button>
          `;
        })}
      </div>
      <div class="slot-hidden"><slot></slot></div>
    `;
  }

  /**
   * A photo's shape is known once it loads. (Photos load right away in rows
   * mode, unless their size is on the img: one that waited until it was
   * scrolled to would move the rows under the reader.)
   */
  _rowPhotoLoaded(e, image) {
    const { naturalWidth, naturalHeight } = e.target;
    if (naturalWidth && naturalHeight) {
      this._ratios[image.src] = naturalWidth / naturalHeight;
      this._layoutRows();
    }
  }

  _layoutRows() {
    if (!this._rowsWall) {
      return;
    }
    const { columnGap } = globalThis.getComputedStyle(this._rowsWall);
    this._rowSizes = layoutPhotoRows(
      this.images.map((image) => this._ratios[image.src] || image.ratio),
      this._rowsWall.clientWidth,
      { gap: parseFloat(columnGap) || 0 },
    );
  }

  // the rows are sized to the wall they are in, so they follow its width
  _watchRows() {
    const wall = this.shadowRoot.querySelector(".rows-layout");
    if (wall === this._rowsWall) {
      return;
    }
    this._unwatchRows();
    if (wall) {
      this._rowsWall = wall;
      this._stopRows = watchPhotoRows(wall, () => this._layoutRows());
    }
  }

  _unwatchRows() {
    if (this._rowsWall) {
      this._stopRows();
      this._rowsWall = null;
    }
  }

  _renderGallery() {
    const activeImage = this.images[this.activeIndex];
    return html`
      <div class="gallery-layout">
        <div
          class="gallery-main ${this._frameClass(activeImage)}"
          id="gallery-panel"
          role="tabpanel"
          aria-label="${(activeImage && activeImage.alt) || this.t.gallery}"
        >
          ${
            activeImage
              ? html`
                  <div class="gallery-nav-wrap">
                    <simple-icon-button-lite
                      id="prev-btn"
                      icon="hardware:keyboard-arrow-left"
                      label="${this.t.previous}"
                      title="${this.t.previous}"
                      ?disabled="${this.activeIndex === 0}"
                      @click="${() => this._setActiveIndex(this.activeIndex - 1)}"
                    ></simple-icon-button-lite>
                    <simple-icon-button-lite
                      id="next-btn"
                      icon="hardware:keyboard-arrow-right"
                      label="${this.t.next}"
                      title="${this.t.next}"
                      ?disabled="${this.activeIndex === this.images.length - 1}"
                      @click="${() => this._setActiveIndex(this.activeIndex + 1)}"
                    ></simple-icon-button-lite>
                  </div>
                  <img
                    class="gallery-main-image"
                    src="${activeImage.src}"
                    alt="${activeImage.alt}"
                    @dblclick="${() => this._handleDblClick(this.activeIndex)}"
                  />
                `
              : html``
          }
        </div>
        ${
          activeImage && activeImage.alt
            ? html` <div class="gallery-caption">${activeImage.alt}</div> `
            : html``
        }
        <div
          class="gallery-thumbnails"
          role="tablist"
          aria-label="${this.t.gallery}"
        >
          ${this.images.map(
            (image, index) => html`
              <button
                data-index="${index}"
                class="gallery-thumbnail ${
                  index === this.activeIndex ? "active" : ""
                } ${
                  image.element === this._newImageElement ? "new-image" : ""
                } ${image.uploading ? "uploading" : ""}"
                role="tab"
                aria-selected="${index === this.activeIndex ? "true" : "false"}"
                aria-controls="gallery-panel"
                tabindex="${index === this.activeIndex ? "0" : "-1"}"
                aria-label="${image.alt || ""}"
                title="${image.alt || ""}"
                @click="${(e) => this._handleThumbnailClick(e, index)}"
                @dblclick="${() => this._handleDblClick(index)}"
              >
                <img src="${image.src}" alt="" loading="lazy" />
              </button>
            `,
          )}
        </div>
      </div>
      <div class="slot-hidden"><slot></slot></div>
    `;
  }

  _updateImages() {
    const items = Array.from(this.children || []).filter(
      (el) => el.tagName === "MEDIA-IMAGE" || el.tagName === "IMG",
    );
    if (this.activeIndex >= items.length) {
      this.activeIndex = 0;
    }
    this.images = items.map((el) => {
      let src = "";
      let alt = "";
      if (el.tagName === "MEDIA-IMAGE") {
        src = el.source || el.getAttribute("source") || "";
        alt = el.alt || el.getAttribute("alt") || "";
      } else if (el.tagName === "IMG") {
        src = el.getAttribute("src") || el.src || "";
        alt = el.getAttribute("alt") || el.alt || "";
      }
      // the size a plain img was given in the page, before it loads
      const width = Number(el.getAttribute("width"));
      const height = Number(el.getAttribute("height"));
      return {
        element: el,
        ratio: width > 0 && height > 0 ? width / height : 0,
        tagName: el.tagName,
        src: src,
        alt: alt,
        // media-image reflects both, so they are in the saved markup
        card: el.tagName === "MEDIA-IMAGE" && el.hasAttribute("card"),
        box: el.tagName === "MEDIA-IMAGE" && el.hasAttribute("box"),
        uploading: el.hasAttribute("uploading"),
      };
    });
  }

  /**
   * The card / box class an image's gallery item gets from its media-image
   * @param {object} image an entry of this.images
   * @returns {string}
   */
  _frameClass(image) {
    if (!image) {
      return "";
    }
    return image.card ? "card" : image.box ? "box" : "";
  }

  _setActiveIndex(index) {
    if (this.images.length === 0) {
      this.activeIndex = 0;
      return;
    }
    const clamped = Math.max(0, Math.min(index, this.images.length - 1));
    this.activeIndex = clamped;
  }

  _openModal(image) {
    const wrapper = globalThis.document.createElement("div");
    wrapper.style.display = "flex";
    wrapper.style.alignItems = "center";
    wrapper.style.justifyContent = "center";
    wrapper.style.width = "100%";
    wrapper.style.height = "100%";
    wrapper.style.overflow = "hidden";

    const img = globalThis.document.createElement("img");
    img.src = image.src;
    img.alt = image.alt || "";
    img.style.maxWidth = "100%";
    img.style.maxHeight = "100%";
    img.style.objectFit = "contain";
    img.style.display = "block";

    wrapper.appendChild(img);
    const evt = new CustomEvent("simple-modal-show", {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: {
        title: image.alt || "",
        elements: {
          content: wrapper,
        },
        styles: {
          "--simple-modal-width": "80vw",
          "--simple-modal-height": "80vh",
          "--simple-modal-min-width": "50vw",
          "--simple-modal-min-height": "50vh",
          "--simple-modal-content-padding": "0px",
        },
        invokedBy: this,
        clone: false,
      },
    });
    this.dispatchEvent(evt);
  }

  _handleImageClick(e, image, index) {
    this._setActiveIndex(index);
    if (!this._haxState) {
      this._openModal(image);
    }
  }

  _handleThumbnailClick(e, index) {
    this._setActiveIndex(index);
  }

  _handleKeydown(e) {
    if (this.mode !== "gallery" || this.edit) {
      return;
    }
    let next = null;
    if (e.key === "ArrowLeft") {
      next = this.activeIndex - 1;
    } else if (e.key === "ArrowRight") {
      next = this.activeIndex + 1;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = this.images.length - 1;
    }
    if (next === null) {
      return;
    }
    // Home and End only belong to the thumbnail tabs
    const onTab = e
      .composedPath()
      .some((el) => el && el.getAttribute && el.getAttribute("role") === "tab");
    if (!onTab && (e.key === "Home" || e.key === "End")) {
      return;
    }
    e.preventDefault();
    this._setActiveIndex(next);
    // focus follows the selected tab (roving tabindex)
    if (onTab) {
      this.updateComplete.then(() => {
        const tab = this.shadowRoot.querySelector(
          '.gallery-thumbnails [role="tab"][aria-selected="true"]',
        );
        if (tab) {
          tab.focus();
        }
      });
    }
  }

  _getHaxStore() {
    if (globalThis.HaxStore && globalThis.HaxStore.requestAvailability) {
      try {
        return globalThis.HaxStore.requestAvailability();
      } catch {
        return null;
      }
    }
    return null;
  }

  _onDrop(e) {
    if (!this._haxState) return;
    const store = this._getHaxStore();
    // Handle file drops from the computer by forwarding to hax-body
    if (
      (!store || !store.__dragTarget) &&
      e.dataTransfer &&
      e.dataTransfer.files &&
      e.dataTransfer.files.length > 0
    ) {
      const haxBody = store && store.activeHaxBody;
      if (haxBody && typeof haxBody.dropEvent === "function") {
        haxBody.dropEvent(e);
      }
      this._updateImages();
      return;
    }
    if (!store || !store.__dragTarget) return;
    const target = store.__dragTarget;
    const tag = target.tagName;
    if (tag !== "MEDIA-IMAGE" && tag !== "IMG") {
      e.stopPropagation();
      e.stopImmediatePropagation();
      e.preventDefault();
      store.__dragTarget = null;
      return;
    }
    if (!this.contains(target)) {
      this._newImageElement = target;
      this.appendChild(target);
      this._updateImages();
      clearTimeout(this._newImageTimeout);
      this._newImageTimeout = setTimeout(() => {
        this._newImageElement = null;
      }, 600);
    }
    e.stopPropagation();
    e.stopImmediatePropagation();
    e.preventDefault();
    store.__dragTarget = null;
  }

  async _handleDblClick(index) {
    this._setActiveIndex(index);
    const store = this._getHaxStore();
    if (
      this._haxState &&
      store &&
      this.images[index] &&
      this.images[index].element
    ) {
      store.activeNode = this.images[index].element;
    }
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Rebuild images array on first update and when exiting edit mode,
    // in willUpdate so the reactive images/activeIndex sets batch into
    // the current update cycle. Setting them in firstUpdated/updated()
    // scheduled a redundant second update (Lit change-in-update warning).
    // Light-DOM children are current by willUpdate time.
    if (!this.hasUpdated) {
      this._updateImages();
    }
    if (
      changedProperties.has("edit") &&
      this.edit === false &&
      changedProperties.get("edit") === true
    ) {
      this._updateImages();
    }
    if (changedProperties.has("images")) {
      this._layoutRows();
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    this._watchRows();
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "edit") {
        if (this.edit) {
          this._propagateHaxEditState();
        }
      }
    });
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }

  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      inlineContextMenu: "haxinlineContextMenu",
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
      preProcessNodeToContent: "haxpreProcessNodeToContent",
      childContextTarget: "haxchildContextTarget",
    };
  }

  /**
   * HAX asks what to put the block bar on when one of this gallery's
   * images is the active block: the images are drawn as tiles here and the
   * media-image children stay hidden, so the bar and its operations (delete
   * one image, move it, duplicate it) sit on that image's tile. In edit
   * mode the children show themselves. Called with null when the image
   * stops being active.
   * @param {HTMLElement|null} child
   * @returns {HTMLElement|null}
   */
  haxchildContextTarget(child) {
    const root = this.shadowRoot;
    if (!root) return null;
    root
      .querySelectorAll("[data-hax-child-active]")
      .forEach((el) => el.removeAttribute("data-hax-child-active"));
    if (!child || this.edit) return null;
    const index = this.images.findIndex((image) => image.element === child);
    if (index === -1) return null;
    let target = null;
    if (this.mode === "gallery" && index === this.activeIndex) {
      target = root.querySelector(".gallery-main-image");
    }
    if (!target) {
      target = root.querySelector(`[data-index="${index}"]`);
    }
    if (target) target.setAttribute("data-hax-child-active", "");
    return target;
  }

  haxeditModeChanged(value) {
    this._haxState = value;
    const children = Array.from(this.children).filter(
      (el) => el.tagName === "MEDIA-IMAGE" || el.tagName === "IMG",
    );
    children.forEach((child) => {
      if (
        child.haxeditModeChanged &&
        typeof child.haxeditModeChanged === "function"
      ) {
        child.haxeditModeChanged(value);
      }
    });
  }

  haxactiveElementChanged(element, value) {
    if (value) {
      this._haxState = value;
      // Ensure children inherit edit state when the gallery becomes the
      // active node. This covers the nested-in-grid case where the global
      // editModeChanged hook never reached this gallery, so its children
      // would otherwise lack _haxState until manually re-selected.
      this._propagateHaxEditState();
    }
  }

  /**
   * Push the effective HAX edit state down to each image child, awaiting
   * custom element upgrade so the child's haxeditModeChanged hook is
   * present before we call it. Also re-applies the hax-body editable /
   * selection machinery (data-hax-ray, drag/drop handlers) to each child
   * so they are immediately clickable + selectable in the editor without
   * first clicking away and back.
   *
   * Why this is needed: hax-body runs __rehydrateLayoutDescendants when the
   * gallery becomes the active node, but that calls
   * __applyNodeEditableStateWhenReady which awaits customElement upgrade +
   * a rAF. When gallery edit mode is toggled immediately after selection,
   * the image children are often not upgraded yet so the state never lands
   * and nothing re-triggers it. Re-applying here, after awaiting upgrade,
   * guarantees the children are interactive at the moment the user enters
   * gallery edit mode. Idempotent; safe to run repeatedly.
   */
  async _propagateHaxEditState() {
    await this.updateComplete;
    const value = this._resolveHaxEditState();
    const store = this._getHaxStore();
    const children = Array.from(this.children).filter(
      (el) => el.tagName === "MEDIA-IMAGE" || el.tagName === "IMG",
    );
    for (const child of children) {
      if (child.tagName.includes("-")) {
        try {
          await customElements.whenDefined(child.tagName.toLowerCase());
        } catch {
          // not registered yet; fall through to direct assignment below
        }
      }
      // set the media-image internal flag so it suppresses zoom / modal
      // while the editor is active
      if (
        child.haxeditModeChanged &&
        typeof child.haxeditModeChanged === "function"
      ) {
        child.haxeditModeChanged(value);
      } else {
        child._haxState = value;
      }
      // apply the HAX selection machinery (data-hax-ray, drag/drop handlers)
      // so children are immediately selectable in the editor. This is the
      // same operation hax-body performs via __rehydrateLayoutDescendants;
      // we re-run it here because the initial pass often missed the
      // children due to upgrade timing.
      if (
        value &&
        store &&
        store.activeHaxBody &&
        typeof store.activeHaxBody.__applyNodeEditableStateWhenReady ===
          "function"
      ) {
        await store.activeHaxBody.__applyNodeEditableStateWhenReady(
          child,
          true,
        );
      }
    }
  }

  /**
   * Resolve the effective HAX edit state to propagate to children. Falls
   * back to the global HaxStore / activeHaxBody editMode so we propagate
   * true whenever the editor is active, even if this gallery's _haxState
   * has not yet been set (e.g. nested inside a grid-plate).
   */
  _resolveHaxEditState() {
    if (this._haxState) {
      return true;
    }
    const store = this._getHaxStore();
    if (store && store.activeHaxBody && store.activeHaxBody.editMode) {
      return true;
    }
    return false;
  }

  haxpreProcessNodeToContent(node) {
    if (
      node &&
      node.tagName &&
      node.tagName.toLowerCase() === "image-gallery"
    ) {
      const clone = node.cloneNode(true);
      clone.removeAttribute("edit");
      return clone;
    }
    return node;
  }

  haxinlineContextMenu(ceMenu) {
    ceMenu.ceButtons = [
      {
        icon: "icons:open-in-new",
        callback: "haxBreakOutGallery",
        label: "Break items out of gallery",
      },
      {
        icon: "lrn:edit",
        callback: "haxToggleEdit",
        label: "Toggle edit mode",
      },
      {
        icon: "image:photo-camera",
        callback: "haxAddImage",
        label: "Add image",
      },
      {
        icon: "icons:delete",
        callback: "haxRemoveLastImage",
        label: "Remove last image",
      },
    ];
  }

  haxToggleEdit(_e) {
    this.edit = !this.edit;
    return true;
  }

  haxAddImage(_e) {
    const img = globalThis.document.createElement("media-image");
    // a placeholder from the era the Future Traveler is in while you build
    img.setAttribute(
      "source",
      eraDemoMediaUrl(
        "placeholder-3x2.svg",
        readPreference("hax.travelerEra", "now"),
      ),
    );
    img.setAttribute("alt", "");
    this._newImageElement = img;
    this.appendChild(img);
    clearTimeout(this._newImageTimeout);
    this._newImageTimeout = setTimeout(() => {
      this._newImageElement = null;
    }, 600);
    return true;
  }

  haxRemoveLastImage(_e) {
    const items = Array.from(this.children).filter(
      (el) => el.tagName === "MEDIA-IMAGE" || el.tagName === "IMG",
    );
    if (items.length > 0) {
      items[items.length - 1].remove();
    }
    return true;
  }

  haxBreakOutGallery(_e) {
    if (!this.parentNode) {
      return false;
    }
    const items = Array.from(this.children).filter(
      (el) => el.tagName === "MEDIA-IMAGE" || el.tagName === "IMG",
    );
    let cloneEl;
    items.forEach((item) => {
      cloneEl = item.cloneNode(true);
      if (this.getAttribute("slot")) {
        cloneEl.setAttribute("slot", this.getAttribute("slot"));
      } else {
        cloneEl.removeAttribute("slot");
      }
      this.parentNode.insertBefore(cloneEl, this);
    });
    if (cloneEl) {
      this.remove();
      return true;
    }
    return false;
  }
}

globalThis.customElements.define(ImageGallery.tag, ImageGallery);
