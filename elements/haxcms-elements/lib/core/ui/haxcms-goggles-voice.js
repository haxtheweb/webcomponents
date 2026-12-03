/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * haxcms-goggles-voice
 * Look, then speak. A layer the goggles draw inside themselves when Voice is
 * on in their pod: say "Future" and a command (Merlin listens, in Santa
 * mode), or press the same command in the bar. Every command drives what
 * the goggles already do: lenses, holding still, moving up and down the
 * elements, flagging an issue.
 *
 * Picking a target: the pointer by default; "Follow my gaze" lets your eyes
 * pick (the camera, through future-traveler-ar). The first command after
 * that locks the target, and only commands move it until "Follow my gaze"
 * is said again: the highlight never wanders on its own.
 *
 * Nothing is on by default. Clicking stays the way in; the microphone and
 * the camera each wait for their own yes here, then the browser's prompt,
 * and Merlin asks before any speech would leave the device.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiDialogTitlebarStyles } from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { openIssuesUrl } from "./haxcms-goggles-report.js";

/**
 * What can be said, in Merlin's phrase grammar ((word) is optional), each
 * with the button that does the same. `run` names the method below.
 */
export const GOGGLES_VOICE_COMMANDS = [
  {
    id: "gaze",
    say: ["follow my gaze", "follow my eyes"],
    icon: "image:remove-red-eye",
  },
  {
    id: "up",
    say: ["(go) up (a level)", "parent"],
    icon: "icons:arrow-upward",
  },
  {
    id: "down",
    say: ["drill in", "drill into that", "drill down", "(go) down (a level)"],
    icon: "icons:arrow-downward",
  },
  { id: "next", say: ["next (one)"], icon: "icons:arrow-forward" },
  { id: "back", say: ["back", "previous (one)"], icon: "icons:arrow-back" },
  { id: "what", say: ["what is this", "what is that"], icon: "icons:code" },
  {
    id: "who",
    say: ["who made this", "who built this", "who made that"],
    icon: "social:group",
  },
  { id: "repo", say: ["show (me) the repo"], icon: "icons:open-in-new" },
  { id: "issues", say: ["show (me) open issues"], icon: "icons:bug-report" },
  {
    id: "translate",
    say: ["what can i translate (here)", "translate this"],
    icon: "icons:translate",
  },
  { id: "flag", say: ["flag this", "flag that"], icon: "icons:flag" },
];

/** the Merlin phrase for a command, with the wake word in front */
export const wakePhrase = (say) => ":name: " + say;

const ASKED = "haxcms-goggles-voice-asked";
const remembered = () => {
  try {
    return globalThis.sessionStorage.getItem(ASKED) === "1";
  } catch {
    return false;
  }
};
const remember = () => {
  try {
    globalThis.sessionStorage.setItem(ASKED, "1");
  } catch {
    // a private window: asked again next visit
  }
};

export class HaxcmsGogglesVoice extends I18NMixin(DDD) {
  static get tag() {
    return "haxcms-goggles-voice";
  }
  static get properties() {
    return {
      /** the haxcms-goggles drawing this */
      goggles: { type: Object, attribute: false },
      /** Merlin is listening for "Future" */
      listening: { type: Boolean, reflect: true },
      /** speech is recognized on this device (null: not known yet) */
      onDevice: { type: Boolean, attribute: false },
      /** the eyes pick the target */
      gazeOn: { type: Boolean, reflect: true, attribute: "gaze-on" },
      _heard: { state: true },
      _said: { state: true },
      _box: { state: true },
      _parent: { state: true },
      _locked: { state: true },
      _bar: { state: true },
    };
  }
  constructor() {
    super();
    this.goggles = null;
    this.listening = false;
    this.onDevice = null;
    this.gazeOn = false;
    this._heard = [];
    this._said = "";
    this._box = null;
    this._parent = null;
    this._locked = false;
    this._bar = 0;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      barLabel: "Future voice commands",
      commands: "Commands",
      ready: "FUTURE · READY",
      listeningNow: "FUTURE · LISTENING",
      hint: 'Say "Future", then a command, or press one below.',
      gaze: "Follow my gaze",
      up: "Up a level",
      down: "Drill in",
      next: "Next",
      back: "Back",
      what: "What is this",
      who: "Who made this",
      repo: "Show the repo",
      issues: "Open issues",
      translate: "What can I translate",
      flag: "Flag this",
      listen: "Listen",
      stopListening: "Stop listening",
      micOff: "Mic off",
      micOn: "Mic on",
      micOnDevice: "Mic on, speech on this device",
      micBrowser: "Mic on, speech by your browser's service",
      gazeIsOn: "Gaze on",
      gazeIsOff: "Gaze off",
      locked: "Target locked",
      free: "Target free",
      targetLocked: "TARGET · {tag} · LOCKED",
      targetFree: "TARGET · {tag} · FREE",
      parentOf: "{tag} · parent",
      pointFirst: "Point at something first, then try again.",
      nothingAbove: "Nothing above this.",
      nothingInside: "Nothing inside this to drill into.",
      nothingBeside: "Nothing next to this.",
      followingGaze: "Following your gaze. The first command locks the target.",
      followingPointer:
        "Following your pointer. The first command locks the target.",
      askTitle: "Contribute with your voice and eyes?",
      askAbout:
        "Optional: every command here also works by clicking. You can turn either one off at any time.",
      askMic: 'Listen for "Future" (microphone)',
      askMicAbout:
        "Speech is recognized on this device when your browser can. If it would have to leave the device, you are asked first.",
      askGaze: "Follow my gaze (webcam)",
      askGazeAbout:
        "The camera's frames stay in this browser. A few dots on the screen teach it where you look.",
      close: "Close",
      notNow: "Not now",
      continue: "Continue",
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
    this._consented = this._consented.bind(this);
  }
  connectedCallback() {
    super.connectedCallback();
    this._raf = globalThis.requestAnimationFrame(this._frame);
    globalThis.addEventListener("hax-consent-changed", this._consented);
  }
  disconnectedCallback() {
    globalThis.cancelAnimationFrame(this._raf);
    globalThis.removeEventListener("hax-consent-changed", this._consented);
    this.stopListening();
    this.stopGaze();
    super.disconnectedCallback();
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    if (!remembered()) {
      this.ask();
    }
  }

  /* ---------- following the goggles ---------- */
  /** each frame: where the target and its parent are, and room for the bar */
  _frame() {
    this._raf = globalThis.requestAnimationFrame(this._frame);
    const g = this.goggles;
    const el = g ? g.pointedAt : null;
    const box = (n) => {
      if (!n || !n.isConnected) {
        return null;
      }
      const r = n.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height, tag: n.localName };
    };
    const same = (a, b) =>
      (!a && !b) ||
      (!!a &&
        !!b &&
        a.tag === b.tag &&
        Math.round(a.x) === Math.round(b.x) &&
        Math.round(a.y) === Math.round(b.y) &&
        Math.round(a.w) === Math.round(b.w) &&
        Math.round(a.h) === Math.round(b.h));
    const t = box(el);
    const p = el ? box(g.parentOf(el)) : null;
    if (!same(t, this._box)) {
      this._box = t;
    }
    if (!same(p, this._parent)) {
      this._parent = p;
    }
    const locked = !!(g && g.pinned);
    if (locked !== this._locked) {
      this._locked = locked;
    }
    const pod = g && g.shadowRoot ? g.shadowRoot.querySelector(".pod") : null;
    const lift = pod ? Math.round(pod.getBoundingClientRect().height) : 0;
    if (lift !== this._bar) {
      this._bar = lift;
    }
  }

  /* ---------- the commands ---------- */
  /** run one command by id; `heard` is what was said, for the line in the bar */
  run(id, heard) {
    const cmd = GOGGLES_VOICE_COMMANDS.find((c) => c.id === id);
    if (!cmd) {
      return;
    }
    this._said = "";
    this._heard = [...this._heard, heard || this.t[id]].slice(-4);
    switch (id) {
      case "gaze":
        this.followGaze();
        break;
      case "up":
        this._up();
        break;
      case "down":
        this._down();
        break;
      case "next":
        this._sibling(1);
        break;
      case "back":
        this._sibling(-1);
        break;
      case "what":
        this._lensOn("code");
        break;
      case "who":
        this._lensOn("makers");
        break;
      case "repo":
        this._repo();
        break;
      case "issues":
        this._issues();
        break;
      case "translate":
        this._translate();
        break;
      case "flag":
        this._flag();
        break;
    }
  }
  /** the target, held still: a command locks it first */
  _lock() {
    const g = this.goggles;
    const el = g ? g.pointedAt : null;
    if (!el) {
      this._said = this.t.pointFirst;
      return null;
    }
    g.followGaze = false;
    if (!g.pinned) {
      g.holdOn(el);
    }
    return el;
  }
  _move(el, none) {
    if (el) {
      this.goggles.holdOn(el);
    } else {
      this._said = none;
    }
  }
  followGaze() {
    const g = this.goggles;
    if (!g) {
      return;
    }
    g.letGo();
    g.followGaze = this.gazeOn;
    this._said = this.gazeOn ? this.t.followingGaze : this.t.followingPointer;
  }
  _up() {
    const el = this._lock();
    if (el) {
      this._move(this.goggles.parentOf(el), this.t.nothingAbove);
    }
  }
  _down() {
    const el = this._lock();
    if (el) {
      this._move(this.goggles.childOf(el), this.t.nothingInside);
    }
  }
  _sibling(step) {
    const el = this._lock();
    if (el) {
      this._move(this.goggles.siblingOf(el, step), this.t.nothingBeside);
    }
  }
  _lens(id) {
    const el = this._lock();
    if (!el) {
      return null;
    }
    const State = this.goggles.constructor.state;
    State.set({ lens: id, lensOn: true, person: null });
    return el;
  }
  _lensOn(id) {
    const el = this._lens(id);
    if (el) {
      this.goggles.holdOn(el);
    }
  }
  _repo() {
    const el = this._lock();
    if (el) {
      globalThis.open(
        this.goggles.readmeOf(el) || openIssuesUrl(el.localName),
        "_blank",
        "noopener",
      );
    }
  }
  _issues() {
    const el = this._lock();
    if (el) {
      globalThis.open(openIssuesUrl(el.localName), "_blank", "noopener");
    }
  }
  _translate() {
    this.goggles.constructor.state.set({
      lens: "translate",
      lensOn: true,
      person: null,
    });
  }
  _flag() {
    const el = this._lens("flag");
    if (el) {
      this.goggles.flag(el);
    }
  }

  /* ---------- Merlin listening ---------- */
  /** the commands, said after "Future", in Merlin's list */
  _register(merlin) {
    GOGGLES_VOICE_COMMANDS.forEach((cmd) => {
      // Merlin calls context[callback]; one small context per command
      const heard = { run: () => this.run(cmd.id, this.t[cmd.id]) };
      cmd.say.forEach((say) => {
        merlin.addVoiceCommand(wakePhrase(say), heard, "run");
      });
    });
    if (merlin.hal) {
      merlin.hal.commands = { ...merlin.voiceCommands };
    }
  }
  async listen() {
    await import("@haxtheweb/super-daemon/super-daemon.js");
    const merlin = globalThis.SuperDaemonManager.requestAvailability();
    this._merlin = merlin;
    merlin.voiceSearch = true;
    await merlin.updateComplete;
    // hal-9000 loads the first time voice is wanted
    for (let i = 0; i < 40 && !merlin.hal; i++) {
      await new Promise((r) => setTimeout(r, 50));
    }
    if (!merlin.hal) {
      return;
    }
    this._register(merlin);
    if (await merlin.hal.needsSpeechConsent()) {
      // Merlin's own panel asks; listening starts once it is allowed
      this._waitingForConsent = true;
      merlin.startListening();
      return;
    }
    this._santa(true);
  }
  _consented(e) {
    if (
      this._waitingForConsent &&
      e.detail &&
      e.detail.service === "speech" &&
      e.detail.value === "allow"
    ) {
      this._waitingForConsent = false;
      setTimeout(() => this._santa(true), 0);
    }
  }
  /** Santa mode: always listening, for "Future" and a command */
  _santa(on) {
    const merlin = this._merlin;
    if (!merlin || !merlin.hal) {
      return;
    }
    if (!!merlin.santaMode !== on) {
      merlin.toggleSantaMode();
    }
    this.listening = on;
    const listener = merlin.hal.listener;
    this.onDevice =
      on && listener && typeof listener.onDevice === "boolean"
        ? listener.onDevice
        : null;
  }
  stopListening() {
    if (this.listening) {
      this._santa(false);
    }
    this._waitingForConsent = false;
  }
  _toggleListening() {
    if (this.listening) {
      this.stopListening();
    } else {
      this.listen();
    }
  }

  /* ---------- the camera, for the eyes ---------- */
  async startGaze() {
    await import("@haxtheweb/future-traveler-ar/future-traveler-ar.js");
    // the goggles by camera may already be running: its eyes are used too
    let cam = globalThis.document.querySelector("future-traveler-ar");
    if (!cam) {
      cam = globalThis.document.createElement("future-traveler-ar");
      cam.gazeOnly = true;
      cam.addEventListener("future-traveler-ar-stopped", () => {
        this.gazeOn = false;
        if (this.goggles) {
          this.goggles.followGaze = false;
        }
      });
      globalThis.document.body.appendChild(cam);
      this._ownCam = cam;
    }
    cam.gaze = true;
    this.gazeOn = true;
    if (cam.active) {
      cam.calibrateGaze();
    } else {
      cam.start();
    }
  }
  stopGaze() {
    if (this._ownCam) {
      this._ownCam.stop();
      this._ownCam.remove();
      this._ownCam = null;
    } else {
      const cam = globalThis.document.querySelector("future-traveler-ar");
      if (cam) {
        cam.gaze = false;
      }
    }
    this.gazeOn = false;
    if (this.goggles) {
      this.goggles.followGaze = false;
    }
  }

  /* ---------- asking ---------- */
  ask() {
    const d = this.shadowRoot.querySelector("dialog");
    if (d && !d.open) {
      d.showModal();
    }
  }
  _answer(yes) {
    remember();
    const d = this.shadowRoot.querySelector("dialog");
    if (yes) {
      const mic = this.shadowRoot.querySelector("#mic");
      const gaze = this.shadowRoot.querySelector("#gaze");
      if (mic && mic.value) {
        this.listen();
      }
      if (gaze && gaze.value) {
        this.startGaze();
      }
    }
    d.close();
  }

  /* ---------- drawing ---------- */
  _micWords() {
    if (!this.listening) {
      return this.t.micOff;
    }
    if (this.onDevice === true) {
      return this.t.micOnDevice;
    }
    if (this.onDevice === false) {
      return this.t.micBrowser;
    }
    return this.t.micOn;
  }
  render() {
    const b = this._box;
    const p = this._parent;
    return html`
      <dialog aria-labelledby="ask-title">
        <div class="hax-ui-dialog-titlebar">
          <h2 id="ask-title" class="hax-ui-dialog-title">${this.t.askTitle}</h2>
          <button
            type="button"
            class="hax-ui-dialog-close"
            aria-label="${this.t.close}"
            @click="${() => this._answer(false)}"
          >
            <simple-icon-lite icon="hax:admin-close"></simple-icon-lite>
          </button>
        </div>
        <div class="ask">
          <p>${this.t.askAbout}</p>
          <simple-fields-field
            id="mic"
            type="checkbox"
            label="${this.t.askMic}"
            description="${this.t.askMicAbout}"
            .value="${true}"
          ></simple-fields-field>
          <simple-fields-field
            id="gaze"
            type="checkbox"
            label="${this.t.askGaze}"
            description="${this.t.askGazeAbout}"
          ></simple-fields-field>
          <div class="row end">
            <button
              type="button"
              class="ghost"
              @click="${() => this._answer(false)}"
            >
              ${this.t.notNow}
            </button>
            <button
              type="button"
              class="solid"
              @click="${() => this._answer(true)}"
            >
              ${this.t.continue}
            </button>
          </div>
        </div>
      </dialog>
      ${
        p
          ? html`<div
              class="parent"
              aria-hidden="true"
              style="left:${p.x - 8}px;top:${p.y - 8}px;width:${p.w + 16}px;height:${p.h + 16}px"
            >
              <span>${this.t.parentOf.replace("{tag}", p.tag)}</span>
            </div>`
          : nothing
      }
      ${
        b
          ? html`<div
              class="target"
              aria-hidden="true"
              style="left:${b.x - 6}px;top:${b.y - 6}px;width:${b.w + 12}px;height:${b.h + 12}px"
            >
              <span
                >${(this._locked
                  ? this.t.targetLocked
                  : this.t.targetFree
                ).replace("{tag}", b.tag)}</span
              >
            </div>`
          : nothing
      }
      <section
        class="bar"
        style="bottom:${this._bar}px"
        aria-label="${this.t.barLabel}"
      >
        <div class="row status">
          <span
            class="dot ${this.listening ? "live" : ""}"
            aria-hidden="true"
          ></span>
          <span class="mono state"
            >${this.listening ? this.t.listeningNow : this.t.ready}</span
          >
          <span class="heard" role="status" aria-live="polite"
            >${
              this._said
                ? this._said
                : this._heard.length
                  ? this._heard.map((h) => `"${h}"`).join(" → ")
                  : this.t.hint
            }</span
          >
          <span class="mono sensors"
            >${this._micWords()} ·
            ${this.gazeOn ? this.t.gazeIsOn : this.t.gazeIsOff} ·
            ${this._locked ? this.t.locked : this.t.free}</span
          >
        </div>
        <div class="row chips" role="toolbar" aria-label="${this.t.commands}">
          ${GOGGLES_VOICE_COMMANDS.map(
            (c) =>
              html`<button
                type="button"
                class="chip"
                @click="${() => this.run(c.id)}"
              >
                <simple-icon-lite icon="${c.icon}"></simple-icon-lite
                ><span>${this.t[c.id]}</span>
              </button>`,
          )}
          <button
            type="button"
            class="chip"
            aria-pressed="${this.listening ? "true" : "false"}"
            @click="${this._toggleListening}"
          >
            <simple-icon-lite
              icon="${this.listening ? "av:mic-off" : "av:mic"}"
            ></simple-icon-lite
            ><span
              >${this.listening ? this.t.stopListening : this.t.listen}</span
            >
          </button>
        </div>
      </section>
    `;
  }
  static get styles() {
    return [
      super.styles,
      ...HaxUiDialogTitlebarStyles,
      css`
        :host {
          position: fixed;
          inset: 0;
          pointer-events: none;
          display: block;
          font-family: var(--ddd-font-navigation);
          --gv-navy: var(--ddd-theme-default-nittanyNavy);
          --gv-yellow: var(--ddd-theme-default-keystoneYellow);
          --gv-blue: var(--ddd-theme-default-pughBlue);
          --gv-beaver: var(--ddd-theme-default-beaverBlue);
          --gv-white: var(--ddd-theme-default-white);
        }
        .mono {
          font-family: var(--ddd-font-mono, monospace);
          letter-spacing: 0.06em;
        }
        .target,
        .parent {
          position: fixed;
          box-sizing: border-box;
          border-radius: var(--ddd-radius-md);
        }
        .target {
          border: var(--ddd-border-size-md) solid var(--gv-yellow);
          box-shadow: 0 0 0 1px var(--gv-navy);
        }
        .parent {
          border: var(--ddd-border-size-sm) dashed var(--gv-beaver);
          box-shadow: 0 0 0 1px var(--gv-white);
        }
        .target span,
        .parent span {
          position: absolute;
          font-family: var(--ddd-font-mono, monospace);
          font-size: var(--ddd-font-size-4xs);
          line-height: 1.2;
          padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
          border-radius: var(--ddd-radius-xs);
          white-space: nowrap;
        }
        .target span {
          right: 0;
          bottom: calc(100% + var(--ddd-spacing-1));
          background: var(--gv-yellow);
          color: var(--gv-navy);
          font-weight: var(--ddd-font-weight-bold);
        }
        .parent span {
          left: var(--ddd-spacing-3);
          top: calc(100% + var(--ddd-spacing-1));
          background: var(--gv-white);
          color: var(--gv-beaver);
        }
        .bar {
          position: fixed;
          left: var(--ddd-spacing-4);
          right: var(--ddd-spacing-4);
          max-height: 45dvh;
          overflow-y: auto;
          overscroll-behavior: contain;
          box-sizing: border-box;
          pointer-events: auto;
          background: var(--gv-navy);
          color: var(--gv-white);
          border: var(--ddd-border-size-sm) solid var(--gv-yellow);
          border-bottom: 0;
          border-radius: var(--ddd-radius-lg) var(--ddd-radius-lg) 0 0;
          padding: var(--ddd-spacing-3) var(--ddd-spacing-4);
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-2);
        }
        .row {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3);
          flex-wrap: wrap;
        }
        .row.end {
          justify-content: flex-end;
        }
        .dot {
          width: var(--ddd-spacing-3);
          height: var(--ddd-spacing-3);
          border-radius: 50%;
          border: var(--ddd-border-size-sm) solid var(--gv-yellow);
          box-sizing: border-box;
        }
        .dot.live {
          background: var(--gv-yellow);
        }
        .state {
          color: var(--gv-yellow);
          font-size: var(--ddd-font-size-4xs);
        }
        .heard {
          flex: 1 1 280px;
          font-size: var(--ddd-font-size-4xs);
        }
        .sensors {
          color: var(--gv-blue);
          font-size: var(--ddd-font-size-4xs);
        }
        .chips {
          gap: var(--ddd-spacing-2);
        }
        .chip {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1);
          min-height: var(--ddd-spacing-10);
          padding: 0 var(--ddd-spacing-3);
          border-radius: var(--ddd-radius-rounded);
          border: var(--ddd-border-size-xs) solid var(--gv-blue);
          background: transparent;
          color: var(--gv-white);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          cursor: pointer;
        }
        .chip:hover,
        .chip:focus-visible,
        .chip[aria-pressed="true"] {
          border-color: var(--gv-yellow);
          border-width: var(--ddd-border-size-sm);
        }
        .chip:focus-visible,
        dialog button:focus-visible {
          outline: var(--ddd-border-size-sm) solid var(--gv-yellow);
          outline-offset: 2px;
        }
        .chip simple-icon-lite {
          --simple-icon-width: var(--ddd-icon-4xs);
          --simple-icon-height: var(--ddd-icon-4xs);
          --simple-icon-color: currentColor;
        }
        dialog {
          pointer-events: auto;
          max-width: min(560px, calc(100vw - 32px));
          max-height: calc(100dvh - 32px);
          overflow-y: auto;
          box-sizing: border-box;
          border: 0;
          border-radius: 8px;
          padding: 0;
          background: var(--gv-white);
          color: var(--ddd-theme-default-coalyGray);
          color-scheme: light;
          font-family: var(--ddd-font-primary);
        }
        dialog::backdrop {
          background: rgba(0, 30, 68, 0.6);
        }
        .ask {
          padding: var(--ddd-spacing-6);
        }
        dialog p {
          margin: 0 0 var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
          line-height: 1.5;
        }
        dialog button {
          min-height: 44px;
          padding: 0 var(--ddd-spacing-5);
          border-radius: var(--ddd-radius-rounded);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          cursor: pointer;
        }
        dialog .ghost {
          border: var(--ddd-border-size-sm) solid var(--gv-navy);
          background: var(--gv-white);
          color: var(--gv-navy);
        }
        dialog .solid {
          border: var(--ddd-border-size-sm) solid var(--gv-navy);
          background: var(--gv-navy);
          color: var(--gv-white);
        }
        dialog .solid:hover,
        dialog .solid:focus-visible {
          background: var(--gv-beaver);
        }
        @media (max-width: 600px) {
          .bar {
            left: 0;
            right: 0;
            padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          }
          .sensors {
            flex-basis: 100%;
          }
          .chips {
            flex-wrap: nowrap;
            overflow-x: auto;
            overscroll-behavior-x: contain;
            padding-bottom: var(--ddd-spacing-1);
          }
          .chip {
            flex: none;
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(HaxcmsGogglesVoice.tag, HaxcmsGogglesVoice);
