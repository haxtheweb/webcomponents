/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";

/**
 * `scroll-story-theme`
 * Site theme for stories: in a two column row, the picture stays pinned while the text beside it scrolls.
 *
 * The layout pays homage to Closeread by Andrew Bray and James Goldie (MIT).
 * None of its code, styles or assets are used; see NOTICE.
 *
 * A HAXCMSLitElementTheme built on HomageColumnTheme: HAXcms theme parts in
 * that layout, with colors, fonts and widths from DDD tokens.
 *
 * @title Scroll Story
 * @haxcms-theme-category Website, Blog
 * @haxcms-theme-description Journalism, documentary and data stories: a picture, map or chart stays in view while its text scrolls past.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by Quarto
 * @haxcms-theme-inspired-by-theme Closeread
 * @haxcms-theme-priority 0
 * @demo ../demo/scroll-story-theme/index.html
 * @element scroll-story-theme
 */
class ScrollStoryTheme extends HomageColumnTheme {
  static get tag() {
    return "scroll-story-theme";
  }
  constructor() {
    super();
    this.listVariant = "grid";
  }
  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        /* A row of columns is a scene: what isn't text stays in view while
           the text beside it scrolls. Nothing moves by itself, so there is
           no motion to reduce; on a phone and on paper it is a plain page. */
        scroll-story-theme > grid-plate {
          width: var(--scroll-story-width);
          max-width: none;
          margin-inline: calc(50% - var(--scroll-story-width) / 2);
          margin-block: var(--ddd-spacing-16);
          --grid-plate-item-padding: 0 var(--ddd-spacing-6);
        }
        @media screen and (min-width: 801px) {
          scroll-story-theme:not([edit-mode])
            > grid-plate
            > :is(
              img,
              figure,
              media-image,
              image-compare-slider,
              geo-player,
              video-player,
              table
            ) {
            position: sticky;
            top: calc(var(--homage-top, 0px) + var(--ddd-spacing-8));
            max-height: calc(
              100vh - var(--homage-top, 0px) - var(--ddd-spacing-16)
            );
          }
          /* each step of the text gets room to be read on its own */
          scroll-story-theme:not([edit-mode]) > grid-plate > p {
            margin-block: 0;
            padding-block: 22vh;
            font-size: var(--ddd-font-size-s);
          }
          scroll-story-theme:not([edit-mode]) > grid-plate > p:first-of-type {
            padding-top: 12vh;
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
          --homage-column-width: 720px;
          --scroll-story-width: min(1240px, 100vw - var(--ddd-spacing-16));
        }
        :host([edit-mode]) {
          --scroll-story-width: 100%;
        }
        .bar {
          max-width: none;
        }
        main.inner {
          padding-top: var(--ddd-spacing-8);
        }
        site-active-title h1 {
          margin-top: var(--ddd-spacing-12);
          font-size: var(--ddd-font-size-xxl);
          line-height: 1.05;
          text-wrap: balance;
        }
        @media (max-width: 800px) {
          :host {
            --scroll-story-width: 100%;
          }
          site-active-title h1 {
            margin-top: var(--ddd-spacing-4);
            font-size: var(--ddd-font-size-l);
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(ScrollStoryTheme.tag, ScrollStoryTheme);
export { ScrollStoryTheme };
