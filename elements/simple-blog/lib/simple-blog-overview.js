/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
/**
 * `simple-blog-overview`
 * @element simple-blog-overview
 * `Overview / preview of the text of the post with title`
 *
 *  @microcopy - the mental model for this element
 *  - this is one post in a listing of many most likely
 *  - a posting has only text preview
 *
 */
class SimpleBlogOverview extends SimpleColors {
  /**
   * LitElement render style
   */
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          outline: none;
          text-transform: none;
          color-scheme: light dark;
        }
        div.card {
          box-shadow: var(--ddd-boxShadow-sm, 0 2px 6px rgba(0, 0, 0, 0.15));
          padding: 32px 16px;
          margin: 0;
          min-width: unset;
          width: 100%;
          background-color: light-dark(#ffffff, var(--ddd-primary-4, #222));
          border-radius: var(--ddd-radius-md, 4px);
          transition:
            box-shadow var(--ddd-duration-normal, 0.3s) ease-in-out,
            transform var(--ddd-duration-normal, 0.3s) ease-in-out;
        }
        .post-title {
          letter-spacing: -0.04em;
          font-weight: var(--ddd-font-weight-bold);
          font-style: normal;
          display: block;
          font-size: var(--ddd-font-size-s);
          line-height: 1.2;
          margin: 0 0 var(--ddd-spacing-2);
          font-family: var(--ddd-font-primary);
        }
        .post-title a {
          text-decoration: none;
          color: light-dark(#333332, var(--ddd-accent-6, #f5f5f5));
        }
        .post-excerpt,
        simple-datetime {
          letter-spacing: -0.02em;
          font-weight: var(--ddd-font-weight-light);
          font-style: normal;
          font-size: var(--ddd-font-size-xs);
          line-height: 1.4;
          color: light-dark(
            var(--simple-colors-default-theme-grey-10),
            var(--ddd-accent-6, #e0e0e0)
          );
          font-family: inherit;
        }
        .post-excerpt p {
          text-transform: none;
        }
        /* logged in: the title is the card's link, and a cover link under
           the title and description makes the rest of the card open the
           post; the two values sit above it, so their pencils can be
           reached */
        div.card.stretched {
          position: relative;
        }
        .stretched a.stretch {
          color: inherit;
          text-decoration: none;
        }
        /* the rest of the card opens the post too (the title is the link
           read out and reached by keyboard) */
        .stretched a.cover {
          position: absolute;
          inset: 0;
          z-index: 1;
        }
        .stretched haxcms-in-place[available] {
          z-index: 2;
        }
        :host([elevation="2"]) div.card {
          box-shadow: var(--ddd-boxShadow-md, 0 8px 20px rgba(0, 0, 0, 0.25));
          transform: translateY(-2px);
        }
        .post-meta {
          font-size: var(--ddd-font-size-xxs);
          color: light-dark(#6e6e6e, var(--ddd-accent-6, #cccccc));
          line-height: 1.6;
          margin-top: var(--ddd-spacing-2);
        }
        a,
        a:visited,
        a:hover,
        a:focus,
        a:active {
          color: inherit;
        }
        a:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }

        /* nothing moves with prefers-reduced-motion */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "simple-blog-overview";
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.elevation = 0;
    // logged in and not editing: the post's title and description change in
    // place, so the card is drawn without the link around it (no pencil may
    // sit in a link); its title is the link, stretched over the card
    this._inPlace = false;
    this.__inPlaceDisposer = null;
    import("@haxtheweb/simple-datetime/simple-datetime.js");
    setTimeout(() => {
      this.addEventListener("mousedown", this.tapEventOn.bind(this));
      this.addEventListener("mouseover", this.tapEventOn.bind(this));
      this.addEventListener("mouseout", this.tapEventOff.bind(this));
      this.addEventListener("focusin", this.tapEventOn.bind(this));
      this.addEventListener("focusout", this.tapEventOff.bind(this));
    }, 0);
  }
  /**
   * LitElement render
   */
  connectedCallback() {
    super.connectedCallback();
    this.__inPlaceDisposer = autorun(() => {
      this._inPlace =
        !!toJS(store.isLoggedIn) &&
        !toJS(store.previewMode) &&
        !toJS(store.editMode);
    });
  }
  disconnectedCallback() {
    if (this.__inPlaceDisposer) {
      this.__inPlaceDisposer();
      this.__inPlaceDisposer = null;
    }
    super.disconnectedCallback();
  }
  _renderInPlace() {
    return html`
      <div class="card stretched">
        <a
          class="cover"
          href="${sanitizeURLValue(this.link, "")}"
          tabindex="-1"
          aria-hidden="true"
        ></a>
        <article
          class="post"
          itemscope
          itemtype="http://schema.org/BlogPosting"
        >
          <div class="article-item">
            <header class="post-header">
              <h2 class="post-title" itemprop="name">
                <haxcms-in-place address="page:title:${this.itemId}"
                  ><a
                    class="stretch"
                    href="${sanitizeURLValue(this.link, "")}"
                    itemprop="url"
                    title="${this.title}"
                    ><span data-in-place-text>${this.title}</span></a
                  ></haxcms-in-place
                >
              </h2>
            </header>
            <section class="post-excerpt" itemprop="description">
              <p>
                <haxcms-in-place address="page:description:${this.itemId}"
                  ><span data-in-place-text
                    >${this.description}</span
                  ></haxcms-in-place
                >
              </p>
            </section>
            <div class="post-meta">
              <simple-datetime
                format="M jS, Y"
                timestamp="${this.changed}"
                unix=""
              ></simple-datetime>
            </div>
          </div>
        </article>
      </div>
    `;
  }
  render() {
    if (this._inPlace && this.itemId) {
      return this._renderInPlace();
    }
    return html`
      <a
        href="${sanitizeURLValue(this.link, "")}"
        itemprop="url"
        title="${this.title}"
      >
        <div class="card">
          <article
            class="post"
            itemscope
            itemtype="http://schema.org/BlogPosting"
          >
            <div class="article-item">
              <header class="post-header">
                <h2 class="post-title" itemprop="name">${this.title}</h2>
              </header>
              <section class="post-excerpt" itemprop="description">
                <p>${this.description}</p>
              </section>
              <div class="post-meta">
                <simple-datetime
                  format="M jS, Y"
                  timestamp="${this.changed}"
                  unix=""
                ></simple-datetime>
              </div>
            </div>
          </article>
        </div>
      </a>
    `;
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      ...super.properties,
      /**
       * ID of this item, this is used for selection UX when back button hit, leave this here
       */
      itemId: {
        type: String,
        reflect: true,
        attribute: "item-id",
      },
      _inPlace: { type: Boolean, state: true },
      /**
       * Title
       */
      title: {
        type: String,
      },
      /**
       * Short description / excerpt of the post rendered in the listing
       */
      description: {
        type: String,
      },
      /**
       * Body of text
       */
      body: {
        type: String,
      },
      /**
       * Link referencing the page content.
       */
      link: {
        type: String,
      },
      /**
       * timestamp (unix) of last time changed
       */
      changed: {
        type: Number,
      },
      /**
       * elevation
       */
      elevation: {
        type: Number,
        reflect: true,
      },
    };
  }
  /**
   * special handling for taps on the thing
   */
  tapEventOn(_e) {
    this.elevation = 2;
  }
  /**
   * Hover off stop showing the deeper shadow.
   */
  tapEventOff(_e) {
    this.elevation = 0;
  }
}

globalThis.customElements.define(SimpleBlogOverview.tag, SimpleBlogOverview);
export { SimpleBlogOverview };
