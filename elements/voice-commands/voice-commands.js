/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { voiceCommands } from "./lib/voice-command-registry.js";

export {
  VoiceCommandRegistry,
  voiceCommandRegistry,
  voiceCommands,
  voicePhraseLabel,
  wakePhrase,
  WAKE_WORD,
  WAKE_LEADS,
  WAKE_PREFIX,
} from "./lib/voice-command-registry.js";

/**
 * `voice-commands`
 * What can be said right now, from the shared voice command registry: a
 * short line of phrases ("You can say: “pause”, “next”, …") that follows
 * the registry as features register and take away their commands.
 *
 * The registry itself is `lib/voice-command-registry.js`, the one table of
 * voice commands Merlin, the goggles and read aloud share through
 * hal-9000. This element is only the list; it never listens.
 *
 * @demo demo/index.html
 * @element voice-commands
 */
export class VoiceCommands extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "voice-commands";
  }

  constructor() {
    super();
    this.feature = "";
    this._list = [];
    this.t = this.t || {};
    this.t = {
      ...this.t,
      youCanSay: "You can say",
      something: "something",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/voice-commands.en.json", import.meta.url).href +
        "/../",
    });
    this._refresh = this._refresh.bind(this);
  }

  static get properties() {
    return {
      ...super.properties,
      /** only this feature's commands ("read-aloud"); all active when empty */
      feature: { type: String },
      _list: { type: Array, state: true },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    this.__unsubscribe = voiceCommands.subscribe(this._refresh);
    this._refresh();
  }

  disconnectedCallback() {
    if (this.__unsubscribe) {
      this.__unsubscribe();
      this.__unsubscribe = null;
    }
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("feature") || changedProperties.has("t")) {
      this._refresh();
    }
  }

  _refresh() {
    const next = voiceCommands
      .list(this.feature || undefined, this.t.something)
      .map((c) => c.say);
    if (next.join("|") !== this._list.join("|")) {
      this._list = next;
    }
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
          font-size: var(--voice-commands-font-size, var(--ddd-font-size-4xs));
          line-height: var(--ddd-lh-140);
          color: inherit;
        }
        :host([hidden]) {
          display: none;
        }
        .lead {
          font-weight: var(--ddd-font-weight-bold);
        }
        ul {
          display: inline;
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          list-style: none;
        }
        li {
          display: inline;
        }
        li:not(:last-child)::after {
          content: ", ";
        }
      `,
    ];
  }

  render() {
    if (!this._list.length) {
      return html``;
    }
    return html`<div class="say">
      <span class="lead" id="lead">${this.t.youCanSay}:</span>
      <ul aria-labelledby="lead">
        ${this._list.map((say) => html`<li>“${say}”</li>`)}
      </ul>
    </div>`;
  }
}

globalThis.customElements.define(VoiceCommands.tag, VoiceCommands);
