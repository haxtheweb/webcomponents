/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import "@haxtheweb/papermod-theme/lib/start-page-board.js";

/**
 * `start-page-theme`
 * Site theme for a board of links: each section is a group of tiles.
 *
 * The layout pays homage to Homer by Bastien Wirtz (Apache-2.0).
 * None of its code, styles or assets are used; see NOTICE.
 *
 * A HAXCMSLitElementTheme built on HomageColumnTheme: HAXcms theme parts in
 * that layout, with colors, fonts and widths from DDD tokens.
 *
 * @title Start Page
 * @haxcms-theme-category Website
 * @haxcms-theme-description A home page for a browser, a home server, a team or a club: grouped link tiles you can narrow by typing.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by Dashboard
 * @haxcms-theme-inspired-by-theme Homer
 * @haxcms-theme-priority 0
 * @demo ../demo/start-page-theme/index.html
 * @element start-page-theme
 */
class StartPageTheme extends HomageColumnTheme {
  static get tag() {
    return "start-page-theme";
  }
  constructor() {
    super();
    this.t = {
      ...this.t,
      filterLinks: "Filter links",
      noMatches: "No links match.",
    };
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 1200px;
          --homage-bg: light-dark(
            var(--ddd-theme-default-slateMaxLight),
            var(--ddd-primary-4)
          );
          --homage-surface: light-dark(
            var(--ddd-accent-6),
            var(--ddd-theme-default-potentialMidnight)
          );
          --homage-header-bg: var(--ddd-theme-default-beaverBlue);
          --homage-header-text: var(--ddd-theme-default-white);
          --homage-radius: var(--ddd-radius-md);
        }
        .header .reading-settings-btn {
          color: var(--homage-header-text);
        }
        main.inner {
          padding-top: var(--ddd-spacing-6);
        }
        /* the board is the page: its title and words stay small above it */
        :host([has-page-list]) site-active-title h1 {
          font-size: var(--ddd-font-size-ms);
          margin: 0;
        }
        :host([has-page-list]) site-breadcrumb {
          display: none;
        }
        :host([has-page-list]) #contentcontainer {
          margin: 0 0 var(--ddd-spacing-4);
        }
        :host([edit-mode]) start-page-board {
          opacity: 0.4;
          pointer-events: none;
        }
      `,
    ];
  }
  renderContent() {
    return html`
      <article id="contentcontainer" class="ddd-reading">
        <section id="slot"><slot></slot></section>
      </article>
      <start-page-board
        filter-label="${this.t.filterLinks}"
        no-matches="${this.t.noMatches}"
        part="page-list"
        @empty-changed="${this.__pageListEmptyChanged}"
      ></start-page-board>
    `;
  }
}
globalThis.customElements.define(StartPageTheme.tag, StartPageTheme);
export { StartPageTheme };
