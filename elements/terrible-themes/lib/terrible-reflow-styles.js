/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";

/**
 * The terrible themes are built from 1999-style layout tables with fixed
 * widths (width="800", width="1024"). On a phone width, or at 400% zoom,
 * those tables would make the page scroll sideways (WCAG 1.4.10 Reflow).
 * Below 600px every layout table, row and cell stacks as a block that fits
 * the screen, so nothing needs a sideways scroll. The tables are
 * role="presentation" layout only, so restacking changes no meaning, and
 * the retro look on wider screens is untouched.
 */
export const TerribleReflowStyles = css`
  @media (max-width: 600px) {
    :host table,
    :host tbody,
    :host tr,
    :host td,
    :host th {
      display: block;
      width: auto;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }
    :host table {
      padding-inline: 0;
    }
    :host img {
      max-width: 100%;
      height: auto;
    }
    :host header,
    :host main,
    :host section,
    :host site-title,
    :host site-menu,
    :host site-active-title {
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }
    :host h1 {
      overflow-wrap: anywhere;
    }
  }
`;
