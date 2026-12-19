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
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
/**
 * `hax-file-drop-choice`
 * @element hax-file-drop-choice
 * Asks what a dropped file should become, next to where it was dropped,
 * when more than one thing fits: the ways to show it (blocks that present
 * the file, a link) and, where the host can do it, ways to bring its
 * contents in (blocks you edit). "Always do this for .pdf files" makes the
 * choice the default for that file type; My Settings lists and clears it.
 *
 * hax-store opens it through `present(target, file, groups, labels)`:
 * - file: { name, ext, label } (label is the type in words, e.g. "PDF")
 * - groups: [{ id, label, choices: [{ id, icon, label, desc }] }], best
 *   choice first; an empty group is left out
 * and it resolves with { choice, remember } (choice "cancel" when
 * dismissed). Number keys pick a choice, arrow keys move between them and
 * Escape cancels. The look matches hax-image-drop-choice, on the HAX UI
 * admin tokens so it follows the editor's light and dark theme.
 */
class HaxFileDropChoice extends LitElement {
  static get tag() {
    return "hax-file-drop-choice";
  }
  static get properties() {
    return {
      file: { type: Object },
      groups: { type: Array },
      labels: { type: Object },
      open: { type: Boolean, reflect: true },
      remember: { type: Boolean },
    };
  }
  constructor() {
    super();
    this.file = {};
    this.groups = [];
    this.labels = {};
    this.open = false;
    this.remember = false;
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
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: none;
          position: fixed;
          /* placed from script; in the top layer (popover) when it can be,
             so no block, label or toolbar on the page shows over it */
          inset: auto;
          margin: 0;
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
        .file-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          width: var(--hax-ui-field-height);
          height: var(--hax-ui-field-height);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-accent-soft);
          color: var(--hax-ui-accent-text);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-width: var(--hax-ui-icon);
        }
        .head-text {
          min-width: 0;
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
        section + section {
          margin-top: var(--hax-ui-gap-lg);
        }
        h3 {
          margin: 0 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          letter-spacing: 0.04em;
          text-transform: uppercase;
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
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          line-clamp: 2;
          overflow: hidden;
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
        .remember {
          margin-top: var(--hax-ui-gap-lg);
        }
        .remember-note {
          margin: var(--hax-ui-gap) 0 0;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .foot {
          display: flex;
          justify-content: flex-end;
          margin-top: var(--hax-ui-gap-lg);
        }
      `,
    ];
  }
  render() {
    if (!this.open) {
      return nothing;
    }
    const t = this.labels || {};
    const file = this.file || {};
    const ext = file.ext || "";
    let n = 0;
    return html`
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="title"
        aria-describedby="sub"
        @keydown=${this._keydown}
      >
        <div class="head">
          <span class="file-icon">
            <simple-icon-lite
              icon="${file.icon || "editor:insert-drive-file"}"
              aria-hidden="true"
            ></simple-icon-lite>
          </span>
          <div class="head-text">
            <h2 id="title">${file.name || ""}</h2>
            <p class="sub" id="sub">${t.whatShouldFileBecome}</p>
          </div>
        </div>
        ${(this.groups || [])
          .filter((g) => g.choices && g.choices.length)
          .map(
            (g) => html`
              <section aria-labelledby="group-${g.id}">
                <h3 id="group-${g.id}">${g.label}</h3>
                <ul>
                  ${g.choices.map((c) => {
                    n += 1;
                    const key = n;
                    return html`
                      <li>
                        <button
                          type="button"
                          class="choice"
                          data-choice="${c.id}"
                          data-key="${key}"
                          @click=${() => this._choose(c.id)}
                        >
                          <span class="choice-icon">
                            <simple-icon-lite
                              icon="${c.icon || "icons:add"}"
                              aria-hidden="true"
                            ></simple-icon-lite>
                          </span>
                          <span class="choice-text">
                            <span class="choice-label">${c.label}</span>
                            ${
                              c.desc
                                ? html`<span class="choice-desc"
                                    >${c.desc}</span
                                  >`
                                : nothing
                            }
                          </span>
                          ${
                            key < 10
                              ? html`<kbd class="hax-ui-kbd" aria-hidden="true"
                                  >${key}</kbd
                                >`
                              : nothing
                          }
                        </button>
                      </li>
                    `;
                  })}
                </ul>
              </section>
            `,
          )}
        ${
          ext
            ? html`
                <div class="remember">
                  <simple-fields-field
                    class="hax-ui-simple-field"
                    type="checkbox"
                    id="remember"
                    label="${(t.alwaysDoThisForType || "").replace(
                      "{ext}",
                      () => ext,
                    )}"
                    .value=${this.remember}
                    @value-changed=${this._rememberChanged}
                  ></simple-fields-field>
                  <p class="remember-note">${t.changeInMySettings}</p>
                </div>
              `
            : nothing
        }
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
  _rememberChanged(e) {
    // simple-fields-field also fires for the value it was rendered with
    this.remember = !!(e && e.detail && e.detail.value === true);
  }
  /**
   * Open beside `target` and resolve with { choice, remember }. Opening
   * again while open cancels the earlier question.
   */
  present(target, file, groups, labels) {
    if (this.open) {
      this._choose("cancel");
    }
    this.__target = target;
    this.file = file || {};
    this.groups = Array.isArray(groups) ? groups : [];
    this.labels = labels || {};
    this.remember = false;
    this.__returnFocus = globalThis.document.activeElement;
    this.open = true;
    if (typeof this.showPopover === "function") {
      if (!this.hasAttribute("popover")) {
        this.setAttribute("popover", "manual");
      }
      if (!this.matches(":popover-open")) {
        this.showPopover();
      }
    }
    globalThis.addEventListener("scroll", this.__reposition, true);
    globalThis.addEventListener("resize", this.__reposition);
    this.updateComplete.then(() => {
      this._position();
      const first = this.shadowRoot.querySelector("button.choice");
      if (first) {
        first.focus();
      }
    });
    return new Promise((resolve) => {
      this.__resolve = resolve;
    });
  }
  _position() {
    if (!this.open) {
      return;
    }
    const box = this.getBoundingClientRect();
    const vw = globalThis.innerWidth;
    const vh = globalThis.innerHeight;
    const gap = 8;
    let top = (vh - box.height) / 2;
    let left = (vw - box.width) / 2;
    if (
      this.__target &&
      this.__target.isConnected &&
      this.__target.getBoundingClientRect
    ) {
      const r = this.__target.getBoundingClientRect();
      top = r.top + 16;
      left = r.left + r.width / 2 - box.width / 2;
    }
    top = Math.min(Math.max(top, gap), Math.max(gap, vh - box.height - gap));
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
    const buttons = Array.from(
      this.shadowRoot.querySelectorAll("button.choice"),
    );
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const at = buttons.indexOf(this.shadowRoot.activeElement);
      if (at !== -1) {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        buttons[(at + step + buttons.length) % buttons.length].focus();
      }
      return;
    }
    // number keys pick, but not while typing in a field
    if (/^[1-9]$/.test(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey) {
      const button = buttons.find((b) => b.dataset.key === e.key);
      if (button) {
        e.preventDefault();
        e.stopPropagation();
        button.click();
      }
    }
  }
  _choose(choice) {
    const resolve = this.__resolve;
    const remember = choice !== "cancel" && this.remember;
    this.__resolve = null;
    this.open = false;
    if (
      typeof this.hidePopover === "function" &&
      this.hasAttribute("popover") &&
      this.matches(":popover-open")
    ) {
      this.hidePopover();
    }
    this.__target = null;
    globalThis.removeEventListener("scroll", this.__reposition, true);
    globalThis.removeEventListener("resize", this.__reposition);
    const back = this.__returnFocus;
    this.__returnFocus = null;
    if (back && back.isConnected && back.focus) {
      back.focus();
    }
    if (resolve) {
      resolve({ choice, remember });
    }
  }
}
globalThis.customElements.define(HaxFileDropChoice.tag, HaxFileDropChoice);
export { HaxFileDropChoice };
