/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, svg, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { storedEra, HAX_TRAVELER_ERA_EVENT } from "./hax-traveler-era.js";

/**
 * The workbench in every era (haxtheweb/issues#3462, rule 10). Each era
 * draws My Workbench as a desk from that time with the light that lit up
 * ideas then above or on it: a campfire, the sun, a bulb, a screen, a song.
 *
 * Every drawing keeps the same shape on a 64 grid: the tabletop at about
 * y 40, the legs where the generic icon has them, and the light centered
 * above, so it reads as the workbench at 16px in any era. The lit part is in
 * color with a soft glow behind it; the desk is drawn in line with
 * currentColor. The light alone names the era at 24px.
 *
 * This is the "you are here" version. Anything that links to the workbench
 * (the user menu item, Search and commands, back buttons) uses the generic
 * hax:workbench icon instead, so it never changes with the era.
 */

/** a star polygon's points: center, outer and inner radius, number of points */
function starPoints(cx, cy, outer, inner, points) {
  const list = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / points - Math.PI / 2;
    list.push(
      `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`,
    );
  }
  return list.join(" ");
}

/** the soft glow behind whatever is lit */
const glow = (cx, cy, r, color) =>
  svg`<circle class="halo" cx="${cx}" cy="${cy}" r="${r}" fill="${color}" stroke="none"></circle>`;

/** the desks, on the 64 grid */
const DESKS = {
  slab: svg`<path d="M8 42L14 38H50L57 43L52 47H12Z" fill="#888780"></path><rect x="14" y="47" width="8" height="11" rx="2"></rect><rect x="42" y="47" width="8" height="11" rx="2"></rect>`,
  scribe: svg`<rect x="6" y="46" width="52" height="5" rx="1" fill="#BA7517"></rect><path d="M12 51V58M52 51V58"></path>`,
  stone: svg`<rect x="6" y="38" width="52" height="6" rx="1" fill="#D3D1C7"></rect><rect x="12" y="44" width="8" height="14"></rect><rect x="44" y="44" width="8" height="14"></rect><path d="M16 47V55M48 47V55" stroke-width="1.5"></path>`,
  lectern: svg`<path d="M10 44L54 36" stroke-width="5"></path><path d="M32 41V58M24 58H40"></path>`,
  press: svg`<rect x="6" y="40" width="52" height="5" fill="#854F0B"></rect><path d="M10 45V58M54 45V58M14 40V20M50 40V20M12 20H52M32 20V26"></path>`,
  trestle: svg`<rect x="8" y="40" width="48" height="4" fill="#FAEEDA"></rect><path d="M14 44L24 58M24 44L14 58M40 44L50 58M50 44L40 58"></path>`,
  railcar: svg`<path d="M2 61H62" stroke-width="2"></path><rect x="4" y="38" width="56" height="6" rx="1" fill="#854F0B"></rect><rect x="10" y="44" width="44" height="4"></rect><g class="roll"><circle cx="18" cy="54" r="5"></circle><path d="M18 49V59M13 54H23" stroke-width="1.5"></path></g><g class="roll"><circle cx="46" cy="54" r="5"></circle><path d="M46 49V59M41 54H51" stroke-width="1.5"></path></g>`,
  wood: svg`<rect x="6" y="40" width="52" height="5" rx="1" fill="#BA7517"></rect><path d="M12 45V58M52 45V58M12 53H52"></path>`,
  steel: svg`<rect x="6" y="40" width="52" height="5" fill="#5F5E5A"></rect><path d="M12 45L9 58M52 45L55 58M10 52H54"></path>`,
  splayed: svg`<rect x="6" y="40" width="52" height="5" rx="2" fill="#BA7517"></rect><path d="M14 45L9 58M50 45L55 58"></path>`,
  living: svg`<rect x="4" y="44" width="56" height="5" rx="2" fill="#BA7517"></rect><path d="M10 49L8 58M54 49L56 58"></path>`,
  computer: svg`<rect x="6" y="40" width="52" height="4" fill="#D3D1C7"></rect><rect x="40" y="44" width="16" height="14"></rect><path d="M10 44V58M43 51H53"></path>`,
  counter: svg`<rect x="6" y="40" width="52" height="5" fill="#26215C"></rect><path d="M10 45V58M54 45V58M10 52H54"></path>`,
  plain: svg`<rect x="6" y="40" width="52" height="4" rx="2"></rect><path d="M12 44V58M52 44V58M12 52H52"></path>`,
  hover: svg`<g class="bob"><rect x="6" y="40" width="52" height="4" rx="2"></rect><path d="M14 49H22M42 49H50" stroke="#378ADD"></path><path d="M16 55H20M44 55H48" stroke="#85B7EB"></path></g>`,
};

/** an oil lamp hanging over the desk, its body in the era's color */
const oilLamp = (body) =>
  svg`<g class="sway"><path d="M32 0V12"></path>${glow(32, 20, 14, "#EF9F27")}<path d="M18 16Q32 30 46 16Z" fill="${body}"></path><g class="flicker"><path d="M46 4Q41 10 46 15Q51 10 46 4Z" fill="#EF9F27"></path><path d="M46 9Q45 11 46 13Q47 11 46 9Z" fill="#FAC775" stroke="none"></path></g></g>`;

/** a candle standing on the desk */
const candle = svg`${glow(32, 15, 12, "#EF9F27")}<rect x="29" y="24" width="6" height="16" fill="#F1EFE8"></rect><g class="flicker"><path d="M32 8Q26 15 32 21Q38 15 32 8Z" fill="#EF9F27"></path><path d="M32 13Q30 16 32 19Q34 16 32 13Z" fill="#FAC775" stroke="none"></path></g>`;

/**
 * every era's workbench: [desk, light], keyed by the era ids of
 * hax-future-traveler-registry.js. Its desk, light and motion are written
 * out in that registry's `workbench` field.
 */
export const HAX_WORKBENCH_ERAS = {
  cave: [
    "slab",
    svg`${glow(32, 25, 16, "#EF9F27")}<path d="M24 38L40 34M24 34L40 38" stroke-width="2.5"></path><g class="flicker"><path d="M23 35Q22 23 32 11Q34 19 38 17Q43 25 41 35Z" fill="#E24B4A"></path><path d="M27 35Q27 25 32 18Q37 25 37 35Z" fill="#EF9F27" stroke="none"></path><path d="M30 35Q30 30 32 26Q34 30 34 35Z" fill="#FAC775" stroke="none"></path></g>`,
  ],
  egypt: [
    "scribe",
    svg`${glow(32, 20, 15, "#EF9F27")}<path d="M22 19Q14 13 6 15M22 22Q14 19 8 21M42 19Q50 13 58 15M42 22Q50 19 56 21" stroke="#378ADD"></path><g class="pulse"><circle cx="32" cy="20" r="9" fill="#E24B4A"></circle><circle cx="32" cy="20" r="5" fill="#EF9F27" stroke="none"></circle></g><rect x="14" y="40" width="22" height="6" rx="3" fill="#FAEEDA" stroke-width="2"></rect><path d="M19 43H31" stroke="#1D9E75" stroke-width="1.5"></path>`,
  ],
  phoenicia: [
    "scribe",
    svg`<path class="bob" d="M2 62Q8 58 14 62T26 62T38 62T50 62T62 62" stroke="#378ADD" stroke-width="2"></path>${oilLamp("#7F77DD")}`,
  ],
  rome: [
    "stone",
    svg`<path d="M8 36Q12 28 20 30M14 31Q16 25 22 26" stroke="#639922" stroke-width="2.5"></path>${oilLamp("#D85A30")}`,
  ],
  scribes: [
    "lectern",
    svg`${candle}<path d="M14 42L22 26Q28 25 21 35" stroke="#BA7517" stroke-width="2"></path>`,
  ],
  press: [
    "press",
    svg`<rect x="18" y="36" width="28" height="4" fill="#F1EFE8"></rect><path d="M22 38H34" stroke="#2C2C2A" stroke-width="1"></path><rect class="press" x="18" y="26" width="28" height="5" fill="#5F5E5A"></rect><path d="M32 0V4"></path>${glow(32, 11, 10, "#EF9F27")}<rect x="27" y="4" width="10" height="13" rx="2" fill="#FAC775"></rect><path d="M27 8H37M27 13H37" stroke-width="1.5"></path>`,
  ],
  renaissance: [
    "trestle",
    svg`${candle}<g class="flap"><path d="M6 34Q13 21 25 30" stroke="#BA7517" stroke-width="2"></path><path d="M11 30L14 25M16 29L19 23" stroke="#BA7517" stroke-width="1"></path></g><g class="flap"><path d="M58 34Q51 21 39 30" stroke="#BA7517" stroke-width="2"></path><path d="M53 30L50 25M48 29L45 23" stroke="#BA7517" stroke-width="1"></path></g>`,
  ],
  steam: [
    "railcar",
    svg`<path d="M32 0V8"></path><rect x="29" y="8" width="6" height="4" fill="#BA7517"></rect>${glow(32, 20, 14, "#FAC775")}<circle cx="32" cy="20" r="8" fill="#FAC775"></circle><path d="M28 21L30.5 17L33 23L36 18" stroke="#D85A30" stroke-width="1.5"></path>`,
  ],
  nouveau: [
    "wood",
    svg`${glow(46, 28, 14, "#FAC775")}<g class="shine"><path d="M34 28L60 17V39L34 34Z" fill="#FAC775" stroke="none" opacity=".8"></path></g><rect x="12" y="26" width="20" height="14" rx="2" fill="#5F5E5A"></rect><g class="roll"><circle cx="16" cy="19" r="6"></circle><path d="M16 14V24M11 19H21" stroke-width="1.5"></path></g><g class="roll"><circle cx="28" cy="19" r="6"></circle><path d="M28 14V24M23 19H33" stroke-width="1.5"></path></g><rect x="32" y="29" width="3" height="6" fill="#888780"></rect>`,
  ],
  deco: [
    "wood",
    svg`<g class="sway"><path d="M32 0V6"></path><path d="M20 18L32 6L44 18Z" fill="#BA7517"></path><path d="M26 18L32 6L38 18" stroke="#FAC775" stroke-width="1.5"></path>${glow(32, 24, 11, "#FAC775")}<circle cx="32" cy="23" r="4" fill="#FAC775"></circle></g><path d="M22 30L18 34M42 30L46 34M32 30V35" stroke="#EF9F27" stroke-width="1.5"></path>`,
  ],
  wartime: [
    "steel",
    svg`<g class="sway"><path d="M32 0V8M27 8H37"></path>${glow(32, 19, 13, "#FAC775")}<circle cx="32" cy="19" r="7" fill="#FAC775"></circle><path d="M27 11V27M37 11V27M32 11V27M26 27H38" stroke="#3B6D11" stroke-width="1.5"></path></g><polygon points="${starPoints(15, 34, 5, 2.2, 5)}" fill="#EF9F27" stroke-width="1.5"></polygon>`,
  ],
  tomorrow: [
    "splayed",
    svg`${glow(32, 19, 15, "#FAC775")}<g class="spin"><ellipse cx="32" cy="19" rx="14" ry="5" stroke="#378ADD" stroke-width="2"></ellipse><ellipse cx="32" cy="19" rx="14" ry="5" stroke="#D4537E" stroke-width="2" transform="rotate(60 32 19)"></ellipse><ellipse cx="32" cy="19" rx="14" ry="5" stroke="#1D9E75" stroke-width="2" transform="rotate(-60 32 19)"></ellipse></g><circle cx="32" cy="19" r="4.5" fill="#FAC775"></circle>`,
  ],
  rainbow: [
    "living",
    svg`<rect x="6" y="33" width="28" height="11" rx="1" fill="#2C2C2A"></rect><rect x="7" y="38" width="26" height="3" fill="#854F0B" stroke="none"></rect><path d="M12 35.5H16M20 35.5H24" stroke="#D3D1C7" stroke-width="1.5"></path><path d="M40 41Q37 47 34 41" stroke-width="1.5"></path><rect x="40" y="36" width="14" height="8" rx="1" fill="#2C2C2A"></rect><g class="wobble"><path d="M47 36V21"></path>${glow(47, 17, 11, "#E24B4A")}<circle cx="47" cy="17" r="5" fill="#E24B4A"></circle><circle cx="45.5" cy="15.5" r="1.5" fill="#F7C1C1" stroke="none"></circle></g>`,
  ],
  stripes: [
    "computer",
    svg`${glow(29, 20, 18, "#378ADD")}<rect x="14" y="8" width="30" height="24" rx="2" fill="#F1EFE8"></rect><rect class="shine" x="18" y="12" width="22" height="16" fill="#378ADD"></rect><path d="M21 16H31M21 20H35M21 24H27" stroke="#E6F1FB" stroke-width="1.5"></path><path d="M10 40L13 34H45L48 40Z" fill="#F1EFE8"></path>`,
  ],
  neon: [
    "counter",
    svg`${glow(32, 21, 17, "#D4537E")}<rect x="14" y="32" width="36" height="8" rx="1" fill="#2C2C2A"></rect><g class="shine"><path d="M20 28L28 12L34 24L44 8" stroke="#ED93B1" stroke-width="4"></path><path d="M20 28L28 12L34 24L44 8" stroke="#FBEAF0" stroke-width="1.5"></path></g><path d="M20 28V32M44 8V32" stroke-width="1.5"></path>`,
  ],
  handheld: [
    "wood",
    svg`${glow(32, 18, 16, "#97C459")}<rect x="21" y="6" width="22" height="34" rx="3" fill="#D3D1C7"></rect><rect x="24" y="9" width="16" height="13" fill="#97C459"></rect><rect class="blink" x="27" y="12" width="4" height="4" fill="#3B6D11" stroke="none"></rect><rect x="33" y="16" width="4" height="4" fill="#3B6D11" stroke="none"></rect><path d="M25 31H31M28 28V34" stroke-width="1.5"></path><circle cx="35" cy="32" r="1.6" fill="#993556" stroke="none"></circle><circle cx="39" cy="29" r="1.6" fill="#993556" stroke="none"></circle>`,
  ],
  genx: [
    "wood",
    svg`${glow(26, 16, 15, "#EF9F27")}<path d="M26 40V22M20 40H32"></path><rect x="22" y="6" width="8" height="15" rx="4" fill="#888780"></rect><path d="M23 10H29M23 13H29M23 16H29" stroke="#2C2C2A" stroke-width="1"></path><g class="wave"><path d="M34 9Q38 14 34 19" stroke="#D4537E" stroke-width="2"></path><path d="M38 6Q44 14 38 22" stroke="#D4537E" stroke-width="2"></path></g><path d="M41 40Q41 30 49 30Q57 30 57 40Z" fill="#E24B4A"></path><path d="M41 39H35" stroke="#E24B4A"></path>`,
  ],
  web: [
    "computer",
    svg`${glow(24, 21, 17, "#FAC775")}<rect x="10" y="10" width="28" height="24" rx="3" fill="#D3D1C7"></rect><rect x="14" y="14" width="20" height="15" fill="#FFFFFF"></rect><polygon class="pulse" points="${starPoints(24, 21.5, 6, 4, 10)}" fill="#E24B4A" stroke="none"></polygon><path d="M20 34V40M16 40H30"></path><rect x="42" y="18" width="10" height="22" rx="1" fill="#D3D1C7"></rect><path d="M45 23H49" stroke-width="1.5"></path>`,
  ],
  polygon: [
    "splayed",
    svg`${glow(29, 25, 18, "#7F77DD")}<rect x="12" y="10" width="40" height="30" rx="3" fill="#5F5E5A"></rect><rect x="16" y="14" width="26" height="22" rx="4" fill="#26215C"></rect><g class="bob"><polygon points="29,17 35,22 33,32 25,32 23,22" fill="#7F77DD"></polygon><path d="M29 17L25 32M29 17L33 32M23 22L33 32M35 22L25 32" stroke="#CECBF6" stroke-width="1"></path></g><circle cx="47" cy="19" r="2" fill="#D3D1C7"></circle><circle cx="47" cy="27" r="2" fill="#D3D1C7"></circle>`,
  ],
  terminal: [
    "computer",
    svg`${glow(28, 21, 16, "#639922")}<rect x="12" y="8" width="32" height="26" rx="3" fill="#D3D1C7"></rect><rect x="16" y="12" width="24" height="18" fill="#2C2C2A"></rect><path d="M19 17L23 20L19 23" stroke="#97C459" stroke-width="2"></path><path class="blink" d="M26 25H32" stroke="#97C459" stroke-width="2"></path><path d="M28 34V40M22 40H34"></path>`,
  ],
  flash: [
    "plain",
    svg`${glow(32, 22, 17, "#F0997B")}<rect x="17" y="12" width="30" height="22" rx="2" fill="#444441"></rect><rect class="shine" x="20" y="15" width="24" height="16" fill="#F0997B"></rect><circle cx="28" cy="23" r="3" fill="#FFFFFF" stroke="none"></circle><circle cx="36" cy="23" r="3" fill="#FFFFFF" stroke="none"></circle><g class="look"><circle cx="28.5" cy="23.5" r="1.3" fill="#2C2C2A" stroke="none"></circle><circle cx="36.5" cy="23.5" r="1.3" fill="#2C2C2A" stroke="none"></circle></g><path d="M12 40L17 34H47L52 40Z" fill="#888780"></path>`,
  ],
  now: [
    "plain",
    svg`<path d="M32 0V8"></path><rect x="28" y="8" width="8" height="5" rx="1" fill="#888780"></rect>${glow(32, 22, 16, "#EF9F27")}<circle cx="32" cy="22" r="9" fill="#EF9F27"></circle><path d="M29 22Q32 18 35 22" stroke="#FAEEDA" stroke-width="1.5"></path><g class="wave"><path d="M17 22H12M47 22H52M21 11L17 7M43 11L47 7" stroke="#EF9F27" stroke-width="2"></path></g>`,
  ],
  future: [
    "hover",
    svg`<g class="rise">${glow(32, 22, 18, "#EF9F27")}<circle cx="32" cy="24" r="11" fill="#EF9F27"></circle><path d="M32 6V9M18 12L20 14M46 12L44 14M13 24H16M51 24H48" stroke="#EF9F27" stroke-width="2"></path></g>`,
  ],
};

/** eras whose light sits behind the desk (the future's sun rises behind it) */
const LIGHT_BEHIND = new Set(["future"]);

/** how long the era's motion plays after the era changes, in ms */
const PLAY_AFTER_CHANGE = 3000;

/**
 * `hax-workbench-mark`
 * My Workbench drawn in the era the Future Traveler is in. It follows the
 * stored era (hax.travelerEra) and plays its motion once when the era
 * changes, so the change is confirmed without a toast. Hover plays it too.
 * It is decorative: the words next to it ("My Workbench") say what it is.
 *
 * @element hax-workbench-mark
 */
export class HaxWorkbenchMark extends DDDSuper(LitElement) {
  static get tag() {
    return "hax-workbench-mark";
  }

  static get properties() {
    return {
      ...super.properties,
      /** era id to draw; follows the stored era unless `fixed` is set */
      era: { type: String, reflect: true },
      /** draw `era` and ignore era changes (for galleries and demos) */
      fixed: { type: Boolean, reflect: true },
      /** the motion is playing (set for a moment after the era changes) */
      playing: { type: Boolean, reflect: true },
    };
  }

  constructor() {
    super();
    this.era = "";
    this.fixed = false;
    this.playing = false;
    this._eraChanged = this._eraChanged.bind(this);
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.fixed) {
      if (!this.era) {
        this.era = storedEra();
      }
      globalThis.addEventListener(HAX_TRAVELER_ERA_EVENT, this._eraChanged);
    }
  }

  disconnectedCallback() {
    globalThis.removeEventListener(HAX_TRAVELER_ERA_EVENT, this._eraChanged);
    clearTimeout(this.__playTimer);
    super.disconnectedCallback();
  }

  _eraChanged(e) {
    if (this.fixed) {
      return;
    }
    const next = (e.detail && e.detail.era) || "now";
    if (next === this.era) {
      return;
    }
    this.era = next;
    this.playing = true;
    clearTimeout(this.__playTimer);
    this.__playTimer = setTimeout(() => {
      this.playing = false;
    }, PLAY_AFTER_CHANGE);
  }

  /** the era actually drawn: today for an id with no workbench */
  get drawnEra() {
    return HAX_WORKBENCH_ERAS[this.era] ? this.era : "now";
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: inline-block;
          width: var(--hax-workbench-mark-size, var(--ddd-icon-sm, 40px));
          height: var(--hax-workbench-mark-size, var(--ddd-icon-sm, 40px));
          color: inherit;
          line-height: 0;
        }
        svg {
          width: 100%;
          height: 100%;
          overflow: visible;
        }
        .halo {
          opacity: 0.22;
        }
        g,
        path,
        rect,
        circle,
        polygon {
          transform-box: fill-box;
          transform-origin: center;
        }
        .flicker,
        .flap,
        .wobble {
          transform-origin: 50% 100%;
        }
        .sway {
          transform-origin: 50% 0;
        }
        @keyframes glow {
          0%,
          100% {
            opacity: 0.15;
          }
          50% {
            opacity: 0.45;
          }
        }
        @keyframes flicker {
          0%,
          100% {
            transform: scale(1, 1);
          }
          50% {
            transform: scale(0.93, 1.08);
          }
        }
        @keyframes sway {
          0%,
          100% {
            transform: rotate(-5deg);
          }
          50% {
            transform: rotate(5deg);
          }
        }
        @keyframes wobble {
          0%,
          100% {
            transform: rotate(-12deg);
          }
          50% {
            transform: rotate(12deg);
          }
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes bob {
          0%,
          100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-3px);
          }
        }
        @keyframes rise {
          from {
            transform: translateY(10px);
          }
          to {
            transform: translateY(0);
          }
        }
        @keyframes press {
          0%,
          100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(4px);
          }
        }
        @keyframes blink {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.3;
          }
        }
        @keyframes wave {
          0% {
            opacity: 0;
            transform: scale(0.85);
          }
          50% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: scale(1.15);
          }
        }
        @keyframes pulse {
          0%,
          100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.1);
          }
        }
        @keyframes flap {
          0%,
          100% {
            transform: scaleY(1);
          }
          50% {
            transform: scaleY(0.6);
          }
        }
        @keyframes shine {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.72;
          }
        }
        @keyframes look {
          0%,
          100% {
            transform: translate(0, 0);
          }
          33% {
            transform: translate(1px, -1px);
          }
          66% {
            transform: translate(-1px, 0.6px);
          }
        }
        /* motion only on hover, focus or right after the era changes, and
           never with reduced motion; nothing here changes more than three
           times a second (rule 7) */
        @media (prefers-reduced-motion: no-preference) {
          :host(:hover) .halo,
          :host([playing]) .halo {
            animation: glow 2s ease-in-out infinite;
          }
          :host(:hover) .flicker,
          :host([playing]) .flicker {
            animation: flicker 1.1s ease-in-out infinite;
          }
          :host(:hover) .sway,
          :host([playing]) .sway {
            animation: sway 2.4s ease-in-out infinite;
          }
          :host(:hover) .wobble,
          :host([playing]) .wobble {
            animation: wobble 0.9s ease-in-out infinite;
          }
          :host(:hover) .spin,
          :host([playing]) .spin {
            animation: spin 6s linear infinite;
          }
          :host(:hover) .roll,
          :host([playing]) .roll {
            animation: spin 1.2s linear infinite;
          }
          :host(:hover) .bob,
          :host([playing]) .bob {
            animation: bob 1.6s ease-in-out infinite;
          }
          :host(:hover) .rise,
          :host([playing]) .rise {
            animation: rise 1.4s ease-out;
          }
          :host(:hover) .press,
          :host([playing]) .press {
            animation: press 1.2s ease-in-out infinite;
          }
          :host(:hover) .blink,
          :host([playing]) .blink {
            animation: blink 1.2s steps(2) infinite;
          }
          :host(:hover) .wave,
          :host([playing]) .wave {
            animation: wave 1.4s ease-out infinite;
          }
          :host(:hover) .pulse,
          :host([playing]) .pulse {
            animation: pulse 1.6s ease-in-out infinite;
          }
          :host(:hover) .flap,
          :host([playing]) .flap {
            animation: flap 1s ease-in-out infinite;
          }
          :host(:hover) .shine,
          :host([playing]) .shine {
            animation: shine 1.8s ease-in-out infinite;
          }
          :host(:hover) .look,
          :host([playing]) .look {
            animation: look 1.6s ease-in-out infinite;
          }
        }
      `,
    ];
  }

  render() {
    const era = this.drawnEra;
    const [desk, light] = HAX_WORKBENCH_ERAS[era];
    return html`<svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
      part="svg"
      data-era="${era}"
    >
      ${LIGHT_BEHIND.has(era) ? svg`${light}${DESKS[desk]}` : svg`${DESKS[desk]}${light}`}
    </svg>`;
  }
}
globalThis.customElements.define(HaxWorkbenchMark.tag, HaxWorkbenchMark);
