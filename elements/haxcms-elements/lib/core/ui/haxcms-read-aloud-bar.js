/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";

/**
 * `haxcms-read-aloud-bar`
 * A slim player along the bottom of the window while the page is read
 * aloud: what's being read, where it is (3 of 24), and back, play / pause,
 * next and stop, so the reader never has to go back to the Aa panel. At a
 * video or audio clip it offers Play it and Skip it; while the clip plays,
 * Pause it and Carry on reading. At the end of a page it offers the next
 * one; "Keep going to the next page" makes that happen by itself, so a
 * site can be listened to like a podcast.
 *
 * Voice control (where the browser can listen) lets all of that be said
 * instead: pause, next, back, slower, faster, read from here, stop, and
 * yes or no when it asks about a clip. It is off until pressed, asks for
 * speech consent the way Merlin and the goggles do, and shows what can be
 * said and what it heard just above the bar.
 *
 * HAXCMSReadingSettingsMixin puts one on the page when reading starts and
 * takes it away when reading stops; it isn't authored. `reader` is the
 * theme that owns the reading: the bar calls its readAloud* methods.
 *
 * While shown, it pads the end of the page by its own height so the last
 * of the content can still scroll above it.
 *
 * @element haxcms-read-aloud-bar
 */
class HAXCMSReadAloudBar extends LitElement {
  static get tag() {
    return "haxcms-read-aloud-bar";
  }

  static get properties() {
    return {
      /**
       * ReadAloud's states (playing, paused, media, watching, ended), or
       * turning while the next page loads
       */
      state: { type: String },
      /** the piece being read, counted from 0 (-1 when none) */
      index: { type: Number },
      /** how many pieces there are */
      count: { type: Number },
      /** what's being read, in words */
      text: { type: String },
      /** what reading stopped at, said for screen readers ("" when not stopped) */
      status: { type: String },
      /** go on to the next page by itself at the end of each one */
      autoNext: { type: Boolean },
      /** the strings to show, from the theme's reading strings */
      t: { type: Object },
      /** the browser can listen, so voice control is offered */
      canVoice: { type: Boolean },
      /** voice control is on */
      voice: { type: Boolean },
      /** waiting on speech consent before voice control can start */
      voiceAsking: { type: Boolean },
      /** why voice control is off, when it went off by itself */
      voiceNote: { type: String },
      /** what voice control last heard */
      heard: { type: String },
    };
  }

  constructor() {
    super();
    this.state = "idle";
    this.index = -1;
    this.count = 0;
    this.text = "";
    this.status = "";
    this.autoNext = false;
    this.t = {};
    this.canVoice = false;
    this.voice = false;
    this.voiceAsking = false;
    this.voiceNote = "";
    this.heard = "";
    /** the theme reading aloud (has readAloudPause and the rest) */
    this.reader = null;
    this.__padded = null;
    this.__resize = null;
  }

  connectedCallback() {
    super.connectedCallback();
    // keep the end of the page clear of the bar
    const body = globalThis.document.body;
    this.__padded = body.style.paddingBlockEnd;
    if (globalThis.ResizeObserver) {
      this.__resize = new globalThis.ResizeObserver(() => {
        body.style.paddingBlockEnd = `${this.offsetHeight}px`;
      });
      this.__resize.observe(this);
    }
  }

  disconnectedCallback() {
    if (this.__resize) {
      this.__resize.disconnect();
      this.__resize = null;
    }
    globalThis.document.body.style.paddingBlockEnd = this.__padded || "";
    super.disconnectedCallback();
  }

  /** put focus on the main button (Play it, at a clip) */
  async focusMain() {
    await this.updateComplete;
    const main = this.shadowRoot.querySelector(".main");
    if (main) {
      main.focus();
    }
  }

  _call(method) {
    if (this.reader && typeof this.reader[method] === "function") {
      this.reader[method]();
    }
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // the list of what can be said loads the first time voice is on
    if (changedProperties.has("voice") && this.voice) {
      import("@haxtheweb/voice-commands/voice-commands.js");
    }
  }

  _voiceButton() {
    const t = this.t;
    const on = this.voice || this.voiceAsking;
    return html`<button
      type="button"
      class="voice-toggle"
      data-testid="haxcms-read-aloud-bar-voice"
      aria-pressed="${on ? "true" : "false"}"
      title="${t.readingVoiceControl}"
      @click="${() => this._call("readAloudToggleVoice")}"
    >
      <simple-icon-lite
        icon="${on ? "av:mic" : "av:mic-off"}"
        aria-hidden="true"
      ></simple-icon-lite
      ><span class="label">${t.readingVoiceControl}</span>
    </button>`;
  }

  _voiceRow() {
    const t = this.t;
    if (this.voiceAsking) {
      return html`<div class="voice">
        <hax-consent-gate variant="panel" service="speech"></hax-consent-gate>
      </div>`;
    }
    if (!this.voice && !this.voiceNote) {
      return "";
    }
    return html`<div
      class="voice"
      role="group"
      aria-label="${t.readingVoiceControl}"
    >
      ${
        this.voice
          ? html`<voice-commands feature="read-aloud"></voice-commands>`
          : ""
      }
      <p class="heard" role="status">${this.heard || this.voiceNote}</p>
    </div>`;
  }

  _autoNext(e) {
    const on = !!(e.detail && e.detail.value);
    // it also reports the value it was drawn with
    if (on !== this.autoNext && this.reader) {
      this.reader.readAloudSetAutoNext(on);
    }
  }

  _btn(icon, label, method, control, cls = "") {
    return html`<button
      type="button"
      class="${cls}"
      data-testid="haxcms-read-aloud-bar-${control}"
      title="${label}"
      @click="${() => this._call(method)}"
    >
      <simple-icon-lite icon="${icon}" aria-hidden="true"></simple-icon-lite
      ><span class="label">${label}</span>
    </button>`;
  }

  _main() {
    const t = this.t;
    switch (this.state) {
      case "playing":
        return this._btn(
          "av:pause",
          t.readingPause,
          "readAloudPause",
          "pause",
          "main",
        );
      case "media":
        return this._btn(
          "av:play-circle-outline",
          t.readingPlayVideo,
          "readAloudPlayMedia",
          "media-play",
          "main",
        );
      case "ended":
        return this._btn(
          "icons:arrow-forward",
          t.readingNextPage,
          "readAloudNextPage",
          "next-page",
          "main",
        );
      case "watching":
        return this._btn(
          "av:pause-circle-outline",
          t.readingPauseMedia,
          "readAloudHoldMedia",
          "media-pause",
          "main",
        );
      default:
        return this._btn(
          "av:play-arrow",
          t.readingResume,
          "readAloudResume",
          "resume",
          "main",
        );
    }
  }

  render() {
    const t = this.t;
    const said = ["media", "watching", "ended", "turning"].includes(this.state);
    const where =
      this.index >= 0 && this.index < this.count
        ? (t.readingBarCount || "{index} of {count}")
            .replace("{index}", this.index + 1)
            .replace("{count}", this.count)
        : "";
    return html`${this._voiceRow()}
      <div class="bar" role="region" aria-label="${t.readingAloud}">
        <p class="now">
          <simple-icon-lite
            icon="av:volume-up"
            aria-hidden="true"
          ></simple-icon-lite>
          <span class="where">${where}</span>
          <span class="what">${this.text}</span>
        </p>
        <div class="controls">
          ${
            this.state === "turning"
              ? ""
              : this._btn(
                  "av:skip-previous",
                  t.readingBack,
                  "readAloudPrevious",
                  "back",
                )
          }
          ${this.state === "turning" ? "" : this._main()}
          ${
            this.state === "turning" || this.state === "ended"
              ? ""
              : this._btn(
                  "av:skip-next",
                  this.state === "media"
                    ? t.readingSkipMedia
                    : this.state === "watching"
                      ? t.readingCarryOn
                      : t.readingNext,
                  "readAloudNext",
                  "next",
                )
          }
          ${this._btn("av:stop", t.readingStop, "readAloudStop", "stop")}
          ${this.canVoice && this.state !== "turning" ? this._voiceButton() : ""}
        </div>
        <simple-fields-field
          class="hax-ui-simple-field keep-going"
          type="checkbox"
          data-testid="haxcms-read-aloud-bar-auto-next"
          label="${t.readingAutoNext}"
          .value="${this.autoNext}"
          @value-changed="${this._autoNext}"
        ></simple-fields-field>
        <p class="status" role="status">${said ? this.status : ""}</p>
      </div>`;
  }

  static get styles() {
    return [
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          position: fixed;
          inset-inline: 0;
          inset-block-end: 0;
          z-index: calc(var(--ddd-z-sticky, 200) + 1);
          display: block;
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-140);
        }
        :host([hidden]) {
          display: none;
        }
        .bar {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3);
          box-sizing: border-box;
          min-height: var(--ddd-spacing-12);
          padding: var(--ddd-spacing-1) var(--ddd-spacing-4);
          padding-block-end: max(
            var(--ddd-spacing-1),
            env(safe-area-inset-bottom, 0px)
          );
          border-block-start: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          box-shadow: var(--ddd-boxShadow-sm);
        }
        .now {
          display: flex;
          flex: 1;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-width: 0;
          margin: var(--ddd-spacing-0);
          --simple-icon-width: var(--ddd-icon-4xs);
          --simple-icon-height: var(--ddd-icon-4xs);
        }
        .now simple-icon-lite {
          flex: none;
        }
        .where {
          flex: none;
          font-weight: var(--ddd-font-weight-bold);
        }
        .where:empty {
          display: none;
        }
        .what {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .controls {
          display: flex;
          flex: none;
          gap: var(--ddd-spacing-1);
        }
        .keep-going {
          flex: none;
          margin: var(--ddd-spacing-0);
        }
        button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: var(--ddd-spacing-1);
          min-width: var(--ddd-spacing-9);
          min-height: var(--ddd-spacing-9);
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
        button:hover {
          border-color: currentColor;
        }
        button:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        .voice {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-1) var(--ddd-spacing-3);
          box-sizing: border-box;
          padding: var(--ddd-spacing-1) var(--ddd-spacing-4);
          border-block-start: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
        }
        .voice voice-commands {
          flex: 1 1 auto;
          min-width: 0;
        }
        .heard {
          margin: var(--ddd-spacing-0);
          font-weight: var(--ddd-font-weight-medium);
        }
        .heard:empty {
          display: none;
        }
        .voice hax-consent-gate {
          flex: 1 1 100%;
        }
        button[aria-pressed="true"] {
          border-color: currentColor;
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
        }
        .status {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: -1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        /* a phone: what's read sits above the buttons, and each button puts
         its name under its icon so the four share the width */
        @media (max-width: 640px) {
          .voice {
            padding-inline: var(--ddd-spacing-2);
          }
          .bar {
            flex-wrap: wrap;
            gap: var(--ddd-spacing-1) var(--ddd-spacing-2);
            padding-inline: var(--ddd-spacing-2);
          }
          .now {
            flex-basis: 100%;
          }
          .controls {
            flex: 1 1 100%;
          }
          .keep-going {
            flex-basis: 100%;
          }
          button {
            flex: 1 1 0;
            flex-direction: column;
            gap: var(--ddd-spacing-0);
            min-width: 0;
            padding: var(--ddd-spacing-1);
            line-height: var(--ddd-lh-120);
          }
          .label {
            font-size: var(--ddd-font-size-4xs);
            text-align: center;
            overflow-wrap: anywhere;
          }
        }
        @media (forced-colors: active) {
          .bar,
          .voice {
            border-color: CanvasText;
          }
          button[aria-pressed="true"] {
            border-width: var(--ddd-border-size-md);
          }
        }
        @media print {
          :host {
            display: none;
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(HAXCMSReadAloudBar.tag, HAXCMSReadAloudBar);
export { HAXCMSReadAloudBar };
