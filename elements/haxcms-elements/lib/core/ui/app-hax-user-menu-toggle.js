/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// dependencies / things imported
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import "@haxtheweb/rpg-character/rpg-character.js";
import {
  loadAvatarCode,
  AVATAR_EVENT,
} from "@haxtheweb/rpg-character/lib/rpg-character-avatar.js";

/**
 * A rpg-character-builder for one person, with its own HAX UI action bar
 * (changes are staged; Save stays quiet until something changes). It opens
 * on their saved avatar, else the look their name gives them. My Settings
 * shows it as its Character view (haxcms-my-settings.js); the caller
 * listens for rpg-character-builder-save / -cancel and stores the code with
 * saveAvatarCode, so every menu toggle for that person updates.
 * @param {Object} options { userName, avatarCode, saveLabel, cancelLabel }
 * @returns {Promise<HTMLElement>}
 */
export async function createCharacterBuilder(options = {}) {
  const { userName, avatarCode, saveLabel, cancelLabel } = options;
  await import("@haxtheweb/rpg-character/lib/rpg-character-builder.js");
  const builder = globalThis.document.createElement("rpg-character-builder");
  const current = loadAvatarCode(userName, { avatarCode });
  if (current) {
    builder.code = current;
  } else {
    builder.seed = userName || "";
  }
  builder.actions = true;
  builder.saveLabel = saveLabel || "";
  builder.cancelLabel = cancelLabel || "";
  return builder;
}

export class AppHaxUserMenuToggle extends DDDSuper(LitElement) {
  static get tag() {
    return "app-hax-user-menu-toggle";
  }

  constructor() {
    super();
    this.seed = "";
    this.width = 68;
    this.height = 68;
    this.hat = "none";
    this.walking = false;
    this.ariaLabel = "";
    this.ariaExpanded = "false";
    this.title = "";
    this.avatarCode = "";
    this._code = "";
    this._onAvatarChanged = (e) => {
      if (e.detail && e.detail.userName === this.seed) {
        this._code = e.detail.code;
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener(AVATAR_EVENT, this._onAvatarChanged);
  }

  disconnectedCallback() {
    globalThis.removeEventListener(AVATAR_EVENT, this._onAvatarChanged);
    super.disconnectedCallback();
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // seed is the user name; their saved avatar (if any) wins over its look
    if (changedProperties.has("seed") || changedProperties.has("avatarCode")) {
      this._code = loadAvatarCode(this.seed, { avatarCode: this.avatarCode });
    }
  }

  static get properties() {
    return {
      seed: { type: String },
      width: { type: Number },
      height: { type: Number },
      hat: { type: String },
      walking: { type: Boolean, reflect: true },
      ariaLabel: { type: String, attribute: "aria-label" },
      ariaExpanded: { type: String, attribute: "aria-expanded" },
      title: { type: String },
      /** avatar code supplied by the backend (userData.avatarCode), if any */
      avatarCode: { type: String, attribute: "avatar-code" },
      _code: { type: String, state: true },
    };
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: inline-block;
          line-height: 0;
        }

        button {
          cursor: pointer;
          border: none;
          background-color: transparent;
          padding: 0;
          margin: 0;
          line-height: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: light-dark(
            var(--ddd-theme-default-coalyGray, #222),
            var(--ddd-theme-default-white, #fff)
          );
          appearance: none;
          min-height: var(--top-bar-height, 64px);
          font-family: var(--ddd-font-primary, sans-serif);
        }

        button:focus-visible {
          outline: var(--ddd-border-size-sm, 2px) solid
            var(--ddd-theme-default-skyBlue, #009cde);
          outline-offset: 2px;
        }

        /* held down: an overlay over the toggle */
        button:active {
          box-shadow: inset 0 0 0 999px
            var(--hax-ui-pressed, rgba(128, 128, 128, 0.28));
        }

        rpg-character {
          --simple-toolbar-border-radius: var(--ddd-radius-md);
          border-radius: var(--ddd-radius-md);
          /* a host can set these to keep the frame the same in every
             theme (the site editor's always-dark top bar does) */
          background-color: var(
            --app-hax-user-menu-toggle-background,
            var(--simple-colors-default-theme-grey-1)
          );
          border: var(--ddd-border-sm);
          border-color: var(
            --app-hax-user-menu-toggle-border-color,
            var(--ddd-theme-default-limestoneGray)
          );
          padding: 0;
          margin: 0 8px 0 4px;
          height: var(--ddd-spacing-11, 44px);
          width: var(--ddd-spacing-11, 44px);
          display: block;
        }

        :host([dark]) rpg-character,
        :host([dark-mode]) rpg-character {
          border-color: var(
            --app-hax-user-menu-toggle-border-color,
            var(--ddd-theme-default-white, white)
          );
        }

        button:hover rpg-character,
        button:focus rpg-character,
        button:focus-visible rpg-character {
          border-color: var(--ddd-theme-default-skyBlue);
          background-color: var(
            --app-hax-user-menu-toggle-background-hover,
            var(--simple-colors-default-theme-grey-3)
          );
        }

        ::slotted(*) {
          line-height: 0;
        }
      `,
    ];
  }

  render() {
    return html`
      <button
        class="menu-toggle"
        part="menu-toggle"
        aria-label="${this.ariaLabel}"
        aria-expanded="${this.ariaExpanded}"
        title="${this.title}"
      >
        <!-- decorative: the button itself carries the accessible name, so
             role=img with empty alt here would be an unnamed image
             (axe: role-img-alt) -->
        <rpg-character
          seed="${this.seed}"
          code="${this._code}"
          width="${this.width}"
          height="${this.height}"
          hat="${this.hat}"
          ?walking="${this.walking}"
          aria-hidden="true"
        ></rpg-character>
        <slot></slot>
      </button>
    `;
  }
}
customElements.define(AppHaxUserMenuToggle.tag, AppHaxUserMenuToggle);
