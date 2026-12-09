/**
 * Copyright 2025 The Pennsylvania State University
 * Copyright 2025 NazmanRosman
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
import { autorun, toJS } from "mobx";
import { applyFromStore } from "@haxtheweb/haxcms-elements/lib/core/utils/storeApply.js";
import { HAXCMSInPlaceDrafts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSInPlaceDrafts.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
/**
 * `glossy-portfolio-header`
 *
 * @demo index.html
 * @element glossy-portfolio-header
 */
export class GlossyPortfolioHeader extends HAXCMSInPlaceDrafts(
  DDDSuper(I18NMixin(LitElement)),
) {
  static get tag() {
    return "glossy-portfolio-header";
  }

  /** the saved logo; a picked one is drawn before it is saved */
  get _savedLogo() {
    const m = store.manifest && store.manifest.metadata;
    return m && m.site && m.site.logo ? m.site.logo : "";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      home: "Home",
      siteNameHome: "{name} home",
      site: "Site",
      toggleNavigationMenu: "Toggle navigation menu",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/glossy-portfolio-header.en.json", import.meta.url)
          .href + "/../",
    });
    this.title = "Title";
    this.homeLink = "";
    this.topItems = [];
    this.__disposer = this.__disposer || [];
    this.isOverflow = false;
    this.isOpen = false;
    this.scrollPosition = 0; // Track scroll position
    this.__onScroll = this.scrollFunction.bind(this);
    this.__onKeydown = this._handleKeydown.bind(this);

    //get top level items (items shown on header -- they have no parent)
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.getItemChildren(null));
        applyFromStore(_reaction, () => {
          let items = _mobx_val_0;
          if (items && items.length > 0) {
            this.topItems = [...items];
          }
        });
      }),
    );

    // get home link (lading page slug)
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.homeLink);
        applyFromStore(_reaction, () => {
          this.homeLink = _mobx_val_0;
        });
      }),
    );
  }

  // Lit reactive properties
  static get properties() {
    return {
      ...super.properties,
      title: { type: String },
      thumbnail: { type: String },
      link: { type: String },
      topItems: { type: Array },
      isOverflow: { type: Boolean },
      isOpen: { type: Boolean },
    };
  }

  // Lit scoped styles
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          height: auto;
          --nav-bar-height: 80px;
          --desktop-header-padding: 50px 50px 40px 50px;
        }

        * {
          box-sizing: border-box;
        }

        ul {
          margin: 0;
          padding: 0;
        }

        .container.desktop {
          background: transparent;
          background: #111111;

          /* background: linear-gradient(180deg, rgba(17, 17, 17, 1) 0%, rgba(17, 17, 17, 0) 100%);         */
          background: linear-gradient(
            180deg,
            rgba(17, 17, 17, 1) 0%,
            rgba(17, 17, 17, 0.69) 80%,
            rgba(17, 17, 17, 0) 100%
          );

          display: flex;
          justify-content: space-between;
          align-items: center;
          z-index: 10;
          width: 100vw;
          padding: var(--desktop-header-padding);
          max-height: var(--nav-bar-height);
          font-family: var(--main-font);
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        .logo,
        .logo-link {
          max-height: 40px;
          flex: 0 0 auto;
          position: relative;
          z-index: 10;
        }

        ul {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 50px;
          list-style: none;
        }
        .nav-links li {
          font-weight: 700;
          font-family: var(--main-font);
          flex: 0 1 auto;
          text-align: center;
        }

        a,
        div.header-link {
          all: unset;
          color: var(--text-color);
          text-decoration: none;
          font-weight: 500;
          font-size: 1rem;
        }

        /* white underline when hover */
        a:hover {
          color: var(--text-color);
        }

        /* ----MOBILE HEADER---- */
        .hamburger {
          width: 40px;
          height: 40px;
        }
        .cross {
          height: 20px;
          width: 40px;
        }

        button {
          all: unset;
          cursor: pointer;
          border-radius: 15%;
          height: 55px;
          width: 55px;
          padding: 8px;
          border-radius: 50%;
          display: flex;
          justify-content: center;
          align-items: center;
          box-sizing: border-box;
        }
        button:hover,
        button:focus-visible {
          background-color: #1f1f1f;
        }
        /* Restore a visible keyboard focus ring — "all: unset" strips the default outline */
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }

        a:focus-visible {
          border: 1px solid white;
          border-radius: 10px;
        }

        .logo-hamburger.mobile {
          display: flex;
          justify-content: space-between;
          width: 100%;
          align-items: center;
          padding: 0 50px;
          height: var(--nav-bar-height);
        }

        .container.mobile {
          background-color: var(--bg-color);
          display: flex;
          flex-direction: column;
          width: 100%;
          height: auto;
        }

        ul.mobile {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0;
          width: 100%;
          height: 100%;
        }

        li.mobile,
        a.right-side-item.mobile {
          display: flex;
          flex-direction: column;
          justify-content: center;
          width: 100%;
          text-align: center; /* Centers the text horizontally */
          min-height: 80px;
        }
        /* a long page title wraps inside the row instead of running past the
           edge; "all: unset" on links resets box-sizing, so set it again
           for the padding to stay inside the row */
        a.right-side-item.mobile {
          box-sizing: border-box;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-6);
          overflow-wrap: anywhere;
        }

        a.right-side-item.mobile:active,
        a.right-side-item.mobile:hover,
        a.right-side-item.mobile:focus-visible {
          background-color: #1d1d1d;
          text-decoration: none; /* Ensures underline is removed on hover */
        }

        .nav-menu {
          display: none;
          overflow-y: auto;
          overflow-x: hidden;
          height: calc(100vh - var(--nav-bar-height));
        }
        /* The open menu is a flex row, so without a width its nav shrinks to
           its longest label and sits at the left edge: every item then
           centers in that narrow column and a long title is cut off. The
           nav fills the menu so items center across the whole screen. */
        .nav-menu nav {
          width: 100%;
        }

        /* Extra small devices (phones) */
        /* Make padding, logo and hamburger smaller*/
        @media (max-width: 575.98px) {
          :host {
            --nav-bar-height: 60px;
          }
          .hamburger {
            display: block;
            height: 30px;
            width: 30px;
            flex-shrink: 0;
          }
          .cross {
            height: 15px;
            width: 30px;
            flex-shrink: 0;
          }
          button {
            height: var(--ddd-control-height-sm, 40px);
            width: var(--ddd-control-height-sm, 40px);
          }

          .logo {
            max-height: 30px;
          }

          .logo-hamburger.mobile {
            padding: 15px 15px;
          }
        }

        /* haxtheweb/issues#3431: until the header has measured whether its
           links fit (a server-drawn page, before the theme takes over),
           show one bar, picked by the theme's own breakpoint, instead of
           both stacked. The measurement decides after that. */
        :host(:not([data-measured])) .container.mobile {
          display: none;
        }
        @media (max-width: 800px) {
          :host(:not([data-measured])) .container.desktop {
            display: none;
          }
          :host(:not([data-measured])) .container.mobile {
            display: flex;
          }
        }

        /* Respect reduced-motion: disable the JS-driven opacity transition on the header */
        @media (prefers-reduced-motion: reduce) {
          .container.desktop {
            transition: none !important;
          }
        }
      `,
    ];
  }

  // Lit render the HTML
  render() {
    return html`
      <!-- ------------DESKTOP HEADER--------------- -->
      <div
        class="container desktop"
        @mouseenter="${this.fullOpacity}"
        @mouseleave="${this.halfOpacity}"
      >
        <div class="logo-hamburger desktop">
          <haxcms-in-place address="site:logo" .value="${this._savedLogo}">
            <a
              class="logo-link desktop"
              href="${sanitizeURLValue(this.homeLink, "")}"
              aria-label="${this.t.siteNameHome.replace("{name}", () =>
                store.manifest &&
                store.manifest.metadata &&
                store.manifest.metadata.site &&
                store.manifest.metadata.site.name
                  ? store.manifest.metadata.site.name
                  : this.t.home,
              )}"
              @focus=${this.fullOpacity}
            >
              <img
                class="logo desktop"
                src="${this.inPlaceDraft("site:logo", this._savedLogo)}"
                @error=${this.handleImageError}
                alt=""
              /> </a
          ></haxcms-in-place>
        </div>
        <nav aria-label="${this.t.site}">
          <ul class="nav-links desktop">
            ${Array.from(this.topItems).map(
              (item) => html`
                <li>
                  <a
                    class="right-side-item desktop"
                    href="${item.slug}"
                    @focus=${this.fullOpacity}
                  >
                    <div class="header-link desktop">${item.title}</div>
                  </a>
                </li>
              `,
            )}
          </ul>
        </nav>
      </div>

      <!-- -----------MOBILE HEADER--------------- -->
      <div class="container mobile">
        <div class="logo-hamburger mobile">
          <haxcms-in-place address="site:logo" .value="${this._savedLogo}">
            <a
              class="logo-link mobile"
              href="${sanitizeURLValue(this.homeLink, "")}"
              aria-label="${this.t.siteNameHome.replace("{name}", () =>
                store.manifest &&
                store.manifest.metadata &&
                store.manifest.metadata.site &&
                store.manifest.metadata.site.name
                  ? store.manifest.metadata.site.name
                  : this.t.home,
              )}"
              @click="${this.closeHamburger}"
            >
              <img
                class="logo mobile"
                src="${this.inPlaceDraft("site:logo", this._savedLogo)}"
                @error=${this.handleImageError}
                alt=""
              /> </a
          ></haxcms-in-place>

          <!-- hamburger/close button -->
          <button
            @click="${this.toggleHamburger}"
            aria-label="${this.t.toggleNavigationMenu}"
            aria-expanded="${this.isOpen}"
            aria-controls="mobile-nav-menu"
          >
            ${
              this.isOpen
                ? html`
                    <svg
                      class="cross mobile"
                      version="1.1"
                      id="Layer_1"
                      xmlns="http://www.w3.org/2000/svg"
                      xmlns:xlink="http://www.w3.org/1999/xlink"
                      x="0px"
                      y="0px"
                      width="122.878px"
                      height="122.88px"
                      viewBox="0 0 122.878 122.88"
                      enable-background="new 0 0 122.878 122.88"
                      xml:space="preserve"
                    >
                      <g>
                        <path
                          d="M1.426,8.313c-1.901-1.901-1.901-4.984,0-6.886c1.901-1.902,4.984-1.902,6.886,0l53.127,53.127l53.127-53.127 c1.901-1.902,4.984-1.902,6.887,0c1.901,1.901,1.901,4.985,0,6.886L68.324,61.439l53.128,53.128c1.901,1.901,1.901,4.984,0,6.886 c-1.902,1.902-4.985,1.902-6.887,0L61.438,68.326L8.312,121.453c-1.901,1.902-4.984,1.902-6.886,0 c-1.901-1.901-1.901-4.984,0-6.886l53.127-53.128L1.426,8.313L1.426,8.313z"
                          fill="white"
                        />
                      </g>
                    </svg>
                  `
                : html`
                    <svg
                      class="hamburger mobile"
                      width="800px"
                      height="800px"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <g id="SVGRepo_bgCarrier" stroke-width="0" />
                      <g
                        id="SVGRepo_tracerCarrier"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                      <g id="SVGRepo_iconCarrier">
                        <path
                          d="M4 18L20 18"
                          stroke="#ffffff"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                        <path
                          d="M4 12L20 12"
                          stroke="#ffffff"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                        <path
                          d="M4 6L20 6"
                          stroke="#ffffff"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                      </g>
                    </svg>
                  `
            }
          </button>
        </div>
        <div class="mobile nav-menu" id="mobile-nav-menu">
          <nav aria-label="${this.t.site}">
            <ul class="nav-links mobile">
              ${Array.from(this.topItems).map(
                (item) => html`
                  <li class="mobile">
                    <a
                      class="right-side-item mobile"
                      href="${item.slug}"
                      @click="${this.closeHamburger}"
                    >
                      <div class="header-link mobile">${item.title}</div>
                    </a>
                  </li>
                `,
              )}
            </ul>
          </nav>
        </div>
      </div>
    `;
  }

  _toggleHamburger() {
    // this._checkOverflow();
    if (this.isOpen === true) {
      this.closeHamburger();
    } else if (this.isOpen === false) {
      this.openHamburger();
    }
  }

  openHamburger() {
    let nav = this.renderRoot.querySelector(".nav-menu");
    this.isOpen = true; //
    nav.style.display = "flex"; // Show the mobile menu
    // the page can't scroll while the menu is open, so the menu ends at the
    // bottom of the screen wherever it starts (a bar above it, like the HAX
    // network bar, pushes it down) and scrolls inside itself
    nav.style.height = `${Math.max(0, globalThis.innerHeight - nav.getBoundingClientRect().top)}px`;
    globalThis.document.body.classList.add("no-scroll"); // Disable scrolling on the body
  }
  closeHamburger() {
    let nav = this.renderRoot.querySelector(".nav-menu");
    this.isOpen = false; //
    nav.style.display = "none"; // Hide the mobile menu
    globalThis.document.body.classList.remove("no-scroll"); // Re-enable scrolling on the body
  }

  // Close the mobile menu when Escape is pressed (WCAG 2.1.2 No keyboard trap)
  _handleKeydown(e) {
    if (e.key === "Escape" && this.isOpen) {
      this.closeHamburger();
    }
  }

  toggleHamburger() {
    const reduceMotion =
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion && globalThis.document.startViewTransition) {
      const transition = globalThis.document.startViewTransition(() => {
        this._toggleHamburger();
      });
      transition.ready.catch(() => {});
    } else {
      this._toggleHamburger();
    }
  }

  firstUpdated(_changedProperties) {
    // window resize observer for mobile menu
    // NOTE: an event listener works for this too, but only for manual resizing and not in
    //       certain cases when the window is popped out via minimize or dragging
    const desktopHeader = this.renderRoot.querySelector(".container.desktop");
    if (desktopHeader) {
      this._resizeObserver = new ResizeObserver(() => {
        this._checkOverflow();
      });
      this._resizeObserver.observe(desktopHeader);
    }
    requestAnimationFrame(() => this._checkOverflow());

    globalThis.addEventListener("scroll", this.__onScroll);
    globalThis.addEventListener("keydown", this.__onKeydown);
  }
  disconnectedCallback() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    globalThis.removeEventListener("scroll", this.__onScroll);
    globalThis.removeEventListener("keydown", this.__onKeydown);
    // dispose the store reactions so a detached header stops reacting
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

  scrollFunction() {
    // Throttle scroll handling to a single pass per animation frame
    if (this.__scrollTicking) {
      return;
    }
    this.__scrollTicking = true;
    requestAnimationFrame(() => {
      const scrollTop =
        globalThis.scrollY || globalThis.document.documentElement.scrollTop;
      this.scrollPosition = scrollTop;
      if (scrollTop > 50) {
        this.halfOpacity();
      } else {
        this.fullOpacity();
      }
      this.__scrollTicking = false;
    });
  }

  fullOpacity() {
    const desktopContainer =
      this.renderRoot.querySelector(".container.desktop");

    desktopContainer.style.transition = "opacity 0.3s ease-in-out";
    desktopContainer.style.opacity = "1";
  }
  halfOpacity() {
    const desktopContainer =
      this.renderRoot.querySelector(".container.desktop");

    if (this.scrollPosition > 50) {
      desktopContainer.style.transition = "opacity 0.3s ease-in-out";
      desktopContainer.style.opacity = "0.4";
    }
  }

  // checks children of nav on resize for mobile menu
  _checkOverflow() {
    const desktopHeader = this.renderRoot.querySelector(".container.desktop");
    const mobileHeader = this.renderRoot.querySelector(".container.mobile");
    // the measurement takes over from the first-paint default above
    if (!this.hasAttribute("data-measured")) {
      this.setAttribute("data-measured", "");
    }

    if (desktopHeader) {
      const items = Array.from(desktopHeader.children);
      const availableWidth = desktopHeader.clientWidth - 100;

      let usedWidth = 0;
      // render();
      for (const item of items) {
        usedWidth += item.offsetWidth + 25;

        if (usedWidth > availableWidth) {
          // Show mobile header
          this.isOverflow = true;
          desktopHeader.style.visibility = "hidden"; // Hide desktop header
          desktopHeader.style.height = "0px"; // Hide desktop header
          desktopHeader.style.padding = "0px 50px"; // Hide desktop header
          mobileHeader.style.display = "flex"; // Show mobile header
        } else {
          // show desktop header
          this.isOverflow = false;
          desktopHeader.style.visibility = "visible"; // Show desktop header
          desktopHeader.style.padding = "var(--desktop-header-padding)"; // Hide desktop header
          desktopHeader.style.height = "auto"; // Show desktop header
          mobileHeader.style.display = "none"; // Hide mobile header
          globalThis.document.body.classList.remove("no-scroll");
          this.closeHamburger();
        }

        this.requestUpdate();
      }
    }
  }

  // hide the logo image if it fails to load (removed external icons8 fallback dependency)
  handleImageError(event) {
    const img = event.target;
    img.style.visibility = "hidden";
  }
}

globalThis.customElements.define(
  GlossyPortfolioHeader.tag,
  GlossyPortfolioHeader,
);
