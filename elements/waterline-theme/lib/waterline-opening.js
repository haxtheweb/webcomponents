/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { WaterlineColors } from "./waterline-colors.js";
import { ScrollScene, span, ease } from "./waterline-scroll.js";

// registered so its value is an angle everywhere, animations included
try {
  globalThis.CSS.registerProperty({
    name: "--waterline-turn",
    syntax: "<angle>",
    inherits: true,
    initialValue: "0deg",
  });
} catch {
  // no registered properties here (a server), or already registered
}

/**
 * `waterline-opening`
 * Opens a page: two fields of color meet at a line, and the line turns over
 * as the page is scrolled. A word stands on the line, drawn once in each
 * field, so its color changes exactly where the line crosses it. The words
 * under the line change when the turn is done.
 *
 * Something other than plain text can stand on the line through the `word`
 * slot. It is drawn twice, so it should be a picture with no controls in it.
 * --waterline-turn is the angle of the line, for a mark that moves with it.
 *
 * @slot front - under the line before the turn
 * @slot back - under the line after the turn
 * @slot word - a mark in place of the word
 * @element waterline-opening
 */
class WaterlineOpening extends ScrollScene(DDD) {
  static get tag() {
    return "waterline-opening";
  }
  static get properties() {
    return {
      ...super.properties,
      /** the word standing on the line */
      word: { type: String },
    };
  }
  constructor() {
    super();
    this.word = "";
  }
  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
  static get styles() {
    return [
      super.styles,
      WaterlineColors,
      css`
        :host {
          display: block;
          margin-inline: calc(-1 * var(--waterline-gutter, 0px)) !important;
        }
        :host([hidden]) {
          display: none;
        }
        .run {
          --line: 54%;
          --word: min(86vw, 1180px, 150svh);
          position: relative;
          height: 320svh;
        }
        .run.still {
          height: auto;
        }
        .stage {
          position: sticky;
          top: 0;
          height: 100svh;
          min-height: 520px;
          overflow: hidden;
          background-color: var(--waterline-deep);
        }
        .still .stage {
          position: relative;
        }
        .half {
          position: absolute;
          left: 50%;
          width: 200vmax;
          height: 100vmax;
          margin-left: -100vmax;
          overflow: hidden;
          transform: rotate(var(--waterline-turn));
        }
        .sky {
          top: calc(var(--line) - 100vmax);
          transform-origin: 50% 100%;
          background-color: var(--waterline-bright);
          color: var(--waterline-deep);
        }
        .sea {
          top: var(--line);
          transform-origin: 50% 0;
          background-color: var(--waterline-deep);
          color: var(--waterline-bright);
        }
        /* a point on the line that does not turn */
        .level {
          position: absolute;
          left: 50%;
          width: 0;
          height: 0;
          transform: rotate(calc(-1 * var(--waterline-turn)));
        }
        .sky .level {
          bottom: 0;
        }
        .sea .level {
          top: 0;
        }
        .word {
          position: absolute;
          left: calc(var(--word) / -2);
          bottom: clamp(20px, 5svh, 56px);
          width: var(--word);
          font-family: var(--waterline-font);
          font-size: min(calc(var(--word) * 1.55 / var(--letters)), 34svh);
          font-weight: 800;
          line-height: 0.8;
          letter-spacing: -0.045em;
          text-align: center;
          white-space: nowrap;
        }
        .words {
          position: absolute;
          top: calc(var(--line) + clamp(12px, 3svh, 40px));
          left: 0;
          right: 0;
          box-sizing: border-box;
          width: fit-content;
          max-width: 100%;
          margin-inline: auto;
          padding-inline: max(5vw, var(--ddd-spacing-4));
          text-align: center;
        }
        .front {
          background-color: var(--waterline-deep);
          color: var(--ddd-theme-default-white);
          --ddd-palette-accent: var(--waterline-bright);
          --ddd-palette-accent-ink: var(--waterline-deep);
        }
        .back {
          background-color: var(--waterline-bright);
          color: var(--waterline-deep);
          visibility: hidden;
          --ddd-palette-accent: var(--waterline-deep);
          --ddd-palette-accent-ink: var(--ddd-theme-default-white);
        }
        .still .back {
          position: static;
          width: auto;
          visibility: visible;
          padding-block: var(--ddd-spacing-20);
        }
        .words ::slotted(h1),
        .words ::slotted(h2) {
          margin: 0 !important;
          padding: 0 !important;
          color: inherit !important;
          font-size: clamp(2.1rem, 6.4vw, 5.5rem) !important;
          font-family: var(--waterline-font) !important;
          font-weight: 800 !important;
          line-height: 1 !important;
          letter-spacing: -0.035em !important;
          text-wrap: balance;
        }
        .words ::slotted(p) {
          max-width: 40ch;
          margin: clamp(10px, 2svh, 22px) auto 0 !important;
          padding: 0 !important;
          color: inherit !important;
          font-size: clamp(1.05rem, 1.9vw, 1.5rem) !important;
          line-height: 1.4 !important;
        }
      `,
    ];
  }
  scene(progress) {
    const run = this.shadowRoot.querySelector(".run");
    const front = run.querySelector(".front");
    const back = run.querySelector(".back");
    run.style.setProperty(
      "--waterline-turn",
      `${ease(span(progress, 0.12, 0.78)) * 180}deg`,
    );
    const show = (el, amount, offset) => {
      el.style.opacity = amount;
      el.style.visibility = amount < 0.02 ? "hidden" : "visible";
      el.style.transform = `translateY(${offset}px)`;
    };
    const leaving = span(progress, 0.08, 0.2);
    const arriving = this.still ? 1 : span(progress, 0.74, 0.86);
    show(front, 1 - leaving, -40 * leaving);
    show(back, arriving, 40 * (1 - arriving));
  }
  // the second drawing of a slotted mark: a slot shows its element once
  _wordSlotChanged(e) {
    const copy = this.shadowRoot.querySelector(".copy");
    const mark = e.target.assignedElements()[0];
    if (!copy) {
      return;
    }
    copy.replaceChildren();
    if (mark) {
      const second = mark.cloneNode(true);
      second.removeAttribute("slot");
      second.removeAttribute("id");
      copy.append(second);
    } else {
      copy.textContent = this.word;
    }
  }
  updated(changedProperties) {
    super.updated(changedProperties);
    if (changedProperties.has("word")) {
      this._wordSlotChanged({
        target: this.shadowRoot.querySelector('slot[name="word"]'),
      });
    }
  }
  render() {
    const back = html`<div class="words back">
      <slot name="back"></slot>
    </div>`;
    return html`<div
      class="run ${this.still ? "still" : ""}"
      style="--letters: ${Math.max(3, this.word.length)}"
    >
      <div class="stage">
        <div class="half sky">
          <div class="level">
            <div class="word">
              <slot name="word" @slotchange="${this._wordSlotChanged}"
                >${this.word}</slot
              >
            </div>
          </div>
        </div>
        <div class="half sea" aria-hidden="true" inert>
          <div class="level"><div class="word copy"></div></div>
        </div>
        <div class="words front"><slot name="front"></slot></div>
        ${this.still ? "" : back}
      </div>
      ${this.still ? back : ""}
    </div>`;
  }
}
globalThis.customElements.define(WaterlineOpening.tag, WaterlineOpening);
export { WaterlineOpening };
