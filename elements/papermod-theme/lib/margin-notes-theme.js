/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";

/**
 * `margin-notes-theme`
 * Site theme for long reading: anything floated right in the editor moves out into the margin.
 *
 * The layout pays homage to Tufte CSS by Dave Liepmann (MIT).
 * None of its code, styles or assets are used; see NOTICE.
 *
 * A HAXCMSLitElementTheme built on HomageColumnTheme: HAXcms theme parts in
 * that layout, with colors, fonts and widths from DDD tokens.
 *
 * @title Margin Notes
 * @haxcms-theme-category Website, Blog
 * @haxcms-theme-description Essays, criticism and history: sources, asides and small figures sit in a wide margin beside the text.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by CSS library
 * @haxcms-theme-inspired-by-theme Tufte CSS
 * @haxcms-theme-priority 0
 * @demo ../demo/margin-notes-theme/index.html
 * @element margin-notes-theme
 */
class MarginNotesTheme extends HomageColumnTheme {
  static get tag() {
    return "margin-notes-theme";
  }
  constructor() {
    super();
    this.listVariant = "plain";
  }
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        /* a block set to float right (the editor's own setting) is a margin
           note: beside the line it follows, clear of the text */
        margin-notes-theme > [data-float-position="right"] {
          box-sizing: border-box;
          float: right;
          clear: right;
          width: var(--margin-notes-width);
          max-width: none;
          margin: var(--ddd-spacing-1)
            calc(-1 * (var(--margin-notes-width) + var(--margin-notes-gap)))
            var(--ddd-spacing-4) 0;
          padding: 0;
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
        }
        margin-notes-theme > [data-float-position="right"] img {
          width: 100%;
          height: auto;
        }
        @media (max-width: 1000px) {
          margin-notes-theme > [data-float-position="right"] {
            float: none;
            width: auto;
            margin: var(--ddd-spacing-4) 0 var(--ddd-spacing-4)
              var(--ddd-spacing-6);
            padding-left: var(--ddd-spacing-4);
            border-left: 2px solid var(--homage-rule);
          }
        }
      `,
    ];
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --margin-notes-width: 280px;
          --margin-notes-gap: var(--ddd-spacing-12);
          --homage-column-width: 980px;
          --homage-font-body: var(--ddd-font-secondary);
          --homage-font-heading: var(--ddd-font-secondary);
          --homage-bg: light-dark(
            var(--ddd-theme-default-slateMaxLight),
            var(--ddd-primary-4)
          );
        }
        main.inner {
          padding-top: var(--ddd-spacing-10);
        }
        site-active-title h1 {
          font-size: var(--ddd-font-size-xl);
          font-weight: var(--ddd-font-weight-regular);
          font-style: italic;
          text-wrap: balance;
        }
        #contentcontainer {
          --ddd-theme-measure: 100%;
          max-width: calc(
            100% - var(--margin-notes-width) - var(--margin-notes-gap)
          );
        }
        /* a note at the end of the page keeps clear of what follows */
        #slot {
          display: flow-root;
        }
        :host([edit-mode]) #contentcontainer {
          max-width: 100%;
        }
        @media (max-width: 1000px) {
          :host {
            --homage-column-width: 680px;
          }
          #contentcontainer {
            max-width: 100%;
          }
        }
        @media (max-width: 640px) {
          site-active-title h1 {
            font-size: var(--ddd-font-size-l);
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(MarginNotesTheme.tag, MarginNotesTheme);
export { MarginNotesTheme };
