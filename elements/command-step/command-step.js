/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/a11y-collapse/a11y-collapse.js";

/**
 * `command-step`
 * One setup step: a command to run, what you should see when it works, and
 * what to do when it doesn't. The command and its output are plain text
 * (shown with textContent, never as HTML); the fixes are the element's own
 * content, so authors write them in place with any HAX blocks.
 *
 * - The command has a Copy button in the block header.
 * - "You should see" shows only when there is expected output.
 * - "If it does not match" shows only when there are fixes. It is closed
 *   for learners and open while HAX is editing, so authors can write in it.
 *
 * @demo demo/index.html
 * @element command-step
 */
export class CommandStep extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "command-step";
  }

  constructor() {
    super();
    this.title = "";
    this.command = "";
    this.output = "";
    this._copyState = "";
    this._hasFixes = false;
    this._haxstate = false;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      label: "Command",
      youShouldSee: "You should see",
      ifItDoesNotMatch: "If it does not match",
      copy: "Copy",
      copied: "Copied",
      copyFailed: "Copy failed",
      copyCommand: "Copy the command",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/command-step.en.json", import.meta.url).href +
        "/../",
    });
  }

  static get properties() {
    return {
      ...super.properties,
      /**
       * What this step does, shown in the block header
       */
      title: { type: String },
      /**
       * The command to run. Plain text; line breaks are kept.
       */
      command: { type: String },
      /**
       * What the learner should see when the command works. Plain text.
       */
      output: { type: String },
      _copyState: { type: String, state: true },
      _hasFixes: { type: Boolean, state: true },
      _haxstate: { type: Boolean, state: true },
    };
  }

  static get styles() {
    return [
      super.styles,
      DDDBlockStyles,
      css`
        :host {
          display: block;
          margin: var(--ddd-stack-gap, var(--ddd-spacing-4)) 0;
        }
        :host([hidden]) {
          display: none;
        }
        .ddd-block-body {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-3);
          padding: var(--ddd-surface-padding, var(--ddd-spacing-4));
        }
        pre {
          display: block;
          box-sizing: border-box;
          max-width: 100%;
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-3) var(--ddd-spacing-4);
          overflow: auto;
          white-space: pre;
          border-radius: var(--ddd-radius-sm);
          font-family: var(--ddd-font-mono, monospace);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-140);
          tab-size: 2;
        }
        /* the code inside a pre is plain text on the pre's own surface, not
           DDD's inline code chip */
        pre.command code,
        pre.output code {
          display: block;
          padding: var(--ddd-spacing-0);
          margin: var(--ddd-spacing-0);
          border: none;
          border-radius: var(--ddd-radius-0);
          background: transparent;
          color: inherit;
          font: inherit;
          line-height: inherit;
          transition: none;
        }
        pre:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        .command {
          background-color: light-dark(
            var(--ddd-theme-default-potentialMidnight),
            var(--ddd-theme-default-coalyGray)
          );
          color: var(--ddd-theme-default-white);
        }
        .output {
          background-color: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
        }
        .section-label {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-1);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        a11y-collapse {
          margin: var(--ddd-spacing-0);
        }
        .fixes[hidden] {
          display: none;
        }
        .copy-state {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
      `,
    ];
  }

  render() {
    return html`<div class="ddd-block" role="group" aria-labelledby="header">
      ${renderDDDBlockHeader({
        id: "header",
        icon: "icons:code",
        label: this.t.label,
        title: this.title,
        actions: this.command
          ? html`<button
              type="button"
              class="ddd-block-action has-text"
              id="copy"
              data-testid="command-step-copy"
              title="${this.t.copyCommand}"
              @click="${this._copyCommand}"
            >
              <simple-icon-lite
                icon="${
                  this._copyState === "copied"
                    ? "icons:check"
                    : "icons:content-copy"
                }"
              ></simple-icon-lite>
              <span>${this._copyLabel}</span>
            </button>`
          : "",
      })}
      <div class="ddd-block-body">
        <pre
          class="command"
          part="command"
          aria-labelledby="header"
          ?hidden="${!this.command}"
        ><code>${this.command}</code></pre>
        ${
          this.output
            ? html`<div class="expected">
                <p class="section-label" id="output-label">
                  ${this.t.youShouldSee}
                </p>
                <pre
                  class="output"
                  part="output"
                  aria-labelledby="output-label"
                ><code>${this.output}</code></pre>
              </div>`
            : ""
        }
        <div class="fixes" ?hidden="${!this._hasFixes && !this._haxstate}">
          <a11y-collapse
            heading-button
            heading="${this.t.ifItDoesNotMatch}"
            ?expanded="${this._haxstate}"
            part="fixes"
            ><slot @slotchange="${this._fixesChanged}"></slot
          ></a11y-collapse>
        </div>
        <span class="copy-state" role="status">${this._copyAnnouncement}</span>
      </div>
    </div>`;
  }

  get _copyLabel() {
    if (this._copyState === "copied") return this.t.copied;
    if (this._copyState === "failed") return this.t.copyFailed;
    return this.t.copy;
  }

  get _copyAnnouncement() {
    return this._copyState ? this._copyLabel : "";
  }

  /**
   * Fixes are any element or text the author put inside the step
   */
  _fixesChanged(e) {
    const nodes = e.target.assignedNodes({ flatten: true });
    this._hasFixes = nodes.some(
      (node) =>
        node.nodeType === 1 ||
        (node.nodeType === 3 && node.textContent.trim() !== ""),
    );
  }

  async _copyCommand() {
    clearTimeout(this.__copyReset);
    let ok = false;
    try {
      if (
        globalThis.navigator &&
        globalThis.navigator.clipboard &&
        globalThis.navigator.clipboard.writeText
      ) {
        await globalThis.navigator.clipboard.writeText(this.command);
        ok = true;
      }
    } catch {
      ok = false;
    }
    this._copyState = ok ? "copied" : "failed";
    this.__copyReset = setTimeout(() => {
      this._copyState = "";
    }, 2000);
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.__scrollObserver && this.shadowRoot) {
      this.shadowRoot
        .querySelectorAll("pre")
        .forEach((pre) => this.__scrollObserver.observe(pre));
    }
  }

  disconnectedCallback() {
    clearTimeout(this.__copyReset);
    if (this.__scrollObserver) {
      this.__scrollObserver.disconnect();
    }
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (!this.__scrollObserver && "ResizeObserver" in globalThis) {
      this.__scrollObserver = new globalThis.ResizeObserver(() =>
        this._syncScrollFocus(),
      );
    }
    if (this.__scrollObserver) {
      this.shadowRoot
        .querySelectorAll("pre")
        .forEach((pre) => this.__scrollObserver.observe(pre));
    }
    this._syncScrollFocus();
  }

  /**
   * Keyboard users must be able to scroll a long command or output (WCAG
   * 2.1.1), so a code box joins the tab order only while it overflows
   */
  _syncScrollFocus() {
    if (!this.shadowRoot) {
      return;
    }
    this.shadowRoot.querySelectorAll("pre").forEach((pre) => {
      if (pre.scrollWidth > pre.clientWidth) {
        pre.setAttribute("tabindex", "0");
      } else {
        pre.removeAttribute("tabindex");
      }
    });
  }

  /**
   * HAX hooks this element implements
   */
  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
      editModeChanged: "haxeditModeChanged",
    };
  }

  /**
   * While HAX is editing, the fixes are open so authors can write in them
   */
  haxeditModeChanged(val) {
    this._haxstate = Boolean(val);
  }

  /**
   * Register the haxProperties locales so HAX can translate the editor UI.
   * Files live at locales/command-step.haxProperties.<lang>.json
   */
  haxgizmoRegistration(_store) {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `command-step.haxProperties`,
          localesPath:
            new URL("./locales/command-step.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}

globalThis.customElements.define(CommandStep.tag, CommandStep);
