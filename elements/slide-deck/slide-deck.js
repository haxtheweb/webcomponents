/**
 * Copyright 2026 The Pennsylvania State University
 * Copyright 2026 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  isDDDBlockFullscreen,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { DDDReadingListStyles } from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { sanitizeHTMLString } from "@haxtheweb/utils/utils.js";
import {
  activityId,
  buildStatement,
  XAPI_ACTIVITY_TYPES,
  XAPI_EXTENSIONS,
} from "@haxtheweb/user-action/lib/xapi.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminPrimitives,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";

// learner data milestones: the deck is split in four quarters by slide; a
// quarter is gone through once every slide in it was shown. progressed is
// sent once for each quarter gone through in order, completed once every
// slide was shown. Decks under four slides send attempted and completed
// only. Each is sent once per learner, ever (the learner profile remembers
// them).
export const SLIDE_DECK_MILESTONES = [0.25, 0.5, 0.75];

// narration playback speeds, stepped through by one button
export const SLIDE_DECK_SPEEDS = ["0.75", "1", "1.25", "1.5", "2"];
// seconds a slide with nothing recorded stays up while the lecture plays
export const SLIDE_DECK_SILENT_SECONDS = 10;
const NARRATION_PREFS_KEY = "slide-deck-narration";

/** seconds as m:ss */
export function clock(value) {
  const total = Math.max(0, Math.floor(Number(value) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * `slide-deck`
 * Presents a PPTX deck imported by HAXcms, from the deck.json manifest written
 * to `files/decks/<name>/`.
 *
 * Content is layered. The manifest's per slide text and speaker notes always
 * render and are what assistive technology and site search read. The original
 * .pptx is painted over that by a renderer which is only fetched once a deck is
 * on screen, so a deck costs nothing until it is looked at and still works when
 * the renderer cannot run.
 *
 * Narration (haxtheweb/issues#3122): an audio file per slide, with an
 * optional WebVTT captions file, kept in the light DOM so the page works
 * without this element or JavaScript:
 *   <audio data-slide="1" src="files/…mp3" controls preload="auto">
 *     <track kind="captions" src="files/…vtt" srclang="en" label="Captions">
 *   </audio>
 * It is recorded or uploaded per slide in the HAX editor, so it needs nothing
 * from the backend beyond file uploads. A deck with any audio offers Listen
 * (the narration plays and moves the slides on; a slide with nothing recorded
 * stays up for `silent-seconds`, 10 by default), Read (each slide's text with
 * what is said over it, a slide at a time) and the deck as it always was.
 * A deck without audio renders exactly as before.
 *
 * @demo demo/index.html
 * @element slide-deck
 */
export class SlideDeck extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "slide-deck";
  }
  /**
   * xAPI statements this element sends (see scripts/generate-xapi-vocabulary.mjs).
   * Five at most per learner however long the deck is.
   */
  static get xapiVocabulary() {
    return {
      tag: "slide-deck",
      event: "user-engagement",
      verbs: ["attempted", "progressed", "completed"],
      objectType: "http://adlnet.gov/expapi/activities/interaction",
      result: [
        "completion",
        "score",
        "extensions.https://haxtheweb.org/xapi/extensions/progress",
      ],
      countsTowardCompletion: false,
      done: "never required; progressed as each quarter of the slides is shown, completed once every slide has been shown; each once per learner",
    };
  }

  constructor() {
    super();
    this._haxstate = false;
    this._resetSeen();
    // learner profile: save where the learner is when they leave; forget it
    // when they clear their progress
    this._learnerLeaveHandler = () => this._saveLearnerState();
    this._learnerClearedHandler = () => {
      this._resetSeen();
      this._learnerChecked = true;
    };
    this.source = null;
    this.deckId = null;
    this.slide = 1;
    this.mode = "slide";
    this.presenting = false;
    this.deck = null;
    this.status = "idle";
    this.rendered = false;
    this.downloadable = true;
    this.narration = [];
    this.silentSeconds = null;
    // narration playback state; none of it is saved with the page
    this.listening = false;
    this.playing = false;
    this.editing = false;
    this.captions = true;
    this.autoContinue = true;
    this.speed = "1";
    this._time = 0;
    this._duration = 0;
    this._hold = 0;
    this._cues = {};
    this._readNarrationPrefs();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      previousSlide: "Previous slide",
      nextSlide: "Next slide",
      viewAllSlides: "View all slides",
      viewOneSlide: "View one slide at a time",
      presentFullScreen: "Present full screen",
      exitFullScreen: "Exit full screen",
      copyLinkToSlide: "Copy link to this slide",
      linkCopied: "Link copied",
      speakerNotes: "Speaker notes",
      loadingPresentation: "Loading presentation",
      presentationUnavailable: "Presentation unavailable",
      slide: "Slide",
      downloadPresentation: "Download presentation",
      slides: "Slides",
      position: "{number} of {total}",
      listen: "Listen",
      pauseListening: "Pause",
      listenToLecture: "Listen to the lecture",
      read: "Read",
      readLecture: "Read the lecture, one slide at a time",
      replaySlide: "Replay",
      replaySlideLong: "Replay this slide's narration",
      showCaptions: "Captions",
      captionsOn: "Hide captions",
      captionsOff: "Show captions",
      speed: "Speed",
      autoContinue: "Continue to the next slide",
      transcript: "Transcript",
      narration: "Narration",
      noNarration: "No narration on this slide",
      continuingIn: "Next slide in {seconds}s",
      narrationOf: "Narration, {time} of {total}",
      narrationUnavailable: "Narration could not be played",
      lectureFinished: "End of the lecture",
      nothingSaid: "Nothing is said over this slide.",
      narrateSlide: "Narration for slide {number}",
      recorded: "recorded",
      notRecorded: "nothing recorded",
      goToSlide: "Go to slide {number}",
      recordedCount: "{count} of {total} slides recorded",
      audio: "Audio",
      audioHelp: "Record it here or upload an mp3.",
      captionsFile: "Captions file (WebVTT)",
      captionsFileHelp: "Optional: timed captions from a .vtt file.",
      playSlide: "Play this slide",
      silentNote:
        "Slides with nothing recorded stay up for {seconds} seconds when the lecture plays.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/slide-deck.ar.json", import.meta.url).href + "/../",
    });
    this._onHashChange = this._onHashChange.bind(this);
    this._onFullscreenChange = this._onFullscreenChange.bind(this);
  }

  static get properties() {
    return {
      ...super.properties,
      /** URL of the deck.json manifest, relative to the site or absolute. */
      source: { type: String },
      /** Disambiguates deep links when a page holds more than one deck. */
      deckId: { type: String, attribute: "deck-id" },
      /** Currently displayed slide, 1 based. */
      slide: { type: Number, reflect: true },
      /** "slide" for one at a time, "grid" for every slide plus notes. */
      mode: { type: String, reflect: true },
      presenting: { type: Boolean, reflect: true },
      deck: { type: Object },
      status: { type: String, reflect: true },
      rendered: { type: Boolean, reflect: true },
      /** Show a download button for the original .pptx in the player controls. */
      downloadable: { type: Boolean, reflect: true },
      /**
       * Narration recorded or uploaded per slide:
       * `[{ slide, audio, captions }]`, file paths relative to the site.
       */
      narration: { type: Array, attribute: false },
      /** Seconds a slide with nothing recorded stays up while the lecture plays (10 when unset). */
      silentSeconds: { type: Number, attribute: "silent-seconds" },
      listening: { type: Boolean, state: true },
      playing: { type: Boolean, state: true },
      editing: { type: Boolean, state: true },
      captions: { type: Boolean, state: true },
      autoContinue: { type: Boolean, state: true },
      speed: { type: String, state: true },
      _hold: { type: Number, state: true },
      _cues: { type: Object, state: true },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    this._readNarrationFromLightDom();
    this._watchNarrationLightDom();
    globalThis.addEventListener("hashchange", this._onHashChange);
    this.addEventListener("fullscreenchange", this._onFullscreenChange);
    globalThis.addEventListener("pagehide", this._learnerLeaveHandler);
    globalThis.addEventListener(
      "learner-progress-cleared",
      this._learnerClearedHandler,
    );
  }

  disconnectedCallback() {
    // the learner moved on (another page of the site): keep where they were
    this._saveLearnerState();
    globalThis.removeEventListener("pagehide", this._learnerLeaveHandler);
    globalThis.removeEventListener(
      "learner-progress-cleared",
      this._learnerClearedHandler,
    );
    globalThis.removeEventListener("hashchange", this._onHashChange);
    this.removeEventListener("fullscreenchange", this._onFullscreenChange);
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    this._releaseRenderer();
    this._releaseNarration();
    super.disconnectedCallback();
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // while editing, the edit form lists every slide of a newly loaded deck
    if (changedProperties.has("deck") && this.deck && this.editing) {
      this._syncNarration();
    }
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("source") && this.source) {
      this.loadDeck();
    }
    if (changedProperties.has("deck")) {
      // a new deck is a new activity; what this learner did with it before
      // (and where they stopped) comes back from the learner profile
      this._resetSeen();
      this._readLearnerRecord();
    }
    if (changedProperties.has("slide") && this.deck) {
      this._message = null;
      this._syncHash();
      this.paintCurrentSlide();
    }
    if (
      this.deck &&
      this.mode === "slide" &&
      (changedProperties.has("slide") ||
        changedProperties.has("deck") ||
        changedProperties.has("mode"))
    ) {
      this._trackSeen();
    }
    if (changedProperties.has("mode") && this.mode === "slide") {
      this.paintCurrentSlide();
    }
    this._narrationUpdated(changedProperties);
  }

  get slides() {
    return (this.deck && this.deck.slides) || [];
  }

  get currentSlide() {
    return this.slides[this.slide - 1] || null;
  }

  /** Prefix for the location hash, so two decks on a page cannot collide. */
  get hashPrefix() {
    return encodeURIComponent(
      this.deckId || (this.deck && this.deck.title) || "slide",
    );
  }

  /** Fetch the manifest, then honour any slide named in the URL. */
  async loadDeck() {
    const load = {};
    this._load = load;
    this._releaseRenderer();
    this.deck = null;
    this.status = "loading";
    this.rendered = false;
    try {
      // import paths are site relative, so resolve against the HAX <base>
      const response = await fetch(
        new URL(this.source, globalThis.document.baseURI).href,
      );
      if (!response.ok) {
        throw new Error(`deck manifest ${response.status}`);
      }
      const deck = await response.json();
      // a newer source was set while this one was loading
      if (load !== this._load) {
        return;
      }
      this.deck = deck;
      this.status = "ready";
      // the previous deck's slide may be past the end of this one
      this.goTo(this.slide);
      this._readHash();
      this._watchForViewport();
    } catch (error) {
      if (load === this._load) {
        this.status = "error";
        console.error(`slide-deck: ${error.message}`);
      }
    }
  }

  /** Only pay for the renderer once the deck is actually looked at. */
  _watchForViewport() {
    if (this._observer || !globalThis.IntersectionObserver) {
      return;
    }
    this._observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        this._observer.disconnect();
        this._observer = null;
        this.paintCurrentSlide();
      }
    });
    this._observer.observe(this);
  }

  /** Drop the renderer, disposing it once any load in flight settles. */
  _releaseRenderer() {
    if (this._renderer) {
      this._renderer.then(
        (renderer) => renderer.dispose(),
        () => {},
      );
      this._renderer = null;
    }
  }

  /**
   * Paint the current slide with the real presentation. Any failure leaves the
   * manifest text on screen, which is a usable deck in its own right.
   */
  async paintCurrentSlide() {
    if (
      this._observer ||
      !this.deck ||
      !this.deck.pptx ||
      this.mode !== "slide"
    ) {
      return;
    }
    const stage = this.shadowRoot && this.shadowRoot.querySelector("#stage");
    if (!stage) {
      return;
    }
    const { slide } = this;
    try {
      if (!this._renderer) {
        const pptx = new URL(this.deck.pptx, globalThis.document.baseURI).href;
        // shared by every paint until it settles, so the deck loads once
        this._renderer = import("./lib/slide-deck-renderer.js").then(
          ({ DeckRenderer }) => DeckRenderer.load(pptx),
        );
      }
      const pending = this._renderer;
      const renderer = await pending;
      // newer navigation, a mode change or a new source has taken over
      if (
        pending !== this._renderer ||
        slide !== this.slide ||
        !stage.isConnected
      ) {
        return;
      }
      this.style.setProperty(
        "--slide-deck-aspect-ratio",
        `${renderer.aspectRatio}`,
      );
      await renderer.render(stage, slide - 1);
      this.rendered = true;
    } catch (error) {
      this.rendered = false;
      console.error(`slide-deck: ${error.message}`);
    }
  }

  goTo(number) {
    const total = this.slides.length;
    if (total) {
      this.slide = Math.min(Math.max(number, 1), total);
    }
  }

  showSlide(number) {
    this.mode = "slide";
    this.goTo(number);
  }

  toggleMode() {
    this.mode = this.mode === "grid" ? "slide" : "grid";
  }

  async togglePresenting() {
    // ask this deck's own root: document.fullscreenElement is retargeted to
    // the outermost shadow host when the deck sits inside a shadow root
    try {
      if (isDDDBlockFullscreen(this.getRootNode(), this)) {
        await globalThis.document.exitFullscreen();
      } else if (this.requestFullscreen) {
        this.mode = "slide";
        await this.requestFullscreen();
      }
    } catch {
      // full screen refused or already left; fullscreenchange keeps state
    }
  }

  /**
   * Whether presenting is possible at all. The Fullscreen API can be
   * missing or blocked (e.g. a sandboxed iframe), and a present button
   * that silently no-ops is a trap for keyboard users, so the control
   * renders disabled instead.
   */
  get fullscreenAvailable() {
    return Boolean(
      this.requestFullscreen && globalThis.document.fullscreenEnabled,
    );
  }

  async copyLink() {
    const url = new URL(globalThis.location.href);
    url.hash = `${this.hashPrefix}-slide-${this.slide}`;
    try {
      await globalThis.navigator.clipboard.writeText(url.href);
      this._announce(this.t.linkCopied);
    } catch (error) {
      console.error(`slide-deck: ${error.message}`);
    }
  }

  /**
   * Download the original .pptx referenced by the manifest. Resolves the
   * manifest's `pptx` path against the document base URI and triggers a
   * download via a temporary anchor with a `download` attribute.
   */
  downloadPptx() {
    if (!this.deck || !this.deck.pptx) return;
    let href;
    try {
      href = new URL(this.deck.pptx, globalThis.document.baseURI).href;
    } catch (error) {
      console.error(`slide-deck: ${error.message}`);
      return;
    }
    // derive a filename from the deck source or title, falling back to
    // original.pptx so the download attribute always has a value
    let filename = "original.pptx";
    const base =
      (this.deck.source && String(this.deck.source)) ||
      (this.deck.title && String(this.deck.title)) ||
      "";
    if (base) {
      const withoutExt = base.replace(/\.pptx$/i, "").replace(/\.json$/i, "");
      const tail = withoutExt.split("/").pop();
      if (tail) {
        filename = tail + ".pptx";
      }
    }
    const a = globalThis.document.createElement("a");
    a.href = href;
    a.download = filename;
    a.style.display = "none";
    globalThis.document.body.appendChild(a);
    a.click();
    globalThis.document.body.removeChild(a);
  }

  _onFullscreenChange() {
    this.presenting = isDDDBlockFullscreen(this.getRootNode(), this);
  }

  _onHashChange() {
    this._readHash();
  }

  _readHash() {
    const prefix = `#${this.hashPrefix}-slide-`;
    const { hash } = globalThis.location;
    const number = hash.slice(prefix.length);
    if (hash.startsWith(prefix) && /^\d+$/.test(number)) {
      this.goTo(Number(number));
    }
  }

  _syncHash() {
    const url = new URL(globalThis.location.href);
    url.hash = `${this.hashPrefix}-slide-${this.slide}`;
    if (url.href === globalThis.location.href) {
      return;
    }
    // a bare "#hash" would resolve against the HAX <base>, not this page
    globalThis.history.replaceState(null, "", url.href);
  }

  _announce(message) {
    this._message = message;
    this.requestUpdate();
  }

  /**
   * Narration: what is tied to a slide, `{ slide, audio, captions }`, or
   * null when the slide has no audio and no captions file
   */
  narrationFor(slide) {
    if (!slide) {
      return null;
    }
    const entry = (Array.isArray(this.narration) ? this.narration : []).find(
      (item) => item && Number(item.slide) === slide.number,
    );
    return entry && (entry.audio || entry.captions) ? entry : null;
  }

  /** Narration: some slide of this deck has audio */
  get narrated() {
    return this.slides.some((slide) => {
      const narration = this.narrationFor(slide);
      return Boolean(narration && narration.audio);
    });
  }

  /** Narration: the current slide's entry when it has audio */
  get currentNarration() {
    const narration = this.narrationFor(this.currentSlide);
    return narration && narration.audio ? narration : null;
  }

  /** Narration: the light DOM audio element for a slide number */
  _audioFor(number) {
    return (
      Array.from(this.children).find(
        (child) =>
          child.tagName === "AUDIO" && Number(child.dataset.slide) === number,
      ) || null
    );
  }

  /**
   * Narration lives in the light DOM, so a page without this element (or
   * without JavaScript) still has a player and captions per slide, and the
   * first clip is known to anything rendering the page:
   *   <audio data-slide="1" src="…mp3" controls preload="auto">
   *     <track kind="captions" src="…vtt" srclang="en" label="Captions">
   *   </audio>
   * Read it into `narration`, the list the edit form and recording use.
   */
  _readNarrationFromLightDom() {
    const list = Array.from(this.children)
      .filter((child) => child.tagName === "AUDIO" && child.dataset.slide)
      .map((audio) => {
        const track = audio.querySelector("track");
        return {
          slide: Number(audio.dataset.slide),
          audio: audio.getAttribute("src") || "",
          captions: (track && track.getAttribute("src")) || "",
        };
      })
      .filter((entry) => entry.slide > 0)
      .sort((a, b) => a.slide - b.slide);
    this.__narrationFromDom = true;
    if (this.editing && this.deck) {
      this._syncNarration(list);
    } else if (JSON.stringify(list) !== JSON.stringify(this.narration)) {
      this.narration = list;
    } else {
      this.__narrationFromDom = false;
    }
  }

  /**
   * Write `narration` back to the light DOM: one audio element per slide
   * with a file, its captions as a track. The first clip preloads; the rest
   * wait until they are near.
   * @param {HTMLElement} host where to write (this, or the node being saved)
   * @param {boolean} saving set preload from scratch, as the page is saved
   */
  _writeNarrationToLightDom(host = this, saving = false) {
    const entries = (Array.isArray(host.narration) ? host.narration : [])
      .filter((entry) => entry && (entry.audio || entry.captions))
      .sort((a, b) => Number(a.slide) - Number(b.slide));
    const keep = new Set();
    let first = true;
    entries.forEach((entry) => {
      const number = Number(entry.slide);
      let audio = Array.from(host.children).find(
        (child) =>
          child.tagName === "AUDIO" && Number(child.dataset.slide) === number,
      );
      if (!audio) {
        audio = globalThis.document.createElement("audio");
        audio.setAttribute("data-slide", number);
        host.appendChild(audio);
      }
      keep.add(audio);
      const setAttr = (el, name, value) => {
        if (value) {
          if (el.getAttribute(name) !== String(value)) {
            el.setAttribute(name, value);
          }
        } else if (el.hasAttribute(name)) {
          el.removeAttribute(name);
        }
      };
      setAttr(audio, "src", entry.audio);
      if (!audio.hasAttribute("controls")) {
        audio.setAttribute("controls", "");
      }
      const preload = entry.audio && first ? "auto" : "none";
      if (entry.audio) {
        first = false;
      }
      if (saving || !audio.hasAttribute("preload")) {
        audio.setAttribute("preload", preload);
      }
      let track = audio.querySelector("track");
      if (entry.captions) {
        if (!track) {
          track = globalThis.document.createElement("track");
          track.setAttribute("kind", "captions");
          track.setAttribute(
            "srclang",
            globalThis.document.documentElement.lang || "en",
          );
          track.setAttribute("label", this.t.showCaptions);
          audio.appendChild(track);
        }
        setAttr(track, "src", entry.captions);
      } else if (track) {
        track.remove();
      }
    });
    Array.from(host.children)
      .filter(
        (child) =>
          child.tagName === "AUDIO" && child.dataset.slide && !keep.has(child),
      )
      .forEach((child) => child.remove());
  }

  _watchNarrationLightDom() {
    if (this.__narrationObserver || !globalThis.MutationObserver) {
      return;
    }
    this.__narrationObserver = new MutationObserver(() =>
      this._readNarrationFromLightDom(),
    );
    this.__narrationObserver.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "data-slide"],
    });
  }

  _narrationUpdated(changedProperties) {
    if (changedProperties.has("narration")) {
      // a change from the edit form or a recording is written to the light
      // DOM, which is what the page saves; a change read from it is not
      if (this.__narrationFromDom) {
        this.__narrationFromDom = false;
      } else {
        this._writeNarrationToLightDom();
      }
    }
    if (!this.deck) {
      return;
    }
    if (changedProperties.has("deck") || changedProperties.has("narration")) {
      this._loadCaptions();
    }
    if (
      changedProperties.has("slide") ||
      changedProperties.has("deck") ||
      changedProperties.has("narration")
    ) {
      this._loadSlideAudio();
    }
    if (changedProperties.has("mode") && this.mode !== "slide") {
      this._stopListening();
    }
    if (changedProperties.has("speed") && this.__current) {
      this.__current.playbackRate = Number(this.speed) || 1;
    }
  }

  /**
   * Narration: one entry per slide of the deck while editing, so the edit
   * form lists every slide by number and title whatever was recorded so far.
   * Titles are for the form only; the light DOM never carries them.
   * @param {Array} [from] entries to start from, else the current list
   */
  _syncNarration(from) {
    const known = {};
    (Array.isArray(from) ? from : this.narration || []).forEach((entry) => {
      if (entry && entry.slide) {
        known[Number(entry.slide)] = entry;
      }
    });
    const next = this.slides.map((slide) => {
      const entry = known[slide.number] || {};
      return {
        slide: slide.number,
        title: `${slide.number}. ${slide.title}`,
        audio: entry.audio || "",
        captions: entry.captions || "",
      };
    });
    if (JSON.stringify(next) !== JSON.stringify(this.narration)) {
      this.narration = next;
    } else {
      this.__narrationFromDom = false;
    }
  }

  /** Narration: change one slide's file */
  _setNarration(number, key, value) {
    this._syncNarration();
    this.__narrationFromDom = false;
    this.narration = this.narration.map((entry) =>
      Number(entry.slide) === number ? { ...entry, [key]: value || "" } : entry,
    );
  }

  _readNarrationPrefs() {
    try {
      const prefs = JSON.parse(
        globalThis.localStorage.getItem(NARRATION_PREFS_KEY) || "{}",
      );
      if (typeof prefs.captions === "boolean") {
        this.captions = prefs.captions;
      }
      if (typeof prefs.autoContinue === "boolean") {
        this.autoContinue = prefs.autoContinue;
      }
      if (SLIDE_DECK_SPEEDS.includes(prefs.speed)) {
        this.speed = prefs.speed;
      }
    } catch {
      // storage blocked or unreadable: the defaults stand
    }
  }

  _saveNarrationPrefs() {
    try {
      globalThis.localStorage.setItem(
        NARRATION_PREFS_KEY,
        JSON.stringify({
          captions: this.captions,
          autoContinue: this.autoContinue,
          speed: this.speed,
        }),
      );
    } catch {
      // storage blocked: the choice lasts for this visit
    }
  }

  /**
   * Narration: every slide's captions, read by the browser from each track
   * (WebVTT), so captions, the transcript and Read have text. The
   * transcript is drawn with a11y-collapse, loaded only when there is one.
   */
  _loadCaptions() {
    const cueText = (cue) => {
      if (cue.getCueAsHTML) {
        return cue.getCueAsHTML().textContent.replace(/\s+/g, " ").trim();
      }
      return String(cue.text || "").trim();
    };
    const read = (number, element) => {
      const list = element.track && element.track.cues;
      if (!list || !list.length) {
        return;
      }
      const cues = Array.from(list)
        .map((cue) => ({
          start: cue.startTime,
          end: cue.endTime,
          text: cueText(cue),
        }))
        .filter((cue) => cue.text);
      this._cues = { ...this._cues, [number]: cues };
      import("@haxtheweb/a11y-collapse/a11y-collapse.js");
    };
    const next = {};
    this.slides.forEach((slide) => {
      const audio = this._audioFor(slide.number);
      const element = audio ? audio.querySelector("track") : null;
      if (!element || !element.track) {
        return;
      }
      if (this._cues[slide.number]) {
        next[slide.number] = this._cues[slide.number];
      }
      if (!this.__trackListeners) {
        this.__trackListeners = new WeakSet();
      }
      if (!this.__trackListeners.has(element)) {
        this.__trackListeners.add(element);
        element.addEventListener("load", () => read(slide.number, element));
      }
      // hidden: the browser loads and parses the file without drawing it
      element.track.mode = "hidden";
      read(slide.number, element);
    });
    // slides whose captions were removed lose their text
    Object.keys(this._cues).forEach((key) => {
      const audio = this._audioFor(Number(key));
      if (!audio || !audio.querySelector("track")) {
        this._cues = Object.fromEntries(
          Object.entries(this._cues).filter(([k]) => k !== key),
        );
      }
    });
    return next;
  }

  /** Narration: listen to a light DOM audio element once */
  _bindAudio(audio) {
    if (!this.__boundAudio) {
      this.__boundAudio = new WeakSet();
    }
    if (this.__boundAudio.has(audio)) {
      return;
    }
    this.__boundAudio.add(audio);
    const current = () => audio === this.__current;
    audio.addEventListener("timeupdate", () => {
      if (current()) {
        this._time = audio.currentTime;
        this.requestUpdate();
      }
    });
    audio.addEventListener("loadedmetadata", () => {
      if (current()) {
        this._duration = audio.duration;
        this.requestUpdate();
      }
    });
    audio.addEventListener("play", () => {
      if (current()) {
        this.playing = true;
      }
    });
    audio.addEventListener("pause", () => {
      if (current()) {
        this.playing = false;
      }
    });
    audio.addEventListener("ended", () => {
      if (current()) {
        this._narrationEnded();
      }
    });
    audio.addEventListener("error", () => {
      if (current() && audio.getAttribute("src") && this.listening) {
        this.listening = false;
        this._announce(this.t.narrationUnavailable);
      }
    });
  }

  /** Narration: the current slide's light DOM audio becomes the player */
  _loadSlideAudio() {
    this._clearHold();
    const narration = this.currentNarration;
    const audio = narration ? this._audioFor(this.slide) : null;
    if (audio !== this.__current) {
      if (this.__current) {
        this.__current.pause();
      }
      this.__current = audio;
      this.playing = false;
      this._time = 0;
      this._duration = 0;
      if (audio) {
        this._bindAudio(audio);
        audio.currentTime = 0;
        audio.playbackRate = Number(this.speed) || 1;
        // the learner bar draws a simple-fields-field
        import("@haxtheweb/simple-fields/lib/simple-fields-field.js");
        if (audio.readyState > 0 && isFinite(audio.duration)) {
          this._duration = audio.duration;
        }
      }
    }
    // the next slide's clip starts loading now so the lecture does not stall
    const after = this._audioFor(this.slide + 1);
    if (after && after.getAttribute("preload") === "none") {
      after.setAttribute("preload", "auto");
    }
    if (this.listening) {
      this._playCurrent();
    }
  }

  _releaseNarration() {
    this._stopListening();
    if (this.__narrationObserver) {
      this.__narrationObserver.disconnect();
      this.__narrationObserver = null;
    }
    this.__current = null;
  }

  _playCurrent() {
    if (this.currentNarration && this.__current) {
      const started = this.__current.play();
      if (started && started.catch) {
        started.catch((error) => {
          // AbortError only means a newer slide took over
          if (error && error.name !== "AbortError") {
            this.listening = false;
          }
        });
      }
    } else if (this.slide < this.slides.length) {
      this._startHold();
    } else {
      this._finish();
    }
  }

  /** Narration: play the lecture from this slide, or pause it */
  toggleListening() {
    if (this.listening) {
      this._stopListening();
    } else {
      this.mode = "slide";
      this.listening = true;
      this._playCurrent();
    }
  }

  /** Narration: switch between Read and the slides */
  toggleRead() {
    this.mode = this.mode === "read" ? "slide" : "read";
  }

  /** Narration: one tap steps through the speeds */
  nextSpeed() {
    this.speed =
      SLIDE_DECK_SPEEDS[
        (SLIDE_DECK_SPEEDS.indexOf(this.speed) + 1) % SLIDE_DECK_SPEEDS.length
      ];
    this._saveNarrationPrefs();
  }

  _stopListening() {
    this.listening = false;
    this._clearHold();
    if (this.__current) {
      this.__current.pause();
    }
  }

  /** Narration: play this slide's narration from the start */
  replay() {
    if (this.__current) {
      this.__current.currentTime = 0;
    }
    this.listening = true;
    this._playCurrent();
  }

  /** Narration: play from a line of the transcript */
  seekTo(cue) {
    if (this.__current) {
      this.__current.currentTime = cue.start + 0.01;
    }
    this._time = cue.start;
    if (!this.listening) {
      this.listening = true;
      this._playCurrent();
    }
  }

  _narrationEnded() {
    if (!this.listening) {
      return;
    }
    if (this.slide >= this.slides.length) {
      this._finish();
    } else if (this.autoContinue) {
      this.goTo(this.slide + 1);
    } else {
      this.listening = false;
    }
  }

  _finish() {
    this.listening = false;
    this._announce(this.t.lectureFinished);
  }

  /** seconds a slide with nothing recorded stays up while listening */
  get silentHold() {
    const seconds = Number(this.silentSeconds);
    return seconds > 0 ? seconds : SLIDE_DECK_SILENT_SECONDS;
  }

  /** Narration: a slide that explains itself stays up, then the lecture goes on */
  _startHold() {
    this._clearHold();
    if (!this.autoContinue) {
      this.listening = false;
      return;
    }
    this._hold = this.silentHold;
    this.__holdTimer = globalThis.setInterval(() => {
      this._hold -= 1;
      if (this._hold <= 0) {
        this._clearHold();
        this.goTo(this.slide + 1);
      }
    }, 1000);
  }

  _clearHold() {
    if (this.__holdTimer) {
      globalThis.clearInterval(this.__holdTimer);
      this.__holdTimer = null;
    }
    this._hold = 0;
  }

  _activeCue(cues) {
    return cues.findIndex(
      (cue) => this._time >= cue.start && this._time < cue.end + 0.3,
    );
  }

  _onKeyDown(event) {
    // typing in a field (a URL, a recording's name) never turns the slide
    const origin = event.composedPath ? event.composedPath()[0] : null;
    if (
      origin &&
      origin.matches &&
      origin.matches("input, textarea, select, [contenteditable]")
    ) {
      return;
    }
    const keys = {
      ArrowLeft: () => this.goTo(this.slide - 1),
      ArrowRight: () => this.goTo(this.slide + 1),
      Home: () => this.goTo(1),
      End: () => this.goTo(this.slides.length),
    };
    if (keys[event.key]) {
      event.preventDefault();
      keys[event.key]();
    }
  }

  static get styles() {
    return [
      super.styles,
      DDDReadingListStyles,
      DDDBlockStyles,
      // recording narration is editing: it wears the HAX UI admin layer
      ...HaxUiAdminTokens,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
          color: var(--ddd-theme-primary);
        }
        :host([presenting]) {
          background-color: var(--ddd-theme-default-coalyGray, #000);
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        :host([status="error"]) #stage {
          display: none;
        }
        #stage {
          position: relative;
          width: 100%;
          aspect-ratio: 1 / var(--slide-deck-aspect-ratio, 0.5625);
          overflow: hidden;
          background-color: var(--ddd-theme-default-white, #fff);
          border: var(--ddd-border-xs);
        }
        /* the painted slide is decorative; the manifest text below is what
           assistive technology reads */
        #stage > * {
          pointer-events: none;
        }
        .text {
          padding: var(--ddd-spacing-3);
          border: var(--ddd-border-xs);
          border-top: none;
        }
        :host([rendered]) .text {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
          border: none;
          padding: var(--ddd-spacing-0);
        }
        /* full screen sits on a dark backdrop, so the header uses its dark
           colours there whatever the page scheme is */
        :host([presenting]) .ddd-block {
          color-scheme: dark;
          border: none;
          border-radius: var(--ddd-radius-0);
        }
        .ddd-block:focus {
          outline: none;
        }
        .ddd-block:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        .ddd-block-header {
          flex-wrap: wrap;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-3);
        }
        .ddd-block-actions {
          gap: var(--ddd-spacing-2);
          margin-inline-start: auto;
        }
        /* the actions are simple-icon-button-lite: the shared action ring
           plus the toggle and focus states it signals by attribute */
        .ddd-block-action {
          --simple-icon-button-border-radius: var(--ddd-radius-rounded);
          --simple-icon-button-focus-background-color: transparent;
          --simple-icon-button-toggled-background-color: transparent;
          --simple-icon-button-focus-opacity: 1;
        }
        .ddd-block-action:focus-within {
          border-color: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-linkLight)
            )
          );
          outline: none;
        }
        /* the inner button already dims itself when disabled */
        .ddd-block-action[disabled] {
          opacity: 1;
        }
        /* a toggle that is on is filled */
        .ddd-block-action[toggled] {
          border-color: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-linkLight)
            )
          );
          background-color: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-linkLight)
            )
          );
          color: var(
            --ddd-palette-accent-ink,
            light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-potentialMidnight)
            )
          );
        }
        .ddd-block #stage {
          border: none;
        }
        .ddd-block .text {
          border: none;
        }
        .grid {
          display: grid;
          gap: var(--ddd-spacing-3);
        }
        .ddd-block .grid {
          padding: var(--ddd-spacing-3);
        }
        .card {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: var(--ddd-spacing-3);
          padding: var(--ddd-spacing-2);
          border: var(--ddd-border-xs);
          /* the cards are buttons: an edge that holds 3:1 */
          border-color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneGray)
          );
          text-align: start;
          background: none;
          font: inherit;
          color: inherit;
          cursor: pointer;
        }
        .card:focus-visible {
          outline: var(--ddd-border-sm);
        }
        .notes {
          font-size: var(--ddd-font-size-4xs);
        }
        .notes p {
          white-space: pre-line;
        }
        .message {
          padding: var(--ddd-spacing-3);
        }
        @media (max-width: 640px) {
          .card {
            grid-template-columns: 1fr;
          }
        }
        /* the narration controls carry text, but their edge still holds
           3:1 against the block so they read as controls */
        .narration-header .ddd-block-action {
          border-color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneGray)
          );
        }
        .listen-action[data-on] {
          border-color: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-linkLight)
            )
          );
          font-weight: var(--ddd-font-weight-bold);
        }
        .caption {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: calc(var(--ddd-spacing-12) + var(--ddd-spacing-2));
          margin: 0;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          box-sizing: border-box;
          background-color: var(--ddd-theme-default-coalyGray, #262626);
          color: var(--ddd-theme-default-white, #fff);
          font-family: var(--ddd-font-primary);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-140);
          text-align: center;
        }
        :host([presenting]) .caption {
          font-size: var(--ddd-font-size-s);
        }
        .narration {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-3);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          border-top: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }
        .progress {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          flex: 1 1 10rem;
          min-width: 8rem;
          font-size: var(--ddd-font-size-4xs);
          font-variant-numeric: tabular-nums;
        }
        .track {
          flex: 1;
          height: var(--ddd-spacing-1);
          border-radius: var(--ddd-radius-rounded);
          background-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
          overflow: hidden;
        }
        .track span {
          display: block;
          height: 100%;
          background-color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-linkLight)
          );
        }
        .silent {
          flex: 1 1 10rem;
          font-size: var(--ddd-font-size-4xs);
        }
        .settings {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-4);
        }
        .settings simple-fields-field {
          --simple-fields-margin: 0;
          --simple-fields-margin-small: 0;
          margin: 0;
          font-size: var(--ddd-font-size-4xs);
        }
        .settings .speed {
          min-width: 5.5rem;
          font-variant-numeric: tabular-nums;
          border-color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneGray)
          );
        }
        /* narrow columns: the header actions may shrink to the column and
           wrap instead of running off the edge */
        .ddd-block-actions {
          flex: 1 1 auto;
          min-width: 0;
          max-width: 100%;
        }
        .deck-focus:focus {
          outline: none;
        }
        .deck-focus:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        .transcript {
          border-top: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }
        .transcript ol {
          list-style: none;
          margin: 0;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3)
            var(--ddd-spacing-3);
          display: grid;
          gap: var(--ddd-spacing-1);
        }
        .cue {
          display: flex;
          gap: var(--ddd-spacing-3);
          width: 100%;
          min-height: var(--ddd-spacing-8);
          padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
          border: var(--ddd-border-xs);
          border-color: transparent;
          border-inline-start: var(--ddd-border-md);
          border-inline-start-color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneGray)
          );
          border-radius: var(--ddd-radius-sm);
          background: none;
          color: inherit;
          font: inherit;
          font-family: var(--ddd-font-primary);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-140);
          text-align: start;
          cursor: pointer;
        }
        .cue:hover {
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
        }
        .cue:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        .cue[aria-current="true"] {
          border-inline-start-width: var(--ddd-spacing-2);
          border-color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-linkLight)
          );
          font-weight: var(--ddd-font-weight-bold);
        }
        .cue time {
          flex: none;
          min-width: 2.5em;
          font-variant-numeric: tabular-nums;
        }
        /* recording is an editor surface: it takes the HAX UI surface and
           text pair together, so it reads the same on any page scheme */
        .authoring {
          /* the editor's HAX UI scheme, as HaxUiAdminScheme sets it on admin
             hosts, scoped to the panel so the deck keeps the page's */
          color-scheme: var(--hax-ui-color-scheme, inherit);
          background-color: var(--hax-ui-surface);
          display: grid;
          gap: var(--hax-ui-gap-lg);
          padding: var(--hax-ui-gap-lg) var(--ddd-spacing-4)
            var(--ddd-spacing-4);
          border-top: 1px solid var(--hax-ui-line);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        .authoring-head {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          justify-content: space-between;
          gap: var(--hax-ui-gap);
        }
        .authoring-title {
          margin: 0;
          font-size: var(--ddd-font-size-xs);
        }
        .strip {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap);
        }
        .strip-slide {
          font-variant-numeric: tabular-nums;
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
        }
        /* the slide on screen: an ink edge, never color alone */
        .strip-slide[aria-current="step"] {
          border: 2px solid var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text);
        }
        .strip-slide:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        .authoring .hax-ui-field-row {
          padding: 0;
          border-bottom: none;
        }
        .authoring .hax-ui-field-control {
          display: grid;
          gap: var(--hax-ui-gap);
        }
        .play-slide {
          justify-self: start;
        }
        /* the URL box's own input fills the 40px box, so the whole box is
           the tap target (WCAG 2.5.8) */
        .authoring hax-upload-field::part(url-input) {
          min-height: 32px;
        }
        .read {
          padding: var(--ddd-spacing-3) var(--ddd-spacing-4)
            var(--ddd-spacing-4);
          font-family: var(--ddd-font-primary);
          line-height: var(--ddd-lh-150);
        }
        .read > :first-child {
          margin-top: 0;
        }
        .read h1,
        .read h2 {
          font-size: var(--ddd-font-size-m);
          line-height: var(--ddd-lh-120);
        }
        .read-narration {
          margin-top: var(--ddd-spacing-4);
          padding-top: var(--ddd-spacing-3);
          border-top: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
        }
        .read-narration h4 {
          margin: 0 0 var(--ddd-spacing-2);
        }
        .grid-narration {
          margin-top: var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-4xs);
        }
        .grid-narration p {
          margin: var(--ddd-spacing-1) 0 0;
        }
        @media (max-width: 640px) {
          .progress {
            flex-basis: 100%;
          }
        }
      `,
    ];
  }

  renderToolbar() {
    const last = this.slides.length;
    return html`<div class="bar ddd-block-header">
        <span class="ddd-block-chip" aria-hidden="true"
          ><simple-icon-lite icon="image:slideshow"></simple-icon-lite
        ></span>
        <span class="ddd-block-text">
          <span class="ddd-block-label count"
            >${this.t.slides} ·
            ${this.t.position
              .replace("{number}", () => this.slide)
              .replace("{total}", () => last)}</span
          >
          ${
            this.deck && this.deck.title
              ? html`<span class="ddd-block-title">${this.deck.title}</span>`
              : nothing
          }
        </span>
        <span class="ddd-block-actions">
          <simple-icon-button-lite
            class="ddd-block-action"
            icon="icons:chevron-left"
            label="${this.t.previousSlide}"
            title="${this.t.previousSlide}"
            ?disabled="${this.slide <= 1 || this.mode === "grid"}"
            @click="${() => this.goTo(this.slide - 1)}"
          ></simple-icon-button-lite>
          <simple-icon-button-lite
            class="ddd-block-action"
            icon="icons:chevron-right"
            label="${this.t.nextSlide}"
            title="${this.t.nextSlide}"
            ?disabled="${this.slide >= last || this.mode === "grid"}"
            @click="${() => this.goTo(this.slide + 1)}"
          ></simple-icon-button-lite>
          <simple-icon-button-lite
            class="ddd-block-action"
            icon="icons:link"
            label="${this.t.copyLinkToSlide}"
            title="${this.t.copyLinkToSlide}"
            @click="${this.copyLink}"
          ></simple-icon-button-lite>
          <simple-icon-button-lite
            class="ddd-block-action"
            icon="${this.mode === "grid" ? "icons:view-carousel" : "icons:apps"}"
            label="${
              this.mode === "grid" ? this.t.viewOneSlide : this.t.viewAllSlides
            }"
            title="${
              this.mode === "grid" ? this.t.viewOneSlide : this.t.viewAllSlides
            }"
            toggles
            ?toggled="${this.mode === "grid"}"
            @click="${this.toggleMode}"
          ></simple-icon-button-lite>
          <simple-icon-button-lite
            class="ddd-block-action"
            icon="${
              this.presenting ? "icons:fullscreen-exit" : "icons:fullscreen"
            }"
            label="${
              this.presenting ? this.t.exitFullScreen : this.t.presentFullScreen
            }"
            title="${
              this.presenting ? this.t.exitFullScreen : this.t.presentFullScreen
            }"
            toggles
            ?toggled="${this.presenting}"
            ?disabled="${!this.fullscreenAvailable}"
            @click="${this.togglePresenting}"
          ></simple-icon-button-lite>
          ${
            this.downloadable && this.deck && this.deck.pptx
              ? html`<simple-icon-button-lite
                  class="ddd-block-action"
                  icon="icons:file-download"
                  label="${this.t.downloadPresentation}"
                  title="${this.t.downloadPresentation}"
                  @click="${this.downloadPptx}"
                ></simple-icon-button-lite>`
              : nothing
          }
        </span>
      </div>
      ${this.renderNarrationHeader()}`;
  }

  /** Narration: Listen, Read and, on the slides, Replay and Captions */
  renderNarrationHeader() {
    if (!this.narrated || this.editing) {
      return nothing;
    }
    return html`<div class="ddd-block-header narration-header">
      <button
        type="button"
        class="ddd-block-action has-text listen-action"
        ?data-on="${this.listening}"
        title="${this.t.listenToLecture}"
        @click="${this.toggleListening}"
      >
        <simple-icon-lite
          icon="${this.listening ? "av:pause" : "av:play-arrow"}"
          aria-hidden="true"
        ></simple-icon-lite>
        <span>${this.listening ? this.t.pauseListening : this.t.listen}</span>
      </button>
      <button
        type="button"
        class="ddd-block-action has-text"
        aria-pressed="${this.mode === "read" ? "true" : "false"}"
        title="${this.t.readLecture}"
        @click="${this.toggleRead}"
      >
        <simple-icon-lite
          icon="icons:chrome-reader-mode"
          aria-hidden="true"
        ></simple-icon-lite>
        <span>${this.t.read}</span>
      </button>
      ${
        this.mode !== "slide"
          ? nothing
          : html`<button
                type="button"
                class="ddd-block-action has-text"
                title="${this.t.replaySlideLong}"
                ?disabled="${!this.currentNarration}"
                @click="${this.replay}"
              >
                <simple-icon-lite
                  icon="av:replay"
                  aria-hidden="true"
                ></simple-icon-lite>
                <span>${this.t.replaySlide}</span>
              </button>
              <button
                type="button"
                class="ddd-block-action has-text"
                aria-pressed="${this.captions ? "true" : "false"}"
                title="${this.captions ? this.t.captionsOn : this.t.captionsOff}"
                @click="${() => {
                  this.captions = !this.captions;
                  this._saveNarrationPrefs();
                }}"
              >
                <simple-icon-lite
                  icon="${this.captions ? "av:closed-caption" : "av:subtitles"}"
                  aria-hidden="true"
                ></simple-icon-lite>
                <span>${this.t.showCaptions}</span>
              </button>`
      }
    </div>`;
  }

  renderNarrationBar() {
    const narration = this.currentNarration;
    const total = this._duration || 0;
    const percent = total ? Math.min(100, (this._time / total) * 100) : 0;
    return html`<div class="narration">
      ${
        narration
          ? html`<div
              class="progress"
              role="group"
              aria-label="${this.t.narrationOf
                .replace("{time}", clock(this._time))
                .replace("{total}", clock(total))}"
            >
              <span aria-hidden="true">${clock(this._time)}</span>
              <span class="track" aria-hidden="true"
                ><span style="width:${percent}%"></span
              ></span>
              <span aria-hidden="true">${clock(total)}</span>
            </div>`
          : html`<p class="silent">
              ${
                this._hold
                  ? this.t.continuingIn.replace("{seconds}", this._hold)
                  : this.t.noNarration
              }
            </p>`
      }
      <div class="settings">
        <button
          type="button"
          class="ddd-block-action has-text speed"
          aria-label="${this.t.speed} ${this.speed}×"
          title="${this.t.speed}"
          @click="${this.nextSpeed}"
        >
          <simple-icon-lite
            icon="av:av-timer"
            aria-hidden="true"
          ></simple-icon-lite>
          <span aria-hidden="true">${this.speed}×</span>
        </button>
        <simple-fields-field
          type="checkbox"
          label="${this.t.autoContinue}"
          .value="${this.autoContinue}"
          @value-changed="${(e) => {
            const value = Boolean(e.detail.value);
            if (value !== this.autoContinue) {
              this.autoContinue = value;
              this._saveNarrationPrefs();
            }
          }}"
        ></simple-fields-field>
      </div>
    </div>`;
  }

  renderCaption() {
    if (!this.captions || !this.currentNarration) {
      return nothing;
    }
    const cues = this._cues[this.slide] || [];
    const at = this.playing || this._time > 0 ? this._activeCue(cues) : -1;
    // what is said, shown as it is said; the transcript below holds it all
    return html`<p class="caption" aria-hidden="true">
      ${at === -1 ? "" : cues[at].text}
    </p>`;
  }

  renderTranscript() {
    const cues = this._cues[this.slide] || [];
    if (!cues.length) {
      return nothing;
    }
    const at = this._activeCue(cues);
    return html`<a11y-collapse heading-button class="transcript">
      <span slot="heading">${this.t.transcript}</span>
      <ol>
        ${cues.map(
          (cue, i) =>
            html`<li>
              <button
                type="button"
                class="cue"
                aria-current="${i === at && this._time > 0 ? "true" : "false"}"
                @click="${() => this.seekTo(cue)}"
              >
                <time aria-hidden="true">${clock(cue.start)}</time>
                <span>${cue.text}</span>
              </button>
            </li>`,
        )}
      </ol>
    </a11y-collapse>`;
  }

  renderAuthoring() {
    const number = this.slide;
    const entry =
      (Array.isArray(this.narration) ? this.narration : []).find(
        (item) => item && Number(item.slide) === number,
      ) || {};
    const recorded = this.slides.filter((slide) => {
      const narration = this.narrationFor(slide);
      return narration && narration.audio;
    }).length;
    const uploadValue = (e) =>
      e.detail && typeof e.detail.value === "string"
        ? e.detail.value
        : e.target.value || "";
    return html`<div class="authoring">
      <div class="authoring-head">
        <h4 class="authoring-title">
          ${this.t.narrateSlide.replace("{number}", number)}
        </h4>
        <span class="hax-ui-note"
          >${this.t.recordedCount
            .replace("{count}", recorded)
            .replace("{total}", this.slides.length)}</span
        >
      </div>
      <div class="strip" role="group" aria-label="${this.t.narration}">
        ${this.slides.map((slide) => {
          const done = this.narrationFor(slide);
          const has = Boolean(done && done.audio);
          return html`<button
            type="button"
            class="hax-ui-chip strip-slide"
            aria-current="${slide.number === number ? "step" : "false"}"
            ?data-set="${has}"
            title="${this.t.goToSlide.replace("{number}", slide.number)}"
            aria-label="${this.t.goToSlide.replace("{number}", slide.number)}, ${
              has ? this.t.recorded : this.t.notRecorded
            }"
            @click="${() => this.goTo(slide.number)}"
          >
            <simple-icon-lite
              icon="${has ? "icons:check" : "av:mic-none"}"
              aria-hidden="true"
            ></simple-icon-lite>
            <span aria-hidden="true">${slide.number}</span>
          </button>`;
        })}
      </div>
      <div class="hax-ui-field-row">
        <div class="hax-ui-field-label">
          <span class="name">${this.t.audio}</span>
          <p>${this.t.audioHelp}</p>
        </div>
        <div class="hax-ui-field-control">
          <hax-upload-field
            compact
            label-hidden
            label="${this.t.audio}"
            no-camera
            no-screen-record
            .value="${entry.audio || ""}"
            @value-changed="${(e) => {
              const value = uploadValue(e);
              if (value !== (entry.audio || "")) {
                this._setNarration(number, "audio", value);
              }
            }}"
          ></hax-upload-field>
          ${
            this.currentNarration
              ? html`<button
                  type="button"
                  class="hax-ui-btn play-slide"
                  @click="${() =>
                    this.playing ? this._stopListening() : this.replay()}"
                >
                  <simple-icon-lite
                    icon="${this.playing ? "av:pause" : "av:play-arrow"}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span
                    >${this.playing ? this.t.pauseListening : this.t.playSlide}</span
                  >
                </button>`
              : nothing
          }
        </div>
      </div>
      <div class="hax-ui-field-row">
        <div class="hax-ui-field-label">
          <span class="name">${this.t.captionsFile}</span>
          <p>${this.t.captionsFileHelp}</p>
        </div>
        <div class="hax-ui-field-control">
          <hax-upload-field
            compact
            label-hidden
            label="${this.t.captionsFile}"
            no-camera
            no-voice-record
            no-screen-record
            .value="${entry.captions || ""}"
            @value-changed="${(e) => {
              const value = uploadValue(e);
              if (value !== (entry.captions || "")) {
                this._setNarration(number, "captions", value);
              }
            }}"
          ></hax-upload-field>
        </div>
      </div>
      <p class="hax-ui-note">
        ${this.t.silentNote.replace("{seconds}", this.silentHold)}
      </p>
    </div>`;
  }

  /**
   * Read: the lecture as text, a slide at a time. The slide's words, then
   * everything said over it; the arrows and the arrow keys page through.
   */
  renderRead(slide) {
    const cues = this._cues[slide.number] || [];
    // the slide's own text carries its title, as the import wrote it
    return html`<article class="read">
      ${unsafeHTML(sanitizeHTMLString(slide.html))}
      <div class="read-narration">
        <h4>${this.t.narration}</h4>
        ${
          cues.length
            ? html`<p>${cues.map((cue) => cue.text).join(" ")}</p>`
            : html`<p>${this.t.nothingSaid}</p>`
        }
      </div>
    </article>`;
  }

  renderGrid() {
    return html`<div class="grid">
      ${this.slides.map(
        (slide) =>
          html`<button
            class="card"
            @click="${() => this.showSlide(slide.number)}"
          >
            <div>
              <strong>${this.t.slide} ${slide.number}</strong>
              ${unsafeHTML(sanitizeHTMLString(slide.html))}
            </div>
            ${this.renderNotes(slide)}
          </button>`,
      )}
    </div>`;
  }

  /** Manifest notes are plain text; render them as text, never as HTML. */
  renderNotes(slide) {
    const cues = this._cues[slide.number];
    if (cues && cues.length && this.mode === "grid") {
      return html`<div>
        ${this._renderSpeakerNotes(slide)}
        <div class="grid-narration">
          <strong>${this.t.narration}</strong>
          <p>${cues.map((cue) => cue.text).join(" ")}</p>
        </div>
      </div>`;
    }
    return this._renderSpeakerNotes(slide);
  }

  _renderSpeakerNotes(slide) {
    return slide.notes
      ? html`<div class="notes">
          <strong>${this.t.speakerNotes}</strong>
          <p>${slide.notes}</p>
        </div>`
      : nothing;
  }

  render() {
    if (this.status === "loading") {
      return html`<p class="message">${this.t.loadingPresentation}</p>`;
    }
    if (this.status === "error" || !this.slides.length) {
      return html`<p class="message">${this.t.presentationUnavailable}</p>`;
    }
    const current = this.currentSlide;
    // the region is a tab stop in slide and read mode; in grid mode the
    // cards are the focus targets and a focusable region would double-stop Tab
    return html`<div
      class="ddd-block"
      role="region"
      aria-label="${this.deck.title || this.t.slide}"
      tabindex="${this.mode === "grid" ? nothing : "0"}"
      @keydown="${this._onKeyDown}"
    >
      ${this.renderToolbar()}
      ${
        this.mode === "grid"
          ? this.renderGrid()
          : this.mode === "read"
            ? this.renderRead(current)
            : html`<div id="stage" aria-hidden="true"></div>
                ${
                  this.editing
                    ? this.renderAuthoring()
                    : this.narrated
                      ? html`${this.renderCaption()}
                        ${this.renderNarrationBar()}`
                      : nothing
                }
                <div class="text">
                  <h3>${current.title}</h3>
                  ${unsafeHTML(sanitizeHTMLString(current.html))}
                  ${this.renderNotes(current)}
                </div>
                ${this.narrated && !this.editing ? this.renderTranscript() : nothing}`
      }
      <div aria-live="polite" class="message">
        ${this._message || `${this.t.slide} ${this.slide}: ${current.title}`}
      </div>
    </div>`;
  }

  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
      processFileUpload: "haxprocessFileUpload",
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
      preProcessNodeToContent: "haxpreProcessNodeToContent",
    };
  }
  /**
   * @see haxHooks: authors paging through a deck while editing are not
   * learners
   */
  haxactiveElementChanged(el, val) {
    if (val) {
      this._haxstate = val;
    }
  }
  haxeditModeChanged(val) {
    this._haxstate = val;
    // editing turns the learner's narration controls into recording; the
    // fields are the editor's own (hax-upload-field), defined while editing
    this.editing = Boolean(val);
    if (this.editing) {
      this._stopListening();
      this.mode = "slide";
      if (this.deck) {
        this._syncNarration();
      }
    }
  }

  /**
   * @see haxHooks: preProcessNodeToContent
   * Narration is saved as the light DOM audio elements (only slides with a
   * file); the list the edit form uses is not saved
   */
  async haxpreProcessNodeToContent(node) {
    this._writeNarrationToLightDom(node, true);
    node.removeAttribute("narration");
    return node;
  }

  /**
   * Learner data: forget which slides were shown (new deck)
   */
  _resetSeen() {
    this._seen = new Set();
    this._seenSent = {};
    // learner profile: whether it was asked yet for this deck, and whether
    // the deck was finished on an earlier visit (nothing is sent again)
    this._learnerChecked = false;
    this._alreadyDone = false;
  }

  /**
   * Learner data: the activity id statements about this deck use
   */
  _deckActivityId() {
    return activityId(
      this,
      `slide-deck\u0001${this.source || ""}\u0001${this.deckId || ""}`,
    );
  }

  /**
   * Learner data: what this learner did with this deck before, from the
   * learner profile (the HAXcms learner progress bridge answers
   * `learner-progress-request`; with nothing listening only this visit
   * counts). Puts back the slides shown and the milestones already sent,
   * and opens the slide they stopped on unless the address names a slide.
   */
  _readLearnerRecord() {
    if (this._learnerChecked || this._haxstate || !this.slides.length) {
      return;
    }
    this._learnerChecked = true;
    const detail = {
      activityId: this._deckActivityId(),
      tag: SlideDeck.tag,
      record: null,
    };
    globalThis.dispatchEvent(
      new CustomEvent("learner-progress-request", { detail }),
    );
    const record =
      detail.record && typeof detail.record === "object" ? detail.record : null;
    if (!record) {
      return;
    }
    if (record.done) {
      // finished before: paging through again sends and saves nothing
      this._alreadyDone = true;
      return;
    }
    const sent = this._seenSent;
    (Array.isArray(record.milestones) ? record.milestones : []).forEach(
      (key) => {
        sent[key] = true;
      },
    );
    if (record.verbs && record.verbs.attempted) {
      sent.attempted = true;
    }
    const total = this.slides.length;
    const state = record.state || {};
    (Array.isArray(state.covered) ? state.covered : []).forEach((r) => {
      const from = Math.max(1, Math.floor(Number(r[0])));
      const to = Math.min(total, Math.floor(Number(r[1])));
      for (let n = from; n <= to; n++) {
        this._seen.add(n);
      }
    });
    const resume = Math.floor(Number(state.resume));
    if (this.slide === 1 && isFinite(resume) && resume > 1) {
      this.goTo(resume);
    }
  }

  /**
   * Learner data: save the slides shown and the one on screen to the
   * learner profile, without a statement (`learner-progress-update`,
   * written by the HAXcms learner progress bridge). Nothing when finished
   * on an earlier visit or while editing.
   */
  _saveLearnerState() {
    const total = this.slides.length;
    if (this._alreadyDone || this._haxstate || !total || this._seen.size < 2) {
      return;
    }
    const covered = [];
    Array.from(this._seen)
      .sort((a, b) => a - b)
      .forEach((n) => {
        const prev = covered[covered.length - 1];
        if (prev && n === prev[1] + 1) {
          prev[1] = n;
        } else {
          covered.push([n, n]);
        }
      });
    globalThis.dispatchEvent(
      new CustomEvent("learner-progress-update", {
        detail: {
          activityId: this._deckActivityId(),
          tag: SlideDeck.tag,
          name: this._deckName(),
          state: {
            covered,
            resume: this.slide,
            progress: Math.round((this._seen.size / total) * 100) / 100,
          },
        },
      }),
    );
  }

  /**
   * Learner data: which quarters of the deck were gone through (every slide
   * in them shown); null for decks under four slides, which have no
   * quarters
   * @returns {boolean[]|null}
   */
  get seenQuarters() {
    const total = this.slides.length;
    if (total < 4) {
      return null;
    }
    return [0, 1, 2, 3].map((q) => {
      const from = Math.floor((q * total) / 4) + 1;
      const to = Math.floor(((q + 1) * total) / 4);
      for (let n = from; n <= to; n++) {
        if (!this._seen.has(n)) {
          return false;
        }
      }
      return true;
    });
  }

  /**
   * Learner data: the slide on screen in slide mode counts as shown (the
   * grid shows thumbnails, which is not going through the deck). Sends each
   * milestone once per learner however long the deck is: attempted once a
   * learner moves on to a second slide, progressed as each quarter of the
   * slides is gone through in order, completed once every slide was shown.
   * Decks of one slide have nothing to go through and send nothing. Saves
   * where the learner is each time a new slide is shown.
   */
  _trackSeen() {
    const total = this.slides.length;
    if (this._haxstate || this._alreadyDone || total < 2 || !this.slide) {
      return;
    }
    const isNew = !this._seen.has(this.slide);
    this._seen.add(this.slide);
    const seen = this._seen.size;
    const sent = this._seenSent;
    if (seen < 2) {
      return;
    }
    if (!sent.attempted) {
      sent.attempted = true;
      this._announceSlides("attempted", seen, total);
    }
    const quarters = this.seenQuarters;
    if (quarters) {
      let inOrder = 0;
      while (inOrder < SLIDE_DECK_MILESTONES.length && quarters[inOrder]) {
        inOrder++;
      }
      for (let i = 0; i < inOrder; i++) {
        const share = SLIDE_DECK_MILESTONES[i];
        const key = `progressed@${share}`;
        if (!sent[key]) {
          sent[key] = true;
          this._announceSlides("progressed", seen, total, share);
        }
      }
    }
    if (!sent.completed && seen >= total) {
      sent.completed = true;
      this._announceSlides("completed", seen, total, 1);
    }
    if (isNew) {
      this._saveLearnerState();
    }
  }

  _deckName() {
    return (
      String(
        (this.deck && this.deck.title) || this.getAttribute("title") || "",
      ).trim() || "Slide deck"
    ).slice(0, 120);
  }

  /**
   * Learner data: one user-engagement event with an xAPI statement about
   * this deck
   * @param {string} verb attempted, progressed or completed
   * @param {number} seen slides shown
   * @param {number} total slides in the deck
   * @param {number} [share] progress milestone, 0 to 1
   */
  _announceSlides(verb, seen, total, share) {
    const name = this._deckName();
    let result;
    if (verb !== "attempted") {
      result = {
        completion: verb === "completed",
        score: { raw: seen, min: 0, max: total },
      };
      if (typeof share === "number") {
        result.extensions = { [XAPI_EXTENSIONS.progress]: share };
      }
    }
    const detail = {
      activityDisplay: verb,
      objectName: name,
      statement: buildStatement({
        verb,
        object: {
          id: this._deckActivityId(),
          name,
          type: XAPI_ACTIVITY_TYPES.interactionGeneric,
        },
        result,
        context: {
          extensions: { [XAPI_EXTENSIONS.element]: SlideDeck.tag },
        },
      }),
    };
    if (result) {
      detail.resultCompletion = result.completion;
      detail.resultScore = seen / total;
    }
    this.dispatchEvent(
      new CustomEvent("user-engagement", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail,
      }),
    );
  }

  /**
   * @see haxHooks: gizmoRegistration
   * Register haxProperties locales so the HAX editor UI can be translated
   */
  haxgizmoRegistration(_store) {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `slide-deck.haxProperties`,
          localesPath:
            new URL("./locales/slide-deck.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
  }
  /**
   * @see haxHook: processFileUpload — invoked by HAXStore.applyFileUploadTransform
   * from the generic tray upload / drag-drop path (Merlin "Embed slide deck" or
   * dragging a .pptx onto the page). slide-deck declares the convert-pptx-deck
   * transform here so the platform never hard-codes pptx support. Returns false
   * for non-.pptx sources (the platform inserts them normally). Mirrors the
   * per-field uploadTransform in slide-deck.haxProperties.json so a deck
   * behaves identically whether created via slide-deck's own source field or
   * via Merlin / drag-drop. On transform failure the store falls back to
   * fallbackType "link" so the user gets a working file link instead of a
   * broken deck pointing at the raw .pptx.
   * @param {object} values {source, title} (source is the raw uploaded path)
   * @param {object} response parsed upload response (response.data.file.uuid)
   * @returns {object|false} { fileUuid, operation, valueMapping, fallbackType }
   */
  haxprocessFileUpload(values, response) {
    if (!values || typeof values.source !== "string") return false;
    if (!/\.pptx$/i.test(values.source)) return false;
    const fileUuid =
      response && response.data && response.data.file && response.data.file.uuid
        ? response.data.file.uuid
        : "";
    if (!fileUuid) return false;
    return {
      fileUuid: fileUuid,
      operation: "convert-pptx-deck",
      valueMapping: "data.deckPath",
      fallbackType: "link",
    };
  }
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}

globalThis.customElements.define(SlideDeck.tag, SlideDeck);
