/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import {
  HaxUiAdminTokens,
  HaxUiAdminScheme,
  HaxUiAdminPrimitives,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminControls } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
/**
 * `hax-image-drop-choice`
 * @element hax-image-drop-choice
 * Asks what to do with image files dropped onto an existing image, right
 * next to that image: replace it, add the new image(s) below it, or make a
 * gallery of it and the new image(s). With kind "media" it asks the same
 * about audio/video dropped onto a lone player, the third choice making a
 * playlist. hax-store opens it through
 * `present(target, files, labels)`, which resolves with "replace",
 * "below", "gallery" or "cancel"; the store does the change. Replace is
 * only offered for a single file. Keys 1, 2, 3 pick a choice, arrow keys
 * move between them and Escape cancels. It looks like hax-file-drop-choice,
 * on the HAX UI admin tokens, so both drop questions match in light and dark.
 */
class HaxImageDropChoice extends LitElement {
  static get tag() {
    return "hax-image-drop-choice";
  }
  static get properties() {
    return {
      files: { type: Array },
      labels: { type: Object },
      open: { type: Boolean, reflect: true },
      /** "image" (an image dropped on an image) or "media" (audio/video on a player) */
      kind: { type: String, reflect: true },
    };
  }
  constructor() {
    super();
    this.files = [];
    this.labels = {};
    this.open = false;
    this.kind = "image";
    this.__target = null;
    this.__resolve = null;
    this.__returnFocus = null;
    this.__reposition = this._position.bind(this);
  }
  static get styles() {
    return [
      ...HaxUiAdminTokens,
      ...HaxUiAdminScheme,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      css`
        :host {
          display: none;
          position: fixed;
          z-index: 100000;
          width: min(460px, calc(100vw - var(--hax-ui-gap-lg) * 2));
          max-height: calc(100dvh - var(--hax-ui-gap-lg) * 2);
          overflow-y: auto;
          overscroll-behavior: contain;
          box-sizing: border-box;
          padding: var(--hax-ui-gap-lg);
          border-radius: var(--hax-ui-radius-lg);
          border: 1px solid var(--hax-ui-line-float);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          box-shadow: var(--hax-ui-shadow-popover);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        :host([open]) {
          display: block;
        }
        .head {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          margin-bottom: var(--hax-ui-gap-lg);
        }
        .head-text {
          min-width: 0;
        }
        .thumbs {
          display: flex;
          flex: 0 0 auto;
        }
        .thumbs img {
          width: var(--hax-ui-field-height);
          height: var(--hax-ui-field-height);
          object-fit: cover;
          border-radius: var(--hax-ui-radius);
          border: 2px solid var(--hax-ui-surface);
          background-color: var(--hax-ui-sunken);
        }
        .thumbs .media-thumb {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: var(--hax-ui-field-height);
          height: var(--hax-ui-field-height);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
          color: var(--hax-ui-text);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-width: var(--hax-ui-icon);
        }
        .thumbs img + img {
          margin-left: calc(-1 * var(--hax-ui-gap-lg));
        }
        h2 {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-lg);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.3;
          overflow-wrap: anywhere;
        }
        .sub {
          margin: 0;
          color: var(--hax-ui-text-muted);
        }
        ul {
          display: grid;
          gap: var(--hax-ui-gap-md);
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .choice {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          width: 100%;
          min-height: var(--hax-ui-row-height-roomy);
          box-sizing: border-box;
          padding: var(--hax-ui-gap-md);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font: inherit;
          text-align: start;
          cursor: pointer;
          transition:
            background-color var(--hax-ui-duration) var(--hax-ui-easing),
            border-color var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .choice:hover {
          background-color: var(--hax-ui-hover);
          border-color: var(--hax-ui-accent-strong);
        }
        .choice:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
          border-color: var(--hax-ui-accent-strong);
        }
        .choice:active {
          background-color: var(--hax-ui-pressed);
        }
        .choice-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          width: var(--hax-ui-field-height);
          height: var(--hax-ui-field-height);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-width: var(--hax-ui-icon);
        }
        .choice-text {
          flex: 1 1 auto;
          min-width: 0;
        }
        .choice-label {
          display: block;
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .choice-desc {
          display: block;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .choice .hax-ui-kbd {
          flex: 0 0 auto;
        }
        /* no keyboard hints on phones */
        @media (pointer: coarse) and (max-width: 600px) {
          .choice .hax-ui-kbd {
            display: none;
          }
        }
        .foot {
          display: flex;
          justify-content: flex-end;
          margin-top: var(--hax-ui-gap-lg);
        }
      `,
    ];
  }
  /**
   * Choices on offer for the current files, in key order.
   */
  _choices() {
    const t = this.labels || {};
    const many = this.files.length > 1;
    const list = [];
    if (!many) {
      list.push({
        id: "replace",
        icon: "swap-horiz",
        label: t.replaceImage,
        desc: t.replaceImageDesc,
      });
    }
    list.push({
      id: "below",
      icon: "editor:vertical-align-bottom",
      label: many ? t.addThemBelow : t.addBelow,
      desc: many ? t.addThemBelowDesc : t.addBelowDesc,
    });
    list.push({
      id: "gallery",
      icon: this.kind === "media" ? "av:playlist-play" : "image:collections",
      label: t.makeGallery,
      desc: (many ? t.makeGalleryManyDesc : t.makeGalleryDesc).replace(
        "{count}",
        () => this.files.length,
      ),
    });
    return list;
  }
  render() {
    if (!this.open) {
      return nothing;
    }
    const t = this.labels || {};
    const many = this.files.length > 1;
    const title = many
      ? (t.imagesDropped || "").replace("{count}", () => this.files.length)
      : this.files[0]
        ? this.files[0].name
        : "";
    return html`
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="title"
        aria-describedby="sub"
        @keydown=${this._keydown}
      >
        <div class="head">
          <div class="thumbs">
            ${
              this.kind === "media"
                ? html`<span class="media-thumb">
                    <simple-icon-lite
                      icon="${
                        this.files.every(
                          (f) => f.type && f.type.startsWith("audio/"),
                        )
                          ? "av:music-video"
                          : "av:movie"
                      }"
                      aria-hidden="true"
                    ></simple-icon-lite>
                  </span>`
                : this.files
                    .slice(0, 3)
                    .map((f) => html`<img src="${f.source}" alt="" />`)
            }
          </div>
          <div class="head-text">
            <h2 id="title">${title}</h2>
            <p class="sub" id="sub">${t.whatShouldHappen}</p>
          </div>
        </div>
        <ul>
          ${this._choices().map(
            (c, i) => html`
              <li>
                <button
                  type="button"
                  class="choice"
                  data-choice="${c.id}"
                  data-key="${i + 1}"
                  @click=${() => this._choose(c.id)}
                >
                  <span class="choice-icon">
                    <simple-icon-lite
                      icon="${c.icon}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                  </span>
                  <span class="choice-text">
                    <span class="choice-label">${c.label}</span>
                    <span class="choice-desc">${c.desc}</span>
                  </span>
                  <kbd class="hax-ui-kbd" aria-hidden="true">${i + 1}</kbd>
                </button>
              </li>
            `,
          )}
        </ul>
        <div class="foot">
          <button
            type="button"
            class="hax-ui-btn"
            @click=${() => this._choose("cancel")}
          >
            <simple-icon-lite
              icon="close"
              aria-hidden="true"
            ></simple-icon-lite>
            ${t.cancel}
          </button>
        </div>
      </div>
    `;
  }
  /**
   * Open beside `target` for `files` ([{ source, name, type? }]) and resolve
   * with the choice. `kind` "media" asks about audio/video dropped on a
   * player: the labels say so, and the third choice makes a playlist (it
   * still resolves "gallery", the collection choice). Opening again while open cancels the earlier question.
   */
  present(target, files, labels, kind = "image") {
    if (this.open) {
      this._choose("cancel");
    }
    this.__target = target;
    this.files = Array.isArray(files) ? files : [];
    this.labels = labels || {};
    this.kind = kind === "media" ? "media" : "image";
    this.__returnFocus = globalThis.document.activeElement;
    this.open = true;
    globalThis.addEventListener("scroll", this.__reposition, true);
    globalThis.addEventListener("resize", this.__reposition);
    this.updateComplete.then(() => {
      this._position();
      const first = this.shadowRoot.querySelector("ul button");
      if (first) {
        first.focus();
      }
    });
    return new Promise((resolve) => {
      this.__resolve = resolve;
    });
  }
  _position() {
    if (!this.open || !this.__target || !this.__target.getBoundingClientRect) {
      return;
    }
    const r = this.__target.getBoundingClientRect();
    const box = this.getBoundingClientRect();
    const vw = globalThis.innerWidth;
    const vh = globalThis.innerHeight;
    const gap = 8;
    let top = r.top + 16;
    top = Math.min(Math.max(top, gap), Math.max(gap, vh - box.height - gap));
    let left = r.left + r.width / 2 - box.width / 2;
    left = Math.min(Math.max(left, gap), Math.max(gap, vw - box.width - gap));
    this.style.top = `${top}px`;
    this.style.left = `${left}px`;
  }
  _keydown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this._choose("cancel");
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const buttons = Array.from(this.shadowRoot.querySelectorAll("ul button"));
      const at = buttons.indexOf(this.shadowRoot.activeElement);
      if (at !== -1) {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        buttons[(at + step + buttons.length) % buttons.length].focus();
      }
      return;
    }
    if (!/^[1-9]$/.test(e.key) || e.altKey || e.ctrlKey || e.metaKey) {
      return;
    }
    const button = this.shadowRoot.querySelector(
      `ul button[data-key="${e.key}"]`,
    );
    if (button) {
      e.preventDefault();
      e.stopPropagation();
      button.click();
    }
  }
  _choose(choice) {
    const resolve = this.__resolve;
    this.__resolve = null;
    this.open = false;
    this.__target = null;
    globalThis.removeEventListener("scroll", this.__reposition, true);
    globalThis.removeEventListener("resize", this.__reposition);
    const back = this.__returnFocus;
    this.__returnFocus = null;
    if (back && back.isConnected && back.focus) {
      back.focus();
    }
    if (resolve) {
      resolve(choice);
    }
  }
}
globalThis.customElements.define(HaxImageDropChoice.tag, HaxImageDropChoice);
export { HaxImageDropChoice };
