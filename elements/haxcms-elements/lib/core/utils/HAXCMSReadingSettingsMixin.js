/**
 * Copyright 2026 The Pennsylvania State University
 * Copyright 2026 Michael Collins
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Reading settings for a theme: text size, typeface, line width, line
 * spacing, page colour, text dimming and texture, each reader's own and
 * remembered in their browser. Ported from Michael Collins' reader in
 * learning-materials-hax (custom/src/ui/oer-reader.js, Apache-2.0), with its
 * page palettes, paper grain and AA-safe dimming, onto DDD and the shared
 * settings (@haxtheweb/utils/lib/user-preferences.js, reading.*).
 *
 * A theme opts in like QRCodeMixin:
 *   class MyTheme extends HAXCMSReadingSettingsMixin(...) {}
 *   render: ${this.ReadingSettingsButton()} (or ("right") in a side rail,
 *     ("right", "below") in a top bar, the same as QRCodeButton)
 * and marks two places it already has:
 * - .ddd-reading, the element that wraps the content slot (DDDReading.js):
 *   gets the size, typeface, line width (as --ddd-theme-measure), line
 *   spacing and the page's text colours;
 * - .haxcms-reading-page, the page behind it (usually the theme's main):
 *   gets the page colour and its texture.
 * Nothing changes until a reader picks something: every default is the
 * theme's own look.
 *
 * Ways to read sit in the same panel: bold word starts and read aloud
 * (reading-aids.js). Both mark the page's text with CSS custom highlights,
 * never by changing it, and are off in edit mode.
 *
 * The page colour is the reader's own: picking one never changes the site's
 * or the editor's dark mode (hax.darkMode). With none picked the page follows
 * that dark mode, and a page that matches it is the theme's own look
 * (haxtheweb/issues#3542 I2). Left and right arrow keys turn
 * pages, the same as the theme's previous and next buttons, unless focus is
 * in something that uses them.
 */
import { css, html, unsafeCSS } from "lit";
import { autorun, toJS } from "mobx";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { loadFontFamily } from "@haxtheweb/d-d-d/lib/fonts.js";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
import {
  readPreference,
  writePreference,
  PREFERENCE_EVENT,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { HAXCMSI18NMixin } from "./HAXCMSI18NMixin.js";
import {
  ReadAloud,
  blockIndexAt,
  canHighlight,
  canSpeak,
  markWordStarts,
  mediaName,
  readAloudBlocks,
  voicesFor,
} from "./reading-aids.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "../ui/haxcms-read-aloud-bar.js";
import { keepSharedStrings } from "./HAXCMSSharedStrings.js";

// space kept between the panel, its button and the window edge
const GAP = 8;
// read aloud's place in the shared voice command registry
const VOICE_FEATURE = "read-aloud";
// it listens above the goggles and Merlin while reading: what is said to
// a page being read is most likely about the reading
const VOICE_PRIORITY = 20;
/** the browser has speech recognition at all */
const canListen = () =>
  !!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition);

/** every reading setting as it starts: the theme's own look */
export const READING_DEFAULTS = Object.freeze({
  size: 1,
  font: "",
  width: "medium",
  spacing: "normal",
  page: "light",
  dim: 0,
  texture: false,
  textureStrength: 1,
  bionic: false,
  voiceRate: 1,
  voice: "",
  autoNext: false,
});
// read aloud speeds (1 is the voice's own)
const RATES = [0.75, 1, 1.25, 1.5];
// text size: a share of the theme's own sizes (four steps, 1 is the theme)
const SIZES = [0.9, 1, 1.1, 1.25];
// line width: the reading measure (medium is the theme's own)
const WIDTHS = {
  narrow: "calc(var(--ddd-content-width-sm) * 0.875)",
  wide: "var(--ddd-content-width-md)",
};
// line spacing (normal is the theme's own)
const SPACINGS = { relaxed: "1.95" };
// typefaces HAX serves itself (d-d-d lib/fonts)
const FONTS = {
  serif: '"Merriweather", Georgia, Cambria, "Times New Roman", serif',
  sans: '"Roboto", "Franklin Gothic Medium", Tahoma, sans-serif',
};
const PAGES = ["light", "paper", "sepia", "dark"];

/**
 * Each page's colours, AA with the texture at its strongest (tuned in
 * nu-hax tools/reader-grain-tuner). page, the two surfaces content cards sit
 * on, text, muted text and links; speck is the grain's most opaque speck at
 * strength 1, measured at 1x, 2x and 3x.
 */
export const READING_INK = {
  light: {
    page: "#ffffff",
    surfaces: ["#f7f8f8", "#e5e5e6"],
    text: "#0f1419",
    muted: "#50565c",
    link: "#0062a3",
    speck: 0.1373,
  },
  paper: {
    page: "#f8f5ec",
    surfaces: ["#f1ece0", "#ede6d8"],
    text: "#2f2a22",
    muted: "#645a4a",
    link: "#1d4f91",
    speck: 0.1725,
  },
  sepia: {
    page: "#f6efe1",
    surfaces: ["#efe6d3", "#ebe1cc"],
    text: "#3a2e20",
    muted: "#675642",
    link: "#0f5596",
    speck: 0.2,
  },
  dark: {
    page: "#16181d",
    surfaces: ["#1d2026", "#23262d"],
    text: "#e3e1dc",
    muted: "#a3a7ae",
    link: "#7cb4f0",
    speck: 0.1608,
  },
};

// Texture: a fine paper grain over any page colour, drawn by SVG noise (no
// image file), each page with its own: a cool grain on Light, neutral on
// Paper, warm on Sepia, light specks on Dark. Readers can make it fainter
// or stronger for their screen, up to the strength where every page still
// keeps AA contrast on the grain's worst pixel: 150% on the light pages,
// and Dark only fainter
const FILTERS = {
  light: {
    rgb: [0.235, 0.282, 0.349],
    alpha: 0.27,
    offset: -0.119,
    baseFrequency: 0.61,
    numOctaves: 3,
  },
  paper: {
    rgb: [0.302, 0.302, 0.302],
    alpha: 0.34,
    offset: -0.167,
    baseFrequency: 0.66,
    numOctaves: 4,
  },
  sepia: {
    rgb: [0.361, 0.302, 0.2],
    alpha: 0.34,
    offset: -0.115,
    baseFrequency: 0.75,
    numOctaves: 2,
  },
  dark: {
    rgb: [0.922, 0.902, 0.859],
    alpha: 0.32,
    offset: -0.16,
    baseFrequency: 0.88,
    numOctaves: 3,
  },
};
const STRENGTH_MIN = 0.25;
export const TEXTURE_STRENGTH_MAX = {
  light: 1.5,
  paper: 1.5,
  sepia: 1.5,
  dark: 1,
};
const grain = ({ rgb, alpha, offset, baseFrequency, numOctaves }) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>" +
      `<filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${baseFrequency}' numOctaves='${numOctaves}' seed='5' stitchTiles='stitch'/>` +
      `<feColorMatrix values='0 0 0 0 ${rgb[0]} 0 0 0 0 ${rgb[1]} 0 0 0 0 ${rgb[2]} ${alpha} 0 0 0 ${offset}'/></filter>` +
      "<rect width='100%' height='100%' filter='url(#g)'/></svg>",
  )}")`;

/** A page's texture strength, kept within its limits */
export const textureStrength = (page, strength = 1) =>
  Math.min(
    Math.max(Number(strength) || 1, STRENGTH_MIN),
    TEXTURE_STRENGTH_MAX[page] ?? 1,
  );

// strength scales the specks' opacity (alpha and offset together)
const textureCache = new Map();
/** The CSS background image of a page's grain */
export function textureFor(page, strength = 1) {
  const f = FILTERS[page];
  if (!f) {
    return "";
  }
  const m = textureStrength(page, strength);
  const key = `${page}:${m}`;
  if (!textureCache.has(key)) {
    textureCache.set(
      key,
      grain({
        ...f,
        alpha: +(f.alpha * m).toFixed(4),
        offset: +(f.offset * m).toFixed(4),
      }),
    );
  }
  return textureCache.get(key);
}

// Text dimming, for bright screens: the text mixed toward its page colour
// (in oklab, as color-mix does). The reader picks how far, as a share of
// the most each page allows: text, muted text and links each keep AA (4.5:1,
// with a little margin for rounding) on the grain's darkest (on Dark,
// lightest) speck at the texture's strength, and on the page's surfaces
const AA = 4.6;
const rgbOf = (h) =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const toLinear = (c) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const toGamma = (c) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
const luminance = (rgb) => {
  const [r, g, b] = rgb.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio of two [r, g, b] colours (0 to 1) */
export const contrastRatio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
function toOklab(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, toGamma(Math.max(0, c)))));
}
const dimCache = new Map();
/**
 * The most a page's text, muted text and links can each be mixed toward its
 * background (0 to 1) and keep AA, with or without its texture
 */
export function dimLimits(page, texture, strength) {
  const ink = READING_INK[page] || READING_INK.light;
  const speck = texture ? ink.speck * textureStrength(page, strength) : 0;
  const key = `${page}:${speck}`;
  if (!dimCache.has(key)) {
    const bg = rgbOf(ink.page);
    const bgLab = toOklab(bg);
    const specks = (FILTERS[page] || FILTERS.light).rgb;
    const behind = [
      bg.map((v, i) => v * (1 - speck) + specks[i] * speck),
      ...ink.surfaces.map(rgbOf),
    ];
    const keepsAA = (lab, d) => {
      const rgb = fromOklab(lab.map((v, i) => v * (1 - d) + bgLab[i] * d));
      return behind.every((b) => contrastRatio(rgb, b) >= AA);
    };
    const limit = (hex) => {
      const lab = toOklab(rgbOf(hex));
      let d = 0;
      while (d + 0.005 < 1 && keepsAA(lab, d + 0.005)) {
        d += 0.005;
      }
      return d;
    };
    dimCache.set(key, {
      text: limit(ink.text),
      muted: limit(ink.muted),
      link: limit(ink.link),
    });
  }
  return dimCache.get(key);
}
const share = (v) => Math.min(Math.max(Number(v) || 0, 0), 1);

// the page colour the site's own dark mode draws: the theme's own look
const sitePage = () => (toJS(store.darkMode) ? "dark" : "light");

/**
 * This reader's settings (with no page colour picked, "dark" when the site
 * is in dark mode)
 * @returns {object} READING_DEFAULTS' shape
 */
export function readingSettings() {
  const s = { ...READING_DEFAULTS };
  Object.keys(READING_DEFAULTS).forEach((k) => {
    const v = readPreference(`reading.${k}`, null);
    if (v !== null && typeof v === typeof READING_DEFAULTS[k]) {
      s[k] = v;
    }
  });
  const page = readPreference("reading.page", null);
  s.page = ["light", "paper", "sepia", "dark"].includes(page)
    ? page
    : sitePage();
  return s;
}

/**
 * The custom properties and attributes a set of settings puts on the theme
 * @param {object} s readingSettings()
 * @param {string} [site] the page the site's dark mode draws ("light" or
 *   "dark"): that one alone is the theme's own look
 * @returns {{vars: object, attrs: object}}
 */
export function readingStyle(s, site = sitePage()) {
  // the page's own colours are needed when it isn't the theme's light or
  // dark (as the site's dark mode draws it), or when dimming or texture are
  // measured against them
  const tuned = s.page !== site || s.dim > 0 || s.texture;
  const vars = {
    "--haxcms-reading-scale": s.size !== 1 ? String(SIZES[s.size] ?? 1) : "",
    "--haxcms-reading-font": FONTS[s.font] || "",
    "--haxcms-reading-measure": WIDTHS[s.width] || "",
    "--haxcms-reading-leading": SPACINGS[s.spacing] || "",
    "--haxcms-reading-texture": s.texture
      ? textureFor(s.page, s.textureStrength)
      : "",
    "--haxcms-reading-dim": "",
    "--haxcms-reading-dim-muted": "",
    "--haxcms-reading-dim-link": "",
  };
  const amount = share(s.dim);
  if (amount) {
    const limits = dimLimits(s.page, s.texture, s.textureStrength);
    const pct = (role) => `${(amount * limits[role] * 100).toFixed(1)}%`;
    vars["--haxcms-reading-dim"] = pct("text");
    vars["--haxcms-reading-dim-muted"] = pct("muted");
    vars["--haxcms-reading-dim-link"] = pct("link");
  }
  return {
    vars,
    attrs: {
      "reading-page": tuned ? s.page : "",
      "reading-scaled": !!vars["--haxcms-reading-scale"],
      "reading-font": !!vars["--haxcms-reading-font"],
      "reading-measure": !!vars["--haxcms-reading-measure"],
      "reading-leading": !!vars["--haxcms-reading-leading"],
    },
  };
}

// a page's colours as custom properties
const palette = (p) => {
  const ink = READING_INK[p];
  return `--haxcms-reading-bg: ${ink.page}; --haxcms-reading-surface: ${ink.surfaces[0]}; --haxcms-reading-ink: ${ink.text}; --haxcms-reading-muted-ink: ${ink.muted}; --haxcms-reading-link-ink: ${ink.link}; color-scheme: only ${p === "dark" ? "dark" : "light"};`;
};

// things a left or right arrow key belongs to while focus is in them
const KEEPS_ARROWS =
  "input, textarea, select, button, simple-fields-field, [contenteditable], [role='slider'], [role='tab'], [role='tablist'], [role='listbox'], [role='menu'], [role='menubar'], [role='radiogroup'], [role='grid'], [role='tree'], video, audio, iframe";

/**
 * HAXCMSReadingSettingsMixin: a "Reading preferences" (Aa) button and panel for a
 * theme (this.ReadingSettingsButton()), see the top of this file.
 */
const HAXCMSReadingSettingsMixin = function (SuperClass) {
  return class extends HAXCMSI18NMixin(SuperClass) {
    constructor() {
      super();
      this.showReadingSettings = false;
      this._reading = { ...READING_DEFAULTS };
      // a theme can show the button in two places (a top bar, and a
      // phone's bottom tray): each has its own panel; one opens at a time
      this.__readingPlaces = {};
      this.__readingAt = "";
      this.__readingClosedAt = 0;
      this.__readingReposition = this.__readingReposition.bind(this);
      this.__readingOutside = this.__readingOutside.bind(this);
      this.__readingKeys = this.__readingKeys.bind(this);
      this.__readingMark = this.__readingMark.bind(this);
      this.__readAloudJump = this.__readAloudJump.bind(this);
      this.__readingVoicesChanged = this.__readingVoicesChanged.bind(this);
      this._readingVoices = [];
      this._readAloudState = "idle";
      this.__readAloudBar = null;
      // the page read aloud is going on to: { id, title }, from leaving the
      // page until the next one's content is in
      this.__readAloudFollow = null;
      this.__readAloudFollowTimer = null;
      this.__readAloudArrived = this.__readAloudArrived.bind(this);
      // voice control for read aloud: off until the reader turns it on
      this._readAloudVoice = false;
      this.__readAloudVoiceAsking = false;
      this.__readAloudVoiceNote = "";
      this.__readAloudQuestion = "";
      this.__readAloudHeardText = "";
      this.__readAloudHal = null;
      this.__readAloudRegistry = null;
      this.__readAloudVoicePhrases = new Set();
      this.__readAloudVoiceStarting = false;
      this.__readAloudWake = (say) => say;
      this.__readAloudConsent = this.__readAloudConsent.bind(this);
      this.__readAloudHeard = this.__readAloudHeard.bind(this);
      this.__readAloudHalState = this.__readAloudHalState.bind(this);
      this.__readAloud = new ReadAloud(
        (state) => {
          this._readAloudState = state;
          this.__readAloudVoiceState(state);
          this.__readAloudBarSync();
          if (state === "media") {
            this.__readAloudAtMedia();
          } else if (state === "ended") {
            this.__readAloudAtEnd();
          }
        },
        () => this.__readAloudBarSync(),
      );
      this.__readAloud.holdAtEnd = true;
      this.__readingChanged = (e) => {
        const key = e && e.detail && e.detail.key;
        if (key && (key.indexOf("reading.") === 0 || key === "hax.darkMode")) {
          this._applyReading();
        }
      };
      Object.assign(this.t, {
        readingTextSettings: "Reading preferences",
        readingSize: "Text size",
        readingSizeStep: "Size {n} of 4",
        readingTypeface: "Typeface",
        readingSerif: "Serif",
        readingSans: "Sans",
        readingLineWidth: "Line width",
        readingNarrow: "Narrow",
        readingMedium: "Medium",
        readingWide: "Wide",
        readingLineSpacing: "Line spacing",
        readingNormal: "Normal",
        readingRelaxed: "Relaxed",
        readingPage: "Page",
        readingLight: "Light",
        readingPaper: "Paper",
        readingSepia: "Sepia",
        readingDark: "Dark",
        readingDimming: "Text dimming",
        readingOff: "Off",
        readingDimmingHint:
          "Softens text and links toward the page color, for bright screens. At most they keep AA contrast.",
        readingTexture: "Texture",
        readingTextureStrength: "Texture strength",
        readingTextureDarkHint:
          "On Dark it can only be fainter, so text keeps its contrast.",
        readingWays: "Ways to read",
        readingBold: "Bold word starts",
        readingBoldHint:
          "Bolds the start of each word to lead your eyes along the line.",
        readingAloud: "Read aloud",
        readingPlay: "Play",
        readingPause: "Pause",
        readingResume: "Resume",
        readingStop: "Stop",
        readingSpeed: "Speed",
        readingSpeedStep: "{rate} times speed",
        readingAloudHint:
          "Uses your device's own voices. Select some text first to start there; while it reads, click a paragraph to jump to it, or use the bar along the bottom to go back, pause, go on or stop. At a video or audio clip it stops so you can play it or skip it. At the end of a page it offers the next one, or goes on by itself if you choose.",
        readingVoice: "Voice",
        readingVoiceDevice: "Device default",
        readingAloudVideo: "Video: {name}",
        readingAloudAudio: "Audio: {name}",
        readingAtVideo: "Stopped at a video: {name}",
        readingAtAudio: "Stopped at audio: {name}",
        readingAtMediaNoName: "Stopped at a video or audio clip",
        readingPlayVideo: "Play it",
        readingSkipMedia: "Skip it",
        readingCarryOn: "Carry on reading",
        readingPauseMedia: "Pause it",
        readingBack: "Back",
        readingNext: "Next",
        readingBarCount: "{index} of {count}",
        readingAutoNext: "Keep going to the next page",
        readingNextPage: "Next page",
        readingEndOfPage: "End of page. Next: {title}",
        readingTurning: "Going on to: {title}",
        readingHint:
          "Turn pages with ← and →. Settings are remembered on this device.",
        readingVoiceControl: "Voice control",
        readingAskVideo: "Would you like to watch the video?",
        readingAskAudio: "Would you like to listen to the audio?",
        readingHeard: "Heard: “{said}”",
        readingVoiceBlocked:
          "The microphone is blocked for this site, so voice control is off.",
        readingVoiceUnavailable: "Voice control doesn't work in this browser.",
        readingVoiceStaysOff: "Voice control stays off.",
        readingSayYes: "yes",
        readingSayNo: "no",
        readingSaySlower: "slower",
        readingSayFaster: "faster",
        readingSayFromHere: "read from here",
      });
      if (!this.t.close) {
        this.t.close = "Close";
      }
      keepSharedStrings(this);
    }

    static get properties() {
      return {
        ...(super.properties || {}),
        showReadingSettings: { type: Boolean },
        _reading: { type: Object, state: true },
        _readAloudState: { type: String, state: true },
        _readAloudVoice: { type: Boolean, state: true },
        _readingVoices: { type: Array, state: true },
      };
    }

    connectedCallback() {
      super.connectedCallback();
      // while reading aloud, a click on a paragraph jumps there
      this.addEventListener("click", this.__readAloudJump);
      if (canSpeak()) {
        globalThis.speechSynthesis.addEventListener(
          "voiceschanged",
          this.__readingVoicesChanged,
        );
        this.__readingVoicesChanged();
      }
      globalThis.addEventListener(PREFERENCE_EVENT, this.__readingChanged);
      // the next page's content is in: read aloud carries on there
      globalThis.addEventListener(
        "json-outline-schema-active-body-changed",
        this.__readAloudArrived,
      );
      globalThis.addEventListener("keydown", this.__readingKeys);
      // the site's dark mode is the Dark page
      this.__readingDark = autorun(() => {
        toJS(store.darkMode);
        Promise.resolve().then(() => this._applyReading());
      });
      // another page or edit mode: read aloud stops, word starts are marked
      // again (and never while editing)
      this.__readingPageChange = autorun(() => {
        toJS(store.activeId);
        toJS(store.editMode);
        this.__readAloud.stop();
        this.__readingMarkSoon();
      });
      // the page's content changed under the marks
      if (typeof globalThis.MutationObserver === "function") {
        this.__readingObserver = new globalThis.MutationObserver(
          () => this._reading.bionic && this.__readingMarkSoon(),
        );
        this.__readingObserver.observe(this, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      }
    }

    disconnectedCallback() {
      this.removeEventListener("click", this.__readAloudJump);
      if (canSpeak()) {
        globalThis.speechSynthesis.removeEventListener(
          "voiceschanged",
          this.__readingVoicesChanged,
        );
      }
      globalThis.removeEventListener(PREFERENCE_EVENT, this.__readingChanged);
      globalThis.removeEventListener(
        "json-outline-schema-active-body-changed",
        this.__readAloudArrived,
      );
      this.__readAloudFollow = null;
      clearTimeout(this.__readAloudFollowTimer);
      globalThis.removeEventListener("keydown", this.__readingKeys);
      if (this.__readingDark) {
        this.__readingDark();
        this.__readingDark = null;
      }
      if (this.__readingPageChange) {
        this.__readingPageChange();
        this.__readingPageChange = null;
      }
      if (this.__readingObserver) {
        this.__readingObserver.disconnect();
        this.__readingObserver = null;
      }
      clearTimeout(this.__readingMarkTimer);
      this.__readAloud.stop();
      this.__readAloudVoiceOff();
      markWordStarts([]);
      this.__readingListen(false);
      super.disconnectedCallback();
    }

    /** read the settings again and put them on the theme */
    _applyReading() {
      const s = readingSettings();
      this._reading = s;
      if (s.font === "serif") {
        loadFontFamily("Merriweather");
      }
      this.__readingMarkSoon();
      const { vars, attrs } = readingStyle(s);
      Object.entries(vars).forEach(([name, value]) => {
        if (value) {
          this.style.setProperty(name, value);
        } else {
          this.style.removeProperty(name);
        }
      });
      Object.entries(attrs).forEach(([name, value]) => {
        if (value === true) {
          this.setAttribute(name, "");
        } else if (value) {
          this.setAttribute(name, value);
        } else {
          this.removeAttribute(name);
        }
      });
    }

    /**
     * Change one reading setting. The page colour is the reader's alone: it
     * never turns the site's (and the editor's) dark mode on or off, and one
     * matching that dark mode is the theme's own look, so it is not kept.
     */
    setReadingSetting(key, value) {
      if (key === "page") {
        writePreference(
          "reading.page",
          value === sitePage() ? undefined : value,
        );
      } else {
        writePreference(
          `reading.${key}`,
          value === READING_DEFAULTS[key] ? undefined : value,
        );
      }
      this._applyReading();
      if (key === "voiceRate") {
        this.__readAloud.setRate(this._reading.voiceRate);
      }
      if (key === "voice") {
        this.__readAloud.setVoice(this._readingVoice());
      }
    }

    // ---------- ways to read ----------
    /** the page's content: what the theme slots into .ddd-reading */
    _readingContent() {
      const root = this.shadowRoot;
      if (!root) {
        return [];
      }
      return [...root.querySelectorAll(".ddd-reading slot")].flatMap((slot) =>
        slot.assignedElements({ flatten: true }),
      );
    }
    // marks follow the content, so wait for it to settle
    __readingMarkSoon() {
      clearTimeout(this.__readingMarkTimer);
      this.__readingMarkTimer = setTimeout(this.__readingMark, 150);
    }
    __readingMark() {
      const on =
        this._reading.bionic && !this.editMode && !toJS(store.editMode);
      markWordStarts(on ? this._readingContent() : []);
    }

    // the device's voices, for the page's language
    __readingVoicesChanged() {
      const lang =
        (globalThis.document && globalThis.document.documentElement.lang) || "";
      this._readingVoices = voicesFor(
        globalThis.speechSynthesis.getVoices(),
        lang,
      );
    }
    /** the chosen voice, if the device still has it */
    _readingVoice() {
      const uri = this._reading.voice;
      return (
        (uri &&
          globalThis.speechSynthesis
            .getVoices()
            .find((v) => v.voiceURI === uri)) ||
        null
      );
    }

    /**
     * Read the page aloud at the reader's speed and voice: from the
     * paragraph holding a selection in the page, else from the top
     */
    readAloudStart(fromTop = false) {
      const blocks = readAloudBlocks(this._readingContent(), {
        video: this.t.readingAloudVideo,
        audio: this.t.readingAloudAudio,
      });
      const sel = globalThis.getSelection ? globalThis.getSelection() : null;
      const node =
        !fromTop &&
        sel &&
        sel.rangeCount &&
        !sel.isCollapsed &&
        this.contains(sel.anchorNode)
          ? sel.anchorNode
          : null;
      this.__readAloud.start(
        blocks,
        this._reading.voiceRate,
        node ? blockIndexAt(blocks, node) : 0,
        this._readingVoice(),
      );
    }
    // reading stopped at a video or audio: focus goes to Play it, in the Aa
    // panel when it's open, else in the bar along the bottom
    async __readAloudAtMedia() {
      const panel = this.__readingPanel();
      const play =
        panel && panel.hasAttribute("data-open")
          ? panel.querySelector(
              '[data-testid="reading-settings-aloud-media-play"]',
            )
          : null;
      if (!play) {
        if (this.__readAloudBar) {
          this.__readAloudBar.focusMain();
        }
        return;
      }
      // the panel can take a frame or two to show the button, and a hidden
      // button can't take focus
      for (
        let frame = 0;
        frame < 30 && getComputedStyle(play).visibility !== "visible";
        frame++
      ) {
        await new Promise((ready) => requestAnimationFrame(ready));
      }
      play.focus();
    }

    // the slim player along the bottom while reading aloud: put on the page
    // when reading starts, kept in step, taken away when it stops
    __readAloudBarSync() {
      const state = this.__readAloud.state;
      const doc = globalThis.document;
      const follow = this.__readAloudFollow;
      if (state === "idle" && follow && this.__readAloudBar) {
        // between pages: the bar stays, saying where reading goes next
        this.__readAloudBarVoice(this.__readAloudBar);
        Object.assign(this.__readAloudBar, {
          state: "turning",
          index: -1,
          count: 0,
          text: this.t.readingTurning.replace("{title}", follow.title),
          status: this.t.readingTurning.replace("{title}", follow.title),
          autoNext: this._reading.autoNext,
        });
        return;
      }
      if (state === "idle") {
        if (this.__readAloudBar) {
          this.__readAloudBar.remove();
          this.__readAloudBar = null;
        }
        return;
      }
      if (!this.__readAloudBar) {
        this.__readAloudBar = doc.createElement("haxcms-read-aloud-bar");
        this.__readAloudBar.reader = this;
        doc.body.appendChild(this.__readAloudBar);
      }
      const bar = this.__readAloudBar;
      const blocks = this.__readAloud.blocks;
      const block = blocks[this.__readAloud.index];
      this.__readAloudBarVoice(bar);
      bar.t = this.t;
      bar.state = state;
      bar.index = this.__readAloud.index;
      bar.count = blocks.length;
      bar.autoNext = this._reading.autoNext;
      if (state === "ended") {
        const next = this._readingNextItem();
        const text = next
          ? this.t.readingEndOfPage.replace("{title}", next.title)
          : "";
        bar.text = text;
        bar.status = text;
        return;
      }
      const question = state === "media" ? this.__readAloudQuestion : "";
      bar.text = question || (block ? block.text.slice(0, 200) : "");
      bar.status = [this._readAloudMediaText(), question]
        .filter(Boolean)
        .join(" ");
    }
    // the bar's voice control: whether it can listen, is listening, is
    // asking for consent, and what it last heard
    __readAloudBarVoice(bar) {
      bar.canVoice = canListen();
      bar.voice = this._readAloudVoice;
      bar.voiceAsking = this.__readAloudVoiceAsking;
      bar.voiceNote = this.__readAloudVoiceNote;
      bar.heard = this.__readAloudHeardText;
    }

    // the page after this one in the site's order, or null
    _readingNextItem() {
      const items = store.routerManifest && store.routerManifest.items;
      const index = toJS(store.activeRouterManifestIndex);
      if (!items || typeof index !== "number" || index < 0) {
        return null;
      }
      const next = items[index + 1];
      return next && next.slug ? next : null;
    }

    // a link, so the site's router takes it (and Back works)
    __readingGo(item) {
      const a = globalThis.document.createElement("a");
      a.href = item.slug;
      a.hidden = true;
      this.shadowRoot.appendChild(a);
      a.click();
      a.remove();
    }

    // read to the end of the page: offer the next page, or go on to it by
    // itself when the reader chose to keep going; the last page just stops
    __readAloudAtEnd() {
      const next = this._readingNextItem();
      if (!next || this.editMode || toJS(store.editMode)) {
        this.__readAloud.stop();
        return;
      }
      if (this._reading.autoNext) {
        this.readAloudNextPage();
      } else if (this.__readAloudBar) {
        this.__readAloudBar.focusMain();
      }
    }

    /** go on to the next page and keep reading aloud there, from the top */
    readAloudNextPage() {
      const next = this._readingNextItem();
      if (!next) {
        this.__readAloud.stop();
        return;
      }
      this.__readAloudFollow = { id: next.id, title: next.title || "" };
      clearTimeout(this.__readAloudFollowTimer);
      // a page that never arrives (an error, a slow network): let go
      this.__readAloudFollowTimer = setTimeout(() => {
        this.__readAloudFollow = null;
        if (this.__readAloud.state === "idle") {
          this.__readAloudVoiceOff();
        }
        this.__readAloudBarSync();
      }, 10000);
      this.__readingGo(next);
    }

    // a page's content went in: when it's the page read aloud was going on
    // to, start reading it from the top
    __readAloudArrived() {
      const follow = this.__readAloudFollow;
      if (!follow || toJS(store.activeId) !== follow.id) {
        return;
      }
      this.__readAloudFollow = null;
      clearTimeout(this.__readAloudFollowTimer);
      // the content's elements upgrade and lay out first
      requestAnimationFrame(() => {
        if (this.isConnected && !this.editMode && !toJS(store.editMode)) {
          this.readAloudStart(true);
        }
        this.__readAloudBarSync();
      });
    }
    readAloudPlayMedia() {
      this.__readAloud.playMedia();
    }
    readAloudCarryOn() {
      this.__readAloud.carryOn();
    }
    // what reading stopped at, said in words
    _readAloudMediaText() {
      const el = this.__readAloud.media;
      if (!el) {
        return "";
      }
      const name = mediaName(el);
      if (!name) {
        return this.t.readingAtMediaNoName;
      }
      const audio = /^(audio|audio-player)$/i.test(el.tagName);
      return (audio ? this.t.readingAtAudio : this.t.readingAtVideo).replace(
        "{name}",
        name,
      );
    }

    // a click on the page's text while reading: go on from that paragraph.
    // Links, controls and anything interactive keep their own click.
    __readAloudJump(e) {
      if (this.__readAloud.state === "idle") {
        return;
      }
      const target = e.composedPath()[0];
      if (
        !target ||
        !target.nodeType ||
        !this.contains(target) ||
        (target.closest &&
          target.closest(
            "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [contenteditable], video-player, audio-player, media-playlist, video, audio",
          ))
      ) {
        return;
      }
      const blocks = this.__readAloud.blocks;
      const i = blocks.findIndex(
        (b) => !b.media && (b.el === target || b.el.contains(target)),
      );
      if (i !== -1 && i !== this.__readAloud.index) {
        this.__readAloud.jumpTo(i);
      }
    }
    readAloudPause() {
      this.__readAloud.pause();
    }
    readAloudResume() {
      this.__readAloud.resume();
    }
    readAloudStop() {
      this.__readAloudFollow = null;
      clearTimeout(this.__readAloudFollowTimer);
      this.__readAloud.stop();
      this.__readAloudBarSync();
    }
    /** keep going to the next page at the end of each one, or not */
    readAloudSetAutoNext(on) {
      if (!!on !== this._reading.autoNext) {
        this.setReadingSetting("autoNext", !!on);
      }
      this.__readAloudBarSync();
    }
    readAloudNext() {
      this.__readAloud.next();
    }
    readAloudPrevious() {
      this.__readAloud.previous();
    }
    readAloudHoldMedia() {
      this.__readAloud.holdMedia();
    }

    // ---------- voice control for read aloud ----------
    // Listening goes through hal-9000 and the shared voice command registry
    // (@haxtheweb/voice-commands), behind the same speech consent as Merlin
    // and the goggles. Off until the reader turns it on; it never starts
    // because reading started, and it ends when reading stops. Every
    // command is also a button: in the bar, or Speed in the Aa panel, or a
    // click on a paragraph for "read from here".

    /** turn voice control for read aloud on, or off */
    async readAloudToggleVoice() {
      if (this._readAloudVoice || this.__readAloudVoiceAsking) {
        this.__readAloudVoiceOff();
        return;
      }
      if (this.__readAloudVoiceStarting) {
        return;
      }
      this.__readAloudVoiceStarting = true;
      try {
        await this.__readAloudVoiceOn();
      } finally {
        this.__readAloudVoiceStarting = false;
      }
    }
    async __readAloudVoiceOn() {
      if (this.__readAloud.state === "idle" || !canListen()) {
        return;
      }
      this.__readAloudVoiceNote = "";
      await import("@haxtheweb/hal-9000/hal-9000.js");
      const hal =
        globalThis.Hal9000 && globalThis.Hal9000.requestAvailability
          ? globalThis.Hal9000.requestAvailability()
          : null;
      if (!hal || hal.canListen === false) {
        this.__readAloudVoiceNote = this.t.readingVoiceUnavailable;
        this.__readAloudBarSync();
        return;
      }
      if (await hal.needsSpeechConsent()) {
        // the consent panel shows in the bar; listening starts once allowed
        await import("@haxtheweb/hax-consent-gate/hax-consent-gate.js");
        this.__readAloudVoiceAsking = true;
        globalThis.addEventListener(
          "hax-consent-changed",
          this.__readAloudConsent,
        );
        this.__readAloudBarSync();
        return;
      }
      // reading may have stopped while it loaded
      if (this.__readAloud.state === "idle") {
        return;
      }
      const { voiceCommands, wakePhrase } =
        await import("@haxtheweb/voice-commands/lib/voice-command-registry.js");
      this.__readAloudRegistry = voiceCommands;
      this.__readAloudWake = wakePhrase;
      this.__readAloudHal = hal;
      hal.addEventListener("hal-9000-matched", this.__readAloudHeard);
      hal.addEventListener(
        "hal-9000-listening-state",
        this.__readAloudHalState,
      );
      // what read aloud says is not a command
      this.__readAloud.onSay = (text, speaking) =>
        hal.noteSpoken(text, speaking);
      this._readAloudVoice = true;
      this.__readAloudVoiceCommands();
      voiceCommands.want(VOICE_FEATURE, true);
      if (this.__readAloud.state === "media") {
        this.__readAloudAsk();
      }
      this.__readAloudBarSync();
    }
    __readAloudVoiceOff(note = "") {
      globalThis.removeEventListener(
        "hax-consent-changed",
        this.__readAloudConsent,
      );
      const hal = this.__readAloudHal;
      if (hal) {
        hal.removeEventListener("hal-9000-matched", this.__readAloudHeard);
        hal.removeEventListener(
          "hal-9000-listening-state",
          this.__readAloudHalState,
        );
        hal.noteSpoken("", false);
      }
      if (this.__readAloudRegistry) {
        this.__readAloudRegistry.unregister(VOICE_FEATURE);
      }
      this.__readAloud.onSay = () => {};
      this.__readAloudHal = null;
      this.__readAloudRegistry = null;
      this.__readAloudVoicePhrases = new Set();
      this.__readAloudVoiceAsking = false;
      this.__readAloudQuestion = "";
      this.__readAloudHeardText = "";
      this.__readAloudVoiceNote = note;
      this._readAloudVoice = false;
      this.__readAloudBarSync();
    }
    /** the consent panel in the bar was answered */
    __readAloudConsent(e) {
      const d = (e && e.detail) || {};
      if (!this.__readAloudVoiceAsking || d.service !== "speech") {
        return;
      }
      this.__readAloudVoiceAsking = false;
      globalThis.removeEventListener(
        "hax-consent-changed",
        this.__readAloudConsent,
      );
      if (d.value === "allow") {
        this.__readAloudVoiceOn();
      } else {
        this.__readAloudVoiceOff(this.t.readingVoiceStaysOff);
      }
    }
    /** the microphone was blocked, or speech can't work here */
    __readAloudHalState(e) {
      const state = e && e.detail && e.detail.state;
      if (state === "blocked") {
        this.__readAloudVoiceOff(this.t.readingVoiceBlocked);
      } else if (state === "unavailable") {
        this.__readAloudVoiceOff(this.t.readingVoiceUnavailable);
      }
    }
    /** one of read aloud's commands was heard: show what was said */
    __readAloudHeard(e) {
      const d = (e && e.detail) || {};
      if (!this.__readAloudVoicePhrases.has(d.phrase)) {
        return;
      }
      this.__readAloudHeardText = this.t.readingHeard.replace(
        "{said}",
        d.transcript || "",
      );
      this.__readAloudBarSync();
    }
    // reading moved on: the commands that apply now, and the question at a
    // video or audio clip
    __readAloudVoiceState(state) {
      if (!this._readAloudVoice && !this.__readAloudVoiceAsking) {
        return;
      }
      if (state === "idle" && !this.__readAloudFollow) {
        this.__readAloudVoiceOff();
        return;
      }
      if (!this._readAloudVoice) {
        return;
      }
      if (state !== "media") {
        this.__readAloudQuestion = "";
      }
      this.__readAloudVoiceCommands();
      if (state === "media") {
        this.__readAloudAsk();
      }
    }
    /**
     * At a clip: ask out loud whether to play it, and wait for the answer
     * (yes plays it, no or skip goes on reading). It waits as long as it
     * takes; Play it and Skip it in the bar answer it too.
     */
    __readAloudAsk() {
      const el = this.__readAloud.media;
      const hal = this.__readAloudHal;
      if (!el || !hal) {
        return;
      }
      const audio = /^(audio|audio-player)$/i.test(el.tagName);
      const question = audio ? this.t.readingAskAudio : this.t.readingAskVideo;
      this.__readAloudQuestion = question;
      // the bar shows the question; no toast on top of it. hal-9000 knows
      // its own voice, so the question is never taken for an answer
      const toast = hal.toast;
      hal.toast = false;
      hal.speak(question, false, true);
      hal.toast = toast;
    }
    /** read aloud's commands for the state reading is in */
    __readAloudVoiceCommands() {
      const registry = this.__readAloudRegistry;
      if (!registry) {
        return;
      }
      const t = this.t;
      const lower = (...says) =>
        says
          .filter((x) => typeof x === "string" && x.trim())
          .map((x) => x.toLocaleLowerCase());
      const cmd = (id, say, run, label) => ({
        id: id,
        say: lower(...say),
        run: run,
        label: label || "",
      });
      const stop = cmd(
        "stop",
        ["stop", "stop reading", "stop read aloud", t.readingStop],
        () => this.readAloudStop(),
        t.readingStop,
      );
      const back = cmd(
        "back",
        ["back", "go back", "previous", "last one", t.readingBack],
        () => this.readAloudPrevious(),
        t.readingBack,
      );
      const reading = [
        cmd(
          "next",
          ["next", "skip", "skip ahead", "next one", t.readingNext],
          () => this.readAloudNext(),
          t.readingNext,
        ),
        back,
        cmd(
          "slower",
          ["slower", "slow down", "a bit slower", t.readingSaySlower],
          () => this.readAloudSlower(),
          t.readingSpeed,
        ),
        cmd(
          "faster",
          ["faster", "speed up", "a bit faster", t.readingSayFaster],
          () => this.readAloudFaster(),
          t.readingSpeed,
        ),
        cmd(
          "fromHere",
          ["read from here", "start here", "from here", t.readingSayFromHere],
          () => this.readAloudFromHere(),
        ),
        stop,
      ];
      let commands = [];
      switch (this.__readAloud.state) {
        case "playing":
          commands = [
            cmd(
              "pause",
              ["pause", "hold on", "wait", t.readingPause],
              () => this.readAloudPause(),
              t.readingPause,
            ),
            ...reading,
          ];
          break;
        case "paused":
          commands = [
            cmd(
              "resume",
              [
                "resume",
                "continue",
                "keep going",
                "keep reading",
                "go on",
                "play",
                t.readingResume,
                t.readingPlay,
              ],
              () => this.readAloudResume(),
              t.readingResume,
            ),
            ...reading,
          ];
          break;
        case "media":
          commands = [
            cmd(
              "yes",
              [
                "yes",
                "yeah",
                "yep",
                "sure",
                "yes please",
                "play (it)",
                "watch (it)",
                "listen (to it)",
                t.readingSayYes,
                t.readingPlayVideo,
              ],
              () => this.readAloudPlayMedia(),
              t.readingPlayVideo,
            ),
            cmd(
              "no",
              [
                "no",
                "nope",
                "no thanks",
                "not now",
                "skip (it)",
                "keep reading",
                t.readingSayNo,
                t.readingSkipMedia,
              ],
              () => this.readAloudCarryOn(),
              t.readingSkipMedia,
            ),
            back,
            stop,
          ];
          break;
        case "watching":
          commands = [
            cmd(
              "holdMedia",
              ["pause (it)", "pause the video", "hold on", t.readingPauseMedia],
              () => this.readAloudHoldMedia(),
              t.readingPauseMedia,
            ),
            cmd(
              "carryOn",
              [
                "carry on (reading)",
                "keep reading",
                "skip (it)",
                "next",
                t.readingCarryOn,
              ],
              () => this.readAloudCarryOn(),
              t.readingCarryOn,
            ),
            stop,
          ];
          break;
        case "ended":
          commands = [
            cmd(
              "nextPage",
              [
                "next page",
                "yes",
                "keep going",
                "go on",
                t.readingSayYes,
                t.readingNextPage,
              ],
              () => this.readAloudNextPage(),
              t.readingNextPage,
            ),
            back,
            cmd("no", ["no", "no thanks", t.readingSayNo], () =>
              this.readAloudStop(),
            ),
            stop,
          ];
          break;
        default:
          // between pages: it can still be stopped
          commands = [stop];
      }
      registry.register(VOICE_FEATURE, {
        wake: true,
        priority: VOICE_PRIORITY,
        commands: commands,
        phrases: commands.map((c) => c.say[0]),
      });
      // the phrases that are read aloud's own, as hal-9000 reports them
      this.__readAloudVoicePhrases = new Set(
        commands.flatMap((c) => c.say.map((say) => this.__readAloudWake(say))),
      );
    }
    /** read a little slower, or faster: the next speed in the Aa panel */
    readAloudSlower() {
      this.__readAloudStepRate(-1);
    }
    readAloudFaster() {
      this.__readAloudStepRate(1);
    }
    __readAloudStepRate(step) {
      const rate = this._reading.voiceRate;
      let at = 0;
      RATES.forEach((r, i) => {
        if (Math.abs(r - rate) < Math.abs(RATES[at] - rate)) {
          at = i;
        }
      });
      const next = RATES[Math.min(Math.max(at + step, 0), RATES.length - 1)];
      if (next !== rate) {
        this.setReadingSetting("voiceRate", next);
      }
    }
    /**
     * Go on reading from here: the paragraph holding a selection in the
     * page, else the first one in view
     */
    readAloudFromHere() {
      const blocks = this.__readAloud.blocks;
      if (!blocks.length) {
        return;
      }
      const sel = globalThis.getSelection ? globalThis.getSelection() : null;
      let i = -1;
      if (
        sel &&
        sel.rangeCount &&
        !sel.isCollapsed &&
        this.contains(sel.anchorNode)
      ) {
        i = blockIndexAt(blocks, sel.anchorNode);
      } else {
        const vh = globalThis.innerHeight || 0;
        i = blocks.findIndex((b) => {
          const r = b.el.getBoundingClientRect();
          return !b.media && r.bottom > 0 && r.top < vh;
        });
      }
      if (i !== -1) {
        this.__readAloud.jumpTo(i);
      }
    }

    _renderWaysToRead() {
      const speak = canSpeak();
      const mark = canHighlight();
      if (!speak && !mark) {
        return "";
      }
      const s = this._reading;
      const state = this._readAloudState;
      const btn = (icon, label, onClick, testid) =>
        html`<button
          type="button"
          class="reading-action"
          data-testid="${testid}"
          @click="${onClick}"
        >
          <simple-icon-lite icon="${icon}" aria-hidden="true"></simple-icon-lite
          >${label}
        </button>`;
      return html`<div
        class="reading-ways"
        role="group"
        aria-labelledby="reading-lbl-ways"
      >
        <span class="reading-group-title" id="reading-lbl-ways"
          >${this.t.readingWays}</span
        >
        ${
          mark
            ? html`<div class="reading-setting reading-row">
                  <span class="reading-label" id="reading-lbl-bionic"
                    >${this.t.readingBold}</span
                  >
                  <button
                    type="button"
                    class="reading-switch"
                    role="switch"
                    data-testid="reading-settings-bold"
                    aria-checked="${s.bionic ? "true" : "false"}"
                    aria-labelledby="reading-lbl-bionic"
                    aria-describedby="reading-bionic-hint"
                    @click="${() => this.setReadingSetting("bionic", !s.bionic)}"
                  >
                    <span class="knob"></span>
                  </button>
                </div>
                <span class="reading-hint" id="reading-bionic-hint"
                  >${this.t.readingBoldHint}</span
                >`
            : ""
        }
        ${
          speak
            ? html`<div class="reading-setting">
                  <span class="reading-label" id="reading-lbl-aloud"
                    >${this.t.readingAloud}</span
                  >
                  <div
                    class="reading-actions"
                    role="group"
                    aria-labelledby="reading-lbl-aloud"
                  >
                    ${
                      state === "idle"
                        ? btn(
                            "av:play-arrow",
                            this.t.readingPlay,
                            () => this.readAloudStart(),
                            "reading-settings-aloud-play",
                          )
                        : state === "playing"
                          ? btn(
                              "av:pause",
                              this.t.readingPause,
                              () => this.readAloudPause(),
                              "reading-settings-aloud-pause",
                            )
                          : state === "media"
                            ? html`${btn(
                                "av:play-circle-outline",
                                this.t.readingPlayVideo,
                                () => this.readAloudPlayMedia(),
                                "reading-settings-aloud-media-play",
                              )}${btn(
                                "av:skip-next",
                                this.t.readingSkipMedia,
                                () => this.readAloudCarryOn(),
                                "reading-settings-aloud-media-skip",
                              )}`
                            : state === "watching"
                              ? btn(
                                  "av:play-arrow",
                                  this.t.readingCarryOn,
                                  () => this.readAloudCarryOn(),
                                  "reading-settings-aloud-carry-on",
                                )
                              : state === "ended"
                                ? btn(
                                    "icons:arrow-forward",
                                    this.t.readingNextPage,
                                    () => this.readAloudNextPage(),
                                    "reading-settings-aloud-next-page",
                                  )
                                : btn(
                                    "av:play-arrow",
                                    this.t.readingResume,
                                    () => this.readAloudResume(),
                                    "reading-settings-aloud-resume",
                                  )
                    }
                    ${
                      state === "idle"
                        ? ""
                        : btn(
                            "av:stop",
                            this.t.readingStop,
                            () => this.readAloudStop(),
                            "reading-settings-aloud-stop",
                          )
                    }
                  </div>
                  <p class="reading-aloud-status" role="status">
                    ${
                      state === "media" || state === "watching"
                        ? this._readAloudMediaText()
                        : ""
                    }
                  </p>
                  <simple-fields-field
                    class="reading-auto-next"
                    type="checkbox"
                    data-testid="reading-settings-auto-next"
                    label="${this.t.readingAutoNext}"
                    .value="${s.autoNext}"
                    @value-changed="${(e) =>
                      this.readAloudSetAutoNext(e.detail && e.detail.value)}"
                  ></simple-fields-field>
                </div>
                ${this._readingSeg(
                  this.t.readingSpeed,
                  "voiceRate",
                  RATES.map((r) => [
                    r,
                    `${r}×`,
                    "",
                    this.t.readingSpeedStep.replace("{rate}", r),
                  ]),
                )}
                ${this._renderReadingVoice()}
                <span class="reading-hint">${this.t.readingAloudHint}</span>`
            : ""
        }
      </div>`;
    }

    // the voice: a simple-fields select of the device's voices for the
    // page's language, "Device default" first
    _renderReadingVoice() {
      const voices = this._readingVoices || [];
      if (!voices.length) {
        return "";
      }
      const options = { "": this.t.readingVoiceDevice };
      voices.forEach((v) => {
        options[v.voiceURI] = `${v.name} (${v.lang})`;
      });
      const current = options[this._reading.voice] ? this._reading.voice : "";
      return html`<div class="reading-setting">
        <simple-fields-field
          class="reading-voice"
          type="select"
          data-testid="reading-settings-voice"
          label="${this.t.readingVoice}"
          .itemsList="${Object.entries(options).map(([value, text]) => ({
            value,
            text,
          }))}"
          .value="${current}"
          @value-changed="${(e) => {
            const v = e.detail ? e.detail.value : null;
            // it also reports the value it was drawn with
            if (typeof v === "string" && v !== current) {
              this.setReadingSetting("voice", v);
            }
          }}"
        ></simple-fields-field>
      </div>`;
    }

    // ---------- the button and panel ----------
    /**
     * The Text settings button and its panel.
     * @param {string} direction "left" or "right", as QRCodeButton
     * @param {string|null} placement "below" with "right", as QRCodeButton
     * @param {string} where a name for a second place the theme shows it
     *   (a phone's bottom tray, say); the first place has none
     */
    ReadingSettingsButton(direction = "left", placement = null, where = "") {
      this.__readingPlaces[where] = { direction, placement };
      const id = where ? `-${where}` : "";
      const open = this.showReadingSettings && this.__readingAt === where;
      return html`<div class="reading-settings-wrap">
        <button
          type="button"
          id="readingsettingsbtn${id}"
          class="reading-settings-btn"
          part="reading-settings-btn"
          aria-controls="readingsettings${id}"
          aria-expanded="${open ? "true" : "false"}"
          @click="${() => this.ReadingSettingsToggle(where)}"
        >
          <span class="reading-aa" aria-hidden="true">Aa</span
          ><span class="reading-btn-label">${this.t.readingTextSettings}</span>
        </button>
        <!-- the same hover and focus tooltip as the toolbar buttons beside
             it, below the button so it never covers the next one -->
        <simple-tooltip for="readingsettingsbtn${id}" position="bottom">
          ${this.t.readingTextSettings}
        </simple-tooltip>
        <div
          id="readingsettings${id}"
          class="reading-panel"
          popover="auto"
          role="dialog"
          aria-label="${this.t.readingTextSettings}"
          @beforetoggle="${this.__readingBeforeToggle}"
          @toggle="${(e) => this.__readingToggled(e, where)}"
        >
          ${open ? this.renderReadingSettings() : ""}
        </div>
      </div>`;
    }

    _readingSeg(label, key, options, cls = "") {
      const current =
        key === "font" ? this._reading.font || "sans" : this._reading[key];
      return html`<div class="reading-setting">
        <span class="reading-label" id="reading-lbl-${key}">${label}</span>
        <div
          class="reading-seg ${cls}"
          role="group"
          aria-labelledby="reading-lbl-${key}"
        >
          ${options.map(
            ([value, text, extra, aria]) =>
              html`<button
                type="button"
                class="${extra || ""}"
                aria-pressed="${current === value ? "true" : "false"}"
                aria-label="${aria || text}"
                @click="${() => this.setReadingSetting(key, value)}"
              >
                ${text}
              </button>`,
          )}
        </div>
      </div>`;
    }

    // a slider: a simple-fields-field, so it looks and reads like every
    // other HAX field; its label carries the value in words
    _readingRange(id, label, value, min, max, valueText, onValue, hintId) {
      return html`<div class="reading-setting">
        <simple-fields-field
          id="${id}"
          class="reading-range"
          type="range"
          label="${label}: ${valueText}"
          min="${min}"
          max="${max}"
          step="5"
          .value="${value}"
          aria-describedby="${hintId || ""}"
          @value-changed="${(e) => {
            const v = Number(e.detail && e.detail.value);
            // it also reports the value it was drawn with
            if (!Number.isNaN(v) && v !== value) {
              onValue(v);
            }
          }}"
        ></simple-fields-field>
      </div>`;
    }

    /** every reading setting (the panel's content) */
    renderReadingSettings() {
      const s = this._reading;
      const dim = Math.round(share(s.dim) * 100);
      const dimText = dim ? `${dim}%` : this.t.readingOff;
      const max = Math.round((TEXTURE_STRENGTH_MAX[s.page] ?? 1) * 100);
      const strength = Math.round(
        textureStrength(s.page, s.textureStrength) * 100,
      );
      return html`<div class="reading-settings">
        <div class="reading-header">
          <span class="reading-title">${this.t.readingTextSettings}</span>
          <button
            type="button"
            class="reading-close"
            aria-label="${this.t.close}"
            title="${this.t.close}"
            @click="${this.ReadingSettingsClose}"
          >
            <simple-icon-lite
              icon="close"
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </div>
        ${this._readingSeg(
          this.t.readingSize,
          "size",
          [0, 1, 2, 3].map((n) => [
            n,
            "A",
            `s${n}`,
            this.t.readingSizeStep.replace("{n}", n + 1),
          ]),
        )}
        ${this._readingSeg(this.t.readingTypeface, "font", [
          ["serif", this.t.readingSerif, "serif"],
          ["sans", this.t.readingSans, "sans"],
        ])}
        ${this._readingSeg(this.t.readingLineWidth, "width", [
          ["narrow", this.t.readingNarrow],
          ["medium", this.t.readingMedium],
          ["wide", this.t.readingWide],
        ])}
        ${this._readingSeg(this.t.readingLineSpacing, "spacing", [
          ["normal", this.t.readingNormal],
          ["relaxed", this.t.readingRelaxed],
        ])}
        ${this._readingSeg(
          this.t.readingPage,
          "page",
          PAGES.map((p) => [
            p,
            this.t["reading" + p[0].toUpperCase() + p.slice(1)],
            `swatch c-${p}`,
          ]),
          "pages",
        )}
        ${this._readingRange(
          "reading-dim",
          this.t.readingDimming,
          dim,
          0,
          100,
          dimText,
          (v) => this.setReadingSetting("dim", v / 100),
          "reading-dim-hint",
        )}
        <span class="reading-hint" id="reading-dim-hint"
          >${this.t.readingDimmingHint}</span
        >
        <div class="reading-setting reading-row">
          <span class="reading-label" id="reading-lbl-texture"
            >${this.t.readingTexture}</span
          >
          <button
            type="button"
            class="reading-switch"
            role="switch"
            aria-checked="${s.texture ? "true" : "false"}"
            aria-labelledby="reading-lbl-texture"
            @click="${() => this.setReadingSetting("texture", !s.texture)}"
          >
            <span class="knob"></span>
          </button>
        </div>
        ${
          s.texture
            ? html`${this._readingRange(
                "reading-texture-strength",
                this.t.readingTextureStrength,
                strength,
                25,
                max,
                `${strength}%`,
                (v) => this.setReadingSetting("textureStrength", v / 100),
              )}
              ${
                max <= 100
                  ? html`<span class="reading-hint"
                      >${this.t.readingTextureDarkHint}</span
                    >`
                  : ""
              }`
            : ""
        }
        ${this._renderWaysToRead()}
        <p class="reading-hint">${this.t.readingHint}</p>
      </div>`;
    }

    ReadingSettingsToggle(where = "") {
      // the press that closed it (a click outside) doesn't open it again
      if (Date.now() - this.__readingClosedAt < 300) {
        return;
      }
      if (this.showReadingSettings) {
        this.ReadingSettingsClose();
      } else {
        this.ReadingSettingsOpen(where);
      }
    }

    /** open the panel; where: which of the theme's places it opens from */
    async ReadingSettingsOpen(where = "") {
      this._applyReading();
      this.__readingAt = where;
      this.showReadingSettings = true;
      await this.updateComplete;
      const panel = this.__readingPanel();
      if (!panel) {
        return;
      }
      panel.setAttribute("data-open", "");
      if (typeof panel.showPopover === "function") {
        if (!panel.matches(":popover-open")) {
          panel.showPopover();
        }
      } else {
        this.__readingListen(true);
      }
      this.__readingReposition();
      const first = panel.querySelector(
        '.reading-seg button[aria-pressed="true"]',
      );
      if (first) {
        first.focus();
      }
    }

    ReadingSettingsClose() {
      const panel = this.__readingPanel();
      if (
        panel &&
        typeof panel.hidePopover === "function" &&
        panel.matches(":popover-open")
      ) {
        panel.hidePopover();
        return;
      }
      this.__readingClosed();
    }

    __readingPanel() {
      const id = this.__readingAt ? `-${this.__readingAt}` : "";
      return this.shadowRoot
        ? this.shadowRoot.querySelector(`#readingsettings${id}`)
        : null;
    }
    __readingButton() {
      const id = this.__readingAt ? `-${this.__readingAt}` : "";
      return this.shadowRoot
        ? this.shadowRoot.querySelector(`#readingsettingsbtn${id}`)
        : null;
    }
    __readingBeforeToggle(e) {
      if (e.newState === "closed") {
        this.__readingClosedAt = Date.now();
      }
    }
    __readingToggled(e, where = "") {
      if (where !== this.__readingAt) {
        return;
      }
      if (e.newState === "open") {
        this.__readingListen(true);
      } else {
        this.__readingClosed();
      }
    }
    __readingClosed() {
      const panel = this.__readingPanel();
      const root = this.shadowRoot;
      const inside =
        panel &&
        root &&
        root.activeElement &&
        panel.contains(root.activeElement);
      const doc = globalThis.document;
      const lost = !doc.activeElement || doc.activeElement === doc.body;
      this.__readingListen(false);
      if (panel) {
        panel.removeAttribute("data-open");
      }
      this.showReadingSettings = false;
      if (inside || lost) {
        const btn = this.__readingButton();
        if (btn) {
          btn.focus();
        }
      }
    }
    __readingListen(on) {
      const method = on ? "addEventListener" : "removeEventListener";
      globalThis[method]("resize", this.__readingReposition);
      globalThis[method]("scroll", this.__readingReposition, true);
      const panel = this.__readingPanel();
      // without the popover API, close on outside clicks like a popover
      if (!panel || typeof panel.showPopover !== "function" || !on) {
        globalThis.document[method]("pointerdown", this.__readingOutside, true);
      }
    }
    __readingOutside(e) {
      const panel = this.__readingPanel();
      const btn = this.__readingButton();
      const path = e.composedPath ? e.composedPath() : [];
      if (
        this.showReadingSettings &&
        panel &&
        !path.includes(panel) &&
        !path.includes(btn)
      ) {
        this.ReadingSettingsClose();
      }
    }
    // place the panel from the button, kept inside the window (the same
    // rules as QRCodeMixin's QRCodePosition)
    __readingReposition() {
      const panel = this.__readingPanel();
      const btn = this.__readingButton();
      if (!panel || !btn || !this.showReadingSettings) {
        return;
      }
      const place = this.__readingPlaces[this.__readingAt] || {};
      const b = btn.getBoundingClientRect();
      // its natural height first; capped again below when it can't fit
      panel.style.maxHeight = "";
      const w = panel.offsetWidth;
      let h = panel.offsetHeight;
      const vw = globalThis.innerWidth || 0;
      const vh = globalThis.innerHeight || 0;
      let left;
      let top;
      if (place.direction === "right" && place.placement !== "below") {
        left = b.right + GAP;
        if (left + w > vw - GAP) {
          left = b.left - GAP - w;
        }
        top = b.top;
      } else {
        left = place.direction === "right" ? b.left : b.right - w;
        const below = vh - b.bottom - 2 * GAP;
        const above = b.top - 2 * GAP;
        // below, else above; when neither fits, the roomier side scrolls,
        // so the panel never covers the button that closes it
        if (h > below && h > above) {
          h = Math.max(below, above);
          panel.style.maxHeight = `${Math.round(h)}px`;
        }
        top = h <= below ? b.bottom + GAP : b.top - GAP - h;
        panel.style.top = `${Math.round(top)}px`;
        left = Math.max(GAP, Math.min(left, vw - w - GAP));
        panel.style.left = `${Math.round(left)}px`;
        return;
      }
      left = Math.max(GAP, Math.min(left, vw - w - GAP));
      top = Math.max(GAP, Math.min(top, vh - h - GAP));
      panel.style.left = `${Math.round(left)}px`;
      panel.style.top = `${Math.round(top)}px`;
    }

    // ---------- turning pages with the arrow keys ----------
    __readingKeys(e) {
      if (e.key === "Escape" && this.showReadingSettings) {
        const panel = this.__readingPanel();
        if (!panel || typeof panel.showPopover !== "function") {
          this.ReadingSettingsClose();
        }
        return;
      }
      if (
        (e.key !== "ArrowLeft" && e.key !== "ArrowRight") ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        this.editMode ||
        toJS(store.editMode)
      ) {
        return;
      }
      // focus in something that uses the arrows (a field, a slider, a menu,
      // a player), or a dialog over the page, keeps them
      const path = e.composedPath ? e.composedPath() : [];
      const busy = path.some(
        (n) =>
          n &&
          n.nodeType === 1 &&
          (n.matches(KEEPS_ARROWS) ||
            n.matches("dialog[open], [role='dialog'], [aria-modal='true']") ||
            n.isContentEditable),
      );
      if (busy) {
        return;
      }
      const items = store.routerManifest && store.routerManifest.items;
      const index = toJS(store.activeRouterManifestIndex);
      if (!items || typeof index !== "number" || index < 0) {
        return;
      }
      const next = items[e.key === "ArrowLeft" ? index - 1 : index + 1];
      if (!next || !next.slug) {
        return;
      }
      e.preventDefault();
      this.__readingGo(next);
    }

    static get styles() {
      return [
        ...(super.styles ? [super.styles] : []),
        css`
          /* ---- what the settings do: on .ddd-reading (the content) and
             .haxcms-reading-page (the page behind it) ---- */
          :host([reading-scaled]) .ddd-reading {
            --ddd-theme-body-font-size: calc(
              var(--ddd-font-size-xxs) * var(--haxcms-reading-scale)
            );
            --ddd-theme-h1-font-size: calc(
              var(--ddd-font-size-l) * var(--haxcms-reading-scale)
            );
            --ddd-theme-h2-font-size: calc(
              var(--ddd-font-size-m) * var(--haxcms-reading-scale)
            );
            --ddd-theme-h3-font-size: calc(
              var(--ddd-font-size-ms) * var(--haxcms-reading-scale)
            );
            --ddd-theme-h4-font-size: calc(
              var(--ddd-font-size-s) * var(--haxcms-reading-scale)
            );
            --ddd-theme-h5-font-size: calc(
              var(--ddd-font-size-xs) * var(--haxcms-reading-scale)
            );
            --ddd-theme-h6-font-size: calc(
              var(--ddd-font-size-xxs) * var(--haxcms-reading-scale)
            );
            font-size: var(--ddd-theme-body-font-size);
          }
          :host([reading-font]) .ddd-reading {
            --ddd-font-primary: var(--haxcms-reading-font);
            font-family: var(--haxcms-reading-font);
          }
          :host([reading-measure]) .ddd-reading {
            --ddd-theme-measure: var(--haxcms-reading-measure);
          }
          :host([reading-leading]) .ddd-reading {
            line-height: var(--haxcms-reading-leading);
          }
          :host([reading-page="light"])
            :is(.ddd-reading, .haxcms-reading-page, .haxcms-reading-chrome) {
            ${unsafePalette("light")}
          }
          :host([reading-page="paper"])
            :is(.ddd-reading, .haxcms-reading-page, .haxcms-reading-chrome) {
            ${unsafePalette("paper")}
          }
          :host([reading-page="sepia"])
            :is(.ddd-reading, .haxcms-reading-page, .haxcms-reading-chrome) {
            ${unsafePalette("sepia")}
          }
          :host([reading-page="dark"])
            :is(.ddd-reading, .haxcms-reading-page, .haxcms-reading-chrome) {
            ${unsafePalette("dark")}
          }
          /* a theme's floating controls (a phone's bottom tray) take the
             reading page's colors too, instead of staying white on Sepia */
          :host([reading-page]) .haxcms-reading-chrome {
            background-color: var(--haxcms-reading-bg);
            color: var(--haxcms-reading-ink);
          }
          :host([reading-page]) .haxcms-reading-page {
            background-color: var(--haxcms-reading-bg);
            background-image: var(--haxcms-reading-texture, none);
            /* what the theme draws on the page (its title, breadcrumb,
               previous / next) inherits the page's ink, not the site's */
            color: var(--haxcms-reading-ink);
          }
          /* the text mixed toward the page by each role's own amount, so
             none goes below AA */
          :host([reading-page]) .ddd-reading {
            --ddd-reading-prose-color: color-mix(
              in oklab,
              var(--haxcms-reading-ink)
                calc(100% - var(--haxcms-reading-dim, 0%)),
              var(--haxcms-reading-bg)
            );
            --ddd-theme-default-link: color-mix(
              in oklab,
              var(--haxcms-reading-link-ink)
                calc(100% - var(--haxcms-reading-dim-link, 0%)),
              var(--haxcms-reading-bg)
            );
            --ddd-theme-default-linkLight: var(--ddd-theme-default-link);
            --haxcms-reading-muted: color-mix(
              in oklab,
              var(--haxcms-reading-muted-ink)
                calc(100% - var(--haxcms-reading-dim-muted, 0%)),
              var(--haxcms-reading-bg)
            );
            color: var(--ddd-reading-prose-color);
          }

          /* ---- the button ---- */
          .reading-settings-wrap {
            display: inline-flex;
          }
          .reading-settings-btn {
            display: inline-flex;
            align-items: center;
            gap: var(--ddd-spacing-1);
            box-sizing: border-box;
            min-height: var(--ddd-icon-md, 32px);
            margin: var(--ddd-spacing-0);
            padding: var(--ddd-spacing-0) var(--ddd-spacing-2);
            border: var(--ddd-border-xs);
            border-color: transparent;
            border-radius: var(--ddd-radius-sm);
            background: transparent;
            color: inherit;
            font-family: var(--ddd-font-navigation);
            font-size: var(--ddd-font-size-4xs);
            font-weight: var(--ddd-font-weight-medium);
            cursor: pointer;
          }
          .reading-settings-btn:hover,
          .reading-settings-btn[aria-expanded="true"] {
            border-color: currentColor;
          }
          .reading-settings-btn:focus-visible {
            outline: var(--ddd-focus-ring);
            outline-offset: var(--ddd-focus-offset);
          }
          .reading-aa {
            font-family: Georgia, serif;
            font-size: var(--ddd-font-size-3xs);
            font-weight: var(--ddd-font-weight-bold);
          }
          /* Aa only: the name is for screen readers (and the title on
             hover) */
          .reading-btn-label {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip-path: inset(50%);
            white-space: nowrap;
          }

          /* ---- the panel: a DDD card in the top layer ---- */
          .reading-panel {
            position: fixed;
            inset: auto;
            margin: var(--ddd-spacing-0);
            box-sizing: border-box;
            width: min(336px, calc(100vw - var(--ddd-spacing-4)));
            max-height: calc(100dvh - var(--ddd-spacing-4));
            overflow-y: auto;
            padding: var(--ddd-spacing-4);
            border: var(--ddd-border-xs);
            border-color: light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-slateGray)
            );
            border-radius: var(--ddd-radius-md);
            background-color: light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-coalyGray)
            );
            color: light-dark(
              var(--ddd-theme-default-coalyGray),
              var(--ddd-theme-default-white)
            );
            box-shadow: var(--ddd-boxShadow-md);
            font-family: var(--ddd-font-navigation);
            font-size: var(--ddd-font-size-4xs);
            line-height: var(--ddd-lh-140);
            text-align: start;
          }
          .reading-panel:not([data-open]) {
            display: none;
          }
          .reading-panel[data-open] {
            display: block;
            z-index: var(--ddd-z-modal, 10000);
          }
          .reading-settings {
            display: flex;
            flex-direction: column;
            gap: var(--ddd-spacing-3);
          }
          .reading-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .reading-title {
            font-weight: var(--ddd-font-weight-bold);
          }
          .reading-close {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            width: var(--ddd-icon-xs);
            height: var(--ddd-icon-xs);
            padding: var(--ddd-spacing-0);
            border: var(--ddd-border-xs);
            border-color: light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-slateGray)
            );
            border-radius: var(--ddd-radius-circle);
            background: transparent;
            color: inherit;
            cursor: pointer;
            --simple-icon-width: var(--ddd-icon-4xs);
            --simple-icon-height: var(--ddd-icon-4xs);
          }
          .reading-voice::part(label) {
            padding-inline-start: var(--ddd-spacing-2, 8px);
          }
          .reading-setting {
            display: flex;
            flex-direction: column;
            gap: var(--ddd-spacing-1);
          }
          .reading-label {
            font-weight: var(--ddd-font-weight-medium);
          }
          .reading-row {
            display: flex;
            flex-direction: row;
            align-items: center;
            justify-content: space-between;
            gap: var(--ddd-spacing-2);
          }
          .reading-label output {
            font-weight: var(--ddd-font-weight-regular);
            font-variant-numeric: tabular-nums;
          }
          /* segmented controls */
          .reading-seg {
            display: flex;
            gap: var(--ddd-spacing-1);
            padding: var(--ddd-spacing-1);
            border-radius: var(--ddd-radius-sm);
            background-color: light-dark(
              var(--ddd-theme-default-limestoneMaxLight),
              var(--ddd-theme-default-potentialMidnight)
            );
          }
          .reading-seg button {
            flex: 1;
            min-height: var(--ddd-icon-sm, 28px);
            padding: var(--ddd-spacing-1);
            border: var(--ddd-border-xs);
            border-color: transparent;
            border-radius: var(--ddd-radius-xs);
            background: transparent;
            color: inherit;
            font: inherit;
            cursor: pointer;
          }
          .reading-seg button[aria-pressed="true"] {
            border-color: light-dark(
              var(--ddd-theme-default-limestoneGray),
              var(--ddd-theme-default-slateGray)
            );
            background-color: light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-coalyGray)
            );
            font-weight: var(--ddd-font-weight-bold);
          }
          .reading-seg button:focus-visible,
          .reading-switch:focus-visible,
          .reading-close:focus-visible,
          .reading-range:focus-visible {
            outline: var(--ddd-focus-ring);
            outline-offset: var(--ddd-focus-offset);
          }
          .reading-seg .s0 {
            font-size: var(--ddd-font-size-4xs);
          }
          .reading-seg .s1 {
            font-size: var(--ddd-font-size-3xs);
          }
          .reading-seg .s2 {
            font-size: var(--ddd-font-size-xxs);
          }
          .reading-seg .s3 {
            font-size: var(--ddd-font-size-xs);
          }
          .reading-seg .serif {
            font-family: "Merriweather", Georgia, serif;
          }
          .reading-seg .sans {
            font-family: var(--ddd-font-primary);
          }
          /* the page swatches show as themselves */
          /* keeps its own colours when pressed too */
          .reading-seg button.c-light {
            background-color: #ffffff;
            color: #1f2328;
          }
          .reading-seg button.c-paper {
            background-color: ${unsafeInk("paper", "page")};
            color: ${unsafeInk("paper", "text")};
          }
          .reading-seg button.c-sepia {
            background-color: ${unsafeInk("sepia", "page")};
            color: ${unsafeInk("sepia", "text")};
          }
          .reading-seg button.c-dark {
            background-color: ${unsafeInk("dark", "page")};
            color: ${unsafeInk("dark", "text")};
          }
          .reading-seg .swatch {
            border-color: light-dark(
              var(--ddd-theme-default-limestoneGray),
              var(--ddd-theme-default-slateGray)
            );
          }
          .reading-seg .swatch[aria-pressed="true"] {
            outline: var(--ddd-border-size-sm) solid
              light-dark(
                var(--ddd-theme-default-link),
                var(--ddd-theme-default-linkLight)
              );
            outline-offset: var(--ddd-spacing-0);
          }
          .reading-range,
          .reading-auto-next,
          .reading-voice {
            /* the panel's colors, not the field colors HAX dark mode sets on
               the page (haxtheweb/issues#3559 S39, S81) */
            --simple-fields-color: light-dark(
              var(--ddd-theme-default-coalyGray),
              var(--ddd-theme-default-white)
            );
            --simple-fields-background-color: light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-coalyGray)
            );
            --simple-fields-font-family: inherit;
            color: inherit;
          }
          .reading-range {
            background-color: transparent;
            width: 100%;
            margin: var(--ddd-spacing-0);
            accent-color: light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            );
          }
          /* texture switch: the track's outline keeps 3:1 when off */
          .reading-switch {
            position: relative;
            flex: none;
            box-sizing: border-box;
            width: var(--ddd-icon-md, 36px);
            height: var(--ddd-icon-xxs, 20px);
            padding: var(--ddd-spacing-0);
            border: var(--ddd-border-xs);
            border-color: light-dark(
              var(--ddd-theme-default-slateGray),
              var(--ddd-theme-default-limestoneGray)
            );
            border-radius: var(--ddd-radius-rounded);
            background-color: transparent;
            cursor: pointer;
          }
          .reading-switch[aria-checked="true"] {
            border-color: light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            );
            background-color: light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            );
          }
          .reading-switch .knob {
            position: absolute;
            top: var(--ddd-spacing-0);
            left: var(--ddd-spacing-0);
            width: calc(var(--ddd-icon-xxs, 20px) - 4px);
            height: calc(var(--ddd-icon-xxs, 20px) - 4px);
            margin: 1px;
            border-radius: var(--ddd-radius-circle);
            background-color: light-dark(
              var(--ddd-theme-default-slateGray),
              var(--ddd-theme-default-limestoneGray)
            );
          }
          .reading-switch[aria-checked="true"] .knob {
            left: auto;
            right: var(--ddd-spacing-0);
            background-color: light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-potentialMidnight)
            );
          }
          .reading-ways {
            display: flex;
            flex-direction: column;
            gap: var(--ddd-spacing-3);
            padding-top: var(--ddd-spacing-3);
            border-top: var(--ddd-border-xs);
            border-color: light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-slateGray)
            );
          }
          .reading-group-title {
            font-weight: var(--ddd-font-weight-bold);
          }
          .reading-actions {
            display: flex;
            gap: var(--ddd-spacing-2);
          }
          .reading-action {
            display: inline-flex;
            flex: 1;
            align-items: center;
            justify-content: center;
            gap: var(--ddd-spacing-1);
            min-height: var(--ddd-icon-sm, 28px);
            padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
            border: var(--ddd-border-xs);
            border-color: light-dark(
              var(--ddd-theme-default-limestoneGray),
              var(--ddd-theme-default-slateGray)
            );
            border-radius: var(--ddd-radius-sm);
            background-color: light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-coalyGray)
            );
            color: inherit;
            font: inherit;
            font-weight: var(--ddd-font-weight-medium);
            cursor: pointer;
            --simple-icon-width: var(--ddd-icon-4xs);
            --simple-icon-height: var(--ddd-icon-4xs);
          }
          .reading-aloud-status {
            margin: var(--ddd-spacing-2) 0 0;
            font-weight: var(--ddd-font-weight-medium);
          }
          .reading-aloud-status:empty {
            display: none;
          }
          .reading-action:hover {
            border-color: currentColor;
          }
          .reading-action:focus-visible {
            outline: var(--ddd-focus-ring);
            outline-offset: var(--ddd-focus-offset);
          }
          .reading-hint {
            margin: var(--ddd-spacing-0);
            font-size: var(--ddd-font-size-4xs);
            color: light-dark(
              var(--ddd-theme-default-slateGray),
              var(--ddd-theme-default-limestoneLight)
            );
          }
          @media (forced-colors: active) {
            .reading-panel,
            .reading-seg button[aria-pressed="true"] {
              border-color: CanvasText;
            }
          }
        `,
      ];
    }
  };
};

// the palettes and swatches come from READING_INK, so they stay in step
function unsafePalette(page) {
  return unsafeCSS(palette(page));
}
function unsafeInk(page, role) {
  return unsafeCSS(READING_INK[page][role]);
}

export { HAXCMSReadingSettingsMixin };
