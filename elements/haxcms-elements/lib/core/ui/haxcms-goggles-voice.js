/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * haxcms-goggles-voice
 * Point, then speak. One slim strip at the top, where Merlin's search
 * sits, when Voice is on in the goggles' pod (the list of commands and
 * what is said slide down from it):
 *
 *   [● Listening]  what you said, always here  [ddd-card · held]  [Commands]
 *
 * Pick a piece by clicking it (the goggles hold still on it), or by saying
 * its words or kind: "select my learning", "show the video", "what is my
 * learning", or "Ok Future, my learning". Then say a command, or press it
 * under Commands; every button in the pod can be said too ("lenses off",
 * "makers lens", "camera on", "take off goggles"). While it listens,
 * "Hey Future" / "Ok Future" in front is optional, as with Merlin. Words
 * after "Future" that are not a command and match nothing on the page
 * open the list of things to try; it folds away again as soon as you
 * start talking.
 *
 * Listening uses Merlin's own speech (hal-9000): the same consent gate,
 * the same on-device recognition when the browser has it. It listens
 * without Merlin's card. The Future Traveler answers each command out
 * loud with Merlin's voice and its toast.
 *
 * The commands go in the shared voice command registry
 * (@haxtheweb/voice-commands) as "goggles" while Voice listens. The goggles
 * mute Merlin's own commands there meanwhile, so nothing said here reaches
 * Merlin's search; read aloud's, when it listens too, still apply.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { openIssuesUrl } from "./haxcms-goggles-report.js";
import {
  voiceCommands,
  voicePhraseLabel,
  wakePhrase as registryWakePhrase,
  WAKE_LEADS,
  WAKE_WORD as REGISTRY_WAKE_WORD,
} from "@haxtheweb/voice-commands/lib/voice-command-registry.js";

/** room kept under the strip for the speech bubble, in px */
const BUBBLE_LANE = 72;
/** half the strip's height folded, to center it on Merlin's search */
const STRIP_HALF = 22;

/** the name it answers to; never needed while listening */
export const WAKE_WORD = REGISTRY_WAKE_WORD;
/** the goggles' place in the shared voice command registry */
const FEATURE = "goggles";

/**
 * What can be said, in hal-9000's phrase grammar: (word) is optional,
 * *name takes the rest of what was said. hal-9000 runs the first phrase
 * that fits, so the ones that pick a piece by its words (*what) come last
 * and "what is this" wins over "what is *what". The first phrase of each
 * is the one shown in the list of things to try. `bare` phrases are said
 * as they are, without the optional "Hey Future" in front.
 */
export const GOGGLES_VOICE_COMMANDS = [
  {
    id: "hello",
    say: [
      WAKE_LEADS.map((w) => "(" + w + ")").join(" ") + " " + WAKE_WORD,
      "hey",
      "hello (future)",
      "hi (future)",
      "hey there",
    ],
    bare: true,
    icon: "av:mic",
  },
  {
    id: "up",
    say: [
      "up (a level)",
      "go up (a level)",
      "parent",
      "outside",
      "go out",
      "zoom out",
      "bigger",
    ],
    icon: "icons:arrow-upward",
  },
  {
    id: "down",
    say: [
      "drill in",
      "drill into (that)",
      "drill down",
      "down (a level)",
      "go down (a level)",
      "inside",
      "go in",
      "zoom in",
      "child",
    ],
    icon: "icons:arrow-downward",
  },
  {
    id: "next",
    say: ["next (one)", "right", "after (that)", "forward"],
    icon: "icons:arrow-forward",
  },
  {
    id: "back",
    say: ["back", "previous (one)", "left", "before (that)"],
    icon: "icons:arrow-back",
  },
  {
    id: "what",
    say: [
      "what is this",
      "what is that",
      "what's this",
      "what's that",
      "show (me) the code",
      "explain (this)",
      "explain that",
    ],
    icon: "icons:code",
  },
  {
    id: "who",
    say: [
      "who made this",
      "who made that",
      "who built this",
      "who built that",
      "credits",
    ],
    icon: "social:group",
  },
  {
    id: "repo",
    say: ["show (me) the repo", "repo", "source", "github"],
    icon: "icons:open-in-new",
  },
  {
    id: "issues",
    say: ["open issues", "show (me) open issues", "issues", "known problems"],
    icon: "icons:bug-report",
  },
  {
    id: "flag",
    say: [
      "flag this",
      "flag that",
      "report (this)",
      "this is a problem",
      "there is a problem",
      "report a problem",
    ],
    icon: "icons:flag",
  },
  {
    id: "lensXray",
    say: [
      "x-ray (lens)",
      "x ray (lens)",
      "x-ray mode",
      "use x-ray",
      "code lens",
    ],
    icon: "icons:code",
    lens: true,
  },
  {
    id: "lensMakers",
    say: ["makers (lens)", "makers mode", "use makers"],
    icon: "social:group",
    lens: true,
  },
  {
    id: "lensFlag",
    say: ["flag lens", "flag mode", "use flag"],
    icon: "icons:flag",
    lens: true,
  },
  {
    id: "translate",
    say: [
      "translate (this)",
      "translate lens",
      "what can i translate (here)",
      "translation",
    ],
    icon: "icons:translate",
    lens: true,
  },
  {
    id: "lensesOn",
    say: ["lenses on", "lens on", "turn on (the) lenses", "lenses back on"],
    icon: "icons:visibility",
    lens: true,
  },
  {
    id: "lensesOff",
    say: [
      "lenses off",
      "lens off",
      "turn off (the) lenses",
      "rest (the) lenses",
    ],
    icon: "icons:visibility-off",
    lens: true,
  },
  {
    id: "arOn",
    say: [
      "camera (on)",
      "ar (on)",
      "turn on (the) camera",
      "augmented reality",
      "show me as the future traveler",
    ],
    icon: "image:camera-front",
    lens: true,
  },
  {
    id: "arOff",
    say: ["camera off", "ar off", "turn off (the) camera"],
    icon: "image:camera-front",
    lens: true,
  },
  {
    id: "travel",
    say: [
      "time travel",
      "travel (in) time",
      "travel time",
      "change (the) era",
      "next era",
      "new era",
      "change (the) time period",
      "change (the) traveler",
      "next traveler",
    ],
    icon: "icons:history",
    lens: true,
  },
  {
    id: "release",
    say: ["let go", "release", "unlock", "deselect"],
    icon: "icons:close",
  },
  {
    id: "help",
    say: [
      "help",
      "what can i do (here)",
      "what can i say",
      "what do i say",
      "what can you do",
      "commands",
      "show (me) (the) commands",
    ],
    icon: "icons:help-outline",
  },
  {
    id: "sleep",
    say: ["stop listening", "mic off", "voice off", "go to sleep"],
    icon: "av:mic-off",
    lens: true,
  },
  {
    id: "gogglesOff",
    say: ["take off (the) goggles", "goggles off", "remove (the) goggles"],
    icon: "icons:close",
    lens: true,
  },
  // picking a piece by what it says: these come last
  {
    id: "whatIs",
    say: ["what is *what", "what's *what", "explain *what", "x-ray *what"],
    icon: "icons:code",
  },
  {
    id: "whoMade",
    say: ["who made *what", "who built *what"],
    icon: "social:group",
  },
  {
    id: "find",
    say: [
      "select *what",
      "show (me) *what",
      "find *what",
      "go to *what",
      "jump to *what",
      "where is *what",
      "where's *what",
      "highlight *what",
      "pick *what",
      "point at *what",
      "look at *what",
    ],
    icon: "icons:search",
  },
  // "Ok Future" and anything else: the words of a piece on the page
  {
    id: "pick",
    say: [
      WAKE_LEADS.map((w) => "(" + w + ")").join(" ") +
        " " +
        WAKE_WORD +
        " *what",
    ],
    bare: true,
    icon: "icons:search",
  },
];

/** the commands under Commands, as buttons (the lenses are in the pod) */
const BUTTONS = [
  "find",
  "up",
  "down",
  "next",
  "back",
  "what",
  "who",
  "repo",
  "issues",
  "flag",
  "release",
];

/** a command's phrase, "Hey Future" in front optional, for hal-9000 */
export const wakePhrase = registryWakePhrase;

/** a tag as it is spoken: "ddd-card" says "ddd card" */
const spoken = (tag) => String(tag || "").replace(/-/g, " ");

/**
 * What was said with the wake words taken off the front, and whether it
 * started with the name ("Ok Future, up" is { wake: true, rest: "up" })
 */
export const stripWake = (said) => {
  const parts = words(said).split(" ").filter(Boolean);
  let i = 0;
  while (i < parts.length && WAKE_LEADS.includes(parts[i])) {
    i++;
  }
  const wake = parts[i] === WAKE_WORD;
  if (wake) {
    i++;
  }
  return { wake: wake, rest: parts.slice(i).join(" ") };
};

/** words to compare: lower case, letters and digits, single spaces */
const words = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** the kinds of piece people name, and the tags that are that kind */
const MAIN = ["main", "[role=main]", "#contentcontainer", "article"];
const BANNER = ["header", "[role=banner]"];
const FOOTER = ["footer", "[role=contentinfo]"];
const NAV = ["nav", "[role=navigation]", "site-menu"];
const ASIDE = ["aside", "[role=complementary]"];
/** a tag, or a [role] / #id selector */
const isA = (el, t) =>
  t.startsWith("[") || t.startsWith("#") ? el.matches(t) : el.localName === t;
const KINDS = {
  // the parts of the page first: "body" and "content" are the content
  // area, the easy place to drill down from
  body: MAIN,
  content: MAIN,
  "content area": MAIN,
  page: MAIN,
  main: MAIN,
  "main content": MAIN,
  header: BANNER,
  banner: BANNER,
  footer: FOOTER,
  navigation: NAV,
  nav: NAV,
  sidebar: ASIDE,
  aside: ASIDE,
  article: ["article"],
  section: ["section"],
  breadcrumb: ["site-breadcrumb"],
  video: ["video-player", "video", "iframe"],
  image: ["media-image", "img", "image", "simple-img", "figure"],
  picture: ["media-image", "img", "image", "simple-img", "figure"],
  heading: ["h1", "h2", "h3", "h4", "h5", "h6"],
  title: ["h1", "h2", "h3"],
  card: ["ddd-card", "card"],
  tabs: ["a11y-tabs"],
  tab: ["a11y-tab"],
  paragraph: ["p"],
  table: ["editable-table", "table"],
  list: ["ul", "ol"],
  quote: ["blockquote", "media-quote"],
  link: ["a"],
  button: ["button", "simple-cta"],
  quiz: ["multiple-choice", "true-false-question", "short-answer-question"],
  menu: ["site-menu", "nav"],
};

/**
 * Pieces on the page that fit what was said, best first: the kind of
 * piece ("video", "card", or a tag said out loud, "grid plate"), else
 * the smallest piece holding those words. `skip` returns true for
 * anything that is not page content (the goggles themselves).
 */
export function findOnPage(said, root, skip) {
  const want = words(said)
    .replace(/^(the|a|an|that|this|my)\s+/, "")
    .trim();
  if (!want || !root) {
    return [];
  }
  const all = [];
  const walk = (node) => {
    for (const el of node.children || []) {
      if (skip && skip(el)) {
        continue;
      }
      all.push(el);
      walk(el);
      if (el.shadowRoot && el.localName.includes("-")) {
        // a piece's own inside counts too, when it is open
        walk(el.shadowRoot);
      }
    }
  };
  walk(root);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  // the kind of piece, or its tag said out loud
  const single = want.replace(/s$/, "");
  const tags = KINDS[want] || KINDS[single] || [];
  const kindOf = (el) => tags.findIndex((t) => isA(el, t));
  const byKind = all.filter(
    (el) =>
      visible(el) &&
      (kindOf(el) !== -1 ||
        words(el.localName) === want ||
        words(el.localName) === single),
  );
  if (byKind.length) {
    // the kind listed first wins: "main" over an "article" inside it
    const ranks = byKind.map(kindOf).filter((i) => i !== -1);
    if (ranks.length) {
      const best = Math.min(...ranks);
      return byKind.filter((el) => kindOf(el) === best);
    }
    return byKind;
  }
  // words on the page: the smallest piece that holds them all
  const holds = all.filter(
    (el) => visible(el) && words(el.textContent).includes(want),
  );
  return holds.filter((el) => !holds.some((o) => o !== el && el.contains(o)));
}

export class HaxcmsGogglesVoice extends I18NMixin(DDD) {
  static get tag() {
    return "haxcms-goggles-voice";
  }
  static get properties() {
    return {
      /** the haxcms-goggles drawing this */
      goggles: { type: Object, attribute: false },
      /** listening for "Future" */
      listening: { type: Boolean, reflect: true },
      /** speech is recognized on this device (null: not known) */
      onDevice: { type: Boolean, attribute: false },
      /** the list of commands is open */
      expanded: { type: Boolean, reflect: true },
      /** what the line in the strip shows: { kind, text } */
      _line: { state: true },
      /** the list opened by itself because something was not understood */
      _trying: { state: true },
      _target: { state: true },
      _held: { state: true },
      /** where the strip sits, px from the top of the window */
      _top: { state: true },
      _finding: { state: true },
      /** the speech consent panel is showing */
      _asking: { state: true },
      /** the speech bubble is showing */
      _bubble: { state: true },
      /** start listening as soon as the strip is drawn (Voice turned on) */
      autoListen: { type: Boolean, attribute: "auto-listen" },
    };
  }
  constructor() {
    super();
    this.goggles = null;
    this.listening = false;
    this.onDevice = null;
    this.expanded = false;
    this._line = null;
    this._trying = false;
    this._target = "";
    this._held = false;
    this._top = 8;
    this._finding = false;
    this._asking = false;
    this._bubble = false;
    this._speech = null;
    this.autoListen = false;
    this._found = { said: "", list: [], at: 0 };
    this.t = this.t || {};
    this.t = {
      ...this.t,
      strip: "Voice",
      listening: "Listening",
      notListening: "Listen",
      onDevice: "Speech is recognized on this device.",
      byBrowser: "Speech is recognized by your browser's speech service.",
      commands: "Commands",
      idle: 'Say a command, like "select my learning".',
      idleOff: "Click a piece, then pick a command.",
      notUnderstood: "Not a command. Try one of these:",
      tryTitle: 'Say one of these ("Hey Future" first is optional):',
      nothing: "Nothing picked",
      held: "{tag} · held",
      pointing: "{tag}",
      find: "Find",
      findLabel: "Words on the page, or a kind of piece (video, card)",
      up: "Up a level",
      down: "Drill in",
      next: "Next",
      back: "Back",
      what: "What is this",
      who: "Who made this",
      repo: "Show the repo",
      issues: "Open issues",
      translate: "Translate",
      flag: "Flag this",
      release: "Let go",
      help: "Help",
      sleep: "Stop listening",
      arOn: "Camera",
      arOff: "Camera off",
      // what the list of things to say puts in place of a piece's words
      sayWhat: "my learning",
      hello: "Hey Future",
      pick: "Ok Future, and its words",
      whatIs: "What is …",
      whoMade: "Who made …",
      lensXray: "X-ray lens",
      lensMakers: "Makers lens",
      lensFlag: "Flag lens",
      lensesOn: "Lenses on",
      lensesOff: "Lenses off",
      gogglesOff: "Take off goggles",
      travel: "Time travel",
      pointFirst: 'Click a piece first, or say "find" and its words.',
      foundOne: "Found {what}.",
      foundSome: "Found {what}: {n} of {total}. Say it again for the next.",
      foundNone: 'Nothing on the page matches "{what}".',
      nothingAbove: "Nothing above this.",
      nothingInside: "Nothing inside this.",
      nothingBeside: "Nothing next to this.",
      letGo: "Let go. Point at something, or find it.",
      blocked: "The microphone is blocked for this page.",
      speechStaysOff: "Speech stays off. Every command is under Commands.",
      unavailable: "This browser cannot recognize speech.",
      // what the Future Traveler says back, out loud and in Merlin's toast
      greeting: "I'm listening. Point at a piece, or tell me what to find.",
      movedTo: "{tag}.",
      showCode: "Here is how {tag} is made.",
      showMakers: "Here is who made {tag}.",
      openRepo: "Opening the repo for {tag}.",
      openIssues: "Opening the open issues for {tag}.",
      translateOn: "Translate lens on. Point at what you would translate.",
      flagging: "Flagging {tag}. Tell us what is wrong.",
      helpSay: "Here is what you can say.",
      missedSay: "I did not catch that. Here is what you can say.",
      goodbye: "I'll stop listening.",
      cameraOn: "Camera on. Look at it and you are the Future Traveler.",
      cameraOff: "Camera off.",
      xrayOn: "X-ray lens. Point at anything to see how it is made.",
      makersOn: "Makers lens. Point at anything to see who made it.",
      flagOn: "Flag lens. Point at what is wrong.",
      lensesOnSay: "Lenses on.",
      lensesOffSay: "Lenses off. The page works as usual.",
      gogglesOffSay: "Taking off the goggles.",
      travelSay: "Time traveling.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-goggles-voice.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this._frame = this._frame.bind(this);
    this._consent = this._consent.bind(this);
    this._interim = this._interim.bind(this);
    this._matched = this._matched.bind(this);
    this._noMatch = this._noMatch.bind(this);
    this._halState = this._halState.bind(this);
  }
  connectedCallback() {
    super.connectedCallback();
    this._raf = globalThis.requestAnimationFrame(this._frame);
    globalThis.addEventListener("hax-consent-changed", this._consent);
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // turning Voice on is asking to be listened to
    if (this.autoListen) {
      this.listen();
    }
  }
  disconnectedCallback() {
    globalThis.cancelAnimationFrame(this._raf);
    globalThis.removeEventListener("hax-consent-changed", this._consent);
    clearTimeout(this._bubbleTimer);
    const toast = this._toast();
    if (toast) {
      toast.style.removeProperty("--super-daemon-toast-top");
    }
    this._toastTop = 0;
    this.stopListening();
    super.disconnectedCallback();
  }

  /* ---------- following the goggles ---------- */
  _frame() {
    this._raf = globalThis.requestAnimationFrame(this._frame);
    const g = this.goggles;
    const el = g ? g.pointedAt : null;
    const tag = el ? el.localName : "";
    if (tag !== this._target) {
      this._target = tag;
    }
    const held = !!(g && g.pinned && el);
    if (held !== this._held) {
      this._held = held;
    }
    const top = this._anchorTop();
    if (top !== this._top) {
      this._top = top;
    }
    // the readout keeps below the strip and the lane under it where the
    // speech bubble shows (the open list of commands may cover it)
    const row = this.shadowRoot ? this.shadowRoot.querySelector(".row") : null;
    const room = row
      ? Math.round(row.getBoundingClientRect().bottom) + BUBBLE_LANE
      : 0;
    if (g && g.voiceTop !== room) {
      g.voiceTop = room;
    }
    // Merlin's toast, where the Future Traveler answers, drops in under it
    const toast = this._toast();
    if (toast && room && this._toastTop !== room) {
      this._toastTop = room;
      toast.style.setProperty("--super-daemon-toast-top", room + "px");
    }
    // what the goggles say shows in the strip's line, where speech shows
    const status = g ? g._say : "";
    if (
      status &&
      status !== this._status &&
      !(globalThis.performance.now() < (this._quietUntil || 0))
    ) {
      this._line = { kind: "note", text: status };
    }
    this._status = status;
  }

  /** Merlin's toast, once Merlin has made it */
  _toast() {
    const t = globalThis.SuperDaemonToast;
    return t && t.instance ? t.instance : null;
  }
  /**
   * Where the strip sits: over Merlin's search in the editor's top bar
   * (where Merlin opens, so it keeps out of the page's way), else just
   * under the top bar, else at the top of the window. Lists and speech
   * slide down from it.
   */
  _anchorTop() {
    // never under the goggles' pod, which sits at the very top
    const g = this.goggles;
    const pod = g && g.shadowRoot ? g.shadowRoot.querySelector(".pod") : null;
    const below = pod ? Math.round(pod.getBoundingClientRect().bottom) + 6 : 8;
    return Math.max(below, this._wantedTop());
  }
  _wantedTop() {
    const ui = globalThis.document.querySelector("haxcms-site-editor-ui");
    const search =
      ui && ui.shadowRoot
        ? ui.shadowRoot.querySelector("super-daemon-search")
        : null;
    if (search) {
      const r = search.getBoundingClientRect();
      if (r.width >= 240 && r.height > 0) {
        return Math.max(4, Math.round(r.top + r.height / 2 - STRIP_HALF));
      }
    }
    if (ui) {
      const r = ui.getBoundingClientRect();
      if (r.height > 0 && r.bottom < globalThis.innerHeight / 3) {
        return Math.round(r.bottom) + 8;
      }
    }
    return 8;
  }

  /* ---------- the commands ---------- */
  /** run a command; `heard` is the words that asked for it, `what` a find's words */
  run(id, heard, what) {
    if (heard) {
      this._say("heard", heard);
    }
    const g = this.goggles;
    const tagOf = () => spoken(g && g.pointedAt ? g.pointedAt.localName : "");
    switch (id) {
      case "hello":
        this._answer(this.t.greeting, true);
        break;
      case "find":
        this._find(what);
        break;
      case "pick":
        this._find(what, "pick");
        break;
      case "whatIs":
        this._find(what, "code");
        break;
      case "whoMade":
        this._find(what, "makers");
        break;
      case "up":
        this._step((g, el) => g.parentOf(el), "nothingAbove");
        break;
      case "down":
        this._step((g, el) => g.childOf(el), "nothingInside");
        break;
      case "next":
        this._step((g, el) => g.siblingOf(el, 1), "nothingBeside");
        break;
      case "back":
        this._step((g, el) => g.siblingOf(el, -1), "nothingBeside");
        break;
      case "what":
        if (this._lens("code")) {
          this._answer(this.t.showCode.replace("{tag}", tagOf()));
        }
        break;
      case "who":
        if (this._lens("makers")) {
          this._answer(this.t.showMakers.replace("{tag}", tagOf()));
        }
        break;
      case "repo":
        if (
          this._open(
            (el) => this.goggles.readmeOf(el) || openIssuesUrl(el.localName),
          )
        ) {
          this._answer(this.t.openRepo.replace("{tag}", tagOf()));
        }
        break;
      case "issues":
        if (this._open((el) => openIssuesUrl(el.localName))) {
          this._answer(this.t.openIssues.replace("{tag}", tagOf()));
        }
        break;
      case "translate":
        this._state({ lens: "translate", lensOn: true, person: null });
        this._answer(this.t.translateOn);
        break;
      case "lensXray":
        this._state({ lens: "code", lensOn: true, person: null });
        this._answer(this.t.xrayOn);
        break;
      case "lensMakers":
        this._state({ lens: "makers", lensOn: true, person: null });
        this._answer(this.t.makersOn);
        break;
      case "lensFlag":
        this._state({ lens: "flag", lensOn: true, person: null });
        this._answer(this.t.flagOn);
        break;
      case "lensesOn":
        this._state({ lensOn: true });
        this._answer(this.t.lensesOnSay);
        break;
      case "lensesOff":
        this._state({ lensOn: false });
        this._answer(this.t.lensesOffSay);
        break;
      case "travel":
        if (g) {
          g._nextEra();
          this._answer(this.t.travelSay, true);
        }
        break;
      case "gogglesOff":
        this._answer(this.t.gogglesOffSay, true);
        this._state({ on: false });
        break;
      case "flag":
        if (this._flag()) {
          this._answer(this.t.flagging.replace("{tag}", tagOf()));
        }
        break;
      case "arOn":
        this._state({ ar: true });
        this._answer(this.t.cameraOn);
        break;
      case "arOff":
        this._state({ ar: false });
        this._answer(this.t.cameraOff);
        break;
      case "release":
        if (g) {
          g.letGo();
          this._answer(this.t.letGo);
        }
        break;
      case "help":
        this.expanded = true;
        this._trying = false;
        this._answer(this.t.helpSay, true);
        break;
      case "sleep":
        this._answer(this.t.goodbye, true);
        this.stopListening();
        break;
    }
  }
  /**
   * The Future Traveler answers: in the strip, and while listening out loud
   * in Merlin's voice with Merlin's toast. `voiceOnly` keeps the strip's
   * line as it is (help, goodbye).
   */
  _answer(text, voiceOnly = false) {
    if (!voiceOnly) {
      this._say("note", text);
    }
    const hal = this._hal;
    if (!hal || !text) {
      return;
    }
    // the toast is sent here, never by speak() (its own is a "Listening"
    // card with Merlin's stop button), and closes on its own timer: speech
    // that ends at once (a muted voice) must not take it down unread
    hal.setToast(text, false, false);
    const halToast = hal.toast;
    hal.toast = false;
    hal.speak(text, false, true);
    hal.toast = halToast;
  }
  _say(kind, text) {
    this._line = { kind: kind, text: text };
    // what is said shows in the bubble over the strip: while talking, then
    // for a moment after
    if (kind === "live" || kind === "heard" || kind === "missed") {
      this._speech = { kind: kind, text: text };
      this._bubble = true;
      clearTimeout(this._bubbleTimer);
      if (kind !== "live") {
        this._bubbleTimer = setTimeout(() => {
          this._bubble = false;
        }, 3500);
      }
    }
    // what a command says is not covered by the goggles' own "holding still"
    this._quietUntil =
      kind === "idle" ? 0 : globalThis.performance.now() + 1500;
  }
  _state(next) {
    this.goggles.constructor.state.set(next);
  }
  /** what the goggles point at, held still: a command holds it first */
  _hold() {
    const g = this.goggles;
    const el = g ? g.pointedAt : null;
    if (!el) {
      this._answer(this.t.pointFirst);
      return null;
    }
    if (!g.pinned) {
      g.holdOn(el);
    }
    return el;
  }
  _step(to, none) {
    const el = this._hold();
    if (!el) {
      return;
    }
    const next = to(this.goggles, el);
    if (next) {
      this.goggles.holdOn(next);
      this._answer(this.t.movedTo.replace("{tag}", spoken(next.localName)));
    } else {
      this._answer(this.t[none]);
    }
  }
  _lens(id) {
    const el = this._hold();
    if (el) {
      this._state({ lens: id, lensOn: true, person: null });
      this.goggles.holdOn(el);
    }
    return !!el;
  }
  _open(url) {
    const el = this._hold();
    if (el) {
      globalThis.open(url(el), "_blank", "noopener");
    }
    return !!el;
  }
  _flag() {
    const el = this._hold();
    if (el) {
      this._state({ lens: "flag", lensOn: true, person: null });
      this.goggles.flag(el);
    }
    return !!el;
  }
  /**
   * Pick a piece by what it says or what kind it is; again for the next
   * one. `then` shows it in a lens ("code", "makers"); "pick" is "Ok
   * Future" and words: words that match nothing were not for a piece, so
   * they open the list of things to say instead.
   */
  _find(what, then) {
    const g = this.goggles;
    const said = words(what);
    if (!g || !said) {
      this.expanded = true;
      return;
    }
    if (said !== this._found.said) {
      const list = findOnPage(
        said,
        globalThis.document.body,
        (el) => el === g || el.localName === "haxcms-goggles",
      );
      this._found = { said: said, list: list, at: 0 };
    } else {
      this._found.at = (this._found.at + 1) % (this._found.list.length || 1);
    }
    const { list, at } = this._found;
    if (!list.length) {
      if (then === "pick") {
        this._missed(WAKE_WORD + " " + what);
        return;
      }
      this._answer(this.t.foundNone.replace("{what}", what));
      return;
    }
    if (then === "code" || then === "makers") {
      this._state({ lens: then, lensOn: true, person: null });
    } else if (g.lens !== "code" && g.lens !== "makers") {
      this._state({ lens: "code", lensOn: true, person: null });
    }
    g.holdOn(list[at]);
    if (then === "code" || then === "makers") {
      this._answer(
        (then === "code" ? this.t.showCode : this.t.showMakers).replace(
          "{tag}",
          what,
        ),
      );
      return;
    }
    this._answer(
      list.length === 1
        ? this.t.foundOne.replace("{what}", what)
        : this.t.foundSome
            .replace("{what}", what)
            .replace("{n}", at + 1)
            .replace("{total}", list.length),
    );
  }

  /* ---------- listening, through Merlin's hal-9000 ---------- */
  async listen() {
    await import("@haxtheweb/super-daemon/super-daemon.js");
    const merlin = globalThis.SuperDaemonManager.requestAvailability();
    merlin.voiceSearch = true;
    await merlin.updateComplete;
    // hal-9000 loads the first time voice is wanted
    for (let i = 0; i < 40 && !merlin.hal; i++) {
      await new Promise((r) => setTimeout(r, 50));
    }
    const hal = merlin.hal;
    if (!hal) {
      this._say("note", this.t.unavailable);
      return;
    }
    if (await hal.needsSpeechConsent()) {
      // the same consent panel Merlin shows, here in the strip; listening
      // starts once it is allowed, and Merlin itself never opens
      await import("@haxtheweb/hax-consent-gate/hax-consent-gate.js");
      this._asking = true;
      return;
    }
    this._asking = false;
    this._hal = hal;
    this._halWas = { toast: hal.toast };
    hal.addEventListener("hal-9000-interim", this._interim);
    hal.addEventListener("hal-9000-matched", this._matched);
    hal.addEventListener("hal-9000-no-match", this._noMatch);
    hal.addEventListener("hal-9000-listening-state", this._halState);
    // the strip is where listening shows: no Merlin card
    hal.toast = false;
    // the goggles' commands, with Merlin's muted while Voice listens:
    // nothing said here reaches Merlin's search or its other commands
    voiceCommands.register(FEATURE, {
      wake: true,
      priority: 10,
      mutes: ["merlin", "hal-9000"],
      commands: GOGGLES_VOICE_COMMANDS.map((cmd) => ({
        ...cmd,
        // a find's words are the last thing it caught
        run: (...caught) => this.run(cmd.id, "", caught[caught.length - 1]),
      })),
    });
    voiceCommands.want(FEATURE, true);
    this.listening = true;
    const listener = hal.listener;
    this.onDevice =
      listener && typeof listener.onDevice === "boolean"
        ? listener.onDevice
        : null;
    this._say("idle", "");
    this._answer(this.t.greeting, true);
  }
  stopListening() {
    const hal = this._hal;
    if (hal) {
      hal.removeEventListener("hal-9000-interim", this._interim);
      hal.removeEventListener("hal-9000-matched", this._matched);
      hal.removeEventListener("hal-9000-no-match", this._noMatch);
      hal.removeEventListener("hal-9000-listening-state", this._halState);
      if (this._halWas) {
        hal.toast = this._halWas.toast;
      }
    }
    voiceCommands.unregister(FEATURE);
    this._hal = null;
    this.listening = false;
  }
  /** the consent panel in the strip was answered */
  _consent(e) {
    const d = e.detail || {};
    if (!this._asking || d.service !== "speech") {
      return;
    }
    this._asking = false;
    if (d.value === "allow") {
      this.listen();
    } else {
      this._say("note", this.t.speechStaysOff);
    }
  }
  _toggleListening() {
    if (this._asking) {
      // pressed again while asking: not now
      this._asking = false;
      return;
    }
    if (this.listening) {
      this.stopListening();
    } else {
      this.listen();
    }
  }
  /** words so far: they show live, and the list of things to try folds away */
  _interim(e) {
    const text = e.detail && e.detail.text;
    if (text) {
      this._say("live", text);
      if (this._trying) {
        this._trying = false;
        this.expanded = false;
      }
    }
  }
  /** a command was heard: what was said shows, without "Ok Future" */
  _matched(e) {
    const said = stripWake(e.detail && e.detail.transcript);
    this._say("heard", said.rest || WAKE_WORD);
  }
  /** something was said that no command took */
  _noMatch(e) {
    const heard = ((e.detail && e.detail.alternatives) || [])[0] || "";
    // talk that is not for the goggles is left alone
    if (!stripWake(heard).wake) {
      this._say("idle", "");
      return;
    }
    this._missed(heard);
  }
  /** said to the goggles but not a command: what to say instead */
  _missed(heard) {
    this._say("missed", heard);
    if (!this.expanded) {
      this._trying = true;
      this.expanded = true;
    }
    this._answer(this.t.missedSay, true);
  }
  _halState(e) {
    const state = e.detail && e.detail.state;
    if (state === "blocked" || state === "unavailable") {
      this.stopListening();
      this._say("note", this.t[state]);
    }
  }

  /* ---------- drawing ---------- */
  _renderLine() {
    const line = this._line;
    const speech =
      line &&
      (line.kind === "live" || line.kind === "heard" || line.kind === "missed");
    // what was said is shown in the bubble; the line keeps it for screen readers
    if (speech && this._bubble) {
      return html`<span class="line quiet"
          >${line.kind === "missed" ? this.t.notUnderstood : this.t.idle}</span
        ><span class="sr-only">“${line.text}”</span>`;
    }
    if (!line || line.kind === "idle" || !line.text) {
      return html`<span class="line quiet"
        >${this.listening ? this.t.idle : this.t.idleOff}</span
      >`;
    }
    return html`<span class="line ${line.kind}"
      >${
        line.kind === "live" || line.kind === "heard" || line.kind === "missed"
          ? html`“${line.text}”`
          : line.text
      }</span
    >`;
  }
  _tryList() {
    return GOGGLES_VOICE_COMMANDS.filter(
      (c) => !c.bare && c.id !== "sleep" && c.id !== "arOff",
    ).map((c) => voicePhraseLabel(c.say[0], this.t.sayWhat));
  }
  render() {
    const target = this._target
      ? (this._held ? this.t.held : this.t.pointing).replace(
          "{tag}",
          this._target,
        )
      : this.t.nothing;
    return html`
      <section
        class="strip"
        style="top:${this._top}px"
        aria-label="${this.t.strip}"
      >
        <div class="row">
          <button
            type="button"
            class="chip mic"
            aria-pressed="${this.listening ? "true" : "false"}"
            title="${
              this.listening
                ? this.onDevice === false
                  ? this.t.byBrowser
                  : this.onDevice === true
                    ? this.t.onDevice
                    : ""
                : ""
            }"
            @click="${this._toggleListening}"
          >
            <span class="dot" aria-hidden="true"></span
            ><span
              >${this.listening ? this.t.listening : this.t.notListening}</span
            >
          </button>
          <div class="said" role="status" aria-live="polite">
            ${this._renderLine()}
          </div>
          <span class="target ${this._held ? "held" : ""}">${target}</span>
          <button
            type="button"
            class="chip toggle"
            aria-expanded="${this.expanded ? "true" : "false"}"
            aria-controls="more"
            @click="${() => {
              this.expanded = !this.expanded;
              this._trying = false;
            }}"
          >
            <simple-icon-lite
              icon="${this.expanded ? "icons:expand-less" : "icons:expand-more"}"
            ></simple-icon-lite
            ><span>${this.t.commands}</span>
          </button>
        </div>
        ${
          this._asking
            ? html`<div class="ask">
                <hax-consent-gate
                  variant="panel"
                  service="speech"
                ></hax-consent-gate>
              </div>`
            : nothing
        }
        ${
          this.expanded
            ? html`<div class="more" id="more">
                ${
                  this._trying
                    ? html`<p class="try-title">${this.t.notUnderstood}</p>
                        <p class="try">
                          ${this._tryList().map(
                            (s) => html`<span>“${s}”</span>`,
                          )}
                        </p>`
                    : html`${
                          this.listening
                            ? html`<p class="try-title">${this.t.tryTitle}</p>`
                            : nothing
                        }
                        <div
                          class="cmds"
                          role="toolbar"
                          aria-label="${this.t.commands}"
                        >
                          ${BUTTONS.map((id) =>
                            GOGGLES_VOICE_COMMANDS.find((c) => c.id === id),
                          ).map(
                            (c) =>
                              html`<button
                                type="button"
                                class="cmd"
                                aria-pressed="${
                                  c.id === "find"
                                    ? this._finding
                                      ? "true"
                                      : "false"
                                    : nothing
                                }"
                                @click="${() =>
                                  c.id === "find"
                                    ? this._askFind()
                                    : this.run(c.id, this.t[c.id])}"
                              >
                                <simple-icon-lite
                                  icon="${c.icon}"
                                ></simple-icon-lite
                                ><span>${this.t[c.id]}</span>
                              </button>`,
                          )}
                        </div>
                        ${
                          this._finding
                            ? html`<div
                                class="findrow"
                                @keydown="${this._typedFind}"
                              >
                                <simple-fields-field
                                  id="findtext"
                                  type="textfield"
                                  label="${this.t.findLabel}"
                                ></simple-fields-field>
                                <button
                                  type="button"
                                  class="cmd"
                                  @click="${this._typedFind}"
                                >
                                  <simple-icon-lite
                                    icon="icons:search"
                                  ></simple-icon-lite
                                  ><span>${this.t.find}</span>
                                </button>
                              </div>`
                            : nothing
                        }`
                }
              </div>`
            : nothing
        }
        ${
          this._bubble && this._speech
            ? html`<div class="bubble ${this._speech.kind}" aria-hidden="true">
                <span class="bars"><i></i><i></i><i></i></span>
                <span class="words">“${this._speech.text}”</span>
              </div>`
            : nothing
        }
      </section>
    `;
  }
  /** Find by click: a field opens to type what to look for */
  async _askFind() {
    this._finding = !this._finding;
    if (this._finding) {
      await this.updateComplete;
      const field = this.shadowRoot.querySelector("#findtext");
      if (field) {
        field.focus();
      }
    }
  }
  _typedFind(e) {
    if (e.key && e.key !== "Enter") {
      return;
    }
    const field = this.shadowRoot.querySelector("#findtext");
    const what = field ? String(field.value || "").trim() : "";
    if (what) {
      this.run("find", "", what);
    }
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          position: fixed;
          inset: 0;
          pointer-events: none;
          display: block;
          font-family: var(--ddd-font-navigation);
          color: var(--ddd-theme-default-white, #fff);
        }
        .strip {
          position: fixed;
          left: 50%;
          transform: translateX(-50%);
          width: min(680px, calc(100vw - 16px));
          box-sizing: border-box;
          pointer-events: auto;
          background: var(--haxcms-goggles-band);
          border: var(--ddd-border-size-sm, 2px) solid
            var(--haxcms-goggles-lens);
          border-radius: var(--ddd-radius-md, 12px);
          box-shadow: var(--ddd-boxShadow-md);
          padding: var(--ddd-spacing-1, 4px) var(--ddd-spacing-2, 8px);
        }
        /* what opens from the strip slides down out of it */
        @media (prefers-reduced-motion: no-preference) {
          .more,
          .ask,
          .bubble {
            animation: slide-down 0.18s ease-out;
          }
        }
        @keyframes slide-down {
          from {
            opacity: 0;
            translate: 0 -8px;
          }
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
        .bubble {
          position: absolute;
          left: 50%;
          top: calc(100% + var(--ddd-spacing-3, 12px));
          transform: translateX(-50%);
          max-width: calc(100% - 16px);
          box-sizing: border-box;
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3, 12px);
          padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-4, 16px);
          background: var(--hax-ui-surface, #1a1a1a);
          color: var(--hax-ui-text, #fff);
          border: var(--ddd-border-size-sm, 2px) solid
            var(--haxcms-goggles-lens);
          border-radius: var(--ddd-radius-md, 12px);
          box-shadow: var(--ddd-boxShadow-md);
          pointer-events: none;
        }
        .bubble::after {
          content: "";
          position: absolute;
          left: 50%;
          bottom: 100%;
          width: 12px;
          height: 12px;
          background: inherit;
          border-left: inherit;
          border-top: inherit;
          transform: translate(-50%, 6px) rotate(45deg);
        }
        .bubble .words {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: var(--ddd-font-size-xs, 20px);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .bubble.live .words {
          font-style: italic;
          font-weight: var(--ddd-font-weight-regular, 400);
        }
        .bubble.missed {
          border-style: dashed;
        }
        .bars {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          height: 16px;
          flex: none;
        }
        .bars i {
          display: block;
          width: 3px;
          height: 100%;
          background: var(--haxcms-goggles-lens);
          border-radius: 2px;
        }
        .bars i:nth-child(2) {
          height: 60%;
        }
        .bars i:nth-child(3) {
          height: 80%;
        }
        @media (prefers-reduced-motion: no-preference) {
          .bubble.live .bars i {
            animation: talk 0.9s ease-in-out infinite;
          }
          .bubble.live .bars i:nth-child(2) {
            animation-delay: 0.15s;
          }
          .bubble.live .bars i:nth-child(3) {
            animation-delay: 0.3s;
          }
        }
        @keyframes talk {
          50% {
            transform: scaleY(0.35);
          }
        }
        .ask {
          margin-top: var(--ddd-spacing-2, 8px);
          padding: var(--ddd-spacing-2, 8px);
          background: var(--hax-ui-surface, #fff);
          color: var(--hax-ui-text, #000);
          border-radius: var(--hax-ui-radius, 4px);
        }
        /* sized like Merlin's: the strip is the frame, no second backdrop */
        .ask hax-consent-gate {
          --hax-consent-gate-aspect: auto;
          --hax-consent-gate-backdrop: transparent;
          --hax-consent-gate-padding: 0;
        }
        .row {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          min-height: 32px;
        }
        .chip,
        .cmd {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          min-height: 28px;
          padding: 0 var(--ddd-spacing-2, 8px);
          border-radius: var(--ddd-radius-rounded, 999px);
          /* the era's button colors, like the pod's */
          border: 1px solid var(--haxcms-goggles-button-ink, #fff);
          background: var(--haxcms-goggles-button, #262626);
          color: var(--haxcms-goggles-button-ink, #fff);
          font-family: var(--ddd-font-navigation);
          font-size: var(--hax-ui-admin-font-size-xs, 12px);
          white-space: nowrap;
          cursor: pointer;
          flex: none;
          /* a pressed state swaps ink and fill at once: no in-between where
             dark text sits on a dark fill */
          transition: none;
        }
        .chip *,
        .cmd * {
          transition: none;
        }
        .chip:hover,
        .cmd:hover {
          background: color-mix(
            in srgb,
            var(--haxcms-goggles-button, #262626) 70%,
            var(--ddd-theme-default-black, #000)
          );
        }
        .chip:focus-visible,
        .cmd:focus-visible {
          outline: 2px solid var(--haxcms-goggles-lens);
          outline-offset: 2px;
        }
        .mic[aria-pressed="true"],
        .cmd[aria-pressed="true"] {
          background: var(--haxcms-goggles-button-ink, #fff);
          color: var(--haxcms-goggles-button, #000);
          border-color: var(--haxcms-goggles-button, #000);
          font-weight: var(--ddd-font-weight-bold, 700);
          box-shadow: 0 0 0 2px var(--haxcms-goggles-lens);
        }
        .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          border: 2px solid currentColor;
        }
        .mic[aria-pressed="true"] .dot {
          background: var(--ddd-theme-default-original87Pink, #e4007c);
          border-color: var(--ddd-theme-default-original87Pink, #e4007c);
        }
        @media (prefers-reduced-motion: no-preference) {
          .mic[aria-pressed="true"] .dot {
            animation: live 1.6s ease-in-out infinite;
          }
        }
        @keyframes live {
          50% {
            opacity: 0.35;
          }
        }
        .said {
          flex: 1 1 auto;
          min-width: 0;
          overflow: hidden;
        }
        .line {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: var(--ddd-font-size-4xs, 16px);
        }
        .line.quiet,
        .line.live {
          font-style: italic;
        }
        .line.heard {
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .target {
          flex: none;
          max-width: 30%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-family: var(--ddd-font-mono, monospace);
          font-size: var(--hax-ui-admin-font-size-xs, 12px);
        }
        .target.held {
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .more {
          border-top: 1px solid
            color-mix(
              in srgb,
              var(--ddd-theme-default-white, #fff) 40%,
              transparent
            );
          padding: var(--ddd-spacing-2, 8px) 0 var(--ddd-spacing-1, 4px);
          margin-top: var(--ddd-spacing-1, 4px);
          max-height: 50dvh;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .try-title {
          margin: 0 0 var(--ddd-spacing-1, 4px);
          font-size: var(--hax-ui-admin-font-size-xs, 12px);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .try {
          margin: 0;
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-1, 4px) var(--ddd-spacing-3, 12px);
          font-family: var(--ddd-font-mono, monospace);
          font-size: var(--hax-ui-admin-font-size-xs, 12px);
        }
        .findrow {
          display: flex;
          align-items: flex-end;
          gap: var(--ddd-spacing-2, 8px);
          margin-top: var(--ddd-spacing-2, 8px);
          padding: var(--ddd-spacing-2, 8px);
          background: var(--hax-ui-surface, #fff);
          color: var(--hax-ui-text, #000);
          border-radius: var(--hax-ui-radius, 4px);
        }
        .findrow simple-fields-field {
          flex: 1 1 auto;
        }
        .cmds {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
        }
        .cmds .cmd {
          min-height: 26px;
          padding: 0 6px;
          font-size: 11px;
        }
        .chip simple-icon-lite,
        .cmd simple-icon-lite {
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
          --simple-icon-color: currentColor;
        }
        @media (max-width: 600px) {
          .target {
            display: none;
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(HaxcmsGogglesVoice.tag, HaxcmsGogglesVoice);
