/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import "@haxtheweb/papermod-theme/lib/front-page-list.js";

/**
 * `front-page-theme`
 * Site theme for news: a lead story, then stories grouped by section.
 *
 * The layout pays homage to the Headline Ghost theme by Ghost Foundation (MIT).
 * None of its code, styles or assets are used; see NOTICE.
 *
 * A HAXCMSLitElementTheme built on HomageColumnTheme: HAXcms theme parts in
 * that layout, with colors, fonts and widths from DDD tokens.
 *
 * @title Front Page
 * @haxcms-theme-category Website, Blog
 * @haxcms-theme-description Local news, a newsletter or fan news: the newest story leads, and the rest are grouped by section.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by Ghost
 * @haxcms-theme-inspired-by-theme Headline
 * @haxcms-theme-priority 0
 * @demo ../demo/front-page-theme/index.html
 * @element front-page-theme
 */
class FrontPageTheme extends HomageColumnTheme {
  static get tag() {
    return "front-page-theme";
  }
  constructor() {
    super();
    this.headerLayout = "stack";
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 1120px;
          --homage-font-heading: var(--ddd-font-secondary);
        }
        .bar {
          justify-content: center;
        }
        :host([header-layout="stack"]) .bar site-title {
          flex: 1 1 100%;
          padding: var(--ddd-spacing-4) 0;
          text-align: center;
          --site-title-heading-font-size: var(--ddd-font-size-xl);
          --site-title-heading-font-weight: var(--ddd-font-weight-black);
        }
        :host([header-layout="stack"]) .topnav {
          order: 0;
          flex: 1 1 0;
          border-top: 1px solid var(--homage-text);
          border-bottom: 4px double var(--homage-text);
          justify-content: center;
        }
        site-top-menu {
          font-family: var(--ddd-font-navigation);
        }
        main.inner {
          padding-top: var(--ddd-spacing-6);
        }
        /* a story reads in one measure under a full width headline */
        :host(:not([has-page-list])) site-active-title h1 {
          max-width: 18em;
          font-size: var(--ddd-font-size-xl);
          line-height: 1.08;
          text-wrap: balance;
        }
        :host([has-page-list]) #contentcontainer {
          margin: 0 0 var(--ddd-spacing-4);
        }
        :host([edit-mode]) front-page-list {
          opacity: 0.4;
          pointer-events: none;
        }
        @media (max-width: 640px) {
          :host([header-layout="stack"]) .bar site-title {
            --site-title-heading-font-size: var(--ddd-font-size-l);
          }
          :host(:not([has-page-list])) site-active-title h1 {
            font-size: var(--ddd-font-size-l);
          }
        }
      `,
    ];
  }
  renderContent() {
    return html`
      <article id="contentcontainer" class="ddd-reading">
        <section id="slot"><slot></slot></section>
      </article>
      <front-page-list
        label="${this.t.pagesInThisSection}"
        part="page-list"
        @empty-changed="${this.__pageListEmptyChanged}"
      ></front-page-list>
    `;
  }
}
globalThis.customElements.define(FrontPageTheme.tag, FrontPageTheme);
export { FrontPageTheme };
