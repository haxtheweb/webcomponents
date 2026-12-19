/**
 * Copyright 2023 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminScheme,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import { MerlinDarkScheme } from "./super-daemon-hax-ui.js";

// what can take focus in a row's details
const FOCUSABLE =
  "a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable='true']";

export class SuperDaemonRow extends I18NMixin(SimpleColors) {
  constructor() {
    super();
    this.t = {
      moreDetails: "More details",
      details: "Details",
      opensInNewWindow: "Opens in a new window",
      pathSite: "Site",
      pathEditor: "Editor",
      pathSettings: "Settings",
      pathYou: "You",
      pathGettingStarted: "Getting started",
    };
    this.registerLocalization({
      context: this,
      namespace: "super-daemon",
      basePath: import.meta.url + "/../../",
    });
    this.title = null;
    this.path = null;
    this.icon = null;
    this.image = null;
    this.textCharacter = null;
    this.eventName = null;
    this.shortcut = null;
    this.externalLink = false;
    this.more = false;
    this.showDetails = false;
    this.value = {};
    this.tags = [];
    this.groupLabel = null;
    this.detailsInPane = false;
    this.active = false;
    this.hovered = false;
    // the row is one option in Merlin's listbox: the host (role="option",
    // given by super-daemon-ui) takes focus and keys itself, and nothing
    // inside it is a separate control, so screen readers read one option
    // (an option may not hold buttons)
    this.addEventListener("keydown", this.keyEvent);
    this.addEventListener("focus", this._focusIn);
    this.addEventListener("blur", this._focusOut);
  }
  static get tag() {
    return "super-daemon-row";
  }

  static get properties() {
    return {
      ...super.properties,
      title: { type: String },
      path: { type: String },
      icon: { type: String },
      mini: { type: Boolean, reflect: true },
      image: { type: String },
      textCharacter: { type: String, attribute: "text-character" },
      more: { type: Boolean },
      // keep the details showing even when the row is not active
      showDetails: { type: Boolean, reflect: true, attribute: "show-details" },
      eventName: { type: String, attribute: "event-name" },
      shortcut: { type: String },
      externalLink: { type: Boolean, attribute: "external-link" },
      value: { type: Object },
      tags: { type: Array },
      active: { type: Boolean, reflect: true },
      // mouse over the row: a hover wash only. Active (keyboard / focus)
      // is the row Enter runs, so only it shows the rail and Enter key.
      hovered: { type: Boolean, reflect: true },
      striped: { type: Boolean, reflect: true },
      groupLabel: { type: String, attribute: "group-label" },
      /** Number to say to run this row; shown while Merlin listens */
      voiceNumber: { type: Number, attribute: "voice-number" },
      detailsInPane: {
        type: Boolean,
        reflect: true,
        attribute: "details-in-pane",
      },
    };
  }

  static get styles() {
    let styles = [];
    if (super.styles) {
      styles = super.styles;
    }
    return [
      styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminScheme,
      MerlinDarkScheme,
      css`
        /* HAX UI row: the same row as site admin and outline-designer.
           Selection (keyboard or hover) is the rail look: a soft accent
           fill plus a 3px accent bar on the left edge. */
        :host {
          display: block;
          margin: 0 var(--hax-ui-gap-md);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: transparent;
          --super-daemon-row-icon: var(--hax-ui-icon);
        }
        :host([mini]) {
          margin: 0 var(--hax-ui-gap);
        }
        .group-label {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-lg);
          padding: var(--hax-ui-gap-lg) var(--hax-ui-gap-md) var(--hax-ui-gap);
          font-size: 11px;
          font-weight: var(--ddd-font-weight-bold, 700);
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: var(--hax-ui-text-muted);
        }
        .group-label::after {
          content: "";
          flex: 1;
          border-top: 1px solid var(--hax-ui-line);
        }
        :host([mini]) .group-label {
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-md) 2px;
        }
        :host([mini]) .group-label::after {
          display: none;
        }
        :host(:focus) {
          outline: none;
        }
        .row {
          box-sizing: border-box;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-lg);
          width: 100%;
          min-height: calc(var(--hax-ui-row-height) + var(--hax-ui-gap-lg));
          padding: 6px var(--hax-ui-gap-md);
          border-radius: var(--hax-ui-radius);
          font-family: inherit;
          font-size: inherit;
          color: inherit;
          text-align: left;
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }
        :host([mini]) .row {
          gap: var(--hax-ui-gap-md);
          min-height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-md);
        }
        :host([hovered]:not([active])) .row {
          background-color: var(--hax-ui-hover);
        }
        :host([active]) .row {
          background-color: var(--hax-ui-selected);
          box-shadow: inset 3px 0 0 var(--hax-ui-accent-strong);
        }
        :host(:focus-visible) .row {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: calc(-1 * var(--hax-ui-focus-width));
        }
        /* while Merlin listens, the number to say to run this row */
        .voice-number {
          flex: none;
          display: grid;
          place-items: center;
          min-width: 20px;
          height: 20px;
          padding: 0 var(--hax-ui-gap);
          box-sizing: border-box;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          font-family: var(--ddd-font-mono, monospace);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-variant-numeric: tabular-nums;
          color: var(--hax-ui-text-muted);
        }
        :host([active]) .voice-number {
          border-color: var(--hax-ui-accent-strong);
          color: var(--hax-ui-accent-strong);
        }
        /* modal rows: the icon sits in the site admin card tile (.acard .ic) */
        .tile {
          flex: none;
          display: grid;
          place-items: center;
          width: 32px;
          height: 32px;
          border-radius: var(--hax-ui-radius);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-hover);
          overflow: hidden;
        }
        :host([active]) .tile {
          color: var(--hax-ui-accent-strong);
          background-color: var(--hax-ui-accent-soft);
        }
        :host([mini]) .tile {
          width: auto;
          height: auto;
          background-color: transparent;
          color: var(--hax-ui-text-muted);
        }
        :host([mini][active]) .tile {
          background-color: transparent;
        }
        .result-icon {
          display: inline-flex;
          --simple-icon-height: var(--super-daemon-row-icon);
          --simple-icon-width: var(--super-daemon-row-icon);
          --simple-icon-color: currentColor;
        }
        .result-image {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        :host([mini]) .result-image {
          width: var(--hax-ui-icon);
          height: var(--hax-ui-icon);
          border-radius: 2px;
        }
        .result-textCharacter {
          display: inline-flex;
          font-size: 18px;
          line-height: var(--ddd-lh-100, 1);
        }
        :host([mini]) .result-textCharacter {
          font-size: var(--hax-ui-icon);
        }
        .label-wrap {
          flex: 1 1 auto;
          min-width: 0;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 2px;
        }
        .label-wrap .action {
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          line-height: 1.25;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        :host([mini]) .label-wrap .action {
          font-weight: var(--ddd-font-weight-regular, 400);
        }
        :host([active]) .label-wrap .action {
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .label-wrap .path {
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.2;
          color: var(--hax-ui-text-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        /* Tags never render in Merlin rows: the .tags markup was removed
           as dead DOM (it was display: none in every mode). The tags
           property stays on the element API for programmatic consumers. */
        .shortcut {
          flex: none;
          display: inline-grid;
          place-items: center;
          height: 20px;
          padding: 0 6px;
          font-family: inherit;
          font-size: 11px;
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: var(--ddd-lh-100, 1);
          white-space: nowrap;
          border-radius: var(--hax-ui-radius);
          border: 1px solid var(--hax-ui-line-strong);
          color: var(--hax-ui-text-muted);
          background-color: var(--hax-ui-surface);
        }
        .external-link-icon {
          flex: none;
          display: inline-flex;
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
          color: var(--hax-ui-text-muted);
        }
        /* the Enter key always holds its slot at the end of the row and
           only shows on the active row, so moving through results never
           shifts the shortcut chip or anything else in the row */
        .enter-icon {
          flex: none;
          display: inline-flex;
          visibility: hidden;
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
          color: var(--hax-ui-accent-strong);
        }
        :host([active]) .enter-icon {
          visibility: visible;
        }
        /* phone: no keyboard expected, so no shortcut hints (same media as
           KEYBOARD_SHORTCUTS_HIDDEN_MEDIA in @haxtheweb/utils keyboardShortcuts) */
        @media (max-width: 599px), (pointer: coarse) and (max-height: 599px) {
          .shortcut,
          .enter-icon {
            display: none;
          }
        }
        /* details are part of the option, not a control inside it
           (haxtheweb/issues#3542 A11Y-12): they describe the option to
           screen readers (aria-describedby) and show under the row it is
           on, by keyboard or mouse */
        .details,
        .source {
          display: none;
        }
        :host([active]) .details,
        :host(:hover) .details,
        :host([show-details]) .details {
          display: block;
        }
        /* in the modal the side pane shows details on wide screens, so the
           inline details hide there; under 800px the pane is hidden and
           they come back */
        @media screen and (min-width: 801px) {
          :host([details-in-pane]) .details {
            display: none;
          }
        }
        @keyframes details-show {
          from {
            opacity: 0;
            transform: var(--details-translate, translateY(-0.5em));
          }
          to {
            opacity: 1;
            transform: var(--details-translate, translateY(0));
          }
        }
        :host([active]) .details,
        :host(:hover) .details,
        :host([show-details]) .details {
          padding: 0 var(--hax-ui-gap-lg) var(--hax-ui-gap-lg)
            calc(32px + 2 * var(--hax-ui-gap-lg));
          animation: details-show 100ms ease-in-out;
          line-height: 1.4;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        @media (prefers-reduced-motion: reduce) {
          .row {
            transition: none;
          }
          .details {
            animation: none !important;
          }
        }
      `,
    ];
  }

  keyEvent(e) {
    // ensure that the daemon dialog does not accidentally duplicate or get this
    // when our focus was on a specific item while using the keyboard
    if (e.code === "Enter" || e.code === "Space") {
      this.selected();
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }

  clickEvent(_e) {
    this.selected();
  }

  selected() {
    // a listener that cancels the selection takes over running the command
    // (the HAXcms admin dialog asks to leave unsaved changes first)
    if (
      !this.dispatchEvent(
        new CustomEvent("super-daemon-row-selected", {
          composed: true,
          bubbles: true,
          cancelable: true,
          detail: this,
        }),
      )
    ) {
      return;
    }
    // execute the event
    this.dispatchEvent(
      new CustomEvent(this.eventName, {
        composed: true,
        bubbles: true,
        cancelable: true,
        detail: this.value,
      }),
    );
    // programs will run in the same window so we don't want to close the dialog
    // as every non-program running a single command would have to declare
    // when it wanted the dialog closed so we just do it automatically
    if (this.eventName !== "super-daemon-run-program") {
      // close dialog bc we executed that command
      this.dispatchEvent(
        new CustomEvent("super-daemon-close", {
          composed: true,
          bubbles: true,
          cancelable: true,
          detail: this,
        }),
      );
    }
  }
  _focusIn(_e) {
    this.active = true;
  }
  _focusOut(_e) {
    this.active = false;
  }
  _hoverIn(_e) {
    this.hovered = true;
  }
  _hoverOut(_e) {
    this.hovered = false;
  }

  /**
   * the row itself takes focus (it is the option). Nothing inside it takes
   * focus: its details are the option's description, read with it, and
   * show under the row while it is active or hovered.
   */
  focus(options) {
    HTMLElement.prototype.focus.call(this, options);
  }

  updated(changedProperties) {
    if (super.updated) super.updated(changedProperties);
    this._describe();
  }

  /**
   * The details are this row's light DOM children, in the same tree as the
   * row, so they describe the option directly (aria-describedby). They are
   * slotted into a box that never renders: an option may not hold a
   * control, and details can hold links (a project's links, a media
   * source's terms). What shows under the row is a copy with every control
   * turned into plain text; the modal's side pane keeps the working links.
   */
  _describe() {
    const details = this.more ? [...this.children] : [];
    const shown = this.shadowRoot && this.shadowRoot.querySelector(".details");
    if (shown) {
      shown.replaceChildren(...details.map((d) => this._plainCopy(d)));
    }
    if ("ariaDescribedByElements" in this) {
      if (details.length > 0) {
        this.ariaDescribedByElements = details;
      } else if (this.hasAttribute("aria-describedby")) {
        this.removeAttribute("aria-describedby");
      }
    } else if (details.length > 0) {
      // no element reflection: point at the children by id
      const base = this.id || "super-daemon-row";
      details.forEach((d, n) => {
        if (!d.id) d.id = `${base}-desc-${n}`;
      });
      this.setAttribute("aria-describedby", details.map((d) => d.id).join(" "));
    } else if (this.hasAttribute("aria-describedby")) {
      this.removeAttribute("aria-describedby");
    }
  }

  /**
   * A copy of a details node to show, with nothing in it that takes focus
   * or runs: links, buttons and fields become spans with their text, ids
   * and tab stops are dropped
   * @param {Node} node
   * @returns {Node}
   */
  _plainCopy(node) {
    const copy = node.cloneNode(true);
    if (copy.nodeType !== 1) return copy;
    const wrap = globalThis.document.createElement("div");
    wrap.appendChild(copy);
    wrap.querySelectorAll(FOCUSABLE).forEach((f) => {
      const span = globalThis.document.createElement("span");
      span.textContent = f.textContent;
      f.replaceWith(span);
    });
    wrap.querySelectorAll("[id], [tabindex]").forEach((n) => {
      n.removeAttribute("id");
      n.removeAttribute("tabindex");
    });
    return wrap.firstChild;
  }

  /**
   * Option paths read as breadcrumbs in words: "CMS/action/create/page/blank"
   * becomes "Site › Create › Page › Blank", "report-issue" becomes
   * "Report issue". The path is the option's internal address; the
   * breadcrumb is what a person reads. Developer and slash prefixes drop,
   * as does "action" (every option is one).
   * @param {string} path
   * @returns {string}
   */
  pathLabel(path) {
    if (!path || typeof path !== "string") {
      return "";
    }
    // also called off the prototype (super-daemon-ui names a row for
    // screen readers), where there is no t: the English words then
    const t = (this && this.t) || {
      pathSite: "Site",
      pathEditor: "Editor",
      pathSettings: "Settings",
      pathYou: "You",
      pathGettingStarted: "Getting started",
    };
    const named = {
      cms: t.pathSite,
      hax: t.pathEditor,
      admin: t.pathSettings,
      user: t.pathYou,
      welcome: t.pathGettingStarted,
    };
    return path
      .replace(/^[>/]+/, "")
      .split("/")
      .filter((part) => part !== "" && part.toLowerCase() !== "action")
      .map((part) => {
        const known = named[part.toLowerCase()];
        if (known) {
          return known;
        }
        const words = part
          .replace(/([a-z])([A-Z])/g, "$1 $2")
          .replace(/[-_]+/g, " ")
          .trim()
          .toLowerCase();
        return words.charAt(0).toUpperCase() + words.slice(1);
      })
      .join(" \u203a ");
  }

  pickColor(val) {
    if (val === 0) {
      return "blue";
    }
    return "orange";
  }
  render() {
    return html`
      <!-- aria-selected lives on the host (role=option, set dynamically by
           super-daemon-ui); hardcoding it on the inner button as false
           conflicted with the host value for assistive tech -->
      ${
        this.groupLabel
          ? html`<div class="group-label" part="group-label" aria-hidden="true">
              ${this.groupLabel}
            </div>`
          : ``
      }
      <div
        part="button"
        class="row"
        @click="${this.clickEvent}"
        @mouseover="${this._hoverIn}"
        @mouseout="${this._hoverOut}"
      >
        ${
          this.voiceNumber
            ? html`<span
                class="voice-number"
                part="voice-number"
                aria-hidden="true"
                >${this.voiceNumber}</span
              >`
            : ``
        }
        ${
          this.icon || this.image || this.textCharacter
            ? html`<span class="tile" part="tile">
                ${
                  // one glyph per tile: a text character (an emoji) is the
                  // more specific choice, so it wins over an icon rather
                  // than stacking under it
                  this.icon && !this.textCharacter
                    ? html`<simple-icon-lite
                        icon="${this.icon}"
                        class="result-icon"
                      ></simple-icon-lite>`
                    : ``
                }
                ${
                  this.image
                    ? html`<img
                        src="${this.image}"
                        class="result-image"
                        alt=""
                      />`
                    : ``
                }
                ${
                  this.textCharacter
                    ? html`<span class="result-textCharacter"
                        >${this.textCharacter}</span
                      >`
                    : ``
                }
              </span>`
            : ``
        }
        <div class="label-wrap" part="label-wrap">
          <div class="action" part="action">${this.title}</div>
          ${
            !this.mini && this.pathLabel(this.path)
              ? html`<div class="path" part="path">
                  ${this.pathLabel(this.path)}
                </div>`
              : ``
          }
        </div>
        ${
          this.shortcut
            ? html`<kbd class="shortcut" part="shortcut" aria-hidden="true"
                >${this.shortcut}</kbd
              >`
            : ""
        }
        ${
          this.externalLink
            ? html`<simple-icon-lite
                icon="${HaxUiAdminIcons.external}"
                class="external-link-icon"
                title="${this.t.opensInNewWindow}"
                aria-hidden="true"
              ></simple-icon-lite>`
            : ""
        }
        <simple-icon-lite
          icon="${HaxUiAdminIcons.enter}"
          class="enter-icon"
          aria-hidden="true"
        ></simple-icon-lite>
      </div>
      ${
        this.more
          ? html`<div class="source" hidden>
                <slot @slotchange="${this._describe}"></slot>
              </div>
              <div
                id="details"
                class="details"
                part="details"
                aria-hidden="true"
              ></div>`
          : ``
      }
    `;
  }
}

globalThis.customElements.define(SuperDaemonRow.tag, SuperDaemonRow);
