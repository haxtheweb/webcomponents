/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { DDDReducedMotion } from "@haxtheweb/d-d-d/lib/DDDReducedMotion.js";
/**
 * `site-drawer`
 * `Basic off canvas drawer element`
 *
 * @demo demo/index.html
 */
class SiteDrawer extends LitElement {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          display: block;
        }
        .drawer-contents {
          height: 100%;
          overflow-y: auto;
          padding: var(--ddd-spacing-4);
        }
        .toggle {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: var(--ddd-spacing-6, 24px);
          min-height: var(--ddd-spacing-6, 24px);
          padding: var(--ddd-spacing-1);
          margin: 0;
          border: 0;
          border-radius: var(--ddd-radius-xs);
          background: transparent;
          cursor: pointer;
          color: var(
            --site-drawer-button-color,
            var(--ddd-theme-default-white)
          );
        }
        .toggle:focus-visible {
          outline: var(--ddd-border-size-md) solid currentColor;
          outline-offset: var(--ddd-spacing-1);
        }
        .drawer {
          position: fixed;
          top: 0;
          width: var(--site-drawer-width, 300px);
          height: 100vh;
          overflow-y: auto;
          background-color: var(
            --site-drawer-background-color,
            var(--ddd-theme-default-limestoneLight)
          );
          z-index: calc(var(--ddd-z-modal, 10000) + 6);
          transition: transform var(--ddd-duration-normal, 0.3s) ease;
          box-shadow: var(--ddd-boxShadow-sm);
        }
        .drawer.left {
          left: 0;
          transform: translateX(-100%);
        }
        .drawer.right {
          right: 0;
          transform: translateX(100%);
        }
        .drawer.opened {
          transform: translateX(0);
        }
        .scrim {
          display: block;
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.5);
          z-index: calc(var(--ddd-z-modal, 10000) + 5);
          opacity: 0;
          pointer-events: none;
          transition: opacity var(--ddd-duration-normal, 0.3s) ease;
        }
        .scrim.opened {
          opacity: 1;
          pointer-events: auto;
        }
      `,
      DDDReducedMotion,
    ];
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.align = "right";
    this.icon = "menu";
    this.label = "Menu";
    this.opened = false;
    this._onKeydown = this._onKeydown.bind(this);
  }
  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("keydown", this._onKeydown);
  }
  disconnectedCallback() {
    this.removeEventListener("keydown", this._onKeydown);
    super.disconnectedCallback();
  }
  /**
   * LitElement life cycle - render
   *
   * The toggle is a native button that names itself and says whether the
   * drawer is open; a closed drawer is inert, so nothing in it can take
   * focus while it sits off screen.
   */
  render() {
    return html`
      <button
        type="button"
        class="toggle"
        part="toggle"
        aria-label="${this.label}"
        aria-expanded="${this.opened ? "true" : "false"}"
        aria-controls="drawer"
        @click="${this.toggle}"
      >
        <simple-icon-lite
          icon="${this.icon}"
          aria-hidden="true"
        ></simple-icon-lite>
      </button>
      <div
        class="scrim ${this.opened ? "opened" : ""}"
        @click="${this.close}"
      ></div>
      <div
        id="drawer"
        class="drawer ${this.align} ${this.opened ? "opened" : ""}"
        ?inert="${!this.opened}"
      >
        <div class="drawer-contents"><slot></slot></div>
      </div>
    `;
  }
  toggle(_e) {
    this.opened = !this.opened;
  }
  close(_e) {
    const wasOpen = this.opened;
    this.opened = false;
    // send focus back to the toggle so keyboard users are not stranded
    if (wasOpen && this.shadowRoot) {
      const toggle = this.shadowRoot.querySelector(".toggle");
      if (toggle) toggle.focus();
    }
  }
  _onKeydown(e) {
    if (e.key === "Escape" && this.opened) {
      e.stopPropagation();
      this.close();
    }
  }
  static get tag() {
    return "site-drawer";
  }
  static get properties() {
    return {
      align: {
        type: String,
      },
      icon: {
        type: String,
      },
      /**
       * accessible name of the toggle button
       */
      label: {
        type: String,
      },
      opened: {
        type: Boolean,
        reflect: true,
      },
    };
  }
}
globalThis.customElements.define(SiteDrawer.tag, SiteDrawer);
export { SiteDrawer };
