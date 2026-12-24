/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { html, css } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { autorun, toJS } from "mobx";
import { varGet } from "@haxtheweb/utils/lib/object-path.js";
import { store } from "./AppHaxStore.js";
import "./app-hax-site-bar.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminControls } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "./app-hax-site-details.js";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";

export class AppHaxSearchResults extends I18NMixin(SimpleColors) {
  // a convention I enjoy so you can change the tag name in 1 place
  static get tag() {
    return "app-hax-search-results";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      siteResultsCarousel: "Site results carousel",
      previous: "Previous",
      previousSites: "Previous sites",
      viewPreviousSites: "View previous sites in the carousel",
      next: "Next",
      nextSites: "Next sites",
      viewNextSites: "View next sites in the carousel",
      sitesShown: "Sites shown: {count}",
      sitesFailed: "Your sites could not be loaded.",
      tryAgain: "Try again",
      noResults: "No results",
      noResultsCreateNewSite: "No results, Create a new site!",
      noArchivedSites: "No archived sites",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/app-hax-search-results.en.json", import.meta.url)
          .href + "/../",
    });
    this.searchItems = [];
    this.displayItems = [];
    this.searchTerm = "";
    this.displayTerm = "";
    this.dark = false;
    this.currentIndex = 1;
    this.totalItems = 0;
    // Default carousel order: sites most recently updated first
    this.sortOption = "newest";
    this.archived = false;
    this.waiting = false;
    this.failed = 0;
    this._retrying = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this.__disposers = [
      autorun(() => {
        const _mobx_val_0 = toJS(store.sitesFailed);
        Promise.resolve().then(() => {
          this.failed = _mobx_val_0;
          // an answer in the same moment would put the words back before a
          // screen reader saw them go
          const wait = this._retryAt ? this._retryAt + 700 - Date.now() : 0;
          setTimeout(
            () => {
              this._retrying = false;
            },
            Math.max(0, wait),
          );
        });
      }),
      autorun(() => {
        const _mobx_val_0 = toJS(store.searchTerm);
        Promise.resolve().then(() => {
          this.searchTerm = _mobx_val_0;
        });
      }),
      autorun(() => {
        const _mobx_val_0 = toJS(store.darkMode);
        Promise.resolve().then(() => {
          this.dark = _mobx_val_0;
        });
      }),
      autorun(() => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          const manifest = _mobx_val_0;
          if (manifest && manifest.items) {
            this.searchItems = manifest.items;
            this.displayItems = [...this.searchItems];
            // Ensure themes data is loaded for thumbnails
            store.loadThemesData().then(() => {
              this.requestUpdate();
            });
          }
        });
      }),
    ];
    this._focusSiteHandler = (e) => {
      const name = e && e.detail ? e.detail.name : "";
      if (name) {
        this._pendingFocus = {
          name,
          until: Date.now() + 15000,
          // a dialog that is still open keeps focus: only show the card
          focus: e.detail.focus !== false,
        };
        this._focusPendingSite();
      }
    };
    globalThis.addEventListener("app-hax-focus-site", this._focusSiteHandler);
  }

  disconnectedCallback() {
    (this.__disposers || []).forEach((dispose) => dispose());
    this.__disposers = [];
    globalThis.removeEventListener(
      "app-hax-focus-site",
      this._focusSiteHandler,
    );
    if (this._resultsObserver) {
      this._resultsObserver.disconnect();
      this._resultsObserver = null;
    }
    super.disconnectedCallback();
  }

  /** whether the cards overflow the row, so the arrows have work to do */
  _measureFit() {
    const el = this.shadowRoot && this.shadowRoot.querySelector("#results");
    if (!el) return;
    const fits = el.scrollWidth <= el.clientWidth + 2;
    if (fits !== this._fits) {
      this._fits = fits;
    }
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // Try again worked and its button is gone: go on from the list it
    // brought (WCAG 2.4.3), unless the person has moved on
    if (this._focusList && !this.waiting) {
      this._focusList = false;
      const at = globalThis.document.activeElement;
      if (!at || at === globalThis.document.body) {
        this.shadowRoot.querySelector(".carousel-container").focus();
      }
    }
    const el = this.shadowRoot && this.shadowRoot.querySelector("#results");
    if (el && !this._resultsObserver && "ResizeObserver" in globalThis) {
      this._resultsObserver = new ResizeObserver(() => this._measureFit());
      this._resultsObserver.observe(el);
    }
    // a new search (or clearing one) starts the row at its first card, not
    // part way along where the last list was scrolled (half a card showing)
    if (
      el &&
      changedProperties.has("searchTerm") &&
      changedProperties.get("searchTerm") !== undefined
    ) {
      // instant: the row scrolls smoothly, which would leave it part way
      el.scrollTo({ left: 0, behavior: "instant" });
      this.currentIndex = 1;
    }
    this._measureFit();
    if (this._pendingFocus) {
      this._focusPendingSite();
    }
  }

  /**
   * After Copy the new site's card takes focus once it is listed, instead
   * of focus landing on whatever card now sits where the old one was
   * (haxtheweb/issues#3542 C14)
   */
  async _focusPendingSite() {
    const pending = this._pendingFocus;
    if (!pending || !this.shadowRoot) return;
    if (Date.now() > pending.until) {
      this._pendingFocus = null;
      return;
    }
    const card = [
      ...this.shadowRoot.querySelectorAll("app-hax-site-bar[data-site-name]"),
    ].find((bar) => bar.getAttribute("data-site-name") === pending.name);
    if (!card) return;
    this._pendingFocus = null;
    await card.updateComplete;
    // inline start: the new card is whole, not half under the row's edge
    // (haxtheweb/issues#3559 S72)
    card.scrollIntoView({
      block: "nearest",
      inline: "start",
      behavior: "instant",
    });
    if (pending.focus && typeof card.focusOptions === "function") {
      card.focusOptions();
    }
  }

  // Site.json is coming from

  static get properties() {
    return {
      ...super.properties,
      searchTerm: { type: String, reflect: true },
      /** the search as typed (case kept) for the empty message */
      displayTerm: { type: String, attribute: "display-term" },
      searchItems: { type: Array },
      displayItems: { type: Array },
      siteUrl: { type: String, attribute: "site-url" },
      currentIndex: { type: Number },
      totalItems: { type: Number },
      sortOption: { type: String, attribute: "sort-option" },
      /** the items are archived sites: shown to restore, not to open */
      archived: { type: Boolean, reflect: true },
      /** the sites list has not answered yet, so none is not "no results" */
      waiting: { type: Boolean },
      /** how many times in a row the sites list was asked for and did not come */
      failed: { type: Number, attribute: false },
      /** Try again was pressed and has not been answered */
      _retrying: { state: true },
      /** every card is in view: no arrows to scroll by */
      _fits: { state: true },
    };
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminControls,
      css`
        :host {
          display: block;
          width: 100%;
          overflow: visible;
          --app-hax-site-card-width: 180px;
          --app-hax-site-card-gap: var(--hax-ui-gap-lg);
          --app-hax-site-card-mobile-min-width: clamp(120px, 30vw, 148px);
        }

        .carousel-container {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: var(--ddd-spacing-6, 24px);
          width: 100%;
          max-width: 1350px;
          margin: 0 auto;
          position: relative;
        }

        /* nothing to page through with 0 or 1 card */
        .scroll-left[hidden],
        .scroll-right[hidden] {
          display: none;
        }

        /* tray pager: 32px outlined icon buttons, as in the admin layer */
        .scroll-left,
        .scroll-right {
          background: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-pill);
          padding: 0;
          cursor: pointer;
          height: var(--hax-ui-row-height);
          width: var(--hax-ui-row-height);
          display: flex;
          align-items: center;
          justify-content: center;
          transition:
            background-color var(--hax-ui-duration) var(--hax-ui-easing),
            border-color var(--hax-ui-duration) var(--hax-ui-easing);
          flex-shrink: 0;
          z-index: 10;
          position: relative;
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }

        .scroll-left:hover:not(:disabled),
        .scroll-right:hover:not(:disabled) {
          background: var(--hax-ui-hover);
          border-color: var(--hax-ui-accent-strong);
        }

        .scroll-left:focus-visible,
        .scroll-right:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }

        .scroll-left:disabled,
        .scroll-right:disabled {
          cursor: not-allowed;
          background: transparent;
          color: var(--hax-ui-line-strong);
          border-color: var(--hax-ui-line);
        }

        #results {
          display: flex;
          flex-wrap: nowrap;
          overflow-x: auto;
          scroll-snap-type: x mandatory;
          scroll-padding-inline: var(--hax-ui-gap-md);
          gap: var(--app-hax-site-card-gap);
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-md)
            var(--hax-ui-gap-lg);
          flex: 1;
          min-width: 0;
          margin: 0;
          list-style: none;
          scroll-behavior: smooth;
          -webkit-overflow-scrolling: touch;
          /* Keep scrollbar visible for multiple interaction methods */
          scrollbar-width: thin;
          scrollbar-color: var(--hax-ui-line-strong) transparent;
        }

        #results::-webkit-scrollbar {
          height: 8px;
        }

        #results::-webkit-scrollbar-track {
          background: transparent;
        }

        #results::-webkit-scrollbar-thumb {
          background: var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-pill);
        }

        #results::-webkit-scrollbar-thumb:hover {
          background: var(--hax-ui-text-muted);
        }

        @media (prefers-reduced-motion: reduce) {
          #results {
            scroll-behavior: auto;
          }
        }

        li {
          flex: 0 0 auto;
          /* the first card in view is always a whole one */
          scroll-snap-align: start;
          width: var(--app-hax-site-card-width);
          min-width: var(--app-hax-site-card-width);
          height: auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
        }

        /* every card in the list takes the tallest card's height, so a
           card with less to say keeps the same shape as its neighbors */
        app-hax-site-bar {
          margin: 0;
          width: 100%;
          flex: 1 1 auto;
        }
        .description {
          max-height: 64px;
          overflow: hidden;
          max-width: 80%;
          text-overflow: ellipsis;
          word-break: break-word;
          font-family: var(--ddd-font-primary, sans-serif);
          font-size: var(--ddd-font-size-xs, 14px);
          line-height: var(--ddd-lh-150, 1.5);
        }

        @media (max-width: 1200px) {
          :host {
            min-width: calc(
              2 * var(--app-hax-site-card-width) +
                var(--app-hax-site-card-gap) + 2 * var(--ddd-spacing-12, 56px)
            );
          }
        }

        @media (max-width: 800px) {
          :host {
            min-width: calc(
              var(--app-hax-site-card-width) + 2 * var(--ddd-spacing-12, 56px)
            );
          }

          app-hax-site-bar {
            --main-banner-width: 60vw;
          }

          .description {
            max-height: 24px;
            font-size: var(--ddd-font-size-3xs, 8px);
            font-family: var(--ddd-font-primary, sans-serif);
          }
        }
        @media (max-width: 640px) {
          :host {
            min-width: 0;
          }
          app-hax-site-bar {
            margin: 0;
            --app-hax-site-card-width: 100%;
          }

          li {
            width: auto;
            min-width: 0;
            height: auto;
            scroll-snap-align: none;
          }

          /* Mobile: hide arrows and use a compact multi-column card layout */
          .scroll-left,
          .scroll-right {
            display: none;
          }

          #results {
            display: grid;
            grid-template-columns: repeat(
              auto-fit,
              minmax(var(--app-hax-site-card-mobile-min-width), 1fr)
            );
            gap: var(--ddd-spacing-2, 8px);
            padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-1, 4px) 0;
            scroll-snap-type: none;
            overflow-x: visible;
            overflow-y: visible;
            scrollbar-width: auto;
            -ms-overflow-style: auto;
          }
          #results::-webkit-scrollbar {
            display: block;
            height: var(--ddd-spacing-1, 4px);
          }
        }
        span[slot="band"] {
          height: var(--ddd-spacing-12, 48px);
          overflow: hidden;
          text-overflow: ellipsis;
          margin-bottom: var(--ddd-spacing-2, 8px);
        }
        :host([dark]) #noResult,
        body.dark-mode #noResult {
          color: var(--ddd-theme-default-limestoneGray, #f5f5f5);
        }

        #failed:not(.sr-only) {
          min-width: 100%;
          padding: var(--ddd-spacing-4, 16px) 0;
          text-align: center;
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        #failed p {
          margin: 0 0 var(--hax-ui-gap-md);
          min-height: 1lh;
        }
        #failed .hax-ui-btn {
          margin: 0 auto;
        }

        #noResult {
          font-family: var(--ddd-font-primary, sans-serif);
          font-size: var(--ddd-font-size-s, 16px);
          color: var(--ddd-theme-default-coalyGray, #444);
          text-align: center;
          padding: var(--ddd-spacing-6, 24px);
          margin: var(--ddd-spacing-4, 16px);
          width: 100%;
          min-width: 100%;
          height: auto;
          display: block;
        }

        /* Screen reader only text */
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
      `,
    ];
  }

  // Return items sorted according to the current sortOption
  getSortedItems() {
    const items = Array.isArray(this.displayItems)
      ? [...this.displayItems]
      : [];
    const sortOption = this.sortOption || "az";

    const getTitle = (item) => {
      return (item.title || "").toString().toLowerCase();
    };

    const getDate = (item, field) => {
      const value = Number(
        varGet(
          item,
          `metadata.site.${field}`,
          varGet(item, "metadata.site.created", 0),
        ),
      );
      return Number.isNaN(value) ? 0 : value;
    };

    const getThemeName = (item) => {
      const themeElement = varGet(item, "metadata.theme.element", "");
      if (
        themeElement &&
        store.themesData &&
        store.themesData[themeElement] &&
        store.themesData[themeElement].name
      ) {
        return store.themesData[themeElement].name.toString().toLowerCase();
      }
      return themeElement.toString().toLowerCase();
    };

    items.sort((a, b) => {
      switch (sortOption) {
        case "za":
          return getTitle(b).localeCompare(getTitle(a));
        case "newest":
          return getDate(b, "updated") - getDate(a, "updated");
        case "oldest":
          return getDate(a, "updated") - getDate(b, "updated");
        case "theme":
          return getThemeName(a).localeCompare(getThemeName(b));
        case "az":
        default:
          return getTitle(a).localeCompare(getTitle(b));
      }
    });

    return items;
  }

  /**
   * What a card is called: the site's title, with its folder name added
   * when another site in the list has the same title, so two sites made
   * from the same Kit ("online-course", "online-course-27") can be told
   * apart (haxtheweb/issues#3508).
   */
  _cardTitles(items = []) {
    const nameOf = (item) =>
      `${
        varGet(item, "metadata.site.name", "") || item.archivedName || ""
      }`.trim();
    const counts = {};
    items.forEach((item) => {
      const key = `${item.title || ""}`.trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    });
    return (item) => {
      const title = `${item.title || ""}`.trim();
      const name = nameOf(item);
      if (
        counts[title.toLowerCase()] > 1 &&
        name !== "" &&
        name.toLowerCase() !== title.toLowerCase()
      ) {
        return `${title} (${name})`;
      }
      return title;
    };
  }

  // ask for the list again. The message empties until the answer, so a
  // second failure is a change and is heard too
  _tryAgain() {
    this._retrying = true;
    this._retryAt = Date.now();
    this._focusList = true;
    store.refreshSiteListing();
  }

  render() {
    // Update total items count based on sorted items
    const itemsToRender = this.getSortedItems();
    this.totalItems = itemsToRender.length;
    const titleOf = this._cardTitles(itemsToRender);
    // a refresh that fails with a list already here leaves it alone
    const showFailed = this.failed > 0 && this.waiting && !this.archived;

    return html`
      <div
        class="carousel-container"
        role="region"
        tabindex="-1"
        aria-label="${this.t.siteResultsCarousel}"
      >
        <!-- a search says how many sites are left, not the whole carousel -->
        <span id="site-count" class="sr-only" role="status"
          >${
            this.searchTerm !== "" && itemsToRender.length > 0
              ? this.t.sitesShown.replace("{count}", () => itemsToRender.length)
              : ""
          }</span
        >
        <simple-tooltip for="scroll-left-btn" position="top"
          >${this.t.previous}</simple-tooltip
        >
        <button
          id="scroll-left-btn"
          class="scroll-left"
          @click="${this.scrollLeft}"
          ?disabled="${this.isAtStart || this.totalItems <= 1}"
          ?hidden="${this.totalItems <= 1 || this._fits}"
          aria-label="${this.t.previousSites}"
          aria-describedby="scroll-left-desc"
        >
          <simple-icon-lite
            icon="hardware:keyboard-arrow-left"
            aria-hidden="true"
          ></simple-icon-lite>
          <span id="scroll-left-desc" class="sr-only"
            >${this.t.viewPreviousSites}</span
          >
        </button>
        <ul id="results" @scroll="${this.handleScroll}">
          ${
            itemsToRender.length > 0
              ? repeat(
                  itemsToRender,
                  // keyed by site so a card (and the focus in it) stays with
                  // its site when the list changes (haxtheweb/issues#3542 C14)
                  (item) => item.id || item.archivedName || item.slug,
                  (item) =>
                    html` <li>
                      <app-hax-site-bar
                        data-site-name="${varGet(
                          item,
                          "metadata.site.name",
                          "",
                        )}"
                        ?dark="${this.dark}"
                        ?archived="${this.archived}"
                        archived-name="${item.archivedName || ""}"
                        site-id="${item.id}"
                        .siteUrl="${item.slug}"
                        .slug="${item.slug}"
                        .image="${this.getThemeImage(item)}"
                        .status="${varGet(item, "metadata.site.status", null)}"
                        last-updated-time="${varGet(
                          item,
                          "metadata.site.updated",
                          0,
                        )}"
                        accent-color="${varGet(
                          item,
                          "metadata.theme.variables.cssVariable",
                          "",
                        )
                          .replace("--simple-colors-default-theme-", "")
                          .replace("-7", "")}"
                      >
                        ${
                          this.archived
                            ? html`<span slot="heading" title="${titleOf(item)}"
                                >${titleOf(item)}</span
                              >`
                            : html`<a
                                slot="heading"
                                href="${item.slug}"
                                data-hax-preload="prerender"
                                tabindex="-1"
                                title="${titleOf(item)}"
                              >
                                ${titleOf(item)}
                              </a>`
                        }
                        <span slot="subHeading">${item.author}</span>
                        <app-hax-site-details
                          slot="band"
                          .details="${this.getItemDetails(item)}"
                          site-id="${item.id}"
                        >
                          <div class="description" slot="pre">
                            ${item.description}
                          </div>
                        </app-hax-site-details>
                      </app-hax-site-bar>
                    </li>`,
                )
              : ``
          }
        </ul>
        ${
          itemsToRender.length === 0 && !this.waiting
            ? html`<div id="noResult" role="status" aria-live="polite">
                ${
                  this.searchTerm !== ""
                    ? html`${this.t.noResults}${" "}<strong
                          >"${this.displayTerm || this.searchTerm}"</strong
                        >`
                    : this.archived
                      ? this.t.noArchivedSites
                      : this.t.noResultsCreateNewSite
                }
              </div>`
            : ``
        }
        <div id="failed" class="${showFailed ? "" : "sr-only"}">
          <!-- always here, so the message is a change a screen reader hears -->
          <p role="alert">
            ${showFailed && !this._retrying ? this.t.sitesFailed : ""}
          </p>
          ${
            showFailed
              ? html`<button
                  type="button"
                  class="hax-ui-btn"
                  @click="${this._tryAgain}"
                >
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.refresh}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.tryAgain}
                </button>`
              : ""
          }
        </div>
        <simple-tooltip for="scroll-right-btn" position="top"
          >${this.t.next}</simple-tooltip
        >
        <button
          id="scroll-right-btn"
          class="scroll-right"
          @click="${this.scrollRight}"
          ?disabled="${this.isAtEnd || this.totalItems <= 1}"
          ?hidden="${this.totalItems <= 1 || this._fits}"
          aria-label="${this.t.nextSites}"
          aria-describedby="scroll-right-desc"
        >
          <simple-icon-lite
            icon="hardware:keyboard-arrow-right"
            aria-hidden="true"
          ></simple-icon-lite>
          <span id="scroll-right-desc" class="sr-only"
            >${this.t.viewNextSites}</span
          >
        </button>
      </div>
    `;
  }

  get isAtStart() {
    const el = this.shadowRoot && this.shadowRoot.querySelector("#results");
    return !el || el.scrollLeft <= 2; // tolerance for sub-pixel scroll
  }

  get isAtEnd() {
    const el = this.shadowRoot && this.shadowRoot.querySelector("#results");
    return !el || el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
  }

  scrollLeft() {
    const el = this.shadowRoot.querySelector("#results");
    if (!el || this.totalItems <= 1) return;

    const itemWidth = 180 + 24;

    // If we're close to the start, snap fully to 0
    if (el.scrollLeft <= itemWidth) {
      el.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      el.scrollBy({ left: -itemWidth, behavior: "smooth" });
    }
  }

  scrollRight() {
    const el = this.shadowRoot.querySelector("#results");
    if (!el || this.totalItems <= 1) return;

    const itemWidth = 180 + 24;
    el.scrollBy({ left: itemWidth, behavior: "smooth" });
  }

  handleScroll(e) {
    if (this.totalItems <= 1) return;

    const resultsEl = e.target;
    const scrollLeft = resultsEl.scrollLeft;
    const scrollWidth = resultsEl.scrollWidth;
    const clientWidth = resultsEl.clientWidth;
    const itemWidth = 180 + 24; // item width + gap

    // Check if we're near the end (within 50px of the end)
    const isNearEnd = scrollLeft + clientWidth >= scrollWidth - 50;

    if (isNearEnd) {
      // If we're near the end, set to last item
      this.currentIndex = this.totalItems;
    } else {
      // Calculate current index based on scroll position
      // Use a threshold-based approach: if more than half of an item is visible, consider it active
      const rawIndex = scrollLeft / itemWidth;
      this.currentIndex = Math.min(
        Math.max(1, Math.floor(rawIndex) + 1),
        this.totalItems,
      );
    }
    this.requestUpdate();
  }

  goToPage(pageNumber) {
    const resultsEl = this.shadowRoot.querySelector("#results");
    const itemWidth = 180 + 24; // item width + gap
    const targetScrollLeft = (pageNumber - 1) * itemWidth;

    resultsEl.scrollTo({
      left: targetScrollLeft,
      behavior: "smooth",
    });

    this.currentIndex = pageNumber;
  }

  getThemeImage(item) {
    const themeElement = varGet(item, "metadata.theme.element", "");
    if (themeElement && store.themesData && store.themesData[themeElement]) {
      let thumbnailPath = store.themesData[themeElement].thumbnail || "";
      if (thumbnailPath && thumbnailPath.startsWith("@haxtheweb/")) {
        // Navigate from current file to simulate node_modules structure and resolve path
        // Current file: elements/app-hax/lib/v2/app-hax-search-results.js
        // Need to go up to webcomponents root, then navigate to the package
        // In node_modules: @haxtheweb/package-name becomes ../../../../@haxtheweb/package-name
        const packagePath = "../../../../" + thumbnailPath;
        thumbnailPath = new URL(packagePath, import.meta.url).href;
      }
      return thumbnailPath;
    }
    return "";
  }

  getItemDetails(item) {
    const details = {
      created: varGet(item, "metadata.site.created", new Date() / 1000),
      updated: varGet(item, "metadata.site.updated", new Date() / 1000),
      pages: varGet(item, "metadata.pageCount", 0),
      url: item.slug,
    };
    return details;
  }

  openedChanged(e) {
    store.appEl.playSound("click");
    if (!e.detail.value) {
      this.shadowRoot
        .querySelector("app-hax-site-details")
        .setAttribute("tabindex", "-1");
    } else {
      this.shadowRoot
        .querySelector("app-hax-site-details")
        .removeAttribute("tabindex");
    }
  }
}
customElements.define(AppHaxSearchResults.tag, AppHaxSearchResults);
