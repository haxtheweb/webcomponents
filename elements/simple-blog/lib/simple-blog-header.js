/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { varGet } from "@haxtheweb/utils/lib/object-path.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
/**
 * `simple-blog-header`
 * `A simple blog header to the front of the site`
 * @element simple-blog-header
 */
class SimpleBlogHeader extends SimpleColors {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          color-scheme: light dark;
          font-family: var(--ddd-font-primary);
          color: light-dark(
            var(--ddd-theme-default-coalyGray, #262626),
            var(--ddd-accent-6, #f5f5f5)
          );
        }
        .teaserimage {
          height: 450px;
          padding: 0;
          margin: 0;
          position: relative;
          overflow: hidden;
          background-color: var(--haxcms-color, black);
        }
        .teaserimage-image {
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
          background-size: cover;
          background-position: center;
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 1;
          text-indent: -9999px;
          transform: translate3d(0px, 24px, 0px);
          opacity: var(--ddd-opacity-80, 0.8);
          visibility: visible;
        }
        .teaserimage-image:hover {
          opacity: 1;
        }
        /* the banner's in-place field fills the banner */
        .teaserimage haxcms-in-place[available] {
          position: absolute;
          inset: 0;
          z-index: 1;
          display: block;
        }
        /* the logo's in-place field takes the logo's place so the pencil
           sits on the logo */
        .blog-header haxcms-in-place.logo-field[available] {
          position: absolute;
          width: 96px;
          height: 96px;
          margin-top: -48px;
          right: 50%;
          margin-right: -48px;
          z-index: 99;
          border-radius: 50%;
        }
        .logo-field[available] .blog-logo {
          position: static;
          margin: 0;
        }
        .blog-logo {
          width: 96px;
          height: 96px;
          position: absolute;
          margin-top: -48px;
          right: 50%;
          margin-right: -48px;
          background-size: cover;
          border-radius: 50%;
          z-index: 99;
          text-indent: -9999px;
          border: 3px solid light-dark(white, var(--ddd-accent-6, #f5f5f5));
          background-color: light-dark(white, #111);
          -webkit-box-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
          -moz-box-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
          box-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
          /* force logo icon color to be visible on both light and dark backgrounds */
          --simple-icon-color: light-dark(#111111, #f5f5f5);
        }
        .site-title {
          margin: 0;
          padding: var(--ddd-spacing-10) var(--ddd-spacing-4)
            var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-xl);
          text-align: center;
          font-weight: var(--ddd-font-weight-bold);
          letter-spacing: -0.08em;
          outline: 0;
          line-height: 1.1;
          word-break: break-word;
          color: light-dark(
            var(--ddd-theme-default-coalyGray, #262626),
            var(--ddd-accent-6, #f5f5f5)
          );
        }
        .blog-description {
          margin: 0 0 var(--ddd-spacing-6);
          padding: 0 var(--ddd-spacing-8);
          font-size: var(--ddd-font-size-xs);
          line-height: 1.5;
          color: light-dark(
            var(--simple-colors-fixed-theme-grey-7, #666666),
            var(--ddd-accent-6, #e0e0e0)
          );
          text-align: center;
          font-weight: var(--ddd-font-weight-regular);
        }
        .custom-links {
          margin: 0 auto var(--ddd-spacing-8);
          text-align: center;
          color: light-dark(#6e6e6e, var(--ddd-accent-6, #e0e0e0));
          display: flex;
          justify-content: center;
          gap: var(--ddd-spacing-2);
        }
        site-rss-button {
          margin: 0 4px;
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
    return "simple-blog-header";
  }
  constructor() {
    super();
    this._inPlaceDrafts = {};
    // a picked banner or icon, drawn before it is saved
    this.addEventListener("haxcms-in-place-draft", (e) =>
      this._onInPlaceDraft(e),
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-title.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-rss-button.js"
    );
  }
  // render function
  render() {
    return html`
      <div class="teaserimage">
        <haxcms-in-place
          class="banner-field"
          address="site:image"
          .value="${this._savedImage || ""}"
          .alt="${this._savedImageAlt || ""}"
          ><div
            class="teaserimage-image"
            style="background-image: url(${this._draft(
              "site:image",
              this.image,
            )});"
          ></div
        ></haxcms-in-place>
      </div>
      <div class="blog-header">
        <haxcms-in-place
          class="logo-field"
          address="site:icon"
          .value="${this._savedIcon || ""}"
          ><simple-icon
            class="blog-logo"
            icon="${this._draft("site:icon", this.icon)}"
          ></simple-icon
        ></haxcms-in-place>
        ${
          this.title
            ? html`<h1 class="site-title">
                <haxcms-in-place address="site:title"
                  ><span data-in-place-text
                    >${this.title}</span
                  ></haxcms-in-place
                >
              </h1>`
            : ``
        }
        ${
          this.title
            ? html`<p class="blog-description">
                <haxcms-in-place address="site:description"
                  ><span data-in-place-text
                    >${this.description}</span
                  ></haxcms-in-place
                >
              </p>`
            : ``
        }
        <div class="custom-links">
          <site-rss-button type="atom"></site-rss-button>
          <site-rss-button type="rss"></site-rss-button>
        </div>
      </div>
    `;
  }

  static get properties() {
    return {
      ...super.properties,
      description: {
        type: String,
      },
      image: {
        type: String,
      },
      icon: {
        type: String,
      },
      _savedImage: { type: String },
      _savedImageAlt: { type: String },
      _savedIcon: { type: String },
      _inPlaceDrafts: { type: Object },
      title: {
        type: String,
      },
    };
  }
  /** a picked image or icon is drawn before it is saved */
  _draft(address, drawn) {
    const drafts = this._inPlaceDrafts || {};
    return Object.prototype.hasOwnProperty.call(drafts, address)
      ? drafts[address] || drawn
      : drawn;
  }
  _onInPlaceDraft(e) {
    const d = e && e.detail ? e.detail : {};
    const drafts = { ...(this._inPlaceDrafts || {}) };
    if (d.value === null || typeof d.value === "undefined") {
      delete drafts[d.address];
    } else {
      drafts[d.address] = d.value;
    }
    this._inPlaceDrafts = drafts;
  }
  connectedCallback() {
    super.connectedCallback();
    this.__disposer = [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          let manifest = _mobx_val_0;
          if (manifest && manifest.description) {
            this.description = manifest.description;
          }
          if (manifest && manifest.title) {
            this.title = manifest.title;
          }
          this.image = varGet(
            manifest,
            "metadata.theme.variables.image",
            "assets/banner.jpg",
          );
          this.icon = varGet(
            manifest,
            "metadata.theme.variables.icon",
            "icons:record-voice-over",
          );
          // what is saved, for the in-place fields (the defaults above are
          // only what is drawn when nothing is)
          this._savedImage = varGet(
            manifest,
            "metadata.theme.variables.image",
            "",
          );
          this._savedImageAlt = varGet(
            manifest,
            "metadata.theme.variables.imageAlt",
            "",
          );
          this._savedIcon = varGet(
            manifest,
            "metadata.theme.variables.icon",
            "",
          );
          this.author = varGet(manifest, "metadata.author", {});
        });
      }),
    );
  }
  disconnectedCallback() {
    for (let i in this.__disposer) {
      if (typeof this.__disposer[i] === "function") {
        this.__disposer[i]();
      } else if (
        this.__disposer[i] &&
        typeof this.__disposer[i].dispose === "function"
      ) {
        this.__disposer[i].dispose();
      }
    }
    this.__disposer = [];
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(SimpleBlogHeader.tag, SimpleBlogHeader);
export { SimpleBlogHeader };
