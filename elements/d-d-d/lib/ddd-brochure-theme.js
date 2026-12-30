/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSRememberRoute } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSRememberRoute.js";
import { DDDSuper } from "../d-d-d.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-region.js";

/**
 * @title Brochure
 * `A theme for brochure style sites that reads page-sections and builds a nav off of them`
 * @haxcms-theme-hidden true
 * @demo demo/index.html
 * @element ddd-brochure-theme
 * @haxcms-theme-description A one-page brochure or event site that builds its navigation from the sections on the page.
 */
class DDDBrochureTheme extends HAXCMSRememberRoute(
  DDDSuper(HAXCMSLitElementTheme),
) {
  constructor() {
    super();
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      sectionNavigation: "Section navigation",
      top: "Top",
    };
    this.sectionLoad = false;
    this._observer = new MutationObserver((_mutations) => {
      this.sectionLoad = true;
    });
    this._observer.observe(this, {
      childList: true,
    });
    this.pageTitle = "";
  }
  connectedCallback() {
    super.connectedCallback();
    if (!this.__storeDisposers) {
      this.__storeDisposers = [
        autorun(() => {
          const title = toJS(store.activeTitle);
          Promise.resolve().then(() => {
            this.pageTitle = title || "";
          });
        }),
        autorun(() => {
          const pathname = toJS(store.location.pathname);
          Promise.resolve().then(() => {
            if (store && store.location && store.location.pathname) {
              this.activePathName = pathname;
            }
          });
        }),
      ];
    }
  }
  disconnectedCallback() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    // remove overflow
    globalThis.document.body.style.removeProperty("overflow");
    if (this.__storeDisposers) {
      this.__storeDisposers.forEach((dispose) => dispose());
      this.__storeDisposers = null;
    }
    super.disconnectedCallback();
  }
  getSections() {
    const sections = this.querySelectorAll
      ? this.querySelectorAll("page-section")
      : [];
    let items = [];
    sections.forEach((section) => {
      items.push({
        id: section.getAttribute("id") || section.cleanAnchor(section.anchor), // shouldn't be possible but could be timing thing
        label: section.anchor,
      });
    });
    return items;
  }
  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <header itemscope itemtype="http://schema.org/WPHeader">
        <div class="logo-wrapper">
          <site-region name="header"></site-region>
        </div>
        <nav
          class="menu"
          aria-label="${this.t.sectionNavigation}"
          .part="site-nav ${this.editMode ? `edit-mode-active` : ``}"
          itemscope
          itemtype="http://schema.org/SiteNavigationElement"
        >
          ${this.getSections(this.sectionLoad).map(
            (section) => html`
              <a
                href="${this.activePathName}#${section.id}"
                class="menu-item"
                data-target="${section.id}"
                >${section.label}</a
              >
            `,
          )}
        </nav>
      </header>
      <main>
        <article id="contentcontainer">
          ${this.pageTitle ? html`<h1 class="page-title">${this.pageTitle}</h1>` : ""}
          <section id="slot">
            <slot></slot>
          </section>
        </article>
      </main>
      <footer
        itemscope
        itemtype="http://schema.org/WPFooter"
        .part="site-nav ${this.editMode ? `edit-mode-active` : ``}"
      >
        <div class="footer-inner">
          <div class="footer-logo">
            <site-region name="footerSecondary"></site-region>
          </div>
          <div class="footer-left">
            <site-region name="footerPrimary"></site-region>
          </div>
        </div>
        <scroll-button
          .part="${this.editMode ? `edit-mode-active` : ``}"
          id="top"
          label="${this.t.top}"
        ></scroll-button>
      </footer>
    `;
  }
  static get properties() {
    return {
      ...super.properties,
      sectionLoad: { type: Boolean },
      pageTitle: { type: String, attribute: "page-title" },
    };
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // flag that just forces menu to reprocess
    if (changedProperties.has("sectionLoad") && this.sectionLoad) {
      this.sectionLoad = false;
    }
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // in-case coming from a theme that undoes this
    globalThis.document.body.style.overflow = "auto";
  }

  static get styles() {
    return [
      super.styles,
      css`
        /* the page's own title, for screen readers and the outline: this
           theme doesn't draw it */
        .page-title {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
          border: 0;
        }
        :host {
          display: block;
          margin: 0 auto;
          padding: 0 var(--ddd-spacing-5);
          max-width: 100%;
        }

        :host([edit-mode]) {
          opacity: 1;
          margin: var(
            --hax-tray-element-align-margin,
            0 var(--ddd-spacing-4) 0
              calc(
                var(--hax-tray-width) - var(--hax-tray-menubar-min-width) +
                  var(--ddd-spacing-4)
              )
          );
          transition: margin var(--ddd-duration-slow, 0.6s) ease-in-out;
        }

        :host([edit-mode][tray-status="collapsed"]) {
          margin: 0 auto;
          padding: 0 var(--ddd-spacing-5);
        }
        @media (max-width: 800px) {
          :host([edit-mode]) {
            margin: 0 auto;
            padding: 0 var(--ddd-spacing-5);
          }
        }
        :host([hidden]) {
          display: none;
        }
        [hidden] {
          display: none !important;
        }

        .menu {
          display: flex;
          flex-direction: row;
          justify-content: flex-end;
          width: 100%;
          margin: var(--ddd-spacing-2) var(--ddd-spacing-25) 0 0;
          padding: 0;
        }

        .menu .menu-item {
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          height: var(--ddd-spacing-16);
          margin: 0 var(--ddd-spacing-4);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          cursor: pointer;
          font-size: var(--ddd-font-size-xs);
          background-color: transparent;
          color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-white)
          );
          border: 0;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        .menu .menu-item:hover,
        .menu .menu-item:focus-visible {
          color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-nittanyNavy)
          );
          background-color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-pughBlue)
          );
          text-decoration: underline;
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }

        #top {
          position: fixed;
          right: 0;
          bottom: var(--ddd-spacing-30);
          z-index: var(--ddd-z-sticky, 200);
          --simple-icon-width: var(--ddd-icon-md);
          --simple-icon-height: var(--ddd-icon-md);
          --simple-icon-button-border-radius: none;
        }

        @media (max-width: 1400px) {
          .menu {
            margin-right: 0px;
            margin-top: var(--ddd-spacing-1);
          }
          .menu .menu-item {
            margin: 0px var(--ddd-spacing-1);
          }
        }

        @media (max-width: 1200px) {
          .menu .menu-item {
            font-size: var(--ddd-font-size-3xs);
          }
        }

        @media (max-width: 1000px) {
          .menu .menu-item {
            padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
          }
        }

        @media (max-width: 768px) {
          #top {
            display: none;
          }
          .menu {
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
          }
          .menu .menu-item {
            margin: 0px var(--ddd-spacing-1);
            padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
            font-size: var(--ddd-font-size-4xs);
            height: var(--ddd-spacing-12);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          * {
            transition: none !important;
          }
        }
        /**
        * Hide the slotted content during edit mode. This must be here to work.
        */
        :host([edit-mode]) #slot {
          display: none;
        }
        #slot {
          min-height: 50vh;
        }
      `,
    ];
  }
  static get tag() {
    return "ddd-brochure-theme";
  }
}
globalThis.customElements.define(DDDBrochureTheme.tag, DDDBrochureTheme);
export { DDDBrochureTheme };
