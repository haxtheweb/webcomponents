/**
 * Copyright 2025 The Pennsylvania State University
 * Copyright 2025 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-media-banner.js";
import "@haxtheweb/scroll-button/scroll-button.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  DDDVariables,
  DDDPaletteStyles,
} from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { licenseList } from "@haxtheweb/license-element/license-element.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";

/**
 * @title Clean Portfolio
 * A theme for creating clean and modern portfolio websites.
 * @haxcms-theme-priority -10
 * @demo index.html
 * @haxcms-theme-category Website, Portfolio
 * @haxcms-theme-description A clean, modern portfolio that shows off your work under a top navigation bar and large page titles.
 * @haxcms-theme-layout Top nav
 * @element clean-portfolio-theme
 */

// font families, by name: HAX serves each one (d-d-d/lib/fonts)
const PortfolioFonts = ["Playfair Display", "Source Code Pro", "Work Sans"];

function getPostLogo(item) {
  // Check if item has a logo, otherwise use the image from metadata
  if (item && item.metadata && item.metadata.image) {
    return item.metadata.image;
  }
  const manifest = store.manifest;
  if (
    manifest &&
    manifest.metadata &&
    manifest.metadata.theme &&
    manifest.metadata.theme.variables &&
    manifest.metadata.theme.variables.image
  ) {
    return toJS(manifest.metadata.theme.variables.image);
  }
  if (
    manifest &&
    manifest.metadata &&
    manifest.metadata.site &&
    manifest.metadata.site.logo
  ) {
    return toJS(manifest.metadata.site.logo);
  }
  return "";
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags
      .map((tag) => {
        if (typeof tag === "string") {
          return tag.trim();
        }
        if (tag === null || typeof tag === "undefined") {
          return "";
        }
        return `${tag}`.trim();
      })
      .filter((tag) => tag);
  }
  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag);
  }
  if (tags === null || typeof tags === "undefined") {
    return [];
  }
  return [`${tags}`.trim()].filter((tag) => tag);
}

export class CleanPortfolioTheme extends DDDSuper(HAXCMSLitElementTheme) {
  static get tag() {
    return "clean-portfolio-theme";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      siteHome: "Site home",
      mainNavigation: "Main navigation",
      toggleMenu: "Toggle menu",
      changeTheme: "Change theme",
      breadcrumb: "Breadcrumb",
      tagFilter: "Tag filter:",
      all: "All",
      pageNumberOfTotal: "Page number: {current} of {total}",
      siteGenerated: "Site generated: {date}",
      copyright: "Copyright: {year} {author}",
      viewContentByTag: "View Content by Tag",
      licenseGraphic: "{license} graphic",
    };
    // no I18NMixin in this class chain, so register with the store directly
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/clean-portfolio-theme.en.json", import.meta.url)
          .href + "/../",
    });
    this.dataPalette =
      (UserScaffoldInstance &&
        UserScaffoldInstance.readMemory("HAXCMSSitePalette")) ||
      "";
    this.selectedTag = "";
    this.activeLayout = "text"; // text, media, listing
    // mobile menu
    this.menuOpen = false;
    this.menuOverflow = [];
    // footer info
    this.lastUpdated = "";
    this.copyrightYear = 0;
    // support for custom rendering of route html
    this.HAXSiteCustomRenderRoutes = {
      "x/displays/tags": {
        items: this.HAXSiteRenderXTagsItems,
      },
    };
    this.HAXCMSThemeSettings.autoScroll = true;
    // MobX variables/listeners
    this.categoryTags = [];
    this.allTags = [];
    this.items = [];
    this.topItems = [];
    this.__disposer = this.__disposer || [];
    this.__boundViewportSync = this._syncViewportLayout.bind(this);

    // gets site title and home link for site-title
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.homeLink);
        Promise.resolve().then(() => {
          this.homeLink = _mobx_val_0;
        });
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.siteTitle);
        Promise.resolve().then(() => {
          this.siteTitle = _mobx_val_0;
        });
      }),
    );

    // gets active page's ancestor for menu-item:after
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.ancestorItem);
        Promise.resolve().then(() => {
          this.ancestorItem = _mobx_val_0;
        });
      }),
    );

    // gets active page's tags and inserts them into an array for media-tag
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeTags);
        Promise.resolve().then(() => {
          this.activeTags = normalizeTags(_mobx_val_0);
        });
      }),
    );

    // gets top level items for menu-item
    this.__disposer.push(
      autorun((_reaction) => {
        let items = store.getItemChildren(null);
        if (items && items.length > 0) {
          this.topItems = [...items];
        }
      }),
    );

    // determines active layout based on following conditions:
    // - if the current page has no child, it's Text
    // - if the current page has a child, it's Listing
    // - if the current page has a parent, it's Media
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeItem);
        Promise.resolve().then(() => {
          const active = _mobx_val_0;
          if (active) {
            // find parent of activeItem
            let parent =
              store.manifest && store.manifest.items
                ? store.manifest.items.find((d) => active.parent === d.id)
                : undefined;

            if (parent) {
              const activeTags = normalizeTags(
                active.metadata && active.metadata.tags,
              );
              const category = activeTags[0] || null;
              const siblings = store.manifest.items.filter((item) => {
                const itemTags = normalizeTags(
                  item.metadata && item.metadata.tags,
                );
                const itemCategory = itemTags[0] || null;
                return (
                  item.parent === active.parent && itemCategory === category
                );
              });

              const i = siblings.findIndex((item) => item.id === active.id);
              this.prevSibling = siblings[i - 1] || null;
              this.nextSibling = siblings[i + 1] || null;
            } else {
              parent = "";
            }

            if (this.menuOpen) {
              this.menuOpen = false;
            }

            if (
              globalThis.document &&
              globalThis.document.startViewTransition &&
              !globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
            ) {
              const transition = globalThis.document.startViewTransition(() => {
                this.activeItem = active;
                this.activeParent = parent;
              });
              transition.ready.catch(() => {});
            } else {
              this.activeItem = active;
              this.activeParent = parent;
            }

            const items = store.getItemChildren(store.activeId);
            if (items) {
              if (items.length > 0) {
                this.setLayout("listing");

                const categoryTags = [];
                const allTags = [];

                // get tags for all children of activeItem, push to arrays
                items.forEach((item) => {
                  const tagArray = normalizeTags(
                    item.metadata && item.metadata.tags,
                  );
                  if (tagArray.length > 0) {
                    if (tagArray[0] && !categoryTags.includes(tagArray[0])) {
                      categoryTags.push(tagArray[0]);
                    }
                    tagArray.forEach((tag) => {
                      if (tag && !allTags.includes(tag)) {
                        allTags.push(tag);
                      }
                    });
                  }
                });

                if (
                  globalThis.document &&
                  globalThis.document.startViewTransition &&
                  !globalThis.matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                ) {
                  const transition = globalThis.document.startViewTransition(
                    () => {
                      this.items = [...items];
                      this.categoryTags = [...categoryTags];
                      this.allTags = [...allTags];
                    },
                  );
                  transition.ready.catch(() => {});
                } else {
                  this.items = [...items];
                  this.categoryTags = [...categoryTags];
                  this.allTags = [...allTags];
                }

                // reset tag select filter
                this.selectedTag = "";
                if (this.shadowRoot) {
                  let select = this.shadowRoot.querySelector("#listing-filter");
                  if (select) {
                    select.value = "";
                  }
                }
              } else if (active.parent) {
                this.setLayout("media");
              } else {
                this.setLayout("text");
              }
            }
          }
        });
      }),
    );

    // determines if hax editor is enabled
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        Promise.resolve().then(() => {
          const editMode = _mobx_val_0;
          if (editMode) {
            const el =
              this.shadowRoot.querySelector("#slot") ||
              globalThis.document.querySelector("#slot");
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        });
      }),
    );

    // gets licensing stuff
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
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
          }
        });
      }),
    );

    // gets current and total page count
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

  firstUpdated(changedProperties) {
    // design system override
    super.firstUpdated(changedProperties);
    let DesignSystemManager =
      globalThis.DesignSystemManager.requestAvailability();
    DesignSystemManager.addDesignSystem({
      name: "clean-portfolio-theme",
      styles: [...CleanPortfolioTheme.styles],
      fonts: PortfolioFonts,
      hax: true,
    });
    DesignSystemManager.active = "clean-portfolio-theme";

    // get timestamps for footer
    if (
      store.manifest &&
      store.manifest.metadata &&
      store.manifest.metadata.site
    ) {
      this.lastUpdated = new Date(
        store.manifest.metadata.site.updated * 1000,
      ).toDateString();
      this.copyrightYear = new Date(
        store.manifest.metadata.site.created * 1000,
      ).getFullYear();
    }

    // window resize observer for mobile menu
    // NOTE: an event listener works for this too, but only for manual resizing and not in
    //       certain cases when the window is popped out via minimize or dragging
    const nav = this.renderRoot.querySelector("nav");
    if (nav) {
      this._resizeObserver = new ResizeObserver(() => {
        this._checkOverflow();
      });
      this._resizeObserver.observe(nav);
    }
    globalThis.addEventListener("resize", this.__boundViewportSync, {
      passive: true,
    });
    requestAnimationFrame(() => this._syncViewportLayout());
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
    if (
      changedProperties.has("topItems") ||
      changedProperties.has("items") ||
      changedProperties.has("activeLayout")
    ) {
      requestAnimationFrame(() => this._syncViewportLayout());
    }
  }

  // manages window resize observer
  disconnectedCallback() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }
    globalThis.removeEventListener("resize", this.__boundViewportSync);
    super.disconnectedCallback();
  }

  // checks children of nav on resize for mobile menu
  _checkOverflow() {
    const nav = this.renderRoot.querySelector("nav");
    if (nav) {
      const items = Array.from(nav.children);
      const availableWidth = nav.clientWidth - 100;

      // Write phase: make all items visible so they can be measured
      items.forEach((item) => {
        item.style.display = "inline-block";
      });

      // Read phase: batch all offsetWidth reads to avoid layout thrash
      const widths = items.map((item) => item.offsetWidth + 25);

      // Write phase: apply display writes based on accumulated widths
      let usedWidth = 0;
      const overflow = [];

      items.forEach((item, index) => {
        usedWidth += widths[index];
        if (usedWidth > availableWidth) {
          item.style.display = "none";
          overflow.push(
            this.topItems.find(
              (topItem) => topItem.slug === item.getAttribute("href"),
            ),
          );
        }
      });

      this.menuOverflow = overflow;
      this.requestUpdate();
    }
  }

  _clampScrollPosition() {
    if (!globalThis.document || typeof globalThis.innerHeight !== "number") {
      return;
    }
    const docEl = globalThis.document.documentElement;
    if (!docEl) {
      return;
    }
    const maxScroll = Math.max(0, docEl.scrollHeight - globalThis.innerHeight);
    if (globalThis.scrollY > maxScroll) {
      globalThis.scrollTo({
        top: maxScroll,
        behavior: "auto",
      });
    }
  }

  _syncViewportLayout() {
    this._checkOverflow();
    this._clampScrollPosition();
  }

  // Lit reactive properties
  static get properties() {
    return {
      ...super.properties,
      dataPalette: { type: Number, reflect: true, attribute: "data-palette" },
      activeItem: { type: Object },
      activeParent: { type: Object },
      ancestorItem: { type: Object },
      prevSibling: { type: Object },
      nextSibling: { type: Object },
      topItems: { type: Array },
      items: { type: Array },
      activeTags: { type: Array },
      categoryTags: { type: Array },
      allTags: { type: Array },
      menuOverflow: { type: Array },
      menuOpen: { type: Boolean },
      copyrightYear: { type: Number },
      pageCurrent: { type: Number },
      pageTotal: { type: Number },
      siteTitle: { type: String },
      homeLink: { type: String },
      activeLayout: { type: String },
      selectedTag: { type: String },
      lastUpdated: { type: String },
      licenseName: { type: String },
      licenseLink: { type: String },
      licenseImage: { type: String },
    };
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      DDDVariables,
      DDDPaletteStyles,
      css`
        :root,
        html,
        body {
          --ddd-palette-light: var(--ddd-theme-default-white);
          --ddd-palette-dark: var(--ddd-theme-default-coalyGray);

          --ddd-palette-1: var(--ddd-palette-color-1, default);
          --ddd-palette-2: var(--ddd-palette-color-2, default);
          --ddd-palette-3: var(--ddd-palette-color-3, default);
          --ddd-palette-4: var(--ddd-palette-color-4, default);
          --ddd-palette-5: var(--ddd-palette-color-5, default);
          --ddd-palette-6: var(--ddd-palette-color-6, default);
          --ddd-palette-7: var(--ddd-palette-color-7, default);

          --ddd-lightDark-background: light-dark(
            var(--ddd-palette-light),
            var(--ddd-palette-dark)
          );
          --ddd-lightDark-text: light-dark(
            var(--ddd-palette-dark),
            var(--ddd-palette-light)
          );
          --ddd-lightDark-1: light-dark(
            var(--ddd-palette-1),
            var(--ddd-palette-5)
          );
          --ddd-lightDark-2: light-dark(
            var(--ddd-palette-2),
            var(--ddd-palette-2)
          );
          --ddd-lightDark-3: light-dark(
            var(--ddd-palette-3),
            var(--ddd-palette-3)
          );
          --ddd-lightDark-4: light-dark(
            var(--ddd-palette-4),
            var(--ddd-palette-2)
          );
          --ddd-lightDark-5: light-dark(
            var(--ddd-palette-5),
            var(--ddd-palette-5)
          );
          --ddd-lightDark-6: light-dark(
            var(--ddd-palette-6),
            var(--ddd-palette-6)
          );
          --ddd-lightDark-7: light-dark(
            var(--ddd-palette-7),
            var(--ddd-palette-7)
          );

          /* site font variables */
          --portfolio-font-body:
            "Source Code Pro", system-ui, Monaco, Consolas, "Lucida Console",
            monospace;
          --portfolio-font-header:
            "Work Sans", system-ui, -apple-system, BlinkMacSystemFont, "Roboto",
            "Segoe UI", "Helvetica Neue", "Lucida Grande", Arial, sans-serif;

          --portfolio-fontsize-responsive: clamp(16px, 2vw, 22px);

          font-family: var(--portfolio-font-body);
          font-size: var(--portfolio-fontsize-responsive);
          color-scheme: light dark;
          scroll-behavior: smooth;
        }

        /* content links: the palette's link role reads on the page in
           every palette and scheme; always underlined, since in some
           palettes the link and body text are close in color */
        /* "body" outranks DDD's global body a:any-link rule, which would
           otherwise win or lose on stylesheet order alone; links inside a
           DDD accent or primary fill keep the text color DDD pairs with it */
        body clean-portfolio-theme a:not(:is([data-accent], [data-primary]) a),
        body
          clean-portfolio-theme
          a:any-link:not(:is([data-accent], [data-primary]) a) {
          color: var(
            --ddd-palette-link,
            light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            )
          );
          text-decoration-line: underline;
        }

        site-tags-route::part(simple-tag) {
          border-color: var(--ddd-palette-light);
        }

        site-tags-route::part(simple-tag):hover,
        site-tags-route::part(simple-tag):focus {
          color: var(--ddd-lightDark-1);
          border-color: var(--ddd-palette-light);
          font-family: var(--portfolio-font-header);
        }

        site-tags-route::part(listing-grid) {
          display: grid;
          gap: var(--ddd-spacing-6, 24px);
          width: 100%;
          view-transition-name: tags-listing-grid;
          grid-template-columns: repeat(4, 1fr);
        }

        site-tags-route::part(listing-card) {
          width: 188px;
          margin-bottom: 48px;
          text-decoration: none;
          transition: 0.4s;
        }

        site-tags-route::part(listing-cardimg) {
          background-color: var(--ddd-palette-light);
          border-radius: 6px;
          margin-bottom: 12px;
          height: 120px;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          overflow: hidden;
          display: block;
        }

        site-tags-route::part(listing-cardimg-img) {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        site-tags-route::part(listing-cardtitle) {
          text-decoration: underline;
          text-decoration-thickness: 4px !important;
          text-underline-offset: 8px;
          font-family: var(--portfolio-font-header);
          font-weight: 400;
          line-height: 1.7;
          font-size: clamp(15px, 2vw, 21px);
          text-transform: uppercase;
          margin-bottom: 5.5px;
          transition:
            color,
            text-decoration-color var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        site-tags-route::part(listing-cardtag) {
          font-family: var(--portfolio-font-body);
          font-size: clamp(10px, 2vw, 16px);
          font-weight: 400;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        site-tags-route::part(listing-cardtitle):hover,
        site-tags-route::part(listing-cardtitle):focus {
          text-decoration-color: var(--ddd-lightDark-1);
        }

        site-tags-route::part(listing-cardimg):hover,
        site-tags-route::part(listing-cardimg):focus {
          box-shadow: var(--ddd-boxShadow-sm);
        }
      `,
    ];
  }

  // Lit scoped styles
  static get styles() {
    return [
      DDDVariables,
      DDDPaletteStyles,
      super.styles,
      css`
        /* Semantic elements */

        :host {
          --ddd-palette-light: var(--ddd-theme-default-white);
          --ddd-palette-dark: var(--ddd-theme-default-coalyGray);

          --ddd-palette-1: var(--ddd-palette-color-1, default);
          --ddd-palette-2: var(--ddd-palette-color-2, default);
          --ddd-palette-3: var(--ddd-palette-color-3, default);
          --ddd-palette-4: var(--ddd-palette-color-4, default);
          --ddd-palette-5: var(--ddd-palette-color-5, default);
          --ddd-palette-6: var(--ddd-palette-color-6, default);
          --ddd-palette-7: var(--ddd-palette-color-7, default);

          --ddd-lightDark-background: light-dark(
            var(--ddd-palette-light),
            var(--ddd-palette-dark)
          );
          --ddd-lightDark-text: light-dark(
            var(--ddd-palette-dark),
            var(--ddd-palette-light)
          );
          --ddd-lightDark-1: light-dark(
            var(--ddd-palette-1),
            var(--ddd-palette-5)
          );
          --ddd-lightDark-2: light-dark(
            var(--ddd-palette-2),
            var(--ddd-palette-4)
          );
          --ddd-lightDark-3: light-dark(
            var(--ddd-palette-3),
            var(--ddd-palette-3)
          );
          --ddd-lightDark-4: light-dark(
            var(--ddd-palette-4),
            var(--ddd-palette-2)
          );
          --ddd-lightDark-5: light-dark(
            var(--ddd-palette-5),
            var(--ddd-palette-1)
          );
          --ddd-lightDark-6: light-dark(
            var(--ddd-palette-6),
            var(--ddd-palette-6)
          );
          --ddd-lightDark-7: light-dark(
            var(--ddd-palette-7),
            var(--ddd-palette-7)
          );
          /* palette text on the page surface (links, breadcrumb, counters):
             never a palette slot by number, slots do not run in one order */
          --portfolio-link: var(
            --ddd-palette-link,
            light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            )
          );

          display: block;
          background-color: var(--ddd-lightDark-background);
          transition: background-color var(--ddd-duration-normal, 0.3s)
            ease-in-out;
        }

        /* Palette variables */

        :host([data-palette="6"]) header {
          --portfolio-header-bg: var(--ddd-palette-4);
          background-color: var(--portfolio-header-bg);
          --portfolio-header-text: var(
            --ddd-palette-text-color-4,
            var(--ddd-palette-light)
          );
        }

        :host([data-palette="6"]) button,
        :host([data-palette="6"]) .pagination a {
          background-color: var(--ddd-palette-3);
          /* text paired with this palette's color-3 fill */
          color: var(--ddd-palette-text-color-3, var(--ddd-palette-light));
          --portfolio-pagination-text: var(
            --ddd-palette-text-color-3,
            var(--ddd-palette-light)
          );
        }

        :host([data-palette="6"]) .listing-cardtitle {
          text-decoration-color: var(--ddd-palette-4);
          color: var(--portfolio-link);
        }

        :host([data-palette="6"]) .breadcrumb-parent {
          color: var(--portfolio-link);
        }

        /* 
      ::slotted(a) {
        color: var(--ddd-lightDark-7) !important;
      }
 */
        html,
        body {
          height: 100%;
          background-color: var(--ddd-lightDark-background);
        }

        header {
          /* text on the header fill: the palette's paired text color */
          --portfolio-header-text: var(
            --ddd-palette-text-color-2,
            var(--ddd-palette-light)
          );
          --portfolio-header-bg: var(--ddd-palette-2);
          background-color: var(--portfolio-header-bg);
          color: var(--portfolio-header-text);
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          padding: 22px;
        }

        .header-inner {
          display: flex;
          align-items: center;
          width: 100%;
          max-width: 1236px;
          margin: 0 auto;
          line-height: 1.7;
          position: relative;
        }

        nav {
          display: flex;
          gap: 0.5rem;
          justify-content: flex-end;
          flex: 1 1 auto;
          min-width: 0;
        }

        a {
          color: var(--portfolio-link);
          transition: color var(--ddd-duration-normal, 0.3s);
        }

        h1,
        h2,
        h3,
        h4,
        h5,
        h6 {
          color: var(--ddd-lightDark-text);
          line-height: 1.2;
          font-weight: 700;
          margin-bottom: 0.75rem;
          margin-top: 0;
        }

        p {
          color: var(--ddd-lightDark-text);
          font-size: var(--portfolio-fontsize-responsive);
          line-height: 1.5;
          margin-bottom: 1.3em;
        }

        ul {
          color: var(--ddd-lightDark-text);
          list-style-type: disc;
        }

        li {
          font-family: var(--portfolio-font-body);
        }

        li::marker {
          color: var(--ddd-lightDark-3) !important;
        }

        footer {
          display: flex;
          justify-content: space-evenly;
          align-items: center;
          background-color: var(--ddd-lightDark-1);
          /* paired with the footer fill (color-1 light, color-5 dark) */
          color: light-dark(
            var(--ddd-palette-text-color-1, var(--ddd-palette-light)),
            var(--ddd-palette-text-color-5, var(--ddd-palette-dark))
          );
          font-family: var(--portfolio-font-body);
          font-size: clamp(11px, 2vw, 15px);
          padding: 40px 5vw;
          margin-top: 96px;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        .footer-link {
          color: inherit;
          transition: color var(--ddd-duration-normal, 0.3s);
        }

        .page-counter {
          font-family: var(--portfolio-font-body);
          font-size: 0.9rem;
          color: var(--portfolio-link);
          margin: 0 0 1rem;
        }

        :focus {
          outline-offset: 8px;
        }

        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }

        /* Site header elements */
        #site-title {
          padding: 0.5rem;
          color: var(--portfolio-header-text);
          font-family: var(--portfolio-font-header);
          font-weight: bold;
          font-size: var(--portfolio-fontsize-responsive);
          text-transform: uppercase;
          text-decoration: none;
          border: 5px solid var(--portfolio-header-text);
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        /* hover / focus swaps the header pair, so it stays readable in
           every palette */
        #site-title:hover,
        #site-title:focus {
          color: var(--portfolio-header-bg);
          background-color: var(--portfolio-header-text);
        }

        header a.menu-item {
          display: inline-block;
          position: relative;
          margin: 10px;
          padding: 0 5px;
          white-space: nowrap;
          color: var(--portfolio-header-text);
          font-family: var(--portfolio-font-header);
          font-size: var(--portfolio-fontsize-responsive);
          font-weight: 450;
          text-align: center;
          text-decoration: none;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        header a.menu-item:after {
          content: "";
          position: absolute;
          bottom: -10px;
          left: 50%;
          width: 0;
          height: clamp(0.1em, 5vw, 0.2em);
          background-color: var(--ddd-palette-5);
          transform: translateX(-50%);
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        /* the bar under the item marks hover, focus and the active page;
           the text keeps the header text color, which another palette fill
           can not promise */
        .menu-item:hover,
        .menu-item:focus,
        .menu-item.active {
          color: var(--portfolio-header-text);
        }

        .menu-item:hover:after,
        .menu-item:focus:after,
        .menu-item.active:after {
          width: 100%;
          transform: translateX(-50%) scaleX(1);
        }

        /* Mobile menu */
        .mobile-menu-wrapper {
          position: relative;
          display: flex;
          justify-content: center;
        }

        header button {
          display: inline-block;
          /* the palette's text color paired with its color-1 fill */
          color: var(--ddd-palette-text-color-1, var(--ddd-palette-light));
          background-color: var(--ddd-palette-1);
          border: 0;
          width: 4em;
          height: 4em;
          cursor: pointer;
          margin-left: 10px;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        .navicon {
          position: relative;
          width: 1.5rem;
          height: 0.25rem;
          background: currentColor;
          margin: auto;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        .navicon:before,
        .navicon:after {
          content: "";
          position: absolute;
          left: 0;
          width: 1.5rem;
          height: 0.25rem;
          background: currentColor;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        .navicon:before {
          top: -0.5rem;
        }

        .navicon:after {
          bottom: -0.5rem;
        }

        .close .navicon {
          background: transparent;
        }

        .close .navicon:before,
        .close .navicon:after {
          transform-origin: 50% 50%;
          top: 0;
          width: 1.5rem;
        }

        .close .navicon:before {
          transform: rotate3d(0, 0, 1, 45deg);
        }

        .close .navicon:after {
          transform: rotate3d(0, 0, 1, -45deg);
        }

        .hidden-links {
          position: absolute;
          top: calc(100% + 12px);
          right: 0;
          padding: 5px;
          gap: 0;
          border-radius: 4px;
          box-shadow: var(--ddd-boxShadow-sm);
          background-color: var(--ddd-palette-4);
          z-index: 5;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        .hidden-links:before {
          content: "";
          position: absolute;
          top: -8px;
          right: 12px;
          border-style: solid;
          border-width: 0 10px 10px;
          border-color: var(--ddd-palette-4) transparent;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        .hidden-links li {
          display: block;
          border-bottom: 1px solid var(--ddd-lightDark-background);
          padding: 10px;
        }

        .hidden-links li:last-child {
          border-bottom: none;
        }

        /* text on the color-4 menu fill: the paired text color; hover,
           focus and the active page are underlined, not recolored */
        .hidden-links a {
          color: var(--ddd-palette-text-color-4, var(--ddd-palette-light));
          font-size: 16px;
          font-weight: 400;
          font-family: var(--portfolio-font-header);
          text-decoration: none;
          display: block;
          text-align: start;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        .hidden-links a:hover,
        .hidden-links a:focus,
        .hidden-links a.active {
          text-decoration: underline;
          text-decoration-thickness: 2px;
          text-underline-offset: 4px;
        }

        .hidden {
          display: none;
        }

        .visually-hidden,
        .screen-reader-text,
        .screen-reader-text span,
        .screen-reader-shortcut {
          position: absolute !important;
          clip: rect(1px, 1px, 1px, 1px);
          height: 1px !important;
          width: 1px !important;
          border: 0 !important;
          overflow: hidden;
        }

        /* Imported elements */
        site-active-title h1 {
          font-family: "Playfair Display";
          font-size: clamp(40px, 8vw, 88px);
          font-weight: bold;
          transition: var(--ddd-duration-normal, 0.3s);
          view-transition-name: page-title;
        }

        site-active-media-banner {
          --media-banner-background-color: none;
          --media-banner-height: clamp(320px, 80vw, 640px);
          margin: 0;
        }

        .theme-picker {
          --simple-icon-width: var(--ddd-icon-xs);
          --simple-icon-height: var(--ddd-icon-xs);
          padding: 8px;
          background-color: var(--ddd-lightDark-3);
          z-index: 4;
          /* the palette's text color paired with the color-3 fill */
          color: var(--ddd-palette-text-color-3, var(--ddd-lightDark-text));
          transition:
            color var(--ddd-duration-normal, 0.3s),
            border var(--ddd-duration-normal, 0.3s);
        }

        header .theme-picker {
          position: absolute;
          top: 8px;
          right: 6px;
        }

        /* Tags */
        .tag-list {
          flex-direction: row;
          flex-wrap: wrap;
          list-style-type: none;
          margin: 0 0 20px 0;
          padding: 0;
          border-top: 3px solid var(--ddd-lightDark-text);
          border-bottom: 1px solid var(--ddd-lightDark-text);
        }

        .tag-list li {
          margin: 0 10px 0 0;
          padding-top: 5px;
          padding-bottom: 5px;
        }

        .tag-list li a {
          color: var(--ddd-lightDark-text);
          font-weight: 400;
          font-size: clamp(20px, 3vw, 27.5px);
          text-transform: uppercase;
        }

        /* Breadcrumb */
        .breadcrumb {
          display: flex;
          margin: 0 auto;
          margin-top: 4px;
          padding: 0 22px;
          height: clamp(40px, 5vw, 60px);
          max-width: 1236px;
          align-items: center;
          gap: 10px;
          color: var(--ddd-lightDark-text);
          font-family: var(--portfolio-font-header);
          font-size: clamp(14px, 2vw, 18px);
          view-transition-name: breadcrumb;
        }

        .breadcrumb a {
          color: var(--ddd-lightDark-text);
          text-decoration: none;
          border-bottom: 2px solid var(--ddd-lightDark-4);
          font-weight: 450;
          transition: var(--ddd-duration-normal, 0.3s) ease-in-out;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
          padding-bottom: 4px;
        }

        .breadcrumb-arrow {
          color: var(--portfolio-link);
          transition: color var(--ddd-duration-normal, 0.3s) ease-in-out;
          padding-bottom: 4px;
        }

        .breadcrumb-parent {
          color: var(--portfolio-link);
          transition: color var(--ddd-duration-normal, 0.3s) ease-in-out;
          padding-bottom: 4px;
        }

        .breadcrumb-split {
          color: var(--portfolio-link);
          transition: color var(--ddd-duration-normal, 0.3s) ease-in-out;
          padding-bottom: 4px;
        }

        .breadcrumb-title {
          font-weight: bold;
          transition: color var(--ddd-duration-normal, 0.3s) ease-in-out;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          padding-bottom: 4px;
        }

        .breadcrumb a:hover,
        .breadcrumb a:focus {
          border-bottom: 2px solid var(--ddd-lightDark-1);
        }

        /* Layouts */
        .container {
          margin: 64px auto;
          width: 90%;
          max-width: 840px;
          text-align: left;
          view-transition-name: main-content;
        }

        #contentcontainer {
          min-height: 50vh;
        }

        #slot {
          min-height: 0vh;
        }

        .listing-titlecontainer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 20px;
          view-transition-name: listing-header;
        }

        #listing-filter {
          font-size: 1rem;
          padding: 0.5em;
          max-width: 240px;
          width: 100%;
        }

        .list-filter-label {
          font-size: 14px;
          margin-right: 54px;
        }

        .listing-category {
          font-family: var(--portfolio-font-body);
          font-size: var(--portfolio-fontsize-responsive);
          text-transform: uppercase;
          border-top: 6px solid var(--ddd-lightDark-4);
          min-height: 36px;
          transition: color var(--ddd-duration-normal, 0.3s);
        }

        .listing-category a {
          color: var(--ddd-lightDark-text);
        }

        .listing-grid {
          display: grid;
          gap: var(--ddd-spacing-6, 24px);
          width: 100%;
          view-transition-name: listing-grid;
          grid-template-columns: repeat(4, 1fr);
        }

        div .listing-card {
          width: 188px;
          margin-bottom: 48px;
          text-decoration: none;
          transition: 0.4s;
        }

        .listing-cardimg {
          background-color: var(--ddd-lightDark-1);
          border-radius: 6px;
          margin-bottom: 12px;
          height: 120px;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          overflow: hidden;
          display: block;
        }

        .listing-cardimg img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .listing-cardtitle {
          color: var(--ddd-lightDark-text);
          text-decoration: underline;
          text-decoration-color: var(--ddd-lightDark-5);
          text-decoration-thickness: 4px !important;
          text-underline-offset: 8px;
          font-family: var(--portfolio-font-header);
          font-weight: 400;
          line-height: 1.7;
          font-size: clamp(15px, 2vw, 21px);
          text-transform: uppercase;
          margin-bottom: 5.5px;
          transition:
            color,
            text-decoration-color var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        .listing-cardtag {
          color: var(--ddd-lightDark-text);
          font-family: var(--portfolio-font-body);
          font-size: clamp(10px, 2vw, 16px);
          font-weight: 400;
          transition: var(--ddd-duration-normal, 0.3s);
        }

        .listing-card:hover .listing-cardtitle,
        .listing-card:focus .listing-cardtitle {
          text-decoration-color: var(--ddd-lightDark-3);
        }

        .listing-card:hover .listing-cardimg,
        .listing-card:focus .listing-cardimg {
          box-shadow: var(--ddd-boxShadow-sm);
        }

        /* Pagination */
        .pagination {
          max-width: 840px;
          margin: 0 auto;
          padding: 0 22px;
          display: flex;
          gap: var(--ddd-spacing-6, 24px);
          flex-direction: row;
          align-items: center;
          view-transition-name: pagination;
        }
        .pagination a {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          overflow: hidden;
          width: 400px;
          height: clamp(48px, 8vw, 96px);
          border-radius: 8px;
          background-color: var(--ddd-lightDark-2);
          /* the palette's text colors paired with that fill */
          --portfolio-pagination-text: light-dark(
            var(--ddd-palette-text-color-2, var(--ddd-palette-light)),
            var(--ddd-palette-text-color-4, var(--ddd-palette-light))
          );
          text-decoration: underline;
          text-decoration-color: var(--ddd-lightDark-1);
          text-decoration-thickness: 4px;
          text-underline-offset: 8px;
          line-height: 1.8;
          font-family: var(--portfolio-font-header);
          font-weight: 400;
          transition:
            background-color var(--ddd-duration-normal, 0.3s),
            text-decoration-color var(--ddd-duration-normal, 0.3s),
            box-shadow var(--ddd-duration-normal, 0.3s);
        }
        .pagination-text {
          display: -webkit-box;
          color: var(--portfolio-pagination-text);
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          text-overflow: ellipsis;
        }
        .pagination a simple-icon-lite {
          color: var(--portfolio-pagination-text);
          --simple-icon-width: clamp(24px, 4vw, 40px);
          --simple-icon-height: clamp(24px, 4vw, 40px);
        }
        .pagination a:hover,
        .pagination a:focus {
          text-decoration-color: var(--ddd-lightDark-3);
          box-shadow: var(--ddd-boxShadow-sm);
        }
        .pagination a.prev {
          margin-left: 24px;
          margin-right: auto;
          padding-right: 12px;
          justify-content: flex-start;
        }
        .pagination a.next {
          margin-right: 24px;
          margin-left: auto;
          padding-left: 12px;
          justify-content: flex-end;
        }

        /* Media queries */
        @media (max-width: 60em) {
          .listing-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          div .listing-card {
            width: 100%;
            margin-bottom: 36px;
          }
          .listing-cardimg {
            height: 210px;
          }
          site-active-title h1 {
            font-size: 72px;
          }
          .pagination {
            flex-direction: column;
            gap: 16px;
          }
          .pagination-text {
            -webkit-line-clamp: 1;
            overflow: hidden;
            padding: 4px 0;
            line-height: 2;
          }
          .pagination a.prev,
          .pagination a.next {
            margin-left: 0;
            margin-right: 0;
            width: 100%;
          }
        }

        @media (max-width: 48em) {
          .container {
            width: 95%;
            margin: 32px auto;
          }
          site-active-title h1 {
            font-size: clamp(32px, 7vw, 56px);
          }
          .breadcrumb {
            padding: 0 12px;
          }
        }

        @media (max-width: 37.5em) {
          .listing-grid {
            grid-template-columns: repeat(1, 1fr);
          }
          div .listing-card {
            margin-bottom: 24px;
          }
          .listing-cardimg {
            height: 240px;
          }
          site-active-title h1 {
            font-size: clamp(56px, 12vw, 64px);
          }
        }
      `,
    ];
  }

  // prevents page changes during edit mode (from site-active-tags.js)
  testEditMode(e) {
    if (this.editMode) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    } else {
      e.currentTarget.blur();
    }
  }

  _renderListing() {
    // Filter content based on selected tag, if there is one
    const filteredItems = this.selectedTag
      ? this.items.filter((item) => {
          // Check if item has tags, and return it if it has the tag
          const tags = normalizeTags(toJS(item.metadata && item.metadata.tags));
          return tags.includes(this.selectedTag);
        })
      : this.items;

    // Filter category tags based on selected tag
    const filteredTags = this.selectedTag
      ? this.categoryTags.filter((tag) =>
          filteredItems.some((item) => {
            // Will return true if at least one category has the selected tag
            const tags = normalizeTags(
              toJS(item.metadata && item.metadata.tags),
            );
            return tags.includes(tag);
          }),
        )
      : this.categoryTags;

    return html`
      <!-- Render cards based on filtered tags -->
      ${
        filteredTags.length > 0
          ? filteredTags.map(
              (topTag) => html`
                <h2 class="listing-category">
                  <a
                    tabindex="${this.editMode ? "-1" : "0"}"
                    ?disabled="${this.editMode}"
                    @click="${this.testEditMode}"
                    href="x/displays/tags?tag=${topTag.trim()}"
                    >${topTag}</a
                  >
                </h2>
                <div class="listing-grid">
                  ${filteredItems
                    .filter((item) => {
                      const tags = normalizeTags(
                        toJS(item.metadata && item.metadata.tags),
                      );
                      // Return all items with the filtered tag
                      return tags.includes(topTag);
                    })
                    .map((item) => {
                      // Get all tags from the item
                      const itemTags = normalizeTags(
                        toJS(item.metadata && item.metadata.tags),
                      );
                      const secondTag = itemTags[1] || "";

                      return html`
                        <a
                          tabindex="${this.editMode ? "-1" : "0"}"
                          ?disabled="${this.editMode}"
                          class="listing-card"
                          href="${item.slug}"
                          @click="${this.testEditMode}"
                        >
                          <div class="listing-cardimg">
                            <img
                              src="${getPostLogo(item)}"
                              alt=""
                              loading="lazy"
                              decoding="async"
                              fetchpriority="low"
                            />
                          </div>
                          <div class="listing-cardtitle">${item.title}</div>
                          <div class="listing-cardtag">${secondTag}</div>
                        </a>
                      `;
                    })}
                </div>
              `,
            )
          : html``
      }

      <!-- Render cards with no tags -->
      ${
        !this.selectedTag &&
        this.items.some((item) => {
          // Will return true if at least one item does not have tags
          return (
            normalizeTags(toJS(item.metadata && item.metadata.tags)).length ===
            0
          );
        })
          ? html`
              <div class="listing-category"></div>
              <div class="listing-grid">
                ${this.items
                  .filter((item) => {
                    // Return all items with no tags
                    return (
                      normalizeTags(toJS(item.metadata && item.metadata.tags))
                        .length === 0
                    );
                  })
                  .map(
                    (item) => html`
                      <a
                        class="listing-card"
                        href="${item.slug}"
                        tabindex="${this.editMode ? "-1" : "0"}"
                        ?disabled="${this.editMode}"
                        @click="${this.testEditMode}"
                      >
                        <div class="listing-cardimg">
                          <img
                            src="${getPostLogo(item)}"
                            alt=""
                            loading="lazy"
                            decoding="async"
                            fetchpriority="low"
                          />
                        </div>
                        <div class="listing-cardtitle">${item.title}</div>
                      </a>
                    `,
                  )}
              </div>
            `
          : ""
      }
    `;
  }

  // custom rendering of the x/displays/tags route
  // node is site-tags-route reference
  HAXSiteRenderXTagsItems(items) {
    return html` <div part="listing-grid">
      ${items.map(
        (item) =>
          html` <a class="listing-card" href="${item.slug}" part="listing-card">
            <div class="listing-cardimg" part="listing-cardimg">
              <img
                src="${item.metadata.image}"
                alt="${item.title ? item.title : ""}"
                part="listing-cardimg-img"
              />
            </div>
            <div class="listing-cardtitle" part="listing-cardtitle">
              ${item.title}
            </div>
          </a>`,
      )}
    </div>`;
  }

  setLayout(layout) {
    if (
      globalThis.document &&
      globalThis.document.startViewTransition &&
      !globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      globalThis.document.startViewTransition(() => {
        this.activeLayout = layout;
      });
    } else {
      this.activeLayout = layout;
    }
  }

  togglePalette(_e) {
    this.dataPalette++;
    if (this.dataPalette > 10) this.dataPalette = 0;
  }

  // Lit render the HTML
  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <header>
        <div class="header-inner">
          <haxcms-in-place address="site:title"
            ><a
              tabindex="${this.editMode ? "-1" : "0"}"
              ?disabled="${this.editMode}"
              id="site-title"
              aria-label="${this.siteTitle || this.t.siteHome}"
              @click="${this.testEditMode}"
              href="${sanitizeURLValue(this.homeLink, "")}"
              ><span data-in-place-text>${this.siteTitle}</span></a
            ></haxcms-in-place
          >
          <nav aria-label="${this.t.mainNavigation}">
            ${this.topItems.map(
              (item) => html`
                <a
                  tabindex="${this.editMode ? "-1" : "0"}"
                  ?disabled="${this.editMode}"
                  @click="${this.testEditMode}"
                  class="menu-item ${
                    this.activeItem &&
                    (item.id === this.activeItem.id ||
                      (this.ancestorItem && item.id === this.ancestorItem.id))
                      ? "active"
                      : ""
                  }"
                  href="${item.slug}"
                >
                  ${item.title}
                </a>
              `,
            )}
          </nav>
          ${
            this.menuOverflow.length > 0
              ? html`
                  <div class="mobile-menu-wrapper">
                    <button
                      type="button"
                      class=${this.menuOpen ? "close" : ""}
                      aria-label="${this.t.toggleMenu}"
                      aria-expanded="${this.menuOpen ? "true" : "false"}"
                      aria-controls="overflow-menu"
                      @click="${() => (this.menuOpen = !this.menuOpen)}"
                    >
                      <div class="navicon"></div>
                    </button>
                    <ul
                      id="overflow-menu"
                      class="hidden-links ${!this.menuOpen ? "hidden" : ""}"
                    >
                      ${this.menuOverflow.map(
                        (item) =>
                          html` <li>
                            <a
                              class="${
                                this.activeItem &&
                                (item.id === this.activeItem.id ||
                                  (this.ancestorItem &&
                                    item.id === this.ancestorItem.id))
                                  ? "active"
                                  : ""
                              }"
                              href="${item.slug}"
                              tabindex="${this.editMode ? "-1" : "0"}"
                              ?disabled="${this.editMode}"
                              @click="${this.testEditMode}"
                            >
                              ${item.title}
                            </a>
                          </li>`,
                      )}
                    </ul>
                  </div>
                `
              : ""
          }
        </div>
        ${
          this.menuOverflow.length === 0
            ? html`
                <simple-icon-button-lite
                  title="${this.t.changeTheme}"
                  label="${this.t.changeTheme}"
                  icon="image:style"
                  class="theme-picker"
                  @click="${this.togglePalette}"
                ></simple-icon-button-lite>
              `
            : ""
        }
      </header>

      <nav class="breadcrumb" aria-label="${this.t.breadcrumb}">
        ${
          this.activeParent
            ? html`
                <a
                  tabindex="${this.editMode ? "-1" : "0"}"
                  ?disabled="${this.editMode}"
                  href=${this.activeParent.slug}
                  @click="${this.testEditMode}"
                >
                  <span class="breadcrumb-arrow">←</span>
                  <span class="breadcrumb-parent"
                    >${this.activeParent.title}</span
                  >
                </a>
                <span class="breadcrumb-split">/</span>
                <span class="breadcrumb-title">${this.activeItem.title}</span>
              `
            : ``
        }
      </nav>

      ${
        this.activeLayout == "media"
          ? html`<site-active-media-banner></site-active-media-banner>`
          : ""
      }

      <main id="contentcontainer" class="container" role="main">
        ${
          this.activeLayout == "listing"
            ? html`
                <div class="listing-titlecontainer">
                  <site-active-title></site-active-title>
                  <!-- Render select for filtering tags (only appears if >1 tag OR 1 tag and items with no tag) -->
                  ${
                    this.categoryTags.length > 1 ||
                    (this.categoryTags.length > 0 &&
                      this.items.some(
                        (item) =>
                          normalizeTags(
                            toJS(item.metadata && item.metadata.tags),
                          ).length === 0,
                      ))
                      ? html` <label
                            class="list-filter-label"
                            for="listing-filter"
                            >${this.t.tagFilter}</label
                          >
                          <select
                            ?disabled="${this.editMode}"
                            id="listing-filter"
                            @change=${(e) => (this.selectedTag = e.target.value)}
                          >
                            <option
                              value=""
                              ?selected="${this.selectedTag === ""}"
                            >
                              ${this.t.all}
                            </option>
                            ${this.categoryTags.map(
                              (tag) =>
                                html` <option
                                  value="${tag}"
                                  ?selected="${this.selectedTag === tag}"
                                >
                                  ${tag}
                                </option>`,
                            )}
                          </select>`
                      : ""
                  }
                </div>
              `
            : html`
                <site-active-title></site-active-title>
                ${
                  this.activeTags && this.activeTags.length > 0
                    ? html`
                        <ul class="tag-list">
                          ${(this.activeLayout === "listing"
                            ? this.activeTags
                            : this.activeTags.slice(1)
                          ).map(
                            (item) =>
                              html`<li>
                                <a
                                  tabindex="${this.editMode ? "-1" : "0"}"
                                  @click="${this.testEditMode}"
                                  ?disabled="${this.editMode}"
                                  href="x/displays/tags?tag=${item.trim()}"
                                  >${item}</a
                                >
                              </li>`,
                          )}
                        </ul>
                      `
                    : ""
                }
              `
        }
        ${this.activeLayout == "listing" ? this._renderListing() : ""}

        <div id="slot"><slot></slot></div>
      </main>

      <div class="pagination">
        ${
          this.activeParent
            ? html`
                ${
                  this.prevSibling
                    ? html`
                        <a
                          class="prev"
                          tabindex="${this.editMode ? "-1" : "0"}"
                          ?disabled="${this.editMode}"
                          href="${this.prevSibling.slug}"
                          @click="${this.testEditMode}"
                        >
                          <simple-icon-lite
                            icon="icons:chevron-left"
                          ></simple-icon-lite>
                          <span class="pagination-text"
                            >${this.prevSibling.title}</span
                          >
                        </a>
                      `
                    : ""
                }
                ${
                  this.nextSibling
                    ? html`
                        <a
                          tabindex="${this.editMode ? "-1" : "0"}"
                          ?disabled="${this.editMode}"
                          class="next"
                          href="${this.nextSibling.slug}"
                          @click="${this.testEditMode}"
                        >
                          <span class="pagination-text"
                            >${this.nextSibling.title}</span
                          >
                          <simple-icon-lite
                            icon="icons:chevron-right"
                          ></simple-icon-lite>
                        </a>
                      `
                    : ""
                }
              `
            : ""
        }
      </div>

      <footer>
        <div>
          <div>
            ${this.t.pageNumberOfTotal
              .replace("{current}", () => this.pageCurrent ?? "")
              .replace("{total}", () => this.pageTotal ?? "")}
          </div>
          <div>
            ${this.t.siteGenerated.replace("{date}", () => this.lastUpdated)}
          </div>
          <div>
            ${this.t.copyright
              .replace("{year}", () => this.copyrightYear)
              .replace("{author}", () =>
                store.manifest && store.manifest.author
                  ? store.manifest.author
                  : "",
              )}
          </div>
          <div>
            <a
              class="footer-link"
              @click="${this.testEditMode}"
              tabindex="${this.editMode ? "-1" : "0"}"
              href="x/displays/tags"
              ?disabled="${this.editMode}"
              >${this.t.viewContentByTag}</a
            >
          </div>
        </div>
        <div
          class="license-body"
          xmlns:cc="${this.licenseLink}"
          xmlns:dc="http://purl.org/dc/elements/1.1/"
        >
          ${
            this.licenseImage
              ? html`
                  <haxcms-in-place
                    address="site:license"
                    .value="${
                      this.manifest && this.manifest.license
                        ? this.manifest.license
                        : ""
                    }"
                    ><a
                      class="big-license-link"
                      target="_blank"
                      href="${sanitizeURLValue(this.licenseLink, "")}"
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
                      /> </a
                  ></haxcms-in-place>
                `
              : ``
          }
        </div>
        <simple-icon-button-lite
          icon="image:style"
          title="${this.t.changeTheme}"
          label="${this.t.changeTheme}"
          class="theme-picker"
          @click="${this.togglePalette}"
        ></simple-icon-button-lite>
        <scroll-button
          @click="${(e) => e.currentTarget.blur()}"
        ></scroll-button>
      </footer>
    `;
  }
}

globalThis.customElements.define(CleanPortfolioTheme.tag, CleanPortfolioTheme);
