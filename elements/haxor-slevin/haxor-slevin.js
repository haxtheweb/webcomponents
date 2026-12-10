/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { SimpleColorsSuper } from "@haxtheweb/simple-colors/simple-colors.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { varExists, varGet } from "@haxtheweb/utils/lib/object-path.js";
import "@haxtheweb/anchor-behaviors/anchor-behaviors.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-region.js";
import "@haxtheweb/full-width-image/full-width-image.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/query/site-query.js";
import "@haxtheweb/date-card/lib/date-chip.js";
import "@haxtheweb/accent-card/accent-card.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";
/**
 * @title Haxor blog
 * `A theme for blogs and personal sites`
 * @haxcms-theme-hidden true
 * @demo demo/index.html
 * @element haxor-slevin
 * @haxcms-theme-description A personal blog of dated post cards in one centered column.
 */
class HaxorSlevin extends I18NMixin(
  HAXCMSThemeParts(SimpleColorsSuper(DDDSuper(HAXCMSLitElementTheme))),
) {
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("haxor-slevin", "start"),
    ];
  }

  static get styles() {
    return [
      super.styles,
      DDDReadingSurface,
      css`
        /* reading pass adjustments for this theme */
        #slot {
          padding-block-start: var(--ddd-spacing-6);
        }

        /* a focus ring that reads on light and dark surfaces; outlines also
           survive forced colors, where box-shadows and backgrounds vanish */
        /* the link wraps a whole card: a block box gives its focus ring a
           real outline instead of one around empty inline fragments */
        /* logged in: the post image's in-place wrapper keeps its full width */
        .image-field[available] {
          display: block;
          max-width: none;
          border-radius: 0;
        }
        .article-link {
          display: block;
        }
        /* logged in: a post card is not one link. The title is the post's
           link, a cover link under the values opens the post from the rest
           of the card, and the title and description sit above it so their
           pencils can be reached; elsewhere on the card is its image's */
        .in-place-card {
          position: relative;
          display: block;
        }
        .in-place-card > .card-image[available] {
          display: block;
          max-width: none;
          border-radius: 0;
        }
        .in-place-card a.cover {
          position: absolute;
          inset: 0;
          z-index: 1;
        }
        .in-place-card accent-card haxcms-in-place[available] {
          z-index: 2;
        }
        .in-place-card a.card-title {
          color: inherit;
          text-decoration: none;
        }
        .in-place-card:hover a.card-title {
          text-decoration: underline;
        }
        .in-place-card a.card-title:focus-visible,
        .article-link:focus-visible {
          outline: 2px solid
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            );
          outline-offset: 2px;
        }
      `,
      css`
        :host {
          display: block;
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          transition:
            var(--ddd-duration-slow, 0.6s) ease-in-out color,
            var(--ddd-duration-slow, 0.6s) ease-in-out background-color;
        }
        site-modal:not(:defined),
        site-rss-button:not(:defined),
        site-share-widget:not(:defined),
        site-active-title:not(:defined),
        site-git-corner:not(:defined),
        social-share-link:not(:defined) {
          display: none;
        }
        :host([hidden]) {
          display: none;
        }

        /**
        * Hide the slotted content during edit mode. This must be here to work.
        */
        :host([edit-mode]) #slot {
          display: none;
        }
        :host([edit-mode]) accent-card {
          opacity: var(--ddd-opacity-20, 0.2);
          pointer-events: none;
        }
        accent-card {
          overflow: hidden;
          font-weight: normal;
        }
        #slot {
          min-height: 50vh;
        }
        site-active-title {
          font-size: 36px;
        }
        site-modal {
          display: inline-flex;
        }
        .wrapper {
          padding-bottom: 80px;
          padding-top: 64px;
        }
        #home {
          max-width: 1032px;
          padding-left: 20px;
          padding-right: 20px;
          margin: 0 auto;
        }
        .home-title {
          font-size: var(--ddd-font-size-xl);
          font-weight: var(--ddd-font-weight-bold);
          text-align: center;
          margin: 0 0 var(--ddd-spacing-6);
          padding: 0 var(--ddd-spacing-4);
          overflow-wrap: anywhere;
        }
        :host([selected-page="1"]) #home {
          display: none;
        }
        :host([selected-page="0"]) .contentcontainer-wrapper {
          display: none;
        }
        .contentcontainer-wrapper {
          max-width: 900px;
          margin: 0 auto;
          box-sizing: border-box;
          padding-left: 20px;
          padding-right: 20px;
        }
        full-width-image {
          --full-width-image-font-size: 54px;
        }
        date-chip {
          float: right;
          --date-chip-font-size: 40px;
          --date-chip-month-font-size: 24px;
          margin: -64px 16px 16px;
        }
        .article-link,
        .article-link-bottom {
          text-decoration: none;
          opacity: 0.9;
          filter: saturate(30%);
          transition:
            var(--ddd-duration-normal, 0.3s) ease-in-out opacity,
            var(--ddd-duration-normal, 0.3s) ease-in-out filter;
          cursor: pointer;
        }
        .article-link:nth-of-type(1) {
          filter: saturate(80%);
        }
        .article-link:nth-of-type(2n) {
          filter: saturate(30%);
        }
        .article-link accent-card::part(image) {
          filter: saturate(0%);
          transition: var(--ddd-duration-normal, 0.3s) ease-in-out all;
        }
        .article-link:nth-of-type(1) accent-card::part(image) {
          filter: saturate(80%);
        }
        .article-link:nth-of-type(2n) accent-card::part(image) {
          filter: saturate(30%);
        }
        .article-link:focus accent-card::part(image),
        .article-link:hover accent-card::part(image) {
          filter: saturate(200%);
        }
        .article-link-bottom:focus,
        .article-link-bottom:hover,
        .article-link:focus,
        .article-link:hover {
          opacity: 1;
          filter: saturate(100%);
        }
        .article-link:hover span {
          text-decoration: underline;
        }
        .header-wrapper {
          padding: var(--ddd-spacing-3) var(--ddd-spacing-6);
          display: flex;
          margin: 0 auto;
          z-index: 100;
          color: var(--ddd-theme-default-white);
          justify-content: center;
          box-shadow: var(--ddd-boxShadow-md);
          background-color: var(--ddd-theme-default-coalyGray);
        }
        .header-wrapper div {
          display: inline-flex;
        }
        .backbutton {
          height: 54px;
          cursor: pointer;
          text-align: center;
          line-height: 32px;
          background-color: transparent;
          border: none;
          display: inline-flex;
          color: var(--ddd-theme-default-white);
          min-width: 100px;
          text-transform: unset;
          margin: 0px var(--ddd-spacing-4);
        }

        .social-float {
          top: 160px;
          position: fixed;
          z-index: 99;
          margin-left: max(-10vw, -96px);
          opacity: 1;
          transition: var(--ddd-duration-normal, 0.3s) opacity
            var(--ddd-timing-linear, linear);
        }
        .social-float.disable-items {
          pointer-events: none;
          opacity: var(--ddd-opacity-20, 0.2) !important;
        }
        .social-float ul {
          padding: 0;
          margin: 0;
          list-style: none;
        }

        site-share-widget {
          --site-share-widget-bg: var(
            --haxcms-color,
            var(--ddd-theme-default-link)
          );
        }
        site-share-widget:hover,
        site-share-widget:focus,
        site-share-widget:active {
          --site-share-widget-bg: var(
            --haxcms-system-action-color,
            var(--ddd-theme-default-beaverBlue)
          );
        }

        social-share-link {
          --social-share-button-color: var(--ddd-theme-default-white);
          --social-share-button-bg: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-beaverBlue)
          );
          --social-share-button-padding: 8px;
          --social-share-button-border-radius: 50%;
          --social-share-button-hover-bg: light-dark(
            var(--ddd-theme-default-beaverBlue),
            var(--ddd-theme-default-link)
          );
          --social-share-button-hover-color: var(--ddd-theme-default-white);
        }

        .annoy-user {
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          background-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-coalyGray)
          );
          display: block;
          position: fixed;
          bottom: 0;
          left: 0;
          overflow: hidden;
          right: 0;
          box-shadow: 0 -3px 10px 0 rgba(0, 0, 0, 0.0785);
          padding: 10px 0;
          height: 36px;
          z-index: 100;
          opacity: 1;
          transition: var(--ddd-duration-normal, 0.3s) opacity
            var(--ddd-timing-linear, linear);
        }
        .annoy-user.disable-items {
          pointer-events: none;
          opacity: 0 !important;
        }
        simple-icon-lite {
          height: var(--ddd-icon-sm);
          width: var(--ddd-icon-sm);
          --simple-icon-height: var(--ddd-icon-sm);
          --simple-icon-width: var(--ddd-icon-sm);
          display: flex;
          padding-right: 20px;
        }
        .annoy-user span {
          flex: 1 1 auto;
          height: 40px;
          display: flex;
          vertical-align: middle;
          line-height: 40px;
        }
        .annoy-inner strong {
          padding: 0 4px;
        }
        .annoy-user .rss {
          margin-left: 50px;
        }
        .annoy-inner {
          max-width: 800px;
          margin: 0 auto;
          display: flex;
        }
        .subtitle {
          font-family:
            "Lucida Grande", "Lucida Sans Unicode", "Lucida Sans", Geneva,
            Arial, sans-serif;
          letter-spacing: -0.02em;
          font-weight: 300;
          font-style: normal;
          letter-spacing: 0;
          font-size: 28px;
          line-height: 1.22;
          letter-spacing: -0.012em;
        }
        site-rss-button {
          margin: 0 4px;
          padding: 0;
          color: var(--ddd-theme-default-coalyGray);
          --site-rss-color: var(--ddd-theme-default-white);
          --site-rss-bg-color: var(--ddd-theme-default-link);
          --site-rss-simple-icon-button-padding: 0 4px;
          --site-rss-simple-icon-button-margin: 0;
        }

        @media screen and (max-width: 800px) {
          #contentcontainer,
          #home {
            padding-left: 8px;
            padding-right: 8px;
            transition: var(--ddd-duration-slow, 0.6s) opacity ease-in-out;
          }
          .hide-small {
            display: none !important;
          }
          .annoy-user {
            display: none;
          }
        }
        a:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .backbutton::part(button):focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
      `,
    ];
  }
  render() {
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <header class="header-wrapper">
        <div>
          <site-modal
            @site-modal-click="${this.siteModalClick}"
            icon="icons:search"
            title="${this.t.searchSite}"
            button-label="${this.t.search}"
            dark
          >
            <site-search></site-search>
          </site-modal>
        </div>
        <div>
          <haxcms-in-place address="site:icon" .value="${this.icon}"
            ><simple-icon-button-lite
              class="backbutton"
              label="${this.t.home}"
              @click="${this._goBack}"
              icon="${this.inPlaceDraft("site:icon", this.icon)}"
            >
              <span class="hide-small">${this.t.home}</span>
            </simple-icon-button-lite></haxcms-in-place
          >
        </div>
        <site-region name="header"></site-region>
      </header>
      <main class="wrapper">
        <div id="home">
          <h1 class="home-title">
            <haxcms-in-place address="site:title"
              ><span data-in-place-text>${this.title}</span></haxcms-in-place
            >
          </h1>
          <site-query
            @result-changed="${this.__mainPostsChanged}"
            limit="10"
            sort='{"created": "ASC"}'
          ></site-query>
          ${this.__mainPosts.map((post) =>
            this.editsInPlace
              ? this._inPlaceCard(post, "article-link")
              : html` <a class="article-link" href="${post.slug}">
                  <accent-card
                    image-align="center"
                    image-valign="top"
                    accent-background
                    accent-color="${this.color}"
                    accent-heading
                    horizontal
                    image-src="${this._postImage(post)}"
                    image-alt="${post.title}"
                  >
                    <div slot="heading"><h2>${post.title}</h2></div>
                    <p slot="content">
                      <date-chip
                        unix
                        timestamp="${post.metadata.created}"
                        accent-color="${this.color}"
                      ></date-chip>
                      ${post.description}
                    </p>
                  </accent-card></a
                >`,
          )}
          <site-region name="footerPrimary"></site-region>
        </div>
        <div class="contentcontainer-wrapper">
          <article id="contentcontainer" class="ddd-reading">
            <site-region name="contentTop"></site-region>
            <site-git-corner position="right"></site-git-corner>
            ${
              this.activeItem &&
              this.activeItem.metadata &&
              this.activeItem.metadata.image
                ? html`<haxcms-in-place
                    class="image-field"
                    inset
                    address="page:image:${this.activeItem.id}"
                    .value="${this.activeItem.metadata.image}"
                    ><full-width-image
                      source="${this.inPlaceDraft(
                        `page:image:${this.activeItem.id}`,
                        this.activeItem.metadata.image,
                      )}"
                      caption="${this.activeItem.title}"
                    ></full-width-image
                  ></haxcms-in-place>`
                : html`<site-active-title></site-active-title>`
            }
            <h3 class="subtitle" .hidden="${!this.subtitle}">
              ${this.subtitle}
            </h3>
            <section id="slot">
              <slot></slot>
            </section>
            <site-region name="contentBottom"></site-region>
          </article>
          <site-query
            @result-changed="${this.__followUpPostsChanged}"
            limit="6"
            start-index="${this.activeManifestIndexCounter}"
            sort='{"created": "ASC"}'
          ></site-query>
          ${this.__followUpPosts.map((post) =>
            this.editsInPlace
              ? this._inPlaceCard(post, "article-link-bottom")
              : html`
                  <a class="article-link-bottom" href="${post.slug}">
                    <accent-card
                      image-align="center"
                      image-valign="top"
                      accent-background
                      accent-color="${this.color}"
                      accent-heading
                      horizontal
                      image-src="${this._postImage(post)}"
                      image-alt="${post.title}"
                    >
                      <div slot="heading"><h2>${post.title}</h2></div>
                      <div slot="subheading">
                        <simple-datetime
                          unix
                          timestamp="${post.metadata.created}"
                        ></simple-datetime>
                      </div>
                      <div slot="content">
                        <p>${post.description}</p>
                      </div>
                    </accent-card></a
                  >
                `,
          )}
          <nav
            class="social-float hide-small ${this.stateClass}"
            aria-label="${this.t.socialLinks}"
          >
            <ul>
              <li>
                <social-share-link
                  title="${this.t.shareOnTwitter}"
                  button-style
                  mode="icon-only"
                  message="${this.shareMsg}"
                  type="Twitter"
                >
                </social-share-link>
              </li>
              <li>
                <social-share-link
                  title="${this.t.shareOnLinkedIn}"
                  button-style
                  mode="icon-only"
                  message="${this.shareMsg}"
                  url="${this.shareUrl}"
                  type="LinkedIn"
                >
                </social-share-link>
              </li>
              <li>
                <social-share-link
                  title="${this.t.shareOnFacebook}"
                  button-style
                  mode="icon-only"
                  url="${this.shareUrl}"
                  message="${this.shareMsg}"
                  type="Facebook"
                >
                </social-share-link>
              </li>
              <li>
                <social-share-link
                  title="${this.t.shareOnPinterest}"
                  button-style
                  mode="icon-only"
                  message="${this.shareMsg}"
                  image="${this.activeImage}"
                  url="${this.shareUrl}"
                  type="Pinterest"
                >
                </social-share-link>
              </li>
            </ul>
          </nav>
          <footer class="annoy-user ${this.stateClass}">
            <div class="annoy-inner">
              <simple-icon-lite
                icon="${this.icon}"
                class="hide-small"
              ></simple-icon-lite>
              <span class="hide-small">
                ${this.t.neverMissAStory
                  .split("{title}")
                  .map((part, i) =>
                    i === 0
                      ? part
                      : html`<strong>${this.title}</strong>${part}`,
                  )}
              </span>
              <span class="rss">
                <site-rss-button type="atom"></site-rss-button>
                <site-rss-button type="rss"></site-rss-button>
              </span>
              <site-share-widget
                alt="${this.t.shareOnSocialMedia}"
              ></site-share-widget>
            </div>
          </footer>
        </div>
      </main>
    `;
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  /**
   * A post's card image: its own, else the site's
   */
  _postImage(post) {
    return post.metadata && post.metadata.image
      ? post.metadata.image
      : this.image;
  }
  /**
   * A post card for a logged-in person outside edit mode: the card is not
   * one link, so the post's title, description and image each change in
   * place. The title is the post's link, and a cover link under the values
   * makes the rest of the card open the post. The image is addressed to
   * what is drawn: the post's own, else the site's.
   */
  _inPlaceCard(post, linkClass) {
    const own = !!(post.metadata && post.metadata.image);
    const bottom = linkClass === "article-link-bottom";
    // the same structure the visitor's card has, the description wrapped
    const description = html`<haxcms-in-place
      address="page:description:${post.id}"
      ><span data-in-place-text>${post.description}</span></haxcms-in-place
    >`;
    return html`<div class="${linkClass} in-place-card">
      <haxcms-in-place
        class="card-image"
        address="${own ? `page:image:${post.id}` : "site:image"}"
        .value="${this._postImage(post)}"
        ><accent-card
          image-align="center"
          image-valign="top"
          accent-background
          accent-color="${this.color}"
          accent-heading
          horizontal
          image-src="${this.inPlaceDraft(
            own ? `page:image:${post.id}` : "site:image",
            this._postImage(post),
          )}"
          image-alt="${post.title}"
        >
          <div slot="heading">
            <h2>
              <haxcms-in-place address="page:title:${post.id}"
                ><a class="card-title" href="${post.slug}"
                  ><span data-in-place-text>${post.title}</span></a
                ></haxcms-in-place
              >
            </h2>
          </div>
          ${
            bottom
              ? html`<div slot="subheading">
                  <simple-datetime
                    unix
                    timestamp="${post.metadata.created}"
                  ></simple-datetime>
                </div>`
              : ``
          }
          ${
            bottom
              ? html`<div slot="content"><p>${description}</p></div>`
              : html`<p slot="content">
                  <date-chip
                    unix
                    timestamp="${post.metadata.created}"
                    accent-color="${this.color}"
                  ></date-chip>
                  ${description}
                </p>`
          }</accent-card
        ><a
          class="cover"
          href="${post.slug}"
          tabindex="-1"
          aria-hidden="true"
        ></a
      ></haxcms-in-place>
    </div>`;
  }
  static get tag() {
    return "haxor-slevin";
  }
  __mainPostsChanged(e) {
    this.__mainPosts = e.detail.value;
  }
  __followUpPostsChanged(e) {
    let posts = [];
    // support for posts to define their own related content
    if (
      this.activeItem &&
      this.activeItem.metadata &&
      this.activeItem.metadata.relatedItems
    ) {
      const ids = this.activeItem.metadata.relatedItems.split(",");
      ids.map((id) => {
        if (store.findItem(id)) {
          posts.push(toJS(store.findItem(id)));
        }
      });
    } else {
      posts = e.detail.value;
    }
    this.__followUpPosts = posts;
  }
  static get properties() {
    return {
      ...super.properties,
      color: {
        type: String,
      },
      selectedPage: {
        type: Number,
        reflect: true,
        attribute: "selected-page",
      },
      activeManifestIndexCounter: {
        type: Number,
      },
      activeItem: {
        type: Object,
      },
      stateClass: {
        type: String,
      },
      __mainPosts: {
        type: Array,
      },
      __followUpPosts: {
        type: Array,
      },
    };
  }
  _getStateClass(editMode) {
    if (editMode) {
      return "disable-items";
    }
    return "";
  }
  _getColor(manifest) {
    if (
      manifest &&
      varExists(manifest, "metadata.theme.variables.cssVariable")
    ) {
      return manifest.metadata.theme.variables.cssVariable
        .replace("--simple-colors-default-theme-", "")
        .replace("-7", "");
    }
  }
  /**
   * Delay importing site-search until we click to open it directly
   */
  siteModalClick(_e) {
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js"
    );
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      searchSite: "Search site",
      search: "Search",
      home: "Home",
      socialLinks: "Social links",
      shareOnTwitter: "Share on twitter",
      shareOnLinkedIn: "Share on LinkedIn",
      shareOnFacebook: "Share on Facebook",
      shareOnPinterest: "Share on Pinterest",
      neverMissAStory: "Never miss a story from {title} use RSS today!",
      shareOnSocialMedia: "Share on social media",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/haxor-slevin.en.json", import.meta.url).href +
        "/../",
    });
    // to avoid error
    this.icon = "icons:search";
    this.__disposer = [];
    this.__mainPosts = [];
    this.__followUpPosts = [];
    this.activeItem = {};
    this.selectedPage = 0;
    this.activeManifestIndexCounter = 0;
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.location);
        Promise.resolve().then(() => {
          let location = _mobx_val_0;
          this._noticeLocationChange(location);
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          let manifest = _mobx_val_0;
          this.color = this._getColor(manifest);
          this.title = varGet(manifest, "title", "");
          this.image = varGet(
            manifest,
            "metadata.theme.variables.image",
            "assets/banner.jpg",
          );
          this.icon = varGet(
            manifest,
            "metadata.theme.variables.icon",
            "icons:record-voice-over",
          );
          this.author = varGet(manifest, "metadata.author", {});
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        this.activeManifestIndexCounter = toJS(
          store.activeManifestIndexCounter,
        );
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeTitle);
        Promise.resolve().then(() => {
          this.activeTitle = _mobx_val_0;
          this.shareUrl = globalThis.document.location.href;
          this.shareMsg = this.activeTitle + " " + this.shareUrl;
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
  }
  /**
   * LitElement shadowDom ready
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-share-widget.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-git-corner.js"
    );
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-rss-button.js"
    );
    import("@haxtheweb/social-share-link/social-share-link.js");
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-modal.js"
    );
    // haxor is a bit odd bc it has this anti-pattern currently
    setTimeout(() => {
      let location = toJS(store.location);
      this._noticeLocationChange(location, true);
    }, 1000);
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "editMode") {
        this.stateClass = this._getStateClass(this[propName]);
      }
      if (propName === "selectedPage" && this.selectedPage === 0) {
        setTimeout(() => {
          store.pageAllowed = false;
        }, 0);
      } else if (propName === "selectedPage" && this.selectedPage === 1) {
        setTimeout(() => {
          store.pageAllowed = true;
        }, 0);
      }
    });
  }
  /**
   * Listen for router location changes and select page to match
   */
  _noticeLocationChange(location, firstRun = false) {
    if (!location || typeof location.route === "undefined") return;
    const name = location.route.name;
    if (name === "home" || name === "404") {
      this.selectedPage = 0;
      this.__scrolledFor = "";
      if (firstRun) {
        setTimeout(() => {
          store.pageAllowed = false;
        }, 1000);
      }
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
   * Manage the back button to get to the home page of items
   */
  _goBack(_e) {
    globalThis.history.pushState(null, null, store.location.baseUrl);
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    // should help account for starting on a page where popstate isn't set
    // and also generate data model mirroring
    globalThis.scrollTo({
      top: 0,
      left: 0,
    });
    // Note: json-outline-schema-active-item-changed is automatically dispatched
    // by the store's autorun when activeId changes via the router/popstate flow
    this.selectedPage = 0;
  }
}
globalThis.customElements.define(HaxorSlevin.tag, HaxorSlevin);
export { HaxorSlevin };
