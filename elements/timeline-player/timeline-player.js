/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDBlockColorStyles } from "@haxtheweb/d-d-d/lib/DDDFrame.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
  prefersDDDReducedMotion,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { readEvents, formatYear } from "./lib/timeline-player-data.js";

const VIEWS = ["bands", "slides", "list"];
const ZOOMS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512];
// labels stack in at most this many rows; past it an event shows as a dot
const MAX_LANES = 6;
// the opening zoom spaces neighbouring events at least this far apart
const READABLE_GAP_PX = 96;
const NICE_STEPS = [
  1 / 365,
  7 / 365,
  1 / 12,
  1 / 4,
  1 / 2,
  1,
  2,
  5,
  10,
  20,
  25,
  50,
  100,
  200,
  250,
  500,
  1000,
  2000,
  5000,
  10000,
  20000,
  50000,
  100000,
];
// room an event's label takes on the detail band, for stacking lanes
const LABEL_PX = 176;
const TICK_PX = 110;

/**
 * `timeline-player`
 * Events in time, three ways. The events are an ordinary list in the light
 * DOM (each <li> with a <time> and a heading), so they read with no
 * JavaScript, in the static build and in a screen reader. The element adds
 * two views on top of that list, nodding to the two timeline libraries HAX
 * content came from:
 * - bands: a detail band you drag or scroll above an overview band of the
 *   whole span, like MIT's SIMILE Timeline
 * - slides: one event at a time with a strip of every event underneath, like
 *   TimelineJS
 * - list: the list itself
 *
 * @demo demo/index.html
 * @element timeline-player
 * @fires timeline-player-change - the active event changed; detail.index
 */
export class TimelinePlayer extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "timeline-player";
  }

  constructor() {
    super();
    this.title = "";
    this.view = "bands";
    this.activeIndex = 0;
    this.zoom = 0;
    this.hideBlockHeader = false;
    this._events = [];
    this._drag = null;
    this._scroll = 0;
    // the tallest card shown so far: the player keeps that height as the
    // reader steps, so the page under it doesn't jump (haxtheweb/issues#3529)
    this._cardHeight = 0;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      timeline: "Timeline",
      events: "events",
      bands: "Bands",
      slides: "Slides",
      list: "List",
      views: "Timeline view",
      previous: "Previous",
      next: "Next",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      overview: "Whole timeline",
      detail: "Timeline detail",
      eventOf: "Event {n} of {total}",
      enlargeImage: "Enlarge image",
      close: "Close",
      noEvents:
        "Add a list of events, each with a date in a time element and a heading.",
      bce: "BCE",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/timeline-player.en.json", import.meta.url).href +
        "/../",
    });
  }

  static get properties() {
    return {
      ...super.properties,
      /** title shown in the block header */
      title: { type: String },
      /** bands, slides or list */
      view: { type: String, reflect: true },
      /** index of the event that is open */
      activeIndex: { type: Number, reflect: true, attribute: "active-index" },
      /** detail band zoom: 1 fits the whole span, each step doubles it;
       * 0 (the default) picks one that spaces neighbouring events apart */
      zoom: { type: Number },
      /** no DDD block frame and header, when embedded in another block */
      hideBlockHeader: {
        type: Boolean,
        reflect: true,
        attribute: "hide-block-header",
      },
      _events: { state: true },
      _scroll: { state: true },
    };
  }

  static get styles() {
    return [
      super.styles,
      DDDBlockStyles,
      css`
        :host {
          display: block;
          container-type: inline-size;
          font-family: var(--ddd-font-navigation);
          --timeline-player-accent: var(
            --ddd-palette-accent,
            light-dark(
              var(--ddd-theme-default-beaverBlue),
              var(--ddd-theme-default-skyBlue)
            )
          );
        }
        :host([hidden]) {
          display: none;
        }
        /* the light DOM list shows only in the List view */
        :host(:not([view="list"])) .list-slot {
          display: none;
        }
        .views {
          display: inline-flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-1);
          max-width: 100%;
        }
        button.view,
        button.step {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1);
          min-height: var(--ddd-control-height-sm, 32px);
          padding: 0 var(--ddd-spacing-3);
          border: var(--ddd-border-size-xs) solid currentColor;
          border-radius: var(--ddd-radius-rounded);
          background-color: transparent;
          color: inherit;
          font: inherit;
          font-size: var(--ddd-font-size-4xs);
          cursor: pointer;
        }
        /* the pressed view keeps its contrast whatever accent the page sets */
        button.view[aria-pressed="true"] {
          background-color: light-dark(
            var(--ddd-theme-default-beaverBlue),
            var(--ddd-theme-default-skyBlue)
          );
          border-color: transparent;
          color: light-dark(white, black);
        }
        button:focus-visible {
          outline: var(--ddd-border-size-md, 3px) solid
            var(--timeline-player-accent);
          outline-offset: 2px;
        }
        button[disabled] {
          opacity: 0.5;
          cursor: default;
        }
        simple-icon-lite {
          --simple-icon-width: 18px;
          --simple-icon-height: 18px;
        }
        .empty {
          margin: var(--ddd-spacing-0);
          font-style: italic;
        }

        /* previous / next live in the header, for bands and slides; the
           header's buttons wrap, so longer translations stay inside */
        .ddd-block-header {
          flex-wrap: wrap;
        }
        .ddd-block-actions {
          flex-wrap: wrap;
          max-width: 100%;
          min-width: 0;
        }
        .steps {
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-1);
          max-width: 100%;
        }
        button.view,
        button.step {
          max-width: 100%;
          white-space: normal;
          overflow-wrap: anywhere;
          text-align: start;
        }
        .steps .count {
          padding: 0 var(--ddd-spacing-1);
          font-size: var(--ddd-font-size-4xs);
          white-space: nowrap;
        }

        /* bands */
        .toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-end;
          gap: var(--ddd-spacing-1);
          margin-bottom: var(--ddd-spacing-2);
        }
        /* time runs left to right in every language: the axis, the
           overview and the strip place events by left %, and drag and
           scroll math use scrollLeft. Text inside keeps its own direction. */
        .detail,
        .overview,
        .strip {
          direction: ltr;
        }
        .tick,
        .event .label,
        .overview .end,
        .strip .end {
          unicode-bidi: plaintext;
        }
        .detail {
          position: relative;
          overflow-x: auto;
          overflow-y: hidden;
          border: var(--ddd-border-size-xs) solid
            light-dark(var(--ddd-theme-default-limestoneGray), #555);
          border-radius: var(--ddd-radius-sm);
          cursor: grab;
          touch-action: pan-x pan-y;
          scrollbar-width: thin;
        }
        .detail.dragging {
          cursor: grabbing;
          user-select: none;
        }
        .track {
          position: relative;
          min-width: 100%;
        }
        .tick {
          position: absolute;
          top: var(--ddd-spacing-0);
          bottom: var(--ddd-spacing-0);
          border-inline-start: 1px solid
            light-dark(var(--ddd-theme-default-limestoneLight), #444);
          padding-inline-start: var(--ddd-spacing-1);
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(var(--ddd-theme-default-coalyGray), #ccc);
          white-space: nowrap;
          pointer-events: none;
        }
        .event {
          position: absolute;
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-1);
          max-width: ${LABEL_PX - 8}px;
          min-width: 24px;
          min-height: 24px;
          padding: 2px var(--ddd-spacing-1);
          border: none;
          border-radius: var(--ddd-radius-xs);
          background-color: transparent;
          color: inherit;
          font: inherit;
          font-size: var(--ddd-font-size-4xs);
          text-align: start;
          cursor: pointer;
        }
        .event.crowded .label {
          display: none;
        }
        .event .label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .event .dot {
          flex: none;
          width: 10px;
          height: 10px;
          border-radius: var(--ddd-radius-circle);
          background-color: var(--event-color, var(--timeline-player-accent));
        }
        .event[aria-current="true"] {
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            #333
          );
          font-weight: var(--ddd-font-weight-bold);
        }
        .tape {
          position: absolute;
          height: 6px;
          border-radius: var(--ddd-radius-xs);
          background-color: var(--event-color, var(--timeline-player-accent));
          opacity: 0.6;
          pointer-events: none;
        }
        .overview {
          position: relative;
          height: 40px;
          margin-top: var(--ddd-spacing-1);
          border-radius: var(--ddd-radius-sm);
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            #222
          );
          cursor: pointer;
        }
        .overview .mark {
          position: absolute;
          top: var(--ddd-spacing-1);
          width: 2px;
          height: 14px;
          background-color: var(--event-color, var(--timeline-player-accent));
        }
        .overview .window {
          position: absolute;
          top: var(--ddd-spacing-0);
          bottom: var(--ddd-spacing-0);
          border: var(--ddd-border-size-sm) solid var(--timeline-player-accent);
          border-radius: var(--ddd-radius-sm);
          box-sizing: border-box;
          min-width: 6px;
          pointer-events: none;
        }
        .overview .end {
          position: absolute;
          bottom: 2px;
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(var(--ddd-theme-default-coalyGray), #ccc);
          pointer-events: none;
        }
        .card {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: var(--ddd-spacing-2);
          margin-top: var(--ddd-spacing-3);
        }
        .card .when {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          color: light-dark(var(--ddd-theme-default-coalyGray), #ccc);
        }
        .card h3 {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-s);
        }
        .card {
          min-height: var(--timeline-player-card-height, auto);
          align-content: start;
        }
        /* a fixed box for the picture, so a tall or wide image doesn't
           change the player's height */
        .card .media {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 260px;
        }
        .card .media button.enlarge {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          padding: var(--ddd-spacing-0);
          border: none;
          border-radius: var(--ddd-radius-sm);
          background-color: transparent;
          cursor: zoom-in;
        }
        .card .media img {
          display: block;
          max-width: 100%;
          max-height: 100%;
          width: auto;
          height: auto;
          object-fit: contain;
          border-radius: var(--ddd-radius-sm);
        }
        dialog.zoom {
          max-width: min(96vw, 1200px);
          max-height: 92vh;
          padding: var(--ddd-spacing-3);
          border: none;
          border-radius: var(--ddd-radius-md);
          background-color: light-dark(
            white,
            var(--ddd-theme-default-coalyGray)
          );
          color: light-dark(black, white);
          box-shadow: var(--ddd-boxShadow-lg);
        }
        dialog.zoom::backdrop {
          background-color: rgba(0, 0, 0, 0.75);
        }
        dialog.zoom .zoom-bar {
          display: flex;
          justify-content: flex-end;
          margin-bottom: var(--ddd-spacing-2);
        }
        dialog.zoom img {
          display: block;
          max-width: 100%;
          max-height: calc(92vh - 96px);
          margin: 0 auto;
          object-fit: contain;
        }
        dialog.zoom .zoom-caption {
          margin: var(--ddd-spacing-2) 0 0;
          font-size: var(--ddd-font-size-4xs);
          text-align: center;
        }
        .card .body {
          font-family: var(--ddd-font-primary);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
        }
        .card .body a {
          color: var(--timeline-player-accent);
        }
        .card .body > :first-child {
          margin-top: var(--ddd-spacing-0);
        }
        @media (min-width: 640px) {
          .card.has-media {
            grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
          }
        }

        /* slides */
        .strip {
          position: relative;
          height: 48px;
          margin-top: var(--ddd-spacing-4);
          border-top: var(--ddd-border-size-sm) solid
            light-dark(var(--ddd-theme-default-limestoneGray), #555);
        }
        /* 24px: the smallest target WCAG 2.2 allows */
        .strip button {
          position: absolute;
          top: -12px;
          width: 24px;
          height: 24px;
          margin-inline-start: -12px;
          padding: var(--ddd-spacing-0);
          border: var(--ddd-border-size-sm) solid
            var(--event-color, var(--timeline-player-accent));
          border-radius: var(--ddd-radius-circle);
          background-color: Canvas;
          cursor: pointer;
        }
        .strip button[aria-current="true"] {
          background-color: var(--event-color, var(--timeline-player-accent));
        }
        .strip .end {
          position: absolute;
          top: var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(var(--ddd-theme-default-coalyGray), #ccc);
        }
        /* narrow: the view buttons wrap under the title */
        @container (max-width: 560px) {
          .ddd-block-header {
            flex-wrap: wrap;
          }
          .ddd-block-actions {
            flex: 1 1 100%;
            justify-content: flex-start;
          }
          .toolbar {
            justify-content: flex-start;
          }
        }
      `,
      DDDBlockColorStyles,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    this._read();
    // authors (and HAX) change the list in place: follow it
    this._observer = new MutationObserver(() => this._read());
    // the bands are laid out in pixels: redraw when the element's width changes
    this._resize = new ResizeObserver(() => {
      // a new width wraps the text differently: measure the cards again
      const w = this.clientWidth;
      if (w !== this._lastWidth) {
        this._lastWidth = w;
        this._resetCardHeight();
      }
      if (this.view === "bands") {
        this.requestUpdate();
      }
    });
    this._resize.observe(this);
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["datetime", "data-start", "data-end", "data-color"],
    });
  }

  disconnectedCallback() {
    if (this._scrollFrame) {
      globalThis.cancelAnimationFrame(this._scrollFrame);
      this._scrollFrame = 0;
    }
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    if (this._resize) {
      this._resize.disconnect();
      this._resize = null;
    }
    super.disconnectedCallback();
  }

  _read() {
    this._events = readEvents(this);
    this._autoZoomValue = 0;
    this._resetCardHeight();
  }

  _resetCardHeight() {
    this._cardHeight = 0;
    this.style.removeProperty("--timeline-player-card-height");
  }

  // the card only ever grows to the tallest one seen, so stepping between
  // events never makes the player shorter then taller again
  _holdCardHeight() {
    const card = this.shadowRoot && this.shadowRoot.querySelector(".card");
    if (!card) {
      return;
    }
    const h = Math.ceil(card.getBoundingClientRect().height);
    if (h > this._cardHeight) {
      this._cardHeight = h;
      this.style.setProperty("--timeline-player-card-height", `${h}px`);
    }
  }

  willUpdate(changed) {
    if (super.willUpdate) {
      super.willUpdate(changed);
    }
    if (changed.has("view") && !VIEWS.includes(this.view)) {
      this.view = "bands";
    }
    if (changed.has("_events") || changed.has("activeIndex")) {
      const max = Math.max(0, this._events.length - 1);
      this.activeIndex = Math.min(Math.max(0, this.activeIndex || 0), max);
    }
  }

  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    if (changed.has("view")) {
      this._resetCardHeight();
    }
    this._holdCardHeight();
    // images arrive after the first measure: measure again once they load
    const img =
      this.shadowRoot && this.shadowRoot.querySelector(".card .media img");
    if (img && !img.complete) {
      img.addEventListener("load", () => this._holdCardHeight(), {
        once: true,
      });
    }
    if (
      this.view === "bands" &&
      (changed.has("activeIndex") ||
        changed.has("zoom") ||
        changed.has("view") ||
        (changed.has("_events") && changed.get("_events") === undefined) ||
        this._trackPx !== this._scrolledTrackPx)
    ) {
      // a new width or zoom moves every event, so follow the open one
      this._scrolledTrackPx = this._trackPx;
      this._scrollToActive(!this._hasScrolled);
    }
  }

  // the span the views cover, padded a little so ends are not on the edge
  get _range() {
    const ev = this._events;
    if (!ev.length) {
      return { min: 0, max: 1, span: 1 };
    }
    let min = Infinity;
    let max = -Infinity;
    ev.forEach((e) => {
      min = Math.min(min, e.start.value);
      max = Math.max(max, (e.end || e.start).value);
    });
    let span = max - min;
    if (span <= 0) {
      span = 1;
    }
    const pad = span * 0.04;
    return {
      min: min - pad,
      max: max + pad,
      span: span + pad * 2,
      first: min,
      last: max,
    };
  }

  _pct(value) {
    const r = this._range;
    return ((value - r.min) / r.span) * 100;
  }

  _select(index, focus = false) {
    if (index < 0 || index >= this._events.length) {
      return;
    }
    this.activeIndex = index;
    this.dispatchEvent(
      new CustomEvent("timeline-player-change", {
        bubbles: true,
        composed: true,
        detail: { index },
      }),
    );
    if (focus) {
      this.updateComplete.then(() => {
        const el = this.shadowRoot.querySelector(
          `[data-index="${index}"][data-focus]`,
        );
        if (el) {
          el.focus({ preventScroll: this.view === "bands" });
        }
      });
    }
  }

  _onEventKey(e) {
    const keys = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    let next = null;
    if (keys[e.key]) {
      next = this.activeIndex + keys[e.key];
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = this._events.length - 1;
    }
    if (next !== null) {
      e.preventDefault();
      this._select(Math.min(Math.max(0, next), this._events.length - 1), true);
    }
  }

  _setView(view) {
    if (VIEWS.includes(view)) {
      this.view = view;
    }
  }

  // a zoom where the typical gap between neighbouring events is readable
  _autoZoom(viewPx) {
    const starts = this._events.map((e) => e.start.value);
    const gaps = starts
      .slice(1)
      .map((v, i) => v - starts[i])
      .filter((g) => g > 0)
      .sort((a, b) => a - b);
    if (!gaps.length) {
      return 1;
    }
    const median = gaps[Math.floor(gaps.length / 2)];
    const want = (READABLE_GAP_PX * this._range.span) / (median * viewPx);
    return ZOOMS.find((z) => z >= want) || ZOOMS[ZOOMS.length - 1];
  }

  get _effectiveZoom() {
    return this.zoom > 0 ? this.zoom : this._autoZoomValue || 1;
  }

  _zoomBy(dir) {
    const current = this._effectiveZoom;
    const i = ZOOMS.indexOf(current);
    const next =
      ZOOMS[Math.min(Math.max(0, (i === -1 ? 0 : i) + dir), ZOOMS.length - 1)];
    this.zoom = next;
  }

  // jump straight there the first time (and when motion is reduced); glide
  // after that, when a reader picks another event
  _scrollToActive(jump = false) {
    this.updateComplete.then(() => {
      const detail = this.shadowRoot.querySelector(".detail");
      const ev = this._events[this.activeIndex];
      if (!detail || !ev) {
        return;
      }
      const track = detail.querySelector(".track");
      const x = (this._pct(ev.start.value) / 100) * track.offsetWidth;
      const left = Math.max(0, x - detail.clientWidth / 2);
      this._hasScrolled = true;
      if (
        jump ||
        prefersDDDReducedMotion() ||
        typeof detail.scrollTo !== "function"
      ) {
        detail.scrollLeft = left;
      } else {
        detail.scrollTo({ left, behavior: "smooth" });
      }
      this._syncWindow();
    });
  }

  // the overview's window follows what the detail band shows, and the
  // ticks are redrawn for the part of the band in view
  _syncWindow() {
    const detail = this.shadowRoot && this.shadowRoot.querySelector(".detail");
    const win = this.shadowRoot && this.shadowRoot.querySelector(".window");
    if (!detail || !win) {
      return;
    }
    if (!this._scrollFrame) {
      this._scrollFrame = globalThis.requestAnimationFrame(() => {
        this._scrollFrame = 0;
        this._scroll = detail.scrollLeft;
      });
    }
    const total = detail.scrollWidth || 1;
    win.style.left = `${(detail.scrollLeft / total) * 100}%`;
    win.style.width = `${Math.min(100, (detail.clientWidth / total) * 100)}%`;
  }

  _onOverviewClick(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - box.left) / (box.width || 1);
    const detail = this.shadowRoot.querySelector(".detail");
    if (detail) {
      detail.scrollLeft = frac * detail.scrollWidth - detail.clientWidth / 2;
      this._syncWindow();
    }
  }

  // mouse drag pans the detail band; touch and wheel scroll natively
  _onPointerDown(e) {
    if (
      e.pointerType !== "mouse" ||
      e.button !== 0 ||
      e.target.closest("button")
    ) {
      return;
    }
    const detail = e.currentTarget;
    this._drag = { x: e.clientX, left: detail.scrollLeft, moved: false };
    detail.setPointerCapture(e.pointerId);
    detail.classList.add("dragging");
  }

  _onPointerMove(e) {
    if (!this._drag) {
      return;
    }
    const dx = e.clientX - this._drag.x;
    if (Math.abs(dx) > 3) {
      this._drag.moved = true;
    }
    e.currentTarget.scrollLeft = this._drag.left - dx;
  }

  _onPointerUp(e) {
    if (!this._drag) {
      return;
    }
    this._drag = null;
    e.currentTarget.classList.remove("dragging");
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  // ticks at a round step for the scale, placed so labels are round in the
  // reader's numbering (1 BCE is year 0, so BCE ticks sit at 1 - n)
  _ticks(trackPx, viewPx) {
    const r = this._range;
    const perPx = r.span / Math.max(trackPx, 1);
    const step =
      NICE_STEPS.find((st) => st / perPx >= TICK_PX) ||
      NICE_STEPS[NICE_STEPS.length - 1];
    // only the ticks near what is in view: a zoomed band can be very wide
    const lo = Math.max(r.min, r.min + (this._scroll - viewPx) * perPx);
    const hi = Math.min(r.max, r.min + (this._scroll + 2 * viewPx) * perPx);
    const ticks = [];
    if (step >= 1) {
      // before the common era, counting back from 1 BCE (year 0)
      for (
        let k = Math.max(1, Math.ceil((1 - hi) / step));
        1 - k * step >= lo;
        k++
      ) {
        ticks.unshift(1 - k * step);
      }
      for (let k = Math.max(1, Math.ceil(lo / step)); k * step <= hi; k++) {
        ticks.push(k * step);
      }
    } else {
      for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
        ticks.push(v);
      }
    }
    const lang =
      this.getAttribute("lang") ||
      globalThis.document.documentElement.lang ||
      undefined;
    return ticks.map((v) => ({
      v,
      label:
        step < 1
          ? this._subYearLabel(v, step, lang)
          : formatYear(v, this.t.bce),
    }));
  }

  // a tick under a year: month and year, or day and month for short spans
  _subYearLabel(v, step, lang) {
    const year = Math.floor(v);
    if (year < 1) {
      return formatYear(year, this.t.bce);
    }
    const yearMs = Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1);
    const at = new Date(Date.UTC(year, 0, 1) + Math.round((v - year) * yearMs));
    const opts =
      step < 1 / 12
        ? { month: "short", day: "numeric", timeZone: "UTC" }
        : { month: "short", year: "numeric", timeZone: "UTC" };
    try {
      return new Intl.DateTimeFormat(lang, opts).format(at);
    } catch {
      return at.toISOString().slice(0, step < 1 / 12 ? 10 : 7);
    }
  }

  // lanes so labels on the detail band don't sit on top of each other
  _lanes(trackPx) {
    const ends = [];
    return this._events.map((e) => {
      const x = (this._pct(e.start.value) / 100) * trackPx;
      const tail = e.end
        ? Math.max(x + LABEL_PX, (this._pct(e.end.value) / 100) * trackPx)
        : x + LABEL_PX;
      let lane = ends.findIndex((end) => end <= x);
      if (lane === -1 && ends.length < MAX_LANES) {
        lane = ends.length;
        ends.push(tail);
      } else if (lane === -1) {
        // no room: the last row, as a dot without its label
        return -1;
      } else {
        ends[lane] = tail;
      }
      return lane;
    });
  }

  _cloneBody(ev) {
    return ev.body.map((n) => n.cloneNode(true));
  }

  _renderCard(ev) {
    if (!ev) {
      return nothing;
    }
    const media = ev.media ? ev.media.cloneNode(true) : null;
    // when some events have a picture, every card keeps the picture's
    // column, so the layout doesn't switch as the reader steps
    const anyMedia = this._events.some((e) => e.media);
    return html`<div
      class="card ${anyMedia ? "has-media" : ""}"
      role="region"
      aria-live="polite"
      aria-label="${ev.title}"
    >
      ${
        media
          ? html`<div class="media">
              <button
                type="button"
                class="enlarge"
                data-testid="timeline-player-enlarge"
                aria-label="${this.t.enlargeImage}${
                  media.alt ? `: ${media.alt}` : ""
                }"
                title="${this.t.enlargeImage}"
                aria-haspopup="dialog"
                @click="${() => this._openImage(ev)}"
              >
                ${media}
              </button>
            </div>`
          : anyMedia
            ? html`<div class="media" aria-hidden="true"></div>`
            : nothing
      }
      <div>
        <p class="when">${ev.dateText}</p>
        <h3>${ev.title}</h3>
        <div class="body">${this._cloneBody(ev)}</div>
      </div>
    </div>`;
  }

  // a closer look at an event's picture, in a modal dialog
  _openImage(ev) {
    const dialog = this.shadowRoot.querySelector("dialog.zoom");
    if (!dialog || !ev.media) {
      return;
    }
    this._zoomed = ev;
    this.requestUpdate();
    this.updateComplete.then(() => {
      if (typeof dialog.showModal === "function" && !dialog.open) {
        this._zoomReturn = this.shadowRoot.activeElement;
        dialog.showModal();
      }
    });
  }

  _closeImage() {
    const dialog = this.shadowRoot.querySelector("dialog.zoom");
    if (dialog && dialog.open) {
      dialog.close();
    }
  }

  _onZoomClosed() {
    this._zoomed = null;
    this.requestUpdate();
    if (this._zoomReturn && this._zoomReturn.isConnected) {
      this._zoomReturn.focus();
    }
    this._zoomReturn = null;
  }

  // a click on the backdrop (outside the dialog's box) closes it
  _onZoomClick(e) {
    if (e.target !== e.currentTarget) {
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX >= r.left &&
      e.clientX <= r.right &&
      e.clientY >= r.top &&
      e.clientY <= r.bottom;
    if (!inside) {
      this._closeImage();
    }
  }

  _renderZoom() {
    const ev = this._zoomed;
    const media = ev && ev.media ? ev.media.cloneNode(true) : null;
    return html`<dialog
      class="zoom"
      aria-label="${ev ? ev.title : this.t.enlargeImage}"
      @close="${this._onZoomClosed}"
      @click="${this._onZoomClick}"
    >
      <div class="zoom-bar">
        <button
          type="button"
          class="step"
          data-testid="timeline-player-zoom-close"
          @click="${this._closeImage}"
        >
          <simple-icon-lite
            icon="icons:close"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.close}
        </button>
      </div>
      ${media || nothing}
      ${
        ev
          ? html`<p class="zoom-caption">${ev.dateText} · ${ev.title}</p>`
          : nothing
      }
    </dialog>`;
  }

  // previous / next and where the reader is, for the header
  _renderSteps() {
    const n = this._events.length;
    if (!n || this.view === "list") {
      return nothing;
    }
    const i = this.activeIndex;
    const count = this.t.eventOf
      .replace("{n}", String(i + 1))
      .replace("{total}", String(n));
    return html`<span class="steps">
      <button
        class="step"
        type="button"
        data-testid="timeline-player-previous"
        ?disabled="${i <= 0}"
        @click="${() => this._select(i - 1)}"
      >
        <simple-icon-lite
          icon="icons:chevron-left"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.previous}
      </button>
      <span class="count">${count}</span>
      <button
        class="step"
        type="button"
        data-testid="timeline-player-next"
        ?disabled="${i >= n - 1}"
        @click="${() => this._select(i + 1)}"
      >
        ${this.t.next}
        <simple-icon-lite
          icon="icons:chevron-right"
          aria-hidden="true"
        ></simple-icon-lite>
      </button>
    </span>`;
  }

  _colorStyle(ev) {
    return ev.color && /^[#a-z0-9(),.%\s-]+$/i.test(ev.color)
      ? `--event-color: ${ev.color}`
      : "";
  }

  _renderBands() {
    const host = this.shadowRoot && this.shadowRoot.querySelector(".detail");
    const viewPx = (host && host.clientWidth) || this.clientWidth || 720;
    if (!(this.zoom > 0) && !this._autoZoomValue) {
      this._autoZoomValue = this._autoZoom(viewPx);
    }
    const trackPx = Math.max(viewPx, viewPx * this._effectiveZoom);
    this._trackPx = trackPx;
    const lanes = this._lanes(trackPx);
    const laneCount = Math.max(1, ...lanes.map((l) => l + 1));
    const height = 40 + laneCount * 32;
    const r = this._range;
    return html`
      <div class="toolbar">
        <button
          class="step"
          type="button"
          @click="${() => this._zoomBy(-1)}"
          ?disabled="${this._effectiveZoom <= ZOOMS[0]}"
        >
          <simple-icon-lite
            icon="icons:zoom-out"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.zoomOut}
        </button>
        <button
          class="step"
          type="button"
          @click="${() => this._zoomBy(1)}"
          ?disabled="${this._effectiveZoom >= ZOOMS[ZOOMS.length - 1]}"
        >
          <simple-icon-lite
            icon="icons:zoom-in"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.zoomIn}
        </button>
      </div>
      <div
        class="detail"
        role="group"
        aria-label="${this.t.detail}"
        @scroll="${this._syncWindow}"
        @pointerdown="${this._onPointerDown}"
        @pointermove="${this._onPointerMove}"
        @pointerup="${this._onPointerUp}"
        @pointercancel="${this._onPointerUp}"
      >
        <div class="track" style="width: ${trackPx}px; height: ${height}px">
          ${this._ticks(trackPx, viewPx).map(
            (t) =>
              html`<span class="tick" style="left: ${this._pct(t.v)}%"
                >${t.label}</span
              >`,
          )}
          ${this._events.map((ev, i) => {
            const crowded = lanes[i] === -1;
            const top = 28 + (crowded ? laneCount - 1 : lanes[i]) * 32;
            return html`
              ${
                ev.end
                  ? html`<span
                      class="tape"
                      style="${this._colorStyle(ev)}; left: ${this._pct(
                        ev.start.value,
                      )}%; width: ${
                        this._pct(ev.end.value) - this._pct(ev.start.value)
                      }%; top: ${top + 22}px"
                    ></span>`
                  : nothing
              }
              <button
                type="button"
                class="event ${crowded ? "crowded" : ""}"
                data-index="${i}"
                data-focus
                style="${this._colorStyle(ev)}; left: ${this._pct(
                  ev.start.value,
                )}%; top: ${top}px"
                aria-current="${i === this.activeIndex ? "true" : "false"}"
                tabindex="${i === this.activeIndex ? "0" : "-1"}"
                aria-label="${ev.dateText}: ${ev.title}"
                title="${crowded ? `${ev.dateText}: ${ev.title}` : nothing}"
                @click="${() => this._select(i)}"
                @keydown="${this._onEventKey}"
              >
                <span class="dot" aria-hidden="true"></span>
                <span class="label" aria-hidden="true">${ev.title}</span>
              </button>
            `;
          })}
        </div>
      </div>
      <div
        class="overview"
        aria-hidden="true"
        title="${this.t.overview}"
        @click="${this._onOverviewClick}"
      >
        ${this._events.map(
          (ev) =>
            html`<span
              class="mark"
              style="${this._colorStyle(ev)}; left: ${this._pct(ev.start.value)}%"
            ></span>`,
        )}
        <span class="end" style="left: var(--ddd-spacing-1)"
          >${formatYear(r.first, this.t.bce)}</span
        >
        <span class="end" style="right: var(--ddd-spacing-1)"
          >${formatYear(r.last, this.t.bce)}</span
        >
        <span class="window"></span>
      </div>
      ${this._renderCard(this._events[this.activeIndex])}
    `;
  }

  _renderSlides() {
    const n = this._events.length;
    const i = this.activeIndex;
    return html`
      ${this._renderCard(this._events[i])}
      <div class="strip" role="group" aria-label="${this.t.overview}">
        ${this._events.map(
          (ev, j) =>
            html`<button
              type="button"
              data-index="${j}"
              data-focus
              style="${this._colorStyle(ev)}; left: ${this._pct(ev.start.value)}%"
              aria-current="${j === i ? "true" : "false"}"
              tabindex="${j === i ? "0" : "-1"}"
              aria-label="${ev.dateText}: ${ev.title}"
              title="${ev.dateText}: ${ev.title}"
              @click="${() => this._select(j)}"
              @keydown="${this._onEventKey}"
            ></button>`,
        )}
        <span class="end" style="left: 0"
          >${n ? this._events[0].dateText : ""}</span
        >
        <span class="end" style="right: 0"
          >${n ? this._events[n - 1].dateText : ""}</span
        >
      </div>
    `;
  }

  _renderViews() {
    const icons = {
      bands: "hax:timeline",
      slides: "icons:view-carousel",
      list: "icons:view-list",
    };
    return html`<span class="views" role="group" aria-label="${this.t.views}">
      ${VIEWS.map(
        (v) =>
          html`<button
            type="button"
            class="view"
            aria-pressed="${this.view === v ? "true" : "false"}"
            @click="${() => this._setView(v)}"
          >
            <simple-icon-lite
              icon="${icons[v]}"
              aria-hidden="true"
            ></simple-icon-lite>
            ${this.t[v]}
          </button>`,
      )}
    </span>`;
  }

  render() {
    const n = this._events.length;
    const body = html`
      ${
        this.hideBlockHeader
          ? html`<div class="toolbar">
              ${this._renderSteps()}${this._renderViews()}
            </div>`
          : nothing
      }
      <div class="list-slot"><slot></slot></div>
      ${
        n === 0 && this.view !== "list"
          ? html`<p class="empty">${this.t.noEvents}</p>`
          : nothing
      }
      ${n && this.view === "bands" ? this._renderBands() : nothing}
      ${n && this.view === "slides" ? this._renderSlides() : nothing}
      ${n ? this._renderZoom() : nothing}
    `;
    if (this.hideBlockHeader) {
      return html`<div>${body}</div>`;
    }
    return html`<article class="ddd-block" aria-labelledby="header">
      ${renderDDDBlockHeader({
        id: "header",
        icon: "hax:timeline",
        label: `${this.t.timeline} · ${n} ${this.t.events}`,
        title: this.title || nothing,
        actions: html`${this._renderSteps()}${this._renderViews()}`,
      })}
      <div class="ddd-block-body">${body}</div>
    </article>`;
  }

  /**
   * HAX hooks this element implements
   */
  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
    };
  }

  haxgizmoRegistration() {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `timeline-player.haxProperties`,
          localesPath:
            new URL("./locales/timeline-player.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
  }

  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}

globalThis.customElements.define(TimelinePlayer.tag, TimelinePlayer);
