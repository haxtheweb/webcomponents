/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import {
  SKETCHBOOK_SYSTEM,
  activateSketchbookDesignSystem,
} from "@haxtheweb/sketchbook-theme/lib/SketchbookDesignSystem.js";

/**
 * `sketchbook-theme`
 * Site theme like a notebook page: paper, pencil lines and handwriting.
 *
 * The look pays homage to PaperCSS by Rhyne Vlaservich (ISC). None of its
 * code, styles or assets are used; see NOTICE. Its chrome reads only --ddd-*
 * tokens, so it takes any design system; it starts on Sketchbook.
 *
 * @title Sketchbook
 * @haxcms-theme-category Website, Portfolio, Blog
 * @haxcms-theme-description Comics, zines, makers and illustrators: a paper page with uneven, hand-drawn outlines and handwriting.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by CSS library
 * @haxcms-theme-inspired-by-theme PaperCSS
 * @haxcms-theme-priority 0
 * @demo demo/index.html
 * @element sketchbook-theme
 */
class SketchbookTheme extends HomageColumnTheme {
  static get tag() {
    return "sketchbook-theme";
  }

  /** the system it starts on when the site has not picked one */
  static get defaultDesignSystem() {
    return SKETCHBOOK_SYSTEM;
  }

  constructor() {
    super();
    this.listVariant = "grid";
    this.listPhotos = true;
    this.headerLayout = "split";
    activateSketchbookDesignSystem();
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 860px;
          --homage-bg: light-dark(
            var(--ddd-theme-default-background),
            var(--ddd-theme-default-coalyGray)
          );
          --homage-surface: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --homage-rule: var(--homage-text);
          --homage-radius: var(--ddd-radius-md);
        }
        .bar {
          border-bottom: var(--ddd-border-size-sm) solid var(--homage-text);
          border-radius: 0 0 40% 3px / 0 0 6px 10px;
        }
        site-title {
          --site-title-heading-font-size: var(--ddd-font-size-ms);
        }
        site-top-menu,
        site-menu-button,
        .page-meta {
          font-size: var(--ddd-font-size-3xs);
        }
        main.inner {
          padding-top: var(--ddd-spacing-8);
        }
        site-active-title h1 {
          font-size: var(--ddd-font-size-xxl);
          line-height: 1.05;
          text-wrap: balance;
        }
        homage-page-list {
          --homage-list-border: var(--ddd-border-size-sm);
          --homage-list-shadow: var(--ddd-boxShadow-sm);
          /* wide enough for a whole comic strip */
          --homage-list-photo-ratio: 12 / 5;
        }
        @media (max-width: 640px) {
          site-active-title h1 {
            font-size: var(--ddd-font-size-xl);
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(SketchbookTheme.tag, SketchbookTheme);
export { SketchbookTheme };
