/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";

/**
 * `meme-maker`
 * Meme all the things
 *
 * @demo demo/index.html
 * @microcopy - the mental model for this element
 *  - go forth and make dank memes yo
 * @element meme-maker
 */
class MemeMaker extends LitElement {
  static get styles() {
    return [
      css`
        :host {
          display: block;
        }
        * {
          box-sizing: border-box;
        }
        figure {
          position: relative;
          width: 100%;
          margin: 0;
          padding: 0;
          font-size: 20px;
          /* captions that outgrow the picture (larger text spacing) extend
             past it instead of being cut off; their black outline keeps
             them readable on any background (WCAG 1.4.12) */
          overflow: visible;
          /* room for a line of each caption even when the picture is very
             short or has not loaded, so the two never sit on each other */
          --meme-maker-caption-size: var(--meme-maker-font-size, 36px);
          min-height: calc(var(--meme-maker-caption-size) * 2.4 + 24px);
        }
        img {
          width: 100%;
          height: auto;
        }
        figcaption {
          position: absolute;
          top: 0;
          inset-inline-start: 0;
          width: 100%;
          height: 100%;
          margin: 0;
          padding: 0;
          pointer-events: none;
        }
        .top-text,
        .bottom-text {
          position: absolute;
          inset-inline-start: 0;
          width: 100%;
          padding: 3% 2%;
          text-align: center;
          text-transform: uppercase;
          font-weight: 900;
          font-family: "Impact", "Arial Black", "sans serif";
          line-height: 1.2;
          font-size: var(--meme-maker-caption-size);
          /* a long word breaks inside the picture rather than running past
             its edge, also with larger text spacing (WCAG 1.4.12) */
          overflow-wrap: anywhere;
          box-sizing: border-box;
          color: white;
          text-shadow:
            -1px -1px 0 #000,
            1px -1px 0 #000,
            -1px 1px 0 #000,
            1px 1px 0 #000;
          letter-spacing: 2px;
        }
        .top-text {
          top: 0;
        }
        .bottom-text {
          bottom: 0;
        }
        @media (max-width: 800px) {
          figure {
            --meme-maker-caption-size: var(--meme-maker-font-size-medium, 20px);
          }
        }
        @media (max-width: 600px) {
          figure {
            --meme-maker-caption-size: var(--meme-maker-font-size-small, 20px);
          }
        }
      `,
    ];
  }
  render() {
    return html`
      <figure>
        <img
          loading="lazy"
          src="${this.imageUrl}"
          alt="${this.alt || ""}"
          aria-describedby="${ifDefined(this.describedBy)}"
          ?crossorigin="${this.crossorigin}"
        />
        <figcaption class="meme-caption">
          <div class="top-text">${this.topText}</div>
          <div class="bottom-text">${this.bottomText}</div>
        </figcaption>
      </figure>
    `;
  }
  static get tag() {
    return "meme-maker";
  }
  constructor() {
    super();
    this.alt = "";
    this.crossorigin = false;
  }
  static get properties() {
    return {
      /**
       * Alt data passed down to appropriate tag
       */
      alt: {
        type: String,
      },
      crossorigin: {
        type: Boolean,
      },
      /**
       * Aria-describedby data passed down to appropriate tag
       */
      describedBy: {
        type: String,
        attribute: "described-by",
      },
      /**
       * url to the meme image
       */
      imageUrl: {
        type: String,
        attribute: "image-url",
        reflect: true,
      },
      /**
       * Text on top of the image.
       */
      topText: {
        type: String,
        attribute: "top-text",
        reflect: true,
      },
      /**
       * Bottom text for the image.
       */
      bottomText: {
        type: String,
        attribute: "bottom-text",
        reflect: true,
      },
    };
  }
  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      progressiveEnhancement: "haxprogressiveEnhancement",
      gizmoRegistration: "haxgizmoRegistration",
      mediaSourceUpdated: "haxmediaSourceUpdated",
    };
  }
  /**
   * #3050: a file backing this image was modified in place (rotate / compress /
   * scale / transform). Refresh the live preview by cache-busting the shadow
   * <img> src directly so the persisted `imageUrl` property (and saved
   * content) stays clean.
   */
  haxmediaSourceUpdated(path, store) {
    if (!path || !store || typeof store._mediaSrcMatches !== "function") {
      return;
    }
    if (!store._mediaSrcMatches(this.imageUrl, path)) return;
    store._pokeMatchingImgs(this.shadowRoot, path);
  }
  /**
   * Supply translations for the UI elements of HAX in meme-maker
   */
  haxgizmoRegistration(_store) {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `meme-maker.haxProperties`,
          localesPath:
            new URL(
              "./locales/meme-maker.haxProperties.es.json",
              import.meta.url,
            ).href + "/../",
          // No need to specify locales - manifest handles this automatically!
        },
      }),
    );
  }
  /**
   * Hook for HAX to support progressive enhancement and return a string
   * to place in the slot of this tag for RSS, bots and legacy formats
   */
  haxprogressiveEnhancement(_el) {
    // width / height let a page that shows this copy before meme-maker loads
    // hold the image's space, so the text below it doesn't jump on load
    const img = this.shadowRoot && this.shadowRoot.querySelector("img");
    const size =
      img && img.naturalWidth && img.naturalHeight
        ? ` width="${img.naturalWidth}" height="${img.naturalHeight}"`
        : "";
    return `
    ${this.topText ? `<div>${this.topText}</div>` : ""}
      <img src="${this.imageUrl}" alt="${
        this.alt
      }"${size} loading="lazy" aria-describedby="${this.describedBy || ""}"/>
    ${this.bottomText ? `<div>${this.bottomText}</div>` : ""}`;
  }
  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/meme-maker.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(MemeMaker.tag, MemeMaker);
export { MemeMaker };
