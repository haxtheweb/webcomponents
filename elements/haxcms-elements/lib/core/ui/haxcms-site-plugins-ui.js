/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Site Settings › Plugins (haxtheweb/issues#3506): turn plugins on or off
 * for this site, answer their enable choices and fill in their settings.
 * It is the system Extend screen (app-hax haxcms-system-extend) with
 * scope="site" and the site adapter, so the staging, dependency rules
 * (what a plugin requires turns on with it, what something on depends on
 * can't be turned off, a missing requirement can't be met), the review
 * before saving and each plugin's Configure page are the same everywhere.
 * Every call reaches this site's plugin routes, so a change is for this
 * site only; what the host keeps on, locks or blocks can't be changed here.
 *
 * A plugin can place a region (remix-button's footer button), so the page
 * behind reads its regions again after a save, and a choice of a region the
 * theme doesn't draw is warned about before it.
 *
 * Unsaved changes are reported to the admin dialog like any other
 * section's, so leaving the section asks first.
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { dispatchAdminSectionState } from "../admin/HaxcmsAdminSectionMixin.js";
import { sitePluginsApi } from "../utils/haxcms-site-plugins-api.js";
import { drawnRegions } from "../utils/site-regions.js";
import { store } from "../haxcms-site-store.js";
import "@haxtheweb/app-hax/lib/v2/admin/haxcms-system-extend.js";

export class HAXCMSSitePluginsUI extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-site-plugins-ui";
  }

  static get styles() {
    return [
      css`
        /* lined up with the shell's section header, as other sections are */
        :host {
          display: block;
          box-sizing: border-box;
          padding: var(--ddd-spacing-4, 16px) var(--ddd-spacing-5, 20px);
        }
        .intro {
          margin: 0 0 var(--ddd-spacing-3, 12px);
          font-size: var(--ddd-font-size-4xs, 14px);
          line-height: var(--ddd-lh-150, 1.5);
          color: var(--hax-ui-text-muted, var(--ddd-theme-default-coalyGray));
        }
      `,
    ];
  }

  constructor() {
    super();
    this.t = {
      intro:
        "Turn plugins on or off for this site. Turning one off keeps the content made while it was on.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-site-plugins-ui.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.__api = sitePluginsApi();
    this.__onChanged = () => store.loadRegionRecords(true);
    this.__onDirty = (e) => {
      // the Extend screen draws its own Review and save; the dialog only
      // needs to know there are unsaved changes before it leaves the section
      e.stopPropagation();
      const dirty = !!(e.detail && e.detail.dirty);
      dispatchAdminSectionState(this, {
        dirty,
        changes: [],
        canSave: false,
      });
    };
  }

  connectedCallback() {
    super.connectedCallback();
    // a screen that sent someone here for one plugin
    this.__show = this.__api.takeShown();
    // the theme behind the dialog; with none on screen it is not known
    const drawn = drawnRegions(this);
    this.__drawnRegions = drawn.size || store.themeElement ? drawn : null;
    globalThis.addEventListener("haxcms-plugins-changed", this.__onChanged);
    this.addEventListener("haxcms-extend-dirty", this.__onDirty);
  }

  disconnectedCallback() {
    globalThis.removeEventListener("haxcms-plugins-changed", this.__onChanged);
    this.removeEventListener("haxcms-extend-dirty", this.__onDirty);
    super.disconnectedCallback();
  }

  render() {
    return html`
      <p class="intro">${this.t.intro}</p>
      <haxcms-system-extend
        view="plugins"
        scope="site"
        .api="${this.__api}"
        .drawnRegions="${this.__drawnRegions}"
        .show="${this.__show}"
      ></haxcms-system-extend>
    `;
  }
}

globalThis.customElements.define(HAXCMSSitePluginsUI.tag, HAXCMSSitePluginsUI);
