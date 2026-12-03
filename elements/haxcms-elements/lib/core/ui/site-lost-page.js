/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { toJS } from "mobx";
import { store } from "../haxcms-site-store.js";
import { siteLens, toggleGoggles } from "./haxcms-goggles-site.js";
import {
  LostState,
  closestPages,
  CLOSE_ENOUGH,
} from "./site-lost-page-state.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

/** the Future Traveler's flashlight on a hieroglyph wall, with 404 carved in it */
const ART = new URL("./assets/traveler-404.webp", import.meta.url).href;
/** where the beam rests: on the 404 */
const REST = { x: 36, y: 30, r: 100 };
/** the sweep from his torch to the 404 when the page arrives */
const SWEEP = [
  [0, 82, 80, 0],
  [0.45, 60, 62, 50],
  [1, REST.x, REST.y, REST.r],
];
const SWEEP_MS = 2200;

// the goggles' lost page lens: its panel loads the first time it is put on
siteLens({
  id: "lost",
  text: "Lost page",
  icon: "icons:report",
  about: "Report a page this site could not find",
  load: () => import("./site-lost-page-lens.js").then((m) => m.lens),
});

/**
 * `site-lost-page`
 * What the router shows for an address the site doesn't have, in any
 * theme. The Future Traveler's flashlight sweeps up a dark hieroglyph wall
 * to a carved 404; the beam then follows the pointer (the cursor over the
 * wall is the goggles), and a tap moves it on touch. Under it, a short list
 * of ways back: the closest page when one is close, a typo check, search
 * and home, and the goggles' Lost page lens to report it.
 * With reduced motion there is no sweep and the beam moves without easing.
 * Light DOM children are the plain fallback shown until this is defined.
 *
 * @element site-lost-page
 */
export class SiteLostPage extends I18NMixin(DDD) {
  static get tag() {
    return "site-lost-page";
  }

  static get properties() {
    return {
      ...super.properties,
      /** the address that was not found, without a leading slash */
      missed: { type: String },
      /** the page the visitor was on before, as { title, slug } */
      from: { type: Object },
      _best: { type: Object, state: true },
    };
  }

  constructor() {
    super();
    this.missed = "";
    this.from = null;
    this._best = null;
    this._beam = { ...REST };
    this._target = { ...REST };
    this._live = false;
    this._frame = null;
    this.t = {
      alt: "The Future Traveler shines a flashlight on a hieroglyph wall. The light lands on a painting of him with 404 carved above it.",
      lead: "The Future Traveler searched every wall. Nothing lives at",
      tryThis: "Try this",
      didYouMean: "Did you mean",
      typo: "Check the address for a typo",
      search: "Search the site",
      home: "Go to the home page",
      goggles: "Put on the goggles",
      stillStuck: "Still stuck? Report it:",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/site-lost-page.en.json", import.meta.url)
          .href + "/../",
    });
  }

  get _reduce() {
    return !!(
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.missed) {
      this.missed = String(store.getInternalRoute() || "").replace(/^\/+/, "");
    }
    const items = toJS(store.manifest && store.manifest.items) || [];
    const near = closestPages(this.missed, items, 1)[0];
    this._best = near && near.score > CLOSE_ENOUGH ? near.item : null;
    LostState.set({
      missed: this.missed,
      from: this.from,
      pointed: null,
      offered: this._best ? [this._best.title] : [],
    });
  }

  disconnectedCallback() {
    if (this._frame) globalThis.cancelAnimationFrame(this._frame);
    this._frame = null;
    this._live = true;
    super.disconnectedCallback();
  }

  firstUpdated(changed) {
    if (super.firstUpdated) super.firstUpdated(changed);
    if (!this._reduce) this._sweep();
  }

  /** the beam climbs from his torch to the 404 */
  _sweep() {
    const start = globalThis.performance.now() + 300;
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const tick = (now) => {
      if (this._live) return;
      const t = Math.min(Math.max((now - start) / SWEEP_MS, 0), 1);
      const e = ease(t);
      let i = 0;
      while (i < SWEEP.length - 2 && e > SWEEP[i + 1][0]) i++;
      const [t0, x0, y0, r0] = SWEEP[i];
      const [t1, x1, y1, r1] = SWEEP[i + 1];
      const k = (e - t0) / (t1 - t0);
      this._paint({
        x: x0 + (x1 - x0) * k,
        y: y0 + (y1 - y0) * k,
        r: r0 + (r1 - r0) * k,
      });
      if (t < 1) globalThis.requestAnimationFrame(tick);
    };
    globalThis.requestAnimationFrame(tick);
  }

  _paint(b) {
    this._beam = { ...b };
    const wall = this.shadowRoot && this.shadowRoot.querySelector(".wall");
    if (!wall) return;
    wall.style.setProperty("--site-lost-page-x", b.x + "%");
    wall.style.setProperty("--site-lost-page-y", b.y + "%");
    wall.style.setProperty("--site-lost-page-r", b.r + "px");
  }

  /** point the beam where the pointer is */
  _aim(e) {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this._live = true;
    this._target = {
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
      r: 80,
    };
    this._glide();
  }

  /** the beam drifts back to the 404; a lifted finger leaves it where it was */
  _rest(e) {
    if (e.pointerType === "touch") return;
    this._target = { ...REST };
    this._glide();
  }

  /** ease the beam toward its target, a frame at a time */
  _glide() {
    if (this._frame) return;
    const step = () => {
      const b = { ...this._beam };
      const t = this._target;
      const k = this._reduce ? 1 : 0.25;
      b.x += (t.x - b.x) * k;
      b.y += (t.y - b.y) * k;
      b.r += (t.r - b.r) * k;
      this._paint(b);
      const done =
        Math.abs(t.x - b.x) < 0.1 &&
        Math.abs(t.y - b.y) < 0.1 &&
        Math.abs(t.r - b.r) < 0.5;
      this._frame = done ? null : globalThis.requestAnimationFrame(step);
    };
    this._frame = globalThis.requestAnimationFrame(step);
  }

  _goggles() {
    toggleGoggles("lost");
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          color: inherit;
          font-family: var(--ddd-font-navigation);
        }
        .wrap {
          display: grid;
          grid-template-columns: minmax(0, 340px) minmax(0, 1fr);
          gap: var(--ddd-spacing-8);
          align-items: center;
          padding: var(--ddd-spacing-4) 0 var(--ddd-spacing-8);
        }
        @media (max-width: 700px) {
          .wrap {
            grid-template-columns: minmax(0, 1fr);
            gap: var(--ddd-spacing-5);
          }
        }
        .wall {
          --site-lost-page-x: 36%;
          --site-lost-page-y: 30%;
          --site-lost-page-r: 100px;
          position: relative;
          margin: 0 auto;
          width: 100%;
          max-width: 340px;
          aspect-ratio: 1;
          border-radius: 50%;
          overflow: hidden;
          background-color: var(--ddd-theme-default-coalyGray);
          touch-action: pan-y;
          /* the goggles: white rims, cyan lenses, seen on the dark wall */
          cursor:
            url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 24 24'%3E%3Cg stroke='%23111' stroke-width='0.8'%3E%3Crect x='1' y='10.2' width='22' height='3.6' rx='1.8' fill='%23fff'/%3E%3Ccircle cx='7' cy='12' r='5.2' fill='%23fff'/%3E%3Ccircle cx='17' cy='12' r='5.2' fill='%23fff'/%3E%3Ccircle cx='7' cy='12' r='3.2' fill='%2367e8f9'/%3E%3Ccircle cx='17' cy='12' r='3.2' fill='%2367e8f9'/%3E%3C/g%3E%3C/svg%3E")
              16 16,
            crosshair;
        }
        .wall img {
          display: block;
          width: 100%;
          height: 100%;
        }
        /* the dark the flashlight cuts through */
        .wall::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          background:
            radial-gradient(
              circle at var(--site-lost-page-x) var(--site-lost-page-y),
              rgba(150, 220, 255, 0.1) 0 calc(var(--site-lost-page-r) * 0.6),
              transparent calc(var(--site-lost-page-r) * 0.6)
            ),
            radial-gradient(
              circle at var(--site-lost-page-x) var(--site-lost-page-y),
              transparent 0 var(--site-lost-page-r),
              rgba(0, 0, 0, 0.9) calc(var(--site-lost-page-r) + 36px)
            );
        }
        p {
          margin: 0 0 var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-s);
          line-height: 1.5;
        }
        code {
          font-family: var(--ddd-font-secondary, monospace);
          font-weight: var(--ddd-font-weight-bold);
          overflow-wrap: anywhere;
        }
        h2 {
          margin: 0 0 var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-xs);
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }
        ul {
          list-style: none;
          margin: 0 0 var(--ddd-spacing-5);
          padding: 0;
        }
        li {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3);
          min-height: 40px;
          font-size: var(--ddd-font-size-xs);
        }
        li + li {
          border-top: var(--ddd-border-xs);
          border-color: currentColor;
        }
        :host a[href] {
          display: inline-flex;
          align-items: center;
          min-height: 24px;
          color: inherit;
          font-weight: var(--ddd-font-weight-bold);
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .best {
          font-size: var(--ddd-font-size-s);
        }
        a:focus-visible,
        button:focus-visible {
          outline: var(--ddd-border-md);
          outline-color: currentColor;
          outline-offset: 3px;
        }
        simple-icon-lite {
          --simple-icon-height: 22px;
          --simple-icon-width: 22px;
          color: inherit;
          flex: none;
        }
        .report {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-3);
          margin: 0;
          font-size: var(--ddd-font-size-4xs);
        }
        button {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: 40px;
          padding: 0 var(--ddd-spacing-4);
          border: var(--ddd-border-sm);
          border-color: currentColor;
          border-radius: var(--ddd-radius-sm);
          background-color: transparent;
          color: inherit;
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          cursor: pointer;
        }
      `,
    ];
  }

  render() {
    const words = this.missed.replace(/[^a-zA-Z0-9]+/g, " ").trim();
    return html`<div class="wrap">
      <div
        class="wall"
        @pointermove="${this._aim}"
        @pointerdown="${this._aim}"
        @pointerleave="${this._rest}"
      >
        <img src="${ART}" alt="${this.t.alt}" width="800" height="800" />
      </div>
      <div>
        <p>${this.t.lead} <code>/${this.missed}</code></p>
        <h2>${this.t.tryThis}</h2>
        <ul>
          ${
            this._best
              ? html`<li>
                  <simple-icon-lite
                    icon="icons:lightbulb-outline"
                  ></simple-icon-lite
                  ><span
                    >${this.t.didYouMean}
                    <a class="best" href="${this._best.slug}"
                      >${this._best.title}</a
                    >?</span
                  >
                </li>`
              : nothing
          }
          <li>
            <simple-icon-lite icon="icons:spellcheck"></simple-icon-lite
            >${this.t.typo}
          </li>
          <li>
            <simple-icon-lite icon="icons:search"></simple-icon-lite
            ><a href="x/displays/search?search=${encodeURIComponent(words)}"
              >${this.t.search}</a
            >
          </li>
          <li>
            <simple-icon-lite icon="icons:home"></simple-icon-lite
            ><a href="./">${this.t.home}</a>
          </li>
        </ul>
        <p class="report">
          ${this.t.stillStuck}
          <button type="button" @click="${this._goggles}">
            <simple-icon-lite icon="hax:goggles"></simple-icon-lite
            >${this.t.goggles}
          </button>
        </p>
      </div>
    </div>`;
  }
}

globalThis.customElements.define(SiteLostPage.tag, SiteLostPage);
