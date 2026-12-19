/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { SimpleColorsSuper } from "@haxtheweb/simple-colors/simple-colors.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { LTIResizingMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/LTIResizingMixin.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
/**
 * @title Outline Player
 * @element outline-player
 * @haxcms-theme-description A plain outline viewer that steps through pages in order, for simple presentations or older course outlines.
 * `A basic outline presentation`
 *
 * @haxcms-theme-hidden true
 * @demo demo/index.html
 */
class OutlinePlayer extends I18NMixin(
  SchemaBehaviors(
    LTIResizingMixin(SimpleColorsSuper(DDDSuper(HAXCMSLitElementTheme))),
  ),
) {
  /**
   * LitElement style render
   */
  static get styles() {
    return [
      super.styles,
      DDDReadingSurface,
      css`
        :host {
          color: light-dark(black, var(--ddd-accent-6));
          display: block;
          position: relative;
          overflow: hidden;
          --outline-player-min-height: 100vh;
          --app-drawer-width: 300px;
          --outline-player-dark: #111111;
          --outline-player-light: #f8f8f8;
          background-color: light-dark(
            var(--outline-player-light),
            var(--outline-player-dark)
          );
        }

        simple-icon-button-lite:not(:defined),
        site-breadcrumb:not(:defined),
        site-rss-button:not(:defined),
        site-print-button:not(:defined),
        site-menu-button:not(:defined),
        site-modal:not(:defined),
        site-git-corner:not(:defined),
        site-menu-button:not(:defined) {
          display: none;
        }

        :host([closed]) {
          --app-drawer-width: 0px;
        }

        :host,
        :host * ::slotted(*) {
          line-height: 1.8;
        }
        :host ul,
        :host * ::slotted(ul),
        :host ol,
        :host * ::slotted(ol) {
          padding-left: 20px;
          margin-left: 20px;
        }
        :host ul,
        :host * ::slotted(ul) {
          list-style-type: disc;
        }
        :host li,
        :host * ::slotted(li) {
          margin-bottom: 6px;
        }

        .layout {
          display: flex;
          min-height: 100vh;
          min-height: -moz-available; /* WebKit-based browsers will ignore this. */
          min-height: -webkit-fill-available; /* Mozilla-based browsers will ignore this. */
          min-height: fill-available;
          /* if the user has set a specific value then override the defaults */
          min-height: var(--outline-player-min-height);
        }
        .content {
          flex: 1;
          min-width: 0;
        }
        .scrim {
          display: none;
        }

        outline-player-navigation {
          --outline-player-dark: var(--outline-player-dark);
        }

        div[main-title] {
          margin-left: 8px;
          font-size: 16px;
          line-height: 22px;
          overflow-wrap: break-word;
          text-overflow: ellipsis;
          display: inline-block;
          word-break: break-word;
        }
        /* the content column may shrink below its widest child (a code
           sample, a wide table), which then scrolls in its own box, so the
           page never runs past the window at 200% zoom (WCAG 1.4.4, 1.4.10) */
        #content,
        main {
          min-width: 0;
          max-width: 100%;
          box-sizing: border-box;
        }
        #content {
          padding: 8px 8px 8px 64px;
        }

        /* Required for HAX */
        :host([edit-mode]) #slot {
          display: none !important;
        }
        /* room above the content for the editor; the sides keep their view
           mode padding so the content column is the same width in both */
        :host([edit-mode]) #contentcontainer {
          padding-top: 32px;
        }
        #contentcontainer {
          max-width: min(840px, 100%);
          box-sizing: border-box;
          display: block;
          margin: 40px;
          padding: 0 16px 16px 16px;
          flex: 1 1 auto;
          min-width: 0;
          transition: var(--ddd-duration-slow, 0.6s) opacity ease-in-out;
          background-color: light-dark(#ffffff, var(--ddd-primary-4));
          color: inherit;
          border-radius: 4px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
        }
        #contentcontainer h-a-x {
          margin: 0;
        }
        site-menu-button {
          display: inline-flex;
        }
        site-print-button {
          display: inline-flex;
        }
        site-active-title {
          --site-active-title-margin: 0px;
          --site-active-title-padding: 0px;
          margin: 0 0 0 24px;
          padding: 0;
          display: block;
        }
        @media screen and (max-width: 640px) {
          #content {
            padding: 8px 8px 8px 8px;
          }
        }
        .drawer {
          width: var(--app-drawer-width, 300px);
          flex-shrink: 0;
          overflow-y: auto;
          box-shadow: 0 0 6px -3px var(--outline-player-dark);
          z-index: calc(var(--ddd-z-modal, 10000) + 6);
          transition: width var(--ddd-duration-normal, 0.3s) ease;
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          height: 100vh;
        }
        @media (max-width: 640px) {
          .drawer {
            position: fixed;
            top: 0;
            left: 0;
            bottom: 0;
            width: 300px;
            transform: translateX(-100%);
            transition: transform var(--ddd-duration-normal, 0.3s) ease;
            height: 100vh;
            overflow-y: auto;
          }
          .drawer.opened {
            transform: translateX(0);
          }
          .scrim {
            display: block;
            position: fixed;
            inset: 0;
            background: rgba(0, 0, 0, 0.7);
            z-index: calc(var(--ddd-z-modal, 10000) + 5);
            opacity: 0;
            pointer-events: none;
            transition: opacity var(--ddd-duration-normal, 0.3s) ease;
          }
          .scrim.opened {
            opacity: 1;
            pointer-events: auto;
          }
        }
        .nav-btns {
          display: flex;
        }
        .nav-btns site-menu-button,
        .nav-btns site-print-button,
        .nav-btns site-modal,
        .nav-btns simple-icon-button-lite {
          display: inline-flex;
          height: var(--ddd-control-height-xs, 32px);
          width: var(--ddd-control-height-xs, 32px);
          margin: 0 16px;
          padding: 0;
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
        }
        site-menu {
          height: calc(100vh - 50px);
          --site-menu-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          --site-menu-active-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          --site-menu-item-active-item-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          color: light-dark(black, var(--ddd-accent-6));
          --map-menu-item-a-active-background-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          --map-menu-item-a-active-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          --map-menu-item-icon-active-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          --site-menu-container-background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          font-family: var(--ddd-font-navigation);
          font-weight: var(--ddd-font-weight-light);
          --site-menu-font-size: var(--ddd-font-size-3xs);
        }
        @media (min-width: 641px) {
          :host([is-logged-in]) .drawer {
            top: -70px;
          }
        }
        site-menu-button {
          --site-menu-button-button-hover-background-color: rgba(0, 0, 0, 0.2);
        }
        site-breadcrumb {
          display: block;
          margin: 24px 24px 0;
        }
        :host([responsive-size="xs"]) site-breadcrumb,
        :host([responsive-size="sm"]) site-breadcrumb {
          display: none;
        }
        :host([responsive-size="xs"]) site-git-corner {
          display: none;
        }
        a:focus-visible,
        button:focus-visible,
        simple-icon-button-lite::part(button):focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "outline-player";
  }
  /**
   * HTMLElement
   */
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("outline-player", "start"),
      css`
        body.dark-mode outline-player {
          background-color: var(--outline-player-dark);
          color: var(--ddd-accent-6);
        }
        body.dark-mode outline-player #contentcontainer {
          background-color: var(--ddd-primary-4);
          color: var(--ddd-accent-6);
        }
        body.dark-mode outline-player .nav-btns site-menu-button,
        body.dark-mode outline-player .nav-btns site-print-button,
        body.dark-mode outline-player .nav-btns site-modal,
        body.dark-mode outline-player .nav-btns simple-icon-button-lite {
          color: var(--ddd-accent-6);
        }
        body.dark-mode outline-player site-breadcrumb {
          --site-breadcrumb-color: var(--ddd-theme-default-linkLight);
          --site-breadcrumb-last-color: var(--ddd-accent-6);
        }
      `,
    ];
  }

  constructor() {
    super();
    // do NOT reassign this.__disposer here: HAXCMSLitElementTheme's
    // constructor already created it and pushed its constructor-time
    // autoruns (editMode/trayStatus/activeItemContent) into it; a fresh
    // array would orphan them so disconnectedCallback never disposes them
    this.closed = false;
    this.opened = true;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      siteNavigation: "Site navigation",
      toggleNavigation: "Toggle navigation",
      searchSite: "Search site",
      search: "Search",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/outline-player.en.json", import.meta.url).href +
        "/../",
    });
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-breadcrumb.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-button.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-print-button.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-title.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-git-corner.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-modal.js"
    );
  }

  connectedCallback() {
    super.connectedCallback();
    this._narrowMQ = globalThis.matchMedia("(max-width: 640px)");
    this._narrowHandler = (e) => this._narrowChanged(e);
    this._narrowMQ.addEventListener("change", this._narrowHandler);
    this._narrowChanged(this._narrowMQ);
    this._escHandler = (e) => {
      if (e.key === "Escape" && this.opened && this.narrow) {
        this._closeDrawer();
      }
    };
    globalThis.addEventListener("keydown", this._escHandler);
  }

  disconnectedCallback() {
    if (this._narrowMQ && this._narrowHandler) {
      this._narrowMQ.removeEventListener("change", this._narrowHandler);
    }
    if (this._escHandler) {
      globalThis.removeEventListener("keydown", this._escHandler);
    }
    super.disconnectedCallback();
  }

  /**
   * Delay importing site-search until we click to open it directly
   */
  siteModalClick(_e) {
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js"
    ).then((_m) => {
      // weird looking but forces focus when it opens the search form
      globalThis.SimpleModal.requestAvailability().querySelector("site-search").shadowRoot.querySelector("simple-fields-field").focus();
    });
  }
  // render function
  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <site-git-corner part="git-corner-btn"></site-git-corner>
      <div class="layout">
        <nav aria-label="${this.t.siteNavigation}" typeof="oer:TableOfContents">
          <div
            class="drawer ${this.opened ? "opened" : ""} ${
              this.closed ? "closed" : ""
            }"
            id="drawer"
            ?inert="${!this.opened}"
          >
            <site-menu></site-menu>
          </div>
        </nav>
        <div
          class="scrim ${this.opened ? "opened" : ""}"
          @click="${this._closeDrawer}"
        ></div>
        <div id="content">
          <header>
            <div class="nav-btns">
              <simple-icon-button-lite
                class="menu-toggle"
                icon="menu"
                label="${this.t.toggleNavigation}"
                aria-expanded="${this.opened}"
                controls="drawer"
                @click="${this._toggleMenu}"
              ></simple-icon-button-lite>
              <site-modal
                @site-modal-click="${this.siteModalClick}"
                ?disabled="${this.editMode}"
                id="searchmodalbtn"
                icon="icons:search"
                title="${this.t.searchSite}"
                button-label="${this.t.search}"
                part="search-btn"
              >
                <site-search></site-search>
              </site-modal>
              <site-print-button part="print-btn"></site-print-button>
              <site-menu-button
                type="prev"
                position="bottom"
              ></site-menu-button>
              <site-menu-button
                type="next"
                position="bottom"
              ></site-menu-button>
            </div>
            <site-breadcrumb part="page-breadcrumb"></site-breadcrumb>
            <site-active-title part="page-title"></site-active-title>
            <div><slot name="title"></slot></div>
          </header>
          <main>
            <article id="contentcontainer" class="ddd-reading">
              <section id="slot"><slot></slot></section>
            </article>
          </main>
        </div>
      </div>
    `;
  }
  _narrowChanged(e) {
    this.narrow = e.matches !== undefined ? e.matches : e.detail.value;
  }
  _openedChanged(value) {
    this.opened = value;
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      ...super.properties,
      schemaMap: { type: Object },
      opened: {
        type: Boolean,
        reflect: true,
      },
      closed: {
        type: Boolean,
        reflect: true,
      },
      activeId: {
        type: String,
      },
      narrow: {
        type: Boolean,
        reflect: true,
      },
    };
  }
  /**
   * LitElement properties changed
   */
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "activeId") {
        this._activeIdChanged(this[propName], oldValue);
      }
      if (propName == "closed") {
        this.dispatchEvent(
          new CustomEvent("closed-changed", {
            detail: {
              value: this[propName],
            },
          }),
        );
      }
      if (propName == "opened") {
        this._syncMenuToggleA11y();
      }
    });
  }
  /**
   * Link menu button to open and closing the side panel.
   */
  _toggleMenu(_e) {
    this.opened = !this.opened;
    this.closed = !this.opened;
    globalThis.dispatchEvent(new Event("resize"));
  }

  _closeDrawer(_e) {
    this.opened = false;
    this.closed = true;
  }
  /**
   * Mirror menu-toggle state onto the inner button so screen readers
   * expose aria-expanded/aria-controls (simple-icon-button-lite does not
   * bind these itself).
   */
  _syncMenuToggleA11y() {
    const toggle =
      this.shadowRoot && this.shadowRoot.querySelector(".menu-toggle");
    if (toggle && toggle.shadowRoot) {
      const btn = toggle.shadowRoot.querySelector("button");
      if (btn) {
        btn.setAttribute("aria-expanded", this.opened ? "true" : "false");
        // the drawer lives in this shadow root, not the button's, so an id
        // could never resolve: reference the element itself
        const drawer = this.shadowRoot.querySelector("#drawer");
        if (drawer && "ariaControlsElements" in btn) {
          btn.ariaControlsElements = [drawer];
        }
      }
    }
  }
  /**
   * active id has changed.
   */
  _activeIdChanged(_newValue, _oldValue) {
    if (this.opened && this.narrow) {
      this.opened = false;
      this.closed = true;
    }
    const reduceMotion =
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    globalThis.scrollTo({
      top: 0,
      left: 0,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this._syncMenuToggleA11y();
    // simple-icon-button-lite upgrades and renders its inner <button> on
    // its own async update cycle after the host's first update, so the sync
    // above can be a silent no-op; run it again once the toggle settles so
    // the inner button is labeled on first render
    const toggle =
      this.shadowRoot && this.shadowRoot.querySelector(".menu-toggle");
    if (toggle && toggle.updateComplete) {
      toggle.updateComplete.then(() => {
        this._syncMenuToggleA11y();
      });
    }

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeId);
        Promise.resolve().then(() => {
          this.activeId = _mobx_val_0;
        });
      }),
    );
  }
}
globalThis.customElements.define(OutlinePlayer.tag, OutlinePlayer);
export { OutlinePlayer };
