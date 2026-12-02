/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
/**
 * `hax-image-drop-choice`
 * @element hax-image-drop-choice
 * Asks what to do with image files dropped onto an existing image, right
 * next to that image: replace it, add the new image(s) below it, or make a
 * gallery of it and the new image(s). hax-store opens it through
 * `present(target, files, labels)`, which resolves with "replace",
 * "below", "gallery" or "cancel"; the store does the change. Replace is
 * only offered for a single file. Keys 1, 2, 3 pick a choice and Escape
 * cancels.
 */
class HaxImageDropChoice extends DDD {
  static get tag() {
    return "hax-image-drop-choice";
  }
  static get properties() {
    return {
      ...super.properties,
      files: { type: Array },
      labels: { type: Object },
      open: { type: Boolean, reflect: true },
    };
  }
  constructor() {
    super();
    this.files = [];
    this.labels = {};
    this.open = false;
    this.__target = null;
    this.__resolve = null;
    this.__returnFocus = null;
    this.__reposition = this._position.bind(this);
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: none;
          position: fixed;
          z-index: 100000;
          width: min(420px, calc(100vw - var(--ddd-spacing-4)));
          max-height: calc(100dvh - var(--ddd-spacing-4));
          overflow-y: auto;
          overscroll-behavior: contain;
          box-sizing: border-box;
          padding: var(--ddd-spacing-4);
          border-radius: var(--ddd-radius-md);
          border: var(--ddd-border-sm);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-potentialMidnight)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          box-shadow: var(--ddd-boxShadow-lg);
          font-family: var(--ddd-font-navigation);
        }
        :host([open]) {
          display: block;
        }
        .head {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3);
          margin-bottom: var(--ddd-spacing-3);
        }
        .thumbs {
          display: flex;
          flex: 0 0 auto;
        }
        .thumbs img {
          width: 48px;
          height: 48px;
          object-fit: cover;
          border-radius: var(--ddd-radius-xs);
          border: 2px solid
            light-dark(
              var(--ddd-theme-default-white),
              var(--ddd-theme-default-potentialMidnight)
            );
        }
        .thumbs img + img {
          margin-left: calc(-1 * var(--ddd-spacing-5));
        }
        h2 {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-3xs);
          font-weight: var(--ddd-font-weight-bold);
          word-break: break-word;
        }
        .sub {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-4xs);
        }
        ul {
          display: grid;
          gap: var(--ddd-spacing-2);
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          list-style: none;
        }
        button {
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: 40px;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          border-radius: var(--ddd-radius-sm);
          border: var(--ddd-border-sm);
          border-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-limestoneGray)
          );
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          cursor: pointer;
        }
        button:hover,
        button:focus-visible {
          outline: var(--ddd-border-md);
          outline-color: light-dark(
            var(--ddd-theme-default-skyBlue),
            var(--ddd-theme-default-skyLight)
          );
          outline-offset: 2px;
        }
        ul button {
          width: 100%;
          justify-content: flex-start;
          text-align: left;
          padding: var(--ddd-spacing-3);
        }
        ul simple-icon-lite {
          --simple-icon-height: 24px;
          --simple-icon-width: 24px;
          flex: 0 0 auto;
        }
        strong {
          display: block;
          font-size: var(--ddd-font-size-3xs);
        }
        .desc {
          display: block;
          font-size: var(--ddd-font-size-4xs);
        }
        kbd {
          margin-left: auto;
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          padding: 0 var(--ddd-spacing-2);
          border-radius: var(--ddd-radius-xs);
          border: var(--ddd-border-xs);
        }
        .foot {
          display: flex;
          justify-content: flex-end;
          margin-top: var(--ddd-spacing-3);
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
      icon: "image:collections",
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
        @keydown=${this._keydown}
      >
        <div class="head">
          <div class="thumbs">
            ${this.files
              .slice(0, 3)
              .map((f) => html`<img src="${f.source}" alt="" />`)}
          </div>
          <div>
            <h2 id="title">${title}</h2>
            <p class="sub">${t.whatShouldHappen}</p>
          </div>
        </div>
        <ul>
          ${this._choices().map(
            (c, i) => html`
              <li>
                <button
                  type="button"
                  data-choice="${c.id}"
                  data-key="${i + 1}"
                  @click=${() => this._choose(c.id)}
                >
                  <simple-icon-lite
                    icon="${c.icon}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span
                    ><strong>${c.label}</strong
                    ><span class="desc">${c.desc}</span></span
                  >
                  <kbd aria-hidden="true">${i + 1}</kbd>
                </button>
              </li>
            `,
          )}
        </ul>
        <div class="foot">
          <button type="button" @click=${() => this._choose("cancel")}>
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
   * Open beside `target` for `files` ([{ source, name }]) and resolve with
   * the choice. Opening again while open cancels the earlier question.
   */
  present(target, files, labels) {
    if (this.open) {
      this._choose("cancel");
    }
    this.__target = target;
    this.files = Array.isArray(files) ? files : [];
    this.labels = labels || {};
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
