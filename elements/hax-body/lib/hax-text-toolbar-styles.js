/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The block bar with the text toolbar in it, and the selection bubble
 * (#topcontextmenu and #textcontextmenu; a second text toolbar in the same
 * root has the class hax-text-toolbar). hax-body draws them over the page;
 * hax-text-editor-toolbar-preview draws the same ones in Site Settings.
 */
import { css } from "lit";

export const HaxTextToolbarStyles = [
  css`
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
    #topcontextmenu[more-open]
      :is(#textcontextmenu, .hax-text-toolbar)[bubble-mode] {
      border-left: 1px solid var(--hax-ui-line);
      padding-left: 2px;
      margin-left: 2px;
    }
    #topcontextmenu:not([more-open])
      :is(#textcontextmenu, .hax-text-toolbar)[bubble-mode]
      > :not(.hax-selection-bubble) {
      display: none !important;
    }
    #topcontextmenu:not([more-open])
      :is(#textcontextmenu, .hax-text-toolbar)[bubble-mode] {
      width: 0;
      min-width: 0;
      padding: 0;
      border: 0;
      overflow: visible;
    }
    /* the novice bar: the text tools are a second row, as wide as the wider
       of the two. As a wrapped row the bar would be as wide as both together
       and run off the screen */
    #topcontextmenu:has(
      > :is(#textcontextmenu, .hax-text-toolbar):not([bubble-mode])
    ) {
      flex-direction: column;
      flex-wrap: nowrap;
      align-items: stretch;
    }
    #topcontextmenu
      > :is(#textcontextmenu, .hax-text-toolbar):not([bubble-mode]) {
      width: auto;
      margin-top: 2px;
      border: 0;
      border-top: 1px solid var(--hax-ui-line);
      padding-top: 2px;
    }
    /* rows of buttons that wrap on a phone */
    :is(#textcontextmenu, .hax-text-toolbar):not([bubble-mode])::part(buttons) {
      height: auto;
    }
    /* the block bar's divider, between groups that have a button showing */
    :is(#textcontextmenu, .hax-text-toolbar):not([bubble-mode])
      > .group
      + .group:has(> :not([style*="display: none"])) {
      border-inline-start: 1px solid var(--hax-ui-line);
      margin-inline-start: 2px;
      padding-inline-start: 2px;
    }
    /* inline formatting bubble: lives in the text toolbar so its
       buttons keep the toolbar's range and commands, but floats by the
       selected text with a tip pointing at it */
    :is(#textcontextmenu, .hax-text-toolbar) > .hax-selection-bubble {
      display: none;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-open] {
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
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-open]::before,
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-open]::after {
      content: "";
      position: absolute;
      left: var(--hax-selection-bubble-tip-x, 50%);
      width: 0;
      height: 0;
      border-style: solid;
      border-color: transparent;
      pointer-events: none;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-open]::before {
      margin-left: -9px;
      border-width: 9px;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-open]::after {
      margin-left: -8px;
      border-width: 8px;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-tip="up"]::before {
      bottom: 100%;
      border-bottom-color: var(--hax-ui-line-strong);
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-tip="up"]::after {
      bottom: 100%;
      border-bottom-color: var(--hax-ui-surface);
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-tip="down"]::before {
      top: 100%;
      border-top-color: var(--hax-ui-line-strong);
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-tip="down"]::after {
      top: 100%;
      border-top-color: var(--hax-ui-surface);
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble
      > .hax-selection-more {
      display: none;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-more]
      > .hax-selection-more {
      display: flex;
      border-left: 1px solid var(--hax-ui-line);
      padding-left: 1px;
    }
    /* the extra formats slide out from the toggle one after another,
       so it is clear what was added */
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-more]
      > .hax-selection-more
      > * {
      animation: hax-selection-more-in 180ms var(--hax-ui-easing-move) both;
      animation-delay: calc(var(--hax-more-i, 0) * 18ms);
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      .hax-selection-more-toggle::part(icon) {
      transition: transform var(--hax-ui-duration-move)
        var(--hax-ui-easing-move);
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-more]
      .hax-selection-more-toggle::part(icon) {
      transform: rotate(180deg);
    }
    /* the bubble and the insert-at-cursor tools use the block bar's
       buttons: 16px icons in 32px buttons, no borders, the same hover,
       pressed and disabled states */
    :is(#textcontextmenu, .hax-text-toolbar)[hidden] {
      display: none;
    }
    :is(#textcontextmenu, .hax-text-toolbar)[bubble-mode] {
      border: 0;
      outline: 0;
      background-color: transparent;
    }
    :is(#textcontextmenu, .hax-text-toolbar):not([bubble-mode]) {
      outline: 0;
      background-color: transparent;
    }
    :is(#textcontextmenu, .hax-text-toolbar):not([bubble-mode]) > .group,
    :is(#textcontextmenu, .hax-text-toolbar)[bubble-mode] > .group {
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
    :is(#textcontextmenu, .hax-text-toolbar):not([bubble-mode]) > .group .group,
    :is(#textcontextmenu, .hax-text-toolbar)[bubble-mode] > .group .group {
      border: 0;
      gap: 0;
      height: auto;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-open] {
      pointer-events: auto;
    }
    /* link field and link card take the bubble's place */
    :is(#textcontextmenu, .hax-text-toolbar)
      > .hax-selection-bubble[data-mode]
      > :not(.hax-link-form):not(.hax-link-card) {
      display: none !important;
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-form,
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-card {
      display: flex;
      align-items: center;
      gap: 2px;
      padding-left: 6px;
      font-family: var(--hax-ui-admin-font-family);
      font-size: var(--hax-ui-admin-font-size);
    }
    /* on a phone a long address and Link options take two rows */
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-card {
      flex-wrap: wrap;
      max-width: calc(100vw - 24px);
      box-sizing: border-box;
    }
    /* the address row, then Open in new window on its own row */
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-form {
      display: grid;
      grid-template-columns: auto 1fr auto auto;
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-form .hax-link-target {
      grid-column: 1 / -1;
      min-height: var(--hax-ui-row-height);
      padding: 0 var(--hax-ui-gap);
      border-color: transparent;
      background-color: transparent;
    }
    /* the box, then its words */
    :is(#textcontextmenu, .hax-text-toolbar)
      .hax-link-target::part(field-main) {
      justify-content: flex-start;
      align-items: center;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      .hax-link-target::part(field-main-inner) {
      order: -1;
      flex: 0 0 auto;
      width: auto;
      margin-inline-end: var(--hax-ui-gap-md);
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-new-window {
      display: inline-flex;
      padding: 0 6px;
      color: var(--hax-ui-text-muted);
      --simple-icon-width: var(--hax-ui-icon);
      --simple-icon-height: var(--hax-ui-icon);
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-form > simple-icon-lite {
      --simple-icon-width: var(--hax-ui-icon);
      --simple-icon-height: var(--hax-ui-icon);
      color: var(--hax-ui-color-faded);
      margin-right: 2px;
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-form input {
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
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-form input:focus {
      outline: var(--hax-ui-focus-width, 2px) solid var(--hax-ui-focus);
      outline-offset: -1px;
      border-color: transparent;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      .hax-link-form
      input[aria-invalid="true"] {
      border-color: var(--hax-ui-danger);
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-card a {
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
    :is(#textcontextmenu, .hax-text-toolbar) .hax-link-card a:hover {
      background-color: var(--hax-ui-hover);
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-bubble-btn {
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
    :is(#textcontextmenu, .hax-text-toolbar) .hax-bubble-btn.labeled {
      gap: 6px;
      font: inherit;
      white-space: nowrap;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      .hax-bubble-btn:hover:not(:disabled) {
      background-color: var(--hax-ui-hover);
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-bubble-btn:disabled {
      color: var(--hax-ui-disabled-color);
      cursor: default;
    }
    :is(#textcontextmenu, .hax-text-toolbar)
      .hax-bubble-btn.apply:not(:disabled) {
      color: var(--hax-ui-accent-strong);
    }
    :is(#textcontextmenu, .hax-text-toolbar) .hax-bubble-btn:focus-visible {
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
      :is(#textcontextmenu, .hax-text-toolbar)
        > .hax-selection-bubble[data-open],
      :is(#textcontextmenu, .hax-text-toolbar)
        > .hax-selection-bubble
        > .hax-selection-more
        > *,
      :is(#textcontextmenu, .hax-text-toolbar)
        .hax-selection-more-toggle::part(icon) {
        animation: none;
        transition: none;
      }
    }
  `,
];
