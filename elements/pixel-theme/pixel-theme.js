/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import {
  PIXEL_SYSTEM,
  activatePixelDesignSystem,
} from "@haxtheweb/pixel-theme/lib/PixelDesignSystem.js";

/**
 * `pixel-theme`
 * Site theme like a console game: a menu bar, dialog boxes and pixel outlines.
 *
 * The look pays homage to NES.css by B.C.Rikko (MIT). None of its
 * code, styles or assets are used; see NOTICE. Its chrome reads only --ddd-*
 * tokens, so it takes any design system; it starts on Pixel.
 *
 * @title Pixel
 * @haxcms-theme-category Website, Portfolio
 * @haxcms-theme-description A game, a stream or a kid's project: pixel outlines, dialog boxes and a menu like a console game.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by CSS library
 * @haxcms-theme-inspired-by-theme NES.css
 * @haxcms-theme-priority 0
 * @demo demo/index.html
 * @element pixel-theme
 */
class PixelTheme extends HomageColumnTheme {
  static get tag() {
    return "pixel-theme";
  }

  /** the system it starts on when the site has not picked one */
  static get defaultDesignSystem() {
    return PIXEL_SYSTEM;
  }

  constructor() {
    super();
    this.listVariant = "grid";
    this.listPhotos = true;
    this.headerLayout = "stack";
    activatePixelDesignSystem();
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 960px;
          --homage-bg: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --homage-surface: var(--homage-bg);
          --homage-rule: var(--homage-text);
          --homage-radius: var(--ddd-radius-0);
          --homage-header-bg: var(--ddd-theme-default-coalyGray);
          --homage-header-text: var(--ddd-theme-default-white);
        }
        .header .reading-settings-btn {
          color: var(--homage-header-text);
        }
        site-title {
          --site-title-heading-font-size: var(--ddd-font-size-xs);
        }
        site-top-menu {
          font-size: var(--ddd-font-size-4xs);
        }
        /* the page is a dialog box with its corners squared off */
        main.inner {
          margin-top: var(--ddd-spacing-8);
          padding: var(--ddd-spacing-10) var(--ddd-spacing-8);
          border: var(--ddd-border-size-md) solid var(--homage-text);
          clip-path: polygon(
            4px 0,
            calc(100% - 4px) 0,
            calc(100% - 4px) 4px,
            100% 4px,
            100% calc(100% - 4px),
            calc(100% - 4px) calc(100% - 4px),
            calc(100% - 4px) 100%,
            4px 100%,
            4px calc(100% - 4px),
            0 calc(100% - 4px),
            0 4px,
            4px 4px
          );
        }
        site-active-title h1 {
          font-size: clamp(1.25rem, 4vw, 2.25rem);
          line-height: 1.4;
          text-wrap: balance;
        }
        homage-page-list {
          --homage-list-border: var(--ddd-border-size-md);
          --homage-list-title-size: var(--ddd-font-size-4xs);
          --homage-list-title-height: 1.6;
        }
        @media (max-width: 1000px) {
          main.inner {
            margin: var(--ddd-spacing-4);
            padding: var(--ddd-spacing-6) var(--ddd-spacing-4);
          }
        }
      `,
    ];
  }
}
globalThis.customElements.define(PixelTheme.tag, PixelTheme);
export { PixelTheme };
