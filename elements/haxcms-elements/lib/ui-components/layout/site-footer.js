/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/license-element/license-element.js";
import "../../core/micros/haxcms-in-place.js";
import { DDDReducedMotion } from "@haxtheweb/d-d-d/lib/DDDReducedMotion.js";
import { applyFromStore } from "../../core/utils/storeApply.js";
/**
 * `site-footer`
 * `A basic site footer`
 *
 * @demo demo/index.html
 */
class SiteFooter extends LitElement {
  static get styles() {
    return [
      css`
        :host {
          display: block;
          transition: var(--ddd-duration-normal, 0.3s) opacity
            var(--ddd-timing-linear, linear);
          opacity: 1;
        }
        :host([edit-mode]) {
          opacity: var(--ddd-opacity-20, 0.2);
          pointer-events: none;
        }
      `,
      DDDReducedMotion,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "site-footer";
  }
  constructor() {
    super();
    this.__disposer = [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        applyFromStore(_reaction, () => {
          this.manifest = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        applyFromStore(_reaction, () => {
          this.editMode = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.siteTitle);
        applyFromStore(_reaction, () => {
          this.siteTitle = _mobx_val_0;
        });
      }),
    );
  }
  // render function
  render() {
    return html`
      <div class="wrapper">
        ${
          this.manifest
            ? html`
                <haxcms-in-place
                  address="site:license"
                  .value="${this.manifest.license || ""}"
                  ><license-element
                    .title="${this.siteTitle}"
                    .creator="${this.manifest.author}"
                    .source="${this.manifest.domain}"
                    .license="${this.manifest.license}"
                  >
                  </license-element
                ></haxcms-in-place>
              `
            : ``
        }
      </div>
    `;
  }
  static get properties() {
    return {
      siteTitle: {
        type: String,
        attribute: "site-title",
      },
      manifest: {
        type: Object,
      },
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
    };
  }
  disconnectedCallback() {
    // clean up state
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(SiteFooter.tag, SiteFooter);
export { SiteFooter };
