/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { html, css, nothing } from "lit";
import { DDDBlockColorStyles } from "@haxtheweb/d-d-d/lib/DDDFrame.js";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import "./lib/play-list-slide.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
  canDDDBlockFullscreen,
  isDDDBlockFullscreen,
  toggleDDDBlockFullscreen,
  listenDDDBlockFullscreen,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import {
  haxElementToNode,
  nodeToHaxElement,
  copyToClipboard,
  sanitizeHTMLString,
} from "@haxtheweb/utils/utils.js";

/**
 * `play-list`
 * `scrollable component that accepts lightDom or data driven lists and generates a content player`
 * @demo demo/index.html
 * @element play-list
 */
class PlayList extends I18NMixin(DDD) {
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      playlist: "Playlist",
      carousel: "carousel",
      slide: "slide",
      slideNumber: "Slide {number}",
      slideOfTotal: "Slide {number} of {total}",
      previousSlide: "Previous slide",
      nextSlide: "Next slide",
      slidePages: "Slide pages",
      goToSlide: "Go to slide {number}",
      slides: "Slides",
      position: "{number} of {total}",
      fullScreen: "Full screen",
      exitFullScreen: "Exit full screen",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/play-list.en.json", import.meta.url).href + "/../",
    });
    this.items = [];
    this.loop = false;
    this.edit = false;
    this.navigation = false;
    this.pagination = false;
    this.aspectRatio = "16:9";
    this.slide = 0;
    this.orientation = "horizontal";
    this._fullscreen = false;
    this._fullscreenChanged = this._fullscreenChanged.bind(this);
    this._touchStartX = 0;
    this._touchStartY = 0;
    this._touchCurrentX = 0;
    this._touchCurrentY = 0;
    this._isDragging = false;
    // mutation observer for light dom changes
    this._observer = new MutationObserver((_mutations) => {
      clearTimeout(this._debounceMutations);
      this._debounceMutations = setTimeout(() => {
        this.mirrorLightDomToItems();
      }, 100);
    });
    this._observer.observe(this, {
      childList: true,
      subtree: true,
    });
  }

  async mirrorLightDomToItems() {
    let items = Array.from(this.children);
    if (items.length === 1 && items[0].tagName === "TEMPLATE") {
      items = Array.from(items[0].children);
    }
    if (items.length !== 0) {
      await Promise.all(
        items.map(async (item) => {
          return await nodeToHaxElement(item);
        }),
      ).then((items) => {
        this.items = items;
      });
    } else {
      this.items = [];
    }
  }
  // takes a hax element, converts it to a node, turns it into html, then renders it
  // this has gone through filtering and is safe as a result as it's just rendering
  // whatever has been put into the light dom
  renderHAXItem(item) {
    if (item.properties && item.properties.innerHTML) {
      delete item.properties.innerHTML;
    }
    // security (JS-XSS): items is a public property, so sanitize before the sink
    return html`${unsafeHTML(
      sanitizeHTMLString(haxElementToNode(item).outerHTML),
    )}`;
  }

  _getSlideTitle(item, index) {
    if (!item) {
      return this.t.slideNumber.replace("{number}", () => index + 1);
    }
    if (item.properties) {
      if (item.properties.alt) {
        return item.properties.alt;
      }
      if (item.properties.title) {
        return item.properties.title;
      }
      if (item.properties["media-title"]) {
        return item.properties["media-title"];
      }
    }
    if (item.content) {
      let stripped = item.content;
      let previous;
      // repeat until stable so nested input cannot leave a tag behind
      do {
        previous = stripped;
        stripped = stripped.replace(/<[^<>]*>/g, "");
      } while (stripped !== previous);
      const text = stripped.trim();
      if (text) {
        return text.length > 60 ? text.substring(0, 60) + "..." : text;
      }
    }
    return this.t.slideNumber.replace("{number}", () => index + 1);
  }

  connectedCallback() {
    super.connectedCallback();
    listenDDDBlockFullscreen(this._fullscreenChanged, true);
  }

  disconnectedCallback() {
    listenDDDBlockFullscreen(this._fullscreenChanged, false);
    if (this._observer) {
      this._observer.disconnect();
    }
    super.disconnectedCallback();
  }

  /**
   * The whole carousel block goes full screen, header and pagination
   * included, so the controls stay reachable (like slide-deck)
   */
  get _carousel() {
    return this.shadowRoot ? this.shadowRoot.querySelector(".carousel") : null;
  }

  _fullscreenChanged() {
    this._fullscreen = isDDDBlockFullscreen(this.shadowRoot, this._carousel);
  }

  _toggleFullscreen() {
    toggleDDDBlockFullscreen(this._carousel, this._fullscreen);
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }

  static get properties() {
    return {
      ...super.properties,
      items: { type: Array },
      loop: { type: Boolean, reflect: true },
      edit: { type: Boolean, reflect: true },
      navigation: { type: Boolean, reflect: true },
      pagination: { type: Boolean, reflect: true },
      aspectRatio: { type: String, reflect: true, attribute: "aspect-ratio" },
      orientation: { type: String, reflect: true },
      slide: { type: Number, reflect: true },
      _fullscreen: { type: Boolean, state: true },
    };
  }

  /**
   * LitElement style callback
   */
  static get styles() {
    // support for using in other classes
    let styles = [];
    if (super.styles) {
      styles = super.styles;
    }
    return [
      styles,
      DDDBlockStyles,
      css`
        :host {
          display: block;
        }
        :host([orientation="vertical"]) .carousel,
        :host([orientation="vertical"]) .carousel-viewport,
        :host([orientation="vertical"]) .carousel-track,
        :host([orientation="vertical"]) .carousel-item {
          max-height: 400px;
        }
        :host([orientation="vertical"]) .carousel-item video-player {
          max-height: 100%;
          width: 100%;
        }
        :host([orientation="vertical"]) .carousel-track {
          flex-direction: column;
        }
        :host([orientation="vertical"]) .carousel-item {
          min-height: 400px;
        }
        :host([orientation="vertical"]) .carousel-pagination {
          flex-direction: column;
          position: absolute;
          inset-inline-end: var(--ddd-spacing-1, 8px);
          top: 50%;
          transform: translateY(-50%);
          padding: 0;
          border-top: none;
        }
        :host([orientation="vertical"]) .pagination-dot::before {
          width: var(--ddd-spacing-2);
          height: var(--ddd-spacing-2);
        }
        :host([orientation="vertical"])
          .pagination-dot[aria-selected="true"]::before {
          width: var(--ddd-spacing-2);
          height: var(--ddd-spacing-6);
        }
        .carousel {
          position: relative;
          display: block;
        }
        .carousel:focus {
          outline: none;
        }
        /* full screen keeps the block rim: header, slides, pagination */
        .carousel:fullscreen {
          display: flex;
          flex-direction: column;
          width: 100vw;
          height: 100vh;
          max-height: 100vh;
          border: none;
          border-radius: var(--ddd-radius-0);
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
        }
        .carousel:fullscreen .carousel-viewport {
          flex: 1 1 auto;
          min-height: 0;
          max-height: none;
        }
        .carousel:fullscreen .carousel-track,
        .carousel:fullscreen .carousel-item {
          height: 100%;
          max-height: none;
        }
        .carousel:fullscreen .carousel-pagination {
          flex: 0 0 auto;
        }
        /* a media slide keeps its own controls on screen: its width
           follows the height left under the block and player headers, at
           the 16:9 frame the players use */
        .carousel:fullscreen .carousel-item > video-player,
        .carousel:fullscreen .carousel-item > audio-player {
          width: min(100%, calc((100vh - var(--ddd-spacing-16) * 4) * 16 / 9));
        }
        :host([orientation="vertical"]) .carousel:fullscreen,
        :host([orientation="vertical"]) .carousel:fullscreen .carousel-viewport,
        :host([orientation="vertical"]) .carousel:fullscreen .carousel-track,
        :host([orientation="vertical"]) .carousel:fullscreen .carousel-item {
          max-height: none;
        }
        .carousel:focus-visible {
          outline: 2px solid var(--ddd-theme-primary, currentColor);
          outline-offset: 2px;
        }
        .carousel-viewport {
          overflow: hidden;
          position: relative;
          height: auto;
          display: block;
        }
        .carousel-track {
          display: flex;
          flex-direction: row;
          transition: transform var(--ddd-duration-slow, 0.6s) ease-in-out;
          height: 100%;
          align-items: stretch;
        }
        @media (prefers-reduced-motion: reduce) {
          .carousel-track {
            transition: none;
          }
        }
        .carousel-item {
          flex: 0 0 100%;
          min-width: 100%;
          box-sizing: border-box;
          padding: var(--ddd-spacing-1, 8px);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 0;
        }
        /* a hero fills the slide. The slide centers what it holds, and a hero
           has no width of its own, so it was as narrow as its words. A
           full-width one spans the slide, not the page behind it */
        .carousel-item > ddd-hero {
          width: 100%;
          margin: var(--ddd-spacing-0);
        }
        .carousel-nav {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          flex: none;
        }
        .carousel-pagination {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-1) 0;
          position: relative;
          z-index: 1;
          border-top: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }
        /* the button keeps a 24px target, the dot is drawn inside it */
        .pagination-dot {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: var(--ddd-spacing-6);
          height: var(--ddd-spacing-6);
          border: none;
          border-radius: var(--ddd-radius-rounded);
          background-color: transparent;
          cursor: pointer;
          padding: 0;
          margin: 0;
        }
        .pagination-dot::before {
          content: "";
          display: block;
          width: var(--ddd-spacing-2);
          height: var(--ddd-spacing-2);
          border-radius: var(--ddd-radius-rounded);
          background-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
          transition:
            background-color 0.25s ease-in-out,
            width 0.25s ease-in-out,
            height 0.25s ease-in-out;
        }
        .pagination-dot:hover::before,
        .pagination-dot:focus::before {
          background-color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        .pagination-dot:focus {
          outline: none;
        }
        .pagination-dot:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: calc(-1 * var(--ddd-focus-offset));
        }
        .pagination-dot[aria-selected="true"]::before {
          width: var(--ddd-spacing-6);
          /* the current dot takes the palette accent (data-palette) */
          background-color: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-skyBlue)
            )
          );
        }
        @media (prefers-reduced-motion: reduce) {
          .pagination-dot::before {
            transition: none;
          }
        }
        /* the nav buttons take the shared block action look; these only
           neutralise the simple-icon-button-lite internal states */
        .carousel-nav simple-icon-button-lite {
          --simple-icon-button-border-radius: var(--ddd-radius-rounded);
          --simple-icon-button-focus-background-color: transparent;
          --simple-icon-button-toggled-background-color: transparent;
          --simple-icon-button-focus-opacity: 1;
        }
        .carousel-nav simple-icon-button-lite:focus-within {
          border-color: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-linkLight)
            )
          );
          outline: none;
        }

        /** edit mode, hax, etc */
        :host([edit]) .edit-wrapper {
          border: 2px dashed
            light-dark(
              var(--ddd-theme-default-slateGray, #999999),
              var(--ddd-theme-default-limestoneGray, #666666)
            );
          box-sizing: border-box;
          padding: var(--ddd-spacing-2, 16px);
          background-color: light-dark(
            var(--ddd-theme-default-slateMaxLight, #f5f5f5),
            var(--ddd-theme-default-nittanyNavy)
          );
        }
        :host([edit]) .edit-wrapper::before {
          content: "Play list edit mode";
          display: block;
          font-size: var(--ddd-font-size-xs, 16px);
          color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-slateMaxLight, #f5f5f5)
          );
        }
        :host([edit]) .edit-wrapper ::slotted(*) {
          display: block;
          width: 100%;
          padding: var(--ddd-spacing-2, 16px);
        }
      `,
      DDDBlockColorStyles,
    ];
  }
  /**
   * LitElement render callback
   */
  render() {
    return html`
      ${
        this.items && this.items.length > 0 && !this.edit
          ? html`
              <div
                class="carousel ddd-block"
                role="region"
                aria-roledescription="${this.t.carousel}"
                aria-label="${this.t.playlist}"
                tabindex="0"
                @keydown="${this._handleKeydown}"
                @touchstart="${this._handleTouchStart}"
                @touchmove="${this._handleTouchMove}"
                @touchend="${this._handleTouchEnd}"
              >
                ${renderDDDBlockHeader({
                  icon: "hax:view-gallery",
                  label: html`${this.t.slides} ·
                  ${this.t.position
                    .replace("{number}", () =>
                      Math.min(this.slide + 1, this.items.length),
                    )
                    .replace("{total}", () => this.items.length)}`,
                  actions: html`${
                    this.navigation && this.orientation === "horizontal"
                      ? html`<span class="carousel-nav">
                          <simple-icon-button-lite
                            class="ddd-block-action"
                            icon="hardware:keyboard-arrow-left"
                            label="${this.t.previousSlide}"
                            title="${this.t.previousSlide}"
                            @click="${this._goToPrevious}"
                          ></simple-icon-button-lite>
                          <simple-icon-button-lite
                            class="ddd-block-action"
                            icon="hardware:keyboard-arrow-right"
                            label="${this.t.nextSlide}"
                            title="${this.t.nextSlide}"
                            @click="${this._goToNext}"
                          ></simple-icon-button-lite>
                        </span>`
                      : nothing
                  }${
                    canDDDBlockFullscreen()
                      ? html`<simple-icon-button-lite
                          class="ddd-block-action"
                          icon="${
                            this._fullscreen
                              ? "icons:fullscreen-exit"
                              : "icons:fullscreen"
                          }"
                          label="${
                            this._fullscreen
                              ? this.t.exitFullScreen
                              : this.t.fullScreen
                          }"
                          title="${
                            this._fullscreen
                              ? this.t.exitFullScreen
                              : this.t.fullScreen
                          }"
                          toggles
                          ?toggled="${this._fullscreen}"
                          @click="${this._toggleFullscreen}"
                        ></simple-icon-button-lite>`
                      : nothing
                  }`,
                })}
                <div
                  class="carousel-viewport"
                  style="--aspect-ratio: ${this.aspectRatio};"
                >
                  <div
                    class="carousel-track ${
                      this.orientation === "vertical" ? "vertical" : ""
                    }"
                    style="transform: ${this._getTransform()};"
                  >
                    ${this.items.map(
                      (item, index) => html`
                        <play-list-slide
                          class="carousel-item"
                          role="group"
                          aria-roledescription="${this.t.slide}"
                          aria-label="${this.t.slideOfTotal
                            .replace("{number}", () => index + 1)
                            .replace("{total}", () => this.items.length)}"
                          ?active="${index === this.slide}"
                        >
                          ${this.renderHAXItem(item)}
                        </play-list-slide>
                      `,
                    )}
                  </div>
                </div>
                ${
                  this.pagination
                    ? html`
                        <div
                          class="carousel-pagination"
                          role="tablist"
                          aria-label="${this.t.slidePages}"
                        >
                          ${this.items.map(
                            (item, index) => html`
                              <button
                                class="pagination-dot"
                                role="tab"
                                aria-label="${this.t.goToSlide.replace(
                                  "{number}",
                                  () => index + 1,
                                )}"
                                title="${this._getSlideTitle(item, index)}"
                                aria-selected="${
                                  index === this.slide ? "true" : "false"
                                }"
                                tabindex="${index === this.slide ? "0" : "-1"}"
                                @click="${() => this._goToSlide(index)}"
                              ></button>
                            `,
                          )}
                        </div>
                      `
                    : nothing
                }
              </div>
            `
          : html`<div class="edit-wrapper"><slot></slot></div>`
      }
    `;
  }

  _getTransform() {
    if (this.orientation === "vertical") {
      return `translateY(-${this.slide * 100}%)`;
    }
    return `translateX(-${this.slide * 100}%)`;
  }

  _goToSlide(index) {
    if (index < 0) {
      index = this.loop ? this.items.length - 1 : 0;
    } else if (index >= this.items.length) {
      index = this.loop ? 0 : this.items.length - 1;
    }
    if (index !== this.slide) {
      this.slide = index;
    }
  }

  _goToPrevious() {
    this._goToSlide(this.slide - 1);
  }

  _goToNext() {
    this._goToSlide(this.slide + 1);
  }

  _handleKeydown(e) {
    // on a page dot, focus follows the selected dot (roving tabindex)
    const onDot = e
      .composedPath()
      .some(
        (el) => el && el.classList && el.classList.contains("pagination-dot"),
      );
    if (onDot) {
      let next = null;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        next = this.slide - 1;
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        next = this.slide + 1;
      } else if (e.key === "Home") {
        next = 0;
      } else if (e.key === "End") {
        next = this.items.length - 1;
      }
      if (next !== null) {
        e.preventDefault();
        this._goToSlide(next);
        this.updateComplete.then(() => {
          const dot = this.shadowRoot.querySelector(
            '.pagination-dot[aria-selected="true"]',
          );
          if (dot) {
            dot.focus();
          }
        });
      }
      return;
    }
    if (this.orientation === "horizontal") {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this._goToPrevious();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        this._goToNext();
      }
    } else {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        this._goToPrevious();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        this._goToNext();
      }
    }
  }

  _handleTouchStart(e) {
    this._isDragging = true;
    const touch = e.touches[0];
    this._touchStartX = touch.clientX;
    this._touchStartY = touch.clientY;
    this._touchCurrentX = touch.clientX;
    this._touchCurrentY = touch.clientY;
  }

  _handleTouchMove(e) {
    if (!this._isDragging) return;
    const touch = e.touches[0];
    this._touchCurrentX = touch.clientX;
    this._touchCurrentY = touch.clientY;
  }

  _handleTouchEnd(_e) {
    if (!this._isDragging) return;
    this._isDragging = false;
    const deltaX = this._touchStartX - this._touchCurrentX;
    const deltaY = this._touchStartY - this._touchCurrentY;
    const threshold = 50;
    if (this.orientation === "horizontal") {
      if (Math.abs(deltaX) > threshold) {
        if (deltaX > 0) {
          this._goToNext();
        } else {
          this._goToPrevious();
        }
      }
    } else {
      if (Math.abs(deltaY) > threshold) {
        if (deltaY > 0) {
          this._goToNext();
        } else {
          this._goToPrevious();
        }
      }
    }
  }

  slideIndexChanged(e) {
    this.slide = e.detail.index;
  }
  /**
   * Convention we use
   */
  static get tag() {
    return "play-list";
  }
  /**
   * LitElement ready
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this.mirrorLightDomToItems();
  }
  /**
   * LitElement life cycle - property changed
   */
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      // implies we WERE in edit mode and now we are not
      if (propName === "edit" && !this[propName] && oldValue) {
        //this.mirrorLightDomToItems();
      }
      // sync slide index with changes in the carousel
      if (
        propName == "slide" &&
        this.shadowRoot &&
        typeof oldValue !== typeof undefined
      ) {
        this.dispatchEvent(
          new CustomEvent(`${propName}-changed`, {
            detail: {
              value: this[propName],
            },
          }),
        );
      }
    });
  }

  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      inlineContextMenu: "haxinlineContextMenu",
    };
  }

  haxClickSlideIndex(_e) {
    copyToClipboard(this.slide);
    return true;
  }

  /**
   * add buttons when it is in context
   */
  haxinlineContextMenu(ceMenu) {
    ceMenu.ceButtons = [
      {
        icon: "icons:open-in-new",
        callback: "haxBreakOutPlaylist",
        label: "Break items out of playlist",
      },
      {
        icon: "lrn:edit",
        callback: "haxToggleEdit",
        label: "Toggle edit mode",
      },
      {
        icon: "hax:anchor",
        callback: "haxClickSlideIndex",
        label: "Copy slide index",
      },
    ];
  }
  haxToggleEdit(_e) {
    this.edit = !this.edit;
    return true;
  }
  haxBreakOutPlaylist(_e) {
    if (!this.parentNode) {
      return false;
    }
    let items = Array.from(this.children);
    if (items.length === 1 && items[0].tagName === "TEMPLATE") {
      items = Array.from(items[0].children);
    }
    if (items.length === 0 && this.items.length > 0) {
      items = this.items.map((item) => haxElementToNode(item));
    }
    let cloneEl;
    items.forEach((item) => {
      if (item && item.tagName) {
        cloneEl = item.cloneNode(true);
        if (this.getAttribute("slot")) {
          cloneEl.setAttribute("slot", this.getAttribute("slot"));
        } else {
          cloneEl.removeAttribute("slot");
        }
        this.parentNode.insertBefore(cloneEl, this);
      }
    });
    if (cloneEl) {
      this.remove();
      return true;
    }
    return false;
  }
}
globalThis.customElements.define(PlayList.tag, PlayList);
export { PlayList };
