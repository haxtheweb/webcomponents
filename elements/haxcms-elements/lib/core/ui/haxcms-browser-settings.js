/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminControls } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import { HaxUiDialogTitlebar } from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  listPreferences,
  clearPreference,
  clearAllPreferences,
  PREFERENCE_EVENT,
} from "@haxtheweb/utils/lib/user-preferences.js";

/** the order groups are listed in */
const GROUPS = [
  "display",
  "reading",
  "media",
  "editor",
  "layout",
  "goggles",
  "people",
  "seen",
  "privacy",
  "other",
];

/**
 * `haxcms-browser-settings`
 * Settings on this browser: every setting this browser remembers for HAX
 * (dark mode, sounds, reading font and colours, the traveler's era, tray
 * side, rail and panel states, the goggles, list density, avatars, things
 * already seen, privacy choices), each with Clear, and Clear all. They live
 * in one place (@haxtheweb/utils/lib/user-preferences.js), so this list is
 * all of them. Opens from Merlin on the dashboard and in the editor
 * (openBrowserSettings) and from My learning.
 *
 * @element haxcms-browser-settings
 */
export class HaxcmsBrowserSettings extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "haxcms-browser-settings";
  }
  constructor() {
    super();
    this.inDialog = false;
    this._items = [];
    this._status = "";
    this._confirming = false;
    this.t = {
      settingsOnThisBrowser: "Settings on this browser",
      intro:
        "HAX remembers these choices in this browser only. Clearing one puts it back to how it starts.",
      nothingRemembered: "This browser does not remember any HAX settings.",
      clear: "Clear",
      clearSetting: "Clear {setting}",
      clearAll: "Clear all",
      clearAllConfirm: "Clear every setting on this browser?",
      clearAllDetail:
        "Dark mode, sounds, reading, layouts and the rest go back to how they start. Learning progress is kept.",
      cancel: "Cancel",
      cleared: "{setting} cleared.",
      clearedAll: "Every setting on this browser was cleared.",
      on: "On",
      off: "Off",
      count: "{count} saved",
      group_display: "Display and sound",
      group_reading: "Reading",
      group_media: "Video and audio",
      group_editor: "Editor",
      group_layout: "Layout",
      group_goggles: "Goggles",
      group_people: "People",
      group_seen: "Seen once",
      group_privacy: "Privacy",
      group_other: "Other",
      pref_hax_darkMode: "Dark mode",
      pref_hax_sound: "Sounds",
      pref_hax_travelerEra: "Future Traveler's era",
      pref_reading_size: "Text size",
      pref_reading_font: "Typeface",
      pref_reading_width: "Line width",
      pref_reading_spacing: "Line spacing",
      pref_reading_page: "Page colour",
      pref_reading_dim: "Text dimming",
      pref_reading_texture: "Texture",
      pref_reading_textureStrength: "Texture strength",
      pref_media_audioDescription: "Audio description",
      pref_media_transcriptPlacement: "Transcript and narration place",
      pref_slide_deck_narrationSpeed: "Narrated slides speed",
      pref_retro_tv_power: "TV power",
      pref_hax_tray_align: "Editor tray side",
      pref_hax_body_blockBarMore: "More tools on the block bar",
      pref_hax_view_source_format: "Source format",
      pref_admin_listDensity: "List density",
      pref_admin_railCollapsed: "Admin menu collapsed",
      pref_haxcms_site_admin_railGroupsOpen: "Admin menu sections open",
      pref_haxcms_mobile_menu_open: "Site menu open",
      pref_hax_app_installer_tvMinimized: "Installer TV minimized",
      pref_hax_app_installer_kit: "Installer TV colours",
      pref_ecosystem_web_layout: "Ecosystem web details place",
      pref_goggles_developerMode: "Developer mode",
      pref_goggles_lens: "Goggles lens",
      pref_goggles_language: "Translate lens language",
      pref_goggles_panels: "Goggles panel places",
      pref_rpg_character_avatars: "Avatars",
      pref_app_hax_gettingStarted: "Getting started tour",
      pref_page_break_pageDetailsIntro: "Page details introduction",
      pref_haxcms_system_settings_versionSeen: "Last HAXcms version seen",
      pref_hax_consent: "Privacy choices",
      value_serif: "Serif",
      value_sans: "Sans serif",
      value_sepia: "Sepia",
      size_0: "Small",
      size_1: "Normal",
      size_2: "Large",
      size_3: "Largest",
      value_light: "Light",
      value_paper: "Paper",
      value_dark: "Dark",
      value_narrow: "Narrow",
      value_medium: "Medium",
      value_wide: "Wide",
      value_normal: "Normal",
      value_relaxed: "Relaxed",
      value_left: "Left",
      value_right: "Right",
      value_side: "Beside",
      value_below: "Below",
      value_hidden: "Hidden",
      value_compact: "Compact",
      value_default: "Default",
      value_roomy: "Roomy",
      value_html: "HTML",
      value_markdown: "Markdown",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-browser-settings.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this._onChanged = () => this.refresh();
  }
  static get properties() {
    return {
      ...super.properties,
      /** drawn as a dialog's body: the list scrolls, the action bar stays */
      inDialog: { type: Boolean, reflect: true, attribute: "in-dialog" },
      _items: { type: Array, state: true },
      _status: { type: String, state: true },
      _confirming: { type: Boolean, state: true },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener(PREFERENCE_EVENT, this._onChanged);
    this.refresh();
  }
  disconnectedCallback() {
    globalThis.removeEventListener(PREFERENCE_EVENT, this._onChanged);
    super.disconnectedCallback();
  }
  /** read the list again (also on every hax-preference-changed) */
  refresh() {
    this._items = listPreferences();
  }
  // a setting's name in words (its key with dots and dashes as _)
  _label(key) {
    return this.t["pref_" + key.replace(/[^a-zA-Z0-9]/g, "_")] || key;
  }
  // the value in words: on / off, a named choice, or how many are saved
  _value(item) {
    const v = item.value;
    if (typeof v === "boolean") {
      return v ? this.t.on : this.t.off;
    }
    if (typeof v === "number") {
      if (item.key === "reading.size") {
        return this.t["size_" + v] || String(v);
      }
      // dimming and texture strength are shares
      if (
        item.key === "reading.dim" ||
        item.key === "reading.textureStrength"
      ) {
        return `${Math.round(v * 100)}%`;
      }
      if (item.key === "slide-deck.narrationSpeed") {
        return `${v}×`;
      }
      return String(v);
    }
    if (typeof v === "string") {
      return this.t["value_" + v] || v;
    }
    if (Array.isArray(v)) {
      return this.t.count.replace("{count}", v.length);
    }
    if (v && typeof v === "object") {
      if (v.layout && this.t["value_" + v.layout]) {
        // the side only matters beside the media
        return [v.layout, v.layout === "side" ? v.side : null]
          .filter((p) => p && this.t["value_" + p])
          .map((p) => this.t["value_" + p])
          .join(", ");
      }
      if (v.lens) {
        return v.lens;
      }
      return this.t.count.replace("{count}", Object.keys(v).length);
    }
    return "";
  }
  _clear(item) {
    const label = this._label(item.key);
    clearPreference(item.key);
    this.refresh();
    this._status = this.t.cleared.replace("{setting}", label);
    // focus stays in the list: the next Clear, or Clear all when it is empty
    this.updateComplete.then(() => {
      const next =
        this.shadowRoot.querySelector("button[data-key]") ||
        this.shadowRoot.querySelector("#clear-all");
      if (next) {
        next.focus();
      }
    });
  }
  _askClearAll() {
    this._confirming = true;
    this.updateComplete.then(() => {
      const b = this.shadowRoot.querySelector("#confirm-clear-all");
      if (b) {
        b.focus();
      }
    });
  }
  _cancelClearAll() {
    this._confirming = false;
    this.updateComplete.then(() => {
      const b = this.shadowRoot.querySelector("#clear-all");
      if (b) {
        b.focus();
      }
    });
  }
  /** forget every setting this browser remembers */
  clearAll() {
    clearAllPreferences();
    this._confirming = false;
    this.refresh();
    this._status = this.t.clearedAll;
    this.updateComplete.then(() => {
      const b = this.shadowRoot.querySelector("#clear-all");
      if (b) {
        b.focus();
      }
    });
  }
  _onKeydown(e) {
    if (e.key === "Escape" && this._confirming) {
      e.preventDefault();
      e.stopPropagation();
      this._cancelClearAll();
    }
  }
  static get styles() {
    return [
      super.styles,
      HaxUiAdminTokens,
      HaxUiAdminControls,
      css`
        :host {
          display: block;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
        }
        .wrap {
          display: flex;
          flex-direction: column;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
        }
        .body {
          padding: var(--ddd-spacing-1) var(--ddd-spacing-5)
            var(--ddd-spacing-3);
        }
        .intro {
          margin: var(--ddd-spacing-3) var(--ddd-spacing-0);
          color: var(--hax-ui-text-muted);
          line-height: 1.45;
        }
        h3 {
          margin: var(--ddd-spacing-4) var(--ddd-spacing-0) var(--ddd-spacing-1);
          font-size: 14px;
          font-weight: var(--ddd-font-weight-bold);
        }
        ul {
          list-style: none;
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
        }
        li {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3);
          min-height: var(--hax-ui-row-height);
          padding: var(--ddd-spacing-1) var(--ddd-spacing-0);
          border-bottom: 1px solid var(--hax-ui-line);
        }
        li:last-child {
          border-bottom: none;
        }
        .name {
          flex: 1 1 auto;
          min-width: 0;
        }
        .value {
          color: var(--hax-ui-text-muted);
          text-align: end;
          overflow-wrap: anywhere;
        }
        .empty {
          margin: var(--ddd-spacing-4) var(--ddd-spacing-0);
          color: var(--hax-ui-text-muted);
        }
        .confirm {
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-3) var(--ddd-spacing-5);
          border-top: 1px solid var(--hax-ui-line);
        }
        .confirm p {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-2);
        }
        .confirm .detail {
          color: var(--hax-ui-text-muted);
        }
        .footer {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-3);
          min-height: 56px;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-5);
          border-top: 1px solid var(--hax-ui-line);
        }
        .status {
          order: -1;
          flex: 1;
          min-width: 0;
          margin: var(--ddd-spacing-0);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .buttons {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-2);
        }
        /* in a dialog: fill it below its titlebar; the list scrolls and the
           action bar stays, so the dialog never scrolls */
        :host([in-dialog]) {
          height: calc(
            var(--simple-modal-height, 80vh) - var(
                --simple-modal-titlebar-height,
                48px
              )
          );
          min-height: 300px;
        }
        :host([in-dialog]) .wrap {
          height: 100%;
          min-height: 0;
          border: none;
          border-radius: 0;
        }
        :host([in-dialog]) .body {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
        }
      `,
    ];
  }
  render() {
    const groups = GROUPS.map((g) => [
      g,
      this._items.filter(
        (i) => (GROUPS.includes(i.group) ? i.group : "other") === g,
      ),
    ]).filter(([, items]) => items.length);
    return html`<div class="wrap" @keydown="${this._onKeydown}">
      <div class="body">
        <p class="intro">${this.t.intro}</p>
        ${
          groups.length
            ? groups.map(
                ([g, items]) =>
                  html`<h3 id="group-${g}">${this.t["group_" + g] || g}</h3>
                    <ul aria-labelledby="group-${g}">
                      ${items.map(
                        (item) =>
                          html`<li>
                            <span class="name">${this._label(item.key)}</span>
                            <span class="value">${this._value(item)}</span>
                            <button
                              type="button"
                              class="hax-ui-btn ghost"
                              data-key="${item.key}"
                              aria-label="${this.t.clearSetting.replace(
                                "{setting}",
                                this._label(item.key),
                              )}"
                              @click="${() => this._clear(item)}"
                            >
                              <simple-icon-lite
                                icon="${HaxUiAdminIcons.delete}"
                                aria-hidden="true"
                              ></simple-icon-lite>
                              ${this.t.clear}
                            </button>
                          </li>`,
                      )}
                    </ul>`,
              )
            : html`<p class="empty">${this.t.nothingRemembered}</p>`
        }
      </div>
      ${
        this._confirming
          ? html`<div
              class="confirm"
              role="group"
              aria-labelledby="confirm-title"
              aria-describedby="confirm-detail"
            >
              <p id="confirm-title">
                <strong>${this.t.clearAllConfirm}</strong>
              </p>
              <p id="confirm-detail" class="detail">${this.t.clearAllDetail}</p>
              <div class="buttons">
                <button
                  type="button"
                  id="confirm-clear-all"
                  class="hax-ui-btn danger-fill"
                  @click="${this.clearAll}"
                >
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.delete}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.clearAll}
                </button>
                <button
                  type="button"
                  id="cancel-clear-all"
                  class="hax-ui-btn"
                  @click="${this._cancelClearAll}"
                >
                  <simple-icon-lite
                    icon="${HaxUiAdminIcons.close}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.cancel}
                </button>
              </div>
            </div>`
          : nothing
      }
      <div class="footer">
        <button
          type="button"
          id="clear-all"
          class="hax-ui-btn danger"
          ?disabled="${!this._items.length}"
          aria-expanded="${this._confirming ? "true" : "false"}"
          @click="${this._askClearAll}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.delete}"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.clearAll}
        </button>
        <p class="status" role="status" aria-live="polite">${this._status}</p>
      </div>
    </div>`;
  }
}
if (!globalThis.customElements.get(HaxcmsBrowserSettings.tag)) {
  globalThis.customElements.define(
    HaxcmsBrowserSettings.tag,
    HaxcmsBrowserSettings,
  );
}

/**
 * Open Settings on this browser in a dialog (Merlin on the dashboard and
 * in the editor)
 * @param {EventTarget} origin what opened it; focus returns there
 * @param {object} options { title }
 * @returns {Promise<HaxcmsBrowserSettings>}
 */
export async function openBrowserSettings(origin, options = {}) {
  await import("@haxtheweb/simple-modal/simple-modal.js");
  const el = globalThis.document.createElement(HaxcmsBrowserSettings.tag);
  el.inDialog = true;
  const gap = "clamp(0px, 2vw - 8px, 32px)";
  (origin || globalThis).dispatchEvent(
    new CustomEvent("simple-modal-show", {
      bubbles: true,
      composed: true,
      cancelable: false,
      detail: {
        title: options.title || el.t.settingsOnThisBrowser,
        titleIcon: HaxUiAdminIcons.advanced,
        elements: { content: el },
        invokedBy: origin,
        clone: false,
        modal: true,
        showClose: true,
        styles: {
          ...HaxUiDialogTitlebar,
          "--simple-modal-width": `min(640px, calc(100vw - 2 * ${gap}))`,
          "--simple-modal-max-width": "640px",
          "--simple-modal-height": `min(720px, calc(100dvh - 2 * ${gap}))`,
          "--simple-modal-max-height": "720px",
          "--simple-modal-container-padding": "0",
          "--simple-modal-content-padding": "0",
          "--simple-modal-content-container-background":
            "var(--hax-ui-surface, light-dark(var(--ddd-theme-default-white), var(--ddd-theme-default-coalyGray)))",
          "--simple-modal-z-index": "100000000",
        },
      },
    }),
  );
  return el;
}
