/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminStyles } from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import {
  HaxUiDialogTitlebarStyles,
  presentWebDialogSurface,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "web-dialog/index.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/rpg-character/rpg-character.js";
import {
  loadAvatarCode,
  AVATAR_EVENT,
} from "@haxtheweb/rpg-character/lib/rpg-character-avatar.js";
import {
  futureTraveler,
  HAX_TRAVELER_ERAS,
} from "@haxtheweb/hax-network-bar/lib/hax-future-traveler.js";
import { store } from "./AppHaxStore.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";

/**
 * Where the tour remembers it was finished or skipped: a preference in the
 * user-scaffold profile, with the browser's other HAX settings, so seeing
 * or clearing every setting covers it. One entry per person, so each person
 * on a shared browser gets the tour once: { [userName]: "done" | "skipped" }
 */
export const GETTING_STARTED_PREFERENCE = "app-hax.gettingStarted";

function gettingStartedRecord() {
  const seen = readPreference(GETTING_STARTED_PREFERENCE, {});
  return seen && typeof seen === "object" ? seen : {};
}

/**
 * Whether this person has finished or skipped the tour. Storage that is off
 * answers false, so the tour shows rather than never showing.
 * @param {string} userName
 * @returns {boolean}
 */
export function hasSeenGettingStarted(userName) {
  return !!gettingStartedRecord()[userName || ""];
}

/**
 * Address parameters that already open something on the workbench: a shared
 * design browser, a site name, an admin screen, or a Kit's create dialog
 * (`?use-case=blank-site`, the links haxtheweb.org sends people in on). The
 * tour never opens by itself over one of these: two dialogs at once leave
 * the one that was asked for unusable until the tour is closed
 * (haxtheweb/issues#3593). It stays unseen, so it opens on the next visit
 * that asks for nothing.
 */
export const ADDRESS_ASKS_FOR = ["browse", "name", "admin", "use-case"];

/**
 * Whether the address asks the workbench to open something
 * @param {string} search the address's query string
 * @returns {boolean}
 */
export function addressAsksForSomething(search) {
  const params = new URLSearchParams(typeof search === "string" ? search : "");
  return ADDRESS_ASKS_FOR.some((name) => params.has(name));
}

/**
 * Remember that this person finished or skipped the tour, or forget it
 * @param {string} userName
 * @param {string} how "done", "skipped", or "" to forget
 */
export function markGettingStarted(userName, how) {
  const seen = { ...gettingStartedRecord() };
  if (how) {
    seen[userName || ""] = how;
  } else {
    delete seen[userName || ""];
  }
  // storage can be off; the tour then just opens again next time
  writePreference(
    GETTING_STARTED_PREFERENCE,
    Object.keys(seen).length ? seen : undefined,
  );
}

/** the five stops, in order */
const STEPS = ["welcome", "kits", "drop", "goggles", "crew"];

/** stars in the welcome sky: x %, y %, delay ms */
const STARS = [
  [6, 14, 0],
  [18, 30, 300],
  [29, 9, 900],
  [41, 24, 150],
  [52, 6, 600],
  [63, 20, 1100],
  [74, 11, 450],
  [86, 27, 800],
  [94, 8, 200],
  [12, 46, 1300],
  [90, 44, 700],
];

/** the crew on the last stop: who they are and what they brought */
const CREW = [
  { seed: "hax-lab-ada", pet: "dog", side: "l2" },
  { seed: "hax-lab-grace", preset: "sparkle-selects", side: "l1" },
  { seed: "hax-lab-katherine", item: "book", pet: "cat", side: "r2" },
];

/** the eras the traveler pops through on the last stop */
const ERA_RING = ["steam", "deco", "rainbow", "neon", "web", "terminal"];

/**
 * `app-hax-getting-started`
 * The dashboard's first-run tour: five happy stops that show a new person
 * what HAX does and where to start (a Kit, a dropped file, the goggles'
 * search and commands, and the crew), each with a real action. The person
 * is the star: their own character (the one in the top bar) is in every
 * scene. app-hax opens it once for everyone who has not seen it, and any
 * time from Merlin ("Getting started tour").
 * @element app-hax-getting-started
 */
export class AppHaxGettingStarted extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "app-hax-getting-started";
  }

  constructor() {
    super();
    this.open = false;
    this.step = 0;
    this.goggled = false;
    this.small = false;
    this._play = 0;
    // from the traveler's hand to the person's head, measured once drawn
    this._handoff = { dx: -220, dy: 0 };
    this._era = "now";
    this.t = {
      ...(this.t || {}),
      gettingStarted: "Getting started",
      closeTour: "Close the tour",
      stepOf: "Step {step} of {total}",
      goToStep: "Go to step {step}: {title}",
      next: "Next",
      back: "Back",
      skipTour: "Skip tour",
      letsGo: "Let's go!",
      playAgain: "Play again",
      you: "you",
      welcomeTitle: "You made it to the future!",
      welcomeBody:
        "Welcome to HAX, {name}! This is where you build, remix and share websites without needing to know how the web works. Grab your goggles: here are five quick things to get you going.",
      welcomeScene:
        "The Future Traveler hands your character his headset and it goes on like his own. Once it is on, the lenses show the World of Tomorrow.",
      welcomeBubble: "Try these on!",
      customizeCharacter: "Customize my character",
      kitsTitle: "Start with a Kit",
      kitsBody:
        "Kits are ready-made starter sites: an online course, a blog, a portfolio and more. Pick one, give it a name and you have a real site in seconds. Blank Kit starts from scratch, and you can change everything later.",
      kitsScene:
        "Your character and a builder put a web page together block by block while Kits float by.",
      showKits: "Show me the Kits",
      kitCourse: "Online Course",
      kitBlog: "Blog",
      kitPortfolio: "Art Portfolio",
      tada: "Ta-da!",
      blankKit: "Blank Kit",
      import: "Import",
      okFuture: '"Ok Future"',
      dropTitle: "Already have stuff? Drop it in",
      dropBody:
        "Drop a Word doc, PDF, slides, a spreadsheet or Markdown anywhere on this page and HAX turns it into a site. Coming from somewhere else? Import brings it over.",
      dropScene:
        "Files fall into a drop zone, a brand new site pops out the other side and your character cheers.",
      seeImport: "See import options",
      gogglesTitle: "Your goggles find anything",
      gogglesBody:
        "The bar at the top is Search and commands. Type what you want, a Kit, a site, a setting, and HAX finds it or does it.",
      gogglesKeys: "Press {keys} to open it from anywhere.",
      gogglesVoice: 'Got a mic? Just say "Ok Future".',
      gogglesScene:
        "The Future Traveler's goggles light up and commands float out of the lenses, while your character wears the headset too.",
      tryIt: "Try it now",
      crewTitle: "Join the crew",
      crewBody:
        "HAX is built in the open by students, faculty and people everywhere, and there's a seat for you. Wear the goggles to flag a bug, fix a translation or see who built what. Learn with the tutorials, and come say hi on Discord.",
      crewScene:
        "Your character cheers with a crew and the Future Traveler while he pops through the eras.",
      gogglesContribute: "Contribute with the goggles",
      userTutorials: "User Tutorials",
      joinHaxCommunity: "Join HAX community",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../locales/app-hax-getting-started.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this._mq = globalThis.matchMedia
      ? globalThis.matchMedia("(max-width: 520px)")
      : null;
    this._onMq = () => {
      this.small = !!(this._mq && this._mq.matches);
    };
    this._onKey = this._onKey.bind(this);
    // the person's saved character, kept current if they change it
    this._avatarCode = "";
    this._onAvatarChanged = (e) => {
      if (e.detail && e.detail.userName === this._name) {
        this._avatarCode = e.detail.code || "";
        this.requestUpdate();
      }
    };
  }

  static get properties() {
    return {
      ...super.properties,
      open: { type: Boolean, reflect: true },
      step: { type: Number },
      goggled: { type: Boolean },
      small: { type: Boolean },
      _play: { type: Number },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    if (this._mq) {
      this._mq.addEventListener("change", this._onMq);
    }
    this._onMq();
    globalThis.addEventListener(AVATAR_EVENT, this._onAvatarChanged);
  }

  disconnectedCallback() {
    if (this._mq) {
      this._mq.removeEventListener("change", this._onMq);
    }
    globalThis.removeEventListener(AVATAR_EVENT, this._onAvatarChanged);
    super.disconnectedCallback();
  }

  /**
   * Open the tour, at a stop if given (0 based)
   * @param {number} step
   */
  openTour(step = 0, quiet = false) {
    this.step = Math.max(0, Math.min(STEPS.length - 1, Number(step) || 0));
    this.goggled = false;
    // the headset is drawn in the era the person last left the Future
    // Traveler in, as site creation does
    // the era setting (HAX_TRAVELER_ERA_KEY in hax-future-traveler-mark)
    this._era = readPreference("hax.travelerEra", "now") || "now";
    this._avatarCode = loadAvatarCode(this._name, {
      avatarCode: store.user ? store.user.avatarCode : "",
    });
    this._play++;
    this.open = true;
    if (!quiet) {
      this._sound("coin2");
    }
    // web-dialog moves focus to its first control as it opens; land on the
    // stop's heading instead so it is read first
    this.updateComplete.then(() => setTimeout(() => this._focusHeading(), 120));
  }

  /**
   * Close the tour. Finishing or skipping it marks it seen, so it does not
   * open on its own again; Merlin can always bring it back.
   * @param {string} how "done", "skipped" or "" (closed for an action)
   */
  closeTour(how = "") {
    if (how) {
      markGettingStarted(this._name, how);
    }
    this.open = false;
    // closed for an action: that action decides where focus goes
    if (how) {
      this._keepFocus();
    }
  }

  /**
   * The tour opens on its own after sign in, with nothing focused, so the
   * dialog had nothing to give focus back to and it fell to the page body
   * (WCAG 2.4.3). When that happens, the workbench's main area takes it,
   * so the next Tab starts at the Kits instead of the top of the page.
   */
  async _keepFocus() {
    await this.updateComplete;
    await new Promise((r) => globalThis.requestAnimationFrame(() => r()));
    let active = globalThis.document.activeElement;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    const doc = globalThis.document;
    if (active && active !== doc.body && active !== doc.documentElement) {
      return;
    }
    const main =
      store.appEl && store.appEl.shadowRoot
        ? store.appEl.shadowRoot.querySelector("main")
        : null;
    if (main && typeof main.focus === "function") {
      main.focus({ preventScroll: true });
    }
  }

  _sound(name) {
    if (store.appEl && store.appEl.playSound) {
      store.appEl.playSound(name);
    }
  }

  _go(step) {
    const next = Math.max(0, Math.min(STEPS.length - 1, step));
    if (next === this.step) {
      return;
    }
    this.step = next;
    this.goggled = false;
    this._play++;
    this._sound("click");
    this.updateComplete.then(() => this._focusHeading());
  }

  _focusHeading() {
    const h = this.shadowRoot && this.shadowRoot.querySelector("#stop-title");
    if (h) {
      h.focus({ preventScroll: true });
    }
  }

  _onKey(e) {
    if (!this.open || e.altKey || e.ctrlKey || e.metaKey) {
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      this._go(this.step + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      this._go(this.step - 1);
    }
  }

  _finish() {
    this.closeTour("done");
    this._sound("success");
    // the dashboard's own confetti, the same pop as a new site
    if (store.appEl && store.appEl.shadowRoot) {
      import("@haxtheweb/multiple-choice/lib/confetti-container.js").then(
        () => {
          const c = store.appEl.shadowRoot.querySelector("#confetti");
          if (c) {
            c.removeAttribute("popped");
            setTimeout(() => c.setAttribute("popped", ""), 0);
          }
        },
      );
    }
  }

  /** the user's name, as the top bar shows it */
  get _name() {
    return store.user && store.user.name ? store.user.name : this.t.you;
  }

  /** Merlin's open keys, written the way its field chip writes them */
  get _keys() {
    const sdi = SuperDaemonInstance;
    if (!sdi || !sdi.key1) {
      return "";
    }
    return sdi.key2 === "Shift" ? `${sdi.key1}⇧` : `${sdi.key1}+${sdi.key2}`;
  }

  // ---------------------------------------------------------------- actions
  _customizeCharacter() {
    this.closeTour();
    const menu =
      store.appEl && store.appEl.shadowRoot
        ? store.appEl
        : globalThis.document.querySelector("app-hax");
    if (menu && menu._openCharacterBuilderGuarded) {
      menu._openCharacterBuilderGuarded();
    }
  }

  _showKits() {
    this.closeTour();
    const app = store.appEl || globalThis.document.querySelector("app-hax");
    const filter =
      app && app.shadowRoot
        ? app.shadowRoot.querySelector("app-hax-use-case-filter")
        : null;
    const root = filter && filter.shadowRoot;
    const section = root ? root.querySelector(".quick-create") : null;
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
      const first = section.querySelector("app-hax-use-case");
      if (first) {
        setTimeout(() => {
          const btn =
            (first.shadowRoot &&
              first.shadowRoot.querySelector("button, a, [tabindex]")) ||
            first;
          btn.focus();
        }, 400);
      }
    }
  }

  _seeImport() {
    this.closeTour();
    const app = store.appEl || globalThis.document.querySelector("app-hax");
    if (app && app.showImportOptions) {
      app.showImportOptions();
    }
  }

  _tryMerlin() {
    this.closeTour();
    const app = store.appEl || globalThis.document.querySelector("app-hax");
    if (app && app._openDashboardMerlin) {
      app._openDashboardMerlin();
    }
  }

  _contribute() {
    this.closeTour();
    const app = store.appEl || globalThis.document.querySelector("app-hax");
    if (app && app.contributeWithGoggles) {
      app.contributeWithGoggles();
    }
  }

  _open(url) {
    globalThis.open(url, "_blank", "noopener");
  }

  // ----------------------------------------------------------------- styles
  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminStyles,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          display: contents;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        web-dialog {
          --dialog-width: 640px;
          --dialog-max-width: calc(100vw - var(--ddd-spacing-8, 32px));
          --dialog-max-height: calc(100dvh - var(--ddd-spacing-8, 32px));
          --dialog-border-radius: var(--hax-ui-radius-lg);
          z-index: var(--ddd-z-modal, 10000);
        }
        web-dialog::part(backdrop) {
          background: rgba(0, 0, 0, 0.6);
        }
        web-dialog::part(dialog) {
          display: flex;
          flex-direction: column;
          background: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          border-radius: var(--hax-ui-radius-lg);
          box-shadow: var(--hax-ui-shadow-popover);
          padding: 0;
          overflow: hidden;
        }
        .hax-ui-dialog-title {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2, 8px);
          --simple-icon-width: 20px;
          --simple-icon-height: 20px;
        }
        .body {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        /* the same height on every stop, so Next never moves */
        .copy {
          padding: var(--ddd-spacing-4, 16px) var(--ddd-spacing-5, 20px)
            var(--ddd-spacing-5, 20px);
          min-height: 236px;
          box-sizing: border-box;
        }
        .step-indicator {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          margin-bottom: var(--ddd-spacing-2, 8px);
        }
        .step-label {
          flex: 1;
          white-space: nowrap;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .dots {
          display: inline-flex;
          margin-inline-start: auto;
        }
        @media (max-width: 360px) {
          .step-indicator {
            flex-wrap: wrap;
          }
        }
        .step-dot {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 24px;
          padding: 0;
          margin: 0;
          border: 0;
          background: transparent;
          cursor: pointer;
          border-radius: var(--hax-ui-radius);
        }
        .step-dot::before {
          content: "";
          display: block;
          width: var(--ddd-spacing-6, 24px);
          height: var(--ddd-spacing-1, 4px);
          border-radius: var(--hax-ui-radius-pill);
          background: var(--hax-ui-line-strong);
          transition:
            background-color var(--hax-ui-duration) var(--hax-ui-easing),
            height var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .step-dot:hover::before {
          height: 6px;
        }
        .step-dot.completed::before {
          background: var(--hax-ui-success);
        }
        .step-dot[aria-current="step"]::before {
          background: var(--hax-ui-accent-strong);
          height: 6px;
        }
        .step-dot:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        h3 {
          margin: 0 0 var(--ddd-spacing-2, 8px);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-s, 24px);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.2;
          color: var(--hax-ui-text);
        }
        /* the heading takes focus only so it is read first; it is not a control */
        h3:focus,
        h3:focus-visible {
          outline: none;
        }
        p {
          margin: 0 0 var(--ddd-spacing-2, 8px);
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.5;
          color: var(--hax-ui-text);
        }
        p.muted {
          color: var(--hax-ui-text-muted);
        }
        kbd {
          display: inline-block;
          padding: 0 var(--ddd-spacing-1, 4px);
          border: 1px solid var(--hax-ui-line-strong);
          border-bottom-width: 2px;
          border-radius: var(--ddd-radius-xs, 4px);
          font-family: var(--ddd-font-navigation);
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.5;
          color: var(--hax-ui-text);
          background: var(--hax-ui-sunken);
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
          margin-top: var(--ddd-spacing-3, 12px);
        }
        .actions .hax-ui-btn simple-icon-lite,
        .button-group .hax-ui-btn simple-icon-lite {
          --simple-icon-width: 18px;
          --simple-icon-height: 18px;
        }
        .button-group {
          display: flex;
          gap: var(--hax-ui-gap-md);
          align-items: center;
          min-height: var(--hax-ui-action-bar-height);
          padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-5, 20px);
          border-top: 1px solid var(--hax-ui-line);
          box-sizing: border-box;
          flex: none;
        }
        .button-group .spacer {
          flex: 1;
        }
        @media (max-width: 520px) {
          .copy {
            padding: var(--ddd-spacing-3, 12px) var(--ddd-spacing-4, 16px)
              var(--ddd-spacing-4, 16px);
            min-height: 0;
          }
          h3 {
            font-size: var(--ddd-font-size-xs, 20px);
          }
          .button-group {
            padding: var(--ddd-spacing-2, 8px) var(--ddd-spacing-3, 12px);
          }
          .step-dot {
            width: 24px;
          }
          .step-dot::before {
            width: 18px;
          }
          .button-group .hax-ui-btn {
            min-height: var(--hax-ui-row-height-roomy, 40px);
          }
          .actions .hax-ui-btn {
            min-height: var(--hax-ui-row-height-roomy, 40px);
          }
        }

        /* ------------------------------------------------------ the scenes */
        .scene {
          position: relative;
          height: 240px;
          overflow: hidden;
          isolation: isolate;
          border-bottom: 1px solid var(--hax-ui-line);
          --bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        :host([small]) .scene {
          height: 196px;
        }
        .scene > * {
          position: absolute;
        }
        .replay {
          margin-inline-end: var(--ddd-spacing-2, 8px);
        }
        .bubble {
          z-index: 4;
          padding: var(--ddd-spacing-1, 4px) var(--ddd-spacing-3, 12px);
          border: 2px solid var(--ddd-theme-default-coalyGray);
          border-radius: var(--ddd-radius-lg, 16px);
          background: var(--ddd-theme-default-white);
          color: var(--ddd-theme-default-coalyGray);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs, 16px);
          font-weight: var(--ddd-font-weight-bold, 700);
          white-space: nowrap;
          transform-origin: bottom left;
        }
        .bubble::after {
          content: "";
          position: absolute;
          left: 14px;
          bottom: -9px;
          width: 12px;
          height: 12px;
          background: var(--ddd-theme-default-white);
          border-right: 2px solid var(--ddd-theme-default-coalyGray);
          border-bottom: 2px solid var(--ddd-theme-default-coalyGray);
          transform: rotate(45deg);
        }
        .pop {
          animation: gs-pop 500ms var(--bounce) both;
        }
        .chip {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          padding: 2px var(--ddd-spacing-2, 8px);
          border-radius: var(--ddd-radius-sm, 8px);
          background: var(--ddd-theme-default-white);
          color: var(--ddd-theme-default-coalyGray);
          border: 2px solid var(--ddd-theme-default-coalyGray);
          font-family: var(--ddd-font-navigation);
          font-size: 14px;
          font-weight: var(--ddd-font-weight-bold, 700);
          white-space: nowrap;
          box-shadow: 0 3px 0 var(--ddd-theme-default-coalyGray);
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
        }

        /* welcome: night sky, the traveler hands you his goggles */
        .welcome {
          background: linear-gradient(
            180deg,
            var(--ddd-theme-default-potentialMidnight) 0%,
            var(--ddd-theme-default-beaverBlue) 70%,
            var(--ddd-theme-default-skyBlue) 100%
          );
        }
        .star {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: var(--ddd-theme-default-white);
          left: calc(var(--x) * 1%);
          top: calc(var(--y) * 1%);
          animation: gs-twinkle 1200ms ease-in-out var(--d) 3 both;
        }
        .hill {
          left: -10%;
          right: -10%;
          bottom: -70px;
          height: 130px;
          border-radius: 50%;
          background: var(--ddd-theme-default-opportunityGreen);
          box-shadow: inset 0 10px 0 var(--ddd-theme-default-futureLime);
        }
        .traveler {
          left: 14%;
          bottom: 22px;
          animation: gs-hop 600ms var(--bounce) 200ms both;
        }
        .you {
          right: 16%;
          bottom: 22px;
          animation: gs-walk-in 1100ms ease-out both;
        }
        .you.on {
          animation: gs-jump 520ms var(--bounce) both;
        }
        .welcome .bubble {
          left: calc(14% + 64px);
          top: 34px;
          animation: gs-pop 500ms var(--bounce) 600ms both;
        }
        :host([small]) .welcome .bubble {
          left: calc(14% + 40px);
          top: 22px;
        }
        :host([small]) .welcome .bubble.gone {
          display: none;
        }
        /* the person, drawn 4:5 like site creation, and the Future
           Traveler's headset on their head (sized and placed from the
           character's height the way site creation places it) */
        .wearer {
          width: var(--w);
          height: var(--h);
        }
        .wearer rpg-character {
          position: absolute;
          left: 0;
          bottom: 0;
        }
        .headset {
          position: absolute;
          z-index: 3;
          width: calc(var(--h) * 128 / 150);
          left: calc(50% - var(--h) * 65.5 / 150);
          top: calc(var(--h) * -32 / 150);
          pointer-events: none;
        }
        .headset svg {
          display: block;
          width: 100%;
          height: auto;
          overflow: visible;
        }
        /* the handheld era is drawn on its screen; on a head he goes
           without it */
        .headset svg[data-era="handheld"] g > rect[width="24"] {
          display: none;
        }
        /* handed over: it shows up in the traveler's hand, arcs across,
           comes down onto the head like a headset going on, and the eyes
           light up because they can see the future now */
        .headset.handoff {
          animation: gs-handoff 2000ms cubic-bezier(0.3, 0.7, 0.3, 1) 1100ms
            both;
        }
        .headset.landed .ft-eyes {
          animation: gs-see 500ms ease-out both;
        }
        .headset.on .ft-eyes {
          filter: brightness(1.45)
            drop-shadow(0 0 1px var(--ddd-theme-default-white));
        }
        .spark {
          z-index: 3;
          width: 10px;
          height: 10px;
          background: var(--ddd-theme-default-keystoneYellow);
          clip-path: polygon(
            50% 0,
            62% 38%,
            100% 50%,
            62% 62%,
            50% 100%,
            38% 62%,
            0 50%,
            38% 38%
          );
          animation: gs-spark 700ms ease-out var(--d, 0ms) both;
        }
        /* what the lenses show, beside the head so the headset stays in
           view */
        .lensview {
          z-index: 2;
          right: calc(16% + 132px);
          top: 14px;
          width: 168px;
          height: 86px;
          animation: gs-pop 600ms var(--bounce) 250ms both;
        }
        :host([small]) .lensview {
          right: calc(16% + 72px);
          top: 0;
          transform: scale(0.8);
          transform-origin: top right;
        }
        .thought {
          z-index: 2;
          border-radius: 50%;
          background: var(--ddd-theme-default-white);
          animation: gs-pop 300ms var(--bounce) both;
        }
        .thought.t1 {
          width: 10px;
          height: 10px;
          right: calc(16% + 108px);
          top: 108px;
        }
        .thought.t2 {
          width: 15px;
          height: 15px;
          right: calc(16% + 122px);
          top: 92px;
          animation-delay: 120ms;
        }
        :host([small]) .thought.t1 {
          right: calc(16% + 80px);
          top: 80px;
        }
        :host([small]) .thought.t2 {
          right: calc(16% + 90px);
          top: 68px;
        }
        .lensview .band {
          position: absolute;
          left: 0;
          right: 0;
          top: 34px;
          height: 16px;
          border-radius: 8px;
          background: var(--ddd-theme-default-forestGreen);
        }
        .lensview .lens {
          position: absolute;
          top: 0;
          width: 84px;
          height: 84px;
          border-radius: 50%;
          border: 7px solid var(--ddd-theme-default-forestGreen);
          box-sizing: border-box;
          background-image: var(--wot);
          background-size: 200% auto;
          background-color: var(--ddd-theme-default-creekTeal);
          box-shadow:
            0 0 0 3px var(--ddd-theme-default-white),
            0 0 24px 6px var(--ddd-theme-default-skyLight);
        }
        .lensview .lens.l {
          left: 0;
          background-position: 8% 50%;
        }
        .lensview .lens.r {
          right: 0;
          background-position: 92% 50%;
        }

        /* kits: two builders, a page that builds itself, kits floating by */
        .kits {
          background:
            radial-gradient(
              circle at 50% 120%,
              var(--ddd-theme-default-skyLight) 0 40%,
              transparent 41%
            ),
            var(--ddd-theme-default-skyMaxLight);
        }
        .sheet {
          left: 50%;
          top: 30px;
          width: 170px;
          height: 186px;
          margin-left: -85px;
          border: 2px solid var(--ddd-theme-default-coalyGray);
          border-radius: var(--ddd-radius-sm, 8px);
          background: var(--ddd-theme-default-white);
          box-shadow: 0 6px 0 var(--ddd-theme-default-coalyGray);
          animation: gs-pop 500ms var(--bounce) both;
        }
        :host([small]) .sheet {
          transform: scale(0.8);
          transform-origin: top center;
          top: 16px;
        }
        .sheet span {
          position: absolute;
          left: calc(var(--x) * 1px);
          top: calc(var(--y) * 1px);
          width: calc(var(--w) * 1px);
          height: calc(var(--h) * 1px);
          border-radius: 3px;
          background: var(--c, var(--ddd-theme-default-slateLight));
          animation: gs-drop 450ms var(--bounce) var(--d) both;
        }
        .builder {
          bottom: 8px;
        }
        .builder.l {
          left: 4%;
          animation: gs-bob 500ms ease-in-out 300ms 6 alternate both;
        }
        .builder.r {
          right: 4%;
          animation: gs-bob 500ms ease-in-out 550ms 6 alternate both;
        }
        .kit {
          z-index: 2;
          animation: gs-float-in 700ms var(--bounce) var(--d) both;
        }
        .kit.a {
          left: 6%;
          top: 22px;
        }
        .kit.b {
          right: 5%;
          top: 22px;
        }
        .kit.c {
          right: 9%;
          top: 74px;
        }
        :host([small]) .kit.c {
          display: none;
        }
        :host([small]) .kit.a {
          left: 3%;
          top: 10px;
        }
        :host([small]) .kit.b {
          right: 3%;
          top: 10px;
        }
        .tada {
          left: calc(50% + 60px);
          top: 14px;
          z-index: 3;
          animation: gs-pop 500ms var(--bounce) 2600ms both;
        }
        :host([small]) .tada {
          left: calc(50% + 34px);
          top: 6px;
        }

        /* drop: files fall in, a site pops out */
        .drop {
          background:
            repeating-linear-gradient(
              45deg,
              transparent 0 18px,
              rgba(255, 255, 255, 0.35) 18px 36px
            ),
            var(--ddd-theme-default-roarMaxlight);
        }
        .zone {
          left: 50%;
          bottom: 18px;
          width: 200px;
          height: 74px;
          margin-left: -100px;
          border: 3px dashed var(--ddd-theme-default-coalyGray);
          border-radius: var(--ddd-radius-md, 12px);
          background: var(--ddd-theme-default-white);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--ddd-theme-default-coalyGray);
          --simple-icon-width: 36px;
          --simple-icon-height: 36px;
          animation: gs-gulp 300ms ease-out 2300ms 1 both;
        }
        :host([small]) .zone {
          width: 150px;
          margin-left: -75px;
          height: 60px;
        }
        .file {
          left: calc(50% + var(--x) * 1px - 22px);
          top: -60px;
          width: 44px;
          height: 52px;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 6px;
          background: var(--ddd-theme-default-white);
          border: 2px solid var(--ddd-theme-default-coalyGray);
          color: var(--c);
          --simple-icon-width: 30px;
          --simple-icon-height: 30px;
          animation: gs-fall 1000ms cubic-bezier(0.5, 0, 0.75, 0) var(--d) both;
        }
        .site {
          left: 50%;
          top: 18px;
          width: 132px;
          height: 96px;
          margin-left: -66px;
          z-index: 3;
          border: 2px solid var(--ddd-theme-default-coalyGray);
          border-radius: var(--ddd-radius-sm, 8px);
          background: var(--ddd-theme-default-white);
          box-shadow: 0 5px 0 var(--ddd-theme-default-coalyGray);
          overflow: hidden;
          animation: gs-rise 700ms var(--bounce) 2500ms both;
        }
        :host([small]) .site {
          top: 8px;
          transform-origin: top center;
        }
        .site .bar {
          height: 14px;
          background: var(--ddd-theme-default-beaverBlue);
        }
        .site i {
          display: block;
          margin: 8px 10px 0;
          height: 7px;
          border-radius: 3px;
          background: var(--ddd-theme-default-slateLight);
        }
        .site i.h {
          width: 60%;
          height: 12px;
          background: var(--ddd-theme-default-inventOrange);
        }
        .site i.s {
          width: 70%;
        }
        .carrier {
          left: 3%;
          bottom: 6px;
        }
        .reader {
          right: 3%;
          bottom: 6px;
          animation: gs-jump 520ms var(--bounce) 3000ms both;
        }

        /* goggles: the lenses light up and commands float out */
        .goggles {
          background:
            radial-gradient(
              circle at 50% 62%,
              var(--ddd-theme-default-beaverBlue) 0 30%,
              transparent 60%
            ),
            var(--ddd-theme-default-potentialMidnight);
        }
        .beam {
          left: 50%;
          bottom: 92px;
          width: 220px;
          height: 160px;
          margin-left: -110px;
          background: conic-gradient(
            from 160deg at 50% 100%,
            transparent 0deg,
            rgba(0, 255, 255, 0.25) 20deg,
            transparent 40deg
          );
          animation: gs-beam 1200ms ease-out 900ms both;
        }
        .ft {
          left: 50%;
          bottom: 10px;
          width: 150px;
          height: 150px;
          margin-left: -75px;
          animation: gs-hop 600ms var(--bounce) both;
        }
        :host([small]) .ft {
          width: 120px;
          height: 120px;
          margin-left: -60px;
        }
        .ft svg {
          width: 100%;
          height: 100%;
          overflow: visible;
        }
        .ft .ft-lens {
          animation: gs-glow 600ms ease-in-out 600ms 4 alternate both;
        }
        .ft .ft-bulb {
          animation: gs-bulb 400ms ease-in-out 2400ms 3 alternate both;
        }
        .cmd {
          z-index: 3;
          left: calc(50% + var(--x) * 1px);
          bottom: 120px;
          animation: gs-rise-chip 1300ms var(--bounce) var(--d) both;
        }
        :host([small]) .cmd {
          bottom: 96px;
        }
        :host([small]) .voice {
          top: auto;
          bottom: var(--ddd-spacing-3, 12px);
        }
        .keys kbd {
          color: var(--ddd-theme-default-coalyGray);
          background: var(--ddd-theme-default-limestoneMaxLight);
          border-color: var(--ddd-theme-default-coalyGray);
        }
        .keys {
          left: var(--ddd-spacing-3, 12px);
          top: var(--ddd-spacing-3, 12px);
          z-index: 3;
          animation: gs-pop 500ms var(--bounce) 2600ms both;
        }
        .voice {
          left: var(--ddd-spacing-3, 12px);
          top: 54px;
          z-index: 3;
          animation: gs-pop 500ms var(--bounce) 3000ms both;
        }
        .scientist {
          right: 4%;
          bottom: 6px;
          animation: gs-walk-in-r 1100ms ease-out 300ms both;
        }

        /* crew: sunburst, a cheering crew, the traveler through time */
        .crew {
          background: repeating-conic-gradient(
            from 0deg at 50% 100%,
            var(--ddd-theme-default-keystoneYellow) 0deg 9deg,
            var(--ddd-theme-default-roarMaxlight) 9deg 18deg
          );
        }
        .crew::before {
          content: "";
          position: absolute;
          inset: auto -10% -60px;
          height: 96px;
          border-radius: 50%;
          background: var(--ddd-theme-default-inventOrange);
        }
        .mate {
          bottom: 10px;
          animation: gs-jump 520ms var(--bounce) var(--d) 3 both;
        }
        .mate.l2 {
          left: 2%;
        }
        .mate.l1 {
          left: 19%;
        }
        .mate.r1 {
          right: 19%;
        }
        .mate.r2 {
          right: 2%;
        }
        :host([small]) .mate.l2,
        :host([small]) .mate.r2 {
          display: none;
        }
        :host([small]) .mate.l1 {
          left: 2%;
        }
        :host([small]) .mate.r1 {
          right: 2%;
        }
        .captain {
          left: 50%;
          bottom: 8px;
          margin-left: -62px;
          z-index: 2;
          animation: gs-jump 520ms var(--bounce) 200ms 3 both;
        }
        :host([small]) .captain {
          margin-left: -48px;
        }
        .era {
          z-index: 2;
          width: 46px;
          height: 46px;
          left: calc(50% + var(--x) * 1px - 23px);
          top: calc(var(--y) * 1px);
          animation: gs-pop 450ms var(--bounce) var(--d) both;
        }
        :host([small]) .era {
          width: 36px;
          height: 36px;
          left: calc(50% + var(--x) * 0.6px - 18px);
          top: calc(var(--y) * 0.8px);
        }
        .era svg {
          width: 100%;
          height: 100%;
        }
        .confetti {
          z-index: 4;
          top: -12px;
          left: calc(var(--x) * 1%);
          width: 8px;
          height: 12px;
          background: var(--c);
          border-radius: 2px;
          animation: gs-confetti 2400ms linear var(--d) both;
        }

        @keyframes gs-fade {
          to {
            opacity: 1;
          }
        }
        @keyframes gs-pop {
          0% {
            opacity: 0;
            scale: 0.2;
          }
          100% {
            opacity: 1;
            scale: 1;
          }
        }
        @keyframes gs-twinkle {
          0%,
          100% {
            opacity: 0.35;
            scale: 0.8;
          }
          50% {
            opacity: 1;
            scale: 1.6;
          }
        }
        @keyframes gs-hop {
          0% {
            opacity: 0;
            translate: 0 40px;
          }
          100% {
            opacity: 1;
            translate: 0 0;
          }
        }
        @keyframes gs-walk-in {
          0% {
            opacity: 0;
            translate: 120px 0;
          }
          100% {
            opacity: 1;
            translate: 0 0;
          }
        }
        @keyframes gs-walk-in-r {
          0% {
            opacity: 0;
            translate: 80px 0;
          }
          100% {
            opacity: 1;
            translate: 0 0;
          }
        }
        @keyframes gs-jump {
          0%,
          100% {
            translate: 0 0;
          }
          45% {
            translate: 0 -26px;
          }
        }
        @keyframes gs-bob {
          from {
            translate: 0 0;
            rotate: -3deg;
          }
          to {
            translate: 0 -8px;
            rotate: 3deg;
          }
        }
        @keyframes gs-handoff {
          0% {
            opacity: 0;
            transform: translate(var(--dx), var(--dy)) scale(0.5);
          }
          12% {
            opacity: 1;
            transform: translate(var(--dx), var(--dy)) scale(0.5);
          }
          55% {
            transform: translate(
                calc(var(--dx) * 0.4),
                calc(var(--dy) * 0.4 - 90px)
              )
              scale(0.8) rotate(-8deg);
          }
          80% {
            transform: translate(0, -56px) scale(1) rotate(0deg);
          }
          100% {
            opacity: 1;
            transform: translate(0, 0) scale(1);
          }
        }
        @keyframes gs-see {
          from {
            filter: brightness(0.6);
          }
          to {
            filter: brightness(1.45)
              drop-shadow(0 0 1px var(--ddd-theme-default-white));
          }
        }
        @keyframes gs-spark {
          0% {
            opacity: 0;
            scale: 0;
            translate: 0 0;
          }
          40% {
            opacity: 1;
            scale: 1.6;
          }
          100% {
            opacity: 0;
            scale: 0.6;
            translate: var(--tx) var(--ty);
          }
        }
        @keyframes gs-drop {
          0% {
            opacity: 0;
            translate: 0 -40px;
          }
          100% {
            opacity: 1;
            translate: 0 0;
          }
        }
        @keyframes gs-float-in {
          0% {
            opacity: 0;
            translate: 0 30px;
            rotate: -8deg;
          }
          100% {
            opacity: 1;
            translate: 0 0;
            rotate: var(--r, 0deg);
          }
        }
        @keyframes gs-fall {
          0% {
            opacity: 0;
            translate: 0 0;
            rotate: var(--r);
          }
          15% {
            opacity: 1;
          }
          80% {
            opacity: 1;
            scale: 1;
          }
          100% {
            opacity: 0;
            translate: calc(var(--x) * -1px) 180px;
            scale: 0.3;
            rotate: 0deg;
          }
        }
        @keyframes gs-gulp {
          0%,
          100% {
            scale: 1;
          }
          50% {
            scale: 1.12;
          }
        }
        @keyframes gs-rise {
          0% {
            opacity: 0;
            translate: 0 60px;
            scale: 0.3;
          }
          100% {
            opacity: 1;
            translate: 0 0;
            scale: 1;
          }
        }
        @keyframes gs-beam {
          0% {
            opacity: 0;
            scale: 1 0.2;
          }
          100% {
            opacity: 1;
            scale: 1 1;
          }
        }
        @keyframes gs-glow {
          from {
            filter: none;
          }
          to {
            filter: drop-shadow(0 0 3px #00ffff) brightness(1.3);
          }
        }
        @keyframes gs-bulb {
          from {
            filter: none;
          }
          to {
            filter: drop-shadow(0 0 4px #ffd100) brightness(1.4);
          }
        }
        @keyframes gs-rise-chip {
          0% {
            opacity: 0;
            translate: 0 60px;
            scale: 0.4;
          }
          100% {
            opacity: 1;
            translate: 0 calc(var(--y) * -1px);
            scale: 1;
            rotate: var(--r);
          }
        }
        @keyframes gs-confetti {
          0% {
            translate: 0 0;
            rotate: 0deg;
            opacity: 1;
          }
          90% {
            opacity: 1;
          }
          100% {
            translate: var(--dx) 270px;
            rotate: 540deg;
            opacity: 0;
          }
        }
        /* less motion: every scene lands on its last frame at once */
        @media (prefers-reduced-motion: reduce) {
          .scene *,
          .scene *::before,
          .scene *::after {
            animation-duration: 1ms !important;
            animation-delay: 0ms !important;
            animation-iteration-count: 1 !important;
          }
          .confetti,
          .spark {
            display: none;
          }
        }
      `,
    ];
  }

  // ----------------------------------------------------------------- scenes
  /**
   * The person's own character, as the top bar draws them, plus whatever
   * the scene hands them
   */
  _you(cls, h, extra = {}) {
    return html`<rpg-character
      class="${cls}"
      seed="${this._name}"
      code="${this._avatarCode}"
      hat="${extra.hat || "none"}"
      item="${extra.item || ""}"
      pet="${extra.pet || ""}"
      pose="${extra.pose || ""}"
      expression="${extra.expression || "happy"}"
      height="${h}"
      width="${extra.width || h}"
      style="${extra.style || ""}"
      aria-hidden="true"
    ></rpg-character>`;
  }

  /**
   * The person's character wearing the Future Traveler's headset, the same
   * mark site creation lowers onto them: the character is drawn 4:5 like
   * there, so the headset sits on the head the same way.
   * @param {string} cls classes for the wearer (placement, motion)
   * @param {number} h the character's height
   * @param {Object} extra passed to the character
   * @param {string} headset "handoff" (handed over, then put on), "on" or ""
   */
  _wearer(cls, h, extra = {}, headset = "on") {
    const w = Math.round(h * 0.8);
    return html`<span class="wearer ${cls}" style="--h:${h}px;--w:${w}px">
      ${this._you("", h, { ...extra, hat: "none", width: w })}
      ${
        headset
          ? html`<span
              class="headset ${headset}"
              style="--dx:${this._handoff.dx}px;--dy:${this._handoff.dy}px"
              @animationend="${this._gogglesLanded}"
              >${futureTraveler(this._era)}</span
            >`
          : ""
      }
    </span>`;
  }

  _sceneWelcome() {
    const h = this.small ? 104 : 140;
    const wot = `url(${new URL("../assets/images/world-of-tomorrow.webp", import.meta.url).href})`;
    return html`<div
      class="scene welcome"
      role="img"
      aria-label="${this.t.welcomeScene}"
      style="--wot: ${wot}"
    >
      ${STARS.map(
        (s) =>
          html`<span
            class="star"
            style="--x:${s[0]};--y:${s[1]};--d:${s[2]}ms"
          ></span>`,
      )}
      <span class="hill"></span>
      <rpg-character
        class="traveler"
        preset="future-traveler"
        hat="future-traveler"
        pose="wave"
        expression="happy"
        seed="future-traveler"
        height="${h}"
        width="${h}"
        aria-hidden="true"
      ></rpg-character>
      <span class="bubble ${this.goggled ? "gone" : ""}"
        >${this.t.welcomeBubble}</span
      >
      ${this._wearer(
        `you ${this.goggled ? "on" : ""}`,
        h,
        {
          expression: this.goggled ? "happy" : "surprised",
          pose: this.goggled ? "cheer" : "",
        },
        this.goggled ? "on landed" : "handoff",
      )}
      ${
        this.goggled
          ? html`<span class="thought t1"></span><span class="thought t2"></span
              ><span class="lensview"
                ><span class="band"></span><span class="lens l"></span
                ><span class="lens r"></span
              ></span>
              ${[
                ["-30px", "-26px", 0],
                ["34px", "-30px", 80],
                ["-40px", "10px", 140],
                ["40px", "14px", 200],
                ["0px", "-40px", 60],
              ].map(
                (p) =>
                  html`<span
                    class="spark"
                    style="right:calc(16% + ${this.small ? 46 : 62}px);bottom:${
                      this.small ? 96 : 128
                    }px;--tx:${p[0]};--ty:${p[1]};--d:${p[2]}ms"
                  ></span>`,
              )}`
          : ""
      }
    </div>`;
  }

  /**
   * The headset starts in the Future Traveler's hand: measure from his hand
   * to where it ends on the person's head (layout boxes, so the walk-in and
   * hop motion don't skew it)
   */
  _measureHandoff() {
    const scene = this.shadowRoot && this.shadowRoot.querySelector(".welcome");
    if (!scene) {
      return;
    }
    const traveler = scene.querySelector(".traveler");
    const wearer = scene.querySelector(".wearer");
    const headset = wearer && wearer.querySelector(".headset");
    if (!traveler || !headset || !traveler.offsetWidth) {
      return;
    }
    const handX = traveler.offsetLeft + traveler.offsetWidth * 0.78;
    const handY = traveler.offsetTop + traveler.offsetHeight * 0.5;
    const toX =
      wearer.offsetLeft + headset.offsetLeft + headset.offsetWidth / 2;
    const toY = wearer.offsetTop + headset.offsetTop + headset.offsetHeight / 2;
    const dx = Math.round(handX - toX);
    const dy = Math.round(handY - toY);
    if (dx !== this._handoff.dx || dy !== this._handoff.dy) {
      this._handoff = { dx: dx, dy: dy };
      this.requestUpdate();
    }
  }

  _gogglesLanded(e) {
    if (e.animationName === "gs-handoff") {
      this.goggled = true;
      this._sound("coin");
    }
  }

  _sceneKits() {
    const h = this.small ? 92 : 118;
    const blocks = [
      [12, 12, 140, 22, 200, "var(--ddd-theme-default-beaverBlue)"],
      [12, 44, 120, 8, 500, ""],
      [12, 58, 140, 8, 650, ""],
      [12, 72, 90, 8, 800, ""],
      [12, 92, 140, 48, 1100, "var(--ddd-theme-default-skyLight)"],
      [12, 150, 40, 26, 1450, "var(--ddd-theme-default-inventOrange)"],
      [60, 152, 92, 7, 1650, ""],
      [60, 166, 70, 7, 1800, ""],
    ];
    return html`<div
      class="scene kits"
      role="img"
      aria-label="${this.t.kitsScene}"
    >
      <span class="sheet"
        >${blocks.map(
          (b) =>
            html`<span
              style="--x:${b[0]};--y:${b[1]};--w:${b[2]};--h:${b[3]};--d:${b[4]}ms;${
                b[5] ? `--c:${b[5]}` : ""
              }"
            ></span>`,
        )}</span
      >
      <span class="kit a chip" style="--d:300ms;--r:-6deg"
        ><simple-icon-lite icon="social:school"></simple-icon-lite
        >${this.t.kitCourse}</span
      >
      <span class="kit b chip" style="--d:700ms;--r:5deg"
        ><simple-icon-lite icon="icons:create"></simple-icon-lite
        >${this.t.kitBlog}</span
      >
      <span class="kit c chip" style="--d:1100ms;--r:-3deg"
        ><simple-icon-lite icon="image:palette"></simple-icon-lite
        >${this.t.kitPortfolio}</span
      >
      <rpg-character
        class="builder l"
        seed="hax-builder-1"
        preset="construction"
        expression="happy"
        height="${h}"
        width="${h}"
        aria-hidden="true"
      ></rpg-character>
      ${this._you("builder r", h, { item: "paintbrush" })}
      <span class="tada bubble">${this.t.tada}</span>
    </div>`;
  }

  _sceneDrop() {
    const h = this.small ? 88 : 112;
    const files = [
      [
        "hax:file-docx",
        -70,
        0,
        "-14deg",
        "var(--ddd-theme-default-beaverBlue)",
      ],
      [
        "hax:file-pdf",
        0,
        350,
        "10deg",
        "var(--ddd-theme-default-original87Pink)",
      ],
      [
        "hax:file-ppt",
        70,
        700,
        "-6deg",
        "var(--ddd-theme-default-inventOrange)",
      ],
      [
        "hax:markdown",
        -30,
        1050,
        "12deg",
        "var(--ddd-theme-default-coalyGray)",
      ],
    ];
    return html`<div
      class="scene drop"
      role="img"
      aria-label="${this.t.dropScene}"
    >
      ${files.map(
        (f) =>
          html`<span
            class="file"
            style="--x:${this.small ? f[1] * 0.6 : f[1]};--d:${f[2]}ms;--r:${f[3]};--c:${f[4]}"
            ><simple-icon-lite icon="${f[0]}"></simple-icon-lite
          ></span>`,
      )}
      <span class="zone"
        ><simple-icon-lite icon="icons:file-upload"></simple-icon-lite
      ></span>
      <span class="site"
        ><span class="bar"></span><i class="h"></i><i></i><i class="s"></i
        ><i></i
      ></span>
      <rpg-character
        class="carrier"
        seed="hax-mail-7"
        preset="mail"
        expression="happy"
        pose="wave"
        height="${h}"
        width="${h}"
        aria-hidden="true"
      ></rpg-character>
      ${this._you("reader", h, { pose: "cheer", pet: "cat" })}
    </div>`;
  }

  _sceneGoggles() {
    const h = this.small ? 88 : 112;
    const cmds = this.small
      ? [
          ["hax:bricks", this.t.blankKit, 20, 78, 1300, "-6deg"],
          ["icons:file-upload", this.t.import, 40, 26, 1600, "4deg"],
          ["hax:hax2022", this.t.userTutorials, -134, 0, 1900, "3deg"],
        ]
      : [
          ["hax:bricks", this.t.blankKit, -170, 70, 1300, "-6deg"],
          ["icons:file-upload", this.t.import, 40, 96, 1600, "4deg"],
          ["hax:hax2022", this.t.userTutorials, -150, 20, 1900, "3deg"],
          ["hax:goggles", this.t.gogglesContribute, 20, 40, 2200, "-3deg"],
        ];
    const keys = this._keys;
    return html`<div
      class="scene goggles"
      role="img"
      aria-label="${this.t.gogglesScene}"
    >
      <span class="beam"></span>
      <span class="ft">${futureTraveler("now")}</span>
      ${cmds.map(
        (c) =>
          html`<span
            class="cmd chip"
            style="--x:${c[2]};--y:${c[3]};--d:${c[4]}ms;--r:${c[5]}"
            ><simple-icon-lite icon="${c[0]}"></simple-icon-lite>${c[1]}</span
          >`,
      )}
      ${keys ? html`<span class="keys chip"><kbd>${keys}</kbd></span>` : ""}
      ${
        SuperDaemonInstance && SuperDaemonInstance.voiceSearch
          ? html`<span class="voice bubble">${this.t.okFuture}</span>`
          : ""
      }
      ${this.small ? "" : this._wearer("scientist", h)}
    </div>`;
  }

  _sceneCrew() {
    const h = this.small ? 84 : 104;
    const colors = [
      "var(--ddd-theme-default-original87Pink)",
      "var(--ddd-theme-default-skyBlue)",
      "var(--ddd-theme-default-futureLime)",
      "var(--ddd-theme-default-beaverBlue)",
      "var(--ddd-theme-default-wonderPurple)",
      "var(--ddd-theme-default-creekTeal)",
    ];
    const ringX = [-150, -96, -36, 36, 96, 150];
    const ringY = [64, 26, 8, 8, 26, 64];
    return html`<div
      class="scene crew"
      role="img"
      aria-label="${this.t.crewScene}"
    >
      ${ERA_RING.map((era, i) => {
        const known = HAX_TRAVELER_ERAS.find((e) => e.id === era);
        return known
          ? html`<span
              class="era"
              style="--x:${ringX[i]};--y:${ringY[i]};--d:${300 + i * 220}ms"
              >${futureTraveler(era, "remixable")}</span
            >`
          : "";
      })}
      ${CREW.map(
        (m, i) =>
          html`<rpg-character
            class="mate ${m.side}"
            seed="${m.seed}"
            preset="${m.preset || ""}"
            item="${m.item || ""}"
            pet="${m.pet || ""}"
            pose="cheer"
            expression="happy"
            height="${h}"
            width="${h}"
            style="--d:${350 + i * 140}ms"
            aria-hidden="true"
          ></rpg-character>`,
      )}
      ${this._you("mate r1", h, { pose: "cheer", style: "--d:630ms" })}
      <rpg-character
        class="captain"
        preset="future-traveler"
        hat="future-traveler"
        seed="future-traveler"
        pose="cheer"
        expression="happy"
        height="${this.small ? 96 : 124}"
        width="${this.small ? 96 : 124}"
        aria-hidden="true"
      ></rpg-character>
      ${Array.from(
        { length: 22 },
        (_, i) =>
          html`<span
            class="confetti"
            style="--x:${(i * 47) % 100};--d:${(i * 137) % 1400}ms;--c:${
              colors[i % colors.length]
            };--dx:${i % 2 ? "-" : ""}${(i * 13) % 40}px"
          ></span>`,
      )}
    </div>`;
  }

  _replay() {
    return html`<button
      class="replay hax-ui-btn ghost"
      type="button"
      @click="${this._replayScene}"
    >
      <simple-icon-lite icon="av:replay" aria-hidden="true"></simple-icon-lite
      >${this.t.playAgain}
    </button>`;
  }

  _replayScene() {
    this.goggled = false;
    this._play++;
    this._sound("click");
    this.updateComplete.then(() => {
      // the button stays where it was, so focus is never lost
    });
  }

  // ----------------------------------------------------------------- render
  _stop() {
    const name = this._name;
    switch (STEPS[this.step]) {
      case "welcome":
        return {
          title: this.t.welcomeTitle,
          scene: this._sceneWelcome(),
          body: html`<p>
            ${this.t.welcomeBody.replace("{name}", () => name)}
          </p>`,
          actions: html`<button
            class="hax-ui-btn"
            type="button"
            @click="${this._customizeCharacter}"
          >
            <simple-icon-lite icon="face" aria-hidden="true"></simple-icon-lite
            >${this.t.customizeCharacter}
          </button>`,
        };
      case "kits":
        return {
          title: this.t.kitsTitle,
          scene: this._sceneKits(),
          body: html`<p>${this.t.kitsBody}</p>`,
          actions: html`<button
            class="hax-ui-btn"
            type="button"
            @click="${this._showKits}"
          >
            <simple-icon-lite
              icon="hax:bricks"
              aria-hidden="true"
            ></simple-icon-lite
            >${this.t.showKits}
          </button>`,
        };
      case "drop":
        return {
          title: this.t.dropTitle,
          scene: this._sceneDrop(),
          body: html`<p>${this.t.dropBody}</p>`,
          actions: html`<button
            class="hax-ui-btn"
            type="button"
            @click="${this._seeImport}"
          >
            <simple-icon-lite
              icon="icons:cloud-download"
              aria-hidden="true"
            ></simple-icon-lite
            >${this.t.seeImport}
          </button>`,
        };
      case "goggles": {
        const keys = this._keys;
        const parts = keys ? this.t.gogglesKeys.split("{keys}") : [];
        return {
          title: this.t.gogglesTitle,
          scene: this._sceneGoggles(),
          body: html`<p>${this.t.gogglesBody}</p>
            ${
              keys || (SuperDaemonInstance && SuperDaemonInstance.voiceSearch)
                ? html`<p>
                    ${keys ? html`${parts[0]}<kbd>${keys}</kbd>${parts[1] || ""}` : ""}
                    ${
                      SuperDaemonInstance && SuperDaemonInstance.voiceSearch
                        ? this.t.gogglesVoice
                        : ""
                    }
                  </p>`
                : ""
            }`,
          actions: html`<button
            class="hax-ui-btn"
            type="button"
            @click="${this._tryMerlin}"
          >
            <simple-icon-lite
              icon="hax:goggles"
              aria-hidden="true"
            ></simple-icon-lite
            >${this.t.tryIt}
          </button>`,
        };
      }
      default:
        return {
          title: this.t.crewTitle,
          scene: this._sceneCrew(),
          body: html`<p>${this.t.crewBody}</p>`,
          actions: html`<button
              class="hax-ui-btn"
              type="button"
              @click="${this._contribute}"
            >
              <simple-icon-lite
                icon="hax:goggles"
                aria-hidden="true"
              ></simple-icon-lite
              >${this.t.gogglesContribute}
            </button>
            <button
              class="hax-ui-btn"
              type="button"
              @click="${() => this._open("https://learn.hax.cloud/")}"
            >
              <simple-icon-lite
                icon="hax:hax2022"
                aria-hidden="true"
              ></simple-icon-lite
              >${this.t.userTutorials}
            </button>
            <button
              class="hax-ui-btn"
              type="button"
              @click="${() => this._open("https://discord.gg/aCGxmRHEJP")}"
            >
              <simple-icon-lite
                icon="hax:discord"
                aria-hidden="true"
              ></simple-icon-lite
              >${this.t.joinHaxCommunity}
            </button>`,
        };
    }
  }

  render() {
    if (!this.open) {
      return html``;
    }
    const stop = this._stop();
    const last = this.step === STEPS.length - 1;
    return html`<web-dialog
      .open="${this.open}"
      center
      role="dialog"
      aria-label="${this.t.gettingStarted}"
      @close="${this._onClose}"
      @keydown="${this._onKey}"
    >
      <div class="hax-ui-dialog-titlebar">
        <h2 id="tour-title" class="hax-ui-dialog-title">
          <simple-icon-lite
            icon="hax:future-traveler"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.gettingStarted}
        </h2>
        <button
          class="hax-ui-dialog-close"
          type="button"
          aria-label="${this.t.closeTour}"
          @click="${() => this.closeTour("skipped")}"
        >
          <simple-icon-lite
            icon="icons:close"
            aria-hidden="true"
          ></simple-icon-lite>
        </button>
      </div>
      <div class="body">
        ${keyed(`${this.step}-${this._play}`, stop.scene)}
        <div class="copy">
          <div class="step-indicator">
            <span class="step-label" aria-live="polite"
              >${this.t.stepOf
                .replace("{step}", () => this.step + 1)
                .replace("{total}", () => STEPS.length)}</span
            >
            ${this._replay()}
            <span class="dots"
              >${STEPS.map(
                (s, i) =>
                  html`<button
                    type="button"
                    class="step-dot ${i < this.step ? "completed" : ""}"
                    aria-current="${i === this.step ? "step" : "false"}"
                    aria-label="${this.t.goToStep
                      .replace("{step}", () => i + 1)
                      .replace("{title}", () => this._titleFor(i))}"
                    @click="${() => this._go(i)}"
                  ></button>`,
              )}</span
            >
          </div>
          <h3 id="stop-title" tabindex="-1">${stop.title}</h3>
          ${stop.body}
          <div class="actions">${stop.actions}</div>
        </div>
      </div>
      <div class="button-group">
        ${
          last
            ? ""
            : html`<button
                class="hax-ui-btn ghost"
                type="button"
                @click="${() => this.closeTour("skipped")}"
              >
                ${this.t.skipTour}
              </button>`
        }
        <span class="spacer"></span>
        ${
          this.step > 0
            ? html`<button
                class="hax-ui-btn ghost"
                type="button"
                @click="${() => this._go(this.step - 1)}"
              >
                <simple-icon-lite
                  icon="hardware:keyboard-arrow-left"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.back}
              </button>`
            : ""
        }
        ${
          last
            ? html`<button
                class="hax-ui-btn primary"
                type="button"
                @click="${this._finish}"
              >
                <simple-icon-lite
                  icon="icons:check"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.letsGo}
              </button>`
            : html`<button
                class="hax-ui-btn primary"
                type="button"
                @click="${() => this._go(this.step + 1)}"
              >
                ${this.t.next}<simple-icon-lite
                  icon="hardware:keyboard-arrow-right"
                  aria-hidden="true"
                ></simple-icon-lite>
              </button>`
        }
      </div>
    </web-dialog>`;
  }

  _titleFor(i) {
    return [
      this.t.welcomeTitle,
      this.t.kitsTitle,
      this.t.dropTitle,
      this.t.gogglesTitle,
      this.t.crewTitle,
    ][i];
  }

  _onClose() {
    dialogClosedSound();
    // Esc or the backdrop: closing counts as skipping, so it does not nag
    if (this.open) {
      this.closeTour("skipped");
    }
  }

  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    // the named web-dialog is the dialog; its inner surface is not a second one
    if (this.open) {
      presentWebDialogSurface(this.shadowRoot.querySelector("web-dialog"));
    }
    if (this.open && STEPS[this.step] === "welcome" && !this.goggled) {
      globalThis.requestAnimationFrame(() => this._measureHandoff());
    }
    if (changed.has("small")) {
      if (this.small) {
        this.setAttribute("small", "");
      } else {
        this.removeAttribute("small");
      }
    }
  }
}
globalThis.customElements.define(
  AppHaxGettingStarted.tag,
  AppHaxGettingStarted,
);
