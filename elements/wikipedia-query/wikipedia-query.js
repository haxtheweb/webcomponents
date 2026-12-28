/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { IntersectionObserverMixin } from "@haxtheweb/intersection-element/lib/IntersectionObserverMixin.js";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
/**
 * `wikipedia-query`
 * `Query and present information from wikipedia.`
 * @demo demo/index.html
 * @element wikipedia-query
 */
const escapeAttr = (value) =>
  String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

class WikipediaQuery extends IntersectionObserverMixin(I18NMixin(DDD)) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      super.styles,
      DDDBlockStyles,
      css`
        :host {
          display: block;
          --wikipedia-query-body-height: auto;
          --wikipedia-query-background-color: transparent;
        }
        :host [hidden] {
          display: none;
        }
        .ddd-block {
          --ddd-block-background: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-potentialMidnight)
          );
        }
        /* the chip carries a serif W, the Wikipedia mark */
        .ddd-block-chip {
          font-family: Georgia, "Times New Roman", serif;
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          line-height: var(--ddd-lh-100);
        }
        :host([data-primary]) h3 {
          color: var(--ddd-theme-primary);
        }
        #result {
          height: var(--wikipedia-query-body-height);
          overflow: auto;
          padding: var(--ddd-spacing-3) var(--ddd-spacing-4);
          line-height: var(--ddd-lh-150);
          font-size: var(--ddd-font-size-4xs);
        }
        #result > :first-child {
          margin-top: var(--ddd-spacing-0);
        }
        #result > :last-child {
          margin-bottom: var(--ddd-spacing-0);
        }
        citation-element {
          background-color: var(--wikipedia-query-background-color);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          border-top: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
          font-size: var(--ddd-font-size-5xs);
          line-height: var(--ddd-lh-150);
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
      `,
    ];
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      fromWikipedia: "From Wikipedia",
      reading: "Reading",
      readFullArticle: "Read the full article on Wikipedia",
      couldNotLoad:
        "The article could not be loaded. Use the link above to read it on Wikipedia.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/wikipedia-query.en.json", import.meta.url).href +
        "/../",
    });
    this.hideTitle = false;
    const FALLBACK_LANG = "en";
    const docBody = globalThis.document && globalThis.document.body;
    const docRoot = globalThis.document && globalThis.document.documentElement;
    const language =
      (docBody && docBody.getAttribute("xml:lang")) ||
      (docBody && docBody.getAttribute("lang")) ||
      (docRoot && docRoot.getAttribute("xml:lang")) ||
      (docRoot && docRoot.getAttribute("lang")) ||
      (globalThis.navigator && globalThis.navigator.language) ||
      FALLBACK_LANG;
    this.language = language.split("-")[0];
    this.headers = {
      cache: "force-cache",
    };
    let date = new Date(Date.now());
    this.__now =
      date.getDate() + "/" + (date.getMonth() + 1) + "/" + date.getFullYear();
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "wikipedia-query";
  }
  /**
   * Link to the full article on Wikipedia, or empty without a search
   */
  get articleUrl() {
    if (!this.search) {
      return "";
    }
    return `https://${this.language || "en"}.wikipedia.org/wiki/${encodeURIComponent(String(this.search).replace(/ /g, "_"))}`;
  }
  // LitElement render function
  render() {
    const articleUrl = this.articleUrl;
    return html` ${
      this.elementVisible
        ? html`<div class="ddd-block">
            ${renderDDDBlockHeader({
              icon: "hax:encyclopedia",
              label: this.hideTitle ? this.t.fromWikipedia : this.t.reading,
              after: html`<h3
                class="ddd-block-title"
                .hidden="${this.hideTitle}"
                part="heading-3"
              >
                ${this._title}
              </h3>`,
              actions: articleUrl
                ? html`<a
                    class="ddd-block-action"
                    href="${articleUrl}"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="${this.t.readFullArticle}"
                    title="${this.t.readFullArticle}"
                    ><simple-icon-lite
                      icon="icons:open-in-new"
                      aria-hidden="true"
                    ></simple-icon-lite
                  ></a>`
                : null,
            })}
            <div id="result"></div>
            <citation-element
              creator="{Wikipedia contributors}"
              scope="sibling"
              license="by-sa"
              title="${this.search} --- {Wikipedia}{,} The Free Encyclopedia"
              source="https://${
                this.language
              }.wikipedia.org/w/index.php?title=${this.search}"
              date="${this.__now}"
            ></citation-element>
          </div>`
        : ``
    }`;
  }
  updateArticle(search, headers, language) {
    fetch(
      `https://${language}.wikipedia.org/w/api.php?origin=*&action=query&titles=${search}&prop=extracts&format=json`,
      headers,
    )
      .then((response) => {
        if (response.ok) return response.json();
      })
      .then((json) => {
        this.handleResponse(json);
      })
      .catch(() => {
        this._showLoadError();
      });
  }
  /**
   * Say so when the article cannot be fetched (offline, blocked, a bad
   * search), instead of leaving an empty block
   */
  _showLoadError() {
    const result = this.shadowRoot && this.shadowRoot.querySelector("#result");
    if (result) {
      result.setAttribute("role", "status");
      result.textContent = this.t.couldNotLoad;
    }
  }
  /**
   * LitElement properties updated
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Derive _title from search/title in willUpdate so the reactive set
    // batches into the current update cycle. Setting it in updated()
    // scheduled a redundant second update (Lit change-in-update warning).
    if (changedProperties.has("search")) {
      if (this.title) {
        this._title = this.title;
      } else {
        this._title = this.search.replace("_", " ") + " Wikipedia article";
      }
    }
    if (changedProperties.has("title")) {
      if (this.title) {
        this._title = this.title;
      }
    }
  }
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      // element is visible, now we can search
      if (propName == "elementVisible" && this[propName]) {
        import("@haxtheweb/citation-element/citation-element.js");
      }
      if (
        ["elementVisible", "search", "headers", "language"].includes(
          propName,
        ) &&
        this.search &&
        this.headers &&
        this.elementVisible &&
        this.language
      ) {
        clearTimeout(this._debounce);
        this._debounce = setTimeout(() => {
          this.updateArticle(this.search, this.headers, this.language);
        }, 10);
      }
    });
  }
  static get properties() {
    let props = {};
    if (super.properties) {
      props = super.properties;
    }
    return {
      ...props,
      title: {
        type: String,
      },
      __now: {
        type: String,
      },
      _title: {
        type: String,
      },
      headers: {
        type: Object,
      },
      /**
       * hideTitle
       */
      hideTitle: {
        type: Boolean,
        attribute: "hide-title",
      },
      /**
       * Search string.
       */
      search: {
        type: String,
      },
      /**
       * Two letter language abbreviation used by
       * Wikipedia (ex: Spanish = "es").
       */
      language: {
        type: String,
      },
    };
  }
  /**
   * Process response from wikipedia.
   */
  handleResponse(response) {
    let shown = false;
    // the key of pages is a number so need to look for it
    if (typeof response !== typeof undefined && response.query) {
      for (let key in response.query.pages) {
        // skip anything that's prototype object
        if (!Object.prototype.hasOwnProperty.call(response.query.pages, key))
          continue;
        // load object response, double check we have an extract
        if (
          response.query.pages[key].extract &&
          this.shadowRoot &&
          this.shadowRoot.querySelector("#result")
        ) {
          // security (JS-XSS): sanitize network HTML from Wikipedia API
          // before assigning to innerHTML (neutralizes onerror/javascript:/iframe/svg)
          const html = sanitizeHTMLString(response.query.pages[key].extract);
          // need to innerHTML this or it won't set
          this.shadowRoot.querySelector("#result").removeAttribute("role");
          this.shadowRoot.querySelector("#result").innerHTML = html;
          shown = true;
        }
      }
    }
    if (!shown) {
      this._showLoadError();
    }
  }
  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      progressiveEnhancement: "haxprogressiveEnhancement",
      gizmoRegistration: "haxgizmoRegistration",
    };
  }
  /**
   * Hook for HAX progressive enhancement: a link to the article for RSS, bots
   * and readers without JavaScript (the article itself is fetched client side).
   */
  haxprogressiveEnhancement(_el) {
    const search = this.search || this.title;
    if (!search) {
      return "";
    }
    const language = this.language || "en";
    return `<a href="https://${escapeAttr(language)}.wikipedia.org/wiki/${encodeURIComponent(String(search).replace(/ /g, "_"))}">${escapeAttr(this.title || search)}</a>`;
  }
  /**
   * @see haxHooks: gizmoRegistration
   */
  haxgizmoRegistration(store) {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `wikipedia-query.haxProperties`,
          localesPath:
            new URL("./locales/wikipedia-query.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
    // ensure that this is a valid type of gizmo for endpoints
    // this is nessecary because wikipedia-query wants to be the sole
    // provider of display for things coming off the API
    store.validGizmoTypes.push("wikipedia");
    if (!store.appList.some((app) => this._searchesSameWikipedia(app))) {
      globalThis.dispatchEvent(
        new CustomEvent("hax-register-app", {
          bubbles: false,
          composed: false,
          cancelable: false,
          detail: this.haxAppDetails,
        }),
      );
    }
  }
  /**
   * Whether a listed source already searches this language's Wikipedia. A
   * backend may send the search through its own address, so the pages its
   * results link to are checked as well as the connection.
   */
  _searchesSameWikipedia(app) {
    const host = `${this.language}.wikipedia.org`;
    const connection = (app && app.connection) || {};
    if (connection.url === host) {
      return true;
    }
    const source =
      connection.operations?.browse?.resultMap?.gizmo?._url_source || "";
    return String(source).startsWith(`https://${host}/`);
  }
  // return valid appStore spec for how to connect to the wikipedia API
  get haxAppDetails() {
    return {
      details: {
        // core lists the English one as "Wikipedia"; another language is a
        // second source, so its name says which
        title:
          this.language === "en"
            ? "Wikipedia"
            : `Wikipedia (${String(this.language).toUpperCase()})`,
        icon: "account-balance",
        color: "grey",
        author: "Wikimedia",
        description: "Encyclopedia of the world.",
        status: "available",
        tags: [
          "Search",
          "source",
          "wikipedia",
          "content",
          "encyclopedia",
          "wiki",
        ],
      },
      connection: {
        protocol: "https",
        url: this.language + ".wikipedia.org",
        data: {
          action: "query",
          list: "search",
          format: "json",
          origin: "*",
        },
        operations: {
          browse: {
            method: "GET",
            endPoint: "w/api.php",
            pagination: {
              style: "offset",
              props: {
                offset: "sroffset",
              },
            },
            search: {
              srsearch: {
                title: "Search",
                type: "string",
              },
            },
            data: {},
            resultMap: {
              image:
                "https://" +
                this.language +
                ".wikipedia.org/static/images/project-logos/enwiki.png",
              defaultGizmoType: "wikipedia",
              items: "query.search",
              preview: {
                title: "title",
                details: "snippet",
                id: "title",
              },
              gizmo: {
                _url_source:
                  "https://" + this.language + ".wikipedia.org/wiki/<%= id %>",
                id: "title",
                title: "title",
                caption: "snippet",
                description: "snippet",
              },
            },
          },
        },
      },
    };
  }
  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}
globalThis.customElements.define(WikipediaQuery.tag, WikipediaQuery);
export { WikipediaQuery };
