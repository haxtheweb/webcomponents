/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import {
  HAXCMSLitElementTheme,
  css,
  html,
  store,
  autorun,
  toJS,
} from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/d-d-d/lib/ddd-card.js";
import "@haxtheweb/audio-player/audio-player.js";
import { keyed } from "lit/directives/keyed.js";
import { loadFontFamily } from "@haxtheweb/d-d-d/lib/fonts.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "./lib/pocket-sheet.js";
import "@haxtheweb/haxcms-elements/lib/core/micros/haxcms-in-place.js";

/**
 * @title Pocket
 * `pocket-theme`
 * Phone-first app theme. Reads the outline as an app:
 * - the first page is Home: angled hero, site title, and the first section with
 *   children as a two column card grid
 * - a top level page with children is a collection: its children in a swipe carousel
 * - a page with children below that is a tour: its children as numbered stops
 * - a page inside a tour is a stop: back to the tour, previous and next stop
 * - a bottom bar: Home, the next two top level pages, a round Playlist button, Menu
 * - every audio file on every page becomes one site playlist, played by one
 *   audio-player that stays mounted while pages change
 * @demo demo/index.html
 * @element pocket-theme
 * @haxcms-theme-category App
 * @haxcms-theme-layout Single column
 * @haxcms-theme-description A phone-first app: bottom navigation, swipeable sections, numbered stops and one playlist of every audio file on the site.
 */
class PocketTheme extends HAXCMSLitElementTheme {
  static get tag() {
    return "pocket-theme";
  }
  constructor() {
    super();
    this.dataPalette = "0";
    this.items = [];
    this.activeItem = null;
    this.siteTitle = "";
    this.tracks = [];
    this.ledes = {};
    this.trackIndex = -1;
    this.playing = false;
    this.wide = false;
    this.__onWide = (e) => {
      this.wide = e.matches;
    };
    this.t = {
      skipToContent: "Skip to content",
      welcomeTo: "Welcome to",
      explore: "Explore",
      exploreAll: "See all",
      home: "Home",
      menu: "Menu",
      playlist: "Playlist",
      allPages: "All pages",
      back: "Back",
      play: "Play",
      pause: "Pause",
      next: "Next",
      previous: "Previous",
      nowPlaying: "Now playing",
      playAll: "Play all stops",
      stopOf: "Stop {n} of {total}",
      nextStop: "Next stop",
      previousStop: "Previous stop",
      backToStart: "Back to the start",
      showPrevious: "Show previous",
      showNext: "Show next",
      noTracks: "No audio has been added to this site yet.",
      appNav: "App",
      stops: "Stops",
      tracks: "{n} tracks",
      close: "Close",
    };
    I18NManagerStore.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/pocket-theme.en.json", import.meta.url).href +
        "/../",
    });
    loadFontFamily("Merriweather");
    // one sound at a time: a page player starting pauses the site player and the reverse
    this.__onPlay = (e) => {
      const host = this._mediaHost(e);
      if (!host) return;
      if (host === this._player()) {
        this.playing = true;
        if (
          this._contentPlayer &&
          this._contentPlaying &&
          this._contentPlayer.pause
        ) {
          this._contentPlayer.pause();
        }
      } else {
        this._contentPlayer = host;
        this._contentPlaying = true;
        const p = this._player();
        if (this.playing && p) p.pause();
      }
    };
    this.__onPause = (e) => {
      const host = this._mediaHost(e);
      if (!host) return;
      if (host === this._player()) {
        this.playing = false;
        // the player pauses itself at the end of a track: move on to the next one
        const media = e.detail && e.detail.media;
        if (
          media &&
          media.duration &&
          media.currentTime >= media.duration - 0.35
        ) {
          if (this.trackIndex < this.tracks.length - 1) {
            this.loadTrack(this.trackIndex + 1, true);
          }
        }
      } else if (host === this._contentPlayer) {
        this._contentPlaying = false;
      }
    };
  }
  static get properties() {
    return {
      ...super.properties,
      dataPalette: { type: String, reflect: true, attribute: "data-palette" },
      items: { type: Array },
      activeItem: { type: Object },
      siteTitle: { type: String },
      tracks: { type: Array },
      ledes: { type: Object },
      trackIndex: { type: Number },
      playing: { type: Boolean },
      wide: { type: Boolean, reflect: true },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    globalThis.document.addEventListener("play", this.__onPlay, true);
    globalThis.document.addEventListener("pause", this.__onPause, true);
    // desktop layout: menu and playlist dock beside the page instead of sheets
    if (globalThis.matchMedia) {
      this.__wideQuery = globalThis.matchMedia("(min-width: 1200px)");
      this.__wideQuery.addEventListener("change", this.__onWide);
      this.wide = this.__wideQuery.matches;
    }
    // store reactions live while connected (reconnecting makes them again)
    this.__pocketDisposers = [
      autorun(() => {
        const manifest = toJS(store.manifest);
        Promise.resolve().then(() => {
          if (!manifest || !manifest.items) return;
          this.items = manifest.items;
          this.siteTitle = manifest.title;
          this._buildPlaylist();
        });
      }),
      autorun(() => {
        const item = toJS(store.activeItem);
        Promise.resolve().then(() => {
          this._handOff();
          this.activeItem = item;
          globalThis.scrollTo({ top: 0, behavior: "instant" });
        });
      }),
    ];
  }
  disconnectedCallback() {
    globalThis.document.removeEventListener("play", this.__onPlay, true);
    globalThis.document.removeEventListener("pause", this.__onPause, true);
    if (this.__wideQuery)
      this.__wideQuery.removeEventListener("change", this.__onWide);
    const p = this._player();
    if (p) p.pause();
    (this.__pocketDisposers || []).forEach((dispose) => dispose());
    this.__pocketDisposers = [];
    super.disconnectedCallback();
  }
  // ---- outline helpers --------------------------------------------------------
  _children(id) {
    return this.items.filter(
      (i) => i.parent === id && !(i.metadata && i.metadata.hideInMenu),
    );
  }
  _item(id) {
    return this.items.find((i) => i.id === id);
  }
  _ancestors(item) {
    const out = [];
    let p = item ? this._item(item.parent) : null;
    while (p) {
      out.unshift(p);
      p = this._item(p.parent);
    }
    return out;
  }
  get _home() {
    return this.items.find((i) => !i.parent) || null;
  }
  get _topLevel() {
    return this.items.filter(
      (i) => !i.parent && !(i.metadata && i.metadata.hideInMenu),
    );
  }
  _kind(item) {
    if (!item) return "page";
    if (this._home && item.id === this._home.id) return "home";
    const kids = this._children(item.id);
    if (!item.parent) return kids.length ? "collection" : "page";
    if (kids.length) return "tour";
    const parent = this._item(item.parent);
    return parent && parent.parent ? "stop" : "page";
  }
  /**
   * the page whose image is shown for item: its own, else its nearest
   * ancestor's, else the home page's (null: none)
   */
  _imageOwner(item) {
    let n = item;
    while (n) {
      if (n.metadata && n.metadata.image) return n;
      n = this._item(n.parent);
    }
    return this._home && this._home.metadata && this._home.metadata.image
      ? this._home
      : null;
  }
  /** in-place address of the image shown for item (its owner's image) */
  _imageAddress(item) {
    const owner = this._imageOwner(item) || item;
    return owner && owner.id ? `page:image:${owner.id}` : "";
  }
  _image(item) {
    let n = item;
    while (n) {
      if (n.metadata && n.metadata.image) return n.metadata.image;
      n = this._item(n.parent);
    }
    return this._home && this._home.metadata ? this._home.metadata.image : null;
  }
  _isActiveBranch(item) {
    if (!this.activeItem || !item) return false;
    if (item.id === this.activeItem.id) return true;
    return this._ancestors(this.activeItem).some((a) => a.id === item.id);
  }
  _icon(item, fallback) {
    return item && item.metadata && item.metadata.icon
      ? item.metadata.icon
      : fallback;
  }
  _fmt(s, vars) {
    return Object.keys(vars).reduce((a, k) => a.replace(`{${k}}`, vars[k]), s);
  }

  // ---- playlist ---------------------------------------------------------------
  // Every audio-player (or audio-file video-player) with a source, on every page,
  // in outline order. The page it lives on is the track's home; its parent names the group.
  async _buildPlaylist() {
    const order = [];
    const walk = (parent) => {
      for (const i of this.items
        .filter((x) => x.parent === parent)
        .sort((a, b) => a.order - b.order)) {
        order.push(i);
        walk(i.id);
      }
    };
    walk(null);
    const parser = new globalThis.DOMParser();
    const found = [];
    const ledes = {};
    await Promise.all(
      order.map(async (item, idx) => {
        try {
          const text = await fetch(item.location).then((r) =>
            r.ok ? r.text() : "",
          );
          const doc = parser.parseFromString(text, "text/html");
          // a page's first paragraph is its summary on cards (description is often empty)
          const lede = doc.querySelector("p");
          if (lede && !item.description)
            ledes[item.id] = lede.textContent.trim().split(/(?<=[.!?])\s/)[0];
          doc
            .querySelectorAll("audio-player[source], video-player[source]")
            .forEach((el, n) => {
              const source = el.getAttribute("source");
              if (
                el.tagName === "VIDEO-PLAYER" &&
                !/\.(mp3|m4a|ogg|wav|aac)(\?|$)/i.test(source)
              )
                return;
              const parent = this._item(item.parent);
              found.push({
                key: idx * 100 + n,
                source,
                title: el.getAttribute("media-title") || item.title,
                pageTitle: item.title,
                slug: item.slug,
                itemId: item.id,
                group: parent ? parent.title : item.title,
                groupId: parent ? parent.id : item.id,
              });
            });
        } catch {
          // a page that cannot be read adds no tracks
        }
      }),
    );
    this.ledes = ledes;
    this.tracks = found.sort((a, b) => a.key - b.key);
  }
  _player() {
    return this.shadowRoot ? this.shadowRoot.querySelector("#player") : null;
  }
  _mediaHost(e) {
    const path = e.composedPath ? e.composedPath() : [];
    return (
      path.find(
        (n) =>
          n && (n.tagName === "AUDIO-PLAYER" || n.tagName === "VIDEO-PLAYER"),
      ) || null
    );
  }
  async loadTrack(index, autoplay = true, at = 0) {
    if (index < 0 || index >= this.tracks.length) return;
    const old = this._player();
    if (old && this.trackIndex !== index) old.pause();
    // a fresh player per track (keyed in renderPlaylist), so each track
    // starts from a clean player: no seek position or ended state carried over
    this.trackIndex = index;
    await this.updateComplete;
    const p = this._player();
    if (!p) return;
    if (p.intersectionObserver) p.intersectionObserver.disconnect();
    p.elementVisible = true;
    for (
      let i = 0;
      i < 60 &&
      !(p.shadowRoot && p.shadowRoot.querySelector("a11y-media-player"));
      i++
    ) {
      await new Promise((r) => setTimeout(r, 50));
    }
    const inner = p.shadowRoot
      ? p.shadowRoot.querySelector("a11y-media-player")
      : null;
    if (inner && inner.updateComplete) await inner.updateComplete;
    if (autoplay) p.play();
    if (at) p.seek(at);
  }
  togglePlay() {
    if (this.trackIndex < 0) return this.loadTrack(0, true);
    const p = this._player();
    if (!p) return;
    if (this.playing) p.pause();
    else p.play();
  }
  // Leaving a page while its own player is playing hands the audio to the site
  // player at the same point, so listening carries on to the next stop.
  _handOff() {
    const c = this._contentPlayer;
    if (!c || !this._contentPlaying) return;
    const source = c.getAttribute("source");
    const at = c.currentTime || 0;
    c.pause();
    this._contentPlaying = false;
    const idx = this.tracks.findIndex((t) => t.source === source);
    if (idx > -1) this.loadTrack(idx, true, at);
  }
  _playTour(tour) {
    const idx = this.tracks.findIndex((t) => t.groupId === tour.id);
    if (idx > -1) this.loadTrack(idx, true);
  }
  _playItem(item) {
    const idx = this.tracks.findIndex((t) => t.itemId === item.id);
    if (idx > -1) this.loadTrack(idx, true);
  }
  _openSheet(id) {
    this.shadowRoot.querySelectorAll("pocket-sheet").forEach((s) => {
      if (s.id !== id) s.hide();
    });
    const s = this.shadowRoot.querySelector(`#${id}`);
    if (s) s.show();
  }

  // ---- styles -------------------------------------------------------------------
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        body {
          margin: var(--ddd-spacing-0);
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
        }
      `,
    ];
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          --pocket-width: 560px;
          --pocket-surface: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --pocket-surface-2: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
          --pocket-ink: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          --pocket-line: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          --pocket-brand: light-dark(
            var(--ddd-palette-color-1, var(--ddd-theme-default-forestGreen)),
            var(--ddd-palette-color-4, var(--ddd-theme-default-futureLime))
          );
          --pocket-brand-ink: light-dark(
            var(--ddd-palette-text-color-1, var(--ddd-theme-default-white)),
            var(--ddd-palette-text-color-4, var(--ddd-theme-default-coalyGray))
          );
          --pocket-dock: calc(
            var(--ddd-spacing-20) + env(safe-area-inset-bottom)
          );
          color: var(--pocket-ink);
          font-family: var(--ddd-font-primary);
        }
        .skip-link {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .skip-link:focus {
          z-index: 1000;
          top: var(--ddd-spacing-2);
          left: var(--ddd-spacing-2);
          width: auto;
          height: auto;
          min-height: var(--ddd-spacing-10);
          display: inline-flex;
          align-items: center;
          clip-path: none;
          padding: 0 var(--ddd-spacing-4);
          background-color: var(--pocket-surface);
          color: var(--pocket-ink);
          border: var(--ddd-border-sm);
          border-color: currentColor;
          border-radius: var(--ddd-radius-sm);
        }
        .app {
          max-width: var(--pocket-width);
          min-height: 100dvh;
          margin: var(--ddd-spacing-0) auto;
          background-color: var(--pocket-surface);
          box-shadow: var(--ddd-boxShadow-md);
          padding-bottom: var(--pocket-dock);
        }
        :host([has-track]) .app {
          padding-bottom: calc(var(--pocket-dock) + var(--ddd-spacing-16));
        }

        /* hero: an angled photo band with the title on a solid block */
        /* logged in: the hero's in-place wrapper keeps the hero's width */
        .hero-field[available],
        .stop-head haxcms-in-place[available] {
          display: block;
          max-width: none;
          border-radius: 0;
        }
        .hero {
          position: relative;
          display: grid;
          align-items: end;
          min-height: 260px;
          background-color: var(--pocket-surface-2);
          background-size: cover;
          background-position: center;
          clip-path: polygon(0 0, 100% 0, 100% 84%, 0 100%);
          padding: var(--ddd-spacing-6) var(--ddd-spacing-4)
            var(--ddd-spacing-12);
        }
        .hero.home {
          min-height: 340px;
        }
        .hero .titles {
          justify-self: end;
          text-align: right;
          display: grid;
          justify-items: end;
          gap: var(--ddd-spacing-2);
        }
        .pill {
          display: inline-block;
          padding: var(--ddd-spacing-1) var(--ddd-spacing-3);
          border-radius: var(--ddd-radius-rounded);
          background-color: var(--pocket-surface);
          color: var(--pocket-ink);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        h1 {
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          border-radius: var(--ddd-radius-md);
          background-color: var(--pocket-brand);
          color: var(--pocket-brand-ink);
          font-family: "Merriweather", var(--ddd-font-secondary);
          font-size: var(--ddd-font-size-l);
          font-weight: var(--ddd-font-weight-black);
          line-height: var(--ddd-lh-120);
          transform: rotate(-3deg);
        }
        .hero.home h1 {
          font-size: var(--ddd-font-size-xl);
        }
        .hero:not(.home) h1 {
          transform: none;
          font-size: var(--ddd-font-size-ml, var(--ddd-font-size-l));
        }
        @media (prefers-reduced-motion: reduce) {
          h1 {
            transform: none;
          }
        }
        .hero .back {
          position: absolute;
          top: var(--ddd-spacing-4);
          left: var(--ddd-spacing-4);
        }

        /* app bar for stops */
        .bar {
          position: sticky;
          top: var(--ddd-spacing-0);
          z-index: 3;
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          background-color: var(--pocket-surface);
          border-bottom: var(--ddd-border-xs);
          border-color: var(--pocket-line);
        }
        .bar .count {
          margin-left: auto;
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        .stop-head {
          padding: var(--ddd-spacing-4) var(--ddd-spacing-4) 0;
        }
        .stop-head .art {
          height: 120px;
          border-radius: var(--ddd-radius-md);
          background-size: cover;
          background-position: center;
          margin-bottom: var(--ddd-spacing-3);
        }
        .stop-head h1 {
          transform: none;
          display: inline-block;
          font-size: var(--ddd-font-size-m);
        }

        /* buttons and links that act like buttons */
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: var(--ddd-spacing-1);
          min-height: var(--ddd-spacing-10);
          padding: var(--ddd-spacing-0) var(--ddd-spacing-3);
          border: var(--ddd-border-sm);
          border-color: var(--pocket-ink);
          border-radius: var(--ddd-radius-rounded);
          background-color: var(--pocket-surface);
          color: var(--pocket-ink);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          text-decoration: none;
          cursor: pointer;
          box-sizing: border-box;
        }
        .btn:hover,
        .btn:focus-visible {
          background-color: var(--pocket-surface-2);
          text-decoration: underline;
        }
        .btn:focus-visible,
        .nav a:focus-visible,
        .nav button:focus-visible,
        .mini button:focus-visible,
        .track:focus-visible {
          outline: var(--ddd-border-md);
          outline-color: var(--pocket-ink);
          outline-offset: 2px;
        }
        .btn:active {
          transform: translateY(1px);
        }
        .btn.solid {
          background-color: var(--pocket-ink);
          color: var(--pocket-surface);
        }
        .btn.solid:hover,
        .btn.solid:focus-visible {
          background-color: var(--pocket-ink);
        }
        .btn simple-icon-lite,
        .nav simple-icon-lite,
        .mini simple-icon-lite {
          --simple-icon-height: 20px;
          --simple-icon-width: 20px;
        }

        main {
          padding: 0 var(--ddd-spacing-4);
        }
        #contentcontainer {
          padding: var(--ddd-spacing-2) var(--ddd-spacing-0);
        }
        section {
          margin: var(--ddd-spacing-6) var(--ddd-spacing-0);
        }
        .section-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--ddd-spacing-2);
        }
        h2.section-title {
          margin: var(--ddd-spacing-0);
          font-family: "Merriweather", var(--ddd-font-secondary);
          font-size: var(--ddd-font-size-s);
          font-weight: var(--ddd-font-weight-bold);
        }

        /* home grid (wireframe A) */
        .grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--ddd-spacing-3);
          margin-top: var(--ddd-spacing-3);
          padding: var(--ddd-spacing-0);
          list-style: none;
        }
        @media (max-width: 340px) {
          .grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        /* ddd-card is 400px wide above 600px screens; here it fills its
           grid cell or carousel slot instead */
        .grid li,
        .carousel li {
          min-width: 0;
        }
        ddd-card {
          display: block;
          margin: var(--ddd-spacing-0);
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          height: 100%;
          --ddd-card-img-height: 110px;
        }

        /* collection carousel (wireframe C) */
        .carousel {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: 78%;
          gap: var(--ddd-spacing-3);
          overflow-x: auto;
          overscroll-behavior-x: contain;
          scroll-snap-type: x mandatory;
          padding: var(--ddd-spacing-2) 11% var(--ddd-spacing-4);
          margin: 0 calc(-1 * var(--ddd-spacing-4));
          list-style: none;
          scrollbar-width: none;
        }
        @media (prefers-reduced-motion: no-preference) {
          .carousel {
            scroll-behavior: smooth;
          }
        }
        .carousel li {
          scroll-snap-align: center;
        }
        .carousel-controls {
          display: flex;
          justify-content: center;
          gap: var(--ddd-spacing-3);
        }

        /* tour stops */
        .stops {
          list-style: none;
          margin: var(--ddd-spacing-3) var(--ddd-spacing-0) var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          display: grid;
          gap: var(--ddd-spacing-2);
        }
        .stops li {
          display: grid;
          grid-template-columns: auto 1fr auto;
          align-items: center;
          gap: var(--ddd-spacing-3);
          padding: var(--ddd-spacing-3);
          border: var(--ddd-border-xs);
          border-color: var(--pocket-line);
          border-radius: var(--ddd-radius-md);
        }
        .stops .num {
          display: grid;
          place-items: center;
          width: var(--ddd-spacing-10);
          height: var(--ddd-spacing-10);
          border-radius: var(--ddd-radius-circle);
          background-color: var(--pocket-brand);
          color: var(--pocket-brand-ink);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-black);
        }
        .stops a.title {
          color: var(--pocket-ink);
          font-weight: var(--ddd-font-weight-bold);
          text-underline-offset: 3px;
          display: inline-block;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-0);
        }

        /* stop pager */
        .pager {
          display: flex;
          justify-content: space-between;
          gap: var(--ddd-spacing-2);
          flex-wrap: wrap;
        }

        /* dock: mini player + bottom nav, fixed to the bottom edge */
        .dock {
          position: fixed;
          z-index: 10;
          left: var(--ddd-spacing-0);
          right: var(--ddd-spacing-0);
          bottom: var(--ddd-spacing-0);
          max-width: var(--pocket-width);
          margin: var(--ddd-spacing-0) auto;
          pointer-events: none;
        }
        .dock > * {
          pointer-events: auto;
        }
        .mini {
          display: grid;
          grid-template-columns: 1fr auto auto;
          align-items: center;
          gap: var(--ddd-spacing-2);
          margin: var(--ddd-spacing-0) var(--ddd-spacing-2) var(--ddd-spacing-2);
          padding: var(--ddd-spacing-2);
          border: var(--ddd-border-sm);
          border-color: var(--pocket-ink);
          border-radius: var(--ddd-radius-lg);
          background-color: var(--pocket-surface);
          box-shadow: var(--ddd-boxShadow-md);
        }
        .mini .now {
          display: grid;
          min-width: 0;
          text-align: left;
          padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-10);
          border: none;
          border-radius: var(--ddd-radius-sm);
          background: transparent;
          color: var(--pocket-ink);
          cursor: pointer;
        }
        .mini .now:hover {
          background-color: var(--pocket-surface-2);
        }
        .mini .label {
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        .mini .title {
          font-size: var(--ddd-font-size-4xs);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .nav {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          align-items: end;
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-1) var(--ddd-spacing-1)
            calc(var(--ddd-spacing-1) + env(safe-area-inset-bottom));
          list-style: none;
          background-color: var(--pocket-surface);
          border-top: var(--ddd-border-sm);
          border-color: var(--pocket-line);
        }
        .nav li {
          display: flex;
          justify-content: center;
        }
        .nav a,
        .nav button {
          display: grid;
          justify-items: center;
          gap: var(--ddd-spacing-1);
          min-width: var(--ddd-spacing-12);
          min-height: var(--ddd-spacing-12);
          padding: var(--ddd-spacing-1) var(--ddd-spacing-1);
          border: none;
          border-top: var(--ddd-border-md);
          border-top-color: transparent;
          background: transparent;
          color: var(--pocket-ink);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          /* links inherit body line-height and buttons don't; set one so
             every tab is the same height and the row lines up */
          line-height: var(--ddd-lh-120);
          text-decoration: none;
          cursor: pointer;
          box-sizing: border-box;
        }
        .nav a:hover,
        .nav button:hover {
          background-color: var(--pocket-surface-2);
        }
        .nav a[aria-current="page"],
        .nav a.in-branch {
          border-top-color: var(--pocket-ink);
          font-weight: var(--ddd-font-weight-black);
        }
        .nav .fab {
          margin-top: calc(-1 * var(--ddd-spacing-8));
          border-top: none;
        }
        .nav .fab .disc {
          display: grid;
          place-items: center;
          width: var(--ddd-spacing-16);
          height: var(--ddd-spacing-16);
          border-radius: var(--ddd-radius-circle);
          border: var(--ddd-border-md);
          border-color: var(--pocket-ink);
          background-color: var(--pocket-brand);
          color: var(--pocket-brand-ink);
          box-shadow: var(--ddd-boxShadow-md);
        }
        .nav .fab .disc simple-icon-lite {
          --simple-icon-height: 32px;
          --simple-icon-width: 32px;
        }
        .nav .fab:hover {
          background: transparent;
        }
        .nav .fab:hover .disc {
          transform: scale(1.04);
        }
        .nav .fab:active .disc {
          transform: scale(0.97);
        }

        /* menu sheet: the active page in ink, reversed */
        site-menu {
          --site-menu-color: var(--pocket-ink);
          --map-menu-item-a-active-background-color: var(--pocket-ink);
          --map-menu-item-a-active-color: var(--pocket-surface);
          --map-menu-layer-2-active-color: var(--pocket-surface);
          --site-menu-item-active-item-color: var(--pocket-ink);
          --map-menu-item-a-color: var(--pocket-ink);
          --map-menu-layer-2-font-color: var(--pocket-ink);
        }

        /* playlist sheet */
        .player-wrap {
          margin-bottom: var(--ddd-spacing-4);
        }
        .playlist h3 {
          margin: var(--ddd-spacing-4) var(--ddd-spacing-0) var(--ddd-spacing-2);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-3xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        .playlist ol {
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          list-style: none;
          display: grid;
          gap: var(--ddd-spacing-1);
        }
        .track {
          --pocket-line: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneGray)
          );
          display: grid;
          grid-template-columns: auto 1fr;
          align-items: center;
          gap: var(--ddd-spacing-2);
          width: 100%;
          min-height: var(--ddd-spacing-11, 44px);
          padding: var(--ddd-spacing-2);
          border: var(--ddd-border-xs);
          border-color: var(--pocket-line);
          border-radius: var(--ddd-radius-sm);
          background-color: var(--pocket-surface);
          color: var(--pocket-ink);
          font-family: var(--ddd-font-primary);
          font-size: var(--ddd-font-size-4xs);
          text-align: left;
          cursor: pointer;
        }
        .track:hover {
          background-color: var(--pocket-surface-2);
        }
        .track[aria-current="true"] {
          border: var(--ddd-border-md);
          border-color: var(--pocket-ink);
          font-weight: var(--ddd-font-weight-bold);
        }
        .playlist .controls {
          display: flex;
          gap: var(--ddd-spacing-2);
          flex-wrap: wrap;
        }

        /* the rail (site title + menu) and side (playlist) only show as panes
           on wide screens; on phones their sheets open as dialogs */
        .rail,
        .side {
          display: contents;
        }
        .brand {
          display: none;
        }

        /* tablet: a wider single column, still with the bottom bar */
        @media (min-width: 768px) {
          :host {
            --pocket-width: 880px;
          }
          main {
            padding: 0 var(--ddd-spacing-8);
          }
          .hero {
            min-height: 320px;
            padding: var(--ddd-spacing-8) var(--ddd-spacing-8)
              var(--ddd-spacing-16);
          }
          .hero.home {
            min-height: 400px;
          }
          .stop-head {
            padding: var(--ddd-spacing-6) var(--ddd-spacing-8) 0;
          }
          .stop-head .art {
            height: 220px;
          }
          .grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
          ddd-card {
            --ddd-card-img-height: 160px;
          }
          .carousel {
            grid-auto-columns: calc((100% - var(--ddd-spacing-3)) / 2);
            padding: var(--ddd-spacing-2) var(--ddd-spacing-0)
              var(--ddd-spacing-4);
            margin: var(--ddd-spacing-0);
          }
        }

        /* desktop: three panes. Menu on the left, the page in the middle,
           the playlist on the right; no bottom bar or mini player */
        :host {
          --pocket-top: var(--ddd-spacing-0);
          --pocket-rail: 280px;
          --pocket-side: 360px;
        }
        /* logged in, the HAXcms bar (and any strip above it) is fixed over
           the page */
        :host([is-logged-in]) {
          --pocket-top: calc(
            var(--ddd-spacing-16) + var(--haxcms-top-offset, 0px)
          );
        }
        :host([wide]) .app,
        :host([wide][has-track]) .app {
          display: grid;
          grid-template-columns: var(--pocket-rail) minmax(0, 1fr) var(
              --pocket-side
            );
          align-items: start;
          max-width: none;
          padding-bottom: var(--ddd-spacing-0);
          background-color: var(--pocket-surface-2);
          box-shadow: none;
        }
        :host([wide]) .rail,
        :host([wide]) .side {
          display: flex;
          flex-direction: column;
          position: sticky;
          top: var(--pocket-top);
          height: calc(100dvh - var(--pocket-top));
          overflow-y: auto;
          overscroll-behavior: contain;
          box-sizing: border-box;
        }
        :host([wide]) .rail {
          border-right: var(--ddd-border-xs);
          border-color: var(--pocket-line);
        }
        :host([wide]) .side {
          border-left: var(--ddd-border-xs);
          border-color: var(--pocket-line);
        }
        :host([wide]) .brand {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-16);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          border-bottom: var(--ddd-border-xs);
          border-color: var(--pocket-line);
          color: var(--pocket-ink);
          font-family: "Merriweather", var(--ddd-font-secondary);
          font-size: var(--ddd-font-size-s);
          font-weight: var(--ddd-font-weight-black);
          text-decoration: none;
        }
        :host([wide]) .brand simple-icon-lite {
          --simple-icon-height: 28px;
          --simple-icon-width: 28px;
          flex-shrink: 0;
          padding: var(--ddd-spacing-2);
          border-radius: var(--ddd-radius-circle);
          background-color: var(--pocket-brand);
          color: var(--pocket-brand-ink);
        }
        :host([wide]) .brand:hover,
        :host([wide]) .brand:focus-visible {
          text-decoration: underline;
        }
        :host([wide]) .brand:focus-visible {
          outline: var(--ddd-border-md);
          outline-color: var(--pocket-ink);
          outline-offset: -4px;
        }
        :host([wide]) .page {
          min-height: 100dvh;
          background-color: var(--pocket-surface);
          padding-bottom: var(--ddd-spacing-12);
        }
        :host([wide]) main {
          max-width: 960px;
          margin: var(--ddd-spacing-0) auto;
        }
        :host([wide]) .hero .titles,
        :host([wide]) .stop-head {
          max-width: 960px;
          margin-left: auto;
          margin-right: auto;
          box-sizing: border-box;
        }
        :host([wide]) .hero .titles {
          width: 100%;
        }
        :host([wide]) .hero.home h1 {
          font-size: var(--ddd-font-size-xxl, var(--ddd-font-size-xl));
        }
        :host([wide]) .grid {
          grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        }
        :host([wide]) .carousel {
          grid-auto-columns: calc((100% - 2 * var(--ddd-spacing-3)) / 3);
        }
        :host([wide]) .dock {
          display: none;
        }

        /* editing on desktop: the page gets the whole width beside the HAX
           tray; menu and playlist step aside (the menu is locked while
           editing anyway, and audio keeps playing) */
        :host([edit-mode]) {
          margin: var(
            --hax-tray-element-align-margin,
            var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-0)
              calc(var(--hax-tray-width) - var(--hax-tray-menubar-min-width))
          );
          transition: margin var(--ddd-duration-slow, 0.6s) ease-in-out;
        }
        :host([edit-mode][tray-status="collapsed"]) {
          margin: var(--ddd-spacing-0);
        }
        @media (max-width: 800px) {
          :host([edit-mode]) {
            margin: var(--ddd-spacing-0);
          }
        }
        :host([wide][edit-mode]) .app {
          grid-template-columns: minmax(0, 1fr);
        }
        :host([wide][edit-mode]) .rail,
        :host([wide][edit-mode]) .side {
          display: none;
        }
      `,
    ];
  }

  // ---- render -------------------------------------------------------------------
  render() {
    const item = this.activeItem;
    const kind = this._kind(item);
    const t = this.trackIndex > -1 ? this.tracks[this.trackIndex] : null;
    return html`
      <a class="skip-link" href="#contentcontainer">${this.t.skipToContent}</a>
      <div class="app">
        <div class="rail">
          ${
            this._home
              ? html`<haxcms-in-place address="site:title"
                  ><a class="brand" href="${this._home.slug}">
                    <simple-icon-lite
                      icon="av:queue-music"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    <span data-in-place-text>${this.siteTitle}</span>
                  </a></haxcms-in-place
                >`
              : ""
          }
          <pocket-sheet
            id="menu"
            heading="${this.t.allPages}"
            close-label="${this.t.close}"
            ?docked="${this.wide}"
          >
            <site-menu></site-menu>
          </pocket-sheet>
        </div>
        <div class="page">
          ${kind === "stop" ? this.renderStopHead(item) : this.renderHero(item, kind)}
          <main>
            <div id="contentcontainer">
              <div id="slot"><slot></slot></div>
            </div>
            ${kind === "home" ? this.renderHomeGrid() : ""}
            ${kind === "collection" ? this.renderCarousel(item) : ""}
            ${kind === "tour" ? this.renderStops(item) : ""}
            ${kind === "stop" ? this.renderPager(item) : ""}
          </main>
        </div>
        <div class="side">
          <pocket-sheet
            id="playlist"
            heading="${this.t.playlist}"
            close-label="${this.t.close}"
            ?docked="${this.wide}"
          >
            ${this.renderPlaylist()}
          </pocket-sheet>
        </div>
      </div>
      <div class="dock" ?inert="${this.wide}">
        ${
          t
            ? html`<div class="mini">
                <button
                  class="now"
                  type="button"
                  @click="${() => this._openSheet("playlist")}"
                >
                  <span class="label">${this.t.nowPlaying}</span>
                  <span class="title">${t.title}</span>
                </button>
                <button
                  class="btn solid"
                  type="button"
                  @click="${this.togglePlay}"
                >
                  <simple-icon-lite
                    icon="${this.playing ? "av:pause" : "av:play-arrow"}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this.playing ? this.t.pause : this.t.play}</span>
                </button>
                <button
                  class="btn"
                  type="button"
                  ?disabled="${this.trackIndex >= this.tracks.length - 1}"
                  @click="${() => this.loadTrack(this.trackIndex + 1, true)}"
                >
                  <simple-icon-lite
                    icon="av:skip-next"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this.t.next}</span>
                </button>
              </div>`
            : ""
        }
        ${this.renderNav()}
      </div>
    `;
  }
  updated(changed) {
    if (super.updated) super.updated(changed);
    if (changed.has("trackIndex"))
      this.toggleAttribute("has-track", this.trackIndex > -1);
  }
  renderHero(item, kind) {
    if (!item) return "";
    const img = this._image(item);
    // a picked image is drawn before it is saved
    const shown = this.inPlaceDraft(this._imageAddress(item), img);
    const parent = item.parent ? this._item(item.parent) : null;
    // the hero is the image; the title on it changes on its own
    return html`
      <haxcms-in-place
        class="hero-field"
        inset
        address="${this._imageAddress(item)}"
        .value="${img || ""}"
        ><header
          class="hero ${kind}"
          style="${shown ? `background-image:url('${shown}')` : ""}"
        >
          ${
            parent
              ? html`<a class="btn back" href="${parent.slug}">
                  <simple-icon-lite
                    icon="icons:arrow-back"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${parent.title}</span>
                </a>`
              : ""
          }
          <div class="titles">
            ${kind === "home" ? html`<span class="pill">${this.t.welcomeTo}</span>` : ""}
            <h1>
              <haxcms-in-place
                address="${kind === "home" ? "site:title" : `page:title:${item.id}`}"
                ><span data-in-place-text
                  >${kind === "home" ? this.siteTitle : item.title}</span
                ></haxcms-in-place
              >
            </h1>
          </div>
        </header></haxcms-in-place
      >
    `;
  }
  renderStopHead(item) {
    const parent = this._item(item.parent);
    const sibs = this._children(item.parent);
    const n = sibs.findIndex((s) => s.id === item.id) + 1;
    const img = this._image(item);
    return html`
      <div class="bar">
        <a class="btn" href="${parent.slug}">
          <simple-icon-lite
            icon="icons:arrow-back"
            aria-hidden="true"
          ></simple-icon-lite>
          <span>${parent.title}</span>
        </a>
        <span class="count"
          >${this._fmt(this.t.stopOf, { n, total: sibs.length })}</span
        >
      </div>
      <div class="stop-head">
        ${
          img
            ? html`<haxcms-in-place
                address="${this._imageAddress(item)}"
                .value="${img}"
                ><div
                  class="art"
                  style="background-image:url('${this.inPlaceDraft(
                    this._imageAddress(item),
                    img,
                  )}')"
                  role="presentation"
                ></div
              ></haxcms-in-place>`
            : ""
        }
        <h1>
          <haxcms-in-place address="page:title:${item.id}"
            ><span data-in-place-text>${item.title}</span></haxcms-in-place
          >
        </h1>
      </div>
    `;
  }
  _card(c) {
    return html`<ddd-card
      title="${c.title}"
      src="${this._image(c) || ""}"
      alt=""
      href="${c.slug}"
      label="${this.t.explore}"
      >${c.description || this.ledes[c.id] ? html`<p>${c.description || this.ledes[c.id]}</p>` : ""}</ddd-card
    >`;
  }
  renderHomeGrid() {
    const collection = this._topLevel.find((i) => this._children(i.id).length);
    if (!collection) return "";
    const kids = this._children(collection.id);
    return html`
      <section aria-labelledby="explore">
        <div class="section-head">
          <h2 class="section-title" id="explore">
            ${this.t.explore} ${collection.title}
          </h2>
          <a class="btn" href="${collection.slug}">
            <span>${this.t.exploreAll}</span>
            <simple-icon-lite
              icon="icons:chevron-right"
              aria-hidden="true"
            ></simple-icon-lite>
          </a>
        </div>
        <ul class="grid">
          ${kids.map((c) => html`<li>${this._card(c)}</li>`)}
        </ul>
      </section>
    `;
  }
  _scrollCarousel(dir) {
    const list = this.shadowRoot.querySelector(".carousel");
    if (list) list.scrollBy({ left: dir * list.clientWidth * 0.8 });
  }
  renderCarousel(item) {
    const kids = this._children(item.id);
    return html`
      <section aria-label="${item.title}">
        <ul class="carousel">
          ${kids.map((c) => html`<li>${this._card(c)}</li>`)}
        </ul>
        <div class="carousel-controls">
          <button
            class="btn"
            type="button"
            @click="${() => this._scrollCarousel(-1)}"
          >
            <simple-icon-lite
              icon="icons:chevron-left"
              aria-hidden="true"
            ></simple-icon-lite>
            <span>${this.t.showPrevious}</span>
          </button>
          <button
            class="btn"
            type="button"
            @click="${() => this._scrollCarousel(1)}"
          >
            <span>${this.t.showNext}</span>
            <simple-icon-lite
              icon="icons:chevron-right"
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </div>
      </section>
    `;
  }
  renderStops(item) {
    const kids = this._children(item.id);
    const hasAudio = this.tracks.some((tr) => tr.groupId === item.id);
    return html`
      <section aria-labelledby="stops">
        <div class="section-head">
          <h2 class="section-title" id="stops">${this.t.stops}</h2>
          ${
            hasAudio
              ? html`<button
                  class="btn solid"
                  type="button"
                  @click="${() => this._playTour(item)}"
                >
                  <simple-icon-lite
                    icon="av:play-arrow"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this.t.playAll}</span>
                </button>`
              : ""
          }
        </div>
        <ol class="stops">
          ${kids.map((c, i) => {
            const has = this.tracks.some((tr) => tr.itemId === c.id);
            return html`<li>
              <span class="num" aria-hidden="true">${i + 1}</span>
              <a class="title" href="${c.slug}">${c.title}</a>
              ${
                has
                  ? html`<button
                      class="btn"
                      type="button"
                      @click="${() => this._playItem(c)}"
                      aria-label="${this.t.play} ${c.title}"
                    >
                      <simple-icon-lite
                        icon="av:play-arrow"
                        aria-hidden="true"
                      ></simple-icon-lite>
                      <span>${this.t.play}</span>
                    </button>`
                  : html`<span></span>`
              }
            </li>`;
          })}
        </ol>
      </section>
    `;
  }
  renderPager(item) {
    const sibs = this._children(item.parent);
    const i = sibs.findIndex((s) => s.id === item.id);
    const prev = sibs[i - 1];
    const next = sibs[i + 1];
    const parent = this._item(item.parent);
    return html`
      <section>
        <nav class="pager" aria-label="${parent.title}">
          ${
            prev
              ? html`<a class="btn" href="${prev.slug}">
                  <simple-icon-lite
                    icon="icons:chevron-left"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this.t.previousStop}</span>
                </a>`
              : html`<span></span>`
          }
          ${
            next
              ? html`<a class="btn solid" href="${next.slug}">
                  <span>${this.t.nextStop}</span>
                  <simple-icon-lite
                    icon="icons:chevron-right"
                    aria-hidden="true"
                  ></simple-icon-lite>
                </a>`
              : html`<a class="btn solid" href="${parent.slug}">
                  <span>${parent.title}</span>
                  <simple-icon-lite
                    icon="icons:chevron-right"
                    aria-hidden="true"
                  ></simple-icon-lite>
                </a>`
          }
        </nav>
      </section>
    `;
  }
  renderNav() {
    const home = this._home;
    const others = this._topLevel
      .filter((i) => !home || i.id !== home.id)
      .slice(0, 2);
    const link = (it, icon, label) =>
      it
        ? html`<li>
            <a
              href="${it.slug}"
              aria-current="${this.activeItem && this.activeItem.id === it.id ? "page" : "false"}"
              class="${this._isActiveBranch(it) ? "in-branch" : ""}"
            >
              <simple-icon-lite
                icon="${this._icon(it, icon)}"
                aria-hidden="true"
              ></simple-icon-lite>
              <span>${label || it.title}</span>
            </a>
          </li>`
        : html`<li></li>`;
    return html`
      <nav aria-label="${this.t.appNav}">
        <ul class="nav">
          ${link(home, "icons:home", this.t.home)}
          ${link(others[0], "icons:description")}
          <li>
            <button
              class="fab"
              type="button"
              @click="${() => this._openSheet("playlist")}"
            >
              <span class="disc"
                ><simple-icon-lite
                  icon="av:queue-music"
                  aria-hidden="true"
                ></simple-icon-lite
              ></span>
              <span>${this.t.playlist}</span>
            </button>
          </li>
          ${link(others[1], "icons:description")}
          <li>
            <button type="button" @click="${() => this._openSheet("menu")}">
              <simple-icon-lite
                icon="icons:menu"
                aria-hidden="true"
              ></simple-icon-lite>
              <span>${this.t.menu}</span>
            </button>
          </li>
        </ul>
      </nav>
    `;
  }
  renderPlaylist() {
    const groups = [];
    this.tracks.forEach((tr, i) => {
      let g = groups.find((x) => x.id === tr.groupId);
      if (!g)
        groups.push((g = { id: tr.groupId, title: tr.group, tracks: [] }));
      g.tracks.push({ ...tr, i });
    });
    return html`
      <div class="playlist">
        <div class="player-wrap">
          ${
            this.trackIndex > -1
              ? keyed(
                  this.trackIndex,
                  html`<audio-player
                    id="player"
                    source="${this.tracks[this.trackIndex].source}"
                    media-title="${this.tracks[this.trackIndex].title}"
                  ></audio-player>`,
                )
              : ""
          }
        </div>
        ${
          this.tracks.length
            ? html`<div class="controls">
                <button
                  class="btn"
                  type="button"
                  ?disabled="${this.trackIndex <= 0}"
                  @click="${() => this.loadTrack(this.trackIndex - 1, true)}"
                >
                  <simple-icon-lite
                    icon="av:skip-previous"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this.t.previous}</span>
                </button>
                <button
                  class="btn solid"
                  type="button"
                  @click="${this.togglePlay}"
                >
                  <simple-icon-lite
                    icon="${this.playing ? "av:pause" : "av:play-arrow"}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span>${this.playing ? this.t.pause : this.t.play}</span>
                </button>
                <button
                  class="btn"
                  type="button"
                  ?disabled="${this.trackIndex >= this.tracks.length - 1}"
                  @click="${() => this.loadTrack(this.trackIndex + 1, true)}"
                >
                  <span>${this.t.next}</span>
                  <simple-icon-lite
                    icon="av:skip-next"
                    aria-hidden="true"
                  ></simple-icon-lite>
                </button>
              </div>`
            : html`<p>${this.t.noTracks}</p>`
        }
        ${groups.map(
          (g) => html`
            <h3>
              ${g.title}
              <span>(${this._fmt(this.t.tracks, { n: g.tracks.length })})</span>
            </h3>
            <ol>
              ${g.tracks.map(
                (tr) =>
                  html`<li>
                    <button
                      class="track"
                      type="button"
                      aria-current="${tr.i === this.trackIndex ? "true" : "false"}"
                      @click="${() => this.loadTrack(tr.i, true)}"
                    >
                      <simple-icon-lite
                        icon="${tr.i === this.trackIndex && this.playing ? "av:volume-up" : "av:play-arrow"}"
                        aria-hidden="true"
                      ></simple-icon-lite>
                      <span>${tr.pageTitle}</span>
                    </button>
                  </li>`,
              )}
            </ol>
          `,
        )}
      </div>
    `;
  }
}
globalThis.customElements.define(PocketTheme.tag, PocketTheme);
export { PocketTheme };
