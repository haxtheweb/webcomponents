/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Ways to take in a page, for the Text settings panel
 * (HAXCMSReadingSettingsMixin): bold word starts and read aloud.
 *
 * Neither one changes the page's content. Both mark text with CSS custom
 * highlights (Range objects in CSS.highlights, styled by ::highlight), so
 * nothing is added to the DOM, nothing can be saved by the editor, and
 * clearing a highlight puts the page back exactly as it was. Read aloud uses
 * the browser's own speech (speechSynthesis); nothing leaves the device.
 * haxtheweb/issues#2820 (bold word starts), haxtheweb/issues#1042 (read aloud),
 * haxtheweb/issues#3484 (a voice, reading from here, videos and audio).
 */

// the highlight names, in the document's CSS.highlights registry
export const HIGHLIGHT_BOLD = "hax-reading-bold";
export const HIGHLIGHT_BLOCK = "hax-reading-aloud";
export const HIGHLIGHT_WORD = "hax-reading-word";

/** whether the browser can mark text without changing it */
export const canHighlight = () =>
  typeof globalThis.CSS !== "undefined" &&
  "highlights" in globalThis.CSS &&
  typeof globalThis.Highlight === "function";

/** whether the browser can read text aloud */
export const canSpeak = () =>
  "speechSynthesis" in globalThis &&
  typeof globalThis.SpeechSynthesisUtterance === "function";

// text that isn't prose to read: code, controls, media, hidden things
const SKIP =
  "script, style, template, noscript, pre, code, kbd, samp, textarea, input, select, button, math, svg, video, audio, iframe, [contenteditable], [aria-hidden='true'], [hidden]";

// a bounded page: past this many words, bold word starts stops marking
const MAX_WORDS = 20000;

/**
 * The text nodes of some elements that hold prose to read, in order
 * @param {Element[]} roots
 * @returns {Text[]}
 */
export function proseTextNodes(roots) {
  const out = [];
  const doc = globalThis.document;
  for (const root of roots) {
    if (!root || root.nodeType !== 1 || root.closest(SKIP)) {
      continue;
    }
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.parentElement &&
        !n.parentElement.closest(SKIP) &&
        n.data.trim() !== ""
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT,
    });
    let n = walker.nextNode();
    while (n) {
      out.push(n);
      n = walker.nextNode();
    }
  }
  return out;
}

// words in scripts that put spaces between words; others (Chinese,
// Japanese, Thai...) have no word starts to bold. One character class with
// a star after it, so matching stays linear.
const WORD =
  /[\p{sc=Latin}\p{sc=Greek}\p{sc=Cyrillic}\p{sc=Armenian}\p{sc=Georgian}][\p{sc=Latin}\p{sc=Greek}\p{sc=Cyrillic}\p{sc=Armenian}\p{sc=Georgian}\p{M}'’]*/gu;

/**
 * How many letters of a word to bold: one for short words, then a little
 * under half
 * @param {number} length the word's length
 */
export const boldLength = (length) =>
  length <= 3 ? 1 : Math.ceil(length * 0.45);

/**
 * The start of every word in some text nodes, as [node, start, end]
 * @param {Text[]} nodes
 * @returns {Array<[Text, number, number]>}
 */
export function wordStarts(nodes) {
  const out = [];
  for (const node of nodes) {
    for (const m of node.data.matchAll(WORD)) {
      out.push([node, m.index, m.index + boldLength(m[0].length)]);
      if (out.length >= MAX_WORDS) {
        return out;
      }
    }
  }
  return out;
}

const rangeOf = (node, start, end) => {
  const r = new globalThis.Range();
  r.setStart(node, start);
  r.setEnd(node, end);
  return r;
};

/**
 * Bold the start of every word in some elements, or stop (roots empty)
 * @param {Element[]} roots
 */
export function markWordStarts(roots) {
  if (!canHighlight()) {
    return;
  }
  ensureHighlightStyles();
  const starts = roots.length ? wordStarts(proseTextNodes(roots)) : [];
  if (!starts.length) {
    // eslint-disable-next-line baseline-js/use-baseline -- CSS custom highlights are Newly available; every use sits behind canHighlight(), and without them the panel hides bold word starts and read aloud plays unmarked
    globalThis.CSS.highlights.delete(HIGHLIGHT_BOLD);
    return;
  }
  // eslint-disable-next-line baseline-js/use-baseline -- CSS custom highlights are Newly available; every use sits behind canHighlight(), and without them the panel hides bold word starts and read aloud plays unmarked
  globalThis.CSS.highlights.set(
    HIGHLIGHT_BOLD,
    // eslint-disable-next-line baseline-js/use-baseline -- CSS custom highlights are Newly available; every use sits behind canHighlight(), and without them the panel hides bold word starts and read aloud plays unmarked
    new globalThis.Highlight(...starts.map((s) => rangeOf(...s))),
  );
}

// things read aloud one at a time; a block holding another of these is read
// through the ones inside it
const BLOCKS =
  "p, h1, h2, h3, h4, h5, h6, li, blockquote, figcaption, caption, dt, dd, th, td";

// videos and audio in the page: read aloud names one, then stops there so the
// reader can play it or skip it; it never starts one on its own
const MEDIA =
  "video-player, audio-player, a11y-media-player, media-playlist, video, audio";

// what a video or audio is called: its title, or a caption or label on it
const mediaName = (el) =>
  (
    el.getAttribute("title") ||
    el.getAttribute("aria-label") ||
    el.getAttribute("label") ||
    el.getAttribute("caption") ||
    ""
  ).trim();

/**
 * The pieces of some elements to read aloud, in order, each with its text and
 * where each part of that text sits, so a spoken word can be found again.
 * Videos and audio are pieces too, with media set: their text is a short
 * announcement made from `say` ({video, audio}, "{name}" in each replaced
 * by the media's title), and they have no parts to mark.
 * @param {Element[]} roots
 * @param {{video: string, audio: string}} [say]
 * @returns {Array<{el: Element, text: string, parts: Array<[Text, number]>, media?: boolean}>}
 */
export function readAloudBlocks(roots, say) {
  const blocks = [];
  for (const root of roots) {
    if (!root || root.nodeType !== 1) {
      continue;
    }
    // videos and audio first: a page's top-level <video> is a root of its
    // own, and the prose filter below would skip it
    if (say) {
      const media = [
        ...(root.matches(MEDIA) ? [root] : []),
        ...root.querySelectorAll(MEDIA),
      ].filter(
        (el) =>
          !(el.parentElement && el.parentElement.closest(MEDIA)) &&
          el.getClientRects().length,
      );
      for (const el of media) {
        const audio = /^(audio|audio-player)$/i.test(el.tagName);
        const name = mediaName(el);
        const text = (audio ? say.audio : say.video)
          .replace("{name}", name)
          .replace(/[:\s]+$/, "");
        blocks.push({ el, text, parts: [], media: true });
      }
    }
    if (root.closest(SKIP)) {
      continue;
    }
    const found = [
      ...(root.matches(BLOCKS) ? [root] : []),
      ...root.querySelectorAll(BLOCKS),
    ].filter((el) => !el.closest(SKIP) && !el.querySelector(BLOCKS));
    // an element with prose but no paragraphs is read as one piece
    const els = found.length ? found : [root];
    for (const el of els) {
      const parts = [];
      let text = "";
      for (const node of proseTextNodes([el])) {
        parts.push([node, text.length]);
        text += node.data;
      }
      if (text.trim() && el.getClientRects().length) {
        blocks.push({ el, text, parts });
      }
    }
  }
  // in page order, media among the paragraphs
  return blocks.sort((a, b) =>
    a.el === b.el
      ? 0
      : a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1,
  );
}

/**
 * Which piece to start from for a place in the page (a selection's start, a
 * clicked element): the piece holding it, else the first one after it, else
 * the first piece
 * @param {Array} blocks from readAloudBlocks
 * @param {Node|null} node
 */
export function blockIndexAt(blocks, node) {
  if (!node) {
    return 0;
  }
  const inside = blocks.findIndex((b) => b.el === node || b.el.contains(node));
  if (inside !== -1) {
    return inside;
  }
  const after = blocks.findIndex(
    (b) =>
      node.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  return after === -1 ? 0 : after;
}

/** a language tag's primary language: "en" for "en-GB" */
export const primaryLang = (l) =>
  String(l || "")
    .toLowerCase()
    .split(/[-_]/)[0];

/**
 * The voices a reader can choose for a page's language: those speaking it
 * (by primary language, so en-GB counts for en), or every voice when none do
 * @param {SpeechSynthesisVoice[]} voices
 * @param {string} lang the page's language
 */
export function voicesFor(voices, lang) {
  const want = primaryLang(lang);
  const match = want ? voices.filter((v) => primaryLang(v.lang) === want) : [];
  return match.length ? match : voices.slice();
}

/**
 * The range of a block's text from one character to another
 * @returns {Range|null}
 */
export function blockRange(block, start = 0, end = block.text.length) {
  if (!block.parts.length) {
    return null;
  }
  const at = (i, last) => {
    for (let p = block.parts.length - 1; p >= 0; p--) {
      const [node, offset] = block.parts[p];
      if (i > offset || (i === offset && !last) || p === 0) {
        return [node, Math.min(Math.max(i - offset, 0), node.data.length)];
      }
    }
    return null;
  };
  const a = at(start, false);
  const b = at(end, true);
  if (!a || !b) {
    return null;
  }
  const r = new globalThis.Range();
  r.setStart(a[0], a[1]);
  r.setEnd(b[0], b[1]);
  return r;
}

/**
 * The word spoken at a character of a block's text (a boundary event's
 * charIndex), as [start, end]
 */
export function wordAt(text, index) {
  let end = index;
  while (end < text.length && !/\s/.test(text[end])) {
    end++;
  }
  return [index, end];
}

// one stylesheet for the whole document: the highlights mark light DOM
// content, which a theme's shadow styles can't reach
let styled = false;
function ensureHighlightStyles() {
  const doc = globalThis.document;
  if (styled || !doc || !("adoptedStyleSheets" in doc)) {
    return;
  }
  const sheet = new globalThis.CSSStyleSheet();
  // bold word starts: a faux bold that changes no layout. Read aloud: the
  // piece being read underlined in the link colour, the word itself in the
  // system's mark colours, which keep their contrast on every page
  sheet.replaceSync(`
    ::highlight(${HIGHLIGHT_BOLD}) {
      text-shadow: 0.025em 0 0 currentColor, -0.01em 0 0 currentColor;
    }
    ::highlight(${HIGHLIGHT_BLOCK}) {
      text-decoration-line: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 0.2em;
      text-decoration-color: var(--ddd-theme-default-link, currentColor);
    }
    ::highlight(${HIGHLIGHT_WORD}) {
      background-color: Mark;
      color: MarkText;
    }
  `);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  styled = true;
}

// the native video or audio a player plays through, if it has one
function nativeMedia(el) {
  const native = (n) => !!n && (n.tagName === "VIDEO" || n.tagName === "AUDIO");
  if (native(el)) {
    return el;
  }
  const a11y =
    el.tagName === "A11Y-MEDIA-PLAYER"
      ? el
      : el.shadowRoot && el.shadowRoot.querySelector("a11y-media-player");
  return a11y && native(a11y.media) ? a11y.media : null;
}

/**
 * Call `then` once when a video or audio ends, if the player says so.
 * @returns {Function} stop listening
 */
export function whenMediaEnds(el, then) {
  const media = nativeMedia(el);
  if (!media) {
    return () => {};
  }
  media.addEventListener("ended", then, { once: true });
  return () => media.removeEventListener("ended", then);
}

/**
 * Start a video or audio element (video-player, audio-player,
 * a11y-media-player, video, audio). A player that can't be started from
 * here (a playlist, one waiting on consent) is brought into view and
 * focused so the reader can start it.
 * @returns {boolean} whether play was asked for
 */
export function startMedia(el) {
  el.scrollIntoView({ block: "center" });
  if (typeof el.play === "function") {
    try {
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
      return true;
    } catch {
      // fall through to focusing it
    }
  }
  if (typeof el.focus === "function") {
    el.focus();
  }
  return false;
}

/**
 * Reads pieces of a page aloud one after another, marking the piece and,
 * where the voice reports it, the word being read, and keeping the piece in
 * view. state is "idle", "playing", "paused", "media" (stopped at a video or
 * audio, waiting to play it or skip it) or "watching" (it's playing);
 * onChange hears every change.
 */
export class ReadAloud {
  constructor(onChange = () => {}) {
    this.state = "idle";
    this.onChange = onChange;
    this._blocks = [];
    this._index = 0;
    this._run = 0;
    this._rate = 1;
    this._voice = null;
    this._untilEnded = null;
  }

  /**
   * Start reading from the first piece
   * @param {Array} blocks from readAloudBlocks
   * @param {number} rate the speed, 1 is the voice's own
   */
  start(blocks, rate = 1, from = 0, voice = null) {
    if (!canSpeak()) {
      return;
    }
    this.stop();
    if (!blocks.length) {
      return;
    }
    this._blocks = blocks;
    this._index = Math.min(Math.max(from, 0), blocks.length - 1);
    this._rate = rate;
    this._voice = voice;
    this._run++;
    this._set("playing");
    this._speak(this._run);
  }

  pause() {
    if (this.state === "playing") {
      globalThis.speechSynthesis.pause();
      this._set("paused");
    }
  }

  resume() {
    if (this.state === "media" || this.state === "watching") {
      this.carryOn();
      return;
    }
    if (this.state === "paused") {
      globalThis.speechSynthesis.resume();
      this._set("playing");
    }
  }

  stop() {
    this._forgetMedia();
    // a new run: callbacks from the old one find themselves stale
    this._run++;
    if (canSpeak() && this.state !== "idle") {
      globalThis.speechSynthesis.cancel();
    }
    this._blocks = [];
    this._mark(null, null);
    this._set("idle");
  }

  /** the index of the piece being read, or -1 */
  get index() {
    return this.state === "idle" ? -1 : this._index;
  }

  /** the pieces being read, as start was given them */
  get blocks() {
    return this._blocks;
  }

  /** go on reading from another piece (a paused reader starts playing) */
  jumpTo(index) {
    if (this.state === "idle" || !this._blocks[index]) {
      return;
    }
    this._forgetMedia();
    this._run++;
    const synth = globalThis.speechSynthesis;
    synth.cancel();
    if (this.state === "paused") {
      synth.resume();
    }
    this._index = index;
    this._set("playing");
    this._speak(this._run);
  }

  /** choose a voice (a SpeechSynthesisVoice, or null for the device's) */
  setVoice(voice) {
    this._voice = voice;
    if (this.state === "playing") {
      this._run++;
      globalThis.speechSynthesis.cancel();
      this._speak(this._run);
    }
  }

  /** change the speed; the piece being read starts again at it */
  setRate(rate) {
    this._rate = rate;
    if (this.state === "playing") {
      this._run++;
      globalThis.speechSynthesis.cancel();
      this._speak(this._run);
    }
  }

  /** the video or audio read aloud is waiting at, or null */
  get media() {
    const block = this._blocks[this._index];
    return block && (this.state === "media" || this.state === "watching")
      ? block.el
      : null;
  }

  /**
   * Play the video or audio read aloud is waiting at. Reading carries on by
   * itself when it ends, where the player says so (native video and audio,
   * and video-player / audio-player around them); otherwise carryOn() does.
   * @returns {boolean} whether the player could be started
   */
  playMedia() {
    const el = this.media;
    if (this.state !== "media" || !el) {
      return false;
    }
    const run = this._run;
    this._untilEnded = whenMediaEnds(el, () => {
      if (run === this._run && this.state === "watching") {
        this.carryOn();
      }
    });
    this._set("watching");
    return startMedia(el);
  }

  /** go past the video or audio and keep reading */
  carryOn() {
    if (this.state !== "media" && this.state !== "watching") {
      return;
    }
    this._forgetMedia();
    this._run++;
    this._index++;
    this._set("playing");
    this._speak(this._run);
  }

  _forgetMedia() {
    if (this._untilEnded) {
      this._untilEnded();
      this._untilEnded = null;
    }
  }

  _set(state) {
    if (this.state !== state) {
      this.state = state;
      this.onChange(state);
    }
  }

  _speak(run) {
    const block = this._blocks[this._index];
    if (!block) {
      this.stop();
      return;
    }
    const u = new globalThis.SpeechSynthesisUtterance(block.text);
    u.rate = this._rate;
    const lang = block.el.closest("[lang]");
    u.lang = (lang && lang.getAttribute("lang")) || "";
    // the chosen voice only speaks text in its own language; other text
    // gets the device's voice for that language
    const v = this._voice;
    if (v && (!u.lang || primaryLang(v.lang) === primaryLang(u.lang))) {
      u.voice = v;
    }
    u.onstart = () => {
      if (run === this._run) {
        this._mark(blockRange(block), null);
        this._reveal(block.el);
      }
    };
    u.onboundary = (e) => {
      if (run === this._run && e.name === "word") {
        const [start, end] = wordAt(block.text, e.charIndex);
        this._mark(blockRange(block), blockRange(block, start, end));
      }
    };
    u.onend = () => {
      if (run !== this._run) {
        return;
      }
      // a video or audio: wait for the reader to play it or skip it
      if (block.media) {
        this._set("media");
        return;
      }
      this._index++;
      this._speak(run);
    };
    u.onerror = (e) => {
      // a cancel (stop, a new speed) is not a failure
      if (
        run === this._run &&
        e.error !== "interrupted" &&
        e.error !== "canceled"
      ) {
        this.stop();
      }
    };
    globalThis.speechSynthesis.speak(u);
  }

  _mark(block, word) {
    if (!canHighlight()) {
      return;
    }
    ensureHighlightStyles();
    // eslint-disable-next-line baseline-js/use-baseline -- CSS custom highlights are Newly available; every use sits behind canHighlight(), and without them the panel hides bold word starts and read aloud plays unmarked
    const reg = globalThis.CSS.highlights;
    if (block) {
      // eslint-disable-next-line baseline-js/use-baseline -- CSS custom highlights are Newly available; every use sits behind canHighlight(), and without them the panel hides bold word starts and read aloud plays unmarked
      reg.set(HIGHLIGHT_BLOCK, new globalThis.Highlight(block));
    } else {
      reg.delete(HIGHLIGHT_BLOCK);
    }
    if (word) {
      // eslint-disable-next-line baseline-js/use-baseline -- CSS custom highlights are Newly available; every use sits behind canHighlight(), and without them the panel hides bold word starts and read aloud plays unmarked
      reg.set(HIGHLIGHT_WORD, new globalThis.Highlight(word));
    } else {
      reg.delete(HIGHLIGHT_WORD);
    }
  }

  // keep the piece being read in view, without moving a page that already
  // shows it
  _reveal(el) {
    const r = el.getBoundingClientRect();
    const vh = globalThis.innerHeight || 0;
    if (r.top >= 0 && r.bottom <= vh) {
      return;
    }
    const still =
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  }
}
