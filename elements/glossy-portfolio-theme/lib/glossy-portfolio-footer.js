/**
 * Copyright 2025 The Pennsylvania State University
 * Copyright 2025 NazmanRosman
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { licenseList } from "@haxtheweb/license-element/license-element.js";
import { applyFromStore } from "@haxtheweb/haxcms-elements/lib/core/utils/storeApply.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";

/**
 * `glossy-portfolio-footer`
 *
 * @demo index.html
 * @element glossy-portfolio-footer
 */
export class GlossyPortfolioFooter extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "glossy-portfolio-footer";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      lastUpdatedOn: "Last updated: {date}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/glossy-portfolio-footer.en.json", import.meta.url)
          .href + "/../",
    });
    this.title = "Title";
    this.homeLink = "";
    this.__disposer = this.__disposer || [];

    // gets licensing stuff
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        applyFromStore(_reaction, () => {
          this.manifest = _mobx_val_0;
          let LList = new licenseList();
          if (
            this.manifest &&
            this.manifest.license &&
            LList[this.manifest.license]
          ) {
            this.licenseName = LList[this.manifest.license].name;
            this.licenseLink = LList[this.manifest.license].link;
            this.licenseImage = LList[this.manifest.license].image;
          } else {
            // reset so an unknown or missing license never keeps a stale
            // previously resolved license rendered on the footer
            this.licenseName = "";
            this.licenseLink = "";
            this.licenseImage = "";
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(
          store.manifest &&
            store.manifest.metadata &&
            store.manifest.metadata.site
            ? store.manifest.metadata.site.updated
            : null,
        );
        const _mobx_val_1 = toJS(
          store.manifest &&
            store.manifest.metadata &&
            store.manifest.metadata.site
            ? store.manifest.metadata.site.created
            : null,
        );
        applyFromStore(_reaction, () => {
          if (_mobx_val_0) {
            this.lastUpdated = new Date(_mobx_val_0 * 1000).toDateString();
          }
          if (_mobx_val_1) {
            this.copyrightYear = new Date(_mobx_val_1 * 1000).getFullYear();
          }
        });
      }),
    );
  }

  disconnectedCallback() {
    // dispose the store reactions so a detached footer stops reacting
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    if (super.disconnectedCallback) {
      super.disconnectedCallback();
    }
  }

  // Lit reactive properties
  static get properties() {
    return {
      ...super.properties,
      title: { type: String },
      thumbnail: { type: String },
      link: { type: String },
      topItems: { type: Array },
    };
  }

  // Lit scoped styles
  static get styles() {
    return [
      super.styles,
      css`
        * {
          box-sizing: border-box;
        }
        .background {
          background-color: #161616;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
        }
        .wrapper {
          height: var(--footer-height, 76px); /* Default height if not set */
          padding: var(--page-padding);
          padding-top: 20px;
          padding-bottom: 20px;
          display: grid;
          grid-template-columns: 1fr auto 1fr; /* Three columns: left, center, right */
          align-items: center;
          width: 100%;
          max-width: var(--max-width);
        }
        p {
          margin: 0;
          font-family: Inter;
          color: var(--ddd-theme-default-white);
          font-size: 0.8rem;
          text-align: center; /* Center-align text inside the grid cell */
          font-weight: 300;
        }
        .item {
          justify-self: start; /* Align left-side text to the start */
          text-align: left; /* Ensure text is left-aligned */
        }
        .center {
          justify-self: center; /* Center-align the copyright text */
        }
        .license {
          justify-self: end; /* Align the license image to the end */
        }
      `,
    ];
  }

  // Lit render the HTML
  render() {
    return html`
      <footer class="background" role="contentinfo">
        <div class="wrapper">
          <p class="item">
            ${this.t.lastUpdatedOn.replace(
              "{date}",
              () => this.lastUpdated ?? "",
            )}
          </p>
          <p class="center">© ${this.copyrightYear}</p>
          ${
            this.licenseLink
              ? html`
                  <div class="license item">
                    <haxcms-in-place
                      address="site:license"
                      .value="${
                        this.manifest && this.manifest.license
                          ? this.manifest.license
                          : ""
                      }"
                      ><a
                        href="${sanitizeURLValue(this.licenseLink, "")}"
                        target="_blank"
                      >
                        <img
                          src="${this.licenseImage}"
                          alt="${this.licenseName}"
                        /> </a
                    ></haxcms-in-place>
                  </div>
                `
              : html``
          }
        </div>
      </footer>
    `;
  }
}

globalThis.customElements.define(
  GlossyPortfolioFooter.tag,
  GlossyPortfolioFooter,
);
