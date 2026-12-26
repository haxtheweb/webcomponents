/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import {
  LOUD_SYSTEM,
  activateLoudDesignSystem,
} from "@haxtheweb/loud-theme/lib/LoudDesignSystem.js";

/**
 * `loud-theme`
 * Site theme in neobrutalism: outlines, hard shadows and flat color.
 *
 * The look pays homage to Neobrutalism components by Samuel Breznjak (MIT). None of its
 * code, styles or assets are used; see NOTICE. Its chrome reads only --ddd-*
 * tokens, so it takes any design system; it starts on Loud.
 *
 * @title Loud
 * @haxcms-theme-category Website, Portfolio
 * @haxcms-theme-description A shop, a band, an event or a launch that wants to be seen: thick outlines, hard shadows and flat bright color.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by Component library
 * @haxcms-theme-inspired-by-theme Neobrutalism components
 * @haxcms-theme-priority 0
 * @demo demo/index.html
 * @element loud-theme
 */
class LoudTheme extends HomageColumnTheme {
  static get tag() {
    return "loud-theme";
  }

  /** the system it starts on when the site has not picked one */
  static get defaultDesignSystem() {
    return LOUD_SYSTEM;
  }

  constructor() {
    super();
    this.listVariant = "grid";
    this.listPhotos = true;
    this.listNoDates = true;
    this.headerLayout = "split";
    activateLoudDesignSystem();
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 1080px;
          --homage-bg: light-dark(
            var(--ddd-theme-default-background),
            var(--ddd-theme-default-coalyGray)
          );
          --homage-surface: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --homage-rule: var(--homage-text);
          --homage-radius: var(--ddd-radius-sm);
          --homage-header-bg: var(--ddd-theme-default-keystoneYellow);
          --homage-header-text: var(--ddd-theme-default-coalyGray);
        }
        /* the header stays yellow in dark mode, so its focus ring stays dark */
        .header {
          --ddd-focus-ring: var(--ddd-border-size-lg) solid
            var(--homage-header-text);
          border-bottom: var(--ddd-border-size-md) solid var(--homage-text);
        }
        .header .reading-settings-btn {
          color: var(--homage-header-text);
        }
        site-title {
          --site-title-heading-font-size: var(--ddd-font-size-ms);
        }
        main.inner {
          padding-top: var(--ddd-spacing-10);
        }
        site-active-title h1 {
          font-size: clamp(2.25rem, 6vw, 4.5rem);
          line-height: 1;
          text-transform: uppercase;
          text-wrap: balance;
        }
        .page-meta,
        .site-footer {
          border-top-width: var(--ddd-border-size-sm);
        }
        /* a product or a release, not a post */
        .page-date {
          display: none;
        }
        homage-page-list {
          --homage-list-border: var(--ddd-border-size-sm);
          --homage-list-shadow: var(--ddd-boxShadow-md);
        }
        site-menu-button {
          font-weight: var(--ddd-font-weight-bold);
        }
      `,
    ];
  }
}
globalThis.customElements.define(LoudTheme.tag, LoudTheme);
export { LoudTheme };
