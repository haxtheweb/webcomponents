/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { HAXCMSInPlaceDrafts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSInPlaceDrafts.js";
class CollectionsThemeBanner extends HAXCMSInPlaceDrafts(LitElement) {
  static get properties() {
    return {
      image: { type: String },
      sitename: { type: String },
      pagetitle: { type: String },
      logo: { type: String },
      // in-place addresses of what the banner shows (set by the theme):
      // the image is the page's own or the site's, the title the page's
      imageAddress: { type: String, attribute: "image-address" },
      titleAddress: { type: String, attribute: "title-address" },
    };
  }

  constructor() {
    super();
    this.image = null;
    this.sitename = "";
    this.pagetitle = "";
    this.logo = null;
    this.imageAddress = "";
    this.titleAddress = "";
  }

  static get styles() {
    return [
      css`
        :host {
          display: block;
          line-height: initial;
        }

        .wrap {
          background-repeat: no-repeat;
          background-size: cover;
          background-position: right center;
          width: 100%;
          min-height: 32vw;
          display: flex;
          justify-content: flex-end;
          align-items: center;
          flex: 1 1 auto;
          margin: 0;
          padding: 0;
        }

        @media screen and (max-width: 700px) {
          .wrap {
            height: 55vw;
          }
        }

        /* logged in: the image's in-place wrapper is the banner itself */
        .image-field[available] {
          display: block;
          max-width: none;
          border-radius: 0;
        }
        .image-text {
          /* DDD navy panel (the .company precedent) instead of a raw rgba */
          background: var(--ddd-theme-default-nittanyNavy, #001e44);
          backdrop-filter: blur(2px);
          width: calc(150px + (355 - 28) * ((100vw - 300px) / (1600 - 300)));
          margin: 0 5vw;
          padding: 2vw;
        }

        .image-text h1 {
          /* fluid type clamped inside the DDD type scale */
          font-size: clamp(
            var(--ddd-font-size-xs),
            calc(23px + (72 - 28) * ((100vw - 300px) / (1600 - 300))),
            var(--ddd-font-size-4xl)
          );
          color: var(--ddd-theme-default-white, #ffffff);
          font-weight: 400;
          line-height: 1.1;
          margin: 0;
          padding: 0;
          width: 100%;
        }

        .branding {
          display: flex;
          align-items: center;
          background-color: var(--header-bg-color);
          border-top: solid;
          border-top-width: 4px;
          border-top-color: var(--ddd-theme-default-white, #ffffff);
        }

        .logo {
          position: absolute;
          width: 40%;
        }

        .logo img {
          width: calc(var(--ddd-spacing-30) * 2.5);
          border: solid;
          height: calc(var(--ddd-spacing-30) * 2.5);
          border-width: 4px;
          border-color: var(--ddd-theme-default-white, #ffffff);
          border-radius: 50%;
          background-color: var(--header-bg-color);
          margin: -64px 0px 0px 64px;
        }

        @media only screen and (max-width: 1600px) {
          .logo img {
            width: 200px;
            height: 200px;
            margin: -50px 0px 0px 50px;
          }
        }

        @media only screen and (max-width: 1200px) {
          .logo img {
            width: 100px;
            height: 100px;
            margin: 0px 0px 0px 25px;
          }
        }

        @media only screen and (max-width: 800px) {
          .logo img {
            width: 64px;
            height: 64px;
            margin: 0px 0px 0px 16px;
          }
        }

        .company {
          width: 76%;
          margin: 0 0 0 auto;
          padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-4, 32px);
          /* DDD navy panel ensures white h2 text has sufficient contrast */
          background-color: var(--ddd-theme-default-nittanyNavy, #001e44);
        }

        .company h2 {
          /* fluid type clamped inside the DDD type scale */
          font-size: clamp(
            var(--ddd-font-size-5xs),
            calc(18px + (72 - 28) * ((100vw - 300px) / (1600 - 300))),
            var(--ddd-font-size-4xl)
          );
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--ddd-theme-default-white, #ffffff);
          margin: 4px 0 4px 0;
          padding: 0;
        }
      `,
    ];
  }

  render() {
    return html`
      <haxcms-in-place
        class="image-field"
        inset
        address="${this.imageAddress || ""}"
        .value="${this.image}"
        ><div
          class="wrap"
          style="background-image:url('${this.inPlaceDraft(
            this.imageAddress,
            this.image,
          )}')"
        >
          <div class="image-text">
            ${
              this.pagetitle
                ? html`<h1>
                    <haxcms-in-place address="${this.titleAddress || ""}"
                      ><span data-in-place-text
                        >${this.pagetitle}</span
                      ></haxcms-in-place
                    >
                  </h1>`
                : ``
            }
          </div>
        </div></haxcms-in-place
      >
      <div class="branding">
        <div class="logo">
          <haxcms-in-place address="site:logo" .value="${this.logo}"
            ><img
              src="${this.inPlaceDraft("site:logo", this.logo)}"
              alt="${this.sitename}"
              decoding="async"
              fetchpriority="low"
          /></haxcms-in-place>
        </div>
        <div class="company">
          ${
            this.sitename
              ? html`<h2>
                  <haxcms-in-place address="site:title"
                    ><span data-in-place-text
                      >${this.sitename}</span
                    ></haxcms-in-place
                  >
                </h2>`
              : ``
          }
        </div>
      </div>
    `;
  }
  static get tag() {
    return "collections-theme-banner";
  }
}
globalThis.customElements.define(
  CollectionsThemeBanner.tag,
  CollectionsThemeBanner,
);
export { CollectionsThemeBanner };
