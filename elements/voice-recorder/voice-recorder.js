/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { record } from "./lib/vmsg-fork.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
/**
 * `voice-recorder`
 * `LAME bridge`
 *
 * @demo demo/index.html
 * @element voice-recorder
 */
class VoiceRecorder extends LitElement {
  static get styles() {
    return [
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation, sans-serif);
        }
        /* an admin button: outline, mic icon and label in the text color,
           so it reads in light and dark (was white text on yellow) */
        simple-icon-button-lite {
          display: inline-flex;
          box-sizing: border-box;
          min-height: var(--ddd-spacing-8, 32px);
          margin: var(--ddd-spacing-1, 4px);
          padding: 0 var(--ddd-spacing-3, 12px);
          border: 1px solid
            light-dark(
              var(--ddd-theme-default-slateGray, #314d64),
              var(--ddd-theme-default-limestoneGray, #a2aaad)
            );
          border-radius: var(--ddd-radius-sm, 4px);
          background-color: transparent;
          color: inherit;
          font-size: var(--ddd-font-size-4xs, 16px);
          --simple-icon-width: var(--ddd-icon-4xs, 16px);
          --simple-icon-height: var(--ddd-icon-4xs, 16px);
        }
      `,
    ];
  }
  render() {
    return html`
      ${
        !this.recording
          ? html`
              <simple-icon-button-lite
                icon="av:mic"
                label="${this.label}"
                @click="${this.toggleRecording}"
                >${this.label}</simple-icon-button-lite
              >
            `
          : html``
      }
      <slot></slot>
    `;
  }
  static get properties() {
    return {
      recording: {
        type: Boolean,
      },
      label: {
        type: String,
      },
    };
  }
  /**
   * Convention we use
   */
  static get tag() {
    return "voice-recorder";
  }

  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.recording = false;
    this.label = "Activate Recorder";
  }
  toggleRecording(_e) {
    this.recording = !this.recording;
  }
  updated(changedProperties) {
    if (changedProperties.has("recording") && this.recording) {
      this.recorder();
    }
  }
  /**
   * Toggle the LAME bridge
   */
  recorder() {
    // need to start...
    record(
      {
        wasmURL: new URL("./lib/vmsg.wasm", import.meta.url).href,
      },
      this,
    )
      .then((blob) => {
        this.dispatchEvent(
          new CustomEvent("voice-recorder-recording-blob", {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: {
              value: blob,
            },
          }),
        );
        this.recording = false;
        this.innerHTML = "";
      })
      .catch(() => {
        // cancelling the form (no take) or a failed init rejects the
        // record() promise; reset the state so the activate button comes
        // back without a reload. keep any fork-drawn error message visible
        // so users know why the session failed; it clears on the next take.
        this.recording = false;
        if (!this.querySelector(".vmsg-error")) {
          this.innerHTML = "";
        }
      });
  }
}
globalThis.customElements.define(VoiceRecorder.tag, VoiceRecorder);
export { VoiceRecorder };
