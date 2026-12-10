/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { dddReadingProse } from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { SimpleColorsSuper } from "@haxtheweb/simple-colors/simple-colors.js";
import { SimpleBlogPost } from "@haxtheweb/simple-blog/lib/simple-blog-post.js";
import "@haxtheweb/anchor-behaviors/anchor-behaviors.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button.js";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

/**
 * @title  Simple Blog
 * `A simple blog and associated elements`
 * @haxcms-theme-hidden true
 * @demo demo/index.html
 * @element simple-blog
 * @haxcms-theme-description A simple personal blog with a full-width banner over a list of post cards.
 */
class SimpleBlog extends I18NMixin(
  SimpleColorsSuper(DDDSuper(HAXCMSLitElementTheme)),
) {
  // page content is slotted through simple-blog-post in view mode
  HAXCMSContentShadowStyles() {
    return [
      ...super.HAXCMSContentShadowStyles(),
      ...SimpleBlogPost.elementStyles,
    ];
  }
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("simple-blog"),
      css`
        simple-blog > :is(p, ul, ol, dl, blockquote) {
          padding-block-end: 0;
        }
      `,
    ];
  }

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
          --ddd-theme-body-font-size: var(--ddd-font-size-xxs);
          font-size: var(--ddd-theme-body-font-size, 14px);
          font-family: var(
            --simple-blog-font-body,
            "Open Sans",
            "MundoSans",
            "Helvetica Neue",
            Arial,
            Helvetica,
            sans-serif
          );
          overflow-x: hidden;
          background-color: light-dark(
            var(--ddd-accent-6, #fafafa),
            var(--ddd-primary-4, #121212)
          );
          color: light-dark(#222, var(--ddd-accent-6, #f5f5f5));
          margin: 0;
          padding: 0;
          text-rendering: optimizeLegibility;
          -webkit-font-smoothing: antialiased;
          -moz-font-feature-settings: "liga=1, dlig=1";
          -ms-font-feature-settings: "liga", "dlig";
          -webkit-font-feature-settings: "liga", "dlig";
          -o-font-feature-settings: "liga", "dlig";
          font-feature-settings: "liga", "dlig";
        }
        #backbutton {
          position: fixed;
          top: 0px;
          left: 0px;
          padding: 2px;
          width: var(--ddd-control-height-sm, 40px);
          height: var(--ddd-control-height-sm, 40px);
          margin: 8px;
          z-index: var(--ddd-z-sticky, 200);
          color: light-dark(black, var(--ddd-accent-6, #f5f5f5));
          background-color: light-dark(
            rgba(250, 250, 250, 0.7),
            rgba(10, 10, 10, 0.7)
          );
          opacity: 0.5;
          border-radius: 50%;
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
          /* ensure the back icon contrasts with its circular background */
          --simple-icon-color: light-dark(#000000, #ffffff);
        }
        #backbutton:focus,
        #backbutton:hover {
          opacity: 1;
          color: light-dark(white, var(--ddd-accent-6, #f5f5f5));
          background-color: var(--haxcms-color, black);
        }
        .page,
        .page section {
          width: 99vw;
          min-height: 100vh;
        }
        simple-blog-post {
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
          visibility: hidden;
        }
        :host([selected-page="0"]) simple-blog-post {
          opacity: 0;
          visibility: hidden;
        }
        :host([selected-page="1"]) simple-blog-post {
          visibility: visible;
          opacity: 1;
        }
        :host([is-logged-in]) #backbutton {
          margin-top: 56px;
        }
        a,
        a:active,
        a:hover,
        a:focus {
          color: inherit;
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "simple-blog";
  }
  // render function
  render() {
    return html`
      <div class="page">
        <a class="skip-link" href="#main-content">${this.t.skipToContent}</a>
        ${
          this.selectedPage === 0
            ? html`
                <section>
                  <header>
                    <simple-blog-header></simple-blog-header>
                  </header>
                  <main id="main-content" tabindex="-1">
                    <simple-blog-listing></simple-blog-listing>
                  </main>
                </section>
              `
            : html`<section>
                <simple-icon-button
                  id="backbutton"
                  icon="icons:arrow-back"
                  label="${this.t.backToBlog}"
                  @click="${this._goBack}"
                ></simple-icon-button>
                <simple-tooltip
                  for="backbutton"
                  position="right"
                  offset="14"
                  animation-delay="0"
                  >${this.t.backToListing}
                </simple-tooltip>
                <main id="main-content" tabindex="-1">
                  <article>
                    <simple-blog-post ?edit-mode="${this.editMode}"
                      ><slot></slot
                    ></simple-blog-post>
                  </article>
                  <footer>
                    <simple-blog-footer id="footer"></simple-blog-footer>
                  </footer>
                </main>
              </section>`
        }
      </div>
    `;
  }
  /**
   * Mix in an opened status
   */
  static get properties() {
    return {
      ...super.properties,
      selectedPage: {
        type: Number,
        reflect: true,
        attribute: "selected-page",
      },
    };
  }
  constructor() {
    super();
    // do NOT reassign this.__disposer here: HAXCMSLitElementTheme's
    // constructor already created it and pushed its constructor-time
    // autoruns (editMode/trayStatus/activeItemContent) into it; a fresh
    // array would orphan them so disconnectedCallback never disposes them
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      backToBlog: "Back to blog",
      backToListing: "Back to listing",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/simple-blog.en.json", import.meta.url).href + "/../",
    });
    this.selectedPage = 0;
    setTimeout(() => {
      import("@haxtheweb/simple-blog/lib/simple-blog-header.js");
      import("@haxtheweb/simple-blog/lib/simple-blog-footer.js");
      import("@haxtheweb/simple-blog/lib/simple-blog-listing.js");
    }, 0);
  }
  /**
   * LitElement ready
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // bc of async rendering and this being in a shadow of a shadow
    // we need to pause to ensure its painted
    setTimeout(() => {
      this._setContentContainer();
    }, 0);
  }
  // ensure contentContainer is wired up to the inner simple-blog-post
  // when it is available in the DOM
  _setContentContainer() {
    if (this.shadowRoot) {
      const post = this.shadowRoot.querySelector("simple-blog-post");
      if (post && post.shadowRoot) {
        this.contentContainer =
          post.shadowRoot.querySelector("#contentcontainer");
      }
    }
  }
  // react to selectedPage changes so that when we navigate from the
  // listing view to an individual post we wire up the editor target
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "selectedPage" && this.selectedPage === 1) {
        setTimeout(() => {
          this._setContentContainer();
        }, 0);
      }
    });
  }
  /**
   * attached life cycle
   */
  connectedCallback() {
    super.connectedCallback();
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeId);
        Promise.resolve().then(() => {
          this.activeId = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.location);
        Promise.resolve().then(() => {
          let location = _mobx_val_0;
          this._locationChanged(location);
        });
      }),
    );
  }
  /**
   * Listen for router location changes
   */
  _locationChanged(location) {
    if (!location || typeof location.route === "undefined") return;
    const name = location.route.name;
    if (name === "home" || name === "404") {
      this.selectedPage = 0;
      this.__scrolledFor = "";
    } else {
      // only a move to another page goes to the top: the store re-sends
      // the same location while editing, and scrolling then pulled the
      // window off the block being edited
      const key = location.pathname || name;
      if (key !== this.__scrolledFor && !store.editMode) {
        globalThis.scrollTo({
          top: 0,
          left: 0,
        });
      }
      this.__scrolledFor = key;
      this.selectedPage = 1;
      // @todo hacky timing thing
      setTimeout(() => {
        // try scrolling to the target ID after content gets imported
        globalThis.AnchorBehaviors.getTarget(store.themeElement);
      }, 1000);
    }
    setTimeout(() => {
      globalThis.dispatchEvent(new Event("resize"));
    }, 50);
  }
  /**
   * Reset the active item to reset state
   */
  _goBack(_e) {
    const prevActiveItemId = store.activeId;
    globalThis.history.pushState(null, null, store.location.baseUrl);
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    // should help account for starting on a page where popstate isn't set
    // and also generate data model mirroring
    if (prevActiveItemId) {
      setTimeout(() => {
        let active = this.shadowRoot
          .querySelector("simple-blog-listing")
          .shadowRoot.querySelector(
            'simple-blog-overview[item-id="' + prevActiveItemId + '"]',
          );
        if (active) {
          active.scrollIntoView(true);
          active.focus();
        }
      }, 100);
    } else {
      globalThis.scrollTo({
        top: 0,
        left: 0,
      });
    }
    // Note: json-outline-schema-active-item-changed is automatically dispatched
    // by the store's autorun when activeId changes via the router/popstate flow
    this.selectedPage = 0;
  }
}
globalThis.customElements.define(SimpleBlog.tag, SimpleBlog);
export { SimpleBlog };
