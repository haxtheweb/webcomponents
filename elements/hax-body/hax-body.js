/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { UndoManagerBehaviors } from "@haxtheweb/undo-manager/undo-manager.js";
import { HAXStore } from "./lib/hax-store.js";
import { undoSignature } from "./lib/hax-undo-signature.js";
import { autorun, toJS } from "mobx";
import "./lib/hax-text-editor-toolbar.js";
import {
  encapScript,
  isUnsafeContentTag,
  KeyboardShortcutManagerInstance,
  removeBadJSEventAttributes,
  sanitizeHTMLForImport,
  sanitizeHTMLString,
  wipeSlot,
  generateResourceID,
  nodeToHaxElement,
  haxElementToNode,
  camelToDash,
  wrap,
  unwrap,
  normalizeEventPath,
} from "@haxtheweb/utils/utils.js";
import { HaxUiBaseStyles } from "./lib/hax-ui-styles.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/absolute-position-behavior/absolute-position-behavior.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "./lib/hax-plate-context.js";
// our default way of handing grids
import "@haxtheweb/grid-plate/grid-plate.js";
import "@haxtheweb/image-gallery/image-gallery.js";
// our default image in core
import "@haxtheweb/media-image/media-image.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import { replaceLazyRun } from "@haxtheweb/utils/lib/safe-html.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { HaxOutlineMarks } from "./lib/hax-outline-marks.js";

// variables required as part of the gravity drag and scroll
let gravityScrollTimer = null;
const maxStep = 25;
const edgeSize = 200;
// the setting that remembers whether More tools is open on the block bar
const HAX_BLOCK_BAR_MORE_KEY = "hax-body.blockBarMore";
const HAX_MOTION_EASE = "cubic-bezier(0.2, 0, 0, 1)";
// inline text formatting: clicking inside one of these activates the block
// around it (a link is edited from the selection bubble, not as a block)
const HAX_INLINE_TEXT_TAGS = new Set([
  "A",
  "ABBR",
  "B",
  "CODE",
  "DEL",
  "EM",
  "I",
  "INS",
  "MARK",
  "S",
  "SMALL",
  "STRIKE",
  "STRONG",
  "SUB",
  "SUP",
  "U",
]);

/**
 * ContentStateManager - Centralized state coordination for content operations
 * Replaces timing hacks with explicit state signaling and promise-based waiting
 */
class ContentStateManager {
  constructor() {
    this.states = {
      importing: false,
      mutationsSuspended: false,
      editModeTransitioning: false,
      activeNodeChanging: false,
      inserting: false,
    };
    this.listeners = new Map();
  }

  setState(key, value) {
    if (Object.prototype.hasOwnProperty.call(this.states, key)) {
      this.states[key] = value;
      if (!value) {
        this.notifyListeners(key);
      }
    }
  }

  getState(key) {
    return this.states[key] || false;
  }

  isContentBusy() {
    return (
      this.states.importing ||
      this.states.mutationsSuspended ||
      this.states.editModeTransitioning ||
      this.states.inserting
    );
  }

  waitFor(key) {
    return new Promise((resolve) => {
      if (!this.states[key]) {
        resolve();
      } else {
        if (!this.listeners.has(key)) {
          this.listeners.set(key, []);
        }
        this.listeners.get(key).push(resolve);
      }
    });
  }

  async waitForStable() {
    const promises = [];
    for (let key in this.states) {
      if (this.states[key]) {
        promises.push(this.waitFor(key));
      }
    }
    if (promises.length > 0) {
      await Promise.all(promises);
    }
  }

  notifyListeners(key) {
    if (this.listeners.has(key)) {
      const callbacks = this.listeners.get(key);
      callbacks.forEach((resolve) => resolve());
      this.listeners.delete(key);
    }
  }

  reset() {
    for (let key in this.states) {
      if (this.states[key]) {
        this.setState(key, false);
      }
    }
  }
}

/**
 * `hax-body`
 * Manager of the body area that can be modified
 * 
### Styling
`<hax-bodys>` provides following custom properties
for styling:

Custom property | Description | Default
----------------|-------------|--------
--hax-ui-headings |   | #d4ff77;
--hax-color-text | default text color | #000
--hax-contextual-action-text-color |  | --simple-colors-default-theme-grey-1
--hax-contextual-action-color |  | --simple-colors-default-theme-cyan-7
--hax-contextual-action-hover-color |  | 
--hax-body-target-background-color: --simple-colors-default-theme-cyan-2
--hax-body-possible-target-background-color: --simple-colors-default-theme-grey-2

####Outlines
Custom property | Description | Default
----------------|-------------|--------
--hax-body-editable-outline |   | 1px solid --simple-colors-default-theme-deep-orange
--hax-body-active-outline-hover: 1px solid --hax-contextual-action-color
--hax-body-active-outline: 3px solid  --hax-contextual-action-color

 * 
 * @microcopy - the mental model for this element
 *  - body is effectively a body of content that can be manipulated in the browser. This is for other HAX elements ultimately to interface with and reside in. It is the controller of input and output for all of HAX as it exists in a document. body is not the <body> tag but we need a similar mental model container for all our other elements.
 *  - text-context - the context menu that shows up when an item is active so it can have text based operations performed to it.
 *  - plate/grid plate - a plate or grid plate is a container that we can operate on in HAX. it can also have layout / "global" type of body operations performed on it such as delete, duplicate and higher level format styling.
 * 
 * @demo demo/index.html
 * @LitElement
 * @element hax-body
 */
/**
 * Blocks a dragged block can be dropped into besides the page and grid
 * columns, with the block tags each takes (null: any block)
 */
const HAX_DRAG_COLLECTIONS = {
  "image-gallery": ["MEDIA-IMAGE", "IMG"],
  "media-playlist": ["VIDEO-PLAYER", "AUDIO-PLAYER"],
  "play-list": null,
};

class HaxBody extends I18NMixin(UndoManagerBehaviors(SimpleColors)) {
  static get tag() {
    return "hax-body";
  }
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminSimpleFields,
      // inlined sr-only helper (the same rule ships in DDDReset) so the
      // undo status region stays visually hidden without a styles-package
      // import for this single selector
      css`
        .sr-only {
          position: absolute;
          left: -10000px;
          inset-inline-start: -10000px;
          inset-inline-end: initial;
          top: auto;
          width: 1px;
          height: 1px;
          overflow: hidden;
        }
      `,
      css`
        :host([edit-mode]),
        :host([edit-mode]) * ::slotted(*) {
          caret-color: var(--hax-ui-caret-color, auto);
        }

        hax-text-editor-toolbar {
          background-color: var(--hax-ui-background-color);
          --simple-toolbar-button-bg: var(--hax-ui-background-color);
        }
        :host([edit-mode][tray-status="full-panel"]) {
          opacity: var(--ddd-opacity-20, 0.2);
          pointer-events: none;
        }

        :host {
          display: block;
          position: relative;
          min-height: 32px;
          min-width: 32px;
          outline: none;
          --hax-contextual-action-text-color: var(--hax-ui-background-color);
          --hax-contextual-action-hover-color: var(--hax-ui-color-accent);
          --hax-contextual-action-color: var(--hax-ui-color-accent-secondary);
          --hax-body-editable-outline: 1px solid
            var(--hax-ui-disabled-color, #ddd);
          /* these are drawn on the page, not on HAX's own panels: they go by
             the page's light or dark, which a reader's page color can set
             apart from HAX dark mode (haxtheweb/issues#3559 S39) */
          --hax-body-active-outline-hover: 2px solid
            light-dark(
              var(--ddd-theme-default-slateGray, #314d64),
              var(--ddd-theme-default-limestoneLight, #e4e5e7)
            );
          --hax-body-active-outline: 2px solid
            light-dark(
              var(--ddd-theme-default-black, #000),
              var(--ddd-theme-default-white, #fff)
            );
          --hax-body-active-drag-outline: 1px solid
            var(--hax-ui-color-accent, #009dc7);
          --hax-body-target-background-color: var(
            --hax-ui-background-color-accent
          );
          --hax-body-possible-target-background-color: inherit;
        }
        /* keyboard focus on the editing area (edit mode only, set by
           __setKeyboardFocusRing). Sky blue as in the rest of HAX UI: about
           3.1:1 on white and 4.9:1 on coaly gray, so it holds on light and
           dark pages */
        :host([edit-mode][data-hax-keyboard-focus]) {
          outline: var(--ddd-border-size-md, 3px) solid
            var(--ddd-theme-default-skyBlue, #009cde);
          outline-offset: var(--ddd-spacing-1, 4px);
        }
        #topcontext {
          z-index: calc(var(--hax-ui-focus-z-index) - 2);
          min-width: 280px;
          /* context menus and text toolbar are HAX UI, so their light-dark()
             styles follow the HAX UI theme (see HaxUiSurfaces) rather than
             the page content around them */
          color-scheme: var(--hax-ui-color-scheme);
        }
        #topcontextmenu {
          width: auto;
          max-width: 100%;
          position: absolute;
          bottom: 0;
          margin-bottom: 10px;
          margin-left: -10px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 1px;
          padding: 1px;
          box-sizing: border-box;
          font-family: var(--hax-ui-admin-font-family);
          color: var(--hax-ui-color);
          background-color: var(--hax-ui-surface);
          /* floats over page content: in light mode the strong edge shows
             where the bar ends on a white or paper page */
          border: 1px solid var(--hax-ui-line-float);
          border-radius: var(--hax-ui-radius-lg);
          box-shadow: var(--hax-ui-shadow-popover);
        }
        /* the bar's surface fades with its tools (e.g. while typing);
           only the surface, so the selection bubble inside it is unaffected */
        #topcontextmenu {
          transition:
            background-color var(--ddd-duration-normal, 0.3s) ease-in-out,
            border-color var(--ddd-duration-normal, 0.3s) ease-in-out,
            box-shadow var(--ddd-duration-normal, 0.3s) ease-in-out;
        }
        #topcontextmenu:not(
          :has(
            > hax-plate-context.hax-context-visible,
            > hax-plate-context.hax-context-menu-active
          )
        ) {
          background-color: transparent;
          border-color: transparent;
          box-shadow: none;
          pointer-events: none;
        }
        /* one row: the block tools, then (with More tools open) the
           insert-at-cursor tools; inline formatting is in the selection
           bubble */
        #topcontextmenu {
          flex-direction: row;
          flex-wrap: wrap;
          align-items: center;
          padding: 2px;
          width: max-content;
          max-width: calc(100vw - 16px);
        }
        #topcontextmenu[more-open] #textcontextmenu[bubble-mode] {
          border-left: 1px solid var(--hax-ui-line);
          padding-left: 2px;
          margin-left: 2px;
        }
        #topcontextmenu:not([more-open])
          #textcontextmenu[bubble-mode]
          > :not(.hax-selection-bubble) {
          display: none !important;
        }
        #topcontextmenu:not([more-open]) #textcontextmenu[bubble-mode] {
          width: 0;
          min-width: 0;
          padding: 0;
          border: 0;
          overflow: visible;
        }
        #topcontextmenu #textcontextmenu:not([bubble-mode]) {
          flex-basis: 100%;
          border-top: 1px solid var(--hax-ui-line);
          padding-top: 1px;
        }
        /* inline formatting bubble: lives in the text toolbar so its
           buttons keep the toolbar's range and commands, but floats by the
           selected text with a tip pointing at it */
        #textcontextmenu > .hax-selection-bubble {
          display: none;
        }
        #textcontextmenu > .hax-selection-bubble[data-open] {
          display: flex;
          align-items: center;
          gap: 1px;
          position: fixed;
          z-index: var(--hax-ui-focus-z-index);
          padding: 1px;
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-color);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          box-shadow: var(--hax-ui-shadow-popover);
          animation: hax-selection-bubble-in var(--hax-ui-duration)
            var(--hax-ui-easing-move);
        }
        #textcontextmenu > .hax-selection-bubble[data-open]::before,
        #textcontextmenu > .hax-selection-bubble[data-open]::after {
          content: "";
          position: absolute;
          left: var(--hax-selection-bubble-tip-x, 50%);
          width: 0;
          height: 0;
          border-style: solid;
          border-color: transparent;
          pointer-events: none;
        }
        #textcontextmenu > .hax-selection-bubble[data-open]::before {
          margin-left: -9px;
          border-width: 9px;
        }
        #textcontextmenu > .hax-selection-bubble[data-open]::after {
          margin-left: -8px;
          border-width: 8px;
        }
        #textcontextmenu > .hax-selection-bubble[data-tip="up"]::before {
          bottom: 100%;
          border-bottom-color: var(--hax-ui-line-strong);
        }
        #textcontextmenu > .hax-selection-bubble[data-tip="up"]::after {
          bottom: 100%;
          border-bottom-color: var(--hax-ui-surface);
        }
        #textcontextmenu > .hax-selection-bubble[data-tip="down"]::before {
          top: 100%;
          border-top-color: var(--hax-ui-line-strong);
        }
        #textcontextmenu > .hax-selection-bubble[data-tip="down"]::after {
          top: 100%;
          border-top-color: var(--hax-ui-surface);
        }
        #textcontextmenu > .hax-selection-bubble > .hax-selection-more {
          display: none;
        }
        #textcontextmenu
          > .hax-selection-bubble[data-more]
          > .hax-selection-more {
          display: flex;
          border-left: 1px solid var(--hax-ui-line);
          padding-left: 1px;
        }
        /* the extra formats slide out from the toggle one after another,
           so it is clear what was added */
        #textcontextmenu
          > .hax-selection-bubble[data-more]
          > .hax-selection-more
          > * {
          animation: hax-selection-more-in 180ms var(--hax-ui-easing-move) both;
          animation-delay: calc(var(--hax-more-i, 0) * 18ms);
        }
        #textcontextmenu .hax-selection-more-toggle::part(icon) {
          transition: transform var(--hax-ui-duration-move)
            var(--hax-ui-easing-move);
        }
        #textcontextmenu
          > .hax-selection-bubble[data-more]
          .hax-selection-more-toggle::part(icon) {
          transform: rotate(180deg);
        }
        /* the bubble and the insert-at-cursor tools use the block bar's
           buttons: 16px icons in 32px buttons, no borders, the same hover,
           pressed and disabled states */
        #textcontextmenu[hidden] {
          display: none;
        }
        #textcontextmenu[bubble-mode] {
          border: 0;
          outline: 0;
          background-color: transparent;
        }
        #textcontextmenu[bubble-mode] > .group {
          --simple-toolbar-button-width: var(--hax-ui-icon);
          --simple-toolbar-button-height: var(--hax-ui-icon);
          --simple-toolbar-button-padding: 8px;
          --simple-toolbar-button-border-width: 0;
          --simple-toolbar-border-radius: var(--hax-ui-radius);
          --simple-toolbar-button-color: var(--hax-ui-color);
          --simple-toolbar-button-bg: transparent;
          --simple-toolbar-button-opacity: 1;
          --simple-toolbar-button-hover-color: var(--hax-ui-color);
          --simple-toolbar-button-hover-bg: var(--hax-ui-hover);
          --simple-toolbar-button-hover-border-color: transparent;
          --simple-toolbar-button-hover-opacity: 1;
          --simple-toolbar-button-toggled-color: var(--hax-ui-color);
          --simple-toolbar-button-toggled-bg: var(--hax-ui-selected);
          --simple-toolbar-button-toggled-border-color: transparent;
          --simple-toolbar-button-toggled-opacity: 1;
          --simple-toolbar-button-disabled-color: var(--hax-ui-disabled-color);
          --simple-toolbar-button-disabled-bg: transparent;
          --simple-toolbar-button-disabled-border-color: transparent;
          --simple-toolbar-button-disabled-opacity: 1;
          --rich-text-editor-button-toggled-bg: var(--hax-ui-selected);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          border: 0;
          gap: 0;
          line-height: normal;
          height: auto;
        }
        #textcontextmenu[bubble-mode] > .group .group {
          border: 0;
          gap: 0;
          height: auto;
        }
        #textcontextmenu > .hax-selection-bubble[data-open] {
          pointer-events: auto;
        }
        /* link field and link card take the bubble's place */
        #textcontextmenu
          > .hax-selection-bubble[data-mode]
          > :not(.hax-link-form):not(.hax-link-card) {
          display: none !important;
        }
        #textcontextmenu .hax-link-form,
        #textcontextmenu .hax-link-card {
          display: flex;
          align-items: center;
          gap: 2px;
          padding-left: 6px;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }
        /* on a phone a long address and Link options take two rows */
        #textcontextmenu .hax-link-card {
          flex-wrap: wrap;
          max-width: calc(100vw - 24px);
          box-sizing: border-box;
        }
        /* the address row, then Open in new window on its own row */
        #textcontextmenu .hax-link-form {
          display: grid;
          grid-template-columns: auto 1fr auto auto;
        }
        #textcontextmenu .hax-link-form .hax-link-target {
          grid-column: 1 / -1;
          min-height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap);
          border-color: transparent;
          background-color: transparent;
        }
        /* the box, then its words */
        #textcontextmenu .hax-link-target::part(field-main) {
          justify-content: flex-start;
          align-items: center;
        }
        #textcontextmenu .hax-link-target::part(field-main-inner) {
          order: -1;
          flex: 0 0 auto;
          width: auto;
          margin-inline-end: var(--hax-ui-gap-md);
        }
        #textcontextmenu .hax-link-new-window {
          display: inline-flex;
          padding: 0 6px;
          color: var(--hax-ui-text-muted);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        #textcontextmenu .hax-link-form > simple-icon-lite {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          color: var(--hax-ui-color-faded);
          margin-right: 2px;
        }
        #textcontextmenu .hax-link-form input {
          width: 260px;
          max-width: 52vw;
          height: 28px;
          padding: 0 8px;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background: transparent;
          color: var(--hax-ui-color);
          font: inherit;
        }
        #textcontextmenu .hax-link-form input:focus {
          outline: var(--hax-ui-focus-width, 2px) solid var(--hax-ui-focus);
          outline-offset: -1px;
          border-color: transparent;
        }
        #textcontextmenu .hax-link-form input[aria-invalid="true"] {
          border-color: var(--hax-ui-danger);
        }
        #textcontextmenu .hax-link-card a {
          display: inline-block;
          max-width: 240px;
          padding: 0 6px;
          line-height: 28px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          border-radius: var(--hax-ui-radius);
          color: var(--hax-ui-accent-strong);
        }
        #textcontextmenu .hax-link-card a:hover {
          background-color: var(--hax-ui-hover);
        }
        #textcontextmenu .hax-bubble-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: var(--hax-ui-row-height);
          min-width: var(--hax-ui-row-height);
          padding: 0 6px;
          border: 0;
          border-radius: var(--hax-ui-radius);
          background: transparent;
          color: inherit;
          cursor: pointer;
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        #textcontextmenu .hax-bubble-btn.labeled {
          gap: 6px;
          font: inherit;
          white-space: nowrap;
        }
        #textcontextmenu .hax-bubble-btn:hover:not(:disabled) {
          background-color: var(--hax-ui-hover);
        }
        #textcontextmenu .hax-bubble-btn:disabled {
          color: var(--hax-ui-disabled-color);
          cursor: default;
        }
        #textcontextmenu .hax-bubble-btn.apply:not(:disabled) {
          color: var(--hax-ui-accent-strong);
        }
        #textcontextmenu .hax-bubble-btn:focus-visible {
          outline: var(--hax-ui-focus-width, 2px) solid var(--hax-ui-focus);
        }
        @keyframes hax-selection-more-in {
          from {
            opacity: 0;
            transform: translateX(-8px);
          }
        }
        @keyframes hax-selection-bubble-in {
          from {
            opacity: 0;
            transform: translateY(4px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          #textcontextmenu > .hax-selection-bubble[data-open],
          #textcontextmenu > .hax-selection-bubble > .hax-selection-more > *,
          #textcontextmenu .hax-selection-more-toggle::part(icon) {
            animation: none;
            transition: none;
          }
        }
        #motion {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 2;
        }
        #motion > div {
          position: absolute;
          border-radius: var(--hax-ui-radius, 4px);
          pointer-events: none;
        }
        #motion > .landed {
          background-color: var(--hax-ui-landed);
        }
        #motion > .doomed {
          background-color: color-mix(
            in srgb,
            var(--hax-ui-danger) 10%,
            transparent
          );
          background-image: repeating-linear-gradient(
            -45deg,
            color-mix(in srgb, var(--hax-ui-danger) 22%, transparent) 0 1px,
            transparent 1px 10px
          );
          outline: 2px solid var(--hax-ui-danger);
          animation: hax-motion-fade 140ms var(--ddd-timing-enter, ease-out);
        }
        #motion > .drop-line {
          border-radius: 2px;
          background-color: var(--hax-ui-drop);
          box-shadow: 0 0 0 2px var(--hax-ui-surface);
          transition: transform 90ms var(--hax-ui-easing-move);
        }
        #motion > .drop-hole {
          border: 2px dashed
            color-mix(in srgb, var(--hax-ui-drop) 60%, transparent);
          background-color: color-mix(
            in srgb,
            var(--hax-ui-drop) 8%,
            transparent
          );
          transition:
            transform 160ms var(--hax-ui-easing-move),
            opacity 120ms ease-out;
        }
        /* an image dragged over another image: letting go makes a gallery */
        #motion > .gallery-target {
          z-index: 3;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          border: 2px solid var(--hax-ui-drop);
          background-color: color-mix(
            in srgb,
            var(--hax-ui-drop) 14%,
            transparent
          );
        }
        #motion > .gallery-target > span {
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap, 4px);
          padding: var(--hax-ui-gap-md, 8px) var(--hax-ui-gap-lg, 12px);
          border: 2px solid var(--hax-ui-drop);
          border-radius: var(--hax-ui-radius, 4px);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
          box-shadow: var(--hax-ui-shadow-popover);
          --simple-icon-width: 20px;
          --simple-icon-height: 20px;
        }
        #motion > .drop-line::before,
        #motion > .drop-line::after {
          content: "";
          position: absolute;
          top: -3px;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background-color: var(--hax-ui-drop);
        }
        #motion > .drop-line::before {
          left: -4px;
        }
        #motion > .drop-line::after {
          right: -4px;
        }
        /* gutter +: a HAX UI icon button in the left gutter, on the drop
           line between blocks or beside an empty block. It opens Merlin
           there, the same as typing / */
        .gutter-add {
          position: absolute;
          z-index: 3;
          box-sizing: border-box;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: var(--hax-ui-target);
          height: var(--hax-ui-target);
          margin: 0;
          padding: 0;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-accent-strong);
          cursor: pointer;
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          transition:
            background-color var(--hax-ui-duration) var(--hax-ui-easing),
            border-color var(--hax-ui-duration) var(--hax-ui-easing),
            color var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .gutter-add[hidden],
        :host(:not([edit-mode])) .gutter-add {
          display: none;
        }
        .gutter-add:hover {
          background-color: var(--hax-ui-accent-strong);
          border-color: var(--hax-ui-accent-strong);
          color: var(--hax-ui-on-accent);
        }
        .gutter-add:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        @media (prefers-reduced-motion: reduce) {
          .gutter-add {
            transition: none;
          }
        }
        @keyframes hax-motion-fade {
          from {
            opacity: 0;
          }
        }
        .hax-context-menu {
          visibility: hidden;
          opacity: 0;
          z-index: -1;
          pointer-events: none;
          transition: var(--ddd-duration-normal, 0.3s) all ease-in-out;
        }
        .hax-context-menu:hover {
          z-index: calc(var(--hax-ui-focus-z-index) + 1);
        }
        .hax-context-visible,
        .hax-context-menu-active {
          display: flex;
          pointer-events: auto;
          visibility: visible;
          z-index: 1;
          opacity: 1;
        }
        /* this helps ensure editable-table doesn't try internal text editor; all others should */
        :host([edit-mode])
          #bodycontainer
          ::slotted(*[contenteditable][data-hax-ray]:not(editable-table)) {
          -webkit-appearance: textfield;
          cursor: text;
          -moz-user-select: text;
          -khtml-user-select: text;
          -webkit-user-select: text;
          -o-user-select: text;
        }
        :host([edit-mode]) #bodycontainer ::slotted(*[data-hax-ray]:hover) {
          cursor: pointer;
          outline: 2px solid var(--hax-ui-color-hover, #0001);
          transition: var(--ddd-duration-normal, 0.3s) outline-width ease-in-out;
          outline-offset: 8px;
        }

        :host([edit-mode])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray]:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray][data-hax-empty]:not(
                [data-instructional-action]
              )
          )::before {
          content: attr(data-hax-ray);
          opacity: var(--ddd-opacity-20, 0.2);
          transition: var(--ddd-duration-slow, 0.6s) all ease-in-out;
          /* zero-width inline box: it still sets the empty line's height,
             but the caret sits at the start of the line with the hint
             showing past it, instead of after the hint's text */
          display: inline-block;
          width: 0;
          white-space: nowrap;
          pointer-events: none;
        }

        :host([edit-mode])
          #bodycontainer
          ::slotted(
            p[contenteditable][data-hax-ray][data-hax-active]:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            p[contenteditable][data-hax-ray][data-hax-active][data-hax-empty]:not(
                [data-instructional-action]
              )
          )::before {
          content: var(
            --hax-body-quick-actions-text,
            "Type '/' for quick actions"
          );
          opacity: var(--ddd-opacity-40, 0.4);
        }

        :host([edit-mode])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray]:hover:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray][data-hax-empty]:hover:not(
                [data-instructional-action]
              )
          )::before {
          opacity: var(--ddd-opacity-40, 0.4);
          cursor: text;
        }

        :host([edit-mode])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray]:empty:focus:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray][data-hax-empty]:focus:not(
                [data-instructional-action]
              )
          )::before {
          content: "";
        }

        /* Definition list specific styles for empty states */
        /* no line-height here: a list keeps the line height it has in the
           published page, so it does not reflow on entering edit mode */
        :host([edit-mode]) #bodycontainer ::slotted(dl[contenteditable]) {
          min-height: var(--ddd-spacing-8, 32px);
          display: block;
          position: relative;
        }

        :host([edit-mode]) #bodycontainer ::slotted(dt[contenteditable]) {
          min-height: var(--ddd-spacing-6, 24px);
          line-height: var(--ddd-lh-150, 150%);
          font-weight: var(--ddd-font-weight-bold, 700);
          display: block;
          position: relative;
          padding: var(--ddd-spacing-1, 4px) 0;
        }

        :host([edit-mode]) #bodycontainer ::slotted(dd[contenteditable]) {
          min-height: var(--ddd-spacing-6, 24px);
          line-height: var(--ddd-lh-150, 150%);
          margin-left: var(--ddd-spacing-5, 20px);
          display: block;
          position: relative;
          padding: var(--ddd-spacing-1, 4px) 0;
        }

        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dt[contenteditable][data-hax-ray]:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dt[contenteditable][data-hax-ray][data-hax-empty]:not(
                [data-instructional-action]
              )
          )::before {
          content: "Definition term...";
          opacity: var(--ddd-opacity-40, 0.4);
          font-style: italic;
          font-weight: var(--ddd-font-weight-regular, 400);
          min-height: inherit;
        }

        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dd[contenteditable][data-hax-ray]:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dd[contenteditable][data-hax-ray][data-hax-empty]:not(
                [data-instructional-action]
              )
          )::before {
          content: "Definition description...";
          opacity: var(--ddd-opacity-40, 0.4);
          font-style: italic;
          min-height: inherit;
        }

        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dl[contenteditable][data-hax-ray]:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dl[contenteditable][data-hax-ray][data-hax-empty]:not(
                [data-instructional-action]
              )
          )::before {
          content: "Definition list - add terms and definitions";
          opacity: var(--ddd-opacity-40, 0.4);
          font-style: italic;
          min-height: inherit;
        }

        /* Hover states for empty definition list elements */
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dt[contenteditable][data-hax-ray]:hover:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dd[contenteditable][data-hax-ray]:hover:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dl[contenteditable][data-hax-ray]:hover:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dt[contenteditable][data-hax-ray][data-hax-empty]:hover:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dd[contenteditable][data-hax-ray][data-hax-empty]:hover:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dl[contenteditable][data-hax-ray][data-hax-empty]:hover:not(
                [data-instructional-action]
              )
          )::before {
          opacity: var(--ddd-opacity-60, 0.6);
          cursor: text;
        }

        /* Focus states - hide placeholder when focused */
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dt[contenteditable][data-hax-ray]:empty:focus:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dd[contenteditable][data-hax-ray]:empty:focus:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dl[contenteditable][data-hax-ray]:empty:focus:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dt[contenteditable][data-hax-ray][data-hax-empty]:focus:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dd[contenteditable][data-hax-ray][data-hax-empty]:focus:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode])
          #bodycontainer
          ::slotted(
            dl[contenteditable][data-hax-ray][data-hax-empty]:focus:not(
                [data-instructional-action]
              )
          )::before {
          content: "";
        }

        :host([edit-mode]) #bodycontainer ::slotted([data-hax-active]),
        :host([edit-mode]) #bodycontainer ::slotted(*.hax-hovered) {
          outline-offset: 8px;
        }
        :host([edit-mode]) #bodycontainer ::slotted(img[contenteditable]) {
          max-width: 100%;
        }
        :host([edit-mode]) #bodycontainer ::slotted(*[contenteditable]) {
          caret-color: var(--hax-ui-caret-color, auto);
        }
        :host([edit-mode]) #bodycontainer ::slotted(*.blinkfocus) {
          outline: 2px solid var(--hax-contextual-action-hover-color);
        }
        :host([edit-mode]) #bodycontainer ::slotted(*[data-hax-lock]) {
          opacity: 0.5;
          transition: var(--ddd-duration-normal, 0.3s) all ease-in-out;
        }
        :host([edit-mode]) #bodycontainer ::slotted(*[data-hax-lock]:hover) {
          opacity: 0.9;
        }
        :host([edit-mode])
          #bodycontainer
          ::slotted(*:not([data-hax-layout]):hover) {
          outline: var(--hax-body-active-outline-hover);
          caret-color: var(--hax-ui-caret-color, auto);
        }
        :host(.hax-add-content-visible[edit-mode])
          #bodycontainer
          ::slotted([data-hax-active]) {
          margin-bottom: 30px;
        }
        :host([edit-mode]) #bodycontainer ::slotted([data-hax-active]:hover) {
          cursor: text !important;
          caret-color: var(--hax-ui-caret-color, auto);
          outline: var(--hax-body-active-outline-hover);
        }
        :host([edit-mode])
          #bodycontainer
          ::slotted([data-hax-active][contenteditable]) {
          outline: var(--hax-body-active-outline) !important;
          caret-color: var(--hax-ui-caret-color, auto);
        }
        :host([edit-mode]) #bodycontainer ::slotted(hr[contenteditable]) {
          height: 2px;
          background-color: #eeeeee;
          padding-top: 4px;
          padding-bottom: 4px;
        }
        /** Fix to support safari as it defaults to none */
        :host([edit-mode]) #bodycontainer ::slotted(*[contenteditable]) {
          -webkit-user-select: text;
          cursor: pointer;
        }
        #bodycontainer {
          -webkit-user-select: text;
          user-select: text;
        }
        absolute-position-behavior:not(:defined),
        .hax-context-menu:not(:defined) {
          display: none;
        }
        /* drag and drop */
        :host([edit-mode][hax-mover]) #bodycontainer ::slotted(*) {
          position: relative;
        }

        :host([edit-mode][hax-mover]) #bodycontainer ::slotted(*)::before {
          content: "";
          position: absolute;
          top: -8px;
          left: 0;
          right: 0;
          height: 16px;
          z-index: 2;
          pointer-events: none;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          outline: var(--ddd-drop-zone-outline-width)
            var(--ddd-drop-zone-outline-style) transparent;
          outline-offset: -1px;
          border-radius: var(--ddd-drop-zone-radius);
          background-color: transparent;
        }

        :host([edit-mode][hax-mover]) #bodycontainer ::slotted(img) {
          outline: var(--hax-body-editable-outline);
        }

        /* Ensure empty contenteditable placeholders don't collapse when hax-mover
           applies position:absolute drop-zone styling */
        :host([edit-mode][hax-mover])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray]:empty:not(
                [data-instructional-action]
              )
          )::before,
        :host([edit-mode][hax-mover])
          #bodycontainer
          ::slotted(
            [contenteditable][data-hax-ray][data-hax-empty]:not(
                [data-instructional-action]
              )
          )::before {
          position: relative;
          top: 0;
          height: auto;
        }

        :host([edit-mode]) #bodycontainer ::slotted(*.hax-hovered) {
          outline: var(--ddd-drop-zone-outline-width)
            var(--ddd-drop-zone-outline-style)
            var(--ddd-drop-zone-outline-color) !important;
          outline-offset: var(--ddd-drop-zone-outline-offset);
        }

        :host([edit-mode]) #bodycontainer ::slotted(*.hax-hovered)::before {
          background-color: var(--ddd-drop-zone-background-color) !important;
          outline-color: var(--ddd-drop-zone-outline-color) !important;
          animation: hax-drop-pulse 1s ease-in-out infinite;
        }

        :host([edit-mode]) #bodycontainer ::slotted(*.hax-drop-above)::before {
          top: -10px;
          height: 20px;
          background-color: var(--ddd-drop-zone-background-color) !important;
          outline-color: var(--ddd-drop-zone-outline-color) !important;
          animation: hax-drop-pulse 1s ease-in-out infinite;
        }

        :host([edit-mode]) #bodycontainer ::slotted(*.hax-drop-below)::after {
          content: "";
          position: absolute;
          bottom: -10px;
          left: 0;
          right: 0;
          height: 20px;
          z-index: 2;
          pointer-events: none;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          outline: var(--ddd-drop-zone-outline-width)
            var(--ddd-drop-zone-outline-style)
            var(--ddd-drop-zone-outline-color);
          outline-offset: -1px;
          border-radius: var(--ddd-drop-zone-radius);
          background-color: var(--ddd-drop-zone-background-color) !important;
          animation: hax-drop-pulse 1s ease-in-out infinite;
        }

        /* Image-specific hover states - ::before/::after don't work on replaced elements */
        :host([edit-mode]) #bodycontainer ::slotted(img.hax-hovered) {
          outline: var(--ddd-drop-zone-outline-width)
            var(--ddd-drop-zone-outline-style)
            var(--ddd-drop-zone-outline-color) !important;
          outline-offset: var(--ddd-drop-zone-outline-offset);
        }

        :host([edit-mode]) #bodycontainer ::slotted(img.hax-drop-above) {
          outline: var(--ddd-drop-zone-outline-width)
            var(--ddd-drop-zone-outline-style)
            var(--ddd-drop-zone-outline-color) !important;
          outline-offset: calc(-1 * var(--ddd-drop-zone-outline-offset));
        }

        :host([edit-mode]) #bodycontainer ::slotted(img.hax-drop-below) {
          outline: var(--ddd-drop-zone-outline-width)
            var(--ddd-drop-zone-outline-style)
            var(--ddd-drop-zone-outline-color) !important;
          outline-offset: var(--ddd-drop-zone-outline-offset);
        }
        /* the page outline (hax-map) drawn over the content: checked
           blocks, the hovered branch, a drag and its drop spot */
        #outlinemarks {
          --hax-outline-mark: var(
            --ddd-drop-zone-outline-color,
            var(--ddd-theme-default-skyBlue, #009dc7)
          );
          --hax-outline-danger: var(
            --ddd-theme-default-original87Pink,
            #bc204b
          );
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
        }
        :host(:not([edit-mode])) #outlinemarks {
          display: none;
        }
        #outlinemarks .mark {
          position: absolute;
          box-sizing: border-box;
          border-radius: var(--ddd-radius-xs, 4px);
        }
        #outlinemarks .selected,
        #outlinemarks .flash {
          background-color: color-mix(
            in srgb,
            var(--hax-outline-mark) 18%,
            transparent
          );
          outline: var(--ddd-border-size-sm, 2px) solid var(--hax-outline-mark);
        }
        #outlinemarks .tree {
          background-color: color-mix(
            in srgb,
            var(--hax-outline-mark) 8%,
            transparent
          );
        }
        #outlinemarks .tree-bar {
          border-radius: var(--ddd-radius-xs, 4px);
          background-color: var(--hax-outline-mark);
        }
        #outlinemarks .moving {
          background-color: color-mix(
            in srgb,
            var(--hax-outline-mark) 12%,
            transparent
          );
          outline: var(--ddd-border-size-sm, 2px) dashed var(--hax-outline-mark);
        }
        #outlinemarks .drop,
        #outlinemarks .drop-into {
          outline: var(--ddd-drop-zone-outline-width, 2px)
            var(--ddd-drop-zone-outline-style, dashed)
            var(--ddd-drop-zone-outline-color, #009dc7);
          background-color: var(--ddd-drop-zone-background-color, #ccf0ff);
          animation: hax-drop-pulse 1s ease-in-out infinite;
        }
        #outlinemarks .drop-into {
          background-color: color-mix(
            in srgb,
            var(--ddd-drop-zone-background-color, #ccf0ff) 50%,
            transparent
          );
        }
        /* an armed Delete in the outline: the same hatch the block
           toolbar's Remove draws */
        #outlinemarks .doomed {
          background-color: color-mix(
            in srgb,
            var(--hax-ui-danger) 10%,
            transparent
          );
          background-image: repeating-linear-gradient(
            -45deg,
            color-mix(in srgb, var(--hax-ui-danger) 22%, transparent) 0 1px,
            transparent 1px 10px
          );
          outline: var(--ddd-border-size-sm, 2px) solid var(--hax-ui-danger);
          animation: hax-motion-fade 140ms var(--ddd-timing-enter, ease-out);
        }
        #outlinemarks .ghost {
          outline: var(--ddd-border-size-sm, 2px) solid
            var(--hax-outline-danger);
          background: repeating-linear-gradient(
            -45deg,
            color-mix(in srgb, var(--hax-outline-danger) 22%, transparent) 0 4px,
            transparent 4px 8px
          );
        }
        @media (prefers-reduced-motion: reduce) {
          #outlinemarks .drop,
          #outlinemarks .drop-into {
            animation: none;
          }
        }
        @keyframes hax-drop-pulse {
          0%,
          100% {
            opacity: var(--ddd-opacity-60, 0.6);
          }
          50% {
            opacity: 1;
          }
        }
        [hidden],
        :host([hidden]),
        #textcontextmenu.not-text {
          display: none !important;
        }
        /** This is mobile layout for controls */
        @media screen and (max-width: 800px) {
          .hax-context-menu {
            height: 0px;
          }
          .hax-context-visible {
            height: auto;
          }

          :host([edit-mode]) #bodycontainer,
          :host([edit-mode]) #bodycontainer[element-align="left"],
          :host([edit-mode]) #bodycontainer[element-align="right"] {
            margin: calc(100px + var(--hax-tray-menubar-min-height)) 0 0 0;
          }
        }
      `,
    ];
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    // Initialize content state manager for coordinating DOM operations
    this._contentState = new ContentStateManager();
    // window listeners added while in edit mode share this controller's
    // signal; there is always one, so leaving edit mode (even on a hax-body
    // that never entered it) can abort it without checking
    this.windowControllers = new AbortController();
    // lock to ensure we don't flood events on hitting the up / down arrows
    // as we use a mutation observer to manage draggable bindings
    this._useristyping = false;
    this.__ignoreActive = false;
    this.__dragMoving = false;
    this.___moveLock = false;
    this.__addAbove = true;
    this.viewSourceToggle = false;
    this.barMore = readPreference(HAX_BLOCK_BAR_MORE_KEY, false) === true;
    this._blockDragMove = this._blockDragMove.bind(this);
    this._blockDragEnd = this._blockDragEnd.bind(this);
    this._blockDragKey = this._blockDragKey.bind(this);
    this._gutterMove = this._gutterMove.bind(this);
    this._gutterHide = this._gutterHide.bind(this);
    this._gutterLeave = this._gutterLeave.bind(this);
    this.editMode = false;
    this.haxMover = false;
    this.activeNode = null;
    this.__layoutDragEvents = new WeakMap();
    this.__nodeDragDropHandlers = new WeakMap();
    this.__linkClickHandlers = new WeakMap();
    this.t = {
      addContent: "Add Content",
      cantBeTransformed: "Sorry, this can not be transformed!",
      typeForQuickActions: "Type '/' for quick actions",
      addBlockHere: "Add a block here (/)",
      makeAGallery: "Make a gallery",
      leaveEditingHint:
        "Editing. Tab indents text. To leave the editing area, press Escape, then Tab.",
      blockAdded: "{block} added",
      blocksAdded: "Blocks added: {count}",
    };
    this.__editingHint = "";
    this.__insertAnnouncement = "";
    // double key press counter
    this.timesClickedArrowDown = 0;
    this.timesClickedArrowUp = 0;
    // primary registration for the namespace so all tags under hax
    // can leverage this data
    this.registerLocalization({
      context: this,
      namespace: "hax",
    });
    if (!globalThis.HaxUiStyles && globalThis.document.body) {
      globalThis.HaxUiStyles = globalThis.document.createElement("div");
      let s = globalThis.document.createElement("style"),
        css = HaxUiBaseStyles.map((st) => st.cssText).join("");
      s.setAttribute("data-hax", true);
      s.setAttribute("type", "text/css");
      if (s.styleSheet) {
        // IE
        s.styleSheet.cssText = css;
      } else {
        // the world
        s.appendChild(document.createTextNode(css));
      }
      globalThis.document.body.appendChild(s);
    }
    this.polyfillSafe = HAXStore.computePolyfillSafe();
    this.addEventListener(
      "place-holder-replace",
      this.replacePlaceholder.bind(this),
    );
    this.addEventListener("focusin", this._focusIn.bind(this));
    this.addEventListener("mousemove", this._mouseMove.bind(this));
    this.addEventListener("mouseleave", this._mouseLeave.bind(this));
    // gutter +: hovering a gap between blocks, or an empty block, offers
    // a + that opens Merlin there, the same as typing /
    this.addEventListener("pointermove", this._gutterMove);
    this.addEventListener("pointerleave", this._gutterLeave);
    this.addEventListener("wheel", this._gutterHide, { passive: true });
    this.addEventListener("keydown", this._gutterHide);
    this.addEventListener("touchstart", this._mouseMove.bind(this), {
      passive: true,
    });
    this.addEventListener("mousedown", this._mouseDown.bind(this));
    this.addEventListener("mouseup", this._mouseUp.bind(this));
    this.addEventListener("dragenter", this.dragEnterBody.bind(this));
    this.addEventListener("dragend", this.dragEndBody.bind(this));
    this.addEventListener("drop", this.dropEvent.bind(this));
    autorun(() => {
      const editMode = toJS(HAXStore.editMode);
      Promise.resolve().then(() => {
        this.editMode = editMode;
      });
    });
    autorun(() => {
      const elementAlign = toJS(HAXStore.elementAlign);
      Promise.resolve().then(() => {
        this.elementAlign = elementAlign;
      });
    });
    autorun(() => {
      const trayStatus = toJS(HAXStore.trayStatus);
      const trayDetail = toJS(HAXStore.trayDetail);
      Promise.resolve().then(() => {
        this.trayStatus = trayStatus;
        this.trayDetail = trayDetail;
      });
    });
    autorun(() => {
      const activeNode = toJS(HAXStore.activeNode);
      Promise.resolve().then(() => {
        this.activeNode = activeNode;
        if (this.activeNode && this.activeNode.setAttribute) {
          this.activeNode.setAttribute("data-hax-active", "data-hax-active");
        }
      });
    });
    autorun(() => {
      toJS(HAXStore.activeEditingElement);
    });
  }

  get isGridActive() {
    return HAXStore.isGridPlateElement(this.activeNode);
  }

  /**
   * When we end dragging ensure we remove the mover class.
   */
  dragEndBody(_e) {
    this.__manageFakeEndCap(false);
    HAXStore._lockContextPosition = false;
    this.querySelectorAll(".hax-hovered").forEach((el) => {
      el.classList.remove("hax-hovered");
    });
    this.querySelectorAll(".hax-drop-above").forEach((el) => {
      el.classList.remove("hax-drop-above");
    });
    this.querySelectorAll(".hax-drop-below").forEach((el) => {
      el.classList.remove("hax-drop-below");
    });
  }
  _mouseLeave(_e) {
    if (this.editMode && HAXStore.ready) {
      clearTimeout(this.__mouseQuickTimer);
      clearTimeout(this.__mouseTimer);
      this.__activeHover = null;
    }
  }
  _mouseMove(e) {
    if (this.editMode && HAXStore.ready) {
      let eventPath = normalizeEventPath(e);
      clearTimeout(this.__mouseQuickTimer);
      this.__mouseQuickTimer = setTimeout(() => {
        if (
          this.__activeHover &&
          this.__activeHover != eventPath[0].closest("[data-hax-ray]:not(li)")
        ) {
          this.__activeHover = null;
        }
      }, 300);
      clearTimeout(this.__mouseTimer);
      this.__mouseTimer = setTimeout(() => {
        let target = eventPath[0].closest("[data-hax-ray]:not(li)");
        if (target) {
          this.__activeHover = target;
        } else if (
          eventPath[0].closest("[data-move-order]") &&
          eventPath[3] &&
          eventPath[3].closest("[data-hax-layout]")
        ) {
          // weird but we need the structure of grid plate here unfortunately
          // if it has nodes in the column we are active on then we need
          // to defer to the grid level because you could always force a node
          if (!eventPath[0].closest("[data-move-order]:not(.has-nodes")) {
            // way out of a column to the host of the template
            this.__activeHover =
              eventPath[0].closest(
                "[data-move-order]",
              ).parentNode.parentNode.host;
          } else {
            // to avoid a later loop, we force this to "false"
            this.__addAbove = false;
            // this is a grid column so get it's ID to understand it's slot
            // this leverages our internal __slot hack that gets picked up
            // by our MO in order to automatically set __slot on a node anywhere
            // it's inserted in the body area leveraging alternative logic to
            // figure out which it should place where
            this.__slot = eventPath[0]
              .closest("[data-move-order]")
              .getAttribute("id")
              .replace("col", "col-");
            // based on what we learned we don't have nodes in the path column
            // but we KNOW there MUST be an element somewhere in this
            if (
              eventPath[0].closest("[data-move-order]").parentNode.parentNode
                .host.children.length === 0
            ) {
              let p = globalThis.document.createElement("p");
              eventPath[0]
                .closest("[data-move-order]")
                .parentNode.parentNode.host.appendChild(p);
            }
            this.__activeHover =
              eventPath[0].closest(
                "[data-move-order]",
              ).parentNode.parentNode.host.children[0];
          }
        } else if (eventPath[0].closest("#bodycontainer")) {
          this.__activeHover = null;
        }
      }, 400);
    }
  }
  _mouseDown(e) {
    if (this.editMode) {
      this.__mouseDown = true;
      let target = e.target;
      // resolve to the closest ediable element if possible
      // otherwise keep the target we had
      // @todo need to test more situations for this..
      if (target.closest("[draggable]")) {
        target = target.closest("[draggable]");
      } else if (target.closest("[slot]")) {
        target = target.closest("[slot]");
      } else if (target.closest("[data-hax-ray]")) {
        target = target.closest("[data-hax-ray]");
      } else if (target.closest("[contenteditable]")) {
        target = target.closest("[contenteditable]");
      }
      // bold, italic and the like carry the editor's marks too but are not
      // blocks: the block is what they are in (haxtheweb/issues#3559 S96)
      while (
        target.parentElement &&
        target.parentElement !== this &&
        this.contains(target.parentElement) &&
        this._HTMLInlineTextDecorationTest(target)
      ) {
        target = target.parentElement;
      }
      if (HAXStore.validTagList.includes(target.tagName.toLowerCase())) {
        // tagName is in the valid tag list so just let it get selected
      } else if (target.tagName !== "HAX-BODY" && !target.haxUIElement) {
        // this is a usecase we didn't think of...
        console.warn(target);
      }
      // block haxUIElements, except for editable-table as it's a unique tag
      // bc it's repairing that table is not natively editable
      if (!target.haxUIElement && this.__focusLogic(target)) {
        HAXStore.haxTray.trayDetail = "content-edit";
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    }
  }
  /**
   * On mouse release, dump any scroller and the end cap element
   */
  _mouseUp(_e) {
    // this helps w/ ensuring that the "focusin" event doesn't
    // fire when a mousedown is executed
    setTimeout(() => {
      this.__mouseDown = false;
    }, 0);
    this._useristyping = false;
    // failsafe to clear to the gravity scrolling
    clearTimeout(gravityScrollTimer);
    this.__manageFakeEndCap(false);
  }
  scrollerFixclickEvent(_e) {
    this._useristyping = false;
    this.positionContextMenus();
    // failsafe to clear to the gravity scrolling
    clearTimeout(gravityScrollTimer);
  }
  blurEvent(_e) {
    if (this.editMode) {
      // specialized element / item interaction that generated a blur
      // event which could imply we clicked on an iframe and "left" the
      // scope of the current browsing document. Example of
      // what can cause this is monaco-editor
      // @todo implement a possible hook here
      if (HAXStore.activeEditingElement) {
        // intentionally empty
      }
    }
  }
  /**
   * Make a fake end cap element so we can drop in the last position
   * @note This is much easier logic than the alternatives to account for.
   */
  __manageFakeEndCap(create = true) {
    if (create && !this.__fakeEndCap) {
      let fake = globalThis.document.createElement("fake-hax-body-end");
      fake.style.width = "100%";
      fake.style.height = "20px";
      fake.style.zIndex = "2";
      fake.style.display = "block";
      this.__fakeEndCap = fake;
      this.haxMover = true;
      this.appendChild(this.__fakeEndCap);
      this.__applyNodeEditableState(this.__fakeEndCap, true);
    } else if (!create && this.__fakeEndCap) {
      this.__fakeEndCap.remove();
      this.haxMover = false;
      this.__fakeEndCap = null;
    }
  }
  /**
   * Activation allowed from outside this grid as far as drop areas
   */
  dragEnterBody(_e) {
    this.hideContextMenus();
    this._useristyping = false;
    this.__addAbove = true;
    // insert a fake child at the end
    this.__manageFakeEndCap(true);
  }
  revealMenuIfHidden(_e) {
    this._useristyping = false;
    this.positionContextMenus();
  }
  /**
   * What the page outline (hax-map) draws over the content: checked blocks,
   * the hovered branch, a drag and where it lands. See
   * lib/hax-outline-marks.js. Null until the body has rendered.
   */
  get outlineMarks() {
    if (!this.__outlineMarks && this.shadowRoot) {
      const layer = this.shadowRoot.querySelector("#outlinemarks");
      if (layer) {
        this.__outlineMarks = new HaxOutlineMarks(this, layer);
      }
    }
    return this.__outlineMarks || null;
  }
  /**
   * LitElement render
   */
  render() {
    return html`
      <style id="hax-body-style-element"></style>
      <div
        id="bodycontainer"
        class="ignore-activation"
        element-align="${this.elementAlign || "left"}"
      >
        <slot id="body"></slot>
      </div>
      <div id="outlinemarks" aria-hidden="true"></div>
      <absolute-position-behavior
        id="topcontext"
        @pointerdown="${this._closeOtherBarPopups}"
        fit-to-visible-bounds
        justify
        position="top"
        allow-overlap
        auto
        sticky
        data-node-type="${
          !this.activeNode
            ? ""
            : this.viewSourceToggle &&
                this.activeNode &&
                this.activeNode.parentNode &&
                this.activeNode.parentNode.tagName
              ? this.activeNode.parentNode.tagName
              : this.activeNode.tagName
        }"
        .target="${
          !this.activeNode
            ? globalThis.document.body
            : this.viewSourceToggle
              ? this.activeNode.parentNode
              : this._contextTarget(this.activeNode)
        }"
        .trayStatus="${this.trayStatus}"
        ?hidden="${!this.activeNode || !this.editMode}"
      >
        <div
          id="topcontextmenu"
          ?more-open="${this.barMore}"
          @mouseenter="${this.revealMenuIfHidden}"
          @hax-block-bar-more="${this._handleBarMore}"
          @hax-block-drag-start="${this._blockDragStart}"
        >
          <hax-plate-context
            ?more-open="${this.barMore}"
            always-expanded
            id="platecontextmenu"
            class="hax-context-menu ignore-activation"
            .activeNode="${this.activeNode}"
            .trayDetail="${this.trayDetail}"
            .trayStatus="${this.trayStatus}"
            ?viewSource="${this.viewSourceToggle}"
            ?canMoveElement="${this.canMoveElement}"
          ></hax-plate-context>
          <hax-text-editor-toolbar
            id="textcontextmenu"
            class="hax-context-menu ignore-activation ${this.calcClasses(
              this.activeNode,
            )}"
            .activeNode="${this.activeNode}"
            ?hidden="${this.viewSourceToggle}"
            bar-size="compact"
            always-expanded
            show="always"
          >
          </hax-text-editor-toolbar>
        </div>
      </absolute-position-behavior>
      <!-- undo/redo capability transitions reach screen readers (WCAG 4.1.3);
           the announcement state comes from the UndoManagerBehaviors mixin so
           mixin consumers self-announce without a nested undo-manager element -->
      <div class="sr-only" aria-live="polite">${this.__undoAnnouncement}</div>
      <div class="sr-only" aria-live="polite">${this.__editingHint}</div>
      <div class="sr-only" aria-live="polite">${this.__insertAnnouncement}</div>
      <!-- block motion: drop line, landing wash, remove hatch -->
      <div id="motion" aria-hidden="true"></div>
      <!-- gutter +: add a block where the pointer rests, the same as /.
           A pointer affordance only: keyboard users already have / in an
           empty block, so it stays out of the Tab order -->
      <button
        id="gutteradd"
        class="gutter-add"
        type="button"
        tabindex="-1"
        hidden
        aria-label="${this.t.addBlockHere}"
        title="${this.t.addBlockHere}"
        @pointerdown="${this._gutterPress}"
        @mousedown="${this._gutterPress}"
        @click="${this._gutterAdd}"
      >
        <simple-icon-lite
          icon="icons:add"
          aria-hidden="true"
        ></simple-icon-lite>
      </button>
    `;
  }
  calcClasses(activeNode) {
    let txt = "not-text";
    if (
      activeNode &&
      activeNode.getAttribute &&
      !activeNode.getAttribute("data-hax-lock") &&
      activeNode.parentNode &&
      activeNode.parentNode.getAttribute &&
      !activeNode.parentNode.getAttribute("data-hax-lock") &&
      HAXStore.isTextElement(activeNode) &&
      !HAXStore.isSingleSlotElement(activeNode)
    ) {
      txt = "is-text";
    }
    return txt;
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      ...super.properties,
      _useristyping: {
        type: Boolean,
      },
      /**
       * text for a polite live region: tells screen reader users how to
       * leave the editing area, since Tab indents while editing
       */
      __editingHint: {
        type: String,
      },
      /**
       * text for a polite live region: says which block the person just added
       */
      __insertAnnouncement: {
        type: String,
      },
      haxMover: {
        type: Boolean,
        attribute: "hax-mover",
        reflect: true,
      },
      /**
       * State of if we are editing or not.
       */
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      /**
       * element align
       */
      elementAlign: {
        type: String,
        reflect: true,
        attribute: "element-align",
      },
      /**
       * is hax tray collapsed, side-panel, or full-panel
       */
      trayDetail: {
        type: String,
        reflect: true,
        attribute: "tray-detail",
      },
      /**
       * is hax tray collapsed, side-panel, or full-panel
       */
      trayStatus: {
        type: String,
        reflect: true,
        attribute: "tray-status",
      },
      /**
       * A reference to the active node in the slot.
       */
      activeNode: {
        type: Object,
      },
      /**
       * activeNode can be moved
       */
      canMoveElement: {
        type: Boolean,
      },
      /**
       *Is active node in view source mode?
       */
      viewSourceToggle: {
        type: Boolean,
        reflect: true,
      },
      /**
       * More tools is open on the block bar (remembered per browser)
       */
      barMore: {
        type: Boolean,
        attribute: "bar-more",
      },
    };
  }
  /**
   * More tools on the block bar was opened or closed; remember it for this
   * person in this browser
   */
  _handleBarMore(e) {
    this.barMore = !!(e.detail && e.detail.open);
    // storage can be unavailable (private mode): it applies until reload
    writePreference(HAX_BLOCK_BAR_MORE_KEY, this.barMore);
  }
  // ---------- block motion ----------
  get _reducedMotion() {
    return (
      !!globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }
  /**
   * where each element child of a container is before a change
   */
  _motionCapture(container) {
    const rects = new Map();
    if (!container || !container.children) return rects;
    [...container.children].forEach((child) => {
      rects.set(child, child.getBoundingClientRect());
    });
    return rects;
  }
  /**
   * slide each element from where it was to where it is now (FLIP);
   * transform only, so it runs on the compositor every frame
   */
  _motionPlay(rects, duration = 240) {
    if (this._reducedMotion || !rects) return;
    rects.forEach((was, el) => {
      if (!el.isConnected || !el.animate) return;
      const now = el.getBoundingClientRect(),
        dx = was.left - now.left,
        dy = was.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: duration, easing: HAX_MOTION_EASE },
      );
    });
  }
  /**
   * the bar travels with a block that moves (Move up / Move down): it is
   * placed at the block's new spot before the block starts sliding, slides
   * there over the same time, and is not re-measured mid-slide (which would
   * catch the block half way)
   */
  _closeOtherBarPopups(e) {
    // one popup at a time: using another tool on the bar closes an open
    // inline element prompt (e.g. Icon) unless it is that prompt's button
    const prompt =
      globalThis.RichTextEditorPrompt &&
      globalThis.RichTextEditorPrompt.instance;
    if (
      prompt &&
      prompt.__opened &&
      prompt.button &&
      !e.composedPath().includes(prompt.button) &&
      prompt._cancel
    ) {
      prompt._cancel();
    }
  }
  _barGlideStart() {
    const bar = this.contextMenus && this.contextMenus.parent;
    if (!bar || !bar.animate || this._reducedMotion) return null;
    clearTimeout(this.__barGlideTimer);
    if (this.__barGlide) this.__barGlide.cancel();
    const locked = this.__barGlideLocked
      ? this.__barGlideLocked.was
      : HAXStore._lockContextPosition;
    this.__barGlideLocked = { was: locked };
    HAXStore._lockContextPosition = true;
    if (bar.unsetPosition) bar.unsetPosition();
    return { bar: bar, from: bar.getBoundingClientRect(), locked: locked };
  }
  _barGlideTo(glide, duration = 240) {
    if (!glide) return;
    const bar = glide.bar;
    const manager =
      globalThis.AbsolutePositionStateManager &&
      globalThis.AbsolutePositionStateManager.requestAvailability();
    if (manager) manager.positionElement(bar);
    const to = bar.getBoundingClientRect();
    const dx = glide.from.left - to.left,
      dy = glide.from.top - to.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      this.__barGlide = bar.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        { duration: duration, easing: HAX_MOTION_EASE },
      );
    }
    this.__barGlideTimer = setTimeout(() => {
      this.__barGlide = null;
      HAXStore._lockContextPosition = glide.locked;
      this.__barGlideLocked = null;
      if (bar.setPosition) bar.setPosition();
    }, duration + 20);
  }
  /**
   * a box drawn over a block in the motion layer, in this element's
   * coordinates, so nothing is written into the content itself
   */
  /**
   * what the block bar and motion boxes sit on for a block: the block
   * itself, unless its parent draws it somewhere else. A parent that only
   * renders copies of its children (an image-gallery shows its images as
   * tiles and keeps the media-image children hidden) offers the
   * childContextTarget hook, which returns what it drew for that child, or
   * nothing; it is called with null when its child stops being active.
   */
  _contextTarget(node) {
    const parent = node && node.parentNode;
    let target = null;
    if (parent && HAXStore.testHook(parent, "childContextTarget")) {
      target = parent[parent.haxHooks().childContextTarget](node);
    }
    const host = target ? parent : null;
    if (this.__contextTargetHost && this.__contextTargetHost !== host) {
      const old = this.__contextTargetHost;
      if (HAXStore.testHook(old, "childContextTarget")) {
        old[old.haxHooks().childContextTarget](null);
      }
    }
    this.__contextTargetHost = host;
    return target || node;
  }
  /**
   * Room for the block bar (haxtheweb/issues#3542 D3). The bar sits just
   * above the active block; where the gap above that block is smaller than
   * the bar it used to cover the text of the block before it. While a block
   * is active the missing room is added above it, and the page scrolls by
   * the same amount in the same frame, so the block being clicked or typed
   * in stays exactly where it was on screen; when it stops being active the
   * room goes the same way. The room is a rule in a stylesheet the editor
   * adopts into the page (never a style or attribute on the content), so
   * nothing of it is saved, and it only applies in edit mode.
   */
  _barRoomSheet() {
    if (this.__barRoomSheet !== undefined) return this.__barRoomSheet;
    this.__barRoomSheet = null;
    const root = this.getRootNode && this.getRootNode();
    if (
      root &&
      "adoptedStyleSheets" in root &&
      typeof CSSStyleSheet !== "undefined" &&
      CSSStyleSheet.prototype.replaceSync
    ) {
      try {
        const sheet = new CSSStyleSheet();
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
        this.__barRoomSheet = sheet;
      } catch {
        this.__barRoomSheet = null;
      }
    }
    return this.__barRoomSheet;
  }
  /** a selector that names `node` by its place under this hax-body */
  _barRoomSelector(node) {
    const steps = [];
    let el = node;
    while (el && el !== this) {
      const parent = el.parentElement;
      if (!parent) return null;
      steps.unshift(`:nth-child(${[...parent.children].indexOf(el) + 1})`);
      el = parent;
    }
    if (el !== this || !steps.length) return null;
    return `hax-body[edit-mode] > ${steps.join(" > ")}`;
  }
  /** what scrolls the page `node` is on */
  _barRoomScroller(node) {
    const doc = globalThis.document;
    let el = node;
    while (el) {
      el =
        el.parentElement ||
        (el.getRootNode && el.getRootNode() !== doc
          ? el.getRootNode().host
          : null);
      if (!el || el === doc.body || el === doc.documentElement) break;
      const overflow = globalThis.getComputedStyle(el).overflowY;
      if (
        /(auto|scroll|overlay)/.test(overflow) &&
        el.scrollHeight > el.clientHeight
      ) {
        return el;
      }
    }
    return doc.scrollingElement || doc.documentElement;
  }
  /**
   * how much room `node` (laid out without any room of ours) is short of
   * above it for the bar to clear the text of the block before it
   */
  _barRoomNeeded(node) {
    if (
      !node ||
      !node.isConnected ||
      !this.editMode ||
      this.viewSourceToggle ||
      node.tagName === "PAGE-BREAK" ||
      this._contextTarget(node) !== node
    ) {
      return 0;
    }
    // the block before, skipping ones that take no space
    let prev = node.previousElementSibling;
    while (prev && prev.getBoundingClientRect().height === 0) {
      prev = prev.previousElementSibling;
    }
    if (!prev) return 0;
    const r = node.getBoundingClientRect(),
      pr = prev.getBoundingClientRect();
    // side by side (a grid column) is not above
    if (pr.right <= r.left || pr.left >= r.right || pr.top >= r.top) return 0;
    const bar =
      this.shadowRoot && this.shadowRoot.querySelector("#topcontextmenu");
    const height = bar ? bar.getBoundingClientRect().height : 0;
    if (height > 0) this.__barRoomBarHeight = height;
    // the bar sits on the block's focus outline, which is outside the block
    const outline =
      parseFloat(globalThis.getComputedStyle(node).outlineOffset) || 0;
    const wanted =
      (this.__barRoomBarHeight || 40) + Math.max(outline, 0) + 2 + 4;
    return Math.max(0, Math.ceil(wanted - (r.top - pr.bottom)));
  }
  /**
   * add, change or remove the room above the active block; `anchor` is the
   * block that must not move on screen (the one just clicked or reached)
   */
  _reserveBarRoom(anchor = this.activeNode, anchorTop = null) {
    const was = this.__barRoom;
    const node =
      this.editMode && this.activeNode && this.activeNode.isConnected
        ? this.activeNode
        : null;
    if (!was && !node) return;
    const sheet = this._barRoomSheet();
    if (!sheet) return;
    const keep =
      anchor && anchor.isConnected
        ? anchor
        : node || (was && was.node.isConnected ? was.node : null);
    // where it was last drawn: taken before the active block changed, when
    // the caller has that
    const top =
      keep && keep === anchor && anchorTop !== null
        ? anchorTop
        : keep
          ? keep.getBoundingClientRect().top
          : null;
    // the block laid out without our room, then the room it needs
    if (was) {
      sheet.replaceSync("");
      this.__barRoom = null;
    }
    const need = node ? this._barRoomNeeded(node) : 0;
    const selector = need > 0 ? this._barRoomSelector(node) : null;
    if (selector) {
      const y = node.getBoundingClientRect().top;
      let margin =
        (parseFloat(globalThis.getComputedStyle(node).marginTop) || 0) + need;
      sheet.replaceSync(`${selector} { margin-top: ${margin}px !important; }`);
      // margins that collapse with the block before give less than asked
      const got = node.getBoundingClientRect().top - y;
      if (got < need - 0.5) {
        margin += need - got;
        sheet.replaceSync(
          `${selector} { margin-top: ${margin}px !important; }`,
        );
      }
      this.__barRoom = { node: node, selector: selector, margin: margin };
    }
    if (keep && top !== null && keep.isConnected) {
      const moved = keep.getBoundingClientRect().top - top;
      if (Math.abs(moved) >= 0.5) {
        // instant: a page that scrolls smoothly would show the move
        this._barRoomScroller(keep).scrollBy({
          top: moved,
          behavior: "instant",
        });
      }
    }
    const bar = this.contextMenus && this.contextMenus.parent;
    if (
      (was || this.__barRoom) &&
      bar &&
      bar.setPosition &&
      !HAXStore._lockContextPosition
    ) {
      bar.setPosition();
    }
  }
  /** take the room away without moving anything back (leaving edit mode) */
  _clearBarRoom() {
    if (this.__barRoomSheet) this.__barRoomSheet.replaceSync("");
    this.__barRoom = null;
  }
  _motionBox(node, cls) {
    const layer = this.shadowRoot && this.shadowRoot.querySelector("#motion");
    if (!layer || !node || !node.getBoundingClientRect) return null;
    const host = this.getBoundingClientRect(),
      r = this._contextTarget(node).getBoundingClientRect(),
      box = globalThis.document.createElement("div");
    box.className = cls;
    box.style.left = `${r.left - host.left - 6}px`;
    box.style.top = `${r.top - host.top - 6}px`;
    box.style.width = `${r.width + 12}px`;
    box.style.height = `${r.height + 12}px`;
    layer.appendChild(box);
    return box;
  }
  /**
   * the landing wash: a tint over the block that fades, so the eye finds
   * where something went
   */
  _motionLand(node) {
    if (this._reducedMotion) return;
    requestAnimationFrame(() => {
      const box = this._motionBox(node, "landed");
      if (!box) return;
      box
        .animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 900,
          easing: "ease-out",
        })
        .finished.then(() => box.remove())
        .catch(() => box.remove());
    });
  }
  _motionGrowIn(node) {
    if (this._reducedMotion || !node || !node.animate) return;
    const h = node.getBoundingClientRect().height;
    if (!h) return;
    node.animate(
      [
        { height: "0px", opacity: 0, overflow: "hidden" },
        { height: `${h}px`, opacity: 1, overflow: "hidden" },
      ],
      { duration: 220, easing: HAX_MOTION_EASE },
    );
  }
  _motionHatch(node, on) {
    if (this.__hatch) {
      this.__hatch.remove();
      this.__hatch = null;
    }
    if (on && node) this.__hatch = this._motionBox(node, "doomed");
  }
  /**
   * fold a block away before it is removed
   */
  _motionCollapse(node) {
    if (this._reducedMotion || !node || !node.animate) {
      return Promise.resolve();
    }
    const h = node.getBoundingClientRect().height;
    return node
      .animate(
        [
          { height: `${h}px`, opacity: 1, overflow: "hidden" },
          { height: `${h}px`, opacity: 0.35, overflow: "hidden", offset: 0.35 },
          { height: "0px", opacity: 0, overflow: "hidden" },
        ],
        { duration: 300, easing: HAX_MOTION_EASE },
      )
      .finished.catch(() => {});
  }
  /**
   * HAX UI follows its own theme setting (haxdark, or system = the OS)
   */
  _haxUiIsDark() {
    const body = globalThis.document.body;
    const theme = body ? body.getAttribute("hax-ui-theme") : null;
    if (theme === "haxdark") return true;
    if (theme && theme !== "system") return false;
    return (
      !!globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-color-scheme: dark)").matches
    );
  }
  /**
   * attributes HAX adds while editing; they are not part of the content
   */
  _stripEditorAttributes(node) {
    if (!node || !node.querySelectorAll) return;
    [node, ...node.querySelectorAll("*")].forEach((el) => {
      [
        "data-hax-layout",
        "data-hax-grid",
        "data-hax-ray",
        "data-hax-active",
      ].forEach((attr) => el.removeAttribute(attr));
      el.removeAttribute("contenteditable");
      if (el.getAttribute("role") === "textbox") el.removeAttribute("role");
      // the name the text editor gives the block being edited
      if (el.hasAttribute("data-rte-editing-name")) {
        el.removeAttribute("aria-label");
        el.removeAttribute("data-rte-editing-name");
      }
    });
  }
  /**
   * the HTML editor takes the block's width and a height that fits its
   * code, so it sits where the block was
   */
  _sizeSourceEditor(editor, node) {
    if (!editor || !node || !node.getBoundingClientRect) return;
    const width = node.getBoundingClientRect().width;
    const html = node.outerHTML || "";
    // roughly 7px per character of 12px monospace, 18px per line
    const perLine = Math.max(20, Math.floor((width - 64) / 7));
    const lines = html
      .split("\n")
      .reduce(
        (n, line) => n + Math.max(1, Math.ceil(line.length / perLine)),
        0,
      );
    const height = Math.round(
      Math.min(Math.max(lines * 18 + 24, 120), globalThis.innerHeight * 0.6),
    );
    if (width) editor.style.width = `${Math.round(width)}px`;
    editor.style.maxWidth = "100%";
    editor.style.height = `${height}px`;
    editor.style.display = "flex";
    editor.style.flexDirection = "column";
    editor.style.boxSizing = "border-box";
    // sit exactly where the block was: no outer margin, and let the code
    // area fill the box instead of its 250px floor
    editor.style.setProperty("--code-pen-margin", "0");
    editor.style.setProperty("--monaco-element-iframe-floor", "0px");
  }
  // ---------- gutter +: add a block here, the same as typing / ----------
  /**
   * an empty text block the + can open Merlin in directly
   */
  _gutterIsEmpty(node) {
    return (
      !!node &&
      HAXStore.isTextElement(node) &&
      !node.getAttribute("data-hax-lock") &&
      this.__isEffectivelyEmptyTextBlock(node)
    );
  }
  /**
   * pointer over the editing area: find the spot under it, once a frame.
   * Touch has no hover, and nothing shows while a block is dragged or
   * Merlin is open
   */
  _gutterMove(e) {
    if (
      !this.editMode ||
      !HAXStore.ready ||
      this._blockDrag ||
      this.viewSourceToggle ||
      e.pointerType === "touch" ||
      SuperDaemonInstance.opened
    ) {
      this._gutterHide();
      return;
    }
    clearTimeout(this.__gutterLeaveTimer);
    const btn = this.shadowRoot && this.shadowRoot.querySelector("#gutteradd");
    // resting on the + itself keeps the spot it was shown for
    if (btn && e.composedPath && e.composedPath().includes(btn)) return;
    this.__gutterXY = [e.clientX, e.clientY];
    if (!this.__gutterRaf) {
      this.__gutterRaf = requestAnimationFrame(() => {
        this.__gutterRaf = 0;
        this._gutterFind();
      });
    }
  }
  /**
   * the spot under the pointer among the top level blocks: the gap between
   * two blocks (drop line plus +) or an empty block (+ beside it)
   */
  _gutterFind() {
    if (!this.__gutterXY) return;
    const [x, y] = this.__gutterXY;
    const items = [...this.children]
      .map((el) => ({ el: el, r: el.getBoundingClientRect() }))
      .filter((item) => item.r.height > 0 && item.r.width > 0);
    let spot = null;
    for (let i = 0; i < items.length; i++) {
      const { el, r } = items[i];
      const next = items[i + 1];
      // the gutter to the left counts, so the pointer can reach the +
      if (x < r.left - 48 || x > r.right) continue;
      if (
        next &&
        y >= r.bottom - 6 &&
        y <= next.r.top + 6 &&
        !this._gutterIsEmpty(el) &&
        !this._gutterIsEmpty(next.el)
      ) {
        spot = { mode: "gap", after: el, r: r, next: next.r };
        break;
      }
      if (y >= r.top && y <= r.bottom) {
        if (this._gutterIsEmpty(el)) {
          spot = { mode: "block", node: el, r: r };
        }
        break;
      }
    }
    this._gutterShow(spot);
  }
  _gutterShow(spot) {
    const btn = this.shadowRoot && this.shadowRoot.querySelector("#gutteradd");
    const layer = this.shadowRoot && this.shadowRoot.querySelector("#motion");
    if (!spot || !btn || !layer) {
      this._gutterHide();
      return;
    }
    this.__gutterSpot = spot;
    const host = this.getBoundingClientRect();
    const size = btn.offsetHeight || 24;
    let mid;
    if (spot.mode === "gap") {
      mid = (spot.r.bottom + spot.next.top) / 2;
      if (!this.__gutterLine) {
        this.__gutterLine = globalThis.document.createElement("div");
        this.__gutterLine.className = "drop-line";
      }
      if (this.__gutterLine.parentNode !== layer) {
        layer.appendChild(this.__gutterLine);
      }
      const left = Math.min(spot.r.left, spot.next.left);
      const right = Math.max(spot.r.right, spot.next.right);
      this.__gutterLine.style.left = `${left - host.left}px`;
      this.__gutterLine.style.top = `${Math.round(mid - host.top) - 1}px`;
      this.__gutterLine.style.width = `${right - left}px`;
      this.__gutterLine.style.height = "3px";
      this.__gutterLine.hidden = false;
    } else {
      mid = spot.r.top + Math.min(spot.r.height, 40) / 2;
      if (this.__gutterLine) this.__gutterLine.hidden = true;
    }
    btn.style.left = `${spot.r.left - host.left - size - 8}px`;
    btn.style.top = `${Math.round(mid - host.top - size / 2)}px`;
    btn.hidden = false;
  }
  /**
   * the + sits just outside the blocks, so crossing the few pixels between
   * them and it leaves the editing area: wait a moment before hiding
   */
  _gutterLeave() {
    clearTimeout(this.__gutterLeaveTimer);
    this.__gutterLeaveTimer = setTimeout(this._gutterHide, 250);
  }
  _gutterHide() {
    clearTimeout(this.__gutterLeaveTimer);
    if (this.__gutterRaf) {
      cancelAnimationFrame(this.__gutterRaf);
      this.__gutterRaf = 0;
    }
    this.__gutterSpot = null;
    if (this.__gutterLine) this.__gutterLine.hidden = true;
    const btn = this.shadowRoot && this.shadowRoot.querySelector("#gutteradd");
    if (btn) btn.hidden = true;
  }
  /**
   * pressing the + must not reach the block underneath (activation, drag)
   */
  _gutterPress(e) {
    e.preventDefault();
    e.stopPropagation();
  }
  /**
   * the +: in a gap, add an empty paragraph there first; then put the
   * cursor in the empty block and open Merlin, the same as typing /
   */
  async _gutterAdd(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const spot = this.__gutterSpot;
    this._gutterHide();
    if (!spot || !this.editMode) return;
    let node = spot.node;
    if (spot.mode === "gap") {
      if (!spot.after || !spot.after.isConnected) return;
      node = globalThis.document.createElement("p");
      spot.after.insertAdjacentElement("afterend", node);
      // let the observer make it editable before it takes the cursor
      await new Promise((resolve) => requestAnimationFrame(resolve));
      this.__gutterCreated = node;
    }
    if (!node || !node.isConnected) return;
    this.__focusLogic(node);
    const rng = globalThis.document.createRange();
    rng.selectNodeContents(node);
    rng.collapse(true);
    const sel = HAXStore.getSelection();
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(rng);
    }
    this._openInlineMerlin(rng);
    if (this.__gutterCreated) {
      // closed with nothing chosen: take back the paragraph the + added,
      // so a + that was only a look leaves the content as it was
      globalThis.addEventListener(
        "super-daemon-close",
        () => {
          setTimeout(() => {
            const made = this.__gutterCreated;
            this.__gutterCreated = null;
            if (made && made.isConnected && this._gutterIsEmpty(made)) {
              if (this.activeNode === made) this.__focusLogic(spot.after);
              made.remove();
            }
          }, 0);
        },
        { once: true },
      );
    }
  }
  /**
   * open Merlin inline at the cursor in an empty block: the / shortcut
   * and the gutter + both come here. Blocks used recently lead the list
   */
  _openInlineMerlin(rng) {
    SuperDaemonInstance.mini = true;
    SuperDaemonInstance.inlineMode = true;
    SuperDaemonInstance.activeRange = rng;
    SuperDaemonInstance.activeSelection = HAXStore.getSelection();
    SuperDaemonInstance.activeNode = rng.commonAncestorContainer;
    const recent = [];
    toJS(HAXStore.recentGizmoList || [])
      .slice()
      .reverse()
      .forEach((gizmo) => {
        if (gizmo && gizmo.tag && !recent.includes(gizmo.tag)) {
          recent.push(gizmo.tag);
        }
      });
    SuperDaemonInstance.priorityPaths = recent
      .slice(0, 5)
      .map((tag) => `HAX/insert/block/${tag}`);
    SuperDaemonInstance.runProgram(
      rng.commonAncestorContainer.textContent.trim(),
      "*",
    );
    SuperDaemonInstance.open();
  }
  // ---------- dragging a block by its grip ----------
  /**
   * the block lifts and follows the pointer. A drop line glides between the
   * places it can land; when the pointer rests, the blocks around that place
   * move apart to show the gap the block would fill. It can land among the
   * page's blocks or in any grid-plate column. On release everything slides
   * into place and the block gets the landing wash. Escape cancels.
   */
  _blockDragStart(e) {
    const node = e.detail && e.detail.node;
    if (!node || !node.parentNode || !this.editMode) return;
    this._blockDrag = {
      node: node,
      x0: e.detail.clientX,
      y0: e.detail.clientY,
      x: e.detail.clientX,
      y: e.detail.clientY,
      dy: 0,
      moved: false,
      raf: 0,
    };
    globalThis.addEventListener("pointermove", this._blockDragMove);
    globalThis.addEventListener("pointerup", this._blockDragEnd);
    globalThis.addEventListener("pointercancel", this._blockDragEnd);
    globalThis.addEventListener("keydown", this._blockDragKey, true);
  }
  /**
   * where a dragged block can land: the page's own blocks, and each column
   * of each grid-plate (not the block's own grid when it is a grid-plate)
   */
  _dragZones(node) {
    const zones = [];
    const pageItems = [...this.children].filter(
      (el) => el !== node && el.tagName !== "PAGE-BREAK",
    );
    zones.push({
      container: this,
      slot: null,
      items: pageItems,
      rects: pageItems.map((el) => el.getBoundingClientRect()),
      box: this.getBoundingClientRect(),
    });
    // collections take blocks too: a gallery its images, a media playlist
    // its players, a play-list any block as a new slide. Their children
    // carry no slot. A node never drops into itself. They are listed last
    // so one inside a grid column wins over the column.
    const lists = [];
    Object.keys(HAX_DRAG_COLLECTIONS).forEach((tag) => {
      const accepts = HAX_DRAG_COLLECTIONS[tag];
      if (accepts && !accepts.includes(node.tagName)) return;
      [...this.querySelectorAll(tag)].forEach((list) => {
        if (list === node || node.contains(list)) return;
        const box = list.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) return;
        const items = [...list.children].filter(
          (el) =>
            el !== node &&
            el.getBoundingClientRect().height > 0 &&
            (!accepts || accepts.includes(el.tagName)),
        );
        lists.push({
          container: list,
          slot: null,
          items: items,
          rects: items.map((el) => el.getBoundingClientRect()),
          box: box,
        });
      });
    });
    if (node.tagName === "GRID-PLATE") return zones.concat(lists);
    [...this.querySelectorAll("grid-plate")].forEach((grid) => {
      if (!grid.shadowRoot || node.contains(grid)) return;
      const cols = (grid.layout || "1-1").split("-").length;
      [...grid.shadowRoot.querySelectorAll(".column")].forEach((col) => {
        const slot = col.getAttribute("data-layout-slotname");
        const n = parseInt((slot || "").replace("col-", ""), 10);
        const box = col.getBoundingClientRect();
        if (!slot || n > cols || box.width < 2) return;
        const items = [...grid.children].filter(
          (el) => el !== node && (el.getAttribute("slot") || "col-1") === slot,
        );
        zones.push({
          container: grid,
          slot: slot,
          items: items,
          rects: items.map((el) => el.getBoundingClientRect()),
          box: box,
        });
      });
    });
    return zones.concat(lists);
  }
  _blockDragMove(e) {
    const d = this._blockDrag;
    if (!d) return;
    d.dy = e.clientY - d.y0;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.moved) {
      if (Math.abs(d.dy) < 4 && Math.abs(e.clientX - d.x0) < 4) return;
      d.moved = true;
      d.start = d.node.getBoundingClientRect();
      // the gap a block leaves or takes: its height plus the space between
      const next = d.node.nextElementSibling;
      const gap = next
        ? Math.max(0, next.getBoundingClientRect().top - d.start.bottom)
        : 0;
      d.size = d.start.height + Math.min(gap, 48);
      d.home = d.node.parentNode;
      d.homeSlot = d.node.getAttribute("slot") || null;
      d.zones = this._dragZones(d.node);
      d.shifts = new Map();
      HAXStore._lockContextPosition = true;
      this.contextMenus.plate.dragging = true;
      this.shadowRoot.querySelector("#topcontext").style.opacity = "0";
      d.line = this._motionBox(d.node, "drop-line");
      d.hole = this._motionBox(d.node, "drop-hole");
      if (d.hole) d.hole.style.opacity = "0";
      if (d.node.animate) {
        d.lift = d.node.animate([this._liftFrame(0)], {
          duration: 0,
          fill: "forwards",
        });
      }
    }
    if (!d.raf) d.raf = requestAnimationFrame(() => this._blockDragFrame());
  }
  _blockDragFrame() {
    const d = this._blockDrag;
    if (!d || !d.moved) return;
    d.raf = 0;
    if (d.lift && d.lift.effect && d.lift.effect.setKeyframes) {
      d.lift.effect.setKeyframes([this._liftFrame(d.dy)]);
    }
    // the innermost zone under the pointer: a grid column wins over the page
    let zone = d.zones[0];
    for (let k = d.zones.length - 1; k > 0; k--) {
      const b = d.zones[k].box;
      if (d.x >= b.left && d.x <= b.right && d.y >= b.top && d.y <= b.bottom) {
        zone = d.zones[k];
        break;
      }
    }
    const center = d.start.top + d.start.height / 2 + d.dy;
    let to = zone.items.length;
    for (let i = 0; i < zone.rects.length; i++) {
      if (center < zone.rects[i].top + zone.rects[i].height / 2) {
        to = i;
        break;
      }
    }
    if (zone !== d.zone || to !== d.to) {
      // moving to another list: close the room right away
      if (d.roomFor && d.roomFor !== zone) this._dragMakeRoom(null);
      d.zone = zone;
      d.to = to;
      // first only the line moves; if the pointer rests, make room
      clearTimeout(d.roomTimer);
      d.roomTimer = setTimeout(() => {
        if (this._blockDrag === d && d.zone === zone && d.to === to) {
          this._dragMakeRoom(zone, to);
        }
      }, 140);
    }
    this._dragPlaceLine(zone, to);
    this._dragGalleryTarget(zone);
  }
  /**
   * an image dragged over the middle half of another image (not one in a
   * gallery: dropping there is already a move into it) targets that image:
   * letting go makes a gallery of the two. Over a target the blocks hold
   * still so it stays under the pointer, the line hides and the dragged
   * image shrinks onto it; near an image's top or bottom edge it is a move.
   */
  _dragGalleryTarget(zone) {
    const d = this._blockDrag;
    if (!d) return;
    let target = null;
    if (this._isLooseImage(d.node)) {
      zone.items.forEach((el) => {
        if (target || !this._isLooseImage(el)) return;
        const r = el.getBoundingClientRect();
        if (
          d.x >= r.left &&
          d.x <= r.right &&
          d.y >= r.top + r.height * 0.25 &&
          d.y <= r.top + r.height * 0.75
        ) {
          target = el;
        }
      });
    }
    if (target) clearTimeout(d.roomTimer);
    if (target !== d.galleryTarget) {
      if (d.galleryBox) d.galleryBox.remove();
      d.galleryBox = null;
      d.galleryTarget = target;
      if (target) {
        d.galleryBox = this._motionBox(target, "gallery-target");
        if (d.galleryBox) {
          const label = globalThis.document.createElement("span");
          const icon = globalThis.document.createElement("simple-icon-lite");
          icon.setAttribute("icon", "image:photo-library");
          icon.setAttribute("aria-hidden", "true");
          label.appendChild(icon);
          label.appendChild(
            globalThis.document.createTextNode(this.t.makeAGallery),
          );
          d.galleryBox.appendChild(label);
        }
      }
    }
    if (d.galleryBox && target) {
      // the box sits on the target where it shows now; the label rides
      // just above the pointer
      const host = this.getBoundingClientRect(),
        r = target.getBoundingClientRect();
      d.galleryBox.style.left = `${r.left - host.left - 6}px`;
      d.galleryBox.style.top = `${r.top - host.top - 6}px`;
      d.galleryBox.style.height = `${r.height + 12}px`;
      const label = d.galleryBox.firstElementChild;
      if (label) {
        const top = Math.max(8, Math.min(r.height - 56, d.y - r.top - 64));
        label.style.marginTop = `${Math.round(top)}px`;
      }
    }
    if (d.lift && d.lift.effect && d.lift.effect.setKeyframes) {
      const frame = this._liftFrame(d.dy);
      if (target) {
        frame.transform = `translate3d(0, ${d.dy}px, 0) scale(0.35)`;
        frame.transformOrigin = "50% 0";
        frame.opacity = 0.9;
        frame.zIndex = 4;
      }
      d.lift.effect.setKeyframes([frame]);
    }
    if (d.line) d.line.style.opacity = target ? "0" : "";
    if (d.hole && target) d.hole.style.opacity = "0";
  }
  /** an image block that is not in a gallery */
  _isLooseImage(el) {
    return (
      !!el &&
      el.tagName !== "IMAGE-GALLERY" &&
      HAXStore._isImageElement(el) &&
      !(el.parentNode && el.parentNode.tagName === "IMAGE-GALLERY")
    );
  }
  /**
   * wrap images in a new image-gallery where the first of them is (its
   * column too, in a grid); the gallery becomes the active block unless
   * focus names another
   */
  async haxMakeImageGallery(images, focus) {
    const list = (images || []).filter((el) => el && el.parentNode);
    if (!list.length) return null;
    const first = list[0];
    const gallery = globalThis.document.createElement("image-gallery");
    if (first.getAttribute("slot")) {
      gallery.setAttribute("slot", first.getAttribute("slot"));
    }
    first.parentNode.insertBefore(gallery, first);
    list.forEach((img) => {
      img.removeAttribute("slot");
      gallery.appendChild(img);
    });
    await this.__applyNodeEditableStateWhenReady(gallery, this.editMode);
    // its images are editable right away, without selecting it first
    await HAXStore.runHook(gallery, "editModeChanged", [this.editMode]);
    const active = focus || gallery;
    HAXStore.activeNode = active;
    this._motionLand(gallery);
    this.scrollHere(gallery);
    this.positionContextMenus(active);
    return gallery;
  }
  /**
   * put a gallery's images back on the page as blocks, in order, where the
   * gallery was (its column too, in a grid); the first becomes active
   */
  async haxSplitImageGallery(gallery) {
    if (!gallery || !gallery.parentNode) return [];
    const parent = gallery.parentNode,
      slot = gallery.getAttribute("slot");
    const images = [...gallery.children];
    images.forEach((img) => {
      if (slot) {
        img.setAttribute("slot", slot);
      } else {
        img.removeAttribute("slot");
      }
      parent.insertBefore(img, gallery);
    });
    gallery.remove();
    for (const img of images) {
      await this.__applyNodeEditableStateWhenReady(img, this.editMode);
    }
    if (images.length) {
      HAXStore.activeNode = images[0];
      images.forEach((img) => this._motionLand(img));
      this.positionContextMenus(images[0]);
    }
    return images;
  }
  /**
   * the drop line sits in the gap the block would land in (or at the top of
   * an empty column)
   */
  _dragPlaceLine(zone, to) {
    const d = this._blockDrag;
    if (!d || !d.line) return;
    const host = this.getBoundingClientRect();
    const open = d.roomFor === zone && d.roomTo === to;
    let left, width, y;
    if (!zone.rects.length) {
      left = zone.box.left + 8;
      width = zone.box.width - 16;
      y = zone.box.top + 8;
    } else {
      const ref = zone.rects[Math.min(to, zone.rects.length - 1)];
      const shift =
        d.shifts.get(zone.items[Math.min(to, zone.items.length - 1)]) || 0;
      left = ref.left;
      width = ref.width;
      if (to < zone.rects.length) {
        // in the opened gap, or just above the block it would go before
        y = open ? ref.top + shift - d.size : ref.top + shift - 9;
      } else {
        y = ref.bottom + shift + 7;
      }
    }
    d.line.style.left = `${left - host.left}px`;
    d.line.style.width = `${width}px`;
    d.line.style.height = "3px";
    d.line.style.transform = `translateY(${Math.round(y - host.top) - parseFloat(d.line.style.top)}px)`;
    if (d.hole) {
      d.hole.style.opacity = open ? "1" : "0";
      if (open) {
        d.hole.style.left = `${left - host.left}px`;
        d.hole.style.width = `${width}px`;
        d.hole.style.height = `${Math.max(8, d.start.height)}px`;
        d.hole.style.transform = `translateY(${Math.round(y + 2 - host.top) - parseFloat(d.hole.style.top)}px)`;
      }
    }
  }
  /**
   * move blocks apart to show where the block would go. In its own list the
   * blocks after its old place close up and the blocks from the new place on
   * move down by its height. In a grid column the column's blocks from the
   * new place move down, and if that runs past the grid, the page below the
   * grid moves down too. Transform only; nothing is written to content.
   */
  _dragMakeRoom(zone, to) {
    const d = this._blockDrag;
    if (!d) return;
    const want = new Map();
    if (zone) {
      const add = (el, px) => want.set(el, (want.get(el) || 0) + px);
      const home = d.zones.find(
        (z) => z.container === d.home && z.slot === d.homeSlot,
      );
      if (home === zone) {
        const fromIndex = home.items.findIndex(
          (el, i) => home.rects[i].top > d.start.top - 1,
        );
        const from = fromIndex === -1 ? home.items.length : fromIndex;
        home.items.forEach((el, i) => {
          if (i >= from) add(el, -d.size);
        });
      }
      zone.items.forEach((el, i) => {
        if (i >= to) add(el, d.size);
      });
      const page = d.zones[0];
      if (home !== zone && zone !== page) {
        const last = zone.rects.length
          ? zone.rects[zone.rects.length - 1].bottom
          : zone.box.top;
        const over = Math.round(last + d.size - zone.box.bottom);
        const at = page.items.indexOf(zone.container);
        if (over > 0 && at > -1) {
          page.items.forEach((el, i) => {
            if (i > at) add(el, over);
          });
        }
      }
    }
    new Set([...d.shifts.keys(), ...want.keys()]).forEach((el) => {
      const shift = want.get(el) || 0;
      const was = d.shifts.get(el) || 0;
      if (was === shift) return;
      d.shifts.set(el, shift);
      if (!el.animate || this._reducedMotion) return;
      const prev = d.shiftAnims && d.shiftAnims.get(el);
      if (prev) prev.cancel();
      const anim = el.animate(
        [
          { transform: `translate3d(0, ${was}px, 0)` },
          { transform: `translate3d(0, ${shift}px, 0)` },
        ],
        { duration: 160, easing: HAX_MOTION_EASE, fill: "forwards" },
      );
      if (!d.shiftAnims) d.shiftAnims = new Map();
      d.shiftAnims.set(el, anim);
    });
    d.roomFor = zone;
    d.roomTo = zone ? to : null;
    if (d.zone) this._dragPlaceLine(d.zone, d.to);
  }
  _liftFrame(dy) {
    return {
      transform: `translate3d(0, ${dy}px, 0) scale(1.01)`,
      boxShadow: "var(--hax-ui-shadow-popover)",
      outline: "2px solid var(--hax-ui-drop)",
      opacity: 0.94,
      zIndex: 2,
    };
  }
  _blockDragKey(e) {
    if (e.key === "Escape" && this._blockDrag) {
      e.preventDefault();
      e.stopPropagation();
      this._blockDrag.cancel = true;
      this._blockDragEnd();
    }
  }
  _blockDragEnd() {
    globalThis.removeEventListener("pointermove", this._blockDragMove);
    globalThis.removeEventListener("pointerup", this._blockDragEnd);
    globalThis.removeEventListener("pointercancel", this._blockDragEnd);
    globalThis.removeEventListener("keydown", this._blockDragKey, true);
    const d = this._blockDrag;
    this._blockDrag = null;
    if (!d) return;
    cancelAnimationFrame(d.raf);
    clearTimeout(d.roomTimer);
    if (!d.moved) return;
    if (d.line) d.line.remove();
    if (d.hole) d.hole.remove();
    if (d.galleryBox) d.galleryBox.remove();
    // let go over an image: land right after it, then wrap the two
    const galleryTarget = d.cancel ? null : d.galleryTarget;
    if (galleryTarget) {
      d.zone = d.zones.find((z) => z.items.includes(galleryTarget)) || d.zone;
      d.to = d.zone.items.indexOf(galleryTarget) + 1;
    }
    const node = d.node,
      zone = d.zone || d.zones[0],
      to = typeof d.to === "number" ? d.to : -1;
    const before = to >= 0 && to < zone.items.length ? zone.items[to] : null;
    const sameSpot =
      zone.container === d.home &&
      zone.slot === d.homeSlot &&
      (before === node.nextElementSibling ||
        (!before && !node.nextElementSibling));
    const noop = d.cancel || to < 0 || sameSpot;
    // measure everything while it still shows the drag (lifted block, the
    // opened gap), then move the block and let it all slide into place
    const rects = this._motionCapture(this);
    [d.home, zone.container].forEach((c) => {
      if (c && c !== this) {
        this._motionCapture(c).forEach((r, el) => rects.set(el, r));
      }
    });
    if (d.shiftAnims) d.shiftAnims.forEach((a) => a.cancel());
    if (d.lift) d.lift.cancel();
    if (!noop) {
      if (zone.slot) {
        node.setAttribute("slot", zone.slot);
      } else if (
        zone.container === this ||
        HAX_DRAG_COLLECTIONS[zone.container.tagName.toLowerCase()] !== undefined
      ) {
        node.removeAttribute("slot");
      }
      if (before) {
        zone.container.insertBefore(node, before);
      } else if (zone.container === this) {
        // after the last block of the page, but keep page-break rules: a
        // block never goes in front of the first page-break
        this.appendChild(node);
      } else {
        zone.container.appendChild(node);
      }
      if (zone.container.tagName === "GRID-PLATE" && this.sortGridSlots) {
        this.sortGridSlots(zone.container);
      }
    }
    this._motionPlay(rects, 260);
    if (!noop) this._motionLand(node);
    HAXStore._lockContextPosition = false;
    this.contextMenus.plate.dragging = false;
    this.shadowRoot.querySelector("#topcontext").style.opacity = "";
    HAXStore.activeNode = node;
    this.positionContextMenus(node);
    if (galleryTarget && node.parentNode) {
      this.haxMakeImageGallery([galleryTarget, node]);
    }
  }
  /**
   * set a grid-plate layout for the active block: change the layout of the
   * grid it is in, or wrap it in a new one (the block lands in column 1)
   */
  async haxSetGridLayout(node, layout) {
    if (!node || !layout || node.tagName === "PAGE-BREAK") return;
    let grid =
      node.tagName === "GRID-PLATE"
        ? node
        : node.parentNode && node.parentNode.tagName === "GRID-PLATE"
          ? node.parentNode
          : null;
    const cols = layout.split("-").length;
    if (grid) {
      // blocks in columns that go away join the last remaining column
      [...grid.children].forEach((child) => {
        const n = parseInt(
          (child.getAttribute("slot") || "col-1").replace("col-", ""),
          10,
        );
        if (n > cols) child.setAttribute("slot", `col-${cols}`);
      });
      grid.layout = layout;
      this.sortGridSlots(grid);
    } else {
      grid = globalThis.document.createElement("grid-plate");
      grid.layout = layout;
      if (node.getAttribute("slot")) {
        grid.setAttribute("slot", node.getAttribute("slot"));
      }
      node.parentNode.insertBefore(grid, node);
      node.setAttribute("slot", "col-1");
      grid.appendChild(node);
      await this.__applyNodeEditableStateWhenReady(grid, this.editMode);
    }
    HAXStore.activeNode = node;
    this._motionLand(grid);
    this.positionContextMenus(node);
  }
  /**
   * LitElement life cycle - ready
   */
  firstUpdated(changedProperties) {
    this.dispatchEvent(
      new CustomEvent("hax-register-body", {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: this,
      }),
    );
    // try to normalize paragraph insert on enter
    try {
      globalThis.document.execCommand("enableObjectResizing", false, false);
      globalThis.document.execCommand("defaultParagraphSeparator", false, "p");
    } catch (e) {
      console.warn(e);
    }
    this.contextMenus = {
      text: this.shadowRoot.querySelector("#textcontextmenu"),
      plate: this.shadowRoot.querySelector("#platecontextmenu"),
      parent: this.shadowRoot.querySelector("#topcontext"),
    };
    // track and store range on mouse up. this helps w/ Safari focus selection
    // issues as well as any "tap" event from a phone knowing what text
    // WAS selected prior to an operation that might lose focus / selection
    // during the workflow like replacing an element in context / inline
    this.shadowRoot.querySelector("slot").addEventListener("mouseup", (_e) => {
      if (this.editMode) {
        setTimeout(() => {
          const tmp = HAXStore.getSelection();
          HAXStore._tmpSelection = tmp;
          HAXStore.haxSelectedText = tmp.toString();
          try {
            const range = HAXStore.getRange();
            if (range.cloneRange) {
              HAXStore._tmpRange = range.cloneRange();
            }
          } catch (e) {
            console.warn(e);
          }
        }, 10);
      }
    });
    // in case we miss this on the initial setup. possible in auto opening environments.
    // defer to avoid scheduling an update during the current firstUpdated cycle
    const initialEditMode = HAXStore.editMode;
    Promise.resolve().then(() => {
      this.editMode = initialEditMode;
    });
    // ensure this resets every append
    this.__tabTrap = false;
    this.ready = true;
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
  }
  /**
   * The empty-paragraph placeholder is drawn by CSS (::before content),
   * which cannot read this.t, so pass the translated text in through a
   * custom property that inherits into the slotted paragraphs.
   */
  _applyQuickActionsText() {
    const text = this.t && this.t.typeForQuickActions;
    if (typeof text !== "string" || text === "") {
      this.style.removeProperty("--hax-body-quick-actions-text");
      return;
    }
    // Security: the value is always emitted as one quoted CSS string;
    // backslashes, quotes and line breaks are escaped so translated text
    // can not close the string or add other declarations.
    const escaped = text
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/[\r\n\f]/g, "\\a ");
    this.style.setProperty("--hax-body-quick-actions-text", `"${escaped}"`);
  }
  /**
   * LitElement life cycle - properties changed callback
   */
  async updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach(async (oldValue, propName) => {
      if (propName === "t") {
        this._applyQuickActionsText();
      }
      if (propName === "editMode") {
        // Tab indents while editing and Escape, then Tab, leaves; say so
        // when editing starts (WCAG 2.1.2 asks that the way out is told)
        this.__editingHint = this.editMode ? this.t.leaveEditingHint : "";
      }
      if (propName == "editMode" && oldValue !== undefined) {
        // microtask delay to allow store to establish child nodes appropriately
        setTimeout(async () => {
          this.__ignoreActive = true;
          this._contentState.setState("editModeTransitioning", true);
          await this._editModeChanged(this[propName], oldValue);
          // Wait for content to be stable before clearing ignore flag
          await this._contentState.waitForStable();
          // Additional frame to ensure rendering completes after all states clear
          await new Promise((resolve) => requestAnimationFrame(resolve));
          this.__ignoreActive = false;
          this._contentState.setState("editModeTransitioning", false);
        }, 0);
      }
      if (propName == "_useristyping" && this[propName]) {
        this.hideContextMenus();
      }
      if (propName == "activeNode" && this.ready && oldValue !== undefined) {
        await this._activeNodeChanged(this[propName], oldValue);
      }
    });
  }

  // we were told node was locked or unlocked, toggle to ensure we rerender
  // since it's an attribute setting
  _toggleNodeLocking(e) {
    if (!e.detail.lock) {
      this.contextMenus.plate.disableDuplicate = false;
      this.contextMenus.plate.disableOps = false;
      this.contextMenus.plate.disableItemOps = false;
      this.contextMenus.plate.canMoveElement = this.canMoveElement;
      e.detail.node.setAttribute("contenteditable", true);
      this.setAttribute("contenteditable", true);
    } else {
      this.contextMenus.plate.disableDuplicate = true;
      this.contextMenus.plate.disableOps = true;
      this.contextMenus.plate.disableItemOps = true;
      this.contextMenus.plate.canMoveElement = false;
      e.detail.node.removeAttribute("contenteditable");
      this.removeAttribute("contenteditable");
    }
    // if this is the currently active node, immediately restore or
    // update the context menus so text operations reflect the new state
    if (e.detail.node === this.activeNode) {
      this.positionContextMenus(this.activeNode);
      this._keepContextVisible();
    }
    this.requestUpdate();
  }
  /**
   * Keep the context menu visible if needed
   */
  _keepContextVisible(_e = null) {
    if (this.editMode) {
      clearTimeout(this.__contextVisibleLock);
      this.__contextVisibleLock = setTimeout(() => {
        // see if the text context menu is visible
        let el = false;
        if (this.contextMenus.plate.classList.contains("hax-context-visible")) {
          el = this.contextMenus.plate;
        }
        // if we see it, ensure we don't have the pin
        if (el) {
          this.positionContextMenus();
        }
      }, 100);
    }
  }
  /**
   * Determine if keyboard focus is currently outside the editable hax-body
   * context (e.g. in the hax-tray settings form, a modal, or the document
   * body). Shared by keydown/keyup handlers so shortcuts scoped to body
   * editing never fire while the user is interacting with tray form fields.
   */
  _isFocusOutsideEditingContext() {
    const activeEl = globalThis.document.activeElement;
    const inModal =
      activeEl &&
      (activeEl.tagName === "SIMPLE-MODAL" ||
        activeEl.closest("simple-modal") ||
        (globalThis.SimpleModal &&
          globalThis.SimpleModal.instance &&
          globalThis.SimpleModal.instance.opened));
    return (
      !activeEl ||
      activeEl.tagName === "HAX-TRAY" ||
      activeEl.tagName === "BODY" ||
      activeEl.tagName === "RICH-TEXT-EDITOR-PROMPT" ||
      activeEl.tagName === "SIMPLE-MODAL" ||
      activeEl.closest("hax-tray") ||
      !!inModal
    );
  }
  /**
   * Show / hide the keyboard focus ring on the editing area. The ring is a
   * private host attribute (never serialized: haxToContent reads children)
   * because :focus-visible always matches a contenteditable host, mouse
   * focus included.
   */
  __setKeyboardFocusRing(show) {
    if (show && this.editMode) {
      this.setAttribute("data-hax-keyboard-focus", "");
    } else if (this.hasAttribute("data-hax-keyboard-focus")) {
      this.removeAttribute("data-hax-keyboard-focus");
    }
  }
  /**
   * True when keyboard focus is inside this body's editable content: the
   * key event came from this hax-body itself or from a block in its light
   * DOM (including a block's own shadow DOM, such as a field in a HAX
   * element). Focus elsewhere on the page, or in hax-body's own UI (the
   * context menus and text toolbar live in its shadow root), is outside
   * the editing area, so those keys are not the editor's to take.
   */
  _isFocusInEditableContent(e) {
    let chain = [];
    if (e && typeof e.composedPath === "function") {
      chain = e.composedPath();
    }
    if (chain.length === 0) {
      // no event path: walk out from the element that holds focus
      let active = globalThis.document.activeElement;
      while (active && active.shadowRoot && active.shadowRoot.activeElement) {
        active = active.shadowRoot.activeElement;
      }
      while (active) {
        chain.push(active);
        // a shadow root has no parentNode: step out to its host
        active = active.parentNode || active.host || null;
      }
    }
    for (let i = 0; i < chain.length; i++) {
      const node = chain[i];
      if (node === this) {
        return true;
      }
      if (node === this.shadowRoot) {
        return false;
      }
      if (node && node.nodeType === 1 && node.parentNode === this) {
        // Page details is a control in the body, not text: its keys are its
        // own, Tab included
        return node.localName !== "page-break";
      }
    }
    return false;
  }
  _onKeyUp(e) {
    if (
      ["ArrowUp", "ArrowDown"].includes(e.key) &&
      this.activeNode &&
      HAXStore.isTextElement(this.activeNode) &&
      !SuperDaemonInstance.opened &&
      !this._isFocusOutsideEditingContext()
    ) {
      let key = e.key;
      const keyboardInsertScroll = this.__keyboardInsertScrollSettings();
      this[`timesClicked${key}`]++;
      if (
        this[`timesClicked${key}`] >= 2 &&
        this.activeNode === this.prevKeyActiveNode
      ) {
        if (key === "ArrowUp") {
          // implies we're at the top of the body
          if (
            this.activeNode.previousElementSibling &&
            this.activeNode.previousElementSibling.tagName === "PAGE-BREAK"
          ) {
            this.haxInsert(
              "p",
              "",
              {},
              this.activeNode.previousElementSibling,
              false,
              keyboardInsertScroll,
            );
          } else if (
            this.activeNode.parentNode !== this &&
            this.activeNode.parentNode.previousElementSibling &&
            this.activeNode.parentNode.previousElementSibling.tagName ===
              "PAGE-BREAK"
          ) {
            this.haxInsert(
              "p",
              "",
              {},
              this.activeNode.parentNode.previousElementSibling,
              false,
              keyboardInsertScroll,
            );
            // would imply top of document, shouldn't be possible
          } else if (
            !this.activeNode.previousElementSibling &&
            this.activeNode.parentNode === this &&
            this.activeNode.tagName !== "PAGE-BREAK"
          ) {
            let p = globalThis.document.createElement("p");
            this.insertBefore(p, this.activeNode);
            this.__applyNodeEditableStateWhenReady(p, this.editMode);
            this.__focusLogic(p);
            this.scrollHere(p, keyboardInsertScroll);
          }
        } else {
          // explicitly insert below so double-tap-down never lands
          // above active due to leftover drag-and-drop state
          this.__addAbove = false;
          if (
            !this.activeNode.nextElementSibling &&
            this.children[this.children.length - 1] === this.activeNode
          ) {
            this.haxInsert(
              "p",
              "",
              {},
              this.activeNode,
              false,
              keyboardInsertScroll,
            );
          } else if (
            this.activeNode.parentNode &&
            this.activeNode.parentNode !== this &&
            !this.activeNode.parentNode.nextElementSibling &&
            this.children[this.children.length - 1] ===
              this.activeNode.parentNode
          ) {
            this.haxInsert(
              "p",
              "",
              {},
              this.activeNode.parentNode,
              false,
              keyboardInsertScroll,
            );
          }
          this[`timesClicked${key}`] = 0;
          this.prevKeyActiveNode = null;
        }
      } else {
        // store previous reference to ensure we stay in same context between key presses
        this.prevKeyActiveNode = this.activeNode;
      }
      setTimeout(() => {
        this[`timesClicked${key}`] = 0;
        this.prevKeyActiveNode = null;
      }, 200);
    }
  }

  /**
   * The block a "/" typed at the caret belongs to: the active node, or
   * the list item the caret is in when the active node is a list.
   */
  _slashTarget(rng) {
    let slashTarget = this.activeNode;
    if (
      slashTarget &&
      (slashTarget.tagName === "UL" || slashTarget.tagName === "OL")
    ) {
      const containers = rng
        ? [rng.commonAncestorContainer, rng.startContainer, rng.endContainer]
        : [];
      for (let i = 0; i < containers.length; i++) {
        let container = containers[i];
        if (container && container.nodeType === Node.TEXT_NODE) {
          container = container.parentElement;
        }
        const li =
          container && container.closest ? container.closest("li") : null;
        if (li) {
          slashTarget = li;
          break;
        }
      }
    }
    return slashTarget;
  }
  /**
   * "/" in an empty block opens the commands, also where there is no key
   * to read. An on-screen keyboard (phones, tablets) sends keydown with no
   * key name, so _onKeyDown never sees the "/"; it arrives here as text
   * already typed into the block. When the block holds nothing but that
   * slash it is taken back out and the commands open, the same as on a
   * keyboard, where keydown handles it and no input follows.
   */
  _onSlashInput(e) {
    if (
      e.data !== "/" ||
      !["insertText", "insertCompositionText"].includes(e.inputType) ||
      !this.editMode ||
      !this.getAttribute("contenteditable") ||
      this._isFocusOutsideEditingContext() ||
      SuperDaemonInstance.opened
    ) {
      return;
    }
    const slashTarget = this._slashTarget(HAXStore.getRange());
    if (
      !slashTarget ||
      !slashTarget.tagName ||
      !(HAXStore.isTextElement(slashTarget) || slashTarget.tagName === "LI") ||
      !this.contains(slashTarget)
    ) {
      return;
    }
    const text = String(slashTarget.textContent || "")
      .replaceAll(/[\u200b\n\r]/g, "")
      .replaceAll(/\u00a0/g, " ")
      .trim();
    const onlyText = Array.from(slashTarget.childNodes).every(
      (child) =>
        child.nodeType !== globalThis.Node.ELEMENT_NODE ||
        child.tagName === "BR",
    );
    if (text !== "/" || !onlyText) {
      return;
    }
    slashTarget.textContent = "";
    const rng = globalThis.document.createRange();
    rng.selectNodeContents(slashTarget);
    rng.collapse(true);
    const sel = HAXStore.getSelection();
    if (sel && sel.removeAllRanges) {
      sel.removeAllRanges();
      sel.addRange(rng);
    }
    this.__isEffectivelyEmptyTextBlock(slashTarget);
    this._openInlineMerlin(rng);
  }

  _onKeyDown(e) {
    // make sure we don't have an open drawer, and editing, and we are not focused on tray
    // Also bail out if any modal is currently open so keyboard shortcuts don't
    // fire behind confirmation dialogs.
    if (
      this.editMode &&
      !this._isFocusOutsideEditingContext() &&
      !SuperDaemonInstance.opened
    ) {
      if (this.getAttribute("contenteditable")) {
        this.__dropActiveVisible();
        this.__manageFakeEndCap(false);
        let sel = HAXStore.getSelection();
        // Escape arms "Escape, then Tab"; any other key (bar the Shift of
        // Shift+Tab) disarms it
        if (!["Escape", "Tab", "Shift"].includes(e.key)) {
          this.__escapeThenTab = false;
        }
        // Enter and the arrow keys pressed in a field outside this body's
        // editing area (a select in a region's settings, a form elsewhere on
        // the page) are that field's: acting on them here added paragraphs
        // and moved the active node out of the body
        const fieldKey = [
          "Enter",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.key);
        if (
          sel.anchorNode != null &&
          fieldKey &&
          !this._isFocusInEditableContent(e)
        ) {
          return;
        }
        if (sel.anchorNode != null) {
          switch (e.key) {
            case "K":
            case "k":
              // the caret is in a block but this body holds the focus, so
              // the toolbar's own listener on the block never hears the key
              if (
                (e.ctrlKey || e.metaKey) &&
                !e.defaultPrevented &&
                this.contextMenus.text &&
                this.contextMenus.text.usesBubble &&
                this._isFocusInEditableContent(e)
              ) {
                // typing hides the menus; the link field needs to be on
                // screen before it can take focus
                this.revealMenuIfHidden();
                this._showContextMenu(this.contextMenus.text);
                this.contextMenus.text._handleShortcutKeys(e);
              }
              break;
            case "A":
            case "a":
              // select all stays inside the text block being edited. The
              // browser's own select all takes every block on the page, the
              // page-break included, and typing over that either does
              // nothing or replaces the whole page.
              if (
                (e.ctrlKey || e.metaKey) &&
                !e.altKey &&
                this.activeNode &&
                HAXStore.isTextElement(this.activeNode) &&
                this._isFocusInEditableContent(e)
              ) {
                e.preventDefault();
                const blockRange = globalThis.document.createRange();
                blockRange.selectNodeContents(this.activeNode);
                sel.removeAllRanges();
                sel.addRange(blockRange);
              }
              break;
            case "Z":
            case "z":
              // trab for undo / redo
              if (e.ctrlKey) {
                if (e.shiftKey) {
                  this.redo();
                } else {
                  this.undo();
                }
                if (e.detail.keyboardEvent) {
                  e.detail.keyboardEvent.preventDefault();
                  e.detail.keyboardEvent.stopPropagation();
                  e.detail.keyboardEvent.stopImmediatePropagation();
                }
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
              }
              break;
            case "Tab":
              // Tab / Shift+Tab indent only while keyboard focus is in the
              // editable content. Focus anywhere else (a button before the
              // tray, a field elsewhere on the page) keeps normal browser
              // focus movement even though a text block still holds the
              // selection. Escape, then Tab leaves the editing area.
              if (this.__escapeThenTab || !this._isFocusInEditableContent(e)) {
                this.__escapeThenTab = false;
                break;
              }
              this._useristyping = true;
              if (HAXStore.isTextElement(this.activeNode)) {
                if (e.detail.keyboardEvent) {
                  e.detail.keyboardEvent.preventDefault();
                  e.detail.keyboardEvent.stopPropagation();
                  e.detail.keyboardEvent.stopImmediatePropagation();
                }
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                if (e.shiftKey) {
                  this._tabBackKeyPressed();
                } else {
                  this._tabKeyPressed();
                }
              }
              break;
            case "Enter": {
              this._useristyping = true;
              let handledEnter = false;
              if (this.activeNode) {
                this.__slot = this.activeNode.getAttribute("slot");
              }

              // Handle empty list item exit: prevent browser from creating bare <p>
              let rangeEnter = HAXStore.getRange();
              let currentLi = null;
              if (rangeEnter) {
                let container = rangeEnter.commonAncestorContainer;
                if (container && container.nodeType === Node.TEXT_NODE) {
                  container = container.parentElement;
                }
                if (container && container.closest) {
                  currentLi = container.closest("li");
                }
                // Fallback: if commonAncestorContainer is the list itself, try startContainer
                if (!currentLi && rangeEnter.startContainer) {
                  let startContainer = rangeEnter.startContainer;
                  if (
                    startContainer &&
                    startContainer.nodeType === Node.TEXT_NODE
                  ) {
                    startContainer = startContainer.parentElement;
                  }
                  if (startContainer && startContainer.closest) {
                    currentLi = startContainer.closest("li");
                  }
                }
                // Fallback: try endContainer
                if (!currentLi && rangeEnter.endContainer) {
                  let endContainer = rangeEnter.endContainer;
                  if (
                    endContainer &&
                    endContainer.nodeType === Node.TEXT_NODE
                  ) {
                    endContainer = endContainer.parentElement;
                  }
                  if (endContainer && endContainer.closest) {
                    currentLi = endContainer.closest("li");
                  }
                }
              }
              if (currentLi && this.__isEffectivelyEmptyTextBlock(currentLi)) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                handledEnter = true;

                const keyboardInsertScroll =
                  this.__keyboardInsertScrollSettings();
                let list = currentLi.parentElement;
                let parentList = list.parentElement;
                let isNestedInLi = parentList && parentList.tagName === "LI";
                let isNestedInList =
                  parentList &&
                  (parentList.tagName === "UL" || parentList.tagName === "OL");

                if (isNestedInLi || isNestedInList) {
                  let targetList;
                  let insertAfter;
                  if (isNestedInLi) {
                    targetList = parentList.parentElement;
                    insertAfter = parentList;
                  } else {
                    targetList = parentList;
                    insertAfter = list;
                  }
                  if (
                    targetList &&
                    (targetList.tagName === "UL" || targetList.tagName === "OL")
                  ) {
                    // Remove the empty <li> from the nested list
                    currentLi.remove();
                    // Remove the nested list if it's now empty
                    if (list.children.length === 0) {
                      list.remove();
                    }
                    // Create a new <li> in the target list
                    let newLi = globalThis.document.createElement("li");
                    targetList.insertBefore(
                      newLi,
                      insertAfter.nextElementSibling,
                    );
                    // Ensure HAX state is applied immediately
                    newLi.setAttribute("contenteditable", "true");
                    newLi.setAttribute("data-hax-ray", "li");
                    newLi.setAttribute("data-hax-layout", "true");
                    this.__isEffectivelyEmptyTextBlock(newLi);
                    this.__applyNodeEditableStateWhenReady(
                      newLi,
                      this.editMode,
                    );
                    // Focus and position cursor
                    this.__focusLogic(newLi);
                    HAXStore._positionCursorInNode(newLi, 0);
                    this.scrollHere(newLi, keyboardInsertScroll);
                  }
                } else {
                  // Find the outermost list to place <p> after it
                  let outermostList = list;
                  let ancestor = list.parentElement;
                  while (ancestor) {
                    if (
                      ancestor.tagName === "UL" ||
                      ancestor.tagName === "OL"
                    ) {
                      outermostList = ancestor;
                    } else if (ancestor.tagName !== "LI") {
                      break;
                    }
                    ancestor = ancestor.parentElement;
                  }
                  // Top-level list: create a <p> after the outermost list
                  let p = globalThis.document.createElement("p");
                  if (outermostList.getAttribute("slot")) {
                    p.setAttribute("slot", outermostList.getAttribute("slot"));
                  }
                  outermostList.parentNode.insertBefore(
                    p,
                    outermostList.nextElementSibling,
                  );
                  // Ensure HAX state is applied immediately
                  p.setAttribute("contenteditable", "true");
                  p.setAttribute("data-hax-ray", "p");
                  p.setAttribute("data-hax-layout", "true");
                  this.__isEffectivelyEmptyTextBlock(p);
                  this.__applyNodeEditableStateWhenReady(p, this.editMode);
                  // Focus and position cursor
                  this.__focusLogic(p);
                  HAXStore._positionCursorInNode(p, 0);
                  this.scrollHere(p, keyboardInsertScroll);
                  // Remove the empty <li>
                  currentLi.remove();
                  // Remove the list if it's now empty
                  if (list.children.length === 0) {
                    list.remove();
                  }
                }
              }

              // Handle definition list (DL/DT/DD) keyboard behavior
              if (
                !handledEnter &&
                this.activeNode &&
                this.activeNode.tagName === "DT"
              ) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                handledEnter = true;
                const keyboardInsertScroll =
                  this.__keyboardInsertScrollSettings();
                // Check if there's already a DD following this DT
                let nextSibling = this.activeNode.nextElementSibling;
                if (nextSibling && nextSibling.tagName === "DD") {
                  // Jump to the existing DD
                  HAXStore.activeNode = nextSibling;
                  nextSibling.focus();
                  this.scrollHere(nextSibling, keyboardInsertScroll);
                } else {
                  // Create a new DD element after the DT
                  let dd = globalThis.document.createElement("dd");
                  dd.innerHTML = "&nbsp;\n";
                  this.activeNode.parentNode.insertBefore(
                    dd,
                    this.activeNode.nextSibling,
                  );
                  HAXStore.activeNode = dd;
                  dd.focus();
                  // Position cursor at start of DD
                  HAXStore._positionCursorInNode(dd, 0);
                  this.scrollHere(dd, keyboardInsertScroll);
                }
              } else if (
                !handledEnter &&
                this.activeNode &&
                this.activeNode.tagName === "DD"
              ) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                handledEnter = true;
                const keyboardInsertScroll =
                  this.__keyboardInsertScrollSettings();
                // Create a new DT + DD pair after the current DD
                let dt = globalThis.document.createElement("dt");
                let dd = globalThis.document.createElement("dd");
                dt.innerHTML = "&nbsp;\n";
                dd.innerHTML = "&nbsp;\n";

                // Insert DT and DD after the current DD
                this.activeNode.parentNode.insertBefore(
                  dt,
                  this.activeNode.nextSibling,
                );
                this.activeNode.parentNode.insertBefore(dd, dt.nextSibling);

                // Make the new DT active
                HAXStore.activeNode = dt;
                dt.focus();
                // Position cursor at start of DT
                HAXStore._positionCursorInNode(dt, 0);
                this.scrollHere(dt, keyboardInsertScroll);
              }
              setTimeout(() => {
                this.__syncDataHaxEmpty(this.activeNode);
              }, 0);

              if (
                this.activeNode &&
                this.activeNode.tagName === "P" &&
                ["1", "#", "`", ">", "-"].includes(
                  this._normalizeKeyboardShortcutGuess(this.activeNode)[0],
                )
              ) {
                // ensure the "whitespace character" has been replaced w/ a normal space
                const guess = this._normalizeKeyboardShortcutGuess(
                  this.activeNode,
                );
                // ensures that the user has done a matching action and a " " spacebar to ensure they
                // are ready to commit the action
                this.keyboardShortCutProcess(guess);
              }
              // keyboard-based insertion of a new paragraph should not
              // rely on browser placeholder BR behavior
              if (
                !handledEnter &&
                this.__isKeyboardParagraphInsertTarget(this.activeNode)
              ) {
                handledEnter = this.__handleEnterKeyForTextBlock(
                  this.activeNode,
                  e,
                );
              }
              break;
            }
            // extra trap set for this in case we care that we are in the act of deleting
            case "Backspace":
            case "Delete":
              // trap for NOTHING existing and so the contenteditable process
              // could accidentally delete the entire element as well as the 1 before it
              // which is page break and makes us much sadness
              // there's also edge cases w/ contenteditable where hitting delete on
              // a container about to be made empty will then delete table or iframe before it
              if (
                this.activeNode &&
                this.activeNode.textContent === "" &&
                this.activeNode.previousElementSibling &&
                this.activeNode.previousElementSibling.tagName &&
                ([
                  "TABLE",
                  "EDITABLE-TABLE",
                  "IFRAME-LOADER",
                  "IFRAME",
                  "WEBVIEW",
                ].includes(this.activeNode.previousElementSibling.tagName) ||
                  (this.activeNode.previousElementSibling.tagName ===
                    "PAGE-BREAK" &&
                    this.shadowRoot
                      .querySelector("#body")
                      .assignedNodes({ flatten: true }).length === 2 &&
                    this.shadowRoot
                      .querySelector("#body")
                      .assignedNodes({ flatten: true })[1] === this.activeNode))
              ) {
                e.preventDefault();
              }
              this._useristyping = true;
              this.__delHit = true;
              this.querySelectorAll("[data-hax-active]").forEach(
                (el) => el.classList.remove,
              );
              setTimeout(() => {
                const tmp = HAXStore.getSelection();
                HAXStore._tmpSelection = tmp;
                HAXStore.haxSelectedText = tmp.toString();
                const rng = HAXStore.getRange();
                this.__scrubTransientEditorStyleSpans(this.activeNode);
                if (rng && rng.commonAncestorContainer) {
                  if (
                    rng.commonAncestorContainer.nodeType ===
                    globalThis.Node.ELEMENT_NODE
                  ) {
                    this.__scrubTransientEditorStyleSpans(
                      rng.commonAncestorContainer,
                    );
                    if (rng.commonAncestorContainer.parentNode) {
                      this.__scrubTransientEditorStyleSpans(
                        rng.commonAncestorContainer.parentNode,
                      );
                    }
                  } else if (rng.commonAncestorContainer.parentNode) {
                    this.__scrubTransientEditorStyleSpans(
                      rng.commonAncestorContainer.parentNode,
                    );
                    if (rng.commonAncestorContainer.parentNode.parentNode) {
                      this.__scrubTransientEditorStyleSpans(
                        rng.commonAncestorContainer.parentNode.parentNode,
                      );
                    }
                  }
                }
                if (
                  rng.commonAncestorContainer &&
                  this.activeNode !== rng.commonAncestorContainer &&
                  typeof rng.commonAncestorContainer.focus === "function"
                ) {
                  if (rng.commonAncestorContainer.tagName !== "HAX-BODY") {
                    this.__focusLogic(rng.commonAncestorContainer, false);
                  }
                }
                // need to check on the parent too if this was a text node
                else if (
                  rng.commonAncestorContainer &&
                  rng.commonAncestorContainer.parentNode &&
                  this.activeNode !== rng.commonAncestorContainer.parentNode &&
                  typeof rng.commonAncestorContainer.parentNode.focus ===
                    "function"
                ) {
                  if (
                    rng.commonAncestorContainer.parentNode.tagName !==
                    "HAX-BODY"
                  ) {
                    this.__focusLogic(
                      rng.commonAncestorContainer.parentNode,
                      false,
                    );
                  } else {
                    this.__focusLogic(rng.commonAncestorContainer, false);
                  }
                }
                this.__syncDataHaxEmpty(this.activeNode);
              }, 100);
              break;
            case "Escape":
              this._useristyping = true;
              // the next Tab / Shift+Tab moves focus out of the editing
              // area instead of indenting (the same escape code editors use)
              this.__escapeThenTab = this._isFocusInEditableContent(e);
              break;
            case "/": {
              const rng = HAXStore.getRange();
              const slashTarget = this._slashTarget(rng);
              if (
                slashTarget &&
                (HAXStore.isTextElement(slashTarget) ||
                  slashTarget.tagName === "LI") &&
                this.__isEffectivelyEmptyTextBlock(slashTarget)
              ) {
                e.preventDefault();
                this._openInlineMerlin(rng);
              }
              break;
            }
            case "ArrowUp":
            case "ArrowDown":
            case "ArrowLeft":
            case "ArrowRight":
              this._useristyping = true;
              this.querySelectorAll("[data-hax-active]").forEach(
                (el) => el.classList.remove,
              );
              setTimeout(() => {
                const tmp = HAXStore.getSelection();
                HAXStore._tmpSelection = tmp;
                HAXStore.haxSelectedText = tmp.toString();
                const rng = HAXStore.getRange();
                if (
                  rng.commonAncestorContainer &&
                  this.activeNode !== rng.commonAncestorContainer &&
                  typeof rng.commonAncestorContainer.focus === "function"
                ) {
                  if (rng.commonAncestorContainer.tagName !== "HAX-BODY") {
                    this.__focusLogic(rng.commonAncestorContainer, false);
                  }
                }
                // need to check on the parent too if this was a text node
                else if (
                  rng.commonAncestorContainer &&
                  rng.commonAncestorContainer.parentNode &&
                  this.activeNode !== rng.commonAncestorContainer.parentNode &&
                  typeof rng.commonAncestorContainer.parentNode.focus ===
                    "function"
                ) {
                  if (
                    rng.commonAncestorContainer.parentNode.tagName !==
                    "HAX-BODY"
                  ) {
                    this.__focusLogic(
                      rng.commonAncestorContainer.parentNode,
                      false,
                    );
                  } else {
                    this.__focusLogic(rng.commonAncestorContainer, false);
                  }
                }
                this.__syncDataHaxEmpty(this.activeNode);
              }, 0);
              break;
            default:
              this._useristyping = true;
              // we only care about contextual ops in a paragraph
              // delay a micro-task to ensure activenode's innerText is set
              setTimeout(() => {
                if (
                  this.activeNode &&
                  this.activeNode.tagName === "P" &&
                  ["1", "#", "`", ">", "-"].includes(
                    this._normalizeKeyboardShortcutGuess(this.activeNode)[0],
                  )
                ) {
                  // ensure the "whitespace character" has been replaced w/ a normal space
                  const guess = this._normalizeKeyboardShortcutGuess(
                    this.activeNode,
                  );
                  // ensures that the user has done a matching action and a " " spacebar to ensure they
                  // are ready to commit the action
                  if (guess[guess.length - 1] === " ") {
                    this.keyboardShortCutProcess(guess);
                  }
                }
                this.__syncDataHaxEmpty(this.activeNode);
                // inline-token trigger (:: / ::: + space) — fires after the
                // markdown-shortcut check so both can coexist in the same tick
                this.__maybeTriggerInlineShortcut();
              }, 0);
              break;
          }
        }
      }
    }
  }
  /**
   * Inline-token trigger: when the cursor sits in a text block and the text
   * immediately before the cursor ends with a registered `:: `/`::: ` token
   * (plus trailing space), strip the token and open the matching inline
   * Merlin program at the cursor. Tokens are read from the shortcut registry
   * on SuperDaemonInstance.allItems (markdown-type shortcut descriptors).
   */
  __maybeTriggerInlineShortcut() {
    // One-shot suppression after an inline-token cancel: close() restores the
    // stripped token (e.g. ":: ") and sets this flag so the next keystroke
    // doesn't immediately re-trigger on the restored text. Cleared here so
    // subsequent typing (including re-typing ::) works normally.
    if (SuperDaemonInstance.__inlineShortcutSuppressNext) {
      SuperDaemonInstance.__inlineShortcutSuppressNext = false;
      return;
    }
    if (!this.editMode || !this.activeNode || SuperDaemonInstance.opened) {
      return;
    }
    // operate in any text element (p, h1-h6, li, blockquote, pre, etc.)
    if (
      !HAXStore.isTextElement(this.activeNode) &&
      this.activeNode.tagName !== "LI"
    ) {
      return;
    }
    const selection = HAXStore.getSelection();
    const range = HAXStore.getRange();
    if (!selection || !range || !range.collapsed) {
      return;
    }
    // ensure the cursor lives inside the active block
    let walker = range.startContainer;
    while (walker && walker !== this.activeNode) {
      walker = walker.parentNode;
    }
    if (walker !== this.activeNode) {
      return;
    }
    // build the trigger table from the shortcut registry (markdown-type only)
    const specs = [];
    for (let item of SuperDaemonInstance.allItems) {
      if (
        item.shortcut &&
        item.shortcut.type === "markdown" &&
        item.shortcut.trigger &&
        item.value &&
        item.value.machineName
      ) {
        specs.push({
          machineName: item.value.machineName,
          name: item.value.name,
          placeholder: item.value.placeholder,
          token: item.shortcut.trigger,
        });
      }
    }
    if (specs.length === 0) {
      return;
    }
    // longest token first so ::: is tested before ::
    specs.sort((a, b) => b.token.length - a.token.length);
    // compute text before the cursor within the active block.
    const probe = globalThis.document.createRange();
    probe.setStart(this.activeNode, 0);
    probe.setEnd(range.startContainer, range.startOffset);
    const textBefore = probe.toString();
    const trimmed = textBefore.trimEnd();
    // match the longest token at the end of the trimmed text. No trailing
    // space is required. ::: fires immediately; :: is debounced briefly so
    // that typing ::: can still reach the symbol program before the emoji
    // program opens.
    for (let spec of specs) {
      if (trimmed.endsWith(spec.token)) {
        if (spec.token.length >= 3) {
          // longer token (e.g. :::) — fire immediately
          clearTimeout(this.__inlineShortcutTimer);
          this.__fireInlineShortcut(spec);
        } else {
          // shorter token (e.g. ::) — debounce so a longer token can win
          clearTimeout(this.__inlineShortcutTimer);
          const self = this;
          this.__inlineShortcutTimer = setTimeout(function () {
            self.__fireInlineShortcut(spec);
          }, 300);
        }
        return;
      }
    }
    // no match — clear any pending debounced fire
    clearTimeout(this.__inlineShortcutTimer);
  }
  /**
   * Re-validate state and fire an inline shortcut: strip the token at the
   * cursor and open the matching inline Merlin program. Re-reads the range
   * so it works whether called directly or from a debounced timer.
   */
  __fireInlineShortcut(spec) {
    if (!this.editMode || !this.activeNode || SuperDaemonInstance.opened) {
      return;
    }
    if (
      !HAXStore.isTextElement(this.activeNode) &&
      this.activeNode.tagName !== "LI"
    ) {
      return;
    }
    const selection = HAXStore.getSelection();
    const range = HAXStore.getRange();
    if (!selection || !range || !range.collapsed) {
      return;
    }
    let walker = range.startContainer;
    while (walker && walker !== this.activeNode) {
      walker = walker.parentNode;
    }
    if (walker !== this.activeNode) {
      return;
    }
    const probe = globalThis.document.createRange();
    probe.setStart(this.activeNode, 0);
    probe.setEnd(range.startContainer, range.startOffset);
    const textBefore = probe.toString();
    const trimmed = textBefore.trimEnd();
    if (!trimmed.endsWith(spec.token)) {
      return;
    }
    // strip the token + any trailing whitespace after it
    const startChar = trimmed.length - spec.token.length;
    const endChar = textBefore.length;
    const start = this.__findTextNodeAtOffset(this.activeNode, startChar);
    const end = this.__findTextNodeAtOffset(this.activeNode, endChar);
    if (!start || !end) {
      return;
    }
    const stripRange = globalThis.document.createRange();
    stripRange.setStart(start.node, start.offset);
    stripRange.setEnd(end.node, end.offset);
    selection.removeAllRanges();
    selection.addRange(stripRange);
    stripRange.deleteContents();
    HAXStore._openInlineProgramAtCursor({
      machineName: spec.machineName,
      name: spec.name,
      placeholder: spec.placeholder,
      range: stripRange,
      selection: selection,
      activeBlock: this.activeNode,
      token: spec.token + " ",
    });
  }
  /**
   * Given a block element and a character offset within that block's
   * textContent, find the text node and local offset at that position.
   * Used by __maybeTriggerInlineShortcut to strip an inline token even
   * when the caret sits at an element boundary (range.startContainer is
   * an Element rather than a Text node).
   */
  __findTextNodeAtOffset(block, charOffset) {
    let remaining = charOffset;
    const walk = (node) => {
      if (node.nodeType === globalThis.Node.TEXT_NODE) {
        if (remaining <= node.textContent.length) {
          return { node: node, offset: remaining };
        }
        remaining -= node.textContent.length;
        return null;
      }
      for (let i = 0; i < node.childNodes.length; i++) {
        const result = walk(node.childNodes[i]);
        if (result) return result;
      }
      return null;
    };
    return walk(block);
  }
  /**
   * Normalize keyboard shortcut text so empty-line BR/ZWSP artifacts
   * do not block markdown-style shortcut detection.
   */
  _normalizeKeyboardShortcutGuess(node = this.activeNode) {
    if (!node || typeof node.textContent === typeof undefined) {
      return "";
    }
    let guess = node.textContent
      .replaceAll(/\u200b/g, "")
      .replaceAll(/\u00A0/g, " ")
      .replaceAll(/\n/g, "")
      .replaceAll(/\r/g, "");
    if (guess[0] === " ") {
      guess = guess.trimStart();
    }
    return guess;
  }
  /**
   * Test if a text block is effectively empty in a way that should
   * allow :empty styles and markdown shortcuts to work.
   * Also syncs the transient data-hax-empty attribute so CSS can target
   * elements with only a BR placeholder.
   */
  __isEffectivelyEmptyTextBlock(node) {
    if (!node || !node.tagName) {
      if (node && node.hasAttribute && node.hasAttribute("data-hax-empty")) {
        node.removeAttribute("data-hax-empty");
      }
      return false;
    }
    if (
      !HAXStore.__validGridTags().includes(node.tagName.toLowerCase()) &&
      node.tagName.toLowerCase() !== "li"
    ) {
      if (node.hasAttribute && node.hasAttribute("data-hax-empty")) {
        node.removeAttribute("data-hax-empty");
      }
      return false;
    }
    let meaningfulText = "";
    if (
      typeof node.textContent !== typeof undefined &&
      node.textContent != null
    ) {
      meaningfulText = node.textContent
        .replaceAll(/\u200b/g, "")
        .replaceAll(/\u00a0/g, " ")
        .replaceAll(/\n/g, "")
        .replaceAll(/\r/g, "")
        .trim();
    }
    if (meaningfulText !== "") {
      if (node.hasAttribute && node.hasAttribute("data-hax-empty")) {
        node.removeAttribute("data-hax-empty");
      }
      return false;
    }
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (
        child.nodeType === globalThis.Node.ELEMENT_NODE &&
        child.tagName !== "BR"
      ) {
        if (node.hasAttribute && node.hasAttribute("data-hax-empty")) {
          node.removeAttribute("data-hax-empty");
        }
        return false;
      }
    }
    if (node.setAttribute && !node.hasAttribute("data-hax-empty")) {
      node.setAttribute("data-hax-empty", "");
    }
    return true;
  }
  /**
   * Sync data-hax-empty attribute on the active node based on content.
   */
  __syncDataHaxEmpty(node = this.activeNode) {
    if (node && node.tagName) {
      this.__isEffectivelyEmptyTextBlock(node);
    }
  }
  /**
   * Remove direct BR children from a block.
   */
  __removeDirectBreakChildren(node) {
    if (!node || !node.childNodes) {
      return;
    }
    for (let i = node.childNodes.length - 1; i >= 0; i--) {
      const child = node.childNodes[i];
      if (
        child.nodeType === globalThis.Node.ELEMENT_NODE &&
        child.tagName === "BR"
      ) {
        child.remove();
      }
    }
  }
  /**
   * Text blocks where Enter should result in a fresh paragraph insert
   * handled by HAX instead of browser placeholder BR behavior.
   */
  __isKeyboardParagraphInsertTarget(node) {
    if (!node || !node.tagName) {
      return false;
    }
    return [
      "P",
      "H1",
      "H2",
      "H3",
      "H4",
      "H5",
      "H6",
      "BLOCKQUOTE",
      "PRE",
      "SECTION",
      "FIGURE",
      "CODE",
    ].includes(node.tagName);
  }
  /**
   * Determines if a node is a heading tag.
   */
  __isHeadingNode(node) {
    if (!node || !node.tagName) {
      return false;
    }
    return ["H1", "H2", "H3", "H4", "H5", "H6"].includes(node.tagName);
  }
  /**
   * Convert a document fragment into HTML string output.
   */
  __rangeFragmentToHTML(fragment) {
    const wrapper = globalThis.document.createElement("div");
    wrapper.appendChild(fragment);
    return wrapper.innerHTML;
  }
  /**
   * Detect browser-injected transient spans used during editing operations.
   */
  __isTransientEditorStyleSpan(node) {
    if (!node || node.tagName !== "SPAN") {
      return false;
    }
    const styleAttr = node.getAttribute("style");
    if (!styleAttr) {
      return false;
    }
    return true;
  }
  /**
   * Remove a transient editor span while preserving content.
   */
  __unwrapTransientEditorStyleSpan(node) {
    if (!node || !node.parentNode) {
      return;
    }
    if (node.childNodes && node.childNodes.length > 0) {
      unwrap(node);
    } else {
      node.remove();
    }
  }
  /**
   * Scrub transient editor style spans from a node subtree.
   */
  __scrubTransientEditorStyleSpans(rootNode) {
    if (!rootNode) {
      return;
    }
    if (
      rootNode.nodeType === globalThis.Node.ELEMENT_NODE &&
      this.__isTransientEditorStyleSpan(rootNode)
    ) {
      this.__unwrapTransientEditorStyleSpan(rootNode);
      return;
    }
    if (
      rootNode.nodeType !== globalThis.Node.ELEMENT_NODE ||
      !rootNode.querySelectorAll
    ) {
      return;
    }
    const spans = Array.from(rootNode.querySelectorAll("span[style]"));
    for (let i = 0; i < spans.length; i++) {
      if (this.__isTransientEditorStyleSpan(spans[i])) {
        this.__unwrapTransientEditorStyleSpan(spans[i]);
      }
    }
  }
  /**
   * Center keyboard-created insertion targets for better authoring readability.
   */
  __keyboardInsertScrollSettings() {
    return {
      block: "center",
      inline: "nearest",
    };
  }
  /**
   * Split text primitive content at the current selection range.
   * Paragraphs split into paragraphs; headings split into heading + paragraph.
   */
  /**
   * true when an HTML string holds no text and nothing but line breaks
   */
  __isEffectivelyEmptyHTML(html) {
    // parsed into an inert template: nothing in it loads or runs
    const probe = globalThis.document.createElement("template");
    probe.innerHTML = sanitizeHTMLString(html || "");
    const frag = probe.content;
    return (
      frag.textContent.replace(/[\s\u00a0\u200b]/g, "") === "" &&
      // inline formatting left behind at the caret is not content, any
      // other element (an image, an embed, a web component) is
      !frag.querySelector(
        "*:not(br):not(span):not(b):not(strong):not(i):not(em):not(u):not(s):not(sub):not(sup):not(a)",
      )
    );
  }
  __splitTextBlockAtSelection(node) {
    const range = HAXStore.getRange();
    if (
      !range ||
      !node ||
      !node.tagName ||
      !node.contains(range.startContainer) ||
      !node.contains(range.endContainer)
    ) {
      return false;
    }
    const beforeRange = globalThis.document.createRange();
    beforeRange.selectNodeContents(node);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const beforeHTML = this.__rangeFragmentToHTML(beforeRange.cloneContents());
    const afterRange = globalThis.document.createRange();
    afterRange.selectNodeContents(node);
    afterRange.setStart(range.endContainer, range.endOffset);
    const afterHTML = this.__rangeFragmentToHTML(afterRange.cloneContents());
    const insertTag = this.__isHeadingNode(node)
      ? "p"
      : node.tagName.toLowerCase();
    const newNode = globalThis.document.createElement(insertTag);
    // Enter at the end of a block starts a new, plain paragraph: the
    // block's design attributes (data-style-guide, DDD accents, fonts,
    // alignment) stay on the block they were set on. Splitting text in
    // the middle keeps them on both halves, since both were styled.
    const startsFresh = this.__isEffectivelyEmptyHTML(afterHTML);
    if (insertTag === node.tagName.toLowerCase() && !startsFresh) {
      for (let i = 0; i < node.attributes.length; i++) {
        const attr = node.attributes[i];
        if (!["id", "data-hax-active", "contenteditable"].includes(attr.name)) {
          newNode.setAttribute(attr.name, attr.value);
        }
      }
    } else if (node.getAttribute("slot")) {
      newNode.setAttribute("slot", node.getAttribute("slot"));
    }
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
    node.innerHTML = beforeHTML;
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
    newNode.innerHTML = afterHTML;
    this.__scrubTransientEditorStyleSpans(node);
    this.__scrubTransientEditorStyleSpans(newNode);
    if (this.__isEffectivelyEmptyTextBlock(node)) {
      this.__removeDirectBreakChildren(node);
      node.textContent = "";
    }
    if (this.__isEffectivelyEmptyTextBlock(newNode)) {
      this.__removeDirectBreakChildren(newNode);
      newNode.textContent = "";
    }
    if (!node.parentNode) {
      return false;
    }
    node.parentNode.insertBefore(newNode, node.nextSibling);
    this.__applyNodeEditableStateWhenReady(newNode, this.editMode);
    this.__focusLogic(newNode);
    HAXStore._positionCursorInNode(newNode, 0);
    this.scrollHere(newNode, this.__keyboardInsertScrollSettings());
    return true;
  }
  /**
   * Handle Enter in text blocks with split-at-selection semantics where applicable.
   */
  __handleEnterKeyForTextBlock(node, e) {
    const range = HAXStore.getRange();
    if (
      range &&
      node &&
      node.tagName &&
      (!node.contains(range.startContainer) ||
        !node.contains(range.endContainer))
    ) {
      return false;
    }
    if (node.tagName === "P" || this.__isHeadingNode(node)) {
      const didSplit = this.__splitTextBlockAtSelection(node);
      if (didSplit) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return true;
      }
    }
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    this.haxInsert(
      "p",
      "",
      {},
      node,
      false,
      this.__keyboardInsertScrollSettings(),
    );
    return true;
  }
  /**
   * Normalize newly inserted text primitives so BR-only placeholders
   * are removed immediately.
   */
  __normalizeInsertedTextPrimitive(node) {
    if (!node || !node.tagName) {
      return false;
    }
    if (!HAXStore.__validGridTags().includes(node.tagName.toLowerCase())) {
      return false;
    }
    if (!this.__isEffectivelyEmptyTextBlock(node)) {
      return false;
    }
    this.__removeDirectBreakChildren(node);
    if (this.__isEffectivelyEmptyTextBlock(node)) {
      node.textContent = "";
    }
    return true;
  }
  /**
   * Process input to see if it matches any defined keyboard shortcuts
   */
  keyboardShortCutProcess(guess) {
    // see if our map matches; markdown shortcuts live in the shared
    // KeyboardShortcutManager registry (single source of truth).
    const trigger = guess.replace(" ", "");
    const descriptor = KeyboardShortcutManagerInstance.getByTrigger(trigger);
    if (descriptor) {
      let shortcut = {
        tag: descriptor.tag,
        content: descriptor.content,
        ...descriptor.properties,
      };

      // Apply style guide defaults for elements created via keyboard shortcuts
      const styleGuideOverride = HAXStore._getStyleGuideSchemaOverride(
        shortcut.tag,
      );
      if (
        styleGuideOverride &&
        styleGuideOverride.demoSchema &&
        styleGuideOverride.demoSchema[0]
      ) {
        const demo = styleGuideOverride.demoSchema[0];
        if (demo.properties) {
          // Merge style guide properties with shortcut properties
          shortcut = {
            ...shortcut,
            properties: { ...demo.properties, ...(shortcut.properties || {}) },
          };
        }
      }

      let el = haxElementToNode(shortcut);
      this.haxReplaceNode(this.activeNode, el);
      this.__focusLogic(el);
      // breaks should jump just PAST the break
      // and add a p since it's a divider really
      if (el.tagName === "HR") {
        // then insert a P which will assume active status
        this.haxInsert(
          "p",
          "",
          {},
          this.activeNode,
          false,
          this.__keyboardInsertScrollSettings(),
        );
      }
    }
  }

  /**
   * sets active node
   *
   * @param {*} node
   * @memberof HaxBody
   */
  setActiveNode(node, force = false) {
    if (
      node &&
      this.editMode &&
      this.activeNode &&
      (HAXStore.isTextElement(this.activeNode) || force)
    ) {
      HAXStore.activeNode = node;
      // If the user has paused for awhile, show the menu
      clearTimeout(this.__positionContextTimer);
      this.__positionContextTimer = setTimeout(() => {
        // always on active if we were just typing
        this.__addActiveVisible();
        this.positionContextMenus();
      }, 2000);
    }
  }

  /**
   * Replace place holder after an event has called for it in the element itself
   */
  replacePlaceholder(e) {
    // generate a paragraph of text here on click
    if (e.detail === "text") {
      // make sure text just escalates to a paragraph tag
      let p = globalThis.document.createElement("p");
      this.haxReplaceNode(this.activeNode, p);
      this.__focusLogic(p);
      if (this.activeNode.parentNode) {
        this.activeNode.parentNode.setAttribute("contenteditable", true);
      }
    } else {
      this.replaceElementWorkflow();
    }
  }
  /**
   * Whole workflow of replacing something in place contextually.
   * This can fire for things like events needing this workflow to
   * invoke whether it's a "convert" event or a "replace placeholder" event
   */

  get primitiveTextBlocks() {
    return [
      "p",
      "div",
      "pre",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "blockquote",
      "ul",
      "ol",
      "li",
      "dl",
      "dt",
      "dd",
    ];
  }
  /**
   * Test if the given node is one of the "text primitive" tags that a
   * user could reasonably start typing directly into (as opposed to a
   * media / grid / other non-text element that needs a click-to-convert
   * affordance placed after it).
   */
  __isTextPrimitiveTag(node) {
    return (
      !!node &&
      !!node.tagName &&
      this.primitiveTextBlocks.includes(node.tagName.toLowerCase())
    );
  }
  /**
   * Ensure that when the last valid child of the body is not a text
   * primitive (eg an image, video, grid-plate, or other non-text
   * element), we append a blank `<p data-hax-auto>` after it so the
   * user has an obvious way to keep typing / adding text content.
   * If left empty, this paragraph is stripped from saved output via
   * the `data-hax-auto` marker (see haxToContent); if the user types
   * into it, it's treated as normal saved paragraph content.
   */
  __ensureTrailingTextAffordance() {
    if (!this.editMode || !this.shadowRoot) {
      return;
    }
    const bodySlot = this.shadowRoot.querySelector("#body");
    if (!bodySlot) {
      return;
    }
    let children =
      bodySlot.localName === "slot"
        ? bodySlot.assignedNodes({ flatten: true })
        : [];
    if (children.length === 0) {
      children = Array.from(bodySlot.children || []);
    }
    // only consider actual valid elements, ignore hax internal / inline tags
    const validChildren = children.filter((child) =>
      this._validElementTest(child),
    );
    const lastChild = validChildren[validChildren.length - 1];
    // find any existing auto-inserted trailing paragraph
    const existingAuto = this.querySelector(":scope > p[data-hax-auto]");
    if (!lastChild || this.__isTextPrimitiveTag(lastChild)) {
      // last child is text (or there's no content at all, which is
      // handled by __ensureMinimumEditableNode); remove any stale
      // trailing affordance that's no longer needed, so long as it's
      // still empty (don't eat content the user typed into it)
      if (existingAuto && this.__isEffectivelyEmptyTextBlock(existingAuto)) {
        existingAuto.remove();
      }
      return;
    }
    // if the existing auto paragraph is already the last child, nothing to do
    if (existingAuto && existingAuto === this.lastElementChild) {
      return;
    }
    // remove a stale one before adding a fresh one at the end, so long
    // as it's still empty (don't eat content the user typed into it)
    if (existingAuto) {
      if (this.__isEffectivelyEmptyTextBlock(existingAuto)) {
        existingAuto.remove();
      } else {
        existingAuto.removeAttribute("data-hax-auto");
      }
    }
    const paragraph = globalThis.document.createElement("p");
    paragraph.setAttribute("data-hax-auto", "data-hax-auto");
    this.appendChild(paragraph);
    this.__applyNodeEditableStateWhenReady(paragraph, this.editMode);
  }
  /**
   *
   * gets parent grid if given node is slotted content
   *
   * @param {object} node
   * @returns {object}
   */
  getParentGrid(node) {
    node = node || this.activeNode;
    let slot = node ? node.slot : undefined;
    return slot ? nodeToHaxElement(node.parentNode) : undefined;
  }
  /**
   *
   * gets slot configuration for a given slot from haxProperties given
   *
   * @param {string} slotId
   * @param {object} props
   * @returns {object}
   */
  getSlotConfig(slotId = "", props = {}) {
    let settings = props.settings,
      matchingSlots = settings
        ? Object.keys(settings || {})
            .map((group) =>
              settings[group].filter(
                (setting) =>
                  !!setting.slot && (!slotId || setting.slot === slotId),
              ),
            )
            .flat()
        : undefined;
    return matchingSlots && matchingSlots.length > 0
      ? matchingSlots[0]
      : undefined;
  }

  async replaceElementWorkflow(activeNode = null, testOnly = false) {
    // support for tests with things other than activeNode
    if (activeNode == null) {
      activeNode = this.activeNode;
    }
    let element = await nodeToHaxElement(activeNode, null);
    if (!element) return;
    let type = "*";
    let skipPropMatch = false;
    let slot = (activeNode || {}).slot;
    let grid = this.getParentGrid(activeNode);

    // special support for place holder which defines exactly
    // what the user wants this replaced with
    if (this.primitiveTextBlocks.includes(element.tag)) {
      skipPropMatch = true;
    }
    let props = element.content ? { innerHTML: element.content } : {};
    // see if we have a gizmo as it's not a requirement to registration
    // as well as having handlers since mapping is not required either
    if (
      typeof HAXStore.elementList[element.tag] !== typeof undefined &&
      HAXStore.elementList[element.tag].gizmo !== false &&
      typeof HAXStore.elementList[element.tag].gizmo.handles !==
        typeof undefined &&
      HAXStore.elementList[element.tag].gizmo.handles.length > 0
    ) {
      // get the haxProperties for this item
      let gizmo = HAXStore.elementList[element.tag].gizmo;
      // walk through each handler
      for (let i = 0; i < gizmo.handles.length; i++) {
        // walk the properties defined as they would be to the
        // left side of the ledger and tell us which property to
        // mesh with. This effectively rehydrates / inverts that
        // relationship where we have an element and want to say
        // "oh ya, but what could have handled this" so that we
        // can use that translation to offer up convertion to a
        // new element. This is insane.
        if (element.properties.innerHTML)
          props["innerHTML"] = element.properties.innerHTML;
        for (let prop in gizmo.handles[i]) {
          // type is a reserved handler but any other property
          // which we actually have in our element let's go for it
          if (
            prop !== "type" &&
            typeof element.properties[gizmo.handles[i][prop]] !==
              typeof undefined
          ) {
            // The cake is a lie... oh wait... no it's not.
            // This will completely bend your mind when it comes to
            // what HTML is, how it should operate and what universe
            // we can now contort as a result. This effectively allows
            // reverse engineering any element on the page into any
            // other compatible element based on the properties in
            // each element claiming to be compatible.
            props[prop] = element.properties[gizmo.handles[i][prop]];
          }
        }
      }
    }
    let haxElements = HAXStore.guessGizmo(type, props, skipPropMatch);

    //if element is in a grid, only allow changes that the slot allows
    let slots = grid
      ? this.getSlotConfig(slot, HAXStore.elementList[grid.tag])
      : undefined;
    let exclusions =
      !!grid && grid.tag === "grid-plate"
        ? ["grid-plate"]
        : slots
          ? slots.excludedSlotWrappers
          : undefined;
    let inclusions = slots ? slots.allowedSlotWrappers : undefined;
    if (!!exclusions || !!inclusions)
      haxElements = haxElements.filter(
        (el) =>
          !exclusions.includes(el.tag) &&
          (!inclusions || inclusions.includes(el.tag)),
      );

    // see if we got anything
    if (haxElements.length > 0) {
      // hand off to hax-app-picker to deal with the rest of this
      let tag = activeNode.tagName.toLowerCase();
      let humanName = tag.replace("-", " ");
      if (
        typeof HAXStore.elementList[tag] !== typeof undefined &&
        HAXStore.elementList[tag].gizmo !== false
      ) {
        humanName = HAXStore.elementList[tag].gizmo.title;
      }
      if (!testOnly) {
        HAXStore.activePlaceHolder = this.activeNode;
        HAXStore.haxAppPicker.presentOptions(
          haxElements,
          "__convert",
          `Change ${humanName} to...`,
          "gizmo",
        );
      }
    } else {
      if (!testOnly) {
        HAXStore.toast(this.t.cantBeTransformed, 5000);
      }
    }
    return haxElements;
  }
  /**
   * Tell screen reader users what they just added (WCAG 4.1.3). Only for what
   * a person inserts: haxInsert also runs while typing, pasting and importing,
   * where this would be noise.
   * @param {string[]} tags of the blocks added
   */
  announceInsert(tags) {
    if (!tags.length) {
      return;
    }
    let message = this.t.blocksAdded.replace("{count}", () => tags.length);
    if (tags.length === 1) {
      const { gizmo } = HAXStore.haxSchemaFromTag(tags[0]);
      message = this.t.blockAdded.replace("{block}", () =>
        gizmo && gizmo.title ? gizmo.title : tags[0],
      );
    }
    // adding the same block twice must change the text, or the second one
    // is not announced
    this.__insertAnnouncement =
      message === this.__insertAnnouncement ? `${message}\u00A0` : message;
  }
  /**
   * Insert new tag + content into the local DOM as a node.
   */
  haxInsert(
    tag,
    content,
    properties = {},
    active = this.activeNode,
    _child = false,
    insertScrollOptions = {},
  ) {
    // Signal that we're inserting content so the MutationObserver
    // doesn't try to re-process this node while we're actively
    // managing focus / state for it.
    this._contentState.setState("inserting", true);

    // Security (JS-XSS): the tag is never one that runs or loads code (a
    // <script> made with createElement runs once connected); such a block
    // goes in as an empty paragraph
    if (isUnsafeContentTag(tag)) {
      tag = "p";
      content = "";
      properties = {};
    }
    // create a new element fragment w/ content in it
    // if this is a custom-element it won't expand though
    let frag = globalThis.document.createElement(tag);
    // set text forcibly
    //frag.innerText = content;
    // now set html forcibly which would overwrite the other one
    // security: content is a string from an app-store / stax / paste / import
    // source, sanitize it before it reaches a live element (inline handlers
    // fire on innerHTML assignment, before removeBadJSEventAttributes below)
    frag.innerHTML = sanitizeHTMLString(content);
    // clone the fragment which will force an escalation to full node
    const newNode = frag.cloneNode(true);
    // support for properties if they exist
    for (let property in properties) {
      let attributeName = camelToDash(property);
      if (
        attributeName != "" &&
        Object.prototype.hasOwnProperty.call(properties, property)
      ) {
        // special supporting for boolean because html is weird :p
        if (properties[property] === true) {
          newNode.setAttribute(attributeName, attributeName);
        } else if (properties[property] === false) {
          newNode.removeAttribute(attributeName);
        } else if (
          properties[property] != null &&
          properties[property].constructor === Array
        ) {
          if (newNode.properties && newNode.properties[property].readOnly) {
            // intentionally empty
          } else {
            if (newNode.set) {
              newNode.set(attributeName, properties[property]);
            } else {
              newNode[attributeName] = properties[property];
            }
          }
        } else if (
          properties[property] != null &&
          properties[property].constructor === Object
        ) {
          if (newNode.properties && newNode.properties[property].readOnly) {
            // intentionally empty
          } else {
            if (newNode.set) {
              newNode.set(attributeName, properties[property]);
            } else {
              newNode[attributeName] = properties[property];
            }
          }
        } else {
          newNode.setAttribute(attributeName, properties[property]);
        }
      }
    }
    removeBadJSEventAttributes(newNode);
    // Prevent inserting above page-break at the root level
    if (
      active &&
      active.tagName === "PAGE-BREAK" &&
      active.parentNode === this &&
      this.__addAbove
    ) {
      this.__addAbove = false;
    }
    // Guard against hax-body or invalid elements being used as insertion anchors
    if (active && (active === this || !this._validElementTest(active, true))) {
      active = null;
    }
    // a container that only takes some blocks (an image gallery takes
    // images) never gets anything else put inside it: the new block goes
    // next to the container instead
    while (
      active &&
      active.parentNode &&
      active.parentNode !== this &&
      this.__isLayout(active.parentNode) &&
      !this.__slotAccepts(
        active.parentNode,
        tag,
        active.getAttribute("slot") || "",
      )
    ) {
      active = active.parentNode;
    }
    // special support for a drag and drop into a place-holder tag
    // as this is a more aggressive operation then the others
    if (
      HAXStore.activePlaceHolder !== null &&
      typeof HAXStore.activePlaceHolder.style !== typeof undefined
    ) {
      // replicate styles so that it doesn't jar the UI
      newNode.style.width = HAXStore.activePlaceHolder.style.width;
      newNode.style.float = HAXStore.activePlaceHolder.style.float;
      newNode.style.margin = HAXStore.activePlaceHolder.style.margin;
      newNode.style.display = HAXStore.activePlaceHolder.style.display;
      this.haxReplaceNode(HAXStore.activePlaceHolder, newNode);
      HAXStore.activePlaceHolder = null;
    }
    // insert at active insert point if we have one
    else if (active && active.parentNode) {
      // allow for inserting things into things but not grid plate
      if (this.__isLayout(active.parentNode)) {
        if (active.getAttribute("slot") != null) {
          newNode.setAttribute("slot", active.getAttribute("slot"));
        }
        // special in context add for grids
        if (this.__addAbove) {
          active.parentNode.insertBefore(newNode, active);
        } else {
          active.parentNode.insertBefore(newNode, active.nextElementSibling);
        }
      } else {
        if (
          active.parentNode &&
          active.parentNode !== this &&
          active.parentNode.nextElementSibling
        ) {
          active.parentNode.nextElementSibling.parentNode.insertBefore(
            newNode,
            active.parentNode.nextElementSibling,
          );
        } else if (active.parentNode && active.nextElementSibling) {
          if (this.__addAbove) {
            active.parentNode.insertBefore(newNode, active);
          } else {
            active.parentNode.insertBefore(newNode, active.nextElementSibling);
          }
          // test for the LAST item in a group, insert at top and it'll flow to the end
        } else if (
          active.parentNode &&
          active.parentNode.children[active.parentNode.children.length - 1] ===
            active
        ) {
          if (this.__addAbove) {
            active.parentNode.insertBefore(newNode, active);
          } else {
            active.parentNode.appendChild(newNode);
          }
        } else if (active.parentNode) {
          active.parentNode.insertBefore(newNode, active);
        } else {
          // something odd happened let's just make sure we insert this safely
          removeBadJSEventAttributes(newNode);
          this.appendChild(newNode);
        }
      }
    } else {
      // send this into the root, which should filter it back down into the slot
      removeBadJSEventAttributes(newNode);
      this.appendChild(newNode);
    }
    this.contextMenus.text.hasSelectedText = false;

    // Immediately ensure the new node has the correct editable /
    // drag-and-drop state applied, even while the MutationObserver
    // is ignoring mutations flagged as "inserting".
    this.__applyNodeEditableStateWhenReady(newNode, this.editMode);

    const finalizeInsert = () => {
      requestAnimationFrame(() => {
        this.__focusLogic(newNode);
        this.scrollHere(newNode, insertScrollOptions);
        this._contentState.setState("inserting", false);
      });
    };

    // Wait for custom element to upgrade if applicable, but do not allow
    // inserting state to stall forever if a definition never resolves.
    const tagName = newNode.tagName.toLowerCase();
    if (tagName.includes("-")) {
      let finalized = false;
      const done = () => {
        if (!finalized) {
          finalized = true;
          finalizeInsert();
        }
      };
      try {
        customElements.whenDefined(tagName).then(() => {
          done();
        });
      } catch {
        done();
      }
      setTimeout(() => {
        done();
      }, 500);
    } else {
      // Standard HTML element
      finalizeInsert();
    }
    return newNode;
  }
  /**
   * Return the current hax content area as text that could be
   * inserted into something.
   */
  async haxToContent() {
    this.hideContextMenus();
    let __active = this.activeNode;
    // null this to drop hax based classes
    HAXStore.activeNode = null;
    let children =
      this.shadowRoot.querySelector("#body").localName === "slot"
        ? this.shadowRoot.querySelector("#body").assignedNodes({
            flatten: true,
          })
        : [];
    let content = "";
    for (let i = 0; i < children.length; i++) {
      // skip the auto-inserted trailing text affordance entirely when
      // it's still empty; it's a UX-only aid and should never be part
      // of saved / serialized content. If the user actually typed
      // into it, let it fall through to normal paragraph handling
      // below (data-hax-auto itself is stripped via badAttributes).
      if (
        children[i].tagName === "P" &&
        children[i].hasAttribute &&
        children[i].hasAttribute("data-hax-auto") &&
        this.__isEffectivelyEmptyTextBlock(children[i])
      ) {
        continue;
      }
      // some mild front-end sanitization
      if (this._validElementTest(children[i], true)) {
        this.__applyDragDropState(children[i], false);
        // remove some of the protected classes though they shouldn't leak through
        children[i].classList.remove("hax-hovered");
        children[i].removeAttribute("contenteditable");
        content += await HAXStore.nodeToContent(children[i]);
        if (this.__isLayout(children[i])) {
          this._applyContentEditable(this.editMode, children[i]);
        }
      }
      // keep comments with a special case since they need wrapped
      else if (children[i].nodeType === 8) {
        content += "<!-- " + children[i].textContent + " -->";
      }
      // Sanitize fake-hax-line-break when saving (elements only: text in
      // the page falls through to be kept as text below)
      else if (
        children[i].nodeType === 1 &&
        children[i].querySelector(":scope > fake-hax-list-break")
      ) {
        for (const node of children[i].children) {
          if (
            node.tagName.toLowerCase() === "ul" ||
            node.tagName.toLowerCase() === "ol"
          ) {
            content += await HAXStore.nodeToContent(node);
          } else {
            const nodeContent = node.innerHTML
              .replace(/<br>/g, "")
              .replace(/<br\/>/g, "");
            content += "<p>" + nodeContent + "</p>\n";
          }
        }
      }
      // special support for UI elements that are still active on page
      // yet we need to remove from output as they do not really exist :)
      else if (
        children[i].haxUIElement &&
        children[i].children &&
        children[i].children[0]
      ) {
        let tmp = await HAXStore.runHook(children[i], "activeElementChanged", [
          this.activeNode,
          false,
        ]);
        if (tmp && tmp !== children[i]) {
          content += await HAXStore.nodeToContent(tmp);
        } else {
          content += await HAXStore.nodeToContent(children[i].children[0]);
        }
      }
      // keep everything NOT an element at this point, this helps
      // preserve whitespace because we're crazy about accuracy
      else if (
        children[i].nodeType !== 1 &&
        typeof children[i].textContent !== typeof undefined &&
        children[i].textContent !== "undefined"
      ) {
        content += children[i].textContent;
      } else {
        console.warn(children[i]);
      }
    }
    // remove the contenteditable attribute
    content = content.replace(/\scontenteditable="false"/g, "");
    content = content.replace(/\scontenteditable/g, "");
    content = content.replace(/\sdraggable/g, "");
    // target and remove hax specific things from output if they slipped through
    content = replaceLazyRun(content, [/\sdata-hax-ray="/, '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = replaceLazyRun(content, [/\sdata-hax-grid="/, '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    // slips through with no value at times
    content = replaceLazyRun(content, [/\sdata-hax-layout="/, '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = replaceLazyRun(content, [/\sdata-hax-active="/, '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = content.replace(/ class=""/gim, "");
    content = replaceLazyRun(content, [' contenteditable="', '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = replaceLazyRun(content, [/\st="/, '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    // spacing niceness for output readability
    content = content.replace(/&nbsp;/gm, " ");
    // remove HAX specific classes / scoping classes. Every pattern below
    // contains "style-scope" or "x-scope" (legacy shady CSS scoping), so when
    // neither appears there is nothing to strip and the per-tag RegExp loop
    // (3 full-string passes per valid tag) is skipped entirely
    if (
      this.parentNode.tagName &&
      (content.indexOf("style-scope") !== -1 ||
        content.indexOf("x-scope") !== -1)
    ) {
      let parentTag = this.parentNode.tagName.toLowerCase();
      let string = "style-scope " + parentTag + " x-scope";
      let re = new RegExp(string, "g");
      content = content.replace(re, "");
      // remove without the deeeper scope as well for primitives
      string = "style-scope " + parentTag;
      re = new RegExp(string, "g");
      content = content.replace(re, "");
      // remove the last common one unpacked
      string = "x-scope " + parentTag + "-0";
      re = new RegExp(string, "g");
      content = content.replace(re, "");
      // now all tags we have defined as valid
      let tags = HAXStore.validTagList;
      for (let i in tags) {
        string = "style-scope " + tags[i];
        re = new RegExp(string, "g");
        content = content.replace(re, "");
        string = "x-scope " + tags[i] + "-0 ";
        re = new RegExp(string, "g");
        content = content.replace(re, "");
        string = "x-scope " + tags[i] + "-0";
        re = new RegExp(string, "g");
        content = content.replace(re, "");
      }
    }
    // remove empty class structures
    content = content.replace(/\sclass=""/g, "");
    content = content.replace(/\sclass="\s"/g, "");
    // re-apply contenteditable if needed
    this._applyContentEditable(this.editMode);
    HAXStore.activeNode = __active;
    // oh one last thing. escape all script/style tags
    content = encapScript(content);
    return content;
  }
  /**
   * Duplicate node into the local DOM below the current item if we can.
   */
  async haxDuplicateNode(node) {
    if (node && node.tagName === "PAGE-BREAK") {
      return false;
    }
    // convert the node to a hax element
    let haxElement = await nodeToHaxElement(node, null);
    // @see haxHooks: preProcessInsertContent
    if (HAXStore.testHook(node, "preProcessInsertContent")) {
      haxElement = await HAXStore.runHook(node, "preProcessInsertContent", [
        haxElement,
        this.activeNode,
      ]);
    }
    if (haxElement.content == haxElement.properties.innerHTML) {
      delete haxElement.properties.innerHTML;
    }
    // convert it back to a clone, seems odd I'm sure but this ensures that all props are copied
    // correctly and that we get a brand new object
    let nodeClone = haxElementToNode({
      tag: haxElement.tag,
      content: haxElement.content,
      properties: haxElement.properties,
    });
    if (
      nodeClone.tagName.toLowerCase() === "webview" &&
      HAXStore._isSandboxed &&
      typeof nodeClone.guestinstance !== typeof undefined
    ) {
      delete nodeClone.guestinstance;
    }
    // shouldn't be possible but might as well check
    if (node !== null) {
      node.parentNode.insertBefore(nodeClone, node.nextSibling);
    } else {
      node.parentNode.appendChild(nodeClone);
    }
    HAXStore.activeNode = nodeClone;
    return true;
  }
  /**
   * Hide all context menus.
   */
  hideContextMenus(hidePlate = true) {
    // clear the timeouts for anything that could cause these to reapear
    clearTimeout(gravityScrollTimer);
    clearTimeout(this.__contextVisibleLock);
    clearTimeout(this.__positionContextTimer);
    // primary context menus
    this._hideContextMenu(this.contextMenus.text);

    //TODO
    this.__activeHover = null;
    // secondary menus and clean up areas
    //TODO
    if (hidePlate) {
      this._hideContextMenu(this.contextMenus.plate);
    }
  }
  /**
   * Reposition context menus to match an element.
   */
  positionContextMenus(node = this.activeNode) {
    //console.warn(node);
    // special case for node not matching container yet it being editable
    if (node && node.tagName && this.ready && !this._useristyping) {
      let tag = node.tagName.toLowerCase();
      if (
        HAXStore.elementList &&
        HAXStore.elementList[tag] &&
        HAXStore.elementList[tag].contentEditable &&
        node.getAttribute("data-hax-lock") === null &&
        !node.__haxSourceView &&
        node.parentNode &&
        node.parentNode.getAttribute("data-hax-lock") === null
      ) {
        node.setAttribute("contenteditable", true);
      } else {
        node.removeAttribute("contenteditable");
      }
      // sanity chekc and ensure we are not told to lock position of all menus
      clearTimeout(this.__positionContextTimer);
      this.__positionContextTimer = setTimeout(() => {
        if (!HAXStore._lockContextPosition) {
          // menu width starts out w/ the plate context which is a set size
          let tag = node.tagName.toLowerCase();
          if (HAXStore._isSandboxed && tag === "webview") {
            tag = "iframe";
          }
          if (!!node && node.tagName !== "PAGE-BREAK") {
            this._showContextMenu(this.contextMenus.plate);
          } else {
            this._hideContextMenu(this.contextMenus.plate);
          }
          // try and work against anything NOT a P tag
          let props = HAXStore.elementList[tag];
          if (
            typeof props !== typeof undefined &&
            !HAXStore.isTextElement(node)
          ) {
            // hide text
            this._hideContextMenu(this.contextMenus.text);
            props.element = node;
          } else {
            this._showContextMenu(this.contextMenus.text);
            // text menu can expand based on selection
          }
          let inlineGizmo =
            props &&
            props.gizmo &&
            (props.gizmo.handles || []).filter(
              (handle) => (handle || {}).type === "inline",
            ).length > 0;
          if (!props || props.editingElement == "core") {
            // hide menu if we have active on a list item
            // special case because it should not be moved anywhere or have these
            // operations shown as it only makes sense as part of something larger
            // ul / ol which I believe is the ONLY tag that works this way
            if (
              this.activeNode &&
              (this.activeNode.tagName === "LI" ||
                this._HTMLInlineTextDecorationTest(this.activeNode))
            ) {
              this.canMoveElement = false;
            } else {
              this.canMoveElement = true;
            }
          } else {
            setTimeout(() => {
              if ((node && node.parentNode) || !inlineGizmo) {
                this.canMoveElement = true;
              }
            }, 250);
          }
        }
        // the block may be drawn somewhere else now (an image moved within
        // a gallery is drawn by another tile)
        if (!this.viewSourceToggle && node === this.activeNode) {
          this.contextMenus.parent.target = this._contextTarget(node);
        }
        // the bar's real height is known now (it wraps on narrow screens)
        if (node === this.activeNode) this._reserveBarRoom(node);
        this.contextMenus.parent.setPosition();
      }, 50);
    }
  }
  /**
   * No idea how to describe these name wise but basically we want to only
   * show the menus when we need them. This toggle allows us the ability
   * to hide the context menus while the user is engaged in typing or
   * other actions where the in-context menus are distracting
   */
  __addActiveVisible() {
    for (let i in this.contextMenus) {
      if (i != "add" || this.__activeHover) {
        this.contextMenus[i].classList.add("hax-context-menu-active");
      }
    }
  }
  __dropActiveVisible() {
    for (let i in this.contextMenus) {
      this.contextMenus[i].classList.remove("hax-context-menu-active");
    }
    // force hiding add menu
    this.__activeHover = null;
  }
  /**
   * Move grid plate around
   */
  haxMoveGridPlate(node, direction = 1) {
    // menu is actually in the element for render purposes
    // support moving things multiple directions
    this.___moveLock = true;
    let parent = !node ? undefined : node.parentNode,
      target =
        direction > 0 ? node.nextElementSibling : node.previousElementSibling,
      slots = this.__layoutSlots(parent) || [],
      slot = node.getAttribute("slot"),
      index = slot ? slots.indexOf(slot) : -1,
      move = slots[index + direction];
    if (
      direction < 0 &&
      target &&
      target.tagName === "PAGE-BREAK" &&
      parent === this
    ) {
      return true;
    }
    if (!!target && (!slot || slot === target.getAttribute("slot"))) {
      //move within a slot
      parent.insertBefore(
        node,
        direction > 0 ? target.nextElementSibling : target,
      );
    } else if (move) {
      //move slot
      node.setAttribute("slot", move);
    } else if (node && parent && parent !== this) {
      //move out of layout
      ((target = direction > 0 ? parent.nextElementSibling : parent),
        (move = parent.getAttribute("slot")));
      if (target) {
        parent.parentNode.insertBefore(node, target);
        if (move) node.setAttribute("slot", move);
      }
    }
    // Signal that we're manipulating active node to prevent MutationObserver interference
    this._contentState.setState("activeNodeChanging", true);

    // Use requestAnimationFrame to wait for DOM to settle after insertBefore
    requestAnimationFrame(() => {
      HAXStore.activeNode = node;
      this.scrollHere(node);
      this.__focusLogic(node);
      this._contentState.setState("activeNodeChanging", false);
    });
    return true;
  }
  /**
   * Inject / modify a grid plate where something currently lives
   */
  async haxGridPlateOps(add = true, side = "right", node = this.activeNode) {
    if (node && node.tagName === "PAGE-BREAK") {
      return;
    }
    // by design, we will prevent grid nesting because it's... ridiculous
    if (
      node.tagName !== "GRID-PLATE" &&
      node.parentNode.tagName === "GRID-PLATE"
    ) {
      node = node.parentNode;
    }
    // allow splitting the grid plate that is already there
    let changed = false;
    if (node.tagName === "GRID-PLATE") {
      if (add) {
        switch (node.layout) {
          case "2-1":
            node.layout = "2-1-1";
            changed = true;
            break;
          case "1-2":
            node.layout = "1-2-1";
            changed = true;
            break;
          case "3-1":
            node.layout = "2-1-1";
            changed = true;
            break;
          case "1-3":
            node.layout = "1-1-2";
            changed = true;
            break;
          case "2-1-1":
          case "1-2-1":
          case "1-1-2":
          case "2-1-2":
            node.layout = "1-1-1-1";
            changed = true;
            break;
          case "1":
            node.layout = "1-1";
            changed = true;
            break;
          case "1-1":
            node.layout = "1-1-1";
            changed = true;
            break;
          case "1-1-1":
            node.layout = "1-1-1-1";
            changed = true;
            break;
        }
      } else {
        switch (node.layout) {
          case "2-1":
          case "1-2":
          case "1-3":
          case "3-1":
          case "1-1":
          case "1": {
            // implies we are removing the grid plate
            let cloneEl;
            await node.childNodes.forEach((el) => {
              // verify its a tag
              if (el.tagName) {
                // remove slot name
                cloneEl = el.cloneNode(true);
                if (node.getAttribute("slot")) {
                  cloneEl.setAttribute("slot", node.getAttribute("slot"));
                } else {
                  cloneEl.removeAttribute("slot");
                }
                node.parentNode.insertBefore(cloneEl, node);
              }
            });
            // whatever was moved out last use as active now
            HAXStore.activeNode = cloneEl;
            setTimeout(() => {
              node.remove();
            }, 0);
            changed = true;
            break;
          }
          case "1-1-1":
            node.layout = "1-1";
            changed = true;
            break;
          case "1-1-1-1":
            node.layout = "1-1-1";
            changed = true;
            break;
          case "2-1-1":
            node.layout = "2-1";
            changed = true;
            break;
          case "1-2-1":
          case "1-1-2":
            node.layout = "1-2";
            changed = true;
            break;
          case "2-1-2":
            node.layout = "1-1";
            changed = true;
            break;
        }
      }
      // if left, nudge everything over 1, right simple
      if (changed) {
        if (side == "left") {
          node.childNodes.forEach((el) => {
            if (el.tagName) {
              let s =
                parseInt(el.getAttribute("slot").replace("col-", ""), 10) + 1;
              el.setAttribute("slot", `col-${s}`);
            }
          });
        }
      }
    } else {
      // make a new grid plate, default to 3 columns and put this in the middle
      // that way they get a common expectation of offsetting material visually
      let grid = globalThis.document.createElement("grid-plate");
      grid.layout = "1-2-1";
      grid.disableResponsive = true;
      if (node.getAttribute("slot")) {
        grid.setAttribute("slot", node.getAttribute("slot"));
      }
      let tmp = node.cloneNode(true);
      tmp.setAttribute("slot", "col-2");
      grid.appendChild(tmp);
      node.parentNode.insertBefore(grid, node);

      // Wait for grid-plate to upgrade, then apply editable state
      await this.__applyNodeEditableStateWhenReady(grid, this.editMode);

      setTimeout(() => {
        node.remove();
      }, 0);
    }
    // edge case where we need to force form to update
    await HAXStore.refreshActiveNodeForm();
  }
  /**
   * Convert an element from one tag to another.
   */
  haxReplaceNode(node, replacement) {
    // Switch, try loop in case we screwed up elsewhere
    try {
      if (node == null) {
        node = this.__oldActiveNode;
      }
      if (!node.replaceWith && HAXStore._tmpRange) {
        node = HAXStore._tmpRange;
        HAXStore._tmpRange = null;
      }
      // test for slots to match
      if (node && node.getAttribute && node.getAttribute("slot") != null) {
        replacement.setAttribute("slot", node.getAttribute("slot"));
      }
      removeBadJSEventAttributes(replacement);
      node.replaceWith(replacement);
      if (this.editMode) {
        this.__applyNodeEditableStateWhenReady(replacement, this.editMode);
      }
    } catch (e) {
      console.warn(e);
    }
    return replacement;
  }
  /**
   * Convert an element from one tag to another.
   */
  haxChangeTagName(node, tagName, maintainContent = true) {
    if (!node || !node.tagName) {
      return false;
    }
    // If the command is indent or outdent, check the list type of the active node
    let command;
    if (tagName == "indent" || tagName == "outdent") {
      command = tagName;
      tagName = node.tagName;
    }

    // Create a replacement tag of the desired type
    let replacement = globalThis.document.createElement(tagName);

    // Store slot attribute early to ensure it's preserved
    const originalSlot = node.getAttribute("slot");

    // Apply style guide defaults for heading and other elements during block conversion
    const styleGuideOverride = HAXStore._getStyleGuideSchemaOverride(tagName);
    if (
      styleGuideOverride &&
      styleGuideOverride.demoSchema &&
      styleGuideOverride.demoSchema[0]
    ) {
      const demo = styleGuideOverride.demoSchema[0];
      if (demo.properties) {
        // Apply style guide properties first
        for (let prop in demo.properties) {
          const attributeName = prop.replace(
            /([A-Z])/g,
            (g) => `-${g[0].toLowerCase()}`,
          );
          replacement.setAttribute(attributeName, demo.properties[prop]);
        }
      }
    }

    // Grab all of the original's attributes, and pass them to the replacement
    // These will override style guide defaults if they exist
    for (let i = 0, l = node.attributes.length; i < l; ++i) {
      let nodeName = node.attributes.item(i).nodeName;
      let value = node.attributes.item(i).value;
      try {
        replacement.setAttribute(nodeName, value);
      } catch (e) {
        console.warn(node.attributes);
        console.warn(e);
      }
    }

    // attributes that only mean something for the old kind of block do not
    // carry over: heading treatments (vert / horz-*) are not list styles and
    // ul and ol styles differ, and data-original-level is for headings only
    const blockFamily = (tag) => {
      const t = (tag || "").toUpperCase();
      if (/^H[1-6]$/.test(t)) return "heading";
      if (t === "UL" || t === "OL") return t;
      return "other";
    };
    if (blockFamily(node.tagName) !== blockFamily(tagName)) {
      const guide =
        styleGuideOverride &&
        styleGuideOverride.demoSchema &&
        styleGuideOverride.demoSchema[0] &&
        styleGuideOverride.demoSchema[0].properties
          ? styleGuideOverride.demoSchema[0].properties
          : {};
      if (guide.designTreatment || guide["data-design-treatment"]) {
        replacement.setAttribute(
          "data-design-treatment",
          guide.designTreatment || guide["data-design-treatment"],
        );
      } else {
        replacement.removeAttribute("data-design-treatment");
      }
    }
    if (blockFamily(tagName) !== "heading") {
      replacement.removeAttribute("data-original-level");
    }

    // Ensure slot attribute is explicitly preserved for grid plate elements
    if (originalSlot && HAXStore.isGridPlateElement(node.parentElement)) {
      replacement.setAttribute("slot", originalSlot);
    }

    let rng = null;
    let currentNode = null;
    if (command === "indent" || command === "outdent") {
      rng = HAXStore.getRange();
      if (
        rng &&
        rng.commonAncestorContainer &&
        rng.commonAncestorContainer.parentNode
      ) {
        currentNode = rng.commonAncestorContainer.parentNode;
      } else if (rng && rng.anchorNode && rng.anchorNode.nodeType === 1) {
        currentNode = rng.anchorNode;
      } else if (rng && rng.anchorNode && rng.anchorNode.parentNode) {
        currentNode = rng.anchorNode.parentNode;
      } else if (
        node.parentNode &&
        node.parentNode.tagName &&
        node.parentNode.tagName === "LI"
      ) {
        currentNode = node.parentNode;
      } else {
        currentNode = node;
      }
    }
    switch (command) {
      case "indent":
        if (!currentNode || !currentNode.parentNode) {
          return node;
        }
        wrap(currentNode, replacement);
        return replacement;
      case "outdent": {
        if (!currentNode || !currentNode.parentNode) {
          return node;
        }
        // validate tag name exists in case of broken DOM
        let bodyNode = currentNode;
        while (
          bodyNode &&
          typeof bodyNode.tagName !== "undefined" &&
          bodyNode.tagName !== "HAX-BODY"
        ) {
          if (
            bodyNode.parentNode &&
            typeof bodyNode.parentNode.tagName !== "undefined" &&
            bodyNode.parentNode.tagName === "HAX-BODY"
          )
            break;

          bodyNode = bodyNode.parentNode;
        }

        // If hax-body isn't the next parent
        if (currentNode.parentNode && currentNode.parentNode !== bodyNode) {
          const parentNode = currentNode.parentNode;
          const grandparentNode = currentNode.parentNode.parentNode;

          if (currentNode.previousElementSibling) {
            const prevParent = parentNode.previousElementSibling;
            // If the previous parent container is a matching list type, append to it in order
            if (prevParent && prevParent.tagName === parentNode.tagName) {
              let prevLI = parentNode.firstChild;
              while (prevLI !== currentNode) {
                const isPrev = prevLI.nextElementSibling;
                prevParent.appendChild(parentNode.firstChild);
                prevLI = isPrev;
              }
            } else {
              const beforeNodes = parentNode.cloneNode(false);
              let prevLI = currentNode.previousElementSibling;
              while (prevLI) {
                beforeNodes.prepend(prevLI);
                const isPrev = prevLI.previousElementSibling;
                prevLI = isPrev;
              }
              beforeNodes.removeAttribute("data-hax-active");
              grandparentNode.insertBefore(beforeNodes, parentNode);
            }
          }

          if (currentNode.nextElementSibling) {
            const nextParent = parentNode.nextElementSibling;
            // If the next parent container is a matching list type, prepend to it in order
            if (nextParent && nextParent.tagName === parentNode.tagName) {
              let nextLI = parentNode.lastChild;
              while (nextLI !== currentNode) {
                const isNext = nextLI.previousElementSibling;
                nextParent.prepend(nextLI);
                nextLI = isNext;
              }
            } else {
              const afterNodes = parentNode.cloneNode(false);
              let nextLI = currentNode.nextElementSibling;
              while (nextLI) {
                const isNext = nextLI.nextElementSibling;
                afterNodes.appendChild(nextLI);
                nextLI = isNext;
              }
              afterNodes.removeAttribute("data-hax-active");
              // If no nextSibling, nextParent is null and insertBefore acts like appendChild
              grandparentNode.insertBefore(afterNodes, nextParent);
            }
          }
          // Unwrap original UL/OL
          unwrap(parentNode);

          // If we're outdenting into a paragraph, the LI tag shouldn't be preserved
          if (
            grandparentNode.tagName.toLowerCase() !== "ol" &&
            grandparentNode.tagName.toLowerCase() !== "ul"
          ) {
            const strippedLI = globalThis.document.createElement("p");
            // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
            strippedLI.innerHTML = currentNode.innerHTML.trim();
            this.__removeDirectBreakChildren(strippedLI);
            if (this.__isEffectivelyEmptyTextBlock(strippedLI)) {
              strippedLI.textContent = "";
            }
            currentNode.replaceWith(strippedLI);
            return strippedLI;
          }

          return grandparentNode;
        } else {
          return this.haxChangeTagName(node, "p", true);
        }
      }
      default:
        // Persist contents
        // account for empty list and ordered list items
        if (maintainContent) {
          // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
          replacement.innerHTML = node.innerHTML.trim();
        }
        if (tagName == "ul" || tagName == "ol") {
          // make sure a new list also creates an li
          if (!replacement.innerHTML.includes("<fake-hax-list-break>")) {
            // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
            replacement.innerHTML = "<li>" + node.innerHTML + "</li>";
          } else if (!(
            node.tagName.toLowerCase() === "ul" ||
            node.tagName.toLowerCase() === "ol"
          )) {
            // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
            replacement.innerHTML = node.innerHTML
              .trim()
              .replace(/<fake-hax-list-break>/g, "<li>")
              .replace(/<br><\/fake-hax-list-break>/g, "</li>\n")
              .replace(/<br\/><\/fake-hax-list-break>/g, "</li>\n");
          }
          // when converting to list, ensure slot is on the list, not the items
          if (originalSlot) {
            replacement.setAttribute("slot", originalSlot);
            // remove slot from any child LI elements
            setTimeout(() => {
              Array.from(replacement.children).forEach((child) => {
                if (child.tagName === "LI" && child.getAttribute("slot")) {
                  child.removeAttribute("slot");
                }
              });
            }, 0);
          }
        } else if (
          node.tagName.toLowerCase() === "ul" ||
          node.tagName.toLowerCase() === "ol"
        ) {
          // if we're coming from ul or ol strip out the li tags
          const items = Array.from(node.children).map((child) => {
            const tag = child.tagName.toLowerCase();
            if (tag === "li")
              return (
                "<fake-hax-list-break>" +
                child.innerHTML.trim() +
                "<br/></fake-hax-list-break>"
              );
            else if (tag === "ul" || tag === "ol") return child.outerHTML;
          });
          // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
          replacement.innerHTML = items.join("");
        }
        // Switch!
        try {
          node.replaceWith(replacement);

          if (maintainContent) {
            // Ensure the new element immediately has the correct
            // editable / drag-and-drop state, then route focus
            // through the normal HAX focus logic so activeNode and
            // context menus stay in sync.
            this.__applyNodeEditableStateWhenReady(replacement, this.editMode);
            setTimeout(() => {
              this.__focusLogic(replacement);
            }, 10);
          }
        } catch (e) {
          console.warn(e);
          console.warn(replacement);
          console.warn(node);
        }
        return replacement;
    }
  }
  /**
   * Delete the node passed in
   */
  __nearestEditableSibling(node, direction = "previous") {
    let target = node;
    while (target && target.tagName) {
      if (
        !["PAGE-BREAK", "FAKE-HAX-BODY-END"].includes(target.tagName) &&
        target.tagName.substring(0, 4) !== "HAX-"
      ) {
        return target;
      }
      if (direction === "next") {
        target = target.nextElementSibling;
      } else {
        target = target.previousElementSibling;
      }
    }
    return null;
  }
  __ensureMinimumEditableNode() {
    let hasContent = false;
    const children = this.children ? Array.from(this.children) : [];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (
        child &&
        child.tagName &&
        !["PAGE-BREAK", "FAKE-HAX-BODY-END"].includes(child.tagName) &&
        child.tagName.substring(0, 4) !== "HAX-"
      ) {
        hasContent = true;
        break;
      }
    }
    if (!hasContent) {
      const fallbackNode = this.haxInsert("p", "", {}, null);
      if (fallbackNode && fallbackNode.focus) {
        HAXStore.activeNode = fallbackNode;
        try {
          let range = globalThis.document.createRange();
          let sel = HAXStore.getSelection();
          range.setStart(fallbackNode, 0);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          fallbackNode.focus();
        } catch (e) {
          console.warn(e);
        }
      }
    }
    this.__ensureTrailingTextAffordance();
  }
  haxDeleteNode(node) {
    if (!node || !node.tagName) {
      return false;
    }
    const previous = this.__nearestEditableSibling(
      node.previousElementSibling,
      "previous",
    );
    const next = this.__nearestEditableSibling(node.nextElementSibling, "next");
    if (previous) {
      HAXStore.activeNode = previous;
    } else if (next) {
      HAXStore.activeNode = next;
    }
    try {
      const response = node.remove();
      this.__ensureMinimumEditableNode();
      return response;
    } catch (e) {
      console.warn(e);
    }
  }
  /**
   * Bulk import HTML with option to clear what is currently
   * in the slot of this tag. This also validates tags
   * that are being inserted for security based on the
   * internal whitelist.
   */
  importContent(html, clear = true) {
    // Prevent concurrent imports that could cause double content
    if (this._contentState.getState("importing")) {
      console.warn("Import already in progress, skipping duplicate call");
      return;
    }

    // Signal that content import is starting
    this._contentState.setState("importing", true);

    // kill the slot of the active body, all of it
    if (clear) {
      wipeSlot(this, "*");
    }
    setTimeout(() => {
      let fragment = sanitizeHTMLForImport(html, {
        sanitizeTemplateContents: true,
        encapsulateScriptTags: true,
      });
      while (fragment.firstChild !== null) {
        if (typeof fragment.firstChild.tagName !== typeof undefined) {
          // ensure import doesn't import non-sandbox safe things!
          if (
            HAXStore._isSandboxed &&
            fragment.firstChild.tagName.toLowerCase() === "iframe"
          ) {
            // Create a replacement tag of the desired type
            let replacement = globalThis.document.createElement("webview");
            // Grab all of the original's attributes, and pass them to the replacement
            for (
              let j = 0, l = fragment.firstChild.attributes.length;
              j < l;
              ++j
            ) {
              let nodeName = fragment.firstChild.attributes.item(j).nodeName;
              let value = fragment.firstChild.attributes.item(j).value;
              if (nodeName === "height" || nodeName === "width") {
                replacement.style[nodeName] == value;
              }
              replacement.setAttribute(nodeName, value);
            }
            removeBadJSEventAttributes(replacement);
            this.appendChild(replacement);
          } else {
            this.appendChild(fragment.firstChild);
          }
        } else {
          // @todo might want to support appending or keeping track of comments / non tags
          // but this is not a must have
          fragment.removeChild(fragment.firstChild);
        }
      }

      // Wait for DOM to stabilize before signaling completion
      requestAnimationFrame(async () => {
        this._contentState.setState("importing", false);
        // the block selected before this content was drawn is gone: the tray
        // must not offer its settings (haxtheweb/issues#3559 S101)
        const active = HAXStore.activeNode;
        if (active && active.nodeType && !active.isConnected) {
          HAXStore.activeNode = null;
        }

        // If already in edit mode, reapply edit state to new content
        // This handles save-and-edit case where editMode stays true
        if (this.editMode) {
          this._applyContentEditable(true);

          // Run editModeChanged hooks on new children
          let children =
            this.shadowRoot.querySelector("#body").localName === "slot"
              ? this.shadowRoot
                  .querySelector("#body")
                  .assignedNodes({ flatten: true })
              : [];
          if (children.length === 0) {
            children = this.shadowRoot.querySelector("#body").children;
          }
          for (let i = 0; i < children.length; i++) {
            await HAXStore.runHook(children[i], "editModeChanged", [true]);
          }
        }

        // Dispatch event for external listeners (optional)
        this.dispatchEvent(
          new CustomEvent("hax-body-content-ready", {
            bubbles: true,
            composed: true,
            detail: { body: this },
          }),
        );
      });
    }, 0);
  }
  /**
   * ensures that all slots in a grid follow the expected order
   * @param {object} grid
   * @returns
   */
  sortGridSlots(grid = this.activeNode) {
    let schema = HAXStore.haxSchemaFromTag(grid.tagName);
    if (schema.type !== "grid") return;
    let slots =
      grid.tagName === "GRID-PLATE"
        ? grid.layout.split("-").map((col, i) => `col-${i}`)
        : HAXStore.slotsFromSchema(schema).map((slot) => slot.slot);
    slots.reverse().forEach((slot, i) => {
      if (i == 0) {
        grid
          .querySelectorAll(`[slot=${slot}]`)
          .forEach((node) => grid.append(node));
      } else {
        [...grid.querySelectorAll(`[slot=${slot}]`)]
          .reverse()
          .forEach((node) => grid.insertBefore(node, grid.firstChild));
      }
    });
  }
  /**
   * Respond to hax operations.
   */
  async _haxContextOperation(e) {
    let detail = e.detail,
      eventPath = normalizeEventPath(e),
      slot =
        !eventPath || !eventPath[0]
          ? undefined
          : eventPath[0].getAttribute("data-slot");
    // support a simple insert event to bubble up or everything else
    switch (detail.eventName) {
      case "insert-above-active":
        if (this.activeNode) {
          // Insert a paragraph directly above the active node.
          // haxInsert will handle editable state and focusing the
          // new paragraph; the explicit __addAbove flag ensures
          // insertion lands directly above regardless of any
          // leftover drag-and-drop positioning state.
          this.__addAbove = true;
          this.haxInsert("p", "", {}, this.activeNode);
        } else {
          // No active node yet; create a new paragraph at the end of
          // the body and focus it so the user can start typing.
          const p = globalThis.document.createElement("p");
          this.appendChild(p);
          this.__applyNodeEditableStateWhenReady(p, this.editMode);
          this.__focusLogic(p);
          this.scrollHere(p);
        }
        break;
      case "insert-below-active":
        // Explicitly insert below the active node, regardless of any
        // leftover drag-and-drop positioning state.
        this.__addAbove = false;
        this.haxInsert("p", "", {}, this.activeNode);
        break;
      case "move-to-slot":
        if (
          slot &&
          this.activeNode &&
          HAXStore.isGridPlateElement(this.activeNode.parentNode)
        ) {
          this.activeNode.slot = slot;
          this.sortGridSlots(this.activeNode.parentNode);
        }
        break;
      case "insert-into-active":
        if (
          slot &&
          this.activeNode &&
          HAXStore.isGridPlateElement(this.activeNode)
        ) {
          let p = globalThis.document.createElement("p");
          p.slot = slot;
          this.activeNode.append(p);
          this.haxInsert("p", "", { slot: slot }, p);
          p.remove();
          this.sortGridSlots();
        }
        break;

      case "hax-select-grid":
        if (eventPath[0] && eventPath[0].eventData) {
          let target = eventPath[0].eventData;
          this.setActiveNode(target, true);
          this.positionContextMenus(target);
        }
        break;

      case "hax-select-grid-item":
        if (eventPath[0] && eventPath[0].eventData) {
          let data = eventPath[0].eventData,
            target = data.target,
            slot = data.slot,
            i = data.index,
            grid = data.grid,
            //object with parent's settings to make slot editable
            editMode = data.editMode,
            //if slot is not visible in editode
            invisible = data.invisible,
            //where to set focus
            focusTarget = invisible
              ? grid
              : [...grid.children].filter((child) =>
                  !slot || slot === ""
                    ? !child.slot || child.slot === ""
                    : child.slot === slot,
                )[i] || target,
            //sets active node and positions accordingly
            nodePosition = (node = target) => {
              this.setActiveNode(node, true);
              this.positionContextMenus(node);
            };
          //some slots may not always be visible and
          //require temporary changes to parent grid's properties
          //so they can be visible and editable
          if (grid && editMode) {
            this.setSlotEditMode(grid, editMode, focusTarget);
            //make sure we target correct slot after dom changes
            //setTimeout(targetItem(), 500);
          } else {
            nodePosition();
          }
        }
        break;
      case "hax-edit-element-toggle":
        if (eventPath[0] && eventPath[0].eventData) {
          let data = eventPath[0].eventData;
          if (data && data.target && data.editMode)
            this.toggleElementEditMode(data.target, data.editMode);
        }
        break;
      case "hax-source-view-toggle":
        if (!this.activeNode.__haxSourceView) {
          this.activeNode.__haxSourceView = true;
          HAXStore.activeEditingElement =
            globalThis.document.createElement("code-editor");
          HAXStore.activeEditingElement.language = "html";
          HAXStore.activeEditingElement.title = "";
          HAXStore.activeEditingElement.theme = this._haxUiIsDark()
            ? "vs-dark"
            : "vs";
          HAXStore.activeEditingElement.fontSize = 12;
          HAXStore.activeEditingElement.wordWrap = true;
          this.viewSourceToggle = true;
          // could be 1st time this shows up so ensure we import
          import("@haxtheweb/code-editor/code-editor.js");
          // test for slots to match to ensure this is maintained
          if (
            this.activeNode.getAttribute &&
            this.activeNode.getAttribute("slot") != null
          ) {
            HAXStore.activeEditingElement.setAttribute(
              "slot",
              this.activeNode.getAttribute("slot"),
            );
          }
          this.__ignoreActive = true;
          this.activeNode.removeAttribute("contenteditable");
          this.__applyDragDropState(this.activeNode, false);
          this.activeNode.removeAttribute("data-hax-active");
          // this is converting it to HTML, even if temporarily
          // so make sure we treat it like HTML
          // @see haxHooks: preProcessNodeToContent
          if (HAXStore.testHook(this.activeNode, "preProcessNodeToContent")) {
            HAXStore.activeNode = await HAXStore.runHook(
              this.activeNode,
              "preProcessNodeToContent",
              [this.activeNode],
            );
          }
          // the editor shows the block's own HTML: editing-only attributes
          // are put back by the editable state when the edit ends
          this._stripEditorAttributes(this.activeNode);
          this._sizeSourceEditor(
            HAXStore.activeEditingElement,
            this.activeNode,
          );
          wrap(this.activeNode, HAXStore.activeEditingElement);
          HAXStore.activeEditingElement.focus();
        } else {
          this.activeNode.__haxSourceView = false;
          // run internal state hook if it exist and if we get a response
          let replacement = await HAXStore.runHook(
            HAXStore.activeEditingElement,
            "activeElementChanged",
            [this.activeNode, false],
          );
          let oldSchema = {};
          if (this.activeNode && this.activeNode.tagName) {
            oldSchema = HAXStore.haxSchemaFromTag(
              this.activeNode.tagName.toLowerCase(),
            );
          } else if (
            this.activeNode.parentElement &&
            this.activeNode.parentElement.tagName
          ) {
            oldSchema = HAXStore.haxSchemaFromTag(
              this.activeNode.parentElement.tagName.toLowerCase(),
            );
          }
          // test for slots to match to ensure this is maintained
          if (
            this.activeNode &&
            this.activeNode.getAttribute &&
            this.activeNode.getAttribute("slot") != null
          ) {
            replacement.setAttribute(
              "slot",
              this.activeNode.getAttribute("slot"),
            );
          }
          // clean up from possible clone of settings we don't allow cloning
          // haxProperties supports element saying what internals it needs
          // garbage collected
          if (
            oldSchema.saveOptions &&
            oldSchema.saveOptions.unsetAttributes &&
            oldSchema.saveOptions.unsetAttributes.length
          ) {
            for (let i in oldSchema.saveOptions.unsetAttributes) {
              replacement.removeAttribute(
                oldSchema.saveOptions.unsetAttributes[i],
              );
            }
          }
          removeBadJSEventAttributes(replacement);
          // this implies there was a replacement had AND that this response HTML object
          // is different than what was passed in. In this instance we will end up
          // firing the unwrap to unpeal the element w/ the new content but
          // we need to ensure that the event binding is correctly applied
          this.__applyNodeEditableState(replacement, this.editMode);
          unwrap(HAXStore.activeEditingElement);
          HAXStore.activeEditingElement = null;
          this.viewSourceToggle = false;
        }
        break;
      // leave the HTML editor without applying what was typed
      case "hax-source-view-cancel":
        if (
          this.activeNode &&
          this.activeNode.__haxSourceView &&
          HAXStore.activeEditingElement
        ) {
          const node = this.activeNode;
          node.__haxSourceView = false;
          unwrap(HAXStore.activeEditingElement);
          HAXStore.activeEditingElement = null;
          this.viewSourceToggle = false;
          this.__applyNodeEditableState(node, this.editMode);
          HAXStore.activeNode = node;
          this.positionContextMenus(node);
        }
        break;
      case "hax-full-text-editor-toggle":
        if (!this.activeNode.__haxSourceView) {
          this.activeNode.__haxSourceView = true;
          // could be 1st time this shows up so ensure we import
          import("@haxtheweb/rich-text-editor/rich-text-editor.js").then(() => {
            HAXStore.activeEditingElement =
              globalThis.document.createElement("rich-text-editor");
            HAXStore.activeEditingElement.type =
              "rich-text-editor-toolbar-full";
            // test for slots to match to ensure this is maintained
            if (
              this.activeNode.getAttribute &&
              this.activeNode.getAttribute("slot") != null
            ) {
              HAXStore.activeEditingElement.setAttribute(
                "slot",
                this.activeNode.getAttribute("slot"),
              );
            }
            this.__ignoreActive = true;
            this.activeNode.removeAttribute("contenteditable");
            this.__applyDragDropState(this.activeNode, false);
            this.activeNode.removeAttribute("data-hax-active");
            wrap(this.activeNode, HAXStore.activeEditingElement);
            this.viewSourceElement = HAXStore.activeEditingElement;
          });
        } else {
          this.activeNode.__haxSourceView = false;
          // run internal state hook if it exist and if we get a response
          let replacement = await HAXStore.runHook(
            HAXStore.activeEditingElement,
            "activeElementChanged",
            [this.activeNode, false],
          );
          let oldSchema = HAXStore.haxSchemaFromTag(
            this.activeNode.tagName.toLowerCase(),
          );
          // test for slots to match to ensure this is maintained
          if (
            this.activeNode &&
            this.activeNode.getAttribute &&
            this.activeNode.getAttribute("slot") != null
          ) {
            replacement.setAttribute(
              "slot",
              this.activeNode.getAttribute("slot"),
            );
          }
          // clean up from possible clone of settings we don't allow cloning
          // haxProperties supports element saying what internals it needs
          // garbage collected
          if (
            oldSchema.saveOptions &&
            oldSchema.saveOptions.unsetAttributes &&
            oldSchema.saveOptions.unsetAttributes.length
          ) {
            for (let i in oldSchema.saveOptions.unsetAttributes) {
              replacement.removeAttribute(
                oldSchema.saveOptions.unsetAttributes[i],
              );
            }
          }
          // this implies there was a replacement had AND that this response HTML object
          // is different than what was passed in. In this instance we will end up
          // firing the unwrap to unpeal the element w/ the new content but
          // we need to ensure that the event binding is correctly applied
          this.__applyNodeEditableState(replacement, this.editMode);
          unwrap(HAXStore.activeEditingElement);
          HAXStore.activeEditingElement = null;
          this.viewSourceElement = HAXStore.activeEditingElement;
        }
        break;
      // text based operations for primitives
      case "text-tag":
        // trigger the default selected value in context menu to match
        HAXStore.activeNode = this.haxChangeTagName(
          this.activeNode,
          detail.value,
        );
        this.positionContextMenus();
        this._motionLand(HAXStore.activeNode);
        break;
      case "text-tag-ul":
        // trigger the default selected value in context menu to match
        this.contextMenus.text.realSelectedValue = "ul";
        HAXStore.activeNode = this.haxChangeTagName(this.activeNode, "ul");
        this.positionContextMenus();
        this._motionLand(HAXStore.activeNode);
        break;
      case "text-tag-ol":
        // trigger the default selected value in context menu to match
        this.contextMenus.text.realSelectedValue = "ol";
        HAXStore.activeNode = this.haxChangeTagName(this.activeNode, "ol");
        this.positionContextMenus();
        this._motionLand(HAXStore.activeNode);
        break;
      // grid plate based operations
      // allow for transforming this haxElement into another one
      case "hax-plate-create-right":
        this.haxGridPlateOps();
        break;
      case "hax-plate-remove-right":
        this.haxGridPlateOps(false);
        break;
      // duplicate the active item or container
      case "hax-plate-duplicate":
        if (await this.haxDuplicateNode(this.activeNode)) {
          const copy = HAXStore.activeNode;
          this._motionGrowIn(copy);
          this._motionLand(copy);
        }
        break;
      case "hax-plate-delete":
        if (this.activeNode != null) {
          const doomed = this.activeNode;
          this._sound("delete");
          this._motionHatch(null, false);
          await this._motionCollapse(doomed);
          this.haxDeleteNode(doomed);
        }
        break;
      case "hax-plate-up":
        if (
          this.activeNode.previousElementSibling &&
          this.activeNode.previousElementSibling.tagName !== "PAGE-BREAK"
        ) {
          const rects = this._motionCapture(this.activeNode.parentNode);
          const moved = this.activeNode;
          const glide = this._barGlideStart();
          this.haxMoveGridPlate(moved, -1);
          this._barGlideTo(glide);
          this._motionPlay(rects);
          this._motionLand(moved);
        }
        break;
      case "hax-plate-down":
        if (this.activeNode.nextElementSibling) {
          const rects = this._motionCapture(this.activeNode.parentNode);
          const moved = this.activeNode;
          const glide = this._barGlideStart();
          this.haxMoveGridPlate(moved);
          this._barGlideTo(glide);
          this._motionPlay(rects);
          this._motionLand(moved);
        }
        break;
      // the bar's Remove was pressed once: show what would go
      case "hax-plate-delete-arm":
        this._sound("warn");
        this._motionHatch(this.activeNode, true);
        break;
      case "hax-plate-delete-disarm":
        this._motionHatch(null, false);
        break;
      case "hax-plate-layout":
        if (this.activeNode && detail.value) {
          this.haxSetGridLayout(this.activeNode, detail.value);
        }
        break;
      case "hax-make-gallery":
        if (this._isLooseImage(this.activeNode)) {
          this.haxMakeImageGallery([this.activeNode]);
        }
        break;
      case "hax-split-gallery": {
        const node = this.activeNode;
        const gallery =
          node && node.tagName === "IMAGE-GALLERY"
            ? node
            : node &&
                node.parentNode &&
                node.parentNode.tagName === "IMAGE-GALLERY"
              ? node.parentNode
              : null;
        if (gallery) {
          this.haxSplitImageGallery(gallery);
        }
        break;
      }
      case "hax-text-align":
        if (this.activeNode && this.activeNode.setAttribute) {
          if (detail.value) {
            this.activeNode.setAttribute("data-text-align", detail.value);
          } else {
            this.activeNode.removeAttribute("data-text-align");
          }
          this._motionLand(this.activeNode);
          this.positionContextMenus();
        }
        break;
      // insert one of the common blocks above or below the active block
      case "insert-block":
        if (detail.value && detail.value.tag) {
          const tag = detail.value.tag;
          let content = "",
            properties = {};
          if (tag === "ul" || tag === "ol") {
            content = "<li></li>";
          } else if (
            tag.indexOf("-") !== -1 &&
            HAXStore.elementList &&
            HAXStore.elementList[tag] &&
            HAXStore.elementList[tag].demoSchema &&
            HAXStore.elementList[tag].demoSchema[0]
          ) {
            const demo = HAXStore.elementList[tag].demoSchema[0];
            content = demo.content || "";
            properties = { ...(demo.properties || {}) };
          }
          this.__addAbove = !!detail.value.above;
          const node = this.haxInsert(
            tag,
            content,
            properties,
            this.activeNode,
          );
          if (node && node.isConnected) {
            this._motionGrowIn(node);
            this._motionLand(node);
          }
        }
        break;
      // Blocks… opens the Blocks tray; what is picked lands above or below
      case "insert-block-picker":
        this.__addAbove = !!(detail.value && detail.value.above);
        if (HAXStore.haxTray) {
          HAXStore.haxTray.trayDetail = "content-add";
          HAXStore.haxTray.collapsed = false;
        }
        break;
      case "content-edit":
        if (HAXStore.haxTray.trayDetail === "content-edit") {
          HAXStore.haxTray.collapsed = false;
        }
        HAXStore.haxTray.trayDetail = "content-edit";
        break;
      case "super-daemon": {
        const rng = HAXStore.getRange();
        SuperDaemonInstance.mini = true;
        SuperDaemonInstance.activeRange = rng;
        SuperDaemonInstance.activeSelection = HAXStore.getSelection();
        let active = this.activeNode;
        if (rng.commonAncestorContainer.tagName) {
          active = rng.commonAncestorContainer;
        } else if (
          rng.commonAncestorContainer.parentNode &&
          rng.commonAncestorContainer.parentNode.tagName
        ) {
          active = rng.commonAncestorContainer.parentNode;
        }
        SuperDaemonInstance.activeNode = active;
        SuperDaemonInstance.runProgram(active.textContent.trim(), "*");
        SuperDaemonInstance.open();
        break;
      }
      case "hide-context-menus":
        this.hideContextMenus();
        break;
    }
  }

  /**
   * Item has gained focus, change active element to match
   */
  _focusIn(e) {
    if (!this.__mouseDown) {
      if (this.__focusLogic(e.target)) {
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    }
  }
  /**
   * Focus a target and update the data model to reflect this.
   * This helps ensure that keyboard and non click based focusing
   * registers the same as click events
   * @param target object - dom node to focus on
   * @param autoFocus boolean - whether to auto focus / place cursor
   */
  __focusLogic(target, autoFocus = true) {
    let stopProp = false;
    // while a block's HTML is being edited, other blocks wait: the bar asks
    // to apply or cancel first
    if (
      this.viewSourceToggle &&
      HAXStore.activeEditingElement &&
      target &&
      !HAXStore.activeEditingElement.contains(target) &&
      !target.haxUIElement
    ) {
      if (this.contextMenus && this.contextMenus.plate) {
        this.contextMenus.plate.attention();
      }
      return true;
    }
    // only worry about these when we are in edit mode
    // and there is no drawer open
    if (this.editMode && !this.__tabTrap) {
      let containerNode = target;
      // edge case, thing selected is inside a paragraph tag
      // HTML is stupid and allows this
      if (
        containerNode.tagName === "SPAN" &&
        HAXStore.isTextElement(containerNode.parentNode) &&
        containerNode.parentNode.getAttribute &&
        (containerNode.parentNode.getAttribute("slot") === "" ||
          containerNode.parentNode.getAttribute("slot") == null)
      ) {
        containerNode = target.parentNode;
      }
      // List items weird to work with unless we're activating their parent
      // as it's a tag that contains new tags over and oveer
      else if (
        containerNode.tagName === "LI" &&
        HAXStore.isTextElement(containerNode.parentNode) &&
        ["UL", "OL"].includes(containerNode.parentNode.tagName)
      ) {
        containerNode = target.parentNode;
      }
      let activeNode = null;
      // ensure this is valid
      if (
        this._validElementTest(containerNode) &&
        containerNode.parentNode &&
        containerNode.parentNode.tagName
      ) {
        // keep looking til we are juuuust below the container
        // @notice this is where we force a selection on highest level
        // of the document unless we have a special common case
        // where we have a valid element yet the parent is a paragraph
        if (
          containerNode.parentNode.tagName === "P" &&
          containerNode.parentNode.getAttribute("slot") === "" &&
          !HAX_INLINE_TEXT_TAGS.has(containerNode.tagName)
        ) {
          activeNode = containerNode;
          stopProp = true;
        } else {
          while (
            containerNode.parentNode &&
            containerNode.parentNode.tagName &&
            containerNode.parentNode.tagName !== "HAX-BODY"
          ) {
            // make sure active is set after closest legit element
            if (
              activeNode === null &&
              !HAX_INLINE_TEXT_TAGS.has(containerNode.tagName)
            ) {
              activeNode = containerNode;
            }
            containerNode = containerNode.parentNode;
          }
          // case with simple element
          if (activeNode === null) {
            activeNode = containerNode;
          }
          // we only allow disconnected node from container when
          // the container is a grid plate
          else if (!HAXStore.isGridPlateElement(containerNode)) {
            /*activeNode = containerNode;*/
          }
        }
        // ensure this is a tag we care about / have support for and
        // that it is a new value
        if (
          this.activeNode &&
          this.activeNode.parentNode !== containerNode &&
          !containerNode.classList.contains("ignore-activation")
        ) {
          stopProp = true;
        } else if (
          containerNode.haxUIElement ||
          containerNode.classList.contains("ignore-activation")
        ) {
          stopProp = true;
        }
        // test for ignore edge case. Only a block in this body becomes the
        // active node: a target outside it (the selection left in a field
        // elsewhere on the page, or in another HAX body such as a site
        // region open in place) walks up past every HAX-BODY and would
        // otherwise make a page element like site-region "active"
        if (
          this.contains(activeNode) &&
          !activeNode.haxUIElement &&
          !activeNode.classList.contains("ignore-activation")
        ) {
          HAXStore.activeNode = activeNode;
          this.__syncDataHaxEmpty(activeNode);
          setTimeout(() => {
            if (
              autoFocus &&
              !this.__mouseDown &&
              HAXStore.isTextElement(activeNode)
            ) {
              try {
                // this runs a moment after the focus that asked for it: a
                // caret already in the block is where the user put it, so
                // only a block without one gets it at the start. It is set
                // either way: the block stops being its own editing area as
                // the page becomes one, which drops focus, and setting the
                // caret is what brings focus back
                let sel = HAXStore.getSelection();
                let range =
                  sel.rangeCount &&
                  sel.anchorNode &&
                  this.activeNode.contains(sel.anchorNode)
                    ? sel.getRangeAt(0).cloneRange()
                    : null;
                if (!range) {
                  range = globalThis.document.createRange();
                  range.setStart(this.activeNode, 0);
                  range.collapse(true);
                }
                sel.removeAllRanges();
                sel.addRange(range);
                // preventScroll during edit-mode transitions so focus doesn't
                // scroll the viewport; the active-node state still updates.
                this.activeNode.focus(
                  this.__editTransitionScroll
                    ? { preventScroll: true }
                    : undefined,
                );
              } catch (e) {
                console.warn(e);
              }
            }
            this.positionContextMenus(activeNode);
          }, 0);
          stopProp = true;
        }
      }
    } else {
      this.__tabTrap = false;
    }
    return stopProp;
  }
  /**
   * Simple utility to do nice scrolling or only scroll if we can't see it
   * as that is better behavior but not in all browsers
   */
  scrollHere(node, scrollOptions = {}) {
    // Suppress during edit-mode transitions so the viewport doesn't jump as
    // focus/insert routines fire while the editor mounts/unmounts. Our own
    // restore uses globalThis.scrollTo directly, not this method, so it is
    // unaffected. See _editModeChanged where the guard is set/cleared.
    if (this.__editTransitionScroll) {
      return;
    }
    if (!node || typeof node.scrollIntoView !== "function") {
      return;
    }
    const options = {
      behavior: "smooth",
      inline: "nearest",
      block: "end",
      ...scrollOptions,
    };
    // respect reduced motion user preference when smooth scrolling is requested
    if (
      options.behavior === "smooth" &&
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      options.behavior = "auto";
    }
    // scroll to it w/ timing delay as this uses resources
    // and we want to ensure it's in the next micro-task
    setTimeout(() => {
      node.scrollIntoView(options);
    }, 100);
  }
  /** ask whoever plays HAX's sounds (the HAXcms store) to play one */
  _sound(sound) {
    globalThis.dispatchEvent(
      new CustomEvent("playaudio", { detail: { sound: sound } }),
    );
  }
  undo() {
    this._sound("undo");
    super.undo();
    setTimeout(() => {
      let active = this.querySelector("[data-hax-active]");
      if (active) {
        this.__focusLogic(active);
        this.scrollHere(active);
      } else {
        this.hideContextMenus();
      }
    }, 0);
  }
  redo() {
    this._sound("redo");
    super.redo();
    setTimeout(() => {
      let active = this.querySelector("[data-hax-active]");
      if (active) {
        this.__focusLogic(active);
        this.scrollHere(active);
      } else {
        this.hideContextMenus();
      }
    }, 0);
  }
  /**
   * Notice the change between states for editing.
   */
  async _editModeChanged(newValue, oldValue) {
    // leaving edit mode drops the bar room with the edit-mode rule
    if (!newValue) this._clearBarRoom();
    // fire above that we have changed states so things can react if needed
    if (typeof oldValue !== typeof undefined) {
      // Suppress scroll-to-active/focus routines during the edit-mode
      // transition so the viewport doesn't jump around as focus(), scrollHere
      // and the editor mount/unmount reflow fire. Our restore uses
      // globalThis.scrollTo directly (not scrollHere), so it is unaffected.
      // Cleared once the restore lands; 600ms fallback covers re-import reflow.
      this.__editTransitionScroll = true;
      clearTimeout(this.__editTransitionScrollTimer);
      this.__editTransitionScrollTimer = setTimeout(() => {
        this.__editTransitionScroll = false;
      }, 600);
      if (!this.__importAppliesEditMode(newValue)) {
        this._applyContentEditable(newValue);
      }
      if (newValue) {
        // If content is currently being imported and there are no children yet,
        // avoid injecting a placeholder paragraph. importContent will append
        // the real DOM and (if in edit mode) re-apply edit state to children.
        const importing =
          this._contentState && this._contentState.getState("importing");

        // minor timeout here to see if we have children or not. the slight delay helps w/
        // timing in scenarios where this is inside of other systems which are setting default
        // attributes and what not
        if (!importing) {
          if (
            this.children &&
            this.children[0] &&
            this.children[0].focus &&
            this.children[0].tagName
          ) {
            // special support for page break to NOT focus it initially if we have another child
            if (
              this.children[0].tagName === "PAGE-BREAK" &&
              this.children[1] &&
              this.children[1].focus
            ) {
              this.__focusLogic(this.children[1]);
            }
            // implies we don't have another child to focus and the one we do is a page break
            // this would leave UX at an empty page so inject a p like the blank state
            else if (this.children[0].tagName === "PAGE-BREAK") {
              this.haxInsert("p", "", {});
            } else {
              this.__focusLogic(this.children[0]);
            }
          } else {
            this.haxInsert("p", "", {});
            try {
              let range = globalThis.document.createRange();
              let sel = HAXStore.getSelection();
              range.setStart(this.activeNode, 0);
              range.collapse(true);
              sel.removeAllRanges();
              sel.addRange(range);
              this.activeNode.focus(
                this.__editTransitionScroll
                  ? { preventScroll: true }
                  : undefined,
              );
            } catch (e) {
              console.warn(e);
            }
          }
        }
        this.__ensureTrailingTextAffordance();
        this._haxContextOperation({
          detail: {
            eventName: "content-edit",
            value: true,
          },
        });
        // Restore the scroll position captured in the editor UI's updated()
        // (HAXStore.__editModeScrollY). Native focus() on the first body element
        // (above) scrolls it into view, jumping the viewport to the top of a
        // long page. We snap back to the saved offset after the focus-scroll
        // settles. behavior:"instant" because :root sets scroll-behavior:smooth
        // globally (base.css / DDD), which would animate the restore as a
        // distracting slide. A double rAF lands after the native focus-scroll's
        // layout; a trailing re-apply covers later scroll triggers. We restore
        // the raw offset (no toolbar-shift compensation) so the exact position
        // is preserved, including staying at 0 when the user was at the top.
        const __savedScrollY = HAXStore.__editModeScrollY;
        if (__savedScrollY != null) {
          HAXStore.__editModeScrollY = null;
          const __targetY = Math.max(0, __savedScrollY);
          const restoreScroll = () =>
            globalThis.scrollTo({
              top: __targetY,
              behavior: "instant",
            });
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              restoreScroll();
              setTimeout(() => {
                restoreScroll();
                clearTimeout(this.__editTransitionScrollTimer);
                this.__editTransitionScroll = false;
              }, 120);
            }),
          );
        }
      } else {
        //make sure ective node is not still in edit mode
        if (this.activeNode) {
          this.unsetSlotEditMode(this.activeNode);
          this.unsetElementEditMode(this.activeNode);
        }
        // Restore the scroll position captured in the editor UI's updated()
        // (HAXStore.__editModeScrollY). Exiting edit mode reflows the page
        // (re-showing #slot, unmounting the editor, re-importing content) which
        // can move scrollY (e.g. jump to the bottom). We snap back to the saved
        // offset after the exit reflow settles so cancel/save keeps the user in
        // place. behavior:"instant" to avoid a distracting slide from the
        // global scroll-behavior:smooth. The exit reflow can take a few frames,
        // so we re-apply on a slightly longer trailing timeout than on entry.
        const __savedScrollY = HAXStore.__editModeScrollY;
        if (__savedScrollY != null) {
          HAXStore.__editModeScrollY = null;
          const __targetY = Math.max(0, __savedScrollY);
          const restoreScroll = () =>
            globalThis.scrollTo({
              top: __targetY,
              behavior: "instant",
            });
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              restoreScroll();
              setTimeout(() => {
                restoreScroll();
                clearTimeout(this.__editTransitionScrollTimer);
                this.__editTransitionScroll = false;
              }, 200);
            }),
          );
        }
      }
      // force a reset when we start editing
      // the delay gives HAX / HAX endpoints some room to manipulate the DOM first
      setTimeout(() => {
        this.undoStack.undoStackLimit = 50;
        this.undoStack.undoStackPosition = -1;
        this.undoStack.commands = [];
        // execute once just to get these values
        this.undoStack.changed();
        // reset initial value to avoid some state management issues
        this.undoStackInitialValue = this.innerHTML;
        this.undoStackPrevValue = this.undoStackInitialValue;
      }, 0);
    }
    // hide menus when state changes
    if (newValue == false) {
      if (globalThis.document.querySelector("rich-text-editor-prompt")) {
        globalThis.document.querySelector("rich-text-editor-prompt").close();
      }
      // this effectively removes the editing element
      unwrap(HAXStore.activeEditingElement);
      HAXStore.activeEditingElement = null;
      this.removeAttribute("contenteditable");
      this.hideContextMenus();
      // clean up for nested items we might miss
      let activeKids = this.querySelectorAll(
        "[contenteditable],[data-hax-active],[data-hax-empty]",
      );
      for (let i = 0; i < activeKids.length; i++) {
        let el = activeKids[i];
        el.removeAttribute("contenteditable");
        el.removeAttribute("data-hax-active");
        el.removeAttribute("data-hax-empty");
      }
    }
    // support for elements caring about the state change
    let children =
      this.shadowRoot.querySelector("#body").localName === "slot"
        ? this.shadowRoot
            .querySelector("#body")
            .assignedNodes({ flatten: true })
        : [];
    // fallback for content nodes if not managed nodes above
    if (children.length === 0) {
      children = this.shadowRoot.querySelector("#body").children;
    }
    // see if anyone cares about editMode changing; some link based things do
    if (!this.__importAppliesEditMode(newValue)) {
      for (let i = 0; i < children.length; i++) {
        await HAXStore.runHook(children[i], "editModeChanged", [newValue]);
      }
    }
    // apply our specialized mutation observer or remove it
    if (newValue) {
      // ensures appropriate this context as calls can bubble from elsewhere in app
      this._haxContextOperation = this._haxContextOperation.bind(this);
      this._toggleNodeLocking = this._toggleNodeLocking.bind(this);
      this.scrollerFixclickEvent = this.scrollerFixclickEvent.bind(this);
      this.blurEvent = this.blurEvent.bind(this);
      this._onKeyDown = this._onKeyDown.bind(this);
      this._onSlashInput = this._onSlashInput.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._keepContextVisible = this._keepContextVisible.bind(this);
      // helps ensure correct state attachment and detachment; a listener set
      // from an earlier entry that never left edit mode is released first so
      // each window listener is attached once
      this.windowControllers.abort();
      this.windowControllers = new AbortController();

      globalThis.addEventListener(
        "hax-context-item-selected",
        this._haxContextOperation,
        { signal: this.windowControllers.signal },
      );
      globalThis.addEventListener(
        "hax-toggle-active-node-lock",
        this._toggleNodeLocking,
        { signal: this.windowControllers.signal },
      );
      globalThis.addEventListener("click", this.scrollerFixclickEvent, {
        signal: this.windowControllers.signal,
      });
      globalThis.addEventListener("blur", this.blurEvent, {
        signal: this.windowControllers.signal,
      });
      globalThis.addEventListener("keydown", this._onKeyDown, {
        signal: this.windowControllers.signal,
      });
      globalThis.addEventListener("input", this._onSlashInput, {
        signal: this.windowControllers.signal,
      });
      globalThis.addEventListener("keyup", this._onKeyUp, {
        signal: this.windowControllers.signal,
      });
      // keyboard focus ring on the editing area: shown when the body gets
      // focus from the keyboard (Tab, a shortcut), never from a pointer
      this.__keyboardModality = false;
      globalThis.addEventListener(
        "keydown",
        () => {
          this.__keyboardModality = true;
        },
        { capture: true, signal: this.windowControllers.signal },
      );
      globalThis.addEventListener(
        "pointerdown",
        () => {
          this.__keyboardModality = false;
          this.__setKeyboardFocusRing(false);
        },
        { capture: true, signal: this.windowControllers.signal },
      );
      this.addEventListener(
        "focus",
        () => {
          this.__setKeyboardFocusRing(this.__keyboardModality);
        },
        { signal: this.windowControllers.signal },
      );
      this.addEventListener(
        "blur",
        () => {
          this.__setKeyboardFocusRing(false);
        },
        { signal: this.windowControllers.signal },
      );
      globalThis.addEventListener("resize", this._keepContextVisible, {
        passive: true,
        signal: this.windowControllers.signal,
      });
      // Connect MutationObserver when content is stable
      this._connectMutationObserverWhenReady();
    } else {
      // should resolve ALL events at the same time
      this.windowControllers.abort();
      this.__setKeyboardFocusRing(false);
      if (this._emptyObserver) {
        this._emptyObserver.disconnect();
        this._emptyObserver = null;
      }
      if (this._observer) {
        this._observer.disconnect();
        // cleared so the next edit session connects a fresh one
        // (_connectMutationObserver skips when one is already set)
        this._observer = null;
      }
    }
  }

  /**
   * True when edit mode is turning on while importContent is still running.
   * The import's completion applies editable state and runs the
   * editModeChanged hooks on every imported child once it lands, so doing
   * it here as well only repeated the same work on the same nodes.
   */
  __importAppliesEditMode(newValue) {
    return !!(
      newValue &&
      this._contentState &&
      this._contentState.getState("importing")
    );
  }

  /**
   * Connect MutationObserver only when content is stable
   * This prevents spurious DOM corrections during content import
   */
  async _connectMutationObserverWhenReady() {
    // Wait for any importing or other content operations to complete
    await this._contentState.waitForStable();
    this._connectMutationObserver();
  }

  /**
   * Create and connect the MutationObserver
   * Split out so it can be called after content stabilizes
   */
  _connectMutationObserver() {
    // Don't create if already exists and is connected
    if (this._observer) {
      return;
    }

    // mutation observer that ensures state of hax applied correctly
    this._observer = new MutationObserver((mutations) => {
      let mutFind = false;
      // a block added or removed above the active one moves it: the room
      // follows it
      if (
        this.__barRoom &&
        this._barRoomSelector(this.__barRoom.node) !== this.__barRoom.selector
      ) {
        this._reserveBarRoom(this.activeNode);
      }
      if (
        !this.__ignoreActive &&
        !this.__dragMoving &&
        !this.undoStackIgnore &&
        !this.__fakeEndCap &&
        this.ready &&
        this.editMode &&
        this.shadowRoot &&
        !this._contentState.isContentBusy()
      ) {
        mutations.forEach((mutation) => {
          // move toolbar when active Node is deleted
          if (mutation.removedNodes.length > 0)
            for (let node of mutation.removedNodes) {
              if (mutation.previousSibling && this.activeNode == node) {
                //this.setActiveNode(mutation.previousSibling);
              }
            }
          if (mutation.addedNodes.length > 0) {
            for (let node of mutation.addedNodes) {
              if (this.__isTransientEditorStyleSpan(node)) {
                this.__unwrapTransientEditorStyleSpan(node);
                continue;
              }
              if (node.tagName === "FAKE-HAX-LIST-BREAK") {
                const normalizedParagraph =
                  globalThis.document.createElement("p");
                // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
                normalizedParagraph.innerHTML = node.innerHTML.trim();
                this.__removeDirectBreakChildren(normalizedParagraph);
                if (this.__isEffectivelyEmptyTextBlock(normalizedParagraph)) {
                  normalizedParagraph.textContent = "";
                }
                node.replaceWith(normalizedParagraph);
                node = normalizedParagraph;
              }
              if (
                node.tagName === "P" &&
                node.children &&
                node.children.length === 1 &&
                node.children[0].tagName === "FAKE-HAX-LIST-BREAK"
              ) {
                const normalizedListBreak = node.children[0];
                // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- re-serialized markup of a block already live in the editor, rearranged; no new markup enters
                node.innerHTML = normalizedListBreak.innerHTML.trim();
                this.__removeDirectBreakChildren(node);
                if (this.__isEffectivelyEmptyTextBlock(node)) {
                  node.textContent = "";
                }
              }
              this.__scrubTransientEditorStyleSpans(node);
              if (this._validElementTest(node)) {
                // Ensure newly added valid nodes get HAX editing state applied
                this.__applyNodeEditableStateWhenReady(node, this.editMode);
                if (HAXStore.isGridPlateElement(node)) {
                  this.__rehydrateLayoutDescendants(node, this.editMode);
                }
                // text primitives may be inserted as a whole node with a BR inside
                if (this.__normalizeInsertedTextPrimitive(node)) {
                  HAXStore.activeNode = node;
                  this.__delHit = false;
                  continue;
                }
                // no empty HTML primitive tags w/ just a BR in it for spacing purposes
                if (
                  node.tagName === "BR" &&
                  node.parentElement &&
                  HAXStore.__validGridTags().includes(
                    node.parentElement.tagName.toLowerCase(),
                  )
                ) {
                  let p = node.parentElement;
                  const trailingBreak =
                    node === p.childNodes[p.childNodes.length - 1];
                  const emptyBlock = this.__isEffectivelyEmptyTextBlock(p);
                  if (emptyBlock || (!this.__delHit && trailingBreak)) {
                    this.__delHit = false;
                    // ensure we retain a stable active text block before
                    // removing the placeholder BR
                    HAXStore.activeNode = p;
                    node.remove();
                    this.__removeDirectBreakChildren(p);
                    // Keep truly empty blocks empty so :empty CSS and markdown
                    // shortcuts work consistently.
                    if (this.__isEffectivelyEmptyTextBlock(p)) {
                      p.textContent = "";
                    } else if (p.childNodes.length > 0) {
                      // add marker to end of text content when non-empty so caret stays sane
                      let txt = p.childNodes[p.childNodes.length - 1];
                      if (txt && txt.nodeType === globalThis.Node.TEXT_NODE) {
                        txt.textContent += "\u200b";
                        HAXStore._positionCursorInNode(
                          txt,
                          txt.textContent.length,
                        );
                      }
                    }
                    continue;
                  }
                }
                this.__delHit = false;
                // P should not be in a P; parent detects it
                if (
                  node.tagName === "P" &&
                  node.children.length > 0 &&
                  node.children[0].tagName === "P"
                ) {
                  unwrap(node);
                  continue;
                }
                // P should not be in a P; kid detects it
                if (
                  node.tagName === "P" &&
                  node.parentElement &&
                  node.parentElement.tagName === "P"
                ) {
                  unwrap(node.parentElement);
                  continue;
                }
                // ensure no slot issue w/ this element as parent
                // timing issues or faulty elements being imported can trip this
                // which should never be possible
                if (
                  node.getAttribute("slot") != null &&
                  node.parentElement === this
                ) {
                  node.removeAttribute("slot");
                  continue;
                }
                // weird edge clean up from pasting operations
                // span tag popping up when doing keyboard based indent operations in a list
                if (
                  node.tagName === "LI" &&
                  node.children.length > 0 &&
                  node.children[0].tagName === "SPAN"
                ) {
                  if (
                    this.activeNode === node.children[0] ||
                    this.activeNode === node
                  ) {
                    HAXStore.activeNode = node;
                  }
                  unwrap(node.children[0]);
                  continue;
                }
                // list tag that isn't in a list
                if (
                  node.tagName === "LI" &&
                  node.parentElement &&
                  !["UL", "OL"].includes(node.parentElement.tagName)
                ) {
                  unwrap(node);
                  continue;
                }
                // definition list items that aren't in a definition list
                if (
                  (node.tagName === "DT" || node.tagName === "DD") &&
                  node.parentElement &&
                  node.parentElement.tagName !== "DL"
                ) {
                  unwrap(node);
                  continue;
                }
                // UL or OL nested inside P tag - unwrap P and transfer attributes
                if (
                  node.tagName === "P" &&
                  node.children.length > 0 &&
                  ["UL", "OL"].includes(node.children[0].tagName)
                ) {
                  let listElement = node.children[0];
                  // transfer slot and other data attributes from P to UL/OL
                  if (
                    node.getAttribute("slot") &&
                    !listElement.getAttribute("slot")
                  ) {
                    listElement.setAttribute("slot", node.getAttribute("slot"));
                  }
                  // transfer other data attributes
                  Array.from(node.attributes).forEach((attr) => {
                    if (
                      attr.name.startsWith("data-") &&
                      !listElement.getAttribute(attr.name)
                    ) {
                      listElement.setAttribute(attr.name, attr.value);
                    }
                  });
                  unwrap(node);
                  continue;
                }
                // some browsers can accidentally cause this in certain situations
                if (
                  node.tagName === "P" &&
                  node.children.length > 0 &&
                  ["P", "LI"].includes(node.children[0].tagName)
                ) {
                  unwrap(node.children[0]);
                  continue;
                }
                // notice the slot being set during an enter event
                // and ensure we replicate it
                if (this.__slot) {
                  node.setAttribute("slot", this.__slot);
                  this.__slot = null;
                }
                // trap for user hitting the outdent / indent keys or tabbing
                // browser will try and wrap text in a span when it's added to
                // the top level of the document (for no reason)
                if (this.__indentTrap) {
                  // span should not be created, we want a paragraph for this
                  if (node.tagName === "SPAN") {
                    if (node.parentNode === this) {
                      this.haxChangeTagName(node, "p", true);
                    } else if (node.parentNode.tagName === "LI") {
                      // keep it as text; re-parsing textContent as HTML
                      // would turn typed "<img onerror>" into markup
                      node.parentNode.textContent = node.textContent;
                    }
                  }
                  // we don't want BR's injected at top of body area
                  else if (node.tagName === "BR") {
                    node.remove();
                    continue;
                  }
                }
                // edge case, thing is moved around in the dom so let's do the opposite
                // this is something that has PART of these applies
                // let's make sure that we maintain state associated with contenteditable
                if (
                  this.editMode &&
                  (node.getAttribute("contenteditable") === "true" ||
                    node.getAttribute("contenteditable") === true ||
                    node.getAttribute("contenteditable") === "contenteditable")
                ) {
                  this.__applyNodeEditableState(node, !this.editMode);
                }
                // Use async wrapper to wait for custom elements to upgrade
                this.__applyNodeEditableStateWhenReady(node, this.editMode);
                // now test for this being a grid plate element which implies
                // we need to ensure this is applied deep into its children
                if (HAXStore.isGridPlateElement(node)) {
                  this.__rehydrateLayoutDescendants(node, this.editMode);
                }
                // special support for Header tags showing up w.o. identifiers
                // this way it's easier to anchor to them in the future
                if (
                  ["H1", "H2", "H3", "H4", "H5", "H6"].includes(node.tagName) &&
                  node.getAttribute("id") == null
                ) {
                  node.setAttribute("id", generateResourceID("header-"));
                }
                // manage slot attributes on lists and list items
                if (
                  node.tagName === "LI" &&
                  node.parentElement &&
                  ["UL", "OL"].includes(node.parentElement.tagName)
                ) {
                  // remove slot attribute from LI if it exists
                  if (node.getAttribute("slot")) {
                    let slotValue = node.getAttribute("slot");
                    node.removeAttribute("slot");
                    // ensure parent UL/OL has the slot attribute if it doesn't already
                    if (!node.parentElement.getAttribute("slot")) {
                      node.parentElement.setAttribute("slot", slotValue);
                    }
                  }
                }
                // ensure UL/OL has slot attribute if any of its LI children had one
                if (["UL", "OL"].includes(node.tagName)) {
                  let childSlot = null;
                  Array.from(node.children).forEach((child) => {
                    if (child.tagName === "LI" && child.getAttribute("slot")) {
                      if (!childSlot) childSlot = child.getAttribute("slot");
                      child.removeAttribute("slot");
                    }
                  });
                  if (childSlot && !node.getAttribute("slot")) {
                    node.setAttribute("slot", childSlot);
                  }
                }
                // set new nodes to be the active one
                // only if we didn't just do a grid plate move
                // if multiple mutations, only accept the 1st one in a group
                // special trap for BR being added into the page
                // this avoids empty elements however we don't want it to trigger
                // active to change
                if (!this.___moveLock && !mutFind) {
                  mutFind = true;
                  if (node.tagName === "LI" && node.parentNode) {
                    HAXStore.activeNode = node.parentNode;
                  } else if (
                    (node.tagName === "DT" || node.tagName === "DD") &&
                    node.parentNode
                  ) {
                    HAXStore.activeNode = node;
                  } else if (node.tagName === "BR") {
                    if (
                      node.parentNode &&
                      node.parentNode.tagName &&
                      node.parentNode.tagName !== "HAX-BODY"
                    ) {
                      HAXStore.activeNode = node.parentNode;
                    }
                  } else {
                    HAXStore.activeNode = node;
                  }
                  HAXStore.activeNode.setAttribute(
                    "data-hax-active",
                    "data-hax-active",
                  );
                } else {
                  this.___moveLock = false;
                }
              }
            }
            if (this.__indentTrap) {
              setTimeout(() => {
                this.__indentTrap = false;
              }, 0);
            }
          }
          // ensure we are never 100% empty but only if actively editing
          // this way we can't delete... EVERYTHING
          else if (
            this.ready &&
            this.editMode &&
            HAXStore.ready &&
            mutation.addedNodes.length === 0 &&
            mutation.removedNodes.length > 0 &&
            this.shadowRoot &&
            ((this.shadowRoot
              .querySelector("#body")
              .assignedNodes({ flatten: true }).length === 1 &&
              this.shadowRoot
                .querySelector("#body")
                .assignedNodes({ flatten: true })[0].tagName ===
                "PAGE-BREAK") ||
              this.shadowRoot
                .querySelector("#body")
                .assignedNodes({ flatten: true }).length === 0)
          ) {
            // we saw that we had nothing, but let's ensure the DOM really stayed empty
            // some projects might lag 1 cycle here and really this is just to ensure
            // that we don't end up w/ a busted UX pattern AFTER the user makes a mistake
            // this helps ensure common operations like importing content don't accidentally
            // activate this 0 content case
            setTimeout(() => {
              if (
                (this.shadowRoot
                  .querySelector("#body")
                  .assignedNodes({ flatten: true }).length === 1 &&
                  this.shadowRoot
                    .querySelector("#body")
                    .assignedNodes({ flatten: true })[0].tagName ===
                    "PAGE-BREAK") ||
                this.shadowRoot
                  .querySelector("#body")
                  .assignedNodes({ flatten: true }).length === 0
              ) {
                this.appendChild(document.createElement("p"));
              }
            }, 100);
          }
        });
        // Keep the trailing click-to-convert text affordance in sync
        // with whatever just changed (nodes added, removed, or
        // reordered). Scoped to this branch so undo/redo playback and
        // drag-move states don't get extra placeholder mutations mixed
        // into their tracked changes.
        this.__ensureTrailingTextAffordance();
      }
      // when active-node transitions are being ignored, still ensure
      // newly added nodes receive editable + data-hax-* state so
      // inline items are immediately selectable once inserted.
      else if (
        this.__ignoreActive &&
        this.ready &&
        this.editMode &&
        !this._contentState.isContentBusy()
      ) {
        mutations.forEach((mutation) => {
          if (mutation.addedNodes.length > 0) {
            mutation.addedNodes.forEach((node) => {
              if (this._validElementTest(node, true)) {
                this.__applyNodeEditableStateWhenReady(node, this.editMode);
                if (HAXStore.isGridPlateElement(node)) {
                  this.__rehydrateLayoutDescendants(node, this.editMode);
                }
              }
            });
          }
        });
      }
      // our undo/redo history is being applied. Make sure events
      // are bound but that we don't actively track other changes
      // or it'll poison our undo stack
      else if (this.undoStackIgnore) {
        mutations.forEach((mutation) => {
          if (mutation.addedNodes.length > 0) {
            mutation.addedNodes.forEach((node) => {
              // valid element to apply state to
              if (this._validElementTest(node, true)) {
                // make it editable / drag/drop capable, waiting for custom element upgrade
                this.__applyNodeEditableStateWhenReady(node, this.editMode);
              }
            });
          }
        });
      }
      // regardless, we just processed mutations, let's ensure we are not ignoring things
      if (this.__ignoreActive) {
        this.__ignoreActive = false;
      }
      // Keep data-hax-empty in sync with actual DOM state so CSS
      // placeholders for BR-only blocks continue to render correctly
      const targets = new Set();
      mutations.forEach((mutation) => {
        if (
          mutation.type === "childList" &&
          mutation.target &&
          mutation.target.tagName
        ) {
          targets.add(mutation.target);
        }
        for (const node of [...mutation.addedNodes, ...mutation.removedNodes]) {
          if (node.parentElement && node.parentElement.tagName) {
            targets.add(node.parentElement);
          }
        }
      });
      for (const target of targets) {
        this.__isEffectivelyEmptyTextBlock(target);
      }
      // Safety net: ensure page-break remains the first direct child
      const pageBreak = this.querySelector(":scope > page-break");
      if (
        pageBreak &&
        pageBreak.parentNode === this &&
        this.children[0] !== pageBreak
      ) {
        this.insertBefore(pageBreak, this.children[0]);
      }
      HAXStore.haxTray.updateMap();
    });
    // Actually connect the observer
    this._observer.observe(this, {
      childList: true,
      subtree: true,
    });
    // Text edits that touch no elements (Merlin cancel restoring what was
    // typed, an emoji or symbol inserted into an existing text node,
    // deleting back to nothing) never reach the childList observer, so the
    // empty flag went stale and the placeholder sat beside real text. A
    // separate, light observer keeps only that flag in sync, without the
    // full mutation pass above running on every keystroke.
    if (this._emptyObserver) {
      this._emptyObserver.disconnect();
    }
    this._emptyObserver = new MutationObserver((mutations) => {
      const targets = new Set();
      mutations.forEach((mutation) => {
        const parent = mutation.target && mutation.target.parentElement;
        if (parent && parent.tagName) {
          targets.add(parent);
        }
      });
      for (const target of targets) {
        this.__isEffectivelyEmptyTextBlock(target);
      }
    });
    this._emptyObserver.observe(this, {
      characterData: true,
      subtree: true,
    });
  }
  /**
   * Test if this is a HAX element or not
   * true means its a valid element for selection
   * We have special support for the hax-logo because it's hax.
   */
  _validElementTest(node, allowInline = false) {
    // ignore hax internal tags
    // search results can be dragged from their panel for exact placement
    // special placeholder in drag and drop
    if (
      !node.haxUIElement &&
      node.tagName &&
      !["TEMPLATE", "HAX-BODY", "FAKE-HAX-BODY-END"].includes(node.tagName)
    ) {
      // special case of SPAN as it can often get embedded places without actually
      // being the thing that should grab actual block-level focus
      // this would be like a B or I tag grabbing focus as well
      if (
        !allowInline &&
        this._HTMLInlineTextDecorationTest(node) &&
        node.parentNode != "HAX-BODY"
      ) {
        return false;
      }
      // Sanitize the internal list-break tag, if it's within a paragraph
      else if (
        node.tagName === "P" &&
        node.querySelector(":scope > fake-hax-list-break")
      ) {
        return false;
      }
      return true;
    }
    return false;
  }
  /**
   * test for inline tags
   */
  _HTMLInlineTextDecorationTest(node) {
    return [
      "span",
      "b",
      "strong",
      "i",
      "em",
      "u",
      "strike",
      "sub",
      "sup",
      "code",
    ].includes(node.tagName.toLowerCase());
  }
  /**
   * Test if this is an HTML primitive
   */
  _HTMLPrimativeTest(node) {
    if (
      node != null &&
      typeof node.tagName !== typeof undefined &&
      node.tagName.indexOf("-") === -1
    ) {
      return true;
    }
    return false;
  }
  /**
   * Ensure layout/grid descendants retain HAX editable state and data-hax-* attributes.
   */
  async __rehydrateLayoutDescendants(layoutNode, status = this.editMode) {
    if (!layoutNode || !HAXStore.isGridPlateElement(layoutNode)) {
      return;
    }
    let grandKids = layoutNode.querySelectorAll("*");
    let valid = [];
    for (let j = 0; j < grandKids.length; j++) {
      if (this._validElementTest(grandKids[j], true)) {
        valid.push(grandKids[j]);
      }
    }
    await this.__applyEditableStateInBatches(valid, (node, titles) =>
      this.__applyNodeEditableState(node, status, titles),
    );
  }
  /**
   * Resolves on the next animation frame. Every caller waiting in the same
   * frame shares one requestAnimationFrame instead of queueing one each.
   */
  __nextFrame() {
    if (!this.__nextFramePromise) {
      this.__nextFramePromise = new Promise((resolve) => {
        requestAnimationFrame(() => {
          this.__nextFramePromise = null;
          resolve();
        });
      });
    }
    return this.__nextFramePromise;
  }
  /**
   * Wait for a custom element tag to be defined, plus one frame so its
   * shadowRoot is ready. Primitives resolve right away.
   */
  async __whenUpgraded(tagName) {
    if (tagName.includes("-")) {
      try {
        await customElements.whenDefined(tagName);
        // Extra frame to ensure shadowRoot is ready
        await this.__nextFrame();
      } catch {
        // Element not registered, proceed anyway
      }
    }
  }
  /**
   * tag -> HAX-ray label (gizmo title) lookup, built from the live gizmo list
   * in one pass. Replaces a toJS() deep copy of the whole gizmo list per node.
   */
  __gizmoTitleMap() {
    const titles = new Map();
    const list = HAXStore.gizmoList;
    if (list && list.length) {
      for (let i = 0; i < list.length; i++) {
        const gizmo = list[i];
        // first match wins, like the findIndex this replaces
        if (gizmo && !titles.has(gizmo.tag)) {
          titles.set(gizmo.tag, gizmo.title);
        }
      }
    }
    return titles;
  }
  /**
   * Apply editable state to many nodes at once. Primitives are applied right
   * away; custom elements wait once per tag for their definition and share a
   * single frame, instead of a serial whenDefined + requestAnimationFrame per
   * node (which made entering edit mode cost a frame per block).
   * @param {Array} nodes elements to apply to
   * @param {Function} apply (node, titles) per-node work, may return a promise
   */
  async __applyEditableStateInBatches(nodes, apply) {
    const tasks = [];
    const groups = new Map();
    const titles = this.__gizmoTitleMap();
    for (let i = 0; i < nodes.length; i++) {
      const tagName = nodes[i].tagName.toLowerCase();
      if (tagName.includes("-")) {
        if (!groups.has(tagName)) {
          groups.set(tagName, []);
        }
        groups.get(tagName).push(nodes[i]);
      } else {
        tasks.push(apply(nodes[i], titles));
      }
    }
    groups.forEach((group, tagName) => {
      tasks.push(
        this.__whenUpgraded(tagName).then(() => {
          // labels can be translated while we wait, so read them fresh
          const fresh = this.__gizmoTitleMap();
          return Promise.all(group.map((node) => apply(node, fresh)));
        }),
      );
    });
    await Promise.all(tasks);
  }
  /**
   * Walk everything we find and either enable or disable editable state.
   */
  async _applyContentEditable(
    status,
    target = this.shadowRoot.querySelector("#body"),
  ) {
    // this is just direct children so 1st level of the body
    let children =
      target.localName === "slot"
        ? target.assignedNodes({ flatten: true })
        : [];
    // fallback for content nodes if not managed nodes above
    if (children.length === 0) {
      children = target.children;
    }
    const valid = [];
    const tasks = [];
    for (let i = 0; i < children.length; i++) {
      // sanity check for being a valid element / not a "hax" element
      if (this._validElementTest(children[i], true)) {
        valid.push(children[i]);
      }
      // a grid plate that is not itself editable still needs its children
      // made editable
      else if (HAXStore.isGridPlateElement(children[i])) {
        tasks.push(this.__rehydrateLayoutDescendants(children[i], status));
      }
    }
    // custom elements (like grid-plate) wait for their upgrade before
    // drag/drop state that depends on shadowRoot is applied; one wait per
    // tag and one shared frame rather than one per element
    tasks.push(
      this.__applyEditableStateInBatches(valid, (child, titles) => {
        // correctly add or remove listeners
        if (
          !status ||
          (child.getAttribute("contenteditable") !== true &&
            child.getAttribute("contenteditable") !== "true" &&
            child.getAttribute("contenteditable") !== "contenteditable")
        ) {
          this.__applyNodeEditableState(child, status, titles);
        }
        // now test for this being a grid plate element which implies
        // we need to ensure this is applied deep into its children
        if (HAXStore.isGridPlateElement(child)) {
          return this.__rehydrateLayoutDescendants(child, status);
        }
      }),
    );
    await Promise.all(tasks);
  }
  __layoutDropEvent(e, node) {
    [...node.querySelectorAll(".active")].forEach((el) => {
      el.classList.remove("active");
    });
    [...node.shadowRoot.querySelectorAll(".active")].forEach((el) => {
      el.classList.remove("active");
    });
  }
  __layoutDragEnter(e) {
    e.target.classList.add("active");
  }
  __layoutDragLeave(e) {
    e.target.classList.remove("active");
  }
  __layoutMonitor(e) {
    // sanity, we have a local slot
    let eventPath = normalizeEventPath(e);

    if (
      eventPath[0] &&
      eventPath[0].assignedNodes &&
      eventPath[0].assignedNodes().length &&
      eventPath[0].parentNode &&
      eventPath[0].parentNode.classList
    ) {
      // has nodes so we can make sure to track this elsewhere
      eventPath[0].parentNode.classList.add("has-nodes");
    } else if (eventPath[0].parentNode && eventPath[0].parentNode.classList) {
      eventPath[0].parentNode.classList.remove("has-nodes");
    }
  }
  __getLayoutOrder(target, layout) {
    if (!layout.shadowRoot) return false;
    let slot = target.getAttribute("slot"),
      container = layout.shadowRoot.querySelector(`[slot=${slot}]`),
      containers = [...layout.shadowRoot.querySelectorAll("[slot]")].map(
        (node) => node.parentNode,
      ),
      order = containers.indexOf(container) || -1;
    return order;
  }
  async __sortLayoutChildren(layout) {
    layout.setAttribute("hax-layout-sorting", true);
    try {
      // select all direct children w/ a slot attribute and convert to an Array
      let children = Array.prototype.reduce.call(
        layout.querySelectorAll("[slot]"),
        function (acc, _e) {
          return acc;
        },
        [],
      );
      // sort the children by slot id being low to high
      children = children.sort(function (a, b) {
        if (
          this.__getLayoutOrder(a, layout) < this.__getLayoutOrder(b, layout)
        ) {
          return -1;
        }
        return 1;
      });
      // loop through and append these back into the grid plate.
      // which will put them in the right order
      await children.forEach((el) => {
        // sanity check that we only move things that are a direct child
        if (el.parentNode === this) {
          layout.appendChild(el);
        }
      });
    } catch (error) {
      console.warn(error);
    }
    layout.removeAttribute("hax-layout-sorting");
  }
  /**
   * Validate the slot name
   */
  __layoutSlotValid(target, layout) {
    return this.__layoutSlots(layout).includes(target.getAttribute("slot"));
  }

  /**
   * gets a layout's valud slots
   */
  __layoutSlots(layout) {
    return layout.shadowRoot
      ? [...layout.shadowRoot.querySelectorAll("[slot]")].map((container) =>
          container.getAttribute("name"),
        )
      : [];
  }
  __getLayoutEvents(layout) {
    if (!this.__layoutDragEvents.has(layout)) {
      this.__layoutDragEvents.set(layout, {
        drop: (e) => this.__layoutDropEvent(e, layout),
        dragenter: this.__layoutDragEnter.bind(this),
        dragleave: this.__layoutDragLeave.bind(this),
        slotchange: this.__layoutMonitor.bind(this),
      });
    }
    return this.__layoutDragEvents.get(layout);
  }
  __getNodeDragDropHandlers(node) {
    if (!this.__nodeDragDropHandlers.has(node)) {
      this.__nodeDragDropHandlers.set(node, {
        drop: this.dropEvent.bind(this),
        dragenter: this.dragEnter.bind(this),
        dragleave: this.dragLeave.bind(this),
        dragover: (e) => {
          this.__dragMoving = true;
          e.preventDefault();
          if (
            e.currentTarget &&
            e.currentTarget.classList &&
            e.currentTarget.classList.contains("hax-hovered")
          ) {
            this.__updateDropPosition(e.currentTarget, e);
          }
        },
      });
    }
    return this.__nodeDragDropHandlers.get(node);
  }
  __getLinkClickHandler(link) {
    if (!this.__linkClickHandlers.has(link)) {
      this.__linkClickHandlers.set(link, (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      });
    }
    return this.__linkClickHandlers.get(link);
  }

  __applyDragDropState(layout, haxRay) {
    let events = this.__getLayoutEvents(layout);
    layout.setAttribute("data-hax-layout", true);
    if (HAXStore.isGridPlateElement(layout))
      layout.setAttribute("data-hax-grid", true);
    if (haxRay) layout.setAttribute("data-hax-ray", haxRay);
    if (haxRay && layout.shadowRoot) {
      // apply handlers to the columns themselves
      layout.addEventListener("drop", events.drop);
      let containers = [...layout.shadowRoot.querySelectorAll("drag-enabled")],
        slots = [...layout.shadowRoot.querySelectorAll("slot")];
      containers.forEach((container) => {
        container.addEventListener("dragenter", events.dragenter);
        container.addEventListener("dragleave", events.dragleave);
      });
      slots.forEach((slot) =>
        slot.addEventListener("slotchange", events.slotchange),
      );
      layout.haxLayoutObserver = new MutationObserver((mutations) => {
        if (!layout.getAttribute("hax-layout-sorting")) {
          mutations.forEach((mutation) => {
            // this implies something was added dynamically or drag and drop
            // from outside this element or dragging between grid plates
            // so we need to disconnect the handlers from here and pick them
            // up in the new plate
            mutation.addedNodes.forEach((node) => {
              if (node.tagName && node !== this) {
                // verify this has a slot set otherwise we need to set one on the fly
                // otherwise this won't show up. This could be incorrectly formed HTML
                // DOM that was pushed in via an outside system or edge cases of things
                // dropping in without a slot set in anyway
                // validate slot name, otherwise force it to col-1
                if (
                  node.parentElement &&
                  node.parentElement.tagName !== "HAX-BODY" &&
                  !this.__layoutSlotValid(node, layout) &&
                  this.__layoutSlots(layout).length > 0
                ) {
                  node.setAttribute("slot", this.__layoutSlots(layout)[0]);
                }
              }
            });
          });
          this.__sortLayoutChildren(layout);
        }
      });
      layout.haxLayoutObserver.observe(this, {
        childList: true,
      });
    } else if (layout.shadowRoot) {
      if (layout.haxLayoutObserver) {
        layout.haxLayoutObserver.disconnect();
      }
      layout.removeEventListener("drop", events.drop);

      let containers = [...layout.shadowRoot.querySelectorAll("drag-enabled")],
        slots = [...layout.shadowRoot.querySelectorAll("slot")];
      containers.forEach((container) => {
        container.removeEventListener("dragenter", events.dragenter);
        container.removeEventListener("dragleave", events.dragleave);
      });
      slots.forEach((slot) =>
        slot.removeEventListener("slotchange", events.slotchange),
      );
      layout.removeAttribute("data-hax-ray");
      this.__layoutDragEvents.delete(layout);
    }
  }
  /**
   * Whether a container's slot takes a block of this tag: its HAX schema can
   * name the only tags a slot holds (allowedSlotWrappers, e.g. an image
   * gallery's media-image / img). A slot that names none takes anything.
   * @param {HTMLElement} container
   * @param {string} tag
   * @param {string} [slotName]
   */
  __slotAccepts(container, tag, slotName = "") {
    const schema = container
      ? HAXStore.haxSchemaFromTag(container.tagName)
      : null;
    if (!schema || !schema.settings || !tag) {
      return true;
    }
    const lower = String(tag).toLowerCase();
    let allowed = null;
    Object.keys(schema.settings).forEach((group) => {
      (schema.settings[group] || []).forEach((prop) => {
        if (
          prop &&
          typeof prop.slot === "string" &&
          prop.slot === slotName &&
          Array.isArray(prop.allowedSlotWrappers) &&
          prop.allowedSlotWrappers.length
        ) {
          allowed = prop.allowedSlotWrappers.map((t) =>
            String(t).toLowerCase(),
          );
        }
      });
    });
    return !allowed || allowed.includes(lower);
  }
  __isLayout(el) {
    return (
      el &&
      HAXStore.haxSchemaFromTag(el.tagName) &&
      HAXStore.haxSchemaFromTag(el.tagName).type === "grid"
    );
  }
  /**
   * Apply node editable state after ensuring custom element is upgraded
   * Wrapper that handles async custom element upgrade before applying state
   */
  async __applyNodeEditableStateWhenReady(node, status = true) {
    // For custom elements, wait for them to be defined and upgraded
    await this.__whenUpgraded(node.tagName.toLowerCase());
    this.__applyNodeEditableState(node, status);
  }
  /**
   * Apply the node editable state correctly so we can do drag and drop / editing uniformly
   */
  __applyNodeEditableState(node, status = true, titles = null) {
    let listenerMethod;
    // sanity check a dom node
    if (!node.tagName) {
      return false;
    }
    // create the hax-ray x ray googles thing
    let haxRay = node.tagName.replace("-", " ").toLowerCase();
    // batch callers hand in a tag -> title map built once for the batch
    if (!titles) {
      titles = this.__gizmoTitleMap();
    }
    const tag = node.tagName.toLowerCase();
    if (titles.has(tag)) {
      haxRay = titles.get(tag);
    }
    if (node.tagName !== "PAGE-BREAK") {
      // force images to NOT be draggable as we will manage D&D
      if (node.tagName === "IMG") {
        node.setAttribute("draggable", false);
      }
      // oooooo snap, drag and drop..
      if (status) {
        this.__applyDragDropState(node, haxRay);
        listenerMethod = "addEventListener";
      } else {
        this.__applyDragDropState(node, false);
        listenerMethod = "removeEventListener";
      }
      let nodeHandlers = status
        ? this.__getNodeDragDropHandlers(node)
        : this.__nodeDragDropHandlers.get(node);
      if (nodeHandlers) {
        node[listenerMethod]("drop", nodeHandlers.drop);
        node[listenerMethod]("dragenter", nodeHandlers.dragenter);
        node[listenerMethod]("dragleave", nodeHandlers.dragleave);
        node[listenerMethod]("dragover", nodeHandlers.dragover);
      }
      if (!status) {
        this.__nodeDragDropHandlers.delete(node);
      }
    } else {
      if (status) {
        node.setAttribute("data-hax-ray", "");
      } else {
        node.removeAttribute("data-hax-ray");
      }
    }
    // additional things for text based elements
    if (this._HTMLPrimativeTest(node)) {
      if (status) {
        node.setAttribute("contenteditable", status);
      } else {
        node.removeAttribute("contenteditable");
      }
      if (node.querySelectorAll("a").length > 0) {
        let links = node.querySelectorAll("a");
        for (let j = 0, len2 = links.length; j < len2; j++) {
          if (status) {
            links[j].setAttribute("contenteditable", status);
          } else {
            links[j].removeAttribute("contenteditable");
          }
          let linkClickHandler = status
            ? this.__getLinkClickHandler(links[j])
            : this.__linkClickHandlers.get(links[j]);
          if (linkClickHandler) {
            links[j][listenerMethod]("click", linkClickHandler);
          }
          if (!status) {
            this.__linkClickHandlers.delete(links[j]);
          }
        }
      }
    }
  }
  /**
   * Refine the stack logic so that visual class markers
   * do not bleed over into state changes
   */
  undoManagerStackLogic(mutations) {
    if (!this.__dragMoving) {
      this.querySelectorAll(".hax-hovered").forEach((el) => {
        el.classList.remove("hax-hovered");
      });
      // only the editor's marks changed (a block was selected, or drawn
      // again as the page settled): nothing to undo
      const content = this.innerHTML;
      if (
        this.undoStack &&
        content !== this.undoStackPrevValue &&
        // or the page arrived after the history started: that is where it
        // starts, not a step (haxtheweb/issues#3559 S80)
        ((this.undoStack.commands.length === 0 &&
          String(this.undoStackPrevValue || "").trim() === "") ||
          undoSignature(content) === undoSignature(this.undoStackPrevValue))
      ) {
        if (this.undoStack.commands.length === 0) {
          this.undoStackInitialValue = content;
        }
        this.undoStackPrevValue = content;
        return;
      }
      super.undoManagerStackLogic(mutations);
    }
  }
  /**
   * Drop an item onto another
   */
  dropEvent(e) {
    if (this.editMode) {
      this.__dragMoving = false;
      // make sure that IF we had mutations they don't fire till AFTER
      // this prevents issues where the mutation record was combined
      // and then blocked because of being moved
      this.undoManagerStackLogic({});
      // ensure we clear the gravity scrolling drag effect
      clearTimeout(gravityScrollTimer);
      HAXStore._lockContextPosition = false;
      // trick the tray into forcing active to be Configure
      HAXStore.haxTray.activeTab = "item-1";
      let target = null;
      let eventPath = normalizeEventPath(e);
      if (
        e.target.closest("[data-hax-layout]") &&
        e.target.parentNode != e.target.closest("[data-hax-layout]")
      ) {
        target = e.target.closest("[data-hax-layout]");
      } else if (e.target.closest("[contenteditable],img")) {
        target = e.target.closest("[contenteditable],img");
      } else if (e.originalTarget) {
        target = e.originalTarget;
      } else {
        target = e.target;
      }
      // account for a possibly locked drop target
      if (target.getAttribute("data-hax-lock") !== null) {
        // exit early
        return false;
      }
      // account for slot drop on a place holder
      if (eventPath[0].classList.contains("column")) {
        this.__slot = eventPath[0].getAttribute("id").replace("col", "col-");
      } else if (target.getAttribute("slot")) {
        this.__slot = target.getAttribute("slot");
      }
      // walk the children and remove the draggable state needed
      this.querySelectorAll(".hax-hovered").forEach((el) => {
        el.classList.remove("hax-hovered");
      });
      this.querySelectorAll(".hax-drop-above").forEach((el) => {
        el.classList.remove("hax-drop-above");
      });
      this.querySelectorAll(".hax-drop-below").forEach((el) => {
        el.classList.remove("hax-drop-below");
      });
      // remove [data-hax-layout] drops
      this.querySelectorAll(".active").forEach((el) => {
        el.classList.remove("active");
      });
      // Redirect target away from page-break / hax-body / invalid so it never becomes active
      if (target && !this._validElementTest(target, true)) {
        let fallback = target.nextElementSibling;
        while (fallback && !this._validElementTest(fallback, true)) {
          fallback = fallback.nextElementSibling;
        }
        target = fallback || null;
      }
      // establish an activeNode /container based on drop position
      HAXStore.activeNode = target;
      // var for the local drop target
      let local;
      // this helps ensure that what gets drag and dropped is a file
      // this prevents issues with selecting and dragging text (which triggers drag/drop)
      // as well as compatibility with things that are legit in a draggable state
      try {
        // see if we are dropping a file
        if (
          HAXStore.__dragTarget === null &&
          e.dataTransfer &&
          e.dataTransfer.items &&
          e.dataTransfer.items.length > 0 &&
          e.dataTransfer.items[0].kind === "file"
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();

          // Determine the drop target element for placement logic
          if (
            e.target.closest("[data-hax-layout]") &&
            e.target.parentNode != e.target.closest("[data-hax-layout]")
          ) {
            local = e.target.closest("[data-hax-layout]");
          } else if (e.target.closest("[contenteditable],img")) {
            local = e.target.closest("[contenteditable],img");
          }
          // Prevent dropping before page-break
          if (local && local.tagName === "PAGE-BREAK") {
            this.__addAbove = false;
          }

          // what kind of file this is decides what a media player does with
          // it: audio/video joins a playlist, an image becomes its thumbnail,
          // a WebVTT file becomes a caption track (haxtheweb/issues#3488)
          const droppedFiles = Array.from(e.dataTransfer.files || []);
          const firstDropped = droppedFiles[0];
          const isMediaDrop =
            !!firstDropped &&
            ((firstDropped.type &&
              (firstDropped.type.startsWith("audio/") ||
                firstDropped.type.startsWith("video/"))) ||
              /\.(mp4|webm|mov|ogv|mp3|ogg|wav|m4a|flac|aac)$/i.test(
                firstDropped.name || "",
              ));
          const droppedPlayer =
            local &&
            (local.tagName === "VIDEO-PLAYER" ||
              local.tagName === "AUDIO-PLAYER")
              ? local
              : eventPath.find(
                  (el) =>
                    el.tagName === "VIDEO-PLAYER" ||
                    el.tagName === "AUDIO-PLAYER",
                ) || null;
          // a drop only ever applies to the player it landed on
          HAXStore.__mediaThumbnailTarget = null;
          HAXStore.__mediaCaptionTarget = null;
          HAXStore.__mediaDropTarget = null;
          // Check if dropping on an existing image-gallery so we can inject a
          // skeleton placeholder directly into the gallery rather than a generic P
          let galleryParent = null;
          if (local) {
            galleryParent = local.closest
              ? local.closest("image-gallery")
              : null;
            if (!galleryParent) {
              let root = local.getRootNode();
              while (root && root.host) {
                if (root.host.tagName === "IMAGE-GALLERY") {
                  galleryParent = root.host;
                  break;
                }
                root = root.host.getRootNode ? root.host.getRootNode() : null;
              }
            }
          }
          if (!galleryParent) {
            galleryParent = eventPath.find(
              (el) => el.tagName === "IMAGE-GALLERY",
            );
          }
          let tmp;
          if (galleryParent) {
            tmp = globalThis.document.createElement("media-image");
            tmp.setAttribute("uploading", "");
            tmp.setAttribute("source", "");
            galleryParent.appendChild(tmp);
          } else {
            // Check if dropping on a media-playlist or video/audio player so we
            // can inject a skeleton placeholder directly into the playlist.
            // Only audio and video join a playlist: an image or caption file
            // dropped on a player is for that player, not a new item.
            let playlistParent = null;
            if (local && isMediaDrop) {
              playlistParent = local.closest
                ? local.closest("media-playlist")
                : null;
              if (!playlistParent) {
                let root = local.getRootNode();
                while (root && root.host) {
                  if (root.host.tagName === "MEDIA-PLAYLIST") {
                    playlistParent = root.host;
                    break;
                  }
                  root = root.host.getRootNode ? root.host.getRootNode() : null;
                }
              }
            }
            if (!playlistParent && isMediaDrop) {
              playlistParent = eventPath.find(
                (el) => el.tagName === "MEDIA-PLAYLIST",
              );
            }
            // audio/video on a player that is not in a playlist is asked
            // about once it is uploaded (replace, add below or make a
            // playlist), so it waits in a plain placeholder right below it
            if (!playlistParent && isMediaDrop && droppedPlayer) {
              HAXStore.__mediaDropTarget = droppedPlayer;
              if (!local) {
                local = droppedPlayer;
                this.__addAbove = false;
              }
            }
            if (playlistParent) {
              const firstFile = e.dataTransfer.files && e.dataTransfer.files[0];
              const isAudio =
                firstFile &&
                ((firstFile.type && firstFile.type.startsWith("audio/")) ||
                  /\.(mp3|ogg|wav|m4a|flac|aac)$/i.test(firstFile.name));
              tmp = globalThis.document.createElement(
                isAudio ? "audio-player" : "video-player",
              );
              tmp.setAttribute("uploading", "");
              tmp.setAttribute("source", "");
              tmp.setAttribute("media-title", firstFile ? firstFile.name : "");
              playlistParent.appendChild(tmp);
            } else {
              // inject a placeholder P tag which we will then immediately replace
              tmp = globalThis.document.createElement("p");
              // Always do placement logic to insert the placeholder next to the target
              if (
                (local &&
                  ((local.tagName && local.tagName !== "HAX-BODY") ||
                    !local.getAttribute("data-hax-layout"))) ||
                this.__isLayout(eventPath[0])
              ) {
                if (local.getAttribute("slot")) {
                  tmp.setAttribute("slot", local.getAttribute("slot"));
                } else if (eventPath[0].classList.contains("column")) {
                  tmp.setAttribute(
                    "slot",
                    eventPath[0].getAttribute("id").replace("col", "col-"),
                  );
                } else {
                  tmp.removeAttribute("slot");
                }
                if (this.__addAbove !== false) {
                  local.parentNode.insertBefore(tmp, local);
                } else {
                  if (local.nextElementSibling) {
                    local.parentNode.insertBefore(
                      tmp,
                      local.nextElementSibling,
                    );
                  } else {
                    local.parentNode.appendChild(tmp);
                  }
                }
              } else {
                if (eventPath[0].classList.contains("column")) {
                  tmp.setAttribute(
                    "slot",
                    eventPath[0].getAttribute("id").replace("col", "col-"),
                  );
                }
                // account for drop target of main body yet still having a slot attr
                else if (
                  local &&
                  local.tagName === "HAX-BODY" &&
                  tmp.getAttribute("slot")
                ) {
                  tmp.removeAttribute("slot");
                }
                if (local) {
                  local.appendChild(tmp);
                } else {
                  this.appendChild(tmp);
                }
              }
            }
          }
          // an image dropped on a media player becomes its thumbnail, a
          // WebVTT file its captions; both upload, then attach
          if (droppedPlayer) {
            if (
              droppedFiles.some(
                (file) => file.type && file.type.startsWith("image/"),
              )
            ) {
              HAXStore.__mediaThumbnailTarget = droppedPlayer;
            }
            if (droppedFiles.some((file) => HAXStore._isCaptionFile(file))) {
              HAXStore.__mediaCaptionTarget = droppedPlayer;
            }
          }
          // this placeholder will be immediately replaced
          e.placeHolderElement = tmp;
          // fire this specialized event up so things like HAX can intercept
          this.dispatchEvent(
            new CustomEvent("place-holder-file-drop", {
              bubbles: true,
              cancelable: true,
              composed: true,
              detail: e,
            }),
          );
        } else {
          // set taget based on drag target
          target = HAXStore.__dragTarget;
          local = e.target;
          if (
            e.target.closest("[data-hax-layout]") &&
            e.target.parentNode != e.target.closest("[data-hax-layout]")
          ) {
            local = e.target.closest("[data-hax-layout]");
          } else if (e.target.closest("[contenteditable],img")) {
            local = e.target.closest("[contenteditable],img");
          }
          // Prevent dropping before page-break
          if (local && local.tagName === "PAGE-BREAK") {
            this.__addAbove = false;
          }
          // if we have a slot on what we dropped into then we need to mirror that item
          // and place ourselves below it in the DOM
          if (
            local &&
            target &&
            this._validElementTest(target) &&
            target !== local
          ) {
            // Special handling to prevent nested lists:
            // If dropping a UL/OL onto a LI, redirect to drop after the parent UL/OL
            if (
              ["UL", "OL"].includes(target.tagName) &&
              local.tagName === "LI" &&
              local.parentElement &&
              ["UL", "OL"].includes(local.parentElement.tagName)
            ) {
              // Redirect drop target to the parent list instead of the LI
              local = local.parentElement;
            }

            // Auto-create image gallery when dragging an image onto another image
            if (
              HAXStore._isImageElement(target) &&
              HAXStore._isImageElement(local)
            ) {
              const imageGallerySchema =
                HAXStore.haxSchemaFromTag("image-gallery");
              if (imageGallerySchema && imageGallerySchema.gizmo) {
                // If the target is already inside an image-gallery, append the dragged image there
                let galleryParent = eventPath.find(
                  (el) => el.tagName === "IMAGE-GALLERY",
                );
                if (!galleryParent && local.getRootNode) {
                  let root = local.getRootNode();
                  while (root && root.host) {
                    if (root.host.tagName === "IMAGE-GALLERY") {
                      galleryParent = root.host;
                      break;
                    }
                    root = root.host.getRootNode
                      ? root.host.getRootNode()
                      : null;
                  }
                }
                if (galleryParent) {
                  galleryParent.appendChild(target);
                  HAXStore.activeNode = target;
                  this.dispatchEvent(
                    new CustomEvent("hax-drop-focus-event", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      detail: target,
                    }),
                  );
                  this.scrollHere(target);
                  this.positionContextMenus();
                  e.preventDefault();
                  e.stopPropagation();
                  HAXStore.__dragTarget = null;
                  this.__manageFakeEndCap(false);
                  return;
                }
                // the image already on the page first, then the dropped one
                local.parentNode.insertBefore(target, local.nextSibling);
                this.haxMakeImageGallery([local, target]);
                e.preventDefault();
                e.stopPropagation();
                HAXStore.__dragTarget = null;
                this.__manageFakeEndCap(false);
                return;
              }
            }

            // Auto-create media-playlist when dragging a media element onto another media element
            // or onto an existing media-playlist
            if (
              HAXStore._isMediaElement(target) &&
              (HAXStore._isMediaElement(local) ||
                local.tagName === "MEDIA-PLAYLIST" ||
                eventPath.some((el) => el.tagName === "MEDIA-PLAYLIST"))
            ) {
              const mediaPlaylistSchema =
                HAXStore.haxSchemaFromTag("media-playlist");
              if (mediaPlaylistSchema && mediaPlaylistSchema.gizmo) {
                // If the target is already inside a media-playlist, append the dragged media there
                let playlistParent = eventPath.find(
                  (el) => el.tagName === "MEDIA-PLAYLIST",
                );
                if (!playlistParent && local.getRootNode) {
                  let root = local.getRootNode();
                  while (root && root.host) {
                    if (root.host.tagName === "MEDIA-PLAYLIST") {
                      playlistParent = root.host;
                      break;
                    }
                    root = root.host.getRootNode
                      ? root.host.getRootNode()
                      : null;
                  }
                }
                if (!playlistParent && local.tagName === "MEDIA-PLAYLIST") {
                  playlistParent = local;
                }
                if (playlistParent) {
                  playlistParent.appendChild(target);
                  HAXStore.activeNode = target;
                  this.dispatchEvent(
                    new CustomEvent("hax-drop-focus-event", {
                      bubbles: true,
                      cancelable: true,
                      composed: true,
                      detail: target,
                    }),
                  );
                  this.scrollHere(target);
                  this.positionContextMenus();
                  e.preventDefault();
                  e.stopPropagation();
                  HAXStore.__dragTarget = null;
                  this.__manageFakeEndCap(false);
                  return;
                }
                const playlist =
                  globalThis.document.createElement("media-playlist");
                if (local.getAttribute("slot")) {
                  playlist.setAttribute("slot", local.getAttribute("slot"));
                } else if (eventPath[0].classList.contains("column")) {
                  playlist.setAttribute(
                    "slot",
                    eventPath[0].getAttribute("id").replace("col", "col-"),
                  );
                } else {
                  playlist.removeAttribute("slot");
                }
                const parent = local.parentNode;
                const nextSibling = local.nextElementSibling;
                playlist.appendChild(local);
                if (nextSibling && nextSibling.parentNode === parent) {
                  parent.insertBefore(playlist, nextSibling);
                } else {
                  parent.appendChild(playlist);
                }
                playlist.appendChild(target);
                HAXStore.activeNode = playlist;
                this.dispatchEvent(
                  new CustomEvent("hax-drop-focus-event", {
                    bubbles: true,
                    cancelable: true,
                    composed: true,
                    detail: playlist,
                  }),
                );
                this.scrollHere(playlist);
                this.positionContextMenus();
                e.preventDefault();
                e.stopPropagation();
                HAXStore.__dragTarget = null;
                this.__manageFakeEndCap(false);
                return;
              }
            }

            // incase this came from a grid plate, drop the slot so it works
            try {
              if (
                (local.tagName !== "HAX-BODY" && !this.__isLayout(local)) ||
                this.__isLayout(eventPath[0])
              ) {
                if (local.getAttribute("slot")) {
                  target.setAttribute("slot", local.getAttribute("slot"));
                } else if (eventPath[0].classList.contains("column")) {
                  target.setAttribute(
                    "slot",
                    eventPath[0].getAttribute("id").replace("col", "col-"),
                  );
                } else {
                  target.removeAttribute("slot");
                }
                if (this.__addAbove !== false) {
                  local.parentNode.insertBefore(target, local);
                } else {
                  if (local.nextElementSibling) {
                    local.parentNode.insertBefore(
                      target,
                      local.nextElementSibling,
                    );
                  } else {
                    local.parentNode.appendChild(target);
                  }
                }
              } else {
                if (eventPath[0].classList.contains("column")) {
                  target.setAttribute(
                    "slot",
                    eventPath[0].getAttribute("id").replace("col", "col-"),
                  );
                }
                // account for drop target of main body yet still having a slot attr
                else if (
                  local.tagName === "HAX-BODY" &&
                  target.getAttribute("slot")
                ) {
                  target.removeAttribute("slot");
                }
                local.appendChild(target);
              }
            } catch (e) {
              console.warn(e);
            }
            // ensure that if we caught this event we process it
            e.preventDefault();
            e.stopPropagation();
          }
          // position arrows / set focus in case the DOM got updated above
          if (
            target &&
            this._validElementTest(target) &&
            typeof target.focus === "function"
          ) {
            HAXStore.activeNode = target;
            // @see haxHooks: trayDragNDropToNode
            if (HAXStore.testHook(HAXStore.activeNode, "trayDragNDropToNode")) {
              HAXStore.runHook(HAXStore.activeNode, "trayDragNDropToNode", [
                HAXStore.activeNode,
              ]);
            }
            // fire event saying that we dropped an item and gained
            // focus which should prioritize certain actions over a
            // normal focus shift
            this.dispatchEvent(
              new CustomEvent("hax-drop-focus-event", {
                bubbles: true,
                cancelable: true,
                composed: true,
                detail: this.activeNode,
              }),
            );
            this.scrollHere(this.activeNode);
            this.positionContextMenus();
          }
        }
      } catch (e) {
        console.warn(e);
      }
    }
    // reset this after the drop happens
    HAXStore.__dragTarget = null;
    this.__manageFakeEndCap(false);
  }
  /**
   * Enter an element, meaning we've over it while dragging
   */
  __isFileDrop(e) {
    return (
      e.dataTransfer &&
      e.dataTransfer.items &&
      e.dataTransfer.items.length > 0 &&
      e.dataTransfer.items[0].kind === "file"
    );
  }
  __updateDropPosition(target, e) {
    const rect = target.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    if (e.clientY < midY) {
      target.classList.add("hax-drop-above");
      target.classList.remove("hax-drop-below");
      this.__addAbove = true;
    } else {
      target.classList.add("hax-drop-below");
      target.classList.remove("hax-drop-above");
      this.__addAbove = false;
    }
  }
  dragEnter(e) {
    if (
      this.editMode &&
      e.currentTarget &&
      (HAXStore.__dragTarget || this.__isFileDrop(e))
    ) {
      this.__dragMoving = true;
      e.preventDefault();
      if (e.currentTarget.classList) {
        e.currentTarget.classList.add("hax-hovered");
        this.__updateDropPosition(e.currentTarget, e);
      }
      // perform check for edge of screen
      this.handleMousemove(e);
    }
  }
  // refactored from https://github.com/bennadel/JavaScript-Demos/blob/master/demos/window-edge-scrolling/index.htm
  // I adjust the window scrolling in response to the given mousemove event.
  handleMousemove(e) {
    // NOTE: Much of the information here, with regard to document dimensions,
    // viewport dimensions, and window scrolling is derived from JavaScript.info.
    // I am consuming it here primarily as NOTE TO SELF.
    // --
    // Read More: https://javascript.info/size-and-scroll-window
    // --
    // CAUTION: The viewport and document dimensions can all be CACHED and then
    // recalculated on window-resize events (for the most part). I am keeping it
    // all here in the mousemove event handler to remove as many of the moving
    // parts as possible and keep the demo as simple as possible.

    // Get the viewport-relative coordinates of the mousemove event.
    let viewportX = e.clientX;
    let viewportY = e.clientY;

    // Get the viewport dimensions.
    let viewportWidth = globalThis.document.documentElement.clientWidth;
    let viewportHeight = globalThis.document.documentElement.clientHeight;

    // Next, we need to determine if the mouse is within the "edge" of the
    // viewport, which may require scrolling the window . To do this, we need to
    // calculate the boundaries of the edge in the viewport (these coordinates
    // are relative to the viewport grid system).
    let edgeTop = edgeSize;
    let edgeLeft = edgeSize;
    let edgeBottom = viewportHeight - edgeSize;
    let edgeRight = viewportWidth - edgeSize;

    let isInLeftEdge = viewportX < edgeLeft;
    let isInRightEdge = viewportX > edgeRight;
    let isInTopEdge = viewportY < edgeTop;
    let isInBottomEdge = viewportY > edgeBottom;

    // If the mouse is not in the viewport edge, there's no need to calculate
    // anything else.
    if (!(isInLeftEdge || isInRightEdge || isInTopEdge || isInBottomEdge)) {
      clearTimeout(gravityScrollTimer);
      return;
    }

    // If we made it this far, the user's mouse is located within the edge of the
    // viewport. As such, we need to check to see if scrolling needs to be done.

    // Get the document dimensions.
    // --
    // NOTE: The various property reads here are for cross-browser compatibility
    // as outlined in the JavaScript.info site (link provided above).
    let documentWidth = Math.max(
      globalThis.document.body.scrollWidth,
      globalThis.document.body.offsetWidth,
      globalThis.document.body.clientWidth,
      globalThis.document.documentElement.scrollWidth,
      globalThis.document.documentElement.offsetWidth,
      globalThis.document.documentElement.clientWidth,
    );
    let documentHeight = Math.max(
      globalThis.document.body.scrollHeight,
      globalThis.document.body.offsetHeight,
      globalThis.document.body.clientHeight,
      globalThis.document.documentElement.scrollHeight,
      globalThis.document.documentElement.offsetHeight,
      globalThis.document.documentElement.clientHeight,
    );

    // Calculate the maximum scroll offset in each direction. Since you can only
    // scroll the overflow portion of the document, the maximum represents the
    // length of the document that is NOT in the viewport.
    let maxScrollX = documentWidth - viewportWidth;
    let maxScrollY = documentHeight - viewportHeight;

    // As we examine the mousemove event, we want to adjust the window scroll in
    // immediate response to the event; but, we also want to continue adjusting
    // the window scroll if the user rests their mouse in the edge boundary. To
    // do this, we'll invoke the adjustment logic immediately. Then, we'll setup
    // a timer that continues to invoke the adjustment logic while the window can
    // still be scrolled in a particular direction.
    // --
    // NOTE: There are probably better ways to handle the ongoing animation
    // check. But, the point of this demo is really about the math logic, not so
    // much about the interval logic.
    (function checkForWindowScroll() {
      clearTimeout(gravityScrollTimer);

      if (adjustWindowScroll()) {
        gravityScrollTimer = setTimeout(checkForWindowScroll, 30);
      }
    })();
    // Adjust the window scroll based on the user's mouse position. Returns True
    // or False depending on whether or not the window scroll was changed.
    function adjustWindowScroll() {
      // Get the current scroll position of the document.
      let currentScrollX = globalThis.pageXOffset;
      let currentScrollY = globalThis.pageYOffset;

      // Determine if the window can be scrolled in any particular direction.
      let canScrollUp = currentScrollY > 0;
      let canScrollDown = currentScrollY < maxScrollY;
      let canScrollLeft = currentScrollX > 0;
      let canScrollRight = currentScrollX < maxScrollX;

      // Since we can potentially scroll in two directions at the same time,
      // let's keep track of the next scroll, starting with the current scroll.
      // Each of these values can then be adjusted independently in the logic
      // below.
      let nextScrollX = currentScrollX;
      let nextScrollY = currentScrollY;

      // As we examine the mouse position within the edge, we want to make the
      // incremental scroll changes more "intense" the closer that the user
      // gets the viewport edge. As such, we'll calculate the percentage that
      // the user has made it "through the edge" when calculating the delta.
      // Then, that use that percentage to back-off from the "max" step value.

      // Should we scroll left?
      if (isInLeftEdge && canScrollLeft) {
        let intensity = (edgeLeft - viewportX) / edgeSize;

        nextScrollX = nextScrollX - maxStep * intensity;

        // Should we scroll right?
      } else if (isInRightEdge && canScrollRight) {
        let intensity = (viewportX - edgeRight) / edgeSize;

        nextScrollX = nextScrollX + maxStep * intensity;
      }

      // Should we scroll up?
      if (isInTopEdge && canScrollUp) {
        let intensity = (edgeTop - viewportY) / edgeSize;

        nextScrollY = nextScrollY - maxStep * intensity;

        // Should we scroll down?
      } else if (isInBottomEdge && canScrollDown) {
        let intensity = (viewportY - edgeBottom) / edgeSize;

        nextScrollY = nextScrollY + maxStep * intensity;
      }

      // Sanitize invalid maximums. An invalid scroll offset won't break the
      // subsequent .scrollTo() call; however, it will make it harder to
      // determine if the .scrollTo() method should have been called in the
      // first place.
      nextScrollX = Math.max(0, Math.min(maxScrollX, nextScrollX));
      nextScrollY = Math.max(0, Math.min(maxScrollY, nextScrollY));

      if (nextScrollX !== currentScrollX || nextScrollY !== currentScrollY) {
        globalThis.scrollTo(nextScrollX, nextScrollY);
        return true;
      } else {
        return false;
      }
    }
  }
  /**
   * Leaving an element while dragging.
   */
  dragLeave(e) {
    if (this.editMode && e.target && e.target.classList) {
      this.__dragMoving = true;
      e.target.classList.remove("hax-hovered");
    }
  }

  toggleElementEditMode(node, editProp) {
    if (node[editProp]) {
      this.unsetElementEditMode(node, editProp);
    } else {
      this.setElementEditMode(node, editProp);
    }
  }

  unsetElementEditMode(node = this.activeNode) {
    if (!node || !node.getAttribute) return;
    let editProp = node.getAttribute("data-element-edit-mode") || "editMode";
    node[editProp] = false;
    this.__applyNodeEditableState(node, this.editMode);
    HAXStore.activeEditingElement = null;
    this.editElementToggled = false;
    this.__ignoreActive = false;
  }

  setElementEditMode(node, editProp = "editMode") {
    node.setAttribute("data-element-edit-mode", editProp);
    node[editProp] = true;
    HAXStore.activeEditingElement = node;
    this.editElementToggled = false;
    this.__ignoreActive = true;
    this.activeNode.removeAttribute("contenteditable");
    this.activeNode.removeAttribute("data-hax-active");
    this.__applyDragDropState(this.activeNode, false);
    HAXStore.activeEditingElement.focus();
  }
  /**
   * removes edit mode from grid by reverting to properties saved before editing
   *
   * @param {object} node node that could be a grid
   * @memberof HaxBody
   */
  unsetSlotEditMode(node) {
    if (node.getAttribute && node.getAttribute) {
      let settings = !node.getAttribute("data-grid-saved-settings")
        ? undefined
        : JSON.parse(node.getAttribute("data-grid-saved-settings"));
      Object.keys(settings || {}).forEach((key) => (node[key] = settings[key]));
      node.removeAttribute("data-grid-saved-settings");
    }
  }
  /**
   * saves grid settings before applying edit mode settings
   *
   * @param {object} node node that could be a grid
   * @memberof HaxBody
   */
  setSlotEditMode(node, settings, _focusTarget) {
    let saved = !node.getAttribute("data-grid-saved-settings")
        ? {}
        : JSON.parse(node.getAttribute("data-grid-saved-settings")),
      keys = Object.keys(saved);
    Object.keys(settings || {}).forEach((key) => {
      //only save a setting if it hasn't alreay been saved by a sibling slot
      if (!keys.includes(key)) saved[key] = node[key];
      node[key] = settings[key];
    });
    node.setAttribute("data-grid-saved-settings", JSON.stringify(saved));
  }
  /**
   * React to a new node being set to active.
   */
  async _activeNodeChanged(newValue, oldValue) {
    // where the block being moved to is on screen, before the old one lets
    // go of its active styles (they can change the space above it)
    const keep = (newValue && newValue.isConnected && newValue) || oldValue;
    const keepTop =
      keep && keep.isConnected && keep.getBoundingClientRect
        ? keep.getBoundingClientRect().top
        : null;
    // close any open popover items
    globalThis.SimplePopoverManager.requestAvailability().opened = false;
    // ensures this is not visible as we could be editing a link and click away
    if (globalThis.document.querySelector("rich-text-editor-prompt")) {
      globalThis.document.querySelector("rich-text-editor-prompt").close();
    }
    this.contextMenus.plate.disableDuplicate = false;
    this.contextMenus.plate.disableOps = false;
    this.contextMenus.plate.disableItemOps = false;
    this.contextMenus.plate.canMoveElement = this.canMoveElement;
    setTimeout(() => {
      this.prevKeyActiveNode = null;
    }, 5);
    if (oldValue) {
      oldValue.removeAttribute("data-hax-active");
    }
    if (newValue) {
      newValue.setAttribute("data-hax-active", "data-hax-active");
    }
    // room for the bar above the new block, before anything paints
    this._reserveBarRoom(keep, keepTop);
    //prevent mutation
    if (!!newValue && !!oldValue && HAXStore.isGridPlateElement(newValue)) {
      this.__ignoreActive = true;
    }
    if (
      this.editMode &&
      typeof newValue !== typeof undefined &&
      newValue !== null &&
      newValue.parentNode &&
      newValue.tagName
    ) {
      let tag = newValue.tagName.toLowerCase();
      // remove the menu, establish the new active, then reapply
      // this is nessecary because the context menu gets appended into
      // the document
      // only hide if we change containers
      if (
        (HAXStore.isTextElement(newValue) ||
          newValue.tagName === "HR" ||
          HAXStore.isGridPlateElement(newValue)) &&
        newValue.getAttribute("data-hax-lock") === null &&
        newValue.parentNode.getAttribute("data-hax-lock") === null
      ) {
        newValue.setAttribute("contenteditable", true);
        this.setAttribute("contenteditable", true);
      } else {
        newValue.removeAttribute("contenteditable");
        this.removeAttribute("contenteditable");
      }
      this._keepContextVisible();
      // hack, show the icon of the item in the context menu without menu tapping store
      this.contextMenus.text.realSelectedValue = tag;
      // ensure layout descendants stay hydrated when parent grid is re-selected
      if (HAXStore.isGridPlateElement(newValue)) {
        await this.__rehydrateLayoutDescendants(newValue, this.editMode);
      }
    }
    // just hide menus if we don't have an active item
    else if (newValue === null) {
      this.hideContextMenus();
      this.__oldActiveNode = oldValue;
    }
    // attempt old value processing on element changed
    // @see haxHooks activeElementChanged
    if (
      this.editMode &&
      (await HAXStore.runHook(oldValue, "activeElementChanged", [
        oldValue,
        false,
      ]))
    ) {
      this.__ignoreActive = true;
    }
    // attempt new value processing on element changed
    // @see haxHooks activeElementChanged
    if (
      this.editMode &&
      (await HAXStore.runHook(newValue, "activeElementChanged", [
        newValue,
        true,
      ]))
    ) {
      this.__ignoreActive = true;
    }
    // OLD VALUE TEST
    // support for custom editing interfaces defined by the element
    // this requires wrapping to modify which as the data is in it's slow it could
    // do whatever it wants but the expectation is it is ONLY working with that element
    if (this.editMode && oldValue && oldValue.tagName) {
      let oldSchema = HAXStore.haxSchemaFromTag(oldValue.tagName.toLowerCase());
      // account for other things injecting a UI that needs removed on loss of focus
      if (
        oldSchema.editingElement != "core" ||
        (oldValue.parentNode &&
          oldValue.parentNode.haxUIElement &&
          oldValue.parentNode === HAXStore.activeEditingElement)
      ) {
        this.__ignoreActive = true;
        // run internal state hook if it exist and if we get a response
        let replacement = await HAXStore.runHook(
          oldValue.parentNode,
          "activeElementChanged",
          [oldValue, false],
        );
        if (replacement && replacement !== oldValue) {
          // test for slots to match to ensure this is maintained
          if (
            oldValue &&
            oldValue.getAttribute &&
            oldValue.getAttribute("slot") != null
          ) {
            replacement.setAttribute("slot", oldValue.getAttribute("slot"));
          }
          // clean up from possible clone of settings we don't allow cloning
          // haxProperties supports element saying what internals it needs
          // garbage collected
          if (
            oldSchema.saveOptions &&
            oldSchema.saveOptions.unsetAttributes &&
            oldSchema.saveOptions.unsetAttributes.length
          ) {
            for (let i in oldSchema.saveOptions.unsetAttributes) {
              replacement.removeAttribute(
                oldSchema.saveOptions.unsetAttributes[i],
              );
            }
          }
          // this implies there was a replacement had AND that this response HTML object
          // is different than what was passed in. In this instance we will end up
          // firing the unwrap to unpeal the element w/ the new content but
          // we need to ensure that the event binding is correctly applied
          this.__applyNodeEditableState(replacement, this.editMode);
        }
        // this effectively removes the editing element
        unwrap(HAXStore.activeEditingElement);
        HAXStore.activeEditingElement = null;
      }
    }
    // NEW VALUE
    // support for custom editing interfaces defined by the element
    // this requires wrapping to modify which as the data is in it's slow it could
    // do whatever it wants but the expectation is it is ONLY working with that element
    if (this.editMode && newValue) {
      let newSchema = HAXStore.haxSchemaFromTag(newValue.tagName);
      if (
        newSchema &&
        newSchema.editingElement &&
        newSchema.editingElement != "core"
      ) {
        // support having to import the definition; this is typical
        if (newSchema.editingElement.import) {
          let basePath =
            new URL("./hax-body.js", import.meta.url).href + "/../../../";
          // support base path global override
          if (globalThis.WCGlobalBasePath) {
            basePath = globalThis.WCGlobalBasePath;
          }
          await import(`${basePath}${newSchema.editingElement.import}`);
        }
        HAXStore.activeEditingElement = globalThis.document.createElement(
          newSchema.editingElement.tag,
        );
        // test for slots to match to ensure this is maintained
        if (newValue.getAttribute && newValue.getAttribute("slot") != null) {
          HAXStore.activeEditingElement.setAttribute(
            "slot",
            newValue.getAttribute("slot"),
          );
        }
        // support for a callback on insert to do any additional work it wants
        // this is useful for setting default properties for example
        if (newSchema.editingElement.callback) {
          newSchema.editingElement.callback(HAXStore.activeEditingElement);
        }
        this.__ignoreActive = true;
        wrap(newValue, HAXStore.activeEditingElement);
        // @see haxHooks activeElementChanged, this is run on the editing element too
        await HAXStore.runHook(
          HAXStore.activeEditingElement,
          "activeElementChanged",
          [newValue, true],
        );
      }
    }
    if (
      oldValue &&
      oldValue.parentNode &&
      (!newValue ||
        !newValue.parentNode ||
        newValue.parentNode !== oldValue.parentNode)
    )
      this.unsetSlotEditMode(oldValue.parentNode);
    this.unsetElementEditMode(oldValue);
  }
  /**
   * Handle display and position of the context menu
   */
  _showContextMenu(menu) {
    menu.setAttribute("on-screen", "on-screen");
    menu.classList.add("hax-context-visible", "hax-context-menu-active");
  }
  /**
   * Simple hide / reset of whatever menu it's handed.
   */
  _hideContextMenu(menu) {
    if (!menu) return;
    menu.removeAttribute("on-screen");
    menu.classList.remove("hax-context-visible");
    menu.classList.remove("hax-context-menu-active");
  }
  /**
   * Find the next thing to tab forward to.
   */
  _tabKeyPressed() {
    // try selection / tab block since range can cause issues
    if (this.activeNode && HAXStore.getRange().cloneRange) {
      try {
        let focus = false;
        let node = this.activeNode.parentNode;
        const activeNodeTagName = this.activeNode.parentNode.tagName;
        let range = HAXStore.getRange().cloneRange();
        let tagTest = range.commonAncestorContainer.tagName;
        if (typeof tagTest === typeof undefined) {
          tagTest = range.commonAncestorContainer.parentNode.tagName;
        }
        if (
          ["UL", "OL", "LI"].includes(activeNodeTagName) ||
          ["UL", "OL", "LI"].includes(tagTest)
        ) {
          if (this.polyfillSafe) {
            this.__tabTrap = true;
            this.__indentTrap = true;
            const replacement = this.haxChangeTagName(
              this.activeNode,
              "indent",
              true,
            );
            HAXStore.activeNode = replacement;
            HAXStore._positionCursorInNode(replacement, 0);
          }
        } else {
          while (!focus) {
            // do nothing
            if (node.nextSibling == null) {
              focus = true;
            } else if (typeof node.nextSibling.focus === "function") {
              node.nextSibling.focus();
              focus = true;
            } else {
              node = node.nextSibling;
            }
          }
        }
      } catch (e) {
        console.warn(e);
      }
    }
  }
  /**
   * Move back through things when tab back pressed
   */
  _tabBackKeyPressed() {
    // try selection / tab block since range can cause issues
    if (this.activeNode && HAXStore.getRange().cloneRange) {
      try {
        let node = this.activeNode.parentNode;
        const activeNodeTagName = this.activeNode.parentNode.tagName;
        let range = HAXStore.getRange().cloneRange();
        let tagTest = range.commonAncestorContainer.tagName;
        if (typeof tagTest === typeof undefined) {
          tagTest = range.commonAncestorContainer.parentNode.tagName;
        }
        if (
          ["UL", "OL", "LI"].includes(activeNodeTagName) ||
          ["UL", "OL", "LI"].includes(tagTest)
        ) {
          if (this.polyfillSafe) {
            this.__tabTrap = true;
            this.__indentTrap = true;
            const replacement = this.haxChangeTagName(
              this.activeNode,
              "outdent",
              true,
            );
            HAXStore.activeNode = replacement;
            HAXStore._positionCursorInNode(replacement, 0);
          }
        } else {
          if (node != null) {
            // step back ignoring hax- prefixed elements
            while (node != null && !this._validElementTest(node)) {
              node = node.previousSibling;
            }
          }
          if (node != null) {
            setTimeout(() => {
              node.focus();
            }, 50);
          }
        }
      } catch (e) {
        console.warn(e);
      }
    }
  }
}
globalThis.customElements.define(HaxBody.tag, HaxBody);
export { HaxBody };
