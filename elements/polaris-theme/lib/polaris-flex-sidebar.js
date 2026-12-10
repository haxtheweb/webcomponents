/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { PolarisFlexTheme } from "./polaris-flex-theme.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/blocks/site-children-block.js";

/**
 * @title Polaris Sidebar
 * `PSU theme based on modern flex design system`
 *
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSTheme - A super class that provides correct baseline wiring to build a new theme
 *
 * @haxcms-theme-category Website, Organization
 * @haxcms-theme-description Penn State department and unit sites in the Polaris style that need a left section menu.
 * @haxcms-theme-layout Sidebar
 * @haxcms-theme-internal false
 * @haxcms-theme-priority -1
 * @demo demo/index.html
 * @element psu-flex-base
 */
class PolarisFlexSidebar extends PolarisFlexTheme {
  //styles function
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
        aside {
          margin-top: var(--ddd-spacing-4);
          margin-left: var(--ddd-spacing-10);
          float: left;
          width: 240px;
        }

        aside section {
          margin-bottom: var(--ddd-spacing-10);
          padding-right: var(--ddd-spacing-10);
          padding-bottom: var(--ddd-spacing-10);
        }

        site-children-block {
          --site-children-block-border-bottom: var(--ddd-theme-default-pughBlue)
            var(--ddd-border-size-xs) solid;
          --site-children-block-li-padding: var(--ddd-spacing-2) 0;
          --site-children-block-link-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          --site-children-block-link-hover-color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-skyBlue)
          );
          --site-children-block-link-active-bg: light-dark(
            rgba(0, 30, 68, 0.1),
            rgba(255, 255, 255, 0.1)
          );
          --site-children-block-active-border-left: light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-skyBlue)
            )
            var(--ddd-border-size-md) solid;
          /* dark: sky blue on the active wash is under 4.5:1, sky light is
             not; the sky blue border still marks the active page */
          --site-children-block-link-active-color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-skyLight)
          );
          font-family: var(--ddd-font-navigation);
          --site-children-block-font-size: var(--ddd-font-size-4xs);
          --site-children-block-parent-active-padding: var(--ddd-spacing-2);
          --site-children-block-parent-font-weight: var(
            --ddd-font-weight-medium
          );
        }

        site-breadcrumb {
          --site-breadcrumb-color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-skyBlue)
          );
          --site-breadcrumb-color-hover: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-skyBlue)
          );
          --site-breadcrumb-decoration-color-hover: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-skyBlue)
          );
        }

        :host([responsive-size="xl"]) {
          aside {
            width: 320px;
            margin-left: var(--ddd-spacing-15);
          }
        }

        :host([responsive-size="lg"]) {
          aside {
            width: 280px;
          }
        }

        :host([responsive-size="sm"]) {
          .site-inner {
            flex-wrap: wrap;
          }
          aside {
            order: 2;
            margin-left: auto;
            margin-right: auto;
            width: 75%;
          }
          site-children-block {
            --site-children-block-font-size: 18px;
          }
          aside section {
            padding-right: 0;
          }
        }

        :host([responsive-size="xs"]) {
          .site-inner {
            flex-wrap: wrap;
          }
          aside {
            order: 2;
            margin-left: auto;
            margin-right: auto;
            width: 75%;
          }
          site-children-block {
            --site-children-block-font-size: 18px;
          }
          aside section {
            padding-right: 0;
          }
        }
      `,
    ];
  }

  /**
   * Overload methods for customization of slots from the base class
   */

  renderSideBar() {
    return html`
      <aside
        aria-label="${this.t.primarySidebar}"
        itemscope
        itemtype="http://schema.org/WPSideBar"
        part="page-primary-sidebar"
      >
        <section>
          <h2 class="sr-only">${this.t.contents}</h2>
          <site-children-block
            part="page-children-block"
            dynamic-methodology="ancestor"
          ></site-children-block>
        </section>
      </aside>
    `;
  }

  /**
   * Handle edit mode changes and force menu to close to prevent clipping
   */
  _editModeChanged(newValue, oldValue) {
    if (super._editModeChanged) {
      super._editModeChanged(newValue, oldValue);
    }
    // Force close the mobile menu when entering edit mode to prevent clipping
    if (newValue === true && this.menuOpen) {
      this.__HAXCMSMobileMenuToggle();
    }
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "polaris-flex-sidebar";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      primarySidebar: "Primary Sidebar",
      contents: "Contents",
    };
  }
}
globalThis.customElements.define(PolarisFlexSidebar.tag, PolarisFlexSidebar);
export { PolarisFlexSidebar };
