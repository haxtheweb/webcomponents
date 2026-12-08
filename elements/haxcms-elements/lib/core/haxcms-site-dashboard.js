/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
import "@haxtheweb/simple-fields/lib/simple-fields-form.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button.js";
import { HaxUiBaseStyles } from "@haxtheweb/hax-body/lib/hax-ui-styles.js";
import {
  HaxSchematizer,
  HaxElementizer,
} from "@haxtheweb/hax-body-behaviors/lib/HAXFields.js";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { DDDReducedMotion } from "@haxtheweb/d-d-d/lib/DDDReducedMotion.js";

/**
 * `haxcms-site-dashboard`
 * `Off screen dashboard for modifying internal settings to the site`
 *
 * @demo demo/index.html
 */
class HAXCMSSiteDashboard extends I18NMixin(SimpleColors) {
  static get tag() {
    return "haxcms-site-dashboard";
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      save: "Save",
      defaultToFirstPage: "-- default to first page --",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/haxcms-site-dashboard.en.json", import.meta.url)
          .href + "/../",
    });
    this.siteTitle = "";
    this.activeSection = "site";
    this.method = "POST";
    this.loadEndpoint = "";
    this.body = {};
    this.headers = {};
    this.__disposer = [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.siteTitle);
        Promise.resolve().then(() => {
          this.siteTitle = _mobx_val_0;
        });
      }),
    );
  }
  static get styles() {
    return [
      HaxUiBaseStyles,
      css`
        :host {
          z-index: 1;
          display: block;
          border-right: 2px solid #17271f;
          overflow: scroll;
          color: black;
        }
        .buttons {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          display: flex;
        }
        button.hax-modal-btn {
          font-size: var(--ddd-font-size-s);
          padding: var(--ddd-spacing-3) var(--ddd-spacing-5);
          margin: var(--ddd-spacing-2);
          color: white;
          background-color: var(--ddd-theme-default-skyBlue);
          border: 2px solid
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-linkLight)
            );
          border-radius: var(--ddd-radius-sm);
          font-family: var(--ddd-font-navigation);
          cursor: pointer;
          transition: background-color var(--ddd-duration-normal, 0.3s) ease;
        }
        button.hax-modal-btn.cancel {
          background-color: var(--ddd-theme-default-original87Pink);
        }
        button.hax-modal-btn:hover,
        button.hax-modal-btn:focus {
          outline: 2px solid var(--ddd-theme-default-keystoneYellow);
          background-color: var(--ddd-theme-default-nittanyNavy);
        }
        button.hax-modal-btn.cancel:hover,
        button.hax-modal-btn.cancel:focus {
          background-color: var(--ddd-theme-default-error);
        }
        @media screen and (max-width: 600px) {
          button.hax-modal-btn {
            font-size: var(--ddd-font-size-xs);
            padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          }
          #siteform {
            --a11y-tabs-height: auto;
            --a11y-tabs-tab-height: auto;
            --a11y-tabs-overflow: visible;
            --a11y-tabs-overflow-y: visible;
          }
          .buttons {
            position: sticky;
            bottom: 0;
            z-index: 2;
            background-color: light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-coalyGray)
            );
            border-top: var(--ddd-border-size-xs) solid
              light-dark(
                var(--ddd-theme-default-limestoneGray),
                var(--ddd-primary-5)
              );
          }
          .fields-wrapper {
            padding-bottom: var(--ddd-spacing-2);
          }
        }
        button {
          background-color: white;
          color: black;
        }
        .fields-wrapper {
          height: auto;
          background-color: white;
        }
        #siteform {
          --a11y-tabs-height: 65vh;
          --a11y-tabs-tab-height: 60vh;
          --primary-color: var(--haxcms-color, #000000);
          --paper-input-container-focus-color: var(--haxcms-color, #000000);
          --a11y-tabs-color: var(--haxcms-color, #000000);
          --a11y-tabs-focus-color: var(--haxcms-color, #000000);
          color: var(--hax-ui-color);
          --simple-fields-color: var(--hax-ui-color);
        }
      `,
      DDDReducedMotion,
    ];
  }
  // render function
  render() {
    return html`
      <div class="fields-wrapper">
        <simple-fields-form
          id="siteform"
          .headers="${this.headers}"
          .body="${this.body}"
          .schematizer="${HaxSchematizer}"
          .elementizer="${HaxElementizer}"
          load-endpoint="${this.loadEndpoint}"
          @simple-fields-form-data-loaded="${this.fieldDataLoaded}"
          method="${this.method}"
        ></simple-fields-form>
      </div>
      <div class="buttons">
        <button class="hax-modal-btn" @click="${this._saveSiteFieldsTap}">
          ${this.t.save}
        </button>
      </div>
    `;
  }
  static get properties() {
    return {
      ...super.properties,
      loadEndpoint: {
        type: String,
        attribute: "load-endpoint",
      },
      headers: {
        type: Object,
      },
      body: {
        type: Object,
      },
      /**
       * Allow method to be overridden, useful in local testing
       */
      method: {
        type: String,
      },
      /**
       * JSON Web token, it'll come from a global call if it's available
       */
      jwt: {
        type: String,
      },
      /**
       * Publishing end point, this has CDN implications so show message
       */
      publishing: {
        type: Boolean,
      },
      siteTitle: {
        type: String,
      },
      activeSection: {
        type: String,
        attribute: "active-section",
      },
    };
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("activeSection")) {
      this._activateSettingsSection();
    }
  }
  /**
   * Detached life cycle
   */
  disconnectedCallback() {
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    this.__disposer = [];
    super.disconnectedCallback();
  }
  fieldDataLoaded() {
    const itemManifest = store.getManifestItems(true);
    let items = [];
    itemManifest.forEach((el) => {
      if (el.id != this.itemId) {
        // calculate -- depth so it looks like a tree
        let itemBuilder = el;
        // walk back through parent tree
        let distance = "- ";
        while (itemBuilder && itemBuilder.parent != null) {
          itemBuilder = itemManifest.find((i) => i.id == itemBuilder.parent);
          // double check structure is sound
          if (itemBuilder) {
            distance = "--" + distance;
          }
        }
        items.push({
          text: distance + el.title,
          value: el.id,
        });
      }
    });
    requestAnimationFrame(() => {
      const fields = this.shadowRoot.querySelector("#siteform").fields;
      // loop through and set itemsList dynamically
      // the region pickers are retired (haxtheweb/issues#3408); a backend
      // from before that still sends them
      fields
        .find((item) => item.property === "manifest")
        ?.properties.find((item2) => item2.property === "theme")
        ?.properties.find((item3) => item3.property === "regions")
        ?.properties.map((item4) => {
          // shouldn't be possible otherwise but verify this is an array
          if (item4.inputMethod === "array") {
            item4.properties[0].itemsList = items;
          }
        });

      // Handle homepage field - find the homepage field in site properties
      const siteProperties = fields
        .find((item) => item.property === "manifest")
        .properties.find((item2) => item2.property === "site");

      if (siteProperties && siteProperties.properties) {
        const homepageField = siteProperties.properties.find(
          (item) => item.property === "manifest-metadata-site-homePageId",
        );
        if (homepageField) {
          // Convert itemsList format to options format for select field
          const options = {
            "": this.t.defaultToFirstPage,
          };
          items.forEach((item) => {
            options[item.value] = item.text;
          });
          homepageField.options = options;
        }
      }

      setTimeout(() => {
        this.shadowRoot.querySelector("#siteform").fields = [...fields];
        requestAnimationFrame(() => {
          this.shadowRoot.querySelector("#siteform").requestUpdate();
          this._activateSettingsSection();
        });
      }, 0);
    });
  }
  _activateSettingsSection() {
    const sectionMap = {
      site: "manifest/site",
      theme: "manifest/theme",
      seo: "manifest/seo",
      author: "manifest/author",
    };
    const activePath = sectionMap[this.activeSection] || sectionMap.site;
    let tries = 0;
    const applyActivePath = () => {
      const siteForm = this.shadowRoot.querySelector("#siteform");
      if (
        siteForm &&
        siteForm.shadowRoot &&
        siteForm.shadowRoot.querySelector("#sf")
      ) {
        const sf = siteForm.shadowRoot.querySelector("#sf");
        if (sf && sf.setActivePath) {
          sf.setActivePath(activePath);
          return;
        }
      }
      tries++;
      if (tries < 15) {
        setTimeout(() => {
          applyActivePath();
        }, 100);
      }
    };
    applyActivePath();
  }
  generateRequest() {
    this.shadowRoot.querySelector("#siteform").loadData();
  }
  /**
   * Save the fields as we get tapped
   */
  _saveSiteFieldsTap(_e) {
    store.playSound("click");
    // fire event with details for saving
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-site-data", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: this.shadowRoot.querySelector("#siteform").submit(),
      }),
    );
    setTimeout(() => {
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }, 0);
  }
}
globalThis.customElements.define(HAXCMSSiteDashboard.tag, HAXCMSSiteDashboard);
export { HAXCMSSiteDashboard };
