/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, supportsAdoptingStyleSheets } from "lit";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";

/**
 * The page-break editing band: styles, template and helpers that only matter
 * while HAX is in edit mode. page-break imports this module on demand the
 * first time it is edited (data-hax-ray / editModeChanged) so visitors never
 * download it. Everything renders inside the page-break shadow root and
 * calls back into the page-break host, so the DOM, classes, events and
 * i18n strings are the same as when this lived in page-break.js.
 */

/**
 * Styles for the editing band; adopted into the page-break shadow root
 * after its own static styles the first time the band is loaded
 */
export const PageBreakBandStyles = css`
  :host {
    /* band palette; light-dark() follows the editor color-scheme */
    --page-break-ink: light-dark(
      var(--ddd-theme-default-slateGray),
      var(--ddd-theme-default-slateLight)
    );
    --page-break-head: light-dark(
      var(--ddd-theme-default-nittanyNavy),
      var(--ddd-theme-default-white)
    );
    --page-break-rule: light-dark(
      var(--ddd-theme-default-limestoneGray),
      var(--ddd-theme-default-slateGray)
    );
    --page-break-line: light-dark(
      var(--ddd-theme-default-limestoneLight),
      var(--ddd-theme-default-coalyGray)
    );
    --page-break-tint: light-dark(
      var(--ddd-theme-default-skyMaxLight),
      var(--ddd-theme-default-nittanyNavy)
    );
    --page-break-accent: light-dark(
      var(--ddd-theme-default-nittanyNavy),
      var(--ddd-theme-default-creekLight)
    );
    --page-break-on-accent: light-dark(
      var(--ddd-theme-default-white),
      var(--ddd-theme-default-potentialMidnight)
    );
    --page-break-focus: light-dark(
      var(--ddd-theme-default-link),
      var(--ddd-theme-default-linkLight)
    );
    --page-break-chip-bg: light-dark(
      var(--ddd-theme-default-white),
      var(--ddd-theme-default-potentialMidnight)
    );
    --page-break-ok-bg: light-dark(
      var(--ddd-theme-default-successLight),
      var(--ddd-theme-default-success)
    );
    --page-break-ok-ink: light-dark(
      var(--ddd-theme-default-success),
      var(--ddd-theme-default-successLight)
    );
    --page-break-draft-bg: light-dark(
      var(--ddd-theme-default-limestoneMaxLight),
      var(--ddd-theme-default-coalyGray)
    );
    /* the page details frame, its tab and the first-time callout */
    --page-break-frame: light-dark(
      var(--ddd-theme-default-slateGray),
      var(--ddd-theme-default-slateLight)
    );
    --page-break-callout-ink: light-dark(
      var(--ddd-theme-default-coalyGray),
      var(--ddd-theme-default-white)
    );
    --page-break-callout-quiet: light-dark(
      var(--ddd-theme-default-slateGray),
      var(--ddd-theme-default-limestoneLight)
    );
    --page-break-speed: 0.18s;
  }
  /* only visible while editing in HAX (data-hax-ray); visitors never see it */
  :host([data-hax-ray]) {
    display: block;
    /* the band is editor chrome: it fills the width the content has and
       never sets it. Without this its title and chips (which do not wrap)
       widen a theme whose content column sizes to its content, and the page
       reflows on entering edit mode */
    contain: inline-size;
    height: auto;
    margin: var(--ddd-spacing-4) 0;
    padding: 0;
    border: none;
    background-color: transparent;
    /* the page details frame and callout are placed from the band */
    position: relative;
  }
  /* the band carries hover, focus and selected states itself */
  :host([data-hax-ray]:not(.blinkfocus)) {
    outline: none !important;
  }
  .pb-row {
    display: none;
  }
  :host([data-hax-ray]) .pb-row {
    display: flex;
    align-items: center;
    gap: var(--ddd-spacing-2);
  }
  .pb {
    all: unset;
    box-sizing: border-box;
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--ddd-spacing-2) var(--ddd-spacing-3);
    min-height: var(--ddd-icon-md);
    padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
    border: var(--ddd-border-size-xs) solid transparent;
    border-radius: var(--ddd-radius-md);
    cursor: pointer;
    font-family: var(--ddd-font-primary);
    color: var(--page-break-ink);
    transition:
      background-color var(--page-break-speed) ease,
      border-color var(--page-break-speed) ease,
      color var(--page-break-speed) ease;
  }
  .pb-rule {
    flex: 1 1 var(--ddd-spacing-6);
    min-width: var(--ddd-spacing-4);
    border-top: var(--ddd-border-size-sm) dotted var(--page-break-rule);
    transition:
      border-color var(--page-break-speed) ease,
      opacity var(--page-break-speed) ease;
  }
  .pb-rule.lead {
    flex: 0 0 var(--ddd-spacing-6);
  }
  .pb-title {
    display: inline-flex;
    align-items: center;
    gap: var(--ddd-spacing-2);
    min-width: 0;
    max-width: 100%;
    font-family: var(--ddd-font-primary);
    font-size: var(--ddd-font-size-5xs);
    font-weight: var(--ddd-font-weight-medium);
    line-height: 1.3;
    color: var(--page-break-head);
  }
  .pb-title simple-icon-lite {
    flex: 0 0 auto;
    --simple-icon-height: var(--ddd-icon-4xs);
    --simple-icon-width: var(--ddd-icon-4xs);
  }
  .pb-title-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pb-meta {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    min-width: 0;
    max-width: 100%;
    gap: var(--ddd-spacing-1) var(--ddd-spacing-2);
    /* quieter than the title at rest, but the chip text keeps AA contrast */
    opacity: 0.85;
    transition: opacity var(--page-break-speed) ease;
  }
  .pb-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--ddd-spacing-1);
    height: 22px;
    padding: 0 var(--ddd-spacing-2);
    border-radius: var(--ddd-radius-rounded);
    border: var(--ddd-border-size-xs) solid var(--page-break-line);
    background-color: var(--page-break-chip-bg);
    font-family: var(--ddd-font-navigation);
    font-size: var(--ddd-font-size-6xs);
    font-weight: var(--ddd-font-weight-medium);
    letter-spacing: 0.02em;
    color: var(--page-break-ink);
    white-space: nowrap;
  }
  .pb-chip simple-icon-lite {
    --simple-icon-height: 12px;
    --simple-icon-width: 12px;
  }
  .pb-chip.ok {
    background-color: var(--page-break-ok-bg);
    border-color: transparent;
    color: var(--page-break-ok-ink);
  }
  .pb-chip.draft {
    background-color: var(--page-break-draft-bg);
    border-style: dashed;
  }
  .pb-chip.mono {
    display: inline-block;
    box-sizing: border-box;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 20px;
    font-family: var(--ddd-font-mono, monospace);
    font-weight: var(--ddd-font-weight-regular);
    letter-spacing: 0;
  }
  .pb-key {
    display: none;
    font-family: var(--ddd-font-navigation);
    font-size: var(--ddd-font-size-6xs);
    font-weight: var(--ddd-font-weight-medium);
    color: var(--page-break-ink);
  }
  .pb-action {
    display: inline-flex;
    align-items: center;
    gap: var(--ddd-spacing-2);
    height: var(--ddd-spacing-8);
    padding: 0 var(--ddd-spacing-3) 0 var(--ddd-spacing-2);
    border-radius: var(--ddd-radius-rounded);
    border: var(--ddd-border-size-xs) dashed var(--page-break-rule);
    font-family: var(--ddd-font-navigation);
    font-size: 13px;
    font-weight: var(--ddd-font-weight-medium);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--page-break-ink);
    white-space: nowrap;
    transition:
      background-color var(--page-break-speed) ease,
      border-color var(--page-break-speed) ease,
      color var(--page-break-speed) ease;
  }
  .pb-action simple-icon-lite {
    --simple-icon-height: var(--ddd-icon-4xs);
    --simple-icon-width: var(--ddd-icon-4xs);
  }
  .pb-action-selected {
    display: none;
  }
  /* hover and keyboard focus */
  .pb:hover,
  .pb:focus-visible {
    background-color: var(--page-break-tint);
    border-color: var(--page-break-accent);
    color: var(--page-break-head);
  }
  .pb:hover .pb-rule,
  .pb:focus-visible .pb-rule {
    border-top-style: solid;
    border-color: var(--page-break-accent);
    opacity: 0.35;
  }
  .pb:hover .pb-meta,
  .pb:focus-visible .pb-meta {
    opacity: 1;
  }
  .pb:hover .pb-action,
  .pb:focus-visible .pb-action {
    background-color: var(--page-break-accent);
    border-style: solid;
    border-color: var(--page-break-accent);
    color: var(--page-break-on-accent);
  }
  .pb:focus-visible {
    outline: var(--ddd-border-size-md) solid var(--page-break-focus);
    outline-offset: 2px;
  }
  .pb:focus-visible .pb-key {
    display: inline;
  }
  /* selected: the active element in HAX */
  :host([data-hax-active]) .pb,
  :host([data-hax-active]) .pb:hover,
  :host([data-hax-active]) .pb:focus-visible {
    background-color: var(--page-break-accent);
    border-color: var(--page-break-accent);
    color: var(--page-break-on-accent);
  }
  :host([data-hax-active]) .pb-title {
    color: var(--page-break-on-accent);
  }
  :host([data-hax-active]) .pb .pb-rule {
    border-top-style: solid;
    border-color: var(--page-break-on-accent);
    opacity: 0.35;
  }
  :host([data-hax-active]) .pb .pb-meta {
    opacity: 0.8;
  }
  :host([data-hax-active]) .pb-chip,
  :host([data-hax-active]) .pb-chip.ok,
  :host([data-hax-active]) .pb-chip.draft {
    background-color: transparent;
    border-color: color-mix(
      in srgb,
      var(--page-break-on-accent) 45%,
      transparent
    );
    color: var(--page-break-on-accent);
  }
  :host([data-hax-active]) .pb .pb-action {
    background-color: var(--page-break-on-accent);
    border-style: solid;
    border-color: var(--page-break-on-accent);
    color: var(--page-break-accent);
  }
  :host([data-hax-active]) .pb-action-rest,
  :host([data-hax-active]) .pb .pb-key {
    display: none;
  }
  :host([data-hax-active]) .pb-action-selected {
    display: inline;
  }
  /* Page details frame: names the band as the page's data while editing.
     It sits outside the band (no layout change) and follows the band's
     height, so while the band opens it starts as a thin seam. */
  .pd-frame {
    display: none;
    position: absolute;
    inset: calc(-1 * var(--ddd-spacing-1) - 2px);
    box-sizing: border-box;
    border: var(--ddd-border-size-xs) dashed var(--page-break-frame);
    border-radius: var(--ddd-radius-md);
    pointer-events: none;
    transition:
      opacity 0.3s ease,
      border-color 0.2s ease;
  }
  /* only the display is keyed to edit mode, so the phase classes below
     (equal specificity, later) set the border */
  :host([data-hax-ray]) .pd-frame {
    display: block;
  }
  .pd-frame.seam {
    border-style: solid;
    border-width: var(--ddd-border-size-sm);
    border-color: var(--page-break-accent);
  }
  .pd-frame.open {
    border-style: solid;
    border-color: var(--page-break-accent);
    animation: pd-pulse 0.9s ease-out 2;
  }
  .pd-frame.hint,
  :host([data-hax-active]) .pd-frame {
    border-style: solid;
    border-color: var(--page-break-accent);
  }
  @keyframes pd-pulse {
    0% {
      box-shadow: 0 0 0 0
        color-mix(in srgb, var(--page-break-accent) 45%, transparent);
    }
    100% {
      box-shadow: 0 0 0 10px transparent;
    }
  }
  .pd-legend {
    position: absolute;
    left: var(--ddd-spacing-3);
    top: 0;
    transform: translateY(-50%);
    display: inline-flex;
    align-items: center;
    gap: var(--ddd-spacing-1);
    height: 20px;
    padding: 0 var(--ddd-spacing-2);
    border-radius: var(--ddd-radius-rounded);
    background-color: var(--page-break-accent);
    color: var(--page-break-on-accent);
    font-family: var(--ddd-font-navigation);
    font-size: 12px;
    font-weight: var(--ddd-font-weight-bold);
    letter-spacing: 0.04em;
    line-height: 20px;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .pd-legend simple-icon-lite {
    --simple-icon-height: 14px;
    --simple-icon-width: 14px;
    color: var(--page-break-on-accent);
  }
  .pd-hint {
    font-weight: var(--ddd-font-weight-medium);
    text-transform: none;
    letter-spacing: 0;
  }
  :host([data-hax-active]) .pd-hint {
    display: none;
  }
  /* first-time callout under the band */
  .pd-callout {
    position: absolute;
    z-index: 3;
    left: 0;
    top: calc(100% + var(--ddd-spacing-5));
    box-sizing: border-box;
    width: min(380px, calc(100vw - 2 * var(--ddd-spacing-4)));
    padding: var(--ddd-spacing-4);
    border: var(--ddd-border-size-sm) solid var(--page-break-accent);
    border-radius: var(--ddd-radius-md);
    background-color: var(--page-break-chip-bg);
    color: var(--page-break-callout-ink);
    box-shadow: var(--ddd-boxShadow-lg);
    text-align: start;
    cursor: auto;
    animation: pd-callout-in 0.25s ease both;
  }
  @keyframes pd-callout-in {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }
  .pd-callout::before {
    content: "";
    position: absolute;
    top: -9px;
    left: var(--ddd-spacing-6);
    width: 14px;
    height: 14px;
    background-color: var(--page-break-chip-bg);
    border-left: var(--ddd-border-size-sm) solid var(--page-break-accent);
    border-top: var(--ddd-border-size-sm) solid var(--page-break-accent);
    transform: rotate(45deg);
  }
  .pd-callout h2 {
    display: flex;
    align-items: center;
    gap: var(--ddd-spacing-2);
    margin: 0 0 var(--ddd-spacing-2);
    padding: 0;
    font-family: var(--ddd-font-navigation);
    font-size: var(--ddd-font-size-4xs);
    font-weight: var(--ddd-font-weight-bold);
    line-height: 1.3;
    color: var(--page-break-callout-ink);
  }
  .pd-callout h2 simple-icon-lite {
    --simple-icon-height: 20px;
    --simple-icon-width: 20px;
    color: var(--page-break-accent);
  }
  .pd-callout p {
    margin: 0 0 var(--ddd-spacing-3);
    font-family: var(--ddd-font-primary);
    font-size: var(--ddd-font-size-4xs);
    font-weight: var(--ddd-font-weight-regular);
    line-height: 1.5;
    color: var(--page-break-callout-ink);
  }
  .pd-fields {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ddd-spacing-1) var(--ddd-spacing-3);
    margin: 0 0 var(--ddd-spacing-3);
    font-family: var(--ddd-font-navigation);
    color: var(--page-break-callout-quiet);
  }
  .pd-fields span {
    display: inline-flex;
    align-items: center;
    gap: var(--ddd-spacing-1);
    font-size: 13px;
    line-height: 20px;
  }
  .pd-fields simple-icon-lite {
    --simple-icon-height: 14px;
    --simple-icon-width: 14px;
  }
  .pd-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--ddd-spacing-2);
  }
  .pd-actions simple-toolbar-button {
    --simple-toolbar-button-height: 36px;
    --simple-toolbar-button-min-width: 36px;
    --simple-toolbar-button-padding: 0 var(--ddd-spacing-3) 0
      var(--ddd-spacing-2);
    --simple-toolbar-button-border-radius: var(--ddd-radius-rounded);
    --simple-toolbar-button-border-width: var(--ddd-border-size-xs);
    font-family: var(--ddd-font-navigation);
    font-size: 14px;
    font-weight: var(--ddd-font-weight-medium);
  }
  .pd-actions .pd-primary {
    --simple-toolbar-button-bg: var(--page-break-accent);
    --simple-toolbar-button-color: var(--page-break-on-accent);
    --simple-toolbar-button-border-color: var(--page-break-accent);
    --simple-toolbar-button-hover-bg: var(--page-break-on-accent);
    --simple-toolbar-button-hover-color: var(--page-break-accent);
    --simple-toolbar-button-hover-border-color: var(--page-break-accent);
  }
  .pd-actions .pd-secondary {
    --simple-toolbar-button-bg: var(--page-break-chip-bg);
    --simple-toolbar-button-color: var(--page-break-callout-ink);
    --simple-toolbar-button-border-color: var(--page-break-frame);
    --simple-toolbar-button-hover-bg: var(--page-break-accent);
    --simple-toolbar-button-hover-color: var(--page-break-on-accent);
    --simple-toolbar-button-hover-border-color: var(--page-break-accent);
  }
  .pd-callout .pd-tip {
    margin: var(--ddd-spacing-3) 0 0;
    font-family: var(--ddd-font-navigation);
    font-size: 13px;
    color: var(--page-break-callout-quiet);
  }
  .pd-live {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  /* the tip names the editor top bar button, which only shows from 900px */
  @media (max-width: 899px) {
    .pd-callout .pd-tip {
      display: none;
    }
  }
  /* phones: keep the callout short so it fits under the band */
  @media (max-width: 599px) {
    .pd-fields {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host {
      --page-break-speed: 0s;
    }
    .pd-frame,
    .pd-frame.open,
    .pd-callout {
      transition: none;
      animation: none;
    }
  }
  .link-info {
    background-color: light-dark(
      var(--ddd-theme-default-limestoneLight),
      var(--ddd-theme-default-slateGray)
    );
    border: var(--ddd-border-xs);
    border-color: light-dark(
      var(--ddd-theme-default-limestoneGray),
      var(--ddd-theme-default-coalyGray)
    );
    border-radius: var(--ddd-radius-xs);
    padding: var(--ddd-spacing-3);
    margin-top: var(--ddd-spacing-2);
    font-size: var(--ddd-font-size-xs);
    color: light-dark(
      var(--ddd-theme-default-coalyGray),
      var(--ddd-theme-default-limestoneLight)
    );
  }
  :host([data-hax-ray]) .link-info {
    display: block;
  }
  .link-url {
    font-family: var(--ddd-font-mono, monospace);
    background-color: light-dark(
      var(--ddd-theme-default-white),
      var(--ddd-theme-default-coalyGray)
    );
    padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
    border-radius: var(--ddd-radius-xs);
    border: var(--ddd-border-size-xs) solid
      light-dark(
        var(--ddd-theme-default-limestoneGray),
        var(--ddd-theme-default-slateGray)
      );
    display: inline-block;
    margin: var(--ddd-spacing-1) 0;
    word-break: break-all;
    text-decoration: none;
    color: light-dark(
      var(--ddd-theme-default-coalyGray),
      var(--ddd-theme-default-limestoneLight)
    );
  }
  .link-url:hover {
    background-color: light-dark(
      var(--ddd-theme-default-limestoneMaxLight),
      var(--ddd-theme-default-slateMaxLight)
    );
    color: var(--ddd-theme-default-skyBlue);
    border-color: var(--ddd-theme-default-skyBlue);
  }
`;

/**
 * Add the band styles to a page-break shadow root, after its static styles
 * @param {ShadowRoot} root
 */
export function adoptPageBreakBandStyles(root) {
  if (!root) {
    return;
  }
  const sheet = PageBreakBandStyles.styleSheet;
  if (supportsAdoptingStyleSheets && sheet && root.adoptedStyleSheets) {
    if (!root.adoptedStyleSheets.includes(sheet)) {
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    }
  } else if (!root.querySelector("style[data-page-break-band]")) {
    const style = globalThis.document.createElement("style");
    style.setAttribute("data-page-break-band", "");
    style.textContent = PageBreakBandStyles.cssText;
    root.appendChild(style);
  }
}

/**
 * Number of tags; tags may be a comma-separated string or an array
 * @param {String|Array} tags
 */
export function pageBreakTagCount(tags) {
  if (Array.isArray(tags)) {
    return tags.filter((tag) => tag != null && `${tag}`.trim() !== "").length;
  }
  if (typeof tags === "string") {
    return tags.split(",").filter((tag) => tag.trim() !== "").length;
  }
  return 0;
}

/**
 * Shorten a display value to a max number of characters, ending in an
 * ellipsis. Display only: the stored value is never changed.
 * @param {String} value
 * @param {Number} max
 */
export function pageBreakTruncate(value, max) {
  if (typeof value !== "string") {
    return "";
  }
  const chars = Array.from(value);
  if (chars.length <= max) {
    return value;
  }
  return (
    chars
      .slice(0, max - 1)
      .join("")
      .trimEnd() + "\u2026"
  );
}

/**
 * Keep Enter / Space on the band from reaching the HAX body text editor
 * (which listens on the window); the native button still turns them into
 * a click, which HAX uses to select this element as it does today
 */
export function pageBreakBandKeydown(e) {
  if (e.key === "Enter" || e.key === " ") {
    e.stopPropagation();
  }
}

/**
 * The editing band: only displayed while HAX is in edit mode (data-hax-ray).
 * Rendered as part of the page-break template so event listeners are bound
 * to the page-break host.
 * @param {PageBreak} host
 */
export function renderPageBreakBand(host) {
  const title =
    typeof host.title === "string" && host.title.trim() !== ""
      ? host.title
      : host.t.pageBreak;
  // the page's own icon when set, otherwise a plain page icon (or the
  // break type icon for non-node breaks)
  const bandIcon =
    typeof host.icon === "string" && host.icon.trim() !== ""
      ? host.icon
      : host.breakType === "node"
        ? "editor:insert-drive-file"
        : host.iconType;
  const tagCount = pageBreakTagCount(host.tags);
  const tagLabel =
    tagCount === 0
      ? host.t.noTags
      : tagCount === 1
        ? host.t.oneTag
        : host.t.tagCount.replace("{count}", tagCount);
  const publishLabel = host.published ? host.t.published : host.t.draft;
  const lockLabel = host.locked ? host.t.locked : host.t.unlocked;
  const slug =
    typeof host.slug === "string" && host.slug.trim() !== ""
      ? host.slug.trim().startsWith("/")
        ? host.slug.trim()
        : `/${host.slug.trim()}`
      : "";
  const settingsLabel = host._haxActive
    ? host.t.editingPageSettings
    : host.t.pageSettings;
  // the name reads the band's words in the order it draws them (WCAG 2.5.3
  // label in name, so voice control can say what it sees); title and slug
  // stay whole, the band only shortens them for space. The Enter hint is
  // left out: it only shows while the band has keyboard focus
  const ariaLabel = [
    title,
    publishLabel,
    lockLabel,
    tagLabel,
    ...(slug ? [slug] : []),
    settingsLabel,
  ].join(", ");
  const frameClass = [
    "pd-frame",
    host._pdPhase || "",
    host._pdHint ? "hint" : "",
  ].join(" ");
  return html`
    <span class="${frameClass}" aria-hidden="true">
      <span class="pd-legend"
        ><simple-icon-lite icon="hax:page-details"></simple-icon-lite
        >${host.t.pageSettings}<span class="pd-hint"
          >· ${host.t.clickToEdit}</span
        ></span
      >
    </span>
    <div class="pb-row">
      <button
        type="button"
        class="pb"
        title="${host.t.selectToEditPageDetails}"
        aria-label="${ariaLabel}"
        aria-pressed="${host._haxActive ? "true" : "false"}"
        @keydown="${pageBreakBandKeydown}"
      >
        <span class="pb-rule lead" aria-hidden="true"></span>
        <span class="pb-title" aria-hidden="true">
          <simple-icon-lite icon="${bandIcon}"></simple-icon-lite>
          <span class="pb-title-text" title="${title}"
            >${pageBreakTruncate(title, 80)}</span
          >
        </span>
        <span class="pb-meta" aria-hidden="true">
          <span class="pb-chip ${host.published ? "ok" : "draft"}"
            >${publishLabel}</span
          >
          <span class="pb-chip">
            <simple-icon-lite
              icon="${host.locked ? "icons:lock" : "icons:lock-open"}"
            ></simple-icon-lite
            >${lockLabel}</span
          >
          <span class="pb-chip">${tagLabel}</span>
          ${
            slug
              ? html`<span class="pb-chip mono" title="${slug}"
                  >${pageBreakTruncate(slug, 60)}</span
                >`
              : ``
          }
        </span>
        <span class="pb-rule" aria-hidden="true"></span>
        <span class="pb-key" aria-hidden="true">${host.t.enterKey}</span>
        <span class="pb-action" aria-hidden="true">
          <simple-icon-lite icon="image:tune"></simple-icon-lite>
          <span class="pb-action-rest">${host.t.pageSettings}</span>
          <span class="pb-action-selected">${host.t.editingPageSettings}</span>
        </span>
      </button>
    </div>
    ${host._pdIntroOpen ? renderPageDetailsIntro(host) : ``}
    <span class="pd-live" role="status" aria-live="polite"
      >${host._pdAnnounce || ""}</span
    >
  `;
}

/**
 * The first-time callout under the band. Its events stop at the callout so
 * a click, focus or key press in it never selects the band in HAX (hax-body
 * selects on mousedown, mouseup and focusin).
 * @param {PageBreak} host
 */
function renderPageDetailsIntro(host) {
  const stop = (e) => {
    e.stopPropagation();
  };
  return html`
    <div
      class="pd-callout"
      role="dialog"
      aria-modal="false"
      aria-labelledby="pd-callout-title"
      @click="${stop}"
      @mousedown="${stop}"
      @mouseup="${stop}"
      @pointerdown="${stop}"
      @pointerup="${stop}"
      @focusin="${stop}"
      @keyup="${stop}"
      @keydown="${(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          dismissPageDetailsIntro(host, true, false);
        }
      }}"
    >
      <h2 id="pd-callout-title">
        <simple-icon-lite icon="hax:page-details"></simple-icon-lite
        >${host.t.pageDetailsIntroTitle}
      </h2>
      <p>${host.t.pageDetailsIntroBody}</p>
      <div
        class="pd-fields"
        role="list"
        aria-label="${host.t.pageDetailsFields}"
      >
        <span role="listitem"
          ><simple-icon-lite icon="editor:title"></simple-icon-lite
          >${host.t.fieldTitle}</span
        >
        <span role="listitem"
          ><simple-icon-lite icon="icons:visibility"></simple-icon-lite
          >${host.t.fieldStatus}</span
        >
        <span role="listitem"
          ><simple-icon-lite icon="icons:lock-open"></simple-icon-lite
          >${host.t.fieldLock}</span
        >
        <span role="listitem"
          ><simple-icon-lite icon="icons:label"></simple-icon-lite
          >${host.t.fieldTags}</span
        >
        <span role="listitem"
          ><simple-icon-lite icon="icons:link"></simple-icon-lite
          >${host.t.fieldAddress}</span
        >
      </div>
      <div class="pd-actions">
        <simple-toolbar-button
          class="pd-primary"
          icon="image:tune"
          label="${host.t.editPageDetails}"
          show-text-label
          @click="${() => {
            dismissPageDetailsIntro(host, false);
            host.selectPageDetails();
          }}"
        ></simple-toolbar-button>
        <simple-toolbar-button
          class="pd-secondary"
          icon="icons:check"
          label="${host.t.gotIt}"
          show-text-label
          @click="${() => dismissPageDetailsIntro(host, true)}"
        ></simple-toolbar-button>
      </div>
      <p class="pd-tip">${host.t.pageDetailsTip}</p>
    </div>
  `;
}

/**
 * localStorage key for "the callout has explained page details"; it is
 * remembered per browser once either callout button is used
 */
export const PAGE_DETAILS_INTRO_KEY = "haxcms-page-details-intro";

function pageDetailsIntroSeen() {
  try {
    return globalThis.localStorage.getItem(PAGE_DETAILS_INTRO_KEY) === "seen";
  } catch {
    return false;
  }
}

function rememberPageDetailsIntro() {
  try {
    globalThis.localStorage.setItem(PAGE_DETAILS_INTRO_KEY, "seen");
  } catch {
    // storage can be off or full; the callout then shows again next time
  }
}

/**
 * Close the callout. Either of its buttons remembers it (the user has been
 * told how page details work); closing it any other way (Escape, picking the
 * band) only closes it for now.
 * @param {PageBreak} host
 * @param {Boolean} returnFocus put focus back on the band
 * @param {Boolean} remember
 */
export function dismissPageDetailsIntro(host, returnFocus, remember = true) {
  if (!host._pdIntroOpen) {
    return;
  }
  if (remember) {
    rememberPageDetailsIntro();
  }
  host._pdIntroOpen = false;
  if (host.__pdKeydown) {
    globalThis.removeEventListener("keydown", host.__pdKeydown);
    host.__pdKeydown = null;
  }
  if (returnFocus && host.renderRoot) {
    const band = host.renderRoot.querySelector(".pb");
    if (band) {
      band.focus();
    }
  }
}

// how long the content holds still before the band opens, and the opening
const PD_HOLD = 650;
const PD_OPEN = 600;

/**
 * Stop the reveal: timers, listeners and any running animation
 * @param {PageBreak} host
 */
export function stopPageDetailsReveal(host) {
  (host.__pdTimers || []).forEach((t) => clearTimeout(t));
  host.__pdTimers = [];
  (host.__pdAnimations || []).forEach((a) => a.cancel());
  host.__pdAnimations = [];
  if (host.__pdKeydown) {
    globalThis.removeEventListener("keydown", host.__pdKeydown);
    host.__pdKeydown = null;
  }
  host._pdPhase = "";
  host._pdIntroOpen = false;
}

/**
 * Entering edit mode: the content holds where it was in view mode while a
 * seam marks where the band will open, then the band opens and pushes the
 * content down, then (once per browser) a callout explains page details.
 * Runs from page-break's updated(), in the update that first draws the band,
 * so the animation is in place before that frame paints. Web Animations
 * only: no style or attribute is written to the element, so nothing of
 * this can be saved into page content.
 * @param {PageBreak} host
 */
export function startPageDetailsReveal(host) {
  stopPageDetailsReveal(host);
  const later = (fn, ms) => {
    host.__pdTimers.push(setTimeout(fn, ms));
  };
  const reduce =
    globalThis.matchMedia &&
    globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const row = host.renderRoot && host.renderRoot.querySelector(".pb-row");
  const height = host.offsetHeight;
  if (!reduce && row && height > 0 && host.animate) {
    const cs = globalThis.getComputedStyle(host);
    const timing = {
      duration: PD_OPEN,
      delay: PD_HOLD,
      easing: "cubic-bezier(.2,.8,.2,1)",
      fill: "backwards",
    };
    host.__pdAnimations = [
      host.animate(
        [
          { height: "0px", marginTop: "0px", marginBottom: "0px" },
          {
            height: `${height}px`,
            marginTop: cs.marginTop,
            marginBottom: cs.marginBottom,
          },
        ],
        timing,
      ),
      row.animate(
        [
          {
            opacity: 0,
            clipPath: "inset(0 0 100% 0)",
            transform: "translateY(-10px)",
          },
          { opacity: 1, clipPath: "inset(0 0 0 0)", transform: "none" },
        ],
        timing,
      ),
    ];
    host._pdPhase = "seam";
    later(() => {
      host._pdPhase = "open";
    }, PD_HOLD);
    later(() => settlePageDetailsReveal(host), PD_HOLD + PD_OPEN + 250);
  } else {
    host._pdPhase = "open";
    settlePageDetailsReveal(host);
  }
}

function settlePageDetailsReveal(host) {
  const later = (fn, ms) => {
    host.__pdTimers.push(setTimeout(fn, ms));
  };
  later(() => {
    host._pdPhase = "";
  }, 1800);
  // already explained in this browser, or the band is already picked
  if (pageDetailsIntroSeen() || host.hasAttribute("data-hax-active")) {
    return;
  }
  // when the callout would not fit under the band, bring the band up to
  // just under the editor top bar first (phones, short windows)
  const rect = host.getBoundingClientRect();
  const calloutHeight = globalThis.innerWidth < 600 ? 260 : 340;
  if (rect.bottom + calloutHeight > globalThis.innerHeight - 8) {
    const bar = globalThis.document.querySelector("haxcms-site-editor-ui");
    const top = bar ? bar.getBoundingClientRect().bottom : 0;
    const reduce =
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    globalThis.scrollBy({
      top: rect.top - top - 24,
      behavior: reduce ? "auto" : "smooth",
    });
  }
  host._pdIntroOpen = true;
  host._pdAnnounce = host.t.pageDetailsAnnounce;
  host.__pdKeydown = (e) => {
    if (e.key === "Escape") {
      dismissPageDetailsIntro(host, true, false);
    }
  };
  globalThis.addEventListener("keydown", host.__pdKeydown);
}
