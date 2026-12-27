/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HomageColumnTheme } from "@haxtheweb/papermod-theme/lib/HomageColumnTheme.js";
import "@haxtheweb/papermod-theme/lib/garden-links.js";

/**
 * `garden-theme`
 * Site theme for connected notes: pages are found through their links as much as through the menu.
 *
 * The layout pays homage to Quartz by Jacky Zhao (MIT).
 * None of its code, styles or assets are used; see NOTICE.
 *
 * A HAXCMSLitElementTheme built on HomageColumnTheme: HAXcms theme parts in
 * that layout, with colors, fonts and widths from DDD tokens.
 *
 * @title Garden
 * @haxcms-theme-category Website, Documentation
 * @haxcms-theme-description Notes, world building and hobby wikis: every page shows what links to it, what it links to, and a small map of both.
 * @haxcms-theme-layout Single column
 * @haxcms-theme-inspired-by Static site generator
 * @haxcms-theme-inspired-by-theme Quartz
 * @haxcms-theme-priority 0
 * @demo ../demo/garden-theme/index.html
 * @element garden-theme
 */
class GardenTheme extends HomageColumnTheme {
  static get tag() {
    return "garden-theme";
  }
  constructor() {
    super();
    this.listVariant = "compact";
    this.t = {
      ...this.t,
      linkedFrom: "Linked from",
      linksTo: "Links to",
      noLinks: "Nothing yet.",
      connections: "Connections",
    };
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          --homage-column-width: 1080px;
          --homage-bg: light-dark(
            var(--ddd-theme-default-shrineMaxLight),
            var(--ddd-primary-4)
          );
          --homage-surface: light-dark(
            var(--ddd-accent-6),
            var(--ddd-theme-default-potentialMidnight)
          );
        }
        main.inner {
          padding-top: var(--ddd-spacing-8);
        }
        .garden {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 280px;
          gap: var(--ddd-spacing-12);
          align-items: start;
        }
        aside {
          position: sticky;
          top: calc(var(--homage-top) + var(--ddd-spacing-4));
        }
        :host([edit-mode]) aside {
          opacity: 0.4;
          pointer-events: none;
        }
        @media (max-width: 860px) {
          .garden {
            grid-template-columns: minmax(0, 1fr);
            gap: var(--ddd-spacing-4);
          }
          aside {
            position: static;
          }
        }
      `,
    ];
  }
  renderContent() {
    return html`<div class="garden">
      <div>${super.renderContent()}</div>
      <aside aria-label="${this.t.connections}" part="connections">
        <garden-links
          from-label="${this.t.linkedFrom}"
          to-label="${this.t.linksTo}"
          none-label="${this.t.noLinks}"
        ></garden-links>
      </aside>
    </div>`;
  }
}
globalThis.customElements.define(GardenTheme.tag, GardenTheme);
export { GardenTheme };
