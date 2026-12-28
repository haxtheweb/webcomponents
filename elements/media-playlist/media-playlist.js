/**
 * Copyright 2026 The Pennsylvania State University
 * Copyright 2026 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import {
  dddTypeSettings,
  DDDBlockColorStyles,
} from "@haxtheweb/d-d-d/lib/DDDFrame.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import { copyToClipboard } from "@haxtheweb/utils/lib/clipboard.js";
import "@haxtheweb/video-player/video-player.js";
import "@haxtheweb/audio-player/audio-player.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
  canDDDBlockFullscreen,
  isDDDBlockFullscreen,
  toggleDDDBlockFullscreen,
  listenDDDBlockFullscreen,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";

// Security: an authored link only ever becomes a page in the site or a web
// address (relative, http or https), never a script or data URL
const safeHref = (href) => {
  const v = String(href || "").trim();
  if (!v) {
    return "";
  }
  try {
    const u = new URL(v, globalThis.document.baseURI);
    return u.protocol === "http:" || u.protocol === "https:" ? v : "";
  } catch {
    return "";
  }
};

/**
 * `media-playlist`
 * `A playlist that accepts video-player and audio-player in light DOM and presents them in a player + sidebar layout.`
 *
 * Optional title and end cards (haxtheweb/issues#1135): a title card shows
 * in the player before the first item (image, heading, text, what's in the
 * playlist and its length where known, and "Let's start", which does what
 * Next does); an end card shows after the last item ends (image, heading,
 * text, and a link onward and "Start over", which goes back to the title
 * card). Each is opt in: it shows only when its heading, text or image is
 * set, so playlists made before are unchanged.
 * @demo index.html
 * @element media-playlist
 */
export class MediaPlaylist extends SchemaBehaviors(
  DDDSuper(I18NMixin(LitElement)),
) {
  static get tag() {
    return "media-playlist";
  }

  constructor() {
    super();
    this.typeof = "oer:LearningComponent";
    this.edit = false;
    this.activeIndex = 0;
    this.mediaItems = [];
    this.forCourse = "";
    this._playTimeout = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      playlist: "Playlist",
      play: "Play",
      item: "Item",
      editModeLabel: "Media playlist edit mode",
      position: "{current} of {total}",
      previousItem: "Previous item",
      nextItem: "Next item",
      fullScreen: "Full screen",
      exitFullScreen: "Exit full screen",
      previous: "Previous",
      next: "Next",
      titleCardLabel: "Playlist · Start",
      endCardLabel: "Playlist · End",
      letsStart: "Let's start",
      startOver: "Start over",
      continueOn: "Continue",
      videosCount: "{count} videos",
      videosCountOne: "{count} video",
      audioCount: "{count} audio clips",
      audioCountOne: "{count} audio clip",
      aboutLength: "about {time}",
      hour: "hour",
      hours: "hours",
      minute: "minute",
      minutes: "minutes",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/media-playlist.en.json", import.meta.url).href +
        "/../",
    });
    this._observer = new MutationObserver(() => {
      clearTimeout(this._debounceMutations);
      this._debounceMutations = setTimeout(() => {
        this._updateMediaItems();
      }, 100);
    });
    this._onMediaStateChange = (e) => {
      if (e.detail && e.detail.data === 0) {
        this._advanceToNext();
      }
    };
    this._onMediaEnded = () => {
      this._advanceToNext();
    };
    this._lastMediaElement = null;
    this._haxState = false;
    this._fullscreen = false;
    this._fullscreenChanged = this._fullscreenChanged.bind(this);
    this.titleCardHeading = "";
    this.titleCardText = "";
    this.titleCardImage = "";
    this.titleCardImageAlt = "";
    this.titleCardAction = "";
    this.endCardHeading = "";
    this.endCardText = "";
    this.endCardImage = "";
    this.endCardImageAlt = "";
    this.endCardAction = "";
    this.endCardLink = "";
    // which card the player shows: "title", "end", or "" for the media
    this._card = "";
  }

  connectedCallback() {
    super.connectedCallback();
    this._observer.observe(this, {
      childList: true,
      subtree: false,
    });
    this.addEventListener("keydown", this._handleKeydown);
    this.addEventListener("drop", this._onDrop, true);
    this._darkModeQuery = globalThis.matchMedia("(prefers-color-scheme: dark)");
    this._darkModeHandler = (e) => {
      this._setDarkMode(e.matches);
    };
    this._darkModeQuery.addEventListener("change", this._darkModeHandler);
    this._setDarkMode(this._darkModeQuery.matches);
    listenDDDBlockFullscreen(this._fullscreenChanged, true);
  }

  disconnectedCallback() {
    listenDDDBlockFullscreen(this._fullscreenChanged, false);
    this._observer.disconnect();
    this.removeEventListener("keydown", this._handleKeydown);
    this.removeEventListener("drop", this._onDrop, true);
    if (this._darkModeQuery && this._darkModeHandler) {
      this._darkModeQuery.removeEventListener("change", this._darkModeHandler);
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }
    clearTimeout(this._attachEndedTimeout);
    const player = this.shadowRoot
      ? this.shadowRoot.querySelector("#player")
      : null;
    if (player) {
      player.removeEventListener("mediastatechange", this._onMediaStateChange);
    }
    if (this._lastMediaElement) {
      this._lastMediaElement.removeEventListener("ended", this._onMediaEnded);
      this._lastMediaElement = null;
    }
    super.disconnectedCallback();
  }

  /**
   * The whole playlist block goes full screen, header and item list
   * included, so the controls stay reachable (like slide-deck)
   */
  get _frame() {
    return this.shadowRoot ? this.shadowRoot.querySelector(".ddd-block") : null;
  }

  _fullscreenChanged() {
    this._fullscreen = isDDDBlockFullscreen(this.shadowRoot, this._frame);
  }

  _toggleFullscreen() {
    toggleDDDBlockFullscreen(this._frame, this._fullscreen);
  }

  _setDarkMode(isDark) {
    this.mediaItems.forEach((item) => {
      item.element.toggleAttribute("dark", isDark);
    });
  }

  static get properties() {
    return {
      ...super.properties,
      /**
       * OER Schema type. Reflected (rather than set in firstUpdated) so it is
       * also in server rendered HTML.
       */
      typeof: { type: String, reflect: true },
      edit: { type: Boolean, reflect: true },
      activeIndex: { type: Number, reflect: true, attribute: "active-index" },
      mediaItems: { type: Array },
      forCourse: { type: String, attribute: "for-course" },
      _haxState: { type: Boolean },
      _fullscreen: { type: Boolean, state: true },
      /** the title card's heading, before the first item */
      titleCardHeading: { type: String, attribute: "title-card-heading" },
      /** the title card's text */
      titleCardText: { type: String, attribute: "title-card-text" },
      /** the title card's image */
      titleCardImage: { type: String, attribute: "title-card-image" },
      /** what the title card's image shows; empty when it is decoration */
      titleCardImageAlt: { type: String, attribute: "title-card-image-alt" },
      /** the title card's button; empty is "Let's start" */
      titleCardAction: { type: String, attribute: "title-card-action" },
      /** the end card's heading, after the last item ends */
      endCardHeading: { type: String, attribute: "end-card-heading" },
      /** the end card's text */
      endCardText: { type: String, attribute: "end-card-text" },
      /** the end card's image */
      endCardImage: { type: String, attribute: "end-card-image" },
      /** what the end card's image shows; empty when it is decoration */
      endCardImageAlt: { type: String, attribute: "end-card-image-alt" },
      /** the end card's button; empty is "Continue" with a link, else "Start over" */
      endCardAction: { type: String, attribute: "end-card-action" },
      /** where the end card goes on to; empty starts the playlist over */
      endCardLink: { type: String, attribute: "end-card-link" },
      _card: { type: String, state: true },
    };
  }

  static get styles() {
    return [
      super.styles,
      DDDBlockStyles,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
        }

        /* Edit mode */
        .edit-wrapper {
          border: var(--ddd-border-md);
          border-style: dashed;
          padding: var(--ddd-spacing-4);
          background-color: var(--ddd-theme-default-limestoneLight);
          box-sizing: border-box;
        }
        .edit-wrapper ::slotted(*) {
          display: block;
          width: 100%;
          margin-bottom: var(--ddd-spacing-2);
        }

        /* Runtime layout: the frame is a size container so the playlist
           stacks under the player whenever the block itself is narrow (a
           grid-plate column, a sidebar), not only on a narrow viewport */
        .ddd-block {
          container: media-playlist / inline-size;
        }
        /* full screen keeps the block rim: header, player, item list */
        .ddd-block:fullscreen {
          display: flex;
          flex-direction: column;
          width: 100vw;
          height: 100vh;
          max-height: 100vh;
          border: none;
          border-radius: var(--ddd-radius-0);
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
        }
        .ddd-block:fullscreen .layout {
          flex: 1 1 auto;
          min-height: 0;
          align-items: stretch;
        }
        .ddd-block:fullscreen .player-area {
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-height: 0;
          overflow: auto;
        }
        .ddd-block:fullscreen .playlist {
          min-height: 0;
          max-height: none;
        }
        .layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 320px;
          overflow: hidden;
          align-items: start;
        }

        .player-area {
          position: relative;
          background: var(--ddd-theme-default-black);
          width: 100%;
          display: block;
        }

        .player-area > * {
          width: 100%;
          display: block;
        }

        /* the playlist frame already labels the block, so the active
           player drops its own block header and border */
        .player-area > *::part(frame) {
          border: none;
          border-radius: 0;
          background-color: transparent;
        }
        .player-area > *::part(frame-header) {
          display: none;
        }
        /* the player header keeps its actions (captions, transcript,
           settings, fullscreen); the playlist header already names it */
        .player-area > *::part(media-header-chip),
        .player-area > *::part(media-header-text) {
          display: none;
        }
        .player-area > *::part(media-header) {
          justify-content: flex-end;
        }

        /* previous/next chevrons point along the reading direction;
           simple-icon never mirrors on its own, so flip them in
           right-to-left */
        :host(:dir(rtl)) .ddd-block-action simple-icon-lite {
          transform: scaleX(-1);
        }

        /* Hide the default slot that catches non-active children */
        .slot-hidden {
          display: none;
        }

        .playlist {
          display: flex;
          flex-direction: column;
          max-height: var(--playlist-max-height, 100%);
          border-inline-start: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }

        .playlist-header {
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-medium);
          letter-spacing: var(--ddd-label-letter-spacing, 0.06em);
          text-transform: uppercase;
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          margin: var(--ddd-spacing-0);
          border-bottom: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }
        :host(:lang(ar)) .playlist-header,
        :host(:lang(fa)) .playlist-header,
        :host(:lang(he)) .playlist-header,
        :host(:lang(ur)) .playlist-header {
          letter-spacing: 0;
        }

        .playlist-items {
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          list-style: none;
        }

        .playlist-items li {
          display: contents;
        }

        .playlist-item {
          display: grid;
          grid-template-columns: var(--ddd-spacing-4) 80px minmax(0, 1fr);
          gap: var(--ddd-spacing-2);
          align-items: center;
          width: 100%;
          margin: 0;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          font-family: inherit;
          background: transparent;
          border: none;
          border-bottom: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
          border-radius: 0;
          cursor: pointer;
          text-align: start;
          transition: background-color var(--ddd-duration-normal, 0.3s) ease;
        }

        .playlist-item:hover {
          background: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-coalyGray)
          );
        }

        .playlist-item:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: calc(-1 * var(--ddd-focus-offset));
        }

        /* the active row tint and edge take the palette (data-palette) */
        .playlist-item.active {
          --media-playlist-active-edge: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-skyBlue)
            )
          );
          background: var(
            --ddd-palette-tint,
            light-dark(
              var(--ddd-theme-default-skyMaxLight),
              var(--ddd-theme-default-nittanyNavy)
            )
          );
          box-shadow: inset 3px 0 0 var(--media-playlist-active-edge);
        }
        :host(:dir(rtl)) .playlist-item.active {
          box-shadow: inset -3px 0 0 var(--media-playlist-active-edge);
        }

        .playlist-number {
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
          text-align: center;
        }

        .playlist-item.active .playlist-number,
        .playlist-item.active .playlist-title {
          color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-white)
          );
        }

        .playlist-thumbnail {
          width: 80px;
          height: 45px;
          object-fit: cover;
          border-radius: var(--ddd-radius-xs);
          background: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }

        .playlist-info {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-0);
          overflow: hidden;
        }

        .playlist-title {
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-bold);
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          /* titles wrap rather than end in an ellipsis (WCAG 1.4.12) */
          overflow-wrap: anywhere;
        }

        .playlist-duration {
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneGray)
          );
        }

        /* the title and end cards take the player's place, 16:9 like it */
        .card {
          display: grid;
          align-content: center;
          gap: var(--ddd-spacing-3);
          box-sizing: border-box;
          /* the player's 16:9 at least; taller when its words need it */
          aspect-ratio: 16 / 9;
          padding: var(--ddd-spacing-6);
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-coalyGray)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          text-align: start;
        }
        .card.has-image {
          grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
          align-items: center;
          gap: var(--ddd-spacing-5);
        }
        .card img {
          width: 100%;
          aspect-ratio: 4 / 3;
          object-fit: cover;
          border-radius: var(--ddd-radius-sm);
        }
        .card-text {
          display: grid;
          gap: var(--ddd-spacing-3);
          align-content: center;
          min-width: 0;
        }
        .card h3 {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-l);
          line-height: var(--ddd-lh-120);
        }
        .card p {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-xs);
          line-height: var(--ddd-lh-140);
        }
        .card .what {
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-medium);
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        .card-actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-3);
          align-items: center;
        }
        .card .card-actions .card-action {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-11);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-5);
          border: var(--ddd-border-sm);
          border-radius: var(--ddd-radius-sm);
          font-family: inherit;
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-bold);
          text-decoration: none;
          cursor: pointer;
          border-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          background-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --simple-icon-width: var(--ddd-icon-3xs);
          --simple-icon-height: var(--ddd-icon-3xs);
        }
        .card .card-actions .card-action.quiet {
          background-color: transparent;
          color: inherit;
          border-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        .card .card-actions .card-action:hover,
        .card .card-actions .card-action:focus-visible {
          text-decoration: underline;
        }
        .card .card-actions .card-action:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        :host(:dir(rtl)) .card-action simple-icon-lite {
          transform: scaleX(-1);
        }
        @container media-playlist (max-width: 640px) {
          /* a narrow playlist: the header's labelled buttons get their
             own row under the title instead of squeezing it */
          .ddd-block-header {
            flex-wrap: wrap;
          }
          .ddd-block-actions {
            flex-basis: 100%;
            justify-content: flex-start;
          }
          .card,
          .card.has-image {
            grid-template-columns: minmax(0, 1fr);
            aspect-ratio: auto;
            padding: var(--ddd-spacing-4);
          }
          .card img {
            max-height: 160px;
          }
          .card h3 {
            font-size: var(--ddd-font-size-m);
          }
        }

        /* Mobile */
        @media (max-width: 768px) {
          .layout {
            grid-template-columns: 1fr;
            grid-template-rows: auto 300px;
          }
          .playlist {
            max-height: 300px;
            border-inline-start: none;
            border-top: var(--ddd-border-xs);
            border-color: light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-slateGray)
            );
          }
        }
        /* narrow block: same stacked layout as a narrow viewport */
        @container media-playlist (max-width: 640px) {
          .layout {
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto 300px;
          }
          .playlist {
            max-height: 300px;
            border-inline-start: none;
            border-top: var(--ddd-border-xs);
            border-color: light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-slateGray)
            );
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .playlist-item {
            transition: none;
          }
        }
      `,
      dddTypeSettings({
        main: ".playlist-title, .card p",
        detail: ".playlist-number, .playlist-duration, .card .what",
        wrap: ".ddd-block, .playlist-items, .playlist-items li, .playlist-item",
      }),
      DDDBlockColorStyles,
    ];
  }

  // an item button's name starts with the text it shows (WCAG 2.5.3, so
  // voice control can say what it sees): number, title, duration, then Play
  _itemLabel(item, index) {
    const parts = [`${index + 1} ${item.title || ""}`.trim()];
    if (item.duration) {
      parts.push(item.duration);
    }
    parts.push(this.t.play);
    return parts.join(", ");
  }

  render() {
    if (this.edit) {
      return html`
        <div class="edit-wrapper">
          <slot></slot>
        </div>
      `;
    }
    const activeItem = this.mediaItems[this.activeIndex];
    const total = this.mediaItems.length;
    const card = this._card;
    const frameLabel =
      card === "title"
        ? this.t.titleCardLabel
        : card === "end"
          ? this.t.endCardLabel
          : `${this.t.playlist} · ${this.t.position
              .replace("{current}", total ? this.activeIndex + 1 : 0)
              .replace("{total}", total)}`;
    // a card carries its own heading, so the header only names the part
    const headerTitle =
      !card && activeItem && activeItem.mediaTitle ? activeItem.mediaTitle : "";
    return html`
      ${this.mediaItems.map(
        (item) =>
          html`<meta property="oer:hasComponent" content="${item.source}" />`,
      )}
      <meta property="oer:forCourse" content="${this.forCourse}" />
      <div class="ddd-block" role="group" aria-label="${frameLabel}">
        ${renderDDDBlockHeader({
          icon: "av:playlist-play",
          label: frameLabel,
          title: headerTitle,
          actions: html`<button
              class="ddd-block-action has-text"
              type="button"
              aria-label="${this.t.previousItem}"
              title="${this.t.previousItem}"
              ?disabled="${card === "title" || (!card && this.activeIndex <= 0)}"
              @click="${this._previousItem}"
            >
              <simple-icon-lite
                icon="icons:chevron-left"
                aria-hidden="true"
              ></simple-icon-lite
              >${this.t.previous}
            </button>
            <button
              class="ddd-block-action has-text"
              type="button"
              aria-label="${this.t.nextItem}"
              title="${this.t.nextItem}"
              ?disabled="${
                card === "end" ||
                (!card && this.activeIndex >= total - 1 && !this._hasEndCard)
              }"
              @click="${this._nextItem}"
            >
              ${this.t.next}<simple-icon-lite
                icon="icons:chevron-right"
                aria-hidden="true"
              ></simple-icon-lite>
            </button>
            ${
              canDDDBlockFullscreen()
                ? html`<button
                    class="ddd-block-action has-text"
                    type="button"
                    aria-label="${
                      this._fullscreen
                        ? this.t.exitFullScreen
                        : this.t.fullScreen
                    }"
                    title="${
                      this._fullscreen
                        ? this.t.exitFullScreen
                        : this.t.fullScreen
                    }"
                    aria-pressed="${this._fullscreen ? "true" : "false"}"
                    @click="${this._toggleFullscreen}"
                  >
                    <simple-icon-lite
                      icon="${
                        this._fullscreen
                          ? "icons:fullscreen-exit"
                          : "icons:fullscreen"
                      }"
                      aria-hidden="true"
                    ></simple-icon-lite
                    >${
                      this._fullscreen
                        ? this.t.exitFullScreen
                        : this.t.fullScreen
                    }
                  </button>`
                : ""
            }`,
        })}
        <div class="layout">
          <div class="player-area">
            ${
              card
                ? this._renderCard(card)
                : activeItem
                  ? activeItem.isAudio
                    ? html`
                        <audio-player
                          id="player"
                          source="${activeItem.source}"
                          media-title="${activeItem.mediaTitle}"
                          thumbnail-src="${activeItem.thumbnailSrc}"
                          .tracks="${activeItem.tracks}"
                          crossorigin="${activeItem.crossorigin}"
                          lang="${activeItem.lang}"
                        ></audio-player>
                      `
                    : html`
                        <video-player
                          id="player"
                          source="${activeItem.source}"
                          media-title="${activeItem.mediaTitle}"
                          thumbnail-src="${activeItem.thumbnailSrc}"
                          .tracks="${activeItem.tracks}"
                          crossorigin="${activeItem.crossorigin}"
                          lang="${activeItem.lang}"
                        ></video-player>
                      `
                  : html``
            }
          </div>
          <div class="playlist">
            <h3 class="playlist-header">${this.t.playlist}</h3>
            <ol class="playlist-items" aria-label="${this.t.playlist}">
              ${this.mediaItems.map(
                (item, index) => html`
                  <li>
                    <button
                      class="playlist-item ${
                        !card && index === this.activeIndex ? "active" : ""
                      }"
                      @click="${() => this._start(index)}"
                      aria-current="${
                        !card && index === this.activeIndex ? "true" : "false"
                      }"
                      aria-label="${this._itemLabel(item, index)}"
                      data-index="${index}"
                    >
                      <span class="playlist-number">${index + 1}</span>
                      ${
                        item.thumbnailSrc
                          ? html`
                              <img
                                class="playlist-thumbnail"
                                src="${item.thumbnailSrc}"
                                alt=""
                                loading="lazy"
                              />
                            `
                          : html` <div class="playlist-thumbnail"></div> `
                      }
                      <div class="playlist-info">
                        <span class="playlist-title">${item.title}</span>
                        <span class="playlist-duration">${item.duration}</span>
                      </div>
                    </button>
                  </li>
                `,
              )}
            </ol>
          </div>
        </div>
      </div>
      <div class="slot-hidden"><slot></slot></div>
    `;
  }

  _updateMediaItems() {
    const items = Array.from(this.children || []).filter(
      (el) => el.tagName === "VIDEO-PLAYER" || el.tagName === "AUDIO-PLAYER",
    );
    if (this.activeIndex >= items.length) {
      this.activeIndex = 0;
    }
    this.mediaItems = items.map((el, index) => {
      let tracks = [];
      if (el.tracks && Array.isArray(el.tracks)) {
        tracks = el.tracks;
      } else if (el.getAttribute("tracks")) {
        try {
          tracks = JSON.parse(el.getAttribute("tracks"));
        } catch {
          // intentionally empty
        }
      }
      const mediaTitle =
        el.mediaTitle ||
        el.getAttribute("media-title") ||
        `${this.t.item} ${index + 1}`;
      return {
        element: el,
        tagName: el.tagName,
        source: el.source || el.getAttribute("source") || "",
        title: mediaTitle,
        mediaTitle: mediaTitle,
        thumbnailSrc: el.thumbnailSrc || el.getAttribute("thumbnail-src") || "",
        duration: el.duration || el.getAttribute("duration") || "",
        tracks: tracks,
        crossorigin:
          el.crossorigin || el.getAttribute("crossorigin") || "anonymous",
        lang: el.lang || el.getAttribute("lang") || "en",
        isAudio: el.tagName === "AUDIO-PLAYER",
      };
    });
    const isDark = this._darkModeQuery && this._darkModeQuery.matches;
    this.mediaItems.forEach((item) => {
      item.element.toggleAttribute("dark", isDark);
    });
  }

  _setActiveIndex(index) {
    if (index < 0 || index >= this.mediaItems.length) {
      return;
    }
    if (index === this.activeIndex) {
      const player = this.shadowRoot
        ? this.shadowRoot.querySelector("#player")
        : null;
      if (player && player.restart && typeof player.restart === "function") {
        try {
          player.restart();
        } catch {
          // intentionally empty
        }
      }
      return;
    }
    this.activeIndex = index;
  }

  /**
   * Header previous button, same path as clicking the item in the list
   */
  _previousItem() {
    if (this._card === "end") {
      // back to the last item from the end card
      this._start(this.activeIndex);
      return;
    }
    this._setActiveIndex(this.activeIndex - 1);
  }
  /**
   * Header next button, same path as clicking the item in the list
   */
  _nextItem() {
    if (this._card === "title") {
      this._start(this.activeIndex);
      return;
    }
    if (this.activeIndex >= this.mediaItems.length - 1 && this._hasEndCard) {
      this._showEndCard();
      return;
    }
    this._setActiveIndex(this.activeIndex + 1);
  }

  _advanceToNext() {
    if (this._advancing) return;
    this._advancing = true;
    const next = this.activeIndex + 1;
    if (next < this.mediaItems.length) {
      this._setActiveIndex(next);
    } else if (this._hasEndCard) {
      this._showEndCard();
    }
    setTimeout(() => {
      this._advancing = false;
    }, 500);
  }

  get _hasTitleCard() {
    return !!(
      this.titleCardHeading ||
      this.titleCardText ||
      this.titleCardImage
    );
  }
  get _hasEndCard() {
    return !!(this.endCardHeading || this.endCardText || this.endCardImage);
  }

  /**
   * Play the playlist: from the title card, the first item; else the item
   * it's on, from its start. Read aloud's Play it uses this.
   */
  play() {
    this._start(this._card === "end" ? 0 : this.activeIndex);
  }

  // leave a card for an item and play it
  _start(index) {
    if (index < 0 || index >= this.mediaItems.length) {
      return;
    }
    const wasCard = !!this._card;
    this._card = "";
    if (index !== this.activeIndex) {
      // updated() plays it once it's drawn
      this.activeIndex = index;
    } else if (wasCard) {
      this.updateComplete.then(() => this._playDrawn());
    } else {
      this._setActiveIndex(index);
    }
    if (wasCard) {
      // the card's button is gone: keep focus with the playlist
      this.updateComplete.then(() => this._focusPlaylistItem(index));
    }
  }

  // the player was just drawn: start it, as a change of item does
  _playDrawn() {
    clearTimeout(this._playTimeout);
    this._playTimeout = setTimeout(() => {
      const player = this.shadowRoot
        ? this.shadowRoot.querySelector("#player")
        : null;
      if (player && typeof player.restart === "function") {
        try {
          player.restart();
        } catch {
          // intentionally empty
        }
      }
      this._attachPlayerListeners();
      this._scrollToActiveItem();
    }, 100);
  }

  // from the end card: back to the title card when the playlist has one,
  // else the first item, playing
  _startOver() {
    if (this._hasTitleCard) {
      this.activeIndex = 0;
      this._card = "title";
      this.updateComplete.then(() => {
        const start = this.shadowRoot.querySelector(".card .card-action");
        if (start) {
          start.focus();
        }
      });
      return;
    }
    this._start(0);
  }

  _showEndCard() {
    const player = this.shadowRoot
      ? this.shadowRoot.querySelector("#player")
      : null;
    if (player && typeof player.pause === "function") {
      try {
        player.pause();
      } catch {
        // intentionally empty
      }
    }
    this._card = "end";
  }

  // "1 hour, 5 minutes"
  _hoursMinutes(value) {
    const t = this.t;
    const out = [];
    const hours = Math.floor(value / 60);
    const minutes = Math.floor(value - hours * 60);
    if (hours) {
      out.push(`${hours} ${hours === 1 ? t.hour : t.hours}`);
    }
    if (minutes) {
      out.push(`${minutes} ${minutes === 1 ? t.minute : t.minutes}`);
    }
    return out.join(", ");
  }

  // what's in the playlist: "3 videos · 1 audio clip · about 12 minutes",
  // the length only when every item has one saved (media-duration)
  _contents() {
    const t = this.t;
    const items = this.mediaItems;
    const audio = items.filter((i) => i.isAudio).length;
    const video = items.length - audio;
    const n = (key, count) =>
      (count === 1 ? t[`${key}One`] : t[key]).replace("{count}", count);
    const parts = [];
    if (video) {
      parts.push(n("videosCount", video));
    }
    if (audio) {
      parts.push(n("audioCount", audio));
    }
    const seconds = items.map((i) =>
      Number(i.element.getAttribute("media-duration")),
    );
    if (items.length && seconds.every((x) => Number.isFinite(x) && x > 0)) {
      const total = seconds.reduce((a, b) => a + b, 0);
      parts.push(
        t.aboutLength.replace("{time}", () =>
          this._hoursMinutes(Math.max(1, Math.ceil(total / 60))),
        ),
      );
    }
    return parts.join(" · ");
  }

  _renderCard(card) {
    const t = this.t;
    const title = card === "title";
    const heading = title ? this.titleCardHeading : this.endCardHeading;
    const text = title ? this.titleCardText : this.endCardText;
    const image = title ? this.titleCardImage : this.endCardImage;
    const alt = title ? this.titleCardImageAlt : this.endCardImageAlt;
    const link = title ? "" : safeHref(this.endCardLink);
    let actions;
    if (title) {
      actions = html`<button
        class="card-action"
        type="button"
        data-testid="media-playlist-title-card-start"
        @click="${() => this._start(this.activeIndex)}"
      >
        <simple-icon-lite
          icon="av:play-arrow"
          aria-hidden="true"
        ></simple-icon-lite
        >${this.titleCardAction || t.letsStart}
      </button>`;
    } else {
      // Start over: beside a link it's the quieter of the two
      const startOver = html`<button
        class="card-action ${link ? "quiet" : ""}"
        type="button"
        data-testid="media-playlist-end-card-start-over"
        @click="${() => this._startOver()}"
      >
        <simple-icon-lite icon="av:replay" aria-hidden="true"></simple-icon-lite
        >${link ? t.startOver : this.endCardAction || t.startOver}
      </button>`;
      actions = link
        ? html`<a class="card-action" href="${link}"
              >${this.endCardAction || t.continueOn}<simple-icon-lite
                icon="icons:arrow-forward"
                aria-hidden="true"
              ></simple-icon-lite></a
            >${startOver}`
        : startOver;
    }
    const what = title ? this._contents() : "";
    return html`<div class="card ${image ? "has-image" : ""}">
      ${image ? html`<img src="${image}" alt="${alt || ""}" />` : ""}
      <div class="card-text">
        ${heading ? html`<h3>${heading}</h3>` : ""}
        ${text ? html`<p>${text}</p>` : ""}
        ${what ? html`<p class="what">${what}</p>` : ""}
        <div class="card-actions">${actions}</div>
      </div>
    </div>`;
  }

  _scrollToActiveItem() {
    const item = this.shadowRoot.querySelector(".playlist-item.active");
    if (item) {
      item.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  _attachPlayerListeners() {
    const player = this.shadowRoot.querySelector("#player");
    if (!player) return;

    const a11yPlayer = player.shadowRoot
      ? player.shadowRoot.querySelector("a11y-media-player")
      : null;

    // YouTube: attach to player for mediastatechange
    player.removeEventListener("mediastatechange", this._onMediaStateChange);
    player.addEventListener("mediastatechange", this._onMediaStateChange);

    if (!a11yPlayer) return;

    // HTML5: attach to the actual media element inside a11y-media-player
    const tryAttach = () => {
      const media = a11yPlayer.media;
      if (!media || a11yPlayer.isYoutube) return false;

      if (media !== this._lastMediaElement) {
        if (this._lastMediaElement) {
          this._lastMediaElement.removeEventListener(
            "ended",
            this._onMediaEnded,
          );
        }
        media.addEventListener("ended", this._onMediaEnded);
        this._lastMediaElement = media;
      }
      return true;
    };

    if (!tryAttach()) {
      clearTimeout(this._attachEndedTimeout);
      this._attachEndedTimeout = setTimeout(() => {
        tryAttach();
      }, 500);
    }
  }

  _handleKeydown(e) {
    const playlist = this.shadowRoot.querySelector(".playlist");
    if (!playlist || !playlist.contains(e.target)) {
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = Math.min(this.activeIndex + 1, this.mediaItems.length - 1);
      this._setActiveIndex(next);
      this._focusPlaylistItem(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = Math.max(this.activeIndex - 1, 0);
      this._setActiveIndex(prev);
      this._focusPlaylistItem(prev);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const target = e
        .composedPath()
        .find((el) => el.classList && el.classList.contains("playlist-item"));
      if (target) {
        const index = parseInt(target.getAttribute("data-index"));
        this._setActiveIndex(index);
      }
    }
  }

  _focusPlaylistItem(index) {
    const item = this.shadowRoot.querySelector(
      `.playlist-item[data-index="${index}"]`,
    );
    if (item) {
      item.focus();
    }
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Rebuild mediaItems on first update and when exiting edit mode,
    // in willUpdate so the reactive mediaItems/activeIndex sets batch
    // into the current update cycle. Setting them in firstUpdated/
    // updated() scheduled a redundant second update (Lit change-in-update
    // warning). Light-DOM children are current by willUpdate time.
    if (!this.hasUpdated) {
      this._updateMediaItems();
      if (this._hasTitleCard) {
        this._card = "title";
      }
    }
    if (
      changedProperties.has("edit") &&
      this.edit === false &&
      changedProperties.get("edit") === true
    ) {
      this._updateMediaItems();
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "edit") {
        if (this.edit) {
          // entering edit mode - light dom children become visible
        } else if (oldValue === true) {
          // exiting edit mode - pause all light dom children so they
          // don't keep playing in the hidden slot container
          this.mediaItems.forEach((item) => {
            try {
              if (
                item.element.pause &&
                typeof item.element.pause === "function"
              ) {
                item.element.pause();
              }
            } catch {
              // intentionally empty
            }
          });
        }
      }
      if (
        propName === "activeIndex" &&
        typeof oldValue !== "undefined" &&
        this.mediaItems[this.activeIndex]
      ) {
        clearTimeout(this._playTimeout);
        this._playTimeout = setTimeout(() => {
          const player = this.shadowRoot
            ? this.shadowRoot.querySelector("#player")
            : null;
          if (
            player &&
            player.restart &&
            typeof player.restart === "function"
          ) {
            try {
              player.restart();
            } catch {
              // intentionally empty
            }
          }
          this._attachPlayerListeners();
          this._scrollToActiveItem();
        }, 100);
      }
    });
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    const playerArea = this.shadowRoot.querySelector(".player-area");
    const playlist = this.shadowRoot.querySelector(".playlist");
    if (playerArea && playlist && "ResizeObserver" in globalThis) {
      this._resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.target === playerArea && entry.target.offsetHeight > 0) {
            playlist.style.setProperty(
              "--playlist-max-height",
              `${entry.target.offsetHeight}px`,
            );
          }
        }
      });
      this._resizeObserver.observe(playerArea);
    }
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }

  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
      inlineContextMenu: "haxinlineContextMenu",
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
    };
  }

  /**
   * @see haxHooks: gizmoRegistration
   * Register haxProperties locales so the HAX editor UI can be translated
   */
  haxgizmoRegistration(_store) {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `media-playlist.haxProperties`,
          localesPath:
            new URL("./locales/media-playlist.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
  }

  haxeditModeChanged(value) {
    this._haxState = value;
    const children = Array.from(this.children).filter(
      (el) => el.tagName === "VIDEO-PLAYER" || el.tagName === "AUDIO-PLAYER",
    );
    children.forEach((child) => {
      if (
        child.haxeditModeChanged &&
        typeof child.haxeditModeChanged === "function"
      ) {
        child.haxeditModeChanged(value);
      }
    });
  }

  haxactiveElementChanged(element, value) {
    if (value) {
      this._haxState = value;
    }
  }

  haxinlineContextMenu(ceMenu) {
    ceMenu.ceButtons = [
      {
        icon: "icons:open-in-new",
        callback: "haxBreakOutPlaylist",
        label: "Break items out of playlist",
      },
      {
        icon: "lrn:edit",
        callback: "haxToggleEdit",
        label: "Toggle edit mode",
      },
      {
        icon: "av:video-call",
        callback: "haxAddVideo",
        label: "Add video",
      },
      {
        icon: "image:audiotrack",
        callback: "haxAddAudio",
        label: "Add audio",
      },
      {
        icon: "hax:anchor",
        callback: "haxCopyActiveIndex",
        label: "Copy active index",
      },
    ];
  }

  haxToggleEdit(_e) {
    this.edit = !this.edit;
    return true;
  }

  haxAddVideo(_e) {
    const video = globalThis.document.createElement("video-player");
    video.setAttribute("source", "");
    video.setAttribute("media-title", "New video");
    this.appendChild(video);
    return true;
  }

  haxAddAudio(_e) {
    const audio = globalThis.document.createElement("audio-player");
    audio.setAttribute("source", "");
    audio.setAttribute("media-title", "New audio");
    this.appendChild(audio);
    return true;
  }

  haxBreakOutPlaylist(_e) {
    if (!this.parentNode) {
      return false;
    }
    const items = Array.from(this.children).filter(
      (el) => el.tagName === "VIDEO-PLAYER" || el.tagName === "AUDIO-PLAYER",
    );
    let cloneEl;
    items.forEach((item) => {
      cloneEl = item.cloneNode(true);
      if (this.getAttribute("slot")) {
        cloneEl.setAttribute("slot", this.getAttribute("slot"));
      } else {
        cloneEl.removeAttribute("slot");
      }
      this.parentNode.insertBefore(cloneEl, this);
    });
    if (cloneEl) {
      this.remove();
      return true;
    }
    return false;
  }

  haxCopyActiveIndex(_e) {
    copyToClipboard(this.activeIndex);
    return true;
  }

  _getHaxStore() {
    if (globalThis.HaxStore && globalThis.HaxStore.requestAvailability) {
      try {
        return globalThis.HaxStore.requestAvailability();
      } catch {
        return null;
      }
    }
    return null;
  }

  _onDrop(e) {
    if (!this._haxState) return;
    const store = this._getHaxStore();
    if (!store || !store.__dragTarget) return;
    const target = store.__dragTarget;
    const tag = target.tagName;
    if (tag !== "VIDEO-PLAYER" && tag !== "AUDIO-PLAYER") {
      e.stopPropagation();
      e.stopImmediatePropagation();
      e.preventDefault();
      store.__dragTarget = null;
      return;
    }
    if (!this.contains(target)) {
      this.appendChild(target);
      this._updateMediaItems();
    }
    e.stopPropagation();
    e.stopImmediatePropagation();
    e.preventDefault();
    store.__dragTarget = null;
  }
}

globalThis.customElements.define(MediaPlaylist.tag, MediaPlaylist);
