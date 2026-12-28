/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDHostPaddingStyles } from "@haxtheweb/d-d-d/lib/DDDFrame.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { DDDBlockStyles } from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { Recorder } from "./lib/vmsg-fork.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";

/** milliseconds as mm:ss */
export function recordingTime(msecs) {
  const total = Math.max(0, Math.round((Number(msecs) || 0) / 1000));
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  return `${pad(total / 60)}:${pad(total % 60)}`;
}

/**
 * `voice-recorder`
 * Records from the microphone and hands back an MP3 (LAME, in a worker).
 * The controls are DDD block actions, an icon and words, the same as
 * screen-recorder: Record, Stop, then Preview, Record again and Save.
 *
 * @demo demo/index.html
 * @element voice-recorder
 * @fires voice-recorder-recording-blob - the saved take, `detail.value` is
 *   the MP3 Blob
 * @fires vmsg-ready - the microphone and encoder are ready to record
 */
class VoiceRecorder extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "voice-recorder";
  }

  static get properties() {
    return {
      ...super.properties,
      /** A recording session is open (the microphone is in use). */
      recording: { type: Boolean, reflect: true },
      /** Label of the button that opens a session. */
      label: { type: String },
      _status: { type: String, state: true },
      _elapsed: { type: Number, state: true },
      _previewing: { type: Boolean, state: true },
      _error: { type: String, state: true },
      _announcement: { type: String, state: true },
    };
  }

  constructor() {
    super();
    this.recording = false;
    this.label = "Activate Recorder";
    // off, starting, ready, recording, recorded
    this._status = "off";
    this._elapsed = 0;
    this._previewing = false;
    this._error = "";
    this._announcement = "";
    this._recorder = null;
    this._preview = null;
    this._timer = null;
    this.t = {
      ...this.t,
      starting: "Starting the microphone",
      record: "Record",
      stop: "Stop",
      recordAgain: "Record again",
      preview: "Preview",
      pausePreview: "Pause",
      save: "Save",
      recordingTime: "Recording time",
      recordingStarted: "Recording started",
      recordingStopped: "Recording stopped",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/voice-recorder.en.json", import.meta.url).href +
        "/../",
    });
  }

  static get styles() {
    return [
      super.styles,
      DDDBlockStyles,
      DDDHostPaddingStyles,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
          color: inherit;
        }
        .recorder {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: var(--ddd-spacing-2);
          margin: var(--ddd-spacing-2) 0;
        }
        /* actions read in light and dark: the edge holds 3:1, the words
           are the text color */
        .ddd-block-action {
          min-height: var(--ddd-spacing-9, 36px);
          border-color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneGray)
          );
          color: inherit;
        }
        /* recording is the one red mark, on the icon, beside the word */
        .record simple-icon-lite,
        .stop simple-icon-lite {
          --simple-icon-color: light-dark(
            var(--ddd-theme-default-original87Pink),
            var(--ddd-theme-default-discoveryCoral)
          );
        }
        /* saving the take is the main action: filled */
        .save {
          border-color: transparent;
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
        .timer {
          min-width: 3.5em;
          font-size: var(--ddd-font-size-4xs);
          font-variant-numeric: tabular-nums;
          text-align: center;
        }
        :host([recording]) .timer.live::before {
          content: "";
          display: inline-block;
          width: var(--ddd-spacing-2);
          height: var(--ddd-spacing-2);
          margin-inline-end: var(--ddd-spacing-1);
          border-radius: var(--ddd-radius-circle, 50%);
          background-color: light-dark(
            var(--ddd-theme-default-original87Pink),
            var(--ddd-theme-default-discoveryCoral)
          );
          vertical-align: middle;
        }
        .status {
          font-size: var(--ddd-font-size-4xs);
        }
        .error {
          flex-basis: 100%;
          margin: 0;
          padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
          border: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-original87Pink),
            var(--ddd-theme-default-discoveryCoral)
          );
          border-radius: var(--ddd-radius-sm);
          font-size: var(--ddd-font-size-4xs);
          text-align: center;
        }
      `,
    ];
  }

  /** One DDD block action: an icon and words */
  _action(className, icon, label, onClick, disabled = false) {
    return html`<button
      type="button"
      class="ddd-block-action has-text ${className}"
      ?disabled="${disabled}"
      @click="${onClick}"
    >
      <simple-icon-lite icon="${icon}" aria-hidden="true"></simple-icon-lite>
      <span>${label}</span>
    </button>`;
  }

  render() {
    const error = this._error
      ? html`<p class="error" role="alert">${this._error}</p>`
      : nothing;
    if (!this.recording) {
      return html`<div class="recorder">
          ${error}
          ${this._action("activate", "av:mic", this.label, () =>
            this.toggleRecording(),
          )}
        </div>
        <slot></slot>`;
    }
    const status = this._status;
    const timer = html`<span
      class="timer ${status === "recording" ? "live" : ""}"
      role="timer"
      aria-live="off"
      aria-label="${this.t.recordingTime}"
      >${recordingTime(this._elapsed)}</span
    >`;
    let controls = nothing;
    if (status === "starting") {
      controls = html`<span class="status">${this.t.starting}</span>`;
    } else if (status === "ready") {
      controls = html`${timer}
      ${this._action("record", "av:fiber-manual-record", this.t.record, () =>
        this.startRecording(),
      )}`;
    } else if (status === "recording") {
      controls = html`${timer}
      ${this._action("stop", "av:stop", this.t.stop, () =>
        this.stopRecording(),
      )}`;
    } else if (status === "stopping") {
      controls = html`${timer}
      ${this._action("stop", "av:stop", this.t.stop, () => {}, true)}`;
    } else if (status === "recorded") {
      controls = html`${timer}
      ${this._action("record", "icons:refresh", this.t.recordAgain, () =>
        this.startRecording(),
      )}
      ${this._action(
        "preview",
        this._previewing ? "av:pause" : "av:play-arrow",
        this._previewing ? this.t.pausePreview : this.t.preview,
        () => this.togglePreview(),
      )}
      ${this._action("save", "icons:save", this.t.save, () => this.save())}`;
    }
    return html`<div class="recorder" role="group" aria-label="${this.label}">
        ${error} ${controls}
      </div>
      <div class="sr-only" aria-live="polite">${this._announcement}</div>
      <slot></slot>`;
  }

  toggleRecording(_e) {
    this.recording = !this.recording;
  }

  // in willUpdate, so opening or closing a session draws in the same update
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    if (changedProperties.has("recording")) {
      if (this.recording) {
        this.recorder();
      } else if (changedProperties.get("recording")) {
        this._release();
      }
    }
  }

  disconnectedCallback() {
    this._release();
    super.disconnectedCallback();
  }

  /** Open a session: the microphone, then the MP3 encoder */
  recorder() {
    this._error = "";
    this._elapsed = 0;
    this._status = "starting";
    return this._openRecorder().then(
      () => {
        this._status = "ready";
        this.dispatchEvent(
          new CustomEvent("vmsg-ready", { detail: { value: true } }),
        );
      },
      (error) => this._fail(error),
    );
  }

  _openRecorder() {
    this._closeRecorder();
    const recorder = new Recorder(
      { wasmURL: new URL("./lib/vmsg.wasm", import.meta.url).href },
      null,
    );
    this._recorder = recorder;
    return recorder.initAudio().then(() => {
      if (recorder !== this._recorder) {
        throw new Error("superseded");
      }
      return recorder.initWorker();
    });
  }

  _closeRecorder() {
    if (this._recorder) {
      this._recorder.close();
      this._recorder = null;
    }
  }

  _fail(error) {
    if (error && error.message === "superseded") {
      return;
    }
    console.error(error);
    this._error = String(error);
    this._release();
    this.recording = false;
  }

  /** Start a take; a second take opens the microphone again */
  startRecording() {
    this._stopPreview();
    const begin = () => {
      this._recorder.startRecording();
      this._status = "recording";
      this._announcement = this.t.recordingStarted;
      const start = Date.now();
      this._elapsed = 0;
      this._timer = globalThis.setInterval(() => {
        this._elapsed = Date.now() - start;
      }, 250);
    };
    // the microphone is let go after each take
    if (this._status === "recorded" || !this._recorder) {
      this._status = "starting";
      return this._openRecorder().then(begin, (error) => this._fail(error));
    }
    begin();
    return Promise.resolve();
  }

  /** End the take; the encoder hands back the MP3 */
  stopRecording() {
    this._clearTimer();
    this._status = "stopping";
    const recorder = this._recorder;
    return recorder.stopRecording().then(
      (blob) => {
        if (recorder !== this._recorder) {
          return;
        }
        this._blob = blob;
        this._status = "recorded";
        this._announcement = this.t.recordingStopped;
      },
      (error) => this._fail(error),
    );
  }

  togglePreview() {
    if (!this._recorder || !this._recorder.blobURL) {
      return;
    }
    if (!this._preview) {
      this._preview = new Audio();
      this._preview.addEventListener("ended", () => {
        this._previewing = false;
      });
    }
    if (this._previewing) {
      this._stopPreview();
    } else {
      if (this._preview.src !== this._recorder.blobURL) {
        this._preview.src = this._recorder.blobURL;
      }
      this._previewing = true;
      const started = this._preview.play();
      if (started && started.catch) {
        started.catch(() => {
          this._previewing = false;
        });
      }
    }
  }

  _stopPreview() {
    if (this._preview) {
      this._preview.pause();
    }
    this._previewing = false;
  }

  /** Hand the take to whoever opened the recorder, and close the session */
  save() {
    const blob = this._blob;
    if (!blob) {
      return;
    }
    this.dispatchEvent(
      new CustomEvent("voice-recorder-recording-blob", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { value: blob },
      }),
    );
    this.recording = false;
  }

  _clearTimer() {
    if (this._timer) {
      globalThis.clearInterval(this._timer);
      this._timer = null;
    }
  }

  /** Let go of the microphone, the encoder and any take */
  _release() {
    this._clearTimer();
    this._stopPreview();
    this._closeRecorder();
    this._blob = null;
    this._status = "off";
    this._elapsed = 0;
  }
}
globalThis.customElements.define(VoiceRecorder.tag, VoiceRecorder);
export { VoiceRecorder };
