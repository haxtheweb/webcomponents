/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";

/**
 * The colors Waterline draws with, taken from the site's palette: one deep
 * and one bright. The first palette color is held dark and the last one is
 * held light but never white, so in every palette each is readable on the other, and white
 * is readable on the deep one. Without relative color syntax both fall back
 * to DDD's navy and yellow.
 *
 * --waterline-font is Mona Sans, unless the theme passes on the typeface of
 * the site's design system in --waterline-system-font.
 *
 * Every Waterline block includes these, so a block with its own
 * data-palette, or one used under another theme, still gets a pair.
 */
export const WaterlineColors = css`
  :host {
    --waterline-deep: var(--ddd-theme-default-nittanyNavy);
    --waterline-bright: var(--ddd-theme-default-keystoneYellow);
    --waterline-paper: light-dark(
      var(--ddd-theme-default-white),
      var(--ddd-theme-default-potentialMidnight)
    );
    --waterline-ink: light-dark(
      var(--waterline-deep),
      var(--ddd-theme-default-white)
    );
    --waterline-font: var(
      --waterline-system-font,
      "Mona Sans",
      var(--ddd-font-primary),
      sans-serif
    );
  }
  @supports (color: oklch(from red l c h)) {
    :host {
      --waterline-deep: oklch(
        from var(--ddd-palette-color-1, var(--ddd-theme-default-nittanyNavy))
          min(l, 0.32) c h
      );
      --waterline-bright: oklch(
        from var(--ddd-palette-color-7, var(--ddd-theme-default-keystoneYellow))
          clamp(0.8, l, 0.9) c h
      );
    }
  }
`;
