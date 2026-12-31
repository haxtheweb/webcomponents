/**
 * Copyright 2022 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, css, html, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminPrimitives,
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
  HaxUiAdminIcons,
} from "@haxtheweb/hax-body/lib/hax-ui-styles.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { placeImportedPages } from "@haxtheweb/haxcms-elements/lib/core/utils/import-addresses.js";
import { autorun, toJS } from "mobx";
import { JSONOutlineSchemaItem } from "@haxtheweb/json-outline-schema/lib/json-outline-schema-item.js";
import { JsonOutlineSchema } from "@haxtheweb/json-outline-schema/json-outline-schema.js";
import "@haxtheweb/simple-popover/simple-popover.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import { contextMenuShortcut } from "@haxtheweb/simple-fields/lib/simple-context-menu.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import {
  haxElementToNode,
  sanitizeHTMLString,
} from "@haxtheweb/utils/utils.js";
import { safeNavigateHref } from "@haxtheweb/utils/lib/sanitize.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";

// pointer travel (px) before a mouse or pen press becomes a drag
const DRAG_THRESHOLD = 5;
// touch: how long a still finger rests on a row before it picks the row up
const TOUCH_HOLD_MS = 350;
// mouse: how long a still press on an open parent waits before folding it
const FOLD_HOLD_MS = 700;
// distance from the scroll container edge that starts auto-scrolling
const AUTOSCROLL_EDGE = 40;
// the deepest a page may sit: 10 levels, the same cap both backends keep
// (haxtheweb/issues#3466). MAX_DEPTH is the deepest indent, counted from 0.
const MAX_LEVELS = 10;
const MAX_DEPTH = MAX_LEVELS - 1;
const DENSITIES = ["compact", "default", "roomy"];
// a setting shared with the site reports (one list density per browser)
const DENSITY_KEY = "admin.listDensity";
// how much to show after a change, by the input that made it: a drag
// already showed a mouse user where things went, so mouse stays light;
// touch, where a finger hides the spot, gets the most
const MOTION = {
  mouse: {
    slide: 1,
    grow: 1,
    flip: 1.6,
    landed: 700,
    quiet: true,
    flash: 0,
    nudge: false,
    scroll: "nearest",
    dropSlide: false,
  },
  keyboard: {
    slide: 1.2,
    grow: 1.2,
    flip: 2,
    landed: 1100,
    quiet: false,
    flash: 700,
    nudge: false,
    scroll: "nearest",
    dropSlide: true,
  },
  touch: {
    slide: 1.7,
    grow: 1.7,
    flip: 2.6,
    landed: 1500,
    quiet: false,
    flash: 1000,
    nudge: true,
    scroll: "center",
    dropSlide: true,
  },
};
// room kept between a revealed row and the sticky toolbar or footer
const REVEAL_GAP = 8;
// Alt+arrow presses that can wait behind a move still being shown
const MAX_QUEUED_MOVES = 3;
// A top-level page's parent can be null, "" (older and imported sites) or
// missing; all three are the same top level. Every parent comparison goes
// through this so one outline never splits its top level into groups.
const parentKey = (parent) =>
  parent === undefined || parent === null || parent === "" ? null : parent;
// more open pages than this and their "Add" buttons are made on demand
const LAZY_OPS_MIN = 20;
// more rows than this (pages and add rows) and what a row draws besides its
// title is made once the row comes near the view
const LAZY_ROWS_MIN = 400;
// rows drawn whole right away, before anything has been measured
const LAZY_ROWS_FIRST = 60;
// rows are watched in groups of this many, by the first row of each. The
// margin is taller than a group, so a group in view is always noticed
const LAZY_ROWS_GROUP = 20;
const LAZY_ROWS_MARGIN = "1200px 0px";
const UNDO_MS = 8000;
const NUDGE_MS = 6000;
// the page actions menu each row renders, in order. Items show the key
// handleTreeItemKeydown mirrors (_menuShortcut) and are disabled while the
// page is locked unless shortcut / lockable is false; icon and label (an
// i18n key) may be functions of (item, locked); content items only show
// when the page has contents and content ops are on; separator draws an hr
// a lock keeps a page's title and content, not its place: moving stays on
// (lockable: false), the same as the backends allow (haxtheweb/issues#3466)
const PAGE_MENU_ITEMS = [
  {
    value: "up",
    icon: HaxUiAdminIcons.moveUp,
    label: "moveUp",
    lockable: false,
  },
  {
    value: "down",
    icon: HaxUiAdminIcons.moveDown,
    label: "moveDown",
    lockable: false,
  },
  {
    value: "in",
    icon: "hax:outline-designer-indent",
    label: "indent",
    lockable: false,
  },
  {
    value: "out",
    icon: "hax:outline-designer-outdent",
    label: "outdent",
    lockable: false,
  },
  {
    value: "edit-title",
    icon: HaxUiAdminIcons.edit,
    label: "editTitle",
    autofocus: true,
  },
  { value: "add", icon: "hax:add-page", label: "addPage" },
  { value: "add-child", icon: "hax:add-child-page", label: "addSubpage" },
  {
    value: "content",
    icon: "editor:insert-drive-file",
    label: "contentStructure",
    shortcut: false,
    content: true,
  },
  { value: "duplicate", icon: "content-copy", label: "duplicate" },
  {
    value: "goto",
    icon: "open-in-browser",
    label: "goToPage",
    shortcut: false,
    lockable: false,
  },
  {
    value: "lock",
    icon: (item, locked) => (locked ? "icons:lock" : "icons:lock-open"),
    label: (item, locked) => (locked ? "unlock" : "lock"),
    shortcut: false,
    lockable: false,
  },
  {
    value: "delete",
    className: "delete-button danger",
    icon: (item) =>
      item.delete ? HaxUiAdminIcons.history : HaxUiAdminIcons.delete,
    label: (item) => (item.delete ? "restore" : "delete"),
    separator: true,
  },
];
/**
 * `outline-designer`
 * @element outline-designer
 * `tools to modify and visualize JSON Outline Schema for editing`
 *
 * Interaction (haxtheweb/issues#3180): one pointer-based drag for mouse,
 * pen and touch with an insertion line that shows the landing level,
 * sideways dragging to change level, roving keyboard focus with
 * Alt+arrow moves, and density in place of zoom. The items it reads and
 * the getData() it returns are unchanged.
 * @demo demo/index.html
 */
export class OutlineDesigner extends SchemaBehaviors(I18NMixin(LitElement)) {
  static get styles() {
    return [
      ...HaxUiAdminTokens,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          display: block;
          /* only takes effect when a host makes the designer scroll */
          scroll-padding-top: var(--outline-designer-scroll-pad-top, 0);
          scroll-padding-bottom: var(--outline-designer-scroll-pad-bottom, 0);
          font-family: var(--hax-ui-admin-font-family);
          color: var(--hax-ui-text);
          --outline-designer-row-height: var(--hax-ui-row-height);
          --outline-designer-indent: var(--hax-ui-indent);
          margin-bottom: var(--ddd-spacing-10);
          /* narrow hosts (a phone, a slim panel) fold the toolbar into an
             Options menu; queried on the designer's own width */
          container: outline-designer / inline-size;
        }
        :host([density="compact"]) {
          --outline-designer-row-height: var(--hax-ui-row-height-compact);
        }
        :host([density="roomy"]) {
          --outline-designer-row-height: var(--hax-ui-row-height-roomy);
        }
        .controls simple-toolbar-button.control[disabled] {
          --simple-toolbar-button-disabled-opacity: 0.3;
        }
        .controls {
          position: sticky;
          top: var(--outline-designer-sticky-top, 0);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-1);
          background-color: var(--hax-ui-surface);
          /* above rows' toggles (1), nudge (2) and dropline (3) */
          z-index: 4;
          padding: var(--ddd-spacing-2) 0;
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .controls.store-tools {
          gap: var(--ddd-spacing-2);
          align-items: flex-end;
        }
        /* import step: where the pages go, as two labelled selects in the
           shared admin field style (hax-ui-simple-field compact) */
        .import-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          gap: var(--ddd-spacing-3);
          margin-right: var(--ddd-spacing-1);
        }
        .import-field {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-1);
          min-width: 200px;
        }
        /* the field names its select itself (a label for= cannot reach
           into its shadow root); the visible words stay above it */
        .import-field simple-fields-field::part(label) {
          display: none;
        }
        .import-field .import-label {
          font-family: var(--ddd-font-navigation);
          font-size: var(--hax-ui-admin-font-size-xs, 12px);
          font-weight: var(--ddd-font-weight-medium, 500);
          color: var(--hax-ui-text-muted, currentColor);
        }
        .controls simple-toolbar-button.control,
        .controls ::slotted(simple-toolbar-button) {
          margin: 0;
          --simple-toolbar-button-height: var(--ddd-icon-md);
          --simple-toolbar-button-min-width: var(--ddd-icon-md);
          --simple-toolbar-button-border-width: 1px;
          /* outlined like .hax-ui-btn: surface, strong line, no fill of
             the site palette's colors */
          --simple-toolbar-border-color: var(--hax-ui-line-strong);
          --simple-toolbar-border-radius: var(--hax-ui-radius);
          border-radius: var(--hax-ui-radius);
          --simple-toolbar-button-padding: 3px 6px;
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
        }
        .controls simple-toolbar-button.control:hover,
        .controls ::slotted(simple-toolbar-button:hover) {
          background-color: var(--hax-ui-control-hover);
          --simple-toolbar-border-color: var(--hax-ui-line-strong);
        }
        @media screen and (max-width: 900px) {
          .controls.store-tools {
            align-items: flex-end;
            flex-wrap: wrap;
          }
          .import-controls {
            width: 100%;
            margin-right: 0;
            gap: var(--ddd-spacing-2);
          }
          .import-field {
            min-width: 0;
            flex: 1 1 140px;
          }
        }
        simple-popover {
          --simple-popover-max-height: 300px;
        }
        simple-popover *:not(.close-btn) {
          max-width: 40vw;
        }
        simple-popover::part(simple-popover-content) {
          overflow: auto;
        }
        .close-btn {
          z-index: 1000;
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--ddd-radius-circle, 50%);
          position: absolute;
          top: 24px;
          right: 0;
        }
        /* toolbar buttons at row height, with their words showing */
        .controls simple-toolbar-button.control,
        .controls ::slotted(simple-toolbar-button) {
          --simple-toolbar-button-height: var(--hax-ui-row-height);
          --simple-toolbar-button-min-width: var(--hax-ui-row-height);
          --simple-toolbar-button-padding: 0 var(--hax-ui-gap-md);
          --simple-toolbar-border-radius: var(--hax-ui-radius);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          border-radius: var(--hax-ui-radius);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .summary {
          margin-left: auto;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .container {
          text-align: left;
        }
        ul {
          list-style: none;
          padding: 0;
          margin: 0;
        }
        ul li {
          margin: 0;
        }
        [hidden] {
          display: none !important;
        }

        /* the tree */
        .tree-wrap {
          position: relative;
          padding: var(--hax-ui-gap) 0;
        }
        li.item {
          position: relative;
          display: flex;
          align-items: center;
          height: var(--outline-designer-row-height);
          padding: 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          outline: none;
          cursor: default;
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
          touch-action: pan-y;
        }
        li.item:hover {
          background-color: var(--hax-ui-control-hover);
        }
        /* the selector column: a checkbox in the row's left padding, so the
           indent columns and the drop line (measured from the padding)
           keep their places */

        :host {
          --outline-designer-select-width: 28px;
        }
        li.item .select {
          position: absolute;
          left: var(--hax-ui-gap-md);
          top: 0;
          bottom: 0;
          width: var(--outline-designer-select-width);
          display: flex;
          align-items: center;
        }
        .select input,
        .select-all input {
          width: 16px;
          height: 16px;
          margin: 0;
          cursor: pointer;
          accent-color: var(--hax-ui-accent-strong);
        }
        /* the whole label is the pointer target, at least 24px square
           (WCAG 2.5.8) while the box itself keeps its size */
        .select-all {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: var(--hax-ui-gap);
          min-height: 24px;
          cursor: pointer;
          width: var(--outline-designer-select-width);
          margin-left: var(--hax-ui-gap-md);
          flex: none;
        }
        @media (pointer: coarse) {
          :host {
            --outline-designer-select-width: 32px;
          }
          .select input,
          .select-all input {
            width: 20px;
            height: 20px;
          }
          li.item .select,
          .select-all {
            justify-content: center;
          }
          li.item .select {
            left: calc(var(--hax-ui-gap-md) - 6px);
            width: calc(var(--outline-designer-select-width) + 4px);
          }
        }
        li.item:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: calc(-1 * var(--hax-ui-focus-width));
        }
        li.item.selected-page {
          background-color: var(--hax-ui-selected);
        }
        li.item.current-page {
          box-shadow: inset 3px 0 0 var(--hax-ui-accent);
        }
        li.item[data-about-to-delete] {
          background-image: repeating-linear-gradient(
            -45deg,
            var(--hax-ui-danger-soft) 0 6px,
            transparent 6px 12px
          );
        }
        li.item[data-about-to-delete] .label {
          text-decoration: line-through;
          color: var(--hax-ui-text-muted);
        }
        /* carried rows dim their lines and controls; the text stays
           readable (muted, not faded) */
        li.item[data-dragging] {
          color: var(--hax-ui-text-muted);
        }
        li.item[data-dragging] .cols,
        li.item[data-dragging] .toggle,
        li.item[data-dragging] .grip {
          opacity: var(--ddd-opacity-40, 0.4);
        }
        li.item.drop-target-child {
          background-color: var(--hax-ui-accent-soft);
          outline: var(--hax-ui-drop-width) dashed var(--hax-ui-drop);
          outline-offset: calc(-1 * var(--hax-ui-drop-width));
        }
        li.item.pressing::after {
          content: "";
          position: absolute;
          left: 0;
          bottom: 0;
          height: var(--hax-ui-drop-width);
          background-color: var(--hax-ui-drop);
          animation: outline-designer-press var(--outline-designer-press-ms)
            var(--ddd-timing-linear, linear) forwards;
        }
        @keyframes outline-designer-press {
          from {
            width: 0;
          }
          to {
            width: 100%;
          }
        }
        .active-preview-item {
          outline: 1px solid var(--hax-ui-line-strong);
          outline-offset: -1px;
        }

        /* indent columns and connector lines */
        .cols {
          display: flex;
          height: 100%;
          flex: none;
          align-self: stretch;
        }
        .col {
          position: relative;
          width: var(--outline-designer-indent);
          height: 100%;
          flex: none;
        }
        .ln {
          position: absolute;
          background-color: var(--hax-ui-line);
        }
        .ln.full,
        .ln.top,
        .ln.bot {
          left: calc(var(--outline-designer-indent) / 2 - 0.5px);
          width: 1px;
        }
        .ln.full {
          top: 0;
          bottom: 0;
        }
        .ln.top {
          top: 0;
          height: 50%;
        }
        .ln.bot {
          top: 50%;
          bottom: 0;
        }
        .ln.tick {
          left: calc(var(--outline-designer-indent) / 2 - 0.5px);
          top: 50%;
          height: 1px;
          width: calc(var(--outline-designer-indent) - 3px);
        }
        .ln.hl {
          background-color: var(--hax-ui-drop);
        }
        .ln.full.hl,
        .ln.top.hl,
        .ln.bot.hl {
          width: var(--hax-ui-drop-width);
          left: calc(var(--outline-designer-indent) / 2 - 1px);
        }
        .ln.tick.hl {
          height: var(--hax-ui-drop-width);
        }
        .toggle {
          position: relative;
          z-index: 1;
          width: var(--outline-designer-indent);
          height: 100%;
          flex: none;
          display: grid;
          place-items: center;
        }
        .collapse-btn {
          all: unset;
          position: relative;
          box-sizing: border-box;
          width: var(--hax-ui-icon);
          height: var(--hax-ui-icon);
          border-radius: var(--hax-ui-radius);
          display: grid;
          place-items: center;
          color: var(--hax-ui-text-muted);
          background-color: var(--hax-ui-surface);
          cursor: pointer;
          --simple-icon-width: 12px;
          --simple-icon-height: 12px;
        }
        /* a 24px hit area around the 16px chevron */
        .collapse-btn::before {
          content: "";
          position: absolute;
          inset: calc((var(--hax-ui-icon) - var(--hax-ui-target)) / 2);
        }
        li.item:hover .collapse-btn,
        li.item.selected-page .collapse-btn {
          background-color: transparent;
        }
        .collapse-btn:hover {
          background-color: var(--hax-ui-line);
          color: var(--hax-ui-text);
        }
        .collapse-btn.hl {
          box-shadow: 0 0 0 1.5px var(--hax-ui-drop);
          color: var(--hax-ui-drop);
        }
        .leaf {
          width: 6px;
          height: 6px;
          border-radius: var(--ddd-radius-circle, 50%);
          background-color: var(--hax-ui-line-strong);
        }
        .leaf.hl {
          background-color: var(--hax-ui-drop);
        }
        .grip {
          display: none;
        }
        .title {
          flex: 1;
          min-width: 0;
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          height: 100%;
          padding: 0 var(--hax-ui-gap-md);
          cursor: grab;
        }
        li.item.locked .title {
          cursor: default;
        }
        .label,
        .label-edit {
          display: none;
        }
        .label.shown {
          display: block;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        li.item[aria-level="1"] .label {
          font-weight: var(--ddd-font-weight-medium, 500);
        }
        span[disabled].label {
          pointer-events: none;
        }
        .label-edit.shown {
          display: block;
          flex: 1;
          min-width: 0;
          padding: 0 var(--hax-ui-gap);
          white-space: nowrap;
          overflow: hidden;
          cursor: text;
          user-select: text;
          -webkit-user-select: text;
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
        }
        .modified-dot {
          flex: none;
          width: 7px;
          height: 7px;
          border-radius: var(--ddd-radius-circle, 50%);
          background-color: var(--hax-ui-accent-strong);
        }
        .lock-icon {
          flex: none;
          color: var(--hax-ui-text-muted);
          --simple-icon-width: 12px;
          --simple-icon-height: 12px;
        }
        li.item .hax-ui-pill {
          margin-right: var(--hax-ui-gap);
        }
        .trail {
          display: flex;
          align-items: center;
          gap: 2px;
          flex: none;
          opacity: 0;
        }
        li.item:hover .trail,
        li.item:focus-visible .trail,
        li.item:focus-within .trail {
          opacity: 1;
        }
        .act {
          all: unset;
          box-sizing: border-box;
          width: var(--hax-ui-target);
          height: var(--hax-ui-target);
          border-radius: var(--hax-ui-radius);
          display: grid;
          place-items: center;
          color: var(--hax-ui-text-muted);
          cursor: pointer;
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .act:hover {
          background-color: var(--hax-ui-line);
          color: var(--hax-ui-text);
        }
        .act[aria-pressed="true"] {
          color: var(--hax-ui-accent-strong);
        }
        .content-toggle-btn {
          position: relative;
          opacity: 0;
        }
        li.item:hover .content-toggle-btn,
        li.item:focus-visible .content-toggle-btn,
        li.item:focus-within .content-toggle-btn,
        .content-toggle-btn[aria-pressed="true"] {
          opacity: 1;
        }
        :host([data-dragging]) .trail,
        :host([data-dragging]) .content-toggle-btn {
          opacity: 0 !important;
        }

        /* rows that add a page at the end of a level */
        li.add-row {
          position: relative;
          display: flex;
          align-items: center;
          height: var(--hax-ui-target);
          padding: 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
        }
        li.add-row .plus {
          position: absolute;
          inset: 0;
          margin: auto;
          width: 14px;
          height: 14px;
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-drop);
          color: var(--hax-ui-on-accent);
          display: none;
          place-items: center;
          --simple-icon-width: 10px;
          --simple-icon-height: 10px;
        }
        li.add-row .add-label {
          padding-left: var(--hax-ui-gap-md);
          opacity: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        li.add-row:hover .add-label {
          opacity: 1;
          color: var(--hax-ui-text);
        }
        li.add-row:hover .plus {
          display: grid;
        }
        /* the dot, the words and the level's corner wait for hover (or a
           drop highlight), so an idle level ends at its last page */
        li.add-row .leaf {
          visibility: hidden;
        }
        li.add-row:not(:hover) .ln.top:not(.hl),
        li.add-row:not(:hover) .ln.tick:not(.hl) {
          visibility: hidden;
        }
        li.add-row:hover .ln.top,
        li.add-row:hover .ln.tick {
          background-color: var(--hax-ui-drop);
        }

        /* drag feedback */
        .dropline {
          position: absolute;
          right: var(--hax-ui-gap-md);
          height: var(--hax-ui-drop-width);
          margin-top: calc(var(--hax-ui-drop-width) / -2);
          background-color: var(--hax-ui-drop);
          border-radius: var(--ddd-radius-xs, 4px);
          pointer-events: none;
          z-index: 3;
        }
        .dropline::before {
          content: "";
          position: absolute;
          left: -5px;
          top: -4px;
          width: 10px;
          height: 10px;
          box-sizing: border-box;
          border-radius: var(--ddd-radius-circle, 50%);
          border: var(--hax-ui-drop-width) solid var(--hax-ui-drop);
          background-color: var(--hax-ui-surface);
        }
        .drag-ghost {
          position: fixed;
          left: 0;
          top: 0;
          z-index: var(--ddd-z-dropdown, 100);
          pointer-events: none;
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          max-width: min(320px, 80vw);
          padding: var(--hax-ui-gap) var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-drop);
          border-radius: var(--hax-ui-radius);
          box-shadow: var(--hax-ui-shadow-popover);
          white-space: nowrap;
        }
        .drag-ghost .ghost-title {
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .drag-ghost .ghost-count {
          font-weight: var(--ddd-font-weight-regular, 400);
          color: var(--hax-ui-text-muted);
        }
        /* status and keyboard hints stay in view while the outline
           scrolls, when there is room for them */
        .footer {
          background-color: var(--hax-ui-surface);
        }
        /* the status bar stays in view while the outline scrolls, on screens
           with room for it. On a phone width its hint wraps to three lines,
           and pinned it would sit over the rows scrolling under it (WCAG
           1.4.10), so there it stays at the end of the outline */
        @media (min-height: 600px) and (min-width: 600px) {
          .footer {
            position: sticky;
            bottom: var(--outline-designer-sticky-bottom, 0);
            z-index: 4;
          }
        }
        .drag-status {
          min-height: var(--hax-ui-row-height);
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          padding: 0 var(--hax-ui-gap-md);
          border-top: 1px solid var(--hax-ui-line);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .drag-status.live {
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-accent-soft);
        }
        .drag-status .arrow {
          color: var(--hax-ui-drop);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        /* Options: hidden while the toolbar has room for everything */
        .options-btn {
          display: none;
        }
        .more {
          display: contents;
        }
        .actions-slot {
          display: contents;
        }
        @container outline-designer (max-width: 640px) {
          .controls {
            flex-wrap: nowrap;
            position: sticky;
          }
          .options-btn {
            display: inline-flex;
          }
          .controls > simple-toolbar-button,
          .actions-slot {
            flex: none;
          }
          .summary {
            display: none;
          }
          .more {
            display: none;
          }
          /* the open menu stays over the sticky footer (also z 4) */
          .controls.options-open {
            z-index: 6;
          }
          .more.open {
            position: absolute;
            top: calc(100% + 4px);
            left: 0;
            right: 0;
            z-index: 5;
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: var(--hax-ui-gap-md);
            padding: var(--hax-ui-gap-lg);
            border: 1px solid var(--hax-ui-line-strong);
            border-radius: var(--hax-ui-radius-lg);
            background-color: var(--hax-ui-surface);
            box-shadow: var(--hax-ui-shadow-popover);
          }
          .more.open .density {
            align-self: flex-start;
          }
          .more.open .more-summary {
            display: block;
          }
          .actions-slot {
            display: flex;
            margin-left: auto;
          }
        }
        /* keyboard help is a panel the Keyboard shortcuts button shows */
        .footer .hints {
          display: none;
        }
        :host([show-hints]) .footer .hints {
          display: flex;
          margin: var(--hax-ui-gap) 0;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-surface);
        }
        /* phone: no keyboard expected, so no shortcut hints (same media as
           KEYBOARD_SHORTCUTS_HIDDEN_MEDIA in @haxtheweb/utils keyboardShortcuts) */
        @media (max-width: 599px), (pointer: coarse) and (max-height: 599px) {
          .keyboard-help-btn,
          :host([show-hints]) .footer .hints {
            display: none;
          }
        }
        .more-summary {
          display: none;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .hints {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap) var(--hax-ui-gap-lg);
          padding: var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }

        /* showing what changed (see _withMotion) */
        .tree-wrap.vt {
          contain: layout;
        }
        /* the transition is scoped to the tree, so * is only its rows;
           Chromium does not match view-transition-class inside shadow DOM */
        ::view-transition-group(*) {
          animation-duration: var(--outline-designer-vt-ms, 150ms);
          animation-timing-function: var(--hax-ui-easing-move);
        }
        ::view-transition-old(*),
        ::view-transition-new(*) {
          animation-duration: var(--outline-designer-vt-ms, 150ms);
        }
        ::view-transition-new(*):only-child {
          animation: outline-designer-grow
            var(--outline-designer-grow-ms, 150ms) var(--hax-ui-easing-move)
            both;
        }
        ::view-transition-old(*):only-child {
          animation: outline-designer-shrink
            var(--outline-designer-vt-ms, 150ms) var(--hax-ui-easing) both;
        }
        @keyframes outline-designer-grow {
          from {
            opacity: 0;
            transform: translateY(-35%) scaleY(0.5);
          }
        }
        @keyframes outline-designer-shrink {
          to {
            opacity: 0;
            transform: scaleY(0.5);
          }
        }
        /* pages flipping into and out of existence (added, deleted,
           restored); timing per page is set while a change runs */
        @keyframes outline-designer-flip-in {
          from {
            opacity: 0;
            transform: perspective(700px) rotateX(-90deg);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        @keyframes outline-designer-flip-out {
          from {
            opacity: 1;
            transform: none;
          }
          to {
            opacity: 0;
            transform: perspective(700px) rotateX(90deg);
          }
        }
        /* touch: move buttons that stay on the row after a menu move */
        li.item.nudging .trail,
        li.item.nudging .content-toggle-btn,
        li.item.nudging .hax-ui-pill {
          visibility: hidden;
        }
        .nudge {
          position: absolute;
          right: var(--hax-ui-gap-md);
          top: 50%;
          transform: translateY(-50%);
          z-index: 2;
          display: flex;
          gap: 2px;
          padding: 2px;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-pill);
          background-color: var(--hax-ui-surface);
          box-shadow: var(--hax-ui-shadow-popover);
        }
        .nudge-btn {
          all: unset;
          box-sizing: border-box;
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          border-radius: var(--ddd-radius-circle, 50%);
          color: var(--hax-ui-text);
          cursor: pointer;
          touch-action: manipulation;
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .nudge-btn:active,
        .nudge-btn:hover {
          background-color: var(--hax-ui-accent-soft);
        }
        .nudge-btn:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
        }
        .nudge-btn[disabled] {
          opacity: var(--ddd-state-disabled-opacity, 0.4);
          pointer-events: none;
        }
        .nudge-btn.done {
          color: var(--hax-ui-accent-strong);
        }
        /* the last change, with undo */
        .drag-status .status-text {
          flex: 1;
          min-width: 0;
        }
        .undo-btn {
          all: unset;
          flex: none;
          cursor: pointer;
          color: var(--hax-ui-accent-strong);
          font-weight: var(--ddd-font-weight-medium, 500);
          text-decoration: underline;
          text-underline-offset: 2px;
          padding: 0 var(--hax-ui-gap);
          border-radius: var(--hax-ui-radius);
        }
        .undo-btn:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
        }
        .undo-btn:hover {
          background-color: var(--hax-ui-control-hover);
        }
        /* Button states, the same as the HAX UI admin controls
           (HaxUiAdminControls). These are looks only: no handler, event or
           data path reads them.
           Hover: the fold chevron keeps its own hover inside a hovered row
           (the row rule cleared it). */
        li.item:hover .collapse-btn:hover:not([disabled]) {
          background-color: var(--hax-ui-line);
          color: var(--hax-ui-text);
        }
        /* Keyboard focus: row buttons are not tab stops (the row is, and its
           keys run them), but focus lands on one when its menu closes */
        .act:focus-visible,
        .collapse-btn:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: calc(-1 * var(--hax-ui-focus-width));
        }
        .controls simple-toolbar-button.control::part(button):focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        /* Deleting: the same signifiers as .hax-ui-btn.danger (danger
           color and edge, trash icon, the hatch behind the icon) */
        .controls simple-toolbar-button.control.danger {
          color: var(--hax-ui-danger);
          --simple-toolbar-border-color: var(--hax-ui-danger);
          background-image: var(--hax-ui-danger-hatch);
          background-repeat: no-repeat;
          background-position: left center;
          background-size: calc(var(--hax-ui-gap-md) + var(--hax-ui-icon)) 100%;
        }
        .controls simple-toolbar-button.control.danger:dir(rtl) {
          background-position: right center;
        }
        .content-operation.del {
          color: var(--hax-ui-danger);
        }
        /* Held down: the pressed overlay, so a push is confirmed before it
           is let go; never on a disabled button */
        .act:active:not([disabled]),
        .collapse-btn:active:not([disabled]),
        .nudge-btn:active:not([disabled]),
        .undo-btn:active {
          box-shadow: inset 0 0 0 999px var(--hax-ui-pressed);
        }
        .act:active:not([disabled]),
        .nudge-btn:active:not([disabled]) {
          transform: translateY(1px);
        }
        /* Disabled: dimmed, no pointer, and no hover of its own (a locked
           page's fold chevron and content toggle looked available) */
        .act[disabled],
        .collapse-btn[disabled] {
          cursor: default;
          opacity: var(--ddd-state-disabled-opacity, 0.4);
        }
        .act[disabled]:hover {
          color: var(--hax-ui-text-muted);
          background-color: transparent;
        }
        :host([data-modality="touch"]) .undo-btn {
          text-decoration: none;
          min-height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-accent-strong);
          border-radius: var(--hax-ui-radius-pill);
          display: inline-flex;
          align-items: center;
        }

        /* page content structure rows: tucked under their page, a little
           shorter, tinted as one group, and joined to the page by a line
           that runs down from its dot or chevron and branches to each */
        li.content-child,
        li.content-adding-operations {
          position: relative;
          display: flex;
          align-items: center;
          padding: 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
          background-color: var(--hax-ui-content-group);
        }
        li.content-child {
          /* a fixed height so the tree lines (height: 100%) can draw */
          height: calc(var(--outline-designer-row-height) - 4px);
        }
        li.content-child.last {
          border-end-start-radius: var(--hax-ui-radius);
          border-end-end-radius: var(--hax-ui-radius);
        }
        li.content-child.last .ln.content-bot {
          display: none;
        }
        li.item.content-open .toggle::after {
          content: "";
          position: absolute;
          left: calc(50% - 0.5px);
          top: calc(50% + 4px);
          bottom: 0;
          width: 1px;
          background-color: var(--hax-ui-line);
        }
        li.content-child:hover {
          background-color: var(--hax-ui-control-hover);
        }
        li.content-child .label.shown,
        li.content-child .label-edit.shown {
          flex: 1;
          padding: 0 var(--hax-ui-gap-md);
        }
        li.content-heading .label.shown {
          color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-medium, 500);
        }
        li.content-child .btn-contrast simple-icon-button-lite {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        /* every tree row keeps the selector column's width at its left,
           so indent columns line up whether or not the row has a checkbox */
        li.item,
        li.add-row,
        li.content-child,
        li.content-adding-operations {
          padding-left: calc(
            var(--hax-ui-gap-md) + var(--outline-designer-select-width)
          );
        }
        li.content-adding-operations {
          flex-wrap: wrap;
          gap: var(--hax-ui-gap);
          padding-block: var(--hax-ui-gap);
        }
        /* add-a-block buttons: outlined 32px HAX UI buttons, 16px icons */
        .content-adding-operations .operation {
          display: inline-flex;
          box-sizing: border-box;
          height: var(--hax-ui-row-height);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-button-border-radius: var(--hax-ui-radius);
          --simple-icon-button-focus-opacity: 1;
          margin: 0;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          /* padding on the host: the element's own padding property feeds
             its icon-size calc and takes one length only */
          padding: 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
        }
        .content-adding-operations .operation:hover {
          background-color: var(--hax-ui-control-hover);
        }
        /* a block's own operations: 32px HAX UI icon buttons, 16px icons */
        .content-operation {
          display: inline-flex;
          opacity: 0;
          visibility: hidden;
          width: var(--hax-ui-row-height);
          height: var(--hax-ui-row-height);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-button-border-radius: var(--hax-ui-radius);
          --simple-icon-button-focus-opacity: 1;
          --simple-icon-button-focus-background-color: var(
            --hax-ui-control-hover
          );
          margin: 0;
          color: var(--hax-ui-text-muted);
        }
        .content-operation:hover {
          color: var(--hax-ui-text);
        }
        .content-operation.del:hover {
          color: var(--hax-ui-danger);
          --simple-icon-button-focus-background-color: var(
            --hax-ui-danger-soft
          );
        }
        .content-operations {
          justify-content: flex-end;
          display: flex;
          gap: 2px;
        }
        li.content-child:hover .content-operation,
        li.content-child:focus-within .content-operation {
          visibility: visible;
          opacity: 1;
        }
        /* content not rendered if hidden but in case we change that */
        li[data-contents-collapsed] {
          opacity: 0;
          height: 0px !important;
          visibility: hidden;
          padding: 0px !important;
          margin: 0px !important;
          width: 0px !important;
          padding: 0px !important;
          margin: 0px !important;
          border: 0px !important;
          pointer-events: none;
          z-index: -1;
        }
        /* Menu button styling */
        .actions-menu {
          margin-left: var(--ddd-spacing-2);
        }
        /* the menu itself, its rows, separators and danger item are
           simple-context-menu's own HAX UI design */

        simple-icon-button-lite {
          color: var(--hax-ui-text-muted);
        }

        /* the live region: visually hidden at the top left of whatever
           contains it. "top: auto" left it at the end of the tree, outside
           the designer's own scroll, so a long outline made the dialog
           around it scroll as well (two scrollbars in Structure) */
        .sr-only {
          position: absolute;
          top: 0;
          left: 0;
          width: 1px;
          height: 1px;
          margin: -1px;
          padding: 0;
          border: 0;
          overflow: hidden;
          clip: rect(0 0 0 0);
          clip-path: inset(50%);
          white-space: nowrap;
        }
        @media (pointer: coarse) {
          li.item .grip {
            display: grid;
            place-items: center;
            flex: none;
            width: var(--hax-ui-target);
            height: 100%;
            color: var(--hax-ui-text-muted);
            touch-action: none;
            --simple-icon-width: var(--hax-ui-icon);
            --simple-icon-height: var(--hax-ui-icon);
          }
          /* touch rows keep the grip and the actions menu; adding a
             sub-page and the content structure live in that menu */
          .trail {
            opacity: 1;
          }
          .add-child-btn,
          .content-toggle-btn:not([aria-pressed="true"]) {
            display: none;
          }
          .content-toggle-btn[aria-pressed="true"] {
            opacity: 1;
          }
        }
        @media (prefers-reduced-motion: no-preference) {
          .trail,
          .content-toggle-btn,
          li.add-row .add-label {
            transition: opacity var(--hax-ui-duration) var(--hax-ui-easing);
          }
        }
        @media (forced-colors: active) {
          li.item:focus-visible {
            outline-color: Highlight;
          }
          li.item.selected-page {
            outline: 1px solid Highlight;
            outline-offset: -1px;
          }
          li.item.current-page {
            border-left: 3px solid Highlight;
          }
          li.item.drop-target-child {
            outline-color: Highlight;
          }
          .ln,
          .leaf {
            forced-color-adjust: none;
            background-color: CanvasText;
          }
          .dropline,
          .ln.hl,
          .leaf.hl {
            forced-color-adjust: none;
            background-color: Highlight;
          }
          .dropline::before {
            border-color: Highlight;
            background-color: Canvas;
          }
        }
      `,
    ];
  }
  constructor() {
    super();
    // pages whose content row has made its "Add" buttons
    this._opsShown = new Set();
    // rows that have come near the view and are drawn whole
    this._rowsShown = new Set();
    // lookups that stand in for searches of the items (_withIndex)
    this._index = null;
    this._blurBlock = false;
    this.fidelity = "medium";
    this.haxGizmos = [];
    this.hideDelete = false;
    this.activeItemForActions = null;
    this.storeTools = false;
    this.hideContentOps = false;
    this.items = [];
    this.appReady = false;
    this.eventData = {};
    this.activeId = null;
    this.activePreview = null;
    this.activePreviewIndex = -1;
    this.liveRegionText = "";
    // pointer drag state: _press is a pointer that may become a drag,
    // _drag the drag in progress, _dropTarget where it would land
    this._press = null;
    this._drag = null;
    this._dropTarget = null;
    this._statusText = "";
    this._focusId = null;
    this._typed = "";
    this._typedAt = 0;
    this.hideAddRows = false;
    // motion: which input made the last change, and preview overrides
    this.motionProfile = "auto";
    this.reducedMotion = "auto";
    this.viewTransitions = false;
    this._lastModality = null;
    this._vtActive = false;
    // rows whose title flips with the row instead of sliding on its own
    this._vtPlain = new Set();
    this._flashGroup = null;
    this._nudgeId = null;
    this._undo = null;
    this._notice = null;
    this.addEventListener(
      "pointerdown",
      (e) => {
        this._lastModality = e.pointerType === "mouse" ? "mouse" : "touch";
        this._syncModality();
        // a tap anywhere but the move buttons puts them away
        if (
          this._nudgeId &&
          !e
            .composedPath()
            .some((n) => n.classList && n.classList.contains("nudge"))
        ) {
          this._hideNudge();
        }
      },
      true,
    );
    this.addEventListener(
      "keydown",
      () => {
        this._lastModality = "keyboard";
        this._syncModality();
      },
      true,
    );
    this.__windowUp = (e) => this._onPointerUp(e);
    this.__windowCancel = (e) => this._onPointerCancel(e);
    // a drag ends with a click on whatever is under the pointer; swallow it
    this._clickGuard = {
      capture: true,
      handleEvent: (e) => {
        if (this._suppressClick) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
    };
    this.activePage = null;
    this.selectedPages = [];
    this.density = "default";
    this.showHints = false;
    this.hostActions = false;
    this._optionsOpen = false;
    const saved = readPreference(DENSITY_KEY, "default");
    if (DENSITIES.includes(saved)) {
      this.density = saved;
    }
    this.t = {
      selectTarget: "Select target",
      importContentUnderThisPage: "Import content under this page",
      importThisContent: "Import this content",
      thisPage: "this page",
      newPage: "New page",
      titleCopy: "{title} (copy)",
      pageActions: "Page Actions",
      editTitle: "Edit title",
      lock: "Lock",
      unlock: "Unlock",
      moveUp: "Move up",
      moveDown: "Move down",
      makeChild: "Make child",
      moveToParentLevel: "Move to parent level",
      addPage: "Add page",
      duplicate: "Duplicate",
      delete: "Delete",
      restore: "Restore",
      goToPage: "Go to page",
      collapseAll: "Collapse all",
      expandAll: "Expand all",
      deleteSelected: "Delete Selected ({count})",
      zoomIn: "Zoom In",
      zoomOut: "Zoom Out",
      hideDeleted: "Hide Deleted",
      showDeleted: "Show Deleted",
      outlineStructure: "Outline structure of pages and content",
      close: "Close",
      asChildrenOf: "as children of",
      above: "Above",
      below: "Below",
      modified: "modified",
      markedForDeletion: "marked for deletion",
      expandChildren: "Expand children",
      collapseChildren: "Collapse children",
      dragToReorder: "Drag to reorder",
      dragToReorderKeyboard:
        "Drag to reorder or press Enter to activate keyboard controls",
      contentStructure: "Content structure",
      indent: "Indent",
      outdent: "Outdent",
      addContentType: "Add {title}",
      contentOfPage: "{content}, in {title}",
      headingLabel: "Heading",
      clickToPreview: "Click to preview",
      increaseHeading: "Increase heading",
      decreaseHeading: "Decrease Heading",
      promoteToPage: "Promote to page",
      keyboardControlsDeactivated: "Keyboard controls deactivated",
      keyboardControlsActivated:
        "Keyboard controls activated. Use arrow keys to move, Enter or Escape to deactivate",
      movingItemUp: "Moving item up",
      movingItemDown: "Moving item down",
      indentingItem: "Indenting item",
      outdentingItem: "Outdenting item",
      titleEditingActivated: "Title editing activated",
      movedToNextItem: "Moved to next item",
      movedToPreviousItem: "Moved to previous item",
      expanded: "Expanded",
      collapsed: "Collapsed",
      movedToFirstChild: "Moved to first child",
      movedToParent: "Moved to parent",
      movedToFirstItem: "Moved to first item",
      movedToLastItem: "Moved to last item",
      itemMarkedForDeletion: "Item marked for deletion",
      itemDuplicated: "Item duplicated",
      dropAbove: "Drop above {title}",
      dropBelow: "Drop below {title}",
      dropAsChildOf: "Drop as child of {title}",
      dropAtEndOf: "At the end of {title}",
      dropAtEndOfTop: "At the end of the top level",
      dropLevelOnly: "Change its level",
      dropInPlace: "Where it is",
      dropTopLevel: "top level",
      dropLevelUnder: "level {level} under {title}",
      dropSideways: "drag sideways for level {min} to {max}",
      movingPage: "Moving {title}",
      withSubpages: "with {count} sub-pages",
      subpageCount: "{count} sub-pages",
      movedPage: "Moved {title}",
      moveCancelled: "Move cancelled",
      dragHint:
        "Drag a page by its title. Its top or bottom edge places it before or after, the middle nests it, and dragging sideways changes its level.",
      touchDragHint:
        "Press and hold a page, or drag its grip, to move it. Drag sideways to change its level.",
      foldedToMove:
        "Folded {title}. Drag it now to move it with its sub-pages folded.",
      addSubpage: "Add sub-page",
      addPageIn: "Add page in {title}",
      currentPage: "Current page",
      newBadge: "New",
      deletingBadge: "Deleting",
      locked: "locked",
      hiddenSubpages: "{count} hidden sub-pages",
      isLocked: "{title} is locked. Unlock it to change it.",
      insideDeleted: "{title} will be deleted on save. Restore it first.",
      alreadyFirst: "{title} is already first in its group.",
      alreadyLast: "{title} is already last in its group.",
      nothingAbove:
        "There is no page above {title} at its level to put it inside.",
      tooDeep: "Pages can be nested at most {max} levels deep.",
      alreadyTop: "{title} is already at the top level.",
      movedUp: "Moved {title} up",
      movedDown: "Moved {title} down",
      indentedUnder: "{title} is now inside {parent}",
      outdented: "{title} moved out a level",
      restored: "Restored {title}",
      selectedCount: "{count} selected",
      selectionCleared: "Selection cleared",
      selectPage: "Select {title}",
      selectAllPages: "Select all shown pages",
      density: "Row density",
      densityCompact: "Compact",
      densityDefault: "Default",
      densityRoomy: "Roomy",
      pageCountOne: "1 page",
      unpublished: "Unpublished",
      pageCount: "{count} pages",
      pending: "Unsaved: {list}",
      pendingNew: "{count} new",
      pendingChanged: "{count} changed",
      pendingDelete: "{count} to delete",
      keyboardHelp: "Keyboard",
      options: "Options",
      showKeyboardHelp: "Show keyboard shortcuts",
      hideKeyboardHelp: "Hide keyboard shortcuts",
      hintFocus: "move focus",
      hintFold: "fold or open",
      hintReorder: "reorder",
      hintIndent: "outdent or indent",
      hintRename: "rename",
      hintAddAfter: "add page after",
      hintSelect: "select",
      hintDelete: "delete or restore",
      hintActions: "actions",
      undo: "Undo",
      undoAction: "Undo: {action}",
      undone: "Undid: {action}",
      movePage: "Move {title}",
      nudgeDone: "Done moving",
      addedPage: "Added a page",
      addedSubpage: "Added a sub-page under {title}",
      lockedPage: "Locked {title}",
      unlockedPage: "Unlocked {title}",
      markedPage: "{title} will be deleted on save",
      markedPages: "{count} pages will be deleted on save",
      markedPageKeepsSubpage:
        "{title} will be deleted on save. Its sub-page stays and moves up a level",
      markedPageKeepsSubpages:
        "{title} will be deleted on save. Its {count} sub-pages stay and move up a level",
    };
    this.registerLocalization({
      context: this,
      basePath: import.meta.url,
    });
    // store reactions, made on connect and disposed on disconnect
    this.__disposer = [];
    this.addEventListener("click", this.resetPopOver.bind(this));
  }
  resetPopOver() {
    // clean up if something is active
    if (this.activePreview) {
      this.shadowRoot
        .querySelector("simple-popover")
        .setAttribute("hidden", "hidden");
      this.activePreview = null;
      this.activePreviewIndex = -1;
    }
  }
  // selectable list of items in the current site
  getSiteItems() {
    // default to null parent as the whole site
    let items = [
      {
        text: this.t.selectTarget,
        value: null,
      },
    ];
    if (this.appReady && this.items.length > 0) {
      const rawItemList = store.getManifestItems(true);
      rawItemList.forEach((el) => {
        // calculate -- depth so it looks like a tree
        let itemBuilder = el;
        // walk back through parent tree
        let distance = "- ";
        while (itemBuilder && parentKey(itemBuilder.parent) !== null) {
          itemBuilder = rawItemList.find((i) => i.id == itemBuilder.parent);
          // double check structure is sound
          if (itemBuilder) {
            distance = "--" + distance;
          }
        }
        items.push({
          text: distance + el.title,
          value: el.id,
        });
      });
    }
    return items;
  }
  // render function
  render() {
    return this._withIndex(() => this._renderOutline());
  }

  _renderOutline() {
    const entries = this._buildEntries();
    this._lazyRows =
      !!globalThis.IntersectionObserver && entries.length > LAZY_ROWS_MIN;
    if (this._lazyRows && !this._rowsShown.size) {
      entries.slice(0, LAZY_ROWS_FIRST).forEach((entry) => {
        this._rowsShown.add(this._rowKey(entry));
      });
    }
    // lazy "Add" buttons only pay off with many pages open at once
    this._lazyOps =
      !!globalThis.IntersectionObserver &&
      !!this.haxGizmos &&
      this.haxGizmos.length > 0 &&
      entries.filter((e) => e.kind === "contents").length > LAZY_OPS_MIN;
    // the one row in the tab order, worked out once for every row
    this.__renderRovingId = this._rovingId();
    const dt = this._dropTarget;
    const mod = this._isMac() ? "⌘" : "Ctrl";
    return html` <div
        class="controls ${this.storeTools ? "store-tools" : ""} ${
          this._optionsOpen ? "options-open" : ""
        }"
      >
        ${this._renderSelectAll(
          entries.filter((e) => e.kind === "item").map((e) => e.item),
        )}
        ${
          this.storeTools
            ? html`
                <div class="import-controls">
                  <div class="import-field">
                    <span class="import-label" aria-hidden="true"
                      >${this.t.importThisContent}</span
                    >
                    <simple-fields-field
                      class="hax-ui-simple-field compact"
                      id="targetselector"
                      label="${this.t.importThisContent}"
                      type="select"
                      value="children"
                      .itemsList="${[
                        {
                          text: this.t.asChildrenOf,
                          value: "children",
                        },
                        {
                          text: this.t.above,
                          value: "above",
                        },
                        {
                          text: this.t.below,
                          value: "below",
                        },
                      ]}"
                    ></simple-fields-field>
                  </div>
                  <div class="import-field">
                    <span class="import-label" aria-hidden="true"
                      >${this.t.importContentUnderThisPage}</span
                    >
                    <simple-fields-field
                      class="hax-ui-simple-field compact"
                      id="itemselector"
                      label="${this.t.importContentUnderThisPage}"
                      type="select"
                      value="${this.activeId}"
                      .itemsList="${this.getSiteItems()}"
                    ></simple-fields-field>
                  </div>
                </div>
              `
            : ``
        }
        ${
          this.hostActions
            ? ``
            : html`<simple-toolbar-button
                class="control"
                icon="add"
                @click="${this._addTop}"
                label="${this.t.addPage}"
                show-text-label
              ></simple-toolbar-button>`
        }
        <simple-toolbar-button
          class="control options-btn"
          icon="${this._optionsOpen ? "close" : "more-vert"}"
          label="${this.t.options}"
          aria-expanded="${this._optionsOpen ? "true" : "false"}"
          aria-controls="more"
          @click="${this._toggleOptions}"
        ></simple-toolbar-button>
        <div
          class="more ${this._optionsOpen ? "open" : ""}"
          id="more"
          role="group"
          aria-label="${this.t.options}"
          @keydown="${this._onOptionsKeydown}"
        >
          <span class="more-summary">${this._summaryText()}</span>
          <simple-toolbar-button
            icon="hardware:keyboard-arrow-right"
            @click="${this.collapseAll}"
            class="control"
            label="${this.t.collapseAll}"
            show-text-label
          ></simple-toolbar-button>
          <simple-toolbar-button
            icon="hardware:keyboard-arrow-down"
            @click="${this.expandAll}"
            class="control"
            label="${this.t.expandAll}"
            show-text-label
          ></simple-toolbar-button>
          ${
            this.selectedPages.length > 0 && !this.hostActions
              ? html`<simple-toolbar-button
                  icon="delete"
                  @click="${this._deleteSelectedShown}"
                  class="control danger"
                  show-text-label
                  label="${this.t.deleteSelected.replace(
                    "{count}",
                    () => this.selectedPages.length,
                  )}"
                ></simple-toolbar-button>`
              : ``
          }
          ${
            this.hasDeletedItems()
              ? html`<simple-toolbar-button
                  icon="delete"
                  @click="${this.toggleDelete}"
                  class="control"
                  show-text-label
                  label="${
                    !this.hideDelete ? this.t.hideDeleted : this.t.showDeleted
                  }"
                ></simple-toolbar-button>`
              : ``
          }
          <div
            class="hax-ui-seg density"
            role="group"
            aria-label="${this.t.density}"
          >
            ${DENSITIES.map(
              (d) =>
                html`<button
                  type="button"
                  aria-pressed="${this.density === d ? "true" : "false"}"
                  @click="${() => this.setDensity(d)}"
                >
                  ${this.t[`density${d.charAt(0).toUpperCase()}${d.slice(1)}`]}
                </button>`,
            )}
          </div>
          <slot name="controls"></slot>
          <simple-toolbar-button
            class="control options-btn keyboard-help-btn"
            icon="hardware:keyboard"
            label="${
              this.showHints ? this.t.hideKeyboardHelp : this.t.showKeyboardHelp
            }"
            show-text-label
            @click="${this._toggleHints}"
          ></simple-toolbar-button>
        </div>
        <span class="summary">${this._summaryText()}</span>
        <span class="actions-slot"><slot name="actions"></slot></span>
      </div>
      <div class="tree-wrap">
        <ul
          id="list"
          role="tree"
          aria-label="${this.t.outlineStructure}"
          aria-multiselectable="true"
          aria-describedby="hints"
          typeof="oer:TableOfContents"
          @pointerdown="${this._onPointerDown}"
          @pointermove="${this._onPointerMove}"
          @pointerup="${this._onPointerUp}"
          @pointercancel="${this._onPointerCancel}"
          @lostpointercapture="${this._onPointerCancel}"
          @click="${this._clickGuard}"
        >
          ${entries.map((entry) => this._renderEntry(entry))}
        </ul>
        <div
          class="dropline"
          aria-hidden="true"
          ?hidden="${!dt || !dt.line}"
          style="${
            dt && dt.line ? `top:${dt.line.top}px;left:${dt.line.left}px` : ""
          }"
        ></div>
      </div>
      <div
        class="drag-ghost"
        ?hidden="${!this._drag}"
        aria-hidden="true"
        style="${
          this._drag
            ? `transform:translate(${this._drag.x + 14}px, ${this._drag.y + (this._drag.touch ? -48 : 14)}px)`
            : ""
        }"
      >
        ${
          this._drag
            ? html`<span class="ghost-title">${this._drag.title}</span>${
                  this._drag.count
                    ? html`<span class="ghost-count"
                        >+${this._drag.count}</span
                      >`
                    : ``
                }`
            : ``
        }
      </div>
      <div class="footer">
        <div
          class="drag-status ${
            this._drag || this._undo || this._notice ? "live" : ""
          }"
        >
          <span class="status-text" aria-hidden="true"
            >${
              this._drag
                ? this._statusText
                : this._undo
                  ? this._undo.message
                  : this._notice
                    ? this._notice
                    : this._coarsePointer()
                      ? this.t.touchDragHint
                      : this.t.dragHint
            }</span
          >
          ${
            this._undo && !this._drag
              ? html`<button
                  type="button"
                  class="undo-btn"
                  aria-label="${this.t.undoAction.replace(
                    "{action}",
                    () => this._undo.message,
                  )}"
                  @click="${this.undo}"
                >
                  ${this.t.undo}
                </button>`
              : nothing
          }
        </div>
        <div class="hints" id="hints">
          <span class="hax-ui-sr-only">${this.t.keyboardHelp}:</span>
          <span
            ><kbd class="hax-ui-kbd">↑</kbd
            ><kbd class="hax-ui-kbd">↓</kbd> ${this.t.hintFocus}</span
          >
          <span
            ><kbd class="hax-ui-kbd">←</kbd
            ><kbd class="hax-ui-kbd">→</kbd> ${this.t.hintFold}</span
          >
          <span
            ><kbd class="hax-ui-kbd">Alt</kbd>+<kbd class="hax-ui-kbd">↑</kbd
            ><kbd class="hax-ui-kbd">↓</kbd> ${this.t.hintReorder}</span
          >
          <span
            ><kbd class="hax-ui-kbd">Alt</kbd>+<kbd class="hax-ui-kbd">←</kbd
            ><kbd class="hax-ui-kbd">→</kbd> ${this.t.hintIndent}</span
          >
          <span
            ><kbd class="hax-ui-kbd">Enter</kbd> /
            <kbd class="hax-ui-kbd">F2</kbd> ${this.t.hintRename}</span
          >
          <span
            ><kbd class="hax-ui-kbd">${mod}</kbd>+<kbd class="hax-ui-kbd"
              >Enter</kbd
            >
            ${this.t.hintAddAfter}</span
          >
          <span><kbd class="hax-ui-kbd">Space</kbd> ${this.t.hintSelect}</span>
          <span><kbd class="hax-ui-kbd">Del</kbd> ${this.t.hintDelete}</span>
          <span
            ><kbd class="hax-ui-kbd">Shift</kbd>+<kbd class="hax-ui-kbd"
              >F10</kbd
            >
            ${this.t.hintActions}</span
          >
        </div>
      </div>
      <div aria-live="polite" aria-atomic="true" class="sr-only">
        ${this.liveRegionText}
      </div>
      <simple-popover
        auto
        for="list"
        hidden
        aria-label="${this._activePreviewLabel(this.activePreview)}"
      >
        <simple-icon-button-lite
          @click="${this.resetPopOver}"
          title="${this.t.close}"
          icon="cancel"
          class="close-btn"
        ></simple-icon-button-lite>
        ${this.renderActiveContentItem(
          this.activePreview,
          this.activePreviewIndex,
        )}
      </simple-popover>`;
  }

  _isMac() {
    const nav = globalThis.navigator || {};
    return /Mac|iPhone|iPad/.test(nav.platform || nav.userAgent || "");
  }

  /** narrow toolbar: open or close the Options menu */
  _toggleOptions() {
    this._optionsOpen = !this._optionsOpen;
    if (this._optionsOpen) {
      if (!this.__closeOptions) {
        this.__closeOptions = (e) => {
          const path =
            typeof e.composedPath === "function" ? e.composedPath() : [];
          const inside = path.some(
            (n) =>
              n &&
              n.classList &&
              (n.classList.contains("more") ||
                n.classList.contains("options-btn")),
          );
          if (!inside) {
            this._closeOptions(false);
          }
        };
      }
      globalThis.addEventListener("pointerdown", this.__closeOptions, true);
    } else {
      this._closeOptions(false);
    }
  }
  _closeOptions(refocus) {
    this._optionsOpen = false;
    if (this.__closeOptions) {
      globalThis.removeEventListener("pointerdown", this.__closeOptions, true);
    }
    if (refocus && this.shadowRoot) {
      const btn = this.shadowRoot.querySelector(".controls > .options-btn");
      if (btn) {
        btn.focus();
      }
    }
  }
  _onOptionsKeydown(e) {
    if (e.key === "Escape" && this._optionsOpen) {
      e.stopPropagation();
      this._closeOptions(true);
    }
  }
  _toggleHints() {
    this.showHints = !this.showHints;
    this._closeOptions(true);
  }
  _coarsePointer() {
    return !!(
      globalThis.matchMedia &&
      globalThis.matchMedia("(pointer: coarse)").matches
    );
  }

  // "12 pages · Unsaved: 2 changed, 1 new"
  _summaryText() {
    const items = this.items || [];
    const count = (fn) => items.filter(fn).length;
    const parts = [];
    // each page is counted once, as the footer under the outline counts it:
    // a page marked for deletion is "to delete" whatever else happened to
    // it, then new, then changed (haxtheweb/issues#3593 T12)
    const deleting = count((i) => i.delete);
    const added = count((i) => !i.delete && i.new);
    const changed = count((i) => !i.delete && !i.new && i.modified);
    if (added) {
      parts.push(this.t.pendingNew.replace("{count}", () => added));
    }
    if (changed) {
      parts.push(this.t.pendingChanged.replace("{count}", () => changed));
    }
    if (deleting) {
      parts.push(this.t.pendingDelete.replace("{count}", () => deleting));
    }
    const total = (
      items.length === 1 ? this.t.pageCountOne : this.t.pageCount
    ).replace("{count}", () => items.length);
    return parts.length
      ? `${total} · ${this.t.pending.replace("{list}", () => parts.join(", "))}`
      : total;
  }

  /**
   * Visible items in tree order, without collapsed descendants or, while
   * deleted pages are hidden, deleted ones
   */
  _visibleItems() {
    // one pass with a lookup, so a large outline does not walk every page's
    // ancestors with a search of the whole list (that was quadratic and ran
    // on every render)
    const folded = this._foldedIds();
    return (this.items || []).filter(
      (item) =>
        !folded.has(String(item.id)) && !(this.hideDelete && item.delete),
    );
  }

  // ids (as strings) of the pages inside a folded page, in one pass
  _foldedIds() {
    const items = this.items || [];
    const byId = this._itemsById(items);
    const memo = new Map();
    const underFolded = (item) => {
      const key = String(item.id);
      if (memo.has(key)) return memo.get(key);
      // a parent chain that loops is treated as not folded
      memo.set(key, false);
      const parent =
        parentKey(item.parent) !== null ? byId.get(String(item.parent)) : null;
      const result = parent
        ? !!(parent.collapsed && parent.id) || underFolded(parent)
        : false;
      memo.set(key, result);
      return result;
    };
    const folded = new Set();
    items.forEach((item) => {
      if (underFolded(item)) folded.add(String(item.id));
    });
    return folded;
  }

  // items by id (as a string, the way the outline compares ids with ==)
  _itemsById(items) {
    const byId = new Map();
    (items || []).forEach((item) => {
      if (item && item.id !== undefined && !byId.has(String(item.id))) {
        byId.set(String(item.id), item);
      }
    });
    return byId;
  }

  /**
   * Run fn with lookups by id and by parent in place of searching the whole
   * outline for every row, which took minutes at 10,000 pages
   * (haxtheweb/issues#3261). The lookups hold for fn only: it must not add,
   * remove or move pages. They answer what the searches answer, so they are
   * used only when every id and parent is text; ids of mixed types compare
   * loosely (4 and "4") and keep the searches.
   */
  _withIndex(fn) {
    if (this._index) return fn();
    this._index = this._indexItems();
    try {
      return fn();
    } finally {
      this._index = null;
    }
  }

  _indexItems() {
    const items = this.items || [];
    const byId = new Map();
    const children = new Map();
    const position = new Map();
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || typeof item.id !== "string" || item.id === "") return null;
      const parent = parentKey(item.parent);
      if (parent !== null && typeof parent !== "string") return null;
      // the first of two pages with one id, as a search finds it
      if (!byId.has(item.id)) byId.set(item.id, item);
      if (!position.has(item)) position.set(item, i);
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent).push(item);
    }
    return {
      byId,
      children,
      position,
      selected: new Set(this.selectedPages),
      ancestors: new Map(),
      levels: new Map(),
      siblings: new Map(),
    };
  }

  // how many siblings a page is drawn with and which of them it is
  _siblingPlace(item) {
    const parent = parentKey(item.parent);
    const drawn = (list) => list.filter((i) => !(this.hideDelete && i.delete));
    if (!this._index) {
      const siblings = drawn(
        this.items.filter((i) => parentKey(i.parent) === parent),
      );
      return { size: siblings.length, place: siblings.indexOf(item) + 1 };
    }
    let group = this._index.siblings.get(parent);
    if (!group) {
      const siblings = drawn(this._index.children.get(parent) || []);
      const places = new Map();
      siblings.forEach((i, k) => {
        if (!places.has(i)) places.set(i, k + 1);
      });
      group = { size: siblings.length, places };
      this._index.siblings.set(parent, group);
    }
    return { size: group.size, place: group.places.get(item) || 0 };
  }

  // the key a drawn row is remembered by
  _rowKey(entry) {
    return entry.kind === "add"
      ? `a:${entry.parentId || ""}-${entry.depth}`
      : `i:${entry.item.id}`;
  }

  // whether a row is drawn whole: everything but its title waits until the
  // row comes near the view, unless the row is in use
  _rowReady(entry) {
    if (!this._lazyRows || this._rowsShown.has(this._rowKey(entry))) {
      return true;
    }
    const id = entry.item ? entry.item.id : null;
    return (
      id !== null &&
      [this._focusId, this._menuRowId, this._nudgeId].includes(id)
    );
  }

  /**
   * The rows to draw: pages, their content structure and the add rows
   * closing each level, each with its depth, its ancestors and which
   * indent columns carry a connector line on past it
   */
  _buildEntries() {
    const items = this.items || [];
    const visible = this._visibleItems();
    const byId = new Map(items.map((item) => [item.id, item]));
    const position = this._index ? this._index.position : null;
    const entries = [];
    const stack = [];
    visible.forEach((item, k) => {
      const depth = parseInt(item.indent) || 0;
      stack[depth] = item.id;
      stack.length = depth + 1;
      entries.push({
        kind: "item",
        item,
        index: position ? position.get(item) : items.indexOf(item),
        depth,
        anc: stack.slice(),
      });
      if (!this.hideContentOps && item.showContent) {
        entries.push({
          kind: "contents",
          item,
          depth: depth + 1,
          anc: stack.slice(),
        });
      }
      if (this.hideAddRows) {
        return;
      }
      const next = visible[k + 1];
      const nextDepth = next ? parseInt(next.indent) || 0 : -1;
      for (let d = depth; d > nextDepth; d--) {
        const parentId = d ? stack[d - 1] : null;
        const parent = parentId ? byId.get(parentId) : null;
        if (parent && parent.metadata && parent.metadata.locked) {
          continue;
        }
        entries.push({
          kind: "add",
          depth: d,
          parentId,
          anc: stack.slice(0, d),
        });
      }
    });
    if (!visible.length && !this.hideAddRows) {
      entries.push({ kind: "add", depth: 0, parentId: null, anc: [] });
    }
    // which columns continue below each entry: a later entry sits at that
    // depth before anything shallower closes the column. An add row shows
    // nothing until it is hovered, so it carries no line on from the
    // level's last page: that read as a stray line under the last child
    // (haxtheweb/issues#3542 D10)
    const flag = [];
    for (let k = entries.length - 1; k >= 0; k--) {
      const D = entries[k].depth;
      entries[k].cont = flag.slice(0, D + 1);
      if (entries[k].kind !== "add") {
        flag[D] = true;
      }
      for (let d = D + 1; d < flag.length; d++) {
        flag[d] = false;
      }
    }
    return entries;
  }

  // the sibling group a column belongs to: its parent id and depth
  _groupKey(anc, depth) {
    return `${depth ? anc[depth - 1] : "root"}|${depth}`;
  }

  _hl(group) {
    return (this._dropTarget && this._dropTarget.group === group) ||
      this._flashGroup === group
      ? "hl"
      : "";
  }

  // the tallest tree that still animates with a view transition
  _vtMaxHeight() {
    return Math.max(1200, Math.round((globalThis.innerHeight || 800) * 1.5));
  }

  // whether a row takes part in the running view transition: only the
  // rows on screen when it started do, so a long outline does not capture
  // and animate hundreds of rows nobody can see
  _vtOn(key) {
    return !this._vtKeys || this._vtKeys.has(String(key));
  }

  // the rows on screen (with a margin): page rows by id, add rows as
  // "a:<parent>-<depth>"
  _onScreenKeys(margin = 200) {
    const scroller = this._scrollParent();
    const isPage =
      scroller === globalThis.document.scrollingElement ||
      scroller === globalThis.document.documentElement;
    const box = isPage
      ? { top: 0, bottom: globalThis.innerHeight }
      : scroller.getBoundingClientRect();
    const keys = new Set();
    this.shadowRoot
      .querySelectorAll("li.item[data-item-id], li.add-row")
      .forEach((li) => {
        const r = li.getBoundingClientRect();
        if (r.bottom < box.top - margin || r.top > box.bottom + margin) {
          return;
        }
        keys.add(
          li.classList.contains("add-row")
            ? `a:${li.getAttribute("data-add-parent") || ""}-${li.getAttribute("data-add-depth")}`
            : li.getAttribute("data-item-id"),
        );
      });
    return keys;
  }

  // a view-transition-name for a row part, valid as a CSS ident
  _vtName(kind, id) {
    return `od-${kind}-${String(id).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  }

  _renderCols(entry, mode) {
    const cols = [];
    for (let d = 1; d <= entry.depth; d++) {
      const g = this._groupKey(entry.anc, d);
      const cont = entry.cont[d];
      if (mode === "contents" && d === entry.depth) {
        // the page's own column: each content row branches off a line
        // running down from the page, which stops at the last one
        cols.push(
          html`<span class="col"
            ><i class="ln top"></i><i class="ln tick"></i
            ><i class="ln bot content-bot"></i
          ></span>`,
        );
      } else if (d < entry.depth || mode === "contents") {
        cols.push(
          html`<span class="col"
            >${
              cont ? html`<i class="ln full ${this._hl(g)}"></i>` : nothing
            }</span
          >`,
        );
      } else {
        cols.push(
          html`<span class="col"
            ><i class="ln top ${this._hl(g)}"></i
            ><i class="ln tick ${this._hl(g)}"></i>${
              cont && mode === "item"
                ? html`<i class="ln bot ${this._hl(g)}"></i>`
                : nothing
            }</span
          >`,
        );
      }
    }
    return html`<span class="cols" aria-hidden="true">${cols}</span>`;
  }

  _renderEntry(entry) {
    if (entry.kind === "contents") {
      return this.renderItemContents(
        entry.item,
        this._renderCols(entry, "contents"),
      );
    }
    if (entry.kind === "add") {
      const parent = entry.parentId ? this._pageById(entry.parentId) : null;
      const ready = this._rowReady(entry);
      const label = parent
        ? this.t.addPageIn.replace("{title}", () => parent.title)
        : this.t.addPage;
      const g = this._groupKey(entry.anc, entry.depth);
      return html`<li
        class="add-row"
        role="none"
        aria-hidden="true"
        title="${label}"
        data-add-parent="${entry.parentId || ""}"
        data-add-depth="${entry.depth}"
        ?data-row-pending="${!ready}"
        style="${
          this._vtActive &&
          this._vtOn(`a:${entry.parentId || ""}-${entry.depth}`)
            ? `view-transition-name:${this._vtName(
                "a",
                `${entry.parentId || "root"}-${entry.depth}`,
              )};view-transition-class:od-row`
            : ""
        }"
        @click="${() => this._addInGroup(entry.parentId)}"
      >
        ${
          ready
            ? html`${this._renderCols(entry, "add")}
                <span class="toggle"
                  ><span class="leaf ${this._hl(g)}"></span
                  ><span class="plus"
                    ><simple-icon-lite icon="add"></simple-icon-lite></span
                ></span>
                <span class="add-label">${label}</span>`
            : nothing
        }
      </li>`;
    }
    const ready = this._rowReady(entry);
    return this.renderItem(entry.item, entry.index, {
      cols: ready ? this._renderCols(entry, "item") : nothing,
      group: this._groupKey(entry.anc, entry.depth),
      ready,
    });
  }
  hasDeletedItems() {
    if (this.items.find((item) => item.delete == true)) {
      return true;
    }
    return false;
  }
  toggleDelete(_e) {
    this.hideDelete = !this.hideDelete;
  }

  renderActiveContentItem(activeItemContentNode, targetNodeIndex) {
    if (activeItemContentNode && targetNodeIndex != -1) {
      let item = this.items.find(
        (item) =>
          item.id ===
          activeItemContentNode.getAttribute("data-content-parent-id"),
      );
      // should have contents but verify
      // a stale preview node can point at an item that is no longer in the
      // tree, so guard the find result before reading contents off it
      if (item && item.contents) {
        let div = this._parseContents(item.contents);
        // walk up to the index in question
        for (let i = 0; i < div.childNodes.length; i++) {
          let node = div.childNodes[i];
          if (i === targetNodeIndex) {
            // security (JS-XSS): full sanitizer (also strips on* handlers
            // and javascript: URLs), not just script encapsulation
            return html`${unsafeHTML(sanitizeHTMLString(node.outerHTML))}`;
          }
        }
      }
    }
  }

  /**
   * names the content preview popover after the page it belongs to
   * (UI only, reads items without changing them)
   */
  _activePreviewLabel(activeItemContentNode) {
    if (activeItemContentNode && activeItemContentNode.getAttribute) {
      const item = this.items.find(
        (i) =>
          i.id === activeItemContentNode.getAttribute("data-content-parent-id"),
      );
      if (item && item.title) {
        return `${this.t.contentStructure}: ${item.title}`;
      }
    }
    return this.t.contentStructure;
  }

  setActiveItemForActions(e) {
    this.activeItemForActions = e.target
      .closest("[data-item-id]")
      .getAttribute("data-item-id");
  }

  handleItemClick(e) {
    const target = e.target.closest("[data-item-id]");
    if (!target) return;

    const itemId = target.getAttribute("data-item-id");

    if (e.ctrlKey || e.metaKey) {
      this.togglePageSelection(itemId);
    } else if (e.shiftKey && this.activePage) {
      this.selectPageRange(this.activePage, itemId);
    } else {
      if (
        !e.target.closest("simple-toolbar-button") &&
        !e.target.closest("simple-icon-button-lite") &&
        !e.target.closest("button") &&
        !e.target.closest(".label-edit")
      ) {
        this.activePage = itemId;
        this._focusId = itemId;
        this.requestUpdate();
      }
    }
  }
  /**
   * The selector column: a checkbox click toggles the page; Shift+click
   * selects the shown pages from the last page clicked, as Shift+click on
   * a row always has (selectPageRange)
   */
  _onSelectClick(e) {
    e.stopPropagation();
    const id = e.target.getAttribute("data-select");
    if (!id) return;
    if (e.shiftKey && this.activePage && this.activePage !== id) {
      this.selectPageRange(this.activePage, id);
      this.activePage = id;
    } else {
      this.togglePageSelection(id);
    }
    this.announceAction(
      this.t.selectedCount.replace("{count}", () => this.selectedPages.length),
    );
  }

  /** select every shown page, or clear when all are selected */
  _toggleSelectAll(e) {
    const shown = this._visibleItems().map((i) => i.id);
    const all =
      shown.length > 0 && shown.every((id) => this.selectedPages.includes(id));
    this.selectedPages = all ? [] : shown;
    if (e && e.target) {
      e.target.checked = !all;
    }
    this.announceAction(
      all
        ? this.t.selectionCleared
        : this.t.selectedCount.replace("{count}", () => shown.length),
    );
    this.requestUpdate();
  }

  // the shown pages come from the rows render already worked out
  _renderSelectAll(shown) {
    const count = shown.filter((i) => this._isSelected(i.id)).length;
    return html`<label class="select-all" title="${this.t.selectAllPages}">
      <input
        type="checkbox"
        aria-label="${this.t.selectAllPages}"
        .checked="${shown.length > 0 && count === shown.length}"
        .indeterminate="${count > 0 && count < shown.length}"
        ?disabled="${shown.length === 0}"
        @change="${this._toggleSelectAll}"
      />
    </label>`;
  }

  _isSelected(itemId) {
    return this._index
      ? this._index.selected.has(itemId)
      : this.selectedPages.includes(itemId);
  }

  togglePageSelection(itemId) {
    const index = this.selectedPages.indexOf(itemId);
    if (index > -1) {
      this.selectedPages.splice(index, 1);
    } else {
      this.selectedPages.push(itemId);
    }
    this.activePage = itemId;
    this.requestUpdate();
  }

  selectPageRange(startId, endId) {
    const startIndex = this.items.findIndex((item) => item.id === startId);
    const endIndex = this.items.findIndex((item) => item.id === endId);

    if (startIndex === -1 || endIndex === -1) return;

    const minIndex = Math.min(startIndex, endIndex);
    const maxIndex = Math.max(startIndex, endIndex);

    this.selectedPages = [];
    const folded = this._foldedIds();
    for (let i = minIndex; i <= maxIndex; i++) {
      if (!folded.has(String(this.items[i].id))) {
        this.selectedPages.push(this.items[i].id);
      }
    }
    this.requestUpdate();
  }

  deleteSelected() {
    this.selectedPages.forEach((pageId) => {
      const index = this.items.findIndex((item) => item.id === pageId);
      if (index !== -1 && !this.isLocked(index)) {
        // only the page itself: saving moves its children up one level,
        // into its place (haxtheweb/issues#3466)
        this.items[index].delete = true;
      }
    });
    this.selectedPages = [];
    // a preview of deleted content cannot linger into the next render
    this.resetPopOver();
    this.__syncUIAndDataModel();
  }

  /**
   * Row density: compact, default or roomy. Rows reflow at the new height
   * (zoom used to scale them, which left the layout box behind). The
   * choice is remembered per browser.
   */
  setDensity(density) {
    if (!DENSITIES.includes(density)) {
      return;
    }
    this.density = density;
    // storage can be blocked; the choice still applies until reload
    writePreference(DENSITY_KEY, density);
  }

  // A row's menu entries are rendered only once its menu is opened: they
  // were four fifths of every row's DOM (523 of 652 nodes), so a 1,000-page
  // outline built ~680,000 nodes for menus nobody opened. The row that
  // last opened its menu keeps its entries.
  async _menuReady(listItem) {
    const id = listItem && listItem.getAttribute("data-item-id");
    if (id && this._menuRowId !== id) {
      this._menuRowId = id;
      await this.updateComplete;
    }
    return listItem ? listItem.querySelector(".actions-menu") : null;
  }

  async _toggleActionsMenu(e, _index) {
    e.stopPropagation();
    const button = e.target.closest("button") || e.target;
    const listItem = button.closest("li");
    const menu = await this._menuReady(listItem);
    if (menu) {
      menu.toggle(button);
    }
  }

  // Shift+F10, the context menu key or a right click
  async _openActionsMenu(listItem) {
    if (!listItem) return;
    const menu = await this._menuReady(listItem);
    if (menu && !menu.open) {
      menu.openMenu(listItem.querySelector(".actions-menu-button") || listItem);
    }
  }

  _onContextMenu(e) {
    // on touch a hold picks the row up for dragging (the ⋯ button has the
    // actions), and phones raise this event for that same hold, sometimes
    // after the finger has lifted
    if (this._press || this._drag || this._recentTouch()) {
      e.preventDefault();
      return;
    }
    const listItem = e.target.closest("li[data-item-id]");
    if (!listItem || e.target.closest(".label-edit.shown")) return;
    e.preventDefault();
    this._openActionsMenu(listItem);
  }

  // focus goes back to the row when its menu closes without moving it
  _onMenuClosed(e) {
    const listItem = e.target.closest("li[data-item-id]");
    if (!listItem) return;
    const itemId = listItem.getAttribute("data-item-id");
    setTimeout(() => {
      const active = this.shadowRoot.activeElement;
      if (
        !active ||
        active === listItem ||
        (active.closest && active.closest(".actions-menu"))
      ) {
        this.focusItem(itemId);
      }
    }, 0);
  }

  _handleMenuAction(e, index, action) {
    e.stopPropagation();
    const button = e.target;
    const listItem = button.closest("li");
    const menu = listItem.querySelector(".actions-menu");
    if (menu) menu.close();

    if (action === "edit-title" && index !== false) {
      // Trigger edit mode for the title
      const labelElement = listItem.querySelector(".label.shown");
      if (labelElement && !this.isLocked(index)) {
        this.editTitle({ target: labelElement });
      }
    } else if (action === "add-child" && index !== false) {
      this.addChildItem(index);
    } else if (action === "content" && index !== false) {
      this.toggleContent({ target: listItem });
    } else if (
      ["up", "down", "in", "out"].includes(action) &&
      index !== false
    ) {
      this._moveByKeyboard(index, action, { fromMenu: true });
    } else if (action === "add" && index !== false) {
      this._addAfterAndEdit(index);
    } else if (action === "duplicate" && index !== false) {
      this._duplicate(index);
    } else if (action === "delete" && index !== false) {
      this._toggleDelete(index);
    } else if (action === "lock" && index !== false) {
      this._toggleLock(index);
    } else if (action && index !== false) {
      this.itemOp(index, action);
    }
  }
  renderItem(item, index, ctx = {}) {
    const ready = ctx.ready !== false;
    const hasKids = this.hasChildren(item.id);
    const collapsed = hasKids && this.isCollapsed(item.id);
    const locked = this.isLocked(index);
    // readers don't see it (a page says so only when it is not published)
    const unpublished = !!item.metadata && item.metadata.published === false;
    const hiddenCount = collapsed ? this._countAllDescendants(item.id) : 0;
    const current = !!this.activeId && this.activeId === item.id;
    const selected = this._isSelected(item.id);
    const drag = this._drag;
    const dt = this._dropTarget;
    const pressing = this._press && this._press.id === item.id;
    // only the siblings that are drawn count toward size and position
    const siblings = this._siblingPlace(item);
    const group = ctx.group || "";
    // the name starts with what the row shows (title, then its pills in
    // order) so the visible text is part of it, then the rest
    const states = [];
    if (item.new) states.push(this.t.newBadge);
    if (item.delete) states.push(this.t.deletingBadge);
    if (current) states.push(this.t.currentPage);
    if (item.modified) states.push(this.t.modified);
    if (locked) states.push(this.t.locked);
    if (unpublished) states.push(this.t.unpublished);
    if (hiddenCount) {
      states.push(this.t.hiddenSubpages.replace("{count}", () => hiddenCount));
    }
    return html`
      <li
        role="treeitem"
        tabindex="${this.__renderRovingId === item.id ? "0" : "-1"}"
        aria-label="${item.title}${
          states.length ? `, ${states.join(", ")}` : ""
        }"
        aria-expanded="${hasKids ? (collapsed ? "false" : "true") : nothing}"
        aria-level="${parseInt(item.indent) + 1}"
        aria-setsize="${siblings.size}"
        aria-posinset="${siblings.place}"
        aria-selected="${selected ? "true" : "false"}"
        @keydown="${this.handleTreeItemKeydown}"
        @mouseenter="${this.setActiveItemForActions}"
        @click="${this.handleItemClick}"
        @contextmenu="${this._onContextMenu}"
        class="item indent-${item.indent < 20 ? item.indent : 20} ${
          !this.hideContentOps && item.showContent ? "content-open" : ""
        } ${item.modified ? "modified" : ""} ${
          this.activePage === item.id ? "active-page" : ""
        } ${selected ? "selected-page" : ""} ${
          locked ? "locked" : ""
        } ${current ? "current-page" : ""} ${
          dt && dt.zone === "child" && dt.targetId === item.id
            ? "drop-target-child"
            : ""
        } ${pressing ? "pressing" : ""} ${
          this._nudgeId === item.id ? "nudging" : ""
        }"
        style="${[
          pressing ? `--outline-designer-press-ms:${this._press.holdMs}ms` : "",
          this._vtActive && this._vtOn(item.id)
            ? `view-transition-name:${this._vtName("r", item.id)};view-transition-class:od-row`
            : "",
        ]
          .filter(Boolean)
          .join(";")}"
        data-item-id="${item.id}"
        @focusin="${this._onItemFocusIn}"
        data-parents="${this.getItemParents(item)}"
        ?data-has-children="${hasKids}"
        ?data-row-pending="${!ready}"
        ?data-about-to-delete="${item.delete}"
        ?data-dragging="${!!drag && drag.ids.has(item.id)}"
        typeof="oer:TableOfContentsEntry"
        property="oer:entry"
      >
        <meta property="oer:forComponent" content="${item.id}" />
        <span class="select">
          <input
            type="checkbox"
            tabindex="-1"
            aria-hidden="true"
            data-select="${item.id}"
            title="${this.t.selectPage.replace("{title}", () => item.title)}"
            .checked="${selected}"
            @click="${this._onSelectClick}"
          />
        </span>
        ${ctx.cols || nothing}
        ${
          ready
            ? html`<span class="toggle">
                  ${
                    hasKids
                      ? html`<button
                          type="button"
                          class="collapse-btn ${this._hl(group)}"
                          tabindex="-1"
                          aria-hidden="true"
                          ?disabled="${locked}"
                          title="${
                            collapsed
                              ? this.t.expandChildren
                              : this.t.collapseChildren
                          }"
                          @click="${this._onChevronClick}"
                        >
                          <simple-icon-lite
                            icon="${
                              collapsed
                                ? "hardware:keyboard-arrow-right"
                                : "hardware:keyboard-arrow-down"
                            }"
                          ></simple-icon-lite>
                        </button>`
                      : html`<span class="leaf ${this._hl(group)}"></span>`
                  }
                </span>
                <span
                  class="grip"
                  aria-hidden="true"
                  title="${this.t.dragToReorder}"
                  ><simple-icon-lite icon="icons:reorder"></simple-icon-lite
                ></span>`
            : nothing
        }
        <span
          class="title"
          style="${
            this._vtActive && this._vtOn(item.id) && !this._vtPlain.has(item.id)
              ? `view-transition-name:${this._vtName("t", item.id)};view-transition-class:od-title`
              : ""
          }"
        >
          <span
            class="label shown"
            ?disabled="${locked}"
            @dblclick="${this.editTitle}"
            @keydown="${this.handleLabelKeydown}"
            property="oer:title"
            >${item.title}</span
          >
          <span
            class="label-edit"
            @blur="${this.blurTitle}"
            @keydown="${this.monitorEsc}"
          ></span>
          ${
            item.modified && !item.new
              ? html`<span
                  class="modified-dot"
                  title="${this.t.modified}"
                ></span>`
              : nothing
          }
          ${
            locked
              ? html`<simple-icon-lite
                  class="lock-icon"
                  icon="icons:lock"
                  title="${this.t.lock}"
                ></simple-icon-lite>`
              : nothing
          }
        </span>
        ${
          ready
            ? html`${
                  unpublished
                    ? html`<span class="hax-ui-pill" data-tone="warning"
                        >${this.t.unpublished}</span
                      >`
                    : nothing
                }
                ${
                  item.new
                    ? html`<span class="hax-ui-pill" data-tone="success"
                        >${this.t.newBadge}</span
                      >`
                    : nothing
                }
                ${
                  item.delete
                    ? html`<span class="hax-ui-pill" data-tone="danger"
                        >${this.t.deletingBadge}</span
                      >`
                    : nothing
                }
                ${
                  current
                    ? html`<span class="hax-ui-pill" data-tone="accent"
                        >${this.t.currentPage}</span
                      >`
                    : nothing
                }
                ${
                  hiddenCount
                    ? html`<span
                        class="hax-ui-pill"
                        title="${this.t.hiddenSubpages.replace(
                          "{count}",
                          () => hiddenCount,
                        )}"
                        >${hiddenCount}</span
                      >`
                    : nothing
                }
                <button
                  type="button"
                  class="act content-toggle-btn"
                  tabindex="-1"
                  aria-hidden="true"
                  aria-pressed="${item.showContent ? "true" : "false"}"
                  ?hidden="${
                    this.hideContentOps ||
                    item.contents === "" ||
                    !item.contents
                  }"
                  ?disabled="${locked}"
                  title="${this.t.contentStructure}"
                  @click="${this.toggleContent}"
                >
                  <simple-icon-lite
                    icon="editor:insert-drive-file"
                  ></simple-icon-lite>
                </button>
                <span class="trail">
                  ${
                    locked || this._atDeepestLevel(item.id)
                      ? nothing
                      : html`<button
                          type="button"
                          class="act add-child-btn"
                          tabindex="-1"
                          aria-hidden="true"
                          title="${this.t.addSubpage}"
                          @click="${(e) => {
                            e.stopPropagation();
                            this.addChildItem(index);
                          }}"
                        >
                          <simple-icon-lite icon="add"></simple-icon-lite>
                        </button>`
                  }
                  <button
                    type="button"
                    class="act actions-menu-button"
                    tabindex="-1"
                    aria-hidden="true"
                    title="${this.t.pageActions}"
                    @click="${(e) => this._toggleActionsMenu(e, index)}"
                  >
                    <simple-icon-lite
                      icon="${HaxUiAdminIcons.more}"
                    ></simple-icon-lite>
                  </button>
                </span>
                ${this._nudgeId === item.id ? this._renderNudge(item, index) : nothing}
                <simple-context-menu
                  class="actions-menu"
                  boundary="scroll-parent"
                  data-item-index="${index}"
                  title="${this.t.pageActions}"
                  @simple-context-menu-closed="${this._onMenuClosed}"
                >
                  ${(this._menuRowId === item.id ? PAGE_MENU_ITEMS : []).map(
                    (m) => {
                      if (
                        m.content &&
                        (this.hideContentOps || !item.contents)
                      ) {
                        return nothing;
                      }
                      const shortcut =
                        m.shortcut === false
                          ? null
                          : this._menuShortcut(m.value);
                      const pick = (v) =>
                        typeof v === "function" ? v(item, locked) : v;
                      return html`${m.separator ? html`<hr />` : nothing}
                        <simple-toolbar-button
                          class="${m.className || nothing}"
                          value="${m.value}"
                          shortcut-label="${shortcut ? shortcut.label : nothing}"
                          key-shortcuts="${shortcut ? shortcut.aria : nothing}"
                          ?disabled="${
                            (m.lockable !== false && locked) ||
                            (m.value === "add-child" &&
                              this._atDeepestLevel(item.id)) ||
                            (["up", "down", "in", "out"].includes(m.value) &&
                              this._moveDoesNothing(index, m.value))
                          }"
                          icon="${pick(m.icon)}"
                          label="${this.t[pick(m.label)]}"
                          show-text-label
                          ?autofocus="${!!m.autofocus}"
                          @click="${(e) => this._handleMenuAction(e, index, m.value)}"
                        ></simple-toolbar-button>`;
                    },
                  )}
                </simple-context-menu>`
            : nothing
        }
      </li>
    `;
  }
  hasContents(item) {
    if (item.contents && item.contents != "") {
      return true;
    }
    return false;
  }

  /**
   * Page HTML as a detached container to walk and re-serialize.
   * Security: parsed by DOMParser into an inert document (no browsing
   * context), so markup in a page (an img onerror, a srcset, an iframe)
   * never runs or loads while the outline reads, splits or rewrites it.
   * The nodes serialize the same as before; only side effects are gone.
   */
  _parseContents(contents) {
    return new globalThis.DOMParser().parseFromString(
      `<body>${contents}</body>`,
      "text/html",
    ).body;
  }

  renderItemContents(item, cols = nothing) {
    let render = [this.itemContentsOperations(item, cols)];
    if (item.contents) {
      let div = this._parseContents(item.contents);
      let activeHeadingDepth = 1;
      let modifier = 0;
      div.childNodes.forEach((node, index) => {
        // increase the indent addition to match the activeheading depth
        // this way h1 gets all things below it indented 1 more level
        // while things 4 in get indented 4.
        modifier = 0;
        if (
          ["h1", "h2", "h3", "h4", "h5", "h6"].includes(
            node.tagName.toLowerCase(),
          )
        ) {
          activeHeadingDepth = parseInt(
            node.tagName.toLowerCase().replace("h", ""),
          );
          // this ensures when we drop a level that the item itself is NOT
          // rendered a level below where it should be
          modifier = -1;
        }
        render.push(
          this.renderNodeAsItem(
            node,
            index,
            item,
            parseInt(item.indent) + activeHeadingDepth + modifier,
            cols,
            index === div.childNodes.length - 1,
          ),
        );
      });
    }
    return render;
  }
  // support very, very, very basic content adding
  itemContentsOperations(item, cols = nothing) {
    // nothing to offer: no row (an empty one only left a gap)
    if (!this.haxGizmos || !this.haxGizmos.length) {
      return nothing;
    }
    // with many pages open, a row's buttons are made once it comes near the
    // visible part of the outline; until then it keeps its place and height
    const ready = !this._lazyOps || this._opsShown.has(item.id);
    return html` <li
      ?data-ops-pending="${!ready}"
      style="${
        !ready && this._opsRowHeight
          ? `box-sizing:border-box;min-height:${this._opsRowHeight}px`
          : ""
      }"
      role="treeitem"
      aria-selected="false"
      aria-level="${parseInt(item.indent) + 2}"
      tabindex="-1"
      class="content-adding-operations indent-${
        item.indent < 20 ? item.indent : 20
      }"
      data-item-for-content-id="${item.id}"
      ?data-contents-collapsed="${!item.showContent}"
      ?data-about-to-delete="${item.delete}"
      ?hidden="${this.hideDelete && item.delete}"
    >
      ${cols}
      ${
        !ready
          ? nothing
          : this.haxGizmos.map(
              (gizmo) => html`
                <simple-icon-button-lite
                  class="operation"
                  icon="${gizmo.icon}"
                  value="${gizmo.tag}"
                  label="${this.t.addContentType.replace(
                    "{title}",
                    () => gizmo.title,
                  )}"
                  @click="${this.prependNodeToContent}"
                  >${this.t.addContentType.replace(
                    "{title}",
                    () => gizmo.title,
                  )}</simple-icon-button-lite
                >
              `,
            )
      }
    </li>`;
  }
  // add content to the top of the item in question
  prependNodeToContent(e) {
    let itemId = e.target
      .closest("[data-item-for-content-id]")
      .getAttribute("data-item-for-content-id");
    this.items.map((item, index) => {
      if (item.id === itemId && e.target.value) {
        // @todo add support for surfacing these options from the HAX schema
        // could be something like a gizmo.metadata.outlineDesigner = true flag
        let schema = HAXStore.haxSchemaFromTag(e.target.value);
        let node;
        if (
          schema.gizmo &&
          schema.gizmo.tag &&
          schema.demoSchema &&
          schema.demoSchema[0]
        ) {
          node = haxElementToNode(schema.demoSchema[0]);
        } else {
          // fall back to the clicked gizmo tag
          node = globalThis.document.createElement(e.target.value);
        }
        this.items[index].contents = node.outerHTML + item.contents;
        this.resetPopOver();
        this.__syncUIAndDataModel();
      }
    });
  }
  // render a content node within an item
  renderNodeAsItem(node, index, item, indent, cols = nothing, last = false) {
    let tagName = node.tagName.toLowerCase();
    let icon = "hax:bricks";
    let label = tagName;
    let part = "non-heading";
    let schema = HAXStore.haxSchemaFromTag(tagName);
    if (schema && schema.gizmo) {
      icon = schema.gizmo.icon;
      label = schema.gizmo.title;
      // headings we want to render the title as it can become a full page
      switch (tagName) {
        case "h1":
        case "h2":
        case "h3":
        case "h4":
        case "h5":
        case "h6":
          label = node.innerText;
          part = "heading";
          break;
      }
    }
    // a child of its page in the tree, one level below it, outside the
    // arrow-key page navigation (tabindex -1)
    return html` <li
      role="treeitem"
      aria-selected="false"
      aria-level="${parseInt(item.indent) + 2}"
      aria-label="${this.t.contentOfPage
        .replace("{content}", () =>
          part === "heading" ? `${this.t.headingLabel}: ${label}` : label,
        )
        .replace("{title}", () => item.title)}"
      tabindex="-1"
      class="content-child content-${part} indent-${
        indent < 20 ? indent : 20
      } ${last ? "last" : ""}"
      data-node-index="${index}"
      data-content-parent-id="${item.id}"
      ?data-contents-collapsed="${!item.showContent}"
      ?data-about-to-delete="${item.delete}"
      ?hidden="${this.hideDelete && item.delete}"
    >
      ${cols}
      <div class="btn-contrast">
        <simple-icon-button-lite
          icon="${icon}"
          title="${this.t.clickToPreview}"
          @click="${this.setActivePreview}"
        ></simple-icon-button-lite>
      </div>
      ${
        part === "heading"
          ? html`
              <span
                class="label shown"
                ?disabled="${item.metadata.locked}"
                @dblclick="${this.editTitle}"
                >${label}</span
              >
              <span class="label-edit" @keydown="${this.monitorEsc}"></span>
            `
          : html`<span class="label shown">${label}</span>`
      }
      <div class="content-operations">
        <simple-icon-button-lite
          class="content-operation"
          icon="hax:outline-designer-outdent"
          @click="${(e) => this.modifyContentAction(e, item, "in")}"
          title="${this.t.increaseHeading}"
          ?disabled="${tagName === "h1" || item.metadata.locked}"
          ?hidden="${part !== "heading"}"
        ></simple-icon-button-lite>
        <simple-icon-button-lite
          icon="hax:keyboard-arrow-up"
          @click="${(e) => this.modifyContentAction(e, item, "up")}"
          title="${this.t.moveUp}"
          ?disabled="${item.metadata.locked}"
          class="content-operation"
        ></simple-icon-button-lite>
        <simple-icon-button-lite
          icon="hax:keyboard-arrow-down"
          @click="${(e) => this.modifyContentAction(e, item, "down")}"
          title="${this.t.moveDown}"
          ?disabled="${item.metadata.locked}"
          class="content-operation"
        ></simple-icon-button-lite>
        <simple-icon-button-lite
          class="content-operation"
          icon="hax:outline-designer-indent"
          @click="${(e) => this.modifyContentAction(e, item, "out")}"
          title="${this.t.decreaseHeading}"
          ?disabled="${tagName === "h6" || item.metadata.locked}"
          ?hidden="${part !== "heading"}"
        ></simple-icon-button-lite>
        <simple-icon-button-lite
          class="content-operation"
          icon="editor:format-page-break"
          @click="${(e) => this.pageBreakHere(e, item)}"
          title="${this.t.promoteToPage}"
          ?disabled="${item.metadata.locked}"
          ?hidden="${part !== "heading"}"
        ></simple-icon-button-lite>
        <simple-icon-button-lite
          icon="delete"
          @click="${(e) => this.modifyContentAction(e, item, "delete")}"
          class="content-operation del"
          title="${this.t.delete}"
          ?disabled="${item.metadata.locked}"
          accent-color="red"
        ></simple-icon-button-lite>
      </div>
    </li>`;
  }
  // preview of the item in question
  setActivePreview(e) {
    let target = e.target.closest("[data-content-parent-id]");
    let targetNodeIndex = parseInt(target.getAttribute("data-node-index"));
    this.activePreview = target;
    this.shadowRoot.querySelector("simple-popover").removeAttribute("hidden");
    // set target so it points to our current item
    this.shadowRoot.querySelector("simple-popover").target = target;
    this.activePreviewIndex = targetNodeIndex;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }
  // ability to mod the content to move heading up or down between h1 and h6
  modifyContentAction(e, item, action) {
    if (!item.metadata.locked) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      // Take UI index and split at that dom node by recreating
      // the structure. Bonkers.
      let target = e.target.closest("[data-content-parent-id]");
      let itemId = target.getAttribute("data-content-parent-id");
      let targetNodeIndex = parseInt(target.getAttribute("data-node-index"));
      let item = this.items.find((item) => item.id === itemId);
      // should have contents but verify
      if (item.contents) {
        let div = this._parseContents(item.contents);
        let content = "";
        // up / down require reorganization prior to html calculation
        switch (action) {
          case "up":
            if (targetNodeIndex !== 0) {
              div.childNodes[
                targetNodeIndex
              ].previousElementSibling.insertAdjacentElement(
                "beforebegin",
                div.childNodes[targetNodeIndex],
              );
            }
            break;
          case "down":
            if (targetNodeIndex !== div.childNodes.length - 1) {
              div.childNodes[
                targetNodeIndex
              ].nextElementSibling.insertAdjacentElement(
                "afterend",
                div.childNodes[targetNodeIndex],
              );
            }
            break;
        }
        // walk up to the index in question
        for (let i = 0; i < div.childNodes.length; i++) {
          let node = div.childNodes[i];
          // so long as index is LOWER than the target, this is original item content
          if (i < targetNodeIndex) {
            content += node.outerHTML;
          } else if (i === targetNodeIndex) {
            switch (action) {
              case "delete":
                // do nothing as we skip this, effectively deleting it
                this.setAttribute("stop-animation", "true");
                break;
              case "up":
              case "down":
                // up and down happen prior to here
                content += node.outerHTML;
                break;
              case "in":
              case "out": {
                // heading to modify
                let hlevel = parseInt(
                  node.tagName.toLowerCase().replace("h", ""),
                );
                let h;
                if (action === "in" && hlevel > 1) {
                  h = globalThis.document.createElement(`h${hlevel - 1}`);
                } else if (action === "out" && hlevel < 6) {
                  h = globalThis.document.createElement(`h${hlevel + 1}`);
                } else {
                  // blocked operation
                  h = node;
                }
                if (h !== node) {
                  // carry the existing attributes (ids, anchor links) onto the
                  // rebuilt heading so a level change does not drop them
                  for (let i = 0; i < node.attributes.length; i++) {
                    h.setAttribute(
                      node.attributes[i].name,
                      node.attributes[i].value,
                    );
                  }
                  h.innerText = node.innerText;
                }
                content += h.outerHTML;
                break;
              }
            }
          } else {
            content += node.outerHTML;
          }
        }
        item.contents = content;
        this.resetPopOver();
        this.__syncUIAndDataModel();
      }
    }
  }

  // split page to make another one at the heading level
  pageBreakHere(e, item) {
    if (!item.metadata.locked) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      // Take UI index and split at that dom node by recreating
      // the structure. Bonkers.
      let target = e.target.closest("[data-content-parent-id]");
      let itemId = target.getAttribute("data-content-parent-id");
      let targetNodeIndex = parseInt(target.getAttribute("data-node-index"));
      let item = this.items.find((item) => item.id === itemId);
      let targetItemIndex;
      this.items.map((item, index) =>
        item.id === itemId ? (targetItemIndex = index) : null,
      );
      // should have contents but verify
      if (item.contents) {
        let div = this._parseContents(item.contents);
        let oldContent = "";
        let newContent = "";
        let title = this.t.newPage;
        // walk up to the index in question
        for (let i = 0; i < div.childNodes.length; i++) {
          let node = div.childNodes[i];
          // so long as index is LOWER than the target, this is original item content
          if (i < targetNodeIndex) {
            oldContent += node.outerHTML;
          } else if (i === targetNodeIndex) {
            if (node.innerText !== "") {
              title = node.innerText;
            }
          } else {
            newContent += node.outerHTML;
          }
        }
        item.contents = oldContent;
        // create a new item
        let newItem = new JSONOutlineSchemaItem();
        newItem.title = title;
        // slug and location NOT set because backend will fill these in
        newItem.order = item.order + 1;
        newItem.parent = item.parent;
        newItem.indent = item.indent;
        newItem.metadata.locked = false;
        newItem.new = true;
        newItem.contents = newContent;
        // set modified on targetItemIndex
        this.items[targetItemIndex].modified = true;
        // splice back into the items array just below where we issued the split
        this.items.splice(targetItemIndex + 1, 0, newItem);
        this.resetPopOver();
        this.__syncUIAndDataModel();
      }
    }
  }
  // common update
  __syncUIAndDataModel() {
    this._recurseUpdateIndent();
    this._schemaOrderUpdate();
    // delay ensures array data is updated in prior execution loop
    setTimeout(() => {
      this.requestUpdate();
      // if animation was stopped, unset it
      setTimeout(() => {
        this.removeAttribute("stop-animation");
      }, 300);
    }, 0);
  }

  collapseAll() {
    this._withIndex(() => {
      this.items.forEach((item) => {
        if (this.hasChildren(item.id) && !item.collapsed) {
          item.collapsed = true;
        }
      });
    });
    setTimeout(() => {
      this.requestUpdate();
    }, 0);
  }
  expandAll() {
    this._withIndex(() => {
      this.items.forEach((item) => {
        if (this.hasChildren(item.id) && item.collapsed) {
          item.collapsed = false;
        }
      });
    });
    setTimeout(() => {
      this.requestUpdate();
    }, 0);
  }

  // the first page with an id, or undefined
  _pageById(id) {
    return this._index
      ? this._index.byId.get(id)
      : this.items.find((item) => item.id === id);
  }

  getItemParents(activeItem) {
    if (this._index) {
      // each page's list is its parent's id, then its parent's list
      const { byId, ancestors } = this._index;
      const above = [];
      let list = "";
      let parent = byId.get(activeItem.parent);
      while (parent) {
        if (ancestors.has(parent.id)) {
          list = ancestors.get(parent.id);
          break;
        }
        above.push(parent.id);
        parent = byId.get(parent.parent);
      }
      while (above.length) {
        const id = above.pop();
        list = `${id} ${list}`;
        ancestors.set(id, list);
      }
      return list;
    }
    let parent = this.items.find((item) => item.id == activeItem.parent);
    let list = "";
    while (parent) {
      list += parent.id + " ";
      parent = this.items.find((item) => item.id == parent.parent);
    }
    return list;
  }
  // generate a class that includes all collapsed parents
  // based on the statefulness of that data
  getItemParentsCollapsed(activeItem) {
    const byId = this._itemsById(this.items);
    const lookup = (id) =>
      id !== null && id !== undefined ? byId.get(String(id)) : undefined;
    let parent = lookup(activeItem.parent);
    let list = "";
    const seen = new Set();
    while (parent && !seen.has(parent)) {
      seen.add(parent);
      if (parent.collapsed && parent.id) {
        list += `collapsed-by-${parent.id}` + " ";
      }
      parent = lookup(parent.parent);
    }
    return list;
  }

  isCollapsed(itemId) {
    let item = this._index
      ? this._index.byId.get(itemId)
      : this.items.find((item) => item.id == itemId);
    if (item.collapsed) {
      return true;
    }
    return false;
  }

  hasChildren(itemId) {
    if (this._index) {
      return this._index.children.has(itemId);
    }
    let children = this.items.find((item) => item.parent == itemId);
    if (children) {
      return true;
    }
    return false;
  }
  collapseExpand(e) {
    let itemId = e.target
      .closest("[data-item-id]")
      .getAttribute("data-item-id");
    // find the item and act on it's index to toggle content collapse status
    this.items.map((item, index) => {
      if (item.id === itemId && !this.isLocked(index)) {
        if (this.items[index].collapsed) {
          this.items[index].collapsed = false;
        } else {
          this.items[index].collapsed = true;
        }
        this.requestUpdate();
      }
    });
  }

  toggleContent(e) {
    let target = e.target.closest("[data-item-id]");
    // prevent if we are in a disabled state
    if (target && !e.target.disabled) {
      let itemId = target.getAttribute("data-item-id");
      // find the item and act on it's index to toggle content collapse status
      this.items.map((item, index) => {
        if (item.id === itemId) {
          if (this.items[index].showContent) {
            this.items[index].showContent = false;
          } else {
            this.items[index].showContent = true;
          }
        }
      });
      this.requestUpdate();
    }
  }

  editTitle(e) {
    e.target.classList.remove("shown");
    let target = e.target.nextElementSibling;
    target.setAttribute("contenteditable", "true");
    // Accessibility (WCAG 4.1.2): expose the inline editor as a named text box
    target.setAttribute("role", "textbox");
    target.setAttribute("aria-label", this.t.editTitle);
    target.classList.add("shown");
    target.innerText = e.target.innerText;
    // what the field started with: leaving it unchanged changes nothing
    target.__editStart = target.textContent;
    target.focus();
    // get the selection and select all
    if (this.shadowRoot.getSelection) {
      let range = globalThis.document.createRange();
      range.selectNodeContents(target);
      this.shadowRoot.getSelection().removeAllRanges();
      this.shadowRoot.getSelection().addRange(range);
    }
    // deprecated but best we got
    else {
      try {
        globalThis.document.execCommand("selectAll", false, null);
      } catch (e) {
        console.warn(e);
      }
    }
  }

  monitorTitle(e) {
    if (e.key === "Enter") {
      this._commitTitleEdit(e.target, false);
    }
  }

  /**
   * End a page title edit, keeping what was typed: Enter, or leaving the
   * field (a click on Save, another row, anywhere). Only Escape cancels
   * (monitorEsc). A title that is empty keeps the page's title; one that
   * is unchanged marks nothing modified when it ends on blur.
   * @param {HTMLElement} host the contenteditable title
   * @param {boolean} onBlur the field was left rather than Entered
   */
  _commitTitleEdit(host, onBlur) {
    // capture the typed text FIRST, before any change to the editing
    // host: Chromium rolls the focused host back to its pre-edit text
    // once contenteditable comes off, and WebKit already reports the
    // pre-edit text once the host is hidden. textContent equals what
    // innerText returned here before (the host was already hidden)
    let title = host.textContent;
    host.classList.remove("shown");
    host.previousElementSibling.classList.add("shown");
    host.removeAttribute("contenteditable");
    let itemId = host.closest("[data-item-id]").getAttribute("data-item-id");
    for (let index = 0; index < this.items.length; index++) {
      if (this.items[index].id === itemId && title != "") {
        // leaving the field without typing keeps the stored title exactly
        if (
          onBlur &&
          (this.items[index].title === title || host.__editStart === title)
        ) {
          continue;
        }
        if (!this.items[index].new) {
          this.items[index].modified = true;
        }
        this.items[index].title = title;
      }
    }
    if (onBlur) {
      // the label shows the stored title again (an empty field kept it)
      const item = this.items.find((i) => i.id === itemId);
      if (item) {
        host.innerText = item.title;
      }
    }
    this.requestUpdate();
  }

  monitorHeading(e) {
    if (e.key === "Enter") {
      // capture the typed text before touching the editing host (see
      // monitorTitle)
      let typed = e.target.textContent;
      e.target.classList.remove("shown");
      e.target.previousElementSibling.classList.add("shown");
      e.target.removeAttribute("contenteditable");
      let target = e.target.closest("[data-content-parent-id]");
      let itemId = target.getAttribute("data-content-parent-id");
      let targetNodeIndex = parseInt(target.getAttribute("data-node-index"));
      let item = this.items.find((item) => item.id === itemId);
      // should have contents but verify
      if (item.contents) {
        let div = this._parseContents(item.contents);
        let content = "";
        // walk up to the index in question
        for (let i = 0; i < div.childNodes.length; i++) {
          let node = div.childNodes[i];
          // so long as index is LOWER than the target, this is original item content
          if (i < targetNodeIndex) {
            content += node.outerHTML;
          } else if (i === targetNodeIndex) {
            node.innerText = typed;
            content += node.outerHTML;
          } else {
            content += node.outerHTML;
          }
        }
        item.contents = content;
        this.resetPopOver();
        this.requestUpdate();
      }
    }
  }

  monitorEsc(e) {
    if (e.key === "Escape") {
      // handled here: Site Settings must not also close on this Escape
      if (typeof e.preventDefault === "function") {
        e.preventDefault();
      }
      e.target.classList.remove("shown");
      e.target.removeAttribute("contenteditable");
      e.target.previousElementSibling.classList.add("shown");
      e.target.innerText = e.target.previousElementSibling.innerText;
      this._refocusRowAfterEdit(e.target);
    } else if (e.key === "Enter") {
      // Enter commits the edit through the row's own monitor, folded
      // in here since lit allows only one binding per event name
      e.preventDefault();
      this._blurBlock = true;
      if (e.target.closest("[data-item-id]")) {
        this.monitorTitle(e);
      } else if (e.target.closest("[data-content-parent-id]")) {
        this.monitorHeading(e);
      }
      this._refocusRowAfterEdit(e.target);
    }
  }
  /**
   * Accessibility (WCAG 2.4.3): committing or cancelling an inline edit
   * hides the focused edit host, which drops focus to <body>. Return focus
   * to the page row it belongs to once the outline has re-rendered. Focus
   * only: the items and their save path are not touched here.
   * @param {HTMLElement} editHost the contenteditable that was being edited
   */
  _refocusRowAfterEdit(editHost) {
    const row =
      editHost && editHost.closest
        ? editHost.closest("[data-item-id]") ||
          editHost.closest("[data-content-parent-id]")
        : null;
    if (!row) return;
    const itemId =
      row.getAttribute("data-item-id") ||
      row.getAttribute("data-content-parent-id");
    this.updateComplete.then(() => this.focusItem(itemId));
  }
  blurTitle(e) {
    if (!this._blurBlock) {
      // leaving a page title that is still being edited keeps what was
      // typed, the same as Enter: clicking Save (or anywhere) right after
      // typing a new page's name used to throw the name away
      // (haxtheweb/issues#3520). Escape takes contenteditable off before
      // the blur, so a cancelled edit still reverts below.
      if (
        e.target.hasAttribute("contenteditable") &&
        e.target.closest("[data-item-id]")
      ) {
        this._commitTitleEdit(e.target, true);
      } else {
        e.target.classList.remove("shown");
        e.target.removeAttribute("contenteditable");
        e.target.previousElementSibling.classList.add("shown");
        e.target.innerText = e.target.previousElementSibling.innerText;
      }
    }
    setTimeout(() => {
      this._blurBlock = false;
    }, 0);
  }

  // Handle Enter key on label to activate editing mode
  handleLabelKeydown(e) {
    // Only handle Enter key and prevent if disabled
    if (e.key === "Enter" && !e.target.hasAttribute("disabled")) {
      e.preventDefault();
      e.stopPropagation();
      this.editTitle(e);
      this.announceAction(this.t.titleEditingActivated);
    }
  }

  /**
   * The key each page menu item mirrors in handleTreeItemKeydown, shown at
   * the end of its row as Merlin shows shortcuts (display only)
   */
  _menuShortcut(action) {
    const keys = {
      up: { key: "ArrowUp", alt: true },
      down: { key: "ArrowDown", alt: true },
      in: { key: "ArrowRight", alt: true },
      out: { key: "ArrowLeft", alt: true },
      "edit-title": { key: "F2" },
      add: { key: "Enter", ctrl: true },
      "add-child": { key: "Enter", ctrl: true, shift: true },
      duplicate: { key: "d", ctrl: true },
      delete: { key: "Delete" },
    };
    return contextMenuShortcut(keys[action]);
  }

  // Handle keyboard navigation for tree structure
  handleTreeItemKeydown(e) {
    // Only handle navigation keys when focused directly on the tree item
    // Allow other elements (buttons, inputs) to handle their own keyboard events
    if (
      e.target.tagName.toLowerCase() !== "li" ||
      !e.target.hasAttribute("role") ||
      e.isComposing
    ) {
      return;
    }

    const currentItem = e.target;
    const itemId = currentItem.getAttribute("data-item-id");
    const itemIndex = this.items.findIndex((item) => item.id === itemId);
    if (itemIndex === -1) return;
    const mod = e.ctrlKey || e.metaKey;
    const moves = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowRight: "in",
      ArrowLeft: "out",
    };
    let handled = true;

    if (e.altKey && !mod && moves[e.key]) {
      // Alt+arrows move the page (with its sub-pages) straight from the row;
      // while a move is still showing, the focused row can briefly be
      // another page's, so a press then keeps moving the page in motion
      this._queueKeyboardMove(this._movingId || itemId, moves[e.key]);
    } else if ((e.shiftKey && e.key === "F10") || e.key === "ContextMenu") {
      this._openActionsMenu(currentItem);
    } else if (mod && e.key === "Enter") {
      if (e.shiftKey) {
        this.addChildItem(itemIndex);
      } else {
        this._addAfterAndEdit(itemIndex);
      }
    } else if (mod && (e.key === "d" || e.key === "D")) {
      // Keyboard shortcut for duplicate
      this._duplicate(itemIndex);
    } else if (mod && !e.shiftKey && (e.key === "z" || e.key === "Z")) {
      if (this._undo) {
        this.undo();
      } else {
        handled = false;
      }
    } else if (mod || e.altKey) {
      handled = false;
    } else {
      switch (e.key) {
        case "ArrowDown":
        case "ArrowUp":
          if (e.shiftKey) {
            this._extendSelection(itemIndex, e.key === "ArrowDown" ? 1 : -1);
          } else if (e.key === "ArrowDown") {
            this.focusNextItem(itemIndex);
          } else {
            this.focusPreviousItem(itemIndex);
          }
          break;
        case "ArrowRight":
          if (this.hasChildren(itemId) && this.isCollapsed(itemId)) {
            this._fold(currentItem);
            this.announceStateChange(this.t.expanded);
          } else {
            this.focusFirstChild(itemIndex);
          }
          break;
        case "ArrowLeft":
          if (this.hasChildren(itemId) && !this.isCollapsed(itemId)) {
            this._fold(currentItem);
            this.announceStateChange(this.t.collapsed);
          } else {
            this.focusParent(itemIndex);
          }
          break;
        case "Home":
          this.focusFirstItem();
          break;
        case "End":
          this.focusLastItem();
          break;
        case "Enter":
        case "F2": {
          const label = currentItem.querySelector(".label.shown");
          if (label && !this.isLocked(itemIndex)) {
            this.editTitle({ target: label });
            this.announceAction(this.t.titleEditingActivated);
          } else if (this.isLocked(itemIndex)) {
            this._sayLocked(itemIndex);
          }
          break;
        }
        case " ":
          this.togglePageSelection(itemId);
          this.announceAction(
            this.t.selectedCount.replace(
              "{count}",
              () => this.selectedPages.length,
            ),
          );
          break;
        case "Delete":
        case "Backspace":
          this._toggleDelete(itemIndex);
          break;
        case "Escape":
          if (this._nudgeId) {
            this._hideNudge();
          } else if (this.selectedPages.length) {
            this.selectedPages = [];
            this.announceAction(this.t.selectionCleared);
          } else {
            handled = false;
          }
          break;
        default:
          if (e.key.length === 1 && e.key.trim() !== "" && !e.shiftKey) {
            this._typeAhead(e.key, itemIndex);
          } else {
            handled = false;
          }
      }
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  _sayLocked(index) {
    const message = this.t.isLocked.replace(
      "{title}",
      () => this.items[index].title,
    );
    this.announceAction(message);
    // and on screen: F2 on a locked row looked like it did nothing
    // (haxtheweb/issues#3542 D9)
    this._notice = message;
    clearTimeout(this._noticeTimer);
    this._noticeTimer = setTimeout(() => {
      this._notice = null;
    }, NUDGE_MS);
  }

  // the level a page sits at: 1 at the top level
  _levelOf(id) {
    const levels = this._index ? this._index.levels : null;
    if (levels && levels.has(id)) return levels.get(id);
    let level = 0;
    const seen = new Set();
    let item = id ? this._pageById(id) : null;
    while (item && !seen.has(item.id)) {
      seen.add(item.id);
      level++;
      const parent = parentKey(item.parent);
      item = parent ? this._pageById(parent) : null;
    }
    if (levels) levels.set(id, level);
    return level;
  }

  // how many levels a page's branch spans: 1 for a page with no children
  _branchHeight(id) {
    let height = 0;
    let level = [id];
    const seen = new Set([id]);
    while (level.length) {
      height++;
      const ids = new Set(level);
      level = this.items
        .filter((i) => ids.has(parentKey(i.parent)) && !seen.has(i.id))
        .map((i) => i.id);
      level.forEach((childId) => seen.add(childId));
    }
    return height;
  }

  /**
   * Whether moving the page at index (up, down, in, out) can change
   * nothing where it is: first or last of its level, no page above it at
   * its level to go inside, already at the top level. Reads only; it
   * mirrors the checks itemOp makes, so the menu can disable an entry
   * that would only say why it did nothing (haxtheweb/issues#3542 D10).
   * Refusals with their own reason (too deep, into a page being deleted)
   * stay enabled so pressing them still says why.
   */
  _moveDoesNothing(index, action) {
    const items = this.items || [];
    const item = items[index];
    if (!item) return true;
    const key = parentKey(item.parent);
    switch (action) {
      case "up":
      case "down": {
        const siblings = items
          .filter((thing) => parentKey(thing.parent) === key)
          .sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
        const at = siblings.findIndex((thing) => thing.id === item.id);
        return action === "up" ? at <= 0 : at === siblings.length - 1;
      }
      case "in": {
        for (let i = index - 1; i >= 0; i--) {
          if (items[i].id === item.parent) return true;
          if (parentKey(items[i].parent) === key) return false;
        }
        return true;
      }
      case "out":
        return key === null;
    }
    return false;
  }

  // whether a page sits at the last level the outline allows (no sub-pages)
  _atDeepestLevel(id) {
    return this._levelOf(id) >= MAX_LEVELS;
  }

  // whether putting page id inside parentId would nest part of its branch
  // past MAX_LEVELS, deeper than it sits now
  _tooDeepUnder(parentId, id) {
    const height = this._branchHeight(id);
    const after = this._levelOf(parentId) + height;
    const now = this._levelOf(id) + height - 1;
    return after > MAX_LEVELS && after > now;
  }

  /**
   * The page itself when it is marked for deletion. Saving deletes it and
   * moves the pages inside it up one level, into its place, so nothing new
   * may go into it; a kept page inside it can still take new pages.
   */
  _deletedFrom(id) {
    const item = id ? this.items.find((i) => i.id === id) : null;
    return item && item.delete ? item : null;
  }

  // says why a page cannot go there; true when it cannot
  _blockedByDeleted(id) {
    const deleted = this._deletedFrom(id);
    if (deleted) {
      this.announceAction(
        this.t.insideDeleted.replace("{title}", () => deleted.title),
      );
    }
    return !!deleted;
  }

  /* ---------- showing what changed ----------
   * Every change made from the menu, the keyboard, the touch move buttons
   * or a drop goes through _withMotion, so the person can see it happen:
   * rows slide to their new places (a view transition scoped to the tree
   * where the browser supports one, a FLIP slide otherwise), new pages
   * grow in, the page that moved gets a short highlight, the group it
   * joined lights up, and the change can be undone. How much of that
   * shows depends on the input (MOTION): a mouse drag already showed
   * where things went, so mouse stays light; touch gets the most.
   * Reduced motion keeps only a still highlight.
   */
  _modality() {
    if (MOTION[this.motionProfile]) {
      return this.motionProfile;
    }
    return this._lastModality || "mouse";
  }

  _syncModality() {
    this.setAttribute("data-modality", this._modality());
  }

  _reduceMotion() {
    if (this.reducedMotion === "reduce") return true;
    if (this.reducedMotion === "full") return false;
    return !!(
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  _motionMs() {
    const ms = parseFloat(
      getComputedStyle(this).getPropertyValue("--hax-ui-duration-move"),
    );
    return Number.isFinite(ms) && ms > 0 ? ms : 150;
  }

  _motionEasing() {
    const easing = getComputedStyle(this)
      .getPropertyValue("--hax-ui-easing-move")
      .trim();
    return easing || "cubic-bezier(0.2, 0, 0, 1)";
  }

  // let the pending outline sync land and render
  async _settled() {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await this.updateComplete;
    await this.updateComplete;
  }

  /**
   * Run a change and show it. run() makes the change and returns
   * { focusId, landed, message, edit, quiet, focusOnly } or false when
   * nothing changed. Options: slide (animate positions), undo (offer
   * undo), nudge (show touch move buttons afterwards), flips (ids of
   * pages that may flip into or out of existence, or between kept and
   * deleted; what actually changed is worked out afterwards), rows
   * (the change adds or removes rows).
   *
   * Rows slide into place (FLIP). With view-transitions set, changes
   * that keep the same rows run as a view transition scoped to the tree
   * instead. Chromium aborts a scoped transition when a named row is
   * added or removed during it ("Prepaint layout check failed"), so
   * changes that add or remove rows animate the rows directly instead,
   * as does any transition the browser skips.
   */
  async _withMotion(
    run,
    {
      slide = true,
      undo = false,
      nudge = false,
      flips = [],
      rows = false,
    } = {},
  ) {
    const modality = this._modality();
    const profile = MOTION[modality];
    const reduce = this._reduceMotion();
    const snapshot = undo ? this.items.map((i) => structuredClone(i)) : null;
    const slideOn = slide && !reduce;
    const ms = Math.round(this._motionMs() * profile.slide);
    const growMs = Math.round(this._motionMs() * profile.grow);
    const flipMs = Math.round(this._motionMs() * profile.flip);
    const shownBefore = new Map(
      this._visibleItems().map((i) => [i.id, !!i.delete]),
    );
    const wrap = this.shadowRoot.querySelector(".tree-wrap");
    // a scoped view transition snapshots the whole tree twice, so its
    // cost grows with the tree's height, not with what changed (a 5500px
    // tree held a frame for ~400ms); a tall tree slides its on-screen rows
    // instead
    const useVT =
      slideOn &&
      this.viewTransitions &&
      wrap &&
      typeof wrap.startViewTransition === "function" &&
      !rows &&
      shownBefore.size <= 400 &&
      wrap.offsetHeight <= this._vtMaxHeight();
    let info = null;
    let changes = { appeared: [], left: [], flipped: [] };
    let going = [];
    const apply = async () => {
      info = (await run()) || { changed: false };
      // rows that turned away are let go before the change is drawn
      going.forEach((a) => a.cancel());
      going = [];
      await this._settled();
      if (slideOn && !info.quiet && info.changed !== false) {
        changes = this._whatFlipped(shownBefore);
        if (useVT && changes.appeared.length) {
          // a new page flips in whole, its title with it
          changes.appeared.forEach((id) => this._vtPlain.add(id));
          this.requestUpdate();
          await this.updateComplete;
        }
        if (useVT) this._setFlipRules(changes, ms, flipMs);
      }
      if (info.focusId) {
        this._revealRow(info.focusId, profile.scroll);
      }
    };
    if (useVT) {
      // scoped to the tree: only it is captured and the rest of the
      // page stays usable while the rows move
      this.style.setProperty("--outline-designer-vt-ms", `${ms}ms`);
      this.style.setProperty("--outline-designer-grow-ms", `${growMs}ms`);
      // a change started while another still plays takes over; only the
      // latest one cleans up after itself
      const runId = (this._motionRun = (this._motionRun || 0) + 1);
      this._vtPlain = new Set(flips);
      this._vtKeys = this._onScreenKeys();
      this._vtActive = true;
      this.requestUpdate();
      await this.updateComplete;
      wrap.classList.add("vt");
      const before = this._rowRects();
      let skipped = false;
      try {
        const transition = wrap.startViewTransition(apply);
        // a skipped transition still runs apply; only the animation is lost
        transition.ready.catch(() => {
          skipped = true;
        });
        await transition.finished;
      } catch {
        skipped = true;
        if (!info) await apply();
      }
      if (this._motionRun === runId) {
        wrap.classList.remove("vt");
        this._clearFlipRules();
        this._vtPlain = new Set();
        this._vtKeys = null;
        this._vtActive = false;
        this.requestUpdate();
        if (skipped) {
          // still show it: slide the rows from where they were
          await this.updateComplete;
          this._flip(before, ms, growMs, {
            flipMs,
            changes,
            quiet: info.quiet,
          });
        }
      }
    } else if (slideOn) {
      // flip the pages that may go first, then slide everything to its
      // new place
      going = await this._flipAway(flips, flipMs);
      const before = this._rowRects();
      await apply();
      this._flip(before, ms, growMs, { flipMs, changes, quiet: info.quiet });
    } else {
      await apply();
    }
    if (snapshot && info && info.changed !== false && info.message) {
      this._offerUndo(snapshot, info.message, info.focusId);
    }
    if (!info || info.changed === false || !info.focusId) {
      const target = info && (info.focusId || info.focusOnly);
      if (target) this.focusItem(target);
      return info;
    }
    if (!info.quiet) {
      const landed = info.landed || [info.focusId];
      this._showLanded(landed, profile, reduce);
      if (profile.flash) {
        const item = this.items.find((i) => i.id === info.focusId);
        if (item) {
          this._flash(
            `${item.parent || "root"}|${parseInt(item.indent) || 0}`,
            profile.flash,
          );
        }
      }
    }
    if (nudge && profile.nudge) {
      this._showNudge(info.focusId);
    }
    if (info.edit) {
      const label = this.shadowRoot.querySelector(
        `[data-item-id="${info.focusId}"] .label.shown`,
      );
      if (label) this.editTitle({ target: label });
    } else {
      this.focusItem(info.focusId);
    }
    return info;
  }

  /**
   * Which rows came into view, left it, or switched between kept and
   * deleted, against the visible rows from before a change
   */
  _whatFlipped(shownBefore) {
    const now = this._visibleItems();
    const nowIds = new Set(now.map((i) => i.id));
    return {
      appeared: now.filter((i) => !shownBefore.has(i.id)).map((i) => i.id),
      left: [...shownBefore.keys()].filter((id) => !nowIds.has(id)),
      flipped: now
        .filter(
          (i) => shownBefore.has(i.id) && shownBefore.get(i.id) !== !!i.delete,
        )
        .map((i) => i.id),
    };
  }

  /**
   * Per-page view transition timing for the pages that flip. Added pages
   * flip down into the gap that opens for them; pages that go flip up
   * and away before the gap closes; a page marked deleted or restored
   * turns over in place to show its other side. Sub-pages follow a beat
   * behind their parent.
   */
  _setFlipRules({ appeared, left, flipped }, ms, flipMs) {
    if (!appeared.length && !left.length && !flipped.length) {
      this._clearFlipRules();
      return;
    }
    if (!this._flipSheet) {
      this._flipSheet = new CSSStyleSheet();
      this.shadowRoot.adoptedStyleSheets = [
        ...this.shadowRoot.adoptedStyleSheets,
        this._flipSheet,
      ];
    }
    const ease = "var(--hax-ui-easing-move)";
    const beat = (i) => Math.min(i, 8) * 30;
    const half = Math.round(flipMs / 2);
    const both = (side, id) => {
      const n = this._vtName("r", id);
      return `::view-transition-${side}(${n}),::view-transition-${side}(${n}):only-child`;
    };
    const rules = [];
    appeared.forEach((id, i) => {
      rules.push(
        `${both("new", id)}{animation:outline-designer-flip-in ${flipMs}ms ${ease} ${Math.round(ms * 0.4) + beat(i)}ms both;transform-origin:top center}`,
      );
    });
    let wait = 0;
    left.forEach((id, i) => {
      rules.push(
        `${both("old", id)}{animation:outline-designer-flip-out ${flipMs}ms var(--ddd-timing-exit, ease-in) ${beat(i)}ms both;transform-origin:top center}`,
      );
      wait = Math.max(wait, beat(i) + Math.round(flipMs * 0.7));
    });
    flipped.forEach((id, i) => {
      rules.push(
        `${both("old", id)}{animation:outline-designer-flip-out ${half}ms var(--ddd-timing-exit, ease-in) ${beat(i)}ms both;transform-origin:center;mix-blend-mode:normal}`,
        `${both("new", id)}{animation:outline-designer-flip-in ${half}ms var(--ddd-timing-enter, ease-out) ${half + beat(i)}ms both;transform-origin:center;mix-blend-mode:normal}`,
      );
    });
    if (wait) {
      // the rest close the gap once the leaving pages have turned away
      rules.push(
        `::view-transition-group(*){animation-delay:${wait}ms;animation-fill-mode:both}`,
      );
    }
    this._flipSheet.replaceSync(rules.join("\n"));
  }

  _clearFlipRules() {
    if (this._flipSheet) this._flipSheet.replaceSync("");
  }

  // FLIP fallback: turn away the rows that may go, before the change
  async _flipAway(ids, flipMs) {
    const going = [];
    ids.forEach((id, i) => {
      const li = this.shadowRoot.querySelector(`li.item[data-item-id="${id}"]`);
      if (!li || li.hidden || typeof li.animate !== "function") return;
      going.push(
        li.animate(
          [
            { opacity: 1, transform: "none" },
            {
              opacity: 0,
              transform: "perspective(700px) rotateX(90deg)",
            },
          ],
          {
            duration: Math.round(flipMs / 2),
            delay: Math.min(i, 8) * 30,
            easing: "ease-in",
            fill: "forwards",
          },
        ),
      );
    });
    await Promise.all(going.map((a) => a.finished.catch(() => {})));
    return going;
  }

  // where each visible row is now, for the FLIP fallback
  _rowRects() {
    const rects = new Map();
    this.shadowRoot.querySelectorAll("li.item[data-item-id]").forEach((li) => {
      const title = li.querySelector(".title");
      rects.set(li.getAttribute("data-item-id"), {
        top: li.getBoundingClientRect().top,
        left: (title || li).getBoundingClientRect().left,
      });
    });
    return rects;
  }

  // slide rows from where they were (no view transitions in this browser)
  _flip(
    before,
    ms,
    growMs,
    { flipMs = 0, changes = null, quiet = false } = {},
  ) {
    const easing = this._motionEasing();
    const flipped = new Set(changes ? changes.flipped : []);
    let added = 0;
    // rows off screen before and after are left alone
    const scroller = this._scrollParent();
    const isPage =
      scroller === globalThis.document.scrollingElement ||
      scroller === globalThis.document.documentElement;
    const box = isPage
      ? { top: 0, bottom: globalThis.innerHeight }
      : scroller.getBoundingClientRect();
    const offScreen = (top) => top < box.top - 200 || top > box.bottom + 200;
    this.shadowRoot.querySelectorAll("li.item[data-item-id]").forEach((li) => {
      if (typeof li.animate !== "function") return;
      const id = li.getAttribute("data-item-id");
      const was = before.get(id);
      const nowTop = li.getBoundingClientRect().top;
      if (offScreen(nowTop) && (!was || offScreen(was.top))) return;
      if (!was) {
        if (flipMs && !quiet) {
          li.animate(
            [
              {
                opacity: 0,
                transform: "perspective(700px) rotateX(-90deg)",
                transformOrigin: "top center",
              },
              { opacity: 1, transform: "none", transformOrigin: "top center" },
            ],
            {
              duration: flipMs,
              delay: Math.round(ms * 0.4) + Math.min(added++, 8) * 30,
              easing,
              fill: "backwards",
            },
          );
        } else {
          li.animate(
            [
              { opacity: 0, transform: "translateY(-35%) scaleY(0.5)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: growMs, easing },
          );
        }
        return;
      }
      if (flipped.has(id)) {
        // the second half of the turn: its other side comes round
        li.animate(
          [
            { opacity: 0, transform: "perspective(700px) rotateX(-90deg)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: Math.round(flipMs / 2), easing: "ease-out" },
        );
      }
      const title = li.querySelector(".title");
      const dy = was.top - nowTop;
      const dx = was.left - (title || li).getBoundingClientRect().left;
      if (dy) {
        li.animate(
          [{ transform: `translateY(${dy}px)` }, { transform: "none" }],
          { duration: ms, easing, composite: "add" },
        );
      }
      if (dx && title) {
        title.animate(
          [{ transform: `translateX(${dx}px)` }, { transform: "none" }],
          { duration: ms, easing },
        );
      }
    });
  }

  /**
   * A token resolved to a plain color. Chromium crashes animating colors
   * that still hold light-dark() (as these tokens do), so animations get
   * the resolved value; a hidden probe resolves it in the current theme.
   */
  _resolvedColor(token) {
    if (!this._colorProbe) {
      this._colorProbe = globalThis.document.createElement("span");
      this._colorProbe.hidden = true;
      this.shadowRoot.appendChild(this._colorProbe);
    }
    this._colorProbe.style.color = `var(${token})`;
    return getComputedStyle(this._colorProbe).color;
  }

  // a short highlight on the page that moved or arrived
  _showLanded(ids, profile, reduce) {
    const accent = this._resolvedColor("--hax-ui-accent-strong");
    const tint = this._resolvedColor("--hax-ui-landed");
    ids.forEach((id) => {
      const li = this.shadowRoot.querySelector(`li.item[data-item-id="${id}"]`);
      if (!li || typeof li.animate !== "function") return;
      if (reduce) {
        // no fading or moving: a still outline that goes away
        li.animate(
          [
            { boxShadow: `inset 0 0 0 2px ${accent}` },
            { boxShadow: `inset 0 0 0 2px ${accent}` },
          ],
          { duration: 1500, easing: "steps(1, end)" },
        );
      } else if (profile.quiet) {
        li.animate(
          [
            { backgroundColor: tint, offset: 0 },
            { backgroundColor: "transparent", offset: 1 },
          ],
          { duration: profile.landed, easing: "ease-out" },
        );
      } else {
        li.animate(
          [
            {
              backgroundColor: tint,
              boxShadow: `inset 0 0 0 2px ${accent}`,
              offset: 0,
            },
            {
              backgroundColor: tint,
              boxShadow: `inset 0 0 0 2px ${accent}`,
              offset: 0.35,
            },
            {
              backgroundColor: "transparent",
              boxShadow: "inset 0 0 0 2px transparent",
              offset: 1,
            },
          ],
          { duration: profile.landed, easing: "ease-out" },
        );
      }
    });
  }

  // light up the tree lines of the group a page joined
  _flash(group, ms) {
    clearTimeout(this._flashTimer);
    this._flashGroup = group;
    this._flashTimer = setTimeout(() => {
      this._flashGroup = null;
    }, ms);
  }

  // scroll a row into view if it moved out of sight
  // bring a row into the part of the scroller the tree shows in, clear of
  // the sticky toolbar and footer, with a little room around it
  _revealRow(id, block = "nearest") {
    const li = this.shadowRoot.querySelector(`li.item[data-item-id="${id}"]`);
    if (!li) return;
    const scroller = this._scrollParent();
    const isPage =
      scroller === globalThis.document.scrollingElement ||
      scroller === globalThis.document.documentElement;
    const outer = isPage
      ? { top: 0, bottom: globalThis.innerHeight }
      : scroller.getBoundingClientRect();
    const box = this._visibleTreeBox(outer);
    const top = box.top + REVEAL_GAP;
    const bottom = box.bottom - REVEAL_GAP;
    const r = li.getBoundingClientRect();
    if (r.top >= top && r.bottom <= bottom) return;
    let dy;
    if (block === "center") {
      dy = (r.top + r.bottom) / 2 - (top + bottom) / 2;
    } else if (block === "start") {
      dy = r.top - top;
    } else if (block === "end") {
      dy = r.bottom - bottom;
    } else {
      // nearest; a row taller than the room lines up with its top
      dy =
        r.top < top || r.height > bottom - top
          ? r.top - top
          : r.bottom - bottom;
    }
    dy = Math.round(dy);
    if (!dy) return;
    if (isPage) {
      globalThis.scrollBy(0, dy);
    } else {
      scroller.scrollTop += dy;
    }
  }

  /**
   * Make the "Add" buttons of a page's content row once the row is near the
   * visible part of the outline (the scroller, or the window), and remember
   * how tall a finished row is so the waiting rows hold the same space
   */
  _watchPendingOps() {
    const done = this.shadowRoot.querySelector(
      "li.content-adding-operations:not([data-ops-pending])",
    );
    if (
      done &&
      done.offsetHeight &&
      this._lazyOps &&
      done.offsetHeight !== this._opsRowHeight
    ) {
      // waiting rows take this height on the next render
      this._opsRowHeight = done.offsetHeight;
      this.requestUpdate();
    }
    const pending = this.shadowRoot.querySelectorAll(
      "li.content-adding-operations[data-ops-pending]",
    );
    if (!pending.length || !globalThis.IntersectionObserver) return;
    const scroller = this._scrollParent();
    const root =
      scroller === globalThis.document.scrollingElement ||
      scroller === globalThis.document.documentElement
        ? null
        : scroller;
    if (!this._opsObserver || this._opsObserverRoot !== root) {
      if (this._opsObserver) this._opsObserver.disconnect();
      this._opsObserverRoot = root;
      this._opsObserver = new IntersectionObserver(
        (seen) => {
          let added = false;
          seen.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.getAttribute("data-item-for-content-id");
            this._opsObserver.unobserve(entry.target);
            if (id && !this._opsShown.has(id)) {
              this._opsShown.add(id);
              added = true;
            }
          });
          if (added) this.requestUpdate();
        },
        { root: root, rootMargin: "400px 0px" },
      );
    }
    pending.forEach((li) => this._opsObserver.observe(li));
  }

  /**
   * Draw the rest of a row once it comes near the visible part of the
   * outline. Every row is always in the outline with its title, name, level
   * and place, so the keyboard, a screen reader, dragging and find in page
   * work the same; only its lines, icons and buttons wait. This is display
   * only: no page is read or changed here.
   */
  _watchPendingRows() {
    if (this._rowsObserver) {
      this._rowsObserver.disconnect();
      this._rowsObserver = null;
    }
    const list = this.shadowRoot.querySelector("#list");
    if (!this._lazyRows || !list) return;
    // groups of rows that follow each other, by the first row of each
    const groups = new Map();
    let first = null;
    let size = 0;
    for (const li of list.children) {
      const add = li.classList.contains("add-row");
      if (!add && !li.classList.contains("item")) {
        // a page's content can be any height: start again after it
        first = null;
        continue;
      }
      if (!first || size === LAZY_ROWS_GROUP) {
        first = li;
        size = 0;
      }
      size++;
      if (li.hasAttribute("data-row-pending")) {
        if (!groups.has(first)) groups.set(first, []);
        groups
          .get(first)
          .push(
            add
              ? `a:${li.getAttribute("data-add-parent")}-${li.getAttribute("data-add-depth")}`
              : `i:${li.getAttribute("data-item-id")}`,
          );
      }
    }
    if (!groups.size) return;
    const scroller = this._scrollParent();
    const root =
      scroller === globalThis.document.scrollingElement ||
      scroller === globalThis.document.documentElement
        ? null
        : scroller;
    this._rowsObserver = new IntersectionObserver(
      (seen) => {
        let added = false;
        seen.forEach((entry) => {
          if (!entry.isIntersecting) return;
          groups.get(entry.target).forEach((key) => {
            this._rowsShown.add(key);
            added = true;
          });
        });
        if (added) this.requestUpdate();
      },
      { root, rootMargin: LAZY_ROWS_MARGIN },
    );
    groups.forEach((_keys, li) => this._rowsObserver.observe(li));
  }

  // keep native scrolling (Tab, focus()) clear of the sticky toolbar and
  // footer too, when the designer is its own scroller
  _syncScrollPadding() {
    const controls = this.shadowRoot.querySelector(".controls");
    const footer = this.shadowRoot.querySelector(".footer");
    const top = controls ? controls.offsetHeight : 0;
    const bottom =
      footer && getComputedStyle(footer).position === "sticky"
        ? footer.offsetHeight
        : 0;
    this.style.setProperty(
      "--outline-designer-scroll-pad-top",
      `${top + REVEAL_GAP}px`,
    );
    this.style.setProperty(
      "--outline-designer-scroll-pad-bottom",
      `${bottom + REVEAL_GAP}px`,
    );
  }

  /* ---------- undo ---------- */
  _offerUndo(snapshot, message, focusId) {
    clearTimeout(this._undoTimer);
    this._undo = { items: snapshot, message, focusId };
    this._undoTimer = setTimeout(() => {
      this._undo = null;
    }, UNDO_MS);
  }

  /**
   * Forget the pending undo (and its toast). Call this when the outline is
   * replaced from outside, e.g. reloaded with saved data: the snapshot
   * holds the outline as it was before, so an undo would bring back pages
   * the save already removed, and ids the server never stored.
   */
  clearUndo() {
    clearTimeout(this._undoTimer);
    this._undoTimer = null;
    this._undo = null;
  }

  /**
   * Put the outline back as it was before the last change (the items
   * themselves are restored, so getData() is exactly as it was)
   */
  undo() {
    const last = this._undo;
    if (!last) return;
    clearTimeout(this._undoTimer);
    this._undo = null;
    this._hideNudge();
    // pages added since go away, pages deleted since come back, and
    // pages whose deletion is undone turn over
    const then = new Map(last.items.map((i) => [i.id, !!i.delete]));
    const flips = this.items
      .filter((i) => !then.has(i.id) || then.get(i.id) !== !!i.delete)
      .map((i) => i.id);
    // rows come or go when pages were added or removed, deleted pages
    // are hidden, or a fold changed
    const was = new Map(last.items.map((i) => [i.id, i]));
    const rows =
      last.items.length !== this.items.length ||
      (this.hideDelete && flips.length > 0) ||
      this.items.some(
        (i) => was.has(i.id) && !!was.get(i.id).collapsed !== !!i.collapsed,
      );
    this._withMotion(
      () => {
        this.items = last.items;
        this.setAttribute("stop-animation", "true");
        this.__syncUIAndDataModel();
        const still = last.items.some((i) => i.id === last.focusId);
        return still
          ? { focusId: last.focusId }
          : { changed: true, focusId: null };
      },
      { flips, rows },
    );
    this.announceAction(this.t.undone.replace("{action}", () => last.message));
  }

  /* ---------- touch: move buttons after a menu move ---------- */
  _showNudge(id) {
    this._nudgeId = id;
    this._armNudge();
  }

  _armNudge() {
    clearTimeout(this._nudgeTimer);
    this._nudgeTimer = setTimeout(() => this._hideNudge(), NUDGE_MS);
  }

  _hideNudge() {
    clearTimeout(this._nudgeTimer);
    if (this._nudgeId) {
      const id = this._nudgeId;
      this._nudgeId = null;
      this._focusId = id;
    }
  }

  _nudge(action) {
    const index = this.items.findIndex((i) => i.id === this._nudgeId);
    if (index === -1) return;
    this._armNudge();
    this._moveByKeyboard(index, action, { fromMenu: true });
  }

  _renderNudge(item, index) {
    const can = {
      up: this._siblingBefore(index) !== null,
      down: this._siblingAfter(index) !== null,
      in: this._siblingBefore(index) !== null,
      out: parentKey(item.parent) !== null,
    };
    const button = (action, icon, label) =>
      html`<button
        type="button"
        class="nudge-btn"
        aria-label="${label}"
        title="${label}"
        ?disabled="${!can[action]}"
        @click="${(e) => {
          e.stopPropagation();
          this._nudge(action);
        }}"
      >
        <simple-icon-lite icon="${icon}"></simple-icon-lite>
      </button>`;
    return html`<span
      class="nudge"
      role="group"
      aria-label="${this.t.movePage.replace("{title}", () => item.title)}"
    >
      ${button("up", HaxUiAdminIcons.moveUp, this.t.moveUp)}
      ${button("down", HaxUiAdminIcons.moveDown, this.t.moveDown)}
      ${button("out", "hax:outline-designer-outdent", this.t.outdent)}
      ${button("in", "hax:outline-designer-indent", this.t.indent)}
      <button
        type="button"
        class="nudge-btn done"
        aria-label="${this.t.nudgeDone}"
        title="${this.t.nudgeDone}"
        @click="${(e) => {
          e.stopPropagation();
          this._hideNudge();
          this.focusItem(item.id);
        }}"
      >
        <simple-icon-lite icon="${HaxUiAdminIcons.check}"></simple-icon-lite>
      </button>
    </span>`;
  }

  _siblingBefore(index) {
    const item = this.items[index];
    for (let i = index - 1; i >= 0; i--) {
      if (this.items[i].id === item.parent) return null;
      if (parentKey(this.items[i].parent) === parentKey(item.parent)) return i;
    }
    return null;
  }

  _siblingAfter(index) {
    const item = this.items[index];
    for (let i = index + 1; i < this.items.length; i++) {
      if (parentKey(this.items[i].parent) === parentKey(item.parent)) return i;
      if (parseInt(this.items[i].indent) < parseInt(item.indent)) return null;
    }
    return null;
  }

  /* ---------- operations, shown ---------- */

  /**
   * Move a page with the keyboard, its menu or the touch move buttons
   * and show where it went. The operation itself is itemOp, so the data
   * written is the same.
   */
  /**
   * Alt+arrow moves run one after another: a key held down repeats faster
   * than a move is shown, and each queued move finds its page by id when its
   * turn comes. At most MAX_QUEUED_MOVES wait, so letting go of a held key
   * stops the page soon after.
   */
  _queueKeyboardMove(id, action) {
    if ((this._movesPending || 0) >= MAX_QUEUED_MOVES) return;
    this._movesPending = (this._movesPending || 0) + 1;
    this._movingId = id;
    this._moveChain = (this._moveChain || Promise.resolve())
      .then(() => {
        const index = (this.items || []).findIndex((i) => i.id === id);
        if (index === -1) return null;
        return this._moveByKeyboard(index, action);
      })
      .catch((err) => {
        console.warn(err);
      })
      .then(() => {
        this._movesPending--;
        if (!this._movesPending) this._movingId = null;
      });
    return this._moveChain;
  }

  _moveByKeyboard(index, action, { fromMenu = false } = {}) {
    const item = this.items[index];
    if (!item) return;
    // a locked page still moves; its title and content stay as they are
    const title = item.title;
    return this._withMotion(
      () => {
        const before = { parent: item.parent, order: item.order };
        this.__refusedTooDeep = false;
        this.itemOp(index, action);
        const changed =
          item.parent !== before.parent || item.order !== before.order;
        let message;
        if (!changed && this.__refusedTooDeep) {
          message = this.t.tooDeep.replace("{max}", () => MAX_LEVELS);
        } else if (!changed) {
          message = {
            up: this.t.alreadyFirst,
            down: this.t.alreadyLast,
            in: this.t.nothingAbove,
            out: this.t.alreadyTop,
          }[action];
        } else if (action === "in") {
          const parent = this.items.find((i) => i.id === item.parent);
          message = this.t.indentedUnder.replace("{parent}", () =>
            parent ? parent.title : "",
          );
        } else {
          message = {
            up: this.t.movedUp,
            down: this.t.movedDown,
            out: this.t.outdented,
          }[action];
        }
        message = message.replace("{title}", () => title);
        this.announceAction(message);
        return changed
          ? { focusId: item.id, message }
          : { changed: false, focusId: item.id };
      },
      { undo: true, nudge: fromMenu },
    );
  }

  // add a page after this one, grow it in and start naming it
  _addAfterAndEdit(index) {
    if (this.isLocked(index)) {
      this._sayLocked(index);
      return;
    }
    return this._withMotion(
      () => {
        const added = [];
        this.setAttribute("stop-animation", "true");
        this.addNewItem(index, false, added);
        this.__syncUIAndDataModel();
        if (!added[0]) return false;
        this.announceAction(this.t.addedPage);
        return { focusId: added[0].id, edit: true, message: this.t.addedPage };
      },
      { undo: true, rows: true },
    );
  }

  /**
   * Add a page as the last child of the page at index, grow it in and
   * start naming it. Same item shape as addNewItem.
   */
  addChildItem(index) {
    const parent = this.items[index];
    if (!parent || this.isLocked(index)) {
      if (parent) this._sayLocked(index);
      return;
    }
    // the same cap saving keeps: a page at the last level takes no sub-page,
    // said here instead of refused by the backend on save
    if (this._atDeepestLevel(parent.id)) {
      this.announceAction(this.t.tooDeep.replace("{max}", () => MAX_LEVELS));
      return;
    }
    if (this._blockedByDeleted(parent.id)) return;
    return this._withMotion(
      () => {
        const children = this.items.filter((i) => i.parent === parent.id);
        const newItem = new JSONOutlineSchemaItem();
        newItem.parent = parent.id;
        newItem.indent = parseInt(parent.indent) + 1;
        newItem.order = children.length
          ? Math.max(...children.map((c) => Number(c.order) || 0)) + 1
          : 0;
        newItem.metadata.locked = false;
        newItem.new = true;
        newItem.title = this.t.newPage;
        newItem.contents = `<p></p>`;
        let end = this.items.indexOf(parent) + 1;
        while (
          end < this.items.length &&
          parseInt(this.items[end].indent) > parseInt(parent.indent)
        ) {
          end++;
        }
        this.items.splice(end, 0, newItem);
        if (parent.collapsed) parent.collapsed = false;
        this.setAttribute("stop-animation", "true");
        this.__syncUIAndDataModel();
        const message = this.t.addedSubpage.replace(
          "{title}",
          () => parent.title,
        );
        this.announceAction(message);
        return { focusId: newItem.id, edit: true, message };
      },
      { undo: true, rows: true },
    );
  }

  // duplicate a page (and its sub-pages) right after it
  _duplicate(index) {
    if (this.isLocked(index)) {
      this._sayLocked(index);
      return;
    }
    return this._withMotion(
      () => {
        const before = new Set(this.items.map((i) => i.id));
        this.itemOp(index, "duplicate");
        const added = this.items.filter((i) => !before.has(i.id));
        if (!added.length) return false;
        this.announceAction(this.t.itemDuplicated);
        return {
          focusId: added[0].id,
          landed: added.map((i) => i.id),
          message: this.t.itemDuplicated,
        };
      },
      { undo: true, rows: true },
    );
  }

  // mark for deletion or restore; rows only move if deleted ones hide
  _toggleDelete(index) {
    if (this.isLocked(index)) {
      this._sayLocked(index);
      return;
    }
    const item = this.items[index];
    const restoring = !!item.delete;
    const message = restoring
      ? this.t.restored.replace("{title}", () => item.title)
      : this._markedMessage(item);
    // only this page turns over: its children stay and move up on save
    const flips = [item.id];
    const gone = this.hideDelete && !restoring;
    const neighbour = gone ? this._neighbourOutside(flips) : null;
    return this._withMotion(
      () => {
        this.itemOp(index, "delete");
        this.announceAction(message);
        // a page that disappears has nowhere to highlight; focus moves
        // to the row that takes its place
        return gone
          ? { focusId: null, changed: true, message, focusOnly: neighbour }
          : { focusId: item.id, message };
      },
      { undo: true, flips, rows: this.hideDelete },
    );
  }

  /**
   * What marking one page for deletion says. Deleting a page keeps its
   * sub-pages (they move up a level on save), so when it has any, say so.
   */
  _markedMessage(item) {
    const kept = this.items.filter(
      (i) => !i.delete && parentKey(i.parent) === parentKey(item.id),
    ).length;
    if (kept === 0) {
      return this.t.markedPage.replace("{title}", () => item.title);
    }
    return (
      kept === 1
        ? this.t.markedPageKeepsSubpage
        : this.t.markedPageKeepsSubpages
    )
      .replace("{title}", () => item.title)
      .replace("{count}", () => kept);
  }

  // the visible row after (or else before) a set of rows that will go
  _neighbourOutside(ids) {
    const going = new Set(ids);
    const visible = this._visibleItems();
    const first = visible.findIndex((i) => going.has(i.id));
    if (first === -1) return null;
    const after = visible.slice(first).find((i) => !going.has(i.id));
    if (after) return after.id;
    const before = visible
      .slice(0, first)
      .reverse()
      .find((i) => !going.has(i.id));
    return before ? before.id : null;
  }

  // the toolbar delete: the selected pages turn over (or flip away)
  _deleteSelectedShown() {
    const flips = [];
    let count = 0;
    this.selectedPages.forEach((id) => {
      const index = this.items.findIndex((i) => i.id === id);
      if (index !== -1 && !this.isLocked(index)) {
        count++;
        if (!flips.includes(id)) flips.push(id);
      }
    });
    if (!count) return;
    const message =
      count === 1
        ? this._markedMessage(this.items.find((i) => i.id === flips[0]))
        : this.t.markedPages.replace("{count}", () => count);
    const keep = this.hideDelete ? null : flips[0];
    const neighbour = this.hideDelete ? this._neighbourOutside(flips) : null;
    return this._withMotion(
      () => {
        this.deleteSelected();
        this.announceAction(message);
        return keep
          ? { focusId: keep, message, landed: flips }
          : { focusId: null, changed: true, message, focusOnly: neighbour };
      },
      { undo: true, flips, rows: this.hideDelete },
    );
  }

  // the toolbar add: a new page flips in at the top and is named
  _addTop() {
    return this._withMotion(
      () => {
        const before = new Set(this.items.map((i) => i.id));
        this.addItemToTop();
        const added = this.items.find((i) => !before.has(i.id));
        if (!added) return false;
        this.announceAction(this.t.addedPage);
        return { focusId: added.id, edit: true, message: this.t.addedPage };
      },
      { undo: true, rows: true },
    );
  }

  _toggleLock(index) {
    const item = this.items[index];
    const locking = !this.isLocked(index);
    const message = (locking ? this.t.lockedPage : this.t.unlockedPage).replace(
      "{title}",
      () => item.title,
    );
    return this._withMotion(
      () => {
        this.itemOp(index, "lock");
        this.announceAction(message);
        return { focusId: item.id, message };
      },
      { undo: true, slide: false },
    );
  }

  // fold or open a page; slides for keyboard and touch, instant for mouse
  _fold(listItem) {
    const id = listItem.getAttribute("data-item-id");
    if (this._modality() === "mouse") {
      this.collapseExpand({ target: listItem });
      return;
    }
    this._withMotion(
      () => {
        this.collapseExpand({ target: listItem });
        return { focusId: id, quiet: true };
      },
      { rows: true },
    );
  }

  _onChevronClick(e) {
    e.stopPropagation();
    const listItem = e.target.closest("li[data-item-id]");
    if (listItem) this._fold(listItem);
  }

  // the add row closing a level: a page at the end of that level
  _addInGroup(parentId) {
    const siblings = this.items.filter(
      (i) => parentKey(i.parent) === parentKey(parentId),
    );
    if (siblings.length) {
      const last = siblings.reduce((a, b) =>
        Number(b.order) >= Number(a.order) ? b : a,
      );
      this._addAfterAndEdit(this.items.indexOf(last));
    } else if (parentId) {
      this.addChildItem(this.items.findIndex((i) => i.id === parentId));
    } else {
      this._addTop();
    }
  }

  // Shift+arrows grow the selection from the focused row
  _extendSelection(index, step) {
    const visible = this._visibleItems();
    const at = visible.findIndex((i) => i.id === this.items[index].id);
    const next = visible[at + step];
    if (!next) return;
    [this.items[index].id, next.id].forEach((id) => {
      if (!this.selectedPages.includes(id)) {
        this.selectedPages.push(id);
      }
    });
    this.activePage = next.id;
    this.requestUpdate();
    this.focusItem(next.id);
  }

  // typing letters jumps to the next page whose title starts with them
  _typeAhead(key, index) {
    const now = globalThis.performance
      ? globalThis.performance.now()
      : Date.now();
    this._typed =
      now - this._typedAt < 700
        ? this._typed + key.toLowerCase()
        : key.toLowerCase();
    this._typedAt = now;
    const visible = this._visibleItems();
    const at = visible.findIndex((i) => i.id === this.items[index].id);
    const from = this._typed.length === 1 ? at + 1 : at;
    for (let k = 0; k < visible.length; k++) {
      const item = visible[(from + k) % visible.length];
      if ((item.title || "").toLowerCase().startsWith(this._typed)) {
        this.focusItem(item.id);
        return;
      }
    }
  }

  // the row that takes Tab: the focused one, else the first visible
  _rovingId() {
    const visible = this._visibleItems();
    if (this._focusId && visible.some((i) => i.id === this._focusId)) {
      return this._focusId;
    }
    return visible.length ? visible[0].id : null;
  }

  _onItemFocusIn(e) {
    this.setActiveItemForActions(e);
    const li = e.target.closest("[data-item-id]");
    if (li && e.target === li) {
      this._focusId = li.getAttribute("data-item-id");
    }
  }

  focusNextItem(currentIndex) {
    const visibleItems = this._visibleItems();
    const currentVisibleIndex = visibleItems.findIndex(
      (item) => item.id === this.items[currentIndex].id,
    );
    const nextIndex = Math.min(
      currentVisibleIndex + 1,
      visibleItems.length - 1,
    );
    this.focusItem(visibleItems[nextIndex].id);
  }

  focusPreviousItem(currentIndex) {
    const visibleItems = this._visibleItems();
    const currentVisibleIndex = visibleItems.findIndex(
      (item) => item.id === this.items[currentIndex].id,
    );
    const prevIndex = Math.max(currentVisibleIndex - 1, 0);
    this.focusItem(visibleItems[prevIndex].id);
  }

  focusFirstChild(parentIndex) {
    const parentId = this.items[parentIndex].id;
    const firstChild = this.items.find((item) => item.parent === parentId);
    if (firstChild && this.getItemParentsCollapsed(firstChild) === "") {
      this.focusItem(firstChild.id);
    }
  }

  focusParent(childIndex) {
    const parentId = this.items[childIndex].parent;
    if (parentId) {
      this.focusItem(parentId);
    }
  }

  focusFirstItem() {
    const visibleItems = this._visibleItems();
    if (visibleItems.length > 0) {
      this.focusItem(visibleItems[0].id);
    }
  }

  focusLastItem() {
    const visibleItems = this._visibleItems();
    if (visibleItems.length > 0) {
      this.focusItem(visibleItems[visibleItems.length - 1].id);
    }
  }

  focusItem(itemId) {
    this._focusId = itemId;
    // Remove tabindex from all items
    const allItems = this.shadowRoot.querySelectorAll('[role="treeitem"]');
    allItems.forEach((item) => {
      item.setAttribute("tabindex", "-1");
    });

    // Set tabindex and focus on target item
    const targetItem = this.shadowRoot.querySelector(
      `[data-item-id="${itemId}"]`,
    );
    if (targetItem) {
      targetItem.setAttribute("tabindex", "0");
      targetItem.focus({ preventScroll: true });
      this._revealRow(itemId, "nearest");
    }
  }
  // Accessibility announcement helpers
  announceNavigation(message) {
    this.liveRegionText = message;
    this.requestUpdate();
    // Clear after announcement to avoid repetition
    setTimeout(() => {
      this.liveRegionText = "";
      this.requestUpdate();
    }, 1000);
  }

  announceStateChange(state) {
    this.liveRegionText = state;
    this.requestUpdate();
    // Clear after announcement
    setTimeout(() => {
      this.liveRegionText = "";
      this.requestUpdate();
    }, 1000);
  }

  announceAction(action) {
    this.liveRegionText = action;
    this.requestUpdate();
    // Clear after announcement
    setTimeout(() => {
      this.liveRegionText = "";
      this.requestUpdate();
    }, 1000);
  }

  // Helper method to scroll item into view if not visible
  scrollIntoViewIfNeeded(itemId, delay = 2000) {
    setTimeout(() => {
      const targetItem = this.shadowRoot.querySelector(
        `[data-item-id="${itemId}"]`,
      );
      if (targetItem) {
        const rect = targetItem.getBoundingClientRect();
        const viewportHeight = globalThis.innerHeight;
        const viewportWidth = globalThis.innerWidth;

        // Check if item is outside viewport
        const isOutsideViewport =
          rect.bottom < 0 ||
          rect.top > viewportHeight ||
          rect.right < 0 ||
          rect.left > viewportWidth;

        if (isOutsideViewport) {
          targetItem.scrollIntoView({
            behavior: "smooth",
            block: "center",
            inline: "nearest",
          });
        }
      }
    }, delay);
  }

  /**
   * Recursively count all descendants of an item
   */
  _countAllDescendants(itemId) {
    const directChildren = this._index
      ? this._index.children.get(itemId) || []
      : this.items.filter((i) => i.parent === itemId);
    let count = directChildren.length;

    // Recursively add counts for each child's descendants
    directChildren.forEach((child) => {
      count += this._countAllDescendants(child.id);
    });

    return count;
  }
  _targetFromPoint(clientX, clientY) {
    let elementAtPoint = null;
    if (this.shadowRoot && this.shadowRoot.elementFromPoint) {
      elementAtPoint = this.shadowRoot.elementFromPoint(clientX, clientY);
    }
    if (!elementAtPoint) {
      elementAtPoint = globalThis.document.elementFromPoint(clientX, clientY);
    }
    if (!elementAtPoint || !elementAtPoint.closest) {
      return null;
    }
    return elementAtPoint.closest("[data-item-id]");
  }

  /* ---------- pointer drag: mouse, pen and touch ----------
   * A press on a row becomes a drag once a mouse or pen moves a few
   * pixels, or once a finger rests still (or drags the grip). While
   * dragging, the row under the pointer decides the drop: its top 30%
   * places the page before it, the bottom 30% after it, the middle
   * nests it. Moving sideways changes the landing level within what the
   * neighbours allow, and an insertion line with a dot shows the result.
   */
  _onPointerDown(e) {
    if (this._drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    const path = e.composedPath ? e.composedPath() : [];
    const grip = path.some((n) => n.classList && n.classList.contains("grip"));
    if (
      !grip &&
      e.target.closest &&
      e.target.closest(
        "button, .select, simple-toolbar-button, simple-icon-button-lite, simple-context-menu, .label-edit.shown, li.add-row, li.content-child, li.content-adding-operations",
      )
    ) {
      return;
    }
    const row = e.target.closest && e.target.closest("li[data-item-id]");
    if (!row) return;
    const id = row.getAttribute("data-item-id");
    const index = this.items.findIndex((i) => i.id === id);
    // a locked page can be dragged: a lock keeps title and content only
    if (index === -1) return;
    const touch = e.pointerType === "touch";
    this._press = {
      id,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      touch,
      grip,
      holdMs: touch ? TOUCH_HOLD_MS : FOLD_HOLD_MS,
      timer: null,
    };
    if (touch && !grip) {
      // a still finger picks the row up; moving first means scrolling
      this._press.timer = setTimeout(() => {
        if (this._press && this._press.id === id) {
          this._startDrag(this._press.x, this._press.y);
        }
      }, TOUCH_HOLD_MS);
      this.requestUpdate();
    } else if (!touch && this.hasChildren(id) && !this.isCollapsed(id)) {
      // holding an open parent folds it, so it moves as one compact row
      this._press.timer = setTimeout(() => {
        if (this._press && this._press.id === id && !this._drag) {
          this.items[index].collapsed = true;
          this._press.timer = null;
          this.announceAction(
            this.t.foldedToMove.replace(
              "{title}",
              () => this.items[index].title,
            ),
          );
          this.requestUpdate();
        }
      }, FOLD_HOLD_MS);
      this.requestUpdate();
    }
  }

  _onPointerMove(e) {
    const press = this._press;
    if (this._drag) {
      if (e.pointerId !== this._drag.pointerId) return;
      e.preventDefault();
      this._dragTo(e.clientX, e.clientY);
      return;
    }
    if (!press || e.pointerId !== press.pointerId) return;
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    if (press.touch && !press.grip) {
      // the finger moved before the hold finished: it is scrolling
      if (moved > 8) {
        this._clearPress();
      }
      return;
    }
    if (moved > DRAG_THRESHOLD) {
      this._startDrag(e.clientX, e.clientY);
      if (this._drag) {
        this._dragTo(e.clientX, e.clientY);
      }
    }
  }

  _onPointerUp(e) {
    if (this._drag && e.pointerId === this._drag.pointerId) {
      this._finishDrag(true);
      // the click that follows a drag is not a click on the row
      this._suppressClick = true;
      setTimeout(() => {
        this._suppressClick = false;
      }, 0);
      return;
    }
    this._clearPress();
  }

  // a finger is on the outline, or was a moment ago
  _recentTouch() {
    return this._touchDown || Date.now() - (this._touchAt || 0) < 1000;
  }

  _onPointerCancel(e) {
    // phones cancel the pointer when their own long-press gesture kicks
    // in; a touch drag already picked up carries on from touch events
    if (this._drag && this._drag.touch && this._touchDown) {
      return;
    }
    if (this._drag && e.pointerId === this._drag.pointerId) {
      this._finishDrag(false);
      return;
    }
    if (this._press && e.pointerId === this._press.pointerId) {
      this._clearPress();
    }
  }

  _clearPress() {
    if (!this._press) return;
    clearTimeout(this._press.timer);
    this._press = null;
    this.requestUpdate();
  }

  // rows in tree order with their depth, as the drag sees them
  _dragRows() {
    return this.items.map((item) => ({
      item,
      depth: parseInt(item.indent) || 0,
    }));
  }

  _startDrag(x, y) {
    const press = this._press;
    if (!press) return;
    clearTimeout(press.timer);
    const rows = this._dragRows();
    const i = rows.findIndex((r) => r.item.id === press.id);
    if (i === -1) {
      this._press = null;
      return;
    }
    let end = i + 1;
    while (end < rows.length && rows[end].depth > rows[i].depth) end++;
    const sub = rows.slice(i, end);
    const list = this.shadowRoot.querySelector("#list");
    const indentPx =
      parseFloat(getComputedStyle(this).getPropertyValue("--hax-ui-indent")) ||
      20;
    this._drag = {
      id: press.id,
      pointerId: press.pointerId,
      touch: press.touch,
      i,
      rows,
      ids: new Set(sub.map((r) => r.item.id)),
      startX: x,
      x,
      y,
      origDepth: rows[i].depth,
      subDepth: Math.max(...sub.map((r) => r.depth)) - rows[i].depth,
      count: sub.length - 1,
      title: rows[i].item.title,
      visible: new Set(this._visibleItems().map((v) => v.id)),
      indentPx,
      scroller: this._scrollParent(),
      key: "",
    };
    this._press = null;
    this._dropTarget = null;
    if (list && list.setPointerCapture) {
      try {
        list.setPointerCapture(this._drag.pointerId);
      } catch {
        // capture is best effort; moves still reach the list
      }
    }
    this.setAttribute("data-dragging", "true");
    // if pointer capture fails, still end the drag wherever it is released
    globalThis.addEventListener("pointerup", this.__windowUp);
    globalThis.addEventListener("pointercancel", this.__windowCancel);
    const moving = this.t.movingPage.replace("{title}", () => this._drag.title);
    this._statusText = this._drag.count
      ? `${moving} ${this.t.withSubpages.replace("{count}", () => this._drag.count)}`
      : moving;
    this.announceAction(this._statusText);
    this.requestUpdate();
  }

  _dragTo(x, y) {
    const drag = this._drag;
    drag.x = x;
    drag.y = y;
    const ghost = this.shadowRoot.querySelector(".drag-ghost");
    if (ghost) {
      // above the finger on touch so it stays visible
      const dy = drag.touch ? -48 : 14;
      ghost.style.transform = `translate(${x + 14}px, ${y + dy}px)`;
    }
    this._autoScroll();
    const list = this.shadowRoot.querySelector("#list");
    const bounds = list ? list.getBoundingClientRect() : null;
    const inside =
      bounds &&
      x >= bounds.left - 40 &&
      x <= bounds.right + 40 &&
      y >= bounds.top - 16 &&
      y <= bounds.bottom + 16;
    if (!inside) {
      if (this._dropTarget || drag.key !== "outside") {
        this._dropTarget = null;
        drag.key = "outside";
        this._statusText = this.t.moveCancelled;
        this.requestUpdate();
      }
      return;
    }
    let el = null;
    const hit = this.shadowRoot.elementFromPoint
      ? this.shadowRoot.elementFromPoint(
          Math.min(Math.max(x, bounds.left + 1), bounds.right - 1),
          y,
        )
      : null;
    if (hit && hit.closest) {
      el = hit.closest("li[data-item-id], li.add-row");
    }
    // over a gap or content row: keep the last target
    if (!el) return;
    const target = this._computeDropTarget(el, x);
    const key = target
      ? [target.zone, target.targetId, target.insertIdx, target.depth].join("|")
      : "none";
    if (key === drag.key) return;
    drag.key = key;
    this._dropTarget = target;
    if (target) {
      const r = drag.rows[drag.i];
      this._statusText = `${r.item.title} → ${target.text}`;
      this.announceAction(target.text);
    }
    this.requestUpdate();
  }

  /**
   * Where the dragged page would land over row el at horizontal x.
   * Returns { zone, targetId, insertIdx, depth, group, line, text }:
   * insertIdx counts in the rows without the dragged page and its
   * sub-pages; depth is never deeper than one below the row above and
   * never shallower than the row below, so no other page changes parent.
   */
  _computeDropTarget(el, x) {
    const drag = this._drag;
    const rest = drag.rows.filter((r) => !drag.ids.has(r.item.id));
    const at = (id) => rest.findIndex((r) => r.item.id === id);
    const endIn = (i) => {
      let j = i + 1;
      while (j < rest.length && rest[j].depth > rest[i].depth) j++;
      return j;
    };
    const visiblePrev = (k) => {
      for (let j = k - 1; j >= 0; j--) {
        if (drag.visible.has(rest[j].item.id)) return rest[j];
      }
      return null;
    };
    const cap = MAX_DEPTH - drag.subDepth;
    const dx = Math.round((x - drag.startX) / drag.indentPx);
    let zone;
    let insertIdx;
    let depth;
    let target = null;
    let anchor = el;
    let edge = "top";
    if (el.classList.contains("add-row")) {
      const parentId = el.getAttribute("data-add-parent") || null;
      if (parentId && drag.ids.has(parentId)) return null;
      zone = "add";
      insertIdx = parentId ? endIn(at(parentId)) : rest.length;
      depth = parseInt(el.getAttribute("data-add-depth")) || 0;
      if (depth > cap) return null;
    } else if (drag.ids.has(el.getAttribute("data-item-id"))) {
      zone = "self";
      insertIdx = drag.i;
      anchor = this.shadowRoot.querySelector(`[data-item-id="${drag.id}"]`);
    } else {
      const ti = at(el.getAttribute("data-item-id"));
      if (ti === -1) return null;
      target = rest[ti];
      const box = el.getBoundingClientRect();
      const pct = (drag.y - box.top) / box.height;
      zone = pct < 0.3 ? "before" : pct > 0.7 ? "after" : "child";
      const lockedTarget = target.item.metadata && target.item.metadata.locked;
      if (zone === "child" && (target.depth + 1 > cap || lockedTarget)) {
        zone = pct < 0.5 ? "before" : "after";
      }
      if (zone === "child") {
        insertIdx = endIn(ti);
        depth = target.depth + 1;
      } else if (zone === "before") {
        insertIdx = ti;
      } else {
        edge = "bottom";
        const next = rest[ti + 1];
        insertIdx =
          next && next.depth > target.depth && drag.visible.has(next.item.id)
            ? ti + 1
            : endIn(ti);
      }
    }
    let min = 0;
    let max = 0;
    if (depth === undefined) {
      const prev = visiblePrev(insertIdx);
      const next = rest[insertIdx];
      max = Math.min(prev ? prev.depth + 1 : 0, cap);
      min = next ? next.depth : 0;
      depth =
        min > max ? min : Math.max(min, Math.min(max, drag.origDepth + dx));
    }
    let parent = null;
    if (depth > 0) {
      for (let j = insertIdx - 1; j >= 0; j--) {
        if (rest[j].depth === depth - 1) {
          parent = rest[j];
          break;
        }
        if (rest[j].depth < depth - 1) break;
      }
    }
    // text for the status line and screen readers
    const t = this.t;
    const title = (r) => (r ? r.item.title : "");
    let text;
    if (zone === "child") {
      text = t.dropAsChildOf.replace("{title}", () => title(target));
    } else if (zone === "before") {
      text = t.dropAbove.replace("{title}", () => title(target));
    } else if (zone === "after") {
      text = t.dropBelow.replace("{title}", () => title(target));
    } else if (zone === "add") {
      text = parent
        ? t.dropAtEndOf.replace("{title}", () => title(parent))
        : t.dropAtEndOfTop;
    } else {
      text = depth === drag.origDepth ? t.dropInPlace : t.dropLevelOnly;
    }
    if (zone !== "child" && !(zone === "self" && depth === drag.origDepth)) {
      text += `, ${
        depth
          ? t.dropLevelUnder
              .replace("{level}", () => depth + 1)
              .replace("{title}", () => title(parent))
          : t.dropTopLevel
      }`;
      if (max > min) {
        text += ` (${t.dropSideways
          .replace("{min}", () => min + 1)
          .replace("{max}", () => max + 1)})`;
      }
    }
    // the insertion line, in the coordinates of .tree-wrap
    let line = null;
    if (
      zone !== "child" &&
      !(zone === "self" && depth === drag.origDepth) &&
      anchor
    ) {
      const pad = parseFloat(getComputedStyle(anchor).paddingLeft) || 0;
      line = {
        top: anchor.offsetTop + (edge === "bottom" ? anchor.offsetHeight : 0),
        left: pad + depth * drag.indentPx + drag.indentPx / 2,
      };
    }
    return {
      zone,
      targetId: target ? target.item.id : null,
      insertIdx,
      depth,
      parentId: parent ? parent.item.id : null,
      group: `${parent ? parent.item.id : "root"}|${depth}`,
      line,
      text,
    };
  }

  _finishDrag(commit) {
    const drag = this._drag;
    if (!drag) return;
    const target = this._dropTarget;
    const list = this.shadowRoot.querySelector("#list");
    if (list && list.releasePointerCapture) {
      try {
        list.releasePointerCapture(drag.pointerId);
      } catch {
        // already released
      }
    }
    cancelAnimationFrame(this._scrollFrame);
    this._scrollFrame = null;
    this._drag = null;
    this._dropTarget = null;
    this.removeAttribute("data-dragging");
    globalThis.removeEventListener("pointerup", this.__windowUp);
    globalThis.removeEventListener("pointercancel", this.__windowCancel);
    if (
      commit &&
      target &&
      !(target.zone === "self" && target.depth === drag.origDepth)
    ) {
      this._statusText = "";
      const profile = MOTION[this._modality()];
      this._withMotion(
        () => {
          const id = this._applyDrop(drag, target);
          if (!id) return false;
          const root = this.items.find((i) => i.id === id);
          return {
            focusId: id,
            message: this.t.movedPage.replace("{title}", () => root.title),
          };
        },
        { undo: true, slide: profile.dropSlide },
      );
      return;
    }
    if (!commit || target) {
      this.announceAction(this.t.moveCancelled);
    }
    this._statusText = "";
    this.requestUpdate();
  }

  /**
   * Put the dragged page (and its sub-pages) where target says. Only the
   * dragged page changes parent; its old and new sibling groups are
   * renumbered so order stays whole numbers, and anything whose parent or
   * order changed is marked modified, as itemOp does.
   */
  _applyDrop(drag, target) {
    if (target.zone === "self" && target.depth === drag.origDepth) {
      return false;
    }
    const dragged = this.items.find((i) => i.id === drag.id);
    if (
      dragged &&
      !dragged.delete &&
      this._blockedByDeleted(target.parentId || null)
    ) {
      return false;
    }
    const moved = drag.rows.slice(drag.i, drag.i + drag.count + 1);
    const rest = drag.rows.filter((r) => !drag.ids.has(r.item.id));
    const delta = target.depth - drag.origDepth;
    const placed = moved.map((r) => ({ item: r.item, depth: r.depth + delta }));
    const arrangement = [...rest];
    arrangement.splice(target.insertIdx, 0, ...placed);
    const root = moved[0].item;
    const oldParent = parentKey(root.parent);
    const newParent = parentKey(target.parentId);
    if (oldParent !== newParent) {
      root.parent = newParent === null ? this._topLevelParent(root) : newParent;
      if (!root.new) {
        root.modified = true;
      }
    }
    // the new sibling group, in its new order
    this._renumber(
      arrangement
        .filter(
          (r) =>
            r.depth === target.depth && parentKey(r.item.parent) === newParent,
        )
        .map((r) => r.item),
    );
    if (oldParent !== newParent) {
      this._renumber(
        this.items
          .filter((i) => parentKey(i.parent) === oldParent)
          .sort((a, b) => Number(a.order) - Number(b.order)),
      );
    }
    // keep the moved page in view: open whatever now contains it
    let parentId = newParent;
    while (parentId) {
      const parent = this.items.find((i) => i.id === parentId);
      if (!parent) break;
      parent.collapsed = false;
      parentId = parent.parent;
    }
    this.announceAction(this.t.movedPage.replace("{title}", () => root.title));
    this.setAttribute("stop-animation", "true");
    this.__syncUIAndDataModel();
    return root.id;
  }

  /**
   * The parent a page gets when the user moves it to the top level: ""
   * when every other top-level page has "" (an older site keeps one form
   * in its site.json), otherwise null, the JSON Outline Schema form.
   * Pages the user did not move keep the parent they came with.
   */
  _topLevelParent(moved) {
    let legacy = false;
    for (const item of this.items) {
      if (item === moved || parentKey(item.parent) !== null) continue;
      if (item.parent !== "") return null;
      legacy = true;
    }
    return legacy ? "" : null;
  }

  // give a sibling group the orders 0, 1, 2… in the order given
  _renumber(list) {
    list.forEach((item, order) => {
      if (Number(item.order) !== order) {
        item.order = order;
        if (!item.new) {
          item.modified = true;
        }
      }
    });
  }

  // the nearest scrolling ancestor, across shadow roots
  _scrollParent() {
    // the designer itself scrolls when its host gives it a height
    let node = this;
    while (node) {
      if (node === globalThis.document) break;
      if (node.nodeType === 1) {
        const style = getComputedStyle(node);
        if (
          /(auto|scroll)/.test(style.overflowY) &&
          node.scrollHeight > node.clientHeight
        ) {
          return node;
        }
      }
      node = node.parentNode || node.host;
    }
    return (
      globalThis.document.scrollingElement ||
      globalThis.document.documentElement
    );
  }

  // the part of the scroller the tree shows in: below the toolbar and above
  // the footer while they are stuck to its edges
  _visibleTreeBox(outer) {
    let top = outer.top;
    let bottom = outer.bottom;
    const controls = this.shadowRoot.querySelector(".controls");
    const footer = this.shadowRoot.querySelector(".footer");
    if (controls) {
      const r = controls.getBoundingClientRect();
      if (r.top <= top + 1 && r.bottom > top) top = r.bottom;
    }
    if (footer && getComputedStyle(footer).position === "sticky") {
      const r = footer.getBoundingClientRect();
      if (r.bottom >= bottom - 1 && r.top < bottom) bottom = r.top;
    }
    return { top: top, bottom: bottom };
  }
  // scroll while the pointer is near the top or bottom of the scroller
  _autoScroll() {
    const drag = this._drag;
    if (!drag || this._scrollFrame) return;
    const step = () => {
      this._scrollFrame = null;
      const d = this._drag;
      if (!d || !d.scroller) return;
      const isPage =
        d.scroller === globalThis.document.scrollingElement ||
        d.scroller === globalThis.document.documentElement;
      const outer = isPage
        ? { top: 0, bottom: globalThis.innerHeight }
        : d.scroller.getBoundingClientRect();
      const box = this._visibleTreeBox(outer);
      let dy = 0;
      if (d.y < box.top + AUTOSCROLL_EDGE) {
        dy = -Math.ceil((box.top + AUTOSCROLL_EDGE - d.y) / 4);
      } else if (d.y > box.bottom - AUTOSCROLL_EDGE) {
        dy = Math.ceil((d.y - (box.bottom - AUTOSCROLL_EDGE)) / 4);
      }
      if (dy) {
        d.scroller.scrollTop += dy;
        this._scrollFrame = requestAnimationFrame(() => {
          this._scrollFrame = null;
          if (this._drag) {
            this._dragTo(this._drag.x, this._drag.y);
          }
        });
      }
    };
    step();
  }
  // properties available to the custom element for data binding
  static get properties() {
    return {
      schemaMap: { type: Object },
      haxGizmos: { type: Array },
      hideDelete: { type: Boolean },
      activeItemForActions: { type: String },
      storeTools: { type: Boolean },
      eventData: { type: Object },
      items: { type: Array },
      appReady: { type: Boolean },
      activePreview: { type: Object },
      activePreviewIndex: { type: Number },
      hideContentOps: {
        type: Boolean,
        reflect: true,
        attribute: "hide-content-ops",
      },
      /**
       * Hide the rows that add a page at the end of each level
       */
      hideAddRows: {
        type: Boolean,
        reflect: true,
        attribute: "hide-add-rows",
      },
      /**
       * Row density: compact, default or roomy
       */
      density: { type: String, reflect: true },
      /**
       * Show the keyboard shortcut line even where the designer is narrow
       * (it always shows when there is room)
       */
      showHints: { type: Boolean, reflect: true, attribute: "show-hints" },
      /**
       * The host draws the bulk actions (the site admin action bar holds
       * Delete selected), so the toolbar leaves its own out
       */
      hostActions: { type: Boolean, reflect: true, attribute: "host-actions" },
      _optionsOpen: { state: true },
      fidelity: { type: String },
      liveRegionText: { type: String },
      activePage: { type: String },
      selectedPages: { type: Array },
      /**
       * Preview how changes are shown: auto (follow the input in use),
       * mouse, keyboard or touch
       */
      motionProfile: { type: String, attribute: "motion-profile" },
      /**
       * auto (follow prefers-reduced-motion), reduce or full
       */
      reducedMotion: { type: String, attribute: "reduced-motion" },
      /**
       * Animate moves with a scoped view transition (element
       * startViewTransition) where the browser has one. Off by default: in
       * Chromium the tab can lose the transition's snapshot textures
       * ("non-existent mailbox" in the GPU process) and the renderer dies
       * mid-move, taking unsaved outline edits with it
       * (haxtheweb/issues#3305). Moves still slide (FLIP) without it.
       */
      viewTransitions: { type: Boolean, attribute: "view-transitions" },
      _focusId: { state: true },
      _statusText: { state: true },
      _vtActive: { state: true },
      _menuRowId: { state: true },
      _flashGroup: { state: true },
      _nudgeId: { state: true },
      _undo: { state: true },
      // a short visible notice in the footer, e.g. why a locked page
      // cannot be renamed (the live region says it too)
      _notice: { state: true },
    };
  }
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // a selection only ever names pages the outline holds: when the items
    // are replaced (reload after Save, Discard) a checked page that is gone
    // or renumbered drops out, so the shell never counts a page with no
    // ticked box (haxtheweb/issues#3520). Selection only, the items and
    // their save path are not touched.
    if (
      changedProperties.has("items") &&
      Array.isArray(this.selectedPages) &&
      this.selectedPages.length
    ) {
      const ids = new Set((this.items || []).map((item) => item.id));
      const kept = this.selectedPages.filter((id) => ids.has(id));
      if (kept.length !== this.selectedPages.length) {
        this.selectedPages = kept;
      }
    }
  }
  updated(changedProperties) {
    super.updated(changedProperties);
    this._watchPendingOps();
    this._watchPendingRows();
    this.dispatchEvent(
      new CustomEvent("outline-designer-rendered", {
        detail: { selected: this.selectedPages.length },
      }),
    );
    if (changedProperties.has("motionProfile")) {
      this._syncModality();
      this._hideNudge();
    }
    changedProperties.forEach((oldValue, propName) => {
      if (
        propName === "items" &&
        this[propName] &&
        this[propName].length > 0 &&
        (!oldValue || oldValue.length === 0)
      ) {
        this.__syncUIAndDataModel();
      }
      if (propName === "fidelity" && this[propName]) {
        // @todo these are just conceptual for the moment
        // need requirements / discussion with group to inform low vs high operations
        // and the names could correspond more closely with the process someone is engaged in
        switch (this[propName]) {
          case "low":
            // remove everything except pages
            // button for seeing content of page but not allowed to delve into it
            break;
          case "medium":
            // allow rendering contents, but only headings, no edit operations

            break;
          case "high":
            // allow rendering contents, as well as edit operations
            break;
        }
      }
      if (propName === "activePreview" && oldValue) {
        oldValue.classList.remove("active-preview-item");
      }
      if (propName === "activePreview" && this[propName]) {
        this[propName].classList.add("active-preview-item");
      }
    });
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this._observePadding();
    // avoid some misordering on 1st paint after making lots of things
    if (this.items) {
      setTimeout(() => {
        this.__syncUIAndDataModel();
      }, 0);
    }
    // once a touch drag has picked a row up, the finger moves the row
    // rather than scrolling the page (needs a non-passive listener)
    // touch events keep a touch drag going even after the browser has
    // cancelled the pointer for its long-press gesture
    const list = this.shadowRoot.querySelector("#list");
    if (list) {
      list.addEventListener(
        "touchstart",
        () => {
          this._touchDown = true;
          this._touchAt = Date.now();
        },
        { passive: true },
      );
      list.addEventListener(
        "touchmove",
        (e) => {
          if (!this._drag) return;
          if (e.cancelable) e.preventDefault();
          const touch = e.changedTouches[0];
          if (this._drag.touch && touch) {
            this._dragTo(touch.clientX, touch.clientY);
          }
        },
        { passive: false },
      );
      const touchEnd = (e) => {
        this._touchDown = e.touches.length > 0;
        this._touchAt = Date.now();
        if (this._drag && this._drag.touch && !this._touchDown) {
          this._finishDrag(e.type === "touchend");
          this._suppressClick = true;
          setTimeout(() => {
            this._suppressClick = false;
          }, 0);
        }
      };
      list.addEventListener("touchend", touchEnd);
      list.addEventListener("touchcancel", touchEnd);
      // no text selection or callout while a row is held or carried
      list.addEventListener("selectstart", (e) => {
        if (this._press || this._drag) e.preventDefault();
      });
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this._watchStores();
    // back in the page after being moved: watch the toolbar and footer again
    if (this.hasUpdated) {
      this._observePadding();
      this._watchPendingRows();
    }
  }

  /**
   * What the outline needs from the site and the editor. The stores outlive
   * this element, so a reaction left running keeps the whole outline (and
   * every page row in it) in memory after the dialog closes.
   */
  _watchStores() {
    this.__disposer.push(
      // so we can prepopulate the parent options menu
      autorun(() => {
        const _mobx_val_0 = toJS(store.activeId);
        Promise.resolve().then(() => {
          this.activeId = _mobx_val_0;
        });
      }),
      autorun(() => {
        const _mobx_val_0 = toJS(store.appReady);
        Promise.resolve().then(() => {
          this.appReady = _mobx_val_0;
        });
      }),
      // valid list of hax Gizmos
      autorun(() => {
        const _mobx_val_0 = toJS(HAXStore.gizmoList);
        Promise.resolve().then(() => {
          this.haxGizmos = _mobx_val_0.filter((schema) => {
            if (schema && schema.meta && schema.meta.outlineDesigner) {
              return true;
            }
            return false;
          });
        });
      }),
    );
  }

  // the sticky toolbar and footer change height as they wrap
  _observePadding() {
    if (globalThis.ResizeObserver) {
      if (!this._padObserver) {
        this._padObserver = new ResizeObserver(() => this._syncScrollPadding());
      }
      [".controls", ".footer"].forEach((sel) => {
        const el = this.shadowRoot.querySelector(sel);
        if (el) this._padObserver.observe(el);
      });
    }
    this._syncScrollPadding();
  }

  disconnectedCallback() {
    this.__disposer.forEach((dispose) => dispose());
    this.__disposer = [];
    if (this.__closeOptions) {
      globalThis.removeEventListener("pointerdown", this.__closeOptions, true);
    }
    if (this._padObserver) {
      this._padObserver.disconnect();
    }
    if (this._opsObserver) {
      this._opsObserver.disconnect();
      this._opsObserver = null;
    }
    if (this._rowsObserver) {
      this._rowsObserver.disconnect();
      this._rowsObserver = null;
    }
    if (this._drag) {
      this._finishDrag(false);
    }
    this._clearPress();
    if (super.disconnectedCallback) {
      super.disconnectedCallback();
    }
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "outline-designer";
  }

  // modifier for adding to the top of the stack
  addItemToTop() {
    this.setAttribute("stop-animation", "true");
    this.addNewItem("top");
    this.__syncUIAndDataModel();
  }

  /**
   * Return all data associated with the current tree
   * @note this makes more sense when we allow manipulation via this object and its options
   */
  async getData() {
    let eventData = this.eventData;
    eventData.items = [...this.items];
    // if we're pulling in the store to do re-parenting on the fly
    // like in the case of the import UI
    if (this.storeTools) {
      const parentId = this.shadowRoot.querySelector("#itemselector").value;
      const targetSelector =
        this.shadowRoot.querySelector("#targetselector").value;
      const target = parentId ? await store.findItemAsObject(parentId) : null;
      eventData.items = placeImportedPages(
        eventData.items,
        target,
        targetSelector,
        (id) => {
          const page = toJS(store.findItem(id));
          return page && page.slug ? page.slug : "";
        },
      );
    }
    return eventData;
  }

  isLocked(index) {
    if (
      index !== false &&
      this.items[index] &&
      this.items[index].metadata &&
      this.items[index].metadata.locked
    ) {
      return true;
    }
    return false;
  }
  // add a new page or duplicate
  addNewItem(targetItemIndex, duplicate = false, newItems = []) {
    let orderAddon = 1;
    if (targetItemIndex === "top") {
      targetItemIndex = 0;
      orderAddon = -1;
    }
    let item = {
      indent: 0,
      parent: null,
      order: 0,
    };
    // edge case, new outline with nothing in it or traget is invalid
    if (this.items && this.items.length > 0 && this.items[targetItemIndex]) {
      item = this.items[targetItemIndex];
    }
    // a new page never goes inside a page marked for deletion
    if (orderAddon === 1 && this._blockedByDeleted(item.parent)) {
      return;
    }
    let newItem = new JSONOutlineSchemaItem();
    const atTop = orderAddon === -1;
    // at the top the new page takes the first page's place and its siblings
    // move down one, the same way a page added after another makes room. An
    // order below the first (-1) was renumbered by the next unrelated save
    // and reported as a move nobody made (haxtheweb/issues#3508)
    newItem.order = atTop ? Number(item.order) || 0 : item.order + orderAddon;
    newItem.parent = item.parent;
    newItem.indent = item.indent;
    // make room after the target: the backend breaks order ties by putting
    // new pages last, so a new page sharing the next sibling's order would
    // save one place lower than it shows
    if (this.items) {
      this.items.forEach((sibling) => {
        if (
          (atTop || sibling !== item) &&
          parentKey(sibling.parent) === parentKey(newItem.parent) &&
          Number(sibling.order) >= newItem.order
        ) {
          sibling.order = Number(sibling.order) + 1;
          if (!sibling.new) {
            sibling.modified = true;
          }
        }
      });
    }
    // slug and location NOT set because backend will fill these in
    newItem.metadata.locked = false;
    newItem.new = true;
    if (duplicate) {
      newItem.title = this._copyTitle(item);
      newItem.contents = item.contents;
      // reference to what called for this to be created
      newItem.duplicate = item.id;
      this._keepVisibility(item, newItem);
    } else {
      // the label the add buttons use, not the schema's "New item"
      newItem.title = this.t.newPage;
      newItem.contents = `<p></p>`;
    }
    newItems.push(newItem);
    // if we were told to duplicate and we have kids, do the whole tree
    if (
      this.items &&
      this.items.length > 0 &&
      this.items[targetItemIndex] &&
      this.hasChildren(this.items[targetItemIndex].id) &&
      duplicate
    ) {
      // map old id to new one
      let map = {};
      map[this.items[targetItemIndex].id] = newItem.id;
      newItems = this.recurseCopyChildren(
        this.items[targetItemIndex].id,
        map,
        newItems,
      );
    }
    // splice back into the items array just below where we issued the split
    if (this.items && this.items.length > 0) {
      newItems.forEach((spItem, spIndex) =>
        this.items.splice(targetItemIndex + spIndex + 1, 0, spItem),
      );
    } else {
      newItems.forEach((spItem) => this.items.push(spItem));
    }
  }

  /** The name of a page's copy, the same as the editor's Duplicate gives it */
  _copyTitle(item) {
    return this.t.titleCopy.replace("{title}", () => item.title);
  }

  /**
   * A copy of an unpublished page, or of one kept out of the menu, starts
   * out the same way, so a draft never goes live by being duplicated
   * (haxtheweb/issues#3596)
   */
  _keepVisibility(source, copy) {
    if (source.metadata?.published === false) {
      copy.metadata.published = false;
    }
    if (source.metadata?.hideInMenu === true) {
      copy.metadata.hideInMenu = true;
    }
  }

  recurseCopyChildren(itemId, map, newItems) {
    // deep copy
    let children = this.items.filter((item) => item.parent == itemId);
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      let newItem = new JSONOutlineSchemaItem();
      newItem.order = child.order;
      // map old parentID to new one
      newItem.parent = map[child.parent];
      newItem.indent = child.indent;
      // slug and location NOT set because backend will fill these in
      newItem.metadata.locked = false;
      newItem.new = true;
      newItem.title = this._copyTitle(child);
      newItem.contents = child.contents;
      // maintain collapsed state for clarity in larger structures
      newItem.collapsed = child.collapsed;
      // store a reference to where this came from
      newItem.duplicate = children[i].id;
      this._keepVisibility(child, newItem);
      // map old id to new one
      map[children[i].id] = newItem.id;
      newItems.push(newItem);
      if (this.hasChildren(children[i].id)) {
        this.recurseCopyChildren(children[i].id, map, newItems);
      }
    }
    return newItems;
  }
  // apply an action recursively to children of children
  recurseAction(itemId, action, value = true) {
    let children = this.items.filter((item) => item.parent == itemId);
    for (let i = 0; i < children.length; i++) {
      this.items.map((item, index) => {
        if (item.id === children[i].id) {
          switch (action) {
            case "delete":
              this.items[index].delete = value;
              break;
            case "lock":
              if (this.items[index].metadata.locked !== value) {
                this.items[index].metadata.locked = value;
                if (!this.items[index].new) {
                  this.items[index].modified = true;
                }
              }
              break;
          }
        }
      });
      if (this.hasChildren(children[i].id)) {
        this.recurseAction(children[i].id, action, value);
      }
    }
    return true;
  }

  // operations that can be clicked individually per item
  itemOp(index, action) {
    if (index !== false && this.items[index] && action) {
      // a locked page refuses every action but moving and unlocking
      if (
        !this.items[index].metadata.locked ||
        ["up", "down", "in", "out"].includes(action)
      ) {
        switch (action) {
          // @note this will force reload which is not ideal but not that big a deal
          case "goto": {
            let href = this.items[index].slug || this.items[index].location;
            const navigationRequested = this.dispatchEvent(
              new CustomEvent("outline-designer-request-navigate", {
                bubbles: true,
                composed: true,
                cancelable: true,
                detail: {
                  href: href,
                  item: this.items[index],
                },
              }),
            );
            if (!navigationRequested) {
              break;
            }
            this.dispatchEvent(
              new CustomEvent("simple-modal-hide", {
                bubbles: true,
                cancelable: true,
                detail: {},
              }),
            );
            // security (JS-URL): a slug is author data; only http(s)
            // navigation, never javascript: or data:
            globalThis.location.href = safeNavigateHref(href);
            break;
          }
          case "lock":
            this.items[index].metadata.locked = true;
            // a lock is a change to save: without this the Structure dialog
            // finds nothing to send (haxtheweb/issues#3466)
            if (!this.items[index].new) {
              this.items[index].modified = true;
            }
            if (this.hasChildren(this.items[index].id)) {
              this.recurseAction(
                this.items[index].id,
                action,
                this.items[index].metadata.locked,
              );
            }
            break;
          case "delete":
            if (this.items[index].delete) {
              // restoring a page restores only that page; one left inside a
              // page still marked for deletion moves up a level on save
              this.items[index].delete = false;
            } else {
              // only the page itself: saving moves its children up one
              // level, into its place (haxtheweb/issues#3466)
              this.items[index].delete = true;
            }
            break;
          case "add":
            this.setAttribute("stop-animation", "true");
            this.addNewItem(index);
            break;
          case "duplicate":
            this.setAttribute("stop-animation", "true");
            this.addNewItem(index, true);
            break;
          case "in": {
            // become the last child of the sibling just above (the
            // nearest earlier item with the same parent); rows between
            // the two are that sibling's own descendants
            const item = this.items[index];
            let sibling = null;
            for (let i = index - 1; i >= 0; i--) {
              if (this.items[i].id === item.parent) {
                break;
              }
              if (parentKey(this.items[i].parent) === parentKey(item.parent)) {
                sibling = this.items[i];
                break;
              }
            }
            if (sibling && !item.delete && this._blockedByDeleted(sibling.id)) {
              sibling = null;
            }
            if (sibling && this._tooDeepUnder(sibling.id, item.id)) {
              this.__refusedTooDeep = true;
              sibling = null;
            }
            if (sibling) {
              const children = this.items.filter(
                (i) => i.parent === sibling.id,
              );
              item.parent = sibling.id;
              item.order = children.length
                ? Math.max(...children.map((c) => Number(c.order) || 0)) + 1
                : 0;
              item.indent = parseInt(sibling.indent) + 1;
              // open it only if it was folded, so an open parent's saved
              // data is not touched
              if (sibling.collapsed) sibling.collapsed = false;
              if (!item.new) {
                item.modified = true;
              }
            }
            break;
          }
          case "out":
            if (parentKey(this.items[index].parent) !== null) {
              // move just after parent and take on it's parent
              let sibling = this.items.find(
                (item) => this.items[index].parent === item.id,
              );
              this.items[index].parent =
                parentKey(sibling.parent) === null
                  ? this._topLevelParent(this.items[index])
                  : sibling.parent;
              this.items[index].indent = parseInt(sibling.indent);
              if (!this.items[index].new) {
                this.items[index].modified = true;
              }
              // land right after the old parent, renumbering that group so
              // it doesn't share an order with the parent's next sibling
              this.items[index].order = Number(sibling.order) + 0.5;
              this._renumber(
                this.items
                  .filter(
                    (item) =>
                      parentKey(item.parent) ===
                      parentKey(this.items[index].parent),
                  )
                  .sort((a, b) => Number(a.order) - Number(b.order)),
              );
            }
            break;
          case "up":
          case "down": {
            this.setAttribute("stop-animation", "true");
            // thing in question
            let element = this.items[index];
            // find siblings of the current one by finding same parent
            let siblings = [];
            this.items.map((thing) => {
              if (parentKey(thing.parent) === parentKey(element.parent)) {
                siblings.push(thing);
              }
            });
            // sort order at this level
            siblings.sort((a, b) => {
              if (a.order < b.order) {
                return -1;
              } else if (a.order > b.order) {
                return 1;
              }
              return 0;
            });
            let swapSibling = null;
            // find item just before us; can't use find bc its active 1 only
            // or just after us
            siblings.map((thing, i) => {
              if (action === "up" && i > 0 && thing.id === element.id) {
                swapSibling = siblings[i - 1];
              } else if (
                action === "down" &&
                i < siblings.length - 1 &&
                thing.id === element.id
              ) {
                swapSibling = siblings[i + 1];
              }
            });
            // ensure we found something
            if (swapSibling) {
              // store this before we overwrite it
              const swapOrder = parseInt(swapSibling.order + ".0");
              const elOrder = parseInt(element.order + ".0");
              this.items.map((thing, i) => {
                if (thing.id === swapSibling.id) {
                  this.items[i].order = elOrder;
                  if (!this.items[i].new) {
                    this.items[i].modified = true;
                  }
                } else if (thing.id === element.id) {
                  this.items[i].order = swapOrder;
                  if (!this.items[i].new) {
                    this.items[i].modified = true;
                  }
                }
              });
              // Scroll moved item into view after a delay if it's outside viewport
              this.scrollIntoViewIfNeeded(element.id);
            }
            break;
          }
        }
        // has to be on its own bc we block ALL actions if we are locked
      } else if (action === "lock") {
        this.items[index].metadata.locked = false;
        if (!this.items[index].new) {
          this.items[index].modified = true;
        }
        if (this.hasChildren(this.items[index].id)) {
          this.recurseAction(
            this.items[index].id,
            action,
            this.items[index].metadata.locked,
          );
        }
      }
      this.__syncUIAndDataModel();
    }
  }
  // this forces the indent value for how far in to render
  // to be accurate based on parent depth. If you have
  // 4 ancestors above you you are at the 4th level
  // as we start at 0.
  // @note this exists because of the concept of depth being
  // different from the actual rendered hierarchy but we've
  // never actually used this ability
  _recurseUpdateIndent(topItem = { id: null }, incr = 0) {
    // the same walk with each page's children looked up. Only depths change
    // here, so the lookup holds throughout (haxtheweb/issues#3261)
    const index = topItem.id === null ? this._indexItems() : null;
    if (index) {
      const walk = (parent, depth) => {
        (index.children.get(parent) || []).forEach((item) => {
          if (Number(item.indent) !== depth) {
            item.indent = depth;
          }
          walk(item.id, depth + 1);
        });
      };
      walk(null, incr);
      return;
    }
    this.items.map((item, deepIndex) => {
      if (
        topItem.id === null
          ? parentKey(item.parent) === null
          : item.parent == topItem.id
      ) {
        // only a wrong depth is rewritten, so a page the user did not
        // move is saved exactly as it came
        if (Number(this.items[deepIndex].indent) !== incr) {
          this.items[deepIndex].indent = incr;
        }
        this._recurseUpdateIndent(this.items[deepIndex], incr + 1);
      }
    });
  }
  // force item's schema to be ordered correctly
  // this takes the current data and completely rebuilds it
  // by faking a HTML data structure and then flattening it again
  // this also forces the linear and order property of items to be accurate
  _schemaOrderUpdate() {
    // fake a schema so we can force an order update to JOS format
    // this way the above will ALWAYS order correctly if the data model change is accurate
    let site = new JsonOutlineSchema();
    // Normalize parent values so itemsToNodes correctly identifies top-level items
    // when the backend omits parent or sends "" instead of null
    let normalizedItems = this.items.map((item) => {
      let normalized = { ...item };
      normalized.parent = parentKey(normalized.parent);
      return normalized;
    });
    // we already have our items, pass them in
    let nodes = site.itemsToNodes(normalizedItems);
    // smash outline into flat to get the correct order
    let correctOrder = site.nodesToItems(nodes);
    let newItems = [];
    // IDs may be converted to strings during DOM round-trip;
    // compare as strings to avoid losing items on mismatch. The first page
    // with an id answers for it
    const byId = new Map();
    this.items.forEach((element) => {
      if (!byId.has(String(element.id))) {
        byId.set(String(element.id), element);
      }
    });
    // build a new array in the correct order by pushing the old items around
    // delete "children" key as we deal in JOS only here
    for (let key in correctOrder) {
      let newItem = byId.get(String(correctOrder[key].id));
      if (newItem) {
        delete newItem.children;
        newItems.push(newItem);
      }
    }
    // Only replace items if the round-trip successfully matched them.
    // If newItems is empty (e.g., structural mismatch), preserve the original
    // array so the UI doesn't go blank.
    if (newItems.length > 0) {
      this.items = newItems;
    }
  }
}
globalThis.customElements.define(OutlineDesigner.tag, OutlineDesigner);
