/**
 * Copyright 2025 The Pennsylvania State University
 * Copyright 2025 btopro
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html, nothing } from "lit";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/magic/site-collection-list.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-breadcrumb.js";
import "@haxtheweb/simple-cta/simple-cta.js";
import {
  DDDVariables,
  DDDPaletteStyles,
} from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/scroll-button/scroll-button.js";
import { licenseList } from "@haxtheweb/license-element/license-element.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

/**
 * @title Journey
 * `JourneyTheme based on HAXCMS theming ecosystem`
 * @haxcms-theme-priority -1
 *
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSLitElementTheme - A class that provides correct baseline wiring to build a new theme that HAX can use
 *
 * @documentation - see HAX docs to learn more about theming
 *  - Custom theme development - https://haxtheweb.org/documentation/developers/haxsite/custom-theme-development
 *  - Theme Blocks - https://haxtheweb.org/documentation/developers/theme-blocks
 *  - DDD - https://haxtheweb.org/documentation/ddd
 *  - Data Store - https://haxtheweb.org/documentation/developers/haxsite/data-store
 * @haxcms-theme-category Website, Portfolio, Resume
 * @haxcms-theme-layout Single column
 * @element journey-theme
 */
class JourneyTheme extends HAXCMSLitElementTheme {
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "journey-theme";
  }

  // set defaults or tie into the store
  constructor() {
    super();
    this._inPlaceDrafts = {};
    // an icon or banner being picked in place is drawn before it is saved
    this.addEventListener("haxcms-in-place-draft", (e) =>
      this._onInPlaceDraft(e),
    );

    const storedPalette = UserScaffoldInstance
      ? UserScaffoldInstance.readMemory("HAXCMSSitePalette")
      : null;
    this.dataPalette =
      storedPalette === "" || storedPalette === null ? 11 : storedPalette;
    this._items = [];
    this.location = null;
    this.activeItem = {};
    this.ancestorItem = {};
    this.basePath = null;
    this.manifest = {};
    this.__disposer = this.__disposer || [];
    this.t = {
      readMore: "Read more",
      home: "Home",
      skipToContent: "Skip to content",
      changeTheme: "Change theme",
      siteSections: "Site sections",
      pageOfTotal: "Page {current} of {total}",
      siteGenerated: "Site generated: {date}",
      licenseGraphic: "{license} graphic",
      addBanner: "Add a banner",
      addBannerHint: "Double-click, or drop an image here",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/journey-theme.en.json", import.meta.url).href +
        "/../",
    });
    try {
      this.basePath = globalThis.document.querySelector("base").href;
    } catch {
      this.basePath = globalThis.location.origin;
    }

    // support for custom rendering of route html
    this.HAXSiteCustomRenderRoutes = {
      "x/displays/tags": {
        items: this.HAXSiteRenderXTagsItems,
      },
    };

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          this.manifest = _mobx_val_0;
          if (
            this.manifest &&
            this.manifest.metadata &&
            this.manifest.metadata.site
          ) {
            this.lastUpdated = new Date(
              this.manifest.metadata.site.updated * 1000,
            ).toDateString();
            this.copyrightYear = new Date(
              this.manifest.metadata.site.created * 1000,
            ).getFullYear();
          }
          let LList = new licenseList();
          if (
            this.manifest &&
            this.manifest.license &&
            LList[this.manifest.license]
          ) {
            this.licenseName = LList[this.manifest.license].name;
            this.licenseLink = LList[this.manifest.license].link;
            this.licenseImage = LList[this.manifest.license].image;
          }
          this._items = this.getItemChildren(null);
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeItem);
        Promise.resolve().then(() => {
          this.activeItem = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.ancestorItem);
        Promise.resolve().then(() => {
          this.ancestorItem = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.location);
        Promise.resolve().then(() => {
          let location = _mobx_val_0;
          this.location = location;
        });
      }),
    );
    // gets current a total page count
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.pageCounter);
        Promise.resolve().then(() => {
          const counter = _mobx_val_0;
          this.pageCurrent = counter.current;
          this.pageTotal = counter.total;
        });
      }),
    );
  }

  /**
   * The home route shows the home page's body above the timeline of stops
   * (nothing, when the home page has no content), the same in and out of
   * edit mode, so Edit on the home route edits what is on screen.
   */
  get _showListing() {
    return !!(this.location && this.location.route.name === "home");
  }

  /**
   * Any other route. Neither is true before the route is known (a page the
   * server draws): the theme then draws neither the timeline nor a page
   * body, so the page does not move when the route arrives.
   */
  get _showPage() {
    return !!(this.location && this.location.route.name !== "home");
  }

  /**
   * Whether the home page has a body to show: read from what is in the light
   * DOM rather than the store's content, which arrives after a server-drawn
   * page's body is already on screen (hiding it until then moved the page).
   */
  get _hasBody() {
    return Array.from(this.childNodes).some(
      (node) =>
        (node.nodeType === 1 &&
          node.localName !== "script" &&
          node.localName !== "style" &&
          node.localName !== "template") ||
        (node.nodeType === 3 && node.textContent.trim() !== ""),
    );
  }

  _bodyChanged() {
    this.requestUpdate();
  }

  /**
   * The timeline's own album disc is drawn to fill its circle; any other
   * icon (a site or page icon someone picked) gets room inside the circle
   * so its corners are not cut off.
   */
  _iconClass(icon) {
    return icon && icon !== "av:album" ? "picked-icon" : "";
  }

  /** the site icon lives in theme.variables (older sites: metadata.icon) */
  get _siteIcon() {
    const drafts = this._inPlaceDrafts || {};
    if (drafts["site:icon"]) {
      return drafts["site:icon"];
    }
    const m = this.manifest && this.manifest.metadata;
    if (m && m.theme && m.theme.variables && m.theme.variables.icon) {
      return m.theme.variables.icon;
    }
    return m && m.icon ? m.icon : "av:album";
  }

  /**
   * Values someone is picking in an in-place field (an icon, a banner),
   * drawn before they are saved; keyed by address
   */
  _onInPlaceDraft(e) {
    const d = e && e.detail ? e.detail : {};
    const drafts = Object.assign({}, this._inPlaceDrafts || {});
    if (d.value === null || typeof d.value === "undefined") {
      delete drafts[d.address];
    } else {
      drafts[d.address] = d.value;
    }
    this._inPlaceDrafts = drafts;
  }

  _draft(address, saved) {
    const drafts = this._inPlaceDrafts || {};
    return Object.prototype.hasOwnProperty.call(drafts, address)
      ? drafts[address]
      : saved;
  }

  /** logged in and not editing: values are changed where they are drawn */
  get _editsInPlace() {
    return !!this.isLoggedIn && !this.editMode;
  }

  /**
   * The site banner (Appearance > Branding: theme.variables image, imageAlt,
   * imageLink). While it is being picked the pick is drawn instead.
   */
  get _bannerSaved() {
    const m = this.manifest && this.manifest.metadata;
    const v = m && m.theme && m.theme.variables ? m.theme.variables : {};
    return {
      image: v.image || "",
      alt: v.imageAlt || "",
      link: v.imageLink || "",
    };
  }

  get _bannerImage() {
    return this._draft("site:image", this._bannerSaved.image);
  }

  _renderBanner() {
    const banner = this._bannerSaved;
    const image = this._bannerImage;
    if (!image) {
      // no banner yet: someone who can set one gets a band to set it from
      return this._editsInPlace
        ? html`<div class="site-banner empty" part="banner">
            <haxcms-in-place address="site:image" .value="${""}" .alt="${""}"
              ><span class="banner-add"
                ><simple-icon-lite icon="image:add-a-photo"></simple-icon-lite
                ><span class="banner-add-text"
                  ><strong>${this.t.addBanner}</strong
                  ><span>${this.t.addBannerHint}</span></span
                ></span
              ></haxcms-in-place
            >
          </div>`
        : ``;
    }
    const img = html`<img
      src="${image}"
      alt="${banner.link && !banner.alt ? this.manifest.title : banner.alt}"
      decoding="async"
      fetchpriority="high"
    />`;
    // a linked banner is a link only for visitors; an editor points at it
    // to change it
    return html`<div class="site-banner" part="banner">
      <haxcms-in-place
        address="site:image"
        .value="${banner.image}"
        .alt="${banner.alt}"
        >${
          banner.link && !this._editsInPlace
            ? html`<a href="${banner.link}">${img}</a>`
            : img
        }</haxcms-in-place
      >
    </div>`;
  }

  get _siteIconSaved() {
    const m = this.manifest && this.manifest.metadata;
    if (m && m.theme && m.theme.variables && m.theme.variables.icon) {
      return m.theme.variables.icon;
    }
    return m && m.icon ? m.icon : "";
  }

  getItemChildren(itemId) {
    if (this.manifest && this.manifest.items) {
      return this.manifest.items.filter((item) => item.parent === itemId);
    }
  }

  updated(changedProperties) {
    super.updated(changedProperties);
    if (changedProperties.has("dataPalette")) {
      UserScaffoldInstance.writeMemory(
        "HAXCMSSitePalette",
        this.dataPalette,
        "long",
      );
    }
  }

  static get properties() {
    return {
      ...super.properties,
      _items: { type: Array },
      _inPlaceDrafts: { type: Object, attribute: false },
      activeItem: { type: Object },
      ancestorItem: { type: Object },
      location: { type: Object },
      basePath: { type: String },
      dataPalette: { type: Number, reflect: true, attribute: "data-palette" },
      licenseName: { type: String },
      licenseLink: { type: String },
      licenseImage: { type: String },
      lastUpdated: { type: String },
      copyrightYear: { type: Number },
      pageCurrent: { type: Number },
      pageTotal: { type: Number },
    };
  }

  // custom rendering of the x/displays/tags route
  // node is site-tags-route reference
  HAXSiteRenderXTagsItems(items) {
    return html`
      <div>
        ${items.map(
          (item) =>
            html` <a
              href="${item.slug}"
              part="child-page-link"
              class="child-page-link"
              >${
                item.metadata.image
                  ? html`<img
                      src="${item.metadata.image}"
                      loading="lazy"
                      decoding="async"
                      part="child-page-link-img"
                      fetchpriority="low"
                      alt="${item.title}"
                    />`
                  : html`<img
                      part="child-page-link-img"
                      loading="lazy"
                      decoding="async"
                      fetchpriority="low"
                      src="${
                        store.manifest &&
                        store.manifest.metadata &&
                        store.manifest.metadata.author
                          ? store.manifest.metadata.author.image
                          : ""
                      }"
                      alt="${
                        store.manifest &&
                        store.manifest.metadata &&
                        store.manifest.metadata.author
                          ? store.manifest.metadata.author.name
                          : ""
                      }"
                    />`
              }
              ${item.title}
            </a>`,
        )}
      </div>
    `;
  }

  // allows for global styles to be set against the entire document
  // you can also use this to cascade styles down to the theme
  // but the more common reason is to influence the body or other things
  // put into the global index.html context by the system itself
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("journey-theme", "start"),
      css`
        :root {
          color-scheme: light dark;
          --haxcms-site-theme-low-tone: var(--ddd-theme-default-white);
          --haxcms-site-theme-high-tone: var(--ddd-theme-default-coalyGray);
          --color: light-dark(
            var(--haxcms-site-theme-high-tone),
            var(--haxcms-site-theme-low-tone)
          );
          --bg: light-dark(
            var(--haxcms-site-theme-low-tone),
            var(--haxcms-site-theme-high-tone)
          );
        }
        body {
          padding: var(--ddd-spacing-0);
          margin: var(--ddd-spacing-0);
          background-color: var(--haxcms-site-theme-low-tone);
        }
        site-tags-route::part(child-pages-container) {
          display: block;
          margin-bottom: var(--ddd-spacing-6);
        }
        site-tags-route::part(child-page-link) {
          display: inline-block;
          width: var(--ddd-spacing-20);
          height: var(--ddd-spacing-20);
          line-height: normal;
          margin: var(--ddd-spacing-4);
        }
        site-tags-route::part(child-page-link-img) {
          width: var(--ddd-spacing-20);
          height: var(--ddd-spacing-20);
          border: 4px solid var(--ddd-palette-2);
          transition: var(--haxcms-site-transition);
        }
        site-tags-route::part(child-page-link-img):hover,
        site-tags-route::part(child-page-link-img):focus-within {
          border-radius: 50%;
          transform: scale(1.1);
        }
        body.dark-mode {
          background-color: var(--haxcms-site-theme-high-tone);
          color: var(--haxcms-site-theme-low-tone);
          --color: light-dark(
            var(--haxcms-site-theme-high-tone),
            var(--haxcms-site-theme-low-tone)
          );
          --bg: light-dark(
            var(--haxcms-site-theme-low-tone),
            var(--haxcms-site-theme-high-tone)
          );
        }
        @media (prefers-color-scheme: dark) {
          body {
            background-color: var(--haxcms-site-theme-high-tone);
            color: var(--haxcms-site-theme-low-tone);
            --color: light-dark(
              var(--haxcms-site-theme-high-tone),
              var(--haxcms-site-theme-low-tone)
            );
            --bg: light-dark(
              var(--haxcms-site-theme-low-tone),
              var(--haxcms-site-theme-high-tone)
            );
          }
        }
      `,
    ];
  }

  //styles function
  static get styles() {
    return [
      DDDVariables,
      DDDPaletteStyles,
      super.styles,
      DDDReadingSurface,
      css`
        /* the timeline's center line. Drawn here, not in the page level
           sheet: edit mode copies that sheet onto hax-body, which drew a
           second line through the content being edited */
        :host::before {
          height: 100vh;
          content: "";
          transition: var(--haxcms-site-transition);
          border-left: 8px dashed var(--ddd-palette-2);
          position: fixed;
          top: 0;
          bottom: 0;
          left: 50%;
          margin: 0 auto;
          z-index: -1;
        }
        @media (max-width: 800px) {
          :host::before {
            display: none;
          }
        }
        /* reading pass adjustments for this theme */
        .ddd-reading {
          --ddd-theme-measure: var(--ddd-content-width-md);
        }
        #slot {
          padding-block-start: var(--ddd-spacing-8);
        }

        /* nothing moves with prefers-reduced-motion */
        @media (prefers-reduced-motion: reduce) {
          :host,
          :host::before,
          :host::after,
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
      css`
        :host {
          scroll-behavior: auto;
          display: block;
          padding: var(--ddd-spacing-0);
          margin: var(--ddd-spacing-0);
          --haxcms-site-transition: 0.3s all ease-in-out;

          --ddd-palette-1: var(--ddd-palette-color-1, default);
          --ddd-palette-2: var(--ddd-palette-color-6, default);
          /* text on the two palette fills: the palette's own paired text
             color, which DDD keeps at WCAG AA on its fill in every palette */
          --journey-on-palette-1: var(
            --ddd-palette-text-color-1,
            var(--haxcms-site-theme-low-tone)
          );
          --journey-on-palette-2: var(
            --ddd-palette-text-color-6,
            var(--haxcms-site-theme-low-tone)
          );
        }

        :host([edit-mode]) {
          margin: var(
            --hax-tray-element-align-margin,
            0 0 0
              calc(var(--hax-tray-width) - var(--hax-tray-menubar-min-width))
          );
          transition: margin var(--ddd-duration-slow, 0.6s) ease-in-out;
        }

        :host([edit-mode][tray-status="collapsed"]) {
          margin: 0;
        }
        @media (max-width: 800px) {
          :host([edit-mode]) {
            margin: 0;
          }
        }

        header {
          display: flex;
          text-align: center;
          justify-content: center;
          align-items: center;
          color: var(--journey-on-palette-1);
          background-color: var(--ddd-palette-1);
          height: 50vh;
          overflow: hidden;
          padding: var(--ddd-spacing-10);
          z-index: 1;
          transition: var(--haxcms-site-transition);
        }
        /* the site banner: full width across the top, above the hero (text
           never sits on the image, so it needs no contrast guarantee) */
        .site-banner {
          display: block;
          width: 100%;
          height: clamp(160px, 32vh, 420px);
          background-color: var(--ddd-palette-1);
          overflow: hidden;
        }
        .site-banner a {
          display: block;
          height: 100%;
        }
        .site-banner img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        /* with a banner above it the hero sizes to its text */
        header.has-banner {
          height: auto;
          min-height: 0;
        }
        /* the palette picker stays in the hero's corner, not on the banner */
        header {
          position: relative;
        }
        /* the icon button's own fill (::part(button)) is the white low tone,
           so the glyph takes the palette's link color made for light */
        .theme-picker {
          z-index: 1;
          color: var(--ddd-palette-link-on-light, var(--ddd-palette-2));
          background-color: var(--ddd-palette-1);
          padding: var(--ddd-spacing-1);
          --simple-icon-width: var(--ddd-spacing-8);
          --simple-icon-height: var(--ddd-spacing-8);
        }
        header .theme-picker {
          position: absolute;
          color: var(--ddd-palette-link-on-light, var(--ddd-palette-1));
          background-color: var(--ddd-palette-2);
          right: var(--ddd-spacing-2);
          top: var(--ddd-spacing-2);
        }
        .lower-header-box {
          background-color: var(--ddd-palette-2);
          transition: var(--haxcms-site-transition);
          height: auto;
          min-height: var(--ddd-spacing-12);
          padding: var(--ddd-spacing-4) var(--ddd-spacing-6);
          display: flex;
          justify-content: center;
          z-index: 1;
          position: relative;
          overflow-x: auto;
          overflow-y: hidden;
          max-width: 100%;
          scrollbar-width: thin;
          -webkit-overflow-scrolling: touch;
        }
        .lower-header-box.not-home {
          justify-content: flex-start;
        }
        .lower-header-box .article-link-icon.top {
          flex: 0 0 auto;
        }
        /* holds the strip and its tooltips, which sit outside the strip so
           its sideways scrolling cannot clip them */
        .lower-header {
          position: relative;
          z-index: 1;
        }
        /* a picked icon fits inside its circle: the circle's inscribed
           square is about 70% of it */
        simple-icon-button-lite.picked-icon {
          --simple-icon-button-padding: var(--ddd-spacing-2);
        }

        .author a {
          color: inherit;
          text-decoration: none;
        }
        footer .author .spacing {
          display: flex;
          justify-content: space-evenly;
          align-items: center;
        }
        footer .author {
          --component-color: var(
            --lowContrast-override,
            var(--journey-on-palette-2)
          );
          color: var(--component-color);
        }
        footer .author .h1 {
          font-size: var(--ddd-font-size-m);
          margin: 0;
          padding: 0;
        }
        footer .author .h2 {
          font-size: var(--ddd-font-size-s);
          margin: 0;
          padding: 0;
        }
        .author-image {
          border-radius: 50%;
          width: 15vw;
          height: 15vw;
          border: 4px solid var(--ddd-palette-2);
        }
        .author-image:hover,
        .author-image:focus-within {
          transition: var(--haxcms-site-transition);
          transform: scale(1.1);
        }
        footer .author-image {
          width: 5vw;
          height: 5vw;
          border: 4px solid var(--ddd-palette-1);
        }
        /* a long one-word title (a site's machine name) wraps rather than
           running off a phone screen */
        header h1,
        header .site-title-heading {
          overflow-wrap: anywhere;
        }
        header h1 {
          font-size: var(--ddd-font-size-4xl);
        }

        header h2 {
          font-size: var(--ddd-font-size-xl);
        }

        header .site-title-heading {
          font-size: var(--ddd-font-size-4xl);
          font-weight: bold;
          margin: 0.67em 0;
        }

        header .site-description {
          font-size: var(--ddd-font-size-xl);
          font-weight: bold;
          margin: 0.83em 0;
        }

        article {
          display: block;
        }
        .articles article {
          display: flex;
        }
        simple-icon-button-lite {
          --simple-icon-width: var(--ddd-spacing-12);
          --simple-icon-height: var(--ddd-spacing-12);
          padding: 0;
          border-radius: 50%;
        }
        simple-tooltip {
          --simple-tooltip-font-size: var(
            --page-section-tooltip-font-size,
            var(--ddd-font-size-s, 16px)
          );
          --simple-tooltip-background: var(
            --page-section-tooltip-background,
            #000000
          );
          --simple-tooltip-opacity: var(--page-section-tooltip-opacity, 0.8);
          --simple-tooltip-text-color: var(
            --page-section-tooltip-text-color,
            var(--haxcms-site-theme-low-tone)
          );
          --simple-tooltip-delay-in: var(--page-section-tooltip-delay-in, 300);
          --simple-tooltip-delay-out: var(--page-section-tooltip-delay-out, 0);
          --simple-tooltip-duration-in: var(
            --page-section-tooltip-duration-in,
            300
          );
          --simple-tooltip-duration-out: var(
            --page-section-tooltip-duration-out,
            0
          );
        }
        scroll-button {
          --scroll-button-color: var(--journey-on-palette-1);
          --scroll-button-background-color: var(--ddd-palette-1);
          --simple-icon-width: var(--ddd-spacing-8);
          --simple-icon-height: var(--ddd-spacing-8);
        }
        /* icons on the palette-2 button fill take its paired text color; on
           the white buttons (home, the article list) the palette's link
           color made for a light surface, in both schemes */
        .article-link-icon.top {
          color: var(--journey-on-palette-2);
          margin: 0 var(--ddd-spacing-3);
          padding-left: 4px;
        }
        .article-link-icon.top:not(.active)
          simple-icon-button-lite::part(button):hover,
        .article-link-icon.top:not(.active)
          simple-icon-button-lite::part(button):focus-within {
          transition: var(--haxcms-site-transition);
          transform: scale(1.05);
          background-color: var(--ddd-theme-default-white);
          opacity: 1;
        }

        .article-link-icon.top::before {
          transition: var(--haxcms-site-transition);
          border-top: 4px dashed var(--haxcms-site-theme-low-tone);
          content: "";
          display: block;
          width: 80px;
          position: absolute;
          margin-top: 22px;
        }
        /* the last stop has no line after it (the home stop sits in its
           in-place field, so it is the last stop when it is alone) */
        .lower-header-box > .article-link-icon.top:last-child::before,
        .lower-header-box
          > haxcms-in-place:last-child
          .article-link-icon.top::before {
          display: none;
        }
        .article-link-icon.top simple-icon-button-lite::part(button) {
          background-color: var(--ddd-palette-2);
          transition: var(--haxcms-site-transition);
        }
        .home .article-link-icon.top simple-icon-button-lite::part(button) {
          background-color: var(--ddd-theme-default-white);
        }
        .home .article-link-icon.top {
          color: var(--ddd-palette-link-on-light, var(--ddd-palette-1));
        }
        .article-link-icon.active simple-icon-button-lite.article {
          color: var(--haxcms-site-theme-low-tone);
        }
        .article-link-icon.active simple-icon-button-lite::part(button) {
          background-color: var(--ddd-primary-4);
        }
        a {
          display: block;
        }
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }

        simple-icon-button-lite.article {
          color: var(--ddd-palette-link-on-light, var(--ddd-palette-1));
        }
        simple-icon-button-lite::part(button) {
          height: auto;
          background-color: var(--haxcms-site-theme-low-tone);
        }
        .even .article-link-icon {
          margin-left: -20px;
        }
        .odd .article-link-icon {
          margin-right: -28px;
        }

        .even {
          margin-left: 50%;
        }
        .articles a.article-link-icon {
          display: flex;
          width: 48px;
          vertical-align: middle;
          align-content: flex-end;
        }
        .odd {
          margin-right: 50%;
          flex-direction: row-reverse;
          text-align: right;
        }
        .article-wrap {
          padding: var(--ddd-spacing-10);
        }
        .article-wrap h3 {
          font-size: var(--ddd-font-size-xl);
          margin-top: 0;
        }
        .article-wrap p {
          font-size: var(--ddd-font-size-s);
          margin-left: var(--ddd-spacing-4);
          min-width: 200px;
          display: flex;
          line-height: normal;
          font-family: var(--ddd-font-secondary);
        }
        .child-pages-container {
          display: block;
          margin-bottom: var(--ddd-spacing-6);
        }
        .child-page-link {
          display: inline-block;
          width: var(--ddd-spacing-20);
          height: var(--ddd-spacing-20);
          line-height: normal;
          margin: var(--ddd-spacing-4);
        }
        /* logged in: the avatar's wrapper takes the link's margin, so its
           outline and pencil sit on the image */
        .child-pages-container haxcms-in-place[available] {
          margin: var(--ddd-spacing-4);
        }
        .child-pages-container haxcms-in-place[available] > .child-page-link {
          display: block;
          margin: 0;
        }
        .child-page-link img {
          width: var(--ddd-spacing-20);
          height: var(--ddd-spacing-20);
          border: 4px solid var(--ddd-palette-2);
          transition: var(--haxcms-site-transition);
        }
        .child-page-link img:hover,
        .child-page-link:focus-within img {
          border-radius: 50%;
          transform: scale(1.1);
        }
        .odd .article-wrap p {
          margin-right: var(--ddd-spacing-4);
          justify-content: right;
          min-height: var(--ddd-spacing-10);
        }
        .even .article-wrap p {
          margin-left: var(--ddd-spacing-4);
        }
        /* each "Read more" says which article it opens (WCAG 2.4.4) */
        .visually-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
        .article-wrap simple-cta {
          margin-top: var(--ddd-spacing-4);
          --component-background-color: var(--ddd-palette-2);
          --component-color: var(
            --lowContrast-override,
            var(--journey-on-palette-2)
          );
        }
        .article-wrap simple-cta:hover,
        .article-wrap simple-cta:focus-visible {
          --component-color: var(
            --lowContrast-override,
            var(--journey-on-palette-1)
          );
          --component-background-color: var(--ddd-palette-1);
        }
        main {
          padding: var(--ddd-spacing-10);
        }
        footer {
          display: block;
          padding: var(--ddd-spacing-10);
          background-color: var(--ddd-palette-2);
          color: var(--journey-on-palette-2);
          min-height: var(--ddd-spacing-5);
          transition: var(--haxcms-site-transition);
        }

        site-collection-list {
          max-width: 70vw;
          margin: 0 auto;
        }

        main.not-home {
          background-color: var(--bg);
          padding: var(--ddd-spacing-15);
          max-width: 960px;
          margin: 0 auto;
          min-height: 70vh;
        }
        /* a stop's icon field hugs the icon, not the whole card */
        .articles article > haxcms-in-place[available] {
          align-self: flex-start;
          border-radius: 50%;
        }
        /* the banner's in-place field fills the banner */
        .site-banner haxcms-in-place[available] {
          display: block;
          height: 100%;
        }
        /* no banner yet: a slim band, for editors only, that says one can
           be added; its pencil opens the same banner panel */
        .site-banner.empty {
          height: auto;
          overflow: visible;
          padding: var(--ddd-spacing-2);
          color: var(--journey-on-palette-1);
          background-color: var(--ddd-palette-1);
          box-sizing: border-box;
        }
        .banner-add {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-12);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-bold);
          border: var(--ddd-border-sm);
          border-style: dashed;
          border-radius: var(--ddd-radius-sm);
          /* a double click opens it; it must not select the words */
          user-select: none;
        }
        .banner-add-text {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          justify-content: center;
          column-gap: var(--ddd-spacing-2);
        }
        .banner-add-text span {
          font-weight: var(--ddd-font-weight-regular);
        }
        /* the home page's own body, above the timeline */
        article.home {
          /* above the fixed center line, in and out of edit mode */
          position: relative;
          z-index: 1;
          background-color: var(--bg);
          max-width: 960px;
          margin: 0 auto;
          padding: var(--ddd-spacing-10) var(--ddd-spacing-15) 0;
        }
        article.home #slot {
          padding-block-start: 0;
        }
        /* no content on the home page: no section (edit mode keeps it so
           there is a place to add some) */
        :host(:not([edit-mode])) article.home.empty {
          display: none;
        }
        @media screen and (max-width: 800px) {
          article.home {
            padding: var(--ddd-spacing-6) var(--ddd-spacing-4) 0;
          }
        }
        .home simple-icon-button-lite::part(button):hover,
        .home simple-icon-button-lite::part(button):focus-within {
          transition: var(--haxcms-site-transition);
          transform: scale(1.05);
          background-color: var(--ddd-theme-default-white);
          opacity: 1;
        }
        site-active-title {
          line-height: normal;
        }
        site-breadcrumb {
          display: flex;
          min-height: 20px;
          --site-breadcrumb-color: var(--color);
          --site-breadcrumb-last-color: var(--color);
          --site-breadcrumb-separator-color: var(--ddd-palette-2);
          --site-breadcrumb-margin: 0 0 var(--ddd-spacing-1) 2px;
          --site-breadcrumb-separator-color: var(--ddd-palette-1);
          --site-breadcrumb-color-hover: var(--ddd-palette-1);
          --site-breadcrumb-decoration-color-hover: var(--ddd-palette-2);
        }
        :host([site-theme=""]) site-breadcrumb {
          --site-breadcrumb-color-hover: var(--ddd-palette-2);
          --site-breadcrumb-decoration-color-hover: var(--ddd-palette-1);
          --site-breadcrumb-separator-color: var(--ddd-palette-2);
        }
        site-active-title h1 {
          font-size: var(--ddd-font-size-4xl);
          margin: 0;
        }
        main.home .articles article:last-of-type {
          border-bottom: none;
        }

        /* reflow at 320px wide without sideways scrolling (WCAG 1.4.10):
           the text column is a flex item, so let it shrink below its
           longest word and break long words instead of widening the row */
        .article-wrap {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        @media (max-width: 800px) {
          header {
            height: unset;
            padding: var(--ddd-spacing-5);
          }
          .lower-header-box {
            padding: var(--ddd-spacing-2);
            justify-content: flex-start;
          }
          .article-link-icon.top {
            margin: 0 var(--ddd-spacing-2);
          }
          .article-link-icon.top::before {
            width: var(--ddd-spacing-10);
          }
          header h1,
          header .site-title-heading {
            font-size: var(--ddd-font-size-xl);
          }
          header h2,
          header .site-description {
            font-size: var(--ddd-font-size-s);
          }
          main {
            padding: var(--ddd-spacing-0);
          }
          main.not-home {
            padding: var(--ddd-spacing-5);
          }
          main.not-home article {
            border-bottom: none;
          }
          article {
            padding: var(--ddd-spacing-5);
            font-size: var(--ddd-font-size-3xs);
            border-bottom: 4px dashed var(--ddd-palette-2);
          }
          site-active-title h1 {
            font-size: var(--ddd-font-size-xl);
          }
          .even {
            margin-left: unset;
          }
          .odd {
            margin-right: unset;
            text-align: unset;
          }
          .odd .article-wrap p {
            margin-right: 0;
            margin-left: 0;
            justify-content: unset;
          }
          .even .article-wrap p {
            margin-right: 0;
            margin-left: 0;
          }
          /* the stop's icon is not drawn on a phone: hide its link with it,
             or an empty, nameless link stays in the page (the card's Read
             more link goes to the same page) */
          .articles a.article-link-icon,
          .articles article > haxcms-in-place {
            display: none;
          }
          .article-wrap simple-cta {
            margin-top: var(--ddd-spacing-2);
          }
          .article-wrap {
            padding: var(--ddd-spacing-5);
          }
          /* the icon link no longer hangs outside its row */
          .even .article-link-icon,
          .odd .article-link-icon {
            margin-left: 0;
            margin-right: 0;
          }
          .even .article-wrap p {
            margin-left: unset;
          }
          .article-wrap p {
            min-width: unset;
            max-width: unset;
            font-size: var(--ddd-font-size-s);
          }
          footer .author .h1 {
            display: none;
          }
          footer .author .h2 {
            display: none;
          }
        }
      `,
    ];
  }

  firstUpdated(changedProperties) {
    super.firstUpdated(changedProperties);
    this.HAXCMSThemeSettings.autoScroll = true;
    this.HAXCMSThemeSettings.scrollTarget =
      this.shadowRoot.querySelector(".lower-header-box");
    this.HAXCMSThemeSettings.scrollSettings = {
      behavior: "instant",
      block: "start",
      inline: "start",
    };
    globalThis.AbsolutePositionStateManager.requestAvailability().scrollTarget =
      this.HAXCMSThemeSettings.scrollTarget;
  }

  togglePalette(_e) {
    this.dataPalette++;
    if (this.dataPalette > 11) this.dataPalette = 0;
  }

  _renderAuthorImage() {
    const saved = this.manifest.metadata.author.image;
    if (!saved) {
      return ``;
    }
    const img = html`<img
      class="author-image"
      loading="lazy"
      decoding="async"
      fetchpriority="low"
      src="${this._draft("site:authorImage", saved)}"
      alt="${this.manifest.metadata.author.name}"
    />`;
    // the header portrait changes in place when the header is not a link
    // (a link is never wrapped from inside)
    return this._editsInPlace
      ? html`<haxcms-in-place address="site:authorImage" .value="${saved}"
          >${img}</haxcms-in-place
        >`
      : img;
  }

  _renderSiteHeading() {
    const title = html`<haxcms-in-place address="site:title"
      ><span data-in-place-text>${this.manifest.title}</span></haxcms-in-place
    >`;
    const description = html`<haxcms-in-place address="site:description"
      ><span data-in-place-text
        >${this.manifest.description}</span
      ></haxcms-in-place
    >`;
    return this._showListing
      ? html`<h1>${title}</h1>
          <h2>${description}</h2>`
      : html`<div class="site-title-heading">${title}</div>
          <div class="site-description">${description}</div>`;
  }

  render() {
    if (!this.manifest || !this.manifest.metadata) {
      return html`
        <a class="skip-link" href="#contentcontainer"
          >${this.t.skipToContent}</a
        >
        <div id="contentcontainer" class="ddd-reading" tabindex="-1">
          <div id="slot"></div>
        </div>
      `;
    }
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      ${this._renderBanner()}
      <header class="${this._bannerImage ? "has-banner" : ""}">
        <simple-icon-button-lite
          icon="image:style"
          label="${this.t.changeTheme}"
          title="${this.t.changeTheme}"
          class="theme-picker"
          @click="${this.togglePalette}"
        ></simple-icon-button-lite>
        <div class="author">
          ${
            this._editsInPlace
              ? html`${this._renderAuthorImage()}${this._renderSiteHeading()}`
              : html`<a href="${this.basePath}"
                  >${this._renderAuthorImage()}${this._renderSiteHeading()}</a
                >`
          }
        </div>
      </header>
      <div class="lower-header">
        <nav
          class="lower-header-box ${this._showListing ? "home" : "not-home"}"
          aria-label="${this.t.siteSections}"
        >
          <haxcms-in-place address="site:icon" .value="${this._siteIconSaved}"
            ><a
              tabindex="-1"
              href="${this.basePath}"
              class="top article-link-icon"
              ><simple-icon-button-lite
                id="top"
                label="${this.t.home}"
                class="${this._iconClass(this._siteIcon)}"
                icon="${this._siteIcon}"
              ></simple-icon-button-lite></a
          ></haxcms-in-place>
          ${
            this._showPage
              ? html` ${this._items.map((item, _index) => {
                  return html`
                    <a
                      tabindex="-1"
                      href="${item.slug}"
                      class="article-link-icon top ${
                        this.activeItem &&
                        (item.id === this.activeItem.id ||
                          (this.ancestorItem &&
                            item.id === this.ancestorItem.id))
                          ? "active"
                          : ""
                      }"
                      ><simple-icon-button-lite
                        id="top-${item.id}"
                        label="${item.title}"
                        class="article ${this._iconClass(item.metadata.icon)}"
                        icon="${
                          item.metadata.icon ? item.metadata.icon : "av:album"
                        }"
                      ></simple-icon-button-lite
                    ></a>
                  `;
                })}`
              : ``
          }
        </nav>
        <!-- outside the strip: it scrolls sideways, so it clips anything that
           opens below it -->
        <simple-tooltip for="top" position="bottom"
          >${this.t.home}</simple-tooltip
        >
        ${
          this._showPage
            ? this._items.map(
                (item) =>
                  html`<simple-tooltip for="top-${item.id}" position="bottom"
                    >${item.title}</simple-tooltip
                  >`,
              )
            : ``
        }
      </div>
      <main class="main ${this._showListing ? "home" : "not-home"}">
        <article
          part="transitioncontent"
          class="${this._showListing ? "home" : "not-home"} ${
            this._showListing && !this._hasBody ? "empty" : ""
          }"
        >
          ${
            this._showPage
              ? html`
                  <site-breadcrumb></site-breadcrumb>
                  <site-active-title></site-active-title>
                `
              : ``
          }
          <!-- on the home route this is the home page's own body, above the
               timeline; empty when the home page has no content -->
          <!-- this block and names are required for HAX to edit the content of the page. contentcontainer, slot, and wrapping the slot. -->
          <div id="contentcontainer" class="ddd-reading" tabindex="-1">
            <div id="slot">
              ${
                this._showListing || this._showPage
                  ? html`<slot @slotchange="${this._bodyChanged}"></slot>`
                  : ``
              }
              ${
                this._showPage
                  ? html`<site-collection-list
                      published="true"
                      limit="0"
                      sort="order"
                      parent="${this.activeItem ? this.activeItem.id : null}"
                    ></site-collection-list>`
                  : ``
              }
            </div>
          </div>
        </article>
        <div class="articles">
          ${
            this._showListing
              ? html` ${this._items.map((item, index) => {
                  return html`
                    <article class="post ${index % 2 === 0 ? "even" : "odd"}">
                      <simple-tooltip
                        for="v-${item.id}"
                        position="${index % 2 === 0 ? "left" : "right"}"
                        >${item.title}</simple-tooltip
                      >
                      <haxcms-in-place
                        address="page:icon:${item.id}"
                        .value="${item.metadata.icon || ""}"
                        ><a
                          tabindex="-1"
                          href="${item.slug}"
                          class="article-link-icon"
                          ><simple-icon-button-lite
                            id="v-${item.id}"
                            label="${item.title}"
                            class="article ${this._iconClass(
                              this._draft(
                                `page:icon:${item.id}`,
                                item.metadata.icon,
                              ),
                            )}"
                            icon="${
                              this._draft(
                                `page:icon:${item.id}`,
                                item.metadata.icon,
                              ) || "av:album"
                            }"
                          ></simple-icon-button-lite></a
                      ></haxcms-in-place>
                      <div class="article-wrap">
                        <h3>
                          <haxcms-in-place address="page:title:${item.id}"
                            ><span data-in-place-text
                              >${item.title}</span
                            ></haxcms-in-place
                          >
                        </h3>
                        <div>
                          <p>
                            <haxcms-in-place
                              address="page:description:${item.id}"
                              ><span data-in-place-text
                                >${item.description}</span
                              ></haxcms-in-place
                            >
                          </p>
                        </div>
                        ${
                          this.getItemChildren(item.id).length > 0
                            ? html` <div class="child-pages-container">
                                ${this.getItemChildren(item.id).map(
                                  (child) => html`
                                    <simple-tooltip
                                      for="v-${child.id}"
                                      position="bottom"
                                      >${child.title}</simple-tooltip
                                    >
                                    <haxcms-in-place
                                      address="${
                                        child.metadata.image
                                          ? `page:image:${child.id}`
                                          : "site:authorImage"
                                      }"
                                      .value="${
                                        child.metadata.image
                                          ? child.metadata.image
                                          : this.manifest.metadata.author.image
                                      }"
                                      ><a
                                        id="v-${child.id}"
                                        href="${child.slug}"
                                        aria-label="${child.title}"
                                        class="child-page-link"
                                        >${
                                          child.metadata.image
                                            ? html`<img
                                                src="${child.metadata.image}"
                                                loading="lazy"
                                                decoding="async"
                                                fetchpriority="low"
                                                alt="${child.title}"
                                              />`
                                            : html`<img
                                                loading="lazy"
                                                decoding="async"
                                                fetchpriority="low"
                                                src="${
                                                  this.manifest.metadata.author
                                                    .image
                                                }"
                                                alt="${
                                                  this.manifest.metadata.author
                                                    .name
                                                }"
                                              />`
                                        }
                                      </a></haxcms-in-place
                                    >
                                  `,
                                )}
                              </div>`
                            : ``
                        }
                        <simple-cta
                          link="${item.slug}"
                          label="${this.t.readMore}"
                          ><span class="visually-hidden"
                            >: ${item.title}</span
                          ></simple-cta
                        >
                      </div>
                    </article>
                  `;
                })}`
              : ``
          }
        </div>
      </main>
      <footer>
        <div class="author">
          <div class="spacing">
            <haxcms-in-place
              address="${this.manifest.metadata.author.image ? "site:authorImage" : ""}"
              .value="${this.manifest.metadata.author.image}"
              ><a href="${this.basePath}" title="${this.t.home}"
                >${
                  this.manifest.metadata.author.image
                    ? html` <img
                        class="author-image"
                        loading="lazy"
                        decoding="async"
                        fetchpriority="low"
                        src="${this._draft(
                          "site:authorImage",
                          this.manifest.metadata.author.image,
                        )}"
                        alt="${this.manifest.metadata.author.name}"
                      />`
                    : ``
                }
              </a></haxcms-in-place
            >
            <div class="h1">
              <haxcms-in-place address="site:title"
                ><span data-in-place-text
                  >${this.manifest.title}</span
                ></haxcms-in-place
              >
            </div>
            <div class="h2">
              <haxcms-in-place address="site:description"
                ><span data-in-place-text
                  >${this.manifest.description}</span
                ></haxcms-in-place
              >
            </div>
            <div>
              ${
                this.pageCurrent > 0
                  ? html`${this.t.pageOfTotal
                      .replace("{current}", () => this.pageCurrent)
                      .replace("{total}", () => this.pageTotal)}`
                  : nothing
              } <br /><br />
              ${this.t.siteGenerated.replace(
                "{date}",
                () => this.lastUpdated ?? "",
              )}<br /><br />
              © ${this.copyrightYear} ${this.manifest.author}.
            </div>
            <div
              class="license-body"
              xmlns:cc="${this.licenseLink}"
              xmlns:dc="http://purl.org/dc/elements/1.1/"
            >
              ${
                this.licenseImage
                  ? html`
                      <a
                        class="big-license-link"
                        target="_blank"
                        href="${this.licenseLink}"
                        rel="noopener noreferrer"
                      >
                        <img
                          loading="lazy"
                          decoding="async"
                          fetchpriority="low"
                          alt="${this.t.licenseGraphic.replace(
                            "{license}",
                            () => this.licenseName,
                          )}"
                          src="${this.licenseImage}"
                        />
                      </a>
                    `
                  : ``
              }
            </div>
            <simple-icon-button-lite
              label="${this.t.changeTheme}"
              title="${this.t.changeTheme}"
              icon="image:style"
              class="theme-picker"
              @click="${this.togglePalette}"
            ></simple-icon-button-lite>
            <scroll-button></scroll-button>
          </div>
        </div>
        <slot name="footer"></slot>
      </footer>
    `;
  }
}
globalThis.customElements.define(JourneyTheme.tag, JourneyTheme);
export { JourneyTheme };
