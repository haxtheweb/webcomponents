/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Shared styles for the Reports (Insights) container and its section
 * screens, on the HAX UI admin layer (HaxUiAdminTokens / Primitives).
 * Sections import InsightsStyles so tiles, tables, pills and lists look the
 * same on every tab. See haxtheweb/issues#3180.
 */
import { css } from "lit";
import {
  HaxUiAdminTokens,
  HaxUiAdminPrimitives,
  HaxUiAdminControls,
} from "@haxtheweb/hax-body/lib/hax-ui-styles.js";

export const InsightsStyles = [
  ...HaxUiAdminTokens,
  ...HaxUiAdminPrimitives,
  ...HaxUiAdminControls,
  css`
    :host {
      display: block;
      font-family: var(--hax-ui-admin-font-family);
      font-size: var(--hax-ui-admin-font-size);
      color: var(--hax-ui-text);
      /* older names the section screens still read; the values are the
         HAX UI warning tokens */
      --insights-warning: var(--hax-ui-warning);
      --insights-warning-soft: var(--hax-ui-warning-soft);
      --insights-row: var(--hax-ui-row-height);
      --insights-gap: var(--hax-ui-gap-lg);
      container: insights-screen / inline-size;
    }
    :host([density="compact"]) {
      --insights-row: var(--hax-ui-row-height-compact);
      --insights-gap: var(--hax-ui-gap-md);
    }
    :host([density="roomy"]) {
      --insights-row: var(--hax-ui-row-height-roomy);
      --insights-gap: var(--ddd-spacing-4, 16px);
    }
    *,
    *::before,
    *::after {
      box-sizing: border-box;
    }
    button,
    input,
    select {
      font-family: inherit;
      font-size: inherit;
      color: inherit;
    }
    button:focus-visible,
    a:focus-visible,
    input:focus-visible,
    select:focus-visible {
      outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
      outline-offset: 2px;
    }
    a {
      color: var(--hax-ui-accent);
    }
    .num,
    td.num,
    th.num {
      font-variant-numeric: tabular-nums;
      text-align: right;
    }

    /* section layout */
    .sec {
      display: flex;
      flex-direction: column;
      gap: var(--ddd-spacing-5, 20px);
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--ddd-spacing-5, 20px);
    }
    @media (max-width: 900px) {
      .grid-2 {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    h3.block {
      display: flex;
      align-items: center;
      gap: var(--hax-ui-gap-md);
      margin: 0 0 var(--hax-ui-gap-md);
      font-size: var(--hax-ui-admin-font-size);
      font-weight: var(--ddd-font-weight-bold, 700);
    }
    h3.block .hint {
      font-weight: var(--ddd-font-weight-regular, 400);
      color: var(--hax-ui-text-muted);
      font-size: var(--hax-ui-admin-font-size-xs);
    }
    p.help {
      margin: 0 0 var(--hax-ui-gap-md);
      color: var(--hax-ui-text-muted);
      font-size: var(--hax-ui-admin-font-size-xs);
    }

    /* KPI tiles: a row of numbers that matter on this tab */
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: var(--hax-ui-gap-lg);
    }
    .kpi {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: var(--hax-ui-gap-lg);
      border: 1px solid var(--hax-ui-line);
      border-radius: var(--hax-ui-radius-lg);
      min-width: 0;
    }
    .kpi .v {
      font-size: var(--hax-ui-admin-font-size-xl);
      font-weight: var(--ddd-font-weight-bold, 700);
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
    }
    .kpi .l {
      font-size: var(--hax-ui-admin-font-size-xs);
      color: var(--hax-ui-text-muted);
    }
    .kpi[data-tone="danger"] .v {
      color: var(--hax-ui-danger);
    }
    .kpi[data-tone="warning"] .v {
      color: var(--hax-ui-warning);
    }
    .kpi[data-tone="soon"] {
      border-style: dashed;
    }
    .kpi[data-tone="soon"] .v {
      color: var(--hax-ui-text-muted);
    }

    /* tables */
    .tbl-wrap {
      overflow-x: auto;
      border: 1px solid var(--hax-ui-line);
      border-radius: var(--hax-ui-radius);
    }
    /* a table wider than the screen scrolls sideways: its wrap takes focus
       so the arrow keys can scroll it */
    .tbl-wrap:focus-visible {
      outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
      outline-offset: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: var(--hax-ui-admin-font-size-xs);
    }
    th {
      position: sticky;
      top: 0;
      z-index: 1;
      text-align: left;
      font-weight: var(--ddd-font-weight-bold, 700);
      color: var(--hax-ui-text-muted);
      padding: var(--hax-ui-gap) var(--hax-ui-gap-md);
      background-color: var(--hax-ui-surface);
      border-bottom: 1px solid var(--hax-ui-line-strong);
      white-space: nowrap;
    }
    td {
      height: var(--insights-row);
      padding: 0 var(--hax-ui-gap-md);
      border-bottom: 1px solid var(--hax-ui-line);
      vertical-align: middle;
    }
    tbody tr:hover {
      background-color: var(--hax-ui-hover);
    }
    tbody tr:last-child td {
      border-bottom: 0;
    }

    /* finding lists: one row per issue, severity first */
    .findings {
      list-style: none;
      margin: 0;
      padding: 0;
      border: 1px solid var(--hax-ui-line);
      border-radius: var(--hax-ui-radius);
    }
    .findings li {
      display: flex;
      align-items: center;
      gap: var(--hax-ui-gap-md);
      min-height: var(--insights-row);
      padding: var(--hax-ui-gap) var(--hax-ui-gap-md);
      border-bottom: 1px solid var(--hax-ui-line);
    }
    .findings li:last-child {
      border-bottom: 0;
    }
    .findings .t {
      flex: 1;
      min-width: 0;
    }
    .findings .d {
      display: block;
      color: var(--hax-ui-text-muted);
      font-size: var(--hax-ui-admin-font-size-xs);
    }

    /* horizontal bars for distributions */
    .bars {
      display: flex;
      flex-direction: column;
      gap: var(--hax-ui-gap);
    }
    .bar {
      display: grid;
      grid-template-columns: minmax(80px, 30%) 1fr 48px;
      align-items: center;
      gap: var(--hax-ui-gap-md);
      font-size: var(--hax-ui-admin-font-size-xs);
    }
    .bar .track {
      height: 10px;
      border-radius: 5px;
      background-color: var(--hax-ui-hover);
      overflow: hidden;
    }
    .bar .fill {
      display: block;
      height: 100%;
      background-color: var(--hax-ui-accent);
    }
    .bar .fill[data-tone="danger"] {
      background-color: var(--hax-ui-danger);
    }
    .bar .fill[data-tone="warning"] {
      background-color: var(--hax-ui-warning);
    }

    /* small buttons inside screens (Open page, Coming soon controls) */
    .sbtn {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: var(--hax-ui-gap);
      /* never under the 24px target, even in compact rows (WCAG 2.5.8) */
      height: max(var(--hax-ui-target, 24px), calc(var(--insights-row) - 6px));
      padding: 0 var(--hax-ui-gap-md);
      border: 1px solid var(--hax-ui-line-strong);
      border-radius: var(--hax-ui-radius);
      font-size: var(--hax-ui-admin-font-size-xs);
      white-space: nowrap;
    }
    .sbtn:hover {
      background-color: var(--hax-ui-hover);
    }
    /* held down: the same pressed look as .hax-ui-btn */
    .sbtn:active:not([disabled], [aria-disabled="true"]) {
      transform: translateY(1px);
      box-shadow: inset 0 0 0 999px var(--hax-ui-pressed);
    }
    /* the action that saves, and the one that throws work away: the same
       signifiers as .hax-ui-btn.primary and .hax-ui-btn.danger (fill and
       bold; danger color, trash icon and the hatch behind the icon) */
    .sbtn.primary {
      font-weight: var(--ddd-font-weight-bold, 700);
      color: var(--hax-ui-on-primary);
      background-color: var(--hax-ui-primary);
      border-color: var(--hax-ui-primary);
    }
    .sbtn.primary:hover {
      background-color: var(--hax-ui-primary-hover);
      box-shadow: 0 0 0 3px
        color-mix(in srgb, var(--hax-ui-primary) 35%, transparent);
    }
    .sbtn.danger {
      color: var(--hax-ui-danger);
      border-color: var(--hax-ui-danger);
      background-image: var(--hax-ui-danger-hatch);
      background-repeat: no-repeat;
      background-position: left center;
      background-size: calc(
          var(--hax-ui-gap-md) + var(--hax-ui-icon) + var(--hax-ui-gap) / 2
        )
        100%;
      --simple-icon-width: var(--hax-ui-icon);
      --simple-icon-height: var(--hax-ui-icon);
    }
    .sbtn.danger:dir(rtl) {
      background-position: right center;
    }
    .sbtn[disabled],
    .sbtn[aria-disabled="true"],
    .sbtn[disabled]:hover,
    .sbtn[aria-disabled="true"]:hover {
      cursor: default;
      font-weight: inherit;
      color: var(--hax-ui-text-muted);
      border-color: var(--hax-ui-line-strong);
      border-style: dashed;
      background-color: transparent;
      background-image: none;
      box-shadow: none;
    }
    .soon-panel {
      padding: var(--hax-ui-gap-lg);
      border: 1px dashed var(--hax-ui-line-strong);
      border-radius: var(--hax-ui-radius);
      color: var(--hax-ui-text-muted);
      font-size: var(--hax-ui-admin-font-size-xs);
    }
    /* empty states are the shared .hax-ui-empty, tighter in a section */
    .hax-ui-empty.empty {
      padding: var(--ddd-spacing-4, 16px);
      border-radius: var(--hax-ui-radius);
    }
    /* narrow (a phone): tiles two to a row, one column of blocks */
    @container insights-screen (max-width: 560px) {
      .sec {
        gap: var(--ddd-spacing-4, 16px);
      }
      .grid-2 {
        grid-template-columns: minmax(0, 1fr);
      }
      .kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--hax-ui-gap-md);
      }
      .kpi {
        padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
      }
      .kpi .v {
        font-size: var(--hax-ui-admin-font-size-lg);
      }
      .bar {
        grid-template-columns: minmax(64px, 34%) 1fr 40px;
        gap: var(--hax-ui-gap);
      }
      h3.block {
        flex-wrap: wrap;
        row-gap: 2px;
      }
      /* a finding's words get the row; its button drops below, right */
      .findings li {
        flex-wrap: wrap;
        row-gap: var(--hax-ui-gap);
      }
      .findings .t {
        flex: 1 1 calc(100% - 96px);
      }
      .findings li > .sbtn {
        margin-left: auto;
      }
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
  `,
];
